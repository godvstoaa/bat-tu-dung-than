// Kiểm H6-B — «Con đường của bạn»: src/game/goals.js THUẦN ĐỌC, tối đa 3 gợi ý CÓ THỂ HÀNH ĐỘNG.
// Thiết kế hiện hành (goals.js — nguồn chính): các nhánh là ĐỘT PHÁ cảnh giới · HỌC pháp đầu tiên ·
// ÁN CỔ (1→3→8) · AN CƯ (nhà). KHÔNG có mục tutorial hay mục đòi đầu thai/phi thăng — khi hết việc
// actionable thì [] hợp lệ. go luôn null (dành cho reader cũ); mục mở đường qua action.kind:
// 'life' (Sinh tồn › Tu luyện), 'cases' (Án Cổ), 'homes' (Nha Môn Địa Ốc).
// Ưu tiên: việc ĐÃ đủ điều kiện (0) → pháp môn được giá (10) → án/nhà (30/40) → đột phá gần (15/25) → xa (55).
// Chạy: node scripts/test-goals-path.mjs
import assert from 'node:assert/strict';
import * as S from '../src/game/state.js';
import { realmState, REALMS } from '../src/game/realm.js';
import { levelOf, xpFor } from '../src/game/progress.js';

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('✓', name); } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } };

// goals.js là nguồn chính hiện hành — import động chỉ để báo đỏ gọn nếu cây hỏng (TDD).
let G = null, importErr = null;
try { G = await import('../src/game/goals.js'); } catch (e) { importErr = e; }
const need = (name, fn) => test(name, () => {
  if (!G) throw new Error(`thiếu module src/game/goals.js — ${importErr?.message ?? 'import thất bại'}`);
  fn();
});

// ---- bộ cốm đoan độc lập với implementation: kỳ vọng viết tay theo nghiệm thu -------------------
const fresh = () => S.createState();
const idsOf = (s, ctx) => G.goalsFor(s, ctx).map((g) => g.id);
const findGoal = (s, id, ctx) => G.goalsFor(s, ctx).find((g) => g.id === id);
const CLASS8 = { a: 0.6, b: 0.7, c: 0.65, d: 0.6, e: 0.9, f: 0.6, g: 0.61, h: 0.8 };

need('goalsFor trả tối đa 3 mục đủ shape {id,title,hint,missing[],action{kind}}, go luôn null', () => {
  assert.equal(typeof G.goalsFor, 'function');
  const states = [fresh(), fresh(), fresh()];
  states[1].realm = { idx: 2, tries: 0, last: null }; states[1].phucKhi = 100;
  states[2].classical = { a: 0.6 }; states[2].home = { own: { h: 2 } };
  for (const s of states) {
    const gs = G.goalsFor(s);
    assert.ok(Array.isArray(gs) && gs.length <= 3);
    for (const g of gs) {
      assert.equal(typeof g.id, 'string'); assert.ok(g.id && g.title.length > 0);
      assert.equal(typeof g.hint, 'string'); assert.ok(Array.isArray(g.missing));
      assert.ok(['life', 'cases', 'homes'].includes(g.action?.kind), `action.kind lạ: ${g.action?.kind}`);
      assert.equal(g.go, null, 'go=null cho reader cũ — mở đường bằng action.kind');
    }
  }
});

need('state mới: 3 mục actionable là Án Cổ đầu · An cư · Đột phá Luyện Khí (không tutorial, không mục tử vong)', () => {
  assert.deepEqual(idsOf(fresh()), ['anco1', 'anca', 'luyenkhi']);
  const kinds = G.goalsFor(fresh()).map((g) => g.action.kind);
  assert.deepEqual(kinds, ['cases', 'homes', 'life']);
});

need('ưu tiên việc ĐÃ đủ điều kiện: sẵn sàng đột phá (missing rỗng) đứng đầu danh sách', () => {
  const s = fresh(); s.realm = { idx: 0, tries: 0, last: null }; s.xp = xpFor(5); // đủ cấp 5, Âm Đức mặc định đủ bậc 1
  const gs = G.goalsFor(s);
  assert.deepEqual(gs.map((g) => g.id), ['luyenkhi', 'anco1', 'anca']);
  assert.deepEqual(gs[0].missing, [], 'đủ điều kiện ⇒ missing rỗng, hint mời mở Tu luyện');
  assert.match(gs[0].hint, /Đã sẵn sàng/);
});

need('trần 3 mục theo ưu tiên: pháp môn được giá (10) + án (30) + nhà (40), đột phá xa (55) rơi khỏi danh sách', () => {
  const s = fresh(); s.realm = { idx: 2, tries: 0, last: null }; s.phucKhi = 100; // Trúc Cơ — đủ học Khinh Công
  assert.deepEqual(idsOf(s), ['phaikhoidau', 'anco1', 'anca']);
  const phap = findGoal(s, 'phaikhoidau');
  assert.deepEqual(phap.missing, [], 'phucKhi 100 ≥ giá tầng đầu 40 ⇒ không còn thiếu');
  const poor = fresh(); poor.realm = { idx: 2, tries: 0, last: null }; // chưa đủ 40 Phúc Khí
  const phapPoor = findGoal(poor, 'phaikhoidau');
  assert.equal(phapPoor.missing.length, 1, 'thiếu điểm ⇒missing nêu rõ còn thiếu bao nhiêu');
});

need('mục hoàn tất tự ẩn: có nhà mất An cư; Án Cổ thang 1→3→8 (0.59 không tính, đủ 8 là hết)', () => {
  const one = fresh(); one.classical = { a: 0.6 }; one.home = { own: { h: 2 } };
  assert.deepEqual(idsOf(one), ['anco3', 'luyenkhi'], '1 án qua ⇒ mục kế là Thông 3; nhà đã có ⇒ mất anca');
  const almost = fresh(); almost.classical = { a: 0.59 };
  assert.deepEqual(idsOf(almost), ['anco1', 'anca', 'luyenkhi'], 'điểm 0.59 chưa qua ⇒ đếm 0 án, mục vẫn là Án Cổ đầu tiên');
  const done = fresh(); done.realm = { idx: 6, tries: 0, last: null }; done.home = { own: { h: 3 } };
  done.phap = { khinhcong: 1 }; done.classical = CLASS8;
  assert.deepEqual(idsOf(done), [], 'hết việc actionable ⇒ [] — KHÔNG bịa mục đầu thai/phi thăng');
  for (const s of [fresh(), done]) {
    for (const bad of ['kiepdauthai', 'bkiep', 'phithang', 'kiepmoi', 'laso', 'dagian', 'ngheoai']) {
      assert.ok(!idsOf(s).includes(bad), `không được gợi mục ${bad}`);
    }
  }
});

need('context {reading, meditated} chỉ là dữ kiện hôm nay: đủ điều kiện + đủ context ⇒ mục đột phá ưu tiên 0', () => {
  const s = fresh(); s.realm = { idx: 2, tries: 0, last: null }; s.phucKhi = 100;
  s.xp = xpFor(15); s.life = { amduc: { score: 5 }, nghiep: 0 }; // đủ cấp + Âm Đức + Nghiệp cho Kim Đan
  const kdNo = findGoal(s, 'kimdan');
  assert.deepEqual(idsOf(s), ['phaikhoidau', 'kimdan', 'anco1'], 'thiếu reading/meditate ⇒ ưu tiên 15, sau pháp môn (10)');
  assert.equal(kdNo.missing.length, 2, 'còn thiếu án cho khách + tĩnh tọa');
  const withCtx = G.goalsFor(s, { reading: true, meditated: 60 });
  assert.deepEqual(withCtx.map((g) => g.id), ['kimdan', 'phaikhoidau', 'anco1'], 'đủ context ⇒ ưu tiên 0 lên đầu');
  assert.deepEqual(findGoal(s, 'kimdan', { reading: true, meditated: 60 }).missing, []);
  const weak = fresh(); weak.realm = { idx: 2, tries: 0, last: null }; weak.xp = xpFor(15);
  weak.life = { amduc: { score: 1 }, nghiep: 30 }; // thiếu Âm Đức bậc 2, Nghiệp quá Vướng Bận
  const kdWeak = findGoal(weak, 'kimdan');
  assert.equal(kdWeak.missing.length >= 2, true, 'nêu đủ điều kiện còn thiếu (Âm Đức + Nghiệp)');
  assert.ok(kdWeak.missing.some((m) => m.includes('Âm Đức')) && kdWeak.missing.some((m) => m.includes('Nghiệp')));
});

need('thuần đọc: không mutate state, không thêm key, hai lần gọi ra kết quả giống hệt', () => {
  const s = fresh(); s.xp = xpFor(6); s.phap = { khinhcong: 1 }; s.home = { own: { h: 2 } };
  const before = structuredClone(s);
  const g1 = G.goalsFor(s);
  assert.deepEqual(s, before, 'goalsFor KHÔNG được ghi state (cấm gọi realmState/phapState/homeState…)');
  assert.ok(!('goalsDone' in s), 'mọi thứ suy được từ state — cấm thêm key goalsDone');
  assert.deepEqual(G.goalsFor(s), g1);
  assert.deepEqual(G.goalsFor(structuredClone(s)), g1, 'bản copy ra kết quả giống hệt (không biến đếm nội bộ)');
});

need('realmIdxMirror: cảnh giới đã lưu thắng XP; idx hỏng (>max/âm) → 0 fail-safe; thiếu realm thì suy theo cấp', () => {
  assert.equal(typeof G.realmIdxMirror, 'function');
  assert.equal(G.realmIdxMirror({ realm: { idx: 3 }, xp: 0 }), 3, 'người đã đột phá không bị XP cũ hạ xuống');
  assert.equal(G.realmIdxMirror({ realm: { idx: 1 }, xp: xpFor(30) }), 1, 'idx đã lưu luôn ưu tiên hơn XP');
  assert.equal(G.realmIdxMirror({ realm: { idx: 99 }, xp: xpFor(30) }), 0, 'idx vượt đỉnh → 0, KHÔNG tự mở cảnh giới cao nhất');
  assert.equal(G.realmIdxMirror({ realm: { idx: -1 } }), 0);
  assert.equal(G.realmIdxMirror({ realm: 'junk', xp: xpFor(6) }), 1, 'realm hỏng → suy theo cấp như bản cũ');
  for (let L = 1; L <= 45; L++) {
    const fromMirror = G.realmIdxMirror({ xp: xpFor(L) });
    const fromAccessor = realmState({ xp: xpFor(L) }, L).idx; // realmState GHI state → cho bản sao
    assert.equal(fromMirror, fromAccessor, `rawLevel ${L}: mirror=${fromMirror} ≠ realmState=${fromAccessor}`);
  }
});

need('predicate thành tựu trung/hậu kỳ (metadata cho state.js): đúng theo cảnh giới/pháp/nhà/án/kiếp', () => {
  assert.equal(G.LONG_ACHIEVEMENTS.length, 12, '12 thành tựu trung/hậu kỳ, id cố định khớp save cũ');
  const m = G.progressMilestones({ ...fresh(), realm: { idx: 1 }, life: { earned: 50 }, incarnation: { chart: {}, n: 1, at: 1 }, ascended: { count: 1, at: 1 }, classical: { x: 1 } });
  assert.deepEqual(Object.keys(m).filter((k) => m[k]).sort(), ['kiepdauthai', 'luyenkhi', 'phithang', 'tulap50'].sort());
  const none = G.progressMilestones(fresh());
  assert.ok(Object.values(none).every((v) => v === false), 'state mới: chưa mở thành tựu nào');
  const eight = G.progressMilestones({ ...fresh(), classical: CLASS8, phap: { khinhcong: 3 }, home: { own: { h: 1 } } });
  assert.ok(eight.anco8 && eight.phaidangphong && eight.anca && !eight.phithang, '8 án + pháp tầng 3 + nhà, chưa phi thăng');
});

need('Phụ thuộc H1 — mục tiêu sống qua save→load (realm/phap/incarnation/ascended không bị hydrate bỏ)', () => {
  const mem = { m: new Map(), getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }, setItem(k, v) { this.m.set(k, String(v)); }, removeItem(k) { this.m.delete(k); } };
  const s = fresh();
  s.realm = { idx: 2, tries: 0, last: null };
  s.phap = { khinhcong: 1 }; s.home = { own: { h: 3 } };
  s.xp = xpFor(20); s.phucKhi = 100;
  assert.ok(S.saveState(s, mem));
  const r = S.loadState(mem);
  assert.deepEqual(G.goalsFor(r).map((g) => g.id), G.goalsFor(s).map((g) => g.id), 'mục tiêu sau reload như trước lưu');
});

console.log(`\n${passed} test đạt${process.exitCode ? ' — CÓ LỖI' : ''}${G ? '' : ' (goals.js chưa tồn tại — ĐỎ TDD)'}`);
