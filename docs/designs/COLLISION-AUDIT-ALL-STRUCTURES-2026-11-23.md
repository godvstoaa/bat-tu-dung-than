# Báo Cáo Thiết Kế Kiến Trúc & Kiểm Toán Va Chạm Toàn Bộ Công Trình — 2026-11-23

- **Ngày hoàn tất**: 2026-11-23
- **Phạm vi**: Toàn bộ **11 vùng thế giới** + engine va chạm lõi (`obstacles.js`, `collide.js`, `motion.js`, `world.js`, `main.js`), bao phủ từ Sơn Môn, Nội Thành Bát Quái, Ngoại Thành (`17.528` nhà phố, `1.304` quầy nghề, `17` quảng trường, `8` cổng Ngoại Thành, `3` Thủy Môn), `5` cầu sông Huyền Hà, `9` Đảo Bay Thiên Bàn (`y = 460 m`), `16` Biệt Phủ + `240` Biệt Thự (`4.042` đồ nội thất, `1.376` tiểu cảnh, `16` tháp 5–7 tầng), Cửu Trọng Thiên & `9` Tiên Phủ, Thiên Lao/Khoáng Sơn/Mỏ Dân Sự cho tới toàn bộ `8.618` phòng nội thất.
- **Mục tiêu đạt được**: **0 lỗi va chạm** trên kiểm toán tĩnh từng công trình một (`27.842/27.842 PASS`), **89/89 PASS** kiểm định di chuyển 3D trực tiếp trong Chromium (`QUALITY=high`), không hồi quy trên toàn bộ `29/29` bộ `npm run test:game` và `132/132` `bietphu-check.mjs`.

---

## 1. Phân Tích Nguyên Nhân Gốc (Engine Lõi & 11 Vùng Bản Đồ)

| Phân hệ / Vùng | File liên quan | Nguyên nhân gốc gây đi xuyên hoặc kẹt vô hình |
|---|---|---|
| **Engine va chạm lõi** | `obstacles.js`, `collide.js`, `motion.js`, `world.js`, `main.js` | 1. `setTrunkSolids()` ghi/xóa trực tiếp vào bitset `solid`, vô tình đục rỗng ô tường nhà của `addFootprint`.<br>2. `world.js:blockedAt()` trả `false` ngay khi điểm nằm trên `platformTop` và không xét `y3` → mọi cột, tường, lan can trên thềm/cầu/đảo bay/tầng trên bị bỏ qua khi `walkTo` và A\*.<br>3. `BODY` chỉ có 5 điểm (tâm + 4 trục) nên lọt góc 45° qua tường xoay; `circles` và `estateBuckets` bỏ qua bán kính vai `0,3 m`; `actors` không lọc cao độ `y` giữa các tầng.<br>4. `MOVE_STEP = 0,3 m` lớn hơn mặt bậc thang `0,247 m` nên tự chặn khi chạy nhanh lên thang; leo bám VIP không kiểm tra trần nhà (`estateCeilingAt`) nên leo xuyên sàn tầng trên.<br>5. `walkTo` / phòng nội thất (`inRooms`) di chuyển một bước lớn không sub-step nên đâm xuyên tường mỏng `0,2 m`.<br>6. `collide.js` gom cả nhóm `InstancedMesh` vào một `addTall` AABB khổng lồ (~300×300 m) và `razeFootprint` xóa nhầm ô tường kề. |
| **1. Sơn Môn Courtyard** | `court.js`, `sect.js`, `models.js` | `masterDais` chỉ có sàn nền, thiếu collider 6 cột, bình phong `6,2 m` và 2 giá cuốn; `teaPavilion` lệch Bắc `1,55 m` so với mesh; `an0/an1/an2` sinh hộp đặc ma tại điểm NPC đứng; `COURT.gateS/N` quá hẹp nên tường bao bịt kín 2 vòm phụ của Sơn Môn và Hậu Môn. |
| **2. LifePlaces & Biển Chiêu Công** | `lifeplaces.js`, `lifeplaces3d.js`, `render3d.js` | `lifeplaces3d.js` đảo ngược dấu hàm `keep` trên `bq_inn` khiến ~98% Liêu Xá đi xuyên qua được; Quầy Cơm & Giếng thiếu OBB/chiều cao đồng bộ; `jobSigns` (biển Chiêu Công) không có collider. |
| **3. Nội Thành Bát Quái** | `batquai3d.js`, `archcity/citywall.js`, `landmarks.js` | `batquai3d.js` gọi `addFootprint` cho cả cụm 13 `lib_courtyard` (mất collider khi đổi LOD & sinh hộp `addTall` khổng lồ); 8 giác lâu dùng hình tròn `r = 8,5 m` hở 4 góc đá `2,8 m`; 18 vòm phụ cổng thành bị chân đá & tường thành bịt kín; đình mở bị đổ đặc kín ruột thay vì chỉ cột/lan can. |
| **4. Ngoại Thành & `citydress3d`** | `cityblocks3d.js`, `citydress3d.js`, `street-quarter3d.js`, `archcity/citywall.js`, `archcity/gates.js` | 3 Thủy Môn bị `addSolidSegment` của tường thành chạy xuyên qua mặt nước tạo tường vô hình; 8 cổng Ngoại Thành bịt vòm phụ; `17.528` nhà phố (`17.373` Ngoại Thành + `155` Nội Thành) dùng kích thước lô thay vì kích thước mesh thật (lệch trước/sau theo `sh`); `citydress3d` để trống collider cho ~2.100 sạp/mái hiên trước tiệm, cổng bài lâu phường (`pailou`), đèn vườn, ghế/đôn, thùng/xe đẩy (`r=0,5 m` vs `1,9 m`) và dùng hình tròn thô cho đình `14 m`/tháp chợ `30 m`; 1.304 quầy nghề thiếu OBB đồng bộ `KIOSK`. |
| **5. Địa danh Ngoại Thành & 6 Tông Môn (`terrace()`)** | `landmarks.js` | `terrace()` chỉ đặt 1 nền cho kích thước đáy tầng 1, không tạo bậc nền cho cầu thang chính diện (`step = 0,9 m > STEP_UP`), thiếu chiếu nghỉ nối tầng trên và thiếu thành bậc (cheek walls) hai bên nên người chơi đi trên không ở mép tầng 2–3 hoặc kẹt chân thang. |
| **6. 5 Cầu Huyền Hà, Kè & 4 Bến Thuyền** | `bridges.js`, `river3d.js`, `landmarks.js` | Lan can hai bên cầu, đình giữa cầu, 10 lầu đầu cầu (hoặc 4 trụ đá cầu bộ 6 m), mặt đứng tường kè sông và cọc/ghế bến thuyền đều có 0 collider → đi xuyên đình/lầu cầu hoặc bước thẳng rơi xuống sông. |
| **7. 9 Đảo Bay Thiên Bàn (`y = 460 m`)** | `landmarks.js`, `obstacles.js` | 100% công trình trên cả 9 đảo (`sky_palace`, `lib_dien_dai`, `lib_nam_mon`, `lib_lau_cac`, `lib_thien_dan`, `lib_tieu_quan`, `tea_pavilion`, tảng đá, biển tên), vòng lan can mép đảo và lan can 4 cầu vân đều đặt `solid: false` (vì sợ đổ bóng va chạm 2D xuống thành phố `y = 0`). |
| **8. 16 Biệt Phủ & 240 Biệt Thự** | `mansions.js`, `mansion3d.js`, `estate-level-physics.js`, `estate-tower-levels.js`, `archcity/est-*.js` | 256 cổng phủ/biệt thự, 16 đình vườn, 4.042 ô nội thất mặc định, 1.376 tiểu cảnh vườn (256 bàn bản vẽ + 576 đèn + 544 chậu/đỉnh), 13 lan can cầu ao và các hàng hiên/portico/loggia không có collider; 16 tháp lệch kích thước collider `11×11 m` so với mesh vỏ ngoài; vách 2D tầng 0 và nội thất rò cao độ lên tầng 2–7. |
| **9. Cửu Trọng Thiên & 9 Tiên Phủ** | `heaven.js`, `heaven3d.js`, `tienphu/estate3d.js` | Bài lâu Thiên Thê, 2 trụ Nam Thiên Môn, 4 đèn đá quảng trường, 18 bậc ngọc xoắn, 4 tượng sư tử đá GLB (`trunghoa`, nằm ngoài nhóm `solid` đồng bộ) và đèn đá trên đảo giữa hồ (`nhatban`, bị đặt trong `noCol`) thiếu collider. |
| **10. Thiên Lao, Khoáng Sơn & Mỏ Dân Sự** | `prison.js`, `jobplaces.js` | Song sắt 4 buồng giam (cửa giữa cần mở), 4 chòi canh góc, chõng tre, bàn cai ngục, bia luật, 2 lán quản mỏ/đốc công, bàn sổ, giá cuốc, đống quặng, 2 xe goòng và 24 mạch quặng (`14` Khoáng Sơn + `10` Mỏ Dân Sự) đều 0 collider. |
| **11. Toàn Bộ 8.618 Phòng Nội Thất** | `interior.js`, `interior-build.js` | Cả `10` phòng cố định (`6` điện thờ + `4` biệt viện trời) và `8.608` phòng động (15 loại tiệm + `may` + 27 nhà riêng + 21 đền nhỏ) không có 4 vách bao chu vi nên đi xuyên thẳng ra biển mây; bàn lễ `11,8 m` chỉ có 1 vòng tròn `r = 1,2 m`; bình phong tửu lầu (`tuu`) xoay lệch 90° giữa mesh và collider; giá vải tiệm `may`, vò rượu, lò trà, xe goòng lò rèn thiếu collider. |

---

## 2. Các Thay Đổi Kiến Trúc Cốt Lõi

### 2.1. Engine Va Chạm & Di Chuyển (`obstacles.js`, `collide.js`, `motion.js`, `world.js`, `main.js`)
- **Tách lớp `trunkCells` khỏi `solid`**: `setTrunkSolids()` thay toàn bộ `trunkCells = next` (`Set` riêng, kiểm tra giao hình vuông–hình tròn với ô `0,5 m`, chỉ áp dụng khi `y == null || y < 6`), bỏ qua ô đã có trong `solid` → không bao giờ ghi đè hay xóa nhầm tường công trình.
- **Vòng thân người 9 điểm (`BODY`) & bán kính chuẩn**: Mở rộng `BODY` từ 5 điểm lên 9 điểm (`[0,0]`, 4 trục `±0,3 m`, 4 chéo `±0,2121 m`); cộng `BODY_R = 0,3 m` vào kiểm tra `circles`, `exactSolid3At` và `actorAt`; bổ sung đệm `ESTATE_PAD = 0,28 m` (tầm thân) / `0,10 m` (tầm đầu gầm thang) cho `estateBuckets`; lọc cao độ `|a.y - y| <= 1,85 m` cho `actors`.
- **Tách rạch ròi `blocked2D` / `blocked3D` + `onSkyPlatform`**:
  - `blocked2D(x, z, y)` chỉ xét vật cản mặt đất (`solid`, `dyn`, `vox2`, `trunkCells`, `circles`) và trả `false` ngay khi `onSkyPlatform(x, z, y)` đúng (ở độ cao Quận Đảo Bay `y = 460 m`, bỏ hoàn toàn ảnh chiếu 2D của thành phố mặt đất).
  - `blocked3D(x, z, y)` xét toàn bộ vật cản mang khoảng cao thật `[y0, y1]`: `actors` (lọc `y`), `exactSolid3At` (`addExactSolid3` / `addSolid3` / `setRoomSolids3(..., true)`), `s3`/`dyn3`/`vox3`, và mặt dưới sàn/bậc `estateBuckets`.
  - `world.js:blockedAt(x, y, from)` gọi `blocked3D` và `blocked2D` (so sánh `tallTopAt` với `elev + 0,65`) **trước** `platformTop`, đồng thời chặn bước vào bậc cao `> elev + 0,65` hoặc khoảng không vực sâu `elev > heightAt + 3,0`.
- **Khối xoay 3D chính xác (`addExactSolid3` & `addSolid3`)**: Lưu OBB xoay chính xác trong `exact3Buckets` (ô `64 m`), kiểm tra khoảng cách điểm–OBB với `pad = BODY_R` và khoảng cao giao `[y + 0,3, y + 1,75]`, loại bỏ hiện tượng vách mỏng `10–20 cm` phình thành ô `50 cm` khi xoay chéo. `addSolid3` nay ủy quyền trực tiếp sang `addExactSolid3`.
- **Sub-step chống đâm xuyên (`MOVE_STEP = 0,2 m` & `sweepTileMove`)**:
  - `motion.js`: hạ `MOVE_STEP` từ `0,3 m → 0,2 m` (`MOVE_STEPS = 14`, hỗ trợ đến `2,8 m/khung`), thêm trượt dọc tường xoay 45° (`DIAG`), và dùng `estateCeilingAt()` ngăn leo bám VIP hoặc nhảy xuyên trần/gầm cầu.
  - `main.js`: thêm `sweepTileMove(dx, dy, slide)` chia bước `TILE_STEP = 0,125` ô (`0,2 m`) có trượt trục và trượt chéo 45° cho cả `inRooms` (phòng nội thất/Thiên Lao) lẫn toàn bộ đường `walkTo` / A\*.
- **Khung cắt lát (`collide.js`)**: Thêm `fpCellRef` + `preSolid` đếm tham chiếu khi phá/dựng công trình (`razeFootprint`), và `orientedBounds` có giới hạn `TALL_MAX_SPAN = 120 m` để `addTall` ôm chặt đúng góc xoay từng instance thay vì AABB cả cụm.

### 2.2. Kiến Trúc Công Trình Theo 11 Vùng
- **Cổng đa vòm (`archcity/gates.js`, `archcity/citywall.js`, `court.js`, `batquai3d.js`, `cityblocks3d.js`)**: `shanmen()`, `cityGateTower()`, `outerGateTower()` xuất tường minh danh sách `info.arches` và `info.piers`; chân đá `gateBase()` chỉ bọc từng trụ (không chạy băng ngang qua lòng vòm); `stampGatePiers()` + `corridors()` khóa đặc toàn bộ trụ và mở thông suốt 100% vòm chính lẫn vòm phụ (`COURT.gateS = 11`, `gateN = 7,5`; 8 cổng Nội Thành; 8 cổng Ngoại Thành gồm **24 vòm mở & 32 trụ đặc**).
- **3 Thủy Môn (`cityblocks3d.js`, `bridges.js`)**: Dừng đoạn tường `addSolidSegment` tại biên mặt nước, thay bằng thân trụ đá `waterGateBays()` (`addSolidOBB` + `addTall` tới `TOP`) và mũi rẽ nước `addSolidCircle`, đồng thời đặt sàn đỉnh tường `addPlatform(..., TOP, WATER_LEVEL + bays.crown)` để đi bộ phía trên tường mà không hút người bơi ở `y = -1 m`.
- **Nhà phố, quầy nghề & đồ phố (`cityblocks3d.js`, `citydress3d.js`, `street-quarter3d.js`, `batquai3d.js`)**:
  - `17.528` nhà phố (`17.373` Ngoại Thành + `155` Nội Thành) tính OBB đúng kích thước mesh sau `houseScale(h, size)` và độ dịch mặt tiền `sh = max(0, (h.d - actualDepth) / 2)`.
  - `13` nhà sân vườn `lib_courtyard` Nội Thành bỏ `addFootprint` nhóm LOD, chuyển sang OBB xoay + `addTall` cho từng căn; 8 giác lâu Nội Thành dùng OBB xoay `16×16 m` (`ry = atan2(x, z) + π/4`).
  - `1.304` quầy nghề đăng ký OBB theo `KIOSK` (`solidHw`, `solidHd`, `solidZ`, `height`).
  - `citydress3d.js` đồng bộ collider qua `solidO`/`solidC`/`tallAt`/`platAt` cho toàn bộ 17 quảng trường, đình mở `stampOpenPavilion`, tháp chợ (`bq_pagoda` `14,5×17,5 m`, `lib_pagoda_red` `14,0×12,5 m`), bài lâu phường (`pailou` 4 trụ chừa vòm giữa), sạp/mái hiên trước tiệm, ghế dài, đèn đá, chậu cây, xe đẩy/thùng/cột đèn.
- **Nền bậc cấp `terrace()` (`landmarks.js`)**: Gắn `addPlatform` + `markTerraceEdges` riêng theo kích thước thu nhỏ `wL × dL` của từng cấp; thêm chiếu nghỉ nối tầng trên ra đầu thang; chia mỗi bậc `0,9 m` thành 3 bậc nền con `0,30 m` (`< STEP_UP 0,65 m`) kéo chạm đất tự nhiên kèm thành bậc hai bên (`addSolidOBB` + `addTall`).
- **5 Cầu Huyền Hà, kè sông & 4 bến thuyền (`bridges.js`, `river3d.js`, `landmarks.js`)**:
  - `bridgeSolids3(b)` sinh toàn bộ collider `addSolid3` bám dốc `deckTop(b, t)`: lan can trái/phải dọc toàn nhịp `[deckY, deckY + 1,35]`, 8 cột đình giữa cầu và vách/cột 2 lầu đầu cầu (3 cầu đại lộ 30 m, chừa lòng xe giữa thông thoáng), 4 trụ đá góc (2 cầu bộ 6 m), và trụ cầu dưới nước `[-17, deckTop - thick]`.
  - `river3d.js` gắn `addSolid3` cho mặt đứng tường kè sông (`[BED - 1, 0,25]`, chừa cửa bến `r = 4,5 m`), bậc lên xuống bến và cọc/ghế bờ sông.
- **Quận Đảo Bay Thiên Bàn `y = 460 m` (`landmarks.js`)**: Toàn bộ công trình trên đảo chủ & 8 đảo vệ tinh, biển tên, tảng đá trang trí, 9 vòng lan can mép đảo (`skyBalustradeRing`) và lan can 4 cầu vân (`skyBridgeRails`) đều dùng `skySolid` / `skyHollowBox` → `addSolid3(..., SKY_Y - 0,5, SKY_Y + h)`: chặn chắc chắn ở `y = 460 m`, **0 rò xuống `y = 0`**, và mở thông lối 4 cửa biệt viện + `SKY_ARRIVE`.
- **16 Biệt Phủ & 240 Biệt Thự (`mansions.js`, `mansion3d.js`, `estate-level-physics.js`, `estate-tower-levels.js`, `archcity/est-*.js`)**:
  - **`est_base_${m.h}`** (tĩnh lúc nạp trong `mansion3d.js`): chứa toàn bộ vách tầng 0 (`estateFloor0Walls`, giới hạn `[0, f0.y + f0.h - ESTATE_SLAB]`), 256 cổng phủ/biệt thự theo từng phong cách + bậc/nền cổng, 16 đình vườn, phần nhô portico/loggia, 13 lan can cầu ao `[0,45, 1,12]`, và **1.376 tiểu cảnh sân vườn** (`256` bàn bản vẽ + `576` đèn + `544` chậu/đỉnh) ở dạng `exact3` — không rò lên tầng 2–7.
  - **`estate_props_${m.h}`** (động trong `registerEstatePropsPhysics`, giải phóng khi rời phủ): tính kích thước 1:1 theo `computeSlotCollider(slot, kind)` khớp `estate-props.js`, đăng ký OBB xoay `exact3` cho toàn bộ **4.042 ô nội thất** trên mọi tầng (tôn trọng ẩn/xóa `ESTATE_REMOVED`, đổi chủng loại `slotKinds`, và đồ chủ phủ tự đặt `suppressed`).
  - **`TOWER_FOOTPRINT` (16/16 tháp đa tầng, 97 tầng)**: đồng bộ chính xác mặt bằng vỏ tháp `est-*.js` với `estate-tower-levels.js` (`9,6 × 9,6 m`, riêng `hue` `10,6 × 10,6 m`, cửa trước mở `2,4 m` thông suốt, kiểm tra raycast vỏ ngoài & cửa vào 16/16 phong cách).
- **Cửu Trọng Thiên, 9 Tiên Phủ, Thiên Lao & Mỏ (`heaven.js`, `tienphu/estate3d.js`, `prison.js`, `jobplaces.js`)**:
  - `registerHeaven()` gắn 2 trụ Nam Thiên Môn (chừa vòm `5,2 m`), 4 đèn đá quảng trường, 2 trụ bài lâu Thiên Thê và 18 bậc ngọc xoắn (`bot = top - 0,35`).
  - `buildTienJob()` đưa đèn đá đảo giữa hồ (`nhatban`) từ `noCol` vào `solid` và thêm hộp `proxy` đồng bộ cho 4 tượng sư tử đá GLB (`trunghoa`) để `voxelJob` luôn cắt đủ va chạm.
  - `registerPrison()` & `registerJobPlaces()` gắn đủ tường bao, 4 chòi canh, 4 gian lao (2 cánh song cửa chừa lối `2,1 m`, chõng tre), bàn cai ngục, bia luật, 2 lán quản mỏ/đốc công, bàn sổ, giá cuốc, đống quặng, 2 xe goòng và 24 mạch quặng.
- **8.618 Phòng Nội Thất (`interior.js`, `interior-build.js`)**:
  - `addRoomWalls(r)` gắn 4 vách bao chu vi dày `0,6 m`, cao `≥ 5 m` cho cả `10` phòng cố định; `createRoomBuilder()` tự động đẩy 4 vách chu vi + tái dùng `wallTalls` vào `setRoomSolids` cho toàn bộ `8.608` phòng động và giải phóng sạch theo LRU khi rời phòng.
  - Bàn thờ & bàn lễ điện thờ dùng `addSolidOBB` đúng bề rộng thật (`aw × 0,55`); `villa_daisanh` & `villa_thiendan` dùng nền 2 cấp đi lên được + collider vô điều kiện trước `await`; bình phong ngăn dãy bàn `tuu` sửa hướng xoay OBB dọc trục `Z` khớp mesh 3D; bổ sung collider vò rượu, lò trà, giá vải & thanh treo tiệm `may`, xe goòng & biển báo `loren`.

---

## 3. Bảng Đối Chiếu Kiểm Toán Trước / Sau

### 3.1. Audit Tĩnh Toàn Bộ 11 Vùng Bản Đồ (`node scripts/audit-all-buildings-collision.mjs`)
*Chạy trực tiếp trên module game thật (`10.803.096` static solid cells, `6.835` static `solid3`, `477` footprints, hoàn tất trong `36,53 s`).*

| Vùng | Phạm vi kiểm tra từng công trình 1 | Trước khi sửa (triệu chứng chính) | Sau khi sửa (Checked) | Passed | Failed |
|---:|---|---|---:|---:|---:|
| **1** | Sơn Môn Courtyard (`court.js`, `sect.js`) | `masterDais` thiếu 6 cột/bình phong/giá cuốn; `teaPavilion` lệch `1,55 m`; hộp ma `an0..2`; vòm phụ Sơn Môn/Hậu Môn bị bịt | 113 | **113** | **0** |
| **2** | Outer LifePlaces (Liêu Xá, Quán Cơm, Giếng) | Liêu Xá đảo `keep` xuyên ~98%; Quán Cơm & `jobSigns` thiếu collider | 16 | **16** | **0** |
| **3** | Nội Thành Bát Quái Thành (`batquai3d`, `streetRow`, `155` `innerfill`) | Cụm 13 `lib_courtyard` mất collider LOD; 8 giác lâu tròn hở góc; vòm phụ cổng bị bịt; đình mở đổ đặc | 292 | **292** | **0** |
| **4** | Ngoại Thành (Tường, 8 Cổng, 3 Thủy Môn, 8 Giác Lâu, `17.373` Nhà, `1.304` Quầy, 17 Quảng trường, `citydress3d`) | 3 Thủy Môn bịt kín; 24 vòm cổng lỗi; nhà phố lệch OBB; ~2.100 sạp/bài lâu/đèn/xe đẩy 0 collider | 20.102 | **20.102** | **0** |
| **5** | 13 Địa danh Ngoại Thành + 6 Tông Môn + Hậu Sơn (`terrace()`) | `terrace()` thiếu bậc nền, thiếu chiếu nghỉ & thành bậc; mép tầng 2–3 đi trên không | 59 | **59** | **0** |
| **6** | 5 Cầu Huyền Hà + Kè sông + 4 Bến thuyền | Lan can, đình giữa cầu, 10 lầu đầu cầu / 4 trụ cầu bộ, tường kè 0 collider | 103 | **103** | **0** |
| **7** | 9 Đảo Bay Thiên Bàn (`y = 460 m`) + 0 rò xuống `y = 0` | 100% công trình & lan can để `solid: false` (đi xuyên toàn bộ) | 94 | **94** | **0** |
| **8** | 16 Biệt Phủ + 240 Biệt Thự (256/256: cổng, tường, 16 đình, 16 tháp 97F, 109F sảnh, 630F villa, `4.042` đồ, `1.376` tiểu cảnh, 13 cầu ao, 247 gò) | 256 cổng, 16 đình, 4.042 đồ, 1.376 tiểu cảnh, 13 cầu ao 0 collider; tháp lệch size; rò tầng 2–7; thang tự chặn khi sprint | 6.781 | **6.781** | **0** |
| **9** | Cửu Trọng Thiên & 9 Tiên Phủ (`h = 283..291`) | Thiên Thê, Nam Thiên Môn, 4 đèn quảng trường, 4 sư tử `trunghoa`, đèn đảo `nhatban` 0 collider | 97 | **97** | **0** |
| **10** | Thiên Lao + Khoáng Sơn + Mỏ Dân Sự | Song sắt 4 buồng giam, 4 chòi canh, 2 lán mỏ, xe goòng, 24 mạch quặng 0 collider | 46 | **46** | **0** |
| **11** | 10 Phòng Cố Định + 15 Loại Tiệm + `may` + 27 Nhà + 21 Đền (`8.618` phòng) | 0 tường bao chu vi (xuyên ra biển mây); bàn lễ chỉ có vòng `1,2 m`; bình phong `tuu` lệch 90° | 139 | **139** | **0** |
| **TỔNG** | **Toàn bộ 11 vùng thế giới** | Hàng loạt lỗi xuyên tường/cổng/đồ trên mọi phân khu | **27.842** | **27.842** | **0** |

### 3.2. Kiểm Định 3D Trực Tiếp Trong Game & Bộ Hồi Quy Tự Động

| Bộ kiểm thử / Công cụ | Kết quả | Chi tiết xác minh |
|---|---:|---|
| `node scripts/audit-all-buildings-collision.mjs` | **27.842 / 27.842 PASS** | **0 FAILED** trên cả 11 vùng (`36,53 s`) |
| `node scripts/verify-collisions-live3d.mjs` | **89 / 89 PASS** | Playwright Chromium D3D11 (`1280×720`, `QUALITY=high`), **0 JS errors**, **0 HTTP 4xx/5xx** (`output/collision-audit/live3d-report.json`); kiểm thử `MO.moveFree` thật, `window.__hq.walkTo` click-to-walk, và căn khớp `THREE.Box3` thực tế |
| `npm run test:game` | **29 / 29 bộ PASS** | Toàn bộ 29 bộ kiểm thử lõi game (state, motion, batquai, city-v4, estate, mansion, heaven, law, water, life, jobs, seating, i18n, …) không hồi quy |
| `node scripts/bietphu-check.mjs` | **132 / 132 PASS** | **0 lỗi** tam giác, sàn thông thủy, chiều cao và raycast cổng/tháp cho 16 Biệt Phủ + 240 Biệt Thự |

### 3.3. Bộ 14 Ảnh Bằng Chứng 3D Thực Tế (`output/collision-audit/`)
1. `01-lieuxa-blocked.png` — Liêu Xá (`bq_inn`) chặn sát mép `THREE.Box3` (hết đi xuyên 98%).
2. `02-sonmon-courtyard.png` — Sơn Môn vòm phụ mở thông, trụ cổng + cột/bình phong `masterDais` + `teaPavilion` chặn chuẩn.
3. `03-batquai-corner-courtyard.png` — Giác lâu Nội Thành `16×16 m` góc xoay, `lib_courtyard` & vòm phụ Cảnh Môn.
4. `04-outer-city-plaza-paifang.png` — Bài lâu phường (vòm thông, trụ chặn), đình quảng trường, tháp chợ, sạp & quầy nghề.
5. `05-outer-gate-watergate.png` — Cổng Ngoại Thành (vòm thông, trụ chặn) & Thủy Môn (bơi xuyên vòm, trụ rẽ nước chặn).
6. `06-river-bridge-pavilion.png` — Nam Môn Đại Kiều: đi dốc mượt, lan can chặn rơi sông, cột đình & lầu đầu cầu chặn chuẩn.
7. `07-sky-district-460m.png` — Quận Đảo Bay `y = 460 m`: tường cung điện, trụ Nam Môn, vòng lan can chặn tại `460 m`, 0 rò xuống `y = 0`.
8. `08-estate-gate-garden.png` — Biệt Phủ `h=0`: cổng vòm thông, trụ cổng, bàn bản vẽ, đèn đá, chậu, đình & cầu ao có lan can.
9. `09-estate-interior-furniture.png` — Nội thất đa tầng Biệt Phủ: đồ Blender chặn sát `Box3`, sprint leo thang tầng 2 mượt, lan can ô thang chặn rơi.
10. `10-estate-tower-doorway.png` — Tháp đa tầng: cửa mở `2,4 m` đi vào sạch, vách ngoài chặn đúng mặt phẳng `TOWER_FOOTPRINT`.
11. `11-heaven-gate-lantern.png` — Cửu Trọng Thiên: Nam Thiên Môn, đèn đá quảng trường & tường bao Quân Thiên Tiên Phủ.
12. `12-prison-bars.png` — Thiên Lao: song sắt buồng giam chặn, cửa giữa mở, chòi canh & bàn cai ngục/bia luật chặn chuẩn.
13. `13-interior-temple-wall.png` — Chính Điện Tam Thanh: 4 vách chu vi chặn không thoát ra biển mây + bàn lễ full-width chặn hai đầu.
14. `14-interior-tavern-screen.png` — Tửu Lâu động (`shop:13`): 4 vách chu vi + bình phong ngăn bàn dọc trục `Z` chặn chuẩn.

---

## 4. Luật Dự Án Rút Ra & Bước Tiếp Theo
- Đã bổ sung **Luật số 11** vào `ART_BIBLE.md` (mục 9): bắt buộc va chạm 1:1 theo hình học thật, tách độ cao 2D/3D (`addSolid3`/`exact3`), tách `trunkCells` khỏi `solid`, và đạt **0 lỗi** trên `scripts/audit-all-buildings-collision.mjs` trước khi nghiệm thu.
- **Trạng thái hiện tại**: Đã hoàn tất sửa, kiểm toán tĩnh (`27.842/27.842`) và kiểm thử 3D live (`89/89`); chờ người chơi kiểm chứng cảm giác va chạm thực tế trong game.
