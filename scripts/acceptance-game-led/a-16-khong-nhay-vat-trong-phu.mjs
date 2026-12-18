// ============================================================================
//  16/12/2026 — BỊT 2 KHE CÒN MỞ của lượt soát vòng 2 (A-soat-lai-vòng-2.md): cập nhật mô tả LUẬT 4 dưới đây
//  theo vá trong _a-lib.mjs — DS_G 2 → 1 (khe M34: vật chỉ vẽ đúng một khung rồi bị gỡ thoát luật 4) và
//  swapGap (gỡ rồi có vật KHÁC hình học / vật liệu tới đúng chỗ cũ) đưa vào số đo KHÔNG ĐẠT (khe M33a:
//  đột biến dựng lại bằng geometry.clone() + material.clone() thoát phép đo). Chứng minh bằng đột biến
//  M34 (p2, 1 slot) và M33a (p24, 4 slot) — phụ lục B của A-soat-lai-vòng-2.md; mã gốc đúng không rớt oan
//  (số đo báo nhầm trên mã gốc = 0 ở 4 cửa sổ dò + mọi lần chạy nền của lượt soát vòng 2). Không nới tiêu chí nào.
// ============================================================================
//  a-16 — KHÔNG NHÁY (TRƯỚC SÂN TIÊN PHỦ 290): vật đang trong tầm nhìn không tự biến mất / không chớp, và khi
//         quay lại nhìn một hướng đã bỏ ≥ 40 s thì vật hiện ra ngay ở khung hình đầu, không thiếu trong lúc chờ nạp.
//         (Cùng một phép đo với a-05 — ở tiên phủ 290, nơi cảnh vừa dựng lại sau một chuyến đi. Mỗi script một nơi
//         để còn thời gian dự phòng khi máy bận; gộp hai nơi thì một script chạy tới 400–440 s, sát trần 8 phút.)
//
//  Kịch bản (giả lập iPhone 13 Pro, bản dev của chính cây đang kiểm): vào game ở Sơn Môn → đi tới trước sân tiên phủ
//  290 (cưỡi mây) → chờ mốc «khối va chạm xong» (phủ dựng trọn, ≤ 70 s) → đứng 6 s → xem khung (thư viện flickerWatch):
//    A. nhìn cố định 45 s trước sân phủ (vượt qua mốc nhả rác 30 s của game);
//    B. lấy mẫu ở góc trước sân → quay sang góc nhìn từ xa (góc trước sân không được vẽ) 40 s → quay lại, xem 6 s đầu,
//       KỂ CẢ KHUNG ĐẦU TIÊN.
//  Cách đo và ngưỡng giống hệt a-05 (xem phần đầu a-05). Hai kênh bắt «vật biến mất»:
//    (1) KÊNH TẬP VẬT ĐƯỢC VẼ MỖI KHUNG (không phụ thuộc cỡ điểm ảnh — lỗ của lượt soát 3 ở đúng góc này): bọc
//        renderer.renderBufferDirect / renderer.render của engine, ghi đúng những vật engine vẽ ở TỪNG khung của game
//        (engine gọi lệnh vẽ 317 vật mỗi khung ở góc trước sân phủ 290 — 285 vật thật sự được vẽ, cả 285 đứng yên; ≈ 1.500–1.600 ở
//        sân Sơn Môn). Khi góc nhìn đứng yên, KHÔNG
//        vật nào được phép (a) LUẬT 1: đã vẽ liên tiếp ≥ 30 khung với tư thế không đổi rồi biến mất khỏi tập vẽ — chớp đúng
//        một khung, bị gỡ rồi dựng lại ở khung sau thành vật mới (bất kể hình học / vật liệu), hay mất hẳn (trừ khi ngay khung ấy
//        engine đổi nó sang vật khác nằm đúng chỗ nó); (b) LUẬT 2: vẽ – bỏ ≥ 1 khung – vẽ lại đúng tư thế cũ; (c) LUẬT 3: vật đang
//        di chuyển ở giữa khung nhìn bị bỏ đúng một khung rồi vẽ lại tiếp tục chuyển động; (d) LUẬT 4 «GỠ RỒI DỰNG LẠI» (vòng 2 sửa
//        tiêu chuẩn, 14/12; siết vòng 3, 16/12 — 2 khe của lượt soát vòng 2): vật ĐỨNG YÊN đã vẽ ≥ 1 khung (chưa đủ 30; trước đây ≥ 2 —
//        khe M34) bị gỡ khỏi tập vẽ rồi trong ≤ 30 khung sau có vật MỚI (chưa từng được vẽ) CÙNG hoặc KHÁC hình học / vật liệu (trước
//        đây chỉ xét CÙNG — khe M33a) tới đúng chỗ cũ, góc nhìn đứng yên suốt. Vì sao cần: luật 1 bỏ qua vật chưa đủ 30
//        khung, luật 2 chỉ xét cùng id — nên «gỡ rồi dựng lại theo chu kỳ < 30 khung» lọt hoàn toàn (người soát vòng 1 §5).
//        KHÔNG TÍNH (số in ở dòng kết): vật đứng yên mới vẽ 1–29 khung mà gỡ rồi MẤT HẲN (quá 30 khung không có gì tới chỗ) —
//        trường hợp này không phân biệt được với «hiệu ứng một nháy / cảnh đang nạp» của game; vật đang di chuyển mà tắt ≥ 2 khung / mất hẳn
//        hay bị gỡ rồi dựng lại thành vật mới. Lần vẽ RIÊNG để đọc số đo (renderer.frameStats, mỗi 5 khung)
//        không được gộp vào tập vẽ: đột biến giấu một vật đúng một khung vào đúng những khung trùng lần đọc thì vật vẫn
//        được vẽ ở lần vẽ riêng ấy — gộp vào thì kênh bỏ sót (đo 13/12 22:12: pha A 0/133 lần; tách ra thì thấy hết).
//        Vì sao cần kênh này: ở góc trước sân phủ phần lớn vật rất nhỏ — người soát đếm 774 vật «trong khung nhìn», giấu
//        từng vật đúng một khung thì 657 vật đổi 0 điểm ảnh của ảnh thu, 58 vật đổi 1–3 điểm, 20 vật đổi 4–9 điểm → phép
//        so ảnh gắn cờ 0/20; đột biến «cứ 20 khung giấu đúng một khung một vật đang trong khung nhìn, chỉ khi máy xem của
//        bộ kiểm đang bật» (bản chỉ có phép so ảnh) → XANH 14/0 (người soát).
//    (2) Kênh so ảnh 211×77 (khung lệch mẫu ≥ 2 %, khối 32×32 / 16×16 điểm ảnh) và «vẽ thiếu lượng vật» theo ngưỡng
//        max(2 %, 8 × độ nhiễu của nửa trên dải của chính các số đo) — bắt vật nháy to / vẽ thiếu kéo dài.
//  ĐỘT BIẾN trên bản sao mã gốc (số của đợt 14/12 00:11–00:25 với thư viện nộp của lượt 5; số của lượt 6 và vòng cuối trên mã
//  cũ ghi ở Spec):
//    · m20 «chỉ khi máy xem bật, cứ 20 khung giấu đúng một khung một vật đang trong khung nhìn, bất kể cỡ» → ĐỎ
//      15 đạt / 3 không đạt, 262 s: kênh tập vật pha A 54 lần, pha B 3 lần bỏ vẽ; phép so ảnh 8/1797 khung (lớn nhất 21,65 %).
//    · m22 «chỉ khi máy xem bật, cứ 40 khung giấu MỘT vật trong khung nhìn 5 khung liền» → ĐỎ 14 đạt / 4 không đạt, 269 s: kênh tập vật
//      pha A 31 lần, pha B 5 lần; phép so ảnh 5/1848 khung (lớn nhất 5,56 %); «vẽ thiếu» 7/369 lần đọc (thấp nhất 1.150.438 /
//      1.254.526 tam giác).
//    · m23 «cứ 20 khung giấu đúng một khung một vật ĐANG DI CHUYỂN» → XANH 18 đạt / 0 không đạt, 266 s là ĐÚNG: ở góc này không có vật
//      đang di chuyển nào được vẽ (cả 317 vật đứng yên) nên đột biến không giấu trúng vật nào đang hiện; m2 «giấu vật có
//      bán kính chiếu 20–45 điểm ảnh» → XANH 18 / 0 (22:23) cũng vì ở góc này không có vật được vẽ nào trong khoảng cỡ ấy.
//  MÃ CŨ với kênh tập vật (dò 13/12 22:28–23:45, sáu lần × 45 s nhìn cố định ở góc này): 0 lần vật bị bỏ vẽ, 317 vật được
//  vẽ ở mọi khung. Kiểm tự bảo vệ: kênh tập vật phải bọc đủ 3 móc của engine, đọc được ≥ số khung tối thiểu, góc nhìn
//  đứng yên ở ≥ 90 % khung — không thì báo «không đo được», không xanh oan.
//  LƯỢT 6 (14/12) — chung thư viện với a-05, thêm ba điểm (xem «LƯỢT 6» ở đầu a-05): (1) lượng vẽ TỪNG khung (lệnh vẽ, tam giác)
//  tính từ chính các lệnh vẽ của tập vật — kênh «vẽ thiếu» cũ chỉ đọc số đo của game mỗi 5 khung nên «vẽ thiếu» nằm trọn giữa hai
//  lần đọc không bị lấy mẫu; (2) CHỈ vật phát lệnh vẽ THẬT SỰ mới nằm trong tập vẽ (InstancedMesh 0 bản sao / drawRange rỗng —
//  engine không vẽ gì), nên «tắt instancing» (count = 0) đúng một khung của một vật đang hiện là vật biến mất khỏi tập vẽ; (3) kiểm
//  tự bảo vệ ≥ 20 vật được vẽ mỗi khung. Ở góc trước sân phủ 290 engine gọi lệnh vẽ cho 317 vật mỗi khung nhưng chỉ 285 vật thật
//  sự được vẽ (32 vật 0 bản sao).
//  DÒ TỪNG VẬT ở đúng góc này (script ngoài repo, dùng chính _a-lib.mjs, máy xem bật; giấu đúng MỘT khung từng vật engine gọi lệnh
//  vẽ rồi so ảnh thu nhỏ 211×77 VÀ canvas đủ phân giải 1055×383; đo 14/12 07:57–08:00, trước khi viết đoạn này): giấu bằng
//  visible = false như đột biến của người soát → kênh tập vật bắt 281/285 vật thật sự được vẽ (83/83 vật có dấu chân ≥ 1 điểm ảnh
//  thu nhỏ, 61/61 vật ≥ 4 điểm, 35/35 vật ≥ 16 điểm, 10/10 vật ≥ 64 điểm; 135/135 vật có dấu chân ở canvas đủ phân giải; 12 vật dấu
//  chân lớn nhất bắt cả 12). 4 vật còn lại («sky-celestial-dome», «celestial-spirit-motes», hai «Mesh» instanced ở gốc cảnh) KHÔNG
//  bị giấu thật: game tự đặt lại visible của chúng trong cùng khung (vòm trời, đóm sáng: src/game/sky-aaa.js:514, 662, 2291) nên
//  engine vẫn gọi lệnh vẽ. Giấu lại bằng LỚP (layers.mask = 0 đúng một khung — không vẽ thật) → cả 4 bị kênh tập vật bắt («biến
//  mất»); riêng vòm trời khi giấu thật làm đổi 154.227 điểm ảnh canvas (38 % màn hình) — kênh so ảnh cũng bắt. Tức giấu một khung
//  CÓ TÁC DỤNG thì 285/285 vật bị kênh tập vật bắt; 32 vật 0 bản sao giấu không đổi điểm ảnh nào (0–12 điểm = nhiễu của chính
//  cảnh) — không có gì để biến mất. Ở góc này không có vật nào đổi tư thế mỗi khung.
//  Đột biến m29 «chỉ khi máy xem bật, cứ 20 khung tắt instancing (count = 0) đúng một khung của một InstancedMesh trong khung
//  nhìn» (đo 14/12 07:34–07:38, trước khi viết đoạn này): với thư viện TRƯỚC lượt 6 ĐỎ 15 đạt / 3 không đạt nhưng kênh tập vật
//  0 lần (chỉ kênh so ảnh 2 khung và số đo của game 18/503 lần đọc thấy thiếu); với thư viện lượt 6 ĐỎ 13 / 5: kênh tập vật pha A
//  74 lần (73 vật đứng yên đã vẽ liên tục rồi biến mất khỏi tập vẽ, 1 chớp đúng một khung), pha B 12 lần (11 / 1); lượng vẽ từng
//  khung 12/2076 và 6/299 khung vẽ thiếu.
//  VÒNG 2 SỬA TIÊU CHUẨN (14/12) — lỗ «gỡ rồi dựng lại theo chu kỳ < 30 khung» (người soát vòng 1 §5). Đột biến M32-p24 (người
//  soát viết; mã ở phụ lục B của output/game-led-ios-2026-12-12/sua-tieu-chuan/A-soat-lai-vong-1.md): trước khi máy xem bật, giấu
//  đúng một khung từng vật ứng viên để đo dấu chân; 4 vật đứng yên có dấu chân ≥ 4 điểm ảnh thu nhỏ mà phép so ảnh KHÔNG gắn cờ
//  được chọn; trong lúc máy xem đang xem, cứ 24 khung một vật trong 4 bị gỡ khỏi cảnh (removeFromParent), khung sau dựng
//  new THREE.Mesh(geometry, material) cùng tư thế — các slot lệch pha 6 khung, mỗi vật thiếu đúng MỘT khung mỗi 24 khung:
//    · thư viện TRƯỚC vòng 2 → XANH 18 đạt / 0 không đạt, 230 s: sink ghi
//      446 lần gỡ–dựng lại (mỗi vật 111–112 lần, dấu chân 10–45 điểm ảnh thu nhỏ — ≥ 16 điểm: 335 lần, ≥ 32 điểm: 224 lần), kênh tập vật 0 lần, phép so ảnh 0 khung — SAI VẪN QUA;
//    · thư viện vòng 2 (luật 4) → ĐỎ 17 đạt / 1 không đạt,
//      249 s: sink ghi 346 lần gỡ–dựng lại (mỗi vật 86–87 lần, dấu chân 10–45 điểm ảnh thu nhỏ), kênh tập vật 346 lần
//      (pha A: 346, đều «thiếu 1 khung»; các luật cũ 0 lần; phép so ảnh 0 khung) — rớt ở đúng dòng kênh tập vật.
//    · ĐỘT BIẾN M20H «chỉ khi máy xem bật, cứ 20 khung giấu đúng MỘT khung một vật đang được vẽ trong khung nhìn, luân phiên qua
//      mọi vật» (tự viết vòng 2 — cùng lớp với m16v2 ở trên), thư viện vòng 2 → ĐỎ 13 đạt / 5 không đạt, 232 s: pha A 134 lần
//      giấu, kênh tập vật bắt 129/129 vật có trong tập vẽ của camera thế giới (128 biến mất + 1 chớp; 5 lần giấu còn lại là vật
//      chỉ vẽ ở lượt đổ bóng «…:shadow» — không nằm trong tập vẽ, dấu chân 0); vật có dấu chân ≥ 1 điểm ảnh thu nhỏ: 44/44, ≥ 16
//      điểm: 12/12, lớn nhất 253 điểm — bắt cả; 85 lần giấu dấu chân 0 điểm (vật nhỏ mà ảnh không thấy) cũng bị bắt; pha B bắt 18/18 nhịp giấu.
//  Nền mã gốc với thư viện vòng 2: a-16 XANH 18/0 (235 s, 11:56) và XANH 18/0 (228 s, 12:18); a-05 XANH 15/0 (195 s, 12:00) và XANH 15/0 (193 s, 12:15).
//  Số của lần chạy cuối cùng trên đúng file nộp (sau khi đã có đoạn chú thích này) ghi ở Spec.
//  Chạy MỘT MÌNH: chạy chung hai làn trở lên thì pha B gắn cờ oan vì texture của phủ đẩy lại chậm sau khi quay lại
//  (dưới tải 28/32 nhân: 155/155 khung ở chính mã cũ) — phép đo khi ấy báo vô hiệu, chạy lại lúc máy rảnh.
//  Lựa chọn đồ hoạ đã lưu «vừa»; giờ trong ngày ghim 12 h.
//  Ảnh bằng chứng khi rớt: os.tmpdir()/hq-game-led-a-evidence/a-16/<lần chạy>/.
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-16-khong-nhay-vat-trong-phu.mjs
// ============================================================================
import { runCheck, newIphonePage, enterWorld, sleep, travel, waitCrumb, crumbs, playerWorld, heavenPlots, plotArrival, PRESERVE_SRC, QUALITY_MID, FLICKER_MON_SRC, flickerWatch } from './_a-lib.mjs';

await runCheck('a-16 — không nháy trước sân tiên phủ 290: vật đang trong tầm nhìn không biến mất, quay lại nhìn thì vật có ngay', async ({ rep, R }) => {
  const srv = await R.devServer();
  const { page, net } = await newIphonePage(R, { initScripts: [PRESERVE_SRC, FLICKER_MON_SRC], storage: QUALITY_MID });
  await enterWorld(page, srv.base);
  if (!rep.check(await page.evaluate(() => typeof window.__hqAccMon?.sync === 'function' && (window.__hqAccPreserved || 0) > 0 && typeof window.__hq?.api?.travel === 'function'), 'máy xem từng khung hình cài được, ngữ cảnh WebGL của game giữ lại khung đã vẽ (preserveDrawingBuffer), móc đo của game (window.__hq) có mặt', 'móc đếm lệnh vẽ không cài được / ngữ cảnh WebGL không giữ khung / thiếu window.__hq — không đo được')) return;
  const plots = await heavenPlots();
  const P = plots.find((p) => p.h === 290);
  if (!rep.check(!!P, 'có tiên phủ 290 trong danh sách của game', 'không tìm thấy tiên phủ 290 — không có tiên phủ để đo')) return;
  const A0 = plotArrival(P), dx = P.x - A0[0], dz = P.z - A0[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, px = -uz, pz = ux;
  const before = await crumbs(page);
  if (!rep.check(await travel(page, A0[0], A0[1], 'đo phủ 290'), 'game nhận lệnh đi tới tiên phủ 290', 'game không nhận lệnh đi tới tiên phủ 290 — không có cảnh tiên phủ để đo')) return;
  const vox = await waitCrumb(page, /khối va chạm xong/, { after: before, maxMs: 70000 });
  rep.note(`tiên phủ 290: ${vox ? 'dựng trọn' : 'chưa thấy mốc «khối va chạm xong» trong 70 s'}`);
  if (!rep.check(!!vox, 'phép đo hợp lệ: tiên phủ 290 dựng trọn (thấy mốc «khối va chạm xong» trong 70 s)', 'tiên phủ 290 không dựng xong trong 70 s — không đo được')) return;
  await sleep(6000);
  // góc nhìn: chỉ thế giới tĩnh — đứng trước sân chính nhìn vào phủ (X) và nhìn từ cao xa xuống phủ (Y)
  const X = { pos: [A0[0] + ux * 50, 8, A0[1] + uz * 50], look: [P.x, 5, P.z] }, Y = { pos: [P.x + px * 240, 45, P.z + pz * 240], look: [P.x + px * 1200, 30, P.z + pz * 1200] };
  await flickerWatch(rep, page, 'a-16', 'tiên phủ 290', X, Y);
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong lúc đo', net.pageErrors.slice(0, 3).join(' | '));
}, { limitMs: 470000 });
