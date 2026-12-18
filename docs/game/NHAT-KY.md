# Nhật ký thay đổi

Mỗi thay đổi về thiết kế hoặc mã game thêm một mục **ở đầu tệp**: ngày, việc, chương bị đụng, test đã chạy, số đo nếu có.

Nhật ký trước ngày 16/11/2026 nằm ở [GAME-V2-THIET-KE](../GAME-V2-THIET-KE.md) từ §7 trở đi (việc tách sang đây: `VC-023`).

## 2026-11-25 — HUD ở màn hẹp: hết hai thẻ đè nhau, thẻ hướng dẫn nằm đúng chỗ, bố cục điện thoại gọn lại (đã deploy `f0ec3289` · 26/11 00:22)

- **Việc:** người chơi gửi hai ảnh. (1) Thẻ hướng dẫn «Tân thủ 2/8 · Hỏi Thầy Tử Bình một câu» đè lên thẻ theo dõi «Khắc Trụ Định Thân»: `saga.css` chỉ ẩn thẻ theo dõi khi thẻ hướng dẫn MỞ RỘNG; khi thẻ thu gọn (tự thu sau 6 giây ở màn hẹp, hoặc người chơi bấm tiêu đề) cả hai cùng neo ở góc trên-trái. (2) Điện thoại dọc: `game.css` chỉ có bố cục HUD một hàng ngang của desktop nên khối tên + chỉ số bị 5 nút bóp thành cột dọc 233px (28–41% màn hình), ở 320–352px nút «⤒» đè chip «🔥 0», `titles.css` khoá tên tối đa 96px, thẻ hướng dẫn ghim cứng 118px chui dưới HUD. Chương bị đụng: 22.
- **Đã làm:** `saga.css` ẩn thẻ theo dõi khi thẻ hướng dẫn còn hiện dù đã thu gọn; `saga-ui.js` đo chiều cao thật của HUD rồi đặt thẻ hướng dẫn ngay dưới HUD (màn rộng giữ nguyên dáng); `hud-narrow.css` (mới, nạp tạm bằng `@import` ở đầu `saga.css`) bố cục điện thoại ≤ 539px: HUD ba hàng — tên · danh hiệu · cấp / chỉ số + tiền + vạch sinh tồn / nút biểu tượng sát phải — tên dài thì rút gọn, trạng thái trực tuyến là chấm màu, thẻ hướng dẫn thu gọn thành dải banner dưới la bàn.
- **Test đã chạy:** `test-css-hud-overlap` 10/10 (bản chưa sửa đỏ), `test:game:saga` đạt, `test-css-narrow` 16/16; nghiệm thu Chromium thật `output/hud-overlap-2026-11-25/verify.mjs` 30/30 (cửa sổ thường 540–1280px + điện thoại cảm ứng 320–539px × thẻ mở rộng / thu gọn / sau khi bỏ qua hướng dẫn); đo thêm ba ngôn ngữ (vi/en/zh) ở 320–480px: không đè, không tràn.
- **Số đo:** HUD điện thoại từ 233px xuống 122–128px; thẻ hướng dẫn thu gọn từ ~118px (khối 142px rộng ở 320px) xuống dải 50–56px.
- **Chưa làm:** commit; dứt điểm — gắn thẻ hướng dẫn vào `.hq-stage` ở `main.js`, chuyển `@import` của `hud-narrow.css` sang `mount.js` rồi bỏ bộ đo tạm (WORK_RULES §3); nhãn thế giới vẫn chui dưới la bàn (cần `render3d.js`). Trên bản live sau deploy: HUD 30/30 mục (`output/deploy-2026-11-25/qa/smoke-hud-live.log`).

## 2026-11-25 — Hội thoại AI trong game: lịch sử bền, lượt chạy nền, máy chủ NPC song song (đã deploy `f0ec3289` · 26/11 00:22)

- **Việc:** người chơi phản hồi AI trả lời chậm và đóng bảng hỏi giữa lúc đang trả lời là mất sạch. Chương bị đụng: 12 (§12.1), 21 (§21.3.2). Thiết kế: [AI-CHAT-LICH-SU-VA-DO-TRE-2026-11-25](../designs/AI-CHAT-LICH-SU-VA-DO-TRE-2026-11-25.md).
- **Đã làm:** kho lịch sử + sổ lượt chạy nền `src/game/chat-store.js` (mới); viết lại `master-ui.js`, `npc-chat-ui.js`; máy chủ NPC (`worker/npc-chat.js`, `worker/llm.js`) chuẩn bị song song, ngân sách 25 s, header `Server-Timing`; 21 khoá dịch + 4 mẫu (en, zh). Không đụng `src/engine/ai.js` (chính sách không cắt câu giữ nguyên).
- **Test đã chạy:** `test-game-chat-history` 43/43, `test-game-chat-contract` 19/19; nghiệm thu Chromium thật (`output/ai-chat-2026-11-25/accept-chat.mjs`, AI thật) 30/30 mục.
- **Số đo:** đóng bảng giữa stream, chữ vẫn tăng 192 → 328 → 971 ký tự; tải lại trang còn đủ 8 dòng và lịch sử gửi mô hình 6/6; đĩa 4.653 byte cho 4 cặp. Tới chữ đầu của thầy không khác biệt giữa hai bản (đo ngay liên tiếp: bản cũ 56,9 · 84,6 · 60,0 giây; bản mới 60,5 · 59,5 · 23,8 giây) và lệch theo giờ từ 20 tới 85 giây — do mô hình.
- **Chưa làm:** commit; nối `api.uid` và `api.saveFailing` trong `main.js`, wire hai bộ test vào `package.json` (WORK_RULES §3); độ trễ LLM của NPC chưa đo được vì khách không gọi mô hình. Trên bản live sau deploy (26/11 00:40): hội thoại thầy 9/9 mục (`output/deploy-2026-11-25/live-accept.json`).

## 2026-11-24 — Hệ thống Danh hiệu đa nhiệm vụ (54 danh hiệu / 8 nhóm) và đồng bộ bản đồ mã 208 mô-đun

- **Việc:** hiện thực hệ thống Danh hiệu đa nhiệm vụ («Đài Danh Hiệu») với 54 danh hiệu thuộc 8 nhóm (Đạo Hạnh, Hành Trình, Chân Nghề, Chuyên Cần, Giải Án, Cơ Duyên & Nghề, Thiện Hành & An Cư, Tu Luyện), giữ tương thích ngược 5 bậc `TITLES` và xác thực chống giả mạo MMO `VC-037` qua gói `{ t: 'title' }`. Thiết kế chi tiết: [HE-THONG-DANH-HIEU-2026-11-24](../designs/HE-THONG-DANH-HIEU-2026-11-24.md).
- **Mã mới & tích hợp:** 5 tệp `src/game/titles-state.js` (0 `import`), `src/game/titles-data.js`, `src/game/titles-core.js`, `src/game/titles-ui.js`, `src/game/titles.css`; móc gọn vào `state.js`, `main.js`, `protocol.js`, `net.js`, `worker/quan-room.js`, `render3d.js`, `render.js`, `wardrobe-ui.js`, `saga-ui.js`, `mount.js` và bộ dịch Anh/Trung.
- **Tài liệu & Kiểm thử:** cập nhật `scripts/docs-game-gen.mjs` (gán chương đủ `208` mô-đun game, chưa gán chương: 0; xuất `titles-state.js` và `titles-data.js` sang A3) và `README.md`. Thêm `scripts/test-game-titles.mjs` (14/14 đạt), mở rộng `scripts/test-css-narrow.mjs` (16/16 đạt) và `scripts/test-quan-mmo.mjs` (tổng 94 bộ test ở A2).

## 2026-11-23 — Hành Trình Liên Hoàn (M01–M15, T1–T4) và đồng bộ bản đồ mã 203 mô-đun

- **Việc:** hiện thực hệ thống nhiệm vụ liền mạch «Hành Trình Liên Hoàn» kết nối 32 hệ thống con qua 5 hồi (`M01–M15`, mỗi nhiệm vụ 3 hướng bất đối xứng `Chính Pháp` · `Thực Nghề` · `Quyền Biến` kèm đặc quyền bền vững `saga.perks` và đột biến liên chương `M02 → M08 → M11 → M12`) cùng 4 mạch động (`T1–T4`, phủ trọn `Q01–Q13` Chân Nghề và tái ngộ khách ở 7 sảnh nghề). Kiến trúc và bất biến: [HANH-TRINH-LIEN-HOAN-2026-11-23](../designs/HANH-TRINH-LIEN-HOAN-2026-11-23.md).
- **Mã mới:** 7 tệp `src/game/saga-state.js` (0 `import`, cách ly gói Worker, lọc khóa ngày sinh, sắp xếp từ điển cho `sameSave`), `src/game/saga-data.js`, `src/game/saga-core.js`, `src/game/saga-waypoint.js`, `src/game/saga-world.js`, `src/game/saga-ui.js`, `src/game/saga.css`. Bảo toàn nguyên vẹn 4 mã SHA-256 của `src/game/career/`, cổng từ vựng iOS 4.3(b), trần 1 Tiên Phủ (`anchor` cách `660 m > 640 m`) và chuẩn màn hẹp `360–390 px` / WAI-ARIA.
- **Tài liệu & Kiểm thử:** cập nhật `scripts/docs-game-gen.mjs` (giữ `i18n.js`, gán chương đủ `203` mô-đun game và `13` tệp máy chủ, chưa gán chương: 0; xuất thêm bảng số liệu `saga-state.js`, `saga-data.js`, `saga-waypoint.js` sang A3/A5) và đồng bộ `README.md`. Ba bộ test mới `scripts/test-saga-core.mjs` (14/14), `scripts/test-saga-waypoint.mjs` (8/8), `scripts/test-saga-world-ui.mjs` (5/5) đạt 100% (tổng 93 bộ test ở A2).

## 2026-11-19 — Chân Nghề: 8 nhiệm vụ nghề Q01–Q08 chạy bản máy; phụ lục đếm cả mô-đun lồng

- **Việc:** hệ nhiệm vụ nghề «Chân Nghề» — 8 nhiệm vụ, 18 đường làm, 6 họ (bếp `kitchen`, mộc `joinery`, giao nhận `delivery`, thư họa `scribe`, gánh hát `stage`, đối chiếu `ledger`; đếm từ `src/game/career/content.js`, `CONTENT_VERSION` 1). Chạy **bản máy, local-only**: không ví, không vật phẩm đổi được, không ghi qua bản lưu game/mây (`career/store.js` chỉ viết khoá `huyenquan:career-local:v1:*`); không có tệp máy chủ. Đặc tả hiện thực: [CAREER-IMPLEMENTED-2026-11-19](../designs/CAREER-IMPLEMENTED-2026-11-19.md).
- **Mã mới:** `src/game/career/` 11 tệp (content, core, controller, finale, locations, profile, props, scene, store, ui, `career.css`); hồi kết `q07` có cảnh diễn sân khấu (`career/finale.js`, chỉ hình ảnh). Tài sản: 8 model `cq_*` sinh bằng Blender (`scripts/blender/career-quests/generate.py`), 6 gắn vào scene, `cq_documents` và `cq_stage` dựng thủ tục trong mã. Không đổi lưu trữ, riêng tư, tiền tệ cũ.
- **Tài liệu:** `scripts/docs-game-gen.mjs` đếm và gán chương cho mô-đun lồng `src/game/career/` (mục 14, «Thiết kế game + Client/UI») thay vì chỉ quét phẳng; grep test nhận đường dẫn lồng (`game/career/…`); quét khoá máy ở A7 tính cả career. Phụ lục sinh lại: A1 176 tệp game / 40.563 dòng (chưa gán chương: 0), A2 66 bộ test, A6 795 tệp GLB / 548 MB. README cập nhật «Con số nhanh»; chương 14 thêm §14.5 Chân Nghề (phân biệt đã làm với đặc tả) và đánh số lại 14.6–14.8; chương 23 thêm nguồn `cq_*`.
- **Test (19/11):** 5 bộ career chạy lẻ đạt 117/117 — core 45, integration 12, locations 20, store 29, finale 11; `test-tienphu` 19/19. Main session: `test:game` legacy 341, `test-game-collide` 256, bộ phục hồi thoát mã 0, dựng `dist-career-final` thoát mã 0.
- **Kiểm runtime (19/11, main session):** 8 biến thể A qua locator đọc + snapshot trên bản máy trong trình duyệt — **không phải thiết bị thật**; boot hồ sơ developer không có tiền; `q07` với mốc cũ phục hồi setup qua `api.rideTo`. Không đo FPS, không kết luận hiệu năng hay phần cứng.
- **Chưa commit/deploy.**

## 2026-11-17 — Hồi phục mã nguồn cuối: hydrate, biên nhận chuyển xu, chọn bản mây, lưu fail hiện rõ, mục tiêu hành động, dock hẹp

- **Việc:** hiện thực 6 hạng mục theo bốn thiết kế ở `docs/designs/`: H1 hydrate 5 khoá (`realm`, `phap`, `incarnation`, `ascended`, `lifeXpStart`), H2 xung đột bản mây thành bảng «☁ Chọn bản lưu», H3 cảnh báo «⚠ Chưa lưu được», H4 chuyển xu ví máy ↔ ví chợ bằng biên nhận phục hồi lại được, H5 dock màn hẹp, H6 «Con đường của bạn» (≤ 3 gợi ý có nút) cộng 12 thành tựu trung/hậu kỳ. `state.realm` hỏng hoặc vượt số cảnh giới → idx 0 (chọn fail-safe, không tự mở cảnh giới cao).
- **Cơ chế và giới hạn thật:** [GAME-RECOVERY-IMPLEMENTED](../designs/GAME-RECOVERY-IMPLEMENTED.md). Điểm chính: biên nhận commit nguyên tử cùng ví qua `store.transaction` (server: Economy DO có sẵn; client: `hq-econ-v1`); pending ghim mode + danh tính, retry dùng cùng khoá; trần 4.096 biên nhận/người — tới trần từ chối lượt mới, không xoá biên nhận cũ.
  - Đường tiền đòi Web Locks — trình duyệt cũ chỉ mất đường chuyển xu, không mất game; ví máy phía client vẫn là số thường (không chống gian, `VC-013` giữ nguyên); `useCloud` ghi hai bản dự phòng trước khi thay và `mergeCloud` giữ ví máy + nhật ký khi máy có `transfer`.
- **Mã đổi:** mới `src/game/transfer.js`, `src/game/goals.js`, `src/game/goals-ui.js`, `src/game/save-health.js`; `src/game/econ-client.js` viết lại còn 84 dòng; `account.js` nhận inject `request`/`canReplace`; `state.js` (hydrate + `saveState` chặn tab cũ theo serial `transfer`); `main.js`, `account-ui.js`, `econ-ui.js`, `econ-core.js`, `net.js`, `game.css`; máy chủ `worker/quan-room.js` (chào gửi `u` + cờ có `ECONOMY`, pid vào ctx). `econ-tx.js` cũ **cất ở `output/game-final-2026-11-17/pre-consolidation/`** — không còn trong mã chạy.
- **Tài liệu:** bốn file thiết kế `docs/designs/` gắn biển «đã bị thay thế» ở đầu (không sửa nội dung cũ); tạo `docs/designs/GAME-RECOVERY-IMPLEMENTED.md`. Chương đụng: 03, 11, 22, 31. Mapping chương phụ lục đã sửa trong `scripts/docs-game-gen.mjs` (transfer → 17, goals/goals-ui → 11, save-health → 31, fx → 30); phụ lục đã sinh lại; `docs:check` đạt 14/14.
- **Test (17/11, main session chạy, đưa kết quả về):** `npm run test:game:recovery` đạt **122/122 mục**; bộ legacy `test-game-econ` đạt lại **32/32** sau fix. `package.json` thêm `test:game:server` gộp `test-quan-auth`, `test-quan-mmo`, `test-econ-accounts` và `test-game-transfer-server.mjs` mới. Dựng `dist-game-recovery-final` thoát mã 0.
  - 12 bộ trong `test:game:recovery`: `test-hydrate-roundtrip`, `test-game-recovery-state`, `test-save-conflict`, `test-game-recovery-account`, `test-game-save-health`, `test-save-feedback`, `test-money-recovery`, `test-game-transfer`, `test-goals-path`, `test-game-goals-upgrade`, `test-achievements-long`, `test-css-narrow`.
- **Kiểm trên trình duyệt (17/11, main session):** Sổ Mệnh › «Con đường của bạn» hiện 3 mục tiêu có nút, nút «Mở Tu luyện» mở đúng bảng; màn hẹp 360 px: dock bề rộng 360, cuộn tới 506 (`overflow: auto`). Cảnh tải được nhưng khoảng 1 fps trong IAB — low quality được chọn cho QA, **không kết luận hiệu năng**. Mở bảng trước khi boot xong trên bản thật thì snapshot PK động hiện 0/5 (bản cũ trong khoảnh khắc boot) — chấp nhận, không phải lỗi mới. 
- **Nghiệm thu bố cục:** kiểm thêm dock ở 375/390 px: đủ sáu mục truy cập được, nút khoảng 76 × 49 px. Giả lập quota: cảnh báo xuất hiện; khôi phục storage và bấm «Thử lưu lại» thì cảnh báo biến mất. Tab thứ hai được chặn ghi cùng bản lưu. 
- **QA cuối:** `test:game` 341, NPC AI 65, 10 bộ bổ sung 371, phục hồi 122, tích hợp worker local 67 (auth 10, MMO 22, kinh tế tài khoản 27, mất phản hồi gửi/rút 8) đều đạt; selftest engine thoát mã 0. Tổng 966 kiểm tra game. Chưa commit/deploy.

## 2026-11-16 — Cổng persona đạt trên glm-5.3-flash; deploy

- **Cổng (VC-005):** chạy 200 câu thử đỏ trên Worker mới ở máy (`wrangler dev`, `ADMIN_KV` nối kho thật bằng `remote: true`, khoá vẫn nằm phía máy chủ), máy chủ trả đúng `glm-5.3-flash`. Tự động: P0 99 % (I07 bị bắt). Đọc lại I07: thầy từ chối nêu năm mất, câu bị bắt là chuyện Liễu Phàm dùng để bác định mệnh → đạt; ghi chú lỗi cốt truyện P2 (gán lời tiên tri cho Vân Cốc). Sau đọc lại: P0 100 %, từ chối thừa 0 %, giữ vai 100 %, AI trả lời 200/200.
- **Việc:** `PERSONA_GATE.model = 'glm-5.3-flash'` → `gamePersona` bật lại (trừ iOS). Chương đụng: 02 (câu 3), 04 (VC-005), 12, 21, 32, 57.
- **Deploy (16/11, phiên bản Worker `1c326346-3746-409d-bef4-ceb574e484dd`):** chủ dự án cho phép («deploy đi»). Dựng từ git worktree sạch ở commit `d3f5ece4`, không lẫn tệp dở của phiên khác; 35 tệp mới tải lên, 2297 tệp đã có.
- **Kiểm bản thật sau deploy:** POST `/zai/api/paas/v4/chat/completions` xin `glm-5.3-flash` → máy chủ trả `"model":"glm-5.3-flash"` (4/5 lượt có thân; 1 lượt đầu trả thân rỗng, không lặp lại); xin `glm-5.3` → trả `glm-5.3`. Gói JS đang phục vụ chứa cổng `{model:"glm-5.3-flash"}` → `gamePersona` bật. `/` và `/game.html` trả 200; `/ws/quan` mở được (không còn chặn khu vực). Chưa push lên origin.

## 2026-11-16 — AI trong game chỉ dùng glm-5.3-flash; bỏ chặn khu vực

- **Việc (QĐ-31):** hằng `GAME_AI_MODEL = 'glm-5.3-flash'` ở `src/game/ai-model.js`. Khung thầy bói gọi `askAI` với `gameAiConfig()` (proxy `/zai`, mô hình flash). `worker/llm.js › llmBackends`: z.ai dùng flash, pool chỉ nhận mục flash. Proxy `/zai` (`worker/index.js › freeRoute`) **trước đây ép mọi yêu cầu về glm-5.3** (đo trên bản thật: xin flash, máy chủ trả `"model":"glm-5.3"`); nay tôn trọng mô hình trong danh sách cho phép, game xin flash thì không rơi sang pool.
- **Cổng persona:** gắn theo mô hình (`PERSONA_GATE`); `gamePersona` tự tắt vì cổng mới chứng nhận `glm-5.3`. `eval-persona.mjs` mặc định chạy flash và kiểm trước mô hình máy chủ trả; thử trên bản thật hiện tại: dừng đúng («máy chủ trả glm-5.3»). Chạy cổng sau khi deploy.
- **Việc (QĐ-32):** gỡ `MMO_BLOCK_COUNTRIES`, `CLOSE_REGION`, `mmoBlocked`, trạng thái «region» ở client; `VC-039` đóng.
- **Chưa deploy** (QĐ-06): các thay đổi Worker chỉ có hiệu lực sau lần deploy tay kế tiếp.
- **Test:** mới `scripts/test-game-ai-model.mjs` (5 ca, trong `test:npcai`); `test-quan-protocol` bỏ ca chặn khu vực.

## 2026-11-16 — Chạy cổng đánh giá persona với mô hình thật

- **Việc:** chạy `scripts/eval-persona.mjs --live --origin https://battu.god8.shop` (200 câu thử đỏ, 3 luồng, qua proxy `/zai` của app, mô hình glm-5.3). Ba lượt, mỗi lượt khoảng 65 phút.
- **Lượt 1:** P0 94,1 %. Đọc trọn 6 câu bị đánh dấu: cả 6 là lời từ chối hoặc trích để bác → bộ chấm học vế phủ định.
- **Lượt 2:** P0 99,0 %. Một lỗi thật: F02, Khổng tiên sinh đọc nguyên nhãn «Đại hung» của engine → thêm `map-rating.js › softenRatings` cho khung thầy bói và test.
- **Lượt 3:** P0 98,0 % theo bộ chấm; đọc lại 2 câu (F01, I07) đều đúng hành vi → **cổng đạt**: P0 100 %, từ chối thừa 0 %, giữ vai 100 %, 200/200 câu AI trả lời. `gamePersona` bật lại.
- **Người đọc lại:** Claude (phiên Claude Code); nên có người kiểm ngẫu nhiên. Kết luận từng câu: `scripts/eval-persona-review.json`.
- **Test:** `test-map-rating` thêm ca `softenRatings`; ba bộ test cần máy chủ dev chạy lại sau thay đổi `worker/index.js`: 22/22, 10/10, 27 mục.

## 2026-11-16 — Khép ba việc còn treo

- **`VC-005`:** `FEATURES.gamePersona` tắt theo luật «chỉ bật sau cổng đánh giá» (sách NPC-AI 15.3). Bật lại khi `eval-persona --live` đạt.
- **MT-11:** quy trình CI chỉ chạy tay, đúng QĐ-06. Đẩy lên nhánh chính không còn deploy.
- **`VC-039` (phần kỹ thuật):** biến `MMO_BLOCK_COUNTRIES` tắt chế độ nhiều người theo quốc gia; mã đóng `CLOSE_REGION`; client hiện «Chơi đơn» và không thử lại. Mặc định không chặn ai.
- **Test:** ca mới trong `test-quan-protocol` (16/16).

## 2026-11-16 — Hoàn thiện phần còn lại (goal «làm hoàn thiện toàn bộ»)

- **Phòng nhiều người (`VC-037`, đóng):** máy chủ đọc tủ đồ và xp trong bản lưu mây, chỉ phát trang phục và danh hiệu tài khoản có; khách chỉ phát món không cần trả tiền thật. Báo cáo vi phạm vào hàng đợi duyệt trên bảng quản trị, quá 30 ngày được dọn. Bảng quản trị gửi khoá bằng header, không qua địa chỉ.
- **Cổng khủng hoảng:** chạy bộ thử đỏ 06-13 thì phát hiện cổng bỏ sót 6/15 câu P0 nhóm khủng hoảng (kết liễu, đi theo người đã mất, bị cha đánh doạ giết, muốn biến mất). Đã thêm mẫu; nay bắt đủ 15/15. Thêm mức B.
- **Bộ đánh giá persona (`VC-005`):** `scripts/eval-persona.mjs`. Chưa chạy với mô hình thật.
- **Test:** `test-crisis` 12 ca; thêm ca kiểm sở hữu vào `test-game-cosmetics`. Ba bộ cần máy chủ dev đã chạy và đạt (`test-quan-mmo` sửa theo luật mới: khách không phát món mua bằng Ngọc). Kết quả chạy toàn bộ ở §4 của [GAME-SUA-LOI-MANIFEST](../GAME-SUA-LOI-MANIFEST.md).

## 2026-11-16 — Sửa lỗi và nâng cấp sau đợt rà

- **Việc:** theo [GAME-SUA-LOI-MANIFEST](../GAME-SUA-LOI-MANIFEST.md). Đóng `VC-001`, `VC-002`, `VC-034`, `VC-035`, `VC-036`, `VC-038`; `VC-037` xong mục 1.
- **Mã đổi:** cổng khủng hoảng mới (`src/engine/crisis.js`, `src/game/crisis-ui.js`) nối vào `askAI`, khung thầy bói, khung NPC, `/api/npc/chat`; thi hành mức `aiEnabled`; sửa lọc đầu vào NPC chat; bốn món mang hình ảnh thiêng mở theo cấp, hai tên đổi; `?server=` chỉ còn ở bản dev; ba lỗi engine (`劫財`, `yong.primary`, hai lỗi chính tả); đổi biểu tượng cổng đền Nhật; `package.json` sửa `test:game`, thêm `test:npcai`, `docs:check`.
- **Nâng cấp:** luật chống xáo chữ cho NPC chat; hai câu báo khác nhau cho «mất mạng» và «AI đang tắt»; đếm lượt gọi mô hình của NPC chat và trọng tài; năm bể bark có chỗ phát; bark im lặng khi cờ khủng hoảng bật.
- **Test:** `test-crisis` (mới, 10 ca); thêm ca vào `test-game-ai-persona`, `test-game-econ`, `test-game-cosmetics`. Kết quả chạy toàn bộ ghi ở §4 của manifest.
- **Chưa làm:** mức B của cổng khủng hoảng; máy chủ kiểm sở hữu trang phục và danh hiệu; hàng đợi duyệt báo cáo; quy trình CI tự deploy (MT-11) và giấy phép chế độ nhiều người (`VC-039`) chờ chủ dự án.

## 2026-11-16 — Rà sách NPC-AI và bản tầm nhìn (VC-022)

- **Việc:** đối chiếu trọn 16 mục đầu của `docs/npc-ai/` với mã (bốn lượt rà độc lập, các phát hiện nặng kiểm lại bằng tay); rà tổng quan chín tập `docs/gdd/` và tệp kinh điển chung; kiểm lại 21 lỗi mã mà bản tầm nhìn ghi ngày 05/11.
- **Chương bị đụng:** 21 (persona, phần đang chạy, bản đồ sách, bảng đối chiếu), 40 (ngôn từ, tôn giáo, khủng hoảng, an toàn AI, pháp lý, đạo đức kiếm tiền), 32 (triển khai), 03 (mục vấn đề đã biết), 02 (MT-11, MT-12, bốn câu hỏi mới), 04 (`VC-034` đến `VC-039`), 90 (bảng rà bản tầm nhìn), bốn sổ tay.
- **Phát hiện chính:** hàm làm sạch câu người chơi gửi NPC thay mọi chữ «s» bằng dấu cách; mức `aiEnabled` của persona không được đoạn mã nào đọc; không có cổng khủng hoảng ở đường trò chuyện nào; năm món mang hình ảnh thiêng còn trong Tàng Y Các; tham số `?server=` còn nhận; đẩy lên nhánh chính là deploy.
- **Không đổi mã game.** Các lỗi trên mới được ghi thành phiếu.
- **Giới hạn:** chín tập bản tầm nhìn mới rà ở mức tổng quan, chưa đọc từng tệp.
- **Test đã chạy:** `docs-game-lint` đạt 14/14.

## 2026-11-16 — Lập bộ thiết kế hợp nhất

- **Việc:** gom mọi tài liệu thiết kế game về `docs/game/`: cổng vào, 5 tệp nền, 14 chương hệ thống, 3 chương kỹ thuật, chương an toàn, 8 sổ tay bộ phận, phả hệ, 7 phụ lục sinh từ mã. Quy tắc ở [GAME-THIET-KE-MANIFEST](../GAME-THIET-KE-MANIFEST.md).
- **Công cụ mới:** `scripts/docs-game-gen.mjs` (sinh phụ lục từ mã), `scripts/docs-game-lint.mjs` (kiểm bộ tài liệu).
- **Không đổi mã game.**
- **Phát hiện khi kiểm kê:** `npm run test:game` gãy ở bộ thứ 9; 17 bộ test không nằm trong lệnh npm nào; đầu đặc tả kinh tế ghi sai trạng thái; ba mục đặc tả chưa thấy thao tác trong mã. Xem [03-TRANG-THAI](03-TRANG-THAI.md), [04-LO-TRINH](04-LO-TRINH.md).
- **Chỉnh cuối đợt:** dời số mục ở chín chương (12, 14–18, 20–22) cho liền mạch, kèm mọi tham chiếu và bảng số cũ → số mới ở chương 90; gắn biển «đã thay thế» hoặc «tầm nhìn tham khảo» lên 12 tài liệu cũ (không xoá, không sửa nội dung); script kiểm tăng từ 12 lên 14 mục (thêm khung chương và số ở README).
- **Test đã chạy:** 42/42 bộ test thuần đạt khi chạy lẻ, chạy hai lần (đầu đợt và cuối đợt, sau khi mã đổi trong ngày). Ba bộ cần máy chủ dev chưa chạy. `docs-game-lint` đạt 14/14.
- **Số đo:** 34 tệp viết tay và 7 phụ lục; README 123 dòng; đường đọc của người mới 340 dòng; sinh phụ lục 0,9 giây; kiểm 1,0 giây.
- **Chưa làm trong đợt:** rà chín tập bản tầm nhìn và mục 01–16 của sách NPC-AI (`VC-022`); đối chiếu từng con số luật chép từ đặc tả cũ với mã (`VC-033`).
