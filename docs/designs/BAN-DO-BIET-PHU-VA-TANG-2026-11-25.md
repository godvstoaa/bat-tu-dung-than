# Bản đồ theo vị trí — khuôn viên biệt phủ, mặt bằng từng tầng, phòng lưới

Ngày 2026-11-25 · phiên «Cỏ giống thật + nhân vật Blender» (ZCode) · dòng §1 `WORK_RULES.md`.
Lời chê gốc: `FEEDBACK_LOG.md` mục 2026-11-25 («làm cả bản đồ cho các biệt phủ, bản đồ khi vào trong nhà lên tầng … cũng phải có bản đồ riêng»).
Bằng chứng: `output/flora-char-2026-11-25/maps/shots/` (ảnh desktop 1280×720 + điện thoại 390×844, `report.json`), test `scripts/test-game-maps.mjs` (94) và `scripts/test-game-interior-map-hooks.mjs` (35).

## 1. Trước đây

Chỉ có bản đồ thành phố (`map-ui.js`). Trong khuôn viên, bản đồ nhỏ vẫn vẽ thành phố; vào nhà (phòng) bản đồ nhỏ tô đen một ô `#2b2118`. Không có bản đồ khuôn viên, không có mặt bằng tầng.

## 2. Mô hình (thuần, không DOM, không three)

| File | Việc |
|---|---|
| `src/game/interior-map/model.js` | `detectWhere(player)` → cấp 0 thành phố · 1 khuôn viên · 2 mặt bằng tầng (nhà / tháp / lầu tiên phủ) · 3 phòng lưới; `sceneFor(where)` dựng cảnh hình học (nhà, ao, lối, cổng, vách, thang, nội thất, điểm tương tác); `fitView`, `previewWhere` (xem trước tầng khác), `nextState` (chống giật khi đổi chỗ) |
| `src/game/interior-map/strings.js` | 63+ khoá chữ vi, kèm en / zh trong `src/game/i18n/en-ui.js`, `zh-ui.js` (55 khoá + 11 tên riêng) |
| `src/game/interior-map/renderer.js` | vẽ Canvas 2D: lớp tĩnh (hình + nhãn) vẽ một lần vào canvas ngoài màn hình, mỗi khung chỉ dán lại + vẽ mũi tên người chơi; chống chồng nhãn; la bàn, thước tỉ lệ |
| `src/game/interior-map/controller.js` | lớp phủ lớn `.hq-mapfull.hq-imap`: tab tầng, danh sách công trình, chú giải, phím tắt, nút «Về tầng của tôi», breadcrumb «Thành phố» |
| `src/game/interior-map/index.js` | `interiorMap()`: `covers`, `drawMini`, `open`, `close`, `isOpen`, `stats`, `whereOf`; DOM + CSS nạp động |

Quy ước khung: cấp 1 (khuôn viên) và cấp 3 (phòng) dùng trục thế giới; cấp 2 (mặt bằng) dùng khung cục bộ công trình, mũi tên = hướng người chơi − góc xoay công trình.

## 3. Điểm nối vào game (đã áp 2026-11-25 23:05)

`node scripts/interior-map-hooks.mjs --check` → «đủ móc». Vị trí:

| Móc | File | Nội dung |
|---|---|---|
| U1 | `src/game/map-ui.js` | `import { interiorMap }` |
| U2 | `src/game/map-ui.js` `drawMap` | đang ở chỗ bản đồ mới vẽ được → `interiorMap().drawMini` rồi return |
| U3 | `src/game/map-ui.js` `openMapScreen(root, ctx, cityOnly = false)` | ở trong khuôn viên / phòng → `interiorMap().open`; `cityOnly` để breadcrumb «Thành phố» không bị bắt ngược lại |
| M1 | `src/game/main.js` | `import { interiorMap }` |
| M2 | `src/game/main.js` `meWorld()` | thêm `y3: player.phys?.y3 ?? null` (cao độ chân — tên trường bắt buộc `y3`) |
| M3 | `src/game/main.js` minimap | không tô đen khi `interiorMap().covers(me)` |

Bản gốc của hai file lưu ở `output/flora-char-2026-11-25/maps/backup/`. Server kiểm không ghi đĩa: `scripts/interior-map-vite.config.mjs`; loader Node cho test: `scripts/interior-map-node-loader.mjs` (URL `?orig=` = bản có gỡ ngược móc).

## 4. Nghiệm thu (ảnh thật, GPU thật)

`node scripts/interior-map-shots.mjs http://127.0.0.1:5305/game.html <thư mục>`

| Cảnh | Kết quả |
|---|---|
| Khuôn viên Chu Tước Phủ (biệt phủ cung đình) — desktop + điện thoại | bản đồ khuôn viên: nhà, ao, lối, cổng, cây, mũi tên, danh sách công trình kèm số tầng, chú giải, thước 20 m; breadcrumb «Thành phố» |
| Tầng 2 Chính Đường (mở bằng API với người chơi đứng trên tầng) — desktop + điện thoại | mặt bằng: thang lên (nhãn «LÊN»), cổng dịch chuyển, nội thất, cửa ra; tab Tầng trệt / 2 / 3 / 4; «Bạn đang ở đây: Chính Đường · Tầng 2» |
| Hải Vân Uyển số 1 (biệt thự) — desktop | bản đồ khuôn viên biệt thự |
| Quân Thiên Phủ (tiên phủ) — desktop | khuôn viên; bấm tab → mặt bằng «Thiên Tượng Lâu · Tầng 1» (chúng tám cạnh, «Đang xem trước», nút «Về tầng của tôi») |
| Phòng lưới Bạch Hổ Phong Thủy Đường — desktop + điện thoại | bản đồ phòng: tên từng điểm, «Lối ra», danh sách 15 phòng lân cận |

8/8 cảnh mở đúng tiêu đề, đóng bằng Esc, 0 lỗi trang. Test: 94 (mô hình + vẽ + i18n + css) và 35 (điểm nối).

## 5. Lỗi đã gặp khi nối

- Script `--apply` kiểm cả móc của file kia trên file này → «không thấy dòng gốc» và từ chối ghi cả hai file. Sửa: mỗi file chỉ nhận móc của chính nó.
- Cột phím tắt (chỉ máy tính) đọc `sc.floors.length` — bản đồ khuôn viên không có danh sách tầng → văng ngoại lệ, Esc không được gắn. Sửa: kiểm `floors?.length`.
- Nhãn đè lên biểu tượng («LÊN», «Cổng dịch chuyển») và bị cắt ở mép («Cổng chính») khi phóng to. Sửa: độ dời nhãn phồng theo tỉ lệ + kẹp vào trong canvas.
- Thiếu 11 bản dịch tên riêng (đình, lầu, các, cung, tháp, lăng) — đã thêm en / zh.
- Test «bản gốc» giả định cây chính chưa nối móc — loader giờ gỡ ngược móc cho URL `?orig=`.

## 6. Chưa đạt / chưa làm

- Chưa đi thang thật trong trình duyệt không đầu: ảnh «tầng 2» mở bằng API với người chơi giả; đường đi `y3` thật (đi lên cầu thang rồi bấm M) mới kiểm thủ công được.
- Bản đồ nhỏ trong nhà chỉ chuyển sang bản đồ phòng khi hệ phòng đã dựng xong.
- Chưa có nút mở bản đồ cho điện thoại ngoài lối vào sẵn có của game (phím M / nút Địa điểm).
- `test-game-maps` và `test-game-interior-map-hooks` chưa nằm trong `npm run test:game` (ghi ở §3 `WORK_RULES.md`, chờ integrator).
- Chưa deploy.
