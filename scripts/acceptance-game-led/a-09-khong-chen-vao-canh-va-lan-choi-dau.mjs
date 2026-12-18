// ============================================================================
//  a-09 — KHÔNG CHẬM THÊM LÚC VÀO CẢNH, KHÔNG TĂNG DUNG LƯỢNG LẦN CHƠI ĐẦU, KHÔNG LÀM HỎNG BỘ ĐỆM.
//
//  Đo trên BẢN BUILD PRODUCTION của chính cây đang kiểm (vite build theo vite.config.js của cây, dựng ra thư
//  mục tạm — không ghi gì vào cây), người chơi LẦN ĐẦU (ngữ cảnh trình duyệt mới: chưa có bản lưu, chưa có
//  bộ đệm), giả lập iPhone 13 Pro, tải qua server tĩnh localhost gửi Cache-Control như bản production (immutable):
//    A. «lúc vào cảnh» — từ lúc mở trang tới lúc màn chờ ẩn đi.
//         THỜI GIAN THEO ĐỒNG HỒ KHÔNG KIỂM ĐƯỢC ở máy này: cùng một bản build vào cảnh sau 10…27 s tuỳ máy
//         đang bận hay rảnh (số ms chỉ in ra để tham khảo). Vậy «không chậm thêm» được kiểm bằng LƯỢNG VIỆC
//         phải làm xong trước khi cảnh hiện:
//           · byte tải xuống + số yêu cầu bắt đầu trước khi cảnh hiện
//           · việc đã làm trên GPU lúc cảnh vừa hiện: byte texture đã đẩy dữ liệu lên GPU (số texture), byte texture
//             được CẤP PHÁT bộ nhớ GPU (số đối tượng — kể cả đích kết xuất), byte texture còn sống, số shader đã
//             biên dịch, số programme đã liên kết, byte hình học còn sống trên GPU
//         (sửa nào thêm việc lúc khởi động — nạp trước texture / GLB, đẩy lại texture, biên dịch thêm shader — lộ
//         ở đây. Móc WebGL (_a-lib.mjs GL_HOOK_SRC) đếm mọi đường three.js r170 đi: texStorage2D + texSubImage2D,
//         texImage2D, texture nén; texture nén tính bằng byte thật — đột biến nạp sẵn 48 texture 512² trước khi cảnh
//         hiện bị bắt ở cả ba số texture)
//    B. «dung lượng lần chơi đầu»:
//         · từ lúc mở trang tới hết 60 giây đầu đứng ở chỗ xuất phát (đọc hướng dẫn): byte + số yêu cầu — cộng trùm cả
//           «trước khi cảnh hiện» và «60 giây đầu»: ranh giới «cảnh hiện» trượt theo độ bận của máy (đo 13/12 dưới tải
//           CPU của việc khác: cảnh hiện sau 77,7 s thay vì 21–26 s, 14 MB đồ còn dồn sang sau cảnh hiện — tổng hai
//           cửa sổ vẫn bằng đúng tổng của nền 84,91 MB / 213 yêu cầu) nên so từng cửa sổ riêng sẽ báo tăng oan;
//         · chuyến đi đầu (tới tiên phủ 290, đợi dựng trọn, về Sơn Môn, đứng thêm 20 s): byte + số yêu cầu
//    C. «lần chơi thứ hai»: đóng trang rồi mở lại game trong CÙNG trình duyệt (đã có bộ đệm): byte tải xuống tới
//         khi cảnh hiện — đồ đã tải lần đầu phải lấy từ bộ đệm của trình duyệt, không tải lại cả game.
//         (đo KHÔNG dùng page.route — đã dò trên máy này: bật route là Chromium tắt bộ đệm HTTP — và dùng ngữ cảnh
//         trình duyệt BỀN có profile trên đĩa: ở ngữ cảnh incognito của Playwright lần mở sau tải lại toàn bộ dù
//         server gửi Cache-Control: immutable; ở ngữ cảnh bền 210/212 tài nguyên lấy từ bộ đệm.)
//  Ngưỡng = so với SỐ NỀN ghi trên MÃ CHƯA SỬA (scripts/acceptance-game-led/a-09-nen/so-nen.json, ≥ 3 lần
//  chơi trên cùng máy; lấy số LỚN NHẤT của các lần đo — khi máy đang bị chia sẻ, cùng một bản tải ÍT hơn vì
//  lần chơi kết thúc trước khi đồ nền kịp nạp: đo 13/12 chuyến đi đầu 24 MB khi máy bận, 40–42 MB khi rảnh)
//  — xem LIMITS: byte ≤ nền × (1,02…1,5) + 0,3…6 MB, số yêu cầu / lượt / programme ≤ nền + 4…16.
//  Ghi nền chỉ chạy trên cây LÀ MỘT COMMIT SẠCH (từ chối cây còn thay đổi chưa commit); khi kiểm đòi commit
//  nền là tổ tiên của (hoặc chính) commit đang kiểm. Ghi lại nền khi cần (chỉ trên mã chưa sửa, cùng máy; một
//  lần chạy đo 3 lần chơi — nếu thiếu thì chạy lại, các lần đo cộng dồn):
//    node scripts/acceptance-game-led/a-09-khong-chen-vao-canh-va-lan-choi-dau.mjs --ghi-nen
//  Mã CHƯA sửa 13/12 (18:00, 388 s, chạy song song hai phép đo khác): 19 đạt / 0 không đạt → XANH — lần chơi 1: trước cảnh
//  76,70 MB / 204 yêu cầu, «60 giây đầu» 8,21 MB / 9; lần chơi 2 (vào cảnh sau 53 s thay vì 21–26 s): trước cảnh 70,74 MB / 180,
//  «60 giây đầu» 14,17 MB / 33 — hai lần đều có tổng trùm 84,91 MB / 213 yêu cầu = nền; chuyến đi đầu 14,39 MB / 42; lần chơi
//  thứ hai tải lại 0,00 MB. (So từng cửa sổ riêng như bản trước — 17:28, dưới tải CPU của việc khác — lần chơi 2 bị báo tăng
//  oan: «60 giây đầu» 14,07 MB so với nền 8,21 MB, 32 so với 9 yêu cầu; tổng trùm thì bằng nền.)
//  ĐỘT BIẾN trên bản sao mã gốc — nạp sẵn thêm 48 texture 512² (~50 MB) lên GPU trước khi cảnh hiện (m7, 18:43 với bản cuối
//  này, 401 s) → ĐỎ đúng 5 dòng: byte texture đã đẩy lên GPU trước khi cảnh hiện 221,92 MB so với nền 170,35 MB; 282 so với
//  230 texture; byte texture được cấp phát 291,05 so với 239,12 MB; 311 so với 259 đối tượng; byte còn sống 290,57 so với
//  238,65 MB (13 đạt / 5 không đạt). Lần 11:22 cùng đột biến mà XANH 15 / 0 là do móc WebGL đời trước bỏ sót texture đi
//  đường texStorage2D / texSubImage2D (xem PHIEN_BAN ở dưới) — đã sửa móc, hai lần sau (11:54 và lần này) đều bắt.
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-09-khong-chen-vao-canh-va-lan-choi-dau.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCheck, newIphonePage, newPageIn, enterWorld, sleep, travel, waitCrumb, crumbs, playerWorld, heavenPlots, plotArrival, GL_HOOK_SRC, MB, ROOT, viteBuildWebTemp, gitOk, evidenceDir } from './_a-lib.mjs';

const KB = MB / 1024;
const HERE = path.dirname(fileURLToPath(import.meta.url)); // thư mục của BỘ KIỂM
const NEN_DIR = path.join(HERE, 'a-09-nen');
const NEN_JSON = path.join(NEN_DIR, 'so-nen.json');
const RECORD = process.argv.includes('--ghi-nen');
const PHIEN_BAN = 3;                                        // cách đo; nền ghi bằng cách đo trước (bản 1: server không bộ đệm; bản 2: móc WebGL bỏ sót texture đi đường texStorage2D / texSubImage2D — nạp sẵn 48 texture 512² mà số đo không đổi) không dùng được
const STAND_MS = 60000, AFTER_BACK_MS = 20000;
const MAX_SESSIONS = RECORD ? 3 : 2;                         // số lần chơi đầu đo trong một lần chạy script (lần 1 kèm đo lần chơi thứ hai): ghi nền 3 (đủ nền trong một lần chạy), kiểm 2 (lấy số lớn hơn)
const BUDGET_MS = 285000;                                   // sau mốc này (kể từ lúc script bắt đầu) không bắt đầu lần chơi mới (một lần chơi ~130 s; script giới hạn 470 s)
const MIN_RUNS = 3;                                         // nền cần ≥ 3 lần đo

// ngưỡng so với nền: tên → [hệ số, phần đệm, nhãn]
const LIMITS = {
  sceneBytes: [1.02, 300 * KB, 'byte tải trước khi cảnh hiện'],
  sceneReq: [1, 4, 'yêu cầu bắt đầu trước khi cảnh hiện'],
  sceneTex: [1.05, 4 * MB, 'byte texture đã đẩy lên GPU trước khi cảnh hiện'],
  sceneTexN: [1, 8, 'texture đã đẩy dữ liệu lên GPU trước khi cảnh hiện'],
  sceneTexAlloc: [1.05, 4 * MB, 'byte texture được cấp phát bộ nhớ GPU trước khi cảnh hiện'],
  sceneTexAllocN: [1, 8, 'texture được cấp phát bộ nhớ GPU trước khi cảnh hiện'],
  sceneTexAlive: [1.05, 4 * MB, 'byte texture còn sống trên GPU lúc cảnh vừa hiện'],
  sceneCompiles: [1, 16, 'shader đã biên dịch trước khi cảnh hiện'],
  sceneLinks: [1, 4, 'programme đã liên kết trước khi cảnh hiện'],
  sceneBuf: [1.10, 6 * MB, 'byte hình học còn trên GPU lúc cảnh vừa hiện'],
  // «từ lúc mở trang tới hết 60 giây đầu»: cộng trùm hai cửa sổ «trước khi cảnh hiện» + «60 giây đầu» — ranh giới «cảnh hiện»
  // trượt theo độ bận của máy: dưới tải CPU của việc khác (đo 13/12) cảnh hiện sau 77,7 s thay vì 21–26 s, đồ còn lại
  // (hall_main, npc_*, master.hd, hero_m.hd) dồn sang «60 giây đầu»: 70,84 + 14,07 = 84,91 MB / 181 + 32 = 213 yêu cầu —
  // đúng tổng của nền (76,70 + 8,21 MB; 204 + 9). So từng cửa sổ riêng sẽ báo tăng oan; so tổng trùm thì không đổi.
  to60Bytes: [1.10, 2 * MB, 'byte tải từ lúc mở trang tới hết 60 giây đầu ở chỗ xuất phát'],
  to60Req: [1, 6, 'yêu cầu từ lúc mở trang tới hết 60 giây đầu ở chỗ xuất phát'],
  tripBytes: [1.05, 3 * MB, 'byte tải trong chuyến đi đầu (tiên phủ 290 → Sơn Môn)'],
  tripReq: [1, 8, 'yêu cầu trong chuyến đi đầu'],
  againBytes: [1.5, 300 * KB, 'byte tải xuống của lần chơi thứ hai (đã có bộ đệm) tới khi cảnh hiện'],
};
const ONLY_INFO = [
  ['enterMs', 'thời gian vào cảnh theo đồng hồ (ms) — CHỈ THAM KHẢO, không làm ngưỡng: ở máy này cùng một bản build nhích 10…27 s theo tải của máy'],
  ['longMs', 'tổng ms tác vụ dài (> 50 ms) trước khi cảnh hiện (chỉ tham khảo)'],
  ['long', 'số tác vụ dài trước khi cảnh hiện (chỉ tham khảo)'],
];
const isCount = (k) => k.endsWith('Req') || k === 'sceneLinks' || k === 'sceneTexN' || k === 'sceneTexAllocN' || k === 'sceneCompiles';
const fMB = (b) => `${(b / MB).toFixed(2)} MB`;
const fmtV = (k, v, raw = false) => (isCount(k) ? `${v}` : raw ? (v / MB).toFixed(2) : `${(v / MB).toFixed(2)} MB`);
const LIMIT_OF = (k, m) => m * LIMITS[k][0] + LIMITS[k][1];
const val = (r, k) => (k === 'to60Bytes' ? (r.to60Bytes ?? ((r.sceneBytes ?? 0) + (r.standBytes ?? 0))) : k === 'to60Req' ? (r.to60Req ?? ((r.sceneReq ?? 0) + (r.standReq ?? 0))) : r[k] ?? 0);   // lần đo không có số (vd không đo lần chơi thứ hai) coi là 0 — có điều kiện riêng bắt; nền ghi trước khi có khoá trùm thì cộng từ hai cửa sổ con

// ghi trong trang: thời điểm màn chờ ẩn (cảnh hiện) + việc GPU lúc đó + tác vụ dài trước đó
const NET_SRC = `(() => {
  try { performance.setResourceTimingBufferSize(50000); } catch (e) { /* */ }
  const S = (window.__hqAccNet = { seenLoading: false, tScene: null, glAtScene: null, liveAtScene: null, long: 0, longMs: 0 });
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) { if (S.tScene == null) { S.long++; S.longMs += e.duration; } } }).observe({ entryTypes: ['longtask'] }); } catch (e) { /* trình duyệt không có longtask */ }
  const tick = () => {
    const l = document.getElementById('hq-loading'), f = document.querySelector('.hq-loadfx');
    if (l && !l.hidden) S.seenLoading = true;
    if (S.seenLoading && S.tScene == null && !!window.__hq && !!window.__hq.renderer && l && l.hidden && (!f || f.hidden)) {
      S.tScene = performance.now();
      try { S.glAtScene = window.__hqAccGlUp ? window.__hqAccGlUp() : null; S.liveAtScene = window.__hqAccGlSum ? window.__hqAccGlSum() : null; } catch (e) { /* */ }
    }
  };
  const start = () => { if (!document.documentElement) return false; setInterval(tick, 20); tick(); return true; };
  if (!start()) { for (const ev of ['DOMContentLoaded', 'load', 'readystatechange']) document.addEventListener(ev, () => start(), { once: true }); }
})();`;

const collect = (page) => page.evaluate(() => {
  const S = window.__hqAccNet || {};
  const nav = performance.getEntriesByType('navigation')[0] || null;
  const res = performance.getEntriesByType('resource').map((e) => ({ s: e.startTime, e: e.responseEnd, b: e.transferSize || 0, n: e.name.replace(location.origin, '').split('?')[0], t: e.initiatorType }));
  if (nav) res.push({ s: 0, e: nav.responseEnd, b: nav.transferSize || 0, n: '/game.html', t: 'document' });
  return { tScene: S.tScene ?? null, glAtScene: S.glAtScene ?? null, liveAtScene: S.liveAtScene ?? null, long: S.long || 0, longMs: Math.round(S.longMs || 0), res };
});
const sumB = (l) => l.reduce((s, r) => s + r.b, 0);
const stat = (l) => ({ b: sumB(l), n: l.length });
const med = (arr) => { const s = [...arr].sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
const topList = (l, n = 6) => [...l].sort((a, b) => b.b - a.b).slice(0, n).map((r) => `${r.n.split('/').pop().slice(0, 44)} (${Math.round(r.b / 1024)} KB)`).join(', ');
const nowIn = (page) => page.evaluate(() => performance.now());
// (chế độ ghi nền) gộp MỘT lần đo hợp lệ vào file nền ngay khi đo xong — script bị đứt vì hết thời gian thì các lần
// đo đã xong vẫn còn, lần chạy sau cộng dồn. Trả toàn bộ các lần đo (cùng cách đo) đang có trong file.
const slim = (r) => { const { lists, again, ...x } = r; return x; };
function mergeInto(nenJson, r, head) {
  let old = [];
  try { old = (JSON.parse(fs.readFileSync(nenJson, 'utf8')).runs || []).filter((o) => o.phienBan === PHIEN_BAN && o.valid !== false); } catch (e) { old = []; }
  const all = r ? [...old.filter((o) => o.khi !== r.khi), slim(r)] : old;
  const m = {}; for (const k of Object.keys(LIMITS)) m[k] = med(all.filter((x) => x[k] != null || k.startsWith('to60')).map((x) => val(x, k)));
  fs.writeFileSync(nenJson, JSON.stringify({ phienBan: PHIEN_BAN, du: all.length >= MIN_RUNS, ghiLuc: new Date().toISOString(), ghiTren: 'mã CHƯA sửa', commit: head, ghiBoi: 'scripts/acceptance-game-led/a-09-khong-chen-vao-canh-va-lan-choi-dau.mjs --ghi-nen', med: m, runs: all }, null, 1));
  return all;
}

await runCheck('a-09 — không chậm thêm lúc vào cảnh, không tăng dung lượng lần chơi đầu, không làm hỏng bộ đệm', async ({ rep, R }) => {
  const tStart = Date.now();
  const head = gitOk('rev-parse --short HEAD');
  let nen = null;
  if (!RECORD) { try { nen = JSON.parse(fs.readFileSync(NEN_JSON, 'utf8')); } catch (e) { nen = null; } }
  // nền ghi trước khi có khoá trùm «tới hết 60 giây đầu»: tính bổ sung từ hai cửa sổ con của từng lần nền
  if (!RECORD && nen && Array.isArray(nen.runs)) for (const k of Object.keys(LIMITS)) if (!Number.isFinite(nen.med?.[k])) { nen.med = nen.med || {}; nen.med[k] = med(nen.runs.map((r) => val(r, k))); }
  if (RECORD) {
    const dirty = gitOk('status --porcelain');
    if (!rep.check(!!head && dirty === '', 'chế độ ghi nền: cây đang kiểm là một commit sạch (mã chưa sửa đã được commit)', `không ghi nền: ${head ? `cây còn thay đổi chưa commit (${(dirty || '').split('\n').filter(Boolean).length} dòng) — commit mã chưa sửa rồi chạy lại --ghi-nen` : 'không đọc được git ở cây đang kiểm'}`)) return;
    fs.mkdirSync(NEN_DIR, { recursive: true });
    rep.note(`CHẾ ĐỘ GHI NỀN — ghi cho commit ${head} (${gitOk('log -1 --format=%s') || ''}); chỉ chạy trên mã CHƯA sửa`);
  } else {
    if (!rep.check(!!nen && !!nen.med && typeof nen.med === 'object' && nen.phienBan === PHIEN_BAN && Array.isArray(nen.runs) && nen.runs.length >= MIN_RUNS && Object.keys(LIMITS).every((k) => Number.isFinite(nen.med[k])), `có số nền (${path.relative(path.dirname(HERE), NEN_JSON).replace(/\\/g, '/')}, cách đo bản ${PHIEN_BAN}, ${nen?.runs?.length ?? 0} lần đo)`, `thiếu / hỏng / cũ cách đo số nền ${NEN_JSON} (cần cách đo bản ${PHIEN_BAN}, ≥ ${MIN_RUNS} lần đo) — ghi nền trên mã CHƯA sửa: node scripts/acceptance-game-led/a-09-khong-chen-vao-canh-va-lan-choi-dau.mjs --ghi-nen (chạy 2 lần)`)) return;
    if (nen.commit) {
      if (head == null) rep.note('LƯU Ý: không đọc được git ở cây đang kiểm — không kiểm được commit nền có phải tổ tiên của HEAD');
      else rep.check(gitOk(`merge-base --is-ancestor ${nen.commit} HEAD`) !== null, `commit nền ${nen.commit} là tổ tiên của (hoặc chính) commit đang kiểm ${head}`, `commit nền ${nen.commit} KHÔNG phải tổ tiên của commit đang kiểm ${head} — số nền không phải số của «mã trước khi sửa» của cây này: ghi lại nền trên đúng commit nền`);
    }
  }

  // ── dựng bản build production của cây đang kiểm ──
  const tBuild = Date.now();
  let out;
  try { out = await viteBuildWebTemp(R); } catch (e) { rep.fail(`không dựng được bản build production của cây đang kiểm: ${String(e && e.message ? e.message : e).slice(0, 300)}`); return; }
  rep.note(`bản build production dựng xong sau ${((Date.now() - tBuild) / 1000).toFixed(1)} s → ${out}`);
  const srv = await R.serveStatic(out, path.join(ROOT, 'public'));

  const plots = await heavenPlots();
  const P = plots.find((p) => p.h === 290);
  const A = P ? plotArrival(P) : null;
  const runs = [];
  for (let k = 0; k < MAX_SESSIONS; k++) {
    if (k > 0 && Date.now() - tStart > BUDGET_MS) { rep.note(`dừng ở ${k} lần chơi (hết thời gian của script)`); break; }
    // ngữ cảnh trình duyệt MỚI (profile đĩa mới) = người chơi lần đầu: không bản lưu, không bộ đệm. Không dùng page.route
    // (tắt bộ đệm HTTP); ngữ cảnh bền để lần chơi thứ hai trong cùng «trình duyệt» thật sự có bộ đệm
    const s = await newIphonePage(R, { initScripts: [GL_HOOK_SRC, NET_SRC], noRoute: true, persistent: true });
    const { page, net } = s;
    const enterMs = await enterWorld(page, srv.base);
    const base = await playerWorld(page);
    await sleep(STAND_MS + 700);                                             // 60 giây đầu ở chỗ xuất phát
    const legs = {};
    let vox = false, okGo = false, okBack = false, back = false, tGo = 0, tArr = 0, tBack = 0, tBase = 0, tEnd = 0;
    if (A && P) {
      const before = await crumbs(page);
      tGo = await nowIn(page);
      okGo = await travel(page, A[0], A[1], 'chuyến đầu tới tiên phủ 290');
      vox = await waitCrumb(page, /khối va chạm xong/, { after: before, maxMs: 70000 });
      tArr = await nowIn(page);
      await sleep(8000);                                                     // đứng trong phủ cho đồ của phủ nạp đủ
      tBack = await nowIn(page);
      okBack = await travel(page, base[0], base[1], 'về Sơn Môn');
      for (let t = 0; t < 60 && !back; t++) { const q = await playerWorld(page); if (Math.hypot(q[0] - base[0], q[1] - base[1]) < 2) back = true; else await sleep(500); }
      tBase = await nowIn(page);
      await sleep(AFTER_BACK_MS);
      tEnd = await nowIn(page);
    }
    const c = await collect(page);
    const tS = c.tScene, t1 = tS + STAND_MS;
    const ph = (a, b) => c.res.filter((r) => r.s > a && r.s <= b);
    const L = { go: ph(t1, tGo), build: ph(tGo, tArr), stay: ph(tArr, tBack), back: ph(tBack, tBase), tail: ph(tBase, tEnd) };
    const trip = ph(t1, tEnd);
    const g = c.glAtScene || {}, lv = c.liveAtScene || {};
    const r = {
      phienBan: PHIEN_BAN, khi: new Date().toISOString(), enterMs,
      sceneBytes: sumB(ph(-1, tS)), sceneReq: ph(-1, tS).length,
      sceneTex: g.texBytes ?? 0, sceneTexN: g.texN ?? 0, sceneTexAlloc: g.texAllocBytes ?? 0, sceneTexAllocN: g.texAllocN ?? 0, sceneTexAlive: lv.tex ?? 0, sceneCompiles: g.compiles ?? 0, sceneLinks: g.links ?? 0, sceneBuf: lv.buf ?? 0,
      standBytes: sumB(ph(tS, t1)), standReq: ph(tS, t1).length,
      to60Bytes: sumB(ph(-1, t1)), to60Req: ph(-1, t1).length,
      tripBytes: sumB(trip), tripReq: trip.length,
      totalBytes: sumB(c.res), totalReq: c.res.length,
      legs: Object.fromEntries(Object.entries(L).map(([n, l]) => [n, stat(l)])),
      long: c.long, longMs: c.longMs, apiCalls: net.api.length, notFound: net.bad.length,
      againBytes: null, againReq: null,
      valid: tS != null && !!c.glAtScene && c.glAtScene.texAllocBytes != null && !!c.liveAtScene && !!A && okGo && vox && okBack && back && net.pageErrors.length === 0,
      errs: net.pageErrors.slice(0, 3), lists: { scene: ph(-1, tS), stand: ph(tS, t1), trip },
    };
    // ── C. lần chơi thứ hai trong CÙNG trình duyệt (đóng trang cũ, mở lại) ──
    let again = null;
    if (k === 0 && r.valid) {
      await page.close();
      const b = await newPageIn(R, s);
      again = { valid: false, list: [] };
      try {
        again.enterMs = await enterWorld(b.page, srv.base);
        const c2 = await collect(b.page);
        const sc2 = c2.res.filter((x) => x.s <= c2.tScene), assets = sc2.filter((x) => x.t !== 'document');
        again.againBytes = sumB(sc2); again.againReq = sc2.length;
        again.cached = assets.filter((x) => x.b === 0).length; again.assets = assets.length;
        again.list = sc2.filter((x) => x.b > 0);
        again.valid = c2.tScene != null && b.net.pageErrors.length === 0 && b.net.external.length === 0;
        if (!again.valid) again.err = c2.tScene == null ? 'không thấy cảnh hiện' : b.net.pageErrors.length ? `lỗi JavaScript: ${b.net.pageErrors[0]}` : 'trang có yêu cầu ra ngoài localhost';
      } catch (e) { again.err = String(e && e.message ? e.message : e).split('\n')[0].slice(0, 200); }
      if (again.valid) { r.againBytes = again.againBytes; r.againReq = again.againReq; }
      r.again = again;
    }
    runs.push(r);
    if (RECORD && r.valid) { try { mergeInto(r); } catch (e) { rep.fail(`không ghi được lần đo ${k + 1} vào file nền: ${String(e && e.message ? e.message : e).slice(0, 200)}`); } }
    const lg = Object.entries(r.legs).map(([n, s2]) => `${n} ${fMB(s2.b)}/${s2.n}`).join(' · ');
    rep.note(`lần chơi ${k + 1}: vào cảnh sau ${enterMs} ms · ${r.valid ? 'hợp lệ' : `KHÔNG hợp lệ (thấy cảnh=${tS != null}, móc GPU=${!!c.glAtScene}/${c.glAtScene?.texAllocBytes != null}/${!!c.liveAtScene}, đi=${okGo}, dựng trọn=${vox}, về=${okBack}/${back}, lỗi=${JSON.stringify(r.errs)})`}`);
    rep.note(`  trước khi cảnh hiện: ${fMB(r.sceneBytes)} / ${r.sceneReq} yêu cầu bắt đầu · GPU: ${fMB(r.sceneTex)} texture đẩy lên (${r.sceneTexN} texture), ${fMB(r.sceneTexAlloc)} texture cấp phát (${r.sceneTexAllocN} đối tượng), ${fMB(r.sceneTexAlive)} texture còn sống, ${fMB(r.sceneBuf)} hình học còn sống, ${r.sceneCompiles} shader biên dịch, ${r.sceneLinks} programme liên kết · tác vụ dài ${r.long} (=${r.longMs} ms)`);
    rep.note(`  60 giây đầu: ${fMB(r.standBytes)} / ${r.standReq} yêu cầu (từ lúc mở trang tới hết 60 giây đầu: ${fMB(r.to60Bytes)} / ${r.to60Req}) · chuyến đi đầu: ${fMB(r.tripBytes)} / ${r.tripReq} yêu cầu [${lg}] · cả lần chơi: ${fMB(r.totalBytes)} / ${r.totalReq} yêu cầu · gọi API localhost ${r.apiCalls} (trả 404: ${r.notFound})`);
    if (again) rep.note(`  lần chơi thứ hai (cùng trình duyệt, đã có bộ đệm): ${again.valid ? 'hợp lệ' : `KHÔNG hợp lệ (${again.err || 'không đo được'})`} · vào cảnh sau ${again.enterMs ?? '?'} ms · tải xuống ${Number.isFinite(again.againBytes) ? fMB(again.againBytes) : '?'} qua ${again.againReq ?? '?'} mục tới khi cảnh hiện${again.assets != null ? ` (${again.cached}/${again.assets} tài nguyên lấy từ bộ đệm)` : ''}${again.list.length ? ` · có tải xuống: ${topList(again.list, 5)}` : ''}`);
    await s.ctx.close();
  }
  const good = runs.filter((r) => r.valid);
  const goodAgain = good.filter((r) => r.again?.valid);
  try { const ev = evidenceDir('a-09'); fs.writeFileSync(path.join(ev, 'so-do.json'), JSON.stringify({ commit: head, cheDo: RECORD ? 'ghi nền' : 'kiểm', nen: RECORD || !nen ? null : { commit: nen.commit, ghiLuc: nen.ghiLuc }, runs: runs.map(({ lists, ...x }) => (x.again ? { ...x, again: { ...x.again, list: undefined } } : x)) }, null, 1)); } catch (e) { /* không ghi được thì thôi */ }

  if (RECORD) {
    // các lần đo hợp lệ đã được ghi vào file nền ngay sau mỗi lần chơi; ở đây chỉ tổng kết
    const all = mergeInto(NEN_JSON, null, head), old = all.filter((o) => !good.some((g) => g.khi === o.khi));
    const keys = Object.keys(LIMITS), m = {}; for (const k of keys) m[k] = med(all.filter((r) => r[k] != null).map((r) => r[k]));
    const enough = all.length >= MIN_RUNS;
    rep.check(goodAgain.length >= 1, 'đo được lần chơi thứ hai (đã có bộ đệm) ở lần chơi 1', 'không đo được lần chơi thứ hai — nền thiếu số «lần chơi thứ hai»; chạy lại --ghi-nen');
    rep.check(enough, `đủ ≥ ${MIN_RUNS} lần đo hợp lệ để ghi nền (có ${all.length}: lần này ${good.length}, đã có ${old.length})`, `mới có ${all.length} lần đo hợp lệ (lần này ${good.length}, đã có ${old.length}) — chạy lại --ghi-nen trên mã CHƯA sửa để cộng dồn`);
    if (!all.length) return;
    for (const k of keys) rep.note(`  nền ${LIMITS[k][2]}: trung vị ${fmtV(k, m[k])} · các lần: ${all.map((r) => fmtV(k, val(r, k), true)).join(' / ')} · giới hạn khi kiểm ${fmtV(k, LIMIT_OF(k, m[k]))}`);
    for (const n of ['go', 'build', 'stay', 'back', 'tail']) rep.note(`  nền chặng «${n}» của chuyến đi đầu: ${all.map((r) => (r.legs?.[n] ? `${(r.legs[n].b / MB).toFixed(2)} MB/${r.legs[n].n}` : '?')).join(' · ')}`);
    rep.note(`đã ghi ${all.length} lần đo vào ${NEN_JSON} (commit ${head})${enough ? '' : ' — CHƯA đủ, chạy lại --ghi-nen để cộng dồn'}`);
    return;
  }

  // ── chế độ KIỂM: so với nền ──
  rep.check(good.length >= 1, `chạy được ít nhất một lần chơi đầu hợp lệ (có ${good.length}/${runs.length})`, `không có lần chơi nào hợp lệ — không kết luận được`);
  rep.check(goodAgain.length >= 1, `đo được lần chơi thứ hai trong cùng trình duyệt (có ${goodAgain.length})`, `không đo được lần chơi thứ hai (${runs[0]?.again?.err || 'lần chơi 1 không hợp lệ'}) — không kiểm được «đồ đã tải lấy từ bộ đệm»`);
  if (good.length) {
    const worst = good.reduce((a, r) => { for (const k of Object.keys(LIMITS)) a[k] = Math.max(a[k] ?? 0, val(r, k)); a.enterMs = Math.max(a.enterMs ?? 0, r.enterMs); a.longMs = Math.max(a.longMs ?? 0, r.longMs); a.long = Math.max(a.long ?? 0, r.long); return a; }, {});
    const nenMax = (k) => Math.max(...nen.runs.map((r) => val(r, k)));   // nền = số lớn nhất của các lần đo trên mã cũ
    for (const [k, [, , label]] of Object.entries(LIMITS)) {
      const baseV = nenMax(k), lim = LIMIT_OF(k, baseV), v = worst[k];
      rep.check(v <= lim, `${label} không tăng: ${fmtV(k, v)} (nền ${fmtV(k, baseV)}, cho tới ${fmtV(k, lim)})`, `${label} TĂNG: ${fmtV(k, v)} so với nền ${fmtV(k, baseV)} (cho tới ${fmtV(k, lim)}; ${isCount(k) ? `+${v - baseV}` : `+${fMB(v - baseV)}`})`);
    }
    for (const [k, label] of ONLY_INFO) rep.note(`  ${label}: lần này ${runs.map((r) => r[k]).join(' / ')} · nền ${nen.runs.map((r) => r[k]).join(' / ')}`);
    for (const k of Object.keys(LIMITS)) if (worst[k] > LIMIT_OF(k, nenMax(k))) {
      const r = k === 'againBytes' ? goodAgain.find((x) => x.again.againBytes === worst[k]) : good.find((x) => val(x, k) === worst[k]);
      if (k === 'againBytes') rep.note(`  → những mục có tải xuống trong lần chơi thứ hai: ${topList(r.again.list, 8)} (${r.again.assets - r.again.cached}/${r.again.assets} tài nguyên không lấy từ bộ đệm)`);
      else if (k.endsWith('Bytes') && /^(scene|stand|trip|to60)/.test(k)) { const phName = k.startsWith('scene') ? 'scene' : k.startsWith('stand') ? 'stand' : k.startsWith('to60') ? 'to60' : 'trip'; rep.note(`  → ${LIMITS[k][2]} — những yêu cầu lớn nhất của lần chơi đó trong giai đoạn này: ${topList(phName === 'to60' ? [...r.lists.scene, ...r.lists.stand] : r.lists[phName])}`); }
      else rep.note(`  → ${LIMITS[k][2]} — số đo việc làm trên GPU (không phải do tải xuống): bản sửa nạp / biên dịch thêm trước khi cảnh hiện`);
    }
    rep.note(`  nền = số lớn nhất trong ${nen.runs.length} lần đo trên ${nen.ghiTren} (commit ${nen.commit}, ghi ${nen.ghiLuc}); theo từng lần: ${nen.runs.map((r) => `cảnh ${fmtV('sceneBytes', r.sceneBytes, true)} MB/${r.sceneReq} · tới hết 60 giây ${fmtV('to60Bytes', val(r, 'to60Bytes'), true)} MB/${val(r, 'to60Req')} · chuyến ${fmtV('tripBytes', r.tripBytes, true)} MB/${r.tripReq}`).join('  |  ')}`);
  }
}, { limitMs: 470000 });
