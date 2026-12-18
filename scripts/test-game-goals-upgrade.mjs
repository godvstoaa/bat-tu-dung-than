// Hợp đồng mục tiêu theo tiến trình; chạy riêng: node scripts/test-game-goals-upgrade.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { goalsFor, realmIdxMirror, progressMilestones, LONG_ACHIEVEMENTS } from '../src/game/goals.js';
import { xpFor } from '../src/game/progress.js';

const freeze = (value) => {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
};
const classics = (n, score = 0.6) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`case-${i}`, score]));
const goal = (state, id, context) => goalsFor(state, context).find((entry) => entry.id === id);

test('Đọc lặp lại là tất định, không khởi tạo accessor hoặc cấp thưởng trên state đóng băng', () => {
  const state = freeze({ xp: 2000, phucKhi: 50, life: {}, home: null, phap: null, classical: {}, achievements: {} });
  const context = freeze({ reading: false, meditated: 20 });
  const before = structuredClone(state);
  const first = goalsFor(state, context);
  assert.deepEqual(goalsFor(state, context), first);
  progressMilestones(state);
  assert.deepEqual(state, before);
  assert.equal(Object.hasOwn(state, 'realm'), false);
  assert.equal(Object.hasOwn(state, 'goalsDone'), false);
});

test('Người mới có ba hướng khả thi, không lặp tutorial hay nhận nhiệm vụ chết/phi thăng', () => {
  const goals = goalsFor({ xp: 0, realm: { idx: 0 } });
  assert.equal(goals.length, 3);
  assert.equal(new Set(goals.map((g) => g.id)).size, 3);
  assert.deepEqual(new Set(goals.map((g) => g.action?.kind)), new Set(['life', 'homes', 'cases']));
  for (const g of goals) {
    assert.ok(g.title && g.hint && Array.isArray(g.missing));
    assert.ok(!['laso', 'dagian', 'ngheoai', 'kiepmoi', 'phithang', 'phaikhoidau'].includes(g.id));
    assert.ok(!/đầu thai|chết|phi thăng/i.test(g.title));
    assert.equal(g.go ?? null, null);
  }
});

test('Realm cũ suy từ XP, realm đã lưu luôn có quyền quyết định', () => {
  assert.equal(realmIdxMirror({ xp: xpFor(4) }), 0);
  assert.equal(realmIdxMirror({ xp: xpFor(5) }), 1);
  assert.equal(realmIdxMirror({ xp: xpFor(10) }), 2);
  assert.equal(realmIdxMirror({ xp: xpFor(40), realm: { idx: 0 } }), 0);
  assert.equal(realmIdxMirror({ xp: xpFor(40), realm: { idx: 2 } }), 2);
  assert.equal(realmIdxMirror({ xp: xpFor(40), realm: { idx: 999 } }), 0);
});

test('Luyện Khí cần cấp 5 và Âm Đức Bình Thường, không cần tĩnh tọa', () => {
  const state = { xp: xpFor(5), realm: { idx: 0 }, life: { amduc: { score: -1 } } };
  const missing = goal(state, 'luyenkhi').missing;
  assert.equal(missing.length, 1);
  assert.match(missing[0], /Bình Thường/);
  assert.doesNotMatch(missing.join(' '), /tĩnh tọa|giây/i);
  state.life.amduc.score = 0;
  assert.deepEqual(goal(state, 'luyenkhi', { reading: false, meditated: 0 }).missing, []);
  state.realm.idx = 1;
  assert.equal(goal(state, 'luyenkhi'), undefined);
});

test('Trúc Cơ chỉ nêu các điều kiện còn thiếu; biên cấp/Âm Đức/Nghiệp/tĩnh tọa đúng', () => {
  const state = { xp: xpFor(9), realm: { idx: 1 }, phap: { khinhcong: 1 }, life: { amduc: { score: 4 }, nghiep: 10 } };
  const missing = goal(state, 'trucco', { meditated: 59 }).missing;
  assert.equal(missing.length, 4);
  for (const pattern of [/Cấp 10/, /Có Phúc/, /Vướng Bận/, /thêm 1 giây/]) assert.ok(missing.some((s) => pattern.test(s)));
  state.xp = xpFor(10); state.life.amduc.score = 5; state.life.nghiep = 9;
  assert.deepEqual(goal(state, 'trucco', { meditated: 60 }).missing, []);
});

test('Kim Đan dùng reading của ngữ cảnh hôm nay, không tin daily có thể đã cũ', () => {
  const state = { xp: xpFor(15), realm: { idx: 2 }, phap: { khinhcong: 1 }, life: { amduc: { score: 5 }, nghiep: 9 }, daily: { cases: [0] } };
  const missing = goal(state, 'kimdan', { meditated: 60 }).missing;
  assert.equal(missing.length, 1);
  assert.match(missing[0], /án.*hôm nay/);
  assert.deepEqual(goal(state, 'kimdan', { reading: true, meditated: 60 }).missing, []);
  state.realm.idx = 3;
  assert.equal(goal(state, 'kimdan'), undefined);
  assert.ok(goal(state, 'nguyenanh'));
});

test('Pháp môn đầu tiên đã mở mới được gợi ý, giá hợp mệnh đúng và học xong tự ẩn', () => {
  const state = { xp: xpFor(5), realm: { idx: 0 }, phucKhi: 24, player: { yong: { primary: '水' } } };
  assert.equal(goal(state, 'phaikhoidau'), undefined);
  state.realm.idx = 1;
  const first = goal(state, 'phaikhoidau');
  assert.match(first.hint, /An Thần/);
  assert.match(first.hint, /25/);
  assert.match(first.missing.join(' '), /thiếu 1 /);
  assert.equal(first.action.kind, 'life');
  state.phucKhi = 25;
  assert.deepEqual(goal(state, 'phaikhoidau').missing, []);
  state.phap = { anthan: 1 };
  assert.equal(goal(state, 'phaikhoidau'), undefined);
});

test('Nhà dùng own.h; Án Cổ tiến tới mốc kế và hoàn tất có empty state thật', () => {
  const state = { xp: xpFor(40), realm: { idx: 6 }, phap: { khinhcong: 3 }, home: { own: { tier: 'nha' } }, classical: classics(3) };
  assert.equal(goal(state, 'anca').action.kind, 'homes');
  const next = goalsFor(state).find((g) => g.action.kind === 'cases');
  assert.match(next.title, /8/);
  assert.match(next.missing.join(' '), /3\/8/);
  state.home.own = { h: 0 };
  assert.equal(goal(state, 'anca'), undefined);
  state.classical = classics(8);
  assert.deepEqual(goalsFor(state), []);
  assert.equal(Object.hasOwn(state, 'incarnation'), false);
  assert.equal(Object.hasOwn(state, 'ascended'), false);
});

test('Giữ đủ 12 ID thành tựu, predicate khớp metadata và không có field thưởng', () => {
  const ids = ['luyenkhi', 'trucco', 'kimdan', 'nguyenanh', 'phaikhoidau', 'phaidangphong', 'anca', 'kiepdauthai', 'bkiep', 'phithang', 'anco8', 'tulap50'];
  assert.deepEqual(LONG_ACHIEVEMENTS.map((a) => a.id).sort(), [...ids].sort());
  const state = freeze({ xp: xpFor(20), realm: { idx: 4 }, phap: { khinhcong: 3 }, home: { own: { h: 0 } }, incarnation: { n: 3 }, ascended: { count: 1 }, classical: classics(8), life: { earned: 50 } });
  const has = progressMilestones(state);
  assert.deepEqual(Object.keys(has).sort(), [...ids].sort());
  assert.ok(Object.values(has).every((value) => value === true));
  assert.ok(LONG_ACHIEVEMENTS.every((a) => a.name && a.desc && !Object.hasOwn(a, 'reward')));
});

test('Các biên thành tựu không nhận sớm: tầng 3, ba kiếp, 50 đồng và tám án 60%', () => {
  const state = { realm: { idx: 0 }, phap: { khinhcong: 2 }, incarnation: { n: 2 }, life: { earned: 49.9 }, classical: { ...classics(7), eighth: 0.59 } };
  let has = progressMilestones(state);
  for (const id of ['luyenkhi', 'phaidangphong', 'bkiep', 'tulap50', 'anco8', 'anca', 'phithang']) assert.equal(has[id], false);
  assert.equal(has.phaikhoidau, true); assert.equal(has.kiepdauthai, true);
  state.phap.khinhcong = 3; state.incarnation.n = 3; state.life.earned = 50; state.classical.eighth = 0.6;
  has = progressMilestones(state);
  for (const id of ['phaidangphong', 'bkiep', 'tulap50', 'anco8']) assert.equal(has[id], true);
});
