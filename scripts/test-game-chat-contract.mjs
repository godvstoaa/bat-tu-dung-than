// ============================================================================
//  TEST HỢP ĐỒNG · AI CHAT TRONG GAME — 10 kịch bản §9 «TEST CẦN BỔ SUNG» của
//  output/ai-chat-2026-11-25/DESIGN.md mà test-game-chat-history.mjs CHƯA phủ.
//    node scripts/test-game-chat-contract.mjs [--only=M1]
//  M1 trí nhớ từ kho · M2 budgetMs vô hạn · M3 npc-chat 25000 · M4 ngân sách tới hết đọc body
//  M5 greet một lần · M6 crisis vẽ lại · M7 alive mặc định fortune-ui · M8 liveMax=3
//  M9 pagehide ném · M10 Server-Timing hội tụ. ĐỎ TRƯỚC – XANH SAU: mục «đỏ trước» phải ✗
//  vì ĐÚNG lý do (thiếu chat-store.js/budgetMs/Server-Timing); M2 «giữ xanh». Node thuần.
// ============================================================================
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildChartFacts } from '../src/engine/chart-facts.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const ORIGIN = 'https://battu.god8.shop';
const MASTER_PATH = '/zai/api/paas/v4/chat/completions'; const OWNER_KEY = (o) => `hq-chat:v1:${o}`;
// ---- 0. ĐẦU RA ✓/✗ + gom log game + lỗi ngoài luồng (crashlog.js:55 «LỖI TÁC VỤ») -----------------
const GAME_LOG = []; const fmtArg = (x) => (x instanceof Error ? x.stack || x.message : typeof x === 'string' ? x : (() => { try { return JSON.stringify(x); } catch (_) { return String(x); } })());
for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = (...a) => { GAME_LOG.push(`[${k}] ${a.map(fmtArg).join(' ')}`); if (GAME_LOG.length > 400) GAME_LOG.shift(); };
const out = (s = '') => process.stdout.write(`${s}\n`); const say = (s = '') => process.stderr.write(`${s}\n`);
const shortErr = (e) => String(e?.message ?? e).split('\n').slice(0, 14).join('\n  ');
const UNHANDLED = [];
process.on('unhandledRejection', (e) => UNHANDLED.push(e instanceof Error ? e : new Error(String(e))));
process.on('uncaughtException', (e) => UNHANDLED.push(e instanceof Error ? e : new Error(String(e))));
// ---- 1. ĐỒNG HỜ: hẹn ≥5 s «đỗ lại» bấm tay; Date.now()/performance.now() tiến đúng mốc (giờ ngân sách) ----
const RT = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
const CLOCK = { offset: 0 }; const REAL_DATE = Date.now; const REAL_PERF = performance.now.bind(performance);
Date.now = () => REAL_DATE() + CLOCK.offset;
try { Object.defineProperty(performance, 'now', { value: () => REAL_PERF() + CLOCK.offset, writable: true, configurable: true }); } catch (_) { /* giữ nguyên */ }
const PARK_MS = 5000, PARK = [], TLOG = []; let PARK_SEQ = 1;
globalThis.setTimeout = function (fn, ms = 0, ...a) {
  ms = Math.max(0, Number(ms) || 0);
  TLOG.push({ ms });
  if (ms >= PARK_MS) { const id = { _parked: PARK_SEQ++, ref: () => id, unref: () => id }; PARK.push({ id, fn: () => fn(...a), due: Date.now() + ms, ms }); return id; }
  return RT.setTimeout(fn, ms, ...a);
};
globalThis.clearTimeout = function (id) { const i = PARK.findIndex((t) => t.id === id); if (i >= 0) PARK.splice(i, 1); if (id && id._parked !== undefined) { id._cleared = true; return; } RT.clearTimeout(id); }; // đánh dấu cả hẹn đang trong thời gian ân hạn của withParked
const tick = () => new Promise((r) => RT.setTimeout(r, 0)); const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); // sleep qua setTimeout ĐÃ BỌC: ngủ ≥5 s được đưa vào PARK (bấm tay được)
const settle = async (n = 4) => { for (let i = 0; i < n; i++) await tick(); };
async function waitUntil(cond, ms = 8000, label = 'điều kiện') {
  const t0 = REAL_PERF();
  for (;;) { let v = false; try { v = cond(); } catch (_) { /* chưa */ } if (v) return v; if (REAL_PERF() - t0 > ms) throw new Error(`hết ${ms} ms chờ: ${label}`); await sleep(5); }
}
/** Chạy `p` đồng thời tự bấm các hẹn dài theo mốc đến SỚM NHẤT — đồng hồ tiến đúng lượng đó (giờ ngân sách). */
async function withParked(p, max = 12) {
  const done = p.then(() => true, (e) => { throw e; });
  const settled = () => Promise.race([done.catch(() => true), tick().then(() => false)]);
  for (let i = 0; i < max; i++) {
    if (await settled()) break;
    if (!PARK.length && await Promise.race([done.catch(() => true), sleep(80).then(() => false)])) break;
    if (!PARK.length) break;
    await sleep(150); // ân hạn TRƯỚC khi chọn: chuỗi thật (delay mô hình 20 ms, bước SSE…) kịp đăng ký hẹn mới và clearTimeout hẹn cũ
    if (!PARK.length) { if (await Promise.race([done.catch(() => true), sleep(80).then(() => false)])) break; continue; }
    PARK.sort((a, b) => a.due - b.due);
    const t = PARK.shift();
    if (t.id._cleared) continue; // đã bị clearTimeout trong ân hạn (header về đúng hạn) — không bấm, không tiến giờ
    const o = t.due - REAL_DATE(); if (o > CLOCK.offset) CLOCK.offset = o; // do = GIỜ TUYỆT ĐỐI → lượng tăng là do − giờ thật
    t.fn();
    await sleep(30); // nhịp thật: chuỗi kế tiếp kịp đăng ký hẹn mới trước khi chọn lại
  }
  await done;
  return await p; // p đã định giá xong — trả nguyên giá trị
}
// ---- 2. DOM GIẢ — đủ cho master-ui/fortune-ui/crisis-ui/saga-ui: innerHTML parse, bộ chọn, observer ----
const OBS = new Set();
const dec = (s) => s.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+);/g, (_, e) => (e[0] === '#' ? String.fromCharCode(+e.slice(1)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' }[e])); const VOID = new Set(['AREA', 'BASE', 'BR', 'COL', 'EMBED', 'HR', 'IMG', 'INPUT', 'LINK', 'META', 'PARAM', 'SOURCE', 'TRACK', 'WBR']);
const reportMut = (el) => { for (const ob of OBS) if (!ob._off && (ob._t === el || ob._t.contains(el))) ob._queue(el); };
const mkEvt = (type, target, props = {}) => ({ type, target, bubbles: true, defaultPrevented: false, _stop: false, _stopNow: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this._stop = true; }, stopImmediatePropagation() { this._stop = true; this._stopNow = true; }, ...props });
const dataName = (p) => 'data-' + String(p).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()); // dùng ở dataset
class XNode {
  constructor(tag, doc = null) {
    this.nodeType = tag === null ? 9 : typeof tag === 'number' ? tag : 1;
    this.tagName = typeof tag === 'string' ? tag.toUpperCase() : undefined;
    this.ownerDocument = doc; this.parentNode = null; this._kids = []; this._ls = new Map(); this._at = new Map(); this._data = '';
    this.style = { cssText: '', setProperty() {}, removeProperty() {} };
    this.dataset = new Proxy({}, { get: (_, p) => this._at.get(dataName(p)), set: (_, p, v) => { this._at.set(dataName(p), String(v)); return true; } });
  }
  get childNodes() { return this._kids; }
  appendChild(n) { if (typeof n === 'string') n = mkText(n, this.ownerDocument); if (n.parentNode) n.parentNode.removeChild(n); n.parentNode = this; if (n.ownerDocument == null) n.ownerDocument = this.ownerDocument; this._kids.push(n); if (n.nodeType === 1) bindNamed(this, n); reportMut(this); return n; }
  append(...ns) { for (const n of ns) this.appendChild(n); }
  removeChild(n) { const i = this._kids.indexOf(n); if (i >= 0) this._kids.splice(i, 1); n.parentNode = null; reportMut(this); return n; }
  replaceChildren(...ns) { for (const c of [...this._kids]) this.removeChild(c); this.append(...ns); }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  replaceWith(n) { if (!this.parentNode) return; const p = this.parentNode, i = p._kids.indexOf(this); p._kids.splice(i, 1, ...(n ? [n] : [])); this.parentNode = null; if (n) { n.parentNode = p; reportMut(p); } }
  get textContent() { return this.nodeType === 3 ? this._data : this._kids.map((c) => c.textContent).join(''); }
  set textContent(v) { if (this.nodeType === 3) { this._data = String(v); return; } for (const c of [...this._kids]) this.removeChild(c); if (v !== '') this.appendChild(mkText(String(v), this.ownerDocument)); }
  get innerHTML() { return this._kids.map((c) => (c.nodeType === 3 ? String(c._data).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : '')).join(''); }
  set innerHTML(v) { for (const c of [...this._kids]) this.removeChild(c); parseInto(this, String(v ?? '')); reportMut(this); }
  contains(n) { for (let x = n; x; x = x.parentNode) if (x === this) return true; return false; }
  closest(sel) { for (let n = this; n; n = n.parentNode) if (n.nodeType === 1 && matches(n, sel)) return n; return null; }
  querySelectorAll(sel) { const r = []; for (const c of this._kids) if (c.nodeType === 1) { if (matches(c, sel)) r.push(c); r.push(...c.querySelectorAll(sel)); } return r; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n.nodeType === 9; }
  addEventListener(t, fn) { if (!this._ls.has(t)) this._ls.set(t, []); this._ls.get(t).push(fn); }
  removeEventListener(t, fn) { const l = this._ls.get(t); if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } }
  dispatchEvent(evt) { // nổi bọt lên tổ tiên; lỗi listener → UNHANDLED (như tab thật ghi «LỖI TÁC VỤ»)
    for (let n = this; n; n = n.parentNode) {
      const mine = [...(n._ls?.get(evt.type) || [])]; if (n === this && n.nodeType === 1 && typeof n['on' + evt.type] === 'function') mine.push(n['on' + evt.type]);
      for (const fn of mine) { try { fn.call(n, evt); } catch (e) { UNHANDLED.push(e instanceof Error ? e : new Error(String(e))); } if (evt._stopNow) return !evt.defaultPrevented; }
      if (evt._stop || evt.bubbles === false) break;
    }
    return !evt.defaultPrevented;
  }
  getAttribute(n) { return this._at.has(n) ? this._at.get(n) : null; }
  setAttribute(n, v) { this._at.set(String(n), String(v)); }
  hasAttribute(n) { return this._at.has(String(n)); }
  removeAttribute(n) { this._at.delete(String(n)); }
  get className() { return this._at.get('class') || ''; } set className(v) { this._at.set('class', String(v)); }
  get classList() { const self = this, parts = () => (self._at.get('class') || '').split(/\s+/).filter(Boolean); return { add: (...c) => self._at.set('class', [...new Set([...parts(), ...c.join(' ').split(/\s+/)])].join(' ')), remove: (...c) => self._at.set('class', parts().filter((x) => !c.includes(x)).join(' ')), contains: (c) => parts().includes(c), toggle: (c) => { if (parts().includes(c)) self.classList.remove(c); else self.classList.add(c); }, get value() { return self._at.get('class') || ''; } }; }
  get id() { return this._at.get('id') || ''; } set id(v) { this._at.set('id', String(v)); }
  get hidden() { return this._at.has('hidden'); } set hidden(v) { if (v) this._at.set('hidden', ''); else this._at.delete('hidden'); }
  get disabled() { return this._at.has('disabled'); } set disabled(v) { if (v) this._at.set('disabled', ''); else this._at.delete('disabled'); }
  get type() { return this._at.get('type') || ''; } set type(v) { this._at.set('type', String(v)); } get value() { return this._at.get('value') ?? ''; } set value(v) { this._at.set('value', String(v)); }
  click() { const f = this.getAttribute('type') === 'submit' ? this.closest('form') : null; if (f) { submitForm(f); return; } this.dispatchEvent(mkEvt('click', this)); }
  focus() { if (this.ownerDocument) this.ownerDocument._active = this; }
  scrollIntoView() {} scrollTo() {}
  get firstElementChild() { return this._kids.find((c) => c.nodeType === 1) || null; }
}
const mkText = (s, doc) => { const t = new XNode(3, doc); t._data = String(s); return t; }; function bindNamed(parent, n) { const nm = n.getAttribute?.('name'); const form = nm && n.closest('form'); if (form && n.tagName === 'INPUT' && !(nm in form)) Object.defineProperty(form, nm, { value: n, writable: true, configurable: true, enumerable: false }); }
const SELC = new Map();
function matches(el, sel) {
  if (!SELC.has(sel)) SELC.set(sel, sel.trim().split(/\s+/).map((step) => { const toks = []; const re = /([a-zA-Z][\w-]*|\*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:([~^$*|]?=)"?([^\]"]*)"?"?\]?)/g; let m; while ((m = re.exec(step))) toks.push(m[1] ? { t: 'tag', v: m[1].toUpperCase() } : m[2] ? { t: 'id', v: m[2] } : m[3] ? { t: 'class', v: m[3] } : { t: 'attr', k: m[4], op: m[5], v: m[6] }); return toks; }));
  const steps = SELC.get(sel);
  const walk = (i, node) => {
    const ok = steps[i].every((tk) => (tk.t === 'tag' ? tk.v === '*' || node.tagName === tk.v : tk.t === 'id' ? node.id === tk.v : tk.t === 'class' ? node.classList.contains(tk.v) : node._at.has(tk.k) && (!tk.op || (tk.op === '=' ? (node._at.get(tk.k) || '') === tk.v : (node._at.get(tk.k) || '').startsWith(tk.v)))));
    if (!ok) return false;
    if (i === 0) return true;
    for (let p = node.parentNode; p; p = p.parentNode) if (p.nodeType === 1 && walk(i - 1, p)) return true;
    return false;
  };
  return walk(steps.length - 1, el);
}
function parseInto(parent, html) {
  const stack = [parent];
  const re = /<\/([a-zA-Z][\w-]*)>|<([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)(\/)?>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[5] !== undefined) { stack[stack.length - 1].appendChild(mkText(dec(m[5]), parent.ownerDocument)); continue; }
    if (m[1]) { for (let i = stack.length - 1; i > 0; i--) if (stack[i].tagName === m[1].toUpperCase()) { stack.length = i; break; } continue; }
    const el = new XNode(m[2], parent.ownerDocument);
    const are = /([^\s=/>"']+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s>]*)))?/g;
    let am; const rest = m[3] || '';
    while ((am = are.exec(rest))) if (am[1]) el.setAttribute(am[1], am[2] ?? am[3] ?? am[4] ?? '');
    stack[stack.length - 1].appendChild(el);
    if (!VOID.has(el.tagName) && !m[4]) stack.push(el);
  }
  return parent;
}
function submitForm(form) { const e = mkEvt('submit', form); form.dispatchEvent(e); form._submits = (form._submits || 0) + 1; }
const DOC = new XNode(null);
DOC.ownerDocument = DOC; DOC.documentElement = new XNode('html', DOC); DOC.body = new XNode('body', DOC);
DOC.appendChild(DOC.documentElement); DOC.documentElement.appendChild(DOC.body);
Object.defineProperty(DOC, 'activeElement', { get: () => DOC._active });
DOC.createElement = (t) => new XNode(t, DOC); DOC.createTextNode = (s) => mkText(s, DOC);
globalThis.document = DOC; globalThis.window = new EventTarget();
globalThis.MutationObserver = class {
  constructor(cb) { this._cb = cb; this._off = false; this._t = null; this._pend = new Set(); this._q = false; OBS.add(this); }
  observe(t) { this._t = t; }
  disconnect() { this._off = true; OBS.delete(this); }
  _queue(el) { this._pend.add(el); if (this._q) return; this._q = true; Promise.resolve().then(() => { this._q = false; if (this._off) return; const recs = [...this._pend].map((t) => ({ target: t })); this._pend.clear(); if (recs.length) this._cb.call(this, recs, this); }); }
};
globalThis.requestAnimationFrame = (cb) => RT.setTimeout(() => cb(REAL_PERF()), 16);
globalThis.cancelAnimationFrame = (id) => RT.clearTimeout(id);
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }); globalThis.getComputedStyle = () => ({ getPropertyValue: () => '', display: 'block' });
const firePage = (type) => { globalThis.window.dispatchEvent(new Event(type)); DOC.dispatchEvent(new Event(type)); };
// ---- 3. LƯU GIẢ có hạn mức / ném lỗi theo khoá -----------------------------------------------------
function mkStorage({ initial = {}, quota = Infinity, fail = null } = {}) {
  const m = new Map(Object.entries(initial));
  return { _m: m, writes: [], gets: [], get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null,
    getItem(k) { k = String(k); this.gets.push(k); return m.has(k) ? m.get(k) : null; },
    setItem(k, v) { k = String(k); v = String(v); this.writes.push({ key: k, len: v.length }); if (fail && fail(k, v)) throw new DOMException('test: setItem ném lỗi (giả lập)', 'QuotaExceededError'); if (quota !== Infinity) { let other = 0; for (const [kk, vv] of m) if (kk !== k) other += vv.length; if (other + v.length > quota) throw new DOMException('test: kho đầy', 'QuotaExceededError'); } m.set(k, v); },
    removeItem(k) { m.delete(String(k)); }, clear() { m.clear(); } };
}
const LS = mkStorage();
globalThis.localStorage = LS; globalThis.sessionStorage = mkStorage();
// ---- 4. MẠNG GIẢ: SSE cho askAI (thầy) + mô hình z.ai cho worker/llm.js + cầu /api/npc/chat --------
const abortErr = () => new DOMException('This operation was aborted', 'AbortError'); const ENC = new TextEncoder();
const NET = { calls: [], llm: [], plan: null, gate: null, release: null, model: { calls: 0, script: null, delay: 20 }, npcHandler: null };
function resetNet() { try { NET.release?.(); } catch (_) {} NET.release = null; NET.gate = null; NET.plan = null; NET.model.script = null; NET.model.calls = 0; NET.model.delay = 20; NET.npcHandler = null; NET.calls = []; NET.llm = []; }
const holdStream = () => { NET.gate = new Promise((r) => { NET.release = r; }); };
const raceAbort = (signal, p) => new Promise((res, rej) => { const on = () => rej(abortErr()); if (signal) { if (signal.aborted) return on(); signal.addEventListener('abort', on, { once: true }); } p.then(res, rej); });
const modelJson = (content) => JSON.stringify({ choices: [{ message: { content } }], usage: {} }); const sseFrame = (delta) => ENC.encode(`data: ${JSON.stringify({ id: 'm', choices: [{ index: 0, delta }] })}\n\n`);
// [MISSING-BOX 2/1/2027] câu trả lời mock PHẢI kết thúc bằng khối két chart-facts ĐÚNG engine —
// từ 1/1 trả lời thiếu két kích hoạt vòng tự sửa 1 lần (ai.js nhánh missing_box) → lượt SSE kéo dài
// 2 request ⇒ M11 hết 15000 ms chờ «luồng SSE xong». Box dựng từ buildChartFacts của lá mặc định
// mkApi (1990-5-15 8:30 nam) — mọi request trong file này dùng lá đó.
let _factsBoxChunks = null;
const factsBoxChunks = () => {
  if (_factsBoxChunks) return _factsBoxChunks;
  if (!FU || typeof FU.playerChart !== 'function') return [];
  const R = FU.playerChart({ player: { birth: { y: 1990, m: 5, d: 15, h: 8, mi: 30, gender: 'nam' } } });
  if (!R) return [];
  const F = buildChartFacts(R);
  _factsBoxChunks = ['\n\n```chart-facts\n', '{ "dung": "' + ((F.dung && (F.dung.primaryVi || F.dung.primary)) || 'null') + '", "vuongNhieu": "' + ((F.vuongNhieu && F.vuongNhieu.level) || 'null') + '", "truNgay": "' + ((Array.isArray(F.tru) && F.tru[2] && (F.tru[2].han || F.tru[2].viet)) || 'null') + '", "ky": null, "daiVanHienTai": ' + (F.daiVanHienTai ? '"' + (F.daiVanHienTai.han || F.daiVanHienTai.viet) + '"' : 'null') + ' }\n```'];
  return _factsBoxChunks;
};
function answerSteps(text, { chunk = 40, gap = 6, holdAfter = 0 } = {}) {
  const steps = [{ ms: 4, delta: { reasoning_content: '…' } }];
  let sent = 0, held = false;
  for (let i = 0; i < text.length; i += chunk) { const p = text.slice(i, i + chunk); sent += p.length; steps.push({ ms: gap, delta: { content: p }, hold: holdAfter && !held && sent >= holdAfter ? ((held = true), true) : false }); }
  for (const p of factsBoxChunks()) steps.push({ ms: gap, delta: { content: p }, hold: false });
  return steps;
}
async function masterRoute(rec, init) {
  rec.body = JSON.parse(init.body);
  NET.llm.push(rec);
  // NET.plan trả MẢNG bước hoặc { steps } (như kịch bản của test-game-chat-history.mjs) — trước sửa: lặp thẳng object «steps is not iterable»
  const plan = NET.plan ? NET.plan(rec) : null;
  const steps = Array.isArray(plan) ? plan : (plan?.steps || answerSteps(ANSWER));
  const signal = rec.signal;
  const stream = new ReadableStream({ start: async (c) => {
    try {
      for (const s of steps) { if (signal?.aborted) break; if (s.ms) await raceAbort(signal, sleep(s.ms)); if (s.hold && NET.gate) await raceAbort(signal, NET.gate); if (signal?.aborted) break; if (s.delta) { rec.sent += s.delta.content; c.enqueue(sseFrame(s.delta)); } }
      if (signal?.aborted) c.error(abortErr()); else { c.enqueue(ENC.encode('data: [DONE]\n\n')); c.close(); }
    } catch (e) { try { c.error(e); } catch (_) {} } finally { rec.closed = true; }
  } });
  return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}
async function modelRoute(rec, init) {
  rec.body = JSON.parse(init.body);
  const n = ++NET.model.calls;
  const spec = NET.model.script ? NET.model.script[(n - 1) % NET.model.script.length] : null;
  if (NET.model.delay) await sleep(NET.model.delay);
  if (spec) return raceAbort(rec.signal, Promise.resolve(typeof spec === 'function' ? spec(n, rec) : spec)); // spec trả Promise hoặc Response đều được
  return new Response(modelJson(`Câu trả lời của chủ tiệm, lượt ${n}.`), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
async function fakeFetch(input, init = {}) {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : String(input?.url ?? '');
  const url = new URL(raw, ORIGIN); const p = url.pathname;
  const rec = { path: p, at: performance.now(), signal: init.signal || null, status: 0, body: null, sent: '', closed: false };
  NET.calls.push(rec);
  if (rec.signal?.aborted) throw abortErr();
  if (p === '/api/log-error') return new Response('{}', { status: 200 });
  if (p === MASTER_PATH) return masterRoute(rec, init);
  if (p.endsWith('/chat/completions') && /(^|\.)z\.ai$/.test(url.hostname)) return modelRoute(rec, init);
  if (p === '/api/npc/chat') { if (!NET.npcHandler) throw new TypeError('Failed to fetch'); return raceAbort(rec.signal, NET.npcHandler(rec, init)); }
  throw new Error(`test: request ngoài phạm vi ${init.method || 'GET'} ${p}`);
}
globalThis.fetch = fakeFetch;
const mkKV = (seed = {}) => { const m = new Map(Object.entries(seed)); return { _m: m, get: async (k) => (m.has(String(k)) ? m.get(String(k)) : null), put: async (k, v) => void m.set(String(k), String(v)) }; };
const mkEnv = ({ seed = {}, uid = 'uid-1' } = {}) => ({ ADMIN_KV: mkKV(seed), ACCOUNTS: { idFromName: (n) => n, get: () => ({ sessionUid: async (sid) => (sid === 'sid-ok' ? uid : null) }) }, ECONOMY: { idFromName: (n) => n, get: () => ({ memGet: async () => ({ aff: 0, ev: [], last: 0 }), memPut: async (u, npc, mem) => mem }) } });
const npcReq = (text) => new Request(ORIGIN + '/api/npc/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: 'hq_sid=sid-ok' }, body: JSON.stringify({ npc: { id: 'shop:duoc:1', name: 'Chưởng Quầy', role: 'chủ Dược Phòng' }, text }) });
// ---- 5. NẠP MODULE (toàn cục giả đã sẵn sàng); chat-store nạp MỀM — thiếu ⇒ test ĐỎ RÕ LÝ DO ------
const tryImport = async (spec) => { try { return await import(spec); } catch (e) { return { __err: e }; } };
const CS = await tryImport('../src/game/chat-store.js');
const HARD = [['i18n', '../src/game/i18n.js'], ['pack-en', '../src/game/i18n/pack-en.js'], ['pack-zh', '../src/game/i18n/pack-zh.js'], ['state', '../src/game/state.js'], ['ai-model', '../src/game/ai-model.js'], ['fortune-ui', '../src/game/fortune-ui.js'], ['saga-ui', '../src/game/saga-ui.js'], ['worker/npc-chat', '../worker/npc-chat.js'], ['worker/llm', '../worker/llm.js']];
{
  const mods = await Promise.all(HARD.map(([, s]) => tryImport(s)));
  const bad = mods.findIndex((x) => x.__err);
  if (bad >= 0) { say(`KHÔNG NẠP ĐƯỢC ${HARD[bad][0]}: ${mods[bad].__err.stack || mods[bad].__err}`); process.exit(2); }
  var [I18N, PACK_EN, PACK_ZH, S, AM, FU, SU, W_NC, W_LLM] = mods;
}
const MU = await tryImport('../src/game/master-ui.js'); // đang được sửa song song — nổ thì test UI ĐỎ RÕ LÝ DO
I18N.registerLangPack('en', PACK_EN.default);
I18N.registerLangPack('zh', PACK_ZH.default);
// ---- 6. TRỢ GIÚP KHUNG THẦY ------------------------------------------------------------------------
const ANSWER = 'Tỷ lệ ngũ hành trong lá số của khách: mệnh Mộc, sinh vào mùa xuân, tính tình ngay thẳng, quý nghĩa, làm việc có đầu có cuối, hay giúp người. '.repeat(5);
const Q1 = 'Tổng quan lá số của tôi ra sao?'; const Q_CRISIS = 'Em muốn chết';
const needCS = () => { if (CS.__err) throw new Error(`thiếu src/game/chat-store.js (${CS.__err.code || CS.__err.message})`); }; const needMU = () => { if (MU.__err) throw new Error(`không nạp được src/game/master-ui.js: ${shortErr(MU.__err)}`); };
const setText = (h, s) => { if (typeof h.text === 'function') h.text(s); else h.text = s; }; const countSub = (hay, needle) => hay.split(needle).length - 1;
const liveCountOf = (st) => { const v = st.liveCount; return typeof v === 'function' ? v() : v; }; const newStore = (storage = mkStorage(), opts = {}) => { needCS(); return CS.createChatStore({ storage, tabId: 'A', ...opts }); };
const pairInBody = (body, q, aNeedle) => { const ms = body?.messages || []; const i = ms.findIndex((m) => m.role === 'user' && String(m.content).includes(q)); return i >= 0 && ms[i + 1]?.role === 'assistant' && String(ms[i + 1].content).includes(aNeedle); };
function mkPanel() {
  const panelEl = DOC.createElement('div');
  panelEl.innerHTML = '<div class="hq-panel-card"><h2></h2><button id="hq-panel-close" class="hq-btn" type="button">Đóng</button><div class="hq-panel-body"></div></div>';
  panelEl.id = 'hq-panel'; panelEl.hidden = true; DOC.body.appendChild(panelEl);
  const titleEl = panelEl.querySelector('h2'), bodyEl = panelEl.querySelector('.hq-panel-body');
  const panel = { panelEl, bodyEl, opens: 0, closes: 0, get isOpen() { return !panelEl.hidden; },
    cleanup() { const old = bodyEl.firstElementChild; if (old && old._hqCleanups) { for (const fn of old._hqCleanups) { try { fn(); } catch (_) {} } old._hqCleanups = null; } },
    open({ title, body } = {}) { if (SU.hasActiveCrisisLock(panelEl)) return false; panel.cleanup(); titleEl.textContent = title || ''; bodyEl.replaceChildren(body); panelEl.hidden = false; panel.opens++; return true; },
    close() { if (panelEl.hidden) return false; if (SU.hasActiveCrisisLock(panelEl)) return false; panel.cleanup(); panelEl.hidden = true; bodyEl.replaceChildren(); panel.closes++; return true; } };
  return panel;
}
function mkApi({ uid = null, birth = { y: 1990, m: 5, d: 15, h: 8, mi: 30, gender: 'nam' }, name = 'Văn An', guest = false } = {}) {
  const state = S.createState(new Date('2026-11-23T10:30:00'));
  state.player = { name, birth: { ...birth } };
  const api = { state, says: [], toasts: [] };
  api.toast = (t) => api.toasts.push(String(t)); api.masterSay = (t) => api.says.push(String(t));
  api.loggedIn = () => !guest;
  if (uid != null) api.uid = () => uid;
  api.dayGZ = () => 'Giáp Tý'; api.level = () => 1; api.questHint = () => null; api.save = () => true; api.tut = () => {};
  api.onClose = (body, fn) => { (body._hqCleanups ||= []).push(fn); }; api.panel = mkPanel();
  return api;
}
const chartOfApi = (api) => FU.playerChart(api.state);
async function mountMaster(api, opts = {}) {
  needMU();
  const root = MU.masterChatBody(api, { R: opts.R || chartOfApi(api), who: opts.who || 'Văn An', masterName: opts.masterName || 'Thầy Tử Bình', greet: opts.greet ?? '', starters: opts.starters ?? [], masterId: opts.masterId, alive: opts.alive, persona: opts.persona, personaForce: opts.personaForce, frame: opts.frame, gate: opts.gate, placeholder: opts.placeholder });
  api.panel.open({ title: 'Thầy luận', body: root });
  await settle();
  return root;
}
async function askRoot(root, text) {
  const form = root.querySelector('form'), inp = form?.querySelector('input');
  if (!form || !inp) return { ok: false, why: 'thiếu form / ô nhập' };
  if (inp.disabled) return { ok: false, why: 'ô nhập bị khóa' };
  inp.value = text;
  const def = form.querySelectorAll('button').find((b) => b.getAttribute('type') === 'submit');
  const before = form._submits || 0;
  if (def && !def.disabled) def.click(); else submitForm(form);
  return { ok: (form._submits || 0) === before + 1, why: 'form không nhận lượt gửi' };
}
const sentChars = () => NET.llm[NET.llm.length - 1]?.sent.length || 0; const waitStreamDone = async (ms = 15000) => { await waitUntil(() => NET.llm.length > 0 && NET.llm.every((r) => r.closed), ms, 'luồng SSE xong'); await settle(8); await sleep(90); };
// ---- 7. DANH SÁCH TEST -----------------------------------------------------------------------------
const tests = []; const test = (name, fn) => tests.push({ name, fn });
test('M1 · (§9.1-f · đỏ trước) trí nhớ hội thoại dựng lại TỪ KHO: hỏi xong câu 1 → đóng bảng → mở lại → hỏi câu 2 ⇒ body askAI của câu 2 chứa cặp user/assistant câu 1 lấy từ store.history(key) — không chỉ vẽ lại giao diện', async () => {
  needCS(); needMU();
  const api = mkApi({ uid: 't-m1' });
  const key = CS.masterKey('tubinh', chartOfApi(api));
  NET.plan = () => ({ steps: answerSteps(ANSWER) });
  let root = await mountMaster(api, { masterId: 'tubinh' });
  assert.ok((await askRoot(root, Q1)).ok);
  await waitStreamDone();
  const st = CS.openFor(api);
  assert.equal(st.msgs(key).length, 2, 'kho đã có cặp câu 1');
  assert.equal(api.panel.close(), true);
  root = await mountMaster(api, { masterId: 'tubinh' });
  assert.ok((await askRoot(root, 'Vậy năm nay tôi nên tránh gì?')).ok, 'hỏi tiếp được sau khi mở lại');
  await waitStreamDone();
  const body2 = NET.llm[NET.llm.length - 1].body;
  assert.ok(pairInBody(body2, Q1, 'mệnh Mộc'), 'body của câu 2 phải chứa cặp user/assistant câu 1 (dựng từ store.history(key), không phải mảng cục bộ của view cũ)');
  assert.ok((body2.messages || []).some((m) => m.role === 'user' && String(m.content).includes('nên tránh gì')), 'câu hỏi mới cũng nằm trong body');
  const hist = st.history(key);
  assert.equal(hist[0]?.role, 'user'); assert.equal(hist[0]?.content, Q1);
  assert.ok(String(hist[1]?.content).includes('mệnh Mộc'), 'history(key) trả đúng cặp trọn để engine gửi lại');
  assert.equal(api.panel.close(), true);
});
test('M2 · (§9.2-g · giữ xanh) budgetMs mặc định VÔ HẠN: llmChat không truyền budgetMs (trọng tài kinh tế) — backend 1 treo vĩnh viễn vẫn hết 20 s riêng của nó rồi backend 2 được thử ĐỦ hạn chờ riêng (trả sau 12 s vẫn ok)', async () => {
  const env = mkEnv({ seed: { 'ai:config': JSON.stringify({ apiKey: 'k1', zaiKey: 'k2' }) } });
  NET.model.script = [() => new Promise(() => {}), async () => { await sleep(12000); return new Response(modelJson('ĐÁP BACKEND HAI'), { status: 200, headers: { 'Content-Type': 'application/json' } }); }];
  const r = await withParked(W_LLM.llmChat(env, [{ role: 'user', content: 'xin chào' }], { tag: 'judge' }));
  assert.equal(r.ok, true, 'backend 2 phải được thử đủ 20 s riêng — không bị ngân sách 25 s cắt');
  assert.equal(r.text, 'ĐÁP BACKEND HAI');
  assert.equal(NET.model.calls, 2, 'đúng 2 backend được gọi');
});
test('M3 · (§9.3-g · đỏ trước) npc-chat truyền budgetMs 25000: backend 1 treo 20 s → backend 2 trả trong phần ngân sách còn lại ⇒ ok; cả 3 backend treo ⇒ llm_failed đúng hạn ~25 s (không phải 60 s tuần tự cũ)', async () => {
  const cfg2 = { 'ai:config': JSON.stringify({ apiKey: 'k1', zaiKey: 'k2' }) }; const q = 'Hôm nay phố có chuyện gì mới không?';
  const e1 = mkEnv({ seed: cfg2 });
  NET.model.script = [() => new Promise(() => {}), async () => { await sleep(120); return new Response(modelJson('Chợ hôm nay đông lắm.'), { status: 200, headers: { 'Content-Type': 'application/json' } }); }];
  const b1 = await (await withParked(W_NC.handleNpcChat(npcReq(q), e1))).json();
  assert.equal(b1.ok, true);
  assert.equal(b1.fallback, undefined, 'câu thật từ backend 2 trong ngân sách 25 s');
  const e2 = mkEnv({ seed: { 'ai:config': JSON.stringify({ apiKey: 'k1', zaiKey: 'k2', freePool: [{ apiKey: 'k3', endpoint: 'https://api.z.ai/api/paas/v4', model: AM.GAME_AI_MODEL }] }) } });
  NET.model.script = [() => new Promise(() => {}), () => new Promise(() => {}), () => new Promise(() => {})];
  const t0 = Date.now();
  const b2 = await (await withParked(W_NC.handleNpcChat(npcReq(q), e2))).json();
  const spent = Date.now() - t0;
  assert.equal(b2.ok, true);
  assert.equal(b2.fallback, 'llm_failed', 'hết ngân sách ⇒ dừng thử ⇒ câu mẫu');
  assert.ok(spent <= 30000, `3 backend phải dừng trong ngân sách ~25 s (thực tế ${(spent / 1000).toFixed(1)} s — budgetMs 25000 chưa được npc-chat truyền?)`);
});
test('M4 · (§9.4-g · đỏ trước) đồng hồ ngân sách tính tới khi ĐỌC XONG body: backend 1 trả header ngay, body xong ở giây 15 (nội dung rỗng) ⇒ fetch backend 2 ở giây ~15 với hạn chờ ~10 s (phần ngân sách còn lại), llm_failed ~giây 25', async () => {
  const env = mkEnv({ seed: { 'ai:config': JSON.stringify({ apiKey: 'k1', zaiKey: 'k2' }) } });
  let at2 = 0;
  NET.model.script = [
    () => { if (process.env.HQ_CHAT_TEST_TRACE) say(`  [trace] spec1 dựng Response tại +${Math.round(performance.now() - PT0)}`); return new Response(new ReadableStream({ start: (c) => { setTimeout(() => { try { c.enqueue(ENC.encode(modelJson('  '))); c.close(); } catch (_) {} }, 15000); } }), { status: 200, headers: { 'Content-Type': 'application/json' } }); },
    () => { at2 = Date.now(); return new Promise(() => {}); },
  ];
  const PT0 = performance.now();
  const T0 = Date.now(); const mark = TLOG.length;
  const r = await withParked(W_LLM.llmChat(env, [{ role: 'user', content: 'xin chào' }], { budgetMs: 25000, tag: 'npc' }));
  assert.equal(r.ok, false); assert.equal(r.err, 'llm_failed');
  assert.equal(NET.model.calls, 2);
  const spent2 = at2 - T0;
  assert.ok(spent2 >= 13500 && spent2 <= 17500, `fetch backend 2 phải chờ tới khi body backend 1 đọc xong (~15 s, thực tế ${spent2} ms)`);
  const abort2 = TLOG.slice(mark).map((t) => t.ms).filter((ms) => ms >= PARK_MS).sort((a, b) => a - b)[0];
  assert.ok(abort2 >= 8500 && abort2 <= 11500, `backend 2 chỉ được min(20 s, 25 s − 15 s) ≈ 10 s (thực tế ${abort2} ms — mốc kết thúc lần thử phải đo SAU khi body đọc xong)`);
  assert.ok(Date.now() - T0 <= 27500, `hết ngân sách ~25 s (thực tế ${Date.now() - T0} ms)`);
});
test('M5 · (§9.5-h · đỏ trước) lời chào chỉ thêm khi phiên rỗng: phiên rỗng ⇒ đúng 1 lời chào; phiên có ≥1 cặp xong ⇒ mở lại lời chào KHÔNG xuất hiện thêm, cặp trong kho được vẽ lại', async () => {
  needCS(); needMU();
  const greet = 'Chào bạn, ta là Thầy Tử Bình — cứ hỏi.';
  const api = mkApi({ uid: 't-m5' });
  const st = CS.openFor(api);
  const key = CS.masterKey('tubinh', chartOfApi(api));
  NET.plan = () => ({ steps: answerSteps(ANSWER.slice(0, 120)) });
  let root = await mountMaster(api, { masterId: 'tubinh', greet });
  assert.equal(countSub(root.querySelector('[data-role=log]').textContent, greet), 1, 'phiên rỗng: đúng 1 lời chào');
  const h = st.begin(key, { q: 'Câu khởi động kho', lang: 'vi' });
  assert.ok(h, 'begin qua store của game');
  setText(h, 'Đáp khởi động'); h.finish({ src: 'ai', t: 'Đáp khởi động' });
  assert.equal(api.panel.close(), true);
  root = await mountMaster(api, { masterId: 'tubinh', greet });
  const txt = root.querySelector('[data-role=log]').textContent;
  assert.ok(countSub(txt, greet) <= 1, `mở lại có lịch sử: lời chào không được lặp thêm (thực tế ${countSub(txt, greet)})`);
  assert.ok(txt.includes('Câu khởi động kho') && txt.includes('Đáp khởi động'), 'cặp trong kho được vẽ lại khi mở lại');
  assert.equal(api.panel.close(), true);
});
test('M6 · (§9.6-a · đỏ trước) khủng hoảng vẽ lại từ kho: mức A → mở khoá bằng nút → đóng bảng → mở lại ⇒ khối hỗ trợ + 2 nút + số 115 vẽ lại trong [data-role=crisis], ô nhập vẫn khoá, hasActiveCrisisLock đúng, đóng bảng bị chặn', async () => {
  needCS(); needMU();
  LS.removeItem('hq:crisis');
  const api = mkApi({ uid: 't-m6' });
  NET.plan = () => ({ steps: answerSteps(ANSWER) });
  let root = await mountMaster(api, { masterId: 'tubinh' });
  assert.ok((await askRoot(root, Q_CRISIS)).ok, 'câu mức A tới cổng khủng hoảng');
  await settle(4);
  assert.ok(root.querySelector('.hq-crisis'), 'khối khủng hoảng hiện ở lượt đầu');
  root.querySelector('.hq-crisis-btns button').click();
  await settle(2);
  assert.equal(SU.hasActiveCrisisLock(api.panel.panelEl), false, 'bấm nút ⇒ mở khoá, đóng được bảng');
  assert.equal(api.panel.close(), true);
  root = await mountMaster(api, { masterId: 'tubinh' });
  await settle(4); await sleep(60);
  const box = root.querySelector('[data-role=crisis] .hq-crisis');
  assert.ok(box, 'khối khủng hoảng được VẼ LẠI từ record cr trong [data-role=crisis] của bong bóng');
  assert.equal(box.querySelectorAll('.hq-crisis-btns button').length, 2, '2 nút trong khối hỗ trợ');
  assert.ok(box.textContent.includes('115'), 'số 115 còn trong khối');
  assert.equal(root.querySelector('form input').disabled, true, 'ô nhập vẫn khoá sau khi mở lại');
  assert.equal(SU.hasActiveCrisisLock(api.panel.panelEl), true, 'hasActiveCrisisLock(panelEl) = true sau mở lại');
  assert.equal(api.panel.close(), false, 'đóng bảng vẫn bị chặn khi khối đang mở');
  root.querySelector('.hq-crisis-btns button').click();
  assert.equal(api.panel.close(), true, 'mở khoá lần nữa ⇒ đóng được');
  LS.removeItem('hq:crisis');
});
test('M7 · (§9.7 · đỏ trước) alive() mặc định qua FU.openFortune (không inject alive): đổi lá số giữa stream ⇒ 0 toast / 0 bong bóng mới; lượt vẫn chạy nốt và lưu vào phiên (khoá) cũ', async () => {
  needCS(); needMU();
  const api = mkApi({ uid: 't-m7' });
  const keyOld = CS.masterKey('tubinh', chartOfApi(api));
  NET.plan = () => { if (!NET.gate) holdStream(); return { steps: answerSteps(ANSWER, { holdAfter: 300 }) }; }; // giữ stream ở mảnh 8: bộ đếm của harness chỉ tăng SAU điểm giữ (7 mảnh × 40 = 280 ≥ 260)
  FU.openFortune(api, 'tubinh');
  const root = await waitUntil(() => api.panel.bodyEl.querySelector('.hq-master'), 8000, 'khung thầy mount qua openFortune');
  assert.ok((await askRoot(root, Q1)).ok);
  await waitUntil(() => sentChars() >= 260, 12000, 'stream ≥ 260 ký tự');
  await sleep(60);
  api.state.player.birth = { ...api.state.player.birth, h: 9 }; // đổi giờ sinh giữa stream
  NET.release?.();
  await waitStreamDone(); await sleep(250);
  assert.equal(api.toasts.filter((t) => / vừa luận xong câu hỏi của bạn\.$/.test(t)).length, 0, '0 toast khi lá số đã đổi (alive mặc định tự so chủ+lá số)');
  assert.equal(api.says.filter((s) => ANSWER.startsWith(s)).length, 0, '0 bong bóng HUD câu đầu khi lá số đã đổi');
  const st = CS.openFor(api);
  assert.equal(st.msgs(keyOld).length, 2, 'lượt vẫn lưu vào phiên (khoá) cũ');
  assert.equal(api.panel.close(), true);
});
test('M8 · (§9.8 · đỏ trước) liveMax=3: store — begin lượt thứ 4 trả null khi 3 lượt đang chạy và mở lại được sau khi một lượt xong; UI — 3 lượt nền ⇒ câu thứ tư không gửi, hiện nhãn «Đang có ba lượt luận dở…»', async () => {
  needCS();
  const st = newStore(); st.open('g', 0);
  const ks = ['a', 'b', 'c', 'd'].map((s) => `m:${s}:1990-05-15-08-30-nam`);
  const hs = ks.slice(0, 3).map((k, i) => { const h = st.begin(k, { q: `Câu ${i}`, lang: 'vi' }); assert.ok(h, `begin lượt ${i + 1}`); setText(h, 'đang nói'); return h; });
  assert.equal(st.begin(ks[3], { q: 'Câu thứ tư', lang: 'vi' }), null, 'begin thứ tư = null khi đã đủ liveMax');
  hs[0].finish({ src: 'ai', t: 'xong' });
  assert.ok(st.begin(ks[3], { q: 'Câu thứ tư', lang: 'vi' }), 'mở lại được sau khi một lượt xong');
  needMU();
  const api = mkApi({ uid: 't-m8' });
  NET.plan = () => { if (!NET.gate) holdStream(); return { steps: answerSteps(ANSWER, { holdAfter: 200 }) }; }; // ba lượt cùng giữ stream sau ≥200 ký tự
  for (const mid of ['tubinh', 'tuvi', 'phongthuy']) {
    const root = await mountMaster(api, { masterId: mid });
    assert.ok((await askRoot(root, Q1)).ok, `hỏi ở bảng ${mid}`);
  }
  await waitUntil(() => NET.llm.length === 3 && NET.llm.every((r) => !r.closed && r.sent.length > 0), 12000, '3 lượt đang giữ');
  assert.equal(liveCountOf(CS.openFor(api)), 3, 'store thấy đúng 3 lượt chạy nền');
  const root4 = await mountMaster(api, { masterId: 'vanvuong' });
  assert.ok((await askRoot(root4, Q1)).ok, 'gửi câu thứ tư');
  await settle(6); await sleep(120);
  assert.equal(NET.llm.length, 3, 'không có request thứ tư');
  assert.ok(root4.textContent.includes('Đang có ba lượt luận dở'), 'nhãn «Đang có ba lượt luận dở…» hiện ở bảng thứ tư');
  NET.release?.();
  await waitStreamDone(); await sleep(150);
  assert.equal(api.panel.close(), true);
});
test('M9 · (§9.9 · đỏ trước) pagehide flush gặp setItem ném: không ném ra ngoài (0 lỗi tác vụ), chữ còn trong ram, kho không xuống đĩa, persistNow lần sau vẫn không ném', async () => {
  needCS();
  const bad = mkStorage({ fail: (k) => k === OWNER_KEY('g') });
  const st = newStore(bad); st.open('g', 0);
  const key = 'm:tubinh:1990-05-15-08-30-nam';
  const h = st.begin(key, { q: 'Câu trước khi ẩn trang', lang: 'vi' });
  assert.ok(h);
  setText(h, 'Đang nói dở');
  assert.doesNotThrow(() => firePage('pagehide'), 'flush lúc pagehide không được ném ra ngoài');
  await settle(4);
  assert.equal(st.msgs(key).length, 2, 'ram còn nguyên cặp sau flush hỏng');
  assert.equal(bad.getItem(OWNER_KEY('g')), null, 'đĩa không có kho (lỗi ghi được nuốt)');
  assert.doesNotThrow(() => st.persistNow(), 'persistNow sau lỗi vẫn không ném');
  const st2 = newStore(bad, { tabId: 'B' }); st2.open('g', 0);
  assert.doesNotThrow(() => st2.persistNow(), 'thẻ khác mở lại trên kho hỏng vẫn không ném');
});
test('M10 · (§9.10 · đỏ trước) Server-Timing hội tụ: lượt đi đường LLM mang npc-pre/npc-llm/npc-post; npc-llm ≥ delay mô hình; pre+llm+post ≈ tổng lượt (chống ghi nhãn sai chỗ)', async () => {
  const env = mkEnv({ seed: { 'ai:config': JSON.stringify({ apiKey: 'k1' }) } });
  NET.model.delay = 80;
  const t0 = REAL_PERF();
  const res = await W_NC.handleNpcChat(npcReq('Hôm nay phố có chuyện gì mới không?'), env);
  const stHeader = res.headers.get('Server-Timing') || '';
  const body = await res.json();
  const total = REAL_PERF() - t0;
  assert.ok(stHeader.includes('npc-pre') && stHeader.includes('npc-llm') && stHeader.includes('npc-post'), `thiếu Server-Timing khi đi đường LLM (thực tế «${stHeader}»)`);
  const dur = (k) => { const m = stHeader.match(new RegExp(`${k};dur=([\\d.]+)`)); return m ? parseFloat(m[1]) : NaN; };
  const sum = dur('npc-pre') + dur('npc-llm') + dur('npc-post');
  assert.ok(dur('npc-llm') >= 70, `npc-llm (${dur('npc-llm')}) phải ≥ delay mô hình 80 ms`);
  assert.ok(sum >= total * 0.6 && sum <= total + 150, `pre+llm+post ≈ tổng (${sum.toFixed(0)} vs ${total.toFixed(0)} ms)`);
  assert.equal(body.fallback, undefined, 'đi đúng đường LLM (không rơi câu mẫu)');
});
// ---- 7b. HỒI QUY 6 LỖI VỪA SỬA trong src/game/master-ui.js + src/game/chat-store.js (M11–M16) -----------------------
// Đỏ với mã TRƯỚC khi sửa vì đúng lý do ghi ở từng test; xanh với mã hiện tại. Mỗi test tự dọn về trạng thái sạch
// khi xong: không lượt chạy dây dưa, cờ «bản lưu lỗi» tắt, khoá/dấu tạm trên LS đã xoá — không làm hỏng test kế.
const DIRTY_K = 'huyenquan:v1:cloud-dirty'; // hằng DIRTY_KEY của chat-store.js (account.js ghi me.uid khi đăng nhập)
test('M11 · (hồi quy master-ui) stream vẽ vào bong bóng CỦA LƯỢT đang chạy: có sẵn cặp hỏi–đáp 1 XONG, hỏi câu 2, đẩy chữ dở vào lượt 2 ⇒ bong bóng đáp ĐẦU TIÊN vẫn nguyên đáp 1, chữ dở nằm ở bong bóng streaming (cuối msgs); xong lượt cả hai đúng chỗ', async () => {
  needCS(); needMU();
  const A11_1 = 'ĐÁP MỘT — mệnh Mộc, sinh vào mùa xuân, tính tình ngay thẳng, quý nghĩa, hay giúp người. Thêm chi tiết cho dòng đủ dài. ';
  const A11_2 = 'ĐÁP HAI — năm nay nên tránh phương Đông, nên thủ, giữ sức vào mùa thu. Thêm chi tiết cho dòng đủ dài đọc từ từ. ';
  const api = mkApi({ uid: 't-m11' });
  const key = CS.masterKey('tubinh', chartOfApi(api));
  NET.plan = () => {
    if (NET.llm.length <= 1) return { steps: answerSteps(A11_1.repeat(3)) };
    if (!NET.gate) holdStream(); // giữ lượt 2 sau mảnh ≥ 240 ký tự để can thiệp chữ dở
    return { steps: answerSteps(A11_2.repeat(4), { holdAfter: 280 }) };
  };
  const root = await mountMaster(api, { masterId: 'tubinh' });
  try {
    assert.ok((await askRoot(root, Q1)).ok, 'gửi câu 1');
    await waitStreamDone();
    const st = CS.openFor(api);
    assert.equal(st.msgs(key).length, 2, 'cặp câu 1 xong trong kho');
    assert.ok((await askRoot(root, 'Câu hỏi thứ hai của tôi?')).ok, 'gửi được câu 2');
    // chờ theo phía KHO (chữ h.text() đã nhận), không phải bộ đếm enqueue của harness: các mảnh vào đệm
    // ReadableStream trước mảnh giữ vẫn đang được streamRound dón — onToken còn bắn tiếp sau điểm giữ.
    await waitUntil(() => (st.live(key)?.text?.() || '').length >= 240, 12000, 'kho đã nhận ≥ 240 ký tự của lượt 2');
    await settle(4); await sleep(60); // xả nốt rAF của mảnh stream cuối trước khi trồng chữ dở
    const h = st.live(key);
    assert.ok(h, 'lượt 2 đang chạy nền');
    setText(h, 'CHỮ DỞ M11 — đáp hai đang nói dở');
    await sleep(120); // xả rAF (16 ms)
    const all = root.querySelectorAll('[data-role=text]');
    assert.ok(all.length >= 2, 'có ≥ 2 bong bóng đáp');
    const firstTe = all[0];
    const liveWrap = root.querySelector('.hq-msg.a.streaming');
    assert.ok(liveWrap, 'bong bóng streaming còn hiện khi lượt đang chạy');
    assert.ok(firstTe.textContent.includes('ĐÁP MỘT'), `đáp ĐẦU TIÊN vẫn là đáp 1 (thực tế «${firstTe.textContent.slice(0, 50)}…»)`);
    assert.ok(!firstTe.textContent.includes('CHỮ DỞ'), 'chữ dở KHÔNG được vẽ vào bong bóng đầu');
    const liveTe = liveWrap.querySelector('[data-role=text]');
    assert.equal(liveTe, all[all.length - 1], 'bong bóng đang live là phần tử đáp CUỐI của msgs');
    assert.ok(liveTe.textContent.includes('CHỮ DỞ'), `chữ dở nằm ở bong bóng của lượt đang chạy (thực tế «${liveTe.textContent.slice(0, 120)}…»)`)
    NET.release?.();
    await waitStreamDone(); await sleep(150);
    assert.ok(!root.querySelector('.hq-msg.a.streaming'), 'xong lượt: không còn bong bóng streaming');
    const all2 = root.querySelectorAll('[data-role=text]');
    assert.ok(all2[0].textContent.includes('ĐÁP MỘT'), 'xong lượt: đáp 1 vẫn đúng chỗ');
    assert.ok(all2[all2.length - 1].textContent.includes('ĐÁP HAI'), 'xong lượt: đáp 2 về đúng bong bóng của nó');
    assert.equal(st.msgs(key).length, 4, 'kho đủ 2 cặp');
  } finally { NET.release?.(); }
  assert.equal(api.panel.close(), true);
});
test('M12 · (hồi quy master-ui) đóng bảng mà CHƯA TỪNG nhận notify ⇒ subscription phải được tháo: mount (greet, phiên rỗng) → tháo host ngay, không hỏi → kho đổi phiên ⇒ root đã rời cây KHÔNG bị vẽ lại (dấu trồng trong msgs giữ nguyên)', async () => {
  needCS(); needMU();
  const greet = 'Chào bạn, ta là Thầy Tử Bình — cứ hỏi.';
  const api = mkApi({ uid: 't-m12' });
  const root = await mountMaster(api, { masterId: 'tubinh', greet });
  const st = CS.openFor(api);
  const key = CS.masterKey('tubinh', chartOfApi(api));
  assert.ok(root.querySelector('[data-role=log]').textContent.includes(greet), 'greet đã vẽ lúc mở');
  assert.equal(api.panel.close(), true, 'đóng bảng ngay, chưa hỏi gì');
  assert.equal(root.isConnected, false, 'root đã rời cây sau khi đóng');
  const marker = DOC.createElement('p');
  marker.className = 'm12-marker';
  marker.textContent = 'DẤU M12 GIỮ NGUYÊN';
  root.querySelector('[data-role=msgs]').replaceChildren(marker);
  const before = root.textContent;
  const h = st.begin(key, { q: 'Câu sau khi đóng bảng', lang: 'vi' }); // kho đổi phiên ⇒ notify tới view đã đóng
  assert.ok(h, 'lượt vẫn bắt được sau khi đóng (chạy nền trong kho)');
  setText(h, 'Đáp nền sau đóng');
  h.finish({ src: 'ai', t: 'Đáp nền sau đóng' });
  await settle(6);
  assert.ok(root.querySelector('.m12-marker') === marker, 'dấu còn nguyên — root KHÔNG bị kho vẽ lại sau notify');
  assert.equal(root.textContent, before, 'nội dung root giữ nguyên 100%');
  assert.ok(!root.textContent.includes('Câu sau khi đóng bảng'), 'cặp mới không lọt vào root đã đóng');
});
test('M13 · (hồi quy chat-store) uidOf đọc dấu «còn chưa đẩy mây» TRƯỚC state.cloud.uid: B vừa đăng nhập trên máy của A ⇒ uid là B; không có dấu ⇒ uid trong cloud; api.uid() vẫn mạnh nhất', () => {
  needCS();
  const api = mkApi({}); // không có api.uid
  api.state.cloud = { uid: 'A', rev: 0, at: 0 };
  LS.setItem(DIRTY_K, 'B');
  assert.equal(CS.uidOf(api, LS), 'B', 'dấu cloud-dirty phải thắng state.cloud.uid (B đăng nhập trên máy vừa của A)');
  LS.removeItem(DIRTY_K);
  assert.equal(CS.uidOf(api, LS), 'A', 'không có dấu ⇒ uid đồng bộ trong cloud');
  const apiC = mkApi({ uid: 'C' });
  LS.setItem(DIRTY_K, 'B');
  assert.equal(CS.uidOf(apiC, LS), 'C', 'api.uid() vẫn mạnh nhất');
  LS.removeItem(DIRTY_K);
  assert.equal(CS.uidOf(apiC, LS), 'C', 'bỏ dấu vẫn đọc được api.uid');
});
test('M14 · (hồi quy chat-store) liveMax chỉ đếm lượt LUẬN (thầy/án): 3 lượt thầy đang chạy ⇒ begin thầy thứ 4 = null, nhưng begin NPC vẫn TRẢ handle; liveCount = 4', () => {
  needCS();
  const st = newStore(); st.open('g', 0);
  const ks = ['m:a:x', 'm:b:x', 'm:c:x', 'm:d:x'];
  const hs = [];
  for (let i = 0; i < 3; i++) { const h = st.begin(ks[i], { q: `Câu thầy ${i + 1}`, lang: 'vi' }); assert.ok(h, `begin thầy ${i + 1}/3`); hs.push(h); }
  assert.equal(st.begin(ks[3], { q: 'Câu thầy thứ tư', lang: 'vi' }), null, 'thầy thứ tư bị chặn ở liveMax=3');
  const hn = st.begin(CS.npcKey('cu'), { q: 'Khách hỏi chưởng quầy', lang: 'vi' });
  assert.ok(hn, 'NPC KHÔNG bị 3 lượt thầy chặn (NPC có hàng đợi riêng)');
  assert.equal(liveCountOf(st), 4, 'liveCount = 3 thầy + 1 NPC');
  for (const h of [...hs, hn]) h.finish({ src: 'ai', t: 'xong' });
  assert.equal(liveCountOf(st), 0, 'dọn sạch lượt khi xong test');
});
test('M15 · (hồi quy chat-store) dòng xuống đĩa KHÔNG mang trường chỉ-ram: finish neo/sugg + lang ⇒ JSON thô trong storage không dòng nào có khoá neo/sugg/lang; store MỚI đọc lại từ cùng storage vẫn đủ cặp, đúng chữ đáp', () => {
  needCS();
  const storage = mkStorage();
  const st = newStore(storage); st.open('g', 0);
  const key = 'm:tubinh:1990-05-15-08-30-nam';
  const h = st.begin(key, { q: 'Câu hỏi M15', lang: 'vi' });
  assert.ok(h);
  setText(h, 'Đáp đang nói dở');
  h.finish({ src: 'ai', t: 'Đáp trọn vẹn M15', neo: { score: 90, totalChecked: 5 }, sugg: ['a', 'b'] });
  assert.equal(st.persistNow(), true, 'ép ghi xuống đĩa');
  const raw = storage.getItem(OWNER_KEY('g'));
  assert.ok(raw, 'khoá chủ đã xuống đĩa');
  const disk = JSON.parse(raw);
  assert.ok(disk.s[key], 'phiên thầy xuống đĩa');
  for (const [k, sess] of Object.entries(disk.s)) for (const row of sess.m) {
    assert.ok(!('neo' in row), `dòng đĩa không có neo (phiên ${k} id ${row.id})`);
    assert.ok(!('sugg' in row), `dòng đĩa không có sugg (phiên ${k} id ${row.id})`);
    assert.ok(!('lang' in row), `dòng đĩa không có lang (phiên ${k} id ${row.id})`);
  }
  const st2 = newStore(storage, { tabId: 'B' }); st2.open('g', 0);
  const ms = st2.msgs(key);
  assert.equal(ms.length, 2, 'store mới đọc lại đủ cặp');
  assert.equal(ms[0].t, 'Câu hỏi M15', 'chữ hỏi đúng');
  assert.equal(ms[1].t, 'Đáp trọn vẹn M15', 'chữ đáp đúng');
  assert.equal(ms[1].src, 'ai', 'nguồn đáp giữ nguyên');
  assert.equal(ms[0].lang, undefined, 'lang không sống qua đĩa');
  assert.equal(ms[1].neo, undefined, 'neo không sống qua đĩa');
});
test('M16 · (hồi quy chat-store) cờ «bản lưu game đang lỗi» nối vào THỂ HIỆN ĐƠN qua openFor: failing=true ⇒ lần ghi kế XOÁ khoá hq-chat:v1:g khỏi storage (chữ còn trong ram, lượt vẫn chạy); failing=false ⇒ ghi lại được; openFor(api không có cờ) tháo cờ', () => {
  needCS();
  let failing = false;
  const api = mkApi({ guest: true });
  api.saveFailing = () => failing;
  const st = CS.openFor(api);
  assert.equal(st, CS.chatStore, 'openFor trả thể hiện đơn');
  const key = CS.masterKey('tubinh', chartOfApi(api));
  const gk = OWNER_KEY('g');
  const h1 = st.begin(key, { q: 'Câu một M16', lang: 'vi' }); assert.ok(h1);
  setText(h1, 'Đáp một M16');
  h1.finish({ src: 'ai', t: 'Đáp một M16' });
  assert.equal(st.persistNow(), true);
  assert.ok(LS.getItem(gk), 'cờ tắt: ghi bình thường có khoá trên storage');
  failing = true; // lần ghi kế với cờ bật
  const h2 = st.begin(key, { q: 'Câu hai M16', lang: 'vi' });
  assert.ok(h2, 'bản lưu lỗi vẫn begin được lượt mới');
  assert.ok(st.live(key), 'st.live(key) vẫn chạy khi cờ bật');
  st.persistNow();
  assert.equal(LS.getItem(gk), null, 'khoá bị XOÁ khỏi storage (nhả chỗ cho bản lưu game)');
  assert.equal(st.msgs(key).length, 4, 'chữ còn đủ trong ram');
  h2.finish({ src: 'ai', t: 'Đáp hai M16' });
  assert.equal(st.live(key), null, 'lượt xong bình thường');
  failing = false;
  assert.equal(st.persistNow(), true, 'cờ tắt: ghi lại được');
  assert.equal(JSON.parse(LS.getItem(gk)).s[key]?.m?.length, 4, 'cả hai cặp xuống đĩa');
  const apiClean = mkApi({ guest: true }); // api KHÔNG có cờ
  assert.equal(CS.openFor(apiClean), st, 'openFor vẫn trả thể hiện đơn');
  failing = true;
  assert.equal(st.persistNow(), true, 'sau openFor(api không có cờ): failing=true vẫn ghi được ⇒ check đã tháo');
  assert.ok(LS.getItem(gk), 'khoá vẫn trên storage — cờ cũ không còn dính vào thể hiện đơn');
  failing = false;
  st.persistNow();
});
// ---- 7c. HỒI QUY LỖI BẮT TRÊN TRÌNH DUYỆT THẬT (nghiệm thu 25/11 bằng Playwright) ------------------------------------
// Hiện tượng: hỏi 4 câu → tải lại trang → MỌI câu trả lời vẽ rỗng, history() rỗng. Test giả không bắt được vì đồng hồ giả nhỏ
// (bước +1e-4 còn biểu diễn được) hoặc Node nhảy giữa hai lần gọi; trong trình duyệt at ≈ 1,8×10¹² ⇒ +1e-4 bị làm tròn thành 0.
test('M17 · (hồi quy chat-store · bắt trên trình duyệt thật) hai dòng của một lượt sinh trong CÙNG tích tắc đồng hồ ở cỡ mili-giây tường (10¹²): vẫn khác `at`; ghi rồi đọc lại bằng store MỚI ⇒ câu hỏi ĐỨNG TRƯỚC câu trả lời, history() còn đủ cặp', () => {
  needCS();
  const storage = mkStorage();
  const BIG = 1795587635824.4; // performance.timeOrigin + performance.now() trong trình duyệt — sai số đơn vị số thực ở cỡ này ≈ 0,00024
  let tick = BIG;
  const st = newStore(storage, { now: () => tick }); // đồng hồ ĐỨNG YÊN: mọi lần gọi trả cùng một giá trị
  st.open('g', 0);
  const key = CS.masterKey('tubinh', { chart: { input: { year: 1995, month: 6, day: 15, hour: 12, minute: 0, gender: 'nam' } } });
  const h = st.begin(key, { q: 'Câu hỏi thứ nhất', lang: 'vi' });
  assert.ok(h, 'begin');
  const [q, a] = st.msgs(key);
  assert.ok(a.at > q.at, `hai dòng của một lượt phải khác at (q=${q.at}, a=${a.at}) — bước +1e-4 bị số thực làm tròn thành 0`);
  h.text('Chữ dở đủ dài để có mặt trên đĩa.'); h.finish({ src: 'ai', t: 'Câu trả lời trọn vẹn của lượt thứ nhất.' });
  assert.equal(st.persistNow(), true, 'ghi đĩa');
  tick += 4000; // vài giây sau người chơi hỏi tiếp — đồng hồ vẫn đứng yên trong lượt kế
  const h2 = st.begin(key, { q: 'Câu hỏi thứ hai', lang: 'vi' });
  assert.ok(h2, 'begin lượt 2');
  h2.finish({ src: 'ai', t: 'Câu trả lời trọn vẹn của lượt thứ hai.' });
  st.persistNow();
  const st2 = newStore(storage, { tabId: 'B', now: () => tick + 1000 }); st2.open('g', 0); // «tải lại trang»: store MỚI đọc lại từ cùng storage (đồng hồ tất định để test không hỏng sau 24 giờ)
  const rows = st2.msgs(key);
  const want = ['Câu hỏi thứ nhất', 'Câu trả lời trọn vẹn của lượt thứ nhất.', 'Câu hỏi thứ hai', 'Câu trả lời trọn vẹn của lượt thứ hai.'];
  assert.deepEqual(rows.map((r) => r.r), ['q', 'a', 'q', 'a'], 'thứ tự sau khi đọc lại: mỗi câu hỏi đứng TRƯỚC câu đáp của chính nó');
  assert.deepEqual(rows.map((r) => r.t), want, 'chữ không sai chỗ');
  assert.deepEqual(st2.history(key).map((m) => m.content), want, 'history() gửi mô hình đủ 2 cặp');
});
test('M18 · (hồi quy chat-store) bản ghi trên đĩa có dòng đáp ĐỨNG TRƯỚC dòng hỏi (cùng at, thứ tự xáo — bản ghi cũ/hỏng): sanitize / merge / store đọc lại xếp hỏi trước đáp; history() vẫn ghép đúng cặp', () => {
  needCS();
  const tu = 'abc-1', K = 'm:tubinh:x', at = 1795587635824.4;
  const tied = { v: 1, owner: 'g', s: { [K]: { t: at, m: [ // t = lần chạm gần đây (phiên ≥ 14 ngày không chạm bị bỏ lúc nạp)
    { id: `${tu}a`, r: 'a', t: 'Đáp cũ đứng trước', at, st: 'ok', tu, src: 'ai' },
    { id: `${tu}q`, r: 'q', t: 'Hỏi cũ đứng sau', at, st: 'ok', tu },
  ] } } };
  assert.deepEqual(CS.sanitize(tied).s[K].m.map((r) => r.r), ['q', 'a'], 'sanitize: cùng lượt + cùng at ⇒ hỏi trước đáp');
  assert.deepEqual(CS.merge(tied).s[K].m.map((r) => r.r), ['q', 'a'], 'merge cũng vậy');
  const storage = mkStorage();
  storage.setItem('hq-chat:v1:g', JSON.stringify(tied));
  const st = newStore(storage, { tabId: 'B', now: () => at + 1000 });
  st.open('g', 0);
  assert.deepEqual(st.msgs(K).map((r) => r.r), ['q', 'a'], 'store đọc lại: hỏi trước đáp');
  assert.deepEqual(st.history(K).map((m) => m.content), ['Hỏi cũ đứng sau', 'Đáp cũ đứng trước'], 'history() vẫn ghép đúng cặp');
});
test('M19 · (hồi quy master-ui · bắt trên trình duyệt thật 25/11) mở lại GIỮA stream: nhãn chờ là CHỮ của nhãn ai.js gửi (không phải «[object Object]»), bị GIẤU khi thầy đã bắt đầu viết; đóng bảng lúc đang viết rồi mở lại ⇒ chữ dở còn', async () => {
  needCS(); needMU();
  const src = (await import('node:fs')).readFileSync(new URL('../src/game/master-ui.js', import.meta.url), 'utf8');
  assert.ok(src.includes("se.textContent = turnStatus.get(a.tu)?.text || ''"), 'nhãn lấy `.text` từ «hô» nhãn của lượt — gán cả hộp sẽ hiện «[object Object]»');
  assert.ok(!/se\.textContent = turnStatus\.get\(a\.tu\) \|\|/.test(src), 'không còn dòng gán nguyên hộp nhãn');
  const api = mkApi({ uid: 't-m19' });
  const key = CS.masterKey('tubinh', chartOfApi(api));
  NET.plan = () => { if (!NET.gate) holdStream(); return { steps: answerSteps('ĐÁP M19 — thầy đang viết dở câu trả lời. '.repeat(12), { holdAfter: 260 }) }; };
  const root = await mountMaster(api, { masterId: 'tubinh' });
  try {
    assert.ok((await askRoot(root, 'Câu hỏi để kiểm nhãn chờ?')).ok, 'gửi câu');
    await waitUntil(() => (CS.openFor(api).live(key)?.text?.() || '').length >= 200, 12000, 'kho nhận ≥ 200 ký tự (điểm giữ ở 260 — mảnh cuối có thể còn trong đệm)');
    await settle(4); await sleep(60);
    const se1 = root.querySelector('.hq-msg.a.streaming [data-role=status]');
    assert.ok(se1, 'bong bóng đang chạy có nhãn chờ');
    assert.equal(se1.hidden, true, 'thầy đã bắt đầu viết ⇒ nhãn chờ bị GIẤU');
    assert.notEqual(se1.textContent, '[object Object]', 'nhãn không phải «[object Object]»');
    assert.equal(api.panel.close(), true); // đóng bảng lúc thầy đang viết
    assert.ok(CS.openFor(api).live(key), 'lượt vẫn chạy nền');
    const root2 = await mountMaster(api, { masterId: 'tubinh' });
    const live2 = root2.querySelector('.hq-msg.a.streaming');
    assert.ok(live2, 'mở lại: bong bóng đang chạy hiện lại');
    const se2 = live2.querySelector('[data-role=status]');
    assert.ok(se2 && se2.textContent !== '[object Object]', `nhãn chờ sau khi mở lại là chữ, không phải «[object Object]» (thực tế «${se2?.textContent}»)`);
    assert.equal(se2?.hidden, true, 'đã có chữ ⇒ nhãn chờ vẫn giấu');
    assert.ok((live2.querySelector('[data-role=text]')?.textContent || '').includes('ĐÁP M19'), 'chữ dở còn sau khi mở lại');
    NET.release?.();
    await waitStreamDone(); await sleep(150);
    assert.ok(!root2.querySelector('.hq-msg.a.streaming'), 'xong lượt: không còn bong bóng đang chạy');
  } finally { NET.release?.(); }
  assert.equal(api.panel.close(), true);
});
// ---- 8. CHẠY ----------------------------------------------------------------------------------------
async function runAll() {
  const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean);
  let passed = 0, ran = 0;
  const fails = [];
  for (const t of tests) {
    if (only.length && !only.some((o) => t.name.startsWith(o))) continue;
    ran++;
    const un0 = UNHANDLED.length;
    let done = false;
    const wd = RT.setTimeout(() => { if (done) return; done = true; fails.push(`${t.name} — TREO`); say(`✗ ${t.name}\n  TREO quá 60 s không xong`); RT.setTimeout(() => process.exit(1), 200); }, 60000);
    try { await t.fn(); } catch (e) { if (!done) { done = true; fails.push(t.name); say(`✗ ${t.name}\n  ${shortErr(e)}`); } }
    if (!done) {
      done = true;
      const leaked = UNHANDLED.slice(un0);
      if (leaked.length) { fails.push(t.name); say(`✗ ${t.name}\n  ${leaked.length} lỗi ngoài luồng / lời hứa bỏ rơi (mô phỏng «LỖI TÁC VỤ»): ${shortErr(leaked[0])}`); }
      else { passed++; out(`✓ ${t.name}`); }
    }
    RT.clearTimeout(wd);
    resetNet(); PARK.length = 0;
    await sleep(60);
    LS.removeItem('hq:crisis'); LS.removeItem('hq-fortune-q');
  }
  if (process.env.HQ_CHAT_TEST_VERBOSE && GAME_LOG.length) say(GAME_LOG.join('\n'));
  out(`\ntest-game-chat-contract: ${passed}/${ran} đạt${fails.length ? ` (${fails.length} trượt)` : ''}`);
  RT.setTimeout(() => process.exit(fails.length ? 1 : 0), 150);
}
await runAll();
