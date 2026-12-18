<!-- TỆP SINH TỰ ĐỘNG bởi scripts/docs-game-gen.mjs — KHÔNG SỬA TAY. Sinh lại: node scripts/docs-game-gen.mjs -->
# A7 · Phím, phần tử HUD, khoá lưu trên máy

> Sinh từ mã nguồn. Khi một con số ở chương khác lệch với tệp này thì **tệp này (tức là mã đang chạy) thắng** và chương kia phải sửa.

## A7.1 Phím bàn phím có trong `main.js`

Bảng này chỉ chứng minh phím **có** trong mã; ý nghĩa từng phím xem chương 22.

| phím | số chỗ dùng | dòng mã đầu tiên |
|---|---|---|
| `Enter` | 2 | `if (e.code === 'KeyE' ¦¦ e.code === 'Enter') {` |
| `Escape` | 1 | `if (e.key === 'Escape') {` |
| `KeyC` | 2 | `if (player.flying && (e.code === 'Space' ¦¦ e.code === 'KeyC')) { altCtl[e.code === 'Space' ? 'up' : 'down'] = true; e.preventDefault(); return; }` |
| `KeyE` | 4 | `if (e.code === 'KeyE' ¦¦ e.code === 'Space') {` |
| `KeyF` | 1 | `if (e.code === 'KeyF') { setFlying(!player.flying); e.preventDefault(); return; }` |
| `KeyH` | 1 | `if (e.code === 'KeyH') { setRide(!VE.garage(L).ride); e.preventDefault(); return; }` |
| `KeyI` | 1 | `if (e.code === 'KeyI') { openEcon('kho'); e.preventDefault(); return; }` |
| `KeyJ` | 1 | `if (e.code === 'KeyJ') {` |
| `KeyL` | 1 | `if (e.code === 'KeyL') { openLawBook(); e.preventDefault(); return; }` |
| `KeyQ` | 2 | `if (e.code === 'KeyQ' ¦¦ e.code === 'KeyR') { renderer?.rotate?.(e.code === 'KeyQ' ? Math.PI / 4 : -Math.PI / 4); return; }` |
| `KeyR` | 1 | `if (e.code === 'KeyQ' ¦¦ e.code === 'KeyR') { renderer?.rotate?.(e.code === 'KeyQ' ? Math.PI / 4 : -Math.PI / 4); return; }` |
| `KeyV` | 1 | `if (e.code === 'KeyV') {` |
| `KeyX` | 1 | `if (e.code === 'KeyX' && !e.repeat) { attack(); e.preventDefault(); return; }` |
| `M` | 1 | `addEventListener('keydown', (e) => { if ((e.key === 'm' ¦¦ e.key === 'M') && !e.target.closest?.('input, textarea') && !$('hq-game').hidden && !docume` |
| `ShiftLeft` | 2 | `if (e.code === 'ShiftLeft' ¦¦ e.code === 'ShiftRight') { moveIn.sprint = true; return; }` |
| `ShiftRight` | 2 | `if (e.code === 'ShiftLeft' ¦¦ e.code === 'ShiftRight') { moveIn.sprint = true; return; }` |
| `Space` | 6 | `if (e.code === 'KeyE' ¦¦ e.code === 'Space') {` |
| `m` | 1 | `addEventListener('keydown', (e) => { if ((e.key === 'm' ¦¦ e.key === 'M') && !e.target.closest?.('input, textarea') && !$('hq-game').hidden && !docume` |

## A7.2 Phần tử HUD trong `markup.js` (32)

`hq-altpad` · `hq-book` · `hq-canvas` · `hq-econ` · `hq-exit` · `hq-fly` · `hq-game` · `hq-gate` · `hq-gate-exit` · `hq-gate-han` · `hq-gate-lang` · `hq-gate-title` · `hq-lang` · `hq-loading` · `hq-menu` · `hq-ngoc` · `hq-online` · `hq-panel` · `hq-panel-body` · `hq-panel-close` · `hq-panel-title` · `hq-phuc` · `hq-prompt` · `hq-ride` · `hq-social` · `hq-sound` · `hq-stick` · `hq-streak` · `hq-tasks-btn` · `hq-toasts` · `hq-wardrobe` · `hq-who`

## A7.3 Khoá `localStorage`

| khoá | mô-đun dùng |
|---|---|
| `huyenquan:alive` | render3d.js |
| `huyenquan:autoLow` | main.js, render3d.js |
| `huyenquan:blocked` | net.js |
| `huyenquan:career-local:v1:` | career/store.js |
| `huyenquan:crashlog` | crashlog.js |
| `huyenquan:crashlog:prev` | crashlog.js |
| `huyenquan:gaccong` | render3d.js |
| `huyenquan:game-session` | mount.js |
| `huyenquan:iosq2` | render3d.js |
| `huyenquan:lang` | i18n.js |
| `huyenquan:mobile` | main.js |
| `huyenquan:models` | assets.js |
| `huyenquan:pid` | career/profile.js, main.js, net.js, stations.js, vanmenh-ui.js |
| `huyenquan:quality` | render3d.js |
| `huyenquan:season` | season.js |
| `huyenquan:server` | net.js |
| `huyenquan:tx:v1` | econ-client.js |
| `huyenquan:v1` | state.js |
| `huyenquan:v1:cloud-dirty` | chat-store.js |

