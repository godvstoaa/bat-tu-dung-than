// ============================================================================
//  a-03 — ẢNH KHÔNG ĐỔI SAU KHI SỬA: cùng một góc nhìn cho cùng một nơi, khung hình VẼ RA MÀN HÌNH
//         trước và sau khi sửa phải giống nhau (không thiếu vật, không mất texture, không đổi ánh sáng /
//         chất / độ nét / độ phân giải).
//
//  Cách làm (giả lập iPhone 13 Pro, bản dev của chính cây đang kiểm):
//      · Khung so = KHUNG THẬT trên màn hình: khung mà vòng lặp của game tự vẽ qua composer (bloom, OutputPass,
//        độ phân giải đích vẽ) — đọc thẳng các điểm ảnh game vừa vẽ ngay trong khung đó, KHÔNG dùng snapshot() của
//        game (đường vẽ thẳng renderer.render bỏ hậu kỳ). Mỗi ảnh = GÓI 20 khung liên tiếp ở cùng góc: lấy trung vị
//        theo từng điểm ảnh (thứ đang nhích — người đi lại, hạt lấp lánh — rơi ra ngoài), ghi lại điểm nào đang nhích
//        (độ dải theo thời gian p90 − p10 > 24/255) để KHÔNG so những điểm đó.
//      · Để hai lần chạy khác nhau so được với nhau, cảnh được đặt ở cùng một «thời điểm»: đồng hồ treo tường của
//        trang ghim ở 12:00 trưa một ngày cố định (game lấy đèn lồng / hoa đào theo giờ thật), ánh sáng trưa
//        (setDebugHour(12)), pha hoạt ảnh của cảnh (gió, nước, mây, cờ) ghim đứng yên trong lúc vẽ (pinRenderTime —
//        logic game vẫn chạy bình thường). Lựa chọn đồ hoạ đã lưu = «vừa» (mức máy này tự chọn) để game không tự hạ
//        bậc theo tải giữa chừng.
//      · Ảnh NỀN = 8 gói khung ghi từ MÃ CHƯA SỬA (commit nền, máy này), nằm ở scripts/acceptance-game-led/a-03-nen/
//        (<góc>.webp = ảnh trung vị, <góc>.doc.webp = điểm đang nhích, _anh.json = camera, trạng thái vẽ, sàn nhiễu).
//        Chế độ ghi nền từ chối ghi trên cây còn thay đổi chưa commit; khi kiểm, commit nền phải là tổ tiên của HEAD.
//      · Camera cố định qua móc đo có sẵn của game (setDebugCam).
//      · «Giống nhau» (xem _a-lib.mjs judge) — mọi điều kiện phải đúng:
//          (1) cùng cỡ khung vẽ (khác cỡ = độ phân giải khung hình đã đổi → rớt); game không tự hạ đồ hoạ theo tải
//              (degrade 0) ở cả hai lần bắt — nếu đang hạ thì phép đo KHÔNG HỢP LỆ (rớt kèm lý do, chạy lại lúc máy
//              rảnh), không lấy số đo;
//          (2) điểm đang nhích ở ảnh sau không nhiều hơn ảnh trước quá 10 % màn hình (thứ nhấp nháy / lúc có lúc
//              không); ≥ 50 % điểm ảnh đứng yên ở cả hai ảnh;
//          (3) số đo TOÀN ẢNH không đổi: độ sáng ≤ 1,5 %, tương phản ≤ 4 %, bão hoà màu ≤ 8 %, độ nét (Laplacian)
//              và chi tiết cao tần ≤ 10 %;
//          (4) trên các điểm đứng yên: không vùng 80×60 điểm ảnh nào lệch trung bình ≥ 20/255 (vật to chìm hẳn /
//              hiện ra) hay có ≥ 800/4800 điểm lệch > 40/255 (vật lớn đổi mất); ≤ 0,5 % điểm lệch > 40/255; lệch
//              trung bình cả ảnh ≤ max(3 × SÀN NHIỄU, 3/255).
//        SÀN NHIỄU = số đo của hai lần bắt CÙNG GÓC cách 3 s trong chính lần chạy này (lấy lớn hơn với sàn đã ghi
//        trong nền) — nên nhiễu của máy không làm rớt oan, và mã đang kiểm không thể tự nới ngưỡng.
//        Ngưỡng hiệu chỉnh trên ảnh thật 13/12 (trong _a-lib.mjs LIM): sàn nhiễu lệch trung bình 0,6–1,3/255; đột
//        biến thêm vào ảnh: sáng +3 % → lệch trung bình 4,7–5,9; bão hoà −20 % → 3,3–4,4 (bão hoà −21 %); mờ σ=0,6 →
//        nét −51 %; vẽ 0,8× rồi phóng lại → nét −47 %; nửa độ phân giải + tắt bloom → nét −71 % (đo thử: rớt ở cả
//        8 góc). Phép so ảnh bắt được vật có ≥ ~800 điểm ảnh lệch > 40/255 (≈ 30×30 điểm ảnh trở lên khi tương
//        phản rõ) hoặc toàn khối chìm ≥ 96.000 điểm×mức; vật nhỏ hơn / nhạt hơn thì không nằm trong tầm phát hiện.
//      · 8 góc: Sơn Môn (trong sân / ngoài cổng) · tiên phủ 290 (sân chính / nhìn từ trên xuống) ·
//        tiên phủ 286 (sân chính / từ trên xuống) · phố Anh Hoa Lý · phố Sảnh Trạch Nhật.
//    Ghi lại nền (CHỈ trên mã chưa sửa đã commit, cùng máy):
//    node scripts/acceptance-game-led/a-03-anh-giong-truoc-khi-sua.mjs --ghi-nen
//  Ảnh nền được tính từ vị trí của BỘ KIỂM (cùng thư mục với script), không phải nguồn của cây đang kiểm.
//  Mã CHƯA sửa 13/12 → XANH (18:10, 442 s lúc máy còn tải CPU của việc khác: 38 đạt / 0 không đạt) = CHỐT CHẶN HỒI QUY.
//  ĐỘT BIẾN trên bản sao mã gốc — composer vẽ ở nửa độ phân giải + tắt bloom (m1, 10:59, 314 s) → ĐỎ 8 dòng, rớt ở cả 8 góc
//  (độ nét giảm 57–77 %; 29 đạt / 8 không đạt).
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-03-anh-giong-truoc-khi-sua.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runCheck, newIphonePage, enterWorld, sleep, travel, waitCrumb, crumbs, playerWorld, builtCount, heavenPlots, plotArrival, setView, waitDrawStable, settle, PRESERVE_SRC, QUALITY_MID, pinRenderTime, captureStack, saveCapture, loadCapture, guardCapture, compareCaptures, judge, fmtCmp, fmtFloor, stateMismatch, stateRest, checkSameImage, ROOT } from './_a-lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)); // thư mục của BỘ KIỂM
const NEN_DIR = path.join(HERE, 'a-03-nen');
const NEN_JSON = path.join(NEN_DIR, '_anh.json');
const RECORD = process.argv.includes('--ghi-nen');
const PLOT_H = [290, 286];
const FLOOR_GAP = 3000; // hai lần bắt cùng góc cách nhau bao lâu để lấy sàn nhiễu

function viewsOf({ base, plots, stations }) {
  const V = [];
  V.push({ id: 'sonmon-san', where: 'base', cam: { pos: [base[0] + 16, 9, base[1] + 24], look: [base[0] - 2, 4, base[1] - 34] } });
  V.push({ id: 'sonmon-ngoai-cong', where: 'base', cam: { pos: [base[0] - 20, 7, base[1] + 40], look: [base[0] + 6, 3, base[1] - 10] } });
  for (const h of PLOT_H) {
    const p = plots.find((q) => q.h === h); if (!p) continue;
    const A = plotArrival(p), dx = p.x - A[0], dz = p.z - A[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, px = -uz, pz = ux;
    V.push({ id: `phu${h}-san-chinh`, where: `plot:${h}`, cam: { pos: [A[0] + ux * 50, 8, A[1] + uz * 50], look: [p.x, 5, p.z] } });
    V.push({ id: `phu${h}-tu-tren-xuong`, where: `plot:${h}`, cam: { pos: [p.x + px * 190, 75, p.z + pz * 190], look: [p.x, 0, p.z] } });
  }
  V.push({ id: 'pho-anh-hoa-ly', where: 'xy:-1679,-81', cam: { pos: [-1679 + 12, 6, -81 + 16], look: [-1679, 3, -81] } });
  const t = stations.find((s) => s.id === 'trach');
  if (t && Number.isFinite(t.x) && Number.isFinite(t.z)) V.push({ id: 'pho-sanh-trach-nhat', where: `xy:${t.x},${t.z}`, cam: { pos: [t.x + 12, 6, t.z + 16], look: [t.x, 3, t.z] } });
  return V;
}
const gitOk = (cmd) => { try { return execSync(`git ${cmd}`, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { return null; } };

await runCheck('a-03 — ảnh không đổi sau khi sửa (so với ảnh nền ghi trên mã chưa sửa)', async ({ rep, R }) => {
  const head = gitOk('rev-parse --short HEAD');
  let nen = null;
  if (!RECORD) { try { nen = JSON.parse(fs.readFileSync(NEN_JSON, 'utf8')); } catch (e) { nen = null; } }
  if (RECORD) {
    const dirty = gitOk('status --porcelain');
    if (!rep.check(!!head && dirty === '', 'chế độ ghi nền: cây đang kiểm là một commit sạch (mã chưa sửa đã được commit)', `không ghi nền: ${head ? `cây còn thay đổi chưa commit (${(dirty || '').split('\n').filter(Boolean).length} dòng) — commit mã chưa sửa rồi chạy lại --ghi-nen` : 'không đọc được git ở cây đang kiểm'}`)) return;
    fs.rmSync(NEN_DIR, { recursive: true, force: true }); fs.mkdirSync(NEN_DIR, { recursive: true });
    rep.note(`CHẾ ĐỘ GHI NỀN — ghi cho commit ${head} (${gitOk('log -1 --format=%s') || ''})`);
  } else {
    if (!rep.check(!!nen && Array.isArray(nen.views) && nen.views.length >= 6, `có bộ ảnh nền (${path.relative(path.dirname(HERE), NEN_JSON).replace(/\\/g, '/')})`, `thiếu / hỏng bộ ảnh nền — ghi nền trên mã CHƯA sửa: node scripts/acceptance-game-led/a-03-anh-giong-truoc-khi-sua.mjs --ghi-nen`)) return;
    rep.check(!!nen.commit && nen.ghiLuc, `bộ ảnh nền ghi rõ commit nền (${nen.commit || 'KHÔNG CÓ'}) và lúc ghi (${nen.ghiLuc || '?'})`, 'bộ ảnh nền định dạng cũ (không ghi commit nền, ảnh chụp bằng đường vẽ thẳng bỏ hậu kỳ) — ghi lại bằng --ghi-nen');
    if (nen.commit) {
      if (head == null) rep.note('LƯU Ý: không đọc được git ở cây đang kiểm — không kiểm được commit nền có phải tổ tiên của HEAD');
      else rep.check(gitOk(`merge-base --is-ancestor ${nen.commit} HEAD`) !== null, `commit nền ${nen.commit} là tổ tiên của (hoặc chính) commit đang kiểm ${head}`, `commit nền ${nen.commit} KHÔNG phải tổ tiên của commit đang kiểm ${head} — bộ nền không phải ảnh của «mã trước khi sửa» của cây này: ghi lại nền trên đúng commit nền`);
    }
  }

  const srv = await R.devServer();
  const { page, net } = await newIphonePage(R, { initScripts: [PRESERVE_SRC], storage: QUALITY_MID, fixedClock: true });
  await enterWorld(page, srv.base);
  const base = await playerWorld(page);
  const plots = await heavenPlots();
  const stations = await page.evaluate(() => (Array.isArray(window.__hq.STATIONS) ? window.__hq.STATIONS.map((s) => ({ id: s.id, x: s.world?.x, z: s.world?.z })) : []));
  const views = viewsOf({ base, plots, stations });
  if (!rep.check(await page.evaluate(() => (window.__hqAccPreserved || 0) > 0), 'ngữ cảnh WebGL của game giữ lại khung đã vẽ (đọc được khung thật trên màn hình)', 'ngữ cảnh WebGL không giữ khung — không đọc được khung hình')) return;
  if (!rep.check(await pinRenderTime(page), 'ghim được thời điểm hoạt ảnh của cảnh (móc renderer.frame của game)', 'không ghim được thời điểm hoạt ảnh (window.__hq.renderer.frame không phải hàm game đang gọi) — hai lần bắt không lặp lại được, không so được')) return;

  /** đặt góc nhìn, chờ lượng vẽ đứng yên (= cảnh đã nạp đủ), bắt một gói khung */
  const shot = async (view) => { await setView(page, { ...view.cam, hour: 12 }); await waitDrawStable(page); try { return await captureStack(page); } catch (e) { return { bad: `không bắt được gói khung — ${e && e.message ? String(e.message).slice(0, 160) : e}` }; } };
  /** hai lần bắt cùng góc cách FLOOR_GAP → gói thứ nhất + sàn nhiễu; trả null (và báo KHÔNG ĐẠT) nếu phép bắt không hợp lệ */
  const meta = []; // (chế độ ghi nền) thông tin từng góc đã ghi
  const pair = async (view) => {
    const A = await shot(view), g = A.bad || guardCapture(A), r = stateRest(A);
    if (!rep.check(!g && !r, `«${view.id}»: phép bắt hợp lệ — ảnh là ảnh thật của cảnh, game đứng yên (khung vẽ ${A.w || '?'}×${A.h || '?'})`, `«${view.id}»: phép bắt không hợp lệ — ${g || r} — chạy lại lúc máy rảnh`)) return null;
    await sleep(FLOOR_GAP);
    const B = await shot(view), r2 = B.bad || stateRest(B), sm = stateMismatch(A, B);
    if (!rep.check(!r2 && !sm, `«${view.id}»: hai lần bắt cùng góc đều ở cùng trạng thái vẽ`, `«${view.id}»: ${r2 || sm} — game đang tự hạ đồ hoạ theo tải, phép so không hợp lệ (chạy lại lúc máy rảnh)`)) return null;
    const floor = compareCaptures(A, B), fj = judge(floor);
    if (!rep.check(fj.ok, `«${view.id}»: mã đang chạy bắt cùng góc hai lần cách ${FLOOR_GAP / 1000} s thì giống nhau (${fmtFloor(floor)})`, `«${view.id}»: cùng góc, cách ${FLOOR_GAP / 1000} s, khung hình đã khác — ${fj.why.join('; ')} · ${fmtFloor(floor)}`)) return null;
    return { A, floor };
  };
  const doGroup = async (where, arrive) => {
    if (where !== 'base') await arrive();
    for (const v of views.filter((x) => x.where === where)) {
      const p = await pair(v);
      if (!p) continue;
      if (RECORD) {
        await saveCapture(p.A, path.join(NEN_DIR, `${v.id}.webp`));
        rep.note(`ghi nền «${v.id}» (${v.where}): ${p.A.w}×${p.A.h}, ${p.A.states.length} khung · ${fmtFloor(p.floor)}`);
        meta.push({ id: v.id, where: v.where, cam: v.cam, hour: 12, file: `${v.id}.webp`, w: p.A.w, h: p.A.h, states: p.A.states, floor: p.floor });
      } else {
        const m = nen.views.find((x) => x.id === v.id), file = m && path.join(NEN_DIR, m.file);
        if (!m || !fs.existsSync(file) || !fs.existsSync(file + '.doc.webp')) { rep.fail(`«${v.id}»: bộ ảnh nền không có góc này — ghi nền lại bằng --ghi-nen`); continue; }
        let N = null; try { N = await loadCapture(file, m.states); } catch (e) { rep.fail(`«${v.id}»: không đọc được ảnh nền — ${e && e.message ? String(e.message).slice(0, 120) : e}`); continue; }
        const floor = { mad: Math.max(p.floor.mad, m.floor?.mad || 0), p40: Math.max(p.floor.p40, m.floor?.p40 || 0), w40: Math.max(p.floor.w40, m.floor?.w40 || 0), wmean: Math.max(p.floor.wmean, m.floor?.wmean || 0) };
        rep.note(`«${v.id}»: ${fmtFloor(floor)}`);
        await checkSameImage(rep, 'a-03', v.id, `«${v.id}» (${v.where}) so với ảnh nền (commit ${nen.commit})`, N, p.A, floor);
      }
    }
  };
  const built0 = await builtCount(page);
  const goPlot = async (h) => {
    const p = plots.find((q) => q.h === h); const A = plotArrival(p);
    const before = await crumbs(page);
    await travel(page, A[0], A[1], `chụp phủ ${h}`);
    const vox = await waitCrumb(page, /khối va chạm xong/, { after: before, maxMs: 70000 });
    rep.note(`phủ ${h}: ${vox ? 'dựng trọn' : 'chưa thấy mốc «khối va chạm xong» trong 70 s'} → chờ thêm cho cảnh lặng`);
    await settle(page, 5000, 25000);
  };
  const goXY = async (x, z, name) => { await travel(page, x, z, `chụp ${name}`); await settle(page, 18000, 30000); };
  const backBase = async () => { await travel(page, base[0], base[1], 'về Sơn Môn'); for (let t = 0; t < 30; t++) { const q = await playerWorld(page); if (Math.hypot(q[0] - base[0], q[1] - base[1]) < 2 && (await builtCount(page)) === built0) break; await sleep(500); } await sleep(4000); };

  await sleep(15000);
  await doGroup('base');
  await doGroup(`plot:${PLOT_H[0]}`, () => goPlot(PLOT_H[0]));
  await backBase();
  await doGroup(`plot:${PLOT_H[1]}`, () => goPlot(PLOT_H[1]));
  await doGroup('xy:-1679,-81', () => goXY(-1679, -81, 'Anh Hoa Lý'));
  const t = stations.find((s) => s.id === 'trach');
  if (t) await doGroup(`xy:${t.x},${t.z}`, () => goXY(t.x, t.z, 'Sảnh Trạch Nhật'));

  if (RECORD) {
    if (meta.length !== views.length) rep.fail(`chỉ ghi được ${meta.length}/${views.length} góc — bộ nền không đủ, sửa lỗi trên rồi ghi lại`);
    fs.writeFileSync(NEN_JSON, JSON.stringify({ ghiLuc: new Date().toISOString(), ghiTren: 'mã CHƯA sửa', commit: head, commitChuDe: gitOk('log -1 --format=%s') || '', ghiBoi: 'scripts/acceptance-game-led/a-03-anh-giong-truoc-khi-sua.mjs --ghi-nen', phuongPhap: 'khung thật trên màn hình (composer), gói 20 khung trung vị + điểm đang nhích', views: meta }, null, 1));
    rep.note(`đã ghi ${meta.length} ảnh nền vào ${path.relative(path.dirname(path.dirname(HERE)), NEN_DIR)} (commit ${head})`);
  } else if (nen.views.length !== views.length) rep.note(`LƯU Ý: bộ nền có ${nen.views.length} góc (ghi ${nen.ghiLuc}), lần này có ${views.length} góc.`);
  if (!RECORD) rep.note(`ảnh bằng chứng (nếu có chỗ khác) ở thư mục os.tmpdir()/hq-game-led-a-evidence/a-03/`);
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong lúc chụp', net.pageErrors.slice(0, 3).join(' | '));
}, { limitMs: 470000 });
