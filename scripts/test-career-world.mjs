// TDD — world projection nghề nghiệp (Tier SSS): lựa chọn bền vững xuyên quest,
// thế giới phản ánh có hệ quả. Hợp đồng mong đợi từ src/game/career/content.js:
//   - export const WORLD_OUTCOMES        (sổ đăng ký 30 outcome trên 13 quest q01..q13)
//   - export function projectWorld(completed)  (thuần, xác định, không đụng tiền/sinh mặt trời)
//     → { outcomes, echoes, completedQuestIds } — completedQuestIds là metadata completion
//     (kể hoàn thành có hỗ trợ); helper đếm PHẢI đọc outcomes, không dùng Object.values
//   - export function routeAccess(route, world) ({ok,reason} khóa q10 theo minh chứng q09,
//     khóa chương q12 cần q11 / q13 cần q12 qua completedQuestIds, q13a/b cần an-labels/an-samples)
//   - mỗi route mang outcome rõ ràng: { key, title, objectives }
// Cổng chiếu: route.mastery phải được TỰ làm đủ trong completed[questId].mastery[routeId]
// (đúng ngữ nghĩa core.js finish(): replay gộp mastery theo route vào MỘT record mỗi quest;
//  chạy hỗ trợ hoàn toàn thì không còn minh chứng tự làm nào).
// PHẠM VI SỐ LƯỢNG CỨNG CHỈ 13 quest / 30 route; các số còn lại (outcome/echo/dấu ấn
// archive theo family) đều CẦU QUYẾT từ WORLD_OUTCOMES + edges, không hardcode.
// BẤT BIẾN LEGACY: đủ 18 route/outcome q01..q08 và 6 cạnh legacy phải còn nguyên
// sau khi q09 (2 route) + q10 (3 route) + chương q11..q13 (7 route) gia nhập; q09/q10
// giữ đúng 5 outcome lịch sử và 2 cạnh q09->q10.
// PHA C — bridge 3D (props.js buildCareerWorkbench kitchen/joinery/delivery): chưa
//   setArchive thì archive không có dấu ấn nào (16 slot thô, toàn ẩn); setArchive(entries)
//   (shape {key,title,detail,kind} như scene.js cắt từ projectWorld) thì đúng số slot hiện
//   (chỉ hiện dấu ấn ĐÃ TỰ làm được) và mỗi slot hiện mang group.userData.careerOutcomeKey;
//   setArchive([]) ẩn hết và xoá khóa; quá trần 16 slot chỉ 16 entry đầu được đóng dấu.
// Chạy: node scripts/test-career-world.mjs
import * as content from '../src/game/career/content.js';
import { buildCareerWorkbench, CAREER_FAMILIES } from '../src/game/career/props.js';

const QUESTS = content.QUESTS;
const questById = content.questById;
const CONTENT_VERSION = content.CONTENT_VERSION;
const WORLD_OUTCOMES = content.WORLD_OUTCOMES;
const projectWorld = content.projectWorld;
const routeAccess = content.routeAccess;

let pass = 0;
const fails = [];
const pendings = [];
const ok = (cond, label, detail) => { if (cond) pass++; else fails.push(detail ? `${label} — ${detail}` : label); };
const check = (label, fn) => {
  try { fn(); pass++; } catch (err) {
    fails.push(`${label} — ${String(err && err.message ? err.message.split('\n')[0] : err)}`);
  }
};
const pending = (label) => pendings.push(label);

// ---- helpers dữ liệu ----
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const ROUTES = [];
for (const quest of QUESTS) for (const route of quest.routes) ROUTES.push({ quest, route });

const routeOutcome = (entry) => entry.route.outcome;
const routeKey = (entry) => (isObj(entry.route.outcome) && typeof entry.route.outcome.key === 'string') ? entry.route.outcome.key : null;

const fullMastery = (questId, routeId) => {
  const quest = questById(questId);
  const route = quest.routes.find(item => item.id === routeId);
  return [...route.mastery];
};
const rec = (questId, routeId, mastery, extra = {}) => ({
  questId, routeId, contentVersion: CONTENT_VERSION, assisted: false, beats: 0, history: [], mastery, ...extra,
});
const single = (questId, routeId) => ({ [questId]: rec(questId, routeId, { [routeId]: fullMastery(questId, routeId) }) });
const allMastered = (order) => {
  const completed = {};
  for (const quest of (order === 'reversed' ? [...QUESTS].reverse() : QUESTS)) {
    const mastery = {};
    for (const route of quest.routes) mastery[route.id] = [...route.mastery];
    completed[quest.id] = rec(quest.id, 'a', mastery);
  }
  return completed;
};

// ---- phạm vi nội dung cứng (13/30) + bất biến legacy ----
const EXPECT_ROUTE_COUNTS = { q01: 3, q02: 2, q03: 2, q04: 3, q05: 2, q06: 2, q07: 2, q08: 2, q09: 2, q10: 3, q11: 2, q12: 2, q13: 3 };
const LEGACY_KEYS = ['portion-board', 'sample-log', 'paired-trays', 'two-labeled-lots', 'shared-table-order',
  'spare-pot', 'vent-cleared', 'braced-chair', 'repairable-joint', 'preserved-chair', 'cargo-route',
  'covered-cargo', 'annotated-copy', 'parallel-copy', 'side-lit-stage', 'hand-cue-stage', 'matched-dockets', 'open-record'];
const EXPANSION_KEYS = ['heat-box', 'vent-box', 'hot-meal-route', 'dry-meal-route', 'loaned-meal-route'];
const CHAPTER_KEYS = ['an-labels', 'an-samples', 'repair-pin', 'repair-slat', 'market-labels', 'market-samples', 'market-solo'];
const LEGACY_EDGE_PAIRS = [
  ['portion-board', 'two-labeled-lots'], ['sample-log', 'vent-cleared'], ['paired-trays', 'cargo-route'],
  ['vent-cleared', 'braced-chair'], ['repairable-joint', 'covered-cargo'], ['annotated-copy', 'matched-dockets'],
];
const NEW_EDGE_PAIRS = [['heat-box', 'hot-meal-route'], ['vent-box', 'dry-meal-route']];
const CHAPTER_EDGE_PAIRS = [
  ['an-labels', 'repair-pin'], ['an-samples', 'repair-slat'],
  ['repair-pin', 'market-labels'], ['repair-slat', 'market-samples'],
];

// ---- cầu quyết số lượng từ registry + edges (không hardcode ngoài 10/23) ----
const rowsOf = (item) => (Array.isArray(item && item.echoes) ? item.echoes : []);
const registryEchoCount = () => WORLD_OUTCOMES.reduce((acc, item) => acc + rowsOf(item).length, 0);
const derivedArchive = (family) => {
  const outcomes = WORLD_OUTCOMES.filter((item) => item.family === family);
  let echoes = 0;
  for (const src of WORLD_OUTCOMES) for (const edge of rowsOf(src)) {
    const target = WORLD_OUTCOMES.find((item) => item.key === edge.key);
    if (target && target.family === family) echoes++;
  }
  return { outcomes: outcomes.length, echoes, total: outcomes.length + echoes };
};
const registryFamilies = () => [...new Set(WORLD_OUTCOMES.map((item) => item.family).filter(Boolean))].sort();

// ---- helpers đọc projection theo hợp đồng đã văn bản hóa ----
// projection: object { outcomes, echoes, completedQuestIds } (hoặc trực tiếp mảng hệ quả).
// Helper đếm PHẢI đọc `outcomes` — KHÔNG Object.values(projection) vì metadata
// completedQuestIds/echoes sẽ làm nhiễm kết quả đếm.
function consList(projection) {
  if (Array.isArray(projection)) return projection;
  if (isObj(projection)) {
    for (const field of ['outcomes', 'consequences', 'effects', 'active']) {
      if (Array.isArray(projection[field])) return projection[field];
    }
    return null; // có metadata mà không có mảng hệ quả → không đoán bằng Object.values
  }
  return null;
}
const consKey = (c) => {
  if (typeof c === 'string') return c;
  if (isObj(c)) return [c.key, c.outcome, c.outcomeKey, c.id].find(v => typeof v === 'string') || null;
  return null;
};
const consKeys = (completed) => {
  const list = consList(projectWorld(completed));
  if (!list) return null;
  return list.map(consKey);
};
const snap = (completed) => JSON.stringify(projectWorld(completed));

// ---- helper quét khóa cấm (tiền / sinh / đếm-lượt / thời gian) ----
function collectObjKeys(value, out = []) {
  if (Array.isArray(value)) { value.forEach(v => collectObjKeys(v, out)); return out; }
  if (isObj(value)) for (const [k, v] of Object.entries(value)) { out.push(k); collectObjKeys(v, out); }
  return out;
}
const tokensOf = (value) => [...new Set(collectObjKeys(value)
  .flatMap(k => k.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z]+/)).filter(Boolean))];
const TIME_TOKENS = new Set(['time', 'timestamp', 'date', 'now', 'random', 'seed', 'revision', 'beats',
  'replay', 'replays', 'replayed', 'attempt', 'attempts', 'played', 'playcount', 'counter']);
const MONEY_TOKENS = new Set(['money', 'coin', 'coins', 'cash', 'wallet', 'balance', 'price', 'prices',
  'cost', 'costs', 'fee', 'fees', 'salary', 'income', 'currency', 'fund', 'funds', 'spend', 'spending',
  'expense', 'expenses', 'payment', 'payments', 'payout', 'payouts', 'credit', 'gold']);
const BIRTH_TOKENS = new Set(['birth', 'birthday', 'birthdate', 'born', 'dob',
  'ngaysinh', 'namsinh', 'giosinh', 'thangsinh', 'tuoi']);

// ---- helper đọc sổ WORLD_OUTCOMES (mảng hoặc map) ----
function registryEntries() {
  const w = WORLD_OUTCOMES;
  if (Array.isArray(w)) return w.map(item => ({ key: isObj(item) ? item.key : undefined, value: item }));
  if (isObj(w)) return Object.entries(w).map(([k, v]) => ({ key: k, value: v }));
  return null;
}
function registryKeys() {
  const entries = registryEntries();
  if (!entries) return null;
  return entries.map(e => (typeof e.key === 'string' && e.key) ? e.key
    : (isObj(e.value) && typeof e.value.key === 'string' ? e.value.key : null));
}

// ---- helper thu thập nhãn cạnh xuyên quest (echoes/feeds) ----
function declaredEdges() {
  const seen = new Set();
  const edges = [];
  const pools = [];
  if (registryEntries()) pools.push(...registryEntries().map(e => ({ src: e.key, item: e.value })));
  for (const entry of ROUTES) pools.push({ src: routeKey(entry), item: entry.route.outcome });
  for (const { src, item } of pools) {
    if (!isObj(item)) continue;
    for (const field of ['echoes', 'feeds']) {
      const arr = item[field];
      if (!Array.isArray(arr)) continue;
      for (const raw of arr) {
        const label = typeof raw === 'string' ? raw
          : (isObj(raw) ? [raw.key, raw.to, raw.target, raw.id, raw.from].find(v => typeof v === 'string') || null : null);
        const dedupe = `${src}|${field}|${label}`;
        if (seen.has(dedupe)) continue;
        seen.add(dedupe);
        edges.push({ src, field, label });
      }
    }
  }
  return edges;
}

// ================= PHA A — hợp đồng cấu trúc =================
const hasRegistry = WORLD_OUTCOMES !== undefined && WORLD_OUTCOMES !== null;
const isFnProject = typeof projectWorld === 'function';

ok(hasRegistry, 'A1 content.js export WORLD_OUTCOMES', `WORLD_OUTCOMES = ${String(WORLD_OUTCOMES)}`);
ok(isFnProject, 'A2 content.js export projectWorld(completed) là hàm', `typeof projectWorld = ${typeof projectWorld}`);
ok(ROUTES.length === 30, 'A3 đúng 30 route có nghĩa trên 13 quest q01..q13', `thực tế ${ROUTES.length} route`);

check('A3b phạm vi + bất biến legacy: 13 quest, mỗi quest đúng số route, đủ 18 route legacy q01..q08', () => {
  if (QUESTS.length !== 13) throw new Error(`QUESTS.length ${QUESTS.length}, mong 13`);
  for (const [qid, n] of Object.entries(EXPECT_ROUTE_COUNTS)) {
    const q = questById(qid);
    if (!q) throw new Error(`thiếu quest ${qid}`);
    if (q.routes.length !== n) throw new Error(`${qid} có ${q.routes.length} route, mong ${n}`);
  }
  const legacyCount = ROUTES.filter((e) => Number(e.quest.id.slice(1)) <= 8).length;
  if (legacyCount !== 18) throw new Error(`route legacy q01..q08 = ${legacyCount}, mong 18 (bất biến legacy)`);
});

const missingOutcome = ROUTES.filter(e => !isObj(routeOutcome(e)));
ok(missingOutcome.length === 0, 'A4 mọi route đều mang outcome (object)',
  missingOutcome.map(e => `${e.quest.id}/${e.route.id}`).join(', ') || undefined);
const shapeOk = missingOutcome.length === 0;

if (shapeOk) {
  const badKey = ROUTES.filter(e => !(typeof routeOutcome(e).key === 'string' && routeOutcome(e).key.trim()));
  ok(badKey.length === 0, 'A5 outcome.key là chuỗi không rỗng trên cả 30 route',
    badKey.map(e => `${e.quest.id}/${e.route.id}`).join(', ') || undefined);
  const badTitle = ROUTES.filter(e => !(typeof routeOutcome(e).title === 'string' && routeOutcome(e).title.trim()));
  ok(badTitle.length === 0, 'A6 outcome.title là chuỗi không rỗng trên cả 30 route',
    badTitle.map(e => `${e.quest.id}/${e.route.id}`).join(', ') || undefined);
  const goodObjective = (o) => (typeof o === 'string' && o.trim())
    || (isObj(o) && ['title', 'text', 'label', 'description', 'detail', 'id'].some(f => typeof o[f] === 'string' && o[f].trim()));
  const badObjectives = ROUTES.filter(e => {
    const list = routeOutcome(e).objectives;
    return !Array.isArray(list) || list.length < 1 || !list.every(goodObjective);
  });
  ok(badObjectives.length === 0, 'A7 outcome.objectives là mảng ≥1 mục có nội dung trên cả 30 route',
    badObjectives.map(e => `${e.quest.id}/${e.route.id}`).join(', ') || undefined);

  const keys = ROUTES.map(routeKey);
  ok(keys.length === 30 && new Set(keys).size === 30, 'A8 30 route cho đúng 30 outcome key duy nhất',
    `keys=${JSON.stringify(keys)}`);

  check('A8b bất biến legacy: đủ 18 outcome key legacy q01..q08 còn nguyên, không đè bằng key mới', () => {
    const missing = LEGACY_KEYS.filter((k) => !keys.includes(k));
    if (missing.length) throw new Error(`mất key legacy: ${missing.join(', ')}`);
    if (new Set(keys).size !== keys.length) throw new Error('key bị trùng giữa legacy và mới');
  });

  check('A8c bất biến lịch sử: q09/q10 giữ đúng 5 outcome cũ; chương q11..q13 gia nhập đúng 7 key mới', () => {
    const missingOld = EXPANSION_KEYS.filter((k) => !keys.includes(k));
    if (missingOld.length) throw new Error(`mất key lịch sử q09/q10: ${missingOld.join(', ')}`);
    const missingNew = CHAPTER_KEYS.filter((k) => !keys.includes(k));
    if (missingNew.length) throw new Error(`thiếu key chương q11..q13: ${missingNew.join(', ')}`);
    if (keys.length !== 30) throw new Error(`tổng key ${keys.length}, mong 30 (18 legacy + 5 mở rộng + 7 chương)`);
  });

  if (hasRegistry) {
    const rk = registryKeys();
    const okRegistry = Array.isArray(rk) && rk.length === 30 && rk.every(k => typeof k === 'string' && k)
      && new Set(rk).size === 30 && [...rk].sort().join() === [...keys].sort().join();
    ok(okRegistry, 'A9 WORLD_OUTCOMES liệt kê đúng bộ 30 key của các route',
      `registry=${JSON.stringify(rk)} routes=${JSON.stringify(keys)}`);
  }
}

// ================= PHA B — hành vi projection =================
if (!isFnProject) {
  fails.push('PHASE B (toàn bộ kiểm tra hành vi B1–B24) — bị chặn: projectWorld chưa được export dạng hàm');
} else {
  check('B0 shape projection: { outcomes, echoes, completedQuestIds } — metadata completion tách khỏi hệ quả', () => {
    const p = projectWorld({});
    if (!isObj(p)) throw new Error(`projection phải là object, nhận ${typeof p}`);
    for (const field of ['outcomes', 'echoes', 'completedQuestIds']) {
      if (!Array.isArray(p[field])) throw new Error(`thiếu mảng ${field} — nhận ${JSON.stringify(p[field])}`);
    }
    if (p.outcomes.length || p.echoes.length || p.completedQuestIds.length) {
      throw new Error(`completed rỗng phải cho projection rỗng — ${JSON.stringify(p)}`);
    }
  });

  const emptyKeys = consKeys({});
  ok(Array.isArray(emptyKeys) && emptyKeys.length === 0, 'B1 completed rỗng -> projection không có hệ quả',
    emptyKeys === null ? 'không đọc được projection' : `nhận ${JSON.stringify(emptyKeys)}`);

  check('B2 quest/route lạ bị bỏ qua, không ném lỗi', () => {
    assertNoThrow(() => projectWorld({ q99: rec('q99', 'x', {}) }));
    assertNoThrow(() => projectWorld({ q01: rec('q01', 'zz', {}) }));
    assertNoThrow(() => projectWorld({ q99: rec('q99', 'x', {}), q01: rec('q01', 'zz', {}) }));
    const k = consKeys({ q99: rec('q99', 'x', {}), q01: rec('q01', 'zz', {}) });
    if (!Array.isArray(k) || k.length !== 0) throw new Error(`mong 0 hệ quả, nhận ${JSON.stringify(k)}`);
  });

  const none = (label, completed) => {
    const k = consKeys(completed);
    ok(Array.isArray(k) && k.length === 0, label, k === null ? 'không đọc được projection' : `nhận ${JSON.stringify(k)}`);
  };
  none('B3 routeId ghi trong record nhưng mastery rỗng -> không hệ quả',
    { q03: rec('q03', 'a', {}) });
  none('B4 mastery là mảng rỗng -> không hệ quả',
    { q03: rec('q03', 'a', { a: [] }) });
  none('B5 mastery thiếu bước cuối (thiếu 1 trong route.mastery) -> không hệ quả',
    { q03: rec('q03', 'a', { a: fullMastery('q03', 'a').slice(0, -1) }) });
  none('B6 mastery chỉ một bước đầu -> không hệ quả',
    { q03: rec('q03', 'a', { a: fullMastery('q03', 'a').slice(0, 1) }) });
  none('B7 chạy hỗ trợ hoàn toàn (assisted, không minh chứng tự làm) -> không mastery, không hệ quả',
    { q03: rec('q03', 'a', {}, { assisted: true }) });

  const kA = consKeys(single('q03', 'a'));
  const kB = consKeys(single('q03', 'b'));
  const entryA = ROUTES.find(e => e.quest.id === 'q03' && e.route.id === 'a');
  const entryB = ROUTES.find(e => e.quest.id === 'q03' && e.route.id === 'b');
  ok(Array.isArray(kA) && kA.length === 1 && kA[0] === routeKey(entryA), 'B8 q03/a thành thạo đủ -> đúng hệ quả nồi phải của route a',
    `mong [${routeKey(entryA)}], nhận ${JSON.stringify(kA)}`);
  ok(Array.isArray(kB) && kB.length === 1 && kB[0] === routeKey(entryB), 'B9 q03/b thành thạo đủ -> đúng hệ quả thông khe gió của route b',
    `mong [${routeKey(entryB)}], nhận ${JSON.stringify(kB)}`);
  check('B10 Q03a (nồi phải) và Q03b (khe gió) quan sát được là khác nhau', () => {
    if (!Array.isArray(kA) || !Array.isArray(kB)) throw new Error('projection không đọc được');
    if (kA[0] === kB[0]) throw new Error(`cùng key ${kA[0]}`);
    if (routeKey(entryA) === routeKey(entryB)) throw new Error('outcome.key trùng nhau');
    if (entryA.route.outcome.title === entryB.route.outcome.title) throw new Error('outcome.title trùng nhau');
    if (JSON.stringify(entryA.route.outcome.objectives) === JSON.stringify(entryB.route.outcome.objectives)) {
      throw new Error('outcome.objectives trùng nhau');
    }
  });

  for (const entry of ROUTES) {
    const k = consKeys(single(entry.quest.id, entry.route.id));
    ok(Array.isArray(k) && k.length === 1 && k[0] === routeKey(entry),
      `B11 sweep ${entry.quest.id}/${entry.route.id} tự đủ mastery -> đúng 1 hệ quả của route ấy`,
      k === null ? 'không đọc được projection' : `nhận ${JSON.stringify(k)}`);
  }

  const mixedQ03 = { q03: rec('q03', 'b', { a: fullMastery('q03', 'a'), b: fullMastery('q03', 'b') }) };
  const kMixed = consKeys(mixedQ03);
  ok(Array.isArray(kMixed) && kMixed.length === 2
    && new Set(kMixed).size === 2
    && kMixed.includes(routeKey(entryA)) && kMixed.includes(routeKey(entryB)),
    'B12 replay lẫn: bằng chứng route a giữ lại, cả hai biến thể thành thạo đều được chiếu',
    kMixed === null ? 'không đọc được projection' : `nhận ${JSON.stringify(kMixed)}`);

  const mixedReordered = { q03: rec('q03', 'b', { b: fullMastery('q03', 'b'), a: fullMastery('q03', 'a') }) };
  ok(snap(mixedQ03) === snap(mixedReordered), 'B13 replay lẫn: thứ tự chèn key trong mastery không đổi kết quả');

  const kMulti = consKeys({
    ...single('q01', 'c'),
    ...mixedQ03,
    q04: rec('q04', 'b', { b: fullMastery('q04', 'b') }),
  });
  const expectedMulti = [routeKey(ROUTES.find(e => e.quest.id === 'q01' && e.route.id === 'c')),
    routeKey(entryA), routeKey(entryB),
    routeKey(ROUTES.find(e => e.quest.id === 'q04' && e.route.id === 'b'))].sort();
  ok(Array.isArray(kMulti) && JSON.stringify([...kMulti].sort()) === JSON.stringify(expectedMulti),
    'B14 nhiều quest lẫn nhau: mỗi bằng chứng tự làm đủ đều được chiếu đúng key',
    kMulti === null ? 'không đọc được projection' : `nhận ${JSON.stringify(kMulti)} mong ${JSON.stringify(expectedMulti)}`);

  const kAll = consKeys(allMastered());
  const allRouteKeys = ROUTES.map(routeKey);
  ok(Array.isArray(kAll) && kAll.length === ROUTES.length && new Set(kAll).size === ROUTES.length
    && JSON.stringify([...kAll].sort()) === JSON.stringify([...allRouteKeys].sort()),
    `B15 cả ${ROUTES.length} route thành thạo -> đủ ${ROUTES.length} hệ quả, mỗi key đúng một lần`,
    kAll === null ? 'không đọc được projection' : `nhận ${JSON.stringify(kAll)}`);

  check('B16 projection có giới hạn (bounded)', () => {
    const text = snap(allMastered());
    if (typeof text !== 'string' || text.length > 100000) throw new Error(`kích thước projection ${text ? text.length : 'không đọc được'} vượt giới hạn 100000`);
  });

  const fwd = snap(allMastered());
  const rev = snap(allMastered('reversed'));
  ok(fwd === rev, 'B17 xác định theo thứ tự chèn key của completed (fwd vs reversed)');

  check('B18 idempotent: gọi hai lần cho cùng kết quả', () => {
    const c = allMastered();
    const p1 = projectWorld(c);
    const p2 = projectWorld(c);
    if (JSON.stringify(p1) !== JSON.stringify(p2)) throw new Error('hai lần gọi khác nhau');
  });

  check('B19 thuần: input bị freeze sâu vẫn chạy và không bị biến đổi', () => {
    const c = allMastered();
    const before = JSON.stringify(c);
    const deepFreeze = (v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.values(v).forEach(deepFreeze); Object.freeze(v); } return v; };
    const frozen = deepFreeze(JSON.parse(before));
    const out = snap(frozen);
    if (out !== snap(JSON.parse(before))) throw new Error('projection trên bản freeze khác bản thường');
    if (JSON.stringify(frozen) !== before) throw new Error('input bị biến đổi sau khi gọi');
  });

  const withNoise = { q01: rec('q01', 'a', { a: fullMastery('q01', 'a') }, {
    beats: 999,
    history: [{ stepId: 'q01a-inventory', object: 'supplies', effect: 'inventory_checked' }],
    revision: 99, playedAt: '2026-01-01T00:00:00Z', attempts: 4,
  }) };
  const clean = { q01: rec('q01', 'a', { a: fullMastery('q01', 'a') }, { beats: 3 }) };
  ok(snap(withNoise) === snap(clean), 'B20 không rò replay-count/thời gian: beats/lịch sử/phần ghi thêm không đổi projection');

  const probeProjection = projectWorld(allMastered());
  const probeTokens = tokensOf(probeProjection);
  const hitTime = probeTokens.filter(t => TIME_TOKENS.has(t));
  ok(hitTime.length === 0, 'B21 projection không mang khóa kiểu thời gian/replay/random/seed', hitTime.join(', ') || undefined);
  const hitMoney = probeTokens.filter(t => MONEY_TOKENS.has(t));
  ok(hitMoney.length === 0, 'B22 projection không mang khóa tiền', hitMoney.join(', ') || undefined);
  const hitBirth = probeTokens.filter(t => BIRTH_TOKENS.has(t));
  ok(hitBirth.length === 0, 'B23 projection không mang khóa sinh mệnh', hitBirth.join(', ') || undefined);

  const edges = declaredEdges();
  const expectedEdges = registryEchoCount();
  if (edges.length === 0) {
    pending('B24 echoes/feeds chưa được khai báo trên outcome nào — chờ main thêm metadata nhãn cạnh xuyên quest');
  } else {
    ok(edges.length === expectedEdges && expectedEdges > 0,
      'B24a khai báo echoes/feeds -> đúng số cạnh xuyên quest cầu quyết từ registry',
      `nhận ${edges.length}, registry quyết ${expectedEdges}`);
    ok(new Set(edges.map(e => e.label)).size === edges.length && edges.every(e => typeof e.label === 'string' && e.label),
      'B24b nhãn cạnh không trùng và đều có nội dung', edges.map(e => e.label).join(', ') || undefined);
    const keyToQuest = new Map(ROUTES.map(e => [routeKey(e), e.quest.id]));
    const dangling = edges.filter(e => !keyToQuest.has(e.label));
    ok(dangling.length === 0, 'B24c mọi nhãn cạnh trỏ tới outcome key có thật', dangling.map(e => e.label).join(', ') || undefined);
    const badSrc = edges.filter(e => !keyToQuest.has(e.src));
    ok(badSrc.length === 0, 'B24d nguồn của cạnh là outcome key có thật', badSrc.map(e => e.src).join(', ') || undefined);
    const sameQuest = edges.filter(e => keyToQuest.has(e.src) && keyToQuest.has(e.label) && keyToQuest.get(e.src) === keyToQuest.get(e.label));
    ok(sameQuest.length === 0, 'B24e cạnh mang tính xuyên quest (không tự quấn trong một quest)',
      sameQuest.map(e => `${e.src}->${e.label}`).join(', ') || undefined);
  }

  check('B25 routeAccess(route, world) export: khóa q10 theo world chiếu từ completed', () => {
    if (typeof routeAccess !== 'function') throw new Error(`typeof routeAccess = ${typeof routeAccess}, mong hàm`);
    const q10 = questById('q10');
    if (!q10) throw new Error('thiếu q10');
    const blank = projectWorld({});
    const la = routeAccess(q10.routes[0], blank);
    if (!la || la.ok !== false || !(typeof la.reason === 'string' && la.reason)) {
      throw new Error(`routeAccess(q10/a, world rỗng) = ${JSON.stringify(la)}, mong {ok:false, reason:string}`);
    }
    const lc = routeAccess(q10.routes[2], blank);
    if (!lc || lc.ok !== true) throw new Error(`routeAccess(q10/c, world rỗng) = ${JSON.stringify(lc)}, mong {ok:true}`);
    const worldQ09a = projectWorld(single('q09', 'a'));
    const ok10a = routeAccess(q10.routes[0], worldQ09a);
    if (!ok10a || ok10a.ok !== true) throw new Error(`routeAccess(q10/a, world có heat-box) = ${JSON.stringify(ok10a)}, mong {ok:true}`);
    const stillB = routeAccess(q10.routes[1], worldQ09a);
    if (!stillB || stillB.ok !== false) throw new Error(`routeAccess(q10/b, world chỉ có heat-box) = ${JSON.stringify(stillB)}, mong {ok:false}`);
    const legacy = questById('q03');
    for (const r of legacy.routes) {
      const l = routeAccess(r, blank);
      if (!l || l.ok !== true) throw new Error(`route quest legacy q03/${r.id} không được khóa — ${JSON.stringify(l)}`);
    }
  });

  check('B26 metadata completedQuestIds: completion (kể hỗ trợ) được tính, rác/lệch version bị loại, thứ tự theo QUESTS', () => {
    const idsOf = (completed) => projectWorld(completed).completedQuestIds;
    if (JSON.stringify(idsOf({})) !== '[]') throw new Error(`rỗng phải [] — ${JSON.stringify(idsOf({}))}`);
    const one = idsOf(single('q03', 'a'));
    if (JSON.stringify(one) !== '["q03"]') throw new Error(`một record phải ["q03"] — ${JSON.stringify(one)}`);
    // completion kể cả hoàn thành CÓ HỖ TRỢ (không mastery) — điều kiện chương là completion
    const assisted = idsOf({ q11: rec('q11', 'a', {}, { assisted: true }) });
    if (JSON.stringify(assisted) !== '["q11"]') throw new Error(`completion có hỗ trợ phải được tính — ${JSON.stringify(assisted)}`);
    // quest lạ / questId lệch / contentVersion lệch bị loại
    const junk = idsOf({ q99: rec('q99', 'a', { a: ['q99-buoc-lua'] }) });
    if (junk.length) throw new Error(`quest lạ bị chiếu — ${JSON.stringify(junk)}`);
    const mismatch = idsOf({ q01: { ...rec('q01', 'a', { a: fullMastery('q01', 'a') }), questId: 'q02' } });
    if (mismatch.length) throw new Error(`record questId lệch bị chiếu — ${JSON.stringify(mismatch)}`);
    const oldVersion = idsOf({ q01: { ...rec('q01', 'a', { a: fullMastery('q01', 'a') }), contentVersion: 0 } });
    if (oldVersion.length) throw new Error(`record contentVersion cũ bị chiếu — ${JSON.stringify(oldVersion)}`);
    // thứ tự theo thứ tự đăng ký QUESTS, không theo thứ tự chèn input
    const ordered = idsOf({ q03: rec('q03', 'a', { a: fullMastery('q03', 'a') }), q01: rec('q01', 'a', { a: fullMastery('q01', 'a') }) });
    if (JSON.stringify(ordered) !== '["q01","q03"]') throw new Error(`thứ tự phải theo QUESTS — ${JSON.stringify(ordered)}`);
    // đủ 13 quest mastered → đủ 13 id
    const all = idsOf(allMastered());
    if (all.length !== 13 || new Set(all).size !== 13) throw new Error(`allMastered phải cho 13 id — ${JSON.stringify(all)}`);
  });

  check('B27 khóa chương q13 bỏ qua projection GIẢ: world chỉ có outcomes không có completedQuestIds thì cả a/b/c vẫn khóa', () => {
    const q13 = questById('q13');
    if (!q13) throw new Error('thiếu q13');
    const forged = { outcomes: CHAPTER_KEYS.map((key) => ({ key })), echoes: [], completedQuestIds: [] };
    for (const r of q13.routes) {
      const l = routeAccess(r, forged);
      if (!l || l.ok !== false) throw new Error(`q13/${r.id} phải còn khóa với world giả thiếu completion — ${JSON.stringify(l)}`);
      if (!(typeof l.reason === 'string' && l.reason)) throw new Error(`q13/${r.id} khóa phải kèm reason`);
    }
    // world thật (chiếu từ records tự làm đủ q11a+b + q12) mở cả ba route
    const earned = {
      q11: rec('q11', 'a', { a: fullMastery('q11', 'a'), b: fullMastery('q11', 'b') }),
      q12: rec('q12', 'a', { a: fullMastery('q12', 'a') }),
    };
    const world = projectWorld(earned);
    for (const r of q13.routes) {
      const l = routeAccess(r, world);
      if (!l || l.ok !== true) throw new Error(`q13/${r.id} phải mở khi tự làm đủ q11+q12 — ${JSON.stringify(l)}`);
    }
  });
}

// ================= PHA C — bridge 3D: workbench archive (kitchen + joinery + delivery) =================
// Entries dùng đúng shape scene.js cắt từ projectWorld: outcome -> {key,title,detail,kind:'outcome'},
// echo -> {key:'echo:<from>-><to>', title, detail, kind:'echo'}. Hợp đồng với props.js:
//   - kit dựng mới: 10 slot archive, toàn ẩn, KHÔNG slot nào mang khóa (không tự đóng dấu sẵn);
//   - setArchive(entries): đúng entries.length slot hiện (giữ thứ tự) và mỗi slot hiện mang
//     group.userData.careerOutcomeKey === entry.key (echo entry cũng được đóng dấu);
//   - setArchive([]): ẩn hết và không còn khóa nào;
//   - quá trần 10: chỉ 10 entry đầu được đóng dấu, phần thừa bị bỏ.
// Số dấu ấn mỗi family KHÔNG hardcode: cầu quyết từ WORLD_OUTCOMES + edges đích.
const isFnBuild = typeof buildCareerWorkbench === 'function';

ok(isFnBuild, 'C1 props.js export buildCareerWorkbench(family) là hàm', `typeof buildCareerWorkbench = ${typeof buildCareerWorkbench}`);
ok(Array.isArray(CAREER_FAMILIES) && CAREER_FAMILIES.includes('kitchen') && CAREER_FAMILIES.includes('delivery'),
  'C2 CAREER_FAMILIES có kitchen và delivery', `nhận ${JSON.stringify(CAREER_FAMILIES)}`);

// Node không có canvas -> makeResources cảnh báo map:undefined; ẩn cảnh báo quanh lúc dựng cho output sạch.
const quietBuild = (family) => {
  const original = console.warn; console.warn = () => {};
  try { return buildCareerWorkbench(family, { quality: 'low' }); } finally { console.warn = original; }
};
const slotKey = (slot) => (isObj(slot.group.userData) && typeof slot.group.userData.careerOutcomeKey === 'string'
  && slot.group.userData.careerOutcomeKey) || null;
const outcomeEntry = (outcome) => ({
  key: outcome.key, title: outcome.title,
  detail: `${outcome.questId.toUpperCase()} · ${outcome.objectives[0]}`, kind: 'outcome',
});
const echoEntry = (echo) => ({
  key: `echo:${echo.key}`, title: `Gợi từ ${echo.fromQuestId.toUpperCase()}`, detail: echo.text, kind: 'echo',
});
const archiveEntries = (completed, family) => {
  const world = projectWorld(completed);
  const outcomes = world.outcomes.filter((item) => item.family === family).map(outcomeEntry);
  const echoes = world.echoes.flatMap((echo) => {
    const target = WORLD_OUTCOMES.find((item) => item.key === echo.to);
    return target && target.family === family ? [echoEntry(echo)] : [];
  });
  return [...outcomes, ...echoes];
};

// ---- replay round-trip: một record gộp (ngữ nghĩa core.js finish) vẫn chiếu echo đúng family đích ----
const replayQ01 = { q01: rec('q01', 'c', { a: fullMastery('q01', 'a'), c: fullMastery('q01', 'c') }) };
check('C3 round-trip replay: q01 gộp route a+c vào MỘT record -> 2 dấu kitchen + echo rơi sang family delivery', () => {
  if (!isFnProject) throw new Error('projectWorld chưa là hàm');
  const world = projectWorld(replayQ01);
  const keys = (world.outcomes || []).map((item) => item.key).sort();
  if (JSON.stringify(keys) !== JSON.stringify(['paired-trays', 'portion-board'])) {
    throw new Error(`outcomes ${JSON.stringify(keys)} mong ["paired-trays","portion-board"]`);
  }
  const echoes = world.echoes || [];
  const edge = echoes.find((item) => item.from === 'paired-trays' && item.to === 'cargo-route');
  if (!edge) throw new Error(`thiếu echo paired-trays->cargo-route, nhận ${JSON.stringify(echoes.map((e) => `${e.from}->${e.to}`))}`);
  if (edge.toQuestId !== 'q05') throw new Error(`echo.toQuestId ${JSON.stringify(edge.toQuestId)} mong 'q05'`);
  const target = WORLD_OUTCOMES.find((item) => item.key === edge.to);
  if (!target || target.family !== 'delivery') throw new Error(`family đích ${JSON.stringify(target && target.family)} mong 'delivery'`);
  if (typeof edge.text !== 'string' || !edge.text.trim()) throw new Error('echo record thiếu text');
});
check('C4 projection đủ route -> đúng số echo record cầu quyết registry: key khuôn from->to, đích là outcome thật đúng quest đích', () => {
  if (!isFnProject) throw new Error('projectWorld chưa là hàm');
  const echoes = projectWorld(allMastered()).echoes || [];
  const expected = registryEchoCount();
  if (echoes.length !== expected) throw new Error(`nhận ${echoes.length} echo record, registry quyết ${expected}`);
  for (const edge of echoes) {
    if (edge.key !== `${edge.from}->${edge.to}`) throw new Error(`key ${JSON.stringify(edge.key)} sai khuôn from->to`);
    const target = WORLD_OUTCOMES.find((item) => item.key === edge.to);
    if (!target) throw new Error(`đích ${edge.to} không có trong WORLD_OUTCOMES`);
    if (target.questId !== edge.toQuestId) throw new Error(`toQuestId ${edge.toQuestId} mong ${target.questId}`);
  }
});
check('C4b bất biến cạnh xuyên quest: đủ 6 cạnh legacy + 2 cạnh q09->q10 + 4 cạnh chương q11->q12->q13', () => {
  if (!isFnProject) throw new Error('projectWorld chưa là hàm');
  const echoes = projectWorld(allMastered()).echoes || [];
  const got = new Set(echoes.map((e) => `${e.from}->${e.to}`));
  for (const [f, t] of LEGACY_EDGE_PAIRS) {
    if (!got.has(`${f}->${t}`)) throw new Error(`mất cạnh legacy ${f}->${t}`);
  }
  for (const [f, t] of NEW_EDGE_PAIRS) {
    if (!got.has(`${f}->${t}`)) throw new Error(`thiếu cạnh mới ${f}->${t}`);
  }
  for (const [f, t] of CHAPTER_EDGE_PAIRS) {
    if (!got.has(`${f}->${t}`)) throw new Error(`thiếu cạnh chương ${f}->${t}`);
  }
  const newEdge = echoes.find((e) => e.from === 'heat-box' && e.to === 'hot-meal-route');
  if (newEdge && (newEdge.fromQuestId !== 'q09' || newEdge.toQuestId !== 'q10')) {
    throw new Error(`cạnh mới phải q09->q10, nhận ${newEdge.fromQuestId}->${newEdge.toQuestId}`);
  }
  const chapterEdge = echoes.find((e) => e.from === 'an-labels' && e.to === 'repair-pin');
  if (chapterEdge && (chapterEdge.fromQuestId !== 'q11' || chapterEdge.toQuestId !== 'q12')) {
    throw new Error(`cạnh chương phải q11->q12, nhận ${chapterEdge.fromQuestId}->${chapterEdge.toQuestId}`);
  }
});

if (!isFnBuild) {
  fails.push('PHA C (C5–C13) — bị chặn: buildCareerWorkbench chưa được export dạng hàm');
} else {
  // Trần archive theo hợp đồng hiện tại = 16 slot thô; capacity cầu quyết từ kit thật
  // (track 16 slot, chỉ hiện đúng số dấu ấn ĐÃ TỰ làm được qua setArchive).
  const archiveCapacity = (kit) => (Array.isArray(kit.archiveSlots) ? kit.archiveSlots.length : 0);
  const freshOk = (family) => {
    const kit = quietBuild(family);
    try {
      const slots = kit.archiveSlots;
      if (!Array.isArray(slots) || slots.length !== 16) throw new Error(`archive có ${slots && slots.length} slot, mong 16 slot thô`);
      const shown = slots.map((s, i) => (s.group.visible ? i : null)).filter((v) => v !== null);
      if (shown.length) throw new Error(`mới dựng mà có slot đang hiện: ${shown.join(', ')}`);
      const marked = slots.map((s, i) => (slotKey(s) ? `${i}=${slotKey(s)}` : null)).filter(Boolean);
      if (marked.length) throw new Error(`mới dựng mà đã có khóa: ${marked.join(', ')}`);
    } finally { kit.dispose(); }
  };
  check('C5 kitchen dựng mới: 16 slot archive thô, chưa có dấu ấn nào (ẩn hết, không khóa)', () => freshOk('kitchen'));
  check('C6 delivery dựng mới: 16 slot archive thô, chưa có dấu ấn nào (ẩn hết, không khóa)', () => freshOk('delivery'));
  check('C6b joinery dựng mới: 16 slot archive thô, chưa có dấu ấn nào (ẩn hết, không khóa)', () => freshOk('joinery'));

  const kitchenEntries = isFnProject ? archiveEntries(allMastered(), 'kitchen') : [];
  const deliveryEntries = isFnProject ? archiveEntries(allMastered(), 'delivery') : [];
  const joineryEntries = isFnProject ? archiveEntries(allMastered(), 'joinery') : [];
  const kindCount = (entries, kind) => entries.filter((item) => item.kind === kind).length;
  const matchDerived = (family, entries) => {
    const d = derivedArchive(family);
    if (entries.length !== d.total) {
      throw new Error(`nhận ${entries.length} dấu ấn, registry+edges quyết ${d.total} (${d.outcomes} outcome + ${d.echoes} echo): ${entries.map((e) => e.key).join(', ')}`);
    }
    if (kindCount(entries, 'outcome') !== d.outcomes) throw new Error(`outcome ${kindCount(entries, 'outcome')}, registry quyết ${d.outcomes}`);
    if (kindCount(entries, 'echo') !== d.echoes) throw new Error(`echo ${kindCount(entries, 'echo')}, registry quyết ${d.echoes}`);
    if (!entries.every((item) => typeof item.key === 'string' && item.key && typeof item.title === 'string' && item.title)) {
      throw new Error('có entry thiếu key hoặc title');
    }
  };
  check('C7 kitchen round-trip cắt đúng số dấu ấn cầu quyết registry+edges (outcome + echo rơi vào kitchen)', () => {
    if (!isFnProject) throw new Error('projectWorld chưa là hàm');
    matchDerived('kitchen', kitchenEntries);
  });
  check('C8 delivery round-trip cắt đúng số dấu ấn cầu quyết registry+edges (outcome + echo rơi vào delivery)', () => {
    if (!isFnProject) throw new Error('projectWorld chưa là hàm');
    matchDerived('delivery', deliveryEntries);
  });
  check('C8b joinery round-trip cắt đúng số dấu ấn cầu quyết registry+edges (outcome + echo rơi vào joinery)', () => {
    if (!isFnProject) throw new Error('projectWorld chưa là hàm');
    matchDerived('joinery', joineryEntries);
  });
  check('C8c mọi family trong registry: số dấu ấn round-trip khớp đúng cầu quyết registry+edges', () => {
    if (!isFnProject) throw new Error('projectWorld chưa là hàm');
    const families = registryFamilies();
    if (!families.length) throw new Error('registry không mang family nào');
    for (const family of families) {
      const d = derivedArchive(family);
      const got = archiveEntries(allMastered(), family);
      if (got.length !== d.total) throw new Error(`${family}: nhận ${got.length}, registry+edges quyết ${d.total} (${d.outcomes}+${d.echoes})`);
    }
  });

  const setOk = (family, entries) => {
    const kit = quietBuild(family);
    try {
      kit.setArchive(entries);
      const shown = kit.archiveSlots.map((s, i) => (s.group.visible ? i : null)).filter((v) => v !== null);
      if (shown.length !== entries.length) throw new Error(`set ${entries.length} entries mà ${shown.length} slot hiện (${shown.join(', ')})`);
      const wrong = [];
      kit.archiveSlots.forEach((slot, i) => {
        const want = i < entries.length ? entries[i].key : null;
        const got = slotKey(slot);
        if (got !== want) wrong.push(want === null ? `slot ${i}: thừa khóa ${got}` : `slot ${i}: ${got === null ? 'thiếu' : got} / mong ${want}`);
      });
      if (wrong.length) throw new Error(`careerOutcomeKey sai — ${wrong.join('; ')}`);
      const echoIdx = entries.findIndex((item) => item.kind === 'echo');
      if (echoIdx >= 0 && !kit.archiveSlots[echoIdx].group.visible) throw new Error(`echo record ở slot ${echoIdx} không được hiện`);
    } finally { kit.dispose(); }
  };
  check('C9 kitchen setArchive: đúng số slot hiện theo thứ tự + mỗi slot mang đúng careerOutcomeKey', () => {
    if (!kitchenEntries.length) throw new Error('không cắt được entries từ projectWorld');
    setOk('kitchen', kitchenEntries);
  });
  check('C10 delivery setArchive: đúng số slot hiện theo thứ tự + mỗi slot mang đúng careerOutcomeKey', () => {
    if (!deliveryEntries.length) throw new Error('không cắt được entries từ projectWorld');
    setOk('delivery', deliveryEntries);
  });
  check('C10b joinery setArchive: đúng số slot hiện theo thứ tự + mỗi slot mang đúng careerOutcomeKey', () => {
    if (!joineryEntries.length) throw new Error('không cắt được entries từ projectWorld');
    setOk('joinery', joineryEntries);
  });

  check('C11 clear: kitchen & joinery & delivery setArchive([]) sau khi đóng dấu -> ẩn hết, không còn khóa nào', () => {
    for (const family of ['kitchen', 'joinery', 'delivery']) {
      const kit = quietBuild(family);
      try {
        kit.setArchive(archiveEntries(allMastered(), family));
        kit.setArchive([]);
        const shown = kit.archiveSlots.map((s, i) => (s.group.visible ? i : null)).filter((v) => v !== null);
        if (shown.length) throw new Error(`${family}: sau clear còn slot hiện ${shown.join(', ')}`);
        const marked = kit.archiveSlots.map((s, i) => (slotKey(s) ? `${i}=${slotKey(s)}` : null)).filter(Boolean);
        if (marked.length) throw new Error(`${family}: sau clear còn khóa ${marked.join(', ')}`);
      } finally { kit.dispose(); }
    }
  });

  check('C12 trần 16 slot: (capacity+2) entries chỉ đúng capacity slot đầu được đóng dấu khóa, phần thừa bị bỏ', () => {
    const kit = quietBuild('kitchen');
    try {
      const cap = archiveCapacity(kit);
      if (cap !== 16) throw new Error(`capacity cầu quyết từ kit phải là 16, nhận ${cap}`);
      const entries = Array.from({ length: cap + 2 }, (_, i) => ({ key: `synthetic-${i}`, title: `Dấu ${i}`, detail: '', kind: 'outcome' }));
      kit.setArchive(entries);
      const shown = kit.archiveSlots.map((s, i) => (s.group.visible ? i : null)).filter((v) => v !== null);
      if (shown.length !== cap) throw new Error(`nhận ${shown.length} slot hiện, mong đúng ${cap} (track ${cap + 2} entries nhưng chỉ hiện dấu ấn earned)`);
      kit.archiveSlots.forEach((slot, i) => {
        if (!slot.group.visible) return;
        const got = slotKey(slot);
        if (got !== `synthetic-${i}`) throw new Error(`slot ${i}: ${got === null ? 'thiếu' : got} / mong synthetic-${i}`);
      });
    } finally { kit.dispose(); }
  });

  check('C13 trần 16 slot đủ cho nội dung thật: cầu quyết registry+edges của từng family đều <= capacity kit', () => {
    const cap = archiveCapacity(quietBuild('kitchen'));
    for (const family of registryFamilies()) {
      const d = derivedArchive(family);
      if (d.total > cap) throw new Error(`${family}: cần ${d.total} dấu ấn (${d.outcomes}+${d.echoes}) > ${cap} slot archive`);
    }
  });
}

function assertNoThrow(fn) {
  try { fn(); } catch (err) { throw new Error(`ném lỗi: ${err.message}`); }
}

// ================= tổng kết =================
if (fails.length) {
  for (const f of fails) console.log(`DO  ${f}`);
  try {
    console.log(`probe: exports khop ten = ${Object.keys(content).filter(k => /WORLD|project|routeAccess/i.test(k)).join(', ') || '(khong co)'}`);
    if (typeof projectWorld === 'function') {
      console.log(`probe: projectWorld({}) = ${JSON.stringify(projectWorld({}))?.slice(0, 400)}`);
    }
  } catch (err) { console.log(`probe loi: ${err.message}`); }
}
for (const p of pendings) console.log(`PENDING  ${p}`);
const blockedTags = ['PHASE B', 'PHA C'].filter((tag) => fails.some((f) => f.startsWith(tag)));
const blockedNote = blockedTags.length ? ` (${blockedTags.join(', ')} bi chan)` : '';
console.log(`career-world — ${pass}/${pass + fails.length} kiem tra dat, ${pendings.length} pending${blockedNote}.`);
if (fails.length) process.exitCode = 1;
