// Test vá lỗi npc-chat-unguarded-kv-do — ADMIN_KV / Economy DO ném lỗi phải KHÔNG chết lượt chat.
//   ① KV get throw ở hạn mức (npc-chat.js :36 cũ) → 200 ok, hạn mức mặc định {chat:0,biz:0} (open);
//   ② giá trị hạn mức hỏng ('not-json{{', 'null') → 200 ok, không ném;
//   ②b giá trị hạn mức hợp lệ → giữ nguyên hành vi cũ (left đúng theo số đã đếm);
//   ③ Economy DO memGet throw (:42 cũ) → 200 ok, trí nhớ mặc định {aff:0,ev:[]};
//   ④ cache hit + memPut throw (:47 cũ) → VẪN trả câu cached (hợp đồng phản hồi giữ nguyên);
//   ⑤ kvPut hạn mức throw (:68 cũ) → vẫn trả câu LLM + left đúng (đếm trong bộ nhớ);
//   ⑥ kvPut cache throw (:69 cũ) → vẫn trả câu LLM;
//   ⑦ memPut trí nhớ throw (:72 cũ) → vẫn trả câu LLM;
//   ⑧ route /api/npc/chat trong worker/index.js: handler ném lỗi → 503 JSON {ok:false,err:'error'} (không 500 trần);
//   ⑧b rate-limit 30/phút/IP vẫn hoạt động sau khi bọc guard.
// Chạy: node scripts/test-npc-chat-kv-guard.mjs (node thuần, KHÔNG cần mạng — LLM được giả lập trong file này)
// (mục ⑧/⑧b import worker/index.js cần 'cloudflare:workers' — builtin runtime Cloudflare — file TỰ stub qua
//  registerHooks như các test hardening anh em; nếu vẫn không nạp được → FAIL rõ ràng, không bỏ qua im lặng)
import assert from 'node:assert/strict';
import { handleNpcChat } from '../worker/npc-chat.js';
import * as NC from '../src/game/npc-chat-core.js';

let passed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('✓', name); }
  catch (e) { console.error('✗', name, '\n ', e.stack.split('\n').slice(0, 4).join('\n ')); process.exitCode = 1; }
};

const vnDay = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

// --- hạ tầng giả lập: KV throw đúng theo prefix; DO throw đúng theo get/put; LLM trả lời cứng ---
function mkKV({ throwGetPrefix = null, throwPutPrefix = null, seed = {} } = {}) {
  const m = new Map(Object.entries({ 'ai:config': JSON.stringify({ apiKey: 'test-key' }), ...seed }));
  return {
    _m: m,
    async get(k) { if (throwGetPrefix && k.startsWith(throwGetPrefix)) throw new Error('KV outage (giả lập)'); return m.has(k) ? m.get(k) : null; },
    async put(k, v) { if (throwPutPrefix && k.startsWith(throwPutPrefix)) throw new Error('KV outage (giả lập)'); m.set(k, String(v)); },
  };
}
function mkEcon({ throwGet = false, throwPut = false } = {}) {
  const m = new Map();
  const st = {
    async memGet(u, npc) { if (throwGet) throw new Error('DO down (giả lập)'); return m.get(`mem:${u}:${npc}`) || { aff: 0, ev: [], last: 0 }; },
    async memPut(u, npc, mem) { if (throwPut) throw new Error('DO down (giả lập)'); m.set(`mem:${u}:${npc}`, mem); return mem; },
  };
  return { idFromName: (n) => n, get: () => st, _m: m };
}
const accountsOk = { idFromName: (n) => n, get: () => ({ async sessionUid(sid) { return sid === 'sid-ok' ? 'uid-1' : null; } }) };
const accountsThrow = { idFromName: (n) => n, get: () => ({ async sessionUid() { throw new Error('DO Accounts down (giả lập)'); } }) };
const mkEnv = (kv, econ, acc = accountsOk) => ({ ADMIN_KV: kv, ACCOUNTS: acc, ECONOMY: econ });
const req = (text) => new Request('https://battu.god8.shop/api/npc/chat', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: 'hq_sid=sid-ok' },
  body: JSON.stringify({ npc: { id: 'bakergirl', name: 'Chị Bánh', role: 'tiệm bánh' }, text }),
});
const LLM_TEXT = '«Chào khách, cứ tự nhiên nhé»';
const realFetch = globalThis.fetch;
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: LLM_TEXT } }] }) });
try {
  // ① KV get throw ở hạn mức → open: 200 ok, hạn mức đọc như {chat:0,biz:0}
  await test('① KV get throw ở hạn mức → 200 ok, left = QUOTA-1 (open, không chết lượt)', async () => {
    const kv = mkKV({ throwGetPrefix: 'npcq:' }), env = mkEnv(kv, mkEcon());
    const res = await handleNpcChat(req('xin chào'), env);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.fallback, undefined, 'không rơi vào câu mẫu');
    assert.equal(body.left.chat, NC.QUOTA.chat - 1);
  });

  // ② giá trị hạn mức hỏng (JSON bẹp / 'null') → 200 ok, không ném
  await test('② giá trị hạn mức hỏng (JSON bẹp, "null") → 200 ok với mặc định', async () => {
    for (const bad of ['not-json{{', 'null']) {
      const qk = `npcq:uid-1:${vnDay()}`;
      const kv = mkKV({ seed: { [qk]: bad } }), env = mkEnv(kv, mkEcon());
      const res = await handleNpcChat(req('xin chào'), env);
      const body = await res.json();
      assert.equal(res.status, 200, 'status với giá trị ' + JSON.stringify(bad));
      assert.equal(body.ok, true, 'ok với giá trị ' + JSON.stringify(bad));
      assert.equal(body.left.chat, NC.QUOTA.chat - 1, 'left với giá trị ' + JSON.stringify(bad));
    }
  });

  // ②b giá trị hạn mức hợp lệ → hành vi cũ giữ nguyên
  await test('②b giá trị hạn mức hợp lệ → left đúng theo số đã đếm (không đổi hành vi)', async () => {
    const qk = `npcq:uid-1:${vnDay()}`;
    const kv = mkKV({ seed: { [qk]: '{"chat":5,"biz":0}' } }), env = mkEnv(kv, mkEcon());
    const body = await (await handleNpcChat(req('xin chào'), env)).json();
    assert.equal(body.left.chat, NC.QUOTA.chat - 6);
  });

  // ③ DO memGet throw → 200 ok
  await test('③ Economy DO memGet throw → 200 ok (trí nhớ rơi về mặc định)', async () => {
    const env = mkEnv(mkKV(), mkEcon({ throwGet: true }));
    const res = await handleNpcChat(req('xin chào'), env);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.ok, true);
    assert.equal(typeof body.text, 'string');
  });

  // ④ cache hit + memPut throw → vẫn trả câu cached
  await test('④ cache hit + memPut throw → vẫn trả câu cached (hợp đồng giữ nguyên)', async () => {
    const ck = NC.cacheKey('bakergirl', 'greet', 0);
    const kv = mkKV({ seed: { [ck]: '«Chào khách!»' } }), env = mkEnv(kv, mkEcon({ throwPut: true }));
    const res = await handleNpcChat(req('xin chào'), env);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.cached, true);
    assert.equal(body.text, '«Chào khách!»');
  });

  // ⑤ kvPut hạn mức throw → vẫn trả câu LLM + left đúng
  await test('⑤ kvPut hạn mức throw → vẫn trả câu LLM, left = QUOTA-1', async () => {
    const kv = mkKV({ throwPutPrefix: 'npcq:' }), env = mkEnv(kv, mkEcon());
    const res = await handleNpcChat(req('xin chào'), env);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.ok, true);
    assert.ok(String(body.text).includes('Chào khách'), 'câu LLM không bị mất');
    assert.equal(body.left.chat, NC.QUOTA.chat - 1);
  });

  // ⑥ kvPut cache throw → vẫn trả câu LLM
  await test('⑥ kvPut cache throw → vẫn trả câu LLM', async () => {
    const kv = mkKV({ throwPutPrefix: 'npcc:' }), env = mkEnv(kv, mkEcon());
    const body = await (await handleNpcChat(req('xin chào'), env)).json();
    assert.equal(body.ok, true);
    assert.ok(String(body.text).includes('Chào khách'));
    assert.equal(body.cached, undefined);
  });

  // ⑦ memPut trí nhớ throw (sau khi sinh câu) → vẫn trả câu LLM
  await test('⑦ memPut trí nhớ throw → vẫn trả câu LLM', async () => {
    const env = mkEnv(mkKV(), mkEcon({ throwPut: true }));
    const body = await (await handleNpcChat(req('xin chào'), env)).json();
    assert.equal(body.ok, true);
    assert.ok(String(body.text).includes('Chào khách'));
  });

  // kiểm chéo: đường thường vẫn đếm hạn mức qua KV (guard không phá hành vi vui)
  await test('⑧ đường thường: lượt 2 thấy hạn mức đã đếm từ lượt 1', async () => {
    const kv = mkKV(), env = mkEnv(kv, mkEcon());
    const b1 = await (await handleNpcChat(req('xin chào'), env)).json();
    const b2 = await (await handleNpcChat(req('mấy giờ mở cửa'), env)).json();
    assert.equal(b1.left.chat, NC.QUOTA.chat - 1);
    assert.equal(b2.left.chat, NC.QUOTA.chat - 2);
  });
} finally {
  globalThis.fetch = realFetch;
}

// --- ⑧ route worker/index.js: handler ném lỗi → 503 JSON ---
// worker/index.js re-export các Durable Object (import 'cloudflare:workers' — builtin runtime Cloudflare).
// Giống các test hardening anh em (test-kv-safe.mjs…): file TỰ stub 'cloudflare:workers' qua registerHooks
// → chạy node thuần được, KHÔNG cần `--import ./scripts/cf-mock-register.mjs`;
// nếu vẫn không nạp được → FAIL rõ ràng (exit≠0), KHÔNG BAO GIỜ bỏ qua im lặng.
import { registerHooks } from 'node:module';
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
let workerMod = null;
try { workerMod = await import('../worker/index.js'); }
catch (e) {
  console.error('✗ mục ⑧/⑧b: không nạp được worker/index.js trong Node thuần (' + (e.code || e.message) + ') — guard route (503 wrapper + rate-limit) CHƯA được kiểm → FAIL, không bỏ qua im lặng');
  process.exitCode = 1;
}
if (workerMod) {
  const w = workerMod.default;
  try {
    await test('⑧ handler ném lỗi (DO Accounts sập) → 503 JSON {ok:false,err:"error"}, không 500 trần', async () => {
      const kv = mkKV(), env = mkEnv(kv, mkEcon(), accountsThrow);
      const r = new Request('https://battu.god8.shop/api/npc/chat', { method: 'POST', headers: { Cookie: 'hq_sid=sid-ok' }, body: JSON.stringify({ npc: { id: 'bakergirl', name: 'Chị Bánh' }, text: 'xin chào' }) });
      const res = await w.fetch(r, env, {});
      const body = await res.json();
      assert.equal(res.status, 503);
      assert.equal(body.ok, false);
      assert.equal(body.err, 'error');
    });
    await test('⑧b rate-limit 30/phút/IP vẫn chặn sau khi bọc guard', async () => {
      const rlk = 'npcrl:unknown:' + Math.floor(Date.now() / 60000);
      const kv = mkKV({ seed: { [rlk]: '30' } }), env = mkEnv(kv, mkEcon());
      const r = new Request('https://battu.god8.shop/api/npc/chat', { method: 'POST', headers: { Cookie: 'hq_sid=sid-ok' }, body: JSON.stringify({ npc: { id: 'bakergirl', name: 'Chị Bánh' }, text: 'xin chào' }) });
      const res = await w.fetch(r, env, {});
      const body = await res.json();
      assert.equal(res.status, 429);
      assert.equal(body.ok, false);
      assert.equal(body.err, 'rate');
    });
  } finally {
    globalThis.fetch = realFetch;
  }
}

console.log(`${passed} test đã qua (scripts/test-npc-chat-kv-guard.mjs)`);
