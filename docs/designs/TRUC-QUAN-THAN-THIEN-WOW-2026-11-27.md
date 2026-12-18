# Thiết Kế & Nghiệm Thu: App Bát Tự «Ít Chữ · Thân Thiện · Đồ Họa Đông Phương WOW» (2026-11-27)

## 1. Bối cảnh & Góp ý trực tiếp của Người dùng

> *«App thực sự là rất nhiều chữ nghiên cứu cách tiếp cận khác để thân thiện hơn đi, đồ họa vẫn chưa đủ wow tý nào đâu nghiên cứu chuyên sâu thêm đi /goal»*

### Chẩn đoán nguyên nhân gốc rễ trước khi cải tiến
1. **Quá tải chữ & ngữ cảnh lộn xộn ngay đầu khu kết quả:**
   - Hộp `#today-hero` (vốn dùng cho khách chưa nhập ngày sinh, chứa đầy chữ `宜/Kỵ` và dòng nhắc thừa *«↓ Nhập ngày sinh bên dưới…»*) bị chèn thẳng vào `#result.firstChild`, chắn ngang trước cả `#bento-destiny`.
   - Khi bấm *«Luận giải»*, người dùng phổ thông lập tức đối diện hơn **170 thẻ `<section class="card">`** mở tràn 9/10 chương trên máy tính với hàng trăm thuật ngữ chuyên môn (`格神`, `透干`, `源流`, `调候 LÀM CHỦ`, 12 ô `#quick-summary` dày đặc).
2. **Đồ họa thiếu điểm tựa thị giác («Visual Anchor») gây choáng ngợp:**
   - Dù đã có hệ màu sơn mài tối và hiệu ứng nghiêng thẻ 60 FPS, giao diện vẫn chủ yếu là các khung chữ nhật viền mảnh 1px và biểu đồ nhỏ — thiếu vắng **tranh minh họa nghệ thuật Đông Phương cỡ lớn**, **tinh bàn dòng khí sống động** và **bức tranh toàn cảnh cuộc đời**.

---

## 2. Kiến trúc Giải pháp Đã Triển khai

### A. Chế độ Đọc Đôi «✨ Trực quan · Ít chữ» (Mặc định BẬT) ↔ «📜 Chuyên sâu · Cổ pháp»
- Đồng bộ công tắc chuyển chế độ trên cả thanh điều hướng dính (`#friendly-mode-btn`) và dải đầu khu kết quả (`.vs-mode-switch`), lưu tùy chọn vào `localStorage` (`bazi-friendly-mode`).
- **Dời `#today-hero` về đúng Chương II (`📅 Hôm Nay`)** và gỡ bỏ dòng nhắc thừa sau khi người dùng đã lập lá số, trả lại mặt tiền sạch thoáng tuyệt đối cho `#visual-sanctuary`.
- **Thu gọn văn bản thông minh (`applyFriendlyDigest`):**
  - `#quick-summary` từ 12 ô chữ dài được tinh gọn thành **1 hàng 3 ô cốt lõi** + nút *«📖 Xem thêm 9 ghi chú chi tiết ▾»*.
  - Các thẻ luận giải thuần chữ dài (`> 240` ký tự) tự động thu về chiều cao thoáng (`158px`) kèm lớp mờ sơn mài đáy và nút *«📖 Đọc toàn bộ luận giải cổ pháp ▾»* (trong khi **100% thẻ biểu đồ SVG, Tứ Trụ, Ngũ Hành, Lịch Vận và Trích dẫn 3 tầng** được giữ nguyên vẹn sắc nét).
- **Thanh Lọc Chủ Đề Thị Giác (`#vs-topic-bar`):** Cho phép chạm 1 phát lọc từ 170+ thẻ xuống đúng nhóm vấn đề đang quan tâm (*💰 Tiền bạc · 🏛 Sự nghiệp · 💕 Tình duyên · 📅 Hôm nay · 🧭 Phong thủy*).

### B. Hệ thống Đồ họa Đông Phương Tinh Tú & Thanh Lục Sơn Thủy 60 FPS
1. **Đài Quan Tinh Hero (`mountHeroCosmos` + `mountHeroLaKinh` nâng cấp trong `src/ui/battu-graphics.js`):**
   - Bổ sung lớp `<canvas class="hero-cosmos-canvas">` vẽ tinh vân và 34 ngôi sao lấp lánh + 2 sao lưu quang bay theo quỹ đạo hoàng đạo nghiêng quanh ấn triện `命` (dùng offscreen sprite GPU, tự ngắt `requestAnimationFrame` qua `IntersectionObserver` khi cuộn khuất màn hình → `0` tải nền).
   - Nâng cấp `.lakinh-svg` với gradient vàng lá đa tầng (`#lk-gold`), vòng chòm sao **Nhị Thập Bát Tú (`二十八宿`)** nối dây tơ vàng và hai vành quỹ đạo nghiêng 3D, bảo toàn tâm ấn triện `.seal` ở sai số `0.0px`.
2. **10 Tranh Lụa Khắc Vàng «Thập Thiên Can Linh Tượng Đồ» (`src/ui/archetype-art.js`):**
   - Thiết kế độc bản 10 bức tranh SVG vòm cung đình (`300×360`) kết hợp khoáng sắc Thanh Lục – Chu Sa – Lam Chàm với hào quang tinh luân 16 tia, mây lành `祥雲` và hình tượng riêng cho từng Nhật Chủ:
     - `甲` Đại Thụ Chọc Trời (Tùng cổ 5 tầng tán ngọc, núi đôi kim bích & đôi hạc trắng)
     - `乙` Phong Lan Đón Gió (Trúc biếc nhiều đốt, hoa lan 5 cánh viền vàng & trăng lưỡi liềm)
     - `丙` Thái Dương Rực Chiếu (Nhật luân rực sáng, đôi cánh Phượng Hoàng chu sa – kim nhũ & biển mây)
     - `丁` Đăng Hoa Giữa Đêm (Đài sen bảo đăng nhiều lớp cánh, dải Ngân Hà & sóng nước phản quang)
     - `戊` Thái Sơn Vững Chãi (4 tầng núi Thanh Lục vách vàng `金碧皴法` & thác bạc đổ mây)
     - `己` Điền Viên Nhuận Khí (Ruộng bậc thang vàng ngọc, dòng suối bạc uốn lượn & mầm xuân)
     - `庚` Thần Kiếm Khai Sơn (Thần kiếm Hiên Viên khắc sống, chắn kiếm cánh rồng & tinh bàn bát giác kép)
     - `辛` Châu Ngọc Dầm Sương (Tinh thể bảo ngọc 12 mặt khúc xạ trên đài sen vàng 8 cánh)
     - `壬` Ngân Hà Cuộn Sóng (Sóng lớn 3 tầng lam ngọc viền vàng, bọt châu & dải Ngân Hà dưới trăng tròn)
     - `癸` Mưa Xuân Nhuận Vật (Cành liễu rủ ngọc bích, giọt cam lộ lăng kính & cầu vồng cực quang)
   - Đi kèm 3 thẻ nhân cách đời thường (*Khí chất · Trời phú · Giữ mình*) và thanh **Cân bằng Nội Lực Âm Dương** dễ hiểu ngay lập tức.
3. **Thiên Bàn Dòng Khí Sống 60 FPS (`#astral-canvas` trong `src/ui/visual-sanctuary.js`):**
   - Vẽ Nhật Chủ ở tâm (`r = 25`), 4 Trụ ở quỹ đạo trong (`R1 = 68`) và 5 Hành ở quỹ đạo ngoài (`R2 = 138`, tách thoáng 70px không đè chữ), nối bằng các đường cong Bezier mang dòng hạt ánh sáng chảy liên tục từ **Dụng Thần / Hỷ Thần** về **Nhật Chủ**.
   - Hỗ trợ chạm/rê chuột trên từng sao để soi luồng khí và đọc giải thích 1 câu tiếng Việt đời thường ngay bên dưới.
4. **Bộ 5 Thẻ Trụ Cột Cuộc Đời & Bức Tranh Toàn Cảnh «Sơn Thủy Vận Đồ 80 Năm» (`千里江山運圖`):**
   - 5 thẻ đồng hồ cung tròn SVG (*Tài Lộc · Sự Nghiệp · Tình Duyên · Sức Khỏe · Hôm Nay*) tóm gọn trong ≤ 22 từ/thẻ.
   - Bức tranh núi sông `920×228` dựng sườn núi Thanh Lục – Kim Bích, vách nắng vàng `皴法`, mây thung lũng và đình sơn đỉnh theo đúng điểm số 8 Đại Vận; bấm từng đỉnh núi hoặc nút thập niên đổi ngay 3 thẻ chiến lược cuộc đời.

---

## 3. Kết quả Kiểm định Thực nghiệm (9/9 Cổng Xanh · RTX 4070 D3D11)

- `test-eastern-theme.mjs`: **PASS** (bảo toàn 5 theme Ngũ Hành & biến CSS).
- `vite build`: **PASS** (`557` modules, `0` lỗi).
- `scripts/test-visual-wow.mjs`: **PASS 100%** (10/10 Linh Tượng độc bản, `.seal` lệch `0.0px`, `#astral-canvas` `7.280` mẫu sáng / hit-test chuẩn, `DOM = 4.257 < 4.500`, `maxWords = 22 ≤ 26`, chiều cao khối chữ giảm từ `658px → 341px` (`-48,2%`) ngay trên 2 thẻ đầu, Mobile `390×844` `0px` tràn ngang, `0` lỗi console, đã chụp & soi trực tiếp 12 ảnh).
- `scripts/test-battu-gfx.mjs`: **PASS 39/39** (`analyzeMs = 1.739ms < 2.000ms` Desktop / `1.909ms < 2.500ms` Mobile, `DOM = 4.258 < 4.500`, `backdrop-filter = 0`, `tilt-glare = 0`, `idle recalc = 0`, cuộn mượt `60.2 FPS` Desktop & Mobile / `0 jank`, 5/5 theme Ngũ Hành đạt chuẩn tương phản WCAG AAA `7.00–11.23:1`).
- Toàn bộ hồi quy: `test-interactive-clean` (**22/22**), `test-studio-overhaul` (**28/28**), `test-ai-chat-ux` (**8/8**), `selftest`, `test:hardening`, `build:ios + verify:ios` đều đạt chuẩn 100%.

## 4. Hạng mục Chưa đạt / Giới hạn Bảo lưu Chủ đích

- **Chưa tự ý deploy lên production (`battu.god8.shop`):** Tuân thủ nghiêm `WORK_RULES.md` §5 — chỉ deploy khi người dùng ra lệnh rõ ràng.
- **Giữ nguyên 170+ thẻ chuyên sâu trong DOM cho người nghiên cứu:** Ở chế độ `✨ Trực quan · Ít chữ`, các chương dưới vẫn mở khóa tra cứu học thuật và tương thích kiểm thử tự động thay vì xóa bỏ dữ liệu cổ pháp; nếu tương lai muốn tách hẳn thành 2 route riêng (`/friendly` và `/pro`), có thể mở rộng từ nền `visual-sanctuary.js` hiện tại.
