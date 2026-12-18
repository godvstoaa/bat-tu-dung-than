# Chân Nghề — nghề theo lá số, trưởng thành bằng việc đã làm

> **Trạng thái: ĐỀ XUẤT THIẾT KẾ, chưa triển khai.** Ngày 17/11/2026. Phạm vi: hệ nghề và nhiệm vụ của game 3D Huyền Quán trong app battu.
> Tài liệu này mô tả thay đổi dự kiến; mã đang chạy vẫn có các hệ số/cổng nghề cũ. Không coi các cơ chế, màn hình, nhiệm vụ và số cân bằng dưới đây là tính năng đã có.
> Nguồn đối chiếu: cây làm việc hiện tại, kiểm mã và chạy probe Node chỉ đọc; không dùng trạng thái tài liệu cũ để suy ra trạng thái production.
> [Danh mục 31 nghề và kịch bản nhiệm vụ](GAME-NGHE-MENH-NHIEM-VU-2026-11-17.md).

## 1. Trải nghiệm cần tạo ra

Người chơi bước vào một thành phố đang cần người biết làm việc. Ban đầu họ được giao một việc nhỏ; dần có khách quay lại, người thầy giao việc khó, một sản phẩm được người khác sử dụng và một công trình còn đó khi họ trở về.

**Lá số gợi ra sở trường và cách giải quyết công việc; tay nghề, lựa chọn và quan hệ quyết định con đường người chơi đi được.**

Ví dụ: cùng một đơn cơm cho thợ mỏ, người chơi có thể tổ chức dây chuyền bốn mẻ, tự kiểm từng công đoạn, hoặc chia việc với người phụ bếp. Khác biệt nằm ở thao tác, vật liệu, thứ tự và việc phải chịu trách nhiệm. Đại Hồ nhớ lời hứa đã giữ; bếp có thêm một bảng chia suất do chính người chơi làm ra.

Ba thứ người chơi mang về sau một nhiệm vụ:

1. **Một năng lực mới:** biết kiểm mộng, tìm chứng cứ, giữ nhiệt, phân luồng hàng; không chỉ tăng XP.
2. **Một quan hệ đổi khác:** khách trở lại vì một việc cụ thể; thầy tin giao việc mà trước đó chưa giao.
3. **Một dấu vết trong thế giới:** bộ ấm trà, góc bếp, tấm biển, lối đi hay buổi diễn sử dụng sản phẩm của mình.

Không mở rộng đồng loạt 31 trò ngay. Làm sâu nghề bếp trước, sau đó nối nghề giao vận và nghề mộc thành một chuỗi cung ứng có người, hàng và câu chuyện.

## 2. Chẩn đoán từ mã hiện có

| Đã thấy trong mã | Tác động lên trải nghiệm | Quyết định thiết kế |
|---|---|---|
| `WORK` có 31 nghề: fire 6, herbs 9, wheel 8, ore 7, deliver 1; gánh nước là việc vặt riêng | Nhiều tên nghề nhưng ít cách chơi; đổi nghề thường chỉ đổi chữ/hình | Giữ ID nghề, thêm 7 nhóm thao tác; mỗi nghề có động từ và sản phẩm riêng |
| `jobs.js:16–20,149–155`: Dụng nhân lương 2; Kỵ nhân 0,5, XP 0,5, giới hạn hiệu suất 0,6, hao Tỉnh gấp đôi | Người thích một nghề có thể bị phạt trước khi bắt đầu | Hợp đồng mới định giá theo công việc và kết quả; lá số không quyết định lương hay trần năng lực |
| `jobs.js:115–118`: nghề Kỵ dừng ở Thợ | Công sức không thể vượt cổng sinh ra đã có | Bỏ cổng lá số trong hệ nghề mới; tiến cấp bằng hồ sơ việc đã hoàn thành |
| Ca cũ 8 việc, tối đa 30 phút, 3 ca/ngày; bỏ trước 4 việc mất nửa tiền và uy tín | Khó chơi một phiên ngắn; thao tác lặp không phát triển câu chuyện | Một hợp đồng gồm 2–5 bước có điểm lưu; việc ngắn và chương dài tách rõ |
| `fatequest.js:13–18,74–90`: giờ thật theo hành, phạm vi 60 m, chuỗi 7 ngày liền | Nội dung khó gặp; nghỉ chơi làm đứt tiến trình | Bảng gợi ý có đường đến; mở chương theo thành tích tích lũy, không bắt có mặt lúc 3–7 giờ sáng |
| `cuisine.js:43–46,79–108`: chất lượng gồm 20% Thực căn, học bếp cần Q≥0,70, tươi≥0,80, 3 món, thiện cảm 60 | Cổng nghề phụ thuộc mạnh vào dữ liệu lúc sinh | Đơn nhập môn độc lập cổng này; hệ học nghề mới thay tiêu chí phụ thuộc Thực căn |
| Đã có kho, độ tươi, công thức, 4 bếp trưởng, sản xuất, chợ và nơi kinh doanh | Có nền tốt để tạo đơn hàng nhiều bước | Tái dùng dữ liệu và luật kho; bổ sung trạng thái đơn hàng và bàn nghề |
| NPC chat có persona/memory, nhưng AI chỉ được đề nghị hành động đã cho phép | Có nền phản hồi cá nhân; chưa có máy trạng thái nghề phong phú | Trạng thái quyết định mọi kết quả; thoại viết sẵn đủ chơi trọn, AI chỉ diễn đạt |

**Probe đã chạy ngày 17/11:** import `WORK` cho đúng 31 nghề và các nhóm trên. `quality({score:1,fresh:1,skill:0,tc:0})=0,60`; với cookXP600 thành 0,70; với tc0,6, XP0 thành 0,72. Vì thế dời thử thách cũ sang “buổi 2” không tự giải quyết được cổng học nghề.

## 3. Vòng chơi mới

```mermaid
flowchart LR
    A[Chọn khách và lời hứa] --> B[Khảo sát yêu cầu]
    B --> C[Chọn phương pháp và vật liệu]
    C --> D[Làm việc trong cảnh 3D]
    D --> E[Kiểm sản phẩm và xử lý sự cố]
    E --> F[Giao hàng và nghe phản hồi]
    F --> G[Khách quay lại / thầy giao việc / thành phố đổi]
    G --> A
```

| Quy mô | Thời lượng mục tiêu để thử nghiệm | Nội dung | Sau khi xong |
|---|---|---|---|
| Việc ngắn | 2–4 phút chủ động | Một kỹ năng, một quyết định: sửa chân ghế, kiểm một lô trà | Tiền công theo hợp đồng, một minh chứng nhỏ |
| Đơn hàng | 10–15 phút chủ động | Một khách, 2–5 bước, 2–3 phương án, một tình huống xử lý | Sản phẩm, lời nhận xét, tiến triển nghề |
| Chương nghề | 3–5 đơn; có thể chơi nhiều buổi | Một nhân vật và vấn đề phát triển qua từng đơn | Chuyên môn, quan hệ thầy trò, tác phẩm đầu tay |
| Công trình liên nghề | Nhiều phiên tùy người chơi | Bếp → vận chuyển → mộc → chợ, từng phần có ích độc lập | Một địa điểm/công cụ/hoạt động được mở hoặc thay đổi |

Các mốc thời gian trên là mục tiêu thiết kế, chưa đo trên người chơi. Thoát game, đọc chỉ dẫn hoặc đổi ứng dụng không làm trôi “nhịp hành động” của hợp đồng.

Bảng Chiêu công mới luôn có tối đa ba đề nghị dễ hiểu: **việc đang làm**, **việc phù hợp kỹ năng muốn học**, **việc của một người quen**. Danh sách nghề đầy đủ vẫn mở được. Có thể từ chối, đổi đề nghị hoặc tiếp tục việc cũ; không mất uy tín vì không nhận lời.

## 4. Đưa lá số vào hành động

### 4.1 Năm lớp cá nhân hóa

| Tín hiệu của app | Cách dùng đề xuất | Giới hạn |
|---|---|---|
| Ngũ hành, Dụng/Hỷ | Gợi ý chất liệu, môi trường và cách chuẩn bị; ví dụ nghề bếp có cân bằng nhiệt, nước, thời điểm giao | Không quy ngũ hành thành IQ/HP, độ quý hiếm hay khả năng nghề bẩm sinh |
| Thập thần nổi bật và phụ | Sắp thứ tự các thẻ phương pháp và giải thích vì sao được gợi ý | Người chơi chọn thẻ khác ngay; mọi thẻ đều học được |
| Cách cục, điều kiện thành/bại trong lời luận | Chủ đề của một chương nghề: giữ chuẩn hay thử cách mới, tự làm hay phối hợp | Nội dung là chuyển thể game; không khẳng định đời thực sẽ xảy ra như cốt truyện |
| Đại vận/lưu niên | Một lớp đọc tùy chọn ở “Sổ đường nghề”, gợi ý chương chiêm nghiệm về chuyển hướng, học lại, bàn giao | Không khóa nội dung theo năm thật, tuổi, giới hay chiều đại vận; không chờ 10 năm |
| Lịch sử chơi | Khách, đơn và lời thầy dựa vào sản phẩm, lời hứa, phương pháp đã chọn | Có quyền thay đổi hướng; không gắn nhãn tính cách cố định từ một lựa chọn |

Tín hiệu từ lá số tạo **đề nghị có giải thích**. Lựa chọn phương pháp của người chơi mới kích hoạt luật thao tác tương ứng. Hai người cùng Dụng thần vẫn có thể nhận gợi ý khác do Thập thần, nhưng không phải chịu hai mức lương khác cho cùng chất lượng công việc.

### 4.2 Mười phương pháp có thao tác riêng

Các tên thẻ dưới đây là thiết kế game. Không phải kết luận khoa học về nghề phù hợp ngoài đời.

| Gợi ý từ Thập thần | Thẻ | Thao tác thực sự thay đổi | Đánh đổi |
|---|---|---|---|
| Chính Ấn | Sổ tay nghề | Đối chiếu mẫu, ghi một kết quả thử, dùng ghi chú để chỉnh công đoạn sau | Tốn một nhịp khảo sát; giảm chỗ cho thao tác bổ sung |
| Thiên Ấn | Thử mẫu nhỏ | Tách mẫu vật liệu, thử hai cách rồi chọn công thức làm cả lô | Tốn mẫu; phải đọc kết quả, không tự cộng chất lượng |
| Thực Thần | Hiểu người dùng | Hỏi một nhu cầu, chia sản phẩm theo nhóm khách, kiểm mức đáp ứng | Tốn công phân loại/giao; khó gom thành một lô duy nhất |
| Thương Quan | Biến thể có kiểm chứng | Thay một thành phần/quy trình nằm trong danh sách hợp lệ, làm mẫu và chứng minh đạt chuẩn | Cần bước thử; không được đổi tùy ý rồi nhận thưởng cao |
| Chính Tài | Định mức | Lập bảng đủ vật liệu, cân chia từng mẻ, kiểm phần dư | Ít nhịp để thử nghiệm; đổi kế hoạch phải cân lại |
| Thiên Tài | Ghép nguồn hàng | Ghép hai nhà cung cấp/đơn giao, chọn điểm nhận và thứ tự | Thêm công hậu cần; phải giữ đúng hai lời hứa |
| Chính Quan | Dây chuyền | Sắp thứ tự các công đoạn có phụ thuộc, kiểm tại điểm chuyển tay | Một công đoạn đổi làm phải sắp lại; không chơi bằng bấm đều vô thức |
| Thất Sát | Xử lý phát sinh | Chọn giữa sửa dụng cụ, chuyển công đoạn, dùng vật tư dự phòng khi có tín hiệu sự cố | Dùng dự phòng hữu hạn; không thưởng cho tự gây hỏng |
| Tỷ Kiên | Đôi tay đồng nghề | Giao một khâu cho NPC/bạn, kiểm giao diện hai phần sản phẩm, nghiệm thu chung | Phải kiểm điểm nối; không có người phụ thì dùng NPC đã thiết kế |
| Kiếp Tài | Điều phối công cụ | Chia dụng cụ chung giữa các khâu, mượn/trả đúng lượt, giữ kế hoạch cho cả nhóm | Bỏ lượt để nhóm làm xong; không phải cướp tài nguyên hay ép cạnh tranh |

Cấu hình đầy đủ: tối đa 2 phương pháp hoạt động cho một đơn; về sau thêm 1 kỹ thuật hỗ trợ. **Không bắt có hai thẻ mới được nhận đơn.** Q01 cho mượn ba cách A/B/C để thử miễn phí, hoàn thành minh chứng mở một thẻ: A=`dinh-muc`, B=`thu-mau`, C=`dong-nghe`. Q02 cho mượn `hieu-nguoi-dung`, mở thẻ này sau khi ghi đúng nhu cầu và giao hai lô đúng; đây là thẻ thứ hai bất kể route Q01. Người còn thiếu minh chứng Q01 vẫn chơi Q02 và luyện lại khâu thiếu. Trước khi mở đủ, hệ cho mượn đúng kỹ thuật cần cho đơn hướng dẫn, không chặn truyện. Gợi ý của lá số chỉ đánh dấu một phương án và có nút “Vì sao?”.

Hai ô phương pháp là giới hạn lựa chọn, không tự nhân đôi hiệu ứng. Trong Q01–Q03, mỗi route đã khai báo action graph và chi phí; một thẻ bổ sung chỉ dùng tại slot hỗ trợ được graph khai báo, không tự trừ nhịp hay bỏ qua công đoạn. Phối hợp tự do nhiều thẻ chỉ bật sau khi có bảng tương tác và kiểm từng tổ hợp.

Mở thẻ bằng minh chứng khác nhau: ghi một phép thử, hoàn thành một lô đúng định mức, xử lý một sự cố do nhiệm vụ đặt sẵn, nghiệm thu phần đồng đội. Không đòi hàng trăm lần bấm lại cùng một khâu.

### 4.3 Ngũ hành như vấn đề nghề

| Chủ đề | Vấn đề chơi được | Ví dụ |
|---|---|---|
| Mộc | Nuôi dưỡng, phát triển vật liệu, tính linh hoạt | Chọn thớ gỗ cho mộng chịu tải; chọn luống và cách cấp nước |
| Hỏa | Nhiệt, nhịp, sự thể hiện | Xếp thời điểm lên món; ánh sáng sân khấu làm lộ/che chi tiết nào |
| Thổ | Kết cấu, ổn định, dung chứa | Ghép chân đỡ, bố trí kho, phân tải xe |
| Kim | Chuẩn, độ chính xác, kiểm định | Cân lô hàng, kiểm niêm phong, khớp chi tiết cơ khí |
| Thủy | Dòng chảy, giao nhận, thích nghi | Chọn tuyến đò, thứ tự giao, bảo vệ kiện dễ hỏng |

Một nghề có nhiều chủ đề. Đầu bếp làm với Hỏa khi nấu, Kim khi cân chia, Thổ khi đóng gói, Thủy khi giao và Mộc khi chọn nguồn nguyên liệu. Mọi hành đều có một điểm để người chơi nhận ra mình, thay vì nghề chỉ có một nhãn hành duy nhất.

### 4.4 Kết hợp phương pháp và chương nghề

- **Sổ tay + Biến thể:** thử cải tiến từ một sai lệch đã ghi lại; hoàn thành bằng sản phẩm thử và sản phẩm cuối cùng đạt yêu cầu.
- **Hiểu khách + Định mức:** phục vụ hai nhóm nhu cầu bằng ngân sách hữu hạn; không phải cho khách giàu nhận hết phần tốt.
- **Dây chuyền + Đồng nghề:** phân việc rồi kiểm điểm bàn giao; năng lực quản lý được thể hiện bằng kế hoạch.
- **Ghép nguồn + Dự phòng:** đường giao bị đổi trong kịch bản; người chơi quyết định đổi nguồn hay đổi lịch giao.

Có thể đặt tên chương gợi văn hóa Thập thần như “Thực sinh Tài” khi thích hợp, nhưng phải ghi đó là tên chuyển thể. Không suy ra một cấu trúc chuyên môn của lá số chỉ vì thấy hai thần cùng xuất hiện; muốn giải thích mệnh lý phải dùng kết quả engine có căn cứ riêng.

### 4.5 Dữ liệu thiếu và sự khác nhau giữa trường phái

`dominant-god.js:43–52` có đọc trụ giờ; `career-star.js:47–54` cũng vậy. `chart.js:865` thay giờ thiếu bằng 12 để tính được. **Kết quả tính được không có nghĩa đã biết giờ sinh.**

Probe hư cấu, cùng 15/06/1990, phút 30, tham số `nam`, năm tham chiếu 2026: giờ 0/4/8/16/20 cho Thương Quan đứng đầu; giờ 12 và `null` cho Thất Sát đứng đầu. Chỉ là kiểm phụ thuộc của hàm, không phải thử nghiệm về con người.

Thiết kế xử lý:

- Có giờ: giải thích theo trường phái và phiên bản đã chọn; không gắn phần trăm “độ chắc chắn” tự tạo.
- Không biết giờ: mặc định chọn phương pháp bằng sở thích trong game; gợi ý theo lá số gắn “thiếu giờ sinh”, không giả vờ giờ Ngọ là thật.
- Không nhập ngày sinh: được chọn đủ nghề, thẻ và toàn bộ cốt truyện.
- Đổi giờ/trường phái: cập nhật lời gợi ý cho đơn tiếp theo; không tước kỹ năng, quan hệ, sản phẩm hay bậc đã kiếm được.
- Đơn đang chạy ghim phiên bản nội dung, phương pháp, góc tiếp cận và biến thể đã chọn; cập nhật app không đổi luật giữa chừng.

### 4.6 Ba hồ sơ chạy thật qua engine, cùng chọn nghề bếp

Đây là đầu vào hư cấu để kiểm thiết kế. Probe chạy `analyze(y,m,d,h,mm,'nam',2026,{school:'ditian'})` rồi `dominantGod(R)` ngày 17/11/2026. Tham số `nam` chỉ giúp tái lập phép tính; không dùng để phân quyền nghề.

| Hồ sơ giả lập | Kết quả engine quan sát được | Chuyển thể đề xuất trong nghề bếp |
|---|---|---|
| B · 11/03/1987 08:15 | Nhật can Kỷ; Dụng Mộc, Hỷ Thủy; Thất Sát nổi bật, Kiếp Tài phụ; Thất Sát cách | Gợi ý phân công công cụ và phương án dự phòng. Q01 đưa cách C lên trước; về sau đề nghị đơn có điểm bàn giao và một phát sinh đã báo dấu hiệu |
| C · 22/09/1995 19:00 | Nhật can Bính; Dụng Mộc, Hỷ Thủy; Chính Ấn nổi bật, Thực Thần phụ; Chính Tài cách | Gợi ý ghi mẻ mẫu và hỏi nhu cầu người ăn. Q01 đưa B lên trước; Q02 đề nghị kiểm hai lô theo phiếu khách |
| D · 05/02/2000 06:45 | Nhật can Quý; Dụng Kim, Hỷ Thổ; Chính Quan nổi bật, Thực Thần phụ; Chính Quan cách | Gợi ý chuỗi công đoạn và trình tự phục vụ. Q01 đưa A lên trước; về sau đề nghị tổ chức bếp cho nhiều nhóm khách |

B và C có **cùng Dụng/Hỷ** nhưng gợi ý phương pháp khác. C có Thập thần nổi bật Chính Ấn nhưng cách cục Chính Tài: hai tín hiệu là hai phép đọc khác nhau, không ép thành một “class” duy nhất. Những hành động và câu chuyện trong cột cuối chưa có trong engine; chúng là thiết kế game ở đây.

Ở mức đầy đủ, cá nhân hóa phải đi xa hơn việc sắp ba thẻ. Sau khi người chơi chọn hoặc đổi đề nghị, chương nghề ghim một **góc tiếp cận**: người phụ cần phối hợp, khách cần được hiểu, hoặc bếp cần tổ chức. Góc tiếp cận chọn một biến thể đã viết sẵn với bằng chứng, thao tác phụ và lời hứa khác nhau; nó không đổi tiền cơ bản, độ khó bí mật hoặc điều kiện xem kết truyện. Người không cung cấp lá số tự chọn cùng tập góc tiếp cận.

Ví dụ Q03 có cùng lỗi khe gió nhưng ba điểm bắt đầu: hồ sơ B nhận trách nhiệm giữ đơn đang làm và phân công nồi dự phòng; C nhận hai tờ ghi mẻ để thử đối chiếu; D nhận sơ đồ thứ tự nồi để lập lại ca. Sau bước đầu, cả ba được xem đủ chứng cứ và có thể đổi cách giải. Không khóa một manh mối quyết định chỉ cho một lá số.

**Mẫu giải thích trong game:** “Bát Tự đang gợi ý cách học qua ghi chép và quan sát nhu cầu. Ở đơn này, bạn có thể thử mẻ đầu rồi chỉnh ba mẻ sau. Bạn vẫn được chọn chia phần trước hoặc làm cùng người phụ.” Nút đi kèm: “Chọn cách này” · “Xem cách khác” · “Vì sao?”. Không chép nguyên những câu phán nghề trong `career-star.profile` vào lời NPC.

## 5. Đường nghề dài hạn

### 5.1 Hai trục phát triển

**Tay nghề sản xuất** trả lời “làm món/sản phẩm này tốt tới đâu”; **hồ sơ nghề** trả lời “đã nhận và làm trọn những trách nhiệm nào”. XP là dữ liệu hỗ trợ; mở vai trò không chỉ là cày đủ điểm.

| Mốc đề xuất | Bằng chứng cần có | Việc mới được làm |
|---|---|---|
| Thử nghề | Hoàn thành một đơn có hướng dẫn; có thể cần sửa lại | Chọn việc ngắn và thử một phương pháp khác |
| Học việc được tin | Một lô đúng yêu cầu + một lần tự kiểm + một lần sửa có hướng dẫn | Đơn tự chọn; dùng bàn nghề đầy đủ |
| Thợ độc lập | Ba mẫu sản phẩm/đơn khác điều kiện; biết báo đổi cam kết khi thiếu vật tư | Chọn vật liệu, báo giá theo bảng luật, khách quay lại |
| Thợ có tên | Tác phẩm được sử dụng trong cảnh + đơn nhiều bước + phản hồi của khách | Chọn chuyên môn; ký tên tác phẩm; kết nối nghề khác |
| Dẫn việc | Lập kế hoạch cho NPC/bạn, kiểm bàn giao, hoàn thành công trình nhỏ | Điều hành nhóm hoặc phục vụ khách lớn |
| Truyền nghề | Dạy NPC học việc làm được một phần, có chứng cứ tiến bộ | Mở xưởng/lớp nghề, bộ sưu tập tác phẩm, chương thầy trò |

Các vai trò mới không tự ghi đè bậc `RANKS` cũ. Cần migration riêng ở giai đoạn tích hợp: giữ XP, uy tín, đồ đệ và bí truyền đã sở hữu; người cũ được công nhận nền tảng, chỉ làm nhiệm vụ chuyển tiếp để học thao tác mới. Không chứng nhận “đã giải một câu chuyện” từ XP tổng.

### 5.2 Ba hướng thành công ngang giá trị

- **Nghệ nhân:** ít đơn hơn, sản phẩm có dấu ấn, thách thức về thiết kế và kiểm định.
- **Chủ xưởng/quán:** nguồn vật liệu, thực đơn/danh mục, bố trí sản xuất và quan hệ khách; giá trị ở tổ chức.
- **Người truyền nghề/phục vụ cộng đồng:** dạy người phụ, sửa công cụ chung, nhận việc liên nghề; có tiền công tương xứng, không bắt sống bằng huy hiệu.

Được đổi hướng mà giữ tay nghề. Chọn một hướng không khóa hai hướng kia vĩnh viễn; một đơn chỉ trang bị bộ phương pháp hữu hạn.

### 5.3 Thầy và khách có ký ức cụ thể

Mỗi quan hệ có vài sự kiện có nghĩa: `kept-promise`, `reported-shortage`, `repaired-own-work`, `checked-helper-output`, `delivered-preferred-variant`. Đây là cờ do luật nhiệm vụ ghi, không suy đoán đạo đức con người.

Ví dụ lời Đại Hồ ở lần gặp tiếp:

- “Lần trước con chia phần trước khi nhóm bếp. Hôm nay thử lo thêm phần cho đội giao hàng nhé.”
- “Ta nhớ con báo thiếu hộp trước khi xe chạy. Bữa này ta để sẵn một giá hộp để con tự kiểm.”

Mỗi chương chỉ giữ số sự kiện hữu hạn có phiên bản; không tích lũy vô hạn toàn bộ chat. Lời từ chối không làm giảm thiện cảm. Hệ quả không thuận có nhiệm vụ sửa chữa; không biến một lỗi nhỏ thành NPC ghét vĩnh viễn.

## 6. Nội dung có tác giả và đơn hàng tái chơi

**Khuyến nghị: chương quan trọng viết tay, việc thường được lắp từ các phần đã kiểm.**

Chương viết tay đặt nhân vật, mâu thuẫn, lời hứa và bước ngoặt. Đơn tái chơi thay nhu cầu, nguồn vật liệu, dụng cụ và tình trạng giao nhận trong giới hạn đã thiết kế. Không nhờ LLM sinh luật, tên vật phẩm tùy ý hoặc phần thưởng.

Mỗi mẫu đơn phải có:

- Khách cụ thể, mục đích sử dụng, tiêu chí đạt bắt buộc và tiêu chí thêm có thể chọn.
- Nguyên liệu/dụng cụ có thể lấy được; tối thiểu hai cách giải từ trạng thái hiện tại.
- Một lựa chọn sớm ảnh hưởng bước sau; một điểm để tự kiểm trước khi giao.
- Một sự cố tối đa ở đơn đầu; công bố dấu hiệu trước, không tung tai nạn theo lá số.
- Hệ quả thành công, hệ quả chưa trọn và cách khắc phục; tiền công, chi phí, vật phẩm thuộc ai được ghi trước khi nhận.
- Dấu vết 3D và lời NPC lần sau; checkpoint; trạng thái khi mất mạng/thoát; khóa chống nhận thưởng lặp.

Bộ chọn đơn kiểm khả năng hoàn thành trước khi đưa ra. Không tạo nguyên liệu chưa mở, yêu cầu đồng đội khi chơi một mình, đi qua vùng chưa tới được, hoặc chuyên môn người chơi chưa từng được học. Nếu không có tổ hợp hợp lệ, dùng một đơn viết tay dự phòng.

Chống nhàm bằng **khác quyết định**, không chỉ khác số lượng: đơn kế tiếp cần đổi ít nhất một ràng buộc làm phương án tối ưu thay đổi. “Giao 12” thành “giao 14” không tính là nhiệm vụ mới. Đơn đã làm gần đây được giảm ưu tiên; người chơi vẫn chọn lại để luyện.

## 7. Phiên đầu: Bữa cơm trước chuyến xe

Kịch bản đầy đủ, sơ đồ trạng thái, ba cách giải và lỗi hồi phục nằm trong [tập nhiệm vụ](GAME-NGHE-MENH-NHIEM-VU-2026-11-17.md). Những quyết định chốt:

- 12 suất = 4 mẻ `com_tho_mo`; đối chiếu công thức thật: **8 gạo + 4 thịt lợn + 4 muối**.
- Đại Hồ giao một **đơn tập sự riêng**, không yêu cầu vào ca Guild hay trở thành đồ đệ trước.
- Người cho việc cấp một hòm vật tư chỉ dùng cho đơn; sản phẩm và vật tư thừa trong hòm không bán, ăn hay chuyển ra chợ được. Record dạng `quest-material`/`quest-output` có `runId`, mã công thức tham chiếu và lượng; không phải stack `p.inv` dù tham chiếu cùng `gao` hay `com_tho_mo`. Không có hàm chuyển tự do record này thành hàng thường. Biên chợ/tiệm/ăn/kho từ chối payload namespace quest; chỉ CareerEngine được tiêu/thu hồi record của đúng run. Thưởng riêng nếu có phải đi qua danh sách cho phép và biên nhận chốt, không sao chép vật tư thừa sang túi.
- Ba hướng đều có thể hoàn thành ở kỹ năng 0: chia định mức, thử mẫu, hoặc phối hợp với NPC phụ bếp. Không hướng nào cần thiện cảm/đồ hiếm từ trước.
- Không bắt đi từ mỏ đến các đầu thành trong phiên đầu. Vật tư và người phụ ở cụm bếp đã bố trí; nhà cung cấp ở xa trở thành nhiệm vụ sau.
- “Xe chờ” là nhịp công việc sau khi nhận; không đếm giây đời thực. Thăm cảnh, đọc hoặc nghỉ không tiêu nhịp.
- Mỗi công đoạn có một hành động trong cảnh: kiểm hòm, chia bát, chọn nồi, cân phần, xếp hộp. Bảng phụ giúp lập kế hoạch, không thay cả trò chơi bằng danh sách nút.
- Nấu không gọi nguyên trạng `cook()` để tránh ghi thử thách/XP cũ ngoài ý muốn. Bộ mô phỏng đơn mới dùng bản công thức đã ghim và kho riêng.
- Đạt cơ bản dựa trên đủ suất, đúng thành phần, hoàn thành công đoạn và kiểm trước giao. Không phụ thuộc Thực căn; không yêu cầu Q≥0,70 của hệ cũ.
- Thiếu thời gian/đồ: Đại Hồ dùng phần dự phòng cho người chưa được phục vụ, người chơi làm một đơn sửa sau. Không ép xem cảnh thợ đói để trừng phạt người mới.
- Kết thúc nhìn thấy: thợ nhận hộp, bảng chia suất hoặc giá hộp của mình xuất hiện ở bếp; lần sau Đại Hồ nhắc một việc đã làm.

### 7.1 Gỡ cổng bếp ở giai đoạn tích hợp

Không để bản mới mở đầu dễ rồi mắc lại cổng cũ ở buổi sau. Khi nghề bếp v2 bắt đầu có thưởng kinh tế thật trong game, phải thay đồng thời phần học nghề liên quan.

**Chuyển luật theo một nghề, có phiên bản:** khi bật `bep` v2 cho tài khoản, Guild ngừng nhận ca `bep` mới của tài khoản đó; ca đã nhận chốt theo policy đã ghim trước đó, rồi mới nhận hợp đồng bếp mới. Lương/claim cũ giữ quyền nhận, không chuyển thành thưởng của Economy. Việc bếp ngắn có ở bảng nghề mới với giá không phụ thuộc lá số. Như vậy có một luật trả công cho việc bếp mới, không để cùng một nghề vừa treo quảng cáo công bằng vừa tiếp tục tuyển ca nhân/chia lương theo Kỵ. Nghề chưa chuyển vẫn ghi rõ đang dùng luật cũ; không tuyên bố toàn bộ game đã bỏ cap khi mới triển khai bếp.

Đề xuất chất lượng sản phẩm v2 để thử cân bằng:

`Qv2 = 0,45 × thao_tác + 0,25 × độ_tươi + 0,20 × chuẩn_bị + 0,10 × tay_nghề`

Mọi thành phần nằm trong [0,1], không có dữ liệu lá số. `chuẩn_bị` lấy từ các yêu cầu kiểm được của công thức; `thao_tác` có cả chế độ thường và chế độ hỗ trợ tương đương. Với kỹ năng 0, thao tác 0,75, tươi 0,85, chuẩn bị 0,8, Qv2=0,71: cổng 0,70 có thể đạt bằng việc làm, không cần chờ 600 XP. Đây là tính khả thi số học; độ vui và độ khó còn phải đo.

Học bếp dùng ba món thử khác nhau + ba minh chứng hướng dẫn, bỏ nhân ba thiện cảm theo Thực căn và bỏ việc phải chào mỗi ngày để đủ điểm. Đồ đệ NPC cho truyện cá nhân không bị trần 20 người chung; chỗ quản sự/xưởng chung là cơ chế khác, dành giai đoạn nhiều người.

Bí truyền đã mở được giữ. Người đang có 2/3 món thử giữ hai món đã đạt từ hồ sơ Economy; chỉ làm món còn thiếu theo tiêu chí mới, không bị đặt lại. Thiện cảm cũ giữ để kể chuyện; không là nghĩa vụ phải chào đủ ngày. `trialCheck` cũ không được gọi ngầm từ mẻ Q01–Q03; minh chứng nghề mới được cấp từ máy trạng thái.

Món trong kho cũ giữ `q` và cách sử dụng cũ; món thương mại mới về sau có `qualityPolicy:2`. Không viết lại giá trị cả kho. **Policy là một phần của định danh chồng hàng:** merge/take/kho tiệm/lô chợ phải giữ và phân biệt policy, không gộp hai chồng khác policy dù ID/q trùng nhau. Giá/ăn/chấm nhiệm vụ đọc đúng policy; không lấy trung bình hai thang chất lượng. Giai đoạn B1 chỉ có vật tư/sản phẩm của NPC trong đơn, không đưa Qv2 ra túi thường; cổng này thuộc B2 trước khi bật bán sản phẩm.

**Ranh giới độ tươi:** vật tư cấp cho đơn NPC dùng đồng hồ nhịp trong kho riêng, không đi qua `INV.rot`. Sản phẩm bàn giao bị tiêu khỏi đơn, không nhận lại vào túi. Nếu một chương tặng món ăn riêng, món đó được tạo đúng một lần trong transaction thưởng, có timestamp server tại thời điểm nhận và từ đó hỏng theo luật kho thường; UI nói rõ món trong túi vẫn hỏng ngoài đời. Không có cơ chế đem đồ sắp hỏng vào đơn NPC rồi lấy ra tươi lại.

Loại đơn người chơi bán sản phẩm ở B2 được nghiệm thu **một lần tại giao hàng**: hàng vẫn trong túi với timestamp/độ tươi thật, server chọn và tiêu đúng chồng khi chốt. Không nhận vật tư của người chơi vào một kho pause rồi trả lại; không reset timestamp khi nhận/hủy đơn. Cam kết pause áp dụng cốt truyện và nhịp, không bảo quản vô thời hạn hàng thương mại. Đơn nhiều bước có vật tư dễ hỏng ở B1 luôn dùng hòm NPC; chế tác thương mại nhiều bước không được bật trước khi có đặc tả riêng.

CookXP cũ 100/400/1200 vẫn là dữ liệu nghề bếp có thật, nhưng không dùng để hứa “buổi 2 đã là thầy”. Một mẻ hạng 2 hiện cho 10 XP: 100/400/1200 tương đương 10/40/120 mẻ từ 0. Mốc câu chuyện và trách nhiệm được thiết kế riêng; cân lại yêu cầu XP ở đợt cân bằng thay vì giấu cày lặp trong nhiệm vụ.

## 8. Thành phố và nghề kết nối nhau

Chuỗi đầu nên là **bếp mỏ → hộp giữ cơm → dịch trạm → bữa cơm ở điểm giao**. Một nghề không trở thành kho nguyên liệu vô hồn của nghề khác.

- Đầu bếp chọn nhu cầu/khẩu phần, tạo đơn đóng hộp.
- Thợ mộc chọn kết cấu hộp giữ được phần ăn và chịu đường đi; có bài tự kiểm.
- Người giao vận chọn cách xếp và tuyến giao; nhìn thấy khác biệt giữa hai loại hộp.
- Thợ mỏ phản hồi hộp dễ mở/khó mở hoặc suất cuối còn ấm; phản hồi mở đơn cải tiến.

**Giai đoạn đầu, thay đổi cảnh là của tiến trình cá nhân.** Người khác không tự bị đổi bản đồ/vật cản. Khi làm công trình chung ở giai đoạn sau, máy chủ quản lý cột mốc đóng góp và phiên bản cảnh; chỉ công bố thay đổi khi mốc đã được chốt. Không coi cờ local là chứng cứ xây cầu cho cả server.

Người chơi đơn có NPC đảm nhiệm nghề còn lại, với chi phí hoặc công chuẩn bị đã ghi. Co-op giúp trao đổi và phối hợp; không là điều kiện để xem kết chuyện hay thăng nghề.

## 9. Giao diện trong game 3D

### 9.1 Sổ nghề

Một thẻ đang làm hiển thị: **khách cần gì → đang ở bước nào → quyết định kế tiếp → đường tới chỗ làm**. Cạnh đó là dấu ấn nghề: sản phẩm đã giao, lời khách, phương pháp đang luyện.

Không dồn mười thần, ngũ hành, bảng XP, công thức thưởng vào màn đầu. Mặt thẻ viết “Thử một mẫu trước khi làm cả lô”; phần “Vì sao gợi ý?” mới mở giải thích Bát Tự ngắn, có đường xem phân tích đầy đủ tại app.

### 9.2 Bàn nghề

- Camera chuyển nhẹ tới bàn làm việc đang ở trong cảnh; vẫn thấy NPC, vật liệu và sản phẩm.
- Mỗi công đoạn là tối đa vài vật tương tác, có cue chữ/hình/âm; không chỉ dựa màu hoặc nhạc.
- Bàn phím có chọn vật/đặt vật/hoàn tác một thao tác chưa xác nhận. Cảm ứng có nút chọn rồi đặt thay cho kéo-thả bắt buộc.
- Có chế độ nhịp chậm hoặc theo bước cho thao tác phản xạ; cùng tiêu chí chất lượng và phần thưởng khi đáp ứng yêu cầu tương đương. Không dùng heuristic “nhịp quá đều” của ca cũ để phạt chế độ này.
- Duy trì HUD tối đa một mục tiêu chính và một mục phụ. Nút chính ≥44 px; nghiệm thu ở 360/375/390 px và màn desktop.
- Kết quả giao hàng chỉ có 3 điều: việc đã đạt, một lựa chọn tạo khác biệt, bước tiếp có thể chọn.

Mọi nghiệm thu luồng chính dùng `/game.html` trong cảnh 3D. Không bàn giao `?2d` hay lấy ảnh bảng phẳng làm bằng chứng hoàn thiện trải nghiệm nghề 3D.

## 10. Tiền công, vật phẩm và động lực chơi lại

### 10.1 Cách trả công đề xuất

Đơn hiển thị **tiền công cơ bản**, chi phí vật liệu do ai chịu, thưởng tùy chọn và quyền sở hữu thành phẩm trước khi nhận. Không nhân lương theo lá số. Cùng tiêu chí đạt thì cùng công; phương án có thêm vật tư cần ghi rõ bù vật tư hay giảm lợi nhuận.

Tách hai loại hợp đồng:

- **Làm thuê:** NPC sở hữu vật tư/thành phẩm, người chơi nhận công. Không vừa lĩnh công vừa bán lại cả lô đã bàn giao.
- **Bán sản phẩm:** người chơi sở hữu vật tư, giao lượng cụ thể và nhận tiền mua; không thêm một lần trả công thuê trùng cho cùng phần hàng.

Thưởng chương đầu thiên về kỹ thuật, khách mới, thiết kế dụng cụ và trang trí. Tiền chỉ trả một lần cho cột mốc đã định danh. Trong B1, Q01–Q03 mỗi template có tối đa một claim tiền cho mỗi tài khoản; đổi variant, replay, reset hồ sơ local hay xin sửa không tạo claim mới. Biên nhận của lần đầu được giữ; replay có nhãn “Luyện nghề — không trả thêm tiền/vật phẩm”, vẫn xem được biến thể và hoàn thiện minh chứng kỹ năng còn thiếu một lần.

Đơn lặp có tiền thuộc B2, không tự mở bằng client xin `runId` mới. Mỗi đơn phải có `workOrderId` do server cấp từ nhu cầu mua có ngân sách, số lượng hàng và suất nhận hữu hạn; tiền được dành trong kho cùng transaction nhận đơn, rồi trả một lần khi giao hoặc hoàn lại quỹ khi hủy. Khách không mua hai lần cùng phần hàng. Nếu chưa có ngân sách/cơ chế lưu receipt đủ thì chỉ cho luyện, không sinh tiền vô hạn theo template. Mức công/đơn và số đơn chưa chốt; B2 phải có bảng cân bằng và kiểm cạnh tranh trước triển khai.

Không chép thưởng `fatequest` 240–480 đồng vào các đơn 10 phút: đó là một quy mô nguồn tiền khác. Trước khi bật thưởng, cần mô phỏng tiền vào/ra theo phút chủ động, bậc, nguyên liệu và chi phí sống. Mọi mức tiền mới giữ ở trạng thái chưa chốt.

### 10.2 Chơi lại vì điều gì

- Khách trở lại với một yêu cầu mới dựa trên kết quả trước.
- Dụng cụ làm thay đổi một thao tác, như giá chia suất hoặc bàn kiểm mộng; không chỉ +10%.
- Sưu tập sản phẩm có ứng dụng trong nhà/quán/bếp.
- Thử một cách giải khác và xem công việc tiếp theo đổi ra sao.
- Dạy người phụ làm đúng một khâu để mở công việc phức tạp hơn.

Không cần streak phạt nghỉ, hộp ngẫu nhiên, trả tiền mua nghề hợp mệnh hoặc bán “đổi vận” để vượt cổng. Chương mở giữ nguyên cho tới khi người chơi muốn làm.

## 11. Ranh giới dữ liệu và kiến trúc dự kiến

### 11.1 Adapter lá số ở máy

Tạo adapter thuần dự kiến `career-profile.js`, nhận `R`, chất lượng đầu vào và cấu hình trường phái do caller truyền. Tái dùng `dominantGod()` cho trọng số, không parse câu văn `profile/advice` của `analyzeCareerStar()` để điều khiển game.

- Chuẩn hóa Dụng từ `R.yong.primary`, Hỷ từ `R.yong.xi`; không mặc định `secondary` là Hỷ. Probe có trường hợp `secondary='木'` trong khi `xi='金'`.
- Ghi phiên bản adapter, định danh bản engine và trường phái đã truyền vào `analyze`; không giả định `R.pattern.school` có vì probe trả thiếu trường này.
- Kết quả nhỏ trên máy: danh sách methodID được gợi ý, reasonCode để mở giải thích, `hourStatus: known | unknown | unprovided` và motif tùy chọn. Enum này không chứa số giờ/phút.
- Profile gợi ý ở bộ nhớ hoặc partition chỉ-máy tách khỏi blob cloud; không đặt raw `R`, ngày sinh hay trường `hour`/`minute` rời trong `careerV1`. Bộ lọc `scrubBirth` hiện hữu không phải schema allowlist cho tính năng mới.
- Không lưu toàn bộ `R` vào state/cloud; không gửi ngày giờ sinh, bốn trụ, bảng thần hoặc hash ngày sinh lên máy chủ/LLM.
- Máy chủ chỉ nhận methodID/góc tiếp cận người chơi đã chọn và dữ liệu hành động hợp lệ; không nhận lý do suy từ lá số. Vì mọi method đều có đường mở như nhau, không cần xác minh ngày sinh để trả công.
- Một khối “Bát Tự gợi ý” không phải dữ liệu xác thực quyền nhận thưởng. Sửa giờ sinh không cấp vật phẩm/thẻ/XP mới.

### 11.2 Một nơi quyết định kết quả kinh tế

Đề xuất phần nghề mới chạy qua một engine thuần bên trong **Economy DO đang có**, nơi đã sở hữu kho/ví chợ. Hợp đồng của một người, kho vật tư riêng của đơn, tiến trình nghề mới và biên nhận thưởng được chốt tại cùng authority. Guild giữ ca/chỗ và dữ liệu cũ; không bắt một lần giao món phải ghi nguyên tử qua Guild DO và Economy DO.

Phần lưu đề xuất `careerV1`: phiên bản schema/content, hồ sơ minh chứng nghề, method mở, quan hệ theo cờ, một đơn đang làm, mốc đã nhận. Bản chính của tiến trình có thưởng ở máy chủ; bản client là cache để hiển thị. Các opcode nhận/chốt thưởng server cần đăng nhập, danh tính lấy từ attachment/session do server xác thực; khách dùng chế độ luyện local, không tự truyền actor để nhận thưởng. Tài liệu này chưa tạo schema hay opcode.

Một đơn cần: `runId`, `templateId`, `contentVersion`, `angleId`, `variantId`, `mode`, `actor`, `revision`, bước hiện tại, phương pháp đã chọn, kế hoạch, vật tư thuộc đơn, sản phẩm, nhịp đã dùng, các cờ cần thiết, trạng thái chốt và biên nhận. Thời điểm hệ thống không thay thế nhịp công việc. Góc tiếp cận/biến thể được chọn trong tập hợp lệ rồi ghim lúc nhận; không đổi theo chart recalculation giữa đơn.

Mỗi lệnh có ID duy nhất, revision kỳ vọng, loại hành động và payload đã kiểm. Máy chủ dựng kết quả từ luật, không nhận một cờ `completed:true` hay điểm do client tự đặt rồi cấp tiền. Tra receipt `career:{actor}:{runId}:{actionId}` trước khi áp revision: cùng ID và cùng nội dung trả kết quả cũ, cùng ID khác payload trả `action_mismatch`. Receipt ghi nguyên tử với run, kho thuộc đơn và thay đổi ví trong `storage.transaction`, chỉ dùng đối tượng `txn` của transaction. Callback có thể chạy lại nên không chứa RPC, phát sự kiện mạng hoặc side effect ngoài kho; gửi phản hồi sau commit.

Biên nhận bền là quyền quyết định đã trả thưởng; `p.ops` tối đa 60 dòng nếu được dùng chỉ là sổ hiển thị/lớp phụ, không đủ để chặn replay. Sau khi đơn đóng giữ tối thiểu một tombstone theo run và claim mốc đã trả; không xóa nhận diện rồi cho nhận lại. Trong B1 chỉ có số chương hữu hạn, mỗi run giới hạn số action và một lệnh chờ; gặp trần lưu không mở run mới, không xóa receipt để giải phóng. B2 cần chính sách lưu/compact có phiên bản trước khi bật đơn lặp có tiền. Không dùng hoặc xóa trần receipt chuyển xu hiện tại.

Revision lỗi trả dạng dữ liệu `{ok:false, err:'career_conflict', snapshot}` để client tải lại; không throw lỗi nghiệp vụ vào catch chung của Economy. Các mã riêng cần có: `action_mismatch`, `run_closed`, `wrong_mode`, `content_unavailable`, `career_capacity`. Kết quả xung đột không tiêu vật tư, nhịp hoặc trả công.

**Chưa tuyên bố chống gian tuyệt đối:** vị trí hay trace gửi từ client chưa chứng minh thao tác người thật. Đợt đầu không dùng quest để làm đường chuyển tài sản giữa người chơi; không coi hàng đợi FIFO theo actor hiện tại là khóa giao dịch đa bên.

### 11.3 Offline, mất mạng, thay bản mây

- Chọn chơi offline bắt đầu đơn trong partition `career-local`, có đủ truyện, bàn nghề, minh chứng và dấu vết cá nhân; **không trả xu có thể chuyển đổi**. Không ghi vào `hq-econ-v1`, `life.xu`, túi thường hoặc ví chợ. Nếu cần mô phỏng ngân sách chỉ dùng điểm thử nghiệm không thể trao đổi nằm trong run, không gọi `tx('withdraw'|'deposit')` cho điểm này. Các phương pháp/mốc offline chỉ có hiệu lực ở hồ sơ local; lên online chơi/nhận chứng nhận theo authority server riêng.
- Quy tắc trên ngăn đường chuyển thưởng nghề mới vào ví cũ bằng cách không tạo xu/vật phẩm chung từ đầu. Không tuyên bố đã giải quyết việc người dùng tự sửa localStorage hay thay toàn bộ cơ chế nạp xu cũ; đó là phạm vi khác.
- Đơn server mất mạng giữ tại checkpoint đã được xác nhận; UI cho xem, đọc, luyện nháp không thưởng. Gửi lại lệnh đang chờ với cùng ID; không tự tiếp tục chốt sang kho local.
- Chế độ nháp là bản sao chỉ trong bộ nhớ, không thể sinh cờ hoàn thành hay làm nguồn để đồng bộ.
- Thoát/đổi thiết bị không mất hợp đồng server. Client cũ có revision thấp phải lấy snapshot; không last-write-wins cho tiến trình đã trả thưởng.
- Đơn bỏ dở thu hồi vật tư thuộc NPC/đơn và ghi kết thúc; không xoá receipt chốt. Phát lại chương để xem chuyện không trả lại thưởng mốc.
- Hợp đồng mới không áp dụng phạt nghỉ/đồng hồ ca cũ. Không đổi ca đang làm thành career run, không chuyển tiền/claim Guild sang Economy. Khi bật nghề v2, server ghi trạng thái chuyển nghề có phiên bản và Guild chặn ca mới của nghề ấy, kể cả client cũ; sau đó chờ ca đã mở kết thúc. Chỉ cấp quyền nhận run mới sau xác nhận ca cũ đã đóng. Nếu bước chuyển chưa rõ kết quả thì giữ chờ và retry cùng phiên bản; không cấp quyền từ một lần đọc không còn ca rồi giả định sẽ không có ca mới. Đây là cổng chuyển quyền một chiều có retry, không giao dịch chuyển tiền xuyên DO. Lương cũ chưa nhận vẫn nhận qua đường cũ; action của run mới không được gửi sang Guild để lĩnh thêm.

### 11.4 Hồi phục khi cập nhật nội dung

Ghim `contentVersion` trong đơn. Giữ handler cho đơn đang chạy hoặc hủy theo luật có bồi hoàn vật tư người chơi sở hữu đã được chứng minh. Không đọc lại một graph mới giữa đơn cũ. Invalid/unknown state được đưa về màn khôi phục có dữ liệu giữ nguyên; không xóa trắng để mở lại quà tân thủ.

Sản phẩm/điểm truyện offline không phải chứng cứ tài sản online. Tiến trình nền việc làm (skill/rep/bậc) lấy snapshot do Guild xác nhận; tiến trình bếp (`cookXp`, món thử, thiện cảm, đồ đệ, bí truyền) lấy hồ sơ tài khoản trong Economy DO. Không lấy cookXP từ client/local làm chứng cứ server. Ghi marker migration theo account/version; import chỉ công nhận nền tảng/đường học, không tạo tiền, hàng hoặc phần thưởng chương. Phần truyện mới chỉ công nhận cột mốc thực sự có chứng cứ; người có món thử cũ được giữ món đó, thiếu món nào bổ sung món ấy.

## 12. Gói triển khai đề nghị

| Giai đoạn | Phạm vi cụ thể | Đầu ra nghiệm thu |
|---|---|---|
| A — Chứng minh vòng chơi | Một cụm bếp 3D, Đại Hồ, Q01, ba cách giải, vật tư riêng, lưu/resume local, thoại viết tay; chưa đưa thưởng vào chợ thật | Người mới chơi xong, hiểu đánh đổi và muốn thử cách khác |
| B1 — Ba đơn bếp có tiến trình | Q01–Q03 với bảng state/route/chi phí/hồi phục; Q03 có 3 đoạn mở đầu theo góc tiếp cận; adapter, bộ thẻ mượn/mở, CareerEngine trong Economy, receipt, chuyển luật bếp và giữ tiến trình cũ | Chơi được ba đơn khác nhau, giải thích lá số có căn cứ, lưu/nhận thưởng mốc một lần; chưa hứa hoàn thành cả đường bếp trưởng |
| B2 — Hoàn thành chương và sản xuất | Viết graph đầy đủ cho đơn 4/5 của chương bếp; hoàn thiện học nghề/bí truyền v2, vận hành hàng thương mại có policy, ngân sách đơn lặp và công cụ biên tập | Có đường sản phẩm mang tên, học tiếp được bằng thao tác; chỉ bật sau đặc tả chi tiết và cân bằng |
| C — Ba nghề nối nhau | Phu dịch trạm + mộc, hộp cơm/giao hàng/công trình, NPC thay đồng đội; adapter cho động từ nghề mới | Kết quả của một nghề làm thay đổi bài toán của nghề kia |
| D — Mở rộng có chọn lọc | Bổ sung những nhóm thao tác đã chứng minh; ưu tiên nghề theo lượng người tự chọn | 31 nghề dùng nền chung nhưng có sản phẩm và quyết định khác |
| E — Nghề cộng đồng | Công trình chung, đóng góp có server xác nhận, xưởng/bạn học; xử lý giao dịch đa bên riêng | Thay đổi cảnh chung không mất đồng bộ hoặc trả thưởng hai lần |

Đừng đưa đủ 10 thẻ, 31 bộ hoạt ảnh, nhà hàng nhiều người và toàn bộ Đại Vận vào A. A có thể dùng một thẻ được gợi ý từ hồ sơ giả/tự chọn; chỉ nối dữ liệu chart khi kỹ thuật chơi đã có ý nghĩa.

**Số lượng biên tập dự kiến, không phải nội dung đã có:** tập kèm theo có 31 hướng nghề, 8 nhiệm vụ mẫu và một chương bếp 5 đơn. A làm Q01 với 3 route. B1 thêm Q02 (2 route), Q03 (3 đoạn mở đầu hội tụ × 2 cách giải), không nhân 3 biến thể cho toàn bộ 8 quest. Cần kiểm đủ 6 tổ hợp mở đầu/cách giải Q03. Ngân sách B1: 3 graph nhiệm vụ, 3+2+2=7 route phần chính, 3 đoạn mở đầu Q03 và phản hồi tương ứng; số route không phải số nhiệm vụ mới. B2/ C viết sâu đơn 4/5 và tuyến mộc/giao. Q04–Q08 hiện là kịch bản định hướng, chưa được coi là đủ đặc tả để code.

## 13. Nghiệm thu và bằng chứng cần có

### 13.1 Khả năng chơi

- Chạy Q01 với kỹ năng 0, hồ sơ đủ giờ/thiếu giờ/không lá số, tất cả A/B/C đều có đường đạt; không sử dụng đồ/cửa hàng/thiện cảm chưa mở.
- Mỗi route có thao tác và hệ quả phân biệt; chỉ thay đoạn thoại không đạt.
- Tất cả tính toán nhịp trong tập nhiệm vụ có thể đi lại bằng tay và có đường hồi phục công bố trước; không bắt đợi giờ thật.
- Mọi người được phép làm bếp, nghề mộc và tiến tới cùng vai trò; không có cap/pay/risk sinh ra từ Kỵ trong đường mới.
- Không cần AI, mạng trong mode local hoặc một người chơi khác để kết thúc cốt truyện.

### 13.2 Dữ liệu và kinh tế — trước giai đoạn B

- Thử reload sau mỗi bước; đóng tab giữa send/ack; retry cùng actionID; hai thiết bị; đổi tài khoản; kho đầy; storage fail; contentVersion khác.
- Hai lần giao cùng lô không tạo hai lần công; phát lại sau hơn 60 thao tác ví khác vẫn trả receipt cũ. Cùng actionID nhưng payload khác bị từ chối. Sản phẩm giao không còn thuộc người chơi; vật tư tập sự không bán/chuyển/ăn được.
- Chuyển trường phái/giờ không mất chứng nhận và không nhận lại quà. Cloud restore không mở lại `claimed` trên server. Replay Q01–Q03 20 lần, đổi variant và tạo nhiều request ID: tổng công/vật phẩm mỗi template vẫn bằng tối đa một lần claim đầu hợp lệ; luyện không trả thêm.
- Offline career không ghi một xu hay stack vào `life.xu`/`hq-econ-v1`/túi server; thử tất cả đường transfer/chợ/ăn với record quest và điểm luyện đều không tạo tài sản chung.
- Không có raw birth/full R hoặc trường giờ/phút rời trong request chat, network log, `cloudBody` hay telemetry; kiểm payload thực tế. `hourStatus` chỉ ở local và là enum, không là số giờ.
- So sánh cùng hành động/vật tư/tay nghề và cùng variant trên nhiều lá số: Qv2 và công giống nhau. Khi chọn góc tiếp cận khác, thao tác mở đầu và biến thể truyện có thể khác, nhưng cùng chuẩn đạt và công cơ bản; kiểm riêng đủ 6 tổ hợp Q03.
- Chồng policy1/policy2 cùng ID/q không gộp; bán/ăn/chuyển kho giữ policy. Timestamp hàng thương mại không reset khi nhận/hủy đơn; hàng thuộc đơn NPC không thể chui vào kho thường.
- Chuyển nghề v2 từ hai thiết bị: ca cũ được đóng đúng policy, client cũ không mở thêm ca của nghề đã chuyển, claim cũ không bị mất; run mới không gọi Guild để lấy thêm lương.
- Review kiến trúc, tiền và migration trước code; test thuần + integration trên Worker thật trước bật thưởng.

### 13.3 Chất lượng trải nghiệm — tiêu chí thử, chưa phải kết quả

Đợt thử hình thành với 8–12 người mới, báo cả số người và tỷ lệ, không suy rộng thành bằng chứng giữ chân thị trường:

- Ít nhất 8/10 người thử (khi mẫu có 10) hoàn thành hoặc hiểu rõ cách tiếp tục Q01 trong khoảng 15 phút chủ động mà không cần người điều phối giải thích hộ.
- Ít nhất 7/10 kể được một đánh đổi mình đã chọn và một thay đổi còn lại ở bếp.
- Nếu >70% tự chọn cùng route, xem lại vì sao: sở thích hay phương án vượt trội; không ép route để làm đẹp phân bố.
- Người dùng chế độ thao tác hỗ trợ hoàn thành với cùng tiêu chí/công; không tự đánh dấu họ là bot vì nhịp đều.
- Chụp/ghi lại cảnh 3D ở lúc nhận việc, một bàn nghề, giao hàng, lần gặp sau; đo trên 360/375/390 và máy mục tiêu. Không gắn lời hứa FPS trước khi đo.

### 13.4 Kiểm thiết kế đã thực hiện ngày 17/11/2026

- Đối chiếu đủ 31 ID nghề với `WORK`, không thiếu/trùng; công thức Q01/Q02 và probe giờ sinh, Thập thần, cổng Q cũ đã chạy qua module thật.
- Kiểm tài liệu: liên kết tương đối tồn tại, tiêu đề đánh số liên tục, code fence đóng đủ, không whitespace cuối dòng; không thấy lỗi trong hai file.
- Cộng nhịp từng route: Q01 A/B/C đều 15/16; Q02 hai route 16/17; Q03 hai cách giải 11/13, mỗi cách dùng được với ba mở đầu 2 nhịp. Quyền làm lại Q01/Q02 được tính riêng và công bố ngay khi nhận.
- Phản biện độc lập vòng chơi (`verify-glm`): PASS sau sửa ngân sách Q01, thẻ khởi đầu, biến thể Q03, phạm vi B1/B2, chuyển luật ca cũ và công khi replay.
- Review kiến trúc (`architect-glm`): A đạt mức đặc tả để dựng thử; hướng B1 đạt để viết schema/opcode. Review kinh tế (`be-money-core`): tính nhất quán thiết kế đạt sau tách offline, định danh hàng/receipt và nguồn migration.
- Những kết quả trên **chỉ xác nhận tài liệu, phép tính và hướng kiến trúc**. Chưa có mã nghề mới, chưa chạy nghiệm thu gameplay 3D, chưa có số liệu người chơi hoặc mức tiền công đã cân bằng; B2 và Q04–Q08 còn các phần thiết kế chi tiết như đã ghi.

## 14. Dẫn chứng và nguồn tham khảo

### Mã đã đối chiếu

- [jobs.js](../../src/game/jobs.js): 31 nghề (68–103), hệ số (16–20), bậc/cổng (109–118), ca (124–135), trả công (149–155).
- [cuisine.js](../../src/game/cuisine.js): Thực căn (22–28), chất lượng (43–46), nấu (55–70), thử thách/học nghề (79–108).
- [econ-data.js](../../src/game/econ-data.js): `com_tho_mo` (86), bếp trưởng (113–119), công thức và vật phẩm.
- [fatequest.js](../../src/game/fatequest.js): giờ/cung và chuỗi ngày cũ.
- [dominant-god.js](../../src/engine/dominant-god.js): trọng số Thập thần có trụ giờ (40–74).
- [career-star.js](../../src/engine/career-star.js): tín hiệu nghề và các bảng lời luận; không phải hệ quest (35–109).
- [chart.js](../../src/engine/chart.js): normalize giờ, `analyze(..., opts)` (845 trở đi).
- [npc-chat-core.js](../../src/game/npc-chat-core.js), [persona-data.js](../../src/game/persona-data.js): context, hành động giới hạn, AI không giữ quyền đổi tiến trình.
- [Tài liệu việc làm hiện hữu](../game/14-VIEC-LAM.md), [kinh tế và chế tác](../game/17-SAN-XUAT-AM-THUC-KINH-DOANH.md): dùng cùng mã, không lấy riêng các dòng trạng thái để kết luận đã triển khai đề xuất này.

### Tham khảo thiết kế

- [Stardew Valley — Skills](https://stardewvalleywiki.com/Skills): kỹ năng phát triển qua hoạt động và có nhánh nghề; tham khảo cách cho lựa chọn có chiều sâu. Không lấy XP/cân bằng của game đó áp nguyên vào Huyền Quán.
- [Weather Factory — QBN to resource narratives](https://weatherfactory.biz/qbn-to-resource-narratives): dùng các trạng thái/nguồn lực để nối mẩu chuyện và hệ quả; cơ sở tham khảo cho chương viết tay + việc hệ thống.
- [Sunless Sea postmortem — Game Developer](https://www.gamedeveloper.com/audio/postmortem-failbetter-games-i-sunless-sea-i-): tham khảo chi phí và cách làm nội dung có tác giả; không dùng làm bằng chứng rằng tạo nhiều chữ tự làm game hấp dẫn.
- [Apple Developer — Sky](https://developer.apple.com/news/?id=zm47it7t): tham khảo thiết kế khuyến khích hợp tác, không ép quan hệ xã hội thành nghĩa vụ.
- [FFXIV — Crafting & Gathering Guide](https://na.finalfantasyxiv.com/crafting_gathering_guide): tham khảo sự hiện diện của nghề sản xuất/thu thập như hệ chơi riêng. Chi tiết durability/CP nếu dùng phải đối chiếu hướng dẫn cụ thể, không suy từ trang hub.

Các phép chuyển Bát Tự → phương pháp nghề trong tài liệu là **đề xuất của dự án**. Các nguồn tham khảo trên không xác nhận Bát Tự dự đoán năng lực nghề hay đảm bảo retention của thiết kế này.
