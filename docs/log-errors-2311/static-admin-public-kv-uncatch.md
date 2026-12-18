# static-suspect: admin-public-kv-uncatch

## Lỗi
Trong `handleAdminRoute` (worker/admin.js:314-593), các route **public** có await KV nằm NGOÀI khối try của chính route (hoặc không có try) → lỗi KV thoảng → exception thoát cả `handleAdminRoute` → index.js:170 `return handleAdminRoute(request, env, url);` không bọc → 500. Đắt nhất là `/api/inbox` — client chat AI poll mỗi ~8 giây/user (admin.js:357 comment "user poll tin nhắn admin inject (can thiệp chat real-time)", dashboard bảo "poll 8s").

## Code (file:line)
worker/admin.js:331-339 — /api/feedback: rate-limit KV trước try:
```js
const _rlc = parseInt((env.ADMIN_KV && await env.ADMIN_KV.get(_rlk)) || '0', 10);
if (_rlc >= 30) return json({ ok: false, err: 'rate_limited' }, 429);
if (env.ADMIN_KV) await env.ADMIN_KV.put(_rlk, String(_rlc + 1), { expirationTtl: 120 });
try { ... }
```
worker/admin.js:341-347 — /api/log-error: y hệt, get+put trước try.
worker/admin.js:358-368 — /api/inbox: KHÔNG có try nào:
```js
const raw = await env.ADMIN_KV.get(key);
if (raw) {
  await env.ADMIN_KV.delete(key); // one-shot delivery
```
worker/admin.js:371-375 — /api/ai-config GET: `await isFreeAiEnabled(env)` (:374) không bọc.
worker/admin.js:447-451 — /<ap>/api/econ (admin): `ec.call('stats'...)` + `ec.call('dv_review'...)` bằng `Promise.all` KHÔNG bọc → RPC Economy DO throw → 500 (admin dashboard poll định kỳ).

## Kịch bản kích hoạt
1. User đang trong màn chat AI → poll GET /api/inbox?sid=… mỗi 8s.
2. KV lỗi thoảng → `await env.ADMIN_KV.get(key)` :362 throw → exception → 500. Với tần suất poll liên tục, một cửa sổ KV degraded vài chục giây sinh ra chục 500 trong tail.
3. Tương tự POST /api/feedback, POST /api/log-error (client tự log lỗi AI → chính những request này), GET /api/ai-config khi mở app.

## Đối chiếu tail
Exception stack `handleAdminRoute worker/admin.js:362 | :334 | :336 | :344 | :346 | :374 | :450`.

## Điểm tin cậy: 3/5
Surface public + poll 8s liên tục; nhưng bản thân lỗi KV đơn lẻ hiếm — chủ yếu nổ theo đợt khi KV/KV-boundary degraded.
