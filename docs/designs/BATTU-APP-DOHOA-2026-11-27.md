# Thiết kế & Nghiệm thu Nâng cấp Đồ họa & Hiệu năng App Bát Tự Gốc (2026-11-27)

## 1. Phạm vi & Mục tiêu
- **Phạm vi thực hiện:** Chỉ nâng cấp ứng dụng web Bát Tự cốt lõi (`index.html`, `src/style.css`, `src/bg-particles.js`, `src/landing.js`, `src/main.js`, `src/ui/battu-graphics.js`, `src/ui/battu-perf.js`, `scripts/test-battu-gfx.mjs`).
- **Tách biệt tuyệt đối:** Không chạm `src/game/*`, `game.html`, `public/models/*`, `src/ios/*`, `src/engine/*`, `worker/*`, `package.json`, `vite.config.js`, `public/sw.js`, `FEEDBACK_LOG.md`, `ART_BIBLE.md`.
- **Mục tiêu cốt lõi:** Giao diện Huyền Học Đông Phương sắc nét (漆黑 · 泥金 · 朱砂 · 黛绿 · 花青), 100% tương phản đạt chuẩn WCAG AAA trên cả 5 chủ đề Dụng Thần (`木`, `火`, `土`, `金`, `水`), 0 ảnh raster mờ/hộp đen, và vận hành mượt mà khóa cứng **60 FPS** trên cả desktop lẫn mobile 390px.

---

## 2. Kiến trúc Nâng cấp Chính

### 2.1. Hệ thống Đồ họa Vector Đông Phương (`src/ui/battu-graphics.js`)
1. **La Kinh SVG Thủ tục (Procedural 24-Sơn / 12-Chi / 8-Quái):** Thay thế ảnh raster mờ `/hero-art.webp` bằng SVG 600×600 sắc nét tuyệt đối trên mọi màn hình HiDPI; 2 vòng xoay độc lập trên GPU (`transform: rotate`) và tự động tạm dừng (`animation-play-state: paused`) qua `IntersectionObserver` khi cuộn khỏi vùng nhìn (`.hero.is-offscreen`).
2. **Ấn Mệnh (`命`) & Dấu Son (`印`):** Chuyển `.hero-mandala` sang căn giữa CSS Grid (`dx=0.0px, dy=0.0px`, xóa hoàn toàn lỗi lệch tâm do xung đột keyframe `transform`) và khôi phục nền chu sa cho `.seal-stamp`.
3. **Bộ Biểu tượng Ngũ Hành Metalwork Vector (`wxIconSvg`):** 5 icon vector đồng bộ nét vẽ (`木`, `火`, `土`, `金`, `水`) thay cho 5 file `.webp` không đồng nhất và hay lộ khung đen trên nền tối.
4. **Cải tổ Toàn bộ Biểu đồ & Bảng Dữ liệu:**
   - **Verdict Crest Banner (`.vd3d-wrap`):** Toàn chiều rộng (`grid-column: 1 / -1`), hiển thị ấn Dụng Thần cùng 3 chip Hỷ / Kỵ / Thù theo đúng bảng màu hành.
   - **Tứ Trụ Kim Bảng (`renderTuzuMonumentHtml`):** Tĩnh vững chãi (gỡ bỏ `tuzuSway` gây chòng chành khi đọc), phân rõ nhãn `日主` (Nhật Chủ) và `月令` (Nguyệt Lệnh), hỗ trợ click & bàn phím cuộn tới trụ chi tiết.
   - **Ngũ Hành Radar (`renderWxRadarSvg`):** SVG phẳng sắc nét (gỡ bỏ `rotateX(12deg)` làm nhòe chữ) với tương tác chạm xem đường tương sinh/tương khắc.
   - **Đại Vận Khúc Tuyến (`renderDecadeCurveHtml`):** Biểu đồ đường cong Cubic-Bezier full-width (viewBox `760×228`), lưới 25/50/75/100, đánh dấu `★ Đỉnh`, `⚠ Đáy`, `▼ Nay` và so le nhãn tuổi không bao giờ chồng chữ.
   - **Mệnh Bàn Ngũ Duy (`renderFiveDimRadarHtml`):** Radar 5 trục tương phản cao (loại bỏ lỗi chữ `#3a3a3a` tàng hình trên nền tối), 0 chồng chữ, kèm thanh tiến độ màu theo từng trục.
   - **Lịch Tháng Vận (`renderMonthCalendarHtml`) & Tuần Này 7 Ngày:** Đổi từ bảng màu pastel sáng chói sang bảng màu sơn mài tối hài hòa, có thanh điểm vi mô trong mỗi ô và giữ rõ nút `T11 / 2026 / Xem`.
   - **Mệnh Nhạy Cảm 12 Thời Thần & Biểu đồ Vận Trục (`.vbar-*`, `.wxc-*`):** Đồng bộ thẩm mỹ thanh màu chuyển sắc có trục giữa rõ ràng.

### 2.2. Hệ Token Sơn Mài & Tương phản 5 Chủ đề Dụng Thần (`src/style.css`)
- Dọn sạch chồng chéo từ nhiều vòng vá cũ (`src/style.css` từ **182 KB / 3,174 dòng / 100 `!important` / 185 `backdrop-filter: blur()`** xuống **128 KB raw / 105 KB minified / 21.5 KB gzip**, **0 `backdrop-filter: blur()`**, **0 `!important`** ở luật giao diện thường).
- Nâng chuẩn màu nhấn `--gold` và chữ trên nút `--btn-ink: #1a1108` để cả 5 theme đạt **WCAG AAA (7.00:1 – 11.23:1)** (vá triệt để lỗi `theme-水` cũ chỉ đạt ~3.0:1).
- Bỏ `background-clip: text !important` trên `.card-title` để emoji và các control trong tiêu đề (`#cal-btn`) hiển thị nguyên màu sắc nét.
- Hợp nhất `#quick-nav`, `#share-btn`, `#print-btn`, `#card-search` vào một thanh công cụ dính `.result-toolbar` gọn 2 hàng trên cả desktop và mobile 390px — chấm dứt hoàn toàn lỗi đè nút `position: fixed`.
- Sửa checkbox `#dst` (`16×16px` gọn gàng, không còn bị phình `44×44px` trên mobile), sửa ô `input[type="date"]` trong `.lyear-row` không bị cắt ngày, cân 1 dòng cho nhãn form 3 cột và sửa lỗi hardcode âm lịch `七月廿七` trong `src/landing.js`.

### 2.3. Tối ưu Hiệu năng & Chuẩn Hóa Vòng Đời Kết Xuất (`src/main.js`, `src/bg-particles.js`, `src/ui/battu-perf.js`)
- **Sửa lỗi gốc `lazyRender` (13.5 giây → ~1.2–1.6 giây):** Bật hiển thị `#result` và `#result-toolbar` **trước** khi đăng ký `IntersectionObserver`, xóa bỏ `getBoundingClientRect()` đồng bộ trong vòng lặp 150+ thẻ, đồng thời chuyển ~45 thẻ nặng dưới nếp gấp (kể cả `renderYearDaily` 365 ngày) sang lazy-render.
- **Đảm bảo đủ dữ liệu khi In / Tìm kiếm / Nhảy mục:** `beforeprint` hydrate đồng bộ 100% thẻ trước khi in PDF; `#card-search` và `revealCard()` tự hydrate ngay thẻ khớp.
- **Loại bỏ rác GPU & Layout:** Gỡ bỏ `init3DTilt` (xóa 179 `.tilt-glare` và listener `touchmove`), bật `content-visibility: auto; contain-intrinsic-size: auto 340px` cho thẻ dưới nếp gấp, gom 5 lần reflow `.wx-fill` thành 1 lần duy nhất, khôi phục ngay nút `"Luận giải"` trong `finally` thay vì treo 6 giây.
- **Tối ưu Canvas Hạt Nền (`src/bg-particles.js`):** Dùng offscreen sprite atlas vẽ sẵn 1 lần + `ctx.drawImage()`, giới hạn `dpr <= 1.25`, nhịp 30fps nhẹ nhàng (0 lần cấp phát `createRadialGradient`/`hsla` mỗi frame), tự dừng khi ẩn tab hoặc bật `prefers-reduced-motion`.

---

## 3. Số đo Thực nghiệm Trước / Sau (RTX 4070 + i9-13900HX, Chromium D3D11)

| Chỉ số | Trước nâng cấp (Baseline) | Sau nâng cấp (Verified) | Thay đổi |
|---|---:|---:|---|
| Desktop `analyzeMs` (`1440×900`) | 13,467 ms | **1,237 – 1,625 ms** | **Nhanh hơn ~8.3× – 10.9× (-88% đến -91%)** |
| Mobile `analyzeMs` (`390×844`) | 9,586 ms | **1,312 – 1,569 ms** | **Nhanh hơn ~6.1× – 7.3× (-84% đến -86%)** |
| Số DOM nodes ngay sau luận giải | 11,304 | **3,360** | **Giảm 70.3%** |
| Số thẻ được hoãn (lazy deferred) | 0 (hỏng) | **151 / 179** | Hoạt động đúng chuẩn |
| Phần tử `backdrop-filter: blur()` | 185 | **0** | **Giảm 100%** |
| Phần tử `.tilt-glare` | 179 | **0** | **Giảm 100%** |
| Desktop Idle Style Recalcs (2 giây) | 126 | **0** | **Giảm 100%** |
| Desktop Idle TaskDuration (2 giây) | 1,521.6 ms | **71.3 – 86.0 ms** | **Nhẹ hơn ~18× – 21× (-94%)** |
| Desktop Smooth Scroll (2.5 giây) | 55.5 FPS · p95 33.3 ms · 12 jank | **60.3 FPS · p95 16.8 ms · 0 jank** | **Khóa mượt 60 FPS** |
| Mobile Smooth Scroll (2 giây) | — | **60.2 FPS · p95 16.7 ms · 0 jank** | **Khóa mượt 60 FPS** |
| Lệch tâm ấn `命` Hero (`dx / dy`) | ~41 px | **0.0 px / 0.0 px** | Chính tâm tuyệt đối |
| Tương phản 5 Theme (`--gold` / nền) | `水` ~3.0:1 (không đạt AA) | **7.00:1 – 10.51:1 (WCAG AAA)** | Đạt AAA cả 5 hành |
| Tương phản nút (`--btn-ink` / `--gold`) | Lỗi đỏ sẫm trên xám xanh | **7.44:1 – 11.23:1 (WCAG AAA)** | Đạt AAA cả 5 hành |
| Chồng chữ Radar Ngũ Duy / Đè Toolbar | Có chồng & đè | **0 overlap** | Sạch tuyệt đối |
| Lỗi console / pageerror | — | **0** | Sạch tuyệt đối |

### Cổng Kiểm định Đã Chạy & Đạt 100%
- `node test-eastern-theme.mjs` → **PASS**
- `npm run build` → **PASS** (`dist/assets/index-*.css` = 105.32 kB / 21.49 kB gzip; `dist/assets/index-*.js` = 577.71 kB / 194.90 kB gzip)
- `node scripts/test-battu-gfx.mjs` → **PASS** (0 lỗi; ảnh bằng chứng & `report.json` lưu tại `output/battu-app-gfx-2026-11-27/`)
- `npm run build:ios && npm run verify:ios` → **PASS**
- `npm test` (`selftest.mjs` + hardening) → **PASS**

---

## 4. Chưa đạt / chưa làm
- **Chưa deploy production Cloudflare Pages/Workers:** Theo quy tắc `WORK_RULES.md` §5, chỉ đồng bộ mã nguồn sạch vào workspace và đợi lệnh deploy tường minh từ người dùng (tránh xung đột với tiến trình game đang chạy song song).
- **Chưa đụng phần Game & iOS native shell:** Giữ nguyên 100% `src/game/*`, `game.html`, `public/models/*`, `src/ios/*` đúng yêu cầu người dùng ("app battu gốc không phải phần game").
- **Chunk dữ liệu cổ kinh `engine-daozang-*.js` (~6.09 MB raw / 2.41 MB gzip):** Thuộc phạm vi dữ liệu `src/engine/*` (nạp tách chunk khi cần), không sửa đổi trong đợt nâng cấp đồ họa này.
- **Tệp raster cũ `public/hero-art.webp` và `public/icons/*.webp`:** Vẫn giữ nguyên trong `public/` để tránh xóa file ngoài phạm vi đăng ký hoặc ảnh hưởng các trang tĩnh khác; giao diện Bát Tự chính đã chuyển sang 100% SVG vector nên không còn tải các tệp này.
- **Thời gian phân tích ~1.2–1.6s trên máy phát triển:** Phần lớn thời gian còn lại (~1s) thuộc về tính toán thuần túy của engine `analyze()` + 10 thẻ lõi trên màn đầu (`renderReasoningChains`, `renderDailyCapsule`, `renderSynthesis`, `renderPillars`); có thể rút tiếp xuống <400ms trong tương lai nếu chuyển tính toán nặng sang Web Worker (thuộc phạm vi `src/engine/*`).
