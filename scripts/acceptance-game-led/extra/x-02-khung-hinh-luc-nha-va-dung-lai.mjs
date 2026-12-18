// ============================================================================
//  x-02 — PHÉP ĐO BỔ SUNG (không thuộc phán quyết của bộ 16 phép) — KHUNG HÌNH LÚC NHẢ VÀ LÚC DỰNG LẠI:
//         đo __perf (window.__perf — src/game/perf.js: đoạn việc ≥ 8 ms của luồng chính) trong 3 cửa
//         sổ nhạy của việc «nhả vùng công trình khi ở ngoài tầm nhìn / xa, dựng lại khi nhìn lại», để
//         bản sửa mà GIẬT khung hình lúc nhả / lúc dựng lại thì bị bắt.
//
//  Kịch bản (giả lập iPhone 13 Pro, bản dev của chính cây đang kiểm, cwd = cây đang kiểm):
//    vào game ở Sơn Môn → 4 chuyến đi xa KHỨ HỒI đúng kiểu a-02 (đứng đích 25 s) → chuyến 5 đi MỘT CHIỀU
//    tới Anh Hoa Lý → tới nơi thì mở 3 cửa sổ đo:
//      (a) 0–45 s sau khi TỚI NƠI chuyến 5  — «LÚC NHẢ»: vùng vừa rời bị nhả, cảnh quanh nơi đến còn dựng dở;
//      (b) quay camera 180° (renderer.setView { yaw: yaw + π } — camera thật của người chơi) rồi 0–30 s
//          — «LÚC DỰNG LẠI»: vùng vừa rơi ra ngoài tầm nhìn được dựng lại;
//      (c) một cú XOAY CHẬM 360° trong 30 s (24 bước × 15°, mỗi bước 1,25 s) — quét mọi hướng quay qua.
//  Cửa sổ đo bằng TÁP __perf (extra/_x-lib.mjs): sao chép mọi dòng MỚI của __perf.spans vào
//  window.__hqAccPerfTap mỗi 250 ms — không sợ mảng trôi 2000 dòng của __perf. «Khung hình» = dòng tên
//  «loop» (main.js record('loop', …) mỗi vòng lặp chính); các dòng khác ('render', 'frame:js', 'load:*',
//  'f:*') là đoạn việc bên trong khung, chỉ dùng cho tổng span và bảng chẩn đoán.
//
//  Số đo mỗi cửa sổ: khung dài nhất (maxLoop), số khung > 200 ms (CHỈ IN), số khung > 500 ms,
//  tổng span (cộng ms mọi dòng), bảng 8 tên chiếm nhiều thời gian nhất.
//
//  Ngưỡng ĐÃ ĐỊNH TRƯỚC:
//    · CỨNG: trong MỌI cửa sổ KHÔNG khung hình nào > 500 ms (máy để bàn) — vượt là KHÔNG ĐẠT;
//    · SO NỀN (--capture ghi số nền trên mã chưa sửa): maxLoop của mỗi cửa sổ phải ≤ nền × 1,10 + 20 ms —
//      vượt là KHÔNG ĐẠT (công thức cùng họ với x-03; n200 / tổng span chỉ in kèm số nền để soi);
//    · trạng thái: không có lỗi JavaScript chưa bắt.
//  Chế độ --capture (alias --ghi-nen, CHỈ trên mã chưa sửa đã commit): ghi extra/x-02-nen/_khung.json
//  (commit + 3 cửa sổ số). Chạy: cwd = cây đang kiểm;
//    node "<bộ kiểm>/scripts/acceptance-game-led/extra/x-02-khung-hinh-luc-nha-va-dung-lai.mjs" --capture
//  Exit code: 0 = đạt · 1 = có dòng không đạt về mã · 2 = mọi dòng không đạt đều vô hiệu.
//  Lưu ý biên: __perf chỉ ghi đoạn việc ≥ 8 ms — khung 60 FPS khoẻ mạnh không được ghi, đúng ý phép đo
//  (chỉ quan tâm khung GIẬT); tổng span của cửa sổ (a) phụ thuộc việc nạp cảnh lúc tới nơi — bản sửa làm
//  NHẸ hơn nền là chuyện tốt, chỉ chiều vượt nền mới rớt.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import {
  runCheck, newIphonePage, enterWorld, sleep, travel, QUALITY_MID,
  nenDir, checkCaptureTree, checkCompareTree, PERF_TAP_SRC, perfTapReset, perfTapRead, perfSum,
  resolveDest, waitArrive, DESTS,
} from './_x-lib.mjs';

const RECORD = process.argv.includes('--capture') || process.argv.includes('--ghi-nen');
const NEN_DIR = nenDir('x-02'), NEN_JSON = path.join(NEN_DIR, '_khung.json');
const TRIPS_RT = 4, STAY_AWAY = 25000;   // 4 chuyến khứ hồi kiểu a-02
const DEST5_IDX = 0;                     // chuyến 5 đi MỘT CHIỀU tới đích này rồi Ở LẠI
const WIN_A_MS = 45000, WIN_B_MS = 30000, WIN_C_MS = 30000;
const C_STEPS = 24, C_STEP_MS = 1250;    // 24 × 15° × 1,25 s = 360° trong 30 s
const HARD_MS = 500;                     // NGƯỠNG CỨNG: không khung nào > 500 ms (máy để bàn)
const SOFT_MS = 200;                     // chỉ in ra
const BASE_REL = 1.10, BASE_ADD = 20;    // SO NỀN: maxLoop ≤ nền × 1,10 + 20 ms
const LIMIT_MS = 900000;                 // trần 15 phút

const fmtWin = (tag, s) => `${tag}: khung dài nhất ${s.maxLoop} ms · khung > ${SOFT_MS} ms: ${s.n200} · > ${HARD_MS} ms: ${s.n500} · tổng span ${s.total} ms (${s.lines} dòng ≥ 8 ms) · đoạn dài nhất bất kể tên ${s.maxAny} ms`;
const relOver = (cur, nen, k) => cur.maxLoop > nen.maxLoop * BASE_REL + BASE_ADD
  ? `khung dài nhất ${cur.maxLoop} ms > nền ${nen.maxLoop} ms × ${BASE_REL} + ${BASE_ADD} ms` : null;

await runCheck('x-02 — khung hình lúc nhả (0–45 s sau khi tới nơi chuyến 5), lúc dựng lại (sau khi quay 180°) và lúc xoay chậm 360°: không khung nào > 500 ms', async ({ rep, R }) => {
  const tree = RECORD ? checkCaptureTree(rep) : checkCompareTree(rep, NEN_JSON);
  if (!tree) return;

  const srv = await R.devServer();
  const { page, net } = await newIphonePage(R, { initScripts: [PERF_TAP_SRC], storage: QUALITY_MID, fixedClock: true });
  const bootMs = await enterWorld(page, srv.base);
  rep.note(`vào game sau ${bootMs} ms · server dev ${srv.base}${RECORD ? ` · CHẾ ĐỘ GHI NỀN cho commit ${tree.head}` : ''}`);
  if (!rep.check(await page.evaluate(() => !!window.__perf && Array.isArray(window.__perf.spans) && typeof window.__hqAccPerfTap?.reset === 'function' && typeof window.__hq?.api?.travel === 'function' && typeof window.__hq?.renderer?.setView === 'function'), 'window.__perf + táp __perf + móc đo của game (api.travel, renderer.setView) có mặt', 'thiếu window.__perf / táp / __hq — không đo được')) return;

  // ── 4 chuyến khứ hồi kiểu a-02 ──
  const base = await page.evaluate(() => { const p = window.__hq.player; return [Math.round(p.phys.x), Math.round(p.phys.z)]; });
  for (let k = 0; k < TRIPS_RT; k++) {
    const dest = await resolveDest(page, DESTS[k % DESTS.length]);
    const out = await travel(page, dest.x, dest.z, `x-02 chuyến ${k + 1} tới ${dest.name}`);
    await sleep(STAY_AWAY);
    const back = out ? await travel(page, base[0], base[1], `x-02 chuyến ${k + 1} về Sơn Môn`) : false;
    const home = back ? await waitArrive(page, base[0], base[1], 2, 45000) : false;
    rep.note(`chuyến ${k + 1} (khứ hồi): ${dest.name} · đi=${out} về=${back} về đúng điểm=${home}`);
    if (!out || !back || !home) { rep.fail(`chuyến ${k + 1}: game không nhận lệnh đi / không về được — kịch bản hỏng, không đo được`); return; }
  }

  // ── chuyến 5: đi MỘT CHIỀU, tới nơi thì mở cửa sổ (a) ──
  const dest5 = await resolveDest(page, DESTS[DEST5_IDX]);
  if (!(await travel(page, dest5.x, dest5.z, `x-02 chuyến 5 tới ${dest5.name} (ở lại)`))) { rep.fail('chuyến 5: game không nhận lệnh đi — không đo được'); return; }
  const arrived = await waitArrive(page, dest5.x, dest5.z, 60, 60000);
  if (!rep.check(arrived, `chuyến 5 tới nơi (${dest5.name}, cách Sơn Môn ${Math.round(Math.hypot(dest5.x - base[0], dest5.z - base[1]))} m) — mở cửa sổ đo`, 'chuyến 5 không tới nơi trong 60 s — không đo được')) return;

  // cửa sổ (a): 0–45 s sau khi tới nơi — LÚC NHẢ
  await perfTapReset(page);
  await sleep(WIN_A_MS);
  const A = perfSum(await perfTapRead(page));
  rep.note(fmtWin('cửa sổ (a) lúc nhả — 0–45 s sau khi tới nơi', A));

  // cửa sổ (b): quay camera 180° bằng camera thật của người chơi rồi 0–30 s — LÚC DỰNG LẠI
  const yaw0 = await page.evaluate(() => window.__hq.renderer.yaw);
  await page.evaluate((y) => window.__hq.renderer.setView({ yaw: y + Math.PI }), yaw0);
  await perfTapReset(page);
  await sleep(WIN_B_MS);
  const B = perfSum(await perfTapRead(page));
  rep.note(fmtWin('cửa sổ (b) lúc dựng lại — 0–30 s sau khi quay 180°', B));

  // cửa sổ (c): xoay chậm 360° trong 30 s
  await perfTapReset(page);
  for (let i = 1; i <= C_STEPS; i++) {
    await page.evaluate((y) => window.__hq.renderer.setView({ yaw: y }), yaw0 + (i * 2 * Math.PI) / C_STEPS);
    await sleep(C_STEP_MS);
  }
  const C = perfSum(await perfTapRead(page));
  rep.note(fmtWin('cửa sổ (c) xoay chậm 360° / 30 s', C));

  // ── điều kiện ──
  const wins = { a: A, b: B, c: C }, ten = { a: '(a) lúc nhả (0–45 s sau khi tới nơi chuyến 5)', b: '(b) lúc dựng lại (0–30 s sau khi quay 180°)', c: '(c) xoay chậm 360° trong 30 s' };
  for (const k of ['a', 'b', 'c']) {
    rep.check(wins[k].maxLoop <= HARD_MS && wins[k].n500 === 0, `${ten[k]}: không khung hình nào > ${HARD_MS} ms (khung dài nhất ${wins[k].maxLoop} ms, ${wins[k].n500} khung > ${HARD_MS} ms)`, `${ten[k]}: có khung hình ${wins[k].maxLoop} ms > ${HARD_MS} ms (${wins[k].n500} khung) — GIẬT khung lúc ${k === 'a' ? 'nhả vùng công trình' : k === 'b' ? 'dựng lại khi quay camera' : 'quay chậm qua các hướng'}`);
  }
  if (RECORD) {
    fs.mkdirSync(NEN_DIR, { recursive: true });
    fs.writeFileSync(NEN_JSON, JSON.stringify({ ghiLuc: new Date().toISOString(), commit: tree.head, script: 'x-02', phuongPhap: '4 chuyến khứ hồi kiểu a-02 + chuyến 5 một chiều tới Anh Hoa Lý; __perf qua táp (extra/_x-lib.mjs); khung = dòng «loop»', dest5, windows: { a: A, b: B, c: C }, nguong: { hardMs: HARD_MS, baseRel: BASE_REL, baseAddMs: BASE_ADD } }, null, 1));
    rep.note(`đã ghi số nền → ${NEN_JSON.replace(/\\/g, '/')}`);
  } else {
    const nen = tree.nen.windows;
    for (const k of ['a', 'b', 'c']) {
      const over = relOver(wins[k], nen[k], k);
      rep.check(!over, `${ten[k]}: khung dài nhất ${wins[k].maxLoop} ms ≤ nền ${nen[k].maxLoop} ms × ${BASE_REL} + ${BASE_ADD} ms`, `${ten[k]}: ${over} — nhả / dựng lại làm khung tệ hơn bản chưa sửa`);
      rep.note(`${ten[k]}: nền → chạy: khung dài nhất ${nen[k].maxLoop} → ${wins[k].maxLoop} ms · khung > ${SOFT_MS} ms: ${nen[k].n200} → ${wins[k].n200} · tổng span ${nen[k].total} → ${wins[k].total} ms`);
    }
  }
  rep.note('bảng chẩn đoán cửa sổ (a): ' + A.top.map((t) => `${t.n} ×${t.count} (tối đa ${t.max} ms)`).join(' · '));
  rep.note('bảng chẩn đoán cửa sổ (b): ' + B.top.map((t) => `${t.n} ×${t.count} (tối đa ${t.max} ms)`).join(' · '));
  rep.note('bảng chẩn đoán cửa sổ (c): ' + C.top.map((t) => `${t.n} ×${t.count} (tối đa ${t.max} ms)`).join(' · '));
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong lúc đi về và quay camera', net.pageErrors.slice(0, 3).join(' | '));
}, { limitMs: LIMIT_MS });
