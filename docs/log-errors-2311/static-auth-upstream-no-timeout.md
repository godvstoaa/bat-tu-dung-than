# static-suspect: auth-upstream-no-timeout

## Lỗi
Hai lời gọi upstream trong worker/auth.js **không có timeout/AbortController**: `sendEmail` → api.resend.com (:53-64) và bước đổi token Google OAuth (:116-121). Đối chiếu: các đường AI upstream đều CÓ timeout (worker/llm.js:47 `setTimeout(() => ac.abort(), timeoutMs)` 20s; worker/index.js:82 freeRoute 90s "[NO-CUP] 90s tới headers") — chứng tỏ chuẩn của dự án là phải có, nhưng auth.js không áp.

Hệ quả: khi Resend/Google treo (hiếm nhưng có thật), request POST /api/auth/otp/send hoặc GET /api/auth/google/callback treo theo cho tới khi client/edge tự cắt — user đợi mã không tới, bấm gửi lại → lần OTP thứ 2, 3 → đốt limit `OTP_LIMITS` (auth-core.js: `key: [3/15 phút, 10/ngày]`) → user bị khoá gửi mã trong 15 phút mà không nhận được lỗi rõ ràng. Không sinh exception trong tail (chỉ thấy request kéo dài), nhưng sinh 502 `send_failed` khi Resend trả lỗi (auth.js:89).

## Code (file:line)
worker/auth.js:53-64 — không `signal`, không timeout:
```js
const r = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ ... }),
});
return r.ok;
```
worker/auth.js:116-121 — Google token exchange, không timeout:
```js
const tr = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', ... });
if (!tr.ok) return back('fail');
const tok = await tr.json();
```
Đối chiếu chuẩn trong repo: worker/llm.js:45-57 (AbortController + clearTimeout đủ nhánh), worker/index.js:81-93 (90s + clearTimeout trong catch).

## Kịch bản kích hoạt
1. User đăng nhập bằng email → POST /api/auth/otp/send.
2. Resend chậm/treo (không trả trong vài chục giây) → request giữ nối mở; user bấm "gửi lại" 2 lần nữa → :85 `st.otpSend` từ chối lần 3 (rl:k limit 3/15 phút) → UI báo rate mà user chưa từng nhận được mã.
3. Callback Google tương tự khi accounts.googleapis.com chậm → user treo ở màn redirect, sau đó back('fail') nếu lỗi.

## Đối chiếu tail
Request POST /api/auth/otp/send có duration bất thường (vài chục giây) rồi 502 `send_failed`, hoặc 429 `rate` ngay sau đó; GET /api/auth/google/callback kéo dài.

## Điểm tin cậy: 2/5
Lỗi thực, có đối chiếu chuẩn nội bộ (llm.js/index.js đều có timeout) nhưng tần suất upstream treo thấp và dấu hiệu trong tail chỉ là duration dài + 502, không phải exception.
