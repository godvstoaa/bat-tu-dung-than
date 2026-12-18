// ============================================================================
//  BẢN ĐỒ THEO VỊ TRÍ — bản đồ lớn (DOM). Chỉ nạp trong trình duyệt, ĐỘNG, từ index.js (kéo theo
//  interior-map.css). Lớp phủ `div.hq-mapfull.hq-imap`: kế thừa nền tối / khoá phím game / chặn mở
//  trùng / quyền chụm của `.hq-mapfull` (game.css:638, main.js:1297, mount.js:17).
//    · Không có vòng lặp riêng: vẽ lúc mở, khi kéo / chụm / lăn / bấm tab / đổi ngôn ngữ (gộp ≤ 1 lần mỗi
//      khung). Khi đang mở hỏi player() 4 lần/giây để THEO người chơi khi họ thật sự đổi chỗ / tầng.
//    · Lớp TĨNH (cảnh + nhãn + la bàn + thước) vẽ vào MỘT canvas ngoài màn hình, chỉ vẽ lại khi khung nhìn
//      đổi; lớp ĐỘNG (mũi tên, viền chọn) vẽ thẳng lên canvas trên màn hình.
//    · Tab tầng = XEM TRƯỚC (không dịch chuyển người chơi); bấm «Về tầng đang đứng» để quay lại.
//    · a11y: role=dialog + aria-modal, focus về nút Đóng khi mở, trả focus cũ khi đóng, bẫy Tab, vùng
//      aria-live báo nơi đang đứng. Phím: M / Esc đóng · [ ] đổi tầng · + − phóng · Backspace lên cấp.
//    · Mọi chuỗi do module tự viết đã dịch qua T() → đánh dấu data-hq-no-i18n để bộ tự dịch DOM không dịch hai lần.
//  Thiết kế: docs/designs/BAN-DO-BIET-PHU-VA-TANG-2026-11-25.md
// ============================================================================
import './interior-map.css';
import { getLang, onLangChange } from '../i18n.js';
import * as M from './model.js';
import * as R from './renderer.js';
import { K, T, fill, TPL, floorLabel, towerFloorLabel, floorsText, SPOT_LABEL } from './strings.js';

const TAP_PX = 8;            // di chuyển dưới ngưỡng này là chạm (không phải kéo)
const MIN_ZOOM_ARY = 14;     // px/m khi bấm một điểm tương tác trong danh sách

export const stats = { opens: 0, bigDraws: 0, bigStatic: 0 };

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const txt = (n, s) => { if (n.textContent !== s) n.textContent = s; };

let cur = null;

// ---------------------------------------------------------------- canvas ngoài màn hình (duy nhất của bản đồ lớn)
const big = { cv: null, g: null, w: 0, h: 0, scene: null, lang: null, rev: -1 };
function bigLayer() { if (!big.cv) { big.cv = document.createElement('canvas'); big.g = big.cv.getContext('2d'); } return big; }
/** nhả bộ nhớ bitmap (width = 0) — khi đóng và khi tab ẩn */
function releaseBig() { if (big.cv) { big.cv.width = 0; big.cv.height = 0; } big.w = 0; big.h = 0; big.scene = null; big.lang = null; big.rev = -1; }
export const bigLayerInfo = () => ({ canvases: big.cv ? 1 : 0, live: big.w > 0 ? 1 : 0, w: big.w, h: big.h });

export const isOpen = () => !!cur;

// tab ẩn → nhả bitmap của lớp tĩnh (iOS hết bộ nhớ — WORK_RULES §1 các dòng iOS sập); hiện lại → vẽ lại
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) releaseBig(); else requestDraw(); });

// ---------------------------------------------------------------- vẽ
function paint() {
  const S = cur;
  if (!S || !S.view) return;
  const v = S.view, sc = S.scene, lang = S.lang, L = bigLayer(), dpr = S.dpr;
  const lw = Math.round(v.w * dpr), lh = Math.round(v.h * dpr);
  if (L.w !== lw || L.h !== lh) { L.w = big.cv.width = lw; L.h = big.cv.height = lh; L.rev = -1; }
  if (L.rev !== v.rev || L.scene !== sc || L.lang !== lang) {
    const lg = L.g;
    lg.setTransform(dpr, 0, 0, dpr, 0, 0);
    R.drawScene(lg, sc, v, { lang });
    R.drawDecor(lg, sc, v, { lang });
    L.rev = v.rev; L.scene = sc; L.lang = lang;
    stats.bigStatic++;
  }
  const g = S.g;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, v.w, v.h);
  g.drawImage(L.cv, 0, 0, v.w, v.h);
  if (S.sel) R.drawHighlight(g, v, S.sel);
  const lv = S.st.where;
  if (lv.level > 0 && M.whereKey(lv) === M.whereKey(S.shown)) {
    const p = S.player();
    R.drawYou(g, v.w / 2 + (lv.fx - v.cx) * v.s, v.h / 2 + (lv.fz - v.cz) * v.s, ((p && Number.isFinite(p.h) ? p.h : 0) - sc.rot), 1.6);
  }
  stats.bigDraws++;
}
function requestDraw() { if (!cur || cur.raf) return; cur.raf = requestAnimationFrame(() => { if (!cur) return; cur.raf = 0; paint(); }); }

// ---------------------------------------------------------------- chữ
const liveIn = (S, kind, id, floorI) => { const l = S.st.where; return l.level === 2 && l.kind === kind && l.id === id && (floorI == null || l.floorI === floorI); };
function placeText(where, lang, withLabel) {
  const b = where.level === 1 ? T(K.estate, lang) + (where.floorKnown ? '' : ` · ${T(K.floorUnknown, lang)}`) : M.whereLabel(where, lang);
  return withLabel ? fill(TPL.labelValue, { a: T(K.youAreHere, lang), b }, lang) : b;
}

function announce(msg) {
  const S = cur;
  if (!S || S.lastAnnounce === msg) return;
  S.lastAnnounce = msg;
  S.live.textContent = '';
  setTimeout(() => { if (cur && cur.live === S.live) S.live.textContent = msg; }, 40);
}

function relabel() {
  const S = cur, sc = S.scene, lang = S.lang;
  const name = T(sc.level === 1 ? K.mapLot : sc.level === 2 ? K.mapFloor : K.mapRoom, lang);
  S.ov.setAttribute('aria-label', name);
  S.cv.setAttribute('aria-label', `${name}. ${placeText(S.st.where, lang, true)}`);
  const t = (b, key) => { b.title = T(key, lang); b.setAttribute('aria-label', b.title); };
  t(S.bIn, K.zoomIn); t(S.bOut, K.zoomOut); t(S.bMe, K.locateMe); t(S.bx, K.close);
}

function renderCrumbs() {
  const S = cur, sc = S.scene, lang = S.lang, c = S.crumbs;
  c.replaceChildren();
  if (S.openCity) {
    const b = el('button', 'hq-btn', T(K.city, lang)); b.type = 'button';
    b.addEventListener('click', () => { const fn = S.openCity; closeBig(); fn(); });
    c.append(b);
  }
  if (sc.level === 2) {
    const b = el('button', 'hq-btn', T(K.estate, lang)); b.type = 'button';
    b.addEventListener('click', () => show({ level: 1, h: sc.h, lot: sc.lot }));
    c.append(b);
  }
  const x = el('span', 'hq-imap-cur', sc.level === 1 ? T(K.estate, lang) : M.sceneTitle(sc, lang));
  if (sc.level === 1) x.setAttribute('aria-current', 'page');
  c.append(x);
}

function selLine() {
  const S = cur;
  if (!S) return;
  const h = S.sel, lang = S.lang;
  if (!h) { if (S.selLine) { S.selLine.remove(); S.selLine = null; } return; }
  if (!S.selLine || !S.selLine.isConnected) { S.selLine = el('p', 'hq-imap-sel'); S.side.append(S.selLine); }
  const group = h.kind === 'slot' ? K.furniture : h.kind === 'item' ? K.placed : h.kind === 'spot' ? (SPOT_LABEL[h.spot] || K.spots) : h.kind === 'pav' ? K.pavilion : '';
  txt(S.selLine, `${h.name ? T(h.name, lang) : T(group, lang)}${h.name && group ? ` · ${T(group, lang)}` : ''}`);
}

function renderPanel() {
  const S = cur, sc = S.scene, lang = S.lang, side = S.side, live = S.st.where;
  side.replaceChildren();
  S.selLine = null;
  const head = el('div', 'hq-imap-head');
  head.append(el('h2', 'hq-imap-title', M.sceneTitle(sc, lang)), el('p', 'hq-imap-sub', M.sceneSub(sc, lang)));
  const you = el('p', 'hq-imap-you');
  you.append(el('i'), document.createTextNode(placeText(live, lang, true)));
  side.append(head, you);

  if (sc.level === 1) {
    // danh sách công trình + số tầng — bấm để xem mặt bằng
    const sec = el('section', 'hq-imap-sec'), ul = el('ul', 'hq-imap-list');
    sec.append(el('h4', '', T(K.buildings, lang)));
    for (const it of sc.list) {
      const li = el('li'), b = el('button', 'hq-imap-row'), here = liveIn(S, it.kind, it.id);
      b.type = 'button';
      if (here) b.setAttribute('aria-current', 'true');
      const ic = el('i'); ic.style.setProperty('--c', it.tower ? R.C.tower : it.main ? R.C.main : R.C.wing);
      const tx = el('span', 'hq-imap-row-tx');
      tx.append(el('b', '', T(it.name, lang)), el('small', '', it.deck ? `${floorsText(it.floors - 1, lang)} · ${T(K.deck, lang)}` : floorsText(it.floors, lang)));
      b.addEventListener('click', () => { if (cur !== S) return; const w = M.previewWhere(sc.lot, it.kind, it.id, here ? live.floorI : 0); if (w) show(w); });
      b.append(ic, tx); li.append(b); ul.append(li);
    }
    sec.append(ul); side.append(sec);
  }

  if (sc.level === 2) {
    if (sc.floors.length > 1) {
      // tab tầng — xem trước, không dịch chuyển người chơi
      const row = el('div', 'hq-imap-tabs');
      row.setAttribute('role', 'tablist'); row.setAttribute('aria-label', T(K.pickFloor, lang));
      const lab = (i) => (sc.kind === 'tien-tower' ? towerFloorLabel(i, lang) : floorLabel(i, lang));
      sc.floors.forEach((f) => {
        const b = el('button', 'hq-imap-tab', lab(f.i)), on = f.i === sc.floorI;
        b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
        if (liveIn(S, sc.kind, sc.id, f.i)) { b.classList.add('here'); b.title = T(K.youAreHere, lang); }
        b.addEventListener('click', () => { if (cur === S) stepFloor(f.i - sc.floorI); });
        b.addEventListener('keydown', (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); stepFloor(e.key === 'ArrowRight' ? 1 : -1); row.querySelector('[aria-selected="true"]')?.focus(); });
        row.append(b);
      });
      side.append(row);
      requestAnimationFrame(() => { if (cur && row.isConnected) row.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    }
    if (!liveIn(S, sc.kind, sc.id, sc.floorI)) {
      // đang xem trước công trình / tầng khác chỗ đứng
      const p = el('p', 'hq-imap-preview');
      p.append(el('span', '', T(K.preview, lang)));
      const back = el('button', 'hq-btn', live.level === 2 ? T(K.backToMyFloor, lang) : T(K.locateMe, lang));
      back.type = 'button';
      back.addEventListener('click', () => { if (cur === S && live.level > 0) show(live); });
      p.append(back); side.append(p);
    }
    if (sc.list.length > 1) {
      // đổi công trình cần xem trong cùng khuôn viên
      const lab = el('label', 'hq-imap-pick'), sel = document.createElement('select');
      sel.className = 'hq-input'; sel.setAttribute('aria-label', T(K.pickBuilding, lang));
      for (const o of sc.list) { const op = document.createElement('option'); op.value = `${o.kind}:${o.id}`; op.textContent = T(o.name, lang); sel.append(op); }
      sel.value = `${sc.kind}:${sc.id}`;
      sel.addEventListener('change', () => { if (cur !== S) return; const o = sc.list.find((q) => `${q.kind}:${q.id}` === sel.value); if (!o) return; const w = M.previewWhere(sc.lot, o.kind, o.id, liveIn(S, o.kind, o.id) ? live.floorI : 0); if (w) show(w); });
      lab.append(document.createTextNode(T(K.pickBuilding, lang)), sel);
      side.append(lab);
    }
  }

  if (sc.level === 3) {
    const spots = sc.hit.filter((h) => h.kind === 'spot');
    if (spots.length) {
      const sec = el('section', 'hq-imap-sec'), ul = el('ul', 'hq-imap-list');
      sec.append(el('h4', '', T(K.spots, lang)));
      for (const h of spots) {
        const li = el('li'), b = el('button', 'hq-imap-row');
        b.type = 'button';
        const ic = el('i'); ic.style.setProperty('--c', R.C.spot[h.spot] || R.C.spot.svc);
        const tx = el('span', 'hq-imap-row-tx');
        tx.append(el('b', '', h.name ? T(h.name, lang) : T(h.group, lang)), el('small', '', T(h.group, lang)));
        b.addEventListener('click', () => { S.sel = h; const v = S.view; v.cx = h.x; v.cz = h.z; v.s = Math.min(60, Math.max(v.s, MIN_ZOOM_ARY)); v.rev++; selLine(); requestDraw(); });
        b.append(ic, tx); li.append(b); ul.append(li);
      }
      sec.append(ul); side.append(sec);
    }
  }

  // chú giải — màu đúng như trên canvas
  const kinds = new Set(sc.hit.filter((h) => h.kind === 'spot').map((h) => h.spot));
  const leg = el('section', 'hq-imap-sec'), ul = el('ul', 'hq-imap-legend');
  leg.append(el('h4', '', T(K.legend, lang)));
  const add = (css, label) => { const li = el('li'), i = el('i'); i.style.cssText = css; li.append(i, document.createTextNode(label)); ul.append(li); };
  for (const role of sc.legend) {
    if (role === 'spot' && kinds.size) continue;
    const e = R.legendEntry(role, lang);
    if (e && e.label) add(e.css, e.label);
  }
  for (const k of kinds) add(`background:${R.C.spot[k] || R.C.spot.svc};border-radius:50%`, T(SPOT_LABEL[k] || K.spots, lang));
  if (ul.childNodes.length) { leg.append(ul); side.append(leg); }

  if (S.finePointer) {
    const ul2 = el('ul', 'hq-imap-keys');
    for (const key of [K.keyClose, K.keyFloor, K.keyZoom, K.keyUp]) if (key !== K.keyFloor || (sc.floors?.length || 0) > 1) ul2.append(el('li', '', T(key, lang))); // bản đồ khuôn viên không có danh sách tầng
    side.append(ul2);
  }
  selLine();
}

function stepFloor(d) {
  const S = cur, sc = S.scene, list = sc.floors;
  const i = list.findIndex((f) => f.i === sc.floorI), j = Math.max(0, Math.min(list.length - 1, i + d));
  if (j !== i) show(M.previewWhere(sc.lot, sc.kind, sc.id, list[j].i));
}

function show(where) {
  const S = cur;
  if (!where) return;
  S.shown = where; S.scene = M.sceneFor(where); S.sel = null;
  const k = S.view, v = M.fitView(S.scene, k.w, k.h, S.pad);
  v.rev = k.rev + 1; S.view = v; S.fitS = v.s;
  relabel(); renderCrumbs(); renderPanel();
  requestDraw();
}

function renderAll() { if (!cur) return; relabel(); renderCrumbs(); renderPanel(); requestDraw(); }

// ---------------------------------------------------------------- chạm / kéo / chụm / lăn
function hitAt(sc, v, px, py) {
  const fx = v.cx + (px - v.w / 2) / v.s, fz = v.cz + (py - v.h / 2) / v.s;
  let best = null, bestA = Infinity;
  for (const h of sc.hit) {
    const c = Math.cos(h.ry || 0), s = Math.sin(h.ry || 0), dx = fx - h.x, dz = fz - h.z, ax = c * dx - s * dz, az = s * dx + c * dz;
    const pad = h.kind === 'slot' || h.kind === 'item' || h.kind === 'spot' ? 12 / v.s : 0;       // đích chạm ≥ 12 px mỗi bên
    if (Math.abs(ax) <= h.hw + pad && Math.abs(az) <= h.hd + pad) { const a = h.hw * h.hd; if (a < bestA) { bestA = a; best = h; } }
  }
  return best;
}

function tap(q) {
  const S = cur, h = hitAt(S.scene, S.view, q.x, q.y);
  if (!h) { if (S.sel) { S.sel = null; selLine(); requestDraw(); } return; }
  if (h.kind === 'building' || h.kind === 'tien-hall' || h.kind === 'tien-tower') {
    const w = M.previewWhere(S.scene.lot, h.kind, h.id, liveIn(S, h.kind, h.id) ? S.st.where.floorI : 0);
    if (w) show(w);
    return;
  }
  S.sel = h; selLine(); requestDraw();
}

function zoomAt(k, px, py, from) {
  const S = cur, v = S.view, s0 = from ? from.s : v.s;
  const s2 = Math.max(S.fitS * 0.5, Math.min(60, s0 * k));
  const wx = (from ? from.cx : v.cx) + (px - v.w / 2) / s0, wz = (from ? from.cz : v.cz) + (py - v.h / 2) / s0;
  v.cx = wx - (px - v.w / 2) / s2; v.cz = wz - (py - v.h / 2) / s2; v.s = s2; v.rev++;
  requestDraw();
}

// ---------------------------------------------------------------- đóng
export function closeBig() {
  const S = cur;
  if (!S) return;
  cur = null;
  clearInterval(S.timer); cancelAnimationFrame(S.raf);
  removeEventListener('resize', S.onRes);
  removeEventListener('keydown', onKey);
  S.offLang?.();
  releaseBig();
  S.ov.remove();
  const pf = S.prevFocus;
  if (pf && pf !== document.body && typeof pf.focus === 'function' && pf.isConnected) pf.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- phím (chỉ khi bản đồ mở)
function onKey(e) {
  const S = cur;
  if (!S || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { e.preventDefault(); closeBig(); return; }
  if (e.key === 'Tab') { trap(e); return; }
  const tag = e.target && e.target.tagName;
  if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
  const k = e.key;
  if (k === 'm' || k === 'M') { e.preventDefault(); closeBig(); return; }
  if (k === '[') { e.preventDefault(); stepFloor(-1); return; }
  if (k === ']') { e.preventDefault(); stepFloor(1); return; }
  if (k === '+' || k === '=') { e.preventDefault(); zoomAt(1.5, S.view.w / 2, S.view.h / 2); return; }
  if (k === '-' || k === '_') { e.preventDefault(); zoomAt(1 / 1.5, S.view.w / 2, S.view.h / 2); return; }
  if (k === 'Backspace') {
    e.preventDefault();
    const sc = S.scene;
    if (sc.level === 2) show({ level: 1, h: sc.h, lot: sc.lot });
    else if (S.openCity) { const fn = S.openCity; closeBig(); fn(); }
  }
}
function trap(e) {
  const S = cur;
  if (!S) return;
  const list = S.ov.querySelectorAll('button, select, [href], input, [tabindex]:not([tabindex="-1"])');
  if (!list.length) return;
  const first = list[0], last = list[list.length - 1], a = document.activeElement;
  if (e.shiftKey && (a === first || !S.ov.contains(a))) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (a === last || !S.ov.contains(a))) { e.preventDefault(); first.focus(); }
}

// ---------------------------------------------------------------- mở
/**
 * Mở bản đồ lớn nơi người chơi đang đứng. opt: { player: hàm | object, openCity?: hàm quay về bản đồ thành phố }.
 * Ngôn ngữ luôn lấy trực tiếp từ i18n.getLang() (đổi ngôn ngữ là vẽ lại tức thì).
 * Trả false (và không mở gì) khi người chơi không trong khuôn viên / phòng nào.
 */
export function openBig(root, opt = {}) {
  if (cur) return true;
  const player = typeof opt.player === 'function' ? opt.player : () => opt.player || null;
  const start = M.detectWhere(player());
  if (start.level === 0) return false;
  const lang = getLang();
  const ov = el('div', 'hq-mapfull hq-imap');
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('data-hq-no-i18n', '');
  const cv = el('canvas', 'hq-imap-cv');
  cv.setAttribute('role', 'img');
  const crumbs = el('nav', 'hq-imap-crumbs'), top = el('div', 'hq-imap-top');
  const bx = el('button', 'hq-btn hq-imap-x', '✕'), bIn = el('button', 'hq-btn', '+'), bOut = el('button', 'hq-btn', '−'), bMe = el('button', 'hq-btn', '◎');
  const zoom = el('div', 'hq-imap-zoom'), side = el('aside', 'hq-imap-side'), live = el('div', 'hq-imap-live');
  for (const b of [bx, bIn, bOut, bMe]) b.type = 'button';
  live.setAttribute('aria-live', 'polite');
  top.append(crumbs, bx); zoom.append(bIn, bOut, bMe);
  ov.append(cv, top, zoom, side, live);
  (root || document.body).appendChild(ov);

  const S = cur = {
    ov, cv, g: cv.getContext('2d'), crumbs, side, live, bx, bIn, bOut, bMe, player, lang,
    view: null, scene: null, shown: null, sel: null, selLine: null, raf: 0, timer: 0, dpr: 1, fitS: 1, pad: 24,
    st: { where: start, pending: null }, openCity: typeof opt.openCity === 'function' ? opt.openCity : null,
    prevFocus: document.activeElement, offLang: null, lastAnnounce: '', onRes: null,
    finePointer: typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches,
  };
  stats.opens++;

  const fit = () => {                                                      // đo canvas + về khung nhìn vừa cảnh
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    S.pad = Math.max(18, Math.min(46, Math.round(Math.min(w, h) * 0.07)));
    const v = M.fitView(S.scene, w, h, S.pad); v.rev = S.view ? S.view.rev + 1 : 0; S.view = v; S.fitS = v.s; S.dpr = dpr;
  };
  S.onRes = () => { if (!cur) return; fit(); renderAll(); };
  S.scene = M.sceneFor(start); S.shown = start;
  fit();
  renderAll();

  // nút
  const locate = () => { const l = S.st.where; if (l.level > 0 && M.whereKey(l) !== M.whereKey(S.shown)) show(l); else { fit(); renderAll(); } };
  bx.addEventListener('click', closeBig);
  bIn.addEventListener('click', () => zoomAt(1.5));
  bOut.addEventListener('click', () => zoomAt(1 / 1.5));
  bMe.addEventListener('click', locate);

  // kéo 1 ngón · chụm 2 ngón · lăn · chạm chọn
  const pts = new Map(), two = [null, null];
  let moved = 0, pinch0 = null;
  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('pointerdown', (e) => {
    cv.setPointerCapture(e.pointerId);
    const q = pos(e); pts.set(e.pointerId, q); moved = 0;
    if (pts.size === 2) { let i = 0; for (const p of pts.values()) two[i++] = p; pinch0 = { d: Math.max(8, Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y)), s: S.view.s, cx: S.view.cx, cz: S.view.cz, mx: (two[0].x + two[1].x) / 2, my: (two[0].y + two[1].y) / 2 }; }
  });
  cv.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const q = pos(e), dx = q.x - p.x, dy = q.y - p.y;
    p.x = q.x; p.y = q.y; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 2 && pinch0) { let i = 0; for (const v of pts.values()) two[i++] = v; zoomAt(Math.max(8, Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y)) / pinch0.d, pinch0.mx, pinch0.my, pinch0); return; }
    S.view.cx -= dx / S.view.s; S.view.cz -= dy / S.view.s; S.view.rev++;
    requestDraw();
  });
  const up = (e) => {
    const was = pts.size;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch0 = null;
    if (was === 1 && moved < TAP_PX) tap(pos(e));
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch0 = null; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const q = pos(e); zoomAt(e.deltaY < 0 ? 1.3 : 1 / 1.3, q.x, q.y); }, { passive: false });

  // theo người chơi khi họ thật sự đổi chỗ / tầng trong lúc bản đồ đang mở (4 lần/giây)
  S.timer = setInterval(() => {
    if (!cur) return;
    const st = M.nextState(S.st, M.detectWhere(S.player()));
    S.st = st;
    if (!st.changed) return;
    if (st.where.level === 0) { closeBig(); return; }                       // đã rời khuôn viên / phòng
    announce(placeText(st.where, S.lang, true));
    show(st.where);
  }, 250);
  addEventListener('resize', S.onRes);
  addEventListener('keydown', onKey);
  S.offLang = onLangChange(() => { if (!cur) return; S.lang = getLang(); renderAll(); });
  requestAnimationFrame(() => { if (cur === S) bx.focus({ preventScroll: true }); });
  return true;
}
