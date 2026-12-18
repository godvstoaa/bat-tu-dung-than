# Thiết Kế Kiến Trúc & Nâng Cấp Đồ Họa AAA — Toàn Bộ 16 Biệt Phủ & 240 Biệt Thự Trong Thành

- **Ngày thực hiện**: 2026-11-23
- **Phạm vi**: Toàn bộ **256 công trình trong vành phủ Ngoại Thành** (`16 Biệt Phủ h = 0..15` + `240 Biệt Thự h = 16..255`). **9 Tiên Phủ Cửu Trọng Thiên (`h = 283..291`) giữ nguyên toàn vẹn**.
- **Mục tiêu chất lượng**: Kiến trúc độc bản 256/256, mở rộng diện tích toàn bộ 16 Biệt Phủ (chỉ tăng, không giảm), chuẩn Phong Thủy Cách Cục 16/16, đa tầng thật đi thang bộ & Cổng dịch chuyển trên mọi tầng (gồm cả 16 Tháp 5–7 tầng), làm lại toàn bộ 36 món nội thất & 12 cấu kiện kiến trúc bằng Blender 5.2.4 PBR bake, mọi đồ vật đều thao tác và thay thế trực tiếp trên 3D, có hồ sơ Bản Thiết Kế Kiến Trúc & lớp phủ Phong Thủy riêng từng phủ.

---

## 1. Quy Hoạch Mở Rộng Diện Tích & Phong Thủy Cách Cục (16/16 Biệt Phủ)

Mọi Biệt Phủ đều nằm trong ô quy hoạch Ngoại Thành (`157,3 × 120,0 m`), được mở rộng diện tích tăng từ **+41% đến +68%** so với thiết kế cũ, **0 chồng lấn OBB** giữa cả 256 lô, đường phố và tường thành.

Mọi Biệt Phủ đều tuân thủ nghiêm ngặt 5 nguyên lý Phong Thủy Dương Trạch:
1. **Huyền Vũ Tọa Sơn (`-z`)**: Hòn non bộ / đồi cây / tường xanh tựa hậu phía sau Chính Đường.
2. **Chu Tước Minh Đường Tụ Thủy (`+z`)**: 16/16 Biệt Phủ có mặt nước Minh Đường (hồ sen, hào Nội Kim Thủy, đài phun Cour d'Honneur, bồn phun Knot-Garden, kênh Charbagh, hồ kính) ngay tiền sảnh, **không bị công trình cắt xuyên**.
3. **Tả Thanh Long (`+x`)**: Nhà Khách / Đông Sương cao hơn + **Tháp / Vọng Lâu 5–7 tầng vào được thật** đặt đồng nhất bên trái nhìn ra cửa (`+x`).
4. **Hữu Bạch Hổ (`-x`)**: Đình / Thủy Tạ / Sala / Qubba thấp phục tàng bên phải (`-x`), ngắm trực diện Minh Đường.
5. **Khúc Thủy / Lối Tiếp Cận Tránh Lộ Xung**: Đường vào, bình phong, cầu cong hoặc đường móng ngựa điều tiết khí mạch vào chính môn.

| `h` | Biệt Phủ | Phong Cách | Lô Mới (m) | Diện Tích (m²) | Chính Đường | Sương / Khách | Tháp Đa Tầng | Ô Nội Thất | Cách Cục Phong Thủy |
|---:|---|---|---:|---:|---:|---|---|---:|---|
| 0 | **Chu Tước Phủ** | `cungdinh` | 144 × 112 | **16.128** | 4 tầng | Đông Sương (3F), Tây Sương (3F) | **7F Vọng Tiên Lâu** | 88 | Ngự Giai Kim Thủy · Tọa Sơn Hướng Thủy · Tả Long Hữu Hổ Cân Xứng |
| 1 | **Ly Minh Phủ** | `moorish` | 116 × 104 | **12.064** | 4 tầng | Nhà Khách (2F) | **6F Tháp Chuông** | 58 | Song Mương Tụ Thủy · Khúc Kính Đón Khí · Tả Minaret Hữu Qubba |
| 2 | **Hậu Đức Phủ** | `hue` | 128 × 106 | **13.568** | 3 tầng | Đông Sương (2F), Tây Sương (2F) | **5F Vọng Tiên Lâu** | 63 | Bình Phong Khúc Kính · Liên Trì Tụ Lộc · Tả Đông Sương Hữu Thủy Tạ |
| 3 | **Khôn Ninh Phủ** | `tuscan` | 112 × 102 | **11.424** | 3 tầng | Nhà Khách (2F) | **6F Tháp Chuông** | 51 | Đồi Bách Hậu Chẩm · Bồn Phun Minh Đường · Lối Sỏi Chéo Tránh Xung |
| 4 | **Duyệt Trạch Phủ** | `nhatban` | 132 × 108 | **14.256** | 3 tầng | Đông Sương (2F) | **6F Vọng Tiên Lâu** | 51 | Khô Sơn Thủy Đôi · Roji Khúc Triết · Tả Thiên Thủ Hữu Trà Đình |
| 5 | **Minh Nguyệt Phủ** | `kinh` | 110 × 98 | **10.780** | 5 tầng | Nhà Khách (3F) | **7F Tháp Kính** | 74 | Bạch Dương Hậu Chẩm · Kính Thủy Hoành Ba · Tả Tháp Kính Hữu Thủy Đình |
| 6 | **Càn Nguyên Phủ** | `palladian` | 138 × 110 | **15.180** | 4 tầng | Nhà Khách (3F) | **6F Tháp Chuông** | 65 | Tứ Vọng La Rotonda · Song Hoa Viên Tụ Khí · Tả Tháp Hữu Belvedere |
| 7 | **Thiên Hành Phủ** | `chateau` | 130 × 110 | **14.300** | 5 tầng | Nhà Khách (3F) | **7F Tháp Chuông** | 74 | Móng Ngựa Minh Đường · Song Thêu Hậu Viên · Tả Donjon Hữu Vọng Đình |
| 8 | **Huyền Thủy Phủ** | `giangnam` | 136 × 108 | **14.688** | 4 tầng | Đông Sương (3F), Tây Sương (3F) | **7F Vọng Tiên Lâu** | 88 | Nhị Hồ Khúc Giang · Mượn Cảnh Tháp Đông · Tả Long Sương Hữu Thủy Tạ |
| 9 | **Thanh Tuyền Phủ** | `toigian` | 104 × 96 | **9.984** | 3 tầng | Nhà Khách (2F) | **5F Tháp Kính** | 49 | Nhị Khe Ánh Sáng · Thủy Tiền Hậu Hô Ứng · Tả Lập Phương Hữu Tĩnh Hiên |
| 10 | **Trấn Nhạc Phủ** | `hanok` | 124 × 104 | **12.896** | 3 tầng | Đông Sương (2F), Tây Sương (2F) | **5F Vọng Tiên Lâu** | 63 | Tùng Sơn Madang · Liên Trì Đông Diện · Tả Chung Lâu Hữu Thư Đình |
| 11 | **Cấn Sơn Phủ** | `tudor` | 118 × 102 | **12.036** | 4 tầng | Nhà Khách (3F) | **6F Tháp Chuông** | 65 | Sồi Viên Hậu Chẩm · Đài Phun Knot-Garden Minh Đường · Tả Tháp Đồng Hồ Hữu Nhà Sồi |
| 12 | **Phong Lôi Phủ** | `thai` | 126 × 106 | **13.356** | 4 tầng | Đông Sương (2F) | **6F Vọng Tiên Lâu** | 58 | Nhị Thềm Liên Hoa · Bảo Tháp Thanh Long · Sala Bạch Hổ Khí Hòa |
| 13 | **Thanh Long Phủ** | `nhietdoi` | 114 × 100 | **11.400** | 4 tầng | Nhà Khách (2F) | **5F Tháp Kính** | 56 | Đa Thụ Hậu Chẩm · Song Trì Hạ Nhiệt · Lối Gỗ Xuyên Tán Thanh Khí |
| 14 | **Thanh Phong Phủ** | `mughal` | 140 × 110 | **15.400** | 4 tầng | Đông Sương (3F) | **7F Tháp Minaret** | 67 | Tứ Phân Charbagh · Lục Cừ Tụ Thủy · Tả Minaret Hữu Chhatri |
| 15 | **Bách Thảo Phủ** | `bali` | 120 × 102 | **12.240** | 3 tầng | Đông Sương (2F) | **6F Vọng Tiên Lâu** | 51 | Tam Sân Natah · Khúc Lộ Aling-Aling · Tả Bảo Tháp Meru Hữu Bale Bengong |

### 240 Biệt Thự Ngoại Thành (`h = 16..255`)
- **240/240 chữ ký bố cục độc bản** (`site.signature` không trùng bất kỳ lô nào trong tổng 256 căn).
- Đa tầng thật (2–3 tầng), có cầu thang bộ + Cổng dịch chuyển tầng + bàn bản vẽ kiến trúc + chậu/đèn tiểu cảnh riêng theo phong cách lô (`nhavuon`, `giangnam`, `nhatban`, `hanok`, `phap`, `diatrunghai`, `nhietdoi`, `toigian`).

---

## 2. Tài Nguyên 3D Blender 5.2.4 PBR (Bake + Meshopt + WebP)

Cả hai gói GLB đều được dựng thủ công bằng Python BMesh trong Blender 5.2.4 headless (cạnh bo vát, pháp tuyến ngoài chuẩn, tâm đáy `y = 0`), bake PBR (`Color + ORM + Normal`), tối ưu bằng `@gltf-transform` (`KHR_mesh_quantization` + `EXT_meshopt_compression` + `EXT_texture_webp`), kiểm tra trực quan từng mẫu bằng render đa góc & kiểm chuẩn `glb_audit.mjs`:

### 2.1. Cấu kiện Kiến Trúc — `public/models/estate-fixtures.glb` (`0,81 MB`, ĐẠT `glb_audit.mjs`)
- **12 cấu kiện** dùng chung **1 vật liệu** (`estate_fixtures_baked_PBR`, 3 bản đồ WebP 1024×1024, 18.584 tam giác tổng):
  - `estate_portal_0..2`: 3 Cổng Dịch Chuyển Tầng (Á Đông gỗ son–đá thanh, Âu cổ vòm đá khắc cornice, Đương đại khung travertine–đồng) có bậc ngưỡng đá chống xuyên nền và khung mở thông thủy 100%.
  - `estate_baluster_0..2`: 3 Con tiện lan can cầu thang (sen đá thanh, bình tiện cổ điển, travertine–đồng).
  - `estate_trim_0..2`: 3 Cột ốp kiến trúc góc tường (cột sơn son chữ triện, cột Ionic, trụ travertine khía rãnh).
  - `estate_urn_0..2`: 3 Chậu/lư tiểu cảnh sân vườn rỗng miệng thật (đá thanh, đất nung cổ điển, travertine).

### 2.2. Bộ Nội Thất 12 Chủng Loại × 3 Chế Tác — `public/models/estate-furnishings.glb` (`1,15 MB`, ĐẠT `glb_audit.mjs`)
- **36 món nội thất** (mở rộng từ 27 → 36 món trong khi giảm dung lượng từ `1,35 MB → 1,15 MB` và giảm VRAM từ `24 MB → 8 MB`):
  - **104.154 tam giác tổng** (~2.893 tris/món, chỉ 1–2 draw calls/món), 2 vật liệu (`Estate_SeasonalCraft_PBR` + `Estate_GlowSilk`).
  - **12 chủng loại tương tác & thay thế được**:
    1. `seat` (Ghế tựa — Minh thức móng ngựa / Cổ điển tựa nan / Bauhaus thép uốn) → Ngồi nghỉ hồi Tỉnh/Khí huyết.
    2. `desk` (Án thư — cuốn thư–nghiên–giá bút / bàn thư phòng / bàn hiện đại) → Đọc & chép kinh.
    3. `cabinet` (Tủ lưu vật — có node `Toggle` xoay bản lề thật) → Mở/đóng cánh tủ + âm gỗ.
    4. `bed` (Giường nghỉ — 4 trụ mộng gỗ / giường màn cổ điển / giường thấp đương đại) → Nghỉ ngơi hồi sức mạnh.
    5. `lantern` (Đèn chân — `Estate_GlowSilk` + ánh sáng pool `lights.js`) → Bật/tắt sáng thật.
    6. `vase` (Bình gốm — men ngọc / amphora đất nung / gốm nghệ thuật trắng) → Xoay ngắm 4 mặt men.
    7. `screen` (Bình phong — 3 cánh gỗ–giấy / khung gỗ gấm / khung đương đại) → Chỉnh góc tụ khí.
    8. `planter` (Chậu cây — bonsai tùng dáng uốn / bình hoa đất nung / chậu đá lá nhiệt đới) → Tưới cây rung tán.
    9. `chime` (Giá chuông — node `Toggle` lắc thật + âm chuông) → Gõ chuông gió ngân vang.
    10. `teatable` (Bàn trà đạo — bàn kháng chân quỳ + ấm chén celadon / bàn bầu dục khay vàng / bàn travertine ấm kyusu) → Pha trà hồi sức.
    11. `altar` (Hương án — Kiều đầu án sơn son + lư đồng + nến sáng `Estate_GlowSilk` / lò sưởi–console cổ điển / án thiền đá travertine) → Thắp tuần hương phát sáng & chuông.
    12. `bookshelf` (Tàng thư giá — Bác cổ giá Á Đông / tủ sách vòm gỗ óc chó / kệ thép đen tần bì) → Rút cổ thư đọc danh ngôn mệnh lý–phong thủy.

---

## 3. Kiến Trúc Đa Tầng, Vật Lý, Cutaway & Tương Tác Trực Tiếp

- **Vỏ ngoại thất & kiểm chuẩn**: Toàn bộ 132 cấu kiện ngoại thất qua `scripts/bietphu-check.mjs` đạt **132/132 ĐẠT, 0 lỗi** (đã sửa đủ 5 tầng `kinh`, 4 tầng `nhietdoi`, tháp 5 tầng `hue` & `hanok`, tối ưu LOD `chateau`/`tudor`/`mughal`/`cungdinh`).
- **Tháp vào được thật**: `mansions.js` thay OBB đặc của tháp bằng 4 vách bao rỗng có cửa mở 2,4 m mặt `+z` và bệ nền `0,54 m`; `estate-levels.js` nối thẳng `estateTowerLevels` (5–7 tầng cầu thang chữ U + chiếu nghỉ + Cổng dịch chuyển + nội thất từng tầng).
- **Đăng ký vật lý động & không rò rỉ**: `mansion3d.js` gọi `registerEstateFloors(m)` khi người chơi bước vào khuôn viên phủ và tự `dispose()` toàn bộ sàn/thang/vách/nội thất/ánh sáng khi rời khỏi phủ.
- **Cutaway theo hướng camera**: `render3d.js` truyền `cam.yaw` vào `mansionsB.update(...)`, biến đổi sang hệ tọa độ cục bộ tòa nhà (`sin(camYaw - tot), cos(camYaw - tot)`) để luôn cắt đúng mặt tường phía trước camera (dù nhà xoay hay phủ xoay theo bát giác Ngoại Thành).
- **Lọc trạm tương tác theo cao độ (`floorY ± floorTol`)**: `world.js` (`nearestStation`, `stationAt`) và `rooms.js` (`openSpotNear`) lọc cao độ trước khi chọn điểm gần nhất (`floorTol = 1,55 m`), bảo đảm đứng ở tầng nào chỉ mở đúng Cổng dịch chuyển / đồ nội thất của tầng đó.
- **Tương tác & thay thế toàn diện (`main.js`, `estate-walk-ui.js`, `shop-ui.js`)**:
  - **Cổng dịch chuyển tầng (`est_lift`)**: Mở bảng chọn tức thì mọi tầng của Chính Đường, Sương Điện, Nhà Khách, Tháp & Biệt Thự.
  - **Đồ nội thất (`est_prop`)**: Thao tác 3D thật + đổi 3 phong cách chế tác + **Thay thế sang chủng loại đồ tương thích khác** + cất/đặt lại (chủ phủ lưu bền vào `own.opts` + `own.slotKinds`; khách tham quan dùng thử trực tiếp trên cảnh 3D mà không ảnh hưởng dữ liệu máy chủ).
  - **Tiểu cảnh tương tác**: Bàn Bản Vẽ Kiến Trúc (`est_plan`), Đình/Thủy Tạ thưởng trà (`est_pav`), Mặt nước Minh Đường gợn sóng (`est_water`), Đèn sân vườn bật/tắt từng cây (`est_lantern`).
  - **Hồ sơ Kiến Trúc Sư (`estatePlanBody`)**: Tổng mặt bằng lô + nút bật/tắt **🧭 Lớp Phong Thủy Cách Cục** (Huyền Vũ, Minh Đường, Thanh Long, Bạch Hổ, mũi tên Khí Mạch) + Mặt bằng từng tầng (đủ 12 loại đồ) + Mặt cắt đứng đúng tỷ lệ; truy cập cả từ tiền sân lẫn nút **📐 Bản vẽ** ngay trên sàn bất động sản (`shop-ui.js`).

---

## 4. Kết Quả Kiểm Thử Tự Động & Kiểm Định 3D Thực Tế (Số Đo Thật)

### 4.1. Bộ Kiểm Thử Tự Động & Tài Nguyên
| Bộ kiểm thử | Kết quả | Nội dung kiểm chứng |
|---|---|---|
| `node scripts/test-estate-aaa-full.mjs` | **8/8 ĐẠT** | 16/16 Biệt Phủ mở rộng (`9.984–16.128 m²`, 0 chồng lấn OBB), 256/256 độc bản, 16/16 chuẩn Phong Thủy, leo thang bộ `moveFree` lên/xuống toàn bộ 16/16 Tháp (5–7 tầng) + Chính Đường + Sương Điện, phân tầng `nearestStation` chính xác, đủ 12 chủng loại nội thất tương tác/thay thế, 9 Tiên Phủ nguyên vẹn, **đồng bộ máy chủ `est_save.k` (`slotKinds`) + Durable Object `worker/estate.js` + `TownShard.estate`** |
| `node scripts/test-game-mansion.mjs` | **8/8 ĐẠT** | Khớp Ngoại Thành, 0 đè đường/nhà phố/tường thành, 16/16 Phong Thủy, đi bộ cổng → nhà/sân/cầu, NPC phủ |
| `node scripts/test-game-estate.mjs` | **10/10 ĐẠT** | Sổ nhà đất 292 căn, giá, bố cục, phong thủy, giao thức `est_*` |
| `node scripts/test-game-estate-upgrade.mjs` | **13/13 ĐẠT** | 256 căn đi bộ thật A* `moveFree` leo lên đỉnh & xuống cổng, tương thích bản lưu legacy |
| `node scripts/test-quan-room-harden.mjs` | **7/7 ĐẠT** | Bảo vệ Durable Object `TownShard` / `Estate` khi lưu trữ lỗi |
| `npm run test:game` | **27/27 bộ ĐẠT** | Toàn bộ lõi game không hồi quy |
| `scripts/bietphu-check.mjs` | **132/132 ĐẠT (0 lỗi)** | Toàn bộ 132 cấu kiện ngoại thất đạt ngân sách tam giác, sàn thông thủy và chiều cao |
| `glb_audit.mjs` (`estate-fixtures.glb`) | **ĐẠT** | `0,81 MB`, 18.584 tris, 12 mesh, 1 material, `meshopt + quantize + WebP` |
| `glb_audit.mjs` (`estate-furnishings.glb`) | **ĐẠT** | `1,15 MB`, 104.154 tris, 36 props (12 loại × 3 chế tác), 2 materials, `8 MB VRAM` |

### 4.2. Kiểm Định Trực Tiếp Trong Game 3D (Playwright Chromium `1280×720`, `QUALITY=high`, `0 lỗi JS/HTTP`)
Toàn bộ 23 ảnh chụp thực tế trong game tại `output/estate-aaa/live-qa/` (Đợt 1: 15 ảnh) và `output/estate-aaa/live-qa-wave2/` (Đợt 2: 8 ảnh) đã được kiểm tra trực quan từng ảnh (`read_file`):
- **Ngoại cảnh & tiểu cảnh mở rộng**: `01-cungdinh-exterior.png`, `02-chateau-exterior.png`, `03-kinh-exterior.png`, `04-mughal-exterior.png`, `05-villa-exterior.png`, `w2-08-courtyard-night-lanterns.png` (đèn sân vườn ban đêm + tương tác Đình, Nước Minh Đường, Bàn Bản Vẽ, Đèn bật/tắt).
- **Nội thất đa tầng 3 đại hệ & Biệt Thự 3 tầng**:
  - **Á Đông (`h=0`)**: `w2-01-asian-main-day.png`, `w2-02-asian-main-night.png` (thảm gấm son viền vàng + bát giác, chiếu sáng đa điểm 3 nguồn `lights.js` đều cả sảnh 48 m), `w2-07-live-stair-climb-floor2.png` (leo thang bộ thật `moveFree` lên tầng 2 `5,7 m` trong game 3D, trời mở thoáng sạch không vướng tấm ban công), `09-tower-floor4.png` (Tháp 7 tầng Vọng Tiên Lâu).
  - **Âu Cổ (`h=7` Château)**: `w2-03-western-chateau-interior.png` (Cổng vòm đá `estate_portal_1`, cột Ionic `estate_trim_1`, con tiện bình đá `estate_baluster_1`, thảm Aubusson xanh đậm viền kem vàng, đồ gỗ óc chó).
  - **Đương Đại (`h=5` Kính)**: `w2-04-modern-kinh-interior.png` (Cổng travertine–đồng `estate_portal_2` sáng xanh ngọc, cột khía `estate_trim_2`, thảm hình học travertine–than, nội thất Bauhaus).
  - **Biệt Thự 3 tầng (`h=16`)**: `w2-05-villa-interior-floor1.png` & `w2-06-villa-interior-floor3.png` (tầng 1 `Hiên vòm` → dịch chuyển Cổng tầng lên tầng 3 `Phòng ăn nắng` `7,2 m`).
- **Tương tác, thay thế 3D & Hồ sơ Kiến Trúc Sư**: `07-lift-portal-ui.png`, `10..12-prop-*.png` (Hương án → thắp hương → đổi trực tiếp sang Ghế tựa Âu cổ trên 3D), `13..15-blueprint-*.png` (Tổng mặt bằng + Lớp Phong Thủy, Mặt bằng tầng, Mặt đứng tỷ lệ thực).

### 4.3. Số Đo Hiệu Năng Thực Tế — Trước & Sau Tối Ưu Đợt 2 (Headless Chromium D3D11 `1280×720`, mức `high`)
| Kịch bản đo | FPS | p50 (ms) | p95 (ms) | Draw Calls | Tam giác cảnh | Geometries | Textures | JS Heap (MB) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Chính Đường Chu Tước Phủ tầng 1 (**Trước tối ưu Đợt 2**) | 19 | 50,0 | 66,7 | 1.871 | 4.101.201 | 2.752 | 489 | 905 |
| Chính Đường Chu Tước Phủ tầng 1 (**Sau tối ưu Đợt 2**) | **30** (`+58%`) | **33,3** | **50,0** | **558 (`-70,2%`)** | **2.108.527 (`-48,6%`)** | **2.195** | **388** | **905** |
| Chính Đường Thiên Hành Phủ Château (`h=7`) | **28** | 33,4 | 50,0 | **366** | 2.221.883 | 2.361 | 429 | **905** |
| Chính Đường Minh Nguyệt Phủ Kính (`h=5`) | **29** | 33,4 | 50,0 | **495** | 2.322.943 | 2.426 | 454 | **905** |
| Biệt Thự 3 tầng Hải Vân Uyển (`h=16`) | **31** | 33,3 | 50,0 | **387** | 2.322.638 | 2.459 | 463 | **905** |
| Sau khi chuyển qua toàn bộ 4 phủ & biệt thự | **33** | 33,3 | 33,4 | **361** | 2.343.858 | 2.458 | 463 | **905** (0 MB rò rỉ) |

### 4.4. Đồng Bộ Máy Chủ Vĩnh Viễn Cho Đổi Chủng Loại Nội Thất (`est_save.k`)
- **Mã hóa gọn (`src/game/estate-decor.js`)**: `encodeEstateKinds` / `decodeEstateKinds` / `validEstateKinds` mã hóa `{ [slotIndex]: kind }` thành chuỗi `k<idx><a..l>,...` (`≤ 512` ký tự, 12 mã loại `a..l`), giữ nguyên hoàn toàn `est_save.o` (`p... ≤ 64` ký tự) tương thích 100% với bản lưu và test cũ.
- **Giao thức & Cloudflare Durable Object (`protocol.js`, `worker/estate.js`, `worker/quan-room.js`, `net.js`, `main.js`)**: xác thực `k` chỉ cho căn trong thành (`h < 256`), lưu bền vào KV `h:<h>` cạnh `o`, trả về qua `est_get` để cả chủ phủ lẫn khách tham quan thấy đúng món đồ đã thay thế trên cảnh 3D.


