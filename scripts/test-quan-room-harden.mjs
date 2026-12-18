// ============================================================================
//  TEST gia cố error-handling TownShard (worker/quan-room.js) — chạy OFFLINE bằng
//  node thuần, không mạng / không wrangler: mock 'cloudflare:workers' qua
//  node:module › register (scripts/_quan-room-harden-hook.mjs), rồi bơm lỗi vào
//  storage để chứng minh:
//   · lỗi nổ bất kỳ đâu trong webSocketMessage → gói err về đúng người chơi (không rơi câm)
//   · case 'inc': commit kho TRƯỚC khi đốt tuần nhang — put nổ thì incAt chưa đặt, thử lại được ngay
//   · guard RPC econ giữ nguyên: Economy DO nổ → ec_res {ok:false, err:'error'} đúng q, wrapper không đè
//  Chạy: node scripts/test-quan-room-harden.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { register } from 'node:module';

register(new URL('./_quan-room-harden-hook.mjs', import.meta.url).href, import.meta.url);
// import ĐỘNG sau register: hook phải cài xong trước khi nạp 'cloudflare:workers'
const { TownShard } = await import('../worker/quan-room.js');

const ERR_MSG = 'Máy chủ vừa trục trặc, thử lại nhé.';
let passed = 0, chain = Promise.resolve();
const test = (name, fn) => { // tuần tự để log đọc theo thứ tự
  chain = chain.then(fn).then(() => { passed++; console.log('✓', name); }, (e) => { console.error('✗', name, '\n ', e.message); process.exitCode = 1; });
};

// --- đồ giả ctx / ws ---
function makeCtx(store = new Map()) {
  const ctx = {
    sockets: [],
    faults: { get: null, put: null }, // '*' = mọi khoá, hoặc tên khoá chính xác
    storage: {
      async get(k) { if (hit(ctx.faults.get, k)) throw new Error('storage.get nổ: ' + k); return store.get(k); },
      async put(k, v) { if (hit(ctx.faults.put, k)) throw new Error('storage.put nổ: ' + k); store.set(k, v); },
      async delete(k) { store.delete(k); },
      async list({ prefix } = {}) { return new Map([...store].filter(([k]) => !prefix || String(k).startsWith(prefix))); },
    },
    getWebSockets() { return ctx.sockets; },
    acceptWebSocket(w) { ctx.sockets.push(w); },
  };
  return ctx;
}
const hit = (fault, k) => fault && (fault === '*' || fault === k);
function makeWs() {
  const ws = { outbox: [], att: null, closed: null };
  ws.send = (str) => ws.outbox.push(JSON.parse(str));
  ws.close = (code, reason) => { ws.closed = { code, reason }; };
  ws.serializeAttachment = (o) => { ws.att = o; };
  ws.deserializeAttachment = () => ws.att;
  return ws;
}
// mô phỏng đúng phần fetch() làm khi nhận socket: accept + attachment ban đầu (quan-room.js › fetch)
function seed(ctx) {
  const ws = makeWs();
  ws.att = { id: Math.random().toString(36).slice(2, 12), room: 0, ready: false, seat: -1, helloAt: Date.now() };
  ctx.sockets.push(ws);
  return ws;
}
const ENV = (extra = {}) => ({ ...extra });
async function hello(shard, ws, name) {
  await shard.webSocketMessage(ws, JSON.stringify({ t: 'hello', name, robe: '水', pid: 'testpid1234' }));
  return ws.outbox.find((m) => m.t === 'welcome');
}

test('khung chuẩn: hello → welcome; webSocketMessage chạy bình thường không đụng wrapper', async () => {
  const ctx = makeCtx();
  const shard = new TownShard(ctx, ENV());
  const ws = seed(ctx);
  const w = await hello(shard, ws, 'Mây');
  assert.ok(w && w.you && w.room === 0, 'welcome trả đủ');
  assert.ok(!ws.outbox.some((m) => m.t === 'err'), 'bình thường không có gói err');
  await shard.webSocketMessage(ws, 'rác không phải JSON'); // parseClient null → bỏ qua, không nổ
  assert.equal(ws.outbox.filter((m) => m.t === 'err').length, 0);
});

test('welcome nổ storage (incList đọc kho lỗi) → người chơi nhận gói err, không rơi câm', async () => {
  const ctx = makeCtx(); ctx.faults.get = 'inc';
  const shard = new TownShard(ctx, ENV());
  const ws = seed(ctx);
  await shard.webSocketMessage(ws, JSON.stringify({ t: 'hello', name: 'Trúc', robe: '土', pid: 'testpid5678' }));
  const e = ws.outbox.find((m) => m.t === 'err');
  assert.ok(e, 'có gói err');
  assert.equal(e.m, ERR_MSG, 'đúng lời nhắn client đã hiểu (net.js case err)');
  assert.ok(!ws.outbox.some((m) => m.t === 'welcome'), 'welcome không kịp gửi thì không gửi nửa vời');
});

test('case inc (đÚNG THỨ TỰ): storage.put gọi TRƯỚC khi đặt incAt; broadcast inc cho người khác', async () => {
  const ctx = makeCtx();
  const shard = new TownShard(ctx, ENV());
  const a = seed(ctx), b = seed(ctx);
  await hello(shard, a, 'Mây'); await hello(shard, b, 'Trúc');
  a.outbox.length = 0; b.outbox.length = 0;
  const atPut = [];
  const rawPut = ctx.storage.put.bind(ctx.storage);
  ctx.storage.put = async (k, v) => { if (k === 'inc') atPut.push({ incAtDaĐặt: a.att?.incAt !== undefined }); return rawPut(k, v); };
  await shard.webSocketMessage(a, JSON.stringify({ t: 'inc' }));
  assert.equal(atPut.length, 1, 'put kho inc được gọi đúng một lần');
  assert.equal(atPut[0].incAtDaĐặt, false, 'lÚC put, incAt CHƯA đặt (commit kho trước, đốt tuần nhang sau)');
  assert.ok(a.att?.incAt > 0, 'sau put mới đặt incAt');
  const ib = b.outbox.find((m) => m.t === 'inc');
  assert.ok(ib && ib.k === 0 && ib.ago === 0, 'người khác nhận gói inc');
  assert.ok(!a.outbox.some((m) => m.t === 'err'), 'luồng tốt không phát err');
});

test('case inc (put NỔ): nhận err, incAt CHƯA bị đốt (không khoá oan 3 phút), thử lại thành công', async () => {
  const ctx = makeCtx();
  const shard = new TownShard(ctx, ENV());
  const a = seed(ctx), b = seed(ctx);
  await hello(shard, a, 'Mây'); await hello(shard, b, 'Trúc');
  a.outbox.length = 0; b.outbox.length = 0;
  ctx.faults.put = 'inc'; // kho inc lỗi (đầy / quá tải)
  await shard.webSocketMessage(a, JSON.stringify({ t: 'inc' }));
  const e = a.outbox.find((m) => m.t === 'err');
  assert.ok(e && e.m === ERR_MSG, 'người thắp nhận gói err thay vì rơi câm');
  assert.equal(a.att?.incAt, undefined, 'incAt chưa đặt — không bị khoá tuần nhang oan');
  assert.ok(!b.outbox.some((m) => m.t === 'inc'), 'lỗi thì không broadcast inc');
  ctx.faults.put = null; // hết lỗi → thử lại được ngay
  await shard.webSocketMessage(a, JSON.stringify({ t: 'inc' }));
  assert.ok(a.att?.incAt > 0, 'thử lại thành công (chứng minh chưa bị khoá 3 phút)');
  assert.ok(b.outbox.some((m) => m.t === 'inc'), 'lần thử lại được broadcast');
});

test('report nổ storage → err về người báo, không gói reported', async () => {
  const ctx = makeCtx();
  const shard = new TownShard(ctx, ENV());
  const a = seed(ctx), b = seed(ctx);
  const wa = await hello(shard, a, 'Mây'); const wb = await hello(shard, b, 'Trúc');
  a.outbox.length = 0;
  ctx.faults.put = '*';
  await shard.webSocketMessage(a, JSON.stringify({ t: 'report', id: wb.you, why: 'spam' }));
  assert.ok(a.outbox.some((m) => m.t === 'err' && m.m === ERR_MSG));
  assert.ok(!a.outbox.some((m) => m.t === 'reported'));
});

test('guard econ GIỮ NGUYÊN: Economy DO nổ → ec_res {ok:false, err:"error"} đúng q; wrapper không đè err generic', async () => {
  const nuked = { idFromName: () => 'economy', get: () => ({ call: async () => { throw new Error('economy nổ'); } }) };
  const ctx = makeCtx();
  const shard = new TownShard(ctx, ENV({ ECONOMY: nuked }));
  const a = seed(ctx);
  await hello(shard, a, 'Mây');
  a.outbox.length = 0;
  await shard.webSocketMessage(a, JSON.stringify({ t: 'ec', op: 'me', q: 123 }));
  assert.deepEqual(a.outbox, [{ t: 'ec_res', ok: false, err: 'error', q: 123 }], 'đúng catch trong (đường tiền không bị wrapper chạm vào)');
});

test('guard econ off: không có binding ECONOMY → ec_res err "off" (khách không giao dịch)', async () => {
  const ctx = makeCtx();
  const shard = new TownShard(ctx, ENV());
  const a = seed(ctx);
  await hello(shard, a, 'Mây');
  a.outbox.length = 0;
  await shard.webSocketMessage(a, JSON.stringify({ t: 'ec', op: 'deposit', a: { xu: 100, k: 'k1' }, q: 9 }));
  assert.deepEqual(a.outbox, [{ t: 'ec_res', q: 9, ok: false, err: 'off' }]);
});

await chain;
console.log(`\n${passed} test đạt`);
if (process.exitCode) console.log('CÓ LỖI'); else process.exitCode = 0;
