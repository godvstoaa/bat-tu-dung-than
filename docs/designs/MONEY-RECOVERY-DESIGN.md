# MONEY-RECOVERY-DESIGN — hồi phục giao dịch xu (ví máy ↔ ví chợ) + phần tiền của cloud-save

> **[ĐÃ BỊ THAY THẾ — 2026-11-17] thiết kế lập trước khi code.** Phần đã thành mã, kèm cơ chế và giới hạn thật, nằm ở [GAME-RECOVERY-IMPLEMENTED](GAME-RECOVERY-IMPLEMENTED.md). **KHÔNG coi mọi mục dưới đây đều đã làm** — phần chưa có phải mở mã kiểm trước khi tin. Nội dung dưới giữ nguyên làm căn cứ thiết kế.

**TRẠNG THÁI: ỨNG VIÊN v5 — CHƯA ĐƯỢC DUYỆT.** Theo ràng buộc 8 của chủ sở hữu, bản thiết kế này chỉ là ứng viên; bắt buộc một independent reviewer (verify-glm) duyệt và phản biện trước khi main session code. Thiết kế KHÔNG dùng chữ "exactly-once" cho bất kỳ đường nào — phạm vi bảo đảm thật nằm ở mục 6. **v5 = v4 + đóng 8 phát hiện của reviewer vòng 2** (xem §9 từng phát hiện → cơ chế đóng); **v4 = v3 + đóng 11 phát hiện của reviewer vòng 1** (§8); chưa hiện thực nên không có migration.

Thiết kế cho main session tự code (workflow không viết code nguồn). Mọi dẫn chứng `file:line` là code hiện có đã đọc trong lượt này tại working tree (HEAD `2db54462`, cây dirty). Nguồn yêu cầu: 8 ràng buộc H4 trong ask + `output/game-audit-2026-11-16/REPORT.md` — hai mục P1 liên quan: **REPORT.md:26** ("P1 — Giải quyết xung đột bản lưu giữa hai thiết bị", gọi tắt **P1-cloud**) và **REPORT.md:36** ("P1 — Giao dịch ví máy ↔ ví chợ cần phục hồi khi mất phản hồi", gọi tắt **P1-ví**). *(v3 từng ghi nhãn "P1-A/P1-B" không có trong REPORT.md — đã sửa theo reviewer F11.)*

## 0. Hiện trạng đã đọc (căn cứ, không suy đoán)

| # | Sự kiện | Vị trí đã đọc | Hệ quả tiền |
|---|---|---|---|
| 0.1 | Khóa giao dịch sinh MỖI lần gọi, chỉ tồn tại bộ nhớ | `src/game/econ-client.js:26-27` (`key()`, `seq`), gán tại `:29` | Retry của người chơi = khóa mới ⇒ server thấy 2 giao dịch độc lập |
| 0.2 | Timeout 8s xoá waiter; phản hồi trễ bị vứt | `src/game/net.js:59-67` (`ask`), `:85` (econ 8000ms), `:197` (`ec_res` chỉ khớp waiter còn sống) | Server đã commit nhưng client không bao giờ thấy kết quả trong phiên đó |
| 0.3 | Timeout/offline ⇒ op rơi vào engine LOCAL cùng lúc cơ chế `srvOff` | `src/game/econ-client.js:30-36` | Giao dịch định gửi server có thể chạy trên sổ local (`hq-econ-v1`, `:10-17`); trộn hai sổ |
| 0.4 | Client chỉ áp khi `!r.dup`; trừ/cộng ví máy ngay sau `r.ok` | `src/game/econ-ui.js:50-58` (`:53` deposit, `:57` withdraw) | `dup` không phân biệt "server đã xử lý" với "máy đã trừ/cộng"; reload giữa server-commit và trừ ví ⇒ mất xu (withdraw) hoặc tạo xu (deposit) |
| 0.5 | Server khử trùng chỉ so KEY, không so payload | `src/game/inventory.js:128-136` (`ledger`, `:130` chỉ `o.k === key`); dùng tại `src/game/econ-core.js:99` (deposit), `:106-110` (withdraw) | Cùng key khác số tiền ⇒ trả `dup:true` giả thành công |
| 0.6 | Vòng khử trùng giữ 60 mục | `inventory.js:134` (`slice(-60)`) | Replay khóa cũ sau >60 giao dịch ⇒ server áp lần hai |
| 0.7 | Server trả ack SAU commit (await xong mới gửi) | `worker/quan-room.js:314-321` (`:318` await, `:320` gửi `ec_res`) | Tồn tại cửa sổ commit-trước-ack; ack chỉ đi trên socket đó, mất socket = mất ack vĩnh viễn (không có chỗ lấy lại receipt) |
| 0.8 | LocalStore flush trễ 200ms | `econ-client.js:13` | Cửa sổ mất đồng thời credit + dedup của sổ local |
| 0.9 | Conflict mây chỉ `dirty=false` | `src/game/account.js:84`; `touch()` `:89-93` lại hẹn push 20s | Vòng 409 lặp; bản máy không có bản dự phòng riêng |
| 0.10 | Đã liên kết + mây mới hơn ⇒ TỰ dùng bản mây rồi reload | `account.js:61-65` (`useCloud` `:68-72`, mutating `merged.cloud` rồi `save`) | Thay tiến trình máy không hỏi — rollback ví máy về bản cũ |
| 0.11 | `keepLocal` sửa metadata TRƯỚC khi push xong | `account.js:74` (`s.cloud = {…, at:0}` rồi `push(true)`) | Push fail ⇒ đĩa đã ghi cloud metadata mới |
| 0.12 | `saveState` trả `false` khi `setItem` ném; caller bỏ qua | `src/game/state.js:125-127`; `src/game/main.js:260` (`save()` bỏ giá trị trả về), `main.js:1628` (`rememberPos` ghi thẳng), nhịp lưu 15s `main.js:1192` | Ghi intent bền "trên giấy" nhưng thật ra mất — mọi thiết kế recovery phải tự kiểm bytes-on-disk |
| 0.13 | `hydrate` chỉ chép khóa có trong khung `createState` | `state.js:102-110` (khung `:65-98`) | Trường state mới KHÔNG khai báo trong khung sẽ biến mất sau reload (bài học H1) |
| 0.14 | Bản mây = state trừ `cloud` + ngày sinh | `src/game/auth-core.js:99-102` (`cloudBody`); trần 900.000 ký tự `:14` (`SAVE_MAX`); `mergeCloud` `:104-114` chỉ ghép ngày sinh/hồ sơ | Trường state mới tự lên mây; chính sách merge ví = whole-block (không ghép trường) |
| 0.15 | Server save: optimistic rev, lệch ⇒ 409 | `worker/accounts.js:142-151` (`putSave`, `:145` conflict) | Cơ sở cho conflict path |
| 0.16 | Định danh sổ server: `u = stableId(uid ? acct:<uid> : pid)` | `worker/quan-room.js:134` (hello), ctx ở `:318` CHỈ có `{uid, name}` (không pid) | Đăng nhập/đăng xuất ⇒ ĐỔI sổ server (purse khác hẳn); receipt cần `id` ổn định |
| 0.17 | DEP_CAP 300/5000 đồng-ngày | `src/game/econ-core.js:25`, áp `:98-101` | Chỉ là trần phát tiền — không phải cơ chế bảo toàn |
| 0.18 | Ví máy = `state.life.xu` (xu nguyên) | `src/game/life.js:60-73` | Chân local của giao dịch; lưu cùng blob `huyenquan:v1` |
| 0.19 | Protocol cho `ec` qua nguyên `a` (chỉ kiểm object) | `src/game/protocol.js:222-224`, `EC_MAX` 16000 `:142` | `a.k` chưa kiểm ⇒ k trở thành storage key DO không kiểm biên (đóng bằng K_RE, §1.2/§1.4) |
| 0.20 | sendBeacon pagehide không ack | `account.js:94` | Bản đẩy beacon không xác nhận được (không khẳng định "chắc mất" — chỉ là không biết) |
| 0.21 | `pid()` nằm trong localStorage | `src/game/net.js:27-32` (`PID_KEY`) | Xoá storage ⇒ pid MỚI ⇒ key-riêng-trống không phân biệt "máy chủ bị xoá" với "máy thứ hai còn sống" (§1.7 adopt) |

Ví máy `state.life.xu` và ví chợ `purse` (sổ Economy DO, `econ-core.js:8`) là HAI ví định danh khác nhau; UI hiển thị cả hai theo mode (`econ-ui.js:47`).

---

## 1. CƠ CHẾ (MECHANISM)

### 1.1. Nguyên tắc thiết kế

1. **Một intent – một khóa – một chủ retry.** Khóa `k` sinh đúng MỘT lần khi tạo intent, ghi bền, tái dùng mọi retry. Mặc định chỉ thiết bị tạo intent (`pend.dev === pid()` máy này) được retry/áp; thiết bị khác thấy intent treo ⇒ khóa giao dịch tiền của chính nó. Nhánh duy nhất mở cửa là **adopt có xác nhận người chơi** (§1.7) — pid() nằm trong localStorage (0.21) nên không thể phân biệt máy bằng dữ liệu, phải bằng hành động + ghi residual.
2. **Server là hàng rào duy nhất chống áp hai lần** (bảng idem từng khóa, không prune). **Marker `applied[k]` trên máy là sự thật duy nhất về "chân ví máy đã áp"** — tách biệt hoàn toàn với `dup` của server (thay logic `econ-ui.js:53,57`).
3. **Mọi trạng thái không suy ra được ⇒ fail-closed**: `locked` + cảnh báo + đường đối soát, không tự hoàn tiền, không tự áp, không tự xoá. Các nhánh SUY RA ĐƯỢC (server trả mã lớp D — chứng minh không commit) thì xử lý dứt khoát (abort+tomb), không để treo (đóng F6).
4. **Intent nằm ở KEY RIÊNG `huyenquan:tx:v1`** (ngoài blob `huyenquan:v1`): whole-blob save từ tab khác (`main.js:260,1628`) không xoá được intent; đồng thời mirror vào `state.econTx` để đi theo mây (0.13, 0.14). Đây là **chênh chữ** so với H4-3 "marker và wallet cùng MỘT state blob" — bù bằng chân ranh giới `xuAfter` + reconcile-theo-gán (§1.2, S5) thay vì giả định một lần ghi nguyên tử; xem §5 hàng 3.

### 1.2. Dữ liệu — từng trường

**Định dạng khóa giao dịch (K_RE — bắt buộc HAI đầu, đóng F7):**

```
K_RE = /^[A-Za-z_][A-Za-z0-9_-]{5,31}$/
```

`key()` (`econ-client.js:27`) viết lại thành `'t' + Date.now().toString(36) + (++seq).toString(36) + random` — ký tự đầu LUÔN là chữ, tổng dài 6–32; `protocol.js` và `econ-core.js` từ chối mọi `k` sai định dạng TRƯỚC khi k được dùng làm storage key DO (`idem:<u>:<k>`, `tomb:<u>:<k>`). Client độc hại không thể phình key DO bằng k ~16KB. **Lý do ký tự đầu phải là chữ/underscore (đóng F2.2 vòng 2):** `applied` là object JS; k toàn chữ số ≤ 2^32−2 là array-index property — JS duyệt các key này theo thứ tự số TRƯỚC mọi key chèn bình thường, và `JSON.parse` xếp lại y hệt (kiểm chứng Node trong lượt này: chèn `abc123, 123456, zzz, 98765` ⇒ `Object.keys` = `98765,123456,abc123,zzz`; JSON `{"late":…,"123456":…}` ⇒ `123456,late`). Cấm cả lớp key số nguyên khiến THỨ TỰ KEY object không thể bị chế tác — song song, mọi selector dữ liệu vẫn bắt buộc theo trường `seq` của marker (§1.2), không bao giờ theo thứ tự key.

**A. Key riêng trên thiết bị** `localStorage['huyenquan:tx:v1']` (đọc/ghi qua module mới `econ-tx.js`; tiền lệ key phụ: `KEY + ':corrupt'` ở `state.js:120`):

```
tx = {
  v: 1,
  dev: string,            // pid() thiết bị sở hữu SỔ TX này (đổi MỘT lần khi adopt có xác nhận)
  pend: null | {          // TỐI ĐA 1 intent treo (cổng vào từ chối khi có pend)
    k:   string,          // khóa giao dịch — sinh 1 lần (key() econ-client.js:27), khớp K_RE
    op:  'deposit' | 'withdraw',
    xu:  number,          // nguyên dương, xu (đồng × 100)
    mode:'server' | 'local',  // chốt lúc tạo; KHÔNG đổi nữa
    id:  string,          // uid nếu đăng nhập, không thì pid (bộ định danh sổ server, 0.16)
    dev: string,          // pid() THIẾT BỊ tạo intent — chủ retry mặc định
    at:  number,          // tạo lúc (ms)
    tries: number,        // số lần đã gửi (hiển thị/telemetry, không ảnh hưởng logic)
    sent: number,         // mốc ghi bền TRƯỚC lần gửi đầu (0 = chưa từng gửi — LUÔN ĐÚNG vì gói chỉ rời máy SAU khi sent nằm trên đĩa; chỉ điểm này được phép hủy)
    locked: null | string // lý do khóa fail-closed; có locked ⇒ không tự retry, không tự áp
  },
  applied: {               // marker "chân ví máy ĐÃ áp" — ring 200
    [k]: { op, xu, id, purse, xuAfter, seq }  // purse = purse gốc trong fx (ĐỐI SOÁT); xuAfter = L.xu SAU khi áp (GÁN tuyệt đối khi reconcile — không dùng delta); seq = seq của sổ tx LÚC TẠO marker (đơn điệu, duy nhất: mỗi lần ghi tx tăng đúng 1 và mỗi lần áp tạo đúng 1 marker)
  },                       // prune ring 200: bỏ marker có seq NHỎ NHẤT (theo TRƯỜNG seq — cấm thứ tự key object); không bao giờ prune marker có seq lớn nhất khi mirror.seq < tx.seq
  tombs: [                 // ring 100 — khóa đã chết (hủy trước gửi, abort lớp D); LƯU ĐỦ PAYLOAD để verify fx tới trễ
    { k, op, xu, id, at }
  ],
  seq: number              // mốc đơn điệu của sổ tx: tăng MỖI lần ghi tx; mirror mang CÙNG giá trị seq — dùng cho pred §1.2bis
}
```

**B. Mirror trong state** (bắt buộc khai trong khung `createState` `state.js:65-98`, kèm validation kiểu như `hydrate` `state.js:104-107` — schema additive, khóa sai kiểu ⇒ bỏ khóa đó + giữ nguyên phần còn lại, KHÔNG throw cả state):

```
state.econTx = { dev, pend: null | {…như trên…}, applied: {…}, tombs: […], seq: number }
```

Mirror được `cloudBody` (`auth-core.js:99-102`) đưa nguyên lên mây và là KÊNH THÔNG TIN cho thiết bị khác (chỉ đọc: thấy pend ⇒ khóa). Sự thật trên thiết bị này = key riêng; lệch mirror xử lý bằng **pred** định nghĩa dưới, không đoán.

Ngân sách: 200 marker × ~90B + 100 tomb × ~60B + pend ~220B ≈ 25KB « `SAVE_MAX` 900k (0.14).

**Selector marker (đóng F2.2 vòng 2):** mọi chỗ nói "marker có seq lớn nhất" (heal §1.2bis, reconcileWallet, prune) được hiện thực BẰNG TRƯỜNG `seq` của marker: quét tất cả marker, lấy `seq` max (đồng hồ đơn điệu của sổ tx nên duy nhất; phòng hờ tie-break theo `at` rồi `k` — xác định). KHÔNG BAO GIỜ chọn theo thứ tự key của object `applied`: JS duyệt key số nguyên theo thứ tự số trước mọi key chuỗi và `JSON.parse` xếp lại (kiểm chứng Node ở khối K_RE trên) — thứ tự key không phải dữ liệu, là artefact của engine; client độc hại tự chế k dạng số (hợp lệ K_RE v4) có thể đẩy marker của nó vào "vị trí mới nhất giả" nếu hiện thực dựa vào thứ tự key ⇒ gán `L.xu := xuAfter` SAI marker ⇒ sửa ví máy tùy ý.

### 1.2bis. Predicate lệch mirror — `pred(tx, mirror, lifeXu)` (đóng F3 vòng 1; mở rộng vòng 2: tx-rỗng + tách mirror-ahead)

Chạy `pred` ở: mọi lần load tx, trước retry, trước adopt. `lifeXu` = `life.xu` của CÙNG blob chứa mirror (dùng cho kiểm nhất quán nhánh heal dưới).

**Trường hợp tx RỖNG/không tồn tại (thiết bị mới, storage bị xoá — 0.21; đóng F2.1 vòng 2):** mirror cũng trống ⇒ khởi tạo tx mới sạch (`dev := pid()`, `seq := 0`, applied/tombs rỗng) — không có gì để lệch. Mirror CÓ dữ liệu (dù có pend hay KHÔNG pend) ⇒ KHÔNG tự nhận sổ: `lockTx('mirror-foreign')` + đưa ra adopt có xác nhận (§1.7 — adopt áp dụng cho CẢ HAI nhánh có pend và không pend; đây là cửa thoát duy nhất của thiết bị mới/khôi phục storage, tránh khóa vĩnh viễn).

Với tx hiện hữu, kết quả đúng MỘT trong:

1. **`mirror-foreign`** — `mirror.dev != null && mirror.dev !== tx.dev`: sổ tx và mirror thuộc hai nguồn khác nhau ⇒ `lockTx('mirror-foreign')`, khóa giao dịch tiền + cảnh báo đối soát (+ nút adopt chỉ khi key riêng trống hoặc đang dở adopt — §1.7). KHÔNG chữa (seq là bộ đếm TỪNG thiết bị, không so được chéo máy).
2. Cùng `dev` — so `seq`:
   - **`mirror.seq > tx.seq`** ⇒ Tách HAI nhánh (đóng F2.4 vòng 2 — v4 mặc định khóa là SAI cho trường hợp tự sinh):
     - **(i) Suy ra được — S5-tx-fail ⇒ HEAL, không khóa:** điều kiện đủ: `tx.pend !== null && mirror.pend === null && mirror.applied[tx.pend.k] tồn tại && mirror.seq === tx.seq + 1 && verifyReceipt(mirror.applied[tx.pend.k], tx.pend) && lifeXu === mirror.applied[tx.pend.k].xuAfter`. Đây là dấu vết của nhánh S5 "setItem tx ném nhưng nhịp save() 15s (`main.js:1192`) đã persist blob kèm mirror MỚI" (pend=null, applied[k], seq n+1) — giao dịch ĐÃ thành công, receipt nằm ngay trong mirror.applied, server idem đã done. ⇒ hoàn tất S5 bằng replay idempotent: `tx := {applied: mirror.applied, tombs: mirror.tombs, pend: null, seq: mirror.seq}` + gán `L.xu := marker.xuAfter` (GÁN) + save blob. An toàn: điều kiện pend-match + payload-match + nhất quán nội tại (lifeXu) thu hẹp về đúng nhánh S5; kẻ đọc/ghi được blob thì ghi được cả `L.xu` trực tiếp (ví nằm trong blob) nên nhánh heal không mở quyền mới cho ai.
     - **(ii) Không suy ra được ⇒ `lockTx('mirror-ahead')`**: khóa giao dịch tiền + cảnh báo đối soát; không tự áp lại, không tự xoá marker, không tự chữa. Chỉ xảy ra khi blob đến từ DÒNG THỜI GIAN khác (backup chéo thiết bị, restore lệch, cloud copy — M14); KHÔNG phải "rollback bản cũ hơn marker" — rollback blob về bản CŨ cho `mirror.seq < tx.seq` ⇒ nhánh heal dưới.
   - **`mirror.seq < tx.seq`** ⇒ theo thứ tự ghi (tx-trước, mirror-sau) mirror chỉ có thể là bản CHƯA KỊP của chính máy (crash giữa hai lần ghi — điểm e bảng 1.6) ⇒ **chữa lên, không khóa**: nếu `tx.pend !== null` ⇒ re-mirror từ tx + save blob; nếu `tx.pend === null` ⇒ **reconcileWallet** rồi re-mirror: gán `L.xu := xuAfter` của marker có `seq` lớn nhất (theo TRƯỜNG seq — selector §1.2; GÁN tuyệt đối — idempotent, không bao giờ trừ/cộng delta lần hai) + save blob.
   - **`mirror.seq === tx.seq`** ⇒ so `pend` (so sánh đủ trường k/op/xu/id/dev/mode/sent): khác nhau ⇒ `lockTx('mirror-corrupt')`; bằng nhau ⇒ sạch, không làm gì.

Retry/áp chỉ tiếp tục khi pred trả sạch (hoặc nhánh heal đã chạy xong và ghi thành công). TM14 kiểm cả ba hướng lệch + nhánh S5-heal + adopt.

**Danh mục mã `lockTx` (đóng nửa sau F2.5 vòng 2 — người hiện thực không phải đoán):** `mirror-foreign` | `mirror-ahead` (nhánh ii) | `mirror-corrupt` | `pend-foreign` (tx của mình nhưng `mirror.pend` tồn tại với `mirror.pend.dev !== pid()` — giao dịch treo từ thiết bị khác xuất hiện qua mây) | `receipt-mismatch` | `key-reuse` | `identity-changed` | `underflow` | `underflow-after-merge` (§1.7 cloud) | `adopt-incomplete` (§1.7 — tự hoàn tất idempotent, không chờ người chơi).

### 1.3. Luồng từng bước — chế độ SERVER (deposit/withdraw)

Cổng vào duy nhất `ec.tx(op, xu)` (mới, trong `econ-client.js`); `econ-ui.js:50-58` đổi sang gọi nó.

| Bước | Việc | Bất biến gắn |
|---|---|---|
| S0 | Cổng: chạy `pred` (§1.2bis) — lock/heal theo kết quả; **tx rỗng + mirror có dữ liệu ⇒ khóa `mirror-foreign` + nút adopt (§1.7, chạy cho CẢ nhánh mirror không pend — không còn khóa vĩnh viễn thiết bị mới/khôi phục storage; đóng F2.1 vòng 2)**. Đang có `pend` (key riêng, đọc MỘI từ đĩa) ⇒ từ chối "Đang có giao dịch chưa xong". `pend.locked` ⇒ chỉ hiện cảnh báo + nút đối soát. Kiểm `L.xu >= xu` (deposit) — không đủ ⇒ từ chối, không tạo intent. | M1, M12, M14 |
| S1 | **Tạo intent bền TRƯỚC khi gửi**: sinh `k` đúng 1 lần (khớp K_RE); ghi `tx.pend = {…, mode, id, dev, sent:0}` + `seq++` vào key riêng (một `setItem`); ghi mirror cùng seq rồi `save()`. `setItem` ném lỗi ⇒ **chưa gửi**, báo "Chưa lưu được — thử lại" (không bao giờ báo đã lưu khi fail). | M1 |
| S2 | **Đánh dấu gửi TRƯỚC khi gửi** (đảo thứ tự so v3 — đóng F2): ghi bền `pend.sent = now` (cùng `tries++`, `seq++`, một `setItem`). `setItem` ném ⇒ **CHƯA gửi gói nào** — giữ `sent:0` trên đĩa, báo lỗi lưu như S1; nhờ đó `sent === 0` trên đĩa LUÔN là bằng chứng CHƯA TỪNG gửi (an toàn để hủy). Ghi sent xong ⇒ gửi `net.econ.call(op, { xu, k })` (`net.js:85`). | M1, M11 |
| S3 | **Chờ** (timeout 8s giữ nguyên `net.js:85`). Phản hồi chia HAI lớp (đóng F6): **Lớp D — từ chối dứt khoát** (server chứng minh KHÔNG commit; mã máy ổn định): `'cancelled'`, `'key-reuse'`, `'bad'`, `'dep-cap'`, `'insufficient'`, `'ledger-full'` ⇒ **abort**: ghi tomb `{k,op,xu,id,at}` + `pend=null` (một `setItem`, `seq++`) + mirror + save; UI hiện đúng lý do. KHÔNG chờ, KHÔNG tự retry (người chơi được tạo intent mới nếu muốn). **Lớp U — không biết**: `'timeout'`, `'offline'`, `'indeterminate'`, và chuỗi người `'Lỗi máy chủ kinh tế.'` (catch-all `econ-core.js:66` — thật sự mơ hồ vì throw có thể xảy ra SAU commit trong khối try) ⇒ giữ nguyên pend, UI "Đang chờ đối soát", retry cùng k backoff ≥30s; `'indeterminate'` ⇒ `lockTx`. KHÔNG tạo k mới, KHÔNG chạy engine local (0.3). | M5, M7 |
| S4 | **Đối chiếu receipt** `verifyReceipt`: `fx.op === pend.op && fx.xu === pend.xu && fx.k === pend.k && fx.id === pend.id`. Khớp ⇒ S5. Lệch bất kỳ ⇒ `lockTx('receipt-mismatch')`. `err:'key-reuse'` (lớp D) ⇒ abort+tomb như S3. Nhận `fx` cho `k ∈ tombs` (cancel/abort đua với commit — xem TM11): verify với PAYLOAD tomb (`op/xu/id`); khớp ⇒ áp như S5 (server đã commit thì tiền phải phản ánh); lệch ⇒ `lockTx('key-reuse')`. | M2, M11 |
| S5 | **Áp + marker + clear trong MỘT setItem key riêng**: trong bộ nhớ đổi `L.xu` (deposit `-=xu`; withdraw `+=xu`; kết quả âm ⇒ KHÔNG ghi, `lockTx('underflow')`); ghi tx = `{ applied[k] = {op, xu, id, purse: fx.purse (ĐỐI SOÁT gốc), xuAfter: L.xu MỚI}, pend: null, seq++ }` bằng MỘT `setItem`; SAU ĐÓ mới ghi mirror + `save()` blob (chứa `L.xu` mới). **Chênh chữ H4-3** (hai lần ghi, hai kho) — bù bằng: blob lag một nhịp được phục hồi bằng **GÁN** `xuAfter` tại lần load kế tiếp (pred §1.2bis, reconcileWallet) — idempotent, không bao giờ áp delta lần hai. `setItem` tx ném ⇒ cả ba hiệu ứng chỉ trong bộ nhớ, `pend` trên đĩa NGUYÊN VẸN (ghi fail không dọn pending). **Nhịp save() 15s (`main.js:1192`) sẽ persist blob kèm mirror MỚI** (pend=null, applied[k], seq n+1) trong khi tx trên đĩa còn pend≠null, seq n ⇒ reload ⇒ pred nhánh mirror-ahead-(i) S5-tx-fail (§1.2bis) HEAL hoàn tất — KHÔNG khóa, KHÔNG cảnh báo sai "nguồn ngoài" (đóng F2.4 vòng 2; bảng 1.6 hàng l); nếu tab tắt trước nhịp 15s ⇒ mirror chưa kịp persist ⇒ về retry cùng k ở S2. | M4, M9 |
| S6 | Xong: UI cập nhật `me.purse` từ **purse HIỆN TẠI tầng trên của phản hồi** (không phải `fx.purse` — đóng F10), toast đúng một lần. `fx.purse`/`applied[k].purse` chỉ dùng cho đối soát. | — |

**Retry** (`retryPending`, gọi khi: mở lại ví, net lên lại `online`, sau reload): (1) chạy `pred` — heal/lock như §1.2bis; (2) chỉ khi pred sạch mới kiểm `pend && !pend.locked && pend.dev === pid() && idHiệnTại() === pend.id`; vi phạm identity ⇒ `lockTx('identity-changed')` KHÔNG gửi (đóng 0.16). Backoff tối thiểu 30s giữa hai lần tự thử. Không tự sinh k mới bao giờ.

**Hủy**: CHỈ khi `pend.sent === 0` (nhờ S2 đảo thứ tự, đây là bằng chứng đĩa CHƯA TỪNG gửi) — ghi tomb + `pend = null`, một `setItem`, mirror + save; gửi `ec.cancel(k)`: server có idem `done:true` ⇒ trả `{ok:false, err:'committed', fx}` — client PHẢI áp fx (S4 quy tắc fx-trên-tomb); idem `done:false` ⇒ `{err:'indeterminate'}` ⇒ lockTx; chưa có ⇒ ghi tomb server-side ⇒ `{ok:true}` và `k` bị từ chối vĩnh viễn. Sau khi `sent > 0`: KHÔNG hủy — chỉ "đối soát lại" (retry cùng k) hoặc lock + admin.

### 1.4. Server — bảng idempotency + receipt `fx` (`src/game/econ-core.js`, truyền qua `worker/economy.js`, ctx mở tại `worker/quan-room.js:318` thêm `pid: a.pid`)

Cho `op_deposit` (`econ-core.js:96-105`) và `op_withdraw` (`:106-110`) — và CHỈ hai op này có chân ví máy.

1. Lưu `idem:<u>:<k>` → `{ done:boolean, op, xu, k, id, at, purse }`; `fx = {op, xu, k, id, purse}` (purse ĐỐI SOÁT = purse thời điểm commit ĐẦU) trả kèm MỘI phản hồi của op. Phản hồi `dup:true` kèm `fx` NGUYÊN BẢN lần đầu **cộng thêm `purse` HIỆN TẠI ở tầng trên** cho UI (đóng F10 — không hiện số dư chợ cũ sau replay).
2. **Thứ tự trong một op (viết lại — đóng F1: mọi nhánh từ chối dứt khoát chạy TRƯỚC khi ghi idem; sau khi idem{done:false} đã ghi thì chỉ còn đường commit hoặc crash):**
   - **(a) Đọc idem:** `done:true` ⇒ trả ngay `{ok:true, purse: p.purse (hiện tại), dup:true, fx (nguyên bản)}`. Có idem mà `op/xu/id` lệch payload ⇒ `{ok:false, err:'key-reuse'}` (không giả dup). `done:false` ⇒ `{ok:false, err:'indeterminate'}` ⇒ client `lockTx` — với thứ tự mới, nhánh này CHỈ còn do crash giữa các put của DO (cửa sổ cực hẹp, fail-closed 6.2.5), không còn do lỗi cap/validate tự đầu độc.
   - **(b) Đọc tomb:** có ⇒ `{ok:false, err:'cancelled'}`.
   - **(c) Pre-checks dứt khoát — KHÔNG ghi gì cả khi chối:** **`k` TỒN TẠI và khớp K_RE — BẮT BUỘC với `deposit`/`withdraw`/`cancel` (thiếu ⇒ `err:'bad'`, sai ⇒ `err:'bad'`; đóng F2.6 vòng 2 — hiện nay client độc hại bỏ trường `k` vẫn đi xuyên thông `protocol.js:222-224` (pass-through `a`) → `econ-core.js:99` (`if (a.k && …)`) → `inventory.js:130` (`if (key && …)`) nên ledger KHÔNG khử trùng, mâu thuẫn nguyên tắc 1.1(2))**; `xu` nguyên dương hợp lệ (sai ⇒ `'bad'`); deposit vượt `DEP_CAP` (`:98-101` giữ nguyên công thức, GỒM nguyên miễn trừ `!ctx.local` ở `:101` — offline một mình KHÔNG bị cap, giữ offline-first §1.5; `err:'dep-cap'` kèm số còn gửi được CHỈ xảy ra server-mode — đóng F2.7 vòng 2); withdraw `p.purse - xu < 0` (cùng phép của `INV.ledger` `inventory.js:131` đặt lên trước ⇒ `err:'insufficient'`); counter đầy 2000 ⇒ `err:'ledger-full'`. Tất cả trả VỀ MÃ MÁY ổn định (không phải chuỗi người) để client phân lớp D/U ở S3.
   - **(d) Qua hết (c)** ⇒ `put idem{done:false,…}` ⇒ `INV.ledger` ⇒ `save(u,p)` ⇒ `put idem{done:true, fx, purse}` ⇒ trả `{ok:true, purse, dup:false, fx}`. DO xử lý tuần tự mỗi invocation (input gate) nên không chồng lệnh trong một op và pre-check không đổi giữa (c) và (d); cửa sổ crash giữa các `put` còn lại ⇒ nhánh (a) `done:false` fail-closed.
   - **op_cancel(k)** (mới; `k` BẮT BUỘC khớp K_RE — thiếu/sai ⇒ `err:'bad'` lớp D, không ghi gì): (1) idem `done:true` ⇒ `{ok:false, err:'committed', fx}` — bắt buộc client áp; (2) idem `done:false` ⇒ `{ok:false, err:'indeterminate'}`; (3) chưa có ⇒ **kiểm ngân sách tomb (đóng F2.3 vòng 2 — chống bơm storage DO bằng k ngẫu nhiên + pid xoay vòng): (3a) counter dùng CHUNG với idem (`idem`+`tomb` ≤ 2000 mỗi u — đầy ⇒ `err:'ledger-full'` lớp D, không ghi); (3b) trần tomb TOÀN CỤC của DO (`TOMB_GLOBAL` = 200.000 key mọi u cộng lại — đạt ⇒ `err:'ledger-full'`, KHÔNG evict — giữ M11 "k chết vĩnh viễn"); (3c) rate-limit thô mỗi u: > 60 cancel/phút (đồng hồ DO) ⇒ `err:'bad'`** ⇒ qua hết ⇒ put tomb server-side ⇒ `{ok:true}`. Cancel KHÔNG bao giờ xoá/chỉnh idem, KHÔNG bao giờ evict tomb/idem để mở chỗ. Tomb là tính năng tuỳ chọn (hủy intent chưa gửi): fail-closed ở đây KHÔNG đụng đường deposit/withdraw (hai op này không ghi tomb) — kẻ xoay pid (0.16/0.21) tự chặn tối đa tính năng cancel, không làm tắc tiền người khác qua nhánh này (residual 6.2.8).
3. **Cap fail-closed, KHÔNG evict**: mỗi người tối đa 2000 mục `idem`+`tomb` CỘNG LẠI (đếm bằng MỘT counter chung — tomb chia sẻ ngân sách này để không thể bơm song song, đóng F2.3 vòng 2). Đầy ⇒ op mới trả `err:'ledger-full'` (lớp D — client abort+tomb, người chơi có thể tạo intent mới sau khi admin giải phóng) + client hiện rõ; không bao giờ xoá receipt cũ để mở chỗ (điều 7 chủ sở hữu). Không prune theo 7/30 ngày, không theo TTL (điều 6). Vòng `p.ops` 60 mục (`inventory.js:134`) giữ nguyên nhưng chỉ còn là NHẬT KÝ — không còn là hàng rào tiền (điều 8).
4. `fx.id = ctx.uid || ctx.pid` — cần `quan-room.js:318` truyền `pid` (a.pid có từ hello `:134`).

### 1.5. Chế độ LOCAL (offline một mình — giữ offline-first)

- Tạo intent `mode:'local'`; gọi `eng().call(op, u, {xu, k})` — engine local chính là `econ-core.js` nên nhận cùng bảng idem + fx + cùng pre-checks/thứ tự, với ĐÚNG MỘT khác biệt được nói ra (đóng F2.7 vòng 2): nhánh `DEP_CAP` giữ nguyên miễn trừ `!ctx.local` (`econ-core.js:101`) — **offline một mình KHÔNG bị cap 300/5000 đồng-ngày**, đúng offline-first; mọi pre-check khác (k BẮT BUỘC + K_RE, `xu` hợp lệ, `insufficient`, `ledger-full`) áp ĐỒNG NHẤT cả hai mode (LocalStore `econ-client.js:10-17`). TM2 chốt cả hai nhánh.
- **Đổi flush**: op có `k` ⇒ ghi đồng bộ ngay (bỏ debounce 200ms `econ-client.js:13` cho lượt đó) — đóng 0.8.
- Verify/apply y hệt server mode (S2–S6, gồm pred + reconcileWallet). Hội tụ sau reload: engine đã ghi ⇒ retry nhận `dup+fx` ⇒ áp chân ví máy đúng 1 lần nhờ marker; engine chưa ghi ⇒ retry áp cả hai chân đúng 1 lần.
- **Không trộn sổ** (điều 5): intent `mode:'server'` khi offline ⇒ chờ net, KHÔNG rơi vào `eng()` (0.3). Tiền đã vào sổ local không tự chuyển lên server — giới hạn hiện hữu, ghi rõ trong UI hai chế độ (`econ-ui.js:47`), nằm ngoài phạm vi (mục 6).

### 1.6. Xử lý reload ở MỖI điểm giữa chừng (bảng điểm dừng cho TM9 — liệt kê TƯỜNG MINH, cả hai mode)

| Điểm dừng | Trên đĩa có | Hành vi sau reload | Kết quả |
|---|---|---|---|
| a | sau S1 (intent), trước S2 (chưa gửi) | `pend.sent===0` ⇒ có thể hủy (tomb) hoặc retry gửi cùng k | 0 hoặc 1 giao dịch, không mồ côi |
| b | sau S2-ghi-sent, trước khi gói rời máy | `sent>0` ⇒ retry cùng k; không hủy được (đúng — gói có thể đã đi) | đúng 1 lần |
| c | sau S2 gửi, trước ack (server CHƯA commit) | retry cùng k ⇒ server xử lý 1 lần | đúng 1 lần |
| d | sau S2 gửi, trước ack (server ĐÃ commit, ack mất — 0.7) | retry cùng k ⇒ `dup:true + fx` ⇒ verify ⇒ áp đúng 1 lần | không mất/không thêm xu |
| e | **giữa HAI lần ghi của S5** — tx-key MỚI (applied[k], pend=null, seq n+1) + blob CŨ (mirror.seq n, L.xu cũ) | pred ⇒ `mirror.seq < tx.seq` + `pend===null` ⇒ reconcileWallet: `L.xu := xuAfter` (GÁN) + re-mirror + save. Trạng thái blob-MỚI/tx-CŨ không tồn tại vì thứ tự ghi luôn tx-trước (đóng F4/F9 — v3 ghi sai là "hoặc nguyên bản cũ") | ví không hồi sinh tiền đã deposit; đúng 1 lần áp |
| f | sau S5 (cả hai ghi xong) | `applied[k]`, `pend=null`, ví đã đổi; `ec_res` trễ cũng bị net vứt (`net.js:197`) | không áp lần 2 |
| g | reload trong lúc tab khác whole-blob save đè `huyenquan:v1` | intent vẫn sống ở key riêng; pred xử lý theo hướng lệch (blob cũ ⇒ heal gán xuAfter; blob khác nguồn ⇒ lock) | pend không bị whole-blob save xoá |
| h | `pend.mode='server'` nhưng offline khi mở lại | KHÔNG chạy engine local; chờ net (backoff) | không trộn sổ |
| i | đổi tài khoản/pid giữa chừng | `idHiệnTại() !== pend.id` ⇒ `lockTx('identity-changed')`, KHÔNG gửi | không double-credit dưới định danh mới |
| j | S1 hoặc S2 ghi bền FAIL (quota đầy) | chưa có gói nào rời máy; đĩa `sent:0`/không có pend ⇒ hủy an toàn hoặc thử lại | không "đã gửi" giả; không in xu |
| k | gói `cancel` tới server SAU khi op đã commit (đua thứ tự) | server trả `{err:'committed', fx}`; client đã tomb k ⇒ quy tắc fx-trên-tomb (S4): verify payload tomb ⇒ áp đúng 1 lần (marker chặn lần 2) | purse đã cộng thì L.xu chắc chắn bị trừ đúng 1 lần |
| l | **S5 setItem-tx NÉM + nhịp save() 15s (`main.js:1192`) persist blob mới** — tx đĩa: pend≠null, seq n; mirror trong blob: pend=null, applied[k], seq n+1; server idem đã done (đóng F2.4 vòng 2 — v4 thiếu hàng này) | pred ⇒ mirror-ahead-(i) S5-tx-fail (§1.2bis): verifyReceipt khớp pend + `lifeXu === xuAfter` ⇒ HEAL hoàn tất S5 (tx := mirror, `L.xu := xuAfter` GÁN, save) — KHÔNG khóa, KHÔNG cảnh báo "nguồn ngoài" sai sự thật | giao dịch đã thành công được phản ánh đúng 1 lần; không đẩy vào ngõ cụt admin |

### 1.7. Cross-device · identity · multi-tab

**Identity (đăng nhập/đăng xuất):** sổ server đổi theo `u` (0.16). Cổng S0 chốt `id` lúc tạo; retry kiểm `id` hiện tại — lệch ⇒ lock, không gửi. Guest deposit rồi đăng nhập: tiền nằm ở sổ guest (mã `stableId(pid)`) — hành vi hiện hữu, không tự gộp; UI hiện "ví chợ của khách" rõ theo định danh (giới hạn ghi ở mục 6, không tự chế bù).

**Cross-device cùng tài khoản:** mirror `state.econTx` lên mây (0.14). Thiết bị KHÔNG phải `pend.dev`: thấy pend ⇒ **khóa giao dịch tiền của thiết bị đó** ("Có giao dịch treo trên thiết bị khác" — mã `pend-foreign`, danh mục §1.2bis) — đúng ràng buộc 5. Chỉ thiết bị tạo retry.

**Adopt (thiết bị tạo bị mất / thiết bị mới / storage bị xoá — viết lại vòng 2, đóng F2.1 + F2.5):** điều kiện vào: **key riêng TRỐNG (không có tx trên đĩa) và mirror CÓ dữ liệu — áp dụng cho CẢ HAI nhánh mirror CÓ pend lẫn KHÔNG pend** (nhánh không pend là cửa thoát duy nhất của thiết bị mới/khôi phục storage — 0.21; v4 chỉ định nghĩa nhánh có pend nên P1-ví chết vĩnh viễn trên mọi thiết bị thứ hai). Chưa xác nhận ⇒ khóa `mirror-foreign` chờ đối soát (không tự nhận nuôi). Người chơi chọn "Đây là sổ của tôi — tiếp quản trên thiết bị này" ⇒ adopt chạy HAI ghi theo thứ tự cố định (idempotent, tự hoàn tất nếu đứt giữa đường):
1. **Ghi 1 (key riêng):** `tx := { dev: pid(), pend: mirror.pend, applied: mirror.applied, tombs: mirror.tombs, seq: mirror.seq }`.
2. **Ghi 2 (blob):** `state.econTx := <đúng object vừa ghi ở Ghi 1>` + `save()` — mirror PHẢI được ghi lại `dev := pid()`; **bước này bắt buộc: bỏ nó thì pred quy tắc 1 so `mirror.dev` (pid máy cũ) ≠ `tx.dev` (pid máy này) ⇒ mirror-foreign ⇒ lockTx ⇒ "chạy pred + retry như chủ" không bao giờ chạy được (mâu thuẫn adopt của v4 — đóng F2.5)**.
Đứt giữa đường (Ghi 1 xong, Ghi 2 fail — 0.12): pred thấy mọi trường BẰNG NHAU, chỉ lệch `dev`, và `tx.dev === pid()` ⇒ mã `adopt-incomplete` ⇒ **tự lặp Ghi 2** (nội dung xác định hoàn toàn từ tx — idempotent, không hỏi lại người chơi) thay vì rơi vào nhốt "key riêng CÓ dữ liệu ⇒ không adopt". Sau hai ghi: pred sạch (cùng dev, cùng seq, cùng pend) ⇒ retry như chủ nếu có pend; nếu mirror không pend ⇒ sổ đã thông, ví mở lại hoạt động. Lập luận an toàn THẬT: (1) server idem bảo đảm purse đổi đúng một lần bất kể thiết bị nào retry; (2) ví máy là blob TỪNG thiết bị — mỗi blob áp delta nhiều nhất MỘT lần nhờ applied-marker của chính nó; (3) hai blob đồng bộ last-writer-wins ⇒ đúng MỘT blob sống sót và blob sống chứa đúng một lần áp của nó ⇒ hội tụ một hiệu ứng trên blob sống. **Cái giá phải nói thật:** thao tác giữa chừng của blob thua bị MẤT (residual 6.2.2); **từ chối xác nhận adopt ⇒ khóa chờ đối soát** (6.2.9). pid() nằm trong localStorage (0.21) nên key-trống KHÔNG phân biệt "máy chủ bị xoá" với "máy thứ hai còn sống cùng uid" — không đóng được bằng dữ liệu local; giảm thiểu bằng: xác nhận người chơi tường minh, pend từ mirror có `sent>0` ⇒ không hủy được (chỉ retry/áp), và blob thua nếu hồi sinh sẽ bị pred `mirror-foreign/ahead` khóa. Nếu key riêng CÓ dữ liệu THẬT SỰ khác nguồn (không phải trạng thái dở adopt ở trên) ⇒ không adopt, lock + đối soát.

**Multi-tab cùng thiết bị:** (i) mỗi tab whole-blob save (`main.js:260,1628`) không phá intent vì intent ở key riêng (đóng g); (ii) trước MỖI lần tạo/gửi/áp: đọc lại key riêng từ đĩa, so với bản trong bộ nhớ — lệch ⇒ bỏ bản bộ nhớ, khoá UI; (iii) `navigator.locks.request('hq:econ-tx')` (Web Locks) bọc S0–S5 khi API có — Chrome/Edge/Firefox/Safari 16.4+; (iv) lắng nghe `storage` event: tab khác đổi `huyenquan:tx:v1` ⇒ invalidate bản bộ nhớ. **Residual không đóng hẳn**: hai tab cùng vào S0 trong một tick khi không có Web Locks — cuộc đua đọc-đọc/ghi-ghi vẫn còn (cửa hẹp). Ghi rõ ở mục 6; phương án thu hẹp = đưa quyền tác giả ví lên server (mục 6.3).

**Cloud conflict phần tiền (P1-cloud, REPORT.md:26):** giữ nguyên thiết kế ứng viên: `keepConflictBackup()` (snapshot `huyenquan:v1:conflict` + cờ `state.cloudConflict` khi 409, `account.js:84`), `sync()` chặn auto-useCloud (`:61-65`) khi cờ chưa giải ⇒ dialog 2 thẻ (thời điểm + `L.xu` mỗi bản), `resolveConflict('local'|'cloud')` một writer, `touch()` chặn khi chưa chọn. Chính sách merge: `life.xu`, vật phẩm, `applied`, `tombs` — bản THẮNG nguyên khối (cấm max/sum/union); NGOẠI LỆ duy nhất: `pend` được carry-over (nghĩa vụ của thiết bị, không thuộc bản save nào) — nếu wallet sau chọn `< pend.xu` (deposit) ⇒ `locked='underflow-after-merge'`, không tự trừ âm. `keepLocal` sửa: KHÔNG ghi `s.cloud` trước push — chỉ ghi sau `r.ok` (đóng 0.11).

---

## 2. FILES ĐÍCH (main session hiện thực; workflow không sửa code)

| Hạng mục | File đích | Việc |
|---|---|---|
| Module tx | `src/game/econ-tx.js` (MỚI) | Đọc/ghi key riêng; `pred` + reconcileWallet + nhánh heal S5-tx-fail (§1.2bis; selector marker theo TRƯỜNG `seq` — cấm thứ tự key); verifyReceipt (kèm quy tắc fx-trên-tomb); applyReceipt; retryPending; lockTx (đủ danh mục mã §1.2bis); cancelPreSend; adopt có xác nhận CẢ hai nhánh (có/không pend) + hoàn tất `adopt-incomplete` idempotent; sinh `k` khớp K_RE (tiền tố chữ); export thuần để test Node |
| Cổng vào | `src/game/econ-client.js` | `tx()`; vòng nhánh fallback `:30-36` cho deposit/withdraw khi có intent server; key() gọi 1 lần/intent + ràng buộc K_RE (ký tự đầu là chữ); flush đồng bộ op có k (`:13`) |
| UI | `src/game/econ-ui.js` | `:50-58` gọi `ec.tx`; hiện pend/locked/"đang chờ đối soát"/lý do lớp D; bỏ logic `!r.dup`; purse hiển thị từ tầng trên (không phải fx.purse) |
| Khung state | `src/game/state.js` | `createState` thêm `econTx` mirror (frame `:65-98`); hydrate validation kiểu, additive, không throw (`:102-110`) |
| Server engine | `src/game/econ-core.js` | idem + fx + key-reuse + tomb + **pre-checks trước idem (k BẮT BUỘC + K_RE, xu, dep-cap [giữ miễn trừ `!ctx.local` `:101`], insufficient, ledger-full — mã máy lớp D)** + counter cap fail-closed (idem+tomb ≤ 2000/u) + **op_cancel với ngân sách tomb (counter chung + TOMB_GLOBAL 200k không evict + rate-limit 60 cancel/phút/u)** trong/op cạnh `op_deposit`/`op_withdraw` |
| Giao thức | `src/game/protocol.js` | case `ec` (`:222-224`): với op ∈ {deposit, withdraw, cancel} ⇒ `a.k` BẮT BUỘC — THIẾU hoặc sai K_RE ⇒ drop gói (đóng F2.6 vòng 2 — hiện `a` đi xuyên không kiểm); `EC_OP` (`:143`) thêm `cancel` |
| Relay | `worker/quan-room.js` | `:318` thêm `pid: a.pid` vào ctx |
| Cloud | `src/game/account.js` (+`account-ui.js`) | conflict backup/cờ/dialog/resolve; sửa `keepLocal` `:74`; chặn touch khi conflict |
| Wiring | `src/game/main.js` | `retryPending` (chạy pred trước) khi net online + lúc boot; save() bề mặt lỗi lưu thuộc H3 (ngoài file này, chỉ giao diện) |

---

## 3. BẤT BIẾN TIỀN (map 1-1 với test ở mục 4)

| # | Bất biến (điều kiện kiểm chứng được) | Test |
|---|---|---|
| M1 | Intent bền trước gửi VÀ dấu sent bền trước gói: không gói `ec` nào rời máy khi `tx.pend`/`pend.sent` chưa nằm trên đĩa; setItem fail ở S1 hoặc S2 ⇒ 0 gói gửi | TM1 |
| M2 | Receipt bind `op+xu+k+id`; cùng `k` khác payload ⇒ server TỪ CHỐI (`key-reuse`), client lock/abort — không bao giờ giả dup thành công | TM2 |
| M3 | `applied[k]` là sự thật duy nhất về "máy đã áp"; nhận lại `dup+fx` khi marker đã có ⇒ KHÔNG đổi `L.xu` lần hai | TM3 |
| M4 | Marker + clear-pend trong MỘT `setItem` key riêng (kèm `xuAfter` + `seq` của marker); blob lag một nhịp ⇒ phục hồi bằng GÁN `xuAfter` (idempotent); **selector "marker có seq lớn nhất" hiện thực bằng TRƯỜNG seq — kết quả KHÔNG đổi dù trộn k số nguyên/chuỗi theo thứ tự key bất kỳ (đóng F2.2)**; không bao giờ áp delta lần hai; ghi fail ⇒ pending còn nguyên, không dọn; **S5-tx-fail + blob đã persist mirror mới ⇒ reload ⇒ heal S5-tx-fail, không khóa (đóng F2.4)** | TM4 |
| M5 | Trạng thái unknown (timeout/offline/indeterminate/catch-all) KHÔNG tự xoá theo tuổi hay số lần thử; chỉ mã lớp D (server chứng minh không commit) được abort+tomb | TM5 |
| M6 | Tính đúng của replay KHÔNG phụ thuộc vòng 60 (`inventory.js:134`) hay TTL — replay sau >60 op khác vẫn `dup+fx` nguyên bản, không áp hai lần | TM6 |
| M7 | Intent `mode:'server'` không bao giờ chạy engine local (kể cả offline/srvOff) | TM7 |
| M8 | Identity đổi (`id` hiện tại ≠ `pend.id`) ⇒ khóa và KHÔNG gửi gói nào | TM8 |
| M9 | Hội tụ bảo toàn: mỗi giao dịch `ΔL.xu = ∓xu` đúng 1 lần, `Δpurse = ±xu` đúng 1 lần ⇒ `L.xu + purse` bảo toàn qua mọi điểm dừng a–l (bảng 1.6, gồm hàng l = S5-tx-fail + blob persist), CẢ HAI mode server + local | TM9 |
| M10 | Bảng idem server: đầy cap (counter CHUNG idem+tomb, §1.4) ⇒ op mới bị từ chối rõ ràng (`ledger-full`), receipt cũ KHÔNG bị evict, không prune theo thời gian; idem KHÔNG bao giờ chứa vết của lần chối dứt khoái (pre-checks chạy trước put) | TM10 |
| M11 | Tombstone bền (kèm payload): hủy trước gửi ⇒ `k` chết vĩnh viễn; sau gửi thì không có đường hủy; fx tới trễ trên `k ∈ tombs` ⇒ verify payload + áp đúng 1 lần; cancel tới server sau commit ⇒ trả `committed+fx` (không coi là cancelled) | TM11 |
| M12 | Multi-tab/tab-khác: tab không giữ intent không tạo intent mới khi pend chưa giải; whole-blob save từ tab khác KHÔNG xoá được pend (key riêng) | TM12 |
| M13 | Cloud conflict chưa giải: không nhánh nào tự ghi đè bản máy; cả hai bản phục hồi được; tiền/vật merge nguyên khối, chỉ `pend` carry-over | TM13 |
| M14 | pred: `mirror-foreign` / `mirror-ahead` nhánh-(ii) (**blob từ DÒNG THỜI GIAN khác — backup chéo/restore lệch; KHÔNG phải "rollback bản cũ hơn marker"** — nhánh-(i) S5-tx-fail heal, không khóa) / `mirror-corrupt` ⇒ khóa giao dịch tiền + cảnh báo, không tự chữa; `mirror-behind` (crash giữa hai lần ghi **hoặc rollback blob về bản CŨ**) ⇒ heal bằng gán xuAfter, không khóa; **thiết bị mới (tx trống, mirror không pend) thoát bằng adopt có xác nhận — không khóa vĩnh viễn** | TM14 |
| M15 | `k` TỒN TẠI và khớp K_RE `^[A-Za-z_][A-Za-z0-9_-]{5,31}$` (ký tự đầu chữ/underscore — chặn cả lớp array-index key) ở CẢ HAI đầu (protocol drop gói — kể cả THIẾU `k` — trước khi tới engine; engine tự kiểm lại) ⇒ k không thể phình storage key DO, không thể là key số nguyên thuần; mọi err lớp D là mã máy ổn định để client phân lớp | TM15 |
| M16 | Ngân sách tomb (chống bơm storage DO): `idem`+`tomb` ≤ 2000 mỗi u (counter chung); `TOMB_GLOBAL` ≤ 200.000 key toàn DO; rate-limit 60 cancel/phút/u; đầy/vượt ⇒ `ledger-full`/`bad` lớp D, KHÔNG evict tomb/idem; deposit/withdraw không ghi tomb nên không bị chặn kèm | TM16 |

---

## 4. TEST PLAN (Node + engine thật, mock `net`/`storage` — pattern `scripts/test-game-state.mjs`, `state.js:3`; server chạy worker/mock cô lập, không đụng production; build vào outDir riêng)

**Map 1-1 bắt buộc:**

- **TM1 (M1)** Spy storage + net: bấm deposit ⇒ thứ tự sự kiện là [setItem tx] → [setItem sent] → [gói ec]. Ép `setItem` ném ở S1 ⇒ KHÔNG có gói ec, UI báo chưa lưu. Ép ném ở S2 (ghi sent) ⇒ vẫn KHÔNG có gói ec, đĩa giữ `sent:0`.
- **TM2 (M2)** Server unit (`econ-core.js` + store mock): gửi `deposit k='K', xu=500` commit; gửi lại `k='K', xu=900` ⇒ `{ok:false, err:'key-reuse'}`, purse không đổi. **Thêm (đóng F1):** khách vượt DEP_CAP ⇒ `{err:'dep-cap'}` VÀ `idem:<u>:K` KHÔNG tồn tại trên store; retry cùng `k` sau khi hạn mức thông thoáng (đồng hồ mock sang ngày mới, xu nhỏ hơn) ⇒ xử lý BÌNH THƯỜNG, không `'indeterminate'`, không lock. Tương tự withdraw thiếu tiền ⇒ `'insufficient'` + không vết idem. **Thêm vòng 2 (F2.7):** local-mode (`ctx.local=true`) deposit vượt DEP_CAP ⇒ THÀNH CÔNG (miễn trừ `econ-core.js:101` giữ nguyên — chốt tường minh nhánh §1.5). **Thêm vòng 2 (F2.6):** gọi engine `deposit`/`withdraw`/`cancel` KHÔNG có `k` ⇒ `err:'bad'`, không key DO nào sinh ra.
- **TM3 (M3)** Sau khi đã áp `K1` (marker có): gửi lại `K1` ⇒ nhận `{dup:true, fx, purse: <hiện tại>}` ⇒ `L.xu` KHÔNG đổi (so trước/sau), không toast thành công lần hai; `fx.purse` vẫn là purse gốc (đối soát).
- **TM4 (M4)** Spy `setItem` key riêng: một bước áp = đúng 1 lần gọi, JSON chứa ĐỦ thay đổi (xuAfter mới, applied[k] kèm xuAfter + seq marker, pend=null). Ép ném lỗi ⇒ đọc lại đĩa: pend nguyên vẹn, applied không có k. **Thêm (đóng F4):** cho setItem tx THÀNH CÔNG nhưng `save()` blob ném ⇒ reload ⇒ `L.xu === xuAfter` (không hồi sinh), `pend===null`, mirror đã bắt kịp seq (heal), không áp delta lần hai. **Thêm vòng 2 (F2.2 — chọn marker):** tiêm THẲNG vào `applied` đã lưu trên đĩa (blob mây có thể bị tiêm dù K_RE đã chặn k số nguyên từ cửa vào) các marker với k số nguyên thuần ('123456') lẫn k chuỗi, thứ tự chèn đảo lộn, round-trip qua `JSON.parse` lại ⇒ heal/reconcileWallet vẫn chọn marker theo TRƯỜNG `seq`, KHÔNG theo vị trí trong `Object.keys` (marker giả vị trí "mới nhất" theo key-order KHÔNG được chọn). **Thêm vòng 2 (F2.4 — chạy pred sau reload):** setItem tx NÉM + ép blob persist mirror mới (giả nhịp save 15s `main.js:1192`) ⇒ reload ⇒ pred heal S5-tx-fail: KHÔNG khóa, `L.xu === xuAfter`, pend=null; server idem trả `dup+fx` khớp payload.
- **TM5 (M5)** Ép `pend.at` lùi 8 ngày, `tries=50`; để retry chạy ⇒ pend vẫn còn, không auto-clear, không auto-apply; `err:'indeterminate'` ⇒ lockTx. **Thêm (đóng F6):** phản hồi lớp D (`dep-cap`, `cancelled`, `bad`, `insufficient`, `ledger-full`, `key-reuse`) ⇒ abort+tomb+báo lý do, pend=null, KHÔNG retry 30s mãi; phản hồi `'Lỗi máy chủ kinh tế.'` (catch-all) ⇒ đối xử như lớp U (giữ pend).
- **TM6 (M6)** Commit `K1`; chạy 65 op khác (th_buy/th_sell/mill…); retry `K1` ⇒ `p.ops` đã cuộn qua nhưng idem trả `dup+fx` nguyên bản; purse/L.xu không đổi thêm.
- **TM7 (M7)** `pend.mode='server'` + net offline: gọi mọi đường `ec.call('deposit')` ⇒ spy store engine local KHÔNG nhận op; `L.xu` không đổi.
- **TM8 (M8)** Đổi pid/uid giữa chừng ⇒ spy net: 0 gói gửi; `pend.locked='identity-changed'`.
- **TM9 (M9)** Với deposit VÀ withdraw, chạy kịch bản dừng tại TỪNG điểm a–l liệt kê ở bảng 1.6 (a,b,c,d,e,f,g,h,i,j,k,l — điểm e = dừng giữa hai lần ghi S5; điểm j = S1/S2 ghi fail; điểm k = đua cancel/commit; điểm l = S5 setItem-tx ném + nhịp save 15s persist mirror mới ⇒ heal, không khóa) rồi reload+retry: mỗi điểm kết thúc cùng trạng thái cuối; tổng `L.xu + purse` hằng số. **Chạy CHO CẢ HAI mode** (`server` và `local` — điểm dừng local-mode: flush đồng bộ fail, reload giữa engine-ghi và marker; đóng lỗ coverage F9/F11-cuối).
- **TM10 (M10)** Đầy 2000 idem của `u` ⇒ op mới ⇒ `{err:'ledger-full'}`; các idem cũ vẫn đọc được nguyên vẹn; thử đợi 31 ngày (đồng hồ mock) ⇒ không mục nào biến mất.
- **TM11 (M11)** Hủy khi `sent===0` ⇒ tomb ghi bền (kèm payload); retry/cố gửi `k` ⇒ từ chối cả client lẫn server (`cancelled`). Thử hủy khi `sent>0` ⇒ API từ chối (chỉ đối soát). **Đua thứ tự server (đóng F2-đuôi/F11):** (i) gói `cancel(k)` tới SAU khi op cùng `k` đã commit ⇒ server trả `{err:'committed', fx}`; client đang có tomb k ⇒ verify payload tomb ⇒ áp đúng 1 lần (marker chặn lần 2), purse đã cộng thì L.xu bị trừ đúng 1 lần; (ii) cancel tới TRƯỚC ⇒ tomb server, op sau đó `cancelled`.
- **TM12 (M12)** Hai "tab" (2 bản state bộ nhớ + 1 storage chung, mô phỏng `storage` event): tab B có pend của A ⇒ B không tạo intent mới; tab B `save()` whole-blob ⇒ đọc key riêng: pend của A còn nguyên. (Lane có Web Locks: chạy thật 2 page worker? — nếu môi trường không có `navigator.locks`, ghi nhận residual như mục 6.4.)
- **TM13 (M13)** Hai storage độc lập cùng uid: tạo 409 như TA1 cũ; khi cờ chưa giải, `sync()` không `useCloud` (đĩa không đổi); chọn 'cloud' khi có pend ⇒ pend carry-over, wallet = bản mây nguyên khối (không max/sum); chọn 'local' ⇒ push rev mây, hết 409 lặp (3 lần touch kế tiếp sạch); cả 2 bản đọc lại được (backup + GET).
- **TM14 (M14)** pred — viết lại vòng 2 cho đủ hướng: (i) **mirror-ahead từ dòng thời gian khác**: tx seq n của máy này + blob cùng dev nhưng seq n+5 KHÔNG khớp pend nào ⇒ `mirror-ahead` khóa, `L.xu` không tự đổi, marker không tự xoá; (i-b) **rollback blob về bản CŨ hơn tx** ⇒ `mirror.seq < tx.seq` ⇒ mirror-behind ⇒ HEAL (không khóa — sửa nhãn sai "rollback = mirror-ahead" của v4); (ii) seq bằng nhưng pend khác ⇒ `mirror-corrupt` lock; (iii) mirror.dev ≠ tx.dev ⇒ `mirror-foreign` lock, KHÔNG adopt tự động; (iv) **adopt (đóng F2.1/F2.5)**: thiết bị mới (tx trống) + mirror KHÔNG pend ⇒ xác nhận ⇒ 2 ghi xong ⇒ pred sạch ⇒ ví hoạt động lại (không khóa vĩnh viễn); chèn fail vào Ghi 2 ⇒ `adopt-incomplete` ⇒ tự lặp Ghi 2 ⇒ pred sạch; người chơi từ chối adopt ⇒ khóa chờ đối soát; (v) mirror-ahead-S5 (bảng 1.6-l) ⇒ heal không khóa.
- **TM15 (M15)** Gửi `ec` deposit với `k` 16KB / ký tự lạ / quá ngắn ⇒ `parseClient` trả null (gói chết trước engine); trực tiếp gọi engine với k sai K_RE ⇒ `err:'bad'`, không key DO nào được tạo (list prefix `idem:`/`tomb:`); **thêm vòng 2 (F2.6):** gửi `ec` deposit/withdraw/cancel KHÔNG có trường `k` ⇒ `parseClient` trả null VÀ gọi thẳng engine với `a={xu:100}` ⇒ `err:'bad'`, không key DO sinh ra; **thêm vòng 2 (F2.2):** k toàn chữ số ('123456') bị K_RE từ chối ở cả hai đầu; `key()` sinh 1000 lần ⇒ 1000/1000 khớp K_RE và 1000/1000 ký tự đầu là chữ.
- **TM16 (M16)** Ngân sách tomb: (i) 1940 idem + 60 tomb của cùng `u` ⇒ cancel thứ 61 ⇒ `err:'ledger-full'` (counter chung 2000), mọi idem/tomb cũ đọc được nguyên vẹn; (ii) đạt `TOMB_GLOBAL` (mock hạ trần về 10 key) ⇒ cancel tiếp theo ⇒ `ledger-full`, KHÔNG tomb nào bị xoá; (iii) 61 cancel trong 1 phút cùng `u` ⇒ `err:'bad'` (rate-limit); (iv) sau khi tomb đầy, deposit/withdraw của cùng `u` VẪN chạy bình thường (hai op không ghi tomb — kiểm bằng spy store).

**Bổ trợ (không đổi map 1-1):**
- **TS1** Health-load: state cũ (không `econTx`) ⇒ hydrate giữ nguyên mọi khóa cũ, thêm mirror rỗng; khóa lạ/sai kiểu trong `econTx` bị bỏ, phần còn lại sống (bài học H1: roundtrip + biên + state cũ thiếu key; KHÔNG cộng thưởng/mở cảnh giới lại khi load — không đường nào của thiết kế này đổi realm/pháp/incarnation).
- **TS2** UI: nút Gửi/Rút khóa khi pend; trạng thái "Đang chờ đối soát" hiện rõ; không bao giờ hiện "đã gửi/rút" khi fail; lý do lớp D hiển thị đúng từng mã.
- **TS3** Lane thủ công dev:mmo thật: TB kiểu TM1/TM6 — ngắt WS giữa chừng bằng DevTools sau commit, reload, đối soát lại (bổ khoảng trống "chưa mô phỏng lỗi trên máy chủ đang chạy" của REPORT).
- **TS4** sendBeacon: pagehide có dirty ⇒ beacon đi nhưng KHÔNG coi là đã lưu (0.20) — kiểm cờ UI không chuyển "đã lưu".

---

## 5. HOLES CLOSED — 8 ràng buộc chủ sở hữu

| # | Ràng buộc | Đóng bằng |
|---|---|---|
| 1 | Durable intent trước send; storage fail ⇒ chưa gửi; unknown không tự xoá theo tuổi/lần thử | S1+S2 (ghi bền TRƯỚC gửi — intent lẫn dấu sent; M1, TM1); lockTx + không auto-clear (M5, TM5); abort chỉ theo mã lớp D (S3) |
| 2 | Receipt bind identity+op+amount+key; cùng key khác payload ⇒ TỪ CHỐI | `fx` + `key-reuse` (1.4), verifyReceipt + fx-trên-tomb (M2/M11, TM2/TM11) |
| 3 | Server dup không biết máy đã áp ⇒ applied-marker riêng + ví ghi CÙNG state blob, ghi fail không dọn pending, RAM nhất quán | M3 + M4. **Nói rõ chênh chữ H4-3:** marker+pend ở key riêng, ví ở blob — HAI lần ghi thay vì một; bù bằng `xuAfter` + reconcileWallet-theo-gán (pred §1.2bis) phát hiện và lành mọi trạng thái tx-mới/blob-cũ; ghi fail không dọn pending giữ nguyên |
| 4 | Cloud chọn/thay/rollback, đổi identity, multi-tab phải xét; DEP_CAP chỉ giới hạn quy mô | 1.7 (conflict nguyên khối + carry-over pend; identity lock; multi-tab key-riêng + Web Locks + residual lộ rõ); pred ba hướng (M14, TM14); DEP_CAP giữ vai trò cũ — chối bằng mã lớp D TRƯỚC khi ghi idem nên không tự đầu độc sổ (M10, TM2) |
| 5 | Pending vào cloud có rollback/copy marker — device-local tách vẫn phải khóa khi chưa phân giải | Mirror lên mây; thiết bị không phải chủ ⇒ khóa (M13 một phần, TM13); **blob từ dòng thời gian khác (backup chéo/restore lệch) ⇒ `mirror-ahead` khóa; rollback blob về bản CŨ ⇒ `mirror-behind` heal (M14, TM14 — sửa nhãn sai của v4)**; adopt chỉ qua xác nhận người chơi (CẢ nhánh không pend, §1.7) |
| 6 | Ring 1000/TTL 30 ngày không đủ; không prune pending 7 ngày | Bảng idem từng khóa không prune + cap fail-closed (M6, M10; TM6/TM10) |
| 7 | Immutable receipts riêng ⇒ purse+receipt transaction thật; tombstone cancel bền; cap fail-closed không evict; giới hạn vĩnh viễn cần UX rõ không khóa âm thầm | 1.4 (idem riêng, tomb server+client kèm payload, counter cap + `ledger-full` lớp D rõ); M10/M11 |
| 8 | Bản architect chỉ là ỨNG VIÊN — cần independent reviewer; không gọi exactly-once khi chưa đủ | Đầu file ghi trạng thái ứng viên; mục 6 không dùng "exactly-once" và liệt kê đường chưa đóng kèm phương án thu hẹp server-authority |

---

## 6. PHẠM VI BẢO ĐẢM (NÓI THẬT — đọc trước khi hứa gì với người chơi)

### 6.1. ĐẢM BẢO (có test chứng minh trong điều kiện chạy test)

1. **Một thiết bị, một tab, định danh không đổi**: giao dịch deposit/withdraw hội tụ đúng MỘT hiệu ứng trên mỗi chân (ví máy, ví chợ) qua TỪNG điểm dừng a–l của bảng 1.6, với cơ chế nêu rõ cho từng điểm: mất ack sau commit ⇒ retry cùng k (`dup+fx`); reload giữa chừng ⇒ bảng 1.6; **ghi lưu fail ⇒ S1/S2 fail chưa gửi (0 giao dịch), S5 setItem-tx fail khi blob CHƯA kịp persist mirror mới ⇒ giữ pending (retry cùng k), S5 setItem-tx fail khi blob ĐÃ persist mirror mới (nhịp save 15s `main.js:1192`) ⇒ heal S5-tx-fail khi load — hoàn tất, không khóa, không cảnh báo sai "nguồn ngoài" (đóng F2.4 vòng 2), S5 split-write tx-ok/blob-fail ⇒ reconcile bằng GÁN `xuAfter` khi load (không hồi sinh ví)**; replay sau >60 giao dịch ⇒ idem. Còn lại (mirror-ahead NGOÀI nhánh S5-heal, mirror-corrupt, mirror-foreign chưa/chưa thể adopt, indeterminate) KHÔNG hội tụ thành giao dịch hoàn tất — hội tụ thành KHÓA fail-closed chờ đối soát: đó là bảo đảm "không mất khả năng hồi phục" (6.1.2), không phải hội tụ giao dịch. **Thiết bị mới / khôi phục storage (0.21): thoát khóa bằng adopt có xác nhận — áp dụng CẢ nhánh mirror không pend (§1.7, đóng F2.1 vòng 2); không còn khóa vĩnh viễn không đường ra, trừ khi người chơi từ chối adopt (6.2.9).** Cách phát biểu đúng: "**at-least-once hiệu ứng server + idempotent replay + marker áp đúng một lần trên thiết bị** trong điều kiện nêu". KHÔNG dùng chữ "exactly-once". *(v3 từng gộp tất cả vào "kể cả ghi lưu fail" — thu hẹp lại theo reviewer F8; v5 thêm hàng l + heal S5-tx-fail + cửa adopt theo reviewer vòng 2.)*
2. **Không mất khả năng hồi phục**: mọi trạng thái không suy ra được (timeout, indeterminate, receipt lệch, identity đổi, ví âm, lệch mirror ba hướng) ⇒ fail-closed: khóa + cảnh báo + đường đối soát; intent không bao giờ tự biến mất. Trạng thái SUY RA ĐƯỢC (mã lớp D, và nhánh pred S5-tx-fail) xử lý dứt khoát — không treo.
3. **Không trộn hai sổ**: intent server không rơi vào sổ local.
4. **Cloud conflict**: không tự ghi đè; hai bản luôn phục hồi được; tiền/vật nguyên khối.

### 6.2. KHÔNG ĐẢM BẢN (ngoài phạm vi — kèm lý do và hướng thu hẹp)

1. **Multi-tab đồng thời thật sự khi không có Web Locks API**: hai tab cùng tạo/applied trong cùng tick vẫn có thể đua (localStorage không có lock chéo). Lý do: toàn bộ game state là single-blob last-writer-wins (`state.js:125-127`), kiến trúc hiện hữu. Giảm thiểu: key riêng + đọc-lại-trước-khi-động + storage event. Thu hẹp triệt để: đưa wallet quyền tác giả lên server (6.3) hoặc khoá trò chơi một tab (out of scope).
2. **Khôi phục bản lưu cũ (backup import / cloud rollback về trước thời điểm áp) và đua hai thiết bị qua adopt**: có thể hồi sinh số dư ví máy đã chi (bản chất local-authoritative wallet + snapshot; server idem vẫn chặn hiệu ứng kép trên purse). Phát hiện qua pred (`mirror-ahead`/`mirror-foreign`) ⇒ khóa, nhưng không "hoàn tác rollback". **Mở rộng theo reviewer F5:** blob THUA trong last-writer-wins (kể cả blob của thiết bị tạo intent nếu adopt đã chạy trên máy khác) mất toàn bộ thao tác giữa chừng — hội tụ một hiệu ứng trên BLOB SỐNG, không phải trên mọi blob. Thu hẹp: 6.3.
3. **Sổ guest ≠ sổ tài khoản**: đăng nhập/đăng xuất đổi `u` (0.16) — tiền ví chợ của khách không tự dời sang tài khoản; chỉ khóa + giải thích, không tự gộp. Thu hẹp: op migration một chiều do server xử lý (thiết kế riêng, chưa trong file này).
4. **sendBeacon pagehide không ack** (0.20): bản đẩy không xác nhận được; thiết kế không khẳng định beacon mất dữ liệu, chỉ không dựa vào nó — mọi phục hồi đều qua retry có ack.
5. **Crash server DO giữa các `put` của idem**: trả `indeterminate` và khóa phía client (fail-closed) — không tự lành; cần admin đối soát tay. Với thứ tự mới ở 1.4(2), cửa sổ này là đường DUY NHẤT còn lại sinh `done:false`. Tần suất cực hẹp nhưng ≠ 0.
6. **Các op tiền thuần server** (`th_buy`, `mk_buy`, `vn_fund`, `cv_fund`, `dv_book`… — danh sách `econ-client.js:29`): chỉ đổi purse, không chân ví máy — giữ hành vi `dup` hiện có, chưa có bảng idem riêng; nằm ngoài P1-ví.
7. **P1-C (feedback lưu thất bại), P1-D (360px), H1 (hydrate), H2 (cloud tổng thể), H5, H6**: thiết kế riêng; file này chỉ đụng phần giao (atomic save, mirror trong khung state).
8. **Bơm storage Economy DO qua tomb cancel bằng pid xoay vòng (đóng F2.3 bằng giới hạn, không triệt để)**: idem+tomb có cap mỗi u (2000, counter chung) và tomb có trần toàn cục fail-closed (TOMB_GLOBAL 200.000, không evict — M16), NHƯNG `u = stableId(pid)` với pid sinh phía client (`quan-room.js:134`, `net.js:27-32`) ⇒ kẻ tấn công tạo vô hạn namespace, mỗi namespace ≤ 2000 mục — tổng storage DO vẫn phình dần đến TOMB_GLOBAL, sau đó MỌI cancel trả `ledger-full` (tính năng cancel chết cho mọi người; **deposit/withdraw KHÔNG ghi tomb nên không bị chặn**). Đóng triệt để cần identity gắn auth/room hoặc giới hạn tầng transport — thiết kế riêng, ngoài file này; v5 chỉ chặn biên fail-closed + residual này.
9. **Mirror-ahead ngoài nhánh S5-heal và mọi lệch không suy-ra-được ⇒ khóa chờ admin (đóng F2.8-c)**: pred chỉ heal được S5-tx-fail (pend-match, §1.2bis-(i)) và mirror-behind; blob từ dòng thời gian khác (backup chéo thiết bị / restore lệch) ⇒ `mirror-ahead` khóa — KHÔNG tự hoàn tác, KHÔNG tự gộp (6.2.2). **Từ chối adopt — hoặc mirror đến từ nguồn không tin được — ⇒ khóa vĩnh viễn chờ đối soát tay (đóng F2.1 nói đủ: adopt là CỬA, không phải bảo đảm).**

### 6.3. Phương án thu hẹp server-authority (khi 6.2.1/6.2.2 gây thiệt hại thật)

Nâng cấp: server giữ CẢ HAI chân — wallet và purse đều là số dư trên Economy DO (client chỉ là cache hiển thị + hàng chờ lệnh có `k`). Mọi cạnh tiền là chuyển khoản nội bộ DO trong một invocation duy nhất ⇒ local rollback/multi-tab/adopt trở nên vô hại (đọc lại số dư thật). Chi phí: mất offline-first cho ví máy (phải có số dư cục bộ tạm + đối soát khi online — chính là hai-ví hiện tại mở rộng), thêm round-trip. Quyết định thuộc main session + reviewer; thiết kế này giữ nguyên phạm vi local-authoritative wallet như hiện hữu và chỉ đóng các lỗ đóng được.

### 6.4. Trách nhiệm duyệt

Ứng viên này phải qua independent reviewer (verify-glm) phản biện cả 16 bất biến + residual (6.2.1, 6.2.2, 6.2.8, 6.2.9) trước khi code. Reviewer phải đặc biệt kiểm: (i) lập luận adopt BẢN MỚI ("một lần áp trên blob sống nhờ LWW + marker từng blob" — đã bỏ bản "cùng base" sai của v3); (ii) pred §1.2bis đủ chặt cho ba hướng lệch + hướng heal-theo-gán **+ nhánh tách mirror-ahead-(i)/(ii) + trường hợp tx-rỗng**; (iii) thứ tự pre-checks-trước-idem của 1.4(2) không còn nhánh tự đầu độc **và `k` bắt buộc đủ chặn client bỏ trường k**; (iv) reconcileWallet không hồi sinh ví và không áp delta hai lần ở điểm dừng e; (v) tính đủ của key riêng chống whole-blob clobber; (vi) **selector marker theo TRƯỜNG seq không phụ thuộc thứ tự key object (kể cả k số nguyên — đã kiểm chứng Node: `Object.keys`/`JSON.parse` đặt key số nguyên lên trước mọi key chèn)**; (vii) **ngân sách tomb (counter chung + TOMB_GLOBAL + rate-limit) không mở cửa evict và không đụng deposit/withdraw**; (viii) **adopt CẢ HAI nhánh (có/không pend) + hoàn tất `adopt-incomplete` idempotent + Ghi 2 bắt buộc ghi lại mirror `dev := pid()`**.

---

## 7. KHÔNG ĐỤNG

- Contract tiền FROZEN (payout công thức) — không liên quan sổ econ này.
- `mergeCloud` (`auth-core.js:104-114`) không đổi cho tiền/vật (nguyên khối); ngày sinh giữ flow hiện hành.
- Vòng `p.ops` 60 mục và `INV.ledger` cho op KHÔNG phải deposit/withdraw: giữ nguyên vai trò cũ.
- Các file đồ hoạ đang dirty: không reset/stash/git add -A/commit/deploy; mọi test chạy mock cô lập, build outDir riêng.

---

## 8. LỊCH SỬ DUYỆT — v4 đóng 11 phát hiện của reviewer vòng 1

| # (mức) | Phát hiện reviewer | Đóng bằng |
|---|---|---|
| F1 (high) | Thứ tự server tự đầu độc idem: cap-check chạy sau `put idem{done:false}` ⇒ reject thường nhật (DEP_CAP `econ-core.js:25,101`) để lại vết ⇒ retry mãi `indeterminate` ⇒ khóa vĩnh viễn | 1.4(2) viết lại: mọi pre-check dứt khoát (K_RE, xu, dep-cap, insufficient, ledger-full) chạy TRƯỚC put idem; sau idem chỉ còn commit/crash; TM2 mở rộng kiểm "reject ⇒ không vết idem, retry sau vẫn chạy" |
| F2 (high) | S2 không nhánh ghi-fail: sent-mark fail ⇒ đĩa `sent:0` trong khi gói đã đi ⇒ Hủy được ⇒ server đã commit nhưng client mất pend ⇒ in xu | S2 đảo thứ tự **ghi sent TRƯỚC khi gửi** — `sent:0` trên đĩa luôn đúng nghĩa "chưa từng gửi"; setItem fail ⇒ chưa gửi (TM1); kèm quy tắc fx-trên-tomb + đua cancel/commit (TM11) đóng nửa server |
| F3 (high) | Predicate lệch mirror không định nghĩa; 3 chỗ mâu thuẫn (cảnh báo/retry/khóa) — hiện thực phải đoán | §1.2bis `pred` đầy đủ: mirror-foreign / mirror-ahead (khóa) / mirror-behind (heal theo hướng, có reconcileWallet) / mirror-corrupt (khóa); retryPending chạy pred trước; M14/TM14 viết lại theo đúng predicate |
| F4 (medium) | Vi phạm chữ H4-3 (marker+ví phải cùng MỘT state blob): S5 hai lần ghi; quota-đầy-đúng-lúc-ghi-marker ⇒ ví hồi sinh tiền đã deposit | Nói rõ chênh chữ ở 1.1(4)/S5/§5-3; bù bằng `applied[k].xuAfter` + reconcileWallet GÁN tuyệt đối (idempotent) tại pred heal; TM4 mở rộng kiểm split-write |
| F5 (medium) | Lập luận adopt "hai máy cùng base ⇒ cùng kết quả" sai; mâu thuẫn nguyên tắc 1.1; pid() không phân biệt máy | §1.7 adopt viết lại: lập luận thật (LWW single-survivor blob, mỗi blob một marker), xác nhận người chơi tường minh, không tự adopt, cái giá ghi vào 6.2.2; 6.4(i) đổi sang kiểm bản mới |
| F6 (medium) | S3 gộp err:'error' (catch-all, chứa cả từ chối dứt khoát) vào unknown ⇒ tự retry mãi pend không bao giờ thành công | S3 chia Lớp D (mã máy: cancelled/key-reuse/bad/dep-cap/insufficient/ledger-full ⇒ abort+tomb) / Lớp U (timeout/offline/indeterminate/catch-all ⇒ giữ pend); 1.4(2c) trả mã máy; TM5 mở rộng |
| F7 (medium) | `k` thành storage key DO nhưng không kiểm biên (protocol pass-through, "≤24 ký tự" không enforce, protocol.js thiếu trong §2, EC_OP thiếu cancel) | K_RE `^[A-Za-z0-9_-]{6,32}$` enforce ở key() + protocol.js (drop gói) + econ-core (err:'bad'); §2 thêm hàng protocol.js; EC_OP thêm cancel; M15/TM15 |
| F8 (medium) | 6.1.1 "kể cả ghi lưu fail" nói quá — hai đường (cap-poison, split-write) không hội tụ | 6.1.1 viết lại: liệt kê từng điểm fail và cơ chế hội tụ tương ứng; phần còn lại hội tụ thành KHÓA (fail-closed), tách khỏi bảo đảm hội tụ giao dịch |
| F9 (low) | Bảng 1.6 hàng e claim nhị phân che trạng thái thứ ba (tx mới/blob cũ); TM9 tự tham chiếu nên điểm thiếu không được test | Hàng e định nghĩa lại đúng (split-write ⇒ heal theo gán; blob-mới/tx-cũ không tồn tại theo thứ tự ghi); bảng thêm j, k; TM9 liệt kê a–k tường minh + cả hai mode |
| F10 (low) | fx 'purse nguyên bản' vs S6 hiển thị `me.purse = fx.purse` ⇒ UI hiện số dư chợ cũ sau dup-replay | 1.4(1): phản hồi dup kèm purse HIỆN TẠI tầng trên; S6 dùng purse tầng trên; fx.purse chỉ đối soát (TM3 kiểm cả hai giá trị) |
| F11 (low) | Trích "REPORT.md P1-A/P1-B" — nhãn không tồn tại (grep = 0); đua cancel↔commit phía server không có test | Đầu file trích lại đúng REPORT.md:26/:36; TM11 thêm hai thứ tự đua cancel/commit |

---

## 9. LỊCH SỬ DUYỆT — v5 đóng 8 phát hiện của reviewer vòng 2

| # (mức) | Phát hiện reviewer | Đóng bằng |
|---|---|---|
| F2.1 (high) | Thiết bị mới / xoá localStorage (0.21): tx key trống, blob mây đổ về `state.econTx.dev` = pid cũ ⇒ pred quy tắc 1 bắn `mirror-foreign` ⇒ S0 chặn TOÀN BỘ deposit/withdraw kể cả khi mirror KHÔNG có pend; §1.7 v4 chỉ định nghĩa adopt cho "key trống + mirror CÓ pend" ⇒ nhánh không pend không có đường khởi tạo lại quyền sở hữu sổ tx — khóa vĩnh viễn chờ admin trên mọi thiết bị thứ hai/mọi vụ khôi phục storage; 6.1.1/6.2 không công bố | §1.2bis thêm trường hợp **tx RỖNG** (mirror trống ⇒ tx sạch; mirror có dữ liệu ⇒ khóa + adopt) + §1.7 adopt viết lại chạy cho **CẢ nhánh không pend** (xác nhận người chơi, 2 ghi); S0 trỏ nút adopt; 6.1.1 ghi cửa thoát; 6.2.9 residual "từ chối adopt ⇒ khóa chờ admin"; TM14(iv) |
| F2.2 (high) | Schema `applied[k] = {op, xu, id, purse, xuAfter}` KHÔNG có seq nhưng heal/prune nói "marker có seq lớn nhất" — selector không hiện thực được đúng chữ; hiện thực theo thứ tự key object bị phá có chủ đích: K_RE v4 cho k toàn chữ số, chuỗi số ≤ 4294967294 là array-index property (JS duyệt số-trước-chuỗi; JSON.parse xếp lại — kiểm chứng Node: `98765,123456,abc123,zzz`) ⇒ marker giả "mới nhất" ⇒ reconcileWallet GÁN `L.xu := xuAfter` sai ⇒ sửa ví máy; TM4/TM14 không kiểm chọn-marker | Thêm trường `seq` vào từng marker (§1.2) + **selector bắt buộc theo TRƯỜNG seq** (cấm thứ tự key — đoạn "Selector marker" riêng ở §1.2) + prune theo seq nhỏ nhất; **K_RE đổi `^[A-Za-z_][A-Za-z0-9_-]{5,31}$`** giết cả lớp array-index key + `key()` tiền tố chữ; M4/M14 viết lại; TM4 (rải k số nguyên + JSON round-trip), TM14, TM15 (k '123456' bị chặn hai đầu) |
| F2.3 (medium) | Cancel với k ngẫu nhiên hợp lệ: mỗi lần một dòng `tomb:<u>:<k>` mới — không counter, không cap, không prune ⇒ bơm storage Economy DO chung không giới hạn; u = stableId(pid) với pid tự sinh client ⇒ xoay pid nhân bản vô hạn không cần đăng ký; DO đầy ⇒ put ném ⇒ catch-all `econ-core.js:66` = lớp U ⇒ MỌI người chơi lock/indeterminate tiền; TM10 chỉ test cap idem, §6.2 không liệt kê | 1.4 op_cancel: **counter CHUNG idem+tomb ≤ 2000/u + TOMB_GLOBAL 200.000 không evict + rate-limit 60 cancel/phút/u** (đều lớp D, không ghi khi chối); M16 + TM16 mới; §6.2.8 residual nói thật (xoay pid vẫn phình đến trần — chỉ chết cancel, deposit/withdraw không ghi tomb) |
| F2.4 (medium) | S5 ghi tx key THẤT BẠI ⇒ nhịp save() 15s `main.js:1192` persist blob gồm mirror mới (pend=null, applied[k], seq n+1) — tx đĩa vẫn pend≠null seq n ⇒ reload ⇒ pred thấy mirror.seq > tx.seq ⇒ mirror-ahead ⇒ khóa + cảnh báo "nguồn ngoài" SAI SỰ THẬT (giao dịch đã thành công, receipt trong mirror.applied, idem done — đối soát được); justify "chỉ xảy ra khi blob bị thay từ nguồn ngoài" sai; bảng 1.6 thiếu hàng S5-tx-fail; TM4 dừng ở đọc đĩa, không chạy pred sau reload | §1.2bis mirror-ahead tách **(i) S5-tx-fail HEAL** (điều kiện pend-match + payload-match + `lifeXu === xuAfter`, hoàn tất idempotent, không khóa) / **(ii) timeline khác ⇒ khóa**; bảng 1.6 thêm hàng **l**; đuôi S5 chỉ rõ nhịp 15s; TM4 (chạy pred sau reload), TM9 a–l, 6.1.1 cập nhật |
| F2.5 (medium) | Mâu thuẫn adopt: sau `tx := mirror (dev := pid())`, pred quy tắc 1 so mirror.dev (pid máy A) ≠ tx.dev (pid máy B) ⇒ mirror-foreign ⇒ lockTx ⇒ "retry như chủ" không bao giờ chạy; blob save fail (0.12) ⇒ khóa vĩnh viễn; mã 'pend-foreign' không có trong danh mục §1.2bis — người hiện thực phải đoán | §1.7 adopt **hai ghi**: Ghi 2 bắt buộc ghi lại mirror `dev := pid()`; đứt giữa đường ⇒ mã `adopt-incomplete` **tự hoàn tất Ghi 2** (idempotent, không hỏi lại) thay vì nhốt "key có dữ liệu ⇒ không adopt"; §1.2bis thêm **danh mục mã lockTx đầy đủ** (mirror-foreign/ahead/corrupt, pend-foreign, adopt-incomplete, …); TM14(iv) |
| F2.6 (medium) | Client sửa/robot gửi deposit/withdraw KHÔNG có k — chuỗi hiện hữu chạy trơn (protocol.js:222-224 pass-through; econ-core.js:99 `if (a.k && …)`; inventory.js:130 `if (key && …)` ⇒ ledger không khử trùng) — M2/M6 chỉ đúng cho client trung thực, mâu thuẫn 1.1(2) "server là hàng rào duy nhất"; DEP_CAP kìm deposit nhưng withdraw không cap không dedup | 1.4(2c): **k BẮT BUỘC cho deposit/withdraw/cancel — thiếu ⇒ `err:'bad'` lớp D** (pre-check trước khi ghi idem); §2 protocol: **thiếu ⇒ drop gói**; M15/TM15 thêm case missing-k ở cả hai đầu; TM2 thêm engine case |
| F2.7 (low) | §1.5 "cùng pre-checks/thứ tự" mâu thuẫn §1.4(2c) "giữ nguyên công thức :98-101" vốn có miễn trừ `!ctx.local` (econ-core.js:101 — offline KHÔNG bị cap): không chốt nhánh ⇒ hiện thực dàn trải hoặc chặn offline-first; TM2/TM9 không chốt nhánh nào được test | 1.4(2c) + §1.5 nói tường minh **ĐÚNG MỘT khác biệt**: DEP_CAP giữ miễn trừ offline (`:101`) — offline một mình không cap, đúng offline-first; mọi pre-check khác (k bắt buộc, xu, insufficient, ledger-full) đồng nhất hai mode; TM2 thêm case local-mode vượt cap ⇒ thành công |
| F2.8 (low) | Mục 6 chưa nói thật: (a) khóa vĩnh viễn thiết bị mới/khôi phục không nằm trong bất biến lẫn residual; (b) bơm storage DO qua tomb vắng; (c) S5-tx-fail → mirror-ahead lock vắng (6.1.1 trình a–k như đủ); (d) M14 gán mirror-ahead = "rollback bản cũ hơn marker" SAI (rollback bản cũ ra mirror-behind/heal; mirror-ahead chỉ từ timeline khác) | (a) 6.1.1 + 6.2.9; (b) 6.2.8 + M16/TM16; (c) 6.1.1 + bảng 1.6 hàng l + TM4/TM9; (d) M14 viết lại nhãn + TM14(i)/(i-b) phân biệt hai hướng rollback-vs-timeline; 6.4 thêm (vi)(vii)(viii) |
