# Chân Nghề — audit và nâng cấp nhiệm vụ 20/11/2026

Đợt này thực hiện yêu cầu «AUDIT LẠI VÀ UPDATE THÊM NHIỆM VỤ ĐI», tiếp nối mục tiêu nâng hệ nhiệm vụ từ F đến SSS bằng các mốc có thể kiểm chứng. Kết quả là một bản nâng cấp local đã chạy và được kiểm: **10 nhiệm vụ, 23 tuyến, 23 dấu ấn, 8 mối nối giữa nhiệm vụ**. Không tự coi số lượng nội dung hay test xanh là bằng chứng đã đạt SSS.

Bản thử 3D: `http://127.0.0.1:5195/game.html`. Bản production độc lập nằm tại `output/career-upgrade-2026-11-20/build/`. Chưa deploy và chưa commit. Thư mục làm việc có nhiều thay đổi có sẵn; bản gốc của sáu module được giữ trong `output/career-upgrade-2026-11-20/baseline/`.

## 1. Audit: vấn đề thật và cách xử lý

| Phát hiện | Tác động | Kết quả đợt này |
|---|---|---|
| Controller không truyền projection vào sổ/kết quả | Người chơi đã làm nhưng không thấy dấu ấn | `readCheckpoint()` tính projection sau khi load/commit thành công; board/run/result cùng nhận dữ liệu |
| Cache dấu ấn còn sống sau khi xưởng bị tháo | Đổi tab hoặc quay lại xưởng làm bảng trống | Reset cache khi unmount; test pause/resume và đổi xưởng qua controller thật |
| Nhiều bước chỉ kiểm đúng một chuỗi đáp án | Có tuyến khác nhau nhưng ít quyền thử phương án | Thêm bước `layout` ba ô, chỉ số và điều kiện công khai; đổi/bỏ lựa chọn trước khi chốt; mỗi kiểu hộp có ít nhất hai cách lắp đạt |
| Thành quả nghề không đổi đơn sau | Dấu ấn là huy hiệu, ít giá trị sử dụng | Q09 mở đúng tuyến hộp riêng của Q10; kiểu hộp đổi cách xếp/che và thứ tự ghé trạm |
| Mở rộng content dễ làm hỏng save cũ | Nguy cơ quarantine tiến trình của người cũ | Thêm Q09–Q10, giữ `CONTENT_VERSION=1`; kiểm fingerprint đồ thị và state Q01–Q08 |
| Đường giao có thể dùng xe nếu tìm đường thất bại | Không chứng minh đã đi chặng giao | Khi mang hàng chỉ tìm đường bộ; không có nhánh xe thay thế; lỗi tìm đường giữ đơn và hướng dẫn thử lại |
| Biển trạm của Q10 còn dùng tên gốm/sổ của Q05 | Chỉ đường sai ngữ cảnh | Override nhãn tại controller cho chuyến cơm; không đổi object tọa độ gốc |
| Nhãn nhỏ màn hẹp bị cắt, thông báo screen reader bị tạo lại | Khó đọc và khó theo dõi thay đổi | Chip cao tối thiểu 28px; nút tối thiểu 44px; vùng live status ổn định; lý do khóa nằm ngoài nút disabled |

Phản biện độc lập cuối: `verify-glm` xác nhận không còn blocker P1 trong logic mới; `fe-a11y` kiểm nhãn, điều kiện xác nhận, fieldset, focus và màn hẹp. Review ảnh qua `ui-audit` xác nhận scene thật và màn kết quả Q09/Q10 đọc được. Các nghi vấn đọc sai dấu tiếng Việt trên ảnh đã được đối chiếu với DOM/source, không sửa chuỗi đúng theo OCR.

## 2. Hai nhiệm vụ mới và khác biệt chơi được

### Q09 — Hộp phải chịu được đường

Xưởng mộc làm hộp cho mười hai suất cơm. Hai tuyến dùng cùng ngân sách 11 nhịp, mỗi tuyến hoàn tất bằng 9 nhịp:

- **Hộp giữ ấm**: chọn đáy/nắp/giằng để tải ≤7, giữ ấm ≥5, chịu lực ≥4, độ thoáng từ 1 đến 3. Có **2 tổ hợp hợp lệ**. Tạo `heat-box`, mở chuyến giao xa trước.
- **Hộp thoáng**: tải ≤6, độ thoáng ≥5, chịu lực ≥4. Có **2 tổ hợp hợp lệ**. Tạo `vent-box`, mở chuyến giao gần trước.

Chỉ số đổi theo từng bộ phận. Chọn lại để bỏ, chọn bộ phận khác cùng ô để thay. Chốt thiếu hoặc sai điều kiện giữ nguyên lựa chọn, không trừ nhịp, báo rõ tiêu chí chưa đạt. Một nghiệm trong `step.solution` phục vụ test; reducer chấm bằng ràng buộc, không ép theo nghiệm đó.

Đạo cụ tương tác là hộp và nắp 3D, tái dùng model `mealbox`/`mealbox_lid` trong `cq_prep`, có fallback chơi được. Chuyển Q04↔Q09 đổi ghế/hộp đúng ngữ cảnh.

### Q10 — Bữa cơm ở đầu kia con đường

Hai nhóm nhận sáu suất mỗi nhóm. Ba tuyến, ngân sách 12 nhịp, hoàn tất bằng 11 nhịp:

- **A — hộp giữ ấm của mình**: yêu cầu minh chứng Q09A; cách che phải giữ nhiệt và thoát hơi; đi `delivery-end` (trạm xa) trước, rồi về `delivery-checkpoint` (trạm gần).
- **B — hộp thoáng của mình**: yêu cầu minh chứng Q09B; mái bạt không ép khe; trạm gần trước, trạm xa sau.
- **C — hộp mượn**: luôn mở, kể cả hồ sơ mới. Đủ nội dung và cả hai chặng giao, sau đó trả hộp.

Cả ba bước xếp tải đều có nhiều cách phối đạt điều kiện. Khi giao nhóm đầu, xe còn một phần hộp; trạng thái giữ qua đổi trạm. Kết thúc trả hộp, không tạo hàng hoặc tiền ngoài sổ nghề. Hỗ trợ toàn bộ không tạo minh chứng hộp riêng; replay có hỗ trợ vẫn giữ minh chứng tự làm đã kiếm trước đó.

## 3. Mã nguồn và ranh giới

| Artifact | Vai trò |
|---|---|
| `src/game/career/expansion.js` | Q09/Q10, ràng buộc, vật thể, mốc đường đi và outcome mới |
| `src/game/career/layout.js` | Hàm thuần `layoutPreview`, lệnh xác nhận |
| `src/game/career/core.js` | Toggle/thay lựa chọn, chấm điều kiện, chặn tuyến chưa có minh chứng |
| `src/game/career/content.js` | Catalog, projection từ mastery và truy cập tuyến |
| `src/game/career/controller.js` | Load/commit → projection → UI/scene; cổng khoảng cách và trạng thái mang hàng |
| `src/game/career/scene.js`, `props.js` | Hộp, xe hai phần hàng, bảng dấu ấn và khôi phục khi remount |
| `src/game/career/ui.js`, `career.css` | Ba ô lựa chọn, chỉ số, phản hồi, điều kiện mở tuyến và a11y |
| `src/game/main.js` | Đi bộ khi đang mang hàng, hiệu ứng mang kiện theo controller |
| `scripts/test-career-*.mjs` | Tám suite được nối vào `npm run test:game:career` |

Không ghi career vào save cloud/economy, không đụng wallet/ledger/payout, không gửi birth data hay yêu cầu AI. Dấu ấn suy từ các bước người chơi tự làm trong mastery. Bảng hiện vật 3D của từng xưởng được tái dựng từ bản lưu khi quay lại; chưa có hệ NPC tự lập lịch hay bản đồ chung thay đổi cho cả server.

## 4. Kết quả kiểm thử cuối

Bằng chứng ở `output/career-upgrade-2026-11-20/qa/`:

| Lệnh / suite | Kết quả | Artifact |
|---|---|---|
| `npm run test:game:career` | **261/261, exit 0** | `career.log`, `RESULTS.json` |
| Core / store / integration / locations | 56 / 29 / 12 / 20 đạt | `career.log` |
| Finale / world / expansion / controller | 11 / 80 / 35 / 18 đạt | `career.log` |
| `npm run test:game` | Exit 0, toàn chuỗi hồi quy hiện hữu | `game.log` |
| `npm run test:game:recovery` | Exit 0, toàn chuỗi khôi phục | `recovery.log` |
| Vite production build | Exit 0; có cảnh báo chunk lớn hiện hữu | `build.log` |
| `npm run docs:check` | **14/14** | `docs.log` |

Các lượt đỏ trung gian đã được xử lý: số đếm catalog cũ 18 tuyến; fixture test quên mở board hoặc bỏ sót nhịp đọc phiếu; đổi nhãn trạm bằng object mới làm sai identity test. Không giảm assertion để che lỗi. Lần cuối chạy trọn tám suite đạt 261/261 sau các sửa UI/a11y.

Bảo toàn v1 được kiểm bằng SHA-256 của JSON:

- Đồ thị Q01–Q08, bỏ metadata outcome mới: `439048d3e748bb9fa85a6b460660a7f661bcf2b88a24d2315420232ed2899e5a`.
- State hoàn thành route A của tám đơn cũ: `131080bd6a9a899eecf5a55c4cf96dc3774839eebd3d7f5e2576e023efe5ea7f`.
- Checkpoint active cũ sau khi nhận Q01C: `2d0162a6d4730943cfa9fc995cff8f273e737808c4a59251d2054c3abfc9b774`.

Kiểm mở rộng đi trọn năm tuyến mới, liệt kê mọi tổ hợp bộ phận, sửa phương án sai, load lại giữa lúc chọn, thao tác hỗ trợ, và từ chối state trùng slot. Kiểm controller gọi UI/scene/store thật, gồm ghi thất bại đúng lúc bàn giao và retry đúng một lần; Node không thay thế nghiệm thu WebGL bằng mắt.

## 5. Bằng chứng chơi 3D và màn hẹp

Lượt trình duyệt dùng hồ sơ hư cấu local trên `/game.html`, không dùng bản 2D:

1. **Q09A hoàn thành bằng UI thật**: chọn ba bộ phận, chốt, chọn hộp trong xưởng, ráp, thử tải/kiểm hơi, bàn giao. Màn kết quả hiện `heat-box`, phương pháp Định mức và việc nối tiếp.
2. **Q10A hoàn thành bằng UI thật**: tuyến A mở, B còn khóa với lý do đúng, C luôn mở; xếp/che/dây, đi tới trạm xa, giao sáu suất, quay lại trạm gần, giao sáu suất và nhận phản hồi. Hai chặng dùng đường đi/collision của game, không dịch chuyển tới mốc nhận.
3. **Reload**: bản lưu ở revision 21 có Q09A và Q10A đủ mastery, `active:null`; sổ sau reload vẫn hiện hai dấu ấn. Thử thêm tuyến hộp mượn rồi reload cũng tiếp tục đúng khâu đang chọn.
4. **360/375/390px**: không tràn ngang; nút thấp nhất 44px; chữ trong bảng thấp nhất 12px. Trên bản sửa cuối, chip «Phối phương án» cao 28px, line-height 16,8px, padding 4×7px, không overflow cắt chữ.

Ảnh lưu trong `output/career-upgrade-2026-11-20/screenshots/`:

- `q09-result.png` — kết quả chế hộp trên nền xưởng 3D, visual PASS.
- `q10-layout-390.png` — ảnh trước sửa nhãn, giữ làm đối chiếu.
- `q10-result-375.png` — hoàn tất chuyến giao, visual PASS.
- `q10-layout-final-375.png` — ảnh bảng sau sửa nhãn và a11y, có số đo DOM kèm lượt QA.

**Giới hạn công cụ đã ghi nhận:** IAB có lúc báo trang visible nhưng gọi 0 native rAF trong 700ms. Chặng đi bộ được tiếp tục bằng queue rAF tạm chỉ trong tab QA; lượt này không dùng để đo FPS. Reload cuối đã bỏ queue. `RUNTIME.json` ghi chi tiết; không đưa shim vào code sản phẩm.

## 6. Checklist yêu cầu → artifact

| Yêu cầu | Artifact và bằng chứng | Kết luận |
|---|---|---|
| Audit lại bằng code và phản biện | Mục 1, review độc lập `verify-glm`, `architect-glm`, `fe-a11y`, ảnh qua `ui-audit` | Đã thực hiện, các lỗi chặn đã sửa |
| Thêm nhiệm vụ có chiều sâu | Q09/Q10, 5 tuyến, thử bộ phận nhiều nghiệm, thứ tự giao phụ thuộc kết quả nghề | Có code và kiểm chứng |
| Tự triển khai, không chỉ bàn giao kế hoạch | Source mục 3, production build, lượt chơi mục 5 | Đã triển khai local |
| Tiến trình và hệ quả còn sau khi quay lại | Projection, store, controller test và reload 3D | Đạt trong phạm vi local |
| Giữ tiến trình cũ và hỗ trợ sửa sai | Ba fingerprint v1, 35 test mở rộng, 18 test controller | Đạt |
| Chất lượng 3D/mobile | Ảnh và số đo mục 5 | Đạt phạm vi desktop/responsive; chưa có điện thoại vật lý |
| Các mốc tới SSS thật, không lấy số test thay chất lượng | Mục 7, tiêu chí đo được và phần chưa đạt | Đã lập mốc; chưa tuyên bố tổng thể SSS |

## 7. Mốc từ F tới SSS — cổng thực tế

Đây là tiêu chuẩn triển khai, không phải nhãn quảng cáo. Mốc sau kế thừa cổng trước. Gating hoặc thêm huy hiệu riêng lẻ không tính là đạt.

| Mốc | Thay đổi người chơi phải cảm nhận được | Cổng nghiệm thu | Trạng thái |
|---|---|---|---|
| F → D | Nhận/làm/giao được, nghỉ rồi tiếp đúng bước | Có checkpoint, hỗ trợ và đường sửa; không mất save | Đã có và kiểm lại |
| D → C | Thử một cách khác và thấy số/đánh đổi khác trước khi chốt | Mỗi bài phối có ≥2 nghiệm, ≥1 phương án không đạt; giải thích lỗi cụ thể | Đạt ở Q09–Q10 |
| C → B | Việc trước đổi bài toán sau | Hai kiểu hộp mở hai cách đóng/xếp và đảo thứ tự mốc giao; fallback chơi đơn đủ truyện | Đạt ở chuỗi Q09→Q10 |
| B → A | Một chương có nhân vật quay lại và hậu quả dùng được ngoài bảng | Ít nhất ba đơn phát triển cùng một cam kết; một phép sửa/đào tạo có tác dụng ở lần gặp sau; test được từng hệ quả | Chưa làm trọn |
| A → S | Nhiệm vụ cũ và mới cùng một lối chơi có lựa chọn thực | Hiện đại hóa các chuỗi đáp án cũ bằng schema phiên bản/migration an toàn; ít nhất hai nghề có tương tác khác biệt và nhiệm vụ sửa đúng khâu | Chưa làm |
| S → SS | Chương nghề có biến thể tái chơi đủ khác và nghiệm thu đa thiết bị | Cùng hoàn cảnh nhưng lựa chọn trước đổi ràng buộc/đường đi/sản phẩm; kiểm mọi tuyến 3D, bàn phím, giảm chuyển động và điện thoại vật lý; đo ngân sách khung hình | Chưa làm đủ |
| SS → SSS | Người mới hiểu trách nhiệm và kể lại được quyết định, muốn thử cách khác | Playtest hình thành 10 người: ≥8 hoàn thành/biết cách tiếp không cần giải thích hộ, ≥7 kể được một đánh đổi và hệ quả còn lại; sửa vấn đề qua ít nhất hai vòng; không bịa retention | Chưa có dữ liệu người chơi |

Các cổng A trở lên là công việc còn lại, không được nhận là hoàn thành bằng catalog hoặc tổng test. Lộ trình này ưu tiên quan hệ, công dụng và trải nghiệm thay vì tăng số đơn.

## 8. Chưa đạt / chưa làm

- Chưa đạt SSS theo cổng ở mục 7: chưa có chương NPC phát triển đầy đủ, chưa chuyển các chuỗi đáp án Q01–Q08, chưa có playtest người thật.
- Chưa nghiệm thu điện thoại vật lý, VoiceOver/TalkBack thực tế hoặc FPS phần cứng mục tiêu. Đã có cấu trúc semantic/live region và số đo responsive, không suy rộng thành chứng nhận WCAG toàn game.
- Năm tuyến mới đều qua reducer và controller/UI/scene trong test. Lượt browser đi trọn Q09A/Q10A; chưa chơi trọn Q09B/Q10B/Q10C bằng browser vật lý.
- Save có nhiệm vụ mới cần bundle mới; rollback về bundle chỉ biết Q01–Q08 có thể quarantine. Không nâng version cho thay đổi additive này; thay đồ thị đã lưu về sau cần migration riêng.
- Hiện vật của xưởng tái dựng khi xưởng đó được chọn/ghé lại. Chưa có NPC agency, thế giới chung nhiều người hay chứng nhận nghề server.
- Chưa deploy, chưa commit. Các tệp mới vẫn nằm trong working tree.

## 9. Đường dẫn bàn giao

- Audit này: `docs/designs/CAREER-QUEST-AUDIT-2026-11-20.md`.
- Bản thử 3D: `http://127.0.0.1:5195/game.html`.
- Chứng cứ runtime: `output/career-upgrade-2026-11-20/RUNTIME.json`.
- Kết quả lệnh: `output/career-upgrade-2026-11-20/qa/RESULTS.json` và log cùng thư mục.
- Ảnh: `output/career-upgrade-2026-11-20/screenshots/`.
