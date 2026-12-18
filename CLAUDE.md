# Hướng dẫn dự án

## Luật chuẩn hóa prompt tự động (bắt buộc)

Sau MỖI tin nhắn của người dùng, trước khi triển khai, agent BẮT BUỘC phải tự tối ưu hóa yêu cầu gốc và chuyển đổi thành một **Prompt Chuẩn Hóa** rõ ràng, có cấu trúc (`Mục tiêu` · `Phạm vi` · `Yêu cầu chi tiết` · `Ràng buộc & Luật` · `Tiêu chí nghiệm thu đo được`), trình bày bản chuẩn hóa đó rồi mới thực thi đúng đủ toàn bộ các hạng mục đã chuẩn hóa.

## Quy tắc làm việc nhiều agent (bắt buộc)

Nhiều phiên/agent (ZCode, Claude Code, Cursor, Antigravity) cùng sửa repo này. Trước khi sửa bất cứ file nào: đọc hết
`WORK_RULES.md` ở gốc dự án và làm theo. Điểm cốt lõi: đăng ký việc và danh sách file ở §1 trước khi ghi (một file – một dòng
ĐANG); file lõi chỉ sửa khi dòng của mình ghi rõ; việc từ 2 file trở lên làm trong worktree + nhánh riêng; deploy chỉ do
integrator sau cổng kiểm và từ commit sạch; thấy file đổi bất thường thì dừng và hỏi chủ dòng, không «khôi phục bản đúng» đè lên.

## Luật hình ảnh 3D (bắt buộc)

Trước khi tạo hoặc sửa bất cứ thứ gì nhìn thấy được trong game (model, nhân vật, cây cỏ, địa hình, ánh sáng, vật liệu,
animation, hiệu ứng) hoặc tối ưu hiệu năng: đọc `C:/Users/User/.claude/skills/aaa-web-game/SKILL.md` và làm theo. Đầu mỗi phiên đọc `ART_BIBLE.md`
và `FEEDBACK_LOG.md` ở gốc dự án.

Không thương lượng:
1. Không nói "xong" hay "đã cải thiện" khi chưa tự xem ảnh render/screenshot. Dùng `C:/Users/User/.claude/skills/aaa-web-game/scripts/blender_look.py`.
2. Không dùng primitive mặc định làm asset; không ghép nhân vật từ khối hộp/trụ/cầu.
3. Không vật liệu một màu; node procedural phải bake trước khi export.
4. Không nhân bản một lưới y hệt khắp cảnh; ≥3 biến thể + ngẫu nhiên hoá; không xếp lưới.
5. Mọi vật phải chạm đất (bóng tiếp xúc, lún, viền). Cảnh phải có sương, trời, tone mapping, gió.
6. Nhân vật đứng yên vẫn thở và chớp mắt; chuyển clip phải crossfade.
7. Hiệu năng báo bằng số đo (`perf_probe.js`, `glb_audit.mjs`), không bằng cảm giác.
8. Tự dựng trong Blender trước; không đạt sau 2 vòng thì lấy CC0 hoặc AI sinh, rồi làm sạch và ghi giấy phép.
   Dịch vụ tốn credit chỉ dùng khi ART_BIBLE.md cho phép.
9. Người dùng chê: ghi vào FEEDBACK_LOG.md, tra từ điển trong `C:/Users/User/.claude/skills/aaa-web-game/references/feedback-protocol.md`, sửa đủ lớn,
   gửi ảnh trước/sau. Bị chê lần hai cùng vấn đề thì đổi phương pháp, không đổi thông số.
10. Báo cáo cuối luôn có mục "Chưa đạt / chưa làm". Không để placeholder mà không đánh dấu.

## Luật định hướng mỹ thuật 4 bước (bắt buộc)

Bổ sung cho Luật hình ảnh 3D ở trên, không thay thế. Nội dung luật nằm ở mục «LUẬT ĐỊNH HƯỚNG MỘ THUẬT 4 BƯỚC» trong `AGENTS.md`: khoá bảng màu 60/30/10 trước code; icon atlas 3×2 + luật 54px, một nguồn icon cho cả dự án; bóng tiếp xúc, nước theo độ sâu, tương phản lạnh–ấm; concept A-Pose trước khi dựng nhân vật. Bảng màu của dự án: `ART_BIBLE.md` §5. Bản đầy đủ: `C:/Users/User/.zcode/ART_DIRECTION.md`.
