// Test vá [admin-public-kv-uncatch] — 5 surface public của worker/admin.js phải trả JSON
// có kiểm soát khi ADMIN_KV NÉM LỖI (KV outage / limit 429), không còn exception thoát
// route thành 500 HTML (uncaught):
//   /api/feedback → JSON ok:false (throttle fail-open, không 500)
//   /api/log-error → JSON ok:false có kiểm soát
//   /api/inbox   → 200 {message:null} (client src/main.js coi message:null là no-op)
//   /api/ai-config → 200 freeEnabled mặc định true
//   /<ap>/api/econ → 502 {ok:false} (reshape lỗi DO, không đổi tham số ec.call)
// Kèm bộ happy-path (KV hoạt động) chứng minh không regress đường thành công.
// Chạy: node scripts/test-admin-kv-uncatch.mjs — không cần mạng, không cần wrangler.
import assert from 'node:assert/strict';
import { handleAdminRoute } from '../worker/admin.js';

// --- stubs ---
// KV cố tình ném lỗi MỌI thao tác — đúng kịch bản kiểm chứng của kế hoạch vá.
const kvThrow = {
  async get() { throw new Error('KV-STUB ném lỗi (get)'); },
  async put() { throw new Error('KV-STUB ném lỗi (put)'); },
  async delete() { throw new Error('KV-STUB ném lỗi (delete)'); },
};
// KV in-memory hoạt động chuẩn cho happy-path.
function kvMem() {
  const m = new Map();
  return {
    async get(k) { return m.has(k) ? m.get(k) : null; },
    async put(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); },
  };
}
// KV chỉ nổ ở key throttle 'rl:*' (get ok, put nổ) — chứng minh fail-open: throttle hỏng
// thì cho user qua, telemetry còn lại vẫn ghi được → feedback vẫn ok:true.
function kvPutFailRlOnly() {
  const m = new Map();
  return {
    async get(k) { return m.has(k) ? m.get(k) : null; },
    async put(k, v) { if (String(k).indexOf('rl:') === 0) throw new Error('KV-STUB nổ (put rl:*)'); m.set(k, v); },
    async delete(k) { m.delete(k); },
  };
}
// DO Economy stub: RPC ec.call ném lỗi (economy down).
const econThrow = { idFromName: (n) => n, get: () => ({ call: async () => { throw new Error('ECONOMY-STUB down'); } }) };
// DO Economy stub hoạt động.
const econOk = { idFromName: (n) => n, get: () => ({ call: async (op) => (op === 'stats' ? { users: 1 } : { queue: [] }) }) };

const req = (path, init = {}) => new Request('https://battu.god8.shop' + path, init);
const url = (p) => new URL('https://battu.god8.shop' + p);
async function jsonOf(r) {
  const t = await r.text();
  try { return JSON.parse(t); } catch (e) { throw new Error('response KHÔNG phải JSON (uncaught-500 HTML?): HTTP ' + r.status + ' body=' + t.slice(0, 120)); }
}

let passed = 0;
const step = async (name, fn) => { await fn(); passed++; console.log('✓', name); };

// ================= 1) KV NÉM LỖI — mọi surface public trả JSON có kiểm soát =================
const envT = { ADMIN_KV: kvThrow, ADMIN_TOKEN: 'tok-test', ECONOMY: econThrow };

await step('KV nổ: GET /api/inbox → 200 {message:null} (không exception)', async () => {
  const p = '/api/inbox?sid=s1';
  const r = await handleAdminRoute(req(p), envT, url(p));
  assert.equal(r.status, 200);
  assert.deepEqual(await jsonOf(r), { message: null });
});

await step('KV nổ: GET /api/ai-config → 200 + freeEnabled mặc định true', async () => {
  const p = '/api/ai-config';
  const r = await handleAdminRoute(req(p), envT, url(p));
  assert.equal(r.status, 200);
  const b = await jsonOf(r);
  assert.equal(b.freeEnabled, true);
  assert.equal(b.mode, 'free');
  assert.equal(b.hasKey, false);
});

await step('KV nổ: POST /api/feedback → JSON có kiểm soát, KHÔNG 500, user không bị chặn', async () => {
  // Kế hoạch gốc: "json ok:false". Session song song [harden-*] đã nâng logFeedback thành
  // best-effort (nuốt lỗi KV, trả true) → hợp đồng hiện hành: 200 {ok:true}, mẫu telemetry
  // bị mất thay vì trả lỗi cho user. Bất biến bắt buộc của vá: JSON + không uncaught-500.
  const p = '/api/feedback';
  const r = await handleAdminRoute(req(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: 'good', q: 'thử' }) }), envT, url(p));
  const b = await jsonOf(r);
  assert.notEqual(r.status, 500);
  assert.equal(b.ok, true);
});

await step('KV nổ: POST /api/log-error → JSON ok:false có kiểm soát (không exception)', async () => {
  const p = '/api/log-error';
  const r = await handleAdminRoute(req(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ where: 'test' }) }), envT, url(p));
  const b = await jsonOf(r);
  assert.equal(b.ok, false);
});

await step('KV nổ: POST /api/event → JSON có kiểm soát (không exception, không 500)', async () => {
  const p = '/api/event';
  const r = await handleAdminRoute(req(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'visit', data: { sid: 's' } }) }), envT, url(p));
  const b = await jsonOf(r);
  assert.notEqual(r.status, 500);
  assert.equal(b.ok, true); // logEvent best-effort (session song song) → mất mẫu, không lỗi user
});

await step('KV nổ: GET /admin/api/econ → 502 {ok:false} khi DO Economy ném lỗi (token hợp lệ)', async () => {
  const p = '/admin/api/econ';
  const r = await handleAdminRoute(req(p, { headers: { 'X-Admin-Token': 'tok-test' } }), envT, url(p));
  assert.equal(r.status, 502);
  const b = await jsonOf(r);
  assert.equal(b.ok, false);
  assert.ok(b.err); // reshape lỗi, có thông báo
});

await step('KV nổ: POST /admin/api/econ → 502 {ok:false} (reshape, giữ nguyên tham số ec.call)', async () => {
  const p = '/admin/api/econ';
  const r = await handleAdminRoute(req(p, { method: 'POST', headers: { 'X-Admin-Token': 'tok-test', 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'x', fraud: true }) }), envT, url(p));
  assert.equal(r.status, 502);
  assert.equal((await jsonOf(r)).ok, false);
});

// ================= 2) HAPPY PATH — KV hoạt động, hành vi giữ nguyên =================
const kv = kvMem();
const envOk = { ADMIN_KV: kv, ADMIN_TOKEN: 'tok-test', ECONOMY: econOk };

await step('happy: POST /api/feedback → 200 ok:true', async () => {
  const p = '/api/feedback';
  const r = await handleAdminRoute(req(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: 'good' }) }), envOk, url(p));
  assert.equal(r.status, 200);
  assert.equal((await jsonOf(r)).ok, true);
});

await step('happy: throttle put nổ riêng lẻ (rl:*) → fail-open cho qua, feedback vẫn ok:true', async () => {
  const envP = { ADMIN_KV: kvPutFailRlOnly() };
  const p = '/api/feedback';
  const r = await handleAdminRoute(req(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: 'bad' }) }), envP, url(p));
  assert.equal(r.status, 200);
  assert.equal((await jsonOf(r)).ok, true);
});

await step('happy: throttle đạt 30/phút → vẫn 429 rate_limited (ngưỡng giữ nguyên)', async () => {
  const kv30 = { async get() { return '30'; }, async put() {}, async delete() {} };
  const env30 = { ADMIN_KV: kv30 };
  const p = '/api/feedback';
  const r = await handleAdminRoute(req(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: 'good' }) }), env30, url(p));
  assert.equal(r.status, 429);
  assert.equal((await jsonOf(r)).err, 'rate_limited');
});

await step('happy: GET /api/inbox → trả tin nhắn inject + xóa one-shot, poll tiếp → {message:null}', async () => {
  await kv.put('inbox:s9', JSON.stringify({ text: 'chào' }));
  const p = '/api/inbox?sid=s9';
  const r = await handleAdminRoute(req(p), envOk, url(p));
  assert.deepEqual(await jsonOf(r), { message: { text: 'chào' } });
  assert.equal(await kv.get('inbox:s9'), null); // one-shot delivery
  const r2 = await handleAdminRoute(req(p), envOk, url(p));
  assert.deepEqual(await jsonOf(r2), { message: null });
});

await step('happy: GET /api/ai-config → freeEnabled theo KV (ai:free_enabled=0 → false)', async () => {
  await kv.put('ai:free_enabled', '0');
  const r = await handleAdminRoute(req('/api/ai-config'), envOk, url('/api/ai-config'));
  assert.equal((await jsonOf(r)).freeEnabled, false);
});

await step('happy: POST /api/feedback body >16KB → 413 ok:false (giới hạn giữ nguyên)', async () => {
  const p = '/api/feedback';
  const r = await handleAdminRoute(req(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: 'good', q: 'x'.repeat(17 * 1024) }) }), envOk, url(p));
  assert.equal(r.status, 413);
  assert.equal((await jsonOf(r)).ok, false);
});

await step('happy: GET /admin/api/econ → 200 ok:true với DO hoạt động (stats + queue)', async () => {
  const p = '/admin/api/econ';
  const r = await handleAdminRoute(req(p, { headers: { 'X-Admin-Token': 'tok-test' } }), envOk, url(p));
  assert.equal(r.status, 200);
  const b = await jsonOf(r);
  assert.equal(b.ok, true);
  assert.deepEqual(b.stats, { users: 1 });
  assert.deepEqual(b.queue, []);
});

console.log('\nĐã qua ' + passed + '/' + passed + ' bước — admin-public-kv-uncatch: mọi surface public trả JSON có kiểm soát khi KV ném lỗi, happy path không đổi.');
