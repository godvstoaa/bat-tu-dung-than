# SCOPE-REMAINING-DESIGN — P1-C, P1-D, P2-E, GP-1, GP-2

> **[ĐÃ BỊ THAY THẾ — 2026-11-17] thiết kế lập trước khi code.** Phần đã thành mã, kèm cơ chế và giới hạn thật, nằm ở [GAME-RECOVERY-IMPLEMENTED](GAME-RECOVERY-IMPLEMENTED.md). **KHÔNG coi mọi mục dưới đây đều đã làm** — phần chưa có phải mở mã kiểm trước khi tin. Nội dung dưới giữ nguyên làm căn cứ thiết kế.

Thiết kế các hạng mục non-money còn lại theo SCOPE sau audit `output/game-audit-2026-11-16/REPORT.md`.
Người viết không sửa source — main session implement theo đúng khối dưới. **P1-A (cloud conflict) và P1-B
(ví máy↔chợ) không thuộc file này.**

Mọi số dòng dưới đây đã đọc trên working tree ngày 16/11/2026 (HEAD `2db54462`, có diff chưa commit).

## 0. RÀNG BUỘC CHUNG — đọc trước khi mở editor

1. **Đọc `git diff` trước khi sửa mỗi file.** Hiện trạng diff chưa commit trong vùng thiết kế:
   - `src/game/main.js` — 17 dòng, hunk ở ~:50, :347-362, :1007, :1254-1258, :1405 (đồ hoạ/FX).
     **Không đụng** các hunk đó. Các vùng thiết kế (:260, :710-724, :1589-1601, :1628-1630) hiện
     KHÔNG trùng hunk nào.
   - `src/game/stations.js` — đúng 1 dòng đang diff: `:643` (`api.lanternDrop?.()`, FX đèn hoa đăng).
     Không sửa dòng này; khối GP-1 chèn trong `openBook` ở :653-690, vùng khác hẳn.
   - `src/game/state.js`, `src/game/game.css`, `scripts/docs-game-gen.mjs`, `docs/game/README.md` —
     hiện **sạch** (không có diff chưa commit).
2. **Chỉ thêm khối cô lập, có comment đánh dấu** (`// --- P1-C ... ---`, `/* --- P1-D ... --- */`).
   Không refactor hàm lân cận, không đổi tên biến đang có.
3. **KHÔNG phá menu quạt cảm ứng**: mọi rule CSS mới của P1-D phải nằm trong
   `@media (pointer: fine)`; mọi JS mới của P1-D phải guard `if (!coarse)`. Khối fan hiện có là
   `game.css:538-562` (trong `@media (pointer: coarse)`) và `main.js:714-724` — không sửa.
4. **KHÔNG thêm dependency** (package.json không đổi). Playwright đã là devDependency
   (`package.json:39`); mọi test mới dùng node thuần + playwright có sẵn.
5. Không đụng tiền/xu ngoài phạm vi GP (thành tựu không thưởng gì ngoài ghi nhận — giữ nguyên
   pattern `evaluateAchievements` hiện có).

---

## 1. P1-C — Báo rõ khi không lưu được trên máy

**Bằng chứng:** `src/game/state.js:125-127` — `saveState` trả `false` khi `setItem` ném lỗi;
`src/game/main.js:260` (`function save() { S.saveState(state, storage); account.touch(); }`) và
`src/game/main.js:1628` (`rememberPos` gọi `S.saveState` trực tiếp) đều bỏ qua kết quả.

### 1.1 Thay đổi cụ thể

**`src/game/main.js`** — sửa 2 dòng + thêm 1 khối cô lập ngay sau `save()` (:260):

```js
function save() { const ok = S.saveState(state, storage); ok ? onLocalSaveOk() : onLocalSaveFail(); account.touch(); }

// --- P1-C: trạng thái «Chưa lưu được trên máy» (khối cô lập, không đụng đồ hoạ) ---
let saveFailAt = 0;            // lần thất bại gần nhất (0 = sạch)
let saveFailShown = false;     // chip đang hiện
let saveFailToastAt = 0;       // throttle thông báo
function onLocalSaveFail() {
  saveFailAt = Date.now();
  if (!saveFailShown) { /* tạo chip 1 lần: <div id="hq-savefail" hidden>… */ }
  saveFailShown = true; chip.hidden = false;
  const now = Date.now();
  if (now - saveFailToastAt > 60_000) { saveFailToastAt = now; toast('⚠ Máy chưa lưu được tiến trình — bấm «Xuất bản lưu» để giữ dự phòng.'); }
}
function onLocalSaveOk() { if (saveFailShown) { saveFailShown = false; saveFailAt = 0; chip.hidden = true; } }
function exportSave() { /* Blob JSON state → a[download]=`huyenquan-save-${new Date().toISOString().slice(0,10)}.json` */ }
api.localSaveFailed = () => saveFailShown;   // account-ui đọc qua ui (api)
```

- Chip: `document.createElement('div')` id `hq-savefail`, append vào `.hq-hud` (một lần), nội dung
  `⚠ Chưa lưu được trên máy` + 2 nút `Xuất bản lưu dự phòng` → `exportSave()`, `Thử lưu lại` → `save()`
  (thành công thì `onLocalSaveOk` tự ẩn). Không dùng markup.js (tránh đụng file đang ổn định).
- `main.js:1628` (`rememberPos`): đổi `S.saveState(state, storage)` thành
  `if (!S.saveState(state, storage)) onLocalSaveFail();` — không thêm `account.touch()` ở đây
  (giữ nhịp cũ; `pagehide` ở :1630 đã gọi `save()` đầy đủ).

**`src/game/game.css`** — khối cô lập cuối file:

```css
/* --- P1-C: chip chưa lưu được --- */
.hq-savefail { display: flex; align-items: center; gap: 6px; flex: none; font-size: 12.5px;
  color: #ffd9a8; background: #3a1f14; border: 1px solid #e05a50; border-radius: 10px; padding: 4px 8px; }
.hq-savefail .hq-btn { padding: 4px 9px; font-size: 12px; }
```

**`src/game/account-ui.js:77`** — chỉ đổi nhãn dòng trạng thái (file sạch, 1 biểu thức):
`☁ ${acc.synced ? 'Đã lưu' : 'Đang chờ lưu'}` →
`☁ ${ui.localSaveFailed?.() ? '⚠ Chưa lưu được trên máy' : acc.synced ? 'Đã lưu' : 'Đang chờ lưu'}`.
Đây là chỗ duy nhất có chữ «Đã lưu» trong UI (`account-ui.js:77`, `:82`); khi local fail thì
nhãn mây **không** được hiện «Đã lưu» nữa — kể cả khi `acc.synced` đúng (mây đẩy được, máy thì không).

### 1.2 Luồng UI

Người chơi làm một hành động bất kỳ → `after()` (:298-309) gọi `save()` → `setItem` ném (quota/
chế độ riêng tư) → chip đỏ xuất hiện ngay trên HUD + toast (throttle 60 giây một lần, không dồn
đúng theo digest hiện có `main.js:252-258`). Tiếp tục chơi vẫn bình thường (state trong RAM);
`account.touch()` vẫn chạy — nếu đã đăng nhập, bản mây là bản dự phòng thứ hai. Bấm «Xuất bản lưu
dự phòng» tải file JSON; «Thử lưu lại» gọi `save()` — lưu được thì chip tự ẩn. Reload trước khi
xuất/lưu lại được thì mất phần sau lần lưu thành công cuối (hành vi lỗi thật, không che).

### 1.3 Ranh giới

- KHÔNG đụng `account.js` (nhánh `save()` nuốt lỗi ở :46 thuộc P1-A/cloud — thiết kế riêng).
- KHÔNG đổi `saveState`/`loadState` trong state.js (đã đúng; `KEY + ':corrupt'` ở :120 giữ nguyên).
- Không invent auto-retry vòng lặp — chỉ nút người chơi bấm.
- account-ui chỉ đổi đúng dòng :77; nút «Lưu lên mây ngay» (:82) giữ nguyên.

### 1.4 testPlan (nghiệm thu theo REPORT mục P1-C)

1. `scripts/test-ui-savefail.mjs` (playwright, viewport 390×844, `hasTouch:false`, vào
   `http://127.0.0.1:5197/game.html` như lượt audit): override `Storage.prototype.setItem` ném
   `QuotaExceededError` → thực hiện 1 hành động có thưởng (mở Bảng Lịch) → assert: (a) `#hq-savefail`
   visible chứa «Chưa lưu được»; (b) canvas/HUD còn phản hồi (đi được, Phúc Khí tăng); (c) bấm
   «Xuất bản lưu dự phòng» → `page.waitForEvent('download')`; (d) khôi phục `setItem` gốc → bấm
   «Thử lưu lại» → chip `hidden`; (e) chip KHÔNG bao giờ chứa chữ «Đã lưu».
2. Node thuần (mở rộng `scripts/test-game-state.mjs`): storage stub `setItem(){throw}` →
   `saveState(s, stub) === false`; storage thường → `true`; state object không bị biến đổi khi fail.
3. Throttle: giả lập 2 lần fail cách 1 giây → chỉ 1 toast (đếm qua interceptor `window.__toasts`).

---

## 2. P1-D — Thanh điều hướng hẹp 360px, CON TRỎ CHUỘT (không phải cảm ứng)

**Bằng chứng (đã đo trong audit):** viewport 360: `.hq-dock` clientWidth=360, scrollWidth=496,
`overflowX=visible`; nút `.hq-dbtn` min-width 76 × min-height 48 (`game.css:77-78`); `.hq-game`
`overflow:hidden` (`game.css:64`) cắt mất «Y Các»/«Sổ Mệnh». Tutorial che minimap: `.hq-tut`
top 118px (`game.css:599`) vs `.hq-minimap-wrap` 112px + top 8 (`game.css:611-612`); nút tutorial
nhỏ (`game.css:602`). Menu quạt cảm ứng: `game.css:538-562` + `main.js:710-724` — cấm đụng.

### 2.1 Thay đổi cụ thể

**`src/game/game.css`** — 2 khối cô lập (KHÔNG nằm trong `@media (pointer: coarse)`):

```css
/* --- P1-D: chuột, cửa sổ hẹp — thanh Công cụ cuộn ngang + vệt còn nội dung --- */
@media (pointer: fine) and (max-width: 480px) {
  .hq-dock { overflow-x: auto; justify-content: flex-start; scroll-snap-type: x proximity;
             scrollbar-width: thin; }
  .hq-dbtn { flex: none; scroll-snap-align: center; }
  .hq-dock-edge { position: sticky; flex: none; order: -1; width: 18px; height: 48px;
                  margin-right: -18px; align-self: center; pointer-events: none; z-index: 1;
                  background: linear-gradient(to right, #17121b, transparent);
                  opacity: 0; transition: opacity .15s; }
  .hq-dock-edge.r { order: 99; margin: 0 0 0 -18px;
                    background: linear-gradient(to left, #17121b, transparent); }
  .hq-dock[data-more-l] .hq-dock-edge.l,
  .hq-dock[data-more-r] .hq-dock-edge.r { opacity: 1; }
}
/* --- P1-D: thẻ tân thủ không đè minimap; nút dễ bấm hơn --- */
.hq-tut { top: 8px; max-width: min(calc(100% - 140px), 320px); }   /* đổi từ calc(118px+…) */
.hq-tut .hq-btn { font-size: 13px; padding: 8px 14px; min-height: 36px; }
```

Đổi `top` của `.hq-tut` an toàn vì đi kèm đổi nút neo (dưới đây): card giờ toạ độ theo `.hq-stage`.

**`src/game/main.js`** — 2 chỉnh nhỏ, vùng không trùng hunk diff hiện có:

1. `:1589` — `tutEl` append vào `.hq-stage` thay `#hq-game` (`.hq-stage` đã `position:relative;
   overflow:hidden` — `game.css:72`). Card nằm trong vùng cảnh, bên dưới HUD, **trái** 10px,
   max-width trừ 140px (minimap 112 + right 8 + hở 20) → không bao giờ đè minimap ở mọi bề rộng.
2. Khối cô lập mới ngay sau khối fan (:724), guard `if (dock && !coarse)`:
   - append 2 `<span class="hq-dock-edge l| r" aria-hidden="true">` vào `dock`;
   - `scroll`/`resize` → `dock.dataset.moreL = dock.scrollLeft > 4 ? 1 : ''` và
     `moreR = dock.scrollLeft + dock.clientWidth + 4 < dock.scrollWidth ? 1 : ''`;
   - `wheel` trên `dock` (chuột): `dock.scrollLeft += e.deltaY + e.deltaX` khi `deltaX === 0`
     (cuộn dọc thành ngang — tiện chuột không có shift-wheel).

### 2.2 Luồng UI

360px + chuột: thanh Công cụ cuộn ngang (thinner scrollbar + snap nhẹ), hai vệt gradient hai bên
báo «còn nút» — vệt tự ẩn khi chạm mép. Tab bàn phím: `<button>` thật nên trình duyệt tự
`scrollIntoView` khi focus (browserscrolls focus vào view trong overflow container) — đủ cho
«mở được bằng bàn phím» ở 360/375/390. Tutorial: card dời vào stage, nút «Dẫn đường/Bỏ qua» cao
≥36px. Cảm ứng (`pointer:coarse`): media fine không khớp → dock vẫn nhận class `hq-fan`
(main.js:717) → quạt như cũ; JS guard `!coarse` không append vệt, không bắt wheel.

### 2.3 Ranh giới

- KHÔNG sửa `game.css:538-562` và `main.js:710-724` (fan). CSS mới tách hẳn media query.
- KHÔNG đổi `min-width:76px` của `.hq-dbtn` (:78) ở chế độ rộng — chỉ trong media fine ≤480px.
- Không thêm breakpoint mới ngoài 480px; không đụng `.hq-help` (:83).
- Không chỉnh minimap (`:611-613`) — card tutorial nhường chỗ thay vì dời minimap.

### 2.4 testPlan (nghiệm thu theo REPORT: 6 mục mở được 360/375/390 chuột+bàn phím; tutorial không đè minimap; fan cảm ứng nguyên vẹn)

1. `scripts/test-css-narrow.mjs` (node thuần, đọc `game.css`): (a) tồn tại block
   `@media (pointer: fine) and (max-width: 480px)` chứa `overflow-x: auto`, `.hq-dock-edge`,
   `scroll-snap-type`; (b) block đó KHÔNG chứa selector `.hq-fan`; (c) đếm rule
   `.hq-dock.hq-fan.open .hq-dbtn:nth-child` vẫn đúng 12 (6 phải + 6 trái) như hiện có; (d)
   `.hq-tut` không còn `top: calc(118px`.
2. `scripts/test-ui-narrow.mjs` (playwright, `hasTouch:false`): với mỗi viewport 360/375/390 —
   vào game, chờ dock; assert `scrollWidth > clientWidth` (còn nội dung cần cuộn) nhưng với mỗi
   trong 6 nút (`#hq-tasks-btn, #hq-social, #hq-menu, #hq-econ, #hq-wardrobe, #hq-book`):
   `btn.focus()` → button rects giao viewport ≥90% → `click()` → `#hq-panel` `!hidden` → `Esc`.
   Keyboard: Tab tuần tự từ `#hq-tasks-btn` đạt cả 6 nút. Cuộn chuột: `mouse.wheel` trên dock →
   `scrollLeft` tăng.
3. Cùng file, lane fan: context `hasTouch:true` (coarse) → `dock.classList.contains('hq-fan')`,
   không có `.hq-dock-edge` trong dock, bấm `.hq-fan-tg` → `open` toggle; 6+1 nút quạt vẫn click
   được (không assert vị trí — chỉ assert class + click mở panel «Điều khiển»).
4. Tutorial/minimap: 360 fine, vào 3D đến tutorial bước có minimap → `getBoundingClientRect()`
   của `.hq-tut` và `.hq-minimap-wrap` có intersection = ∅; `.hq-tut .hq-btn` height ≥ 36px.

---

## 3. P2-E — Đồng bộ docs (`docs:check` V5+V8) + runner tổng hợp pass/fail/skip

**Bằng chứng:** log `output/game-audit-2026-11-16/qa/npm-docs-check.log`: V5 — `A1 thiếu
src/game/fx-creatures.js / fx-foliage.js / fx-juice.js`; V8 — `A1/A2/A6 CŨ`, lời giải trong log:
`node scripts/docs-game-gen.mjs`. Đọc `scripts/docs-game-gen.mjs:79`: regex chương 30 đã có
`fx-foliage` nhưng **thiếu `fx-creatures|fx-juice`** → sinh lại sẽ ra `Chưa gán chương > 0` và V5
vẫn trượt. `docs:check` = `node scripts/docs-game-lint.mjs` (`package.json:14`).

### 3.1 Thay đổi cụ thể

**`scripts/docs-game-gen.mjs:79`** — thêm `fx-creatures|fx-juice` vào regex chương `'30'`
(Client/3D), cùng hàng với `fx-foliage` hiện có. Cả ba module đọc đầu file đều là FX/đồ hoạ
(`fx-creatures.js`: sinh vật ambient; `fx-foliage.js`: gió lá; `fx-juice.js`: hiệu ứng người chơi).

**Sinh lại phụ lục** (lệnh, không viết tay — header A1-A7 tự đánh dấu «TỆP SINH TỰ ĐỘNG»):
`node scripts/docs-game-gen.mjs` → ghi lại A1 (thêm 3 dòng module), A2 (thêm các test mới của
P1-C/P1-D/GP-1 nếu đặt tên `scripts/test-*.mjs`), A6 (kho GLB mới trong `public/models/` —
git status cho thấy nhiều `.glb` chưa commit). **Thứ tự bắt buộc: chạy bước này SAU khi test
mới của các hạng mục khác đã nằm trong `scripts/`**, nếu không A2 lại cũ ngay trong cùng PR.

**`docs/game/README.md:114-118` «Con số nhanh»** — cập các con số chép tay theo phụ lục mới
(V14 của lint so khớp: «N mô-đun» theo A1, «N bộ test» theo A2, «N tệp model» theo A6). Không
số nào khác trong README đụng V14.

**Runner mới `scripts/qa-run.mjs`** (node thuần, không dependency) + `package.json` thêm đúng
1 dòng script `"qa": "node scripts/qa-run.mjs"`:

- **Lane `offline`** (luôn chạy): mọi `scripts/test-*.mjs` — mỗi script spawn `node` riêng,
  timeout 120 s, chấm pass/fail + ms; fail thì in 15 dòng stderr cuối. Gồm cả các bộ hiện
  «mồ côi» không nằm trong npm (`test-game-collide`, `test-game-sky`, `test-quan-protocol`, …)
  và 2 lane npm hiện có không cần chạy riêng (runner thay thế).
- **Lane `docs`**: chạy `node scripts/docs-game-lint.mjs`, pass/fail.
- **Lane `server`** (SKIP có lý do): `test-econ-accounts`, `test-quan-auth`, `test-quan-mmo` —
  chỉ chạy khi env `HQ_E2E=1` VÀ probe `http://127.0.0.1:8788` + mock LLM 8899 mở; thiếu thì in
  `SKIP (cần worker 8788 + mock LLM 8899 — npm run dev:mmo)`.
- **Lane `ui`** (SKIP có lý do): `smoke-browser.mjs http://127.0.0.1:<port>` (đã có sẵn ở root,
  tự phát hiện playwright/chromium và `process.exit(0)` khi thiếu — giữ nguyên hành vi đó) +
  `test-ui-savefail.mjs` + `test-ui-narrow.mjs`; chỉ chạy khi `HQ_UI=1` và playwright khả dụng
  (probe import `playwright` + dev server 5173/5174/preview), ngược lại
  `SKIP (cần playwright chromium + vite dev)`.
- Tổng kết bảng `PASS/FAIL/SKIP` + exit code 1 chỉ khi có FAIL (SKIP không fail).

### 3.2 testPlan

1. `node scripts/docs-game-gen.mjs && npm run docs:check` → in ra `Đạt 14/14` (exit 0). Chạy
   lần 2 `node scripts/docs-game-gen.mjs --check` → «Phụ lục khớp mã».
2. `node scripts/qa-run.mjs` (không env) → mọi lane offline/docs PASS hoặc FAIL thật, lane
   server/ui in SKIP kèm lý do; exit code đúng theo FAIL.
3. `HQ_UI=1` + vite dev → lane ui chạy 3 script trên; ngắt vite giữa chừng → FAIL/đúng báo cáo,
   không treo (timeout từng script).
4. Kiểm V14: sau khi cập README, `npm run docs:check` vẫn đạt (V14 so số README vs phụ lục).

### 3.3 Ranh giới

- Không sửa `docs-game-lint.mjs` (cổng giữ nguyên, chỉ sửa dữ liệu nguồn).
- Không viết tay A1-A7 (chỉ generator); README chỉ đổi mục 5 «Con số nhanh».
- `package.json` chỉ thêm 1 script `qa`; không thêm dependency, không đổi script có sẵn.

---

## 4. GP-1 — «Con đường của bạn» trong Sổ Mệnh

**Bằng chứng:** Sổ Mệnh = `stations.js › openBook` (:653, tab `tuhoc` đầu tiên :655-660, tabs
render :684, reopen theo tab :691 → **mở lại là render mới, không cần cơ chế tự refresh**).
Nguồn tiến trình: `tutorial.js` (`STEPS`, `tutState`, `current`, `isVeteran`), `state.js:258`
(`tasks` daily), `realm.js` (`REALMS`, `canBreak` trả sẵn `missing[]` — dùng làm «còn thiếu gì»),
`luanhoi.js` (`s.incarnation.n`), nhà: `state.home.own` (`items.js › homeState`, `Number.isInteger(h)`),
việc: mirror mới `state.flags.shiftsDone` (GP-2 đặt). `api.goTo(station)` (:330) để «Dẫn đường».

### 4.1 Thay đổi cụ thể

**Module mới `src/game/pathway.js`** (thuần logic, Node-test được — đúng pattern state.js):
import `* as TUT from './tutorial.js'`, `* as RL from './realm.js'`, `* as PR from './progress.js'`.

```js
// DANH SÁCH mục tiêu theo tiến trình (id, title, hint, done(s), missing(s))
// 0 tutorial    : !tutState.done && !skipped          — missing: `Bước ${step+1}/8 · ${current.title}`
// 1 job_first   : flags.shiftsDone >= 1                — 'tới tiệm bất kỳ xem bảng Chiêu công'
// 2 first_home  : Number.isInteger(s.home?.own?.h)     — 'tìm nhà treo biển BÁN trong thành'
// 3 first_break : flags.broke >= 1 || (s.realm?.idx|0) >= 1
//                 — missing: RL.canBreak(s, s.life, PR.levelInfo(s).level, {}).missing (chuỗi sẵn sàng)
// 4 phap1       : Object.keys(RL.phapState(s)).length >= 1 — 'học 1 pháp môn ở bảng Tu học'
// 5 reborn1     : (s.incarnation?.n|0) >= 1            — 'để kiếp này cân nghiệp rồi đầu thai'
export function goals(s) { … }   // đầy đủ, kèm done + missing[]
export function pick3(s) { … }   // tutorial (nếu active) + các mục chưa done theo thứ tự, tối đa 3;
                                 // hết mục → trả [{ id:'free', title:'Tự do tu hành', done:false,
                                 //   hint:'Đã hết đường dẫn — tự soi theo Bảng Lịch và Sổ Mệnh.' }]
```

Chú ý thuần Node: `RL.canBreak` chỉ đọc `s.life` (Âm Đức/Nghiệp) — không DOM; `s.life` có thể
null với state mới → guard `s.life || {}` và fallback missing `['mở bảng đời sống trước']`.

**`src/game/stations.js › openBook`** — khối cô lập trong nhánh `tab === 'tuhoc'` (:660-664),
**chèn TRƯỚC** `<div data-role="mastery">`:

```js
const path = PW.pick3(state);
content = `<div class="hq-path"><h4>Con đường của bạn</h4>${path.map((g) => `
  <div class="hq-path-row${g.done ? ' done' : ''}">
    <b>${g.done ? '✅' : '🧭'} ${esc(g.title)}</b>
    <span>${esc((g.missing || [g.hint]).join(' · '))}</span>
    ${g.station ? `<button class="hq-btn hq-primary" data-path="${g.id}">Dẫn đường</button>` : ''}
  </div>`).join('')}</div>` + /* nội dung tuhoc hiện có, giữ nguyên */;
```
Sau đó map `body.querySelectorAll('[data-path]')` → `api.goTo(goal.station)` (station lấy từ
`TUT.current(state)?.station` cho mục tutorial; các mục còn lại `station = null` → chỉ chữ).
Import `* as PW from './pathway.js'` đầu file (1 dòng).

**`src/game/game.css`** — khối cô lập: `.hq-path { … }` (khung mỏng, kiểu `.hq-book` hiện có),
`.hq-path-row { display:grid; gap:2px; padding:6px 0; }` `.hq-path-row.done b { color:#9fe0a8; }`.

**Tự cập nhật khi đạt:** mục tiêu đọc trực tiếp từ `state` mỗi lần mở Sổ Mệnh / bấm tab
(:691 reopen) — đạt là biến ✅ rồi rớt khỏi `pick3` lần mở sau; không timer, không observer.

### 4.2 Luồng UI

Người chơi mới: mở Sổ Mệnh → tab Tu học đứng đầu là «Con đường của bạn» 3 hàng: hướng dẫn tân
thủ (nút Dẫn đường tới trạm của bước hiện tại — đúng cơ chế `tutEl` đang dùng, `main.js:1595`),
ca việc đầu, nhà đầu. Người chơi giữa kỳ thấy: nhà (đã ✅ nếu có) → đột phá kèm dòng «còn thiếu
gì» chính là `canBreak.missing` (cấp X, Âm Đức mức Y, tĩnh tọa Z giây). Hậu kỳ: pháp môn, luân
hồi. Không mục nào thưởngPhúc Khí — thuần dẫn đường (tránh cộng dồn kinh tế).

### 4.3 Ranh giới

- Không đụng `stations.js:643` (đang diff, FX) và logic `mastery/caseLog` hiện có trong tab tuhoc.
- Không thêm timer/interval; không đụng `tutorial.js` (chỉ import).
- Tab khác của Sổ Mệnh giữ nguyên; không thêm tab mới (giữ V13 khung chương docs).
- `pick3` không đổi state (pure) — không tự ghi cờ trong lúc render.

### 4.4 testPlan

`scripts/test-game-pathway.mjs` (node, pattern test-game-state):
1. state mới + tutorial active → `pick3[0].id === 'tutorial'`, có `station` theo bước hiện tại.
2. `TUT.skip` xong, không cờ → đúng 3 mục `job_first, first_home, first_break`; `first_break`
   `missing` chứa «cấp» (từ canBreak với level thấp).
3. Set `flags.shiftsDone=1` → `job_first` rớt, `phap1` lên; set `flags.broke=1` → `first_break`
   rớt, `reborn1` lên — đúng 3 mục luôn.
4. Set đủ mọi cờ (`home.own={h:5}`, `phap={khinhcong:1}`, `incarnation={n:1}`) → chỉ còn
   `[{id:'free',…}]`.
5. `goals()` với `s.life = null` không ném (fallback missing).
6. Kiểm「3 mục hợp tiến trình」: veteran (`xp>300`, tutorial skip) không bao giờ nhận mục tutorial.

---

## 5. GP-2 — Thành tựu trung/hậu kỳ

**Bằng chứng:** 12 thành tựu hiện có `state.js:33-46`, chấm trong `evaluateAchievements`
(`state.js:281-304`, ghi một lần qua map `s.achievements[id]=timestamp`, toast ở
`main.js:305`, hiển thị `stations.js:672`). UI hiển thị đã tự list mọi `S.ACHIEVEMENTS` →
thêm entry là hiện, không sửa UI.

### 5.1 Thay đổi cụ thể

**`src/game/state.js:33-46`** — thêm 5 mục vào `ALL_ACHIEVEMENTS` (sau `walker`), giữ nguyên 12 cũ:

| id | tên | desc | điều kiện trong `evaluateAchievements` |
|---|---|---|---|
| `job_first` | «Ca đầu» | Nhận trọn ca làm đầu tiên | `(s.flags.shiftsDone|0) >= 1` |
| `job_tho` | «Ra nghề» | Lên bậc Thợ trở lên | `(s.flags.bestRank|0) >= 1` |
| `first_home` | «An cư» | Mua căn nhà đầu tiên | `Number.isInteger(s.home?.own?.h)` |
| `first_break` | «Đột phá» | Vượt cảnh giới Phàm Nhân | `(s.flags.broke|0) >= 1 \|\| (s.realm?.idx|0) >= 1` |
| `reborn1` | «Kiếp sau» | Đầu thai một lần | `(s.incarnation?.n|0) >= 1` |

Cả 5 không thuộc gian bói → không thêm vào `DIVINATION_ACH` (:48), mọi bản build đều có.

**Ghi cờ (client, đúng nơi đã có lưu state):**

- `src/game/work.js › onEnd` (:96-109): khi `e.ok` — `o.api.state.flags.shiftsDone =
  Math.max(o.api.state.flags.shiftsDone|0, 0) + 1;` nếu `!e.quit`; và `flags.bestRank =
  Math.max(flags.bestRank|0, e.rank|0)`. (`createWork` đã nhận `o.api` — `work.js:47`.)
- Đồng bộ người chơi cũ: nơi `work.js` nhận career snapshot từ máy chủ (biến `career`,
  guild view có `shifts`/`rank` — `guild-core.js:103-104`): `flags.shiftsDone =
  Math.max(flags.shiftsDone|0, career.shifts|0)` để veteran không phải làm lại từ 0.
- `src/game/life-ui.js:77`: sau `const r = RL.breakthrough(...)` — `if (r.ok) S0.flags.broke =
  (S0.flags.broke|0) + 1;` (S0 là state, đã có sẵn trong scope).
- Nhà & luân hồi KHÔNG cần hook: `shop-ui.js:371` đã set `home.own` trước khi `api.tut('estate')`,
  `main.js:1031` gọi `LH.reborn` ghi `s.incarnation` — evaluate đọc trực tiếp.
- Cờ mới sống trong `s.flags` (đã có sẵn trong `createState` :80 và hydrate :105 — không migration).

**Không thưởng gì thêm** — thành tựu chỉ ghi nhận (đúng REPORT: «ghi nhận một lần, có test đạt/chưa đạt»).

### 5.2 Luồng UI

Không đổi UI. Lần `after()` đầu tiên sau khi điều kiện đúng → `evaluateAchievements` trả mục mới
→ toast «🏮 Thành tựu: …» (main.js:305) → Sổ Mệnh tab Thành tựu hiện 🏮 (stations.js:672 tự list).
Ghi một lần nhờ map `s.achievements` (đã có :297-302). Veteran có nhà/mức cảnh giới sẵn sẽ nhận
thành tựu ở hành động đầu sau cập nhật — đúng chủ ý «người chơi cũ giữ nguyên quyền» (realm.js:6).

### 5.3 Ranh giới

- Không đổi 12 thành tựu cũ, không đổi `evaluateAchievements` cũ (chỉ thêm key vào `has{}`).
- Không đụng `main.js`/`stations.js` cho hạng mục này (toast + list tự chạy).
- `flags` là object tự do trong state — không thêm field top-level (hydrate không cần đổi).
- Server (guild) không đổi — mirror client chỉ đọc phản hồi đã có.

### 5.4 testPlan (mở rộng `scripts/test-game-state.mjs`, đạt/chưa đạt từng cặp)

1. Chưa đạt: state mới → `evaluateAchievements(s)` không trả bất kỳ id mới nào.
2. Đạt từng mục (mỗi test một state riêng): `flags.shiftsDone=1` → chỉ `job_first`;
   `flags.bestRank=1` → chỉ `job_tho`; `home={own:{h:3}}` → chỉ `first_home`; `flags.broke=1`
   → chỉ `first_break`; `realm={idx:1}` và không có `flags.broke` → vẫn `first_break` (nhánh
   veteran); `incarnation={n:1}` → chỉ `reborn1`.
3. Ghi một lần: gọi `evaluateAchievements` lần 2 trên state đã nhận → trả `[]` cho các id mới;
   `s.achievements[id]` là number.
4. `ACHIEVEMENTS.length` = 17 (hoặc 13 trên bản không divination: 12−4+5) — assert đếm theo
   `FEATURES.divination` hai nhánh.
5. Interact: set đồng thời cả 5 điều kiện → đủ 5 mục trong một lần gọi, đúng thứ tự khai báo.

---

## 6. Thứ tự triển khai đề nghị (cho 1 PR hoặc chuỗi commit nhỏ)

1. GP-2 (state.js + hooks work/life-ui) + test → chạy `npm run test:game`.
2. GP-1 (pathway.js + stations.js + css) + test.
3. P1-C (main.js + game.css + account-ui) + node assert + `test-ui-savefail.mjs`.
4. P1-D (game.css + main.js tutEl/dock) + `test-css-narrow.mjs` + `test-ui-narrow.mjs`.
5. P2-E CUỐI CÙNG: sửa `docs-game-gen.mjs:79` → thêm script `qa` → chạy
   `node scripts/docs-game-gen.mjs` → cập README «Con số nhanh» → `npm run docs:check` 14/14 →
   `npm run qa`.
6. Trước commit: `git diff` xem lại main.js/stations.js — xác nhận các hunk đồ hoạ cũ
   (main.js :50, :347-362, :1007, :1254-1258, :1405; stations.js :643) nguyên vẹn, không trộn.
