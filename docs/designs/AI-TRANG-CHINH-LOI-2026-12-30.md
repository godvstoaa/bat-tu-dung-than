# Sửa 7 lớp lỗi AI trang chính và đường ghi nhận lỗi — nhánh `fix/ai-sai-2026-12-30`

**Worktree `hq-wt-ai-sai` · nhánh `fix/ai-sai-2026-12-30` từ `main` (d6716d79) · viết 30/12/2026, cập nhật 31/12 sau vòng hẹp cuối.** Bàn giao 6 gói sửa (WP1–WP6) cho hội đồng soát và integrator; sau đó qua HAI hội đồng kính ngược (lần 1: 4 kính A–D; lần 2: 2 kính X/Y) + vòng hẹp cuối (vòng 4) bổ sung sửa và test. Tất cả số đo dưới đây lấy từ log thực tại `C:/Users/User/.zcode/tmp-aierr/` (đường dẫn ghi kèm từng số), đo trên máy này ngày 30/12/2026. Phạm vi: **chỉ luồng AI trang chính (`src/engine/ai.js`, `src/main.js`) + đường ghi nhận lỗi (worker/admin, tool log_error), KHÔNG đụng game `src/game/`.**

## 1. Mục đích và phạm vi

Sự cố ghi nhận trên prod **28/12/2026, lượt `ai_chat` 14:32Z** (bằng chứng sự kiện thô: `tmp-aierr/ev-1432.json`, `ev-1439.json` — IP VN, session `sid-mrnrt4e2-riwtq4`): câu trả lời AI **mâu thuẫn chính lá số của nó** (neo-checker chấm `neoScore 0`, cờ `vuongsuyContradict`), trong khi sổ sự kiện `events:log` **đóng băng từ 14:39Z**, tool `log_error` báo «đã log» nhưng KV `err:*` = 0 khoá, và lượt abort/timeout không vào sổ. Soi thêm tĩnh luồng AI thấy 7 lớp lỗi (§2). Phạm vi sửa: đúng các lỗi đó trên nhánh riêng trong worktree, không deploy (deploy chỉ integrator theo WORK_RULES §5), không đụng file lõi `worker/index.js`/`package.json`/`wrangler.jsonc` (cần thì điểm móc §6).

## 2. Nguyên nhân gốc — 7 lớp

| # | Lớp lỗi | Nguyên nhân thật (file:dòng trên bản gốc) |
|---|---|---|
| 1 | **Brief tự mâu thuẫn vượng/nhược** | `analyzeStrength` (`src/engine/chart.js`) quyết Dụng Thần theo tỉ lệ phù trợ thân, nhưng brief ghép kèm summary của `strength3Fa` (3 pháp cổ 得令/得地/得势, ghép tại `src/engine/ai.js:404-405`) — module này tự khai verdict độc lập. Đo trên corpus 4320 lá (1995–1996, 3 tháng × 30 ngày × 12 giờ × 2 giới; lệnh tái hiện `tmp-aierr/docs/meas-corpus-3fa.mjs`, log `tmp-aierr/docs/corpus-3fa-stats.log`): **24,6% lá strong=true bị 3 pháp kết luận «Thân nhược», 4,8% lá strong=false bị nói «Thân mạnh»** (comment code `strength-3fa.js:73-76` ghi 26,6%/4,0% trên corpus khác — cùng bậc; hai số đo hai corpus khác nhau, GIỮ CẢ HAI kèm nguồn, không hợp nhất). Brief in hai dòng kề nhau trái chiều; AI học vẹt rồi tự lập luận hai hướng. |
| 2 | **neo-checker bắt oan + mù** | `src/engine/neo-checker.js:87-104` (bản gốc): dò conflict trên chuỗi thô — bắt oan AI **trích điều kiện công thức** («phép dọa dành cho thân nhược…» = khẳng định sai thật của lượt 28/12 14:32Z); nhánh else-if mất match khi câu nói cả vượng lẫn nhược; pattern chỉ khớp câu mở đầu trực tiếp → «Nhật chủ vượng đủ nhậm quan» trốn; can-chi không khớp tên Việt («Mậu Ngọ»). |
| 3 | **Model viết «đã log» mà không gọi tool; tool trả `logged:true` vô điều kiện** | Prompt cũ bắt model tự khẳng định; tool `log_error` cũ (`src/engine/ai.js`, case `log_error`) fetch fire-and-forget không chờ kết quả → 429/413/mạng chết vẫn «đã log» → tab admin «Nhật Ký Lỗi Tự Ghi» trống (chính là `err:*` = 0 khoá của sự cố). |
| 4 | **503 `free_disabled` bị dán nhãn «admin tắt»** | Client đọc `res.status === 503` rồi nhảy kết luận ai_disabled — không đọc body. Thật ra chỉ `ai_disabled`/`free_ai_disabled` (`worker/index.js:205/214`) là admin tắt; `free_disabled` (`worker/index.js:117`, mọi backend free chết) phải đi đường lỗi HTTP thường (retry bỏ tools 1 lần). |
| 5 | **Timeout TTFT + retry chờ kép + mất đuôi SSE + AbortSignal.any** | TTFT timer 75 s cắt oan khi headers về ở 76–90 s (worker tự có timer tới-headers 90 s) → client coi là lỗi → **retry đúp 151 s**; SSE chunk cuối không `\n`/không `[DONE]` bị rơi (không flush decoder) → mất đuôi câu trả lời; hết trần (abort/timeout) rơi `localFallback` → askAI resolve → `main.js` push Q/A lá cũ vào lịch sử + localStorage của lá mới = nhiễu dữ liệu; `AbortSignal.any` vắng ở Safari <17.4/WebView cũ → TypeError trước cả fetch. |
| 6 | **Đổi lá giữa stream + onStatus xoá chữ + Dừng không log** | Đường skip-chat-reset dùng `currentResult` module-level — stream lá A xong khi user đã submit lá B → brief soi nhầm lá B, Q/A lá A rơi vào localStorage lá B; `onStatus` (preview «đang luận») ghi đè chữ đã stream; bấm ⏹ Dừng nhánh throw không `_logEvent` → mất log hoàn toàn (chỉ còn `ai_question`). |
| 7 | **Throttle chung + blob `events:log` hỏng mất trắng** | `/api/log-error` dùng chung bucket `'rl:'` 30/phút/IP với `/api/event` + `/api/feedback` (`worker/admin.js`) → phiên hỏi AI dày cạn bucket chung → log-error bị 429 **nuốt im** (nguyên nhân trực tiếp `err:*` = 0); blob JSON hỏng (hoặc JSON hợp lệ nhưng không phải mảng) → `log=[]` rồi put đè ⇒ 1498 sự kiện history biến mất chỉ còn 1 event, và blob không-mảng làm `/api/event` trả 400 cho mọi request (brick vĩnh viễn). |

## 3. Thiết kế từng gói (WP1–WP6)

### WP1 — Hoà giải verdict 3 pháp theo cha (`src/engine/strength-3fa.js`)
- `strength3Fa(R)` thêm nhánh chọn chữ theo verdict cha `R.strength.strong` (nơi quyết Dụng Thần), cờ `reconciled=true|false` (`strength-3fa.js:64-120`): (1) cha nói VƯỢNG + count ≤ 1 → mở đầu «Thân vượng (tổng hợp engine)», chẩn đoán N/3 pháp thành dữ kiện phụ; (2) nhánh đối xứng cha NHƯỢC + count ≥ 2; (3) hai bên tự đồng hướng → giữ nguyên chữ cũ.
- **Freeze phép đo**: KHÔNG đổi `deLenh/deDia/deShi/root/biCount/yinRoot/count/note`. Kính A đo lại corpus 2832 lá × 2 lượt (gốc HEAD ↔ mới) — 0 khác biệt phép đo, 824/2832 lá đổi summary (log `wp1/green2.log`, `fa/fa-freeze-3fa.mjs`).
- `[F1]` câu «chủ yếu từ Ấn» chỉ khi điểm ngũ hành Ấn > điểm Nhật Chủ trong `R.wx.score` (cùng bảng điểm analyzeStrength dùng); thiếu field → câu tổng quát, không bịa. `[F2]` mệnh đề Dụng theo `R.yong.primary`. `[F3]` `parentStrong` strict — thiếu/undefined → rơi nhánh (3).
- Hiệu năng: strength3Fa mới 111 ms vs gốc 97 ms trên corpus mẫu (+14,2%, trong trần +20%) (`fb/green-strength-3fa.log` T5).

### WP2 — neo-checker không bắt oan, không mù (`src/engine/neo-checker.js`)
- **Bỏ strip-quote** (kính R2: nó vừa bắt oan quote dài vượt cap vừa che khẳng định sai trong quote ngắn) → thay **guard có phạm vi câu**: mỗi guard chỉ strip tới hết câu hiện tại (dừng ở `. ! ? … — – : ;` hoặc xuống dòng; regex bọc biên độ → tuyến tính, chống ReDoS — `neo-checker.js:53-70`). Guard gồm: giả vượng, «vượng hay nhược», mệnh đề «nếu…thì», phủ định, tiền điều kiện «dành cho…/công thức…», tự nhận lỗi (chỉ phần thừa nhận), quy chiếu «thầy khác bảo…», nhãn trích ngắn, cụm động từ + «dụng» («hỷ dụng/kỵ dụng» không phải Dụng Thần).
- **Both-appear**: câu nói cả vượng lẫn nhược → tính match cho vế khớp brief, chỉ conflict khi vế trái brief đứng trần (không miễn trừ cả hai).
- Subject mở («thân|nhật chủ|mệnh») vào pattern; can-chi khớp thêm tên Việt sinh từ bảng `GAN/ZHI` của `constants.js` (một nguồn, không lập bảng thứ hai, tra chữ thường, cặp can+chi liền nhau) + flag trụ sai `canChiWrong` + flag lật Dụng `dungContradict` (không oan động từ thường; chỉ đối chiếu 4 trụ thật của brief). Shape đầu ra giữ nguyên (admin tương thích ngược) (`neo-checker.js:10-40`).
- **Vòng 4 (R4 — kính X/Y, vòng hẹp cuối)**: dấu hiệu meta chỉ tính trong CÙNG MỆNH ĐỀ (ranh giới `, ; : — –`) và trong ±30 ký tự quanh vế sai — `_metaNear` (`neo-checker.js:77-90`), vế trần trái brief không meta trong cửa sổ → critical, có meta → `low`/mention không vào hasRedFlag; lật Dụng tường minh «Dụng thần KHÔNG PHẢI Kim, mà là Mộc» + động từ ghép («nên chọn|nên lấy|phải dùng|ưu tiên») dò trên bản THÔ (`neo-checker.js:308-310`); `canChiWrong` lên **critical** (vào hasRedFlag) khi câu TƯỜNG MINH nhắc trụ — regex tường minh mở rộng «can/chi ngày…» + nối lại tiền tố trụ tách bởi dấu hai chấm («Trụ ngày: Mậu Dần») (`neo-checker.js:193-210`). Sau vòng 4 checker ĐÓNG BĂNG ở Phase 1 (xem §6).

### WP3 — Tool `log_error` nói thật (`src/engine/ai.js:1660-1730`)
- `_sendErrorLog(a)` mới: fetch `POST /api/log-error` có **timeout riêng 6 s** (`ai.js:1687`) — đây là bail của riêng POST log, KHÔNG phải bail tổng của câu trả lời (TTFT 95 s/idle 45-90 s không đổi); 413/429/500 = từ chối dứt khoát, không gửi lại; fetch ném lỗi mới thử `sendBeacon`; cả hai hỏng → `sent:false`.
- `[F1b]` body > 16 KB cắt client-side trước khi gửi (`ai.js:1676`, worker/admin.js:409 cap 16 KB trả 413 — beacon gửi lại vẫn 413 và chỉ báo «queued» không đọc response → `sent:true` giả); beacon không dùng cho Native bridge (`capacitor://localhost` — trả true giả).
- Trả về `{sent, via: 'fetch'|'beacon'|'none', id?}`; case `log_error` trả Promise, vòng askAI **await** (`ai.js:2017`); kết quả vào `meta.errorReport` cho UI (bail muộn sau vòng tool vẫn báo — `ai.js` block `_errorReport`).
- Prompt sửa: KHÔNG tự viết «đã log»; tool báo gửi thất bại thì chỉ nói đã ghi nhận ý kiến, không bảo người dùng lỗi đã vào sổ (`ai.js` brief đầu hàm).

### WP4 — Telemetry admin nói thật (`worker/admin.js`)
- **Bucket riêng `elrl:`** cho `/api/log-error` (`admin.js:408`), cap 30/phút/IP giữ nguyên — hết nuốt im vì cạn bucket chung.
- **Salvage blob hỏng**: JSON hỏng **hoặc** JSON hợp lệ không phải mảng (`!Array.isArray`) đều rơi salvage — lưu NGUYÊN VĂN blob cũ vào `events:log:broken:<hash12>` trước khi ghi đè; tên khoá theo **12 hex đầu SHA-256 nội dung** (qua `crypto.subtle`, fallback `ts:rand`) — cùng blob salvage 2 lần → 1 khoá, không nhân bản (`admin.js:228`); put salvage ném lỗi → `logWrite=false` giữ blob cũ, lần kế thử lại; TTL 90 ngày như khoá log khác.
- **KPI admin lọc `source:'error'`**: `aiSuccessRate` chỉ đếm `ai_chat` không lỗi (`admin.js:929`) — trước đây đếm thô cả abort/timeout; `aiLatency` không trộn durationMs của lượt lỗi (test T9: 1 thành công 42000 ms + 2 lỗi 3100/800 ms → avg = 42000).
- **Vòng 4 (kính X/Y)**: tử số tỉ lệ đổi sang counter **all-time `cnt:ai_chat_ok`** — đếm best-effort cùng khối với `cnt:ai_chat` mỗi lượt `ai_chat` có `source !== 'error'` (`admin.js:270-272`), đọc cạnh `cnt:ai_chat` ở khối tải counter (`admin.js:715`), `aiSuccessRate = ai_chat_ok / ai_question` trên cùng cửa sổ all-time, làm tròn % (`admin.js:934-937`); counter chưa tồn tại (deploy lần đầu) → `null` → UI hiện «—», KHÔNG 0% (test T11b — `wp4/green4.log`). UI card «Giải Mệnh AI» đọc `t.ai_chat_ok` (hoàn tất đã lọc lỗi) thay `t.ai_chat` thô và thêm **pill «lỗi: N»** theo `aiErrors`, pill vàng khi N > 0 (`admin-ui.js:608`).

### WP5 — Luồng chính trang chính nói thật (`src/main.js:4375-4510`)
- **`R0 = currentResult` chốt tham chiếu lá số LÚC GỌI** (`main.js:4421`): neo-check/log/followups đều soi R0 — không bao giờ soi nhầm brief lá khác.
- **`_aiAbortWhy` hai lý do + win-logic**: `'user'` (⏹ Dừng) / `'chart_change'` (reset khi đổi lá) / `'clear'` (xoá hội thoại); trong cửa sổ drain sau đổi lá/xoá, `chart_change`/`clear` THẮNG `'user'` (`main.js:4381,4501`) — log `ai_chat` `source:'error'` kèm `aborted/userStopped/stoppedBy` cho **mọi** nhánh throw (`main.js:4503` — trước đây Dừng mất log hoàn toàn); đổi lá/xoá KHÔNG vẽ card lỗi, KHÔNG push history (`main.js:4504`).
- **`_gotContent`**: nhận token content đầu tiên → `onStatus` không được ghi đè chữ đã stream (`main.js:4440`).
- UI: dòng xác nhận «✔ Lỗi đã được ghi nhận» CHỈ khi `meta.errorReport.sent=true` (không hiện khi `sent:false`); chip thêm dòng bất biến engine «Engine chấm: <level> · Dụng <hành>» cho chính lá được hỏi R0.
- **Vòng 4 (kính X)**: cờ `aborted` trong log `ai_chat` lỗi không chỉ nhận diện `e.name === 'AbortError'` — thêm nhận `/aborted/i` trong message và bất kỳ `stoppedBy !== null` nào đều đánh `aborted:true` (`main.js:4500-4507`, nhãn `[WP5 X]`) — dừng chủ động vẫn vào sổ dù shape lỗi của backend khác AbortError. Lưu ý §6: biến thể «lỗi không tên AbortError» chưa có case trình duyệt riêng.

### WP6 — Guard stream + timeout (`src/engine/ai.js:3040-3160`)
- **TTFT 95 s** (`ai.js:3046`, `95000` — phải đứng sau timer tới-headers 90 s của worker; cũ 75 s cắt oan → retry đúp 151 s); **không timer tổng mới** khi retry (hết trần trả câu cũ cấm); TTFT nổ khi user CHƯA abort + chưa byte nào → gắn `e.ttftTimeout` → fallback local NGAY nhãn `why:'timeout'`, **không leo thang retry** (chờ kép) (`ai.js:3154`); idle adaptive 45 s/90 s sau byte đầu.
- **H6 mất đuôi SSE**: `_eatLine` dùng chung cho vòng đọc và phần dư cuối (`ai.js:3085` block); `buf += decoder.decode()` flush byte đa-byte; chunk cuối không `\n`/không `[DONE]` vẫn parse (`ai.js:3148`).
- **H9 AbortSignal.any**: vắng → tự ghép (forward abort user vào `_ac` kèm reason, gỡ listener khi xong) (`ai.js:3048-3051`).
- **H1 đọc body 503 MỘT LẦN**: chỉ `ai_disabled`/`free_ai_disabled` là «admin tắt» (fallback ngay, không retry); `free_disabled`/503 không đọc được type → đường lỗi HTTP thường (`ai.js:3070`); abort tới giữa lúc đọc body lỗi → ném lại đúng AbortError, không nuốt thành `HTTP 503`.
- `signal.aborted` → ném lại (không nuốt thành Error thường → không rơi localFallback → không nhiễm lịch sử lá khác).

## 4. Bằng chứng

### 4.1 Bảng test → đỏ trên bản gốc → xanh trên nhánh
| Bộ test (mới, `scripts/`) | Đỏ trên bản gốc (HEAD) | Xanh trên nhánh (SỐ CUỐI) | Nguồn log |
|---|---|---|---|
| `test-ai-strength-3fa.mjs` | 22 ✓ / 17 ❌ | **53 ✓ / 0 ❌** | `wp1/red.log`; `fb/green-strength-3fa.log` (dòng `KẾT QUẢ: 53 ✓ / 0 ❌`; `wp1/green.log` 39 là vòng đầu) |
| `test-ai-neo-checker.mjs` | 3 ✓ / 9 ❌ | **80 test đạt** — 62 vòng 3 (`wp2/green3.log`) → vòng 4 đỏ 66 đạt / 14 trượt (`wp2/red4.log`: X7/X18/A10/B08 severity `high ≠ critical`) → 80 đạt sau vòng 4 | `wp2/red.log`, `wp2/red4.log`, `wp2/green4.log` (00:20, sau `neo-checker.js` 00:19) |
| `test-ai-log-error.mjs` | 2 ✓ / 8 ❌ | **15 test đạt** | `wp3/red.log`, `wp6/green3.log` (23:35) |
| `test-ai-admin-log.mjs` | 5 ✓ / (CÓ LỖI) | **19 test đạt** — 16 vòng 3 (`wp4/green3.log`) → T12 đỏ trên bản chưa vá (`wp4/red4.log`: card phải dùng `t.ai_chat_ok`) → 19 đạt sau khi thêm test counter `cnt:ai_chat_ok` + pill | `wp4/red.log`, `wp4/red4.log`, `wp4/green4.log` (00:11) |
| `test-ai-stream-guard.mjs` | 3 ✓ / 9 ❌ | **18 test đạt** — 15 vòng trước (`wp6/green2.log`) → +T8/T8b/T9 theo kính D | `wp6/red.log`, `wp6/green3.log` (23:35) |
| `test-ai-main-flow.mjs` (Playwright, trình duyệt thật, 7 case) | 6 case ❌ (H3 nhiễm lá A vào localStorage lá B; H8 onStatus xoá chữ 57/57 mẫu; L4 Dừng không log — `events:[]`; U1/U2 thiếu dòng xác nhận/chip) | **ALL WP5 MAIN-FLOW GATES PASSED** (lần cuối `wp5/green3.log` 00:13 — SAU thay đổi `main.js` cuối 00:12) — H8 wiped 0/152; L4 `stoppedBy:'user'`; H3_STOP_DRAIN `stoppedBy:'chart_change'` (đỏ ở `wp5/red2.log`: dính `'user'`); CLEAR_RESET `stoppedBy:'clear'` | `wp5/red.log`, `wp5/red2.log`, `wp5/green3.log` |

### 4.2 Cổng cuối (3 lượt)

- **Cổng lần 1 (thư mục `gate/`, 30/12 23:13–23:28)**: build ✓ (1m01s, `gate/02-build.log`); selftest EXIT 1 do DUY NHẤT một chỗ: `[loop 703/929] vite build phải thành công — TIMEOUT (ETIMEDOUT spawnSync)` ngay sau dòng `BUILD CHECK ✓ — vite build thành công` — đỏ của phép đo (hạn build cũ 60 s), không phải lỗi logic; hardening 5/5; 5 bộ test node x3 EXIT 0; main-flow ok; chat-ux EXIT 0. **Đã xử gốc phép đo**: `selftest.mjs` hạn build 60 → **180 s** (diff `timeout: 60000 → 180000`, chú thích `[R3]` — máy thật build 61–127 s, 60 s là đỏ giả tải máy).
- **Cổng lần 2 (thư mục `gate2/`, 30/12 23:57 – 31/12 00:05)**: `1-vite-build.log` ✓ 46,58 s; `2-selftest.log` **5058 ✓ / 0 ❌, EXIT 0** (giá trị với hạn 180 s — trùng `wp5/selftest-v2.log` 23:53; so với vòng trước `wp4/selftest-r2.log:5132` 5056 ✓ / 1 ❌ đúng ở timeout build); `3-hardening.log` 5/5; `4-five-tests-x3.log` EXIT 0 x3 — LƯU Ý đo lúc 00:02, TRƯỚC vòng hẹp cuối nên neo-checker 62 / admin-log 16 tại đó là số cũ (số cuối ở bảng §4.1); `5-mainflow-chatux.log` main-flow + chat-ux ✓; `6-docs-check.log` **14/14**.
- **Cổng lần 3 (thư mục `gate3/`, chốt Phase 1)**: **13/13 ĐẠT, không còn đỏ** — `build.log` ✓ exit 0 (**35,96 s**); `selftest.log` **5058 ✓ / 0 ❌** (5058 dấu ✓, 0 chuỗi ❌ — hết timeout đo của cổng 1); `hardening.log` chuỗi `test:hardening` 12 file hoàn tất qua `&&`, file cuối `test-accounts-corrupt` 5/5; 5 bộ test node ×3 EXIT 0: strength-3fa **53/0**, neo-checker **80**, log-error **15**, admin-log **19**, stream-guard **18** (mỗi bộ đúng số qua cả 3 lần); `main-flow-run1/run2` 2 lượt `ok:true`, `failures:[]`, `pageErrors:[]` (7 case); `chat-ux-run1` 9 ✓, «ALL AI GIẢI MỆNH UI/UX GATES PASSED (0 errors)»; `docscheck-try1.log` **14/14**; không cổng LISTENING sót.
- Dãy selftest qua các vòng: `wp2/selftest-after.log` 5051 ✓ / 3 ❌ → `wp2/selftest-after2.log` 5052 ✓ / 1 ❌ → `wp4/selftest-r2.log` 5056 ✓ / 1 ❌ (timeout build) → `wp5/selftest-v2.log` + `gate2/2-selftest.log` **5058 ✓ / 0 ❌**.

### 4.3 Ba lượt kính + vòng sửa (hai lượt đầu KHÔNG ĐẠT, vòng hẹp cuối VƯỢT TRẦN 3 vòng, kính Z chốt: B/C ĐẠT — A KHÔNG ĐẠT 6 medium)

- **Hội đồng lần 1 — 4 kính A/B/C/D: KHÔNG ĐẠT** (mỗi kính một lăng kính: A — freeze phép đo WP1 trên mẫu độc lập 2830 lá, 0 diff phép đo, F1/F2/F3 không vi phạm (`fa/fa-freeze-3fa.mjs`); B — chạy lại đỏ→xanh độc lập (`fb/red-*.log`, `fb/green-*.log`); C — sim KV thật: admin 3 sự kiện, salvage log-error (`fc/sim-*.mjs`); D — listener abort + nhiễm dữ liệu đổi lá (`fd/fd-a-listener.mjs`, `fd/fd-b-contam.mjs`)). Vòng sửa gom theo các kính: **R2 neo-checker theo 1 high + 6 med + 2 low** (ghi `neo-checker.js:20-23` — bỏ strip-quote, guard phạm vi câu, em dash vào lớp dừng, vế trần trái brief luôn conflict…); admin-log round-2/3 (LOW-1/LOW-3: put-fail giữ blob, dedupe khoá theo SHA-256); WP6 hoist `reader` ra khối try (kính D — finally cancel khi callback user ném giữa stream) + test T8/T8b/T9 kính D (`wp6/green3.log`); `[F1b]` cap 16 KB + beacon dứt khoát (kính soát WP3).
- **Hội đồng lần 2 — 2 kính X/Y: KHÔNG ĐẠT — 3 medium mới** → **vòng hẹp cuối (vòng 4)**, gom đúng 3 medium rồi dừng: (1) **neo-checker R4** — cửa sổ meta cùng mệnh đề ±30 ký tự, lật Dụng tường minh + động từ ghép, `canChiWrong` critical khi tường minh (chi tiết §3 WP2; đỏ vòng 4: `wp2/red4.log` 66 đạt / 14 trượt, X7/X18/A10/B08 severity `high ≠ critical` → xanh `wp2/green4.log` 80 đạt); (2) **admin**: counter all-time `cnt:ai_chat_ok` làm tử số tỉ lệ + pill «lỗi: N» (chi tiết §3 WP4; đỏ `wp4/red4.log` T12 → xanh `wp4/green4.log` 19 đạt); (3) **main.js**: cờ `aborted` cho lỗi không tên AbortError (`main.js:4500-4507`, nhãn `[WP5 X]`; main-flow xanh `wp5/green3.log` 00:13, sau mốc đổi `main.js` 00:12).
- **VƯỢT TRẦN 3 vòng — điểm dừng rõ**: vòng sửa đã đến vòng 4 (trần ≤3 theo luật workflow); vòng 4 CHỈ gom đúng 3 medium X/Y nêu trên + test kèm theo, không mở phạm vi mới, KHÔNG có vòng 5. Neo-checker ĐÓNG BĂNG kể từ đây ở Phase 1.
- **Kính Z (người chưa xem vòng nào — xác nhận vòng hẹp cuối): NHÓM A KHÔNG ĐẠT, nhóm B và C ĐẠT.** Kết luận chốt neo-checker ở 6 finding medium — quyết định phiên chính ở §6. Bằng chứng (script `fz/`, chạy lại lưu log `docs/fz-*-rerun.log` ngày 31/12):
  - **X1–X18 (18 case chuẩn của vòng 4) chạy lại đúng kỳ vọng 18/18** (`fz-neo4-rerun.log`: X1–X7 CRIT → critical, X8–X15 CLEAN → none, X16/X17 → low, X18 → critical).
  - **3 response thật của sự cố 28/12** (`ev-1406/1432/1439.json`): `score=100, red=false, checked=2, conflicts=[]` — lượt 14:32 sạch, không bắt oan.
  - **ReDoS**: 7 unit 100 KB, tối đa **22,1 ms** / input (`fz-redos-rerun.log`: 22,1 / 7,5 / 6,6 / 5,3 / 3,0 / 4,2 / 4,9 ms) — tuyến tính giữ nguyên.
  - **Nhóm B (admin) ĐẠT** (`fz-admin-rerun.log`): tỉ lệ all-time `96%` đúng (4800/5000 + 1 lỗi), `null` khi counter chưa tồn tại, HTML có `t.ai_chat_ok` + pill lỗi (`warn` khi `aiErrors > 0`), không màu mới trong dashboard (bộ màu dashboard không đổi).
  - **Nhóm C (`main.js` cờ `aborted`) ĐẠT**: tĩnh + động đúng cho 3 nhánh có test (user / `chart_change` / `clear` — main-flow `gate3/main-flow-run1.log`); không đường nào log `aborted:true` cho lỗi mạng thật; 2 finding low còn lại ghi §6.
  - **Nhóm A (neo-checker) KHÔNG ĐẠT — 6 finding medium** (`fz-neo4-rerun.log` tally `ok=30 bad=9`, `fz-flipvar-rerun.log`, `fz-fam-rerun.log`): **A1 oan câu ĐÚNG** — `_flipRe` (`neo-checker.js:313`) bắt `dungContradict:critical` cho «Tài của con không phải Kim, mà là Thủy» (khẳng định ĐÚNG Dụng theo brief; case Z1–Z3 «flip không từ dụng»); **A2 sót biến thể flip** — «Dụng thần của con không phải **là** Kim, mà là Mộc» / «không **hành** Kim» / «không **nằm ở**» / «mà **lại là**» → CLEAN (F2/F3/F4/F6); **A3 sót** — meta sau ranh giới phẩy (+30) hoặc câu 400+ ký tự chỉ chạm `VS:low` (Z5/Z5b/Z17), «Kết luận của thầy: thân nhược rõ rồi» lọt khỏi guard quy chiếu (khối `:66-72`); **A4 oan trụ sai** — «Trụ ngày Mậu Ngọ … gặp năm Giáp Thìn» `canChiWrong:critical` dù lưu niệm chỉ nhắc tên (Z7/Z7b, `yearNumRe :90`); **A5 oan** — «lo thân mình yếu, không hề dám…» (đồng ý brief) `VS:critical` (Z11, vùng ctx `:194`); **A6 oan** — «Dụng của mẹ con nên chọn Hỏa» `dungContradict:critical` (`dungRe :309` khớp cả ngữ cảnh thân nhân — `fz-fam-rerun.log` brief có mục GIA ĐÌNH Mẹ).

## 5. Quyết định của chủ repo và các hằng số mới

- Chủ repo duyệt 4 quyết định GIAI ĐOẠN 2 (30/12, ghi WORK_RULES §1 dòng 64): (1) vòng tự sửa đúng 1 lần khi checker critical + khoá verdict phiên; (2) khối SỰ KIỆN LÁ SỐ do code vẽ ở lượt đầu phiên; (3) két JSON khai báo sự kiện — bật mặc định, client đối chiếu và đè bằng giá trị engine; (4) bộ đo chống phản biện chéo 36 lượt bằng key Z.ai của app.
- **TTFT = 95 000 ms** — cố tình đứng **sau** hạn 90 000 ms tới-headers của worker (worker tự cắt 90 s; client 75 s cũ cắt oan trong cửa sổ 76–90 s).
- **Timeout POST log-error = 6 000 ms riêng** (`ai.js:1687`) — bail của riêng POST log, không phải bail tổng (TTFT/idle stream không đổi).
- Cap body log-error 16 000 byte client-side (khớp cap 16 KB server).
- Trần bucket `elrl:` 30/phút/IP — giữ nguyên trần cũ, chỉ tách bucket.

## 6. Chưa đạt / chưa làm (điểm móc cho integrator)

1. **Wire 5 test node vào `test:hardening`** (`package.json:12`) — file lõi, dòng §1 64 cấm đụng → integrator nối `&& node scripts/test-ai-strength-3fa.mjs && node scripts/test-ai-neo-checker.mjs && node scripts/test-ai-log-error.mjs && node scripts/test-ai-admin-log.mjs && node scripts/test-ai-stream-guard.mjs` vào cuối `test:hardening`. `test-ai-main-flow.mjs` là Playwright trình duyệt thật — KHÔNG nối vào node chain, chạy riêng.
2. **Móc `worker/index.js:100-101` `stripTools`** — file lõi bị cấm; logic hiện `{ if (b.stripTools) { delete bodySend.tools; delete bodySend.tool_choice; } }` cần integrator rà khi gộp (đụng nhánh pool z.ai-paid).
3. **`scripts/test-timeout-retry.mjs` đang bị dòng §1 số 84 (ios-game-led, `hq-wt-ios-bcd`, 🔄 ĐANG 19/12) giữ** — không sửa được trong worktree này; khi gộp phải hoà 3 chiều.
4. **Hành vi model thật sau đổi prompt chưa đo** — bộ đo chống phản biện chéo 36 lượt (`scripts/eval-ai-adversarial.mjs`, key Z.ai của app) là Phase 2; mọi số trong tài liệu này là số test giả lập/mock + main-flow browser thật, không phải số model thật.
5. **Hai khung đánh giá đại vận chưa hoà giải nhãn** — `pattern-quality.js`/nhãn hai khung ghi trong dòng §1 64 nhưng chưa làm trong nhánh này.
6. **Giới hạn beacon = `queued`** — `sendBeacon` trả true khi chỉ mới xếp hàng, không đọc response; đường beacon của `_sendErrorLog` chỉ dùng khi fetch ném lỗi, và `sent:true` qua beacon vẫn có rủi ro «queued nhưng server từ chối» — đã giảm bằng cap 16 KB client-side, không triệt tiêu.
7. **Giới hạn neo-checker Phase 1 — 6 medium của kính Z (KHÔNG sửa trong nhánh này, Phase 2 Gói 3 giải quyết)**: A1 oan câu khẳng định ĐÚNG qua `_flipRe` (`neo-checker.js:313`, case Z1–Z3 «Tài của con không phải Kim, mà là Thủy»); A2 sót 4 biến thể flip có «là/hành/nằm ở/mà lại là» (`fz-flipvar-rerun.log` F2/F3/F4/F6); A3 sót meta sau ranh giới phẩy và câu ≥400 ký tự chỉ chạm low (Z5/Z5b/Z17), «Kết luận của thầy:…» lọt guard quy chiếu; A4 oan lưu niệm tên trụ không số (`yearNumRe :90`, Z7/Z7b); A5 oan mệnh đề đồng ý brief «không hề dám» (Z11); A6 oan câu Dụng cho thân nhân trong brief GIA ĐÌNH (`dungRe :309`, fz-fam). Cộng 2 **low**: huy hiệu `bdg-ai` dùng `t.ai_chat` thô trong khi thẻ KPI dùng `t.ai_chat_ok` (`worker/admin-ui.js:626`); bấm ⏹ Dừng rồi nộp lá mới trong drain → win-logic `chart_change` đè `'user'` → log `userStopped:false` (`main.js:5164`).
8. **neo-checker ĐÓNG BĂNG ở Phase 1** kể từ hết vòng 4, kính Z xác nhận KHÔNG ĐẠT nhóm A mà KHÔNG chạy vòng 5 — quyết định phiên chính: regex trên văn tự do là whack-a-mole (4 vòng, mỗi vòng lộ lớp oan/sót mới). **Hệ quả thiết kế cho Phase 2**: tín hiệu kích hoạt vòng tự sửa sẽ là phép đối chiếu DỰNG ĐƯỢC (két JSON khai báo sự kiện — Gói 4) chứ KHÔNG phải conflict regex; checker regex hạ xuống vai trò **telemetry + nhãn** (không còn là cổng chặn). Thứ tự Phase 2 đổi thành **Gói 1 → 2 → 4 (két JSON) → 3 (vòng tự sửa + khóa verdict phiên) → 5 (bộ đo)**.
9. **Một điểm `main.js` không có test trình duyệt riêng**: cờ `aborted:true` khi lỗi KHÔNG tên AbortError (nhận `/aborted/i` trong message hoặc `stoppedBy !== null` — `main.js:4500-4507`) — biến thể lỗi shape khác chưa tái hiện ổn định trên trình duyệt; main-flow chỉ phủ đường AbortError chuẩn (`wp5/green3.log`).
10. **KPI «Tỉ lệ hoàn tất» hiện «—»** tới khi có lượt chat ok ĐẦU TIÊN sau deploy: `cnt:ai_chat_ok` chưa tồn tại trên KV prod → `aiSuccessRate = null` → UI «—», KHÔNG 0% (`admin-ui.js:608`; test T11b — `wp4/green4.log`). Đây là hành vi chủ đích, không phải lỗi.
11. **A3–A7 lệch ký tự xuống dòng** (LF/CRLF do generator ghi lại): `git diff --stat` trắng, chỉ git status đánh modified — integrator chuẩn hoá EOL lúc commit, không đổi nội dung.
12. *(mục cũ «selftest còn 1 timeout đo vite build» ĐÃ XỬ — hạn build 60 → 180 s, selftest 5058 ✓ / 0 ❌, xem §4.2).*

## 7. Cách chạy lại toàn bộ kiểm chứng (lệnh, cwd = worktree `hq-wt-ai-sai`)

```bash
npm run build                                   # cổng build
node scripts/test-ai-strength-3fa.mjs           # WP1 — 53 test
node scripts/test-ai-neo-checker.mjs            # WP2 — 80 test (sau vòng 4)
node scripts/test-ai-log-error.mjs              # WP3 — 15 test
node scripts/test-ai-admin-log.mjs              # WP4 — 19 test (sau vòng 4)
node scripts/test-ai-stream-guard.mjs           # WP6 — 18 test
node scripts/test-ai-main-flow.mjs              # WP5 — Playwright (cần Chromium, 7 case)
node scripts/test-ai-chat-ux.mjs                # hồi quy UI/UX AI
npm run docs:check                              # 14/14 sau khi gen phụ lục
node scripts/docs-game-gen.mjs                  # chạy TRƯỚC docs:check khi có test mới
node C:/Users/User/.zcode/tmp-aierr/docs/meas-corpus-3fa.mjs   # tái hiện số §2 lớp 1
```

## 8. Phase 2

Chống phản biện (đo model thật, vòng tự sửa 1 lần, két JSON khai báo sự kiện): xem `docs/designs/AI-TRANG-CHINH-CHONG-PHAN-BIEN-2026-12-30.md` (sẽ viết ở Phase 2 — file chưa tồn tại ở nhánh này).

> Cập nhật 31/12: tài liệu Phase 2 ĐÃ viết — `docs/designs/AI-TRANG-CHINH-CHONG-PHAN-BIEN-2026-12-30.md` (thiết kế Gói 1–5, bảng cổng g3/g4, eval LIVE thật, quyết định chốt, chưa đạt, điểm móc integrator).
