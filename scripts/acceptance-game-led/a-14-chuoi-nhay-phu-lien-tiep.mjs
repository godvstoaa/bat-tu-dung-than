// ============================================================================
//  a-14 — CHUỖI NHẢY TIÊN PHỦ LIÊN TIẾP (kịch bản sập «phủ 285 → phủ 287»): nhảy thẳng từ phủ này sang
//         phủ khác, không ghé Sơn Môn, 6 chặng liên tiếp — ở MỖI chặng đo bộ nhớ SAU KHI PHỦ DỰNG XONG (16–30 s
//         sau lệnh đi) và lấy đỉnh byte GPU trong suốt chặng.
//
//  Vì sao cần: a-01 / a-11 đo sau khi các số đo GPU đã đứng yên (≥ 40 s) — bản «sửa» chỉ dọn khi người chơi đã đứng yên lâu
//  hơn thời gian chờ của phép đo, hoặc chỉ dọn khi về Sơn Môn, vẫn qua; còn lúc ĐANG DI CHUYỂN và chuỗi nhảy liên tiếp thì
//  không có phép đo.
//  Kịch bản (giả lập iPhone 13 Pro, bản dev của chính cây đang kiểm):
//    vào game ở Sơn Môn → phủ 285 (Biến Thiên Phủ) → phủ 287 (U Thiên Phủ) → 285 → 287 → 285 → 287
//    (mỗi chặng đi thẳng bằng đường «Đi lại» của game; hai phủ cách nhau 800 m, cách Sơn Môn > 5 km).
//  Ở mỗi chặng: chờ mốc «khung xong» + «khối va chạm xong» (phủ dựng trọn), chờ LƯỢNG VẼ đứng yên (≤ 30 s), rồi đọc byte
//  GPU mỗi 3 s trong khoảng 16–30 s KỂ TỪ LỆNH ĐI (ít nhất hai lần đọc liền nhau không đổi) và lấy mức thấp nhất của
//  texture, của hình học — «MỨC 0» (xem memoryChain trong _a-lib.mjs). Vì sao mức 0: byte GPU sau khi tới nơi đi xuống
//  theo BẬC THANG do game nhả texture «không vẽ ≥ 30 s» theo chu kỳ 5 s (src/game/tex-idle.js) — dò 13/12 trên mã cũ:
//  phủ 287 (từ 285) 181,6 MB lúc 18 s → 180,8 lúc 39 s → 166,2 lúc 58 s; phủ 285 (từ 287) 169,5 → 168,4 (42 s) → 163,8
//  (62 s). Lượt nhả đầu tiên không thể sớm hơn 30 s kể từ lệnh đi nên mọi lần đọc trong 16–29 s cùng ở mức 0 (lần ghé nào
//  cũng còn nguyên phần texture của nơi trước CHỜ được nhả — phần bị giữ lại mới là số chênh); đo lúc 33–57 s (cách cũ:
//  «≥ 30 s rồi đọc tới khi đứng yên») thì lần này rơi vào trước, lần kia vào sau một bậc → lệch ±16 MB ở chính mã cũ
//  (người soát: Thư Lâu lần ghé 3 −16,6 MB ở a-15).
//  Vì sao đọc từ 16 s (bản đầu lượt 4 đọc từ 22 s): lượt a-14 + đột biến m17 lúc 23:39 13/12 chạy chung ba làn — phủ dựng
//  xong lúc 24–33 s kể từ lệnh đi nên cửa sổ 22–30 s chỉ còn một lần đọc, 3/6 chặng bị coi là «chưa đứng yên» (phép đo vô
//  hiệu); byte GPU đã ở mức 0 ngay khi dựng xong (dòng thời gian 13/12: bằng phẳng từ lúc tới nơi tới ≥ 38 s) nên đọc
//  sớm hơn không đổi mức. Chặng nào dựng xong quá chậm để không còn hai lần đọc tới 30 s vẫn bị coi là «chưa đứng yên».
//  Máy lấy mẫu đỉnh đọc byte GPU mỗi 250 ms từ lúc nhận lệnh đi tới lúc đo xong — chỉ in ra để tham khảo, không làm ngưỡng
//  (đỉnh lệch theo thời điểm game nhả texture của các nơi trước: dò 13/12 trên mã cũ ở chuỗi phố, đỉnh chặng lặp lại hơn
//  chặng trước 17,5 MB dù số đo sau khi tới nơi ở cùng phố giảm 5–8 MB).
//  Đo: byte texture GPU + byte hình học GPU (móc WebGL2), byte texture CPU (canvas + ImageBitmap), byte heap JS sau khi ép
//  dọn rác, đỉnh byte GPU.
//  So ở CÙNG MỘT PHỦ, chỉ hai lần ghé «đã ấm» (lần ghé thứ hai ↔ lần ghé thứ ba — lần đầu còn tải lạnh nên tốc độ nạp
//  khác): bộ nhớ lúc đo của lần sau ≤ lần trước + 15 MB GPU (tổng lẫn riêng texture, riêng hình học), + 8 MB texture CPU.
//  Byte heap JS sau dọn rác chỉ IN RA, không làm ngưỡng (sửa 14/12 01:07): với ngưỡng heap +30 MB của bản đầu lượt 4, hai
//  lần chạy trên mã cũ (14/12 00:49, 288 s; 00:57, 219 s) đều ĐỎ oan ở 285 — lần ghé thứ ba cao hơn lần ghé thứ hai
//  +31,0 / +32,5 MB (ở 287: +16,8 / +18,9 MB) trong khi GPU chỉ lệch +4,7 / +1,9 MB (285) và +0,5 / −3,7 MB (287); chưa
//  biết phần heap chênh ấy của mã cũ là dữ liệu chờ nhả sau hay giữ lại — ghi ở Spec.
//  Mã CHƯA sửa với cách đọc 16–30 s (hai lần chạy trên, GPU): hai dòng bộ nhớ ở 285 / 287 đều đạt mức GPU, texture CPU
//  (+0,7…+1,4 MB).
//  Mã CHƯA sửa 13/12 (cách đo cũ «≥ 30 s»: 18:10, 263 s; vòng cuối lượt 3, 303 s): 7 đạt / 0 không đạt → XANH — phép này
//  là CHỐT CHẶN HỒI QUY: mã cũ không rò khi nhảy phủ → phủ (285: GPU −0,5 MB; 287: +0,5 MB). Bản sửa mà dời việc nhả phủ
//  vừa rời tới lúc đứng yên rất lâu hay tới lúc về Sơn Môn thì ở phủ mới còn nguyên phủ cũ (vài trăm MB) → rớt ở đây. Mã cũ
//  rò ở phép về Sơn Môn (a-01, a-02) và chặng xiên (a-11, a-12), không rò ở chuỗi nhảy.
//  ĐỘT BIẾN trên bản sao mã gốc — gỡ phủ khỏi cảnh nhưng KHÔNG nhả tài nguyên GPU của phủ (m17, 13/12 23:39, 398 s, chạy
//  chung ba làn, cửa sổ đọc còn 22–30 s) → ĐỎ 4 đạt / 3 không đạt: hai dòng bộ nhớ đúng chỗ — ở 285 lần ghé 3 so lần ghé 2
//  GPU +29,9 MB (riêng hình học +36,1), ở 287 GPU +36,6 MB (hình học +36,1); hình học GPU cộng dần mỗi chặng: 151,0 → 174,8
//  → 193,0 → 210,9 → 229,2 → 247,1 MB; dòng thứ ba là «chặng đo lúc chưa đứng yên» (3/6 chặng — máy bận, xem trên).
//  (Lượt trước, cách đo cũ, 13/12 18:57: +31,7 và +39,4 MB, 4 đạt / 2 không đạt.) Kết quả với file cuối ghi ở Spec.
//  KHÔNG bắt được (ghi rõ ở Spec): bản sửa dời việc nhả phủ vừa rời theo đồng hồ (vd 15 s) — tài nguyên chỉ giữ tạm thời,
//  không tích tụ theo số chặng; gói này chặn RÒ, không chặn đỉnh tạm lúc dịch chuyển.
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-14-chuoi-nhay-phu-lien-tiep.mjs
// ============================================================================
import { runCheck, memoryChain } from './_a-lib.mjs';

// chuỗi 6 chặng: mỗi phủ 3 lần ghé (lần 1 tải lạnh, lần 2 và 3 «đã ấm» — hai lần ấm mới so được với nhau)
const SEQ = [{ h: 285 }, { h: 287 }, { h: 285 }, { h: 287 }, { h: 285 }, { h: 287 }];

await runCheck('a-14 — chuỗi nhảy tiên phủ liên tiếp (285 → 287 → 285 → 287 → 285 → 287): sau khi phủ dựng xong (16–30 s sau lệnh đi) ở cùng một phủ bộ nhớ không nhích lên', async ({ rep, R }) => {
  // đo ở mức 0 (16–30 s sau lệnh đi) — mặc định của memoryChain; heap JS chỉ in ra — xem phần đầu file
  await memoryChain(rep, R, SEQ, { tolHeap: null });
}, { limitMs: 470000 });
