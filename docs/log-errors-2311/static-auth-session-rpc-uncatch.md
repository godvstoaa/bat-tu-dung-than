# static-suspect: auth-session-rpc-uncatch

## Lỗi
`sessionOf` (worker/auth.js:40-45) gọi RPC sang Accounts DO **không bọc try/catch**, và hàm này nằm trên đường của MỌI route `/api/auth/*`, `/api/save` (index.js:163) và `/api/npc/chat` (npc-chat.js:20). Accounts là một DO toàn cục duy nhất (`idFromName('accounts')`, auth.js:17) — mọi user xếp qua đúng một DO. RPC throw lúc DO reset (mỗi deploy), "durable object reset"/"overloaded", hoặc lỗi storage → exception thoát `handleAuth` → 500 hàng loạt trên nhóm endpoint xác thực + auto-save.

## Code (file:line)
worker/auth.js:40-45
```js
export async function sessionOf(request, env) {
  const sid = cookieOf(request, COOKIE);
  if (!sid) return null;
  const uid = await accounts(env).sessionUid(sid);   // RPC — không try/catch
  return uid ? { sid, uid } : null;
}
```
worker/auth.js:17
```js
const accounts = (env) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName('accounts'));
```
Callers không bọc: worker/auth.js:76 (/api/auth/me), :96 (otp/verify), :107 (google/start link), :134 (mọi lệnh cần đăng nhập), worker/npc-chat.js:20.

## Kịch bản kích hoạt
1. Game auto-save định kỳ PUT /api/save (hoặc mở app → /api/auth/me, nối WS → /api/auth/ws-token).
2. Đúng lúc deploy (git log cho thấy deploy liên tục: de401488, 2a1b083c…) Accounts DO bị reset — in-flight RPC throw "durable object reset because its code was updated" / khởi động lại chậm → exception không bắt → 500.
3. Tail: exception stack `sessionOf` → `handleAuth`; nhiều request 500 dồn cụm theo thời điểm deploy.

## Đối chiếu tail
Tìm cụm exception/500 quanh thời điểm deploy trên /api/save, /api/auth/me, /api/auth/ws-token với stack `sessionOf worker/auth.js:43`.

## Điểm tin cậy: 4/5
Hit-rate cao nhất app (mỗi user, nhiều lần/phút), 1 điểm lỗi duy nhất không bọc, DO tập trung toàn cục. Giảm 1 vì bản thân RPC hiếm lỗi ngoài cửa sổ deploy.
