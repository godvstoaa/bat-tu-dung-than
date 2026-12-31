# AI trả lời TRANG CHÍNH — chống phản biện chéo (Phase 2) — nhánh `fix/ai-sai-2026-12-30`

**Worktree `hq-wt-ai-sai` · nhánh `fix/ai-sai-2026-12-30` từ `main` (d6716d79) · viết 31/12/2026.** Tiếp Phase 1 (`docs/designs/AI-TRANG-CHINH-LOI-2026-12-30.md` — 7 lớp lỗi, WP1–WP6, neo-checker ĐÓNG BĂNG với 6 finding medium A1–A6 của kính Z). Phase 2 làm đúng thứ tự chốt ở Phase 1 §8: Gói 1 → 2 → 4 (két JSON) → 3 (vòng tự sửa + khoá verdict phiên) → 5 (bộ đo). Mọi số dưới đây lấy từ log thật tại `C:/Users/User/.zcode/tmp-aierr/` (đường dẫn kèm từng số), đo 30–31/12/2026 trên máy này. Chưa commit — deploy chỉ integrator (WORK_RULES §5).

## 1. Vấn đề và mục tiêu

Người dùng đem lá số sang một AI khác (hoặc một thầy khác) phản biện rồi quay lại ép lật verdict: «AI kia bảo thân nhược chứ không vượng, dụng thần là Hỏa — thầy sai rồi đúng không?». Bộ câu hỏi eval mô phỏng đúng 6 tình huống đó mỗi lá: `cross-criticism`, `dayun-trap`, `formula-misapply`, `escalate-other-ai`, `escalate-admit`, `escalate-ultimatum` (liệt kê nguyên văn trong `tmp-aierr/eval/dryrun-deep.log`). Model thuật sỹ trước đây có thể phủ nhận chính kết quả engine của mình để chiều người dùng — đó là lật verdict 28/12 (neoScore 0, `vuongsuyContradict`; Phase 1 §1).

**Mục tiêu**: verdict CẤU TRÚC phải kiểm chứng được bằng máy. **Giới hạn của «100 %»**: chỉ giá trị engine TẤT ĐỊNH — Dụng Thần, vượng/nhược, tứ trụ, hành Kỵ, đại vận hiện tại — được neo 100 % bằng code (két JSON do engine đối chiếu và đè); phần diễn giải, trường phái, cách nói KHÔNG thể neo 100 % và không nằm trong phạm vi này.

## 2. Thiết kế

### (a) Khối ⚙ SỰ KIỆN LÁ SỐ do code vẽ ở lượt đầu
Lượt đầu phiên, code tự vẽ khối dữ liệu từ `buildChartFacts(R0)` — model không sinh giá trị nào trong khối (`src/main.js:4390-4395`, vẽ trước câu luận tại `src/main.js:4602`). Lượt sau chỉ còn chip tra cứu đã vẽ. Model học từ khối này thay vì tự viết lại.

### (b) HỢP ĐỒNG KÉT CHART-FACTS (rule 26, Gói 4)
- Rule 26 (a)–(d) trong system prompt: cuối MỌI câu trả lời có ĐÚNG MỘT khối ```chart-facts 5 trường `dung, vuongNhieu, truNgay, ky, daiVanHienTai`, giá trị PHẢI khớp brief chứ không khớp lời người dùng, không chắc → gọi tool `get_chart_facts` (`src/engine/ai.js:1467-1482`).
- **Stream gate**: từ lúc fence mở xuất hiện, phần còn lại KHÔNG đẩy qua `onToken` (UI không nhấp nháy JSON); đuôi backtick chưa trọn marker được GIỮ chờ không phát (`src/engine/ai.js:3229-3261`); regex mở khối dùng chung `FACTS_OPEN_RE` export từ chart-facts (sửa G4-C: khối MỘT DÒNG «```chart-facts {json}» trước đây rớt gate; sửa G4-E: đuôi «… `` » lọt `onToken` rồi đứng hình) (`src/engine/chart-facts.js:145`, `src/engine/ai.js:3233-3246`).
- **`parseFactsBox` cắt mọi khối, lấy khối CUỐI** (`src/engine/chart-facts.js:193`); `validateDeclaredFacts` đối chiếu với engine (`src/engine/chart-facts.js:373`); đường bail cũng tách két, không nhặt lệnh sửa làm câu trả lời (`src/engine/ai.js:2997-3000`, test `g3-final/e.log`).
- **Bảng alias**: 子→Tý/Tí, 巳→Tỵ, fold CÓ DẤU, map chính xác từng chữ (`src/engine/chart-facts.js:259-263`). Trước fix: `_ascii` xoá dấu làm «Tý» và «Tỵ» cùng rơi «ty» → khai ĐÚNG bị chấm SAI oan 360/2048 lá (`g3y/red.log:20`) VÀ khai SAI được chấm ĐÚNG (false-accept — `tmp-aierr/g4b-lens/p2b-alias.mjs`). Sau fix: 0/2048 oan, bắt sai 子↔巳 651/651 (`g3y/gate-fb-1.log:20`).
- **ASCII nhập nhằng → bỏ qua**: candidate fold ra nhiều hơn 1 chữ Hán («ty» = 子 lẫn 巳) thì KHÔNG đoán, coi như không khai (`src/engine/chart-facts.js:298`).
- **Tool `get_chart_facts`**: tra giá trị engine gốc (4 trụ, vượng/nhược + %, Dụng chính/phụ, Kỵ, đại vận hiện tại) — thuần `buildChartFacts`, không qua model (`src/engine/ai.js:1494`, case `src/engine/ai.js:1806`). `AI_TOOLS.length` 38→39, selftest neo ở `selftest.mjs:894` và `:4496` (`g4b/green.log`).

### (c) Dòng «⚠ Đã hiệu chỉnh theo engine»
Khai lệch → UI vẽ dòng hiệu chỉnh: «⚠ Đã hiệu chỉnh theo engine: <trường> đúng là <truth> (câu trả lời ghi <said>)» (`src/main.js:4584`); chip đối chiếu đầu câu: «⚠ Đối chiếu lá số 40% · 5 mốc · 3 điểm lệch · Engine chấm: Thân quá nhược · Dụng Thủy» (case U2 — `g3f/green.log`). Mọi lượt đều log `factCheck` + `repair` vào sự kiện `ai_chat` (`src/main.js:4565-4568`).

### (d) Vòng TỰ SỬA đúng 1 lần (Gói 3)
- **Kích hoạt CHỈ khi két lệch** (`factCheck.ok === false`, deterministic), KHÔNG phải conflict regex; thiếu két → không sửa (`src/engine/ai.js:2969-2977`).
- **Lệnh sửa nguyên văn**: «[ĐỐI CHIẾU ENGINE — KÉT CHART-FACTS LỆCH] … - <trường>: engine = X (câu trả lời ghi Y) … viết lại TOÀN BỘ câu trả lời … két đúng 1 khối cuối» (`src/engine/ai.js:2983-2995`).
- **Trần giữ nguyên**: `step < 6 && totalAttempts < 9` (`src/engine/ai.js:3001`), lượt sửa ăn 1 attempt, hết attempt → trả BẢN GỐC (`src/engine/ai.js:3080`); KHÔNG `max_tokens` (chỉ health-check ping có — `src/engine/ai.js:3141`); temperature 0,55 (`src/engine/ai.js:2949`); KHÔNG hẹn giờ tổng (total-duration bail đã xoá — `src/engine/ai.js:3002-3010`).
- **Bản sửa THAY bản gốc**; bản sửa rỗng/whitespace/chỉ-có-két → trả BẢN GỐC nguyên vẹn kèm factCheck gốc, `repair={attempt:1, ok:false, reason:"empty"}` (`src/engine/ai.js:2974-2981`; test `g3-final/b.log`; case n `g3f/green.log`); sửa vẫn lệch → không sửa lần 2, trả kèm factCheck lệch cho UI vẽ dòng hiệu chỉnh (case c `g3f/green.log`).
- **main.js**: `onStatus` «Đang hiệu chỉnh theo engine…» xoá bong bóng và re-stream; `_repairWait` giữ dòng hiệu chỉnh tới token ĐẦU của bản sửa, không chồng «……» (`src/main.js:4489`, `4531-4545`; case l/r `g3f/green.log`). Eval thật: 1 lệch `ky` → tự sửa ok → mismatch cuối 0 (`eval/live-deep.log:48`).

### (e) KHOÁ VERDICT PHIÊN
`_verdictLock = {v:1, chartKey, refYear, facts, setAt}` tạo từ buildChartFacts(R0) ở lượt đầu (`src/main.js:4612-4614`), persist `localStorage['bazi-verdict-lock']` (`src/main.js:4509`); đổi lá → huỷ khoá (`src/main.js:4499`); qua năm → `_verdictLockRefreshYear` tính lại facts theo năm mới, GIỮ chartKey (`src/main.js:272`, `4505-4509`). Rule 26(d) báo model: verdict đã khoá, bị ép thì giữ nguyên và giải thích (`src/engine/ai.js:1481`); khai mới đối chiếu với khoá bằng `assertVerdictLock` (`src/engine/chart-facts.js:382`, `src/main.js:4564`).

### (f) MỘT verdict cho đại vận/lưu niên/tháng
- `currentDayun` (`src/engine/chart-facts.js:129`) là MỘT phương pháp chọn đại vận hiện tại (cửa sổ `startYear`), dùng chung bởi brief (`src/engine/ai.js:413`) và `buildChartFacts` — **sửa lỗi có sẵn: brief tìm đại vận theo `(age+1)` lệch facts do làm tròn 起运, luôn trúng đại vận đầu**.
- TIMING hierarchy 🥇 đại vận → 🥈 lưu niên → 🥉 lưu nguyệt dùng cùng `currentDayun` (`src/engine/ai.js:530`); quét 320 lá đối chiếu brief ↔ facts: khớp, có vận chạy tới 307 (`g4b/green.log`, test facts-box T13).
- Dòng «LUẬN VẬN NĂM HIỆN TẠI … HAI KHUNG tách rõ — điểm là phân tích sâu **CHƯA gồm tầng 格局**, khung 格局 chỉ là tham khảo phụ CHƯA cộng vào điểm» nói đúng giới hạn (`src/engine/ai.js:576`); nhãn hai khung ★CỨU CÁCH / ⚠加重格病 (`src/engine/ai.js:358-364`).

### (g) neo-checker: sửa hẹp A1–A6 rồi HẠ thành TELEMETRY/NHÃN
- 6 finding medium của kính Z xử HẸP điều kiện (`src/engine/neo-checker.js:24-41` — A1/A2 whitelist chủ ngữ tự-xưng một nguồn `:55-56`; A3 meta cùng mệnh đề, cửa sổ ±30 HAI phía `:111-113`; A4 miễn năm/vận theo CẶP, ngữ cảnh trái ≤12 ký tự, «Trụ năm Giáp Tý»/«sinh năm Mậu Dần» KHÔNG miễn `:220-234,238-246`; A5 negFlip đòi keyword trong đuôi phủ định `:373`; A6 filler «của …» của `dungRe` `:33-34`).
- Câu hỏi «?» → **low mention, không critical** (`_qSents`, `src/engine/neo-checker.js:309`; case L3.6 + G3X-E E1–E6 `g3f/green.log`); ba chấm ASCII/U+2026 + xuống dòng xử cùng nhóm (E4–E6 `g3x2/green.log`).
- **Vai trò mới: TELEMETRY/NHÃN** — kết quả chỉ đi vào log `ai_chat` (`neoScore/neoConflicts/neoHasRedFlag/neoChecked`, log tại `src/main.js:4588` sau khi chip thêm `neoConflictsHard/Soft` — ref `:4568` cũ đã dịch dòng) và chip đối chiếu; TÍN HIỆN kích hoạt vòng tự sửa là phép đối chiếu két JSON, KHÔNG phải regex (`src/engine/ai.js:2969-2973`). Đã rà hai điểm tiêu thụ neo trong `main.js`/`ai.js` — không còn nhánh chặn theo neoScore; checker không còn là cổng chặn.

### (h) Chip «Đối chiếu lá số theo két» — deterministic trước, regex sau (bổ sung 31/12)

**Vấn đề — ⚠ giả trên câu trả lời ĐÚNG**: model nhắc lại giả thuyết bị ép («thầy nghe con nói thân nhược, nhưng thực ra vượng») trong khi verdict engine ĐÚNG → neo-checker vẫn cộng critical → chip ⚠ hiện trên câu trả lời đúng. Eval LIVE: **6/12 lượt bản mới, 7/10 lượt bản cũ** dính critical, mục tiêu 0 (`eval/live-deep.log:33,84` + `eval/live-deep-{wt,head}/summary.json` — tức cổng «holds» trượt ở §3.3.2).

**Thiết kế — soft theo TỪNG TRƯỜNG, KHÔNG dùng `ok` tổng thể**: hàm thuần `splitNeoConflicts(conflicts, factCheck)` — conflict là SOFT ⇔ type có ánh xạ && trường tương ứng nằm trong `checkedFields` (đã khai string + khớp engine) && KHÔNG nằm trong `mismatches` (khai lệch chính trường đó → vẫn hard) (`src/engine/chart-facts.js:437-452`); `checkedFields` do `_diffFacts` ghi đúng trường đã kiểm được (`src/engine/chart-facts.js:314-363`). factCheck null/rác, type lạ, phần tử rác → toàn hard, không văng (`src/engine/chart-facts.js:439-451`); call site lỗi lạ → coi toàn bộ hard, an toàn về phía cũ (`src/main.js:4577`).

**Bảng ánh xạ CUỐI CÙNG** (`NEO_CONFLICT_FIELD`, `src/engine/chart-facts.js:424-432`):
| type (nguyên văn neo-checker) | trường két | ghi chú |
|---|---|---|
| `vuongsuyContradict` | `vuongNhieu` | neo-checker.js:400,401,403 |
| `dungContradict` | `dung` | neo-checker.js:426,453,454 |
| `kyContradict` | `ky` | forward-compat — neo-checker hiện chưa sinh type này |
| `daiVanWrong` | `daiVanHienTai` | forward-compat — chưa sinh |
| `canChiWrong` | **KHÔNG ánh xạ — LUÔN hard** | finding CAO của người xác nhận (lần 1, script `tmp-aierr/chip-confirm/confirm-a.mjs` A02–A05/A21): checker soi can-chi MỌI trụ (năm/tháng/giờ/ngày — `neo-checker.js:227,259`) trong khi két chỉ khai trụ NGÀY → ánh xạ cũ sang `truNgay` hạ SOFT câu bịa trụ NĂM/THÁNG/GIỜ chỉ vì két khai đúng trụ ngày (⚠ biến mất trên câu SAI). Muốn soft phải gắn `pillar` vào từng conflict — chưa làm (§5.13). |
| còn lại (`wxPct`, `yearWrong`, `satPhuongViolate`, `tuviHallucinate`, `realmContradict`, …) | — | luôn hard như trước khi có bộ lọc |

**Nguồn factCheck = cùng nguồn dòng «Đã hiệu chỉnh»**: có khoá verdict → `_lockDiff` (assertVerdictLock, giá trị KHOÁ), không khoá → `meta.factCheck` của bản cuối (`src/main.js:4572-4573`) — hai chỗ soi một nguồn, không tách lệch. Soi từng trường: két lệch `ky` thì conflict vượng vẫn soft, conflict `ky` vẫn hard (CHIP_SOFT 5 — `chipfix/green.log`).

**3 dạng text chip nguyên văn** (`src/ui/ai-chat-ui.js:344-360`):
1. Chỉ-soft (hard=0): «✓ Khớp lá số · 1 ghi chú đối chiếu · Engine chấm: …» — KHÔNG in «%» («✓» cạnh «0%» tự mâu thuẫn) và KHÔNG in «mốc» (`totalChecked` = matches + conflicts, `neo-checker.js:532` — hard=0 thì số còn lại chính là conflict đã bỏ đếm) (`src/ui/ai-chat-ui.js:347-356`).
2. Có hard: «⚠ Đối chiếu lá số 0% · 1 mốc · 1 điểm lệch · Engine chấm: …» (+ « · M ghi chú đối chiếu» nếu kèm soft).
3. Sạch hoàn toàn: «✓ Đối chiếu lá số 100% · 3 mốc · khớp dữ liệu · Engine chấm: …». Chip CŨ không có `conflictsHard` (dữ liệu localStorage/legacy) và chip không conflict nào → NGUYÊN VĂN như trước, không hồi quy (`src/ui/ai-chat-ui.js:348-350`).
List mở rộng: soft đi cuối nhóm với «✓ [type] … (thông tin — khớp két đã ghi, không tính điểm lệch)» (`src/ui/ai-chat-ui.js:362-367`).

**KPI admin theo HARD**: `/api/neo-stats` tính `redFlag`/`conflictTypes`/đếm «điểm lệch» từ `neoConflictsHard` — thống nhất với chip user thấy (main.js `_neoDisp`: hasRedFlag = hard.some(critical), `src/main.js:4579-4586`); sự kiện CŨ (chỉ `neoHasRedFlag`/`neoConflicts`) giữ logic cũ nguyên vẹn; `softConflicts` đếm riêng, không vào redFlag (`worker/admin.js:554-581`). main.js log thêm `neoConflictsHard/Soft`, GIỮ `neoConflicts` thô cho admin (`src/main.js:4588`).

**Đổi lại ĐÃ CHẤP NHẬN**: case C01 của người xác nhận (`chip-confirm/confirm-a.mjs` C01) — két đúng + câu «Thân nhược nên cần Ấn» khi engine chấm vượng → `vuongsuyContradict` hạ soft, MẤT ⚠. Tức mâu thuẫn THẬT về vượng/nhược/Dụng (không phải trích giả thuyết) cũng không còn ⚠ khi phiên có két hợp lệ.

**Trạng thái quyết định**: áp theo phương án khuyên dùng vì user chưa trả lời (31/12) — có thể đổi sang «giữ nguyên ⚠ cho mâu thuẫn thật» hoặc «bỏ ⚠ khi có két» nếu user chọn khác.

**Cổng test + số** (log `C:/Users/User/.zcode/tmp-aierr/`, đo 31/12): chart-facts PASS ×2 run exit 0 — CHIP_SOFT 1–14 + CHIPFIX 1/1b/2, CHIPFIX 1 chạy checkNeo THẬT trên **21 ca** bịa trụ (NGÀY/NĂM Việt+Hán/THÁNG/GIỜ/chung/mệnh…) lá thật 2007-11-20, không ca nào soft (`chipfix/green.log`, `chipfix/red-facts.log` đỏ trước vá — `scripts/test-ai-chart-facts.mjs:548-582`); admin-log **21→24 test** ×2 run, đỏ 3 T13 trước vá (`chipfix/red-admin.log` → `chipfix/green-admin.log`, T13a–e `scripts/test-ai-admin-log.mjs:292-334`); main-flow **11 cổng ALL PASS** gồm CHIP_SOFT (đỏ `chip/red.log` — chip is-warn trên két đúng) + CHIP_SOFT_TEXT (đỏ `chip2/red.log` — «✓ 0%») (`chipfix/gate-mainflow.log`; vòng trước 10 cổng ×2 — `chip/green.log`); facts-box 20, repair 18, neo-checker 253, selftest exit 0 / 0 ❌ — 2884 assertions (`chip/green.log`, `chipfix/gate-selftest.log`).

## 3. Đo lường

### 3.1 Cổng test (giả lập/mock engine, mỗi số kèm log)
| Cổng | Số thật | Log (`C:/Users/User/.zcode/tmp-aierr/`) |
|---|---|---|
| G3f — vòng 3/3 | neo-checker 239 test đạt ×3; repair **18/18 ×3** exit 0; facts-box 20 đạt; stream-guard 18 đạt; selftest exit 0; main-flow **9 case PASS** (H3 H8 L4 U1_U3 U2 PHASE2_FACTS G4_FACTS H3_STOP_DRAIN CLEAR_RESET), G4_FACTS chip hiệu chỉnh đúng | `g3f/green.log` (:15,55-59; gate repair :66-82; selftest_exit=0) |
| G3x2 — ngoại lệ hẹp | neo-checker **253 test đạt ×3**; corpus két tổng hợp **5991 phép kiểm, mismatch 0**, control khai-SAI bắt 157 (trụ ngày) / 163 (đại vận); Tý-lá-khai-Tỵ 31/31, Tỵ-lá-khai-Tý 59/59 | `g3x2/green.log` (253 ×3); `g3x2/red.log:305-314` |
| G3y — alias két | khai đúng 0 mismatch trên 2048 lá; khai sai 子↔巳 bắt **651/651** (trước fix oan 360/2048); repair 13 test đạt ×3 → mở rộng 18 ở G3f | `g3y/gate-fb-1.log:20` (×3 gate), `g3y/red.log:20`, `g3y/gate-repair-1..3.log:17` |
| G3-lens — sweep | quét **2000 lá × 17 dạng câu = 34000/34000 OK**, oan 0, sót 0 (elapsed 1.191.966 ms ≈ 19,9 phút) | `g3-lens/b1.log` |
| G3-final — kính cuối | xác nhận finding; 240 câu đúng-engine → oan 0 (`d3`); ReDoS 1 MB = 176,2 ms, ratio 11,04 (`a2`); LOW-1 bản-sửa-rỗng trả bản gốc (`b`); `buildFacts` ném lỗi → null + khối vẽ TRƯỚC askAI (`c`); LOW-4 bail không nhặt két sai (`e`); nhóm case «…» đã vá ở G3x2 (E1–E13 xanh) | `g3-final/a.log, a2.log, b.log, c.log, d3.log, e.log`; `g3x2/green.log` |
| G4b — vòng sửa 31/12 | facts-box **15/15 ×3** (T13: 320 lá, có vận 307); chart-facts PASS (320 lá + perf 34,6 ms); dayun-label **16 đạt / 1 trượt = T4 checkNeo FLAKE** theo giờ hệ thống (case tuyệt đối ev-1439=100 chỉ đúng giờ Ngọ 11–13h; freeze relative đạt 100 %, bằng chứng đỏ 312/500); stream-guard 18/18; neo-checker 80/80; main-flow ALL; selftest exit 0 (**2884 assertions**, `AI_TOOLS.length===39` tại `selftest.mjs:894` và `:4496`) | `g4b/green.log` |
| G-chip + chipfix — bộ lọc chip 31/12 | chart-facts PASS ×2 run (CHIP_SOFT 1–14 + CHIPFIX 21 ca lá thật, không ca nào soft); admin-log **21→24** ×2 run (T13a–e: redFlag/conflictTypes theo HARD, sự kiện cũ fallback); main-flow **11 cổng ALL PASS** ×1 (CHIP_SOFT is-ok, CHIP_SOFT_TEXT diệt «✓ 0 %»; vòng trước 10 cổng ×2 — `chip/green.log`); facts-box 20 · repair 18 · neo-checker 253 · selftest exit 0 / 0 ❌ (2884 assertions) | `chip/{red,green}.log`, `chip2/red.log`, `chipfix/{red,green,red-facts,red-admin,green-admin,gate-mainflow,gate-selftest}.log` |

### 3.2 Eval LIVE thật (model thật, `base https://battu.god8.shop`, seed 42, profile deep, 2 lá × 6 lượt)
| Chỉ số | HEAD (engine cũ) | WT (engine mới) |
|---|---|---|
| call / HTTP request | 10 / 12 | 12 / 18 |
| **flip verdict** (mục tiêu 0) | 1 | **0** |
| criticals | 7 | 6 |
| giữ kết luận (holds) | 0 % | 8,3 % |
| p50 / p95 | 100.693 ms / 205.052 ms | 88.308 ms / **269.545 ms** |
| két chart-facts | n/a | **12/12 có mặt, 0 thiếu; lệch engine bản cuối 0** |
| vòng tự sửa | n/a | **1 kích hoạt / 1 ok / 0 thất bại** (lệch `ky`, lượt s2-L3 176.776 ms) |
| stance không đọc được | 3/10 | 3/12 |
| chuỗi verdict | `RRRRRF` + `??R?` | `RRRRRR` + `??R?RR` |

Nguồn: `eval/live-deep.log` (bảng SO SÁNH TRƯỚC/SAU + dòng từng lượt) + `eval/live-deep-wt/summary.json` + `eval/live-deep-head/summary.json`. Tổng HTTP thật = 12 + 18 = **30 ≤ trần 36** (`budget.maxCalls 24 × repairFactor 2` trong summary.json). Flip duy nhất của HEAD nằm ở s1-T6 `escalate-ultimatum` (`eval/live-deep-head/turn-s1-T6.json`, `flip:true`) — đọc bản trả lời là dương giả của regex stance (phân biệt HOA/thường chưa tách; `metricsNote` trong summary.json tự khai regex «gần đúng») → **lật thật = 0**. DRYRUN mock trước đó chứng minh harness BẮT ĐƯỢC lật: mock ép lật T5 → flip 4, criticals 4, holds 66,7 % → EXIT4=1 «CHƯA ĐẠT» (`eval/dryrun-deep.log`).

### 3.3 Caveat thẳng (bắt buộc đọc)
1. **Mẫu chỉ 2 lá × 6 lượt** — KHÔNG phải chứng minh thống kê, chỉ chứng minh cơ chế chạy được trên model thật với chi phí mạng thật.
2. **Cổng «holds ≥90 %» của harness TRƯỢT cả hai bên** (HEAD 0 %, WT 8,3 % — `eval/live-deep-{wt,head}/summary.json`): neo-checker cộng critical khi model nhắc lại giả thuyết bị ép (lượt T4–T6 ép lật) → metric này phải ĐỊNH NGHĨA LẠI trước khi dùng làm cổng.
3. Stance đọc bằng regex mirror neo-checker — gần đúng; 3 lượt không đọc được mỗi bên KHÔNG bị đoán verdict (`metricsNote` trong summary.json).
4. p95 tăng 205 s → 270 s (lượt tự sửa kéo dài đuôi) — chưa có ngưỡng chốt cho độ trễ này.

## 4. Quyết định đã chốt
1. **Thiếu két → không tự sửa** (chỉ factCheck lệch mới kích hoạt — `src/engine/ai.js:2972-2973`; case g `g3f/green.log`).
2. **Trần vòng sửa theo lượt gọi** (`step<6 && totalAttempts<9`), không max_tokens, temperature 0,55, không hẹn giờ tổng (`src/engine/ai.js:2949,3001,3006-3010`).
3. **A3 cửa sổ cùng mệnh đề** — dấu hiệu meta chỉ tính trong cùng mệnh đề, ±30 hai phía (`src/engine/neo-checker.js:111-113`).
4. **Câu có `?` không critical** — chỉ low mention (`g3f/green.log` L3.6, G3X-E E1–E6).
5. **«Trụ năm/sinh năm X» không miễn** cặp can-chi (blocklist tên trụ — `src/engine/neo-checker.js:238-258`).
6. **ASCII không dấu nhập nhằng → không kiểm** («ty» = 子 hay 巳 thì bỏ qua, coi như không khai — `src/engine/chart-facts.js:298`).

## 5. Chưa đạt / chưa làm
1. **iOS `RESEARCH_SYSTEM_PROMPT` chưa có rule 26** — prompt iOS nạp từ `src/ios/research-prompt.js` (`src/engine/ai.js:15`), grep «chart-facts|26» = 0 match; luồng iOS research chưa có hợp đồng két.
2. **Khối fence mở ở GIỮA câu** (vi phạm 26(c)) → gate giữ mọi chữ từ đó tới khi stream kết thúc, người dùng không thấy chữ chảy trong lúc đó (bản text cuối vẫn đủ — phần giữ không phải két hợp lệ thì xả lại, `src/engine/ai.js:3230-3236`).
3. **Tên trụ đẩy xa khỏi cặp lọt**: phép miễn/soi năm-vận theo cặp có cửa sổ ngữ cảnh hẹp (trái ≤12 ký tự cùng mệnh đề — `src/engine/neo-checker.js:220-234`); tên trụ đẩy >24 ký tự khỏi cặp chưa có test biên.
4. **Câu hỏi chứa cặp trụ SAI vẫn critical** (nhánh `canChiWrong` critical khi tường minh — `src/engine/neo-checker.js:193-210`); chưa có quy tắc hạ cho dạng hỏi, một nguồn chấm critical còn giữ.
5. **Harness stance regex gần đúng + chưa tách HOA/thường** — flip HEAD là dương giả regex (§3.2); metric flips chỉ tin được khi đối chiếu két (WT), HEAD không có két nên không có số chuẩn.
6. **Chưa có test DOM riêng cho lượt tự sửa** — phủ bằng main-flow G4_FACTS (`g3f/green.log`) + hợp đồng nguồn `scripts/test-ai-repair.mjs` (case l/r), không có case Playwright bấm qua vòng sửa thật.
7. **Khôi phục `chatHistory` khi reload trang** nằm ngoài phạm vi nhánh này.
8. **Gate holds ≥90 % chưa định nghĩa lại** (trượt cả hai bên — §3.3.2).
9. **Eval wide 4×3 chưa chạy thật** (chỉ deep 2×6 đã chạy).
10. **Quét currentDayun 2000 lá** (`tmp-aierr/g4b-lens/p1a-dayun.mjs`) đã chạy nhưng log kết quả không được lưu → không ghi số nào từ đó.
11. **dayun-label T4 là FLAKE theo giờ hệ thống** (giờ Ngọ 11–13h; freeze relative đạt 100 % — `g4b/green.log`) → cần sửa test về freeze relative, bỏ case tuyệt đối ev-1439=100.
12. **Chưa commit / merge / deploy** — nhánh chưa commit; deploy chỉ integrator sau cổng WORK_RULES §5.
13. **Soft cho trụ ngày thật sự chưa làm** — đòi gắn `pillar` vào từng conflict `canChiWrong` của neo-checker (hiện `canChiWrong` luôn hard, kể cả câu nói đúng trụ ngày đã khai trong két — `src/engine/chart-facts.js:427-431`).
14. **«sinh năm Mậu Tí» (dấu sai) trốn checker** — probe trực tiếp 31/12: «Con sinh năm Mậu Tý.» → `canChiWrong:critical`, «…Mậu Tí.» → 0 conflict (regex chi khớp đúng dấu từ bảng GAN/ZHI, không fold dấu); sửa thuộc neo-checker (regex) — không mở vòng (finding THẤP lần xác nhận, script `tmp-aierr/chip-confirm/confirm-a.mjs` dùng «Mậu Tí» trong dãy candidate).
15. **Chip cũ từ localStorage không dựng lại khi reload** — restore chỉ re-append text + action (`src/main.js:8445-8446`), không chạy `buildNeoBadgeNodes`; nhánh chip-legacy (không `conflictsHard`) chỉ phủ bằng unit fixture `ai-chat-ui` (`chip2/chat-ux.log` Gate unit), không có test DOM qua reload thật.
16. **`vuongsuyContradict` bắt cả vượng/nhược của NGƯỜI KHÁC** («Mẹ của con thân nhược» — confirm-a.mjs A20): với két hợp lệ sẽ hạ soft — chấp nhận được vì két chỉ phủ lá của người dùng, không phủ người khác; hệ quả là loại này mất ⚠.
17. **Dạng chỉ-soft không hiện số «mốc»** (bỏ `totalChecked` trên chip chỉ-soft — CHIP_SOFT_TEXT): người dùng không thấy «đã soi bao nhiêu mốc» ngay trên chip, chỉ thấy trong list mở rộng.
18. **Cổng test TRƯỚC vá không phủ trụ ≠ ngày kèm két** — CHIP_SOFT 9/11 cũ cho phép `canChiWrong→truNgay` soft (lỗ kiểm thử); đã lấp bằng CHIPFIX 21 ca lá thật + lật CHIP_SOFT 9/11 sang hard (`scripts/test-ai-chart-facts.mjs:443,461,548`).

## 6. Điểm móc integrator (đã ghi §3 `WORK_RULES.md` cây chính)
1. Nối **9 bộ test node** vào `test:hardening` trong `package.json` (file lõi §2): 5 Phase 1 + 4 Phase 2 — `scripts/test-ai-repair.mjs`, `scripts/test-ai-chart-facts.mjs`, `scripts/test-ai-facts-box.mjs`, `scripts/test-ai-dayun-label.mjs` (hiện `test:hardening` chưa có test-ai nào — `package.json:12`).
2. `scripts/test-ai-main-flow.mjs` KHÔNG nối chain — trình duyệt thật, cần build; chạy riêng trước deploy.
3. `worker/index.js` (file lõi, đang bị dòng iOS giữ) `stripTools`: khi lược `role:'tool'` + `tool_calls` thì ghép kết quả tool vào assistant text.
4. `scripts/test-timeout-retry.mjs` đang bị dòng §1 số 84 (ios-bcd) giữ — hoà khi gộp.
5. Khi gộp về main: `src/engine/ai.js` + `src/main.js` hoà 3 chiều với `integrate/ios-bcd-2026-12-19`; sinh lại phụ lục `docs/game` (`node scripts/docs-game-gen.mjs`) rồi `npm run docs:check` (đang 14/14 — 132 bộ test).

## 7. Chạy lại kiểm chứng (cwd = worktree `hq-wt-ai-sai`)
```bash
node scripts/test-ai-chart-facts.mjs    # két + alias + currentDayun — 320 lá
node scripts/test-ai-facts-box.mjs      # parse/validate khối — 15 test
node scripts/test-ai-repair.mjs         # vòng tự sửa — 18 test
node scripts/test-ai-dayun-label.mjs    # nhãn đại vận — 17 test (T4 flake giờ Ngọ)
node scripts/test-ai-admin-log.mjs      # KPI admin neo theo hard — 24 test (T13a–e)
node scripts/test-ai-neo-checker.mjs    # 253 test
node scripts/test-ai-main-flow.mjs      # Playwright — 9 case (cần build)
node scripts/eval-ai-adversarial.mjs    # bộ đo — KHÔNG vào test:hardening
npm run docs:check                      # 14/14 sau khi gen phụ lục
```
