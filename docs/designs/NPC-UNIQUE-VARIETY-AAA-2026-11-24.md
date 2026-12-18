# Thiết kế Hệ Thống NPC Độc Bản Toàn Cục (AAA 2026-11-24)

## 1. Bối cảnh & Mục tiêu
Trước nâng cấp, NPC trên đường phố, trong tiệm, tại biệt phủ, Cửu Trọng Thiên và khu Giải Án bị lặp do:
- `citizens.js` ghi đè `tint` về 5 màu Ngũ Hành cố định + màu cung.
- `characters.js` mới mở khóa vùng màu cho 4/8 rig, chưa biến đổi sắc da, kiểu dệt vải hay tỉ lệ vóc dáng (`build`).
- `city4.js`, `shops.js`, `mansions.js`, `interior-build.js` dùng kho tên nhỏ (8–16 từ) gây hàng nghìn tên trùng.
- Một số nhân vật nam như `khong_tiensinh`, `hoc_tro_loban`, thợ thủ công, tiểu nhị và chủ đò mang rig nữ hoặc ngược lại.

Mục tiêu: **0 trùng tên toàn thành**, **0 lệch giới tính so với rig 3D**, **0 nhân bản ngoại hình gần nhau (`< 35 m`)**, giữ **1 shader duy nhất** và đóng gói phụ kiện 3D bằng Blender Cycles dưới ngân sách `< 0,50 MB` / `<= 18.000 tris`.

## 2. Kiến trúc 3 tầng

### Tầng A — Bộ 24 phụ kiện PBR Blender Cycles (`npc-gear-aaa.glb`) + `src/game/npc-gear3d.js`
- `scripts/blender/gen_npc_gear_aaa.py` dựng 24 món PBR và bake 5 kênh atlas 1024px (`color`, `roughness`, `metalness`, `AO`, `normal`), đóng gói Meshopt + WebP + Quantize:
  - **Mũ / Tóc / Trâm (10)**: `npc_hat_conical`, `npc_hat_veiled`, `npc_hat_scholar`, `npc_hat_merchant`, `npc_hat_waiter`, `npc_hat_guard`, `npc_hat_daoist`, `npc_hat_official`, `npc_hair_jadebun`, `npc_hair_ribbon`
  - **Râu nam (2)**: `npc_beard_long`, `npc_beard_goatee`
  - **Cổ / Vai (2)**: `npc_shawl_collar` (vân kiên ôm vai rủ dọc ngực tránh xòe ngang), `npc_cloak_straw` (áo tơi rơm nghiêng về lưng)
  - **Sau lưng (5)**: `npc_back_basket`, `npc_back_scrolls`, `npc_back_sword`, `npc_back_gourd`, `npc_back_umbrella`
  - **Cầm tay phải (5)**: `npc_hand_fan`, `npc_hand_whisk`, `npc_hand_lantern`, `npc_hand_abacus`, `npc_hand_spear`
- Kích thước đo thực: `357.452` bytes (`0,3575 MB`), `12.082` tam giác, 2 material (`NpcGear_Atlas`, `NpcGear_GlowSilk`), kèm bản iOS `npc-gear-aaa.k2.glb` (`1.273 KB`).
- `attachNpcGear` bám tọa độ thế giới của xương `Head`, `head_end`, `headfront`, `Spine02`, `neck`, `RightForeArm`, `RightHand` quy về không gian `root` (tỉ lệ 1:1, không gắn con trực tiếp vào xương scale `0.01`), cắt render ngoài `34 m` (`20 m` máy yếu), dùng 8 vật liệu cache `hqShared`.

### Tầng B — Shader đơn `hq-char-v2` trong `src/game/characters.js`
- Mở khóa chuẩn `KEYS` cho đủ **8 rig** (`hero_m`, `hero_f`, `master`, `npc_villager`, `npc_merchant`, `npc_lao`, `npc_ba`, `npc_nu`), bổ sung `upperWhite` cho `hero_f` và `nSash` cho `npc_villager`.
- Hàm `hq_skin_hue` bảo vệ vùng sắc da ấm, không cho phép màu nhuộm áo tràn sang mặt/bàn tay.
- Uniform `uVar` chỉnh `skinShift` (`-0.07..+0.07`), `weave` (4 kiểu vân dệt lụa/vải thô/đũi/gấm) và độ chuyển viền áo (`hem`), cộng với tỉ lệ bề ngang thân (`build.x/z`), chiều cao riêng, `walkClip` (`walk`..`walk5`), `animRate` và `greetClip`.
- Mọi nhân vật dùng chung `m.customProgramCacheKey = () => 'hq-char-v2'` (chỉ biên dịch 1 shader duy nhất, kiểm chứng `frameStats().progs` tăng đúng `261 → 262`).

### Tầng C — Bộ điều phối Độc Bản `src/game/npc-variety.js` (thuần JS)
- **64 bảng màu 8 họ** (`indigo`, `pine`, `ochre`, `russet`, `plum`, `ivory`, `teal`, `walnut`), tuân thủ saturation `<= 0,78`, value `0,22..0,88`.
- **> 20.000 tổ hợp tên thuần Việt** (`72` họ × `12` tên đệm nam/nữ × `72` tên chính) + bảng ánh xạ chữ Hán & ASCII sạch trong `pack-zh.js` / `pack-en.js`.
- **Kiểm chứng giới tính–rig `validateNpcGenderRig`** dùng ranh giới từ Unicode `(?<!\p{L})...(?!\p{L})/iu` tránh bắt nhầm âm có dấu như `"Công"` ↔ `"cô"`.
- **Khử nhân bản không gian**: lưới `36 m` tránh lặp `(look, tint.family)` trong cùng đoạn phố/chợ/quán/phủ (tăng bán kính `800 m` cho `mansions.js` phủ rộng `520 m`), và ẩn toàn bộ đồ lưng/vai/tay khi `pose === 'sit'`.

## 3. Các nguồn NPC đã nối
- Thành phố & dân cư: `citizens.js`, `batquai.js`, `cityblocks.js`, `city4.js` (`851` NPC ngoài trời dùng chung `getWorldVariety()`).
- Biệt phủ & Thiên giới: `mansions.js` (`25` phủ × `sale`/`own`/`visit`), `heaven3d.js` (`8` tiên đồng/tiên nữ Cửu Trọng Thiên với 8 bảng màu & 8 cặp thoại riêng).
- Cửa hàng & phòng nội thất: `shops.js` (`8.560` chủ tiệm không trùng tên), `interior-build.js` (`own_*`, `tn_*`, `tt_*`, `tu_*`, khách ngồi `seatGuests` với 20 câu thoại tửu/trà lâu không lặp).
- Khách giải án, Ẩn sĩ, Bến đò & Saga: `npc.js`, `render3d.js` (`tailor`, `van_coc`, `khong_tiensinh`, `dockNpcs`, `an0..2` dùng `buildCaseClientAppearance`), `saga-world.js` (sửa rig nam cho `khong_tiensinh`, `hoc_tro_loban`, `hoc_tro_loban_west`).

## 4. Kiểm thử & Bảo chứng
- `scripts/test-game-npc-variety.mjs` (đưa vào `npm run test:game`): kiểm tra GLB/K2, 64 bảng màu, `851` NPC ngoài trời, `25` biệt/tiên phủ, `8.560` cửa hàng, `40` phòng nội thất, `11` NPC Saga, `30` ngày × 3 khách giải án và 3 ngôn ngữ `vi`/`en`/`zh`.
- Audit thị giác trực tiếp 5 góc quay 3D trên Chromium D3D11 + đối soát `docs:check` `14/14`.
