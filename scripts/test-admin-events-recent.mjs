// Test [admin-events-recent] — endpoint NHẸ mới GET /<ap>/api/events/recent?limit=N phục vụ
// poll realtime 3s bảng «Sự kiện gần đây» trên dashboard admin (worker/admin.js):
//   (a) trả đúng shape {ok:true, now:<ms>, events[]} + slice theo limit; event = đúng lite
//       mapping {ts,type,ip,country,city,data} của /api/stats — KHÔNG KPI/byIp/totals
//   (b) đọc THẲNG KV events:log, KHÔNG đụng cache cache:stats — event mới ghi vào events:log
//       phải thấy NGAY ở recent mà KHÔNG cần ?nocache (điểm khác biệt so với /api/stats)
//   (c) limit bị kẹp: >200 → 200; thiếu / NaN / 0 / âm → mặc định 100
//   (d) KV ném lỗi → JSON lỗi có shape {ok:false, err} (không exception trần / 500 HTML)
// Kèm 1 assert chứng minh endpoint vẫn token-gated (không public lậu).
// Chạy: node --import ./scripts/cf-mock-register.mjs scripts/test-admin-events-recent.mjs
import assert from 'node:assert/strict';
import { handleAdminRoute } from '../worker/admin.js';

// --- stubs (nhân đúng pattern scripts/test-admin-kv-uncatch.mjs) ---
// KV cố tình ném lỗi MỌI thao tác — kịch bản KV outage cho case (d).
const kvThrow = {
  async get() { throw new Error('KV-STUB ném lỗi (get)'); },
  async put() { throw new Error('KV-STUB ném lỗi (put)'); },
  async delete() { throw new Error('KV-STUB ném lỗi (delete)'); },
};
// KV in-memory hoạt động chuẩn.
function kvMem() {
  const m = new Map();
  return {
    async get(k) { return m.has(k) ? m.get(k) : null; },
    async put(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); },
  };
}

const req = (path, init = {}) => new Request('https://battu.god8.shop' + path, init);
const url = (p) => new URL('https://battu.god8.shop' + p);
const AUTH = { 'X-Admin-Token': 'tok-test' };
async function jsonOf(r) {
  const t = await r.text();
  try { return JSON.parse(t); } catch (e) { throw new Error('response KHÔNG phải JSON (uncaught-500 HTML?): HTTP ' + r.status + ' body=' + t.slice(0, 120)); }
}

let passed = 0;
const step = async (name, fn) => { await fn(); passed++; console.log('✓', name); };

// events:log newest-first (logEvent dùng log.unshift — event mới ở đầu mảng).
const mkLog = (n, startTs) => Array.from({ length: n }, (_, i) => ({
  ts: startTs - i, type: i % 2 ? 'chart' : 'visit', ip: '1.2.3.' + (i + 1),
  ua: 'Mozilla/5.0', country: 'VN', city: 'Hà Nội', data: { sid: 's' + (startTs - i), q: 'câu ' + (startTs - i) },
}));

// ================= (a) shape + slice theo limit =================
const kvA = kvMem();
await kvA.put('events:log', JSON.stringify(mkLog(7, 1007)));
const envA = { ADMIN_KV: kvA, ADMIN_TOKEN: 'tok-test' };

await step('(a) GET /admin/api/events/recent?limit=3 → 200 {ok,now,events[3]} newest-first, đúng lite mapping, không KPI', async () => {
  const p = '/admin/api/events/recent?limit=3';
  const r = await handleAdminRoute(req(p, { headers: AUTH }), envA, url(p));
  assert.equal(r.status, 200);
  const b = await jsonOf(r);
  assert.equal(b.ok, true);
  assert.equal(typeof b.now, 'number'); // <server ms>
  assert.ok(Array.isArray(b.events));
  assert.equal(b.events.length, 3);
  assert.deepEqual(b.events.map((e) => e.ts), [1007, 1006, 1005]); // newest-first slice
  for (const e of b.events) {
    assert.deepEqual(Object.keys(e).sort(), ['city', 'country', 'data', 'ip', 'ts', 'type']); // đúng lite mapping, không ua/ua-extra
    assert.ok(e.data && typeof e.data === 'object');
  }
  assert.equal(b.events[0].data.sid, 's1007'); // data nguyên vẹn (object, không stringify)
  // KHÔNG nhân bản /api/stats: không KPI, không byIp, không totals...
  for (const k of ['aiEnabled', 'totals', 'uniqueIps', 'byIp', 'engagement', 'hourly', 'profiles']) assert.ok(!(k in b), 'không được có ' + k);
});

await step('(a2) không có token → 401 (endpoint vẫn token-gated như mọi route /admin/*)', async () => {
  const r = await handleAdminRoute(req('/admin/api/events/recent'), envA, url('/admin/api/events/recent'));
  assert.equal(r.status, 401);
});

// ================= (b) đọc thẳng events:log, KHÔNG đụng cache:stats =================
const kvB = kvMem();
const logB = mkLog(5, 1005);
await kvB.put('events:log', JSON.stringify(logB));
const CACHE_STALE = JSON.stringify({ stale: true, events: [{ ts: 1, type: 'stale-cache' }] });
await kvB.put('cache:stats', CACHE_STALE); // cache:stats vốn đã là chuỗi JSON trong KV thật
const envB = { ADMIN_KV: kvB, ADMIN_TOKEN: 'tok-test' };

await step('(b) event mới ghi vào events:log → recent thấy NGAY (không cần nocache), cache:stats bị bỏ qua + không bị ghi đè', async () => {
  // logEvent "ghi" 1 event mới hơn cache (unshift đầu mảng — newest-first)
  const fresh = { ts: 2000, type: 'ai_chat', ip: '9.9.9.9', ua: 'UA', country: 'VN', city: 'HCM', data: { q: 'câu hỏi mới', source: 'ai' } };
  await kvB.put('events:log', JSON.stringify([fresh].concat(JSON.parse(await kvB.get('events:log')))));
  const p = '/admin/api/events/recent'; // KHÔNG có ?nocache — endpoint không được đọc cache
  const r = await handleAdminRoute(req(p, { headers: AUTH }), envB, url(p));
  assert.equal(r.status, 200);
  const b = await jsonOf(r);
  assert.equal(b.ok, true);
  assert.ok(!('stale' in b), 'response không được đến từ cache:stats');
  assert.equal(b.events[0].ts, 2000); // event mới thấy ngay
  assert.equal(b.events[0].type, 'ai_chat');
  // endpoint KHÔNG được ghi đè cache:stats (nó chỉ đọc events:log)
  assert.equal(await kvB.get('cache:stats'), CACHE_STALE);
});

// ================= (c) limit bị kẹp =================
const kvC = kvMem();
await kvC.put('events:log', JSON.stringify(mkLog(250, 9999)));
const envC = { ADMIN_KV: kvC, ADMIN_TOKEN: 'tok-test' };

await step('(c) limit=9999 → kẹp còn 200 events', async () => {
  const r = await handleAdminRoute(req('/admin/api/events/recent?limit=9999', { headers: AUTH }), envC, url('/admin/api/events/recent?limit=9999'));
  const b = await jsonOf(r);
  assert.equal(b.events.length, 200);
  assert.equal(b.events[0].ts, 9999); // vẫn newest-first
});

await step('(c2) thiếu limit / limit=abc / limit=0 / limit=-5 → mặc định 100', async () => {
  for (const q of ['', '?limit=abc', '?limit=0', '?limit=-5']) {
    const p = '/admin/api/events/recent' + q;
    const r = await handleAdminRoute(req(p, { headers: AUTH }), envC, url(p));
    const b = await jsonOf(r);
    assert.equal(b.events.length, 100, 'limit "' + q + '" phải rơi về mặc định 100');
  }
});

await step('(c3) limit=1 → đúng 1 event; log rỗng → events [] (không crash)', async () => {
  const r1 = await handleAdminRoute(req('/admin/api/events/recent?limit=1', { headers: AUTH }), envC, url('/admin/api/events/recent?limit=1'));
  assert.equal((await jsonOf(r1)).events.length, 1);
  const kvEmpty = kvMem();
  const r2 = await handleAdminRoute(req('/admin/api/events/recent', { headers: AUTH }), { ADMIN_KV: kvEmpty, ADMIN_TOKEN: 'tok-test' }, url('/admin/api/events/recent'));
  assert.deepEqual((await jsonOf(r2)).events, []);
  // ADMIN_KV thiếu hẳn (env trống) → vẫn JSON ok, events []
  const r3 = await handleAdminRoute(req('/admin/api/events/recent', { headers: AUTH }), { ADMIN_TOKEN: 'tok-test' }, url('/admin/api/events/recent'));
  assert.deepEqual((await jsonOf(r3)).events, []);
});

// ================= (d) KV ném lỗi → JSON lỗi có shape =================
const envD = { ADMIN_KV: kvThrow, ADMIN_TOKEN: 'tok-test' };

await step('(d) KV ném lỗi (get events:log) → HTTP 500 NHƯNG JSON {ok:false, err} — không exception trần/HTML', async () => {
  const p = '/admin/api/events/recent';
  const r = await handleAdminRoute(req(p, { headers: AUTH }), envD, url(p));
  assert.equal(r.status, 500);
  const b = await jsonOf(r); // jsonOf tự fail nếu body là HTML uncaught
  assert.equal(b.ok, false);
  assert.ok(b.err && String(b.err).indexOf('KV-STUB') >= 0); // lỗi được báo có kiểm soát
});

console.log('\nĐã qua ' + passed + '/' + passed + ' bước — admin-events-recent: shape đúng + slice/clamp limit, đọc thẳng events:log (bỏ qua cache:stats), KV nổ vẫn trả JSON có shape, endpoint token-gated.');
