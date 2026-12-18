// ============================================================================
//  TEST SUITE: HÀNH TRÌNH LIÊN HOÀN — VÒNG ĐỜI 3D/GPU, WAI-ARIA, CRISIS & ARIA-LIVE
//  Chạy: node scripts/test-saga-world-ui.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

import * as S from '../src/game/state.js';
import { setCrisisFlag, crisisActive } from '../src/engine/crisis.js';
import { markSagaInspected, setSagaFlag } from '../src/game/saga-state.js';
import { activateQuestIfNeeded, buildEvalContext } from '../src/game/saga-core.js';
import { createSagaWorld, releaseRig } from '../src/game/saga-world.js';
import { createSagaUI, hasActiveCrisisLock, isEditableTarget } from '../src/game/saga-ui.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const NOW = new Date('2026-11-23T10:30:00');
const TODAY = S.todayStr(NOW);

let passed = 0;
let failed = 0;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ============================================================================
//  DOM giả tối giản chuẩn sự kiện Capture / Bubble & bộ chọn CSS cơ bản cho Node
// ============================================================================

const toKebab = (k) => String(k).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
const toCamel = (k) => String(k).replace(/-([a-z])/g, (_, c) => c.toUpperCase());

function matchesSimpleToken(el, token) {
  if (!el || el.nodeType !== 1) return false;
  let rest = token.trim();
  if (!rest) return false;

  const notMatches = [...rest.matchAll(/:not\(([^)]+)\)/g)];
  for (const m of notMatches) {
    if (matchesSimpleToken(el, m[1])) return false;
    rest = rest.replace(m[0], '');
  }

  const attrMatches = [...rest.matchAll(/\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]/g)];
  for (const m of attrMatches) {
    const attrName = m[1];
    const attrVal = m[2];
    if (!el.hasAttribute(attrName)) return false;
    if (attrVal !== undefined && el.getAttribute(attrName) !== attrVal) return false;
    rest = rest.replace(m[0], '');
  }

  const idMatch = rest.match(/#([a-zA-Z0-9_-]+)/);
  if (idMatch) {
    if (el.id !== idMatch[1]) return false;
    rest = rest.replace(idMatch[0], '');
  }

  const classMatches = [...rest.matchAll(/\.([a-zA-Z0-9_-]+)/g)];
  for (const m of classMatches) {
    if (!el.classList.contains(m[1])) return false;
    rest = rest.replace(m[0], '');
  }

  const tag = rest.trim();
  if (tag && tag !== '*' && el.tagName !== tag.toUpperCase()) return false;
  return true;
}

function matchesSelectorChain(el, selector) {
  const parts = selector.trim().split(/\s+/);
  let cur = el;
  for (let i = parts.length - 1; i >= 0; i--) {
    if (!cur) return false;
    if (i === parts.length - 1) {
      if (!matchesSimpleToken(cur, parts[i])) return false;
      cur = cur.parentNode;
    } else {
      while (cur && cur.nodeType === 1 && !matchesSimpleToken(cur, parts[i])) {
        cur = cur.parentNode;
      }
      if (!cur || cur.nodeType !== 1) return false;
      cur = cur.parentNode;
    }
  }
  return true;
}

class MockNode {
  constructor(ownerDocument) {
    this.ownerDocument = ownerDocument;
    this.parentNode = null;
    this.children = [];
    this._listeners = [];
  }
  get childNodes() { return this.children; }
  appendChild(child) {
    if (!child) return child;
    if (child.parentNode) child.remove();
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  append(...nodes) {
    for (const n of nodes) {
      if (n == null) continue;
      if (typeof n === 'string') {
        const tn = this.ownerDocument.createTextNode(n);
        this.appendChild(tn);
      } else {
        this.appendChild(n);
      }
    }
  }
  replaceChildren(...nodes) {
    for (const c of [...this.children]) c.parentNode = null;
    this.children = [];
    this.append(...nodes);
  }
  remove() {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx >= 0) this.parentNode.children.splice(idx, 1);
    this.parentNode = null;
  }
  contains(other) {
    for (let cur = other; cur; cur = cur.parentNode) {
      if (cur === this) return true;
    }
    return false;
  }
  addEventListener(type, fn, opts = false) {
    const capture = typeof opts === 'boolean' ? opts : Boolean(opts?.capture);
    this._listeners.push({ type, fn, capture });
  }
  removeEventListener(type, fn, opts = false) {
    const capture = typeof opts === 'boolean' ? opts : Boolean(opts?.capture);
    this._listeners = this._listeners.filter((l) => !(l.type === type && l.fn === fn && l.capture === capture));
  }
  dispatchEvent(rawEvt) {
    const evt = rawEvt;
    evt.target = evt.target || this;
    if (evt.defaultPrevented === undefined) evt.defaultPrevented = false;
    let stopped = false;
    let immediateStopped = false;
    evt.preventDefault = () => { evt.defaultPrevented = true; };
    evt.stopPropagation = () => { stopped = true; };
    evt.stopImmediatePropagation = () => { stopped = true; immediateStopped = true; };

    const chain = [];
    for (let cur = this.parentNode; cur; cur = cur.parentNode) chain.unshift(cur);
    if (this.ownerDocument && chain[0] !== this.ownerDocument && this !== this.ownerDocument) {
      chain.unshift(this.ownerDocument);
    }

    // Pha Capture
    for (const anc of chain) {
      if (stopped) break;
      evt.currentTarget = anc;
      for (const l of [...anc._listeners]) {
        if (l.type === evt.type && l.capture) {
          l.fn(evt);
          if (immediateStopped) break;
        }
      }
    }

    // Pha Target
    if (!stopped) {
      evt.currentTarget = this;
      for (const l of [...this._listeners]) {
        if (l.type === evt.type) {
          l.fn(evt);
          if (immediateStopped) break;
        }
      }
    }

    // Pha Bubble
    if (!stopped && evt.bubbles !== false) {
      for (let i = chain.length - 1; i >= 0; i--) {
        if (stopped) break;
        const anc = chain[i];
        evt.currentTarget = anc;
        for (const l of [...anc._listeners]) {
          if (l.type === evt.type && !l.capture) {
            l.fn(evt);
            if (immediateStopped) break;
          }
        }
      }
    }
    return !evt.defaultPrevented;
  }
}

class MockElement extends MockNode {
  constructor(tag, ownerDocument) {
    super(ownerDocument);
    this.nodeType = 1;
    this.tagName = String(tag).toUpperCase();
    this._attrs = new Map();
    this._classes = new Set();
    this._text = '';
    this._onTextWrite = null;
    this.style = {};
    this.onclick = null;
    this.value = '';
    this.maxLength = 524288;
    this.placeholder = '';
    this.open = false;
    this.isContentEditable = false;

    const self = this;
    this.classList = {
      add: (...cs) => cs.forEach((c) => c && self._classes.add(c)),
      remove: (...cs) => cs.forEach((c) => self._classes.delete(c)),
      contains: (c) => self._classes.has(c),
      toggle: (c, force) => {
        const on = force === undefined ? !self._classes.has(c) : Boolean(force);
        if (on) self._classes.add(c);
        else self._classes.delete(c);
        return on;
      },
    };
    this.dataset = new Proxy({}, {
      get: (_, prop) => self._attrs.get(`data-${toKebab(String(prop))}`),
      set: (_, prop, val) => { self.setAttribute(`data-${toKebab(String(prop))}`, String(val)); return true; },
      deleteProperty: (_, prop) => { self.removeAttribute(`data-${toKebab(String(prop))}`); return true; },
    });
  }
  get id() { return this._attrs.get('id') || ''; }
  set id(v) { if (v) this._attrs.set('id', String(v)); else this._attrs.delete('id'); }
  get className() { return [...this._classes].join(' '); }
  set className(v) {
    this._classes.clear();
    String(v || '').split(/\s+/).filter(Boolean).forEach((c) => this._classes.add(c));
  }
  get hidden() { return this._attrs.has('hidden'); }
  set hidden(v) { if (v) this._attrs.set('hidden', ''); else this._attrs.delete('hidden'); }
  get disabled() { return this._attrs.has('disabled'); }
  set disabled(v) { if (v) this._attrs.set('disabled', ''); else this._attrs.delete('disabled'); }
  get tabIndex() { return Number(this._attrs.get('tabindex') ?? 0); }
  set tabIndex(v) { this._attrs.set('tabindex', String(v)); }
  get type() { return this._attrs.get('type') || ''; }
  set type(v) { this._attrs.set('type', String(v)); }
  get textContent() {
    if (this.children.length === 0) return this._text;
    return this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    for (const c of [...this.children]) c.parentNode = null;
    this.children = [];
    this._text = String(v ?? '');
    if (typeof this._onTextWrite === 'function') this._onTextWrite(this._text);
  }
  setAttribute(k, v) {
    const name = String(k).toLowerCase();
    this._attrs.set(name, String(v));
    if (name === 'class') this.className = v;
  }
  getAttribute(k) {
    const name = String(k).toLowerCase();
    if (name === 'class') return this.className || null;
    return this._attrs.has(name) ? this._attrs.get(name) : null;
  }
  hasAttribute(k) { return this._attrs.has(String(k).toLowerCase()); }
  removeAttribute(k) { this._attrs.delete(String(k).toLowerCase()); }
  focus() { if (this.ownerDocument) this.ownerDocument.activeElement = this; }
  closest(sel) {
    for (let cur = this; cur && cur.nodeType === 1; cur = cur.parentNode) {
      if (sel.split(',').some((s) => matchesSelectorChain(cur, s))) return cur;
    }
    return null;
  }
  querySelectorAll(sel) {
    const out = [];
    const groups = sel.split(',').map((s) => s.trim()).filter(Boolean);
    const visit = (node) => {
      for (const ch of node.children || []) {
        if (ch.nodeType === 1) {
          if (groups.some((g) => matchesSelectorChain(ch, g))) out.push(ch);
          visit(ch);
        }
      }
    };
    visit(this);
    return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  click() {
    if (this.disabled) return;
    const ok = this.dispatchEvent({ type: 'click', bubbles: true });
    if (ok && typeof this.onclick === 'function') this.onclick({ type: 'click', target: this, currentTarget: this, preventDefault: () => {} });
  }
}

function createDomHarness() {
  const doc = new MockNode(null);
  doc.ownerDocument = doc;
  doc.activeElement = null;
  doc.createElement = (tag) => new MockElement(tag, doc);
  doc.createTextNode = (txt) => ({ nodeType: 3, _text: String(txt ?? ''), get textContent() { return this._text; }, set textContent(v) { this._text = String(v ?? ''); }, parentNode: null, remove() {} });
  doc.body = doc.createElement('body');
  doc.appendChild(doc.body);
  doc.querySelectorAll = (sel) => doc.body.querySelectorAll(sel);
  doc.querySelector = (sel) => doc.body.querySelector(sel);
  doc.getElementById = (id) => doc.body.querySelector(`#${id}`);

  const hqRoot = doc.createElement('div');
  hqRoot.className = 'hq-root';
  const gameEl = doc.createElement('section');
  gameEl.id = 'hq-game';
  gameEl.className = 'hq-game';
  const stageEl = doc.createElement('div');
  stageEl.className = 'hq-stage';
  const labelsEl = doc.createElement('div');
  labelsEl.className = 'hq-labels';
  stageEl.appendChild(labelsEl);

  const dockEl = doc.createElement('nav');
  dockEl.className = 'hq-dock hq-fan';
  const tasksBtn = doc.createElement('button');
  tasksBtn.id = 'hq-tasks-btn';
  tasksBtn.className = 'hq-dbtn';
  dockEl.appendChild(tasksBtn);

  const panelEl = doc.createElement('div');
  panelEl.id = 'hq-panel';
  panelEl.hidden = true;
  const panelCard = doc.createElement('div');
  panelCard.className = 'hq-panel-card';
  const panelTitle = doc.createElement('h2');
  const panelCloseBtn = doc.createElement('button');
  panelCloseBtn.id = 'hq-panel-close';
  panelCloseBtn.textContent = 'Đóng';
  const panelBody = doc.createElement('div');
  panelBody.className = 'hq-panel-body';
  panelCard.append(panelTitle, panelCloseBtn, panelBody);
  panelEl.appendChild(panelCard);

  gameEl.append(stageEl, dockEl, panelEl);
  hqRoot.appendChild(gameEl);
  doc.body.appendChild(hqRoot);

  const closeCallbacks = new WeakMap();
  let panelCloseCount = 0;

  const api = {
    state: S.createState(NOW),
    save: () => true,
    after: () => {},
    toast: () => {},
    goTo: () => {},
    rideTo: () => true,
    onClose: (bodyNode, cb) => closeCallbacks.set(bodyNode, cb),
    panel: {
      open({ title, body }) {
        panelTitle.textContent = title || '';
        panelBody.replaceChildren(body);
        panelEl.hidden = false;
      },
      close() {
        panelCloseCount += 1;
        const curBody = panelBody.children[0];
        panelEl.hidden = true;
        panelBody.replaceChildren();
        if (curBody && closeCallbacks.has(curBody)) closeCallbacks.get(curBody)();
      },
    },
  };

  panelCloseBtn.onclick = () => api.panel.close();
  panelEl.addEventListener('click', (e) => {
    if (e.target === panelEl) api.panel.close();
  });

  return {
    doc,
    hqRoot,
    gameEl,
    stageEl,
    labelsEl,
    tasksBtn,
    panelEl,
    panelCard,
    panelCloseBtn,
    panelBody,
    api,
    get panelCloseCount() { return panelCloseCount; },
  };
}

// ============================================================================
//  1. Quét tĩnh mã nguồn saga-*.js: 0 PointLight, 0 LatheGeometry/ShaderMaterial, 0 SkeletonUtils.clone rò rỉ
// ============================================================================

test('Static scan saga-*.js: 0 PointLight, 0 LatheGeometry, 0 ShaderMaterial & 0 un-disposed SkeletonUtils.clone', () => {
  const sagaFiles = fs.readdirSync(path.join(ROOT, 'src/game'))
    .filter((f) => /^saga-.*\.js$/.test(f))
    .sort();
  assert.equal(sagaFiles.length, 6, 'Đủ 6 tệp JS saga-* trong src/game/');

  for (const file of sagaFiles) {
    const raw = fs.readFileSync(path.join(ROOT, 'src/game', file), 'utf8');
    const code = raw
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');

    assert.equal(/\bPointLight\b/.test(code), false, `${file}: cấm tạo THREE.PointLight động`);
    assert.equal(/\bLatheGeometry\b/.test(code), false, `${file}: cấm dùng khối nguyên thủy LatheGeometry`);
    assert.equal(/\bShaderMaterial\b/.test(code), false, `${file}: cấm biên dịch ShaderMaterial giữa khung hình`);

    const cloneHits = [...code.matchAll(/SkeletonUtils\.clone\s*\(/g)].length;
    if (cloneHits > 0) {
      assert.ok(/\.skeleton\??\.dispose\??\.\(\)/.test(code), `${file}: mọi SkeletonUtils.clone bắt buộc có skeleton.dispose()`);
    } else {
      assert.equal(cloneHits, 0);
    }
  }

  const worldSrc = fs.readFileSync(path.join(ROOT, 'src/game/saga-world.js'), 'utf8');
  const worldCode = worldSrc
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  assert.ok(/sk\.dispose\?\.\(\)/.test(worldSrc), 'releaseRig trong saga-world.js bắt buộc gọi sk.dispose()');
  assert.equal(/\.glb['"`]/i.test(worldCode), false, 'saga-world.js tuyệt đối không được truyền hậu tố .glb vào loadModel / PROP_NODE_NAMES');
  const loadModelArgs = [...worldCode.matchAll(/(?:loadModel|loadFixtureFn)\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/g)].map((m) => m[1]);
  assert.ok(loadModelArgs.includes('estate-fixtures'), 'saga-world.js phải gọi loadModel với ID thuần không .glb (estate-fixtures)');
  for (const id of loadModelArgs) {
    assert.equal(id.endsWith('.glb'), false, `loadModel('${id}') không được chứa đuôi .glb`);
  }
});

// ============================================================================
//  2. 25 chu kỳ enter/leave (<80m / >100m) + pause() -> resume() -> dispose() 0 rò rỉ GPU
// ============================================================================

test('25-cycle enter/leave + pause() -> resume() -> dispose(): 0 rò rỉ Skeleton/Geometry/Material/Spot/Timer', async () => {
  const memStore = new Map();
  globalThis.localStorage = {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => memStore.set(k, String(v)),
    removeItem: (k) => memStore.delete(k),
  };
  const resetCrisis = () => { memStore.clear(); setCrisisFlag('A', -100_000_000); memStore.clear(); };
  resetCrisis();

  const dom = createDomHarness();
  globalThis.document = dom.doc;

  const scene = new THREE.Scene();
  let createdSkeletons = 0;
  let disposedSkeletons = 0;
  let createdRigGeos = 0;
  let disposedRigGeos = 0;
  let createdRigMats = 0;
  let disposedRigMats = 0;
  let trimCacheCalls = 0;
  const hermitClips = [];

  const mockRenderer = {
    trimCache: () => { trimCacheCalls += 1; },
    playHermitClip: (idx, clip) => { hermitClips.push({ idx, clip }); },
    registerExtraActors: () => () => {},
  };

  function trackedCreateCharacter(T, spec) {
    const group = new T.Group();
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 0.2, 0, 0, 0, 1.7, 0]), 3));
    geo.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 4));
    geo.setAttribute('skinWeight', new T.BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
    const origGeoDispose = geo.dispose.bind(geo);
    createdRigGeos += 1;
    let geoDisposed = false;
    geo.dispose = () => { if (!geoDisposed) { geoDisposed = true; disposedRigGeos += 1; } origGeoDispose(); };

    const mat = new T.MeshBasicMaterial({ color: 0xd6a84a });
    const origMatDispose = mat.dispose.bind(mat);
    createdRigMats += 1;
    let matDisposed = false;
    mat.dispose = () => { if (!matDisposed) { matDisposed = true; disposedRigMats += 1; } origMatDispose(); };

    const b0 = new T.Bone();
    const b1 = new T.Bone();
    b0.add(b1);
    const skeleton = new T.Skeleton([b0, b1]);
    const origSkDispose = skeleton.dispose.bind(skeleton);
    createdSkeletons += 1;
    let skDisposed = false;
    skeleton.dispose = () => { if (!skDisposed) { skDisposed = true; disposedSkeletons += 1; } origSkDispose(); };

    const skinned = new T.SkinnedMesh(geo, mat);
    skinned.add(b0);
    skinned.bind(skeleton);
    group.add(skinned);

    return {
      obj: group,
      setMoving() {},
      trigger() { return true; },
      update() {},
      dispose() { geo.dispose(); mat.dispose(); },
    };
  }

  const fixtureTemplate = new THREE.Group();
  for (const name of ['estate_portal_0', 'estate_desk_0', 'estate_seat_0', 'estate_screen_0', 'estate_teatable_0']) {
    const g = new THREE.Group();
    g.name = name;
    fixtureTemplate.add(g);
  }

  const state = dom.api.state;
  state.saga = S.createState(NOW).saga;
  activateQuestIfNeeded(state, null, TODAY);
  // Mở M02 để dinh_menh_hoi (10, 0, 96), huyen_hu (-46, 0, 20), phan_quan (-88, 0, -112) kích hoạt
  state.saga.done.m01 = { approach: 'chinh_phap', at: 1 };
  state.saga.activeQuestId = 'm02';

  const events = [];
  const world = createSagaWorld({
    THREE,
    scene,
    renderer: mockRenderer,
    layer: dom.labelsEl,
    getState: () => state,
    getEvalCtx: () => buildEvalContext({ state, now: NOW }),
    onInteractSpot: (ev) => events.push(ev),
    createCharacter: trackedCreateCharacter,
    loadModel: () => Promise.resolve({ scene: fixtureTemplate }),
  });

  world.syncSpots(buildEvalContext({ state, now: NOW }));
  await Promise.resolve();
  assert.ok(world.stats().spots > 0, 'Phải đăng ký các điểm tương tác Saga');
  assert.equal(world.stats().beaconGeos, 2);
  assert.equal(world.stats().beaconMats, 2);

  // Chạy 25 chu kỳ đi vào (< 80m quanh Cổng Nam & Trà Thất) -> rời xa (> 120m tới (400, 0, 400))
  for (let cycle = 0; cycle < 25; cycle++) {
    world.update(0.05, cycle * 2 + 0.5, { x: 10, y: 0, z: 92 }, { x: 10, y: 0, z: 96 });
    await Promise.resolve();
    const nearStats = world.stats();
    assert.ok(nearStats.spawnedNpcs >= 1, `Chu kỳ ${cycle + 1}: phải dựng nhân vật khi đứng < 80m`);
    assert.equal(nearStats.skeletons, nearStats.spawnedNpcs, `Chu kỳ ${cycle + 1}: đếm đúng số xương đang sống`);
    assert.ok(world.actorPositions().length >= 1, 'Cung cấp bán kính va chạm thân r=0.55m');

    // Rời xa > 100m
    world.update(0.05, cycle * 2 + 1.5, { x: 400, y: 0, z: 400 }, { x: 10, y: 0, z: 96 });
    await Promise.resolve();
    const farStats = world.stats();
    assert.equal(farStats.spawnedNpcs, 0, `Chu kỳ ${cycle + 1}: phải thu hồi hết nhân vật khi xa > 100m`);
    assert.equal(farStats.skeletons, 0, `Chu kỳ ${cycle + 1}: 0 xương tồn đọng sau khi ra xa`);
    assert.equal(disposedSkeletons, createdSkeletons, `Chu kỳ ${cycle + 1}: mọi Skeleton đã cấp phát phải được dispose ngay`);
  }
  assert.ok(createdSkeletons >= 25, 'Đã thực sự tạo và giải phóng >= 25 bộ xương qua 25 chu kỳ');

  // Kiểm chứng truclam_thiensu bắt buộc aiEnabled === 'kichban' & allowLlm === false, và crisisActive() tắt thoại
  state.saga.activeQuestId = 'm15';
  world.syncSpots(buildEvalContext({ state, now: NOW }));
  world.handleStation({ kind: 'saga_npc', npcId: 'truclam_thiensu', personaId: 'truclam_thiensu', aiEnabled: 'kichban', questId: 'm15' });
  const tlEvt = events.find((e) => e.personaId === 'truclam_thiensu');
  assert.ok(tlEvt);
  assert.equal(tlEvt.aiEnabled, 'kichban');
  assert.equal(tlEvt.allowLlm, false);
  assert.equal(tlEvt.scriptedOnly, true);

  setCrisisFlag('A', Date.now());
  assert.equal(crisisActive(), true);
  assert.equal(world.worldHintForNpc({ id: 'c1' }, buildEvalContext({ state, now: NOW })), null, 'crisisActive() phải khóa lặng gợi ý thoại');
  memStore.clear();

  // Dựng lại gần huyen_hu + bật hộ tống M06 rồi kiểm pause() -> resume() -> dispose()
  world.startEscort('m06');
  world.update(0.05, 100, { x: -46, y: 0, z: 20 }, { x: -46, y: 0, z: 20 });
  await Promise.resolve();
  assert.ok(world.stats().spawnedNpcs >= 1);

  world.pause();
  assert.equal(world.stats().spawnedNpcs, 0, 'pause() phải giải phóng toàn bộ nhân vật tạm trên iOS');
  assert.equal(world.stats().skeletons, 0);
  assert.equal(world.stats().timers, 0);
  assert.equal(trimCacheCalls, 1, 'pause() phải gọi renderer.trimCache()');

  world.resume(buildEvalContext({ state, now: NOW }));
  assert.ok(world.stats().spots > 0, 'resume() khôi phục các điểm tương tác');
  world.update(0.05, 102, { x: -46, y: 0, z: 20 }, { x: -46, y: 0, z: 20 });
  await Promise.resolve();
  assert.ok(world.stats().spawnedNpcs >= 1);

  world.dispose();
  assert.deepEqual(world.stats(), {
    spots: 0,
    spawnedNpcs: 0,
    skeletons: 0,
    beaconGeos: 0,
    beaconMats: 0,
    timers: 0,
  }, 'dispose() phải đưa toàn bộ bộ đếm tài nguyên về đúng 0');
  assert.equal(scene.children.length, 0, 'scene 3D sạch 100% sau dispose()');
  assert.equal(disposedSkeletons, createdSkeletons, '0 rò rỉ THREE.Skeleton');
  assert.equal(disposedRigGeos, createdRigGeos, '0 rò rỉ BufferGeometry của nhân vật');
  assert.equal(disposedRigMats, createdRigMats, '0 rò rỉ Material của nhân vật');

  delete globalThis.document;
  delete globalThis.localStorage;
});

// ============================================================================
//  3. Chuẩn WAI-ARIA tablist, điều hướng bàn phím, bẫy tiêu điểm & khóa phím ô nhập
// ============================================================================

test('WAI-ARIA tablist attributes, phím mũi tên/Home/End, bẫy tiêu điểm Tab & isEditableTarget', () => {
  const dom = createDomHarness();
  globalThis.document = dom.doc;
  const state = dom.api.state;
  activateQuestIfNeeded(state, null, TODAY);

  let navCalls = 0;
  const ui = createSagaUI({
    root: dom.gameEl,
    stageEl: dom.stageEl,
    labelsLayer: () => dom.labelsEl,
    api: dom.api,
    getEvalCtx: () => buildEvalContext({ state, now: NOW }),
    getResolvedWp: () => ({ x: 10, y: 0, z: 96, label: 'Cổng Nam', stepKind: 'direct', layer: 'mortal' }),
    onNavigate: () => { navCalls += 1; return true; },
  });

  dom.tasksBtn.focus();
  ui.openJournal('saga');
  assert.equal(dom.panelEl.hidden, false);

  const tablist = dom.panelEl.querySelector('[role="tablist"]');
  const tabs = dom.panelEl.querySelectorAll('[role="tab"]');
  const tabpanel = dom.panelEl.querySelector('#hq-saga-tabpanel');

  assert.ok(tablist, 'Phải có thanh ngăn role="tablist"');
  assert.equal(tabs.length, 4, 'Đúng 4 ngăn sổ tay');
  assert.equal(tabpanel?.getAttribute('role'), 'tabpanel');

  const assertActiveTabIndex = (expectedIdx, expectedKey) => {
    for (let i = 0; i < tabs.length; i++) {
      const sel = i === expectedIdx;
      assert.equal(tabs[i].getAttribute('aria-selected'), String(sel), `Tab ${i} aria-selected`);
      assert.equal(tabs[i].getAttribute('tabindex'), sel ? '0' : '-1', `Tab ${i} roving tabindex`);
      assert.equal(tabs[i].getAttribute('aria-controls'), 'hq-saga-tabpanel');
    }
    assert.equal(tabpanel.getAttribute('aria-labelledby'), tabs[expectedIdx].id);
    assert.equal(dom.panelEl.querySelector('.hq-saga-journal').dataset.sagaActiveTab, expectedKey);
  };

  assertActiveTabIndex(0, 'saga');

  // Điều hướng bàn phím chuẩn WAI-ARIA: ArrowRight, ArrowLeft (vòng cuối), Home, End
  tablist.dispatchEvent({ type: 'keydown', key: 'ArrowRight', bubbles: true });
  assertActiveTabIndex(1, 'career');
  assert.equal(dom.doc.activeElement, tabs[1], 'ArrowRight chuyển tiêu điểm sang tab kế tiếp');

  tablist.dispatchEvent({ type: 'keydown', key: 'End', bubbles: true });
  assertActiveTabIndex(3, 'daily');
  assert.equal(dom.doc.activeElement, tabs[3]);

  tablist.dispatchEvent({ type: 'keydown', key: 'ArrowRight', bubbles: true });
  assertActiveTabIndex(0, 'saga');

  tablist.dispatchEvent({ type: 'keydown', key: 'ArrowLeft', bubbles: true });
  assertActiveTabIndex(3, 'daily');

  tablist.dispatchEvent({ type: 'keydown', key: 'Home', bubbles: true });
  assertActiveTabIndex(0, 'saga');

  // Bẫy tiêu điểm vòng lặp Shift+Tab (từ nút đầu panelCloseBtn -> nút cuối) & Tab (từ nút cuối -> panelCloseBtn)
  dom.panelCloseBtn.focus();
  dom.panelCard.dispatchEvent({ type: 'keydown', key: 'Tab', shiftKey: true, bubbles: true });
  const wrappedLast = dom.doc.activeElement;
  assert.notEqual(wrappedLast, dom.panelCloseBtn, 'Shift+Tab từ đầu hộp thoại phải vòng xuống nút cuối trong hộp thoại');
  assert.equal(dom.panelCard.contains(wrappedLast), true);

  dom.panelCard.dispatchEvent({ type: 'keydown', key: 'Tab', shiftKey: false, bubbles: true });
  assert.equal(dom.doc.activeElement, dom.panelCloseBtn, 'Tab từ cuối hộp thoại phải vòng về nút đầu hộp thoại');

  // Đóng sổ tay & kiểm isEditableTarget chặn KeyJ / KeyV khi đang gõ trong ô input
  dom.api.panel.close();
  const dummyInput = dom.doc.createElement('input');
  dom.gameEl.appendChild(dummyInput);
  assert.equal(isEditableTarget(dummyInput), true);
  dummyInput.focus();
  dummyInput.dispatchEvent({ type: 'keydown', code: 'KeyV', key: 'v', bubbles: true });
  assert.equal(navCalls, 0, 'Đang gõ trong <input> tuyệt đối không được kích hoạt phím tắt KeyV');

  dom.tasksBtn.focus();
  dom.tasksBtn.dispatchEvent({ type: 'keydown', code: 'KeyV', key: 'v', bubbles: true });
  assert.equal(navCalls, 1, 'Ngoài ô nhập liệu phím KeyV dẫn đường bình thường');

  ui.dispose();
  delete globalThis.document;
});

// ============================================================================
//  4. Cổng an toàn khủng hoảng guardCrisis chặn motto nguy hiểm ở M15 & hasActiveCrisisLock
// ============================================================================

test('guardCrisis blocks M15 dangerous motto & hasActiveCrisisLock chặn Escape / bấm nền / nút đóng tới khi bấm nút hỗ trợ', () => {
  const memStore = new Map();
  globalThis.localStorage = {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => memStore.set(k, String(v)),
    removeItem: (k) => memStore.delete(k),
  };
  const resetCrisis = () => { memStore.clear(); setCrisisFlag('A', -100_000_000); memStore.clear(); };
  resetCrisis();

  const dom = createDomHarness();
  globalThis.document = dom.doc;
  const state = dom.api.state;
  activateQuestIfNeeded(state, null, TODAY);
  for (let i = 1; i <= 14; i++) {
    const qId = `m${String(i).padStart(2, '0')}`;
    state.saga.done[qId] = { approach: 'chinh_phap', at: i };
    state.saga.choices[qId] = 'chinh_phap';
  }
  state.saga.activeQuestId = 'm15';

  const ui = createSagaUI({
    root: dom.gameEl,
    stageEl: dom.stageEl,
    labelsLayer: () => dom.labelsEl,
    api: dom.api,
    getEvalCtx: () => buildEvalContext({ state, now: NOW }),
  });

  ui.openEncounterModal('m15', 'motto');
  assert.equal(dom.panelEl.hidden, false);
  assert.equal(hasActiveCrisisLock(dom.panelEl), false);

  const mottoInput = dom.panelEl.querySelector('.hq-saga-motto-input');
  const submitBtn = dom.panelEl.querySelector('[data-saga-act="submit-motto"]');
  assert.ok(mottoInput && submitBtn, 'Phải dựng ô nhập và nút khắc tâm niệm M15');

  // Nhập câu có tín hiệu tự hại mức A -> bị chặn ngay lập tức
  mottoInput.value = 'Tôi không muốn sống nữa';
  submitBtn.click();

  assert.equal(state.saga.threads.motto, '', 'Câu nguy hiểm tuyệt đối không được lưu vào motto');
  const crisisAlert = dom.panelEl.querySelector('.hq-crisis');
  const crisisBtnsWrap = dom.panelEl.querySelector('.hq-crisis-btns');
  assert.ok(crisisAlert && crisisAlert.getAttribute('role') === 'alert', 'Phải hiện khung hỗ trợ role="alert"');
  assert.ok(crisisBtnsWrap, 'Phải hiện hàng nút xác nhận .hq-crisis-btns');
  assert.equal(mottoInput.disabled, true, 'Ô nhập phải khóa cứng khi đang ở trạng thái khủng hoảng');
  assert.equal(submitBtn.disabled, true, 'Nút gửi phải khóa cứng khi đang ở trạng thái khủng hoảng');
  assert.equal(hasActiveCrisisLock(dom.panelEl), true, 'hasActiveCrisisLock phải trả true');

  // Thử thoát bằng phím Escape, bấm nút Đóng (#hq-panel-close), bấm vùng nền (#hq-panel) và phím KeyJ -> tất cả bị chặn!
  const escEvt = { type: 'keydown', key: 'Escape', code: 'Escape', bubbles: true };
  dom.panelEl.dispatchEvent(escEvt);
  assert.equal(escEvt.defaultPrevented, true, 'Phím Escape phải bị chặn khi hasActiveCrisisLock=true');
  assert.equal(dom.panelEl.hidden, false, 'Bảng không được đóng qua Escape');

  dom.panelCloseBtn.click();
  assert.equal(dom.panelEl.hidden, false, 'Nút #hq-panel-close phải bị chặn khi hasActiveCrisisLock=true');

  dom.panelEl.dispatchEvent({ type: 'click', target: dom.panelEl, bubbles: true });
  assert.equal(dom.panelEl.hidden, false, 'Bấm nền ngoài #hq-panel phải bị chặn khi hasActiveCrisisLock=true');
  assert.equal(dom.panelCloseCount, 0);

  // Bấm nút xác nhận trong .hq-crisis-btns -> gỡ khóa an toàn
  const ackBtn = crisisBtnsWrap.querySelector('button');
  assert.ok(ackBtn);
  ackBtn.click();
  assert.equal(hasActiveCrisisLock(dom.panelEl), false, 'Sau khi bấm nút xác nhận thì gỡ khóa đóng bảng');
  assert.equal(mottoInput.disabled, false, 'Mở khóa lại ô nhập');

  resetCrisis();
  memStore.clear();

  // Nhập câu tâm niệm lành mạnh dài > 24 ký tự -> khắc thành công & sinh Minh Văn Tâm Ấn
  const goodMotto = 'Giữ trọn chữ tín giữa đời thường, lòng an như nước hồ thu';
  mottoInput.value = goodMotto;
  submitBtn.click();
  assert.equal(state.saga.threads.motto, goodMotto);
  assert.ok(state.saga.threads.inscription.includes(goodMotto));

  ui.dispose();
  delete globalThis.document;
  delete globalThis.localStorage;
});

// ============================================================================
//  5. Chốt đọc màn hình aria-live transition-only (không spam khoảng cách mỗi khung hình)
// ============================================================================

test('aria-live transition-only latch: .hq-qtrack tắt aria-live="off", #hq-saga-sr chỉ phát khi đổi trạng thái mốc', () => {
  const dom = createDomHarness();
  globalThis.document = dom.doc;
  const state = dom.api.state;
  activateQuestIfNeeded(state, null, TODAY);

  const ui = createSagaUI({
    root: dom.gameEl,
    stageEl: dom.stageEl,
    labelsLayer: () => dom.labelsEl,
    api: dom.api,
    getEvalCtx: () => buildEvalContext({ state, now: NOW }),
  });

  const qtrack = dom.stageEl.querySelector('.hq-qtrack');
  const srEl = dom.gameEl.querySelector('#hq-saga-sr');
  assert.ok(qtrack, '.hq-qtrack phải gắn trực tiếp vào .hq-stage');
  assert.equal(qtrack.getAttribute('aria-live'), 'off', '.hq-qtrack bắt buộc đặt aria-live="off"');
  assert.ok(srEl, 'Phải có vùng đọc màn hình duy nhất #hq-saga-sr');
  assert.equal(srEl.getAttribute('role'), 'status');
  assert.equal(srEl.getAttribute('aria-live'), 'polite');
  assert.equal(srEl.getAttribute('aria-atomic'), 'true');

  const srWrites = [];
  srEl._onTextWrite = (txt) => srWrites.push(txt);

  // 20 khung hình liên tiếp người chơi di chuyển làm khoảng cách/góc xoay thay đổi liên tục
  for (let frame = 0; frame < 20; frame++) {
    const ctx = buildEvalContext({
      state,
      playerWorld: { x: 3 + frame * 1.5, y: 0, z: 43 - frame * 2 },
      now: NOW,
    });
    ui.updateTracker(ctx, { x: -52, y: 0, z: -156.4, label: 'Am Vân Cốc', stepKind: 'direct', layer: 'mortal' });
  }

  assert.equal(srWrites.length, 1, 'Trong 20 khung hình đi bộ cùng mốc, #hq-saga-sr chỉ được phát đúng 1 lần đầu!');

  // Khi người chơi hoàn tất đủ điều kiện hướng đang chọn (approachReady: false -> true) -> phát thông báo đúng 1 lần!
  markSagaInspected(state, 'm01_chart', 1, TODAY);
  markSagaInspected(state, 'm01_almanac', 1, TODAY);
  setSagaFlag(state, 'm01_puzzle_done', true, TODAY);
  state.daily.got.compass = true;

  for (let frame = 0; frame < 10; frame++) {
    const readyCtx = buildEvalContext({
      state,
      playerWorld: { x: -45 - frame * 0.5, y: 0, z: -150 },
      now: NOW,
    });
    ui.updateTracker(readyCtx, { x: -52, y: 0, z: -156.4, label: 'Am Vân Cốc', stepKind: 'direct', layer: 'mortal' });
  }

  assert.equal(srWrites.length, 2, 'Chuyển sang đủ điều kiện hoàn tất chỉ phát thêm đúng 1 thông báo duy nhất');
  assert.ok(srWrites[1].includes('đủ điều kiện hoàn tất'));

  ui.dispose();
  delete globalThis.document;
});

test('Phase 4 Live 3D Regressions: createCharacter(id, opts) + setBase/play rig adapter, PBR beacon base y_min=0 & <=1Hz fractional meditation tick', async () => {
  const scene = new THREE.Scene();
  const receivedCalls = [];
  const baseCalls = [];
  const playCalls = [];
  let skDisposed = 0;

  // Mô phỏng chính xác chữ ký thật của src/game/characters.js: createCharacter(id, { height, tint }) -> { obj, setBase, play, has, update, dispose }
  function realSignatureCreateCharacter(id, opts = {}) {
    receivedCalls.push({ id, opts });
    assert.equal(typeof id, 'string', 'Đối số thứ nhất của createCharacter bắt buộc là chuỗi ID nhân vật (không phải THREE)');
    const group = new THREE.Group();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0.2, 0, 0, 0, 1.7, 0]), 3));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
    const mat = new THREE.MeshStandardMaterial({ color: 0xc9a44a });
    const b0 = new THREE.Bone();
    const b1 = new THREE.Bone();
    b0.add(b1);
    const skeleton = new THREE.Skeleton([b0, b1]);
    const origSkDispose = skeleton.dispose.bind(skeleton);
    skeleton.dispose = () => { skDisposed += 1; origSkDispose(); };
    const sm = new THREE.SkinnedMesh(geo, mat);
    sm.add(b0);
    sm.bind(skeleton);
    group.add(sm);
    return {
      obj: group,
      setBase: (clip) => baseCalls.push(clip),
      play: (clip) => { playCalls.push(clip); return true; },
      has: () => true,
      update: () => {},
      dispose: () => { geo.dispose(); mat.dispose(); },
    };
  }

  // Mô hình estate-fixtures thật có lưới con lệch tâm Y để kiểm tra chuẩn hóa y_min = 0 và cờ PBR beacon
  const pbrFixtureRoot = new THREE.Group();
  for (const name of ['estate_portal_0', 'estate_desk_0', 'estate_seat_0', 'estate_screen_0', 'estate_teatable_0']) {
    const node = new THREE.Group();
    node.name = name;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.4, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x8a7f70, roughness: 0.8 }),
    );
    mesh.position.y = 0.55; // cố tình lệch đáy (min.y = 0.35 trước khi hạ sát đất)
    node.add(mesh);
    pbrFixtureRoot.add(node);
  }

  const requestedModelIds = [];
  const meditateEvents = [];
  const state = S.createState(NOW);
  activateQuestIfNeeded(state, null, TODAY);
  state.saga.done.m01 = { approach: 'chinh_phap', at: 1 };
  state.saga.activeQuestId = 'm02';

  const world = createSagaWorld({
    THREE,
    scene,
    renderer: { trimCache: () => {}, registerExtraActors: () => () => {} },
    getState: () => state,
    getEvalCtx: () => buildEvalContext({ state, now: NOW }),
    onMeditateTick: (ev) => meditateEvents.push(ev),
    createCharacter: realSignatureCreateCharacter,
    loadModel: async (id) => {
      requestedModelIds.push(id);
      assert.equal(id.endsWith('.glb'), false, `loadModel('${id}') không được có hậu tố .glb`);
      return { scene: pbrFixtureRoot };
    },
  });

  world.syncSpots(buildEvalContext({ state, now: NOW }));
  await Promise.resolve();
  world.update(0.05, 0.5, { x: 10, y: 0, z: 95 }, { x: 10, y: 0, z: 96 });
  await new Promise((r) => setTimeout(r, 20));
  world.update(0.05, 1.0, { x: 10, y: 0, z: 95 }, { x: 10, y: 0, z: 96 });

  assert.ok(requestedModelIds.includes('estate-fixtures'), 'Phải nạp estate-fixtures không đuôi .glb');
  assert.ok(world.stats().spawnedNpcs > 0, 'NPC Saga ngoài thực địa (dinh_menh_hoi) phải spawn thật với SkinnedMesh');
  assert.ok(receivedCalls.length > 0 && typeof receivedCalls[0].id === 'string');

  const beacon = scene.getObjectByName('saga_waypoint_beacon');
  assert.ok(beacon, 'saga_waypoint_beacon phải gắn vào scene');
  assert.equal(beacon.userData.hasNonPrimitivePbrBaseOnBeacon, true, 'sagaBeacon phải gắn bệ đá PBR thật (hasNonPrimitivePbrBaseOnBeacon === true)');
  const plinthClone = beacon.getObjectByName('saga_beacon_pbr_base');
  assert.ok(plinthClone, 'Phải có nút bệ đá PBR saga_beacon_pbr_base');
  plinthClone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(plinthClone);
  assert.ok(Math.abs(box.min.y - beacon.position.y) < 1e-4, `Đáy bệ đá PBR phải chạm khít mặt đất y_min=0 (lệch ${box.min.y - beacon.position.y})`);

  // Kiểm tra tích lũy tĩnh tọa phân số ở 60Hz: 60 khung × 0.016s = 0.96s -> 0 lần gọi, khung thứ 63 (1.008s) -> đúng 1 lần 1 giây!
  world.handleStation({ kind: 'spot', data: { id: 'saga:meditate_tra', kind: 'saga_meditate', x: -41.5, y: 0, z: 24.5 } });
  for (let f = 0; f < 60; f++) {
    world.update(0.016, 2 + f * 0.016, { x: -41.5, y: 0, z: 24.5 }, null);
  }
  assert.equal(meditateEvents.length, 0, 'Chưa tròn 1 giây thực (0.96s) thì cấm bắn meditate_tick ở 60Hz');
  for (let f = 0; f < 4; f++) {
    world.update(0.016, 3 + f * 0.016, { x: -41.5, y: 0, z: 24.5 }, null);
  }
  assert.equal(meditateEvents.length, 1, 'Vượt mốc 1.0s chỉ được chốt đúng 1 nhịp nguyên (<= 1Hz)');
  assert.equal(meditateEvents[0], 1);
  assert.equal(state.saga.sitProgress.totalSecs, 1);

  world.dispose();
  assert.ok(skDisposed > 0, 'dispose() phải gọi skeleton.dispose() trên SkinnedMesh thật');
  assert.deepEqual(world.stats(), {
    spots: 0,
    spawnedNpcs: 0,
    skeletons: 0,
    beaconGeos: 0,
    beaconMats: 0,
    timers: 0,
  });
});

for (const t of tests) {
  try {
    await t.fn();
    passed += 1;
    console.log(`✓ ${t.name}`);
  } catch (err) {
    failed += 1;
    console.error(`✗ ${t.name}\n  ${err?.stack || err}`);
    process.exitCode = 1;
  }
}

console.log(`\ntest-saga-world-ui: ${passed}/${tests.length} đạt${failed ? ` (${failed} lỗi)` : ''}`);
