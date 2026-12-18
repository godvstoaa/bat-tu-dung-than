# Thiết Kế & Kiến Trúc Hệ Thống Nhiệm Vụ Liền Mạch — «Hành Trình Liên Hoàn»

- **Ngày khóa thiết kế & đối chiếu mã thực thi**: 2026-11-23
- **Phạm vi mô-đun cốt lõi**: `src/game/saga-state.js` (627 dòng), `src/game/saga-data.js` (2.035 dòng), `src/game/saga-core.js` (2.004 dòng), `src/game/saga-waypoint.js` (740 dòng), `src/game/saga-world.js` (2.366 dòng), `src/game/saga-ui.js` (2.391 dòng), `src/game/saga.css` (932 dòng)
- **Bộ kiểm thử tự động**: `scripts/test-saga-core.mjs` (14/14 đạt), `scripts/test-saga-waypoint.mjs` (8/8 đạt), `scripts/test-saga-world-ui.mjs` (5/5 đạt) — chạy gộp qua `npm run test:game:saga`
- **Tài liệu liên quan**: [Bộ thiết kế hợp nhất](../game/README.md) · [Chân Nghề AAA](CAREER-IMPLEMENTED-2026-11-19.md) · [Hồi phục trạng thái & lưu mây](GAME-RECOVERY-IMPLEMENTED.md) · [Biệt phủ & Biệt thự AAA](BIET-PHU-AAA-ARCHITECT-2026-11-23.md)

---

## 1. Mục Tiêu & Tầm Nhìn Hệ Thống Nhiệm Vụ Liền Mạch («Hành Trình Liên Hoàn»)

### 1.1 Bài toán kiến trúc cần giải quyết

Trước khi có **Hành Trình Liên Hoàn**, thế giới Huyền Thành (8.192 × 8.192 m) đã sở hữu 32 hệ thống con có chiều sâu cơ học riêng (từ động cơ lập lá số Bát Tự Dụng Thần, 8 Sảnh học thuật, 13 đơn nghề thực hành `Chân Nghề`, Công Hội trực tuyến, Phong Thủy Dương Trạch, Thủy Đạo thuyền, Đảo Nổi Thiên Bàn ở cao độ `y = 460 m` cho tới 9 Tiên Phủ trên Cửu Trọng Thiên và vòng Luân Hồi). Tuy nhiên, sau 8 bước tân thủ ban đầu (`src/game/tutorial.js`), người chơi đối mặt với khoảng trống dẫn dắt:

1. **Đứt mạch trải nghiệm giữa lý thuyết mệnh lý và đời sống thực hành**: Người chơi xem lá số ở Sơn Môn nhưng chưa có sợi dây cốt truyện dẫn họ mang hành Dụng thần / Hỷ thần xuống phố chọn ca thợ, giữ chữ tín xưởng nghề, dựng mái ấm tránh mùa mưa hay điều hòa ăn nghỉ.
2. **Các nội dung chất lượng cao bị khuất tầm mắt**: Tuyến xưởng `Q04–Q06, Q08` và đêm diễn 5 màn Ca Đài Đoài Trạch (`Q07`) trong `src/game/career/` nằm rải rác trên bản đồ rộng mà không có cầu nối tự nhiên từ trục chính; 7/8 Sảnh nghề chưa sinh hậu truyện khách quen.
3. **Rủi ro điểm kẹt (soft-lock) đa nền tảng**: Giữa bản Web đầy đủ và bản iOS Học Quán (`!FEATURES.divination`), giữa chế độ 3D và 2D (`!is3D`), giữa người chơi trực tuyến và khách ngoại tuyến túi `0 xu`, hoặc người chơi dưới Cấp 8 chưa biết bay đứng trước các đảo mây không cầu nối, một tuyến nhiệm vụ cứng nhắc rất dễ gây tắc nghẽn tiến trình.

### 1.2 Tầm nhìn & Triết lý thiết kế

**Hành Trình Liên Hoàn** được thiết kế như **xương sống dẫn đường xuyên suốt nhưng tôn trọng tự do lựa chọn**, xoay quanh triết lý cốt lõi xuyên suốt từ *Liễu Phàm Tứ Huấn* ở Am Vân Cốc tới chén trà *Cư trần lạc đạo* cuối hành trình:

- **Lá số là bản đồ khí hậu, không phải bản án định mệnh**: Dụng thần và tiết khí cho biết lúc nào thuận gió, hướng nào hợp sức; còn thành tựu đời người nằm ở tay nghề chân chính, chữ tín và thiện tâm.
- **Một trục 5 Hồi (`M01–M15`) kết hợp 4 Mạch Động (`T1–T4`)**:
  - **Hồi I · Nhập Môn Sơn Môn (`M01–M03`)**: Khắc trụ định thân, hóa giải lời đồn hù dọa ở Cổng Nam, vấn đạo tại Am Vân Cốc.
  - **Hồi II · Bát Quái Nhân Gian (`M04–M08`)**: Thuận khí lập thân theo cung hợp mệnh, rèn chữ tín bốn xưởng nghề, hộ tống đêm hội Ca Đài Đoài Trạch, khảo chứng thủy văn sông Huyền Hà và phá giải ngụy biện Dương Trạch Tây Thành.
  - **Hồi III · Lập Nghiệp & Dưỡng Thân (`M09–M11`)**: Vượt mùa mưa Bến Nam dựng mái ấm đầu đời cùng học việc An, dưỡng sinh ngũ tạng tại Lão Quân Điện & Hải Thị Dược Phố, cân công quá công tâm ở sân Càn Cung.
  - **Hồi IV · Khảo Tâm & Bước Lên Mây (`M12–M13`)**: Chiêm nghiệm Chín Cổng Đại Vận (hoặc Khảo Cổ Pháp trên iOS), tĩnh tọa đột phá Đạo Cơ và bước lên Vân Thang chạm quận đảo bay Thiên Bàn.
  - **Hồi V · Thiên Bàn & Cửu Trọng Thiên (`M14–M15`)**: Mở đường bay cứu hộ qua bốn đảo ngoại bằng `Hạc Vân Đài`, đăng đỉnh đúng **1 Tiên Phủ hợp Dụng thần** trên Cửu Trọng Thiên để đúc **Minh Văn Tâm Ấn**, khắc lời tâm niệm cá nhân, rồi hạ sơn về lại Am Vân Cốc uống chén trà nóng đời thường.
  - **Bốn Mạch Động song hành (`T1–T4`)**: Hậu truyện khách quen tái ngộ (`T1`), Nhịp canh giờ Dụng thần mỗi ngày (`T2`), Bốn cụm cầu nối trọn 13 đơn Chân Nghề (`T3`), và Hồi ức Chân Nguyên xuyên kiếp Luân Hồi (`T4`).
- **Ba hướng tiếp cận bất đối xứng trên mọi nhiệm vụ chính**: Mọi nhiệm vụ `M01–M15` đều mở đồng thời ba con đường **`Chính Pháp`** (cổ học, lịch pháp, phong thủy), **`Thực Nghề`** (tay nghề, lao động, sinh hoạt điều độ) và **`Quyền Biến`** (nhân tâm, điều phối nguồn lực mở đặc quyền bền vững). Người chơi tự do chuyển hướng bất cứ lúc nào trước khi hoàn tất mà không chịu phạt, nhưng khi đã chốt hoàn thành thì lựa chọn ấy trở thành ký ức cố định, biến đổi trực tiếp luật chơi và lời thoại ở các hồi sau.
- **Cam kết 360 đường đi 0 điểm kẹt**: Toàn bộ ma trận `8 hồ sơ người chơi × 15 nhiệm vụ × 3 hướng = 360 đường đi` được kiểm chứng tự động đạt **0 soft-lock**, **0 Ngọc miễn phí**, **0 vi phạm quyền riêng tư ngày sinh**.

---

## 2. Bản Đồ Kết Nối 32 Hệ Thống Con Sẵn Có

Hệ thống không viết lại cơ chế đã có mà đóng vai trò **nhạc trưởng điều phối trạng thái** trên 32 hệ thống con hiện hữu của dự án:

### 2.1 Bảng tổng hợp 32 hệ thống con và điểm nối kỹ thuật

| # | Hệ thống con | Mô-đun nguồn sự thật | Vai trò trong Hành Trình Liên Hoàn | Nhiệm vụ / Mạch tiêu biểu |
|---:|---|---|---|---|
| 1 | Động cơ Tứ Trụ & Dụng Thần | `src/engine/chart.js`, `src/game/state.js` | Đọc `player.yong.primary` / `accent` qua `formatElementVi` (không đọc `birth`) để cá nhân hóa hướng cung, câu đố và Tiên Phủ đích | `M01`, `M04`, `M10`, `M15`, `T2` |
| 2 | Cấp độ & Gia trì | `src/game/progress.js` | Tính `rawLevel`, `effLevel` (`levelOf`), kiểm điều kiện mở phi hành Cấp 8 hoặc kích hoạt `Hạc Vân Đài` hỗ trợ | `M12`, `M13`, `M14` |
| 3 | Tàng Y Các & Phẩm phục | `src/game/cosmetics.js`, `src/game/wardrobe-ui.js` | Nhuộm sắc hành tự nhiên, tôn trọng áo gốc `y_menh` và áo mua bằng đồng (bỏ cổng ép mua bộ ngũ hành bằng Ngọc) | `M01`, `M10` |
| 4 | Tân thủ & Điểm xuất hiện | `src/game/tutorial.js`, `src/game/spawn.js` | Tự nhường hiển thị HUD khi thẻ `.hq-tut` đang mở rộng; đồng bộ mục tiêu đang theo dõi (`tracked.kind = 'tutorial'`) | `M01`, HUD `.hq-qtrack` |
| 5 | Cờ nền tảng & Chế độ Học Quán | `src/game/features.js` | Chuyển đổi linh hoạt theo `FEATURES.divination` và `TEXT.point` / `TEXT.book` cho bản iOS 4.3(b) | Toàn bộ `M01–M15`, `T1–T4` |
| 6 | Mục tiêu tiến trình & Thành tựu | `src/game/goals.js`, `src/game/goals-ui.js` | Giữ nguyên 100% 30 mục tiêu / 24 thành tựu tinh khiết; nhúng `goalsBody` vào ngăn tiến trình dài hạn | Ngăn 4 Sổ tay, `M04` |
| 7 | Bàn Lịch & Trạch Nhật Hoàng Đạo | `src/game/zheri-case.js`, `lunar-javascript` | Tính tiết khí hiện hành (`SOLAR_TERMS_VI`), chọn giờ lành chuyển đồ mùa mưa và đối chiếu lịch Sơn Môn | `M01`, `M09`, `T2` |
| 8 | La Bàn & Phong Thủy Dương Trạch | `src/game/homefs.js`, `src/game/dz-case.js` | Chấm điểm bố cục bàn thờ – giường – bếp – cửa (`scoreHome`) cho cả biệt thự thật lẫn sa bàn ngoại tuyến `saga:villa_audit` | `M08` |
| 9 | Giải Án Sân Quán (`an0..an2`) | `src/game/cases.js`, `src/game/case-ui.js` | Chuẩn hóa thang điểm `caseLog[i].total / 100`, kích hoạt hậu truyện tái ngộ khách quen `onClientCaseSolved` | `M02`, `T1` |
| 10 | Tám Sảnh Nghề Học Thuật | `src/game/halls.js`, `src/game/stations.js` | Mở hậu truyện `T1` cho 7 sảnh có khách (`dieuhau`, `duongtrach`, `cachcuc`, `hophon`, `trach`, `tuvi`, `tuongphap`), loại trừ cứng `thuvien` | `M04`, `M07`, `T1` |
| 11 | Công Án Cổ Học (`GR5`) | `src/game/gu-gongan.js` | Cung cấp chất liệu biện증 giữa định mệnh và tự lực tại bàn đá Am Vân Cốc | `M03`, `M06`, `M12` |
| 12 | Sinh Truyện Khách Tất Định | `src/game/story-gen.js` | Gọi `makeStory` theo hạt giống ngày + mã sảnh để tạo tình huống hậu kiểm `T1` mà không lưu ngày sinh khách | `T1` |
| 13 | Thầy Mệnh Lý & Điện Thờ | `src/game/fortune-npc.js`, `src/game/fortune-ui.js`, `src/game/temples.js` | Gắn mục vấn đạo `extrasForMaster` vào `Lão Quân Điện` (`m_laoquan`) và `Văn Xương Điện` (`m_vanxuong`) | `M10`, `M12` |
| 14 | Chín Cổng Đại Vận & Thái Tuế | `src/game/vanmenh.js`, `src/game/thaitue.js` | Kiểm tra đọc bia vận mệnh và đèn năm `lampState(state, suiYear(now), now).lit` trên bản Web | `M12` |
| 15 | Tiền Kim Loại & Ngân Khố | `src/game/coins.js`, `src/game/life.js` | Quy đổi chuẩn xác `bankDong = Math.floor(life.bank / DONG)` (`1 đồng = 100 xu`), gửi tiết kiệm An Cư ngoại tuyến `LIFE.deposit` | `M03`, `M06–M11` |
| 16 | Sinh Tồn, Bữa Ăn & Trà Thất | `src/game/life.js`, `src/game/seating.js` | Kiểm bữa ăn trong ngày qua `toDateString()`, công thức `wellFed` chống kẹt khi no bụng, chốt giây tĩnh tọa `latchSitSeconds` | `M01`, `M03`, `M06`, `M10`, `M12` |
| 17 | Tiệm Phố & Thảo Dược Y Quán | `src/game/items.js`, `src/game/shops.js`, `src/game/shop-ui.js` | Mua vật dụng lập thân, thu hái thảo mộc tại Hải Thị Dược Phố `(77.07, 0, 123.74)` và đổi `cure_voucher` khi ốm | `M04`, `M10` |
| 18 | Bệnh Tật & Thực Căn Ẩm Thực | `src/game/illness.js`, `src/game/cuisine.js` | Đối chiếu lệch khí ngũ hành giữa `yong` và `thucCan` để giải bài toán dưỡng sinh không mang tính y khoa đời thực | `M10` |
| 19 | Nhiệm Vụ Giờ Mệnh (`FateQuest`) | `src/game/fatequest.js` | Nối `questFor`, `spotFor`, `inHours` vào `M04` và hiển thị trực tiếp nhịp canh giờ hợp mệnh trong mạch `T2` | `M04`, `T2` |
| 20 | Công Hội Việc Làm & Gói Mạng MMO | `src/game/jobs.js`, `src/game/work.js`, `src/game/guild-core.js`, `src/game/protocol.js`, `worker/quan-room.js` | Trả `shifts: c.shifts` khi kết ca, đồng bộ `syncGuildSnapshot` lúc đăng nhập và áp dụng hệ số `PHAP.bachnghe` | `M04`, `M06`, `M11` |
| 21 | Lao Động Ngoại Tuyến (Gánh Nước / Mỏ) | `src/game/jobplaces.js`, `src/game/work-games.js` | Đảm bảo người chơi ngoại tuyến luôn có nguồn kiếm đồng và lao tác công ích thay thế mỏ trực tuyến `CMINE` | `M01`, `M02`, `M07`, `M11` |
| 22 | Chân Nghề Thực Hành (`Q01–Q13`) | `src/game/career/*` (17 tệp) | Đọc tiến độ qua `controller.getSummary()`, luyện lại khâu yếu qua `practiceStep()`, mở sáng `Q04–Q08` và mùa mưa `Q09–Q13` | `M05`, `M06`, `M09`, `T3` |
| 23 | Bất Động Sản & Biệt Phủ Đa Tầng | `src/game/estate.js`, `src/game/estate-core.js`, `src/game/mansions.js`, `src/game/mansion3d.js` | Khảo sát biệt thự mẫu Tây Thành, tra Địa Khế Cục và mở Thang phép (`floorTol: 70`) lên Vọng Đài Tiên Phủ | `M08`, `M09`, `M15` |
| 24 | Quy Hoạch Thành Bát Quái | `src/game/batquai.js`, `src/game/citylayout.js`, `src/game/rooms.js`, `src/game/homes.js` | Tra cung hợp mệnh, ánh xạ cửa ra/vào hai chiều cho nhà động (`shop:*`, `est:*`) và 10 phòng cố định (`FIXED_ROOM_PORTALS`) | Toàn bộ định tuyến |
| 25 | Thủy Đạo, Cầu & Thuyền | `src/game/waterways.js`, `src/game/bridges.js`, `src/game/boats.js`, `src/game/boat-ui.js` | Chèo đò/thuyền hoa từ Bến Nam Môn cập Cùng Thông Hồ, tặng đặc quyền `oarsman_stride` và 3 vé thuyền `freeBoatTokens` | `M07` |
| 26 | Đảo Nổi Thiên Bàn & Phi Hành | `src/game/world.js`, `src/game/interior.js`, `src/game/flight.js` | Kết nối `Vân Thang`, 4 tĩnh thất trên mây (`villa_*`) và đài trung chuyển hai chiều `Hạc Vân Đài` (`y = 460 m`) | `M13`, `M14` |
| 27 | Cửu Trọng Thiên & 5 Tiên Phủ Ngũ Hành | `src/game/heaven.js`, `src/game/heaven3d.js` | Qua `Thiên Thê (78, 0, -50)` đáp xuống đúng `anchor` cách phủ trung tâm `660 m` để giữ trần 1 Tiên Phủ trong bộ nhớ | `M15` |
| 28 | Âm Đức, Nghiệp Lực & Sám Hối | `src/game/amduc.js`, `src/game/huyenhoc.js` | Ghi nhận việc nghĩa ẩn danh (`bothi` / hòm gạo nghĩa tình `saga:charity_box`), khen thưởng ngay khi `nghiep === 0` | `M03`, `M11` |
| 29 | Cảnh Giới & Pháp Môn Tu Luyện | `src/game/realm.js` | Liên kết đột phá cảnh giới, tu tập `PHAP.bachnghe` (`+10/20/30%` Phúc Khí ca nghề hợp mệnh, không sinh tiền) | `M05`, `M12`, `M13` |
| 30 | Đa Kiếp Luân Hồi | `src/game/luanhoi.js` | Mở mạch `T4` gặp Sứ Giả Cầm Đèn Chân Nguyên (`diatang_su`) khi `incarnation.n >= 1`, nối ký ức tiền kiếp | `T4` |
| 31 | Luật Pháp, Thiên Lao & Khoáng Sơn | `src/game/law.js`, `src/game/prison.js` | Kiểm tra thụ án qua `fastTravelBlockReason` để chặn dịch chuyển nhanh khi đang ở `JAIL`/`MINE` (tránh lỗi vượt ngục gấp đôi án) | `M11`, Định tuyến toàn cục |
| 32 | Persona NPC, Bark & Cổng Khủng Hoảng | `src/game/persona-data.js`, `src/game/bark-pool.js`, `src/engine/crisis.js`, `src/game/crisis-ui.js` | Thi hành `aiEnabled` (`co` / `kichban` / `khong`), tắt bong bóng thoại khi `crisisActive()` và lọc tâm niệm `M15` qua `guardCrisis` | Toàn bộ 9 NPC Saga & `M15` |

### 2.2 Chi tiết các cầu nối liên hệ thống trọng yếu

1. **Khôi phục `Q04–Q08` và đêm diễn Ca Đài Đoài Trạch (`M05`, `M06`, `T3`)**:
   - `M05` (*Bàn Tay Giữ Chữ Tín*) đặt trọng tâm vào 4 xưởng nghề từng ít người ghé (`Xưởng Mộc Đan Hà Q04`, `Dịch Trạm Bến Nam Q05`, `Thư Họa Q06`, `Đối Chiếu Sổ Hai Mực Q08`), bổ sung lớp `'craft'` (`⚒ Xưởng nghề`) trên bản đồ lớn (`src/game/map-ui.js`) và danh sách xưởng trong bảng `Địa điểm` (`src/game/places-ui.js`).
   - `M06` (*Đêm Hội Ca Đài Đoài Trạch*) dẫn người chơi tới cửa Đoài Duyệt Trà Lâu `(-124, 0, +20.5)`, hộ tống Cầm Sư Bạch Vân đi bộ `10,5 m` dọc mặt đường thông thoáng (`blockedByBuilding === false`) về sân Ca Đài `(-120, 0, +10.8)` để hoàn thiện ánh sáng cánh gà và hiệu lệnh chuyển cảnh 5 màn của `Q07`.
2. **Mạch khách quen `T1` phủ trọn sân quán và 7 Sảnh nghề (`onClientCaseSolved`)**:
   - Trước đây `makeStory` chỉ chạy ở 3 ghế khách sân Sơn Môn (`an0..an2`). Nay `src/game/stations.js` và `src/game/case-ui.js` phát sự kiện về `saga-core.js › onClientCaseSolved` cho cả `an0..an2` lẫn **7 Sảnh nghề có khách** (`dieuhau`, `duongtrach`, `cachcuc`, `hophon`, `trach`, `tuvi`, `tuongphap`), đồng thời **loại trừ cứng `thuvien`** (vì Thư Viện chỉ đọc cổ tịch, không có khách).
   - Khi điểm luận đạt `>= 0.60`, hệ thống sinh tất định hồ sơ hậu kiểm (`threads.followup`) theo hạt giống `${today}:${hallId}:${pid}` **không chứa bất kỳ trường ngày giờ sinh nào**, mời người chơi hôm sau ra phố thu thập 2 manh mối thực chứng và giải bài đối chiếu `evalEvidence`.
3. **Đồng bộ Công Hội & Pháp Môn `PHAP.bachnghe` đúng luật kinh tế**:
   - Trong `src/game/jobs.js` (`settle` và `taskPay`), hệ số `bachnghe` (`0, 0.1, 0.2, 0.3` ứng với tầng `0..3` của `phapTier(state, 'bachnghe')`) **chỉ nhân vào Phúc Khí nghề (`xp * (1 + bn)`)** khi làm nghề `dung` hoặc `hy`, giữ nguyên tuyệt đối tiền công `pay` theo bất biến `src/game/realm.js:7` (*«Không môn nào sinh ra tiền»*).
   - `src/game/protocol.js:237` (`case 'job_task'`) nối thêm trường `bn` mà bảo toàn nguyên vẹn `seed, sc, node, wl, wl30, sk, ad, q`; `src/game/guild-core.js › end()` trả thêm `shifts: c.shifts` và `src/game/work.js › sync()` chuyển tiếp `r.career` vào `syncGuildSnapshot` ngay khi đăng nhập.
4. **Đài trung chuyển hai chiều `Hạc Vân Đài` trên Thiên Bàn (`M14`)**:
   - Trên tầng đảo bay `y = 460 m`, bốn đảo ngoại (`Thiền Quán Đảo`, `Dược Viên Đảo`, `Ẩn Sĩ Đảo`, `Vân Cảnh Đảo`) cách đảo trung tâm `600–1.290 m` không có cầu. Để người chơi dưới Cấp 8 (chưa mở ngự kiếm / chưa có hạc cưỡi) không bị kẹt ở cả chiều đi lẫn chiều về khi chuyển sang `M15`, hệ thống đặt mạng lưới `SKY_CRANE_SHUTTLES` hai chiều tại trung tâm Thiên Bàn `(0, 460, 205)` và cả 4 đảo ngoại, dịch chuyển bằng `placeAt(..., { targetY: 460 })` mà **tuyệt đối không bật cờ `player.flying = true`** (tránh bị vòng lặp vật lý `main.js` cưỡng bức tắt sau `< 1 giây`).

---

## 3. Kiến Trúc 7 Mô-đun `saga-*`, Chống Nhảy Cóc & Ba Hướng Tiếp Cận Bất Đối Xứng

### 3.1 Sơ đồ phân tầng mô-đun một chiều (0 vòng lặp import)

```mermaid
flowchart TD
  SS["saga-state.js<br/>(627 dòng · 0 import · lá thuần)"]
  SD["saga-data.js<br/>(2.035 dòng · danh mục M01–M15, T1–T4)"]
  SC["saga-core.js<br/>(2.004 dòng · máy đánh giá & giải đố)"]
  SWP["saga-waypoint.js<br/>(740 dòng · định tuyến đa tầng)"]
  SW["saga-world.js<br/>(2.366 dòng · thực thể 3D/2D & hộ tống)"]
  SUI["saga-ui.js + saga.css<br/>(2.391 + 932 dòng · HUD & Sổ tay 4 ngăn)"]
  ST["state.js -> protocol.js -> Cloudflare Worker"]

  SS --> ST
  SS --> SD
  SS --> SC
  SS --> SWP
  SS --> SW
  SD --> SC
  SD --> SUI
  SC --> SUI
  SWP --> SUI
```

| Mô-đun | Chương `A1` | Vai trò kiến trúc & Ràng buộc phụ thuộc |
|---|---:|---|
| `src/game/saga-state.js` | `11` | **Mô-đun lá 0 câu lệnh `import`**. Định nghĩa hình dạng chuẩn `state.saga`, khử nhiễu `sanitizeSaga`, lọc khóa ngày sinh, sắp xếp khóa từ điển tất định, chụp mốc `ensureStepBase`, chốt giây thiền `latchSitSeconds` (dùng `WeakMap` phiên để không ghi rác vào JSON lưu). |
| `src/game/saga-data.js` | `11` | Chỉ import `./saga-state.js`. Chứa toàn bộ dữ liệu bất biến (`deepFreeze`) của 5 Hồi (`ACTS`), 15 nhiệm vụ chính (`MAIN_QUESTS`), 4 cụm cầu nối Chân Nghề (`CAREER_BRIDGE_ARCS`), 7 đặc quyền (`SAGA_PERK_META`), 5 Tiên Phủ ngũ hành (`TIEN_PHU_BY_ELEMENT`), 9 nhân vật (`SAGA_NPCS`) và bộ biểu thức kiểm ngôn từ (`SCARE_WORDS_RE`, `HANZI_RE`, `IOS_BANNED_RE`, `BANNED_VI_WORDS_RE`). |
| `src/game/saga-core.js` | `11` | Máy đánh giá thuần ESM chạy trực tiếp trong Node (0 DOM, 0 Three.js, nhận `now` tường minh). Thực thi `buildEvalContext`, `nearPoint`, hai bộ giải đố `evalConstraint` / `evalEvidence`, đột biến quy tắc liên chương `effectiveQuestRules`, sa bàn Dương Trạch `scoreVillaSandboxPlan`, hậu truyện `onClientCaseSolved`, đúc `buildMinhVanTamAn`, kiểm tâm niệm `submitMotto` và chốt thưởng `completeSagaQuest`. |
| `src/game/saga-waypoint.js` | `22` | Toán học định tuyến không gian đa tầng thuần Node (0 Three.js, 0 `interior.js` để không dính `virtual:model-files`). Giải quyết toàn bộ cổng chuyển tầng (`PORTALS`, `FIXED_ROOM_PORTALS` cho 10 phòng cố định, phòng động `shop:*`/`est:*`, xe goòng `CMINE`, `SKY_CRANE_SHUTTLES`, `TIEN_PHU_COURTYARD_ANCHORS`), khóa dịch chuyển `fastTravelBlockReason`, góc lái `computeBearing` và kẹp mép màn hình `clampScreenEdge`. |
| `src/game/saga-world.js` | `21` | Hoạt động kép ở cả 3D lẫn 2D (`THREE === null`). Đăng ký điểm tương tác `setOpenSpots('saga', ...)`, dựng lười `< 75–85 m` và thu hồi `> 95–100 m` cho các NPC cốt truyện, vận hành lộ trình hộ tống `SAGA_ESCORT_M06`, bồ đoàn cục bộ `saga:meditate`, hòm gạo `saga:charity_box`, sa bàn `saga:villa_audit`, cột mốc PBR và hàm dọn xương `releaseRig`. |
| `src/game/saga-ui.js` | `22` | Dựng giao diện bằng DOM thuần (`textContent` / `createElement`, chống XSS): thẻ theo dõi `.hq-qtrack` gắn trong `.hq-stage`, ghim hướng mép màn hình `.hq-wp-edge`, hộp thoại khảo chứng / câu đố / khắc tâm niệm và Sổ tay Hành Trình 4 ngăn (`Hành trình`, `Chân Nghề`, `Nhân duyên`, `Hằng ngày & Thành tựu`). |
| `src/game/saga.css` | `22` | Nạp tại `src/game/mount.js`. Bọc toàn bộ bộ chọn dưới `.hq-root`, định hình quạt cảm ứng Vòng 3, lưới 4 ngăn thích ứng màn hẹp `360–390 px` và tắt chuyển động khi `prefers-reduced-motion: reduce`. |

### 3.2 Cơ chế chống nhảy cóc hồi tố (`stepBase` + `inspected` + `nearPoint`)

Một lỗi kinh điển của hệ thống nhiệm vụ gắn vào thế giới mở sẵn có là người chơi kỳ cựu (đã có `earned = 5.000 đồng`, `xp = 1.500`, `teaMin = 90`) vừa cập nhật phiên bản mới có thể đứng yên tại chỗ bấm nhận thưởng liên tiếp 12 nhiệm vụ. Hệ thống khóa chặt lỗ hổng này bằng **3 tầng kiểm chứng bắt buộc**:

1. **Ảnh chụp mốc nền `saga.stepBase[questId]`**: Ngay khoảnh khắc nhiệm vụ `questId` mở ra (`activateQuestIfNeeded`), `captureStepSnapshot` ghi lại 12 chỉ số tích lũy hiện hành (`boatTrips`, `casesTotal`, `classicalCount`, `craftCount`, `deskCount`, `earnedDong`, `meritScore`, `mineCount`, `sitTotalSecs`, `spentDong`, `teaMin`, `waterCarries`). Mọi điều kiện hành động đều đo **phần chênh lệch tăng thêm (`curr - base >= delta`)** kể từ lúc nhận nhiệm vụ.
2. **Manh mối khảo sát hiện trường (`saga.inspected[clueId]`) & Câu đố tổng hợp**: Người chơi phải thực sự tới hiện trường đọc bia đá, truyền đơn, cột mốc mực nước, tủ thảo dược hoặc sa bàn trước khi mở khóa bước kết luận.
3. **Kiểm tra khoảng cách trả nhiệm vụ thực địa (`nearPoint(ctx, quest.turnIn, 8)`)**:
   - Ở chế độ **3D**: Bắt buộc khớp mã phòng (`curRoomKey`), khớp tầng không gian (`inHeaven` và `|playerY - turnIn.y| <= floorTol`), và đứng trong bán kính `<= 8 m` quanh tọa độ trả nhiệm vụ (không thể mở Sổ tay bằng phím `J` từ đầu bên kia thành phố để bấm hoàn tất).
   - Ở chế độ **2D (`!is3D`)**: Kiểm tra người chơi vừa mở đúng trạm `turnIn.station2D`, đang ở đúng `roomKey`, hoặc đã tương tác điểm hiện trường `at2d:*`.

### 3.3 Câu đố đa nghiệm Hạng S+ (`evalConstraint` & `evalEvidence`)

Thay cho hộp thoại trắc nghiệm 1 đáp án cố định dễ bấm mò, `src/game/saga-core.js` cài đặt hai bộ giải câu đố chuẩn hóa:

- **`evalConstraint(choiceMap, spec, ctx)`**: Ghép nhiều khe quyết định (ví dụ: *Hành điều hòa khí lực × Nhịp sinh hoạt đầu ngày*, *Vị trí bàn thờ × Hướng kê giường × Khoảng Minh đường*, *Thức uống dưỡng sinh × Nhịp ăn nghỉ*). Bộ kiểm thử `test-saga-core.mjs` chứng minh toán học rằng **mọi bài `evalConstraint` đều có ít nhất `>= 2` tổ hợp nghiệm hợp lệ** (tôn trọng cả `yong.primary`, `yong.accent` hoặc tiết khí hiện tại trên iOS) và **ít nhất `>= 1` tổ hợp xung khắc bị từ chối** kèm lời giải thích nguyên lý tiếng Việt cụ thể (`reasonVi`).
- **`evalEvidence(pickedIds, spec, inspectedMap)`**: Áp dụng cho các vụ phân xử và khảo chứng (`M02` truyền đơn Cổng Nam, `M05` sổ hỏng hàng xưởng nghề, `M07` luồng nước gầm cầu Huyền Hà, `M11` ba lá đơn dân sinh Càn Cung, cùng các mẫu tái ngộ `T1`). Người chơi phải thu đủ manh mối hiện trường (`uninspected.length === 0`), chọn đủ chứng cứ thực chất (`required`) và loại bỏ các nhận định mê tín, đổ lỗi hoặc vu khống cảm tính (`reject`).

### 3.4 Ba hướng tiếp cận bất đối xứng, Đặc quyền `saga.perks` & Hệ quả liên chương (`C → B → A`)

Mỗi nhiệm vụ chính được thiết kế bất đối xứng thật sự cả về lối chơi, phần thưởng (kẹp trần `pk <= 35`, `dong <= 180`, **`0 Ngọc`**) lẫn dấu ấn để lại trong thế giới:

1. **Bất đối xứng phần thưởng & 7 đặc quyền thế giới bền vững (`saga.perks`)**:
   - **`Chính Pháp` (`☯`)**: Trao thưởng Phúc Khí / Điểm Tu Học cao nhất (`+25%`) kèm nhãn quan phân tích (như `vancoc_case_hint` gợi ý trọng tâm tiết khí khi giải án sân quán) và mở lợi thế lý luận ở hồi sau.
   - **`Thực Nghề` (`⚒`)**: Trao thưởng tiền đồng cao nhất (`+35%`), cộng Âm Đức thực tiễn và rèn đặc quyền lao tác (như `oarsman_stride` giảm hao sức khi qua đò và khảo sát bến sông).
   - **`Quyền Biến` (`🧭`)**: Đổi sự đầu tư giao hảo và nguồn lực để nhận **đặc quyền thế giới bền vững** lưu trong `state.saga.perks`:
     - `dmh_wax_seal` (`M02`): Ấn sáp mật thu từ Cổng Nam — mở ngay lối tắt vạch trần sổ sách giả ở `M08`.
     - `tea_free_dui` (`M06`): Thẻ khách quý Đoài Trà — mỗi ngày được mời miễn phí 1 tuần trà thảo mộc tại Đoài Duyệt Trà Lâu (`saga.daily.teaFreeUsed`).
     - `freeBoatTokens: 3` (`M07`): Ba lượt thuê thuyền miễn phí tại bến Nam Môn và Huyền Hà (`consumeSagaPerk`).
     - `cure_voucher: 1` (`M10`): Đổi miễn phí 1 thang thảo dược hồi phục khi cơ thể nhiễm bệnh.
     - `relief_fund` (`M11`): Công đức lập quỹ cứu trợ thợ mỏ nghèo — giúp tâm cảnh thanh thản, **giảm một nửa thời gian tĩnh tọa khảo tâm ở `M12` từ `60 giây` xuống `30 giây`**.
2. **Đột biến quy tắc liên chương (`effectiveQuestRules`) & Trí nhớ nhân vật xuyên hồi (`npcMemoryLine`)**:
   - **`M02 → M08`**: Nếu ở `M02` đi hướng `Chính Pháp` bác bỏ ngụy biện Định Mệnh Hội, sang `M08` lá chắn ngụy biện của Công Thâu Nghiệt tự động giảm 1 tầng (`fallacyShieldReduced = true`); nếu đi `Quyền Biến` giữ `dmh_wax_seal`, `M08` mở ngay nhánh đối chất ấn sáp giả (`hasForgedSealShortcut = true`); nếu đi `Thực Nghề`, chi phí vật tư tu sửa sa bàn được giảm nhẹ (`reducedRepairCost = true`).
   - **`M08 → M11`**: Cách xử lý vụ Dương Trạch Tây Thành ở `M08` quyết định tư cách xuất hiện của người học trò cũ tại sân Càn Cung ở `M11` (`apprenticeState`: `'ally'` ra làm chứng thuận lợi, `'reformed'` hoàn lương nhận lỗi, hoặc `'recorded'` đã có biên bản lưu sẵn ở Nha Môn).
   - **`M11 → M12`**: Đi `Chính Pháp` phân xử công tâm ở `M11` mở sẵn 1 ấn tịnh tâm (`preClearedHeartSeal = true`) ở `M12`; đi `Quyền Biến` lập quỹ cứu trợ (`relief_fund`) rút ngắn ngưỡng tĩnh tọa `M12` từ `60s` còn `30s`.
   - **Tổng hợp ở `M15`**: Trên Vọng Đài Tiên Phủ, `buildMinhVanTamAn` đọc toàn bộ chuỗi `saga.choices` (`m01..m14`) và `saga.echoes` để khắc thành bài **Minh Văn Tâm Ấn** độc bản của riêng người chơi (`saga.threads.inscription <= 240` ký tự), đồng thời các nhân vật định kỳ (`van_coc`, `khong_tiensinh`, `huyen_hu`, `phan_quan`) nhắc lại chính xác con đường người chơi đã chọn qua `npcMemoryLine`.

---

## 4. Bảo Toàn Bất Biến Hệ Thống, Gói Worker, Pháp Lý iOS 4.3(b), Trần Bộ Nhớ 1,5 GB & Màn Hẹp WAI-ARIA

### 4.1 Bảo toàn tuyệt đối 4 mã băm SHA-256 của `src/game/career/`

Hệ thống `Chân Nghề` có 4 tệp lõi bị khóa băm cứng trong bộ kiểm thử `scripts/test-career-*.mjs`. Kiến trúc Hành Trình Liên Hoàn **không chạm vào bất kỳ byte nào** của 4 tệp này và giữ nguyên kho lưu cục bộ `huyenquan:career-local:v1:*`:

| Tệp bị khóa bất biến | Mã băm SHA-256 được bảo toàn 100% |
|---|---|
| `src/game/career/core.js` | `a4bb221228f3b00170690e1f1b54207ca0af12931e8dfece4f46569eb2069ea1` |
| `src/game/career/content.js` | `10c537de16472113d6d70a1337cb4a7956aefbac551c8e017d2def9069b89d68` |
| `src/game/career/locations.js` | `9c59aeb3b4c2f935a35314593e0b5404009a5bed052f49879d94dfeaf83541fc` |
| `src/game/career/chapter-content.js` | `902a46ea74a137c3d5556582d5094b7d6afae21542e9bbbdbc8c466b57a0c2a0` |

Điểm giao tiếp duy nhất nằm ở `src/game/career/controller.js` thông qua hai hàm mở rộng thuần đọc/điều hướng: `getSummary()` (gọi `careerJournal(state)` **không truyền** biến giao diện `selectedQuest` để kết quả tất định 100%) và `practiceStep(questId, routeId, stepId)`.

### 4.2 Cách ly gói Cloudflare Worker, Quyền riêng tư ngày sinh & Đồng bộ Đám mây

1. **Cách ly tuyệt đối đồ thị phía khách khỏi Cloudflare Worker**:
   - Chuỗi nạp máy chủ `worker/index.js → worker/quan-room.js → src/game/protocol.js → src/game/state.js` đánh giá trực tiếp mọi `import` tĩnh của `state.js`.
   - Nếu `state.js` nạp `saga-core.js` hoặc `world.js`/`citylayout.js` (vốn sinh thủ tục 18.152 ngôi nhà và 8.560 cửa tiệm lúc nạp mô-đun), thời gian khởi động lạnh và RAM của Worker sẽ phình to.
   - Giải pháp khóa cứng: tách riêng **`src/game/saga-state.js`** với **0 câu lệnh `import`**, và `src/game/state.js` **chỉ import duy nhất `./saga-state.js`**.
2. **Không rò rỉ ngày sinh (`hasBirth === false`) & Tất định hóa `sameSave`**:
   - `sanitizeSaga` quét đệ quy và loại bỏ mọi khóa nằm trong `FORBIDDEN_BIRTH_KEYS` (`birth`, `birthdate`, `birthkey`, `birthday`, `day`, `dob`, `hour`, `minute`, `month`, `year`) cùng các khóa nguyên mẫu (`__proto__`, `constructor`, `prototype`).
   - Trường ngày của hậu truyện `T1` đặt tên là **`threads.followup.date`** (`'YYYY-MM-DD'`), kèm cơ chế tự động di trú `day → date` cho dữ liệu cũ để không bao giờ tự xóa mất ngày hẹn khi `loadState` / `mergeCloud` chạy qua bộ lọc.
   - Toàn bộ bản đồ con (`done`, `approaches`, `choices`, `claimed`, `flags`, `perks`, `inspected`, `stepBase`) và mảng `echoes` đều được sắp xếp khóa tăng dần theo mã từ điển ngay khi ghi và khi khử nhiễu; `cloudBody` lọc bỏ `savedAt` và `main.js` ghi vị trí + trạng thái trước tín hiệu `pagehide`, đảm bảo `JSON.stringify(cloudBody(local)) === JSON.stringify(cloudBody(cloud))` (`sameSave === true`), triệt tiêu hiện tượng bật nhầm bảng xung đột lưu mây sau `pagehide`. Khi `sg.claimed` chạm trần `96`, `claimSagaKey` chỉ dọn các khóa lặp theo ngày có hậu tố `YYYY-MM-DD` (cũ nhất trước) và không bao giờ xóa mốc vĩnh viễn (`quest:*`, `t3:*`, `t4:ascended`, `t4:legacy_*`). `sagaState(state, today = null)` giữ nguyên `daily.date` khi không truyền ngày mới, còn tĩnh tọa tích lũy số giây phân số và chỉ chốt số nguyên `<= 1 Hz` (lưu định kỳ 5 giây). Tổng dung lượng `JSON.stringify(state.saga)` luôn `< 1,8 KB` (`< 0,7%` hạn mức `256 KB` của `worker/auth.js`).

### 4.3 Cổng từ vựng & Trạm tương tác iOS App Store Guideline 4.3(b)

Khi chạy ở cấu hình iOS Học Quán (`!FEATURES.divination`), kịch bản kiểm định `scripts/verify-ios-review-path.mjs` quét trực tiếp toàn bộ `innerText` của `#hq-overlay` ngay khi vào màn chơi:

- **Sửa đúng mã trạm tương tác ở `M12`**: Trong `src/game/world.js` và `src/game/main.js`, `'vanxuong'` và `'laoquan'` là mã phòng (`ROOMS`), đi qua cửa phòng không gọi `visitStation`. Nhánh `!divinationEnabled` của `M12` kiểm chính xác mã trạm **`'m_vanxuong'`** và **`'m_laoquan'`**, kết hợp bài đọc cổ học và câu đố `evalConstraint` — đảm bảo 100% hoàn thành được trên iOS.
- **Chuẩn hóa toàn bộ nhãn động và từ cấm**:
  - Sử dụng động `TEXT.point` (*«Điểm Tu Học»* thay cho *«Phúc Khí»* / *«PK»*) và `TEXT.book` (*«Sổ Tu Học»* thay cho *«Sổ Mệnh»*).
  - Đổi nhãn hai nút trong `meritBody` (`src/game/main.js`) thành `🛡 Tịnh tâm ngày · 30 Điểm Tu Học` / `🛡 Tịnh tâm tuần · 80 Điểm Tu Học`, và đổi nhãn tab trong `src/game/places-ui.js` thành `Tĩnh tâm · tu học` / `Điểm tu học gần nhất` khi `!FEATURES.divination`.
  - Đặt `phan_quan` ở sân ngoài Càn Cung `(-88, 0, -112)` mở hộp thoại Saga riêng thay vì đi qua `templeBody` có nghi thức Thái Tuế; đặt `truclam_thiensu` ở chế độ **`aiEnabled: 'kichban'`** (100% kịch bản đóng theo `VC-034`, không bao giờ gọi LLM).
  - Kiểm tra tự động toàn bộ văn bản nhánh `!divination` đạt **0 kết quả khớp** trên cả 4 bộ lọc: `IOS_BANNED_RE` (`/xin\s*xăm|bói|giải\s*hạn|đổi\s*vận|thầy\s*bói|xem\s*bói|phúc\s*khí|sổ\s*mệnh|đoán\s*mệnh|cải\s*mệnh|cúng\s*sao/iu`, không dùng `\b`), `SCARE_WORDS_RE`, `HANZI_RE` và `BANNED_VI_WORDS_RE`.

### 4.4 Trần bộ nhớ 1 Tiên Phủ (`T_MAX = 1`) trên Safari iOS (~1,5 GB) & 10 Luật Hình ảnh 3D

Nhật ký thực nghiệm trên Safari iOS (`FEEDBACK_LOG.md`) chứng minh rằng tab trình duyệt di động có trần bộ nhớ hợp nhất CPU + GPU khoảng `~1,5 GB`: nếu dựng đồng thời 2 Tiên Phủ trên Cửu Trọng Thiên, đỉnh bộ nhớ vọt từ `1.099 MB` lên `1.864 MB` và hệ điều hành lập tức đóng trang. Hệ thống thi hành 3 biện pháp kỹ thuật cứng:

1. **Hình học điểm đáp `anchor` cách ly bán kính `T_NEAR = 640 m`**:
   - Trên Cửu Trọng Thiên, `Quân Thiên Phủ` (`h = 283`, hành Thổ) nằm ở tâm `(5526, 1750)`. Cổng `Nam Thiên Môn (5526, 2055)` chỉ cách tâm `283` đúng `305 m < 640 m`, còn cổng ngoài của 4 phủ Đông/Nam/Tây/Bắc (`284, 290, 288, 286`) cách tâm `283` là `635,5 m < 640 m` — nếu đáp ở cổng ngoài sẽ kích hoạt dựng chồng cả phủ ngoài lẫn phủ trung tâm `283`!
   - Vì vậy, `TIEN_PHU_BY_ELEMENT` và `TIEN_PHU_COURTYARD_ANCHORS` đặt điểm đáp `anchor` của cả 4 Tiên Phủ ngoài lùi sâu vào sân trong (`(6186, 0, 1750)`, `(5526, 0, 2410)`, `(4866, 0, 1750)`, `(5526, 0, 1090)`), cách tâm `Quân Thiên Phủ (5526, 1750)` **đúng `660 m > 655 m > T_NEAR (640 m)`**. Dịch chuyển `M15` đáp thẳng xuống `anchor` (bỏ qua `Nam Thiên Môn`) và nếu trên iOS đang có phủ khác trong bộ nhớ thì dọn sạch bộ đệm trước khi dựng phủ đích, giữ nghiêm bất biến **`T_MAX = 1` Tiên Phủ**.
2. **Tuân thủ `ART_BIBLE.md` cho cột mốc & đạo cụ (`0 PointLight`, `0 LatheGeometry`, `0 ShaderMaterial`)**:
   - Cột mốc dẫn đường tái sử dụng đế cổng đá bát giác PBR nướng sẵn trong `public/models/estate-fixtures.glb` đặt sát mặt đất `groundY` (`y_min = 0`) kèm bóng tiếp xúc, kết hợp dải lụa sáng `MeshBasicMaterial` tiền khởi tạo (không tạo `THREE.PointLight` động, không biên dịch shader giữa khung hình).
3. **Giải phóng triệt để GPU/CPU (`releaseRig`, `pause`, `resume`, `dispose`)**:
   - Mọi nhân vật `SkinnedMesh` dựng lười khi rời xa `> 95–100 m`, bấm `#hq-exit` (`pause()`) hoặc hủy cảnh (`dispose()`) đều đi qua `releaseRig` gọi tường minh `child.skeleton.dispose()`, đồng thời gọi `renderer.trimCache()`. Bộ kiểm thử `test-saga-world-ui.mjs` chạy 25 chu kỳ đi vào / rời xa liên tiếp xác nhận toàn bộ bộ đếm `stats()` (`spots`, `spawnedNpcs`, `skeletons`, `beaconGeos`, `beaconMats`, `timers`) đều trở về **đúng `0`**.

### 4.5 Chuẩn màn hẹp `360–390 px`, Chống giao cắt HUD & Trợ năng WAI-ARIA

1. **Bố cục không tràn ngang (`0 px`) và không đè lớp trên màn `360 / 375 / 390 px`**:
   - Thẻ theo dõi nhiệm vụ `.hq-qtrack` được gắn vào `.hq-stage` (`left: 8px; top: 8px; width: min(244px, calc(100% - 120px))`), tự động nằm dưới thanh chỉ số `.hq-hud` và thanh cảnh báo `#hq-savefail`, chừa trọn góc phải cho `.hq-minimap-wrap`, tự ẩn khi thẻ tân thủ `.hq-tut` đang mở rộng hoặc khi đang thao tác cận cảnh `.hq-career-working`, và tự dịch xuống dưới khi `.hq-career-hud` hiển thị.
   - Trên thiết bị cảm ứng (`@media (pointer: coarse)`), thanh công cụ `.hq-dock.hq-fan` có 8 nút tròn `56 × 56 px`. Để nút thứ 7 và thứ 8 không đè lên nút 4–5 của vòng trong hay chạm vào cụm nút bay `#hq-altpad`, `src/game/saga.css` đặt nút 7 tại `translate(-92px, -216px)` và nút 8 tại `translate(-216px, -92px)` (đối xứng `+92px` / `+216px` cho chế độ tay trái `.hq-mobile.hq-left`) trên **Vòng 3 (`R ≈ 234,8 px`)** — đảm bảo khoảng cách tâm-tới-tâm đôi một `>= 72,1 px`, tách biệt `#hq-altpad` và nằm gọn trong bề rộng `360 px`.
   - Thanh 4 ngăn Sổ tay `.hq-saga-tabs` tự động xếp lưới `2 × 2` ở khung nhìn `< 440 px` và `1 × 4` từ `440 px` trở lên, mọi nút chạm đều đạt `min-height: 44px; min-width: 44px; font-size >= 13px`.
2. **Trợ năng bàn phím WAI-ARIA & Khóa an toàn khủng hoảng đồng bộ**:
   - Thanh ngăn tuân thủ mẫu `role="tablist"` / `role="tab"` / `role="tabpanel"` với `aria-selected`, `tabindex="0|-1"` và điều hướng phím `ArrowLeft`, `ArrowRight`, `Home`, `End`.
   - Hộp thoại trong `#hq-panel` duy trì vòng bẫy tiêu điểm `Tab` / `Shift+Tab` và trả tiêu điểm về nút mở ban đầu khi đóng; các phím tắt `KeyJ`, `KeyV` kiểm tra `isEditableTarget(document.activeElement)` để không cướp phím khi người chơi đang gõ chữ.
   - **Khóa cứng `hasActiveCrisisLock`**: Khi người chơi nhập nội dung chạm ngưỡng khủng hoảng tâm lý ở ô tâm niệm `M15` và khung hỗ trợ `.hq-crisis-btns` xuất hiện, `hasActiveCrisisLock()` chặn hoàn toàn phím `Escape`, thao tác bấm nền ngoài và nút đóng `#hq-panel-close` cho tới khi người chơi chủ động bấm nút xác nhận trong khung hỗ trợ.
   - **Chống nhiễu đọc màn hình**: Thẻ `.hq-qtrack` đặt `aria-live="off"` (tránh đọc dồn dập số mét mỗi khung hình), chỉ phát thông báo qua vùng ẩn duy nhất `#hq-saga-sr` (`aria-live="polite"`) khi chuyển mốc nhiệm vụ hoặc khi một hướng tiếp cận vừa đủ điều kiện hoàn thành.

---

## 5. Ánh Xạ Bản Đồ Mã (`docs-game-gen.mjs`), Kiểm Thử & Giới Hạn Phạm Vi

### 5.1 Quy hoạch chương trong `scripts/docs-game-gen.mjs` (`Chưa gán chương: 0`)

Toàn bộ 7 tệp `saga-*` cùng các mô-đun chưa gán chương trước đó đã được quy hoạch đầy đủ vào bảng `CH` của `scripts/docs-game-gen.mjs` (giữ nguyên `i18n.js` ở Chương `22`):

- **Chương `10` (Thế giới)**: bổ sung `street-quarter-plan.js`, `street-quarter3d.js`, `seating.js`.
- **Chương `11` (Mệnh và nhân vật)**: bổ sung `saga-state.js`, `saga-data.js`, `saga-core.js` (cùng `goals.js`, `goals-ui.js`), đồng thời xuất tự động hằng số và bảng dữ liệu của `saga-state.js` & `saga-data.js` vào phụ lục `A3-so-lieu.md`.
- **Chương `15` (Nhà ở và phương tiện)**: bổ sung `estate-decor.js`, `estate-level-physics.js`, `estate-levels.js`, `estate-sites.js`, `estate-tower-levels.js`, `estate-walk-ui.js`.
- **Chương `21` (NPC và AI)**: bổ sung `npc-navigation.js`, `saga-world.js`.
- **Chương `22` (Giao diện, điều khiển)**: giữ `i18n.js`, bổ sung `saga-waypoint.js`, `saga-ui.js`, `saga.css`.
- **Chương `30` (Kỹ thuật client)**: bổ sung `crashlog.js`, `lean.js`, `sky-aaa.js` (cùng `fx-creatures.js`, `fx-juice.js`).

### 5.2 Kết quả kiểm thử nghiệm thu

| Lệnh kiểm định | Kết quả | Phạm vi bảo chứng |
|---|---|---|
| `npm run test:game:saga` | **30/30 nhóm kiểm tra ĐẠT** (`15 + 9 + 6`) | Mô-đun lá `saga-state` 0 import, `sameSave` & lọc `savedAt`, 0 lộ ngày sinh, bảo toàn `daily.date` & mốc vĩnh viễn sau 120 ngày, 100% đối xứng manh mối 3D + `T1`, sa bàn Dương Trạch `M08` (`>= 75`), đặc quyền `guild_shift_bonus` & kẹp `bn` (`1 \| 1.1`), ma trận 360 đường đi 0 soft-lock, định tuyến 10 phòng cố định + `Hạc Vân Đài` + Tiên Phủ `660 m`, `createCharacter(id, opts)` + ID GLB không `.glb`, 25 chu kỳ `releaseRig`/`dispose` 0 rò rỉ, WAI-ARIA & `hasActiveCrisisLock` |
| `npm run docs:check` | **14/14 quy tắc ĐẠT (`V1–V14`)** | 100% mô-đun có mặt trong `A1` (`Chưa gán chương: **0**`), 100% bộ test trong `A2`, phụ lục khớp mã sống (`--check`), ngân sách dòng & «Con số nhanh» ở `docs/game/README.md` khớp tuyệt đối |
| `npm run build` | **Exit 0** | Đóng gói sản phẩm Vite sạch lỗi cú pháp, đường dẫn mô-đun và CSS |

### 5.3 Chưa đạt / Chưa làm trong phạm vi tài liệu & kiểm định kiến trúc này (Theo `AGENTS.md`)

- **Chưa đo hiệu năng trực tiếp trên thiết bị iPhone vật lý cho riêng cảnh `M15` Cửu Trọng Thiên**: Trần bộ nhớ 1 Tiên Phủ (`anchor` cách `660 m > T_NEAR = 640 m`) và vòng đời giải phóng `skeleton.dispose()` đã được khóa bằng toán học không gian và kiểm thử tự động 25 chu kỳ trong `scripts/test-saga-world-ui.mjs`, song vẫn cần ghi nhận thêm nhật ký thực địa trên Safari iPhone thật sau khi triển khai bản dựng mới.
- **Nhiệm vụ Hành Trình Liên Hoàn chấm tiến độ phía máy khách kết hợp trần thưởng ngày trong `state.js`**: Cũng như hệ giải án và `Chân Nghề` hiện hành, phần thưởng tiền đồng của `M01–M15` ghi vào ví máy cục bộ (kẹp cứng `<= 180 đồng/nhiệm vụ`, `0 Ngọc`) trong khi chờ lộ trình chuyển toàn bộ ví tiền lên máy chủ hoàn toàn (`VC-013`).
