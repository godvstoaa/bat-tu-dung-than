// ============================================================================
//  TEST CAREER-CONTROLLER — tích hợp Controller + UI + Scene + Store THẬT ("Chân Nghề").
//  Spec: docs/designs/CAREER-IMPLEMENTATION-CONTRACT.md (UI contract + world projection)
//        + docs/designs/CAREER-QUEST-EXECUTION.md.
//  Phạm vi (test-writer, TDD — CHỈ sửa file test này, KHÔNG vá code production):
//    · chạy createCareerController THẬT (gắn createCareerUI + createCareerScene +
//      createCareerStore + reducer core thật) trong Node qua Vite SSR (ui.js import
//      career.css) — DOM giả tối thiểu trong file này, three thật, KHÔNG mở browser.
//    · Q01: dấu ấn 'portion-board' KHÔNG xuất hiện trước commit chốt của store;
//      tự hoàn thành → hiện ở RESULT và BOARD qua [data-career-outcome="portion-board"],
//      kèm thẻ ngữ cảnh [data-career-echo] (world projection board/run/result).
//    · replay CÓ hỗ trợ → dấu ấn GIỮ NGUYÊN (mastery tự làm không bị xóa).
//    · scene Three: khóa archive (userData.careerOutcomeKey) khôi phục sau
//      pause/resume và khi rời family rồi quay lại cùng family.
//    · full-assist từ đầu → KHÔNG sinh dấu ấn nào; recreate/reload cùng bản lưu → còn dấu ấn.
//    · quota fail ở commit chốt → màn recovery, đĩa giữ nguyên revision; retry khôi phục
//      đúng một lần rồi vào kết quả (không nhân bản dấu ấn).
//  PHẦN MỞ RỘNG (Q09/Q10 — chapter additive):
//    · Q09a+b hoàn thành qua UI thật: khâu 'layout' có bảng chỉ số ([data-career-metric]),
//      chốt (confirm-layout) khi thiếu điều kiện → phản hồi 'wrong' + mistake, KHÔNG mất selection;
//      chốt chuẩn theo step.solution (vòng .solution cũ vẫn dùng được, confirm nằm trong solution).
//    · đổi vật thể 'box' giữa q04/q09 trong cùng xưởng mộc: nhóm hộp career:meal-box ẩn khi q04,
//      hiện khi q09 (careerBoxStyle 'heat'/'vented'), chọn đạo cụ vẫn hoạt động cả hai phía.
//    · Q10 a/b/c: sau khâu xếp hộp phải carrying=true (getter + navigate opts), thứ tự trạm
//      khác nhau theo đường (a: end→checkpoint, b/c: checkpoint→end), near KHÔNG mở cho tới khi
//      fixture di chuyển tới trạm mới (nút đạo cụ/lựa chọn bị khoá), mọi khâu có đúng đạo cụ cần.
//    · scene 3D: userData.careerBoxStyle trên nhóm career:meal-box (dưới root kit) được track,
//      dỡ NỬA parcels sau khâu giao trạm đầu (2 hộp → 1 hộp còn trên giá, giữ nguyên qua remount).
//  Chạy: node scripts/test-career-controller.mjs
//  LƯU Ý TDD: nếu src/game/career còn thiếu/bugs (ví dụ tham chiếu chưa định nghĩa trong go()),
//  test phải ĐỎ vì đúng lý do đó — BÁO main, đừng vá code production cho test xanh.
// ============================================================================
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { routeSteps } from '../src/game/career/content.js';
import { LAYOUT_CONFIRM } from '../src/game/career/layout.js';
import { EVIDENCE_CONFIRM } from '../src/game/career/interactions.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));

// ===========================================================================
//  DOM fixture tối thiểu cho ui.js + controller.js (thuần Node, không browser)
// ===========================================================================
const kebab = (k) => String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

class El {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.nodeType = 1;
    this.parentNode = null;
    this.children = [];
    this.attributes = new Map();
    this.classList = {
      set: new Set(),
      add: (...cs) => cs.forEach((c) => this.classList.set.add(c)),
      remove: (...cs) => cs.forEach((c) => this.classList.set.delete(c)),
      contains: (c) => this.classList.set.has(c),
      toggle: (c, force) => {
        const on = force === undefined ? !this.classList.set.has(c) : !!force;
        if (on) this.classList.set.add(c); else this.classList.set.delete(c);
        return on;
      },
    };
    this.style = { setProperty: () => {} };
    this.dataset = new Proxy({}, {
      get: (_, k) => this.attributes.get('data-' + kebab(k)) ?? undefined,
      set: (_, k, v) => { this.attributes.set('data-' + kebab(k), String(v)); return true; },
      deleteProperty: (_, k) => { this.attributes.delete('data-' + kebab(k)); return true; },
    });
    this._text = '';
    this.disabled = false;
    this.hidden = false;
    this.tabIndex = 0;
    this.title = '';
    this.id = '';
    this.type = '';
    this.onclick = null;
    this._listeners = new Map();
  }
  get className() { return [...this.classList.set].join(' '); }
  set className(v) { this.classList.set = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get textContent() {
    if (!this.children.length) return this._text;
    return this.children.map((c) => (c.nodeType === 3 ? c._text : c.textContent)).join('');
  }
  set textContent(v) { this.children = []; this._text = String(v); }
  append(...nodes) {
    for (const n of nodes) {
      if (n == null) continue;
      const node = typeof n === 'string' ? { nodeType: 3, _text: n, textContent: n } : n;
      if (node.parentNode) node.parentNode.removeChild(node);
      node.parentNode = this;
      this.children.push(node);
    }
  }
  appendChild(n) { this.append(n); return n; }
  replaceChildren(...nodes) { for (const c of this.children) c.parentNode = null; this.children = []; this._text = ''; this.append(...nodes); }
  removeChild(n) { const i = this.children.indexOf(n); if (i >= 0) { this.children.splice(i, 1); n.parentNode = null; } return n; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  setAttribute(name, value) { this.attributes.set(String(name), String(value)); }
  getAttribute(name) { const v = this.attributes.get(String(name)); return v === undefined ? null : v; }
  hasAttribute(name) { return this.attributes.has(String(name)); }
  removeAttribute(name) { this.attributes.delete(String(name)); }
  addEventListener(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, []);
    this._listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    const list = this._listeners.get(type);
    if (list) this._listeners.set(type, list.filter((f) => f !== fn));
  }
  focus() { docStub.activeElement = this; }
  getContext() { return null; } // canvas 2d không có trong Node — props.js đã có nhánh `if (!ctx) return null`
  contains(node) { for (let p = node; p; p = p.parentNode) if (p === this) return true; return false; }
  querySelectorAll(sel) { return qsa(this, sel); }
  querySelector(sel) { return qsa(this, sel)[0] || null; }
}

function parseSimple(s) {
  const head = s.match(/^([a-zA-Z][\w-]*|\*)?/);
  const rest = s.slice(head[0].length);
  const m = { tag: head[1] || null, id: null, classes: [], attrs: [] };
  const re = /([.#])([\w-]+)|\[([^\]=~|^$]+)(?:=(["']?)([^"']*)\4)?\]/g;
  let t;
  while ((t = re.exec(rest))) {
    if (t[1] === '.') m.classes.push(t[2]);
    else if (t[1] === '#') m.id = t[2];
    else m.attrs.push({ name: t[3].trim(), value: t[5] === undefined ? null : t[5] });
  }
  return m;
}
function matchesSimple(el, m) {
  if (m.tag && m.tag !== '*' && el.tagName !== m.tag.toUpperCase()) return false;
  if (m.id && el.getAttribute('id') !== m.id) return false;
  for (const c of m.classes) if (!el.classList.contains(c)) return false;
  for (const a of m.attrs) {
    const v = el.getAttribute(a.name);
    if (v === null) return false;
    if (a.value !== null && v !== a.value) return false;
  }
  return true;
}
function matchesChain(el, tokens) {
  if (!matchesSimple(el, tokens[tokens.length - 1])) return false;
  if (tokens.length === 1) return true;
  for (let p = el.parentNode; p && p.nodeType === 1; p = p.parentNode) {
    if (matchesChain(p, tokens.slice(0, -1))) return true;
  }
  return false;
}
function qsa(rootEl, selector) {
  const tokens = String(selector).trim().split(/\s+/).map(parseSimple);
  const out = [];
  const walk = (node) => {
    for (const c of node.children) {
      if (c.nodeType !== 1) continue;
      if (matchesChain(c, tokens)) out.push(c);
      walk(c);
    }
  };
  walk(rootEl);
  return out;
}

const docStub = {
  body: new El('body'),
  activeElement: null,
  createElement: (tag) => new El(tag),
  addEventListener: () => {},
  removeEventListener: () => {},
  contains: (node) => docStub.body.contains(node),
};
globalThis.document = docStub; // props.js/scene.js nhánh "đã có document": canvas(getContext)→null là đường hợp lệ

// ===========================================================================
//  Fixture storage (bare Map) + game state + renderer three thật
// ===========================================================================
const PROFILE_ID = 'test-career-ctl';
const STORE_KEY = 'huyenquan:career-local:v1:' + encodeURIComponent(PROFILE_ID);
const game = { player: { profileId: PROFILE_ID }, incarnation: { n: 1 } };

function mkStorage() {
  const map = new Map();
  let failWrite = false;
  let writes = 0;
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (failWrite) throw new Error('QuotaExceededError (giả lập trần lưu)');
      writes++; map.set(String(k), String(v));
    },
    removeItem: (k) => { map.delete(k); },
    arm(v) { failWrite = !!v; },
    get writes() { return writes; },
    dump: (k) => (map.has(k) ? map.get(k) : null),
  };
}
function mkRoot() { const r = new El('div'); r.className = 'hq-game'; docStub.body.append(r); return r; }
function mkRenderer() {
  return {
    scene: new THREE.Scene(),
    lowQuality: true, // scene.js/props.js: quality 'low' → bỏ rig/GLB; canvas(getContext)→null là đường hợp lệ
    groundY: () => 0,
    registerPickables: () => {}, unregisterPickables: () => {},
    focusWorkbench: () => {}, restoreWorkbench: () => {}, playWorkAction: () => {},
  };
}

// ===========================================================================
//  Harness counter theo khuôn scripts/test-career-*.mjs
//  (lọc warn 'THREE.Material: parameter map undefined' — tiếng ầy dự kiến của đường
//   canvas→null trong fixture, không phải lỗi cần soi)
// ===========================================================================
const realWarn = console.warn.bind(console);
console.warn = (...a) => { if (String(a[0]).includes('THREE.Material')) return; realWarn(...a); };
let passed = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('✓', name); }
  catch (e) { failed++; console.error('✗', name, '\n ', (e && e.message) || e); process.exitCode = 1; }
};

// ===========================================================================
//  Nạp controller thật qua Vite SSR (ui.js import career.css — node thường không ăn)
// ===========================================================================
const { createServer } = await import('vite');
const vite = await createServer({
  root: REPO_ROOT,
  configFile: false,
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false }, // không mở ws port — tránh đụng vite dev của phiên khác
  optimizeDeps: { noDiscovery: true },
});
const CONTROLLER = await vite.ssrLoadModule('/src/game/career/controller.js');
if (typeof CONTROLLER.createCareerController !== 'function') {
  throw new Error('RED — createCareerController chưa export được qua Vite SSR');
}

// ===========================================================================
//  Dụng cụ điều khiển controller qua DOM + quan sát scene Three
// ===========================================================================
const pos = { x: 0, y: 0, z: 0 };
function makeCareer(seedBytes = null) {
  const root = mkRoot(), renderer = mkRenderer(), storage = mkStorage();
  if (seedBytes != null) storage.setItem(STORE_KEY, seedBytes); // mô phỏng bản lưu còn trên máy trước khi nạp
  const navCalls = [];
  const toasts = [];
  const ctl = CONTROLLER.createCareerController({
    root, storage, getGameState: () => game, renderer,
    getPosition: () => ({ ...pos }),
    navigate: (location, opts) => { navCalls.push({ location, opts }); },
    stopMovement: () => {}, lockInput: () => {},
    toast: (message) => { toasts.push(String(message)); },
  });
  const api = {
    ctl, root, renderer, storage, navCalls, toasts,
    reposition() {
      const l = ctl.location;
      if (l?.standing) { pos.x = l.standing.x; pos.y = l.y ?? 0; pos.z = l.standing.z; }
    },
    mode() {
      if (!ctl.isOpen) return 'closed';
      const card = qsa(root, '.hq-career-card')[0];
      return card ? (card.getAttribute('data-career-view') || 'open') : 'closed';
    },
    need(sel) {
      const el = qsa(root, sel)[0];
      if (!el) throw new Error('không thấy phần tử ' + sel + ' (view=' + api.mode() + ')');
      return el;
    },
    click(sel) {
      // vài attr nằm trên cả container (li) và nút (btn, ví dụ data-career-quest) —
      // phải bấm đúng phần tử CÓ handler, không phải phần tử bọc đầu tiên trong DOM
      const matches = qsa(root, sel);
      const el = matches.find((n) => typeof n.onclick === 'function') || matches[0];
      if (!el) throw new Error('không thấy phần tử ' + sel + ' (view=' + api.mode() + ')');
      if (el.disabled) throw new Error('nút bị khoá khi bấm ' + sel + ' (view=' + api.mode() + ')');
      el.onclick?.({ preventDefault() {}, stopPropagation() {}, key: '', target: el });
    },
    outcomeCards(key = null) { return qsa(root, key ? `[data-career-outcome="${key}"]` : '[data-career-outcome]'); },
    echoCards(key = null) { return qsa(root, key ? `[data-career-echo="${key}"]` : '[data-career-echo]'); },
    archiveKeys() {
      const out = [];
      const walk = (o) => {
        for (const c of o.children) {
          if (c.userData?.careerOutcomeKey && c.visible) out.push(c.userData.careerOutcomeKey);
          walk(c);
        }
      };
      walk(renderer.scene);
      return out.sort();
    },
    dispose() { ctl.dispose(); root.remove(); },
  };
  api.reposition();
  return api;
}

// ---- Quan sát nhóm hộp cơm trong scene Three (props.js đặt name 'career:meal-box') ----
// userData.careerBoxStyle: 'heat' | 'vented' — được track trên từng nhóm hộp, dưới root kit.
function mealBoxGroups(c) {
  const out = [];
  const walk = (o) => {
    for (const ch of o.children) {
      if (ch.name === 'career:meal-box') out.push(ch);
      walk(ch);
    }
  };
  walk(c.renderer.scene);
  return out;
}
function effVisible(obj) {
  for (let p = obj; p; p = p.parent) if (p.visible === false) return false;
  return true;
}
const visibleMealBoxes = (c) => mealBoxGroups(c).filter(effVisible);
const boxStyles = (c) => [...new Set(mealBoxGroups(c).map((b) => b.userData.careerBoxStyle))];

// ===========================================================================
//  Driver dùng chung — MỌI khâu qua UI: đúng đạo cụ, đúng solution (layout chốt gồm confirm)
// ===========================================================================
function assertRunTargets(c, step) {
  assert.equal(c.mode(), 'run', `màn khâu phải mở cho ${step.id}`);
  assert.ok(qsa(c.root, `[data-career-target="${step.object}"]`).length >= 1,
    `bàn phải có đạo cụ bắt buộc "${step.object}" cho khâu ${step.id}`);
}
function assertLayoutMetrics(c, step) {
  const layoutEl = qsa(c.root, `[data-career-layout="${step.id}"]`);
  assert.ok(layoutEl.length >= 1, `khâu layout ${step.id} phải có bảng phối trên UI`);
  const metrics = qsa(c.root, '[data-career-metric]');
  assert.ok(metrics.length >= 1, `khâu layout ${step.id} phải có các chỉ số kiểm`);
  assert.ok(metrics.every((m) => m.getAttribute('data-met') === 'true'),
    `phương án chuẩn của ${step.id} phải đạt mọi điều kiện trên bảng chỉ số`);
}
// Nhấn một khâu qua UI: chọn đạo cụ → bấm đúng chuỗi step.solution (layout: picks rồi confirm).
function clickStepSolution(c, step, { isFinalStep = false } = {}) {
  c.click(`[data-career-target="${step.object}"]`);
  assert.equal(c.mode(), 'run', 'vẫn ở màn khâu sau khi chọn vật thể');
  let filled = 0;
  for (const opt of step.solution) {
    c.click(`[data-career-option="${opt}"]`);
    if (step.kind === 'layout' && opt !== LAYOUT_CONFIRM) {
      filled++;
      if (filled === (step.layout?.slots?.length || 0)) assertLayoutMetrics(c, step);
    }
    const isFinalTap = isFinalStep && opt === step.solution[step.solution.length - 1];
    assert.equal(c.mode(), isFinalTap ? 'result' : 'run', `view sai sau lựa chọn ${opt} của khâu ${step.id}`);
  }
}
// Đi đúng 1 route bằng lựa chọn TỰ TAY (đúng solution, đúng vật thể mỗi khâu)
function playSelfRoute(c, questId, routeId, { skipLast = false, overrideStep = null } = {}) {
  const steps = routeSteps(questId, routeId);
  const list = skipLast ? steps.slice(0, -1) : steps;
  for (const step of list) {
    c.reposition();
    assertRunTargets(c, step);
    if (overrideStep?.(c, step)) continue;
    clickStepSolution(c, step, { isFinalStep: step === list[list.length - 1] && !skipLast });
  }
}
// Di chuyển giữa các trạm giao: bấm Dẫn đường → navigate(opts.carrying) → fixture tới nơi → onArrive
function goStation(c, expectStation = null) {
  const before = c.navCalls.length;
  c.click('[data-career-act="go"]');
  assert.ok(c.navCalls.length > before, 'bấm Dẫn đường phải gọi navigate tới điểm nhận kế tiếp');
  const nav = c.navCalls[c.navCalls.length - 1];
  assert.equal(nav.opts.carrying, true, 'navigate sau khi xếp hộp phải nhận carrying=true');
  if (expectStation) assert.equal(nav.location.id, expectStation, 'navigate phải trỏ đúng trạm theo thứ tự của đường');
  c.reposition(); // fixture DI CHUYỂN tới trạm mới
  nav.opts.onArrive();
  assert.equal(c.mode(), 'run', 'tới trạm xong phải mở lại màn khâu');
  return nav;
}
// Đi đủ route bằng hỗ trợ thầy (assist) — vẫn phải có đúng đạo cụ trên bàn mỗi khâu
function assistWholeRoute(c, questId, routeId) {
  for (const step of routeSteps(questId, routeId)) {
    c.reposition();
    assertRunTargets(c, step);
    c.click('[data-career-act="assist"]');
    c.click('[data-career-act="assist-confirm"]');
  }
}
function openBoard(c) {
  if (c.mode() !== 'board') { c.ctl.open(); c.reposition(); }
  assert.equal(c.mode(), 'board', 'phải mở được bảng nhiệm vụ');
}
function chooseQuestOnBoard(c, questId) {
  c.click(`[data-career-quest="${questId}"]`);
  c.reposition();
}
function beginRoute(c, questId, routeId) {
  openBoard(c);
  chooseQuestOnBoard(c, questId);
  assert.equal(c.mode(), 'board', 'vẫn ở bảng sau khi chọn nhiệm vụ');
  c.click(`[data-career-route="${routeId}"]`);
  c.reposition();
  assert.equal(c.mode(), 'run', 'nhận đơn xong phải vào màn khâu');
}
function cancelActive(c) {
  assert.equal(c.mode(), 'run', 'chỉ trả đơn khi đang ở màn khâu');
  c.click('[data-career-act="cancel"]');
  c.click('[data-career-act="cancel-confirm"]');
  assert.equal(c.mode(), 'board', 'trả đơn xong về bảng');
  assert.equal(c.ctl.state?.active ?? null, null, 'không còn đơn dở sau khi trả');
}

const OUTCOME_KEY = 'portion-board';
const ECHO_KEY = 'portion-board->two-labeled-lots';

// ===========================================================================
//  1) KHỞI ĐỘNG — controller thật gắn đủ UI + scene + store
// ===========================================================================
const c1 = makeCareer();

test('career-controller: khởi động controller THẬT (UI + scene + store) — bảng mở, store sạch, scene gắn bếp', async () => {
  assert.ok(typeof c1.ctl.open === 'function' && typeof c1.ctl.pause === 'function', 'thiếu API hợp đồng controller');
  assert.deepEqual(c1.ctl.status, { blocked: false, reason: null, failed: false }, 'store lúc đầu phải sạch');
  assert.ok(c1.ctl.targets.length > 0, 'scene phải gắn bàn bếp với đạo cụ tương tác');
  c1.ctl.open();
  assert.equal(c1.mode(), 'board', 'open() khi chưa có đơn phải mở bảng');
  assert.equal(c1.outcomeCards().length, 0, 'sổ trống → chưa có dấu ấn nào');
  assert.equal(c1.echoCards().length, 0, 'sổ trống → chưa có ngữ cảnh nào');
});

// ===========================================================================
//  2) Q01 TRƯỚC COMMIT CHỐT — chưa có dấu ấn (board giữa phiên)
// ===========================================================================
test('Q01: giữa phiên (đã chốt vài khâu) board KHÔNG có [data-career-outcome] — dấu ấn chỉ sinh ở commit chốt', async () => {
  beginRoute(c1, 'q01', 'a');
  const first = routeSteps('q01', 'a')[0];
  c1.reposition();
  c1.click(`[data-career-target="${first.object}"]`);
  c1.click(`[data-career-option="${first.solution[0]}"]`);
  assert.ok(c1.ctl.state.revision >= 2, 'khâu đầu đã commit (revision tăng)');
  c1.click('[data-career-act="board"]');
  assert.equal(c1.mode(), 'board', 'mở danh mục giữa phiên');
  assert.equal(qsa(c1.root, '.hq-career-world').length, 0, 'chưa hoàn thành → không có khối "Dấu ấn đã để lại"');
  assert.equal(c1.outcomeCards().length, 0, 'chưa có thẻ dấu ấn nào');
  assert.equal(c1.echoCards().length, 0, 'chưa có thẻ ngữ cảnh nào');
  const disk = JSON.parse(c1.storage.dump(STORE_KEY));
  assert.deepEqual(disk.completed, {}, 'đĩa chưa ghi completed nào trước commit chốt');
  chooseQuestOnBoard(c1, 'q01'); // quay lại màn khâu
  assert.equal(c1.mode(), 'run', 'quay lại được khâu đang dở');
});

// ===========================================================================
//  3) Q01 TỰ HOÀN THÀNH — RESULT có dấu ấn
// ===========================================================================
test('Q01 tự hoàn thành: RESULT có [data-career-outcome="portion-board"] (world projection vào result)', async () => {
  const steps = routeSteps('q01', 'a');
  for (const step of steps.slice(1)) {
    c1.reposition();
    c1.click(`[data-career-target="${step.object}"]`);
    for (const opt of step.solution) c1.click(`[data-career-option="${opt}"]`);
  }
  assert.equal(c1.mode(), 'result', 'khâu chốt xong phải vào màn kết quả');
  assert.equal(c1.ctl.state.active, null, 'hết đơn dở sau khi hoàn thành');
  assert.equal(c1.outcomeCards(OUTCOME_KEY).length, 1,
    'RESULT phải có đúng 1 thẻ dấu ấn tự làm [data-career-outcome="portion-board"] (world projection controller → UI)');
});

// ===========================================================================
//  4) BOARD có dấu ấn + 5) thẻ ngữ cảnh echo
// ===========================================================================
test('BOARD có [data-career-outcome="portion-board"] (archive + chi tiết nhiệm vụ q01)', async () => {
  c1.click('[data-career-act="board"]');
  assert.equal(c1.mode(), 'board', 'mở bảng từ kết quả');
  assert.ok(qsa(c1.root, '.hq-career-world').length >= 1, 'phải có khối "Dấu ấn đã để lại"');
  assert.ok(c1.outcomeCards(OUTCOME_KEY).length >= 1, 'board phải đánh dấu thẻ đã earned bằng data-career-outcome');
  chooseQuestOnBoard(c1, 'q01');
  assert.ok(c1.outcomeCards(OUTCOME_KEY).length >= 1, 'chi tiết q01 cũng liệt kê dấu ấn của chính nó');
});

test('BOARD có thẻ ngữ cảnh [data-career-echo="portion-board->two-labeled-lots"] ở chi tiết q02 (echo đúng hướng)', async () => {
  chooseQuestOnBoard(c1, 'q02');
  assert.equal(c1.echoCards(ECHO_KEY).length, 1,
    'dấu ấn q01/a phải hồi âm sang q02 qua thẻ data-career-echo đúng khóa');
});

// ===========================================================================
//  6) RUN nhận world projection — thẻ ngữ cảnh trong màn khâu q02
// ===========================================================================
test('RUN nhận world projection: màn khâu q02 có thẻ ngữ cảnh [data-career-echo] (rồi trả đơn sạch sẽ)', async () => {
  beginRoute(c1, 'q02', 'a');
  assert.equal(c1.mode(), 'run', 'đang ở màn khâu q02');
  assert.ok(c1.echoCards().length >= 1,
    'màn khâu phải nhận world projection từ controller và hiện thẻ ngữ cảnh data-career-echo');
  cancelActive(c1);
  assert.ok(c1.outcomeCards().length >= 1, 'trả đơn không được mất dấu ấn đã có');
});

// ===========================================================================
//  7) REPLAY CÓ HỖ TRỢ — dấu ấn GIỮ NGUYÊN
// ===========================================================================
test('replay CÓ hỗ trợ (q01/a full-assist): mastery tự làm GIỮ NGUYÊN, result + board còn dấu ấn', async () => {
  beginRoute(c1, 'q01', 'a');
  assistWholeRoute(c1, 'q01', 'a');
  assert.equal(c1.mode(), 'result', 'full-assist vẫn chốt đơn vào kết quả');
  const record = c1.ctl.state.completed.q01;
  assert.equal(record.assisted, true, 'lượt chơi lại được ghi là có hỗ trợ');
  assert.equal((record.mastery.a || []).length, routeSteps('q01', 'a').length,
    'mastery tự làm của lượt trước phải được giữ nguyên khi replay có hỗ trợ');
  assert.equal(c1.outcomeCards(OUTCOME_KEY).length, 1,
    'RESULT vẫn còn thẻ dấu ấn [data-career-outcome="portion-board"] — hỗ trợ không tước dấu ấn cũ');
  c1.click('[data-career-act="board"]');
  assert.ok(c1.outcomeCards(OUTCOME_KEY).length >= 1, 'BOARD vẫn còn dấu ấn sau replay có hỗ trợ');
});

// ===========================================================================
//  8) SCENE THREE — khóa archive qua pause/resume + quay lại cùng family
// ===========================================================================
test('scene Three: khóa archive khôi phục sau pause/resume và khi rời family (q04) rồi quay lại bếp', async () => {
  const keysBefore = c1.archiveKeys();
  assert.ok(keysBefore.includes(OUTCOME_KEY), 'archive bếp phải có khóa "portion-board" trước khi pause');
  assert.ok(keysBefore.includes('echo:' + ECHO_KEY), 'archive bếp phải có khóa hồi âm "echo:portion-board->…"');

  c1.ctl.pause();
  assert.deepEqual(c1.archiveKeys(), [], 'pause phải gỡ bàn nghề khỏi scene (không để khóa mồ côi)');
  c1.ctl.resume();
  assert.deepEqual(c1.archiveKeys(), keysBefore, 'resume phải khôi phục ĐÚNG bộ khóa archive trên kit Three mới');

  beginRoute(c1, 'q04', 'a'); // rời bếp → xưởng mộc
  assert.ok(!c1.archiveKeys().includes(OUTCOME_KEY), 'dấu ấn bếp không được nhảy sang family mộc');
  cancelActive(c1);
  chooseQuestOnBoard(c1, 'q01'); // quay lại cùng family bếp
  assert.deepEqual(c1.archiveKeys(), keysBefore, 'quay lại cùng family phải khôi phục lại khóa archive Three');
});

// ===========================================================================
//  9) RECREATE / RELOAD — controller mới + cùng bản lưu đã ghi đĩa
// ===========================================================================
test('recreate/reload: controller mới nạp lại đúng bytes đĩa của phiên cũ vẫn còn dấu ấn ở board', async () => {
  const bytes = c1.storage.dump(STORE_KEY); // storage fixture giữ nguyên map sau dispose — như localStorage còn trên máy
  assert.ok(typeof bytes === 'string' && bytes.length > 0, 'phiên c1 phải đã ghi bản lưu vào "đĩa"');
  const saved = JSON.parse(bytes);
  assert.equal(saved.last?.questId, 'q01', 'bản lưu cuối của c1 là q01 (replay có hỗ trợ)');
  const c2 = makeCareer(bytes);
  try {
    c2.ctl.open();
    assert.equal(c2.mode(), 'board', 'controller mới mở bảng từ bản lưu');
    assert.ok(c2.outcomeCards(OUTCOME_KEY).length >= 1, 'sau recreate/reload dấu ấn vẫn còn ở board');
    assert.equal((c2.ctl.state.completed.q01?.mastery?.a || []).length, routeSteps('q01', 'a').length,
      'mastery tự làm vẫn nguyên sau reload');
  } finally { c2.dispose(); }
});

c1.dispose();

// ===========================================================================
// 10) FULL-ASSIST TỪ ĐẦU — KHÔNG sinh dấu ấn
// ===========================================================================
test('full-assist từ đầu (controller + storage riêng): hoàn thành nhưng KHÔNG có dấu ấn nào', async () => {
  const c3 = makeCareer();
  try {
    c3.ctl.open();
    beginRoute(c3, 'q01', 'a');
    assistWholeRoute(c3, 'q01', 'a');
    assert.equal(c3.mode(), 'result', 'full-assist vẫn chốt vào kết quả');
    const record = c3.ctl.state.completed.q01;
    assert.equal(record.assisted, true, 'được ghi là có hỗ trợ');
    assert.deepEqual(record.mastery, {}, 'không có khâu tự làm nào → mastery rỗng');
    assert.deepEqual(c3.ctl.state.methods, [], 'không được nhận chứng chỉ phương pháp');
    assert.equal(c3.outcomeCards().length, 0, 'RESULT không được có thẻ dấu ấn');
    assert.equal(c3.echoCards().length, 0, 'RESULT không được có thẻ ngữ cảnh');
    c3.click('[data-career-act="board"]');
    assert.equal(qsa(c3.root, '.hq-career-world').length, 0, 'BOARD không có khối dấu ấn');
    assert.equal(c3.outcomeCards().length, 0, 'BOARD không có thẻ dấu ấn');
  } finally { c3.dispose(); }
});

// ===========================================================================
// 11) QUOTA FAIL Ở COMMIT CHỐT — recovery + retry khôi phục đúng một lần
// ===========================================================================
test('quota fail đúng lúc commit chốt: vào recovery, đĩa giữ nguyên; retry khôi phục một lần vào RESULT', async () => {
  const c4 = makeCareer();
  try {
    c4.ctl.open();
    beginRoute(c4, 'q01', 'a');
    playSelfRoute(c4, 'q01', 'a', { skipLast: true }); // đủ 5 khâu đầu, giữ khâu chốt
    const before = JSON.parse(c4.storage.dump(STORE_KEY));
    const revBefore = before.revision;
    assert.equal(before.active.stepIndex, routeSteps('q01', 'a').length - 1, 'đang đúng khâu chốt trên đĩa');
    c4.storage.arm(true); // trần lưu đầy đúng lúc commit CHỐT
    const last = routeSteps('q01', 'a')[routeSteps('q01', 'a').length - 1];
    c4.reposition();
    c4.click(`[data-career-target="${last.object}"]`);
    c4.click(`[data-career-option="${last.solution[last.solution.length - 1]}"]`);
    assert.equal(c4.mode(), 'recovery', 'commit chốt fail phải vào màn recovery');
    assert.equal(c4.ctl.status.failed, true, 'store phải báo failed');
    const after = JSON.parse(c4.storage.dump(STORE_KEY));
    assert.equal(after.revision, revBefore, 'đĩa KHÔNG được đổi revision khi ghi fail');
    assert.equal(after.active.stepIndex, before.active.stepIndex, 'khâu đang làm trên đĩa giữ nguyên');
    assert.equal(c4.outcomeCards().length, 0, 'không có dấu ấn khi chưa ghi được commit chốt');

    c4.storage.arm(false); // nới trần — người chơi bấm "Thử nạp lại"
    c4.click('[data-career-act="retry"]');
    assert.equal(c4.mode(), 'result', 'retry thành công phải vào kết quả');
    const finalDisk = JSON.parse(c4.storage.dump(STORE_KEY));
    assert.equal(finalDisk.revision, revBefore + 1, 'retry ghi ĐÚNG đúng một revision chốt, không nhân bản');
    assert.equal(finalDisk.last.questId, 'q01', 'bản ghi cuối là q01');
    assert.equal(finalDisk.last.assisted, false, 'lượt chốt là tự làm');
    assert.equal(c4.outcomeCards(OUTCOME_KEY).length, 1,
      'RESULT có đúng 1 thẻ dấu ấn sau khôi phục — không nhân bản dấu ấn');
    c4.click('[data-career-act="board"]');
    assert.ok(c4.outcomeCards(OUTCOME_KEY).length >= 1, 'BOARD cũng có dấu ấn sau khôi phục');
  } finally { c4.dispose(); }
});

// ===========================================================================
//  PHẦN MỞ RỘNG — Q09/Q10 (chapter additive) trên controller + storage riêng
// ===========================================================================
const cx = makeCareer();

// Đổi vật thể trong xưởng mộc giữa q04/q09: nhóm hộp 'career:meal-box' ẩn khi q04,
// hiện khi q09; đạo cụ ('chair'/'bench'/'box'/'customer') vẫn chọn được cả hai phía.
function probeQ04BoxHidden(c, label) {
  beginRoute(c, 'q04', 'a');
  const groups = mealBoxGroups(c);
  assert.ok(groups.length >= 1, 'kit mộc vẫn phải track nhóm hộp (career:meal-box)');
  assert.ok(groups.every((g) => !effVisible(g)), `q04 (${label}): nhóm hộp phải ẩn khi không phải khâu hộp`);
  assert.ok(qsa(c.root, '[data-career-target="chair"]').length >= 1, 'q04 vẫn có đạo cụ ghế trong tầm');
  const first = routeSteps('q04', 'a')[0];
  c.reposition();
  c.click(`[data-career-target="${first.object}"]`);
  c.click(`[data-career-option="${first.solution[0]}"]`);
  assert.equal(c.mode(), 'run', 'đổi vật thể sang khâu ghế vẫn thao tác được trong cùng xưởng');
  cancelActive(c);
}

// Override khâu layout q09a-design: thử chốt SAI (thiếu giữ ấm) → phản hồi, không mất chọn; rồi chốt chuẩn.
function q09aDesignWithBadConfirm(c, step) {
  if (step.id !== 'q09a-design') return false;
  c.click('[data-career-target="bench"]');
  assert.ok(qsa(c.root, `[data-career-layout="${step.id}"]`).length >= 1, 'khâu layout phải dựng bảng phối trên UI');
  for (const pick of ['q09a-light', 'q09a-slit', 'q09a-soft']) c.click(`[data-career-option="${pick}"]`);
  assert.equal(qsa(c.root, '[data-career-metric="warmth"]')[0]?.getAttribute('data-met'), 'false',
    'bộ ba nhẹ nhất phải còn thiếu giữ ấm trên bảng chỉ số');
  const mistakes0 = c.ctl.state.active.mistakes;
  c.click(`[data-career-option="${LAYOUT_CONFIRM}"]`);
  assert.equal(c.mode(), 'run', 'chốt phương án thiếu điều kiện phải ở lại bàn thử (không softlock)');
  assert.equal(c.ctl.state.active.mistakes, mistakes0 + 1, 'chốt sai được ghi một lần chỉnh');
  assert.equal(qsa(c.root, '[data-career-option="q09a-light"]')[0]?.getAttribute('aria-pressed'), 'true',
    'sau chốt sai, các lựa chọn vẫn giữ để chỉnh tiếp');
  c.click('[data-career-option="q09a-tight"]');
  c.click('[data-career-option="q09a-cross"]');
  assertLayoutMetrics(c, step);
  c.click(`[data-career-option="${LAYOUT_CONFIRM}"]`);
  assert.equal(c.mode(), 'run', 'chốt đạt rồi chuyển khâu kế');
  return true;
}

test('Q09/Q10 · q04↔q09: đổi vật thể trong xưởng — hộp ẩn khi q04 (trước chương mở rộng)', async () => {
  probeQ04BoxHidden(cx, 'trước q09');
});

test('Q09a qua UI thật: layout chốt sai phản hồi đúng rồi chốt chuẩn; hộp hiện với careerBoxStyle "heat"; outcome heat-box', async () => {
  beginRoute(cx, 'q09', 'a');
  assert.equal(cx.ctl.carrying, false, 'khâu mộc không mang hàng giao');
  assert.deepEqual(boxStyles(cx), ['heat'], 'q09 đường a: hộp trên bàn thử phải là kiểu giữ ấm');
  assert.ok(qsa(cx.root, '[data-career-target="box"]').length >= 1, 'xưởng phải có đạo cụ "box" cho khâu q09');
  playSelfRoute(cx, 'q09', 'a', { overrideStep: q09aDesignWithBadConfirm });
  assert.equal(cx.mode(), 'result', 'Q09a chốt vào kết quả');
  assert.equal(cx.outcomeCards('heat-box').length, 1, 'RESULT có dấu ấn [data-career-outcome="heat-box"]');
  assert.equal((cx.ctl.state.completed.q09?.mastery?.a || []).length, routeSteps('q09', 'a').length,
    'tự làm trọn → mastery đủ (mở khoá q10 đường a)');
});

test('Q09b qua UI thật (layout chuẩn ngay): hộp thoáng careerBoxStyle "vented"; outcome vent-box', async () => {
  beginRoute(cx, 'q09', 'b');
  assert.deepEqual(boxStyles(cx), ['vented'], 'q09 đường b: hộp phải là kiểu thoáng');
  playSelfRoute(cx, 'q09', 'b');
  assert.equal(cx.mode(), 'result', 'Q09b chốt vào kết quả');
  assert.equal(cx.outcomeCards('vent-box').length, 1, 'RESULT có dấu ấn [data-career-outcome="vent-box"]');
});

test('Q09/Q10 · q04↔q09: quay lại q04 — hộp ẩn trở lại, đổi vật thể vẫn hoạt động', async () => {
  probeQ04BoxHidden(cx, 'sau q09');
});

// ===========================================================================
//  Q10 — ba đường a/b/c: carrying sau khi xếp, thứ tự trạm khác nhau,
//  near bị khoá tới khi fixture di chuyển, dỡ nửa parcels, đủ đạo cụ mỗi khâu.
// ===========================================================================
function playTrip(c, routeId, firstStation, secondStation, expectedStyle) {
  const steps = routeSteps('q10', routeId);
  // Khâu 0 (docket) + 1 (packing layout) tại trạm xuất phát — chưa mang hàng
  for (const [i, step] of steps.slice(0, 2).entries()) {
    c.reposition();
    assertRunTargets(c, step);
    assert.equal(c.ctl.carrying, false, `chưa rời trạm xuất phát thì chưa carrying (khâu ${step.id})`);
    clickStepSolution(c, step, { isFinalStep: false });
    if (i === 1) {
      assert.equal(c.ctl.carrying, true, `xếp hộp xong phải carrying=true (đường ${routeId})`);
      assert.equal(visibleMealBoxes(c).length, 2, 'xếp xong: cả hai hộp trên giá xe');
      assert.deepEqual(boxStyles(c), [expectedStyle], `đường ${routeId}: hộp mang đi phải kiểu ${expectedStyle}`);
    }
  }
  // Khâu 2: tới trạm ĐẦU — near phải khoá cho tới khi fixture di chuyển
  {
    const step = steps[2];
    assert.equal(c.ctl.location.id, firstStation, `đường ${routeId}: trạm ĐẦU phải là ${firstStation}`);
    const targets = qsa(c.root, '[data-career-target]');
    assert.ok(targets.length >= 1 && targets.every((el) => el.disabled === true),
      'chưa tới trạm: mọi đạo cụ phải bị khoá (near=false)');
    const opts = qsa(c.root, '[data-career-option]');
    assert.ok(opts.length >= 1 && opts.every((el) => el.disabled === true),
      'chưa tới trạm: mọi lựa chọn phải bị khoá');
    goStation(c, firstStation);
    assertRunTargets(c, step);
    assert.equal(visibleMealBoxes(c).length, 2, 'tới trạm đầu: xe vẫn mang đủ hai hộp');
    c.click(`[data-career-target="${step.object}"]`);
    for (const opt of step.solution) c.click(`[data-career-option="${opt}"]`);
  }
  // Khâu 3: giao NỬA parcels cho trạm đầu
  {
    const step = steps[3];
    assertRunTargets(c, step);
    assert.equal(c.ctl.carrying, true, 'còn sáu suất trên xe — vẫn carrying');
    c.click(`[data-career-target="${step.object}"]`);
    for (const opt of step.solution) c.click(`[data-career-option="${opt}"]`);
    assert.equal(visibleMealBoxes(c).length, 1, 'giao trạm đầu xong: đúng NỬA parcels còn trên xe (dỡ 1 hộp)');
  }
  // Khâu 4: trạm HAI (thứ tự khác đường) — lại phải di chuyển fixture
  {
    const step = steps[4];
    assert.equal(c.ctl.location.id, secondStation, `đường ${routeId}: trạm HAI phải là ${secondStation}`);
    const targets = qsa(c.root, '[data-career-target]');
    assert.ok(targets.length >= 1 && targets.every((el) => el.disabled === true),
      'đổi trạm: phải khoá cho tới khi fixture tới nơi');
    goStation(c, secondStation);
    assertRunTargets(c, step);
    assert.equal(visibleMealBoxes(c).length, 1, 'remount trạm hai: nửa parcels vẫn giữ đúng một hộp');
    c.click(`[data-career-target="${step.object}"]`);
    for (const opt of step.solution) c.click(`[data-career-option="${opt}"]`);
  }
  // Khâu 5: phản hồi + hoàn thành
  {
    const step = steps[5];
    assertRunTargets(c, step);
    c.click(`[data-career-target="${step.object}"]`);
    for (const opt of step.solution) c.click(`[data-career-option="${opt}"]`);
    assert.equal(c.mode(), 'result', `đường ${routeId} chốt vào kết quả`);
    assert.equal(c.ctl.carrying, false, 'hết đơn: không còn carrying');
    assert.equal(visibleMealBoxes(c).length, 0, 'hết chuyến: hộp đã trả, không còn hộp trên xe');
  }
}

test('Q10a (cần heat-box): carrying sau khi xếp; trạm ĐẦU là delivery-end; dỡ nửa parcels', async () => {
  beginRoute(cx, 'q10', 'a'); // requires 'heat-box' — đã có từ Q09a
  playTrip(cx, 'a', 'delivery-end', 'delivery-checkpoint', 'heat');
  assert.equal(cx.outcomeCards('hot-meal-route').length, 1, 'RESULT có dấu ấn [data-career-outcome="hot-meal-route"]');
});

test('Q10b (cần vent-box): thứ tự trạm NGƯỢC lại (checkpoint→end); hộp thoáng "vented"', async () => {
  beginRoute(cx, 'q10', 'b');
  playTrip(cx, 'b', 'delivery-checkpoint', 'delivery-end', 'vented');
  assert.equal(cx.outcomeCards('dry-meal-route').length, 1, 'RESULT có dấu ấn [data-career-outcome="dry-meal-route"]');
});

test('Q10c (hộp mượn, không cần điều kiện): full trip qua UI, carrying và dỡ nửa như mọi đường', async () => {
  beginRoute(cx, 'q10', 'c');
  playTrip(cx, 'c', 'delivery-checkpoint', 'delivery-end', 'vented');
  assert.equal(cx.outcomeCards('loaned-meal-route').length, 1, 'RESULT có dấu ấn [data-career-outcome="loaned-meal-route"]');
});

cx.dispose();

// ===========================================================================
//  CHƯƠNG MỚI (Q11–Q13 · 'mua-mua') — nhật ký bảng + luyện lại + chứng cứ 3D
//  + khoá vật lý + đạo cụ legacy + An (career-chapter) + đủ 7 đường mới qua UI.
//  Vẫn chỉ đụng file test này; controller/UI/scene/content THẬT qua Vite SSR.
// ===========================================================================

// ---- Tìm nhóm Three theo tên (đạo cụ động của props.js + nhóm An chapter-scene.js) ----
function findNamed(c, name) {
  const out = [];
  const walk = (o) => {
    for (const child of o.children) {
      if (child.name === name) out.push(child);
      walk(child);
    }
  };
  walk(c.renderer.scene);
  return out;
}
const careerChapterRoots = (c) => findNamed(c, 'career-chapter');
function helperStateOf(c) {
  const roots = careerChapterRoots(c).filter(effVisible);
  return roots.length ? roots[0].userData.careerHelperState ?? null : null;
}
function chapterRoot(c) {
  const roots = careerChapterRoots(c);
  assert.equal(roots.filter(effVisible).length, 1, 'đúng MỘT nhóm An (career-chapter) đang hiện — không nhân bản');
  return roots.find(effVisible);
}

// ---- Điều phối khâu có mốc riêng (stage-rear): bấm Dẫn đường → fixture di chuyển → onArrive ----
function arriveForStep(c, step) {
  assert.equal(c.mode(), 'run', `màn khâu phải mở trước khâu ${step.id}`);
  const before = c.navCalls.length;
  c.click('[data-career-act="go"]');
  assert.ok(c.navCalls.length > before, `khâu ${step.id} (mốc ${step.location}) phải bấm Dẫn đường khi đổi mốc`);
  const nav = c.navCalls[c.navCalls.length - 1];
  assert.equal(nav.location.id, step.location, `Dẫn đường phải trỏ đúng mốc ${step.location}`);
  assert.equal(nav.opts.carrying, false, 'chương mới không mang hàng giao');
  pos.x = nav.location.standing.x; pos.y = nav.location.y ?? 0; pos.z = nav.location.standing.z;
  nav.opts.onArrive();
  assert.equal(c.mode(), 'run', `tới ${step.location} xong phải mở lại khâu`);
}
// Khâu chứng cứ đọc NHIỀU vật: đổi đạo cụ theo từng thẻ trước khi ghi dấu hiệu.
function clickEvidenceStep(c, step, isFinalStep = false) {
  let holding = null;
  for (const opt of step.solution) {
    const option = step.options.find((item) => item.id === opt);
    if (option.object && option.object !== holding) {
      c.click(`[data-career-target="${option.object}"]`);
      holding = option.object;
      assert.equal(c.mode(), 'run', `vẫn ở khâu sau khi chọn vật ${holding}`);
    }
    c.click(`[data-career-option="${opt}"]`);
    const done = isFinalStep && opt === step.solution[step.solution.length - 1];
    assert.equal(c.mode(), done ? 'result' : 'run', `view sai sau dấu hiệu ${opt} của khâu ${step.id}`);
  }
}
function assertStepOptions(c, step) {
  for (const opt of step.solution) {
    assert.ok(qsa(c.root, `[data-career-option="${opt}"]`).length >= 1,
      `khâu ${step.id} phải có nút lựa chọn "${opt}" trên UI`);
  }
}
function assertEvidenceBoard(c, step) {
  assert.ok(qsa(c.root, `[data-career-evidence="${step.id}"]`).length >= 1,
    `khâu chứng cứ ${step.id} phải có bảng quan sát riêng`);
  const objects = [...new Set(step.options.filter((item) => item.id !== EVIDENCE_CONFIRM).map((item) => item.object))];
  for (const object of objects) {
    assert.ok(qsa(c.root, `[data-career-evidence-object="${object}"]`).length >= 1,
      `${step.id}: thiếu nhóm vật quan sát "${object}"`);
  }
  assert.ok(qsa(c.root, '[data-career-evidence-preview]').length >= 1, 'phải có bảng tổng hợp căn cứ');
}
// Đi trọn 1 đường chương qua UI thật: mốc riêng dùng go-fixture, thường dùng reposition.
function playChapterRoute(c, questId, routeId) {
  const steps = routeSteps(questId, routeId);
  for (const [index, step] of steps.entries()) {
    const isFinal = index === steps.length - 1;
    if (step.location) arriveForStep(c, step); else c.reposition();
    assertRunTargets(c, step);
    assertStepOptions(c, step);
    if (step.kind === 'evidence') {
      assertEvidenceBoard(c, step);
      clickEvidenceStep(c, step, isFinal);
    } else {
      clickStepSolution(c, step, { isFinalStep: isFinal });
    }
  }
  assert.equal(c.mode(), 'result', `${questId}/${routeId} phải chốt vào kết quả`);
}

// ===========================================================================
//  NHẬT KÝ BẢNG — mục chương (kể cả 'mua-mua'), kỷ niệm, disclosure giữ attr
// ===========================================================================
const cj = makeCareer();

test('nhật ký bảng: đủ 3 chương (mua-mua 0/3, nút q11/q12/q13), lời nhắc An; disclosure GIỮ attr + trạng thái qua rerender', async () => {
  cj.ctl.open();
  assert.equal(cj.mode(), 'board', 'mở bảng phải thấy nhật ký');
  assert.equal(qsa(cj.root, '[data-career-journal="board"]').length, 1, 'bảng phải có khối nhật ký học nghề');
  const chapters = qsa(cj.root, '[data-career-chapter]');
  assert.equal(chapters.length, 3, 'phải liệt kê đủ 3 chương');
  const mua = qsa(cj.root, '[data-career-chapter="mua-mua"]')[0];
  assert.ok(mua, 'chương mới "mua-mua" phải có mục riêng trên bảng');
  assert.ok(mua.textContent.includes('0/3'), 'chương mới bắt đầu 0/3');
  for (const id of ['q11', 'q12', 'q13']) {
    assert.equal(qsa(cj.root, `[data-career-act="chapter:mua-mua:${id}"]`).length, 1,
      `chương mới phải có nút nhiệm vụ ${id}`);
  }
  assert.equal(qsa(cj.root, '[data-career-npc]').length, 1, 'An (người học việc) phải xuất hiện trên bảng');
  assert.equal(qsa(cj.root, '[data-career-memory]').length, 0, 'chưa có kỷ niệm khi chưa xong việc nào');
  assert.equal(qsa(cj.root, '.hq-career-practice').length, 0, 'chưa có mục luyện lại');
  cj.click('[data-career-act="chapter:mua-mua:q13"]'); // chọn nhiệm vụ chương → rerender bảng
  const catalog = qsa(cj.root, 'details[data-career-disclosure-key="catalog"]')[0];
  assert.ok(catalog, 'disclosure danh mục phải GIỮ data-career-disclosure-key sau rerender');
  assert.equal(catalog.open, true, 'trạng thái mở của disclosure được giữ qua rerender');
  assert.ok(qsa(cj.root, 'summary[data-career-disclosure="catalog"]').length >= 1, 'summary giữ attr data-career-disclosure');
  assert.ok(qsa(cj.root, 'details[data-career-disclosure-key="chapter:mua-mua"]').length >= 1,
    'disclosure chương giữ attr riêng sau rerender');
});

test('cùng-làm q11a (assist): chương 1/3 + kỷ niệm first-lesson + 6 nút luyện; An low-quality chỉ BẢN TÊN, không bài học', async () => {
  beginRoute(cj, 'q11', 'a');
  assistWholeRoute(cj, 'q11', 'a');
  assert.equal(cj.mode(), 'result', 'full-assist q11a chốt vào kết quả');
  assert.deepEqual(cj.ctl.state.completed.q11.mastery, {}, 'cùng-làm không sinh minh chứng tự làm');
  cj.click('[data-career-act="board"]');
  assert.ok(qsa(cj.root, '[data-career-chapter="mua-mua"]')[0].textContent.includes('1/3'), 'chương mới cập nhật 1/3');
  assert.equal(qsa(cj.root, '[data-career-memory="first-lesson"]').length, 1, 'kỷ niệm buổi đầu được ghi');
  assert.equal(qsa(cj.root, '[data-career-lesson]').length, 0, 'cùng-làm KHÔNG được tính bài học tự làm');
  assert.equal(qsa(cj.root, '[data-career-practice]').length, routeSteps('q11', 'a').length,
    'đủ các khâu chưa tự làm đều có nút luyện lại');
  const roots = careerChapterRoots(cj).filter(effVisible);
  assert.equal(roots.length, 1, 'đúng một nhóm An đang đứng ở bếp');
  assert.equal(roots[0].userData.careerLocation, 'kitchen', 'An theo family q11 vào bếp');
  assert.deepEqual(roots[0].userData.careerHelperState,
    { lessonCount: 0, trained: false, chapterComplete: false },
    'helper state phải báo: chưa có phép kiểm tự làm (flags từ chapter-scene.js)');
  assert.equal(roots[0].userData.careerHelperMode, 'assisted', 'chế độ An: đã cùng làm, còn khâu cần luyện');
  assert.equal(findNamed(cj, 'career-helper:rig-socket')[0].children.length, 0,
    'low quality: KHÔNG dựng mô hình người cho An');
  assert.ok(findNamed(cj, 'career-helper:nameplate-stand')[0].children.length >= 3,
    'low quality: An hiện diện bằng bản tên gỗ + sách, KHÔNG phải người');
});

test('nút "Luyện lại" gọi startPractice thật: giữa các khâu assist chen MỘT khâu tự làm → mastery chỉ thêm đúng khâu mới', async () => {
  const key = 'q11:a:q11a-read-signs';
  assert.ok(qsa(cj.root, `[data-career-practice="${key}"]`)[0], 'phải có nút luyện riêng khâu đọc nhãn');
  cj.click(`[data-career-practice="${key}"]`);
  assert.equal(cj.mode(), 'run', 'bấm luyện lại phải vào màn khâu luyện');
  const run = cj.ctl.state.active;
  assert.ok(String(run.id).startsWith('practice-'), 'đây phải là run luyện riêng (id practice-*)');
  assert.equal(run.questId, 'q11');
  assert.equal(run.routeId, 'a');
  assert.equal(run.stepIndex, routeSteps('q11', 'a').findIndex((s) => s.id === 'q11a-read-signs'),
    'bắt đầu đúng khâu được chọn');
  assert.equal(run.assisted, true, 'phần trước là của người hướng dẫn');
  assert.ok(run.history[0].effect.startsWith('assist:'), 'khâu cũ ghi rõ assist — không tính minh chứng');
  clickEvidenceStep(cj, routeSteps('q11', 'a')[1], true);
  assert.equal(cj.mode(), 'result', 'xong khâu luyện vào kết quả');
  const mastery = cj.ctl.state.completed.q11.mastery;
  assert.deepEqual(mastery.a, ['q11a-read-signs'], 'chỉ khâu VỪA tự làm được thêm vào mastery');
  assert.equal(mastery.b, undefined, 'không đụng phương án khác');
  const after = qsa(cj.root, '[data-career-practice]').map((b) => b.getAttribute('data-career-practice'));
  assert.equal(after.length, routeSteps('q11', 'a').length - 1, 'danh sách luyện còn đúng phần chưa tự làm');
  assert.ok(!after.includes(key), 'khâu vừa luyện không còn trong danh sách luyện');
});

test('trần lưu fail ĐÚNG lúc commit bài luyện: vào recovery, đĩa nguyên; retry khôi phục đúng MỘT revision vào màn luyện', async () => {
  const before = JSON.parse(cj.storage.dump(STORE_KEY));
  const rev = before.revision;
  const key = 'q11:a:q11a-model'; // data-career-practice mang STEP id, không phải option id
  cj.storage.arm(true);
  cj.click(`[data-career-practice="${key}"]`);
  assert.equal(cj.mode(), 'recovery', 'commit bài luyện fail phải vào màn recovery');
  assert.equal(cj.ctl.status.failed, true, 'store phải báo failed');
  const after = JSON.parse(cj.storage.dump(STORE_KEY));
  assert.equal(after.revision, rev, 'đĩa KHÔNG được đổi revision khi ghi fail');
  assert.deepEqual(after.completed.q11.mastery, { a: ['q11a-read-signs'] }, 'mastery cũ giữ nguyên');
  cj.storage.arm(false);
  cj.click('[data-career-act="retry"]');
  assert.equal(cj.mode(), 'run', 'retry thành công quay lại màn khâu luyện');
  const run = cj.ctl.state.active;
  assert.ok(String(run.id).startsWith('practice-'), 'run khôi phục vẫn là bài luyện');
  assert.equal(run.stepIndex, routeSteps('q11', 'a').findIndex((s) => s.id === 'q11a-model'), 'đúng khâu luyện');
  const finalDisk = JSON.parse(cj.storage.dump(STORE_KEY));
  assert.equal(finalDisk.revision, rev + 1, 'retry ghi ĐÚNG MỘT revision, không nhân bản');
  assert.deepEqual(finalDisk.completed.q11.mastery, { a: ['q11a-read-signs'] }, 'chưa thêm minh chứng trước khi tự làm');
  cancelActive(cj); // dọn bài luyện dở cho gọn
});

cj.dispose();

// ===========================================================================
//  CHỨNG CỨ 3D — observeObject ≡ selectObject + onOption; vật suy đoán KHÔNG tự chọn
// ===========================================================================
test('vật suy đoán (nồi) trong khâu chứng cứ: quan sát 3D KHÔNG tự đánh dấu đáp án bị cấm', async () => {
  const cf = makeCareer();
  try {
    beginRoute(cf, 'q11', 'a');
    const steps = routeSteps('q11', 'a');
    cf.reposition();
    cf.click(`[data-career-target="${steps[0].object}"]`);
    cf.click(`[data-career-option="${steps[0].solution[0]}"]`);
    assert.equal(cf.ctl.step.id, 'q11a-read-signs', 'đang ở khâu chứng cứ');
    const rev0 = cf.ctl.state.revision;
    const sel0 = [...cf.ctl.state.active.selection];
    assert.equal(cf.ctl.observeObject('pot'), true, 'bấm nồi trong cảnh là lệnh quan sát hợp lệ (được chọn vật)');
    assert.equal(cf.ctl.state.revision, rev0, 'quan sát vật suy đoán KHÔNG commit gì');
    assert.deepEqual([...cf.ctl.state.active.selection], sel0, 'KHÔNG tự đánh dấu căn cứ bị cấm (q11a-pot-guess)');
    assert.equal(qsa(cf.root, '[data-career-option="q11a-pot-guess"]')[0].getAttribute('aria-pressed'), 'false',
      'thẻ suy đoán vẫn chưa được chọn');
    assert.ok(cf.toasts.some((t) => t.includes('chưa chứng minh')), 'UI giải thích vì sao vật chưa đủ căn cứ');
  } finally { cf.dispose(); }
});

test('chứng cứ: observeObject (dispatch 3D thật) cho trạng thái action TƯƠNG ĐƯƠNG selectObject + onOption', async () => {
  const mk = () => {
    const c = makeCareer();
    beginRoute(c, 'q11', 'a');
    const s0 = routeSteps('q11', 'a')[0];
    c.reposition();
    c.click(`[data-career-target="${s0.object}"]`);
    c.click(`[data-career-option="${s0.solution[0]}"]`);
    return c;
  };
  const ca = mk(), cb = mk();
  try {
    assert.equal(ca.ctl.step.id, 'q11a-read-signs', 'hai controller cùng vào khâu chứng cứ');
    const trail = [['document', 'q11a-order'], ['tray', 'q11a-swapped-labels'], ['supplies', 'q11a-supply-cards']];
    for (const [object, opt] of trail) { // đường UI: chọn vật rồi bấm thẻ dấu hiệu
      assert.equal(ca.ctl.selectObject(object), true, `chọn ${object} qua đạo cụ`);
      ca.click(`[data-career-option="${opt}"]`);
    }
    for (const [object, opt] of trail) { // đường 3D thật: một lệnh quan sát tự chọn vật + ghi dấu
      assert.equal(cb.ctl.observeObject(object), true, `observeObject(${object}) phải tự chọn vật trong cảnh`);
      assert.equal(qsa(cb.root, `[data-career-target="${object}"]`)[0].getAttribute('aria-pressed'), 'true',
        'UI phản ánh đúng vật đang chọn sau observeObject');
      assert.equal(qsa(cb.root, `[data-career-option="${opt}"]`)[0].getAttribute('aria-pressed'), 'true',
        'dấu hiệu tương ứng được ghi');
    }
    ca.click(`[data-career-option="${EVIDENCE_CONFIRM}"]`);
    cb.click(`[data-career-option="${EVIDENCE_CONFIRM}"]`);
    assert.deepEqual(cb.ctl.state, ca.ctl.state,
      'hai đường phải ra CÙNG một trạng thái (revision, selection, history)');
    assert.equal(cb.ctl.step.id, 'q11a-model', 'chốt chứng cứ xong hai bên chuyển khâu như nhau');
  } finally { ca.dispose(); cb.dispose(); }
});

// ===========================================================================
//  KHOÁ VẬT LÝ THEO KHOẢNG CÁCH — xa bàn: khoá hết; go + tới nơi: mở
// ===========================================================================
test('khoá vật lý theo khoảng cách: xa bàn mọi đạo cụ/lựa chọn bị khoá; Dẫn đường + tới nơi mới mở lại', async () => {
  const cg = makeCareer();
  try {
    pos.x += 400; // fixture đứng rất xa bếp trước khi nhận đơn
    cg.ctl.open();
    assert.equal(cg.mode(), 'board', 'mở bảng không phụ thuộc khoảng cách');
    cg.click('[data-career-quest="q11"]');
    cg.click('[data-career-route="a"]');
    const nav = cg.navCalls[cg.navCalls.length - 1];
    assert.ok(nav, 'nhận đơn khi ở xa phải điều phối đi tới');
    assert.equal(nav.location.id, 'kitchen', 'navigate trỏ đúng bếp');
    assert.equal(nav.opts.carrying, false, 'kitchen không mang hàng giao');
    assert.equal(nav.opts.walk, false, 'xa quá ngưỡng tự đi bộ → walk=false');
    nav.opts.onArrive(); // fixture CHƯA di chuyển — vẫn đứng xa
    assert.equal(cg.mode(), 'run', 'onArrive mở màn khâu dù chưa tới nơi');
    const targets = qsa(cg.root, '[data-career-target]');
    assert.ok(targets.length >= 1 && targets.every((el) => el.disabled === true), 'xa bàn: mọi nút đạo cụ bị khoá');
    const opts = qsa(cg.root, '[data-career-option]');
    assert.ok(opts.length >= 1 && opts.every((el) => el.disabled === true), 'xa bàn: mọi lựa chọn bị khoá');
    assert.ok(qsa(cg.root, '[data-career-act="go"]').length >= 1,
      'hiện lối Dẫn đường (nút trên bàn + nút go trên HUD đều dùng data-career-act="go")');
    assert.equal(cg.ctl.selectObject('document'), false, 'chọn vật 3D bị chặn khi xa bàn');
    assert.equal(cg.ctl.observeObject('document'), false, 'quan sát 3D bị chặn khi xa bàn');
    cg.reposition(); // fixture di chuyển tới bàn
    cg.ctl.update(0.3);
    assert.ok(qsa(cg.root, '[data-career-target]').every((el) => el.disabled === false), 'tới nơi: đạo cụ mở khoá');
    const s0 = routeSteps('q11', 'a')[0];
    assert.ok(qsa(cg.root, '[data-career-option]').every((el) => el.disabled === true),
      'tới nơi nhưng CHƯA chọn vật: lựa chọn vẫn khoá theo hợp đồng (cần chọn đạo cụ trước)');
    cg.click(`[data-career-target="${s0.object}"]`);
    assert.ok(qsa(cg.root, '[data-career-option]').every((el) => el.disabled === false),
      'tới nơi + đã chọn vật: lựa chọn mở khoá');
    cg.click(`[data-career-option="${s0.solution[0]}"]`);
    assert.equal(cg.ctl.state.revision, 2, 'gần bàn thì thao tác commit bình thường');
    cancelActive(cg);
  } finally { cg.dispose(); }
});

// ===========================================================================
//  7 ĐƯỜNG MỚI (q11a/b, q12a/b, q13a/b/c) QUA UI THẬT — cửa nhập (gates) đủ:
//  q12 cần xong q11; q13a cần dấu ấn an-labels + xong q12; q13b cần an-samples.
// ===========================================================================
const ch = makeCareer();

test('Q11a tự làm qua UI: đủ mục tiêu trên bàn + bảng chứng cứ theo vật; dấu ấn an-labels; An ghi 1 phép kiểm', async () => {
  beginRoute(ch, 'q11', 'a');
  playChapterRoute(ch, 'q11', 'a');
  assert.equal(ch.outcomeCards('an-labels').length, 1, 'RESULT có dấu ấn [data-career-outcome="an-labels"]');
  assert.equal(ch.ctl.state.completed.q11.assisted, false, 'tự làm trọn, không có hỗ trợ');
  const st = helperStateOf(ch);
  assert.ok(st && st.trained === true && st.lessonCount === 1, 'An ghi đúng 1 phép kiểm tự làm');
  assert.equal(chapterRoot(ch).userData.careerHelperMode, 'trained', 'chế độ An chuyển sang đã tự kiểm');
});

test('Q11b tự làm: dấu ấn an-samples; bài học trên bảng khớp ĐỦ proofs tự làm (label-check + sample-check)', async () => {
  ch.click('[data-career-act="board"]');
  beginRoute(ch, 'q11', 'b');
  playChapterRoute(ch, 'q11', 'b');
  assert.equal(ch.outcomeCards('an-samples').length, 1, 'RESULT có dấu ấn an-samples');
  ch.click('[data-career-act="board"]');
  assert.ok(ch.outcomeCards('an-labels').length >= 1 && ch.outcomeCards('an-samples').length >= 1,
    'proofs tự làm đủ cả hai dấu ấn trên bảng');
  const lessons = qsa(ch.root, '[data-career-lesson]').map((el) => el.getAttribute('data-career-lesson')).sort();
  assert.deepEqual(lessons, ['label-check', 'sample-check'], 'bảng ghi đủ 2 bài học tự làm');
  const st = helperStateOf(ch);
  assert.equal(st.lessonCount, lessons.length, 'số phép kiểm của An khớp bài học trên bảng');
  assert.equal(st.trained, true, 'An ở chế độ đã tự kiểm');
  assert.deepEqual(ch.ctl.state.completed.q11.mastery.a, routeSteps('q11', 'a').map((s) => s.id),
    'mastery đường a GIỮ NGUYÊN sau khi replay đường b');
});

test('Q12a tự làm (cửa: cần xong q11): An theo sang xưởng; hộp gắn userData.careerRepair "pin" + chốt mới hiện vật lý', async () => {
  beginRoute(ch, 'q12', 'a');
  assert.equal(chapterRoot(ch).userData.careerLocation, 'joinery', 'An theo chương sang xưởng mộc');
  assert.equal(mealBoxGroups(ch)[0]?.userData.careerRepair ?? null, null, 'chưa sửa: hộp chưa mang careerRepair');
  playChapterRoute(ch, 'q12', 'a');
  assert.equal(mealBoxGroups(ch)[0].userData.careerRepair, 'pin', 'đường a: hộp mang careerRepair "pin"');
  assert.equal(findNamed(ch, 'career:repair:pin').filter(effVisible).length, 1, 'chốt mới hiện vật lý trên hộp');
  assert.equal(findNamed(ch, 'career:repair:slat').filter(effVisible).length, 0, 'nẹp KHÔNG hiện ở đường pin');
  assert.equal(ch.outcomeCards('repair-pin').length, 1, 'RESULT có dấu ấn repair-pin');
});

test('Q12b tự làm: replay XOÁ repair của đường cũ rồi hộp đổi sang careerRepair "slat" — vật lý khác hẳn đường a', async () => {
  beginRoute(ch, 'q12', 'b');
  assert.equal(mealBoxGroups(ch)[0].userData.careerRepair ?? null, null,
    'run đường b mới: dấu sửa đường a không còn trên hộp');
  playChapterRoute(ch, 'q12', 'b');
  assert.equal(mealBoxGroups(ch)[0].userData.careerRepair, 'slat', 'đường b: hộp mang careerRepair "slat"');
  assert.equal(findNamed(ch, 'career:repair:slat').filter(effVisible).length, 1, 'nẹp mới hiện vật lý');
  assert.equal(findNamed(ch, 'career:repair:pin').filter(effVisible).length, 0, 'chốt đường a không còn hiện');
  assert.equal(ch.outcomeCards('repair-slat').length, 1, 'RESULT có dấu ấn repair-slat');
});

test('Q13a tự làm (cửa: an-labels + xong q12): khâu chứng cứ ở stage-rear dùng Dẫn đường đúng mốc; dấu ấn market-labels', async () => {
  beginRoute(ch, 'q13', 'a');
  assert.equal(chapterRoot(ch).userData.careerLocation, 'stage', 'An ở sân tập');
  const box = findNamed(ch, 'career:stage:returned-box')[0];
  assert.ok(box && effVisible(box), 'sân kể phải dùng lại chiếc hộp đã sửa ở xưởng');
  assert.equal(box.userData.careerRepair, 'slat', 'buổi chợ dùng đúng chiếc hộp có nẹp của lần bàn giao gần nhất');
  playChapterRoute(ch, 'q13', 'a'); // arriveForStep khẳng định go → 'stage-rear'
  assert.equal(ch.outcomeCards('market-labels').length, 1, 'RESULT có dấu ấn market-labels');
});

test('Q13b tự làm (cửa: an-samples + xong q12): trọn đường qua UI với mốc stage-rear; dấu ấn market-samples', async () => {
  ch.click('[data-career-act="board"]');
  beginRoute(ch, 'q13', 'b');
  playChapterRoute(ch, 'q13', 'b');
  assert.equal(ch.outcomeCards('market-samples').length, 1, 'RESULT có dấu ấn market-samples');
});

test('Q13c tự làm (cửa: xong q12): đường một người kể với mốc stage-rear; chương mới 3/3 · Hoàn thành', async () => {
  ch.click('[data-career-act="board"]');
  beginRoute(ch, 'q13', 'c');
  playChapterRoute(ch, 'q13', 'c');
  assert.equal(ch.outcomeCards('market-solo').length, 1, 'RESULT có dấu ấn market-solo');
  ch.click('[data-career-act="board"]');
  assert.ok(qsa(ch.root, '[data-career-chapter="mua-mua"]')[0].textContent.includes('Hoàn thành'),
    'chương mới phải hiển thị 3/3 · Hoàn thành');
  const st = helperStateOf(ch);
  assert.equal(st.chapterComplete, true, 'helper state phải báo chương đã xong');
});

test('An sau q13: GIỮ sân khấu khi mở family khác; pause/resume không nhân bản; low quality chỉ bản tên + state presence', async () => {
  beginRoute(ch, 'q01', 'a'); // replay nhiệm vụ cũ ở family bếp — chapter đã xong
  const root = chapterRoot(ch);
  assert.equal(root.userData.careerLocation, 'stage', 'An KHÔNG bị kéo sang bếp — vẫn ở sân theo chương đã xong');
  assert.equal(root.userData.careerHelperMode, 'checking', 'chế độ cùng nghiệm thu khi chương xong mà An có bài học');
  assert.equal(careerChapterRoots(ch).length, 1, 'không nhân bản nhóm An trong scene');
  cancelActive(ch);
  assert.equal(chapterRoot(ch).userData.careerLocation, 'stage', 'trả đơn xong An vẫn ở sân');
  ch.ctl.pause();
  assert.equal(careerChapterRoots(ch).length, 0, 'pause phải gỡ An khỏi scene');
  ch.ctl.resume();
  const again = chapterRoot(ch);
  assert.equal(again, root, 'resume gắn lại ĐÚNG nhóm cũ (không dựng bản sao)');
  assert.equal(again.userData.careerLocation, 'stage', 'resume vẫn ở sân khấu');
  assert.equal(again.userData.careerHelperState.chapterComplete, true, 'state presence còn sau resume');
  assert.equal(findNamed(ch, 'career-helper:rig-socket')[0].children.length, 0, 'low quality: không dựng người');
  assert.ok(findNamed(ch, 'career-helper:nameplate-stand')[0].children.length >= 3, 'low quality: bản tên hiện diện');
  ch.dispose();
});

// ===========================================================================
//  LEGACY q01 — cùng bếp nhưng đạo cụ theo đường: paired-labels chỉ c, sample-note chỉ b
// ===========================================================================
test('q01 a/c cùng bếp nhưng đạo cụ riêng: HAI KHAY ĐÃ ĐỐI NHÃN chỉ hiện ở c, MẺ THỬ chỉ hiện ở b', async () => {
  const cl = makeCareer();
  try {
    const paired = () => findNamed(cl, 'career:kitchen:paired-labels').filter(effVisible).length;
    const note = () => findNamed(cl, 'career:kitchen:sample-note').filter(effVisible).length;
    cl.ctl.open();
    beginRoute(cl, 'q01', 'a');
    assistWholeRoute(cl, 'q01', 'a');
    assert.equal(paired(), 0, 'q01a: KHÔNG có bảng hai khay đối nhãn');
    assert.equal(note(), 0, 'q01a: KHÔNG có ghi mẻ thử');
    beginRoute(cl, 'q01', 'c');
    assistWholeRoute(cl, 'q01', 'c');
    assert.equal(paired(), 1, 'q01c: bảng HAI KHAY ĐÃ ĐỐI NHÃN hiện');
    assert.equal(note(), 0, 'q01c: vẫn không có ghi mẻ thử');
    beginRoute(cl, 'q01', 'b');
    assistWholeRoute(cl, 'q01', 'b');
    assert.equal(paired(), 0, 'q01b: bảng đối nhãn ẩn trở lại (đạo cụ theo run hiện tại)');
    assert.equal(note(), 1, 'q01b: ghi MẺ THỬ · ĐÃ CHỈNH NHIỆT hiện');
  } finally { cl.dispose(); }
});

// --- tổng -------------------------------------------------------------------
try { await vite.close(); } catch { /* đã đóng */ }
const total = passed + failed;
console.log(failed === 0
  ? `\n✅ Đã qua ${passed}/${total} test career-controller.`
  : `\n✗ ${failed}/${total} test career-controller TRƯỢT (xem ✗ ở trên — KHÔNG vá implementation, báo main).`);
if (failed) process.exit(1);
