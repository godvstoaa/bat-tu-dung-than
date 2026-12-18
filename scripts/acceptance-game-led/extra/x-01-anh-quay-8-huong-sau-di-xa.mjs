// ============================================================================
//  x-01 — PHÉP ĐO BỔ SUNG (không thuộc phán quyết của bộ 16 phép) — ẢNH 8 HƯỚNG SAU KHI ĐI XA:
//         «đi xa rồi quay camera lại thì công trình (landmarks) phải còn đủ, không biến mất /
//         không đột mọc», và mỗi lần quay không được chờ cảnh dựng lại quá lâu.
//
//  Mục đích: bản sửa «nhả vùng công trình khi ở ngoài tầm nhìn / xa, dựng lại khi nhìn lại» mà
//  gỡ sai / dựng lại sai thì sau chuỗi đi xa, khi người chơi quay camera quanh từng hướng sẽ có
//  hướng THIẾU công trình hoặc công trình hiện sai — phép so ảnh với nền (đúng phép so ảnh của
//  a-03/_a-lib.mjs, cùng ngưỡng LIM) bắt được; việc dựng lại chậm thì đo thời gian đứng yên thấy.
//
//  Kịch bản (giả lập iPhone 13 Pro, bản dev của chính cây đang kiểm, cwd = cây đang kiểm):
//    vào game ở Sơn Môn → 5 chuyến đi xa KHỨ HỒI đúng kiểu a-02 (đích ciclo qua 4 phố/sảnh nghề,
//    đứng đích 25 s, về đúng điểm cũ) → ĐỨNG YÊN 45 s → QUAY camera đủ 8 HƯỚNG (mỗi hướng 45°,
//    camera gỡ lỗi của game setDebugCam: đặt sau lưng người chơi 40 m, cao 26 m, nhìn ra xa 340 m
//    theo đúng hướng quay — cùng hình học ở mọi lần chạy nên hai lần chạy so được với nhau) →
//    mỗi hướng: chờ LƯỢNG VẼ ĐỨNG YÊN (waitDrawStable của _a-lib.mjs, trần 60 s) → chụp GÓI 20
//    khung thật (captureStack) → cách 3 s chụp lần 2 cùng hướng lấy SÀN NHIỄU (đúng a-03).
//  Giờ ghim: đồng hồ trang 12:00 trưa ngày cố định (fixedClock) + setDebugHour(12) + pinRenderTime
//  + lựa chọn đồ hoạ đã lưu «vừa» (QUALITY_MID) — hai lần chạy khác nhau ra cùng «thời điểm cảnh».
//
//  Ngưỡng ĐÃ ĐỊNH TRƯỚC (chế độ SO, so với nền ghi trên mã chưa sửa):
//    · cả 8 hướng phải «giống nhau» theo đúng judge/LIM của _a-lib.mjs với sàn = max(sàn lần chạy
//      này, sàn ghi trong nền) — vật mất / vật đột mọc ≥ ~800 điểm ảnh lệch > 40/255 hay khối chìm
//      ≥ 96.000 điểm×mức trong một vùng 80×60 đều rớt (giới hạn dò của phép so ảnh, xem _a-lib.mjs);
//    · KHÔNG hướng nào phải chờ lượng vẽ đứng yên QUÁ 30 s (chờ 30–60 s = dựng lại quá chậm → rớt;
//      trần chờ của phép là 60 s, quá 60 s coi là chưa đứng yên — rớt kèm lý do máy chậm).
//    · trạng thái vẽ phải đứng yên (degrade 0, dynPR đều, cỡ khung đều) ở cả hai lần chụp — rớt
//      trạng thái là phép đo vô hiệu (máy bận), không phải kết luận về mã.
//  Chế độ --capture (alias --ghi-nen, CHỈ chạy trên mã chưa sửa đã commit): ghi 8 ảnh nền
//  (extra/x-01-nen/huong-<i>.webp + .doc.webp) + _quay.json (commit, hình học camera, thời gian
//  đứng yên, sàn nhiễu, trạng thái vẽ của từng hướng). Chạy: cwd = cây đang kiểm;
//    node "<bộ kiểm>/scripts/acceptance-game-led/extra/x-01-anh-quay-8-huong-sau-di-xa.mjs" --capture
//  Exit code: 0 = mọi điều kiện đạt · 1 = có dòng không đạt về mã · 2 = mọi dòng không đạt đều vô
//  hiệu (máy bận / thiếu nền) — kế thừa runCheck của _a-lib.mjs.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import {
  runCheck, newIphonePage, enterWorld, sleep, travel, playerWorld, setView, waitDrawStable,
  captureStack, saveCapture, loadCapture, guardCapture, compareCaptures, judge, fmtCmp, fmtFloor,
  stateRest, stateMismatch, pinRenderTime, PRESERVE_SRC, QUALITY_MID,
  nenDir, xEvDir, checkCaptureTree, checkCompareTree, xSameImage, resolveDest, waitArrive, playerY, DESTS,
} from './_x-lib.mjs';

const RECORD = process.argv.includes('--capture') || process.argv.includes('--ghi-nen');
const NEN_DIR = nenDir('x-01'), NEN_JSON = path.join(NEN_DIR, '_quay.json');
const TRIPS = 5;              // 5 chuyến đi xa khứ hồi đúng kiểu a-02
const STAY_AWAY = 25000;      // đứng ở đích 25 s cho đồ quanh đích nạp đủ (như a-02)
const STAND_MS = 45000;       // đứng yên 45 s ở Sơn Môn trước khi quay camera
const N_DIR = 8, DIR_STEP = Math.PI / 4;
const CAM_BACK = 40, CAM_H = 26, LOOK_D = 340, LOOK_H = 8; // hình học camera 8 hướng (cố định)
const WAIT_CAP = 60000;       // trần chờ lượng vẽ đứng yên mỗi hướng (helper của lib)
const SETTLE_MAX = 30000;     // NGƯỠNG: mỗi hướng phải đứng yên trong ≤ 30 s (chế độ so)
const FLOOR_GAP = 3000;       // hai lần chụp cùng hướng cách nhau để lấy sàn nhiễu (như a-03)
const LIMIT_MS = 1500000;     // trần 25 phút (5 chuyến ≈ 6–7 phút + 45 s + 8 hướng × ~20 s)

await runCheck('x-01 — ảnh 8 hướng sau 5 chuyến đi xa: quay camera lại công trình phải còn đủ, dựng lại không quá 30 s', async ({ rep, R }) => {
  const evD = xEvDir('x-01');
  const tree = RECORD ? checkCaptureTree(rep) : checkCompareTree(rep, NEN_JSON);
  if (!tree) return;

  const srv = await R.devServer();
  const { page, net } = await newIphonePage(R, { initScripts: [PRESERVE_SRC], storage: QUALITY_MID, fixedClock: true });
  const bootMs = await enterWorld(page, srv.base);
  rep.note(`vào game sau ${bootMs} ms · server dev ${srv.base}${RECORD ? ` · CHẾ ĐỘ GHI NỀN cho commit ${tree.head}` : ''}`);
  if (!rep.check(await page.evaluate(() => !!window.__hq?.renderer?.setDebugCam && typeof window.__hq?.api?.travel === 'function' && (window.__hqAccPreserved || 0) > 0), 'móc đo của game có mặt (setDebugCam, api.travel) và ngữ cảnh WebGL giữ khung đã vẽ', 'thiếu setDebugCam / api.travel / khung giữ lại — không đo được')) return;
  if (!rep.check(await pinRenderTime(page), 'ghim được thời điểm hoạt ảnh của cảnh (móc renderer.frame của game)', 'không ghim được thời điểm hoạt ảnh — hai lần bắt không lặp lại được, không so được')) return;

  const base = await playerWorld(page), py = await playerY(page);
  rep.note(`điểm gốc @${base.join(',')} (cao ${py} m)`);

  // ── 5 chuyến đi xa khứ hồi (đúng kiểu a-02: tới đích → đứng 25 s → về đúng điểm cũ) ──
  const rows = [];
  for (let k = 0; k < TRIPS; k++) {
    const t0 = Date.now();
    const dest = await resolveDest(page, DESTS[k % DESTS.length]);
    const far = Math.hypot(dest.x - base[0], dest.z - base[1]);
    const out = await travel(page, dest.x, dest.z, `x-01 chuyến ${k + 1} tới ${dest.name}`);
    await sleep(STAY_AWAY);
    const back = out ? await travel(page, base[0], base[1], `x-01 chuyến ${k + 1} về Sơn Môn`) : false;
    const home = back ? await waitArrive(page, base[0], base[1], 2, 45000) : false;
    rows.push({ k: k + 1, name: dest.name, far, out, back, home, ms: Date.now() - t0 });
    rep.note(`chuyến ${k + 1}: ${dest.name} · cách ${Math.round(far)} m · đi=${out} về=${back} về đúng điểm=${home} (${Math.round(rows[k].ms / 1000)} s)`);
    if (!out || !back || !home) { rep.fail(`chuyến ${k + 1}: game không nhận lệnh đi / không về được đúng điểm cũ — kịch bản hỏng, không đo được`); return; }
  }
  rep.check(rows.length === TRIPS, `chạy đủ ${TRIPS} chuyến đi xa khứ hồi (mỗi chuyến cách ≥ 1,3 km)`, `chỉ chạy được ${rows.length}/${TRIPS} chuyến — không đo được`);

  await sleep(STAND_MS); // đứng yên 45 s — cho các đợt nhả «không vẽ ≥ 30 s» của game chạy qua

  // ── quay đủ 8 hướng, mỗi hướng: chờ lượng vẽ đứng yên → chụp gói khung → sàn nhiễu ──
  const meta = [];
  for (let i = 0; i < N_DIR; i++) {
    const a = i * DIR_STEP, ux = Math.sin(a), uz = Math.cos(a);
    const cam = { pos: [base[0] + ux * CAM_BACK, py + CAM_H, base[1] + uz * CAM_BACK], look: [base[0] + ux * LOOK_D, py + LOOK_H, base[1] + uz * LOOK_D] };
    await setView(page, { ...cam, hour: 12 });
    const ds = await waitDrawStable(page, { minMs: 3000, maxMs: WAIT_CAP });
    const A = await captureStack(page);
    const g = guardCapture(A), r1 = stateRest(A);
    const valid1 = rep.check(!g && !r1, `hướng ${i} (${Math.round(a * 180 / Math.PI)}°): phép bắt hợp lệ — ảnh thật của cảnh, game không tự hạ đồ hoạ (khung ${A.w}×${A.h})`, `hướng ${i}: phép bắt không hợp lệ — ${g || r1} — không đo được, chạy lại lúc máy rảnh`);
    if (!valid1) continue;
    await sleep(FLOOR_GAP);
    const B = await captureStack(page);
    const sm = stateMismatch(A, B);
    if (!rep.check(!sm, `hướng ${i}: hai lần bắt cùng hướng cùng trạng thái vẽ`, `hướng ${i}: ${sm} — game đang tự hạ đồ hoạ theo tải, phép đo vô hiệu (chạy lại lúc máy rảnh)`)) continue;
    const floor = compareCaptures(A, B), fj = judge(floor);
    if (!rep.check(fj.ok, `hướng ${i}: bắt cùng góc hai lần cách ${FLOOR_GAP / 1000} s thì giống nhau (${fmtFloor(floor)})`, `hướng ${i}: cùng góc cách ${FLOOR_GAP / 1000} s khung hình đã khác — ${fj.why.join('; ')} · ${fmtFloor(floor)} — máy đang bận, không đo được`)) continue;
    if (RECORD) {
      fs.mkdirSync(NEN_DIR, { recursive: true });
      await saveCapture(A, path.join(NEN_DIR, `huong-${i}.webp`));
      meta.push({ i, do: +(a * 180 / Math.PI).toFixed(0), cam, file: `huong-${i}.webp`, settleMs: ds.ms, stable: ds.stable, tris: ds.tris, calls: ds.calls, w: A.w, h: A.h, states: A.states, floor });
      rep.note(`ghi nền hướng ${i} (${Math.round(a * 180 / Math.PI)}°): chờ đứng yên ${Math.round(ds.ms / 1000)} s (${ds.stable ? 'yên' : 'CHƯA YÊN khi hết trần'}) · ${ds.calls} lệnh vẽ, ${(ds.tris || 0).toLocaleString('en-US')} tam giác${ds.ms > SETTLE_MAX ? ` — LƯU Ý: nền đã vượt ${SETTLE_MAX / 1000} s, ngưỡng 30 s của chế độ so sẽ quá chặt` : ''}`);
    } else {
      meta.push({ i, settleMs: ds.ms, stable: ds.stable });
      const m0 = tree.nen.dirs.find((x) => x.i === i), file = m0 && path.join(NEN_DIR, m0.file);
      if (!m0 || !fs.existsSync(file) || !fs.existsSync(file + '.doc.webp')) { rep.fail(`hướng ${i}: bộ nền không có hướng này — ghi nền lại bằng --capture`); continue; }
      let N = null; try { N = await loadCapture(file, m0.states); } catch (e) { rep.fail(`hướng ${i}: không đọc được ảnh nền — ${e && e.message ? e.message : e}`); continue; }
      const floor2 = { mad: Math.max(floor.mad, m0.floor?.mad || 0), p40: Math.max(floor.p40, m0.floor?.p40 || 0), w40: Math.max(floor.w40, m0.floor?.w40 || 0), wmean: Math.max(floor.wmean, m0.floor?.wmean || 0) };
      rep.note(`hướng ${i} (${Math.round(a * 180 / Math.PI)}°): chờ đứng yên ${Math.round(ds.ms / 1000)} s · ${ds.calls} lệnh vẽ · sàn ${fmtFloor(floor2)}`);
      await xSameImage(rep, evD, `huong-${i}`, `hướng ${i} so với ảnh nền (commit ${tree.nen.commit})`, N, A, floor2);
      rep.check(ds.ms <= SETTLE_MAX && ds.stable, `hướng ${i}: lượng vẽ đứng yên sau ${Math.round(ds.ms / 1000)} s (≤ ${SETTLE_MAX / 1000} s) — dựng lại khi nhìn lại không quá lâu`, ds.stable ? `hướng ${i}: phải chờ ${Math.round(ds.ms / 1000)} s mới đứng yên (> ${SETTLE_MAX / 1000} s) — dựng lại vùng công trình quá chậm khi quay camera` : `hướng ${i}: hết trần ${WAIT_CAP / 1000} s vẫn chưa đứng yên (quá ${SETTLE_MAX / 1000} s của ngưỡng) — cảnh còn dựng lại / máy quá chậm`);
    }
  }

  if (RECORD) {
    fs.mkdirSync(NEN_DIR, { recursive: true });
    fs.writeFileSync(NEN_JSON, JSON.stringify({ ghiLuc: new Date().toISOString(), commit: tree.head, script: 'x-01', phuongPhap: '5 chuyến đi xa kiểu a-02 → đứng 45 s → 8 hướng camera gỡ lỗi (sau lưng 40 m, cao 26 m, nhìn xa 340 m) → gói 20 khung trung vị + sàn nhiễu cùng hướng (đúng phép so ảnh của a-03/_a-lib.mjs)', base, py, rows, dirs: meta }, null, 1));
    rep.note(`đã ghi ${meta.length}/${N_DIR} ảnh nền + ${NEN_JSON.replace(/\\/g, '/')}`);
  } else {
    rep.note('bảng hướng → số đo → chờ đứng yên: ' + meta.map((x) => `h${x.i}: ${Math.round(x.settleMs / 1000)}s${x.stable ? '' : '(chưa yên)'}`).join(' · '));
  }
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong lúc đi về và quay camera', net.pageErrors.slice(0, 3).join(' | '));
}, { limitMs: LIMIT_MS });
