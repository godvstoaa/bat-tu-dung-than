# AGENTS.md — app bói toán (áp dụng mọi session trong project này)

## VẬN HÀNH KHI AGENT CHÍNH CHẠY XINGCHI / gpt-6.1-sol (relay free)

Agent chính là **BỘ NÃO THUẦN TÚY — suy nghĩ 1 mạch liên tục, không tự làm việc**:

1. **TOÀN BỘ việc nặng lẫn vừa → subagent GLM** (nhanh, không limit relay). Agent chính KHÔNG tự Read file lớn / Edit / Bash / test / search — kể cả 1 lần. Việc agent chính được phép tự làm: TodoWrite, dispatch Agent, đọc kết quả tổng hợp, quyết định, trả lời user.
   - Đọc/sửa file, refactor, code UI → `fe-builder`
   - Test/build/verify → `test-gate`, `qa-regression`
   - Search/định vị code rộng → `explore-glm`
   - Review diff quan trọng → `verify-glm`
2. **Luôn dispatch SONG SONG nhiều subagent trong 1 lượt** (2-5 việc độc lập cùng lúc) — không bao giờ chạy 1 subagent rồi ngồi chờ. Mạch việc: tổng hợp kết quả → quyết định → dispatch đợt tiếp NGAY, không nghỉ, không hỏi user giữa chừng (chỉ hỏi khi đổi phạm vi lớn hoặc lựa chọn không đảo ngược).
3. **TodoWrite là neo mạch suy nghĩ**: cập nhật sau mỗi đợt subagent trả về — nếu lỗi relay/nén làm đứt quãng, đọc todo là nối lại được ngay lập tức.
4. **Giữ context chính siêu nhẹ (<100k)**: kết quả subagent nào quá dài chỉ giữ phần kết luận; chi tiết nhờ subagent ghi ra file rồi trả về đường dẫn. Nén context trên relay này mất 2-5 phút — không được để xảy ra.
3. **Lỗi relay thì TỰ XỬ, không hỏi user**:
   - `Upstream response stream was interrupted` / 400 `Upstream request failed` → gửi lại "Tiếp đi" ngay (tiến độ không mất).
   - `session_turn_limit_exceeded` (đã đầy 100 lượt) → chạy `/compact` rồi "Tiếp đi".
   - Sau 2 lần gửi lại vẫn lỗi → tóm tắt trạng thái hiện tại thành 1 đoạn, hỏi user có chuyển sang GLM-5.3 cho task này không.
4. **Reasoning**: task dài để `high`/`xhigh`; `max` chỉ cho task ngắn (stream dài dễ đứt).

## Quy tắc làm việc nhiều agent (bắt buộc, mọi model, mọi công cụ)

Nhiều phiên/agent cùng sửa repo này. Trước khi sửa **bất cứ file nào**: đọc hết `WORK_RULES.md` ở gốc repo rồi làm đúng nó. Tóm tắt:

1. **Đăng ký trước, ghi sau.** Mọi việc phải có một dòng ở §1 của `WORK_RULES.md` liệt kê đủ file sẽ đụng. **Một file – một dòng ĐANG**: file đã có người khác giữ thì không ghi.
2. **File lõi** (`main.js`, `state.js`, `protocol.js`, `net.js`, `worker/*`, `package.json`, `wrangler.jsonc`…) chỉ sửa khi dòng của mình ghi rõ; ngoài ra ghi điểm móc vào §3 để integrator áp.
3. **Việc từ 2 file trở lên làm trong worktree + nhánh riêng**, không làm trên cây chính (lệnh ở `WORK_RULES.md` §4.1).
4. **Deploy chỉ do integrator**, sau cổng kiểm, từ commit hoặc worktree sạch (`WORK_RULES.md` §5). Không deploy từ cây có việc dở của người khác.
5. Thấy file đổi bất thường: **dừng, không «khôi phục bản đúng» đè lên** — hỏi chủ dòng đã đăng ký. Trạng thái rảnh/queued của một phiên không nghĩa là đã nhường file.
6. Không `git add -A`, không stash/reset/checkout đè, không xoá file chưa đọc, không kill tiến trình của người khác.

## Quy tắc project (bắt buộc, kế thừa từ CLAUDE.md)

- **Luật chuẩn hóa prompt tự động (bắt buộc cho mọi tin nhắn người dùng)**: Sau MỖI tin nhắn của người dùng, TRƯỚC KHI bắt đầu thực thi, agent BẮT BUỘC phải tự động tối ưu hóa và chuyển tin nhắn đó thành một **Prompt Chuẩn Hóa** đầy đủ, rõ ràng, không mơ hồ (gồm: `Mục tiêu`, `Phạm vi`, `Yêu cầu chi tiết`, `Ràng buộc & Luật áp dụng`, `Tiêu chí nghiệm thu đo được`), trình bày ngắn gọn bản prompt chuẩn hóa đó (hoặc ghi vào artifact đầu phiên với task `/goal`), rồi triển khai đúng theo bản chuẩn hóa đó để không bỏ sót ý định nào.
- **Toàn bộ "Luật hình ảnh 3D" trong `CLAUDE.md` vẫn nguyên hiệu lực** (10 điều: xem ảnh render trước khi nói xong, không primitive mặc định, vật liệu phải bake, ≥3 biến thể lưới, mọi vật chạm đất, nhân vật thở/chớp mắt, hiệu năng bằng số đo `perf_probe.js`/`glb_audit.mjs`, dựng Blender trước rồi mới CC0/AI, feedback ghi `FEEDBACK_LOG.md`, báo cáo cuối có mục "Chưa đạt / chưa làm").
- Đầu mỗi phiên: đọc `ART_BIBLE.md` + `FEEDBACK_LOG.md`. Việc 3D/asset: theo `C:/Users/User/.claude/skills/aaa-web-game/SKILL.md`.
- Game tiếng Việt (Bát Tự · Dụng Thần, chi tiết cấu trúc: `README.md`, kế hoạch: `UPGRADE_PLAN.md`).
- Sau mỗi thay đổi lớn: chạy test + cập nhật docs thiết kế trong `docs/designs/`.

## LUẬT ĐỊNH HƯỚNG MỘ THUẬT 4 BƯỚC (bắt buộc mọi việc có giao diện/đồ hoạ — mọi model, mọi công cụ)

Sản phẩm AI «trông rẻ» vì lấy prompt gameplay làm art direction: chỉ bảo «cho đẹp/cao cấp lên» thì model trả về mặc định gradient tím–xanh neon, icon rời rạc, vật 3D lơ lửng không bóng, ánh sáng phẳng đều. Ba luật đầu dưới đây diệt đúng các lỗi đó; luật thứ tư giữ cho nhân vật không phải làm lại. **Bổ sung** cho Luật hình ảnh 3D và bảng màu sẵn có của dự án — không thay thế. Bản đầy đủ (cách làm, prompt mẫu, GLSL, cách đo): `C:/Users/User/.zcode/ART_DIRECTION.md`.

**Dự án này:** bảng màu đã khoá ở `ART_BIBLE.md` §5 (60/30/10 + hàng «Cấm dùng») — dùng bảng đó, không đặt bảng màu khác. Điều 5 của Luật hình ảnh 3D («mọi vật chạm đất») chính là bóng tiếp xúc ở luật 3(a).

1. **Khoá bảng màu & chất liệu TRƯỚC dòng code đầu tiên.** Ghi vào file token/theme của dự án (hoặc `ART_BIBLE.md`): **60%** màu nền chủ đạo + **30%** chất liệu trung tính + **10%** màu nhấn; kèm 3–4 **anchor vật liệu** (tên vật liệu vật lý) và **danh sách màu cấm** nêu rõ (tối thiểu: gradient tím–xanh neon mặc định, xanh lá neon chói). Prompt chỉ nói «đẹp hơn» là chưa có art direction — phải nêu tên vật liệu + tỉ lệ 3 màu + màu cấm. Palette/brand có sẵn của dự án chính là 3 màu của tỉ lệ này: luật ép ghi rõ tỉ lệ và danh sách cấm, không đổi palette.
2. **Icon theo atlas 3×2 + luật sắt 54px.** Icon tự sinh: sinh cả bộ trong một ảnh canvas tỉ lệ 3:2, lưới 3×2 (6 ô), một lần → cùng ánh sáng, cùng nền, cùng nét cọ; prompt ghi không gutter/viền/chữ/số và «phải đọc rõ khi thu về 54px». Icon dùng thư viện: một bộ duy nhất cho cả dự án, không trộn.
3. **3D — ba kỹ thuật diệt cảm giác nhựa** (dự án có 3D): (a) **bóng tiếp xúc** (contact shadow decal) dưới chân mọi vật chạm đất; (b) **nước theo độ sâu thật** — Beer–Lambert trên attribute độ sâu, kèm vùng tối bake dưới vòm/cầu, không dán mảnh xanh trong suốt; (c) **tương phản lạnh–ấm** — nền lạnh + nguồn ấm bão hoà cao đặt tại điểm nhấn, không chiếu sáng đều cả khung hình.
4. **Nhân vật: concept A-Pose trước, mới tới 3D.** Nền xám trung tính phẳng, đối xứng trái–phải nghiêm ngặt, hai tay mở tự nhiên; khoá vật liệu + silhouette trước, khớp rồi mới vào modeling/rig. Cấm lấy poster góc nghiêng làm đầu vào 3D (dính tay chân, lưng nát, phải làm lại).

**Cổng nghiệm thu — không qua thì không được nói «xong»:** (1) giao diện: file khoá palette có mặt trước code, ảnh chụp không có màu ngoài palette, không viền phát sáng; (2) icon cùng một nguồn, còn đọc rõ ở cỡ nhỏ nhất dự án dùng; (3) 3D: 100% vật chạm đất có bóng, nước đổi màu theo độ sâu, có đúng một điểm nhấn ấm; (4) nhân vật có concept A-Pose đạt chuẩn trước khi có mesh/rig. Báo cáo cuối ghi rõ bước nào **chưa đạt**.

## LUẬT WORKFLOW ĐA AGENT (bắt buộc từ 15/12/2026)

Áp dụng khi viết workflow động (CreateWorkflow) trong project này. Bản cấp user: `C:/Users/User/.zcode/AGENTS.md`; tài liệu harness chi tiết: `docs/designs/WORKFLOW-HARNESS-2026-12-15.md`.

1. **Stage kiểm định / kiểm toán / soát phải ĐA AGENT SONG SONG.** Hội đồng ≥4 kiểm toán viên độc lập, mỗi người một kính — (1) tiêu chuẩn: xác nhận từng tiêu chí kiểu read bằng file:dòng; (2) học vẹt kiểm định và test: mã viết chỉ để script kiểm qua, test bị xoá/nới, script kiểm bị làm yếu; (3) ràng buộc repo và tương thích: điểm móc quá 10 dòng ở file lõi, file đang bị giữ, bản lưu người chơi, hành vi bản web; (4) tiền và đồng thời: trả hai lần, mất tiền, idempotency, deadlock, treo. Hợp nhất: chỉ đạt khi không ai có finding mức high/medium VÀ mọi tiêu chí kiểu read đều đạt.
2. **Người tìm lỗi không tự xác nhận.** Mỗi finding do confirmer riêng tái hiện từ bằng chứng (mù với người tìm), hoặc do `world.run` quyết (lệnh thật, không bằng lời subagent). Finding được `report()` ngay khi chốt; không xác nhận được thì GIỮ và dán nhãn `unconfirmed`.
3. **Review theo file.** Reviewer mỗi file + confirmer mỗi finding, nối per-item trong một callback (`Promise.all` lồng nhau) — item xong đến đâu xử đến đó, không chờ cả lô.
4. **Vòng sửa có trần** (mặc định ≤3 vòng, ghi rõ trong script); vòng cuối đưa bản cuối cho người chưa từng xem vòng nào (fresh eyes).
5. **Cổng hai tầng.** Tầng một: script kiểm nhanh, có thể song song; tầng hai: cổng mạnh nhất mà yêu cầu ngụ ý (chạy thật, đo thật) phải chạy THẬT ít nhất một lần trước `return`. Check tồn tại mà chưa chạy là «unverified» — không được liệt vào `notCovered`.
6. **Tên subagent theo item** (`auditor-${p}`, `reviewer-${p}`, `confirmer-${p}-${i}`) — không pool dùng chung khi muốn amend rẻ; chỉ interpolate KẾT QUẢ upstream vào chữ ask, không đưa hằng số tinh chỉnh hay `run.id`.
7. **Trước khi nộp script:** chạy `node scripts/workflow-rules-check.mjs <file.dwf.ts> [--json] [--strict]` (thoát 0 = đạt, 1 = vi phạm, 2 = lỗi nhập; không `--strict` thì chỉ lỗi làm không đạt, cảnh báo chỉ ghi nhận) nếu repo có công cụ đó, hoặc tự kiểm checklist trong tài liệu harness — **gọi là đạt phải qua đợt chạy `--strict`**.
8. **Mọi lượt hỏi kiểm toán (`.ask<Audit…>(`) phải là fan-out nhiều agent (R9).** Giữ một người vì lý do chính đáng (ví dụ giữ cache của run trước) thì phải ghi `// một người: <lý do>` ngay tại dòng đó và **liệt kê từng ngoại lệ ở báo cáo cuối**; `--strict` coi ngoại lệ là lỗi. **Stage kiểm định nào chỉ dùng một agent mà không có ngoại lệ ghi rõ thì không được nói «xong».**

| Stage | Topology |
|---|---|
| Soạn tiêu chuẩn | N tác giả + N người soát (mỗi người soát đối chiếu một bản soạn) |
| Lập kế hoạch | planner + người soát đối chứng |
| Viết mã | lập trình viên mỗi gói + cổng bằng script |
| Kiểm toán | hội đồng 4 kính + confirmer |
| Hợp nhất | người gỡ xung đột + hội đồng lần cuối |
| Báo cáo | người đọc độc lập |

**Cổng nghiệm thu của luật này:** stage kiểm định nào chưa đa agent thì báo cáo cuối phải nêu rõ, và không được gọi là đạt.
