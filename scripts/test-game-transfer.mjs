// ============================================================================
//  TEST CHUYỂN XU (transfer.js — XU ẢO trong game, không phải tiền thật; thuần Node, KHÔNG browser/KHÔNG package).
//  Chạy: node scripts/test-game-transfer.mjs
//  API thật: applyTransfer(store, u, a, { now, local, cap }) · createTransfer({ getState, storage,
//  storageKey, source, send, onChange, lock, now, makeKey }) — đọc từ src/game/transfer.js hiện hành.
//  · store.production-shaped: transaction = clone map → fn(tx.get/tx.put) → ok mới commit, lỗi/không-ok rollback.
//    KHÔNG thành công giả: tx.put hỏng → không ghi gì, purse không xê dịch.
//  · Invariant tiền: deposit trừ ví máy TRƯỚC khi gửi (reserve), receipt+purse ghi cùng khối,
//    cùng khóa khác hướng/số tiền bị chặn, mất ack giữ nguyên khóa, tab cũ không ghi đè serial mới hơn.
// ============================================================================
import assert from 'node:assert/strict';
import * as T from '../src/game/transfer.js';
import * as S from '../src/game/state.js';

let pass = 0;
const fails = [];
const test = async (name, fn) => {
  try { await fn(); pass++; console.log('✓', name); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
};
const tick = (n = 0) => new Promise((r) => setTimeout(r, n));

// --- store giống production: transaction nguyên khối (commit cả receipt+purse hoặc không gì) ---
function atomicStore() {
  const m = new Map();
  const store = {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    keys: () => [...m.keys()],
    _m: m,
    failPut: null,
    async transaction(fn) {
      const shadow = new Map(m); // bản nháp
      const tx = {
        get: async (k) => (shadow.has(k) ? shadow.get(k) : null),
        put: async (writes) => {
          if (store.failPut) throw new Error('PUT_FAIL');
          for (const [k, v] of Object.entries(writes)) shadow.set(k, v);
        },
      };
      const out = await fn(tx);
      if (!out || !out.ok) return out;                 // không ok → rollback, không commit
      for (const [k, v] of shadow) m.set(k, v);        // ok → commit nguyên khối
      return out;
    },
  };
  return store;
}
const dep = (k, xu, over = {}) => ({ u: 'u1', k, dir: 'deposit', xu, ...over });
const NOW = Date.UTC(2026, 2, 10, 2, 0, 0); // ngày VN (UTC+7): 2026-03-10

// --- controller helpers ---
function strStore() {
  const m = new Map();
  const st = {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { if (st.fail) throw new Error('QUOTA'); m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    keys: () => [...m.keys()],
    _m: m,
    fail: null,
  };
  return st;
}
const KEY_SAVE = 'hq-save-v1';
const LOCK = async (fn) => fn();
const ramState = ({ xu = 1000, serial = 0, pending = null, last = null } = {}) =>
  ({ v: 1, life: { xu }, transfer: { v: 1, serial, pending, last }, savedAt: null });
const loadDisk = (storage) => JSON.parse(storage.getItem(KEY_SAVE));

function sendMock({ startPurse = 0 } = {}) {
  const calls = [];
  let purse = startPurse, behavior = null; // 'throw' | 'rejectedReceipt' | null = applied
  const fn = async (p) => {
    calls.push({ ...p });
    if (behavior === 'throw') throw new Error('NETWORK_LOST');
    if (behavior === 'rejectedReceipt') return { ok: true, receipt: { v: 1, u: p.u, k: p.k, dir: p.dir, xu: p.xu, outcome: 'rejected', error: 'transfer_daily_cap', purseAfter: purse } };
    purse += p.dir === 'deposit' ? p.xu : -p.xu;
    return { ok: true, receipt: { v: 1, u: p.u, k: p.k, dir: p.dir, xu: p.xu, outcome: 'applied', purseAfter: purse } };
  };
  fn.calls = calls; fn.behavior = (b) => { behavior = b; }; fn.purse = () => purse;
  return fn;
}
function makeController({ state, storage, storageKey = KEY_SAVE, source = { capable: true, mode: 'server', u: 'u1' }, send, lock = LOCK, makeKey }) {
  let i = 0;
  return T.createTransfer({
    getState: () => state, storage, storageKey, source: () => source, send,
    onChange() {}, lock, now: () => 1700000000000, makeKey: makeKey || (() => 'ctrl' + String(++i).padStart(8, '0')),
  });
}

// ============================ applyTransfer (store) ============================

await test('applyTransfer: deposit rồi withdraw applied — receipt + purse + count + ops ghi CÙNG khối', async () => {
  const store = atomicStore();
  const r = await T.applyTransfer(store, 'u1', dep('dep12345678', 500), { now: NOW });
  assert.equal(r.ok, true);
  assert.equal(r.dup, undefined);
  assert.equal(r.receipt.outcome, 'applied'); assert.equal(r.receipt.purseAfter, 500); assert.equal(r.receipt.at, NOW);
  const p = store.getItem('p:u1');
  assert.equal(p.purse, 500, 'purse phải cập nhật cùng receipt');
  assert.equal(p.dep.xu, 500); assert.equal(typeof p.dep.day, 'string');
  assert.equal(store.getItem('transfer-count:u1'), 1);
  assert.equal(p.ops.length, 1); assert.equal(p.ops[0].d, 500); assert.equal(p.ops[0].w, 'gửi lên');
  const w = await T.applyTransfer(store, 'u1', { u: 'u1', k: 'wd12345678', dir: 'withdraw', xu: 400 }, { now: NOW + 1 });
  assert.equal(w.ok, true); assert.equal(w.receipt.purseAfter, 100);
  assert.equal(store.getItem('p:u1').purse, 100);
  assert.equal(store.getItem('p:u1').ops.length, 2); assert.equal(store.getItem('p:u1').ops[1].d, -400); assert.equal(store.getItem('p:u1').ops[1].w, 'rút về');
  assert.equal(store.getItem('transfer-count:u1'), 2);
});

await test('applyTransfer: cùng khóa khác hướng / khác số tiền → transfer_mismatch, không ghi gì', async () => {
  const store = atomicStore();
  await T.applyTransfer(store, 'u1', dep('dep12345678', 500), { now: NOW });
  const before = JSON.stringify([...store._m]);
  const r1 = await T.applyTransfer(store, 'u1', { u: 'u1', k: 'dep12345678', dir: 'withdraw', xu: 500 }, { now: NOW + 1 });
  const r2 = await T.applyTransfer(store, 'u1', dep('dep12345678', 501), { now: NOW + 2 });
  assert.equal(r1.ok, false); assert.equal(r1.err, 'transfer_mismatch');
  assert.equal(r2.ok, false); assert.equal(r2.err, 'transfer_mismatch');
  assert.equal(JSON.stringify([...store._m]), before, 'mismatch không được đụng dữ liệu (purse/count nguyên)');
});

await test('applyTransfer: rút quá số dư → rejected transfer_funds, purse NGUYÊN, count vẫn đếm lượt bị chặn', async () => {
  const store = atomicStore();
  await T.applyTransfer(store, 'u1', dep('seed00001', 100), { now: NOW });
  const r = await T.applyTransfer(store, 'u1', { u: 'u1', k: 'toobig0001', dir: 'withdraw', xu: 500 }, { now: NOW + 1 });
  assert.equal(r.ok, true); assert.equal(r.receipt.outcome, 'rejected'); assert.equal(r.receipt.error, 'transfer_funds');
  assert.equal(r.purse, 100, 'bị chặn thì purse không đổi');
  assert.equal(store.getItem('p:u1').purse, 100);
  assert.equal(store.getItem('transfer-count:u1'), 2, 'lượt bị chặn cũng tính vào sổ');
});

await test('applyTransfer: rejection ĐÃ CHỐT giữ nguyên qua ngày sau — dup không đánh giá lại trần', async () => {
  const store = atomicStore();
  const d1 = await T.applyTransfer(store, 'u1', dep('capday00001', 400), { now: NOW, cap: 300 }); // bị trần ngày 1
  assert.equal(d1.receipt.outcome, 'rejected'); assert.equal(d1.receipt.error, 'transfer_daily_cap');
  const d2 = await T.applyTransfer(store, 'u1', dep('capday00001', 400), { now: NOW + 24 * 3600e3, cap: 300 }); // hôm sau
  assert.equal(d2.ok, true); assert.equal(d2.dup, true, 'phải là dup — không đánh giá lại');
  assert.equal(d2.receipt.outcome, 'rejected'); assert.equal(d2.purse, 0, 'vẫn giữ kết quả đã chốt');
  assert.equal(store.getItem('transfer-count:u1'), 1, 'dup không tăng count');
  const d3 = await T.applyTransfer(store, 'u1', dep('capday00002', 400), { now: NOW + 24 * 3600e3, cap: 300 });
  assert.equal(d3.receipt.outcome, 'rejected', 'khóa MỚI hôm sau vẫn bị trần như thường');
});

await test('applyTransfer: dup sau 70 lần chuyển khác — không cộng trùng tiền', async () => {
  const store = atomicStore();
  await T.applyTransfer(store, 'u1', dep('dupbase0001', 100), { now: NOW });
  for (let i = 1; i <= 70; i++) await T.applyTransfer(store, 'u1', dep('many' + String(i).padStart(4, '0'), 1), { now: NOW + i });
  assert.equal(store.getItem('p:u1').purse, 170);
  const r = await T.applyTransfer(store, 'u1', dep('dupbase0001', 100), { now: NOW + 999 });
  assert.equal(r.ok, true); assert.equal(r.dup, true);
  assert.equal(r.receipt.purseAfter, 100, 'dup trả lại receipt GỐC (purseAfter lịch sử), không đánh giá lại');
  assert.equal(store.getItem('p:u1').purse, 170, 'purse hiện tại không bị cộng trùng 100');
  assert.equal(store.getItem('transfer-count:u1'), 71, 'dup không tăng count');
});

await test('applyTransfer: tx.put hỏng giữa chừng → KHÔNG thành công giả, store nguyên vẹn, gửi lại thì thành công (RED: mutate tại chỗ p từ tx.get làm rollback xuyên thủng)', async () => {
  const store = atomicStore();
  await T.applyTransfer(store, 'u1', dep('seed00001', 1000), { now: NOW });
  store.failPut = () => { throw new Error('PUT_FAIL'); };
  let threw = false, r = null;
  try { r = await T.applyTransfer(store, 'u1', dep('midfail0001', 200), { now: NOW + 1 }); }
  catch (e) { threw = true; }
  assert.ok(threw || !r || r.ok !== true, 'put hỏng không được báo ok');
  assert.equal(store.getItem('p:u1').purse, 1000, 'purse không xê dịch (rollback thật)');
  assert.equal(store.getItem('transfer:u1:midfail0001'), null, 'không lưu receipt dở dang');
  assert.equal(store.getItem('transfer-count:u1'), 1, 'count không tăng');
  store.failPut = null;
  const r2 = await T.applyTransfer(store, 'u1', dep('midfail0001', 200), { now: NOW + 2 });
  assert.equal(r2.ok, true); assert.equal(r2.receipt.purseAfter, 1200);
});

await test('applyTransfer: sai danh tính bị chặn; store không có transaction → fail closed', async () => {
  const store = atomicStore();
  const r = await T.applyTransfer(store, 'u1', { u: 'u2', k: 'ident00001', dir: 'deposit', xu: 1 }, { now: NOW });
  assert.equal(r.ok, false); assert.equal(r.err, 'transfer_identity');
  assert.equal(store.getItem('transfer-count:u1'), null, 'bị chặn trước transaction thì không ghi');
  const plain = { getItem: () => null, setItem() {}, removeItem() {} }; // không có .transaction
  const r2 = await T.applyTransfer(plain, 'u1', dep('plain00001', 1), { now: NOW });
  assert.equal(r2.ok, false); assert.equal(r2.err, 'transfer_unavailable');
});

await test('nâng cấp sổ cũ: khóa đã áp trong p.ops không cộng lại, tạo biên nhận bền', async () => {
  const store = atomicStore();
  store._m.set('p:u1', { purse: 700, ops: [{ k: 'oldkey', d: 200, at: NOW - 1 }] });
  const r = await T.applyTransfer(store, 'u1', dep('oldkey', 200), { now: NOW, legacy: true });
  assert.equal(r.ok, true); assert.equal(r.dup, true);
  assert.equal(store.getItem('p:u1').purse, 700);
  assert.equal(store.getItem('transfer:u1:oldkey').xu, 200);
  assert.equal((await T.applyTransfer(store, 'u1', dep('oldkey', 300), { now: NOW, legacy: true })).err, 'transfer_mismatch');
});

// ============================ createTransfer (client) ============================

await test('createTransfer: persist hỏng TRƯỚC khi gửi → transfer_storage, gửi ĐÚNG 0 lần, RAM+disk nguyên', async () => {
  const state = ramState(), storage = strStore();
  const disk = JSON.stringify(state);
  storage.setItem(KEY_SAVE, disk);
  storage.fail = true; // setItem luôn hỏng (quota)
  const send = sendMock();
  const c = makeController({ state, storage, send });
  const r = await c.submit('deposit', 100);
  assert.equal(r.ok, false); assert.equal(r.err, 'transfer_storage');
  assert.equal(send.calls.length, 0, 'persist hỏng thì KHÔNG gửi gì');
  assert.equal(state.life.xu, 1000, 'RAM ví không bị trừ');
  assert.equal(state.transfer.serial, 0); assert.equal(state.transfer.pending, null);
  assert.equal(storage.getItem(KEY_SAVE), disk, 'disk nguyên vẹn');
});

await test('createTransfer: deposit mất ack → dựng lại controller → recover ĐÚNG khóa k, tổng tiền giữ nguyên', async () => {
  const storage = strStore();
  const init = ramState({ xu: 1000 });
  const disk = JSON.stringify(init);
  storage.setItem(KEY_SAVE, disk);
  const send1 = sendMock(); send1.behavior('throw'); // ack thất lạc
  const state1 = JSON.parse(disk);
  const c1 = makeController({ state: state1, storage, send: send1 });
  const r1 = await c1.submit('deposit', 300);
  assert.equal(r1.ok, false); assert.equal(r1.err, 'transfer_waiting');
  const k0 = send1.calls[0].k;
  assert.equal(state1.life.xu, 700, 'reserve TRƯỚC khi gửi: ví máy đã trừ 300');
  assert.equal(state1.transfer.pending?.k, k0, 'pending giữ nguyên khóa để khôi phục');
  // "mất ack" rồi mở lại app: dựng controller mới trên state vừa load từ disk
  const state2 = loadDisk(storage);
  assert.equal(state2.transfer.pending?.k, k0, 'pending phải nằm trên disk');
  const send2 = sendMock();
  const c2 = makeController({ state: state2, storage, send: send2 });
  const r2 = await c2.recover();
  assert.equal(r2.ok, true); assert.equal(r2.purse, 300);
  assert.equal(send2.calls.length, 1); assert.equal(send2.calls[0].k, k0, 'recover gửi lại ĐÚNG khóa cũ');
  assert.equal(state2.transfer.pending, null); assert.equal(state2.transfer.serial, 2);
  assert.equal(state2.life.xu, 700, 'deposit applied: ví máy giữ mức đã trừ');
  assert.equal(state2.life.xu + send2.purse(), 1000, 'tổng tiền máy + mây giữ nguyên');
});

await test('createTransfer: withdraw mất ack → recover đúng MỘT lần, lần recover nữa không gửi lại', async () => {
  const storage = strStore();
  storage.setItem(KEY_SAVE, JSON.stringify(ramState({ xu: 1000 })));
  const state1 = loadDisk(storage);
  const send1 = sendMock({ startPurse: 500 }); send1.behavior('throw');
  const c1 = makeController({ state: state1, storage, send: send1 });
  const r1 = await c1.submit('withdraw', 250);
  assert.equal(r1.err, 'transfer_waiting');
  assert.equal(state1.life.xu, 1000, 'withdraw chưa trừ ví máy khi chưa có ack');
  const state2 = loadDisk(storage);
  const send2 = sendMock({ startPurse: 500 });
  const c2 = makeController({ state: state2, storage, send: send2 });
  const r2 = await c2.recover();
  assert.equal(r2.ok, true); assert.equal(r2.purse, 250);
  assert.equal(state2.life.xu, 1250, 'withdraw applied: máy +250');
  assert.equal(state2.life.xu + send2.purse(), 1500, 'tổng 1000+500 giữ nguyên');
  assert.equal(send2.calls.length, 1);
  const r3 = await c2.recover();
  assert.equal(r3.ok, true); assert.equal(r3.pending, false, 'không còn pending');
  assert.equal(send2.calls.length, 1, 'recover lần 2 KHÔNG gửi lại — không cộng trùng');
});

await test('E2E lost-ack đúng nghĩa: send gọi applyTransfer THẬT (server commit xong) rồi mới mất ack → reload → recover trên cùng backend → tổng bảo toàn, không cộng trùng', async () => {
  const backend = atomicStore(); // MỘT backend duy nhất qua 2 thế hệ controller
  await T.applyTransfer(backend, 'u1', dep('seed00001', 700), { now: NOW }); // purse máy chủ ban đầu 700
  const storage = strStore();
  storage.setItem(KEY_SAVE, JSON.stringify(ramState({ xu: 1000 })));
  const state1 = loadDisk(storage);
  let n = 0;
  const mk = () => 'e2e' + String(++n).padStart(9, '0');
  const sendLost = async (p) => {
    await T.applyTransfer(backend, p.u, { u: p.u, k: p.k, dir: p.dir, xu: p.xu }, { now: NOW + 1 });
    throw new Error('NETWORK_LOST_AFTER_COMMIT'); // ack thất lạc SAU khi máy chủ đã commit
  };
  const c1 = makeController({ state: state1, storage, send: sendLost, makeKey: mk });
  const r1 = await c1.submit('deposit', 300);
  assert.equal(r1.ok, false); assert.equal(r1.err, 'transfer_waiting');
  assert.equal(backend.getItem('p:u1').purse, 1000, 'máy chủ ĐÃ commit trước khi ack mất — đúng kịch bản lost-ack');
  assert.equal(state1.life.xu, 700, 'local đã reserve 300 trước khi gửi');
  const k0 = loadDisk(storage).transfer.pending?.k;
  const state2 = loadDisk(storage); // "mở lại app": reload từ disk, backend giữ nguyên
  const liveCalls = [];
  const sendLive = async (p) => {
    liveCalls.push({ ...p });
    return await T.applyTransfer(backend, p.u, { u: p.u, k: p.k, dir: p.dir, xu: p.xu }, { now: NOW + 2 });
  };
  const c2 = makeController({ state: state2, storage, send: sendLive, makeKey: mk });
  const r2 = await c2.recover();
  assert.equal(r2.ok, true); assert.equal(r2.purse, 1000);
  assert.equal(liveCalls[0].k, k0, 'recover gửi lại ĐÚNG khóa cũ');
  assert.equal(backend.getItem('p:u1').purse, 1000, 'applyTransfer trả dup — KHÔNG cộng trùng 300');
  assert.equal(backend.getItem('transfer-count:u1'), 2, 'dup không tăng count');
  assert.equal(state2.life.xu, 700); assert.equal(state2.transfer.pending, null);
  assert.equal(state2.life.xu + backend.getItem('p:u1').purse, 1700, 'tổng ảo bảo toàn 1700 qua mọi chặng');
  const r3 = await c2.recover();
  assert.equal(r3.ok, true); assert.equal(r3.pending, false);
  assert.equal(liveCalls.length, 1, 'recover lần nữa không gửi lại');
});

await test('createTransfer: deposit bị máy chủ TỪ CHỐI → hoàn trả tiền đã đặt trước, pending xóa', async () => {
  const storage = strStore();
  storage.setItem(KEY_SAVE, JSON.stringify(ramState({ xu: 1000 })));
  const state = loadDisk(storage);
  const send = sendMock(); send.behavior('rejectedReceipt');
  const c = makeController({ state, storage, send });
  const r = await c.submit('deposit', 200);
  assert.equal(r.ok, false); assert.equal(r.err, 'transfer_daily_cap');
  assert.equal(state.life.xu, 1000, 'tiền đặt trước phải hoàn trả đủ');
  assert.equal(state.transfer.pending, null);
  assert.equal(send.calls.length, 1);
});

await test('createTransfer: ghi lần chốt hỏng (quota) → ROLLBACK RAM, pending còn nguyên → recover xong thì sạch', async () => {
  const storage = strStore();
  storage.setItem(KEY_SAVE, JSON.stringify(ramState({ xu: 1000 })));
  const state = loadDisk(storage);
  let release;
  const calls = [];
  const send = async (p) => {
    calls.push({ ...p });
    const receipt = { v: 1, u: p.u, k: p.k, dir: p.dir, xu: p.xu, outcome: 'applied', purseAfter: 100 };
    if (calls.length === 1) return new Promise((res) => { release = () => res({ ok: true, receipt }); }); // lần 1: ack treo có kiểm soát
    return { ok: true, receipt }; // lần sau: máy chủ khử trùng lặp theo khóa, trả ngay
  };
  const c = makeController({ state, storage, send });
  const p1 = c.submit('deposit', 100); // reserve ok: local 900, serial 1, pending
  await tick();
  assert.equal(state.life.xu, 900);
  storage.fail = true; // quota hỏng đúng lúc ghi lần chốt
  release();
  const r1 = await p1;
  assert.equal(r1.ok, false); assert.equal(r1.err, 'transfer_storage');
  assert.equal(state.transfer.pending?.k, calls[0].k, 'RAM phải VẪN giữ pending (không mất dấu vết)');
  assert.equal(state.life.xu, 900, 'RAM không bị ghi nửa chừng');
  const disk = loadDisk(storage);
  assert.equal(disk.transfer.pending?.k, calls[0].k, 'disk cũng còn pending');
  assert.equal(disk.transfer.serial, 1);
  storage.fail = null;
  const r2 = await c.recover();
  assert.equal(r2.ok, true); assert.equal(r2.purse, 100);
  assert.equal(state.transfer.pending, null);
  assert.equal(calls.length, 2); assert.equal(calls[1].k, calls[0].k, 'recover gửi lại cùng khóa (máy chủ khử trùng lặp)');
  assert.equal(state.life.xu, 900);
});

await test('createTransfer: tab cũ (serial thua) KHÔNG được ghi đè bản mới hơn trên disk', async () => {
  const storage = strStore();
  const state = ramState({ xu: 900, serial: 1, pending: { k: 'stalekk01', dir: 'deposit', xu: 100, u: 'u1', mode: 'server', at: 1 } });
  const newer = ramState({ xu: 700, serial: 2, pending: { k: 'othertab1', dir: 'withdraw', xu: 50, u: 'u1', mode: 'server', at: 2 } });
  const disk = JSON.stringify(newer); // tab khác đã tiến 1 serial và có pending riêng
  storage.setItem(KEY_SAVE, disk);
  const send = sendMock();
  const c = makeController({ state, storage, send }); // RAM của tab này là bản CŨ
  const r = await c.recover();
  assert.equal(r.ok, false); assert.equal(r.err, 'transfer_storage');
  assert.equal(storage.getItem(KEY_SAVE), disk, 'disk phải nguyên từng byte — tab cũ không được ghi đè');
  assert.equal(state.transfer.pending?.k, 'stalekk01', 'pending tab cũ còn nguyên để xử lý sau');
});

await test('createTransfer: pending chế độ máy chủ + máy chủ ngoại tuyến → KHÔNG fallback, chờ, gửi 0 lần', async () => {
  const storage = strStore();
  const state = ramState({ xu: 900, serial: 1, pending: { k: 'offline01', dir: 'deposit', xu: 100, u: 'u1', mode: 'server', at: 1 } });
  const disk = JSON.stringify(state);
  storage.setItem(KEY_SAVE, disk);
  const send = sendMock();
  const c = makeController({ state, storage, send, source: { capable: false, mode: 'local', u: 'u1' } });
  const r = await c.recover();
  assert.equal(r.ok, false); assert.equal(r.err, 'transfer_waiting');
  assert.equal(send.calls.length, 0, 'máy chủ đang ghim thì không được gửi đường khác');
  assert.equal(state.transfer.pending?.k, 'offline01', 'pending giữ nguyên chờ máy chủ');
  assert.equal(storage.getItem(KEY_SAVE), disk);
});

await test('createTransfer: pending của người khác trên máy này → transfer_identity, không gửi', async () => {
  const storage = strStore();
  const state = ramState({ xu: 900, serial: 1, pending: { k: 'owner0001', dir: 'deposit', xu: 100, u: 'userAAAA11', mode: 'server', at: 1 } });
  const disk = JSON.stringify(state);
  storage.setItem(KEY_SAVE, disk);
  const send = sendMock();
  const c = makeController({ state, storage, send, source: { capable: true, mode: 'server', u: 'userBBBB22' } });
  const r = await c.recover();
  assert.equal(r.ok, false); assert.equal(r.err, 'transfer_identity');
  assert.equal(send.calls.length, 0);
  assert.equal(state.transfer.pending?.u, 'userAAAA11', 'pending của chủ cũ không bị đụng');
});

await test('createTransfer: ack đến MUỘN sau khi source() đổi danh tính → KHÔNG được áp tiền vào máy của người khác (resolve phải kiểm identity cả TRƯỚC lẫn SAU send)', async () => {
  const storage = strStore();
  storage.setItem(KEY_SAVE, JSON.stringify(ramState({ xu: 1000 })));
  const state = loadDisk(storage);
  const current = { capable: true, mode: 'server', u: 'userAAAA11' };
  let release;
  const send = async (p) => new Promise((res) => {
    release = () => {
      current.u = 'userBBBB22'; // đổi danh tính trong lúc ack đang trên đường về
      res({ ok: true, receipt: { v: 1, u: p.u, k: p.k, dir: p.dir, xu: p.xu, outcome: 'applied', purseAfter: 500 } });
    };
  });
  const c = makeController({ state, storage, send, source: current });
  const p1 = c.submit('withdraw', 300); // identity TRƯỚC send: userAAAA11 — hợp lệ
  await tick();
  assert.equal(state.transfer.pending?.dir, 'withdraw');
  release();
  const r = await p1;
  assert.equal(r.ok, false, `ack muộn sau khi đổi identity phải bị chặn, đang: ${JSON.stringify(r)}`);
  assert.equal(state.life.xu, 1000, 'không được cộng tiền rút cho máy khi danh tính đã đổi');
  assert.equal(state.transfer.pending?.u, 'userAAAA11', 'pending giữ nguyên chờ xử lý đúng chủ');
});

await test('createTransfer: không có WebLocks (navigator.locks) → fail closed transfer_unavailable, không gửi không ghi', async () => {
  let restore = null;
  const had = globalThis.navigator;
  try {
    if (had?.locks?.request) { // runtime có WebLocks (trình duyệt) — tạm che để mô phỏng môi trường không hỗ trợ
      Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true, writable: true });
      restore = () => { Object.defineProperty(globalThis, 'navigator', { value: had, configurable: true, writable: true }); };
    }
    const storage = strStore(), state = ramState(), send = sendMock();
    const disk0 = null;
    const c = makeController({ state, storage, send, lock: null }); // null đi hết chuỗi default → exclusive chỉ còn navigator.locks
    const r = await c.submit('deposit', 50);
    assert.equal(r.ok, false); assert.equal(r.err, 'transfer_unavailable', 'không có khóa phải fail closed');
    assert.equal(send.calls.length, 0);
    assert.equal(state.life.xu, 1000); assert.equal(state.transfer.serial, 0);
    assert.equal(storage.getItem(KEY_SAVE), disk0, 'không ghi gì xuống disk');
  } finally { restore?.(); }
});

// ============================ đường reload thật qua state.js ============================

await test('pending + serial sống qua saveState/loadState (state.js) — recover sau reload ứng được tiền', async () => {
  const storage = strStore();
  const now = new Date('2026-11-17T10:00:00');
  const s0 = S.createState(now);
  s0.life = { xu: 700 };
  s0.transfer = { v: 1, serial: 1, pending: { k: 'reload001', dir: 'deposit', xu: 300, u: 'u1', mode: 'server', at: 1 }, last: null };
  assert.equal(S.saveState(s0, storage), true);
  const s1 = S.loadState(storage, now);
  assert.equal(s1.transfer?.pending?.k, 'reload001', 'pending phải sống qua reload');
  assert.equal(s1.transfer.serial, 1); assert.equal(s1.life.xu, 700);
  const send = sendMock();
  const c = makeController({ state: s1, storage, storageKey: S.KEY, send });
  const r = await c.recover();
  assert.equal(r.ok, true); assert.equal(r.purse, 300);
  assert.equal(s1.transfer.pending, null); assert.equal(s1.life.xu + send.purse(), 1000);
});

await test('saveState (state.js): tab cũ serial thua bị từ chối ghi — không đè lần chốt của tab khác', async () => {
  const storage = strStore();
  const now = new Date('2026-11-17T10:00:00');
  const newer = S.createState(now);
  newer.life = { xu: 700 };
  newer.transfer = { v: 1, serial: 2, pending: { k: 'othertab9', dir: 'deposit', xu: 100, u: 'u1', mode: 'server', at: 2 }, last: null };
  assert.equal(S.saveState(newer, storage), true);
  const disk = storage.getItem(S.KEY);
  const stale = S.createState(now); // tab cũ còn RAM serial 0
  stale.life = { xu: 999 };
  assert.equal(S.saveState(stale, storage), false, 'serial thua phải bị từ chối');
  assert.equal(storage.getItem(S.KEY), disk, 'bản mới hơn trên disk nguyên vẹn');
  const same = S.createState(now); // cùng serial (tab chính chủ) → được ghi
  same.life = { xu: 700 };
  same.transfer = { v: 1, serial: 2, pending: null, last: null };
  assert.equal(S.saveState(same, storage), true, 'cùng serial (đã chốt xong) được ghi');
});

console.log(fails.length ? `\n${fails.length}/${pass + fails.length} test TRƯỢT:` : `\nĐã qua ${pass}/${pass + fails.length} test.`);
process.exit(fails.length ? 1 : 0);
