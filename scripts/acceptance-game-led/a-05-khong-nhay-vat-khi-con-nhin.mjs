// ============================================================================
//  16/12/2026 — BỊT 2 KHE CÒN MỞ của lượt soát vòng 2 (A-soat-lai-vòng-2.md): cập nhật mô tả LUẬT 4 dưới đây
//  theo vá trong _a-lib.mjs — DS_G 2 → 1 (khe M34: vật chỉ vẽ đúng một khung rồi bị gỡ thoát luật 4) và
//  swapGap (gỡ rồi có vật KHÁC hình học / vật liệu tới đúng chỗ cũ) đưa vào số đo KHÔNG ĐẠT (khe M33a:
//  đột biến dựng lại bằng geometry.clone() + material.clone() thoát phép đo). Chứng minh bằng đột biến
//  M34 (p2, 1 slot) và M33a (p24, 4 slot) — phụ lục B của A-soat-lai-vòng-2.md; mã gốc đúng không rớt oan
//  (số đo báo nhầm trên mã gốc = 0 ở 4 cửa sổ dò + mọi lần chạy nền của lượt soát vòng 2). Không nới tiêu chí nào.
// ============================================================================
//  a-05 — KHÔNG NHÁY (SÂN SƠN MÔN): vật đang trong tầm nhìn không tự biến mất / không chớp, và khi quay lại
//         nhìn một hướng đã bỏ ≥ 40 s thì vật hiện ra ngay ở khung hình đầu, không thiếu trong lúc chờ nạp.
//         (Cùng một phép đo ở TIÊN PHỦ 290 là script riêng: a-16 — mỗi script một nơi để còn thời gian dự phòng
//         khi máy bận; gộp hai nơi thì một script chạy tới 400–440 s, sát trần 8 phút.)
//
//  Cách đo (giả lập iPhone 13 Pro, bản dev của chính cây đang kiểm) — xem TỪNG KHUNG HÌNH THẬT (thư viện flickerWatch).
//  Hai kênh bắt «vật biến mất»:
//   (1) KÊNH TẬP VẬT ĐƯỢC VẼ MỖI KHUNG — không phụ thuộc cỡ điểm ảnh (thêm ở lượt soát 4): bọc renderer.renderBufferDirect /
//       renderer.render của engine (three.js r170: mọi lệnh vẽ một vật của cảnh bằng camera thế giới đều qua đây — vật bị
//       giấu, bị loại khỏi khung nhìn, đổi lớp, vật liệu ẩn thì KHÔNG qua; lượt đổ bóng không tính), ghi đúng những vật engine
//       vẽ ở TỪNG khung của game (≈ 1.600 vật mỗi khung ở góc này: ≈ 1.530 đứng yên, 64–74 đang di chuyển; 317 ở góc trước sân
//       phủ 290 — cả 317 đứng yên). Khi góc nhìn đứng yên, KHÔNG vật nào được phép
//         (a) LUẬT 1 «BIẾN MẤT»: đã vẽ liên tiếp ≥ 30 khung với tư thế không đổi (24 số: ma trận thế giới, khung bao,
//             drawRange / số vật con — bằng nhau chính xác) rồi biến mất khỏi tập vẽ — chớp đúng một khung, bị gỡ rồi dựng
//             lại ở khung SAU thành vật mới, hay mất hẳn; KHÔNG tính khi ở đúng khung ấy đã có vật MỚI nằm đúng chỗ nó
//             (engine đổi vật — mã cũ nâng bộ «lib_lantern:vis» lên «…:hi» trong cùng một nhịp, assets.js; không trừ phép
//             này thì chính mã cũ đỏ 3 lần ở Sơn Môn), đếm riêng;
//         (b) LUẬT 2 «VẼ – BỎ – VẼ LẠI»: vẽ – bỏ ≥ 1 khung – vẽ lại đúng tư thế cũ;
//         (c) LUẬT 3 «VẬT ĐANG DI CHUYỂN»: vật đang nhích mỗi khung, ở giữa khung nhìn, bị bỏ ĐÚNG MỘT khung rồi vẽ lại
//             tiếp tục đúng chuyển động (nhích ≤ 5 × nhích mỗi khung của chính nó).
//         (d) LUẬT 4 «GỠ RỒI DỰNG LẠI» (vòng 2 sửa tiêu chuẩn, 14/12; siết vòng 3, 16/12 — 2 khe của lượt soát vòng 2): vật ĐỨNG YÊN đã vẽ ≥ 1 khung
//             (chưa đủ 30; trước đây ≥ 2 — khe M34) bị gỡ khỏi tập
//             vẽ, rồi trong ≤ 30 khung sau có vật MỚI (chưa từng được vẽ) CÙNG hoặc KHÁC hình học + vật liệu (trước đây chỉ xét CÙNG — khe M33a) tới đúng chỗ cũ (ma trận thế giới
//             bằng nhau, hoặc khung bao cùng chỗ), góc nhìn đứng yên suốt — luật 1 bỏ qua vật chưa đủ 30 khung, luật 2 chỉ xét cùng
//             id nên trước khi có luật 4 «gỡ rồi dựng lại theo chu kỳ < 30 khung» lọt hoàn toàn (người soát vòng 1 §5).
//       KHÔNG TÍNH (số in ở dòng kết): vật đứng yên mới vẽ 1–29 khung mà gỡ rồi MẤT HẲN (quá 30 khung không có gì tới chỗ) —
//       không phân biệt được với «hiệu ứng một nháy / cảnh đang nạp»; vật đang di chuyển mà tắt ≥ 2 khung (mã cũ có: 22 lần «tắt 2–1166 khung rồi bật lại tiếp tục đi»
//       trong ba lần dò 45 s ở Sơn Môn — vật bị che / ra khỏi vùng hiển thị có chủ ý) hay mất hẳn hay bị gỡ rồi dựng lại thành vật mới.
//       Lần vẽ RIÊNG để đọc số đo (renderer.frameStats, mỗi 5 khung) không được gộp vào tập vẽ (gộp thì vật bị
//       giấu đúng khung trùng lần đọc vẫn hiện trong tập — kênh bỏ sót).
//       Kiểm tự bảo vệ: bọc đủ 3 móc của engine, đọc được ≥ số khung tối thiểu, góc nhìn đứng yên ở ≥ 90 % khung — không
//       thì báo «không đo được».
//   (2) Kênh so ảnh:
//    · Ngữ cảnh WebGL của trang được ép giữ lại khung đã vẽ (preserveDrawingBuffer — không ép thì canvas bị xoá
//      sau khi khung đã trình diễn, đọc ra toàn điểm trong suốt). Mỗi khung: thu khung trên màn hình về
//      211×77 điểm rồi so với ảnh MẪU (trung vị ~2 s). Khung bị coi là «vật biến mất / nháy» khi
//        - ≥ 2 % màn hình đổi khác (> 40/255), hoặc
//        - MỘT khối 8×8 điểm của ảnh thu (≈ 32×32 điểm ảnh của màn hình 844×307) có ≥ 60 % điểm đổi khác, hoặc
//        - MỘT khối 4×4 điểm của ảnh thu (≈ 16×16 điểm ảnh của màn hình) có ≥ 60 % điểm thoả CẢ BA: lệch mẫu > 40/255,
//          lệch KHUNG LIỀN TRƯỚC cũng > 40/255 (vật vừa mất / vừa hiện — đổi đột ngột), và không nằm trong bản đồ điểm
//          đang nhích (điểm nào trong gói mẫu ~2 s đã đổi > 12/255 — lá lay, nước chảy, người đi — cùng 2 điểm ảnh quanh)
//      (hai phép khối bắt vật ĐẶC nháy đúng MỘT khung: cỡ 40 điểm ảnh trở lên, hoặc cỡ 20 điểm ảnh trở lên khi đặc.
//      Tán lá lay theo gió trôi CHẬM so với mẫu nên không thoả điều «đổi đột ngột» — chỉ so với mẫu thì ở tiên phủ 290
//      mã cũ bị báo nhầm 30…578 khung ở mép tán cây. Khung ĐẦU sau khi bật máy xem không có khung liền trước nên không
//      xét khối nhỏ. SÀN PHÁT HIỆN — dò 13/12 trên mã cũ ở Sơn Môn với đúng cấu hình này: giấu lần lượt vật đang trong
//      tầm nhìn (bán kính chiếu 20–45 điểm ảnh) đúng một khung thì 113 lần giấu bắt được 18 (1 bằng khối 32×32, 17 bằng
//      khối 16×16); ~85 % số lần giấu không bắt được vì là vật mảnh / thưa — cột, cành, đồ nhỏ, dấu chân thật dưới
//      ~1.000 điểm ảnh canvas; vật nháy nằm trong vùng đang nhích cũng không bắt được bằng khối nhỏ. Không giấu gì
//      thì 0/2310 khung báo nhầm. ĐỘT BIẾN «cứ 20 khung giấu một vật đang trong tầm nhìn đúng một khung»: rớt ở Sơn Môn
//      pha A (5 khung: 2 bằng khối 32×32, 3 bằng khối 16×16) và pha B (2 khung).)
//      và khung bị coi là «vẽ thiếu lượng vật» khi số đo của chính game cho một khung vẽ trọn (renderer.frameStats,
//      đọc không kèm lượt đổ bóng — mỗi 5 khung đọc một lần để không làm chậm game) thấp hơn mức bình thường quá
//      NGƯỠNG THEO SÀN NHIỄU của chính lần đo: max(2 %, 8 × độ nhiễu của NỬA TRÊN dải của chính các số đo đã đọc — không lấy cả dải,
//      vì chính việc «vẽ thiếu theo lô» làm một phần các lần đọc tụt xuống và tự đẩy ngưỡng lên: 14/12 00:00 (cuối đợt 13/12 23:57–00:00), đột biến «cứ 300 khung
//      thì vẽ thiếu 15 % số vật instanced trong 30 khung» lọt với ngưỡng 26 %). Dò 13/12 trên mã cũ:
//      tam giác mỗi khung dao động ≤ 0,01 %, lệnh vẽ ≤ 0,3 %, một lần tuột 0,14 % đúng lúc đổi góc → ngưỡng 2 % cao
//      gấp 7–200 lần nhiễu (ngưỡng cũ 15 %).
//    · Từ lượt 6 (14/12) thêm cùng ngưỡng ấy cho lượng vẽ (lệnh vẽ một vật, tam giác) của MỌI khung, tính từ chính các lệnh vẽ
//      của tập vật — xem «LƯỢT 6» ở cuối phần này.
//    · KIỂM TỰ BẢO VỆ (phép đo vô nghĩa thì rớt, không xanh oan): ảnh mẫu phải có > 50 % điểm không trong suốt
//      và ≥ 32 màu khác nhau; đổi sang góc nhìn khác thì ảnh thu phải khác ≥ 20 % điểm.
//    · Máy xem được bật TRƯỚC khi đổi góc nhìn, khung cũ còn trên canvas bị đánh dấu bỏ → khung ĐẦU TIÊN sau khi
//      quay lại cũng được xem (phép đo chỉ hợp lệ khi khung đầu tới trong 1 s).
//  Camera ĐỨNG YÊN (móc setDebugCam), giờ trong ngày ghim 12 h, ở những góc chỉ nhìn thế giới tĩnh — nhìn từ cao
//  xuống sân Sơn Môn — không có nhân vật đi ngang sát ống kính.
//  Lựa chọn đồ hoạ đã lưu = «vừa» (mức máy này tự chọn): có lựa chọn đã lưu thì game không tự hạ bậc theo tải giữa
//  chừng (tắt bloom / đổi độ phân giải giữa lúc xem sẽ bị tính nhầm là vật biến mất).
//  Hai pha:
//    A. nhìn cố định 45 s (vượt qua mốc nhả rác 30 s của game);
//    B. nhìn hướng X lấy mẫu → quay sang hướng ngược lại (hướng X không được vẽ) 40 s → quay lại hướng X,
//       xem 6 s đầu, KỂ CẢ KHUNG ĐẦU TIÊN.
//  Mã CHƯA sửa 13/12 (18:09, 201 s, chạy song song một phép đo khác): 0 khung nháy, 0 khung vẽ thiếu ở cả hai pha → XANH
//  (11 đạt / 0 không đạt) — pha A 915 khung (~44 ms mỗi khung), pha B 144 khung (~38 ms mỗi khung), 4.740.959 tam giác và
//  1633 lệnh vẽ mỗi khung. Dưới tải CPU của việc khác (17:18, 28/32 nhân bị chiếm) thành thị còn hiện dần khi bắt đầu xem
//  (4,39 → 4,86 triệu tam giác) nên 446/452 khung bị gắn cờ ở chính mã cũ — từ đó thêm hai phép KIỂM TỰ BẢO VỆ: trong lúc xem
//  lượng vẽ của nửa sau giai đoạn không vượt mức lấy mẫu quá 2 % («cảnh còn nạp dần»), và mỗi khung hình trung bình ≤ 80 ms
//  («máy quá bận») — vi phạm thì báo PHÉP XEM VÔ HIỆU (chạy lại lúc máy rảnh), không kết luận «nháy».
//  ĐỘT BIẾN trên bản sao mã gốc (số của đợt 14/12 00:25–00:42 với thư viện nộp của lượt 5; số của lượt 6 và vòng cuối trên mã
//  cũ ghi ở Spec):
//    · «khi máy xem của bộ kiểm đang bật, cứ 20 khung giấu đúng MỘT khung một vật đang trong khung nhìn — bất kể cỡ trên màn
//      hình» (m20) → ĐỎ 13 đạt / 2 không đạt, 209 s: kênh tập vật pha A 41 lần (33 vật đứng yên đã vẽ liên tục rồi biến mất khỏi
//      tập vẽ, 3 chớp đúng một khung, 5 vật đang di chuyển bị bỏ đúng một khung), pha B 4 lần bỏ vẽ; phép so ảnh 0 khung — đúng
//      là lỗ của bản chỉ có phép so ảnh ở góc phủ 290 (xem a-16).
//    · «khi máy xem bật, cứ 20 khung giấu đúng một khung một vật ĐANG DI CHUYỂN trong khung nhìn» (m23 — nhắm đúng chỗ
//      luật 1, 2 không thấy) → ĐỎ 13 đạt / 2 không đạt, 210 s: luật 3 pha A 25 lần, pha B 1 lần; pha B thêm 1 lần xếp vào luật 1
//      («saga_waypoint_beacon» đã vẽ 62 khung đứng yên, nhích đúng khung bị giấu nên lúc vẽ lại đã là tư thế khác — đột biến
//      này chỉ giấu vật có ma trận thế giới đổi ở đúng khung bị giấu).
//    · «cứ 20 khung giấu một vật đang trong tầm nhìn đúng một khung» (m2) → ĐỎ 11 đạt / 4 không đạt, 203 s: phép so ảnh 6/815 và
//      1/109 khung; kênh tập vật pha A 38 lần, pha B 5 lần.
//    · «cứ 30 khung không vẽ vật gì của cảnh đúng một khung» (m15) → ĐỎ 13 đạt / 2 không đạt, 208 s: phép so ảnh 30/922 và 4/110
//      khung (lớn nhất 100 % màn hình); kênh tập vật pha A 0 lần, pha B 0 lần. Dòng «vẽ thiếu» KHÔNG thấy m2 / m15 là đúng thiết kế: số đo của game
//      (renderer.frameStats) là một lần vẽ RIÊNG lúc đọc (1 lần / 5 khung) nên chỉ bắt «vẽ thiếu» ĐANG kéo dài.
//    · «sau 600 khung, cứ 300 khung thì vẽ thiếu 15 % số vật instanced trong 30 khung rồi trả lại» (m19) → ĐỎ 13 đạt / 2 không
//      đạt, 202 s, rớt ở đúng hai dòng «vẽ thiếu lượng vật»: pha A 18/171 lần đọc, pha B 4/18 (thấp nhất 4.586.629 so với 4.741.231
//      tam giác; ngưỡng 2,00 %). Lượt 18:47 rớt (6/108 lần đọc, ngưỡng 2 %); lượt 00:00 LỘT với sàn nhiễu cũ (độ dải p10–p90 của
//      CẢ dải — bị chính các lần đọc tụt xuống đẩy lên 26 %) → từ đó sàn nhiễu lấy trên NỬA TRÊN dải.
//    · «bỏ vĩnh viễn 15 % số vật instanced TRƯỚC khi máy xem bật» (m16, lượt 3) → XANH 11 / 0 là ĐÚNG: phép xem chỉ
//      kết luận vật biến mất / hiện ra TRONG lúc xem; thiếu vật tĩnh từ trước là việc của a-03 (so ảnh nền).
//    · «đổ cả khung thành đỏ tươi trước composer.render()» (m13, lượt 3) → XANH 11 / 0: KHÔNG thấy trong khung cuối vì
//      pass cuối của composer vẽ đè cả màn hình — đột biến vô hiệu, không phải lỗ của phép xem.
//  MÃ CŨ với kênh tập vật (dò 13/12 23:18–23:46, bảy lần × 45 s nhìn cố định ở góc này, năm lần với đúng luật cuối): 0 lần
//  vật bị bỏ vẽ ở những lần dùng luật cuối (các lần trước đó lộ hai chỗ phải thu hẹp: cho «tư thế không đổi» chịu nhiễu số
//  học thì «lib_lantern:vis» bị báo oan; cho vật đang di chuyển bị bỏ ≤ 5 khung thì mã cũ bị báo oan tới 20 lần). Chạy MỘT
//  MÌNH: chạy chung hai làn trở lên thì thành thị còn hiện dần khi bắt đầu xem → phép đo báo vô hiệu (chạy lại lúc máy
//  rảnh), không kết luận về mã.
//  LƯỢT 6 (14/12) — LƯỢNG VẼ TỪNG KHUNG THEO TẬP VẬT (người soát: kênh «vẽ thiếu» chỉ đọc số đo của game mỗi 5 khung nên «vẽ
//  thiếu» có chu kỳ nằm trọn giữa hai lần đọc không lần nào bị lấy mẫu): mỗi lệnh vẽ của tập vật ghi thêm số tam giác lệnh đó
//  đặt ra (đếm như engine.stat của engine) → MỌI khung của game có số đo lệnh vẽ / tam giác, không phải vẽ thêm lần nào (khớp
//  số đo của game trừ 14 tam giác hậu kỳ: 4.739.114 so với 4.739.128). Số đo của game (frameStats, mỗi 5 khung) vẫn giữ làm
//  kênh độc lập. Kênh tập vật thêm kiểm tự bảo vệ: phải thấy ≥ 20 vật được vẽ mỗi khung (engine vẽ cảnh bằng đường khác thì
//  báo «không đo được», không xanh oan).
//  Đo lần đầu 14/12 06:33–06:46 (máy rảnh, một mình; thư viện lúc đó đã có lượng vẽ từng khung, CHƯA có luật «vật 0 bản sao /
//  drawRange rỗng không nằm trong tập vẽ» — luật này thêm ngay sau đó, xem a-16): mã cũ 06:33, 203 s → XANH 15 / 0 (pha A 793
//  khung, 1.599 vật mỗi khung; lượng vẽ từng khung đọc đủ 793/793, 0 khung thiếu); m20 «chỉ khi máy xem bật, cứ 20 khung giấu đúng
//  một khung một vật trong khung nhìn, bất kể cỡ» → ĐỎ 13 / 2 (209 s): kênh tập vật pha A 46 lần (32 vật đứng yên vẽ liên tục
//  rồi biến mất khỏi tập vẽ, 4 chớp đúng một khung, 10 vật đang di chuyển bị bỏ đúng một khung), pha B 7 lần; phép so ảnh 0 khung
//  (toàn vật mảnh). m27 «chỉ khi máy xem bật, vẽ thiếu 15 % số vật con của mọi InstancedMesh ở 3 khung trong mỗi 5 khung, né
//  đúng hai khung quanh mỗi lần đọc số đo của game» → với thư viện TRƯỚC lượt 6 XANH 15 / 0 (lọt: 205 lần đọc số đo của game
//  không lần nào thấy thiếu), với thư viện lượt 6 ĐỎ 13 / 2 (196 s): 625/1042 khung pha A và 78/129 khung pha B vẽ thiếu (thấp
//  nhất 4.584.360 so với 4.739.050 tam giác) — còn kênh số đo của game vẫn 0 lần đọc thấy thiếu.
//  VÒNG 2 SỬA TIÊU CHUẨN (14/12) — lỗ «gỡ rồi dựng lại theo chu kỳ < 30 khung» (người soát vòng 1 §5): đột biến M32-p24 «4 vật đứng
//  yên có dấu chân ≥ 4 điểm ảnh thu nhỏ mà phép so ảnh không gắn cờ; cứ 24 khung một vật bị gỡ khỏi cảnh, khung sau dựng Mesh MỚI
//  cùng geometry + material + tư thế; các slot lệch pha 6 khung» (mã: phụ lục B báo cáo A-soat-lai-vong-1.md):
//    · thư viện TRƯỚC vòng 2 → XANH 15 đạt / 0 không đạt, 195 s (người soát vòng 1: 107 lần gỡ–dựng lại ở 643 khung pha A, kênh
//      tập vật 0 lần, phép so ảnh 0 khung) — SAI VẪN QUA;
//    · thư viện vòng 2 (luật 4) → ĐỎ 14 đạt / 1 không đạt,
//      202 s: sink ghi 198 lần gỡ–dựng lại (mỗi vật 49–50 lần, dấu chân 1–16 điểm ảnh thu nhỏ — vật nhỏ mà phép so ảnh không thấy), kênh tập vật 198 lần
//      (pha A: 198, đều «thiếu 1 khung»; các luật cũ 0 lần; phép so ảnh 0 khung) — rớt ở đúng dòng kênh tập vật.
//    · ĐỘT BIẾN M20H «chỉ khi máy xem bật, cứ 20 khung giấu đúng một khung một vật đang được vẽ, luân phiên qua mọi vật» (tự viết
//      vòng 2), thư viện vòng 2 → ĐỎ 11 đạt / 4 không đạt, 194 s: pha A 75 lần giấu (dấu chân 1–1.920 điểm ảnh thu nhỏ), kênh tập
//      vật bắt 74 (72 biến mất + 1 chớp + 1 vật đang di chuyển); 1 lần không đếm: một vật không tên (16 tam giác, dấu chân 12
//      điểm) mà kênh không tăng — KHÔNG phải «mất hẳn» (số lost tăng trước đó, ở khung 31–60); nghi là ngoại lệ «vật đang nhích /
//      không nằm hẳn trong khung nhìn» của luật 2–3, chưa xác định chắc; pha B bắt 9/9 nhịp giấu.
//  Số của lần chạy cuối cùng trên đúng file nộp (thư viện đã có đủ luật trên) ghi ở Spec.
//  Ảnh bằng chứng khi rớt: os.tmpdir()/hq-game-led-a-evidence/a-05/<lần chạy>/.
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-05-khong-nhay-vat-khi-con-nhin.mjs
// ============================================================================
import { runCheck, newIphonePage, enterWorld, sleep, playerWorld, PRESERVE_SRC, QUALITY_MID, FLICKER_MON_SRC, flickerWatch } from './_a-lib.mjs';

await runCheck('a-05 — không nháy ở sân Sơn Môn: vật đang trong tầm nhìn không biến mất, quay lại nhìn thì vật có ngay', async ({ rep, R }) => {
  const srv = await R.devServer();
  const { page, net } = await newIphonePage(R, { initScripts: [PRESERVE_SRC, FLICKER_MON_SRC], storage: QUALITY_MID });
  await enterWorld(page, srv.base);
  const base = await playerWorld(page);
  if (!rep.check(await page.evaluate(() => typeof window.__hqAccMon?.sync === 'function' && (window.__hqAccPreserved || 0) > 0), 'máy xem từng khung hình cài được, và ngữ cảnh WebGL của game giữ lại khung đã vẽ (preserveDrawingBuffer)', 'móc đếm lệnh vẽ không cài được hoặc ngữ cảnh WebGL không giữ khung (preserveDrawingBuffer) — đọc khung sẽ ra trống, không đo được')) return;
  await sleep(8000);
  // góc nhìn: chỉ thế giới tĩnh, không nhân vật đi ngang sát ống kính — nhìn từ cao xuống sân Sơn Môn (X) và nhìn ra xa (Y)
  const X = { pos: [base[0] + 70, 80, base[1] + 90], look: [base[0] - 20, 0, base[1] - 50] }, Y = { pos: [base[0] - 150, 40, base[1] + 150], look: [base[0] - 600, 0, base[1] + 500] };
  await flickerWatch(rep, page, 'a-05', 'Sơn Môn', X, Y);
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong lúc đo', net.pageErrors.slice(0, 3).join(' | '));
}, { limitMs: 470000 });
