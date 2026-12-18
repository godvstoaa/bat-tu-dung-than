# GAME-RECOVERY-IMPLEMENTED — phần hồi phục đã có trong mã (nguồn cuối)

> **Đây là tóm tắt mã đã viết**, đọc từ cây làm việc ngày 2026-11-17 (nhánh `main`, chưa commit). Mỗi câu cơ chế có chỗ dẫn trong `src/game/` hoặc `worker/`; không có câu nào viết theo lời hứa.
> **Kiểm đã chạy (17/11):** `npm run test:game:recovery` đạt **122/122 mục**; build `dist-game-recovery-final` thoát mã 0; kiểm tài liệu 14/14; tích hợp worker local 67 mục (tài khoản 10, MMO 22, kinh tế tài khoản 27, phục hồi gửi/rút 8) đều đạt. Tổng các nhóm game 966 kiểm tra đạt; selftest engine thoát mã 0. Kết quả chốt và giới hạn nằm ở [docs/game/NHAT-KY](../game/NHAT-KY.md) và [báo cáo bàn giao](../../output/game-final-2026-11-17/REPORT.md).
> Bốn file thiết kế cùng thư mục này (HYDRATE-CLOUD, MONEY-RECOVERY, SCOPE-REMAINING, UI-GOALS) là **thiết kế lập trước khi code**; phần đã thành mã liệt kê dưới đây, phần còn lại phải mở mã kiểm trước khi tin.

## 1. Hydrate và lưu trên máy (H1)

- Khung `createState` thêm 7 khoá: `realm`, `phap`, `incarnation`, `ascended`, `lifeXpStart`, `savedAt`, `transfer` — `src/game/state.js`.
- `hydrate` kiểm từng khoá khi đọc lại: `realm.idx` không phải số an toàn hoặc vượt `REALMS.length` → **0** (fail-safe chọn trước, ghi chú ngay trong mã: dữ liệu hỏng không tự mở cảnh giới cao nhất); tầng `phap` kẹp 0–3; `incarnation`/`ascended`/`lifeXpStart`/`savedAt` sai kiểu → null.
- `saveState` từ chối ghi khi serial `transfer` trên đĩa khác serial trong RAM → tab cũ không ghi đè lượt chuyển tab khác vừa chốt; `savedAt` ghi cùng blob.

## 2. Chuyển xu ví máy ↔ ví chợ bằng biên nhận (H4)

Mã: `src/game/transfer.js`, `src/game/econ-client.js` (viết lại còn 84 dòng), `src/game/econ-core.js`, `worker/quan-room.js`.

- `applyTransfer` bắt buộc `store.transaction`: biên nhận và ví được commit cùng lúc hoặc không ghi gì; server dùng `ctx.storage` của **Economy DO có sẵn** (`worker/economy.js`, binding `ECONOMY` trong `wrangler.jsonc`), client dùng `LocalStore.transaction` trên `hq-econ-v1`.
- Biên nhận `v1` `{ u, k, dir, xu, outcome: applied|rejected, purseAfter, at }` lưu một khoá `transfer:{u}:{k}`; gửi lại cùng khoá → trả đúng biên nhận cũ (`dup`), không áp lần hai.
- **Trần 4.096 biên nhận mỗi người** (`TRANSFER_LIMIT`): đạt trần → biên nhận `rejected: transfer_limit`, fail-closed — từ chối lượt mới, **không xoá** biên nhận cũ.
- Client `createTransfer`: ý định ghi vào bản lưu **trước khi gửi** (`pending`); `pending` ghim cả `mode` (server/local) và `u` — resolve kiểm identity trước và sau khi gửi, lệch thì dừng `transfer_identity`; mất phản hồi → giữ pending, nút «Kiểm tra lại» và retry khi mạng lên lại dùng **cùng khoá**.
- **Web Locks là điều kiện của đường tiền:** khoá `hq-transfer` (và `hq-economy-local` cho sổ local). Trình duyệt không có `navigator.locks` → trả `transfer_unavailable`, chỉ đường chuyển xu bị chặn, **phần còn lại của game chơi bình thường**.
- Ví máy phía client là **số thường trong `state.life.xu`** — không phải cơ chế chống gian; chống gian vẫn ở mức máy chủ giữ sổ (§31.3 của bộ docs/game, việc mở `VC-013` giữ nguyên).
- UI (`econ-ui.js`) không tự cộng trừ nữa; hiện ghi chú pending và nút «Kiểm tra lại».

## 3. Lưu mây: chọn bản khi xung đột (H2)

Mã: `src/game/account.js`, `src/game/account-ui.js`, `src/game/auth-core.js`.

- `createAccount` nhận inject `request` (fetch) và `canReplace`; **mọi thao tác thay bản** (đổi tài khoản, đăng xuất, xoá, sync, useCloud, keepLocal, push) bị chặn khi `canReplace()` sai hoặc có `transfer.pending`.
- `sync()` so nội dung: bản mây trùng đúng nội dung máy đã gửi (kể cả beacon mất ack) → chỉ cập nhật rev, không đổi state; khác nội dung → trả `action: 'choose'`, mở bảng **«☁ Chọn bản lưu»** — không còn tự dùng bản mây rồi reload.
- `useCloud` ghi **hai bản dự phòng trước khi thay** (`{KEY}:cloudbak` từ đĩa, `{KEY}:cloudbak-live` từ RAM); `mergeCloud` khi máy có nhật ký `transfer` thì **giữ ví máy và nhật ký**, bỏ `transfer`/`econTx` của mây; `keepLocal` = push đè với rev của mây.
- Trên bản native (iOS) cụm tài khoản vẫn tắt như cũ (`account.init` trả sớm khi `Capacitor.isNativePlatform`).

## 4. «Chưa lưu được» nhìn thấy được (H3)

Mã: `src/game/save-health.js` (15 dòng), `src/game/main.js`.

- `createSaveHealth` bọc mỗi lần ghi; fail **bền tới khi một lần ghi thật thành công**: badge nút «⚠ Chưa lưu được» trong HUD, toast nhắc tối đa mỗi 30 giây.
- Bấm badge → panel «Thử lưu lại» / «Xuất bản lưu dự phòng» (file JSON `huyenquan-backup-*.json`); bảng Tài khoản cũng hiện trạng thái save fail và nút xuất bản máy.
- `wipe` (xoá bản lưu) bị chặn khi có giao dịch đang chờ hoặc sổ đang bận.

## 5. Mục tiêu hành động và 12 thành tựu trung/hậu kỳ (H6)

Mã: `src/game/goals.js`, `src/game/goals-ui.js`, nối ở `src/game/stations.js` (tab Sổ tay).

- `goalsFor` trả **tối đa 3 gợi ý** {title, hint, missing, action}, chỉ đọc state, không ghi, không cấp thưởng, không gọi accessor khởi tạo; nút điều hướng qua `api.openProgressGoal` (Tu luyện / Án Cổ / nhà rao bán / dẫn đường).
- `LONG_ACHIEVEMENTS` — **12 thành tựu** (Luyện Khí → Phi thăng, pháp môn, nhà, đầu thai, Án Cổ 8 án, kiếm 50 đồng) gắn vào evaluator qua `progressMilestones`; `realmIdxMirror` mirror cảnh giới cho bản lưu cũ thiếu `realm`, bản lưu có `realm` luôn ưu tiên.
- Tab «Con đường của bạn» hiện ghi rõ: gợi ý theo tiến trình, không hạn chót, không phần thưởng riêng.

## 6. Dock hẹp (H5)

Mã: `src/game/game.css`, `src/game/main.js`, `src/game/markup.js`.

- `.hq-dock` chuyển sang cuộn ngang (`overflow-x: auto`, `overscroll-behavior-x: contain`), nút `flex: 1 0 76px` — hết kiểu dàn đều đè chữ khi thiếu chỗ.
- Với chuột/bàn phím: Tab tới nút dock ngoài viewport thì dock tự cuộn theo (`focusin` + `scrollIntoView`).
- Thẻ tân thủ giới hạn rộng `min(320px, 100% − 178px)` để không đè bản đồ nhỏ.

## 7. Giới hạn đã biết (chưa giải)

- Trần 4.096 biên nhận là fail-closed **vĩnh viễn trong bản này**: biên nhận là bằng chứng đối soát nên **không được xoá tay**; người tới trần dừng chuyển cho tới khi có migration có phiên bản (mở trần hoặc chuyển kho lưu biên nhận) — chưa có trong mã.
- Hàng đợi gọi theo người chơi trong `econ-core.js` (`this.calls`) chỉ có tác dụng trong một instance DO sống; khởi động lại DO thì thứ tự gọi không bảo đảm.
- Beacon `pagehide` vẫn không có ack — máy chủ chỉ nhận ra beacon cũ bằng cách so nội dung ở `sync()`.
- Kiểm trên trình duyệt (17/11): mục tiêu «Con đường» và dock 360 px chạy đúng; cảnh tải được nhưng khoảng 1 fps trong IAB — low quality được chọn cho QA, **không kết luận hiệu năng**; phần QA tích hợp còn lại chưa có kết quả để ghi.
