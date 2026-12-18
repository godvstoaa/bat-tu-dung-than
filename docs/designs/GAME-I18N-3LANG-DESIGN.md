# Thiết kế Hệ thống Thuần Việt 100% & Đa Ngôn Ngữ 3 Thứ Tiếng (Tiếng Việt · English · 中文) cho Game Huyền Quán

- **Ngày hoàn tất:** 2026-11-23
- **Phạm vi:** Toàn bộ trò chơi (`game.html`, `src/game/**`, `worker/npc-chat.js`)
- **Bộ kiểm thử:** `scripts/test-game-i18n.mjs` (đã tích hợp vào `npm run test:game` và `npm run test:game:i18n`)

---

## 1. Mục tiêu & Nguyên tắc thiết kế

1. **Chế độ mặc định Tiếng Việt (`vi`) thuần Việt 100%:**
   - **0 ký tự ngoại ngữ** (Hán/CJK, Nhật, Hàn, Thái, Tạng, Nga, Hy Lạp, fullwidth) trên mọi bề mặt hiển thị: DOM, thuộc tính trợ năng (`title`, `aria-label`, `placeholder`, `alt`), thông báo nhanh, hộp thoại xác nhận, kết quả từ engine cổ học, và toàn bộ 21 tệp kết cấu chữ 3D/2D Canvas (biển cổng, hoành phi, quạt, bia đá, la bàn, bảng chợ, đạo cụ Chân Nghề, bản vẽ kiến trúc, bản đồ nhỏ).
   - **0 từ giao diện tiếng Anh lẫn lộn** (`Online`, `Offline`, `Email`, `WASD`, `Esc`, `Click`, `Panel`, `Engine`, `Checkpoint`, `VIP`, `NPC`, `AI`, `WebGL`, `GPU`, `fps`, `travertine`, `bonsai`, tên kiến trúc/thực vật ngoại ngữ).
   - Giữ nguyên khóa nội bộ (`'木'`, `'火'`, `'土'`, `'金'`, `'水'`, ID dữ liệu) và hợp đồng engine chung với `index.html` để không gây hồi quy.

2. **Tùy chọn 3 ngôn ngữ (`Tiếng Việt` · `English` · `中文`) chuyển tức thì không cần tải lại trang:**
   - **3 điểm truy cập:** Màn Cổng vào (`#hq-gate-lang`), nút trên thanh HUD (`#hq-lang`), và mục Cài đặt trong Sổ Mệnh (`openBook(..., 'cai')`).
   - **Lưu bền vững:** `localStorage['huyenquan:lang']` + `state.settings.lang`, hỗ trợ ghi đè qua truy vấn `?lang=vi|en|zh`.
   - **Tách gói lười (code splitting):** Mặc định `vi` chỉ tải lõi `i18n.js` (~19 KB gzip), không tốn bộ nhớ cho gói `en` (~262 KB gzip) hay `zh` (~260 KB gzip) trên iOS.

---

## 2. Kiến trúc mô-đun

| Mô-đun | Vai trò |
|---|---|
| `src/game/i18n.js` | Lõi điều phối: `initLang`, `setLang`, `getLang`, `getLocale`, `onLangChange`, `t`, `L`, `tx`, bộ tự động địa phương hóa DOM (`MutationObserver` + `WeakMap` lưu nguyên bản `vi` + khóa ngữ cảnh `data-hq-key` cho từ đồng âm như giới tính `Nam`), đăng ký vẽ lại Canvas 3D/2D bằng `WeakRef` (`registerCanvasRedraw`), và thành phần `createLangPicker`. |
| `src/game/i18n/terms.js` | Bảng thuật ngữ cổ học 3 ngôn ngữ (Ngũ Hành, 10 Thiên Can, 12 Địa Chi, 60 Hoa Giáp, 8 Quái, 24 Sơn, 24 Tiết Khí, 12 Trực, Thần Sát, Cách Cục, 64 Quẻ, 60 vị Thái Tuế Đại Tướng Quân, Hoàng Lịch Thông Thắng) + `replaceClassicalTerms` + màng lọc an toàn `cleanVi`. |
| `src/game/i18n/pack-en.js`, `pack-zh.js` | Gói ngôn ngữ tải lười hợp nhất bảng khớp chính xác (`exact`), mẫu có tham số (`patterns`: tiền tệ vàng/bạc/đồng/hào/xu, thời gian, Phúc Khí, Ngọc, cấp độ, địa danh, bói toán, kinh tế, Chân Nghề), và bộ dịch n-gram O(N) (`fallback`) không rò dấu tiếng Việt / chữ ngoại ngữ. |
| `src/game/i18n/en-ui.js`, `zh-ui.js` | Từ điển giao diện chính xác (~2.176 / 2.165 mục). |
| `src/game/i18n/en-world.js`, `zh-world.js` | Từ điển thế giới, vật phẩm, trang phục, miếu, thành thị, bất động sản, Tiên Phủ (2.726 mục song song). |
| `src/game/i18n/en-career.js`, `zh-career.js` | Từ điển trọn bộ hệ thống Chân Nghề Q01–Q13 và đạo cụ 3D (3.008 mục song song). |
| `src/game/i18n/en-lexicon.js`, `zh-lexicon.js` | Từ điển cụm từ & từ vựng dự phòng phủ 100% vốn từ trong `src/game/` và `src/engine/` (735 cụm từ + >3.160 từ đơn mỗi ngôn ngữ). |
| `src/game/names.js` | Sinh tên nhân vật ngẫu nhiên đúng 3 ngôn ngữ (`vi` / `en` / `zh`). |
| `src/game/master-ui.js`, `npc-chat-core.js`, `npc-chat-ui.js`, `worker/npc-chat.js` | Chuyển ngữ cảnh ngôn ngữ tới Thầy luận giải AI & hội thoại cư dân (kèm `cacheKey` phân biệt ngôn ngữ và chỉ bật `stripCJK` khi không phải `zh`). |

---

## 3. Đồng bộ Canvas 3D/2D & Vùng ngoại lệ

- Tất cả 21 tệp vẽ chữ lên Canvas 3D/2D (từ biển cổng `gates.js`, bảng hiệu `textures.js`, bia `heaven3d.js`/`landmarks.js`, quạt `accessories.js`, la bàn `batquai3d.js`, đạo cụ Chân Nghề `career/props.js`, đến bản đồ nhỏ `map-ui.js` và hồ sơ kiến trúc `estate-walk-ui.js`) đều đăng ký qua `registerCanvasRedraw(texture, drawFn)` để tự vẽ lại tức thì khi `setLang()` được gọi mà không cần dựng lại cảnh 3D.
- Những nút mang tên người chơi (`#hq-who` phần tên, tiêu đề Sổ Mệnh, nhãn tên nổi 3D trên đầu nhân vật) và chính thanh chọn ngôn ngữ (`[data-hq-lang-picker]`) được gắn `data-hq-no-i18n="1"` để tên riêng không bao giờ bị dịch nhầm.
- Các nhãn đồng âm (ví dụ `Nam` = giới tính nam vs hướng Nam) dùng `data-hq-key="gender.male"` để dịch chính xác tuyệt đối (`Nam` / `Male` / `男`).

---

## 4. Kiểm chứng

1. **Quét tĩnh & động 8.256 chuỗi hiển thị:** 0 ký tự ngoại ngữ trong `vi`, 0 dấu tiếng Việt & 0 chữ Hán trong `en`, 0 dấu tiếng Việt & 0 từ UI tiếng Anh trong `zh`.
2. **Kiểm thử tự động:** `npm run test:game` (gồm `test-game-i18n.mjs`), `test:game:career`, `test:game:recovery`, `test:npcai`, `test:mmo`, `npm test`, `npm run build` đều đạt 100%.
3. **Kiểm chứng trình duyệt thực tế (Playwright + kiểm tra ảnh trực quan):** Đã chạy trên bản build thực tế (`dist/game.html`) qua Cổng vào, Lễ lập mệnh, HUD 3D, Cài đặt, Địa điểm, Tàng Y Các, kiểm tra đổi ngôn ngữ tức thì `vi → en → zh → vi`, lưu `localStorage`, nạp lại trang và `?lang=en` với **0 lỗi console/page và 0 rò rỉ DOM**.
