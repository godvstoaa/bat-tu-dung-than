# Chân Nghề — danh mục 31 nghề và tập nhiệm vụ

> **ĐỀ XUẤT, chưa triển khai.** 17/11/2026. Đọc cùng [thiết kế hệ thống](GAME-NGHE-MENH-2026-11-17.md).
> Tên/ID 31 nghề, công thức `com_tho_mo` và bốn bếp trưởng lấy từ mã. Mọi chuyên môn, nhân vật phụ, hợp đồng, thao tác mới, số nhịp và hệ quả dưới đây là nội dung đề xuất.
> Q01 là phạm vi làm thử đầu tiên. Q02–Q08 là kịch bản để chọn cho các đợt sau; chưa có 8 nhiệm vụ mới trong game.

## 1. Bảy nhóm thao tác, 31 đường nghề

Ký hiệu cơ chế cũ: F = fire, H = herbs, W = wheel, O = ore, D = deliver. Đây là bảng đối chiếu với `src/game/jobs.js`, không đánh đồng F/H/W/O/D với thao tác mới.

| Nhóm | Cơ chế dùng chung cần xây | Mỗi nghề phải tự có |
|---|---|---|
| A · Bếp và phối chế (5) | Chia định mức → sắp công đoạn → thử/điều chỉnh → phân lô phục vụ | Công đoạn, dấu hiệu sai, mục đích sử dụng và kết quả cảm quan |
| B · Chế tác và kết cấu (7) | Chọn vật liệu → bố trí chi tiết → lắp/tạo hình → kiểm sản phẩm | Hình học đơn giản, điểm nối và bài kiểm riêng |
| C · Khai thác và canh tác (5) | Khảo sát → chọn vùng/tài nguyên → thu hoạch → để lại điều kiện cho lượt sau | Công cụ, dấu hiệu môi trường và cách tái tạo |
| D · Hậu cần và giao thương (4) | Đọc cam kết → ghép hàng → xếp tải → chọn tuyến → đối chiếu giao | Đặc tính kiện, luồng đi và các bên nhận |
| E · Khảo cứu và dịch vụ (4) | Thu thập yêu cầu/chứng cứ → đối chiếu → nêu phương án → kiểm lại | Bộ chứng cứ có tác giả và kết quả kiểm được |
| F · Biểu diễn và lễ hội (3) | Hiểu khán giả → bố trí tiết mục/ánh sáng → tổng duyệt → trình diễn | Nhịp, đường nhìn, nội dung và phản hồi riêng |
| G · Trật tự và đối soát (3) | Nhận vụ việc → kiểm chứng → phân trách nhiệm → giải quyết → lưu căn cứ | Quy trình chứng cứ, cơ chế bảo vệ người bị nhầm và kết thúc riêng |

31 nghề dùng các nhóm này để tiết kiệm công cụ biên tập; không dùng chung toàn bộ nhiệm vụ rồi đổi tên.

| ID · tên đang có | Cũ → nhóm mới | Việc đặc trưng đề xuất | Đơn/tác phẩm đầu tiên | Hai hướng chuyên môn đề xuất |
|---|---|---|---|---|
| `bep` · Đầu bếp tửu lâu | F → A | Tổ chức nhiều mẻ, kiểm món và chia theo khách | 12 suất trước chuyến xe; bảng chia phần đặt ở bếp | Bếp đông người / Món theo yêu cầu |
| `phu` · Phu dịch trạm | D → D | Xếp kiện theo tính chất, chọn điểm giao và bàn giao có kiểm | Ba kiện, hai lời hứa, một tuyến đang sửa | Tuyến ổn định / Hàng cần xử lý riêng |
| `boc` · Bốc thuốc | H → E | Đối chiếu nhãn và phiếu của nhân vật hư cấu, phát hiện lô ghi sai | Hai ngăn tủ bị đổi nhãn | Kiểm kho / Vườn nguyên liệu hư cấu |
| `mo` · Thợ mỏ | O → C | Đọc vân đá, đánh dấu điểm lấy, đặt chống đỡ trước khai thác | Lấy mẫu cho thợ rèn mà giữ được lối vào | Dò mạch / Tổ trưởng an toàn |
| `gom` · Thợ gốm | W → B | Chọn độ dày/thân miệng theo công dụng, xếp lò để kiểm biến dạng | Bộ bát không đổ khi xe qua dốc | Gốm gia dụng / Gốm trang trí |
| `den` · Thợ đèn lồng | H → F | Làm khung và xếp ánh sáng theo đường nhìn, kiểm người đi qua | Đèn dẫn lối làm khách nhìn rõ sân khấu | Đèn không gian / Đèn kể chuyện |
| `huong` · Thợ hương | F → A | Phối mẫu hương hư cấu, thử mức tỏa, đóng lô theo khách | Mùi nhẹ cho gian trưng bày nhỏ | Mẫu theo đặt hàng / Lô đồng nhất |
| `tra` · Pha trà trà lâu | F → A | Xếp lượt pha và phục vụ theo sở thích, giữ đúng chuỗi ấm | Một bàn có ba khách khác yêu cầu | Trà giao tiếp / Chuyên thử và tuyển trà |
| `cantra` · Cân trà Trà Trang | O → D | Trừ bì, chia đủ gói, đối chiếu nhãn và tổng lô | Khách cần 5 gói khác khối lượng | Đóng gói chính xác / Điều phối lô |
| `may` · Thợ may | W → B | Xếp rập trên vải, chọn đường may và khoảng cử động | Áo biểu diễn giơ tay được mà không rách | Phục trang / Đồ bền dùng hằng ngày |
| `vuon` · Người làm vườn | H → C | Bố trí cây theo ánh sáng và đường chăm, tỉa theo mục tiêu | Vườn vẫn có lối đi sau khi thêm giàn | Vườn cảnh / Vườn cung ứng |
| `moc` · Thợ mộc | W → B | Đọc thớ, ghép mộng, kiểm tải và khả năng sửa | Chiếc ghế cho một người khách cụ thể | Đồ gia dụng / Kết cấu và công cụ |
| `chep` · Chép sách Thư Họa Các | H → E | So hai bản, ghi dị bản và giữ phần chưa chắc thay vì đoán | Một dòng bị mất trong sổ bếp | Hiệu đính / Sưu tầm và phục dựng |
| `ren` · Thợ rèn | O → B | Chọn tiết diện, chuỗi tạo hình và kiểm công dụng bằng đồ giả lập | Dụng cụ mở hộp dùng được với găng tay | Công cụ dân dụng / Chi tiết cơ khí |
| `moigioi` · Môi giới nhà đất | H → E | Khảo sát lối đi, ánh sáng và yêu cầu; chỉ rõ đánh đổi của từng nhà | Hai căn đều thiếu một điều khách cần | Tìm nhà / Tìm mặt bằng làm nghề |
| `phongthuy` · Thầy phong thủy (phụ việc) | O → E | Khảo sát hướng, đặt đồ, kiểm lối đi và bố cục biểu tượng | Xếp quán để người phục vụ đi thông | Không gian sống / Bố trí quán nghề |
| `kephat` · Kép hát gánh hát | W → F | Chọn tiết mục, thứ tự vai, ứng biến khi đạo cụ đổi | Buổi diễn thiếu một người giữ phách | Diễn xuất / Đạo diễn nhóm nhỏ |
| `lodan` · Giữ lò luyện đan | F → A | Xếp công đoạn và điều kiện cho vật phẩm hoàn toàn giả tưởng | Mẻ đan phát sáng đúng mẫu để trang trí | Vận hành lò / Thử nghiệm vật liệu hư cấu |
| `phaohoa` · Pháo hoa lễ hội | O → F | Chọn màu, nhịp và khu vực trình diễn trong mô phỏng | Tổng duyệt ánh sáng cho buổi hội | Biên đạo ánh sáng / Điều phối biểu diễn |
| `laido` · Lái đò · thuyền hoa | F → D | Chọn bến, tải và trình tự đón; đọc tín hiệu luồng | Đón khách, hàng gốm và người đi bộ ở hai bến | Đò tuyến / Thuyền tham quan |
| `nguphu` · Ngư phủ | O → C | Chọn ngư trường trong game, công cụ và loại cần trả lại | Đủ đơn cá mà không vét cạn một điểm | Thu hoạch có chọn / Cung ứng chợ |
| `buonmuoi` · Buôn muối · xuất nhập | H → D | Kiểm nguồn/lô, gom đơn, cân sức chứa và nghĩa vụ giao | Một kho muối, hai bên mua và đường vòng | Thương nhân tuyến / Người ghép đơn |
| `hamruou` · Ủ rượu hầm tửu lâu | F → A | Ghép lô theo hồ sơ hương vị giả lập và kiểm dấu niêm | Lô đặt hàng cho bữa tiệc; không công thức làm thật | Giữ chất lượng / Phối lô theo khách |
| `tieuphu` · Tiều phu | W → C | Chọn cây được đánh dấu, hướng đổ giả lập và đường vận chuyển | Gỗ cho bếp và thợ mộc cần phẩm khác nhau | Chọn gỗ / Tổ chức khai thác tái tạo |
| `kimhoan` · Thợ kim hoàn | H → B | Phối đá, gá/kiểm độ giữ, sửa vật có kỷ niệm | Giữ vết cũ hay đánh bóng một món được gửi sửa | Đồ mới theo đặt hàng / Phục hồi đồ cũ |
| `thungan` · Thu ngân Tiền Trang | H → G | Khớp phiếu và số lô, tìm chênh lệch, giữ dấu vết chỉnh | Một khoản có hai phiếu nhận trong dữ liệu giả lập | Đối soát / Phục vụ quầy |
| `baotieu` · Bảo tiêu · hộ vệ | O → G | Khảo sát chặng, chọn đoàn hình và xử lý vật cản có cue | Bảo vệ hàng gốm qua tuyến đang sửa | Hộ tống dân dụng / Điều phối đoàn |
| `nhadich` · Nha dịch · cai ngục | H → G | Kiểm lời khai, vật chứng và thời điểm, tránh bắt người từ ngoại hình | Tìm người nhận nhầm kiện bằng niêm phong | Điều tra / Hòa giải |
| `thoxay` · Thợ xây · tu bổ | W → B | Chọn trình tự chống đỡ, đặt phần kết cấu rồi thử tải mô phỏng | Sửa bậc cửa mà quán vẫn có đường phục vụ | Tu bổ / Công trình cộng đồng |
| `nongphu` · Nông phu linh điền | W → C | Bố trí luống, phân nước, chọn mùa vụ trong chương chơi | Ruộng cần cấp nước mà không lấy hết phần vườn bên | Canh tác / Điều phối nguồn nước |
| `thoda` · Thợ đá khắc bia | W → B | Duyệt nội dung, chọn mặt đá, bố trí chữ, kiểm bản mẫu trước đục | Biển tên ghi công đúng những người đã góp | Khắc chữ / Kết cấu đá |

Các thao tác nghề dược/luyện đan/ủ rượu/pháo hoa là vật liệu và quy tắc hư cấu của game, không dựng hướng dẫn dùng thuốc hay chế tạo thật. Nghề Nha dịch kiểm chứng vụ việc; không lấy sẹo, khuyết tật hoặc ngoại hình làm bằng chứng có tội. Đây là thay đổi nội dung đề xuất so với mẫu ghi nhớ cũ.

## 2. Q01 — Bữa cơm trước chuyến xe

### 2.1 Lời mời và điều kiện bắt đầu

**Đại Hồ:** “Đội xe cần mười hai suất. Ta để sẵn đồ ở đây. Con muốn chia phần trước, thử một mẻ trước, hay cùng người phụ bếp làm?”

Địa điểm: một cụm làm việc quanh bếp mỏ Khoáng Sơn; cần chọn/đặt anchor 3D khi dựng, tên bếp trong `CHEFS` chưa tự chứng minh đã có đủ vật thể tương tác tại đó.

Chỉ cần tới điểm nhận việc. Không yêu cầu chỗ Guild, cấp, nghề Kỵ/Dụng, trial, đồ đệ, tiền mua nguyên liệu hoặc người chơi thứ hai. Có chỉ đường và một lối tiếp cận đã đo; thời lượng 10–15 phút tính từ lúc gặp Đại Hồ, không hứa bao gồm quãng đường từ mọi vị trí trên bản đồ.

Hòm đơn chính: **8 `gao`, 4 `thit_lon`, 4 `muoi`**. Mỗi mẻ dùng 2/1/1, cho 3 `com_tho_mo`; bốn mẻ đủ 12. Hòm dự phòng riêng: thêm đúng **2/1/1**, đủ nấu lại một mẻ. Hòm không gộp túi thường; thừa trả lại Đại Hồ. Không trả công hay XP theo số vật tư tiêu để tránh farm mẻ hỏng.

Một bảng có ba dòng: **12 suất / đúng phiếu món / một mục tiêu nghề đã chọn**. Mục tiêu nghề của lần đầu do route chọn: định mức, kiểm mẻ, hoặc phối hợp. Mục tiêu phụ không làm giảm công cơ bản ở giai đoạn có tiền nếu phần bắt buộc đã đạt.

### 2.2 Nhịp công việc

Ngân sách thử: **16 nhịp**, là giá trị để thử thiết kế, chưa hiệu chuẩn. Một nhịp trừ tại một hành động xác nhận được ghi thành checkpoint. Đi lại trong cụm bếp, xoay camera, đọc, chọn thẻ, xem hướng dẫn, mở bảng và thời gian offline không trừ nhịp.

Không bắt bấm theo giây. Công đoạn nhiệt có cue và lựa chọn nhịp thường/theo bước. Một nhịp mô tả chi phí của công đoạn, không phải mỗi lần nhấn nút. Trước xác nhận luôn thấy “dùng 1 nhịp”. Hoàn tác đặt vật chưa xác nhận là miễn phí.

Vật tư tập sự được cấp trạng thái tốt cố định khi nhận; không dùng `Date.now()` của kho thường để làm đồ hỏng lúc người chơi offline. Nếu mô phỏng độ ấm, chỉ thay theo các bước công việc đã được chốt và hiển thị rõ. Không ghép bộ đếm nhịp mới với freshness giờ thật cũ rồi gọi đó là pause được.

### 2.3 Máy trạng thái đề xuất

```mermaid
stateDiagram-v2
    [*] --> MoiViec
    MoiViec --> ChuanBi: nhận hợp đồng và chọn phương án
    ChuanBi --> Nau: kiểm vật tư và chuẩn bị đúng phần
    Nau --> Nau: hoàn thành một mẻ / sửa mẻ
    Nau --> ChiaGiao: đủ mẻ hoặc chủ động báo thiếu
    ChiaGiao --> KetThuc: kiểm phiếu và bàn giao
    ChuanBi --> HoTro: hết nhịp / xin Đại Hồ hỗ trợ
    Nau --> HoTro: hết nhịp / thiếu vật tư
    ChiaGiao --> HoTro: thiếu suất hoặc chưa đạt bắt buộc
    HoTro --> KetThuc: dùng phần dự phòng của bếp và ghi việc cần học
    KetThuc --> [*]
```

Thoát hoặc mất mạng không chuyển sang `HoTro`; chỉ lưu/tạm dừng. `KetThuc` có kết quả tự làm trọn hoặc hoàn thành với hỗ trợ. Thưởng mốc câu chuyện ghi một lần. Minh chứng chuyên môn chỉ ghi những việc người chơi thực hiện được; việc còn thiếu được tập lại không phải làm lại cả truyện.

### 2.4 Ba cách giải, số nhịp kiểm được

| Phương án | Hành động và nhịp | Tổng đã gồm dấu hiệu của kịch bản | Cái được / cái phải lo |
|---|---|---:|---|
| A · Chia định mức trước | Kiểm hòm 1; cân chia bốn phần theo hai nhóm 2; nấu bốn mẻ ×2 = 8; kiểm tổng lô 1; xếp 12 hộp thành hai nhóm 2; giao 1 | **15** | Làm rõ vật tư ngay từ đầu, chỉ giữ một kế hoạch lô; tự làm cả bốn công đoạn nhiệt. Đổi phần đã chia sau xác nhận tốn 1 nhịp cân lại |
| B · Thử một mẻ rồi chỉnh | Kiểm 1; chuẩn bị chung 1; mẻ đầu 2; đối chiếu mẻ mẫu 1; chỉnh quy trình 1; ba mẻ còn lại ×2 = 6; xếp hộp 2; giao 1 | **15** | Được quan sát mẫu trước khi chốt ba mẻ sau; phải đọc và chọn điều chỉnh đúng. Tự làm bốn mẻ nhưng có thêm quyết định giữa lô |
| C · Cùng người phụ bếp | Kiểm 1; phân công vật tư/dụng cụ 2; chuẩn bị 1; tự nấu hai mẻ ×2 = 4; kiểm hai mẻ NPC 2; sửa nhãn và cân lại điểm bàn giao 2; xếp hộp 2; giao 1 | **15** | Chỉ làm hai công đoạn nhiệt; đổi lại phải đọc hai phiếu bàn giao và kiểm phần người phụ. Bỏ kiểm thì không được nghiệm thu |

| Route | Dấu hiệu cố định, nhìn thấy trước xác nhận | Chi phí đã nằm ở đâu |
|---|---|---|
| A | Vạch chia của một bát khác bát mẫu; cần cân lại lượng trước khi chốt phần | Trong 2 nhịp cân chia; không là mẻ bị phá hủy |
| B | Mẻ đầu cho thấy nồi giữ nhiệt khác mẫu; đối chiếu rồi chỉnh ba mẻ sau | Đối chiếu 1 + chỉnh 1 đã cộng trong 15 |
| C | Nhãn hai khay của người phụ bị đổi; phải đối chiếu và sửa | Kiểm 2 + sửa nhãn/cân 2 đã cộng trong 15 |

Mỗi route còn **1 nhịp thường** sau sự cố kịch bản. Không phát thêm sự cố ngẫu nhiên. Đánh đổi nằm ở loại công việc người chơi muốn đảm nhận: A ít quyết định giữa lô nhưng tự nấu đủ bốn mẻ; B tự nấu đủ bốn mẻ và được chỉnh sau mẫu; C giảm thao tác nhiệt nhưng tăng đối chiếu/phối hợp. Không tuyên bố ba route đã cân bằng về độ khó trước playtest.

Người phụ ở C là nhân vật hư cấu mới trong nhiệm vụ, được Đại Hồ bố trí miễn phí ngay lần đầu. Không dùng `affinity` để khóa người phụ. Tốc độ của NPC gắn với bước hợp đồng, không khiến người chơi chờ phút thật.

B dùng **mẻ đầu trong bốn mẻ** làm mẫu, không tự tạo thêm món hoặc mất một phần suất. A/B/C đều giải được từ kỹ năng 0 với cùng vật tư cơ bản. Q01 cho mượn phương pháp miễn phí, không yêu cầu bộ hai thẻ: A chứng nhận `dinh-muc`, B chứng nhận `thu-mau`, C chứng nhận `dong-nghe` khi người chơi làm đúng minh chứng tương ứng. Các tên này là ID đề xuất, không phải enum đã có trong mã.

Gợi ý theo lá số có thể xếp A lên trước với thẻ Định mức/Dây chuyền, B với Sổ tay/Thử mẫu, C với Đồng nghề. Người chơi được chọn bất cứ phương án nào ngay. Không viết “B làm nguyên liệu tăng tc”: `tc` là chỉ số tính từ lá số trong hệ cũ, không phải độ ngon nguyên liệu.

### 2.5 Đúng ba quyết định người mới cần hiểu

1. **Chọn phương án:** thấy rõ việc mình sẽ làm, số nhịp và người hỗ trợ. Các cách đều trả cùng công cơ bản nếu giao đủ.
2. **Xử lý một dấu hiệu:** nồi đầu bốc hơi mạnh hơn mẫu, nhãn của khay người phụ khác phiếu, hoặc phần cuối chưa đủ. Dấu hiệu hiện trước khi chốt; kiểm và chỉnh được.
3. **Trước giao:** kiểm đủ 12 và đúng phiếu; tự giao, báo thiếu để Đại Hồ hỗ trợ, hoặc dùng nhịp còn lại để sửa.

Không phát sinh thêm ngẫu nhiên các yêu cầu ăn kiêng/khẩu vị sau khi đã nấu. Đơn đầu mọi người dùng cùng món; khẩu vị nhiều nhóm dành Q02, được công bố khi nhận.

### 2.6 Sửa sai và kết thúc có ý nghĩa

- Thiếu một mẻ vì người chơi xác nhận sai bước quan trọng: tất cả A/B/C được dùng cùng **một lượt làm lại, gồm 2 nhịp sửa riêng và hòm 2/1/1**. Hai nhịp này nằm ngoài 16 nhịp chính, chỉ được dùng để thay mẻ không đạt; không dùng để thêm mục tiêu/phần thưởng. UI ghi rõ ngay khi nhận: “16 nhịp công việc · 1 lượt làm lại”. Tổng giới hạn khi sử dụng là 18. Lượt sửa là quyền tập sự cố định, không phải thưởng cho gây hỏng; không thêm XP/tiền từ lượt đó.
- Sự cố được viết sẵn đã nằm trong 15 nhịp của từng route, không tiêu lượt làm lại. A không có mẻ thiếu bắt buộc; cue của A là vạch bát trước khi chia.
- Không đủ nhịp hoặc đã dùng lượt làm lại: bếp cấp phần thiếu cho đoàn. Người chơi có thể hoàn thiện bước còn thiếu ở chế độ luyện sau chuyến, không có đồng hồ và không trả thêm tiền.
- Không muốn tiếp: ghi đơn đang dở và về sau làm tiếp, hoặc trả vật tư để hủy. Không trừ uy tín chỉ vì đóng game.
- Hỏng một thao tác chưa xác nhận: sửa miễn phí. Tại checkpoint không sinh lại nguyên liệu bằng undo.
- Kết quả không hoàn hảo: Đại Hồ nói chính xác một điều có thể luyện. Không để thợ đói hoặc trừ công chuyến sau nhằm gây tội lỗi.

Bằng chứng thành công cơ bản: 12 suất của đơn + đúng công thức + các công đoạn đã xác nhận + kiểm bàn giao. Tiêu chí không gọi ngưỡng Q0,70 của trial cũ. Giai đoạn A dùng trạng thái nhiệm vụ; giai đoạn B mới thêm chấm sản phẩm v2 và thưởng có server quyết định.

### 2.7 Kết quả còn lại ở cảnh

| Kết quả | Dấu vết 3D cá nhân | Lần gặp kế tiếp |
|---|---|---|
| A đạt mục tiêu phương pháp | Bảng chia 12 phần treo cạnh bàn | Đại Hồ giao bài chia cho hai nhóm có nhu cầu khác |
| B đạt mục tiêu phương pháp | Sổ mẻ nấu mở ở bàn kiểm, đánh dấu mẫu đã chọn | Đại Hồ đưa dụng cụ có sai lệch nhỏ cần tìm ra |
| C đạt mục tiêu phương pháp | Hai khay có nhãn do người chơi sửa; người phụ dùng đúng khay | Người phụ đề nghị học thêm một khâu |
| Hoàn thành có hỗ trợ | Bếp vẫn phục vụ đoàn, bàn luyện còn mở | Đại Hồ mời luyện đúng khâu còn thiếu, không kể lại toàn bộ onboarding |

Dấu vết đầu là vài prop/nhãn và hoạt ảnh ngắn, không cần dựng một hệ xe vật lý hay 12 NPC AI độc lập. Đề xuất hiển thị một nhóm thợ đại diện và số hộp thật trên xe/bàn. Cần đo chi phí render trên cảnh hiện hữu.

### 2.8 Mục tiêu 0–15 phút

| Mốc dự kiến | Điều người chơi làm | Điều phải hiểu được |
|---|---|---|
| 0–2 | Nhận lời và xem ba phương án | Khách cần 12 suất; có thể chọn cách khác gợi ý |
| 2–4 | Kiểm vật tư, chia định mức/đọc mẫu/phân công | Vật nào thuộc đơn; kế hoạch sẽ tốn bao nhiêu nhịp |
| 4–10 | Làm bốn mẻ theo cách đã chọn | Một kỹ năng cụ thể; được tự kiểm và sửa |
| 10–13 | Kiểm nhãn, chia hộp, nhìn đoàn nhận | Quyết định của mình có tác dụng ở bàn giao |
| 13–15 | Nhận phản hồi và chọn việc tiếp | Một dấu ấn còn lại; chưa cần cày cấp mới có nội dung |

## 3. Chương bếp “Một bếp, nhiều người” — năm đơn

Đây là hành trình theo **đơn đã chơi**, không phải lịch 5 ngày. Có thể hoàn thành trong nhiều buổi, nghỉ bao lâu tùy người chơi.

| Đơn | Vấn đề mới | Thao tác học được | Mốc mở |
|---|---|---|---|
| 1 · Bữa cơm trước chuyến xe (Q01) | Một lô đủ suất | Chọn cách tổ chức, làm/kiểm/giao | Thử nghề và một minh chứng phương pháp |
| 2 · Hai bàn khách, một bếp (Q02) | Hai nhu cầu đã biết trước | Phân lô và chọn thứ tự phục vụ | Đơn tự chọn; hiểu nhu cầu khách |
| 3 · Mùi khói không ở trong nồi (Q03) | Dụng cụ làm sản phẩm lệch | Khoanh nguyên nhân, kiểm mẫu | Hồ sơ xử lý phát sinh |
| 4 · Bàn tay người học việc | Người phụ giỏi một khâu nhưng nhầm khâu kế | Dạy bằng mẫu, cho thực hành, kiểm bàn giao | Quan hệ thầy trò theo việc đã làm |
| 5 · Bữa cơm ở đầu kia con đường | Đồ ăn phải tới nơi với điều kiện đã hứa | Hợp tác hộp đựng/giao vận; nghiệm thu kết quả sử dụng | Tác phẩm đầu tay và lối sang nghề mộc/dịch trạm |

Hai đơn 4/5 là phần tiếp nối của chương, cần viết graph chi tiết khi triển khai B/C; chưa tính là hai nhiệm vụ đã đặc tả ngang Q01–Q08. Hoàn thành chương là mốc câu chuyện, không tự ban danh hiệu bếp trưởng hay toàn bộ bí truyền.

## 4. Q02 — Hai bàn khách, một bếp

**Khách và nhu cầu:** Đại Hồ cần 9 suất cơm thường cho đội sửa đường và 3 suất đậu phụ cho nhóm thợ đặt trước. Đậu phụ không được thay món sau khi đã cam kết. Công thức đã có: 3 mẻ `com_tho_mo` = 6 gạo, 3 thịt lợn, 3 muối; 1 mẻ `dau_phu_sot` = 2 đậu, 1 tương, ra 3 suất. Cần kiểm lại nguồn vật tư/độ tươi khi dựng.

**Vòng 4 bước:** hỏi nhu cầu và xác nhận → phân hai lô/nhãn → nấu và chọn thứ tự đóng → giao đúng bàn và lấy phản hồi.

**Hai cách giải:**

- Đặt khu riêng cho món đậu phụ: thêm bước chuẩn bị, giảm khâu rà nhãn khi giao; phải quản hai khu công cụ.
- Dùng chung bàn theo thứ tự: làm/đóng món đậu phụ trước, xác nhận dọn bàn rồi làm lô cơm; ít công cụ hơn, phải tuân trình tự.

Đây là tách lô theo yêu cầu nhân vật trong game, không mô phỏng chứng nhận y tế thực phẩm ngoài đời. Không tự tạo phản ứng sức khỏe từ lá số/khẩu vị.

**Sự cố có cue:** một nhãn khay bong; màu khay chỉ là phụ, có chữ và hình món để kiểm. Người chơi đối chiếu phiếu; nếu giao sai thì thu hồi lô và sửa tại bàn, NPC chỉ nhắc cam kết đã bỏ sót.

**Lá số gợi phương pháp:** Hiểu người dùng giúp sắp câu hỏi; Dây chuyền gợi trình tự; Định mức gợi sơ đồ chia. Tất cả thông tin cần thiết có thể xem miễn phí, không khóa chứng cứ cho người thiếu thần tương ứng.

**Dấu vết:** quầy có hai ngăn nhãn của người chơi; một khách trở lại đặt món đúng sở thích đã công bố. Thưởng là minh chứng phân lô và công hợp đồng, không cộng thiện cảm theo tc.

**Bảng thực thi Q02:** ngân sách 17 nhịp; state `nhan → chuan-bi → nau → chia-lo → giao → closed`, có nhánh `ho-tro` như Q01. Cả hai route đều cho mượn thẻ `hieu-nguoi-dung`; ghi đúng yêu cầu và giao đúng hai lô thì mở vĩnh viễn, không phụ thuộc đã mở gì ở Q01.

| Route | Chi phí nhịp, đã tính sự cố cố định | Tổng | Sự cố / đường sửa |
|---|---|---:|---|
| Hai khu riêng | Xác nhận phiếu 1; chia vật tư/dụng cụ thành hai khu 3; nấu bốn mẻ ×2 = 8; đối chiếu hai lô 1; sửa nhãn bong 1; giao hai bàn 2 | 16 | Nhãn bong thấy ở kiểm lô; 1 nhịp sửa đã tính, còn 1 dự phòng |
| Một bàn, theo thứ tự | Xác nhận phiếu 1; chia vật tư 2; nấu/đóng mẻ đậu 3; dọn và xác nhận đổi công đoạn 1; ba mẻ cơm ×2 = 6; sửa nhãn bong 1; giao hai bàn 2 | 16 | Cùng lỗi nhãn được công bố; đổi thứ tự sau khi chốt cần thêm bước dọn, phải xem ngân sách trước |

Không yêu cầu người chơi đoán thành phần: phiếu luôn mở lại được. Sai trước xác nhận sửa miễn phí. Sai mẻ sau xác nhận được một lượt sửa riêng 2 nhịp và một mẻ vật tư tương ứng (chọn gạo/thịt/muối hoặc đậu/tương, không cả hai); tối đa 19 nhịp kể cả sửa. Quá giới hạn thì bếp cấp phần thiếu, giữ những minh chứng đã đạt. Luyện lại khâu thiếu không trả tiền. Q02 không thêm biến thể mở đầu theo lá số ở B1: gợi ý phương pháp chọn route, nhu cầu hai nhóm luôn giống nhau.

**Mới cần làm:** đồ thuộc hai lô, công cụ chia khu, graph sạch/đổi công đoạn trong mô phỏng, phản hồi khách cụ thể. Chỉ đổi tên mini-game lửa không đủ nghiệm thu.

## 5. Q03 — Mùi khói không ở trong nồi

**Mở chuyện:** ba mẻ cùng công thức nhưng mẻ ở nồi trái có mùi khói. Đại Hồ cho xem ghi chép hai mẻ trước và một khe thông gió bị che trong cảnh. Vấn đề ở dụng cụ/bố trí, không ở “mệnh khắc bếp”.

**Vòng 5 bước:** nghe phản hồi → quan sát ba dấu hiệu → chọn một phép thử → điều chỉnh → nấu mẫu kiểm kết quả.

**Lựa chọn có giá:**

- Đổi sang nồi phải: xử lý nhanh đơn hôm nay nhưng giảm sức chứa; phải chia thành hai lượt.
- Dọn khe gió và thử lại: thêm bước kiểm, giữ được năng suất của cả hai nồi ở đơn sau.
- Nhờ thợ mộc làm miếng chắn đúng mẫu: có một đơn liên nghề, hoặc dùng NPC với một phần công được ghi trước; tạo công cụ dùng lại nhưng không cần để hoàn thành lần đầu.

Không cho người chơi thắng bằng đoán câu đáp án nhiều lần: phép thử dùng một mẫu và ghi kết quả; chọn sai chỉ cho thêm dữ liệu, rồi có đường suy ra nguyên nhân. Không trừ vô hạn nguyên liệu.

**Thập thần gợi ý:** Sổ tay/Thử mẫu đề nghị đối chiếu; Xử lý phát sinh đề nghị cứu đơn trước. Người chơi tự chọn ưu tiên, không chấm hai kiểu là đạo đức tốt/xấu.

**Dấu vết:** khe gió thông, bố trí bàn/nồi đổi hoặc đơn mộc được ghim. Lần sau Đại Hồ nhắc phép kiểm đã làm, không chỉ nói “thiện cảm +5”.

**Bảng thực thi Q03 ở B1:** ngân sách 13 nhịp; state `nhan → mo-dau → thu → xu-ly → kiem-lai → giao → closed`. Có đúng ba biến thể mở đầu, tất cả tốn 2 nhịp và hội tụ vào cùng tập chứng cứ. `angleId/variantId` ghi lúc nhận; không nhân thêm ba nhánh độc lập vào mọi bước.

| Góc tiếp cận | Hai hành động mở đầu, mỗi hành động 1 nhịp | Trạng thái hội tụ |
|---|---|---|
| Giữ đơn đang làm | Bàn giao phần đang chờ cho người phụ; đánh dấu nồi dự phòng | Đủ dữ liệu mẻ, sơ đồ nồi và tình trạng khe gió |
| Tìm sai lệch mẻ | Đặt hai phiếu mẻ cạnh nhau; ghi khác biệt nhiệt/khói | Cùng tập dữ liệu trên |
| Sắp lại dây chuyền | Đặt thẻ các công đoạn; kiểm chỗ nồi bị dồn lượt | Cùng tập dữ liệu trên |

| Cách giải ở B1 | Chi phí đầy đủ | Tổng | Đánh đổi và dấu vết |
|---|---|---:|---|
| Chuyển nồi | Mở đầu 2; xem hiện trường 1; thử đối chiếu 1; chuyển bàn sang nồi phải 1; chia hai lượt 2; làm mẫu giao 2; kiểm 1; giao 1 | 11 | Còn 2 dự phòng; đơn này xong, nhiệm vụ sửa khe gió được mở và nồi trái tạm chưa sử dụng ở cảnh cá nhân |
| Thông khe gió | Mở đầu 2; xem hiện trường 1; thử đối chiếu 1; dọn khe và đặt lại dụng cụ 3; làm mẫu giao 2; kiểm 1; giao 1 | 11 | Còn 2 dự phòng; thêm thao tác sửa, hai nồi dùng lại được ở đơn sau |

Hai nhịp dự phòng dùng cho tối đa hai phép thử thêm hoặc một lần sửa mẫu; không thêm tiền/XP cho thử lặp. Nếu vẫn chưa đạt, Đại Hồ làm bước an toàn còn thiếu, giữ các bước người chơi đã tự kiểm và mở bài luyện không thưởng. Tập mẫu dùng vật tư thuộc đơn; tối đa một lô mẫu giao và một lô thử dự phòng, không sinh hàng ra túi. Phép thử không tiêu một suất đã hứa với khách mà chỉ dùng mẫu trong bộ thử.

Nhánh nhờ thợ mộc là **hook sang C**, chưa có cách giải thứ ba trong B1. Người chơi không bắt buộc làm hook để đóng Q03. Các quest Q04–Q08 dưới đây là kịch bản định hướng, chưa đạt mức graph hành động/chi phí như Q01–Q03; phải bổ sung bảng §11 trước khi được giao triển khai.

**Mới cần làm:** trạng thái dụng cụ và cách bố trí, tập chứng cứ nhỏ, action thử có kết quả xác định, chuyển công suất giữa nồi. Không cần mô phỏng khói vật lý hoàn chỉnh.

## 6. Q04 — Chiếc ghế phải sửa được

**Nghề:** mộc; có thể nối may/kim hoàn ở đơn sau. **Khách:** một người làm nghề ngồi vá lưới, cần ghế vững, dễ đứng dậy và tự sửa khi long chân. Nhân vật mới, không suy nhu cầu từ ngày sinh.

**Vòng 5 bước:** hỏi cách dùng và đo mẫu trong game → chọn vật liệu/mộng → cắt-lắp các chi tiết → thử lực mô phỏng → cho khách thử và chỉnh.

**Ba giải pháp:**

- Khung nhẹ: dễ mang giữa hai bến, cần thêm thanh giằng; đổi lại ghế chiếm chỗ rộng hơn.
- Khung gọn: ít chiếm lối đi, cần mộng chính xác và một lần kiểm thêm.
- Giữ khung ghế cũ: ít vật liệu mới, phải nhận diện chỗ hỏng và làm miếng vá riêng; khách giữ được vật gắn bó.

**Quyết định thực:** xoay hướng thớ, đặt giằng, chọn mộng từ mẫu cho phép, thử tải nhìn được độ lệch. Không chỉ nhấn đúng vạch sáu lần.

**Sai sót:** mộng hở được chỉnh/chêm theo bộ lựa chọn; nếu chưa vững, khách dùng ghế dự phòng và trả lại bài kiểm. Không cần làm lại cuộc hỏi chuyện.

**Lá số:** Định mức giúp đọc sơ đồ vật liệu; Thử mẫu đưa phép thử; Hiểu người dùng ưu tiên câu hỏi về di chuyển. Mọi phương pháp vẫn cho xem toàn bộ nhu cầu.

**Dấu vết:** ghế xuất hiện tại góc vá lưới; khách ngồi làm việc; người chơi có thiết kế ghế đã hoàn thiện và đơn hộp cơm cho bếp. Thực hiện bằng prop và động tác có sẵn/đơn giản sau kiểm asset, không hứa đã có hoạt ảnh.

## 7. Q05 — Ba kiện hàng, hai lời hứa

**Nghề:** phu dịch trạm; liên kết lái đò/bảo tiêu. Ba kiện: bát gốm cần nguyên vẹn, bữa cơm cần giao trước nhịp phục vụ, sổ giấy cần giữ khô. Bên nhận công bố điều kiện từ đầu.

**Vòng 5 bước:** xem phiếu → xếp tải và chèn → xem tuyến → đi qua hai điểm giao trong cảnh → đối chiếu niêm và phản hồi.

**Hai đường khả thi:**

- Đường bằng qua hai trạm: thêm một chặng nhưng ít phải điều chỉnh hàng; có thể đưa bát đi trước.
- Qua bến đò: bớt đoạn đường bộ, phải bố trí tải và che giấy; NPC đò có sẵn, không chờ người chơi khác đăng nhập.

Các chặng chỉ tiêu nhịp khi bắt đầu/chốt đoạn nhiệm vụ; đồng hồ không chạy khi nghỉ. Cần đo khoảng cách thật trước chọn anchor; nếu tuyến dài hơn mục tiêu thì thu gọn phạm vi, không dùng teleport để che sai thiết kế.

**Sự cố:** biển báo tuyến đang sửa được thấy ở trạm trước, không xuất hiện ngẫu nhiên sau khi đã trả phí. Người chơi chuyển thứ tự giao hoặc đổi tuyến với chi phí hiển thị.

**Đánh đổi:** nhanh nhất không luôn tốt nhất cho mọi kiện; một lớp chèn giữ bát nhưng giảm chỗ; chọn giao cơm trước làm sổ tới sau nhưng vẫn trong cam kết đã biết.

**Dấu vết:** người nhận dùng bát/hộp; dịch trạm ghi một cách xếp đã hiệu quả; mở đơn mộc cải tiến hộp. Không thưởng gấp đôi bằng vừa nhận tiền giao vừa bán hàng của NPC.

## 8. Q06 — Tờ cuối của cuốn sổ

**Nghề:** chép sách; nối khảo cứu trong app nhưng không thay hệ Án Cổ hiện có. **Khách:** người giữ sổ bếp cũ muốn phục dựng trang ghi công thức đã sờn; nội dung là hư cấu hoặc nguồn được phép dùng.

**Vòng 4 bước:** xem hai bản có dị bản → tìm bằng chứng ở phiếu mua và ghi chép người sử dụng → chọn cách trình bày → giao bản chép có chú thích.

**Lựa chọn:**

- Chép trung thành một bản và đánh dấu chỗ chưa rõ: nhanh, không giấu sự thiếu chắc chắn; người dùng còn phải đối chiếu.
- Làm bản đối chiếu hai cột: thêm công bố cục; người đọc thấy vì sao chọn cách hiểu.
- Phục dựng một phương án thử: phải làm mẫu thử trong hệ game trước, ghi rõ phần suy luận; có ứng dụng nhưng không tuyên bố đó là nguyên tác.

**Sai sót:** ghép dữ kiện không đủ khiến người giữ sổ hỏi căn cứ; người chơi quay về đúng chứng cứ còn thiếu. Không bấm chọn chữ theo trí nhớ ngắn hạn là xong.

**Lá số:** Sổ tay gợi bản đối chiếu, Biến thể gợi thử phục dựng. Không có thẻ nào được quyền “phán đúng” khi thiếu bằng chứng.

**Dấu vết:** trang người chơi chép có ký tên và chú thích, đặt ở bếp/thư phòng; lần sau NPC dùng đúng phiên bản, ghi nhớ quyết định bảo tồn hay thử nghiệm. Phần chưa chắc vẫn hiện trong hồ sơ.

## 9. Q07 — Buổi diễn nhìn từ hàng cuối

**Nghề:** kép hát, đèn lồng, may; chơi đơn có NPC nhận hai nghề còn lại. **Khách:** gánh hát muốn cả hàng cuối nhìn hiểu câu chuyện, trong khi sân nhỏ chỉ đủ ít đạo cụ.

**Vòng 5 bước:** xem thử từ ba chỗ ngồi → chọn trọng tâm câu chuyện → bố trí đèn/di chuyển/đạo cụ → tổng duyệt → diễn và xem phản hồi.

**Hai cách giải:**

- Ít đạo cụ, ánh sáng làm trọng tâm: dễ chuyển cảnh; phải chọn chỗ sáng tránh chói đường nhìn.
- Nhiều chuyển động và phục trang: câu chuyện rõ hơn với người ngồi xa; thêm lần phối hợp đổi vai/đổi đồ.

Người chơi thực sự di chuyển đến hàng cuối, chọn hướng chiếu từ các socket an toàn và sắp thứ tự cảnh. Không yêu cầu tính mô phỏng ánh sáng động đắt tiền; có thể dùng vật liệu/cue kiểm được trước.

**Sự cố:** một người phụ không giữ được nhịp cũ ở tổng duyệt. Chọn giản lược đoạn chuyển hoặc dạy một cue mới; không bắt người chơi mở lại đúng đêm rằm ngoài đời.

**Dấu vết:** sân dùng cách bố trí của người chơi ở một cảnh diễn lại được; tờ chương trình ghi vai trò đã góp. Thưởng mốc một lần, diễn lại xem chuyện không farm tài sản.

## 10. Q08 — Một phiếu nhận, hai dấu mực

**Nghề:** thu ngân; nối Nha dịch/Thương hội. **Tình huống:** trong hồ sơ hư cấu có hai phiếu ghi cùng một kiện đã nhận, một phiếu sửa sau mưa; chưa biết nhầm hay cố tình.

**Vòng 5 bước:** khớp số kiện → đối chiếu dấu và thời điểm trên sổ → hỏi người giao/nhận → lập biên bản sửa hoặc tạm giữ kết luận → cho các bên xác nhận.

**Cách giải:**

- Đối chiếu chứng từ đủ rồi chỉnh: ít hỏi hơn, cần phát hiện đúng cặp trùng và giữ bản cũ.
- Hỏi các bên để dựng thứ tự sự việc: thêm tương tác, làm rõ vì sao có hai phiếu; vẫn phải trở lại chứng từ để xác nhận.

**Lựa chọn khó:** giao dịch trong truyện có thể tạm dừng để người nhận bổ sung chứng cứ, hoặc chốt phần đã xác minh và để phần còn lại mở. Không ép một đáp án “cứ tin người” hay “cứ phạt” đúng mọi lúc.

**Sai sót:** kết luận vội bị một chứng cứ phản bác; người chơi đính chính và giữ lịch sử sửa. Không xóa cũ để làm số đẹp.

**Ranh giới kỹ thuật:** toàn bộ là dữ liệu câu đố được thiết kế, không cho NPC quest sửa ví/ledger của người chơi khác. Thưởng nhiệm vụ đi qua CareerEngine như nhiệm vụ khác.

**Dấu vết:** biên bản có các căn cứ do người chơi chọn; những người liên quan thay lời thoại theo kết quả; mở vai trò kiểm phiếu cho công trình liên nghề.

## 11. Bộ dữ liệu tối thiểu cho biên tập một đơn

Các trường sau là thiết kế hợp đồng nội dung, chưa phải schema đã triển khai:

| Thành phần | Bắt buộc khai báo | Cách nghiệm thu |
|---|---|---|
| Danh tính | templateID, version, angleID/variantID nếu có, nghề/nhóm, tác giả nguồn | Không trùng ID; ghim biến thể; bản cũ giữ được để resume |
| Khách | NPC có sẵn hoặc được ghi là mới, lời hứa, mục đích dùng | Không chỉ “giao X thứ”; có phản hồi cụ thể |
| Điều kiện | vùng/đường đến, kỹ năng, chế độ solo, vật liệu | Có đường bắt đầu từ hồ sơ mục tiêu |
| Bước | stateID, actions cho phép, precondition, kết quả, chi phí nhịp | Không có bước chỉ biết bấm tiếp; không dead-end |
| Phương án | ít nhất hai route, thao tác khác, tổng chi phí, đường sửa | Đi thử bằng tay được; không bắt mọi profile chọn cùng route |
| Tài sản | ai sở hữu vật tư và sản phẩm, record quest/runId riêng, tiêu hao, giao, hoàn lại cho NPC | Không dùng record quest như stack thường; không hoàn vật tư NPC vào túi; offline không trả xu chung |
| Kết quả | đạt bắt buộc, mục phụ, hỗ trợ, hủy, claimID bền theo actor/template, receipt theo run/action, hồ sơ minh chứng | Retry/replay không cấp lại; trợ giúp không giả thành người chơi tự làm |
| Hệ quả | prop/biến thể cảnh cá nhân, cờ NPC, đơn tiếp theo | Thấy khác ở lần trở lại, không chỉ một toast |
| Hỗ trợ | đọc lại cue, giảm động tác phản xạ, thao tác chọn-rồi-đặt | Cùng tiêu chí/công khi đạt; đủ bàn phím/cảm ứng |
| Lưu/online | checkpoint, mode/actor, revision, contentVersion | Offline giữa chừng không mất; server run không rơi sang local |

Ngân sách thử cho Q01: một cụm bếp, một bảng hợp đồng, ba bộ phương án, một bộ vật tư riêng, năm trạng thái chính cộng nhánh hỗ trợ, một sự cố cho mỗi route, bốn đoạn phản hồi cuối, ba dấu vết prop cá nhân. Các mục này nhỏ hơn đáng kể so với tạo 31 hệ nghề mới cùng lúc, nhưng đủ để người chơi cảm nhận nghề đã có chiều sâu.

## 12. Quy tắc rà nội dung trước khi nhận là “hấp dẫn”

1. Nếu bỏ mọi chữ nói về lá số, thao tác nghề vẫn phải đáng chơi. Sau đó thêm gợi ý lá số để người chơi hiểu vì sao một phương pháp được đưa lên trước.
2. Nếu hai lựa chọn dẫn đến cùng thao tác và cùng sản phẩm, gộp chúng; không dùng ba nút thoại để giả có ba cách giải.
3. Nếu chỉ một phương án luôn ít nhịp hơn, ít vật tư hơn và đạt mọi mục tiêu tốt hơn, sửa đánh đổi. Có thể phương án dễ hơn là lựa chọn nhập môn, nhưng không gọi đó là cân bằng giữa chuyên môn.
4. Nếu kết quả tốt đòi có giờ sinh/giới/ngày hợp, đổi điều kiện thành chuẩn bị hoặc thao tác học được.
5. Nếu phần thưởng là động lực duy nhất, bổ sung người sử dụng sản phẩm, phản hồi và việc tiếp nối.
6. Nếu sản phẩm không bao giờ được nhìn thấy trong thế giới 3D, nhiệm vụ chưa hoàn tất phần trình bày.
7. Nếu một lần thất bại chỉ bắt làm lại từ đầu, thêm checkpoint và bài sửa đúng khâu.
8. Nếu mở thêm nghề chỉ đổi icon của mini-game, chưa đạt mục tiêu đợt nâng cấp.
