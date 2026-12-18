// ============================================================================
//  TEST — harden-kv-best-effort-guard (worker/kv-safe.js + 4 guard trong worker/index.js
//  + isAiEnabled/isFreeAiEnabled//api/inbox/api/ai-config trong worker/admin.js).
//  Hợp đồng: lỗi HẠ TẦNG KV (get/put NÉM) phải hành xử Y NHƯ KV miss —
//   không ném ra fetch, không block user; ngưỡng rate-limit/quota giữ nguyên khi KV khoẻ.
//  (Phần telemetry/logEvent/npc-chat/lưới cuối fetch có test riêng: test-logevent-throttle.mjs,
//   test-npc-chat-kv-guard.mjs, test-worker-fetch-catch.mjs.)
//  Chạy: node scripts/test-kv-safe.mjs  (mock 'cloudflare:workers' inline, không cần mạng)
// ============================================================================
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import { kvGetSafe, kvPutSafe, safeJSON } from '../worker/kv-safe.js';
import { handleAdminRoute, isAiEnabled, isFreeAiEnabled } from '../worker/admin.js';

registerHooks({
  resolve(spec, context, nextResolve) {
    if (spec === 'cloudflare:workers') return { url: 'mock:cloudflare-workers', shortCircuit: true };
    return nextResolve(spec, context);
  },
  load(url, context, nextLoad) {
    if (url === 'mock:cloudflare-workers') return { format: 'module', source: 'export class DurableObject {}', shortCircuit: true };
    return nextLoad(url, context);
  },
});
const worker = (await import('../worker/index.js')).default;

let passed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('✓', name); }
  catch (e) { console.error('✗', name, '\n ', e.stack.split('\n').slice(0, 4).join('\n ')); process.exitCode = 1; }
};

// --- mock KV: Map thuần, ném lỗi đúng theo prefix để bắn đúng 1 guard ---
function mkKV({ throwGetPrefix = null, throwPutPrefix = null, seed = {} } = {}) {
  const m = new Map(Object.entries(seed));
  return {
    _m: m,
    async get(k) { if (throwGetPrefix && k.startsWith(throwGetPrefix)) throw new Error('KV outage (giả lập)'); return m.has(k) ? m.get(k) : null; },
    async put(k, v, _o) { if (throwPutPrefix && k.startsWith(throwPutPrefix)) throw new Error('KV outage (giả lập)'); m.set(k, String(v)); },
    async delete(k) { m.delete(k); },
    async list(_q) { return { keys: [], list_complete: true }; },
  };
}
const minute = () => Math.floor(Date.now() / 60000); // cùng công thức các guard worker/index.js
const SPA = { fetch: async () => new Response('ok-spa', { status: 200, headers: { 'Content-Type': 'text/html' } }) };
const getReq = (path, ip = '9.9.9.9') => new Request('https://battu.god8.shop' + path, { headers: { 'CF-Connecting-IP': ip, 'User-Agent': 'Mozilla/5.0 test-runner' } });

// --- A) worker/kv-safe.js — hợp đồng unit -------------------------------------------------------------------
await test('kvGetSafe: trả giá trị có sẵn; miss/throw/kv-thiếu đều ⇒ null (đúng KV-miss)', async () => {
  const kv = mkKV({ seed: { a: '1' }, throwGetPrefix: 'boom:' });
  assert.equal(await kvGetSafe(kv, 'a'), '1', 'có giá trị → nguyên vẹn');
  assert.equal(await kvGetSafe(kv, 'miss'), null, 'key không có → null');
  assert.equal(await kvGetSafe(kv, 'boom:key'), null, 'KV ném lỗi → null (như miss)');
  assert.equal(await kvGetSafe(null, 'a'), null, 'kv rỗng → null');
});

await test('kvPutSafe: ghi ok ⇒ true + opts truyền nguyên; ném lỗi ⇒ false KHÔNG ném ra; kv-thiếu ⇒ false', async () => {
  const kv = mkKV({ throwPutPrefix: 'boom:' });
  assert.equal(await kvPutSafe(kv, 'k', 'v', { expirationTtl: 120 }), true, 'ghi khoẻ → true');
  assert.equal(kv._m.get('k'), 'v', 'giá trị đã ghi');
  assert.equal(await kvPutSafe(kv, 'boom:k', 'v', { expirationTtl: 120 }), false, 'KV ném lỗi → false, không ném ra');
  assert.equal(await kvPutSafe(null, 'k', 'v'), false, 'kv rỗng → false');
});

await test('safeJSON: parse ok ⇒ object; JSON bẹp / null / rỗng ⇒ def (caller tự đặt default an toàn)', () => {
  assert.deepEqual(safeJSON('{"chat":2,"biz":0}', { chat: 0, biz: 0 }), { chat: 2, biz: 0 }, 'JSON hợp lệ → parsed');
  assert.deepEqual(safeJSON('not-json{{', { chat: 0, biz: 0 }), { chat: 0, biz: 0 }, 'JSON hỏng → def');
  assert.deepEqual(safeJSON(null, { chat: 0, biz: 0 }), { chat: 0, biz: 0 }, 'null → def');
  assert.deepEqual(safeJSON('', []), [], 'rỗng → def');
  assert.deepEqual(safeJSON('{}', { d: 1 }), {}, 'parse thành công kể khi nhỏ — không ép def');
});

// --- B) worker/index.js — 4 guard fail-open; ngưỡng giữ nguyên khi KV khoẻ -----------------------------------
await test('index guard block: IP-blacklist KV ném lỗi ⇒ như key-missing, request đi tiếp (không 403)', async () => {
  const env = { ADMIN_KV: mkKV({ throwGetPrefix: 'block:' }), ASSETS: SPA };
  const res = await worker.fetch(getReq('/'), env);
  assert.equal(res.status, 200, 'throw ⇒ không block');
  assert.equal(await res.text(), 'ok-spa', 'request đi tới SPA như thường');
  const env2 = { ADMIN_KV: mkKV({ seed: { 'block:5.6.7.8': '1' } }), ASSETS: SPA };
  assert.equal((await worker.fetch(getReq('/', '5.6.7.8'), env2)).status, 403, 'block thật (=\'1\') vẫn 403 — hành vi cũ giữ nguyên');
});

await test('index guard grl: global rate-limit get ném lỗi ⇒ count 0 thông qua; seed 120 ⇒ vẫn 429; khoẻ ⇒ vẫn ghi counter', async () => {
  const env = { ADMIN_KV: mkKV({ throwGetPrefix: 'grl:' }), ASSETS: SPA };
  assert.equal((await worker.fetch(getReq('/'), env)).status, 200, 'get throw ⇒ thông qua, không 429');
  const env2 = { ADMIN_KV: mkKV({ seed: { ['grl:5.6.7.8:' + minute()]: '120' } }), ASSETS: SPA };
  const limited = await worker.fetch(getReq('/', '5.6.7.8'), env2);
  assert.equal(limited.status, 429, 'đủ 120 ⇒ 429 (ngưỡng giữ nguyên)');
  assert.equal(limited.headers.get('Retry-After'), '60');
  const kv3 = mkKV(), env3 = { ADMIN_KV: kv3, ASSETS: SPA };
  await worker.fetch(getReq('/'), env3);
  assert.equal(kv3._m.get('grl:9.9.9.9:' + minute()), '1', 'KV khoẻ ⇒ counter vẫn được ghi như cũ (guard không phá hành vi)');
});

await test('index guard npcrl: /api/npc/chat rate-limit get ném lỗi ⇒ không 429, chat vẫn chạy tới handler', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '«Chào khách»' } }] }) });
  try {
    const accountsOk = { idFromName: (n) => n, get: () => ({ async sessionUid(sid) { return sid === 'sid-ok' ? 'uid-1' : null; } }) };
    const env = { ADMIN_KV: mkKV({ throwGetPrefix: 'npcrl:' }), ACCOUNTS: accountsOk, ASSETS: SPA };
    const r = new Request('https://battu.god8.shop/api/npc/chat', { method: 'POST', headers: { 'CF-Connecting-IP': '9.9.9.9', Cookie: 'hq_sid=sid-ok' }, body: JSON.stringify({ npc: { id: 'bakergirl', name: 'Chị Bánh' }, text: 'xin chào' }) });
    const res = await worker.fetch(r, env, {});
    assert.notEqual(res.status, 429, 'get throw ⇒ không rate-limit oan');
    const body = await res.json();
    assert.equal(body.ok, true, 'request tới được handler và trả về bình thường');
  } finally { globalThis.fetch = realFetch; }
});

await test('index guard airl: AI budget get ném lỗi ⇒ KHÔNG 429 (rơi tiếp freeRoute); seed 30 ⇒ vẫn 429 (ngưỡng giữ nguyên)', async () => {
  const env = { ADMIN_KV: mkKV({ throwGetPrefix: 'airl:' }), ASSETS: SPA };
  const res = await worker.fetch(new Request('https://battu.god8.shop/zai/chat/completions', { method: 'POST', headers: { 'CF-Connecting-IP': '5.6.7.8' }, body: JSON.stringify({ model: 'glm-5.3-flash', messages: [] }) }), env, {});
  assert.notEqual(res.status, 429, 'get throw ⇒ không quota-block (fallthrough như count 0)');
  const env2 = { ADMIN_KV: mkKV({ seed: { ['airl:5.6.7.8:' + minute()]: '30' } }), ASSETS: SPA };
  const limited = await worker.fetch(new Request('https://battu.god8.shop/zai/chat/completions', { method: 'POST', headers: { 'CF-Connecting-IP': '5.6.7.8' }, body: JSON.stringify({ model: 'glm-5.3-flash', messages: [] }) }), env2, {});
  assert.equal(limited.status, 429, 'đủ 30 ⇒ 429 (ngưỡng 30/phút/IP giữ nguyên)');
});

// --- C) worker/admin.js — kill-switch default-enabled khi KV ném lỗi; inbox/ai-config public không 500 -------
await test('isAiEnabled / isFreeAiEnabled: KV ném lỗi ⇒ null ⇒ default enabled (đúng như key-missing)', async () => {
  const env = { ADMIN_KV: mkKV({ throwGetPrefix: 'ai:' }) };
  assert.equal(await isAiEnabled(env), true, 'ai:enabled throw ⇒ default bật');
  assert.equal(await isFreeAiEnabled(env), true, 'ai:free_enabled throw ⇒ default bật');
  const off = { ADMIN_KV: mkKV({ seed: { 'ai:enabled': '0', 'ai:free_enabled': '0' } }) };
  assert.equal(await isAiEnabled(off), false, "seed '0' ⇒ tắt (ngữ nghĩa kill-switch không đổi)");
  assert.equal(await isFreeAiEnabled(off), false, "seed '0' ⇒ tắt");
});

await test('/api/inbox: KV ném lỗi ⇒ 200 {message:null} (poll không vỡ); tin hợp lệ vẫn one-shot delivery', async () => {
  const kv = mkKV({ throwGetPrefix: 'inbox:' });
  const env = { ADMIN_KV: kv };
  const res = await handleAdminRoute(getReq('/api/inbox?sid=s1'), env, new URL('https://battu.god8.shop/api/inbox?sid=s1'));
  assert.equal(res.status, 200, 'get throw ⇒ 200, không 500');
  assert.deepEqual(await res.json(), { message: null }, 'KV lỗi ⇒ coi như không có tin');
  const kv2 = mkKV({ seed: { 'inbox:s1': JSON.stringify({ ts: 1, text: 'chào', from: 'admin' }) } });
  const env2 = { ADMIN_KV: kv2 };
  const r1 = await handleAdminRoute(getReq('/api/inbox?sid=s1'), env2, new URL('https://battu.god8.shop/api/inbox?sid=s1'));
  assert.deepEqual((await r1.json()).message, { ts: 1, text: 'chào', from: 'admin' }, 'tin hợp lệ ⇒ trả nguyên (hành vi cũ)');
  const r2 = await handleAdminRoute(getReq('/api/inbox?sid=s1'), env2, new URL('https://battu.god8.shop/api/inbox?sid=s1'));
  assert.deepEqual(await r2.json(), { message: null }, 'one-shot delivery giữ nguyên (lần 2 không còn)');
  const r3 = await handleAdminRoute(getReq('/api/inbox?sid=s2'), { ADMIN_KV: mkKV({ seed: { 'inbox:s2': 'json-bẹp{{' } }) }, new URL('https://battu.god8.shop/api/inbox?sid=s2'));
  assert.deepEqual(await r3.json(), { message: null }, 'JSON hỏng ⇒ {message:null} như cũ');
});

await test('/api/ai-config: KV ném lỗi ⇒ 200, freeEnabled default true (không 500); KV khoẻ ⇒ đọc đúng', async () => {
  const res = await handleAdminRoute(getReq('/api/ai-config'), { ADMIN_KV: mkKV({ throwGetPrefix: 'ai:' }) }, new URL('https://battu.god8.shop/api/ai-config'));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.freeEnabled, true, 'isFreeAiEnabled throw ⇒ default bật');
  assert.equal(body.mode, 'free', 'mode default giữ nguyên');
  const res2 = await handleAdminRoute(getReq('/api/ai-config'), { ADMIN_KV: mkKV({ seed: { 'ai:free_enabled': '0' } }) }, new URL('https://battu.god8.shop/api/ai-config'));
  assert.equal((await res2.json()).freeEnabled, false, "KV khoẻ seed '0' ⇒ freeEnabled false (không đổi hành vi)");
});

console.log(passed === 10 ? `\n✅ ${passed}/10 kv-safe guard` : `\n${10 - passed} test TRƯỢT (xem ✗ trên)`);
