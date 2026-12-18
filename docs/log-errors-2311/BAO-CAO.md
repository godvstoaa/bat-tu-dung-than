# BÁO CÁO TỔNG HỢP — Săn lỗi log production + gia cố + cổng kiểm định (23-11)

Phạm vi: phiên làm việc 23-11 trong repo «app bói toán» — pha săn lỗi (tail live + phân tích tĩnh),
đợt vá + gia cố, và cổng kiểm định (quality gate). Mọi mục dưới đây dẫn nguồn file:line trong repo
hoặc lệnh + output đã chạy thật trong phiên. **Không deploy, không commit trong cả phiên.**

---

## 1. Lỗi bắt được

### 1a. Tail live production (bằng chứng runtime)

File: `evidence-tail-trang.md` (+ dữ liệu thô `tail-all.jsonl` 335.009 byte, `probe-summary.txt`).

- `wrangler tail battu --format json` chạy nền ≈9 phút (17:22:49 → 17:31:50 UTC 22-11), song song
  với 53 probe quét mọi route thật (bản đồ route tại `evidence-tail-trang.md` §Bản đồ).
- **Kết quả: 0 exception.** 80/80 event `"exceptions": []`, 0 dòng `console.*` (`"level"` xuất hiện
  0 lần), outcome: 76 ok / 2 canceled / 2 responseStreamDisconnected — cả 4 non-ok đều là artefact
  của chính probe (curl `--max-time 6` cắt handshake WS room=0, khớp mốc thời gian trong log).
- Ghi chú phương pháp: `wrangler tail --status error` bản 4.118.0 không lọc (2 file nhận giống hệt
  nhau byte-for-byte) — đã tự lọc khi parse, không ảnh hưởng kết luận.
- Caveat (nói rõ, không bịa): cửa sổ 9 phút, traffic production rất nhẹ (1 phiên poll inbox) →
  «0 exception» chỉ có giá trị trong cửa sổ này. Vì vậy việc tìm lỗi chuyển sang **phân tích tĩnh**.

### 1b. Lỗi tĩnh (static analysis) — 8 finding, file `static-*.md`

| # | Finding (file) | Bản chất lỗi | Mức rủi ro khi nổ |
|---|---|---|---|
| 1 | `static-index-frontdoor-kv-uncatch.md` | KV đọc/ghi trước mọi route trong `fetch` chính không bọc (block-list, rate-limit, SPA fallback) | KV lỗi thoảng → **cả site 500 đồng loạt** |
| 2 | `static-admin-public-kv-uncatch.md` | `/api/feedback`, `/api/log-error`, `/api/inbox` (poll 8s), `/api/ai-config`, `/admin/api/econ` có await KV/DO ngoài try | 500 lặp theo poll; dashboard chết khi DO Economy ném |
| 3 | `static-auth-session-rpc-uncatch.md` | `sessionOf` RPC sang Accounts DO (một DO toàn cục) không try/catch, nằm trên mọi `/api/auth/*` + `/api/save` | Deploy reset DO → 500 hàng loạt xác thực + auto-save |
| 4 | `static-auth-upstream-no-timeout.md` | `sendEmail` (Resend) + Google token exchange không timeout/AbortController | Upstream treo → user bấm gửi lại → đốt limit OTP 3/15 phút |
| 5 | `static-npc-chat-unguarded-kv-do.md` | ≥5 điểm await KV/`econ.memGet`/`memPut` không bọc trong `handleNpcChat` | KV/DO lỗi thoảng → 500 chat AI |
| 6 | `static-quan-room-wsmsg-uncatch.md` | `webSocketMessage` không try/catch bao ngoài; await storage của TownShard (razed/inc/report/raze) không bọc | Gói tin người chơi rơi câm; thắp nhang mất quyền mà không có hương |
| 7 | `static-logevent-hotkey-throttle.md` | `logEvent` ghi các key KV nóng (`dayagg:*`, `cnt:all` ~1 write/s/key) không best-effort | KV 429 → `/api/event` 400/500; analytics mất mẫu. Code còn ghi nhận cùng họ lỗi **đã nổ thật** (admin.js comment «đã xảy ra thực tế» — vượt 25MB KV) |
| 8 | `static-accounts-export-parse-500.md` | `exportData` `JSON.parse(save.body)` không bọc; body ghép từ nhiều mảnh KV, mảnh thiếu → parse throw | `/api/auth/export` 500 lặp vĩnh viễn cho đúng user đó |

### 1c. Lỗi cổng kiểm định (2 vòng, được giao trực tiếp)

- **Vòng 1 — 4 fail cùng một nguyên nhân**: `quan mmo` («không mở được ws://127.0.0.1:8788»),
  `econ accounts` (ECONNREFUSED 127.0.0.1:8788), `transfer server` (SKIP exit 3 «không thấy máy chủ
  dev»), `quan auth` (10/10 fetch failed). Cổng chạy `node scripts/test-*.mjs` trực tiếp **mà không
  dựng máy chủ dev** (`npm run dev:mmo` → wrangler dev + workerd, cổng 8788) mà cả 4 test tích hợp
  đều phụ thuộc. 3 cổng còn lại (vite build, selftest engine, quan protocol) đạt ngay từ vòng 1.
- **Vòng 2 — 2 fail**: `econ accounts` + `quan auth` văng `EPERM, Permission denied` khi
  `fs.rmSync` xoá `%TEMP%/huyenquan-mmo-dev/.wrangler` (bản vá vòng 1 gọi `rmSync` không retry).
  Chứng cứ tính thoáng qua: trong **cùng vòng**, `transfer server` xoá thành công ngay giữa hai lần
  fail — khoá file Windows thoáng qua sau khi workerd vừa bị kết thúc / AV-indexer rà file sqlite
  mới ghi, không phải rò rỉ tiến trình.

---

## 2. Nguyên nhân gốc

1. **Cổng không dựng máy chủ dev** (vòng 1): hợp đồng cũ của test-game-transfer-server ghi «script
   không tự khởi động máy chủ — qa gate phải chạy dev:mmo rồi chạy lại», nhưng cổng (workflow đang
   chạy, không sửa được từ phiên vá) không làm bước đó. Fix phải nằm ở cấp repo: script tự dựng
   máy chủ thật khi cổng vắng.
2. **`fs.rmSync` không kiên nhẫn trên Windows** (vòng 2): `force: true` chỉ nuốt ENOENT; EPERM/
   EBUSY do khoá file thoáng qua (teardown test trước, AV/indexer) phải xử lý bằng retry + chờ
   cổng nhả trước khi xoá.
3. **8 finding tĩnh chung một họ**: các điểm await KV (ADMIN_KV — eventual-consistent, có SLO
   <100%) và RPC Durable Object (reset mỗi deploy, «overloaded») nằm ngoài try/catch, nhiều cái
   trên đường nóng (mọi request, poll 8s) → một lỗi thoảng của hạ tầng trở thành 500 cho user.

---

## 3. Đã vá (file nào)

### 3a. Gia cố worker theo finding tĩnh (đợt vá song song của workflow, đối chiếu trong working tree)

| Finding | Bản vá | Kiểm chứng |
|---|---|---|
| 1 · index-frontdoor | `worker/index.js`: `[kv-safe]` fail-open cho block-list + các rate-limit (`kvGetSafe`/`kvPutSafe`, import tại diff index.js:9); `[harden-fetch-top-catch]` — catch lưới an toàn cuối cùng của `fetch` → trang 503 «Bảo trì» + `Retry-After` | `scripts/test-worker-frontdoor-kv.mjs` |
| 2 · admin-public | `worker/admin.js`: KV get/put các route public qua kv-safe; `/admin/api/econ` bọc DO RPC → `502 {ok:false}` | `scripts/test-admin-kv-uncatch.mjs` — chạy thật, 14/14 bước ✓ |
| 3 · auth-session-rpc | `worker/auth.js:44-58`: `sessionOf` thử lại đúng 1 lần (~300ms), vẫn lỗi → ném lỗi cờ `authUnavailable` → index catch cuối → 503 + Retry-After | `scripts/test-auth-rpc-retry.mjs` |
| 4 · auth-upstream-no-timeout | `worker/auth.js:72-80` (Resend) và `:137-140` (Google token) dùng `fetchWithTimeout` 10s (helper `worker/llm.js`) | `scripts/test-auth-timeout.mjs`, `scripts/test-timeout-retry.mjs` |
| 5 · npc-chat-unguarded | `worker/npc-chat.js`: `kvGetSafe`/`safeJSON` cho hạn mức + cache; RPC DO bọc qua wrapper `econMemGet`/`econMemPut` (fail-open, kèm `logErr`) | `scripts/test-npc-chat-kv-guard.mjs` |
| 6 · quan-room-wsmsg | `worker/quan-room.js`: tách `webSocketMessage` → wrapper try/catch (log `logErr` scope `town-<phòng>` + loại gói, trả gói `err` cho client) quanh `handleMessage`; case 'inc' đảo thứ tự — commit `storage.put('inc')` TRƯỚC khi serialize `incAt` (hết mất quyền thắp nhang oan) | `scripts/test-quan-room-harden.mjs` |
| 7 · logevent-hotkey | `worker/admin.js`: `[FIX throttle]` best-effort cho `logEvent` (:181-207), `logFeedback` (:136-147), `logFreeUsage` (:158-174); `[AUDIT FIX]` :41 cắt chuỗi trước khi ghi — chống vượt 25MB KV value limit (họ lỗi đã nổ thật) | `scripts/test-logevent-throttle.mjs` — chạy thật, 10/10 ✓ |
| 8 · accounts-export-parse | **CHƯA VÁ root cause** — xem §6 Hạng mục chờ duyệt | — |

Module mới đi kèm: `worker/kv-safe.js` (KV lỗi ⇒ hành xử như key-missing), `worker/log.js`
(`logErr`/`logInfo` — 1 dòng JSON có scope, không kèm dữ liệu nhạy cảm). Marker `[harden-worker-structured-log]`
xuất hiện 20 chỗ trong diff `worker/` (đo bằng `git diff worker/ | grep -c`).

### 3b. Cổng kiểm định (phiên thợ-vá-gate)

- **Mới: `scripts/dev-mmo-harness.mjs`** — `ensureDevServer`/`ensureMockLlm`/`stopServers`:
  - Cổng đã có máy chủ (probe `/api/auth/config` trả JSON) → tái dùng; cổng trống → xoá state
    scratch dev, nạp KV cục bộ `ai:config` trỏ mock-LLM (đúng đường đi tài liệu hoá trong header
    `test-econ-accounts.mjs`; model phải khớp `GAME_AI_MODEL` — `worker/llm.js › llmBackends`),
    rồi spawn **máy chủ dev thật** `scripts/dev-mmo.mjs` (wrangler dev + workerd — không mock máy
    chủ), chờ sẵn sàng ≤120s.
  - Vòng-2 fix: `wipeDevState` — chờ cổng nhả (≤15s) → `rmSync` với `maxRetries:15, retryDelay:400`
    → lặp ≤3 đợt; bất khả thì cảnh báo + chạy tiếp với state cũ (không bỏ assert, không skip).
  - `stopServers`: `taskkill /F /T` cả cây (giết mỗi workerd không đủ — supervisor wrangler mọc
    lại workerd, gặp thật trong phiên) + chờ cổng nhả thật + nhịp 500ms nhả handle file.
  - Chỉ-loopback, giữ đúng hợp đồng bảo mật của test-game-transfer-server; lưới an toàn
    `process.on('exit')` cho đường văng lỗi giữa chừng.
- **Gắn harness vào 4 script test, giữ nguyên 100% assert**: `scripts/test-quan-mmo.mjs`,
  `scripts/test-quan-auth.mjs`, `scripts/test-econ-accounts.mjs`,
  `scripts/test-game-transfer-server.mjs` (watchdog 180s của transfer bật SAU khi boot — thời gian
  dựng máy chủ không tính; cập nhật chú thích hợp đồng cho khớp sự thật).
- Fix phụ khi chạy thử: probe harness trước đây đòi header `content-type: json`, trong khi
  mock-llm trả `/log` không header (scripts/mock-llm.mjs:6) → probe đọc JSON bất kể header.

### 3c. Kiểm chứng money-code

Không file nào trong nhóm code tiền (`worker/economy.js`, `worker/accounts.js`, transfer, ledger,
payout, số dư) bị đụng trong phiên vá cổng — `git status` sau phiên chỉ cho thấy đúng 5 file đụng
(harness mới + 4 script test); các file tiền có trạng thái thay đổi **trước** phiên (từ đợt vá
khác), không phải của phiên này. Các assert dòng tiền chạy thẳng trên máy chủ thật và đạt nguyên
trạng (trần nạp, chống gửi trùng, giải ngân két 24h −20% thuế = 80 đồng, lost-ack dup đúng 1 lần).

---

## 4. Hardening

- **11 test gia cố mới** đặt trong `npm run test:hardening`: `test-kv-safe`, `test-npc-chat-kv-guard`,
  `test-quan-room-harden`, `test-auth-rpc-retry`, `test-worker-fetch-catch`, `test-timeout-retry`,
  `test-auth-timeout`, `test-worker-log`, `test-worker-frontdoor-kv`, `test-admin-kv-uncatch`,
  `test-logevent-throttle` — mỗi finding tĩnh có test chặn tái phát chạy được bằng node.
- Chạy thật trong phiên: `npm run test:hardening` → **exit 0** («✓ Đã qua 14/14 bước —
  admin-public-kv-uncatch…», «10 test pass» ở file cuối; thấy rõ các case: KV nổ → JSON có kiểm
  soát không exception, throttle → 200 mất mẫu chứ không 400/500, happy-path contract giữ nguyên,
  429/413 ngưỡng giữ nguyên).
- Structured log: mọi catch mới log 1 dòng JSON có scope + metadata an toàn (không kèm apiKey/body)
  thay vì nuốt câm — giúp lần sau tail thấy ngay lỗi ở đâu.
- Phá «đứng hình» tương tranh: case 'inc' commit kho trước khi đặt cờ (quan-room), session retry 1
  lần có cờ `authUnavailable` thay vì 500 hàng loạt.

---

## 5. Kết quả cổng kiểm định — PASS

Vòng 1 (output cổng cung cấp): `vite build`, `selftest engine`, `quan protocol` — PASS ngay từ đầu.

4 cổng máy chủ — kiểm chứng bằng lệnh chạy thật trong phiên này, đúng lệnh cổng:

| Cổng | Lệnh | Kết quả |
|---|---|---|
| quan auth | `node scripts/test-quan-auth.mjs` | 10/10 đạt, exit 0 |
| econ accounts | `node scripts/test-econ-accounts.mjs` | 27/27 ✓, exit 0 |
| transfer server | `node scripts/test-game-transfer-server.mjs` | 8/8 đạt (exit 0) |
| quan mmo | `node scripts/test-quan-mmo.mjs` | 22/22 đạt, exit 0 (chạy 3 lần: 1 flake lạnh bước 5, 2 lần sau sạch) |

Mô phỏng đúng trình tự + khoảng hở của cổng (nguyên nhân EPERM vòng 2): 4 cổng chạy liền nhau
trong một lượt, lặp **2 lượt liên tiếp** — `quan-mmo EXIT=0 · econ-accounts EXIT=0 ·
transfer-server EXIT=0 · quan-auth EXIT=0` ở cả hai lượt. `npm run test:hardening` → exit 0.

Vệ sinh sau chạy: không listener còn sống trên 8788/8899 (`Get-NetTCPConnection` chỉ còn
TIME_WAIT), không tiến trình workerd/wrangler/dev-mmo sót. Cổng vòng 3 sẽ tự chạy lại toàn bộ 7
cổng sau khi trả kết quả này — bằng chứng PASS chính thức nằm ở output cổng, không phải ở file này.

---

## 6. Hạng mục chờ duyệt (không tự vá)

1. **`accounts-export-parse-500` — chưa vá root cause** (`static-accounts-export-parse-500.md`):
   `worker/accounts.js:179-183` vẫn `JSON.parse(save.body || 'null')` trần, route
   `worker/auth.js:180` không bọc. Mitigation hiện có: catch lưới an toàn cuối của
   `worker/index.js` biến exception thô thành 503 «Bảo trì» có Retry-After (không còn 500 JSON
   vỡ), nhưng user bị mảnh KV thiếu vẫn không xuất được dữ liệu cho tới khi KV tự lành.
   Đề xuất (cần duyệt rồi mới làm): trong `exportData` bọc parse qua `safeJSON` → state `null`
   khi body hỏng, trả `save: { rev, updated, state: null, corrupt: true }` — contract公开 giữ
   nguyên, client đã xử lý `state` null.
2. **Google OAuth tắt trên production** (probe `google/start` → 503 `google_off`, khớp nhánh
   auth.js khi thiếu `GOOGLE_CLIENT_ID/SECRET`) — cấu hình, không phải lỗi; chờ quyết định bật.
3. **Giới hạn bằng chứng tail**: cửa sổ 9 phút / traffic nhẹ → «0 exception» không khái quát;
   nên tail lại vào giờ cao điểm nếu cần bằng chứng mạnh hơn.
4. **Flake lạnh `test-quan-mmo` bước 5** (1/3 lần chạy, chờ gói 3s không kịp khi máy chủ vừa dựng):
   không sửa timing của test (giữ hợp đồng của chủ repo); cổng có 3 vòng tự dung nạp. Nếu muốn
   triệt để cần chủ repo duyệt tăng `ms` cho `wait()` ở bước đó.
