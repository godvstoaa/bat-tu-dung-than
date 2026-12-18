// ============================================================================
//  TEST CAREER-PRACTICE — Luyện riêng khâu thiếu + kind 'evidence' + bước vô thứ tự.
//  Phạm vi (test-writer, CHỈ sửa file test này):
//    · interactions.js: EVIDENCE_CONFIRM='confirm-evidence', isUnorderedStep(step),
//      evidencePreview(step, selection) → {ok, complete, missing, rejected} | null
//    · 3 bước cũ VÔ THỨ TỰ, id literal: q01a-pack, q03a-test, q06a-compare — mọi hoán vị
//      thành viên solution đều nhận; trùng phần đã chọn → no-op (ok + event select,
//      selection/stepIndex/beats/mistakes giữ nguyên, message giải thích); trap → wrong;
//      selection lưu trong state tối đa solution.length-1 (full set pending = corrupt)
//    · kind mới 'evidence' CHỈ ở q11/q12/q13: step.observations {required, reject} là
//      danh sách id option thật; confirm-evidence là option thật; solution = required
//      (mọi thứ tự) + confirm; chọn = toggle tự do (kể cả reject-list chỉ là chọn),
//      chốt thiếu/sai → wrong GIỮ selection, không cộng nhịp; mọi hoán vị required chốt được
//    · startPractice(state, qid, rid, stepId): chỉ khi quest ĐÃ có record hoàn thành VÀ
//      route đã chơi (rec.routeId==rid hoặc mastery có rid), khâu đích CHƯA có minh chứng;
//      chặn unknown/busy/đã-mastered; id `practice-<revision+1>-<idx>`; prefix toàn assist
//      với beats = prefixsum cost; stepIndex khóa = idx; xong khâu đích → suffix tự đi
//      assist và complete trong ĐÚNG 1 revision; mastery gộp CHỈ thêm khâu đích
//      (mastery cũ giữ nguyên); assist khâu đích không fake mastery; cancel không mất gì;
//      checkpoint practice commit/reload qua store chơi tiếp được
//    · validate: practice stepIndex khóa theo idx trong id, prefix toàn assist, phải có
//      record, guard revision: stepIndex-idx + selection.length <= revision-started;
//      forged run cũ (stepIndex vượt revision, selection quá cỡ) phải bị chặn
//    · fingerprint: QUESTS.slice(0,10) — q01..q10 nguyên bản (json đầy đủ, không field
//      metadata lạ) — sha256 phải giữ nguyên sau khi thêm q11..q13
//  Chạy: node scripts/test-career-practice.mjs
//  LƯU Ý TDD: viết TRƯỚC khi content q11..q13 (kind evidence) kịp implementation —
//  đỏ vì đúng lý do (thiếu content/không đúng hợp đồng). Đừng vá code production.
// ============================================================================
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('✓', name); }
  catch (e) { failed++; console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
};

// --- nạp module theo hợp đồng; thiếu module → RED có lý do rõ ràng ---------
let CONTENT = null, INTERACTIONS = null, CORE = null, STORE = null;
const missing = [];
try { CONTENT = await import('../src/game/career/content.js'); } catch (e) { missing.push('content.js (' + (e.code || e.message) + ')'); }
try { INTERACTIONS = await import('../src/game/career/interactions.js'); } catch (e) { missing.push('interactions.js (' + (e.code || e.message) + ')'); }
try { CORE = await import('../src/game/career/core.js'); } catch (e) { missing.push('core.js (' + (e.code || e.message) + ')'); }
try { STORE = await import('../src/game/career/store.js'); } catch (e) { missing.push('store.js (' + (e.code || e.message) + ')'); }
const need = (mod, label) => {
  if (!mod) throw new Error('RED — module chưa tồn tại/không nạp được: src/game/career/' + missing.join(' | '));
  return mod;
};
const needContent = () => need(CONTENT, 'content');
const needInter = () => need(INTERACTIONS, 'interactions');
const needCore = () => need(CORE, 'core');
const needStore = () => need(STORE, 'store');

// --- helpers ----------------------------------------------------------------
const sha256Json = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const clone = (x) => JSON.parse(JSON.stringify(x));
const isStr = (x) => typeof x === 'string' && x.length > 0;
const multisetEqual = (a, b) => {
  const m = new Map();
  for (const x of a || []) { const k = JSON.stringify(x); m.set(k, (m.get(k) || 0) + 1); }
  for (const x of b || []) { const k = JSON.stringify(x); const v = m.get(k); if (!v) return false; m.set(k, v - 1); }
  for (const v of m.values()) if (v !== 0) return false;
  return true;
};
const memStorage = (initial = {}) => {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    raw: (k) => (map.get(k) ?? null),
  };
};
/** hoán vị (đảo chỗ bằng hoán đổi, đủ mọi hoán vị khi n <= 4, else cắt ở cap) */
function permutations(list, cap = 24) {
  const out = [];
  const arr = [...list];
  const rec = (k) => {
    if (out.length >= cap) return;
    if (k === arr.length) { out.push([...arr]); return; }
    for (let i = k; i < arr.length; i++) {
      [arr[k], arr[i]] = [arr[i], arr[k]];
      rec(k + 1);
      [arr[k], arr[i]] = [arr[i], arr[k]];
      if (out.length >= cap) return;
    }
  };
  rec(0);
  return out;
}
/** đi trọn route bằng ĐÚNG solution (mọi kind: select/sequence/place/deliver/inspect/
 *  layout/evidence/unordered — nạp solution theo khai báo là hợp lệ) */
function playRoute(C, startState, qid, rid, label) {
  const r0 = C.startQuest(startState, qid, rid);
  assert.equal(r0 && r0.ok, true, `${label}: startQuest phải ok — ${JSON.stringify(r0 && { ok: r0.ok, err: r0.err })}`);
  let s = r0.state;
  let last = r0;
  let guard = 0;
  while (C.currentStep(s) && guard++ < 60) {
    const step = C.currentStep(s);
    for (const opt of step.solution) {
      last = C.chooseAction(s, opt);
      assert.equal(last && last.ok, true, `${label}/${step.id}: nạp đúng solution (${opt}) bị từ chối — ${JSON.stringify(last && { ok: last.ok, err: last.err, message: last.message })}`);
      s = last.state;
    }
    const after = C.currentStep(s);
    assert.ok(!after || after.id !== step.id, `${label}: SOFTLOCK — đủ solution bước ${step.id} mà không commit`);
  }
  assert.equal(last.event && last.event.type, 'complete', `${label}: event cuối phải complete — ${JSON.stringify(last && last.event || null)}`);
  return s;
}
/** hoàn thành route bằng trợ giúp toàn bộ (không tự làm khâu nào) */
function playAssisted(C, startState, qid, rid) {
  let s = C.startQuest(startState, qid, rid).state;
  let guard = 0;
  while (C.currentStep(s) && guard++ < 60) s = C.assistQuest(s).state;
  assert.equal(s.active, null, `${qid}/${rid}: assist hết steps phải complete`);
  return s;
}
/** đi tới đúng một bước (giải các bước trước bằng solution khai báo) */
function walkToStep(C, qid, rid, stepId) {
  let s = C.startQuest(C.newCareerState(), qid, rid).state;
  let guard = 0;
  while (guard++ < 60) {
    const cur = C.currentStep(s);
    if (!cur || cur.id === stepId) break;
    for (const opt of cur.solution) s = C.chooseAction(s, opt).state;
  }
  return s;
}
/** bước evidence đầu tiên trong content — vắng → RED đúng lý do */
function findEvidenceStep(M) {
  for (const q of M.QUESTS) for (const r of q.routes) for (const s of r.steps) {
    if (s.kind === 'evidence') return { quest: q, route: r, step: s };
  }
  return null;
}
const UNORDERED_IDS = ['q01a-pack', 'q03a-test', 'q06a-compare'];
function allSteps(M) {
  const rows = [];
  for (const q of M.QUESTS) for (const r of q.routes) for (const s of r.steps) rows.push({ quest: q, route: r, step: s });
  return rows;
}
/** step evidence tổng hợp cho test thuần (không phụ thuộc content) */
const evStep = (required, reject, extraIds = []) => ({
  id: 'synthetic-evidence', kind: 'evidence', object: 'receipt',
  observations: { required: [...required], reject: [...reject] },
  options: [...[...required, ...reject, ...extraIds].map((id) => ({ id, label: id, detail: 'd' })),
    { id: 'confirm-evidence', label: 'Chốt phép kiểm', detail: 'd' }],
});

// ============================================================================
//  1) INTERACTIONS.PURE — hợp đồng export + isUnorderedStep đúng 3 id literal
// ============================================================================

test('interactions: export đúng hợp đồng — EVIDENCE_CONFIRM, isUnorderedStep, evidencePreview', () => {
  const I = needInter();
  assert.equal(I.EVIDENCE_CONFIRM, 'confirm-evidence', `EVIDENCE_CONFIRM phải 'confirm-evidence' — nhận ${JSON.stringify(I.EVIDENCE_CONFIRM)}`);
  assert.equal(typeof I.isUnorderedStep, 'function', 'phải export isUnorderedStep(step)');
  assert.equal(typeof I.evidencePreview, 'function', 'phải export evidencePreview(step, selection)');
});

test('interactions: isUnorderedStep đúng literal q01a-pack / q03a-test / q06a-compare, id khác / step rác → false', () => {
  const I = needInter(); const M = needContent();
  for (const id of UNORDERED_IDS) assert.equal(I.isUnorderedStep({ id }), true, `isUnorderedStep({id:'${id}'}) phải true`);
  for (const id of ['q01a-inventory', 'q09a-design', 'q10c-packing', '___lai___', '']) {
    assert.equal(I.isUnorderedStep({ id }), false, `isUnorderedStep({id:'${id}'}) phải false`);
  }
  assert.equal(I.isUnorderedStep(null), false, 'step null phải false');
  assert.equal(I.isUnorderedStep(undefined), false, 'step undefined phải false');
  assert.equal(I.isUnorderedStep('q01a-pack'), false, 'string thô không phải step → false');
  // content thật: đúng 3 bước đó là unordered, không hơn không kém
  const rows = allSteps(M);
  const hits = rows.filter((x) => I.isUnorderedStep(x.step));
  assert.deepEqual(hits.map((x) => x.step.id).sort(), [...UNORDERED_IDS].sort(),
    `content phải có đúng 3 bước unordered ${UNORDERED_IDS.join(',')} — nhận ${JSON.stringify(hits.map((x) => x.step.id))}`);
  for (const id of UNORDERED_IDS) {
    assert.ok(rows.some((x) => x.step.id === id), `content phải có bước "${id}" (bước cũ không được xóa/đổi id)`);
  }
});

// ============================================================================
//  2) INTERACTIONS.PURE — evidencePreview: {ok, complete, missing, rejected} | null
// ============================================================================

test('evidencePreview: đúng 4 khóa {ok, complete, missing, rejected}; selection rỗng → pending đủ required', () => {
  const I = needInter();
  const step = evStep(['obs-a', 'obs-b'], ['trap-x']);
  const p = I.evidencePreview(step, []);
  assert.ok(p && typeof p === 'object', 'selection rỗng phải non-null (đang chờ quan sát)');
  assert.deepEqual(Object.keys(p).sort(), ['complete', 'missing', 'ok', 'rejected'], `phải đúng 4 khóa — ${JSON.stringify(Object.keys(p || {}))}`);
  assert.equal(p.ok, false);
  assert.equal(p.complete, false);
  assert.deepEqual([...p.missing].sort(), ['obs-a', 'obs-b'], 'missing phải là phần required chưa chọn');
  assert.deepEqual(p.rejected, []);
});

test('evidencePreview: pending một phần → ok:false complete:false, missing còn lại đúng', () => {
  const I = needInter();
  const step = evStep(['obs-a', 'obs-b'], []);
  const p = I.evidencePreview(step, ['obs-b']);
  assert.equal(p.ok, false);
  assert.equal(p.complete, false);
  assert.deepEqual(p.missing, ['obs-a']);
  assert.deepEqual(p.rejected, []);
});

test('evidencePreview: đủ required (MỌI thứ tự) → ok:true complete:true missing/rejected rỗng', () => {
  const I = needInter();
  const step = evStep(['obs-a', 'obs-b', 'obs-c'], ['trap-x']);
  for (const sel of permutations(['obs-a', 'obs-b', 'obs-c'])) {
    const p = I.evidencePreview(step, sel);
    assert.ok(p, `selection ${JSON.stringify(sel)} phải non-null`);
    assert.equal(p.ok, true, `selection ${JSON.stringify(sel)} phải ok`);
    assert.equal(p.complete, true);
    assert.deepEqual(p.missing, []);
    assert.deepEqual(p.rejected, []);
  }
});

test('evidencePreview: đủ required NHƯNG dính reject-list → complete:true nhưng ok:false, rejected đúng', () => {
  const I = needInter();
  const step = evStep(['obs-a', 'obs-b'], ['trap-x', 'trap-y']);
  const p = I.evidencePreview(step, ['obs-a', 'obs-b', 'trap-x']);
  assert.equal(p.complete, true, 'đủ required → complete');
  assert.equal(p.ok, false, 'nhưng dính reject → không ok');
  assert.deepEqual(p.rejected, ['trap-x']);
  const both = I.evidencePreview(step, ['obs-a', 'obs-b', 'trap-y', 'trap-x']);
  assert.deepEqual([...both.rejected].sort(), ['trap-x', 'trap-y']);
});

test('evidencePreview: méo phải null — step lạ/kind khác/thiếu observations/selection không phải mảng', () => {
  const I = needInter();
  const step = evStep(['obs-a'], ['trap-x']);
  assert.equal(I.evidencePreview(null, []), null, 'step null → null');
  assert.equal(I.evidencePreview(undefined, []), null);
  assert.equal(I.evidencePreview({}, []), null, 'step rác → null');
  assert.equal(I.evidencePreview({ ...step, kind: 'sequence' }, []), null, 'kind !== evidence → null');
  assert.equal(I.evidencePreview({ ...step, observations: undefined }, []), null, 'thiếu observations → null');
  assert.equal(I.evidencePreview(step, 'junk'), null, 'selection không phải mảng → null');
  assert.equal(I.evidencePreview(step, null), null);
});

test('evidencePreview: trùng / id lạ / confirm trong selection / quá cỡ pool → null', () => {
  const I = needInter();
  const step = evStep(['obs-a', 'obs-b'], ['trap-x']); // pool = obs-a, obs-b, trap-x (3)
  assert.equal(I.evidencePreview(step, ['obs-a', 'obs-a']), null, 'trùng id → null');
  assert.equal(I.evidencePreview(step, ['___lai___']), null, 'id lạ (không thuộc options) → null');
  assert.equal(I.evidencePreview(step, ['confirm-evidence']), null, 'confirm không phải quan sát → null');
  assert.equal(I.evidencePreview(step, ['obs-a', 'obs-b', 'trap-x', 'obs-a']), null, 'quá cỡ pool → null');
  // cap: selection đủ pool (không trùng) vẫn là preview PENDING hợp lệ (không null)
  const full = I.evidencePreview(step, ['obs-a', 'obs-b', 'trap-x']);
  assert.ok(full && full.complete === true && full.ok === false, 'đủ pool phải non-null, complete nhưng không ok (có reject)');
});

test('evidencePreview: thuần — không mutate step/selection, hai lần gọi cùng kết quả', () => {
  const I = needInter();
  const step = evStep(['obs-a', 'obs-b'], ['trap-x']);
  const snapStep = JSON.stringify(step);
  const sel = ['obs-b'];
  const p1 = I.evidencePreview(step, sel);
  const p2 = I.evidencePreview(step, sel);
  assert.equal(JSON.stringify(p1), JSON.stringify(p2), 'hai lần gọi khác nhau');
  assert.deepEqual(sel, ['obs-b'], 'selection bị mutate');
  assert.equal(JSON.stringify(step), snapStep, 'step bị mutate');
});

// ============================================================================
//  3) CONTENT — q11/q12/q13: kind 'evidence' CHỈ ở đó; khuôn step evidence đúng
//  (RED hiện tại: content chưa có q11..q13 — đỏ vì đúng lý do)
// ============================================================================

test('content: QUESTS có đủ q11, q12, q13 ngay sau q10; CONTENT_VERSION vẫn 1 (save cũ phải sống)', () => {
  const M = needContent();
  assert.equal(M.CONTENT_VERSION, 1, 'CONTENT_VERSION phải vẫn là 1 — checkpoint v1 cũ phải chạy tiếp');
  assert.deepEqual(M.QUESTS.map((q) => q.id),
    ['q01', 'q02', 'q03', 'q04', 'q05', 'q06', 'q07', 'q08', 'q09', 'q10', 'q11', 'q12', 'q13'],
    'thứ tự/đủ id quest sai — q11..q13 phải thêm ngay sau q10');
  for (const qid of ['q11', 'q12', 'q13']) assert.ok(M.questById(qid), `questById('${qid}') phải có`);
});

test('content: kind evidence CHỈ xuất hiện trong q11..q13; mỗi quest mới có >=1 evidence step', () => {
  const M = needContent();
  const byQuest = new Map();
  for (const { quest, route, step } of allSteps(M)) {
    if (step.kind !== 'evidence') continue;
    if (!byQuest.has(quest.id)) byQuest.set(quest.id, []);
    byQuest.get(quest.id).push(`${route.id}/${step.id}`);
  }
  assert.deepEqual([...byQuest.keys()].sort(), ['q11', 'q12', 'q13'],
    `evidence step chỉ được ở q11/q12/q13 — nhận ${JSON.stringify([...byQuest.keys()])}`);
  for (const qid of ['q11', 'q12', 'q13']) {
    assert.ok(byQuest.get(qid)?.length >= 1, `${qid} phải có >=1 evidence step — ${JSON.stringify(byQuest.get(qid) || [])}`);
  }
});

test('content: khuôn step evidence — observations {required, reject} là id option thật, không giao nhau, có đủ cặp reject', () => {
  const M = needContent(); const I = needInter();
  const CONFIRM = I.EVIDENCE_CONFIRM;
  const rows = allSteps(M).filter((x) => x.step.kind === 'evidence');
  assert.ok(rows.length >= 1, 'RED — chưa có step kind evidence trong content (cần q11..q13)');
  let anyReject = false;
  for (const { quest, route, step } of rows) {
    const at = `${quest.id}/${route.id}/${step.id}`;
    const obs = step.observations;
    assert.ok(obs && typeof obs === 'object' && !Array.isArray(obs), `${at}.observations phải là object {required, reject}`);
    for (const key of ['required', 'reject']) {
      assert.ok(Array.isArray(obs[key]), `${at}.observations.${key} phải là danh sách`);
    }
    assert.ok(obs.required.length >= 1, `${at}.observations.required phải >= 1 (chốt rỗng là vô nghĩa)`);
    const optIds = step.options.map((o) => o.id);
    assert.equal(new Set(optIds).size, optIds.length, `${at} options trùng id`);
    for (const id of obs.required) assert.ok(optIds.includes(id), `${at}.observations.required tham chiếu option lạ "${id}"`);
    for (const id of obs.reject) assert.ok(optIds.includes(id), `${at}.observations.reject tham chiếu option lạ "${id}"`);
    for (const id of [...obs.required, ...obs.reject]) {
      assert.notEqual(id, CONFIRM, `${at}: confirm không được nằm trong observations`);
      const o = step.options.find((x) => x.id === id);
      assert.ok(isStr(o.label) && isStr(o.detail), `${at} option "${id}" thiếu label/detail`);
    }
    const inter = obs.required.filter((id) => obs.reject.includes(id));
    assert.deepEqual(inter, [], `${at}: required và reject không được giao nhau (bước bất khả thi) — ${JSON.stringify(inter)}`);
    if (obs.reject.length >= 1) anyReject = true;
    // các field văn bản/cost chuẩn như step thường
    for (const key of ['id', 'title', 'hint', 'evidence', 'success', 'effect']) assert.ok(isStr(step[key]), `${at}.${key} phải non-empty`);
    assert.ok(Number.isInteger(step.cost) && step.cost >= 0, `${at}.cost phải nguyên >= 0`);
    assert.ok(Array.isArray(step.options) && step.options.length >= 2, `${at} phải có >= 2 option`);
    for (const o of step.options) assert.ok(isStr(o.id) && isStr(o.label) && isStr(o.detail), `${at} option thiếu id/label/detail`);
  }
  assert.ok(anyReject, 'ít nhất một evidence step phải có reject-list khác rỗng (có cái để loại mới có nghĩa thử)');
});

test('content: confirm-evidence là option thật của MỌI evidence step; solution = required + confirm; solution ví dụ phải ok', () => {
  const M = needContent(); const I = needInter();
  const CONFIRM = I.EVIDENCE_CONFIRM;
  const rows = allSteps(M).filter((x) => x.step.kind === 'evidence');
  assert.ok(rows.length >= 1, 'RED — chưa có step kind evidence trong content');
  for (const { quest, route, step } of rows) {
    const at = `${quest.id}/${route.id}/${step.id}`;
    const confirmOpt = step.options.find((o) => o.id === CONFIRM);
    assert.ok(confirmOpt, `${at}: "${CONFIRM}" phải là option thật trong step.options`);
    assert.ok(isStr(confirmOpt.label) && isStr(confirmOpt.detail), `${at}: confirm option thiếu label/detail`);
    assert.ok(multisetEqual(step.solution, [...step.observations.required, CONFIRM]),
      `${at}.solution phải = required (mọi thứ tự) + confirm — ${JSON.stringify(step.solution)} vs ${JSON.stringify(step.observations.required)}`);
    // solution ví dụ (bỏ confirm) phải qua preview ok
    const preview = I.evidencePreview(step, step.observations.required);
    assert.ok(preview && preview.ok === true, `${at}: solution ví dụ phải qua evidencePreview ok — ${JSON.stringify(preview)}`);
  }
  // step KHÔNG evidence không được dính confirm-evidence hay observations
  for (const { step } of allSteps(M)) {
    if (step.kind === 'evidence') continue;
    assert.ok(!step.options.some((o) => o.id === CONFIRM), `${step.id}: step thường không được chứa confirm-evidence`);
    assert.equal(step.observations, undefined, `${step.id}: step thường không được mang observations`);
  }
});

test('content: q11..q13 khuôn quest/route chuẩn — giải được trong budget, mastery tham chiếu thật, budget đủ', () => {
  const M = needContent();
  for (const qid of ['q11', 'q12', 'q13']) {
    const q = M.questById(qid);
    assert.ok(q, `thiếu ${qid}`);
    for (const key of ['title', 'summary', 'npc', 'place']) assert.ok(isStr(q[key]), `${qid}.${key} non-empty`);
    assert.ok(Number.isInteger(q.budget) && q.budget > 0, `${qid}.budget > 0`);
    assert.ok(Array.isArray(q.routes) && q.routes.length >= 1, `${qid} phải có >= 1 route`);
    for (const r of q.routes) {
      assert.ok(isStr(r.title) && isStr(r.description), `${qid}/${r.id} thiếu title/description`);
      assert.ok(Array.isArray(r.steps) && r.steps.length >= 1, `${qid}/${r.id} phải có >= 1 step`);
      assert.ok(Array.isArray(r.mastery) && r.mastery.length >= 1, `${qid}/${r.id}.mastery phải >= 1`);
      const stepIds = r.steps.map((s) => s.id);
      for (const id of r.mastery) assert.ok(stepIds.includes(id), `${qid}/${r.id}.mastery tham chiếu bước lạ "${id}"`);
      const sum = r.steps.reduce((a, s) => a + s.cost, 0);
      assert.ok(sum <= q.budget, `${qid}/${r.id}: tổng cost ${sum} vượt budget ${q.budget} — route bất khả thi`);
      const stepIdSet = new Set(stepIds);
      assert.equal(stepIdSet.size, stepIds.length, `${qid}/${r.id} steps trùng id`);
    }
  }
});

// ============================================================================
//  4) CORE.REDUCER — bước vô thứ tự: mọi hoán vị nhận, trùng/trap → wrong
// ============================================================================

test('unordered: chọn NGƯỢC thứ tự solution vẫn nhận từng phần (event select, không cộng nhịp) và commit đủ', () => {
  const M = needContent(); const C = needCore();
  for (const id of UNORDERED_IDS) {
    const row = allSteps(M).find((x) => x.step.id === id);
    assert.ok(row, `thiếu bước ${id}`);
    const { quest, route, step } = row;
    let s = walkToStep(C, quest.id, route.id, id);
    assert.equal(C.currentStep(s).id, id, `${id}: phải đang ở bước đó`);
    const beatsBefore = s.active.beats;
    const reversed = [...step.solution].reverse();
    let last = null;
    for (const opt of reversed) {
      last = C.chooseAction(s, opt);
      assert.equal(last.ok, true, `${id}: phần thành viên solution (${opt}) phải nhận — ${JSON.stringify({ ok: last.ok, err: last.err })}`);
      if (opt !== reversed[reversed.length - 1]) {
        assert.equal(last.event.type, 'select', `${id}: phần giữa phải event select — ${JSON.stringify(last.event)}`);
        assert.equal(last.state.active.beats, beatsBefore, `${id}: chọn chưa đủ không được cộng nhịp`);
      }
      s = last.state;
    }
    assert.equal(last.event.type, 'step', `${id}: đủ bộ phải commit (event step) — ${JSON.stringify(last.event)}`);
    assert.equal(last.state.active.beats, beatsBefore + step.cost, `${id}: nhịp chỉ cộng ĐÚNG một lần khi commit`);
    assert.notEqual(C.currentStep(last.state)?.id, id, `${id}: commit phải sang bước kế`);
  }
});

test('unordered: chọn TRÙNG phần đã chọn → no-op (ok + event select), selection/stepIndex/beats/mistakes giữ nguyên, kèm message giải thích', () => {
  const M = needContent(); const C = needCore();
  for (const id of UNORDERED_IDS) {
    const row = allSteps(M).find((x) => x.step.id === id);
    const { quest, route, step } = row;
    let s = walkToStep(C, quest.id, route.id, id);
    const first = step.solution[0];
    s = C.chooseAction(s, first).state;
    const beatsBefore = s.active.beats;
    const mistakesBefore = s.active.mistakes;
    const stepIndexBefore = s.active.stepIndex;
    const r = C.chooseAction(s, first);
    assert.equal(r.ok, true, `${id}: trùng phải là no-op hợp lệ (ok true), không phải invalid input`);
    assert.equal(r.event.type, 'select', `${id}: trùng phải phát event select, không phải wrong — ${JSON.stringify(r.event)}`);
    assert.ok(isStr(r.message), `${id}: no-op phải kèm message giải thích`);
    assert.ok(!r.message.includes('Chưa khớp căn cứ'), `${id}: message no-op không được là hint wrong — ${r.message}`);
    assert.deepEqual(r.state.active.selection, [first], `${id}: selection phải giữ nguyên`);
    assert.equal(r.state.active.stepIndex, stepIndexBefore, `${id}: stepIndex không được đổi`);
    assert.equal(r.state.active.beats, beatsBefore, `${id}: no-op không cộng nhịp`);
    assert.equal(r.state.active.mistakes, mistakesBefore, `${id}: no-op không cộng mistakes`);
    assert.equal(C.currentStep(r.state).id, id, `${id}: no-op không commit bước`);
  }
});

test('unordered: chọn TRAP (option ngoài solution) → wrong, giữ selection, không cộng nhịp', () => {
  const M = needContent(); const C = needCore();
  const rows = allSteps(M).filter((x) => UNORDERED_IDS.includes(x.step.id) &&
    x.step.options.some((o) => !x.step.solution.includes(o.id)));
  assert.ok(rows.length >= 1, 'cần ít nhất một bước unordered có trap (q06a-compare có option ngoài solution)');
  for (const { quest, route, step } of rows) {
    const trap = step.options.find((o) => !step.solution.includes(o.id));
    let s = walkToStep(C, quest.id, route.id, step.id);
    const kept = step.solution[0];
    s = C.chooseAction(s, kept).state;
    const beatsBefore = s.active.beats;
    const r = C.chooseAction(s, trap.id);
    assert.equal(r.ok, true, 'trap là kết quả chơi (wrong mềm), không phải invalid input');
    assert.equal(r.event.type, 'wrong', `${step.id}: trap phải wrong — ${JSON.stringify(r.event)}`);
    assert.ok(isStr(r.message), 'trap phải kèm hint');
    assert.deepEqual(r.state.active.selection, [kept], `${step.id}: selection phải giữ nguyên sau trap`);
    assert.equal(r.state.active.beats, beatsBefore, `${step.id}: trap không cộng nhịp`);
    assert.equal(C.currentStep(r.state).id, step.id, `${step.id}: trap không commit bước`);
  }
});

test('unordered: thứ tự xuôi (solution khai báo) vẫn chạy — old path không xê dịch', () => {
  const M = needContent(); const C = needCore();
  const row = allSteps(M).find((x) => x.step.id === 'q01a-pack');
  const { quest, route, step } = row;
  let s = walkToStep(C, quest.id, route.id, 'q01a-pack');
  const beatsBefore = s.active.beats;
  let last = null;
  for (const opt of step.solution) { last = C.chooseAction(s, opt); s = last.state; }
  assert.equal(last.event.type, 'step', 'thứ tự xuôi vẫn commit');
  assert.equal(last.state.active.beats, beatsBefore + step.cost);
});

// ============================================================================
//  5) CORE.REDUCER — kind evidence: toggle tự do, chốt thiếu → wrong giữ selection
//  (RED hiện tại: content chưa có evidence step — đỏ vì đúng lý do)
// ============================================================================

test('evidence: chọn quan sát = toggle tự do (event select, không nhịp); chọn lại để bỏ; mọi thứ tự được', () => {
  const M = needContent(); const C = needCore(); const I = needInter();
  const found = findEvidenceStep(M);
  assert.ok(found, 'RED — chưa có step kind evidence trong content (cần q11..q13)');
  const { quest, route, step } = found;
  let s = walkToStep(C, quest.id, route.id, step.id);
  const beatsBefore = s.active.beats;
  const [reqA, reqB] = step.observations.required;
  let r = C.chooseAction(s, reqA);
  assert.equal(r.ok, true, `chọn required phải ok — ${JSON.stringify({ ok: r.ok, err: r.err })}`);
  assert.equal(r.event.type, 'select', `chọn quan sát phải event select — ${JSON.stringify(r.event)}`);
  assert.deepEqual(r.state.active.selection, [reqA]);
  assert.equal(r.state.active.beats, beatsBefore, 'chọn chưa chốt không cộng nhịp');
  r = C.chooseAction(r.state, reqB);
  assert.deepEqual([...r.state.active.selection].sort(), [reqA, reqB].sort(), 'thêm quan sát thứ hai theo thứ tự tùy ý');
  r = C.chooseAction(r.state, reqA);
  assert.deepEqual(r.state.active.selection, [reqB], 'chọn lại cùng quan sát phải BỎ (toggle)');
  r = C.chooseAction(r.state, reqA);
  assert.deepEqual([...r.state.active.selection].sort(), [reqA, reqB].sort(), 'toggle lại phải chọn lại được');
  assert.equal(r.state.active.beats, beatsBefore, 'toggle chưa chốt vẫn không cộng nhịp');
});

test('evidence: chọn option reject-list là VIỆC CHỌN được (select) — chỉ bị loại khi chốt', () => {
  const M = needContent(); const C = needCore();
  const rows = allSteps(M).filter((x) => x.step.kind === 'evidence' && x.step.observations.reject.length >= 1);
  assert.ok(rows.length >= 1, 'RED — cần evidence step có reject-list trong content');
  const { quest, route, step } = rows[0];
  const trap = step.observations.reject[0];
  let s = walkToStep(C, quest.id, route.id, step.id);
  const r = C.chooseAction(s, trap);
  assert.equal(r.ok, true, 'chọn reject-list là quan sát tự do, không phải invalid');
  assert.equal(r.event.type, 'select', `phải event select — ${JSON.stringify(r.event)}`);
  assert.deepEqual(r.state.active.selection, [trap], 'reject-list được vào selection để người chơi tự thấy');
});

test('evidence: chốt khi còn thiếu → wrong, GIỮ selection, không cộng nhịp, mistakes tăng, không commit', () => {
  const M = needContent(); const C = needCore(); const I = needInter();
  const found = findEvidenceStep(M);
  assert.ok(found, 'RED — chưa có evidence step');
  const { quest, route, step } = found;
  const CONFIRM = I.EVIDENCE_CONFIRM;
  let s = walkToStep(C, quest.id, route.id, step.id);
  const beatsBefore = s.active.beats;
  const r = C.chooseAction(s, CONFIRM);
  assert.equal(r.ok, true, 'chốt thiếu là wrong mềm (không ném, không invalid)');
  assert.equal(r.event.type, 'wrong', `chốt thiếu phải wrong — ${JSON.stringify(r.event)}`);
  assert.equal(r.event.stepId, step.id, 'wrong phải mang stepId');
  assert.ok(isStr(r.message), 'wrong phải kèm nhắn thiếu gì');
  assert.equal(C.currentStep(r.state).id, step.id, 'chốt thất bại không commit');
  assert.deepEqual(r.state.active.selection, [], 'chốt khi selection rỗng phải giữ selection rỗng (không tự thêm)');
  assert.equal(r.state.active.beats, beatsBefore, 'chốt hỏng không cộng nhịp');
  assert.ok(r.state.active.mistakes >= 1, 'chốt sai phải đếm mistakes');
  // chốt khi đang giữ một phần selection → selection được GIỮ để sửa
  const pick = step.observations.required[0];
  s = C.chooseAction(s, pick).state;
  const r2 = C.chooseAction(s, CONFIRM);
  assert.equal(r2.event.type, 'wrong');
  assert.deepEqual(r2.state.active.selection, [pick], 'selection đang giữ phải được giữ nguyên sau chốt hỏng');
  assert.equal(r2.state.active.beats, beatsBefore, 'vẫn không cộng nhịp');
});

test('evidence: chốt khi dính reject-list → wrong, complete:true nhưng bị loại, selection giữ để gỡ', () => {
  const M = needContent(); const C = needCore(); const I = needInter();
  const rows = allSteps(M).filter((x) => x.step.kind === 'evidence' && x.step.observations.reject.length >= 1);
  assert.ok(rows.length >= 1, 'RED — cần evidence step có reject-list');
  const { quest, route, step } = rows[0];
  const CONFIRM = I.EVIDENCE_CONFIRM;
  let s = walkToStep(C, quest.id, route.id, step.id);
  for (const id of step.observations.required) s = C.chooseAction(s, id).state;
  const trap = step.observations.reject[0];
  s = C.chooseAction(s, trap).state;
  const beatsBefore = s.active.beats;
  const r = C.chooseAction(s, CONFIRM);
  assert.equal(r.event.type, 'wrong', `đủ required nhưng dính reject phải wrong — ${JSON.stringify(r.event)}`);
  assert.deepEqual([...r.state.active.selection].sort(),
    [...step.observations.required, trap].sort(), 'selection giữ nguyên để gỡ trap');
  assert.equal(r.state.active.beats, beatsBefore, 'không cộng nhịp');
  // gỡ trap rồi chốt → commit
  const r2 = C.chooseAction(r.state, trap);
  assert.deepEqual([...r2.state.active.selection].sort(), [...step.observations.required].sort(), 'toggle gỡ trap');
  const r3 = C.chooseAction(r2.state, CONFIRM);
  assert.equal(r3.event.type, 'step', `gỡ trap xong chốt phải commit — ${JSON.stringify(r3.event)}`);
  assert.equal(r3.state.active.beats, beatsBefore + step.cost, 'commit cộng đúng cost một lần');
});

test('evidence: MỌI hoán vị required + confirm đều chốt được như nhau (solution chỉ là ví dụ)', () => {
  const M = needContent(); const C = needCore(); const I = needInter();
  const found = findEvidenceStep(M);
  assert.ok(found, 'RED — chưa có evidence step');
  const { quest, route, step } = found;
  const CONFIRM = I.EVIDENCE_CONFIRM;
  const perms = permutations(step.observations.required, 24);
  assert.ok(perms.length >= 2, 'cần >= 2 hoán vị để chứng minh tự do thứ tự');
  for (const perm of perms) {
    let s = walkToStep(C, quest.id, route.id, step.id);
    const beatsBefore = s.active.beats;
    let last = null;
    for (const id of perm) { last = C.chooseAction(s, id); s = last.state; }
    last = C.chooseAction(s, CONFIRM);
    assert.equal(last.ok, true, `hoán vị ${JSON.stringify(perm)} phải chốt được — ${JSON.stringify({ ok: last.ok, err: last.err })}`);
    assert.equal(last.event.type, 'step', `hoán vị ${JSON.stringify(perm)}: chốt đạt phải advance (event step)`);
    assert.equal(last.state.active.beats, beatsBefore + step.cost, `hoán vị ${JSON.stringify(perm)}: beats cộng đúng một lần`);
    assert.notEqual(C.currentStep(last.state)?.id, step.id, 'chốt đạt phải sang bước kế');
  }
});

// ============================================================================
//  6) CORE.STARTPRACTICE — chặn mọi input không hợp lệ (unknown/busy/no_record/mastered)
// ============================================================================

test('startPractice: quest chưa hoàn thành → ok:false (không ném), state:input nguyên tham chiếu, có err+message', () => {
  const M = needContent(); const C = needCore();
  const s0 = C.newCareerState();
  const stepId = M.routeSteps('q01', 'a')[0].id;
  const r = C.startPractice(s0, 'q01', 'a', stepId);
  assert.ok(r, 'không được ném');
  assert.equal(r.ok, false, 'chưa có record hoàn thành phải từ chối');
  assert.equal(r.state, s0, 'invalid phải trả ĐÚNG state:input (cùng tham chiếu)');
  assert.ok(isStr(r.err), 'phải có err');
  assert.ok(isStr(r.message), 'phải có message cho người chơi');
});

test('startPractice: route CHƯA chơi (record route khác, mastery thiếu route) → từ chối', () => {
  const M = needContent(); const C = needCore();
  const q01 = M.questById('q01');
  let s = playRoute(C, C.newCareerState(), 'q01', 'a', 'q01/a');
  const bSteps = q01.routes.find((r) => r.id === 'b').steps;
  const r = C.startPractice(s, 'q01', 'b', bSteps[0].id);
  assert.equal(r.ok, false, `record chỉ có route a mà luyện route b phải từ chối — ${JSON.stringify({ ok: r.ok, err: r.err })}`);
  assert.equal(r.state, s, 'invalid trả state:input');
  assert.ok(isStr(r.message));
});

test('startPractice: unknown quest/route/step → ok:false, state:input, err có nghĩa', () => {
  const M = needContent(); const C = needCore();
  let s = playRoute(C, C.newCareerState(), 'q01', 'a', 'q01/a');
  const cases = [
    ['q99', 'a', 'anything', 'unknown_quest'],
    ['q01', 'zz', 'anything', 'unknown_route'],
    ['q01', 'a', '___step-khong-ton-tai___', 'unknown_step'],
    ['', '', '', null],
  ];
  for (const [qid, rid, stepId, err] of cases) {
    const r = C.startPractice(s, qid, rid, stepId);
    assert.ok(r, `startPractice(${qid},${rid},${stepId}) không được ném`);
    assert.equal(r.ok, false, `(${qid},${rid},${stepId}) phải từ chối`);
    assert.equal(r.state, s, 'invalid trả state:input');
    if (err) assert.equal(r.err, err, `err phải ${err} — nhận ${JSON.stringify(r.err)}`);
    else assert.ok(isStr(r.err), 'err phải non-empty');
    assert.ok(isStr(r.message), 'message phải có');
  }
});

test('startPractice: đang có run active → err busy, run cũ giữ nguyên', () => {
  const M = needContent(); const C = needCore();
  let s = playRoute(C, C.newCareerState(), 'q01', 'a', 'q01/a');
  s = C.startQuest(s, 'q02', 'a').state;
  const stepId = M.routeSteps('q02', 'a')[0].id;
  const r = C.startPractice(s, 'q02', 'a', stepId);
  assert.equal(r.ok, false, 'đang active mà luyện phải bị chặn');
  assert.equal(r.err, 'busy', `err phải busy — nhận ${JSON.stringify(r.err)}`);
  assert.equal(r.state, s, 'invalid trả state:input');
  assert.ok(r.state.active && r.state.active.questId === 'q02' && r.state.active.id === s.active.id,
    'run cũ phải giữ nguyên sau khi bị chặn');
});

test('startPractice: khâu ĐÃ có minh chứng (mastered) → từ chối, không luyện lại được', () => {
  const M = needContent(); const C = needCore();
  let s = playRoute(C, C.newCareerState(), 'q01', 'a', 'q01/a');
  for (const step of M.routeSteps('q01', 'a')) {
    const r = C.startPractice(s, 'q01', 'a', step.id);
    assert.equal(r.ok, false, `khâu ${step.id} đã mastered phải từ chối`);
    assert.equal(r.err, 'already_mastered', `err phải already_mastered — nhận ${JSON.stringify(r.err)}`);
    assert.equal(r.state, s, 'invalid trả state:input');
  }
});

test('startPractice: state corrupt truyền vào → ok:false err corrupt (không reset, không ném)', () => {
  const C = needCore();
  const bad = { v: 1, revision: 0, completed: { junk: true }, methods: [], artifacts: [], active: null, last: null };
  const r = C.startPractice(bad, 'q01', 'a', 'x');
  assert.equal(r.ok, false, 'state hỏng phải bị chặn');
  assert.equal(r.err, 'corrupt', `err phải corrupt — nhận ${JSON.stringify(r.err)}`);
  assert.equal(r.state, bad, 'invalid trả state:input');
});

test('startPractice: route ĐÃ chơi qua mastery (record route khác nhưng mastery có route) → được luyện', () => {
  const M = needContent(); const C = needCore();
  // q09/a hoàn thành CÓ HỢP TRỢ (mastery.a rỗng) → luyện một khâu tự làm → mastery.a = [khâu ấy]
  let s = playAssisted(C, C.newCareerState(), 'q09', 'a');
  const steps = M.routeSteps('q09', 'a');
  const first = C.startPractice(s, 'q09', 'a', steps[1].id);
  assert.equal(first.ok, true, `luyện khâu đầu tiên phải ok — ${JSON.stringify({ ok: first.ok, err: first.err })}`);
  let cur = first.state;
  for (const opt of steps[1].solution) cur = C.chooseAction(cur, opt).state;
  assert.equal(cur.active, null, 'khâu đích xong phải complete');
  assert.deepEqual(cur.completed.q09.mastery.a, [steps[1].id], 'mastery.a phải đúng khâu tự làm');
  // replay q09/b có hợp trợ → record.routeId = 'b' nhưng mastery vẫn có 'a' → luyện tiếp được
  s = playAssisted(C, cur, 'q09', 'b');
  assert.equal(s.completed.q09.routeId, 'b');
  const again = C.startPractice(s, 'q09', 'a', steps[2].id);
  assert.equal(again.ok, true, `record.routeId ('b') khác nhưng mastery có 'a' → phải luyện được — ${JSON.stringify({ ok: again.ok, err: again.err })}`);
});

// ============================================================================
//  7) CORE.STARTPRACTICE — run shape: id/stepIndex/prefix-assist/beats-prefixsum
// ============================================================================

test('startPractice: run đúng hợp đồng — id practice-<rev+1>-<idx>, stepIndex khóa, prefix assist + beats prefixsum', () => {
  const M = needContent(); const C = needCore();
  const steps = M.routeSteps('q01', 'a');
  let s = playAssisted(C, C.newCareerState(), 'q01', 'a'); // quest cũ hoàn thành toàn assist
  const idx = 2; // khâu giữa route
  const revBefore = s.revision;
  const r = C.startPractice(s, 'q01', 'a', steps[idx].id);
  assert.equal(r.ok, true, `startPractice phải ok — ${JSON.stringify({ ok: r.ok, err: r.err, message: r.message })}`);
  assert.ok(r.event && r.event.type === 'start', `event phải start — ${JSON.stringify(r.event || null)}`);
  assert.equal(r.event.stepId, steps[idx].id, 'event start phải mang stepId khâu đích');
  const p = r.state;
  assert.equal(p.revision, revBefore + 1, 'startPractice phải tăng revision đúng 1');
  const run = p.active;
  assert.ok(run, 'phải có run active');
  assert.equal(run.id, `practice-${revBefore + 1}-${idx}`, `id phải practice-${revBefore + 1}-${idx} — nhận ${run.id}`);
  assert.equal(run.questId, 'q01');
  assert.equal(run.routeId, 'a');
  assert.equal(run.contentVersion, 1);
  assert.equal(run.stepIndex, idx, 'stepIndex phải = idx khâu đích');
  assert.equal(run.mistakes, 0);
  assert.deepEqual(run.selection, [], 'selection khởi tạo rỗng');
  // prefix: toàn assist, beats = prefixsum cost
  const prefix = steps.slice(0, idx);
  const prefixBeats = prefix.reduce((a, x) => a + x.cost, 0);
  assert.equal(run.beats, prefixBeats, `beats phải = prefixsum (${prefixBeats}) — nhận ${run.beats}`);
  assert.equal(run.history.length, idx, 'history phải đủ prefix');
  for (let i = 0; i < idx; i++) {
    assert.equal(run.history[i].stepId, prefix[i].id, `history[${i}].stepId sai`);
    assert.equal(run.history[i].effect, 'assist:' + prefix[i].effect, `history[${i}] phải là assist prefix`);
    assert.equal(run.history[i].object, prefix[i].object, `history[${i}].object sai`);
  }
  assert.equal(run.assisted, true, 'có prefix assist → run.assisted true');
  // currentStep trả ĐÚNG khâu đích; validate + roundtrip byte-identical
  assert.equal(C.currentStep(p).id, steps[idx].id, 'currentStep phải là khâu đích');
  const text = JSON.stringify(p);
  const v = C.validateCareerState(JSON.parse(text));
  assert.equal(v.ok, true, `checkpoint practice phải validate ok — ${JSON.stringify({ ok: v.ok, err: v.err })}`);
  assert.equal(JSON.stringify(v.state), text, 'round-trip phải byte-identical');
  // input bất biến
  assert.deepEqual(s, JSON.parse(JSON.stringify(playAssisted(C, C.newCareerState(), 'q01', 'a'))),
    'startPractice không được mutate state truyền vào');
  assert.notEqual(p, s, 'phải trả state MỚI');
});

test('startPractice: khâu đích là bước ĐẦU (idx 0) — beats 0, không prefix, assisted false', () => {
  const M = needContent(); const C = needCore();
  const steps = M.routeSteps('q01', 'a');
  const s = playAssisted(C, C.newCareerState(), 'q01', 'a');
  const revBefore = s.revision;
  const r = C.startPractice(s, 'q01', 'a', steps[0].id);
  assert.equal(r.ok, true, `idx 0 phải ok — ${JSON.stringify({ ok: r.ok, err: r.err })}`);
  const run = r.state.active;
  assert.equal(run.id, `practice-${revBefore + 1}-0`, `id phải practice-${revBefore + 1}-0 — nhận ${run.id}`);
  assert.equal(run.stepIndex, 0);
  assert.equal(run.beats, 0, 'không prefix → beats 0');
  assert.deepEqual(run.history, [], 'không prefix → history rỗng');
  assert.equal(run.assisted, false, 'chưa assist gì → assisted false');
  assert.equal(C.currentStep(r.state).id, steps[0].id);
});

test('startPractice: khâu đích là bước CUỐI — prefix đủ mọi khâu trước, commit xong là hết route', () => {
  const M = needContent(); const C = needCore();
  const steps = M.routeSteps('q01', 'a');
  const idx = steps.length - 1;
  let s = playAssisted(C, C.newCareerState(), 'q01', 'a');
  const r = C.startPractice(s, 'q01', 'a', steps[idx].id);
  assert.equal(r.ok, true);
  const prefixBeats = steps.slice(0, idx).reduce((a, x) => a + x.cost, 0);
  assert.equal(r.state.active.beats, prefixBeats, 'beats = prefixsum mọi khâu trước');
  let cur = r.state;
  let last = null;
  for (const opt of steps[idx].solution) { last = C.chooseAction(cur, opt); cur = last.state; }
  assert.equal(last.event.type, 'complete', 'khâu cuối xong phải complete');
  assert.equal(cur.active, null);
  assert.deepEqual(cur.completed.q01.mastery.a, [steps[idx].id], 'mastery chỉ thêm khâu đích');
});

// ============================================================================
//  8) CORE — xong khâu đích: suffix tự đi assist, complete trong ĐÚNG 1 revision,
//     mastery gộp CHỈ khâu đích (mastery cũ giữ), assist đích không fake mastery
// ============================================================================

test('practice finish: commit khâu đích = complete NGAY, suffix tự assist, đúng 1 revision, mastery chỉ thêm đích', () => {
  const M = needContent(); const C = needCore();
  const steps = M.routeSteps('q01', 'a');
  const idx = 2;
  let s = playAssisted(C, C.newCareerState(), 'q01', 'a');
  const methodsBefore = clone(s.methods);
  const artifactsBefore = clone(s.artifacts);
  const revBefore = s.revision;
  let cur = C.startPractice(s, 'q01', 'a', steps[idx].id).state;
  assert.equal(cur.revision, revBefore + 1, 'startPractice tăng đúng 1 revision');
  let last = null;
  const picks = steps[idx].solution;
  for (let i = 0; i < picks.length; i++) {
    if (i === picks.length - 1) assert.equal(cur.revision, revBefore + picks.length,
      'thiết lập: trước lượt chốt đã dùng đúng start + các select');
    const revAtAction = cur.revision;
    last = C.chooseAction(cur, picks[i]);
    assert.equal(last.ok, true, `nạp solution khâu đích (${picks[i]}) phải ok`);
    cur = last.state;
    if (i < picks.length - 1) {
      assert.equal(cur.active && cur.active.id.startsWith('practice-'), true, 'giữa khâu đích vẫn là practice run');
      assert.equal(last.event.type, 'select', 'phần giữa phải event select');
      assert.equal(cur.revision, revAtAction + 1, 'mỗi select đúng 1 revision');
    } else {
      // lượt chốt: commit đích + suffix tự đi + finish tất cả trong ĐÚNG 1 revision
      assert.equal(cur.revision, revAtAction + 1,
        `commit + suffix + finish phải gọn trong ĐÚNG 1 revision (${revAtAction + 1}) — nhận ${cur.revision} (suffix không được cộng revision riêng)`);
    }
  }
  assert.equal(last.event.type, 'complete', `xong khâu đích phải complete NGAY (không đi tiếp suffix) — ${JSON.stringify(last.event)}`);
  assert.equal(cur.active, null, 'complete phải clear active');
  const rec = cur.completed.q01;
  assert.equal(rec.assisted, true, 'biên bản bàn giao gốc vẫn ghi có hỗ trợ');
  assert.equal(rec.beats, s.completed.q01.beats, 'bài luyện không thay số nhịp bàn giao');
  assert.deepEqual(rec.history, s.completed.q01.history, 'bài luyện không thay lịch sử bàn giao');
  assert.deepEqual(last.event.practice, { title: steps[idx].title, routeId: 'a', recorded: true });
  assert.deepEqual(rec.mastery.a, [steps[idx].id], `mastery.a phải CHỈ thêm khâu đích — ${JSON.stringify(rec.mastery.a)}`);
  assert.deepEqual(cur.methods, methodsBefore, 'chưa đủ minh chứng route → method không được cấp');
  assert.deepEqual(cur.artifacts, artifactsBefore, 'artifact không được cấp khi route chưa tự làm đủ');
  assert.deepEqual(cur.last, s.last, 'bài luyện không thay lượt bàn giao gần nhất');
});

test('practice gộp mastery: luyện TIẾP khâu khác → mastery cũ (khâu đã tự làm) GIỮ NGUYÊN, chỉ cộng khâu mới', () => {
  const M = needContent(); const C = needCore();
  const steps = M.routeSteps('q09', 'a');
  let s = playAssisted(C, C.newCareerState(), 'q09', 'a'); // mastery.a rỗng
  // luyện khâu idx1 (layout) tự làm
  let cur = C.startPractice(s, 'q09', 'a', steps[1].id).state;
  for (const opt of steps[1].solution) cur = C.chooseAction(cur, opt).state;
  assert.equal(cur.active, null);
  assert.deepEqual(cur.completed.q09.mastery.a, [steps[1].id], 'sau lượt 1: mastery.a = [khâu idx1]');
  // luyện khâu idx2 → mastery.a = [idx1, idx2] theo thứ tự route, không mất khâu cũ
  let cur2 = C.startPractice(cur, 'q09', 'a', steps[2].id).state;
  for (const opt of steps[2].solution) cur2 = C.chooseAction(cur2, opt).state;
  assert.equal(cur2.active, null, 'lượt 2 phải complete');
  assert.deepEqual(cur2.completed.q09.mastery.a, [steps[1].id, steps[2].id],
    `mastery.a phải giữ khâu cũ + thêm khâu mới theo thứ tự route — ${JSON.stringify(cur2.completed.q09.mastery.a)}`);
});

test('practice assist khâu đích: complete với suffix assist, KHÔNG fake mastery (mastery không đổi)', () => {
  const M = needContent(); const C = needCore();
  const steps = M.routeSteps('q01', 'a');
  let s = playAssisted(C, C.newCareerState(), 'q01', 'a');
  const masteryBefore = clone(s.completed.q01.mastery);
  const revBefore = s.revision;
  let cur = C.startPractice(s, 'q01', 'a', steps[2].id).state;
  const r = C.assistQuest(cur);
  assert.equal(r.ok, true, 'assist trên practice phải ok');
  assert.equal(r.event.type, 'complete', `assist khâu đích phải complete NGAY (suffix tự đi) — ${JSON.stringify(r.event)}`);
  cur = r.state;
  assert.equal(cur.active, null);
  assert.equal(cur.revision, revBefore + 2, 'assist + suffix phải gọn trong 1 revision sau start');
  assert.deepEqual(cur.completed.q01.mastery, masteryBefore, 'assist khâu đích không được fake mastery');
  assert.equal(cur.completed.q01.assisted, true);
  assert.ok(cur.completed.q01.history.every((h) => h.effect.startsWith('assist:')), 'toàn bộ history phải là assist');
  const total = steps.reduce((a, x) => a + x.cost, 0);
  assert.equal(cur.completed.q01.beats, total, `beats phải đủ tổng route (${total})`);
  assert.equal(cur.last.assisted, true);
});

test('practice cancel: không mất gì — record/mastery/methods/artifacts giữ nguyên, luyện lại được', () => {
  const M = needContent(); const C = needCore();
  let s = playAssisted(C, C.newCareerState(), 'q02', 'a'); // record route a, mastery rỗng → luyện được
  const snapshot = clone({ completed: s.completed, methods: s.methods, artifacts: s.artifacts });
  const steps = M.routeSteps('q02', 'a');
  const r0 = C.startPractice(s, 'q02', 'a', steps[0].id);
  assert.equal(r0.ok, true, `startPractice phải ok trước khi cancel — ${JSON.stringify({ ok: r0.ok, err: r0.err })}`);
  const r = C.cancelQuest(r0.state);
  assert.equal(r.ok, true, 'cancel practice phải ok');
  assert.equal(r.event.type, 'cancel');
  assert.equal(r.state.active, null, 'cancel phải clear active');
  assert.deepEqual(r.state.completed, snapshot.completed, 'cancel không được đụng completed');
  assert.deepEqual(r.state.methods, snapshot.methods, 'cancel không được đụng methods');
  assert.deepEqual(r.state.artifacts, snapshot.artifacts, 'cancel không được đụng artifacts');
  const again = C.startPractice(r.state, 'q02', 'a', steps[0].id);
  assert.equal(again.ok, true, 'sau cancel phải startPractice lại được');
});

test('luyện đủ các khâu thiếu → quest cũ hoàn thành minh chứng: method + artifact cấp ĐÚNG MỘT lần', () => {
  const M = needContent(); const C = needCore();
  const steps = M.routeSteps('q01', 'a');
  let s = playAssisted(C, C.newCareerState(), 'q01', 'a'); // quest cũ assist-all, mastery rỗng
  assert.deepEqual(s.completed.q01.mastery.a || [], [], 'tiền đề: mastery.a rỗng sau assist-all');
  for (const step of steps) {
    const r = C.startPractice(s, 'q01', 'a', step.id);
    assert.equal(r.ok, true, `luyện khâu ${step.id} phải ok — ${JSON.stringify({ ok: r.ok, err: r.err })}`);
    let cur = r.state;
    let last = null;
    for (const opt of step.solution) { last = C.chooseAction(cur, opt); cur = last.state; }
    assert.equal(last.event.type, 'complete', `khâu ${step.id}: xong phải complete`);
    s = cur;
  }
  const rec = s.completed.q01;
  assert.deepEqual([...rec.mastery.a].sort(), steps.map((x) => x.id).sort(), 'mastery.a phải đủ mọi khâu');
  assert.equal(s.methods.filter((m) => m === 'dinh-muc').length, 1, 'method dinh-muc cấp đúng 1 lần');
  assert.equal(s.artifacts.filter((a) => a === 'q01-a').length, 1, 'artifact q01-a cấp đúng 1 lần');
  // validate state cuối + roundtrip
  const text = JSON.stringify(s);
  const v = C.validateCareerState(JSON.parse(text));
  assert.equal(v.ok, true, `state cuối phải validate ok — ${JSON.stringify({ ok: v.ok, err: v.err })}`);
  assert.equal(JSON.stringify(v.state), text, 'round-trip byte-identical');
});

// ============================================================================
//  9) VALIDATE — practice guard: stepIndex khóa, prefix assist, record bắt buộc,
//     guard revision (stepIndex-idx + selection.length <= revision-started); forged bị chặn
// ============================================================================

/** checkpoint practice legit: q01/a assist-all rồi luyện khâu idx 2, chọn 1 phần solution */
function practiceCheckpoint(C, M) {
  const steps = M.routeSteps('q01', 'a');
  const idx = 2;
  let s = playAssisted(C, C.newCareerState(), 'q01', 'a');
  const revBefore = s.revision;
  let cur = C.startPractice(s, 'q01', 'a', steps[idx].id).state;
  cur = C.chooseAction(cur, steps[idx].solution[0]).state; // 1 lựa chọn pending
  return { state: cur, steps, idx, started: revBefore + 1 };
}

test('validate: checkpoint practice legit (đang giữ 1 lựa chọn) → ok + guard revision đúng biên', () => {
  const M = needContent(); const C = needCore();
  const { state, idx, started } = practiceCheckpoint(C, M);
  const text = JSON.stringify(state);
  const v = C.validateCareerState(JSON.parse(text));
  assert.equal(v.ok, true, `checkpoint practice phải ok — ${JSON.stringify({ ok: v.ok, err: v.err })}`);
  assert.equal(JSON.stringify(v.state), text, 'round-trip byte-identical');
  // biên guard: selection.length (1) <= revision - started (đang bằng 1)
  assert.equal(state.revision - started, 1, 'thiết lập test phải cho revision-started = 1');
  assert.equal(state.active.selection.length, 1, 'thiết lập test phải cho selection 1 phần');
  assert.equal(state.active.stepIndex, idx);
});

test('validate: forged practice — stepIndex lệch khỏi idx trong id → corrupt', () => {
  const M = needContent(); const C = needCore();
  const { state, idx } = practiceCheckpoint(C, M);
  const bad = JSON.parse(JSON.stringify(state));
  bad.active.stepIndex = idx + 1;
  const v = C.validateCareerState(bad);
  assert.equal(v.ok, false, 'stepIndex phải khóa theo idx trong run id');
  assert.equal(v.err, 'corrupt');
});

test('validate: forged practice — id revision 0 (started < 1) → corrupt', () => {
  const C = needCore();
  const { state } = practiceCheckpoint(C, needContent());
  const bad = JSON.parse(JSON.stringify(state));
  bad.active.id = 'practice-0-2';
  assert.equal(C.validateCareerState(bad).ok, false, 'started phải >= 1');
});

test('validate: forged practice — khâu đích ĐÃ mastered (mastery chứa step đích) → corrupt', () => {
  const M = needContent(); const C = needCore();
  const { state, steps, idx } = practiceCheckpoint(C, M);
  const bad = JSON.parse(JSON.stringify(state));
  bad.completed.q01.mastery.a = [steps[idx].id]; // cài minh chứng cho khâu đang luyện
  const v = C.validateCareerState(bad);
  assert.equal(v.ok, false, 'practice cho khâu đã có minh chứng phải corrupt');
  assert.equal(v.err, 'corrupt');
});

test('validate: forged practice — MẤT record hoàn thành → corrupt', () => {
  const C = needCore();
  const { state } = practiceCheckpoint(C, needContent());
  const bad = JSON.parse(JSON.stringify(state));
  delete bad.completed.q01;
  const v = C.validateCareerState(bad);
  assert.equal(v.ok, false, 'practice phải dựa trên record hoàn thành thật');
  assert.equal(v.err, 'corrupt');
});

test('validate: forged practice — prefix history bị tước assist: → corrupt', () => {
  const M = needContent(); const C = needCore();
  const { state, steps, idx } = practiceCheckpoint(C, M);
  assert.ok(idx >= 1, 'cần idx >= 1 để có prefix');
  const bad = JSON.parse(JSON.stringify(state));
  bad.active.history[0].effect = steps[0].effect; // tước tiền tố assist:
  const v = C.validateCareerState(bad);
  assert.equal(v.ok, false, 'prefix của practice phải toàn assist — history effect thường là forged');
  assert.equal(v.err, 'corrupt');
});

test('validate: forged practice — selection PHỒNG mà không có revision tương ứng → corrupt (guard biên)', () => {
  const M = needContent(); const C = needCore();
  const steps = M.routeSteps('q01', 'a');
  const idx = 2;
  let s = playAssisted(C, C.newCareerState(), 'q01', 'a');
  const started = s.revision + 1;
  const fresh = C.startPractice(s, 'q01', 'a', steps[idx].id).state;
  assert.equal(fresh.revision, started, 'sau start: revision = started');
  const bad = JSON.parse(JSON.stringify(fresh));
  bad.active.selection = [steps[idx].solution[0]]; // chưa có action nào sau start
  const v = C.validateCareerState(bad);
  assert.equal(v.ok, false, `selection 1 phần với revision-started = 0 phải corrupt — ${JSON.stringify({ ok: v.ok, err: v.err })}`);
});

test('validate: forged run CŨ — stepIndex vượt số action có thật trong revision → corrupt', () => {
  const M = needContent(); const C = needCore();
  // legit: q01/a commit bước đầu rồi giữ 1 lựa chọn (revision - started = 2)
  const steps = M.routeSteps('q01', 'a');
  let s = C.startQuest(C.newCareerState(), 'q01', 'a').state;
  const started = 1;
  s = C.chooseAction(s, steps[0].solution[0]).state; // select
  s = C.chooseAction(s, steps[1].solution[0]).state; // select ở bước kế
  assert.equal(s.active.stepIndex, 1, 'thiết lập: đang bước idx1');
  assert.equal(s.revision, 3, 'thiết lập: revision = started + 2');
  const okV = C.validateCareerState(JSON.parse(JSON.stringify(s)));
  assert.equal(okV.ok, true, 'checkpoint legit phải ok');
  // forged: giả revision nhỏ hơn mức stepIndex + selection cho phép
  const bad = JSON.parse(JSON.stringify(s));
  bad.revision = started; // 1 + 1 > 1 - 1... guard: stepIndex(1) + selection(1) = 2 > revision-started = 0
  const v = C.validateCareerState(bad);
  assert.equal(v.ok, false, 'run cũ với revision không đủ căn cứ phải corrupt');
  assert.equal(v.err, 'corrupt');
});

test('validate: unordered — selection pending tối đa solution.length-1; FULL SET pending → corrupt', () => {
  const M = needContent(); const C = needCore();
  const row = allSteps(M).find((x) => x.step.id === 'q01a-pack'); // solution 2 phần → cap 1
  const { quest, route, step } = row;
  let s = walkToStep(C, quest.id, route.id, 'q01a-pack');
  s = C.chooseAction(s, step.solution[0]).state; // 1 phần = cap length-1
  const okV = C.validateCareerState(JSON.parse(JSON.stringify(s)));
  assert.equal(okV.ok, true, `selection ${JSON.stringify(s.active.selection)} (đúng cap ${step.solution.length - 1}) phải ok — ${JSON.stringify({ ok: okV.ok, err: okV.err })}`);
  const bad = JSON.parse(JSON.stringify(s));
  bad.revision += 1; // nới revision để cap số lượng là lý do duy nhất bị chặn
  bad.active.selection = [...step.solution]; // FULL SET pending — reducer thật không bao giờ ra state này
  const v = C.validateCareerState(bad);
  assert.equal(v.ok, false, `FULL SET pending (${JSON.stringify(bad.active.selection)}) phải corrupt — selection lưu tối đa length-1`);
  assert.equal(v.err, 'corrupt');
});

test('validate: unordered — selection chứa phần ngoài solution hoặc trùng → corrupt', () => {
  const M = needContent(); const C = needCore();
  const row = allSteps(M).find((x) => x.step.id === 'q06a-compare'); // có trap
  const { quest, route, step } = row;
  let s = walkToStep(C, quest.id, route.id, 'q06a-compare');
  s = C.chooseAction(s, step.solution[0]).state;
  const trap = step.options.find((o) => !step.solution.includes(o.id)).id;
  const badTrap = JSON.parse(JSON.stringify(s));
  badTrap.active.selection = [trap];
  assert.equal(C.validateCareerState(badTrap).ok, false, 'selection trap phải corrupt');
  const badDup = JSON.parse(JSON.stringify(s));
  badDup.active.selection = [step.solution[0], step.solution[0]];
  assert.equal(C.validateCareerState(badDup).ok, false, 'selection trùng phải corrupt');
});

test('validate: evidence — pending selection trong cap phải ok; confirm/trùng/id lạ/quá cỡ → corrupt', () => {
  const M = needContent(); const C = needCore(); const I = needInter();
  const found = findEvidenceStep(M);
  assert.ok(found, 'RED — chưa có evidence step trong content');
  const { quest, route, step } = found;
  const CONFIRM = I.EVIDENCE_CONFIRM;
  const pool = step.options.map((o) => o.id).filter((id) => id !== CONFIRM);
  let s = walkToStep(C, quest.id, route.id, step.id);
  s = C.chooseAction(s, step.observations.required[0]).state;
  const okV = C.validateCareerState(JSON.parse(JSON.stringify(s)));
  assert.equal(okV.ok, true, `checkpoint evidence 1 quan sát phải ok — ${JSON.stringify({ ok: okV.ok, err: okV.err })}`);
  const base = JSON.parse(JSON.stringify(s));
  base.revision += 4; // nới revision để chỉ luật evidence là lý do chặn
  const mk = (sel) => {
    const raw = JSON.parse(JSON.stringify(base));
    raw.active.selection = sel;
    return raw;
  };
  assert.equal(C.validateCareerState(mk([CONFIRM])).ok, false, 'confirm trong selection lưu phải corrupt');
  assert.equal(C.validateCareerState(mk(['___lai___'])).ok, false, 'id lạ phải corrupt');
  assert.equal(C.validateCareerState(mk([pool[0], pool[0]])).ok, false, 'trùng phải corrupt');
  assert.equal(C.validateCareerState(mk([...pool, pool[0]])).ok, false, `quá cỡ (pool ${pool.length} + 1) phải corrupt`);
  // biên: đủ pool (không trùng, không confirm) là pending hợp lệ
  const fullOk = C.validateCareerState(mk([...pool]));
  assert.equal(fullOk.ok, true, `đủ pool (${JSON.stringify(pool)}) là pending hợp lệ — ${JSON.stringify({ ok: fullOk.ok, err: fullOk.err })}`);
});

// ============================================================================
//  10) STORE — checkpoint practice commit/reload chơi tiếp được; blob forged bị cách ly
// ============================================================================

test('store: checkpoint practice (đang giữ selection) commit + reload byte-identical + chơi tiếp complete được', () => {
  const M = needContent(); const C = needCore(); const S = needStore();
  const steps = M.routeSteps('q01', 'a');
  const idx = 2;
  const storage = memStorage();
  const store = S.createCareerStore({ storage, profileId: 'career-practice' });
  let s = store.load();
  assert.equal(s && s.revision, 0, 'store rỗng phải cho fresh state rev 0');
  // store chỉ nhận revision +1: commit sau MỖI hành động (như UI thật)
  let r = C.startQuest(s, 'q01', 'a');
  s = r.state;
  assert.equal(store.commit(s), true, 'commit sau start phải true');
  let guard = 0;
  while (C.currentStep(s) && guard++ < 60) {
    s = C.assistQuest(s).state;
    assert.equal(store.commit(s), true, `commit sau assist ${guard} phải true`);
  }
  const pr = C.startPractice(s, 'q01', 'a', steps[idx].id);
  assert.equal(pr.ok, true);
  s = pr.state;
  assert.equal(store.commit(s), true, 'commit checkpoint practice phải true');
  s = C.chooseAction(s, steps[idx].solution[0]).state;
  assert.equal(store.commit(s), true, 'commit practice đang giữ selection phải true');
  const text = store.exportText();
  const store2 = S.createCareerStore({ storage, profileId: 'career-practice' });
  const loaded = store2.load();
  assert.ok(loaded && loaded.active, 'reload phải còn practice run');
  assert.equal(loaded.active.id.startsWith('practice-'), true, `reload phải là practice run — ${loaded.active.id}`);
  assert.equal(C.currentStep(loaded).id, steps[idx].id, 'reload phải còn ở khâu đích');
  assert.deepEqual(loaded.active.selection, [steps[idx].solution[0]], 'reload phải giữ selection');
  assert.equal(JSON.stringify(loaded), text, 'reload phải byte-identical với blob đã lưu');
  // chơi tiếp TỪ state reload: xong khâu đích → complete, mastery thêm đúng khâu đích
  // (commit sau MỖI hành động — store chỉ nhận revision +1)
  let cur = loaded;
  let last = null;
  for (const opt of steps[idx].solution) {
    if (cur.active.selection.includes(opt)) continue;
    last = C.chooseAction(cur, opt); cur = last.state;
    assert.equal(store.commit(cur), true, `commit sau hành động (${opt}) phải true`);
  }
  assert.equal(last.event.type, 'complete', 'reload xong phải complete được');
  assert.equal(cur.active, null);
  assert.deepEqual(cur.completed.q01.mastery.a, [steps[idx].id], 'mastery phải thêm đúng khâu đích sau reload');
});

test('store: blob practice FORGED (selection 2 phần mà revision chỉ đủ 1) bị chặn commit + cách ly khi load', () => {
  const M = needContent(); const C = needCore(); const S = needStore();
  const steps = M.routeSteps('q01', 'a');
  const idx = 2;
  const storage = memStorage();
  const store = S.createCareerStore({ storage, profileId: 'career-practice-forged' });
  let s = store.load();
  // đi tới đúng checkpoint practice fresh (commit từng bước như store đòi revision +1)
  let r = C.startQuest(s, 'q01', 'a'); s = r.state; store.commit(s);
  let guard = 0;
  while (C.currentStep(s) && guard++ < 60) { s = C.assistQuest(s).state; store.commit(s); }
  const fresh = C.startPractice(s, 'q01', 'a', steps[idx].id).state;
  assert.equal(store.commit(fresh), true, 'commit practice fresh phải true');
  // forged: cộng 1 revision (chỉ đủ 1 lựa chọn) nhưng cài 2 phần selection
  const bad = JSON.parse(JSON.stringify(fresh));
  bad.revision = fresh.revision + 1;
  bad.active.selection = [...steps[idx].solution].slice(0, 2); // prefix đúngsolution, nhưng revision chỉ đủ 1
  const v = C.validateCareerState(JSON.parse(JSON.stringify(bad)));
  assert.equal(v.ok, false, 'thiết lập: state forged phải corrupt vì vượt guard revision');
  assert.equal(v.err, 'corrupt');
  assert.equal(store.commit(bad), false, 'commit forged phải false');
  assert.equal(store.status.failed, true, 'commit bị chặn phải đánh dấu failed');
  assert.equal(store.status.reason, 'corrupt', `lý do phải là corrupt (nội dung forged), không phải stale_revision — ${JSON.stringify(store.status)}`);
  const store3 = S.createCareerStore({ storage: memStorage({ [store.key]: JSON.stringify(bad) }), profileId: 'career-practice-forged' });
  const loaded = store3.load();
  assert.equal(loaded, null, 'load blob forged phải bị cách ly');
  assert.equal(store3.status.blocked, true);
  assert.equal(store3.status.reason, 'corrupt');
});

// ============================================================================
//  11) FINGERPRINT — QUESTS.slice(0,10) (q01..q10) nguyên bản sau khi thêm q11..q13
// ============================================================================

test('fingerprint: QUESTS.slice(0,10) — json đầy đủ q01..q10 giữ nguyên hash (mở rộng thuần cộng thêm)', () => {
  const M = needContent();
  const old10 = M.QUESTS.slice(0, 10);
  assert.deepEqual(old10.map((q) => q.id), ['q01', 'q02', 'q03', 'q04', 'q05', 'q06', 'q07', 'q08', 'q09', 'q10'],
    '10 quest đầu phải đúng q01..q10');
  const got = sha256Json(old10);
  assert.equal(got, '5ef2e5b61c99e577a6945dbf717ae3afa8050af6acdaad3543e4c5fbedbdf421',
    `fingerprint q01..q10 sai — thêm q11..q13/kind evidence phải thuần cộng thêm, không đụng quest cũ. sha256=${got}`);
});

// ============================================================================
//  12) OLD RUN PATH — đường chạy thường không xê dịch sau khi thêm practice/evidence
// ============================================================================

test('old run: startQuest vẫn run-<rev+1>, chơi trọn q02/a đúng beats/record; run id cũ không đụng khuôn practice', () => {
  const M = needContent(); const C = needCore();
  const q02 = M.questById('q02');
  const route = q02.routes[0];
  const r = C.startQuest(C.newCareerState(), 'q02', route.id);
  assert.equal(r.ok, true);
  assert.match(r.state.active.id, /^run-[1-9][0-9]*$/, `run id cũ phải khuôn run-N — ${r.state.active.id}`);
  assert.equal(r.state.active.id, `run-${r.state.revision}`, 'run id = revision sau start');
  const s = playRoute(C, C.newCareerState(), 'q02', route.id, 'q02 old-path');
  const sumCosts = route.steps.reduce((a, x) => a + x.cost, 0);
  assert.equal(s.completed.q02.beats, sumCosts, 'beats = tổng cost bước chốt như cũ');
  assert.equal(s.completed.q02.assisted, false);
  assert.equal(s.last.beats, sumCosts);
  // currentStep bình thường: ngoài run → null
  assert.equal(C.currentStep(C.newCareerState()), null);
});

// --- tổng -------------------------------------------------------------------
const total = passed + failed;
console.log(failed === 0
  ? `\n✅ Đã qua ${passed}/${total} test career-practice.`
  : `\n✗ ${failed}/${total} test career-practice ĐỎ (TDD — chờ content q11..q13 / sửa lỗi hợp đồng; xem lý do ✗ ở trên).`);
if (failed) process.exit(1);
