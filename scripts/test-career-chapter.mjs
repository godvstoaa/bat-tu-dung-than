// ============================================================================
//  TEST CAREER-CHAPTER — chương "mưa mùa" Q11/Q12/Q13 (content + core + story).
//  Phạm vi (test-writer, CHỈ sửa file test này — KHÔNG vá code production):
//    · content: 13 quest / 30 route / 30 outcome; q11(a,b) → an-labels/an-samples,
//      q12(a,b) → repair-pin/repair-slat, q13(a,b,c) → market-labels/market-samples/
//      market-solo; q12.requiresQuest='q11'; q13.requiresQuest='q12' + a cần proof
//      'an-labels', b cần proof 'an-samples', c fallback cốt truyện (chỉ cần q12).
//    · LEGACY SNAPSHOT: sha256(JSON.stringify(QUESTS.slice(0,10))) phải đúng
//      5ef2e5b61c99e577a6945dbf717ae3afa8050af6acdaad3543e4c5fbedbdf421
//      (q01..q10 không được xê dịch khi gia nhập chương mới).
//    · khâu 'evidence' mới: step.observations {required, reject} (reject ≥ 1 gleaner),
//      solution gồm EVIDENCE_CONFIRM='confirm-evidence'; chốt thiếu required hoặc
//      dính reject → wrong + mistake, GIỮ bước; chọn required theo BẤT KỲ thứ tự.
//    · khâu 'layout' mới (nếu có): solution gồm 'confirm-layout'; mỗi layout ≥ 2
//      cấu hình hợp (nội dung xấu → BÁO ĐỎ, không sửa source thay content).
//    · reducer thật: hỗ trợ (assist) q11/q12 vẫn MỞ khóa tiếp theo (requiresQuest
//      chỉ nhìn record completed) nhưng KHÔNG sinh proof (mastery/world trống);
//      tự làm q11a/b mới sinh proof mở q13a/b; q13c mở bằng q12 (kể cả assisted).
//    · mọi route chương giải trọn bằng solution trong budget khai báo, qua store
//      thật (commit từng nhịp, revision +1), state validate ok, bytes < 65536.
//    · careerJournal(state, selectedQid): {chapters, npc{name,lines,lessons},
//      next, practice, memories, earned}; thuần (không mutate state) và DEEP FROZEN;
//      lessons chỉ đếm proof TỰ làm (a→label-check, b→sample-check, cả hai→cả hai,
//      assisted→[] không được "nhận bài học hộ"); next chỉ đề xuất route ĐÃ MỞ;
//      xong đủ q11+q12+q13 → chapter 'mua-mua' complete.
//    · replay route khác của q11/q12 không được đụng record q13.
//    · hygiene: khóa state đúng allowlist, không money/birth key trong content
//      chương mới lẫn state sinh ra từ chương mới.
//  KHÔNG Test trùng phạm vi luyện (practice reducer) — đã có test riêng.
//  Chạy: node scripts/test-career-chapter.mjs
//  LƯU Ý TDD: viết TRƯỚC khi main link content chương mới — ĐỎ vì đúng lý do
//  (q11..q13 chưa tồn tại / story chưa freeze). Gặp lỗi code content → BÁO ĐỎ,
//  không sửa source production.
// ============================================================================
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('✓', name); }
  catch (e) { failed++; console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
};

// --- nạp module theo hợp đồng; thiếu module → RED có lý do rõ ràng -----------
let CONTENT = null, CORE = null, LAYOUT = null, INTERACTIONS = null, STORY = null, STORE = null;
const missing = [];
try { CONTENT = await import('../src/game/career/content.js'); } catch (e) { missing.push('content.js (' + (e.code || e.message) + ')'); }
try { CORE = await import('../src/game/career/core.js'); } catch (e) { missing.push('core.js (' + (e.code || e.message) + ')'); }
try { LAYOUT = await import('../src/game/career/layout.js'); } catch (e) { missing.push('layout.js (' + (e.code || e.message) + ')'); }
try { INTERACTIONS = await import('../src/game/career/interactions.js'); } catch (e) { missing.push('interactions.js (' + (e.code || e.message) + ')'); }
try { STORY = await import('../src/game/career/story.js'); } catch (e) { missing.push('story.js (' + (e.code || e.message) + ')'); }
try { STORE = await import('../src/game/career/store.js'); } catch (e) { missing.push('store.js (' + (e.code || e.message) + ')'); }
const need = (mod, label) => {
  if (!mod) throw new Error('RED — module chưa nạp được: src/game/career/' + missing.join(' | '));
  return mod;
};

const clone = (x) => JSON.parse(JSON.stringify(x));
const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const EVENT_TYPES = ['start', 'select', 'wrong', 'step', 'complete', 'assist', 'cancel'];
const LEGACY_SHA = '5ef2e5b61c99e577a6945dbf717ae3afa8050af6acdaad3543e4c5fbedbdf421';
const CHAPTER_QIDS = ['q11', 'q12', 'q13'];
const CHAPTER_ROUTES = { q11: ['a', 'b'], q12: ['a', 'b'], q13: ['a', 'b', 'c'] }; // 7 route
const OUTCOME_OF = {
  'q11/a': 'an-labels', 'q11/b': 'an-samples',
  'q12/a': 'repair-pin', 'q12/b': 'repair-slat',
  'q13/a': 'market-labels', 'q13/b': 'market-samples', 'q13/c': 'market-solo',
};
const REQ_QUEST = { 'q12/a': 'q11', 'q12/b': 'q11', 'q13/a': 'q12', 'q13/b': 'q12', 'q13/c': 'q12' };
const REQ_PROOF = { 'q13/a': 'an-labels', 'q13/b': 'an-samples' }; // c chỉ fallback cốt truyện
const MONEY_OR_BIRTH_KEY = /(money|coin|wallet|balance|currency|gold|cash|salary|price|sodu|vitien|birth|dob|ngaysinh|ngay-sinh|tuoi)/i;
const MAX_SAVE_BYTES = 65536;

const memStorage = (initial = {}) => {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    raw: (k) => (map.has(k) ? map.get(k) : null),
  };
};

// ---- Chương mới phải TỒN TẠI trước khi chạy các test hành vi ----------------
const chapter = () => {
  const M = need(CONTENT);
  const quests = CHAPTER_QIDS.map((id) => M.questById(id));
  if (quests.some((q) => !q)) {
    throw new Error('RED — chương mới chưa có trong content: thiếu ' +
      CHAPTER_QIDS.filter((id) => !M.questById(id)).join(', ') +
      ' (content phải export QUESTS đủ 13 quest qua cùng cửa QUESTS/projectWorld/routeAccess)');
  }
  return quests;
};
const routeOf = (quest, rid) => quest.routes.find((r) => r.id === rid) || null;
const chapterRoute = (key) => {
  const [qid, rid] = key.split('/');
  const quest = need(CONTENT).questById(qid);
  const route = quest && routeOf(quest, rid);
  if (!route) throw new Error(`RED — route chương ${key} chưa tồn tại trong content`);
  return route;
};

/** Đi trọn route bằng ĐÚNG solution (layout/evidence: solution đã gồm confirm ở cuối,
 *  chỉ nạp MỘT lần). Mỗi nhịp phải validate ok (bất biến store) và có event hợp lệ. */
function playRoute(C, startState, qid, rid, label) {
  const r0 = C.startQuest(startState, qid, rid);
  assert.equal(r0 && r0.ok, true, `${label}: startQuest phải ok — ${JSON.stringify(r0 && { ok: r0.ok, err: r0.err, message: r0.message })}`);
  let s = r0.state;
  let last = r0;
  let guard = 0;
  while (C.currentStep(s) && guard++ < 60) {
    const step = C.currentStep(s);
    for (const opt of step.solution) {
      last = C.chooseAction(s, opt);
      assert.equal(last && last.ok, true, `${label}/${step.id}: nạp solution (${opt}) bị từ chối — ${JSON.stringify(last && { ok: last.ok, err: last.err, message: last.message })}`);
      assert.ok(last.event && EVENT_TYPES.includes(last.event.type), `${label}/${step.id}: event lạ ${JSON.stringify(last.event || null)}`);
      s = last.state;
      const v = C.validateCareerState(s);
      assert.equal(v.ok, true, `${label}/${step.id}: state phải validate sau mỗi nhịp — ${v.err}`);
    }
    const after = C.currentStep(s);
    assert.ok(!after || after.id !== step.id, `${label}: SOFTLOCK — đủ solution bước ${step.id} mà không commit`);
  }
  assert.equal(last.event && last.event.type, 'complete', `${label}: event cuối phải complete — ${JSON.stringify(last.event || null)}`);
  return s;
}

/** Hoàn thành route bằng trợ giúp toàn bộ (không tự làm khâu nào → không proof). */
function playAssisted(C, startState, qid, rid, label) {
  const r0 = C.startQuest(startState, qid, rid);
  assert.equal(r0 && r0.ok, true, `${label}: startQuest (để assist) phải ok — ${JSON.stringify(r0 && { ok: r0.ok, err: r0.err })}`);
  let s = r0.state;
  let guard = 0;
  while (C.currentStep(s) && guard++ < 60) {
    const r = C.assistQuest(s);
    assert.equal(r && r.ok, true, `${label}: assistQuest bị từ chối — ${JSON.stringify(r && { ok: r.ok, err: r.err })}`);
    s = r.state;
  }
  assert.equal(s.active, null, `${label}: assist hết steps phải complete`);
  return s;
}

/** Trạng thái hợp lệ sau khi TỰ hoàn thành một loạt route (theo thứ tự plan). */
function solved(C, plan, label) {
  let s = C.newCareerState();
  for (const [qid, rid] of plan) s = playRoute(C, s, qid, rid, `${label} ← ${qid}/${rid}`);
  return s;
}

/** Đường mở khóa rẻ nhất cho từng route chương (đều TỰ làm qua reducer thật). */
const UNLOCK_PLAN = {
  'q11/a': [], 'q11/b': [],
  'q12/a': [['q11', 'a']], 'q12/b': [['q11', 'a']],
  'q13/a': [['q11', 'a'], ['q12', 'a']],
  'q13/b': [['q11', 'b'], ['q12', 'a']],
  'q13/c': [['q11', 'a'], ['q12', 'a']],
};

const collectKeys = (value, path, out) => {
  if (!value || typeof value !== 'object') return out;
  if (Array.isArray(value)) { value.forEach((item, i) => collectKeys(item, `${path}[${i}]`, out)); return out; }
  for (const k of Object.keys(value)) {
    out.push(`${path}.${k}`);
    collectKeys(value[k], `${path}.${k}`, out);
  }
  return out;
};

// ============================================================================
//  1) SỐ LƯỢNG + LEGACY SNAPSHOT
// ============================================================================

test('1. content: đủ 13 quest / 30 route / 30 outcome; q11..q13 đứng sau legacy q01..q10', () => {
  const M = need(CONTENT);
  assert.equal(M.CONTENT_VERSION, 1, 'CONTENT_VERSION phải vẫn là 1 (schema cũ không đổi)');
  assert.equal(M.QUESTS.length, 13, `QUESTS phải đủ 13 (hiện ${M.QUESTS.length}) — chương mới gia nhập additive`);
  assert.deepEqual(M.QUESTS.slice(0, 10).map((q) => q.id), ['q01', 'q02', 'q03', 'q04', 'q05', 'q06', 'q07', 'q08', 'q09', 'q10'], '10 quest legacy phải giữ nguyên thứ tự');
  assert.deepEqual(M.QUESTS.slice(10).map((q) => q.id), CHAPTER_QIDS, 'phần mới phải đúng q11,q12,q13');
  for (const qid of CHAPTER_QIDS) {
    const quest = M.questById(qid);
    assert.deepEqual(quest.routes.map((r) => r.id), CHAPTER_ROUTES[qid], `${qid} phải có đúng route ${CHAPTER_ROUTES[qid].join('/')}`);
  }
  const routeCount = M.QUESTS.reduce((sum, q) => sum + q.routes.length, 0);
  assert.equal(routeCount, 30, `tổng route phải 30 (hiện ${routeCount})`);
  assert.equal(M.WORLD_OUTCOMES.length, 30, `WORLD_OUTCOMES phải đủ 30 (hiện ${M.WORLD_OUTCOMES.length}) — thiếu outcome route nào content phải throw khi import`);
});

test('2. legacy snapshot: sha256(JSON(QUESTS.slice(0,10))) đúng giá trị freeze', () => {
  const M = need(CONTENT);
  const sha = sha256(JSON.stringify(M.QUESTS.slice(0, 10)));
  assert.equal(sha, LEGACY_SHA, `q01..q10 bị xê dịch khi thêm chương: sha ${sha} ≠ ${LEGACY_SHA}`);
});

// ============================================================================
//  2) SHAPE CHƯƠNG MỚI — route/step/outcome đúng hợp đồng khóa cứng
// ============================================================================

test('3. shape: 7 outcome chương đúng khóa an-*/repair-*/market-*; route.outcome khớp', () => {
  const M = need(CONTENT);
  chapter();
  for (const key of Object.keys(OUTCOME_OF)) {
    const route = chapterRoute(key);
    assert.ok(route.outcome, `${key}: route phải được gắn outcome khi import`);
    assert.equal(route.outcome.key, OUTCOME_OF[key], `${key}: outcome.key phải là ${OUTCOME_OF[key]} (nhận ${route.outcome.key})`);
    assert.ok(typeof route.outcome.title === 'string' && route.outcome.title.length > 0, `${key}: outcome.title phải có nghĩa`);
    assert.ok(Array.isArray(route.outcome.objectives) && route.outcome.objectives.length > 0, `${key}: outcome.objectives phải là mảng có nội dung`);
    const registered = M.WORLD_OUTCOMES.find((o) => o.questId === key.split('/')[0] && o.routeId === key.split('/')[1]);
    assert.ok(registered, `${key}: outcome phải đăng ký trong WORLD_OUTCOMES`);
    const quest = M.questById(key.split('/')[0]);
    assert.equal(registered.family, quest.family, `${key}: outcome.family phải dẫn từ quest.family`);
    for (const edge of registered.echoes || []) {
      assert.ok(M.WORLD_OUTCOMES.some((o) => o.key === edge.key), `${key}: echo trỏ tới key lạ ${edge.key}`);
    }
  }
});

test('4. shape: khóa route chương — q12 cần q11; q13 cần q12 (+a proof an-labels, b an-samples, c fallback)', () => {
  chapter();
  for (const key of Object.keys(REQ_QUEST)) {
    const route = chapterRoute(key);
    assert.equal(route.requiresQuest, REQ_QUEST[key], `${key}: requiresQuest phải là ${REQ_QUEST[key]}`);
  }
  for (const key of Object.keys(REQ_PROOF)) {
    const route = chapterRoute(key);
    assert.equal(route.requires, REQ_PROOF[key], `${key}: requires (proof) phải là ${REQ_PROOF[key]}`);
  }
  for (const key of ['q11/a', 'q11/b']) {
    const route = chapterRoute(key);
    assert.ok(!route.requiresQuest && !route.requires, `${key}: mở từ đầu, không được khai requires*`);
  }
  const c = chapterRoute('q13/c');
  assert.ok(!c.requires, 'q13/c là fallback cốt truyện: chỉ cầnQuest q12, không đòi proof');
});

test('5. shape: step chương đúng khuôn — options/solution/kind/cost/effect, id duy nhất trong route', () => {
  chapter();
  for (const key of Object.keys(OUTCOME_OF)) {
    const route = chapterRoute(key);
    assert.ok(route.steps.length > 0, `${key}: route phải có step`);
    assert.ok(typeof route.method === 'string' && route.method.length > 0, `${key}: route.method phải có`);
    assert.ok(Array.isArray(route.mastery), `${key}: route.mastery phải là mảng step id`);
    assert.deepEqual([...route.mastery].sort(), route.steps.map((s) => s.id).sort(), `${key}: mastery mặc định phải phủ mọi step`);
    const ids = new Set();
    const optionIds = new Set();
    for (const step of route.steps) {
      assert.ok(!ids.has(step.id), `${key}: step id trùng ${step.id}`);
      ids.add(step.id);
      for (const field of ['id', 'title', 'hint', 'evidence', 'object', 'success', 'effect']) {
        assert.ok(typeof step[field] === 'string' && step[field].length > 0, `${key}/${step.id}: trường ${field} phải là chuỗi có nghĩa`);
      }
      assert.ok(Number.isSafeInteger(step.cost) && step.cost > 0, `${key}/${step.id}: cost phải nguyên dương`);
      assert.ok(['inspect', 'sequence', 'place', 'select', 'layout', 'evidence', 'deliver'].includes(step.kind), `${key}/${step.id}: kind lạ ${step.kind}`);
      assert.ok(Array.isArray(step.options) && step.options.length >= 1, `${key}/${step.id}: cần ≥1 option (khâu quan sát đơn có thể chỉ 1 lựa chọn đúng)`);
      for (const option of step.options) {
        assert.ok(typeof option.id === 'string' && option.id.length > 0 && !optionIds.has(option.id), `${key}/${step.id}: option id trống/trùng`);
        optionIds.add(option.id);
        assert.ok(typeof option.label === 'string' && option.label.length > 0, `${key}/${step.id}/${option.id}: option.label phải có`);
      }
      assert.ok(Array.isArray(step.solution) && step.solution.length > 0, `${key}/${step.id}: solution phải là mảng`);
      assert.ok(step.solution.every((id) => step.options.some((o) => o.id === id)), `${key}/${step.id}: solution chứa id ngoài options`);
    }
  }
});

test('6. budget: tổng cost solution trọn route chương ≤ budget khai báo của quest', () => {
  const M = need(CONTENT);
  chapter();
  for (const key of Object.keys(OUTCOME_OF)) {
    const [qid] = key.split('/');
    const quest = M.questById(qid);
    const route = chapterRoute(key);
    const total = route.steps.reduce((sum, s) => sum + s.cost, 0);
    assert.ok(total <= quest.budget, `${key}: giải trọn tốn ${total} nhịp > budget ${quest.budget} — route phải giải được bằng đúng solution trong ngân sách khai báo`);
  }
});

// ============================================================================
//  3) KHÂU EVIDENCE MỚI — observations required/reject + confirm-evidence
// ============================================================================

const chapterEvidenceSteps = () => {
  const rows = [];
  for (const key of Object.keys(OUTCOME_OF)) {
    for (const step of chapterRoute(key).steps) {
      if (step.kind === 'evidence') rows.push({ key, step });
    }
  }
  return rows;
};

test('7. evidence: chương mới có khâu evidence; observations {required, reject}; solution gồm confirm-evidence', () => {
  const I = need(INTERACTIONS);
  const rows = chapterEvidenceSteps();
  assert.ok(rows.length > 0, 'RED — chương mới chưa có khâu kind "evidence" (cần quan sát required/reject có confirm)');
  for (const { key, step } of rows) {
    assert.ok(step.observations, `${key}/${step.id}: khâu evidence phải có step.observations`);
    const req = step.observations.required, rej = step.observations.reject;
    assert.ok(Array.isArray(req) && req.length > 0, `${key}/${step.id}: observations.required phải là mảng có mục`);
    assert.ok(Array.isArray(rej) && rej.length > 0, `${key}/${step.id}: observations.reject phải là mảng có mục (phải có bẫy để loại)`);
    const pool = step.options.map((o) => o.id).filter((id) => id !== I.EVIDENCE_CONFIRM);
    assert.ok(req.every((id) => pool.includes(id)), `${key}/${step.id}: required chứa id ngoài options`);
    assert.ok(rej.every((id) => pool.includes(id)), `${key}/${step.id}: reject chứa id ngoài options`);
    assert.ok(!req.some((id) => rej.includes(id)), `${key}/${step.id}: một id không thể vừa required vừa reject`);
    assert.ok(step.solution.includes(I.EVIDENCE_CONFIRM), `${key}/${step.id}: solution phải gồm confirm-evidence (${I.EVIDENCE_CONFIRM})`);
    const picks = step.solution.filter((id) => id !== I.EVIDENCE_CONFIRM);
    assert.deepEqual([...picks].sort(), [...req].sort(), `${key}/${step.id}: solution (trừ confirm) phải đúng tập required`);
    assert.ok(!rej.some((id) => step.solution.includes(id)), `${key}/${step.id}: solution không được chứa id reject`);
    const preview = I.evidencePreview(step, req);
    assert.equal(preview && preview.ok, true, `${key}/${step.id}: preview với đúng required phải ok`);
    const bad = I.evidencePreview(step, [...req, rej[0]]);
    assert.equal(bad && bad.ok, false, `${key}/${step.id}: preview dính reject phải từ chối`);
  }
});

test('8. evidence (reducer): chốt khi thiếu required hoặc dính reject → wrong, giữ bước, KHÔNG cộng nhịp', () => {
  const C = need(CORE), I = need(INTERACTIONS);
  const row = chapterEvidenceSteps().find(({ key }) => key.startsWith('q11'));
  if (!row) throw new Error('RED — q11 chưa có khâu evidence để thử hành vi chốt');
  const { step } = row;
  const routeKey = Object.keys(OUTCOME_OF).find((k) => chapterRoute(k).steps.some((s) => s.id === step.id));
  const [qid, rid] = routeKey.split('/');
  let s = solved(C, UNLOCK_PLAN[routeKey], 'evidence');
  const r0 = C.startQuest(s, qid, rid);
  assert.equal(r0.ok, true, `start ${routeKey} phải ok`);
  s = r0.state;
  // tiến tới đúng khâu evidence bằng prefix đúng của solution
  let guard = 0;
  while (guard++ < 30) {
    const cur = C.currentStep(s);
    assert.ok(cur, `${routeKey}: route kết thúc trước khi tới khâu evidence ${step.id}`);
    if (cur.id === step.id) break;
    for (const opt of cur.solution) {
      const r = C.chooseAction(s, opt);
      assert.equal(r.ok, true, `prefix ${cur.id}(${opt}) bị chặn — ${r.message}`);
      s = r.state;
    }
  }
  assert.equal(C.currentStep(s).id, step.id, 'không tới được khâu evidence');
  const req = step.observations.required, rej = step.observations.reject;
  // dính reject rồi chốt → wrong, giữ bước, mistakes+1, không cộng nhịp
  let r = C.chooseAction(s, rej[0]);
  assert.equal(r.ok && r.event.type, 'select', `chọn bẫy phải là toggle select — ${JSON.stringify(r && { ok: r.ok, event: r.event })}`);
  s = r.state;
  const beatsBefore = s.active.beats, mistakesBefore = s.active.mistakes;
  r = C.chooseAction(s, I.EVIDENCE_CONFIRM);
  assert.equal(r.ok, true, 'chốt sai phải trả ok:kết quả sai (wrong), không phải invalid');
  assert.equal(r.event.type, 'wrong', `chốt dính reject phải event wrong — ${r.event.type}`);
  assert.equal(r.state.active.stepIndex, s.active.stepIndex, 'chốt sai không được tiến bước');
  assert.equal(r.state.active.mistakes, mistakesBefore + 1, 'chốt sai phải ghi mistake');
  assert.equal(r.state.active.beats, beatsBefore, 'chốt sai KHÔNG được cộng nhịp');
  assert.ok(r.state.active.selection.includes(rej[0]), 'chốt sai phải giữ lựa chọn để người chơi chỉnh');
  s = r.state;
  // bỏ bẫy (chỉ toggle những id đang chọn), chọn đủ required theo THỨ TỰ ĐẢO NGƯỢC
  // rồi confirm → tiến bước (chứng minh any-order)
  for (const id of rej.filter((x) => s.active.selection.includes(x))) {
    r = C.chooseAction(s, id);
    assert.equal(r.ok, true, 'bỏ chọn bẫy phải ok');
    s = r.state;
  }
  for (const id of [...req].reverse()) {
    r = C.chooseAction(s, id);
    assert.equal(r.ok && ['select', 'step'].includes(r.event.type), true, `chọn required ${id} (thứ tự đảo) phải ok — ${JSON.stringify(r.event || null)}`);
    s = r.state;
  }
  r = C.chooseAction(s, I.EVIDENCE_CONFIRM);
  assert.equal(r.ok && r.event.type, 'step', `chốt đủ required (bất kỳ thứ tự) phải commit bước — ${JSON.stringify(r && { ok: r.ok, event: r.event, message: r.message })}`);
  assert.notEqual(r.state.active.stepIndex, s.active.stepIndex, 'chốt đạt phải tiến sang khâu kế');
});

// ============================================================================
//  4) KHÂU LAYOUT TRONG CHƯƠNG (nếu có) — confirm-layout + ≥2 cấu hình hợp
// ============================================================================

test('9. layout: mọi layout chương có confirm trong solution và ≥2 cấu hình hợp (content xấu → báo đỏ)', () => {
  const L = need(LAYOUT);
  chapter();
  let seen = 0;
  for (const key of Object.keys(OUTCOME_OF)) {
    const route = chapterRoute(key);
    for (const step of route.steps) {
      if (step.kind !== 'layout') continue;
      seen++;
      assert.ok(step.layout && Array.isArray(step.layout.slots) && step.layout.slots.length > 0, `${key}/${step.id}: layout.slots phải có`);
      assert.ok(Array.isArray(step.layout.checks) && step.layout.checks.length > 0, `${key}/${step.id}: layout.checks phải có`);
      assert.ok(step.solution.includes(L.LAYOUT_CONFIRM), `${key}/${step.id}: solution layout phải gồm confirm-layout`);
      const slots = step.layout.slots.map((s) => s.id);
      const bySlot = Object.fromEntries(slots.map((id) => [id, step.options.filter((o) => o.slot === id)]));
      for (const id of slots) assert.ok(bySlot[id].length > 0, `${key}/${step.id}: slot ${id} không có option nào`);
      const combos = [[]];
      let valid = 0;
      for (const id of slots) {
        const next = [];
        for (const prefix of combos) for (const option of bySlot[id]) next.push([...prefix, option.id]);
        combos.length = 0; combos.push(...next);
      }
      for (const combo of combos) if (L.layoutPreview(step, combo)?.ok) valid++;
      assert.ok(valid >= 2, `${key}/${step.id}: chỉ ${valid} cấu hình hợp — layout phải có ≥2 phương án đạt (nội dung xấu thì BÁO, không sửa source thay)`);
    }
  }
  assert.ok(seen > 0, 'RED — chương mới chưa có khâu layout nào (bàn thử có confirm); nếu chủ đích bỏ layout thì cần thống nhất lại spec');
});

// ============================================================================
//  5) KHÓA — q12 không bao giờ mở từ đầu; q13 không mở nếu thiếu q12; proof gate
// ============================================================================

test('10. khóa: q12/q13 bị chặn locked_route từ state trắng; routeAccess trả lý do có nghĩa', () => {
  const M = need(CONTENT), C = need(CORE);
  const fresh = C.newCareerState();
  const world = M.projectWorld({});
  for (const key of ['q12/a', 'q12/b', 'q13/a', 'q13/b', 'q13/c']) {
    const [qid, rid] = key.split('/');
    const access = M.routeAccess(M.questById(qid).routes.find((r) => r.id === rid), world);
    assert.equal(access.ok, false, `${key}: từ đầu phải khóa`);
    assert.ok(typeof access.reason === 'string' && access.reason.length > 0, `${key}: phải có lý do đọc được`);
    const started = C.startQuest(fresh, qid, rid);
    assert.equal(started.ok, false, `${key}: startQuest từ trắng phải từ chối`);
    assert.equal(started.err, 'locked_route', `${key}: err phải là locked_route (nhận ${started.err})`);
  }
  for (const key of ['q11/a', 'q11/b']) {
    const started = C.startQuest(fresh, 'q11', key.split('/')[1]);
    assert.equal(started.ok, true, `q11/${key.split('/')[1]} phải mở từ đầu (chương khởi đầu)`);
  }
});

test('11. khóa proof: q13/a chỉ mở với proof an-labels, q13/b với an-samples; c chỉ cần q12', () => {
  const M = need(CONTENT), C = need(CORE);
  // có q12 (q11 assist + q12a tự làm) nhưng KHÔNG proof nào của q11
  let s = playAssisted(C, C.newCareerState(), 'q11', 'a', 'assist q11 cho q12-only');
  const withQ12 = playRoute(C, s, 'q12', 'a', 'self q12/a (q12-only)');
  const worldQ12 = M.projectWorld(withQ12.completed);
  const access = (qid, rid) => M.routeAccess(M.questById(qid).routes.find((r) => r.id === rid), worldQ12);
  assert.equal(access('q13', 'a').ok, false, 'q13/a phải còn khóa khi thiếu proof an-labels');
  assert.equal(access('q13', 'b').ok, false, 'q13/b phải còn khóa khi thiếu proof an-samples');
  assert.equal(access('q13', 'c').ok, true, 'q13/c (fallback cốt truyện) chỉ cần q12 là mở');
  // thêm proof an-samples (tự làm q11b) → q13/b mở, q13/a vẫn khóa
  const withSamples = solved(C, [['q11', 'b'], ['q12', 'a']], 'samples-only');
  const w2 = M.projectWorld(withSamples.completed);
  const acc2 = (qid, rid) => M.routeAccess(M.questById(qid).routes.find((r) => r.id === rid), w2);
  assert.equal(acc2('q13', 'b').ok, true, 'proof an-samples phải mở q13/b');
  assert.equal(acc2('q13', 'a').ok, false, 'an-samples KHÔNG được mở nhầm q13/a');
  assert.equal(acc2('q13', 'c').ok, true, 'q13/c vẫn mở');
  // đủ cả hai proof (q11a + q11b tự làm) → a và b cùng mở
  const both = solved(C, [['q11', 'a'], ['q11', 'b'], ['q12', 'a']], 'both-proofs');
  const w3 = M.projectWorld(both.completed);
  const acc3 = (qid, rid) => M.routeAccess(M.questById(qid).routes.find((r) => r.id === rid), w3);
  assert.equal(acc3('q13', 'a').ok, true, 'proof an-labels phải mở q13/a');
  assert.equal(acc3('q13', 'b').ok, true, 'proof an-samples phải mở q13/b');
});

// ============================================================================
//  6) REDUCER THẬT — hỗ trợ là tiến trình, không phải proof
// ============================================================================

test('12. assist q11: đơn xong, gate q12 MỞ (progress) nhưng KHÔNG proof/lesson nào', () => {
  const M = need(CONTENT), C = need(CORE), S = need(STORY);
  let s = playAssisted(C, C.newCareerState(), 'q11', 'a', 'assist q11/a');
  assert.equal(s.completed.q11.assisted, true, 'record q11 phải đánh dấu assisted');
  assert.deepEqual(s.methods, [], 'assisted không được sinh method');
  const world = M.projectWorld(s.completed);
  const keys = world.outcomes.map((o) => o.key);
  assert.ok(!keys.includes('an-labels') && !keys.includes('an-samples'), 'assisted KHÔNG được sinh proof an-*');
  const started = C.startQuest(s, 'q12', 'a');
  assert.equal(started.ok, true, 'q12 phải mở sau khi q11 xong (kể cả assisted) — gate nhìn completed, không nhìn proof');
  const journal = S.careerJournal(s, 'q12');
  assert.deepEqual(journal.npc.lessons, [], 'assisted không được nhận bài học (npc.lessons phải rỗng)');
  assert.ok(journal.memories.some((m) => m.id === 'first-lesson'), 'phải có ký ức buổi đầu');
  const mem = journal.memories.find((m) => m.id === 'first-lesson');
  assert.ok(!/bạn đã tự làm/.test(mem.text), `assisted không được tuyên bố bài học "bạn đã tự làm" — ${mem.text}`);
  const practiced = journal.practice.filter((p) => p.questId === 'q11');
  assert.ok(practiced.length > 0, 'khâu chưa tự làm phải xuất hiện trong practice để luyện lại');
});

test('13. assist q12: mở fallback q13/c (progress) nhưng không sinh proof repair-*', () => {
  const M = need(CONTENT), C = need(CORE), S = need(STORY);
  let s = playAssisted(C, C.newCareerState(), 'q11', 'a', 'assist q11');
  s = playAssisted(C, s, 'q12', 'a', 'assist q12');
  const world = M.projectWorld(s.completed);
  const keys = world.outcomes.map((o) => o.key);
  assert.ok(!keys.includes('repair-pin') && !keys.includes('repair-slat'), 'assisted q12 không được sinh proof repair-*');
  const started = C.startQuest(s, 'q13', 'c');
  assert.equal(started.ok, true, 'q13/c (fallback cốt truyện) phải mở sau q12 assisted');
  const journal = S.careerJournal(s, 'q13');
  assert.deepEqual(journal.npc.lessons, [], 'không proof nào → không bài học nào (npc.lessons rỗng)');
  assert.ok(journal.next, 'phải còn đề xuất tiếp');
  assert.equal(journal.next.questId, 'q13', 'đề xuất tiếp phải là q13');
  assert.equal(journal.next.routeId, 'c', 'không có proof → đề xuất phải là route fallback c, KHÔNG phải a/b');
});

test('14. self q11 proof: tự làm xong mới sinh proof đúng khóa và mở đúng route q13', () => {
  const M = need(CONTENT), C = need(CORE);
  const onlyA = solved(C, [['q11', 'a']], 'self q11a');
  let keys = M.projectWorld(onlyA.completed).outcomes.map((o) => o.key);
  assert.deepEqual(keys, ['an-labels'], 'tự làm q11/a phải sinh đúng proof an-labels (không thừa)');
  const onlyB = solved(C, [['q11', 'b']], 'self q11b');
  keys = M.projectWorld(onlyB.completed).outcomes.map((o) => o.key);
  assert.deepEqual(keys, ['an-samples'], 'tự làm q11/b phải sinh đúng proof an-samples');
  const both = solved(C, [['q11', 'a'], ['q11', 'b']], 'self q11a+b');
  keys = M.projectWorld(both.completed).outcomes.map((o) => o.key).sort();
  assert.deepEqual(keys, ['an-labels', 'an-samples'], 'replay route kia phải GỘP proof (mastery một record/quest), không mất proof cũ');
  const started = C.startQuest(both, 'q13', 'a');
  assert.equal(started.ok, false, 'q13/a vẫn phải chờ q12 dù đủ proof');
});

// ============================================================================
//  7) MỌI ROUTE CHƯƠNG GIẢI TRỌN — budget, bất biến, bytes
// ============================================================================

test('15. solvable: 7 route chương giải trọn bằng solution, đúng record/mastery/artifact, bytes < 65536', () => {
  const M = need(CONTENT), C = need(CORE);
  for (const key of Object.keys(OUTCOME_OF)) {
    const [qid, rid] = key.split('/');
    const quest = M.questById(qid);
    const route = chapterRoute(key);
    const sumCosts = route.steps.reduce((sum, s) => sum + s.cost, 0);
    let s = solved(C, UNLOCK_PLAN[key], `${key} unlock`);
    s = playRoute(C, s, qid, rid, key);
    assert.equal(s.active, null, `${key}: xong phải clear active`);
    const rec = s.completed[qid];
    assert.ok(rec, `${key}: phải có record`);
    assert.equal(rec.routeId, rid, `${key}: record.routeId sai`);
    assert.equal(rec.assisted, false, `${key}: tự chơi phải assisted=false`);
    assert.equal(rec.beats, sumCosts, `${key}: beats ${rec.beats} phải đúng tổng cost ${sumCosts}`);
    assert.ok(rec.beats <= quest.budget, `${key}: beats vượt budget ${quest.budget}`);
    assert.deepEqual([...(rec.mastery[rid] || [])].sort(), route.steps.map((st) => st.id).sort(), `${key}: mastery phải đủ mọi step tự làm`);
    assert.equal(s.artifacts.filter((x) => x === `${qid}-${rid}`).length, 1, `${key}: artifact phải đúng 1 lần`);
    const keys = M.projectWorld(s.completed).outcomes.map((o) => o.key);
    assert.ok(keys.includes(OUTCOME_OF[key]), `${key}: proof ${OUTCOME_OF[key]} phải hiện trong world`);
    const bytes = JSON.stringify(s).length;
    assert.ok(bytes < MAX_SAVE_BYTES, `${key}: state sau route ${bytes} bytes ≥ ${MAX_SAVE_BYTES} — chương mới phải gọn trong một blob lưu`);
    const v = C.validateCareerState(s);
    assert.equal(v.ok, true, `${key}: state cuối phải validate — ${v.err}`);
  }
});

test('16. replay: chơi tiếp route KHÁC của q11/q12 không được đụng record q13', () => {
  const M = need(CONTENT), C = need(CORE);
  // đủ proof an-labels (q11a) + q12a + tự làm q13a
  let s = solved(C, [['q11', 'a'], ['q12', 'a'], ['q13', 'a']], 'q13a base');
  const before = clone(s.completed.q13);
  const outcomeBefore = clone(M.projectWorld(s.completed).outcomes.find((o) => o.questId === 'q13'));
  // replay q11/b (route khác q11) rồi q12/b (route khác q12)
  s = playRoute(C, s, 'q11', 'b', 'replay q11/b');
  s = playRoute(C, s, 'q12', 'b', 'replay q12/b');
  assert.deepEqual(s.completed.q13, before, 'record q13 bị replay khác làm đổi — record mỗi quest phải bất biến khi replay quest khác');
  const outcomeAfter = M.projectWorld(s.completed).outcomes.find((o) => o.questId === 'q13');
  assert.deepEqual(outcomeAfter, outcomeBefore, 'chiếu world của q13 phải nguyên vẹn sau replay');
  // mastery q11 phải GỘP cả a lẫn b trong MỘT record
  const rec11 = s.completed.q11;
  assert.ok((rec11.mastery.a || []).length > 0 && (rec11.mastery.b || []).length > 0, 'replay route kia phải gộp mastery vào record cũ');
});

// ============================================================================
//  8) CAREER JOURNAL — hợp đồng cửa sổ nghề của An
// ============================================================================

test('17. journal: đủ 6 cửa {chapters, npc, next, practice, memories, earned}; thuần với state vào (không mutate)', () => {
  const S = need(STORY), C = need(CORE);
  const fresh = C.newCareerState();
  const snapshot = clone(fresh);
  const journal = S.careerJournal(fresh, 'q11');
  assert.deepEqual(fresh, snapshot, 'careerJournal không được mutate state đầu vào');
  for (const field of ['chapters', 'npc', 'next', 'practice', 'memories', 'earned']) {
    assert.ok(journal[field] !== undefined, `journal thiếu trường ${field}`);
  }
  assert.ok(journal.npc.name && typeof journal.npc.name === 'string', 'npc.name phải có');
  assert.ok(Array.isArray(journal.npc.lines) && journal.npc.lines.length > 0, 'npc.lines phải là mảng có lời thoại');
  assert.ok(Array.isArray(journal.npc.lessons), 'npc.lessons phải là mảng');
  assert.ok(typeof journal.earned === 'number', 'earned phải là số (đếm proof)');
  const again = S.careerJournal(fresh, 'q11');
  assert.deepEqual(again, journal, 'careerJournal phải thuần: hai lần gọi cùng state cùng kết quả');
});

test('18. journal: fresh → mua-mua done 0, lessons [], earned 0, đề xuất đầu là route đã mở (không q12/q13)', () => {
  const M = need(CONTENT), C = need(CORE), S = need(STORY);
  const journal = S.careerJournal(C.newCareerState(), 'q11');
  const mua = journal.chapters.find((c) => c.quests.includes('q11'));
  assert.ok(mua, 'phải có chương chứa q11..q13');
  assert.deepEqual(mua.quests, ['q11', 'q12', 'q13'], 'chương mưa mùa phải gồm q11,q12,q13 đúng thứ tự');
  assert.equal(mua.done, 0, 'fresh: done phải 0');
  assert.equal(mua.total, 3, 'total phải 3');
  assert.equal(mua.complete, false, 'fresh: chapter chưa complete');
  assert.deepEqual(journal.npc.lessons, [], 'chưa proof nào → An lessons phải rỗng');
  assert.equal(journal.earned, 0, 'fresh: earned phải 0');
  assert.deepEqual(journal.memories, [], 'fresh: chưa có ký ức');
  assert.ok(journal.next, 'fresh vẫn phải có đề xuất đầu tiên');
  assert.ok(!CHAPTER_QIDS.includes(journal.next.questId), `fresh chưa xong chương trước thì không đề xuất ${journal.next.questId}`);
  const route = M.questById(journal.next.questId).routes.find((r) => r.id === journal.next.routeId);
  const access = M.routeAccess(route, M.projectWorld({}));
  assert.equal(access.ok, true, 'đề xuất đầu phải là route đã mở');
  assert.deepEqual(journal.practice, [], 'fresh: không có bài luyện');
});

test('19. journal lessons: tự làm a → chỉ label-check; b → chỉ sample-check; cả hai → cả hai', () => {
  const C = need(CORE), S = need(STORY);
  const a = S.careerJournal(solved(C, [['q11', 'a']], 'j-a'), 'q11');
  assert.deepEqual(a.npc.lessons.map((l) => l.id), ['label-check'], 'proof an-labels phải cho đúng bài label-check');
  assert.ok(a.npc.lessons[0].label && typeof a.npc.lessons[0].label === 'string', 'lesson phải có nhãn đọc được');
  assert.equal(a.earned, 1, 'earned phải đếm 1 proof');
  const b = S.careerJournal(solved(C, [['q11', 'b']], 'j-b'), 'q11');
  assert.deepEqual(b.npc.lessons.map((l) => l.id), ['sample-check'], 'proof an-samples phải cho đúng bài sample-check');
  const both = S.careerJournal(solved(C, [['q11', 'a'], ['q11', 'b']], 'j-both'), 'q11');
  assert.deepEqual(both.npc.lessons.map((l) => l.id), ['label-check', 'sample-check'], 'cả hai proof phải cho cả hai bài, không mất bài cũ');
  assert.equal(both.earned, 2, 'earned phải đếm 2 proof');
});

test('20. journal: xong đủ q11+q12+q13 → chapter complete; ký ức đủ 3 mốc; lines có fallback', () => {
  const C = need(CORE), S = need(STORY);
  let s = solved(C, [['q11', 'a'], ['q12', 'a'], ['q13', 'c']], 'full chapter');
  let journal = S.careerJournal(s, 'q13');
  const mua = journal.chapters.find((c) => c.quests.includes('q11'));
  assert.equal(mua.done, 3, 'đủ 3 quest chương phải done 3');
  assert.equal(mua.complete, true, 'chapter phải complete');
  assert.equal(mua.nextQuestId, null, 'chapter xong không còn nextQuestId');
  assert.deepEqual(journal.memories.map((m) => m.id), ['first-lesson', 'returned-work', 'market-open'], 'đủ 3 ký ức theo mốc chương');
  for (const selected of ['q11', 'q12', 'q13', 'q99', null]) {
    const j = S.careerJournal(s, selected);
    assert.ok(Array.isArray(j.npc.lines) && j.npc.lines.length > 0 && j.npc.lines.every((l) => typeof l === 'string' && l.length > 0), `lines phải có fallback đọc được với selected=${selected}`);
  }
  // xong thêm q13/a (proof market) → ký ức chợ phải kể đúng nhánh có An thực hành
  s = playRoute(C, s, 'q13', 'a', 'q13/a thêm proof');
  journal = S.careerJournal(s, 'q13');
  assert.ok(journal.memories.some((m) => m.id === 'market-open' && /An thực hành|người nối việc/.test(m.text)), 'ký ức chợ phải kể nhánh có proof market-*');
});

test('ký ức chợ phân biệt vai của An và phần hỗ trợ trong lần bàn giao mới nhất', () => {
  const C = need(CORE), S = need(STORY);
  const base = solved(C, [['q11', 'a'], ['q12', 'a']], 'trước buổi chợ');
  const read = (state) => S.careerJournal(state, 'q13').memories.find((memory) => memory.id === 'market-open').text;
  const helper = playRoute(C, base, 'q13', 'a', 'An giữ thẻ');
  assert.match(read(helper), /An thực hành|người nối việc/);
  let assisted = C.startQuest(helper, 'q13', 'a').state;
  assisted = C.assistQuest(assisted).state;
  while (C.currentStep(assisted)) {
    for (const choice of C.currentStep(assisted).solution) assisted = C.chooseAction(assisted, choice).state;
  }
  assert.equal(assisted.completed.q13.assisted, true);
  assert.match(read(assisted), /hỗ trợ/);
  assert.doesNotMatch(read(assisted), /phương án tự làm/);
  assert.ok(need(CONTENT).projectWorld(assisted.completed).outcomes.some((item) => item.key === 'market-labels'),
    'lượt có hỗ trợ không tước minh chứng đã kiếm ở lần trước');
  const solo = playRoute(C, helper, 'q13', 'c', 'một người dẫn');
  assert.match(read(solo), /tự làm/);
  assert.doesNotMatch(read(solo), /An thực hành/);
});

test('21. journal next: chỉ đề xuất route ĐÃ MỞ qua routeAccess (mọi giai đoạn chương)', () => {
  const M = need(CONTENT), C = need(CORE), S = need(STORY);
  const states = {
    fresh: C.newCareerState(),
    q11_self: solved(C, [['q11', 'a']], 'n1'),
    // CHƯA có proof nào: q11/q12 hoàn thành bằng HỖ TRỢ (progress có, proof không)
    no_proofs: (() => {
      let s = playAssisted(C, C.newCareerState(), 'q11', 'a', 'n2a');
      return playAssisted(C, s, 'q12', 'a', 'n2b');
    })(),
    full: solved(C, [['q11', 'a'], ['q12', 'a'], ['q13', 'c']], 'n4'),
  };
  for (const [label, state] of Object.entries(states)) {
    const journal = S.careerJournal(state, null);
    assert.ok(journal.next, `${label}: phải có đề xuất`);
    const quest = M.questById(journal.next.questId);
    assert.ok(quest, `${label}: đề xuất quest lạ ${journal.next.questId}`);
    const route = quest.routes.find((r) => r.id === journal.next.routeId);
    assert.ok(route, `${label}: đề xuất route lạ ${journal.next.routeId}`);
    const world = M.projectWorld(state.completed);
    const access = M.routeAccess(route, { ...world, completedQuestIds: Object.keys(state.completed) });
    assert.equal(access.ok, true, `${label}: đề xuất route ${journal.next.questId}/${journal.next.routeId} chưa mở — ${access.reason || ''}`);
  }
  const noProof = S.careerJournal(states.no_proofs, 'q13');
  assert.equal(noProof.next.routeId, 'c', 'không proof thì đề xuất q13 phải là fallback c');
  // đang có đơn dở → đề xuất phải trả đúng đơn đang làm (route đã mở theo định nghĩa)
  let active = C.startQuest(states.q11_self, 'q12', 'a').state;
  const r = C.chooseAction(active, C.currentStep(active).solution[0]);
  assert.equal(r.ok, true, 'tiến một nhịp phải ok');
  active = r.state;
  const duringRun = S.careerJournal(active, 'q12');
  assert.equal(duringRun.next.questId, 'q12', 'state.active → đề xuất phải là đơn đang làm');
  assert.equal(duringRun.next.routeId, 'a', 'state.active → đúng route đang chạy');
});

// ============================================================================
//  9) STORE THẬT — cả chương đi qua createCareerStore, commit từng nhịp
// ============================================================================

test('22. store: cả chương (proof + fallback) commit từng nhịp qua store thật; đọc lại khớp; bytes < 65536', () => {
  const C = need(CORE), ST = need(STORE);
  const storage = memStorage();
  const store = ST.createCareerStore({ storage, profileId: 'chapter-test' });
  store.load();
  const plans = [['q11', 'a'], ['q11', 'b'], ['q12', 'a'], ['q13', 'a'], ['q13', 'c']];
  let s = store.read();
  for (const [qid, rid] of plans) {
    const r0 = C.startQuest(s, qid, rid);
    assert.equal(r0.ok, true, `${qid}/${rid}: mở qua store phải ok — ${r0.err}`);
    let result = r0;
    assert.equal(store.commit(result.state), true, `commit start ${qid}/${rid} phải thành công`);
    s = store.read();
    let guard = 0;
    while (C.currentStep(s) && guard++ < 60) {
      const step = C.currentStep(s);
      for (const opt of step.solution) {
        result = C.chooseAction(s, opt);
        assert.equal(result.ok, true, `${qid}/${rid}/${step.id}: nhịp ${opt} qua store bị chặn — ${result.message}`);
        assert.equal(store.commit(result.state), true, `commit nhịp ${opt} phải thành công (revision +1) — ${store.status.reason}`);
        s = store.read();
      }
    }
    assert.equal(s.active, null, `${qid}/${rid}: xong route phải clear active`);
  }
  const status = store.status;
  assert.equal(status.blocked, false, 'store phải khỏe sau cả chương');
  assert.equal(status.failed, false, 'không được có lần commit hỏng âm thầm');
  const text = store.exportText();
  assert.ok(text.length < MAX_SAVE_BYTES, `checkpoint cả chương ${text.length} bytes ≥ ${MAX_SAVE_BYTES}`);
  const other = ST.createCareerStore({ storage: memStorage({ [store.key]: text }), profileId: 'chapter-test' });
  const reloaded = other.load();
  assert.deepEqual(reloaded, s, 'store mới đọc lại cùng blob phải khớp state cuối');
  const v = C.validateCareerState(reloaded);
  assert.equal(v.ok, true, 'state cuối qua store phải validate — không lưu được rác');
});

// ============================================================================
//  10) HYGIENE — khóa state đúng allowlist, không money/birth trong chương mới
// ============================================================================

test('23. hygiene: không money/birth key trong content chương mới lẫn state sinh ra từ chương', () => {
  const M = need(CONTENT), C = need(CORE), S = need(STORY);
  const keys = [];
  for (const qid of CHAPTER_QIDS) {
    const quest = M.questById(qid);
    if (!quest) throw new Error('RED — chương mới chưa có để kiểm hygiene');
    collectKeys(quest, qid, keys);
  }
  for (const key of keys) {
    const leaf = key.split('.').pop();
    assert.ok(!MONEY_OR_BIRTH_KEY.test(leaf), `phát hiện money/birth key "${leaf}" tại ${key} — career là narrative địa phương, không tiền/ngày sinh`);
  }
  const s = solved(C, [['q11', 'a'], ['q11', 'b'], ['q12', 'a'], ['q13', 'a'], ['q13', 'c']], 'hygiene');
  assert.deepEqual(Object.keys(s), ['v', 'revision', 'completed', 'methods', 'artifacts', 'active', 'last'], 'state phải đúng allowlist 7 khóa');
  assert.deepEqual(Object.keys(s.completed.q13), ['questId', 'routeId', 'contentVersion', 'assisted', 'beats', 'history', 'mastery'], 'record quest phải đúng allowlist');
  const stateKeys = collectKeys(s, 'state', []);
  for (const path of stateKeys) {
    const leaf = path.split('.').pop();
    assert.ok(!MONEY_OR_BIRTH_KEY.test(leaf), `phát hiện money/birth key "${leaf}" tại ${path} trong state chương mới`);
  }
  const journal = S.careerJournal(s, 'q11');
  const journalKeys = collectKeys(journal, 'journal', []).map((p) => p.split('.').pop());
  for (const leaf of journalKeys) {
    assert.ok(!MONEY_OR_BIRTH_KEY.test(leaf), `journal lộ key nhạy cảm "${leaf}"`);
  }
});

// ============================================================================

console.log(`\n== test-career-chapter: ${passed} passed, ${failed} failed ==`);
if (failed) process.exitCode = 1;
