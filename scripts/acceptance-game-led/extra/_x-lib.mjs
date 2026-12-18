// ============================================================================
//  extra/_x-lib.mjs — THƯ VIỆN CHUNG CHO CÁC PHÉP ĐO BỔ SUNG (x-NN) của bộ nghiệm thu
//  game-led: đo hành vi «NHẢ VÙNG CÔNG TRÌNH (landmarks) khi ở ngoài tầm nhìn / xa,
//  và DỰNG LẠI khi nhìn lại» của bản sửa.
//
//  · PHÉP ĐO BỔ SUNG — KHÔNG thuộc phán quyết của bộ 16 phép (a-NN). File này KHÔNG sao
//    chép mã của bộ: nạp lại toàn bộ helper từ ../_a-lib.mjs (export *) và chỉ thêm
//    các móc riêng của phép bổ sung (táp __perf, nền/bằng chứng theo quy ước hq-qa-x).
//  · ROOT = process.cwd() (kế thừa _a-lib.mjs) — mọi script x-NN chạy với cwd = CÂY ĐANG KIỂM.
//  · BẰNG CHỨNG (ảnh soi, JSON, log) ghi ở os.tmpdir()/hq-qa-x/<tên>/<lúc>-<pid>/ — mỗi lần
//    chạy một thư mục, giữ 3 lần mới nhất (cùng semantics với evidenceDir của _a-lib.mjs).
//  · ẢNH/SỐ NỀN (--capture, alias --ghi-nen như bộ hiện có) ghi trong <extra>/x-NN-nen/,
//    kèm commit của cây lúc ghi; chế độ so đòi commit nền là TỔ TIÊN của HEAD (như a-03).
//  · TÁP __perf: window.__perf.spans (src/game/perf.js) chỉ ghi ĐOẠN VIỆC ≥ 8 ms và là mảng
//    trôi tối đa 2000 dòng — đọc định kỳ từ Node có thể mất dòng giữa hai lần đọc khi cảnh
//    bận. perfTap là một init script sao chép CÁC DÒNG MỚI (t > mốc đã đọc) vào
//    window.__hqAccPerfTap.list mỗi 250 ms — Node đọc trọn, không sợ tràn mảng 2000 dòng.
//    «Khung hình» = dòng tên «loop» (vòng lặp chính, main.js record('loop', …) mỗi khung);
//    các dòng con ('render', 'frame:js', 'load:*', 'f:*') chỉ là đoạn việc BÊN TRONG khung.
// ============================================================================
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gitOk, sleep, playerWorld, compareCaptures, judge, fmtCmp, saveCapture, diffImage, saveDiffImage } from '../_a-lib.mjs';

export * from '../_a-lib.mjs';

export const HERE = path.dirname(fileURLToPath(import.meta.url)); // thư mục extra/ (cùng chỗ với script x-NN)

/** thư mục nền của một phép x-NN — nằm trong extra/, KHÔNG đụng thư mục nền của bộ hiện có */
export const nenDir = (name) => path.join(HERE, `${name}-nen`);

/** thư mục bằng chứng của MỘT lần chạy: os.tmpdir()/hq-qa-x/<tên>/<lúc>-<pid>/ — giữ 3 lần mới nhất */
const EV_KEEP = 3;
export function xEvDir(name) {
  const base = path.join(os.tmpdir(), 'hq-qa-x', name);
  fs.mkdirSync(base, { recursive: true });
  const t = new Date(), p2 = (n) => String(n).padStart(2, '0');
  const stamp = `${t.getFullYear()}${p2(t.getMonth() + 1)}${p2(t.getDate())}-${p2(t.getHours())}${p2(t.getMinutes())}${p2(t.getSeconds())}`;
  let d = path.join(base, `${stamp}-${process.pid}`);
  for (let n = 2; fs.existsSync(d) && n < 60; n++) d = path.join(base, `${stamp}-${process.pid}-${n}`);
  fs.mkdirSync(d, { recursive: true });
  const olds = fs.readdirSync(base).filter((x) => x !== path.basename(d)).sort();
  for (const x of olds.slice(0, Math.max(0, olds.length - (EV_KEEP - 1)))) { try { fs.rmSync(path.join(base, x), { recursive: true, force: true }); } catch (e) { /* lần chạy khác đang ghi */ } }
  return d;
}

/** sha ngắn + độ sạch của cây đang kiểm (git đọc từ ROOT = cwd) */
export function treeInfo() {
  const head = gitOk('rev-parse --short HEAD');
  const dirty = gitOk('status --porcelain');
  return { head, dirty: dirty == null ? null : dirty };
}

/** kiểm đầu mỗi phép trong chế độ ghi nền: cây phải là MỘT COMMIT SẠCH (như a-03). Trả { head } hoặc null (đã in dòng không đạt). */
export function checkCaptureTree(rep) {
  const { head, dirty } = treeInfo();
  if (!rep.check(!!head && dirty === '', `chế độ ghi nền: cây đang kiểm là một commit sạch (${head})`, `không ghi nền: ${head ? `cây còn thay đổi chưa commit (${(dirty || '').split('\n').filter(Boolean).length} dòng)` : 'không đọc được git ở cây đang kiểm'} — commit mã chưa sửa rồi chạy lại --capture`)) return null;
  return { head };
}

/** kiểm đầu mỗi phép trong chế độ SO: có bộ nền ghi rõ commit, và commit nền là tổ tiên của HEAD. Trả { head, nen } hoặc null. */
export function checkCompareTree(rep, jsonPath) {
  const { head } = treeInfo();
  let nen = null;
  try { nen = JSON.parse(fs.readFileSync(jsonPath, 'utf8')); } catch (e) { nen = null; }
  if (!rep.check(!!nen && !!nen.commit, `có bộ nền (${jsonPath.replace(/\\/g, '/')})`, `thiếu / hỏng bộ nền — ghi nền trên mã CHƯA sửa: node <script này> --capture`)) return null;
  if (head == null) rep.note('LƯU Ý: không đọc được git ở cây đang kiểm — không kiểm được commit nền có phải tổ tiên của HEAD');
  else rep.check(gitOk(`merge-base --is-ancestor ${nen.commit} HEAD`) !== null, `commit nền ${nen.commit} là tổ tiên của (hoặc chính) commit đang kiểm ${head}`, `commit nền ${nen.commit} KHÔNG phải tổ tiên của commit đang kiểm ${head} — bộ nền không phải số của «mã trước khi sửa» của cây này: ghi lại nền trên đúng commit nền`);
  return { head, nen };
}

// ── TÁP __perf (xem đầu file) ────────────────────────────────────────────────
export const PERF_TAP_SRC = `(() => {
  const S = (window.__hqAccPerfTap = { list: [], maxT: -1 });
  S.reset = () => { const sp = (window.__perf && window.__perf.spans) || []; S.maxT = sp.length ? sp[sp.length - 1][2] : -1; S.list = []; };
  setInterval(() => {
    const sp = (window.__perf && window.__perf.spans) || [];
    for (const e of sp) if (e[2] > S.maxT) { S.maxT = e[2]; if (S.list.length < 40000) S.list.push([e[0], e[1], e[2]]); }
  }, 250);
})();`;
/** bắt đầu một cửa sổ đo __perf (mốc = dòng cuối đang có — mọi dòng cũ bị loại) */
export const perfTapReset = (page) => page.evaluate(() => window.__hqAccPerfTap.reset());
/** đọc các dòng __perf đã ghi kể từ lần reset gần nhất: [[tên, ms, t]…] */
export const perfTapRead = (page) => page.evaluate(() => window.__hqAccPerfTap.list.slice());

/** gộp số đo của một cửa sổ __perf từ danh sách dòng [tên, ms, t]:
 *    maxLoop  khung DÀI NHẤT (dòng «loop» — một khung của vòng lặp chính)
 *    n200/n500  số KHUNG > 200 ms / > 500 ms (dòng «loop»)
 *    maxAny   đoạn việc dài nhất bất kể tên (luôn ≤ maxLoop — nằm trong một khung)
 *    total    TỔNG SPAN (cộng ms của mọi dòng — lượng việc chậm ≥ 8 ms của cửa sổ)
 *    top      8 tên chiếm tổng thời gian nhiều nhất (chẩn đoán) */
export function perfSum(list) {
  let maxAny = 0, maxLoop = 0, n200 = 0, n500 = 0, total = 0;
  const by = new Map();
  for (const [n, ms] of list) {
    total += ms; if (ms > maxAny) maxAny = ms;
    const e = by.get(n) || { count: 0, total: 0, max: 0 }; e.count++; e.total += ms; if (ms > e.max) e.max = ms; by.set(n, e);
    if (n === 'loop') { if (ms > maxLoop) maxLoop = ms; if (ms > 200) n200++; if (ms > 500) n500++; }
  }
  const top = [...by.entries()].map(([n, e]) => ({ n, count: e.count, total: e.total, max: e.max })).sort((a, b) => b.total - a.total).slice(0, 8);
  return { maxAny, maxLoop, n200, n500, total, lines: list.length, top };
}

/** chờ người chơi tới trong bán kính r của (x, z) — tối đa maxMs; trang đang chuyển cảnh thì bỏ qua lần đọc */
export async function waitArrive(page, x, z, r = 60, maxMs = 60000) {
  for (let t = 0; t * 400 < maxMs; t++) {
    try { const q = await playerWorld(page); if (Math.hypot(q[0] - x, q[1] - z) < r) return true; } catch (e) { /* đang chuyển cảnh */ }
    await sleep(400);
  }
  return false;
}

/** độ cao người chơi (phys.y) — không đọc được thì 0 (chỉ để đặt camera, không làm ngưỡng) */
export const playerY = (page) => page.evaluate(() => { const p = window.__hq?.player; return Math.round(p?.phys?.y ?? p?.pos?.y ?? 0) || 0; });

/** so một gói khung với ảnh nền ĐÚNG THEO PHÉP của a-03/_a-lib.mjs (compareCaptures + judge, sàn = max(sàn lần chạy này, sàn nền));
 *  khác nhau thì ghi 3 ảnh (nền / chạy / tô chỗ khác) vào thư mục bằng chứng hq-qa-x. Trả { ok, m, v } */
export async function xSameImage(rep, evD, tag, label, N, A, floor) {
  const m = compareCaptures(N, A), v = judge(m, floor);
  const ok = rep.check(v.ok, `${label}: khung hình giống nhau — ${fmtCmp(m)}`, `${label}: khung hình KHÁC nhau — ${v.why.join('; ')} · số đo: ${fmtCmp(m)}`);
  if (!v.ok) {
    try {
      await saveCapture(N, path.join(evD, `${tag}-nen.webp`)); await saveCapture(A, path.join(evD, `${tag}-chay.webp`));
      if (N.w === A.w && N.h === A.h) await saveDiffImage(diffImage(N, A), N.w, N.h, path.join(evD, `${tag}-khac.png`));
      rep.note(`  → ảnh để soi: ${evD}`);
    } catch (e) { rep.note(`  (không ghi được ảnh soi: ${e && e.message ? e.message : e})`); }
  }
  return { ok, m, v };
}

/** đích «đi xa» dùng chung x-01/x-02/x-03 — ĐÚNG BỘ đích của a-02 (phố / sảnh nghề, ≥ 1,3 km cách Sơn Môn;
 *  toạ độ lấy theo id từ danh sách trạm của game lúc chạy, thiếu thì dùng số ghi sẵn 13/12 của a-02) */
export const DESTS = [
  { id: null, name: 'Anh Hoa Ly', x: -1679, z: -81 },
  { id: 'trach', name: 'Sanh Trach Nhat', x: 1318.6, z: 19 },
  { id: 'thuvien', name: 'Thu Lau', x: 19, z: -1318.6 },
  { id: 'tuongphap', name: 'Sanh Tuong Phap', x: 945.8, z: -919 },
];
/** phân giải toạ độ đích theo danh sách trạm của game (như a-02) */
export async function resolveDest(page, d0) {
  const st = d0.id ? (await page.evaluate(() => (Array.isArray(window.__hq.STATIONS) ? window.__hq.STATIONS.map((s) => ({ id: s.id, x: s.world?.x, z: s.world?.z })) : []))).find((s) => s.id === d0.id) : null;
  return { name: d0.name, x: st && Number.isFinite(st.x) ? st.x : d0.x, z: st && Number.isFinite(st.z) ? st.z : d0.z };
}
