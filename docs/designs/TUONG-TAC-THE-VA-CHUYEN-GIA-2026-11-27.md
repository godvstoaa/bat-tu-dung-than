# Báo Cáo Thiết Kế & Kiểm Định: Quét Sạch Metadata Grok/Batch · Đổi Thương Hiệu «Giải Mệnh với Chuyên Gia» · Hệ Thống Đồ Họa Tương Tác Thẻ 60 FPS

- **Ngày thực hiện:** 27/11/2026
- **Nhánh / Worktree:** `feat/battu-interactive-clean` (tách từ `feat/battu-studio-admin` `e6930593`)
- **Phạm vi:** App Bát Tự gốc (`index.html`, `src/style.css`, `src/main.js`, `src/landing.js`, `src/bg-particles.js`, `src/ui/*`, dữ liệu cổ tịch `src/engine/*`). Không đụng `src/game/*`, `game.html`, `worker/*`, `src/ios/*`, `docs/game/*`.

---

## 1. Trụ Cột 1 — Quét Sạch 100% Metadata Thu Thập Thô (Grok / Batch / `道藏 null`)

### Vấn đề gốc (từ ảnh chụp người dùng gửi)
Các thẻ gợi ý Đạo Tạng trong mục Âm Tà & Thư viện 1.523 kinh bị rò chuỗi nội bộ quá trình biên soạn:
- `· 道藏 DZ050 · batch39 · Grok-4.5 catalog-driven`
- `· 道藏 DZ632 · batch22 · Grok-4.5 web-search (filtered: 9 unverifiable/dup dropped)`
- `· 道藏 null · batch68 · Grok-4.5 藏外/续道藏 mixed`

### Giải pháp 2 lớp (Dữ liệu gốc + Bộ lọc runtime)
1. **Dọn sạch tận gốc 6 tệp dữ liệu cổ tịch:**
   - `src/engine/daozang-data.js` (1.523 kinh): xoá sạch mọi chuỗi `Grok-4.5`, `Grok-4 Heavy`, `batch\d+[a-z0-9_-]*`, `catalog-driven`, `web-search`, `filtered: ... unverifiable/dup`, `DZ#-dedup`, `high-effort`, `remaining`, `niches`, `deep saturation`, `Q3-verify`. Sửa 411 mục có `dz: 'null'` (chuỗi truthy) thành `dz: null` và định dạng lại `notes` thành chuẩn học thuật (`Đạo Tạng DZ019`, `Đạo Tạng · 续道藏`, `Đạo Tạng · 藏外`).
   - `src/engine/daozang-deep.js`, `src/engine/bitruyen-data.js`, `src/engine/library-data.js`, `src/engine/talisman-data.js`, `src/engine/kb.js`: thay thế toàn bộ ghi chú crawl/batch/Grok bằng dẫn nguồn cổ tịch chuẩn mực.
2. **Lớp bảo vệ runtime `cleanScholarMeta()` trong `src/main.js`:**
   - Áp dụng trực tiếp tại `_renderLibEntry()` và `renderAmTa()` để đảm bảo không bao giờ rò chuỗi thu thập thô ra giao diện.
3. **Kết quả xác minh:** `0` khớp lỗi trong toàn bộ `dist/assets/*.js`, `0` khớp lỗi trên toàn bộ `1.583` mục Thư viện + `45` mục Âm Tà live DOM (`test-interactive-clean.mjs` A1/A2/B14 PASS).

---

## 2. Trụ Cột 2 — Chuyển Đổi Thương Hiệu Công Khai Sang «Giải Mệnh với Chuyên Gia»

Toàn bộ bề mặt người dùng cuối đã loại bỏ nhãn `"Giải Mệnh AI"`, `"Trợ lý AI"`, `"Hỏi AI"` và thống nhất thành **«Giải Mệnh với Chuyên Gia»** (giữ nguyên toàn bộ ID kỹ thuật `#ai-fab`, `#ai-popup`, `#ai-modal`, `#topbar-ai-btn`, `#bento-ai-btn`, `#rail-ai-btn` để tương thích 100%):
- Sticky Topbar (`#topbar-ai-btn`): desktop hiện `✨ Giải Mệnh với Chuyên Gia`; mobile ≤ 560px ẩn tiền tố `.tb-expert-pre` để hiện gọn `✨ Chuyên Gia` (không tràn màn hình `390px`).
- Nút nổi (`#ai-fab`), Executive Bento (`#bento-ai-btn`), Sticky Chapter Rail (`#rail-ai-btn`), Tiêu đề & Thẻ chào Popup (`#ai-popup`), Modal cài đặt (`#ai-modal`: `Cài đặt Giải Mệnh với Chuyên Gia`), chữ gợi ý trong `src/engine/nlg.js` & `src/engine/western-astro.js`, và văn bản chia sẻ lá số.
- Chỉnh tiêu đề `.ai-popup-title` (`13.5px`, ẩn `.zh` khi chưa mở rộng `720px`) để cụm **«Giải Mệnh với Chuyên Gia»** hiện trọn vẹn không bị cắt dấu `...`.

---

## 3. Trụ Cột 3 — Hệ Thống Đồ Họa Tương Tác Thẻ 60 FPS (GPU-Only)

Xây dựng module riêng `src/ui/interactive-fx.js` kết hợp nâng cấp `src/ui/studio-shell.js`, `src/ui/classical-citations.js`, `src/ui/battu-graphics.js`, `src/bg-particles.js`, `src/landing.js`, `src/style.css` và `src/main.js`:

1. **Ánh Kim Quét Theo Con Trỏ (`--mx`/`--my`) & Nghiêng Từ Tính 3D (`--rx`/`--ry` ±2.1°..3.6°):**
   - 1 listener `pointermove` uỷ quyền toàn cục gom nhịp `rAF` (chỉ bật trên `hover: hover` + `pointer: fine`, tự xóa inline var khi `pointerleave` → **0 node DOM phụ, 0 idle style recalc**).
   - Phủ ánh vàng/ngũ hành lên `.bd-tile`, `.pillar`, `.tuzu-col`, `.wx-foil-card`, `.ld-tile`, `.cite-tri`, `.rc-card`, `.lib-item`, `.v-box`, `.qs-tile`, `.ln`, `.dy` và viền `.card`.
2. **Sóng Khí Kim Thủy Khi Chạm (`.fx-ripple`):**
   - Sinh vòng sóng đồng tâm GPU (`transform` + `opacity`) tại điểm nhấn, tự dọn sạch sau `540ms` (`0` node rác tồn đọng).
3. **Tứ Trụ Live Pillar Inspector (`#pillar-inspector`):**
   - Bấm vào bất kỳ trụ nào trong `#pillars`, Tứ Trụ Kim Bảng (`.tuzu-col`) hoặc 4 trụ mini trên Bento (`.bd-pil`) sẽ kích hoạt đồng bộ và mở bảng soi chi tiết: Cung Lục Thân & giai đoạn tuổi, Thiên Can & Thông căn, Địa Chi & Tàng Can phân tầng Bản/Trung/Dư khí + thấu can, Nạp Âm + Trường Sinh, tương quan với Nhật Chủ/Dụng Thần, và nút 1 chạm **«✨ Hỏi Chuyên Gia về trụ này»**.
4. **Executive Bento Tương Tác Sâu (`#bento-destiny`):**
   - **Vòng Điểm Tương Tác (`#bd-ring-btn`):** bấm để chạy lại hiệu ứng vẽ cung SVG và mở bảng phân rã 5 trục điểm thật (`Cách cục 30%`, `Dụng · Hỷ 25%`, `Tổ hợp Cát/Hung 20%`, `Nhịp Vận Hạn 15%`, `Cân bằng Thân khí 10%`).
   - **La Bàn Dụng / Hỷ / Kỵ Tương Tác (`.bd-yc`):** 3 chip có màu ngũ hành thật (`.wx-木/火/土/金/水`), bấm chuyển đổi tức thì giữa chỉ dẫn kích hoạt Dụng Thần, trợ lực Hỷ Thần và cảnh báo hóa giải Kỵ Thần.
   - **Xung Nhịp Vận Hạn:** bấm trực tiếp Đại Vận / Lưu Niên để nhảy tới thẻ tương ứng kèm chớp sáng định vị `.fx-flash`.
5. **Hero La Kinh Parallax 3D & Ấn Triện Cộng Hưởng:**
   - Di chuột trong `.hero` tạo chiều sâu 3D cho vòng La Kinh & Bát Quái, tự trả chính xác về `(0, 0)` khi rời chuột (`.seal` lệch `dx=0.0, dy=0.0`). Bấm vào ấn triện `命` phát sóng cộng hưởng `.seal-wave`.
6. **Ngũ Hành Tương Tác & Dòng Sinh Khắc Chuyển Động:**
   - Vá lỗi `SVGElement.click()` trên `.wx-foil-card` bằng `MouseEvent('click', { bubbles: true })`, đồng bộ viền phát sáng `.wx-foil-card.is-selected` với radar 5 đỉnh và nét đứt chạy dòng sinh/khắc (`.wx-flow-out` / `.wx-flow-in`).
7. **Thanh Tác Vụ Trích Dẫn 3 Tầng (`.cite-tri`):**
   - Nút `📋 Chép 3 tầng` (sao chép chuẩn Nguyên văn + Phiên âm + Dịch nghĩa + Xuất xứ, đổi trạng thái `✓ Đã chép`) và nút `🔊 Nghe` (đọc tiếng Việt qua `speechSynthesis`).
8. **Thiên Thời 12 Giờ Tương Tác (`#landing-live`):**
   - Cả 12 thẻ giờ `.ld-h` đều bấm chọn được, cập nhật ngay dải chi tiết `#ld-hour-detail` (khung giờ, Hoàng/Hắc đạo, thần trực, lời khuyên hành động).
9. **Nền Tinh Tú Phản Ứng Con Trỏ (`src/bg-particles.js`):**
   - Các hạt khí gần con trỏ (`≤ 145px`) xoáy nhẹ và nối sợi tinh tú ánh kim tinh tế; tự tắt sau `2.4s` đứng yên và tắt hẳn khi ẩn tab hoặc `prefers-reduced-motion`.

---

## 4. Kết Quả Kiểm Định Tự Động (8/8 Cổng PASS — RTX 4070 D3D11)

| Cổng kiểm định | Kết quả | Chỉ số đo thực tế |
|---|---|---|
| `node test-eastern-theme.mjs` | **PASS** | Đủ chuẩn màu sắc & cấu trúc Đông phương |
| `npm run build` | **PASS** | 555 modules · `index.css` 150.82 kB (29.39 kB gzip) |
| `scripts/test-interactive-clean.mjs` (cổng `5346`) | **22/22 PASS** | `0` Grok/batch/AI brand trong `dist/` & live DOM (`1.583` thư viện + `45` Âm Tà); 10/10 ảnh đã soi trực tiếp |
| `scripts/test-studio-overhaul.mjs` (cổng `5346`) | **28/28 PASS** | 9/9 thẻ trích dẫn 3 tầng, 5/5 tab Admin, 0 XSS, 0 lỗi |
| `scripts/test-battu-gfx.mjs` (cổng `5346`) | **PASS (100%)** | Desktop `1437ms`, Mobile `1319ms`, DOM `3800` (< 4500), `backdrop-filter=0`, `tilt-glare=0`, **idle recalc = `0`**, idle task `65ms`, scroll **60.4 FPS** (desktop) / **60.2 FPS** (mobile), 0 jank, 5 theme WCAG AAA `7.00–11.23:1`, `.seal` `dx=0.0 dy=0.0` |
| `scripts/test-ai-chat-ux.mjs` (cổng `5346`) | **8/8 PASS** | Desktop 444→720px, Mobile `390×844` `0px` overflow, 0 lỗi |
| `npm run build:ios && npm run verify:ios` | **20/20 PASS** | `dist-ios` 21.14 MB · 1.523 corpus entries khớp 100% |
| `node selftest.mjs` | **PASS** | 0 regression trên toàn bộ engine Bát Tự |

Ảnh nghiệm thu lưu tại `output/interactive-clean-2026-11-27/01..10-*.png`.

---

## 5. Chưa đạt / chưa làm

- **Chưa deploy lên `battu.god8.shop`:** Đang giữ thay đổi sạch ở nhánh `feat/battu-interactive-clean` và đồng bộ tệp đã đăng ký về cây chính; chờ lệnh deploy riêng của người dùng (tránh xung đột khi nhánh game Cửa Hàng dòng 62 đang chạy song song).
- **Chưa đụng `docs/game/*`:** Tệp `docs/game/README.md` và `docs/game/phu-luc/*` hiện đang do phiên song song (dòng 62 `WORK_RULES.md`) giữ nên phiên này tuân thủ luật không ghi đè; integrator có thể chạy `node scripts/docs-game-gen.mjs` sau khi dòng 62 hoàn tất.
- **Một số comment nội bộ cho lập trình viên** trong mã nguồn (như `// grok research` ở dòng comment đầu các file `coffee-kb.js`, `tarot-kb.js`, `runes-kb.js`, `selftest.mjs`) được Vite tự lược bỏ hoàn toàn khỏi bản build production (`0` khớp trong `dist/`), không ảnh hưởng người dùng cuối.
- **Trang Admin nội bộ (`worker/admin-ui.js`)** vẫn giữ nguyên nhãn kỹ thuật `AI & Neo Accuracy` vì đây là trang quản trị kỹ thuật riêng của quản trị viên, không phải bề mặt người dùng công khai.
- **Đọc giọng nói (`🔊 Nghe`) trên thẻ trích dẫn** phụ thuộc danh sách giọng `vi-VN` cài sẵn của hệ điều hành/trình duyệt; trên máy không có giọng tiếng Việt hệ thống sẽ rơi về giọng mặc định trình duyệt hoặc im lặng an toàn (không phát sinh lỗi).
