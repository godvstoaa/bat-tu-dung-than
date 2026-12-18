// Test front-door worker/index.js + worker/admin.js: lỗi ADMIN_KV (get/put NÉM exception) phải
// hành xử Y NHƯ KV miss — mọi route (/, SPA route, /api/auth, /api/npc/chat, /zai) vẫn trả
// response bình thường thay vì ném exception (Cloudflare Error 1101 / 500 trần).
// Kèm regression ngữ nghĩa khi KV khỏe: block-list chặn, rate-limit đếm, kill-switch ai:enabled='0'.
// Chạy: node scripts/test-worker-frontdoor-kv.mjs — không cần mạng, không cần wrangler.
// (wrangler dev không inject được KV fault nên test này stub env.ADMIN_KV trực tiếp trên fetch thật
//  của worker, import module thật qua loader stub 'cloudflare:workers' — chỉ dùng cho class DO base.)
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// ---- Stub 'cloudflare:workers' (worker/index.js re-export các class Durable Object nhưng test
// không chạy DO — chỉ cần class base để extends lúc import).
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'cloudflare:workers') return { url: 'stub:cloudflare-workers', shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'stub:cloudflare-workers') {
      return { format: 'module', source: 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const worker = (await import('../worker/index.js')).default;
const { isAiEnabled, isFreeAiEnabled } = await import('../worker/admin.js');

const IP = '203.0.113.9';
const UA = 'Mozilla/5.0 (test) frontdoor-kv';
const req = (path, init = {}) => new Request('https://battu.god8.shop' + path, { headers: { 'CF-Connecting-IP': IP, 'User-Agent': UA }, ...init });

// ADMIN_KV NÉM lỗi ở mọi thao tác (hạ tầng KV chết)
const kvThrow = () => ({
  get: async () => { throw new Error('KV outage (get)'); },
  put: async () => { throw new Error('KV outage (put)'); },
  delete: async () => { throw new Error('KV outage (delete)'); },
});
// ADMIN_KV khỏe (in-memory) — preset key sẵn cho test rate-limit/block
const kvOk = (preset = {}) => {
  const store = new Map(Object.entries(preset));
  return { get: async (k) => (store.has(k) ? store.get(k) : null), put: async (k, v, o) => { store.set(k, String(v)); }, delete: async (k) => { store.delete(k); }, store };
};
// get khỏe NHƯNG put ném lỗi (KV degraded một phần)
const kvPutThrow = (preset = {}) => {
  const base = kvOk(preset);
  return { get: base.get, put: async () => { throw new Error('KV outage (put)'); }, delete: base.delete, store: base.store };
};
const ASSETS_OK = () => ({ fetch: async () => new Response('<html>app</html>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }) });
// Mô phỏng worker-first: file lạ → 404, SPA fallback /index.html có thật
const ASSETS_SPA = () => ({ fetch: async (r) => (new URL(r.url).pathname === '/index.html' ? new Response('<html>spa</html>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }) : new Response('not found', { status: 404, headers: { 'Content-Type': 'text/plain' } })) });
const ASSETS_DOWN = () => ({ fetch: async () => { throw new Error('ASSETS outage'); } });
const ACCOUNTS_STUB = { get: () => ({ sessionUid: async () => null, me: async () => ({}) }), idFromName: (n) => ({ n }) };

let passed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('✓', name); }
  catch (e) { process.exitCode = 1; console.log('✗', name, '—', e.message); }
};
const grlKey = () => 'grl:' + IP + ':' + Math.floor(Date.now() / 60000);
const npcKey = () => 'npcrl:' + IP + ':' + Math.floor(Date.now() / 60000);
const airlKey = () => 'airl:' + IP + ':' + Math.floor(Date.now() / 60000);

// ============ A. ADMIN_KV NÉM LỖI — mọi route vẫn trả response bình thường ============
await test('KV ném lỗi: GET / → 200 HTML (block-check + rate-limit fail-open, không ném)', async () => {
  const res = await worker.fetch(req('/'), { ADMIN_KV: kvThrow(), ASSETS: ASSETS_OK(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('Content-Type') || '', /text\/html/);
  assert.match(await res.text(), /app/);
});

await test('KV ném lỗi: GET route lạ → SPA fallback vẫn chạy → 200 index.html', async () => {
  const res = await worker.fetch(req('/la-so/khong-co-tranh'), { ADMIN_KV: kvThrow(), ASSETS: ASSETS_SPA(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /spa/);
});

await test('KV ném lỗi: GET /api/auth/me → JSON {ok:false} (auth route bình thường)', async () => {
  const res = await worker.fetch(req('/api/auth/me'), { ADMIN_KV: kvThrow(), ASSETS: ASSETS_OK(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(res.status, 200);
  const j = JSON.parse(await res.text());
  assert.equal(j.ok, false);
});

await test('KV ném lỗi: POST /api/npc/chat → khách vẫn nhận câu mẫu fallback (login)', async () => {
  const res = await worker.fetch(req('/api/npc/chat', { method: 'POST', body: JSON.stringify({ npc: { id: 'thay_mo' }, text: 'xin chào' }) }), { ADMIN_KV: kvThrow(), ASSETS: ASSETS_OK(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(res.status, 200);
  const j = JSON.parse(await res.text());
  assert.equal(j.ok, true);
  assert.equal(j.fallback, 'login');
  assert.ok(j.text);
});

await test('KV ném lỗi: POST /zai → 503 free_disabled có JSON (không ném exception)', async () => {
  const res = await worker.fetch(req('/zai', { method: 'POST', body: '{}' }), { ADMIN_KV: kvThrow(), ASSETS: ASSETS_OK(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(res.status, 503);
  const j = JSON.parse(await res.text());
  assert.equal(j.error.type, 'free_disabled');
  assert.match(j.error.message, /Tất cả free backend/);
});

await test('KV ném lỗi: GET /assets/app.js → 200 + Cache-Control immutable (rate-limit skip asset)', async () => {
  const res = await worker.fetch(req('/assets/app.abc123.js'), { ADMIN_KV: kvThrow(), ASSETS: ASSETS_OK(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('Cache-Control') || '', /immutable/);
});

// ============ B. ASSETS NÉM LỖI — SPA fallback trả 503 text/HTML tối thiểu ============
await test('ASSETS ném lỗi: GET / → 503 text/html + Retry-After (không Error 1101)', async () => {
  const res = await worker.fetch(req('/'), { ADMIN_KV: kvOk(), ASSETS: ASSETS_DOWN(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(res.status, 503);
  assert.match(res.headers.get('Content-Type') || '', /text\/html/);
  assert.ok(res.headers.get('Retry-After'));
  assert.match(await res.text(), /bảo trì/i);
});

await test('ASSETS ném lỗi ở nhánh 404-fallback: GET route lạ → 503 text/html', async () => {
  const assets = { fetch: async (r) => (new URL(r.url).pathname === '/index.html' ? (async () => { throw new Error('ASSETS outage (fallback)'); })() : new Response('not found', { status: 404 })) };
  const res = await worker.fetch(req('/route-x'), { ADMIN_KV: kvOk(), ASSETS: assets, ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(res.status, 503);
  assert.match(res.headers.get('Content-Type') || '', /text\/html/);
});

// ============ C. admin.js kill-switch — KV ném lỗi → default enabled ============
await test('KV ném lỗi: isAiEnabled/isFreeAiEnabled → true (rơi default enabled)', async () => {
  assert.equal(await isAiEnabled({ ADMIN_KV: kvThrow() }), true);
  assert.equal(await isFreeAiEnabled({ ADMIN_KV: kvThrow() }), true);
});
await test('KV khỏe: ngữ nghĩa kill-switch không đổi — null→true, \'1\'→true, \'0\'→false', async () => {
  assert.equal(await isAiEnabled({ ADMIN_KV: kvOk() }), true);
  assert.equal(await isAiEnabled({ ADMIN_KV: kvOk({ 'ai:enabled': '1' }) }), true);
  assert.equal(await isAiEnabled({ ADMIN_KV: kvOk({ 'ai:enabled': '0' }) }), false);
  assert.equal(await isFreeAiEnabled({ ADMIN_KV: kvOk({ 'ai:free_enabled': '0' }) }), false);
});

// ============ D. Regression — ngữ nghĩa khi KV khỏe giữ nguyên ============
await test('KV khỏe: block:IP=\'1\' → GET / → 403 Access denied (block-list vẫn chặn)', async () => {
  const res = await worker.fetch(req('/'), { ADMIN_KV: kvOk({ ['block:' + IP]: '1' }), ASSETS: ASSETS_OK(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(res.status, 403);
  assert.match(await res.text(), /Access denied/);
});
await test('KV khỏe: grl đếm 120 → 429; đếm 119 → thông qua + store tăng lên 120', async () => {
  const limited = await worker.fetch(req('/'), { ADMIN_KV: kvOk({ [grlKey()]: '120' }), ASSETS: ASSETS_OK(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '60');
  const kv = kvOk({ [grlKey()]: '119' });
  const ok = await worker.fetch(req('/'), { ADMIN_KV: kv, ASSETS: ASSETS_OK(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(ok.status, 200);
  assert.equal(kv.store.get(grlKey()), '120');
});
await test('KV khỏe: npcrl 30/phút → POST /api/npc/chat → 429 err \'rate\'', async () => {
  const res = await worker.fetch(req('/api/npc/chat', { method: 'POST', body: JSON.stringify({ npc: { id: 'thay_mo' }, text: 'xin chào' }) }), { ADMIN_KV: kvOk({ [npcKey()]: '30' }), ASSETS: ASSETS_OK(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(res.status, 429);
  assert.equal(JSON.parse(await res.text()).err, 'rate');
});
await test('KV khỏe: airl 30/phút → POST /zai → 429 quota AI', async () => {
  const res = await worker.fetch(req('/zai', { method: 'POST', body: '{}' }), { ADMIN_KV: kvOk({ [airlKey()]: '30' }), ASSETS: ASSETS_OK(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(res.status, 429);
  assert.match(JSON.parse(await res.text()).error.message, /30 call\/phút/);
});
await test('KV put ném lỗi nhưng get khỏe: GET / → 200 (put fail-open, không chặn request)', async () => {
  const kv = kvPutThrow();
  const res = await worker.fetch(req('/'), { ADMIN_KV: kv, ASSETS: ASSETS_OK(), ACCOUNTS: ACCOUNTS_STUB }, null);
  assert.equal(res.status, 200);
});

console.log(`\nworker-frontdoor-kv — ${passed} test đạt${process.exitCode ? ' — CÓ LỖI' : ''}.`);
