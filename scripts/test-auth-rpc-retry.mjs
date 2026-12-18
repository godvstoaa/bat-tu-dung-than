// ============================================================================
//  TEST VÁ auth-session-rpc-uncatch (thuần Node, không mạng, không deploy):
//  RPC Durable Object hỏng nhất thời (sessionUid throw) phải:
//   1. được worker/auth.js › sessionOf thử lại ĐÚNG 1 lần sau ~300ms (RPC hồi phục → 200 bình thường);
//   2. vẫn lỗi → ném lỗi có cờ authUnavailable (TUYỆT ĐỐI không trả null — null → caller trả
//      401/auth / fallback «login» = sai ngữ nghĩa «chưa đăng nhập»);
//   3. worker/index.js › fetch › catch cuối → 503 JSON {ok:false,err:'retry'} + Retry-After: 2
//      thay vì 500 đục (cho /api/auth/me và PUT /api/save);
//   4. không đổi ngữ nghĩa hợp lệ: không cookie hoặc phiên hết hạn (sessionUid → null) vẫn 401/{ok:false}.
//  Nạp worker/index.js trong Node cần stub module 'cloudflare:workers' (chỉ DO class kế thừa) —
//  dùng module.register() với loader inline (data: URL), không thêm file helper.
//  Chạy: node scripts/test-auth-rpc-retry.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { register } from 'node:module';

// --- stub 'cloudflare:workers' (worker/index.js re-export TownShard/Estate/Accounts/Guild/Economy extends DurableObject)
const loaderSrc = `
export async function resolve(specifier, context, next) {
  if (specifier === 'cloudflare:workers') {
    return { url: 'data:text/javascript,export class DurableObject {}', shortCircuit: true };
  }
  return next(specifier, context);
}
`;
register('data:text/javascript,' + encodeURIComponent(loaderSrc), import.meta.url);

const { sessionOf } = await import('../worker/auth.js');
const worker = (await import('../worker/index.js')).default;

let pass = 0;
const fails = [];
const check = async (name, fn) => {
  try { await fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.log(`  ✗ ${name}`); }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- mock binding ACCOUNTS: Durable Object Accounts có sessionUid theo kịch bản ---
function makeAccounts(sessionUidImpl) {
  const st = {
    calls: 0,
    async sessionUid(sid) { this.calls++; return sessionUidImpl(); },
    async me(uid) { return { uid, name: 'Gió' }; }, // /api/auth/me gọi sau khi có phiên
    async putSave(uid, rev) { return { ok: true, rev }; }, // PUT /api/save thành công
  };
  return { idFromName: (n) => ({ n }), get: () => st };
}
const reqMe = () => new Request('https://x.test/api/auth/me', { headers: { Cookie: 'hq_sid=abc' } });
const reqSave = () => new Request('https://x.test/api/save', { method: 'PUT', headers: { Cookie: 'hq_sid=abc', 'Content-Type': 'application/json' }, body: JSON.stringify({ rev: 0, state: {} }) });
// nuốt log console.error của lớp catch cuối trong index.js để đầu ra test sạch
const errOrig = console.error;
const quiet = (fn) => async () => { console.error = () => {}; try { return await fn(); } finally { console.error = errOrig; } };

// --- 1) đơn vị: sessionOf — thử lại 1 lần rồi ném có cờ, không trả null ---
await check('sessionOf: RPC ném lỗi liên tục → ném lại có cờ authUnavailable, gọi RPC ĐÚNG 2 lần (1 retry)', quiet(async () => {
  const env = { ACCOUNTS: makeAccounts(() => { throw new Error('DO disconnected'); }) };
  await assert.rejects(() => sessionOf(reqMe(), env), (e) => e.authUnavailable === true);
  assert.equal(env.ACCOUNTS.get().calls, 2);
}));
await check('sessionOf: giữa 2 lần RPC có chờ ~300ms', quiet(async () => {
  const env = { ACCOUNTS: makeAccounts(() => { throw new Error('DO disconnected'); }) };
  const t0 = Date.now();
  await assert.rejects(() => sessionOf(reqMe(), env), () => true);
  assert.ok(Date.now() - t0 >= 250, 'chờ dưới 250ms — thiếu delay retry');
}));
await check('sessionOf: không cookie → null (đúng nghĩa chưa đăng nhập), KHÔNG gọi RPC', () => {
  const env = { ACCOUNTS: makeAccounts(() => { throw new Error('không được gọi'); }) };
  return sessionOf(new Request('https://x.test/api/auth/me'), env).then((s) => {
    assert.equal(s, null);
    assert.equal(env.ACCOUNTS.get().calls, 0);
  });
});
await check('sessionOf: DO trả không có phiên (sessionUid → null) → null, không ném', async () => {
  const env = { ACCOUNTS: makeAccounts(() => null) };
  assert.equal(await sessionOf(reqMe(), env), null);
});

// --- 2) đầu-cuối qua worker/index.js › fetch: RPC chết hoàn toàn → 503 JSON + Retry-After (không 500 đục, không 401) ---
await check('GET /api/auth/me khi sessionUid throw liên tục → 503 {ok:false,err:"retry"} + Retry-After: 2 (KHÔNG 401, KHÔNG 500 đục)', quiet(async () => {
  const env = { ACCOUNTS: makeAccounts(() => { throw new Error('DO disconnected'); }) };
  const res = await worker.fetch(reqMe(), env, {});
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { ok: false, err: 'retry' });
  assert.equal(res.headers.get('Retry-After'), '2');
  assert.equal(env.ACCOUNTS.get().calls, 2, 'phải hết 1 lần retry mới chịu 503');
}));
await check('PUT /api/save khi sessionUid throw liên tục → 503 {ok:false,err:"retry"} + Retry-After: 2 (không mất bản lưu về 401)', quiet(async () => {
  const env = { ACCOUNTS: makeAccounts(() => { throw new Error('DO disconnected'); }) };
  const res = await worker.fetch(reqSave(), env, {});
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { ok: false, err: 'retry' });
  assert.equal(res.headers.get('Retry-After'), '2');
}));

// --- 3) RPC hồi phục sau 1 trục trặc → retry trong sessionOf cứu request, đường thành công nguyên vẹn ---
await check('GET /api/auth/me: RPC ném lỗi đúng 1 lần rồi hồi phục → 200 {ok:true,me:...} nhờ retry ~300ms', quiet(async () => {
  let n = 0;
  const env = { ACCOUNTS: makeAccounts(() => { if (n++ === 0) throw new Error('blip'); return 'uid-1'; }) };
  const res = await worker.fetch(reqMe(), env, {});
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.ok, true);
  assert.equal(j.me.uid, 'uid-1');
  assert.equal(n, 2);
}));
await check('PUT /api/save đường thường (RPC khỏe) → 200 ok, không bị lớp vá đụng vào', quiet(async () => {
  const env = { ACCOUNTS: makeAccounts(() => 'uid-2') };
  const res = await worker.fetch(reqSave(), env, {});
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
}));

// --- 4) ngữ nghĩa «chưa đăng nhập» hợp lệ KHÔNG đổi: không cookie → 401; phiên hết hạn → {ok:false} ---
await check('PUT /api/save không cookie → 401 {err:"auth"} như cũ (nhánh null của sessionOf giữ nguyên)', quiet(async () => {
  const env = { ACCOUNTS: makeAccounts(() => { throw new Error('không được gọi'); }) };
  const res = await worker.fetch(new Request('https://x.test/api/save', { method: 'PUT', body: JSON.stringify({ state: {} }) }), env, {});
  assert.equal(res.status, 401);
  assert.equal((await res.json()).err, 'auth');
  assert.equal(env.ACCOUNTS.get().calls, 0);
}));
await check('GET /api/auth/me phiên hết hạn (sessionUid → null) → 200 {ok:false} như cũ, không 503', quiet(async () => {
  const env = { ACCOUNTS: makeAccounts(() => null) };
  const res = await worker.fetch(reqMe(), env, {});
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: false });
}));

console.log(fails.length ? `\n${fails.length} test TRƯỢT:` : '');
for (const f of fails) console.log('  - ' + f);
console.log(fails.length ? `\n${pass} test đạt, ${fails.length} trượt` : `\n${pass} test đạt`);
process.exit(fails.length ? 1 : 0);
