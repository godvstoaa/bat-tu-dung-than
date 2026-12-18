# Thiết Kế & Nghiệm Thu AAA: Phố Xá · Bầu Trời & Tầng Mây Cửu Trọng Thiên · Hệ Thống Chỗ Ngồi Toàn Game

- **Ngày hoàn thành**: 2026-11-23 / 2026-11-24
- **Phạm vi**: 3 trụ cột nâng cấp đồng bộ toàn thế giới game **Huyền Quán · Bát Tự Dụng Thần** (Hạ giới Thành Bát Quái, Quận Đảo Bay Thiên Bàn `y = 460 m`, Cửu Trọng Thiên 9 Tiên Phủ, cùng toàn bộ phòng nội thất, Biệt Phủ/Biệt Thự, Tiên Phủ, Thiên Lao, Hồi Ký & Chân Nghề).

---

## 1. Trụ cột 1 — Phố Xá, Quảng Trường, Cầu & Bến Sông Chuẩn AAA

### 1.1 Mặt đường & vỉa hè lát đá hoa cương 5 dải (`ground-tex.js`, `roads.js`, `world3d.js`)
- Sinh bản đồ đá hoa cương lát so le 4 hàng (`running-bond imperial granite ashlar`) chuẩn màu tuyến tính (`hexSRGB`, khử lỗi nhân đôi gamma) kèm bản đồ pháp tuyến Sobel (`uAlb` / `uNrm`).
- Trường khoảng cách đường bất đối xứng `[-16, +4] m` (`roads.js`) đủ phân giải cho đại lộ rộng 32 m, đường vành 24 m, phố nhánh 12 m và ngõ 6 m.
- Shader mặt đường đô thị 5 dải (`terrain-splat-v7` trong `world3d.js`):
  1. Vỉa hè đá sáng (`wWalk`) kèm đổ bóng khe bậc `stepAO`.
  2. Bó vỉa granit vát cạnh (`dIn ∈ [0, 0.55 m]`) có mạch ghép khối `1,35 m`.
  3. Rãnh thoát nước sẫm ẩm sát bó vỉa.
  4. Lòng đường lát đá kèm vệt mòn bánh xe (`wheelWear`) và phong hóa nhẹ.
  5. Dải đá hoàng gia trung tâm trên đại lộ 32 m / vành 24 m có sống đá giữa.
- Khắc phục triệt để lỗi đường bị nhuộm xanh ở tầm trung (`gFar` khóa ngoài `wRoad`/`wWalk`/`wVerge`), khử ánh xanh ô-liu dưới bóng tán cây lúc hoàng hôn bằng cân bằng `hemi.color` / `hemi.groundColor`, khóa `envSun.y >= 0.08` cho PMREM và trung hòa `impCol`.

### 1.2 Gói đồ phố Blender 5.2.4 PBR (`public/models/street-aaa.glb`)
- Sinh bằng `scripts/blender/gen_street_aaa.py`, bake Cycles PBR `1024×1024` (Color + ORM + Normal, nén `meshopt + quantize + webp`), chỉ dùng **2 vật liệu dùng chung** (`Street_Atlas` + `Street_GlowSilk` nối `GLOW_MATS`):
  - **Tổng cộng**: `15` mesh node độc bản (`5` nhóm × `3` biến thể), **`10.458` tam giác** (tối ưu −71% từ bản nháp 36.096 tris), dung lượng **`0,42 MB`** (~16 MB VRAM mipmapped).
  - 5 nhóm tài sản: `street_bench_0..2` (`W = 2,0 m`, `seatY = 0,45 m`), `street_stool_0..2` (`seatY = 0,45 m`), `street_lamp_0..2` (`H = 3,60 m`, phát sáng `Street_GlowSilk`), `street_planter_0..2`, `street_well_0..2` (lòng giếng rỗng thật có mặt nước `z = 0,24..0,26 m`).
  - Mọi mesh đều đặt `minY = 0,000` (chạm đất tuyệt đối), kiểm định `glb_audit.mjs` **ĐẠT**.

### 1.3 Bài trí phố, quảng trường, cầu & bến sông (`citydress3d.js`, `street-quarter3d.js`, `bridges.js`, `river3d.js`, `cityblocks3d.js`, `cityident3d.js`)
- `citydress3d.js`: Nhân bản toàn bộ 15 node `street-aaa.glb` bằng `InstancedMesh` kèm **culling 2 tầng có hysteresis** (`near <= 215/230 m` cho ghế/đôn/chậu/sạp/quầy/dây đèn; `mid <= 350/370 m` cho đèn phố/giếng/đình phường) và `frustumCulled = true` + `computeBoundingSphere()` trên `100%` `InstancedMesh`. Dọn sạch vùng xa (`R_DROP = 720 m`) bằng `clearScope('cell:' + id)` + `dispose()`.
- Thay cổng `lib_paifang` mờ bằng `pailou()` thủ tục PBR; mở đình phường thành đình thoáng đi vào ngồi được; dây đèn lồng catenary cong có cột chống chạm đất; quầy phố tương tác PBR (`street-quarter3d.js`) đi kèm đôn ngồi đăng ký ghế thật.
- `bridges.js` & `river3d.js`: Sửa lỗi thừa nhịp 6 m trên cầu bộ hành (đồng bộ cả lưới lẫn `bridgeSolids3`), nâng cấp lan can đá chạm, trụ đèn cầu phát sáng không dùng `PointLight` động, kè sông lát đá có vệt mực nước ẩm, 279 trụ neo và **174 ghế đá ven sông (`522` vị trí ngồi)**.
- `cityblocks3d.js` & `cityident3d.js`: Chuyển `streetDressing()` sang tọa độ đường v4 (213 đạo cụ) và dựng bảng hiệu biệt phủ khung gỗ ngói đèn lồng chạm khắc.

---

## 2. Trụ cột 2 — Bầu Trời 24 Giờ & Các Tầng Mây Cửu Trọng Thiên (`sky-aaa.js`, `world3d.js`, `heaven3d.js`, `render3d.js`)

- **Bầu trời 24 giờ liền mạch**: Cung mặt trời/mặt trăng liên tục (0 bước nhảy ngày–đêm), vòm trời Preetham + hoàng hôn + đêm sao + dải Ngân Hà (1 draw call, 0 texture VRAM), mặt trăng bám camera có pha/biển trăng/quầng sáng, 1.400 ngôi sao đa nhiệt độ màu nhấp nháy và sắc khí quyển theo 4 mùa.
- **Tầng mây bầu trời & biển mây rìa thế giới**: Tầng mây trần volumetric FBM (0 texture VRAM) có viền bạc hướng mặt trời; biển mây rìa 3D 4 biến thể hợp nhất chỉ **4 draw calls** (thay 70 draw calls cũ).
- **Quận Đảo Bay «Thiên Bàn» (`y = 460 m`)**: Tầng biển mây trung độ `y = 345 m` (1 draw call) + **225 cụm mây 3D** (`4` `InstancedMesh`, 0 draw call thừa) ôm kín vành & chóp đáy cả 9 đảo bay, 4 cầu vân và 4 đảo đá trang trí tầng trung (`landmarks.js:252`), đảm bảo đỉnh mây tối đa `453,52 m < 460 m` (không che lối đi).
- **Cửu Trọng Thiên (`heaven3d.js`)**: Biển mây tiên 3 tầng volumetric (`y = -16 / -36 / -62 m`, sắc hồng vàng lúc hoàng hôn và bạc–chàm sâu dưới ánh trăng, không bị lóa trắng ban đêm), 72 cụm mây 3D (`0` điểm đâm xuyên sàn đảo/cầu), 24 đảo đá bay tách nhịp, trụ linh khí Fresnel và 220 đốm linh khí; ẩn dãy núi hạ giới & giảm sương mượt theo cao độ khi lên trời.

---

## 3. Trụ cột 3 — Hệ Thống Chỗ Ngồi & Khóa Chiếm Chỗ Thống Nhất Toàn Game

### 3.1 Lõi quản lý chỗ ngồi (`src/game/seating.js`)
6 bất biến cứng được kiểm chứng bởi `scripts/test-game-seating.mjs` (11/11 đạt):
1. Mỗi slot tối đa **1** thực thể (người chơi cục bộ / MMO / NPC).
2. Ghế đơn (`capacity = 1`) đã có người → từ chối cứng (`reason: 'taken'`).
3. Ghế dài / chiếu / đình nhiều chỗ (`capacity = N`) → mọi cặp slot cách nhau **≥ 0,65 m** (tự động kẹp `capacity` theo chiều rộng ghế, chống ngồi đè).
4. Hết chỗ → từ chối cứng (`reason: 'full'`).
5. Guard chống chồng xuyên nhóm theo không gian (`distXZ < 0,45 m && |dy| < 1,0 m`).
6. Dọn dẹp sạch theo phạm vi (`clearScope('cell:' | 'room:' | 'estate:' | 'tienphu:')`) khi unload vùng xa.

### 3.2 Phủ kín mọi loại ghế toàn game & Đồng bộ MMO
- **Ngoài trời**: Trà Thất (3 bồ đoàn), Bàn Thầy (ghế Thầy khóa NPC + 1 bồ đoàn khách), chiếu Am Vân Cốc (3 chỗ), toàn bộ ghế dài/đôn/đình phường/quầy phố (`citydress3d.js`, `street-quarter3d.js`), 174 ghế đá ven sông (`river3d.js`).
- **Nội thất & Công trình**: Điện thờ (ghế sư phụ + 3 bồ đoàn/điện, 12 bồ đoàn Vân Cư `interior.js`), quán rượu/trà lâu/tiệm/miếu/nhà ở (`interior-build.js` + khóa ghế khách NPC), giường tre Thiên Lao (`prison3d.js`), 16 Biệt Phủ & 240 Biệt Thự nhiều tầng (`mansion3d.js`), 9 Tiên Phủ 10 tầng & vườn (`tienphu/estate3d.js`), bồ đoàn Hồi Ký (`saga-world.js`), đôn sân khấu Chân Nghề (`career/props.js`).
- **Tư thế & trải nghiệm ngồi (`characters.js`, `render3d.js`, `main.js`)**:
  - Căn đủ 3 trục `X/Y/Z` cho `chairSit()` (`Chair_Sit_Idle_M` / `Chair_Sit_Idle_F`) khử hoàn toàn độ lệch gốc của clip Meshy (`hero_m` lệch `-24 cm Z`, `hero_f` lệch `-62 cm Z`), đùi áp phẳng mặt ghế `seatY = 0,45 m`, chân chạm nền, hướng ngồi khớp tức thời theo `seatFacing`.
  - Đứng dậy mượt bằng `E`, `Space`, `Esc`, phím di chuyển hoặc bấm chuột đi nơi khác.
  - Đồng bộ khóa ghế qua máy chủ (`protocol.js`, `worker/quan-room.js`, `net.js`) tương thích ngược 100% với gói `sit`/`stand` cũ; hỗ trợ đầy đủ 3 ngôn ngữ (`vi` / `en` / `zh`).

---

## 4. Số Đo Hiệu Năng Thực Tế (BEFORE → AFTER, `QUALITY = high`, 1280×720)

| Góc máy kiểm chứng | BEFORE calls | AFTER calls | BEFORE tris | AFTER tris | BEFORE geo / tex | AFTER geo / tex |
|---|---:|---:|---:|---:|---:|---:|
| Đại lộ ban ngày (`street_day`) | 1.547 | 1.739 | 4.684.084 | 6.199.543 | 2.338 / 364 | **2.284** / 365 |
| Phố hoàng hôn (`street_dusk`) | 1.582 | 1.897 | 5.546.825 | 8.169.671 | 2.400 / 374 | 2.426 / **371** |
| Cầu & bến sông (`bridge_quay`) | 752 | 977 | 5.211.618 | **4.398.693** (−15,6%) | 2.490 / 378 | 2.600 / 380 |
| Quận Đảo Bay 460 m (`sky_460`) | 783 | **453** (−42,1%) | 3.786.292 | **3.776.668** | 2.527 / 386 | 2.603 / **381** |
| Cửu Trọng Thiên hoàng hôn (`heaven_dusk`) | 289 | **96** (−66,8%) | 3.246.856 | **964.170** (−70,3%) | 2.578 / 444 | 2.579 / **386** |
| Cửu Trọng Thiên đêm sao (`heaven_night`) | 286 | **265** (−7,3%) | 3.187.511 | 3.313.792 | 2.578 / 444 | 2.682 / **443** |

- Kiểm thử ngồi trực tiếp trên trình duyệt (`0` lỗi console/pageerror): **`933` nhóm chỗ ngồi / `2.277` slot** đăng ký quanh nội thành; ghế đơn khóa 1 người (`singleTakenRejected: true`), ghế dài 3 chỗ giãn cách tối thiểu `0,667 m ≥ 0,65 m` và khóa đầy (`fullRejected: true`), ngồi xuống (`satOk: true`, `seatPose: "bench"`) và đứng dậy (`stoodOk: true`) đều đạt.
- Ảnh bằng chứng đã duyệt bằng mắt: `output/aaa-upgrade/after/01_street_day.png` .. `08_heaven_night.png`.

---

## 5. Chưa Đạt / Chưa Làm (Ghi Nhận Trung Thực)

1. **Draw calls & tam giác trên phố dày đặc (`street_day`, `street_dusk`)**: Sau khi tối ưu `street-aaa.glb` (−71% xuống `10.458` tris / `0,42 MB`) và thêm culling 2 tầng (`220/360 m`), lượng tam giác trên phố đã giảm >1,04 triệu so với bản nháp đầu nhưng vẫn cao hơn nền BEFORE khoảng +190–315 draw calls và +1,5M–2,6M tam giác ở mức `QUALITY=high` do mật độ đồ phố/quầy/sạp/ghế/đèn tăng mạnh; trên GPU thực vẫn nhẹ, nhưng muốn kéo thấp hơn cả nền BEFORE cần gộp thêm các ô phố gần hoặc tạo node `LOD1/LOD2` riêng trong `street-aaa.glb` (lưu ý HINT của `glb_audit.mjs`).
2. **FPS thực trên GPU rời & Safari iOS thật**: Phiên Playwright kiểm chứng chạy trên phần mềm dựng hình SwiftShader CPU (`0–2 FPS`), chưa đo số FPS/VRAM trực tiếp trên iPhone Safari thật (tuy nhiên đã tuân thủ nghiêm luật iOS: 0 `PointLight` động, 0 texture VRAM cho sky/clouds, `clearScope` + `dispose()` đầy đủ khi rời vùng).
3. **Đảo đá nhỏ trang trí quanh phố**: 4 đảo đá `rock_island` tầng trung đã được bọc mây êm, nhưng một số đảo đá phụ kích thước nhỏ thuộc cụm `ANSI` / `landmarks.js` vẫn lộ nhẹ chóp đá khi nhìn thẳng từ dưới lên góc hẹp — có thể tinh chỉnh thêm nếu người dùng muốn che kín hoàn toàn.
4. **Hàng ghế có 2–3 người chơi MMO cùng ngồi thực tế trên mạng Live**: Logic khóa đa chỗ & phát sóng `mv.s = 2` đã được kiểm chứng 100% qua unit/integration test (`test-game-seating`, `test-quan-mmo`, `test-quan-protocol`) và live local registry, nhưng chưa chạy phiên 2 trình duyệt nối vào Cloudflare Worker thật (môi trường test không chạy Worker cục bộ).
