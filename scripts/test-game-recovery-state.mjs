// ============================================================================
//  TEST KHÔI PHỤC STATE (H1 — hydrate 5 khóa realm/phap/incarnation/ascended/lifeXpStart).
//  Thuần Node, không DB, không DOM — theo khuôn scripts/test-game-state.mjs.
//  Chạy: node scripts/test-game-recovery-state.mjs
//  Nguồn shape thật: realm.js:24 (s.realm), realm.js:74-85 (s.phap), luanhoi.js:87 (s.incarnation),
//  luanhoi.js:89 (s.ascended), main.js:1024 (state.lifeXpStart). Đặc tả: docs/designs/HYDRATE-CLOUD-DESIGN.md §1.
//  Lưu ý: file này chỉ DÙNG các module có sẵn, không tự bịa khóa/text ngoài 5 khóa của thiết kế.
// ============================================================================
import assert from 'node:assert/strict';
import * as S from '../src/game/state.js';
import { REALMS, realmState, effectiveLevel, phapState, phapTier, learn } from '../src/game/realm.js';
import { reborn, ascend } from '../src/game/luanhoi.js';

let passed = 0;
const fails = [];
const test = (name, fn) => {
  try { fn(); passed++; console.log('✓', name); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
};
const NOW = new Date('2026-11-17T10:00:00');

function memStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), keys: () => [...m.keys()], _m: m };
}
// save → load qua storage thật (chuỗi JSON) — đúng đường reload của game
const roundtrip = (s) => { const st = memStore(); assert.ok(S.saveState(s, st), 'saveState phải ghi được'); return S.loadState(st, NOW); };
// blob JSON không có khóa nào của P20/P21 (bản lưu người chơi cũ)
const legacyBlob = () => {
  const s = S.createState(NOW);
  s.phucKhi = 88; s.xp = 88;
  s.profiles = [{ id: 'p1', label: 'Bản thân' }];
  s.achievements = { first_chart: 1700000000000 };
  const raw = JSON.parse(JSON.stringify(s));
  for (const k of ['realm', 'phap', 'incarnation', 'ascended', 'lifeXpStart']) delete raw[k];
  return raw;
};
const blob = (over) => Object.assign(legacyBlob(), over);
const loadBlob = (raw) => { const st = memStore(); st.setItem(S.KEY, JSON.stringify(raw)); return S.loadState(st, NOW); };

// 1) REPRO H1: 5 khóa với shape thật phải sống qua save/load
test('Roundtrip 5 khóa shape thật (realm/phap/incarnation/ascended/lifeXpStart)', () => {
  const s = S.createState(NOW);
  s.phucKhi = 300;
  s.realm = { idx: 2, tries: 3, last: 1700000000000 };
  s.phap = { khinhcong: 2, trachphap: 1 };
  s.incarnation = { chart: { year: 1950, month: 3, day: 5, hour: 10, minute: 30, gender: 'nam', fictional: true }, at: 1700000000000, n: 2 };
  s.ascended = { at: 1700000000000, count: 1 };
  s.lifeXpStart = 777;
  const l = roundtrip(s);
  assert.equal(l.v, 1);
  assert.deepEqual(l.realm, { idx: 2, tries: 3, last: 1700000000000 }, `realm bị mất khi reload: ${JSON.stringify(l.realm)}`);
  assert.deepEqual(l.phap, { khinhcong: 2, trachphap: 1 }, `phap (đã trả Phúc Khí) bị mất khi reload: ${JSON.stringify(l.phap)}`);
  assert.deepEqual(l.incarnation, { chart: { year: 1950, month: 3, day: 5, hour: 10, minute: 30, gender: 'nam', fictional: true }, at: 1700000000000, n: 2 }, `incarnation bị mất khi reload: ${JSON.stringify(l.incarnation)}`);
  assert.deepEqual(l.ascended, { at: 1700000000000, count: 1 }, `ascended bị mất khi reload: ${JSON.stringify(l.ascended)}`);
  assert.equal(l.lifeXpStart, 777, `lifeXpStart bị mất khi reload: ${JSON.stringify(l.lifeXpStart)}`);
  assert.equal(l.phucKhi, 300);
});

// 2) Roundtrip qua NGƯỜI VIẾT thật của các khóa (không gán tay)
test('Roundtrip qua người viết thật: learn/phapState, reborn/incarnation, ascend/ascended, realmState/realm', () => {
  const s = S.createState(NOW);
  s.phucKhi = 500; s.xp = 500;
  assert.equal(learn(s, 'khinhcong', { yongWx: '木', realmIdx: 1 }).ok, true, 'học tầng 1');
  assert.equal(learn(s, 'khinhcong', { yongWx: '木', realmIdx: 1 }).ok, true, 'học tầng 2');
  assert.equal(phapTier(s, 'khinhcong'), 2);
  reborn(s, { year: 1950, month: 3, day: 5, hour: 10, minute: 30, gender: 'nam', fictional: true });
  assert.equal(s.incarnation.n, 1);
  ascend(s, {});
  assert.equal(s.ascended.count, 1);
  realmState(s, 25); // người chơi cũ cấp 25 → suy idx một lần
  s.lifeXpStart = 777;
  const l = roundtrip(s);
  assert.equal(phapTier(l, 'khinhcong'), 2, `phap tier phải giữ qua reload (đã trả 40+80 PK), đang: ${phapTier(l, 'khinhcong')}`);
  assert.ok(l.incarnation && l.incarnation.n === 1, `incarnation phải giữ qua reload: ${JSON.stringify(l.incarnation)}`);
  assert.ok(l.ascended && l.ascended.count === 1, `ascended phải giữ qua reload: ${JSON.stringify(l.ascended)}`);
  assert.equal(realmState(l, 25).idx, 4, 'cảnh giới đã suy phải giữ nguyên sau reload');
});

// 3) Bản cũ pre-P20 THIẾU 5 khóa: load ok, default đúng nghĩa cũ, không thưởng lại gì khi load
test('Legacy thiếu 5 khóa: load ok, mặc định đúng, suy cảnh giới theo cấp ĐÚNG MỘT lần, không cộng thưởng', () => {
  const raw = legacyBlob();
  const st = memStore(); st.setItem(S.KEY, JSON.stringify(raw));
  const s = S.loadState(st, NOW);
  assert.equal(s.phucKhi, 88, 'Phúc Khí bản cũ phải nguyên');
  assert.deepEqual(s.achievements, { first_chart: 1700000000000 }, 'thành tựu không được mở thêm khi load');
  assert.ok(s.realm == null, `realm mặc định phải rỗng với bản cũ, đang: ${JSON.stringify(s.realm)}`);
  assert.deepEqual(phapState(s), {}, 'phap mặc định rỗng (chưa học môn nào)');
  assert.equal(phapTier(s, 'khinhcong'), 0);
  assert.ok(s.incarnation == null && s.ascended == null && s.lifeXpStart == null, 'kiếp/phi thăng mặc định rỗng');
  assert.equal(realmState(s, 25).idx, 4, 'người cũ cấp 25 giữ cảnh giới tương ứng (Nguyên Anh) — suy đúng MỘT lần');
  const l = roundtrip(s);
  assert.equal(realmState(l, 25).idx, 4, 'sau reload vẫn cảnh giới đó');
  assert.equal(l.phucKhi, 88);
  assert.deepEqual(l.achievements, { first_chart: 1700000000000 }, 'reload không tự mở thành tựu');
});

// 4) Người cố tình DỪNG đột phá: idx thấp hơn cấp phải giữ nguyên — không tự mở cảnh giới khi reload
test('realm.idx thấp hơn cấp (dừng cố ý): save/load giữ nguyên idx, không nhảy theo cấp', () => {
  const s = loadBlob(blob({ phucKhi: 500, xp: 500, realm: { idx: 2, tries: 1, last: 123 } }));
  assert.equal(realmState(s, 25).idx, 2, `idx phải theo blob (2), không suy lại theo cấp 25 (4). Đang: ${JSON.stringify(s.realm)}`);
  assert.equal(effectiveLevel(s, 25), 14, 'cấp hiệu lực kẹp ở trần Trúc Cơ (14), không phải 25');
  const l = roundtrip(s);
  assert.equal(realmState(l, 25).idx, 2, `reload xong idx vẫn 2, đang: ${JSON.stringify(l.realm)}`);
  assert.equal(effectiveLevel(l, 25), 14);
});

// 5) Realm HỎNG trong blob: không được suy lại theo cấp (tự mở cảnh giới cao)
test('realm hỏng (idx tràn/sai kiểu): giữ khóa, kẹp trong biên, KHÔNG tự suy cảnh giới cao theo cấp', () => {
  // a) object nhưng giá trị tràn/âm/sai kiểu
  const a = loadBlob(blob({ phucKhi: 500, xp: 500, realm: { idx: 99, tries: -3, last: 'x' } }));
  assert.ok(a.realm != null, `realm hỏng cũng phải giữ khóa (bỏ đi ⇒ realmState suy lại ⇒ tự mở cảnh giới). Đang: ${JSON.stringify(a.realm)}`);
  const ia = realmState(a, 25).idx;
  assert.ok(Number.isInteger(ia) && ia >= 0 && ia <= REALMS.length - 1, `idx phải kẹp trong 0..${REALMS.length - 1}, đang ${ia}`);
  assert.notEqual(ia, 4, 'không được ra đúng idx suy-từ-cấp (4) — phải kẹp theo blob (99→6)');
  assert.ok(realmState(a, 25).tries >= 0, 'tries âm phải kẹp ≥ 0');
  assert.ok(realmState(a, 25).last == null, 'last sai kiểu phải về null');
  // b) realm là chuỗi rác
  const b = loadBlob(blob({ phucKhi: 500, xp: 500, realm: 'rác' }));
  const ib = realmState(b, 25).idx;
  assert.notEqual(ib, 4, `realm hỏng hoàn toàn không được suy theo cấp 25 (đang ${ib}) — phải xử lý an toàn (kẹp/về 0), không tự mở`);
  assert.ok(Number.isInteger(ib) && ib >= 0 && ib <= REALMS.length - 1);
});

// 6a) phap tier sai kiểu phải FINITE trong 0..3 — tier ĐÃ TRẢ Phúc Khí không được biến mất
test('phap giá trị sai: kẹp còn 0..3 (9→3, 1e21→3), không bỏ mất tier đã trả tiền', () => {
  const s = loadBlob(blob({ phucKhi: 55, phap: { khinhcong: 9, kimcuong: -1, thuythuong: 1e21 } }));
  assert.ok(s.phap != null && typeof s.phap === 'object', `phap phải còn: ${JSON.stringify(s.phap)}`);
  for (const [id, t] of Object.entries(s.phap)) {
    assert.ok(Number.isInteger(t) && t >= 0 && t <= 3, `tier ${id}=${JSON.stringify(t)} phải là số nguyên 0..3`);
  }
  assert.equal(phapTier(s, 'khinhcong'), 3, `tier 9 phải kẹp còn 3 (đã trả 40+80+160 PK; bỏ đi là mất tiền) — đang ${phapTier(s, 'khinhcong')}`);
  assert.equal(phapTier(s, 'thuythuong'), 3, `tier 1e21 phải kẹp còn 3 — đang ${phapTier(s, 'thuythuong')}`);
  assert.equal(phapTier(s, 'kimcuong'), 0, 'tier -1 chưa từng hợp lệ → 0');
});

// 6b) phap: id lạ (bản mới hơn) giữ nguyên (forward-compat); cặp value chuỗi/null bỏ; một trường hỏng không hủy cả state
test('phap id lạ giữ nguyên, value chuỗi/null bỏ cặp; một trường hỏng không hủy cả state', () => {
  const s = loadBlob(blob({
    phucKhi: 55,
    profiles: [{ id: 'p1', label: 'Bản thân' }],
    phap: { weirdmon: 2, khinhcong: 1, tichcoc: 'a', vongkhi: null },
  }));
  assert.equal(phapTier(s, 'weirdmon'), 2, `id lạ (chưa biết — bản lưu từ bản game mới hơn) phải giữ nguyên, đang ${phapTier(s, 'weirdmon')}`);
  assert.equal(phapTier(s, 'khinhcong'), 1, 'id biết, giá trị hợp lệ giữ nguyên');
  assert.equal(phapTier(s, 'tichcoc'), 0, 'value chuỗi rác → bỏ cặp (chưa học)');
  assert.equal(phapTier(s, 'vongkhi'), 0, 'value null → bỏ cặp');
  assert.equal(s.phucKhi, 55, 'một trường hỏng không được reject cả state (phucKhi giữ)');
  assert.equal(s.profiles.length, 1, 'profiles không bị ảnh hưởng');
});

// 7) incarnation/ascended/lifeXpStart sai cấu trúc → rỗng; giá trị biên hợp lệ giữ nguyên
test('incarnation/ascended hỏng → null; lifeXpStart sai kiểu → null, còn 0 và số lớn thì giữ', () => {
  const a = loadBlob(blob({ incarnation: 42, ascended: 'x', lifeXpStart: 'abc' }));
  assert.ok(a.incarnation == null, `incarnation sai kiểu phải rỗng, đang ${JSON.stringify(a.incarnation)}`);
  assert.ok(a.ascended == null, `ascended sai kiểu phải rỗng, đang ${JSON.stringify(a.ascended)}`);
  assert.ok(a.lifeXpStart == null, `lifeXpStart sai kiểu phải rỗng, đang ${JSON.stringify(a.lifeXpStart)}`);
  const b = loadBlob(blob({ lifeXpStart: 0 }));
  assert.equal(b.lifeXpStart, 0, `lifeXpStart = 0 là giá trị hợp lệ phải giữ (không rơi về null/rác), đang: ${JSON.stringify(b.lifeXpStart)}`);
  const c = loadBlob(blob({ lifeXpStart: 9007199254740991 }));
  assert.equal(c.lifeXpStart, 9007199254740991, 'lifeXpStart lớn phải giữ nguyên');
  const d = loadBlob(blob({ incarnation: { at: 'sai', n: -5 }, ascended: { at: 1 } }));
  assert.ok(d.incarnation == null, 'incarnation thiếu chart/sai kiểu bên trong → null');
  assert.ok(d.ascended == null, 'ascended thiếu count → null');
});

// 8) KHÔNG thưởng lại / không mở gì khi load: phucKhi + achievements đóng băng qua reload (kể cả khi có 5 khóa)
test('Load không cộng Phúc Khí, không mở thành tựu, không đụng xp', () => {
  const s = S.createState(NOW);
  s.phucKhi = 299; s.xp = 500; s.lifeXpStart = 500;
  s.realm = { idx: 3, tries: 2, last: 1 };
  s.phap = { khinhcong: 3 };
  s.achievements = { first_chart: 1 };
  const before = JSON.stringify({ p: s.phucKhi, x: s.xp, a: s.achievements, r: s.realm, f: s.phap });
  const l = roundtrip(s);
  const after = JSON.stringify({ p: l.phucKhi, x: l.xp, a: l.achievements, r: l.realm, f: l.phap });
  assert.equal(after, before, `load phải trung tính với tiền/cảnh giới/thành tựu\n  trước: ${before}\n  sau:   ${after}`);
});

console.log(fails.length ? `\n${fails.length}/${passed + fails.length} test TRƯỢT:` : `\nĐã qua ${passed}/${passed + fails.length} test.`);
if (fails.length) process.exit(1);
