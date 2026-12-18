// Kiểm H6-C (IMPLEMENTATION-HANDOFF) — ≥8 (thiết kế: 12) thành tựu trung/hậu kỳ mở rộng
// evaluator state.js: grant đúng 1 lần, 0 thưởng trong evaluator, không mutate ngoài
// s.achievements, sống qua save→load, không mốc bịa (thongnghiep/giaodichantoan),
// giữ nguyên 12 mốc cũ. Thiết kế: docs/designs/UI-GOALS-DESIGN.md §C + nghiệm thu T2.
// Trạng thái dự kiến khi viết: ĐỎ (amber) — mốc mới CHƯA được định nghĩa/wiring.
// Chạy: node scripts/test-achievements-long.mjs
import assert from 'node:assert/strict';
import * as S from '../src/game/state.js';
import { REALMS } from '../src/game/realm.js';
import { xpFor } from '../src/game/progress.js';

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('✓', name); } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } };

// 12 mốc thiết kế §C (id cố định — implementation phải đúng id này để Sổ Mệnh và save cũ khớp)
const NEW_IDS = ['luyenkhi', 'trucco', 'kimdan', 'nguyenanh', 'phaikhoidau', 'phaidangphong', 'anca', 'kiepdauthai', 'bkiep', 'phithang', 'anco8', 'tulap50'];
const OLD_IDS = ['first_chart', 'family', 'compass', 'first_stick', 'top_stick', 'patience', 'incense7', 'tea60', 'lantern5', 'streak3', 'streak7', 'walker'];

const memStore = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
};

// State kích hoạt đủ 12 predicate §C (dùng key/id hợp lệ với hydrate của H1:
// phap ∈ PHAP_BY tầng 1..3, incarnation/ascended đủ trường, classical ≥0.6×8, life.earned đồng)
function maxState() {
  const s = S.createState();
  s.flags.chartRewarded = ['k1'];
  s.stationsVisited = [...S.STATION_IDS];
  s.realm = { idx: 4, tries: 0, last: null };            // ≥ Luyện Khí/Trúc Cơ/Kim Đan/Nguyên Anh
  s.phap = { khinhcong: 1, ngutphong: 3 };               // tầng đầu ≥1 + một môn đạt tầng 3
  s.home = { own: { h: 3 } };                            // Number.isInteger(own.h) — items.js:121
  s.incarnation = { chart: { label: 'Mây' }, at: 1731800000000, n: 3 }; // 1 kiếp + 3 kiếp
  s.ascended = { count: 1, at: 1731800000000 };
  s.classical = Object.fromEntries(['an1', 'an2', 'an3', 'an4', 'an5', 'an6', 'an7', 'an8'].map((k) => [k, 0.6]));
  s.life = { full: 80, wake: 80, hp: 90, xu: 500000, earned: 50, spent: 0, debt: 0, fainted: 0, last: 0, teaAt: [], bed: null, taxDay: null };
  return s;
}

test('KEY — ACHIEVEMENTS có ≥8/12 mốc trung/hậu kỳ của thiết kế §C (yêu cầu handoff: ≥8)', () => {
  const present = NEW_IDS.filter((id) => S.ACHIEVEMENTS.some((a) => a.id === id));
  assert.ok(present.length >= 8, `chỉ ${present.length}/12 mốc mới trong S.ACHIEVEMENTS (${present.join(',') || 'không có'}); thiếu: ${NEW_IDS.filter((id) => !present.includes(id)).join(',')}`);
});

test('KEY — State đủ 12 predicate → evaluateAchievements grant đủ 12 mốc thiết kế', () => {
  const s = maxState();
  const fresh = S.evaluateAchievements(s).map((a) => a.id);
  for (const id of NEW_IDS) assert.ok(fresh.includes(id), `mốc ${id} phải được grant từ state thoả predicate §C (grant: ${fresh.join(',') || 'không có'})`);
});

test('Idempotent — gọi evaluate lần 2 không grant lại mốc mới, timestamp không đổi', () => {
  const s = maxState();
  S.evaluateAchievements(s);
  const snap = { ...s.achievements };
  const again = S.evaluateAchievements(s).map((a) => a.id);
  for (const id of NEW_IDS) {
    assert.ok(!again.includes(id), `${id} không được grant lần hai`);
    if (snap[id] != null) assert.equal(s.achievements[id], snap[id], `timestamp ${id} phải giữ nguyên`);
  }
});

test('0 thưởng trong evaluator — phucKhi và ví xu (life.xu) không đổi sau evaluate', () => {
  const s = maxState();
  const pk0 = s.phucKhi, xu0 = s.life?.xu ?? 0;
  S.evaluateAchievements(s);
  assert.equal(s.phucKhi, pk0, 'evaluator KHÔNG cộng Phúc Khí (state.js:298-302 chỉ ghi timestamp)');
  assert.equal(s.life?.xu ?? 0, xu0, 'evaluator KHÔNG đụng ví xu');
});

test('Không mutate ngoài s.achievements — state sau evaluate giống hệt bản sao (trừ achievements)', () => {
  const s = maxState();
  const before = structuredClone(s);
  S.evaluateAchievements(s);
  const after = structuredClone(s);
  after.achievements = before.achievements = {};
  assert.deepEqual(after, before, 'đánh giá thành tựu chỉ được ghi s.achievements[id]=timestamp');
});

test('Guard — KHÔNG chứa mốc đình chỉ thongnghiep / giaodichantoan (§C: chưa có dữ kiện, cấm bịa)', () => {
  const ids = S.ACHIEVEMENTS.map((a) => a.id);
  assert.ok(!ids.includes('thongnghiep'), 'career chỉ ở máy chủ, chưa có snapshot — cấm tạo');
  assert.ok(!ids.includes('giaodichantoan'), 'chưa có sổ receipt bền (H4 chờ duyệt) — cấm tạo');
});

test('Guard — 12 mốc cũ giữ nguyên id + tên (không đổi tên nhiệm vụ cũ)', () => {
  const byId = Object.fromEntries(S.ACHIEVEMENTS.map((a) => [a.id, a.name]));
  assert.deepEqual(S.ACHIEVEMENTS.filter((a) => OLD_IDS.includes(a.id)).map((a) => a.id).sort(), [...OLD_IDS].sort(), 'đủ 12 mốc cũ');
  const expectedNames = {
    first_chart: 'Lần đầu gặp thầy', family: 'Gia phả nhỏ', compass: 'Biết đường về', first_stick: 'Thẻ đầu tiên',
    top_stick: 'Thượng thượng', patience: 'Kiên nhẫn', incense7: 'Hương khói', tea60: 'Trà đạo',
    lantern5: 'Đèn trôi', streak3: 'Ba ngày liền', streak7: 'Một tuần thong thả', walker: 'Dạo quán',
  };
  for (const [id, name] of Object.entries(expectedNames)) assert.equal(byId[id], name, `${id} đổi tên`);
});

test('State cũ thiếu realm/phap/incarnation/ascended — load không văng, evaluate không grant mốc mới', () => {
  const mem = memStore();
  const old = S.createState();
  delete old.realm; delete old.phap; delete old.incarnation; delete old.ascended; delete old.home; delete old.life;
  S.saveState(old, mem);
  const s = S.loadState(mem); // xp 0 → mọi predicate mới false
  const fresh = S.evaluateAchievements(s).map((a) => a.id);
  for (const id of NEW_IDS) assert.ok(!fresh.includes(id), `state cũ xp 0 không thể mở ${id}`);
});

test('Mirror đúng — state cũ xp=xpFor(5) (chưa có s.realm) → mở luyenkhi qua mirror realm', () => {
  const mem = memStore();
  const old = S.createState();
  old.xp = xpFor(5); // cấp 5 → realmState mirror lên idx 1 (Luyện Khí) — realm.js:23
  delete old.realm;
  S.saveState(old, mem);
  const s = S.loadState(mem);
  const fresh = S.evaluateAchievements(s).map((a) => a.id);
  assert.ok(fresh.includes('luyenkhi'), `người cũ cấp 5 phải được tính đã tới Luyện Khí (grant: ${fresh.join(',') || 'không có'}) — mirror realmIdxMirror §C`);
});

test('tulap50 biên — earned 49.9 chưa đạt / 50 đạt; giảm earned sau grant KHÔNG xoá thành tựu', () => {
  const under = maxState(); under.life.earned = 49.9;
  assert.ok(!S.evaluateAchievements(under).map((a) => a.id).includes('tulap50'), '49.9 đồng chưa tới mốc 50');
  const s = maxState(); // earned = 50
  S.evaluateAchievements(s);
  assert.ok(s.achievements.tulap50 != null, 'earned 50 đồng phải mở tulap50');
  s.life.earned = 10; // thu nhập là tích luỹ — mốc không tụt
  S.evaluateAchievements(s);
  assert.ok(s.achievements.tulap50 != null, 'grant một lần rồi không xoá khi earned giảm');
});

test('Save→load — thành tựu mới sống qua saveState/loadState (không bị hydrate bỏ)', () => {
  const mem = memStore();
  const s = maxState();
  S.evaluateAchievements(s);
  assert.ok(S.saveState(s, mem), 'save phải thành công với memStore');
  const r = S.loadState(mem);
  for (const id of NEW_IDS) assert.ok(r.achievements[id] != null, `${id} mất sau save→load (hydrate bỏ key hoặc predicate đổi)`);
});

console.log(`\n${passed} test đạt${process.exitCode ? ' — CÓ LỖI' : ''}`);
