# static-suspect: index-frontdoor-kv-uncatch

## Lỗi
`fetch` chính của worker (worker/index.js:112-232) gọi ADMIN_KV **trước mọi xử lý route, không bọc try/catch ở bất kỳ chỗ nào**: block-list get (:121), global rate-limit get+put (:147, :151), NPC rate-limit get+put (:166), AI rate-limit get+put (:181, :183), `isAiEnabled` (:185 → admin.js:114 KV get), `isFreeAiEnabled` (:195), và `env.ASSETS.fetch` SPA fallback (:209, :211). Một lỗi thoảng của KV → exception thoát default fetch → 500 cho request đó; với :121/:147 thì là cho MỌI loại request (cả static SPA fallback) trong suốt thời gian KV lỗi.

## Code (file:line)
worker/index.js:120-125 — chạy cho 100% traffic:
```js
if (env.ADMIN_KV) {
  const blocked = await env.ADMIN_KV.get('block:' + ip);   // không try/catch
```
worker/index.js:145-152 — mọi page request (không phải /api, /admin, /assets):
```js
const rlCount = parseInt((await env.ADMIN_KV.get(rlKey)) || '0', 10);
...
await env.ADMIN_KV.put(rlKey, String(rlCount + 1), { expirationTtl: 120 });
```
worker/index.js:166, 180-183 — rate-limit NPC + AI (get+put không bọc).
worker/index.js:209-211 — SPA fallback không bọc:
```js
const res = withSecurityHeaders(await env.ASSETS.fetch(request));
if (res.status === 404) {
  return withSecurityHeaders(await env.ASSETS.fetch(new Request(new URL('/index.html', url), request)));
}
```

## Kịch bản kích hoạt
1. Người dùng mở battu.god8.shop → worker chạy → :121 KV get.
2. ADMIN_KV lỗi thoảng (KV có SLO <100%; wrangler.jsonc bật observability → lỗi hiện trong tail) → exception tại index.js:121/147/151 → 500 không phải JSON, cho cả trang chính.
3. Mức độ: một đợt KV degraded → cả site 500 đồng loạt (block-list + rate-limit đều trước mọi route).

## Đối chiếu tail
Exception stack `fetch` worker/index.js:121 | :147 | :151 | :166 | :181 | :183 | :209, không có JSON body. Nếu thấy nhiều exception dồn tại cùng dòng trong cửa sổ ngắn → đúng đợt KV degraded.

## Điểm tin cậy: 3/5
Nổ thì toàn site (mức độ cao nhất) nhưng KV lỗi đơn lẻ là hiếm; không có log sẵn nào chứng minh đã từng xảy ra trong code (khác events:log vốn có comment "đã xảy ra thực tế").
