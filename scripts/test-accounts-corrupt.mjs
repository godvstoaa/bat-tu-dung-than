// ============================================================================
//  TEST [GUARD CORRUPT] Accounts DO (worker/accounts.js) — chạy OFFLINE node thuần,
//  mock 'cloudflare:workers' qua cùng hook test-quan-room-harden. Chứng minh:
//   · getSave: mảnh savec:* thiếu → cờ corrupt=true (đối chiếu m.len), không im lặng
//   · exportData: body cụt/garbage → RESOLVE với state:null + corrupt:true, KHÔNG throw
//     (throw cũ = GET /api/auth/export 500 lặp vĩnh viễn cho đúng uid)
//   · bản lành: state parse đúng, corrupt falsy — không hồi quy
//  Chạy: node scripts/test-accounts-corrupt.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { register } from 'node:module';

register(new URL('./_quan-room-harden-hook.mjs', import.meta.url).href, import.meta.url);
// import ĐỘNG sau register: hook phải cài xong trước khi nạp 'cloudflare:workers'
const { Accounts } = await import('../worker/accounts.js');

let passed = 0;
const test = (name, fn) =>
  fn().then(() => { passed++; console.log('✓', name); }, (e) => { console.error('✗', name, '\n ', e.message); process.exitCode = 1; });

// storage giả khớp bề mặt DO storage.sync: get(key|arr) → value|Map, put(obj|k,v), delete(k|arr)
function makeStore(seedEntries = {}) {
  const m = new Map(Object.entries(seedEntries));
  return {
    map: m,
    async get(k) {
      if (Array.isArray(k)) return new Map(k.filter((x) => m.has(x)).map((x) => [x, m.get(x)]));
      return m.get(k);
    },
    async put(k, v) {
      if (k && typeof k === 'object') { for (const [kk, vv] of Object.entries(k)) m.set(kk, vv); return; }
      m.set(k, v);
    },
    async delete(k) { if (Array.isArray(k)) { for (const x of k) m.delete(x); return; } m.delete(k); },
  };
}
const makeDo = (seedEntries) => new Accounts({ storage: makeStore(seedEntries) }, {});
const seedAcct = (uid) => ({ [`acct:${uid}`]: { uid, created: 1, name: 'Thử', guestLinked: false, deleteAt: null }, [`ids:${uid}`]: [['email', 'a@b.c']] });

await test('bản lành: exportData parse đúng state, corrupt falsy', async () => {
  const body = '{"xp":5,"wardrobe":{"owned":["ao-vang"]}}';
  const d = makeDo({ ...seedAcct('u1'), 'save:u1': { rev: 1, n: 1, len: body.length, updated: 1 }, 'savec:u1:0': body });
  const r = await d.exportData('u1');
  assert.equal(r.account.uid, 'u1');
  assert.equal(r.save.state.xp, 5);
  assert.equal(r.save.corrupt, false);
});

await test('mảnh savec:* thiếu: getSave đánh dấu corrupt theo m.len', async () => {
  const d = makeDo({
    ...seedAcct('u2'),
    'save:u2': { rev: 1, n: 2, len: 20, updated: 1 },
    'savec:u2:0': '{"xp":', // savec:u2:1 bị mất (sự cố storage)
  });
  const sv = await d.getSave('u2');
  assert.equal(sv.corrupt, true);
  assert.equal(sv.len, 20);
});

await test('body cụt (mảnh mất): exportData RESOLVE với state null + corrupt true, KHÔNG throw', async () => {
  const d = makeDo({
    ...seedAcct('u2'),
    'save:u2': { rev: 1, n: 2, len: 20, updated: 1 },
    'savec:u2:0': '{"xp":',
  });
  const r = await d.exportData('u2'); // trước đây JSON.parse nổ tại đây → 500 lặp vĩnh viễn
  assert.equal(r.save.state, null);
  assert.equal(r.save.corrupt, true);
});

await test('body garbage (đủ len nhưng không phải JSON): state null + corrupt true', async () => {
  const d = makeDo({ ...seedAcct('u3'), 'save:u3': { rev: 1, n: 1, len: 9, updated: 1 }, 'savec:u3:0': 'garbage99' });
  const r = await d.exportData('u3');
  assert.equal(r.save.state, null);
  assert.equal(r.save.corrupt, true);
});

await test('không có bản lưu: save null như cũ (không hồi quy)', async () => {
  const d = makeDo({ ...seedAcct('u4') });
  const r = await d.exportData('u4');
  assert.equal(r.save, null);
});

console.log(`xong — ${passed}/5 case pass`);
process.exit(process.exitCode || 0);
