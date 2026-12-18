// ============================================================================
//  TEST CAREER-CORE — hợp đồng Content + Core "Chân Nghề" (Q01–Q13).
//  Spec: docs/designs/CAREER-IMPLEMENTATION-CONTRACT.md — mục "Content/core contract".
//  Phạm vi (test-writer, chỉ sửa file test):
//    · 13 định nghĩa quest q01..q13 / 30 route có nghĩa (bảng cứng 13/30, còn lại
//      derive từ content) + MỌI route giải được bằng solution trong budget khai báo
//    · 18 route legacy q01..q08 giữ nguyên hình dầu; q09/q10 (5 route) và chương
//      "mua-mua" q11..q13 (7 route) gia nhập thuần cộng thêm
//    · kind 'layout': solution = picks đủ slot + confirm-layout; pick là select,
//      chốt thiếu/chưa đạt là wrong; option chốt phải nằm trong options
//    · kind 'evidence': solution = các vật chứng bắt buộc + confirm-evidence; pick là
//      select toggle (thứ tự bất kỳ, chọn lại = bỏ), chốt thiếu bắt buộc hoặc đang mang
//      vật loại là wrong; mỗi thẻ vật chứng mang object riêng thuộc bảng vật dụng
//    · bước đối xứng (isUnorderedStep: q01a-pack/q03a-test/q06a-compare): bấm lại thẻ
//      ĐÃ chọn phải được giải thích là "đã quan sát" chứ KHÔNG phải wrong — giữ nguyên
//      selection/stepIndex/beats/mistakes/mastery (q03a-test đại diện)
//    · khóa Q10 theo minh chứng Q09 (q10a cần heat-box của Q09a, q10b cần vent-box
//      của Q09b, q10c luôn mở); khóa CHƯƠNG theo requiresQuest: q12 cần q11 hoàn thành
//      (kể hoàn thành có hỗ trợ), q13 cần q12; q13a cần an-labels, q13b cần an-samples
//      (minh chứng TỰ làm từ q11), q13c lối chuyện chỉ cần q12 — mở khóa bằng CHƠI
//      THẬT qua core, không bao giờ cắt/giả completed
//    · chọn sai / thiếu điều kiện (precondition) → KHÔNG tiến độ
//    · input bất biến: reducer không mutate state truyền vào
//    · replay/cancel không nhân đôi method/artifact; completed 1 record/qid
//    · chặn version tương lai (future_version / content_version), state strict-bounds+allowlist
//    · không có "money key" (xu/ví/tiền) trong content lẫn core state
//  Chạy: node scripts/test-career-core.mjs  (khuôn counter của scripts/test-game-save-health.mjs)
//  LƯU Ý TDD: khi src/game/career/content.js + core.js (+ layout.js/interactions.js)
//  chưa khớp hợp đồng, mọi test phải ĐỎ vì đúng lý do. Đừng vá code production cho test xanh.
// ============================================================================
import assert from 'node:assert/strict';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('✓', name); }
  catch (e) { failed++; console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
};

// --- nạp module theo hợp đồng; thiếu module → RED có lý do rõ ràng ---------
let CONTENT = null, CORE = null, LAYOUT = null, INTERACTIONS = null;
const missing = [];
try { CONTENT = await import('../src/game/career/content.js'); } catch (e) { missing.push('content.js (' + (e.code || e.message) + ')'); }
try { CORE = await import('../src/game/career/core.js'); } catch (e) { missing.push('core.js (' + (e.code || e.message) + ')'); }
try { LAYOUT = await import('../src/game/career/layout.js'); } catch (e) { missing.push('layout.js (' + (e.code || e.message) + ')'); }
try { INTERACTIONS = await import('../src/game/career/interactions.js'); } catch (e) { missing.push('interactions.js (' + (e.code || e.message) + ')'); }
const needContent = () => {
  if (!CONTENT) throw new Error('RED — module chưa tồn tại: src/game/career/' + missing.join(' | '));
  return CONTENT;
};
const needCore = () => {
  if (!CORE) throw new Error('RED — module chưa tồn tại: src/game/career/' + missing.join(' | '));
  return CORE;
};
const needLayout = () => {
  if (!LAYOUT) throw new Error('RED — module chưa tồn tại: src/game/career/' + missing.join(' | '));
  return LAYOUT;
};
const needInteractions = () => {
  if (!INTERACTIONS) throw new Error('RED — module chưa tồn tại: src/game/career/' + missing.join(' | '));
  return INTERACTIONS;
};

// --- allowlist lấy THẬT từ hợp đồng, không bịa thêm -------------------------
const QIDS = ['q01', 'q02', 'q03', 'q04', 'q05', 'q06', 'q07', 'q08', 'q09', 'q10', 'q11', 'q12', 'q13'];
// Bảng số route có nghĩa theo quest — phạm vi nội dung cứng (13 quest / 30 route);
// 18 route legacy q01..q08 giữ nguyên hình dầu khi q09/q10 + chương q11..q13 gia nhập.
const ROUTE_COUNTS = { q01: 3, q02: 2, q03: 2, q04: 3, q05: 2, q06: 2, q07: 2, q08: 2, q09: 2, q10: 3, q11: 2, q12: 2, q13: 3 };
const FAMILIES = ['kitchen', 'joinery', 'delivery', 'scribe', 'stage', 'ledger'];
const OBJECTS = ['supplies', 'pot', 'tray', 'vent', 'chair', 'cargo', 'document', 'light', 'receipt', 'customer', 'bench', 'box'];
const KINDS = ['select', 'sequence', 'place', 'inspect', 'deliver', 'layout', 'evidence'];
const METHODS = ['dinh-muc', 'thu-mau', 'dong-nghe', 'hieu-nguoi-dung', 'so-tay', 'day-chuyen', 'du-phong', 'doi-chieu'];
const ROUTE_IDS = ['a', 'b', 'c'];
const EVENT_TYPES = ['start', 'select', 'wrong', 'step', 'complete', 'assist', 'cancel'];
// Canonical state — hợp đồng: newCareerState() → {v:1,revision:0,completed:{},methods:[],artifacts:[],active:null,last:null}
const CANON = { v: 1, revision: 0, completed: {}, methods: [], artifacts: [], active: null, last: null };

const clone = (x) => JSON.parse(JSON.stringify(x));
const isStr = (x) => typeof x === 'string' && x.length > 0;
const multiset = (arr) => {
  const m = new Map();
  for (const x of arr || []) { const k = JSON.stringify(x); m.set(k, (m.get(k) || 0) + 1); }
  return m;
};
const multisetEqual = (a, b) => {
  const ma = multiset(a), mb = multiset(b);
  if (ma.size !== mb.size) return false;
  for (const [k, v] of ma) if (mb.get(k) !== v) return false;
  return true;
};
// "No money keys" — duyệt khóa mọi object lồng nhau, cấm khóa nghi nghiệp vụ tiền
const MONEY_KEY = /(xu|coin|money|currency|wallet|balance|gold|cash|price|salary|wage|sodu|vitien|tien)/i;
function walkKeysNoMoney(obj, path, depth = 0) {
  if (obj === null || typeof obj !== 'object' || depth > 12) return;
  for (const k of Object.keys(obj)) {
    assert.ok(!MONEY_KEY.test(k), `phát hiện money key "${k}" tại ${path}.${k} — career là local narrative, không xu/vật phẩm giao dịch`);
    walkKeysNoMoney(obj[k], path + '.' + k, depth + 1);
  }
}
/** tìm bước đầu tiên (toàn bộ content) có option hợp lệ nhưng KHÔNG nằm trong solution */
function findWrongPick(QUESTS) {
  for (const q of QUESTS) for (const r of q.routes) for (const s of r.steps) {
    if (s.kind === 'layout' || s.kind === 'evidence') continue; // layout/evidence: pick chỉ là lựa chọn xem trước (event select), wrong nằm ở lệnh chốt
    if (!Array.isArray(s.solution) || !Array.isArray(s.options) || !s.options.length) continue;
    const optIds = s.options.map((o) => o?.id);
    if (optIds.some((id) => typeof id !== 'string' || !id)) continue; // option thiếu id: bỏ bước này
    const wrong = optIds.find((id) => !s.solution.includes(id));
    if (typeof wrong === 'string') return { quest: q, route: r, stepId: s.id, wrongId: wrong };
  }
  return null;
}
/** tìm bước layout đầu tiên (kèm quest/route chứa nó) */
function findLayoutStep(QUESTS) {
  for (const q of QUESTS) for (const r of q.routes) for (const s of r.steps) {
    if (s.kind === 'layout') return { quest: q, route: r, step: s };
  }
  return null;
}
/** tìm bước evidence đầu tiên (kèm quest/route chứa nó) */
function findEvidenceStep(QUESTS) {
  for (const q of QUESTS) for (const r of q.routes) for (const s of r.steps) {
    if (s.kind === 'evidence') return { quest: q, route: r, step: s };
  }
  return null;
}
/** đi một route bằng ĐÚNG solution; trả state cuối (đã complete, active null) */
function walkSolution(C, state, quest, route, label) {
  const r = C.startQuest(state, quest.id, route.id);
  if (!r || r.ok !== true) {
    throw new Error(`startQuest ${quest.id}/${route.id} phải ok:true — nhận ${JSON.stringify({ ok: r && r.ok, err: r && r.err, message: r && r.message })}`);
  }
  return walkFromActive(C, r.state, quest, route, label);
}
/** đi tiếp từ run đang active (dùng sau khi cài scenario sai/assist) */
function walkFromActive(C, state, quest, route, label) {
  let last = null;
  for (let i = 0; i < route.steps.length + 3; i++) {
    const step = C.currentStep(state);
    if (!step) break;
    const stepId = step.id;
    if ((step.kind === 'layout' || step.kind === 'evidence') && state.active) {
      // layout/evidence chọn lại cùng phần là BỎ (toggle) — gỡ selection cũ để nạp solution sạch
      for (const sel of [...(state.active.selection || [])]) {
        if (step.solution.includes(sel) || step.kind === 'evidence') {
          const r0 = C.chooseAction(state, sel);
          if (r0 && r0.state) state = r0.state;
        }
      }
    }
    for (const optId of step.solution) {
      last = C.chooseAction(state, optId);
      if (!last || typeof last.ok !== 'boolean' || !last.state) {
        throw new Error(`${label} bước ${stepId}: chooseAction không trả đúng result — ${JSON.stringify(last && { ok: last && last.ok, err: last && last.err })}`);
      }
      if (last.ok !== true) {
        throw new Error(`${label} bước ${stepId}: nạp ĐÚNG solution (${optId}) mà bị từ chối — ${JSON.stringify({ ok: last.ok, err: last.err, message: last.message })} (softlock)`);
      }
      if (last.event) assert.ok(EVENT_TYPES.includes(last.event.type), `${label}: event type lạ "${last.event.type}" — hợp đồng chỉ cho ${EVENT_TYPES.join('|')}`);
      state = last.state;
    }
    const after = C.currentStep(state);
    if (after && after.id === stepId) {
      throw new Error(`${label}: SOFTLOCK — nạp đủ solution bước ${stepId} mà bước không commit`);
    }
  }
  if (!last || !last.event || last.event.type !== 'complete') {
    throw new Error(`${label}: đi hết solution nhưng event cuối không phải complete — ${JSON.stringify(last && last.event || null)}`);
  }
  return state;
}
/** đi tới đúng một bước (từ state mới, giải các bước trước bằng solution) */
function walkToStep(C, quest, route, stepId) {
  let s = C.startQuest(C.newCareerState(), quest.id, route.id).state;
  for (let i = 0; i < route.steps.length + 3; i++) {
    const cur = C.currentStep(s);
    if (!cur || cur.id === stepId) break;
    for (const opt of cur.solution) s = C.chooseAction(s, opt).state;
  }
  return s;
}
/** đi tới bước chỉ định (unlock bằng chơi thật nếu quest/route có điều kiện),
 *  chọn thẻ solution[0] rồi BẤM LẠI ĐÚNG thẻ đang chọn — trả dữ liệu để assert.
 *  Bối cảnh: thẻ unordered trên UI luôn enabled kèm aria-pressed, người chơi
 *  (nhất là mobile) bấm trúng thẻ đang chọn là tương tác thường, không phải lỗi. */
function reClickSelectedCard(C, M, quest, route, stepId) {
  const locked = quest.requiresQuest || quest.routes.some((r) => r.requires || r.requiresQuest);
  const base = locked ? prereqBaseState(C, M) : C.newCareerState();
  let s = C.startQuest(base, quest.id, route.id).state;
  for (let i = 0; i < route.steps.length + 3; i++) {
    const cur = C.currentStep(s);
    if (!cur || cur.id === stepId) break;
    for (const opt of cur.solution) s = C.chooseAction(s, opt).state;
  }
  const step = C.currentStep(s);
  if (!step || step.id !== stepId) throw new Error(`không tới được bước ${stepId} của ${quest.id}/${route.id} (đang ${step && step.id})`);
  const first = step.solution[0];
  const card = step.options.find((o) => o.id === first);
  const picked = C.chooseAction(s, first);
  if (!picked || picked.ok !== true) {
    throw new Error(`chọn thẻ solution[0] (${first}) phải ok:true — ${JSON.stringify(picked && { ok: picked.ok, err: picked.err })}`);
  }
  const before = {
    selection: clone(picked.state.active.selection), stepIndex: picked.state.active.stepIndex,
    beats: picked.state.active.beats, mistakes: picked.state.active.mistakes,
    completed: clone(picked.state.completed), methods: clone(picked.state.methods), artifacts: clone(picked.state.artifacts),
  };
  const re = C.chooseAction(picked.state, first); // BẤM LẠI thẻ đang chọn
  return { step, first, label: card && card.label, before, re };
}
/** mở khóa bằng CHƠI THẬT (không bao giờ cắt/giả completed):
 *  · hoàn thành MỌI route cung cấp outcome cho một requires nào đó (q09a/b cho Q10,
 *    q11a/b cho q13a/b);
 *  · hoàn thành (solution, có thể thay bằng assist nếu hợp đồng cho) MỌI quest được
 *    tham chiếu qua requiresQuest (q11 cho q12, q12 cho q13) — completion kể cả có
 *    hỗ trợ đều là điều kiện chương, nhưng ở đây đi bằng solution cho chắc. */
function prereqBaseState(C, M) {
  const neededOutcomes = new Set(M.QUESTS.flatMap((q) => q.routes.map((r) => r.requires).filter(Boolean)));
  const neededQuests = new Set([
    ...M.QUESTS.map((q) => q.requiresQuest),
    ...M.QUESTS.flatMap((q) => q.routes.map((r) => r.requiresQuest)),
  ].filter(Boolean));
  let s = C.newCareerState();
  const done = new Set();
  for (const quest of M.QUESTS) {
    for (const route of quest.routes) {
      if (route.outcome && neededOutcomes.has(route.outcome.key)) {
        s = walkSolution(C, s, quest, route, `${quest.id}/${route.id} (mở khóa)`);
        done.add(quest.id);
      }
    }
    if (neededQuests.has(quest.id) && !done.has(quest.id)) {
      s = walkSolution(C, s, quest, quest.routes[0], `${quest.id}/${quest.routes[0].id} (mở khóa requiresQuest)`);
      done.add(quest.id);
    }
  }
  return s;
}
/** shape bước layout theo hợp đồng: layout{slots,checks}, solution = picks đủ slot + confirm */
function assertLayoutStep(at, s) {
  const CONFIRM = needLayout().LAYOUT_CONFIRM;
  const layout = s.layout;
  assert.ok(layout && typeof layout === 'object' && !Array.isArray(layout), `${at} kind layout phải mang layout{slots,checks}`);
  const slots = layout.slots;
  assert.ok(Array.isArray(slots) && slots.length >= 2, `${at}.layout.slots phải >= 2 ô, đang ${JSON.stringify(slots && slots.length)}`);
  const slotIds = slots.map((x) => x.id);
  assert.ok(slotIds.every((id) => isStr(id)) && new Set(slotIds).size === slotIds.length, `${at}.layout.slots id phải khác nhau và non-empty`);
  for (const slot of slots) assert.ok(isStr(slot.label), `${at}.layout slot "${slot.id}" thiếu label`);
  const checks = layout.checks;
  assert.ok(Array.isArray(checks) && checks.length >= 1, `${at}.layout.checks phải >= 1 điều kiện`);
  const checkIds = checks.map((c) => c.id);
  assert.ok(checkIds.every((id) => isStr(id)) && new Set(checkIds).size === checkIds.length, `${at}.layout.checks id phải khác nhau và non-empty`);
  for (const c of checks) {
    assert.ok(isStr(c.label), `${at}.layout check "${c.id}" thiếu label`);
    assert.ok(typeof c.min === 'number' || typeof c.max === 'number', `${at}.layout check "${c.id}" phải khai báo min hoặc max`);
  }
  assert.ok(Array.isArray(s.solution) && s.solution.length === slots.length + 1,
    `${at}.layout.solution phải = ${slots.length} pick (mỗi ô một pick) + 1 lệnh chốt, đang ${s.solution && s.solution.length}`);
  assert.equal(s.solution[slots.length], CONFIRM, `${at}.layout.solution phần tử cuối phải là lệnh chốt "${CONFIRM}"`);
  const picks = s.solution.slice(0, slots.length);
  const pickSlots = [];
  for (const id of picks) {
    const o = s.options.find((x) => x.id === id);
    assert.ok(o, `${at}.layout pick "${id}" phải là option của bước`);
    assert.ok(slotIds.includes(o.slot), `${at}.layout pick "${id}".slot "${o.slot}" phải thuộc ${slotIds.join('|')}`);
    assert.ok(o.stats && typeof o.stats === 'object', `${at}.layout pick "${id}" thiếu stats`);
    for (const cid of checkIds) {
      const v = o.stats[cid];
      assert.ok(Number.isFinite(v) && v >= 0, `${at}.layout pick "${id}" stats.${cid} phải số >= 0, đang ${JSON.stringify(v)}`);
    }
    pickSlots.push(o.slot);
  }
  assert.deepEqual([...new Set(pickSlots)].sort(), [...slotIds].sort(),
    `${at}.layout solution picks phải phủ đúng một pick mỗi ô — ${JSON.stringify(pickSlots)}`);
  assert.ok(s.options.some((o) => o.id === CONFIRM), `${at}.layout options phải chứa lệnh chốt "${CONFIRM}"`);
  for (const o of s.options) {
    if (o.id === CONFIRM) continue;
    assert.ok(slotIds.includes(o.slot), `${at}.layout option "${o.id}" thiếu slot thuộc ${slotIds.join('|')}`);
  }
}

// ============================================================================
//  1) CONTENT — 13 quest / 30 route, shape đúng hợp đồng, solution khép kín trong budget
// ============================================================================

test('content: CONTENT_VERSION = 1 (khác 1 thì validate phải chặn content_version)', () => {
  const M = needContent();
  assert.ok('CONTENT_VERSION' in M, 'content.js phải export CONTENT_VERSION');
  assert.equal(M.CONTENT_VERSION, 1);
});

test('content: QUESTS là array đủ 13 quest q01..q13, không trùng id', () => {
  const M = needContent();
  assert.ok(Array.isArray(M.QUESTS), 'QUESTS phải là array');
  assert.equal(M.QUESTS.length, 13, `phải đủ 13 quest (Q01–Q13), đang ${M.QUESTS.length}`);
  assert.deepEqual(M.QUESTS.map((q) => q.id).sort(), QIDS, 'ids phải đúng q01..q13');
});

test('content: 30 route có nghĩa đúng bảng cứng (18 route legacy q01..q08 giữ nguyên hình dầu)', () => {
  const M = needContent();
  let total = 0;
  for (const q of M.QUESTS) {
    assert.equal(q.routes.length, ROUTE_COUNTS[q.id],
      `${q.id} phải đúng ${ROUTE_COUNTS[q.id]} route, đang ${q.routes.length}`);
    total += q.routes.length;
  }
  assert.equal(total, 30, `tổng route phải đúng 30, đang ${total}`);
  const legacy = M.QUESTS.filter((q) => QIDS.indexOf(q.id) < 8);
  assert.equal(legacy.reduce((a, q) => a + q.routes.length, 0), 18, '18 route legacy phải còn đủ');
  const expansion = M.QUESTS.filter((q) => q.id === 'q09' || q.id === 'q10');
  assert.equal(expansion.reduce((a, q) => a + q.routes.length, 0), 5, 'q09+q10 phải đủ 5 route lịch sử');
  const chapter = M.QUESTS.filter((q) => q.id === 'q11' || q.id === 'q12' || q.id === 'q13');
  assert.equal(chapter.reduce((a, q) => a + q.routes.length, 0), 7, 'chương mua-mua q11..q13 phải đủ 7 route');
});

test('content: quest shape — title/summary/npc/place/family∈6/budget>0/kit/unlocks⊆8 method', () => {
  const M = needContent();
  const indexOf = new Map(M.QUESTS.map((q, i) => [q.id, i]));
  for (const q of M.QUESTS) {
    assert.ok(isStr(q.title), `${q.id}.title phải non-empty string`);
    assert.ok(isStr(q.summary), `${q.id}.summary phải non-empty string`);
    assert.ok(isStr(q.npc), `${q.id}.npc phải non-empty string`);
    assert.ok(isStr(q.place), `${q.id}.place phải non-empty string`);
    assert.ok(FAMILIES.includes(q.family), `${q.id}.family "${q.family}" phải thuộc ${FAMILIES.join('|')}`);
    assert.ok(Number.isInteger(q.budget) && q.budget > 0, `${q.id}.budget phải số nguyên > 0, đang ${JSON.stringify(q.budget)}`);
    assert.ok(q.kit !== undefined, `${q.id}.kit phải có (bộ đồ nghề theo hợp đồng)`);
    assert.ok(Array.isArray(q.unlocks) && q.unlocks.length >= 1, `${q.id}.unlocks phải array >= 1 method`);
    for (const m of q.unlocks) assert.ok(METHODS.includes(m), `${q.id} unlock method lạ "${m}" — mapper profile chỉ biết ${METHODS.join(',')}`);
    assert.equal(new Set(q.unlocks).size, q.unlocks.length, `${q.id}.unlocks không được trùng`);
    // requiresQuest (cả cấp quest lẫn cấp route): tham chiếu quest TRƯỚC đó, không bịa, không vòng
    for (const ref of [q.requiresQuest, ...q.routes.map((r) => r.requiresQuest)]) {
      if (ref === undefined) continue;
      assert.ok(isStr(ref), `${q.id}.requiresQuest nếu có phải string non-empty`);
      assert.ok(indexOf.has(ref), `${q.id}.requiresQuest "${ref}" phải trỏ tới quest có thật`);
      assert.ok(indexOf.get(ref) < indexOf.get(q.id),
        `${q.id}.requiresQuest "${ref}" phải là quest TRƯỚC nó (không vòng, không forward)`);
    }
    for (const r of q.routes) {
      if (r.requires !== undefined) assert.ok(isStr(r.requires), `${q.id}/${r.id}.requires nếu có phải string non-empty`);
    }
  }
});

test('content: hợp đồng khóa chương — q12 cần q11, q13 cần q12; q13a cần an-labels, q13b cần an-samples, q13c lối chuyện không cần outcome', () => {
  const M = needContent();
  assert.equal(M.questById('q12').requiresQuest, 'q11', 'q12.requiresQuest phải là q11');
  assert.equal(M.questById('q13').requiresQuest, 'q12', 'q13.requiresQuest phải là q12');
  assert.ok(M.questById('q11').requiresQuest === undefined, 'q11 là đầu chương, không requiresQuest');
  for (const r of M.questById('q12').routes) {
    assert.equal(r.requiresQuest, 'q11', `q12/${r.id} phải requiresQuest q11`);
    assert.ok(!r.requires, `q12/${r.id} khóa bằng completion chương, không bằng outcome`);
  }
  const q13 = M.questById('q13');
  const byId = Object.fromEntries(q13.routes.map((r) => [r.id, r]));
  assert.equal(byId.a.requires, 'an-labels', 'q13/a phải require outcome "an-labels" (q11/a tự làm)');
  assert.equal(byId.b.requires, 'an-samples', 'q13/b phải require outcome "an-samples" (q11/b tự làm)');
  assert.ok(!byId.c.requires, 'q13/c lối chuyện không require outcome nào');
  for (const r of q13.routes) assert.equal(r.requiresQuest, 'q12', `q13/${r.id} phải requiresQuest q12`);
  for (const r of M.questById('q11').routes) {
    assert.ok(!r.requires && !r.requiresQuest, `q11/${r.id} là đầu chương nên luôn mở`);
  }
});

test('content: kind evidence — observations{required,reject}, confirm-evidence là option thật (không slot/stats/object), solution = required + confirm, thẻ vật chứng mang object riêng', () => {
  const M = needContent();
  const CONFIRM = needInteractions().EVIDENCE_CONFIRM;
  assert.equal(CONFIRM, 'confirm-evidence', 'EVIDENCE_CONFIRM phải là "confirm-evidence"');
  const evidenceSteps = [];
  for (const q of M.QUESTS) for (const r of q.routes) for (const s of r.steps) {
    if (s.kind !== 'evidence') continue;
    const at = `${q.id}/${r.id}/${s.id}`;
    evidenceSteps.push(at);
    const obs = s.observations;
    assert.ok(obs && typeof obs === 'object' && !Array.isArray(obs), `${at} kind evidence phải mang observations{required,reject}`);
    const optIds = s.options.map((o) => o.id);
    assert.ok(Array.isArray(obs.required) && obs.required.length >= 1, `${at}.observations.required phải >= 1 vật chứng bắt buộc`);
    assert.ok(Array.isArray(obs.reject), `${at}.observations.reject phải là mảng (có thể rỗng)`);
    for (const id of obs.required) assert.ok(optIds.includes(id), `${at}.observations.required tham chiếu option lạ "${id}"`);
    for (const id of obs.reject) assert.ok(optIds.includes(id), `${at}.observations.reject tham chiếu option lạ "${id}"`);
    for (const id of obs.required) assert.ok(!obs.reject.includes(id), `${at}: vật chứng "${id}" không thể vừa bắt buộc vừa bị loại`);
    // solution = các vật chứng bắt buộc + lệnh chốt ở cuối
    assert.deepEqual(s.solution, [...obs.required, CONFIRM],
      `${at}.solution phải = [...required, "${CONFIRM}"] — nhận ${JSON.stringify(s.solution)}`);
    // lệnh chốt là option thật, không mang slot/stats/object
    const confirmOpt = s.options.find((o) => o.id === CONFIRM);
    assert.ok(confirmOpt, `${at}: lệnh chốt "${CONFIRM}" phải là option thật trong options`);
    assert.equal(confirmOpt.confirm, true, `${at}: option chốt phải đánh dấu confirm:true`);
    assert.ok(!('slot' in confirmOpt) && !('stats' in confirmOpt) && !('object' in confirmOpt),
      `${at}: option chốt không được mang slot/stats/object — ${JSON.stringify(confirmOpt)}`);
    // mỗi thẻ vật chứng mang object riêng thuộc bảng vật dụng (per-card object)
    for (const o of s.options) {
      if (o.id === CONFIRM) continue;
      assert.ok(isStr(o.object) && OBJECTS.includes(o.object),
        `${at}: thẻ vật chứng "${o.id}" phải mang object riêng thuộc ${OBJECTS.join('|')} — nhận ${JSON.stringify(o.object)}`);
    }
  }
  assert.ok(evidenceSteps.length >= 1, 'content phải có ít nhất một bước kind evidence (chương mua-mua)');
});

test('content: bảng vật dụng — MỌI object của step thuộc allowlist (bắt object lạ), allowlist không trùng', () => {
  const M = needContent();
  assert.equal(new Set(OBJECTS).size, OBJECTS.length, 'allowlist OBJECTS không được trùng');
  const unknown = [];
  for (const q of M.QUESTS) for (const r of q.routes) for (const s of r.steps) {
    if (!OBJECTS.includes(s.object)) unknown.push(`${q.id}/${r.id}/${s.id} -> "${s.object}"`);
  }
  assert.deepEqual(unknown, [],
    `có step dùng object ngoài bảng ${OBJECTS.join('|')}: ${unknown.join(', ')}`);
});

test('content: union route.method toàn bộ quest = ĐÚNG 8 method core (mapper profile dựa list này)', () => {
  const M = needContent();
  const union = new Set(M.QUESTS.flatMap((q) => q.routes.map((r) => r.method)));
  assert.deepEqual([...union].sort(), [...METHODS].sort(),
    `union route.method ${JSON.stringify([...union])} phải khớp 8 method hợp đồng ${METHODS.join(',')}`);
  for (const q of M.QUESTS) for (const r of q.routes) {
    assert.ok(Array.isArray(r.mastery) && r.mastery.length >= 1,
      `${q.id}/${r.id}.mastery phải là danh sách bước cần minh chứng tự làm (methods chỉ cấp khi đủ)`);
    const stepIds = r.steps.map((s) => s.id);
    for (const id of r.mastery) assert.ok(stepIds.includes(id), `${q.id}/${r.id}.mastery tham chiếu bước lạ "${id}"`);
  }
});

test('content: routes — >=1 route/quest, id∈{a,b,c} không trùng, title/description/method hợp lệ', () => {
  const M = needContent();
  for (const q of M.QUESTS) {
    assert.ok(Array.isArray(q.routes) && q.routes.length >= 1, `${q.id} phải có >= 1 route`);
    const ids = q.routes.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length, `${q.id} routes trùng id: ${ids}`);
    for (const r of q.routes) {
      assert.ok(ROUTE_IDS.includes(r.id), `${q.id}/${r.id} id route phải thuộc ${ROUTE_IDS.join('|')}`);
      assert.ok(isStr(r.title), `${q.id}/${r.id}.title non-empty`);
      assert.ok(isStr(r.description), `${q.id}/${r.id}.description non-empty`);
      assert.ok(METHODS.includes(r.method), `${q.id}/${r.id}.method "${r.method}" phải thuộc 8 method core`);
      assert.ok(Array.isArray(r.steps) && r.steps.length >= 1, `${q.id}/${r.id} phải có >= 1 step`);
    }
  }
});

test('content: steps — đủ field, object/kind đúng allowlist, cost nguyên >= 0', () => {
  const M = needContent();
  for (const q of M.QUESTS) for (const r of q.routes) {
    const stepIds = r.steps.map((s) => s.id);
    assert.equal(new Set(stepIds).size, stepIds.length, `${q.id}/${r.id} steps trùng id`);
    for (const s of r.steps) {
      const at = `${q.id}/${r.id}/${s.id}`;
      assert.ok(isStr(s.title), `${at}.title non-empty`);
      assert.ok(isStr(s.hint), `${at}.hint non-empty (wrong phải trả hint)`);
      assert.ok(OBJECTS.includes(s.object), `${at}.object "${s.object}" phải thuộc ${OBJECTS.join('|')}`);
      assert.ok(KINDS.includes(s.kind), `${at}.kind "${s.kind}" phải thuộc ${KINDS.join('|')}`);
      assert.ok(Number.isInteger(s.cost) && s.cost >= 0, `${at}.cost phải nguyên >= 0, đang ${JSON.stringify(s.cost)}`);
      assert.ok(isStr(s.success), `${at}.success non-empty`);
      if (s.kind === 'layout') assertLayoutStep(at, s);
    }
  }
});

test('content: options & solution — mọi step có options, solution tham chiếu hợp lệ, sequence >= 2', () => {
  const M = needContent();
  for (const q of M.QUESTS) for (const r of q.routes) for (const s of r.steps) {
    const at = `${q.id}/${r.id}/${s.id}`;
    assert.ok(Array.isArray(s.options) && s.options.length >= 1, `${at} phải có >= 1 option (kể cả inspect)`);
    const optIds = s.options.map((o) => o.id);
    assert.equal(new Set(optIds).size, optIds.length, `${at} options trùng id`);
    for (const o of s.options) {
      assert.ok(isStr(o.id), `${at} option id non-empty`);
      assert.ok(isStr(o.label), `${at} option "${o.id}" thiếu label`);
      assert.ok(isStr(o.detail), `${at} option "${o.id}" thiếu detail`);
    }
    assert.ok(Array.isArray(s.solution) && s.solution.length >= 1, `${at}.solution phải >= 1`);
    for (const id of s.solution) assert.ok(optIds.includes(id), `${at}.solution tham chiếu option lạ "${id}"`);
    if (s.kind === 'sequence') assert.ok(s.solution.length >= 2, `${at} kind sequence phải solution >= 2, đang ${s.solution.length}`);
  }
});

test('content: evidence hiển rõ + effect là tag ngắn (không giấu đáp án)', () => {
  const M = needContent();
  for (const q of M.QUESTS) for (const r of q.routes) for (const s of r.steps) {
    const at = `${q.id}/${r.id}/${s.id}`;
    assert.ok(isStr(s.evidence), `${at}.evidence phải non-empty — bằng chứng để suy ra đáp án, không giấu`);
    assert.ok(isStr(s.effect), `${at}.effect non-empty`);
    assert.ok(s.effect.length <= 48 && !/\s/.test(s.effect), `${at}.effect phải là tag ngắn không khoảng trắng, đang "${s.effect}"`);
  }
});

test('content: budget khai báo đủ — MỌI route tổng cost bước <= budget quest', () => {
  const M = needContent();
  for (const q of M.QUESTS) for (const r of q.routes) {
    const sum = r.steps.reduce((a, s) => a + s.cost, 0);
    assert.ok(sum <= q.budget, `${q.id}/${r.id}: tổng cost route (${sum}) VƯỢT budget quest (${q.budget}) — nội dung khai báo sai, người chơi hết budget không thể xong`);
  }
});

test('content: questById/routeSteps tra cứu đúng; id lạ (q99) không ném', () => {
  const M = needContent();
  assert.ok(M.questById, 'phải export questById');
  assert.ok(M.routeSteps, 'phải export routeSteps');
  const q1 = M.questById('q01');
  assert.ok(q1, "questById('q01') phải trả quest");
  assert.equal(q1.id, 'q01');
  assert.deepEqual(M.questById('q01'), M.QUESTS[0], 'questById phải trả đúng entry trong QUESTS');
  const steps = M.routeSteps('q01', M.QUESTS[0].routes[0].id);
  assert.ok(Array.isArray(steps) && steps.length >= 1, 'routeSteps(q01, route hợp lệ) phải trả mảng steps');
  assert.deepEqual(steps, M.QUESTS[0].routes[0].steps, 'routeSteps phải khớp steps của route');
  assert.ok(M.questById('q09') && M.questById('q10'), 'q09/q10 phải tra cứu được sau mở rộng');
  assert.ok(!M.questById('q99'), "questById('q99') phải falsy");
  const rs = M.routeSteps('q99', 'a');
  assert.ok(rs == null || (Array.isArray(rs) && rs.length === 0), 'routeSteps id lạ phải null/mảng rỗng');
});

// ============================================================================
//  2) CORE — mỗi quest: MỌI route giải được bằng solution, đúng beats/budget
//     (route có requires/requiresQuest: mở khóa bằng CHƠI THẬT qua prereqBaseState,
//      không bao giờ cắt/giả completed)
// ============================================================================

for (const q of (CONTENT ? CONTENT.QUESTS : QIDS.map((id) => ({ id })))) {
  test(`${q.id.toUpperCase()}: mọi route giải được trong budget — beats = cost bước chốt, unlocks không trùng`, () => {
    const M = needContent(); const C = needCore();
    const quest = M.questById(q.id);
    assert.ok(quest, `${q.id} phải tồn tại trong QUESTS`);
    const locked = quest.requiresQuest || quest.routes.some((r) => r.requires || r.requiresQuest);
    const base = locked ? prereqBaseState(C, M) : C.newCareerState();
    for (const route of quest.routes) {
      const label = `${quest.id}/${route.id}`;
      const state = walkSolution(C, base, quest, route, label);
      assert.equal(state.active, null, `${label}: complete phải clear active`);
      assert.ok(state.completed && state.completed[quest.id], `${label}: completed phải có record cho ${quest.id}`);
      const sumCosts = route.steps.reduce((a, s) => a + s.cost, 0);
      assert.ok(state.last, `${label}: sau complete phải có last`);
      assert.deepEqual(Object.keys(state.last).sort(), ['assisted', 'beats', 'questId', 'routeId'],
        `${label}: last phải đúng shape {questId,routeId,assisted,beats} — ${JSON.stringify(state.last)}`);
      assert.equal(state.last.questId, quest.id, `${label}: last.questId sai`);
      assert.equal(state.last.routeId, route.id, `${label}: last.routeId sai`);
      assert.equal(state.last.assisted, false, `${label}: tự chơi last.assisted phải false`);
      assert.equal(state.last.beats, sumCosts,
        `${label}: beats (${state.last.beats}) phải bằng tổng cost các bước đã chốt (${sumCosts}) — chi phí chỉ tính bước chốt`);
      assert.ok(state.last.beats <= quest.budget,
        `${label}: beats (${state.last.beats}) VƯỢT budget khai báo (${quest.budget})`);
      // Hợp đồng thực thi: methods cấp theo ROUTE (route.mastery đủ minh chứng), không phải cả quest.unlocks
      const nMethod = state.methods.filter((x) => x === route.method).length;
      assert.equal(nMethod, 1, `${label}: route.method "${route.method}" phải vào methods ĐÚNG 1 lần, đang ${nMethod}`);
      for (const m of state.methods) assert.ok(METHODS.includes(m), `${label}: methods chứa id lạ "${m}"`);
      assert.equal(new Set(state.methods).size, state.methods.length, `${label}: methods không được trùng`);
      // artifact id <questId>-<routeId>, ghi đúng một lần sau khi tự làm đủ mọi bước route
      const artifactId = `${quest.id}-${route.id}`;
      const nArt = state.artifacts.filter((x) => x === artifactId).length;
      assert.equal(nArt, 1, `${label}: artifact "${artifactId}" phải ghi ĐÚNG 1 lần, đang ${nArt}`);
      // completed record đúng shape hợp đồng: {questId,routeId,contentVersion,assisted,beats,history,mastery}
      const rec = state.completed[quest.id];
      assert.deepEqual(Object.keys(rec).sort(),
        ['assisted', 'beats', 'contentVersion', 'history', 'mastery', 'questId', 'routeId'],
        `${label}: completed record sai shape — ${JSON.stringify(Object.keys(rec))}`);
      assert.equal(rec.questId, quest.id, `${label}: record.questId sai`);
      assert.equal(rec.routeId, route.id, `${label}: record.routeId sai`);
      assert.equal(rec.assisted, false, `${label}: tự chơi record.assisted phải false`);
      assert.equal(rec.beats, sumCosts, `${label}: record.beats sai`);
      // mastery: mọi bước tự làm phải nằm trong minh chứng của route này
      const selfDone = rec.mastery && rec.mastery[route.id] || [];
      assert.deepEqual([...selfDone].sort(), route.steps.map((s) => s.id).sort(),
        `${label}: mastery[${route.id}] phải đủ mọi bước tự làm — ${JSON.stringify(rec.mastery)}`);
    }
  });
}

// ============================================================================
//  2b) Khóa Q10 theo minh chứng Q09 — startQuest chặn locked_route, q10c luôn mở
// ============================================================================

test('khóa: q10a cần heat-box (Q09a), q10b cần vent-box (Q09b) — chặn khi sổ trắng; q10c luôn mở', () => {
  const M = needContent(); const C = needCore();
  const q10 = M.questById('q10');
  assert.ok(q10, 'phải có q10');
  assert.equal(q10.routes[0].requires, 'heat-box', 'q10/a phải khai báo requires heat-box');
  assert.equal(q10.routes[1].requires, 'vent-box', 'q10/b phải khai báo requires vent-box');
  assert.ok(!q10.routes[2].requires, 'q10/c hộp mượn không được khai báo requires');
  const s0 = C.newCareerState();
  const ra = C.startQuest(s0, 'q10', 'a');
  assert.equal(ra.ok, false, 'q10/a chưa có hộp giữ ấm tự làm phải bị chặn');
  assert.equal(ra.err, 'locked_route', `err phải locked_route — nhận ${JSON.stringify(ra.err)}`);
  assert.ok(isStr(ra.message) && ra.message.length > 0, 'locked phải kèm message cho người chơi');
  assert.equal(ra.state, s0, 'invalid trả đúng state:input');
  const rb = C.startQuest(s0, 'q10', 'b');
  assert.equal(rb.ok, false, 'q10/b chưa có hộp thoáng tự làm phải bị chặn');
  assert.equal(rb.err, 'locked_route', `err phải locked_route — nhận ${JSON.stringify(rb.err)}`);
  const rc = C.startQuest(s0, 'q10', 'c');
  assert.equal(rc.ok, true, `q10/c hộp mượn phải luôn mở — ${JSON.stringify({ ok: rc.ok, err: rc.err, message: rc.message })}`);
  assert.ok(rc.state.active && rc.state.active.questId === 'q10' && rc.state.active.routeId === 'c',
    'q10/c phải start được run');
});

test('khóa: Q09 không bao giờ khóa; chơi THẬT Q09a (core) mở q10a nhưng q10b vẫn khóa', () => {
  const M = needContent(); const C = needCore();
  const q09 = M.questById('q09');
  assert.ok(q09, 'phải có q09');
  for (const r of q09.routes) {
    const r0 = C.startQuest(C.newCareerState(), q09.id, r.id);
    assert.equal(r0.ok, true, `Q09/${r.id} là quest mở rộng gốc, không được bị khóa — ${JSON.stringify({ ok: r0.ok, err: r0.err })}`);
  }
  let s = walkSolution(C, C.newCareerState(), q09, q09.routes[0], 'q09/a mở-q10a');
  const ra = C.startQuest(s, 'q10', 'a');
  assert.equal(ra.ok, true,
    `q10/a phải mở sau khi TỰ làm q09/a qua core — ${JSON.stringify({ ok: ra.ok, err: ra.err, message: ra.message })}`);
  assert.ok(ra.state.active && ra.state.active.questId === 'q10' && ra.state.active.routeId === 'a',
    'q10/a phải start được run sau khi có minh chứng');
  const closed = C.cancelQuest(ra.state); // trả run để thử q10/b không dính lỗi busy
  const rb = C.startQuest(closed.state, 'q10', 'b');
  assert.equal(rb.ok, false, 'q10/b vẫn phải khóa khi mới có minh chứng q09/a');
  assert.equal(rb.err, 'locked_route', 'err phải locked_route');
});

test('khóa: chơi THẬT cả hai route Q09 (gộp 1 record q09) thì cả q10a lẫn q10b đều mở', () => {
  const M = needContent(); const C = needCore();
  const base = prereqBaseState(C, M);
  const q09 = M.questById('q09');
  assert.ok(base.completed[q09.id], 'prereq phải ghi completed cho q09 bằng core thật');
  const both = base.completed[q09.id].mastery;
  assert.ok(both.a && both.b, `cả hai route q09 phải có minh chứng trong MỘT record (replay gộp) — ${JSON.stringify(Object.keys(both))}`);
  const C2 = needCore();
  for (const rid of ['a', 'b']) {
    const r = C2.startQuest(base, 'q10', rid);
    assert.equal(r.ok, true, `q10/${rid} phải mở sau khi tự làm đủ q09a+q09b — ${JSON.stringify({ ok: r.ok, err: r.err })}`);
  }
});

test('content: routeAccess(route, world) export cho UI — {ok,reason} khớp khóa q10 theo world chiếu từ completed THẬT', () => {
  const M = needContent(); const C = needCore();
  assert.equal(typeof M.routeAccess, 'function', 'content.js phải export routeAccess(route, world)');
  const q10 = M.questById('q10');
  const blank = M.projectWorld({});
  const la = M.routeAccess(q10.routes[0], blank);
  assert.ok(la && la.ok === false && isStr(la.reason) && la.reason.length > 0,
    `routeAccess(q10/a, world rỗng) phải {ok:false, reason:string} — ${JSON.stringify(la)}`);
  const lb = M.routeAccess(q10.routes[1], blank);
  assert.ok(lb && lb.ok === false && isStr(lb.reason), `routeAccess(q10/b, world rỗng) phải {ok:false, reason:string} — ${JSON.stringify(lb)}`);
  const lc = M.routeAccess(q10.routes[2], blank);
  assert.ok(lc && lc.ok === true, `routeAccess(q10/c, world rỗng) phải {ok:true} — ${JSON.stringify(lc)}`);
  const q09 = M.questById('q09');
  const s = walkSolution(C, C.newCareerState(), q09, q09.routes[0], 'q09/a routeAccess');
  const world = M.projectWorld(s.completed);
  const ok10a = M.routeAccess(q10.routes[0], world);
  assert.ok(ok10a && ok10a.ok === true, `routeAccess(q10/a, world có heat-box từ core thật) phải ok:true — ${JSON.stringify(ok10a)}`);
  const stillB = M.routeAccess(q10.routes[1], world);
  assert.ok(stillB && stillB.ok === false, 'routeAccess(q10/b) vẫn phải chặn khi chưa có vent-box');
});

// ============================================================================
//  2b-2) Khóa chương theo requiresQuest — q12 cần q11, q13 cần q12 (kể hoàn thành
//         có hỗ trợ); q13a/b cần minh chứng TỰ làm từ q11; q13c lối chuyện chỉ cần q12
// ============================================================================

test('khóa chương: q12 chặn khi sổ trắng (err locked_route, message cho người chơi); q11 luôn mở', () => {
  const M = needContent(); const C = needCore();
  const s0 = C.newCareerState();
  for (const rid of ['a', 'b']) {
    const r = C.startQuest(s0, 'q12', rid);
    assert.equal(r.ok, false, `q12/${rid} chưa hoàn thành q11 phải bị chặn`);
    assert.equal(r.err, 'locked_route', `err phải locked_route — nhận ${JSON.stringify(r.err)}`);
    assert.ok(isStr(r.message) && r.message.length > 0, 'khóa chương phải kèm message dẫn dắt');
    assert.equal(r.state, s0, 'start bị chặn trả đúng state:input');
  }
  for (const rid of ['a', 'b']) {
    const r = C.startQuest(s0, 'q11', rid);
    assert.equal(r.ok, true, `q11/${rid} đầu chương phải luôn mở — ${JSON.stringify({ ok: r.ok, err: r.err })}`);
  }
});

test('khóa chương: q11 hoàn thành CÓ HỖ TRỢ cũng mở q12 (completion là điều kiện chương, không cần mastery) — bằng CHƠI THẬT, không giả completed', () => {
  const M = needContent(); const C = needCore();
  let s = C.startQuest(C.newCareerState(), 'q11', 'a').state;
  let guard = 0;
  while (C.currentStep(s) && guard++ < 20) s = C.assistQuest(s).state;
  assert.equal(s.active, null, 'q11/a assist hết steps phải complete');
  assert.equal(s.completed.q11.assisted, true, 'record q11 phải ghi assisted');
  const world = M.projectWorld(s.completed);
  assert.deepEqual(world.completedQuestIds, ['q11'], 'completedQuestIds phải tính completion có hỗ trợ');
  for (const rid of ['a', 'b']) {
    const r = C.startQuest(s, 'q12', rid);
    assert.equal(r.ok, true, `q12/${rid} mở sau khi q11 hoàn thành (kể hỗ trợ) — ${JSON.stringify({ ok: r.ok, err: r.err, message: r.message })}`);
    s = C.cancelQuest(s).state; // trả run để thử route kế bên không dính busy
  }
});

test('khóa chương: q13c lối chuyện chỉ cần q12; q13a/b vẫn khóa khi q11 chỉ hoàn thành CÓ HỖ TRỢ (không có an-labels/an-samples tự làm)', () => {
  const M = needContent(); const C = needCore();
  // q11/a hoàn thành có hỗ trợ (không mastery) + q12/a tự chơi
  let s = C.startQuest(C.newCareerState(), 'q11', 'a').state;
  let guard = 0;
  while (C.currentStep(s) && guard++ < 20) s = C.assistQuest(s).state;
  s = C.startQuest(s, 'q12', 'a').state;
  guard = 0;
  while (C.currentStep(s) && guard++ < 20) { const st = C.currentStep(s); for (const opt of st.solution) s = C.chooseAction(s, opt).state; }
  assert.ok(s.completed.q12, 'q12/a phải hoàn thành bằng solution thật');
  const rC = C.startQuest(s, 'q13', 'c');
  assert.equal(rC.ok, true, `q13/c lối chuyện mở sau khi q12 hoàn thành — ${JSON.stringify({ ok: rC.ok, err: rC.err, message: rC.message })}`);
  s = C.cancelQuest(rC.state).state;
  for (const [rid, key] of [['a', 'an-labels'], ['b', 'an-samples']]) {
    const r = C.startQuest(s, 'q13', rid);
    assert.equal(r.ok, false, `q13/${rid} phải còn khóa khi q11 chỉ hoàn thành có hỗ trợ (thiếu ${key} tự làm)`);
    assert.equal(r.err, 'locked_route', `err phải locked_route — nhận ${JSON.stringify(r.err)}`);
  }
});

test('khóa chương: TỰ làm q11/a trên sổ đó mở q13/a nhưng q13/b vẫn khóa (minh chứng theo từng route)', () => {
  const M = needContent(); const C = needCore();
  // q11/a hỗ trợ trước, rồi tự làm lại q11/a trên CÙNG sổ (replay gộp) + q12/a tự chơi
  let s = C.startQuest(C.newCareerState(), 'q11', 'a').state;
  let guard = 0;
  while (C.currentStep(s) && guard++ < 20) s = C.assistQuest(s).state;
  s = C.startQuest(s, 'q11', 'a').state;
  guard = 0;
  while (C.currentStep(s) && guard++ < 20) { const st = C.currentStep(s); for (const opt of st.solution) s = C.chooseAction(s, opt).state; }
  s = C.startQuest(s, 'q12', 'a').state;
  guard = 0;
  while (C.currentStep(s) && guard++ < 20) { const st = C.currentStep(s); for (const opt of st.solution) s = C.chooseAction(s, opt).state; }
  const keys = M.projectWorld(s.completed).outcomes.map((o) => o.key);
  assert.ok(keys.includes('an-labels'), `tự làm lại q11/a phải sinh outcome an-labels — ${JSON.stringify(keys)}`);
  const ra = C.startQuest(s, 'q13', 'a');
  assert.equal(ra.ok, true, `q13/a mở sau khi tự làm q11/a + q12 — ${JSON.stringify({ ok: ra.ok, err: ra.err, message: ra.message })}`);
  const closed = C.cancelQuest(ra.state).state;
  const rb = C.startQuest(closed, 'q13', 'b');
  assert.equal(rb.ok, false, 'q13/b vẫn khóa khi chỉ có an-labels (chưa có an-samples)');
  assert.equal(rb.err, 'locked_route', 'err phải locked_route');
});

// ============================================================================
//  2c) Kind layout — pick = select không commit; chốt sớm = wrong; checkpoint vẫn validate
// ============================================================================

test('layout: pick hợp lệ là event select, KHÔNG commit bước, không cộng beats; đủ picks chưa chốt vẫn chờ confirm', () => {
  const M = needContent(); const C = needCore();
  const CONFIRM = needLayout().LAYOUT_CONFIRM;
  const found = findLayoutStep(M.QUESTS);
  assert.ok(found, 'content phải có ít nhất một bước layout (Q09/Q10)');
  const { quest, route, step } = found;
  const s = walkToStep(C, quest, route, step.id);
  assert.equal(C.currentStep(s).id, step.id, `phải đang ở bước layout ${step.id}`);
  const beats0 = s.active.beats;
  const pick = step.solution.find((id) => id !== CONFIRM);
  const r = C.chooseAction(s, pick);
  assert.ok(r && r.ok === true, `pick layout phải ok:true — ${JSON.stringify(r && { ok: r.ok, err: r.err })}`);
  assert.ok(r.event && r.event.type === 'select', `pick layout phải bắn event select — ${JSON.stringify(r.event || null)}`);
  assert.equal(C.currentStep(r.state).id, step.id, 'pick layout không được commit bước');
  assert.equal(r.state.active.beats, beats0, 'pick chưa chốt không được cộng beats');
  assert.ok(r.state.active.selection.includes(pick), 'pick phải vào selection để xem trước');
  let s2 = r.state;
  for (const id of step.solution) if (id !== CONFIRM && id !== pick) s2 = C.chooseAction(s2, id).state;
  assert.equal(C.currentStep(s2).id, step.id, 'đủ picks mà chưa chốt vẫn phải chờ confirm (không tự commit)');
  assert.equal(s2.active.selection.length, step.layout.slots.length,
    `selection phải đủ ${step.layout.slots.length} pick, đang ${s2.active.selection.length}`);
});

test('layout: chốt khi chưa chọn đủ → event wrong, mistakes tăng, KHÔNG commit, không cộng beats, giữ selection để sửa', () => {
  const M = needContent(); const C = needCore();
  const CONFIRM = needLayout().LAYOUT_CONFIRM;
  const found = findLayoutStep(M.QUESTS);
  assert.ok(found, 'cần bước layout');
  const { quest, route, step } = found;
  const s = walkToStep(C, quest, route, step.id);
  const beats0 = s.active.beats;
  const r = C.chooseAction(s, CONFIRM);
  assert.ok(r && r.ok === true, `chốt sớm phải là wrong mềm (không ném, không từ chối cứng) — ${JSON.stringify(r && { ok: r.ok, err: r.err })}`);
  assert.ok(r.event && r.event.type === 'wrong', `chốt sớm phải là wrong — ${JSON.stringify(r.event || null)}`);
  assert.ok(isStr(r.message), 'chốt sớm phải kèm nhắn thiếu điều kiện gì');
  assert.equal(C.currentStep(r.state).id, step.id, 'chốt thất bại không được commit');
  assert.ok(r.state.active.mistakes >= 1, 'chốt sai phải đếm mistakes');
  assert.equal(r.state.active.beats, beats0, 'chốt thất bại không được cộng beats');
});

test('checkpoint layout giữa run (pick 2/3) validate ok:true; đi tiếp đủ solution vẫn complete', () => {
  const M = needContent(); const C = needCore();
  const CONFIRM = needLayout().LAYOUT_CONFIRM;
  const found = findLayoutStep(M.QUESTS);
  assert.ok(found, 'cần bước layout');
  const { quest, route, step } = found;
  let s = walkToStep(C, quest, route, step.id);
  const picks = step.solution.filter((id) => id !== CONFIRM).slice(0, 2);
  for (const p of picks) s = C.chooseAction(s, p).state;
  const raw = clone(s);
  const v = C.validateCareerState(raw);
  assert.equal(v.ok, true, `checkpoint layout (selection ${JSON.stringify(s.active.selection)}) phải validate ok — ${JSON.stringify({ ok: v.ok, err: v.err })}`);
  const fin = walkFromActive(C, s, quest, route, `${quest.id}/${route.id} layout-tiếp`);
  assert.equal(fin.active, null, 'route có layout vẫn phải complete được (không softlock)');
});

// ============================================================================
//  2c-2) Kind evidence — pick = select toggle (thứ tự bất kỳ), chốt thiếu/chưa đạt = wrong
// ============================================================================

test('evidence: pick vật chứng là event select toggle, không commit/không cộng beats, thứ tự bất kỳ, chọn lại = bỏ', () => {
  const M = needContent(); const C = needCore();
  const found = findEvidenceStep(M.QUESTS);
  assert.ok(found, 'content phải có bước kind evidence');
  const { quest, route, step } = found;
  const CONFIRM = needInteractions().EVIDENCE_CONFIRM;
  const s = walkToStep(C, quest, route, step.id);
  assert.equal(C.currentStep(s).id, step.id, `phải đang ở bước evidence ${step.id}`);
  const beats0 = s.active.beats;
  const picks = step.observations.required;
  let cur = s;
  const chosen = [];
  for (const id of [...picks].reverse()) { // thứ tự ngược vẫn phải được
    const r = C.chooseAction(cur, id);
    assert.equal(r.ok, true, `pick vật chứng ${id} phải ok — ${JSON.stringify({ ok: r.ok, err: r.err })}`);
    assert.equal(r.event.type, 'select', `pick vật chứng phải là event select — ${JSON.stringify(r.event)}`);
    assert.equal(C.currentStep(r.state).id, step.id, 'pick chưa chốt không được commit bước');
    assert.equal(r.state.active.beats, beats0, 'pick chưa chốt không được cộng beats');
    chosen.push(id);
    assert.deepEqual([...r.state.active.selection].sort(), [...chosen].sort(),
      `selection phải phản ánh đúng các dấu đã chọn — ${JSON.stringify(r.state.active.selection)}`);
    cur = r.state;
  }
  const r = C.chooseAction(cur, picks[0]); // chọn lại = bỏ (toggle)
  assert.deepEqual(r.state.active.selection, [...picks].slice(1).reverse(),
    'chọn lại vật chứng đã chọn phải bỏ dấu chọn đó');
});

test('evidence: chốt thiếu bắt buộc hoặc đang mang vật loại → wrong, giữ selection, mistakes tăng, không cộng beats; chốt đạt advance đúng cost một lần', () => {
  const M = needContent(); const C = needCore();
  const found = findEvidenceStep(M.QUESTS);
  const { quest, route, step } = found;
  const CONFIRM = needInteractions().EVIDENCE_CONFIRM;
  const rejectId = step.observations.reject[0];
  assert.ok(rejectId, 'bước evidence đầu tiên phải có vật loại để phủ nghịch lý');
  // 1) chốt khi chưa đủ bắt buộc
  let s = walkToStep(C, quest, route, step.id);
  const beats0 = s.active.beats;
  let r = C.chooseAction(s, step.observations.required[0]);
  r = C.chooseAction(r.state, CONFIRM);
  assert.equal(r.ok, true, 'chốt sai là kết quả chơi (wrong mềm), không phải invalid');
  assert.equal(r.event.type, 'wrong', `chốt thiếu phải wrong — ${JSON.stringify(r.event || null)}`);
  assert.ok(isStr(r.message), 'wrong phải kèm message dẫn dắt');
  assert.equal(C.currentStep(r.state).id, step.id, 'chốt không đạt phải ở nguyên bước');
  assert.equal(r.state.active.beats, beats0, 'chốt không đạt không cộng beats');
  assert.ok(r.state.active.mistakes >= 1, 'chốt sai phải đếm mistakes');
  assert.ok(r.state.active.selection.includes(step.observations.required[0]), 'selection phải được giữ để sửa');
  // 2) đủ bắt buộc nhưng đang mang vật loại → vẫn wrong
  let cur = r.state;
  for (const id of step.observations.required) {
    if (!cur.active.selection.includes(id)) cur = C.chooseAction(cur, id).state;
  }
  cur = C.chooseAction(cur, rejectId).state;
  r = C.chooseAction(cur, CONFIRM);
  assert.equal(r.event.type, 'wrong', `đang mang vật loại "${rejectId}" mà chốt phải wrong`);
  assert.equal(r.state.active.beats, beats0, 'wrong không cộng beats');
  // 3) bỏ vật loại rồi chốt đạt → advance, beats += cost ĐÚNG một lần
  cur = C.chooseAction(r.state, rejectId).state; // toggle bỏ vật loại
  assert.ok(!cur.active.selection.includes(rejectId), 'chọn lại vật loại phải bỏ khỏi selection');
  r = C.chooseAction(cur, CONFIRM);
  assert.equal(r.ok, true, `chốt đạt phải ok — ${JSON.stringify({ ok: r.ok, err: r.err })}`);
  assert.ok(r.event.type === 'step' || r.event.type === 'complete', `chốt đạt phải advance (step/complete) — ${JSON.stringify(r.event)}`);
  assert.equal(r.state.active.beats, beats0 + step.cost, 'chốt đạt cộng đúng cost một lần');
  const fin = walkFromActive(C, r.state, quest, route, `${quest.id}/${route.id} evidence-tiếp`);
  assert.equal(fin.active, null, 'route có evidence vẫn phải complete được (không softlock)');
});

test('evidence: checkpoint selection giữa bước evidence validate ok; cài confirm/id lạ/trùng id → corrupt (state reducer không bao giờ sinh ra)', () => {
  const M = needContent(); const C = needCore();
  const found = findEvidenceStep(M.QUESTS);
  const { quest, route, step } = found;
  const CONFIRM = needInteractions().EVIDENCE_CONFIRM;
  const s = walkToStep(C, quest, route, step.id);
  const sel = C.chooseAction(s, step.observations.required[0]).state;
  assert.equal(C.validateCareerState(clone(sel)).ok, true, 'checkpoint giữ 1 dấu chọn phải validate ok');
  const cases = {
    'selection chứa confirm': [CONFIRM],
    'selection id lạ': ['___vat-chung-khong-ton-tai___'],
    'selection trùng id': [step.observations.required[0], step.observations.required[0]],
    'selection quá dài': [...step.options.filter((o) => o.id !== CONFIRM).map((o) => o.id), step.observations.required[0]],
  };
  for (const [name, forged] of Object.entries(cases)) {
    const raw = clone(sel);
    raw.active.selection = forged;
    const v = C.validateCareerState(raw);
    assert.equal(v.ok, false, `validate evidence "${name}" phải corrupt — nhận ${JSON.stringify({ ok: v.ok, err: v.err })}`);
    assert.equal(v.err, 'corrupt', `validate evidence "${name}" err phải corrupt`);
  }
});

// ============================================================================
//  3) CORE cơ bản — canonical state, validate ok/state, currentStep, run shape
// ============================================================================

test('core: newCareerState() đúng canonical hợp đồng {v:1,revision:0,completed:{},…}', () => {
  const C = needCore();
  const s = C.newCareerState();
  assert.deepEqual(s, CANON, `nhận ${JSON.stringify(s)}`);
});

test('core: validateCareerState(canonical) → {ok:true,state} roundtrip khớp nguyên bản', () => {
  const C = needCore();
  const raw = clone(CANON);
  const v = C.validateCareerState(raw);
  assert.ok(v, 'phải trả result');
  assert.equal(v.ok, true, `state hợp lệ phải ok:true — nhận ${JSON.stringify({ ok: v.ok, err: v.err })}`);
  assert.deepEqual(v.state, CANON, 'state trả về phải khớp nguyên canonical (strict allowlist không làm rơi/thêm field)');
  const v2 = C.validateCareerState(JSON.parse(JSON.stringify(C.newCareerState())));
  assert.equal(v2.ok, true, 'roundtrip qua JSON của newCareerState cũng phải ok');
});

test('core: checkpoint giữa run (đã chốt bước đầu, selection pending) vẫn validate ok:true', () => {
  const M = needContent(); const C = needCore();
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  let s = C.startQuest(C.newCareerState(), quest.id, route.id).state;
  for (const opt of C.currentStep(s).solution) s = C.chooseAction(s, opt).state;
  const raw = clone(s);
  const v = C.validateCareerState(raw);
  assert.equal(v.ok, true, `checkpoint giữa run phải validate được (đóng UI không mất điểm tự động) — ${JSON.stringify({ ok: v.ok, err: v.err })}`);
});

test('core: run shape đúng hợp đồng + event start + currentStep = bước đầu', () => {
  const M = needContent(); const C = needCore();
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  const r = C.startQuest(C.newCareerState(), quest.id, route.id);
  assert.equal(r.ok, true, 'startQuest hợp lệ phải ok');
  assert.ok(r.event && r.event.type === 'start', `event phải type start — ${JSON.stringify(r.event || null)}`);
  const run = r.state.active;
  assert.ok(run, 'active phải là run sau startQuest');
  assert.ok(typeof run.id === 'string' && run.id.length > 0, 'run.id phải non-empty string');
  assert.equal(run.questId, quest.id);
  assert.equal(run.routeId, route.id);
  assert.equal(run.contentVersion, 1, 'run.contentVersion phải = 1');
  assert.equal(run.stepIndex, 0);
  assert.equal(run.beats, 0);
  assert.equal(run.mistakes, 0);
  assert.deepEqual(run.selection, [], 'run.selection khởi tạo rỗng');
  assert.deepEqual(run.history, [], 'run.history khởi tạo rỗng');
  assert.equal(run.assisted, false);
  const step = C.currentStep(r.state);
  assert.ok(step, 'currentStep phải trả bước đầu');
  assert.equal(step.id, route.steps[0].id, 'currentStep phải là steps[0] của route');
  assert.equal(C.currentStep(C.newCareerState()), null, 'state mới chưa active → currentStep null');
});

test('core: run id deterministic theo revision — không Date.now/random', () => {
  const M = needContent(); const C = needCore();
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  const a = C.startQuest(C.newCareerState(), quest.id, route.id);
  const b = C.startQuest(C.newCareerState(), quest.id, route.id);
  assert.equal(a.state.active.id, b.state.active.id,
    `hai lần start cùng điều kiện phải cùng run id (${a.state.active.id} vs ${b.state.active.id}) — reducer không được dùng đồng hồ thật`);
});

// ============================================================================
//  4) Chọn sai / thiếu điều kiện — không tiến độ, input bất biến
// ============================================================================

test('startQuest quest/route lạ → ok:false, state:input (cùng tham chiếu), err+message', () => {
  const C = needCore();
  const s0 = C.newCareerState();
  for (const [qid, rid] of [['q99', 'a'], ['q01', 'z'], ['q10', 'd'], ['', 'a'], ['q01', '']]) {
    const r = C.startQuest(s0, qid, rid);
    assert.ok(r, `startQuest(${JSON.stringify(qid)},${JSON.stringify(rid)}) không được ném`);
    assert.equal(r.ok, false, `startQuest lạ (${qid}/${rid}) phải ok:false`);
    assert.equal(r.state, s0, `invalid phải trả ĐÚNG state:input (cùng tham chiếu) cho ${qid}/${rid}`);
    assert.ok(isStr(r.err), `phải có err cho ${qid}/${rid}`);
    assert.ok(isStr(r.message), `phải có message cho người chơi cho ${qid}/${rid}`);
  }
});

test('precondition: đang active mà start quest khác → ok:false err busy, run đầu giữ nguyên', () => {
  const M = needContent(); const C = needCore();
  const first = C.startQuest(C.newCareerState(), M.QUESTS[0].id, M.QUESTS[0].routes[0].id);
  const r = C.startQuest(first.state, M.QUESTS[1].id, M.QUESTS[1].routes[0].id);
  assert.equal(r.ok, false, 'đang có run active mà start quest khác phải bị chặn (không mất checkpoint lặng lẽ)');
  assert.equal(r.err, 'busy', `nhận đơn khi đang active phải trả busy — nhận ${JSON.stringify(r.err)}`);
  assert.ok(r.state.active && r.state.active.questId === M.QUESTS[0].id, 'run đầu phải giữ nguyên sau khi bị chặn');
});

test('chooseAction khi không có run active → ok:false state:input, không ném', () => {
  const C = needCore();
  const s0 = C.newCareerState();
  const r = C.chooseAction(s0, 'bat-ky');
  assert.ok(r, 'không được ném với ordinary invalid');
  assert.equal(r.ok, false, 'không active → ok:false');
  assert.equal(r.state, s0, 'invalid trả state:input');
  assert.ok(isStr(r.err) && isStr(r.message), 'err + message phải có');
});

test('option lạ (không nằm trong step options) → ok:false, không tiến độ, không vào history', () => {
  const M = needContent(); const C = needCore();
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  let s = C.startQuest(C.newCareerState(), quest.id, route.id).state;
  const step = C.currentStep(s);
  const snapHistory = clone(s.active.history);
  const snapSel = clone(s.active.selection);
  const r = C.chooseAction(s, '___option-khong-ton-tai___');
  assert.ok(r, 'không được ném');
  assert.equal(r.ok, false, 'option ngoài tập options của step là invalid input → ok:false');
  assert.equal(r.state, s, 'invalid trả state:input');
  assert.equal(C.currentStep(s).id, step.id, 'không được chuyển bước');
  assert.deepEqual(s.active.history, snapHistory, 'invalid không được ghi vào history');
  assert.deepEqual(s.active.selection, snapSel, 'invalid không được ghi vào selection');
});

test('immutable input: start/choose/assist/cancel KHÔNG mutate state truyền vào, trả state mới', () => {
  const M = needContent(); const C = needCore();
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  const s0 = C.newCareerState();
  const snap0 = clone(s0);
  const r1 = C.startQuest(s0, quest.id, route.id);
  assert.deepEqual(s0, snap0, 'startQuest mutate input — cấm');
  assert.notEqual(r1.state, s0, 'startQuest phải trả state MỚI');
  const s1 = r1.state;
  const snap1 = clone(s1);
  const r2 = C.chooseAction(s1, C.currentStep(s1).solution[0]);
  assert.deepEqual(s1, snap1, 'chooseAction mutate input — cấm');
  assert.notEqual(r2.state, s1, 'chooseAction phải trả state MỚI');
  const s2 = r2.state;
  const snap2 = clone(s2);
  const r3 = C.assistQuest(s2);
  assert.deepEqual(s2, snap2, 'assistQuest mutate input — cấm');
  assert.notEqual(r3.state, s2, 'assistQuest phải trả state MỚI');
  const s3 = r3.state;
  const snap3 = clone(s3);
  const r4 = C.cancelQuest(s3);
  assert.deepEqual(s3, snap3, 'cancelQuest mutate input — cấm');
  assert.notEqual(r4.state, s3, 'cancelQuest phải trả state MỚI');
});

// ============================================================================
//  5) Wrong pick — hint có nghĩa, không softlock, beats không đổi, bounded history
// ============================================================================

test('wrong pick (option hợp lệ nhưng sai): event wrong, hint có nghĩa, KHÔNG commit, beats nguyên, mistakes tăng', () => {
  const M = needContent(); const C = needCore();
  const pick = findWrongPick(M.QUESTS);
  assert.ok(pick, 'content phải có ít nhất một bước có đáp án sai để chọn (nghịch lý cần phủ)');
  let s = C.startQuest(C.newCareerState(), pick.quest.id, pick.route.id).state;
  // đến đúng bước có đáp án sai
  for (let i = 0; i < pick.route.steps.length + 3; i++) {
    const cur = C.currentStep(s);
    if (cur && cur.id === pick.stepId) break;
    if (!cur) break;
    for (const opt of cur.solution) s = C.chooseAction(s, opt).state;
  }
  const step = C.currentStep(s);
  assert.ok(step && step.id === pick.stepId, `phải đang ở bước ${pick.stepId}, đang ${step && step.id}`);
  const beatsBefore = s.active.beats;
  const r = C.chooseAction(s, pick.wrongId);
  assert.ok(r, 'không được ném');
  assert.ok(r.event && r.event.type === 'wrong', `wrong pick phải bắn event wrong — nhận ${JSON.stringify(r.event || null)}`);
  assert.ok(isStr(r.message), 'wrong phải kèm hint CÓ NGHĨA cho người chơi');
  const sw = r.state;
  assert.equal(C.currentStep(sw).id, step.id, 'wrong KHÔNG được commit bước (không tiến độ)');
  assert.equal(sw.active.beats, beatsBefore, 'chi phí chỉ tính bước đã chốt — wrong không được cộng beats');
  assert.ok(sw.active.mistakes >= 1, 'mistakes phải đếm lần sai');
});

// --- 5b) Bước đối xứng (unordered): bấm lại thẻ ĐÃ chọn KHÔNG phải lỗi ----------
// Khác với wrong pick ở trên: thẻ đã chọn thuộc solution, người chơi chỉ bấm trúng
// lần nữa. Core phải giải thích "thẻ này đã quan sát rồi" và GIỮ nguyên mọi tiến độ.

test('unordered re-click (q03a-test đại diện): bấm lại thẻ ĐÃ chọn → giải thích "đã quan sát", giữ selection/stepIndex/beats/mistakes/mastery, KHÔNG phải wrong', () => {
  const M = needContent(); const C = needCore(); const I = needInteractions();
  const quest = M.questById('q03');
  assert.ok(quest, 'phải có q03');
  const route = quest.routes.find((r) => r.steps.some((s) => s.id === 'q03a-test'));
  assert.ok(route, 'q03 phải có route chứa bước q03a-test');
  assert.ok(I.isUnorderedStep(route.steps.find((s) => s.id === 'q03a-test')),
    'q03a-test phải nằm trong tập bước đối xứng (isUnorderedStep)');
  const { step, label, before, re } = reClickSelectedCard(C, M, quest, route, 'q03a-test');
  assert.ok(re, 'bấm lại thẻ không được ném');
  assert.equal(re.ok, true,
    `bấm lại thẻ ĐÃ chọn là tương tác hợp lệ (không invalid) — nhận ${JSON.stringify(re && { ok: re && re.ok, err: re && re.err })}`);
  const sw = re.state;
  assert.deepEqual(sw.active.selection, before.selection,
    `selection phải giữ nguyên sau re-click — nhận ${JSON.stringify(sw.active.selection)}`);
  assert.equal(sw.active.stepIndex, before.stepIndex, 're-click không được chuyển bước');
  assert.equal(sw.active.beats, before.beats, 're-click không được cộng beats');
  assert.equal(sw.active.mistakes, before.mistakes,
    `re-click thẻ ĐÃ chọn KHÔNG được đếm mistakes — trước ${before.mistakes}, sau ${sw.active.mistakes}`);
  assert.deepEqual(sw.completed, before.completed, 'completed/mastery phải giữ nguyên');
  assert.deepEqual(sw.methods, before.methods, 'methods phải giữ nguyên');
  assert.deepEqual(sw.artifacts, before.artifacts, 'artifacts phải giữ nguyên');
  assert.ok(isStr(re.message), 're-click phải kèm message dẫn dắt');
  assert.ok(!re.message.includes('Chưa khớp căn cứ'),
    `re-click thẻ đã chọn phải được giải thích là "đã quan sát", không khung "Chưa khớp căn cứ" — message: ${re.message}`);
  assert.ok(re.message.includes(label),
    `message phải gọi đúng tên thẻ đã quan sát ("${label}") để người chơi biết thẻ ấy đã ghi — message: ${re.message}`);
  assert.ok(!re.event || re.event.type !== 'wrong',
    `re-click thẻ đã chọn không được bắn event wrong — nhận ${JSON.stringify(re.event || null)}`);
  if (re.event) assert.ok(EVENT_TYPES.includes(re.event.type), `event type lạ "${re.event.type}" — hợp đồng chỉ cho ${EVENT_TYPES.join('|')}`);
  // flow không hở: selection còn nguyên → nạp phần solution còn lại vẫn chốt, cost chỉ ghi đúng 1 lần
  let s = sw;
  for (const opt of step.solution.slice(1)) {
    const nx = C.chooseAction(s, opt);
    assert.ok(nx && nx.ok === true,
      `nạp phần solution còn lại sau re-click phải ok:true — ${JSON.stringify(nx && { ok: nx && nx.ok, err: nx && nx.err })}`);
    s = nx.state;
  }
  const after = C.currentStep(s);
  assert.ok(!after || after.id !== 'q03a-test', 'sau re-click vẫn phải chốt được bước (không softlock)');
  assert.equal(s.active.beats, before.beats + step.cost,
    `bước chỉ được ghi cost ĐÚNG một lần dù có re-click ở giữa — đang ${s.active.beats}, kỳ vọng ${before.beats + step.cost}`);
});

test('unordered re-click quét MỌI bước đối xứng trong content (q01a-pack, q03a-test, q06a-compare): không wrong, không mất trạng thái', () => {
  const M = needContent(); const C = needCore(); const I = needInteractions();
  const targets = [];
  for (const q of M.QUESTS) for (const r of q.routes) for (const st of r.steps) {
    if (I.isUnorderedStep(st)) targets.push({ quest: q, route: r, stepId: st.id });
  }
  assert.ok(targets.length >= 3, `content phải có >= 3 bước đối xứng (đang ${targets.length})`);
  for (const { quest, route, stepId } of targets) {
    const { before, re } = reClickSelectedCard(C, M, quest, route, stepId);
    assert.ok(re && re.ok === true,
      `${quest.id}/${route.id}/${stepId}: bấm lại thẻ đã chọn phải ok:true — ${JSON.stringify(re && { ok: re && re.ok, err: re && re.err })}`);
    const sw = re.state;
    assert.equal(sw.active.mistakes, before.mistakes, `${stepId}: re-click thẻ đã chọn không được đếm mistakes`);
    assert.deepEqual(sw.active.selection, before.selection, `${stepId}: selection phải giữ nguyên`);
    assert.equal(sw.active.stepIndex, before.stepIndex, `${stepId}: re-click không được chuyển bước`);
    assert.equal(sw.active.beats, before.beats, `${stepId}: re-click không được cộng beats`);
    assert.deepEqual(sw.completed, before.completed, `${stepId}: completed/mastery phải giữ nguyên`);
    assert.ok(!re.message.includes('Chưa khớp căn cứ'), `${stepId}: message không được khung wrong — ${re.message}`);
    assert.ok(!re.event || re.event.type !== 'wrong', `${stepId}: không được bắn event wrong — ${JSON.stringify(re.event || null)}`);
  }
});

test('sửa được sau khi sai: tiếp tục solution vẫn complete (không softlock), beats vẫn = cost chốt', () => {
  const M = needContent(); const C = needCore();
  const pick = findWrongPick(M.QUESTS);
  assert.ok(pick, 'cần bước có đáp án sai để test sửa-sau-sai');
  let s = C.startQuest(C.newCareerState(), pick.quest.id, pick.route.id).state;
  for (let i = 0; i < pick.route.steps.length + 3; i++) {
    const cur = C.currentStep(s);
    if (!cur || cur.id === pick.stepId) break;
    for (const opt of cur.solution) s = C.chooseAction(s, opt).state;
  }
  s = C.chooseAction(s, pick.wrongId).state;              // sai 1 lần
  const step = C.currentStep(s);
  for (const opt of step.solution) s = C.chooseAction(s, opt).state;  // nạp đúng ngay sau đó
  const sumCosts = pick.route.steps.reduce((a, x) => a + x.cost, 0);
  const fin = walkFromActive(C, s, pick.quest, pick.route, `${pick.quest.id}/${pick.route.id} sau-sai`);
  assert.equal(fin.active, null, 'phải complete được sau khi sửa sai');
  assert.equal(fin.last.beats, sumCosts, 'beats sau sửa sai vẫn chỉ = tổng cost bước chốt');
  assert.ok(fin.completed[pick.quest.id], 'completed phải ghi nhận');
});

test('history bounded per run: 300 lần sai liên tiếp không phình history vô hạn', () => {
  const M = needContent(); const C = needCore();
  const pick = findWrongPick(M.QUESTS);
  assert.ok(pick, 'cần bước có đáp án sai');
  let s = C.startQuest(C.newCareerState(), pick.quest.id, pick.route.id).state;
  for (let i = 0; i < pick.route.steps.length + 3; i++) {
    const cur = C.currentStep(s);
    if (!cur || cur.id === pick.stepId) break;
    for (const opt of cur.solution) s = C.chooseAction(s, opt).state;
  }
  for (let i = 0; i < 300; i++) {
    const r = C.chooseAction(s, pick.wrongId);
    assert.ok(r && r.state, `wrong lần ${i} không được ném/mất result`);
    s = r.state;
  }
  assert.ok(s.active, 'run phải còn sống sau 300 lần sai (không softlock)');
  assert.ok(s.active.history.length <= 200,
    `history phải bounded per run — sau 300 lần sai đang ${s.active.history.length} mục`);
  const fin = walkFromActive(C, s, pick.quest, pick.route, `${pick.quest.id}/${pick.route.id} sau-bão-sai`);
  assert.equal(fin.active, null, 'sau bão sai vẫn phải hoàn thành được (không softlock)');
});

// ============================================================================
//  6) Replay / cancel — không nhân đôi method/artifact, giữ thành tích
// ============================================================================

test('replay: chơi lại quest đã xong — không nhân đôi method/artifact, completed vẫn 1 record/qid', () => {
  const M = needContent(); const C = needCore();
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  let s = walkSolution(C, C.newCareerState(), quest, route, `${quest.id}/${route.id} lần-1`);
  const methods1 = clone(s.methods);
  const artifacts1 = clone(s.artifacts);
  s = walkSolution(C, s, quest, route, `${quest.id}/${route.id} replay`);
  assert.ok(multisetEqual(s.methods, methods1),
    `replay nhân đôi method: trước ${JSON.stringify(methods1)} sau ${JSON.stringify(s.methods)}`);
  assert.ok(multisetEqual(s.artifacts, artifacts1),
    `replay nhân đôi artifact: trước ${JSON.stringify(artifacts1)} sau ${JSON.stringify(s.artifacts)}`);
  assert.ok(s.completed && s.completed[quest.id], 'completed vẫn giữ đúng 1 record/qid');
});

test('replay q09 route khác: mastery gộp trong MỘT record (a+b), artifact/method không nhân đôi', () => {
  const M = needContent(); const C = needCore();
  const q09 = M.questById('q09');
  let s = walkSolution(C, C.newCareerState(), q09, q09.routes[0], 'q09/a lần-1');
  const methods1 = clone(s.methods);
  const artifacts1 = clone(s.artifacts);
  s = walkSolution(C, s, q09, q09.routes[1], 'q09/b replay-gộp');
  assert.ok(s.completed[q09.id].mastery.a && s.completed[q09.id].mastery.b,
    `replay route khác phải gộp mastery a+b vào một record — ${JSON.stringify(Object.keys(s.completed[q09.id].mastery))}`);
  assert.equal(s.methods.length, methods1.length + 1, 'route mới cấp đúng 1 method mới, không nhân đôi');
  assert.ok(multisetEqual(s.artifacts, [...artifacts1, 'q09-b']), 'artifact q09-b ghi 1 lần, q09-a giữ nguyên');
});

test('cancelQuest: active null, GIỮ completed/methods/artifacts, start lại quest đó được', () => {
  const M = needContent(); const C = needCore();
  const q1 = M.QUESTS[0]; const q2 = M.QUESTS[1];
  let s = walkSolution(C, C.newCareerState(), q1, q1.routes[0], `${q1.id}/${q1.routes[0].id}`);
  const before = clone(s);
  let r = C.startQuest(s, q2.id, q2.routes[0].id);
  s = r.state;
  r = C.cancelQuest(s);
  assert.ok(r, 'cancelQuest không được ném');
  assert.equal(r.ok, true, 'cancel hợp lệ phải ok:true');
  assert.ok(r.event && r.event.type === 'cancel', `event phải cancel — ${JSON.stringify(r.event || null)}`);
  assert.equal(r.state.active, null, 'cancel phải clear active');
  assert.deepEqual(r.state.completed, before.completed, 'cancel phải GIỮ completed cũ');
  assert.deepEqual(r.state.methods, before.methods, 'cancel phải GIỮ methods');
  assert.deepEqual(r.state.artifacts, before.artifacts, 'cancel phải GIỮ artifacts');
  const again = C.startQuest(r.state, q2.id, q2.routes[0].id);
  assert.equal(again.ok, true, 'sau cancel phải start lại được quest đó');
});

// ============================================================================
//  7) Assist — hỗ trợ khâu hiện tại, marker assisted, không fake mastered
// ============================================================================

test('assistQuest: event assist, marker assisted trên run, advance bước hiện tại', () => {
  const M = needContent(); const C = needCore();
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  let s = C.startQuest(C.newCareerState(), quest.id, route.id).state;
  const stepId = C.currentStep(s).id;
  const r = C.assistQuest(s);
  assert.ok(r, 'assistQuest không được ném');
  assert.equal(r.ok, true, 'assist hợp lệ phải ok:true');
  assert.ok(r.event && r.event.type === 'assist', `event phải assist — ${JSON.stringify(r.event || null)}`);
  assert.equal(r.state.active.assisted, true, 'run phải mang marker assisted sau assist');
  const after = C.currentStep(r.state);
  assert.ok(!after || after.id !== stepId, 'assist phải advance bước hiện tại');
});

test('assist full route → complete, last.assisted true, KHÔNG fake mastered (method/artifact không cấp)', () => {
  const M = needContent(); const C = needCore();
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  let s = C.startQuest(C.newCareerState(), quest.id, route.id).state;
  let guard = 0;
  while (C.currentStep(s) && guard++ < route.steps.length + 3) {
    const r = C.assistQuest(s);
    assert.ok(r && r.ok, `assist bước ${guard} phải ok`);
    s = r.state;
  }
  assert.equal(s.active, null, 'assist hết steps phải complete');
  assert.ok(s.completed && s.completed[quest.id], 'assisted complete vẫn ghi completed');
  assert.ok(s.last && s.last.assisted === true, 'last.assisted phải true');
  assert.equal(s.completed[quest.id].assisted, true, 'record phải đánh dấu assisted');
  assert.ok(!s.methods.includes(route.method),
    `assisted không được fake mastered — route.method "${route.method}" không được cấp khi cả route được dắt`);
  assert.ok(!s.artifacts.includes(`${quest.id}-${route.id}`),
    `assisted không được cấp artifact "${quest.id}-${route.id}" — artifact chỉ ghi khi tự làm đủ mọi bước route`);
  const selfDone = s.completed[quest.id].mastery && s.completed[quest.id].mastery[route.id] || [];
  assert.equal(selfDone.length, 0, `khâu được trợ giúp không được tính minh chứng — ${JSON.stringify(s.completed[quest.id].mastery)}`);
  // history ghi rõ hỗ trợ: effect có tiền tố assist:
  for (const entry of s.completed[quest.id].history) {
    const step = route.steps.find((x) => x.id === entry.stepId);
    assert.ok(step && entry.effect === 'assist:' + step.effect,
      `bước trợ giúp phải ghi effect "assist:<effect>" — ${JSON.stringify(entry)}`);
  }
});

test('chơi lại có trợ giúp KHÔNG mất minh chứng cũ (mastery/method/artifact giữ nguyên)', () => {
  const M = needContent(); const C = needCore();
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  let s = walkSolution(C, C.newCareerState(), quest, route, `${quest.id}/${route.id} tự-làm`);
  const methodsBefore = clone(s.methods);
  const artifactsBefore = clone(s.artifacts);
  const masteryBefore = clone(s.completed[quest.id].mastery);
  // lượt 2: được trợ giúp hết
  s = C.startQuest(s, quest.id, route.id).state;
  let guard = 0;
  while (C.currentStep(s) && guard++ < route.steps.length + 3) s = C.assistQuest(s).state;
  assert.equal(s.active, null, 'lượt trợ giúp phải hoàn thành');
  assert.deepEqual(s.methods, methodsBefore, 'minh chứng cũ (methods) phải giữ nguyên sau lượt có trợ giúp');
  assert.deepEqual(s.artifacts, artifactsBefore, 'minh chứng cũ (artifacts) phải giữ nguyên');
  assert.deepEqual(s.completed[quest.id].mastery, masteryBefore, 'mastery cũ không được mất/xóa khi chơi lại có trợ giúp');
  assert.equal(s.completed[quest.id].assisted, true, 'lượt mới nhất được ghi là assisted');
  assert.equal(s.last.assisted, true, 'last phản ánh lượt vừa đóng có trợ giúp');
});

// ============================================================================
//  8) Version & bounds — future/content version bị chặn, strict allowlist, hygiene
// ============================================================================

test('validate: v tương lai (v:2) → ok:false err future_version', () => {
  const C = needCore();
  const raw = clone(CANON); raw.v = 2;
  const v = C.validateCareerState(raw);
  assert.equal(v.ok, false, 'state v mới hơn app phải bị chặn');
  assert.equal(v.err, 'future_version', `err phải future_version — nhận ${JSON.stringify(v.err)}`);
});

test('validate: run contentVersion=2 (content mới hơn) → ok:false err content_version', () => {
  const M = needContent(); const C = needCore();
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  let s = C.startQuest(C.newCareerState(), quest.id, route.id).state;
  const raw = clone(s);
  raw.active.contentVersion = 2;
  const v = C.validateCareerState(raw);
  assert.equal(v.ok, false, 'checkpoint dựng bằng content mới hơn phải bị chặn');
  assert.equal(v.err, 'content_version', `err phải content_version — nhận ${JSON.stringify(v.err)}`);
});

test('validate: corrupt (null/junk/số/thiếu v) → ok:false err corrupt, không ném', () => {
  const C = needCore();
  for (const bad of [null, undefined, 'junk', 42, true, [], {}, { v: 1 }]) {
    let r;
    try { r = C.validateCareerState(bad); } catch (e) {
      assert.fail(`validateCareerState(${JSON.stringify(bad)}) ném exception — ordinary invalid không được ném: ${e.message}`);
    }
    assert.equal(r && r.ok, false, `validate(${JSON.stringify(bad)}) phải ok:false`);
    assert.equal(r.err, 'corrupt', `validate(${JSON.stringify(bad)}) err phải corrupt — nhận ${JSON.stringify(r.err)}`);
  }
});

test('validate: strict bounds — mảng khổng lồ, revision âm, active rác, giá trị sai kiểu → corrupt', () => {
  const C = needCore();
  const cases = [
    ['methods 9999 mục trùng', { ...clone(CANON), methods: Array(9999).fill('dinh-muc') }],
    ['artifacts 9999 mục', { ...clone(CANON), artifacts: Array(9999).fill('pot') }],
    ['revision âm', { ...clone(CANON), revision: -1 }],
    ['v là string', { ...clone(CANON), v: '1' }],
    ['active là string rác', { ...clone(CANON), active: 'junk' }],
    ['completed là string', { ...clone(CANON), completed: 'junk' }],
    ['completed chứa qid lạ', { ...clone(CANON), completed: { q99: true } }],
    ['methods chứa số', { ...clone(CANON), methods: [42] }],
    ['last sai kiểu', { ...clone(CANON), last: 7 }],
  ];
  for (const [name, raw] of cases) {
    const r = C.validateCareerState(raw);
    assert.equal(r && r.ok, false, `bounds "${name}" phải bị chặn (strict bounds)`);
    assert.equal(r.err, 'corrupt', `bounds "${name}" err phải corrupt — nhận ${JSON.stringify(r.err)}`);
  }
});

test('validate: allowlist chặn field lạ + KHÔNG nhận raw birth fields', () => {
  const C = needCore();
  const cases = [
    ['field lạ', { ...clone(CANON), junkField: 1 }],
    ['birth object', { ...clone(CANON), birth: { y: 1990, m: 3, d: 4 } }],
    ['ngày sinh raw', { ...clone(CANON), ngaySinh: '04/03/1990' }],
    ['profile nhúng', { ...clone(CANON), profile: { name: 'An', dob: '1990-03-04' } }],
  ];
  for (const [name, raw] of cases) {
    const r = C.validateCareerState(raw);
    assert.equal(r && r.ok, false, `allowlist "${name}" phải bị chặn — career state không chứa dữ liệu sinh/lá số thô`);
    assert.equal(r.err, 'corrupt', `allowlist "${name}" err phải corrupt`);
  }
});

test('schema: mảng thưa (sparse) bị từ chối — corrupt', () => {
  const M = needContent(); const C = needCore();
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  const good = walkSolution(C, C.newCareerState(), quest, route, `${quest.id}/${route.id}`);
  const sparseHistory = JSON.parse(JSON.stringify(good));
  delete sparseHistory.completed[quest.id].history[0]; // lỗ hổng giữa mảng, length không đổi
  assert.equal(C.validateCareerState(sparseHistory).ok, false, 'history thưa phải bị từ chối');
  const sparseMethods = JSON.parse(JSON.stringify(good));
  delete sparseMethods.methods[0]; // mảng methods thưa
  assert.equal(C.validateCareerState(sparseMethods).ok, false, 'methods thưa phải bị từ chối');
});

test('schema: methods/artifacts không đủ căn cứ, history/effect lệch, last lệch completed → corrupt', () => {
  const M = needContent(); const C = needCore();
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  const good = walkSolution(C, C.newCareerState(), quest, route, `${quest.id}/${route.id}`);
  const cases = [
    ['methods tự chế không căn cứ', (raw) => { raw.methods = ['doi-chieu']; }],
    ['artifacts tự chế không căn cứ', (raw) => { raw.artifacts = ['q09-zzz']; }],
    ['history effect bị sửa', (raw) => { raw.completed[quest.id].history[0].effect = 'effect-bị-sửa'; }],
    ['history thiếu bước đã chốt', (raw) => { raw.completed[quest.id].history.pop(); }],
    ['mastery xóa minh chứng', (raw) => { raw.completed[quest.id].mastery[route.id] = []; }],
    ['last không khớp completed', (raw) => { raw.last = { ...raw.last, beats: raw.last.beats + 1 }; }],
  ];
  for (const [name, mutate] of cases) {
    const raw = JSON.parse(JSON.stringify(good));
    mutate(raw);
    const v = C.validateCareerState(raw);
    assert.equal(v && v.ok, false, `schema "${name}" phải bị từ chối (methods/artifacts phải có đủ căn cứ)`);
    assert.equal(v.err, 'corrupt', `schema "${name}" err phải corrupt — nhận ${JSON.stringify(v.err)}`);
  }
});

test('content: anchor vị trí theo bảng thực thi — Q05 delivery-*, Q07 stage-rear, Q10 đủ 3 anchor delivery', () => {
  const M = needContent();
  const q05 = M.questById('q05');
  const locs05 = new Set(q05.routes.flatMap((r) => r.steps.map((s) => s.location).filter(Boolean)));
  for (const anchor of ['delivery-start', 'delivery-checkpoint', 'delivery-end']) {
    assert.ok(locs05.has(anchor), `Q05 phải có bước tại anchor "${anchor}" (controller kiểm khoảng cách)`);
  }
  const q07 = M.questById('q07');
  const locs07 = q07.routes.flatMap((r) => r.steps.map((s) => s.location).filter(Boolean));
  assert.ok(locs07.includes('stage-rear'), 'Q07 phải có bước quan sát tại "stage-rear"');
  const q10 = M.questById('q10');
  for (const r of q10.routes) {
    const locs = new Set(r.steps.map((s) => s.location).filter(Boolean));
    for (const anchor of ['delivery-start', 'delivery-checkpoint', 'delivery-end']) {
      assert.ok(locs.has(anchor), `Q10/${r.id} phải có bước tại anchor "${anchor}"`);
    }
  }
});

test('hygiene tiền: không money key trong content, canonical state, checkpoint (kể cả layout), state hoàn thành', () => {
  const M = needContent(); const C = needCore();
  walkKeysNoMoney(M.QUESTS, 'QUESTS');
  walkKeysNoMoney(C.newCareerState(), 'newCareerState');
  const quest = M.QUESTS[0]; const route = quest.routes[0];
  walkKeysNoMoney(C.startQuest(C.newCareerState(), quest.id, route.id).state, 'checkpoint');
  walkKeysNoMoney(walkSolution(C, C.newCareerState(), quest, route, `${quest.id}/${route.id}`), 'completed');
  // checkpoint giữa bước layout (selection đang mang picks có stats) cũng phải sạch money key
  const found = findLayoutStep(M.QUESTS);
  assert.ok(found, 'cần bước layout cho hygiene checkpoint');
  const CONFIRM = needLayout().LAYOUT_CONFIRM;
  let sl = walkToStep(C, found.quest, found.route, found.step.id);
  for (const p of found.step.solution.filter((id) => id !== CONFIRM)) sl = C.chooseAction(sl, p).state;
  walkKeysNoMoney(sl, 'checkpoint-layout');
});

// --- tổng -------------------------------------------------------------------
const total = passed + failed;
console.log(failed === 0
  ? `\n✅ Đã qua ${passed}/${total} test career-core.`
  : `\n✗ ${failed}/${total} test career-core ĐỎ (TDD chờ core builder implement — xem lý do ✗ ở trên).`);
if (failed) process.exit(1);
