// ============================================================================
//  b-02 — Từ màn đầu của app iOS, người chơi đi tiếp vào được THẾ GIỚI 3D mà không
//         phải bấm vào tab nào; cổng nhập bát tự (nếu còn) chạy được; và dù đi đường
//         nào, người chơi cũng có lá số của bản thân ngay sau khi vào thế giới.
//  · Kiểm trên dist-ios/ CHÍNH THỨC của cây, mở lạnh trong iPhone giả lập chạy
//    trong vỏ Capacitor iOS. Không bấm tab: chỉ làm đúng thao tác người chơi trên
//    chính màn game (điền cổng nếu cổng hiện, bấm «Mặc phẩm phục»/«Bước qua cổng»).
//  · «Vào thế giới» = HUD game hiện, màn chờ ẩn, bộ dựng 3D có mặt, canvas 3D có
//    hình thật (≥ 24 mức màu lượng hoá 4 bit/kênh, không màu nào chiếm > 90% vùng).
//  · «Có lá số của mình» = người chơi có bát tự (ghi khi đi qua cổng) HOẶC có hồ sơ
//    «Bản thân» lập bằng biểu mẫu trong game (Bàn Thầy / Sổ Mệnh → Hồ sơ). Bản không
//    giữ cổng nhập bát tự vẫn phải có lối lập lá số cho người chơi — không có lối nào
//    là rớt (thầy bói sẽ chỉ báo «Khách chưa khắc bát tự» với mọi người).
//  · ĐỎ trên mã cũ: màn đầu là Thư viện.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-02-vao-the-gioi-3d.mjs
// ============================================================================
import path from 'node:path';
import { runCheck, distIosStable, distIosFreshness, newIphonePage, waitForGameFirst, passGateAndEnterWorld, setupSelfChart, canvasStats, resourceErrors, ROOT } from './_b-lib.mjs';

await runCheck('b-02 — vào thế giới 3D từ màn đầu', async ({ rep, R }) => {
  const stable = await distIosStable();
  if (!stable.ready) return rep.fail(stable.reason);
  const fresh = distIosFreshness();
  const srv = await R.serveStatic(path.join(ROOT, 'dist-ios'));
  const { page, net } = await newIphonePage(R, { native: true });
  const t0 = Date.now();
  await page.goto(srv.base + '/', { waitUntil: 'load', timeout: 90000 });
  const first = await waitForGameFirst(page, 45000); // không bấm gì
  const s = first.state;
  if (!rep.check(first.ok, 'màn đầu là game nên đi tiếp không cần bấm tab', `sau ${first.ms} ms · cổng game=${s.gate} · HUD game=${s.hud} · game che ${Math.round(s.cover * 100)}% màn hình`)) {
    rep.note('màn đầu không phải game → không thể vào thế giới 3D mà không bấm tab.');
  } else {
    const gate = await passGateAndEnterWorld(page);
    const info = await page.evaluate(() => ({ mode: window.__hq && window.__hq.renderer ? window.__hq.renderer.mode : null }));
    const stats = await canvasStats(page);
    rep.check(info.mode === '3d', 'người chơi vào được thế giới 3D từ màn game đầu tiên', `bộ dựng=${info.mode} · cổng có hiện: ${gate.hadGate ? 'có' : 'không'} · sau ${Date.now() - t0} ms kể từ mở trang`);
    const chart = await setupSelfChart(page);
    rep.check(chart.ok, 'người chơi có lá số của bản thân ngay sau khi vào thế giới (qua cổng nếu cổng còn; không có cổng thì qua lối lập lá số trong game)', chart.ok ? `lá số có qua: ${chart.via}` : `KHÔNG có lá số nào của người chơi — ${chart.steps.join('; ')}`);
    rep.check(!gate.hadGate || chart.birth, 'màn cổng nhập bát tự (nếu còn) chạy được: bát tự nhập được ghi vào người chơi', !gate.hadGate ? 'bản này không còn cổng nhập bát tự' : chart.birth ? 'bát tự ghi được vào người chơi' : 'đã đi qua cổng nhưng bát tự KHÔNG được ghi');
    rep.check(!!stats && stats.colors >= 24 && stats.topFrac <= 0.9, 'thế giới 3D có hình thật, không trắng màn hình', stats ? `${stats.colors} mức màu · màu nhiều nhất chiếm ${Math.round(stats.topFrac * 100)}% · lệch sáng ${stats.lumSd} · canvas ${stats.w}×${stats.h}` : 'không có canvas #hq-canvas');
    const resErr = resourceErrors(net);
    rep.check(resErr.length === 0, 'vào thế giới không thiếu tài nguyên (module/chunk nạp hỏng)', resErr.length ? resErr.slice(0, 3).join(' | ') : '0 lỗi tài nguyên');
  }
  rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
});
