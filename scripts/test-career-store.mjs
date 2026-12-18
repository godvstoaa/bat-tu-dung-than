// ============================================================================
//  TEST CAREER-STORE — store lưu cục bộ + profile mapper "Chân Nghề".
//  Spec: docs/designs/CAREER-IMPLEMENTATION-CONTRACT.md (Store/profile) +
//        docs/designs/CAREER-QUEST-EXECUTION.md ("Dữ liệu/quota/ghi đĩa/xung đột revision thuộc store").
//  Phạm vi (test-writer, chỉ sửa file test — KHÔNG vá implementation):
//    · createCareerStore với storage GIẢ trong bộ nhớ: absent load → canonical, KHÔNG tự ghi đĩa;
//      commit validate trước, ĐÚNG 1 lần setItem; revision phải đúng current+1; lỗi ghi không mutate
//      in-memory lẫn đĩa; onChange là tín hiệu sức khỏe (được bắn khi lỗi) — cấm là TIẾN TRÌNH ẢO qua read().
//    · đĩa hỏng/future_version: quarantine đọc-only, nguồn giữ nguyên văn, exportText nguyên văn.
//    · stale: khi còn pending chưa commit, retry KHÔNG được lặng lẽ đổi chân checkpoint
//      (no silent clobber) — candidate phải còn nguyên để caller tự quyết; hồi phục qua store mới.
//    · profileId: chỉ nhận safeID (bắt đầu chữ-số, [A-Za-z0-9_.:@-], ≤128 — dấu ':' được phép);
//      id lạ bị TỪ CHỐI chứ không biến đổi mất dữ liệu.
//    · careerProfile: đúng 4 khóa, hourStatus trung thực, không lộ birth, profileId ổn định không
//      suy từ ngày sinh, safeID.
//  Chạy: node scripts/test-career-store.mjs  (khuôn counter của test-game-save-health.mjs)
// ============================================================================
import assert from 'node:assert/strict';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('✓', name); }
  catch (e) { failed++; console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
};

let STORE = null, PROFILE = null, CORE = null, CONTENT = null;
const missing = [];
try { STORE = await import('../src/game/career/store.js'); } catch (e) { missing.push('store.js (' + (e.code || e.message) + ')'); }
try { PROFILE = await import('../src/game/career/profile.js'); } catch (e) { missing.push('profile.js (' + (e.code || e.message) + ')'); }
try { CORE = await import('../src/game/career/core.js'); } catch (e) { missing.push('core.js (' + (e.code || e.message) + ')'); }
try { CONTENT = await import('../src/game/career/content.js'); } catch (e) { missing.push('content.js (' + (e.code || e.message) + ')'); }
const needStore = () => {
  if (!STORE || typeof STORE.createCareerStore !== 'function') throw new Error('RED — src/game/career/store.js chưa export createCareerStore ' + missing.join(' | '));
  return STORE;
};
const needProfile = () => {
  if (!PROFILE || typeof PROFILE.careerProfile !== 'function') throw new Error('RED — src/game/career/profile.js chưa export careerProfile ' + missing.join(' | '));
  return PROFILE;
};
/** state hợp lệ ĐẦY ĐỦ (completed + mastery + methods + artifacts) dựng bằng reducer thật —
 *  không bịa tay: validateCareerState yêu cầu methods/artifacts khớp căn cứ trong completed. */
function playQuestToCompletion(questId, routeId, assist = false) {
  if (!CORE || !CONTENT) throw new Error('RED — cần core.js+content.js để dựng state hợp lệ: ' + missing.join(' | '));
  const quest = CONTENT.questById(questId);
  const route = quest.routes.find((r) => r.id === routeId);
  let s = CORE.newCareerState();
  let r = CORE.startQuest(s, questId, routeId);
  if (!r.ok) throw new Error('không dựng được state: startQuest ' + questId + '/' + routeId + ' — ' + JSON.stringify({ err: r.err, message: r.message }));
  s = r.state;
  let guard = 0;
  while (CORE.currentStep(s) && guard++ < route.steps.length + 3) {
    if (assist) { s = CORE.assistQuest(s).state; continue; }
    for (const opt of CORE.currentStep(s).solution) {
      r = CORE.chooseAction(s, opt);
      if (!r.ok) throw new Error('không dựng được state: chooseAction ' + opt + ' — ' + JSON.stringify({ err: r.err, message: r.message }));
      s = r.state;
    }
  }
  return s;
}

// Canonical state — hợp đồng Store/Core dùng chung; chỉ được "bịa" revision khi KHÔNG có tiến trình
const CANON = { v: 1, revision: 0, completed: {}, methods: [], artifacts: [], active: null, last: null };
const METHODS = ['dinh-muc', 'thu-mau', 'dong-nghe', 'hieu-nguoi-dung', 'so-tay', 'day-chuyen', 'du-phong', 'doi-chieu'];
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$/; // contract: bounded sanitized ID, ':' được phép
const KEY_PREFIX = 'huyenquan:career-local:v1:';
const EXTERNAL_KEYS = ['huyenquan:v1', 'hq-econ-v1']; // partition của state chính + kinh tế — CẤM ghi

const clone = (x) => JSON.parse(JSON.stringify(x));
const isStr = (x) => typeof x === 'string' && x.length > 0;

function memStorage(seed) {
  const m = new Map(Object.entries(seed || {}));
  let fail = false;
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { if (fail) throw new Error('QuotaExceededError: đĩa đầy'); m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    set fail(v) { fail = v; },
    keys: () => [...m.keys()],
    raw: (k) => (m.has(k) ? m.get(k) : null),
  };
}
function spySetItem(storage, targetKey) {
  const orig = storage.setItem.bind(storage);
  let n = 0;
  storage.setItem = (k, v) => { if (k === targetKey) n++; return orig(k, v); };
  return { count: () => n };
}
const deepFreeze = (o) => { for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v); } return Object.freeze(o); };
const MONEY_KEY = /(xu|coin|money|currency|wallet|balance|gold|cash|price|salary|wage|sodu|vitien|tien)/i;
function walkKeysNoMoney(obj, path, depth = 0) {
  if (obj === null || typeof obj !== 'object' || depth > 12) return;
  for (const k of Object.keys(obj)) {
    assert.ok(!MONEY_KEY.test(k), `money key "${k}" tại ${path}.${k} — career local narrative, không nghiệp vụ tiền`);
    walkKeysNoMoney(obj[k], path + '.' + k, depth + 1);
  }
}
/** state main giả cho careerProfile — player.birth đúng shape chartSource đọc (y,m,d,h,mi,gender,hourUnknown) */
const fakeMainState = (over = {}) => ({
  v: 1,
  player: { pid: 'pid-demo-an', birth: { y: 1990, m: 3, d: 4, h: 14, mi: 30, gender: 'nam' } },
  profiles: [{ id: 'prof-an', label: 'An', y: 1990, m: 3, d: 4, h: 14, mi: 30, gender: 'nam' }],
  ...over,
});

// ===========================================================================
//  1) KEY — partition riêng; CHỈ safeID, id lạ bị TỪ CHỐI (không biến đổi mất dữ liệu)
// ===========================================================================

test('store.key: safeID (kể cả dấu ":") → huyenquan:career-local:v1:<encodeURIComponent(id)>', () => {
  const S = needStore();
  for (const pid of ['an', 'player-42', 'pid:demo', 'A.1_2:3', 'x'.repeat(128)]) {
    assert.match(pid, SAFE_ID, `tiền đề: "${pid.slice(0, 20)}…" phải là safeID theo hợp đồng`);
    const store = S.createCareerStore({ storage: memStorage(), profileId: pid });
    assert.equal(store.key, KEY_PREFIX + encodeURIComponent(pid), `key sai cho safeID "${pid.slice(0, 20)}"`);
    assert.equal(store.status.blocked, false, `safeID hợp lệ không được bị chặn ("${pid.slice(0, 20)}")`);
    store.dispose();
  }
});

test('store: profileId KHÔNG an toàn → TỪ CHỐI (key null + blocked), không tự biến đổi mất dữ liệu', () => {
  const S = needStore();
  for (const bad of ['Nguyễn Văn A', 'a b/c?d', '', '.dot-dot', '-dash', 42, null, 'x'.repeat(129)]) {
    const store = S.createCareerStore({ storage: memStorage(), profileId: bad });
    assert.equal(store.key, null, `profileId không an toàn (${JSON.stringify(String(bad)).slice(0, 24)}) phải cho key null`);
    assert.equal(store.status.blocked, true, 'phải blocked khi không có định danh an toàn');
    assert.ok(isStr(store.status.reason), `phải có lý do chặn — ${JSON.stringify(store.status.reason)}`);
    let s;
    try { s = store.load(); } catch (e) { assert.fail('load với id không an toàn không được ném: ' + e.message); }
    assert.equal(s, null, 'không có định danh an toàn thì không trả state như thể có thật');
    assert.equal(store.commit({ ...clone(CANON), revision: 1 }), false, 'commit phải false khi id không an toàn');
    store.dispose();
  }
});

test('store.status: shape đúng {blocked,reason,failed}, khởi tạo sạch', () => {
  const S = needStore();
  const store = S.createCareerStore({ storage: memStorage(), profileId: 'an' });
  const st = store.status;
  assert.deepEqual(Object.keys(st).sort(), ['blocked', 'failed', 'reason'], `status phải đúng 3 khóa — ${JSON.stringify(Object.keys(st))}`);
  assert.equal(st.blocked, false, 'mới tạo chưa blocked');
  assert.equal(st.failed, false, 'mới tạo chưa failed');
  assert.ok(!st.reason, `reason phải falsy khi sạch — ${JSON.stringify(st.reason)}`);
  store.dispose();
});

// ===========================================================================
//  2) ABSENT LOAD / COMMIT roundtrip
// ===========================================================================

test('absent load: storage trống → canonical new state, KHÔNG tự ghi đĩa, không blocked', () => {
  const S = needStore();
  const storage = memStorage();
  const store = S.createCareerStore({ storage, profileId: 'an' });
  const s = store.load();
  assert.deepEqual(s, CANON, `state khi thiếu dữ liệu phải canonical — nhận ${JSON.stringify(s)}`);
  assert.equal(store.status.blocked, false);
  assert.equal(store.status.failed, false);
  assert.equal(storage.raw(store.key), null, 'load/retry KHÔNG được tự tạo checkpoint trên đĩa (chỉ commit mới ghi)');
  store.dispose();
});

test('absent read: read() trước load() trên storage trống cũng trả state hợp lệ, không ghi đĩa', () => {
  const S = needStore();
  const storage = memStorage();
  const store = S.createCareerStore({ storage, profileId: 'an' });
  assert.deepEqual(store.read(), CANON);
  assert.equal(storage.raw(store.key), null, 'read() không được mint dữ liệu');
  store.dispose();
});

test('load blob hợp lệ trên đĩa: trả đúng state (kèm tiến trình mastery thật từ reducer)', () => {
  const S = needStore();
  const played = playQuestToCompletion('q01', 'a'); // state đầy đủ: completed/mastery/methods/artifacts
  const storage = memStorage({ [KEY_PREFIX + 'an']: JSON.stringify(played) });
  const store = S.createCareerStore({ storage, profileId: 'an' });
  const s = store.load();
  assert.equal(store.status.blocked, false, 'state dựng bằng reducer thật phải validate qua được');
  assert.deepEqual(s, JSON.parse(JSON.stringify(played)), 'load phải trả nguyên trạng thái đã lưu');
  assert.ok(s.methods.includes('dinh-muc') || s.methods.length > 0, 'mastery qua đĩa phải còn');
  assert.deepEqual(store.read(), s, 'read() phải khớp load()');
  store.dispose();
});

test('commit: true, validate xong ĐÚNG 1 lần setItem, đĩa + read() khớp, onChange bắn', () => {
  const S = needStore();
  const storage = memStorage();
  const fired = [];
  const store = S.createCareerStore({ storage, profileId: 'an', onChange: (x) => fired.push(x) });
  store.load();
  const spy = spySetItem(storage, store.key);
  const next = { ...clone(CANON), revision: 1 }; // hợp lệ: chỉ revision tiến, chưa có tiến trình
  assert.equal(store.commit(next), true, 'commit hợp lệ phải true');
  assert.equal(spy.count(), 1, `commit phải ĐÚNG 1 lần setItem — đang ${spy.count()}`);
  assert.deepEqual(JSON.parse(storage.raw(store.key)), next, 'đĩa phải chứa đúng state vừa commit');
  assert.deepEqual(store.read(), next, 'in-memory phải cập nhật sau thành công');
  assert.ok(fired.length >= 1, 'onChange phải bắn khi commit thành công');
  store.dispose();
});

test('commit: revision phải đúng current+1 — nhảy cóc → false, đĩa không đổi', () => {
  const S = needStore();
  const storage = memStorage();
  const store = S.createCareerStore({ storage, profileId: 'an' });
  store.load();
  assert.equal(store.commit({ ...clone(CANON), revision: 5 }), false, 'rev nhảy từ 0 lên 5 phải bị chặn (checkpoint tuần tự)');
  assert.equal(storage.raw(store.key), null, 'commit bị chặn không được ghi đĩa');
  store.dispose();
});

test('commit: next bất hợp lệ (v:2 tương lai) → false, KHÔNG ghi đĩa, không ném', () => {
  const S = needStore();
  const storage = memStorage();
  const store = S.createCareerStore({ storage, profileId: 'an' });
  store.load();
  const before = storage.raw(store.key);
  const spy = spySetItem(storage, store.key);
  let r;
  try { r = store.commit({ ...clone(CANON), v: 2 }); } catch (e) { assert.fail('commit invalid không được ném: ' + e.message); }
  assert.equal(r, false, 'commit state tương lai phải false');
  assert.equal(spy.count(), 0, 'validate fail → KHÔNG được chạm setItem');
  assert.equal(storage.raw(store.key), before, 'đĩa không đổi');
  assert.equal(store.status.failed, true, 'commit fail phải report failed');
  assert.deepEqual(store.read(), CANON, 'read() sau commit fail vẫn là tiến trình cũ — KHÔNG tiến trình ảo');
  store.dispose();
});

// ===========================================================================
//  3) WRITE FAILURE — lỗi đĩa không mutate in-memory lẫn đĩa; onChange là tín hiệu SỨC KHỎE
// ===========================================================================

test('write failure: setItem ném → commit false, in-memory + đĩa nguyên, không tiến trình ảo qua read()', () => {
  const S = needStore();
  const storage = memStorage();
  const store = S.createCareerStore({ storage, profileId: 'an' });
  store.load();
  const good = { ...clone(CANON), revision: 1 };
  assert.equal(store.commit(good), true, 'tiền đề: commit đầu thành công');
  const diskBefore = storage.raw(store.key);
  const readBefore = clone(store.read());
  storage.fail = true;
  let r;
  try { r = store.commit({ ...clone(CANON), revision: 2 }); } catch (e) { assert.fail('commit khi đĩa lỗi KHÔNG được ném ra ngoài: ' + e.message); }
  assert.equal(r, false, 'ghi lỗi phải trả false — KHÔNG báo thành công ảo');
  assert.deepEqual(store.read(), readBefore, 'in-memory chỉ cập nhật SAU khi ghi thành công — lỗi thì giữ cũ');
  assert.equal(storage.raw(store.key), diskBefore, 'đĩa phải nguyên vẹn khi ghi lỗi');
  assert.equal(store.status.failed, true, 'status.failed phải bật sau lỗi ghi');
  storage.fail = false;
  assert.equal(store.commit({ ...clone(CANON), revision: 2 }), true, 'đĩa khỏe lại → commit lại được');
  store.dispose();
});

test('onChange khi lỗi: được phép bắn TÍN HIỆU SỨC KHỎE, nhưng không được giả thành công — read() không đổi', () => {
  const S = needStore();
  const storage = memStorage();
  const fired = [];
  const store = S.createCareerStore({ storage, profileId: 'an', onChange: (st, health) => fired.push({ st, health }) });
  store.load();
  fired.length = 0; // bỏ qua thông báo của load — chỉ soi thông báo của lần commit lỗi
  storage.fail = true;
  store.commit({ ...clone(CANON), revision: 1 });
  assert.ok(fired.length >= 1, 'commit lỗi phải thông báo cho observer (tín hiệu sức khỏe)');
  for (const f of fired) {
    const h = f.health || {};
    assert.ok(h.failed === true || h.blocked === true,
      `onChange trong lần commit lỗi phải mang tín hiệu lỗi, không được tỏ ra thành công — ${JSON.stringify(h)}`);
    assert.deepEqual(f.st, CANON, 'state trong thông báo phải là tiến trình thật (chưa có gì mới được ghi)');
  }
  assert.deepEqual(store.read(), CANON, 'tiến trình thật sự không đổi khi commit lỗi (không progress ảo)');
  assert.equal(store.status.failed, true, 'status phải phản ánh lỗi');
  store.dispose();
});

test('không truyền onChange: mặc định no-op — mọi thao tác không ném', () => {
  const S = needStore();
  const store = S.createCareerStore({ storage: memStorage(), profileId: 'an' });
  store.load();
  assert.equal(store.commit({ ...clone(CANON), revision: 1 }), true);
  assert.equal(store.retry(), true);
  assert.equal(typeof store.exportText(), 'string', 'exportText trả chuỗi');
  store.dispose();
});

// ===========================================================================
//  4) ĐĨA HỎNG — quarantine đọc-only, exportText nguyên văn, retry hồi phục
// ===========================================================================

test('đĩa JSON vỡ: load không ném, blocked, nguồn GIỮ NGUYÊN, exportText nguyên văn nguồn hỏng', () => {
  const S = needStore();
  const broken = '{ "v": 1, "revision": 0,, mẹo đục đĩa }';
  const storage = memStorage({ [KEY_PREFIX + 'an']: broken });
  const store = S.createCareerStore({ storage, profileId: 'an' });
  let s;
  try { s = store.load(); } catch (e) { assert.fail('load gặp đĩa vỡ không được ném: ' + e.message); }
  assert.equal(store.status.blocked, true, 'đĩa vỡ phải blocked');
  assert.ok(isStr(store.status.reason), `phải có reason — ${JSON.stringify(store.status.reason)}`);
  assert.equal(storage.raw(store.key), broken, 'blocked KHÔNG được ghi đè nguồn hỏng (quarantine đọc-only)');
  assert.equal(store.exportText(), broken, 'exportText phải giữ NGUYÊN VĂN nguồn hỏng để người chơi cứu dữ liệu');
  assert.equal(store.retry(), false, 'đĩa vẫn hỏng → retry phải false');
  assert.equal(storage.raw(store.key), broken, 'retry fail vẫn không đè nguồn');
  store.dispose();
});

test('đĩa JSON hợp lệ nhưng validate fail (thiếu trường) → blocked err corrupt, nguồn giữ nguyên', () => {
  const S = needStore();
  const junkState = JSON.stringify({ v: 1, revision: 0, methods: [] }); // thiếu completed/artifacts/active/last
  const storage = memStorage({ [KEY_PREFIX + 'an']: junkState });
  const store = S.createCareerStore({ storage, profileId: 'an' });
  store.load();
  assert.equal(store.status.blocked, true);
  assert.equal(store.status.reason, 'corrupt', `reason phải mirror err validate 'corrupt' — nhận ${JSON.stringify(store.status.reason)}`);
  assert.equal(storage.raw(store.key), junkState, 'nguồn hỏng phải được giữ (không tự vá lặng lẽ)');
  assert.equal(store.exportText(), junkState, 'exportText giữ nguyên nguồn');
  store.dispose();
});

test('đĩa future_version (v:2): blocked đúng mã, nguồn không đè, retry hồi phục khi đĩa sửa', () => {
  const S = needStore();
  const future = JSON.stringify({ ...clone(CANON), v: 2 });
  const storage = memStorage({ [KEY_PREFIX + 'an']: future });
  const store = S.createCareerStore({ storage, profileId: 'an' });
  store.load();
  assert.equal(store.status.blocked, true, 'state mới hơn app phải block');
  assert.equal(store.status.reason, 'future_version', `reason phải 'future_version' — nhận ${JSON.stringify(store.status.reason)}`);
  assert.equal(storage.raw(store.key), future, 'tuyệt đối không ghi đè dữ liệu của bản mới hơn');
  assert.equal(store.exportText(), future, 'exportText giữ nguyên blob tương lai');
  assert.equal(store.retry(), false, 'đĩa chưa đổi → retry false');
  storage.setItem(store.key, JSON.stringify(clone(CANON))); // người chơi cài bản mới / dữ liệu sửa lại
  assert.equal(store.retry(), true, 'đĩa sửa xong → retry true');
  assert.deepEqual(store.read(), CANON, 'retry nạp đúng state mới');
  assert.equal(store.status.blocked, false, 'hết blocked sau khi hồi phục');
  store.dispose();
});

// ===========================================================================
//  5) STALE REVISION — pending phải được bảo toàn, KHÔNG clobber lặng lẽ
// ===========================================================================

test('stale: đĩa bị ghi rev mới hơn khi còn pending → commit false, GIỮ candidate + đĩa bản ngoài', () => {
  const S = needStore();
  const storage = memStorage();
  const store = S.createCareerStore({ storage, profileId: 'an' });
  store.load(); // rev 0
  assert.equal(store.commit({ ...clone(CANON), revision: 1 }), true);
  const external = { ...clone(CANON), revision: 7 };
  storage.setItem(store.key, JSON.stringify(external)); // thiết bị/cửa sổ khác ghi đè
  const candidate = { ...clone(CANON), revision: 2 };
  let r;
  try { r = store.commit(candidate); } catch (e) { assert.fail('stale commit không được ném: ' + e.message); }
  assert.equal(r, false, 'rev của mình cũ hơn đĩa → commit phải false');
  assert.deepEqual(JSON.parse(storage.raw(store.key)), external, 'đĩa phải GIỮ nguyên bản của người ghi sau');
  assert.equal(store.status.blocked, true, 'xung đột revision phải lộ ra status');
  assert.ok(isStr(store.status.reason), `phải có lý do — ${JSON.stringify(store.status.reason)}`);
  assert.deepEqual(store.read(), { ...clone(CANON), revision: 1 }, 'checkpoint của mình (rev1) không bị thay chân bởi bản ngoài');
  assert.equal(store.exportText(), JSON.stringify(candidate), 'candidate chưa commit phải còn nguyên trong export (caller tự quyết)');
  store.dispose();
});

test('stale recovery: retry KHÔNG clobber pending (trả false); store mới nạp bản đĩa rồi commit tiếp được', () => {
  const S = needStore();
  const storage = memStorage();
  const first = S.createCareerStore({ storage, profileId: 'an' });
  first.load();
  first.commit({ ...clone(CANON), revision: 1 });
  const external = { ...clone(CANON), revision: 7 };
  storage.setItem(first.key, JSON.stringify(external));
  const candidate = { ...clone(CANON), revision: 2 };
  first.commit(candidate); // bị chặn — pending giữ lại trong first
  // retry trên store CÒN pending: không được lặng lẽ đổi sang bản đĩa (no silent clobber)
  assert.equal(first.retry(), false, 'retry khi còn pending xung đột phải false — không đổi chân checkpoint sau lưng UI');
  assert.equal(first.exportText(), JSON.stringify(candidate), 'candidate vẫn export được sau retry bị chặn');
  assert.deepEqual(JSON.parse(storage.raw(first.key)), external, 'đĩa vẫn là bản ngoài — không ai ghi đè');
  // hồi phục hợp lệ: caller CHỦ ĐỘNG bỏ store cũ (pending được từ bỏ tường minh), store mới đọc đĩa
  const second = S.createCareerStore({ storage, profileId: 'an' });
  const loaded = second.load();
  assert.deepEqual(loaded, external, 'store mới phải nạp đúng bản mới nhất trên đĩa');
  assert.equal(second.status.blocked, false, 'store mới không blocked');
  const next = { ...clone(external), revision: 8 };
  assert.equal(second.commit(next), true, 'đồng bộ với bản đĩa xong → commit được');
  assert.deepEqual(JSON.parse(storage.raw(second.key)), next, 'đĩa nhận bản mới');
  first.dispose(); second.dispose();
});

// ===========================================================================
//  6) PROFILE ISOLATION + PARTITION RIÊNG
// ===========================================================================

test('profile isolation: hai profile hai key — commit của A không lộ sang B', () => {
  const S = needStore();
  const storage = memStorage();
  const a = S.createCareerStore({ storage, profileId: 'an' });
  const b = S.createCareerStore({ storage, profileId: 'binh' });
  assert.notEqual(a.key, b.key, 'hai profile phải hai key khác nhau');
  assert.equal(b.key, KEY_PREFIX + encodeURIComponent('binh'));
  a.load();
  const stateA = { ...clone(CANON), revision: 1 };
  assert.equal(a.commit(stateA), true);
  assert.deepEqual(b.read(), CANON, 'B không được thấy state của A');
  assert.equal(storage.raw(b.key), null, 'chưa commit thì key của B phải còn trống');
  b.load();
  b.commit({ ...clone(CANON), revision: 1 });
  assert.deepEqual(a.read(), stateA, 'commit của B không được đụng A');
  a.dispose(); b.dispose();
});

test('partition riêng: load/commit/retry/export/dispose KHÔNG đụng huyenquan:v1 lẫn hq-econ-v1, không sinh key lạ', () => {
  const S = needStore();
  const sentinelState = '{"v":1,"player":{"pid":"p"},"sentinel":true}';
  const sentinelEcon = '{"ledger":true}';
  const storage = memStorage({ 'huyenquan:v1': sentinelState, 'hq-econ-v1': sentinelEcon, 'key-co-san': 'x' });
  const keysBefore = new Set(storage.keys());
  const store = S.createCareerStore({ storage, profileId: 'an' });
  store.load();
  store.commit({ ...clone(CANON), revision: 1 });
  store.commit({ ...clone(CANON), revision: 2 });
  store.retry();
  store.exportText();
  store.dispose();
  assert.equal(storage.raw('huyenquan:v1'), sentinelState, 'CẤM ghi đè huyenquan:v1 (state chính)');
  assert.equal(storage.raw('hq-econ-v1'), sentinelEcon, 'CẤM ghi đè hq-econ-v1 (kinh tế)');
  assert.equal(storage.raw('key-co-san'), 'x', 'key có sẵn phải nguyên');
  for (const k of storage.keys()) {
    assert.ok(keysBefore.has(k) || k === store.key, `store sinh key lạ "${k}" — career phải partition riêng, không đụng state/cloud/econ`);
  }
});

test('dispose: không ném; sau dispose commit false nhưng dữ liệu vẫn export được', () => {
  const S = needStore();
  const storage = memStorage();
  const store = S.createCareerStore({ storage, profileId: 'an' });
  store.load();
  store.commit({ ...clone(CANON), revision: 1 });
  const diskBefore = storage.raw(store.key);
  store.dispose();
  assert.equal(store.status.blocked, true, 'dispose phải khóa ghi thêm');
  assert.equal(store.commit({ ...clone(CANON), revision: 2 }), false, 'commit sau dispose phải false');
  assert.equal(storage.raw(store.key), diskBefore, 'dispose không được xóa/đụng đĩa');
  assert.equal(typeof store.exportText(), 'string', 'dữ liệu vẫn export được sau dispose');
  store.dispose(); // dispose hai lần vẫn ổn
});

test('hygiene tiền: không money key trong state đọc ra, status, key lưu', () => {
  const S = needStore();
  const storage = memStorage();
  const store = S.createCareerStore({ storage, profileId: 'an' });
  store.load();
  store.commit({ ...clone(CANON), revision: 1 });
  walkKeysNoMoney(store.read(), 'read()');
  walkKeysNoMoney(store.status, 'status');
  assert.ok(!MONEY_KEY.test(store.key), 'storage key không được chứa money key');
  store.dispose();
});

// ===========================================================================
//  7) CAREER PROFILE — mapper phương pháp theo lá số, trung thực về dữ liệu thiếu
// ===========================================================================

test('careerProfile: đúng 4 khóa hợp đồng {profileId,suggestedMethods,reason,hourStatus}', () => {
  const P = needProfile();
  const p = P.careerProfile(fakeMainState());
  assert.ok(p && typeof p === 'object', 'careerProfile phải trả object');
  assert.deepEqual(Object.keys(p).sort(), ['hourStatus', 'profileId', 'reason', 'suggestedMethods'],
    `phải đúng 4 khóa hợp đồng — nhận ${JSON.stringify(Object.keys(p))}`);
});

test('careerProfile: suggestedMethods ⊆ 8 method core, không trùng; profileId là safeID', () => {
  const P = needProfile();
  const p = P.careerProfile(fakeMainState());
  assert.ok(isStr(p.profileId), 'profileId non-empty string');
  assert.match(p.profileId, SAFE_ID, `profileId phải là safeID (alnum đầu, ≤128, ':' được phép) — ${JSON.stringify(p.profileId)}`);
  assert.ok(Array.isArray(p.suggestedMethods), 'suggestedMethods phải array');
  assert.equal(new Set(p.suggestedMethods).size, p.suggestedMethods.length, 'suggestedMethods không được trùng');
  for (const m of p.suggestedMethods) {
    assert.ok(METHODS.includes(m), `method lạ "${m}" — mapper phải align đúng core list ${METHODS.join(',')}`);
  }
  assert.ok(typeof p.reason === 'string', 'reason phải string');
  assert.ok(['known', 'unknown', 'unprovided'].includes(p.hourStatus), `hourStatus sai — ${JSON.stringify(p.hourStatus)}`);
});

test('careerProfile: đủ ngày + giờ sinh → hourStatus known; player.pid có ":" cũng nhận (safeID)', () => {
  const P = needProfile();
  assert.equal(P.careerProfile(fakeMainState()).hourStatus, 'known', 'có đầy đủ giờ sinh phải known');
  const st = fakeMainState();
  st.player.pid = 'shard-9:player:42';
  const p = P.careerProfile(st);
  assert.equal(p.profileId, 'shard-9:player:42', `pid an toàn có dấu ":" phải được dùng nguyên — ${JSON.stringify(p.profileId)}`);
});

test('careerProfile: thiếu giờ sinh → unknown, KHÔNG bịa gợi ý từ lá số thiếu giờ', () => {
  const P = needProfile();
  const st = fakeMainState();
  st.player.birth = { y: 1990, m: 3, d: 4, h: null, mi: null, gender: 'nam', hourUnknown: true };
  const p = P.careerProfile(st);
  assert.equal(p.hourStatus, 'unknown', `thiếu giờ phải unknown — nhận ${JSON.stringify(p.hourStatus)}`);
  assert.deepEqual(p.suggestedMethods, [], 'giờ thiếu thì không được gợi phương như thể đã phân tích (certainty bịa)');
});

test('careerProfile: không có lá số nào → unprovided, không gợi ý mò', () => {
  const P = needProfile();
  const st = fakeMainState({ player: null, profiles: [] });
  const p = P.careerProfile(st);
  assert.equal(p.hourStatus, 'unprovided', `không có dữ liệu sinh phải unprovided — nhận ${JSON.stringify(p.hourStatus)}`);
  assert.deepEqual(p.suggestedMethods, [], 'không có lá số thì không được gợi phương nào');
});

test('careerProfile: KHÔNG lộ ngày sinh/R; profileId ổn định, KHÔNG suy từ ngày sinh', () => {
  const P = needProfile();
  const st = fakeMainState(); // sinh 04/03/1990 14:30
  const p = P.careerProfile(st);
  const json = JSON.stringify(p);
  for (const leak of ['1990-03-04', '04/03/1990', '14:30', '"gender"']) {
    assert.ok(!json.includes(leak), `kết quả profile lộ dữ liệu sinh "${leak}": ${json.slice(0, 300)}`);
  }
  assert.ok(!p.profileId.includes('1990'), `profileId không được suy từ ngày sinh — ${p.profileId}`);
  const st2 = fakeMainState();
  st2.player.birth = { y: 1985, m: 12, d: 31, h: 6, mi: 0, gender: 'nu' };
  const p2 = P.careerProfile(st2);
  assert.equal(p2.profileId, p.profileId, 'đổi ngày sinh giữ pid thì profileId phải nguyên — không hash theo birth');
  assert.deepEqual(P.careerProfile(st), p, 'careerProfile phải deterministic với cùng input');
});

test('careerProfile: định danh thô không an toàn → rơi về safeID dự phòng, không phản chiếu nguyên văn', () => {
  const P = needProfile();
  const st = fakeMainState();
  st.player.pid = 'Tên Có Khoảng Trắng';
  const p = P.careerProfile(st);
  assert.match(p.profileId, SAFE_ID, `profileId trả ra phải luôn là safeID — ${JSON.stringify(p.profileId)}`);
  assert.notEqual(p.profileId, 'Tên Có Khoảng Trắng', 'không được phản chiếu nguyên văn định danh thô');
});

test('careerProfile: KHÔNG mutate input (state frozen sâu), không cần storage/mạng', () => {
  const P = needProfile();
  const st = deepFreeze(fakeMainState());
  let p;
  try { p = P.careerProfile(st); } catch (e) { assert.fail('careerProfile đụng vào state frozen (đang ghi/mutate input?): ' + e.message); }
  assert.deepEqual(P.careerProfile(st), p, 'hai lần gọi trên state bất biến phải cùng kết quả');
});

// --- tổng -------------------------------------------------------------------
const total = passed + failed;
console.log(failed === 0
  ? `\n✅ Đã qua ${passed}/${total} test career-store.`
  : `\n✗ ${failed}/${total} test career-store TRƯỢT (xem ✗ ở trên — lỗi thật của module thì báo, KHÔNG vá implementation).`);
if (failed) process.exit(1);
