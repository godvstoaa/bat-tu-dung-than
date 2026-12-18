# Huyền Quán — bảng dựng lại thế giới 3D, 22/11/2026

Trạng thái: đang triển khai theo yêu cầu trực tiếp của chủ dự án. Mốc so sánh là mã hiện tại đã chụp nguyên byte ở `output/world-upgrade-2026-11-22/baseline/`; không phải bản HEAD và không phải báo cáo đồ họa 16–17/11. Chưa commit, chưa deploy.

## 1. Mục tiêu và tiêu chí bàn giao

| Yêu cầu | Thiết kế dựng lại | Bằng chứng bắt buộc |
|---|---|---|
| Soi toàn bộ đường đi | Đối chiếu mạng đại lộ, vành, phố, ngõ, đường ngoại ô; đường bám đất, vật liệu nhiều cỡ, mép đất/cỏ chuyển mềm, không lấn cửa | Ảnh 3D trước/sau cùng góc, kiểm mạng đường và cửa toàn thành |
| Cây, cỏ đẹp và dày | Tán nhiều lớp, thân/rễ/đất quanh gốc, thảm thấp theo sinh cảnh và mùa; giữ gió đồng bộ; thân cây có va chạm, cỏ/bụi không chặn người | Ảnh rừng/phố/bờ nước; số cây/instance và ngân sách frame thật |
| Hồ, sông, biển | Phân biệt hồ êm, dòng sông và biển; sửa pháp tuyến gợn, chuyển nông/sâu, viền nước/đất ẩm, bọt bờ và đường chân trời | Ảnh hồ sen, Cùng Thông, Huyền Hà, biển ngoài thành ban ngày/chiều/đêm; không lỗi shader |
| Công trình đẹp và dày | Bổ sung lớp kiến trúc mặt tiền, mái hiên, khung cửa, chân tường/vật liệu; tăng mật độ chi tiết có chức năng quanh tuyến phố, kiểm số công trình bổ sung thực tế nếu có | Bảng trước/sau về số công trình, mật độ/chi tiết và ảnh ngang tầm người; không gọi tăng chi tiết là tăng số nhà |
| Mọi công trình tương tác được | Mọi nhà có cửa, đích đứng hợp lệ và hành vi tương ứng: vào tiệm/điện, gõ cửa nhà dân, xem/mua/thăm nhà riêng; kiểm cả công trình mới | Kiểm kê tất định 100% nhà, cửa, loại tương tác và nút/trạm runtime; kiểm bằng browser các loại đại diện |
| Không xuyên tường | Quét đường dịch chuyển qua vật cản, bước con có giới hạn; giữ cửa/thang thật, chặn thân ở mọi tầng | Test di chuyển nhanh/khung chậm/chéo góc và đi lên/xuống 256 khuôn viên; kiểm 3D |
| Người chơi và NPC không kẹt | Sửa bậc thang/nền; đường NPC sinh phải đi được; né và hoạch định lại cục bộ có giới hạn, không quay đầu vô hạn | Test NPC tới đích sau chặn, điểm spawn tự do; probe cảnh thật không NPC đứng trong tường |
| Có bảng thiết kế rồi dựng | Bảng này là hợp đồng triển khai; cập nhật trạng thái bằng hiện vật và kết quả thật | Mã, ảnh, log và báo cáo đối chiếu cuối đợt |

GTA 6 là tham chiếu về bố cục, ánh sáng, vật liệu, tầng chi tiết và cảm giác thế giới sống. Không tuyên bố đạt chất lượng sản xuất của GTA 6 chỉ từ test xanh hoặc thêm tài sản.

## 2. Hiện trạng đã đo

- Thành: 18.152 lô nhà; bài kiểm quy hoạch 21/21 đạt, bao gồm đi bộ tới cửa mọi nhà ở lớp dữ liệu quy hoạch.
- Va chạm chung: 256/256; nước 9/9; địa hình 7/7; chuyển động 10/10.
- Biệt phủ: 5/8, đỏ ba mục: nhà khách Minh Nguyệt Phủ lệch Thanh Long, bài kiểm vùng chưa hiểu tầng mới, NPC Thị nữ vướng tại Chu Tước Phủ.
- Nâng tầng biệt phủ/biệt thự: 11/13, đỏ bậc ngoài Anh Hoa Lý số 5 và hành trình thang lệch cao độ ở Chu Tước Phủ.
- `scripts/test-game-citizens.mjs` chưa tồn tại; không có chứng cứ NPC tự tìm đường/thoát kẹt từ test cũ.
- Bản xem cũ ở cổng 5201 bị Web Lock của phiên khác. Bản dev riêng cổng 5218 đọc mã hiện tại; không chiếm bản lưu của tab cũ.

## 3. Ranh giới dữ liệu và quyền ghi

- Không đổi thứ tự/chỉ số nhà `h`, ID lô/cửa/tiệm đã tồn tại, hay phiên bản bố cục chỉ để tăng mật độ hình ảnh.
- Nếu thêm công trình mới: chỉ nối cuối, có ID ổn định, kiểm tránh mọi lô/đường/cửa/nước và có tương tác thực sự; thống kê riêng.
- Giữ luật Thanh Long: nhà khách phía +x cục bộ. Test nhiều tầng chỉ so vùng ở cùng cao độ; vẫn bắt vùng đè nhau thật.
- `heightAt` và thủy hệ nội địa giữ ngữ nghĩa; biển/bờ mới dùng mặt nước, vật liệu và cảnh quan trên địa hình hiện hữu.
- Mỗi nhóm file chỉ một người ghi; `world3d.js`, `main.js`, `render3d.js` do phiên tích hợp giữ. Không phục hồi mã từ báo cáo cũ.
- Không commit/deploy khi chưa được yêu cầu. Snapshot SHA-256 thay cho việc commit các diff đang có.

## 4. Trình tự triển khai

1. **P0 — nền đi lại:** giải năm kiểm tra đỏ; bổ sung kiểm đường NPC và chống vượt tường khi bước dài. Đóng băng baseline trước sửa.
2. **P1 — công trình/tương tác:** kiểm kê mọi công trình từ nguồn thuần; nâng mặt tiền và thêm mật độ an toàn; mọi phần thêm phải qua kiểm tránh lối và có hành vi.
3. **P2 — môi trường:** nâng đường/đất, thực vật và nước/biển cùng một người tích hợp; giữ low/mid/high, bộ nhớ và đường dispose.
4. **P3 — nghiệm thu:** test toàn nhóm liên quan, build, ảnh 3D thực tế, đo khung hình/bộ nhớ, review độc lập; sửa tới khi các mục còn thiếu có bằng chứng đạt.

## 5. Ngân sách và điểm chụp

- Mọi chi tiết mới phải tái sử dụng geometry/material, gộp instance, dựng theo khoảng cách và nhả bộ nhớ khi rời vùng.
- Không thêm lượt render toàn cảnh để phản chiếu. Giữ bóng/khử răng cưa và chất lượng tự hạ theo hệ hiện hữu.
- Bước con chống xuyên ≤0,4 m; giới hạn công việc mỗi khung. NPC hoạch định lại cục bộ, có hạn mức mỗi NPC và toàn khung.
- Điểm chụp: Sơn Môn; một đại lộ và ngõ của 8 cung; rừng Bắc; hồ sen; Cùng Thông; Huyền Hà/cầu; biển ngoài thành; 16 phủ và biệt thự mỗi phong cách; công trình mới.
- Kiểm mobile ở 360/375/390 px cho tương tác và cảnh; số FPS trong môi trường giả lập ghi đúng là số đo giả lập.

## 6. Sổ bằng chứng cuối

Báo cáo cuối tại `output/world-upgrade-2026-11-22/REPORT.md` phải ánh xạ từng dòng §1 tới mã, test/log và ảnh tương ứng. Mục chưa kiểm hoặc chưa đạt phải để mở. Không dùng số test tổng, danh sách asset hay bản thiết kế này thay nghiệm thu 3D.
