import { levelPoint, ESTATE_SLAB, SLOT_TYPES, palladianPorticoSpec, westGroundLoggiaSpec } from './estate-levels.js';
import { ESTATE_REMOVED, estateSlotChoice, resolveSlotKind } from './estate-decor.js';
import { setEstateSurfaces, setRoomSolids3, clearRoomSolids3 } from './obstacles.js';

const DOOR_W = 2.4;

/** Ground-floor exact3 wall boxes for a building or tower (shared with static boot colliders).
 *  Bounded strictly to Floor 0 [0, f0.y + f0.h - ESTATE_SLAB] so walls NEVER bleed vertically to Floors 2-7. */
export function estateFloor0Walls(m, v) {
  const b = v?.b, f0 = v?.floors?.[0];
  if (!b || !f0) return [];
  const out = [], ry = m.ry + (b.ry || 0);
  const hw = b.w / 2, hd = b.d / 2, t = 0.24;
  const y0 = 0, y1 = f0.y + f0.h - ESTATE_SLAB;
  const push = (lx, lz, w, d, by0 = y0, by1 = y1, lry = 0) => {
    if (w <= 0.02 || d <= 0.02 || by1 <= by0 + 0.01) return;
    const { x, z } = levelPoint(m, v, lx, lz);
    out.push({ x, z, hw: w / 2, hd: d / 2, ry: ry + lry, y0: by0, y1: by1 });
  };
  // Left & right side walls
  for (const sx of [-1, 1]) push(sx * hw, 0, t, b.d);
  // Back wall (-z)
  if (b.back) {
    const side = (b.w - DOOR_W) / 2;
    for (const sx of [-1, 1]) push(sx * (DOOR_W / 2 + side / 2), -hd, side, t);
  } else {
    push(0, -hd, b.w + t, t);
  }
  // Front wall (+z): outer arcade columns & side returns for moorish / tuscan / diatrunghai v0
  const villa = m.kind === 'villa', variant = (m.k ?? m.h) % 3;
  const loggia = !v.tower ? westGroundLoggiaSpec(m.style, b, villa, variant) : null;
  const side = (b.w - DOOR_W) / 2;
  for (const sx of [-1, 1]) push(sx * (DOOR_W / 2 + side / 2), hd, side, t);
  if (loggia) {
    for (const ret of loggia.returns) push(ret.x, ret.z, ret.w, ret.d, f0.y, y1);
    for (const col of loggia.cols) push(col.x, col.z, col.w, col.d, f0.y, y1);
  }
  if (v.tower && f0.h - ESTATE_SLAB > 2.7) push(0, hd, DOOR_W, t, f0.y + 2.7, y1);
  return out;
}

/** Exact rendered bounding dimensions for a default interior prop slot (1:1 with estate-props.js:133-137, 222). */
export function computeSlotCollider(slot, kind) {
  const meta = SLOT_TYPES[kind] || slot || {};
  const sw = Number.isFinite(slot?.w) && slot.w > 0 ? slot.w : (meta.w || 1);
  const sd = Number.isFinite(slot?.d) && slot.d > 0 ? slot.d : (meta.d || 1);
  const mw = Number.isFinite(meta.w) && meta.w > 0 ? meta.w : sw;
  const md = Number.isFinite(meta.d) && meta.d > 0 ? meta.d : sd;
  const mh = Number.isFinite(meta.h) && meta.h > 0 ? meta.h : (slot?.h || 1);
  const specW = Math.min(sw, mw * 1.15);
  const specD = Math.min(sd, md * 1.15);
  const scale = Math.min(specW / mw, mh / mh, specD / md);
  return {
    w: Math.max(0.28, mw * scale),
    d: Math.max(0.28, md * scale),
    h: Math.max(0.45, mh * scale),
  };
}

/** Register exact rotated 3D OBB colliders for EVERY active default interior furniture slot across all floors.
 *  Respects removed slots (ESTATE_REMOVED), kind swaps (slotKinds), and player-placed overrides (suppressed). */
export function registerEstatePropsPhysics(m, { opts = '', slotKinds = null, suppressed = null } = {}) {
  const key = `estate_props_${m.h}`;
  const solids = [];
  const saved = typeof opts === 'string' ? opts : '';
  for (const v of m.layout.levels || []) {
    const baseRy = m.ry + (v.b.ry || 0);
    for (const f of v.floors) {
      const slots = f.slots || [];
      for (let i = 0; i < slots.length; i++) {
        const sl = slots[i];
        if (!sl || sl.hidden || sl.suppressed || sl.render === false || sl.visible === false) continue;
        const idx = Number.isInteger(sl.index) ? sl.index : i;
        if (suppressed && suppressed.has(idx)) continue;
        if (estateSlotChoice(saved, idx) === ESTATE_REMOVED) continue;
        const kind = resolveSlotKind({ ...sl, index: idx }, slotKinds);
        const dim = computeSlotCollider(sl, kind);
        const { x, z } = levelPoint(m, v, sl.x, sl.z);
        const y0 = Number.isFinite(sl.y) ? sl.y : f.y;
        solids.push({
          x, z, hw: dim.w / 2, hd: dim.d / 2,
          ry: baseRy + (sl.ry || 0),
          y0, y1: y0 + dim.h,
        });
      }
    }
  }
  setRoomSolids3(key, solids, true);
  return solids.length;
}

export function clearEstatePropsPhysics(h) {
  clearRoomSolids3(`estate_props_${h}`);
}

/** Thêm đúng những sàn có thể bước lên, vách có chiều cao và toàn bộ nội thất 3D của phủ/biệt thự.
 *  Các lớp này được dỡ khi người chơi rời phủ, độc lập với vật cản tĩnh nền (`est_base_*`).
 */
export function registerEstateFloors(m, propOpts = {}) {
  const key = `estate-floors:${m.h}`;
  const surfaces = [], solids = [];
  const villa = m.kind === 'villa';
  for (const v of m.layout.levels || []) {
    const b = v.b, ry = m.ry + (b.ry || 0);
    const surface = (r, top, bottom, tread = false) => {
      const { x, z } = levelPoint(m, v, r.x, r.z);
      surfaces.push({ x, z, w: r.w, d: r.d, ry, top, bottom, tread });
    };
    const wall = (r) => {
      const { x, z } = levelPoint(m, v, r.x, r.z);
      solids.push({ x, z, hw: r.w / 2, hd: r.d / 2, ry: ry + (r.ry || 0), y0: r.y, y1: r.y + r.h });
    };
    surface({ x: 0, z: 0, w: b.w + 2.4, d: b.d + 2.4 }, b.plinth, b.plinth - ESTATE_SLAB);
    if (!v.tower && m.style === 'palladian') {
      const po = palladianPorticoSpec(b, villa);
      surface({ x: 0, z: po.deckZ, w: po.deckW, d: po.deckD }, b.plinth, b.plinth - ESTATE_SLAB);
    }
    // Floor-0 exact3 walls (single source of truth; no duplication with upper floors)
    solids.push(...estateFloor0Walls(m, v));
    for (const f of v.floors) {
      if (f.i > 0) {
        for (const r of f.slabs) surface(r, f.y, f.y - ESTATE_SLAB);
        for (const r of f.walls) wall(r);
      }
      for (const r of f.guards) wall(r);
      // Cổng dịch chuyển: chỉ dựng mố khi tòa ≥ 2 tầng, xoay đúng theo f.portal.ry
      if (v.floors.length > 1 && f.portal) {
        const pry = f.portal.ry || 0, pc = Math.cos(pry), ps = Math.sin(pry);
        for (const sign of [-1, 1]) {
          const ox = sign * 1.04;
          wall({
            x: f.portal.x + pc * ox,
            z: f.portal.z - ps * ox,
            w: 0.36, d: 0.32, ry: pry, y: f.y, h: 2.62,
          });
        }
      }
    }
    for (const t of v.exterior) for (const r of t.steps) surface(r, r.y, r.y - r.rise, true);
    for (const s of v.stairs) {
      for (const r of s.steps) surface(r, r.y, r.y - r.rise - 0.09, true);
      for (const r of s.landings || []) surface(r, r.y, r.y - (r.rise || 0.16), true);
      for (const rail of s.rails) {
        const { a, b: end } = rail, d = Math.hypot(end.x - a.x, end.z - a.z), n = Math.ceil(d / 0.40), acrossZ = rail.acrossZ ?? s.acrossZ;
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n;
          wall({
            x: a.x + (end.x - a.x) * t, z: a.z + (end.z - a.z) * t,
            w: acrossZ ? 0.10 : d / n + 0.03,
            d: acrossZ ? d / n + 0.03 : 0.10,
            y: a.y + (end.y - a.y) * t, h: 1.02,
          });
        }
      }
    }
  }
  setEstateSurfaces(key, surfaces);
  setRoomSolids3(key, solids, true);
  registerEstatePropsPhysics(m, propOpts);
  return () => {
    setEstateSurfaces(key, []);
    clearRoomSolids3(key);
    clearEstatePropsPhysics(m.h);
  };
}
