// Test offline cho lưới an toàn CUỐI của worker (harden-fetch-top-catch — worker/index.js):
//   một throw không ai bắt trong fetch phải → 503 JSON {ok:false, err:'retry'} + Retry-After: 2
//   (không còn 500 opaque Error 1101), log MỘT dòng route + msg + dòng đầu stack; mọi
//   guard/rate-limit và đường thành công giữ nguyên (wrapper không đụng chúng).
//   Phân tầng 3 lớp được kiểm chứng cùng lúc:
//     lớp 1 kv-safe (worker/kv-safe.js): KV thoảng → như KV miss, không chạm lưới cuối;
//     lớp 2 spa-fallback-guard (worker/index.js › spaUnavailable): ASSETS chết → 503 HTML
//       Retry-After: 30 xử lý TRƯỚC lưới cuối;
//     lớp 3 harden-fetch-top-catch (export ›fetch): mọi throw còn lại → 503 JSON retry.
// Chạy: node scripts/test-worker-fetch-catch.mjs  (không cần mạng, không cần wrangler)
// worker/index.js re-export các DO (quan-room/economy/...) import 'cloudflare:workers' —
// Node không hiểu scheme này → cắm hook resolve/load thay bằng base class rỗng (không khởi tạo DO nào).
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
const worker = (await import('../worker/index.js')).default;

const ok = (cond, msg) => { console.log(`${cond ? '✓' : '✗'} ${msg}`); if (!cond) process.exitCode = 1; };
const req = (path, init = {}) => new Request('https://battu.god8.shop' + path, init);
const UA = { 'User-Agent': 'Mozilla/5.0 test' };
const retryShape = (res) => res && res.status === 503
  && (res.headers.get('Content-Type') || '').includes('application/json')
  && res.headers.get('Retry-After') === '2';
const retryBody = async (res) => { const b = await res.json(); return b && b.ok === false && b.err === 'retry'; };

// Bắt log để kiểm chứng đúng MỘT dòng có ngữ cảnh (khớp harden-worker-structured-log)
let logs = [];
const catchLogs = async (fn) => {
  const orig = console.error; logs = [];
  console.error = (...a) => logs.push(a.map(String).join(' '));
  try { return await fn(); } finally { console.error = orig; }
};

// === 1) Lớp 3: Upgrade /ws/quan, QUAN DO fetch throw → 503 JSON thay vì 500 opaque ===
{
  const env = { QUAN: { idFromName: (n) => n, get: () => ({ fetch: async () => { throw new Error('DO boom'); } }) } };
  const res = await catchLogs(() => worker.fetch(req('/ws/quan?room=3', { headers: { ...UA, Upgrade: 'websocket' } }), env, {}));
  ok(retryShape(res) && await retryBody(res), 'lớp 3: upgrade QUAN DO throw → 503 JSON {ok:false, err:"retry"} + Retry-After: 2 (không 500)');
  const rec = logs.length === 1 && !logs[0].includes('\n') ? JSON.parse(logs[0]) : null;
  ok(rec && rec.lvl === 'error' && rec.scope === 'fetch' && rec.route === '/ws/quan'
    && rec.msg === 'DO boom' && typeof rec.stack === 'string' && rec.stack.includes('at ') && rec.stack.length <= 500,
    'lớp 3: log ĐÚNG MỘT dòng JSON {lvl:error, scope:fetch, msg, stack≤500 có "at ", route:/ws/quan} (khớp harden-worker-structured-log)');
}

// === 2) Lớp 3: bug nổ ngay đầu thân fetch (env bị lỗi khi đọc thuộc tính) trên đường API → 503 JSON ===
{
  const poisoned = new Proxy({}, { get() { throw new Error('env poisoned'); } });
  const res = await catchLogs(() => worker.fetch(req('/api/save', { headers: UA }), poisoned, {}));
  ok(retryShape(res) && await retryBody(res), 'lớp 3: throw không ai bắt trên /api/save → 503 JSON retry (client đọc được err, không phải 500 HTML)');
  const rec2 = logs.length === 1 && !logs[0].includes('\n') ? JSON.parse(logs[0]) : null;
  ok(rec2 && rec2.scope === 'fetch' && rec2.route === '/api/save' && rec2.msg === 'env poisoned',
    'lớp 3: log một dòng JSON có route=/api/save + msg (đường API lỗi → dấu vết tra được theo scope/route)');
}

// === 3) Lớp 2 đứng TRƯỚC lưới cuối: ASSETS chết trên trang HTML → 503 trang bảo trì, KHÔNG log lớp 3 ===
{
  const env = { ASSETS: { fetch: async () => { throw new Error('ASSETS down'); } } };
  const res = await catchLogs(() => worker.fetch(req('/game.html', { headers: UA }), env, {}));
  const html = await res.text();
  ok(res.status === 503 && (res.headers.get('Content-Type') || '').includes('text/html')
    && res.headers.get('Retry-After') === '30' && html.includes('Bảo trì'),
    'lớp 2 spa-fallback-guard: ASSETS chết → 503 HTML «Bảo trì» + Retry-After: 30 (xử lý trước lưới cuối)');
  ok(logs.length === 0, 'lớp 2 xử lý xong → KHÔNG rơi lớp 3 (không log [worker] fetch_failed)');
}

// === 4) Guard /ws/quan giữ nguyên (wrapper không đụng đường thành công/guard) ===
{
  const pass = new Response('ws-pass', { headers: { 'Content-Type': 'text/plain' } }); // 101 không dựng được trong Node — kiểm chứng passthrough bằng identity
  const env = { QUAN: { idFromName: (n) => n, get: () => ({ fetch: async () => pass }) } };
  const res = await worker.fetch(req('/ws/quan', { headers: { ...UA, Upgrade: 'websocket' } }), env, {});
  ok(res === pass && (await res.text()) === 'ws-pass', 'upgrade QUAN thành công → response DO trả nguyên vẹn (passthrough, không bọc lại)');
  let r = await worker.fetch(req('/ws/quan', { headers: UA }), env, {});
  ok(r.status === 426, 'guard giữ nguyên: thiếu Upgrade → 426');
  r = await worker.fetch(req('/ws/quan', { headers: { ...UA, Upgrade: 'websocket', Origin: 'https://evil.example' } }), env, {});
  ok(r.status === 403, 'guard giữ nguyên: origin lạ → 403');
  r = await worker.fetch(req('/ws/quan', { headers: { ...UA, Upgrade: 'websocket' } }), {}, {});
  ok(r.status === 503 && (await r.text()) === 'MMO chưa bật', 'guard giữ nguyên: không có binding QUAN → 503 «MMO chưa bật»');
}

// === 5) Guard cũ giữ nguyên qua wrapper: scraper 403, rate-limit 429 ===
{
  let r = await worker.fetch(req('/game.html', { headers: { 'User-Agent': 'scrapy/2.5' } }), {}, {});
  ok(r.status === 403, 'guard giữ nguyên: UA scraper → 403');
  r = await worker.fetch(req('/game.html', { headers: UA }), { ADMIN_KV: { get: async () => '120', put: async () => {} } }, {});
  ok(r.status === 429 && r.headers.get('Retry-After') === '60', 'guard giữ nguyên: rate-limit ≥120 → 429 + Retry-After: 60');
}

// === 6) Lớp 1 KHÔNG chạm lưới cuối: KV chết thật → im lặng như miss, request chạy tới 200 ===
{
  const env = { ADMIN_KV: { get: async () => { throw new Error('KV down'); }, put: async () => { throw new Error('KV down'); } }, ASSETS: { fetch: async () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }) } };
  const res = await catchLogs(() => worker.fetch(req('/game.html', { headers: UA }), env, {}));
  ok(res.status === 200 && logs.length === 0, 'lớp 1 kv-safe: KV chết thật → như miss → 200 thành công, KHÔNG rơi lớp 3, không log');
}

// === 7) Đường thành công giữ nguyên: HTML trả về + security headers như trước ===
{
  const env = { ASSETS: { fetch: async () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }) } };
  const res = await worker.fetch(req('/', { headers: UA }), env, {});
  ok(res.status === 200 && res.headers.get('Strict-Transport-Security') === 'max-age=31536000; includeSubDomains',
    'đường thành công giữ nguyên: 200 + security headers (withSecurityHeaders) như trước wrapper');
}

// === 8) Cả request.url hỏng (new URL ném ngay đầu thân) → vẫn 503 có kiểm soát, không nổ ===
{
  const res = await catchLogs(() => worker.fetch({ url: 'http://' }, {}, {}));
  ok(retryShape(res) && await retryBody(res), 'request.url hỏng → new URL ném → 503 JSON retry (không nổ ra ngoài)');
  const rec3 = logs.length === 1 && !logs[0].includes('\n') ? JSON.parse(logs[0]) : null;
  ok(rec3 && rec3.scope === 'fetch' && rec3.route === 'http://' && rec3.msg === 'Invalid URL',
    'log một dòng JSON, route fallback là url thô khi path không parse được');
}

console.log(process.exitCode ? '✗ FAIL test-worker-fetch-catch' : '✓ PASS test-worker-fetch-catch (16 kiểm chứng)');
