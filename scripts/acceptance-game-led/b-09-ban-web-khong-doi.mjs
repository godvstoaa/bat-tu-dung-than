// ============================================================================
//  b-09 — Bản WEB (không phải iOS) KHÔNG ĐỔI HÀNH VI: cùng một phép quan sát từ
//         ngoài chạy trên bản web dựng từ mã HIỆN TẠI và trên bản web dựng từ mã
//         của commit GỐC (trước khi làm gói) phải cho cùng một dấu vân tay.
//  · Dấu vân tay (observeWeb): trang chủ «/» (tiêu đề, thẻ, nút, tiêu đề mục, có
//    vỏ iOS hay không) và trang «/game.html» (lời dẫn ở màn cổng, nhãn sổ/điểm/
//    thương hiệu/điểm âm đức trên HUD, nhãn dock, danh sách gian, tên các thẻ Địa
//    điểm, nút đăng nhập, thầy có khung hỏi, và LỜI GỌI AI của game: đường dẫn
//    /zai/…, mô hình, vai — thông điệp hệ thống đầu, nhân vật). Không lấy giờ, tên
//    ngẫu nhiên, vị trí.
//  · Hai bản web đều dựng ra THƯ MỤC TẠM bằng vite.config.js của cây (không ghi vào
//    cây); bản gốc lấy bằng `git archive` commit gốc (chỉ đọc). Chỉ chạy trên máy
//    cục bộ, không gọi mạng ngoài (AI giả lập phía máy chủ).
//  · Ngoài việc trùng nhau, bản web hiện tại còn phải giữ: có đủ 18 gian bói/vận
//    hạn, thầy có khung hỏi, có nút đăng nhập, không gắn vỏ iOS.
//  · Đây là CHỐT CHẶN HỒI QUY: vốn đạt từ trước. Đỏ khi gói B làm bản web đổi
//    cách gọi, đổi lời dẫn / vai của thầy, mất gian bói, mất đăng nhập, hoặc gắn
//    vỏ iOS cho cả bản web.
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-09-ban-web-khong-doi.mjs
// ============================================================================
import { runCheck, refuseOnMainTree, buildWebTemp, checkoutBase, buildWebOf, observeWeb, diffFinger, DIVINATION_IDS, ROOT } from './_b-lib.mjs';

await runCheck('b-09 — bản web không đổi hành vi', async ({ rep, R }) => {
  if (refuseOnMainTree(rep, 'xuất mã commit gốc ra thư mục tạm rồi dựng hai bản web để so dấu vân tay')) return; // cây đang kiểm là CÂY CHÍNH → không dựng gì, không ghi gì
  const base = checkoutBase(R);
  if (!rep.check(!!base, 'xác định được commit gốc của cây gói (bản chụp trước khi làm) để so', base ? `commit ${base.commit.slice(0, 10)}` : 'không tìm thấy commit không có cha nào có chủ đề «… bản nền cho ios-game-led» — đặt HQ_GAME_LED_BASE_COMMIT=<sha> để chỉ tay')) return;
  rep.note(`mã gốc: ${base.exported.length} đường dẫn xuất từ ${base.commit.slice(0, 10)} ra ${base.dir}`);

  let t0 = Date.now();
  const baseDir = await buildWebOf(R, base.dir);
  const baseSrv = await R.serveStatic(baseDir);
  const before = await observeWeb(R, baseSrv);
  if (!rep.check(before.entered && !!before.game.stations, 'bản web từ mã gốc: vào được thế giới, đọc được dấu vân tay', `${Math.round((Date.now() - t0) / 1000)} s dựng · vào thế giới: ${before.entered} · ${before.game.stations ? before.game.stations.length : 0} gian`)) return;

  t0 = Date.now();
  const curDir = await buildWebTemp(R);
  const curSrv = await R.serveStatic(curDir);
  const cur = await observeWeb(R, curSrv);
  if (!rep.check(cur.entered && !!cur.game.stations, 'bản web từ mã hiện tại: vào được thế giới, đọc được dấu vân tay', `${Math.round((Date.now() - t0) / 1000)} s dựng · vào thế giới: ${cur.entered} · ${cur.game.stations ? cur.game.stations.length : 0} gian`)) return;

  const diffs = diffFinger(before, cur);
  rep.check(diffs.length === 0, 'dấu vân tay hành vi của bản web HIỆN TẠI trùng với bản web từ mã gốc', diffs.length ? `${diffs.length} chỗ khác nhau · ${diffs.slice(0, 4).join(' ‖ ')}` : `trùng: trang chủ (${cur.home.tabs.length} thẻ, ${cur.home.buttons.length} nút) · cổng (lời dẫn «${String(cur.gateLead).slice(0, 40)}…») · game (${cur.game.stations.length} gian, ${cur.game.dock.length} nút dock, ${cur.placeTabs.length} thẻ Địa điểm, ${cur.login.length} nút đăng nhập) · lời gọi AI (${cur.ai.path || 'không có'}, ${cur.ai.model}, vai «${cur.ai.role.slice(0, 30)}»)`);
  rep.check(!!cur.ai.path && before.ai.path === cur.ai.path, 'lời gọi AI của thầy ở bản web đi đúng đường dẫn như ở mã gốc (không đổi sang URL native)', `${before.ai.path || '(mã gốc: không gọi)'} → ${cur.ai.path || '(hiện tại: không gọi)'}`);

  const missing = DIVINATION_IDS.filter((id) => !cur.game.stations.includes(id));
  rep.check(missing.length === 0, 'bản web vẫn có đủ 18 gian bói / vận hạn và cửa vào', missing.length ? `thiếu ${missing.length}: ${missing.slice(0, 8).join(', ')}` : `${DIVINATION_IDS.filter((id) => cur.game.stations.includes(id)).length}/18`);
  rep.check(cur.master.chat === true, 'bản web vẫn có thầy với khung hỏi', cur.master.open ? (cur.master.chat ? 'khung hỏi có' : 'bảng thầy mở nhưng không có khung hỏi') : 'không mở được bảng thầy');
  rep.check(cur.login.length > 0, 'bản web vẫn có nút đăng nhập tài khoản', cur.login.length ? `nút: «${cur.login[0]}»` : 'không thấy nút đăng nhập / tài khoản nào trên màn hình game');
  rep.check(cur.home.iosShell === false && cur.game.iosShell === false, 'bản web không gắn vỏ app iOS', `trang chủ: ${cur.home.iosShell ? 'CÓ vỏ iOS' : 'không có'} · game: ${cur.game.iosShell ? 'CÓ vỏ iOS' : 'không có'}`);
});
