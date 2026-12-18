// ============================================================================
//  a-15 — CHUỖI NHẢY PHỐ LIÊN TIẾP (không ghé Sơn Môn): đi thẳng từ phố này sang phố khác 6 chặng liên tiếp —
//         ở MỖI chặng ấm đo bộ nhớ SAU KHI TỚI NƠI (52–58 s sau lệnh đi, sau các đợt game tự nhả texture) và lấy đỉnh
//         byte GPU trong suốt chặng.
//
//  Vì sao cần: a-02 / a-12 đo sau khi các số đo GPU đã đứng yên (≥ 30–40 s) — bản «sửa» chỉ dọn khi người chơi đã đứng yên
//  lâu hơn thời gian chờ của phép đo, hoặc chỉ dọn khi về Sơn Môn, vẫn qua; chuỗi nhảy phố liên tiếp thì không có phép đo.
//  Kịch bản (giả lập iPhone 13 Pro, bản dev của chính cây đang kiểm):
//    vào game ở Sơn Môn → phố Anh Hoa Lý → Thư Lâu → Anh Hoa Lý → Thư Lâu → Anh Hoa Lý → Thư Lâu
//    (mỗi chặng đi thẳng bằng đường «Đi lại» của game; hai phố cách nhau ~2,1 km, cách Sơn Môn ≥ 1,3 km).
//  Ở mỗi chặng (trừ chặng tải lạnh đầu — chẳng để so nên không đọc): chờ tới nơi (đứng trong bán kính 60 m), chờ LƯỢNG VẼ
//  đứng yên (≤ 30 s), rồi đọc byte GPU mỗi 3 s trong khoảng 52–58 s KỂ TỪ LỆNH ĐI (ít nhất hai lần đọc liền nhau không đổi;
//  lấy mức thấp nhất của texture, của hình học) — xem memoryChain trong _a-lib.mjs. Vì sao đọc lúc ấy: byte GPU sau khi tới
//  nơi đi xuống theo BẬC THANG do game nhả texture «không vẽ ≥ 30 s» theo chu kỳ 5 s (src/game/tex-idle.js) — dò 13/12 trên
//  mã cũ: phố rơi nhẹ lúc 39–46 s, rơi 5–49 MB lúc 43–49 s, rồi phẳng, rơi nữa 5–6 MB lúc 71–77 s (Anh Hoa Lý từ Thư Lâu:
//  213,4 MB lúc 14 s → 164,2 lúc 43 s → 159,2 lúc 71 s; Thư Lâu từ Anh Hoa Lý: 208,8 → 208,5 lúc 46 s → 202,4 lúc 77 s).
//  52–58 s nằm SAU các đợt nhả của chính game (phần của phố trước đã được nhả — phần còn giữ lại mới là số rò) và TRƯỚC
//  đợt rơi 5–6 MB cuối.
//  Vì sao KHÔNG đọc ở «mức 0» 16–30 s như a-14 (bản đầu lượt 4): ở phố, số texture của nơi trước còn sống lúc 16–19 s tuỳ
//  theo những vật được vẽ trong ~11–16 giây cuối trước lệnh đi (người đi ngang, vật vừa hiện vừa mất) — hai lần chạy trên
//  mã cũ 14/12 00:51 và 00:57: ở Anh Hoa Lý 176 → 166 texture (−26,9 MB) rồi 161 → 179 texture (+37,4 MB), tức chính mã
//  cũ bị ĐỎ oan ở ngưỡng +15 MB một lần trong hai; ở Thư Lâu thì ổn (166–168 texture mọi lần ghé).
//  Cách đo cũ hơn («≥ 30 s rồi đọc tới khi hai lần đọc cách 3 s không đổi») cho lần đọc rơi vào 33–57 s, lúc này trước,
//  lúc kia sau một bậc → ở chính mã cũ người soát đo «Thư Lâu lần ghé 3 −16,6 MB», còn lần 13/12 19:18 (bản đọc ngay khi
//  tới nơi) báo «+40,8 MB» oan.
//  Chặng nào không còn hai lần đọc không đổi tới 58 s vẫn bị coi là «chưa đứng yên» (phép đo vô hiệu, chạy lại lúc máy rảnh).
//  Máy lấy mẫu đỉnh đọc byte GPU mỗi 250 ms từ lúc nhận lệnh đi tới lúc đo xong — chỉ in ra để tham khảo, không làm ngưỡng.
//  Đo: byte texture GPU + byte hình học GPU (móc WebGL2), byte texture CPU (canvas + ImageBitmap), byte heap JS sau khi ép
//  dọn rác (CHỈ IN RA), đỉnh byte GPU.
//  So ở CÙNG MỘT PHỐ, chỉ hai lần ghé «đã ấm» (lần ghé thứ hai ↔ lần ghé thứ ba — lần đầu còn tải lạnh nên tốc độ nạp
//  khác): bộ nhớ lúc đo của lần sau ≤ lần trước + 15 MB GPU (tổng lẫn riêng texture, riêng hình học), + 8 MB texture CPU.
//  Byte heap JS sau dọn rác chỉ in ra, không làm ngưỡng: đọc lúc 16–30 s (bản đầu lượt 4) thì ở chính mã cũ lần ghé thứ ba
//  cao hơn lần ghé thứ hai +40,8 MB (14/12 00:57), lúc khác +0,3 / +1,2 / +3,8 MB — chưa tách được nhiễu khỏi rò.
//  Mã CHƯA sửa 13/12 (cách đo cũ ≥ 30 s, vòng cuối lượt 3, 409 s): 7 đạt / 0 không đạt → XANH — phép này là CHỐT CHẶN HỒI
//  QUY: mã cũ không rò khi nhảy phố → phố (Anh Hoa Lý +2,1 MB; Thư Lâu +0,0 MB). Bản sửa mà dời việc dọn phố vừa rời tới
//  lúc đứng yên rất lâu hay tới lúc về Sơn Môn thì ở phố mới còn nguyên phố cũ (tích tụ mỗi chặng) → rớt ở đây.
//  KHÔNG bắt được (ghi rõ ở Spec): bản sửa dời việc dọn phố vừa rời theo đồng hồ ngắn (vd 15–45 s) — tài nguyên chỉ giữ tạm
//  thời, không tích tụ theo số chặng (phép này đọc sau các đợt nhả ấy); gói này chặn RÒ, không chặn đỉnh tạm lúc dịch
//  chuyển. Chưa có đột biến «phố vừa rời không được dỡ» để thử phép này.
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-15-chuoi-nhay-pho-lien-tiep.mjs
// ============================================================================
import { runCheck, memoryChain } from './_a-lib.mjs';

// toạ độ lấy từ danh sách trạm của game theo id; thiếu thì dùng số ghi sẵn (13/12)
const A = { name: 'Anh Hoa Lý', x: -1679, z: -81 }, B = { name: 'Thư Lâu', id: 'thuvien', x: 19, z: -1318.6 };
// chuỗi 6 chặng: mỗi phố 3 lần ghé (lần 1 tải lạnh, lần 2 và 3 «đã ấm» — hai lần ấm mới so được với nhau)
const SEQ = [A, B, A, B, A, B];
const WIN_MS = [52000, 58000];   // khoảng đọc byte GPU kể từ LỆNH ĐI ở mỗi chặng ấm — xem phần đầu file

await runCheck('a-15 — chuỗi nhảy phố liên tiếp (Anh Hoa Lý → Thư Lâu → Anh Hoa Lý → Thư Lâu → Anh Hoa Lý → Thư Lâu): sau khi tới nơi (52–58 s sau lệnh đi, sau các đợt game tự nhả texture) ở cùng một phố bộ nhớ không nhích lên', async ({ rep, R }) => {
  // đọc sau các đợt game tự nhả (52–58 s sau lệnh đi); chặng tải lạnh đầu không đọc; heap JS chỉ in ra — xem phần đầu file
  await memoryChain(rep, R, SEQ, { tolHeap: null, win: WIN_MS, skipCold: true });
}, { limitMs: 470000 });
