// ============================================================================
// Estate walkthrough panels. The drawings are explanatory; gameplay remains 3D.
// estateLiftBody({ floors, cur, go })
// estateObjectBody({ name, location, description, actionLabel, action, variants,
//   current, change, stored, canEdit, edit })
// estatePlanBody(m): site geometry is estate-local; floor geometry is building-local.
// A level's `b` is its building record, not an index into layout.buildings.
// ============================================================================
import { getLang, tx } from './i18n.js';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const wrapCtx = (g) => {
  if (!g || g._hqTx) return g;
  const orig = g.fillText.bind(g);
  g.fillText = (s, x, y, mw) => (mw !== undefined ? orig(tx(String(s ?? ''), getLang()), x, y, mw) : orig(tx(String(s ?? ''), getLang()), x, y));
  g._hqTx = true;
  return g;
};
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
const textNode = (tag, text, className) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  n.textContent = String(text ?? '');
  return n;
};
const numberText = (n, digits = 1) => n == null || n === '' || !Number.isFinite(Number(n)) ? '—' : Number(n).toFixed(digits).replace(/\.0$/, '');

/** Thang máy tầng — floors [{i, name, y}], cur = tầng đang đứng, go(i) gọi khi bấm tên tầng khác. */
export function estateLiftBody({ floors, cur, go }) {
  const list = (floors || []).slice().sort((a, b) => a.i - b.i);
  let at = list.some((f) => f.i === cur) ? cur : list[0]?.i;
  const root = el('<div class="hq-he"></div>');
  const where = el('<p class="hq-sub" data-r="w"></p>');
  const row = el('<div class="hq-chips-row" role="group" aria-label="Chọn tầng để đi"></div>');
  const draw = () => {
    row.replaceChildren();
    const f = list.find((x) => x.i === at);
    where.innerHTML = f ? `Đang ở <b>${esc(f.name)}</b> · sàn cao ${esc(f.y)} m` : 'Chưa có tầng nào.';
    for (const x of list) {
      const on = x.i === at;
      const b = el(`<button class="hq-choice" type="button" aria-pressed="${on}"${on ? ' aria-current="true"' : ''}>${on ? '▾ ' : ''}${esc(x.name)} <small>${esc(x.y)} m</small></button>`);
      b.onclick = () => { if (x.i === at) return; at = x.i; draw(); go(x.i); };
      row.append(b);
    }
  };
  root.append(where, row);
  draw();
  return root;
}

/** Interact with an estate object — supports action, 3 craft styles, store/restore, AND replacing the furniture kind. */
export function estateObjectBody(o) {
  let current = o.current;
  let currentKind = o.currentKind || '';
  let stored = o.stored === true || o.inStorage === true || o.isStored === true || current === 4 || current === '4';
  const root = el(`<div class="hq-he">
    <div class="hq-he-top"><b data-r="nm">${esc(o.name)}</b><small>${esc(o.location || '')}</small></div>
    <p class="hq-sub" data-r="desc">${esc(o.description || '')}</p>
    ${o.previewNote ? `<p class="hq-note">${esc(o.previewNote)}</p>` : ''}
    <div class="hq-feedback" data-r="fb"${stored ? '' : ' hidden'}>${stored ? 'Đồ vật đang được cất; lấy ra trước khi sử dụng.' : ''}</div>
    <div class="hq-actions"><button class="hq-btn hq-primary" type="button" data-r="act"${stored ? ' disabled aria-disabled="true" title="Đồ vật đang được cất"' : ''}>${esc(o.actionLabel || 'Dùng')}</button></div>
    <div data-r="own"></div>
  </div>`);
  const $ = (r) => root.querySelector(`[data-r=${r}]`), act = $('act'), fb = $('fb'), nm = $('nm'), desc = $('desc');
  const setStored = (value) => {
    stored = value;
    act.disabled = value;
    if (value) {
      act.setAttribute('aria-disabled', 'true');
      act.title = 'Đồ vật đang được cất';
      fb.textContent = 'Đồ vật đang được cất; chọn mẫu khác để đặt lại vào vị trí.';
      fb.hidden = false;
    } else {
      act.removeAttribute('aria-disabled');
      act.removeAttribute('title');
      fb.hidden = true;
    }
  };
  act.onclick = () => {
    if (stored || act.disabled) return;
    let r;
    try { r = o.action(); } catch { r = { status: 'Chưa làm được — thử lại sau.', tone: 'bad' }; }
    if (r && typeof r === 'object') {
      if (typeof r.status === 'string' && r.status) {
        fb.textContent = r.status; fb.hidden = false;
        fb.className = `hq-feedback ${['good', 'mid', 'bad'].includes(r.tone) ? r.tone : /không|hỏng|chưa/i.test(r.status) ? 'bad' : 'mid'}`;
      } else fb.hidden = true;
      if (typeof r.label === 'string' && r.label) act.textContent = r.label;
    }
  };
  if (o.canEdit) {
    const box = $('own');
    let drawVariants = null;
    if (Array.isArray(o.variants) && o.variants.length) {
      box.append(textNode('h4', 'Đổi kiểu chế tác / cất kho'));
      const row = el('<div class="hq-chips-row" role="group" aria-label="Đổi lựa chọn bài trí"></div>');
      const draw = () => {
        row.replaceChildren();
        for (const v of o.variants) {
          const b = el(`<button class="hq-choice" type="button" aria-pressed="${String(Object.is(v.id, current))}">${esc(v.label)}</button>`);
          b.onclick = () => {
            if (Object.is(v.id, current) || typeof o.change !== 'function') return;
            let result;
            try { result = o.change(v.id); } catch { result = false; }
            if (result === false) return;
            current = v.id;
            setStored(current === 4 || current === '4');
            draw();
          };
          row.append(b);
        }
      };
      drawVariants = draw;
      draw();
      box.append(row);
    }
    if (Array.isArray(o.kindChoices) && o.kindChoices.length > 1 && typeof o.changeKind === 'function') {
      box.append(textNode('h4', 'Thay thế bằng món đồ khác'));
      const kRow = el('<div class="hq-chips-row" role="group" aria-label="Thay thế loại đồ nội thất"></div>');
      const drawKinds = () => {
        kRow.replaceChildren();
        for (const k of o.kindChoices) {
          const on = k.id === currentKind;
          const b = el(`<button class="hq-choice" type="button" aria-pressed="${on}">${esc(k.label)}</button>`);
          b.onclick = () => {
            if (k.id === currentKind) return;
            let res;
            try { res = o.changeKind(k.id); } catch { res = false; }
            if (res === false) return;
            currentKind = k.id;
            if (res && typeof res === 'object') {
              if (res.name) nm.textContent = res.name;
              if (res.actionLabel) act.textContent = res.actionLabel;
              if (res.description) desc.textContent = res.description;
              if (res.status) { fb.textContent = res.status; fb.className = 'hq-feedback good'; fb.hidden = false; }
            }
            if (stored) { current = 0; setStored(false); drawVariants?.(); }
            drawKinds();
          };
          kRow.append(b);
        }
      };
      drawKinds();
      box.append(kRow);
    }
    if (typeof o.edit === 'function') {
      const eb = el('<button class="hq-btn" type="button">🪑 Sửa bố cục tự bày gian này</button>');
      eb.onclick = () => o.edit();
      const acts = el('<div class="hq-actions"></div>'); acts.append(eb); box.append(acts);
    }
  }
  return root;
}

const SLOT_COL = {
  door: '#d6a84a', window: '#9fc4de', bed: '#c99ac9', bath: '#6fb3a8', kitchen: '#d8a06f',
  seat: '#b8a98f', desk: '#d9c9a8', storage: '#8a8f96', cabinet: '#968470',
  lantern: '#e5bc66', vase: '#6ea8a1', screen: '#b8846a', planter: '#6c9c64',
  chime: '#d4a259', teatable: '#8cb380', altar: '#c86b58', bookshelf: '#8a7ca8',
};
const SLOT_NAME = {
  door: 'Cửa', window: 'Cửa sổ', bed: 'Giường nghỉ', bath: 'Phòng tắm', kitchen: 'Bếp', seat: 'Ghế tựa',
  desk: 'Án thư', storage: 'Kho', cabinet: 'Tủ gỗ', lantern: 'Đèn chân', vase: 'Bình gốm', screen: 'Bình phong',
  planter: 'Chậu cây', chime: 'Giá chuông', teatable: 'Bàn trà đạo', altar: 'Hương án', bookshelf: 'Tủ sách cổ',
  hall: 'Sảnh', stair: 'Cầu thang', courtyard: 'Sân trong', balcony: 'Ban công',
};
const MATERIAL_NAME = {
  pond: 'ao cảnh', lotus: 'hồ sen', canal: 'mương nước', pool: 'bể nước', parterre: 'vườn hoa', zen: 'vườn đá khô', lawn: 'thảm cỏ',
  brick: 'gạch', stone: 'đá', gravel: 'sỏi', wood: 'gỗ', cypress: 'tùng bách', pine: 'tùng', willow: 'liễu', bamboo: 'tre', maple: 'phong',
  ginkgo: 'ngân hạnh', sakura: 'anh đào', olive: 'ô liu', birch: 'bạch dương', hedge: 'hàng cây', rock: 'đá cảnh',
};
const slotName = (kind) => kind && typeof kind === 'object' ? textValue(kind) || 'Không gian' : SLOT_NAME[String(kind || '').toLowerCase()] || String(kind || 'Không gian');
const kindName = (kind) => typeof kind === 'object' ? textValue(kind) || 'cảnh quan' : MATERIAL_NAME[String(kind || '').toLowerCase()] || String(kind || 'cảnh quan');
  const waterShapeOf = (water) => {
  const raw = water?.shape ?? water?.form ?? water?.geometry ?? water?.type;
  const details = raw && typeof raw === 'object' ? raw : water?.shapeDetails && typeof water.shapeDetails === 'object' ? water.shapeDetails : {};
  const type = String(typeof raw === 'string' ? raw : details.type || details.kind || details.shape || details.form || '').toLowerCase();
  const numeric = (...values) => { for (const value of values) if (value != null && value !== '' && Number.isFinite(Number(value))) return Number(value); return 0; };
  const points = details.points || details.vertices || water?.points || water?.vertices;
  const kind = water?.kind || details.kind || '';
  const shape = type || (['pond', 'lotus'].includes(String(typeof kind === 'object' ? kind.type || kind.kind : kind).toLowerCase()) ? 'ellipse' : 'rect');
  const halfW = numeric(water?.hw, details.hw, details.halfWidth), halfD = numeric(water?.hd, details.hd, details.halfDepth);
  const w = numeric(water?.w, water?.width, details.w, details.width) || (numeric(water?.rx, details.rx, halfW, details.r, details.radius) * 2);
  const d = numeric(water?.d, water?.depth, water?.length, details.d, details.depth, details.length) || (numeric(water?.rz, details.rz, halfD, details.r, details.radius) * 2);
  return {
    ...details, type: shape, kind, x: numeric(water?.x, details.x, details.cx), z: numeric(water?.z, details.z, details.cz),
    w, d, hw: halfW || (water?.w == null && details.w == null ? w / 2 : 0), hd: halfD || (water?.d == null && details.d == null ? d / 2 : 0),
    rx: numeric(water?.rx, details.rx) || w / 2, rz: numeric(water?.rz, details.rz) || d / 2,
    radius: numeric(water?.r, water?.radius, details.r, details.radius) || Math.max(w, d) / 2,
    rotation: numeric(water?.ry, water?.rotation, details.ry, details.rotation), points,
    bridge: water?.bridge || details.bridge, detail: water?.detail || water?.details || details.detail || details.details,
  };
};
  const waterShapeName = (w) => {
    const shape = waterShapeOf(w), kind = kindName(shape.kind);
    const geom = /ellipse|oval|pond|lotus/i.test(shape.type) ? 'mặt bầu dục'
      : /circle|round/i.test(shape.type) ? 'mặt tròn'
        : /polygon|freeform|irregular|organic|path/i.test(shape.type) ? 'đường viền tự do'
          : /fountain/i.test(shape.type) ? 'đài phun tròn'
            : /gravel|rock/i.test(shape.type) ? 'cảnh quan đá'
              : /hedge/i.test(shape.type) ? 'bồn cây hình chữ nhật' : 'mặt chữ nhật';
    const size = Number(shape.w) > 0 && Number(shape.d) > 0 ? ` · ${dimensionPair(shape)}`
      : Number(shape.rx) > 0 && Number(shape.rz) > 0 ? ` · trục ${numberText(shape.rx * 2)} × ${numberText(shape.rz * 2)} m`
        : Number(shape.radius) > 0 ? ` · đường kính ${numberText(shape.radius * 2)} m` : '';
    return `${kind} · ${geom}${size}${shape.bridge ? ' · có cầu bắc qua' : ''}`;
  };
const slotCol = (k) => SLOT_COL[k] || '#9a8fd8';
const SURFACE_COL = { stone: '#ab997c', brick: '#a46c52', gravel: '#beb49c', wood: '#a98560', grass: '#758854', lawn: '#788b58' };
const textValue = (value, depth = 0) => {
  if (value == null || depth > 3) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return Number.isFinite(value) ? numberText(value, 2) : '';
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (Array.isArray(value)) return value.map((item) => textValue(item, depth + 1)).filter(Boolean).join(' · ');
  if (typeof value === 'object') {
    if (value.text != null && Object.keys(value).length <= 3) return textValue(value.text, depth + 1);
    const names = { kind: 'Dạng', shape: 'Hình dạng', name: 'Tên', title: 'Tên', material: 'Vật liệu', materials: 'Vật liệu',
      facade: 'Mặt tiền', composition: 'Bố cục', concept: 'Ý tưởng', direction: 'Hướng', width: 'Ngang', depth: 'Sâu', length: 'Dài',
      w: 'Ngang', d: 'Sâu', h: 'Cao', height: 'Cao', rx: 'Bán trục ngang', rz: 'Bán trục dọc', x: 'x', z: 'z', y: 'Cao độ',
      style: 'Kiểu', finish: 'Hoàn thiện', detail: 'Chi tiết', description: 'Mô tả', rooms: 'Không gian' };
    return Object.entries(value).slice(0, 12).map(([key, item]) => {
      if (item == null || typeof item === 'function') return '';
      const label = names[key] || key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
      const result = textValue(item, depth + 1);
      return result ? `${label}: ${result}` : '';
    }).filter(Boolean).join(' · ');
  }
  return '';
};
const dimensionPair = (r) => `${numberText(r?.w)} × ${numberText(r?.d)} m`;
const styleRotation = (r) => Number.isFinite(r?.ry) ? r.ry : 0;
const coordPoint = (point) => Array.isArray(point) ? { x: Number(point[0]), z: Number(point[1]) }
  : point && typeof point === 'object' ? { x: Number(point.x), z: Number(point.z) } : null;
const pathPoints = (path) => Array.isArray(path?.points) ? path.points.map(coordPoint).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.z)) : [];

export function estatePlanBody(m) {
  const L = m.layout || {}, W = Number(m.W || L.W) || 60, D = Number(m.D || L.D) || 60;
  const levels = (L.levels || []).filter((lv) => lv && Array.isArray(lv.floors) && lv.floors.length);
  const buildingList = [...(L.buildings || []), ...(L.towers || [])].filter(Boolean);
  const hostOf = (lv) => {
    const ref = lv?.b;
    if (ref && typeof ref === 'object') return ref;
    if (ref != null) {
      const match = buildingList.find((b) => b.id === ref);
      if (match) return match;
      const indexed = buildingList[Number(ref)];
      if (indexed) return indexed;
    }
    return buildingList.find((b) => b.id === lv?.id) || { x: 0, z: 0, w: 12, d: 12, name: lv?.id || 'Công trình' };
  };
  const siteBuildings = [];
  const seenBuildings = new Set();
  for (const building of [...buildingList, ...levels.map(hostOf)]) {
    if (!building || seenBuildings.has(building)) continue;
    seenBuildings.add(building);
    if (building.id != null && siteBuildings.some((item) => item.id === building.id)) continue;
    siteBuildings.push(building);
  }
  const sel = { lv: 0, f: 0 };
  if (levels[0]) {
    const fi = levels[0].floors.findIndex((f) => f.i === 0);
    sel.f = fi < 0 ? 0 : fi;
  }
  const root = el(`<div class="hq-he hq-estate-plan">
    <header class="hq-he-top"><div><small>KHUÔN VIÊN · HỒ SƠ KIẾN TRÚC</small><br><b data-r="title"></b></div><small data-r="stamp"></small></header>
    <p class="hq-sub" data-r="meta"></p>
    <div data-r="facts" class="hq-he"></div>
    <div class="hq-actions" style="justify-content:space-between;align-items:center">
      <label class="hq-plan-select" style="flex:1">Chọn công trình để xem mặt bằng riêng
        <select class="hq-input" data-r="building" aria-label="Chọn công trình"></select>
      </label>
      <label class="hq-chip" style="cursor:pointer;display:inline-flex;align-items:center;gap:6px"><input type="checkbox" data-r="fs-layer" checked> 🧭 Lớp Phong Thủy Cách Cục</label>
    </div>
    <div data-r="building-facts" class="hq-he" aria-live="polite"></div>
    <figure style="margin:0;min-width:0"><figcaption class="hq-sub">TỔNG MẶT BẰNG · khu đất, cảnh quan, lối tiếp cận và dấu công trình</figcaption>
      <canvas class="hq-he-cv" width="840" height="700" data-r="site" aria-label="Tổng mặt bằng khuôn viên theo mét, có la bàn, kích thước khu đất, nhà, cảnh quan và lối đi"></canvas></figure>
    <div class="hq-chips-row" data-r="site-legend" aria-label="Chú giải tổng mặt bằng"></div>
    <section data-r="floor-panel" aria-label="Mặt bằng tầng công trình được chọn">
      <h3 class="hq-sub" data-r="floor-title">MẶT BẰNG RIÊNG THEO TẦNG</h3>
      <div class="hq-tabs" data-r="fl" role="group" aria-label="Chọn tầng xem mặt bằng" hidden></div>
      <figure style="margin:0;min-width:0"><figcaption class="hq-note" data-r="floor-caption"></figcaption>
        <canvas class="hq-he-cv" width="840" height="620" data-r="floor" aria-label="Mặt bằng phóng lớn của công trình đã chọn, vẽ tường, cửa, lối đi, thang và kích thước thực"></canvas></figure>
      <p class="hq-note" data-r="dims"></p>
      <div class="hq-chips-row" data-r="lg" aria-label="Chú giải không gian tầng"></div>
    </section>
    <figure data-r="section-wrap" style="margin:0;min-width:0"><figcaption class="hq-sub">MẶT ĐỨNG · cao độ và nhịp tầng theo tỉ lệ thực</figcaption>
      <canvas class="hq-he-cv" width="840" height="320" data-r="sec" aria-label="Mặt đứng công trình theo cao độ thật, có cốt nền, sàn và tầng"></canvas></figure>
    <details class="hq-ref"><summary>Hồ sơ thiết kế khu đất</summary><div data-r="site-facts" class="hq-he"></div></details>
    <p class="hq-note">Chọn nhà hoặc tháp trên tổng mặt bằng, hoặc dùng danh sách công trình. Mặt bằng chi tiết luôn thuộc đúng công trình đã chọn.</p>
  </div>`);
  const $ = (r) => root.querySelector(`[data-r=${r}]`);
  const siteCanvas = $('site'), siteG = wrapCtx(siteCanvas.getContext('2d'));
  const floorCanvas = $('floor'), floorG = wrapCtx(floorCanvas.getContext('2d'));
  const sectionCanvas = $('sec'), sectionG = wrapCtx(sectionCanvas.getContext('2d'));
  const buildingSelect = $('building');
  const siteDesign = L.site || {};
  const siteWaterParts = () => {
    const parts = [], phu = m.kind === 'phu';
    for (const water of L.water || []) {
      const rawShape = water?.shape ?? water?.form ?? water?.geometry ?? water?.shapeDetails ?? water?.type;
      if (rawShape != null) { parts.push(waterShapeOf(water)); continue; }
      const kind = String(typeof water?.kind === 'object' ? water.kind.type || water.kind.kind || '' : water?.kind || '').toLowerCase();
      const x = Number(water?.x) || 0, z = Number(water?.z) || 0, w = Number(water?.w) || 0, d = Number(water?.d) || 0;
      const onAxis = Math.abs(x) < 0.1, pathWidth = phu ? 2.6 : 1.2;
      if (kind === 'pond' || kind === 'lotus') {
        parts.push({ shape: 'ellipse', kind, x, z, rx: w / 2, rz: d / 2, w, d,
          bridge: onAxis ? { x: 0, z0: z + d / 2 + 1.5, z1: z - d / 2 - 1.5, w: phu ? 2.8 : 1.6 } : null });
      } else if (kind === 'pool' || kind === 'canal') {
        if (onAxis) for (const side of [-1, 1]) parts.push({ shape: 'rect', kind, x: side * (pathWidth + (w / 2 - pathWidth) / 2), z, w: Math.max(0, w / 2 - pathWidth), d });
        else parts.push({ shape: 'rect', kind, x, z, w, d });
        if (kind === 'canal' && onAxis) parts.push({ shape: 'fountain', kind, x: 0, z, r: phu ? 2.2 : 0.9 });
      } else if (kind === 'parterre') {
        if (onAxis) {
          for (const sideX of [-1, 1]) for (const sideZ of [-1, 1]) parts.push({ shape: 'hedge', kind,
            x: sideX * (pathWidth + (w / 2 - pathWidth) / 2), z: z + sideZ * d / 4,
            w: Math.max(0.8, w / 2 - pathWidth - 1), d: Math.max(0.8, d / 2 - 1.4) });
        } else parts.push({ shape: 'hedge', kind, x, z: z - d / 4, w: Math.max(0.8, w - 0.6), d: Math.max(0.8, d / 2 - 0.6) });
        parts.push({ shape: 'fountain', kind, x, z: onAxis ? z : z + d / 4, r: phu ? 2.6 : 0.8 });
      } else if (kind === 'zen') {
        parts.push({ shape: 'gravel', kind, x, z, w, d });
        const k = phu ? 1 : 0.35;
        for (let i = 0; i < 5; i++) parts.push({ shape: 'rock', kind, x: x + (i - 2) * w / 5.5 + (i % 2 ? 1.2 : -0.8) * k,
          z: z + (i % 2 ? d / 5 : -d / 6), r: (0.9 + (i % 3) * 0.4) * k });
      } else parts.push(waterShapeOf(water));
    }
    return parts;
  };
  const siteWater = siteWaterParts();
  const buildingLabel = (lv) => {
    const b = hostOf(lv);
    return b.name || lv.id || 'Công trình';
  };
  const floorLabel = (f) => `${f.i === 0 ? 'Tầng trệt' : `Tầng ${Number(f.i) + 1}`} · ${f.name || 'Không gian chung'}`;
  const initialName = m.name || siteDesign.title || 'Khuôn viên';
  $('title').textContent = initialName;
  $('stamp').textContent = m.h != null ? `Hồ sơ lô ${m.h}` : 'MẶT BẰNG TỔNG THỂ';
  $('meta').textContent = `${numberText(W, 0)} × ${numberText(D, 0)} m  ·  ${numberText(W * D, 0)} m²  ·  ${textValue(m.S?.name || m.style) || 'Khuôn viên biệt phủ'}`;
  const fact = (parent, label, value) => {
    const content = textValue(value);
    if (!content) return;
    const row = document.createElement('div');
    row.style.cssText = 'display:grid;grid-template-columns:minmax(6rem,0.32fr) minmax(0,1fr);gap:6px;line-height:1.45;overflow-wrap:anywhere';
    const title = textNode('b', label);
    title.style.color = 'var(--hq-gold)';
    row.append(title, textNode('span', content));
    parent.append(row);
  };
  const siteFacts = $('site-facts');
  for (const [label, value] of [
    ['Địa thế', siteDesign.title], ['Cách cục phong thủy', siteDesign.cachCuc], ['Nguồn cảm hứng', siteDesign.precedent], ['Ý đồ tổng mặt bằng', siteDesign.concept],
    ['Hướng và phong thủy', siteDesign.fengShui], ['Mặt đứng và vật liệu', siteDesign.facade], ['Vật liệu', siteDesign.materials],
    ['Tầm nhìn', siteDesign.view], ['Nét riêng lô đất', siteDesign.signature],
  ]) fact(siteFacts, label, value);
  if (siteDesign.cachCuc || siteDesign.fengShui || siteDesign.facade || siteDesign.concept || siteDesign.signature) {
    for (const [label, value] of [['Cách cục', siteDesign.cachCuc], ['Ý đồ', siteDesign.concept], ['Phong thủy', siteDesign.fengShui], ['Mặt tiền', siteDesign.facade], ['Nét riêng', siteDesign.signature]]) {
      const content = textValue(value);
      if (content) {
        const p = document.createElement('p');
        p.style.cssText = 'margin:0;line-height:1.45;overflow-wrap:anywhere';
        p.append(textNode('b', `${label} · `), document.createTextNode(content));
        $('facts').append(p);
      }
    }
  }
  if (siteDesign.perLot != null) fact($('facts'), 'Mẫu khu đất', siteDesign.perLot);
  if (m.facing?.text) fact($('facts'), 'Hướng nhà', m.facing.text);
  const selectFromLevel = levels.findIndex((lv) => lv === levels[sel.lv]);
  for (const [li, lv] of levels.entries()) {
    const option = document.createElement('option');
    option.value = String(li);
    const storeys = lv.floors.length;
    option.textContent = `${buildingLabel(lv)} · ${storeys} ${storeys === 1 ? 'tầng' : 'tầng'}`;
    buildingSelect.append(option);
  }
  if (selectFromLevel >= 0) buildingSelect.value = String(sel.lv);
  if (!levels.length) {
    buildingSelect.disabled = true;
    buildingSelect.append(el('<option value="">Chưa có công trình nhiều tầng</option>'));
  }

  const makeMetrics = (w, h, g) => ({ width: w, height: h, nominalWidth: w, nominalHeight: h, g, cssWidth: w, cssHeight: h, pixelRatio: 1 });
  const siteMetrics = makeMetrics(840, 700, siteG);
  const floorMetrics = makeMetrics(840, 620, floorG);
  const sectionMetrics = makeMetrics(840, 320, sectionG);
  const canvasSize = (canvas, metrics) => {
    const rect = canvas.getBoundingClientRect();
    const cssWidth = rect.width || canvas.clientWidth || metrics.nominalWidth;
    const cssHeight = cssWidth * metrics.nominalHeight / metrics.nominalWidth;
    const dpr = Math.max(1, Math.min(3, Number(globalThis.devicePixelRatio) || 1));
    const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
    const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    metrics.cssWidth = cssWidth;
    metrics.cssHeight = cssHeight;
    metrics.pixelRatio = dpr;
    metrics.g?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const fitCanvas = (canvas, M) => {
    canvasSize(canvas, M);
    M.cx = M.cssWidth / 2;
    M.cy = M.cssHeight / 2;
    M.g?.clearRect(0, 0, M.cssWidth, M.cssHeight);
  };
  const siteXY = (x, z, M = siteMetrics) => ({ x: M.cx + x * M.scale, y: M.cy + z * M.scale });
  const localXY = (host, x, z, M = siteMetrics) => {
    const c = Math.cos(styleRotation(host)), s = Math.sin(styleRotation(host));
    return siteXY((Number(host.x) || 0) + c * x + s * z, (Number(host.z) || 0) - s * x + c * z, M);
  };
  const unitToPlot = (x, z, M = siteMetrics) => siteXY(x, z, M);
  const line = (g, a, b, color, width = 1, dash = []) => {
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.stroke(); g.setLineDash([]);
  };
  const arrowLine = (g, a, b, color, width = 1.6) => {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    if (len < 1) return;
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = width; g.setLineDash([]);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - ux * 7 + nx * 3.5, b.y - uy * 7 + ny * 3.5);
    g.lineTo(b.x - ux * 7 - nx * 3.5, b.y - uy * 7 - ny * 3.5); g.closePath(); g.fill();
  };
  const corners = (r, rotation = 0, center = (x, z) => unitToPlot(x, z, siteMetrics)) => {
    const c = Math.cos(rotation), s = Math.sin(rotation), x = Number(r?.x) || 0, z = Number(r?.z) || 0;
    const hw = Math.max(0, Number(r?.w) || 0) / 2, hd = Math.max(0, Number(r?.d) || 0) / 2;
    return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => center(x + c * u + s * v, z - s * u + c * v));
  };
  const polygon = (g, pts, fill, stroke, width = 1, dash = []) => {
    if (!pts.length) return;
    g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.setLineDash(dash); g.stroke(); g.setLineDash([]); }
  };
  const rectAt = (g, r, rotation, M, center, fill, stroke, width = 1, dash = []) => {
    const project = (x, z) => center(x, z, M);
    polygon(g, corners(r, rotation, project), fill, stroke, width, dash);
  };
  const background = (M, color = '#201b20') => {
    const g = M.g;
    if (!g) return;
    g.fillStyle = color; g.fillRect(0, 0, M.cssWidth, M.cssHeight);
  };
  const drawCompass = (g, cx, cy, angle, label = 'B') => {
    const nx = Math.sin(angle), ny = -Math.cos(angle), inner = 7, outer = 25;
    const tail = { x: cx - nx * inner, y: cy - ny * inner }, point = { x: cx + nx * outer, y: cy + ny * outer };
    arrowLine(g, tail, point, '#f2e6cd', 1.7);
    g.fillStyle = '#b34438';
    g.beginPath(); g.moveTo(cx + nx * 30, cy + ny * 30); g.lineTo(cx + nx * 17 - ny * 4, cy + ny * 17 + nx * 4); g.lineTo(cx + nx * 17 + ny * 4, cy + ny * 17 - nx * 4); g.closePath(); g.fill();
    g.font = '700 11px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff5df';
    g.fillText(label, cx + nx * 37, cy + ny * 37);
  };
  const dimension = (g, a, b, label, vertical = false) => {
    line(g, a, b, '#e2d1ae', 1);
    const tick = 4;
    for (const p of [a, b]) {
      if (vertical) line(g, { x: p.x - tick, y: p.y + tick }, { x: p.x + tick, y: p.y - tick }, '#e2d1ae', 1.2);
      else line(g, { x: p.x - tick, y: p.y - tick }, { x: p.x + tick, y: p.y + tick }, '#e2d1ae', 1.2);
    }
    g.font = '600 10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff3db';
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (vertical) { g.save(); g.translate(mid.x, mid.y); g.rotate(-Math.PI / 2); g.fillText(label, 0, 0); g.restore(); }
    else g.fillText(label, mid.x, mid.y - 7);
  };

  const drawSiteDimensions = (g, M) => {
    const left = M.cx - W * M.scale / 2, right = M.cx + W * M.scale / 2;
    const top = M.cy - D * M.scale / 2, bottom = M.cy + D * M.scale / 2;
    const y = Math.min(M.cssHeight - 18, bottom + 25), x = Math.max(24, left - 28);
    line(g, { x: left, y: bottom }, { x: left, y }, '#91856f', 0.8);
    line(g, { x: right, y: bottom }, { x: right, y }, '#91856f', 0.8);
    dimension(g, { x: left, y }, { x: right, y }, `RỘNG ${numberText(W, 0)} m`);
    line(g, { x: left, y: top }, { x, y: top }, '#91856f', 0.8);
    line(g, { x: left, y: bottom }, { x, y: bottom }, '#91856f', 0.8);
    dimension(g, { x, y: top }, { x, y: bottom }, `SÂU ${numberText(D, 0)} m`, true);
  };
  const drawGrid = (g, M, width, depth) => {
    const step = width > 150 ? 20 : width > 45 ? 5 : 1;
    g.save();
    for (let x = -Math.ceil(width / 2 / step) * step; x <= width / 2; x += step) {
      const a = unitToPlot(x, -depth / 2, M), b = unitToPlot(x, depth / 2, M);
      line(g, a, b, x === 0 ? 'rgba(230,211,177,.18)' : 'rgba(230,211,177,.07)', x === 0 ? 0.9 : 0.6);
    }
    for (let z = -Math.ceil(depth / 2 / step) * step; z <= depth / 2; z += step) {
      const a = unitToPlot(-width / 2, z, M), b = unitToPlot(width / 2, z, M);
      line(g, a, b, z === 0 ? 'rgba(230,211,177,.18)' : 'rgba(230,211,177,.07)', z === 0 ? 0.9 : 0.6);
    }
    g.restore();
  };
  const drawSiteWater = (g, item) => {
    const normalized = item?.type ? item : waterShapeOf(item);
    const c = unitToPlot(normalized.x, normalized.z, siteMetrics);
    const kind = String(typeof normalized.kind === 'object' ? normalized.kind.type || normalized.kind.kind || normalized.kind.name || '' : normalized.kind || '').toLowerCase();
    const shape = String(normalized.type || 'rect').toLowerCase(), radius = Number(normalized.radius ?? normalized.r) || 0;
    const fill = kind === 'zen' || shape === 'gravel' ? '#a29a87' : kind === 'parterre' || shape === 'hedge' ? '#71835a' : shape === 'rock' ? '#837b6b' : '#397a91';
    const stroke = kind === 'zen' || shape === 'gravel' || shape === 'rock' ? '#d4c3a1' : '#a6dae3';
    g.save();
    if (/^(ellipse|oval)$/i.test(shape)) {
      const rx = Number(normalized.rx) || Number(normalized.w) / 2 || radius, rz = Number(normalized.rz) || Number(normalized.d) / 2 || radius;
      const k = siteMetrics.scale;
      g.translate(c.x, c.y); g.rotate(-Number(normalized.rotation || normalized.ry || 0));
      g.beginPath(); g.ellipse(0, 0, Math.max(1, rx * k), Math.max(1, rz * k), 0, 0, Math.PI * 2);
      g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = 1.1; g.stroke();
      g.beginPath(); g.ellipse(0, 0, Math.max(1, rx * k * 0.76), Math.max(1, rz * k * 0.76), 0, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(219,245,233,.32)'; g.lineWidth = 0.8; g.stroke();
    } else if (/^(circle|round|fountain|rock)$/i.test(shape) || /^(rock|fountain)$/i.test(kind) || radius > 0 && !(normalized.w || normalized.d)) {
      g.beginPath(); g.arc(c.x, c.y, Math.max(2, radius * siteMetrics.scale), 0, Math.PI * 2);
      g.fillStyle = shape === 'fountain' ? '#d8c28e' : fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = 0.9; g.stroke();
    } else if (/^(polygon|freeform|irregular|organic|path)$/i.test(shape) && Array.isArray(normalized.points)) {
      const pts = normalized.points.map(coordPoint).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.z)).map((p) => unitToPlot(p.x, p.z, siteMetrics));
      if (pts.length > 2) polygon(g, pts, fill, stroke, 1);
    } else {
      const rect = { x: normalized.x, z: normalized.z, w: Number(normalized.w) || Number(normalized.hw) * 2 || radius * 2,
        d: Number(normalized.d) || Number(normalized.hd) * 2 || radius * 2 };
      rectAt(g, rect, Number(normalized.rotation || normalized.ry) || 0, siteMetrics, unitToPlot, fill, stroke, 1);
      if (shape === 'gravel' && rect.w > 3 && rect.d > 3) {
        g.save();
        const corners0 = corners(rect, Number(normalized.rotation || normalized.ry) || 0, (x, z) => unitToPlot(x, z, siteMetrics));
        g.beginPath(); g.moveTo(corners0[0].x, corners0[0].y); corners0.slice(1).forEach((p) => g.lineTo(p.x, p.y)); g.closePath(); g.clip();
        g.strokeStyle = 'rgba(245,235,210,.30)'; g.lineWidth = 0.7;
        for (let z = c.y - rect.d * siteMetrics.scale / 2; z <= c.y + rect.d * siteMetrics.scale / 2; z += 5) {
          g.beginPath(); g.moveTo(c.x - rect.w * siteMetrics.scale / 2, z); g.lineTo(c.x + rect.w * siteMetrics.scale / 2, z); g.stroke();
        }
        g.restore();
      }
    }
    const bridge = normalized.bridge;
    if (bridge && Number.isFinite(Number(bridge.z0)) && Number.isFinite(Number(bridge.z1))) {
      const a = unitToPlot(bridge.x ?? normalized.x, Number(bridge.z0), siteMetrics), b = unitToPlot(bridge.x ?? normalized.x, Number(bridge.z1), siteMetrics);
      line(g, a, b, '#d7bf91', Math.max(2, (Number(bridge.w) || 1.5) * siteMetrics.scale));
      line(g, a, b, '#382f29', 0.7);
    }
    g.restore();
  };
  const drawSitePath = (g, path) => {
    const pts = pathPoints(path), width = Math.max(0.12, Number(path.width) || Number(path.w) || 1.5) * siteMetrics.scale;
    if (pts.length > 1) {
      g.beginPath(); pts.forEach((p, i) => { const q = unitToPlot(p.x, p.z, siteMetrics); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); });
      g.strokeStyle = SURFACE_COL[path.surface] || '#b5a98c'; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
      g.strokeStyle = 'rgba(255,239,205,.33)'; g.lineWidth = Math.max(0.6, Math.min(1.5, width * 0.12)); g.stroke();
    } else rectAt(g, path, styleRotation(path), siteMetrics, unitToPlot, SURFACE_COL[path.surface] || '#94836a', null);
  };
  const drawTree = (g, tree, i) => {
    const c = unitToPlot(Number(tree.x) || 0, Number(tree.z) || 0, siteMetrics), scale = Number(tree.scale) || 1;
    const radius = Math.max(2.4, Math.min(9, 1.35 * siteMetrics.scale * scale));
    g.beginPath(); g.arc(c.x + 0.8, c.y + 1.4, radius + 1.4, 0, Math.PI * 2); g.fillStyle = 'rgba(12,17,13,.35)'; g.fill();
    g.beginPath(); g.arc(c.x, c.y, radius, 0, Math.PI * 2); g.fillStyle = i % 2 ? '#69884e' : '#819763'; g.fill();
    g.strokeStyle = '#c6d49c'; g.lineWidth = 0.8; g.stroke();
    if (radius > 6) { g.fillStyle = '#eee3c5'; g.font = '8px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(tree.kind || ''), c.x, c.y + radius + 8); }
  };
  const drawBuildingOnSite = (g, building, isSelected) => {
    if (!(Number(building.w) > 0) || !(Number(building.d) > 0)) return;
    rectAt(g, building, styleRotation(building), siteMetrics, unitToPlot,
      isSelected ? '#d9caa7' : '#b6aa8d', isSelected ? '#edbd55' : '#504536', isSelected ? 2.4 : 1.1, isSelected ? [] : [3, 2]);
    const c = localXY(building, 0, 0), facing = localXY(building, 0, Math.max(0.5, Number(building.d) / 2 - 0.18));
    line(g, c, facing, '#493b30', Math.max(1, Math.min(2.1, siteMetrics.scale * 0.13)));
    const doorW = Math.min(Number(building.w), 2.4), leftDoor = localXY(building, -doorW / 2, Number(building.d) / 2), rightDoor = localXY(building, doorW / 2, Number(building.d) / 2);
    g.strokeStyle = '#f1d29a'; g.lineWidth = Math.max(2, doorW * siteMetrics.scale * 0.42);
    g.beginPath(); g.moveTo(leftDoor.x, leftDoor.y); g.lineTo(rightDoor.x, rightDoor.y); g.stroke();
    g.font = `${isSelected ? '700' : '600'} ${Math.max(8, Math.min(11, 7 + siteMetrics.scale * 0.45))}px system-ui`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#211c18';
    const label = String(building.name || building.id || 'Công trình');
    if (Number(building.w) * siteMetrics.scale > 26 && Number(building.d) * siteMetrics.scale > 13) {
      const max = Math.max(7, Number(building.w) * siteMetrics.scale - 6);
      g.fillText(label, c.x, c.y, max);
    }
  };
  const drawGate = (g, M) => {
    const w = Number(L.gate?.w) || 3.2, z = D / 2;
    const half = Math.min(w, W - 0.5) / 2;
    const a = unitToPlot(-half, z, M), b = unitToPlot(half, z, M);
    line(g, a, b, '#e7bd66', Math.max(3, M.scale * 0.27));
    g.font = '600 9px system-ui'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = '#f1dfbc';
    g.fillText('CỔNG CHÍNH', (a.x + b.x) / 2, b.y + 5);
  };
  const drawScale = (g, M, width) => {
    const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((n) => n * M.scale >= 34 && n * M.scale <= 92) || 1;
    const x = 12, y = M.cssHeight - 17, length = step * M.scale;
    if (x + length > width - 48) return;
    line(g, { x, y }, { x: x + length, y }, '#fff1d6', 1.5);
    for (const xx of [x, x + length]) line(g, { x: xx, y: y - 4 }, { x: xx, y: y + 4 }, '#fff1d6', 1.3);
    g.font = '600 9px system-ui'; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillStyle = '#fff1d6'; g.fillText(`THƯỚC  ${step} m`, x, y - 5);
  };
  const drawSite = () => {
    if (!siteG) return;
    fitCanvas(siteCanvas, siteMetrics);
    const g = siteG, M = siteMetrics;
    background(M, '#272720');
    const scale = Math.max(0.01, Math.min((M.cssWidth - 104) / W, (M.cssHeight - 104) / D));
    M.scale = scale;
    drawGrid(g, M, W, D);
    const lot = { x: 0, z: 0, w: W, d: D };
    rectAt(g, lot, 0, M, unitToPlot, '#394431', '#d0bd93', 1.8);
    if (L.mound) {
      rectAt(g, L.mound, styleRotation(L.mound), M, unitToPlot, '#66744c', '#95a174', 1);
      const c = unitToPlot(L.mound.x, L.mound.z, M);
      g.fillStyle = '#f0ead6'; g.font = '600 9px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HẬU CHẨM', c.x, c.y);
    }
    for (const p of L.paths || []) drawSitePath(g, p);
    for (const w of L.water || []) drawSiteWater(g, w);
    (L.trees || []).forEach((t, i) => drawTree(g, t, i));
    for (const b of siteBuildings) {
      const isSelected = !!levels[sel.lv] && hostOf(levels[sel.lv]) === b;
      drawBuildingOnSite(g, b, isSelected);
    }
    for (const b of L.pavs || []) {
      rectAt(g, b, styleRotation(b), M, unitToPlot, '#b9ae90', '#554b3b', 1);
      const c = unitToPlot(Number(b.x) || 0, Number(b.z) || 0, M);
      if (Number(b.w) * scale > 26 && Number(b.d) * scale > 13) {
        g.fillStyle = '#28221b'; g.font = '600 8px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(String(b.name || 'Đình'), c.x, c.y, Math.max(8, Number(b.w) * scale - 4));
      }
    }
    for (const b of L.towers || []) {
      const c = unitToPlot(Number(b.x) || 0, Number(b.z) || 0, M);
      if (Number(b.w) * scale > 16 && Number(b.d) * scale > 16) {
        g.beginPath(); g.moveTo(c.x - 4, c.y); g.lineTo(c.x + 4, c.y); g.moveTo(c.x, c.y - 4); g.lineTo(c.x, c.y + 4);
        g.strokeStyle = '#554526'; g.lineWidth = 1; g.stroke();
      }
    }
    drawGate(g, M);
    // Lớp Phong Thủy Tứ Tượng & Khí Mạch (Tọa Sơn Hậu Chẩm · Minh Đường Tụ Thủy · Tả Thanh Long · Hữu Bạch Hổ)
    if ($('fs-layer')?.checked) {
      g.save();
      const mainB = L.buildings?.[0];
      // Tọa Sơn Hậu Chẩm (Huyền Vũ phía sau)
      if (L.mound) {
        const mc = unitToPlot(0, -D / 2 + 5, M);
        g.strokeStyle = 'rgba(130,210,145,.72)'; g.lineWidth = 2; g.setLineDash([6, 4]);
        g.beginPath(); g.arc(mc.x, mc.y + 18, Math.max(24, W * M.scale * 0.28), Math.PI * 1.15, Math.PI * 1.85); g.stroke();
        g.setLineDash([]); g.fillStyle = '#a7e6b2'; g.font = '700 9px system-ui'; g.textAlign = 'center';
        g.fillText('▲ HUYỀN VŨ · TỌA SƠN HẬU CHẨM', mc.x, Math.max(18, mc.y - 6));
      }
      // Minh Đường Tụ Thủy (Chu Tước phía trước)
      if (L.water?.length) {
        const w0 = L.water[0], wc = unitToPlot(w0.x, w0.z, M);
        g.strokeStyle = 'rgba(116,220,240,.78)'; g.lineWidth = 1.8; g.setLineDash([4, 3]);
        g.beginPath(); g.arc(wc.x, wc.y, Math.max(14, Math.max(w0.w || 6, w0.d || 6) * M.scale * 0.56), 0, Math.PI * 2); g.stroke();
        g.setLineDash([]); g.fillStyle = '#9be8f5'; g.font = '700 9px system-ui'; g.textAlign = 'center';
        g.fillText('◈ MINH ĐƯỜNG TỤ THỦY', wc.x, wc.y + Math.max(14, (w0.d || 6) * M.scale * 0.58) + 10);
      }
      // Tả Thanh Long (+x) & Hữu Bạch Hổ (−x)
      if (m.kind === 'phu') {
        const tl = unitToPlot(W * 0.36, -D * 0.08, M), bh = unitToPlot(-W * 0.36, D * 0.06, M);
        g.fillStyle = '#82e29f'; g.font = '700 9px system-ui'; g.textAlign = 'center';
        g.fillText('🐉 TẢ THANH LONG (+x · CAO)', tl.x, tl.y);
        g.fillStyle = '#e7cfa0';
        g.fillText('🐅 HỮU BẠCH HỔ (−x · THẤP)', bh.x, bh.y);
      }
      // Đường Khí Mạch (từ Cổng uốn quanh Minh Đường vào Chính Đường)
      if (mainB) {
        const p0 = unitToPlot(0, D / 2 - 2, M), p1 = unitToPlot(W * 0.12, (D / 2 + mainB.z) / 2, M), p2 = unitToPlot(mainB.x, mainB.z + mainB.d / 2 + 2, M);
        g.strokeStyle = 'rgba(246,204,104,.82)'; g.lineWidth = 2; g.setLineDash([5, 4]);
        g.beginPath(); g.moveTo(p0.x, p0.y); g.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y); g.stroke();
        g.setLineDash([]); arrowLine(g, p1, p2, 'rgba(246,204,104,.92)', 1.8);
      }
      g.restore();
    }
    const angle = Number(m.ry) || 0;
    drawCompass(g, M.cssWidth - 38, 39, angle);
    g.font = '600 9px system-ui'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillStyle = '#e8dcc5';
    g.fillText('BẮC THẾ GIỚI', M.cssWidth - 8, 7);
    drawSiteDimensions(g, M);
    drawScale(g, M, M.cssWidth);
    const frontage = unitToPlot(0, D / 2, M), rear = unitToPlot(0, -D / 2, M);
    g.font = '600 9px system-ui'; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillStyle = '#eee1c7';
    g.fillText('MẶT TIỀN', frontage.x, frontage.y - 5);
    g.textBaseline = 'top'; g.fillText('PHÍA HẬU', rear.x, rear.y + 5);
  };

  // The zoomed plan is centered on the selected building and stays in its local axes.
  // Site placement separately applies the building pose in localXY().
  const translateFloor = (_host, x, z, M = floorMetrics) => ({ x: M.cx + x * M.scale, y: M.cy + z * M.scale });
  const floorCorners = (r, _host, rotation = 0, M = floorMetrics) => {
    const c = Math.cos(rotation), s = Math.sin(rotation);
    const x = Number(r?.x) || 0, z = Number(r?.z) || 0, hw = Math.max(0, Number(r?.w) || 0) / 2, hd = Math.max(0, Number(r?.d) || 0) / 2;
    return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => translateFloor(null, x + c * u + s * v, z - s * u + c * v, M));
  };
  const floorRect = (g, r, host, fill, stroke, width = 1, dash = []) => polygon(g, floorCorners(r, host, styleRotation(r), floorMetrics), fill, stroke, width, dash);
  const labelPlate = (g, text, x, y, width, size = 9) => {
    const label = String(text || '');
    if (width < 17 || !label) return;
    g.save(); g.font = `600 ${size}px system-ui`;
    const display = g.measureText ? label : null;
    const fitting = display && display.width > width - 7 ? label.slice(0, Math.max(1, Math.floor((width - 7) / (size * 0.56)))) : label;
    if (fitting.length * size * 0.55 > width - 4) { g.restore(); return; }
    const tw = Math.min(width, g.measureText ? g.measureText(fitting).width + 6 : fitting.length * size * 0.56 + 6);
    g.fillStyle = 'rgba(248,241,222,.86)'; g.fillRect(x - tw / 2, y - (size + 6) / 2, tw, size + 6);
    g.fillStyle = '#25201a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(fitting, x, y, Math.max(6, width - 4));
    g.restore();
  };
  const drawHatch = (g, r, host) => {
    const pts = floorCorners(r, host, styleRotation(r), floorMetrics);
    g.save(); g.beginPath(); g.moveTo(pts[0].x, pts[0].y); pts.slice(1).forEach((p) => g.lineTo(p.x, p.y)); g.closePath(); g.clip();
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    g.strokeStyle = 'rgba(255,190,180,.46)'; g.lineWidth = 0.7;
    for (let x = x0 - (y1 - y0); x < x1 + 8; x += 7) { g.beginPath(); g.moveTo(x, y1); g.lineTo(x + (y1 - y0), y0); g.stroke(); }
    g.restore();
  };
  const drawDimension = (g, a, b, label, vertical = false) => {
    line(g, a, b, '#cfc2a6', 1);
    for (const p of [a, b]) {
      if (vertical) line(g, { x: p.x - 4, y: p.y + 4 }, { x: p.x + 4, y: p.y - 4 }, '#cfc2a6', 1.1);
      else line(g, { x: p.x - 4, y: p.y - 4 }, { x: p.x + 4, y: p.y + 4 }, '#cfc2a6', 1.1);
    }
    g.save(); g.font = '600 10px system-ui'; g.fillStyle = '#fff1d6'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    if (vertical) { g.translate(x, y); g.rotate(-Math.PI / 2); g.fillText(label, 0, 0); } else g.fillText(label, x, y - 7);
    g.restore();
  };
  const drawDoorOpening = (g, host, zEdge, floorLevel = true) => {
    const width = Math.min(2.4, Math.max(1.25, Number(host.w) - 1));
    const sign = Math.sign(zEdge) || 1, hingeX = width / 2;
    const left = translateFloor(host, -width / 2, zEdge, floorMetrics), right = translateFloor(host, width / 2, zEdge, floorMetrics);
    const depth = Math.min(1.75, Math.max(0.75, Number(host.d) * 0.20));
    const hinge = translateFloor(host, hingeX, zEdge, floorMetrics);
    const open = translateFloor(host, hingeX, zEdge - sign * depth, floorMetrics);
    line(g, left, right, '#d5b46f', Math.max(2.2, floorMetrics.scale * 0.3));
    line(g, hinge, open, '#72543a', Math.max(1.2, floorMetrics.scale * 0.12));
    const radius = width * floorMetrics.scale;
    if (radius > 6) {
      g.save(); g.beginPath();
      for (let i = 0; i <= 14; i++) {
        const angle = Math.PI + i / 14 * Math.PI / 2;
        const q = translateFloor(host, hingeX + Math.cos(angle) * width, zEdge - Math.sin(angle) * sign * width, floorMetrics);
        if (!i) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y);
      }
      g.strokeStyle = 'rgba(126,91,51,.76)'; g.lineWidth = 0.8; g.setLineDash([2, 2]); g.stroke(); g.setLineDash([]); g.restore();
    }
    const label = floorLevel ? 'CỬA TẦNG' : 'CỬA SAU';
    labelPlate(g, label, (left.x + right.x) / 2, (left.y + right.y) / 2 - sign * 10, Math.min(82, floorMetrics.cssWidth - 12), 7);
  };
  const drawWalls = (g, host, floor) => {
    const walls = Array.isArray(floor.walls) ? floor.walls : [];
    for (const wall of walls) floorRect(g, wall, host, '#716b5d', '#e2d9c4', 0.75);
    if (!(Number(host.w) > 0) || !(Number(host.d) > 0) || Number(floor.i) !== 0) return;
    const sides = [Number(host.d) / 2, ...(host.back ? [-Number(host.d) / 2] : [])];
    for (const zEdge of sides) {
      const edgeWalls = walls.filter((wall) => Math.abs((Number(wall.z) || 0) - zEdge) < 0.4 && Number(wall.w) > 0);
      const covered = edgeWalls.reduce((sum, wall) => sum + Number(wall.w), 0);
      if (edgeWalls.length > 1 && covered < Number(host.w) * 0.9) drawDoorOpening(g, host, zEdge, zEdge > 0 ? true : false);
    }
  };
  const drawStairArrow = (g, host, stair, direction) => {
    const route = Array.isArray(stair.route) ? stair.route : [];
    if (route.length < 2) return;
    const a = translateFloor(host, Number(route[0].x) || 0, Number(route[0].z) || 0, floorMetrics);
    const b = translateFloor(host, Number(route[route.length - 1].x) || 0, Number(route[route.length - 1].z) || 0, floorMetrics);
    arrowLine(g, a, b, '#fff0c5', 1.8);
    const middleX = (a.x + b.x) / 2, middleY = (a.y + b.y) / 2;
    labelPlate(g, `${direction === 'up' ? 'LÊN' : 'XUỐNG'} · ${numberText(Math.abs((stair.top || 0) - (stair.y || 0)), 1)} m`, middleX, middleY - 9, 92, 8);
    if (Number(stair.sw) > 0 && Number(stair.run) > 0) {
      for (const p of stair.steps || []) floorRect(g, p, host, 'rgba(224,202,158,.40)', 'rgba(78,66,46,.8)', 0.65);
    }
    if (Number(stair.hole?.w) > 0 && Number(stair.hole?.d) > 0) {
      floorRect(g, stair.hole, host, 'rgba(18,22,22,.18)', '#ad8955', 1.15, [4, 3]);
    }
    for (const landing of stair.landings || []) {
      floorRect(g, landing, host, 'rgba(228,207,158,.65)', '#e6cc91', 1);
      const p = translateFloor(host, landing.x, landing.z, floorMetrics);
      labelPlate(g, 'CHIẾU NGHỈ', p.x, p.y, Math.max(32, Number(landing.w) * floorMetrics.scale), 7);
    }
    for (const [index, p] of [route[0], route.at(-1)].entries()) {
      const q = translateFloor(host, p.x, p.z, floorMetrics);
      g.beginPath(); g.arc(q.x, q.y, 2.7, 0, Math.PI * 2); g.fillStyle = index ? '#e5bd69' : '#f3eee1'; g.fill();
    }
  };
  const drawFloorPlan = () => {
    if (!floorG) return;
    fitCanvas(floorCanvas, floorMetrics);
    const g = floorG, M = floorMetrics, lv = levels[sel.lv], F = lv?.floors[sel.f];
    background(M, '#272520');
    const host = lv && hostOf(lv);
    if (!lv || !F || !(Number(host?.w) > 0) || !(Number(host?.d) > 0)) {
      $('floor-title').textContent = 'MẶT BẰNG RIÊNG THEO TẦNG';
      $('floor-caption').textContent = 'Khu đất chưa có dữ liệu mặt bằng tầng.';
      $('dims').textContent = '';
      $('section-wrap').hidden = true;
      return;
    }
    $('section-wrap').hidden = false;
    $('floor-title').textContent = `${String(host.name || lv.id || 'Công trình').toUpperCase()} · MẶT BẰNG RIÊNG`;
    $('floor-caption').textContent = `${floorLabel(F)}  ·  Tất cả vị trí, tường, cửa, ô thang và chiếu nghỉ theo hệ trục cục bộ của công trình.`;
    const pad = 54, totalWidth = Math.max(1, Number(host.w)), totalDepth = Math.max(1, Number(host.d));
    M.scale = Math.max(0.1, Math.min((M.cssWidth - pad * 2) / totalWidth, (M.cssHeight - pad * 2) / totalDepth));
    M.cx = M.cssWidth / 2; M.cy = M.cssHeight / 2 - 4;
    const corners0 = floorCorners({ x: 0, z: 0, w: totalWidth, d: totalDepth }, host, 0, M);
    polygon(g, corners0, '#e5ddc8', '#ede2c9', 1.8);
    const step = totalWidth > 35 ? 5 : 1;
    g.save(); g.beginPath(); g.moveTo(corners0[0].x, corners0[0].y); corners0.slice(1).forEach((p) => g.lineTo(p.x, p.y)); g.closePath(); g.clip();
    for (let x = -Math.ceil(totalWidth / 2 / step) * step; x <= totalWidth / 2; x += step) {
      const a = translateFloor(host, x, -totalDepth / 2, M), b = translateFloor(host, x, totalDepth / 2, M);
      line(g, a, b, x === 0 ? 'rgba(87,75,57,.17)' : 'rgba(87,75,57,.08)', x === 0 ? 0.8 : 0.55);
    }
    for (let z = -Math.ceil(totalDepth / 2 / step) * step; z <= totalDepth / 2; z += step) {
      const a = translateFloor(host, -totalWidth / 2, z, M), b = translateFloor(host, totalWidth / 2, z, M);
      line(g, a, b, z === 0 ? 'rgba(87,75,57,.17)' : 'rgba(87,75,57,.08)', z === 0 ? 0.8 : 0.55);
    }
    g.restore();
    for (const slab of F.slabs || []) floorRect(g, slab, host, 'rgba(143,148,128,.25)', 'rgba(87,79,63,.55)', 0.75);
    for (const keep of F.keep || []) { floorRect(g, keep, host, 'rgba(173,86,64,.13)', '#a55543', 0.85, [3, 2]); drawHatch(g, keep, host); }
    const stairs = Array.isArray(lv.stairs) ? lv.stairs : [];
    for (const stair of stairs) {
      const isLower = Number(stair.from) === Number(F.i);
      const isUpper = Number(stair.to) === Number(F.i);
      if (isLower) drawStairArrow(g, host, stair, 'up');
      else if (isUpper) {
        if (Number(stair.hole?.w) > 0 && Number(stair.hole?.d) > 0) {
          floorRect(g, stair.hole, host, 'rgba(95,77,48,.20)', '#967848', 1, [4, 3]);
          const q = translateFloor(host, stair.hole.x, stair.hole.z, M);
          labelPlate(g, 'Ô THANG · LỐI XUỐNG', q.x, q.y, Number(stair.hole.w) * M.scale + 8, 8);
        }
        for (const landing of stair.landings || []) {
          const levelY = Number(landing.y);
          if (Number.isFinite(levelY) && Math.abs(levelY - Number(F.y)) > 1.2) continue;
          floorRect(g, landing, host, 'rgba(228,207,158,.65)', '#d5b96d', 1);
        }
        const route = stair.route || [];
        const end = route.at(-1);
        if (end && Number.isFinite(Number(end.x)) && Number.isFinite(Number(end.z))) {
          const q = translateFloor(host, end.x, end.z, M);
          labelPlate(g, 'CHIẾU NGHỈ · ĐI XUỐNG', q.x, q.y, 112, 8);
        }
      }
    }
    for (const slot of F.slots || []) {
      const rect = slot.bounds || slot;
      if (!(Number(rect.w) > 0) || !(Number(rect.d) > 0)) continue;
      const kind = String(slot.kind || slot.id || '').toLowerCase(), p = translateFloor(host, Number(rect.x) || 0, Number(rect.z) || 0, M);
      floorRect(g, rect, host, slotCol(kind), '#584a3a', 0.8);
      const label = textValue(slot.name) || slotName(kind);
      const roomWidth = Math.min(Number(rect.w) * M.scale + 2, M.cssWidth - 10);
      const roomDepth = Number(rect.d) * M.scale;
      if (roomWidth > 28 && roomDepth > 10) labelPlate(g, label, p.x, p.y, roomWidth, Math.max(7, Math.min(9, roomDepth * 0.48)));
    }
    drawWalls(g, host, F);
    const portal = F.portal;
    if (portal && Number.isFinite(Number(portal.x)) && Number.isFinite(Number(portal.z))) {
      const p = translateFloor(host, Number(portal.x), Number(portal.z), M);
      const spawnX = Number.isFinite(Number(portal.spawnX)) ? Number(portal.spawnX) : Number(portal.x);
      const spawnZ = Number.isFinite(Number(portal.spawnZ)) ? Number(portal.spawnZ) : Number(portal.z);
      const spawn = translateFloor(host, spawnX, spawnZ, M);
      arrowLine(g, p, spawn, '#d39839', 1.4);
      g.beginPath(); g.arc(p.x, p.y, 3.5, 0, Math.PI * 2); g.fillStyle = '#b34438'; g.fill(); g.strokeStyle = '#fff0c9'; g.lineWidth = 1; g.stroke();
      g.beginPath(); g.arc(spawn.x, spawn.y, 2.5, 0, Math.PI * 2); g.fillStyle = '#312a20'; g.fill();
      labelPlate(g, 'CỬA VÀO', p.x, p.y - 11, Math.min(75, M.cssWidth - 12), 8);
    }
    const x0 = Math.min(...corners0.map((p) => p.x)), x1 = Math.max(...corners0.map((p) => p.x));
    const y0 = Math.min(...corners0.map((p) => p.y)), y1 = Math.max(...corners0.map((p) => p.y));
    const dimY = Math.min(M.cssHeight - 12, y1 + 20), dimX = Math.max(15, x0 - 20);
    drawDimension(g, { x: x0, y: y1 }, { x: x0, y: dimY }, '', false);
    drawDimension(g, { x: x1, y: y1 }, { x: x1, y: dimY }, '', false);
    drawDimension(g, { x: x0, y: dimY }, { x: x1, y: dimY }, `NGANG ${numberText(totalWidth)} m`);
    drawDimension(g, { x: x0, y: y0 }, { x: dimX, y: y0 }, '', true);
    drawDimension(g, { x: x0, y: y1 }, { x: dimX, y: y1 }, '', true);
    drawDimension(g, { x: dimX, y: y0 }, { x: dimX, y: y1 }, `SÂU ${numberText(totalDepth)} m`, true);
    const north = (Number(m.ry) || 0) + styleRotation(host);
    drawCompass(g, M.cssWidth - 32, 31, north);
    g.font = '600 8px system-ui'; g.fillStyle = '#f2e6cd'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText('BẮC THẾ GIỚI', M.cssWidth - 5, 5);
    $('dims').textContent = `${host.name || lv.id || 'Công trình'}  ·  móng ${dimensionPair(host)}  ·  ${F.name || 'Không gian chung'}  ·  cốt sàn +${numberText(F.y)} m  ·  ${Array.isArray(F.slots) ? F.slots.length : 0} cấu phần được bố trí`;
    const legend = $('lg'); legend.replaceChildren();
    const addLegend = (label, color, kind = 'item') => {
      const item = document.createElement('span'); item.className = 'hq-chip'; item.style.cssText = 'display:inline-flex;align-items:center;gap:5px;cursor:default;line-height:1.35';
      const swatch = document.createElement('i'); swatch.style.cssText = `display:inline-block;flex:none;width:11px;height:11px;border-radius:${kind === 'wall' ? '2px' : '50%'};background:${color};border:1px solid rgba(255,255,255,.35)`;
      item.append(swatch, textNode('span', label)); legend.append(item);
    };
    addLegend('Tường và vách', '#716b5d', 'wall');
    addLegend('Cửa / cổng tầng', '#d3a854');
    addLegend('Giữ thông thoáng · lối tiếp cận', '#ad634f');
    for (const kind of [...new Set((F.slots || []).map((slot) => String(slot.kind || 'space')))]) addLegend(slotName(kind), slotCol(kind));
    if (stairs.length) addLegend('Cầu thang · mũi tên chỉ chiều đi', '#d9bd88');
  };

  const drawSection = () => {
    if (!sectionG) return;
    fitCanvas(sectionCanvas, sectionMetrics);
    const g = sectionG, M = sectionMetrics, lv = levels[sel.lv], F = lv?.floors[sel.f], b = lv && hostOf(lv);
    background(M, '#211e23');
    if (!b || !F) return;
    const floors = [...lv.floors].sort((a, z) => Number(a.y) - Number(z.y));
    const ground = 0, plinth = Math.max(0, Number(b.plinth) || 0);
    const last = floors[floors.length - 1];
    const floorTop = Math.max(...floors.map((f) => (Number(f.y) || 0) + (Number(f.h) || 0)));
    const designedTop = plinth + Math.max(0, Number(b.h) || 0);
    const top = Math.max(floorTop, designedTop, plinth + 1);
    const total = Math.max(1, top - ground), drawingWidth = Math.max(1, Number(b.w) || 1);
    const leftMargin = 90, rightMargin = 44, topMargin = 26, baseY = M.cssHeight - 32;
    const sc = Math.max(0.1, Math.min((M.cssWidth - leftMargin - rightMargin) / drawingWidth, (baseY - topMargin) / total));
    const bw = drawingWidth * sc, x0 = Math.max(leftMargin, (M.cssWidth - bw) / 2), yAt = (y) => baseY - (Number(y) - ground) * sc;
    line(g, { x: 24, y: baseY }, { x: M.cssWidth - 16, y: baseY }, '#ac9f83', 1.2);
    g.font = '600 9px system-ui'; g.fillStyle = '#e8dbc0'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('±0.00 · SÂN', 8, baseY - 13);
    const footing = Math.max(0, Math.min(plinth, top));
    if (footing > 0) {
      g.fillStyle = '#87806f'; g.fillRect(x0, yAt(footing), bw, Math.max(1, footing * sc));
      g.strokeStyle = '#d2c6a8'; g.lineWidth = 0.9; g.strokeRect(x0, yAt(footing), bw, Math.max(1, footing * sc));
    }
    for (const floor of floors) {
      const y = Number(floor.y) || 0, height = Math.max(0.1, Number(floor.h) || 3.1), y1 = Math.min(top, y + height);
      const on = floor === F;
      const fill = on ? '#d7ac54' : '#a49882';
      g.fillStyle = fill; g.fillRect(x0, yAt(y1), bw, Math.max(2, (y1 - y) * sc - 1));
      g.strokeStyle = on ? '#fff1c7' : '#d2c6a8'; g.lineWidth = on ? 1.25 : 0.7; g.strokeRect(x0, yAt(y1), bw, Math.max(2, (y1 - y) * sc - 1));
      line(g, { x: x0, y: yAt(y) }, { x: x0 + bw, y: yAt(y) }, '#43392d', 1);
      g.font = '600 8px system-ui'; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillStyle = on ? '#fff0c6' : '#bfb29a';
      const name = `${floor.i === 0 ? 'TRỆT' : `TẦNG ${Number(floor.i) + 1}`} · +${numberText(y)} m · ${floor.name || 'Không gian chung'}`;
      g.fillText(name, 8, Math.max(topMargin + 8, yAt(y) - 2), Math.max(58, x0 - 12));
      if (height * sc > 20) {
        const count = Math.min(9, Math.max(2, Math.floor(drawingWidth / 2.6)));
        const cellW = bw / count;
        g.fillStyle = on ? 'rgba(255,245,220,.48)' : 'rgba(39,35,29,.42)';
        for (let i = 0; i < count; i++) g.fillRect(x0 + i * cellW + cellW * 0.18, yAt(y + height * 0.62), Math.max(1, cellW * 0.58), Math.max(1.5, height * sc * 0.12));
      }
    }
    const roofY = yAt(top), roofH = Math.max(2, Math.min(11, top * sc * 0.045));
    g.fillStyle = '#c39b54'; g.beginPath(); g.moveTo(x0 - 6, roofY); g.lineTo(x0 + bw / 2, roofY - roofH); g.lineTo(x0 + bw + 6, roofY); g.closePath(); g.fill();
    line(g, { x: x0 - 7, y: roofY }, { x: x0 + bw + 7, y: roofY }, '#edd49c', 1.3);
    const measureX = M.cssWidth - 22;
    drawDimension(g, { x: measureX, y: baseY }, { x: measureX, y: roofY }, `${numberText(top, 1)} m`, true);
    g.fillStyle = '#e9ddc6'; g.font = '600 9px system-ui'; g.textAlign = 'center'; g.textBaseline = 'bottom';
    g.fillText(`${b.name || lv.id} · mặt đứng rộng ${numberText(b.w)} m · ${floors.length} tầng · cao thiết kế ${numberText(top)} m`, M.cssWidth / 2, M.cssHeight - 3);
    if (last && Number(last.y) + Number(last.h) < top - 0.1) {
      g.fillStyle = '#d0bd93'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = '8px system-ui';
      g.fillText(`MÁI +${numberText(top)} m`, x0 + bw + 38, yAt(top));
    }
  };

  const flBox = $('fl');
  const drawTabs = () => {
    flBox.replaceChildren();
    const lv = levels[sel.lv];
    flBox.hidden = !lv;
    if (!lv) return;
    lv.floors.forEach((f, fi) => {
      const on = fi === sel.f;
      const b = el(`<button class="hq-tab${on ? ' on' : ''}" type="button" aria-pressed="${on}">${esc(floorLabel(f))}</button>`);
      b.onclick = () => { sel.f = fi; drawTabs(); refresh(); };
      flBox.append(b);
    });
  };
  const drawSiteLegend = () => {
    const legend = $('site-legend'); legend.replaceChildren();
    const entry = (label, color, stroke = color) => {
      const chip = document.createElement('span'); chip.className = 'hq-chip';
      chip.style.cssText = 'display:inline-flex;align-items:center;gap:6px;cursor:default;line-height:1.4';
      const key = document.createElement('i'); key.style.cssText = `width:12px;height:12px;flex:none;border:1px solid ${stroke};border-radius:3px;background:${color}`;
      chip.append(key, textNode('span', label)); legend.append(chip);
    };
    entry('Nhà · viền vàng là công trình đang chọn', '#b6aa8d', '#edbd55');
    entry('Ao, hồ, kênh, bể · hình theo dữ liệu', '#397a91', '#a6dae3');
    entry('Lối đi · theo bề rộng và vật liệu', '#ab997c');
    entry('Cây · theo vị trí trồng', '#69884e');
    if (L.pavs?.length) entry('Đình và công trình sân vườn', '#b9ae90');
    if (L.towers?.length) entry('Tháp · dấu trung tâm', '#c9ad75');
  };
  const refresh = () => {
    drawSite();
    drawFloorPlan();
    drawSection();
  };
  const chooseLevel = (li) => {
    if (!Number.isInteger(li) || li < 0 || li >= levels.length) return;
    sel.lv = li;
    const groundIndex = levels[li].floors.findIndex((f) => f.i === 0);
    sel.f = groundIndex < 0 ? 0 : groundIndex;
    buildingSelect.value = String(li);
    drawTabs();
    refresh();
  };
  buildingSelect.onchange = () => chooseLevel(Number(buildingSelect.value));
  if ($('fs-layer')) $('fs-layer').onchange = () => drawSite();
  siteCanvas.onclick = (e) => {
    const r = siteCanvas.getBoundingClientRect();
    if (!(r.width > 0) || !(r.height > 0)) return;
    const px = (e.clientX - r.left) * siteMetrics.cssWidth / r.width;
    const py = (e.clientY - r.top) * siteMetrics.cssHeight / r.height;
    const lx = (px - siteMetrics.cx) / siteMetrics.scale, lz = (py - siteMetrics.cy) / siteMetrics.scale;
    for (let li = levels.length - 1; li >= 0; li--) {
      const b = hostOf(levels[li]), c = Math.cos(styleRotation(b)), s = Math.sin(styleRotation(b));
      const dx = lx - (Number(b.x) || 0), dz = lz - (Number(b.z) || 0);
      const bx = c * dx - s * dz, bz = s * dx + c * dz;
      if (Math.abs(bx) <= Number(b.w) / 2 && Math.abs(bz) <= Number(b.d) / 2) { chooseLevel(li); break; }
    }
  };
  drawSiteLegend();
  drawTabs();
  refresh();
  return root;
}
