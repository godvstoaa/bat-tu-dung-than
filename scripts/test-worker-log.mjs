// Test log có cấu trúc worker (harden-worker-structured-log) — chạy: node scripts/test-worker-log.mjs
//   ① logErr/logInfo: MỘT dòng vật lý JSON {lvl,scope,msg,stack≤500,...extra}; stack cắt 500;
//   ② privacy scrub: token/sid/cookie/dob/apiKey/text… trong extra → '[redacted]', giá trị string cắt 200;
//   ③ an toàn: e phi-Error, extra circular, JSON.stringify hỏng → logErr KHÔNG ném, không chết luồng;
//   ④ dây nối catch (khớp kế hoạch): index top-catch, npc-chat guard DO, quan-room webSocketMessage
//      ('town-'+room + m.t), llm.js tryBackends(endpoint)/countLlm + KV degraded, admin.js 8 catch route
//      ('admin:'+path, strip prefix panel ẩn), functions/_proxy.js ('proxy:'+host);
//   ⑤ chạy thật với KV stub NÉM LỖI (mô phỏng KV degraded) → llmChat vẫn trả {ok:false,err:'llm_failed'}
//      và phát dòng JSON scope 'llm' — và với fetch stub ném lỗi → logErr kèm endpoint, KHÔNG kèm apiKey.
// KHÔNG cần mạng, KHÔNG deploy. Log thật của worker kiểm bằng `wrangler tail --format json` khi có lỗi prod.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { logErr, logInfo } from '../worker/log.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

let passed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('✓', name); }
  catch (e) { console.error('✗', name, '\n ', (e.stack || String(e)).split('\n').slice(0, 4).join('\n ')); process.exitCode = 1; }
};

// Bắt output console trong lúc test — mỗi phần tử là MỘT dòng vật lý stdout/stderr.
function captureConsole(fn) {
  const lines = [];
  const err0 = console.error, log0 = console.log;
  console.error = (...a) => lines.push(...a.map(String));
  console.log = (...a) => lines.push(...a.map(String));
  return Promise.resolve()
    .then(fn)
    .finally(() => { console.error = err0; console.log = log0; })
    .then(() => lines);
}
const parseJson = (line) => JSON.parse(line); // hỏng → assert throw (dòng phải là JSON hợp lệ)

await test('① logErr: một dòng JSON {lvl,scope,msg,stack≤500,...extra}, không xuống dòng vật lý', async () => {
  const big = new Error('nổ giữa chừng');
  big.stack = Array.from({ length: 40 }, (_, i) => '    at fn' + i + ' (worker/x.js:' + i + ':' + i + ')').join('\n'); // > 500 ký tự
  const lines = await captureConsole(() => logErr('town-3', big, { t: 'mv', route: '/ws/quan' }));
  assert.equal(lines.length, 1, 'đúng MỘT dòng');
  assert.ok(!lines[0].includes('\n'), 'không có ký tự xuống dòng vật lý (JSON escape)');
  const r = parseJson(lines[0]);
  assert.equal(r.lvl, 'error');
  assert.equal(r.scope, 'town-3');
  assert.equal(r.msg, 'nổ giữa chừng');
  assert.ok(r.stack.length <= 500, 'stack ≤ 500, thực tế ' + r.stack.length);
  assert.ok(r.stack.startsWith('    at fn0'), 'stack là đầu stack gốc');
  assert.equal(r.t, 'mv');
  assert.equal(r.route, '/ws/quan');
});

await test('② privacy scrub: token/sid/cookie/dob/apiKey/text/chat → [redacted]; string dài cắt 200', async () => {
  const lines = await captureConsole(() => logErr('npc-chat', new Error('x'), {
    route: '/api/npc/chat', token: 'SECRET_TOK', sid: 'SID123', cookie: 'c', dob: '1990-01-01',
    apiKey: 'K', userText: 'nội dung chat', chat: 'nội dung', ok: 'giữ lại', long: 'x'.repeat(500),
  }));
  const r = parseJson(lines[0]);
  for (const k of ['token', 'sid', 'cookie', 'dob', 'apiKey', 'userText', 'chat']) assert.equal(r[k], '[redacted]', k);
  assert.equal(r.route, '/api/npc/chat');
  assert.equal(r.ok, 'giữ lại');
  assert.ok(r.long.length <= 201, 'giá trị string cắt gọn, thực tế ' + r.long.length);
});

await test('② logInfo: {lvl:info,scope,msg,...extra} — sự kiện DO RPC fail-open / KV degraded', async () => {
  const lines = await captureConsole(() => logInfo('llm', 'kv_degraded', { at: 'countLlm.get', tag: 'npc' }));
  const r = parseJson(lines[0]);
  assert.equal(r.lvl, 'info');
  assert.equal(r.scope, 'llm');
  assert.equal(r.msg, 'kv_degraded');
  assert.equal(r.at, 'countLlm.get');
  assert.ok(!('stack' in r), 'logInfo không mang stack');
});

await test('③ an toàn: e là string / throw object bẹp / extra circular → không ném, vẫn JSON hợp lệ', async () => {
  const circ = {}; circ.self = circ;
  const lines = await captureConsole(() => {
    logErr('a', 'lỗi chuỗi trần');
    logErr('b', undefined, { k: 1 });
    logErr('c', { weird: true }, circ);
    logErr('d', new Error('ok'), undefined);
    logInfo('e', '', null);
  });
  assert.equal(lines.length, 5, 'mỗi gọi đúng một dòng, logErr không ném');
  const r0 = parseJson(lines[0]);
  assert.equal(r0.msg, 'lỗi chuỗi trần');
  const r2 = parseJson(lines[2]);
  assert.ok(String(r2.self).includes('[unserializable]') || typeof r2.self === 'string', 'circular thành chuỗi an toàn');
  const r3 = parseJson(lines[3]);
  assert.ok(!('stack' in r3) || typeof r3.stack === 'string');
});

await test('③ tệp log.js tự thân không ném khi console hỏng (console.error ném → nuốt)', async () => {
  const err0 = console.error;
  console.error = () => { throw new Error('console nổ'); };
  try { logErr('x', new Error('y')); assert.ok(true); } finally { console.error = err0; }
});

// ④ Dây nối — mỗi catch trong kế hoạch phải gọi logErr/logInfo đúng scope. Static vì index.js/quan-room.js
// import 'cloudflare:workers' (chỉ chạy trong workerd) — không import được trong node.
await test('④ dây nối: index.js top-catch → logErr(fetch,{route}); import log.js', () => {
  const s = read('worker/index.js');
  assert.ok(s.includes("import { logErr } from './log.js'"), 'index.js import log.js');
  assert.ok(s.includes("logErr('fetch', e, { route })"), 'top-catch phát logErr fetch + route');
  assert.ok(!s.includes("console.error('[worker] fetch_failed"), 'log text cũ đã thay bằng JSON');
});

await test('④ dây nối: npc-chat.js guard DO → logErr(npc-chat,{npc}) KHÔNG kèm text', () => {
  const s = read('worker/npc-chat.js');
  assert.ok(s.includes("import { logErr } from './log.js'"), 'npc-chat.js import log.js');
  const hits = [...s.matchAll(/logErr\('npc-chat'[^\n]*/g)].map((m) => m[0]);
  assert.ok(hits.length >= 2, 'econMemGet + econMemPut đều log, thực tế ' + hits.length);
  for (const h of hits) {
    assert.ok(h.includes('npc:'), 'scope kèm mã NPC');
    assert.ok(!/text|inp\.|b\.text|msgs/.test(h.slice(0, h.indexOf('logErr(')) ), 'không kèm nội dung chat');
  }
});

await test('④ dây nối: quan-room.js webSocketMessage catch → logErr(town-<room>,{t}) + import log.js', () => {
  const s = read('worker/quan-room.js');
  assert.ok(s.includes("import { logErr } from './log.js'"), 'quan-room.js import log.js (bắt buộc — wrapper gọi logErr)');
  assert.ok(/logErr\('town-' \+ room, e, \{ t: mt \}\)/.test(s), 'scope town-<room> + loại gói m.t');
  assert.ok(/deserializeAttachment\(\); if \(a && a\.room != null\) room = a\.room/.test(s), 'phòng phục hồi từ attachment');
  assert.ok(/P\.parseClient\(typeof data === 'string' \? data : ''\); if \(m && m\.t\) mt = m\.t/.test(s), 'loại gói phục hồi từ parseClient');
});

await test('④ dây nối: llm.js tryBackends(endpoint) + countLlm + KV degraded logInfo', () => {
  const s = read('worker/llm.js');
  assert.ok(s.includes("import { logErr, logInfo } from './log.js'"), 'llm.js import log.js');
  assert.ok(s.includes("logErr('llm', e, { endpoint: b.endpoint })"), 'tryBackends kèm endpoint');
  assert.ok(s.includes("logErr('llm', e, { at: 'countLlm', tag })"), 'countLlm catch log');
  assert.ok(s.includes("logInfo('llm', 'kv_degraded', { at: 'countLlm.get', tag })"), 'KV degraded phát logInfo');
  assert.ok(!/logErr\([^)]*apiKey/.test(s), 'KHÔNG kèm apiKey');
  assert.ok(!/logErr\([^)]*messages/.test(s), 'KHÔNG kèm messages (nội dung chat)');
});

await test('④ dây nối: admin.js 8 catch route → logErr(admin:<path>) strip prefix panel ẩn', () => {
  const s = read('worker/admin.js');
  assert.ok(s.includes("import { logErr } from './log.js'"), 'admin.js import log.js');
  for (const p of ['/api/event', '/api/feedback', '/api/log-error', '/api/stats', '/api/error-log', '/api/neo-stats', '/api/free-test', '/api/ai-config']) {
    assert.ok(s.includes("logErr('admin:" + p + "', e)"), 'thiếu catch route ' + p);
  }
  assert.ok(!/logErr\('admin:' \+ path/.test(s), 'scope dùng path tĩnh đã strip apDash — không lộ prefix panel ẩn');
});

await test('④ dây nối: functions/_proxy.js catch → logErr(proxy:<host>)', () => {
  const s = read('functions/_proxy.js');
  assert.ok(s.includes("import { logErr } from '../worker/log.js'"), '_proxy.js import worker/log.js');
  assert.ok(s.includes("logErr('proxy:' + host, err)"), 'catch proxy phát scope proxy:<host>');
});

// ⑤ Chạy thật: KV stub NÉM LỖI (KV degraded) → llmChat nuốt, trả llm_failed, phát dòng JSON scope 'llm'.
const throwingKV = {
  get: async () => { throw new Error('kv 429 throttled'); },
  put: async () => { throw new Error('kv 429 throttled'); },
};
await test('⑤ KV stub ném lỗi: llmChat không chết, phát logInfo kv_degraded + logErr countLlm', async () => {
  const { llmChat } = await import('../worker/llm.js');
  const lines = await captureConsole(() => llmChat({ ADMIN_KV: throwingKV }, [{ role: 'user', content: 'xin chào' }], { tag: 'npc' }));
  const r = await lines; // captureConsole trả promise
  const parsed = r.map(parseJson); // mọi dòng đều phải là JSON hợp lệ
  assert.ok(parsed.some((o) => o.lvl === 'info' && o.scope === 'llm' && o.msg === 'kv_degraded'), 'có kv_degraded');
  const errLine = parsed.find((o) => o.lvl === 'error' && o.scope === 'llm');
  assert.ok(errLine, 'có logErr scope llm');
  assert.equal(errLine.at, 'countLlm');
  assert.equal(errLine.tag, 'npc');
});

await test('⑤ fetch stub ném lỗi: tryBackends log endpoint, apiKey không lọt log', async () => {
  const { llmChat } = await import('../worker/llm.js');
  const mapKV = { m: new Map(), get: async (k) => (mapKV.m.has(k) ? mapKV.m.get(k) : null), put: async (k, v) => { mapKV.m.set(k, v); } };
  mapKV.m.set('ai:config', JSON.stringify({ zaiKey: 'TESTKEY_không_lọt_log' }));
  const f0 = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('mạng đứt'); };
  const lines = await captureConsole(() => llmChat({ ADMIN_KV: mapKV }, [{ role: 'user', content: 'hi' }], { tag: 'npc' }));
  try { globalThis.fetch = f0; } catch (e) { /* giữ */ }
  const parsed = (await lines).map(parseJson);
  const errLine = parsed.find((o) => o.lvl === 'error' && o.scope === 'llm' && o.endpoint);
  assert.ok(errLine, 'có logErr kèm endpoint');
  assert.ok(String(errLine.endpoint).includes('api.z.ai'), 'endpoint đúng backend z.ai, thực tế ' + errLine.endpoint);
  assert.ok(!(JSON.stringify(parsed).includes('TESTKEY_không_lọt_log')), 'apiKey KHÔNG xuất hiện trong log');
});

console.log(process.exitCode ? '\n✗ test-worker-log THẤT BẠI' : '\n✓ test-worker-log: ' + passed + ' test đạt');
