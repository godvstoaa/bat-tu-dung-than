# Thiết kế & Kiểm định Tối ưu UI/UX Phần Giải Mệnh AI (App Bát Tự Gốc)

> **Ngày hoàn thành:** 27/11/2026  
> **Nhánh / Worktree:** `feat/battu-ai-chat-ux` (tách từ `feat/battu-app-gfx`)  
> **Phạm vi:** Giao diện & trải nghiệm người dùng của trợ lý **Giải Mệnh AI** trên app Bát Tự gốc (`#ai-fab`, `#ai-popup`, `#ai-modal`) — không đụng `src/game/*`, `src/engine/ai.js` (chính sách LLM/prompt), `worker/*`, `src/ios/*`, `package.json`.

---

## 1. Vấn đề trước nâng cấp

Qua rà soát mã nguồn (`index.html`, `src/style.css`, `src/main.js`) và ảnh chụp thực tế bản cũ (`output/battu-app-gfx-2026-11-27/desktop-07-ai-popup.png`), cửa sổ Giải Mệnh AI tồn tại 6 điểm nghẽn trải nghiệm:

1. **Khung đọc chật hẹp trên Desktop (`410×570px`):** Các bài luận Bát Tự dài (400–900 chữ) khó đọc, không có chế độ mở rộng khung đọc.
2. **Thiếu ngữ cảnh lá số đang luận & báo lỗi thô khi chưa lập lá số:** Người dùng không thấy lá số nào đang được AI đọc; khi chưa nhập ngày sinh, bấm hỏi chỉ hiện dòng text khô cứng thay vì nút hành động 1 chạm.
3. **Màn hình chào đơn điệu & dải 14 chip bị cắt lửng:** Dải cuộn ngang 14 chip ngay trên đầu cắt ngang chữ (`💰 Khi nào p`), chiếm chiều cao và biến mất vĩnh viễn sau 1 lần bấm.
4. **Ô nhập 1 dòng & phản hồi chờ đơn sơ:** `<input type="text">` cắt ngang câu hỏi dài; trạng thái chờ chỉ là dòng chữ xám nghiêng; không có nút thử lại khi mạng gián đoạn; bấm *Chat mới* để lại màn hình trống rỗng.
5. **Định dạng Markdown & badge Neo chưa sạch:** `white-space: pre-wrap` làm phình khoảng trống quanh danh sách/tiêu đề; badge Neo dùng inline style cứng và để lọt chuỗi nội bộ admin (`bấm «⚠» trong admin xem phân tích`) ra người dùng cuối.
6. **Modal cài đặt (`#ai-modal`) mang tính kỹ thuật cao:** Hiển thị checkbox mặc định cỡ nhỏ cùng toàn bộ ô `Endpoint`/`API Key`/`Model` ngay từ đầu thay vì nút gạt rõ ràng + phần nâng cao thu gọn.

---

## 2. Kiến trúc giải pháp & Các thay đổi chính

### 2.1. Module giao diện thuần `src/ui/ai-chat-ui.js` (Mới)
- `getMasterCrestSvg(isLow)`: Huy hiệu ấn triện vector SVG gọn nhẹ (`解` cho *Giải Mệnh* nhũ vàng, `改` cho *Nghịch Thiên Cải Mệnh* chu sa).
- `extractChartSnapshot(result, helpers)` & `renderChartContextHtml(result, helpers)`: Thanh ngữ cảnh `#ai-chart-ctx` hiển thị `ĐANG LUẬN · Ngày sinh · Nhật Chủ · Dụng Thần · Điểm/100`, hoặc thanh hướng dẫn 1 chạm (`✨ Thử lá số mẫu` / `📝 Nhập ngày sinh`) khi chưa lập lá số.
- `renderWelcomeCardHtml(...)`: Thẻ chào thân thiện thích ứng 3 ngữ cảnh (*Giải Mệnh*, *Nghịch Thiên Cải Mệnh*, *Trợ lý Nghiên cứu EDU/iOS*) kèm lưới **4 nhóm gợi ý khởi đầu (2×2)** rõ ràng, đầy đủ mô tả.
- `formatAiMarkdown(rawText)`: Trình kết xuất Markdown an toàn XSS (escape HTML trước 100%), sinh cấu trúc sạch `<p>`, `<h4>`/`<h5>`, `<ul>`, `<ol>`, `<blockquote>`, `<hr>`, `<strong>`, `<em>`, `<code>` — tách hẳn `pre-wrap` khỏi bài trả lời đã hoàn tất.
- `renderThinkingHtml(phaseText)`: Hiệu ứng chờ 3 hạt khí GPU-only (`transform`/`opacity`, tự gỡ khỏi DOM khi xong).
- `buildNeoBadgeNodes(neo)`: Pill đối chiếu lá số dùng token CSS theo theme, loại bỏ chuỗi admin nội bộ.
- `renderErrorCardHtml(...)`: Thẻ lỗi/tạm dừng kèm nút 1 chạm **↻ Thử lại** và **⚙ Kiểm tra cài đặt**.

### 2.2. Nâng cấp `index.html`, `src/style.css`, `src/main.js`
- **Chế độ Đọc Rộng (Desktop Reading Drawer):** Nút `⤢`/`⤡` (`#ai-popup-expand`) mở rộng khung từ `444×630px` lên `720px × min(84dvh, 780px)` kèm nền mờ tĩnh `#ai-popup-backdrop` (`0` `backdrop-filter`).
- **Ngăn gợi ý 14 chủ đề mở/đóng mọi lúc:** Nút `💡 Gợi ý` (`#ai-suggest-toggle`) nằm cùng hàng với bộ chọn giọng luận (`💖 Gần gũi | ⚖️ Cân bằng | 🎓 Chuyên gia`) mở ngăn 14 chip xếp nhiều hàng không cắt chữ, có thể gọi lại bất kỳ lúc nào trong hội thoại.
- **Composer đa dòng tự giãn:** Chuyển `#question` sang `<textarea rows="1">` tự giãn tối đa `112px` (`Enter` gửi, `Shift+Enter` xuống dòng), trải trọn chiều ngang trên cả Desktop, Expanded và Mobile `390px`.
- **Hoàn thiện tương tác:** Nút nổi `↓ Tin mới nhất` neo góc phải dưới (chỉ hiện khi đã có tin nhắn và người dùng cuộn lên), bấm `Chat mới` khôi phục thẻ chào, phím `Escape` đóng modal hoặc popup, nút `#ntcm-goto` dùng `openAIPopup()` đồng bộ trạng thái FAB và ngữ cảnh lá số.
- **Modal cài đặt thân thiện:** Nút gạt toggle switch cho `#cfg-enabled`, khối `<details id="ai-cfg-advanced">` thu gọn 3 ô `Endpoint`/`API Key`/`Model` (tự mở khi chọn `custom` hoặc đã có API key), giữ 100% DOM ID `#cfg-*`.
- **Di động `390×844`:** Bottom-sheet có thanh kéo đầu thẻ, ẩn nút expand desktop, vùng chạm nút gửi/thẻ gợi ý đạt `>= 40–44px`, font nhập `16px` chống auto-zoom iOS, `0px` tràn ngang.

---

## 3. Kết quả kiểm định thực nghiệm (RTX 4070 D3D11)

| Cổng kiểm định | Kết quả | Chỉ số đo được |
|---|---|---|
| `node test-eastern-theme.mjs` | **PASS** | 5 theme `木火土金水` chuẩn, 0 màu neon Material |
| `npm run build` (`vite build`) | **PASS** | Build sạch `12.3s`; `index-*.css` `123.65 kB` (`24.73 kB` gzip) |
| `node scripts/test-ai-chat-ux.mjs` | **PASS (8/8)** | Unit XSS/Markdown PASS; Desktop `444px → 720px`; 5 theme WCAG AAA `>= 7.0:1`; Mobile `390×844` `0px` overflow, input `16px`, starter `>= 44px`; `0` `backdrop-filter`; `0` console/page errors |
| `node scripts/test-battu-gfx.mjs` | **PASS (39/39)** | Desktop analyze `1731ms`, Mobile `1624ms`, scroll `60 FPS / 0 jank`, `0` console errors |
| `npm run build:ios && npm run verify:ios` | **PASS** | Bản iOS nghiên cứu build & verify xanh |
| `npm test` (`selftest.mjs`) | **PASS** | Toàn bộ hồi quy engine + `localStorage` try/catch guard xanh |

Ảnh kiểm định lưu tại `output/ai-giai-menh-ux-2026-11-27/ai-01..ai-08-*.png` và đã được soi trực tiếp từng ảnh (qua 2 vòng sửa: loại bỏ `[object Object]` ở Nhật Chủ, gỡ onboarding trùng, sửa cờ `/u` regex emoji, mở rộng `.ask-box` full width và rút gọn placeholder 1 dòng cho màn `390px`).

---

## 4. Chưa đạt / chưa làm (Ghi nhận trung thực)

- **Chưa kiểm trực tiếp streaming token mạng thật tới LLM production:** Môi trường kiểm định cục bộ không gọi API trả phí thật; `scripts/test-ai-chat-ux.mjs` kiểm nghiệm đầy đủ luồng NLG cục bộ + endpoint `/zai/api/paas/v4/chat/completions` mô phỏng phản hồi nhanh. Hiệu ứng suy luận 3 hạt (`ai-thinking`) đã được kiểm qua unit test và cấu trúc CSS, chưa quay video tốc độ chậm trên luồng SSE chậm thực tế của server production.
- **Chưa sửa `src/engine/ai.js`:** Theo ranh giới `WORK_RULES.md` §3, toàn bộ prompt/token/model/routing của AI engine được giữ nguyên; các tối ưu lần này tập trung 100% ở lớp giao diện, định dạng và trải nghiệm tương tác phía client.
- **Chưa deploy lên Cloudflare production:** Tuân thủ quy trình không tự deploy khi chưa có lệnh từ người dùng (nhánh Game Đợt 3 vẫn đang chạy song song).
