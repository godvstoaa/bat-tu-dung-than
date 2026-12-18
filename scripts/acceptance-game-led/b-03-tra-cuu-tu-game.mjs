// ============================================================================
//  b-03 — CHỐT HỒI QUY: các chức năng tra cứu (Thư viện, Học, Đối chiếu, Ghi chú,
//         Chart Lab) vẫn vào được TỪ TRONG GAME của bản iOS và vẫn chạy đúng như
//         hiện tại: tìm kinh, mở trình đọc, lập lá số.
//  · Kiểm trên dist-ios/ CHÍNH THỨC của cây, trong iPhone giả lập chạy trong vỏ
//    Capacitor iOS. Vào thế giới game trước (bằng lối mà bản đang kiểm có), rồi
//    tìm lối vào từng mục tra cứu KHÔNG phụ thuộc cách bố trí: điều khiển mang đúng
//    tên đang hiện → «Bảng chọn»/nút kiểu tra cứu → «Đóng/Quay lại» → nút thoát game.
//  · Tìm kinh: gõ «穷通宝鉴» phải ra ≥ 1 kết quả. Mở trình đọc: bấm kết quả phải
//    hiện bản đọc có ≥ 5 mục nội dung. Trong trình đọc: MỞ thẻ «Nguồn» rồi đo số
//    DÒNG NGUỒN ĐANG HIỆN (có hộp thật trên màn hình, có chữ nguồn, dòng đầu không
//    bị lớp khác che) — phải ≥ 1 dòng: dòng nguồn chỉ nằm trong DOM mà bị
//    display:none / trong suốt / [hidden] thì tính là KHÔNG ĐẠT. Lập lá số: mở
//    Chart Lab với case mẫu 15/06/1990 thì lá số hiện ra với nhật chủ TÂN KIM
//    (sinh ngày 辛亥).
//  · XANH sẵn trên mã cũ (chức năng này vốn có) — đỏ nghĩa là bị hồi quy.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-03-tra-cuu-tu-game.mjs
// ============================================================================
import path from 'node:path';
import { runCheck, distIosStable, distIosFreshness, newIphonePage, waitForGameFirst, reachWorld, exerciseResearch, resourceErrors, sourcesDesc, RESEARCH, ROOT } from './_b-lib.mjs';

const NAME = { study: 'Học', compare: 'Đối chiếu', notes: 'Ghi chú' };

await runCheck('b-03 — tra cứu vẫn vào được từ game và vẫn chạy', async ({ rep, R }) => {
  const stable = await distIosStable();
  if (!stable.ready) return rep.fail(stable.reason);
  const fresh = distIosFreshness();
  const srv = await R.serveStatic(path.join(ROOT, 'dist-ios'));
  const { page, net } = await newIphonePage(R, { native: true });
  await page.goto(srv.base + '/', { waitUntil: 'load', timeout: 90000 });
  await waitForGameFirst(page, 8000); // bản mới: game là màn đầu; bản cũ: Thư viện — cả hai đều đi tiếp được
  const world = await reachWorld(page);
  if (!rep.check(world.ok, 'vào được trong thế giới game (điểm xuất phát để đi tra cứu)', world.ok ? 'đã vào thế giới 3D' : world.reason)) return;

  const ex = await exerciseResearch(page);
  rep.check(ex.search.opened, 'từ trong game, vào được Thư viện', ex.search.opened ? `lối vào: ${ex.search.via}` : 'không mở được Thư viện');
  rep.check(ex.search.typed && ex.search.results >= 1, 'tìm kinh: gõ tên kinh có trong kho thì ra kết quả', `đã gõ: ${ex.search.typed ? 'có' : 'không'} · ${ex.search.results} kết quả cho «穷通宝鉴»`);
  rep.check(ex.search.reader && ex.search.tabs >= 5, 'mở trình đọc: bấm vào kết quả hiện bản đọc có ≥ 5 mục nội dung', `trình đọc: ${ex.search.reader ? 'mở được' : 'không mở được'} · ${ex.search.tabs} mục nội dung`);
  const src = ex.search.sources || null;
  rep.check(!!src && src.opened && src.shown >= 1 && src.onTop >= 1, 'trong trình đọc: mở được thẻ «Nguồn» và có ≥ 1 dòng nguồn ĐANG HIỆN trên màn hình (không chỉ nằm trong DOM)', sourcesDesc(src));
  for (const key of ['study', 'compare', 'notes']) {
    const v = ex.views[key];
    rep.check(v.ok && v.chars >= 60, `vào được «${NAME[key]}» từ trong game và mục có nội dung`, v.ok ? `lối vào: ${v.via} · ${v.chars} chữ trong mục` : 'không mở được');
  }
  rep.check(ex.lab.opened && ex.lab.sample, 'vào được «Chart Lab» và thấy case mẫu với tứ trụ', ex.lab.opened ? `lối vào: ${ex.lab.via} · tứ trụ case mẫu: ${ex.lab.sample ? 'có' : 'không thấy'}` : 'không mở được Chart Lab');
  rep.check(ex.lab.chart, 'lập lá số: mở Chart Lab với case mẫu thì lá số của case mẫu hiện ra', ex.lab.chart ? 'lá số 15/06/1990 hiện ra với nhật chủ TÂN KIM' : 'không thấy lá số của case mẫu');
  const resErr = resourceErrors(net);
  rep.check(resErr.length === 0, 'tra cứu không thiếu tài nguyên (module/chunk nạp hỏng)', resErr.length ? resErr.slice(0, 3).join(' | ') : '0 lỗi tài nguyên');
  rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
});
