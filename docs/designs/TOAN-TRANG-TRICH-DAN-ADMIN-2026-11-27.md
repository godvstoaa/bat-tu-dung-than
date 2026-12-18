# Đại Phẫu Toàn Trang App Bát Tự (Imperial Meridian Studio) · Trích Dẫn Cổ Pháp 3 Tầng · Executive Admin Command Center

- **Ngày hoàn tất:** 2026-11-27
- **Nhánh:** `feat/battu-studio-admin`
- **Phạm vi:** Toàn trang app Bát Tự gốc (`index.html`, `src/style.css`, `src/main.js`, `src/landing.js`, `src/ui/*`), hệ thống trích dẫn 3 tầng (`Hán văn · Phiên âm Hán-Việt · Dịch nghĩa đầy đủ`), và tái thiết kế toàn diện trang quản trị (`worker/admin-ui.js` nối vào `worker/admin.js`). Không đụng `src/game/*`, `game.html`, `src/engine/*`, `src/ios/*`.

---

## 1. Kiến trúc Toàn Trang — Imperial Meridian Studio

| Hạng mục | Trước | Sau |
|---|---|---|
| Thanh điều hướng đầu trang | Không có (cuộn xuống mất dấu ngữ cảnh lá số & AI) | Sticky `.studio-topbar` (`49px`, 0 `backdrop-filter`): hiện Nhật Chủ + Dụng Thần + điểm lá số, nút `✎ Đổi lá số`, nút bật/tắt `📖 Trích dẫn: 3 tầng / Gọn`, nút `✨ Giải Mệnh AI`, liên kết `🏛 Huyền Quán 3D` (`data-ios-hide`) |
| Màn hình nhập & Thiên Thời | 1 cột dọc dài, phải cuộn sâu mới thấy giờ hoàng đạo & nút mẫu | `.entry-deck` Bento 2 cột trên Desktop (`>= 1040px`): Form lập lá số dính bên trái + Thiên Thời Hôm Nay, danh ngôn 3 tầng & marquee song ngữ bên phải |
| Tổng quan đầu `#result` | Nhảy thẳng vào danh sách 179 thẻ dài | Executive Bento Destiny Overview `#bento-destiny` 4 ô: Tứ Trụ + vòng điểm SVG, La bàn Dụng/Hỷ/Kỵ + hướng/màu, Xung nhịp Đại Vận & Lưu Niên, Xưởng thao tác nhanh |
| Điều hướng 10 chương | Chỉ có 1 dải pill ngang dễ lạc hướng | Desktop 2 cột `.studio-workspace.has-rail` (`>= 1180px`): Left Sticky Chapter Rail (`256px`) đánh số `Chương I..X`, đếm thẻ mỗi chương, scroll-spy, công tắc **`📜 Toàn trang` ↔ `👁 Chỉ chương này`** (Focus Mode) |
| Di động `390×844` | Dễ chật thanh trên | Xếp 1 cột sạch, `0px` tràn ngang, topbar co gọn vừa khít (`maxRight = 380 / 390px`) |

---

## 2. Hệ Thống Trích Dẫn Cổ Pháp 3 Tầng (`src/ui/hanviet-dict.js` & `src/ui/classical-citations.js`)

1. **Từ điển Hán-Việt chuẩn dấu (`src/ui/hanviet-dict.js`):**
   - Quy mô **3.863 mục ký tự** (Phồn thể & Giản thể) kèm danh mục cụm từ đa âm tự cổ pháp (`窮通寶鑑` → *Cùng Thông Bảo Giám*, `土乾` → *Thổ can*, `般若` → *bát nhã*, `自己` → *tự kỷ*, `辛苦` → *tân khổ*…).
   - Độ phủ kiểm chứng thực tế: **1.557/1.557 (100,00%)** ký tự Hán cổ cốt lõi, **17.077/17.275 (98,85%)** toàn bộ 7 file cổ điển cốt lõi, và **98,02%** kho thơ *Quỷ Cốc Tử Phân Định Kinh*.
2. **Đính chính & hoàn thiện bản dịch kinh điển (`src/ui/classical-citations.js`):**
   - Sửa triệt để lỗi dịch sai tên sách cũ (`穷通宝鉴《Tiểu Thông Bảo Giám》` → **《窮通寶鑑》Cùng Thông Bảo Giám**; `THÁNG LỆNH LÀ CỐI` → **Nguyệt Lệnh vi cương**; `Thân Thân quá nhược` → **Thân quá nhược**).
   - Bổ sung trọn bộ **10 bài Thập Can Phú của *Tích Thiên Tủy*** (`甲`..`癸`) đủ cả 32 chữ Hán, Phiên âm Hán-Việt từng vế và Dịch nghĩa đầy đủ 4 câu (khắc phục bản cũ bị cụt 3/4 bài và lỗi chính tả).
   - Nâng cấp toàn diện khung `.cite-tri` (Nguyên văn · Phiên âm · Dịch nghĩa · Xuất xứ, XSS-safe) tại **11 vùng hiển thị**: Landing Daily Quote + Marquee song ngữ, Chuỗi Lập Luận Cổ Pháp (5 thẻ), Bản Mệnh Kinh Điển (`DITIANSUI`), Vi Thiên Lý (`QIANLI`), Nghịch Thiên Cải Mệnh (`LIAOFAN` + 5 danh ngôn `REMEDY_QUOTES`), Xưng Cốt, Tam Thế Thư, Hà Lạc Lý Số (Quẻ từ Bản Mệnh + Nguyên Đường Hào Từ + Hậu Thiên Quẻ Từ), Quỷ Cốc Tử & Phân Định Kinh, Hoàng Đại Tiên Cầu Xăm, Sao Hôn Nhân cổ, và Thư viện 1523 kinh (`_renderLibEntry`).

---

## 3. Tái Thiết Kế Trang Quản Trị — Executive Admin Command Center (`worker/admin-ui.js`)

Tách toàn bộ HTML/CSS/JS của `adminDashboard(env)` sang module chuyên biệt `worker/admin-ui.js`, giữ nguyên 100% route, auth constant-time, HttpOnly cookie, CSP strict, `kv-safe` và 8 điểm `logErr('admin:...')` trong `worker/admin.js`:

- **Giao diện Obsidian Imperial Gold (5 tab đầy đủ):**
  1. `Tổng Quan`: 8 Hero KPI Bento Tiles (gồm tỉ lệ hài lòng `Feedback`), Health Scorecard, Phễu chuyển đổi SVG, biểu đồ 30 ngày SVG đa chỉ số có tooltip hover, biểu đồ 24 giờ VN có đỉnh giờ, Thống kê Mệnh cục tập thể, bảng 7 ngày, Quốc gia/Thiết bị/Nguồn/Câu hỏi, Nhận diện Thiết bị Đa IP.
  2. `Khách & Live 3s`: Luồng sự kiện 3s có Pause/Resume + lọc nhanh theo loại/từ khóa, Modal chi tiết đối thoại AI, Slide-over Drawer Hồ sơ khách (ghi chú/nhãn inline, nhắn trực tiếp vào chat khách qua `/api/inject`, mở lá số 1 bấm, chặn IP / xóa events), Bộ tìm kiếm khách + Tag Cloud + Danh bạ 90 ngày.
  3. `AI · Neo · Phản hồi`: Quản lý Mode/Key/Free Pool + 1-click Test Free Model, Bảng Neo Accuracy so Baseline, **mở khóa Phản hồi người dùng (`d.feedback` + `d.feedbackRecent`)**, **mở khóa Nhật ký lỗi tự ghi (`GET /api/error-log`)**.
  4. `Huyền Quán & Kinh Tế`: Tab chuyên biệt **Hàng đợi báo cáo vi phạm MMO (`GET/POST /api/mmo-reports`)** kèm ghi chú xử lý & **Kinh tế DO + Duyệt lời luận thầy mệnh lý (`GET/POST /api/econ`)**.
  5. `Hệ Thống & Bảo Mật`: Công tắc AI / Free Pool, đổi Token KV (không dùng `prompt()`), Danger Zone có modal xác nhận, Quản lý Chặn IP, cấu hình Telegram Alert, Audit Log.
- **Tiện ích & An toàn:** Command Palette `Ctrl+K`, Toast Stack thay toàn bộ `alert()`, **100% DOM `createElement` + `textContent`** (đã kiểm chứng XSS bằng payload `<img src=x onerror="window.__xss=1">` ngay trong KV — `window.__xss === undefined`), **0 `backdrop-filter`**, responsive sạch tới `390×844`.

---

## 4. Kết Quả Kiểm Định Đo Đạc (GPU RTX 4070 D3D11)

| Cổng kiểm định | Kết quả | Chỉ số đo được |
|---|---|---|
| `node test-eastern-theme.mjs` | **PASS** | 5/5 theme đúng chuẩn, 0 màu cấm |
| `npm run build` | **PASS** | 554 modules, build sạch |
| `node scripts/test-studio-overhaul.mjs` | **28/28 PASS** | Hán-Việt `98.85%` (core `100%`), 9/9 thẻ trích dẫn 3 tầng, 5/5 tab Admin, 0 XSS, 0 lỗi console, 0 `backdrop-filter`, 0px overflow desktop & mobile |
| `node scripts/test-battu-gfx.mjs` | **PASS** | Desktop `1976ms < 2000ms`, Mobile `1789ms < 2500ms`, 5 theme WCAG AAA (`7.00:1` – `10.51:1`) |
| `node scripts/test-ai-chat-ux.mjs` | **PASS** | 0 lỗi, 5 theme WCAG AAA |
| `npm run build:ios && npm run verify:ios` | **PASS** | App Store iOS build sạch |
| `node selftest.mjs` | **PASS** | Toàn bộ kiểm thử toán Bát Tự & NLG xanh |

Ảnh bằng chứng (15 ảnh): `output/studio-admin-2026-11-27/01..15-*.png`.

---

## 5. Chưa đạt / chưa làm (Ghi nhận trung thực)

- **Dịch từng câu hào từ Chu Dịch hiếm trong `heluo.js` (384 hào):** Các Quẻ Từ chính và Hậu Thiên đã gắn bản luận tiếng Việt đầy đủ từ `hexagram-meaning.js` + phiên âm Hán-Việt 100%, còn 384 hào từ Nguyên Đường lẻ khi thiếu mục dịch riêng sẽ dùng bộ giải nghĩa tự động theo tổ hợp từ khóa Chu Dịch (`glossIchingLine`, luôn kèm đủ 3 tầng Nguyên văn · Phiên âm · Dịch nghĩa) thay vì biên dịch thủ công 384 hào cổ văn.
- **1.523 kinh trong `daozang-data.js`:** Mục nào có `han_text`/`deep_passages` đều tự động dựng khung 3 tầng với phiên âm Hán-Việt từ từ điển 3.863 chữ; khoảng ~2–4% chữ Đạo giáo cực hiếm trong cổ bản Hán-Đường chưa có trong từ điển sẽ giữ nguyên chữ Hán tại vị trí đó (không vỡ layout).
- **Deploy lên Cloudflare Workers:** Chưa deploy production trong lượt này theo đúng quy tắc chỉ deploy khi người dùng yêu cầu rõ sau khi nghiệm thu.
