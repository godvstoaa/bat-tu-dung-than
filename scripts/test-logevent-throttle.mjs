// ============================================================================
//  TEST — telemetry public chịu KV throttle (FIX «logevent-hotkey-throttle»):
//  Khi ADMIN_KV trả lỗi 429 (hết read/write quota), các đường public telemetry
//  /api/event + /api/feedback + logFreeUsage (freeRoute) PHẢI không ném lỗi ra
//  user — telemetry chỉ mất mẫu, không trả 400/500. Nhân pattern countLlm
//  (worker/llm.js:11-19: «đo lường không được làm hỏng lượt chơi»).
//  Mock KV thuần Map, không mạng. Chạy: node scripts/test-logevent-throttle.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { handleAdminRoute, logEvent, logFeedback, logFreeUsage } from '../worker/admin.js';

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('✓', name); } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } };
const testA = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } };

// --- mock ADMIN_KV: Map thuần, bật failGet/failPut để giả lập KV throttle (429) ---
function makeKV(opts = {}) {
  const m = new Map(Object.entries(opts.seed || {}));
  return {
    _m: m,
    async get(k) { if (opts.failGet) throw new Error('kv get 429 throttled'); return m.has(k) ? m.get(k) : null; },
    async put(k, v, _o) { if (opts.failPut) throw new Error('kv put 429 throttled'); m.set(k, v); },
    async delete(k) { m.delete(k); },
    async list(_q) { return { keys: [], list_complete: true }; },
  };
}
const post = (path, bodyObj) => new Request('https://app.test' + path, {
  method: 'POST',
  headers: { 'CF-Connecting-IP': '1.2.3.4', 'User-Agent': 'test-runner/1.0', 'Content-Type': 'application/json' },
  body: typeof bodyObj === 'string' ? bodyObj : JSON.stringify(bodyObj),
});
const u = (p) => new URL('https://app.test' + p);
const rlKey = 'rl:1.2.3.4:' + Math.floor(Date.now() / 60000); // cùng công thức worker/admin.js
const dayKey = 'dayagg:' + new Date().toISOString().slice(0, 10);

// --- /api/event: put throttle (hết write quota — tình huống lỗi thực tế) ---
await testA('/api/event: KV put throttle (429) ⇒ vẫn 200 {ok:true} — telemetry mất mẫu, không 400', async () => {
  const env = { ADMIN_KV: makeKV({ failPut: true }) };
  const res = await handleAdminRoute(post('/api/event', { type: 'click', data: { id: 'hotkey:save' } }), env, u('/api/event'));
  const body = await res.json();
  assert.equal(res.status, 200, 'status phải 200 (trước vá: rl put ném lỗi → 400), thực tế ' + res.status);
  assert.equal(body.ok, true);
});

await testA('logEvent (gọi trực tiếp): KV throttle cả get lẫn put ⇒ vẫn resolve true, không ném', async () => {
  const env = { ADMIN_KV: makeKV({ failGet: true, failPut: true }) };
  const req = post('/api/event', { type: 'click', data: { id: 'x' } });
  assert.equal(await logEvent(env, req, 'click', { id: 'x' }), true, 'logEvent phải trả true (best-effort)');
});

await testA('/api/event: KV get throttle ⇒ vẫn 200 VÀ events:log KHÔNG bị ghi đè/history không mất', async () => {
  const seedEvents = JSON.stringify([{ ts: 1, type: 'visit', ip: '9.9.9.9', data: {} }]);
  const env = { ADMIN_KV: makeKV({ failGet: true, seed: { 'events:log': seedEvents } }) };
  const res = await handleAdminRoute(post('/api/event', { type: 'click', data: { id: 'x' } }), env, u('/api/event'));
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.ok, true);
  assert.equal(env.ADMIN_KV._m.get('events:log'), seedEvents, 'get throttle ⇒ phải BỎ ghi, không được đè history bằng log rỗng');
});

// --- /api/event: KV khoẻ — hành vi ghi đủ + contract không đổi ---
await testA('/api/event: KV khoẻ ⇒ telemetry vẫn ghi đủ (cnt/dayagg/events:log/rl)', async () => {
  const env = { ADMIN_KV: makeKV() };
  const res = await handleAdminRoute(post('/api/event', { type: 'visit', data: { ref: 'test' } }), env, u('/api/event'));
  const body = await res.json();
  assert.equal(res.status, 200); assert.equal(body.ok, true);
  assert.equal(env.ADMIN_KV._m.get('cnt:visit'), '1', 'cnt:visit phải +1');
  assert.equal(env.ADMIN_KV._m.get('cnt:all'), '1', 'cnt:all phải +1');
  const agg = JSON.parse(env.ADMIN_KV._m.get(dayKey));
  assert.equal(agg.visit, 1); assert.equal(agg.all, 1);
  const evs = JSON.parse(env.ADMIN_KV._m.get('events:log'));
  assert.equal(evs.length, 1); assert.equal(evs[0].type, 'visit');
  assert.equal(env.ADMIN_KV._m.get(rlKey), '1', 'rate-limit key phải +1');
});

await testA('/api/event: contract giữ nguyên — 30/phút/IP ⇒ 429, JSON hỏng ⇒ 400, >64KB ⇒ 413', async () => {
  const rlEnv = { ADMIN_KV: makeKV({ seed: { [rlKey]: '30' } }) };
  const rlRes = await handleAdminRoute(post('/api/event', { type: 'click', data: {} }), rlEnv, u('/api/event'));
  const rlBody = await rlRes.json();
  assert.equal(rlRes.status, 429, 'rate-limit phải giữ nguyên 429 khi KV khoẻ');
  assert.equal(rlBody.err, 'rate_limited (max 30/phút/IP)');
  const badEnv = { ADMIN_KV: makeKV() };
  const badRes = await handleAdminRoute(post('/api/event', 'không-phải-json{'), badEnv, u('/api/event'));
  assert.equal(badRes.status, 400, 'body JSON hỏng vẫn phải 400 (lỗi user, không nuốt)');
  const bigRes = await handleAdminRoute(post('/api/event', { type: 'click', data: { id: 'x'.repeat(70 * 1024) } }), badEnv, u('/api/event'));
  assert.equal(bigRes.status, 413, 'payload >64KB vẫn phải 413');
});

// --- /api/feedback: put throttle ⇒ 200 thay vì 400/500 ---
await testA('/api/feedback: KV put throttle ⇒ vẫn 200 {ok:true} (trước vá: rl put → 500, cnt put → 400)', async () => {
  const env = { ADMIN_KV: makeKV({ failPut: true }) };
  const res = await handleAdminRoute(post('/api/feedback', { rating: 'good', q: 'câu hỏi' }), env, u('/api/feedback'));
  const body = await res.json();
  assert.equal(res.status, 200, 'status phải 200, thực tế ' + res.status);
  assert.equal(body.ok, true);
});

await testA('/api/feedback: KV khoẻ ⇒ vẫn ghi cnt:feedback + feedback:log như cũ', async () => {
  const env = { ADMIN_KV: makeKV() };
  const res = await handleAdminRoute(post('/api/feedback', { rating: 'good', q: 'câu hỏi' }), env, u('/api/feedback'));
  const body = await res.json();
  assert.equal(res.status, 200); assert.equal(body.ok, true);
  assert.equal(env.ADMIN_KV._m.get('cnt:feedback'), '1');
  assert.equal(env.ADMIN_KV._m.get('cnt:feedback_good'), '1');
  const log = JSON.parse(env.ADMIN_KV._m.get('feedback:log'));
  assert.equal(log.length, 1); assert.equal(log[0].rating, 'good'); assert.equal(log[0].q, 'câu hỏi');
});

await testA('logFeedback (gọi trực tiếp): KV throttle ⇒ resolve true, không ném', async () => {
  const env = { ADMIN_KV: makeKV({ failGet: true, failPut: true }) };
  assert.equal(await logFeedback(env, '1.2.3.4', { rating: 'bad', q: 'x' }), true);
});

// --- logFreeUsage (đường /api/chat-completions freeRoute) ---
await testA('logFreeUsage: KV throttle ⇒ resolve không ném (đo lường không hỏng lượt gọi AI)', async () => {
  const env = { ADMIN_KV: makeKV({ failGet: true, failPut: true }) };
  await assert.doesNotReject(() => logFreeUsage(env, '5.6.7.8', 200, 'z.ai'), 'logFreeUsage phải nuốt lỗi throttle');
});

await testA('logFreeUsage: KV khoẻ ⇒ đếm đúng cnt:free_calls/free_ok + dayagg + free:log; status lỗi ⇒ cnt:free_err', async () => {
  const okEnv = { ADMIN_KV: makeKV() };
  await logFreeUsage(okEnv, '5.6.7.8', 200, 'z.ai');
  assert.equal(okEnv.ADMIN_KV._m.get('cnt:free_calls'), '1');
  assert.equal(okEnv.ADMIN_KV._m.get('cnt:free_ok'), '1');
  assert.ok(!okEnv.ADMIN_KV._m.has('cnt:free_err'), 'status 200 không được đụng cnt:free_err');
  let agg = JSON.parse(okEnv.ADMIN_KV._m.get(dayKey));
  assert.equal(agg.free_calls, 1); assert.equal(agg.free_err, undefined);
  const errEnv = { ADMIN_KV: makeKV() };
  await logFreeUsage(errEnv, '5.6.7.8', 503, 'groq');
  assert.equal(errEnv.ADMIN_KV._m.get('cnt:free_err'), '1');
  agg = JSON.parse(errEnv.ADMIN_KV._m.get(dayKey));
  assert.equal(agg.free_err, 1);
  const log = JSON.parse(errEnv.ADMIN_KV._m.get('free:log'));
  assert.equal(log.length, 1); assert.equal(log[0].status, 503); assert.equal(log[0].backend, 'groq');
});

console.log(passed + ' test pass' + (process.exitCode ? ' — CÓ TEST FAIL' : ''));
