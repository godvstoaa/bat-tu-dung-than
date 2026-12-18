# CỎ GIỐNG THẬT TOÀN GAME + RÀ ĐỒ HOẠ NHÂN VẬT BẰNG BLENDER — thiết kế & nhật ký nghiệm thu

Ngày 2026-11-25 · phiên «Cỏ giống thật + nhân vật Blender» (ZCode) · dòng §1 `WORK_RULES.md`.
Lời yêu cầu gốc và chẩn đoán: `FEEDBACK_LOG.md` mục 2026-11-25. Ảnh bằng chứng: `output/flora-char-2026-11-25/`.

## 1. Phạm vi

| # | Việc | Nơi làm | Trạng thái |
|---|---|---|---|
| 1 | Nền đất lớp cỏ (thế giới mở + 16 biệt phủ + 240 biệt thự dùng chung một lớp texture) | `ground-tex.js`, tile Blender | đang làm |
| 2 | Cỏ 3D quanh người chơi (thế giới mở) | `src/game/flora/*`, asset Blender, móc 2 dòng ở `world3d.js` (file đang bị giữ) | đang làm |
| 3 | Cỏ 3D trên thảm cỏ biệt phủ / biệt thự / tiên phủ | bộ mẫu vùng trong `src/game/flora/*` | đang làm |
| 4 | Thảm cỏ 9 tiên phủ (hiện là màu phẳng) | `tienphu/estate3d.js`, `tienphu/mats.js` | chờ |
| 5 | Cây thân thảo / dương xù / hoa / sỏi lớp phủ (GLB `lib_lib_shrub_under`, `lib_lib_flower_meadow`) | script Blender + GLB | chờ |
| 6 | Rà đồ hoạ nhân vật (8 rig, 24 phụ kiện) bằng Blender | render nền → sửa | đang chụp nền |

## 2. Chẩn đoán (ảnh nền `output/flora-char-2026-11-25/before/game/`, 13 điểm × 3 góc)

- **Nền**: lớp cỏ là ~18.500 nét vẽ cong trên canvas (`ground-tex.js › grassLayer`) — nhìn như nỉ vẽ, lặp rõ, không có khối. Cùng lớp này hiện ở thế giới mở, biệt phủ, biệt thự.
- **Cỏ 3D**: `fx-foliage.js › createGrassFX` — 16–18 nghìn khóm, mỗi khóm 4 lá 3 tam giác không texture. Trên ảnh: những «đinh» mảnh xám đứng rải rác, không thành bụi, gần như không thấy trong góc camera game.
- **Màu gãy khúc**: cỏ gần ≈ sRGB (65, 90, 45), cỏ xa (một màu phẳng trong shader, sau ~1,6 × bán kính cỏ) ≈ (133, 166, 108) — sáng gấp đôi.
- **Phủ sót**: biệt phủ, biệt thự, tiên phủ không có cỏ 3D; tiên phủ thảm cỏ là màu phẳng; máy bậc low không có cỏ.
- Cỏ 3D chỉ tồn tại ngoài thành (trong thành là đá lát — chủ ý của thiết kế).

## 3. Hướng kỹ thuật (theo khảo sát có nguồn: Ghost of Tsushima GDC 2021, GPU Gems ch.7, AMD GPUOpen)

Lai: gần = bụi lá thật dựng trong Blender; xa dần = thẻ alpha nướng từ chính bụi ấy; xa nữa = nền đất mang màu cỏ.
Ba nguyên tắc bắt buộc: chân lá màu khớp nền; cỏ tắt dần theo khoảng cách bằng cách co về 0 (không bật tắt đột ngột); không ghi `instanceMatrix` mỗi khung (mọi tính toán ở vertex shader trên trường mật độ nướng sẵn như hệ cũ).

## 4. Hợp đồng asset Blender (met, gốc tâm đáy, không scale node)

### 4.1 `public/models/flora-grass.glb` — bụi lá thật
| node | loài | cao | số lá | tam giác/khóm | rộng lá |
|---|---|---|---|---|---|
| `flora_lawn_0..2` | cỏ sân cắt | 6–11 cm | 16–20 | 80–100 | 3,5–5 mm |
| `flora_meadow_0..2` | cỏ đồng cụm | 26–46 cm | 10–13 | 70–91 | 6–9 mm |
| `flora_tall_0..2` | cỏ cao / lác chỗ ẩm | 70–105 cm | 8–10 | 56–70 | 8–12 mm |

Thuộc tính đỉnh: `POSITION`, `NORMAL` (nghiêng về hướng lên để khóm được chiếu như một khối mềm), `TEXCOORD_0` (v = 0 ở gốc → 1 ở ngọn), `COLOR_0` = (R độ khô, G pha gió, B biến thiên màu, A tỉ lệ cao làm trọng số uốn). Vật liệu `flora_blade` một mặt, hai phía, atlas albedo 1024×512.

### 4.2 `public/models/flora-cards.glb` — thẻ cho khoảng 7–22 m
Node `flora_card_lawn`, `flora_card_meadow`, `flora_card_tall`: 3 thẻ đứng nghiêng 18° + 2 thẻ nằm; 10 tam giác/khóm. Atlas 1024²: nửa trên = hình chiếu đứng, nửa dưới = hình chiếu ngửa (9 ô = 3 loài × 3 biến thể). `COLOR_0` = (R đứng/ngửa, G tỉ lệ cao, B 0, A 1). Vật liệu `flora_card` alpha MASK 0,45.

### 4.3 `public/models/flora-flowers.glb` — hoa dại
Node `flora_card_flower`: 2 thẻ đứng chéo + 1 thẻ nằm; 3 loài (cúc trắng, cúc vàng, cúc tím hồng) × 3 biến thể.

### 4.4 Tile cỏ nhìn từ trên (`output/flora-char-2026-11-25/turf/`)
`Cỏ` 3,2 × 3,2 m dựng thật trong Blender (10–15 nghìn lá, phân cụm theo nhiễu 0,4–1,2 m, 4 % cỏ lá rộng, 8 % lá khô), renders: albedo (sRGB, có AO vi mô), height 16 bit, AO, bản lit để soi. Kích thước gốc 2048², máy game dùng 512² (low 256²). Albedo trung bình mục tiêu ≈ sRGB (92, 120, 58).

## 5. Hợp đồng engine — `src/game/flora/`

`createFlora(scene, { quality, sample, version })` **cùng chữ ký và cùng giá trị trả** với `createGrassFX` (`fx-foliage.js:306`):
`{ mesh, flowers, get empty(), update(px, py, pz, t, vx, vz), setDensity(k), dispose(), stats() }`.
`render3d.js` đang bọc `update` và tắt `mesh`/`flowers` khi cắt cảnh — giữ nguyên hành vi đó.

- **Trường mật độ**: nướng tăng dần từ `sample(x, z) → [cao độ, mật độ, độ khô]` (3–5 ms mỗi khung) — y hệt hệ cũ.
- **Vòng cỏ** (khoảng cách tính từ camera, mượt bằng cách co về 0):

| bậc | bụi lá thật (lawn / meadow) | thẻ | hoa |
|---|---|---|---|
| high | bán kính 6 m ~9 khóm/m² · 9 m ~3,5 khóm/m² · ≈ 165k tam giác | 22 m, 3,2 khóm/m², ≈ 45k tam giác | 22 m, theo mùa |
| mid | 5 m ~6 · 7 m ~2,5 · ≈ 73k tam giác | 17 m, 2,4 · ≈ 20k | 17 m |
| low | không (như cũ) | 12 m, 2,0 · ≈ 8k | 12 m |

Hệ cũ: 192k (mid) / 216k (high) tam giác, bậc low bằng 0.
- **Vẽ**: tối đa 8 lệnh vẽ (lawn ×3 biến thể, meadow ×3, thẻ 1, hoa 1) so với 2 cũ; mọi lá không hợp lệ co về 0 trong shader.
- **Gió**: dùng chung `WIND` của `fx-foliage.js` (một đồng hồ, một hướng với cây và nước); thêm sóng chạy theo hướng gió; rạp quanh chân người chơi và theo vận tốc chạy (giữ công thức cũ).
- **Mùa**: `uSeason` như cũ, nhân vào albedo.
- **Vùng**: ngoài `sample` của thế giới mở, bộ mẫu vùng tự nhận thêm thảm cỏ biệt phủ / biệt thự (trong lô, không trên lối / nước / nền nhà) và tiên phủ.
- **Gỡ**: `dispose()` nhả hết hình học, vật liệu, texture do hệ tạo (GLB dùng chung qua `assets.js` không nhả).

## 6. Điểm móc vào file đang bị giữ (`src/game/world3d.js`)

Nằm sẵn trong `scripts/flora-hooks.mjs`; server kiểm riêng phục bản đã móc trong bộ nhớ (`scripts/flora-vite.config.mjs`, cổng 5306) nên không phải ghi file của người khác.

| móc | dòng | nội dung | bắt buộc |
|---|---|---|---|
| A1 | sau dòng 20 | `import { createFlora } from './flora/flora.js';` | có |
| A2 | dòng 704 | `createGrassFX(` → `createFlora(` | có |
| B | dòng 667 | cỏ xa: màu khớp cỏ gần, nhân biến thiên mảng `macro2` thay một màu phẳng | tuỳ chọn |

## 7. Tiên phủ

Thảm cỏ `estate3d.js:319–327` thay vật liệu một màu bằng tile cỏ (2 tỉ lệ + nhiễu macro, nhuộm màu nền chữ ký từng phủ, theo mùa). Bụi cỏ 3D theo chương trình vườn từng nguyên mẫu (sân cỏ chính thức, rêu, sỏi cào — không trồng bụi trên sỏi cào).

## 8. Hiệu năng & bộ nhớ

Đo trước / sau cùng chỗ bằng `scripts/shot-flora.mjs` (`frameStats`: calls, tris, geo, tex, progs + p95). Ràng buộc: không tăng tổng tam giác của hệ cỏ; atlas ≤ 1024²; không bóng đổ từ cỏ; mọi thứ dựng theo vùng có đường dỡ.

## 9. Kiểm thử

- `scripts/test-game-flora.mjs` — ngân sách vòng, trường mật độ tất định, bộ mẫu vùng, ánh xạ ô atlas, móc.
- `scripts/test-game-flora-turf.mjs` — giải mã tile, fallback, đường Worker.
- Ảnh trước / sau 13 điểm × 3 góc; điểm nhìn theo `references/quality-gates.md` (hero ≥ 4, nền ≥ 3,5).

## 10. Nhật ký

- 25/11 01:10 — khảo sát xong (bản đồ cỏ 9 nhóm, tồn kho 8 rig); ảnh nền 13 điểm; nghiên cứu kỹ thuật; đăng ký §1.

## 11. Sửa engine khi nối vào cây chính (25/11 15:20–23:40, phiên chính tự làm sau khi agent nền hết hạn suất)

Ảnh sau sửa: `output/flora-char-2026-11-25/after/game/` (high, 12 điểm × 3 góc, 0 lỗi trang), `after/game-mid/`, `after/game-low/`; đối chiếu trước / sau `engine/cmp-*.jpg`.

### 11.1 Nguyên nhân gốc «không thấy lá 3D nào» (đo bằng `scripts/flora-diag2.mjs`)

| # | Hiện tượng | Nguyên nhân | Sửa |
|---|---|---|---|
| 1 | 8 lệnh vẽ, 167k tam giác được gửi, không một lá nào trên màn hình | `flora.js` gán `uFieldOrigin = (b.cx, b.oz)` — lấy **tâm x** thay vì **góc x** → trường mật độ dịch đúng nửa bề ngang (35 m); mọi khe lá quanh người chơi tra vào vùng trống và bị loại. Engine chưa từng vẽ đúng lá. | gửi `(b.ox, b.oz)` |
| 2 | Sau mỗi lần dịch chuyển 4–18 s không có cỏ | trường 128² = 16 384 mẫu × 14,5 µs = 238 ms CPU, ngân sách 3–5 ms/khung, nướng theo hàng từ mép | nướng **từ tâm ra ngoài** trên **lưới khoá toạ độ thế giới** (`createFieldBaker({ chunk: 8 })`): đi lại chỉ nướng dải khối mới (một dải ≈ 2 048 mẫu), nhảy xa thì nướng tất cả nhưng lá quanh chân có sau ~2 khung; texture dùng chung `baker.buf` (không chép); `radius`, `covWithin`, `mustMove` |
| 3 | Lá tỉ lệ thật (bụi 6,5–10,5 cm, ~3 % diện tích) không đọc được ở camera chơi 9 m | thiết kế asset đúng tỉ lệ — mắt không thấy lá rộng 1 px | lá phóng theo khoảng cách **tới camera** (rộng × k ≤ 2,0, cao × √k); thẻ cỏ đảm nhận 3–16 m |
| 4 | Vùng 4–20 m trống | thẻ đúng tỉ lệ thật 26 × 12 cm, 1,15 cái/m² | thẻ dày 3/m² trong vòng 14 m, phóng theo căn bậc hai (≤ 2,4 với cỏ sân; cỏ đồng / cỏ cao gần như giữ cỡ); bớt cỏ cao (12 % khe), nghiêng ngả, cỡ 0,65–1,35, 10 % khe vàng khô |
| 5 | Bụi đọc như «cỏ dại tối» trên nền | pháp tuyến lá dựng → tối hơn nền | pháp tuyến nghiêng 60 % về phía trên; ngọn sáng hơn (`tipLift`), gốc sẫm hơn |
| 6 | `smoothstep` cận đảo (GLSL: kết quả không xác định) ở mép vòng, rạp quanh chân | viết tắt | đổi sang `1 − smoothstep(lo, hi, x)` |
| 7 | Tiên phủ không có cỏ 3D | bộ mẫu vùng trả cao độ `SKY_Y + 0,09 = 460,09` — nhưng tiên phủ được **vẽ** ở hệ cục bộ (nhóm `heaven` y = 0, mặt thảm 0,04 m — raycast) → lá lơ lửng 460 m trên thảm | trả 0,04 (đảo giữa hồ −0,02) |
| 8 | Shader không biên dịch, cỏ biến mất im lặng | hằng JS chèn vào GLSL là số nguyên (`2`, `4`) — GLSL ES không đổi int → float | `gnum()` cho mọi hằng; test hồi quy số thực + câu lệnh cụt |

### 11.2 Thông số mới (`src/game/flora/flora-core.js`, `flora-shaders.js`)

| Bậc | Lá sân | Cỏ đồng + cỏ cao | Thẻ | Hoa | Tam giác (trần) |
|---|---|---|---|---|---|
| high | r 4,5 m · 2 097 khe | r 9 m · 405 khe | r 14 m · 1 847 | 120 | 262 910 (280 000) |
| mid | r 4 m · 903 khe | r 9 m · 330 khe | r 12 m · 1 538 | 60 | 133 760 (150 000) |
| low | — | — | r 10 m · 691 | 30 | 7 090 (8 000) |

Hệ cũ: 192k (mid) / 216k (high). Tâm miền C = người chơi + 0,32 × vector tới camera (`CAM_MID`). Trường: high 128² / 56 m, mid 96² / 48 m, low 64² / 40 m.

### 11.3 Vật lớp phủ cũ hiện đen kịt

Bụi dại ven đường (`lib_lib_shrub_under`, thẻ `shrub_card`) lấy ô «dải lá dương xỉ xanh thẫm» của atlas rồi **nhân thêm màu đỉnh 0,17–0,38** → albedo 0,5–2 % → các vệt đen hình giọt nước trên nền cỏ mới. Sửa tạm trong `world3d.js › createGroundCover`: mỗi phần dùng một bản sao vật liệu riêng và bù hệ số màu để lá về màu atlas × 1,3. **26/11: asset mới thay thế → đã bỏ hệ số bù** (vật liệu riêng từng phần + gắn gió vẫn giữ).

### 11.4 Asset làm lại bằng Blender (26/11, agent «grass2» — báo cáo `output/flora-char-2026-11-25/grass2/REPORT.md`, md5 trước/sau `grass2/swapped.md`, bản gốc `grass2/backup/`)

| Asset | Trước → sau | Ghi chú |
|---|---|---|
| `public/models/flora-cards.glb` (atlas thẻ cỏ) | 59 064 → 157 912 B | 18 ô nướng từ bụi dựng trong Blender: lá cong tỏa, lá gãy, bông đuôi chó / bông lông, rơm gốc; hình học thẻ + extras giữ nguyên; độ phủ ô đứng 2,7–7,2 % → 10–19 % |
| `lib_lib_shrub_under*.glb` (dương xỉ, cỏ dại, trúc non) | 18 820 → 65 288 B (`.lod` 56 244 · `.k2` 170 536) | dựng thật, atlas nướng 512² (`.hd` 1024²); 132 → 635 tam giác (`.lod` 316) |
| `lib_lib_flower_meadow*.glb` | 15 808 → 30 468 B (`.k2` 88 756) | cụm 3 loại hoa; 108 → 250 tam giác; ba vật liệu `lfm_*` gộp thành `lfm_bloom` |
| `lib_lib_rock_pebble*.glb` | 4 300 → 42 992 B (`.vc2` 3 452) | 11 hòn sỏi + texture đá 256²; 120 → 255 tam giác |
| `flora-turf-alb-1k.webp` + `flora-turf-h-1k.png` (mới) | 338 768 + 811 360 B | tile cỏ 1024², **chỉ thảm tiên phủ** (`tienphu/lawn-turf.js`, bậc high / mid); bậc low giữ 512² |

Tải thêm: máy bàn +194 KB, iPhone +101 KB, vào tiên phủ +814 KB. Tại đồng bằng: +15 580 tam giác (+0,67 %), −2 lệnh vẽ; p50 33,3 ms cả cũ lẫn mới. Test: `scripts/test-game-flora-turf1k.mjs` 22 (mới), `test-game-flora-turf.mjs` 57, `test-game-flora.mjs` 98. Ảnh: `grass2/before/` → `grass2/after/{all,tien,cover2,phone}/`; phiên chính tự soi `grass2/review-main/`.

**Lệch hợp đồng so với asset cũ (chấp nhận):** `lfm_peony` / `lfm_daisy` / `lfm_wild` → một vật liệu `lfm_bloom` (không consumer đọc tên); `lib_lib_shrub_under.vc.glb` nay là bản `.lod` còn texture; cụm hoa rộng hơn (Ø 0,43–0,52 m), cụm sỏi thấp hơn (0,124 m).

**Quyết định — KHÔNG bật tile 1024² cho thế giới mở / biệt phủ:** cả 4 lớp nền đất nằm trong một mảng texture 2D nên phải cùng cỡ → +~24 MB bộ nhớ video và gấp 4 lần thời gian dựng nền lúc vào game (đang là điều user phàn nàn); ở khoảng cách camera chơi 5–9 m tile 512² đã xấp xỉ 1 điểm ảnh màn hình / điểm ảnh texture.

### 11.5 Đốm li ti màu tối trên thảm cỏ — gốc và sửa (26/11 20:10)

Hiện tượng: các đốm 1–2 px màu sẫm rải khắp thảm (rõ nhất ở tiên phủ, cỡ cận). **Không phải do asset mới** — có trong ảnh 25/11 với atlas cũ.

- **Tìm gốc bằng A/B trong trang** (`scripts/flora-grass2-dots.mjs`, tiên-283, đếm «đốm tối cô lập»): tắt toàn hệ cỏ còn 24; tắt lá 3D thật → ảnh sạch; tắt thẻ / lớp phủ / hoa / bóng / mip / texture lá → không đổi. Kết luận: ngọn nhọn của **lá cỏ 3D** (`flora-grass.glb`, thuôn về 0 từ 58–66 % chiều dài) mảnh hơn 1 điểm ảnh, mà cảnh vẽ vào render target của `EffectComposer` **không có khử răng cưa nhiều mẫu** (SMAA là hậu kỳ, mặc định tắt, và không cứu được nét mảnh hơn 1 điểm ảnh).
- **Sửa:** `render3d.js` — bật MSAA 4× cho hai đích vẽ của composer, **chỉ bậc `high` trên máy tính** (`rt.samples = 4; rt.dispose()` ngay sau khi tạo composer). Không bật cho mid / low / máy cảm ứng vì tốn ~4× bộ nhớ khung đệm (game từng sập tab iPhone vì tràn bộ nhớ).
- **Đo cùng chỗ:** đốm tối cô lập camera chơi 5 979 → 3 038 (−49 %), camera thấp 6 395 → 2 434 (−62 %), cận 3 414 → 1 459 (−57 %); phần còn lại đến từ thẻ cỏ và lớp phủ. Lệnh vẽ / tam giác / chương trình shader không đổi; p50 16,7 ms ở 3 điểm (đo không đầu, bị khoá nhịp). Ảnh `grass2/dots/msaa/cmp-macro.jpg`.
- **Đã thử và bỏ:** làm ngọn lá cùn hơn trong `flora-grass.glb` (thuôn trong 16 % cuối) — chỉ giảm một phần, số đếm không ổn định, và ngọn mất tự nhiên khi lại gần → không cài (bản thử ở `grass2/dots/fix/`).

### 11.6 Chưa đạt / chưa làm (cập nhật 27/11 01:30)

- **Đốm li ti ở bậc mid / low** (không có MSAA — tốn bộ nhớ khung đệm, game từng sập tab iPhone): phần còn lại là ngọn lá 3D mảnh hơn 1 điểm ảnh và nét mảnh của thẻ. Bậc `high` trên máy tính đã giảm 49–62 % (§11.5).
- Nền 512° ở thế giới mở và biệt phủ bị mờ khi lại gần (< 1 m) — xem quyết định ở §11.4; thân hoa mảnh khi lại gần 1,4 m.
- Bậc low có thêm một vòng lá quanh chân (§11.7) nhưng ngoài 2 m vẫn chỉ có thẻ — máy yếu không đủ dày như mid.
- Núi vẫn **khía mặt** (lưới ô 3,5 m, vách nhảy 7–9 m): §11.8 chỉ đổi kết cấu và bịt khe; muốn vách mượt phải chia lưới theo độ dốc (chưa làm).
- Chưa đo chi phí khung hình trên máy thật (p50 / p95 trong trình duyệt không đầu bị khoá nhịp 30 fps, không nhạy với cỏ).
- (Đã xong 27/11 02:20) Dọn hệ cỏ cũ: `fx-foliage.js` bỏ 343 dòng (`createGrassFX`, `GRASS_Q`, `tuftGeometry`, `flowerAssets` — không còn ai gọi từ 25/11), `world3d.js` bỏ import; móc A1 (`scripts/flora-hooks.mjs`) theo import mới. Bản lưu `output/flora-char-2026-11-25/engine/backup/{fx-foliage,world3d}.before-cleanup-2026-11-27.js`. Test móc 17/17 · cỏ 104/104.

### 11.7 Đợt «cái gì chưa đạt làm cho xong» — tiên phủ và bậc low (26/11 23:00 – 27/11 01:00, phiên chính)

- **Đốm ở tiên phủ: gốc thật là LỆCH MÀU, không phải nét mảnh.** Thử «co khóm lá mảnh hơn ngưỡng điểm ảnh» (22 px ở mid, 14 px ở high): số đốm giảm 10–52 %, nhưng ảnh cỡ gốc cho thấy **bụi lá quanh chân biến mất hết** — khóm cỏ sân thật chỉ ~7 cm, ở 4 m mới ~13 px nên rơi dưới ngưỡng. Đã gỡ toàn bộ, không giữ code. Bài học (ghi `FEEDBACK_LOG.md` 27/11): chỉ số đếm chỉ tin sau khi soi ảnh cỡ gốc cùng một chỗ.
- **Lá + thẻ đổi sắc theo màu thảm phủ.** Thảm tiên phủ có màu trung bình riêng (`tienphu/mats.js`: mỗi phủ một chữ ký nền, phủ chọn mùa còn thành úa / tuyết) còn lá + thẻ nướng theo màu cỏ ngoài trời → cỏ dại xanh đậm lấm tấm trên thảm (4 953 «đốm tối cô lập» mỗi ảnh camera chơi ở Quân Thiên Phủ; `tien-286` chỉ 17 vì nền cùng tông). Cách nối:
  - `tienphu/lawn-turf.js` giữ bảng màu thảm theo phủ (`noteLawnColour`, `lawnColourOf`); `estate3d.js › buildTienJob` ghi một dòng sau khi chọn màu thảm (kể cả phủ chọn mùa).
  - `flora-zones.js › lawnColour(x, z)` hỏi đúng phủ tiên đang đứng; `flora.js › update` hỏi mỗi 0,5 s, chuyển mượt ~0,3 s bằng hai uniform `uLawn` (màu thảm) và `uLawnK` (0 ở thế giới mở → shader không đổi gì).
  - `flora-shaders.js › FRAG_LAWN`: đổi **sắc** từng điểm ảnh về màu thảm, **giữ độ sáng tương đối** (lá khô vẫn tối hơn lá non). Thẻ cỏ dại trộn 100 % và kéo độ sáng 60 % về mức thảm (chúng vốn sẫm hơn hẳn); lá thật trộn 50 % (`PATCH.lawnMixBlade`); hoa không đổi.
  - **Đã loại** cách «nhân từng kênh với màu thảm ÷ màu trung bình tile»: thảm sạch nhưng lá khô bị **hồng** (ảnh `grass2/dots/lawn-rehue-macro-before-after-v1.png`).
  - Kết quả (`scripts/flora-grass2-dots.mjs`, bậc mid, giờ 10): Quân Thiên Phủ 4 953 → **637** (−87 %), camera thấp 4 881 → 2 321, cận 2 279 → 1 576; thế giới mở (`mo-thap`) 3 652 → 3 652 (không đổi). Đã soi ảnh 3 phủ (283 · 286 · 290). Ảnh: `grass2/dots/lawn-rehue-low-before-after-v4.png`, `lawn-rehue-macro-before-after-v4.png`, `lawn-tint-estates-game-v5.jpg`. Test: `test-game-flora.mjs` 104, `test-game-flora-turf1k.mjs` 27.
- **Bậc low có lá thật quanh chân.** Trần tam giác của low 8k → 22k; thêm vòng lá bán kính 1,8 m (141 khóm ≈ 11 khóm/m²), thẻ + hoa giữ nguyên; không có cỏ đồng. Tổng 21 190 ≤ 22 000 (cận trên hợp đồng). Đã soi ảnh: `grass2/dots/low-tier-blades-lowcam-v1.png`.

### 11.8 Vách dốc hết kéo giãn; khe hở giữa hai mức lưới được bịt (27/11 00:30 – 01:30)

- **Vách núi bị kéo giãn** (cỏ lấy mẫu theo mặt phẳng nằm): trọng số lớp từng *đỉnh* (`terrain-mesh.js › groundAt`, «đá lộ ở dốc > ~36°») không cứu được vì lưới núi ô 3,5 m có vách nhảy 7–9 m — tam giác dựng / phẳng xen kẽ, pháp tuyến đỉnh được làm mượt còn 0,5–0,9 nên vạch vẫn dính cỏ. Sửa bằng **móc C** (`scripts/flora-hooks.mjs`, đã áp vào `world3d.js`): tính lại độ dốc theo **pháp tuyến hình học của từng tam giác** (đạo hàm màn hình `cross(dFdx(vWP), dFdy(vWP))`), cùng ngưỡng 37°→49° với `groundAt`; dốc đứng nhường trọng số cho lớp đá (đã lấy mẫu 3 phía). Viền chống nứt thẳng đứng cũng thành đá thay vì tường xanh giãn. Đã soi ảnh: `grass2/dots/slope-nui-game-before-after-v2.png`, `grass2/orbit/nui-v2-az45.jpg`; đồi sát thành không hồi quy (`grass2/dots/slope1/doi-gan-base-game.png`). Shader biên dịch sạch (vào game 0 lỗi); test móc 17/17.
- **Khe hở ở ranh hai chunk khác độ mịn** (72 ↔ 24 ↔ 8 ô; bậc high 96 ↔ 32 ↔ 8): cạnh của chunk THÔ là đường thẳng nối các đỉnh thưa, không bám vách; viền chống nứt thả cứng 10 m nên không phủ tới. Dữ liệu thật (`scripts/test-game-terrain-skirt.mjs`): ở cạnh ranh `x = 1792` (Sơn Loa Đằng) có 2 đỉnh của chunk mịn nhô trên cạnh thô hơn 10 m. Sửa: `terrain-mesh.js › skirtDepths` — chiều sâu viền từng đỉnh bằng độ lệch thật: (a) chunk bên thô hơn → đỉnh của mình cao hơn đường thẳng nối hai đỉnh thô kề nó; (b) chunk bên mịn hơn → đáy viền phải thấp hơn điểm thấp nhất của bề mặt mảnh trên hai đoạn kề (lấy mẫu 5 vị trí / đoạn). Địa hình bằng vẫn 10,5 m. Chi phí ≤ 1,5 ms mỗi chunk gần (đo: 13,6 ms / chunk 72 ô). Test 19/19, trong đó kiểm trên địa hình thật: sau sửa, đáy viền chunk mịn nằm dưới cạnh thô tại mọi đỉnh (sát nhất 0,5 m).
- **Sự cố «nhìn xuyên xuống mặt nước» ở núi:** ảnh quay quanh núi cho thấy «cổng vòm» nhìn xuyên ra nền xa. Đầu dò tia cho thấy nguyên nhân là **camera kiểm thử của phiên chính đứng trong lòng núi** (hàm cao độ tại vị trí camera cao hơn camera) — mặt sau của địa hình bị culled nên nhìn xuyên; không phải lỗ địa hình. Quét 16 góc nhìn bằng chính camera của game tại chỗ đó (`grass2/sweep/sheet-nui-gamecam.jpg`): không còn chỗ nhìn xuyên.
- **Đính chính 27/11 05:40 (phiên khác kiểm toán):** kết luận «không phải lỗ địa hình» ở trên chỉ đúng một phần. **Camera của game vẫn chui vào sườn núi** ở góc yaw 45° / pitch 0,25 (ảnh `grass2/sweep/sheet-nui-gamecam.jpg` ô thứ 2 — phiên chính lúc đó đọc nhầm là «nhìn dọc sống núi ra đồng bằng»): phiên «Kiểm toán & nâng cấp Đợt 1–2» đã vá bằng bộ dò sàn địa hình 7 điểm trong `render3d.js` (quét 8 góc trên sườn dốc nhất: 0/8 lỗ trắng) và nâng móc C lên v2 (pha trộn pháp tuyến đỉnh + hình học 0,35 và nhiễu `macro` để hết răng cưa bậc 3,5 m) — xem `docs/designs/KIEM-TOAN-VA-NANG-CAP-2026-11-27.md` §1.5. Cùng đợt, họ sửa lỗi hệ cỏ của phiên chính: `flora.js › useGltf` không cấp phát lại `aSpec` / `aRing` theo số đỉnh lưới mới (đọc ngoài biên bộ đệm WebGL) và `lawn-turf.js` cấp phát 20 texture rỗng mỗi tiên phủ (rò GPU).
- **Công cụ đo mới** (trong `output/flora-char-2026-11-25/engine/tools/`, không thuộc game): `entry-probe.mjs` (vào được game không + vị trí lỗi), `pick.mjs` (tia → object / pháp tuyến đỉnh / hàm cao độ), `gapscan.mjs` (so mặt hàm cao độ với lưới từ camera đứng ngoài), `orbit.mjs`, `viewsweep.mjs`, `frames.mjs` (ghép dãy khung có nhãn).
