// ============================================================================
//  TEST · AI TRONG GAME — LỊCH SỬ HỎI ĐÁP, LƯỢT LUẬN CHẠY NỀN, MÁY CHỦ NPC (T1–T31)
//  Việc «AI trong game: trả lời chậm + mất lịch sử khi đóng bảng hỏi» — WORK_RULES.md §1;
//  thiết kế: docs/designs/AI-CHAT-LICH-SU-VA-DO-TRE-2026-11-25.md (mục «tests» T1–T31).
//
//    node scripts/test-game-chat-history.mjs                # chạy tất cả (trên cây nguồn hiện có)
//    node scripts/test-game-chat-history.mjs --only=T10,V1  # chỉ chạy một số mục (khi sửa test)
//    node scripts/test-game-chat-history.mjs --tree=git:HEAD   # chạy trên bản ĐÃ COMMIT của 6 file việc này sửa
//    HQ_CHAT_TEST_VERBOSE=1 node scripts/test-game-chat-history.mjs   # in cả log game đã gom
//
//  Node thuần: KHÔNG mạng, KHÔNG trình duyệt, KHÔNG server.
//    · DOM giả tối giản (khuôn scripts/test-saga-world-ui.mjs:30-450) + bộ phân tích innerHTML nhỏ
//      (thẻ, class, thuộc tính, text) + MutationObserver giả THẬT SỰ bắn callback khi DOM đổi;
//    · askAI THẬT của src/engine/ai.js + fetch giả trả SSE (khuôn scripts/measure-ai-latency.mjs:364-386);
//    · handleNpcChat THẬT của worker/npc-chat.js + KV / Durable Object / mô hình giả, mỗi I/O trễ 20 ms;
//    · localStorage giả có hạn mức (ký tự) và độ trễ ghi theo byte.
//
//  ĐỎ TRƯỚC — XANH SAU. Trên mã TRƯỚC khi sửa: các mục ghi «(đỏ trước)» phải ✗ vì THIẾU TÍNH NĂNG
//  (thiếu src/game/chat-store.js; đóng bảng là huỷ request; không có [data-role=status]; nút gửi không
//  có «Dừng»; máy chủ NPC đọc I/O tuần tự…), các mục ghi «(giữ xanh)» phải ✓. Sau khi sửa: tất cả ✓.
//  DÒNG TỔNG KẾT in kèm trạng thái cây nguồn («TRƯỚC SỬA» / «SỬA DỞ» / «ĐÃ SỬA»): «43/43 đạt» chỉ có nghĩa
//  trên cây ĐÃ SỬA — nếu dòng đó báo TRƯỚC SỬA mà test vẫn xanh thì test không kiểm gì.
//  `--tree=git:<rev>`: chạy trên bản đã commit (mặc định HEAD) của đúng 6 file việc này sửa, để CHỨNG MINH
//  ĐỎ TRƯỚC KHI SỬA mà không phải hoàn nguyên gì trên cây làm việc (không ghi gì vào repo): blob lấy bằng
//  `git show`, src/game/chat-store.js khi đó chưa tồn tại ⇒ ERR_MODULE_NOT_FOUND. Chỉ có nghĩa TRƯỚC khi bản
//  sửa được commit; sau đó <rev> đã là bản sửa ⇒ kết quả xanh.
//
//  KHÔNG kiểm được trong Node thuần (ghi trong notes của kết quả, không giả vờ đạt): vùng bấm ≥38 px,
//  tràn chữ và ảnh chụp 375×812 / 390×844 / 360×800 (fe-a11y); DevTools Network của trình duyệt thật;
//  long-task / bộ nhớ đỉnh; trình đọc màn hình; Web Locks thật; số production của máy chủ NPC;
//  hiệu năng storage trên MÁY THẬT (T10 chỉ đo số lần ghi trên storage giả — «chưa đo máy thật»).
// ============================================================================
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { registerHooks } from 'node:module';
import { buildChartFacts } from '../src/engine/chart-facts.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SELF = fileURLToPath(import.meta.url);
const CHILD = (process.argv.find((a) => a.startsWith('--child=')) || '').slice('--child='.length);
const ORIGIN = 'https://battu.god8.shop';
const MASTER_PATH = '/zai/api/paas/v4/chat/completions';
const NPC_PATH = '/api/npc/chat';
const PROBE = 'hq-chat:v1:probe';
const OWNER_KEY = (owner) => `hq-chat:v1:${owner}`;
const NOW = new Date('2026-11-23T10:30:00');
const BIRTH_A = { y: 1990, m: 5, d: 15, h: 8, mi: 30, gender: 'nam' };
const BIRTH_B = { y: 1990, m: 5, d: 15, h: 9, mi: 30, gender: 'nam' };
const TEST_TIMEOUT_MS = 60_000;
const VERBOSE = !!process.env.HQ_CHAT_TEST_VERBOSE;

// ---- in: ✓/✗ + tổng kết ra stdout, ghi chú ra stderr; log của module game được gom lại -------
const GAME_LOG = [];
const fmtArg = (x) => (x instanceof Error ? x.stack || x.message : typeof x === 'string' ? x : (() => { try { return JSON.stringify(x); } catch (_) { return String(x); } })());
for (const k of ['log', 'info', 'warn', 'error', 'debug']) {
  console[k] = (...a) => { GAME_LOG.push(`[console.${k}] ${a.map(fmtArg).join(' ')}`); if (GAME_LOG.length > 600) GAME_LOG.shift(); };
}
const out = (s = '') => process.stdout.write(`${s}\n`);
const say = (s = '') => process.stderr.write(`${s}\n`);
const shortErr = (e) => String((e && e.message !== undefined ? e.message : e) || e).replace(/^\n+/, '').split('\n').slice(0, 16).join('\n  ');
// lỗi ngoài luồng: kèm 4 khung stack đầu (bỏ khung của node:internal) để biết module nào ném
const stackErr = (e) => {
  const frames = String((e && e.stack) || '').split('\n').filter((l) => /^\s+at /.test(l) && !/node:internal/.test(l)).slice(0, 4).map((l) => l.trim().replace(/^at\s+/, 'tại '));
  return [shortErr(e), ...frames].join('\n  ');
};

// Lời hứa bị bỏ rơi = lỗi «LỖI TÁC VỤ» trong nhật ký sập (crashlog.js:55) → gom lại, test nào sinh ra thì trượt.
const UNHANDLED = [];
process.on('unhandledRejection', (e) => { UNHANDLED.push(e instanceof Error ? e : new Error(String(e))); });
process.on('uncaughtException', (e) => { UNHANDLED.push(e instanceof Error ? e : new Error(String(e))); });

// ============================================================================
//  1. HẸN GIỜ — bọc hẹn giờ thật của Node: ghi lại mọi lần hẹn, theo dõi interval, ĐỖ LẠI hẹn giờ dài
//     (≥ 60 s, vd. chờ 65 s sau khi bỏ chờ NPC) để test tự bấm thay vì ngồi chờ.
// ============================================================================
const RT = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout, setInterval: globalThis.setInterval, clearInterval: globalThis.clearInterval };
const TMR = { log: [], intervals: new Map(), parked: new Map(), seq: 1 };
const LONG_MS = 60_000;
const parkId = () => {
  const id = { _parked: TMR.seq++, hasRef: () => false, ref: () => id, unref: () => id, refresh: () => id, close: () => {}, [Symbol.toPrimitive]: () => String(id._parked) };
  return id;
};
globalThis.setTimeout = function setTimeout(fn, ms = 0, ...a) {
  const d = Math.max(0, Number(ms) || 0);
  TMR.log.push({ kind: 'timeout', ms: d });
  if (d >= LONG_MS) { const id = parkId(); TMR.parked.set(id, fn); return id; }
  return RT.setTimeout(fn, d, ...a);
};
globalThis.clearTimeout = function clearTimeout(id) { if (id && TMR.parked.has(id)) { TMR.parked.delete(id); return; } RT.clearTimeout(id); };
globalThis.setInterval = function setInterval(fn, ms = 0, ...a) {
  TMR.log.push({ kind: 'interval', ms: Math.max(0, Number(ms) || 0) });
  const id = RT.setInterval(fn, ms, ...a);
  TMR.intervals.set(id, { ms: Number(ms) || 0, fn });
  return id;
};
globalThis.clearInterval = function clearInterval(id) { TMR.intervals.delete(id); RT.clearInterval(id); };
// Bấm hẹn giờ dài = tiến cả đồng hồ Date.now() qua mốc đó (≥ 65 s): công bằng với cả cài đặt «ngủ N ms»
// lẫn cài đặt «chờ tới mốc Date.now() + N». Đồng hồ chỉ tiến, KHÔNG lùi lại (thời gian thật không đi ngược;
// mốc tuyệt đối của hàng đợi nằm ở module scope nên lùi đồng hồ sẽ làm test sau kẹt chờ).
const REAL_DATE_NOW = Date.now;
const CLOCK = { offset: 0 };
Date.now = () => REAL_DATE_NOW() + CLOCK.offset;
const fireLongTimers = () => { const fns = [...TMR.parked.values()]; TMR.parked.clear(); if (!fns.length) return; CLOCK.offset += LONG_MS + 15000; for (const fn of fns) fn(); };
const tickIntervals = (times = 1) => { for (let i = 0; i < times; i++) for (const { fn } of [...TMR.intervals.values()]) fn(); };
const sleep = (ms) => new Promise((r) => RT.setTimeout(r, ms));
const tick = () => new Promise((r) => RT.setTimeout(r, 0));
async function settle(n = 4) { for (let i = 0; i < n; i++) await tick(); }
async function waitUntil(cond, ms = 6000, label = 'điều kiện') {
  const t0 = performance.now();
  for (;;) {
    let v = false;
    try { v = cond(); } catch (_) { v = false; }
    if (v) return v;
    if (performance.now() - t0 > ms) throw new Error(`hết ${ms} ms chờ: ${label}`);
    await sleep(5);
  }
}

// ============================================================================
//  2. DOM GIẢ — khuôn scripts/test-saga-world-ui.mjs (MockNode / MockElement / bộ chọn), thêm:
//     innerHTML có bộ phân tích, text node thật, isConnected, replaceWith / replaceChildren,
//     form.<name>, nút submit thật sự gửi form, MutationObserver giả, TreeWalker (cho localizeSubtree).
// ============================================================================
const OBSERVERS = new Set();
const SCROLLS = [];          // mọi lần scrollIntoView / scrollTo / scroll: { el, how }
const INSERT_WATCHERS = [];  // hàm (el) gọi mỗi lần một phần tử được nối vào cây
const isDescendant = (node, anc) => { for (let n = node; n; n = n.parentNode) if (n === anc) return true; return false; };
function* elementsOf(node) { if (node.nodeType === 1) { yield node; for (const c of node._cn) yield* elementsOf(c); } }
function* descendants(node) { for (const c of node._cn) { yield c; yield* descendants(c); } }
// form.<name>: ô nhập gắn với form TỔ TIÊN gần nhất (HTML §4.10). Tháo một subtree: nếu form vẫn nằm trong subtree đó
// (ô nhập vẫn là hậu duệ của form) thì liên kết GIỮ NGUYÊN như trình duyệt; chỉ gỡ khi ô nhập tách khỏi form.
function formNamed(el, on, removedSubtree = null) {
  const name = el._attrs.get('name');
  if (!name) return;
  const form = el.closest('form');
  if (!form) return;
  if (on) { if (!(name in form)) Object.defineProperty(form, name, { value: el, writable: true, configurable: true, enumerable: false }); }
  else if (removedSubtree && removedSubtree.contains(form)) return;
  else if (form[name] === el) delete form[name];
}
function reportMutation(target, rec) {
  if (!OBSERVERS.size) return;
  rec.target = target;
  for (const ob of [...OBSERVERS]) {
    if (ob._disconnected) continue;
    for (const { target: t, opts } of ob._targets) {
      if (t !== target && !(opts.subtree && isDescendant(target, t))) continue;
      ob._queue(rec);
    }
  }
}
class MMockMutationObserver {
  constructor(cb) { this._cb = cb; this._targets = []; this._pending = []; this._queued = false; this._disconnected = false; OBSERVERS.add(this); }
  observe(target, opts = {}) { if (target) this._targets.push({ target, opts }); }
  disconnect() { this._disconnected = true; this._targets = []; this._pending = []; OBSERVERS.delete(this); }
  takeRecords() { const r = this._pending; this._pending = []; return r; }
  _queue(rec) {
    this._pending.push(rec);
    if (this._queued) return;
    this._queued = true;
    Promise.resolve().then(() => { // như MutationObserver thật: giao sau khi vi mô nhiệm vụ hiện tại xong
      this._queued = false;
      if (this._disconnected) return;
      const recs = this._pending; this._pending = [];
      if (recs.length) this._cb.call(this, recs, this);
    });
  }
}
function normEvent(raw, target) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const e = {
    type: String(src.type ?? ''), target: src.target ?? target, currentTarget: null, eventPhase: 0,
    bubbles: src.bubbles !== false, cancelable: src.cancelable !== false, defaultPrevented: !!src.defaultPrevented,
    _stop: false, _stopNow: false,
    preventDefault() { if (e.cancelable) { e.defaultPrevented = true; try { src.preventDefault?.(); } catch (_) { /* bỏ */ } } },
    stopPropagation() { e._stop = true; try { src.stopPropagation?.(); } catch (_) { /* bỏ */ } },
    stopImmediatePropagation() { e._stop = true; e._stopNow = true; try { src.stopImmediatePropagation?.(); } catch (_) { /* bỏ */ } },
  };
  return new Proxy(e, { get(t, p) { if (p in t) return t[p]; const v = src[p]; return typeof v === 'function' ? v.bind(src) : v; }, set(t, p, v) { t[p] = v; return true; } });
}
class MNode {
  constructor(doc) { this.ownerDocument = doc; this.parentNode = null; this._cn = []; this._ls = []; }
  get nodeType() { return 0; }
  get childNodes() { return this._cn; }
  get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
  get isConnected() { return isDescendant(this, this.ownerDocument); }
  hasChildNodes() { return this._cn.length > 0; }
  contains(o) { return !!o && isDescendant(o, this); }
  isSameNode(o) { return o === this; }
  getRootNode() { let n = this; while (n.parentNode) n = n.parentNode; return n; }
  _insert(node, ref) {
    if (!node) throw new TypeError('test-DOM: node rỗng');
    if (node.nodeType === 9) throw new Error('test-DOM: không nối document');
    if (node === this || isDescendant(this, node)) throw new Error('test-DOM: nối node vào chính nó hoặc vào con của nó');
    if (node.parentNode) node.parentNode._detach(node, false);
    const at = ref ? this._cn.indexOf(ref) : this._cn.length;
    if (ref && at < 0) throw new Error('test-DOM: ref không phải con');
    node.parentNode = this;
    this._cn.splice(at, 0, node);
    if (node.nodeType === 1) for (const d of elementsOf(node)) { formNamed(d, true); for (const w of [...INSERT_WATCHERS]) w(d); }
    reportMutation(this, { type: 'childList', addedNodes: [node], removedNodes: [] });
    return node;
  }
  _detach(node, report = true) {
    const i = this._cn.indexOf(node);
    if (i < 0) return node;
    if (node.nodeType === 1) for (const d of elementsOf(node)) formNamed(d, false, node);
    this._cn.splice(i, 1);
    node.parentNode = null;
    if (report) reportMutation(this, { type: 'childList', addedNodes: [], removedNodes: [node] });
    return node;
  }
  appendChild(node) { return this._insert(node, null); }
  append(...nodes) { for (const n of nodes) { if (n == null) continue; this._insert(typeof n === 'string' ? this.ownerDocument.createTextNode(n) : n, null); } }
  prepend(...nodes) { const ref = this._cn[0] || null; for (const n of nodes) { if (n == null) continue; this._insert(typeof n === 'string' ? this.ownerDocument.createTextNode(n) : n, ref); } }
  insertBefore(node, ref) { return this._insert(node, ref == null ? null : ref); }
  replaceChildren(...nodes) {
    const removed = [...this._cn];
    for (const r of removed) this._detach(r, false);
    const added = [];
    for (const n of nodes) { if (n == null) continue; const x = typeof n === 'string' ? this.ownerDocument.createTextNode(n) : n; this._insert(x, null); added.push(x); }
    if (removed.length || added.length) reportMutation(this, { type: 'childList', addedNodes: added, removedNodes: removed });
  }
  remove() { if (this.parentNode) this.parentNode._detach(this); }
  replaceWith(...nodes) {
    const p = this.parentNode;
    if (!p) return;
    for (const n of nodes) { if (n == null) continue; p._insert(typeof n === 'string' ? p.ownerDocument.createTextNode(n) : n, this); }
    p._detach(this);
  }
  addEventListener(type, fn, opts = false) {
    if (typeof fn !== 'function') return;
    const capture = typeof opts === 'boolean' ? opts : Boolean(opts?.capture);
    this._ls.push({ type: String(type), fn, capture, once: !!(opts && typeof opts === 'object' && opts.once) });
  }
  removeEventListener(type, fn, opts = false) {
    const capture = typeof opts === 'boolean' ? opts : Boolean(opts?.capture);
    this._ls = this._ls.filter((l) => !(l.type === String(type) && l.fn === fn && l.capture === capture));
  }
  dispatchEvent(raw) {
    const e = normEvent(raw, this);
    const chain = [];
    for (let c = this.parentNode; c; c = c.parentNode) chain.unshift(c);
    const fire = (node, cap) => {
      e.currentTarget = node;
      for (const l of [...node._ls]) {
        if (l.type !== e.type || l.capture !== cap) continue;
        if (l.once) node.removeEventListener(l.type, l.fn, { capture: cap });
        l.fn.call(node, e);
        if (e._stopNow) return;
      }
      if (!cap && node === this) { const h = node[`on${e.type}`]; if (typeof h === 'function') h.call(node, e); }
    };
    for (const a of chain) { if (e._stop) break; fire(a, true); }
    if (!e._stop) fire(this, true);
    if (!e._stop) fire(this, false);
    if (!e._stop && e.bubbles) for (let i = chain.length - 1; i >= 0; i--) { if (e._stop) break; fire(chain[i], false); }
    return !e.defaultPrevented;
  }
}
class MText extends MNode {
  constructor(data, doc) { super(doc); this._data = String(data ?? ''); }
  get nodeType() { return 3; }
  get nodeName() { return '#text'; }
  get data() { return this._data; }
  set data(v) { this._set(v); }
  get nodeValue() { return this._data; }
  set nodeValue(v) { this._set(v); }
  get textContent() { return this._data; }
  set textContent(v) { this._set(v); }
  _set(v) { v = String(v ?? ''); if (v === this._data) return; this._data = v; reportMutation(this, { type: 'characterData' }); }
}
// ---- bộ chọn CSS nhỏ: tag, #id, .class, [attr], [attr=v], :not(...), tổ tiên « » và con trực tiếp «>» ----
const SEL_CACHE = new Map();
const SEL_RE = /([ >]+)|([a-zA-Z][\w-]*|\*)|#([\w-]+)|\.([\w-]+)|\[([\w:-]+)(?:([\^$*~|]?=)\s*"?([^\]"<>]*?)"?\s*)?\]|:([\w-]+)(?:\(([^)]*)\))?/g;
function compileSelector(sel) {
  let c = SEL_CACHE.get(sel);
  if (c) return c;
  c = String(sel).split(',').map((g) => g.trim()).filter(Boolean).map((g) => {
    const steps = [];
    let pending = ' ', open = false, m;
    SEL_RE.lastIndex = 0;
    while ((m = SEL_RE.exec(g))) {
      if (m[1]) { pending = m[1].includes('>') ? '>' : ' '; open = false; continue; }
      const tok = m[2] !== undefined ? { tag: m[2] === '*' ? null : m[2].toUpperCase() }
        : m[3] !== undefined ? { id: m[3] }
          : m[4] !== undefined ? { cls: m[4] }
            : m[5] !== undefined ? { attr: [m[5].toLowerCase(), m[6] || null, m[7] == null ? null : m[7]] }
              : { pseudo: [':'.concat(m[8]), m[9] || ''] };
      if (open && steps.length) steps[steps.length - 1].toks.push(tok);
      else { steps.push({ comb: pending, toks: [tok] }); open = true; }
      pending = ' ';
    }
    return steps;
  });
  SEL_CACHE.set(sel, c);
  return c;
}
function matchTok(el, tok) {
  if (tok.tag && el._tag !== tok.tag) return false;
  if (tok.id && el.id !== tok.id) return false;
  if (tok.cls && !el._cls.has(tok.cls)) return false;
  if (tok.attr) {
    const [n, op, v] = tok.attr;
    if (!el._attrs.has(n)) return false;
    if (op) { const cur = el._attrs.get(n); const ok = op === '=' ? cur === v : op === '^=' ? cur.startsWith(v) : op === '$=' ? cur.endsWith(v) : op === '*=' ? cur.includes(v) : op === '~=' ? cur.split(/\s+/).includes(v) : true; if (!ok) return false; }
  }
  if (tok.pseudo && tok.pseudo[0] === ':not') { const sub = compileSelector(tok.pseudo[1])[0]; if (sub && sub.length === 1 && sub[0].toks.every((t) => matchTok(el, t))) return false; }
  return true;
}
const matchCompound = (el, step) => step.toks.every((t) => matchTok(el, t));
function matchFrom(node, i, steps) {
  if (i === 0) return true;
  for (let a = node.parentElement; a && a.nodeType === 1; a = a.parentElement) {
    if (matchCompound(a, steps[i - 1]) && matchFrom(a, i - 1, steps)) return true;
    if (steps[i].comb === '>') break;
  }
  return false;
}
function matchesEl(el, sel) {
  if (!el || el.nodeType !== 1) return false;
  return compileSelector(sel).some((steps) => steps.length > 0 && matchCompound(el, steps[steps.length - 1]) && matchFrom(el, steps.length - 1, steps));
}
// ---- bộ phân tích innerHTML nhỏ: thẻ mở/đóng, thẻ rỗng, thuộc tính, thực thể HTML, text ----------
const VOID_TAGS = new Set(['AREA', 'BASE', 'BR', 'COL', 'EMBED', 'HR', 'IMG', 'INPUT', 'LINK', 'META', 'PARAM', 'SOURCE', 'TRACK', 'WBR']);
const NAMED_ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
const decodeEntities = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
  .replace(/&([a-z]+);/gi, (m, n) => (Object.hasOwn(NAMED_ENT, n.toLowerCase()) ? NAMED_ENT[n.toLowerCase()] : m));
const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ATTR_RE = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]*)))?/g;
function parseInto(parent, html) {
  const doc = parent.ownerDocument;
  const stack = [parent];
  let i = 0;
  const n = html.length;
  const text = (s) => { if (s) stack[stack.length - 1].appendChild(doc.createTextNode(decodeEntities(s))); };
  while (i < n) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { text(html.slice(i)); break; }
    if (lt > i) text(html.slice(i, lt));
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt + 4); i = e < 0 ? n : e + 3; continue; }
    if (html.startsWith('</', lt)) {
      const e = html.indexOf('>', lt);
      const name = html.slice(lt + 2, e < 0 ? n : e).trim().toUpperCase();
      for (let k = stack.length - 1; k > 0; k--) if (stack[k].tagName === name) { stack.length = k; break; }
      i = (e < 0 ? n : e) + 1;
      continue;
    }
    if (html[lt + 1] === '!' || html[lt + 1] === '?') { const e = html.indexOf('>', lt); i = (e < 0 ? n : e) + 1; continue; }
    let j = lt + 1, q = null;
    while (j < n) { const c = html[j]; if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '>') break; j++; }
    const inner = html.slice(lt + 1, j);
    i = j + 1;
    const selfClose = inner.endsWith('/');
    const body = selfClose ? inner.slice(0, -1) : inner;
    const m = /^([a-zA-Z][^\s/>]*)/.exec(body);
    if (!m) continue;
    const el = doc.createElement(m[1]);
    ATTR_RE.lastIndex = 0;
    let a;
    while ((a = ATTR_RE.exec(body.slice(m[1].length)))) { if (!a[1]) continue; el.setAttribute(a[1], decodeEntities(a[2] ?? a[3] ?? a[4] ?? '')); }
    stack[stack.length - 1].appendChild(el);
    if (!selfClose && !VOID_TAGS.has(el.tagName)) stack.push(el);
  }
}
const ser = (node) => {
  if (node.nodeType === 3) return escapeHtml(node._data);
  if (node.nodeType !== 1) return '';
  const attrs = [...node._attrs].map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${escapeHtml(v)}"`)).join('');
  const open = `<${node._tag.toLowerCase()}${attrs}>`;
  if (VOID_TAGS.has(node._tag)) return open;
  return `${open}${node._cn.map(ser).join('')}</${node._tag.toLowerCase()}>`;
};
function submitForm(form) {
  form._submits = (form._submits || 0) + 1;
  const ok = form.dispatchEvent({ type: 'submit', bubbles: true, cancelable: true });
  if (ok) form._navigations = (form._navigations || 0) + 1; // không ai preventDefault → trình duyệt sẽ rời trang
  return ok;
}
class MElement extends MNode {
  constructor(tag, doc) {
    super(doc);
    this._tag = String(tag).toUpperCase();
    this._attrs = new Map();
    this._cls = new Set();
    this.style = {};
    if (this._tag === 'INPUT' || this._tag === 'TEXTAREA' || this._tag === 'SELECT') this.value = '';
    const self = this;
    this.classList = {
      add: (...cs) => { let ch = false; for (const c of cs) { if (c && !self._cls.has(String(c))) { self._cls.add(String(c)); ch = true; } } if (ch) self._syncClass(); },
      remove: (...cs) => { let ch = false; for (const c of cs) { if (self._cls.delete(String(c))) ch = true; } if (ch) self._syncClass(); },
      contains: (c) => self._cls.has(String(c)),
      toggle: (c, f) => { const on = f === undefined ? !self._cls.has(c) : !!f; if (on) self._cls.add(String(c)); else self._cls.delete(String(c)); self._syncClass(); return on; },
    };
    this.dataset = new Proxy({}, {
      get: (_, p) => self.getAttribute(`data-${String(p).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`),
      set: (_, p, v) => { self.setAttribute(`data-${String(p).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`, String(v)); return true; },
      has: (_, p) => self.hasAttribute(`data-${String(p).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`),
      deleteProperty: (_, p) => { self.removeAttribute(`data-${String(p).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`); return true; },
    });
  }
  get nodeType() { return 1; }
  get tagName() { return this._tag; }
  get nodeName() { return this._tag; }
  get localName() { return this._tag.toLowerCase(); }
  _syncClass() { if (this._cls.size) this._attrs.set('class', [...this._cls].join(' ')); else this._attrs.delete('class'); }
  get id() { return this._attrs.get('id') || ''; }
  set id(v) { if (v) this._attrs.set('id', String(v)); else this._attrs.delete('id'); }
  get className() { return [...this._cls].join(' '); }
  set className(v) { this._cls = new Set(String(v || '').split(/\s+/).filter(Boolean)); this._syncClass(); }
  get hidden() { return this._attrs.has('hidden'); }
  set hidden(v) { if (v) this._attrs.set('hidden', ''); else this._attrs.delete('hidden'); }
  get disabled() { return this._attrs.has('disabled'); }
  set disabled(v) { if (v) this._attrs.set('disabled', ''); else this._attrs.delete('disabled'); }
  get open() { return this._attrs.has('open'); }
  set open(v) { if (v) this._attrs.set('open', ''); else this._attrs.delete('open'); }
  get type() { const v = this._attrs.get('type'); if (v != null) return v; return this._tag === 'BUTTON' ? 'submit' : ''; }
  set type(v) { this._attrs.set('type', String(v)); }
  get title() { return this._attrs.get('title') || ''; }
  set title(v) { this._attrs.set('title', String(v)); }
  get name() { return this._attrs.get('name') || ''; }
  set name(v) { this._attrs.set('name', String(v)); }
  get children() { return this._cn.filter((n) => n.nodeType === 1); }
  get firstElementChild() { return this.children[0] || null; }
  get lastElementChild() { return this.children[this.children.length - 1] || null; }
  get nextElementSibling() { const p = this.parentNode; if (!p) return null; const s = p.children; return s[s.indexOf(this) + 1] || null; }
  get textContent() { return this._cn.map((c) => c.textContent).join(''); }
  set textContent(v) { this.replaceChildren(...(String(v ?? '') ? [this.ownerDocument.createTextNode(String(v ?? ''))] : [])); }
  get innerHTML() { return this._cn.map(ser).join(''); }
  set innerHTML(html) { this.replaceChildren(); if (html != null && String(html).length) parseInto(this, String(html)); }
  setAttribute(k, v) {
    const n = String(k).toLowerCase(), val = String(v);
    if (n === 'class') { this._cls = new Set(val.split(/\s+/).filter(Boolean)); this._attrs.set('class', val); return; }
    this._attrs.set(n, val);
  }
  getAttribute(k) { const n = String(k).toLowerCase(); return this._attrs.has(n) ? this._attrs.get(n) : null; }
  hasAttribute(k) { return this._attrs.has(String(k).toLowerCase()); }
  removeAttribute(k) { const n = String(k).toLowerCase(); if (n === 'class') this._cls = new Set(); this._attrs.delete(n); }
  toggleAttribute(k, f) { const has = this.hasAttribute(k); const on = f === undefined ? !has : !!f; if (on) this.setAttribute(k, ''); else this.removeAttribute(k); return on; }
  get attributes() { return [...this._attrs].map(([name, value]) => ({ name, value })); }
  matches(sel) { return matchesEl(this, sel); }
  closest(sel) { for (let c = this; c && c.nodeType === 1; c = c.parentNode) if (matchesEl(c, sel)) return c; return null; }
  querySelectorAll(sel) { return [...descendants(this)].filter((n) => matchesEl(n, sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  focus() { if (this.ownerDocument) this.ownerDocument._active = this; this.dispatchEvent({ type: 'focus', bubbles: false }); }
  blur() { if (this.ownerDocument && this.ownerDocument._active === this) this.ownerDocument._active = null; this.dispatchEvent({ type: 'blur', bubbles: false }); }
  scrollIntoView() { SCROLLS.push({ el: this, how: 'scrollIntoView' }); }
  scrollTo() { SCROLLS.push({ el: this, how: 'scrollTo' }); }
  scroll() { SCROLLS.push({ el: this, how: 'scroll' }); }
  get scrollTop() { return this._st || 0; }
  set scrollTop(v) { this._st = Number(v) || 0; }
  get scrollHeight() { return 1000; }
  get clientHeight() { return 400; }
  getBoundingClientRect() { return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  click() {
    if (this.disabled) return false;
    const ok = this.dispatchEvent({ type: 'click', bubbles: true, cancelable: true });
    if (ok && !this.disabled && this._tag === 'BUTTON' && this.type === 'submit') { const form = this.closest('form'); if (form) submitForm(form); }
    return ok;
  }
}
class MDocument extends MNode {
  constructor() {
    super(null);
    this.ownerDocument = this;
    this._active = null;
    this._hidden = false;
    this.title = '';
    this.documentElement = this.createElement('html');
    this.body = this.createElement('body');
    this.appendChild(this.documentElement);
    this.documentElement.appendChild(this.body);
  }
  get nodeType() { return 9; }
  get hidden() { return this._hidden; }
  set hidden(v) { this._hidden = !!v; }
  get visibilityState() { return this._hidden ? 'hidden' : 'visible'; }
  get activeElement() { return this._active; }
  get defaultView() { return globalThis.window; }
  createElement(tag) { return new MElement(tag, this); }
  createElementNS(_ns, tag) { return new MElement(tag, this); }
  createTextNode(s) { return new MText(s, this); }
  createTreeWalker(root, whatToShow = 0xFFFFFFFF) {
    const nodes = [...descendants(root)].filter((c) => (c.nodeType === 1 && (whatToShow & 1)) || (c.nodeType === 3 && (whatToShow & 4)));
    let i = -1;
    const w = { root, currentNode: root, nextNode() { i += 1; if (i >= nodes.length) return null; w.currentNode = nodes[i]; return nodes[i]; } };
    return w;
  }
  querySelectorAll(sel) { return [...descendants(this)].filter((n) => matchesEl(n, sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  getElementById(id) { return this.querySelectorAll(`#${id}`)[0] || null; }
}
// ---- cài toàn cục kiểu trình duyệt TRƯỚC khi nạp module game --------------------------------------
const DOC = new MDocument();
const WIN_TARGET = new EventTarget();
globalThis.document = DOC;
globalThis.window = new Proxy(WIN_TARGET, {
  get(t, p) { const v = Reflect.get(t, p, t); return typeof v === 'function' ? v.bind(t) : v; },
  set(t, p, v) { return Reflect.set(t, p, v, t); },
  has(t, p) { return Reflect.has(t, p); },
});
globalThis.NodeFilter = { SHOW_ALL: 0xFFFFFFFF, SHOW_ELEMENT: 1, SHOW_TEXT: 4 };
globalThis.MutationObserver = MMockMutationObserver;
globalThis.requestAnimationFrame = (cb) => RT.setTimeout(() => cb(performance.now()), 16);
globalThis.cancelAnimationFrame = (id) => RT.clearTimeout(id);
globalThis.requestIdleCallback = (cb) => RT.setTimeout(() => cb({ timeRemaining: () => 8, didTimeout: false }), 0);
globalThis.cancelIdleCallback = (id) => RT.clearTimeout(id);
function firePage(type, props = {}) {
  try { globalThis.window.dispatchEvent(Object.assign(new Event(type), props)); } catch (_) { /* bỏ */ }
  try { DOC.dispatchEvent({ type, ...props }); } catch (_) { /* bỏ */ }
}

// ============================================================================
//  3. STORAGE GIẢ — getItem / setItem / removeItem như localStorage; thêm:
//     quota (tổng số KÝ TỰ của mọi khoá), byteLatency (mỗi lần ghi tốn bytes/64K ms — bận đồng bộ như
//     localStorage thật), fail/failGet (ném theo khoá), nhật ký writes/gets để đếm số lần ghi.
//     CHƯA ĐO MÁY THẬT: chỉ đếm số lần ghi và chi phí GIẢ, không phải hiệu năng thiết bị.
// ============================================================================
function createFakeStorage({ quota = Infinity, initial = {}, byteLatency = false, fail = null, failGet = null, label = '' } = {}) {
  const m = new Map(Object.entries(initial));
  const st = {
    label, quota, byteLatency, fail, failGet, _m: m, writes: [], gets: [],
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem(k) {
      k = String(k);
      st.gets.push(k);
      if (st.failGet && st.failGet(k)) throw new DOMException(`test: getItem("${k}") ném lỗi (giả lập)`, 'UnknownError');
      return m.has(k) ? m.get(k) : null;
    },
    setItem(k, v) {
      k = String(k); v = String(v);
      const t0 = performance.now();
      const rec = { key: k, len: v.length, at: t0, ok: false };
      st.writes.push(rec);
      if (st.fail && st.fail(k, v)) { rec.err = 'nem-loi'; throw new DOMException(`test: setItem("${k}") ném lỗi (giả lập)`, 'QuotaExceededError'); }
      if (st.quota !== Infinity) {
        let other = 0;
        for (const [kk, vv] of m) if (kk !== k) other += vv.length;
        if (other + v.length > st.quota) { rec.err = 'day-kho'; throw new DOMException('test: kho đã đầy (giả lập QuotaExceededError)', 'QuotaExceededError'); }
      }
      if (st.byteLatency) { const end = performance.now() + v.length / 65536; while (performance.now() < end) { /* mỗi 64K ký tự tốn 1 ms */ } }
      rec.costMs = performance.now() - t0;
      rec.ok = true;
      m.set(k, v);
    },
    removeItem(k) { m.delete(String(k)); },
    clear() { m.clear(); },
  };
  return st;
}
// MỘT localStorage cho cả buổi chạy: module game có thể giữ tham chiếu từ lúc nạp → không đổi đối tượng,
// tách từng test bằng khoá chủ khác nhau (u:<uid> riêng).
const LS = createFakeStorage({ label: 'localStorage' });
globalThis.localStorage = LS;
globalThis.sessionStorage = createFakeStorage({ label: 'sessionStorage' });
const readDisk = (owner, storage = LS) => { try { return JSON.parse(storage.getItem(OWNER_KEY(owner)) ?? 'null'); } catch (_) { return undefined; } };
const diskSessions = (owner, storage = LS) => { const r = readDisk(owner, storage); return r && typeof r.s === 'object' && r.s ? r.s : {}; };
const diskRows = (owner, key, storage = LS) => { const s = diskSessions(owner, storage)[key]; return Array.isArray(s?.m) ? s.m : null; };

// ============================================================================
//  4. MẠNG GIẢ — một router fetch duy nhất cho cả hai đường:
//     · /zai/…/chat/completions → SSE giả cho askAI THẬT (kịch bản từng vòng: reasoning, tool_calls,
//       content, cổng giữ stream giữa chừng, lỗi mạng GIỮA stream);
//     · /api/npc/chat → cầu sang handleNpcChat THẬT với env giả (mặc định) hoặc handler tùy chọn;
//       huỷ theo signal đúng như fetch thật (AbortError), còn phía «máy chủ» vẫn chạy nốt;
//     · …/chat/completions của api.z.ai → mô hình giả cho worker/llm.js;
//     · request khác → ném lỗi (test trượt: gọi mạng ngoài phạm vi). KHÔNG có đường nào ra Internet.
// ============================================================================
const abortErr = () => new DOMException('This operation was aborted', 'AbortError');
const ENC = new TextEncoder();
const sseFrame = (delta) => ENC.encode(`data: ${JSON.stringify({ id: 'mock', choices: [{ index: 0, delta }] })}\n\n`);
const SSE_DONE = () => ENC.encode('data: [DONE]\n\n');
const NET = {
  calls: [], llm: [], npc: [], plan: null, gate: null, release: null, handler: null,
  inflight: 0, maxInflight: 0, busy: 0,
  model: { delay: 20, status: 200, hold: false, gate: null, release: null, calls: 0, content: null },
};
function resetNet() {
  NET.release?.(); NET.model.release?.();
  Object.assign(NET, { calls: [], llm: [], npc: [], plan: null, gate: null, release: null, handler: null, inflight: 0, maxInflight: 0, busy: 0 });
  Object.assign(NET.model, { delay: 20, status: 200, hold: false, gate: null, release: null, content: null, calls: 0 });
}
const holdStream = () => { NET.gate = new Promise((r) => { NET.release = r; }); };
const holdModel = () => { NET.model.gate = new Promise((r) => { NET.model.release = r; }); NET.model.hold = true; };
function withSignal(signal, work) {
  return new Promise((resolve, reject) => {
    let done = false;
    const onAbort = () => { if (done) return; done = true; reject(abortErr()); };
    if (signal) { if (signal.aborted) return onAbort(); signal.addEventListener('abort', onAbort, { once: true }); }
    work.then((v) => { if (done) return; done = true; resolve(v); }, (e) => { if (done) return; done = true; reject(e); });
  });
}
// ---- kịch bản SSE ---------------------------------------------------------------------------------------
// Vòng gọi tool: mô hình kêu analyze_year(2027) → engine chạy tool → hỏi tiếp vòng 2 (ai.js:2875-2888).
const TOOL_ROUND = [
  { ms: 4, delta: { role: 'assistant', reasoning_content: '…' } },
  { ms: 4, delta: { tool_calls: [{ index: 0, id: 'call_mock_1', type: 'function', function: { name: 'analyze_year', arguments: '{"year":' } }] } },
  { ms: 2, delta: { tool_calls: [{ index: 0, function: { arguments: '2027}' } }] } },
];
// Vòng trả lời: reasoning (→ onStatus «💭 đang đọc lá số…», ai.js:2955) rồi content thành mảnh.
// holdAfter: sau đủ N ký tự thì giữ stream (test tự NET.release()); failAfter: sau đủ N ký tự thì MẤT MẠNG.
// [MISSING-BOX 2/1/2027] câu trả lời mock PHẢI kết thúc bằng khối két chart-facts ĐÚNG engine —
// từ 1/1 trả lời thiếu két kích hoạt vòng tự sửa 1 lần (ai.js nhánh missing_box) → sinh request
// thứ 2 (H0 «đúng 1 request», V5 «2 !== 2», V9 tự hỏi «2 !== 1») và test chờ đúng 1 lượt SSE hết giờ
// (V1/V3/V4/V8/T9/T23). Box dựng từ buildChartFacts của lá BIRTH_A — MỌI request trong file này đều
// dùng lá đó (V5 đổi sang BIRTH_B chỉ để kiểm lịch sử, KHÔNG kèm request AI). Box nằm CUỐI kịch bản:
// failAfter (mất mạng giữa stream) cắt trước khi tới box — đúng như lượt thật mất mạng không có két.
let _factsBoxChunks = null;
const factsBoxChunks = () => {
  if (_factsBoxChunks) return _factsBoxChunks;
  if (!ST || typeof ST.chartOf !== 'function') return [];
  const R = ST.chartOf({ year: BIRTH_A.y, month: BIRTH_A.m, day: BIRTH_A.d, hour: BIRTH_A.h, minute: BIRTH_A.mi, gender: BIRTH_A.gender });
  const F = buildChartFacts(R);
  _factsBoxChunks = ['\n\n```chart-facts\n', '{ "dung": "' + ((F.dung && (F.dung.primaryVi || F.dung.primary)) || 'null') + '", "vuongNhieu": "' + ((F.vuongNhieu && F.vuongNhieu.level) || 'null') + '", "truNgay": "' + ((Array.isArray(F.tru) && F.tru[2] && (F.tru[2].han || F.tru[2].viet)) || 'null') + '", "ky": null, "daiVanHienTai": ' + (F.daiVanHienTai ? '"' + (F.daiVanHienTai.han || F.daiVanHienTai.viet) + '"' : 'null') + ' }\n```'];
  return _factsBoxChunks;
};
function answerSteps(text, { chunk = 28, gap = 8, holdAfter = 0, failAfter = 0 } = {}) {
  const steps = [{ ms: 4, delta: { reasoning_content: '…' } }];
  let sent = 0, held = false;
  for (let i = 0; i < text.length; i += chunk) {
    const piece = text.slice(i, i + chunk);
    steps.push({ ms: gap, delta: { content: piece } });
    sent += piece.length;
    if (failAfter && sent >= failAfter) { steps.push({ error: 'Failed to fetch' }); return steps; }
    if (holdAfter && !held && sent >= holdAfter) { steps.push({ gate: true }); held = true; }
  }
  for (const piece of factsBoxChunks()) steps.push({ ms: gap, delta: { content: piece } });
  return steps;
}
async function runSteps(c, steps, rec, signal) {
  const aborted = new Promise((r) => { if (signal) { if (signal.aborted) r(); else signal.addEventListener('abort', () => r(), { once: true }); } });
  const guard = (p) => Promise.race([p, aborted]);
  try {
    for (const s of steps) {
      if (signal?.aborted) break;
      if (s.ms) await guard(sleep(s.ms));
      if (s.gate && NET.gate) await guard(NET.gate);
      if (signal?.aborted) break;
      if (s.error) { c.error(new TypeError(s.error)); return; }
      if (s.delta?.content) rec.sent += s.delta.content;
      if (s.delta) c.enqueue(sseFrame(s.delta));
    }
    if (signal?.aborted) { c.error(abortErr()); return; }
    c.enqueue(SSE_DONE());
    c.close();
  } catch (e) {
    try { c.error(e); } catch (_) { /* luồng đã lỗi */ }
  }
}
async function masterRoute(rec, init) {
  rec.body = JSON.parse(init.body);
  ALL_BODIES.push(rec.body);
  NET.llm.push(rec);
  const idx = NET.llm.length - 1;
  const last = rec.body?.messages?.[rec.body.messages.length - 1] || null;
  const plan = NET.plan ? NET.plan({ body: rec.body, last, idx, rec }) : { steps: last?.role === 'tool' ? answerSteps('Trả lời mẫu.') : TOOL_ROUND };
  if (plan.netFail) { rec.ended = performance.now(); throw new TypeError(plan.netFail); }
  if (plan.http) { rec.status = plan.http; rec.ended = performance.now(); return new Response(JSON.stringify(plan.json || { error: { message: 'mock http' } }), { status: plan.http, headers: { 'Content-Type': 'application/json' } }); }
  rec.status = 200;
  const signal = rec.signal;
  const stream = new ReadableStream({ start: (c) => { runSteps(c, plan.steps, rec, signal).finally(() => { rec.closed = true; rec.ended = performance.now(); }); } });
  return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}
async function npcRoute(rec, init) {
  NET.inflight++;
  NET.maxInflight = Math.max(NET.maxInflight, NET.inflight);
  NET.npc.push(rec);
  const handler = NET.handler;
  const work = (async () => {
    if (!handler) throw new TypeError('Failed to fetch'); // không nối được máy chủ
    NET.busy++;
    try { return await handler(rec, init); } finally { NET.busy--; }
  })();
  try {
    const res = await withSignal(rec.signal, work);
    rec.status = res.status;
    return res;
  } finally {
    NET.inflight--;
    rec.ended = performance.now();
  }
}
async function modelRoute(rec, init) {
  rec.body = JSON.parse(init.body);
  const n = ++NET.model.calls;
  rec.n = n;
  const biz = /DUY NHẤT một JSON/.test(String(rec.body?.messages?.[0]?.content || ''));
  let content = null;
  await op('llm.fetch', `model#${n}${biz ? ' biz' : ''}`, async () => {
    if (NET.model.delay) await sleep(NET.model.delay);
    if (NET.model.hold && NET.model.gate) await NET.model.gate;
    content = typeof NET.model.content === 'function' ? NET.model.content(n, { biz, body: rec.body })
      : biz ? JSON.stringify({ say: `Câu trả lời số ${n}.`, actions: [] }) : `Câu trả lời của chủ tiệm, lượt thứ ${n}.`;
  });
  rec.status = NET.model.status;
  rec.ended = performance.now();
  if (NET.model.status !== 200) return new Response(JSON.stringify({ error: { message: 'mock: mô hình lỗi' } }), { status: NET.model.status, headers: { 'Content-Type': 'application/json' } });
  return new Response(JSON.stringify({ choices: [{ message: { content } }], usage: {} }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
async function fakeFetch(input, init = {}) {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : String(input?.url ?? '');
  const url = new URL(raw, ORIGIN);
  const p = url.pathname;
  const rec = { path: p, at: performance.now(), method: String(init.method || 'GET').toUpperCase(), signal: init.signal || null, aborted: false, abortedAt: 0, status: 0, ended: 0, body: null, sent: '', closed: false };
  NET.calls.push(rec);
  if (rec.signal) {
    if (rec.signal.aborted) { rec.aborted = true; rec.abortedAt = performance.now(); throw abortErr(); }
    rec.signal.addEventListener('abort', () => { rec.aborted = true; rec.abortedAt = performance.now(); }, { once: true });
  }
  if (p === '/api/log-error') return new Response('{}', { status: 200 }); // telemetry của tool log_error — nuốt, không lên mạng
  if (p === MASTER_PATH) return masterRoute(rec, init);
  if (p === NPC_PATH) return npcRoute(rec, init);
  if (p.endsWith('/chat/completions') && /(^|\.)z\.ai$/.test(url.hostname)) return modelRoute(rec, init);
  throw new Error(`test: request ngoài phạm vi ${rec.method} ${p}`);
}
globalThis.fetch = fakeFetch;

// ============================================================================
//  5. HẠ TẦNG GIẢ PHÍA MÁY CHỦ — KV / Durable Object (phiên, trí nhớ) / mô hình, mỗi I/O trễ 20 ms,
//     ghi mốc bắt đầu–kết thúc của TỪNG thao tác để đo «độ sâu chuỗi I/O tuần tự» (T17).
// ============================================================================
const OP = { on: false, list: [] };
async function op(name, key, fn, delay = 20) {
  const t0 = performance.now();
  if (delay > 0) await sleep(delay);
  try { return await fn(); } finally { if (OP.on) OP.list.push({ name, key, t0, t1: performance.now() }); }
}
async function measure(fn) {
  OP.list = []; OP.on = true;
  const t0 = performance.now();
  try { const res = await fn(); return { res, t0, tEnd: performance.now(), ops: OP.list.slice() }; } finally { OP.on = false; }
}
// depth(op) = 1 + max(depth của các op KẾT THÚC trước khi op bắt đầu), sắp theo thời điểm bắt đầu
function depths(ops) {
  const byStart = [...ops].sort((a, b) => a.t0 - b.t0);
  const d = new Map();
  for (const o of byStart) { let best = 0; for (const p of byStart) if (p !== o && p.t1 <= o.t0) best = Math.max(best, d.get(p)); d.set(o, best + 1); }
  return d;
}
async function ioUnit() { // thời gian THẬT của một I/O giả 20 ms trên máy này (Windows ghim theo bước ~15,6 ms)
  const xs = [];
  for (let i = 0; i < 5; i++) { const t0 = performance.now(); await sleep(20); xs.push(performance.now() - t0); }
  return xs.sort((a, b) => a - b)[2];
}
function mkKV({ seed = {}, throwGet = null, throwPut = null, delay = 20 } = {}) {
  const m = new Map(Object.entries(seed));
  return {
    _m: m,
    get: (k) => op('kv.get', String(k), async () => { if (throwGet && throwGet(String(k))) throw new Error('KV outage (giả lập)'); return m.has(k) ? m.get(k) : null; }, delay),
    put: (k, v) => op('kv.put', String(k), async () => { if (throwPut && throwPut(String(k))) throw new Error('KV outage (giả lập)'); m.set(k, String(v)); }, delay),
  };
}
function mkAccounts(uid = 'uid-1', delay = 20) {
  return { idFromName: (n) => n, get: () => ({ sessionUid: (sid) => op('do.session', String(sid), async () => (sid === 'sid-ok' ? uid : null), delay) }) };
}
function mkEcon({ get = false, put = false, delay = 20 } = {}) {
  const m = new Map();
  const st = {
    memGet: (u, npc) => op('do.memGet', String(npc), async () => { if (get) throw new Error('DO Economy down (giả lập)'); return m.get(`${u}:${npc}`) || { aff: 0, ev: [], last: 0 }; }, delay),
    memPut: (u, npc, mem) => op('do.memPut', String(npc), async () => { if (put) throw new Error('DO Economy down (giả lập)'); m.set(`${u}:${npc}`, mem); return mem; }, delay),
  };
  return { idFromName: (n) => n, get: () => st, _m: m };
}
function mkEnv({ seed = {}, throwGet = null, throwPut = null, econ = true, econThrow = {}, uid = 'uid-1', delay = 20, kv = true } = {}) {
  // mặc định có khoá của admin (như scripts/test-npc-chat-kv-guard.mjs:29) → worker/llm.js có backend để gọi mô hình
  const store = kv ? mkKV({ seed: { 'ai:config': JSON.stringify({ apiKey: 'test-key' }), ...seed }, throwGet, throwPut, delay }) : undefined;
  const env = { ADMIN_KV: store, ACCOUNTS: mkAccounts(uid, delay) };
  if (econ) env.ECONOMY = mkEcon({ ...econThrow, delay });
  return { env, kv: store };
}
const vnDay = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

// ============================================================================
//  6. NẠP MODULE GAME (sau khi các toàn cục giả đã sẵn sàng) + trợ giúp chung của test
// ============================================================================
const tryImport = async (spec) => { try { return await import(spec); } catch (e) { return { __err: e }; } };
const CS = await tryImport('../src/game/chat-store.js'); // còn thiếu trên mã TRƯỚC khi sửa → { __err }
const SPECS = [
  ['npc-chat-core', '../src/game/npc-chat-core.js'], ['worker/npc-chat', '../worker/npc-chat.js'], ['worker/llm', '../worker/llm.js'],
  ['engine/crisis', '../src/engine/crisis.js'], ['fortune-ui', '../src/game/fortune-ui.js'], ['master-ui', '../src/game/master-ui.js'],
  ['npc-chat-ui', '../src/game/npc-chat-ui.js'], ['i18n', '../src/game/i18n.js'], ['pack-en', '../src/game/i18n/pack-en.js'],
  ['pack-zh', '../src/game/i18n/pack-zh.js'], ['life', '../src/game/life.js'], ['state', '../src/game/state.js'],
  ['stations', '../src/game/stations.js'], ['items', '../src/game/items.js'], ['saga-ui', '../src/game/saga-ui.js'],
];
{
  const mods = await Promise.all(SPECS.map(([, s]) => tryImport(s)));
  const bad = mods.findIndex((m) => m.__err);
  if (bad >= 0) { say(`KHÔNG NẠP ĐƯỢC ${SPECS[bad][0]}: ${mods[bad].__err.stack || mods[bad].__err}`); process.exit(2); }
  var NC = mods[0], W_NC = mods[1], W_LLM = mods[2], CR = mods[3], FU = mods[4], MU = mods[5], NU = mods[6], I18N = mods[7], PACK_EN = mods[8], PACK_ZH = mods[9], LIFE = mods[10], S = mods[11], ST = mods[12], IT = mods[13], SU = mods[14];
}
I18N.registerLangPack('en', PACK_EN.default);
I18N.registerLangPack('zh', PACK_ZH.default);
// ---- TRẠNG THÁI CÂY NGUỒN lúc chạy — in ra ngay để không ai nhầm số của cây ĐÃ SỬA với cây TRƯỚC SỬA -------
// Bộ test này là ĐỎ TRƯỚC — XANH SAU: trên cây chưa có bản sửa nó phải trượt (exit 1). Dấu hiệu của bản sửa:
const srcOf = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const TREE_FLAGS = [
  ['src/game/chat-store.js', !CS.__err],
  ['master-ui.js: không còn MutationObserver', !/MutationObserver/.test(srcOf('src/game/master-ui.js'))],
  ['master-ui.js: export preloadEngine / loadEngine / optionalImport', ['preloadEngine', 'loadEngine', 'optionalImport'].every((k) => typeof MU[k] === 'function')],
  ['npc-chat-ui.js: dùng kho lưu', /chat-store/.test(srcOf('src/game/npc-chat-ui.js'))],
  ['worker/llm.js: export llmPrepare + deferCount', typeof W_LLM.llmPrepare === 'function' && /deferCount/.test(srcOf('worker/llm.js'))],
  ['worker/npc-chat.js: Server-Timing', /Server-Timing/.test(srcOf('worker/npc-chat.js'))],
];
const TREE_OK = TREE_FLAGS.filter((x) => x[1]).length;
const TREE_STATE = TREE_OK === TREE_FLAGS.length ? 'ĐÃ SỬA' : TREE_OK === 0 ? 'TRƯỚC SỬA' : `SỬA DỞ (${TREE_OK}/${TREE_FLAGS.length} dấu hiệu bản sửa)`;
// engine AI nạp LƯỜI (giống game): tiến trình con «engine» cần đếm lần nạp nên không nạp ở đây.
let AI = null;
const engine = async () => (AI ||= await import('../src/engine/ai.js'));
// Câu trả lời mẫu: một câu NEO % ngũ hành lấy từ brief thật (checkNeo cần mốc dữ liệu mới chấm được điểm,
// neo-checker.js:75-88) + câu thường. Thuần Việt, không markdown → hiển thị đúng từng ký tự sau cleanVi.
let ANSWER = '';
async function answerText() {
  if (!ANSWER) {
    const ai = await engine();
    const brief = ai.buildChartBrief(ST.chartOf({ year: BIRTH_A.y, month: BIRTH_A.m, day: BIRTH_A.d, hour: BIRTH_A.h, minute: BIRTH_A.mi, gender: BIRTH_A.gender }));
    const pct = {};
    const re = /(Thủy|Hỏa|Thổ|Kim|Mộc)\s*[\(（]\s*[木火土金水]\s*[\)）]\s*:\s*(\d+(?:\.\d+)?)\s*%/g;
    let m;
    while ((m = re.exec(brief)) !== null) pct[m[1]] = parseFloat(m[2]);
    const fact = `Tỷ lệ ngũ hành trong lá số: ${Object.entries(pct).map(([k, v]) => `${k} ${v.toFixed(1)}%`).join(', ')}. `;
    ANSWER = (fact + 'Lá số của khách có mệnh Mộc, sinh vào mùa xuân, tính tình ngay thẳng, quý nghĩa, làm việc có đầu có cuối. '.repeat(7)).trim();
  }
  return ANSWER;
}
const Q_TOOL = 'Năm 2027 tôi nên làm gì?';            // không tổng hợp, không trivial → engine giữ tool (ai.js:2404-2440)
const Q_SYNTH = 'Tổng quan lá số của tôi ra sao?';    // câu tổng hợp → engine tắt tool ngay vòng 1 → đúng 1 vòng
const Q_CRISIS_A = 'Em muốn chết';                    // mức A (crisis.js A_FOLDED «muon chet»)

// ---- api của game như main.js:697-794 (phần khung chat dùng) + panel như main.js:323-366 ---------------
function mkPanel() {
  const panelEl = DOC.createElement('div');
  panelEl.innerHTML = '<div class="hq-panel-card"><h2></h2><button id="hq-panel-close" class="hq-btn" type="button">Đóng</button><div class="hq-panel-body"></div></div>';
  panelEl.id = 'hq-panel';
  panelEl.hidden = true;
  DOC.body.appendChild(panelEl);
  const titleEl = panelEl.querySelector('h2'), bodyEl = panelEl.querySelector('.hq-panel-body');
  const panel = {
    panelEl, bodyEl, opens: 0, closes: 0,
    get isOpen() { return !panelEl.hidden; },
    cleanup() { // main.js:323-326
      const old = bodyEl.firstElementChild;
      if (old && old._hqCleanups) { for (const fn of old._hqCleanups) { try { fn(); } catch (e) { GAME_LOG.push(`[panel.cleanup] ${e?.stack || e}`); } } old._hqCleanups = null; }
    },
    open({ title, body } = {}) { // main.js:331-350 — mở cũng replaceChildren
      if (SU.hasActiveCrisisLock(panelEl)) { panelEl.querySelector('.hq-crisis-btns button')?.focus?.({ preventScroll: true }); return false; }
      panel.cleanup();
      titleEl.textContent = title || '';
      bodyEl.replaceChildren(body);
      bodyEl.scrollTop = 0;
      panelEl.hidden = false;
      panel.opens++;
      return true;
    },
    close() { // main.js:351-365 — đóng cũng replaceChildren
      if (panelEl.hidden) return false;
      if (SU.hasActiveCrisisLock(panelEl)) { panelEl.querySelector('.hq-crisis-btns button')?.focus?.({ preventScroll: true }); return false; }
      panel.cleanup();
      panelEl.hidden = true;
      bodyEl.replaceChildren();
      panel.closes++;
      return true;
    },
  };
  return panel;
}
function mkApi({ uid = null, birth = BIRTH_A, xp = 0, name = 'Văn An', guest = false } = {}) {
  const state = S.createState(NOW);
  state.player = { name, birth: { ...birth } };
  state.xp = xp;
  const says = [], toasts = [];
  const api = { state, says, toasts };
  api.toast = (t) => { toasts.push(String(t)); };
  api.masterSay = (t) => { says.push(String(t)); };
  api.loggedIn = () => !guest;
  if (uid != null) api.uid = () => uid;
  api.dayGZ = () => 'Giáp Tý';
  api.level = () => 1;
  api.questHint = () => null;
  api.life = () => LIFE.lifeState(state);
  api.save = () => true;
  api.tut = () => {};
  api.onClose = (body, fn) => { (body._hqCleanups ||= []).push(fn); }; // main.js:704
  api.panel = mkPanel();
  return api;
}
const chartOfApi = (api) => FU.playerChart(api.state);

// ---- khung THẦY (src/game/master-ui.js) ---------------------------------------------------------------
const logEl = (root) => root.querySelector('[data-role=msgs]') || root.querySelector('.hq-master-log') || root;
const visibleText = (root) => logEl(root).textContent;
// chữ của bong bóng đáp: node hợp đồng [data-role=text]; hai nhánh sau chỉ để mã CŨ đi tiếp tới chỗ kiểm đúng lý do
const liveText = (root) => root.querySelector('[data-role=text]')?.textContent ?? root.querySelector('.hq-msg.a.streaming .hq-msg-body')?.textContent ?? [...root.querySelectorAll('.hq-msg.a .hq-msg-body')].pop()?.textContent ?? null;
const statusEl = (root) => root.querySelector('[data-role=status]');
const sendBtn = (root) => root.querySelector('[data-role=send]') || root.querySelector('form button');
const inputEl = (root) => root.querySelector('form input');
function pressEnter(root, text) {
  // Enter trong ô nhập = gửi ngầm (HTML §4.10.21.2): ô nhập khóa → không gì xảy ra; có nút submit mặc định
  // mà nút bị khóa → không gửi; form không còn nút submit (nút đang là «Dừng») → vẫn gửi form.
  const form = root.querySelector('form'), inp = inputEl(root);
  if (!form || !inp) return { ok: false, why: 'thiếu form / ô nhập' };
  if (inp.disabled) return { ok: false, why: 'ô nhập bị khóa' };
  inp.value = text;
  const def = form.querySelectorAll('button').find((b) => b.type === 'submit') || null;
  if (def) { if (def.disabled) return { ok: false, why: 'nút gửi mặc định bị khóa' }; const before = form._submits || 0; def.click(); return { ok: (form._submits || 0) === before + 1 }; }
  const before = form._submits || 0;
  submitForm(form);
  return { ok: (form._submits || 0) === before + 1 };
}
function pressSend(root, text) {
  const form = root.querySelector('form'), inp = inputEl(root), btn = sendBtn(root);
  if (!form || !inp || !btn) return { ok: false, why: 'thiếu form / ô nhập / nút' };
  if (inp.disabled) return { ok: false, why: 'ô nhập bị khóa' };
  if (btn.disabled) return { ok: false, why: 'nút gửi bị khóa' };
  if (btn.type !== 'submit') return { ok: false, why: `nút gửi đang là type=${btn.type} («${btn.textContent.trim()}»)` };
  inp.value = text;
  const before = form._submits || 0;
  btn.click();
  return { ok: (form._submits || 0) === before + 1 };
}
async function askMaster(root, text, via = 'enter') {
  const r = via === 'button' ? pressSend(root, text) : pressEnter(root, text);
  await settle(3);
  return r;
}
async function mountMaster(api, mod = MU, opts = {}) {
  const R = opts.R || chartOfApi(api);
  const root = mod.masterChatBody(api, {
    R, who: opts.who || 'Văn An', masterName: opts.masterName || 'Thầy Tử Bình',
    greet: opts.greet === undefined ? '' : opts.greet,
    starters: opts.starters === undefined ? ['Câu gợi ý một?', 'Câu gợi ý hai?'] : opts.starters,
    persona: opts.persona, personaForce: opts.personaForce, masterId: opts.masterId, first: opts.first,
    frame: opts.frame, gate: opts.gate, alive: opts.alive, placeholder: opts.placeholder,
  });
  api.panel.open({ title: opts.title || 'Thầy luận', body: root });
  await settle();
  return root;
}
async function waitTurnDone(ms = 15000) {
  await waitUntil(() => NET.llm.length > 0 && NET.llm[NET.llm.length - 1].closed, ms, 'luồng SSE của lượt xong');
  await settle(8);
  await sleep(90);
}
const sentChars = () => NET.llm[NET.llm.length - 1]?.sent.length || 0;
// planSingle / planTwoRounds: khi có holdAfter > 0 thì MỖI vòng trả lời tự tạo một cổng giữ mới (NET.release() để mở).
const planSingle = (holdAfter = 0, failAfter = 0) => { NET.plan = () => { if (holdAfter) holdStream(); return { steps: answerSteps(ANSWER, { holdAfter, failAfter }) }; }; };
const planTwoRounds = (holdAfter = 0) => { NET.plan = (ctx) => { const ans = ctx.last?.role === 'tool'; if (ans && holdAfter) holdStream(); return { steps: ans ? answerSteps(ANSWER, { holdAfter }) : TOOL_ROUND }; }; };

// ---- khung NPC (src/game/npc-chat-ui.js) --------------------------------------------------------------
const NPC = {
  id: 'shop:duoc:1', name: 'Chưởng Quầy', role: 'chủ Dược Phòng',
  shop: { items: IT.itemsOfShop('duoc').filter((i) => i.price?.xu).slice(0, 12).map((i) => ({ id: i.id, name: i.name, price: Math.round(i.price.xu / 100) })) },
  hiring: { job: 'Bốc thuốc' },
};
const npcRows = (root) => root.querySelectorAll('.hq-chat-row');
const npcText = (root) => root.textContent; // cả khung NPC: dòng thoại + dòng ghi chú dưới ô nhập
function mountNpc(api, opt = {}) {
  const root = NU.chatBody(api, NPC, { place: 'Dược Phòng', ...opt });
  api.panel.open({ title: NPC.name, body: root });
  return root;
}
async function sayNpc(root, text) {
  const form = root.querySelector('form'), inp = form?.querySelector('input'), btn = form?.querySelector('button');
  if (!form || !inp || !btn) return { ok: false, why: 'thiếu form / ô nhập / nút' };
  if (inp.disabled) return { ok: false, why: 'ô nhập bị khóa' };
  if (btn.disabled) return { ok: false, why: 'nút «Nói» bị khóa' };
  inp.value = text;
  const before = form._submits || 0;
  btn.click();
  await settle(3);
  return { ok: (form._submits || 0) === before + 1 };
}
const npcReplies = (root) => npcRows(root).filter((r) => r.classList.contains('npc'));
const npcQuestions = (root) => npcRows(root).filter((r) => r.classList.contains('me'));
function useRealNpcServer({ uid = 'uid-1', seed = {}, cookie = 'hq_sid=sid-ok', delay = 20 } = {}) {
  // cầu: fetch('/api/npc/chat') của client → Request thật (kèm cookie phiên) → handleNpcChat THẬT
  const { env, kv } = mkEnv({ seed, uid, delay });
  NET.handler = async (_rec, init) => {
    const headers = { 'Content-Type': 'application/json' };
    if (cookie) headers.Cookie = cookie;
    const req = new Request(ORIGIN + NPC_PATH, { method: 'POST', headers, body: typeof init.body === 'string' ? init.body : await new Response(init.body).text() });
    return W_NC.handleNpcChat(req, env);
  };
  return { env, kv };
}

// ---- trợ giúp cho kho lưu (src/game/chat-store.js) -----------------------------------------------------
const needCS = () => { if (CS.__err) throw new Error(`thiếu src/game/chat-store.js (${CS.__err.code || CS.__err.message})`); };
const setText = (h, s) => { if (typeof h.text === 'function') h.text(s); else h.text = s; };
const hText = (h) => { if (!h) return null; try { return typeof h.text === 'function' ? h.text() : h.text; } catch (_) { return undefined; } };
const liveCount = (st) => { const v = st.liveCount; return typeof v === 'function' ? v() : v; };
const budgetOf = (st) => { const v = st.budget(); return typeof v === 'number' ? v : (v?.chars ?? v?.max ?? Number.NaN); };
const degradedOf = (st) => { const v = st.degraded; return typeof v === 'function' ? !!v() : !!v; };
const noteOf = (st) => { const v = typeof st.note === 'function' ? st.note() : st.note; return v ?? null; };
const texts = (rows) => rows.map((r) => r?.t);
// `now` = nguồn giờ DUY NHẤT của kho (mọi mốc at / hb / t và mọi phép so thời gian lấy theo now()): mặc định là
// performance.timeOrigin + performance.now() (milisecond lẻ, đơn điệu — thứ tự dòng dưới 1 ms), test có tiêm giờ giả.
const newStore = (storage = createFakeStorage(), { tabId = 'A', now = () => performance.timeOrigin + performance.now(), isSaveFailing = undefined } = {}) => {
  needCS();
  return CS.createChatStore(isSaveFailing ? { storage, tabId, now, isSaveFailing } : { storage, tabId, now });
};
const RF = (hour = 8, minute = 30) => ({ chart: { input: { year: 1990, month: 5, day: 15, hour, minute, gender: 'nam' } } }); // R giả cho kho lưu
const mkey = (id = 'tubinh', R = RF()) => CS.masterKey(id, R);
const turn = (st, key, q, a, extra = {}) => { const h = st.begin(key, { q, lang: 'vi' }); if (!h) return null; setText(h, a); return h.finish({ src: 'ai', t: a, ...extra }); };
const findTextNode = (root, text) => [...descendants(root)].find((n) => n.nodeType === 3 && n._data.includes(text)) || null;
const immune = (node) => { for (let c = node; c && c !== DOC.body; c = c.parentElement || c.parentNode) if (c.nodeType === 1 && c.hasAttribute('data-hq-no-i18n')) return true; return false; };
const btnByText = (root, label) => root.querySelectorAll('button').find((b) => b.textContent.trim() === label);

// ============================================================================
//  7. DANH SÁCH TEST
// ============================================================================
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ---------------------------------------------------------------------------
// A. KHO LỊCH SỬ src/game/chat-store.js — T0–T16 (đỏ trước: file chưa tồn tại)
// ---------------------------------------------------------------------------
test('T0 · (đỏ trước) src/game/chat-store.js đủ hợp đồng thiết kế: export, LIMITS, khóa phiên, thước đo, thuần 0 import', () => {
  needCS();
  assert.ok(['hq-chat:v1', 'hq-chat:v1:'].includes(CS.PREFIX), `PREFIX = ${CS.PREFIX}`);
  assert.equal(CS.PROBE_KEY, PROBE);
  for (const [k, v] of Object.entries({ masterMsgs: 40, npcMsgs: 30, sessions: 16, budgets: [131072, 32768, 4096], probes: [196608, 65536, 16384], idleDays: 14, writeGapMs: 1500, heartbeatMs: 5000, staleLiveMs: 30000, historyMaxAgeMs: 86400000, liveMax: 3, freshXp: 10 })) {
    assert.deepEqual(CS.LIMITS?.[k], v, `LIMITS.${k}`);
  }
  for (const k of ['uidOf', 'ownerOf', 'chartKeyOf', 'masterKey', 'npcKey', 'sanitize', 'merge', 'createChatStore', 'openFor']) assert.equal(typeof CS[k], 'function', `phải export ${k}`);
  assert.ok(CS.chatStore && typeof CS.chatStore === 'object', 'phải export chatStore (thể hiện đơn)');
  assert.match(String(CS.chartKeyOf(RF())), /^1990-0?5-15-0?8-30-nam$/, 'chartKeyOf = year-month-day-hour-minute-gender từ R.chart.input');
  assert.equal(CS.masterKey('tubinh', RF()), `m:tubinh:${CS.chartKeyOf(RF())}`);
  assert.notEqual(CS.masterKey('tuvi', RF()), CS.masterKey('tubinh', RF()), 'khoá tách theo thầy');
  assert.notEqual(CS.masterKey('tubinh', RF(9)), CS.masterKey('tubinh', RF()), 'khoá tách theo lá số');
  assert.equal(CS.npcKey('shop:duoc:1'), 'n:shop:duoc:1');
  const src = fs.readFileSync(path.join(ROOT, 'src/game/chat-store.js'), 'utf8');
  assert.doesNotMatch(src, /^\s*import\s/m, 'chat-store.js không được import tĩnh');
  assert.doesNotMatch(src, /\bimport\s*\(/, 'chat-store.js không được import() động');
  for (const bad of ['x', 'null', 7, [], { v: 2 }, { v: 1, s: [] }, { v: 1, s: { a: { m: [null, 1, {}] } } }]) assert.doesNotThrow(() => CS.sanitize(bad), `sanitize(${JSON.stringify(bad)}) không ném`);
});

test('T1 · (đỏ trước) mở lại GIỮA stream cùng chủ là no-op: handle còn live, dòng còn «live», msgs() không đổi, chữ mới vào đúng dòng', () => {
  const st = newStore(); st.open('g', 0);
  const key = mkey();
  const h = st.begin(key, { q: 'Đang hỏi dở', lang: 'vi' });
  assert.ok(h, 'begin trả handle');
  setText(h, 'Phần một');
  const snap = JSON.stringify(st.msgs(key));
  st.open('g', 0); // mở lần hai giữa stream, cùng chủ
  assert.ok(st.live(key) === h, 'cùng handle');
  assert.equal(JSON.stringify(st.msgs(key)), snap, 'msgs() không đổi sau lần mở thứ hai');
  assert.equal(st.msgs(key).length, 2, 'cặp hỏi–đáp vẫn là 2 dòng');
  assert.equal(st.msgs(key)[1].st, 'live', 'dòng vẫn live');
  assert.equal(liveCount(st), 1, 'không sinh lượt thứ hai');
  setText(h, 'Phần một Phần hai');
  assert.equal(st.msgs(key).length, 2);
  assert.equal(st.msgs(key)[1].t, 'Phần một Phần hai', 'chữ mới vào đúng dòng');
  assert.equal(st.msgs(key)[1].st, 'live');
  const t = hText(st.live(key));
  if (typeof t === 'string') assert.equal(t, 'Phần một Phần hai');
});

test('T2 · (đỏ trước) đóng–mở: subscribe mới thấy câu hỏi + phần đã stream + cùng handle; begin lần hai = null; view cũ huỷ đăng ký không nhận thêm bản cập nhật', async () => {
  const st = newStore(); st.open('g', 0);
  const key = mkey();
  const h = st.begin(key, { q: 'Câu đang hỏi', lang: 'vi' });
  setText(h, 'Đã stream được một trăm hai mươi ký tự');
  const seen = [];
  const unsub = st.subscribe(() => { const live = st.live(key); seen.push({ live: !!live, same: live === h, rows: st.msgs(key).length }); });
  assert.equal(typeof unsub, 'function', 'subscribe trả hàm huỷ đăng ký');
  setText(h, 'Đã stream được một trăm hai mươi ký tự và thêm nữa');
  await settle(3);
  assert.ok(seen.length >= 1, 'subscribe mới được báo khi chữ mới tới');
  assert.ok(seen.every((s) => s.live && s.same), 'luôn thấy cùng handle đang chạy');
  assert.equal(seen[seen.length - 1].rows, 2, 'thấy câu hỏi + dòng đáp đang stream');
  assert.equal(st.msgs(key)[1].t, 'Đã stream được một trăm hai mươi ký tự và thêm nữa', 'thấy phần đã stream');
  assert.equal(st.begin(key, { q: 'lần hai', lang: 'vi' }), null, 'mỗi phiên một lượt: begin lần hai trả null');
  unsub();
  const n = seen.length;
  setText(h, 'chữ sau khi view cũ huỷ đăng ký');
  await settle(3);
  assert.equal(seen.length, n, 'view cũ đã huỷ đăng ký không nhận thêm bản cập nhật');
});

test("T3 · (đỏ trước) Dừng: stop('user') huỷ signal, dòng thành «stopped», phần đã stream giữ nguyên, không vào history()", () => {
  const storage = createFakeStorage(); const st = newStore(storage); st.open('g', 0);
  const key = mkey();
  const h = st.begin(key, { q: 'Câu bị dừng', lang: 'vi' });
  setText(h, 'Thầy đã nói được đến đây');
  h.stop('user');
  assert.equal(h.signal.aborted, true, 'signal bị huỷ');
  assert.equal(st.live(key), null, 'lượt không còn chạy');
  const rows = st.msgs(key);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].st, 'stopped');
  assert.equal(rows[1].t, 'Thầy đã nói được đến đây');
  assert.deepEqual(st.history(key), [], 'cặp bị dừng không vào lịch sử gửi mô hình');
  st.persistNow();
  const d = diskRows('g', key, storage);
  assert.equal(d?.[1]?.st, 'stopped'); assert.equal(d?.[1]?.t, 'Thầy đã nói được đến đây');
});

test("T4 · (đỏ trước) stop('crisis') xoá đúng cặp đang chạy; các cặp trước còn nguyên — kể cả khi cặp đó ĐÃ kịp xuống đĩa (không sống lại khi hợp nhất)", async () => {
  const st = newStore(); st.open('g', 0);
  const key = mkey();
  assert.equal(turn(st, key, 'Câu một', 'Đáp một'), true, 'finish trả true lần đầu');
  assert.equal(turn(st, key, 'Câu hai', 'Đáp hai'), true);
  const h = st.begin(key, { q: 'Câu ba', lang: 'vi' });
  setText(h, 'Đang nói dở');
  h.stop('crisis');
  assert.deepEqual(texts(st.msgs(key)), ['Câu một', 'Đáp một', 'Câu hai', 'Đáp hai']);
  assert.ok(st.live(key) === null);
  assert.equal(turn(st, key, 'Câu bốn', 'Đáp bốn'), true, 'hỏi tiếp được sau khủng hoảng');
  assert.deepEqual(st.history(key).map((m) => [m.role, m.content]), [['user', 'Câu một'], ['assistant', 'Đáp một'], ['user', 'Câu hai'], ['assistant', 'Đáp hai'], ['user', 'Câu bốn'], ['assistant', 'Đáp bốn']]);
  // cặp đang chạy ĐÃ kịp xuống đĩa (lúc stream kho ghi throttled) → vẫn xoá sạch, không sống lại từ đĩa (§11.6)
  const storage = createFakeStorage(); const st2 = newStore(storage, { tabId: 'A' }); st2.open('g', 0);
  turn(st2, key, 'Câu trước', 'Đáp trước');
  const h2 = st2.begin(key, { q: 'Câu đang chạy đã xuống đĩa', lang: 'vi' });
  setText(h2, 'đang nói dở');
  await waitUntil(() => (diskRows('g', key, storage) || []).some((r) => r.t === 'Câu đang chạy đã xuống đĩa'), 4000, 'kho ghi throttled trong lúc stream');
  h2.stop('crisis');
  st2.persistNow();
  assert.deepEqual(texts(st2.msgs(key)), ['Câu trước', 'Đáp trước'], 'cặp đang chạy bị xoá khỏi ram');
  const again = newStore(storage, { tabId: 'B' }); again.open('g', 0);
  assert.deepEqual(texts(again.msgs(key)), ['Câu trước', 'Đáp trước'], 'và KHÔNG sống lại từ đĩa ở lần nạp sau');
});

test('T5 · (đỏ trước) KHÔNG CẮT DÒNG: câu 20.000 ký tự → ram = đĩa = history() = đủ 20.000; dòng lớn hơn ngân sách → không cắt, phiên không xuống đĩa, còn trong ram, không ném', () => {
  const big = 'Đây là câu trả lời rất dài, không được cắt ngang. '.repeat(430).slice(0, 20000);
  assert.equal(big.length, 20000);
  const storage = createFakeStorage(); const st = newStore(storage); st.open('g', 0);
  const key = mkey();
  assert.equal(turn(st, key, 'Cần một đáp án dài', big), true);
  st.persistNow();
  assert.equal(st.msgs(key)[1].t.length, 20000, 'ram');
  assert.equal(diskRows('g', key, storage)?.[1]?.t.length, 20000, 'đĩa');
  assert.equal(st.history(key)[1]?.content, big, 'history() gửi mô hình cùng chuỗi đầy đủ');
  // dòng lớn hơn ngân sách: kho chỉ vừa 16K → ngân sách 4.096
  const small = createFakeStorage({ quota: 18000 }); const st2 = newStore(small); st2.open('g', 0);
  const key2 = mkey('tuvi');
  assert.equal(budgetOf(st2), 4096);
  const huge = 'Chữ'.repeat(3000); // 9.000 ký tự > 4.096
  assert.doesNotThrow(() => turn(st2, key2, 'Câu cần đáp quá lớn', huge));
  assert.equal(st2.msgs(key2)[1]?.t, huge, 'không cắt, còn nguyên trong ram');
  assert.equal(st2.msgs(key2)[1]?.st, 'ok');
  st2.persistNow();
  const d = diskRows('g', key2, small);
  assert.ok(!d || !d.some((r) => r.t === huge), 'phiên có dòng lớn hơn ngân sách không xuống đĩa');
  assert.doesNotThrow(() => JSON.parse(small.getItem(OWNER_KEY('g')) ?? 'null'));
});

test('T6 · (đỏ trước) tải lại trang (kho mới từ cùng storage): số dòng bằng nhau; dòng «live» của chính thẻ thành «cut»; dòng của handle đang giữ KHÔNG bị đổi; sau writeGapMs chữ mới nhất có trên đĩa không cần pagehide', async () => {
  needCS();
  const gap = CS.LIMITS.writeGapMs;
  const storage = createFakeStorage(); const A = newStore(storage, { tabId: 'A' }); A.open('g', 0);
  const key = mkey();
  turn(A, key, 'Câu xong trước', 'Đáp xong trước');
  const h = A.begin(key, { q: 'Câu đang nói dở khi tải lại', lang: 'vi' });
  setText(h, 'Chữ đã chạy');
  await sleep(gap + 450); // KHÔNG pagehide, KHÔNG persistNow
  const late = diskRows('g', key, storage);
  assert.equal(late?.[late.length - 1]?.t, 'Chữ đã chạy', `sau writeGapMs (${gap} ms) chữ mới nhất có trên đĩa mà không cần pagehide`);
  setText(h, 'Chữ đã chạy và chữ cuối cùng trước khi tải');
  firePage('pagehide'); await settle(3);
  // trang tải lại = thể hiện kho MỚI cùng tabId trên cùng storage
  const A2 = newStore(storage, { tabId: 'A' }); A2.open('g', 0);
  const before = A.msgs(key).length, after = A2.msgs(key).length;
  assert.equal(after, before, 'số dòng bằng nhau');
  const last = A2.msgs(key)[after - 1];
  assert.equal(last.t, 'Chữ đã chạy và chữ cuối cùng trước khi tải', 'giữ phần chữ đã chạy');
  assert.equal(last.st, 'cut', "dòng «live» của chính thẻ thành «cut»");
  assert.equal(A.live(key), h, 'thẻ cũ vẫn giữ handle');
  if (typeof A.refresh === 'function') A.refresh();
  assert.equal(A.msgs(key)[before - 1].st, 'live', 'dòng của handle đang giữ KHÔNG bị đổi');
  h.finish({ src: 'ai', t: 'Xong sau khi tải lại' });
  assert.equal(A.msgs(key)[before - 1].st, 'ok');
});

test('T7 · (đỏ trước) hình dạng bản ghi hỏng (s là mảng, m là chuỗi, dòng null, st lạ, v=2, JSON hỏng): mở được, phần hỏng bị bỏ, 0 ngoại lệ, render không ném', async () => {
  needCS();
  const key = mkey();
  const bads = [
    ['JSON hỏng', 'not-json{{'],
    ['JSON null', 'null'],
    ['không phải object', '[1,2]'],
    ['v khác 1', JSON.stringify({ v: 2, owner: 'g', s: { [key]: { t: 1, m: [{ id: 'g1', r: 'q', t: 'Câu hỏi tốt', at: Date.now() - 5000, st: 'ok' }] } } })],
    ['s là mảng', JSON.stringify({ v: 1, owner: 'g', s: [] })],
    ['s là chuỗi', JSON.stringify({ v: 1, owner: 'g', s: 'chuỗi' })],
    ['phiên là chuỗi', JSON.stringify({ v: 1, owner: 'g', s: { [key]: 'chuỗi' } })],
    ['m là chuỗi', JSON.stringify({ v: 1, owner: 'g', s: { [key]: { t: 1, m: 'chuỗi' } } })],
    ['dòng null / số / thiếu trường', JSON.stringify({ v: 1, owner: 'g', s: { [key]: { t: 1, m: [null, 7, 'x', { id: 'a' }, { t: 'thiếu vai và trạng thái' }] } } })],
    ['st lạ', JSON.stringify({ v: 1, owner: 'g', s: { [key]: { t: 1, m: [{ id: 'x', r: 'q', t: 'câu', at: 1, st: 'khong-phai-trang-thai' }] } } })],
  ];
  for (const [i, [label, raw]] of bads.entries()) {
    const storage = createFakeStorage({ initial: { [OWNER_KEY('g')]: raw } });
    const st = newStore(storage, { tabId: 'A' });
    assert.doesNotThrow(() => st.open('g', 0), `${label}: open không ném`);
    assert.equal(st.msgs(key).length, 0, `${label}: phần hỏng bị bỏ`);
    assert.doesNotThrow(() => turn(st, key, 'Hỏi sau bản hỏng', 'Đáp sau bản hỏng'), `${label}: hỏi tiếp được`);
    assert.doesNotThrow(() => st.persistNow(), `${label}: ghi lại không ném`);
    assert.doesNotThrow(() => JSON.parse(storage.getItem(OWNER_KEY('g'))), `${label}: bản ghi mới là JSON hợp lệ`);
    assert.equal(diskRows('g', key, storage)?.length, 2, `${label}: chỉ còn cặp mới`);
  }
  await answerText();
  for (const [i, [label, raw]] of bads.entries()) {
    const uid = `t7-${i}`;
    LS.setItem(OWNER_KEY(`u:${uid}`), raw);
    const api = mkApi({ uid });
    let root = null;
    await assert.doesNotReject(async () => { root = await mountMaster(api, MU, { greet: '', starters: [], masterId: 'tubinh' }); }, `${label}: render không ném`);
    assert.equal(visibleText(root).trim(), '', `${label}: không vẽ dòng hỏng nào`);
    assert.equal(api.panel.close(), true);
    assert.equal(UNHANDLED.length, 0, `${label}: 0 lỗi ngoài luồng khi render`);
  }
});

test('T8 · (đỏ trước) hai thẻ: B không đổi lượt của A thành «cut», không giữ handle; A ghi sau B không đè; thứ tự dòng đúng kể cả cùng 1 ms; refresh() thấy chữ mới; nhịp tim cũ hơn 30 s → «cut»', async () => {
  needCS();
  const storage = createFakeStorage();
  const KA = mkey('tubinh'), KB = mkey('tuvi');
  const A = newStore(storage, { tabId: 'A' }); A.open('g', 0);
  const hA = A.begin(KA, { q: 'A hỏi', lang: 'vi' }); setText(hA, 'A đã nói một chút'); A.persistNow();
  const B = newStore(storage, { tabId: 'B' }); B.open('g', 0);
  if (typeof B.refresh === 'function') B.refresh();
  const rb = B.msgs(KA);
  assert.equal(rb.length, 2, 'B thấy cặp đang chạy của A trên đĩa');
  assert.equal(rb[1].st, 'live', 'B (khác tabId, nhịp tim còn tươi) KHÔNG đổi lượt của A thành «cut»');
  assert.equal(B.live(KA), null, 'B không giữ handle của A');
  assert.equal(A.live(KA), hA); assert.equal(A.msgs(KA)[1].st, 'live');
  const hB = B.begin(KB, { q: 'B hỏi', lang: 'vi' }); setText(hB, 'B trả lời'); hB.finish({ src: 'ai', t: 'B trả lời' }); B.persistNow();
  setText(hA, 'A đã nói một chút và nói thêm'); A.persistNow();
  const C = newStore(storage, { tabId: 'C' }); C.open('g', 0);
  assert.equal(C.msgs(KA)[1]?.t, 'A đã nói một chút và nói thêm', 'A ghi ở phiên của mình sau khi B ghi: chữ của A không bị đè');
  assert.deepEqual(texts(C.msgs(KB)), ['B hỏi', 'B trả lời'], 'hai phiên đều còn trên đĩa');
  if (typeof B.refresh === 'function') B.refresh();
  assert.equal(B.msgs(KA)[1]?.t, 'A đã nói một chút và nói thêm', 'refresh() của B thấy chữ mới của A');
  assert.equal(A.msgs(KA)[1].st, 'live', 'dòng của handle đang giữ không bị đổi khi thẻ khác ghi');
  hA.finish({ src: 'ai', t: 'A đã nói một chút và nói thêm' });
  // hai thẻ tạo dòng liên tiếp trong cùng 1 ms — lặp 60 lần, thứ tự sau khi hợp nhất phải theo thứ tự tạo
  const s2 = createFakeStorage();
  const T1 = newStore(s2, { tabId: 'T1' }); T1.open('g', 0);
  const T2 = newStore(s2, { tabId: 'T2' }); T2.open('g', 0);
  const K = mkey('phongthuy');
  const expect = [];
  for (let i = 0; i < 60; i++) {
    if (typeof T2.refresh === 'function') T2.refresh();
    const a = T1.begin(K, { q: `T1 hỏi ${i}`, lang: 'vi' }); assert.ok(a, `T1 begin lần ${i}`); setText(a, `T1 đáp ${i}`); a.finish({ src: 'ai', t: `T1 đáp ${i}` }); T1.persistNow();
    expect.push(`T1 hỏi ${i}`, `T1 đáp ${i}`);
    if (typeof T2.refresh === 'function') T2.refresh();
    const b = T2.begin(K, { q: `T2 hỏi ${i}`, lang: 'vi' }); assert.ok(b, `T2 begin lần ${i}`); setText(b, `T2 đáp ${i}`); b.finish({ src: 'ai', t: `T2 đáp ${i}` }); T2.persistNow();
    expect.push(`T2 hỏi ${i}`, `T2 đáp ${i}`);
  }
  const D = newStore(s2, { tabId: 'D' }); D.open('g', 0);
  assert.deepEqual(texts(D.msgs(K)), expect.slice(-40), 'thứ tự dòng sau khi hợp nhất = thứ tự tạo (40 dòng mới nhất của thầy)');
  // nhịp tim cũ hơn 30 s → lần nạp sau thành «cut»
  const s3 = createFakeStorage();
  const P = newStore(s3, { tabId: 'P' }); P.open('g', 0);
  const hp = P.begin(KA, { q: 'nói dở rồi chết', lang: 'vi' }); setText(hp, 'đang nói dở'); P.persistNow();
  const rec = JSON.parse(s3.getItem(OWNER_KEY('g')));
  const stale = Date.now() - 30000 - 1500;
  const liveRow = rec.s[KA].m[rec.s[KA].m.length - 1];
  assert.equal(liveRow.st, 'live');
  liveRow.hb = stale; // nhịp tim của dòng đang chạy đã cũ
  if ('hb' in rec.s[KA]) rec.s[KA].hb = stale;
  s3.setItem(OWNER_KEY('g'), JSON.stringify(rec));
  const Q = newStore(s3, { tabId: 'Q' }); Q.open('g', 0);
  assert.equal(Q.msgs(KA)[1]?.st, 'cut', 'nhịp tim cũ hơn 30 s → lần nạp sau thành «cut»');
  assert.equal(P.msgs(KA)[1].st, 'live', 'dòng của handle đang giữ không bị đổi');
});

test('T9 · (đỏ trước) trần: NPC ≤30 dòng, thầy ≤40 dòng, ≤16 phiên; phiên án chỉ-ram; phiên giữ lượt không bị bỏ; vượt ngân sách bỏ CẶP cũ nhất; không dòng nào bị cụt; resetIfIdle', async () => {
  needCS();
  let st = newStore(); st.open('g', 0);
  const nk = CS.npcKey('n1');
  for (let i = 0; i < 20; i++) turn(st, nk, `Hỏi ${i}`, `Đáp ${i}`);
  assert.deepEqual(texts(st.msgs(nk)), Array.from({ length: 15 }, (_, i) => [`Hỏi ${i + 5}`, `Đáp ${i + 5}`]).flat(), 'NPC giữ tối đa 30 dòng (15 cặp mới nhất)');
  st = newStore(); st.open('g', 0);
  const mk = mkey();
  for (let i = 0; i < 25; i++) turn(st, mk, `Hỏi ${i}`, `Đáp ${i}`);
  assert.deepEqual(texts(st.msgs(mk)), Array.from({ length: 20 }, (_, i) => [`Hỏi ${i + 5}`, `Đáp ${i + 5}`]).flat(), 'thầy giữ 40 dòng mới nhất, trọn cặp, không dòng nào bị cụt');
  // 16 phiên thầy + phiên án
  const storage = createFakeStorage();
  st = newStore(storage); st.open('g', 0);
  const kAn = `m:an:Chị Lan:${CS.chartKeyOf(RF())}`;
  st.markVolatile(kAn);
  turn(st, kAn, 'Án của chị Lan', 'Luận án');
  const keys = Array.from({ length: 16 }, (_, i) => mkey(`m${i}`));
  for (const k of keys) { turn(st, k, 'hỏi', `đáp ${k}`); await sleep(3); }
  st.persistNow();
  let onDisk = Object.keys(diskSessions('g', storage));
  assert.equal(onDisk.length, 16, '16 phiên trên đĩa');
  assert.ok(keys.every((k) => onDisk.includes(k)));
  assert.ok(!onDisk.some((k) => k.startsWith('m:an:')), 'phiên án không xuống đĩa, không chiếm chỗ');
  st.resetIfIdle(kAn);
  assert.equal(st.msgs(kAn).length, 0, 'resetIfIdle xoá phiên án khi không còn lượt chạy');
  const hAn = st.begin(kAn, { q: 'Án đang luận', lang: 'vi' });
  assert.ok(hAn);
  st.resetIfIdle(kAn);
  assert.equal(st.msgs(kAn).length, 2, 'resetIfIdle từ chối khi phiên đang chạy');
  assert.equal(st.live(kAn), hAn);
  hAn.finish({ src: 'ai', t: 'xong' });
  // 20 phiên → ≤16: phiên mới nhất còn, phiên lâu không chạm nhất bị bỏ
  for (let i = 16; i < 20; i++) { turn(st, mkey(`m${i}`), 'hỏi', `đáp m${i}`); await sleep(3); }
  st.persistNow();
  onDisk = Object.keys(diskSessions('g', storage));
  assert.ok(onDisk.length <= 16, `tối đa 16 phiên trên đĩa (thực tế ${onDisk.length})`);
  assert.ok(onDisk.includes(mkey('m19')), 'phiên mới nhất còn');
  assert.ok(!onDisk.includes(mkey('m0')), 'phiên lâu không chạm nhất bị bỏ');
  assert.deepEqual(texts(st.msgs(mkey('m19'))), ['hỏi', 'đáp m19']);
  // phiên đang giữ lượt không bao giờ bị bỏ
  const s2 = createFakeStorage(); const st2 = newStore(s2, { tabId: 'A' }); st2.open('g', 0);
  const ks = Array.from({ length: 16 }, (_, i) => mkey(`m${i}`));
  const hold = st2.begin(ks[1], { q: 'đang chạy từ sớm', lang: 'vi' });
  for (const k of ks) { turn(st2, k, 'hỏi', 'đáp'); await sleep(3); }
  setText(hold, 'vẫn đang nói');
  for (let i = 16; i < 20; i++) { turn(st2, mkey(`m${i}`), 'hỏi', 'đáp'); await sleep(3); }
  st2.persistNow();
  const onDisk2 = Object.keys(diskSessions('g', s2));
  assert.ok(onDisk2.includes(ks[1]), 'phiên đang giữ lượt không bị bỏ');
  assert.equal(st2.live(ks[1]), hold);
  assert.equal(st2.msgs(ks[1]).filter((r) => r.st === 'live').length, 1);
  hold.finish({ src: 'ai', t: 'xong' });
  // vượt ngân sách → bỏ CẶP cũ nhất, không dòng nào bị cụt
  const s3 = createFakeStorage({ quota: 18000 }); const st3 = newStore(s3, { tabId: 'A' }); st3.open('g', 0);
  const k3 = mkey('phongthuy');
  assert.equal(budgetOf(st3), 4096);
  const bigA = 'A'.repeat(1500), bigB = 'B'.repeat(1500), bigC = 'C'.repeat(1500);
  turn(st3, k3, 'Câu cũ nhất', bigA); turn(st3, k3, 'Câu giữa', bigB); turn(st3, k3, 'Câu mới nhất', bigC);
  st3.persistNow();
  const WHOLE = ['Câu cũ nhất', 'Câu giữa', 'Câu mới nhất', bigA, bigB, bigC];
  const kept = texts(diskRows('g', k3, s3) || []);
  assert.ok(kept.includes('Câu mới nhất') && kept.includes(bigC), 'cặp mới nhất còn trên đĩa');
  assert.ok(!kept.includes('Câu cũ nhất') && !kept.includes(bigA), 'vượt ngân sách → bỏ CẶP cũ nhất khỏi bản lưu');
  for (const t of kept) assert.ok(['Câu giữa', 'Câu mới nhất', bigB, bigC].includes(t), `không dòng nào bị cụt: ${JSON.stringify(t.slice(0, 40))}`);
  assert.equal(kept.length % 2, 0, 'cặp còn nguyên');
  assert.ok(kept.reduce((n, t) => n + t.length, 0) <= 4096, 'tổng chữ còn lại trên đĩa ≤ ngân sách 4.096');
  for (const t of texts(st3.msgs(k3))) assert.ok(WHOLE.includes(t), `ram không có dòng nào bị cụt: ${JSON.stringify(t.slice(0, 40))}`);
  assert.equal(st3.msgs(k3).at(-1)?.t, bigC, 'ram vẫn còn cặp mới nhất');
});

test('T10 · (đỏ trước) kho lưu trên storage giả CÓ ĐỘ TRỄ THEO BYTE: ≤3 lần ghi khoá tạm lúc mở và khoá tạm luôn được xoá; ≤1 lần ghi khoá mỗi writeGapMs khi stream; thang ngân sách theo chỗ trống thật; setItem lỗi → hạ một nấc', async () => {
  needCS();
  const gap = CS.LIMITS.writeGapMs;
  // (a) đĩa trống vừa 192K → ngân sách 131.072; khoá probe sót từ lần trước bị xoá
  const s1 = createFakeStorage({ byteLatency: true, initial: { [PROBE]: 'x'.repeat(100) } });
  let st = newStore(s1, { tabId: 'A' }); st.open('g', 0);
  assert.equal(budgetOf(st), 131072, 'vừa 192K → ngân sách 131.072');
  const probe1 = s1.writes.filter((w) => w.key === PROBE);
  assert.ok(probe1.length >= 1 && probe1.length <= 3, `tối đa 3 lần ghi khoá tạm lúc mở (thực tế ${probe1.length})`);
  assert.equal(s1.getItem(PROBE), null, 'khoá tạm (kể cả khoá sót từ lần trước) được xoá');
  assert.ok(probe1.reduce((n, w) => n + (w.costMs || 0), 0) <= 6, 'chi phí GIẢ của các lần đo chỗ trống ≤ (192K+64K+16K)/64K ms');
  // (b) vừa 64K → 32.768 ; (c) chỉ vừa 16K → 4.096 ; (d) không vừa → chỉ ram
  const s2 = createFakeStorage({ quota: 70000 }); st = newStore(s2, { tabId: 'A' }); st.open('g', 0);
  assert.equal(budgetOf(st), 32768, 'vừa 64K → ngân sách 32.768');
  assert.equal(s2.getItem(PROBE), null);
  const s3 = createFakeStorage({ quota: 18000 }); st = newStore(s3, { tabId: 'A' }); st.open('g', 0);
  assert.equal(budgetOf(st), 4096, 'vừa 16K → ngân sách 4.096');
  assert.equal(s3.getItem(PROBE), null);
  const s4 = createFakeStorage({ quota: 900 }); st = newStore(s4, { tabId: 'A' }); st.open('g', 0);
  assert.doesNotThrow(() => turn(st, mkey(), 'hỏi khi không còn chỗ', 'đáp'));
  assert.doesNotThrow(() => st.persistNow());
  assert.equal(st.msgs(mkey()).length, 2, 'không vừa ⇒ vẫn còn trong ram');
  assert.equal(s4.getItem(OWNER_KEY('g')), null, 'không vừa ⇒ không xuống đĩa');
  assert.equal(s4.getItem(PROBE), null);
  // (e) 200 lần cập nhật chữ trong lúc stream
  const s5 = createFakeStorage({ byteLatency: true }); st = newStore(s5, { tabId: 'A' }); st.open('g', 0);
  const key = mkey();
  const h = st.begin(key, { q: 'throttle', lang: 'vi' });
  s5.writes.length = 0;
  let full = '';
  const t0 = performance.now();
  for (let i = 0; i < 100; i++) { full += 'x'; setText(h, full); }
  await sleep(gap + 60);
  for (let i = 0; i < 100; i++) { full += 'y'; setText(h, full); }
  await sleep(gap + 60);
  const span = performance.now() - t0;
  const data = s5.writes.filter((w) => w.key !== PROBE);
  assert.equal(s5.writes.filter((w) => w.key === PROBE).length, 0, '0 lần ghi khoá tạm trong 200 lần cập nhật chữ');
  assert.ok(data.length <= Math.floor(span / gap) + 1, `≤1 lần ghi khoá mỗi writeGapMs (${gap} ms): ${data.length} lần trong ${Math.round(span)} ms`);
  assert.ok(data.length >= 1, 'vẫn có ghi (chữ không nằm mãi trong ram)');
  assert.equal(diskRows('g', key, s5)?.at(-1)?.t, full, 'chữ mới nhất có trên đĩa');
  assert.ok(data.every((w) => w.key.startsWith('hq-chat:v1:')), 'chỉ ghi khoá hq-chat:v1:*');
  // (f) setItem lỗi một lần → hạ một nấc, thử lại rồi ghi được
  const s6 = createFakeStorage(); let boom = 1; s6.fail = (k) => k !== PROBE && boom-- > 0;
  st = newStore(s6, { tabId: 'A' }); st.open('g', 0);
  const b0 = budgetOf(st); const key6 = mkey('tuvi');
  assert.doesNotThrow(() => turn(st, key6, 'hỏi', 'đáp'));
  assert.doesNotThrow(() => st.persistNow(), 'setItem lỗi không ném ra ngoài');
  assert.ok(budgetOf(st) < b0, `setItem lỗi ⇒ hạ một nấc ngân sách (${b0} → ${budgetOf(st)})`);
  assert.equal(diskRows('g', key6, s6)?.length, 2, 'thử lại rồi ghi được');
  // (g) lỗi luôn → chỉ ram, lượt vẫn chạy
  const s7 = createFakeStorage(); s7.fail = () => true;
  st = newStore(s7, { tabId: 'A' }); st.open('g', 0);
  const key7 = mkey('phongthuy');
  const h7 = st.begin(key7, { q: 'kho chết', lang: 'vi' });
  assert.doesNotThrow(() => { setText(h7, 'vẫn nói được'); st.persistNow(); });
  assert.equal(st.live(key7), h7, 'lượt vẫn chạy');
  assert.equal(st.msgs(key7)[1]?.t, 'vẫn nói được');
  assert.ok(degradedOf(st), 'báo đã xuống cấp (chỉ ram)');
  return 'CHƯA ĐO MÁY THẬT — số trên là số lần ghi + chi phí GIẢ (bytes/64K ms) trên storage giả; hiệu năng thiết bị thật chưa đo.';
});

test('T11 · (đỏ trước) bản lưu game hỏng: isSaveFailing() ⇒ lần ghi kế nhả chỗ (xoá kho khỏi đĩa, chỉ ram), lượt vẫn chạy; yield() tường minh cũng xoá; chỉ ghi khoá hq-chat:v1:*', () => {
  const gameSave = '{"v":1,"giữ":"nguyên"}';
  const storage = createFakeStorage({ initial: { 'huyenquan:v1': gameSave, 'hq-fortune-q': '{"day":"2026-11-23","n":0}' } });
  let failing = false;
  const st = newStore(storage, { tabId: 'A', isSaveFailing: () => failing });
  st.open('g', 0);
  const key = mkey();
  const h = st.begin(key, { q: 'đang chạy', lang: 'vi' });
  setText(h, 'chữ một'); st.persistNow();
  assert.ok(storage.getItem(OWNER_KEY('g')), 'có bản trên đĩa trước khi game báo lỗi lưu');
  failing = true; // game vừa hiện #hq-savefail (main.js:433)
  setText(h, 'chữ một chữ hai'); st.persistNow(); // lần ghi kế tiếp
  assert.equal(storage.getItem(OWNER_KEY('g')), null, 'nhả chỗ: xoá kho chat khỏi đĩa, chỉ giữ ram');
  assert.ok(st.live(key) === h, 'lượt vẫn chạy');
  assert.equal(h.signal.aborted, false);
  assert.equal(st.msgs(key)[1]?.t, 'chữ một chữ hai', 'chữ vẫn còn trong ram');
  assert.equal(h.finish({ src: 'ai', t: 'chữ một chữ hai' }), true);
  st.persistNow();
  assert.equal(storage.getItem(OWNER_KEY('g')), null, 'vẫn chỉ ram khi game còn lỗi lưu');
  failing = false;
  turn(st, key, 'hỏi 2', 'đáp 2'); st.persistNow();
  assert.equal(diskRows('g', key, storage)?.length, 4, 'game lưu được lại ⇒ kho chat ghi lại được');
  st.yield();
  assert.equal(storage.getItem(OWNER_KEY('g')), null, 'yield() tường minh xoá kho khỏi đĩa');
  assert.equal(st.msgs(key).length, 4, 'ram còn đủ');
  assert.deepEqual([...storage._m.keys()].filter((k) => !k.startsWith('hq-chat:v1:')).sort(), ['hq-fortune-q', 'huyenquan:v1'], 'storage chỉ thêm khoá hq-chat:v1:*');
  assert.equal(storage.getItem('huyenquan:v1'), gameSave, 'bản lưu game không bị đụng');
  assert.equal(storage.getItem('hq-fortune-q'), '{"day":"2026-11-23","n":0}', 'hạn mức khách thầy không bị đụng');
  assert.ok(storage.writes.every((w) => w.key.startsWith('hq-chat:v1:')), 'kho chat không ghi khoá nào ngoài hq-chat:v1:*');
});

test('T12 · (đỏ trước) history(): cặp quá 24 h không gửi, cặp trong 24 h gửi, cặp dừng không gửi; log vẫn còn đủ; phiên ≥14 ngày không chạm bị bỏ khi nạp', () => {
  needCS();
  let nowMs = Date.now();
  const storage = createFakeStorage(); const st = newStore(storage, { tabId: 'A', now: () => nowMs }); st.open('g', 0);
  const key = mkey();
  turn(st, key, 'Câu cũ', 'Đáp cũ');
  nowMs += CS.LIMITS.historyMaxAgeMs + 60_000;
  turn(st, key, 'Câu mới', 'Đáp mới');
  const h = st.begin(key, { q: 'Câu bị dừng', lang: 'vi' }); setText(h, 'nói dở'); h.stop('user');
  assert.deepEqual(st.history(key).map((m) => [m.role, m.content]), [['user', 'Câu mới'], ['assistant', 'Đáp mới']], 'chỉ cặp trọn trong 24 h');
  assert.equal(st.msgs(key).length, 6, 'log vẫn còn đủ');
  st.persistNow();
  const st2 = newStore(storage, { tabId: 'B', now: () => nowMs }); st2.open('g', 0);
  assert.equal(st2.msgs(key).length, 6, 'nạp lại sau 25 h: log vẫn đủ (phiên chưa tới 14 ngày)');
  nowMs += CS.LIMITS.idleDays * 86400000 + 3600000;
  const st3 = newStore(storage, { tabId: 'C', now: () => nowMs }); st3.open('g', 0);
  assert.equal(st3.msgs(key).length, 0, 'phiên ≥14 ngày không chạm bị bỏ khi nạp');
});

test('T13 · (đỏ trước) trần toàn trang: lượt master thứ 4 trả null (3 lượt nền)', () => {
  const st = newStore(); st.open('g', 0);
  const hs = ['tubinh', 'tuvi', 'phongthuy'].map((id) => st.begin(mkey(id), { q: `hỏi ${id}`, lang: 'vi' }));
  assert.ok(hs.every(Boolean), '3 lượt đầu được nhận');
  assert.equal(liveCount(st), 3);
  assert.equal(st.begin(mkey('thanhhoang'), { q: 'hỏi thứ tư', lang: 'vi' }), null, 'lượt thứ 4 bị từ chối');
  hs[0].finish({ src: 'ai', t: 'xong' });
  const h4 = st.begin(mkey('thanhhoang'), { q: 'hỏi thứ tư', lang: 'vi' });
  assert.ok(h4, 'hết một lượt thì nhận lượt mới');
  for (const h of [...hs.slice(1), h4]) h.stop('user');
  assert.equal(liveCount(st), 0);
});

test('T14 · (đỏ trước · lỗ medium) CHỦ CỦA LƯỢT ĐANG CHẠY: (a) đăng xuất giữa stream huỷ lượt, khách thấy 0 dòng; (b) khách đăng nhập: cùng handle, ghi dưới khoá uid; (c) đổi tài khoản: huỷ lượt cũ', () => {
  needCS();
  const key = mkey();
  // (a) Alice đang stream → đăng xuất (open 'g')
  {
    const storage = createFakeStorage(); const st = newStore(storage, { tabId: 'A' }); st.open('u:alice', 120);
    turn(st, key, 'Alice hỏi trước', 'Thầy đáp trước');
    const hA = st.begin(key, { q: 'Alice đang hỏi dở', lang: 'vi' }); setText(hA, 'Alice nghe được đến đây'); st.persistNow();
    const diskBefore = storage.getItem(OWNER_KEY('u:alice'));
    assert.ok(diskBefore, 'kho của Alice có trên đĩa');
    st.open('g', 0); // đăng xuất
    assert.equal(hA.signal.aborted, true, 'lượt của Alice bị huỷ ngay');
    assert.equal(st.live(key), null, 'khách không giữ lượt nào');
    assert.equal(st.msgs(key).length, 0, 'khách mở cùng thầy thấy 0 dòng');
    const lateText = 'Alice nghe được đến đây rồi chữ của Alice sau đăng xuất';
    try { setText(hA, lateText); hA.finish({ src: 'ai', t: lateText }); } catch (_) { /* handle đã đóng — cũng đúng */ }
    st.persistNow();
    assert.equal(st.msgs(key).length, 0, 'chữ tiếp theo của Alice không chảy vào kho khách (ram)');
    assert.equal(storage.getItem(OWNER_KEY('u:alice')), diskBefore, 'kho Alice trên đĩa giữ nguyên như trước lúc đăng xuất');
    const g = storage.getItem(OWNER_KEY('g'));
    assert.ok(!g || !g.includes('sau đăng xuất'), 'chữ của Alice không xuống đĩa của khách');
  }
  // (b) khách đang stream → đăng nhập: cùng handle, vẫn live, owner = 'u:<uid>', xong ghi dưới khoá uid
  {
    const storage = createFakeStorage(); const st = newStore(storage, { tabId: 'A' }); st.open('g', 0);
    turn(st, key, 'Khách hỏi trước', 'Thầy đáp khách');
    const h = st.begin(key, { q: 'Khách đang hỏi dở', lang: 'vi' }); setText(h, 'Đang nói');
    st.open('u:bob', 0);
    assert.ok(st.live(key) === h, 'cùng handle');
    assert.equal(h.signal.aborted, false, 'không huỷ');
    assert.equal(h.owner, 'u:bob');
    assert.equal(st.msgs(key).length, 4, 'nhận lại lịch sử khách');
    setText(h, 'Đang nói nốt'); h.finish({ src: 'ai', t: 'Đang nói nốt' }); st.persistNow();
    const d = diskRows('u:bob', key, storage);
    assert.equal(d?.length, 4, 'xong ghi dưới khoá uid (2 cặp = 4 dòng)');
    assert.equal(d?.[1]?.t, 'Thầy đáp khách', 'lịch sử khách đi theo tài khoản');
    assert.equal(d?.[3]?.t, 'Đang nói nốt', 'câu đang nói dở được ghi trọn khi xong');
    assert.ok(!diskSessions('g', storage)[key], 'kho khách trên đĩa được dọn');
  }
  // (c) Alice → Bob
  {
    const st = newStore(createFakeStorage(), { tabId: 'A' }); st.open('u:alice', 0);
    const hA = st.begin(key, { q: 'Alice đang hỏi', lang: 'vi' });
    st.open('u:bob', 0);
    assert.equal(hA.signal.aborted, true, 'lượt của Alice bị huỷ');
    assert.equal(st.live(key), null);
    assert.equal(st.msgs(key).length, 0, 'Bob thấy 0 dòng');
  }
});

test('T15 · (đỏ trước · lỗ medium) KHÔNG CÒN KHO CHUNG «p»: uidOf (api.uid → state.cloud.uid → dấu cloud-dirty do chính account.js ghi); chưa rõ uid ⇒ chỉ ram; A ở máy mới → u:A; đăng xuất rồi B → u:B; khách → tài khoản nhận lại lịch sử', async () => {
  needCS();
  const dirtyKey = 'huyenquan:v1:cloud-dirty';
  LS.removeItem(dirtyKey);
  try {
    const fresh = () => S.createState(NOW);
    assert.equal(CS.uidOf({ uid: () => 'u1', state: fresh() }, LS), 'u1', 'api.uid() ưu tiên');
    const withCloud = fresh(); withCloud.cloud = { uid: 'u2', rev: 1, at: 1 };
    assert.equal(CS.uidOf({ state: withCloud }, LS), 'u2', 'rồi state.cloud.uid (account.js:108)');
    assert.equal(CS.uidOf({ state: fresh() }, createFakeStorage({ initial: { [dirtyKey]: 'u3' } })), 'u3', 'rồi dấu «còn chưa đẩy mây»');
    assert.ok(!CS.uidOf({ state: fresh() }, LS), 'không có gì ⇒ chưa rõ uid');
    for (const weird of ['', '  ', 'u 4', 'a;b', 'x'.repeat(65), 'vé', '../etc']) {
      assert.ok(!CS.uidOf({ state: fresh() }, createFakeStorage({ initial: { [dirtyKey]: weird } })), `uid lạ bị bỏ: ${JSON.stringify(weird)}`);
      assert.equal(CS.ownerOf(true, weird.trim()), 'p', `đã đăng nhập + uid lạ ⇒ «p»: ${JSON.stringify(weird)}`);
    }
    assert.equal(CS.ownerOf(false, 'u1'), 'g'); assert.equal(CS.ownerOf(false, null), 'g');
    assert.equal(CS.ownerOf(true, 'u1'), 'u:u1'); assert.equal(CS.ownerOf(true, null), 'p');
    // dấu cloud-dirty do CHÍNH account.js ghi (account.js:47 — verify() → pendingMark(true)); :91-92/:132 là cùng một lệnh ghi
    const { createAccount } = await import('../src/game/account.js');
    const accState = S.createState(NOW);
    const account = createAccount({ getState: () => accState, storageKey: S.KEY, storage: LS, request: async (p) => ({ status: 200, ok: true, json: async () => ({ ok: true, ...(p === '/api/auth/otp/verify' ? { me: { uid: 'A', name: 'A' } } : {}) }) }) });
    const vr = await account.verify('otp', 'a@example.test', '123456');
    assert.equal(vr.ok, true);
    assert.equal(LS.getItem(dirtyKey), 'A', 'account.js ghi dấu = me.uid ngay khi đăng nhập, trước khi đẩy mây');
    await account.logout();
    assert.equal(LS.getItem(dirtyKey), null, 'đăng xuất xoá dấu');
    // đã đăng nhập nhưng chưa rõ uid ⇒ kho tạm chỉ ram, không xuống đĩa; lần mở sau thấy bản trống
    const storage = createFakeStorage();
    const st = newStore(storage, { tabId: 'A' }); st.open('p', 0);
    const key = mkey();
    turn(st, key, 'Hỏi khi chưa rõ uid', 'Đáp tạm'); st.persistNow();
    assert.equal(st.msgs(key).length, 2, 'còn trong ram');
    assert.equal([...storage._m.keys()].length, 0, 'không có gì xuống đĩa');
    assert.ok(storage.writes.every((w) => w.key === PROBE), 'không ghi khoá dữ liệu nào khi chưa rõ uid');
    const st2 = newStore(storage, { tabId: 'B' }); st2.open('p', 0);
    assert.equal(st2.msgs(key).length, 0, 'lần mở sau thấy bản trống');
    // tài khoản A ở máy MỚI: chỉ có dấu cloud-dirty = 'A' → kho u:A
    LS.setItem(dirtyKey, 'A');
    const apiA = mkApi({}); // đã đăng nhập, chưa rõ uid, chưa đẩy mây
    const stA = CS.openFor(apiA);
    assert.equal(stA, CS.chatStore, 'openFor trả thể hiện đơn');
    const keyA = CS.masterKey('tubinh', chartOfApi(apiA));
    turn(stA, keyA, 'A hỏi ở máy mới', 'A nhận đáp'); stA.persistNow();
    assert.equal(diskRows('u:A', keyA, LS)?.length, 2, 'kho của A nằm dưới khoá u:A (không còn kho chung p)');
    assert.equal(readDisk('p', LS) ?? null, null, 'không có kho chung p');
    // đăng xuất rồi tài khoản B → kho u:B, không thấy gì của A
    const apiG = mkApi({ guest: true });
    assert.equal(CS.openFor(apiG).msgs(keyA).length, 0, 'khách không thấy lịch sử của A');
    const apiB = mkApi({ uid: 'B' }); const stB = CS.openFor(apiB);
    const keyB = CS.masterKey('tubinh', chartOfApi(apiB));
    assert.equal(stB.msgs(keyB).length, 0, 'B không thấy gì của A');
    turn(stB, keyB, 'B hỏi', 'B nhận đáp'); stB.persistNow();
    assert.equal(diskRows('u:B', keyB, LS)?.length, 2, 'kho của B ở u:B');
    assert.ok(!JSON.stringify(readDisk('u:B', LS)).includes('A hỏi ở máy mới'));
    // khách → tài khoản: nhận lại lịch sử khách
    const apiG2 = mkApi({ guest: true }); const stG2 = CS.openFor(apiG2);
    const keyG = CS.masterKey('tuvi', chartOfApi(apiG2));
    turn(stG2, keyG, 'Khách hỏi', 'Thầy đáp khách');
    const apiC = mkApi({ uid: 'C' }); const stC = CS.openFor(apiC);
    assert.equal(stC.msgs(keyG).length, 2, 'tài khoản nhận lại lịch sử khách');
    assert.equal(stC.msgs(keyG)[1]?.t, 'Thầy đáp khách');
  } finally {
    LS.removeItem(dirtyKey);
  }
});

test('T16 · (đỏ trước) xp thu hẹp: chọn bản mây xp thấp hơn (60 < 120) ⇒ lịch sử CÒN, note() = null; xp 10 < 120 (xoá dữ liệu rồi lập lại lá số) ⇒ lịch sử bị bỏ + note() = «reset»; xp không giảm ⇒ giữ', () => {
  const st = newStore();
  const key = mkey();
  st.open('g', 120);
  turn(st, key, 'Câu trước khi đổi bản', 'Đáp trước khi đổi bản');
  st.open('g', 60); // chọn bản mây có xp thấp hơn
  assert.equal(texts(st.msgs(key)).length, 2, 'lịch sử còn');
  assert.equal(noteOf(st), null, 'không có ghi chú');
  st.open('g', 60);
  assert.equal(texts(st.msgs(key)).length, 2, 'xp không giảm ⇒ giữ');
  st.open('g', 10); // vừa xoá dữ liệu rồi lập lại lá số
  assert.equal(st.msgs(key).length, 0, 'lịch sử bị bỏ');
  assert.equal(noteOf(st), 'reset');
  const st2 = newStore(); st2.open('g', 120); turn(st2, key, 'q', 'a'); st2.open('g', 11);
  assert.equal(st2.msgs(key).length, 2, 'xp 11 không phải game mới lập (REWARD.chart = 10)');
  assert.equal(noteOf(st2), null);
});

test('T16b · (đỏ trước) view: khi lịch sử bị bỏ vì bản lưu game được tạo lại, khung thầy hiện dòng báo', async () => {
  needCS();
  await answerText();
  planSingle();
  const uid = 't16b';
  const api1 = mkApi({ uid, xp: 120 });
  let root = await mountMaster(api1, MU, { greet: '', masterId: 'tubinh' });
  assert.ok((await askMaster(root, Q_TOOL)).ok);
  await waitTurnDone();
  const key = CS.masterKey('tubinh', chartOfApi(api1));
  assert.equal(CS.openFor(api1).msgs(key).length, 2);
  api1.panel.close();
  const api2 = mkApi({ uid, xp: 10 }); // bản lưu game được tạo lại
  root = await mountMaster(api2, MU, { greet: '', masterId: 'tubinh' });
  assert.equal(CS.openFor(api2).msgs(key).length, 0, 'lịch sử cũ bị bỏ');
  assert.ok(root.textContent.includes('Đã xoá lịch sử trò chuyện cũ vì bản lưu game được tạo lại.'), 'thấy dòng báo');
  assert.equal(api2.panel.close(), true);
});

// ---------------------------------------------------------------------------
// B. MÁY CHỦ NPC — worker/npc-chat.js + worker/llm.js (T17–T20)
// ---------------------------------------------------------------------------
const npcReq = (text, { cookie = 'hq_sid=sid-ok', raw = null } = {}) => new Request(ORIGIN + NPC_PATH, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: raw ?? JSON.stringify({ npc: NPC, text }),
});
const Q_PLAIN = 'Hôm nay phố có chuyện gì mới không?'; // hỏi thường — máy chủ không cache được
const Q_SOCIAL = 'Tiệm mở cửa tới mấy giờ?';           // xã giao (giờ mở cửa) — cache được, lần đầu trượt cache
async function measuredNpc(text, opts = {}) {
  const { env } = mkEnv(opts);
  const r = await measure(async () => { const res = await W_NC.handleNpcChat(npcReq(text), env); return { res, body: await res.json() }; });
  return { res: r.res.res, body: r.res.body, t0: r.t0, tEnd: r.tEnd, ops: r.ops, env };
}
function splitTiming(r) {
  const fetchOp = r.ops.find((o) => o.name === 'llm.fetch');
  if (!fetchOp) return { fetchOp: null, pre: NaN, post: NaN, toFetch: NaN, afterFetch: NaN };
  const d = depths(r.ops);
  return { fetchOp, pre: d.get(fetchOp) - 1, post: Math.max(...d.values()) - d.get(fetchOp), toFetch: fetchOp.t0 - r.t0, afterFetch: r.tEnd - fetchOp.t1 };
}
const isKvAi = (o) => o.name === 'kv.get' && /^ai:/.test(o.key);
const ALL_BODIES = []; // mọi body askAI bắt được bằng fetch giả trong suốt buổi chạy (T31 kiểm chính sách)

test('T17 · (đỏ trước · đo trên CHÍNH worker/npc-chat.js) chuẩn bị trước LLM chạy song song: độ sâu I/O tuần tự trước LLM 6→3 (hỏi thường), 7→5 (xã giao trượt cache); sau LLM 4–5→2; tổng thời gian ≈ bước chậm nhất', async () => {
  const unit = await ioUnit();
  const notes = [], fail = [];
  for (const [label, text, preMax] of [['hỏi thường', Q_PLAIN, 3], ['xã giao trượt cache', Q_SOCIAL, 5]]) {
    const r = await measuredNpc(text);
    if (r.res.status !== 200 || r.body.ok !== true || r.body.fallback) { fail.push(`${label}: máy chủ không trả câu của mô hình (HTTP ${r.res.status}, fallback ${r.body.fallback})`); continue; }
    const t = splitTiming(r);
    const aiReads = r.ops.filter(isKvAi).length;
    notes.push(`${label}: trước LLM = ${t.pre} (≤${preMax}), sau LLM = ${t.post} (≤2), gọi mô hình ở ${Math.round(t.toFetch)} ms (≤${Math.round(unit * preMax + 45)}), xong ${Math.round(t.afterFetch)} ms sau mô hình (≤${Math.round(unit * 2 + 45)}), đọc ai:* ${aiReads} lần`);
    if (t.pre > preMax) fail.push(`${label}: trước LLM còn ${t.pre} chuỗi I/O tuần tự (chỉ tiêu ≤${preMax})`);
    if (t.post > 2) fail.push(`${label}: sau LLM còn ${t.post} chuỗi I/O tuần tự (chỉ tiêu ≤2)`);
    if (aiReads !== 3) fail.push(`${label}: đọc khoá ai:* ${aiReads} lần (đúng 3 khoá, mỗi khoá một lần)`);
    if (t.toFetch > unit * preMax + 45) fail.push(`${label}: gọi mô hình chỉ sau ${Math.round(t.toFetch)} ms — các bước trước LLM vẫn chờ CỘNG dồn (một I/O giả 20 ms trên máy này mất ${unit.toFixed(1)} ms)`);
    if (t.afterFetch > unit * 2 + 45) fail.push(`${label}: sau mô hình còn ${Math.round(t.afterFetch)} ms — các lần ghi vẫn chờ CỘNG dồn`);
  }
  for (const [label, text, opts] of [
    ['hết hạn mức', Q_PLAIN, { seed: { [`npcq:uid-1:${vnDay()}`]: JSON.stringify({ chat: NC.QUOTA.chat, biz: 0 }) } }],
    ['cache trúng', 'xin chào', { seed: { [NC.cacheKey(NPC.id, 'greet', 0)]: '«Chào khách!»' } }],
  ]) {
    const r = await measuredNpc(text, opts);
    notes.push(`${label}: đọc ai:* ${r.ops.filter(isKvAi).length} lần`);
    if (r.ops.filter(isKvAi).length !== 0) fail.push(`${label}: không được đọc khoá ai:* (thực tế ${r.ops.filter(isKvAi).length})`);
    if (r.ops.some((o) => o.name === 'llm.fetch')) fail.push(`${label}: không được gọi mô hình`);
  }
  if (fail.length) throw new Error([...fail, ...notes.map((x) => `đo: ${x}`)].join('\n  '));
  return `${notes.join(' · ')} — I/O giả 20 ms; chưa có số production.`;
});

test('T17b · (đỏ trước) worker/llm.js export llmPrepare(env): ba công tắc AI đọc SONG SONG (≈ bước chậm nhất), không ném khi KV lỗi; llmChat dùng prep không đọc lại khoá ai:*', async () => {
  assert.equal(typeof W_LLM.llmPrepare, 'function', 'worker/llm.js phải export llmPrepare(env)');
  const unit = await ioUnit();
  const fail = [];
  const { env } = mkEnv();
  const r = await measure(() => W_LLM.llmPrepare(env));
  const gets = r.ops.filter((o) => o.name === 'kv.get');
  if (JSON.stringify(gets.map((o) => o.key).sort()) !== JSON.stringify(['ai:config', 'ai:enabled', 'ai:free_enabled'])) fail.push(`llmPrepare phải đọc đúng 3 khoá công tắc, thực tế ${JSON.stringify(gets.map((o) => o.key))}`);
  if (gets.length === 3 && Math.max(...depths(gets).values()) !== 1) fail.push(`ba lần đọc phải chạy song song (cùng độ sâu 1), thực tế độ sâu lớn nhất ${Math.max(...depths(gets).values())}`);
  if (r.tEnd - r.t0 > unit + 45) fail.push(`llmPrepare mất ${Math.round(r.tEnd - r.t0)} ms — gần bằng TỔNG (3 × ${unit.toFixed(1)} ms) chứ không phải bước chậm nhất`);
  const bad = mkEnv({ throwGet: () => true, throwPut: () => true });
  await assert.doesNotReject(() => W_LLM.llmPrepare(bad.env), 'KV ném lỗi ⇒ llmPrepare không ném');
  // llmChat với prep: không đọc lại khoá ai:*
  const prep = await W_LLM.llmPrepare(env);
  const r2 = await measure(async () => { const res = await W_LLM.llmChat(env, [{ role: 'user', content: 'xin chào' }], { prep }); return res; });
  if (r2.res?.ok !== true) fail.push('llmChat với prep phải trả câu của mô hình');
  if (r2.ops.filter(isKvAi).length !== 0) fail.push(`dùng prep: không được đọc lại khoá ai:*, thực tế ${r2.ops.filter(isKvAi).length} lần`);
  if (fail.length) throw new Error(fail.join('\n  '));
  return `llmPrepare ${Math.round(r.tEnd - r.t0)} ms với I/O giả 20 ms (${unit.toFixed(1)} ms/thao tác trên máy này).`;
});

test('T18 · (giữ xanh) hợp đồng /api/npc/chat không đổi — 12 tình huống', async () => {
  const bad = [];
  const chk = async (label, fn) => { try { await fn(); } catch (e) { bad.push(`${label}: ${shortErr(e)}`); } };
  const qk = `npcq:uid-1:${vnDay()}`, ck = NC.cacheKey(NPC.id, 'greet', 0);
  const call = async (text, opts = {}, reqOpts = {}) => {
    const { env, kv } = mkEnv({ delay: 0, ...opts });
    const res = await W_NC.handleNpcChat(npcReq(text, reqOpts), env);
    return { res, body: await res.json(), kv };
  };
  const noIo = (list) => list.filter((o) => o.name.startsWith('kv.') || o.name === 'llm.fetch' || o.name.startsWith('do.mem')).length;
  await chk('① hết hạn mức → «quota», không gọi mô hình / memGet / memPut', async () => {
    OP.list = []; OP.on = true;
    const { res, body } = await call(Q_PLAIN, { seed: { [qk]: JSON.stringify({ chat: NC.QUOTA.chat, biz: 0 }) } });
    OP.on = false;
    assert.equal(res.status, 200); assert.equal(body.fallback, 'quota');
    assert.equal(OP.list.filter((o) => o.name === 'llm.fetch' || o.name === 'do.memGet' || o.name === 'do.memPut').length, 0);
  });
  await chk('② cache trúng → cached:true, không gọi mô hình, vẫn memPut', async () => {
    OP.list = []; OP.on = true;
    const { res, body } = await call('xin chào', { seed: { [ck]: '«Chào khách!»' } });
    OP.on = false;
    assert.equal(res.status, 200); assert.equal(body.cached, true); assert.equal(body.text, '«Chào khách!»');
    assert.equal(OP.list.filter((o) => o.name === 'llm.fetch').length, 0);
    assert.equal(OP.list.filter((o) => o.name === 'do.memPut').length, 1);
  });
  await chk('③ KV ném MỌI khoá → vẫn HTTP 200 ok:true (không 500)', async () => {
    const { res, body } = await call(Q_PLAIN, { throwGet: () => true, throwPut: () => true });
    assert.equal(res.status, 200); assert.equal(body.ok, true); assert.equal(typeof body.text, 'string');
  });
  await chk('③b KV ném mọi khoá TRỪ ai:config → 200, vẫn trả câu của mô hình', async () => {
    const { res, body } = await call(Q_PLAIN, { throwGet: (k) => k !== 'ai:config', throwPut: () => true });
    assert.equal(res.status, 200); assert.equal(body.ok, true); assert.equal(body.fallback, undefined);
    assert.ok(String(body.text).includes('của chủ tiệm'), 'câu của mô hình không bị mất');
  });
  await chk('④ Durable Object Economy ném → 200 ok:true', async () => {
    const { res, body } = await call(Q_PLAIN, { econThrow: { get: true, put: true } });
    assert.equal(res.status, 200); assert.equal(body.ok, true); assert.equal(body.fallback, undefined);
  });
  await chk('⑤ khách → «login», 0 I/O KV / mô hình / trí nhớ', async () => {
    OP.list = []; OP.on = true;
    const { res, body } = await call('xin chào', {}, { cookie: null });
    OP.on = false;
    assert.equal(res.status, 200); assert.equal(body.fallback, 'login');
    assert.equal(noIo(OP.list), 0);
  });
  await chk('⑥ mức A → «crisis», 0 I/O KV / mô hình / trí nhớ', async () => {
    OP.list = []; OP.on = true;
    const { res, body } = await call(Q_CRISIS_A);
    OP.on = false;
    assert.equal(res.status, 200); assert.equal(body.fallback, 'crisis');
    assert.equal(noIo(OP.list), 0);
  });
  await chk('⑦ thân hỏng → 400 bad', async () => {
    const { res, body } = await call('', {}, { raw: 'not-json{{' });
    assert.equal(res.status, 400); assert.equal(body.ok, false); assert.equal(body.err, 'bad');
  });
  await chk('⑧a ai:enabled=0 → «ai_off» với câu thường', async () => {
    const { res, body } = await call(Q_PLAIN, { seed: { 'ai:enabled': '0' } });
    assert.equal(res.status, 200); assert.equal(body.fallback, 'ai_off');
  });
  await chk('⑧b ai:enabled=0 → xã giao VẪN trả câu cache', async () => {
    const { res, body } = await call('xin chào', { seed: { 'ai:enabled': '0', [ck]: '«Chào khách!»' } });
    assert.equal(res.status, 200); assert.equal(body.cached, true); assert.equal(body.fallback, undefined);
  });
  await chk('⑨ không có ECONOMY → 200', async () => {
    const { res, body } = await call(Q_PLAIN, { econ: false });
    assert.equal(res.status, 200); assert.equal(body.ok, true); assert.equal(body.fallback, undefined);
  });
  await chk('⑩ lượt 2 thấy hạn mức đã đếm từ lượt 1', async () => {
    const { env, kv } = mkEnv({ delay: 0 });
    const a = await (await W_NC.handleNpcChat(npcReq(Q_PLAIN), env)).json();
    const b = await (await W_NC.handleNpcChat(npcReq('Chủ tiệm ở đây lâu chưa?'), env)).json();
    assert.equal(a.left.chat, NC.QUOTA.chat - 1);
    assert.equal(b.left.chat, NC.QUOTA.chat - 2);
    assert.equal(JSON.parse(kv._m.get(qk)).chat, 2);
  });
  await chk('⑪ left đúng theo số đã đếm', async () => {
    const { body } = await call(Q_PLAIN, { seed: { [qk]: JSON.stringify({ chat: 5, biz: 2 }) } });
    assert.deepEqual(body.left, { chat: NC.QUOTA.chat - 6, biz: NC.QUOTA.biz - 2 });
  });
  if (bad.length) throw new Error(bad.join('\n  '));
});

test('T19 · (giữ xanh, hành vi) bộ đếm lượt gọi mô hình LUÔN được chờ: mô hình trả 500 → get/put dayagg kết thúc TRƯỚC khi handleNpcChat trả; llmChat không truyền deferCount vẫn chờ', async () => {
  const k = `dayagg:${new Date().toISOString().slice(0, 10)}`;
  const cfg = { 'ai:config': JSON.stringify({ apiKey: 'test-key' }) };
  // (1) qua handleNpcChat, mô hình trả 500 → «llm_failed»
  {
    const { env, kv } = mkEnv({ seed: cfg }); // I/O giả trễ 20 ms → bộ đếm fire-and-forget sẽ lộ ra
    NET.model.status = 500;
    const r = await measure(async () => (await W_NC.handleNpcChat(npcReq(Q_PLAIN), env)).json());
    NET.model.status = 200;
    assert.equal(r.res.fallback, 'llm_failed', 'trả câu mẫu khi mọi backend hỏng');
    const agg = JSON.parse(kv._m.get(k) || '{}');
    assert.equal(agg.llm_npc_calls, 1);
    assert.equal(agg.llm_npc_err, 1, 'llm_npc_err không mất khi backend lỗi');
    const counter = r.ops.filter((o) => o.key === k);
    assert.equal(counter.length, 2, 'get dayagg → put dayagg');
    assert.ok(Math.max(...counter.map((o) => o.t1)) <= r.tEnd, 'bộ đếm kết thúc trước khi handleNpcChat trả (không fire-and-forget)');
  }
  // (2) llmChat gọi trực tiếp, không deferCount (như scripts/test-worker-log.mjs:154-184)
  {
    const { env, kv } = mkEnv({ seed: cfg });
    const r = await measure(() => W_LLM.llmChat(env, [{ role: 'user', content: 'xin chào' }], { tag: 'npc' }));
    assert.equal(r.res.ok, true);
    const counter = r.ops.filter((o) => o.key === k);
    assert.equal(counter.length, 2);
    assert.ok(Math.max(...counter.map((o) => o.t1)) <= r.tEnd, 'llmChat không truyền deferCount vẫn chờ bộ đếm');
    assert.equal(JSON.parse(kv._m.get(k)).llm_npc_calls, 1);
  }
});

test('T19b · (đỏ trước) llmChat(env, messages, { deferCount: true }) trả { counted } — promise của bộ đếm để máy chủ gom chung các lần ghi', async () => {
  const k = `dayagg:${new Date().toISOString().slice(0, 10)}`;
  const { env, kv } = mkEnv({ seed: { 'ai:config': JSON.stringify({ apiKey: 'test-key' }) } });
  const r = await W_LLM.llmChat(env, [{ role: 'user', content: 'xin chào' }], { deferCount: true });
  assert.equal(r.ok, true);
  assert.equal(typeof r.counted?.then, 'function', 'trả promise «counted»');
  await r.counted;
  assert.equal(JSON.parse(kv._m.get(k)).llm_npc_calls, 1, 'chờ counted xong thì bộ đếm đã ghi');
});

test('T20 · (đỏ trước) phản hồi /api/npc/chat có gọi LLM mang Server-Timing (npc-pre, npc-llm, npc-post); phản hồi không qua LLM không mang', async () => {
  const st = (res) => res.headers.get('Server-Timing') || '';
  const a = await W_NC.handleNpcChat(npcReq(Q_PLAIN), mkEnv({ delay: 0 }).env);
  assert.equal(a.status, 200);
  for (const key of ['npc-pre', 'npc-llm', 'npc-post']) assert.ok(st(a).includes(key), `Server-Timing thiếu ${key}: «${st(a)}»`);
  assert.match(st(a), /dur=\d/, 'Server-Timing có dur=');
  assert.equal((await a.json()).fallback, undefined);
  const ck = NC.cacheKey(NPC.id, 'greet', 0);
  for (const [label, req, opts] of [
    ['hết hạn mức', npcReq(Q_PLAIN), { seed: { [`npcq:uid-1:${vnDay()}`]: JSON.stringify({ chat: NC.QUOTA.chat, biz: 0 }) } }],
    ['cache trúng', npcReq('xin chào'), { seed: { [ck]: '«Chào khách!»' } }],
    ['khách', npcReq('xin chào', { cookie: null }), {}],
    ['mức A', npcReq(Q_CRISIS_A), {}],
  ]) {
    const res = await W_NC.handleNpcChat(req, mkEnv({ delay: 0, ...opts }).env);
    await res.text();
    assert.equal(st(res), '', `${label}: không qua LLM thì không mang Server-Timing`);
  }
});

// ---------------------------------------------------------------------------
// C. KHUNG THẦY — view THẬT (src/game/master-ui.js) + askAI THẬT + fetch giả SSE
// ---------------------------------------------------------------------------
test('H0 · tự kiểm hạ tầng giả: DOM, bộ chọn, innerHTML, MutationObserver giả, form, localizeSubtree thật, askAI thật + SSE giả', async () => {
  const host = DOC.createElement('div');
  DOC.body.appendChild(host);
  host.innerHTML = '<div class="hq-master"><div class="hq-master-log" data-role="log"></div><form class="hq-master-ask" data-role="form"><input class="hq-input" name="q" maxlength="300" placeholder="Hỏi thầy &amp; thêm &lt;ít&gt; «đi»…" autocomplete="off"><button class="hq-btn hq-primary" type="submit">Hỏi</button></form></div>';
  const form = host.querySelector('form'), inp = form.querySelector('input'), btn = form.querySelector('button');
  // (so nhận diện node DOM bằng assert.ok(a === b): assert.equal với node sẽ dựng diff khổng lồ của cả cây DOM)
  assert.ok(host.querySelector('.hq-master [data-role="form"] button.hq-btn[type=submit]') === btn, 'bộ chọn: hậu duệ + thuộc tính');
  assert.ok(host.querySelector('.hq-master-log') === host.querySelector('[data-role=log]'), 'bộ chọn: class và thuộc tính');
  assert.equal(inp.getAttribute('placeholder'), 'Hỏi thầy & thêm <ít> «đi»…', 'thực thể HTML được giải mã');
  assert.equal(inp.getAttribute('maxlength'), '300');
  assert.equal(host.textContent, 'Hỏi', 'text của thẻ');
  assert.ok(form.q === inp, 'form.<name>');
  assert.equal(host.isConnected, true);
  let submits = 0;
  form.onsubmit = (e) => { e.preventDefault(); submits++; };
  btn.click();
  assert.equal(submits, 1, 'bấm nút submit → form submit');
  assert.equal(form._navigations || 0, 0, 'preventDefault → không rời trang');
  btn.disabled = true;
  assert.equal(pressEnter(host, 'khác').ok, false, 'nút mặc định bị khóa → Enter không gửi');
  btn.disabled = false;
  assert.equal(pressEnter(host, 'câu A').ok, true, 'Enter gửi được khi nút mở');
  assert.equal(inp.value, 'câu A');
  // MutationObserver giả bắn khi subtree đổi; phần tử rời cây → isConnected = false
  const seen = [];
  const mo = new MutationObserver((recs) => seen.push(...recs));
  mo.observe(DOC.body, { childList: true, subtree: true }); // như mã cũ: quan sát panel (main.js) / body
  host.querySelector('[data-role=log]').innerHTML = '<p class="hq-sub">a &amp; b</p>';
  await settle(3);
  assert.ok(seen.some((x) => x.type === 'childList' && x.addedNodes.length > 0), 'MutationObserver giả bắn callback khi subtree đổi');
  seen.length = 0;
  host.remove(); await settle(3);
  assert.equal(host.isConnected, false, 'isConnected = false sau khi tháo khỏi cây');
  assert.ok(seen.some((x) => x.type === 'childList' && x.removedNodes.includes(host)), 'MutationObserver giả bắn cả khi phần tử bị tháo khỏi cha (như panel.close → replaceChildren)');
  mo.disconnect();
  // TreeWalker + localizeSubtree THẬT của i18n.js trên DOM giả
  const box = DOC.createElement('p'); box.textContent = 'HUYỀN QUÁN'; DOC.body.appendChild(box);
  await I18N.setLang('en', { persist: false });
  I18N.localizeSubtree(box);
  const enText = box.textContent;
  await I18N.setLang('vi', { persist: false });
  box.remove();
  assert.equal(enText, 'MYSTIC HALL', 'localizeSubtree thật dịch text node của DOM giả');
  // askAI THẬT + SSE giả: một vòng, đủ chữ
  await answerText();
  assert.ok(ANSWER.length > 700, 'câu mẫu đủ dài');
  assert.equal(I18N.cleanVi(ANSWER), ANSWER, 'câu mẫu đi qua cleanVi không đổi');
  resetNet();
  planSingle();
  const api = mkApi({ uid: 'h0' });
  const ai = await engine();
  const o = await ai.askAI(`[Hỏi Thầy Tử Bình — chuyên bát tự tứ trụ, dụng thần, đại vận, lưu niên] ${Q_TOOL}`, chartOfApi(api), { enabled: true, endpoint: '/zai/api/paas/v4', apiKey: '', model: 'glm-5.3-flash', preset: 'game' }, { history: [] });
  assert.equal(o.source, 'ai', `askAI trả source «ai» (thực tế ${o.source}, why=${o.meta?.why})`);
  assert.equal(I18N.cleanVi(o.text), ANSWER, 'askAI ghép đủ chữ từ SSE giả');
  assert.equal(NET.llm.length, 1, 'đúng 1 request cho 1 vòng');
  assert.equal(NET.llm[0].body.max_tokens, undefined, 'engine không đặt max_tokens');
});

test('V1 · (BẮT BUỘC 1+2 · T25) đóng bảng giữa stream rồi mở lại: thấy câu hỏi + phần đã trả lời, stream TIẾP TỤC tới xong đủ chữ, Neo + chip hiện; request không bị huỷ; mở lại nhiều lần không sinh request thứ hai', async () => {
  await answerText();
  resetNet();
  const api = mkApi({ uid: 't-v1' });
  planTwoRounds(260);
  const mounted = () => waitUntil(() => api.panel.bodyEl.querySelector('.hq-master'), 8000, 'bảng thầy dựng xong');
  FU.openFortune(api, 'tubinh'); // như thầy miếu / nút HUD mở bảng (fortune-ui.js › openFortune)
  let root = await mounted();
  assert.ok((await askMaster(root, Q_TOOL)).ok, 'gửi được câu hỏi');
  await waitUntil(() => sentChars() >= 260, 12000, 'stream ≥ 260 ký tự');
  await sleep(120);
  const partial = NET.llm[NET.llm.length - 1].sent;
  assert.ok(partial.length >= 200, 'đã có ≥ 200 ký tự trước khi đóng bảng');
  const rounds = NET.llm.length;
  assert.equal(rounds, 2, 'câu này đi 2 vòng (tool → trả lời)');
  // ĐÓNG BẢNG — nút X / Esc / «Dẫn đường» / mở bảng khác đều replaceChildren (main.js:342, :360)
  assert.equal(api.panel.close(), true);
  await settle(6); await sleep(220); // kịp cả rAF + MutationObserver của mã cũ (master-ui.js:125-126)
  assert.equal(root.isConnected, false, 'bảng đã đóng');
  assert.equal(NET.llm.some((r) => r.aborted), false, 'đóng bảng KHÔNG được huỷ request (trước sửa: abort → câu đang trả lời mất trắng)');
  // MỞ LẠI
  FU.openFortune(api, 'tubinh');
  root = await mounted();
  await waitUntil(() => visibleText(root).includes(Q_TOOL), 3000, 'mở lại: thấy câu hỏi trong lịch sử'); // lần vẽ đầu có thể qua rAF
  const shown = visibleText(root);
  assert.ok(shown.includes(partial), 'mở lại: thấy phần thầy đã trả lời');
  assert.equal(NET.llm.length, rounds, 'mở lại không sinh request mới');
  assert.equal(sendBtn(root)?.textContent.trim(), 'Dừng', 'vẫn còn lượt chạy → nút «Dừng»');
  // CHO CHỮ CHẠY TIẾP TỚI XONG
  NET.release();
  await waitTurnDone();
  assert.equal(liveText(root), ANSWER, 'stream tiếp tục và KẾT THÚC ĐỦ CHỮ, không cắt ngang');
  assert.ok(root.querySelector('.hq-neo'), 'badge Neo hiện');
  assert.ok(root.querySelectorAll('.hq-choice').length >= 1, 'chip gợi ý hiện');
  assert.equal(NET.llm.length, rounds, 'đúng số vòng của câu đó, không vòng thừa');
  assert.equal(sendBtn(root)?.type, 'submit', 'hết lượt chạy → nút trở lại là nút gửi');
  // MỞ LẠI NHIỀU LẦN → không request thứ hai, lịch sử còn
  for (let i = 0; i < 3; i++) {
    assert.equal(api.panel.close(), true); await settle(3);
    FU.openFortune(api, 'tubinh');
    root = await mounted();
    await waitUntil(() => visibleText(root).includes(ANSWER), 3000, 'lịch sử vẽ xong sau khi mở lại'); // như người chơi nhìn thấy bảng rồi mới đóng
  }
  assert.equal(NET.llm.length, rounds, 'mở lại bảng nhiều lần không sinh request thứ hai');
  const fin = visibleText(root);
  assert.ok(fin.includes(Q_TOOL) && fin.includes(ANSWER), 'lịch sử còn nguyên sau nhiều lần đóng–mở');
  assert.equal(api.panel.close(), true);
});

test('V2 · (BẮT BUỘC 3 · T3/T27) nút Dừng: lúc có lượt chạy nút gửi thành «Dừng»; bấm → huỷ request, phần đã nói còn, nhãn «Đã dừng…», lưu trạng thái đã dừng, không vào history()', async () => {
  await answerText();
  resetNet();
  const api = mkApi({ uid: 't-v2' });
  planTwoRounds(260);
  let root = await mountMaster(api, MU, { greet: '', masterId: 'tubinh' });
  assert.ok((await askMaster(root, Q_TOOL)).ok);
  await waitUntil(() => sentChars() >= 260, 12000, 'stream ≥ 260 ký tự');
  await sleep(120);
  // nút gửi đổi thành «Dừng» (trước sửa: nút vẫn là «Hỏi», không có cách dừng — master-ui.js:42)
  const btn = sendBtn(root);
  assert.equal(btn.type, 'button', 'nút gửi đổi thành type=button');
  assert.equal(btn.textContent.trim(), 'Dừng', 'nút gửi đổi thành «Dừng»');
  assert.equal(btn.disabled, false, 'nút không bị khóa');
  assert.equal(inputEl(root).disabled, false, 'ô nhập không bị khóa lúc đang trả lời (trước sửa: master-ui.js:63)');
  const partial = NET.llm[NET.llm.length - 1].sent;
  btn.click();
  await settle(6); await sleep(150);
  assert.equal(NET.llm[NET.llm.length - 1].signal.aborted, true, 'request bị huỷ (canceled)');
  const body = liveText(root) ?? '';
  assert.ok(body.includes(partial), 'phần thầy đã nói được giữ lại');
  assert.ok(root.textContent.includes('Đã dừng — phần thầy đã nói được giữ lại.'), 'nhãn «Đã dừng…» hiện');
  assert.equal(sendBtn(root).type, 'submit', 'nút trở lại là nút gửi');
  needCS();
  const st = CS.openFor(api);
  const key = CS.masterKey('tubinh', chartOfApi(api));
  const rows = st.msgs(key);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].st, 'stopped', 'lưu trạng thái đã dừng');
  assert.equal(rows[1].t, partial, 'lưu đúng phần đã nói');
  assert.equal(st.history(key).length, 0, 'cặp bị dừng không vào lịch sử gửi mô hình');
  assert.equal(st.live(key), null);
  // mở lại: nhãn + phần chữ còn
  assert.equal(api.panel.close(), true); await settle(3);
  root = await mountMaster(api, MU, { greet: '', masterId: 'tubinh' });
  await waitUntil(() => root.textContent.includes('Đã dừng — phần thầy đã nói được giữ lại.'), 3000, 'mở lại vẫn thấy nhãn đã dừng');
  assert.ok(visibleText(root).includes(partial), 'mở lại vẫn thấy phần đã nói');
  assert.equal(sendBtn(root).type, 'submit', 'không còn lượt chạy → nút là nút gửi, không phải «Dừng»');
  assert.equal(api.panel.close(), true);
});

test('V3 · (T27) toast + bong bóng HUD đều qua alive(): bảng đóng tới khi xong → đúng 1 toast + câu đầu; đã đăng xuất / đổi lá số → 0 toast, 0 bong bóng; sau finish không còn interval, masterSay không gọi lại', async () => {
  await answerText();
  const base = TMR.intervals.size;
  // (i) còn cùng lá số, chưa đăng xuất — bảng đóng, lượt chạy nền tới xong
  resetNet();
  planTwoRounds(200);
  const api = mkApi({ uid: 't-v3a' });
  let root = await mountMaster(api, MU, { greet: '', masterId: 'tubinh', alive: () => true });
  assert.ok((await askMaster(root, Q_TOOL)).ok);
  await waitUntil(() => sentChars() >= 200, 12000, 'stream ≥ 200 ký tự');
  await sleep(100);
  assert.ok(api.says.length >= 1 && api.says[0] === '…', 'đầu lượt thầy nói «…» lên HUD');
  assert.equal(api.panel.close(), true); await settle(4);
  NET.release();
  await waitTurnDone(); await sleep(300);
  const done = api.toasts.filter((t) => / vừa luận xong câu hỏi của bạn\.$/.test(t));
  assert.equal(done.length, 1, `đúng 1 toast «<Thầy> vừa luận xong câu hỏi của bạn.» (thực tế ${JSON.stringify(api.toasts)})`);
  const first = api.says[api.says.length - 1];
  assert.ok(typeof first === 'string' && first.length > 0 && first.length <= 60 && ANSWER.startsWith(first), 'bong bóng HUD mang câu đầu của lời thầy');
  assert.equal(TMR.intervals.size, base, 'sau finish không còn interval (2 s, 1 s)');
  const nSays = api.says.length, nToasts = api.toasts.length;
  await sleep(500);
  assert.equal(api.says.length, nSays, 'masterSay không được gọi lại sau finish');
  assert.equal(api.toasts.length, nToasts, 'không toast lặp');
  // (ii) alive() = false ngay từ đầu (đã đăng xuất / đã đổi lá số)
  resetNet();
  planSingle();
  const api2 = mkApi({ uid: 't-v3b' });
  root = await mountMaster(api2, MU, { greet: '', masterId: 'tubinh', alive: () => false });
  assert.ok((await askMaster(root, Q_TOOL)).ok);
  await waitTurnDone(); await sleep(300);
  assert.deepEqual(api2.says, [], '0 bong bóng HUD khi không còn cùng chủ / lá số');
  assert.deepEqual(api2.toasts, [], '0 toast');
  needCS();
  assert.equal(CS.openFor(api2).msgs(CS.masterKey('tubinh', chartOfApi(api2))).length, 2, 'lượt vẫn chạy nốt và được lưu vào phiên cũ');
  assert.equal(api2.panel.close(), true);
  // (iii) đổi lá số GIỮA stream
  resetNet();
  planSingle(200);
  let alive = true;
  const api3 = mkApi({ uid: 't-v3c' });
  root = await mountMaster(api3, MU, { greet: '', masterId: 'tubinh', alive: () => alive });
  assert.ok((await askMaster(root, Q_TOOL)).ok);
  await waitUntil(() => sentChars() >= 200, 12000, 'stream ≥ 200 ký tự');
  await sleep(100);
  const says0 = api3.says.length, toasts0 = api3.toasts.length;
  assert.ok(says0 >= 1);
  alive = false; // người chơi vừa sửa giờ sinh
  NET.release();
  await waitTurnDone(); await sleep(300);
  assert.equal(api3.says.length, says0, 'sau khi đổi lá số: không bong bóng HUD mới');
  assert.equal(api3.toasts.length, toasts0, 'không toast');
  assert.equal(api3.panel.close(), true);
  assert.equal(TMR.intervals.size, base, 'không rò interval sau cả ba lượt');
});

test('V4 · (T26) khủng hoảng: (a) gõ câu mức A lúc thầy đang stream → huỷ cặp đang chạy trong ≤1 s, khối 115 + 2 nút còn nguyên trong [data-role=crisis], paint không cuộn / không kéo focus; (b) cờ ĐÃ bật trước khi hỏi → vòng dò không huỷ oan; (c) khối đang mở thì submit câu thường không làm khối biến mất', async () => {
  await answerText();
  LS.removeItem('hq:crisis');
  assert.equal(CR.crisisCheck(Q_CRISIS_A), 'A', 'câu mẫu là mức A');
  assert.equal(CR.crisisActive(), false, 'cờ khủng hoảng chưa active');
  try {
    // (a)
    resetNet();
    planTwoRounds(240);
    const api = mkApi({ uid: 't-v4a' });
    const root = await mountMaster(api, MU, { greet: '', masterId: 'tubinh' });
    assert.ok((await askMaster(root, Q_TOOL)).ok);
    await waitUntil(() => sentChars() >= 240, 12000, 'stream ≥ 240 ký tự');
    await sleep(100);
    SCROLLS.length = 0;
    const focus0 = DOC.activeElement;
    const t0 = performance.now();
    const r = await askMaster(root, Q_CRISIS_A); // gõ + Enter lúc thầy đang trả lời
    assert.ok(r.ok, `câu mức A phải tới được cổng khủng hoảng khi thầy đang trả lời (${r.why || 'không gửi được'})`);
    await waitUntil(() => NET.llm[NET.llm.length - 1].signal.aborted, 1000, 'lượt đang chạy bị huỷ trong ≤1 s');
    assert.ok(performance.now() - t0 <= 1000, 'huỷ trong ≤1 s');
    await settle(6); await sleep(80);
    const crisis = root.querySelector('[data-role=crisis]');
    assert.ok(crisis, 'khung thầy có container [data-role=crisis] riêng');
    const box = crisis.querySelector('.hq-crisis');
    assert.ok(box, 'khối .hq-crisis nằm trong [data-role=crisis] và KHÔNG bị paint xoá');
    const btns = box.querySelectorAll('.hq-crisis-btns button');
    assert.equal(btns.length, 2, 'đúng 2 nút trong khối hỗ trợ');
    assert.ok(box.textContent.includes('115'), 'số 115 còn trong khối');
    assert.equal(inputEl(root).disabled, true, 'ô nhập vẫn khóa');
    assert.equal(sendBtn(root).disabled, true, 'nút gửi vẫn khóa');
    assert.equal(SU.hasActiveCrisisLock(api.panel.panelEl), true, 'panel vẫn ở trạng thái khóa khủng hoảng');
    assert.equal(root.isConnected, true);
    const paints = SCROLLS.filter((s) => !s.el.closest('.hq-crisis'));
    assert.equal(paints.length, 0, `paint không cuộn khi khối đang mở (thực tế ${paints.map((s) => s.how).join(', ')})`);
    assert.ok(DOC.activeElement === focus0, 'paint không đổi focus'); // kiểm TRƯỚC khi thử đóng bảng: main.js:353-355 chủ động đưa focus vào nút của khối
    assert.equal(api.panel.close(), false, 'đóng bảng bị chặn khi còn khối khủng hoảng');
    assert.equal(visibleText(root).includes(Q_TOOL), false, 'cặp đang chạy biến mất khỏi khung');
    needCS();
    const st = CS.openFor(api);
    const key = CS.masterKey('tubinh', chartOfApi(api));
    assert.equal(st.msgs(key).length, 0, 'cặp đang chạy bị XOÁ khỏi kho (§11.6)');
    assert.equal(st.live(key), null);
    btns[0].click(); await settle(3);
    assert.equal(SU.hasActiveCrisisLock(api.panel.panelEl), false, 'bấm nút trong khối → mở khóa');
    assert.equal(inputEl(root).disabled, false);
    assert.equal(sendBtn(root).disabled, false);
    assert.equal(api.panel.close(), true);
    assert.equal(CR.crisisActive(), true, 'cờ 30 phút đã bật');
    // (b) cờ ĐÃ active trước khi hỏi → 6 nhịp dò (vòng 2 s) không huỷ oan
    resetNet();
    planSingle(240);
    const api2 = mkApi({ uid: 't-v4b' });
    const root2 = await mountMaster(api2, MU, { greet: '', masterId: 'tubinh' });
    assert.ok((await askMaster(root2, Q_TOOL)).ok);
    await waitUntil(() => sentChars() >= 240, 12000, 'stream ≥ 240 ký tự');
    await sleep(80);
    tickIntervals(6); await settle(6); await sleep(80);
    assert.equal(NET.llm[NET.llm.length - 1].signal.aborted, false, 'cờ cũ không được huỷ oan lượt đang chạy');
    NET.release(); await waitTurnDone();
    assert.equal(liveText(root2), ANSWER, 'lượt chạy trọn vẹn');
    assert.equal(api2.panel.close(), true);
    // (c) khối đang mở: submit một câu thường → khối không biến mất
    resetNet();
    planSingle();
    const api3 = mkApi({ uid: 't-v4c' });
    const root3 = await mountMaster(api3, MU, { greet: '', masterId: 'tubinh' });
    assert.ok((await askMaster(root3, Q_CRISIS_A)).ok, 'gõ câu mức A lúc thầy rảnh');
    await settle(6);
    const crisis3 = root3.querySelector('[data-role=crisis]');
    assert.ok(crisis3?.querySelector('.hq-crisis'), 'khối khủng hoảng mở');
    inputEl(root3).value = Q_TOOL;
    submitForm(root3.querySelector('form'));
    await settle(8); await sleep(100);
    assert.ok(crisis3.querySelector('.hq-crisis'), 'submit câu thường KHÔNG làm khối khủng hoảng biến mất');
    assert.equal(crisis3.querySelectorAll('.hq-crisis-btns button').length, 2, '2 nút còn nguyên');
    assert.equal(SU.hasActiveCrisisLock(api3.panel.panelEl), true, 'vẫn còn khóa');
    needCS();
    CS.openFor(api3).live(CS.masterKey('tubinh', chartOfApi(api3)))?.stop('user');
    await settle(8);
    crisis3.querySelectorAll('.hq-crisis-btns button')[0].click(); await settle(3);
    assert.equal(api3.panel.close(), true);
  } finally {
    LS.removeItem('hq:crisis');
  }
});

test('V5 · (BẮT BUỘC 6 · A4) lịch sử tách theo thầy và theo lá số: hỏi Tử Bình 2 câu → Khổng tiên sinh 0 dòng; sửa giờ sinh → Tử Bình 0 dòng; sửa lại như cũ → đủ dòng cũ', async () => {
  await answerText();
  resetNet();
  planSingle();
  const api = mkApi({ uid: 't-v5', birth: BIRTH_A });
  const q1 = 'Năm nay vận của tôi thế nào?', q2 = 'Tôi hợp làm nghề gì?';
  const open = async (id) => { FU.openFortune(api, id); const rt = await waitUntil(() => api.panel.bodyEl.querySelector('.hq-master'), 8000, `bảng ${id} dựng xong`); await settle(4); return rt; };
  let root = await open('tubinh');
  assert.ok((await askMaster(root, q1)).ok); await waitTurnDone();
  assert.ok((await askMaster(root, q2)).ok); await waitTurnDone();
  const both = (rt) => { const t = visibleText(rt); return t.includes(q1) && t.includes(q2); };
  assert.ok(both(root), 'hai câu đã hỏi có trong khung');
  assert.equal(api.panel.close(), true); await settle(3);
  root = await open('tuvi');
  assert.equal(both(root), false, 'Khổng tiên sinh không thấy lịch sử của Thầy Tử Bình');
  assert.equal(api.panel.close(), true); await settle(3);
  api.state.player.birth = { ...BIRTH_B }; // sửa giờ sinh
  root = await open('tubinh');
  assert.equal(both(root), false, 'đổi lá số → Thầy Tử Bình 0 dòng cũ');
  assert.equal(api.panel.close(), true); await settle(3);
  api.state.player.birth = { ...BIRTH_A }; // sửa lại như cũ
  root = await open('tubinh');
  await waitUntil(() => both(root), 3000, 'lá số cũ → đủ dòng cũ (trước sửa: lịch sử chỉ là mảng trong closure, đóng bảng là mất)');
  assert.equal(NET.llm.length, 2, 'chỉ mở bảng thì không sinh request mới');
  needCS();
  const st = CS.openFor(api);
  assert.equal(st.msgs(CS.masterKey('tubinh', chartOfApi(api))).length, 4);
  assert.equal(st.msgs(CS.masterKey('tuvi', chartOfApi(api))).length, 0);
  assert.equal(st.msgs(CS.masterKey('tubinh', FU.playerChart({ player: { birth: { ...BIRTH_B } } }))).length, 0);
  assert.equal(api.panel.close(), true);
});

test('V6 · (BẮT BUỘC 7 · thầy) lỗi mạng GIỮA stream: thầy chuyển sang luận cục bộ, khung ghi rõ «Mất kết nối mạng», và trạng thái lỗi ấy còn trong lịch sử khi mở lại / nạp lại từ đĩa', async () => {
  await answerText();
  resetNet();
  planSingle(0, 180); // sau ≥ 180 ký tự thì stream đứt
  const api = mkApi({ uid: 't-v6' });
  let root = await mountMaster(api, MU, { greet: '', masterId: 'tubinh' });
  assert.ok((await askMaster(root, Q_SYNTH)).ok);
  await waitTurnDone();
  const last = NET.llm[NET.llm.length - 1];
  assert.equal(NET.llm.length, 1, 'câu tổng hợp đúng 1 vòng');
  assert.ok(last.sent.length >= 180, 'đã stream ≥ 180 ký tự trước khi đứt');
  assert.ok(root.textContent.includes('Mất kết nối mạng'), 'khung ghi rõ mất kết nối mạng');
  assert.ok(root.textContent.includes(Q_SYNTH), 'câu hỏi còn trong khung');
  const fallbackText = liveText(root) ?? '';
  assert.ok(fallbackText.length > 40, 'có câu luận cục bộ thay thế');
  // mở lại trong cùng trang
  assert.equal(api.panel.close(), true); await settle(3);
  root = await mountMaster(api, MU, { greet: '', masterId: 'tubinh' });
  assert.ok(root.textContent.includes(Q_SYNTH), 'mở lại: câu hỏi còn trong lịch sử');
  assert.ok(root.textContent.includes('Mất kết nối mạng'), 'mở lại: trạng thái lỗi vẫn hiện trong lịch sử (trước sửa: lịch sử chỉ còn mảng role/content)');
  assert.ok(visibleText(root).includes(fallbackText.slice(0, 40)), 'mở lại: câu luận cục bộ còn');
  const noteNode = findTextNode(root, 'Mất kết nối mạng');
  assert.ok(noteNode && !immune(noteNode), 'chú thích nguồn không được miễn dịch tự dịch');
  // kho + đĩa
  needCS();
  const st = CS.openFor(api);
  const key = CS.masterKey('tubinh', chartOfApi(api));
  const rows = st.msgs(key);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].st, 'ok', 'askAI trả luận cục bộ ⇒ lưu như câu trọn');
  assert.equal(rows[1].src, 'local', 'ghi nguồn «local»');
  assert.equal(rows[1].why, 'offline', 'ghi lý do «offline»');
  st.persistNow();
  const reloaded = newStore(LS, { tabId: 'ZZ' }); // mô phỏng tải lại trang
  reloaded.open('u:t-v6', 0);
  const r2 = reloaded.msgs(key);
  assert.equal(r2.length, 2, 'nạp lại từ đĩa: lịch sử còn');
  assert.equal(r2[1]?.why, 'offline', 'trạng thái lỗi còn trên đĩa');
  assert.equal(r2[1]?.t, rows[1].t);
  assert.equal(api.panel.close(), true);
});

test('V8 · (T28 · thầy) node nào được miễn dịch tự dịch + trợ năng: thân lời thầy + chữ người chơi có data-hq-no-i18n; dòng trạng thái / badge Neo thì không (nguyên văn, không « …»); đồng hồ aria-hidden NGOÀI .hq-master-log; nút «Dừng» có tên + hq-btn', async () => {
  await answerText();
  resetNet();
  planTwoRounds(280);
  const api = mkApi({ uid: 't-v8' });
  const root = await mountMaster(api, MU, { greet: '', masterId: 'tubinh' });
  assert.ok((await askMaster(root, Q_TOOL)).ok);
  await waitUntil(() => sentChars() >= 280, 12000, 'stream ≥ 280 ký tự');
  await sleep(80);
  // dòng trạng thái: NGUYÊN VĂN chuỗi ai.js gửi, không thêm « …»
  const se = statusEl(root);
  assert.ok(se, 'bong bóng đáp phải có node [data-role=status] riêng (trước sửa: master-ui.js:84 vẽ «${s} …» chung với thân bài)');
  assert.equal(se.textContent, '💭 đang đọc lá số…', 'trạng thái NGUYÊN VĂN, không nối « …»');
  assert.equal(/…\s…/.test(visibleText(root)), false, 'không còn hậu tố «… …»');
  assert.equal(se.closest('[data-role=crisis]'), null, 'dòng trạng thái không lọt vào container khủng hoảng');
  assert.equal(immune(findTextNode(se, 'đang đọc lá số')), false, 'dòng trạng thái KHÔNG được miễn dịch tự dịch');
  // thân lời thầy
  const te = root.querySelector('[data-role=text]');
  assert.ok(te, 'bong bóng đáp phải có node [data-role=text]');
  assert.ok(te.textContent.length >= 280, 'thân bài chứa phần đã stream');
  assert.equal(te.hasAttribute('data-hq-no-i18n'), true, '[data-role=text] gắn data-hq-no-i18n');
  const qNode = findTextNode(root, Q_TOOL);
  assert.ok(qNode && immune(qNode), 'chữ người chơi gõ được miễn dịch tự dịch');
  assert.equal(se.hasAttribute('data-hq-no-i18n') || immune(se), false, 'node trạng thái không có data-hq-no-i18n');
  // đồng hồ: node riêng, aria-hidden, NGOÀI vùng hội thoại
  const clock = root.querySelector('[data-role=clock]');
  assert.ok(clock, 'có node đồng hồ [data-role=clock] khi có lượt chạy');
  assert.equal(clock.getAttribute('aria-hidden'), 'true', 'đồng hồ aria-hidden="true"');
  const log = root.querySelector('.hq-master-log');
  assert.ok(log && !log.contains(clock), 'đồng hồ đặt NGOÀI .hq-master-log');
  assert.ok(log && log.contains(te) && log.contains(se), 'thân bài + trạng thái nằm trong .hq-master-log');
  // nút Dừng
  const btn = sendBtn(root);
  assert.equal(btn.textContent.trim(), 'Dừng');
  assert.ok(btn.classList.contains('hq-btn'), 'nút Dừng dùng class hq-btn');
  assert.equal(inputEl(root).disabled || btn.disabled, false, 'view không đặt disabled cho ô nhập / nút gửi');
  NET.release(); await waitTurnDone();
  const neo = root.querySelector('.hq-neo');
  assert.ok(neo, 'badge Neo hiện');
  assert.equal(immune(neo), false, 'badge Neo phải được dịch (không miễn dịch)');
  assert.equal(api.panel.close(), true);
});

test('V9 · (T30) luồng án «Nghe Thầy luận án này»: tự hỏi câu đầu; mở lại lúc không còn lượt → phiên chỉ-ram được xoá rồi tự hỏi đúng 1 lần nữa; mở lại lúc đang chạy → không hỏi lần hai; trên đĩa không có khoá m:an:*', async () => {
  await answerText();
  resetNet();
  const api = mkApi({ uid: 't-v9' });
  const opts = { who: 'Chị Lan', first: 'Chị Lan hỏi: tình duyên của tôi thế nào?', greet: '' };
  planSingle();
  let root = await mountMaster(api, MU, opts);
  await waitTurnDone();
  assert.equal(NET.llm.length, 1, 'tự hỏi câu đầu đúng 1 lần');
  assert.ok(visibleText(root).includes(opts.first), 'câu của khách có trong khung');
  needCS();
  const st = CS.openFor(api);
  const kAn = `m:an:${opts.who}:${CS.chartKeyOf(chartOfApi(api))}`;
  assert.equal(st.msgs(kAn).length, 2, 'phiên án `m:an:<who>:<lá số>`');
  st.persistNow();
  assert.equal(Object.keys(diskSessions('u:t-v9', LS)).some((k) => k.startsWith('m:an:')), false, 'trên đĩa không có khoá m:an:*');
  // mở lại lúc KHÔNG còn lượt chạy → phiên chỉ-ram được xoá rồi tự hỏi lại đúng 1 lần
  assert.equal(api.panel.close(), true); await settle(3);
  root = await mountMaster(api, MU, opts);
  await waitTurnDone();
  assert.equal(NET.llm.length, 2, 'tự hỏi lại đúng 1 lần nữa');
  assert.equal(st.msgs(kAn).length, 2, 'phiên cũ được xoá trước khi hỏi lại (không dồn thành 4 dòng)');
  // mở lại lúc ĐANG chạy → không hỏi lần hai
  resetNet(); planSingle(260);
  assert.equal(api.panel.close(), true); await settle(3);
  root = await mountMaster(api, MU, opts);
  await waitUntil(() => sentChars() >= 260, 12000, 'stream ≥ 260 ký tự');
  await sleep(80);
  const n = NET.llm.length;
  assert.equal(api.panel.close(), true); await settle(3);
  root = await mountMaster(api, MU, opts);
  await settle(8); await sleep(150);
  assert.equal(NET.llm.length, n, 'mở lại lúc đang chạy: không hỏi lần hai (trước sửa: closure mới tự hỏi lại)');
  assert.ok(visibleText(root).includes(opts.first), 'mở lại vẫn thấy câu hỏi');
  st.live(kAn)?.stop('user');
  NET.release(); await settle(8);
  assert.equal(api.panel.close(), true);
});

test('V10 · (đỏ trước · B2) Neo + buildChartBrief không chặn: chữ cuối + chip gợi ý hiện TRƯỚC badge Neo, trong <60 ms kể từ lúc stream xong', async () => {
  await answerText();
  resetNet();
  planSingle();
  let chipsAt = 0, neoAt = 0, armed = false;
  INSERT_WATCHERS.push((el) => {
    if (!armed || el.nodeType !== 1) return; // chỉ tính phần tử chèn SAU khi gửi câu (chip gợi ý mở bảng không tính)
    if (!chipsAt && (el.matches('.hq-choice') || el.querySelector('.hq-choice'))) chipsAt = performance.now();
    if (!neoAt && (el.matches('.hq-neo') || el.querySelector('.hq-neo'))) neoAt = performance.now();
  });
  const api = mkApi({ uid: 't-v10' });
  const root = await mountMaster(api, MU, { greet: '', masterId: 'tubinh' });
  try {
    armed = true;
    assert.ok((await askMaster(root, Q_TOOL)).ok);
    await waitTurnDone(); await sleep(500);
    armed = false;
    assert.ok(chipsAt > 0, 'chip gợi ý phải hiện sau khi câu trả lời xong');
    assert.ok(neoAt > 0, 'badge Neo phải hiện (Neo trì hoãn chứ không biến mất)');
    assert.ok(chipsAt <= neoAt, 'chữ cuối + chip gợi ý hiện TRƯỚC badge Neo (trước sửa: checkNeo + buildChartBrief chặn luồng chính rồi mới vẽ chip)');
    const last = NET.llm[NET.llm.length - 1];
    const ai = await engine(); const R = chartOfApi(api);
    ai.buildChartBrief(R);
    const tb = performance.now(); ai.buildChartBrief(R); const briefMs = performance.now() - tb;
    const limit = Math.max(60, briefMs * 0.5);
    const wait = chipsAt - last.ended;
    assert.ok(wait <= limit, `từ lúc stream xong tới lúc chip hiện: ${Math.round(wait)} ms (tối đa ${Math.round(limit)} ms; buildChartBrief trên máy này ${Math.round(briefMs)} ms)`);
    assert.equal(api.panel.close(), true);
    return `đo trên máy này: buildChartBrief ${Math.round(briefMs)} ms · stream xong → chip ${Math.round(wait)} ms · → Neo ${Math.round(neoAt - last.ended)} ms.`;
  } finally {
    const i = INSERT_WATCHERS.length - 1;
    if (i >= 0) INSERT_WATCHERS.splice(i, 1);
  }
});

// ---------------------------------------------------------------------------
// D. KHUNG NPC — view THẬT (src/game/npc-chat-ui.js) + handleNpcChat THẬT qua cầu fetch
// ---------------------------------------------------------------------------
const waitNpcIdle = async (n, ms = 12000) => { await waitUntil(() => NET.npc.length >= n && NET.inflight === 0 && NET.busy === 0, ms, `${n} request NPC về hết`); await settle(10); await sleep(60); };

test('N1 · (T21 · đỏ trước) hàng đợi FIFO toàn trang: gửi 2 câu nhanh → chỉ 1 request đang bay, câu hai gửi SAU khi câu một về; câu ba bị nhắc; câu về đúng cặp; hạn mức đếm đủ 2; 2 câu chào → mô hình gọi 1 lần; câu về sau khi đổi chủ bị bỏ', async () => {
  needCS();
  const { kv } = useRealNpcServer({ uid: 'uid-n1' });
  NET.model.delay = 5;
  holdModel();
  const api = mkApi({ uid: 't-n1' });
  const root = mountNpc(api);
  const calls0 = NET.model.calls; // mô hình giả đánh số câu trả lời theo lượt gọi: 'lượt thứ N'
  const q1 = Q_PLAIN, q2 = 'Chủ tiệm ở đây lâu chưa?', q3 = 'Trời hôm nay đẹp quá.';
  assert.ok((await sayNpc(root, q1)).ok, 'gửi câu 1');
  await waitUntil(() => NET.npc.length === 1, 3000, 'request câu 1 đi');
  const r2 = await sayNpc(root, q2);
  assert.ok(r2.ok, `gửi câu 2 ngay khi câu 1 còn chờ (${r2.why || 'bị từ chối'} — trước sửa: nút «Nói» bị khóa, npc-chat-ui.js:47)`);
  await settle(4);
  assert.equal(NET.npc.length, 1, 'câu 2 được xếp hàng — chưa có request thứ hai');
  assert.equal(inputEl(root).disabled, false, 'ô nhập không khóa lúc chờ');
  assert.equal(root.querySelector('form button').disabled, false, 'nút «Nói» không khóa lúc chờ');
  const r3 = await sayNpc(root, q3);
  assert.ok(api.toasts.some((t) => t.includes('Đang có hai câu chờ trả lời')) || root.textContent.includes('Đang có hai câu chờ trả lời'), 'câu thứ ba bị nhắc «Đang có hai câu chờ trả lời — hỏi tiếp khi có câu đã về.»');
  assert.equal(npcQuestions(root).some((x) => x.textContent.includes(q3)), false, 'câu thứ ba không được gửi');
  assert.equal(NET.npc.length, 1);
  NET.model.release();
  await waitNpcIdle(2);
  assert.equal(NET.npc.length, 2, 'đúng 2 request cho 2 câu');
  assert.equal(NET.maxInflight, 1, 'tại mọi thời điểm chỉ 1 request NPC đang bay');
  assert.ok(NET.npc[1].at >= NET.npc[0].ended - 2, 'request thứ hai bắt đầu SAU khi request thứ nhất trả');
  const rows = npcRows(root).map((x) => x.textContent);
  const iQ1 = rows.findIndex((t) => t.includes(q1)), iQ2 = rows.findIndex((t) => t.includes(q2));
  const iR1 = rows.findIndex((t, i) => i > iQ1 && t.includes(`lượt thứ ${calls0 + 1}`)), iR2 = rows.findIndex((t, i) => i > iQ2 && t.includes(`lượt thứ ${calls0 + 2}`));
  assert.ok(iQ1 >= 0 && iQ2 > iQ1, `thứ tự hai câu hỏi (vị trí ${iQ1}, ${iQ2})`);
  assert.ok(iR1 > iQ1 && iR2 > iQ2 && iR1 < iR2, `câu về đi đúng cặp, đúng thứ tự (câu ${iQ1}/${iQ2}, đáp ${iR1}/${iR2})`);
  assert.equal(JSON.parse(kv._m.get(`npcq:uid-n1:${vnDay()}`)).chat, 2, 'bản ghi hạn mức đếm đủ 2 lượt');
  const dayagg = `dayagg:${new Date().toISOString().slice(0, 10)}`;
  assert.equal(JSON.parse(kv._m.get(dayagg)).llm_npc_calls, 2, 'mô hình gọi đúng 2 lần');
  // 2 câu chào liên tiếp → mô hình chỉ gọi thêm 1 lần (lần hai trúng cache)
  assert.ok((await sayNpc(root, 'xin chào')).ok);
  await waitNpcIdle(3);
  assert.ok((await sayNpc(root, 'xin chào')).ok);
  await waitNpcIdle(4);
  assert.equal(NET.model.calls, calls0 + 3, '2 câu chào liên tiếp → mô hình chỉ gọi 1 lần (lần hai trúng cache)');
  assert.equal(NET.maxInflight, 1);
  assert.equal(api.panel.close(), true);
  // câu về sau khi đổi chủ → bỏ
  useRealNpcServer({ uid: 'uid-n1' });
  holdModel();
  const nA = NET.npc.length;
  const apiA = mkApi({ uid: 't-n1b' });
  const ra = mountNpc(apiA);
  assert.ok((await sayNpc(ra, 'Câu đang chờ của chủ cũ')).ok);
  await waitUntil(() => NET.npc.length === nA + 1 && NET.busy === 1, 3000, 'request của chủ cũ đang chạy phía máy chủ');
  const apiG = mkApi({ guest: true });
  const rg = mountNpc(apiG); // đăng xuất → khách mở lại cùng NPC
  await settle(4);
  assert.equal(npcQuestions(rg).length, 0, 'khách không thấy câu hỏi của chủ cũ');
  NET.model.release();
  await waitNpcIdle(nA + 1);
  assert.equal(npcText(rg).includes('lượt thứ'), false, 'câu trả lời về sau khi đổi chủ bị bỏ (không lưu, không hiện cho chủ mới)');
  assert.equal(apiG.toasts.some((t) => t.includes('vừa trả lời xong')), false, 'không toast cho chủ mới');
  assert.equal(JSON.stringify(readDisk('u:t-n1b', LS) ?? '').includes('lượt thứ'), false, 'đĩa của chủ cũ không nhận câu về sau đăng xuất');
  assert.equal(apiG.panel.close(), true);
  assert.equal(apiA.panel.close(), true);
});

test('N2 · (T22 · đỏ trước) thoát khỏi chờ NPC (đồng hồ giả): «Không chờ nữa» → huỷ, cặp thành «stopped» kèm ghi chú, câu kế chỉ gửi sau 65 s; «Bỏ câu này» với câu đang xếp hàng → gỡ, không chờ 65 s; ô nhập và nút «Nói» không bao giờ disabled', async () => {
  needCS();
  useRealNpcServer({ uid: 'uid-n2' });
  NET.model.delay = 5;
  const api = mkApi({ uid: 't-n2' });
  const root = mountNpc(api);
  const key = CS.npcKey(NPC.id);
  const st = CS.openFor(api);
  const q1 = Q_PLAIN, q2 = 'Chủ tiệm ở đây lâu chưa?', q3 = 'Trời hôm nay đẹp quá.';
  const neverLocked = () => assert.equal(inputEl(root).disabled || root.querySelector('form button').disabled, false, 'ô nhập và nút «Nói» không bao giờ disabled do lượt chờ');
  const longWaits = () => TMR.log.filter((l) => l.kind === 'timeout' && l.ms >= 60000);
  // (1) Không chờ nữa — câu đang gửi
  holdModel();
  assert.ok((await sayNpc(root, q1)).ok);
  await waitUntil(() => NET.npc.length === 1, 3000, 'request câu 1 đi');
  assert.ok((await sayNpc(root, q2)).ok);
  await settle(6);
  const stopBtn = btnByText(root, 'Không chờ nữa');
  assert.ok(stopBtn, 'câu đang gửi có nút «Không chờ nữa»');
  assert.ok(stopBtn.classList.contains('hq-btn'), 'nút dùng class hq-btn');
  const dropBtn = btnByText(root, 'Bỏ câu này');
  assert.ok(dropBtn, 'câu đang xếp hàng có nút «Bỏ câu này»');
  assert.ok(npcText(root).includes('đang trả lời…'), 'dòng chờ ghi «<tên> đang trả lời…»');
  assert.ok(npcText(root).includes('Đang chờ máy chủ rảnh'), 'dòng xếp hàng ghi «Đang chờ máy chủ rảnh — vài chục giây nữa hỏi tiếp.»');
  neverLocked();
  TMR.log.length = 0; TMR.parked.clear();
  stopBtn.click();
  await settle(6); await sleep(80);
  assert.equal(NET.npc[0].signal.aborted, true, 'fetch của câu 1 bị huỷ');
  assert.equal(NET.inflight, 0, 'không còn request đang bay phía client');
  assert.ok(npcText(root).includes('Đã bỏ chờ — chưa nhận được câu trả lời của câu này.'), 'ghi chú «Đã bỏ chờ…» hiện');
  const r1 = st.msgs(key);
  assert.ok(r1.length >= 2 && r1.some((r) => r.t === q1), 'cặp của câu 1 có trong kho');
  assert.equal(r1[r1.length - 1].st, 'stopped', 'cặp của câu 1 thành «stopped»');
  NET.model.release(); // máy chủ vẫn chạy nốt câu 1 (có thể vẫn tính lượt)
  await waitUntil(() => NET.busy === 0, 6000, 'máy chủ xong câu 1');
  await settle(10); await sleep(300);
  assert.equal(NET.npc.length, 1, 'câu kế trong hàng đợi CHƯA được gửi ngay');
  assert.ok(longWaits().length >= 1, 'hàng đợi hẹn một giờ chờ dài (thiết kế 65 s = 3 khoá × 20 s + 5 s) rồi mới gửi câu kế');
  assert.ok(longWaits().every((l) => l.ms >= 60000), `giờ chờ phải dài hơn trần máy chủ 3 × 20 s (thực tế ${JSON.stringify(longWaits().map((l) => l.ms))})`);
  assert.ok(TMR.parked.size >= 1, 'hẹn giờ dài vẫn còn chưa chạy');
  fireLongTimers();
  await waitNpcIdle(2);
  assert.ok(npcText(root).includes('lượt thứ'), 'sau giờ chờ dài, câu 2 mới được gửi và có trả lời');
  const rAll = st.msgs(key);
  const i2 = rAll.findIndex((r) => r.t === q2);
  assert.ok(i2 >= 0 && rAll[i2 + 1]?.st === 'ok', 'câu 2 nhận được câu trả lời');
  assert.equal(rAll.filter((r) => r.st === 'stopped').length, 1, 'câu 1 vẫn ghi là đã bỏ chờ');
  neverLocked();
  // (2) Bỏ câu này — câu đang xếp hàng
  holdModel();
  const n0 = NET.npc.length;
  assert.ok((await sayNpc(root, `${q1} Lần nữa nhé`)).ok);
  await waitUntil(() => NET.npc.length === n0 + 1, 3000, 'câu đang gửi đi');
  assert.ok((await sayNpc(root, q3)).ok);
  await settle(6);
  assert.equal(NET.npc.length, n0 + 1);
  const drop2 = btnByText(root, 'Bỏ câu này');
  assert.ok(drop2, 'có nút «Bỏ câu này» cho câu đang xếp hàng');
  TMR.log.length = 0; TMR.parked.clear();
  drop2.click();
  await settle(6);
  assert.equal(npcQuestions(root).some((x) => x.textContent.includes(q3)), false, 'câu đang xếp hàng được gỡ khỏi khung');
  assert.equal(texts(st.msgs(key)).includes(q3), false, 'câu bị bỏ không nằm trong lịch sử');
  NET.model.release();
  await waitNpcIdle(n0 + 1);
  assert.equal(longWaits().length, 0, 'bỏ câu đang xếp hàng KHÔNG làm hàng đợi chờ 65 s');
  assert.equal(TMR.parked.size, 0);
  assert.ok((await sayNpc(root, 'Cảm ơn chủ tiệm')).ok, 'hỏi tiếp được ngay');
  await waitNpcIdle(n0 + 2, 5000);
  assert.equal(NET.maxInflight, 1, 'vẫn không có request nào chạy chồng');
  neverLocked();
  assert.equal(api.panel.close(), true);
});

test('N3 · (T29 · đỏ trước) thẻ hành động NPC chỉ mua được MỘT lần: mua → nút khóa; đóng rồi mở lại trong cùng phiên trang → thẻ vẽ lại, không mua được lần hai; đĩa không chứa acts; nạp lại không còn thẻ', async () => {
  needCS();
  const item = NPC.shop.items.find((i) => i.id === 'thucan_ca') || NPC.shop.items[0];
  useRealNpcServer({ uid: 'uid-n3' });
  NET.model.delay = 5;
  NET.model.content = (n, { biz }) => (biz ? JSON.stringify({ say: `Bán cho khách món ${item.name} đây.`, actions: [{ tool: 'quote_price', item: item.id, price: item.price }] }) : 'Câu thường của chủ tiệm.');
  const api = mkApi({ uid: 't-n3' });
  let root = mountNpc(api);
  const xu0 = LIFE.walletXu(api.state);
  const buyBtn = (rt) => btnByText(rt, 'Mua giá này');
  assert.ok((await sayNpc(root, `Cho tôi mua ${item.name}`)).ok);
  await waitNpcIdle(1);
  assert.ok(buyBtn(root), 'câu nghiệp vụ về kèm thẻ «Mua giá này»');
  assert.ok(root.textContent.includes(`${item.price} đồng`), 'thẻ ghi giá đã kẹp');
  buyBtn(root).click(); await settle(6);
  assert.ok(api.toasts.some((t) => t.includes(`Mua ${item.name} giá ${item.price} đồng`)), 'mua lần 1 thành công');
  assert.equal(LIFE.walletXu(api.state), xu0 - item.price * 100, 'trừ tiền đúng một lần');
  assert.ok(buyBtn(root) && buyBtn(root).disabled, 'nút khóa sau khi mua');
  // đóng rồi mở lại trong cùng phiên trang
  assert.equal(api.panel.close(), true); await settle(3);
  root = mountNpc(api); await settle(6);
  await waitUntil(() => npcText(root).includes(item.name), 3000, 'thẻ hành động được vẽ lại khi mở lại bảng (trước sửa: vẽ lại lịch sử không có thẻ)');
  const b2 = buyBtn(root);
  assert.ok(!b2 || b2.disabled, 'thẻ vẽ lại với nút KHÔNG mua được lần hai');
  if (b2) { b2.click(); await settle(6); }
  assert.equal(LIFE.walletXu(api.state), xu0 - item.price * 100, 'không trừ tiền lần hai');
  assert.equal(IT.homeState(api.state).inv[item.id], 1, 'chỉ nhận một món');
  // đĩa không chứa acts; nạp lại từ đĩa không còn thẻ
  const st = CS.openFor(api);
  st.persistNow();
  assert.equal((LS.getItem(OWNER_KEY('u:t-n3')) ?? '').includes('"acts"'), false, 'bản ghi trên đĩa không chứa acts');
  const re = newStore(LS, { tabId: 'ZZ' });
  re.open('u:t-n3', 0);
  const rowsN = re.msgs(CS.npcKey(NPC.id));
  assert.ok(rowsN.length >= 2 && rowsN.some((r) => r.t.includes(`món ${item.name}`)), 'lịch sử NPC còn trên đĩa');
  assert.equal(rowsN.some((r) => r.acts), false, 'nạp lại từ đĩa: không còn thẻ hành động (giá trong thẻ chỉ sống trong phiên trang)');
  assert.equal(api.panel.close(), true);
});

test('N4 · (BẮT BUỘC 7 · NPC) mất mạng khi đang chờ: khung ghi rõ lỗi, và trạng thái lỗi hiện trong lịch sử khi mở lại / nạp lại từ đĩa', async () => {
  resetNet();
  NET.handler = null; // không nối được máy chủ
  const api = mkApi({ uid: 't-n4' });
  let root = mountNpc(api);
  assert.ok((await sayNpc(root, Q_PLAIN)).ok);
  await waitUntil(() => NET.npc.length === 1 && NET.inflight === 0, 3000, 'request hỏng ngay');
  await settle(8);
  assert.ok(npcText(root).includes(Q_PLAIN), 'câu hỏi còn trong khung');
  assert.ok(npcText(root).includes('Mất kết nối'), 'khung ghi rõ mất kết nối');
  assert.equal(api.panel.close(), true); await settle(3);
  root = mountNpc(api); await settle(6);
  await waitUntil(() => npcText(root).includes(Q_PLAIN), 3000, 'mở lại: câu hỏi còn trong lịch sử');
  assert.ok(npcText(root).includes('Mất kết nối'), 'mở lại: trạng thái lỗi vẫn hiện trong lịch sử (trước sửa: lịch sử chỉ là mảng who/text trong phiên trang, npc-chat-ui.js:15)');
  needCS();
  const st = CS.openFor(api);
  const key = CS.npcKey(NPC.id);
  const rows = st.msgs(key);
  assert.ok(rows.length >= 2 && rows.some((r) => r.t === Q_PLAIN), 'cặp hỏi–đáp có trong kho');
  assert.equal(rows[rows.length - 1].st, 'err', 'dòng NPC mang trạng thái lỗi');
  st.persistNow();
  const re = newStore(LS, { tabId: 'ZZ' });
  re.open('u:t-n4', 0);
  assert.equal(re.msgs(key).at(-1)?.st, 'err', 'nạp lại từ đĩa: trạng thái lỗi còn');
  assert.equal(api.panel.close(), true);
});

test('N5 · (T28 · NPC) miễn dịch tự dịch + trợ năng: chữ NPC có data-hq-no-i18n, nhãn «Bạn» / tên thì không; dòng chờ được dịch; đồng hồ aria-hidden NGOÀI .hq-chat-log; nút «Không chờ nữa» / «Bỏ câu này» có tên + hq-btn', async () => {
  useRealNpcServer({ uid: 'uid-n5' });
  NET.model.delay = 5;
  holdModel();
  const api = mkApi({ uid: 't-n5' });
  const root = mountNpc(api);
  try {
    assert.ok((await sayNpc(root, Q_PLAIN)).ok);
    await waitUntil(() => NET.npc.length === 1, 3000, 'request câu 1 đi');
    const r2 = await sayNpc(root, 'Chủ tiệm ở đây lâu chưa?');
    assert.ok(r2.ok, `gửi được câu 2 khi câu 1 còn chờ (${r2.why || 'bị từ chối'})`);
    await settle(6);
    const waitNode = findTextNode(root, 'đang trả lời…');
    assert.ok(waitNode, 'có dòng chờ «<tên> đang trả lời…»');
    assert.equal(immune(waitNode), false, 'dòng chờ phải được dịch (không miễn dịch)');
    const clock = root.querySelector('[data-role=clock]');
    assert.ok(clock, 'có node đồng hồ [data-role=clock] khi đang chờ');
    assert.equal(clock.getAttribute('aria-hidden'), 'true', 'đồng hồ aria-hidden="true"');
    const logN = root.querySelector('.hq-chat-log');
    assert.ok(logN && !logN.contains(clock), 'đồng hồ đặt NGOÀI .hq-chat-log (vùng aria-live)');
    assert.equal(logN?.getAttribute('aria-live'), 'polite');
    for (const label of ['Không chờ nữa', 'Bỏ câu này']) {
      const b = btnByText(root, label);
      assert.ok(b, `có nút «${label}»`);
      assert.ok(b.classList.contains('hq-btn'), `nút «${label}» dùng class hq-btn`);
    }
    NET.model.release();
    await waitNpcIdle(2);
    const replyRow = npcReplies(root)[npcReplies(root).length - 1];
    const span = replyRow?.querySelector('span');
    assert.ok(span && span.textContent.includes('lượt thứ'), 'có dòng trả lời của NPC');
    assert.equal(immune(span), true, 'chữ NPC được miễn dịch tự dịch');
    assert.equal(replyRow?.hasAttribute('data-hq-no-i18n') ?? false, false, 'cả dòng không được miễn dịch (nhãn tên vẫn phải dịch)');
    const meB = npcQuestions(root)[0]?.querySelector('b');
    assert.ok(meB && meB.textContent === 'Bạn', 'nhãn «Bạn»');
    assert.equal(immune(meB), false, 'nhãn «Bạn» KHÔNG được miễn dịch tự dịch');
    assert.equal(immune(replyRow?.querySelector('b')), false, 'nhãn tên NPC không được miễn dịch');
  } finally {
    NET.model.release();
  }
  assert.equal(api.panel.close(), true);
});

// ---------------------------------------------------------------------------
// E. 3 NGÔN NGỮ (T23)
// ---------------------------------------------------------------------------
const VN_DIACRITIC_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;
const CJK_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
const STRAY_EN_IN_ZH_RE = /(?<!\p{L})(Online|Offline|Email|WASD|Esc|Click|Panel|Engine|Settings|Language|Account|Inventory|Wardrobe|Compass|Almanac|Fortune|Master|Street|Market|Garden|Floor|Stage|Shift|Copper|Silver|Gold)(?!\p{L})/iu;
const I18N_KEYS = {
  'Dừng': { en: 'Stop', zh: '停' },
  'Thầy vẫn đang trả lời câu trước — bấm Dừng để hỏi câu khác.': { en: 'The Master is still answering your previous question — press Stop to ask another.', zh: '先生仍在回答上一个问题 — 按「停」即可另问。' },
  'Đang có ba lượt luận dở — bấm Dừng ở một bảng thầy rồi hỏi tiếp.': { en: 'Three readings are still running — press Stop in one of them, then ask again.', zh: '尚有三局论断未完 — 请先在其中一局按「停」再问。' },
  'Đã dừng — phần thầy đã nói được giữ lại.': { en: 'Stopped — what the Master had said is kept.', zh: '已停止 — 先生已说的部分保留。' },
  'Câu trước bị đứt khi tải lại trang — hỏi lại nếu muốn.': { en: 'The previous answer was cut off when the page reloaded — ask again if you want it.', zh: '上一句答复在页面重载时中断 — 如需要可再问一次。' },
  'Thầy đang trả lời ở thẻ khác — mở thẻ đó để xem tiếp.': { en: 'The Master is answering in another tab — open that tab to follow.', zh: '先生正在另一标签页作答 — 请切到该页查看。' },
  'Hỏi lại câu này': { en: 'Ask this again', zh: '再问此句' },
  'Lịch sử trò chuyện tạm không lưu được trên máy này.': { en: 'Chat history cannot be saved on this device right now.', zh: '此设备暂无法保存对话记录。' },
  'Đang có hai câu chờ trả lời — hỏi tiếp khi có câu đã về.': { en: 'Two replies are still pending — ask again once one arrives.', zh: '已有两句待答 — 待一句回来后再问。' },
  'Chưa nhận được câu trả lời — đã đứt khi tải lại trang.': { en: 'No reply arrived — it was interrupted by a page reload.', zh: '未收到答复 — 因页面重载而中断。' },
  'Không chờ nữa': { en: 'Stop waiting', zh: '不再等待' },
  'Đã bỏ chờ — chưa nhận được câu trả lời của câu này.': { en: 'Stopped waiting — no reply was received for this question.', zh: '已停止等待 — 此句未收到答复。' },
  'Bỏ câu này': { en: 'Drop this question', zh: '撤回此句' },
  'Đang chờ máy chủ rảnh — vài chục giây nữa hỏi tiếp.': { en: 'Waiting for the chat server to free up — ask again in a moment.', zh: '正在等待谈话服务器空闲 — 请稍候再问。' },
  'Đã xoá lịch sử trò chuyện cũ vì bản lưu game được tạo lại.': { en: 'Old chat history was cleared because the game save was created again.', zh: '旧对话记录已清除，因为游戏存档已重新建立。' },
  '💭 đang đọc lá số…': { en: '💭 Reading the natal chart…', zh: '💭 正在看命盘…' },
  '💭 đang phân tích tứ trụ & vượng suy…': { en: '💭 Analyzing the Four Pillars & strength…', zh: '💭 正在分析四柱与旺衰…' },
  '💭 đang luận Dụng Thần & Cách cục…': { en: '💭 Reasoning about the Useful God & chart pattern…', zh: '💭 正在论用神与格局…' },
  '💭 đang xét Đại Vận & Lưu Niên…': { en: '💭 Examining the luck cycles & annual years…', zh: '💭 正在察看大运与流年…' },
  '💭 đang tổng hợp câu trả lời…': { en: '💭 Composing the answer…', zh: '💭 正在整理回答…' },
  'Mạng giật — đang thử lại…': { en: 'Network hiccup — retrying…', zh: '网络抖动 — 正在重试…' },
};
test('T23 · (đỏ trước) 3 ngôn ngữ: 21 mục exact + 4 mẫu dịch sạch (en / zh); view vẽ NGUYÊN VĂN nhãn trạng thái và bộ tự dịch DOM thật dịch đúng trên node; không còn « …»', async () => {
  await answerText();
  const EN = PACK_EN.default, ZH = PACK_ZH.default;
  const fail = [];
  for (const [k, v] of Object.entries(I18N_KEYS)) {
    if (EN.exact?.[k] !== v.en) fail.push(`pack-en EXTRA_EXACT thiếu/sai «${k}» → ${JSON.stringify(EN.exact?.[k])}`);
    if (ZH.exact?.[k] !== v.zh) fail.push(`pack-zh EXTRA_EXACT thiếu/sai «${k}» → ${JSON.stringify(ZH.exact?.[k])}`);
    const en = I18N.tx(k, 'en'), zh = I18N.tx(k, 'zh');
    if (en !== v.en) fail.push(`tx(en) «${k}» → ${JSON.stringify(en)}`);
    if (zh !== v.zh) fail.push(`tx(zh) «${k}» → ${JSON.stringify(zh)}`);
    if (VN_DIACRITIC_RE.test(en) || CJK_RE.test(en) || /\$\d/.test(en)) fail.push(`en chưa sạch «${k}» → ${en}`);
    if (VN_DIACRITIC_RE.test(zh) || !CJK_RE.test(zh) || STRAY_EN_IN_ZH_RE.test(zh) || /\$\d/.test(zh)) fail.push(`zh chưa sạch «${k}» → ${zh}`);
  }
  const PATTERNS = [
    ['Thầy Tử Bình đang trả lời…', /is replying…$/, /正在作答…$/],
    ['Thầy Tử Bình vừa luận xong câu hỏi của bạn.', /has finished answering your question\.$/, /已论完您的提问。$/],
    ['Chưởng Quầy vừa trả lời xong câu hỏi của bạn.', /has replied to your question\.$/, /已答复您的提问。$/],
    ['⏱ 12 s', /^⏱ 12 s$/, /^⏱ 12 秒$/],
  ];
  try {
    for (const lang of ['en', 'zh']) {
      await I18N.setLang(lang, { persist: false });
      I18N.clearTxCache?.();
      for (const [s, reEn, reZh] of PATTERNS) {
        const en = I18N.tx(s, 'en'), zh = I18N.tx(s, 'zh');
        const mine = lang === 'en' ? en : zh;
        const ok = lang === 'en' ? reEn.test(mine) && !VN_DIACRITIC_RE.test(mine) && !CJK_RE.test(mine) && !/\$\d/.test(mine) : reZh.test(mine) && !VN_DIACRITIC_RE.test(mine) && !STRAY_EN_IN_ZH_RE.test(mine) && !/\$\d/.test(mine);
        if (!ok) fail.push(`mẫu (${lang}) «${s}» → ${JSON.stringify(mine)}`);
      }
      // thầy: textContent của [data-role=status] sau khi onStatus('💭 đang đọc lá số…'), qua bộ tự dịch DOM THẬT
      resetNet();
      planSingle(200);
      const api = mkApi({ uid: `t23-${lang}` });
      const root = await mountMaster(api, MU, { greet: '', masterId: 'tubinh' });
      assert.ok((await askMaster(root, Q_TOOL)).ok);
      // chờ node [data-role=status] CÓ nhãn (node có từ lần vẽ đầu, nhãn tới khi ai.js gọi onStatus)
      const se = await waitUntil(() => { const s = statusEl(root); return s && s.textContent ? s : false; }, 8000, `[data-role=status] hiện nhãn (lang=${lang})`);
      I18N.localizeSubtree(root); // i18n.js › localizeTextNode — cùng hàm mount.js:92 cài lên document.body
      const got = se.textContent;
      const want = lang === 'en' ? I18N_KEYS['💭 đang đọc lá số…'].en : I18N_KEYS['💭 đang đọc lá số…'].zh;
      if (got !== want) fail.push(`lang=${lang}: [data-role=status] = ${JSON.stringify(got)}, cần ${JSON.stringify(want)} (trước sửa: vẽ «… …» rồi dịch sai thành «Currently Read…»)`);
      const vt = visibleText(root);
      if (/…\s…/.test(vt) || vt.includes('đang đọc lá số')) fail.push(`lang=${lang}: còn nguyên văn tiếng Việt hoặc hậu tố « …» trong khung thầy`);
      NET.release(); await waitTurnDone();
      assert.equal(api.panel.close(), true);
      // NPC: dòng chờ «<tên> đang trả lời…»
      useRealNpcServer({ uid: `uid-23-${lang}` });
      NET.model.delay = 5;
      holdModel();
      const apiN = mkApi({ uid: `t23n-${lang}` });
      const nroot = mountNpc(apiN);
      assert.ok((await sayNpc(nroot, Q_PLAIN)).ok);
      await settle(8);
      I18N.localizeSubtree(nroot);
      const waitNodes = [...descendants(nroot)].filter((n) => n.nodeType === 3 && /trả lời|replying|作答/.test(n._data));
      const okRow = lang === 'en' ? waitNodes.some((n) => /is replying…$/.test(n._data)) : waitNodes.some((n) => /正在作答…$/.test(n._data));
      if (!okRow) fail.push(`lang=${lang}: dòng chờ NPC chưa dịch đúng: ${JSON.stringify(waitNodes.map((n) => n._data))}`);
      if (lang === 'en' && waitNodes.some((n) => VN_DIACRITIC_RE.test(n._data))) fail.push('lang=en: dòng chờ NPC còn dấu tiếng Việt');
      NET.model.release();
      await waitNpcIdle(1);
      assert.equal(apiN.panel.close(), true);
    }
  } finally {
    await I18N.setLang('vi', { persist: false });
    I18N.clearTxCache?.();
  }
  if (fail.length) throw new Error(fail.join('\n  '));
});

// ---------------------------------------------------------------------------
// F. TIẾN TRÌNH CON — module game nạp TƯƠI trong một process Node mới:
//    · «reload1»  trang 1: thầy đang trả lời dở thì «tải lại trang» (pagehide) → đổ kho ra JSON cho test nạp lại;
//    · «engine»   đếm / làm hỏng lần nạp src/engine/ai.js bằng loader hook của Node (T24, B1).
//    Quy ước: con in đúng một dòng «##HQ-CHAT-RESULT## {json}»; lỗi thì «##HQ-CHAT-ERROR## …» + exit 1.
// ---------------------------------------------------------------------------
const CHILDREN = {
  async reload1() {
    await answerText();
    resetNet();
    const api = mkApi({ uid: 'reload1' });
    planTwoRounds(320);
    FU.openFortune(api, 'tubinh');
    const root = await waitUntil(() => api.panel.bodyEl.querySelector('.hq-master'), 8000, 'bảng thầy dựng xong');
    const sent = await askMaster(root, Q_TOOL);
    if (!sent.ok) throw new Error(`thầy: không gửi được câu: ${sent.why || ''}`);
    await waitUntil(() => sentChars() >= 320, 12000, 'stream ≥ 320 ký tự');
    await sleep(150);
    const partial = NET.llm[NET.llm.length - 1].sent;
    firePage('pagehide'); // trình duyệt bắn pagehide ngay trước khi tải lại trang
    await sleep(Math.max(1900, (CS.LIMITS?.writeGapMs ?? 1500) + 400)); // kịp lần ghi throttled 1,5 s (không cần pagehide)
    let rows = 2;
    if (!CS.__err) rows = CS.openFor(api).msgs(CS.masterKey('tubinh', chartOfApi(api))).length;
    // NPC: một cặp trọn (mở bảng khác = đóng bảng thầy — lượt thầy vẫn chạy nền)
    useRealNpcServer({ uid: 'uid-reload1' });
    NET.model.delay = 5;
    const nroot = NU.chatBody(api, NPC, { place: 'Dược Phòng' });
    api.panel.open({ title: NPC.name, body: nroot });
    await settle(4);
    const said = await sayNpc(nroot, 'xin chào');
    if (!said.ok) throw new Error(`NPC: không gửi được: ${said.why || ''}`);
    await waitNpcIdle(1, 8000);
    const replies = npcReplies(nroot);
    const reply = replies[replies.length - 1]?.querySelector('span')?.textContent || '';
    if (!reply) throw new Error('NPC: chưa có dòng trả lời');
    firePage('pagehide');
    await sleep(300);
    return { storage: Object.fromEntries(LS._m), session: Object.fromEntries(globalThis.sessionStorage._m), question: Q_TOOL, partial, rows, npcQ: 'xin chào', npcA: reply };
  },
  async engine() {
    let resolves = 0, failNext = 0;
    registerHooks({
      resolve(spec, ctx, next) { if (/\/engine\/ai\.js$/.test(spec)) resolves++; return next(spec, ctx); },
      load(url, ctx, next) { if (/\/engine\/ai\.js$/.test(url) && failNext > 0) { failNext--; throw new Error('mock: nạp engine lỗi (test T24)'); } return next(url, ctx); },
    });
    const un0 = UNHANDLED.length;
    const iso = (n) => import(`../src/game/master-ui.js?iso=${n}`); // thể hiện module riêng → memo engine riêng
    const A = MU;
    const o = { exports: ['preloadEngine', 'loadEngine', 'optionalImport'].map((k) => typeof A[k] === 'function') };
    if (!o.exports.every(Boolean)) { o.unhandled = UNHANDLED.length - un0; return o; }
    // (1) promise LỖI → lần sau tạo promise mới. Phải thử ở lượt nạp engine ĐẦU TIÊN của tiến trình này:
    //     module đã nạp rồi thì nằm trong cache, không có «lần nạp» nào để làm hỏng nữa.
    failNext = 1;
    const r1 = resolves;
    const un2 = UNHANDLED.length;
    A.preloadEngine(); // KHÔNG await — như một lần nạp trước chạy nền
    await sleep(300);
    o.unhandledAfterFailedPreload = UNHANDLED.length - un2;
    o.requestsAfterFailedPreload = resolves - r1;
    const L2 = await A.loadEngine().catch((e) => e);
    o.retryOk = typeof L2?.askAI === 'function';
    o.requestsAfterRetry = resolves - r1;
    // (2) preloadEngine() và loadEngine() trả CÙNG một promise (thể hiện chưa nạp: đúng 1 lần gọi import)
    const B = await iso(2);
    const r0 = resolves;
    const p1 = B.preloadEngine(), p2 = B.loadEngine();
    o.samePromise = p1 === p2;
    o.requestsMemo = resolves - r0;
    const L = await p1;
    o.engineOk = typeof L?.askAI === 'function' && typeof L?.checkNeo === 'function';
    // (3) optionalImport: lời hứa ném lỗi → null
    const un1 = UNHANDLED.length;
    o.optNull = (await A.optionalImport(Promise.reject(new Error('mock: module tuỳ chọn nạp lỗi')))) === null;
    o.optPass = await A.optionalImport(Promise.resolve(42));
    o.unhandledOptional = UNHANDLED.length - un1;
    // (4) B1: chạm ô nhập → nạp engine trước
    const C = await iso(3);
    const r2 = resolves;
    const apiC = mkApi({ uid: 't24-touch' });
    const rootC = await mountMaster(apiC, C, { greet: '', masterId: 'tubinh' });
    await sleep(60);
    o.requestsOnMount = resolves - r2;
    const inpC = inputEl(rootC);
    for (const type of ['focus', 'keydown', 'pointerdown']) {
      inpC.dispatchEvent({ type });
      o.touchLoaded = await waitUntil(() => resolves > r2, 400, 'nạp engine khi chạm ô nhập').then(() => true, () => false);
      if (o.touchLoaded) break;
    }
    await sleep(250);
    o.touchRequests = resolves - r2;
    inpC.dispatchEvent({ type: 'focus' }); inpC.dispatchEvent({ type: 'pointerdown' });
    await sleep(150);
    o.touchMemo = resolves - r2 === o.touchRequests;
    apiC.panel.close();
    // B1: bảng đã mở ≥1,5 s → tự nạp
    const D = await iso(4);
    const r3 = resolves;
    const apiD = mkApi({ uid: 't24-timer' });
    await mountMaster(apiD, D, { greet: '', masterId: 'tubinh' });
    await sleep(350);
    o.before1500 = resolves - r3;
    o.timerLoaded = await waitUntil(() => resolves > r3, 2600, 'tự nạp engine sau 1,5 s').then(() => true, () => false);
    await sleep(150);
    o.timerRequests = resolves - r3;
    apiD.panel.close();
    // B1: navigator.connection.saveData → không tự nạp
    try { Object.defineProperty(globalThis.navigator, 'connection', { value: { saveData: true }, configurable: true, writable: true }); } catch (_) { /* Node không cho gắn */ }
    o.saveDataApplied = !!globalThis.navigator?.connection?.saveData;
    if (o.saveDataApplied) {
      const E = await iso(5);
      const r4 = resolves;
      const apiE = mkApi({ uid: 't24-save' });
      await mountMaster(apiE, E, { greet: '', masterId: 'tubinh' });
      await sleep(1900);
      o.saveDataRequests = resolves - r4;
      apiE.panel.close();
    }
    o.unhandled = UNHANDLED.length - un0;
    return o;
  },
};
function runChild(name) {
  const r = spawnSync(process.execPath, [...process.execArgv, SELF, `--child=${name}`], { cwd: ROOT, encoding: 'utf8', timeout: 120_000, maxBuffer: 32 * 1024 * 1024 });
  const line = (r.stdout || '').split(/\r?\n/).filter((x) => x.startsWith('##HQ-CHAT-RESULT## ')).pop();
  if (r.status !== 0 || !line) throw new Error(`tiến trình con «${name}» lỗi (exit ${r.status}): ${(r.stderr || r.stdout || '').trim().split('\n').slice(-8).join(' | ').slice(0, 1200)}`);
  return JSON.parse(line.slice('##HQ-CHAT-RESULT## '.length));
}

test('V7 · (BẮT BUỘC 4 · A3) tải lại trang giữa lúc trả lời rồi mở lại cùng thầy: số dòng bằng nhau, phần chữ đã chạy còn + nhãn «bị đứt» + nút «Hỏi lại câu này»; lịch sử NPC còn', async () => {
  const c = runChild('reload1');
  for (const [k, v] of Object.entries(c.storage)) LS.setItem(k, v); // «tải lại trang» = nạp lại từ chính kho con đã để lại
  globalThis.sessionStorage.clear();
  for (const [k, v] of Object.entries(c.session)) globalThis.sessionStorage.setItem(k, v);
  assert.ok(c.partial.length >= 300, `trước khi tải đã stream ≥ 300 ký tự (thực tế ${c.partial.length})`);
  resetNet();
  const api = mkApi({ uid: 'reload1' });
  FU.openFortune(api, 'tubinh');
  const root = await waitUntil(() => api.panel.bodyEl.querySelector('.hq-master'), 8000, 'bảng thầy dựng sau khi tải lại trang');
  await settle(4); await sleep(150);
  const shown = visibleText(root);
  assert.ok(shown.includes(Q_TOOL), 'sau khi tải lại trang: câu hỏi còn trong lịch sử');
  assert.ok(shown.includes(c.partial), 'phần chữ thầy đã chạy còn (trước sửa: lịch sử chỉ trong closure — tải lại là mất trắng)');
  assert.ok(root.textContent.includes('bị đứt khi tải lại trang'), 'nhãn «bị đứt» hiện');
  const again = btnByText(root, 'Hỏi lại câu này');
  assert.ok(again, 'có nút «Hỏi lại câu này»');
  assert.ok(again.classList.contains('hq-btn'), 'nút dùng class hq-btn');
  assert.equal(NET.llm.length, 0, 'mở lại sau khi tải không tự gửi request nào');
  needCS();
  const st = CS.openFor(api);
  const key = CS.masterKey('tubinh', chartOfApi(api));
  const rows = st.msgs(key);
  assert.equal(rows.length, c.rows, 'số dòng bằng số dòng trước khi tải');
  assert.equal(rows[rows.length - 1].st, 'cut', 'câu cuối được đánh dấu «bị đứt»');
  assert.equal(rows[rows.length - 1].t, c.partial, 'giữ đúng phần chữ đã chạy');
  assert.equal(st.live(key), null, 'không có lượt chạy (SSE không nối lại được)');
  assert.equal(btnByText(root, 'Dừng'), undefined, 'không có nút Dừng');
  again.click(); await settle(4);
  assert.equal(inputEl(root).value, Q_TOOL, '«Hỏi lại câu này» điền lại ô nhập');
  assert.equal(NET.llm.length, 0, 'chỉ điền ô nhập — hỏi lại là quyết định của người chơi (tính hạn mức như câu mới)');
  // lịch sử NPC
  const nroot = NU.chatBody(api, NPC, { place: 'Dược Phòng' });
  api.panel.open({ title: NPC.name, body: nroot }); await settle(4);
  const nt = npcText(nroot);
  assert.ok(nt.includes(c.npcQ) && nt.includes(c.npcA.trim()), 'tải lại trang → lịch sử NPC còn (trước sửa: Map cấp module, npc-chat-ui.js:15)');
  assert.equal(api.panel.close(), true);
});

test('T24 · (đỏ trước) nạp engine TRƯỚC: preloadEngine() và loadEngine() trả cùng một promise; hỏng thì lần sau tạo promise mới; optionalImport(promise lỗi) → null, 0 lời hứa bỏ rơi; chạm ô nhập hoặc bảng mở ≥1,5 s thì tự nạp; saveData → không tự nạp (B1)', () => {
  const o = runChild('engine');
  const fail = [];
  const want = (cond, msg) => { if (!cond) fail.push(msg); };
  want(o.exports.every(Boolean), `master-ui.js phải export preloadEngine, loadEngine, optionalImport (thực tế ${JSON.stringify(o.exports)} — thiếu export)`);
  if (o.exports.every(Boolean)) {
    want(o.samePromise === true, 'preloadEngine() và loadEngine() phải trả CÙNG một promise');
    want(o.requestsMemo === 1, `hai lần gọi chỉ tạo đúng 1 lần nạp engine (thực tế ${o.requestsMemo})`);
    want(o.engineOk === true, 'engine nạp xong có askAI + checkNeo');
    want(o.optNull === true, 'optionalImport(promise ném lỗi) → null');
    want(o.optPass === 42, 'optionalImport(promise thành công) → giá trị');
    want(o.unhandledOptional === 0, 'optionalImport không để lộ lời hứa bị bỏ rơi');
    want(o.unhandledAfterFailedPreload === 0, 'preloadEngine() gặp lỗi nạp → 0 unhandledRejection (crashlog.js:55 sẽ ghi «LỖI TÁC VỤ»)');
    want(o.requestsAfterFailedPreload >= 1, `lần gọi hỏng phải thực sự thử nạp (thực tế ${o.requestsAfterFailedPreload})`);
    want(o.retryOk === true, 'promise lỗi thì lần sau tạo promise MỚI và nạp được');
    want(o.requestsAfterRetry === 2, `sau lỗi phải nạp lại đúng một lần nữa (thực tế ${o.requestsAfterRetry} lần nạp)`);
    want(o.requestsOnMount === 0, `chỉ mới mở bảng (chưa chạm, chưa đủ 1,5 s) thì chưa nạp engine (thực tế ${o.requestsOnMount})`);
    want(o.touchLoaded === true, 'chạm ô nhập (focus / keydown / pointerdown) → nạp engine trước');
    want(o.touchRequests === 1, `chạm ô nhập → nạp đúng một lần (thực tế ${o.touchRequests})`);
    want(o.touchMemo === true, 'đã nạp rồi thì chạm nữa không nạp lại');
    want(o.before1500 === 0, `chưa đủ 1,5 s thì chưa tự nạp (thực tế ${o.before1500})`);
    want(o.timerLoaded === true, 'bảng đã mở ≥1,5 s → tự nạp engine');
    want(o.timerRequests === 1, `tự nạp đúng một lần (thực tế ${o.timerRequests})`);
    if (o.saveDataApplied) want(o.saveDataRequests === 0, `navigator.connection.saveData → không tự nạp engine (thực tế ${o.saveDataRequests})`);
  }
  want(o.unhandled === 0, `${o.unhandled} lời hứa bị bỏ rơi / lỗi ngoài luồng trong tiến trình con`);
  if (fail.length) throw new Error(fail.join('\n  '));
  return `nhánh saveData: ${o.saveDataApplied ? 'đã kiểm' : 'KHÔNG gắn được navigator.connection trên Node này — chưa kiểm'}.`;
});

test('T31 · (pin nguồn bảo vệ chính sách) master-ui.js: không MutationObserver, history đi qua store.history, không nối « …»; body askAI: không max_tokens, temperature 0,55, thinking bật; worker giữ 20 s / max_tokens / thinking disabled / await res.json(); npc-chat.js await r.counted', () => {
  const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const m = read('src/game/master-ui.js'), l = read('worker/llm.js'), n = read('worker/npc-chat.js');
  const fail = [];
  if (/MutationObserver/.test(m)) fail.push('master-ui.js vẫn còn MutationObserver (đóng bảng là huỷ lượt)');
  if (!/history:\s*store\.history\(/.test(m)) fail.push('master-ui.js phải gửi `history: store.history(key)` (cặp trọn trong 24 h) cho askAI');
  if (/\$\{esc\(s\)\} …/.test(m)) fail.push('master-ui.js: onStatus không được nối « …» vào nhãn trạng thái');
  for (const [re, why] of [
    [/timeoutMs = 20000/, 'llm.js giữ `timeoutMs = 20000` (scripts/test-timeout-retry.mjs:211-212)'],
    [/max_tokens: maxTokens/, 'llm.js giữ `max_tokens: maxTokens`'],
    [/thinking = \{ type: 'disabled' \}/, "llm.js giữ `thinking = { type: 'disabled' }`"],
    [/await res\.json\(\)/, 'llm.js giữ `await res.json()` — KHÔNG thêm hạn chờ đọc thân'],
  ]) if (!re.test(l)) fail.push(why);
  if (!/await r\.counted/.test(n)) fail.push('npc-chat.js phải `await r.counted` ở nhánh lỗi (bộ đếm không được fire-and-forget)');
  if (ALL_BODIES.length < 10) fail.push(`chưa bắt đủ body askAI bằng fetch giả (${ALL_BODIES.length})`);
  for (const b of ALL_BODIES) {
    if (b.max_tokens !== undefined) { fail.push('body askAI có max_tokens (chính sách: không đặt max_tokens)'); break; }
    if (b.temperature !== 0.55) { fail.push(`body askAI temperature = ${b.temperature} (giữ 0,55)`); break; }
    if (b.thinking?.type !== 'enabled') { fail.push(`body askAI thinking = ${JSON.stringify(b.thinking)} (thinking phải bật)`); break; }
    if (b.stream !== true || b.model !== 'glm-5.3-flash') { fail.push(`body askAI stream/model = ${b.stream}/${b.model}`); break; }
  }
  if (fail.length) throw new Error(fail.join('\n  '));
});

// ============================================================================
//  8. CHẠY
// ============================================================================
async function runAll() {
  const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean);
  say(`## cây nguồn lúc ${new Date().toISOString().replace('T', ' ').slice(0, 19)}: ${TREE_STATE}`);
  for (const [name, ok] of TREE_FLAGS) say(`##   ${ok ? '✓' : '✗'} ${name}`);
  let passed = 0, ran = 0;
  const fails = [];
  for (const t of tests) {
    if (only.length && !only.some((o) => t.name.startsWith(o))) continue;
    ran++;
    const un0 = UNHANDLED.length;
    let done = false, note = '';
    const wd = RT.setTimeout(() => {
      if (done) return;
      done = true;
      fails.push(`${t.name} — TREO`);
      say(`✗ ${t.name}\n  TREO: quá ${TEST_TIMEOUT_MS / 1000} s không xong`);
      RT.setTimeout(() => process.exit(1), 300);
    }, TEST_TIMEOUT_MS);
    try { note = await t.fn(); } catch (e) {
      if (!done) { done = true; fails.push(t.name); say(`✗ ${t.name}\n  ${shortErr(e)}`); }
    }
    if (!done) {
      done = true;
      const leaked = UNHANDLED.length - un0;
      if (leaked) { fails.push(t.name); say(`✗ ${t.name}\n  ${leaked} lời hứa bị bỏ rơi / lỗi ngoài luồng (crashlog.js:55 sẽ ghi «LỖI TÁC VỤ»): ${stackErr(UNHANDLED[un0])}`); }
      else { passed++; out(`✓ ${t.name}`); if (note) say(`  ℹ ${String(note)}`); }
    }
    RT.clearTimeout(wd);
    resetNet();
    TMR.parked.clear();
    // dọn request còn treo của test vừa xong (kể cả test trượt): mở cổng rồi chờ phía «máy chủ» trả nốt,
    // để thứ treo của test trước không tràn sang test sau (vd. NET.inflight về -1).
    try { await waitUntil(() => NET.busy === 0 && NET.inflight <= 0, 6000, 'request còn treo'); } catch (_) { /* kẹp về 0 bên dưới */ }
    await sleep(80);
    NET.inflight = 0;
    NET.busy = 0;
    SCROLLS.length = 0;
    INSERT_WATCHERS.length = 0;
    OP.on = false;
    LS.removeItem('hq:crisis');
  }
  if (VERBOSE && GAME_LOG.length) say(GAME_LOG.join('\n'));
  // một dòng tổng kết (cuối file): kèm trạng thái cây nguồn — xanh chỉ có nghĩa khi cây là «ĐÃ SỬA»
  out(`\ntest-game-chat-history: ${passed}/${ran} đạt${fails.length ? ` (${fails.length} trượt)` : ''} · cây nguồn: ${TREE_STATE}`);
  RT.setTimeout(() => process.exit(fails.length ? 1 : 0), 300);
}

if (CHILD) {
  try {
    const fn = CHILDREN[CHILD];
    if (!fn) throw new Error(`không biết kịch bản con «${CHILD}»`);
    const result = await fn();
    out(`##HQ-CHAT-RESULT## ${JSON.stringify(result)}`);
    RT.setTimeout(() => process.exit(0), 80);
  } catch (e) {
    out(`##HQ-CHAT-ERROR## ${e?.stack || e}`);
    RT.setTimeout(() => process.exit(1), 80);
  }
} else {
  await runAll();
}

