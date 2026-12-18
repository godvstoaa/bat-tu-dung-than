# static-suspect: npc-chat-unguarded-kv-do

## Lỗi
`handleNpcChat` (worker/npc-chat.js) có ≥5 điểm await KV / RPC Durable Object **không bọc try/catch**. Bất kỳ lỗi thoảng của KV (ADMIN_KV) hoặc RPC sang Economy DO (một DO toàn cục duy nhất — reset khi mỗi lần deploy, "overloaded", lỗi nội bộ) → exception thoát ra khỏi handler → 500 trên `POST /api/npc/chat`. Không có lớp bắt nào ở index.js:167 (`return handleNpcChat(request, env);`) — worker/index.js:165-168 gọi thẳng.

## Code (file:line)
worker/npc-chat.js:36
```js
const qk = `npcq:${uid}:${day}`, q = env.ADMIN_KV ? JSON.parse((await env.ADMIN_KV.get(qk)) || '{"chat":0,"biz":0}') : { chat: 0, biz: 0 };
```
→ KV get throw HOẶC giá trị trong KV không parse được JSON → throw ngay, chưa tới bất kỳ lớp bảo vệ nào.

worker/npc-chat.js:42
```js
const mem = econ ? await econ.memGet(u, npc.id) : { aff: 0, ev: [] };
```
→ RPC sang Economy DO không bọc. So sánh: quan-room.js:314-319 bọc y hệt lời gọi `ECONOMY.call` trong try/catch — npc-chat thì không.

worker/npc-chat.js:47
```js
if (hit) { if (econ) await econ.memPut(u, npc.id, { ...mem, aff: NC.affAfter(mem.aff, intent) }); return json({ ok: true, text: hit, actions: [], cached: true }); }
```
worker/npc-chat.js:68
```js
q[kind] += 1; if (env.ADMIN_KV) await env.ADMIN_KV.put(qk, JSON.stringify(q), { expirationTtl: 2 * 86400 });
```
worker/npc-chat.js:72
```js
await econ.memPut(u, npc.id, { aff: NC.affAfter(mem.aff, intent), ev });
```

## Kịch bản kích hoạt (đường user thật)
1. Người chơi đã đăng nhập mở hội thoại NPC trong game (P6) → client POST /api/npc/chat (index.js:165).
2. Economy DO vừa reset (deploy mới, idle-evict rồi gọi lại) hoặc KV ADMIN_KV lỗi thoảng → await tại :36/:42/:47/:68/:72 throw.
3. Exception không bắt → Cloudflare trả 500; tail live ghi exception với stack vào `handleNpcChat` (worker/npc-chat.js:36|42|68|72). Client mất lượt chat, không có fallback (fb() chỉ chạy cho lỗi LLM, không chạy cho lỗi KV/DO).

## Đối chiếu tail
Tìm exception có stack chứa `handleNpcChat` / `Object.<anonymous>` worker/npc-chat.js, hoặc message dạng "durable object", "KV GET failed", "Unexpected token" (JSON.parse KV hỏng). Đây là surface public có thật trên battu.god8.shop (route đứng trước handleAdminRoute, index.js:165).

## Điểm tin cậy: 4/5
Đường user đi thật (chat NPC cần đăng nhập, hạn mức/ngày), 5 điểm không bọc, DO Economy là một bản toàn cục duy nhất (tập trung rủi ro). Giảm 1 vì lỗi KV/DO là thoảng, không phải 100% request.
