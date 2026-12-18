# UI-GOALS-DESIGN — Dock hẹp · Tutorial · «Con đường của bạn» · Thành tựu trung/hậu kỳ

> **[ĐÃ BỊ THAY THẾ — 2026-11-17] thiết kế lập trước khi code.** Phần đã thành mã, kèm cơ chế và giới hạn thật, nằm ở [GAME-RECOVERY-IMPLEMENTED](GAME-RECOVERY-IMPLEMENTED.md). **KHÔNG coi mọi mục dưới đây đều đã làm** — phần chưa có phải mở mã kiểm trước khi tin. Nội dung dưới giữ nguyên làm căn cứ thiết kế.

Thiết kế cho hạng mục H5 (đo Browser Use 360 px) + H6 (goals + achievements) của IMPLEMENTATION-HANDOFF.
Tài liệu này **chỉ là thiết kế** — mọi sửa mã làm theo «File đích» từng mục, sau khi đọc `git diff` của file đó
(working tree đang dirty phần đồ hoạ FX: `main.js`, `stations.js` có diff fx-juice/lanternDrop/fishBurst — **giữ nguyên, không reset/stash/commit**).

Nguồn đã đọc (mọi dẫn dòng dưới đây lấy từ các file này, phiên bản working-tree ngày 2026-11-17):
`src/game/game.css`, `src/game/main.js`, `src/game/markup.js`, `src/game/stations.js`, `src/game/state.js`,
`src/game/realm.js`, `src/game/items.js`, `src/game/guild-core.js`, `src/game/net.js`, `src/game/tutorial.js`,
`src/game/features.js`, `src/game/world.js`, `src/game/luanhoi.js`, `src/game/life.js`, `src/game/progress.js`,
`src/game/work.js`, `package.json`, `scripts/docs-game-lint.mjs`, `scripts/test-game-state.mjs`.

---

## 0. Sự thật nền (xác nhận lại từ mã, không đo lại bằng browser trong bước thiết kế này)

| Sự kiện | Bằng chứng |
|---|---|
| Dock = 6 nút `.hq-dbtn` (`min-width:76px`, `min-height:48px`) trong `<nav class="hq-dock" aria-label="Công cụ">` | `src/game/markup.js:41-48`, `src/game/game.css:77-78` |
| Cái chặn ngang là `.hq-game { overflow:hidden }`; `.hq-dock` tự thân `overflow-x: visible` (đo Browser Use: clientWidth 360 / scrollWidth 496 — số liệu handoff H5) | `src/game/game.css:64`, `:77` |
| Quạt coarse chỉ tồn tại khi JS thêm class `hq-fan` (`if (dock && coarse)`), CSS quạt nằm gọn trong `@media (pointer: coarse)` và thêm nút «Điều khiển» thứ 7 | `src/game/main.js:684`, `:715-724`; `src/game/game.css:539-558` |
| Thẻ tân thủ `.hq-tut` đặt `top: calc(118px + safe-area)`, `max-width: min(78vw, 320px)`, `z-index:12`; minimap `.hq-minimap-wrap` top:8 right:8, `.hq-minimap` 112×112 (đáy ≈ 120 px) + nhãn `.hq-pin-txt` — chồng nhau ở dải 360–390 px; nút trong thẻ chỉ `padding:4px 9px` (~26 px) | `src/game/game.css:599-607`, `:611-613`, `:602` |
| Card tân thủ render trong `tutUi()`; toggle `<b role="button" tabindex="0">` chỉ có `onclick` (không keydown); thu gọn `mini` khi `innerWidth < 760` sau 6 s | `src/game/main.js:1589-1607` |
| `api.goTo(id)` đóng panel rồi `walkToStation(stationById(id))` | `src/game/main.js:330`; `src/game/world.js:188-193` |
| Sổ Mệnh: `openBook(api, tab='tuhoc')`, map tab rẽ theo `FEATURES.divination`, tab `thanh` đọc `S.ACHIEVEMENTS`, nút tab `data-tab`, click → `api.panel.open(openBook(api, b.dataset.tab))` | `src/game/stations.js:653-657`, `:671-672`, `:684`, `:691` |
| Evaluator: grant đúng 1 lần theo `s.achievements[id]`, **không cộng Phúc Khí** (chỉ ghi timestamp), caller duy nhất là `after()` (toast `🏮 Thành tựu` rồi `save()`) | `src/game/state.js:281-304`; `src/game/main.js:296-310` (toast ở `:305`) |
| Khung `createState` có `life/home/classical/xp/tutorial`… nhưng **thiếu** `realm/phap/incarnation/ascended/lifeXpStart` → `hydrate` bỏ 5 key này (H1) | `src/game/state.js:65-99`, `:102-110` |
| Các accessor đều **ghi** state: `realmState` (tạo `s.realm`), `phapState` (tạo `s.phap`), `homeState` (chuẩn hoá `s.home`), `lifeState` (định nghĩa property + defaults); `levelInfo→effLevel` gọi `realmState`; `canBreak(s,L,raw,ctx)` thuần nhưng đọc qua `realmState` | `src/game/realm.js:20-27`, `:75-77`, `:32-42`; `src/game/items.js:116-127`; `src/game/life.js:59-72`; `src/game/progress.js:13`, `:48` |
| Luân hồi / phi thăng ghi `s.incarnation={chart,at,n}` / `s.ascended={at,count}`; thu nhập gộp `L.earned` (đơn vị **đồng**) | `src/game/luanhoi.js:87`, `:89`; `src/game/life.js:122` |
| Nghề chỉ có ở máy chủ: `pubCareer(c, job)` trả `{rep, shifts, fines, skill, rank, yong}`; FE gọi `net.guild.me()` và **không lưu snapshot** vào state (work.js chỉ hiển thị) | `src/game/guild-core.js:102-107`; `src/game/net.js:86-100`; `src/game/work.js:177`, `:255`, `:292` |
| `TEXT.book` = «Sổ Mệnh» (web) / «Sổ Tu Học» (iOS); trạm `sen/xam/que/van*` tắt trên iOS qua `IOS_OFF` | `src/game/features.js:15`, `:39-49`; `src/game/stations.js:655-657` |
| Thuần để tính cấp: `levelOf(xp)`, `xpFor(L)` không đụng state | `src/game/progress.js:10-11` |
| `docs:check` (V5/V6) bắt **mọi** `src/game/*.js` phải có trong `docs/game/phu-luc/A1-ban-do-ma.md` và mọi `scripts/test-*.mjs` trong `A2-kiem-thu.md` | `scripts/docs-game-lint.mjs:60-67`; `package.json:14` |

---

## 1. Hạng mục A — Dock hẹp trên pointer:fine + tutorial hết che minimap

### A1. CSS: dock trở thành scroll-container có dấu hiệu (file đích: `src/game/game.css`, chèn block mới ngay sau `.hq-help` ~dòng 83)

```css
/* H5(A): dock hẹp + CHUỘT — cuộn ngang có dấu hiệu. Mọi rule nằm trong
   @media (pointer: fine) nên KHÔNG đụng quạt coarse (game.css:539-558 nằm
   trong @media (pointer: coarse) và class .hq-fan chỉ do JS coarse thêm). */
@media (pointer: fine) and (max-width: 519px) {
  .hq-dock:not(.hq-fan) {
    position: relative;                 /* neo cho 2 dải mờ ::before/::after */
    overflow-x: auto; overflow-y: hidden;
    justify-content: flex-start;        /* bỏ space-around khi chật */
    scroll-snap-type: x proximity;
    scroll-padding-inline: 10px;
    scrollbar-width: thin;
    overscroll-behavior-x: contain;
  }
  .hq-dock:not(.hq-fan) .hq-dbtn { flex: 0 0 auto; scroll-snap-align: center; }
  .hq-dock:not(.hq-fan) .hq-dbtn:last-child { margin-right: 12px; }  /* dấu hiệu «còn nút bên phải»: nút cuối không dính mép */
  .hq-dock:not(.hq-fan)::before,
  .hq-dock:not(.hq-fan)::after {
    content: ''; position: absolute; top: 0; bottom: 0; width: 18px;
    pointer-events: none; opacity: 0; transition: opacity .15s; z-index: 1;
  }
  .hq-dock:not(.hq-fan)::after  { right: 0; background: linear-gradient(to left,  #17121b, rgba(23,18,27,0)); }
  .hq-dock:not(.hq-fan)::before { left: 0;  background: linear-gradient(to right, #17121b, rgba(23,18,27,0)); }
  .hq-dock.can-r:not(.hq-fan)::after  { opacity: 1; }   /* còn nội dung bên phải */
  .hq-dock.can-l:not(.hq-fan)::before { opacity: 1; }   /* còn nội dung bên trái */
}
```

Ngưỡng **519 px**: 6 nút cần ~486 px (6×76 + 5×6 gap + 20 padding, khớp đo scrollWidth 496 của H5) — từ 520 px `space-around` nguyên bản trở lại. `:not(.hq-fan)` là dây an toàn kép (fan chỉ xuất hiện khi coarse).

### A2. JS: indicator + focus bàn phím (file đích: `src/game/main.js`)

Chèn **vào cuối block quạt `:715-724`** (biến `dock` là block-scoped const tại `:715` — đặt trong cùng block thì dùng lại được; nếu đặt ngoài phải tự `document.querySelector('.hq-dock')`):

```js
// H5(A): dock hẹp trên chuột — bật/tắt dải mờ, đưa nút nhận focus về giữa
if (dock && !coarse) {
  const upd = () => { dock.classList.toggle('can-r', dock.scrollLeft + dock.clientWidth < dock.scrollWidth - 1);
                      dock.classList.toggle('can-l', dock.scrollLeft > 1); };
  dock.addEventListener('scroll', upd, { passive: true });
  new ResizeObserver(upd).observe(dock);
  dock.addEventListener('focusin', (e) => e.target.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'smooth' }));
  upd();
}
```

- Thứ tự DOM 6 nút **không đổi** (markup.js:42-47) ⇒ thứ tự Tab giữ nguyên; trình duyệt vốn tự cuộn nút được focus, handler chỉ làm chủ động/cân giữa để nghiệm thu bàn phím xác định được.
- `block:'nearest'` để không cuộn trang; dock nằm trong `.hq-game` overflow hidden nên không lan ra ngoài.

### A3. CSS: thẻ tân thủ (file đích: `src/game/game.css`, sửa block 598-607)

```css
/* H5(B): thẻ tân thủ nằm DƯỚI minimap (đáy minimap ≈ 120px + nhãn pin ≈ 26px) và
   không vươn sang cột phải của minimap; vùng chạm ≥ 38px trên cảm ứng. */
.hq-tut { top: calc(152px + env(safe-area-inset-top)); max-width: min(78vw, calc(100vw - 148px)); }
.hq-tut .hq-actions { display: flex; gap: 8px; flex-wrap: wrap; }
@media (pointer: coarse) {
  .hq-tut b { display: block; padding: 9px 2px; min-height: 38px; }        /* nút thu gọn 🧭 */
  .hq-tut .hq-btn { min-height: 38px; min-width: 44px; padding: 9px 14px; font-size: 14px; }
}
```

- `100vw − 148px`: minimap chiếm cột phải rộng 120 px (8 margin + 112) + rãnh 28 px — mép phải thẻ luôn dừng trước minimap tại 360/375/390.
- Giữ nguyên logic thu gọn `mini` sau 6 s dưới 760 px (`main.js:1601`) và toàn bộ `tutorial.js` — chỉ đổi hình học + cỡ chạm.
- (Tuỳ chọn, 2 dòng) `main.js:1594`: thêm `keydown` Enter/Space cho `<b role="button">` vì `<b onclick>` không tự nhận phím.

### Bất biến hạng mục A

1. Không selector nào ngoài `@media (pointer: fine)` được đổi hành vi dock ⇒ quạt coarse (P16) bất biến.
2. Không đổi số lượng/thứ tự nút dock trên fine pointer (vẫn 6; nút thứ 7 «Điều khiển» chỉ tồn tại trên coarse — `main.js:718`).
3. Tutorial: không đổi `STEPS`, `advance`, `skip` (`tutorial.js`); không đổi parent/`z-index` của minimap.
4. 6 mục dock phải tới được bằng chuột **và** bàn phím ở 360/375/390 (nghiệm thu §5).

---

## 2. Hạng mục B — «Con đường của bạn»: `goals.js` thuần đọc + tab mới trong Sổ Mệnh

### B1. Module mới `src/game/goals.js` — THUẦN ĐỌC, không ghi state

Hợp đồng:

```js
// goals.js — «Con đường của bạn»: bậc thang mục tiêu suy trực tiếp từ state.
// QUY TẮC: KHÔNG import / gọi realmState, phapState, homeState, lifeState,
// effLevel, levelInfo, canBreak (đều GHI state). Chỉ REALMS, levelOf, xpFor,
// STATION_IDS (hằng số thuần).
import { REALMS } from './realm.js';            // realm.js:11-19
import { levelOf } from './progress.js';        // progress.js:11 (thuần)
import { STATION_IDS } from './state.js';       // state.js:31 (hằng số theo build)

// Phản chiếu realmState cho người cũ chưa có s.realm — đúng semantics realm.js:23, KHÔNG ghi.
export const realmIdxMirror = (s) => {
  if (Number.isInteger(s?.realm?.idx)) return s.realm.idx;
  const raw = levelOf(s?.xp || 0); let i = 0;
  REALMS.forEach((r, k) => { if (raw >= r.min) i = k; });
  return i;
};

export function goalsFor(s) { /* trả tối đa 3 mục: [{id, title, hint, missing:[…], go: stationId|null}] */ }
```

Bậc thang (mục tiêu tự biến mất khi predicate đúng; **không** thêm key `goalsDone` vào state — mọi thứ suy được):

| Bậc | id | Tiêu đề | `done(s)` (đọc thô, không accessor) | `go` | Ghi chú «còn thiếu» |
|---|---|---|---|---|---|
| E1 | `laso` | Lập lá số của mình | `(s.flags.chartRewarded||[]).length >= 1` | `'thay'` | «Chưa khắc bát tự ở cổng quán» |
| E2 | `dagian` | Dạo quanh các gian | `s.stationsVisited.length >= STATION_IDS.length` | `null` | «x/y gian — mở bản đồ (M) để tìm trạm» |
| E3 | `ngheoai` | Ghé 3 sảnh nghề ngoài thành | `['thuvien','tuvi','tuongphap','cachcuc','trach','duongtrach','dieuhau','hophon'].filter(id => s.stationsVisited.includes(id)).length >= 3` | `'thuvien'` | liệt kê sảnh còn thiếu |
| M1 | `anca` | An cư — nhà đầu tiên | `Number.isInteger(s.home?.own?.h)` (mirror điều kiện `items.js:121`, không gọi `homeState`, **không suy `own.tier`**) | `null` | «Nhà biển BÁN — mở bản đồ (M)» |
| M2 | `phaiphan` | Học tầng đầu một pháp môn | `Object.values(s.phap||{}).some(v => (v|0) >= 1)` | `null` | «Mở bảng Sinh tồn › Tu luyện» (realm UI ở `life-ui.js:64-77`, không phải trạm) |
| M3 | `dotpha` | Đột phá Luyện Khí | `realmIdxMirror(s) >= 1` | `null` | missing tĩnh từ `REALMS[1].need`: «cần cấp 5 · Âm Đức ≥ Bạc Phúc · tĩnh tọa tại bồ đoàn» — **không** gọi `canBreak` vì cần ctx live (`realm.js:32-42`) |
| L1 | `trucco` | Trúc Cơ | `realmIdxMirror(s) >= 2` | `null` | missing tĩnh từ `REALMS[2].need` |
| L2 | `dangphong` | Một môn pháp đạt tầng 3 | `Object.values(s.phap||{}).some(v => (v|0) === 3)` | `null` | đếm môn đang `v===2` |
| L3 | `anco` | Thông 8 bộ Án Cổ | `Object.values(s.classical||{}).filter(v => v >= 0.6).length >= 8` | `null` | «x/8 — tab Tu học › Án Cổ» |
| L4 | `kiepmoi` | Đầu thai kiếp mới | `(s.incarnation?.n||0) >= 1` (`luanhoi.js:87`) | `null` | «Cân nghiệp ở Âm phủ sẽ dẫn tới kiếp mới» |
| L5 | `phithang` | Phi thăng — Chân Nhân | `(s.ascended?.count||0) >= 1` (`luanhoi.js:89`) | `null` | «Đắc Đạo (cảnh giới cuối) mới mở đường» |

Quy luật chọn: lấy **mục đầu chưa xong của bậc E + của bậc M + của bậc L**; nếu một bậc đã xong hết thì lấy mục kế tiếp theo thứ tự bậc trên; cả bậc thang xong → trả `[]` (UI hiện câu kết, không bịa mục tiêu mới). `go` chỉ nhận id **thuộc `STATION_IDS`** của build đang chạy (iOS đã loại `sen/xam/que/van*` qua `IOS_OFF` — features.js:15) ⇒ không bịa trạm.

### B2. Tab mới trong Sổ Mệnh (file đích: `src/game/stations.js:653-691`)

- Thêm vào **cả hai nhánh** của map tabs (`:655-657`): `duong: 'Con đường'` — đặt giữa `hoso`/(`xam`) và `thanh`.
- Nhánh content mới cạnh `:671-672`:
  ```js
  } else if (tab === 'duong') {
    const gs = G.goalsFor(state); // import * as G from './goals.js'
    content = gs.length ? `<ul class="hq-goals">${gs.map((g) => `<li><b>${g.title}</b><span>${esc(g.hint)}</span>`
      + (g.missing.length ? `<small>Còn thiếu: ${g.missing.map(esc).join(' · ')}</small>` : '')
      + (g.go ? `<button class="hq-btn" data-go="${g.go}">Dẫn đường</button>` : '') + `</li>`).join('')}</ul>`
      : '<p>Bạn đã đi hết con đường trục chính — phần còn lại là của riêng bạn.</p>';
  }
  ```
- Bắt sự kiện theo đúng pattern `data-tab` sẵn có (`:691`), thêm cạnh đó:
  `body.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => api.goTo(b.dataset.go); });`
  — `api.goTo` (`main.js:330`) tự `panel.close()` rồi đi tới trạm, đúng móc đã chốt.
- CSS đính kèm (game.css, cạnh block `.hq-ach` ~dòng 199): `.hq-goals { list-style:none; padding:0; display:grid; gap:8px; } .hq-goals li { padding:10px 12px; border:1px solid var(--hq-line); border-radius:10px; background:#1b161f; display:grid; gap:4px; }` — tái dùng biến chủ đề, không đưa màu mới.
- Tôn trọng `TEXT.book` cho tiêu đề panel (đã có sẵn `:681`/`main.js:1480`) và iOS filtering (tab hiện ở cả 2 build vì dữ liệu goals không đụng bói).

### B3. Ràng buộc hạng mục B

1. `goalsFor` là hàm thuần: hai lần gọi liên tiếp trên cùng state trả kết quả deep-equal; state sau gọi deep-equal trước gọi (kiểm bằng `structuredClone` trong test).
2. Không key state mới, không bonus, không toast — goals không phải nguồn thưởng.
3. Mọi `go` ∈ `STATION_IDS`; không dẫn tới `sen/xam` trên iOS.
4. **Phụ thuộc H1 (tiền quyết)**: các predicate đọc `s.realm/s.phap/s.incarnation/s.ascended` chỉ đúng qua reload khi H1 (schema additive cho 5 key thiếu trong khung `createState:91-97`) đã land. Nếu B ship trước H1, mục đã xong sẽ «hiện lại» sau mỗi reload — **không cho phép** (xem §4).

---

## 3. Hạng mục C — ≥8 thành tựu trung/hậu kỳ (mở rộng evaluator hiện có)

Cơ chế: thêm id vào `ALL_ACHIEVEMENTS` (`state.js:33-46`) + thêm dòng predicate vào map `has` trong `evaluateAchievements` (`state.js:282-295`). Giữ nguyên ràng buộc evaluator: **grant đúng 1 lần** theo `s.achievements[id]` (`:298-302`), **0 Phúc Khí/xu** trong evaluator, **không đổi tên/định nghĩa 12 mốc cũ**, không đưa id mới vào `DIVINATION_ACH` (`:48`) vì không mốc nào đụng bói (nếu sau này muốn tắt trên iOS thì làm theo đúng pattern đó).

Helper thuần đặt cạnh evaluator trong `state.js` (không import realm.js để tránh ghép vòng): `realmIdxMirror` y như B1 (bản sao có comment trỏ về `realm.js:23`; test bật đồng nhất của hai bản cho rawLevel 1…45).

**12 mốc mới ship được ngay** (predicate đọc thô — cùng bộ nguồn với B):

| # | id | Tên — desc | Predicate | Nguồn dữ liệu | Cần H1? |
|---|---|---|---|---|---|
| 1 | `luyenkhi` | «Bước vào tu đạo» — Đột phá lên Luyện Khí | `realmIdxMirror(s) >= 1` | `s.realm.idx` (mirror nếu thiếu) — realm.js:20-27 | Có |
| 2 | `trucco` | «Trúc Cơ» — Đột phá lên Trúc Cơ | `realmIdxMirror(s) >= 2` | như trên | Có |
| 3 | `kimdan` | «Kim Đan» — Đột phá lên Kim Đan | `realmIdxMirror(s) >= 3` | như trên | Có |
| 4 | `nguyenanh` | «Nguyên Anh» — Đột phá lên Nguyên Anh | `realmIdxMirror(s) >= 4` | như trên | Có |
| 5 | `phaikhoidau` | «Khai môn» — Học tầng đầu một pháp môn | `Object.values(s.phap||{}).some(v => (v|0) >= 1)` | `s.phap` — realm.js:75-84 | Có |
| 6 | `phaidangphong` | «Đăng phong» — Một pháp môn đạt tầng 3 | `Object.values(s.phap||{}).some(v => (v|0) === 3)` | như trên | Có |
| 7 | `anca` | «An cư» — Có nhà riêng đầu tiên | `Number.isInteger(s.home?.own?.h)` (điều kiện giống items.js:121) | `s.home.own` — **key đã có trong khung** state.js:94 | Không |
| 8 | `kiepdauthai` | «Kiếp mới» — Đầu thai kiếp đầu | `(s.incarnation?.n||0) >= 1` | `s.incarnation` — luanhoi.js:87 | Có |
| 9 | `bkiep` | «Ba kiếp người» — Đầu thai 3 lần | `(s.incarnation?.n||0) >= 3` | như trên | Có |
| 10 | `phithang` | «Phi thăng» — Đắc Đạo rồi phi thăng | `(s.ascended?.count||0) >= 1` | `s.ascended` — luanhoi.js:89 | Có |
| 11 | `anco8` | «Thông Án Cổ» — Vượt 8 bộ Án Cổ ≥ 60% | `Object.values(s.classical||{}).filter(v => v >= 0.6).length >= 8` | `s.classical` — key có trong khung state.js:84 | Không |
| 12 | `tulap50` | «Tự lập» — Cả đời kiếm được 50 đồng | `(s.life?.earned||0) >= 50` | `s.life.earned` (đơn vị đồng, life.js:122) — key có trong khung state.js:91 | Không |

Ghi chú predicate:
- Mốc realm/phap/luân hồi dùng mirror hoặc đọc thô nên **không mutate** trong evaluator (cấm gọi `realmState/phapState`).
- `anca`: người thả nhà trước khi evaluator chạy sẽ không được grant (predicate theo hiện trạng) — chấp nhận và ghi rõ; grant một lần rồi thì thả nhà không xoá thành tựu.
- `tulap50` là cột mốc thu nhập **đã ghi bền trong life**, không phải «giao dịch an toàn»; sau luân hồi ví giảm một nửa nhưng `earned` là tích luỹ nên mốc không tụt.

**2 mốc ĐÌNH CHỈ — KHÔNG tạo trong đợt này** (chưa có dữ kiện; handoff H6/H4 cấm tự bịa):

| id (dự kiến) | Vì sao chưa tạo | Điều kiện mở |
|---|---|---|
| `thongnghiep` — «Bậc thầy nghề» (rank cao / skill ≥ N / rep ≥ X) |Career chỉ nằm trên máy chủ (`guild-core.js:102-107`); FE không lưu snapshot — work.js:177,255,292 chỉ hiển thị kết quả `net.guild.me()` | Khi có `state.careerSnap` (thêm key theo cơ chế schema additive của H1, ghi **chỉ** từ phản hồi `job_me`/`job_claim` thật trong work.js, kèm `at` để kiểm tra tươi) → predicate đọc snapshot, grant qua `after(0)` khi snapshot cập nhật |
| `giaodichantoan` — «Giao dịch an toàn» (N giao dịch có receipt khớp) | Chưa có sổ receipt bền nào trong state (H4/MONEY-RECOVERY chỉ là ứng viên v2, chờ independent reviewer); predicate dựng trên pending/ack hiện tại sẽ tự sai (ack muộn bị bỏ, chưa có applied-marker) | Khi sổ receipt bất biến + applied-marker (thiết kế MONEY-RECOVERY) được duyệt và ship → predicate chỉ đếm receipt **đã applied-marker**, tuyệt đối không đếm pending/ack-muộn |

---

## 4. Thứ tự triển khai & đăng ký tài liệu

1. **H1 trước** (schema additive + validation + test roundtrip cho 5 key `realm/phap/incarnation/ascended/lifeXpStart`) — C an toàn về grant-once nếu land trước, nhưng hiển thị đúng và toàn bộ hạng mục B phụ thuộc H1 tuyệt đối.
2. A (CSS + 2 khối JS nhỏ) — độc lập, làm được ngay.
3. B (`goals.js` + tab `duong`) và C (12 mốc) — sau H1.
4. Mọi sửa `main.js`/`stations.js` phải đọc `git diff` trước và giữ nguyên diff FX hiện có; **không** reset/stash/`git add -A`/commit/deploy; test chạy node thuần, không đụng worker production.
5. Đăng ký docs để không thêm FAIL cho `docs:check`: thêm `src/game/goals.js` vào `docs/game/phu-luc/A1-ban-do-ma.md` (kèm gán chương, giữ dòng «Chưa gán chương: **0**») và `scripts/test-game-goals.mjs` vào `A2-kiem-thu.md` (docs-game-lint.mjs:60-67). Baseline `docs:check` đã FAIL sẵn V5+V8 vì 3 module FX — phần đó ngoài phạm vi, không sửa, không làm trầm thêm.
6. Cập nhật tổng số tệp trong A1 nếu lint bắt (docs-game-lint.mjs:161).

---

## 5. Kế hoạch nghiệm thu (theo acceptance của handoff)

| # | Kiểm tra | Lệnh / thao tác | Đạt khi |
|---|---|---|---|
| T1 | goals.js thuần đọc + bậc thang | `node scripts/test-game-goals.mjs` (file mới, pattern như scripts/test-game-state.mjs) | (a) `structuredClone(state)` trước/sau `goalsFor` deep-equal; gọi 2 lần ra kết quả giống hệt; (b) state mới → đúng 3 mục E1/E2/E3; (c) làm xong lần lượt từng bậc → mục biến mất, mục kế nhảy lên; (d) mọi `go` ∈ `STATION_IDS`; (e) `realmIdxMirror` khớp `realmState` cho rawLevel 1…45 khi `s.realm` thiếu; (f) ladder rỗng → `[]` |
| T2 | Thành tựu mới theo ràng buộc evaluator | mở rộng `scripts/test-game-state.mjs` rồi `node scripts/test-game-state.mjs` | (a) state kích hoạt đủ 12 predicate → grant đúng 1 lần, gọi lại không toast/ghi thêm; (b) `s.phucKhi` và `s.life.xu` delta = 0 qua evaluate; (c) state cũ thiếu `realm/phap/incarnation/ascended` không văng lỗi, predicate=false (hoặc mirror đúng); (d) `tulap50` biên 49.9→false / 50→true, giảm `earned` sau grant không xoá `s.achievements.tulap50`; (e) `ACHIEVEMENTS` không chứa `thongnghiep`/`giaodichantoan`; (f) 12 mốc cũ giữ nguyên tên/id |
| T3 | Dock 360 chuột+bàn phím | Browser Use viewport 360×740 (pointer fine) vào game | `.hq-dock` cuộn được; từng nút trong 6 nút: `focus()` → `getBoundingClientRect().right ≤ dockRect.right + 1`; `click()` mở đúng panel; Tab tuần tự 6 nút không nút nào nằm ngoài; class `can-r` bật khi chưa cuộn tới, tắt khi `scrollLeft` tối đa |
| T4 | Dock 375/390 | lặp T3 tại 375×740, 390×744 | giống T3 |
| T5 | Tutorial không đè minimap + chạm ≥38px | state mới (tutorial bước 1) tại 360/375/390 | rect `.hq-tut` ∩ rect `.hq-minimap-wrap` = ∅; emulation `pointer:coarse` → rect 2 nút thẻ và toggle 🧭 height ≥ 38 |
| T6 | Không hồi quy quạt coarse | CDP emulation `pointer:coarse` 360×740 | dock có class `hq-fan`, nút ☰ hiện, mở quạt thấy 6+1 nút và bấm được; các rule A không áp (matchMedia fine = false) |
| T7 | Suite offline + docs | `npm run test:game` (toàn bộ, đúng lệnh handoff) pass; `npm run docs:check` | test:game xanh; docs:check **không thêm** lỗi mới so baseline (V5/V8 FX sẵn có vẫn đỏ — ghi nhận, ngoài phạm vi) |

---

## 6. Phạm vi bảo đảm và không bảo đảm

- Bảo đảm (sau T1–T7 xanh): dock dùng được 360–519 px trên chuột; thẻ tân thủ không che minimap và chạm ≥ 38 px trên coarse; `goalsFor` thuần đọc, 3 mục theo tiến trình, tự ẩn; 12 thành tựu mới grant đúng 1 lần, 0 thưởng trong evaluator, không mutate state.
- Không bảo đảm: hành vi đúng của 4 predicate đọc `realm/phap/incarnation/ascended` **qua reload** nếu H1 chưa land (đã chốt thứ tự §4); mọi cam kết exactly-once tiền tệ thuộc H4 — thiết kế này không đụng; trải nghiệm iOS thật chỉ suy luận từ `FEATURES`/`STATION_IDS`, chưa đo trên thiết bị.
