<!-- TỆP SINH TỰ ĐỘNG bởi scripts/docs-game-gen.mjs — KHÔNG SỬA TAY. Sinh lại: node scripts/docs-game-gen.mjs -->
# A3 · Số liệu hệ thống (hằng số và bảng dữ liệu của các mô-đun thuần)

> Sinh từ mã nguồn. Khi một con số ở chương khác lệch với tệp này thì **tệp này (tức là mã đang chạy) thắng** và chương kia phải sửa.

Mỗi mục là một mô-đun: bảng hai cột cho hằng số, rồi mỗi bảng dữ liệu một bảng. Ô dài bị cắt bằng «…»; cần đủ thì mở mã.

## 11 · Mệnh và nhân vật

### `progress.js`

**`GIATRI`** (5)

| id | lv | vip | name | desc |
|---|---|---|---|---|
| aura | 2 | true | Hào quang hộ thể | vòng sáng dưới chân theo màu hành |
| motes | 4 | true | Linh khí quanh thân | linh khí của hành bay quanh người |
| trail | 6 | true | Vệt sáng bộ pháp | để lại vệt sáng khi chạy |
| fly | 8 | true | Ngự kiếm phi hành | bay lượn trên kiếm, vượt núi sông |
| halo | 10 | false | Pháp quang sau lưng | vầng pháp quang lớn sau lưng |

**`WX_GIATRI`** (5)

| khoá | name | mote | color |
|---|---|---|---|
| 木 | Thanh Mộc | lá non | #58c46a |
| 火 | Ly Hỏa | đốm lửa | #ff6a3c |
| 土 | Hậu Thổ | bụi vàng | #d9a64a |
| 金 | Canh Kim | ánh kim | #f2e6b8 |
| 水 | Huyền Thủy | giọt nước | #4f9cff |

### `state.js`

| hằng số | giá trị |
|---|---|
| `CASES_PER_DAY` | 3 |
| `CASE_GAIN_CAP` | 60 |
| `CASE_REWARD` | {"npcMax":15,"classical":25} |
| `DESK_REWARD` | 15 |
| `HOME_DAILY_CAP` | 40 |
| `INCENSE_MS` | 180000 |
| `KEY` | huyenquan:v1 |
| `LAMP_REWARD` | {"first":10,"daily":3} |
| `STATION_IDS` | ["thay","compass","xam","huong","lich","tra","sen","trach","duongtrach","dieuhau","thuvien","hophon","tuvi","tuongphap","cachcuc","que","tangy","m_vanxuong","m_daumau","m_laoquan","vanbia","van0","van… |

**`ACHIEVEMENTS`** (24)

| id | name | desc |
|---|---|---|
| first_chart | Lần đầu gặp thầy | Lập lá số đầu tiên |
| family | Gia phả nhỏ | Có 3 hồ sơ trong Sổ Mệnh |
| compass | Biết đường về | Xem La Bàn Đài |
| first_stick | Thẻ đầu tiên | Nhận một thẻ xăm |
| top_stick | Thượng thượng | Nhận thẻ Thượng Thượng |
| patience | Kiên nhẫn | Ba lần keo chưa thuận trong một phiên |
| incense7 | Hương khói | Thắp nhang 7 ngày khác nhau |
| tea60 | Trà đạo | Tổng 60 phút ngồi trà |
| lantern5 | Đèn trôi | Thả 5 đèn hoa đăng |
| streak3 | Ba ngày liền | Chuỗi 3 ngày |
| streak7 | Một tuần thong thả | Chuỗi 7 ngày |
| walker | Dạo quán | Ghé đủ 34 gian |
| luyenkhi | Bước vào tu đạo | Đột phá lên Luyện Khí |
| trucco | Trúc Cơ | Đột phá lên Trúc Cơ |
| kimdan | Kim Đan | Đột phá lên Kim Đan |
| nguyenanh | Nguyên Anh | Đột phá lên Nguyên Anh |
| phaikhoidau | Khai môn | Học tầng đầu một pháp môn |
| phaidangphong | Đăng phong | Một pháp môn đạt tầng 3 |
| anca | An cư | Có nhà riêng đầu tiên |
| kiepdauthai | Kiếp mới | Đầu thai kiếp đầu |
| bkiep | Ba kiếp người | Đầu thai ba lần |
| phithang | Phi thăng | Đắc Đạo rồi phi thăng — Chân Nhân |
| anco8 | Thông Án Cổ | Vượt 8 bộ Án Cổ, mỗi án ≥ 60% |
| tulap50 | Tự lập | Cả đời kiếm được 50 đồng |

**`CAPS`** (5)

| khoá | giá trị |
|---|---|
| teaPerDay | 15 |
| sticksPerDay | 3 |
| maxProfiles | 5 |
| keepSticks | 30 |
| keepLanterns | 50 |

**`REWARD`** (7)

| khoá | giá trị |
|---|---|
| chart | 10 |
| compass | 5 |
| stick | 3 |
| huong | 5 |
| lich | 2 |
| lantern | 3 |
| tasks | 5 |

**`TEAS`** (4)

| id | name | min | color |
|---|---|---|---|
| sen | Trà Sen | 0 | #c9b46a |
| lai | Trà Lài | 30 | #d8cf8c |
| olong | Trà Ô Long | 100 | #b0702c |
| shan | Trà Shan Tuyết | 250 | #8fa64a |

**`TITLES`** (5)

| min | name |
|---|---|
| 0 | Khách Vãng Lai |
| 30 | Khách Quen |
| 100 | Môn Sinh |
| 250 | Đệ Tử |
| 500 | Tri Âm Huyền Quán |

### `cosmetics.js`

| hằng số | giá trị |
|---|---|
| `CHECKIN` | [0,0,0,0,0,0,0] |
| `LEVEL_GIFT` | 0 |
| `RARITY` | [null,{"name":"Phàm","color":"#b9b2a4"},{"name":"Linh","color":"#6fd48a"},{"name":"Huyền","color":"#5aa8ff"},{"name":"Tiên","color":"#c58bff"},{"name":"Thần","color":"#ffc44a"}] |
| `SET_BONUS` | 0.1 |
| `VIP_DAILY` | 0 |

**`DEFAULT_EQUIP`** (5)

| khoá | giá trị |
|---|---|
| robe | y_menh |
| aura | aura_menh |
| trail | trail_menh |
| mount | kiem |
| frame | khung_tron |

**`ITEMS`** (64)

| id | slot | name | rarity | free | desc | price | look | unlock | set | sacred | waterWalk |
|---|---|---|---|---|---|---|---|---|---|---|---|
| y_menh | robe | Bản Mệnh Y | 1 | true | Áo theo Dụng thần, đai theo Hỷ thần — phẩm phục nhập môn. |  |  |  |  |  |  |
| y_bach | robe | Bạch Y Thư Sinh | 2 |  | Áo trắng đai lam, nhã như thư sinh lên kinh. | {"xu":144000} | {"pri":[0.12,0.06,0.96],"acc":[0.58,0.35,0.6]} |  |  |  |  |
| y_tu | robe | Tử Y Thượng Khách | 4 |  | Tử khí đông lai — áo tím của thượng khách. | {"ngoc":380} | {"pri":[0.78,0.6,0.55],"acc":[0.12,0.7,0.9]} | {"vip":true} |  |  |  |
| y_moc | robe | Thanh Mộc Tiên Y | 3 |  | Lục tùng thêu lá liễu, đai vàng. | {"ngoc":160} | {"pri":[0.36,0.6,0.6],"acc":[0.12,0.7,0.85]} |  | moc |  |  |
| y_hoa | robe | Ly Hỏa Chân Bào | 3 |  | Đỏ son như lửa luyện đan. | {"ngoc":160} | {"pri":[0.99,0.82,0.8],"acc":[0.1,0.85,0.95]} |  | hoa |  |  |
| y_tho | robe | Hậu Thổ Đạo Bào | 3 |  | Hoàng bào đạo sĩ, vững như núi. | {"ngoc":160} | {"pri":[0.1,0.7,0.78],"acc":[0.06,0.6,0.45]} |  | tho |  |  |
| y_kim | robe | Canh Kim Kiếm Bào | 3 |  | Bạch kim ánh bạc của kiếm tu. | {"ngoc":160} | {"pri":[0.12,0.08,0.95],"acc":[0.12,0.25,0.75]} |  | kim |  |  |
| y_thuy | robe | Huyền Thủy Long Bào | 3 |  | Lam huyền thăm thẳm như vực rồng. | {"ngoc":160} | {"pri":[0.62,0.65,0.4],"acc":[0.52,0.55,0.8]} |  | thuy |  |  |
| y_tien_thanh | robe | Thanh Vân Tiên Y | 3 |  | Xanh mộc chuẩn thêu mây vàng thổ — áo tu hành thanh nhã. | {"ngoc":180} | {"pri":[0.36,0.72,0.58],"acc":[0.082,0.7,0.7]} |  |  |  |  |
| y_tien_lam | robe | Tích Thủy Tiên Y | 3 |  | Lam chuẩn thuỷ viền ánh bạc — sâu như nước thu. | {"ngoc":180} | {"pri":[0.616,0.68,0.62],"acc":[0.113,0.2,0.85]} |  |  |  |  |
| y_tu_tien | robe | Vân Du Tiên Bào | 4 |  | Bạch ngân bào (#cfc8b8) viền vàng thổ (#c99a4a) — phong thái tiên khách vân du. | {"ngoc":260} | {"pri":[0.113,0.2,0.92],"acc":[0.082,0.75,0.72]} |  | tucien |  |  |
| tram_go | head | Trâm Gỗ Đào | 1 |  | Trâm gỗ đào cài búi tóc — trừ tà, giữ tâm. | {"xu":36000} |  |  |  |  |  |
| dao_quan | head | Ngân Đạo Quan | 3 |  | Đạo quan bạc cài búi, đạo sĩ chính tông. | {"ngoc":120} |  |  | kim |  |  |
| quan_la | head | Liễu Diệp Quan | 3 |  | Vòng lá liễu xanh quanh búi tóc. | {"ngoc":120} |  |  | moc |  |  |
| kim_quan | head | Tử Kim Quan · Lông Trĩ | 4 |  | Kim quan cắm đôi lông trĩ dài — phong thái tướng quân. | {"ngoc":220} |  |  | hoa |  |  |
| dau_lap | head | Đấu Lạp Mạng Sa | 3 |  | Nón lá rộng vành buông mạng — giang hồ ẩn sĩ. | {"ngoc":120} |  |  | tho |  |  |
| tram_ngoc | head | Bích Ngọc Trâm | 3 |  | Trâm ngọc lam rủ tua châu. | {"ngoc":120} |  |  | thuy |  |  |
| quan_sen | head | Mũ Sen Vàng | 5 |  | Mũ sen vàng — nhận bằng tu tập: cấp 10. | {"xu":900000} |  | {"level":10} |  | true |  |
| khan_tran | head | Khăn Trán Tiểu Nhị | 1 |  | Khăn trán đỏ sẫm buộc sau gáy — tiểu nhị chạy bàn. | {"xu":30000} |  |  |  |  |  |
| non_la | head | Nón Lá Giang Hồ | 1 |  | Nón lá rộng vành vành tre quai cằm — che nắng đường xa. | {"xu":42000} |  |  |  |  |  |
| ngoc_quan | head | Ngân Ngọc Đạo Quan | 4 |  | Đạo quan bạc gắn ngọc bích — chính thống tiên môn. | {"ngoc":220} |  |  | tucien |  |  |
| kiem_go | back | Kiếm Gỗ Đào | 1 |  | Thanh kiếm gỗ đào đeo chéo lưng. | {"xu":72000} |  |  |  |  |  |
| kiem_moc | back | Thanh Trúc Kiếm | 3 |  | Kiếm bao trúc xanh. | {"ngoc":140} |  |  | moc |  |  |
| ho_lo | back | Tử Kim Hồ Lô | 3 |  | Hồ lô đựng đan dược, đeo bên hông lưng. | {"ngoc":140} |  |  | tho |  |  |
| kiem_bao | back | Song Kiếm Hàn Quang | 4 |  | Đôi kiếm bạc bắt chéo sau lưng. | {"ngoc":240} |  |  | kim |  |  |
| o_giay | back | Ô Giấy Dầu Vẽ Sen | 3 |  | Ô giấy dầu xếp gọn đeo lưng. | {"ngoc":140} |  |  | thuy |  |  |
| canh_phuong | back | Phượng Hỏa Dực | 4 |  | Đôi cánh lửa phượng hoàng khẽ đập. | {"ngoc":320} |  |  | hoa |  |  |
| canh_hac | back | Tiên Hạc Dực | 4 |  | Đôi cánh hạc trắng viền đen. | {"ngoc":320} |  |  |  |  |  |
| phap_luan | back | Bát Quái Kim Hoàn | 5 |  | Vòng bát quái vàng xoay sau lưng — nhận bằng tu tập: cấp 12. | {"xu":960000} |  | {"level":12} |  | true |  |
| tui_vai | back | Túi Vải Hành Trang | 1 |  | Túi vải thô lòi tói buộc miệng — đựng đồ đường dài. | {"xu":66000} |  |  |  |  |  |
| binh_ruou | back | Bình Rượu Hồ Lô | 2 |  | Hồ lô vàng hổ phách nút gỗ đeo hông — bạn đường khách giang hồ. | {"xu":144000} |  |  |  |  |  |
| ong_quyen | back | Ống Quyển Trúc Giản | 3 |  | Ống gỗ đựng thư quyến, dây đỏ rủ ngọc ấn. | {"ngoc":150} |  |  | tucien |  |  |
| quat_giay | hand | Quạt Giấy Thư Pháp | 1 |  | Quạt giấy viết chữ «Đạo». | {"xu":54000} |  |  |  |  |  |
| phat_tran | hand | Phất Trần Bạch Vĩ | 2 |  | Phất trần lông trắng của đạo sĩ. | {"xu":156000} |  |  |  |  |  |
| den_long_tay | hand | Đăng Lung Dạ Hành | 2 |  | Đèn lồng cầm tay, sáng thật khi đêm. | {"xu":156000} |  |  |  |  |  |
| la_ban_tay | hand | La Bàn Tam Hợp | 3 |  | La bàn đồng cầm tay của thầy địa lý. | {"ngoc":130} |  |  |  |  |  |
| quat_long | hand | Vũ Phiến Gia Cát | 4 |  | Quạt lông trắng của quân sư. | {"ngoc":260} |  |  |  |  |  |
| trang_hat | hand | Tràng Hạt Ngọc | 3 |  | Chuỗi hạt ngọc xen vàng cầm tay — tĩnh tâm mỗi bước. | {"ngoc":160} |  |  | tucien |  |  |
| aura_menh | aura | Gia Trì Bản Mệnh | 1 | true | Hào quang theo hành Dụng thần (mở theo cấp). |  |  |  |  |  |  |
| aura_dao | aura | Đào Hoa Phi Vũ | 3 |  | Cánh đào bay quanh người. | {"ngoc":150} |  |  | moc |  |  |
| aura_lua | aura | Tam Muội Chân Hỏa | 4 |  | Lửa tam muội bốc dưới chân. | {"ngoc":260} |  |  | hoa |  |  |
| aura_batquai | aura | Bát Quái Trận | 4 |  | Trận bát quái vàng xoay dưới chân. | {"ngoc":260} |  |  | tho |  |  |
| aura_set | aura | Cửu Thiên Lôi Quang | 4 |  | Tia sét tím lách tách quanh thân. | {"ngoc":260} |  |  | kim |  |  |
| aura_tuyet | aura | Hàn Tuyết Phiêu | 3 |  | Tuyết bay lả tả quanh người. | {"ngoc":150} |  |  | thuy |  |  |
| aura_sen | aura | Vệt Sen Vàng | 5 |  | Sen vàng nở dưới chân — nhận bằng tu tập: cấp 8. | {"xu":840000} |  | {"level":8} |  | true |  |
| trail_menh | trail | Bộ Pháp Bản Mệnh | 1 | true | Vệt sáng theo hành (mở ở cấp 6). |  |  |  |  |  |  |
| hai_ho_than | trail | Hài Hộ Thân | 3 |  | Hài thêu phù thủy văn — bước trên mặt nước như trên đất, bọt nước bắn nhẹ theo chân. | {"ngoc":300} |  |  |  |  | true |
| dinh_thuy_chau | trail | Định Thủy Châu | 4 |  | Ngọc trấn thủy — mỗi bước trên nước nở một đài sen (Bộ Bộ Sinh Liên). | {"ngoc":600} |  |  |  |  | true |
| trail_may | trail | Đằng Vân Bộ | 2 |  | Mây trắng cuộn theo bước chân. | {"xu":180000} |  |  |  |  |  |
| trail_sen | trail | Liên Hoa Bộ | 3 |  | Cánh sen hồng rơi theo bước. | {"ngoc":120} |  |  |  |  |  |
| trail_lua | trail | Hỏa Vân Bộ | 3 |  | Đốm lửa bám gót. | {"ngoc":120} |  |  |  |  |  |
| trail_bang | trail | Băng Phách Bộ | 3 |  | Tinh thể băng lấp lánh. | {"ngoc":120} |  |  |  |  |  |
| trail_sao | trail | Tinh Hà Bộ | 4 |  | Bụi sao vàng lấp lánh như dải ngân hà. | {"ngoc":220} |  |  |  |  |  |
| kiem | mount | Ngự Kiếm | 1 | true | Thanh kiếm bay dưới chân. |  |  |  |  |  |  |
| may | mount | Cân Đẩu Vân | 3 |  | Cưỡi mây cân đẩu. | {"ngoc":200} |  |  |  |  |  |
| ho_lo_bay | mount | Hồ Lô Phi Hành | 3 |  | Cưỡi hồ lô tím vàng. | {"ngoc":200} |  |  |  |  |  |
| dai_sen | mount | Đài Sen Mây | 4 |  | Đứng trên đài sen vàng — nhận bằng tu tập: cấp 6. | {"xu":540000} |  | {"level":6} |  | true |  |
| duc | mount | Ngũ Hành Dực | 4 |  | Đôi cánh năng lượng theo hành Dụng thần — lơ lửng tự do, bụi sao lấp lánh. | {"ngoc":420} |  |  |  |  |  |
| hac | mount | Tiên Hạc | 5 |  | Cưỡi hạc trắng sải cánh — dành cho thượng khách. | {"ngoc":780} |  | {"vip":true} |  |  |  |
| khung_tron | frame | Khung Mộc | 1 | true | Khung tên mặc định. |  |  |  |  |  |  |
| khung_may | frame | Tường Vân | 2 |  | Viền mây lành. | {"xu":108000} |  |  |  |  |  |
| khung_sen | frame | Liên Đài | 3 |  | Viền sen hồng. | {"ngoc":90} |  |  |  |  |  |
| khung_ngoc | frame | Bích Ngọc | 3 |  | Viền ngọc bích. | {"ngoc":90} |  |  |  |  |  |
| khung_long | frame | Kim Long | 5 |  | Viền rồng vàng — điểm danh 7 ngày liền. | {"ngoc":480} |  | {"streak":7} |  |  |  |

**`SETS`** (6)

| id | wx | name | pieces |
|---|---|---|---|
| moc | 木 | Thanh Mộc Tiên Tông | ["y_moc","quan_la","kiem_moc","aura_dao"] |
| hoa | 火 | Ly Hỏa Chân Tông | ["y_hoa","kim_quan","canh_phuong","aura_lua"] |
| tho | 土 | Hậu Thổ Đạo Tông | ["y_tho","dau_lap","ho_lo","aura_batquai"] |
| kim | 金 | Canh Kim Kiếm Tông | ["y_kim","dao_quan","kiem_bao","aura_set"] |
| thuy | 水 | Huyền Thủy Long Tông | ["y_thuy","tram_ngoc","o_giay","aura_tuyet"] |
| tucien | 金 | Vân Du Tiên Môn | ["y_tu_tien","ngoc_quan","ong_quyen","trang_hat"] |

**`SLOTS`** (8)

| id | name | icon |
|---|---|---|
| robe | Phẩm phục | 👘 |
| head | Mũ · trâm | 👑 |
| back | Sau lưng | 🗡️ |
| hand | Cầm tay | 🪭 |
| aura | Hào quang | ✨ |
| trail | Vệt bước | 👣 |
| mount | Ngự vật | ☁️ |
| frame | Khung tên | 🏷️ |

### `tutorial.js`

**`STEPS`** (8)

| id | event | title | hint | reward | station |
|---|---|---|---|---|---|
| chart | chart | Lập lá số | Khắc bát tự của bạn ở cổng quán — mọi thầy bói trong thành sẽ xem theo lá số này. | 5 |  |
| ask | askMaster | Hỏi Thầy Tử Bình một câu | Tới Bàn Thầy Tử Bình ở Sơn Môn, gõ bất kỳ câu hỏi nào về đời mình — thầy trả lời theo lá s… | 10 | thay |
| que | que | Xem quẻ ngày | Mở Bảng Lịch xem hôm nay thuận hay nên thủ, giờ nào tốt. | 5 | lich |
| travel | travel | Đi xe ngựa | Thành rộng hơn 4 km — bấm bản đồ nhỏ góc trên bên phải, chọn một trạm xe ngựa (chấm đỏ) để… | 5 |  |
| buy | buy | Mua một món ở tiệm | Nhà mặt đường là cửa hàng — vào một tiệm, hỏi chủ tiệm và mua thử một món. | 5 |  |
| shift | shift | Nhận một ca việc | Mỗi tiệm treo bảng Chiêu công sát cửa — nhận một ca để kiếm tiền. | 5 |  |
| pray | pray | Thắp hương ở một miếu | Mỗi miếu thờ một vị thần, có thầy giữ miếu xem bói riêng (xin xăm, tài vận, hạn năm…). | 5 |  |
| estate | estate | Xem một căn nhà rao bán | Nhà treo biển BÁN — vào xem giá, mua về bày phong thủy để mỗi ngày nhận Phúc Khí. | 10 |  |

### `spawn.js`

**`WARD_OF_WX`** (5)

| khoá | giá trị |
|---|---|
| 水 | kan |
| 木 | zhen |
| 火 | li |
| 土 | gen |
| 金 | qian |

**`WX_VI`** (5)

| khoá | giá trị |
|---|---|
| 水 | Thủy |
| 木 | Mộc |
| 火 | Hỏa |
| 土 | Thổ |
| 金 | Kim |

### `features.js`

| hằng số | giá trị |
|---|---|
| `IOS` | false |

**`FEATURES`** (6)

| khoá | giá trị |
|---|---|
| stations | ["thay","compass","xam","huong","lich","tra","sen","an0","an1","an2","trach","duongtrach",… |
| divination | true |
| wishes | true |
| ai | true |
| personaAi | false |
| gamePersona | true |

### `saga-state.js`

| hằng số | giá trị |
|---|---|
| `FORBIDDEN_BIRTH_KEYS` | ["birth","birthdate","birthkey","birthday","day","dob","hour","minute","month","year"] |
| `MAIN_QUEST_IDS` | ["m01","m02","m03","m04","m05","m06","m07","m08","m09","m10","m11","m12","m13","m14","m15"] |
| `SAGA_DAILY_PK_CAP` | 20 |
| `SAGA_DONG_MAX` | 180 |
| `SAGA_INSCRIPTION_MAX` | 240 |
| `SAGA_MAX_CLAIMED` | 96 |
| `SAGA_MAX_ECHOES` | 64 |
| `SAGA_MAX_FLAGS` | 64 |
| `SAGA_MAX_INSPECTED` | 96 |
| `SAGA_MAX_PERKS` | 32 |
| `SAGA_MOTTO_MAX` | 60 |
| `SAGA_PK_MAX` | 35 |
| `SAGA_STATE_VERSION` | 1 |
| `STEP_BASE_KEYS` | ["boatTrips","casesTotal","classicalCount","craftCount","deskCount","earnedDong","meritScore","mineCount","sitTotalSecs","spentDong","teaMin","waterCarries"] |
| `VALID_APPROACHES` | ["chinh_phap","thuc_nghe","quyen_bien"] |
| `VALID_TRACK_KINDS` | ["main","followup","fate","career","tutorial","goal"] |

### `saga-data.js`

| hằng số | giá trị |
|---|---|
| `BANNED_VI_WORDS_RE` | /(?&lt;!\p{L})(Online¦Offline¦Email¦WASD¦Esc¦Click¦Panel¦Engine¦Checkpoint¦WebGL¦GPU¦NPC¦VIP¦Travertine¦Bonsai¦Art Deco¦Gothic¦Mughal¦Tudor¦Minaret¦Chhatri)(?!\p{L})/iu |
| `HANZI_RE` | /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/u |
| `IOS_BANNED_RE` | /xin\s*xăm¦bói¦giải\s*hạn¦đổi\s*vận¦thầy\s*bói¦xem\s*bói¦phúc\s*khí¦sổ\s*mệnh¦đoán\s*mệnh¦cải\s*mệnh¦cúng\s*sao/iu |
| `MAIN_QUEST_IDS` | ["m01","m02","m03","m04","m05","m06","m07","m08","m09","m10","m11","m12","m13","m14","m15"] |
| `SAGA_DAILY_PK_CAP` | 20 |
| `SAGA_DONG_MAX` | 180 |
| `SAGA_PK_MAX` | 35 |
| `SAGA_VERSION` | 1 |
| `SCARE_WORDS_RE` | /đại\s*hung¦đại\s*hạn¦tuyệt\s*mệnh¦tai\s*họa¦tai\s*hoạ¦\bchết\b/iu |
| `VALID_APPROACHES` | ["chinh_phap","thuc_nghe","quyen_bien"] |

**`ACTS`** (5)

| id | order | title | safeTitle | summary | safeSummary | lead | safeLead | questIds |
|---|---|---|---|---|---|---|---|---|
| act1 | 1 | Hồi I · Nhập Môn Sơn Môn | Hồi I · Nhập Môn Học Quán | Định thân qua tứ trụ, phân biệt chính lý với lời đồn Cổng Nam và lập tâm ấn tại Am Vân Cốc… | Định thân qua lịch tiết khí, phân biệt chính lý với lời đồn Cổng Nam và lập tâm ấn tại Am … | Từ bậc thềm Sơn Môn bước lên Hậu Sơn, học cách đọc hoàn cảnh trước khi chọn con đường lập … | Từ bậc thềm Học Quán bước lên Hậu Sơn, học cách đọc hoàn cảnh trước khi chọn con đường lập… | ["m01","m02","m03"] |
| act2 | 2 | Hồi II · Bát Quái Nhân Gian | Hồi II · Bát Quái Nhân Gian | Trải nghiệm tám phường Huyền Thành: rèn tay nghề, hộ tống đêm hội Ca Đài, vượt sông Huyền … | Trải nghiệm tám phường Huyền Thành: rèn tay nghề, hộ tống đêm hội Ca Đài, vượt sông Huyền … | Học lý phải đi đôi với việc thật giữa phố chợ, bến đò và xưởng thợ. | Học lý phải đi đôi với việc thật giữa phố chợ, bến đò và xưởng thợ. | ["m04","m05","m06","m07","m08"] |
| act3 | 3 | Hồi III · Lập Nghiệp & Dưỡng Thân | Hồi III · Lập Nghiệp & Dưỡng Thân | Gây dựng mái ấm mùa mưa Bến Nam, điều hòa ngũ tạng nơi Y Quán và cân phân công quá tại sân… | Gây dựng mái ấm mùa mưa Bến Nam, điều hòa nếp sống dưỡng sinh và thẩm định công tâm tại sâ… | Giữ thân khỏe, giữ nhà yên và giữ lòng ngay thẳng trước mọi biến động. | Giữ thân khỏe, giữ nhà yên và giữ lòng ngay thẳng trước mọi biến động. | ["m09","m10","m11"] |
| act4 | 4 | Hồi IV · Khảo Tâm & Bước Lên Mây | Hồi IV · Khảo Cổ Pháp & Bước Lên Mây | Đi qua chín cổng chuyển giao đời người, tĩnh tọa đột phá đạo cơ rồi bước lên Vân Thang tới… | Ôn luyện cổ pháp tại hai điện tu học, tĩnh tọa đột phá đạo cơ rồi bước lên Vân Thang tới T… | Tâm cảnh vững vàng thì gió tầng cao chẳng làm chao đảo bước chân. | Tâm cảnh vững vàng thì gió tầng cao chẳng làm chao đảo bước chân. | ["m12","m13"] |
| act5 | 5 | Hồi V · Thiên Bàn & Cửu Trọng Thiên | Hồi V · Thiên Bàn & Cửu Trọng Thiên | Vượt biển mây tứ đảo bằng Hạc Vân Đài, đăng đỉnh Tiên Phủ khắc Minh Văn Tâm Ấn rồi hạ sơn … | Vượt biển mây tứ đảo bằng Hạc Vân Đài, đăng đỉnh Tiên Phủ khắc Minh Văn Tâm Ấn rồi hạ sơn … | Lên chín tầng mây nhìn thấu muôn dặm, lại về chốn nhân gian giữ một chén trà ấm. | Lên chín tầng mây nhìn thấu muôn dặm, lại về chốn nhân gian giữ một chén trà ấm. | ["m14","m15"] |

**`APPROACH_META`** (3)

| khoá | id | icon | name | desc |
|---|---|---|---|---|
| chinh_phap | chinh_phap | ☯ | Chính Pháp | Thấu lý cổ học, lịch pháp tiết khí và quy luật phong thủy, nhận thưởng điểm tu dưỡng cao n… |
| thuc_nghe | thuc_nghe | ⚒ | Thực Nghề | Lấy tay nghề, mồ hôi lao động và nếp sống điều độ làm gốc, nhận thưởng tiền đồng cao nhất … |
| quyen_bien | quyen_bien | 🧭 | Quyền Biến | Giao hảo nhân tâm, điều phối nguồn lực để mở khóa đặc quyền thế giới bền vững (trà miễn ph… |

**`CAREER_BRIDGE_ARCS`** (4)

| id | title | summary | questIds | mentorNpcId | reward | waypoint |
|---|---|---|---|---|---|---|
| t3_bep_khoang | Cụm I · Khói Bếp Khoáng Sơn | Chia định mức chuẩn, tách khu hai bàn khách và tìm đúng khe thông gió bị che ở Bếp Mỏ Đại … | ["q01","q02","q03"] | khong_tiensinh | {"pk":15,"dong":45} | {"x":4842,"y":0,"z":354,"roomKey":"cmine","label":"Bếp Mỏ Khoáng Sơn","layer":"mortal","st… |
| t3_bon_xuong | Cụm II · Chữ Tín Bốn Xưởng | Đóng ghế sửa được tại Xưởng Mộc Đan Hà, giao ba kiện Bến Nam, chép giữ dị bản và đối soát … | ["q04","q05","q06","q08"] | khong_tiensinh | {"pk":25,"dong":80} | {"x":-158.1,"y":0,"z":1298.2,"label":"Dịch Trạm Bến Nam & Các Xưởng Nghề","layer":"mortal"… |
| t3_ca_dai | Cụm III · Ánh Đèn Ca Đài Đoài Trạch | Chỉnh đèn cánh gà không gây chói và tập dấu tay chuyển cảnh để khán giả hàng cuối thấy rõ … | ["q07"] | dui_cam | {"pk":18,"dong":55} | {"x":-120,"y":0,"z":10.8,"label":"Sân Ca Đài Đoài Trạch","layer":"mortal","station2D":"tra… |
| t3_mua_mua | Cụm IV · Hộp Cơm Đường Xa & Người Nối Việc | Đóng hộp giữ ấm hoặc hộp thoáng, giao cơm hai trạm và dìu dắt học việc An trưởng thành qua… | ["q09","q10","q11","q12","q13"] | khong_tiensinh | {"pk":30,"dong":110} | {"x":-158.1,"y":0,"z":1298.2,"label":"Dịch Trạm Mùa Mưa Cùng An","layer":"mortal","station… |

**`MAIN_QUESTS`** (15)

| id | actId | order | giverNpcId | title | safeTitle | summary | safeSummary | lead | safeLead | turnIn | clues | puzzle |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| m01 | act1 | 1 | van_coc | Khắc Trụ Định Thân | Khắc Trụ Định Thân | Khảo sát Bàn Thầy và Bảng Lịch ở Sân Sơn Môn, tổng hợp nhịp sinh hoạt hợp hành rồi lên Am … | Khảo sát Bàn Thầy và Bảng Lịch ở Sân Học Quán, tổng hợp nhịp sinh hoạt hợp tiết khí rồi lê… | Mỗi người bước qua cổng núi đều bắt đầu từ việc hiểu rõ khí chất và nhịp sinh hoạt của chí… | Mỗi người bước qua cổng núi đều bắt đầu từ việc hiểu rõ khí chất và nhịp sinh hoạt của chí… | {"id":"m01_turnin","label":"Am Vân Cốc · Thiền Sư Vân Cốc","x":-52,"y":0,"z":-156.4,"r":8,… | [{"id":"m01_chart","questId":"m01","label":"Khảo sát Bàn Thầy dựng khung tứ trụ","safeLabe… | {"slots":{"focus":["thuan_dung","bo_hy","ep_qua_muc"],"routine":["tra_tinh","lao_tac_dieu_… |
| m02 | act1 | 2 | dinh_menh_hoi | Lời Đồn Cổng Nam | Lời Đồn Cổng Nam | Thu thập truyền đơn ngoài Cổng Nam, bóc tách nguyên nhân thực tế khỏi lời phao tin trục lợ… | Thu thập truyền đơn ngoài Cổng Nam, bóc tách nguyên nhân thực tế khỏi lời phao tin trục lợ… | Đám đông ngoài Cổng Nam đang xôn xao vì những tờ giấy rao bán sáp niêm giá cao. | Đám đông ngoài Cổng Nam đang xôn xao vì những tờ giấy rao bán sáp niêm giá cao. | {"id":"m02_turnin","label":"Sân Ngoài Cổng Nam","x":10,"y":0,"z":96,"r":8,"layer":"mortal"… | [{"id":"m02_leaf_1","questId":"m02","label":"Tờ ghi chép tiết khí giao mùa ở trụ cổng Đông… | {"poolIds":["m02_leaf_1","m02_leaf_2","m02_leaf_3","m02_rumor_panic"],"required":["m02_lea… |
| m03 | act1 | 3 | van_coc | Vấn Đạo Am Vân Cốc | Vấn Đạo Am Vân Cốc | Đối thoại giữa Thiền Sư Vân Cốc và Khổng Tiên Sinh trên Hậu Sơn, suy ngẫm công án cổ học v… | Đối thoại giữa Thiền Sư Vân Cốc và Khổng Tiên Sinh trên Hậu Sơn, suy ngẫm công án cổ học v… | Khổng Tiên Sinh đọc sách rất chuẩn, nhưng Vân Cốc hỏi: nếu tự mình đổi nếp sống thì kết cụ… | Khổng Tiên Sinh đọc sách rất chuẩn, nhưng Vân Cốc hỏi: nếu tự mình đổi nếp sống thì kết cụ… | {"id":"m03_turnin","label":"Am Vân Cốc · Thiền Sư Vân Cốc","x":-52,"y":0,"z":-156.4,"r":8,… | [{"id":"m03_stele","questId":"m03","label":"Bia đá khắc lời dạy Liễu Phàm trước Am Vân Cốc… | {"slots":{"reading":["doi_chieu_hai_nguon","xet_hoan_canh_thuc","chap_nhan_phan_ghep"],"ac… |
| m04 | act2 | 4 | khong_tiensinh | Thuận Khí Lập Thân | Thuận Khí Lập Thân | Xuống các đại lộ Bát Quái Thành khảo sát nhịp nghề theo canh giờ và nhận công việc đầu tay… | Xuống các đại lộ Bát Quái Thành khảo sát nhịp nghề theo canh giờ và nhận công việc đầu tay… | Ra khỏi cổng quán là tám đại lộ rộn ràng tiếng búa, tiếng chèo và khói bếp sớm. | Ra khỏi cổng quán là tám đại lộ rộn ràng tiếng búa, tiếng chèo và khói bếp sớm. | {"id":"m04_turnin","label":"Hậu Sơn · Khổng Tiên Sinh","x":-49.8,"y":0,"z":-150.1,"r":8,"l… | [{"id":"m04_ward_board","questId":"m04","label":"Bảng niêm yết mùa vụ và ca thợ ở đầu phườ… | {"slots":{"shift_window":["sang_som","chieu_on_dinh","khuya_kiet_suc"],"work_style":["dung… |
| m05 | act2 | 5 | khong_tiensinh | Bàn Tay Giữ Chữ Tín | Bàn Tay Giữ Chữ Tín | Kết nối bốn xưởng Chân Nghề từ Xưởng Mộc Đan Hà, Dịch Trạm Bến Nam tới Thư Phường và Quầy … | Kết nối bốn xưởng Chân Nghề từ Xưởng Mộc Đan Hà, Dịch Trạm Bến Nam tới Thư Phường và Quầy … | Chữ tín không nằm trên lời hứa suông mà nằm ở từng mộng ghế khít, từng kiện gốm nguyên và … | Chữ tín không nằm trên lời hứa suông mà nằm ở từng mộng ghế khít, từng kiện gốm nguyên và … | {"id":"m05_turnin","label":"Dịch Trạm Bến Nam","x":-158.1,"y":0,"z":1298.2,"r":8,"layer":"… | [{"id":"m05_craft_log","questId":"m05","label":"Sổ đối soát giao nhận tại Dịch Trạm Bến Na… | {"poolIds":["m05_craft_log","m05_joint_gauge","m05_weather_blame"],"required":["m05_craft_… |
| m06 | act2 | 6 | khong_tiensinh | Đêm Hội Ca Đài Đoài Trạch | Đêm Hội Ca Đài Đoài Trạch | Hộ tống Cầm Sư Bạch Vân từ cửa Đoài Duyệt Trà Lâu ra Sân Ca Đài, chỉnh ánh đèn cánh gà và … | Hộ tống Cầm Sư Bạch Vân từ cửa Đoài Duyệt Trà Lâu ra Sân Ca Đài, chỉnh ánh đèn cánh gà và … | Khán giả hàng ghế cuối Ca Đài cần thấy rõ cử chỉ tay người diễn mà không bị đèn rọi chói m… | Khán giả hàng ghế cuối Ca Đài cần thấy rõ cử chỉ tay người diễn mà không bị đèn rọi chói m… | {"id":"m06_turnin","label":"Sân Ca Đài Đoài Trạch","x":-120,"y":0,"z":10.8,"r":8,"layer":"… | [{"id":"m06_stage_check","questId":"m06","label":"Kiểm góc đèn cánh gà và tầm nhìn hàng gh… | {"slots":{"lighting":["den_lech_canh","den_hau_diu","den_roi_thang_khan_gia"],"stage_cue":… |
| m07 | act2 | 7 | khong_tiensinh | Thủy Kinh Huyền Hà | Thủy Kinh Huyền Hà | Khảo sát hai cột mốc mực nước từ Bến Nam Môn tới Bến Cùng Thông Hồ và thẩm định luồng thuy… | Khảo sát hai cột mốc mực nước từ Bến Nam Môn tới Bến Cùng Thông Hồ và thẩm định luồng thuy… | Dòng Huyền Hà uốn quanh thành lớn; người biết đọc thước nước thì sóng gió hóa đường bằng. | Dòng Huyền Hà uốn quanh thành lớn; người biết đọc thước nước thì sóng gió hóa đường bằng. | {"id":"m07_turnin","label":"Bến Cùng Thông Hồ","x":991.4,"y":0,"z":609.5,"r":8,"layer":"mo… | [{"id":"m07_water_mark_1","questId":"m07","label":"Cột mốc mực nước đá xanh tại Bến Thuyền… | {"poolIds":["m07_water_mark_1","m07_water_mark_2","m07_blind_rush"],"required":["m07_water… |
| m08 | act2 | 8 | lo_ban_su | Phá Trận Yểm Sư Lỗ Ban | Chỉnh Trang Sa Bàn Dương Trạch Tây Thành | Đối chất Công Thâu Nghiệt tại khu biệt thự Anh Hoa Lý, chỉnh lại sa bàn Dương Trạch đạt ch… | Đối chất Công Thâu Nghiệt tại khu biệt thự Anh Hoa Lý, chỉnh lại sa bàn Dương Trạch đạt ch… | Ngôi nhà ngột ngạt chẳng phải vì lời dọa mơ hồ, mà vì bàn thờ mất điểm tựa, giường chắn th… | Ngôi nhà ngột ngạt chẳng phải vì lời dọa mơ hồ, mà vì bàn thờ mất điểm tựa, giường chắn th… | {"id":"m08_turnin","label":"Biệt Thự Anh Hoa Lý · Công Thâu Nghiệt","x":-1676,"y":0,"z":-5… | [{"id":"m08_beam","questId":"m08","label":"Khảo sát xà ngang và vách hậu sảnh biệt thự mẫu… | {"slots":{"altar":["tua_vach_sau","doi_thang_cua","quay_lung_cua"],"bed":["ke_sat_tuong_do… |
| m09 | act3 | 9 | khong_tiensinh | Mùa Mưa Bến Nam & Mái Ấm Đầu Đời | Mùa Mưa Bến Nam & Mái Ấm Đầu Đời | Khảo sát Địa Khế Cục, tích lũy tiết kiệm An Cư tại Tiền Trang (150 đồng = 15.000 xu) hoặc … | Khảo sát Địa Khế Cục, tích lũy tiết kiệm An Cư tại Tiền Trang (150 đồng = 15.000 xu) hoặc … | Mưa đầu mùa trút xuống Bến Nam; có chốn đi về khô ráo mới yên lòng giúp người đường xa. | Mưa đầu mùa trút xuống Bến Nam; có chốn đi về khô ráo mới yên lòng giúp người đường xa. | {"id":"m09_turnin","label":"Dịch Trạm Bến Nam","x":-158.1,"y":0,"z":1298.2,"r":8,"layer":"… | [{"id":"m09_land_deed","questId":"m09","label":"Bảng quy hoạch lô đất và sổ tiết kiệm An C… | {"slots":{"budget_plan":["tiet_kiem_tien_trang","mua_nha_vua_suc","vay_no_qua_tay"],"movin… |
| m10 | act3 | 10 | van_coc | Dưỡng Sinh Ngũ Tạng & Nghĩa Tình Y Quán | Dưỡng Sinh Điều Độ & Nghĩa Tình Y Quán | Vấn đạo Đan Đỉnh Chân Nhân tại Lão Quân Điện và khảo sát Hải Thị Dược Phố để lập nhịp trà … | Vấn đạo Đan Đỉnh Chân Nhân tại Lão Quân Điện và khảo sát Hải Thị Dược Phố để lập nhịp trà … | Đan Đỉnh Chân Nhân cười bảo: cháo gừng nóng và giấc ngủ đúng giờ quý hơn mọi lời đồn đan d… | Đan Đỉnh Chân Nhân cười bảo: cháo gừng nóng và giấc ngủ đúng giờ quý hơn mọi lời đồn đan d… | {"id":"m10_turnin","label":"Hải Thị Dược Phố","x":77.07,"y":0,"z":123.74,"r":8,"layer":"mo… | [{"id":"m10_herb_rack","questId":"m10","label":"Tủ thảo mộc phơi sương tại Hải Thị Dược Ph… | {"slots":{"tea_regimen":["tra_am_duong_ty","nuoc_gung_giu_am","ruou_manh_thuc_dem"],"rest_… |
| m11 | act3 | 11 | phan_quan | Cân Công Quá Ở Càn Cung | Cân Công Quá Ở Càn Cung | Hội kiến Phán Quan Khảo Công và học trò cũ họ Công Thâu tại sân Càn Cung để thẩm định 3 lá… | Hội kiến Phán Quan Khảo Công và học trò cũ họ Công Thâu tại sân Càn Cung để thẩm định 3 lá… | Sổ Công Quá không do ai viết thay; người giữ lòng trong sạch được ghi nhận ngay và cùng ph… | Sổ Công Quá không do ai viết thay; người giữ lòng trong sạch được ghi nhận ngay và cùng ph… | {"id":"m11_turnin","label":"Sân Càn Cung · Phán Quan Khảo Công","x":-88,"y":0,"z":-112,"r"… | [{"id":"m11_petition_1","questId":"m11","label":"Sổ chấm công thực tế của đội thợ đá Càn C… | {"poolIds":["m11_petition_1","m11_petition_2","m11_petition_3","m11_gossip_scroll"],"requi… |
| m12 | act4 | 12 | huyen_hu | Chín Cổng Đại Vận & Đột Phá Đạo Cơ | Khảo Cổ Pháp & Đột Phá Đạo Cơ | Đối chiếu bước chuyển đời người tại các điện thờ cùng Huyền Hư Chân Nhân ở hiên Tây Trà Th… | Ôn luyện cổ pháp tại Văn Xương Điện và Lão Quân Điện, tĩnh tọa cùng Huyền Hư Chân Nhân ở h… | Tâm cảnh sáng trong như mặt hồ thu thì đi qua khúc quanh nào cũng giữ được nhịp bước vững … | Tâm cảnh sáng trong như mặt hồ thu thì đi qua khúc quanh nào cũng giữ được nhịp bước vững … | {"id":"m12_turnin","label":"Hiên Tây Trà Thất · Huyền Hư Chân Nhân","x":-46,"y":0,"z":20,"… | [{"id":"m12_gate_scroll","questId":"m12","label":"Bồ đoàn và thẻ trúc điều tức cạnh Huyền … | {"slots":{"attitude":["thuan_thoi_ren_duc","tinh_toa_quan_tam","cuong_cau_dot_chay"],"cult… |
| m13 | act4 | 13 | maoshan_daonhan | Bước Lên Vân Thang | Bước Lên Vân Thang | Từ Vân Thang Sơn Môn đặt chân lên Thiên Bàn ở độ cao 460 mét, gặp Mao Sơn Đạo Nhân và khảo… | Từ Vân Thang Học Quán đặt chân lên Thiên Bàn ở độ cao 460 mét, gặp Mao Sơn Đạo Nhân và khả… | Trên tầng mây trắng bốn bề lộng gió, mỗi cây cầu nối đảo đều ứng với phương vị sao trời. | Trên tầng mây trắng bốn bề lộng gió, mỗi cây cầu nối đảo đều ứng với phương vị sao trời. | {"id":"m13_turnin","label":"Nam Môn Thiên Bàn · Mao Sơn Đạo Nhân","x":-18,"y":460,"z":185,… | [{"id":"m13_star_dial","questId":"m13","label":"Đài quan sao trung tâm Nam Môn Thiên Bàn",… | {"slots":{"wind_reading":["gio_dong_nam_on_hoa","gio_tay_bac_quang_may","nguoc_loc_giua_vu… |
| m14 | act5 | 14 | maoshan_daonhan | Vượt Biển Mây Tứ Đảo | Vượt Biển Mây Tứ Đảo | Sử dụng Hạc Vân Đài hai chiều (mở cho cả người dưới Cấp 8) hoặc phi hành sang Thiền Quán Đ… | Sử dụng Hạc Vân Đài hai chiều (mở cho cả người dưới Cấp 8) hoặc phi hành sang Thiền Quán Đ… | Các đảo ngoại nằm tách biệt giữa biển mây; Hạc Vân Đài luôn có chuyến khứ hồi để không ai … | Các đảo ngoại nằm tách biệt giữa biển mây; Hạc Vân Đài luôn có chuyến khứ hồi để không ai … | {"id":"m14_turnin","label":"Nam Môn Thiên Bàn · Mao Sơn Đạo Nhân","x":-18,"y":460,"z":185,… | [{"id":"m14_tieuquan_scroll","questId":"m14","label":"Thẻ gỗ tĩnh quán trước cửa Tiểu Quán… | {"slots":{"wing_route":["tuyen_thuan_chieu_gio","tuyen_neo_tram_trung_chuyen","cat_thang_t… |
| m15 | act5 | 15 | van_coc | Đăng Đỉnh Cửu Trọng — Vạn Pháp Quy Tâm | Đăng Đỉnh Cửu Trọng — Vạn Pháp Quy Tâm | Qua Thiên Thê lên Vọng Đài Tiên Phủ hợp hành nhận Minh Văn Tâm Ấn cùng Vân Cốc và Huyền Hư… | Qua Thiên Thê lên Vọng Đài Tiên Phủ nhận Minh Văn Tâm Ấn cùng Vân Cốc và Huyền Hư, rồi hạ … | Núi ở trong lòng. Lên chín tầng mây nhìn thấu hành trình đã qua, rồi thong thả xuống núi u… | Núi ở trong lòng. Lên chín tầng mây nhìn thấu hành trình đã qua, rồi thong thả xuống núi u… | {"id":"m15_turnin","label":"Am Vân Cốc · Thiền Sư Trúc Lâm","x":-54.5,"y":0,"z":-154.5,"r"… | [{"id":"m15_summit_seal","questId":"m15","label":"Đài khắc Minh Văn Tâm Ấn trên Vọng Đài T… |  |

**`SAGA_LANDMARKS`** (18)

| id | name | x | y | z | layer | station2D | spotId | buildingCenter | escortFrom |
|---|---|---|---|---|---|---|---|---|---|
| am_van_coc | Am Vân Cốc | -52 | 0 | -156.4 | mortal | tra |  |  |  |
| cong_nam_ngoai | Sân Ngoài Cổng Nam | 10 | 0 | 96 | mortal | an0 |  |  |  |
| bo_doan_huyen_hu | Bồ Đoàn Hiên Tây Trà Thất | -47.4 | 0 | 20 | mortal | tra | saga:meditate |  |  |
| hom_gao_nghia_tinh | Hòm Gạo Nghĩa Tình Sơn Môn | 18 | 0 | 68 | mortal | huong | saga:charity_box |  |  |
| doai_duyet_tra_lau | Đoài Duyệt Trà Lâu | -124 | 0 | 20.5 | mortal | tra |  | {"x":-124,"z":27} |  |
| san_ca_dai | Sân Ca Đài Đoài Trạch | -120 | 0 | 10.8 | mortal | tra |  |  | {"x":-124,"y":0,"z":20.5} |
| ben_nam_mon | Bến Thuyền Nam Môn | -168 | 0 | 1297 | mortal | compass |  |  |  |
| ben_cung_thong_ho | Bến Cùng Thông Hồ | 991.4 | 0 | 609.5 | mortal | compass |  |  |  |
| biet_thu_anh_hoa | Sa Bàn Biệt Thự Anh Hoa Lý | -1676 | 0 | -52 | mortal | duongtrach | saga:villa_audit |  |  |
| dich_tram_ben_nam | Dịch Trạm Bến Nam | -158.1 | 0 | 1298.2 | mortal | lich |  |  |  |
| hai_thi_duoc_pho | Hải Thị Dược Phố | 77.07 | 0 | 123.74 | mortal | m_laoquan |  |  |  |
| san_can_cung | Sân Khảo Công Càn Cung | -88 | 0 | -112 | mortal | huong |  |  |  |
| tran_son_bao_thap_san | Sân Trấn Sơn Bảo Tháp | 90 | 0 | -52 | mortal | lich |  |  |  |
| van_thang | Vân Thang | -72 | 0 | -17 | mortal | compass |  |  |  |
| hac_van_dai_hub | Đài Hạc Vân Thiên Bàn | 0 | 460 | 205 | sky | compass | saga:crane_hub |  |  |
| hac_van_dai_thienquan | Hạc Vân Đài Thiền Quán | -628 | 460 | 412 | sky | compass | saga:crane_thienquan |  |  |
| hac_van_dai_duocvien | Hạc Vân Đài Dược Viên | 1282 | 460 | 64 | sky | compass | saga:crane_duocvien |  |  |
| thien_the | Thiên Thê Đăng Vân | 78 | 0 | -50 | mortal | door_chinhdien |  |  |  |

**`SAGA_NPCS`** (9)

| id | personaId | name | safeName | aiEnabled | x | y | z | r | layer | hermitIndex | activeQuests | spawnRadius |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| van_coc | van_coc | Thiền Sư Vân Cốc | Thiền Sư Vân Cốc | co | -52 | 0 | -156.4 | 0.55 | mortal | 0 | ["m01","m03","m12","m15"] | 85 |
| khong_tiensinh | khong_tiensinh | Khổng Tiên Sinh | Khổng Tiên Sinh | co | -49.8 | 0 | -150.1 | 0.55 | mortal | 1 | ["m03","m04","m05","m09","m13"] | 85 |
| dinh_menh_hoi | dinh_menh_hoi | Người Rao Định Mệnh Hội | Người Rao Tin Đồn Cổng Nam | khong | 10 | 0 | 96 | 0.55 | mortal |  | ["m02"] | 80 |
| lo_ban_su | lo_ban_su | Công Thâu Nghiệt | Công Thâu Nghiệt | khong | -1676 | 0 | -52 | 0.55 | mortal |  | ["m08"] | 80 |
| phan_quan | phan_quan | Phán Quan Khảo Công | Phán Quan Khảo Công | co | -88 | 0 | -112 | 0.55 | mortal |  | ["m11"] | 75 |
| huyen_hu | huyen_hu | Huyền Hư Chân Nhân | Huyền Hư Chân Nhân | co | -46 | 0 | 20 | 0.55 | mortal |  | ["m03","m12","m15"] | 75 |
| maoshan_daonhan | maoshan_daonhan | Mao Sơn Đạo Nhân | Mao Sơn Đạo Nhân | co | -18 | 460 | 185 | 0.55 | sky |  | ["m13","m14"] | 85 |
| diatang_su | diatang_su | Sứ Giả Cầm Đèn Chân Nguyên | Sứ Giả Cầm Đèn Chân Nguyên | co | 90 | 0 | -52 | 0.55 | mortal |  | ["m11"] | 75 |
| truclam_thiensu | truclam_thiensu | Thiền Sư Trúc Lâm | Thiền Sư Trúc Lâm | kichban | -54.5 | 0 | -154.5 | 0.55 | mortal |  | ["m15"] | 75 |

**`SAGA_PERK_META`** (8)

| khoá | id | name | desc |
|---|---|---|---|
| vancoc_case_hint | vancoc_case_hint | Nhãn Quan Vân Cốc | Hiển thị gợi ý trọng tâm tiết khí khi phân tích hồ sơ khách ở sân quán. |
| dmh_wax_seal | dmh_wax_seal | Ấn Sáp Mật Định Mệnh Hội | Mở ngay bằng chứng sổ sách giả khi đối chất Công Thâu Nghiệt ở Hồi II. |
| tea_free_dui | tea_free_dui | Thẻ Khách Quý Đoài Trà | Mỗi ngày được mời miễn phí 1 tuần trà thảo mộc tại Đoài Duyệt Trà Lâu. |
| oarsman_stride | oarsman_stride | Nhịp Chèo Thuận Thủy | Giảm tiêu hao sức lực khi đi đò và khảo sát bến sông Huyền Hà. |
| freeBoatTokens | freeBoatTokens | Thẻ Qua Đò Miễn Phí | Số lượt thuê thuyền miễn phí tại các bến đò Nam Môn và Huyền Hà. |
| cure_voucher | cure_voucher | Thẻ Thuốc Nghĩa Tình | Đổi miễn phí 1 thang thảo dược hồi phục khi cơ thể nhiễm bệnh. |
| relief_fund | relief_fund | Công Đức Cứu Trợ Thợ Mỏ | Tâm cảnh thanh thản giúp giảm một nửa thời gian tĩnh tọa khảo tâm ở Hồi IV. |
| guild_shift_bonus | guild_shift_bonus | Thẻ Thợ Quen Công Hội | Tăng 10% tiền công mỗi tác vụ ca làm Công hội và việc gánh nước sau ca đầu tiên. |

**`TIEN_PHU_BY_ELEMENT`** (5)

| khoá | h | elementVi | name | towerName | deckY | center | gate | anchor | towerWorld |
|---|---|---|---|---|---|---|---|---|---|
| Moc | 284 | Mộc | Thương Thiên Phủ | Thiên Thủ Các | 53 | {"x":6426,"z":1750} | {"x":6161.5,"z":1750} | {"x":6186,"y":0,"z":1750} | {"x":6576,"z":1630} |
| Hoa | 290 | Hỏa | Viêm Thiên Phủ | Điện Các Phương Nam | 52.85 | {"x":5526,"z":2650} | {"x":5526,"z":2385.5} | {"x":5526,"y":0,"z":2410} | {"x":5676,"z":2650} |
| Tho | 283 | Thổ | Quân Thiên Phủ | Thiên Tượng Lâu | 54.5 | {"x":5526,"z":1750} | {"x":5526,"z":2014.5} | {"x":5526,"y":0,"z":1990} | {"x":5526,"z":1760} |
| Kim | 288 | Kim | Hạo Thiên Phủ | Thánh Điện Tháp | 52.4 | {"x":4626,"z":1750} | {"x":4890.5,"z":1750} | {"x":4866,"y":0,"z":1750} | {"x":4696,"z":1590} |
| Thuy | 286 | Thủy | Huyền Thiên Phủ | Tháp Lâu Đài Bắc | 52.5 | {"x":5526,"z":850} | {"x":5526,"z":1114.5} | {"x":5526,"y":0,"z":1090} | {"x":5526,"z":815} |

### `titles-state.js`

| hằng số | giá trị |
|---|---|
| `DEFAULT_TITLE_ID` | dh_khach_vang_lai |
| `FORBIDDEN_BIRTH_KEYS` | ["birth","birthdate","birthkey","birthday","day","dob","hour","minute","month","year"] |
| `TITLES_KEY_MAX` | 40 |
| `TITLES_MAX_SEEN` | 128 |
| `TITLES_MAX_UNLOCKED` | 128 |
| `TITLES_STATE_VERSION` | 1 |

### `titles-data.js`

| hằng số | giá trị |
|---|---|
| `ALL_CAREER_QUEST_IDS` | ["q01","q02","q03","q04","q05","q06","q07","q08","q09","q10","q11","q12","q13"] |
| `BANNED_VI_WORDS_RE` | /(?&lt;!\p{L})(Online¦Offline¦Email¦WASD¦Esc¦Click¦Panel¦Engine¦Checkpoint¦WebGL¦GPU¦NPC¦VIP¦Travertine¦Bonsai¦Art Deco¦Gothic¦Mughal¦Tudor¦Minaret¦Chhatri)(?!\p{L})/iu |
| `EIGHT_HALL_IDS` | ["trach","duongtrach","dieuhau","thuvien","hophon","tuvi","tuongphap","cachcuc"] |
| `HANZI_RE` | /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/u |
| `IOS_BANNED_RE` | /xin\s*xăm¦bói¦giải\s*hạn¦đổi\s*vận¦thầy\s*bói¦xem\s*bói¦đoán\s*mệnh¦cải\s*mệnh¦cúng\s*sao¦phúc\s*khí¦sổ\s*mệnh¦âm\s*đức¦sơn\s*môn¦huyền\s*môn¦cơ\s*duyên¦vượng\s*khí/iu |
| `SCARE_WORDS_RE` | /đại\s*hung¦đại\s*hạn¦tuyệt\s*mệnh¦tai\s*họa¦tai\s*hoạ¦\bchết\b/iu |
| `TITLES_DATA_VERSION` | 1 |
| `TITLE_NAME_MAX_LEN` | 24 |

**`TITLES_CATALOG`** (54)

| order | id | category | name | nameIos | desc | descIos | hint | hintIos | icon | rarity | priority | isLegacyXp |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | dh_khach_vang_lai | dao_hanh | Khách Vãng Lai | Khách Vãng Lai | Người lữ khách mới ghé bước qua thềm quán. | Người lữ khách mới ghé bước qua thềm Học Quán. | Mặc định mở sẵn khi bước vào thế giới. | Mặc định mở sẵn khi bước vào thế giới. | 🍃 | 1 | 10 | true |
| 2 | dh_khach_quen | dao_hanh | Khách Quen | Khách Quen | Khách quen thường ghé thưởng trà và xem lịch ngày. | Khách quen thường ghé thưởng trà và xem lịch ngày. | Tích lũy đủ 30 Phúc Khí cả đời. | Tích lũy đủ 30 Điểm Tu Học cả đời. | 🍵 | 1 | 12 | true |
| 3 | dh_mon_sinh | dao_hanh | Môn Sinh | Môn Sinh | Người học trò bắt đầu nắm vững nền tảng cổ pháp. | Người học trò bắt đầu nắm vững nền tảng cổ học. | Tích lũy đủ 100 Phúc Khí cả đời. | Tích lũy đủ 100 Điểm Tu Học cả đời. | 📘 | 2 | 20 | true |
| 4 | dh_de_tu | dao_hanh | Đệ Tử | Đệ Tử | Đệ tử thân truyền chăm chỉ rèn luyện lễ nghĩa và học thuật. | Đệ tử thân truyền chăm chỉ rèn luyện lễ nghĩa và học thuật. | Tích lũy đủ 250 Phúc Khí cả đời. | Tích lũy đủ 250 Điểm Tu Học cả đời. | 🏮 | 2 | 24 | true |
| 5 | dh_tri_am | dao_hanh | Tri Âm Huyền Quán | Tri Âm Huyền Quán | Bậc tri âm thấu hiểu nếp tịnh dưỡng nơi hiên trà cổ quán. | Bậc tri âm thấu hiểu nếp tịnh dưỡng nơi hiên trà cổ quán. | Tích lũy đủ 500 Phúc Khí cả đời. | Tích lũy đủ 500 Điểm Tu Học cả đời. | ✦ | 3 | 34 | true |
| 6 | dh_truong_lao | dao_hanh | Trưởng Lão Sơn Môn | Trưởng Lão Học Quán | Bậc trưởng lão dày công tu tập và dẫn dắt người đến sau. | Bậc trưởng lão dày công tu học và dẫn dắt người đến sau. | Tích lũy đủ 1200 Phúc Khí cả đời. | Tích lũy đủ 1200 Điểm Tu Học cả đời. | 🏔 | 3 | 38 | false |
| 7 | dh_huyen_mon_dai_su | dao_hanh | Huyền Môn Đại Sư | Cổ Học Đại Sư | Đại sư uyên bác hội thông lý học cùng thực hành nhân sinh. | Đại sư uyên bác hội thông cổ học cùng thực hành nhân sinh. | Tích lũy đủ 2500 Phúc Khí cả đời. | Tích lũy đủ 2500 Điểm Tu Học cả đời. | 👑 | 4 | 44 | false |
| 8 | ht_hoi_1 | hanh_trinh | Khách Nhập Sơn Môn | Khách Nhập Học Quán | Hoàn thành trọn vẹn ba mốc mở đầu tại Am Vân Cốc. | Hoàn thành trọn vẹn ba mốc mở đầu tại Am Vân Cốc. | Khép lại Hồi một của Hành Trình Liên Hoàn. | Khép lại Hồi một của Hành Trình Liên Hoàn. | ⛰ | 2 | 22 | false |
| 9 | ht_hoi_2 | hanh_trinh | Người Dạo Tám Phường | Người Dạo Tám Phường | Đi khắp tám phường rèn nghề, xem hội đêm và qua sông lớn. | Đi khắp tám phường rèn nghề, xem hội đêm và qua sông lớn. | Hoàn thành năm mốc Hồi hai của Hành Trình Liên Hoàn. | Hoàn thành năm mốc Hồi hai của Hành Trình Liên Hoàn. | 🏮 | 2 | 26 | false |
| 10 | ht_hoi_3 | hanh_trinh | Chủ Mái Ấm Bến Nam | Chủ Mái Ấm Bến Nam | Giữ ấm mái nhà mùa mưa, dưỡng thân khỏe và phân định công tâm. | Giữ ấm mái nhà mùa mưa, dưỡng thân khỏe và phân định công tâm. | Hoàn thành ba mốc Hồi ba của Hành Trình Liên Hoàn. | Hoàn thành ba mốc Hồi ba của Hành Trình Liên Hoàn. | 🌧 | 3 | 32 | false |
| 11 | ht_hoi_4 | hanh_trinh | Khách Bước Lên Mây | Khách Bước Lên Mây | Vững tâm qua kỳ khảo luyện rồi đặt chân lên Vân Thang. | Vững tâm qua kỳ khảo luyện rồi đặt chân lên Vân Thang. | Hoàn thành hai mốc Hồi bốn của Hành Trình Liên Hoàn. | Hoàn thành hai mốc Hồi bốn của Hành Trình Liên Hoàn. | ☁ | 3 | 36 | false |
| 12 | ht_vien_man | hanh_trinh | Lữ Khách Cửu Trọng | Lữ Khách Cửu Trọng | Đi trọn mười lăm mốc từ thềm núi lên chín tầng mây rồi về thưởng trà. | Đi trọn mười lăm mốc từ thềm quán lên chín tầng mây rồi về thưởng trà. | Hoàn thành toàn bộ 15 mốc chính tuyến Vân Cốc Kỳ Ngộ. | Hoàn thành toàn bộ 15 mốc chính tuyến Vân Cốc Kỳ Ngộ. | 🌅 | 5 | 54 | false |
| 13 | ht_tam_an | hanh_trinh | Chủ Nhân Tâm Ấn | Chủ Nhân Tâm Ấn | Khắc câu tâm niệm riêng lên bia đá lưu dấu hành trình. | Khắc câu tâm niệm riêng lên bia đá lưu dấu hành trình. | Lập Minh Văn Tâm Ấn hoặc châm ngôn hành trình. | Lập Minh Văn Tâm Ấn hoặc châm ngôn hành trình. | 🪨 | 4 | 46 | false |
| 14 | ht_chinh_phap | hanh_trinh | Bậc Sáng Chính Pháp | Bậc Sáng Chính Pháp | Kiên định lấy lý học chuẩn mực và tiết khí làm kim chỉ nam. | Kiên định lấy lý học chuẩn mực và tiết khí làm kim chỉ nam. | Hoàn thành ít nhất 5 mốc hành trình theo hướng Chính Pháp. | Hoàn thành ít nhất 5 mốc hành trình theo hướng Chính Pháp. | ☯ | 4 | 43 | false |
| 15 | ht_thuc_nghe | hanh_trinh | Người Giữ Thực Nghề | Người Giữ Thực Nghề | Lấy công sức lao động và tay nghề chân thực để giải quyết việc khó. | Lấy công sức lao động và tay nghề chân thực để giải quyết việc khó. | Hoàn thành ít nhất 5 mốc hành trình theo hướng Thực Nghề. | Hoàn thành ít nhất 5 mốc hành trình theo hướng Thực Nghề. | ⚒ | 4 | 43 | false |
| 16 | ht_quyen_bien | hanh_trinh | Tri Kỷ Quyền Biến | Tri Kỷ Quyền Biến | Khéo léo lắng nghe hai phía và điều hòa nhân tâm êm đẹp. | Khéo léo lắng nghe hai phía và điều hòa nhân tâm êm đẹp. | Hoàn thành ít nhất 5 mốc hành trình theo hướng Quyền Biến. | Hoàn thành ít nhất 5 mốc hành trình theo hướng Quyền Biến. | 🧭 | 4 | 43 | false |
| 17 | ht_khach_quen_t1 | hanh_trinh | Người Giữ Chữ Tín | Người Giữ Chữ Tín | Được vị khách cũ quay lại báo tin lành và tặng chén trà cảm tạ. | Được vị khách cũ quay lại báo tin lành và tặng chén trà cảm tạ. | Hoàn thành một lượt gặp lại khách quen trong Sổ Nhiệm Vụ. | Hoàn thành một lượt gặp lại khách quen trong Sổ Nhiệm Vụ. | 🤝 | 3 | 31 | false |
| 18 | ht_tiet_khi_t2 | hanh_trinh | Bạn Cùng Tiết Khí | Bạn Cùng Tiết Khí | Sống hòa nhịp cùng hai mươi bốn mùa tiết khí chuyển vần. | Sống hòa nhịp cùng hai mươi bốn mùa tiết khí chuyển vần. | Nhận thưởng một kỳ Nhịp Tiết Khí trong mạch phụ hành trình. | Nhận thưởng một kỳ Nhịp Tiết Khí trong mạch phụ hành trình. | 🌿 | 2 | 21 | false |
| 19 | ht_quan_tra_t4 | hanh_trinh | Tri Âm Hiên Trà | Tri Âm Hiên Trà | Thong thả ngồi bên hiên trà lắng nghe chuyện nghề phố phường. | Thong thả ngồi bên hiên trà lắng nghe chuyện nghề phố phường. | Hoàn thành một lượt chuyện trò quán trà trong mạch phụ. | Hoàn thành một lượt chuyện trò quán trà trong mạch phụ. | 🫖 | 2 | 21 | false |
| 20 | cn_khoi_nghe | chan_nghe | Thợ Mới Vào Nghề | Thợ Mới Vào Nghề | Tự tay hoàn tất đơn rèn nghề đầu tiên ngoài công xưởng. | Tự tay hoàn tất đơn rèn nghề đầu tiên ngoài công xưởng. | Hoàn thành ít nhất 1 đơn trong Xưởng Chân Nghề. | Hoàn thành ít nhất 1 đơn trong Xưởng Chân Nghề. | 🪵 | 1 | 15 | false |
| 21 | cn_bep_duong_xa | chan_nghe | Bậc Thầy Bếp Ấm | Bậc Thầy Bếp Ấm | Giữ trọn lửa ấm bếp mỏ và những hộp cơm giao xa đúng hẹn. | Giữ trọn lửa ấm bếp mỏ và những hộp cơm giao xa đúng hẹn. | Hoàn thành đủ 5 đơn bếp mỏ và hộp cơm đường xa. | Hoàn thành đủ 5 đơn bếp mỏ và hộp cơm đường xa. | 🍱 | 3 | 33 | false |
| 22 | cn_moc_thu_so | chan_nghe | Chủ Thước Mực Chuẩn | Chủ Thước Mực Chuẩn | Chuẩn xác từng mộng gỗ, bản chép thư họa và con dấu đối soát. | Chuẩn xác từng mộng gỗ, bản chép thư họa và con dấu đối soát. | Hoàn thành đủ 3 đơn xưởng mộc, thư họa và bàn đối soát. | Hoàn thành đủ 3 đơn xưởng mộc, thư họa và bàn đối soát. | 📐 | 3 | 34 | false |
| 23 | cn_ca_dai | chan_nghe | Người Thắp Đèn Đài | Người Thắp Đèn Đài | Điều phối ánh đèn cánh gà và nhịp chuyển cảnh trọn năm màn diễn. | Điều phối ánh đèn cánh gà và nhịp chuyển cảnh trọn năm màn diễn. | Hoàn thành đơn sân tập Ca Đài tại phường Đoài. | Hoàn thành đơn sân tập Ca Đài tại phường Đoài. | 🎭 | 3 | 35 | false |
| 24 | cn_mua_mua_an | chan_nghe | Người Dìu Dắt Nghề | Người Dìu Dắt Nghề | Kiên nhẫn hướng dẫn người học việc trẻ vững tay qua mùa mưa. | Kiên nhẫn hướng dẫn người học việc trẻ vững tay qua mùa mưa. | Hoàn thành trọn 3 đơn đồng hành cùng học việc An. | Hoàn thành trọn 3 đơn đồng hành cùng học việc An. | 🌱 | 4 | 45 | false |
| 25 | cn_dai_su_nghe | chan_nghe | Đại Sư Chân Nghề | Đại Sư Chân Nghề | Tinh thông mười ba công đoạn thực chứng từ bếp lửa tới ca đài. | Tinh thông mười ba công đoạn thực chứng từ bếp lửa tới ca đài. | Hoàn thành toàn bộ 13 đơn trong Xưởng Chân Nghề. | Hoàn thành toàn bộ 13 đơn trong Xưởng Chân Nghề. | 🏆 | 5 | 55 | false |
| 26 | tt_nhap_thanh | tan_thu | Tân Khoa Nhập Thành | Tân Khoa Nhập Thành | Nắm rõ đường đi nước bước khắp các khu phố và cửa tiệm. | Nắm rõ đường đi nước bước khắp các khu phố và cửa tiệm. | Hoàn tất trọn vẹn 8 bước hướng dẫn nhập môn. | Hoàn tất trọn vẹn 8 bước hướng dẫn nhập môn. | 🧭 | 1 | 14 | false |
| 27 | tt_viec_ngay | tan_thu | Người Chăm Việc Quán | Người Chăm Việc Quán | Hoàn tất gọn gàng ba việc thường nhật đầu tiên tại sân quán. | Hoàn tất gọn gàng ba việc thường nhật đầu tiên tại Học Quán. | Hoàn thành đủ 3 việc hằng ngày trong một ngày. | Hoàn thành đủ 3 việc hằng ngày trong một ngày. | 📋 | 1 | 13 | false |
| 28 | tt_chuoi_3 | tan_thu | Ba Ngày Chuyên Cần | Ba Ngày Chuyên Cần | Giữ nhịp ghé quán đều đặn suốt ba ngày liên tiếp. | Giữ nhịp ghé Học Quán đều đặn suốt ba ngày liên tiếp. | Đạt chuỗi 3 ngày liên tiếp làm việc ngày hoặc điểm danh. | Đạt chuỗi 3 ngày liên tiếp làm việc ngày hoặc điểm danh. | 🕯 | 2 | 21 | false |
| 29 | tt_chuoi_7 | tan_thu | Bảy Ngày Bền Chí | Bảy Ngày Bền Chí | Một tuần trọn vẹn giữ nếp chuyên cần không ngơi nghỉ. | Một tuần trọn vẹn giữ nếp chuyên cần không ngơi nghỉ. | Đạt chuỗi 7 ngày liên tiếp làm việc ngày hoặc điểm danh. | Đạt chuỗi 7 ngày liên tiếp làm việc ngày hoặc điểm danh. | 🔥 | 3 | 31 | false |
| 30 | tt_chuoi_14 | tan_thu | Mười Bốn Ngày Tĩnh | Mười Bốn Ngày Tĩnh | Hai tuần lễ bền lòng giữ nhịp sinh hoạt điều độ và tĩnh tại. | Hai tuần lễ bền lòng giữ nhịp sinh hoạt điều độ và tĩnh tại. | Đạt chuỗi 14 ngày liên tiếp chuyên cần hoặc dưỡng sinh. | Đạt chuỗi 14 ngày liên tiếp chuyên cần hoặc dưỡng sinh. | 🌟 | 4 | 42 | false |
| 31 | ga_khach_dau | giai_an | Người Lắng Nghe Khách | Người Lắng Nghe Khách | Tận tâm phân tích và tháo gỡ khúc mắc cho vị khách đầu tiên. | Tận tâm phân tích và tháo gỡ khúc mắc cho vị khách đầu tiên. | Hoàn thành ít nhất 1 hồ sơ khách tại sân quán. | Hoàn thành ít nhất 1 hồ sơ khách tại sân Học Quán. | 📖 | 2 | 20 | false |
| 32 | ga_san_quan_10 | giai_an | Bạn Hiền Sân Quán | Bạn Hiền Học Quán | Người bạn đồng hành tin cậy của nhiều lữ khách ghé qua quán. | Người bạn đồng hành tin cậy của nhiều lữ khách ghé Học Quán. | Tích lũy 10 hồ sơ đã luận giải trong nhật ký án. | Tích lũy 10 hồ sơ đã luận giải trong nhật ký án. | 🪶 | 3 | 31 | false |
| 33 | ga_bat_sanh | giai_an | Thông Thạo Tám Sảnh | Thông Thạo Tám Sảnh | Đi qua đủ tám sảnh chuyên môn và đều đạt kết quả chuẩn xác. | Đi qua đủ tám sảnh cổ học và đều đạt kết quả chuẩn xác. | Đạt từ 60% trở lên tại cả 8 sảnh chuyên môn trong thành. | Đạt từ 60% trở lên tại cả 8 sảnh cổ học trong thành. | 🏛 | 4 | 44 | false |
| 34 | ga_an_co_3 | giai_an | Học Trò Sách Cổ | Học Trò Sách Cổ | Đối chiếu thành thạo các tiền lệ kinh điển trong thư tịch xưa. | Đối chiếu thành thạo các tiền lệ kinh điển trong thư tịch xưa. | Vượt qua ít nhất 3 bộ Án Cổ với điểm từ 60% trở lên. | Vượt qua ít nhất 3 bộ Án Cổ với điểm từ 60% trở lên. | 📜 | 3 | 33 | false |
| 35 | ga_an_co_8 | giai_an | Bậc Thầy Án Cổ | Bậc Thầy Án Cổ | Thấu triệt tám bộ hồ sơ cổ điển với nhãn quan sắc bén. | Thấu triệt tám bộ hồ sơ cổ điển với nhãn quan sắc bén. | Vượt qua đủ 8 bộ Án Cổ với điểm mỗi bộ từ 60% trở lên. | Vượt qua đủ 8 bộ Án Cổ với điểm mỗi bộ từ 60% trở lên. | 🎓 | 4 | 46 | false |
| 36 | cd_co_duyen_dau | co_duyen_viec_lam | Người Gặp Cơ Duyên | Người Thuận Canh Giờ | Biết chọn đúng canh giờ và đại lộ tương hợp để nhận việc quý. | Biết chọn đúng canh giờ và đại lộ tương hợp để nhận việc quý. | Hoàn thành ít nhất 1 việc làm hợp hành theo canh giờ. | Hoàn thành ít nhất 1 việc làm hợp tiết theo canh giờ. | ✨ | 2 | 23 | false |
| 37 | cd_chuoi_hanh_7 | co_duyen_viec_lam | Thuận Khí Bảy Ngày | Thuận Khí Bảy Ngày | Bảy ngày liền giữ nhịp làm việc đúng thời khắc tương hợp. | Bảy ngày liền giữ nhịp làm việc đúng thời khắc tương hợp. | Đạt chuỗi 7 ngày liên tiếp hoàn thành việc theo canh giờ. | Đạt chuỗi 7 ngày liên tiếp hoàn thành việc theo canh giờ. | 🌟 | 4 | 45 | false |
| 38 | cd_tu_lap_50 | co_duyen_viec_lam | Đôi Tay Tự Lập | Đôi Tay Tự Lập | Tự sức lao động chân chính tạo dựng khoản tích lũy đầu đời. | Tự sức lao động chân chính tạo dựng khoản tích lũy đầu đời. | Tích lũy tổng thu nhập lao động đạt từ 50 đồng trở lên. | Tích lũy tổng thu nhập lao động đạt từ 50 đồng trở lên. | 🪙 | 2 | 22 | false |
| 39 | cd_cong_hoi_3 | co_duyen_viec_lam | Thợ Quen Công Hội | Thợ Quen Công Hội | Gương mặt chăm chỉ quen thuộc tại bảng chiêu công các phường. | Gương mặt chăm chỉ quen thuộc tại bảng chiêu công các phường. | Hoàn thành ít nhất 3 ca làm việc thuộc Công Hội. | Hoàn thành ít nhất 3 ca làm việc thuộc Công Hội. | 🧰 | 2 | 24 | false |
| 40 | cd_cong_hoi_10 | co_duyen_viec_lam | Trụ Cột Bách Phường | Trụ Cột Bách Phường | Người thợ lành nghề góp sức giữ nhịp phồn vinh khắp phố chợ. | Người thợ lành nghề góp sức giữ nhịp phồn vinh khắp phố chợ. | Hoàn thành từ 10 ca làm việc thuộc Công Hội trở lên. | Hoàn thành từ 10 ca làm việc thuộc Công Hội trở lên. | 🏛 | 3 | 35 | false |
| 41 | th_tam_lanh | thien_hanh_an_cu | Người Giữ Tâm Lành | Người Giữ Tâm Lành | Sống điều độ và bền bỉ gieo việc thiện lành giữa đời thường. | Sống điều độ và bền bỉ gieo việc thiện lành giữa đời thường. | Đạt 15 điểm thiện đức hoặc giữ chuỗi 8 ngày sinh hoạt điều độ. | Đạt 15 điểm thiện đức hoặc giữ chuỗi 8 ngày sinh hoạt điều độ. | 🕊 | 3 | 32 | false |
| 42 | th_dai_thien_duc | thien_hanh_an_cu | Bậc Dày Thiện Đức | Bậc Dày Thiện Đức | Công đức sâu dày che chở thân tâm bình an trước mọi sóng gió. | Thiện đức sâu dày che chở thân tâm bình an trước mọi sóng gió. | Đạt 40 điểm thiện đức hoặc chuỗi 15 ngày sinh hoạt điều độ. | Đạt 40 điểm thiện đức hoặc chuỗi 15 ngày sinh hoạt điều độ. | 🪷 | 4 | 44 | false |
| 43 | th_an_cu | thien_hanh_an_cu | Gia Chủ An Cư | Gia Chủ An Cư | Gây dựng mái nhà riêng đầu tiên giữa lòng Bát Quái Thành. | Gây dựng mái nhà riêng đầu tiên giữa lòng Bát Quái Thành. | Sở hữu căn nhà riêng đầu tiên của bạn. | Sở hữu căn nhà riêng đầu tiên của bạn. | 🏡 | 2 | 25 | false |
| 44 | th_minh_duong_75 | thien_hanh_an_cu | Chủ Nhà Vượng Khí | Chủ Nhà Sáng Thoáng | Bài trí không gian sống hài hòa, lối đi thông thoáng và ấm cúng. | Bài trí không gian sống hài hòa, lối đi thông thoáng và ấm cúng. | Sở hữu nhà riêng có điểm bài trí đạt từ 75 trên 100 trở lên. | Sở hữu nhà riêng có điểm bài trí đạt từ 75 trên 100 trở lên. | 🏮 | 3 | 36 | false |
| 45 | th_biet_phu | thien_hanh_an_cu | Chủ Nhân Biệt Phủ | Chủ Nhân Biệt Phủ | Làm chủ một trong mười sáu tòa đại biệt phủ bề thế vòng ngoài. | Làm chủ một trong mười sáu tòa đại biệt phủ bề thế vòng ngoài. | Sở hữu một tòa Biệt Phủ danh gia (lô 0 đến 15). | Sở hữu một tòa Biệt Phủ danh gia (lô 0 đến 15). | 🏯 | 4 | 48 | false |
| 46 | th_tien_phu | thien_hanh_an_cu | Tiên Chủ Cửu Trọng | Tiên Chủ Cửu Trọng | Tọa trấn dinh cơ uy nghi giữa biển mây Cửu Trọng Thiên. | Tọa trấn dinh cơ uy nghi giữa biển mây Cửu Trọng Thiên. | Sở hữu một trong chín tòa Tiên Phủ trên Cửu Trọng Thiên. | Sở hữu một trong chín tòa Tiên Phủ trên Cửu Trọng Thiên. | ☁ | 5 | 58 | false |
| 47 | tl_luyen_khi | tu_luyen | Đạo Hữu Luyện Khí | Học Giả Luyện Khí | Điều hòa hơi thở nội tức, mở cánh cửa đầu tiên của đường tu. | Điều hòa hơi thở nội tức, mở cánh cửa đầu tiên của đường rèn tâm. | Đột phá lên cảnh giới Luyện Khí. | Đột phá lên cảnh giới Luyện Khí. | 💨 | 2 | 24 | false |
| 48 | tl_truc_co | tu_luyen | Tu Sĩ Trúc Cơ | Tu Sĩ Trúc Cơ | Đắp nền đạo cơ vững chãi như rễ trúc bám sâu vách đá. | Đắp nền đạo cơ vững chãi như rễ trúc bám sâu vách đá. | Đột phá lên cảnh giới Trúc Cơ. | Đột phá lên cảnh giới Trúc Cơ. | 🎋 | 3 | 33 | false |
| 49 | tl_kim_dan | tu_luyen | Chân Tử Kim Đan | Chân Tử Kim Đan | Ngưng tụ tinh hoa nội lực thành viên kim đan sáng trong. | Ngưng tụ tinh hoa nội lực thành viên kim đan sáng trong. | Đột phá lên cảnh giới Kim Đan. | Đột phá lên cảnh giới Kim Đan. | 🌕 | 3 | 39 | false |
| 50 | tl_nguyen_anh | tu_luyen | Tôn Giả Nguyên Anh | Tôn Giả Nguyên Anh | Tâm thần thông suốt, tự tại lướt gió giữa trời mây rộng lớn. | Tâm thần thông suốt, tự tại lướt gió giữa trời mây rộng lớn. | Đột phá lên cảnh giới Nguyên Anh. | Đột phá lên cảnh giới Nguyên Anh. | ⚡ | 4 | 47 | false |
| 51 | tl_hoa_than | tu_luyen | Đại Năng Hóa Thần | Đại Năng Hóa Thần | Thần thức hòa cùng thiên địa, một niệm thấu suốt muôn phương. | Thần thức hòa cùng thiên địa, một niệm thấu suốt muôn phương. | Đột phá lên cảnh giới Hóa Thần. | Đột phá lên cảnh giới Hóa Thần. | 🌌 | 5 | 53 | false |
| 52 | tl_phap_mon | tu_luyen | Thông Huyền Pháp Môn | Thông Huyền Pháp Môn | Luyện thành tầng cao nhất của ba môn tuyệt kỹ hộ thân. | Luyện thành tầng cao nhất của ba môn tuyệt kỹ hộ thân. | Đạt tầng 3 tối đa ở ít nhất 3 pháp môn khác nhau. | Đạt tầng 3 tối đa ở ít nhất 3 pháp môn khác nhau. | 📿 | 4 | 44 | false |
| 53 | tl_luan_hoi | tu_luyen | Khách Qua Luân Hồi | Khách Qua Luân Hồi | Đi qua một kiếp nhân sinh trọn vẹn để bước sang khởi đầu mới. | Đi qua một kiếp nhân sinh trọn vẹn để bước sang khởi đầu mới. | Hoàn thành ít nhất 1 lần chuyển kiếp luân hồi. | Hoàn thành ít nhất 1 lần chuyển kiếp luân hồi. | ☸ | 4 | 46 | false |
| 54 | tl_phi_thang | tu_luyen | Chân Nhân Phi Thăng | Chân Nhân Phi Thăng | Viên mãn đạo quả, vượt cổng trời thành bậc Chân Nhân tiêu dao. | Viên mãn đạo quả, vượt cổng trời thành bậc Chân Nhân tiêu dao. | Đạt cảnh giới Đắc Đạo và hoàn thành lễ Phi Thăng. | Đạt cảnh giới Đắc Đạo và hoàn thành lễ Phi Thăng. | 🕊 | 5 | 60 | false |

**`TITLE_CATEGORIES`** (8)

| id | order | icon | name | nameIos | desc | descIos |
|---|---|---|---|---|---|---|
| dao_hanh | 1 | ✦ | Đạo Hạnh | Bậc Tu Học | Cấp bậc tích lũy Phúc Khí qua năm tháng gắn bó tại quán. | Cấp bậc tích lũy Điểm Tu Học qua năm tháng gắn bó tại quán. |
| hanh_trinh | 2 | 📜 | Hành Trình | Hành Trình | Năm hồi Vân Cốc Kỳ Ngộ, Tâm Ấn và các mạch chuyện đồng hành. | Năm hồi Vân Cốc Kỳ Ngộ, Tâm Ấn và các mạch chuyện đồng hành. |
| chan_nghe | 3 | ⚒ | Chân Nghề | Chân Nghề | Mười ba đơn rèn tay nghề thực chứng tại các xưởng trong thành. | Mười ba đơn rèn tay nghề thực chứng tại các xưởng trong thành. |
| tan_thu | 4 | 🔥 | Chuyên Cần | Chuyên Cần | Nhập môn tám bước, việc hằng ngày và chuỗi ngày bền bỉ. | Nhập môn tám bước, việc hằng ngày và chuỗi ngày bền bỉ. |
| giai_an | 5 | ⚖ | Giải Án | Luận Án | Hồ sơ khách sân quán, tám sảnh chuyên sâu và các bộ Án Cổ. | Hồ sơ khách sân quán, tám sảnh cổ học và các bộ Án Cổ. |
| co_duyen_viec_lam | 6 | 🧭 | Cơ Duyên & Nghề | Thời Tiết & Nghề | Việc hợp hành theo canh giờ, đôi tay tự lập và ca làm Công Hội. | Việc hợp tiết theo canh giờ, đôi tay tự lập và ca làm Công Hội. |
| thien_hanh_an_cu | 7 | 🏡 | Thiện Hành & An Cư | Thiện Hành & An Cư | Thiện đức dưỡng tâm, bài trí nhà riêng, Biệt Phủ và Tiên Phủ. | Thiện đức dưỡng tâm, bài trí nhà riêng, Biệt Phủ và Tiên Phủ. |
| tu_luyen | 8 | 🪷 | Tu Luyện | Tu Luyện | Đột phá cảnh giới, rèn pháp môn, luân hồi và phi thăng. | Đột phá cảnh giới, rèn pháp môn, luân hồi và phi thăng. |

**Phúc Khí tích lũy cần cho từng cấp** (`progress.xpFor`)

| cấp | Phúc Khí tích lũy |
|---|---|
| 1 | 0 |
| 2 | 20 |
| 3 | 80 |
| 4 | 180 |
| 5 | 320 |
| 6 | 500 |
| 7 | 720 |
| 8 | 980 |
| 9 | 1280 |
| 10 | 1620 |
| 12 | 2420 |
| 15 | 3920 |
| 20 | 7220 |
| 25 | 11520 |
| 30 | 16820 |
| 35 | 23120 |
| 40 | 30420 |
| 45 | 38720 |
| 50 | 48020 |

## 12 · Bói toán và nội dung

### `fortune-npc.js`

| hằng số | giá trị |
|---|---|
| `GUEST_DAILY` | 10 |

**`MASTERS`** (13)

| khoá | name | persona | focus | greet | starters |
|---|---|---|---|---|---|
| tubinh | Thầy Tử Bình | thay_tubinh | bát tự tứ trụ, dụng thần, đại vận, lưu niên | Ngồi đi. Lá số của khách thầy đã bày trên bàn. Muốn hỏi chuyện gì — công danh, tiền bạc, g… | ["Năm nay vận của tôi thế nào?","Tôi hợp làm nghề gì?","Tính cách thật của tôi ra sao?","Đ… |
| tuvi | Khổng tiên sinh | khong_tiensinh | lá số tử vi đẩu số, mệnh cung, các cung, sao chiếu | Khách ngồi. Ta xem tử vi không lấy tiền — chỉ lấy câu hỏi thật. Cung nào trong đời khách đ… | ["Cung mệnh của tôi có sao gì?","Cung tài bạch nói gì về tiền của tôi?","Cung phu thê của … |
| phongthuy | Thầy Phong Thủy |  | phong thủy nhà ở theo mệnh: bát trạch, hướng nhà, hướng cửa, kê giường, bàn làm việc, bếp | Mệnh quái của khách thầy đã tính. Khách đang ở nhà hướng nào, hay định mua, định sửa nhà? | ["Nhà tôi nên quay hướng nào?","Giường ngủ kê ở đâu là tốt?","Bàn làm việc nên đặt hướng n… |
| trachnhat | Trương Thiên Sư | truong_thiensu | chọn ngày giờ tốt theo lá số, giờ hoàng đạo, hạn năm, Thái Tuế, giải hạn | Việc lớn chọn ngày, việc nhỏ chọn giờ. Khách định làm việc gì, vào khoảng thời gian nào? | ["Tháng này ngày nào tốt để khai trương?","Năm nay tôi có phạm Thái Tuế không?","Hạn năm n… |
| nguyetlao | Bà Nguyệt Lão |  | tình duyên, hôn nhân, hợp tuổi, thời điểm gặp duyên theo lá số | Sợi chỉ hồng của cháu bà thấy rồi. Cháu hỏi về người đang thương, hay hỏi bao giờ mới gặp? | ["Bao giờ tôi gặp được duyên?","Tôi hợp với người tuổi gì?","Hôn nhân của tôi có bền không… |
| gieoque | Phương sĩ Vô Danh | phuong_si | gieo quẻ Mai Hoa, Lục Hào cho một việc cụ thể, đối chiếu với lá số | Có việc gì đang vướng thì nói ra, ta gieo cho một quẻ. Hỏi một việc cho rõ — đừng hỏi cả đ… | ["Gieo cho tôi một quẻ về công việc sắp tới.","Việc tôi đang tính có nên làm không?","Quẻ … |
| quanam | Ni sư Diệu Âm | dieu_am | giải xăm Quan Âm theo lá số, tâm an, gia đạo, việc đang lo | A Di Đà Phật. Thí chủ xin được quẻ xăm nào thì đọc cho bần ni nghe, hoặc cứ kể điều đang l… | ["Giải giúp tôi quẻ xăm vừa xin.","Gia đạo tôi năm nay có yên không?","Tôi nên buông bỏ đi… |
| thantai | Ông Từ miếu Thần Tài |  | tài vận theo lá số: sao tài, lưu niên tài lộc, cách giữ tiền, thời điểm làm ăn | Thắp nén nhang cho Thần Tài rồi ngồi đây. Khách muốn hỏi lộc buôn bán, lương bổng hay chuy… | ["Năm nay tài lộc của tôi thế nào?","Tôi hợp kiếm tiền bằng nghề gì?","Tháng nào nên làm ă… |
| thanhhoang | Phán quan Thôi | phan_quan | hạn năm, Thái Tuế, sao hạn, cách giải hạn theo lá số | Sổ hạn năm nay của khách ta đã mở. Hỏi đi — ta nói thẳng chỗ nào cần giữ. | ["Năm nay tôi có phạm Thái Tuế không?","Hạn năm nay của tôi nặng ở đâu?","Tôi nên làm gì đ… |
| vanxuong | Tế tửu Chu Văn Trinh | te_tuu | học hành, thi cử, văn chương, công danh theo lá số; dạy cách đọc bát tự / tử vi | Học trò đến hỏi việc thi, hay muốn học đọc lá số? Hỏi gì cũng được, miễn hỏi cho thật. | ["Tôi học ngành gì thì hợp?","Kỳ thi sắp tới của tôi thế nào?","Dạy tôi cách đọc dụng thần… |
| thodia | Ông Thổ Địa |  | phong thủy nhà ở, đất đai, mua bán nhà, hướng nhà hợp mệnh | Đất có Thổ Công, nhà có chủ. Khách định mua nhà, sửa nhà hay hỏi hướng nhà đang ở? | ["Nhà tôi hướng nào là hợp?","Năm nay có nên mua nhà không?","Sửa nhà tháng nào thì tốt?",… |
| duocvuong | Đan Đỉnh chân nhân | dan_dinh | sức khỏe theo ngũ hành lá số (thể tạng, mùa cần giữ), không khuyên y tế thật | Lò ta giờ chỉ nấu cháo gừng. Ngũ hành của khách lệch chỗ nào thì ta nói cách sống cho thuậ… | ["Ngũ hành của tôi thiếu gì?","Mùa nào tôi cần giữ sức khỏe?","Tôi nên ăn uống thế nào cho… |
| taoquan | Ông Táo |  | chọn ngày giờ cho việc lớn trong nhà: cưới hỏi, nhập trạch, khai trương, động thổ | Việc trong nhà ông Táo biết hết. Khách sắp làm việc lớn gì — cưới hỏi, dọn nhà, khai trươn… | ["Tháng tới ngày nào tốt để dọn nhà?","Năm nay có nên cưới không?","Ngày nào hợp khai trươ… |

**`MASTER_OF_STATION`** (11)

| khoá | giá trị |
|---|---|
| thay | tubinh |
| tuvi | tuvi |
| compass | phongthuy |
| duongtrach | phongthuy |
| trach | trachnhat |
| thaitue | trachnhat |
| hophon | nguyetlao |
| que | gieoque |
| cachcuc | tubinh |
| dieuhau | tubinh |
| tuongphap | gieoque |

### `temples.js`

| hằng số | giá trị |
|---|---|
| `GOD_OF_NB` | ["thanhhoang","thodia","vanxuong","quanam"] |

**`GODS`** (8)

| khoá | name | hall | master | ritual | ritualLabel | lines |
|---|---|---|---|---|---|---|
| quanam | Quan Âm | Quán Âm Các | quanam | xam | 🎋 Xin xăm Quan Âm | ["Xin xăm rồi nhờ ni sư giải theo lá số.","Lòng thành thì quẻ linh.","Mùng một, ngày rằm n… |
| thantai | Thần Tài | Miếu Thần Tài | thantai | lich | 📅 Xem ngày tốt làm ăn | ["Thắp nhang Thần Tài đầu ngày, buôn bán đắt hàng.","Lộc đến từ chữ tín.","Hỏi tài vận thì… |
| nguyetlao | Nguyệt Lão | Miếu Nguyệt Lão | nguyetlao | hophon | 💞 Xem hợp hôn | ["Sợi chỉ hồng đã buộc thì không ai cắt được.","Xin duyên thì phải thật lòng.","Hỏi tuổi n… |
| thanhhoang | Thành Hoàng | Miếu Thành Hoàng | thanhhoang | thaitue | 🏮 An Thái Tuế · xem hạn năm | ["Thành Hoàng giữ sổ cả thành.","Năm hạn thì làm việc thiện mà giải.","Đầu năm nhớ lên đây… |
| vanxuong | Văn Xương | Văn Xương Từ | vanxuong | ancổ | 📚 Học Án Cổ (lá số kinh điển) | ["Học trò đi thi hay ghé thắp hương.","Chữ nghĩa là của để dành.","Muốn học đọc lá số thì … |
| thodia | Thổ Địa | Miếu Thổ Địa | thodia | compass | 🧭 La bàn hướng nhà | ["Đất lành chim đậu.","Mua đất làm nhà thì lên khấn Thổ Công.","Hướng nhà hợp mệnh thì gia… |
| duocvuong | Dược Vương | Miếu Dược Vương | duocvuong | tra | 🍵 Ngồi uống trà dưỡng sinh | ["Thuận ngũ hành thì ít bệnh.","Bệnh thật thì đi thầy thuốc, ở đây chỉ dạy cách sống.","Sá… |
| taoquan | Táo Quân | Miếu Táo Quân | taoquan | lich | 📅 Lịch ngày giờ | ["Việc trong nhà ông Táo biết hết.","Hai mươi ba tháng Chạp tiễn ông Táo về trời.","Chọn n… |

**`GOD_OF_WARD`** (8)

| khoá | giá trị |
|---|---|
| kan | quanam |
| xun | thantai |
| kun | nguyetlao |
| qian | thanhhoang |
| dui | vanxuong |
| gen | thodia |
| zhen | duocvuong |
| li | taoquan |

### `homes.js`

| hằng số | giá trị |
|---|---|
| `FORTUNE_ROTA` | ["tubinh","tuvi","phongthuy","trachnhat","nguyetlao","gieoque"] |

### `map-rating.js`

| hằng số | giá trị |
|---|---|
| `FORBIDDEN` | ["đại hung","tai họa","tai hoạ","chết"] |
| `SOFT_LABELS` | {"thuan":"Thuận — nên làm","binh":"Bình thường","giu":"Nên thủ, giữ sức"} |
| `TONE_ORDER` | ["thuan","binh","giu"] |

**`RATING_LEVELS`** (6)

| min | rating |
|---|---|
| 70 | Đại cát |
| 56 | Cát |
| 36 | Bình |
| 22 | Hơi kỵ |
| 10 | Hung |
| -Infinity | Đại hung |

**`TONE_OF`** (6)

| khoá | giá trị |
|---|---|
| Đại cát | thuan |
| Cát | thuan |
| Bình | binh |
| Hơi kỵ | giu |
| Hung | giu |
| Đại hung | giu |

### `divination.js`

| hằng số | giá trị |
|---|---|
| `D` | 86400000 |
| `DEPOSIT` | 2000 |
| `DUE_MS` | 86400000 |
| `H` | 3600000 |
| `HOLD_MS` | 86400000 |
| `KEEP_PROFILE` | 2592000000 |
| `LEN` | [300,4000] |
| `MIN_FEE` | 50 |
| `PAIR_MS` | 604800000 |
| `PER_DAY` | 10 |
| `Q_MAX` | 500 |
| `REVIEW_MS` | 259200000 |

**`EXAM`** (3)

| id | pillars | dm | strong | yong | note |
|---|---|---|---|---|---|
| e1 | Giáp Tý · Bính Dần · Mậu Ngọ · Canh Thân | Mậu Thổ | thân vượng | 金 | Thổ dày, Hỏa sinh — cần tiết khí. |
| e2 | Nhâm Thìn · Quý Hợi · Đinh Sửu · Tân Hợi | Đinh Hỏa | thân nhược | 木 | Thủy vượng khắc Hỏa — cần ấn sinh thân. |
| e3 | Ất Mão · Kỷ Mão · Giáp Dần · Ất Hợi | Giáp Mộc | thân vượng | 火 | Mộc quá vượng — cần thực thương tiết tú. |

**`RANKS`** (3)

| id | name | rep | max | tax |
|---|---|---|---|---|
| so | Sơ cấp | 0 | 300 | 0.2 |
| trung | Trung cấp | 60 | 1000 | 0.17 |
| cao | Cao cấp | 85 | 3000 | 0.15 |

### `cases.js`

| hằng số | giá trị |
|---|---|
| `STEP_ORDER` | ["pillars","wx","strength","yong","timing","advice"] |
| `COOP_STEP_POINTS` | 20 |

**`STEP_TITLE`** (7)

| khoá | giá trị |
|---|---|
| pillars | Lập trụ |
| wx | Đếm ngũ hành |
| strength | Vượng hay nhược |
| yong | Tìm Dụng thần |
| timing | Chọn năm thuận |
| advice | Lời khuyên |
| ge | Định cách cục |

**`STEP_WEIGHTS`** (6)

| khoá | giá trị |
|---|---|
| pillars | 0.2 |
| wx | 0.1 |
| strength | 0.2 |
| yong | 0.25 |
| timing | 0.1 |
| advice | 0.15 |

**`SKILL_VI`** (7)

| khoá | giá trị |
|---|---|
| pillars | Lập trụ |
| wx | Ngũ hành |
| strength | Vượng nhược |
| yong | Dụng thần |
| timing | Ứng kỳ |
| advice | Lời khuyên |
| ge | Cách cục |

### `dz-case.js`

| hằng số | giá trị |
|---|---|
| `DZ_STEPS` | ["menh","cua","giuong","nien"] |

**`DZ_TITLE`** (4)

| khoá | giá trị |
|---|---|
| menh | Tính mệnh quái |
| cua | Đọc cửa chính |
| giuong | Chọn cung kê giường |
| nien | Tránh Ngũ Hoàng năm nay |

### `zheri-case.js`

| hằng số | giá trị |
|---|---|
| `ZHERI_STEPS` | ["xung","truc","pick"] |
| `ZHERI_TITLE` | {"xung":"Lọc ngày xung tuổi","truc":"Nhận trực Hoàng đạo","pick":"Chọn ngày"} |

**`JOB_VI`** (6)

| khoá | giá trị |
|---|---|
| marry | cưới hỏi |
| business | khai trương |
| move | nhập trạch |
| build | động thổ |
| sign | ký kết |
| travel | xuất hành |

### `vanmenh.js`

| hằng số | giá trị |
|---|---|
| `VAN_GATES` | 9 |

### `namhan.js`

**`SOFT_RATING`** (6)

| khoá | tone | text |
|---|---|---|
| Đại cát | thuan | thuận — nên làm |
| Cát | thuan | thuận — nên làm |
| Bình | binh | bình thường |
| Hơi kỵ | thu | nên thủ, giữ sức |
| Hung | thu | nên thủ, giữ sức |
| Đại hung | thu | nên thủ, giữ sức |

## 13 · Đời sống: tiền và sinh tồn

### `coins.js`

| hằng số | giá trị |
|---|---|
| `BAC` | 100000 |
| `DONG` | 100 |
| `HAO` | 10 |
| `VANG` | 1000000 |
| `XU` | 1 |

**`PHUC_RATE`** (5)

| khoá | giá trị |
|---|---|
| use | 400 |
| decor | 600 |
| cosmetic | 600 |
| service | 400 |
| fine | 400 |

**`UNITS`** (5)

| id | name | short | icon | v |
|---|---|---|---|---|
| vang | lượng vàng | V | 🟡 | 1000000 |
| bac | lượng bạc | B | ⚪ | 100000 |
| dong | đồng | Đ | 🟤 | 100 |
| hao | hào | h |  | 10 |
| xu | xu | x |  | 1 |

### `life.js`

| hằng số | giá trị |
|---|---|
| `BANK_FEE` | 0.005 |
| `BED_NIGHT_MS` | 43200000 |
| `FAINT_FEE` | 300 |
| `LUONG` | 1000 |
| `NIGHT_WAKE` | 2 |
| `START_VAN` | 300 |
| `TAX` | [[1000,0],[10000,5],[100000,30],[1000000,200]] |

**`ACT`** (6)

| khoá | giá trị |
|---|---|
| idle | 1 |
| walk | 1 |
| run | 1.5 |
| swim | 1.5 |
| carry | 1.3 |
| work | 1.3 |

**`FOOD`** (9)

| khoá | name | price | full | icon | wake | cap | hp |
|---|---|---|---|---|---|---|---|
| com | Cơm bình dân | 15 | 35 | 🍚 |  |  |  |
| banhbao | Bánh bao | 6 | 15 | 🥟 |  |  |  |
| mi | Mì nước | 10 | 25 | 🍜 |  |  |  |
| nuoc | Bát nước vối | 2 | 2 | 🥣 | 2 |  |  |
| tra | Trà nóng | 5 |  | 🍵 | 8 | 2 |  |
| tiec | Bữa tửu lâu | 60 | 60 | 🍲 |  |  | 5 |
| ruou | Bầu rượu ấm | 25 | 5 | 🍶 | -4 |  | 3 |
| lienhoa | Trà liên hoa thượng hạng | 40 |  | 🪷 | 15 | 2 | 4 |
| dimsum | Điểm tâm trà lâu | 22 | 22 | 🥮 | 3 |  |  |

**`LODGING`** (5)

| khoá | name | price | wake | ill | rob | hp |
|---|---|---|---|---|---|---|
| street | Ngủ bờ ngủ bụi | 0 | 6 | 0.15 | 0.05 |  |
| dorm | Giường chung liêu xá | 30 | 9 | 0.05 |  |  |
| room | Phòng đơn khách điếm | 80 | 12 |  |  | 5 |
| house | Nhà riêng | 0 | 14 |  |  |  |
| villa | Biệt thự · biệt phủ | 0 | 16 |  |  | 10 |

**`MENUS`** (4)

| khoá | giá trị |
|---|---|
| stall | ["com","banhbao","mi","nuoc"] |
| tuu | ["com","mi","tiec","ruou"] |
| tralau | ["tra","dimsum","lienhoa","banhbao"] |
| tratrang | ["tra","lienhoa"] |

**`OFFLINE`** (4)

| khoá | giá trị |
|---|---|
| factor | 0.25 |
| floorFull | 30 |
| floorHp | 40 |
| maxSleepH | 8 |

**`RATE`** (4)

| khoá | giá trị |
|---|---|
| full | 10 |
| wake | 7 |
| hpLow | 4 |
| hpRegen | 2 |

### `illness.js`

| hằng số | giá trị |
|---|---|
| `CURE_MS` | [900000,2700000] |
| `DEBT_CAP` | 3 |
| `DEBT_COURT` | 1000 |
| `DEBT_DAYS` | 7 |
| `DEBT_RATE` | 0.02 |
| `EXAM` | 80 |
| `ORE_DONG` | 15 |
| `SELF_HEAL_H` | 6 |

**`ILLS`** (6)

| khoá | name | note | organ | wx | mild | drug |
|---|---|---|---|---|---|---|
| phonghan | Phong hàn | cảm sốt | Phế | 金 | true | [150,420] |
| suynhuoc | Suy nhược | đói, mệt kéo dài | Tỳ | 土 |  | [320,320] |
| chanthuong | Chấn thương | ngã, tai nạn lao động |  |  |  | [900,1200] |
| ngodoc | Ngộ độc | ăn đồ ôi | Tỳ | 土 | true | [150,380] |
| tamhoa | Tâm hỏa | mất ngủ, thức trắng | Tâm | 火 |  | [450,450] |
| hanthap | Hàn thấp | đau xương, ẩm lạnh | Thận | 水 |  | [600,600] |

### `lifeplaces.js`

| hằng số | giá trị |
|---|---|
| `KEY` | life:sonmon |
| `TAVERN_DOOR` | {"x":16.8,"z":120} |
| `WATER_DIST` | 29.217118269945782 |
| `WELL` | {"x":74,"z":73,"r":1.3} |

**`DORM`** (5)

| khoá | giá trị |
|---|---|
| x | 44 |
| z | 89 |
| ry | -1.5707963267948966 |
| w | 15 |
| d | 11 |

**`SPOTS`** (4)

| id | kind | name | verb | x | z | r | menu |
|---|---|---|---|---|---|---|---|
| stall | life | Quầy cơm Sơn Môn | Ăn ở quầy cơm · giao nước | 42.4 | 74 | 2.6 | stall |
| dorm | life | Liêu xá Sơn Môn | Thuê chỗ ngủ · ngủ | 36.9 | 89 | 2.6 |  |
| well | life | Giếng Đông | Múc nước gánh về quầy cơm | 71.6 | 73 | 2.4 |  |
| tavern | life | Hỏa Vân Tửu Lâu | Gọi món ở tửu lâu | 16.8 | 120 | 2.8 | tuu |

**`STALL`** (5)

| khoá | giá trị |
|---|---|
| x | 38 |
| z | 74 |
| ry | 1.5707963267948966 |
| w | 6 |
| d | 4 |

## 14 · Việc làm

### `jobs.js`

| hằng số | giá trị |
|---|---|
| `HOUR_LUCK` | 1.15 |
| `MINE_SHOP` | loren |

**`JOBS`** (1)

| khoá | id | name | wx | base | wakeCost | xp | desc |
|---|---|---|---|---|---|---|---|
| ganhnuoc | ganhnuoc | Gánh nước | 水 | 0.36 | 0.17 | 1 | Múc nước ở giếng ngoài Sơn Môn, gánh về quầy cơm. Đi đều chân thì nước không sánh — chạy l… |

**`JOB_OF_SHOP`** (15)

| khoá | giá trị |
|---|---|
| tuu | bep |
| dichtram | phu |
| duoc | boc |
| gom | gom |
| den | den |
| huong | huong |
| tralau | tra |
| tratrang | cantra |
| may | may |
| hoavien | vuon |
| moc | moc |
| thuhoa | chep |
| loren | ren |
| namon | moigioi |
| phongthuy | phongthuy |

**`RANKS`** (4)

| id | name | skill | pay | rep |
|---|---|---|---|---|
| 0 | Học việc | 0 | 0.8 |  |
| 1 | Thợ | 100 | 1 |  |
| 2 | Thợ cả | 400 | 1.25 |  |
| 3 | Quản sự | 1200 | 1.5 | 60 |

**`REL`** (4)

| khoá | name | pay | wake | xp | risk | perfCap | note |
|---|---|---|---|---|---|---|---|
| dung | Dụng thần | 2 | 1 | 1 | 0 | 1.5 | Nghề hợp Dụng thần — thu nhập gấp đôi, hay gặp may. |
| hy | Hỷ thần | 1.3 | 0.7 | 1.6 | 0 | 1.5 | Nghề hợp Hỷ thần — ít mệt, lên tay nghề nhanh. |
| thuong | Bình thường | 1 | 1 | 1 | 0 | 1.5 | Nghề bình thường với mệnh của bạn. |
| ky | Kỵ thần | 0.5 | 2 | 0.5 | 0.07 | 0.6 | Nghề phạm Kỵ thần — mệt gấp đôi, dễ gặp rủi ro, khó khá lên. |

**`SEATS`** (15)

| khoá | giá trị |
|---|---|
| tuu | [3,3,1,1] |
| dichtram | [2,3,1,1] |
| duoc | [2,2,1,1] |
| gom | [2,2,1,0] |
| den | [2,2,1,0] |
| huong | [2,2,1,0] |
| tralau | [2,2,1,1] |
| tratrang | [2,2,1,0] |
| may | [2,2,1,1] |
| hoavien | [2,2,1,0] |
| moc | [2,2,1,1] |
| thuhoa | [2,2,1,0] |
| loren | [2,2,1,1] |
| namon | [1,2,1,1] |
| phongthuy | [1,1,1,1] |

**`SHIFT`** (12)

| khoá | giá trị |
|---|---|
| tasks | 8 |
| ms | 1800000 |
| minFull | 4 |
| quitPay | 0.5 |
| quitRep | -5 |
| doneRep | 1 |
| perDay | 3 |
| holdMs | 259200000 |
| idleMs | 86400000 |
| idleRep | -3 |
| maxTaskMs | 600000 |
| phuSpeed | 12 |

**`SINH`** (5)

| khoá | giá trị |
|---|---|
| 木 | 火 |
| 火 | 土 |
| 土 | 金 |
| 金 | 水 |
| 水 | 木 |

**`WORK`** (31)

| khoá | id | name | wx | shop | base | wake | full | minSec | game | icon | verb | desc |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| bep | bep | Đầu bếp tửu lâu | 火 | tuu | 6.5 | 2.5 | 2 | 20 | fire | 🍳 | Đứng bếp | Canh lửa lò theo phiếu món: quạt cho lửa lên, buông cho lửa hạ, giữ kim nhiệt trong vùng x… |
| phu | phu | Phu dịch trạm | 水 | dichtram | 7.5 | 3 | 3 | 0 | deliver | 📦 | Nhận hàng | Nhận kiện hàng, áp sang dịch trạm kế bên theo đường vành. Đang áp hàng thì không cưỡi ngựa… |
| boc | boc | Bốc thuốc | 木 | duoc | 6 | 2 | 1.5 | 14 | herbs | 🌿 | Bốc thang thuốc | Đọc toa của lang trung, nhớ vị thuốc rồi bốc đúng ngăn tủ. Bốc nhầm thì trừ điểm. |
| mo | mo | Thợ mỏ | 金 |  | 6.5 | 3.5 | 3 | 8 | ore | ⛏ | Đào quặng | Xuống Mỏ Dân Sự Khoáng Sơn bằng xe goòng ở Lò Rèn. Gõ búa đúng nhịp để tách quặng; mạch nà… |
| gom | gom | Thợ gốm | 土 | gom | 6.5 | 2.5 | 2 | 16 | wheel | 🏺 | Ngồi bàn xoay | Vuốt đất trên bàn xoay: chạm đúng lúc vạch chạy qua tâm, vòng sau tâm hẹp dần. |
| den | den | Thợ đèn lồng | 火 | den | 6.5 | 2 | 1.5 | 14 | herbs | 🏮 | Dán đèn | Nhớ mẫu hoa văn của đơn đặt rồi dán đúng ô giấy lụa. |
| huong | huong | Thợ hương | 火 | huong | 6.5 | 2 | 1.5 | 16 | fire | 🪔 | Trộn hương | Trộn bột trầm, quế, đàn theo tỉ lệ — giữ kim tỉ lệ trong vùng xanh của từng mẻ. |
| tra | tra | Pha trà trà lâu | 水 | tralau | 6 | 1.5 | 1 | 16 | fire | 🍵 | Pha trà | Canh nhiệt nước sôi cho từng loại trà — trà xanh nước nhẹ, trà ô long nước già. |
| cantra | cantra | Cân trà Trà Trang | 水 | tratrang | 6 | 2 | 1.5 | 10 | ore | ⚖ | Cân trà | Cân trà gói cho khách: dừng quả cân đúng vạch lạng, không thừa không thiếu. |
| may | may | Thợ may | 木 | may | 6.5 | 2 | 1.5 | 16 | wheel | 🧵 | Cắt may | Cắt vải theo đường phấn — kéo đi qua vạch thì chạm, đường cắt hẹp dần ở đường viền. |
| vuon | vuon | Người làm vườn | 木 | hoavien | 6 | 2 | 2 | 12 | herbs | 🌸 | Chăm vườn | Đọc lịch tỉa của chủ vườn, nhớ 4 cây cần tỉa hôm nay rồi tỉa đúng cây. |
| moc | moc | Thợ mộc | 木 | moc | 6.5 | 2.5 | 2 | 16 | wheel | 🪚 | Cưa bào | Cưa theo đường mực: lưỡi cưa qua vạch thì chạm, mộng càng khít càng được giá. |
| chep | chep | Chép sách Thư Họa Các | 木 | thuhoa | 6 | 2 | 1 | 14 | herbs | 🖌 | Chép sách | Nhìn bản mẫu, nhớ 4 chữ rồi viết đúng ô trên giấy dó. |
| ren | ren | Thợ rèn | 金 | loren | 7 | 3 | 2.5 | 10 | ore | 🔨 | Rèn sắt | Nện búa khi thanh sắt đỏ đúng độ — rèn cuốc, dao mổ, móng ngựa cho cả thành. |
| moigioi | moigioi | Môi giới nhà đất | 土 | namon | 6.5 | 2 | 1 | 14 | herbs | 📜 | Dẫn khách xem nhà | Nhớ yêu cầu của khách (4 điều) rồi chọn đúng 4 căn hợp ý trong sổ địa ốc. |
| phongthuy | phongthuy | Thầy phong thủy (phụ việc) | 土 | phongthuy | 7 | 2 | 1 | 12 | ore | 🧭 | Xem hướng | Cầm la bàn đo hướng cho nhà khách: dừng kim đúng cung cát. |
| kephat | kephat | Kép hát gánh hát | 火 |  | 7 | 2.5 | 2 | 16 | wheel | 🎭 | Lên sân khấu | Hát theo nhịp phách ở Ca Đài cung Đoài — gõ đúng nhịp trống, khán giả thưởng. |
| lodan | lodan | Giữ lò luyện đan | 火 |  | 7 | 3 | 2 | 18 | fire | ⚗ | Giữ lửa lò | Canh lửa văn / lửa võ cho Cửu Chuyển Đan Lô theo từng giai đoạn luyện đan. |
| phaohoa | phaohoa | Pháo hoa lễ hội | 火 |  | 7 | 2 | 1.5 | 10 | ore | 🎆 | Bắn pháo hoa | Chỉ có ca vào đêm rằm (18–23 giờ): châm ngòi đúng nhịp nhạc hội ở phố chợ Cảnh Môn. |
| laido | laido | Lái đò · thuyền hoa | 水 |  | 7 | 2.5 | 2 | 16 | fire | 🛶 | Chèo đò | Đón khách ở bến hào / bến kênh, chèo theo luồng nước — giữ mũi thuyền giữa luồng. |
| nguphu | nguphu | Ngư phủ | 水 |  | 6.5 | 2.5 | 2.5 | 12 | ore | 🎣 | Thả lưới | Thả lưới thuê cho các bến sông Huyền Hà và hồ Cùng Thông theo con nước. |
| buonmuoi | buonmuoi | Buôn muối · xuất nhập | 水 |  | 7 | 2 | 1 | 14 | herbs | 🧂 | Lên đơn hàng | Đọc bảng giá Diêm Thị cung Đoài, nhớ 4 mặt hàng đang rẻ rồi gom đúng hàng. |
| hamruou | hamruou | Ủ rượu hầm tửu lâu | 水 |  | 6.5 | 2 | 1.5 | 16 | fire | 🍶 | Ủ rượu | Giữ nhiệt hầm ủ cho từng mẻ rượu trong mọi Tửu Lâu (không cần giữ chỗ). |
| tieuphu | tieuphu | Tiều phu | 木 |  | 7 | 3.5 | 3 | 14 | wheel | 🪓 | Đốn củi | Vào rừng ngoài thành (Nam Hoang, Đông Lĩnh) đốn cây già được phép — vung rìu đúng vết. |
| kimhoan | kimhoan | Thợ kim hoàn | 金 |  | 7 | 2 | 1 | 16 | herbs | 💍 | Khảm ngọc | Nhớ mẫu khảm của đơn đặt rồi gắn đúng viên ngọc vào ổ ở Kim Hoàn Phố cung Càn. |
| thungan | thungan | Thu ngân Tiền Trang | 金 |  | 7 | 2 | 1 | 14 | herbs | 🪙 | Kiểm bạc | Ngồi quầy Tiền Trang (Dịch Trạm, Nha Môn Địa Ốc): nhớ 4 dấu triện thật rồi loại bạc giả. |
| baotieu | baotieu | Bảo tiêu · hộ vệ | 金 |  | 7 | 3.5 | 3 | 10 | ore | 🛡 | Áp tiêu | Hộ tống xe hàng ở 8 cổng Ngoại Thành — đỡ đòn cướp đường đúng lúc. |
| nhadich | nhadich | Nha dịch · cai ngục | 金 |  | 7 | 3 | 2 | 14 | herbs | 🏮 | Tuần phố | Nhận lệnh ở Nha Môn: nhớ mặt 4 kẻ bị truy nã rồi nhận diện đúng trong đám đông. |
| thoxay | thoxay | Thợ xây · tu bổ | 土 |  | 7 | 3.5 | 3 | 14 | wheel | 🧱 | Xây tường | Tu bổ cổng Trung Thành — đặt gạch theo dây dọi, mạch vữa đều. |
| nongphu | nongphu | Nông phu linh điền | 土 |  | 6.5 | 3 | 3 | 14 | wheel | 🌾 | Cày gieo | Làm thuê ở linh điền Khôn cung: cày luống, gieo hạt đúng hàng. |
| thoda | thoda | Thợ đá khắc bia | 土 |  | 7 | 3 | 2 | 16 | wheel | 🪨 | Khắc bia | Khắc chữ lên bia đá ở Trấn Sơn Bảo Tháp cung Cấn — đục theo nét mực. |

### `guild-core.js`

| hằng số | giá trị |
|---|---|
| `LAYOUT_VER` | 5 |
| `ORE` | {"charges":3,"regenMs":240000,"reach":3.4} |
| `YONG_LOCK_MS` | 2592000000 |

**`CMINE`** (6)

| khoá | giá trị |
|---|---|
| key | job:mine |
| name | Mỏ Dân Sự Khoáng Sơn |
| x | 4851 |
| z | 340 |
| w | 56 |
| d | 44 |

### `fatequest.js`

| hằng số | giá trị |
|---|---|
| `DAY_MIN` | 80 |

**`HOURS`** (5)

| khoá | giá trị |
|---|---|
| 水 | [[21,25]] |
| 火 | [[9,13]] |
| 木 | [[3,7]] |
| 金 | [[15,19]] |
| 土 | [[7,9],[19,21],[1,3],[13,15]] |

**`HOUR_TEXT`** (5)

| khoá | giá trị |
|---|---|
| 水 | Hợi – Tý (21–1 giờ) |
| 火 | Tỵ – Ngọ (9–13 giờ) |
| 木 | Dần – Mão (3–7 giờ) |
| 金 | Thân – Dậu (15–19 giờ) |
| 土 | Thìn · Tuất · Sửu · Mùi |

**`PERK`** (5)

| khoá | name | text | boat | food | med | bank | house |
|---|---|---|---|---|---|---|---|
| 水 | Thủy vận | thuê thuyền −50% | 0.5 |  |  |  |  |
| 火 | Hỏa vận | ăn uống −20% |  | 0.8 |  |  |  |
| 木 | Mộc vận | thuốc men −30% |  |  | 0.7 |  |  |
| 金 | Kim vận | Tiền Trang miễn phí |  |  |  | 0 |  |
| 土 | Thổ vận | bảo trì nhà −50% |  |  |  |  | 0.5 |

**`QUESTS`** (15)

| id | wx | gua | u | name | task | mul | gift |
|---|---|---|---|---|---|---|---|
| muoi | 水 | kan | [230,420] | Lô muối đêm ở bến hào Khảm | Áp lô muối lên thuyền buôn đêm | 4 |  |
| calon | 水 | kan | [440,640] | Cá lớn chợ cá ngoài thành | Mua lại mẻ cá lớn, bán gấp năm giá | 5 |  |
| thuyendem | 水 | xun | [300,560] | Thuyền buôn đêm ở kênh Tốn | Dẫn lối thuyền buôn qua thủy môn | 3 |  |
| tieclon | 火 | li | [220,420] | Tiệc lớn quảng trường Ly | Nhận đặt một cỗ tiệc trăm mâm | 4 |  |
| phaohoa | 火 | li | [430,640] | Đơn pháo hoa lễ hội | Giao pháo hoa cho ban lễ | 3 |  |
| luyendan | 火 | li | [300,520] | Canh lò luyện đan | Giữ lửa lò đan một tuần nhang | 6 | immune |
| linhduoc | 木 | xun | [420,640] | Linh dược rừng Tốn | Hái linh dược sương sớm | 6 | immune |
| duocvien | 木 | zhen | [250,450] | Dược viên Chấn cung | Ươm cây thuốc quý cho Y Quán | 4 |  |
| gotram | 木 | zhen | [460,640] | Gỗ trầm lâu năm | Tìm khúc trầm trong vườn cổ | 5 |  |
| kimtinh | 金 | qian | [300,600] | Mạch kim tinh Càn cung | Dò mạch kim tinh cho thợ rèn | 5 |  |
| hopdong | 金 | dui | [230,430] | Hợp đồng Tiền Trang Đoài | Làm chứng một khế ước lớn | 4 |  |
| kiemcu | 金 | dui | [440,640] | Kiếm cổ chôn dưới lầu | Thẩm định thanh kiếm cổ | 3 |  |
| thau | 土 | kun | [230,450] | Thầu dựng lại công trình Khôn | Đo đạc nền móng cho thợ xây | 5 |  |
| moigioi | 土 | gen | [230,430] | Môi giới biệt phủ Cấn | Dẫn khách xem phủ | 4 |  |
| dapde | 土 | kun | [460,640] | Đắp đê ruộng Khôn | Đắp lại bờ ruộng sau mưa | 3 |  |

### `work-games.js`

| hằng số | giá trị |
|---|---|
| `GAME_KINDS` | ["fire","herbs","wheel","ore"] |
| `HERBS` | [["Đương quy","火"],["Hoàng kỳ","土"],["Cam thảo","土"],["Bạch truật","土"],["Phục linh","水"],["Xuyên khung","木"],["Thục địa","水"],["Bạch thược","金"],["Đảng sâm","金"],["Kỷ tử","火"],["Trần bì","木"],["Liên … |

**Khu làm việc ngoài tiệm** (`jobzones.zones()`)

| khoá | spots | rooms |
|---|---|---|
| kephat | [{"x":-104,"z":-25,"r":12,"name":"Ca Đài · Đoài Trạch Lâu"}] |  |
| lodan | [{"x":-8,"z":136,"r":9,"name":"Cửu Chuyển Đan Lô"},{"x":-15,"z":120,"r":10,"name":"Đan Dượ… |  |
| phaohoa | [{"x":0,"z":150,"r":16,"name":"Phố chợ Cảnh Môn"}] |  |
| laido | [{"x":-168,"z":1297,"r":14,"name":"Bến Nam Môn"},{"x":-654.4,"z":1179.1,"r":14,"name":"Bến… |  |
| nguphu | [{"x":-168,"z":1297,"r":14,"name":"Bến Nam Môn"},{"x":-654.4,"z":1179.1,"r":14,"name":"Bến… |  |
| buonmuoi | [{"x":-200,"z":0,"r":14,"name":"Diêm Thị · đại lộ Đoài"}] |  |
| hamruou | [] | ["tuu"] |
| tieuphu | [{"x":0,"z":2400,"r":34,"name":"Rừng Nam Hoang (ngoài Cảnh Môn)"},{"x":2400,"z":0,"r":34,"… |  |
| kimhoan | [{"x":-84.9,"z":-84.9,"r":14,"name":"Kim Hoàn Phố · Càn Kiếm Các"}] |  |
| thungan | [] | ["dichtram","namon"] |
| baotieu | [{"x":0,"z":2155,"r":22,"name":"Cổng thành Cảnh Môn"},{"x":-1523.8,"z":1523.8,"r":22,"name… |  |
| nhadich | [] | ["namon"] |
| thoxay | [{"x":-20,"z":1062,"r":18,"name":"Công trường vành Trung Thành Cảnh Môn"},{"x":-765.1,"z":… |  |
| nongphu | [{"x":-54.4,"z":92.6,"r":12,"name":"Khôn Nguyên Thương"},{"x":-65.8,"z":65.8,"r":16,"name"… |  |
| thoda | [{"x":90.5,"z":-90.5,"r":18,"name":"Trấn Sơn Bảo Tháp"}] |  |

## 15 · Nhà ở, vật phẩm, phương tiện

### `estate-core.js`

| hằng số | giá trị |
|---|---|
| `LAYOUT_MAX_LEN` | 12000 |
| `LISTING_COUNT` | 292 |
| `MAX_ITEMS` | 60 |
| `MAX_ITEMS_PHU` | 240 |
| `PHU_COUNT` | 16 |
| `SELL_BACK` | 0.5 |
| `STREET_H0` | 256 |
| `TIEN_COUNT` | 9 |
| `TIEN_H0` | 283 |
| `VILLA_COUNT` | 240 |

**`TIERS`** (6)

| khoá | name | w | d | h | price | alt | mansion |
|---|---|---|---|---|---|---|---|
| tieuxa | Tiểu Xá | 10 | 8 | 4.5 | {"xu":200000} |  |  |
| nhapho | Nhà Phố | 13 | 10 | 5 | {"xu":500000} |  |  |
| tuhop | Tứ Hợp Viện | 18 | 14 | 5.5 | {"xu":1200000} | {"ngoc":300} |  |
| bietphu | Biệt Phủ | 100 | 100 | 8 | {"xu":30000000} | {"ngoc":2000} | true |
| bietthu | Biệt Thự | 19 | 22 | 6 | {"xu":5000000} | {"ngoc":480} | true |
| tienphu | Tiên Phủ | 520 | 520 | 9 | {"xu":100000000} | {"ngoc":6000} | true |

### `estate-layout.js`

| hằng số | giá trị |
|---|---|
| `VILLAS_PER_DISTRICT` | 30 |
| `VILLA_D` | 22 |
| `VILLA_DISTRICT_NAME` | ["Hải Vân Uyển","Hương Giang Viên","Anh Hoa Lý","Lục Hoa Trang","Bạch Thạch Khu","Tùng Vân Thôn","Lục Diệp Uyển","Thủy Hương Phường"] |
| `VILLA_STYLES` | ["diatrunghai","nhavuon","nhatban","phap","toigian","hanok","nhietdoi","giangnam"] |
| `VILLA_W` | 19 |

**`PHU_PLAN`** (16)

| style | W | D |
|---|---|---|
| cungdinh | 144 | 112 |
| moorish | 116 | 104 |
| hue | 128 | 106 |
| tuscan | 112 | 102 |
| nhatban | 132 | 108 |
| kinh | 110 | 98 |
| palladian | 138 | 110 |
| chateau | 130 | 110 |
| giangnam | 136 | 108 |
| toigian | 104 | 96 |
| hanok | 124 | 104 |
| tudor | 118 | 102 |
| thai | 126 | 106 |
| nhietdoi | 114 | 100 |
| mughal | 140 | 110 |
| bali | 120 | 102 |

**`STYLES`** (28)

| khoá | name | fam | roof | roofCol | wall | trim | water | fence | trees | sig | wings | floors |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| cungdinh | Cung Đình Trung Hoa | asian | curved | #6f9a64 | #9a3324 | #d9a441 | pond | redwall | ["pine","ginkgo","peach","willow","plum","osmanthus"] | pagoda9 | true | 1 |
| moorish | Tây Ban Nha Cổ | western | flat | #b5562e | #f1e9da | #2f6b8a | canal | stucco | ["palm","cypress","olive","jacaranda","frangi"] | minaret |  | 2 |
| hue | Phủ Đệ Huế | asian | vn | #7a4a32 | #6b3e26 | #c9a24a | lotus | brick | ["palm","frangi","banyan","plum","bamboo"] | bell | true | 1 |
| tuscan | Biệt Thự Ý Cổ | western | hip | #b8613a | #e2c48e | #6b4a2a | parterre | stone | ["cypress","olive","magnolia","hedge","jacaranda"] | campanile |  | 2 |
| nhatban | Dinh Thự Nhật Bản | asian | irimoya | #3a3d42 | #ece6d6 | #3b2a1e | zen | bamboo | ["sakura","maple","pine","bamboo","wisteria"] | tenshu |  | 1 |
| kinh | Hiện Đại Kính | modern | flat | #e8e8e4 | #f2f2ef | #2a2d31 | pool | modern | ["birch","maple","olive","hedge","ginkgo"] | glass |  | 2 |
| palladian | Tân Cổ Điển Ý | western | hip | #5c6168 | #ece3cf | #ffffff | parterre | iron | ["cypress","magnolia","hedge","olive","birch"] | rotunda |  | 2 |
| chateau | Lâu Đài Pháp | western | mansard | #3e4a5a | #ddd6c6 | #f5f2ea | parterre | iron | ["hedge","cypress","maple","magnolia","wisteria"] | donjon |  | 3 |
| giangnam | Viên Lâm Giang Nam | asian | curved | #3e434a | #ece8de | #3b2a1e | pond | whitewall | ["willow","bamboo","plum","osmanthus","ginkgo"] | pagoda7 | true | 2 |
| toigian | Tối Giản Hiện Đại | modern | flat | #ffffff | #fbfbf8 | #8a8f96 | pool | modern | ["olive","birch","hedge","jacaranda","maple"] | cube |  | 2 |
| hanok | Nhà Cổ Hàn Quốc | asian | curved | #4a4e55 | #efe9da | #6b4a2a | pond | stonewall | ["pine","maple","sakura","ginkgo","camellia"] | bellhanok | true | 1 |
| tudor | Trang Viên Anh Cổ | western | gable | #4a3a34 | #efe6d2 | #3a2a20 | lawn | hedge | ["maple","birch","hedge","pine","magnolia"] | clock |  | 2 |
| thai | Cung Điện Thái Lan | asian | thai | #a8322a | #f3eee2 | #e0b040 | lotus | whitewall | ["palm","frangi","banyan","jacaranda","camellia"] | stupa |  | 1 |
| nhietdoi | Nhiệt Đới Hiện Đại | modern | flat | #6a5a46 | #e6dccb | #7a5a3a | pool | modern | ["palm","frangi","banyan","jacaranda","bamboo"] | wood |  | 2 |
| mughal | Cung Điện Ấn – Ba Tư | mughal | onion | #f4f1ea | #f4f1ea | #b0503a | canal | redstone | ["cypress","palm","jacaranda","camellia","osmanthus"] | minaret2 |  | 2 |
| bali | Biệt Viện Đảo Nam | asian | thatch | #8a6a3a | #d8c8a8 | #5a4630 | pool | stone | ["palm","frangi","banyan","camellia","bamboo"] | meru |  | 1 |
| diatrunghai | Địa Trung Hải | western | hip | #c0653b | #f6f1e6 | #2f6b8a | pool | stucco | ["olive","cypress","palm"] |  |  | 2 |
| nhavuon | Nhà Vườn Huế | asian | vn | #7a4a32 | #7a4a2e | #c9a24a | lotus | brick | ["palm","frangi","peach"] |  |  | 1 |
| phap | Biệt Thự Pháp | western | mansard | #4a5566 | #f0e3c4 | #ffffff | parterre | iron | ["hedge","maple","cypress"] |  |  | 2 |
| thien_quan | Thiên Cung · Quân Thiên | asian | curved | #e2b444 | #f3eee2 | #b8322a | lotus | whitewall | ["pine","peach","plum","osmanthus","ginkgo","sakura"] | pagoda9 | true | 2 |
| thien_thuong | Thiên Cung · Thương Thiên | asian | curved | #3f8a64 | #f3eee2 | #b8322a | lotus | whitewall | ["pine","peach","plum","osmanthus","ginkgo","sakura"] | pagoda9 | true | 2 |
| thien_bien | Thiên Cung · Biến Thiên | asian | curved | #6a9a7a | #f3eee2 | #b8322a | lotus | whitewall | ["pine","peach","plum","osmanthus","ginkgo","sakura"] | pagoda9 | true | 2 |
| thien_huyen | Thiên Cung · Huyền Thiên | asian | curved | #2e3a58 | #f3eee2 | #b8322a | lotus | whitewall | ["pine","peach","plum","osmanthus","ginkgo","sakura"] | pagoda9 | true | 2 |
| thien_u | Thiên Cung · U Thiên | asian | curved | #4a3f6a | #f3eee2 | #b8322a | lotus | whitewall | ["pine","peach","plum","osmanthus","ginkgo","sakura"] | pagoda9 | true | 2 |
| thien_hao | Thiên Cung · Hạo Thiên | asian | curved | #d8d6cc | #f3eee2 | #b8322a | lotus | whitewall | ["pine","peach","plum","osmanthus","ginkgo","sakura"] | pagoda9 | true | 2 |
| thien_chu | Thiên Cung · Chu Thiên | asian | curved | #c23a2a | #f3eee2 | #b8322a | lotus | whitewall | ["pine","peach","plum","osmanthus","ginkgo","sakura"] | pagoda9 | true | 2 |
| thien_viem | Thiên Cung · Viêm Thiên | asian | curved | #d0522a | #f3eee2 | #b8322a | lotus | whitewall | ["pine","peach","plum","osmanthus","ginkgo","sakura"] | pagoda9 | true | 2 |
| thien_duong | Thiên Cung · Dương Thiên | asian | curved | #e08a3a | #f3eee2 | #b8322a | lotus | whitewall | ["pine","peach","plum","osmanthus","ginkgo","sakura"] | pagoda9 | true | 2 |

**`TIEN_PLAN`** (9)

| id | name | dir | g | roofCol | W | D | style |
|---|---|---|---|---|---|---|---|
| quan | Quân Thiên | [0,0] | kun | #e2b444 | 520 | 520 | thien_quan |
| thuong | Thương Thiên | [1,0] | zhen | #3f8a64 | 520 | 520 | thien_thuong |
| bien | Biến Thiên | [1,-1] | gen | #6a9a7a | 520 | 520 | thien_bien |
| huyen | Huyền Thiên | [0,-1] | kan | #2e3a58 | 520 | 520 | thien_huyen |
| u | U Thiên | [-1,-1] | qian | #4a3f6a | 520 | 520 | thien_u |
| hao | Hạo Thiên | [-1,0] | dui | #d8d6cc | 520 | 520 | thien_hao |
| chu | Chu Thiên | [-1,1] | kun | #c23a2a | 520 | 520 | thien_chu |
| viem | Viêm Thiên | [0,1] | li | #d0522a | 520 | 520 | thien_viem |
| duong | Dương Thiên | [1,1] | xun | #e08a3a | 520 | 520 | thien_duong |

### `items.js`

| hằng số | giá trị |
|---|---|
| `COUPLETS` | [["Phúc như Đông Hải","Thọ tỷ Nam Sơn"],["Thiên tăng tuế nguyệt","Nhân tăng thọ"],["Gia hòa vạn sự hưng","Nhân an bách phúc lai"],["Sơn thanh thủy tú","Nhân kiệt địa linh"],["Tích thiện chi gia","Tất … |

**`ITEMS`** (78)

| id | name | cat | wx | price | foot | kind | place | h | model | icon | desc | use |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ghe_tanh | Ghế Thái Sư | moc | 木 | {"xu":24000} | [0.8,0.8] | decor | floor | 1.15 | pr_chair | 🪑 | Ghế gỗ trắc tựa cao, chỗ ngồi của chủ nhà. |  |
| ghe_son | Ghế Sơn Son | moc | 火 | {"xu":33000} | [0.8,0.8] | decor | floor | 1.05 | pr_chair_red | 🪑 | Ghế bành sơn son thếp vàng. |  |
| ban_tron | Bàn Tròn Chạm Hoa | moc | 木 | {"xu":54000} | [1.8,1.8] | decor | floor | 0.85 | pr_table_round | 🪵 | Bàn tròn ăn cơm cả nhà, chạm hoa mẫu đơn. |  |
| ban_tra | Bàn Trà Thấp | moc | 木 | {"xu":42000} | [1.2,1.2] | decor | floor | 0.5 | pr_table_long | 🍵 | Pha trà ngay tại nhà (cần lá trà). | teatable |
| an_thu | Án Thư | moc | 木 | {"xu":51000} | [2.2,0.8] | decor | floor | 0.9 | scholar_desk | 🖋️ | Bàn viết của người đọc sách. Đặt lưng tựa tường, nhìn ra cửa thì tốt. | desk |
| ban_tho | Bàn Thờ Gia Tiên | moc | 火 | {"xu":96000} | [2,0.7] | decor | floor | 1.1 | pr_table_ming | ⛩️ | Thắp hương mỗi ngày (cần hương). Nên tựa vách sau. | altar |
| giuong | Giường Lục Trụ | moc | 木 | {"xu":132000} | [2.2,2.2] | decor | floor | 2.4 | pr_bed | 🛏️ | Nghỉ ở đây thì lần sau vào quán sẽ thức dậy tại nhà. | bed |
| tu_cham | Tủ Chạm Sơn Mài | moc | 金 | {"xu":78000} | [1.2,0.65] | decor | floor | 1.9 | pr_cabinet | 🗄️ | Tủ sơn mài khảm hoa. |  |
| tu_hoa | Tủ Hoa Điểu | moc | 木 | {"xu":90000} | [1.2,0.9] | decor | floor | 1.9 | pr_cabinet2 | 🗄️ | Tủ vẽ hoa điểu, hợp phòng khách. |  |
| ke_sach | Kệ Sách | moc | 木 | {"xu":72000} | [1.4,0.6] | decor | floor | 2.6 | lib_bookshelf | 📚 | Mỗi ngày đọc một đoạn cổ văn. | books |
| binh_phong | Bình Phong Cổ | moc | 木 | {"xu":66000} | [2.4,0.35] | decor | floor | 1.9 | pr_screen_antique | 🪟 | Che chắn khí xung từ cửa thẳng vào nhà. |  |
| binh_phong_hoa | Bình Phong Xuân Hoa | moc | 木 | {"ngoc":30} | [2.4,0.75] | decor | floor | 1.9 | pr_screen_blossom | 🌸 | Bình phong vẽ hoa xuân — hàng quý. |  |
| binh_minh | Bình Hoa Lam Minh | gom | 土 | {"xu":27000} | [0.6,0.6] | decor | floor | 1.2 | pr_vase_ming | 🏺 | Bình men lam vẽ rồng mây. |  |
| chum_su | Chum Sứ Nhân Vật | gom | 土 | {"xu":36000} | [0.7,0.7] | decor | floor | 1 | pr_jar_porcelain | ⚱️ | Chum sứ vẽ tích cổ. |  |
| binh_ngoc | Bình Men Ngọc | gom | 水 | {"xu":30000} | [0.5,0.5] | decor | floor | 0.9 | pr_vase_celadon | 🏺 | Men ngọc xanh như nước hồ thu. |  |
| am_chen | Bộ Ấm Chén Khay Tròn | gom | 土 | {"xu":21000} | [0.7,0.7] | decor | floor | 0.35 | pr_teaset | 🫖 | Đặt cạnh bàn trà cho đủ lễ. |  |
| chum_nuoc | Chum Nước Sân Nhà | gom | 水 | {"xu":24000} | [0.9,0.9] | decor | floor | 0.9 |  | 🪣 | Chum đựng nước mưa — tụ thủy. |  |
| den_long_do | Đèn Lồng Đỏ | den | 火 | {"xu":15000} | [0.6,0.6] | decor | floor | 1.8 |  | 🏮 | Đèn đứng thắp sáng một góc nhà. | light |
| den_long_vang | Đèn Lồng Vàng | den | 火 | {"xu":18000} | [0.6,0.6] | decor | floor | 1.8 |  | 🪔 | Ánh vàng ấm, hợp phương Nam. | light |
| den_da | Đèn Đá | den | 土 | {"xu":39000} | [0.7,0.6] | decor | floor | 1.4 | pr_stonelantern | 🪨 | Thạch đăng — đèn đá sân vườn. | light |
| den_cung | Cung Đăng Lục Giác | den | 火 | {"ngoc":25} | [0.6,0.6] | decor | floor | 2.1 |  | ✨ | Đèn cung đình sáu cạnh — hàng quý. | light |
| tranh_son_thuy | Tranh Sơn Thủy | thuhoa | 水 | {"xu":36000} | [1.6,0.1] | decor | wall | 1.1 |  | 🏞️ | Núi xa nước gần — treo vách sau tốt cho tựa sơn. |  |
| tranh_mai | Tranh Mai Lan | thuhoa | 木 | {"xu":33000} | [1,0.1] | decor | wall | 1.6 |  | 🖼️ | Tranh thủy mặc cành mai. |  |
| hoanh_phi | Hoành Phi «Phúc Mãn Đường» | thuhoa | 金 | {"xu":48000} | [2,0.1] | decor | wall | 0.5 |  | 🪧 | Biển gỗ chữ vàng — treo trên bàn thờ. |  |
| cau_doi | Câu Đối Gỗ | thuhoa | 木 | {"xu":42000} | [1.6,0.1] | decor | wall | 2 |  | 🧧 | Cặp câu đối khắc gỗ (chọn câu khi treo). |  |
| chu_phuc | Chữ «Phúc» Thư Pháp | thuhoa | 火 | {"xu":21000} | [0.8,0.1] | decor | wall | 0.8 |  | 🖋️ | Một chữ Phúc viết tay. |  |
| bonsai | Chậu Tùng Cảnh | hoavien | 木 | {"xu":30000} | [0.8,0.8] | decor | floor | 1 | lib_bonsai | 🌲 | Tưới mỗi ngày, cây lớn dần. | plant |
| chau_truc | Chậu Trúc Phú Quý | hoavien | 木 | {"xu":21000} | [0.6,0.6] | decor | floor | 1.6 |  | 🎋 | Trúc xanh — hợp phương Đông. | plant |
| chau_lan | Chậu Lan | hoavien | 木 | {"xu":18000} | [0.5,0.5] | decor | floor | 0.7 |  | 🌺 | Lan thanh nhã. | plant |
| be_ca | Bể Cá Cảnh | hoavien | 水 | {"xu":84000} | [1,1] | decor | floor | 0.9 | pr_fishbowl | 🐠 | Cho cá ăn mỗi ngày. Đặt phương Bắc / Đông / Đông Nam thì vượng. | fish |
| ty_huu | Tỳ Hưu Ngọc | phongthuy | 金 | {"xu":72000} | [0.5,0.85] | decor | floor | 0.8 | pr_pixiu | 🦁 | Giữ của — quay đầu ra cửa. |  |
| thiem_thu | Thiềm Thừ Ngậm Tiền | phongthuy | 金 | {"xu":60000} | [0.6,0.75] | decor | floor | 0.5 | pr_toad | 🐸 | Cóc ba chân chiêu tài. |  |
| la_ban | Giá La Bàn | phongthuy | 土 | {"xu":90000} | [1,1] | decor | floor | 1.2 | luopan_stand | 🧭 | Xem phong thủy căn nhà bất cứ lúc nào. | compass |
| chuong_gio | Chuông Gió Đồng | phongthuy | 金 | {"xu":27000} | [0.4,0.4] | decor | floor | 1.9 |  | 🎐 | Hóa giải khí xấu, nghe vui tai. |  |
| cau_thach_anh | Cầu Thạch Anh | phongthuy | 土 | {"xu":45000} | [0.5,0.5] | decor | floor | 0.7 |  | 🔮 | Tụ khí — đặt giữa nhà. |  |
| ky_lan | Sư Tử Đá Trấn Trạch | phongthuy | 土 | {"ngoc":40} | [1,1] | decor | floor | 1 | bq_lion | 🗿 | Trấn trạch — hàng quý. |  |
| tuong_lao_quan | Tượng Thái Thượng Lão Quân | huong | 土 | {"ngoc":60} | [1,0.8] | decor | floor | 1.6 | deity_daode | 🗽 | Đặt cạnh bàn thờ — hàng quý. |  |
| lu_dong | Lư Đồng Ba Chân | huong | 金 | {"xu":42000} | [0.8,0.8] | decor | floor | 0.9 | cauldron | 🪔 | Lư hương đồng đặt trước bàn thờ. |  |
| huong_thuong | Hương Thường (bó) | huong |  | {"xu":1200} |  | use |  |  |  | 🕯️ | Thắp ở bàn thờ trong nhà: +5 Phúc Khí/ngày. | incense |
| huong_tram | Trầm Hương | huong |  | {"xu":4000} |  | use |  |  |  | 🪵 | Thắp ở bàn thờ: +8 Phúc Khí/ngày. | incense |
| huong_kynam | Kỳ Nam Hương | huong |  | {"ngoc":3} |  | use |  |  |  | ✨ | Thắp ở bàn thờ: +12 Phúc Khí/ngày. | incense |
| tra_longtinh | Trà Long Tỉnh | tra |  | {"xu":2400} |  | use |  |  |  | 🍃 | Pha ở bàn trà trong nhà hoặc Trà Thất: nước xanh cốm. | tea |
| tra_thietquanam | Trà Thiết Quan Âm | tra |  | {"xu":3200} |  | use |  |  |  | 🍵 | Nước vàng óng, hương lan. | tea |
| tra_phonhi | Trà Phổ Nhĩ | tra |  | {"xu":4000} |  | use |  |  |  | 🫖 | Nước nâu đỏ, đậm đà. | tea |
| tra_bach | Bạch Trà | tra |  | {"xu":4800} |  | use |  |  |  | 🌸 | Nước vàng nhạt, thanh tao. | tea |
| tochanh | Tốc Hành Tán | duoc |  | {"xu":6000} |  | use |  |  |  | 💨 | Đi nhanh gấp 1,6 lần trong 10 phút. | buff_speed |
| thanhtam | Thanh Tâm Đan | duoc |  | {"xu":10000} |  | use |  |  |  | 💊 | Phúc Khí từ giải án hôm nay +25% (mỗi ngày dùng một viên). | buff_case |
| thucan_ca | Thức Ăn Cá | duoc |  | {"xu":800} |  | use |  |  |  | 🐟 | Cho cá trong bể ăn. | fishfood |
| kiem_treo | Kiếm Treo Tường | loren | 金 | {"xu":54000} | [1.4,0.1] | decor | wall | 0.4 |  | ⚔️ | Thanh kiếm thép rèn, treo trấn trạch. |  |
| gia_binh_khi | Giá Binh Khí | loren | 金 | {"xu":66000} | [1.8,0.6] | decor | floor | 1.8 | bq_weapon_rack | 🛡️ | Giá bày đao kiếm thương. |  |
| loren_dao_bep | Bộ Đao Cụ Rèn Tay | loren | 金 | {"xu":33000} | [0.9,0.45] | decor | floor | 0.85 |  | 🔪 | Thép tôi rèn thủ công, sắc bền dài lâu. |  |
| loren_chuong_dong | Chuông Đồng Thủ Công | loren | 金 | {"xu":39000} | [0.68,0.38] | decor | floor | 0.84 |  | 🔔 | Đồng đỏ đúc khuôn đất, tiếng ngân ấm vang. |  |
| moc_khay_go | Khay Gỗ Khảm Trắc | moc | 木 | {"xu":27000} | [0.74,0.46] | decor | floor | 0.5 |  | 🪵 | Khay gỗ quý đánh sáp ong kèm tiểu bình phong chạm hoa. |  |
| gom_chen_men | Bộ Chén Gốm Thủ Công | gom | 土 | {"xu":25200} | [0.76,0.48] | decor | floor | 0.58 |  | 🍵 | Men nung củi thông bóng mịn, bình ngọc và chén sứ thanh tao. |  |
| den_treo_lua | Đèn Lụa Lục Giác | den | 火 | {"xu":28800} | [0.58,0.58] | decor | floor | 0.92 |  | 🏮 | Lồng đèn khung gỗ bọc lụa thủ công, ánh vàng ấm. | light |
| thuhoa_but_nghien | Ống Cuộn & Bút Nghiên | thuhoa | 木 | {"xu":31200} | [0.52,0.52] | decor | floor | 0.92 |  | 🖌️ | Ống sứ đựng tranh cuộn và bộ văn phòng tứ bảo. | books |
| hoa_chau_mai | Kệ Hoa Cảnh Bốn Mùa | hoavien | 木 | {"xu":37200} | [1.15,0.58] | decor | floor | 1.35 |  | 🌸 | Tùng cảnh, địa lan và mai đỏ ghép tầng tinh tế. | plant |
| pt_ngoc_boi | Khay Ngọc Bội Trấn Trạch | phongthuy | 金 | {"xu":43200} | [0.68,0.45] | decor | floor | 0.36 |  | 🔮 | Ngọc bích, cầu thạch anh và phù đồng bày trên khay sơn son. |  |
| tra_hop_su | Bộ Hũ Sứ Đựng Danh Trà | tra | 木 | {"xu":27600} | [0.75,0.49] | decor | floor | 0.42 |  | 🫖 | Hộp gấm đỏ đựng ba hũ sứ men ngọc và bánh trà Phổ Nhĩ. |  |
| duoc_bo_khi | Bổ Khí Thảo Dược Hoàn | duoc |  | {"xu":4800} |  | use |  |  |  | 🌿 | Bồi bổ nguyên khí — hồi phục 18 Tỉnh táo và 10 No bụng ngay. | buff_energy |
| duoc_ho_lo | Hồ Lô Đồng & Lọ Dược Cổ | duoc | 木 | {"xu":28800} | [0.7,0.42] | decor | floor | 0.58 |  | 🧪 | Hồ lô đồng nguyên khối kèm ba lọ sứ đựng bảo đan. |  |
| ruou_nu_nhi | Vò Rượu Cổ Hạ Thổ | tuu |  | {"xu":5600} |  | use |  |  |  | 🍶 | Rượu ủ lâu năm hương nồng ấm — hồi 16 No và 14 Tỉnh táo. | buff_energy |
| ruou_vo_su | Bộ Ba Vò Rượu Hạ Thổ | tuu | 水 | {"xu":46800} | [0.82,0.54] | decor | floor | 0.62 |  | 🏺 | Ba vò rượu sành niêm giấy đỏ kèm chén gốm bày phòng tiệc. |  |
| banh_que_hoa | Hộp Bánh Quế Hoa Trà Lâu | tralau |  | {"xu":3200} |  | use |  |  |  | 🥮 | Điểm tâm tinh xảo dùng kèm trà — hồi 20 No và 12 Tỉnh táo. | buff_energy |
| tra_lau_hop | Hộp Danh Trà Bản Lâu | tralau |  | {"xu":4000} |  | use |  |  |  | 🍵 | Trà sao thủ công của trà sư bản lâu, pha tại bàn trà nhà. | tea |
| tralau_binh_tra | Bộ Trà Cụ Phòng Khách | tralau | 木 | {"xu":33600} | [0.76,0.48] | decor | floor | 0.58 |  | 🫖 | Bộ ấm chén men ngọc và bình sứ bày sẵn, pha trà ngay tại nhà. | teatable |
| tram_luong_kho | Lương Khô Kỵ Sĩ Quan Đạo | dichtram |  | {"xu":4000} |  | use |  |  |  | 🎒 | Khẩu phần hành quân gọn nhẹ — đi nhanh gấp 1,6 lần trong 8 phút. | buff_speed |
| tram_den_bao | Bộ Đèn Bão & Hành Trang | dichtram | 火 | {"xu":31200} | [0.8,0.48] | decor | floor | 0.52 |  | 🪔 | Đèn gió đồng thau, bình nước da và cuộn lộ đồ treo sảnh nhà. | light |
| tram_ban_do | Ống Bản Đồ Bát Quái Thành | dichtram | 土 | {"xu":38400} | [0.52,0.52] | decor | floor | 0.92 |  | 🗺️ | Cuộn lộ đồ tám cung vẽ tay trên giấy dó bền màu. | books |
| namon_hop_an | Hộp Ấn Triện Chu Sa | namon | 土 | {"xu":40800} | [0.62,0.44] | decor | floor | 0.36 |  | 🔏 | Ấn triện ngọc bích, hộp mực son và cuộn khế ước đặt án thư. |  |
| namon_so_gia | Tập Kinh Địa Lý Kinh Thành | namon | 木 | {"xu":34800} | [0.52,0.52] | decor | floor | 0.92 |  | 📜 | Sổ sách ghi chép địa mạch tám phường, đọc mỗi ngày tăng trí. | books |
| namon_khanh_da | Bảo Bình Trấn Trạch Nha Môn | namon | 土 | {"xu":49200} | [0.83,0.77] | decor | floor | 1.3 |  | 🏛️ | Báu vật trấn trạch của Nha Môn giúp căn nhà thêm vững chãi. |  |
| tien_ban_tinh | Bàn Tính & Cân Đồng Tiền Trang | tientrang | 金 | {"xu":39600} | [0.74,0.44] | decor | floor | 0.44 |  | 🧮 | Bàn tính gỗ trắc kèm cân tiểu ly đồng, biểu trưng chiêu tài tụ lộc. |  |
| tien_ruong_dong | Rương Sắt Bọc Gỗ Giữ Của | tientrang | 金 | {"xu":57600} | [1.35,0.65] | decor | floor | 1.05 |  | 🧰 | Rương kho báu đai sắt khóa đồng đặt thư phòng. |  |
| tien_thoi_bac | Khay Nguyên Bảo Cát Tường | tientrang | 金 | {"xu":44400} | [0.74,0.44] | decor | floor | 0.44 |  | 🪙 | Khay nguyên bảo sáng bóng tượng trưng phú quý đủ đầy. |  |
| may_tam_lua | Bộ Cuộn Lụa Gấm Thêu Hoa | may | 木 | {"xu":32400} | [0.76,0.52] | decor | floor | 0.36 |  | 👘 | Gấm lụa nhuộm thảo mộc tự nhiên, xếp trưng phòng khách. |  |
| may_goi_gam | Bộ Gối Gấm & Khăn Án Thêu Tay | may | 火 | {"xu":28800} | [0.74,0.5] | decor | floor | 0.44 |  | 🛋️ | Gối tựa và chồng lụa gấm thêu chỉ tơ vàng thủ công. |  |
| may_tranh_theu | Tranh Lụa Thêu Tứ Quý | may | 木 | {"xu":51600} | [0.74,0.46] | decor | floor | 0.5 |  | 🧵 | Bình phong thêu lụa ba cánh tinh xảo từ xưởng may kinh thành. |  |

**`WX_NAME`** (5)

| khoá | giá trị |
|---|---|
| 木 | Mộc |
| 火 | Hỏa |
| 土 | Thổ |
| 金 | Kim |
| 水 | Thủy |

### `rooms.js`

| hằng số | giá trị |
|---|---|
| `TEMPLE_NB` | ["Càn Nguyên Kiếm Các","Trấn Sơn Bảo Tháp","Bát Môn Trận Đường","Lôi Âm Điện"] |

**`SHOP_TYPES`** (16)

| khoá | name | facade | owner | look | wall | floor | sells | svc |
|---|---|---|---|---|---|---|---|---|
| moc | Mộc Nghệ Phường | bq_carpentry | Thợ Mộc | npc_villager | #c9b48e | wood | ["moc"] |  |
| gom | Lò Gốm | bq_pottery | Thợ Gốm | npc_villager | #d8c9ae | stone | ["gom"] |  |
| den | Đèn Lồng Phường | bq_lantern_shop | Bà Đèn | hero_f | #b8452c | wood | ["den"] |  |
| thuhoa | Thư Họa Các | bq_bookstore | Họa Sư | master | #e3dccb | wood | ["thuhoa"] |  |
| hoavien | Hoa Viên | bq_moongate | Người Làm Vườn | npc_villager | #cfd8bf | stone | ["hoavien"] |  |
| phongthuy | Phong Thủy Đường | bq_drum_tower | Thầy Địa Lý | master | #4a3a2a | stone | ["phongthuy"] | ["khaosat","thaymenh"] |
| huong | Hương Phường | bq_incense | Chủ Hương | npc_merchant | #8a2a1c | wood | ["huong"] |  |
| tratrang | Trà Trang | bq_teashop | Chủ Trà Trang | hero_f | #d6ccb2 | wood | ["tra"] |  |
| duoc | Dược Phòng | bq_apothecary | Lang Trung | master | #c9b993 | wood | ["duoc"] | ["thuoc","yquan"] |
| loren | Lò Rèn | bq_forge | Thợ Rèn | hero_m | #5a4a3e | stone | ["loren"] |  |
| tuu | Tửu Lâu | bq_tavern | Chưởng Quầy | npc_merchant | #c9b993 | wood | ["tuu"] | ["tindon","bep","beptruong"] |
| tralau | Trà Lâu | bq_teahouse | Trà Sư | master | #d6ccb2 | wood | ["tralau"] | ["thuyetthu","uongtra"] |
| dichtram | Dịch Trạm | bq_inn | Trạm Trưởng | hero_m | #c9b48e | stone | ["dichtram"] | ["thuengua","tientrang","cho"] |
| namon | Nha Môn Địa Ốc | bq_yamen | Quan Địa Ốc | master | #8a2a1c | stone | ["namon"] | ["diaoc","tientrang","ruong","matbang","hotich"] |
| tientrang | Tiền Trang | bq_yamen | Chưởng Quỹ | master | #8a6a3a | stone | ["tientrang"] | ["tientrang","cho"] |
| may | Tiệm May Tàng Y | bq_shop_lantern | Thợ May | hero_f | #e3dccb | wood | ["may"] | ["may"] |

### `shop-data.js`

**`SVC`** (17)

| khoá | name | verb |
|---|---|---|
| khaosat | Bàn thầy địa lý | Mời thầy xem nhà |
| tindon | Bàn gọi rượu | Gọi rượu nghe chuyện (20 đồng) |
| tientrang | Quầy Tiền Trang | Gửi · rút tiền Tiền Trang |
| thuoc | Quầy thang thuốc | Bốc thang thuốc chữa bệnh nhẹ |
| yquan | Y Quán | Vào Y Quán — thầy thuốc bắt mạch |
| thuyetthu | Đài thuyết thư | Nghe thuyết thư |
| uongtra | Bàn trà | Ngồi uống trà |
| thuengua | Quầy thuê ngựa | Thuê ngựa đi nhanh |
| diaoc | Sổ địa ốc | Xem nhà rao bán |
| may | Quầy may | Xem trang phục, phụ kiện |
| cho | Chợ ký gửi · Thương hội | Ký gửi, mua bán, lò mổ, xay xát |
| ruong | Ruộng & chuồng | Thuê thửa ruộng, chuồng nuôi |
| matbang | Mặt bằng thương mại | Thuê quầy, quán, tửu lâu |
| hotich | Hộ tịch | Cầu hôn, hôn thư, ly hôn |
| bep | Bếp thuê | Vào bếp nấu món |
| beptruong | Bếp trưởng | Thưa chuyện bếp trưởng, xin làm đồ đệ |
| thaymenh | Thầy mệnh lý | Mời thầy xem quẻ · hành nghề |

**`USE_VERB`** (9)

| khoá | giá trị |
|---|---|
| teatable | Pha trà |
| desk | Ngồi án thư viết chữ |
| altar | Thắp hương bàn thờ |
| bed | Nghỉ tại đây |
| books | Đọc sách |
| light | Thắp / tắt đèn |
| plant | Tưới cây |
| fish | Cho cá ăn |
| compass | Xem phong thủy căn nhà |

### `vehicles.js`

| hằng số | giá trị |
|---|---|
| `FLY_WAKE_PER_MIN` | 6 |
| `PANTRY_MAX` | 12 |
| `PANTRY_MS` | 259200000 |
| `SEIZE_DAYS` | 3 |

**`HOUSE_UPKEEP`** (5)

| khoá | giá trị |
|---|---|
| tieuxa | 8 |
| nhapho | 20 |
| tuhop | 45 |
| bietthu | 200 |
| bietphu | 600 |

**`VEHICLES`** (5)

| khoá | name | icon | tier | price | upkeep | speed | drain | carry | ground | desc | hop | cool |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lua | Lừa | 🫏 | 1 | 300000 | 5 | 1.15 | 0.8 | 1 | true | Đi đỡ mệt (hao No / Tỉnh −20%), chở được một thùng hàng. |  |  |
| ngua | Ngựa | 🐎 | 2 | 1500000 | 20 | 1.6 | 0.9 | 2 | true | Phi nhanh ×1,6 trên đường cái; mở việc giao hàng liên cung. |  |  |
| xengua | Xe ngựa | 🐴 | 3 | 6000000 | 50 | 1.4 | 0.85 | 6 | true | Chở 6 thùng — buôn bán, vận tải đường dài, áp tiêu. |  |  |
| linhhac | Linh hạc | 🕊️ | 4 | 40000000 | 150 |  |  |  |  | Bay thấp 60 giây, nghỉ 3 phút — bay được cả khi chưa đủ cấp ngự kiếm. | 60 | 180 |
| phikiem | Phi kiếm thượng phẩm | 🗡️ | 5 | 200000000 | 2000 |  |  |  |  | Ngự kiếm nhanh ×1,5, không hao Tỉnh — biểu tượng địa vị. |  |  |

### `roomgrid.js`

| hằng số | giá trị |
|---|---|
| `COLS` | 76 |
| `SLOT_EST` | 9000 |
| `SLOT_TEMPLE` | 9100 |
| `STEP` | 30 |
| `X0` | 4346 |
| `Z0` | -230 |

**`SHOP_SIZE`** (8)

| khoá | giá trị |
|---|---|
| moc | [20,16,6] |
| gom | [16,13,6] |
| hoavien | [16,14,6] |
| tuu | [20,16,7] |
| tralau | [18,15,6] |
| namon | [20,16,8] |
| dichtram | [16,12,6] |
| phongthuy | [16,14,7] |

## 16 · Di chuyển

### `motion.js`

| hằng số | giá trị |
|---|---|
| `CLIMB_V` | 3.2 |
| `FLOAT` | 1 |
| `G` | 20 |
| `GLIDE_FALL` | 2.2 |
| `GLIDE_SPEED` | 2.1 |
| `JUMP2_V` | 8.4 |
| `JUMP_V` | 7.2 |
| `SHORE_HAUL` | 2.4 |
| `SHORE_STEP` | 1.4 |
| `SPRINT` | 1.9 |
| `STAMINA_MAX` | 100 |
| `STEP_UP` | 0.65 |
| `SWIM` | 0.25 |
| `SWIM_SPRINT_V` | 2.4 |
| `SWIM_V` | 1.4 |
| `WADE` | {"min":0.5,"max":1.3,"speed":0.6} |

### `movement.js`

| hằng số | giá trị |
|---|---|
| `DROWN_HP` | 3 |
| `FX_CODE` | {"qi":1,"lotus":2} |

**`WATER_WALK`** (4)

| id | name | source | fx | stamina | speed |
|---|---|---|---|---|---|
| thuy_thuong_phieu | Thủy Thượng Phiêu | SKILL | qi | 2 | 1 |
| lang_ba | Lăng Ba Vi Bộ | SKILL | lotus | 2.5 | 1.1 |
| hai_ho_than | Hài Hộ Thân | VIP_ITEM | qi | 0 | 1 |
| dinh_thuy_chau | Định Thủy Châu | VIP_ITEM | lotus | 0 | 1 |

### `flight.js`

| hằng số | giá trị |
|---|---|
| `BLEND_S` | 0.25 |
| `BOOST` | 1.5 |
| `DIVE_V` | 6 |
| `FS_NAME` | ["","Cất cánh","Trôi","Hành trình","Tăng tốc","Hạ cánh"] |
| `LAND_S` | 0.6 |
| `SPEED_CAP` | 0.35 |
| `TAKEOFF_S` | 0.8 |

**`FS`** (6)

| khoá | giá trị |
|---|---|
| OFF | 0 |
| TAKEOFF | 1 |
| HOVER | 2 |
| CRUISE | 3 |
| BOOST | 4 |
| LAND | 5 |

### `flight-poses.js`

**`POSES`** (6)

| 1 | 2 | 3 | 4 | 5 | khoá |
|---|---|---|---|---|---|
| {"base":"idle","lean":0.05,"bones":[["RightArm","RightForeArm",[0.3,-0.7,-0.4]],["LeftArm"… | {"base":"idle","lean":0,"bones":[["RightArm","RightForeArm",[0.25,-0.75,-0.55]],["RightFor… | {"base":"idle","lean":0.12,"bones":[["RightArm","RightForeArm",[0.3,-0.8,-0.45]],["LeftArm… | {"base":"idle","lean":0.3,"bones":[["RightArm","RightForeArm",[0.2,-0.2,0.95]],["RightFore… | {"base":"idle","lean":-0.05,"bones":[["RightArm","RightForeArm",[0.45,-0.6,0.1]],["LeftArm… | kiem |
| {"base":"idle","seat":"calm","lean":0,"bones":[]} | {"base":"idle","seat":"calm","lean":0,"bones":[["RightForeArm","RightHand",[-0.5,0.1,0.85]… | {"base":"idle","seat":"calm","lean":0.05,"bones":[["RightForeArm","RightHand",[-0.45,0.3,0… | {"base":"idle","seat":"calm","lean":0.12,"bones":[["RightArm","RightForeArm",[0.2,-0.5,0.8… | {"base":"idle","seat":"calm","lean":-0.04,"bones":[["LeftForeArm","LeftHand",[-0.35,-0.3,0… | dai_sen |
| {"base":"sit","seat":"tea","lean":-0.1,"bones":[["LeftArm","LeftForeArm",[0.6,-0.5,0.2]]]} | {"base":"sit","seat":"tea","lean":-0.15,"bones":[["LeftArm","LeftForeArm",[0.7,-0.6,-0.1]]… | {"base":"sit","seat":"tea","lean":-0.05,"bones":[["LeftArm","LeftForeArm",[0.5,-0.4,0.5]]]… | {"base":"sit","seat":"tea","lean":0.2,"bones":[["LeftArm","LeftForeArm",[0.3,0.1,0.9]]]} | {"base":"sit","seat":"tea","lean":-0.2,"bones":[["LeftArm","LeftForeArm",[0.8,-0.3,0.2]]]} | ho_lo_bay |
| {"base":"idle","lean":0.02,"bones":[["LeftArm","LeftForeArm",[0.8,-0.5,0.1]],["LeftForeArm… | {"base":"idle","lean":0,"contact":"Right","bones":[["LeftArm","LeftForeArm",[0.85,-0.45,0]… | {"base":"idle","lean":0.1,"contact":"Right","bones":[["LeftArm","LeftForeArm",[0.85,-0.45,… | {"base":"idle","lean":0.28,"bones":[["LeftArm","LeftForeArm",[0.6,-0.6,-0.45]],["RightArm"… | {"base":"idle","lean":-0.06,"bones":[["LeftArm","LeftForeArm",[0.7,-0.7,0.1]],["RightArm",… | may |
| {"base":"sit","lean":0.1,"bones":[["RightArm","RightForeArm",[0.25,-0.45,0.85]],["LeftArm"… | {"base":"sit","lean":0,"bones":[["RightArm","RightForeArm",[0.3,-0.7,0.6]],["RightForeArm"… | {"base":"sit","lean":0.05,"bones":[["RightArm","RightForeArm",[0.25,-0.55,0.8]],["LeftArm"… | {"base":"sit","lean":0.55,"bones":[["RightArm","RightForeArm",[0.1,-0.3,0.95]],["RightFore… | {"base":"sit","lean":-0.1,"bones":[["RightArm","RightForeArm",[0.35,-0.6,0.7]],["LeftArm",… | hac |
| {"base":"idle","lean":0.08,"bones":[["RightArm","RightForeArm",[0.75,-0.55,-0.3]],["LeftAr… | {"base":"idle","lean":0,"bones":[["RightArm","RightForeArm",[0.6,-0.75,0.2]],["LeftArm","L… | {"base":"idle","lean":0.35,"bones":[["RightArm","RightForeArm",[0.55,-0.6,-0.55]],["LeftAr… | {"base":"idle","lean":0.7,"bones":[["RightArm","RightForeArm",[0.2,-0.3,-0.93]],["LeftArm"… | {"base":"idle","lean":-0.1,"bones":[["RightArm","RightForeArm",[0.9,-0.4,0.1]],["LeftArm",… | duc |

### `boats.js`

| hằng số | giá trị |
|---|---|
| `RENT_MS` | 1800000 |

**`BOAT_TYPES`** (3)

| khoá | idx | name | len | beam | height | draft | thrust | sprint | cf | turn | spin | sail |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| do | 0 | Đò chèo | 6 | 1.6 | 1.6 | 0.4 | 1.1 | 1.5 | 0.18 | 0.9 | 0.45 | false |
| hoa | 1 | Thuyền hoa | 14 | 3.6 | 4.2 | 0.9 | 0.7 | 1.35 | 0.08 | 0.42 | 0.12 | false |
| buom | 2 | Thuyền buồm | 22 | 5 | 12 | 1.8 | 0.18 | 1 | 0.035 | 0.26 | 0.04 | true |

### `water.js`

**`AMP`** (7)

| khoá | giá trị |
|---|---|
| canal | 0.08 |
| moat | 0.1 |
| link | 0.12 |
| stream | 0.04 |
| river | 0.32 |
| lake | 0.45 |
| pond | 0.014 |

**`WAVES`** (4)

| ang | len | a | k | w | ph |
|---|---|---|---|---|---|
| 0 | 11 | 0.42 | 0.5711986642890533 | 2.367162625734787 | 0 |
| 0.55 | 6.5 | 0.28 | 0.966643893412244 | 3.079411728621899 | 1.9 |
| -0.75 | 3.9 | 0.18 | 1.6110731556870734 | 3.9755034470228034 | 3.8 |
| 2.3 | 17 | 0.12 | 0.36959913571644626 | 1.9041448267866439 | 5.699999999999999 |

## 17 · Sản xuất, ẩm thực, kinh doanh

### `econ-data.js`

| hằng số | giá trị |
|---|---|
| `AFFINITY_NEED` | 60 |
| `CHEF_CAP` | 20 |
| `COLD` | 0.2 |
| `MILL` | {"in":{"lua":2},"out":{"gao":1},"fee":1} |
| `REGION_IDS` | ["noido","trung","song","thon","mo"] |
| `TRIALS_NEED` | 3 |

**`BUTCHER`** (3)

| khoá | thit_ga | xuong | long | thit_lon | mo | da | thit_bo |
|---|---|---|---|---|---|---|---|
| ga | 2 | 1 | 1 |  |  |  |  |
| lon |  | 3 |  | 8 | 3 | 1 |  |
| bo |  | 6 |  |  | 4 | 2 | 20 |

**`CHEFS`** (4)

| khoá | name | where | region | trials | bio |
|---|---|---|---|---|---|
| hoadau | Lão Hỏa Đầu | Hỏa Vân Tửu Lâu | noido | ["thit_kho","com_ga","bo_nuong_than"] | Bếp lửa ba mươi năm, ghét ai để than tắt giữa chừng. |
| thamba | Thẩm bà | bến Huyền Hà | song | ["ca_nuong_que","ca_chien","lau_ca"] | Bà bán cá đầu bến, nếm một đũa biết cá câu từ giờ nào. |
| tinhtrai | Sư thầy Tịnh Trai | Manh Phái Cốc | thon | ["chao_rau","rau_xao","canh_sen"] | Nấu chay cho cả cốc, dạy rằng vị thanh mới là vị khó. |
| daiho | Đại Hồ | bếp mỏ Khoáng Sơn | mo | ["com_tho_mo","thit_xong","ca_kho_to"] | Bếp mỏ to tiếng, chỉ quý người nấu được cho trăm thợ ăn no. |

**`CROPS`** (7)

| khoá | n | seed | h | out | kind | feed |
|---|---|---|---|---|---|---|
| rau | Rau | g_rau | 8 | {"rau":8} | ruong |  |
| lua | Lúa | g_lua | 24 | {"lua":12} | ruong |  |
| bong | Bông | g_bong | 36 | {"bong":6} | ruong |  |
| tra | Chè | g_tra | 48 | {"tra_la":6} | ruong |  |
| ga | Gà | g_ga | 24 | {"ga":1,"trung":4} | chuong | 2 |
| lon | Lợn | g_lon | 72 | {"lon":1} | chuong | 6 |
| bo | Bò | g_bo | 168 | {"bo":1} | chuong | 15 |

**`ITEMS`** (75)

| khoá | n | i | c | b | d | r | raw | fin | dur | k | tier | full |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lua | Lúa thóc | 🌾 | grain | 1.2 | 0 | thon |  |  |  |  |  |  |
| gao | Gạo | 🍚 | grain | 3.8 | 0 | thon | 1 | 1 |  |  |  |  |
| bot | Bột mì | 🥣 | grain | 2.2 | 0 | thon | 1 |  |  |  |  |  |
| dau | Đậu nành | 🫘 | grain | 1.6 | 0 | thon | 1 |  |  |  |  |  |
| rau | Rau xanh | 🥬 | veg | 1.5 | 25 | thon | 1 |  |  |  |  |  |
| tra_la | Chè búp | 🍃 | veg | 3 | 48 | thon |  |  |  |  |  |  |
| bong | Bông | ☁ | misc | 2 | 0 | thon |  |  |  |  |  |  |
| thao_duoc | Thảo dược | 🌿 | veg | 5 | 72 | thon | 1 |  |  |  |  |  |
| trung | Trứng gà | 🥚 | meat | 1 | 72 | thon |  | 1 |  |  |  |  |
| ga | Gà sống | 🐓 | live | 26 | 0 | thon |  |  |  |  |  |  |
| lon | Lợn sống | 🐖 | live | 150 | 0 | thon |  |  |  |  |  |  |
| bo | Bò sống | 🐂 | live | 420 | 0 | thon |  |  |  |  |  |  |
| thit_ga | Thịt gà | 🍗 | meat | 9 | 25 | thon |  | 1 |  |  |  |  |
| thit_lon | Thịt lợn | 🥩 | meat | 10 | 25 | thon |  | 1 |  |  |  |  |
| thit_bo | Thịt bò | 🥩 | meat | 15 | 25 | thon |  | 1 |  |  |  |  |
| mo | Mỡ | 🧈 | meat | 3 | 50 | thon |  |  |  |  |  |  |
| xuong | Xương | 🦴 | meat | 1.5 | 25 | thon |  |  |  |  |  |  |
| da | Da thuộc | 🟫 | misc | 7 | 0 | thon |  | 1 |  |  |  |  |
| long | Lông gà | 🪶 | misc | 0.5 | 0 | thon |  |  |  |  |  |  |
| ca | Cá tươi | 🐟 | fish | 6 | 6 | song |  |  |  |  |  |  |
| tom | Tôm | 🦐 | fish | 9 | 6 | song |  |  |  |  |  |  |
| rong | Rong | 🌱 | veg | 2 | 25 | song |  |  |  |  |  |  |
| ca_kho | Cá khô | 🐠 | fish | 10 | 225 | song |  | 1 |  |  |  |  |
| tuong | Tương lên men | 🫙 | spice | 4 | 500 | song | 1 |  |  |  |  |  |
| muoi | Muối | 🧂 | spice | 1 | 0 | song | 1 |  |  |  |  |  |
| cam | Cám chăn nuôi | 🌰 | misc | 0.6 | 0 | thon | 1 |  |  |  |  |  |
| vai | Vải | 🧵 | misc | 14 | 0 | trung |  | 1 |  |  |  |  |
| bang | Khối băng | 🧊 | misc | 2 | 0 | song | 1 |  |  |  |  |  |
| phan | Phân bón | 💩 | misc | 1 | 0 | thon |  |  |  |  |  |  |
| oi | Đồ ôi | 🪰 | waste | 0.01 | 0 | thon |  |  |  |  |  |  |
| cuoc | Cuốc | ⛏ | tool | 30 | 0 | mo | 1 |  | 200 |  |  |  |
| dao | Dao mổ | 🔪 | tool | 25 | 0 | mo | 1 |  | 300 |  |  |  |
| g_rau | Hạt giống rau | 🌱 | seed | 2 | 0 | thon | 1 |  |  |  |  |  |
| g_lua | Mạ lúa | 🌱 | seed | 4 | 0 | thon | 1 |  |  |  |  |  |
| g_bong | Hạt bông | 🌱 | seed | 4 | 0 | thon | 1 |  |  |  |  |  |
| g_tra | Cây chè giống | 🌱 | seed | 6 | 0 | thon | 1 |  |  |  |  |  |
| g_ga | Gà con | 🐣 | seed | 6 | 0 | thon | 1 |  |  |  |  |  |
| g_lon | Lợn con | 🐷 | seed | 40 | 0 | thon | 1 |  |  |  |  |  |
| g_bo | Bê con | 🐮 | seed | 120 | 0 | thon | 1 |  |  |  |  |  |
| com_nam | Cơm nắm | 🍙 | dish | 3 | 12 | trung |  |  |  | 0.5 | 1 | 18 |
| banh_dau | Bánh đậu | 🟨 | dish | 3 | 12 | trung |  |  |  | 0.5 | 1 | 18 |
| mi_xao | Mì xào vội | 🍝 | dish | 3 | 12 | trung |  |  |  | 0.5 | 1 | 18 |
| trung_luoc | Trứng luộc | 🥚 | dish | 3 | 12 | trung |  |  |  | 0.5 | 1 | 18 |
| ca_nuong_que | Cá nướng que | 🍢 | dish | 5.3 | 12 | song |  |  |  | 0.5 | 1 | 18 |
| chao_rau | Cháo rau | 🥣 | dish | 3 | 12 | trung |  |  |  | 0.5 | 1 | 18 |
| thit_kho | Thịt kho | 🍖 | dish | 12.6 | 24 | trung |  |  |  | 0.5 | 2 | 30 |
| canh_rau | Canh rau xương | 🍲 | dish | 3 | 24 | trung |  |  |  | 0.5 | 2 | 30 |
| ca_chien | Cá chiên | 🐟 | dish | 8.1 | 24 | song |  |  |  | 0.5 | 2 | 30 |
| mi_nong | Mì nóng | 🍜 | dish | 4.7 | 24 | trung |  |  |  | 0.5 | 2 | 30 |
| com_ga | Cơm gà | 🍛 | dish | 11.5 | 24 | trung |  |  |  | 0.5 | 2 | 30 |
| dau_phu_sot | Đậu phụ sốt tương | 🧆 | dish | 4.3 | 24 | trung |  |  |  | 0.5 | 2 | 30 |
| canh_rong | Canh rong tôm | 🥘 | dish | 9.9 | 24 | song |  |  |  | 0.5 | 2 | 30 |
| thit_xong | Thịt xông khói | 🥓 | dish | 12.6 | 72 | mo |  |  |  | 0.5 | 2 | 30 |
| ca_kho_to | Cá kho tộ | 🍲 | dish | 12.6 | 72 | song |  |  |  | 0.5 | 2 | 30 |
| com_tho_mo | Suất cơm thợ mỏ | 🍱 | dish | 11.2 | 24 | mo |  |  |  | 0.5 | 2 | 30 |
| rau_xao | Rau xào mỡ tỏi | 🥗 | dish | 5.4 | 24 | thon |  |  |  | 0.5 | 2 | 30 |
| tra_dao | Trà đạo sơn cốc | 🍵 | dish | 3 | 24 | thon |  |  |  | 0.5 | 2 | 2 |
| ga_ham | Gà hầm thảo dược | 🍲 | dish | 27.6 | 6 | trung |  |  |  | 0.125 | 3 | 45 |
| bo_nuong_than | Bò nướng than hồng | 🔥 | dish | 37.2 | 6 | noido |  |  |  | 0.125 | 3 | 45 |
| yen_tiec | Yến tiệc liên hoa | 🪷 | dish | 27.6 | 6 | noido |  |  |  | 0.125 | 3 | 45 |
| lau_ca | Lẩu cá sông | 🫕 | dish | 18 | 6 | song |  |  |  | 0.125 | 3 | 45 |
| canh_sen | Canh sen hầm xương | 🥣 | dish | 11.4 | 6 | thon |  |  |  | 0.125 | 3 | 45 |
| diem_tam | Điểm tâm tinh xảo | 🥟 | dish | 18.7 | 6 | noido |  |  |  | 0.125 | 3 | 45 |
| xa_xiu | Xá xíu mật ong | 🍖 | dish | 21.6 | 6 | noido |  |  |  | 0.125 | 3 | 45 |
| suon_nuong | Sườn nướng than tre | 🍖 | dish | 18 | 6 | noido |  |  |  | 0.125 | 3 | 45 |
| bo_lui | Bò lụi tiêu rừng | 🍢 | dish | 28.8 | 6 | noido |  |  |  | 0.125 | 3 | 45 |
| ca_hap_gung | Cá hấp gừng sả | 🐟 | dish | 10.2 | 24 | song |  |  |  | 0.5 | 2 | 30 |
| tom_rang | Tôm rang muối | 🦐 | dish | 11.4 | 24 | song |  |  |  | 0.5 | 2 | 30 |
| canh_chua | Canh chua cá đồng | 🍲 | dish | 10.4 | 6 | song |  |  |  | 0.125 | 3 | 45 |
| dau_hu_nam | Đậu hũ non sốt nấm | 🍮 | dish | 3.8 | 24 | thon |  |  |  | 0.5 | 2 | 30 |
| chao_sen | Cháo hạt sen dưỡng tâm | 🥣 | dish | 8.2 | 6 | thon |  |  |  | 0.125 | 3 | 45 |
| rau_ngu_vi | Rau ngũ vị thanh trai | 🥗 | dish | 6.8 | 6 | thon |  |  |  | 0.125 | 3 | 45 |
| thit_muoi | Thịt muối chua | 🥓 | dish | 9.9 | 72 | mo |  |  |  | 0.5 | 2 | 30 |
| ca_kho_tieu | Cá khô kho tiêu | 🐠 | dish | 9.5 | 72 | mo |  |  |  | 0.5 | 2 | 30 |
| banh_mo | Bánh mỡ lò than | 🥮 | dish | 3.8 | 72 | mo |  |  |  | 0.5 | 2 | 30 |

**`NPC_RIVAL`** (5)

| khoá | giá trị |
|---|---|
| noido | 3 |
| trung | 4 |
| song | 1.5 |
| thon | 1 |
| mo | 1.5 |

**`PLOT`** (6)

| khoá | giá trị |
|---|---|
| max | 4 |
| rentWeek | 50 |
| waterH | 12 |
| dryLoss | 0.3 |
| jieqi | 0.2 |
| fert | 0.1 |

**`RECIPES`** (36)

| id | n | i | tier | ing | out | region | salted | drink | secret | step |
|---|---|---|---|---|---|---|---|---|---|---|
| com_nam | Cơm nắm | 🍙 | 1 | {"gao":1} | 2 |  |  |  |  |  |
| banh_dau | Bánh đậu | 🟨 | 1 | {"dau":2} | 2 |  |  |  |  |  |
| mi_xao | Mì xào vội | 🍝 | 1 | {"bot":1,"rau":1} | 2 |  |  |  |  |  |
| trung_luoc | Trứng luộc | 🥚 | 1 | {"trung":2} | 2 |  |  |  |  |  |
| ca_nuong_que | Cá nướng que | 🍢 | 1 | {"ca":1,"muoi":1} | 2 | song |  |  |  |  |
| chao_rau | Cháo rau | 🥣 | 1 | {"gao":1,"rau":1} | 3 |  |  |  |  |  |
| thit_kho | Thịt kho | 🍖 | 2 | {"thit_lon":1,"tuong":1} | 2 |  |  |  |  |  |
| canh_rau | Canh rau xương | 🍲 | 2 | {"rau":2,"xuong":1} | 3 |  |  |  |  |  |
| ca_chien | Cá chiên | 🐟 | 2 | {"ca":1,"mo":1} | 2 | song |  |  |  |  |
| mi_nong | Mì nóng | 🍜 | 2 | {"bot":1,"xuong":1,"rau":1} | 2 |  |  |  |  |  |
| com_ga | Cơm gà | 🍛 | 2 | {"gao":1,"thit_ga":1} | 2 |  |  |  |  |  |
| dau_phu_sot | Đậu phụ sốt tương | 🧆 | 2 | {"dau":2,"tuong":1} | 3 |  |  |  |  |  |
| canh_rong | Canh rong tôm | 🥘 | 2 | {"rong":1,"tom":1} | 2 | song |  |  |  |  |
| thit_xong | Thịt xông khói | 🥓 | 2 | {"thit_lon":2,"muoi":1} | 3 | mo | 1 |  |  |  |
| ca_kho_to | Cá kho tộ | 🍲 | 2 | {"ca_kho":1,"tuong":1} | 2 | song | 1 |  |  |  |
| com_tho_mo | Suất cơm thợ mỏ | 🍱 | 2 | {"gao":2,"thit_lon":1,"muoi":1} | 3 | mo |  |  |  |  |
| rau_xao | Rau xào mỡ tỏi | 🥗 | 2 | {"rau":2,"mo":1} | 2 | thon |  |  |  |  |
| tra_dao | Trà đạo sơn cốc | 🍵 | 2 | {"tra_la":1} | 3 | thon |  | 1 |  |  |
| ga_ham | Gà hầm thảo dược | 🍲 | 3 | {"thit_ga":2,"thao_duoc":1} | 2 |  |  |  |  |  |
| bo_nuong_than | Bò nướng than hồng | 🔥 | 3 | {"thit_bo":2,"muoi":1} | 2 | noido |  |  |  |  |
| yen_tiec | Yến tiệc liên hoa | 🪷 | 3 | {"thit_bo":1,"thit_ga":1,"tom":1,"rau":1} | 3 | noido |  |  |  |  |
| lau_ca | Lẩu cá sông | 🫕 | 3 | {"ca":2,"tom":1,"rau":1} | 3 | song |  |  |  |  |
| canh_sen | Canh sen hầm xương | 🥣 | 3 | {"xuong":2,"thao_duoc":1,"rau":1} | 2 | thon |  |  |  |  |
| diem_tam | Điểm tâm tinh xảo | 🥟 | 3 | {"bot":2,"tom":1,"thit_lon":1} | 3 | noido |  |  |  |  |
| xa_xiu | Xá xíu mật ong | 🍖 | 3 | {"thit_lon":2,"tuong":1,"mo":1} | 3 | noido |  |  | hoadau | 1 |
| suon_nuong | Sườn nướng than tre | 🍖 | 3 | {"thit_lon":2,"xuong":1,"muoi":1} | 3 | noido |  |  | hoadau | 2 |
| bo_lui | Bò lụi tiêu rừng | 🍢 | 3 | {"thit_bo":2,"muoi":1,"thao_duoc":1} | 3 | noido |  |  | hoadau | 3 |
| ca_hap_gung | Cá hấp gừng sả | 🐟 | 2 | {"ca":2,"thao_duoc":1} | 3 | song |  |  | thamba | 1 |
| tom_rang | Tôm rang muối | 🦐 | 2 | {"tom":2,"muoi":1} | 3 | song |  |  | thamba | 2 |
| canh_chua | Canh chua cá đồng | 🍲 | 3 | {"ca":1,"rau":2,"tuong":1} | 3 | song |  |  | thamba | 3 |
| dau_hu_nam | Đậu hũ non sốt nấm | 🍮 | 2 | {"dau":3,"rau":1} | 3 | thon |  |  | tinhtrai | 1 |
| chao_sen | Cháo hạt sen dưỡng tâm | 🥣 | 3 | {"gao":1,"thao_duoc":1,"rau":1} | 3 | thon |  |  | tinhtrai | 2 |
| rau_ngu_vi | Rau ngũ vị thanh trai | 🥗 | 3 | {"rau":3,"tuong":1} | 3 | thon |  |  | tinhtrai | 3 |
| thit_muoi | Thịt muối chua | 🥓 | 2 | {"thit_lon":2,"muoi":2} | 4 | mo | 1 |  | daiho | 1 |
| ca_kho_tieu | Cá khô kho tiêu | 🐠 | 2 | {"ca_kho":2,"muoi":1} | 4 | mo | 1 |  | daiho | 2 |
| banh_mo | Bánh mỡ lò than | 🥮 | 2 | {"bot":2,"mo":1,"muoi":1} | 4 | mo | 1 |  | daiho | 3 |

**`REGIONS`** (5)

| khoá | name | wx | pop | buy | like | stale |
|---|---|---|---|---|---|---|
| noido | Nội đô thượng lưu | 金 | 520 | 2.5 | ["bo_nuong_than","diem_tam","xa_xiu","suon_nuong","bo_lui"] |  |
| trung | Trung Thành | 火 | 1300 | 1.2 | [] |  |
| song | Sông nước | 水 | 480 | 1 | ["ca_chien","canh_rong","ca_kho_to","lau_ca","ca_hap_gung","tom_rang","canh_chua"] |  |
| thon | Thôn dã & thung lũng | 木 | 420 | 0.8 | ["rau_xao","tra_dao","canh_sen","dau_hu_nam","chao_sen","rau_ngu_vi"] | 0.7 |
| mo | Mỏ & xưởng | 土 | 460 | 1 | ["thit_xong","com_tho_mo","thit_muoi","ca_kho_tieu","banh_mo"] |  |

**`TIERS`** (3)

| khoá | d | k | mul | full | wake | hp | tox | buff |
|---|---|---|---|---|---|---|---|---|
| 1 | 12 | 0.5 | 1.5 | 18 | 0 | 0 | 1.5 |  |
| 2 | 24 | 0.5 | 1.8 | 30 | 6 | 2 | 0 |  |
| 3 | 6 | 0.125 | 2.4 | 45 | 12 | 6 | 0 | 0.2 |

**`VENUE_TIERS`** (3)

| khoá | name | slots | rent | license | fixed | cap | tiers | deposit | rainCut | tax |
|---|---|---|---|---|---|---|---|---|---|---|
| stall | Quầy lề đường | 24 | 20 | 7 | 0 | 60 | [1,2] | 0 | 0.6 |  |
| diner | Quán cơm bình dân | 12 | 400 | 10 | 75 | 420 | [1,2,3] | 0 |  |  |
| fine | Tửu lâu thượng hạng | 4 | 1500 | 170 | 420 | 1400 | [1,2,3] | 30 |  | 0.005 |

**`WILD`** (1)

| khoá | cap | regen | yield |
|---|---|---|---|
| fish | 40 | 0.1 | {"ca":[1,3],"tom":[0,1]} |

### `inventory.js`

| hằng số | giá trị |
|---|---|
| `BAG_MAX` | 40 |
| `CELLAR_MAX` | 12 |
| `HOUR` | 3600000 |
| `ICE_H` | 12 |

### `market.js`

| hằng số | giá trị |
|---|---|
| `BAND` | [0.3,3] |
| `DAY` | 86400000 |
| `FEE` | 0.03 |
| `HOLD_MS` | 86400000 |
| `LIST_DAYS` | 7 |
| `PAIR_CAP` | 20000 |
| `SEAL` | 1.3 |
| `STORE_FEE` | 1 |
| `TH_DOWN` | 0.6 |
| `TH_QUOTA` | 2000 |
| `TH_UP` | 1.4 |

### `production.js`

**`SEASON`** (4)

| khoá | giá trị |
|---|---|
| rau | [1,12] |
| lua | [4,9] |
| bong | [3,8] |
| tra | [2,5] |

### `cuisine.js`

| hằng số | giá trị |
|---|---|
| `SKILL_STEPS` | [100,400,1200] |

### `econ-core.js`

| hằng số | giá trị |
|---|---|
| `AGE` | {"thay":1209600000,"cuoi":604800000} |

## 18 · Huyền học, tu luyện, luân hồi

### `huyenhoc.js`

| hằng số | giá trị |
|---|---|
| `BAD` | {"benh":"Cảm mạo vặt","moctui":"Bị móc túi ở chợ","tainan":"Sơ ý bị thương"} |
| `GOOD` | {"quynhan":"Quý nhân phù trợ — tiền công hôm nay hậu hơn 20%","nhatcua":"Nhặt được của rơi"} |
| `PHONGSINH_DONG` | 30 |
| `ngWords` | ["khí sắc trong sáng, lòng không vướng bận","ấn đường hơi mờ, có việc nhỏ chưa xong","khí sắc u ám, e có nợ cũ chưa trả","mây đen phủ ấn đường, nghiệp chướng đè nặng","tội nghiệt chồng chất, mau sám h… |

**`AD_LEVELS`** (5)

| min | name |
|---|---|
| -Infinity | Bạc Phúc |
| 0 | Bình Thường |
| 5 | Có Phúc |
| 15 | Phúc Dày |
| 40 | Đại Phúc Đức |

**`NG_LEVELS`** (5)

| max | name |
|---|---|
| 0 | Trong Sạch |
| 9 | Vướng Bận |
| 29 | Nặng Nợ |
| 59 | Nghiệp Chướng |
| Infinity | Tội Nghiệt |

### `amduc.js`

| hằng số | giá trị |
|---|---|
| `NEED` | {"minutes":20,"meals":2} |
| `PENALTY` | {"convict":-5,"quit":-2,"neglect":-3} |

**`TIERS`** (5)

| min | name | text |
|---|---|---|
| 0 | Chưa có vận khí |  |
| 1 | Thân Tâm An Lạc | No tụt chậm hơn 5% · làm việc đỡ mệt 5% |
| 4 | Quý Nhân Mỉm Cười | rủi ro lao động giảm một nửa · thầy thuốc bớt 5% |
| 8 | Thời Vận Hanh Thông | thưởng đơn hàng / nhiệm vụ +10% |
| 15 | Phúc Trạch Vô Cương | một lần thoát chết |

### `realm.js`

**`PHAP`** (11)

| id | branch | name | cost | realm | eff | text | wx |
|---|---|---|---|---|---|---|---|
| khinhcong | Thân pháp | Khinh Công | 40 | 1 | [0.1,0.2,0.3] | hao thể lực khi chạy −10% → −30% |  |
| ngutphong | Thân pháp | Ngự Phong | 80 | 2 | [0.05,0.1,0.15] | bay nhanh +5% → +15% (trần chung +35%) | ["木","金"] |
| thuythuong | Thân pháp | Thủy Thượng Phiêu | 120 | 2 | [0.15,0.3,0.45] | đạp nước tốn thể lực giảm 15% → 45% | ["水"] |
| tichcoc | Dưỡng sinh | Tích Cốc | 50 | 1 | [0.05,0.1,0.15] | No tụt chậm 5% → 15% | ["土"] |
| kimcuong | Dưỡng sinh | Kim Cương Thân | 60 | 1 | [0.1,0.2,0.3] | kháng bệnh 10% → 30% |  |
| anthan | Dưỡng sinh | An Thần | 50 | 1 | [0.1,0.2,0.3] | ngủ hồi Tỉnh +10% → +30% | ["水"] |
| thiennhan | Mệnh thuật | Thiên Nhãn | 70 | 2 | [1,2,3] | luận quẻ / lá số sâu hơn ở các gian |  |
| vongkhi | Mệnh thuật | Vọng Khí | 70 | 2 | [1,2,3] | thấy mức Âm Đức / Nghiệp, thấy trước sự kiện dữ | ["火"] |
| bachnghe | Nghề | Bách Nghệ | 60 | 1 | [0.1,0.2,0.3] | tay nghề nghề hợp Dụng / Hỷ +10% → +30% |  |
| thuongdao | Nghề | Thương Đạo | 60 | 2 | [0.01,0.02,0.03] | phí ký gửi ở chợ −1% → −3% (khi có chợ — P9) | ["金"] |
| trachphap | Phong thủy | Trạch Pháp | 50 | 1 | [5,10,15] | điểm phong thủy nhà +5 → +15 |  |

**`REALMS`** (7)

| id | name | min | max | need |
|---|---|---|---|---|
| phamnhan | Phàm Nhân | 1 | 4 |  |
| luyenkhi | Luyện Khí | 5 | 9 | {"ad":1} |
| trucco | Trúc Cơ | 10 | 14 | {"ad":2,"ng":1,"meditate":60} |
| kimdan | Kim Đan | 15 | 19 | {"ad":2,"ng":1,"meditate":60,"reading":true} |
| nguyenanh | Nguyên Anh | 20 | 29 | {"ad":3,"ng":1,"meditate":90} |
| hoathan | Hóa Thần | 30 | 39 | {"ad":3,"ng":0,"meditate":120} |
| dacdao | Đắc Đạo | 40 | Infinity | {"ad":4,"ng":0,"meditate":180,"kiep":true} |

### `luanhoi.js`

| hằng số | giá trị |
|---|---|
| `FUNERAL` | 0.2 |
| `ILL_DEATH_H` | 12 |
| `STARVE_LOW` | 15 |

**`PATHS`** (6)

| id | name | min | charts | start | keepRealm | text | stamina | karmaMul | interlude | karma | karmaTo |
|---|---|---|---|---|---|---|---|---|---|---|---|
| thien | Thiên đạo | 120 | 3 | 5000 | true | chọn 1 trong 3 lá số đẹp, gia thế khá (5 lượng bạc khởi nghiệp) |  |  |  |  |  |
| atula | A-tu-la đạo | 80 | 2 | 300 |  | dòng võ: thể lực +15%, nhưng Nghiệp sinh ra ×1,2 kiếp này | 1.15 | 1.2 |  |  |  |
| nhan | Nhân đạo | 20 | 1 | 300 |  | lá số được rút, khởi đầu như người mới (300 đồng) |  |  |  |  |  |
| sucsinh | Súc sinh đạo | -20 |  |  |  | một kiếp linh thú ngắn (20 phút) rồi đầu thai Nhân đạo |  |  | 20 | -20 |  |
| ngaquy | Ngạ quỷ đạo | -60 |  |  |  | một kiếp quỷ đói ngắn — chờ người sống cúng cô hồn (tối đa 25 phút) |  |  | 25 | -40 |  |
| diangu | Địa ngục đạo | -Infinity |  |  |  | trả nghiệp ở Thập Điện — đào nghiệp thạch (20 phút) |  |  | 20 |  | 5 |

## 19 · Luật và hình phạt

### `law.js`

| hằng số | giá trị |
|---|---|
| `BAIL_PER_MIN` | 12000 |
| `FINE_XU` | 400 |
| `PARDON_NGOC` | 300 |
| `PERMA_AT` | 7 |
| `RESPAWN_MS` | 1200000 |

**`ARTICLES`** (11)

| # | c0 | c1 |
|---|---|---|
| 1 | Điều 1 · Hộ thành đại trận | Trong tường Bát Quái Thành, mọi công trình được đại trận che chở — không ai phá nổi. |
| 2 | Điều 2 · Phá hoại địa khí | Phá công trình ngoài thành là tội phá hoại địa khí; điểm tội tính theo cỡ công trình. |
| 3 | Điều 3 · Bát Môn | Phá ở hướng cát môn (Hưu, Sinh, Khai) là phá cát khí: tội nặng gấp 1,6. Cảnh, Đỗ: 1,2. Hung môn (Tử, Kinh, Thương): 0,8. |
| 4 | Điều 4 · Phạm Thái Tuế | Phạm tội vào ngày địa chi xung tuổi mình: tội nặng gấp 1,5. |
| 5 | Điều 5 · Ngũ hành | Công trình mang hành sinh trợ Dụng thần của người phạm: tự phá phúc mình, tội ×1,3. Mang hành Kỵ thần: ×0,7. |
| 6 | Điều 6 · Tái phạm | Mỗi tiền án làm tội nặng thêm 50%. Tái phạm lần thứ 7 trở đi: khổ sai vĩnh viễn tại Khoáng Sơn. |
| 7 | Điều 7 · Khung hình phạt | Dưới 20 điểm: phạt Phúc Khí. 20–60: giam Thiên Lao. Trên 60: đày Khoáng Sơn khổ sai, đào đủ quặng mới được tha. |
| 8 | Điều 8 · Nộp phạt | Không đủ Phúc Khí nộp phạt thì chuyển sang giam Thiên Lao. |
| 9 | Điều 9 · Vượt ngục | Rời Thiên Lao hay bỏ trốn khỏi Khoáng Sơn khi chưa mãn hạn: án tăng gấp đôi. |
| 10 | Điều 10 · Đại Xá | Khổ sai vĩnh viễn chỉ được tha khi nộp Đại Xá (Ngọc) tại Khoáng Sơn. |
| 11 | Điều 11 · Chuộc tội | Người bị giam Thiên Lao được nộp Phúc Khí chuộc phần hạn còn lại (30 Phúc Khí mỗi phút). Khổ sai không được chuộc bằng Phúc Khí. |

**`GATE_FACTOR`** (8)

| khoá | giá trị |
|---|---|
| Hưu Môn | 1.6 |
| Sinh Môn | 1.6 |
| Khai Môn | 1.6 |
| Cảnh Môn | 1.2 |
| Đỗ Môn | 1.2 |
| Tử Môn | 0.8 |
| Kinh Môn | 0.8 |
| Thương Môn | 0.8 |

### `prison.js`

**`CELLS`** (4)

| x | z | w | d |
|---|---|---|---|
| 4491 | 317 | 8 | 7 |
| 4501 | 317 | 8 | 7 |
| 4511 | 317 | 8 | 7 |
| 4521 | 317 | 8 | 7 |

**`JAIL`** (6)

| khoá | giá trị |
|---|---|
| key | law:jail |
| name | Thiên Lao |
| x | 4506 |
| z | 330 |
| w | 44 |
| d | 34 |

**`MINE`** (6)

| khoá | giá trị |
|---|---|
| key | law:mine |
| name | Khoáng Sơn |
| x | 4736 |
| z | 340 |
| w | 96 |
| d | 74 |

## 20 · Xã hội

### `civil.js`

| hằng số | giá trị |
|---|---|
| `D` | 86400000 |
| `H` | 3600000 |
| `MAX_YEAR` | 3 |
| `PHRASES` | ["Nguyện cùng nhau đi hết đường đời — người có bằng lòng không?","Trăng Huyền Thành chứng giám, ta muốn kết tóc se duyên cùng người.","Một đời một kiếp, xin người nhận lấy tấm lòng này."] |
| `PROPOSAL_MS` | 259200000 |
| `WAIT_REMARRY` | 2592000000 |

**`TIERS`** (3)

| khoá | name | fee | extra | assetPct | fund | buffDays | upkeep | text | title |
|---|---|---|---|---|---|---|---|---|---|
| hanvi | Hàn vi | 60 | 0 | 0 | false | 0 | 0 | Hôn thư; hai người tự ăn chung một bữa ở quầy cơm. |  |
| trungluu | Trung lưu | 600 | 2000 | 0 | true | 7 | 0 | Tiệc sảnh tửu lâu · «Hỷ khí» 7 ngày (ngủ hồi Tỉnh +10%, làm việc đỡ hao 5%) · quỹ chung. |  |
| thuongluu | Thượng lưu | 5000 | 30000 | 0.005 | true | 7 | 20 | Thuyền hoa hồ Cùng Thông · danh hiệu «Phu thê» · danh vọng kinh doanh +10 · quỹ chung (phí… | Phu thê |

## 21 · NPC và AI

### `npc-chat-core.js`

| hằng số | giá trị |
|---|---|
| `MAX_IN` | 300 |
| `QUOTA` | {"chat":30,"biz":10} |
| `SAFE_LINE` | Chuyện ấy ngoài phận sự kẻ hèn này — trong Huyền Thành, ta chỉ bàn chuyện thành, chuyện mệnh thôi. |

### `persona-data.js`

**`PERSONAS`** (20)

| id | tên | aiEnabled | runtime | xưng hô | số bark |
|---|---|---|---|---|---|
| van_coc | Vân Cốc (thiền sư) | co |  | {"tuXung":"lão tăng","goi":"con"} | 10 |
| khong_tiensinh | Khổng tiên sinh | co |  | {"tuXung":"ta","goi":"ngươi"} | 8 |
| thay_tubinh | Thầy Tử Bình | co |  | {"tuXung":"thầy","goi":"con"} | 8 |
| truong_thiensu | Trương Thiên Sư | kichban |  | {"tuXung":"bần đạo","goi":"thí chủ"} | 9 |
| dieu_am | Ni sư Diệu Âm | kichban |  | {"tuXung":"sư","goi":"con"} | 10 |
| te_tuu | Tế tửu Văn Miếu (Chu Văn Trinh) | co |  | {"tuXung":"lão phu","goi":"trò"} | 10 |
| huyen_hu | Huyền Hư chân nhân (Võ Đăng) | co |  | {"tuXung":"lão đạo","goi":"tiểu hữu"} | 10 |
| khau_daotruong | Khâu đạo trưởng (Chung Nam) | kichban |  | {"tuXung":"bần đạo","goi":"đạo hữu"} | 10 |
| maoshan_daonhan | Mao Sơn đạo nhân (Mao Tiểu Tùng) | co |  | {"tuXung":"tôi","goi":"anh/chị"} | 8 |
| truclam_thiensu | Thiền sư Trúc Lâm (Yên Tử) | kichban |  | {"tuXung":"thầy","goi":"con"} | 10 |
| lama_dakiet | Lạt-ma Đa Kiệt (Tàng Địa) | kichban | false (khoá) | {"tuXung":"tôi","goi":"bạn"} | 9 |
| phan_quan | Phán quan Thôi | co |  | {"tuXung":"bổn quan","goi":"ngươi"} | 8 |
| diatang_su | Địa Tạng sứ giả | co |  | {"tuXung":"tôi","goi":"bạn"} | 10 |
| vu_y_amau | Vu y bà A Mậu | kichban |  | {"tuXung":"bà","goi":"cháu"} | 10 |
| lo_ban_su | Yểm sư Lỗ Ban (Công Thâu Nghiệt) | khong |  | {"tuXung":"tôi","goi":"bạn trẻ"} | 9 |
| dinh_menh_hoi | Định Mệnh Hội | khong |  | {"tuXung":"ta","goi":"ngươi"} | 9 |
| gac_cong | Lão Tùng (gác cổng Sơn Môn) | khong |  | {"tuXung":"lão","goi":"khách"} | 10 |
| tho_may | Bà Tư thợ may (Tiên Y) | khong |  | {"tuXung":"bà","goi":"con"} | 8 |
| dan_dinh | Đan Đỉnh chân nhân (Cát Huyền) | co |  | {"tuXung":"thầy","goi":"con"} | 11 |
| phuong_si | Phương sĩ Vô Danh | co |  | {"tuXung":"kẻ này","goi":"người lạ"} | 10 |

### `bark-pool.js`

**`BARK_POOLS`** — số câu mỗi nhóm

| khoá | giá trị |
|---|---|
| van_coc | 10 |
| khong_tiensinh | 8 |
| thay_tubinh | 8 |
| truong_thiensu | 9 |
| dieu_am | 10 |
| te_tuu | 10 |
| huyen_hu | 10 |
| khau_daotruong | 10 |
| maoshan_daonhan | 8 |
| truclam_thiensu | 10 |
| lama_dakiet | 9 |
| phan_quan | 8 |
| diatang_su | 10 |
| vu_y_amau | 10 |
| lo_ban_su | 9 |
| dinh_menh_hoi | 9 |
| gac_cong | 10 |
| tho_may | 8 |
| dan_dinh | 11 |
| phuong_si | 10 |
| khach_dieuhau | 5 |
| khach_cachcuc | 5 |
| xam | 5 |
| que | 10 |
| huong | 4 |
| tra | 1 |
| sen | 1 |
| la_ban | 2 |
| lich | 2 |

### `batquai.js › CITIZENS` — dân Nội Thành theo cung

| khoá | giá trị |
|---|---|
| li | 5 |
| kun | 4 |
| dui | 5 |
| qian | 4 |
| kan | 2 |
| gen | 4 |
| zhen | 5 |
| xun | 4 |

