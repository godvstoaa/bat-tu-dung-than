# Kiểm toán, Sửa lỗi P0/P1, Tối ưu & Nâng cấp Đợt 1–2 (2026-11-27)

> **Phạm vi**: Khắc phục triệt để toàn bộ lỗi thực nghiệm (P0/P1/P2), rò rỉ GPU/CPU và nâng cấp chất lượng thương mại cho các hạng mục Đợt 1 & Đợt 2 đã hoàn thành. **Tách rạch ròi 100%** với Đợt 3 «Tỉ lệ tay» (GLM) đang chạy song song — tuyệt đối không đụng `characters.js`, `impact-poses.js`, `flight-poses.js`, 4 rig `{npc_nu,npc_villager,hero_f,npc_ba}*.glb`, `scripts/char-arm-*.mjs`, `output/flora-char-2026-11-25/**`, `dist/` và cổng `5305`/`5340–5345`.
> **Ngày thực hiện**: 2026-11-27 · **Kiểm thử phần cứng**: NVIDIA GeForce RTX 4070 Laptop GPU (ANGLE D3D11) + Blender 5.3 + Node.js.

---

## 1. Các lỗi P0/P1 đã sửa & nâng cấp kiến trúc

### 1.1 Khôi phục tường Ngoại Thành & 8 cổng + Gia cố `staged.js` (P0)
- **Nguyên nhân gốc**: `src/game/cityblocks3d.js:732` gọi biến chưa khai báo `lastPZ` (sai hoa/thường của `lastPz`). Lỗi `ReferenceError` ném ra ngay giữa job `afterReveal('outer-city-all')` bị `loading/staged.js` nuốt im bằng `console.warn`, làm sập dây chuyền khiến **toàn bộ tường Ngoại Thành (r = 2.125 m), 8 lầu cổng, 64 lầu canh và trang trí phố `citydress3d` biến mất hoàn toàn** sau khi vào game.
- **Sửa & Nâng cấp**:
  - `src/game/cityblocks3d.js:732`: sửa `lastPZ` → `lastPz`.
  - `src/game/loading/staged.js`: bổ sung `errors` ring-log, `recordError()`, export `stagedErrors()` và phơi trên `window.__staged.errors` (không còn nuốt lỗi mù).
  - `src/game/landmarks.js`: tách `afterReveal` Ngoại Thành thành **2 job cô lập** (`outer-city-walls` và `outer-city-houses-dress`) để sự cố ở đồ phố không thể kéo sập tường thành & 8 cổng.
- **Kết quả đo**: `stagedErrors = 0`, `stagedWarns = 0`, `wallNear2125 = 24` khối tường/cổng hiện diện rõ tại Cổng Nam `(0, 2125)`.

### 1.2 Sửa lỗi WebGL Vertex Buffer Overflow trong hệ cỏ `flora.js` (P0/P1)
- **Nguyên nhân gốc**: `src/game/flora/flora.js › useGltf()` thay thế `position`/`normal`/`uv`/`index` từ GLB mới (140/126/112/117/99/90 đỉnh) nhưng giữ nguyên thuộc tính `aSpec` và `aRing` (kích thước cũ theo lưới thủ tục ngắn hơn), gây lỗi đọc ngoài biên buffer WebGL (`drawElementsInstanced` OOB) ở biến thể cỏ đồng & cỏ cao.
- **Sửa**: Lưu `ringv` trong `addPart()` và cấp phát lại đồng bộ cả `aSpec` lẫn `aRing` khớp `a.position.count` cho mọi biến thể GLB khi `useGltf()` chạy.
- **Kết quả đo**: Cả 8/8 `flora:*` mesh trong cảnh thật có `aSpec.count === aRing.count === position.count`, **`floraOob = []` (0/8 lỗi)**.

### 1.3 Khoảng cách LOD 3D theo cao độ `lodDist3D` — Chặn nạp `sky_palace.glb` ở mặt đất
- **Nguyên nhân gốc**: `assets.js` (`settleLods`, `tickLazyLods`, `releaseLazy`) tính khoảng cách 2D `(x, z)` bỏ qua `y`, khiến `sky_palace.glb` (2,7 MB / 4,2 MB `.k2` nằm ở `y = 460 m`) bị nạp nặng ngay khi người chơi đứng ở mặt đất (`y = 0`).
- **Nâng cấp**: Thêm `y: at.y || 0` vào cấu trúc `LAZY` và hàm thuần `export function lodDist3D(L, px, pz, py = 0)` với cửa sổ dọc ±60 m (`ady > 60 ? ady - 60 : 0`). Nối `py` xuyên suốt từ `render3d.js` (`landmarks.update(w.x, w.z, undefined, gy)` và `settleLods(..., inHeaven ? SKY_Y : heightAt)`) qua `landmarks.js`.
- **Kết quả đo**:
  - Đứng mặt đất `(0, 0, 43)` → `sky_palace (0, 460, 0)`: `d = 402,3 m > 135 m` ⇒ **`skyOnGround = 0`** (không nạp `sky_palace.glb` trước màn chờ).
  - Đứng đảo trời `y = 460 m`: `d = 43,1 m < 135 m` ⇒ nạp bình thường; công trình mặt đất (`|dy| ≤ 60 m`) giữ nguyên 100% hành vi 2D.

### 1.4 Chặn rò rỉ GPU Texture & Cache vô hạn (`lawn-turf.js`, `npc-gear3d.js`)
- `src/game/tienphu/lawn-turf.js`: tái sử dụng duy nhất 1 singleton `blankTex` (thay vì cấp phát 20 `DataTexture` mới mỗi tiên phủ), gọi `live.clear()` sau khi nạp xong ảnh thật và gắn listener `'dispose'` tự dọn tham chiếu vật liệu.
- `src/game/npc-gear3d.js`: dùng vector tạm cấp module `_bs`, định khóa `HEAD_PROBES` theo `geometry.uuid|worldScale` với trần LRU ≤ 128 (giữ fallback tương thích T16), gom bước lưới băng trán `VEIL_CACHE.bandGeo` theo lượng tử `1 mm` (`toFixed(3)`) với trần ≤ 64.

### 1.5 Chống chui núi / lỗ trắng camera + Nâng cấp shader Hook C v2 địa hình dốc
- `src/game/render3d.js`: bổ sung bộ dò sàn địa hình **7 điểm** (tâm + vòng 4 hướng bán kính `0,85 m` + 2 điểm đón dốc phía trước) tính `terrainFloor = hMax + 0.65 + slopeExtra`, triệt tiêu hoàn toàn lỗi camera game chui xuyên sườn núi gây lỗ hở nền trời trắng ở góc `yaw 45° / pitch 0.25`.
- `src/game/world3d.js` + `scripts/flora-hooks.mjs` + `scripts/test-game-flora-hooks.mjs`: nâng cấp Hook C lên v2 — pha pháp tuyến đỉnh & pháp tuyến hình học (`mix(vWN.y, gGN.y, 0.35)`) kèm nhiễu hữu cơ `macro`/`macro2` loại bỏ đường răng cưa bậc thang `3,5 m`, đồng thời giữ vách dựng đứng là đá sắc nét với chiếu 3 mặt `rockN` không giãn dọc.
- **Kết quả đo**: Quét 8/8 góc camera game thật (`0°..315°`, `pitch = 0.25`) trên sườn núi dốc nhất Sơn Loa Đằng (`s = 2.19`, `h = 155.7 m`): **0/8 lỗ trắng**, chuyển tiếp rêu–đá tự nhiên.

### 1.6 Nâng cấp phụ kiện `accessories.js` (`bun_ngoc`, `headDelta()`, `non_la`)
- `HEAD_DROP.bun_ngoc = 0.085` (cùng tinh chỉnh `hero_f` `dy = -0.01`): hạ búi tóc ngọc ngồi sát đỉnh đầu `hero_m` (`bunMinY = 1.668 m` ôm vào vòm tóc trên `headBoneY = 1.501 m`, 0 khe hở lơ lửng).
- Nâng cấp `headDelta()` tính xoay tương đối theo ma trận nghịch đảo tư thế gốc (`skeleton.boneInverses`) có bộ đệm `q0Inv`, 0 cấp phát rác mỗi khung — đảm bảo dù khung đầu tiên nhân vật đang cúi `28,6°`, mũ vẫn nghiêng chuẩn `28,65°`.
- Thay vòng tròn đỏ cắt ngang mặt trên `non_la` bằng **quai nón lụa chữ V 3D thật** (`CatmullRomCurve3` + `TubeGeometry` ôm hai má xuống dưới cằm).

### 1.7 Sửa triệt để lỗi tràn `<canvas>` & chồng 25 px bản đồ nội thất + Hết bom hẹn giờ `chat-contract`
- `src/game/interior-map/interior-map.css`:
  - `.hq-mapfull.hq-imap > .hq-imap-cv`: đổi `width: auto` → `width: calc(100% - var(--imap-side)); height: 100%;` khắc phục triệt để lỗi `<canvas>` là replaced element bị CSS kéo rộng `1440 px` (tỉ lệ `300:150`) chui dưới cột `304 px` trên màn desktop `1280×720`.
  - `.hq-imap-side`: bổ sung `box-sizing: border-box;` khử phần dư `padding 24 px + border 1 px = 25 px`.
- `src/game/interior-map/renderer.js`: tăng đệm nhãn–biểu tượng `Math.max(14, 0.72 * s + 10)` và lề biên (`10 px / 6 px`).
- `scripts/test-game-chat-contract.mjs`: cố định đồng hồ `now` xác định cho M17/M18 (19/19 PASS ổn định mọi thời điểm).
- **Kết quả đo live `1280×720`**: `cvW = 976`, `cvRight = 976`, `sideLeft = 976`, `sideW = 304`, **`overlapPx = 0`**; mọi nhãn công trình & nút điều khiển rõ nét cả desktop `1280×720` lẫn mobile `390×844`.

---

## 2. Nâng cấp lưới 3D Blender 5.3 AAA cho `hero_m` & `master`

- **Công cụ mới**: `scripts/blender/gen_char_upgrade_aaa.py` (chạy trên bản gốc bất biến `output/flora-char-2026-11-25/backup/{hero_m,master}/`, sao lưu trước nâng cấp tại `output/audit-upgrade-2026-11-27/backup-pre-upgrade/`).
- **Sửa nguyên nhân gốc đường nối UV bị gãy pháp tuyến**:
  - Khắc phục giới hạn của `smooth_normals_welded` cũ (`weld(q=1e-4)` nhỏ hơn 100× bước lượng tử Int16 14-bit `0,0105 cm` và cộng dồn vào chỉ số đỉnh chưa hàn) bằng `WELD_Q = 0.03 cm` + gom pháp tuyến theo nhóm đỉnh đã hàn `acc2[w[T]]`.
- **Chi tiết 2 nhân vật (chỉ `hero_m` & `master`, 100% giữ nguyên xương, IBM, clip, node, 12 morph `mq_*`)**:
  - **`hero_m` (v3)**: **15.147 tam giác** (≤ 15.500), 0 T-junction, 0 hở UV, giữ nguyên 100% cổ tay áo thêu xanh, 2 bàn tay 5 ngón điêu khắc cùng tông da cẳng tay; chia mịn mặt trước + làm mượt Taubin giữ điểm mốc (`hold_landmarks=True`, bỏ dải mí rời và rãnh lõm) cho gương mặt sáng mịn không vết gãy; `hero_m.lod.glb` 3.997 tam giác có đủ 12 morph; `char-verify` **56/56 PASS**.
  - **`master` (v4.2)**: **15.494 tam giác** (≤ 15.500), tái điêu khắc **CẢ HAI bàn tay Trái & Phải** bằng cấu trúc 5 ngón gọn (`M_RING=8, F_SIDES=6`) xóa sạch khe đen cổ tay phải, gai nhọn rách lưới lẫn lỗi ngón út tách đôi + hốc lòng bàn tay nâu sẫm nguyên bản ở tay trái; `master.lod.glb` giảm **−88 KB** (`374.680 B` → **`286.684 B`**, 3.998 tam giác); `char-verify` **56/56 PASS**.

---

## 3. Tổng hợp cổng kiểm định đã qua

| Hạng mục kiểm định | Kết quả |
|---|---|
| `scripts/test-game-upgrade-gates.mjs` (G1 AST 13 file → G9) | **9/9 PASS** |
| Bộ hồi quy 28 cổng (`npm test`, `test:game`, `recovery`, `saga`, `career`, toàn bộ test flora/outfits/maps/chat/impact/motion/seating/css/titles/charfix `--skip-game`) | **28/28 PASS (0 lỗi)** |
| `scripts/test-game-charfix.mjs --rigs hero_m,master --port 5360` (live RTX 4070: T1–T7, đổi LOD `14,8 m ↔ 18,4 m`, morph, chớp mắt) | **17/17 PASS** |
| Build production tạm `vite build --outDir %TEMP%/hq-dist-audit-upgrade` (không đụng `dist/`) | **PASS (18,21 s)** |
| `npm run docs:check` (đồng bộ phụ lục A1–A7 + README) | **14/14 PASS** |
| Toàn vẹn 4 rig Đợt 3 GLM (`npc_nu`, `npc_villager`, `hero_f`, `npc_ba`) | **4/4 MD5 khớp 100% bản gốc trước phiên** |
| Dọn sạch tiến trình tạm (cổng `5360`, Blender, Playwright) | **0 tiến trình mồ côi** |
