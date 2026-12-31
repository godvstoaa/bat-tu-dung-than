// ============================================================================
//  TEST — WP4 (fix/ai-sai-2026-12-30): hai lỗi telemetry admin.js làm AI-log
//  im lặng / mất history (+ round-2 soát ngược):
//  T1 [ai-admin-log-throttle] /api/event, /api/feedback, /api/log-error dùng CHUNG bucket
//      'rl:<ip>:<phút>' (30/phút/IP) → phiên hỏi AI dày cạn bucket ⇒ log-error của AI bị 429
//      nuốt im. /api/log-error phải có bucket RIÊNG 'elrl:' — cap 30/phút/IP giữ nguyên.
//  T2 [ai-admin-log-salvage] JSON.parse blob 'events:log' văng → trước đây log=[] rồi put đè
//      ⇒ toàn bộ history mất. Phải lưu NGUYÊN VĂN blob hỏng vào 'events:log:broken:<ts>:<rand>'
//      (best-effort) trước khi ghi đè; hậu tố rand chống trùng khoá cùng ms [LOW-3].
//  T3 hồi quy merge: blob hợp lệ (mảng) + 1 event mới → merge đúng, KHÔNG sinh khoá broken.
//  T4 /api/log-error độc lập vẫn ghi 'err:*'; body >16KB vẫn 413 (contract không đổi).
//  T5 cap mỗi bucket giữ nguyên: elrl=30 ⇒ 429 (không nới limit).
//  T6 [MEDIUM r2] JSON HỢP LỆ nhưng KHÔNG phải mảng ({}, null, "x", 0) ⇒ cùng nhánh salvage,
//      /api/event vẫn 200 (trước vá: TypeError → 400 cho MỌI request, brick vĩnh viễn).
//  T7 [LOW-1 r2] put salvage ném lỗi ⇒ KHÔNG put đè events:log lần này (logWrite=false —
//      giữ blob cũ trong KV, lần sự kiện kế thử salvage lại).
//  T8 [MEDIUM r3-KPI] ai_chat source:'error' (Dừng/đổi lá/lỗi) phải tách khỏi «Tỉ lệ hoàn tất AI»:
//      1 câu hỏi + 3 ai_chat (1 ok, 2 error) ⇒ aiSuccessRate=100 (trước vá: cnt thô → 300) + field
//      MỚI engagement.aiErrors=2 (không đổi tên field cũ).
//  T9 [MEDIUM r3-latency] avg/P95 độ trễ AI chỉ tính lượt KHÔNG lỗi: 1×42000ms ok + 2 error
//      (3100/800ms) ⇒ avgMs=42000 (trước vá: 15300 — abort kéo avg xuống như AI nhanh lên).
//  T10 [LOW r3] salvage CÙNG blob 2 lần ⇒ đúng 1 khoá (tên theo hash nội dung 12 hex, không rand).
//  T11 [MEDIUM r4] aiSuccessRate dùng counter ALL-TIME cnt:ai_chat_ok (logEvent tăng khi ai_chat
//      source!=='error') — 4800/5000=96% không phụ thuộc blob 1500 (trước vá: tử số cửa sổ blob
//      chia mẫu số all-time → site chạy lâu rơi về 0%). T11b: counter chưa có (deploy lần đầu)
//      ⇒ null («—») thay vì 0%. totals giữ ai_chat thô + thêm ai_chat_ok.
//  T12 [LOW r4-UI] card «Giải Mệnh AI» dùng ai_chat_ok + đọc aiErrors (pill «lỗi: N») trong
//      HTML dashboard render thật (renderAdminDashboard).
//  [LOW-2 r2] minute tính tại call-time (không cache lúc nạp module) + assert tổng 2 bucket
//      phút liền kề — chống đỏ giả khi chạy vắt biên phút.
//  Điểm vào THẬT: fetch của worker (worker/index.js) qua loader stub 'cloudflare:workers',
//  ADMIN_KV giả thuần Map — không mạng, không hàm nội bộ. Nhân pattern test-worker-frontdoor-kv.mjs.
//  Chạy: node scripts/test-ai-admin-log.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// ---- Stub 'cloudflare:workers' (index.js re-export class DO — test không chạy DO) ----
// ---- Kèm stub 'functions/_proxy.js' CHỈ khi file thật thiếu trong worktree (worktree hụt checkout
//      làm test-worker-frontdoor-kv.mjs không nạp được worker — test này không đụng route /zai/* nên
//      makeProxy 503-stub là đủ; file thật có mặt thì nextResolve đi qua như thường). ----
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'cloudflare:workers') return { url: 'stub:cloudflare-workers', shortCircuit: true };
    if (specifier.endsWith('_proxy.js')) {
      try { return nextResolve(specifier, context); }
      catch (e) { return { url: 'stub:functions-proxy', shortCircuit: true }; }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'stub:cloudflare-workers') {
      return { format: 'module', source: 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true };
    }
    if (url === 'stub:functions-proxy') {
      return { format: 'module', source: 'export function makeProxy() { return async () => new Response("proxy stub (test)", { status: 503 }); }', shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const worker = (await import('../worker/index.js')).default;
const { renderAdminDashboard } = await import('../worker/admin-ui.js'); // [T12] HTML dashboard thật

const IP = '203.0.113.77';
const UA = 'Mozilla/5.0 (test) ai-admin-log';
// ADMIN_KV khỏe in-memory — expose store để test soi khoá (như kvOk test-worker-frontdoor-kv.mjs)
const kvOk = (preset = {}) => {
  const store = new Map(Object.entries(preset));
  return { get: async (k) => (store.has(k) ? store.get(k) : null), put: async (k, v, _o) => { store.set(k, String(v)); }, delete: async (k) => { store.delete(k); }, store, list: async () => ({ keys: [], list_complete: true }) };
};
// KV khỏe NHƯNG put ném lỗi ĐÚNG khoá salvage (events:log:broken*) — hết quota đúng lúc cứu blob [T7]
const kvSalvagePutThrow = (preset = {}) => {
  const base = kvOk(preset);
  return { get: base.get, put: async (k, v, o) => { if (k.startsWith('events:log:broken')) throw new Error('kv put 429 (salvage)'); return base.put(k, v, o); }, delete: base.delete, store: base.store };
};
const ASSETS_OK = () => ({ fetch: async () => new Response('<html>app</html>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }) });
const ACCOUNTS_STUB = { get: () => ({ sessionUid: async () => null, me: async () => ({}) }), idFromName: (n) => ({ n }) };
const envFor = (kv) => ({ ADMIN_KV: kv, ASSETS: ASSETS_OK(), ACCOUNTS: ACCOUNTS_STUB, ADMIN_TOKEN: 'tok-round3-1234567890' }); // token cho GET /admin/api/stats
const req = (path, init = {}) => new Request('https://battu.god8.shop' + path, { headers: { 'CF-Connecting-IP': IP, 'User-Agent': UA, 'Content-Type': 'application/json', 'X-Admin-Token': 'tok-round3-1234567890' }, ...init });
// [LOW-2] minute tính TẠI call-time (trước đây cache 1 lần lúc nạp module → vắt biên phút ~2% đỏ giả)
const minuteAt = () => Math.floor(Date.now() / 60000);
const rlKeyAt = (m) => 'rl:' + IP + ':' + m;
const elrlKeyAt = (m) => 'elrl:' + IP + ':' + m;
const sumBucket = (kv, fmt, m0) => parseInt(kv.store.get(fmt(m0)) || '0', 10) + parseInt(kv.store.get(fmt(m0 + 1)) || '0', 10);
// [LOW-3] khoá salvage theo HASH NỘI DUNG 12 hex (SHA-256, đầu) — cùng blob ⇒ cùng khoá [r3]
const brokenKeys = (store) => [...store.keys()].filter((k) => /^events:log:broken:[0-9a-f]{12}$/.test(k));
// GET /admin/api/stats?nocache=1 qua worker.fetch thật — token auth bằng env.ADMIN_TOKEN
const getStats = async (kv) => {
  const res = await worker.fetch(req('/admin/api/stats?nocache=1', { method: 'GET' }), envFor(kv), null);
  assert.equal(res.status, 200, 'stats phải 200, thực tế ' + res.status);
  return JSON.parse(await res.text());
};

let passed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('✓', name); }
  catch (e) { process.exitCode = 1; console.log('✗', name, '—', e.message); }
};

// ===== T1: 30 /api/event cạn bucket chung ⇒ /api/log-error vẫn phải 200 + ghi err:* =====
await test('T1: 30 POST /api/event cùng phút từ 1 IP ⇒ cả 30 đều 200 (trần 30 giữ nguyên)', async () => {
  const kv = kvOk();
  const m0 = minuteAt();
  for (let i = 0; i < 30; i++) {
    const res = await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'visit', data: { ref: 't1-' + i } }) }), envFor(kv), null);
    assert.equal(res.status, 200, 'event #' + (i + 1) + ' phải 200 (chưa tới trần), thực tế ' + res.status);
  }
  assert.equal(sumBucket(kv, rlKeyAt, m0), 30, 'bucket chung rl: (tổng 2 phút liền kề) phải đầy đúng 30 (bằng chứng shared-bucket)');
});
await test('T1: sau 30 event ⇒ POST /api/log-error cùng IP phải 200 + có khoá err:* (trước vá: 429 nuốt im)', async () => {
  const kv = kvOk();
  for (let i = 0; i < 30; i++) await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'visit', data: { ref: 't1b-' + i } }) }), envFor(kv), null);
  const res = await worker.fetch(req('/api/log-error', { method: 'POST', body: JSON.stringify({ msg: 'AI luận sai cung tài bạch', where: 'chat' }) }), envFor(kv), null);
  const body = await res.json();
  assert.equal(res.status, 200, 'log-error phải 200 (bucket riêng, không bị event cạn), thực tế ' + res.status);
  assert.equal(body.ok, true);
  const errKeys = [...kv.store.keys()].filter((k) => k.startsWith('err:'));
  assert.equal(errKeys.length, 1, 'KV phải có đúng 1 khoá err:* (trước vá: 0 vì 429)');
});

// ===== T2: blob events:log hỏng ⇒ salvage NGUYÊN VĂN vào events:log:broken:<ts>:<rand> trước khi put đè =====
await test('T2: events:log JSON hỏng ⇒ sinh đúng 1 khoá events:log:broken:<ts>:<rand> mang NGUYÊN VĂN blob cũ', async () => {
  const broken = '[{"ts":"2026-01-01'; // blob cắt cụt — mô phỏng blob ~1,5MB bị parse văng
  const kv = kvOk({ 'events:log': broken });
  const res = await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'visit', data: { ref: 't2' } }) }), envFor(kv), null);
  assert.equal(res.status, 200);
  const bk = brokenKeys(kv.store);
  assert.equal(bk.length, 1, 'phải có đúng 1 khoá salvage CÓ HẬU TỐ rand, thực tế ' + JSON.stringify([...kv.store.keys()]));
  assert.equal(kv.store.get(bk[0]), broken, 'khoá salvage phải mang NGUYÊN VĂN chuỗi hỏng (chưa từng sửa)');
});
await test('T2: events:log mới parse được, chứa sự kiện vừa gửi (nhánh self-heal giữ nguyên)', async () => {
  const kv = kvOk({ 'events:log': '[{"ts":"2026-01-01' });
  await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'visit', data: { ref: 't2b' } }) }), envFor(kv), null);
  const log = JSON.parse(kv.store.get('events:log'));
  assert.equal(log.length, 1);
  assert.equal(log[0].type, 'visit');
  assert.equal(log[0].data.ref, 't2b');
});

// ===== T3 hồi quy (xanh cả trước lẫn sau): blob hợp lệ ⇒ merge, KHÔNG sinh khoá broken =====
await test('T3: blob hợp lệ + 1 event mới ⇒ merge đúng (mới nhất đầu, giữ 2 event cũ), không có khoá broken', async () => {
  const oldLog = JSON.stringify([
    { ts: 1, type: 'visit', ip: '9.9.9.9', data: {} },
    { ts: 2, type: 'ai_question', ip: '8.8.8.8', data: { q: 'old' } },
  ]);
  const kv = kvOk({ 'events:log': oldLog });
  const res = await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'ai_question', data: { q: 'mới' } }) }), envFor(kv), null);
  assert.equal(res.status, 200);
  const log = JSON.parse(kv.store.get('events:log'));
  assert.equal(log.length, 3, 'merge phải giữ 2 event cũ + thêm 1 mới');
  assert.equal(log[0].type, 'ai_question');
  assert.equal(log[0].data.q, 'mới');
  assert.equal(log[1].ip, '9.9.9.9');
  assert.equal(log[2].data.q, 'old');
  assert.equal(brokenKeys(kv.store).length, 0, 'blob khỏe KHÔNG được sinh khoá events:log:broken:*');
  assert.equal([...kv.store.keys()].filter((k) => k.includes('broken')).length, 0, 'không khoá broken nào ở bất kỳ dạng tên');
});

// ===== T4: log-error độc lập + contract 413 giữ nguyên =====
await test('T4: /api/log-error độc lập (không event trước) ⇒ 200 {ok:true,id} + entry err:* có ip+ts', async () => {
  const kv = kvOk();
  const res = await worker.fetch(req('/api/log-error', { method: 'POST', body: JSON.stringify({ msg: 'lỗi độc lập', stack: 'E1' }) }), envFor(kv), null);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.ok, true);
  assert.ok(body.id && body.id.startsWith('err:'), 'id phải giữ dạng err:<ts>:<rand>');
  const entry = JSON.parse(kv.store.get(body.id));
  assert.equal(entry.msg, 'lỗi độc lập');
  assert.equal(entry.ip, IP);
  assert.ok(entry.ts, 'entry phải có ts ISO');
});
await test('T4: body log-error >16KB ⇒ 413 như cũ, KHÔNG ghi err:*', async () => {
  const kv = kvOk();
  const res = await worker.fetch(req('/api/log-error', { method: 'POST', body: JSON.stringify({ msg: 'x'.repeat(17 * 1024) }) }), envFor(kv), null);
  assert.equal(res.status, 413);
  assert.equal([...kv.store.keys()].filter((k) => k.startsWith('err:')).length, 0, '413 không được ghi khoá err:*');
});

// ===== T5: cap 30/phút/IP của bucket RIÊNG log-error giữ nguyên (không nới limit) =====
await test('T5: elrl=30 (bucket riêng đầy) ⇒ /api/log-error 429 err rate_limited (cap giữ nguyên)', async () => {
  const m0 = minuteAt();
  const kv = kvOk({ [elrlKeyAt(m0)]: '30', [elrlKeyAt(m0 + 1)]: '30' }); // seed cả 2 phút liền kề — chống vắt biên [LOW-2]
  const res = await worker.fetch(req('/api/log-error', { method: 'POST', body: JSON.stringify({ msg: 'x' }) }), envFor(kv), null);
  assert.equal(res.status, 429);
  assert.equal(JSON.parse(await res.text()).err, 'rate_limited');
});

// ===== T6 [MEDIUM round-2]: JSON HỢP LỆ nhưng KHÔNG phải mảng ⇒ cùng nhánh salvage, không 400-brick =====
for (const [label, seed] of [['{}', '{}'], ['null', 'null'], ['"x"', '"x"'], ['0', '0']]) {
  await test('T6: events:log=' + label + ' (JSON hợp lệ, không phải mảng) ⇒ 200 + salvage nguyên văn (trước vá: 400 mọi request)', async () => {
    const kv = kvOk({ 'events:log': seed });
    const res = await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'visit', data: { ref: 't6' } }) }), envFor(kv), null);
    assert.equal(res.status, 200, '/api/event phải 200 (trước vá: log.some/unshift TypeError → 400, brick vĩnh viễn), thực tế ' + res.status);
    const bk = brokenKeys(kv.store);
    assert.equal(bk.length, 1, 'phải có đúng 1 khoá events:log:broken:<ts>:<rand>, thực tế ' + JSON.stringify([...kv.store.keys()]));
    assert.equal(kv.store.get(bk[0]), seed, 'khoá salvage phải mang NGUYÊN VĂN blob không-phải-mảng');
    const log = JSON.parse(kv.store.get('events:log'));
    assert.equal(log.length, 1, 'events:log mới phải parse được, chứa đúng 1 sự kiện');
    assert.equal(log[0].type, 'visit');
    assert.equal(log[0].data.ref, 't6');
  });
}

// ===== T7 [LOW-1 round-2]: put salvage ném lỗi ⇒ KHÔNG put đè events:log (giữ blob cũ cho lần kế) =====
await test('T7: KV put ném lỗi đúng khoá salvage ⇒ events:log còn NGUYÊN VĂN blob hỏng (0 lần put đè)', async () => {
  const broken = '[{"ts":"2026-01-01';
  const kv = kvSalvagePutThrow({ 'events:log': broken });
  const res = await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'visit', data: { ref: 't7' } }) }), envFor(kv), null);
  assert.equal(res.status, 200);
  assert.equal(kv.store.get('events:log'), broken, 'salvage put fail ⇒ KHÔNG được put đè events:log (mất trắng) — phải giữ blob cũ như nhánh get-fail');
  assert.equal(brokenKeys(kv.store).length, 0, 'salvage put fail ⇒ không có khoá broken lưu dở');
});

// ===== T8 [MEDIUM r3-KPI]: ai_chat source:error tách khỏi tỉ lệ hoàn tất + field aiErrors mới =====
await test('T8: 1 câu hỏi + 3 ai_chat (1 ok, 2 error) ⇒ aiSuccessRate=100 (không 300) + aiErrors=2', async () => {
  const kv = kvOk();
  await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'ai_question', data: { q: 't8 câu hỏi' } }) }), envFor(kv), null);
  await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'ai_chat', data: { q: 't8', response: 'trả lời đủ', source: 'free', durationMs: 42000 } }) }), envFor(kv), null);
  for (const ms of [3100, 800]) await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'ai_chat', data: { q: 't8', source: 'error', reason: 'stop', durationMs: ms } }) }), envFor(kv), null);
  const j = await getStats(kv);
  assert.equal(j.engagement.aiSuccessRate, 100, 'tỉ lệ hoàn tất chỉ tính ai_chat KHÔNG lỗi (1/1=100%; trước vá: cnt thô 3/1=300), thực tế ' + j.engagement.aiSuccessRate);
  assert.equal(j.engagement.aiErrors, 2, 'field MỚI aiErrors = 2 lượt source:error trong cửa sổ, thực tế ' + j.engagement.aiErrors);
  assert.equal(j.totals.ai_chat, 3, 'totals.ai_chat CŨ GIỮ NGUYÊN (đếm thô mọi nguồn — không đổi field cũ)');
});

// ===== T9 [MEDIUM r3-latency]: avg/P95 độ trễ chỉ tính lượt KHÔNG lỗi =====
await test('T9: 1 thành công 42000ms + 2 error 3100/800ms ⇒ aiLatency.avgMs=42000 (không trộn abort)', async () => {
  const kv = kvOk();
  await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'ai_chat', data: { q: 't9', response: 'ok', source: 'free', durationMs: 42000 } }) }), envFor(kv), null);
  for (const ms of [3100, 800]) await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'ai_chat', data: { q: 't9', source: 'error', durationMs: ms } }) }), envFor(kv), null);
  const j = await getStats(kv);
  assert.ok(j.aiLatency, 'aiLatency phải có (lượt success có durationMs)');
  assert.equal(j.aiLatency.avgMs, 42000, 'avg chỉ tính lượt không lỗi (trước vá: (42000+3100+800)/3=15300), thực tế ' + j.aiLatency.avgMs);
  assert.equal(j.aiLatency.count, 1, 'count chỉ đếm lượt không lỗi, thực tế ' + j.aiLatency.count);
  assert.equal(j.aiLatency.maxMs, 42000);
});

// ===== T10 [LOW r3]: salvage CÙNG blob 2 lần ⇒ đúng 1 khoá (hash nội dung thay ts:rand) =====
await test('T10: salvage cùng blob 2 lần ⇒ đúng 1 khoá events:log:broken:<hash12> (không nhân bản)', async () => {
  const broken = '[{"ts":"2026-01-01';
  const kv = kvOk({ 'events:log': broken });
  await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'visit', data: { ref: 't10a' } }) }), envFor(kv), null);
  kv.store.set('events:log', broken); // blob hỏng lại xuất hiện (mô phỏng 2 instance salvage đồng thời)
  await worker.fetch(req('/api/event', { method: 'POST', body: JSON.stringify({ type: 'visit', data: { ref: 't10b' } }) }), envFor(kv), null);
  const bk = brokenKeys(kv.store);
  assert.equal(bk.length, 1, 'cùng blob phải cùng 1 khoá salvage (hash nội dung), thực tế ' + JSON.stringify(bk));
  assert.equal(kv.store.get(bk[0]), broken, 'khoá salvage giữ nguyên văn blob');
});

// ===== T11 [MEDIUM r4]: aiSuccessRate dùng counter all-time cnt:ai_chat_ok — không phụ thuộc blob =====
await test('T11: cnt:ai_question=5000, cnt:ai_chat_ok=4800, blob 3 sự kiện ⇒ aiSuccessRate=96 + totals.ai_chat_ok', async () => {
  const kv = kvOk({
    'cnt:ai_question': '5000',
    'cnt:ai_chat_ok': '4800',
    'events:log': JSON.stringify([
      { ts: Date.now(), type: 'visit', ip: IP, data: {} },
      { ts: Date.now(), type: 'visit', ip: IP, data: {} },
      { ts: Date.now(), type: 'visit', ip: IP, data: {} },
    ]),
  });
  const j = await getStats(kv);
  assert.equal(j.totals.ai_chat_ok, 4800, 'totals phải có field MỚI ai_chat_ok đọc counter all-time, thực tế ' + j.totals.ai_chat_ok);
  assert.equal(j.engagement.aiSuccessRate, 96, 'rate = ai_chat_ok/ai_question (4800/5000=96%; trước vá: tử số cửa sổ blob → 0%), thực tế ' + j.engagement.aiSuccessRate);
});
await test('T11b: counter cnt:ai_chat_ok CHƯA tồn tại (deploy lần đầu) ⇒ aiSuccessRate=null («—») không 0%', async () => {
  const kv = kvOk({ 'cnt:ai_question': '5' });
  const j = await getStats(kv);
  assert.equal(j.engagement.aiSuccessRate, null, 'counter chưa có ⇒ null (hiển thị «—»), thực tế ' + j.engagement.aiSuccessRate);
});

// ===== T12 [LOW r4-UI]: card «Giải Mệnh AI» dùng ai_chat_ok + aiErrors trong HTML render thật =====
await test('T12: renderAdminDashboard dùng ai_chat_ok (hoàn tất đã lọc lỗi) + đọc aiErrors (pill lỗi: N)', async () => {
  const res = renderAdminDashboard('/admin');
  const html = await res.text(); // renderAdminDashboard trả Response
  assert.ok(html.includes('ai_chat_ok'), 'card Giải Mệnh AI phải dùng t.ai_chat_ok (trước vá: t.ai_chat thô cạnh tỉ lệ đã lọc → đọc «5 / 4»)');
  assert.ok(html.includes('aiErrors'), 'dashboard phải đọc eng.aiErrors cho pill/phụ đề «lỗi: N»');
});

// ===== [CHIPFIX MỤC 2 31/12] /api/neo-stats: KPI redFlag/conflicts/conflictTypes phải theo
// neoConflictsHard như ⚠ user thấy (main.js _neoDisp: hasRedFlag = hard.some(severity==='critical'),
// đếm theo HARD); sự kiện CŨ (không có neoConflictsHard) giữ nguyên logic cũ. Seed events:log
// TRỰC TIẾP KV (neo-stats đọc thẳng KV, không qua rate limit). =====
const neoStats = async (kv) => {
  const res = await worker.fetch(req('/admin/api/neo-stats', { method: 'GET' }), envFor(kv), null);
  assert.equal(res.status, 200, 'neo-stats phải 200, thực tế ' + res.status);
  return JSON.parse(await res.text());
};
const CC = (type, severity) => ({ type, said: 'x', brief: 'y', severity });
const evNeo = (d) => ({ ts: Date.now(), type: 'ai_chat', ip: IP, data: Object.assign({ q: 'q neo', source: 'ai', neoScore: 80, neoChecked: 5 }, d) });

await test('T13a [chipfix]: sự kiện MỚI neoConflictsHard=[] + neoConflictsSoft=[1 conflict] + neoHasRedFlag=true ⇒ redFlagCount=0, conflictTypes rỗng, không vào recentConflicts (trước vá: redFlag=1 + đếm từ neoConflicts thô)', async () => {
  const softC = CC('vuongsuyContradict', 'critical');
  const kv = kvOk({ 'events:log': JSON.stringify([evNeo({ neoConflictsHard: [], neoConflictsSoft: [softC], neoConflicts: [softC], neoHasRedFlag: true })]) });
  const j = await neoStats(kv);
  assert.equal(j.totalScored, 1, 'sự kiện mới vẫn được chấm (neoScore có)');
  assert.equal(j.redFlagCount, 0, 'hard rỗng ⇒ redFlag=false DÙ neoHasRedFlag=true cũ (trước vá: 1) — thực tế ' + j.redFlagCount);
  assert.deepEqual(Object.keys(j.conflictTypes), [], 'conflictTypes phải tính từ HARD (trước vá: từ neoConflicts thô → vuongsuyContradict)');
  assert.equal(j.recentConflicts.length, 0, 'không conflict hard ⇒ không vào recentConflicts');
});

await test('T13b [chipfix]: hard=[canChiWrong critical] + soft=[1] ⇒ redFlagCount=1, conflictTypes={canChiWrong:1} (không đếm soft), recentConflicts mang softConflicts=1', async () => {
  const hardC = CC('canChiWrong', 'critical');
  const softC = CC('vuongsuyContradict', 'critical');
  const kv = kvOk({ 'events:log': JSON.stringify([evNeo({ neoConflictsHard: [hardC], neoConflictsSoft: [softC], neoConflicts: [hardC, softC], neoHasRedFlag: true })]) });
  const j = await neoStats(kv);
  assert.equal(j.redFlagCount, 1, 'hard có critical ⇒ redFlag=true (cùng luật _neoDisp)');
  assert.deepEqual(j.conflictTypes, { canChiWrong: 1 }, 'conflictTypes từ HARD — thực tế ' + JSON.stringify(j.conflictTypes));
  assert.equal(j.recentConflicts.length, 1, 'có conflict hard ⇒ vào recentConflicts');
  assert.equal(j.recentConflicts[0].conflicts.length, 1, 'mảng conflicts của entry = HARD (trước vá: 2 phần tử thô)');
  assert.equal(j.recentConflicts[0].softConflicts, 1, 'field MỚI softConflicts = số soft (không vỡ UI — UI không đọc field này)');
});

await test('T13c [chipfix]: hard chỉ có severity high (không critical) ⇒ redFlag=false dù conflicts=1 (đúng luật hasRedFlag của chip)', async () => {
  const hardHigh = CC('wxPct', 'high');
  const kv = kvOk({ 'events:log': JSON.stringify([evNeo({ neoConflictsHard: [hardHigh], neoConflictsSoft: [], neoConflicts: [hardHigh], neoHasRedFlag: false })]) });
  const j = await neoStats(kv);
  assert.equal(j.redFlagCount, 0, 'không critical ⇒ không redFlag — thực tế ' + j.redFlagCount);
  assert.deepEqual(j.conflictTypes, { wxPct: 1 });
  assert.equal(j.recentConflicts.length, 1, 'vẫn vào recentConflicts vì có conflict hard');
});

await test('T13d [chipfix]: sự kiện CŨ chỉ có neoHasRedFlag/neoConflicts (không neoConflictsHard) ⇒ logic cũ nguyên vẹn: redFlag=neoHasRedFlag, conflictTypes từ neoConflicts', async () => {
  const c1 = CC('canChiWrong', 'critical');
  const c2 = CC('yearWrong', 'high');
  const kv = kvOk({ 'events:log': JSON.stringify([evNeo({ neoHasRedFlag: true, neoConflicts: [c1, c2] })]) });
  const j = await neoStats(kv);
  assert.equal(j.redFlagCount, 1, 'sự kiện cũ: redFlag theo neoHasRedFlag như trước');
  assert.deepEqual(j.conflictTypes, { canChiWrong: 1, yearWrong: 1 }, 'sự kiện cũ: đếm từ neoConflicts thô như trước — thực tế ' + JSON.stringify(j.conflictTypes));
  assert.equal(j.recentConflicts[0].conflicts.length, 2);
  assert.equal('softConflicts' in j.recentConflicts[0], false, 'sự kiện cũ không có field softConflicts');
});

await test('T13e [chipfix]: hỗn hợp 3 sự kiện (mới hard rỗng / cũ redFlag=true / mới critical) ⇒ redFlagCount=2, conflictTypes gộp đúng theo từng loại sự kiện', async () => {
  const hardC = CC('canChiWrong', 'critical');
  const softC = CC('vuongsuyContradict', 'critical');
  const oldC1 = CC('dungContradict', 'critical');
  const oldC2 = CC('yearWrong', 'high');
  const log = [
    evNeo({ neoConflictsHard: [], neoConflictsSoft: [softC], neoConflicts: [softC], neoHasRedFlag: true }), // mới, hard rỗng → không redFlag
    evNeo({ neoHasRedFlag: true, neoConflicts: [oldC1, oldC2] }), // cũ → theo neoHasRedFlag
    evNeo({ neoConflictsHard: [hardC], neoConflictsSoft: [], neoConflicts: [hardC], neoHasRedFlag: true }), // mới critical → redFlag
  ];
  const kv = kvOk({ 'events:log': JSON.stringify(log) });
  const j = await neoStats(kv);
  assert.equal(j.totalScored, 3);
  assert.equal(j.redFlagCount, 2, 'mới-rỗng=false + cũ=true + mới-critical=true ⇒ 2 — thực tế ' + j.redFlagCount);
  assert.deepEqual(j.conflictTypes, { canChiWrong: 1, dungContradict: 1, yearWrong: 1 }, 'mới: từ hard; cũ: từ neoConflicts — thực tế ' + JSON.stringify(j.conflictTypes));
});

console.log(`\nai-admin-log — ${passed} test đạt${process.exitCode ? ' — CÓ LỖI' : ''}.`);
