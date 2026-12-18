// ============================================================================
//  TEST H1 — HYDRATE 5 KHÓA (realm/phap/incarnation/ascended/lifeXpStart).
//  Spec: docs/designs/HYDRATE-CLOUD-DESIGN.md §1 + §4 mục 1–3.
//    1. Roundtrip 5 khóa giá trị hợp lệ (repro H1: saveState → loadState không được làm rơi khóa).
//    2. Biên từng trường: kẹp về default AN TOÀN của trường đó, KHÔNG reject cả state.
//    3. State cũ pre-P20 (blob không có 5 khóa): load được, realmState suy idx đúng MỘT lần,
//       sau đó idx thủ công thấp hơn rawLevel phải Y NGUYÊN qua save/load (không tự mở cảnh giới),
//       không cộng Phúc Khí / không mở thành tựu khi load.
//  Chạy: node scripts/test-hydrate-roundtrip.mjs  (khuôn scripts/test-game-state.mjs — memStore + assert).
// ============================================================================
import assert from 'node:assert/strict';
import * as S from '../src/game/state.js';
import { realmState, REALMS } from '../src/game/realm.js';

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('✓', name); } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } };
const NOW = new Date('2026-11-17T10:00:00');

function memStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}
/** nạp một blob JSON thô như thể nó nằm trên đĩa từ trước */
function loadRaw(obj, storage = memStore()) {
  storage.setItem(S.KEY, JSON.stringify(obj));
  return S.loadState(storage, NOW);
}
const baseBlob = (over = {}) => ({ v: 1, player: null, profiles: [], phucKhi: 10, sticks: [], ...over });

// --- 1. Roundtrip 5 khóa (repro H1 — HYDRATE-CLOUD-DESIGN §4.1) ---------------------------------------------
test('H1 roundtrip: 5 khóa giá trị hợp lệ sống qua saveState → loadState', () => {
  const storage = memStore();
  const s = S.createState(NOW);
  s.realm = { idx: 2, tries: 1, last: 123 };
  s.phap = { khinhcong: 2 };
  s.incarnation = { chart: { can: 1 }, at: 1, n: 1 };
  s.ascended = { at: 1, count: 1 };
  s.lifeXpStart = 777;
  assert.ok(S.saveState(s, storage));
  const t = S.loadState(storage, NOW);
  assert.deepEqual(t.realm, { idx: 2, tries: 1, last: 123 }, 'realm phải nguyên vẹn');
  assert.deepEqual(t.phap, { khinhcong: 2 }, 'phap phải nguyên vẹn (Phúc Khí đã trả không mất)');
  assert.deepEqual(t.incarnation, { chart: { can: 1 }, at: 1, n: 1 }, 'incarnation phải nguyên vẹn');
  assert.deepEqual(t.ascended, { at: 1, count: 1 }, 'ascended phải nguyên vẹn');
  assert.equal(t.lifeXpStart, 777, 'lifeXpStart phải nguyên vẹn (chuẩn kiếp cho weigh)');
});

// --- 2. Biên từng trường (HYDRATE-CLOUD-DESIGN §1.2 + §4.2) ---------------------------------------------------
test('biên realm: idx −1→0, 6 giữ nguyên, 7→0 (fail-safe — hỏng KHÔNG tự mở cảnh giới cao nhất); tries âm→0; last sai kiểu→null', () => {
  const a = loadRaw(baseBlob({ realm: { idx: -1, tries: -3, last: 'x' } }));
  assert.deepEqual(a.realm, { idx: 0, tries: 0, last: null });
  const b = loadRaw(baseBlob({ realm: { idx: 6, tries: 2, last: 5 } }));
  assert.deepEqual(b.realm, { idx: 6, tries: 2, last: 5 }, 'idx 6 (Đắc Đạo) hợp lệ phải giữ');
  const c = loadRaw(baseBlob({ realm: { idx: 7, tries: 0, last: null } }));
  assert.equal(c.realm.idx, 0, `idx 7 vượt đỉnh phải rơi về 0 (fail-safe đã duyệt) — dữ liệu hỏng không được tự cho người chơi cảnh giới cao nhất ${REALMS.length - 1}`);
  const d = loadRaw(baseBlob({ realm: { idx: 7.5, tries: 0, last: null } }));
  assert.equal(d.realm.idx, 0, 'idx không nguyên → 0');
});

test('biên phap: tier 0/3 giữ, 4→3 (kẹp, không bỏ); id lạ giữ nguyên (forward-compat); value sai kiểu → bỏ cặp đó', () => {
  const a = loadRaw(baseBlob({ phap: { khinhcong: 0 } }));
  assert.ok('khinhcong' in a.phap, 'tier 0 phải được GIỮ (kẹp trong 0..3), không bị bỏ cặp');
  assert.equal(a.phap.khinhcong, 0);
  const b = loadRaw(baseBlob({ phap: { khinhcong: 3 } }));
  assert.equal(b.phap.khinhcong, 3, 'tier 3 hợp lệ giữ nguyên');
  const c = loadRaw(baseBlob({ phap: { khinhcong: 4 } }));
  assert.ok('khinhcong' in c.phap, 'tier 4 phải KẸP về 3 — không được bỏ (bỏ = mất Phúc Khí đã trả)');
  assert.equal(c.phap.khinhcong, 3);
  const d = loadRaw(baseBlob({ phap: { phap_tuong_lai_v9: 2 } }));
  assert.equal(d.phap.phap_tuong_lai_v9, 2, 'id lạ phải giữ nguyên (forward-compat với bản mới hơn)');
  const e = loadRaw(baseBlob({ phap: { khinhcong: 'a', tichcoc: 1 } }));
  assert.equal(e.phap.khinhcong, undefined, "value 'a' → bỏ đúng cặp đó");
  assert.equal(e.phap.tichcoc, 1, 'cặp khác sống tiếp');
});

test('biên incarnation/ascended: sai cấu trúc → null (chỉ rơi default của trường)', () => {
  for (const bad of ['junk', 5, null, { chart: 5, at: 1, n: 1 }, { chart: {}, at: 'x', n: 1 }, { chart: {}, at: 1, n: -1 }]) {
    assert.equal(loadRaw(baseBlob({ incarnation: bad })).incarnation, null, `incarnation ${JSON.stringify(bad)} → null`);
  }
  for (const bad of ['junk', 5, { at: 1 }, { at: 'x', count: 1 }, { at: 1, count: -2 }]) {
    assert.equal(loadRaw(baseBlob({ ascended: bad })).ascended, null, `ascended ${JSON.stringify(bad)} → null`);
  }
});

test('biên lifeXpStart: 0 và 2^53 giữ nguyên; sai kiểu → null', () => {
  assert.equal(loadRaw(baseBlob({ lifeXpStart: 0 })).lifeXpStart, 0, '0 là số hữu hạn ≥0 — giữ');
  assert.equal(loadRaw(baseBlob({ lifeXpStart: 2 ** 53 })).lifeXpStart, 2 ** 53);
  assert.equal(loadRaw(baseBlob({ lifeXpStart: 'abc' })).lifeXpStart, null);
  assert.equal(loadRaw(baseBlob({ lifeXpStart: -5 })).lifeXpStart, null);
});

test('một trường hỏng KHÔNG làm cả state bị reject (profiles/phucKhi tốt vẫn load được)', () => {
  const t = loadRaw(baseBlob({ realm: 'rác', phap: 7, incarnation: [], ascended: 'x', lifeXpStart: {} }));
  assert.equal(t.phucKhi, 10, 'phucKhi tốt phải còn');
  assert.deepEqual(t.profiles, [], 'profiles tốt phải còn');
  assert.equal(t.lifeXpStart, null);
});

// --- 3. State cũ pre-P20 (HYDRATE-CLOUD-DESIGN §1.3 + §4.3) ---------------------------------------------------
test('state cũ thiếu 5 khóa: load được, defaults đúng; realmState suy idx từ rawLevel ĐÚNG MỘT LẦN', () => {
  const t = loadRaw(baseBlob()); // blob không hề có 5 khóa
  assert.equal(t.realm, null); assert.deepEqual(t.phap, {}); assert.equal(t.incarnation, null);
  assert.equal(t.ascended, null); assert.equal(t.lifeXpStart, null);
  const r = realmState(t, 25); // cấp 25 → Nguyên Anh (idx 4)
  assert.equal(r.idx, 4, 'suy đúng một lần theo chú thích realm.js:22-23 (không tước quyền đã mở)');
  const again = realmState(t, 25);
  assert.equal(again.idx, 4, 'lần sau không suy lại');
});

test('không tự mở cảnh giới: idx thủ công THẤP hơn rawLevel phải y nguyên qua save/load', () => {
  const storage = memStore();
  const s = S.createState(NOW);
  s.phucKhi = 50;
  s.realm = { idx: 1, tries: 0, last: null }; // người cố ý dừng ở Luyện Khí dù cấp thô 25
  s.xp = 9999;
  S.saveState(s, storage);
  const t = S.loadState(storage, NOW);
  assert.equal(t.realm?.idx, 1, 'idx phải y nguyên — hydrate không được để realmState suy lại theo rawLevel khi blob ĐÃ có realm');
});

test('load KHÔNG cộng thưởng / KHÔNG mở thành tựu (so snapshot phucKhi + achievements)', () => {
  const storage = memStore();
  const s = S.createState(NOW);
  s.phucKhi = 77; s.xp = 123; s.achievements = { first_chart: 1 };
  s.realm = { idx: 3, tries: 2, last: 9 }; s.phap = { khinhcong: 1 }; s.lifeXpStart = 55;
  S.saveState(s, storage);
  const t = S.loadState(storage, NOW);
  assert.equal(t.phucKhi, 77, 'không cộng Phúc Khí khi load');
  assert.equal(t.xp, 123, 'không cộng xp khi load');
  assert.deepEqual(Object.keys(t.achievements), ['first_chart'], 'không mở thành tựu mới khi load');
});

console.log(passed === 9 ? `\n✅ ${passed}/9 hydrate` : `\n${9 - passed} test TRƯỢT (xem ✗ trên)`);
