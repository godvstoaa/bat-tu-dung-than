# Chân Nghề — bảng thực thi local v1

Phạm vi được duyệt ngày 18/11/2026: tám truyện cá nhân, vật tư thuộc đơn, không xu, XP, túi chung, mạng hoặc đồng hồ thật. Nội dung Q01–03 theo thiết kế 17/11; Q04–08 theo bảng PM gửi phiên triển khai. Đây là bảng thực thi; kiểm thử mã không thay nghiệm thu di chuyển và hình ảnh 3D.

## Giao diện tích hợp

- `content.js`: `CONTENT_VERSION = 1`, `QUESTS`, `questById(id)`, `routeSteps(questId, routeId)`. Lookup không hợp lệ trả `null` / `[]`. Nội dung được đóng băng đệ quy.
- `core.js`: `newCareerState()`, `validateCareerState(raw)`, `startQuest(state, questId, routeId)`, `chooseAction(state, optionId)`, `assistQuest(state)`, `cancelQuest(state)`, `currentStep(state)`.
- State mới: `{v:1, revision:0, completed:{}, methods:[], artifacts:[], active:null, last:null}`. Reducer thuần, không sửa đối số; state hợp lệ được sao chép và đóng băng. Kết quả lỗi giữ đúng đối số `state` đầu vào.
- Run: `{id,questId,routeId,contentVersion:1,stepIndex,beats,mistakes,selection,history,assisted}`. `id` là `run-<revision lúc nhận>`, không dùng thời gian/random. `history` gồm đúng các bước đã chốt theo thứ tự: `{stepId,object,effect}`. Không ghi lần bấm sai vào lịch sử. `selection` chỉ chứa tiền tố đúng của bước hiện tại, chưa đủ để chốt.
- Bước được trợ giúp ghi `effect: 'assist:' + step.effect`; scene có thể bỏ tiền tố khi trình bày nhưng không coi đó là minh chứng tự làm. `assisted` phản ánh đúng lịch sử của lượt hiện tại.
- Mỗi `completed[qid]` lưu `{questId,routeId,contentVersion:1,assisted,beats,history,mastery}`. Các trường lượt chơi là kết quả mới nhất; `mastery` là map route → danh sách ID bước thực sự đã tự làm, hợp nhất hữu hạn qua các lượt hoàn thành. Không mất minh chứng cũ khi chơi lại có trợ giúp. Không ghi số lần hoàn thành giả.
- `methods` chỉ được cấp khi đủ các bước minh chứng của route (`route.mastery`). `artifacts` dùng ID `<questId>-<routeId>`, chỉ ghi sau khi tự hoàn thành đủ tất cả bước route. Mỗi ID một lần. `last` đúng `{questId,routeId,assisted,beats}` của lượt vừa đóng.
- Mọi `result` dùng `{ok,state,message?,event?}`; lỗi có `err`. Event gồm `type`, `questId`, `stepId?`, `object?`, `effect?`, `location?`. Bước cuối trả `complete` kể cả khi có hỗ trợ; kết quả và history vẫn ghi rõ hỗ trợ.
- `step.location?` là ID anchor do controller quản lý. Q05 dùng `delivery-start`, `delivery-checkpoint`, `delivery-end`; Q07 có bước quan sát tại `stage-rear`. Controller phải kiểm khoảng cách trước `chooseAction`/`assistQuest`, không dịch chuyển nhân vật khi chọn route. Core không xác minh vị trí vật lý.

## Luật xác nhận và phục hồi

`sequence` phải chọn từng thẻ đúng thứ tự; `select/place/inspect/deliver` có một lựa chọn đúng. Tất cả bước có evidence, hint, options, solution, success và effect cụ thể. Một lần bấm là lựa chọn; chỉ khi đủ chuỗi đúng mới chốt cả chi phí công đoạn. Bấm lựa chọn sai trong danh sách giữ nguyên tiền tố đúng, bước, nhịp và lịch sử, tăng mistakes có chặn tràn, trả gợi ý dựa vào evidence. ID không thuộc options bị từ chối, không ghi trạng thái.

Ngân sách là nhịp công việc, không phải thời gian hay mỗi nút bấm. Mỗi đơn có một quỹ sửa tối đa 2 nhịp ngoài ngân sách; chỉ chi phí bước đã chốt mới dùng quỹ này. Các graph v1 dưới đây đã tính sự cố và không bắt tiêu quỹ sửa; lựa chọn chưa chốt sai được sửa miễn phí, không dựng một mẻ hỏng để tiêu quỹ giả. Nếu chi phí bước vượt cả ngân sách + 2, core giữ checkpoint và mời trợ giúp; trợ giúp chốt riêng bước hiện tại với marker, không cấp minh chứng cho bước đó. Hủy chỉ thu hồi lượt đang dở; giữ mọi mốc đã kiếm được. Nhận đơn khi còn active luôn trả `busy`, kể cả cùng quest/route; tiếp tục dùng state active đã lưu.

Schema chỉ chấp nhận trường cho phép, qid/route/bước/nội dung đã biết, số nguyên an toàn, lịch sử khớp từng object/effect, beats khớp chi phí đã chốt, selection là tiền tố đúng, methods/artifacts có đủ căn cứ. Giới hạn theo số quest, route, bước và options có thật; từ chối mảng thưa, trường dư, bản tương lai, contentVersion không hỗ trợ và cấu trúc sai. Dữ liệu/quota/ghi đĩa/xung đột revision thuộc store.

## Bảng các phương án

| Đơn / ngân sách | Route | Công đoạn đã gồm sự cố | Tổng |
|---|---|---|---:|
| Q01 / 16 | a · Chia định mức | Kiểm hòm 1; cân chia 2; bốn mẻ 8; kiểm lô 1; xếp hộp 2; giao 1 | 15 |
| Q01 / 16 | b · Thử mẻ đầu | Kiểm 1; chuẩn bị 1; mẻ đầu 2; đối chiếu 1; chỉnh 1; ba mẻ 6; xếp 2; giao 1 | 15 |
| Q01 / 16 | c · Cùng người phụ | Kiểm 1; phân công 2; chuẩn bị 1; hai mẻ 4; kiểm NPC 2; sửa nhãn/cân 2; xếp 2; giao 1 | 15 |
| Q02 / 17 | a · Hai khu riêng | Phiếu 1; hai khu 3; bốn mẻ 8; kiểm 1; sửa nhãn 1; hai bàn 2 | 16 |
| Q02 / 17 | b · Một bàn theo thứ tự | Phiếu 1; chia 2; nấu/đóng đậu 3; dọn 1; ba mẻ cơm 6; nhãn 1; hai bàn 2 | 16 |
| Q03 / 13 | a · Chuyển nồi | Mở đầu 2; hiện trường 1; thử 1; chuyển 1; chia lượt 2; mẫu 2; kiểm 1; giao 1 | 11 |
| Q03 / 13 | b · Thông khe | Mở đầu 2; hiện trường 1; thử 1; dọn/đặt lại 3; mẫu 2; kiểm 1; giao 1 | 11 |
| Q04 / 15 | a · Khung nhẹ, có giằng | Hỏi 1; đo/thớ 2; chọn gỗ/giằng 2; lắp 4; tải 1; chêm 1; thử khách/giao 3 | 14 |
| Q04 / 15 | b · Khung gọn, mộng tháo được | Hỏi 1; đo 2; chọn mộng 2; lắp 4; hai kiểm 3; giao 2 | 14 |
| Q04 / 15 | c · Giữ khung cũ | Hỏi 1; tìm chân lỏng 3; vá 3; tải 1; khoảng chân 2; giao 2 | 12 |
| Q05 / 14 | a · Đường bằng | Phiếu 1; xếp/chèn 3; biển báo 1; hai chặng 4; bàn giao 3; phản hồi 1 | 13 |
| Q05 / 14 | b · Xe có bạt dọc bến | Phiếu 1; tải/che giấy 4; tuyến dọc bến 1; đi bộ 2; tới trạm và kiểm bạt 2; bàn giao 2; phản hồi 1 | 13 |
| Q06 / 13 | a · Bản trung thành có chú thích | Nhận 1; so bản 2; chứng cứ 2; chép/chú thích 4; kiểm/giao 2 | 11 |
| Q06 / 13 | b · Đối chiếu hai cột | Nhận 1; so bản 2; chứng cứ/bố cục 3; chép hai cột 4; giao 2 | 12 |
| Q07 / 16 | a · Ánh sáng dẫn chuyện | Nhận 1; ba góc nhìn 2; trọng tâm 1; đèn/chói 4; năm cảnh 2; duyệt/rút gọn 2; diễn/phản hồi 3 | 15 |
| Q07 / 16 | b · Chuyển động, phục trang | Nhận 1; ba góc nhìn 2; trọng tâm 1; vai/áo 3; thứ tự/lối đi 1; duyệt/cue 3; diễn 3 | 14 |
| Q08 / 13 | a · Chứng từ | Nhận 1; ghép phiếu 3; mực/mưa 4; biên bản/đính kèm 2; chữ ký 2 | 12 |
| Q08 / 13 | b · Dòng sự việc | Nhận 1; ghép 2; đối chiếu 3; lời kể/thứ tự 4; biên bản/ký 2 | 12 |

Q03 v1 dùng mở đầu đối chiếu phiếu chung, hai route khác việc chuyển nồi/chia lượt và thông khe. Ba góc mở đầu độc lập trong đề xuất cũ chưa nằm trong API `startQuest(state,qid,routeId)` được duyệt; không tự báo đã có sáu tổ hợp.

## Chứng cứ và khác biệt bắt buộc

- Q01: bát vạch sai được cân lại; mẻ mẫu dùng nồi giữ nhiệt khác; hai nhãn người phụ đổi chỗ. Bốn mẻ × 3 suất, 8 gạo / 4 thịt / 4 muối; vật tư và mẫu không đi ra túi. Route c vẫn phải tự kiểm hai khay của NPC.
- Q02: phiếu công bố 9 cơm thường + 3 đậu phụ. Hai khu riêng khác thật với chuỗi đậu → đóng → dọn → cơm. Nhãn bong có dấu chữ/hình món, không dựa riêng màu.
- Q03: hai phiếu cùng công thức, chỉ nồi trái có khói, khe gió bị che. Thử cùng mẫu ở hai nồi. Chuyển nồi để lại nồi trái tạm nghỉ; thông khe mở cả hai nồi.
- Q04: giằng phải tránh vùng để chân đã đánh dấu; mộng hở nhìn thấy; ghế cũ kêu ở chân sau. Mỗi route có kiểm vững, khoảng chân và khách nhận; cấu kiện/thớ/mộng được biểu diễn bằng effect riêng.
- Q05: gốm dưới có chèn, giấy trên có bọc, cơm giao trước. Biển sửa đường ở nơi xuất phát. Cả hai route có hai bước phải tới checkpoint/end; chỉ controller được quyết định đã đến.
- Q06: bản A ghi 1 muối, B ghi 2; phiếu mua gấp đôi và lề B ghi “đậm hơn” chỉ ủng hộ một biến thể. Niên đại và bản gốc vẫn chưa xác định. Cả hai route phải đối chiếu hai manh mối, giữ chỗ chưa chắc và giao chú thích; không tuyên bố đã tìm lại nguyên tác.
- Q07: phải xem hàng cuối (`stage-rear`), mặt/tay thấy rõ; socket trước-bên tránh chiếu thẳng khán giả. Năm cảnh có thẻ thứ tự rõ. Route a giản lược chuyển cảnh khi phụ diễn hụt cue; b dùng phục trang/động tác và dạy cue mới.
- Q08: P1 đen ngày 3 kiện 17; P2 xanh ngày 4 cùng kiện, giấy bị ướt; P3 ghi kho nhận một lần. Quy định mực xanh từ ngày 4, mưa đêm 3. Chỉ xác nhận một lần nhận; P2 có thể là viết lại, chưa biết người viết. Được để phần chưa rõ mở hoặc tạm dừng kết luận, luôn giữ chứng từ cũ và lấy xác nhận.

## Kiểm tra bàn giao

Cần chạy Node syntax và các test career có sẵn sau khi nội dung hoàn thành. Ghi số route/bước thực chạy từ kết quả kiểm; không suy từ bảng để gọi là đã pass. Main chịu trách nhiệm QA giao diện, kiểm khoảng cách Q05/Q07 và hình ảnh effect 3D.
