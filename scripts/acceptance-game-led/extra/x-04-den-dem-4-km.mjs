// ============================================================================
//  x-04 — PHÉP ĐO BỔ SUNG (không thuộc phán quyết của bộ 16 phép) — ĐÊM, NHÌN VÙNG CÔNG TRÌNH CÁCH ~3,5 KM:
//         đặt giờ ĐÊM qua móc có sẵn của game (renderer.setDebugHour — src/game/render3d.js, giờ hiển thị
//         ghi đè giờ thật; đèn lồng / cửa sổ sáng theo giờ), đứng ở Sảnh Trạch Nhật nhìn về tiên phủ 288
//         (Hạo Thiên Phủ, đã đi tới trước đó để chắc chắn đã dựng) cách ~3,5 km, rồi: nhìn đi hướng khác
//         75 s (bản sửa NHẢ vùng xa ngoài tầm nhìn) → nhìn lại → so ảnh trước / sau (đúng phép so ảnh của
//         a-03/_a-lib.mjs) và so LƯỢNG VẼ (số tam giác trung vị 5 khung qua frameStats — KHÔNG phụ thuộc
//         sương mù). Vùng bị nhả mà không dựng lại khi nhìn lại (biến mất) hoặc dựng lại giật khung thì
//         phép này bắt được.
//
//  Móc đặt giờ: CÓ — render3d.js setDebugHour(h) (ghi đè giờ hiển thị), lib setView(page, { hour }) đã bọc.
//  Bảng giờ đêm (render3d.js KEYS): h 19,5–24 night = 1 → đèn lồng sáng, sương đêm dày nhất.
//
//  Kịch bản (giả lập iPhone 13 Pro, bản dev của chính cây đang kiểm, cwd = cây đang kiểm):
//    vào game → đi tới điểm đáp trước cổng phủ 288 (heavenPlots + plotArrival, chờ mốc «khung xong» +
//    «khối va chạm xong» như memoryChain — chắc chắn vùng phủ đã dựng) → đi tới Sảnh Trạch Nhật
//    (cách điểm đáp phủ 288 ~3,5 km) → setDebugHour(22) + camera gỡ lỗi hướng về phủ 288 → chờ lượng vẽ
//    đứng yên → đo lượng vẽ TRƯỚC + chụp ảnh TRƯỚC (gói 20 khung) + chụp lần 2 cách 3 s lấy sàn nhiễu →
//    quay camera đi hướng NGƯỢC LẠI 75 s → quay lại hướng phủ → chờ lượng vẽ đứng yên (trần 60 s) →
//    đo lượng vẽ SAU + chụp ảnh SAU → so.
//
//  Ngưỡng ĐÃ ĐỊNH TRƯỚC (chế độ SO — sàn ảnh = max(sàn lần chạy này, sàn nền)):
//    · ảnh sau khi nhìn lại phải GIỐNG ảnh trước theo đúng judge/LIM của _a-lib.mjs (vùng công trình
//      mất / đột mọc ≥ tầm dò của phép so ảnh thì rớt) — so trên PHẦN ĐẤT của khung (từ 50 % chiều cao
//      xuống: thành phố + chân trời núi, nơi vùng công trình ~3,5 km nằm): bầu trời mây tầng TRÔI THEO
//      THỜI GIAN THẬT (không theo S.time đã ghim — đo thật 16/12: hai lần chụp cách ~90 s, cả khung khác
//      nhau HOÀN TOÀN vì mây trong khi phần đất giống hệt, số tam giác bằng nhau từng byte) nên nếu so cả
//      khung thì chính mã chưa sửa cũng rớt oan. Việc loại lớp luôn nhích khỏi phép so đúng tinh thần của
//      _a-lib.mjs (compareCaptures vốn loại điểm đang nhích spread > 24) — KHÔNG sửa ngưỡng nào (LIM giữ
//      nguyên, chỉ thu vùng so);
//    · lượng vẽ sau khi nhìn lại ≥ 98 % lượng vẽ trước (drawStats trung vị 5 khung, ngưỡng 2 % theo quy
//      ước «vẽ thiếu lượng vật» của bộ — vùng công trình không dựng lại thì số tam giác rơi);
//    · chờ lượng vẽ đứng yên sau khi nhìn lại ≤ 30 s (trần chờ 60 s, quá 30 s = dựng lại quá chậm → rớt);
//    · trạng thái: đích đúng khoảng cách 3,3–4,2 km; game không tự hạ đồ hoạ (degrade 0) ở mọi lần chụp.
//  LỖ HỒNG ĐÃ BIẾT (ghi ở đây cho ngay thẳng): đêm ở mã gốc có SƯƠNG LUỸ THỪA dày nhất (render3d.js:
//  mật độ nền 0,00085 + 0,00055 khi night=1) — ở 3,5 km và cao độ đứng đất, sương che gần hết vùng công
//  trình nên PHÉP SO ẢNH ở khoảng cách này có tầm dò thấp (ảnh hai lần đều gần như là sương); số đo có
//  sức dò thật còn lại là LƯỢNG VẼ (số tam giác) và thời gian đứng yên — hai số này không phụ thuộc sương.
//  Chế độ --capture (alias --ghi-nen, CHỈ trên mã chưa sửa đã commit): ghi extra/x-04-nen/_dem.json +
//  truoc.webp. Chạy: cwd = cây đang kiểm;
//    node "<bộ kiểm>/scripts/acceptance-game-led/extra/x-04-den-dem-4-km.mjs" --capture
//  Exit code: 0 = đạt · 1 = có dòng không đạt về mã · 2 = mọi dòng không đạt đều vô hiệu.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import {
  runCheck, newIphonePage, enterWorld, sleep, travel, waitCrumb, playerWorld, setView, waitDrawStable,
  drawStats, captureStack, saveCapture, loadCapture, guardCapture, compareCaptures, judge, fmtCmp, fmtFloor,
  stateRest, stateMismatch, pinRenderTime, PRESERVE_SRC, QUALITY_MID,
  nenDir, xEvDir, checkCaptureTree, checkCompareTree, xSameImage, heavenPlots, plotArrival, waitArrive, playerY,
} from './_x-lib.mjs';

const RECORD = process.argv.includes('--capture') || process.argv.includes('--ghi-nen');
const NEN_DIR = nenDir('x-04'), NEN_JSON = path.join(NEN_DIR, '_dem.json');
const PLOT_H = 288;                    // Hạo Thiên Phủ — vùng công trình nhìn từ xa
const STAND = { id: 'trach', name: 'Sanh Trach Nhat', x: 1318.6, z: 19 }; // chỗ đứng (phố, same a-02)
const RANGE_OK = [3300, 4200];         // khoảng cách chỗ đứng → phủ phải nằm trong khoảng này (~3,5 km)
const NIGHT_HOUR = 22;                 // giờ đêm (night = 1 — đèn lồng sáng, sương dày nhất)
const AWAY_MS = 75000;                 // nhìn đi hướng khác bao lâu cho bản sửa kịp nhả vùng xa
const WAIT_CAP = 60000;                // trần chờ lượng vẽ đứng yên khi nhìn lại
const SETTLE_MAX = 30000;              // NGƯỠNG: nhìn lại phải đứng yên trong ≤ 30 s
const TRI_KEEP = 0.98;                 // NGƯỠNG: lượng vẽ sau ≥ 98 % lượng vẽ trước
const FLOOR_GAP = 3000;
const CAM_BACK = 30, CAM_H = 35, LOOK_H = 60; // camera gỡ lỗi: sau lưng người chơi, hướng thẳng phủ
const LIMIT_MS = 700000;               // trần 11 phút 40
const GROUND_K = 0.5;                  // so ảnh trên phần đất: bỏ nửa trên (trời + mây trôi) — xem đầu file

/** cắt giữ PHẦN ĐẤT của một gói khung (nửa dưới): med/spread cắt theo hàng, w giữ nguyên, h = phần còn lại */
function groundOnly(C) {
  const y0 = Math.round(C.h * GROUND_K), h = C.h - y0;
  return { med: C.med.subarray(y0 * C.w * 3, C.h * C.w * 3), spread: C.spread.subarray(y0 * C.w), w: C.w, h, states: C.states };
}

await runCheck('x-04 — đêm 22 h, nhìn vùng công trình cách ~3,5 km trước / sau khi nó bị nhả rồi nhìn lại: ảnh không đổi, lượng vẽ đủ, dựng lại ≤ 30 s', async ({ rep, R }) => {
  const evD = xEvDir('x-04');
  const tree = RECORD ? checkCaptureTree(rep) : checkCompareTree(rep, NEN_JSON);
  if (!tree) return;

  const srv = await R.devServer();
  const { page, net } = await newIphonePage(R, { initScripts: [PRESERVE_SRC], storage: QUALITY_MID, fixedClock: true });
  const bootMs = await enterWorld(page, srv.base);
  rep.note(`vào game sau ${bootMs} ms · server dev ${srv.base}${RECORD ? ` · CHẾ ĐỘ GHI NỀN cho commit ${tree.head}` : ''}`);
  if (!rep.check(await page.evaluate(() => typeof window.__hq?.renderer?.setDebugHour === 'function' && typeof window.__hq?.renderer?.setDebugCam === 'function' && typeof window.__hq?.api?.travel === 'function' && (window.__hqAccPreserved || 0) > 0), 'móc đặt giờ (setDebugHour), camera gỡ lỗi, api.travel có mặt và ngữ cảnh WebGL giữ khung', 'thiếu setDebugHour / setDebugCam / api.travel / khung giữ lại — KHÔNG ĐO ĐƯỢC: không có móc đặt giờ')) return;
  if (!rep.check(await pinRenderTime(page), 'ghim được thời điểm hoạt ảnh của cảnh', 'không ghim được thời điểm hoạt ảnh — hai lần bắt không lặp lại được, không so được')) return;

  // ── tới phủ 288 (bắt nó dựng trọn) rồi tới chỗ đứng ──
  const plots = await heavenPlots();
  const p = plots.find((q) => q.h === PLOT_H);
  if (!rep.check(!!p, `danh sách tiên phủ của game có phủ ${PLOT_H}`, `không có phủ ${PLOT_H} trong dữ liệu game — không đo được`)) return;
  const [ax, az] = plotArrival(p);
  if (!(await travel(page, ax, az, `x-04 tới phủ ${PLOT_H}`))) { rep.fail(`không đi được tới phủ ${PLOT_H} — không đo được`); return; }
  const before = await page.evaluate(() => (JSON.parse(localStorage.getItem('huyenquan:crashlog') || '{}').crumbs || []));
  const framed = await waitCrumb(page, /khung xong/, { after: before, maxMs: 60000 });
  const vox = framed ? await waitCrumb(page, /khối va chạm xong/, { after: before, maxMs: 30000 }) : null;
  if (!rep.check(!!framed && !!vox, `phủ ${PLOT_H} dựng trọn (khung xong + khối va chạm xong) — vùng công trình chắc chắn đã được dựng`, `phủ ${PLOT_H} không báo dựng xong — không đo được`)) return;

  const st = await page.evaluate((id) => (Array.isArray(window.__hq.STATIONS) ? window.__hq.STATIONS.find((s) => s.id === id) : null), STAND.id);
  const stand = { name: STAND.name, x: st && Number.isFinite(st.world?.x) ? st.world.x : STAND.x, z: st && Number.isFinite(st.world?.z) ? st.world.z : STAND.z };
  if (!(await travel(page, stand.x, stand.z, 'x-04 tới chỗ đứng')) || !(await waitArrive(page, stand.x, stand.z, 60, 60000))) { rep.fail('không tới được chỗ đứng — không đo được'); return; }
  const pos = await playerWorld(page), py = await playerY(page);
  const dist = Math.hypot(p.x - pos[0], p.z - pos[1]);
  rep.note(`chỗ đứng @${pos.join(',')} → phủ ${PLOT_H} (${p.name}): ${Math.round(dist)} m`);
  rep.check(dist >= RANGE_OK[0] && dist <= RANGE_OK[1], `vùng công trình cách chỗ đứng ${Math.round(dist)} m (đòi ${RANGE_OK[0]}–${RANGE_OK[1]} m ≈ 3,5 km)`, `vùng công trình cách ${Math.round(dist)} m — ngoài khoảng ${RANGE_OK[0]}–${RANGE_OK[1]} m, kịch bản hỏng, không đo được`);

  // ── đêm + camera hướng về phủ ──
  const dx = p.x - pos[0], dz = p.z - pos[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
  const aim = { pos: [pos[0] + ux * CAM_BACK, py + CAM_H, pos[1] + uz * CAM_BACK], look: [p.x, LOOK_H, p.z] };
  const away = { pos: aim.pos, look: [pos[0] - ux * 340, py + CAM_H, pos[1] - uz * 340] };
  await setView(page, { ...aim, hour: NIGHT_HOUR });
  const ds0 = await waitDrawStable(page, { minMs: 3000, maxMs: WAIT_CAP });
  if (!rep.check(ds0.stable, `đêm ${NIGHT_HOUR} h: lượng vẽ đứng yên sau ${Math.round(ds0.ms / 1000)} s (${ds0.calls} lệnh vẽ)`, `đêm: hết ${WAIT_CAP / 1000} s chưa đứng yên — máy quá chậm, không đo được`)) return;
  const trisBefore = (await drawStats(page, 5)).tris;
  const A1 = await captureStack(page);
  const g = guardCapture(A1), r1 = stateRest(A1);
  if (!rep.check(!g && !r1, `ảnh TRƯỚC hợp lệ: ảnh thật của cảnh, game không tự hạ đồ hoạ (khung ${A1.w}×${A1.h}, ${(trisBefore || 0).toLocaleString('en-US')} tam giác)`, `ảnh TRƯỚC không hợp lệ — ${g || r1} — không đo được, chạy lại lúc máy rảnh`)) return;
  await sleep(FLOOR_GAP);
  const A2 = await captureStack(page);
  const sm = stateMismatch(A1, A2);
  if (!rep.check(!sm, 'hai lần chụp TRƯỚC cùng trạng thái vẽ', `${sm} — phép so vô hiệu (chạy lại lúc máy rảnh)`)) return;
  const floor = compareCaptures(groundOnly(A1), groundOnly(A2)), fj = judge(floor);
  if (!rep.check(fj.ok, `bắt cùng góc hai lần cách ${FLOOR_GAP / 1000} s thì giống nhau (${fmtFloor(floor)})`, `cùng góc cách ${FLOOR_GAP / 1000} s khung đã khác — ${fj.why.join('; ')} · ${fmtFloor(floor)} — máy đang bận, không đo được`)) return;

  // ── nhìn đi hướng khác 75 s (bản sửa nhả vùng xa ngoài tầm nhìn) rồi nhìn lại ──
  await setView(page, { ...away, hour: NIGHT_HOUR });
  await sleep(AWAY_MS);
  await setView(page, { ...aim, hour: NIGHT_HOUR });
  const ds2 = await waitDrawStable(page, { minMs: 3000, maxMs: WAIT_CAP });
  rep.note(`nhìn lại sau ${AWAY_MS / 1000} s quay đi: lượng vẽ đứng yên sau ${Math.round(ds2.ms / 1000)} s (${ds2.stable ? 'yên' : 'CHƯA YÊN khi hết trần'})`);
  const trisAfter = (await drawStats(page, 5)).tris;
  const B = await captureStack(page);
  const r2 = stateRest(B);
  if (!rep.check(!r2, 'ảnh SAU hợp lệ (game không tự hạ đồ hoạ)', `ảnh SAU không hợp lệ — ${r2} — không đo được`)) return;

  // ── điều kiện ──
  const nenFloor = RECORD ? null : tree.nen.floor;
  const floor2 = nenFloor ? { mad: Math.max(floor.mad, nenFloor.mad || 0), p40: Math.max(floor.p40, nenFloor.p40 || 0), w40: Math.max(floor.w40, nenFloor.w40 || 0), wmean: Math.max(floor.wmean, nenFloor.wmean || 0) } : floor;
  await xSameImage(rep, evD, 'dem', `đêm ${NIGHT_HOUR} h — ảnh SAU khi nhìn lại so với ảnh TRƯỚC, phần đất từ ${(GROUND_K * 100).toFixed(0)} % chiều cao (vùng ${Math.round(dist)} m${RECORD ? '' : `, nền commit ${tree.nen.commit}`})`, groundOnly(A1), groundOnly(B), floor2);
  rep.check(trisAfter > 0 && trisAfter >= trisBefore * TRI_KEEP, `lượng vẽ sau khi nhìn lại đủ: ${(trisAfter || 0).toLocaleString('en-US')} tam giác ≥ 98 % của ${(trisBefore || 0).toLocaleString('en-US')} (trước khi quay đi) — vùng xa không bị mất khi nhìn lại`, `lượng vẽ rơi khi nhìn lại: ${(trisAfter || 0).toLocaleString('en-US')} < 98 % của ${(trisBefore || 0).toLocaleString('en-US')} — vùng công trình ${Math.round(dist)} m bị nhả và KHÔNG dựng lại (hoặc dựng thiếu)${RECORD ? '' : ` · nền commit ${tree.nen.commit}: tris trước ${tree.nen.trisBefore}`}`);
  if (RECORD) {
    if (ds2.ms > SETTLE_MAX) rep.note(`LƯU Ý: nền đã chờ ${Math.round(ds2.ms / 1000)} s (> ngưỡng ${SETTLE_MAX / 1000} s của chế độ so) — ngưỡng 30 s sẽ quá chặt`);
    fs.mkdirSync(NEN_DIR, { recursive: true });
    await saveCapture(A1, path.join(NEN_DIR, 'truoc.webp'));
    fs.writeFileSync(NEN_JSON, JSON.stringify({ ghiLuc: new Date().toISOString(), commit: tree.head, script: 'x-04', phuongPhap: 'đêm 22 h (setDebugHour), đứng Sảnh Trạch Nhật nhìn phủ 288 (~3,5 km), quay đi 75 s rồi nhìn lại; so ảnh (a-03) + số tam giác (frameStats)', plot: { h: PLOT_H, x: p.x, z: p.z }, stand: { ...stand, pos, py }, dist, nightHour: NIGHT_HOUR, awayMs: AWAY_MS, trisBefore, trisAfter, settleMs: ds2.ms, w: A1.w, h: A1.h, states: A1.states, floor }, null, 1));
    rep.note(`đã ghi nền → ${NEN_JSON.replace(/\\/g, '/')} (tris trước ${trisBefore}, sau ${trisAfter}, đứng yên ${Math.round(ds2.ms / 1000)} s)`);
  } else {
    rep.check(ds2.ms <= SETTLE_MAX && ds2.stable, `nhìn lại: lượng vẽ đứng yên sau ${Math.round(ds2.ms / 1000)} s (≤ ${SETTLE_MAX / 1000} s) — dựng lại vùng xa không quá lâu`, ds2.stable ? `nhìn lại phải chờ ${Math.round(ds2.ms / 1000)} s mới đứng yên (> ${SETTLE_MAX / 1000} s) — dựng lại vùng công trình quá chậm` : `nhìn lại: hết trần ${WAIT_CAP / 1000} s chưa đứng yên — cảnh còn dựng lại / máy quá chậm`);
  }
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong phép đêm', net.pageErrors.slice(0, 3).join(' | '));
}, { limitMs: LIMIT_MS });
