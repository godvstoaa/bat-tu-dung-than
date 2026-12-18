# HYDRATE-CLOUD-DESIGN — H1 hydrate 5 khóa + H2 xung đột bản mây + H3 phản hồi lưu fail

> **[ĐÃ BỊ THAY THẾ — 2026-11-17] thiết kế lập trước khi code.** Phần đã thành mã, kèm cơ chế và giới hạn thật, nằm ở [GAME-RECOVERY-IMPLEMENTED](GAME-RECOVERY-IMPLEMENTED.md). **KHÔNG coi mọi mục dưới đây đều đã làm** — phần chưa có phải mở mã kiểm trước khi tin. Nội dung dưới giữ nguyên làm căn cứ thiết kế.

Thiết kế cho main session tự code (việc này chỉ viết .md, không sửa code). Mọi dẫn chứng `file:line` là code hiện có, đã đọc trong lượt này (working tree, không reset/stash gì). Nguồn: ask IMPLEMENTATION-HANDOFF H1–H3 + repro node thuần đã được 2 agent độc lập xác nhận.

Ràng buộc chung từ ask: mọi thay đổi **additive có validation**, giữ state cũ chạy được, KHÔNG tùy tiện hydrate mọi key, không cộng thưởng/mở cảnh giới lại khi load; bản local phải phục hồi được trước mọi thay thế; KHÔNG cập nhật rev để tự ghi đè máy khác; không bao giờ hiện «đã lưu» khi fail.

---

## 0. Hiện trạng (đã đọc, làm căn cứ)

| Sự kiện | Vị trí | Hệ quả |
|---|---|---|
| `hydrate` chỉ chép key có trong khung `createState` | `src/game/state.js:102-110` (vòng lặp `:105` theo `Object.keys(s)`), khung `:65-98` | Key nào không khai báo trong khung sẽ bị BỎ khi đọc lại |
| Khung THIẾU 5 khóa | `state.js:65-98` không có `realm`/`phap`/`incarnation`/`ascended`/`lifeXpStart` | Repro: tạo state → gán 5 giá trị → `saveState` → `loadState` → cả 5 `undefined` |
| Writer 5 khóa | `realm.js:24` (`s.realm = { idx, tries: 0, last: null }`), `realm.js:74` (`s.phap = {}`), `luanhoi.js:87` (`s.incarnation`), `luanhoi.js:89` (`s.ascended`), `main.js:1024` (`state.lifeXpStart = state.xp \|\| 0`) | `phap` đã trả Phúc Khí (40–120+/tầng, `realm.js:77-85`) bị xoá sạch mỗi reload; `lifeXpStart` reset mỗi reload → `weigh` (`luanhoi.js:32`, gọi `main.js:1047`) mất Phúc Khí kiếp này |
| `realmState` suy lại idx từ rawLevel khi thiếu `s.realm` | `realm.js:20-27` | Hợp lệ cho state pre-P20; nhưng vì hydrate làm rơi `realm`, người đã CỐ Ý không đột phá (vd rawLevel 25, dừng Trúc Cơ) bị tự mở lên Nguyên Anh sau mỗi reload |
| Bạn đọc 5 khóa | `life-ui.js:64-77` (realm/phap/ascended), `main.js:996,1047,1054,1108,1172,1237,1253,1260` (phap/realm/lifeXp), `fortune-npc.js:91` (incarnation) | Sửa khung + validation là đủ, không phải sửa từng bạn đọc |
| `loadState` hỏng → giữ bản cũ ở `KEY + ':corrupt'` | `state.js:118-122` | Tiền lệ đặt tên khóa phụ `<KEY>:…` — dùng tiếp cho backup |
| sync: linked + mây mới hơn → TỰ dùng bản mây rồi reload | `account.js:61-65` (`useCloud` `:68-72`), `main.js:1759` và `:1763` (`location.reload()` vô điều kiện) | Thay state máy không hỏi, không có bản dự phòng nào |
| `useCloud` ghi storage qua `save()` nuốt lỗi | `account.js:46` (`catch { /* đầy bộ nhớ */ }`), `:68-72` | Ghi fail vẫn coi như xong → reload; may mắn là `setItem` nguyên tử nên giá trị cũ còn, nhưng merged chưa từng được ghi |
| `keepLocal` đặt `s.cloud = { uid, rev, at: 0 }` TRƯỚC khi push | `account.js:74` | Push fail (offline) → state trong bộ nhớ đãclaim rev mây; `save()` sau đó ghi rev ảo xuống máy → lần sync sau `:61` thấy «máy ≥ mây» → `none` → tiến độ máy không bao giờ lên mây |
| push 409 conflict → `dirty = false` | `account.js:84` | `synced` (`:99`) = true → HUD «☁»/«đã lưu» (`main.js:1739,1743`, `account-ui.js:77`) trong khi bản máy CHƯA lên mây |
| sendBeacon không có ack | `account.js:94` (POST `/api/save` → `worker/auth.js:167-171`, rev-check như PUT) | Kết quả beacon (hạ cánh / chưa tới / 409) không biết được ở phía máy |
| Máy chủ lưu đúng chuỗi client gửi | `worker/accounts.js:139-151` (`putSave` check `baseRev`, ghép mảnh y nguyên), scrubBirth idempotent (client đã lọc ở `auth-core.js:99-102`, server lọc lại `worker/auth.js:166-167`) | Cho phép so digest để nhận ra «bản mây mới nhất chính là beacon của máy này» |
| chooser hiện chỉ name/Phúc Khí/xp | `account-ui.js:103-113` (`chooseBody`), caller `main.js:1762` | Thiếu thời điểm, rev, nguồn — không chọn được có thông tin |
| `saveState` trả boolean, caller bỏ qua | `state.js:125-127`; `main.js:260` `S.saveState(state, storage); account.touch();` | Fail im lặng, không «Chưa lưu được» nào |
| `mergeCloud` chỉ ghép ngày sinh + hồ sơ id | `auth-core.js:104-114` | Mọi phần còn lại của bản máy (ví `life.xu/bank`, nhà, wardrobe…) bị thay bằng bản mây khi `useCloud` — cần backup |

---

## 1. (A) HYDRATE — thêm 5 khóa vào khung, additive + validation từng trường

### 1.1. Khung mới trong `createState()` (`state.js:65-98`)

```js
realm: null,        // { idx: 0..6, tries: uint, last: number|null } — realm.js:24 (đã đột phá tới đâu)
phap: {},           // { <phapId>: 1..3 } — realm.js:74 (ĐÃ TRẢ Phúc Khí — mất là mất tiền)
incarnation: null,  // { chart: object, at: number, n: uint } — luanhoi.js:87
ascended: null,     // { at: number, count: uint } — luanhoi.js:89
lifeXpStart: null,  // number | null — main.js:1024 (chuẩn kiếp cho weigh luanhoi.js:32)
```

**GIỮ `v: 1`.** Bump `v` là cấm: `hydrate` ném `'bad state'` với `raw.v !== 1` (`state.js:104`) → `loadState` bắt (`:118-122`) → trả state trắng → MẤT HẾT dữ liệu người chơi hiện có. Additive nghĩa là: key mới default trong khung, state cũ thiếu key chạy như trước.

### 1.2. Validation từng trường trong `hydrate` (`state.js`, sau dòng chép `:105`)

Nguyên tắc: **một trường hỏng chỉ rơi về default AN TOÀN của trường đó**, không reject cả state (chỉ giữ reject hiện có `:107` cho `profiles`/`sticks`/`phucKhi`). Không thêm key nào ngoài 5 khóa vào khung — không «tùy tiện hydrate mọi key».

| Trường | Hợp lệ | Khi raw có key nhưng sai kiểu | Khi raw KHÔNG có key (state cũ pre-P20) |
|---|---|---|---|
| `realm` | plain object; `idx` nguyên 0..`REALMS.length-1`; `tries` nguyên ≥0; `last` số hoặc null | **kẹp, không bỏ về null**: `idx = clamp(int, 0, 6)`, `tries` âm → 0, `last` sai kiểu → null. CẤM bỏ field này: bỏ → `realmState` (`realm.js:21-25`) suy lại idx từ rawLevel → **tự mở cảnh giới chưa đột phá** | để `null` — đây là Đường duy nhất `realmState` được phép suy idx (xem 1.3) |
| `phap` | plain object, mỗi value nguyên 1..3 | value kẹp vào 0..3; **giữ nguyên id lạ** (forward-compat với bản mới hơn); cả value không phải object → bỏ cặp đó | `{}` (chưa học môn nào — đúng nghĩa cũ) |
| `incarnation` | null hoặc `{ chart: object, at: number, n: nguyên ≥0 }` | hỏng cấu trúc → `null` (chỉ là hồ sơ kiếp, không suy lại được, mất an toàn hơn bịa) | `null` |
| `ascended` | null hoặc `{ at: number, count: nguyên ≥0 }` | hỏng → `null` | `null` |
| `lifeXpStart` | số hữu hạn ≥ 0 | sai kiểu → `null` | `null` → `main.js:1024` tái chuẩn hóa đúng như hành vi hôm nay (không đổi semantics state cũ) |

Điểm cốt lõi của bug hiện tại: giá trị HỢP LỆ vẫn bị BỎ chỉ vì không có trong khung — sau fix, giá trị hợp lệ đi qua `:105` nguyên vẹn và chỉ giá trị sai kiểu mới bị kẹp/đặt lại.

### 1.3. `realmState` suy lại idx từ level thô — khi nào được phép

Chỉ giữ nguyên đường suy hiện tại (`realm.js:20-27`) cho **đúng một trường hợp: blob JSON không hề có key `realm`** (save viết trước khi P20 tồn tại). Đó là migration một chiều, đúng chú thích «người chơi cũ: giữ cảnh giới ứng với cấp đang có (không tước quyền đã mở)» (`realm.js:22-23`).

Một khi blob BẤT KỲ nào có `realm` (kể cả bản mây về), giá trị đó là nguồn chân lý: hydrate kẹp-validate và giữ nguyên; `realmState` không bao giờ suy lại. Hệ quả được kiểm bằng test: set thủ công `realm.idx` THẤP hơn rawLevel (người cố tình dừng đột phá), save/load — idx phải y nguyên, không tự nhảy lên theo cấp.

### 1.4. Đường mây

`cloudBody` (`auth-core.js:99-102`) chỉ bỏ key `cloud` + ngày sinh — 5 khóa mới lên mây bình thường. `useCloud` ghi thẳng merged (`account.js:68-72`) không qua hydrate; validation chạy một nơi duy nhất là `hydrate` ở lần load kế tiếp — đủ, vì mọi đường (save máy, bản mây, backup) cuối cùng đều qua `loadState`.

### 1.5. Không thưởng lại / không mở lại khi load

- `evaluateAchievements` (`state.js:281-304`) không đụng 5 khóa → không thành tựu mới tự mở.
- `phap` tier giữ nguyên → không «học lại miễn phí» cũng không bị đòi thêm tiền.
- `lifeXpStart` giữ nguyên → `weigh` (`main.js:1047`) tính đúng Phúc Khí kiếp này thay vì reset về 0 mỗi reload.
- Không cộng Phúc Khí, không mở cảnh giới: chỉ hydrate giữ chữ, mọi hàm gameplay vẫn là người duy nhất đổi số.

---

## 2. (B) CLOUD CONFLICT — backup trước thay thế, chooser 2 bản, vòng đời rõ, beacon-un-acked

### 2.1. Backup bản local trước MỌI thay thế

- **Đặt đâu / tên khóa**: localStorage máy, `huyenquan:v1:cloudbak:0` và `huyenquan:v1:cloudbak:1` (theo tiền lệ `:corrupt` `state.js:120`). Không lên mây (`cloudBody` bỏ key `cloud` — backup là chuỗi thô nằm ngoài state nên đương nhiên không lên).
- **Nội dung**: chuỗi GỐC `storage.getItem('huyenquan:v1')` — không parse/serialize lại, copy y hệt (kể cả khi nó hơi lỗi JSON, vẫn là bản phục hồi trung thành).
- **Rotate bao nhiêu bản**: 2 bản xen kẽ (`cloudbak:0` ↔ `cloudbak:1`), ghi vào bản ĐỐI LẬP của lần trước. 2 là đủ: bản liền trước sống sót kể cả khi lần ghi mới ném lỗi giữa chừng; thêm nhiều bản chỉ tăng quota (đã có nguy cơ đầy — `account.js:46`).
- **Thứ tự bắt buộc**: backup-ghi-thành-công (setItem không ném) TRƯỚC, thay thế SAU. Backup fail ⇒ hủy thay thế, trả `{ ok:false, err:'backup' }`, caller KHÔNG reload. `main.js:1763` hiện `account.useCloud(...); location.reload();` vô điều kiện — đổi thành chỉ reload khi useCloud trả ok.

### 2.2. `useCloud` v2 (`account.js:68-72`)

```
useCloud(cloud, rev):
  1. bak ← copyChuỗiGốc sang cloudbak xen kẽ     → fail ⇒ return { ok:false, err:'backup' }   (state máy còn nguyên)
  2. merged = mergeCloud(cloud, getState()); merged.cloud = { uid, rev, at }
     ghi qua storage.setItem CÓ KIỂM (không nuốt lỗi như :46)  → fail ⇒ return { ok:false, err:'write' }
     (setItem nguyên tử: fail ⇒ giá trị cũ chưa bị đè; người chơi giữ nguyên máy, chọn lại)
  3. ok ⇒ return { ok:true } — main mới được reload
```
Không reload nếu bản merged chưa ghi xong — đây là yêu cầu gốc của ask («không reload nếu save merged fail»).

### 2.3. `keepLocal` v2 — KHÔNG đổi rev trước khi push thành công (`account.js:74`)

```
keepLocal(cloudRev):
  base = cloudRev                                  // rev mây hiện tại, chỉ dùng làm base của PUT
  r = pushRaw(body = cloudBody(getState()), base)  // KHÔNG đụng s.cloud trước đây
  r.ok   ⇒ s.cloud = { uid, rev: r.rev, at: r.updated }; save(s)   // chỉ bây giờ mới claim
  !r.ok  ⇒ s.cloud giữ nguyên như cũ; dirty = true; return r       // máy khác vẫn là chủ rev, không tự ghi đè
```
Sửa kèm `push()` (`account.js:76-87`): nhánh `conflict` (`:84`) đặt `dirty = false` là SAI — bản máy chưa lên mây. Đổi thành `dirty = true` + bộc lộ trạng thái `conflict` (biến nội bộ, đọc qua getter mới `state: 'clean'|'dirty'|'conflict'|'beacon'`). `synced` (`:99`) trả false khi conflict — tắt «☁ đã lưu» giả (`main.js:1739,1743`, `account-ui.js:77`).

### 2.4. Vòng đời đồng bộ (state machine)

| Trạng thái | Vào thế nào | Ra thế nào |
|---|---|---|
| `clean` | sync thấy rev khớp / push ok | mọi thay đổi qua `touch()` → `dirty` |
| `dirty` | `touch()` (`:89-93`) | `push()` ok → `clean`; 409 → `conflict`; offline giữ `dirty` (như `:85` hôm nay) |
| `conflict` | push trả 409 (máy khác đã ghi rev mới) | **hiện chooser 2 bản** (không tự chọn nữa); chọn xong → clean hoặc giữ dirty theo lựa chọn |
| `beacon` | pagehide bắn beacon khi dirty (`:94`) | sync lần sau đối chiếu marker (2.5) → `clean` (beacon hạ cánh) hoặc `conflict`/chooser |

Quan trọng nhất: `sync()` (`account.js:61-65`) hiện TỰ `useCloud` khi linked + mây mới hơn. Đổi: tự-thay chỉ khi `linked && máy KHÔNG có thay đổi chưa xác định` (không dirty, không marker beacon treo). Còn lại (linked nhưng có dirty/beacon treo, hoặc mây mới đến trong khi máy đang giữ tiến độ chưa đẩy) → trả `{ action:'choose', cloud, rev, updated }` để người chơi quyết — đúng yêu cầu «chooser rõ 2 bản».

### 2.5. Nhận biết beacon CHƯA ACK (không khẳng định beacon chắc mất dữ liệu)

Trước khi `sendBeacon` rời trang (`account.js:94`):

```
marker = storage['huyenquan:v1:beacon'] = { rev: base, sha: sha256(JSON.stringify(cloudBody(state))), at }
```
(marker ghi bằng `setItem` thường, đồng bộ, TRƯỚC beacon; ghi marker fail ⇒ vẫn bắn beacon nhưng coi như unknown tinh khiết.)

Lần `sync()` kế tiếp, khi marker còn tồn tại:

- Server trả `r.rev === marker.rev + 1` **và** `sha256(r.body) === marker.sha` ⇒ beacon ĐÃ HẠ CÁNH, bản mới nhất trên mây chính là của máy này: gán `s.cloud.rev = r.rev`, xoá marker, trả `none` — không replace, không reload. (So được là vì server lưu nguyên văn chuỗi client gửi: client đã scrubBirth trong `cloudBody`, server scrub idempotent `worker/auth.js:166-167`, `putSave` ghép mảnh y nguyên `worker/accounts.js:139-148`.)
- Không khớp ⇒ **kết quả beacon không biết** (chưa tới, hoặc 409 vì máy khác đã ghi, hoặc tới rồi bị đè sau) ⇒ KHÔNG khẳng định «mất dữ liệu»; nếu máy còn thay đổi chưa chắc đã lên mây → `choose`. Xoá marker sau khi đã phân giải để không hỏi mãi.

### 2.6. Chooser 2 bản — thông tin hiển thị (`account-ui.js:103-113`, caller `main.js:1760-1768`)

Mỗi nút hiển thị đủ để người chơi KHÔNG phải đoán:

- **Bản mây**: `#rev` (r.rev), thời điểm `r.updated` (dùng sẵn `when()` `account-ui.js:16`), nguồn «Tài khoản (máy chủ)», nhân vật, ✦ Phúc Khí, xp, cảnh giới (`REALMS[cloud.realm?.idx|0].name` — bản mây giờ có `realm`), số hồ sơ, xu (`life.xu|0`), 🌟 nếu `ascended`.
- **Bản máy**: thời điểm lưu cuối `state.savedAt` (stamp mới — `saveState` ghi `s.savedAt = Date.now()` khi setItem thành công; cùng key đã đề xuất ở `MONEY-RECOVERY-DESIGN.md` §1.1, dùng chung không thêm key thứ hai), nguồn «Máy này (chưa gắn tài khoản)» hoặc «Máy này (chưa đẩy lên mây)», cùng bộ chỉ số.
- Nút phụ nhỏ: «Xuất bản không chọn ra file» (Blob JSON) — bảo hiểm rẻ trước khi một trong hai bản biến mất.

Nguyên tắc gốc giữ nguyên: chọn `cloud` ⇒ backup máy (2.1) rồi `useCloud` rồi reload; chọn `local` ⇒ `keepLocal` (2.3). Server chỉ giữ một bản mây — không backup phía máy chủ (thuộc phạm vi H4, ghi rõ ở §5).

---

## 3. (C) SAVE-FAIL FEEDBACK — tín hiệu từ saveState lên UI, throttle, backup xuất tay

### 3.1. Tín hiệu (không đổi contract boolean của `saveState`)

`saveState` (`state.js:125-127`) đã trả boolean — giữ nguyên, mọi caller cũ an toàn. `main.save()` (`main.js:260`) là chỗ nâng tín hiệu:

```js
let saveFail = null;                       // { since, count, lastToastAt } — chỉ trong bộ nhớ
function save() {
  const ok = S.saveState(state, storage);
  if (ok) { saveFail = null; saveBadge(false); account.touch(); return; }
  saveFail = { since: saveFail?.since || Date.now(), count: (saveFail?.count || 0) + 1, lastToastAt: saveFail?.lastToastAt || 0 };
  saveBadge(true);                         // chip cố định «Chưa lưu được» trên HUD — chỉ tắt khi MỘT save ok
  toastThrottled();                        // tối đa 1 toast / 30 giây; chỉ toast ở sát nhập (ok → fail)
}
```
- **Throttle**: toast 30 giây/lần; badge là tín hiệu bền (DOM chip + chấm đỏ), không tự biến mất.
- **Không bao giờ «đã lưu» khi fail**: `updateAccountUi` (`main.js:1738-1743`) chỉ hiện `☁ đã lưu` khi `!dirty && !saveFail && account.state !== 'conflict'`; có `saveFail` ⇒ icon `⚠` + chữ «Chưa lưu được». `account-ui.js:77` («Đã lưu / Đang chờ lưu») thêm nhánh «⚠ Chưa lưu được lần cuối».

### 3.2. Backup: vì sao phải có đường XUẤT NGOÀI storage

Sự thật khó: khi `setItem` ném (quota đầy), **mọi backup ghi vào storage cũng fail theo** — không thể «backup vào localStorage lúc đang localStorage chết». Vậy hai lớp:

1. **Xoay backup định kỳ khi còn khoẻ** (không đợi fail): mỗi 50 lần save ok hoặc mỗi 10 phút, copy chuỗi gốc `huyenquan:v1` sang vòng `huyenquan:v1:bak:0..2` (3 bản, mới nhất 0). Phục hồi: khi `loadState` rơi nhánh corrupt (`state.js:118-122`), lần lượt thử parse `bak:0..2` trước khi chịu trả state trắng; bảng tài khoản thêm nút «Khôi phục từ bản dự phòng».
2. **Xuất tay khi fail** (đường chắc chắn duy nhất): từ badge/chip «Chưa lưu được» mở nút «Xuất bản lưu ra file» → `Blob` download `huyenquan-backup-YYYYMMDD-HHMM.json` chứa `JSON.stringify(state)` — không phụ thuộc localStorage. Sau khi xuất, người chơi tối thiểu giữ được tiến độ tới thời điểm đó.

---

## 4. TEST PLAN (node thuần, theo khuôn `scripts/test-game-state.mjs` — `memStore` + `assert`; file mới `scripts/test-hydrate-cloud.mjs`; phần cloud mock `api` bằng fetch giả, KHÔNG đụng production worker)

1. **Roundtrip 5 khóa (repro H1)**: `createState` → gán `realm={idx:2,tries:1,last:123}`, `phap={khinhcong:2}`, `incarnation={chart:{…},at:1,n:1}`, `ascended={at:1,count:1}`, `lifeXpStart=777` → `saveState` → `loadState` → cả 5 bằng giá trị cũ (code hiện tại fail chính là repro).
2. **Biên từng trường**: `realm.idx` −1→0, 6 giữ, 7→6, `tries` −3→0, `last:'x'`→null; `phap` tier 0/3 giữ, 4→3, id lạ giữ nguyên, value `'a'`→bỏ cặp; `incarnation`/`ascended` sai cấu trúc→null; `lifeXpStart` 0 và 2^53 giữ, `'abc'`→null; một trường hỏng KHÔNG làm state nguyên bị reject (profiles/phucKhi tốt vẫn load được).
3. **State cũ pre-P20**: blob JSON không có 5 khóa → load ok, defaults đúng; `realmState(s, rawLevel=25)` suy idx đúng MỘT lần; sau đó set `idx` thủ công thấp hơn, save/load → idx y nguyên (không tự mở cảnh giới); không có achievement/Phúc Khí mới nào xuất hiện (so snapshot phucKhi + achievements trước/sau load).
4. **Conflict + keepLocal-fail (repro account.js:74)**: mock api — GET trả rev 5 (máy giữ `cloud.rev=4`, dirty vì có beacon marker), sync phải trả `choose` (không tự replace). Chọn keepLocal với mock PUT ném offline ⇒ `s.cloud.rev` vẫn 4, `dirty=true`, `synced=false`. Chọn keepLocal với PUT ok ⇒ `s.cloud.rev=6` (rev mới từ server), backup cloudbak có chuỗi cũ.
5. **Backup-fail chặn thay thế**: mock storage ném khi ghi `cloudbak` ⇒ `useCloud` trả `{ok:false,err:'backup'}`, `storage['huyenquan:v1']` NGUYÊN GIÁ TRỊ cũ, main không reload (kiểm bằng cờ callback).
6. **Beacon-un-acked**: đặt marker `{rev:4, sha:X}`; sync với server trả rev 5 + body sha X ⇒ `action:'none'`, `s.cloud.rev=5`, marker xoá, state không bị thay. Server trả rev 5 + sha khác ⇒ `action:'choose'`, marker xoá, KHÔNG khẳng định mất (chỉ thông báo «kết quả lần gửi cuối chưa xác định»). Không marker + không dirty + linked + mây mới ⇒ auto useCloud như cũ (hành vi cũ tốt giữ nguyên).
7. **Save-fail feedback**: mock `setItem` luôn ném → gọi `save()` 100 lần ⇒ đúng 1 toast (throttle 30s), badge bật; sửa setItem khoẻ lại ⇒ 1 save ok tắt badge; export backup ra Blob parse được và chứa state đủ 5 khóa; `updateAccountUi` không bao giờ render chữ «đã lưu» khi `saveFail != null`.

Lệnh chạy: `node scripts/test-hydrate-cloud.mjs` (thêm vào bộ offline hiện 777 check như baseline ask nêu — không đụng engine 5057).

## 5. PHẠM VI BẢO ĐẢM (thật, không hứa)

- Bảo đảm trong thiết kế này: state máy luôn có bản dự phòng 2 lớp trước khi bị bản mây thay; rev không bao giờ được claim trước khi push thành công; 5 khóa sống qua reload với validation kiểu; fail lưu luôn nhìn thấy được và có đường xuất tay.
- KHÔNG bảo đảm: exactly-once đồng bộ đa thiết bị; máy chủ chỉ giữ MỘT bản mây (không history phía server — thuộc H4 nếu làm); multi-tab cùng máy vẫn có cửa sổ ghi đè nhau (H4 điểm 4); beacon gửi lúc tab chết có thể không bao giờ đến — thiết kế chỉ cho phép BIẾT ĐIỀU ĐÓ ở lần sync sau, không cứu được gói đã rơi.
- `savedAt` là stamp máy — bản mây xuống máy mới sẽ hiện «—» lần đầu (chuẩn hóa lại ngay save đầu); không lấy `savedAt` làm bằng chứng AI xử lý gì.
