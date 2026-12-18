# static-suspect: logevent-hotkey-throttle

## Lỗi
`logEvent` (worker/admin.js:165-229) ghi **cùng vài key KV nóng từ mọi request đồng thời**: `dayagg:<ngày>` (:215), `cnt:<type>` + `cnt:all` (:216-219). Cloudflare KV chỉ chịu ~1 write/giây/key — vượt thì write bị throttle/lỗi. Vì `/api/event` là route public mà TRANG CHÍNH MỌI visitor đều POST (visit/chart/ai_question), vài visitor đồng thời là đủ vượt 1 write/s trên `cnt:all` và `dayagg:<hôm nay>`. Lỗi KV put tại admin.js:215/218 KHÔNG nằm trong try (khối try duy nhất trong logEvent chỉ bọc put events:log :189-194) → throw → caller /api/event bắt ở admin.js:328 `catch (e) { return json({ ok: false, err: e.message }, 400); }` → client nhận 400 kèm thông điệp lỗi KV; counters analytics bị mất mẫu (undercount).

Cùng nhóm key nóng: `logFreeUsage` ghi `cnt:free_calls`, `cnt:free_ok/err`, `dayagg` (admin.js:150-158) từ freeRoute (index.js:96, :102, :105 — có .catch nuốt → lỗi vô hình, counters sai); `countLlm` ghi `dayagg` (worker/llm.js:11-19 — có try riêng).

## Bằng chứng "lỗi đã biết" trong code (mục (f) của đề)
worker/admin.js:177-180 — comment chỉ ra cùng họ lỗi này ĐÃ NỔ THỰC trên production:
```js
//   vượt 25MB KV value limit → /api/event 500 cho mọi visitor, analytics chết (đã xảy ra thực tế).
```
worker/admin.js:168 — chính tác giả ghi rõ KV là "approx (eventual-consistent)" cho rate-limit, tức accept mất dữ liệu khi tranh chấp.

## Code (file:line)
worker/admin.js:210-219:
```js
const day = new Date(ts).toISOString().slice(0, 10);
let agg = {};
try { agg = JSON.parse((await env.ADMIN_KV.get('dayagg:' + day)) || '{}'); } catch (e) {}
agg[type] = (agg[type] || 0) + 1;
agg.all = (agg.all || 0) + 1;
await env.ADMIN_KV.put('dayagg:' + day, JSON.stringify(agg), { expirationTtl: TTL_EVENT });   // không trong try
for (const k of ['cnt:' + type, 'cnt:all']) {
  const cur = parseInt((await env.ADMIN_KV.get(k)) || '0', 10);
  await env.ADMIN_KV.put(k, String(cur + 1));   // không trong try — cnt:all nóng nhất
}
```

## Kịch bản kích hoạt
1. 2+ visitor POST /api/event trong cùng giây (hoặc 1 visitor + 1 call free AI + 1 NPC chat — đều ghi `dayagg:<hôm nay>`).
2. KV từ chối write vượt tần suất trên key dùng chung → admin.js:215 hoặc :218 throw → /api/event trả 400 (err = message KV), counter mất 1 mẫu.
3. Tail: thấy bộc phát 400/429 trên /api/event; dashboard admin cho thấy `free_err` / `cnt:*` nhảy bất thường. Đây là lỗi "chết từ từ" — không exception trong tail (đã bị catch ở :328) nhưng ghi nhận được qua status code + metrics.

## Đối chiếu tail
Non-2xx trên POST /api/event kèm body `{"ok":false,"err":"..."}` chứa chữ KV (vd "429", "throttled", "KV"); đồng thời `free:log` có entry status=0 (index.js:105) không giải thích được.

## Điểm tin cậy: 3/5
Cơ chế KV write-hot là có thật và cùng họ lỗi đã nổ thực tế (comment :177-180); mức hiện tại nhẹ hơn (400 rời rạc, mất mẫu) chứ không chết toàn bộ như bản 25MB cũ.
