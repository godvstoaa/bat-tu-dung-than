// ============================================================================
//  TEST CAREER-EXPANSION — Q09/Q10 + routeAccess + layout (bàn thử hộp).
//  Phạm vi (test-writer, chỉ sửa file test này):
//    · content mở rộng LỊCH SỬ: q09 (2 route a/b → outcome heat-box / vent-box),
//      q10 (3 route a/b/c; a cần heat-box, b cần vent-box, c hộp mượn luôn mở);
//      catalog hiện đã mở rộng 10→13 (q11..q13 chương "mua-mua") nhưng bài này
//      chỉ ràng buộc 10 quest lịch sử đứng nguyên ở prefix, phần mới cộng sau
//    · routeAccess(route, world) → {ok, reason?}; startQuest chặn locked_route
//    · layout.js: LAYOUT_CONFIRM='confirm-layout', layoutPreview(step, selection)
//      → {totals, checks:[{id,label,min?,max?,met}], complete, ok} | null khi méo
//    · reducer trên step.kind 'layout': chọn lại cùng phần = bỏ, chọn phần khác
//      cùng ô = thay; chốt load không đạt → giữ bước, event wrong, KHÔNG cộng nhịp,
//      giữ nguyên lựa chọn; chốt đạt mới cộng cost một lần
//    · validate + round-trip byte-identical; checkpoint giữa layout qua store;
//      state bị cài trùng slot phải bị từ chối
//    · fingerprint hồi quy: nội dung cũ Q01–Q08 (loại outcome) và state cũ
//      "all route a" phải nguyên vẹn sau khi mở rộng
//  Chạy: node scripts/test-career-expansion.mjs
//  LƯU Ý TDD: viết TRƯỚC khi main link content/layout — đỏ vì đúng lý do
//  (module/behavior chưa có). Không vá code production để cho test xanh.
// ============================================================================
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('✓', name); }
  catch (e) { failed++; console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
};

// --- nạp module theo hợp đồng; thiếu module → RED có lý do rõ ràng ---------
let CONTENT = null, LAYOUT = null, CORE = null, STORE = null;
const missing = [];
try { CONTENT = await import('../src/game/career/content.js'); } catch (e) { missing.push('content.js (' + (e.code || e.message) + ')'); }
try { LAYOUT = await import('../src/game/career/layout.js'); } catch (e) { missing.push('layout.js (' + (e.code || e.message) + ')'); }
try { CORE = await import('../src/game/career/core.js'); } catch (e) { missing.push('core.js (' + (e.code || e.message) + ')'); }
try { STORE = await import('../src/game/career/store.js'); } catch (e) { missing.push('store.js (' + (e.code || e.message) + ')'); }
const need = (mod, label) => {
  if (!mod) throw new Error('RED — module chưa tồn tại/không ném được: src/game/career/' + missing.join(' | '));
  return mod;
};

const sha256Json = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const clone = (x) => JSON.parse(JSON.stringify(x));
const isStr = (x) => typeof x === 'string' && x.length > 0;
const EVENT_TYPES = ['start', 'select', 'wrong', 'step', 'complete', 'assist', 'cancel'];
const OLD_QIDS = ['q01', 'q02', 'q03', 'q04', 'q05', 'q06', 'q07', 'q08'];
const METHODS = ['dinh-muc', 'thu-mau', 'dong-nghe', 'hieu-nguoi-dung', 'so-tay', 'day-chuyen', 'du-phong', 'doi-chieu'];
const FP_OLD_CONTENT = '439048d3e748bb9fa85a6b460660a7f661bcf2b88a24d2315420232ed2899e5a';
const FP_OLD_ALL_A = '131080bd6a9a899eecf5a55c4cf96dc3774839eebd3d7f5e2576e023efe5ea7f';
const FP_ACTIVE_V1_RECORDED = '2d0162a6d4730943cfa9fc995cff8f273e737808c4a59251d2054c3abfc9b774';

const memStorage = (initial = {}) => {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    raw: (k) => (map.has(k) ? map.get(k) : null),
  };
};

/** Đi trọn route bằng ĐÚNG solution (layout: solution đã gồm confirm ở cuối,
 *  chỉ nạp MỘT lần — không bắn confirm thêm để tránh double-confirm). */
function playRoute(C, startState, qid, rid, label) {
  const r0 = C.startQuest(startState, qid, rid);
  assert.equal(r0 && r0.ok, true, `${label}: startQuest phải ok — ${JSON.stringify(r0 && { ok: r0.ok, err: r0.err, message: r0.message })}`);
  let s = r0.state;
  let last = r0;
  let guard = 0;
  while (C.currentStep(s) && guard++ < 40) {
    const step = C.currentStep(s);
    for (const opt of step.solution) {
      last = C.chooseAction(s, opt);
      assert.equal(last && last.ok, true, `${label}/${step.id}: nạp đúng solution (${opt}) bị từ chối — ${JSON.stringify(last && { ok: last.ok, err: last.err, message: last.message })}`);
      assert.ok(last.event && EVENT_TYPES.includes(last.event.type), `${label}/${step.id}: event lạ ${JSON.stringify(last.event || null)}`);
      s = last.state;
    }
    const after = C.currentStep(s);
    assert.ok(!after || after.id !== step.id, `${label}: SOFTLOCK — đủ solution bước ${step.id} mà không commit`);
  }
  assert.equal(last.event && last.event.type, 'complete', `${label}: event cuối phải complete — ${JSON.stringify(last.event || null)}`);
  return s;
}

/** Hoàn thành route bằng trợ giúp toàn bộ (không tự làm khâu nào). */
function playAssisted(C, startState, qid, rid) {
  let s = C.startQuest(startState, qid, rid).state;
  let guard = 0;
  while (C.currentStep(s) && guard++ < 40) s = C.assistQuest(s).state;
  assert.equal(s.active, null, `${qid}/${rid}: assist hết steps phải complete`);
  return s;
}

/** Assertions "route hoàn thành đúng" dùng chung cho route mới. */
function assertCompletedRoute(C, state, qid, rid, label) {
  const quest = C.questById ? C.questById(qid) : need(CONTENT).questById(qid);
  const route = quest.routes.find((r) => r.id === rid);
  const sumCosts = route.steps.reduce((a, s) => a + s.cost, 0);
  assert.equal(state.active, null, `${label}: complete phải clear active`);
  const rec = state.completed[qid];
  assert.ok(rec, `${label}: completed phải có record ${qid}`);
  assert.equal(rec.routeId, rid, `${label}: record.routeId sai`);
  assert.equal(rec.assisted, false, `${label}: tự chơi record.assisted phải false`);
  assert.equal(rec.beats, sumCosts, `${label}: beats (${rec.beats}) phải = tổng cost bước chốt (${sumCosts})`);
  assert.ok(rec.beats <= quest.budget, `${label}: beats vượt budget ${quest.budget}`);
  assert.ok(state.last && state.last.questId === qid && state.last.routeId === rid, `${label}: last sai — ${JSON.stringify(state.last || null)}`);
  const selfDone = rec.mastery[rid] || [];
  assert.deepEqual([...selfDone].sort(), route.steps.map((s) => s.id).sort(), `${label}: mastery[${rid}] phải đủ mọi bước`);
  const artifactId = `${qid}-${rid}`;
  assert.equal(state.artifacts.filter((x) => x === artifactId).length, 1, `${label}: artifact ${artifactId} phải đúng 1 lần — ${JSON.stringify(state.artifacts)}`);
  assert.equal(state.methods.filter((x) => x === route.method).length, 1, `${label}: method ${route.method} phải đúng 1 lần`);
  for (const m of state.methods) assert.ok(METHODS.includes(m), `${label}: method lạ ${m}`);
  return rec;
}

// ============================================================================
//  1) CONTENT mở rộng — QUESTS 10, q09/q10 đủ shape, layout steps đúng khuôn
// ============================================================================

test('content: 10 quest LỊCH SỬ đầu tiên nguyên vẹn (q01..q08 + q09, q10), chương mới chỉ cộng SAU; CONTENT_VERSION vẫn 1', () => {
  const M = need(CONTENT);
  assert.equal(M.CONTENT_VERSION, 1, 'CONTENT_VERSION phải vẫn là 1 — checkpoint v1 cũ phải chạy tiếp');
  assert.ok(Array.isArray(M.QUESTS));
  // Mở rộng 10→13 phải thuần cộng thêm: 10 quest đầu giữ nguyên thứ tự lịch sử,
  // phần mới (q11..q13) đứng sau, không chèn giữa (checkpoint/fingerprint cũ dựa vào đó).
  assert.deepEqual(M.QUESTS.slice(0, 10).map((q) => q.id), [...OLD_QIDS, 'q09', 'q10'], '10 quest đầu sai thứ tự/đủ id');
  assert.ok(M.QUESTS.length >= 13, `catalog phải đã mở rộng tới q13, đang ${M.QUESTS.length}`);
  assert.deepEqual(M.QUESTS.slice(10).map((q) => q.id), ['q11', 'q12', 'q13'], 'phần thêm mới phải đứng sau 10 quest lịch sử');
  assert.ok(M.questById('q09'), 'questById(q09) phải có');
  assert.ok(M.questById('q10'), 'questById(q10) phải có');
});

test('content: q09/q10 shape — family/budget/kit/unlocks/method thuộc bảng cũ, route giải được trong budget', () => {
  const M = need(CONTENT);
  const q09 = M.questById('q09'); const q10 = M.questById('q10');
  assert.equal(q09.family, 'joinery', 'q09 phải thuộc family joinery (xưởng mộc)');
  assert.equal(q10.family, 'delivery', 'q10 phải thuộc family delivery');
  for (const q of [q09, q10]) {
    assert.ok(Number.isInteger(q.budget) && q.budget > 0, `${q.id}.budget > 0`);
    assert.ok(Array.isArray(q.kit) && q.kit.length >= 1, `${q.id}.kit phải có`);
    assert.ok(q.unlocks.every((m) => METHODS.includes(m)), `${q.id}.unlocks lạ: ${JSON.stringify(q.unlocks)}`);
    assert.deepEqual(q.routes.map((r) => r.id).sort(), q.id === 'q09' ? ['a', 'b'] : ['a', 'b', 'c'], `${q.id} sai route id`);
    for (const r of q.routes) {
      assert.ok(METHODS.includes(r.method), `${q.id}/${r.id}.method lạ`);
      const sum = r.steps.reduce((a, s) => a + s.cost, 0);
      assert.ok(sum <= q.budget, `${q.id}/${r.id}: tổng cost ${sum} vượt budget ${q.budget}`);
      for (const s of r.steps) {
        assert.ok(isStr(s.id) && isStr(s.title) && isStr(s.hint) && isStr(s.evidence) && isStr(s.success) && isStr(s.effect), `${q.id}/${r.id}/${s.id} thiếu field văn bản`);
        assert.ok(Number.isInteger(s.cost) && s.cost >= 0, `${q.id}/${r.id}/${s.id}.cost sai`);
        const optIds = s.options.map((o) => o.id);
        assert.equal(new Set(optIds).size, optIds.length, `${q.id}/${r.id}/${s.id} options trùng id`);
        for (const id of s.solution) assert.ok(optIds.includes(id), `${q.id}/${r.id}/${s.id}.solution tham chiếu option lạ ${id}`);
      }
    }
  }
});

test('content: route requires — q10a cần heat-box, q10b cần vent-box, q10c không khoá (hộp mượn)', () => {
  const M = need(CONTENT);
  const q10 = M.questById('q10');
  const routeById = Object.fromEntries(q10.routes.map((r) => [r.id, r]));
  assert.equal(routeById.a.requires, 'heat-box', 'q10/a phải require outcome key "heat-box"');
  assert.equal(routeById.b.requires, 'vent-box', 'q10/b phải require outcome key "vent-box"');
  assert.ok(!routeById.c.requires, 'q10/c phải luôn mở (không requires)');
  const q09 = M.questById('q09');
  for (const r of q09.routes) assert.ok(!r.requires, 'q09 không được khoá route bằng requires');
});

test('content: mỗi route mới đúng MỘT layout step; LAYOUT_CONFIRM là option thật, không slot/stats; solution gồm 3 pick + confirm', () => {
  const M = need(CONTENT); const L = need(LAYOUT);
  const CONFIRM = L.LAYOUT_CONFIRM;
  const layoutSteps = [];
  for (const qid of ['q09', 'q10']) {
    const q = M.questById(qid);
    for (const r of q.routes) {
      const ls = r.steps.filter((s) => s.kind === 'layout');
      assert.equal(ls.length, 1, `${qid}/${r.id}: phải đúng 1 layout step, đang ${ls.length}`);
      const s = ls[0];
      layoutSteps.push({ qid, rid: r.id, s });
      const slots = s.layout.slots;
      assert.ok(Array.isArray(slots) && slots.length >= 2, `${s.id}.layout.slots phải >= 2`);
      for (const slot of slots) {
        assert.ok(isStr(slot.id) && isStr(slot.label), `${s.id}: slot thiếu id/label`);
        assert.ok(s.options.some((o) => o.slot === slot.id), `${s.id}: slot ${slot.id} không có lựa chọn nào`);
      }
      const confirmOpt = s.options.find((o) => o.id === CONFIRM);
      assert.ok(confirmOpt, `${s.id}: LAYOUT_CONFIRM phải là option thật trong step.options`);
      assert.ok(!('slot' in confirmOpt) && !('stats' in confirmOpt), `${s.id}: confirm không được mang slot/stats`);
      for (const o of s.options) {
        if (o.id === CONFIRM) continue;
        assert.ok(slots.some((slot) => slot.id === o.slot), `${s.id}: option ${o.id}.slot "${o.slot}" không thuộc slot nào`);
        assert.ok(o.stats && typeof o.stats === 'object', `${s.id}: option ${o.id} thiếu .stats`);
        for (const check of s.layout.checks) {
          assert.ok(Number.isFinite(o.stats[check.id]) && o.stats[check.id] >= 0, `${s.id}: option ${o.id} thiếu stats.${check.id}`);
        }
      }
      const checkIds = s.layout.checks.map((c) => c.id);
      assert.ok(new Set(checkIds).size === checkIds.length, `${s.id}: checks trùng id`);
      for (const c of s.layout.checks) {
        assert.ok(isStr(c.label), `${s.id}: check ${c.id} thiếu label`);
        assert.ok(c.min != null || c.max != null, `${s.id}: check ${c.id} phải có min hoặc max`);
      }
      // solution: ví dụ phương án hợp lệ — các pick phủ đủ slot + confirm ở cuối
      assert.equal(s.solution[s.solution.length - 1], CONFIRM, `${s.id}: solution phải kết thúc bằng LAYOUT_CONFIRM`);
      const picks = s.solution.slice(0, -1);
      assert.deepEqual(picks.map((id) => s.options.find((o) => o.id === id).slot).sort(),
        slots.map((slot) => slot.id).sort(), `${s.id}: solution pick phải phủ đúng mỗi slot một lựa chọn`);
      const preview = L.layoutPreview(s, picks);
      assert.ok(preview && preview.ok === true, `${s.id}: solution ví dụ phải qua layoutPreview ok — ${JSON.stringify(preview)}`);
    }
  }
  assert.equal(layoutSteps.length, 5, 'phải đúng 5 layout step trên q09+q10 (mỗi route 1)');
  assert.deepEqual(layoutSteps.map((x) => x.s.id).sort(),
    ['q09a-design', 'q09b-design', 'q10a-packing', 'q10b-packing', 'q10c-packing'], 'layout step id sai');
  // step thường không được dính confirm
  for (const q of [...M.QUESTS]) for (const r of q.routes) for (const s of r.steps) {
    if (s.kind === 'layout') continue;
    assert.ok(!s.options.some((o) => o.id === CONFIRM), `${s.id}: step thường không được chứa confirm-layout`);
  }
});

test('content: delivery-stop vật lý của Q10 — route a delivery-end rồi delivery-checkpoint, b/c ngược lại', () => {
  const M = need(CONTENT);
  const q10 = M.questById('q10');
  for (const r of q10.routes) {
    const locs = r.steps.map((s) => s.location).filter(Boolean);
    assert.ok(locs.includes('delivery-start'), `${r.id}: thiếu delivery-start`);
    assert.ok(locs.includes('delivery-end') && locs.includes('delivery-checkpoint'), `${r.id}: thiếu anchor trạm vật lý`);
    const firstEnd = locs.indexOf('delivery-end');
    const firstCheck = locs.indexOf('delivery-checkpoint');
    if (r.id === 'a') {
      assert.ok(firstEnd < firstCheck, `q10/a phải delivery-end TRƯỚC delivery-checkpoint — ${JSON.stringify(locs)}`);
    } else {
      assert.ok(firstCheck < firstEnd, `q10/${r.id} phải delivery-checkpoint TRƯỚC delivery-end — ${JSON.stringify(locs)}`);
    }
  }
});

test('content: WORLD_OUTCOMES đăng ký đủ 5 outcome mới, projectWorld chiếu đúng key mới', () => {
  const M = need(CONTENT);
  const keys = M.WORLD_OUTCOMES.map((o) => o.key);
  for (const k of ['heat-box', 'vent-box', 'hot-meal-route', 'dry-meal-route', 'loaned-meal-route']) {
    assert.ok(keys.includes(k), `thiếu outcome key ${k}`);
  }
  assert.equal(new Set(keys).size, keys.length, 'outcome key trùng nhau');
  const fullMastery = (qid, rid) => {
    const r = M.questById(qid).routes.find((x) => x.id === rid);
    return { [qid]: { questId: qid, routeId: rid, contentVersion: 1, assisted: false, beats: 0, history: [], mastery: { [rid]: [...r.mastery] } } };
  };
  const kA = M.projectWorld(fullMastery('q09', 'a')).outcomes.map((o) => o.key);
  assert.deepEqual(kA, ['heat-box'], 'q09/a mastery đủ → đúng outcome heat-box');
  const kC = M.projectWorld(fullMastery('q10', 'c')).outcomes.map((o) => o.key);
  assert.deepEqual(kC, ['loaned-meal-route'], 'q10/c mastery đủ → đúng outcome loaned-meal-route');
  const both = M.projectWorld({
    q09: {
      questId: 'q09', routeId: 'b', contentVersion: 1, assisted: false, beats: 0, history: [],
      mastery: {
        a: [...M.questById('q09').routes.find((r) => r.id === 'a').mastery],
        b: [...M.questById('q09').routes.find((r) => r.id === 'b').mastery],
      },
    },
  });
  assert.deepEqual(both.outcomes.map((o) => o.key).sort(), ['heat-box', 'vent-box'], 'q09 a+b (một record gộp mastery) → 2 outcome');
});

// ============================================================================
//  2) LAYOUT.PURE — layoutPreview: shape, met, complete, ok, null khi méo
// ============================================================================

test('layout: LAYOUT_CONFIRM === "confirm-layout"', () => {
  const L = need(LAYOUT);
  assert.equal(L.LAYOUT_CONFIRM, 'confirm-layout');
});

function firstLayoutStep(M) {
  const q = M.questById('q09');
  return q.routes[0].steps.find((s) => s.kind === 'layout');
}

test('layout: preview rỗng → non-null, complete false, ok false, totals = 0, checks đủ {id,label,min?,max?,met}', () => {
  const M = need(CONTENT); const L = need(LAYOUT);
  const step = firstLayoutStep(M);
  const p = L.layoutPreview(step, []);
  assert.ok(p && typeof p === 'object', 'preview selection rỗng phải non-null');
  assert.equal(p.complete, false);
  assert.equal(p.ok, false);
  for (const c of step.layout.checks) {
    assert.equal(p.totals[c.id], 0, `totals.${c.id} khởi tạo 0`);
    const row = p.checks.find((x) => x.id === c.id);
    assert.ok(row, `checks thiếu ${c.id}`);
    assert.equal(row.label, c.label);
    // totals 0: check chỉ-max đạt rỗng (0 <= max), check có min mới chưa đạt
    assert.equal(row.met, c.min == null, `met của ${c.id} với totals 0 phải ${c.min == null}`);
    if (c.min != null) assert.equal(row.min, c.min);
    if (c.max != null) assert.equal(row.max, c.max);
  }
});

test('layout: preview selection hợp lệ → totals = tổng stats, met đúng ngưỡng, complete+ok true', () => {
  const M = need(CONTENT); const L = need(LAYOUT);
  const step = firstLayoutStep(M);
  const picks = step.solution.slice(0, -1);
  const expect = {};
  for (const c of step.layout.checks) expect[c.id] = 0;
  for (const id of picks) {
    const o = step.options.find((x) => x.id === id);
    for (const c of step.layout.checks) expect[c.id] += o.stats[c.id];
  }
  const p = L.layoutPreview(step, picks);
  assert.equal(p.complete, true, 'đủ mỗi slot một phần → complete');
  assert.equal(p.ok, true, 'solution ví dụ phải ok');
  for (const c of step.layout.checks) {
    assert.equal(p.totals[c.id], expect[c.id], `totals.${c.id} sai`);
    assert.equal(p.checks.find((x) => x.id === c.id).met, true);
  }
});

test('layout: thuần — không mutate step/selection, hai lần gọi cùng kết quả', () => {
  const M = need(CONTENT); const L = need(LAYOUT);
  const step = firstLayoutStep(M);
  const picks = step.solution.slice(0, -1);
  const snapStep = JSON.stringify(step);
  const sel = [...picks];
  const p1 = L.layoutPreview(step, sel);
  const p2 = L.layoutPreview(step, sel);
  assert.equal(JSON.stringify(p1), JSON.stringify(p2), 'hai lần gọi khác nhau');
  assert.deepEqual(sel, picks, 'selection bị mutate');
  assert.equal(JSON.stringify(step), snapStep, 'step bị mutate');
});

test('layout: méo phải null — confirm trong selection, id lạ, trùng slot, thừa số lượng, step không phải layout, thiếu layout', () => {
  const M = need(CONTENT); const L = need(LAYOUT);
  const step = firstLayoutStep(M);
  const CONFIRM = L.LAYOUT_CONFIRM;
  const slots = step.layout.slots;
  const picks = step.solution.slice(0, -1);
  const sameSlotPair = [];
  for (const o of step.options) {
    if (o.id === CONFIRM) continue;
    if (sameSlotPair.length < 2 &&
        sameSlotPair.every((id) => step.options.find((x) => x.id === id).slot === o.slot)) sameSlotPair.push(o.id);
  }
  assert.equal(sameSlotPair.length, 2, 'cần 2 option cùng slot để test trùng slot');
  const extra = step.options.find((o) => o.id !== CONFIRM && !picks.includes(o.id));
  assert.ok(extra, 'cần 1 option ngoài solution để test thừa số lượng');
  const cases = {
    'confirm trong selection': [...picks, CONFIRM],
    'id lạ': ['___option-khong-ton-tai___'],
    'trùng slot': sameSlotPair,
    'thừa số lượng (4 pick)': [...picks, extra.id],
  };
  for (const [name, sel] of Object.entries(cases)) {
    assert.equal(L.layoutPreview(step, sel), null, `preview "${name}" phải null — nhận ${JSON.stringify(L.layoutPreview(step, sel))}`);
  }
  const notLayout = { ...clone(step), kind: 'sequence', layout: undefined };
  assert.equal(L.layoutPreview(notLayout, []), null, 'step.kind !== layout phải null');
  assert.equal(L.layoutPreview(null, []), null, 'step null phải null');
  assert.equal(L.layoutPreview({}, null), null, 'selection không phải mảng phải null');
});

// ============================================================================
//  3) ĐẾM NGHIỆM — mỗi layout của Q09 có >=2 phương án hợp lệ và >=1 cụt/loại
// ============================================================================

function enumerateLayouts(L, step) {
  const slots = step.layout.slots.map((s) => s.id);
  let acc = [[]];
  for (const slot of slots) {
    const group = step.options.filter((o) => o.slot === slot);
    acc = acc.flatMap((prefix) => group.map((o) => [...prefix, o.id]));
  }
  return acc.map((sel) => ({ sel, preview: L.layoutPreview(step, sel) }));
}

for (const rid of ['a', 'b']) {
  test(`layout: liệt kê mọi tổ hợp q09/${rid} — >=2 phương án hợp lệ khác nhau và >=1 phương án bị loại`, () => {
    const M = need(CONTENT); const L = need(LAYOUT);
    const step = M.questById('q09').routes.find((r) => r.id === rid).steps.find((s) => s.kind === 'layout');
    const combos = enumerateLayouts(L, step);
    assert.equal(combos.length, 8, `q09/${rid}: phải liệt kê 2^3 = 8 tổ hợp, đang ${combos.length}`);
    const ok = combos.filter((c) => c.preview && c.preview.ok);
    const rejected = combos.filter((c) => c.preview && c.preview.complete && !c.preview.ok);
    assert.ok(ok.length >= 2, `q09/${rid}: phải >=2 phương án hợp lệ, đang ${ok.length} — ${JSON.stringify(ok.map((c) => c.sel))}`);
    assert.ok(new Set(ok.map((c) => c.sel.join('|'))).size === ok.length, 'phương án hợp lệ trùng nhau');
    assert.ok(rejected.length >= 1, `q09/${rid}: phải có >=1 tổ hợp đủ slot mà vẫn bị loại — ${JSON.stringify(combos.map((c) => [c.sel, c.preview && c.preview.ok]))}`);
    const C = need(CORE);
    const designStep = M.questById('q09').routes.find((r) => r.id === rid).steps.find((x) => x.kind === 'layout');
    for (const c of ok) {
      // phương án hợp lệ phải chốt được qua reducer thật (không chỉ preview)
      let s = C.startQuest(C.newCareerState(), 'q09', rid).state;
      s = C.chooseAction(s, `${rid === 'a' ? 'q09a' : 'q09b'}-needs`).state;
      for (const id of c.sel) s = C.chooseAction(s, id).state;
      const beatsBefore = s.active.beats;
      const conf = C.chooseAction(s, L.LAYOUT_CONFIRM);
      assert.equal(conf.ok, true, `q09/${rid} tổ hợp ${JSON.stringify(c.sel)} qua reducer phải chốt được`);
      assert.ok(conf.event.type === 'step', `q09/${rid} tổ hợp ${JSON.stringify(c.sel)} phải advance (event step)`);
      assert.equal(conf.state.active.beats, beatsBefore + designStep.cost, `q09/${rid}: chốt đạt phải cộng đúng cost một lần`);
    }
  });
}

test('layout: q10 packing hợp lệ ít nhất 1 phương án (solution ví dụ) cho cả 3 route', () => {
  const M = need(CONTENT); const L = need(LAYOUT);
  const q10 = M.questById('q10');
  for (const r of q10.routes) {
    const step = r.steps.find((s) => s.kind === 'layout');
    const combos = enumerateLayouts(L, step);
    assert.ok(combos.some((c) => c.preview && c.preview.ok), `q10/${r.id}: packing phải có >=1 phương án hợp lệ`);
    assert.ok(combos.some((c) => c.preview && c.preview.complete && !c.preview.ok), `q10/${r.id}: phải có tổ hợp bị loại để có ý nghĩa thử`);
  }
});

// ============================================================================
//  4) REDUCER trên layout — toggle/thay trong ô, chốt sai giữ lựa chọn, không mất nhịp
// ============================================================================

function atDesign(C, L, rid) {
  const prefix = rid === 'a' ? 'q09a' : 'q09b';
  let s = C.startQuest(C.newCareerState(), 'q09', rid).state;
  s = C.chooseAction(s, `${prefix}-needs`).state;
  const step = C.currentStep(s);
  assert.equal(step.kind, 'layout', `${prefix}: phải đang ở layout step — ${step.id}`);
  return { s, step, prefix };
}

test('reducer: layout chọn thẻ trong ô → event select, KHÔNG cộng nhịp; miễn phí đổi trước khi chốt', () => {
  const C = need(CORE); const L = need(LAYOUT);
  const { s, step } = atDesign(C, L, 'a');
  const beatsBefore = s.active.beats;
  const r = C.chooseAction(s, step.solution[0]);
  assert.equal(r.ok, true);
  assert.equal(r.event.type, 'select', `chọn thẻ slot phải event select — ${JSON.stringify(r.event)}`);
  assert.equal(r.state.active.beats, beatsBefore, 'chọn thẻ chưa chốt không được cộng nhịp');
  assert.deepEqual(r.state.active.selection, [step.solution[0]]);
});

test('reducer: chọn lại cùng thẻ → bỏ (undo); chọn thẻ khác cùng ô → thay thế', () => {
  const C = need(CORE); const L = need(LAYOUT);
  const { s, step, prefix } = atDesign(C, L, 'a');
  const beatsBefore = s.active.beats;
  const [pickBase, , pickLid] = step.solution;
  const baseOptions = step.options.filter((o) => o.slot === step.options.find((x) => x.id === pickBase).slot && o.id !== pickBase);
  const otherBase = baseOptions[0].id;
  let r = C.chooseAction(s, pickBase);
  assert.deepEqual(r.state.active.selection, [pickBase]);
  r = C.chooseAction(r.state, pickBase);
  assert.deepEqual(r.state.active.selection, [], 'chọn lại cùng thẻ phải bỏ lựa chọn (undo)');
  r = C.chooseAction(r.state, pickBase);
  r = C.chooseAction(r.state, otherBase);
  assert.deepEqual(r.state.active.selection, [otherBase], `thay trong cùng ô phải thay — ${JSON.stringify(r.state.active.selection)} (ô ${prefix}-base)`);
  assert.equal(r.state.active.beats, beatsBefore, 'đổi/thay chưa chốt vẫn không cộng nhịp');
  r = C.chooseAction(r.state, pickLid);
  assert.deepEqual([...r.state.active.selection].sort(), [otherBase, pickLid].sort(), 'ô khác phải cộng vào selection');
});

test('reducer: layout không theo thứ tự — chọn ngược vẫn chốt được (solution chỉ là ví dụ)', () => {
  const C = need(CORE); const L = need(LAYOUT);
  const { s, step } = atDesign(C, L, 'a');
  const picks = step.solution.slice(0, -1).slice().reverse();
  let cur = s;
  let last = null;
  for (const id of picks) { last = C.chooseAction(cur, id); cur = last.state; }
  const beatsBefore = cur.active.beats;
  last = C.chooseAction(cur, L.LAYOUT_CONFIRM);
  assert.equal(last.ok, true, `chốt ngược thứ tự phải được — ${JSON.stringify({ ok: last.ok, err: last.err })}`);
  assert.equal(last.event.type, 'step', 'chốt đạt phải advance (event step)');
  assert.equal(last.state.active.beats, beatsBefore + step.cost, 'nhịp chỉ ghi một lần khi chốt');
  assert.equal(C.currentStep(last.state).id, 'q09a-assemble', 'chốt đạt phải sang bước ráp');
});

test('reducer: chốt load KHÔNG đạt (thiếu ô) → giữ bước, event wrong, KHÔNG cộng nhịp, giữ nguyên lựa chọn', () => {
  const C = need(CORE); const L = need(LAYOUT);
  const { s, step } = atDesign(C, L, 'a');
  const pick0 = step.solution[0];
  let r = C.chooseAction(s, pick0);
  const beatsBefore = r.state.active.beats;
  r = C.chooseAction(r.state, L.LAYOUT_CONFIRM);
  assert.equal(r.ok, true, 'chốt sai là kết quả chơi, không phải invalid input');
  assert.equal(r.event.type, 'wrong', `chốt thiếu ô phải event wrong — ${JSON.stringify(r.event)}`);
  assert.equal(r.event.stepId, step.id, 'wrong phải mang stepId của layout step');
  assert.equal(C.currentStep(r.state).id, step.id, 'chốt không đạt phải ở nguyên bước');
  assert.equal(r.state.active.beats, beatsBefore, 'chốt không đạt KHÔNG được cộng nhịp');
  assert.deepEqual(r.state.active.selection, [pick0], 'lựa chọn phải được giữ để người chơi chỉnh');
  assert.ok(r.state.active.mistakes >= 1, 'chốt sai phải đếm mistake');
  assert.ok(isStr(r.message), 'wrong phải có message dẫn dắt');
});

test('reducer: chốt load ĐỦ ô nhưng hỏng điều kiện → wrong, giữ nguyên cả 3 lựa chọn để sửa', () => {
  const C = need(CORE); const L = need(LAYOUT);
  const M = need(CONTENT);
  const step = M.questById('q09').routes[0].steps.find((x) => x.kind === 'layout');
  // tìm tổ hợp đủ 3 ô mà fail điều kiện
  const combos = enumerateLayouts(L, step);
  const bad = combos.find((c) => c.preview && c.preview.complete && !c.preview.ok);
  assert.ok(bad, 'cần tổ hợp complete-but-not-ok');
  let s = C.startQuest(C.newCareerState(), 'q09', 'a').state;
  s = C.chooseAction(s, 'q09a-needs').state;
  for (const id of bad.sel) s = C.chooseAction(s, id).state;
  const beatsBefore = s.active.beats;
  const r = C.chooseAction(s, L.LAYOUT_CONFIRM);
  assert.equal(r.ok, true);
  assert.equal(r.event.type, 'wrong', 'đủ ô hỏng điều kiện vẫn phải wrong');
  assert.equal(C.currentStep(r.state).id, step.id);
  assert.deepEqual([...r.state.active.selection].sort(), [...bad.sel].sort(), 'phải giữ nguyên lựa chọn sai để sửa');
  assert.equal(r.state.active.beats, beatsBefore, 'không cộng nhịp khi chốt hỏng');
  // sửa từ selection đã giữ: thay 1 ô cho đạt rồi chốt → advance
  const fixed = combos.find((c) => c.preview && c.preview.ok);
  const toAdd = fixed.sel.find((id) => !r.state.active.selection.includes(id));
  let cur = r.state;
  for (const id of fixed.sel) {
    if (cur.active.selection.includes(id)) continue;
    cur = C.chooseAction(cur, id).state;
  }
  assert.deepEqual([...cur.active.selection].sort(), [...fixed.sel].sort(), `thay bằng ${toAdd} phải ra phương án đạt`);
  const conf = C.chooseAction(cur, L.LAYOUT_CONFIRM);
  assert.equal(conf.ok, true);
  assert.equal(conf.event.type, 'step', 'sửa từ selection giữ lại rồi chốt phải advance');
});

test('reducer: assist/cancel hoạt động trên layout step như step thường', () => {
  const C = need(CORE); const L = need(LAYOUT);
  const { s } = atDesign(C, L, 'b');
  const r = C.assistQuest(s);
  assert.equal(r.ok, true);
  assert.equal(r.event.type, 'assist', 'assist trên layout phải advance có marker');
  assert.equal(r.state.active.assisted, true);
  const c = C.cancelQuest(C.startQuest(C.newCareerState(), 'q09', 'b').state);
  assert.equal(c.ok, true);
  assert.equal(c.event.type, 'cancel');
  assert.equal(c.state.active, null);
});

// ============================================================================
//  5) ROUTE ACCESS — khoá theo minh chứng tự làm, unlock đúng bên, replay giữ
// ============================================================================

test('access: fresh — q10a/b khoá ({ok:false, reason}), q10c mở; startQuest chặn locked_route không xào state', () => {
  const M = need(CONTENT); const C = need(CORE);
  const q10 = M.questById('q10');
  const byId = Object.fromEntries(q10.routes.map((r) => [r.id, r]));
  const worldEmpty = M.projectWorld({});
  const ra = M.routeAccess(byId.a, worldEmpty);
  assert.equal(ra.ok, false, 'fresh q10/a phải khoá');
  assert.ok(isStr(ra.reason), 'khoá phải kèm reason cho người chơi');
  assert.equal(M.routeAccess(byId.b, worldEmpty).ok, false, 'fresh q10/b phải khoá');
  assert.equal(M.routeAccess(byId.c, worldEmpty).ok, true, 'q10/c hộp mượn phải luôn mở');
  assert.deepEqual(M.routeAccess(byId.c, undefined), { ok: true }, 'q10/c không cần world');
  const s0 = C.newCareerState();
  for (const rid of ['a', 'b']) {
    const r = C.startQuest(s0, 'q10', rid);
    assert.equal(r.ok, false, `fresh start q10/${rid} phải bị chặn`);
    assert.equal(r.err, 'locked_route', `err phải locked_route — ${JSON.stringify(r.err)}`);
    assert.equal(r.state, s0, 'start bị chặn phải trả nguyên state:input (không tạo run, không tăng revision)');
  }
  assert.equal(C.startQuest(s0, 'q10', 'c').ok, true, 'fresh start q10/c phải ok');
});

test('access: q09 hoàn thành CÓ HỖ TRỢ toàn bộ → không có minh chứng → q10a/b VẪN khoá', () => {
  const M = need(CONTENT); const C = need(CORE);
  let s = playAssisted(C, C.newCareerState(), 'q09', 'a');
  assert.equal(s.completed.q09.assisted, true);
  const keys = M.projectWorld(s.completed).outcomes.map((o) => o.key);
  assert.ok(!keys.includes('heat-box'), 'assisted không được sinh outcome heat-box');
  const q10a = M.questById('q10').routes.find((r) => r.id === 'a');
  assert.equal(M.routeAccess(q10a, M.projectWorld(s.completed)).ok, false, 'assisted q09/a không mở q10/a');
  const r = C.startQuest(s, 'q10', 'a');
  assert.equal(r.ok, false, 'start q10/a sau q09 assisted phải bị chặn');
  assert.equal(r.err, 'locked_route');
  const s2 = playAssisted(C, C.newCareerState(), 'q09', 'b');
  assert.equal(C.startQuest(s2, 'q10', 'b').ok, false, 'assisted q09/b không mở q10/b');
});

test('access: unlock đúng bên — heat-box chỉ mở a, vent-box chỉ mở b, có cả hai mở cả hai', () => {
  const M = need(CONTENT); const C = need(CORE);
  const q10a = M.questById('q10').routes.find((r) => r.id === 'a');
  const q10b = M.questById('q10').routes.find((r) => r.id === 'b');
  const sA = playRoute(C, C.newCareerState(), 'q09', 'a', 'q09/a');
  assert.deepEqual(M.projectWorld(sA.completed).outcomes.map((o) => o.key), ['heat-box']);
  assert.equal(M.routeAccess(q10a, M.projectWorld(sA.completed)).ok, true, 'heat-box mở q10/a');
  assert.equal(M.routeAccess(q10b, M.projectWorld(sA.completed)).ok, false, 'heat-box KHÔNG mở q10/b');
  assert.equal(C.startQuest(sA, 'q10', 'a').ok, true);
  const rB = C.startQuest(sA, 'q10', 'b');
  assert.equal(rB.ok, false, 'chỉ có heat-box thì q10/b vẫn khoá');
  const sB = playRoute(C, C.newCareerState(), 'q09', 'b', 'q09/b');
  assert.equal(M.routeAccess(q10a, M.projectWorld(sB.completed)).ok, false, 'vent-box KHÔNG mở q10/a');
  assert.equal(M.routeAccess(q10b, M.projectWorld(sB.completed)).ok, true, 'vent-box mở q10/b');
  // cả hai trong MỘT sổ (replay gộp mastery) → mở cả hai
  const sBoth = playRoute(C, sA, 'q09', 'b', 'q09/b replay trên sổ a');
  const w = M.projectWorld(sBoth.completed);
  assert.deepEqual(w.outcomes.map((o) => o.key).sort(), ['heat-box', 'vent-box']);
  assert.equal(M.routeAccess(q10a, w).ok, true);
  assert.equal(M.routeAccess(q10b, w).ok, true);
  assert.equal(C.startQuest(sBoth, 'q10', 'a').ok, true);
  assert.equal(C.startQuest(sBoth, 'q10', 'b').ok, true);
});

test('access: replay giữ minh chứng — q09/a tự làm rồi replay CÓ HỢP TRỢ vẫn mở q10/a, không nhân minh chứng', () => {
  const M = need(CONTENT); const C = need(CORE);
  let s = playRoute(C, C.newCareerState(), 'q09', 'a', 'q09/a lần đầu');
  const world0 = M.projectWorld(s.completed);
  assert.equal(M.routeAccess(M.questById('q10').routes.find((r) => r.id === 'a'), world0).ok, true);
  const methods0 = clone(s.methods);
  const artifacts0 = clone(s.artifacts);
  s = playAssisted(C, s, 'q09', 'a');
  const world1 = M.projectWorld(s.completed);
  assert.ok(world1.outcomes.some((o) => o.key === 'heat-box'), 'replay assisted phải GIỮ mastery cũ → vẫn còn heat-box');
  assert.equal(M.routeAccess(M.questById('q10').routes.find((r) => r.id === 'a'), world1).ok, true, 'q10/a phải vẫn mở sau replay assisted');
  assert.deepEqual(s.methods, methods0, 'replay không được nhân đôi method');
  assert.deepEqual(s.artifacts, artifacts0, 'replay không được nhân đôi artifact');
});

test('access: routeAccess hợp đồng — route không requires → {ok:true}; requires lạ → {ok:false, reason}', () => {
  const M = need(CONTENT);
  assert.deepEqual(M.routeAccess({ id: 'x' }, M.projectWorld({})), { ok: true }, 'route không requires phải mở');
  assert.deepEqual(M.routeAccess(null, M.projectWorld({})), { ok: true }, 'route null coi như không requires, không ném');
  const res = M.routeAccess({ id: 'x', requires: '___outcome-khong-ton-tai___' }, M.projectWorld({}));
  assert.equal(res.ok, false);
  assert.ok(isStr(res.reason), 'requires lạ phải có reason');
});

// ============================================================================
//  6) ĐÚNG ĐẮN — cả 2 quest mới: mọi route đi được, beats/budget/mastery/artifact
//     đúng, projectWorld + echoes chiếu đúng dấu ấn mới
// ============================================================================

test('q09: route a và b đều tự giải được, projectWorld ra đúng heat-box / vent-box', () => {
  const M = need(CONTENT); const C = need(CORE);
  const sA = playRoute(C, C.newCareerState(), 'q09', 'a', 'q09/a');
  assertCompletedRoute(C, sA, 'q09', 'a', 'q09/a');
  assert.deepEqual(M.projectWorld(sA.completed).outcomes.map((o) => o.key), ['heat-box']);
  const sB = playRoute(C, C.newCareerState(), 'q09', 'b', 'q09/b');
  assertCompletedRoute(C, sB, 'q09', 'b', 'q09/b');
  assert.deepEqual(M.projectWorld(sB.completed).outcomes.map((o) => o.key), ['vent-box']);
});

test('q10/c: FRESH (chưa làm q09) hoàn thành trọn route hộp mượn — không cần minh chứng mộc', () => {
  const M = need(CONTENT); const C = need(CORE);
  const s = playRoute(C, C.newCareerState(), 'q10', 'c', 'q10/c fresh');
  assertCompletedRoute(C, s, 'q10', 'c', 'q10/c fresh');
  const world = M.projectWorld(s.completed);
  assert.ok(world.outcomes.some((o) => o.key === 'loaned-meal-route'), 'q10/c phải ra outcome loaned-meal-route');
  assert.ok(!world.outcomes.some((o) => o.key === 'hot-meal-route' || o.key === 'dry-meal-route'), 'fresh chỉ được dấu ấn của route c');
});

test('q10/a và q10/b: với đúng minh chứng đi được trọn route, ra đúng dấu ấn và echo sang delivery', () => {
  const M = need(CONTENT); const C = need(CORE);
  const sA = playRoute(C, playRoute(C, C.newCareerState(), 'q09', 'a', 'q09/a'), 'q10', 'a', 'q10/a');
  assertCompletedRoute(C, sA, 'q10', 'a', 'q10/a');
  const wA = M.projectWorld(sA.completed);
  assert.deepEqual(wA.outcomes.map((o) => o.key).sort(), ['heat-box', 'hot-meal-route'].sort());
  const edgeA = wA.echoes.find((e) => e.from === 'heat-box' && e.to === 'hot-meal-route');
  assert.ok(edgeA, 'phải có echo heat-box->hot-meal-route');
  assert.equal(edgeA.toQuestId, 'q10', 'echo phải trỏ sang q10');
  assert.ok(isStr(edgeA.text), 'echo phải có text');
  const sB = playRoute(C, playRoute(C, C.newCareerState(), 'q09', 'b', 'q09/b'), 'q10', 'b', 'q10/b');
  assertCompletedRoute(C, sB, 'q10', 'b', 'q10/b');
  const wB = M.projectWorld(sB.completed);
  assert.deepEqual(wB.outcomes.map((o) => o.key).sort(), ['vent-box', 'dry-meal-route'].sort());
  assert.ok(wB.echoes.find((e) => e.from === 'vent-box' && e.to === 'dry-meal-route'), 'phải có echo vent-box->dry-meal-route');
});

// ============================================================================
//  7) VALIDATE + ROUND-TRIP + STORE — checkpoint layout qua store, state cài trùng slot bị từ chối
// ============================================================================

test('validate: mọi state mới sinh ra đều validate ok và round-trip byte-identical', () => {
  const M = need(CONTENT); const C = need(CORE);
  const states = {
    fresh: C.newCareerState(),
    'giữa layout (1 pick)': (() => {
      let s = C.startQuest(C.newCareerState(), 'q09', 'a').state;
      s = C.chooseAction(s, 'q09a-needs').state;
      return C.chooseAction(s, 'q09a-light').state;
    })(),
    'q09/a xong': playRoute(C, C.newCareerState(), 'q09', 'a', 'q09/a'),
    'q10/c fresh xong': playRoute(C, C.newCareerState(), 'q10', 'c', 'q10/c'),
    'q09/a xong rồi replay assisted': playAssisted(C, playRoute(C, C.newCareerState(), 'q09', 'a', 'q09/a'), 'q09', 'a'),
  };
  for (const [name, state] of Object.entries(states)) {
    const text = JSON.stringify(state);
    const v = C.validateCareerState(JSON.parse(text));
    assert.equal(v.ok, true, `${name}: phải validate ok — ${JSON.stringify({ ok: v.ok, err: v.err })}`);
    assert.equal(JSON.stringify(v.state), text, `${name}: round-trip phải byte-identical`);
  }
});

test('store: checkpoint giữa layout (đang giữ selection) commit + load lại giữ nguyên selection, chưa cộng nhịp', () => {
  const M = need(CONTENT); const C = need(CORE); const S = need(STORE);
  const storage = memStorage();
  const store = S.createCareerStore({ storage, profileId: 'mo-rong' });
  store.load();
  let s = C.startQuest(C.newCareerState(), 'q09', 'a').state;
  assert.equal(store.commit(s), true, 'commit sau start phải true');
  s = C.chooseAction(s, 'q09a-needs').state;
  assert.equal(store.commit(s), true);
  s = C.chooseAction(s, 'q09a-light').state;
  assert.equal(store.commit(s), true, 'commit selection giữa layout phải true');
  const text = store.exportText();
  const store2 = S.createCareerStore({ storage, profileId: 'mo-rong' });
  const loaded = store2.load();
  assert.ok(loaded && loaded.active, 'load lại phải có run active');
  assert.equal(loaded.active.questId, 'q09');
  assert.equal(C.currentStep(loaded).id, 'q09a-design', 'reload phải còn ở layout step');
  assert.deepEqual(loaded.active.selection, ['q09a-light'], 'reload phải giữ nguyên selection');
  assert.equal(loaded.active.beats, s.active.beats, 'chưa chốt layout → nhịp giữ nguyên như lúc lưu (cost chỉ tính khi chốt)');
  assert.equal(JSON.stringify(loaded), text, 'reload phải byte-identical với blob đã lưu');
  // chơi tiếp TỪ state reload: chốt đạt → cost cộng ĐÚNG MỘT lần
  const design = M.questById('q09').routes[0].steps.find((x) => x.kind === 'layout');
  const CONFIRM = need(LAYOUT).LAYOUT_CONFIRM;
  let cur = loaded;
  for (const id of design.solution.slice(0, -1)) {
    if (!cur.active.selection.includes(id)) cur = C.chooseAction(cur, id).state;
  }
  const beatsBefore = cur.active.beats;
  const conf = C.chooseAction(cur, CONFIRM);
  assert.equal(conf.ok, true, 'chốt từ state reload phải ok');
  assert.equal(conf.event.type, 'step');
  assert.equal(conf.state.active.beats, beatsBefore + design.cost, 'chốt đạt cộng đúng cost một lần (không cộng kép do reload)');
  // đóng nốt route từ conf.state
  let fin = conf.state;
  let guard = 0;
  while (C.currentStep(fin) && guard++ < 40) {
    const step = C.currentStep(fin);
    for (const opt of step.solution) fin = C.chooseAction(fin, opt).state;
  }
  assert.equal(fin.completed.q09.beats, design.cost + 1 + 2 + 2 + 1, `q09/a tổng beats phải 9 — ${fin.completed.q09.beats}`);
});

test('store: state bị CÀI trùng slot (2 pick cùng ô) phải bị từ chối — corrupt, không load được', () => {
  const C = need(CORE); const S = need(STORE);
  const good = (() => {
    let s = C.startQuest(C.newCareerState(), 'q09', 'a').state;
    s = C.chooseAction(s, 'q09a-needs').state;
    return C.chooseAction(s, 'q09a-light').state;
  })();
  const bad = JSON.parse(JSON.stringify(good));
  bad.active.selection = ['q09a-light', 'q09a-thick']; // cùng slot 'base' — reducer thật không bao giờ ra state này
  const v = C.validateCareerState(bad);
  assert.equal(v.ok, false, 'selection trùng slot phải corrupt');
  assert.equal(v.err, 'corrupt');
  const storage = memStorage();
  const store = S.createCareerStore({ storage, profileId: 'mo-rong' });
  store.load();
  assert.equal(store.commit(bad), false, 'store.commit phải từ chối state trùng slot');
  assert.equal(store.status.failed, true, 'commit bị chặn phải đánh dấu failed');
  const store3 = S.createCareerStore({ storage: memStorage({ [store.key]: JSON.stringify(bad) }), profileId: 'mo-rong' });
  const loaded = store3.load();
  assert.equal(loaded, null, 'load blob trùng slot phải bị cách ly (không trả state)');
  assert.equal(store3.status.blocked, true);
  assert.equal(store3.status.reason, 'corrupt');
});

test('validate: selection layout cài thủ công sai kiểu (option thường/confirm/id lạ) đều corrupt', () => {
  const M = need(CONTENT); const C = need(CORE); const L = need(LAYOUT);
  const base = (() => {
    let s = C.startQuest(C.newCareerState(), 'q09', 'a').state;
    s = C.chooseAction(s, 'q09a-needs').state;
    return C.chooseAction(s, 'q09a-light').state;
  })();
  const design = M.questById('q09').routes[0].steps.find((x) => x.kind === 'layout');
  const confirmOpt = design.options.find((o) => o.id === L.LAYOUT_CONFIRM);
  const ordinaryPick = design.solution[0];
  assert.ok(ordinaryPick !== L.LAYOUT_CONFIRM, 'solution pick đầu phải là thẻ slot, không phải confirm');
  const cases = {
    'selection chứa confirm': [L.LAYOUT_CONFIRM],
    'selection id lạ': ['___lai___'],
    'selection 2 phần tử cùng ô': ['q09a-light', 'q09a-thick'],
    'selection quá dài': ['q09a-light', 'q09a-tight', 'q09a-cross', 'q09a-soft'],
  };
  for (const [name, sel] of Object.entries(cases)) {
    const raw = JSON.parse(JSON.stringify(base));
    raw.active.selection = sel;
    const v = C.validateCareerState(raw);
    assert.equal(v.ok, false, `validate "${name}" phải corrupt — ${JSON.stringify({ ok: v.ok, err: v.err })}`);
  }
  // confirm không bao giờ được nằm trong selection lưu state
  const withConfirm = JSON.parse(JSON.stringify(base));
  withConfirm.active.selection = [L.LAYOUT_CONFIRM];
  assert.equal(C.validateCareerState(withConfirm).ok, false, 'confirm trong selection lưu phải corrupt');
  assert.ok(!('slot' in confirmOpt), 'confirm option không mang slot (tham chiếu khuôn layout)');
});

// ============================================================================
//  8) FINGERPRINT hồi quy — nội dung cũ Q01–Q08 và reducer cũ không xê dịch
// ============================================================================

test('fingerprint: nội dung gốc Q01–Q08 (JSON.stringify, loại field outcome) nguyên vẹn', () => {
  const M = need(CONTENT);
  const old = M.QUESTS.filter((q) => OLD_QIDS.includes(q.id))
    .map((q) => ({ ...q, routes: q.routes.map(({ outcome, ...rest }) => rest) }));
  const got = sha256Json(old);
  assert.equal(got, FP_OLD_CONTENT, `fingerprint Q01–Q08 sai — mở rộng phải thuần cộng thêm, không đụng quest cũ. sha256=${got}`);
});

test('fingerprint: state cũ "hoàn thành tất cả route a" (Q01–Q08) nguyên vẹn sau mở rộng', () => {
  const C = need(CORE);
  let s = C.newCareerState();
  for (const qid of OLD_QIDS) {
    s = playRoute(C, s, qid, 'a', `${qid}/a (fingerprint)`);
  }
  const got = sha256Json(s);
  assert.equal(got, FP_OLD_ALL_A, `fingerprint state all-route-a sai — reducer trên nội dung cũ phải giữ nguyên hành vi. sha256=${got} revision=${s.revision}`);
});

test('fingerprint: state "active v1" — old all-a xong rồi mở lại q01/c (run active) nguyên vẹn + round-trip byte-identical', () => {
  const C = need(CORE);
  let s = C.newCareerState();
  for (const qid of OLD_QIDS) s = playRoute(C, s, qid, 'a', `${qid}/a (fingerprint)`);
  const active = C.startQuest(s, 'q01', 'c');
  assert.equal(active.ok, true, 'checkpoint cũ phải vẫn mở được run mới (q01/c) sau mở rộng');
  const got = sha256Json(active.state);
  assert.equal(got, FP_ACTIVE_V1_RECORDED, `fingerprint active v1 sai — sha256=${got} revision=${active.state.revision}`);
  const text = JSON.stringify(active.state);
  const v = C.validateCareerState(JSON.parse(text));
  assert.equal(v.ok, true, 'active checkpoint phải validate ok');
  assert.equal(JSON.stringify(v.state), text, 'round-trip phải byte-identical');
  // chạy tiếp được: hoàn thành replay q01/c từ checkpoint active ấy
  let fin = active.state;
  let guard = 0;
  while (C.currentStep(fin) && guard++ < 40) {
    const step = C.currentStep(fin);
    for (const opt of step.solution) fin = C.chooseAction(fin, opt).state;
  }
  assert.equal(fin.active, null, 'checkpoint cũ phải chơi tiếp tới complete được');
  assert.ok(fin.completed.q01.mastery.c && fin.completed.q01.mastery.c.length, 'replay q01/c phải ghi thêm minh chứng route c');
  assert.ok(fin.completed.q01.mastery.a && fin.completed.q01.mastery.a.length, 'mastery route a cũ phải giữ nguyên');
});

// --- tổng -------------------------------------------------------------------
const total = passed + failed;
console.log(failed === 0
  ? `\n✅ Đã qua ${passed}/${total} test career-expansion.`
  : `\n✗ ${failed}/${total} test career-expansion ĐỘ (TDD — xem lý do ✗ ở trên).`);
if (failed) process.exit(1);
