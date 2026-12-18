// ============================================================================
//  b-01 — Mở app iOS lần đầu: game 3D hiện ra là MÀN CHÍNH, người chơi không phải
//         bấm vào tab nào.
//  · Kiểm trên dist-ios/ CHÍNH THỨC của cây đang kiểm (npm run build:ios), mở lạnh
//    trong trình duyệt headless giả lập iPhone chạy trong vỏ Capacitor iOS
//    (chính native-bridge.js thật của @capacitor/ios).
//  · KHÔNG bấm gì sau khi tải trang; chờ tới 45 s để game tự hiện. «Là màn chính» =
//    ≥ 80% số điểm rải đều trên màn hình có phần tử trên cùng thuộc gốc game (cổng
//    hoặc HUD) — không bàn đến vỏ app bố trí bằng tab, overlay hay panel.
//  · ĐỎ trên mã cũ: tab mặc định là Thư viện, game chỉ mở được qua tab cuối.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-01-mo-vao-game-truoc.mjs
// ============================================================================
import path from 'node:path';
import { runCheck, distIosStable, distIosFreshness, newIphonePage, waitForGameFirst, resourceErrors, ROOT } from './_b-lib.mjs';

await runCheck('b-01 — mở app iOS vào game trước', async ({ rep, R }) => {
  const stable = await distIosStable();
  if (!stable.ready) return rep.fail(stable.reason);
  const fresh = distIosFreshness();
  const srv = await R.serveStatic(path.join(ROOT, 'dist-ios'));
  const { page, net } = await newIphonePage(R, { native: true });
  await page.goto(srv.base + '/', { waitUntil: 'load', timeout: 90000 });
  const env = await page.evaluate(() => ({ native: !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()), platform: window.Capacitor && window.Capacitor.getPlatform ? window.Capacitor.getPlatform() : '' }));
  rep.note(`môi trường native: Capacitor.isNativePlatform() = ${env.native} · getPlatform() = «${env.platform}» · UA iPhone cảm ứng, 390×844`);

  const first = await waitForGameFirst(page, 45000); // không bấm gì
  const s = first.state;
  rep.check(env.native && env.platform === 'ios', 'môi trường native được giả lập (chạy trong vỏ Capacitor iOS)', `isNativePlatform=${env.native}, platform=«${env.platform}»`);
  rep.check(s.gameVisible, 'mở app lần đầu, không bấm tab nào: game tự hiện lên màn hình', first.ok ? `sau ${first.ms} ms · cổng game=${s.gate} · HUD game=${s.hud}` : `chờ ${first.ms} ms không thấy game · tab đang chọn: «${await page.evaluate(() => { const t = document.querySelector('.ios-tab[aria-selected="true"], .ios-tab.active, [role="tab"][aria-selected="true"]'); return t ? t.textContent.trim() : '(không có)'; })}»`);
  rep.check(s.gameVisible && s.cover >= 0.8, 'game chiếm ≥ 80% màn hình — là màn chính, không phải một tab phụ', `game che ${Math.round(s.cover * 100)}% màn hình (đo trên 160 điểm)`);
  const resErr = resourceErrors(net);
  rep.check(resErr.length === 0, 'màn đầu không thiếu tài nguyên (module/chunk nạp hỏng)', resErr.length ? resErr.slice(0, 3).join(' | ') : '0 lỗi tài nguyên');
  rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
});
