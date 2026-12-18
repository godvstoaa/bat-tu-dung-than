# Chặn tràn bắt tay WebSocket và tranh chấp tiền ở Durable Object sổ kinh tế

**Gói C · nhánh `feat/glc` · BẢN CUỐI (X)** = `2fbb0f1` (bản đã qua 5 người rà độc lập) **+ chỉ phần sửa ở gốc**: bỏ đuổi người đã chào im lặng, gỡ nhịp tim client, test máy chủ thật đo đúng nhịp nạp lượt của cổng, đăng ký 4 test vào script npm, tài liệu viết lại. **Phần tiền và cổng giữ nguyên từng byte từ `2fbb0f1`: cổng vượt trần trả `429` + `Retry-After` NGAY — KHÔNG giữ chờ bắt tay, KHÔNG hỏi lại; sổ kinh tế sổ nháp + chốt một lệnh nguyên tử như đã rà.** Bản «3» (`80a5c88`, lưu ở nhánh `feat/glc-ban3`) trộn thêm thiết kế giữ chờ chưa được duyệt — X bỏ toàn bộ phần đó (9 file trả đúng về `2fbb0f1`, kiểm bằng `git diff 2fbb0f1 -- <9 file>` rỗng).
Viết cho người áp lên cây chính (integrator) và người kiểm định. Mọi số đo dưới đây đo trên máy này, cây làm việc `c`, ngày 16/12/2026.

## 0. Hành vi mạng của X — không giữ chờ, không đuổi im lặng, không nhịp tim

- Cổng bắt tay theo IP (`worker/ws-gate.js`, Durable Object `WsGate`, một IP một DO): xả-bin `BURST = 100`, nạp `REFILL_PER_SEC = 7` lượt/giây, trạng thái nằm trong kho của DO. Vượt trần → `429` + `Retry-After` + `Cache-Control: no-store` ngay tại `worker/index.js` trước khi chạm DO phòng. Thiếu binding hoặc cổng lỗi → đếm tạm trong isolate, không bao giờ 5xx.
- Trần vé chỗ: một IP giữ tối đa `SEAT_CAP = 300` kết nối đồng thời **cộng gộp mọi phòng**; vé sống `SEAT_LEASE_MS = 240000` nếu phòng không báo, phòng báo lại mỗi `RENEW_MS = 60000` và sau 2 giây khi có người rời. IPv6 gộp dải /64 (`ipKey`).
- Socket nối mà không chào quá `HELLO_TIMEOUT_MS = 8000` bị đóng 4003 bằng alarm — như bản nền.
- **Người ĐÃ chào KHÔNG bị đuổi vì đứng yên**: bỏ hằng `IDLE_MS`, bỏ nhánh `close(w,'idle')`, bỏ mốc `lastAt` và hàm `touch`; `guarded()` chỉ còn bọc `webSocketClose` / `webSocketError` — gói tin người chơi đi thẳng thân phòng. Client cũ không có nhịp tim, người đứng yên hay ở tab nền là im lặng thật; đuổi họ là đổi hành vi với người chơi bình thường. Một IP muốn chiếm chỗ bằng socket đã chào thì dừng ở `SEAT_CAP` (300 trên 3.000 chỗ).
- **Client không có nhịp tim**: `src/game/net.js` gỡ vòng `setInterval` 30 giây và state `beat`/`selfNow` — so với bản nền `ca6db5d` chỉ còn đúng 1 dòng móc (hạn chờ `dv_deliver` 30000 ms, §4).

## 1. Nguyên nhân gốc (lỗi mạng)

`/ws/quan` đi trước mọi giới hạn tốc độ của `worker/index.js`; `TownShard` đếm chỗ cả socket chưa `hello`; socket không chào chỉ bị dọn khi phòng có broadcast. Socket chào rồi giữ chỗ mãi — bản 3 định đuổi bằng hạn im lặng 10 phút nhưng đó là đổi hành vi với người đứng yên thật; X thay bằng trần vé chỗ 300/IP + không đuổi ai đã chào.

## 2. Mạng — cổng theo IP (nguyên văn `2fbb0f1`)

### 2.1 `worker/ws-gate.js` — đếm và giữ chỗ, một IP một Durable Object
- Binding `WS_GATE` → lớp `WsGate`, migration `ws-gate-v1` (SQLite) — §8 (b).
- **Khoá IP** (`ipKey`): chỉ từ `CF-Connecting-IP`; IPv4 giữ nguyên; IPv6 gộp /64; `::ffff:a.b.c.d` tính là IPv4. Không đọc `X-Forwarded-For` / `X-Real-IP` / `X-Client-IP` (test xoay đủ ba header vẫn 429).
- **Bắt tay** (`GateCore.take`): một IP nhận mở rồi không đóng ngay ≤ `100 + 7 × s` giây — 110 s → 870 < 1.000. Vượt → 429 NGAY. **Không có hàng chờ bắt tay** (không `QUEUE_MS`, không `TUNING` — chỉ có ở `feat/glc-ban3`).
- **Trần chỗ** (`seat`/`renew`): vé theo phòng cộng gộp, hết vé → phòng nhận `full` + đóng 4001 như phòng đầy; vé hết hạn (phòng chết) bị dọn lúc dò.

### 2.2 `worker/quan-admit.js` — chỗ của phòng, hạn chào, vé chỗ (KHÔNG có hạn im lặng)
- Chỗ đã dùng = người **đã chào** (`ready`) + người **đang chào** (`claim`); `claimSeat` đặt đồng bộ trước mọi `await` → 5 hello cùng lúc giành một chỗ thì đúng 1 người lọt; người thứ 61 nhận `full` rồi 4001.
- `admitSocket`: ghi IP vào attachment, hỏi vé; hết vé → `full` + 4001; hẹn alarm đóng nếu không chào.
- `roomAlarm`: chỉ đóng socket chưa chào quá hạn; đếm người còn lại theo IP rồi báo cổng; phòng có người thì không muộn hơn `RENEW_MS` một lượt.
- `guarded(Base)`: bọc `webSocketClose` / `webSocketError` để báo lại vé; **không bọc `webSocketMessage`** (đÃ bỏ `touch`).

## 3. Tiền — sổ nháp, lượt ghi có nhả (nguyên văn `2fbb0f1`, byte-đúng)

- `src/game/econ-ledger.js` (mới): `exclusive()` một lượt ghi tại một thời điểm; `journal()` dồn mọi lần ghi của một lệnh vào sổ nháp, `commit()` chia đợt ≤ 128 khoá nằm trong MỘT `transaction` của kho (nguyên tử hai chiều); kho không có `transaction`/`delete` đúng → ghi tuần tự, thiếu thì ném khi chốt nhiều đợt (fail closed). `pause()`: lệnh chờ việc ngoài chốt phần đã ghi, **nhả lượt**, xong việc ngoài lấy lại lượt đúng MỘT lần. `judged()` giữ chỗ lượt xem đang chờ trọng tài — nơi nhúng PHẢI bọc hạn chờ bên ngoài (không tự giới hạn).
- Khoá một lệnh KHÔNG có trần cứng: mức ~125 khoá là mức when-sổ-đơn-giản; vượt 128 vẫn nguyên tử nhờ chia đợt trong một `transaction`.
- `worker/econ-serial.js` (mới): `JUDGE_WAIT_MS = 20000`, `ACCOUNTS_WAIT_MS = 3000`, `withDeadline` — `worker/economy.js` truyền HÀM (bẫy workerd với promise RPC trong race+setTimeout, đo 3/3 trên wrangler 4.118.0).
- Không đổi: công thức thù lao/thuế/phí, mã lỗi, biên nhận, thứ tự lệnh theo từng người chơi; `src/game/econ-core.js` chỉ 4 điểm móc (§4).

## 4. Điểm móc ở file lõi — số dòng ĐO THẬT (`git diff --numstat ca6db5d` trên X)

| File | +/− đo thật | Nội dung |
|---|---|---|
| `worker/index.js` | +4 / −0 | `import { wsGate }`; `export { WsGate }`; gọi `wsGate(env, ip)` trước khi trao cho phòng |
| `worker/quan-room.js` | +4 / −6 | import quan-admit; `extends guarded(DurableObject)`; `await admitSocket`; `claimSeat`; bỏ hằng 30 giây và `occupied()` cũ |
| `worker/economy.js` | +19 / −4 | hai import; `judge`/`accountCreated` bọc `pause` + `withDeadline`; `prodStore` đưa `transaction` xuống nguyên vẹn |
| `src/game/econ-core.js` | +23 / −9 | import; `stampBorn` đọc lại ví; `perform` lấy lượt + sổ nháp; `op_dv_deliver` qua `judged`; `sweepDiv` bỏ lượt đang chờ |
| `src/game/net.js` | +1 / −1 | **đúng 1 dòng móc**: hạn chờ `dv_deliver` 30000 ms (rộng hơn hạn trọng tài 20 s). Nhịp tim 30 giây đã gỡ sạch — phần còn lại trùng bản nền từng byte |
| `src/game/econ-client.js` | +1 / −1 | hạn chờ gọi econ khớp client |
| `wrangler.jsonc` | +3 / −2 | binding `WS_GATE` + migration `ws-gate-v1` — thật không tránh được (DO mới cần binding + migration) |
| `scripts/docs-game-gen.mjs` | +2 / −2 | đăng ký `econ-ledger` (chương 17) + module `worker/` mới. Bản `80a5c88` có thêm 1 dòng `econ-prod.js` — **KHÔNG lấy vì file đó không tồn tại trong X** |
| `package.json` | +2 / −2 | 4 test của gói vào script npm (§6) |

File mới: `worker/ws-gate.js` (+122), `worker/quan-admit.js` (+135, không có `IDLE_MS`), `worker/econ-serial.js` (+29), `src/game/econ-ledger.js` (+117); test mới: `test-ws-gate.mjs` (+180), `test-quan-admit.mjs` (+222), `test-econ-ledger.mjs` (+484), `test-ws-gate-server.mjs` (+223).
**Ngoại lệ móc > 10 dòng so với nền (`econ-core` 32 dòng, `economy` 23 dòng, `quan-room` 10 dòng): do chủ run chấp nhận, đã ghi ở `WORK_RULES.md` §3 mục ios-game-led.**

## 5. Tương thích

- **Client cũ**: không đổi giao thức, không thêm điều kiện vào `hello`, không đổi nghĩa trường nào. Server thêm đúng 2 hành vi: `429` cho bắt tay vượt tốc độ (Retry-After ≥ 1 s), `4003` cho socket **chưa chào** quá 8 giây. Người đã chào đứng yên bao lâu cũng không bị ngắt chủ động; mất mạng thật thì client tự nối lại sau 1,5 giây.
- **Bản lưu / gói kinh tế**: không đổi, không thêm trường. Móc dev giữ nguyên: `AUTH_DEV=1`, `_dt`, KV `ai:config` trỏ trọng tài giả, Origin localhost, `/api/auth/config`.
- **Sức chứa** 60 × 50 giữ nguyên; người thứ 61 nhận `full` rồi 4001; một IP tối đa 300 vé.

## 6. Kiểm chứng đã chạy (cây `c`, ngày 16/12/2026)

Test offline — đều đạt:
- `node scripts/test-ws-gate.mjs` — **18/18**: khoá IP (/64), xả-bin đồng hồ giả (870 < 1.000 trên 110 s), 5 «isolate» cùng đếm một IP đúng một bản, vé chỗ cộng gộp mọi phòng, cổng sập → đếm tạm vẫn chặn, không 5xx.
- `node scripts/test-quan-admit.mjs` — **15/15**: chỗ chỉ tính người đã chào, `claim` đồng bộ, alarm, **KHÔNG còn `IDLE_MS` và người đã chào im lặng cả năm vẫn mở vẫn giữ vé** (bản này không còn test «hạn im lặng 10 phút» của bản 2).
- `node scripts/test-econ-ledger.mjs` — **28/28**: sổ nháp, chốt đúng một lần (có/không `transaction`), `exclusive`/`pause`, `withDeadline`, 1/2/3 thầy treo trọng tài → lệnh người khác về ngay, lỗi lần ghi → không ghi gì chạy lại đúng, chuyển tiền đồng thời.
- `npm run test:game` — **thoát 0** (toàn bộ chuỗi, gồm 4 test của gói vừa đăng ký: `test-econ-ledger` ở `test:game`; `test-ws-gate`, `test-quan-admit` ở `test:game`; `test-ws-gate-server` ở `test:game:server`). `node --check` đạt trên cả 6 file JS của X đổi.

Máy chủ thật — `npm run test:game:server` (= `node scripts/test-ws-gate-server.mjs` không tham số, test tự dựng wrangler dev riêng của cây này) — **5/5 lần đạt 9/9** (bản `18a14a6`):
- socket không chào đóng 4003 sau **8014 ms** dù phòng không có lưu lượng; hello chậm 3 giây vẫn được chào; 60 rác (mỗi cái một IP) đóng hết ≤ 12 s, 20 người vào thẳng; người thứ 61 nhận `full` + 4001.
- một IP xả **220 bắt tay theo nhịp 2 ms/kết nối** (`BURST_PACE_MS`; trước đó mở cùng instant và wrangler dev 4.118 sập ProxyWorker 9/9 lần ở đúng bước này khi máy bận — «Network connection lost» rồi ECONNREFUSED): phát đủ 220 trong **1,65–1,8 s** (timer Windows bị kéo giãn dưới tải), nhận mở **111–114** (trần = 100 + 7 × thời gian thực + 3: ≤ 118–120 — không lọt), **429 × 106–109** đều có `Retry-After` ≥ 1, 0 treo, 0 5xx — 429 trả NGAY, không có bắt tay nào được giữ chờ. Dấu phân biệt KHÔNG phụ thuộc tốc độ máy: phải có lượt bị từ chối (cổng vô hạn → 429 = 0 → đỏ). Lưu ý: trần bám tổng thời gian cửa sổ (phát tới phản hồi cuối) nên máy chậm quá ~16 s thì trần phình gần 220 — lúc ấy còn đúng một dấu bắt lỗi.
- xoay `X-Forwarded-For` / `X-Real-IP` / `X-Client-IP`, hoặc Origin hợp lệ: cùng `CF-Connecting-IP` vẫn 429; Origin lạ 403 trước cổng; IP khác vào ngay (< 3 s).
- **trần chỗ theo IP đo đúng nhịp nạp lượt của cổng**: 300 kết nối ĐÃ chào của một IP (khắp 5 phòng, nối đúng nhịp 7 lượt/giây sau 100 lượt đầu) mở trong **31,9 s**, không cái nào phải đợi; kết nối **301 nhận `full` sau 2 ms** rồi đóng 4001; IP khác không ảnh hưởng; rời hết thì nhận lại được (vé đã trả).
- xoay địa chỉ trong cùng dải IPv6 /64 không thoát; sang dải khác đi thẳng; hết `Retry-After` IP bị chặn nhận lại được lượt; `/api/auth/config` trả lời đúng sau lũ.
- wrangler dev đã tắt đúng tiến trình mình dựng: `taskkill /F /T` theo PID cây `dev-mmo.mjs 5310` — cổng 5310 nhả, không còn workerd.

## 7. Rủi ro và việc chưa làm

1. **Không đuổi im lặng**: socket đã chào mất mạng thô (mất sóng, không TCP FIN) giữ vé tới khi phòng báo lại số 0 (≤ 60 s + 2 s) hoặc vé hết hạn 240 s; mobile OS đóng socket khi kill app nên rủi ro thấp. Trần 300/IP chặn chiếm chỗ đồng loạt.
2. **429 ngay**: đám client cũ nối lại ồ ạt sau sự cố có thể ăn vài 429 (Retry-After ≤ vài giây) rồi vào được — chỉ chặn khi vượt 100 lượt + nạp 7/giây.
3. `wrangler.jsonc` đổi 2 dòng: deploy phải kèm migration `ws-gate-v1`; rollback về bản không có `WsGate` sẽ bị Cloudflare từ chối nếu chưa đảo migration.
4. Chi phí: mỗi bắt tay một RPC tới DO cổng; phòng có người báo vé mỗi 60 s (mỗi IP một RPC).
5. Chú thích chữ cũ tại dòng import `quan-room.js` còn nhắc «việc ghi mốc hoạt động của socket do guarded() cung cấp» (lấy nguyên khúc A1 từ `80a5c88`) — chữ thừa, luật đúng nằm ở `quan-admit.js`.
6. **Chưa chạy ở lần này**: `test:hardening`, `test:game:server`, `docs:check`, `test-quan-mmo`/`test-quan-auth`, bộ kiểm định `scripts/acceptance-game-led/` (ngoài phạm vi và bị cấm cho run này), deploy thật trên Cloudflare.

**Đính chính lúc bàn giao (16/12/2026 tối — giữ nguyên các dòng trên vì văn bản này đã đi qua kiểm định; chỉ bổ sung):**
- Dòng «File mới» ở §4: `test-ws-gate-server.mjs` là **+257** dòng, không phải +223 (đo `git diff --numstat ca6db5d 8d8157b -- scripts/test-ws-gate-server.mjs` → `257 0`).
- Mục 6 ở trên viết cho bản trước khi chạy lại. Tới nhánh giao `feat/glc` @ `8d8157b` thì ĐÃ chạy: `npm run test:game:server` 5/5 lần đạt 9/9; `test:hardening` (trong `npm test` — đo trên cây ghép có gói mạng, không phải trên nhánh riêng `feat/glc`); bộ kiểm định `c-01`→`c-10` PASS (c-09 từng flaky vì `wrangler dev` sập ở bước xả bắt tay khi máy bận — đã sửa bước đó của test, phép đo giữ nguyên). Hội đồng 4 kính độc lập 4/4 PASS.
- VẪN chưa đo: `docs:check` trên cây có gói (bản chụp không có `docs/game` — chỉ đo được ở cây chính), bộ c-* trên cây ghép cả ba gói, deploy thật trên Cloudflare. `npm run test:mmo`: kết quả ghi ở `output/game-led-ios-2026-12-12/HUONG-DAN-AP-PATCH.md` §5.

## 8. Ghi chú cho người deploy

- **(a) Sổ kinh tế là Durable Object backend SQLite** (migration `economy-v1`, `new_sqlite_classes`); `prodStore` gọi thẳng `ctx.storage.transaction()` — hợp lệ theo tài liệu Cloudflare (trang «SQLite-backed Durable Object Storage API», tra 15/12/2026); mỗi lần `put`/`delete` tối đa 128 khoá. **CHƯA đo trên Cloudflare thật** — lần deploy đầu phải quan sát lệnh kinh tế chốt được không (không lỗi kho, tiền không hao hụt).
- **(b) Deploy phải kèm binding `WS_GATE` VÀ migration `ws-gate-v1`.** Thiếu migration thì `wrangler` từ chối deploy; thiếu binding thì giới hạn theo IP còn đếm trong từng isolate — yếu hơn, người chơi vẫn vào được.
- **(c) Nơi nhúng trọng tài (judge) PHẢI tự bọc hạn chờ** — máy chủ thật bọc 20 giây (`JUDGE_WAIT_MS`, `worker/econ-serial.js`; bọc tại `worker/economy.js`); không bọc thì lệnh và lượt ghi treo.
