# static-suspect: accounts-export-parse-500

## Lỗi
`Accounts.exportData` (worker/accounts.js:179-183) `JSON.parse(save.body || 'null')` **không bọc try**, và route gọi nó (worker/auth.js:158 GET /api/auth/export) cũng không bọc. `save.body` do `getSave` (:135-140) GHÉP NHIỀU MẢNH KV (`savec:<uid>:<i>` cho i<m.n) — nếu một mảnh thiếu/mất (sự cố storage, xoá tay KV, mảnh cũ còn đó từ bản ghi dở) thì text bị cụt/garbage → JSON.parse throw → **500 trên /api/auth/export, lặp lại vĩnh viễn cho đúng user đó** (mỗi lần bấm "xuất dữ liệu").

Code đã chứng minh tác giả biết body có thể hỏng: quan-room.js:69-76 (`ownedOf`) bọc try/catch quanh cùng phép `JSON.parse(sv.body)` và trả null khi lỗi — nhưng exportData thì không.

## Code (file:line)
worker/accounts.js:179-183:
```js
async exportData(uid) {
  const me = await this.me(uid); if (!me) return null;
  const save = await this.getSave(uid);
  return { account: me, save: save ? { rev: save.rev, updated: save.updated, state: JSON.parse(save.body || 'null') } : null };
}
```
worker/accounts.js:135-140 — getSave ghép mảnh, mảnh thiếu thì lặng lẽ bỏ qua (`|| ''`):
```js
let text = ''; for (let i = 0; i < m.n; i++) text += parts.get(`savec:${uid}:${i}`) || '';
```
worker/auth.js:158 — route không bọc:
```js
if (p === '/api/auth/export') return json({ ok: true, data: await st.exportData(s.uid) }, 200, { 'Content-Disposition': ... });
```
Đối chiếu an toàn: worker/quan-room.js:71-75:
```js
try { ... const st = sv?.body ? JSON.parse(sv.body) : null; ... } catch (e) { return null; }
```

## Kịch bản kích hoạt
1. Tài khoản có bản lưu đám mây (đã PUT /api/save ít nhất 1 lần).
2. Một mảnh `savec:<uid>:<i>` mất trong khi metadata `save:<uid>` vẫn ghi n mảnh (storage incident, KV bị dọn tay, hoặc bản ghi dở của phiên bản cũ).
3. User vào màn tài khoản bấm "Xuất dữ liệu" → GET /api/auth/export → JSON.parse throw → 500, lặp lại mãi cho user đó. GET /api/save thì KHÔNG lỗi (auth.js:161 trả body thẳng, không parse) → chỉ nhánh export nổ, khó phát hiện.

## Đối chiếu tail
Exception stack `exportData worker/accounts.js:182` trên GET /api/auth/export, lặp lại cùng uid (xác định qua session).

## Điểm tin cậy: 2/5
Cơ chế hỏng một mảnh là xác suất thấp (put của putSave là 1 transaction atomic accounts.js:149), nhưng khi hỏng thì lỗi lặp vĩnh viễn và có tiền lệ xử lý an toàn ở ownedOf cho thấy đây là đường đã biết có thể hỏng.
