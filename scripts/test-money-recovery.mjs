// ============================================================================
//  TEST H4 — TIỀN & HỒI PHỤC (tích hợp createEcon — tầng người dùng thực sự gọi).
//  Runtime tiền hiện hành: ec.tx(dir, xu) → createTransfer (transfer.js) → applyTransfer
//  trên CÙNG backend store.transaction; intent (state.transfer.pending) ghi bền vào blob
//  lưu TRƯỚC khi gửi; KHÔNG có econ-tx.js trong runtime (khóa 'huyenquan:tx:v1' cũ giờ là
//  chốt phòng ngư — có nó thì chặn giao dịch); biên nhận {u, dir, xu, k, outcome, purseAfter}.
//  Phần unit transfer.js (20 ca) nằm ở scripts/test-game-transfer.mjs — suite này KHÔNG lặp,
//  chỉ thử tích hợp qua createEcon thật (src/game/econ-client.js):
//    · lost-ack với MÁY CHỦ THẬT (EconEngine trên store transactional) đã commit trước khi ack mất;
//    · LocalStore flush fail (quota) ở chế độ máy — không ghi nửa vời, pending giữ lại;
//    · lệch danh tính (pending của chủ cũ; ack muộn sau khi đổi danh tính);
//    · thiếu capability (máy chủ không mở chuyển xu) — không rơi sang sổ local;
//    · tương thích sổ local 'hq-econ-v1' có sẵn + chốt 'huyenquan:tx:v1'.
//  Chạy: node scripts/test-money-recovery.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { createEcon } from '../src/game/econ-client.js';
import { EconEngine } from '../src/game/econ-core.js';
import { KEY } from '../src/game/state.js';

let pass = 0, fail = 0;
async function check(name, fn) { try { await fn(); pass++; console.log(`✓ ${name}`); } catch (e) { fail++; console.error(`✗ ${name}\n  ${e.stack || e.message}`); process.exitCode = 1; } }
const T0 = Date.parse('2026-11-17T03:00:00Z');
const CTX = (uid) => ({ uid, now: T0 });
const LOCK = async (fn) => fn();
const OLD_JOURNAL = 'huyenquan:tx:v1';

// ---- bộ dùng chung -------------------------------------------------------------------------------------------
function memLS() {
  const m = new Map();
  const s = {
    failOn: null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { if (s.failOn && s.failOn(k)) throw new Error('QuotaExceeded'); m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    _m: m,
  };
  return s;
}
/** máy chủ thật: store transactional — commit nguyên khối hoặc không gì (như ctx.storage của DO) */
function serverStore() {
  const m = new Map();
  const store = {
    get: async (k) => { const v = m.get(k); return v === undefined ? undefined : structuredClone(v); },
    put: async (k, v) => { if (typeof k === 'object') { for (const [a, b] of Object.entries(k)) m.set(a, structuredClone(b)); } else m.set(k, structuredClone(v)); },
    delete: async (k) => { for (const x of Array.isArray(k) ? k : [k]) m.delete(x); },
    list: async ({ prefix = '' } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, structuredClone(v)])),
    async transaction(fn) {
      const shadow = new Map(m); // bản nháp
      const tx = {
        get: async (k) => { const v = shadow.get(k); return v === undefined ? undefined : structuredClone(v); },
        put: async (writes) => { for (const [k, v] of Object.entries(writes)) shadow.set(k, structuredClone(v)); },
      };
      const out = await fn(tx);
      if (!out || !out.ok) return out;                 // không ok → rollback
      for (const [k, v] of shadow) m.set(k, v);        // ok → commit nguyên khối
      return out;
    },
  };
  return store;
}
const ramState = ({ xu = 1000, pid = 'acct:u1', serial = 0, pending = null } = {}) =>
  ({ v: 1, player: { pid }, life: { xu }, transfer: { v: 1, serial, pending, last: null }, savedAt: null });
const seed = (storage, state) => { storage.setItem(KEY, JSON.stringify(state)); return state; };
const disk = (storage) => JSON.parse(storage.getItem(KEY));
/** net stub có MÁY CHỦ THẬT phía sau (EconEngine trên store transactional); loseAck = commit xong mới mất ack */
function serverNet({ store, u = 'acct:u1', online = true, transfers = true, loseAck = false } = {}) {
  const eng = new EconEngine(store);
  const calls = [];
  const net = {
    econ: {
      online: () => online,
      identity: () => u,
      transfers: () => transfers,
      call: async (op, a) => {
        calls.push({ op, ...a });
        if (loseAck) { await eng.call(op, u, a, CTX(u === 'acct:u1' ? 'acct:u1' : u)); throw new Error('NETWORK_LOST_AFTER_COMMIT'); }
        return eng.call(op, u, a, CTX(u === 'acct:u1' ? 'acct:u1' : u));
      },
    },
  };
  net.calls = calls; net.eng = eng;
  return net;
}
const purseOf = async (store, u) => ((await store.get(`p:${u}`)) || {}).purse || 0;
/** createEcon một thế giới mới trên storage + state RAM cho sẵn */
function econ({ storage, state, net, lock = LOCK } = {}) {
  return createEcon({ net, getState: () => state, storage, storageKey: KEY, lock });
}

console.log('TÍCH HỢP createEcon — máy chủ thật (EconEngine trên store transactional)');
await check('ec.tx deposit: intent bền trong blob lưu TRƯỚC khi gửi; biên nhận {u,dir,xu,k,outcome,purseAfter}; xong pend null, không đụng khóa sổ cũ', async () => {
  const storage = memLS();
  const state = seed(storage, ramState({ xu: 20000 }));
  const store = serverStore();
  const net = serverNet({ store });
  let pendingAtSend = null;
  const raw = net.econ.call.bind(net.econ);
  net.econ.call = async (op, a) => { pendingAtSend = disk(storage).transfer?.pending || null; return raw(op, a); };
  const ec = econ({ storage, state, net });
  assert.equal(typeof ec.tx, 'function'); assert.equal(typeof ec.retry, 'function'); assert.equal(typeof ec.txInfo, 'function');
  const r = await ec.tx('deposit', 5000);
  assert.ok(r.ok, `điều kiện tiên quyết: chuyển thành công — ${JSON.stringify(r)}`);
  assert.equal(pendingAtSend?.k, net.calls[0].k, 'M1: pending (k) phải nằm TRÊN ĐĨA trước khi gói rời máy');
  assert.equal(pendingAtSend.mode, 'server'); assert.equal(pendingAtSend.u, 'acct:u1'); assert.equal(pendingAtSend.xu, 5000);
  assert.deepEqual(
    { u: r.receipt.u, dir: r.receipt.dir, xu: r.receipt.xu, k: r.receipt.k, outcome: r.receipt.outcome, purseAfter: r.receipt.purseAfter },
    { u: 'acct:u1', dir: 'deposit', xu: 5000, k: net.calls[0].k, outcome: 'applied', purseAfter: 5000 },
    'biên nhận đúng hợp đồng {u,dir,xu,k,outcome,purseAfter}',
  );
  assert.equal(r.purse, 5000);
  assert.equal(state.life.xu, 15000, 'đặt trước TRƯỚC khi gửi: giữ mức đã trừ (không hoàn lại khi applied)');
  assert.equal(state.transfer.pending, null); assert.equal(state.transfer.serial, 2, 'serial tiến 2 nhịp: đặt trước + chốt');
  assert.equal(state.transfer.last?.purseAfter, 5000, 'lần chốt cuối lưu biên nhận vào transfer.last');
  const blob = disk(storage);
  assert.equal(blob.transfer.pending, null, 'trên đĩa cũng pend=null');
  assert.ok(typeof blob.savedAt === 'number', 'persist đóng dấu savedAt');
  assert.equal(storage.getItem(OLD_JOURNAL), null, 'không tạo khóa sổ giao dịch cũ — state.transfer là MỘT blob');
  assert.equal(await purseOf(store, 'acct:u1'), 5000, 'máy chủ thật đã nhận tiền');
});

await check('lost-ack SAU khi máy chủ thật commit → reload → ec.retry() gửi lại ĐÚNG k qua backend giữ nguyên: đúng MỘT hiệu ứng, tổng bảo toàn', async () => {
  const storage = memLS();
  let state = seed(storage, ramState({ xu: 1000 }));
  const store = serverStore();
  await serverNet({ store }).eng.call('transfer', 'acct:u1', { u: 'acct:u1', k: 'seed00001', dir: 'deposit', xu: 1000 }, CTX('acct:u1')); // máy chủ sẵn 1000
  const net1 = serverNet({ store, loseAck: true });
  const ec1 = econ({ storage, state, net: net1 });
  const r1 = await ec1.tx('deposit', 300);
  assert.equal(r1.ok, false); assert.equal(r1.err, 'transfer_waiting', 'ack thất lạc ⇒ chưa rõ kết quả');
  assert.equal(await purseOf(store, 'acct:u1'), 1300, 'máy chủ ĐÃ commit trước khi ack mất — đúng kịch bản lost-ack');
  assert.equal(state.life.xu, 700, 'máy đã đặt trước 300');
  const k0 = disk(storage).transfer.pending?.k;
  assert.ok(k0, 'pending phải nằm trên đĩa');
  // "mở lại app": reload từ đĩa, máy chủ giữ nguyên store
  state = seed(storage, disk(storage));
  const net2 = serverNet({ store });
  const ec2 = econ({ storage, state, net: net2 });
  const r2 = await ec2.retry();
  assert.equal(r2.ok, true); assert.equal(r2.purse, 1300); assert.equal(r2.receipt.outcome, 'applied');
  assert.equal(net2.calls.length, 1); assert.equal(net2.calls[0].k, k0, 'recover gửi lại ĐÚNG khóa cũ');
  assert.equal(await purseOf(store, 'acct:u1'), 1300, 'backend khử trùng lặp theo khóa — KHÔNG cộng trùng 300');
  assert.equal(await store.get('transfer-count:acct:u1'), 2, 'lượt seed + lượt deposit mất ack; dup KHÔNG tăng count');
  assert.equal(state.life.xu, 700); assert.equal(state.transfer.pending, null);
  assert.equal(state.life.xu + await purseOf(store, 'acct:u1'), 2000, 'tổng xu bảo toàn 2000 qua mọi chặng');
  const r3 = await ec2.retry();
  assert.equal(r3.ok, true); assert.equal(r3.pending, false, 'hết pending');
  assert.equal(net2.calls.length, 1, 'retry lần nữa KHÔNG gửi lại — không cộng trùng');
});

console.log('CHẾ ĐỘ MÁY — LocalStore flush fail & sổ cũ');
await check('LocalStore flush fail (quota) khi áp offline: KHÔNG ghi nửa vời, pending + tiền đặt trước giữ lại, retry đúng k', async () => {
  const storage = memLS();
  storage.setItem('hq-econ-v1', JSON.stringify({})); // sổ local có sẵn (trống)
  const before = storage.getItem('hq-econ-v1');
  const state = seed(storage, ramState({ xu: 1000, pid: 'guest:me' }));
  const net = serverNet({ store: serverStore(), online: false });
  const ec = econ({ storage, state, net });
  storage.failOn = (k) => k === 'hq-econ-v1'; // quota hỏng đúng lúc sổ local flush
  const r = await ec.tx('deposit', 200);
  assert.equal(r.ok, false, 'flush hỏng ⇒ không báo ok');
  assert.equal(r.receipt, undefined, 'không có biên nhận để kết luận');
  assert.equal(storage.getItem('hq-econ-v1'), before, 'sổ local NGUYÊN — transaction flush hỏng không được ghi cục bộ dở dang');
  const k0 = disk(storage).transfer.pending?.k;
  assert.ok(k0, 'pending vẫn nằm trên đĩa (không mất dấu vết)');
  assert.equal(disk(storage).transfer.pending.mode, 'local', 'pending gắn chế độ máy');
  assert.equal(state.life.xu, 800, 'tiền đặt trước giữ nguyên trong khi pending');
  storage.failOn = null;
  const r2 = await ec.retry();
  assert.equal(r2.ok, true, `retry thành công — ${JSON.stringify(r2)}`);
  assert.equal(r2.purse, 200);
  assert.deepEqual(
    { u: r2.receipt.u, dir: r2.receipt.dir, xu: r2.receipt.xu, k: r2.receipt.k, outcome: r2.receipt.outcome, purseAfter: r2.receipt.purseAfter },
    { u: 'guest:me', dir: 'deposit', xu: 200, k: k0, outcome: 'applied', purseAfter: 200 },
    'retry gửi lại ĐÚNG khóa k đã giữ',
  );
  assert.equal(state.life.xu, 800); assert.equal(state.transfer.pending, null);
  const local = JSON.parse(storage.getItem('hq-econ-v1'));
  assert.equal(local['p:guest:me'].purse, 200, 'sổ local giờ mới nhận tiền (một lần)');
  assert.equal(state.life.xu + local['p:guest:me'].purse, 1000, 'tổng bảo toàn 1000');
  const r3 = await ec.retry();
  assert.equal(r3.pending, false); assert.equal(local['p:guest:me'].purse, 200, 'retry nữa không cộng trùng');
});

await check('sổ local cũ «hq-econ-v1» có dữ liệu: dùng tiếp (không xoá, không đè), giao dịch đúng khóa riêng của người', async () => {
  const storage = memLS();
  storage.setItem('hq-econ-v1', JSON.stringify({ 'p:guest:me': { purse: 3000, ops: [] }, 'p:nguoicu': { purse: 2500 }, seq: 7 }));
  const state = seed(storage, ramState({ xu: 1000, pid: 'guest:me' }));
  const net = serverNet({ store: serverStore(), online: false });
  const ec = econ({ storage, state, net });
  const r = await ec.call('withdraw', { xu: 500 }); // cổng vào call cũng phải route deposit/withdraw qua sổ chuyển xu
  assert.ok(r.ok, `${JSON.stringify(r)}`);
  assert.deepEqual(
    { u: r.receipt.u, dir: r.receipt.dir, xu: r.receipt.xu, outcome: r.receipt.outcome, purseAfter: r.receipt.purseAfter },
    { u: 'guest:me', dir: 'withdraw', xu: 500, outcome: 'applied', purseAfter: 2500 },
  );
  assert.equal(state.life.xu, 1500, 'rút xong máy +500');
  const local = JSON.parse(storage.getItem('hq-econ-v1'));
  assert.equal(local['p:guest:me'].purse, 2500, 'sổ của người hiện tại bị rút');
  assert.equal(local['p:nguoicu'].purse, 2500, 'hồ sơ người khác trong sổ cũ giữ nguyên');
  assert.equal(local.seq, 7, 'khóa lạ giữ nguyên — không xoá/đè sổ có sẵn');
});

console.log('DANH TÍNH & CAPABILITY');
await check('lệch danh tính: pending của chủ cũ → transfer_identity, KHÔNG gửi; tiền nằm đúng sổ chủ cũ', async () => {
  const storage = memLS();
  let state = seed(storage, ramState({ xu: 1000, pid: 'acct:AAAA' }));
  const store = serverStore();
  const net1 = serverNet({ store, u: 'acct:AAAA', loseAck: true });
  const ec1 = econ({ storage, state, net: net1 });
  state.player.pid = 'acct:AAAA';
  await ec1.tx('deposit', 300); // mất ack — pending u=acct:AAAA trên đĩa
  assert.equal(disk(storage).transfer.pending.u, 'acct:AAAA');
  // người khác đăng nhập trên cùng máy
  state = seed(storage, { ...disk(storage), player: { pid: 'acct:BBBB' } });
  const net2 = serverNet({ store, u: 'acct:BBBB' });
  const ec2 = econ({ storage, state, net: net2 });
  const r = await ec2.retry();
  assert.equal(r.ok, false); assert.equal(r.err, 'transfer_identity', 'pending của chủ cũ không được ứng cho người mới');
  assert.equal(net2.calls.length, 0, 'không gửi gì đi');
  assert.equal(disk(storage).transfer.pending.u, 'acct:AAAA', 'pending giữ nguyên chờ đúng chủ');
  assert.equal(await purseOf(store, 'acct:AAAA'), 300, 'tiền commit nằm đúng sổ chủ cũ');
  assert.equal(await purseOf(store, 'acct:BBBB'), 0, 'sổ người mới không nhận gì');
});

await check('ack muộn sau khi source() đổi danh tính: KHÔNG được cộng tiền vào máy của người khác', async () => {
  const storage = memLS();
  const state = seed(storage, ramState({ xu: 1000 }));
  let u = 'acct:AAAA';
  const net = serverNet({ store: serverStore(), u: 'acct:AAAA' });
  net.econ.identity = () => u;
  let release;
  net.econ.call = async (op, a) => new Promise((res) => { release = () => { u = 'acct:BBBB'; res(net.eng.call(op, 'acct:AAAA', a, CTX('acct:AAAA'))); }; });
  const ec = econ({ storage, state, net });
  const p1 = ec.tx('withdraw', 300);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(disk(storage).transfer.pending?.dir, 'withdraw');
  release();
  const r = await p1;
  assert.equal(r.ok, false, `ack muộn sau đổi identity phải bị chặn — ${JSON.stringify(r)}`);
  assert.equal(r.err, 'transfer_identity');
  assert.equal(state.life.xu, 1000, 'không cộng tiền rút cho máy khi danh tính đã đổi');
  assert.equal(disk(storage).transfer.pending?.u, 'acct:AAAA', 'pending giữ nguyên chờ xử lý đúng chủ');
});

await check('thiếu capability: máy chủ online mà không mở chuyển xu ⇒ transfer_unavailable, không gửi không trừ; pending server-mode mất capability ⇒ chờ, KHÔNG rơi sang sổ local', async () => {
  const storage = memLS();
  let state = seed(storage, ramState({ xu: 1000 }));
  const store = serverStore();
  const net = serverNet({ store, transfers: false }); // online nhưng server chưa bật chuyển xu
  const ec = econ({ storage, state, net });
  const r = await ec.tx('deposit', 100);
  assert.equal(r.ok, false); assert.equal(r.err, 'transfer_unavailable', 'không có khả năng phải fail closed');
  assert.equal(net.calls.length, 0);
  assert.equal(state.life.xu, 1000, 'không đặt trước tiền');
  assert.equal(disk(storage).transfer.pending, null); assert.equal(disk(storage).transfer.serial, 0, 'không tốn serial');
  // pending server-mode (từ phiên trước) + capability mất ⇒ chờ máy chủ, không fallback local
  state = seed(storage, ramState({ xu: 900, serial: 1, pending: { k: 'svrwait01', dir: 'deposit', xu: 100, u: 'acct:u1', mode: 'server', at: 1 } }));
  const ec2 = econ({ storage, state, net: serverNet({ store, transfers: false }) });
  const r2 = await ec2.retry();
  assert.equal(r2.ok, false); assert.equal(r2.err, 'transfer_waiting', 'máy chủ đang ghim thì chờ, không gửi đường khác');
  assert.equal(disk(storage).transfer.pending?.k, 'svrwait01', 'pending giữ nguyên');
  assert.equal(storage.getItem('hq-econ-v1'), null, 'KHÔNG rơi sổ tiền xuống local (không trộn hai sổ)');
});

await check('chốt phòng ngư: sổ giao dịch cũ «huyenquan:tx:v1» còn trên đĩa ⇒ ec.tx transfer_corrupt, không tạo giao dịch mới', async () => {
  const storage = memLS();
  const state = seed(storage, ramState({ xu: 1000 }));
  storage.setItem(OLD_JOURNAL, JSON.stringify({ v: 1, dev: 'x', pend: null, applied: {}, tombs: [], seq: 0 })); // bản cũ để lại
  const before = storage.getItem('hq-econ-v1');
  const net = serverNet({ store: serverStore() });
  const ec = econ({ storage, state, net });
  const r = await ec.tx('deposit', 100);
  assert.equal(r.ok, false); assert.equal(r.err, 'transfer_corrupt', 'sổ cũ nghi ngờ ⇒ chặn, không tự đoán');
  assert.ok(r.msg && r.msg.length > 0, 'kèm lời nhắn cho người chơi');
  assert.equal(net.calls.length, 0);
  assert.equal(state.life.xu, 1000, 'không đặt trước');
  assert.equal(disk(storage).transfer.pending, null);
  assert.equal(storage.getItem('hq-econ-v1'), before, 'sổ local không bị đụng');
  assert.deepEqual(ec.txInfo(), { error: 'transfer_corrupt', busy: false }, 'txInfo bộc lộ trạng thái chốt cho UI');
});

console.log(fail ? `\n${fail}/${pass + fail} test TRƯỢT (xem ✗ trên)` : `\n✅ ${pass}/${pass + fail} money-recovery (tích hợp createEcon)`);
process.exit(fail ? 1 : 0);
