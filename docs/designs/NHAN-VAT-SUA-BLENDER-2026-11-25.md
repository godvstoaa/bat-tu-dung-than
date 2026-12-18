# Sửa lưới nhân vật bằng Blender — pipeline tiên phong trên `hero_m` (2026-11-26)

Việc «Cỏ giống thật + nhân vật Blender» (WORK_RULES §1, ZCode). Trạng thái khi ghi tài liệu này: **bản ỨNG VIÊN đã xanh
mọi cổng đo, CHƯA đổi file thật trong `public/models/`** — chờ phiên chính xem ảnh (mục 7) rồi làm bước 3.5.

## 1. Nguyên tắc (không được phá)

- **Route = INJECT, không round-trip qua Blender.** Blender chỉ dựng LƯỚI và xuất `.charmesh` (đỉnh, pháp tuyến, uv, trọng số
  theo tên xương, 12 morph). `scripts/char-inject.mjs` chèn lưới đó vào **tài liệu GLB GỐC** (chỉ thay primitive), rồi
  `scripts/ktx2-pack.mjs` có sẵn sinh bản k2. Xương, tên/thứ tự khớp, IBM, node TRS, toàn bộ clip và vị trí bind không đi qua Blender.
- **Chứng minh bắt buộc**: `scripts/char-verify.mjs` so GLB gốc ↔ mới (sai số 1e-5): khớp, IBM, node, từng sampler của từng clip.
  Kết quả `hero_m`: **PASS 51/51** (lệch lớn nhất 0.00e+0; `.anim.glb` trùng md5).
- Chỉ đổi GLB thật khi: verify PASS + ảnh Blender đã NHÌN + ảnh trong game đã NHÌN + 0 lỗi console. Đổi xong phải chứng minh lại.

## 2. Kết quả `hero_m` (bản ứng viên cuối)

| Biến thể | Tam giác trước → sau | Byte trước → sau | Morph |
|---|---|---|---|
| `hero_m.glb` (bậc gần) | 14 102 → **15 389** | 296 568 → 366 856 (**+68,6 KB**, hạn +250) | 12 |
| `hero_m.lod.glb` (bậc xa, mang xương + 16 clip) | 4 000 → **3 997** | 382 052 → 415 012 (**+32,2 KB**, hạn +150) | 12 |
| `hero_m.hd.glb` (texture 2048) | 14 102 → 15 389 | 466 832 → 537 120 (+68,6 KB) | 12 |
| `hero_m.anim.glb` | — | 243 516 → 243 516 (md5 `f930f5d6…`) | — |
| `hero_m.k2.glb` | — | 1 378 100 → 1 437 196 (+57,7 KB) | 12 |
| `hero_m.hd.k2.glb` | — | 1 198 756 → 1 257 852 (+57,7 KB) | 12 |
| `hero_m.lod.k2.glb` | — | 678 560 → 687 532 (+8,8 KB) | 12 |

- Tay: 2 × 531 tam giác mới (4 ngón 3 đốt + ngón cái, ống 8 cạnh, ngón khép gần song song), dài 19,0 / 19,4 cm (trái / phải).
- Mặt: 292 tam giác gốc → 1 168 (lượt 1) + 300 (lượt 2 quanh mắt) + 120 dải mí; 107 cạnh «chữ T» đã khâu (11 đỉnh nhân bản).
- 12 morph đúng tên + thứ tự ở CẢ bậc gần lẫn bậc xa; biên độ lớn nhất 1,13 cm (`mq_jaw_wide`, 0,96 cm ở bậc xa).
- Trong engine (`scripts/char-shots.mjs`, cổng 5391 + header ứng viên): 62 ảnh, **0 lỗi console/page**; bản gốc (5305): 48 ảnh, 0 lỗi.
  Đổi bậc 14,6/17,5/14,8 m → GẦN 15 389 t, 18,4/17,5 m → XA 3 997 t, morph + ảnh hưởng 1,0 theo sang cả hai bậc; chớp mắt 0→1→0;
  12 morph đặt 1.0 chạy thật (biên độ đọc lại từ `geometry.morphAttributes`); ngồi ghế thật «Đôn đá»; đi 8,4 m, nhảy 0,66 m;
  mũ học giả + quạt gắn đúng; người chơi thật (facegen: `mq_jaw_wide` 1, `mq_nose_round` 0,51…) chạy trên lưới mới.

## 3. Các bước và lệnh

| Bước | Lệnh | Kết quả |
|---|---|---|
| 0. Đo xương (1 lần cho cả 8 rig) | `node scripts/char-bones.mjs --md <BONES.md> --json <bones.json>` | bảng tỉ lệ, rig nào lệch |
| 1. Dựng + chèn + chứng minh + sheet | `node scripts/char-build.mjs --rig hero_m --work <thư mục tạm>` | 6 bước con, dừng ngay khi hỏng (`BUILD_OK` / `BUILD_FAIL`) |
| 2. Tiles «trước» (1 lần / rig) | `blender -b --python scripts/blender/gen_char_look.py -- --models public/models --out <work>/before/tiles --rigs hero_m` | để ghép sheet so sánh |
| 3. Server xem trước | `CHAR_PREVIEW_DIR=<work>/candid node node_modules/vite/bin/vite.js --config scripts/char-preview-vite.config.mjs --host 127.0.0.1 --port 5309 --strictPort` | phục GLB ứng viên, KHÔNG ghi `public/` |
| 4. Ảnh trong game | `node scripts/char-shots.mjs --port 5309 --rig hero_m --out <…/ingame-candidate> --tag candidate --header candidate --mesh <work>/work/hero_m.charmesh` rồi `… --port 5305 --tag before` (không header) | 62 + 48 ảnh JPEG + `*_report.json` |
| 5. Ghép sheet | `node scripts/char-sheet.mjs --rig hero_m --out <…/after> --tiles-before <work>/before/tiles --tiles-after <work>/after/tiles --morph <work>/morphs/tiles --ing before=<…/ingame-before>,candidate=<…/ingame-candidate>` | mục 7 |
| 3.5. **Đổi file thật** | `node scripts/char-swap.mjs --rig <id> apply` (① chứng minh ứng viên ② backup gốc một lần → `…/backup/<id>/` ③ chép ④ chứng minh lại trên `public/models` ⑤ ghi md5 vào `charfix/<id>/swapped.txt`; tự quay lại nếu chứng minh sau khi chép FAIL) · `rollback` · `status` | ứng viên phải nằm ở `charfix/<id>/candidate/` (chép từ `<work>/candid`); **đã swap đủ 8 rig ngày 26-11** |

`char-build.mjs` gọi lần lượt: `gen_char_repair.py` → `char-inject.mjs` → `char-verify.mjs` → `gen_char_look.py` →
`gen_char_morphsheet.py` → `char-sheet.mjs`. `BLENDER=<đường dẫn blender.exe>` nếu không ở `C:/tools/blender/…`.

### Cổng và header (bẫy đã gặp)
- Đề bài giao cổng **5309**. Sáng 26-11 cổng này bị tiến trình của phiên khác giữ (`vite preview --outDir …/hq-dist-load1`,
  pid 54340) → **không kill**, server đo chạy ở **5391**. Luôn kiểm trước bằng `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:<cổng>/game.html`.
- Server chỉ trả bản ứng viên cho request kèm header `x-char-preview: candidate`; request thường (trình duyệt thường,
  bản gốc) vẫn lấy `public/models`. Mở ứng viên bằng trình duyệt thường: thêm `CHAR_PREVIEW_ALWAYS=1`.
- Server tắt watch + HMR: phiên chính đang sửa `src/` liên tục, trang đo không bị nạp lại giữa chừng.
- **Cổng đo hiện dùng: 5392** (5391 đã chết, 5309 do phiên khác giữ). Server chạy nền **tự chết sau một thời gian** → trước mỗi đợt chụp
  phải `curl`; cổng trống thì bật lại cùng lệnh (không kill tiến trình của ai; 5305 = phiên chính, 5311 = agent trang phục).
- Rig **đã swap** thì `public/models` đã là bản mới: ảnh «trước» phải chụp trước khi swap, hoặc dựng lại từ `--models …/backup/<id>`.

## 4. Thuật toán sửa lưới (tóm tắt — chi tiết trong docstring từng mô-đun)

- **Tay** (`gen_char_hands.py`): khung cổ tay / cẳng tay + PCA bàn tay cũ → thu nhỏ đáy găng cũ (≤ 34 %) → **cắt phẳng tự chọn**
  cao độ sao cho đường cắt khép kín → nối sang vành 12 đỉnh → loft lòng bàn tay (siêu elip dẹt, phồng cơ mô cái) → 4 ngón
  (3 đốt, gập nghỉ 16–34°, khép gần song song) + ngón cái đối diện → uv vào MỘT hình chữ nhật da trơn có sẵn của atlas
  (`find_skin_rect`, đúng ngưỡng màu da của shader `hq_skin_hue`) → không thêm vật liệu, không thêm draw call. Trọng số tay ↔ cẳng tay trộn quanh cổ tay.
- **Mặt** (`gen_char_face.py`): chia nhỏ lượt 1 (toàn mặt) → lượt 2 (mắt / mũi / môi) → làm mượt Taubin (60 lượt, đỉnh biên giữ
  nguyên) → khối (hốc mắt, mí, sống mũi, cánh mũi, nhân trung, môi, cằm) → 12 morph → dải mí có độ dày (chỉ ở bậc gần).
  UV giữ nguyên nên mắt / lông mày / miệng vẽ và lớp phủ chớp mắt (`hq_lid`, `EYES_RAW`) vẫn đúng chỗ.
- **Khâu «chữ T»** (`Mesh.stitch`): cạnh của tam giác không bị chia mà có sẵn đỉnh trung điểm → cắt đôi; đỉnh trung điểm thuộc
  đảo uv khác thì **nhân bản** đỉnh (cùng chỗ, cùng xương/trọng số, uv của đảo này) và chép độ dịch morph. Lưới kín theo vị trí
  → không còn vệt chấm sau lượng tử hoá toạ độ.
- **Bậc xa** (`simplifyLod` trong `char-inject.mjs`): bỏ dải mí, simplify theo vùng (thân → 2 439, đầu + mặt → 1 099, mỗi tay → ~230)
  rồi ánh xạ lại morph. Bậc gần: đỉnh gốc không đụng giữ nguyên bit (33 123 / 33 123 vị trí, 22 082 / 22 082 uv).
- **Morph lưu DÀY** (Int16 14 bit, meshopt nén phần 0): `GLTFLoader` của three.js r170 **không gộp accessor thưa** → lưu thưa thì
  trong engine morph thành 0 (đã mắc). `char-shots.mjs` mục `morph` đọc lại biên độ từ `geometry.morphAttributes` để bắt lỗi này.

## 5. Đổi cho 7 rig còn lại — ĐÃ LÀM (26-11, đủ 8 rig đã swap)

| Rig | Việc | Cờ `char-build.mjs` (ngoài `--work`) | Verify | Byte trước → sau (KB) | Bậc gần / xa (tam giác) |
|---|---|---|---|---|---|
| `hero_m` | tay có ngón, mặt, morph | mặc định | 51/51 | +68,6 / +32,2 / +68,6 (near/lod/hd) | 15 389 / 3 997 |
| `npc_nu` | găng → tay có ngón 17,6 / 18,0 | `--face 0` | 55/55 | +65,0 / +33,8 / +65,0 | 10 218 / 5 071 |
| `master` | tay phải = phản xạ tay trái | `--face 0 --mirror-hand "Left>Right" --lod-tris 4000 --lod-error 0.08` | 56/56 | +88,3 / +129,8 / +88,3 | 15 449 / 5 125 |
| `hero_f` | mặt nạ gãy góc → trơn, tay giữ nguyên | `--hands 0 --face 1 --relief 0 --fair-iters 40 --tris-max 54000 --lod-tris 7891 --lod-weldn 1 --reorder 1 --nrm-bits 8` | 54/54 | +106,6 / +57,7 / +106,6 | 54 040 / 7 831 |
| `npc_lao` | chỉ 12 morph (lòng tay sẫm **chưa sửa**, xem §6.14) | `--hands 0 --face 0 --lod-tris 4000 --reorder 1` | 54/54 | +38,7 / +21,5 / +38,7 | 13 085 / 3 999 |
| `npc_villager` | chỉ 12 morph | `--hands 0 --face 0 --lod-tris 3994 --reorder 1` | 56/56 | +49,7 / +64,1 / +49,7 | 10 146 / 3 992 |
| `npc_merchant` | chỉ 12 morph | `--hands 0 --face 0 --lod-tris 4918 --reorder 1` | 57/57 | +46,3 / +14,1 / +46,3 | 10 140 / 4 918 |
| `npc_ba` | găng «cái thìa» → tay có ngón 16,2 / 16,6 | `--hand-len 16.2,16.6 --face 0 --lod-tris 4000 --reorder 1` | 54/54 | +30,2 / +18,5 / +30,2 | 9 222 / 3 998 |

Ghi chú theo rig:
1. **Bộ file khác nhau**: chỉ đổi những biến thể bản gốc CÓ — hero_m 7, npc_nu 5 (có `lod.k2`, không có k2/hd.k2), master 6, hero_f 4 (không có k2),
   npc_lao 4, npc_villager 6, npc_merchant 7, npc_ba 4. `char-inject` / `char-verify` / `char-swap` tự theo bộ file của rig.
2. **`gates.json`** (`charfix/<rig>/gates.json`, `char-verify` + `test-game-charfix` đọc): `trisMax` (hero_f 54 500 — lưới gốc 51 508 tam giác),
   `lodSlack` (master 30 %), `bboxTol` + `bboxNote` khi tay dựng lại là biên hộp bao (npc_nu 3 %, master 7,5 %, npc_ba 6 %).
3. **Rig có bản xa «vclod»** (master, hero_f, npc_villager: `COLOR_0`, không uv): pipeline tự nướng màu theo đỉnh từ ảnh baseColor 512 px
   đúng cách `meshy-vclod.mjs`; hàn đỉnh bản ra để không chở bản sao tách đỉnh.
4. **`--reorder 1`** (từ hero_f trở đi): sắp lại đỉnh / tam giác bằng `reorder()` của `@gltf-transform/functions` → nhỏ hơn 10–18 %, không còn
   đỉnh mồ côi; rig đầu (hero_m, npc_nu, master) dựng không có cờ này — giữ nguyên để dựng lại ra đúng byte đã swap.
5. **`--nrm-bits 8`** chỉ cho lưới rất dày (hero_f 96k đỉnh): pháp tuyến Int8 (sai số ≤ ~0,5°, cùng cỡ bản gốc dùng lọc bát diện 8 bit).
6. **`--lod-weldn 1`** khi bản xa không giản đủ vì mặt gãy góc (nếp cứng khoá biên): hàn đỉnh chỉ theo vị trí + da, bỏ pháp tuyến.
7. **`--lod-tris`** lấy bằng số tam giác bản xa gốc của rig (bậc xa mới ≈ gốc, ±0,8 %).
8. hero_f **không gán trọng số ngón** dù rig có xương ngón: bộ xương lệch khỏi lưới tay (bằng chứng `hero_f/after/hero_f_finger_bones_evidence.png`).

## 6. Bẫy đã gặp (mất nhiều thời gian nhất)

1. **Morph thưa = morph chết trong engine** (mục 4). Kiểm bằng số, không tin ảnh: ảnh đặt ảnh hưởng 1.0 mà mặt không đổi là dấu hiệu.
2. **Camera game có mặt cắt gần 0,3 m**: ảnh cận phải lùi camera ≥ 0,42 m rồi thu hẹp `fov` (15–34°). Đặt camera 0,27 m → mặt bị cắt.
3. **Blender 5.x bỏ qua pháp tuyến tuỳ chỉnh trên lưới tách đỉnh** (Meshy tách đỉnh theo cạnh): mặt cong render thành «khối» từng
   tam giác. Trước khi render ảnh kiểm phải hàn đỉnh (`gen_char_morphsheet.py`); GLB thì vẫn giữ đúng pháp tuyến.
4. **Khâu chữ T**: quạt từ góc a không cắt cạnh a-b; tra trung điểm theo vị trí rồi dùng uv của nó → tam giác sọc loang; bỏ qua
   cạnh lệch đảo → còn chữ T, chấm li ti dưới mắt. Bản cuối: cắt theo vị trí + nhân bản đỉnh khi lệch đảo.
5. `.charmesh`: JSON đầu file phải bội số của 4 byte (node cần offset thẳng hàng cho `Float32Array`).
6. `EXT_meshopt_compression` với `FILTER` làm lệch khoá xoay của clip 2 LSB → chứng minh FAIL. Dùng `QUANTIZE` (không lọc).
7. gltf-transform v4: `primitive.addTarget()` trả về primitive (không phải target); không có `setMin/setMax`; accessor thưa sau khi
   `read` không đọc lại được → `char-verify` đọc biên độ morph từ JSON thô của GLB.
8. Vite HMR nạp lại trang giữa chừng → mất `window.__nv`; `netstat` trên máy này không thấy cổng 5305/5309 → dùng `curl`.
9. Người chơi thật tự quay hướng giữa các ảnh → một vài ảnh cận người chơi không cùng góc trước / sau (bản sao rig thì ổn định).
10. **Chỉ số Uint16 theo số TAM GIÁC thay vì số ĐỈNH (lỗi nặng nhất, đã sửa)**: `char-inject` chọn Uint32 khi số tam giác > 65 535 trong khi
    Uint16 chỉ đủ 65 535 ĐỈNH. hero_f có 96 253 đỉnh / 54 040 tam giác → chỉ số từ 65 536 quay vòng, 32 % đỉnh mồ côi, nửa trái người
    biến mất, mà `char-verify` vẫn PASS 48/48 (mọi cổng rig / clip / morph đều đúng). Bắt được chỉ nhờ XEM sheet Blender (ảnh «sau» quay
    ra sau gáy). Sửa: Uint32 khi số đỉnh > 65 535 + **cổng cấu trúc lưới** trong `char-verify`: hộp bao POSITION mỗi biên lệch ≤ 2 % nửa bề
    rộng so với file gốc (đọc từ chính mảng, không tin min/max) và đỉnh mồ côi ≤ 10 %.
11. **Phải xem ảnh trước khi tin số**: bài học tổng quét của mục 10 — cổng số đo rig / clip / cỡ không đo «lưới còn đủ không».
12. **`reorder()` của gltf-transform không tự chạy** khi chỉ bật `EXT_meshopt` với `EncoderMethod.QUANTIZE`: bản ứng viên không sắp lại
    đỉnh → chỉ số 124 KB (gốc 54 KB). Đã thêm `--reorder 1`. Lưu ý `FILTER` thì KHÔNG dùng được (mục 6.6) nên pháp tuyến muốn 8 bit phải
    tự lượng tử hoá theo trục (`--nrm-bits 8`), không có lọc bát diện.
13. **hero_f: xương ngón lệch khỏi lưới** (chuỗi ngón út nằm trên cẳng tay 13,7 cm; chuỗi T/M dài 2–3 cm; không có xương trỏ) → không gán
    trọng số ngón; gán thì tay rách khi chạy clip có kênh ngón. Muốn ngón cử động phải dựng lại xương + clip (không phải việc của lưới).
14. **npc_lao «lòng bàn tay sẫm» không phải lỗi lưới**: hai mặt tay sơn hai tông (0,65–0,69 so với 0,75–0,76), pháp tuyến đúng; tối trong ảnh
    là do mặt sẫm quay xuống / vào trong không bắt đèn. Bốn cách chọn tam giác để dán lại uv đều hỏng (uv theo đỉnh → chọn nhầm mặt; theo
    ngưỡng độ sáng → vá răng cưa; theo đảo uv → đảo chỉ 14–18 % vì Meshy xé mặt thành nhiều đảo) → dừng, không chép bản nào. Muốn sửa phải
    sơn lại atlas. Chẩn đoán nhanh việc «tối» bằng **ảnh không đèn** (vật liệu emission chỉ nhân albedo) trước khi đổi lưới.
15. **Chạy song song hai `char-build`**: `<work>/candid/verify.json` là file chung → ghi đè nhau; trước khi swap chạy lại `char-verify
    --json charfix/<rig>/candidate/verify.json` (công cụ swap tự chứng minh lại nên không ảnh hưởng an toàn).
16. `test-game-charfix` T2 từng cứng 15 500 tam giác (của hero_m) → hero_f FAIL dù cổng của rig là 54 500; giờ đọc `gates.json`.

## 7. Ảnh (thư mục `output/flora-char-2026-11-25/charfix/hero_m/`)

- `after/hero_m_cmp_hands.png` — tay TRƯỚC | SAU (lòng, mu, hai bên; màu + đất sét). `hero_m_cmp_face.png` — mặt TRƯỚC | SAU.
- `after/hero_m_after_1_views.png`, `_2_closeups.png`, `_3_action.png` — sheet sau (toàn thân, cận cảnh, đi / ngồi / vẫy).
- `after/hero_m_cmp_views.png`, `hero_m_cmp_body_a/b.png`, `hero_m_cmp_action_{walk,sit,wave}.png` — phần không chủ đích sửa, không hồi quy.
- `after/hero_m_morphs_1p0_A/B/C.png` — 12 morph ở 1.0, hàng trên trung tính / hàng dưới +1.0 (4 góc nhìn).
- `after/hero_m_ingame_close.png`, `_player.png`, `_lod.png`, `_blink.png`, `_only_morph.png`, `_pose.png`, `_sit.png`, `_gear.png`,
  `_full.png` — TRONG GAME, TRƯỚC (5305) | SAU (5391 + header). Ảnh gốc: `ingame-before/*.jpg`, `ingame-candidate/*.jpg` + `*_report.json`.
- `candidate/` — 7 GLB ứng viên + `hero_m.charmesh` + `verify.json` + `hero_m.inject.json`; `build.log`; `original-md5.txt`.

## 8. Chưa đạt / chưa làm

**Đã làm sau khi phiên chính duyệt ảnh hero_m (26-11)**
- Đã swap đủ **8 rig** bằng `char-swap.mjs` (backup ở `output/flora-char-2026-11-25/backup/<id>/`, md5 trước / sau trong `charfix/<id>/swapped.txt`).
- `scripts/test-game-charfix.mjs` (Node: `char-verify` public ↔ backup; engine: T1–T7) → **65/65** cho 8 rig; `test-game-seating` 11/11,
  `test-game-npc-variety` 9/9, `test-game-facegen` 35/35. `mq_jaw_wide` giảm còn 0,72 cm/bên (bảng `facegen-spec` §3 đã sửa theo yêu cầu).
- Mỗi rig một mục trong `charfix/PROGRESS.md` (lệnh, cờ, byte, ảnh, test, chưa đạt).

**Chưa làm**
- Ảnh «TRONG GAME — ĐÃ SWAP» chụp lại trên 5305 cho 5 rig mới (ảnh `ingame_*` hiện là TRƯỚC | ỨNG VIÊN cùng khung; byte ứng viên đã chụp = byte đã swap).
- hero_f: không gán trọng số ngón (xương lệch — mục 6.13); npc_lao: không sửa được «lòng tay sẫm» (mục 6.14).
- Rig đầu (hero_m, npc_nu, master) chưa dựng lại với `--reorder 1` / cổng cấu trúc mới (đang chạy bản đã duyệt; dựng lại thì phải từ `backup/`).
- `FEEDBACK_LOG.md` không thuộc quyền ghi của pipeline này — phiên chính ghi giúp.

**Chưa đạt (đã nhìn, còn thấy)**
- Tay: ngón thẳng hơn tay nghỉ thật (không có móng / khớp ngón); **da bàn tay nhạt hơn da cẳng tay gốc** — chỉ thấy khi cận
  (phải lấy vùng da trơn có sẵn trong atlas); vòng cắt bàn phải không khép kín tuyệt đối (`cut_closed: false`) nhưng nối sạch.
- Mặt: mắt trông hơi hẹp hơn bản gốc vì dải mí; đường nối dọc giữa mặt là của texture gốc (bản gốc cũng có).
- Lưới còn hở có chủ đích: gốc 10 ống ngón (chìm trong lòng bàn tay), 2 dải mí, 1 vòng cổ tay phải (chìm trong tay áo).
  Ngoài ra còn 23 cặp đỉnh–cạnh «gần chữ T» lệch ≤ 0,4 mm (đỉnh giữa trôi sau làm mượt, ở cằm / cổ / tai) — chữ T đúng nghĩa
  đã bằng 0; mức lệch này không thấy ở khoảng cách chơi.
- Morph ở 1.0 khá nhẹ (0,29–1,13 cm). `mq_jaw_wide` 1,14 cm/bên = 9,5 % bề rộng mặt đo của hero_m (≈ 12 cm) > ngưỡng 6 % của
  `facegen-spec` §3 (nhưng = bảng biên độ 0,012 m/bên của chính spec) — phiên chính cần chốt có giảm không.
- Ảnh cận phụ kiện tay (quạt) và `sit_hands` khung chưa đẹp (tay rìa khung); ảnh cận người chơi thật không cùng góc trước / sau.
- Bậc xa: pháp tuyến Int16 10 bit thay vì octahedral 8 bit như bản gốc; `lod.k2` tăng 8,8 KB.

## 9. Sải tay ngắn — lần thử thứ nhất: kéo dài đúng trục xương rồi DỪNG (27/11 01:40–03:15; đã làm tiếp và XONG ở §10)

Kết luận cũ «phải dựng lại xương + nướng lại animation» chỉ đúng một nửa. Phiên chính đọc kênh hoạt hình (`output/flora-char-2026-11-25/engine/tools/anim-channels.mjs`): trong `<rig>.lod.glb` và `<rig>.anim.glb`, kênh tịnh tiến chỉ có ở `Hips`, không có kênh tỉ lệ, xương tay chỉ có kênh quay; tịnh tiến nghỉ của xương tay thuần theo +Y. Vậy về mặt xương + gắn da, kéo dài tay KHÔNG cần nướng lại clip: kéo lưới tay theo trọng số da dọc trục, dời tịnh tiến cục bộ của `ForeArm` / `Hand`, và `IBM'_j = IBM_j · T(−δ)` cho `ForeArm`, `Hand` + con cháu (vị trí gắn da của khớp lấy thẳng từ `inverse(IBM)` — cách tổng quát, không phụ thuộc FK từ node TRS; với `npc_nu` bản gốc rest == bind ở 24/24 khớp — cảnh báo «LeftFoot lệch 0,84» lúc 01:52 là lỗi tham chiếu của tool đo, đã sửa).

**Đã làm (agent, mẫu `npc_nu` — rig tệ nhất, sải 0,732 H theo số đo lại; ứng viên ở `output/flora-char-2026-11-25/charfix/arms/npc_nu/candid/`, `public/models` không đổi — phiên chính tự đối chiếu md5 5/5 file với `charfix/npc_nu/swapped.txt`):** tool `scripts/char-arms.mjs` dựng bộ ứng viên k = 1,5716 (sải 119,7 → 155,3 cm = 0,732 → 0,950 H); cổng toán G1 đạt 70/70: chỉ 4 node `ForeArm`/`Hand` đổi tịnh tiến (16,21 → 25,48 · 15,79 → 24,81 cm), quay + tỉ lệ mọi node bất biến, 375 kênh của 15 clip bất biến từng bit, đỉnh ngoài nhánh tay bất biến từng bit, `inverse(IBM')` lệch đúng +δU / +δU+δF (≤ 1,18e-7); G2 26 ảnh, G4 trong game 36+36 ảnh (bản sao rig) và 17+17 ảnh NPC thật `pho4_14` đi / vẫy — 0 lỗi trang. Các tool chạy được: `scripts/char-arm-{probe,verify,measure,viewer,shots,pairs,ingame,fk,soi}.mjs`; `scripts/char-arm-ik.mjs` DỞ (chỉ chạy được giai đoạn đo tiếp xúc). Không tool nào được đấu vào game hay `test:game`.

**Vì sao dừng (phiên chính tự mở ảnh):**
1. **Tư thế TIẾP XÚC vỡ.** Cùng góc quay, cổ tay luôn cách khớp vai gấp k lần → mọi tư thế tay với tới thân / mặt đều với xa hơn: clip `drink` cổ tay → đầu 16,4 → 24,2 cm (chén ở trán thay vì miệng — ảnh `charfix/arms/npc_nu/g2/g2_drink_3q-v5.jpg`), `bow` cổ tay → hông 11,7 → 22,6 cm (hai tay không còn chạm nhau), `sit` 17,3 → 24,1 cm. Phải nướng lại clip tiếp xúc bằng IK 2 khớp (đưa cổ tay về đúng toạ độ cũ trong khung thân, giữ hướng bàn tay) — và cổ tay có thể gãy khúc khi bù góc 20–45°.
2. **Tư thế THỦ TỤC trong engine** (`aim()` chỉ ngắm hướng xương: ngồi ghế, cầm quạt / đồ, thế bay, thế va chạm, ô đầu) không được nướng clip cứu — tay vẫn với xa gấp k; phải sửa riêng từng tư thế × rig.
3. **Lợi ích nhỏ ở khoảng cách chơi:** tay NPC chui trong tay áo rộng — ảnh trong game trước|sau (`charfix/arms/npc_nu/g4/g4_full_front-v1.jpg`) khác nhau rất ít.

**Để làm đúng (đợt riêng, nếu user muốn):** kéo xương + IBM như trên (đã có tool, cổng G1 đạt) → phát hiện khung tiếp xúc theo BÁN KÍNH mốc thân (đầu ~9–10 cm…) + đối chiếu bằng khoảng cách đỉnh lưới thật → IK 2 khớp tại thời điểm TỪNG khoá của từng kênh quay (khoá lệch thời gian giữa các kênh), công thức giữ hướng bàn tay dạng đủ `R_H' = R_F'⁻¹ · R_A'⁻¹ · R_A0 · R_F0 · R_H0` → áp cùng lúc vào `lod`, `lod.k2`, `anim` (md5 `anim` sẽ đổi ở đúng các khoá đó) → sửa tư thế thủ tục `aim()` trong engine (biết chiều dài tay theo rig) → ảnh trước|sau từng clip + từng tư thế → mới đổi file thật. Nhật ký đầy đủ: `output/flora-char-2026-11-25/charfix/arms/PROGRESS.md`.

## 10. ĐỢT 3 «TỈ LỆ TAY» — XONG (27/11 03:20–18:00; user chọn mở đợt riêng)

Làm đúng chuỗi ở cuối §9 cho 4 rig `npc_nu`, `npc_villager`, `npc_ba`, `hero_f`. **File thật của cả 4 rig ĐÃ đổi** (bảng 3), bản gốc lưu ở `output/flora-char-2026-11-25/backup-arms/<rig>/` (riêng, không đụng `backup/` của vòng sửa lưới). Quay về từng rig: `node scripts/char-arm-swap.mjs rollback --rig <rig>`; xem trạng thái: `… status`.

### 10.1 Ba việc đã làm

1. **Kéo xương + ma trận gắn da** (`scripts/char-arms.mjs`, cổng toán của §9): dịch tịnh tiến cục bộ của `ForeArm` / `Hand` dọc trục xương, `IBM'_j = IBM_j · T(−δ)`, kéo lưới theo trọng số da. Lưới gần (`.glb`), `.hd.glb` chép nguyên byte trừ khi rig có bản `.k2`.
2. **Nướng lại clip** (`scripts/char-arm-ik.mjs`, agent A — hai lớp):
   - *IK tiếp xúc*: phát hiện thời điểm bàn tay chạm thân / mặt / đồ theo bán kính mốc thân + đối chiếu khoảng cách đỉnh lưới thật; tại TỪNG khoá của từng kênh quay giải IK 2 khớp đưa cổ tay về đúng toạ độ cũ trong khung thân, giữ hướng bàn tay; giới hạn gập cổ tay 75°; góc khuỷu 20–150°.
   - *Né váy*: tay dài chui trong váy / tay áo ở clip không tiếp xúc (`sit`, `bow`, `walk`, `idle`…) → chỉ XOAY CẢ CÁNH TAY quanh vai cho tới khi bàn tay ra ngoài (không đổi cẳng tay / bàn tay → nếp ống áo không gãy), có vùng chuyển dần, có giới hạn.
   - Nội suy được kiểm trên lưới 60 Hz + điểm giữa hai khoá; mọi kênh KHÔNG phải 6 xương tay, node, lưới, vật liệu, texture bất biến từng bit; cùng một clip giống hệt giữa `lod` / `lod.k2` / `anim`.
   - Hợp đồng đấu vào test: `scripts/char-arm-verify.mjs --ik` (qua `scripts/test-game-charfix.mjs`): khoá gốc phải còn đủ, thời điểm đơn điệu, trần khoá «gốc + 60 × thời lượng», tải trọng ≤ 150 KB.
3. **Tư thế thủ tục trong engine** (agent B — `src/game/characters.js`): bảng hệ số `ARM_K` + độ dài xương gốc `ARM_L0`; `armStretch(id, bone)` đo độ dài xương THẬT của mô hình đang nạp (mô hình chưa kéo dài → hệ số ≤ 1 → không làm gì: lưới an toàn); `reach()` giải IK 2 khớp trong không gian nhân vật để kéo cổ tay về «điểm của rig gốc» cho các tay TIẾP XÚC (`pose()` đọc `P.contact`, `hold()` tay cầm đồ, `seat()`); tay «tự do» (vẫy, giơ cao, dang khi bay) không đụng. `src/game/impact/impact-poses.js` (brace / braceWall / headHold) và `src/game/flight-poses.js` (may 2/3) đánh dấu tay tiếp xúc. Tắt để đo «chưa sửa»: `globalThis.__armPoseFix = false`.

### 10.2 Số đo (bản ghi `output/flora-char-2026-11-25/charfix/arms/<rig>/ik-report.json`, `md5.t5h-run{1,2}.txt`)

| rig | k | sải / H theo chuỗi xương | md5 cuối `lod` / `anim` | cổng chặn | cổ tay lệch đích (khoá w = 1 / giữa hai khoá) | bước quay lớn nhất 60 Hz | thêm khoá `lod` + `anim` | tăng byte |
|---|---|---|---|---|---|---|---|---|
| npc_nu | 1,5716 | 0,713 → **0,950** | `b2834191` / `0e32acbc` (+ `lod.k2` `07c477e7`) | 17/17 | 0,41 / 0,40 mm | 19,24° (126 dãy) | 2185 + 4556 | 16,9 + 16,9 + 54,2 = **88,0 KB** |
| npc_villager | 1,3757 | 0,788 → **0,950** | `86948b34` / `5d1ea187` | 17/17 | 0,19 / 0,50 mm | 19,25° (66 dãy) | 1361 + 1428 | 10,3 + 30,4 = **40,8 KB** |
| npc_ba | 1,2070 | 0,896 → **0,950** | `1232201a` / `6cf46bbb` | 17/17 | 0,45 / 0,45 mm | 19,28° (54 dãy) | 1861 + 956 | 13,8 + 27,9 = **41,7 KB** |
| hero_f | 1,1885 | 0,857 → **0,950** | `0a5283ca` / `fbe75022` | 17/17 | 0,41 / 0,39 mm | 8,29° (96 dãy) | 1713 + 6594 | 13,9 + 60,7 = **74,6 KB** |

Mỗi rig chạy đầy đủ 2 lần bằng cùng công cụ → md5 trùng nhau (tất định). Bảng đo xương toàn bộ 8 rig trước / sau: `charfix/BONES.md` (25/11) và `charfix/BONES-2026-11-27.md` (sau đổi). `hero_f` là rig duy nhất có xương ngón: sải theo xương ngón 150,0 cm = 0,902 H, theo lưới tay 0,950 H.

### 10.3 Nghiệm thu (phiên chính tự mở ảnh; nhật ký + ảnh: `output/flora-char-2026-11-25/charfix/arms/final-ingame/VERDICT.md`)

- **Ảnh từng clip trước|giữa|sau** (agent A, GPU thật D3D11): `charfix/arms/<rig>/g2ik/t5-*-t5h.jpg`, `t5-*-hero*-h.jpg`, `t5-*-sitd-h.jpg`, `t5-*-hang*-h.jpg`; filmstrip độ mượt `charfix/arms/<rig>/g6/g6-*-g6h.jpg`.
- **Tư thế thủ tục trước|giữa|sau trong game** (agent B): `charfix/arms/engine/sheet-<tư thế>-<rig>.jpg` (21 tư thế người chơi, 5 tư thế NPC).
- **Trong game với FILE THẬT đã đổi** (server dev 5305, 0 lỗi trang):
  - 3 rig NPC: NPC thật đi / vẫy / cúi / nói — tự nhiên (`final-ingame/sheet-final-npc_{nu,ba,villager}*.jpg`). Khung «dang hai tay» của `npc_villager` là clip `talk` gốc (ép clip trong game khớp; kênh tay không đổi), không phải lỗi.
  - `hero_f`: idle / đi / cúi / vẫy tự nhiên; 21 tư thế thủ tục — cổ tay TIẾP XÚC lệch 0,0–0,5 cm so với rig gốc (nhấp chén 4,1 → 4,2 cm tới đầu, ô đầu 5,9 → 5,9, che mắt 14,9 → 14,9), tay «tự do» dài ra đúng thiết kế (`engine/final-real-{P,F,I}.jpg`).
- **Cổng cuối trên cây cuối**: `node scripts/test-game-charfix.mjs` (trình duyệt) 65/65 · `npm run test:game` 31 bộ thoát 0 · build production ra thư mục tạm 33,4 s · đầu dò vào game 31,9 s · hàng «dựng tiếp» 0 lỗi · seating / npc-variety / facegen / outfits 18/18 / impact / impact-hooks 36 / motion / flight 3 / upgrade-gates 9/9.

### 10.4 Trạng thái bản live — CẢ 4 RIG ĐÃ LÊN `battu.god8.shop`

- **3 rig NPC**: phiên Antigravity «Deploy Visual Sanctuary & Friendly UX» deploy `529c2ec7-d895-4153-b7b8-85317cb5113e` lúc 27/11 17:11 (lệnh user «deploy thôi» 16:50), build lấy cả cây chính → 15 file NPC tay dài + code tư thế tay lên live (phiên này chỉ đối chiếu md5 bằng curl).
- **`hero_f`**: theo lệnh user «deploy đi» 28/11 15:42, phiên này nhận vai integrator (`WORK_RULES.md` §5) và deploy `a08e3c29-de02-49e2-ae7a-812f657d03d8` lúc 28/11 16:11. Nguồn trùng 651/651 file với manifest bản live trước; bản build cô lập chỉ khác 5 file (4 GLB `hero_f` + `sw.js`). Cổng §5.3 xanh; kiểm live bằng md5 (15/15) và bằng trình duyệt thật đi qua giao diện (chọn «Nữ» → vào cảnh: desktop 24,0 s, điện thoại 39,7 s, 0 lỗi, SHA-256 4 file `hero_f` như trình duyệt nhận khớp bản tay dài). Quay về: `npx wrangler rollback 529c2ec7-d895-4153-b7b8-85317cb5113e`. Hồ sơ: `output/deploy-hero-f-2026-11-28/` (`qa/` = nhật ký cổng, ảnh, md5).
- Bẫy của lần deploy này (đã ghi `FEEDBACK_LOG.md` 28/11): plugin `swAutoVersion` của `vite.config.js` ghi cứng `dist/sw.js` → bản build cô lập phải tự đóng dấu `sw.js`; bản live không có `window.__hq` → kiểm live bằng giao diện thật (`engine/tools/deploy-verify-live.mjs`); Git Bash đổi đối số bắt đầu bằng `/` thành đường dẫn Windows → `MSYS_NO_PATHCONV=1`.

### 10.5 Chưa đạt / chưa làm

1. Chỉ báo số còn trượt (không chặn, đã soi ảnh): tay xuyên MỚI trong vùng tiếp xúc 96 / 63 / 63 / 1 khung, tối đa 2,4 / 2,8 / 2,5 / 0,6 cm (`npc_nu` / `npc_villager` / `npc_ba` / `hero_f`, chủ yếu `sit`); đoạn cẳng tay → bàn tay quét váy 252 / 302 / 131 / 82 khung; cổ tay bị kẹp 75° ở 129 / 48 / 40 / 0 khoá (`agree`, `scratch`, `hip`); `hero_f` tay còn trong áo choàng 4–8 cm ở `idle5` / `idle7` / `breathe` (bản gốc 6–10 cm).
2. Bước quay lớn nhất 19,3°/khung ở 6–8 dãy của mỗi rig NPC — phần lớn là chỗ clip gốc vốn cũng nhanh > 12° (hạn lấy 2,5 × gốc, không dùng hạn tuyệt đối 12°); `hero_f` 8,3°.
3. Kênh tay có thêm 26–55 khoá/giây ở nơi dày nhất; file có clip tăng 41–88 KB mỗi rig.
4. Chỉ soi khung tĩnh + filmstrip, chưa soi chuyển động liên tục; chưa kiểm trên điện thoại thật; số đo tay theo lưới của NPC (`BONES`) dao động vì dính tay áo rộng.
5. Trên live mới có ảnh lượt tân thủ ở khoảng cách chơi (người chơi nữ, trình duyệt tự động UA Chrome thường, 28/11 16:25) — chưa có ảnh CẬN TAY trên live (bản live không có camera gỡ lỗi); người chơi đã tải `hero_f` cũ trong vòng 24 giờ có thể còn thấy bản cũ tới 1 ngày vì `/models/*` được cache 1 ngày.
