# NÂNG CẤP NỘI THẤT CỬA HÀNG 3D AAA, ĐỘI NGŨ NPC ĐỘC BẢN & SẢN VẬT RIÊNG (2026-11-27)

> **Phạm vi**: Toàn bộ **8.560 cửa hàng** có thể bước vào trên cả **16 nghề** (Nội Thành + Ngoại Thành + Cụm Nghề).
> **Bản đặc tả & bằng chứng**: `scripts/blender/gen_shop_interior_aaa.py`, `scripts/test-game-shops-aaa.mjs`, `output/shop-aaa-2026-11-27/`.

## 1. Các lỗi gốc P0 đã quét và xử lý dứt điểm
1. **219 cửa hàng Nội Thành sập ngầm thành phòng trống đen không NPC/hàng**: `shops.js` lấy `h.district.split('-').pop()` trả `'noi'`, khiến `guaById('noi').wx` trong `interior-build.js` throw `TypeError` và bị `catch` nuốt. Nay trích đúng cung từ `h.ward` + lưu cờ `innerCity: true` (`0 / 8.560` tiệm lỗi).
2. **1.304 cửa hàng không có mặt hàng & crash UI**: `tuu` (630), `tralau` (626), `dichtram` (16), `namon` (16), `tientrang` (16) và `may` trước đây để `sells: []`, đồng thời `shop-ui.js:116` gọi `I.SHOP_TYPES.find(...)` lên Object `{}`. Nay cả 16 nghề đều có sản vật thật mua được (`10` món/tiệm) và `shop-ui.js` tra đúng `I.SHOP_TYPES[room.type]`.
3. **Phòng Cụm Nghề (`roomWorkArea`) bị cắt sạch đồ & NPC**: bỏ nhánh `return` sớm cắt đồ, giữ thông thoáng tâm sàn cho khu nghề nhưng vẫn dựng đầy đủ quầy 3D, tủ sau, bục Trấn Điếm, trạm nghệ nhân, hàng vách và đội ngũ NPC.
4. **Ghi đè tên chủ tiệm trong `roomDir`**: bỏ `initialNames: [shop.owner]` để chủ tiệm luôn giữ nguyên tên thật đã đăng ký toàn thành; giữ chiều cao quầy cố định `1,04–1,09 m` (chỉ co giãn ngang `scaleX`) giúp chủ tiệm hiện rõ phía sau quầy.

## 2. Gói 30 mô hình 3D Blender PBR (`public/models/shop-interior-aaa.glb` + `.k2.glb`)
- **Sinh bởi**: `scripts/blender/gen_shop_interior_aaa.py` (Blender 5.3 · Cycles OPTIX RTX 4070).
- **Thông số nghiệm thu**: `30` lưới (`y_min = 0,000`), **`18.234` tam giác** (≤ 28k), **`0,5375 MB`** WebP+meshopt+quantize (≤ 0,72 MB), **`2` vật liệu** (`ShopAAA_Atlas` 1024² PBR Color+ORM+Normal + `ShopAAA_Glow`), kèm bản iOS KTX2 `.k2.glb`.
- **Nạp lười (Lazy Load)**: chỉ tải 1 lần khi người chơi bước vào cửa hàng đầu tiên → **`0 B` thêm vào thời gian mở màn thế giới**; tái dùng geometry/material chung (`userData.hqShared = true`) tránh rò bộ nhớ GPU khi LRU giải phóng phòng.
- **Danh mục 30 lưới**: 3 mẫu quầy (`carved`/`lacquer`/`stone`), 2 tủ trưng bày (`duobaoge` Đa Bảo Các, `apothecary` Bách Tử 20 ngăn), bục `display_pedestal` (Trấn Điếm Chi Bảo), 12 trạm chế tác thật cho 16 nghề (`forge_hearth`, `anvil_quench`, `potter_wheel`, `carpenter_bench`, `herb_mortar`, `tea_roaster`, `silk_loom`, `lantern_rack`, `calligraphy_table`, `incense_shrine`, `bank_vault`, `saddle_rack`), 10 cụm sản vật 3D (`tea_caddies`, `herb_jars`, `incense_bundle`, `wine_rack`, `pottery_set`, `scroll_barrel`, `jade_tray`, `weapon_stand`, `silk_bolts`, `flower_tier` 5 chậu bonsai/lan/trúc/mai điêu khắc), đèn lồng lục giác treo trần `lantern_pendant` và cờ hiệu đứng `banner_stand`.

## 3. Kiến trúc 6 mặt bằng × 16 nghề & Đội ngũ NPC Độc Bản
- **`src/game/shop-interiors.js`**: 6 kiểu bố cục (`classic_axis`, `L_gallery`, `courtyard_island`, `workshop_front`, `salon_parlor`, `double_bay`), thảm dệt CanvasTexture 512² theo 5 họa tiết (`lotus`/`bagua`/`lattice`/`diamond`/`cloud`), câu đối tiếng Việt theo nghề hai bên cửa, ánh lửa ấm lò rèn/bếp trà, va chạm `ctx.solid` đồng bộ 1:1 (vượt `audit-all-buildings-collision.mjs` Region 11 **139/139**).
- **`src/game/shop-cast.js`**: mỗi tiệm có **2–7 cá thể NPC duy nhất** (Chủ Tiệm + 1–2 Nghệ Nhân/Thợ Chuyên Môn đứng đúng trạm chế tác 3D có điểm tương tác `kind: 'artisan'` & bảng thoại/mua thẳng tuyệt phẩm + 1–4 Khách xem hàng / Thực khách ngồi bàn). Toàn bộ đặt `near: 28`, 100% đạt `validateNpcGenderRig`, 0 trùng tên và 0 trùng `(look, tint.family)` trong phòng.

## 4. Sản vật riêng từng gian hàng & Giới hạn trùng lặp ≤ 20–30%
- **`src/game/shop-catalog.js` & Proxy `ITEM` (`src/game/items.js`)**:
  - Mỗi cửa hàng có **10 món thật mua được**: **2 món phổ thông cốt lõi (20%)** + **6 sản vật đặc trưng phường × 12 dòng nghề × 24 kỹ pháp × 25 dấu ấn × 36 làng nghề Việt (60%)** + **2 Trấn Điếm Chi Bảo độc quyền mang dấu `shop.k` (20%, 17.120 món độc bản toàn thành)**.
  - Phép ánh xạ song ánh chu kỳ `36 × 25 × 24 = 21.600 > 8.560` đảm bảo **tỉ lệ trùng lặp giữa 2 tiệm bất kỳ cùng nghề luôn ≤ 20,0%** (đo thực tế trên 2.655 cặp thuộc đủ 16 loại: trung bình **18,8%**, tối đa **20,0%**; đo trực tiếp trên UI live của 2 Lò Rèn cạnh nhau: **2/10 = 20,0%**).
  - Mã ID đảo ngược `sp:<baseId>:<gua>:<tag>` được giải mã minh bạch qua `export const ITEM = new Proxy(ITEM_MAP, ...)` nên mọi hệ thống (`buyItem`, `sellItem`, `useBuff`, `firstUsable`, `home-edit.js`, `homefs.js`, lưu/nạp `state.js` v1) hoạt động liền mạch không cần đổi định dạng save.

## 5. Nâng cấp Đợt 2 — Chi tiết Bảo tàng AAA (62 lưới Blender, 8 mặt bằng, 16 tổ hợp nghề 2,3 m, VFX sống & NPC tuần tra)
- **Gói mở rộng `public/models/shop-props-aaa.glb` + `.k2.glb`** (`scripts/blender/gen_shop_props_aaa.py`, Blender 5.3 Cycles OPTIX RTX 4070):
  - **32 lưới PBR điêu khắc mới** (`30.608` tam giác ≤ 55k, `0,8322 MB` ≤ 0,95 MB, 2 vật liệu `ShopProps_Atlas` + `ShopProps_Glow`, `y_min = 0,000`, nạp lười khi vào tiệm — `0 B` vào world boot), nâng tổng thư viện nội thất cửa hàng lên **62 lưới PBR** (tách riêng bộ atlas/glow theo từng gói để không lẫn UV).
  - **6 cấu kiện kiến trúc xóa sạch tường trống**: `sp_moon_arch` (cổng Nguyệt Môn cho `arch_sanctuary`), `sp_wall_panel_bay` (vách ốp gỗ chạm + ô gió ốp kín 3 mặt tường), `sp_ceiling_truss` (xà trần chạm đấu củng nửa hậu), `sp_hanging_sign_rack` (bảng treo đặc sản trên quầy), `sp_wood_screen_tall` (bình phong 3 cánh vẽ thủy mặc đặt nửa sau phòng), `sp_floor_brazier` (đỉnh đồng 3 chân cháy than hồng).
  - **16 tổ hợp trưng bày nghề cỡ lớn (~2,3 m)**: `sp_loren_armory_wall`, `sp_loren_grindstone`, `sp_duoc_drying_rack`, `sp_gom_kiln_shelf`, `sp_gom_dragon_urn`, `sp_moc_tool_cabinet`, `sp_tratrang_tea_wall`, `sp_thuhoa_scroll_rack`, `sp_den_chandelier`, `sp_hoavien_rockery`, `sp_phongthuy_altar`, `sp_huong_drying_frame`, `sp_tientrang_grille`, `sp_dichtram_cargo`, `sp_namon_archive`, `sp_may_mannequin`.
  - **10 lưới sản vật mua được riêng biệt (`sp_item_*`)**: `abacus_scale`, `bronze_bell`, `jade_seal`, `tea_box`, `elixir_gourd`, `ceramic_set`, `silk_cushion`, `wine_jar_set`, `travel_kit`, `wood_carving` + icon riêng từng món & thẻ làng nghề trong `shop-ui.js`.
- **8 kiểu mặt bằng & đại sảnh `W ≥ 17 m`**: bổ sung `arch_sanctuary` (cổng Nguyệt Môn) và `corner_bazaar`; trang bị bục kép Trấn Điếm Chi Bảo + cụm đảo trưng bày giữa sảnh cho đại điếm `20×16 m` (`09_moc`).
- **Hệ thống VFX trong nhà 1 draw-call (`updateShopVfx`)**: chạy ngay trong `createRoomBuilder.update(px, pz, dt)` cho duy nhất phòng người chơi đang đứng (tàn lửa lò rèn/đỉnh đồng, khói trầm, hơi trà/thuốc, bụi nắng vàng, đèn lồng đung đưa nhẹ; giải phóng sạch trong `ctx.own` khi LRU đẩy phòng).
- **NPC sống động & tiểu sử nghề (`shop-cast.js`)**: mọi nghệ nhân (`art_0`, `art_1`) đều có tiểu sử cá nhân (`yearsExp`, `originVillage`, `trait`) và điểm tương tác `kind: 'artisan'` riêng; thợ phụ và khách dạo tiệm có lộ trình tuần tra kiểm tra va chạm OBB (tránh lối cửa `x ≈ 0`).

## 6. Kết quả kiểm thử & nghiệm thu cuối (Đợt 2)
- `node scripts/test-game-shops-aaa.mjs`: **5/5 ĐẠT** (62 lưới ở 2 gói GLB+KTX2, 8.560 tiệm, 2.655 cặp trùng TB **18,8%** / tối đa **20,0%**, 8/8 kiểu mặt bằng, 75 phòng 0 lỗi, 367 NPC độc bản, 161 NPC tuần tra, VFX hoạt động, vòng đời `sp:...`).
- `node scripts/audit-all-buildings-collision.mjs` Region 11: **139/139 ĐẠT** (0 lỗi).
- `npm run test:game` (31/31), `scripts/test-game-upgrade-gates.mjs` (9/9), `npm test`, dry-run `vite build` (`22,04 s`) & `npm run docs:check` (14/14): **100% ĐẠT**.
- Nghiệm thu trực tiếp RTX 4070 D3D11 trên 10 cửa hàng + 4 góc cận cảnh đa chiều + bảng UI/nghệ nhân: **10/10 phòng đạt (`67–159` mesh/phòng, `vfx=true`, `art=2`)**, **0 `pageErrors`**, **0 `badResponses`**, UI 2 Lò Rèn trùng `2/10 = 20%`, ảnh lưu tại `output/shop-aaa-v2-2026-11-27/live/`.
