// ============================================================================
//  TEST TIMEOUT UPSTREAM của worker/auth.js (chặn tái phát lỗi «treo vô hạn khi upstream không trả lời»):
//  sendEmail (Resend) + google/callback (Google token endpoint) phải có AbortController + signal,
//  hết giờ/nhả lỗi → trả false / back('fail') đi vào nhánh lỗi sẵn có (502 send_failed / ?auth=fail),
//  timer phải được clearTimeout ở cả nhánh thành công lẫn nhánh lỗi (không rò timer).
//  Không cần mạng, không cần máy chủ dev: fetch được thay bằng stub, đồng hồ setTimeout được thay bằng đồng hồ giả.
//    node scripts/test-auth-timeout.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { handleAuth } from '../worker/auth.js';

let pass = 0, fail = 0;
async function check(name, fn) { try { await fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n      ${String(e.stack || e).split('\n').slice(0, 4).join('\n      ')}`); } }
const tick = () => new Promise((r) => setImmediate(r)); // xả microtask sau khi bấm đồng hồ giả

// --- đồng hồ giả: setTimeout/clearTimeout bị thay, bấm thủ công để mô phỏng 10s trôi qua tức thì ---
let timers = [];
const realSetTimeout = globalThis.setTimeout, realClearTimeout = globalThis.clearTimeout;
function fakeClockOn() {
  timers = [];
  globalThis.setTimeout = (fn, ms) => { timers.push({ fn, ms, cleared: false }); return timers.length; };
  globalThis.clearTimeout = (id) => { if (timers[id - 1]) timers[id - 1].cleared = true; };
}
function fakeClockOff() { globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout; }
function fireTimers() { for (const t of [...timers]) if (!t.cleared) t.fn(); }
const noLeakedTimer = () => timers.length > 0 && timers.every((t) => t.cleared);

// --- stub fetch: treo tới khi bị abort (như upstream thật không trả lời), hoặc trả sẵn kết quả ---
const hangUntilAbort = (signal) => new Promise((_, reject) => {
  const die = () => { const e = new Error('The operation was aborted'); e.name = 'AbortError'; reject(e); };
  if (signal?.aborted) return die();
  signal?.addEventListener('abort', die, { once: true });
});
let lastFetchInit = null;
const stubFetch = (fn) => { globalThis.fetch = async (u, init) => { lastFetchInit = init || {}; return fn(lastFetchInit); }; };
const ok200 = () => new Response('{"id":"m1"}', { status: 200 });
const bad500 = () => new Response('{"message":"quota"}', { status: 500 });

// --- env giả: DO Accounts stub, chưa có AUTH_DEV → đi đường gửi thư thật ---
const store = { otpSend: async () => ({ ok: true, code: '123456' }), takeOAuthState: async () => ({ v: 'verifier', link: null }), login: async () => ({ ok: true, uid: 'u1', isNew: false }), createSession: async () => ({ sid: 'sess-1', maxAge: 2592000 }) };
const env = { ACCOUNTS: { idFromName: () => ({ n: 'accounts' }), get: () => store }, RESEND_API_KEY: 're_test', MAIL_FROM: 'Thử <no-reply@test.dev>', GOOGLE_CLIENT_ID: 'client-123', GOOGLE_CLIENT_SECRET: 'secret-456' };
async function call(path, body) {
  const url = new URL('https://god8.shop' + path);
  const init = { headers: { Origin: url.origin } };
  if (body !== undefined) { init.method = 'POST'; init.body = JSON.stringify(body); }
  const request = new Request(url, init);
  return { res: await handleAuth(request, env, url), url };
}
const loc = (res) => res.headers.get('Location') || '';

console.log('sendEmail (Resend) qua /api/auth/otp/send');
await check('upstream treo → hết 10s bị cắt → false → 502 send_failed (không treo vô hạn)', async () => {
  fakeClockOn(); stubFetch((i) => hangUntilAbort(i.signal));
  const p = call('/api/auth/otp/send', { kind: 'email', key: 'gió@vidu.com' });
  await tick(); // đợi handleAuth đi tới chỗ gọi fetch
  assert.equal(lastFetchInit.signal instanceof AbortSignal, true, 'fetch phải nhận signal');
  fireTimers(); await tick();
  const r = await p;
  assert.equal(r.res.status, 502); assert.deepEqual(await r.res.json(), { ok: false, err: 'send_failed' });
  assert.ok(noLeakedTimer(), 'timer phải được clearTimeout trong nhánh lỗi');
});
await check('fetch nhả lỗi mạng (không abort) → cũng false → 502 send_failed', async () => {
  fakeClockOn(); stubFetch(() => Promise.reject(new Error('connect ECONNRESET')));
  const r = await call('/api/auth/otp/send', { kind: 'email', key: 'gió@vidu.com' });
  assert.equal(r.res.status, 502); assert.equal((await r.res.json()).err, 'send_failed');
  assert.ok(noLeakedTimer(), 'timer phải được clearTimeout trong nhánh catch');
});
await check('đường lành: Resend 200 → ok:true, timer được dọn (không rò)', async () => {
  fakeClockOn(); stubFetch(() => ok200());
  const r = await call('/api/auth/otp/send', { kind: 'email', key: 'gió@vidu.com' });
  assert.equal(r.res.status, 200); assert.equal((await r.res.json()).ok, true);
  assert.ok(noLeakedTimer(), 'timer phải được clearTimeout ở nhánh thành công');
});
await check('không đổi contract: Resend trả lỗi 4xx/5xx → vẫn false → 502 send_failed như cũ', async () => {
  fakeClockOn(); stubFetch(() => bad500());
  const r = await call('/api/auth/otp/send', { kind: 'email', key: 'gió@vidu.com' });
  assert.equal(r.res.status, 502); assert.equal((await r.res.json()).err, 'send_failed');
  assert.ok(noLeakedTimer());
});

console.log('Google callback qua /api/auth/google/callback');
const jwt = (claims) => [Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url'), Buffer.from(JSON.stringify(claims)).toString('base64url'), 'sig'].join('.');
const goodToken = { access_token: 'at', id_token: jwt({ aud: 'client-123', iss: 'https://accounts.google.com', exp: Math.floor(Date.now() / 1000) + 600, sub: 'sub-1', email: 'a@b.com', given_name: 'Gió' }) };
await check('Google token endpoint treo → hết 10s bị cắt → 302 về game.html?auth=fail (không treo vô hạn)', async () => {
  fakeClockOn(); stubFetch((i) => hangUntilAbort(i.signal));
  const p = call('/api/auth/google/callback?code=c1&state=st1');
  await tick(); // đợi handleAuth đi tới chỗ gọi fetch
  assert.equal(lastFetchInit.signal instanceof AbortSignal, true, 'fetch phải nhận signal');
  fireTimers(); await tick();
  const r = await p;
  assert.equal(r.res.status, 302); assert.match(loc(r.res), /\/game\.html\?auth=fail$/);
  assert.ok(noLeakedTimer(), 'timer phải được clearTimeout trong nhánh lỗi');
});
await check('Google trả 200 nhưng body không phải JSON → lỗi parse không văng exception → 302 auth=fail', async () => {
  fakeClockOn(); stubFetch(() => new Response('<html>not json</html>', { status: 200 }));
  const r = await call('/api/auth/google/callback?code=c1&state=st1');
  assert.equal(r.res.status, 302); assert.match(loc(r.res), /auth=fail$/);
  assert.ok(noLeakedTimer());
});
await check('Google trả lỗi (không ok) → 302 auth=fail như cũ, timer được dọn', async () => {
  fakeClockOn(); stubFetch(() => bad500());
  const r = await call('/api/auth/google/callback?code=c1&state=st1');
  assert.equal(r.res.status, 302); assert.match(loc(r.res), /auth=fail$/);
  assert.ok(noLeakedTimer());
});
await check('đường lành: token hợp lệ → 302 auth=ok + cookie phiên (không hồi quy)', async () => {
  fakeClockOn(); stubFetch(() => new Response(JSON.stringify(goodToken), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  const r = await call('/api/auth/google/callback?code=c1&state=st1');
  assert.equal(r.res.status, 302); assert.match(loc(r.res), /auth=ok$/);
  assert.match(r.res.headers.get('Set-Cookie') || '', /hq_sid=sess-1/);
  assert.ok(noLeakedTimer(), 'timer phải được clearTimeout ở nhánh thành công');
});

fakeClockOff();
console.log(`\n${pass} đạt, ${fail} hỏng`);
process.exit(fail ? 1 : 0);
