# Thiết Kế & Kiến Trúc Hệ Thống Danh Hiệu Đa Nhiệm Vụ («Đài Danh Hiệu»)

- **Ngày khóa thiết kế & đối chiếu mã thực thi**: 2026-11-24
- **Phạm vi mô-đun cốt lõi**: `src/game/titles-state.js` (271 dòng), `src/game/titles-data.js` (1.041 dòng), `src/game/titles-core.js` (801 dòng), `src/game/titles-ui.js` (768 dòng), `src/game/titles.css` (689 dòng)
- **Điểm móc tích hợp**: `src/game/state.js`, `src/game/main.js`, `src/game/protocol.js`, `src/game/net.js`, `worker/quan-room.js`, `src/game/render3d.js`, `src/game/render.js`, `src/game/wardrobe-ui.js`, `src/game/saga-ui.js`, `src/game/mount.js`, `src/game/i18n/pack-en.js`, `src/game/i18n/pack-zh.js`
- **Bộ kiểm thử tự động**: `scripts/test-game-titles.mjs` (14/14 đạt), `scripts/test-css-narrow.mjs` (16/16 đạt), `scripts/test-quan-mmo.mjs` (gói `{ t: 'title' }` trực tiếp & chống giả mạo khách), `scripts/test-game-i18n.mjs` (8/8 suite đạt)
- **Tài liệu liên quan**: [Bộ thiết kế hợp nhất](../game/README.md) · [Hành Trình Liên Hoàn](HANH-TRINH-LIEN-HOAN-2026-11-23.md) · [Chân Nghề AAA](CAREER-IMPLEMENTED-2026-11-19.md) · [Hồi phục trạng thái & lưu mây](GAME-RECOVERY-IMPLEMENTED.md)

---

## 1. Mục Tiêu & Triết Lý Thiết Kế

### 1.1 Bài toán cần giải quyết

Trước đợt nâng cấp này, danh hiệu người chơi chỉ suy dẫn một chiều từ tổng Phúc Khí qua 5 bậc cố định trong `src/game/state.js › TITLES` (*Khách Vãng Lai → Khách Quen → Môn Sinh → Đệ Tử → Tri Âm Huyền Quán*). Khi thế giới Huyền Thành mở rộng sang 5 hồi **Hành Trình Liên Hoàn** (`M01–M15`, `T1–T4`), 13 đơn thực hành **Chân Nghề** (`Q01–Q13`), **Tám Sảnh Học Thuật**, **Công Hội Việc Làm**, **Biệt Phủ / Tiên Phủ** và **Tu Luyện / Luân Hồi**, cơ chế một trục XP bộc lộ ba giới hạn:

1. **Chưa phản ánh bản sắc lối chơi**: Một người rèn trọn 13 đơn Chân Nghề, chuyên giải án Dương Trạch hay giữ chuỗi 14 ngày cần mẫn đều mang chung một nhãn cấp bậc với người chỉ tích XP đơn thuần.
2. **Thiếu quyền tự chọn danh xưng hiển thị**: Người chơi đạt cấp cao không thể đeo lại danh hiệu kỷ niệm gắn với hành trình của mình (như *Người Dìu Dắt Nghề* hay *Người Thắp Đèn Đài*), cũng chưa có nút ẩn nhãn danh hiệu trên đầu nhân vật khi chụp ảnh hoặc dạo phố.
3. **Yêu cầu khắt khe về chống giả mạo MMO (`VC-037`) & lưu mây**: Mọi danh hiệu phát qua phòng trực tuyến `QuanRoom` bắt buộc phải được máy chủ đối chiếu thực chất từ bản lưu mây của tài khoản (không tin chuỗi client tự khai), trong khi `Career` vốn lưu cục bộ (`localStorage`) cần cầu nối chốt dấu mở khóa bền vững vào `state.titles.unlocked` mà không phá vỡ tính đồng nhất `sameSave` hay quyền riêng tư ngày sinh.

### 1.2 Nguyên tắc kiến trúc cốt lõi

- **Tương thích ngược 100% với 5 bậc gốc**: Khi người chơi chưa ghim danh hiệu riêng (`equipped === null`), `activeTitle(state, ctx)` tự động trả về đúng bậc `S.titleFor(state.xp)` theo Phúc Khí hiện hành.
- **Không bán bằng Ngọc — 100% mở khóa bằng thành tựu thực chơi**: Toàn bộ **54 danh hiệu** thuộc 8 nhóm đều đạt được qua nhiệm vụ, tay nghề, giải án, lao động, thiện hành và tu luyện; không có danh hiệu khóa VIP hay mua bằng tiền thật.
- **Máy chủ xác thực hai tầng (`VC-037`)**: `protocol.js › allowedTitle(rawTitle, xpOrSave)` ủy quyền gọn cho `titles-core.js › serverVerifyTitle`, vừa giữ tương thích chữ ký cũ (`number` XP và `null` cho khách chưa đăng nhập), vừa kiểm chứng đầy đủ trên đối tượng `save` mây qua `checkTitleProgress(def, save)` cộng với danh sách `save.titles.unlocked` đã chốt cho các mốc bền vững thuộc `SAVED_UNLOCK_ALLOWED_KINDS` (`career_*`, `daily_tasks_once`, `streak`, `courtyard_cases`, `fate_*`, `estate_range`, `home_fengshui`, `amduc`).

---

## 2. Phân Tầng Mô-đun Một Chiều (Zero Circular Imports, Zero Worker Bloat)

```mermaid
flowchart TD
  TS["titles-state.js<br/>(271 dòng · 0 import · lá thuần)"]
  TD["titles-data.js<br/>(1.041 dòng · 8 nhóm · 54 danh hiệu)"]
  TC["titles-core.js<br/>(801 dòng · máy đánh giá & đối chiếu máy chủ)"]
  TUI["titles-ui.js + titles.css<br/>(768 + 689 dòng · Đài Danh Hiệu WAI-ARIA)"]
  ST["state.js (chỉ nạp titles-state.js)"]
  PR["protocol.js -> worker/quan-room.js"]
  MN["main.js / wardrobe-ui.js / saga-ui.js / render3d.js"]

  TS --> ST
  TS --> TD
  TD --> TC
  TS --> TC
  TD --> PR
  TC --> PR
  TC --> TUI
  TD --> TUI
  TC --> MN
  TUI --> MN
```

| Mô-đun | Chương `A1` | Trách nhiệm kỹ thuật & Ràng buộc phụ thuộc |
|---|---:|---|
| `src/game/titles-state.js` | `11` | **0 lệnh `import`**. Định nghĩa `TITLES_VERSION = 1`, `DEFAULT_TITLE_ID = 'khach_vang_lai'`, `freshTitlesState()`, `sanitizeTitlesState()`, `equipTitle()` / `equipTitleId()`, `setShowOverhead()`, `recordUnlockedTitles()`. Lọc bỏ mọi khóa nhạy cảm ngày sinh (`BIRTH_KEY_RE`) và khóa chống prototype pollution; sắp xếp mảng `unlocked` ổn định theo mã điểm để `account.js › sameSave` luôn hội tụ sau 1 lần lưu. |
| `src/game/titles-data.js` | `11` | Chỉ nạp `./titles-state.js`. Chứa bảng phẩm chất 5 bậc `TITLE_RARITY` (đồng bộ 1:1 bảng màu `ART_BIBLE.md` §5: Phàm `#b9b2a4`, Linh `#6fd48a`, Huyền `#5aa8ff`, Tiên `#5aa8ff`/`#c58bff`, Thần `#ffc44a`), 8 nhóm `TITLE_CATEGORIES`, **54 danh hiệu** `TITLES_CATALOG` (kèm cặp bản văn `name`/`nameIos`, `desc`/`descIos`, `hint`/`hintIos`), cùng các hàm thuần `titleMetaByName()`, `sanitizeTitleVi()` và `displayPeerTitle()` (lọc từ cấm iOS 4.3(b) cho cả danh hiệu người chơi khác trong phòng MMO). |
| `src/game/titles-core.js` | `11` | Nạp `./titles-state.js` và `./titles-data.js` (an toàn chạy trực tiếp trong Cloudflare Worker). Cung cấp `checkTitleProgress()`, `evaluateTitles()`, `activeTitle()`, `listTitlesWithProgress()` và `serverVerifyTitle()` (cùng `SAVED_UNLOCK_ALLOWED_KINDS`). |
| `src/game/titles-ui.js` | `22` | Dựng giao diện **Đài Danh Hiệu** (`titlesBody(api, opts)`), đồng bộ nhãn đầu 3D 0 cấp phát mỗi khung (`syncOverheadNameTag()`), và cầu nối `createTitlesBridge()` (di trú bản lưu cựu binh im lặng `now = 1`, gửi lại khi `account.synced`, hẹn giờ trailing `1.600 ms` vượt cooldown `titleAt`). |
| `src/game/titles.css` | `22` | 100% bộ chọn gói dưới `.hq-root`; huy hiệu `.hq-title-badge` 5 phẩm chất; nút `.hq-who-title` trên thanh HUD màn hẹp `<= 520 px` & `pointer: coarse` đạt `min-height: 36 px` không bị ép thành `'…'` và không đè `.hq-qtrack` ở `360×640`; mọi nút/tab bảng chính `>= 44 px`, cỡ chữ `>= 12 px`. |

---

## 3. Danh Mục 8 Nhóm & 54 Danh Hiệu (`TITLES_CATALOG`)

Toàn bộ 54 danh hiệu đều thỏa mãn bất biến kỹ thuật: độ dài `<= 24` ký tự chuẩn hóa NFC (`P.cleanTitle(name) === name`), **0 chữ Hán**, **0 từ hù dọa** (`SCARE_WORDS_RE`), **0 từ cấm Anh–Việt** (`BANNED_VI_WORDS_RE`), và bản `nameIos` đạt **0 từ cấm iOS 4.3(b)** (`IOS_BANNED_RE`); đồng thời có đủ bản dịch tiếng Anh (`src/game/i18n/pack-en.js`) và tiếng Trung giản thể (`src/game/i18n/pack-zh.js`).

| # | Mã nhóm | Tên nhóm (Web / iOS) | Số lượng | Nguồn sự thật & Điều kiện mở khóa tiêu biểu |
|---:|---|---|---:|---|
| 1 | `dao_hanh` | Đạo Hạnh / Bậc Tu Học | **7** | Bảo toàn 5 bậc gốc `0, 30, 100, 250, 500` Phúc Khí (`Khách Vãng Lai` → `Tri Âm Huyền Quán` / iOS `Tri Âm Học Quán`) + 2 mốc đại thành `1.200` (*Bậc Thầy Lịch Pháp*) và `2.500` (*Thái Sơn Bắc Đẩu*). |
| 2 | `hanh_trinh` | Hành Trình | **12** | Hoàn tất từng Hồi I–V (`M01–M03`, `M04–M08`, `M09–M11`, `M12–M13`, `M14–M15`), đúc Tâm Ấn `M15` + khắc lời tâm niệm, chuyên sâu `>= 5` nhiệm vụ theo 1 trong 3 hướng (*Chính Pháp Minh Triết*, *Thực Nghề Vững Chãi*, *Quyền Biến Thông Đạt*), cùng các mạch `T1` (`>= 3` ca hậu kiểm), `T2` (chuỗi `>= 3` ngày hợp tiết) và `T4` (gặp Sứ Giả Chân Nguyên). |
| 3 | `chan_nghe` | Chân Nghề | **6** | Đọc từ `career.getSummary()` và chốt vào `titles.unlocked`: khởi sự đơn đầu tiên (`cn_khoi_nghe`), bếp mỏ & hộp cơm đường xa (`cn_bep_duong_xa` — `Q01–Q03, Q09–Q10`), mộc – thư họa – đối soát (`cn_moc_thu_so` — `Q04, Q06, Q08`), giữ trọn 5 màn Ca Đài Đoài Trạch (`cn_ca_dai` — *Người Thắp Đèn Đài*), dìu học việc An qua mùa mưa (`cn_mua_mua_an` — *Người Dìu Dắt Nghề*), và hoàn mỹ trọn `13/13` đơn (`cn_dai_su_nghe` — *Đại Sư Chân Nghề*, bậc Thần). |
| 4 | `tan_thu` | Chuyên Cần | **5** | Hoàn thành `8/8` bước nhập môn (`tutorial.done`), làm đủ 3 việc ngày đầu tiên, và giữ chuỗi chuyên cần `3`, `7`, `14` ngày liên tiếp (`daily.streak` / `life.workStreak`, xử lý an toàn khi `wardrobe` hoặc `life` bằng `null`). |
| 5 | `giai_an` | Giải Án / Luận Án | **5** | Giải án sân quán đạt chuẩn (`>= 60%`), tích lũy `10` hồ sơ luận giải, đạt điểm trung bình `>= 60%` trên trọn **8 Sảnh học thuật** (`EIGHT_HALL_IDS`), cùng mốc phá giải `3` và trọn `8/8` bộ Án Cổ (`guDone`). |
| 6 | `co_duyen_viec_lam` | Cơ Duyên & Nghề / Thời Tiết & Nghề | **5** | Hoàn tất việc canh giờ hợp hành đầu tiên (`fate_once`), chuỗi `7` ngày thuận tiết khí (`fate_streak_7`), tự tay dành dụm `50 đồng` / huy hiệu `tulap50`, và hoàn thành `3` / `10` ca làm tại Công Hội (`saga.guildSnap.shifts`). |
| 7 | `thien_hanh_an_cu` | Thiện Hành & An Cư | **6** | Tích lũy Âm Đức `>= 30` và `>= 100` (hoặc giữ dấu sau khi đã cứu nguy `amduc.usedSave`), sở hữu mái nhà riêng đầu tiên, bài trí Phong Thủy Dương Trạch đạt `>= 75` điểm (`scoreHome`), an cư tại **Biệt Phủ nội thành** (`home.ownedId` `0..15`) và đăng cơ **Tiên Phủ Cửu Trọng Thiên** (`283..291`, bậc Thần). |
| 8 | `tu_luyen` | Tu Luyện | **8** | Đột phá cảnh giới `Luyện Khí`, `Trúc Cơ`, `Kim Đan`, `Nguyên Anh`, `Hóa Thần+` (`state.realm.idx`), tu thành viên mãn tầng 3 ở `>= 3` Pháp Môn (`state.phap`), bước qua vòng Luân Hồi (`incarnation.n >= 1`) và viên mãn Phi Thăng (`ascended === true`, bậc Thần). |

---

## 4. Đồng Bộ Mạng MMO, Chống Giả Mạo (`VC-037`) & Hiển Thị Đa Kênh

### 4.1 Luồng gói mạng `{ t: 'title' }` và xác thực máy chủ

1. **Client (`src/game/main.js`, `src/game/titles-ui.js › createTitlesBridge` & `src/game/net.js`)**:
   - Khi khởi tạo phiên, `titles.migrateVeteranBaseline()` quét nền bản lưu cũ im lặng (`now = 1`, `0` thông báo dồn dập), tính `curTitle = titles.currentActive()` để gán `title: curTitle.wireName` vào gói `hello`.
   - Khi mở khóa mới hoặc người chơi bấm đổi danh hiệu qua `api.titleChanged()`, `createTitlesBridge` phát `{ t: 'title' }` qua bộ điều phối trailing `1.600 ms` (đảm bảo bấm đổi nhanh 2 danh hiệu trong vòng `< 1,5 s` luôn gửi danh hiệu cuối cùng tới `TownShard` sau khi hết `titleAt`), đồng thời nếu tài khoản đang đồng bộ (`!account.synced`) thì giữ `pendingCloudWireTitle` để tự gửi lại ngay khi `onAccountStateChange` báo `account.synced === true`.
   - Khi hiển thị danh hiệu của người chơi khác trong phòng MMO (`#hq-online` «Trong quán», `openPlayer` «Khách trong quán», nhãn đầu 3D `render3d.js` và canvas 2D `render.js`), client luôn đi qua `displayPeerTitle(o.title, FEATURES.divination)` (ánh xạ qua `titleMetaByName` sang `nameIos` và lọc dự phòng `sanitizeTitleVi`) để thiết bị iOS không bao giờ nhận từ cấm Apple 4.3(b) từ máy khách Web.
2. **Giao thức & Phòng trực tuyến (`src/game/protocol.js` & `worker/quan-room.js`)**:
   - `parseClient` lọc chuỗi qua `cleanTitle` (`<= 24` ký tự NFC, loại ký tự điều khiển và từ thô tục).
   - Trong `QuanRoom` (`case 'title'`), máy chủ áp ngưỡng chống dội gói `titleAt` (`1.500 ms` mỗi lượt đổi), tải bản lưu mây của `a.uid` qua `ownedOf(a.uid)`, rồi kiểm tra `P.allowedTitle(m.title, own)` (`serverVerifyTitle`):
     - **Khách chưa đăng nhập (`own === null`)**: Giữ tương thích ngược 100% với **5 bậc gốc `state.js › TITLES`** (`isLegacyXp === true`: *Khách Vãng Lai, Khách Quen, Môn Sinh, Đệ Tử, Tri Âm Huyền Quán*) cho khách chơi ngoại tuyến/chưa tạo tài khoản; toàn bộ **49 danh hiệu nhiệm vụ/hiếm** ngoài 5 bậc gốc đều bị từ chối và hạ về `'Khách Vãng Lai'`.
     - **Chữ ký số (`typeof own === 'number'`)**: Chỉ chấp nhận các danh hiệu Đạo Hạnh (`rule.kind === 'xp'`) có `rule.min <= own` (bảo toàn 100% các bài kiểm thử giao thức cũ).
     - **Bản lưu mây đầy đủ (`typeof own === 'object'`)**: Chấp nhận khi `checkTitleProgress(def, save).met === true` từ dữ liệu thực trong `save` (XP, `saga`, `tutorial`, `deskLog`, `classical`, `home`, `realm`, `phap`, `incarnation`, `ascended`, …) **hoặc** `def.id` đã có dấu mở khóa hợp lệ trong `save.titles.unlocked` và `def.rule.kind` thuộc `SAVED_UNLOCK_ALLOWED_KINDS` (`career_count`, `career_quests`, `daily_tasks_once`, `streak`, `courtyard_cases`, `fate_once`, `fate_streak_7`, `estate_range`, `home_fengshui`, `amduc` — bảo toàn vĩnh viễn các danh hiệu đã đạt như `th_biet_phu` sau khi nâng lên Tiên Phủ, `th_minh_duong_75` hay `th_tam_lanh`).

### 4.2 Năm điểm chạm giao diện đồng bộ

1. **Thanh định danh góc trái `#hq-who` & Cổng vào `#hq-gate`**: Nhãn danh hiệu trong `#hq-who` là nút `<button type="button" class="hq-who-title">` có nhãn trợ năng rõ nghĩa, bấm mở trực tiếp `api.openTitles()`; màn hình chào `#hq-gate` hiển thị danh hiệu đang đeo của nhân vật.
2. **Nhãn trên đầu nhân vật 3D (`render3d.js › syncNameTag`) & 2D (`render.js › drawPlayer`)**: Vẽ dòng danh hiệu kèm biểu tượng và sắc độ phẩm chất `TITLE_RARITY` ngay dưới tên người chơi; ẩn tức thì khi người chơi tắt công tắc `state.titles.showOverhead = false`.
3. **Bảng độc lập «🎖 Các Danh Hiệu» (`api.openTitles()`)**: Hiển thị huy hiệu đang đeo, tiến độ tổng `unlocked / 54`, công tắc ẩn/hiện trên đầu, nút quay về chế độ tự động theo đạo hạnh và danh sách lọc 8 nhóm.
4. **Ngăn «🎖 Danh hiệu» trong Tàng Y Các (`wardrobe-ui.js`)**: Cho phép phối đồng bộ trang phục, pháp bảo và danh hiệu trong cùng một cửa sổ.
5. **Thanh Danh Hiệu trong Sổ tay Hành Trình (`saga-ui.js`)**: Hiển thị nhanh danh hiệu đang mang và ngăn kéo đổi trực tiếp ngay khi vừa hoàn thành nhiệm vụ hoặc đơn nghề.

---

## 5. Bất Biến Kỹ Thuật & Kiểm Thử Tự Động

| Hạng mục kiểm chứng | Tệp kiểm thử | Kết quả |
|---|---|---|
| Danh mục 54 danh hiệu / 8 nhóm, `<= 24` ký tự NFC, 0 chữ Hán, 0 từ hù dọa, 0 từ cấm iOS khi `!FEATURES.divination` | `scripts/test-game-titles.mjs` | **Đạt** |
| Mở khóa chuẩn xác từng nhóm 1–8 (Đạo Hạnh, Saga Hồi I–V + Tâm Ấn + 3 hướng + T1/T2/T4, Career Q01–Q13, Tân thủ & Chuỗi ngày, Giải Án & 8 Sảnh & Án Cổ, Cơ Duyên & Công Hội, Âm Đức & Nhà/Biệt Phủ/Tiên Phủ, Cảnh Giới/Pháp Môn/Luân Hồi/Phi Thăng) | `scripts/test-game-titles.mjs` | **Đạt** |
| Ghim `equipTitleId`, tự động lùi về `titleFor(xp)`, bật/tắt `showOverhead`, `hydrate()` 0 tác dụng phụ, `sameSave` đồng nhất thứ tự khóa & `hasBirth === false` | `scripts/test-game-titles.mjs` | **Đạt** |
| Tương thích ngược `P.allowedTitle` (`null` khách, `number` XP, đối tượng `save` mây) + phát gói `{ t: 'title' }` qua WebSocket thật trong `QuanRoom` | `scripts/test-game-titles.mjs`, `scripts/test-quan-mmo.mjs` | **Đạt** |
| Bố cục màn hẹp `360 / 375 / 390 px`: 100% selector dưới `.hq-root`, `0 px` tràn ngang cho `.hq-titles` & `.hq-title-badge`, nút/tab `>= 44 px`, cỡ chữ `>= 12 px` | `scripts/test-css-narrow.mjs` | **16/16 Đạt** |
| Đa ngôn ngữ Việt / Anh / Trung giản thể cho toàn bộ 54 danh hiệu và giao diện Đài Danh Hiệu | `scripts/test-game-i18n.mjs` | **8/8 Đạt** |
