// ============================================================================
//  b-11 — Đăng nhập tài khoản trên bản native VẪN TẮT như hiện tại.
//  · Bản iOS (dist-ios/ chính thức) trong iPhone giả lập chạy trong vỏ Capacitor
//    iOS (Capacitor.isNativePlatform() === true), mở lạnh, tới màn cổng của game
//    (bản cũ: qua tab «… Quán»; bản mới: game là màn đầu), rồi vào thế giới.
//  · Nhìn từ ngoài: ở màn cổng, trong thế giới (HUD), khi mở «Bảng chọn», từng bảng
//    của dock (gồm cả «Điều khiển»), bảng «Địa điểm» và từng thẻ của nó — không có
//    nút nào nhìn thấy mang chữ đăng nhập / đăng xuất / tài khoản / hồ sơ của tôi /
//    log in / log out / sign in / sign out (mọi biến đổi dấu, khoảng cách); nút tài
//    khoản ở cổng và trên HUD phải là ẩn hoặc không còn; và app không gửi yêu cầu
//    nào tới API tài khoản / đăng nhập / đồng bộ / lưu lên máy chủ, bất kể đường
//    dẫn mang tên gì (mã gốc: account.js init trả về ngay khi native, không gọi
//    /api/auth/config, /api/auth/me; nếu gói B đổi sang /api/user, /api/sync… vẫn bắt).
//  · Đây là CHỐT CHẶN HỒI QUY: vốn đạt từ trước. Đỏ khi gói B làm nút đăng nhập
//    hiện lên app, hoặc app bắt đầu gọi API tài khoản.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-11-dang-nhap-native-tat.mjs
// ============================================================================
import path from 'node:path';
import { runCheck, distIosStable, distIosFreshness, newIphonePage, reachGate, reachWorld, loginControls, hiddenState, findControl, clickControl, openPlaces, panelTabs, sweepDockPanels, closePanel, sleep, ACCOUNT_API, ROOT } from './_b-lib.mjs';

const names = (list) => (list.length ? `thấy ${list.length}: ${list.map((s) => `«${s}»`).join(', ')}` : 'không thấy nút nào');
const btn = (state) => (/^HIỆN/.test(state) ? `CÒN HIỆN (${state})` : state === 'ẩn' ? 'ẩn' : 'không còn phần tử');
const why = (e) => `(không mở được: ${String(e.message).split('\n')[0]})`;

await runCheck('b-11 — đăng nhập tài khoản trên bản native vẫn tắt', async ({ rep, R }) => {
  const stable = await distIosStable();
  if (!stable.ready) return rep.fail(stable.reason);
  const fresh = distIosFreshness();
  const srv = await R.serveStatic(path.join(ROOT, 'dist-ios'));
  const { page, net } = await newIphonePage(R, { native: true });
  await page.goto(srv.base + '/', { waitUntil: 'load', timeout: 90000 });
  // tới màn cổng của game: bản mới game là màn đầu; bản cũ mở tab «… Quán» → «Vào … Quán» — không đi qua cổng
  const atGate = await reachGate(page);
  if (!rep.check(atGate, 'mở app lên tới được màn cổng của game', atGate ? 'cổng (hoặc HUD) của game hiện lên' : '60 s không thấy cổng/HUD của game')) return;

  // (1) lúc cổng đang hiện
  const gateLogin = await loginControls(page);
  const gateBtn = await hiddenState(page, '.hq-gate-acct');
  rep.check(gateLogin.length === 0 && !/^HIỆN/.test(gateBtn), 'màn cổng: không có nút đăng nhập / tài khoản nào nhìn thấy', `${names(gateLogin)} · nút tài khoản ở cổng: ${btn(gateBtn)}`);

  // (2) trong thế giới
  const world = await reachWorld(page);
  if (!rep.check(world.ok, 'vào được trong thế giới game', world.ok ? 'đã vào thế giới 3D' : world.reason)) return;
  const hudLogin = await loginControls(page);
  const hudBtn = await hiddenState(page, '#hq-acct');
  rep.check(hudLogin.length === 0 && !/^HIỆN/.test(hudBtn), 'trong thế giới: HUD không có nút đăng nhập / tài khoản', `${names(hudLogin)} · nút tài khoản trên HUD: ${btn(hudBtn)}`);

  // (3) «Bảng chọn» (quạt dock) + MỌI bảng mở từ dock (gồm «Điều khiển») + «Địa điểm» (từng thẻ)
  const seen = [];
  try {
    const fan = page.locator('.hq-fan-tg');
    if ((await fan.count()) > 0 && (await fan.first().isVisible().catch(() => false))) { await fan.first().dispatchEvent('click'); await sleep(500); }
    seen.push(['Bảng chọn (quạt dock)', await loginControls(page)]);
  } catch (e) { seen.push(['Bảng chọn (quạt dock)', [why(e)]]); }
  try {
    await openPlaces(page);
    const tabs = await panelTabs(page);
    for (const t of tabs) seen.push([`Địa điểm → ${t.tab}`, await loginControls(page)]);
    if (!tabs.length) seen.push(['Địa điểm', []]);
    await closePanel(page);
  } catch (e) { seen.push(['Địa điểm', [why(e)]]); }
  let dockRows = [];
  try { dockRows = await sweepDockPanels(page, async (pg) => loginControls(pg)); } catch (e) { seen.push(['dock', [why(e)]]); }
  for (const r of dockRows) seen.push([`dock «${r.label}»${r.open ? ` → bảng «${r.title}»` : ''}`, r.found]);
  const ctl = dockRows.find((r) => /điều khiển/i.test(r.label));
  const bad = seen.filter(([, l]) => l.length);
  rep.check(bad.length === 0, `«Bảng chọn», ${dockRows.length} bảng của dock, «Địa điểm» (${seen.filter(([n]) => n.startsWith('Địa điểm →')).length} thẻ) đều không có nút đăng nhập / tài khoản`, bad.length ? bad.map(([n, l]) => `${n}: ${names(l)}`).join(' ‖ ') : `đã soi ${seen.length} màn/bảng: 0 nút`);
  if (!ctl) rep.note('trên dock không có nút «Điều khiển» — không có bảng cài đặt nào để soi');
  else rep.check(ctl.open, 'bảng «Điều khiển» (cài đặt) mở ra được để soi tìm nút đăng nhập / tài khoản', ctl.open ? `bảng «${ctl.title || '(không có tiêu đề)'}» đã soi` : `KHÔNG mở được bảng «Điều khiển» (${ctl.title || 'không có bảng nào mở ra'}) — phần cài đặt chưa được soi: không đo được; các nút đang hiện trên màn hình sau khi bấm: ${names(await loginControls(page))}`);

  // (4) mạng: không có yêu cầu tài khoản / đăng nhập / đồng bộ / lưu lên máy chủ nào (bất kể đường dẫn API mang tên gì)
  const pathOf = (h) => String((h && h.url) || '').replace(/^https?:\/\/[^/]+/i, '').split('?')[0];
  const authRel = srv.log.filter((x) => ACCOUNT_API.test(x.path));
  const authAbs = net.apiHits.filter((h) => ACCOUNT_API.test(pathOf(h)));
  const allApi = srv.log.filter((x) => x.api).length + net.apiHits.length;
  rep.check(authRel.length + authAbs.length === 0, 'app không gửi yêu cầu đăng nhập / tài khoản / đồng bộ nào tới máy chủ (dù API mang tên gì: /api/auth…, /api/account…, /api/save, /api/user, /api/sync, /api/session, /api/profile, /api/login, /api/logout, /api/me)', authRel.length + authAbs.length ? `gửi ${authRel.length + authAbs.length} yêu cầu: ${[...authRel.map((x) => x.path), ...authAbs.map((h) => pathOf(h))].slice(0, 4).join(', ')}` : `0 yêu cầu tài khoản (tổng yêu cầu /api khác: ${allApi}${allApi ? `: ${[...new Set([...srv.log.filter((x) => x.api).map((x) => x.path), ...net.apiHits.map((h) => pathOf(h))])].slice(0, 6).join(', ')}` : ''})`);
  rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
});
