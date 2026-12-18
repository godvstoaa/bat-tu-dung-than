# evidence-tail-trang — Tail live production `battu` bắt 0 exception (23-11)

## Kết luận

Tail chạy nền song song với 53 probe quét đủ mọi route thật của worker `battu`
(battu.god8.shop) trong cửa sổ **17:22:49 → 17:31:50 UTC 22-11 (≈9 phút, > 120s yêu cầu)**.
**Không bắt được exception nào**: cả 80 event đều `"exceptions": []`, file không chứa
bất kỳ dòng log nào (`"level"` xuất hiện 0 lần → không có console.error/console.log nào),
không có outcome `exception`/`exceeded_cpu`. Traffic thật trong cửa sổ (1 phiên người chơi
poll `/api/inbox` mỗi ~60s + 1 lượt vào `/` lúc 17:31:40) đều `outcome=ok`.

## Vận hành đã chạy (lệnh thật)

- `node ./node_modules/wrangler/bin/wrangler.js tail battu --format json --status error > docs/log-errors-2311/tail-errors.jsonl` (kết nối 17:22:31, bị kill 17:31:5x)
- `node ./node_modules/wrangler/bin/wrangler.js tail battu --format json > docs/log-errors-2311/tail-all.jsonl` (song song)
- 2 file nhận **giống hệt nhau byte-for-byte** → `--status error` KHÔNG lọc được (file error vẫn chứa event ok). Đã parse tự lọc.
- wrangler 4.118.0, OAuth `maz.elements0@gmail.com`, đủ scope `workers_tail` (`npx wrangler whoami`).
- Script probe: `C:\Users\User\AppData\Local\Temp\probe-battu-2311.sh`, log 53 probe: `docs/log-errors-2311/probe-summary.txt`.

## Bản đồ route đã probe (nguồn: code)

- `/ws/quan` — index.js:128-135 → DO TownShard (quan-room.js:33-49)
- `/api/auth/*` + `/api/save` — index.js:163 → auth.js (config:73, me:75, otp/send:81, otp/verify:91, google/start:103, google/callback:112, logout:135, ws-token:141, claim-guest:142, delete:152, export:158, save:160)
- `/api/npc/chat` — index.js:165 → npc-chat.js:18
- `/api/*` còn lại — index.js:169 → admin.js (event:319, feedback:331, log-error:341, inbox:358, ai-config:371, không khớp → 405:379)
- Proxy LLM `/zai /groq /nvidia /openai /deepseek /bigmodel` — index.js:16-23,175-206 (CHỈ probe GET, không POST → không đốt quota, không gọi upstream)
- Admin panel ẩn `/<ADMIN_PATH>` — index.js:159; `/admin` trả 404 khi ADMIN_PATH đã đặt
- Static + SPA fallback — index.js:209-231 (`run_worker_first:false` → asset khớp bypass worker)

## Kết quả probe (probe-summary.txt, rút gọn)

- Static 200: `/ /game.html /index.html /robots.txt /favicon.ico /privacy.html /manifest.webmanifest /sw.js`; SPA fallback 200: `/nonexistent-probe-2311 /assets/missing-2311.js /assets/`
- Auth công khai 200: `/api/auth/config /api/auth/me /api/ai-config /api/inbox /api/inbox?sid=…`; 401 đúng thiết kế: `/api/save /api/auth/export /api/auth/ws-token /api/auth/claim-guest /api/auth/delete`
- `/api/auth/google/start` → **503** `google_off` — đúng nhánh auth.js:104 (GOOGLE_CLIENT_ID/SECRET chưa đặt trên production) — cấu hình, không phải exception
- POST rỗng 400/200 đúng validate: otp/send 400, otp/verify 400, logout 200 (không cookie vẫn ok:true — auth.js:135-138)
- `/api/npc/chat` POST JSON-invalid → 400 (npc-chat.js:22, không gọi LLM, không trừ hạn mức); GET → 405
- `/api/log-error` POST JSON-invalid → **500 có kiểm soát** (catch admin.js:355) — worker vẫn `outcome=ok`, KHÔNG phải exception
- Proxy GET: /zai 405 (freeRoute 405 — index.js:62), /groq 200, /nvidia 404, /openai 421, /deepseek 401, /bigmodel 200 (phản hồi của upstream, không key, không tốn tiền)
- `/admin` ×2 → 404 (ADMIN_PATH đã đặt — index.js:159-161)
- `/ws/quan` không Upgrade ×2 → 426; handshake đủ header Origin hợp lệ → **101**; Origin lạ → 403 (index.js:131)

## Chỉ 2 event non-ok — là artefact của chính probe, không phải lỗi production

| timestamp (UTC) | outcome | entrypoint | url | nguồn |
|---|---|---|---|---|
| 17:25:57.275 | responseStreamDisconnected | (worker) | /ws/quan?room=0 | curl handshake WS bị `--max-time 6` cắt |
| 17:25:58.008 | canceled | TownShard | /ws/quan?room=0 | như trên, phía DO |

Raw log (≤30 dòng, trích event `canceled`):

```json
    "outcome": "canceled",
    "durableObjectId": "64267dcbd86f2c9d3bbe92b8dbdb332c3a8e093c8c7991295c0b683ac2ac2b17",
    "scriptVersion": { "id": "de401488-34a4-435c-b148-0e955dfa579b" },
    "entrypoint": "TownShard",
    "scriptName": "battu",
    "diagnosticsChannelEvents": [],
    "exceptions": [],
    "logs": [],
    "eventTimestamp": 1795368358008,
    "event": { "request": { "url": "https://battu.god8.shop/ws/quan?room=0", "method": "GET", ...
```

Chứng minh đó là probe: probe-summary ghi `WS /ws/quan?room=0 handshake -> 101` trong cùng khung
giờ; 4s sau DO nhận `getWebSocketEvent close code=1006 wasClean:false` (17:26:02.607) = client
bị cắt đột ngột đúng lúc curl hết max-time. Chỉ probe của tôi dùng room=0 với UA curl.

## Thống kê tail (tail-all.jsonl, 335009 byte, đóng băng sau khi kill process)

- 80 mảnh JSON (76 unique + 1 khối bị tail service nhân đôi khoảng 17:25:09→17:26:08 + 1 mảnh cụt đã được trích regex, outcome ok)
- Outcome: 76 ok, 2 canceled, 2 responseStreamDisconnected (cả 2 non-ok là bản sao của cùng 2 event probe-artifact)
- Loại: 76 request, 2 getWebSocketEvent, 1 rpcMethod (takeOAuthState — do probe google/callback), 1 lenient
- `grep '"exceptions": ['` → 80/80 đều `[]`; `grep '"level"'` → 0 kết quả (không có log nào)
- Cửa sổ bắt: 17:22:49.997 → 17:31:50.017 UTC; deploy đang chạy: `de401488` (khớp commit gần nhất)

## Caveat (nói rõ, không bịa)

- Tail thực tế chạy ~9 phút (vượt yêu cầu 120s) nhưng traffic production rất nhẹ trong cửa sổ (1 phiên chơi poll inbox + 1 lượt vào trang). Kết luận "0 exception" chỉ có giá trị trong cửa sổ này.
- `wrangler tail --status error` bản 4.118.0 không lọc (2 file identical) — đã tự lọc khi parse; không ảnh hưởng kết luận vì parse toàn bộ.
- Tail process sinh con node không chết khi `kill $!` (chỉ chết shell shim) — đã kill bằng PowerShell theo CommandLine, xác nhận file đóng băng 335009B qua 2 lần đo cách nhau 7s trước khi parse.
- File tail có 1 khối event bị service nhân đôi + 1 mảnh JSON cụt ở ranh giới chunk (đã parse lenient, outcome ok) — artefact của stream tail, không phải lỗi worker.
- Không deploy, không commit, không sửa file ngoài `docs/log-errors-2311/`.

## Kết quả

**CapturedError[] rỗng** + 1 mục `tail-trang` (count=0) theo quy ước của ask.
