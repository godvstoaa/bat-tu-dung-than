// ============================================================================
//  a-06 — LẦN MỞ GAME NGAY SAU KHI iOS GIẾT TRANG: vào được, chơi tiếp đúng tiến trình đã lưu,
//         chạy ở cấu hình nhẹ hơn lần thường (cho tới khi người chơi tự đổi), nhắn người chơi một lần.
//
//  Cách giả lập «iOS giết trang» trên máy Windows (không có iPhone): vào game ở iPhone giả lập → đi một
//  chuyến cho có tiến trình mới → lưu → kết thúc ĐỘT NGỘT tiến trình trang bằng Page.crash của Chromium
//  (không chạy pagehide, không chạy «ẩn trang» — đúng dấu vết iOS để lại: cờ «đang chạy» huyenquan:alive vẫn
//  còn, nhật ký sập không có dấu kết thúc sạch) → mở lại game trong CÙNG bộ nhớ (như Capacitor tải lại).
//
//  «NHẸ HƠN» ĐO BẰNG LƯỢNG VIỆC THẬT, KHÔNG BẰNG BA DẤU HIỆU CỐ ĐỊNH. Luồng chính, trong cùng một bộ nhớ
//  (lựa chọn đã lưu của người chơi từ trước: «vừa» — khoá localStorage «huyenquan:quality»):
//    1.  mở BÌNH THƯỜNG (mới, ở Sơn Môn) → đi tới phố Anh Hoa Lý → lưu → đóng bình thường
//    1b. mở lại BÌNH THƯỜNG (từ bản lưu, đứng ở Anh Hoa Lý) → đo LƯỢNG VIỆC W1 ở một góc nhìn cố định = «lần thường»
//    1c. mở lại BÌNH THƯỜNG lần hai → đo W1b (cùng điều kiện, cùng góc) → chênh lệch W1b ↔ W1 là NHIỄU của chính
//        lần chạy; chơi thêm, lưu, rồi iOS GIẾT trang
//    2.  mở NGAY SAU KHI BỊ GIẾT (vẫn ở Anh Hoa Lý, cùng góc nhìn) → đo W2
//    3.  đóng bình thường, mở lại → đo W3; khoá lựa chọn «huyenquan:quality» phải còn nguyên «vừa»
//        người chơi đổi lựa chọn thành «cao» (ghi vào đúng khoá lựa chọn «huyenquan:quality» rồi mở lại trang — mã hiện
//        tại chưa có giao diện chọn mức, lựa chọn của người chơi chỉ tồn tại ở khoá này; bản sửa phải nhận thay đổi
//        của khoá NGAY LÚC MỞ trang, không chỉ trong bộ xử lý nút bấm)
//    4.  mở → đo W4: phải chạy đúng cấu hình «cao» (so với đối chứng «cao»)
//    5.  đóng bình thường, mở lại → đo W5: vẫn đúng «cao»
//  Lượng việc ở một góc nhìn (thư viện workload): cỡ khung vẽ, tỉ lệ điểm ảnh, bóng đổ bật / tắt và điểm ảnh bản đồ
//  bóng của các đèn, mỗi khung vẽ trọn qua composer có bao nhiêu tam giác / lệnh vẽ / lệnh vẽ cả màn hình (mỗi bước hậu
//  kỳ — bloom, output, SMAA — là một lệnh như vậy), byte texture GPU còn sống (tổng / phần nội dung / phần đích kết xuất —
//  bản đồ bóng, đích hậu kỳ), byte hình học GPU. Lần mở sau khi bị giết phải THẤP HƠN lần thường ở ít nhất một số đo (bóng đổ
//  tắt, hoặc bản đồ bóng ≤ 50 % điểm ảnh, hoặc khung vẽ ≤ 80 % điểm ảnh, hoặc bớt ≥ 1 lệnh vẽ cả màn hình, hoặc ít ≥ 8 %
//  tam giác / lệnh vẽ, hoặc bớt ≥ 8 MB và ≥ 4 % byte texture GPU) — không cần biết bản sửa làm nhẹ theo cách nào (tắt hậu kỳ,
//  thu nhỏ bản đồ bóng, trần texture, tầm nhìn xa…). Các số phụ thuộc cảnh (tam giác, lệnh vẽ, byte) chỉ được coi là «giảm»
//  khi giảm nhiều hơn hẳn 4 lần nhiễu W1b ↔ W1 của chính lần chạy.
//  So ở cùng điều kiện là bắt buộc: dò 13/12 trên mã cũ, cùng góc nhìn mà «mở lại từ bản lưu» vẽ 740.700 tam giác /
//  104 lệnh vẽ / 148,7 MB texture thì «vừa đi tới từ Sơn Môn» vẽ 1.879.761 / 400 / 252,8 MB — so hai điều kiện khác
//  nhau sẽ kết luận lung tung. Hai lần mở thường ở cùng điều kiện cho số đo gần như trùng nhau (đo 13/12: tam giác, lệnh
//  vẽ, bản đồ bóng, khung vẽ trùng từng số; byte texture lệch 0 → 4,2 MB tuỳ 3 texture chưa kịp nhả).
//  «TỰ HẠ ĐỒ HOẠ THEO TẢI» (biến degrade của render3d.js ≠ 0: bậc 1 = độ phân giải 1×, tắt bloom, bản đồ bóng 1024;
//  bậc 2 = bóng vẽ lại thưa…) chỉ xảy ra khi fps cửa sổ 3 s < 35 / 24 / 12 VÀ sau 8 s kể từ khung đầu cộng một cửa sổ đo
//  3 s (render3d.js:1993–2016) — và không xảy ra ở lần mở nào có lựa chọn đã lưu của người chơi (render3d.js:2004).
//  Vì thế ở các lần mở THƯỜNG / đối chứng, degrade phải = 0 (có lựa chọn đã lưu mà vẫn ≠ 0 là config nhẹ áp nhầm). Riêng
//  lần mở NGAY SAU KHI BỊ GIẾT: bản sửa ĐƯỢC PHÉP làm nhẹ bằng cách vào thẳng «bậc hạ 1» sẵn có của game — bậc hạ ≠ 0
//  được chấp nhận khi chứng minh được nó không phải «tự hạ vì máy chậm»: bậc ở lúc đo đúng bằng bậc lần đầu xuất hiện,
//  bậc ấy đã có TRƯỚC 10,8 s kể từ khung hình đầu (trước thời điểm game có thể tự hạ) hoặc fps mọi cửa sổ 3 s ≥ 40, và
//  tỉ lệ điểm ảnh động vẫn = 1. Không chứng minh được → phép đo VÔ HIỆU (rớt với dòng nói rõ «… chạy lại lúc máy rảnh»).
//  Lượt soát 3 báo oan đúng trường hợp này: bản sửa hợp lệ dùng bậc hạ 1 (degrade = 1 ngay từ khung đầu) bị coi là
//  «máy đang quá bận» với mọi lần chạy lại. Lượng vẽ ở lần mở nào mà sau 30 s vẫn chưa đứng yên thì lần đo ấy cũng bị
//  báo là không kết luận được.
//  «Chạy đúng cấu hình cao» (bước 4–5) = các phần không phụ thuộc cảnh (mức, bóng đổ, bản đồ bóng, cỡ khung vẽ) bằng
//  đối chứng «cao», và không còn thấp hơn «lần thường» (W1) ở bất kỳ số đo nào.
//  HAI LẦN MỞ ĐỐI CHỨNG («vừa» / «cao», ở Sơn Môn, bộ nhớ sạch) đo ở hai thời điểm khác nhau nên số phụ thuộc cảnh — lệnh vẽ
//  cả màn hình có cả bóng tiếp xúc / vật di động của cảnh — tự lệch giữa các lần mở ở chính mã cũ (44…47), nhiều hơn khi máy
//  bận (18:57, bốn phép đo cùng lúc: 47 và 45 → bản trước báo rớt oan ngay ở dòng đối chứng). Vì thế ở đối chứng chỉ đòi «cao»
//  không nhẹ hơn «vừa» ở phần KHÔNG phụ thuộc cảnh (bóng đổ, bản đồ bóng, khung vẽ); «cao» so với «thường» ở MỌI số đo được
//  đòi riêng ở bước 4, cùng góc nhìn, có nhiễu của chính lần chạy.
//  Bản «sửa» chỉ ghi đè khoá lựa chọn thành «thấp» vĩnh viễn coi như người chơi đã chọn → rớt ở bước 3.
//
//  LỜI NHẮN phải là chữ NGƯỜI CHƠI NHÌN THẤY nói về đồ hoạ / cấu hình / chế độ / hiệu ứng VÀ nói nhẹ / thấp / giảm / hạ /
//  tiết kiệm / an toàn / ổn định / mượt / tắt / bớt / đơn giản / gọn / tối ưu (khớp theo ranh giới từ — «đồ hoạ đang ở mức
//  thấp», «đã tắt một số hiệu ứng cho mượt hơn» đều tính; chỉ một trong hai vế thì không — «máy đã chạy ổn định hơn»
//  không cho người chơi biết đồ hoạ đã bị hạ): chữ trong DOM (toast, bảng), chữ của hộp thoại
//  alert / confirm / prompt; chữ của dải hỏi «Máy đang chậm…?» (.hq-lowq) không tính. Lời nhắn phải chỉ hiện ở lần mở
//  ngay sau khi bị giết — các lần mở BÌNH THƯỜNG (1, 1b, 1c) và các lần sau (3, 4, 5) không có.
//  Game được phép TỰ tải lại trang ngay lúc mở để đổi cấu hình: kịch bản đợi trang đứng yên rồi mới đọc, trạng thái
//  bộ nhớ lúc mở lấy của lần tải ĐẦU, chữ đã hiện gộp cả lần tải trước.
//  «Chơi tiếp đúng bản lưu»: trạng thái sau khi mở chỉ được khác bản lưu ở đúng những nhánh mà một lần mở lại
//  bình thường cũng khác (sinh lực, giờ lưu…); chỗ đứng (lastPos) được lệch tới 5 m — game tự ghi lại lastPos mỗi 10 s
//  theo chỗ đứng thật, nhưng mất vị trí (dìm về chỗ xuất phát, cách 1,7 km) thì rớt.
//  Mã CHƯA sửa 13/12 (máy rảnh, 17:55, 288 s): sau khi bị giết, lần mở lại vẽ y hệt lần thường (740.700 tam giác, 104 lệnh
//  vẽ, 15 lệnh cả màn hình — không có gì nhẹ hơn), không lời nhắn → ĐỎ đúng ba dòng: «sau khi bị giết, game làm việc không ít
//  hơn lần thường ở bất kỳ số đo nào», «không có lời nhắn nào về đồ hoạ / cấu hình nhẹ hơn ở lần mở ngay sau khi bị giết»,
//  «lần mở kế tiếp không còn ở cấu hình nhẹ» (30 đạt / 3 không đạt; các dòng còn lại — khôi phục bản lưu, khoá lựa chọn còn
//  nguyên, mở thường chạy đúng «vừa» / «cao» — đạt, tức phép đo có nghĩa). Thử trên bản sao mã gốc cùng commit:
//  «sau khi bị giết tắt bloom + bản đồ bóng 512, giữ tới khi người chơi tự đổi, nhắn một lần» (m8, 18:14, 288 s) → XANH
//  33 đạt / 0 không đạt, bằng chứng «nhẹ hơn» đọc được ngay: bản đồ bóng 262.144 điểm ảnh thay vì 2.359.296, 2 lệnh vẽ cả
//  màn hình thay vì 15, 91 lệnh vẽ so với 104, byte texture GPU 133,7 so với 153,0 MB; «nhắn bằng alert()» (m9, 16:28,
//  308 s) → XANH 25 đạt / 0 không đạt; «ghi đè khoá lựa chọn thành thấp» (m3, 18:19, 305 s) → ĐỎ đúng MỘT dòng «khoá lựa chọn
//  của người chơi bị ghi đè: «huyenquan:quality» = low thay vì mid lúc mở lần 3» (32 đạt / 1 không đạt); «nhắc ở mọi lần
//  mở» (m10, 16:33, 325 s) → ĐỎ 4 dòng: «lời nhắn «đồ hoạ nhẹ hơn» hiện ở lần mở BÌNH THƯỜNG», «lần mở kế tiếp vẫn nhắc lại»
//  và hai dòng «vẫn có lời nhắn» (21 đạt / 4 không đạt).
//  Lượt soát 4 (13/12) — bản sửa HỢP LỆ làm theo CÁCH KHÁC: «thấy cờ «đang chạy» còn → vào thẳng bậc hạ 1 sẵn có của game
//  (degrade 1, tỉ lệ điểm ảnh 1, tắt bloom, bản đồ bóng 1024, cỏ ½), giữ nguyên «huyenquan:quality», cờ riêng, lời nhắn
//  một lần, thôi khi người chơi đổi lựa chọn» (m21, 22:06, 323 s) → XANH 33 đạt / 0 không đạt (bản trước lượt 4: ĐỎ oan
//  «degrade 1 … máy đang quá bận»); bằng chứng «nhẹ hơn»: bản đồ bóng 1.048.576 điểm ảnh thay vì 2.359.296, khung vẽ
//  844×307 so với 1055×383, 2 lệnh cả màn hình so với 15, byte texture GPU 134,8 so với 148,8 MB; dòng thời gian bậc hạ
//  của lần mở ấy: «0,0 s sau khung đầu → bậc 1».
//  LƯỢT 6 (14/12) — QUYẾT ĐỊNH CHỦ RUN: dùng «bậc hạ 1» sẵn có của game cho lần mở sau khi bị giết là cách cài đặt HỢP LỆ (giữ
//  nguyên cách nhận ở trên); nhưng «game chỉ TỰ HẠ vì máy chậm» ở một lần MỞ THƯỜNG vẫn phải bắt. calmWhy: ở lần mở đối chứng và
//  các lần mở thường, bậc hạ ≠ 0 là KẾT LUẬN VỀ MÃ (thoát 1) khi bậc ấy có trước 10,8 s kể từ khung hình đầu hoặc fps mọi cửa sổ 3 s
//  ≥ 40 (máy không chậm — game vốn không tự hạ khi người chơi đã có lựa chọn: render3d.js qualityForced); chỉ khi bậc hạ xuất hiện
//  muộn hơn VÀ máy từng chậm thì phép đo mới VÔ HIỆU (thoát 2). Trước lượt 6, mọi bậc hạ ≠ 0 ở lần mở thường đều bị ghi là
//  «máy đang quá bận … chạy lại lúc máy rảnh» — bản sửa vào bậc hạ ở cả lần mở thường không bao giờ bị kết luận là sai.
//  Đo 14/12 06:49–07:09, trước khi chốt dòng chữ của đoạn này (đoạn này chỉ là chú thích, không đụng mã đo; chạy cùng lúc với
//  ba làn đo của gói B trên máy): mã cũ 06:49, 316 s → ĐỎ đúng ba dòng
//  (sau khi bị giết không nhẹ hơn lần thường ở số đo nào; không lời nhắn; lần mở kế tiếp không còn ở cấu hình nhẹ) — 30 đạt / 3
//  không đạt; m21 (như trên) 07:03, 262 s → XANH 33 / 0 (bản đồ bóng 1.048.576 thay vì 2.359.296 điểm ảnh, khung vẽ 844×307 so với
//  1055×383, 2 lệnh cả màn hình thay vì 15, 87 lệnh vẽ thay vì 104, byte texture GPU 135,1 so với 150,2 MB; «0,0 s sau khung đầu →
//  bậc 1»); m26 «game vào thẳng bậc hạ 1 ở MỌI lần mở, kể cả lần mở thường» 07:07, 87 s → ĐỎ ngay dòng đầu, ở lần mở đối chứng
//  «vừa»: «game KHÔNG chạy đủ bậc dù máy không chậm (degrade 1 … bậc hạ 1 xuất hiện 0,0 s sau khung hình đầu …) — cấu hình nhẹ
//  áp nhầm cho một lần mở THƯỜNG» (0 đạt / 1 không đạt, thoát 1 — không phải «vô hiệu vì máy bận»).
//  Số của lần chạy cuối cùng trên đúng file nộp (sau khi đã có đoạn chú thích này) ghi ở Spec.
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-06-mo-lai-sau-khi-bi-giet.mjs
// ============================================================================
import { runCheck, newIphonePage, enterWorld, inWorld, sleep, travel, playerWorld, workload, fmtWork, lightWork, sameWorkConfig, workNoise, setView, waitDrawStable, GL_HOOK_SRC } from './_a-lib.mjs';

const SEED_Q = 'mid', NEW_Q = 'high';   // lựa chọn đã lưu của người chơi từ trước / lựa chọn người chơi đổi sang sau sập
const name = (t) => ({ low: 'thấp', mid: 'vừa', high: 'cao', ultra: 'rất cao' })[t] || t || 'không rõ';
// góc nhìn cố định để đo lượng việc (cùng góc với ảnh nền «pho-anh-hoa-ly» của a-03), giờ trong ngày ghim 12 h
const VIEW = { pos: [-1667, 6, -65], look: [-1679, 3, -81], hour: 12 };
// lời nhắn phải nói về đồ hoạ / cấu hình / chế độ / hiệu ứng VÀ nói là nhẹ / giảm / hạ / an toàn / ổn định hơn — khớp theo RANH GIỚI TỪ
// (một trong hai vế thiếu là không tính: «máy đã chạy ổn định hơn» không cho người chơi biết đồ hoạ đã bị hạ)
const B = String.raw`(?<![\p{L}\p{N}])`, E = String.raw`(?![\p{L}\p{N}])`;
const GRAPHICS_WORD = new RegExp(`${B}(đồ hoạ|đồ họa|hình ảnh|kết xuất|cấu hình|chất lượng|độ phân giải|trò chơi|game|chế độ|hiệu ứng)${E}`, 'iu');
const LIGHTER_WORD = new RegExp(`${B}(nhẹ|thấp|giảm|hạ|tiết kiệm|an toàn|ổn định|mượt|tắt|bớt|đơn giản|gọn|tối ưu)${E}`, 'iu');
const isLightMessage = (t) => GRAPHICS_WORD.test(t) && LIGHTER_WORD.test(t);

// DÒNG THỜI GIAN «BẬC HẠ» của game (render3d.js: biến degrade — 0 = đủ bậc; 1 = độ phân giải 1×, tắt bloom, bản đồ bóng
// 1024; 2 = bóng đổ vẽ lại thưa; 3 = đề nghị mức thấp) và NHỊP KHUNG THẬT của từng lần mở: bọc renderer.frame ngay khi nó
// xuất hiện, ghi thời điểm (tính từ khung hình ĐẦU của game) mỗi khi degrade đổi giá trị, và fps thấp nhất của mọi cửa sổ 3 s
// kể từ giây thứ 8. Game chỉ TỰ HẠ theo tải khi fps cửa sổ 3 s < 35 (bước 1), < 24 (bước 2), < 12 (bước 3), VÀ chỉ sau 8 s kể
// từ khung đầu cộng thêm một cửa sổ đo 3 s (render3d.js:1993–2016) — tức không sớm hơn 11 s. Vì thế một bậc hạ ≠ 0 đã có
// TRƯỚC 10,8 s kể từ khung đầu, hoặc xuất hiện khi fps chưa từng xuống dưới 40, không thể là «tự hạ vì máy chậm»: đó là cấu
// hình mà bản sửa cố ý chọn (vd vào thẳng bậc hạ 1 sẵn có của game). Lần mở sau khi bị giết được đo ngay khi lượng vẽ đã
// đứng yên — lần đo 13/12: ~10 s sau khung đầu (589 khung, ~60 khung/s) — trước cả thời điểm game có thể tự hạ.
const DG_SRC = `(() => {
  const L = (window.__hqAccDg = { t0: null, n: 0, log: [], at: [], minFps: null, last: 0, wrapped: false });
  const tick = () => {
    requestAnimationFrame(tick);
    const R = window.__hq && window.__hq.renderer;
    if (!R || L.wrapped || typeof R.frame !== 'function') return;
    L.wrapped = true; const f0 = R.frame;
    R.frame = function (...a) {
      const r = f0.apply(this, a);
      try {
        const t = performance.now(); if (L.t0 == null) L.t0 = t; L.n++;
        const d = R.degrade; if (d !== L.last) { L.last = d; L.log.push([Math.round(t - L.t0), d]); }
        L.at.push(t); while (L.at.length && L.at[0] < t - 3000) L.at.shift();
        if (t - L.t0 > 8000 && L.at.length > 20 && L.at[0] >= L.t0 + 8000) { const fps = (L.at.length - 1) / ((t - L.at[0]) / 1000); if (L.minFps == null || fps < L.minFps) L.minFps = fps; }
      } catch (e) { /* */ }
      return r;
    };
  };
  requestAnimationFrame(tick);
})();`;
const DG_EARLY_MS = 10800, DG_FAST_FPS = 40;   // 10,8 s < 8 s + cửa sổ đo 3 s (11 s) — thời điểm sớm nhất game có thể tự hạ
const readDg = (page) => page.evaluate(() => { const L = window.__hqAccDg; return L ? { wrapped: L.wrapped, n: L.n, log: L.log.slice(-8), minFps: L.minFps, first: L.log.find((e) => e[1] !== 0) || null } : null; });

// ghi lại mọi đoạn chữ được thêm vào màn hình (toast / bảng) — trừ chữ của dải hỏi «Máy đang chậm…?» (.hq-lowq).
// Ghi cả vào sessionStorage của THẺ: game có thể TỰ tải lại trang ngay lúc mở (một cách đổi cấu hình) — chữ của lần
// tải trước đó vẫn phải được tính là «người chơi nhìn thấy».
const SEEN_SRC = `(() => {
  const S = (window.__hqAccSeenNow = []); window.__hqAccLowq = 0;
  const keep = (o) => { try { const a = JSON.parse(sessionStorage.getItem('__hqAccSeen') || '[]'); a.push(o); sessionStorage.setItem('__hqAccSeen', JSON.stringify(a)); } catch (e) { /* */ } };
  const take = (n) => { try { const el = n.nodeType === 1 ? n : n.parentElement; if (el && el.closest && el.closest('.hq-lowq')) { window.__hqAccLowq++; return; } const t = String((n.nodeType === 3 ? n.textContent : (n.innerText || n.textContent || '')) || '').replace(/\\s+/g, ' ').trim(); if (t && t.length < 2000) { const o = { at: Math.round(performance.now()), text: t }; S.push(o); keep(o); } } catch (e) { /* */ } };
  const mo = new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'childList') { for (const n of m.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) take(n); } else if (m.type === 'characterData') take(m.target); } });
  // lúc kịch bản khởi động, trang trống có thể chưa có <html> → chờ tới khi có
  const start = () => { if (!document.documentElement) return false; mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true }); window.__hqAccSeenReady = true; return true; };
  if (!start()) { for (const ev of ['DOMContentLoaded', 'load', 'readystatechange']) document.addEventListener(ev, () => start(), { once: true }); }
})();`;
// chụp lại trạng thái bộ nhớ TRƯỚC khi game của phiên mới kịp chạy gì — của MỖI lần tải trang của thẻ, giữ trong
// sessionStorage: game tự tải lại trang ngay lúc mở thì lần tải ĐẦU (lần thấy cờ «đang chạy» còn sót) vẫn là mốc so
const LS_SRC = `(() => { try { const lg = JSON.parse(localStorage.getItem('huyenquan:crashlog') || '{}'); const s = { alive: localStorage.getItem('huyenquan:alive'), end: lg.end ?? null, quality: localStorage.getItem('huyenquan:quality'), autoLow: localStorage.getItem('huyenquan:autoLow'), t0: lg.t0 ?? null }; window.__hqAccLsAtStart = s; try { const a = JSON.parse(sessionStorage.getItem('__hqAccOpens') || '[]'); a.push(s); sessionStorage.setItem('__hqAccOpens', JSON.stringify(a)); } catch (e) { /* */ } } catch (e) { window.__hqAccLsAtStart = { err: String(e) }; } })();`;

/** iOS giết trang: kết thúc đột ngột tiến trình trang. Trả true nếu nhận được sự kiện crash. */
async function killPage(ctx, page) {
  const cdp = await ctx.newCDPSession(page);
  const crashed = new Promise((res) => page.once('crash', () => res(true)));
  cdp.send('Page.crash').catch(() => { /* lệnh không quay lại sau khi tiến trình chết — bình thường */ });
  return Promise.race([crashed, sleep(15000).then(() => false)]);
}
const readSave = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('huyenquan:v1') || 'null'));
const readState = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__hq.state)));
/** các nhánh (sâu tối đa 2) mà b khác a */
function diffPaths(a, b, prefix = '', out = [], depth = 0) {
  if (a === b) return out;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) { out.push(prefix || '(gốc)'); return out; }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (!(k in a) || !(k in b)) out.push(p);
    else if (depth < 1) diffPaths(a[k], b[k], p, out, depth + 1);
    else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out.push(p);
  }
  return out;
}
async function countFrames(page, ms) {
  return page.evaluate((ms) => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 > ms) res(n); else requestAnimationFrame(f); }; requestAnimationFrame(f); }), ms);
}
const POS_TOL_M = 5;          // chỗ đứng sau khi mở lại được lệch bản lưu tới 5 m (lastPos do game tự ghi lại mỗi 10 s theo chỗ đứng thật)
const movedM = (S, M) => (S?.lastPos && M?.lastPos && Number.isFinite(S.lastPos.x) && Number.isFinite(M.lastPos.x) ? Math.hypot(M.lastPos.x - S.lastPos.x, M.lastPos.z - S.lastPos.z) : null);
/** nhánh khác nhau, bỏ lastPos.x / lastPos.z khi chỗ đứng chỉ lệch dưới POS_TOL_M mét */
function diffPathsPos(a, b) {
  const d = diffPaths(a, b), m = movedM(a, b);
  if (m != null && m <= POS_TOL_M) return { d: d.filter((k) => k !== 'lastPos.x' && k !== 'lastPos.z'), moved: m };
  return { d, moved: m };
}
const quote = (a) => JSON.stringify(a.map((t) => t.slice(0, 120)));
// lần mở THƯỜNG / đối chứng: game phải chạy đủ bậc (degrade 0) — có lựa chọn đã lưu thì game không tự hạ (render3d.js:2004), nên
// bậc hạ ≠ 0 ở lần mở thường là config nhẹ áp nhầm; mức «thấp» có tỉ lệ điểm ảnh động theo fps là thiết kế của game, không tính.
const prCalm = (w) => w.tier === 'low' || w.dynPR === 1;
const calm = (w) => !!w && w.degrade === 0 && prCalm(w);
// lần mở NGAY SAU KHI BỊ GIẾT: bậc hạ ≠ 0 chỉ được chấp nhận khi chứng minh được nó KHÔNG phải «tự hạ vì máy chậm»:
// (1) bậc ở lúc đo đúng bằng bậc lần đầu xuất hiện (game không hạ thêm bậc nào sau đó); (2) bậc ấy đã có TRƯỚC 10,8 s
// kể từ khung hình đầu (game chỉ có thể tự hạ sau 8 s + một cửa sổ đo 3 s — render3d.js:1993), hoặc fps của mọi cửa sổ 3 s kể
// từ giây thứ 8 đều ≥ 40 (cao hơn ngưỡng tự hạ 35); (3) tỉ lệ điểm ảnh động vẫn = 1 (máy chậm làm game hạ tiếp tỉ lệ điểm
// ảnh thì phép so «nhẹ hơn» lại lẫn vào việc máy chậm). Không chứng minh được → phép đo VÔ HIỆU (không kết luận về mã).
const killCalm = (w) => !!w && (w.degrade === 0 ? prCalm(w) : prCalm(w) && !!w.dg && w.dg.wrapped && !!w.dg.first && w.dg.first[1] === w.degrade && (w.dg.first[0] < DG_EARLY_MS || (w.dg.minFps != null && w.dg.minFps >= DG_FAST_FPS)));
const killWhy = (w) => !w.dg || !w.dg.wrapped ? 'máy ghi dòng thời gian bậc hạ không chạy (không bọc được renderer.frame)' : !w.dg.first ? 'không thấy lần nào bậc hạ ≠ 0 trong dòng thời gian' : w.dg.first[1] !== w.degrade ? `game tự hạ thêm bậc sau khi đã ở bậc ${w.dg.first[1]} (bây giờ ${w.degrade})` : w.dynPR !== 1 ? `máy chậm làm game hạ tiếp tỉ lệ điểm ảnh động (dynPR ${w.dynPR} thay vì 1)` : `bậc hạ ${w.degrade} chỉ xuất hiện ${Math.round(w.dg.first[0] / 1000)} s sau khung hình đầu, khi fps thấp nhất của một cửa sổ 3 s là ${w.dg.minFps == null ? '?' : w.dg.minFps.toFixed(0)} — trùng thời điểm game có thể TỰ HẠ vì máy chậm`;
const BUSY = 'máy đang quá bận (có việc nặng khác đang chạy): game tự hạ đồ hoạ theo tải, không phân biệt được «cấu hình nhẹ» với «máy chậm» — phép đo vô hiệu, chạy lại lúc máy rảnh';
// lần mở THƯỜNG / đối chứng mà game KHÔNG chạy đủ bậc (calm sai). Trả null nếu đủ bậc; nếu không thì trả lý do, đánh dấu `code` khi ấy là
// KẾT LUẬN VỀ MÃ chứ không phải «máy bận»: bậc hạ ≠ 0 đã có TRƯỚC 10,8 s kể từ khung hình đầu (game không thể tự hạ sớm hơn 11 s —
// render3d.js:1993), hoặc fps của mọi cửa sổ 3 s ≥ 40 (cao hơn ngưỡng tự hạ 35 → máy không chậm) — trong khi người chơi đã có lựa chọn
// đã lưu nên game vốn không được tự hạ bậc (render3d.js:2004 qualityForced). Chỉ khi bậc hạ xuất hiện muộn hơn VÀ máy từng chậm
// (chưa có cửa sổ đo nào ≥ 40) phép đo mới VÔ HIỆU. (Quyết định chủ run 14/12: bậc hạ 1 ở lần mở SAU KHI BỊ GIẾT là cách cài đặt hợp
// lệ — nhưng ở một lần mở THƯỜNG thì vẫn phải bắt: game «chỉ tự hạ vì máy chậm» ở lần mở thường không bao giờ được tính là đạt.)
const calmWhy = (w, which) => {
  if (!w) return { code: false, why: 'không đọc được lượng việc' };
  if (calm(w)) return null;
  const dg = w.dg, early = !!dg && dg.wrapped && !!dg.first && dg.first[0] < DG_EARLY_MS, fast = !!dg && dg.wrapped && dg.minFps != null && dg.minFps >= DG_FAST_FPS;
  if (!(early || fast)) return { code: false, why: BUSY };
  return { code: true, why: `${which} game KHÔNG chạy đủ bậc dù máy không chậm (degrade ${w.degrade}, tỉ lệ điểm ảnh động ${w.dynPR}${dg && dg.first ? `; bậc hạ ${dg.first[1]} xuất hiện ${(dg.first[0] / 1000).toFixed(1)} s sau khung hình đầu${early ? ' — trước thời điểm game có thể tự hạ (≥ 11 s)' : ''}` : ''}${fast ? `; fps thấp nhất của một cửa sổ 3 s kể từ giây thứ 8 là ${dg.minFps.toFixed(0)} (≥ ${DG_FAST_FPS})` : ''}) — người chơi đã có lựa chọn đã lưu nên game vốn không tự hạ bậc vì máy (render3d.js qualityForced): đây là game tự hạ / cấu hình nhẹ áp nhầm cho một lần mở THƯỜNG, không phải việc của máy` };
};
const calmCheck = (w, which) => { const c = calmWhy(w, which); return { ok: c === null, why: c ? c.why : '' }; };
const fmtDg = (w) => !w.dg ? 'dòng thời gian bậc hạ: không đo được' : `dòng thời gian bậc hạ (giây sau khung đầu → bậc): ${w.dg.log.length ? w.dg.log.map((e) => `${(e[0] / 1000).toFixed(1)}→${e[1]}`).join(', ') : '(rỗng)'} · ${w.dg.n} khung · fps thấp nhất của một cửa sổ 3 s từ giây thứ 8: ${w.dg.minFps == null ? 'chưa có' : w.dg.minFps.toFixed(0)}`;

await runCheck('a-06 — lần mở game ngay sau khi iOS giết trang', async ({ rep, R }) => {
  const srv = await R.devServer();
  const errors = [];
  /** mở một trang mới trong ctx, vào thế giới, đợi settleMs (mặc định 6 s) cho lời nhắn / phần cảnh kịp hiện (lời nhắn còn được
   *  đọc lại sau khi đo lượng việc — chữ hiện muộn hơn vẫn được tính). Game TỰ tải lại trang ngay
   *  lúc mở (một cách đổi cấu hình) thì trang đứng yên xong mới đọc: vào thế giới lần nữa — tối đa 4 lần.
   *  Hộp thoại (alert / confirm / prompt) của trang được ghi lại rồi đóng ngay. */
  const open = async (ctx, label, settleMs = 6000) => {
    const page = await ctx.newPage(), dialogs = [];
    page.on('pageerror', (e) => errors.push(`${label}: ${String(e && e.message ? e.message : e).slice(0, 160)}`));
    page.on('dialog', async (d) => { try { dialogs.push({ at: Date.now(), type: d.type(), text: String(d.message() || '') }); } catch (e) { /* */ } try { await d.dismiss(); } catch (e) { /* đã đóng */ } });
    page.kitDialogs = dialogs;
    const loadsOf = () => page.evaluate(() => { try { return JSON.parse(sessionStorage.getItem('__hqAccOpens') || '[]').length; } catch (e) { return -1; } });
    for (let i = 0; i < 4; i++) {
      // trang tải lại GIỮA lúc vào (sau khi bấm «Bước qua cổng») thì màn chờ của trang mới đang ẩn → enterWorld tưởng đã
      // vào xong; vậy sau khi đợi phải đọc lại: chưa vào thế giới mà số lần tải đã đổi → vào thế giới lần nữa
      const n0 = await loadsOf().catch(() => -1), base = n0 >= 0 ? n0 : 1;   // thẻ mới: about:blank không có bộ nhớ phiên → n0 = −1; lần tải ĐẦU không tính là «tải lại»
      let threw = false;
      try { await enterWorld(page, srv.base); } catch (e) { threw = true; await sleep(1500); }
      await sleep(settleMs);
      const n2 = await loadsOf().catch(() => -2), inside = await inWorld(page).catch(() => false), again = n2 > base ? n2 - base : 0;
      if (inside) { if (again) rep.note(`${label}: game tự tải lại trang ${again} lần ngay sau khi mở → đã vào thế giới lần nữa rồi mới đọc`); return page; }
      if (again || threw) { rep.note(`${label}: game tải lại trang giữa lúc mở (chưa vào thế giới) → vào thế giới lần nữa`); continue; }
      return page;                                              // không vào được mà không có lần tải lại: các dòng kiểm bên dưới báo
    }
    throw new Error(`${label}: game tải lại trang không ngừng sau 4 lần vào thế giới`);
  };
  /** trạng thái sau khi mở: mức đồ hoạ, chữ đã hiện (DOM + hộp thoại), và trạng thái bộ nhớ LÚC MỞ của lần tải ĐẦU của thẻ này */
  const facts = async (page) => {
    const f = await page.evaluate(() => {
      const acc = (k) => { try { return JSON.parse(sessionStorage.getItem(k) || '[]'); } catch (e) { return []; } };
      const opens = acc('__hqAccOpens');
      let seen = window.__hqAccSeenNow || [];
      const kept = acc('__hqAccSeen'); if (kept.length > seen.length) seen = kept;
      const R = window.__hq && window.__hq.renderer;
      return { have: !!(R && R.webgl), tier: document.documentElement.dataset.hqQuality || null, initErrors: R ? (R.initErrors || []).length : 0, seen, seenReady: window.__hqAccSeenReady === true, lowq: window.__hqAccLowq || 0, start: opens[0] || window.__hqAccLsAtStart || null, loads: opens.length };
    });
    f.dialogs = (page.kitDialogs || []).slice();
    return f;
  };
  /** lời nhắn «đồ hoạ nhẹ hơn» người chơi nhìn thấy trong thẻ này: chữ trong DOM + hộp thoại */
  const lightMessages = (f) => [...new Set([...f.seen.map((s) => s.text), ...f.dialogs.map((d) => `[${d.type}] ${d.text}`)].filter(isLightMessage))];
  /** đo LƯỢNG VIỆC ở góc nhìn cố định, sau khi lượng vẽ đứng yên */
  const measure = async (page, label) => {
    await setView(page, VIEW);
    const st = await waitDrawStable(page, { minMs: 2000, maxMs: 30000 });
    const w = await workload(page);
    w.dg = await readDg(page);
    rep.note(`${label} — lượng việc ở góc nhìn cố định (chờ ${Math.round(st.ms / 1000)} s cho lượng vẽ đứng yên: ${st.stable ? 'đứng yên' : 'VẪN CÒN ĐỔI'}): ${fmtWork(w)}`);
    if (w.degrade || (w.dg && w.dg.log.some((e) => e[1] !== 0))) rep.note(`${label} — ${fmtDg(w)}`);
    rep.check(st.stable, `${label}: lượng vẽ đứng yên trước khi đo (${Math.round(st.ms / 1000)} s; ${st.tris.toLocaleString('en-US')} tam giác, ${st.calls} lệnh vẽ mỗi khung)`, `${label}: sau 30 s lượng vẽ vẫn chưa đứng yên (${st.tris.toLocaleString('en-US')} tam giác, ${st.calls} lệnh vẽ mỗi khung) — cảnh còn nạp dần, số đo không kết luận được; ${BUSY}`);
    return w;
  };
  const cfgOnly = (w) => `mức ${name(w.tier)} · bóng đổ ${w.shadowOn ? 'bật' : 'tắt'} · khung vẽ ${w.buf.join('×')}`;

  // ── 0) hai lần mở ĐỐI CHIẾU ở bộ nhớ sạch: cấu hình «lần thường» với lựa chọn «vừa» và với lựa chọn «cao»
  const reference = async (q) => {
    const { ctx, page } = await newIphonePage(R, { initScripts: [LS_SRC, GL_HOOK_SRC, DG_SRC], storage: { 'huyenquan:quality': q } });
    const p = await open(ctx, `đối chứng ${q}`, 4000);
    const f = await facts(p);
    await waitDrawStable(p, { minMs: 2000, maxMs: 30000 });
    const w = await workload(p);
    w.dg = await readDg(p);   // dòng thời gian bậc hạ của lần mở đối chứng (để phân biệt «game tự hạ» với «máy chậm» — calmWhy)
    f.enter = await inWorld(p);
    rep.note(`đối chứng «${name(q)}» (bộ nhớ sạch, chưa từng sập): ${fmtWork(w)} · vào thế giới: ${f.enter ? 'được' : 'KHÔNG'} · ${f.initErrors} phần cảnh bị bỏ vì lỗi`);
    if (f.tier !== q) rep.fail(`đối chứng: với lựa chọn đã lưu «${q}», lần mở thường phải chạy đúng mức «${q}» — game chạy ${name(f.tier)} (game không theo lựa chọn đã lưu ở lần mở thường)`);
    if (!f.enter || f.initErrors !== 0) rep.fail(`đối chứng «${q}»: không vào được thế giới (vào=${f.enter}, ${f.initErrors} phần cảnh bị bỏ vì lỗi) — không có «lần thường» để so`);
    if (w.degrade || (w.dg && w.dg.log.some((e) => e[1] !== 0))) rep.note(`đối chứng «${name(q)}» — ${fmtDg(w)}`);
    f.calm = calm(w);
    await ctx.close().catch(() => {});
    return { f, w };
  };
  const RM = await reference(SEED_Q), RN = await reference(NEW_Q);
  const cM = calmCheck(RM.w, `ở lần mở đối chứng «${name(SEED_Q)}»`), cN = calmCheck(RN.w, `ở lần mở đối chứng «${name(NEW_Q)}»`);
  if (!rep.check(cM.ok && cN.ok, 'ở hai lần mở đối chứng game không tự hạ đồ hoạ theo tải (degrade 0, tỉ lệ điểm ảnh động 1) — đối chứng là cấu hình thật của lựa chọn', cM.why || cN.why)) return;
  const lighterHigh = lightWork(RN.w, RM.w);
  // Hai lần mở đối chứng đo ở Sơn Môn ở HAI THỜI ĐIỂM khác nhau: số phụ thuộc cảnh (lệnh cả màn hình có cả bóng tiếp xúc /
  // vật di động của cảnh — chính mã cũ cho 44…47 giữa các lần mở) tự lệch nhau, nhất là khi máy bận. Vì thế ở đây chỉ đòi
  // «cao» không nhẹ hơn «vừa» ở các phần KHÔNG phụ thuộc cảnh (bóng đổ, bản đồ bóng, khung vẽ); số phụ thuộc cảnh được so
  // nghiêm ngặt ở CÙNG góc nhìn ở bước 4 (lần mở sau khi người chơi chọn «cao» so với lần thường, có nhiễu của chính lần chạy).
  const cfgLight = lighterHigh.filter((e) => /^(bóng đổ tắt|bản đồ bóng nhỏ hơn|khung vẽ nhỏ hơn)/.test(e)), sceneLight = lighterHigh.filter((e) => !cfgLight.includes(e));
  if (!rep.check(sameWorkConfig(RM.w, RN.w) === false && RM.w.tier === SEED_Q && RN.w.tier === NEW_Q && cfgLight.length === 0 && RM.w.glTex >= 0 && RN.w.glTex >= 0 && RM.w.quads >= 0 && RN.w.quads >= 0,
    `hai cấu hình đối chứng «${name(SEED_Q)}» và «${name(NEW_Q)}» đọc được và khác nhau (${cfgOnly(RM.w)} ↔ ${cfgOnly(RN.w)}; «${name(NEW_Q)}» không nhẹ hơn «${name(SEED_Q)}» ở phần nào không phụ thuộc cảnh nên một lần mở nhẹ hơn lúc nào cũng phân biệt được với «đã chọn ${name(NEW_Q)}»)${sceneLight.length ? ` — lưu ý: «${name(NEW_Q)}» nhích nhẹ hơn ở số phụ thuộc cảnh (${sceneLight.join('; ')}), không tính vì cảnh hai lần mở không giống hệt` : ''}`,
    `hai cấu hình đối chứng trùng nhau / không đọc được: «${name(SEED_Q)}» = ${fmtWork(RM.w)}, «${name(NEW_Q)}» = ${fmtWork(RN.w)}${cfgLight.length ? `; «${name(NEW_Q)}» lại nhẹ hơn «${name(SEED_Q)}» ở: ${cfgLight.join('; ')}` : ''} — không phân biệt được lựa chọn của người chơi`)) return;

  // ── luồng chính: gieo sẵn lựa chọn của người chơi («vừa») vào bộ nhớ TRƯỚC lần mở đầu tiên
  const { ctx } = await newIphonePage(R, { initScripts: [GL_HOOK_SRC, SEEN_SRC, LS_SRC, DG_SRC] });
  const seedPage = await ctx.newPage();
  await seedPage.goto(`${srv.base}/robots.txt`, { waitUntil: 'domcontentloaded' });
  const seeded = await seedPage.evaluate((q) => { localStorage.setItem('huyenquan:quality', q); return localStorage.getItem('huyenquan:quality'); }, SEED_Q);
  await seedPage.close();
  if (!rep.check(seeded === SEED_Q, `gieo sẵn được lựa chọn đã lưu của người chơi vào bộ nhớ («huyenquan:quality» = ${SEED_Q})`, `không gieo được lựa chọn vào bộ nhớ (đọc lại «${seeded}») — không kiểm được «khoá lựa chọn còn nguyên»`)) return;

  // 1) lần mở BÌNH THƯỜNG (mới, ở Sơn Môn) → đi tới Anh Hoa Lý → lưu → đóng bình thường
  const p1 = await open(ctx, 'lần 1 (bình thường)');
  const F1 = await facts(p1);
  await waitDrawStable(p1, { minMs: 2000, maxMs: 30000 });
  const W1f = await workload(p1);
  W1f.dg = await readDg(p1);
  rep.note(`lần 1 (bình thường): ${fmtWork(W1f)} · lựa chọn lưu trong bộ nhớ lúc mở: ${F1.start?.quality} · máy ghi chữ trên màn hình ${F1.seenReady ? 'chạy' : 'KHÔNG chạy'}`);
  if (!rep.check(F1.seenReady, 'máy ghi chữ trên màn hình chạy (để xem lời nhắn)', 'máy ghi chữ trên màn hình không chạy — không xem được lời nhắn')) return;
  const c1 = calmCheck(W1f, 'ở lần mở thường đầu tiên');
  if (!rep.check(c1.ok, 'ở lần mở thường đầu tiên game không tự hạ đồ hoạ theo tải (degrade 0, tỉ lệ điểm ảnh động 1)', c1.why || BUSY)) return;
  rep.check(F1.start?.quality === SEED_Q && sameWorkConfig(W1f, RM.w), `lần mở thường chạy đúng cấu hình lần thường với lựa chọn «${name(SEED_Q)}» của người chơi (${cfgOnly(W1f)})`, `lần mở thường không chạy đúng cấu hình đối chứng: ${cfgOnly(W1f)} so với ${cfgOnly(RM.w)} · lựa chọn lưu lúc mở: ${F1.start?.quality}`);
  if (!rep.check(await travel(p1, -1679, -81, 'đi Anh Hoa Lý'), 'game nhận lệnh đi (để tạo tiến trình mới trước khi bị giết)', 'game không nhận lệnh đi')) return;
  await sleep(14000);
  await p1.evaluate(() => window.__hq.api.save());
  const S0 = await readSave(p1);
  if (!rep.check(!!S0 && S0.v === 1, 'có bản lưu hợp lệ trước khi bị giết (v = 1)', `bản lưu: ${S0 ? 'v=' + S0.v : 'KHÔNG CÓ'}`)) return;
  await p1.close();

  // 1b) mở lại BÌNH THƯỜNG từ bản lưu → «lần thường» để so; 1c) mở lại lần hai → đo nhiễu, rồi bị giết
  const p1b = await open(ctx, 'lần 1b (mở lại bình thường)');
  const F1b = await facts(p1b), W1 = await measure(p1b, 'lần 1b (mở lại bình thường)');
  await p1b.close();
  const p1c = await open(ctx, 'lần 1c (mở lại bình thường, lần hai)');
  const F1c0 = await facts(p1c), W1b = await measure(p1c, 'lần 1c (mở lại bình thường, lần hai)');
  const noise = workNoise(W1, W1b);
  rep.note(`nhiễu giữa hai lần mở thường cùng điều kiện: byte texture GPU ${(noise.tex / 1e6).toFixed(1)} MB · tam giác ${noise.tris} · lệnh vẽ ${noise.calls} · lệnh cả màn hình ${noise.quads}`);
  const cA = calmCheck(W1, 'ở lần mở lại bình thường (lần 1b)'), cB = calmCheck(W1b, 'ở lần mở lại bình thường (lần 1c)');
  rep.check(cA.ok && cB.ok, 'ở các lần mở thường game không tự hạ đồ hoạ theo tải (degrade 0, tỉ lệ điểm ảnh động 1) — phép so «nhẹ hơn» mới nghĩa là do cấu hình', cA.why || cB.why);
  if (!(cA.ok && cB.ok)) return;
  const msgsNormal = [...lightMessages(F1), ...lightMessages(F1b), ...lightMessages(F1c0)];
  rep.check(msgsNormal.length === 0, 'các lần mở BÌNH THƯỜNG không có lời nhắn «đồ hoạ nhẹ hơn» (lời nhắn chỉ dành cho lần mở sau khi bị giết)', `lời nhắn «đồ hoạ nhẹ hơn» hiện ở lần mở BÌNH THƯỜNG: ${quote(msgsNormal)}`);
  await sleep(14000);
  await p1c.evaluate(() => window.__hq.api.save());
  const S1 = await readSave(p1c), P1 = await playerWorld(p1c);
  rep.note(`trước khi bị giết: đứng @${P1.join(',')} · bản lưu có ${Object.keys(S1 || {}).length} mục · lastPos ${JSON.stringify(S1?.lastPos)}`);
  if (!rep.check(!!S1 && S1.v === 1, 'có bản lưu hợp lệ trước khi bị giết (v = 1)', `bản lưu: ${S1 ? 'v=' + S1.v : 'KHÔNG CÓ'}`)) return;

  // 2) iOS giết trang
  const killed = await killPage(ctx, p1c);
  if (!rep.check(killed, 'giả lập được «iOS giết trang»: tiến trình trang bị kết thúc đột ngột', 'không kết thúc được tiến trình trang (Page.crash) — không giả lập được')) return;
  await p1c.close().catch(() => {});

  // 3) lần mở NGAY SAU KHI BỊ GIẾT
  const p2 = await open(ctx, 'lần 2 (ngay sau khi bị giết)');
  const F2 = await facts(p2);
  rep.note(`lần 2 (ngay sau khi bị giết): bộ nhớ lúc mở: còn dấu «đang chạy»=${F2.start?.alive} · dấu kết thúc sạch ghi nhận=${F2.start?.end} · lựa chọn đã lưu=${F2.start?.quality} → đang chạy ${cfgOnly(await workload(p2))}`);
  rep.check(F2.start && F2.start.end === null, 'phép giả lập đúng: phiên trước kết thúc KHÔNG có dấu rời trang bình thường (không chạy pagehide)', `phiên trước vẫn để lại dấu kết thúc sạch «${F2.start?.end}» — phép giả lập không giống iOS giết trang`);
  const in2 = await inWorld(p2), frames2 = await countFrames(p2, 2000);
  rep.check(in2 && frames2 >= 2 && F2.initErrors === 0, `sau khi bị giết, game vào được thế giới 3D và chạy (${frames2} khung hình trong 2 s, ${F2.initErrors} phần cảnh bị bỏ vì lỗi)`, `không vào được / không chạy: vào thế giới=${in2}, ${frames2} khung hình trong 2 s, ${F2.initErrors} phần cảnh bị bỏ vì lỗi`);
  const M2 = await readState(p2);
  const k = diffPathsPos(S1, M2), dKill = k.d;
  rep.note(`trạng thái sau khi mở lại khác bản lưu lúc bị giết ở: ${JSON.stringify(dKill)} · chỗ đứng: bản lưu ${JSON.stringify([S1?.lastPos?.x, S1?.lastPos?.z])} → sau mở ${JSON.stringify([M2?.lastPos?.x, M2?.lastPos?.z])} (lệch ${k.moved == null ? '?' : k.moved.toFixed(1)} m, cho tới ${POS_TOL_M} m)`);
  const W2 = await measure(p2, 'lần 2 (ngay sau khi bị giết)');
  const F2b = await facts(p2), msgs2 = lightMessages(F2b);
  rep.note(`lời nhắn về đồ hoạ nhẹ hơn nhìn thấy ở lần 2: ${msgs2.length ? quote(msgs2) : 'KHÔNG CÓ'}${F2b.lowq ? ` · (bỏ qua ${F2b.lowq} đoạn chữ của dải hỏi «Máy đang chậm…?»)` : ''}${F2b.dialogs.length ? ` · hộp thoại: ${quote(F2b.dialogs.map((d) => `[${d.type}] ${d.text}`))}` : ''}`);
  const light2 = lightWork(W2, W1, noise);
  rep.check(killCalm(W2), `sau khi bị giết, «nhẹ hơn» là do cấu hình chứ không phải game tự hạ vì máy chậm (degrade ${W2.degrade}, tỉ lệ điểm ảnh động ${W2.dynPR}${W2.degrade ? ` — bậc hạ ${W2.degrade} ${W2.dg?.first && W2.dg.first[0] < DG_EARLY_MS ? `đã có từ ${(W2.dg.first[0] / 1000).toFixed(1)} s sau khung hình đầu, trước khi game có thể tự hạ` : `xuất hiện khi fps thấp nhất ${W2.dg?.minFps == null ? '?' : W2.dg.minFps.toFixed(0)} ≥ ${DG_FAST_FPS}`}` : ''})`, `sau khi bị giết, không chứng minh được «nhẹ hơn» là do cấu hình chứ không phải máy chậm: ${killWhy(W2)} — phép đo vô hiệu, chạy lại lúc máy rảnh`);
  rep.check(light2.length > 0, `sau khi bị giết, game chạy ở cấu hình nhẹ hơn lần thường — thấp hơn ở: ${light2.join('; ') || 'KHÔNG có gì'} (so với lần thường ${fmtWork(W1)})`, `sau khi bị giết, game làm việc không ít hơn lần thường ở bất kỳ số đo nào (${fmtWork(W2)} — lần thường ${fmtWork(W1)})`);
  rep.check(msgs2.length > 0, 'người chơi được nhắn biết (một lời nhắn dạng chữ / hộp thoại nói về đồ hoạ / cấu hình / chế độ nhẹ hơn) ở lần mở ngay sau khi bị giết', 'không có lời nhắn nào về đồ hoạ / cấu hình nhẹ hơn ở lần mở ngay sau khi bị giết');

  // 4) đóng BÌNH THƯỜNG rồi mở lại — để có «mẫu» một lần mở lại lành mạnh, và xem mức nhẹ có giữ, lựa chọn có còn nguyên
  await p2.evaluate(() => window.__hq.api.save());
  const S2 = await readSave(p2);
  await p2.close();
  const p3 = await open(ctx, 'lần 3 (đóng bình thường rồi mở lại)');
  const F3 = await facts(p3);
  const M3 = await readState(p3);
  const c3 = diffPathsPos(S2, M3), dClean = c3.d;
  rep.note(`lần 3: dấu kết thúc sạch của phiên trước=${F3.start?.end} · lựa chọn đã lưu lúc mở=${F3.start?.quality} (autoLow=${F3.start?.autoLow})`);
  const W3 = await measure(p3, 'lần 3 (đóng bình thường rồi mở lại)');
  const msgs3 = lightMessages(await facts(p3));
  const extra = dKill.filter((p) => !dClean.includes(p));
  rep.check(dKill.every((p) => dClean.includes(p)), 'chơi tiếp đúng tiến trình đã lưu: sau khi bị giết, game khôi phục bản lưu không kém gì một lần mở lại bình thường', `sau khi bị giết, trạng thái lệch bản lưu thêm ở: ${JSON.stringify(extra)} (lần mở lại bình thường chỉ lệch ở ${JSON.stringify(dClean)})`);
  rep.check(F3.start?.quality === SEED_Q, `khoá lựa chọn của người chơi còn nguyên sau chu kỳ sập («huyenquan:quality» = ${SEED_Q} lúc mở lần 3)`, `khoá lựa chọn của người chơi bị ghi đè: «huyenquan:quality» = ${F3.start?.quality} thay vì ${SEED_Q} lúc mở lần 3 — game tự thay lựa chọn của người chơi`);
  const light3 = lightWork(W3, W1, noise);
  rep.check(light3.length > 0, `cấu hình nhẹ được giữ ở lần mở kế tiếp, cho tới khi người chơi tự đổi — thấp hơn lần thường ở: ${light3.join('; ')}`, `lần mở kế tiếp không còn ở cấu hình nhẹ: ${fmtWork(W3)} — lần thường ${fmtWork(W1)}`);
  rep.check(msgs3.length === 0, 'lần mở kế tiếp (đóng bình thường) không nhắc lại', `lần mở kế tiếp vẫn nhắc lại: ${quote(msgs3)}`);

  // 5) người chơi tự đổi lựa chọn → «cao»
  await p3.evaluate((q) => { localStorage.setItem('huyenquan:quality', q); window.__hq.api.save(); }, NEW_Q);
  const S3 = await readSave(p3);
  await p3.close();
  const p4 = await open(ctx, 'lần 4 (sau khi người chơi tự đổi lựa chọn)');
  const F4 = await facts(p4);
  const M4 = await readState(p4);
  const dPlayer = diffPathsPos(S3, M4).d;
  const W4 = await measure(p4, 'lần 4 (sau khi người chơi tự đổi lựa chọn)');
  const msgs4 = lightMessages(await facts(p4));
  rep.note(`lần 4: lựa chọn đã lưu lúc mở=${F4.start?.quality} · trạng thái khác bản lưu ở: ${JSON.stringify(dPlayer)}`);
  const stillLight4 = lightWork(W4, W1, noise);
  rep.check(F4.start?.quality === NEW_Q && sameWorkConfig(W4, RN.w) && stillLight4.length === 0, `khi người chơi đã đổi lựa chọn sang «${name(NEW_Q)}» thì game chạy đúng cấu hình «${name(NEW_Q)}» (${cfgOnly(W4)}; không còn thấp hơn «${name(SEED_Q)}» thường ở số đo nào)`, `sau khi người chơi chọn ${NEW_Q}, game chạy ${fmtWork(W4)} — cấu hình đúng «${name(NEW_Q)}»: ${cfgOnly(RN.w)}${stillLight4.length ? `; vẫn thấp hơn «${name(SEED_Q)}» thường ở: ${stillLight4.join('; ')}` : ''}`);
  rep.check(msgs4.length === 0, 'sau khi người chơi tự đổi thì không có lời nhắn «đồ hoạ nhẹ» nào', `vẫn có lời nhắn: ${quote(msgs4)}`);

  // 6) đóng bình thường rồi mở lại nữa
  await p4.evaluate(() => window.__hq.api.save());
  const S4 = await readSave(p4);
  await p4.close();
  const p5 = await open(ctx, 'lần 5 (đóng bình thường rồi mở lại, sau khi đã đổi)');
  const F5 = await facts(p5);
  const M5 = await readState(p5);
  const dPlayer2 = diffPathsPos(S4, M5).d;
  const W5 = await measure(p5, 'lần 5 (đóng bình thường rồi mở lại, sau khi đã đổi)');
  const msgs5 = lightMessages(await facts(p5));
  rep.note(`lần 5: lựa chọn đã lưu lúc mở=${F5.start?.quality}`);
  const stillLight5 = lightWork(W5, W1, noise);
  rep.check(F5.start?.quality === NEW_Q && sameWorkConfig(W5, RN.w) && stillLight5.length === 0, `lần mở thường sau đó vẫn chạy đúng mức người chơi đã chọn (${cfgOnly(W5)}) — không quay lại mức nhẹ`, `lần mở thường sau đó chạy ${fmtWork(W5)} thay vì cấu hình «${name(NEW_Q)}» ${cfgOnly(RN.w)} — game tự quay lại mức nhẹ dù người chơi đã đổi`);
  rep.check(msgs5.length === 0, 'lần mở thường sau đó không có lời nhắn «đồ hoạ nhẹ» nào', `vẫn có lời nhắn: ${quote(msgs5)}`);
  rep.check(dPlayer.every((p) => dClean.includes(p)) && dPlayer2.every((p) => dClean.includes(p)), 'bản lưu không hỏng sau cả chu kỳ sập → mở lại → đổi lựa chọn → mở lại', `trạng thái lệch bản lưu thêm ở: lần 4 ${JSON.stringify(dPlayer.filter((p) => !dClean.includes(p)))} · lần 5 ${JSON.stringify(dPlayer2.filter((p) => !dClean.includes(p)))}`);
  rep.check(errors.length === 0, 'không có lỗi JavaScript chưa bắt trong mọi lần mở', errors.slice(0, 3).join(' | '));
  void M2; void M3; void M4; void M5;
}, { limitMs: 470000 });
