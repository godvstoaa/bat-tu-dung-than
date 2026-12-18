// Mặt cắt chơi được cho phủ/biệt thự trong thành (Chính Đường, Đông/Tây Sương,
// Nhà Khách, Vọng Lâu / Tháp đa tầng và 240 Biệt Thự). Cùng số đo cho sàn render,
// vật cản, bảng bản vẽ kiến trúc và điểm đặt đồ 12 chủng loại chuẩn phong thủy.
import { estateTowerLevels } from './estate-tower-levels.js';

const MIN_STAIR_W = 1.9;
const SLAB = 0.24;
export const ESTATE_SLAB = SLAB;
const Q = Math.PI / 2;
const MID = ['Tiếp khách', 'Thư phòng', 'Yến sảnh', 'Tàng thư', 'Vọng cảnh'];
const HOUSE_LEVELS = {
  cungdinh: 4, moorish: 4, hue: 3, tuscan: 3, nhatban: 3, kinh: 5, palladian: 4, chateau: 5,
  giangnam: 4, toigian: 3, hanok: 3, tudor: 4, thai: 4, nhietdoi: 4, mughal: 4, bali: 3,
};
const WING_LEVELS = {
  cungdinh: 3, moorish: 2, hue: 2, tuscan: 2, nhatban: 2, kinh: 3, palladian: 3, chateau: 3,
  giangnam: 3, toigian: 2, hanok: 2, tudor: 3, thai: 2, nhietdoi: 2, mughal: 3, bali: 2,
};
const STRAIGHT = new Set(['cungdinh', 'tuscan', 'palladian', 'chateau', 'thai', 'mughal', 'phap']);
const AXIS_Z = new Set(['giangnam', 'nhatban', 'tudor', 'kinh', 'bali']);
const dims = (x, z, w, d) => ({ x, z, w, d });
const at = (b, x, z) => {
  const c = Math.cos(b.ry || 0), s = Math.sin(b.ry || 0);
  return { x: b.x + c * x + s * z, z: b.z - s * x + c * z };
};
export function levelPoint(m, building, x, z) {
  const p = at(building.b || building, x, z);
  return m.toWorld(p.x, p.z);
}
export function levelLocal(b, x, z) {
  const c = Math.cos(b.ry || 0), s = Math.sin(b.ry || 0), dx = x - b.x, dz = z - b.z;
  return { x: c * dx - s * dz, z: s * dx + c * dz };
}
const cap = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const rectContains = (r, x, z, pad = 0) => Math.abs(r.x - x) <= r.w / 2 + pad && Math.abs(r.z - z) <= r.d / 2 + pad;
export const intersectsEstateRect = (a, b, pad = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + pad;

// Bốn miếng sàn chung cạnh với ô thông tầng, không có mặt tàng hình che thang.
function cutSlab(w, d, hole) {
  if (!hole) return [dims(0, 0, w, d)];
  const l = Math.max(-w / 2, hole.x - hole.w / 2), r = Math.min(w / 2, hole.x + hole.w / 2);
  const a = Math.max(-d / 2, hole.z - hole.d / 2), b = Math.min(d / 2, hole.z + hole.d / 2);
  return [
    dims((l - w / 2) / 2, 0, l + w / 2, d),
    dims((r + w / 2) / 2, 0, w / 2 - r, d),
    dims((r + l) / 2, (a - d / 2) / 2, r - l, a + d / 2),
    dims((r + l) / 2, (b + d / 2) / 2, r - l, d / 2 - b),
  ].filter((p) => p.w > 0.02 && p.d > 0.02);
}

/** Palladian front Ionic portico dimensions (1:1 with est-classic.js:33-65). */
export function palladianPorticoSpec(b, villa = false) {
  const grand = !villa && b.w >= 30;
  const entH = grand ? 1.9 : Math.min(1.45, 0.17 * b.h), Hc = b.h - entH, D = Hc / 9;
  const nc = grand ? 6 : 4, s = 3.25 * D, cols = [];
  for (let i = 0; i < nc / 2; i++) { const x = 2 * D + i * s; cols.push(-x, x); }
  cols.sort((a, c) => a - c);
  const hd = b.d / 2, zc = hd + (grand ? 1.0 : 0.85);
  const x0 = cols[0] - D * 0.85, x1 = cols[nc - 1] + D * 0.85;
  const deck = zc + D * 0.72 + 0.12;
  return {
    grand, D, Hc, nc, cols, zc, x0, x1, deck,
    deckW: x1 - x0 + 1.0, deckD: deck - hd, deckZ: (hd + deck) / 2,
    stairW: x1 - x0 - (grand ? 1.2 : 0.4),
  };
}

/** West-family ground-floor open loggia spec (1:1 with est-west.js:25-29, 88-110, 198-235). */
export function westGroundLoggiaSpec(style, b, villa = false, variant = 0) {
  if (style !== 'moorish' && style !== 'tuscan' && style !== 'diatrunghai') return null;
  if (style === 'diatrunghai' && villa && (((variant | 0) % 3 + 3) % 3) !== 0) return null;
  const ST = {
    moorish: { t: 0.6, bay: 4.1, loggiaBays: 5, rec: 0.95, arcA: 0.78 },
    tuscan: { t: 0.55, bay: 3.85, loggiaBays: 3, rec: 0.95, arcA: 0.78 },
    diatrunghai: { t: 0.42, bay: 3.9, loggiaBays: 3, rec: 1.05, arcA: 0.72 },
  };
  const cfg = ST[style], W = b.w, D = b.d, hw = W / 2, hd = D / 2;
  const t = villa ? Math.min(cfg.t, 0.45) : cfg.t;
  const oddN = (L, bay) => { let n = Math.max(1, Math.round(L / bay)); if (n % 2 === 0) n += L / n > bay ? 1 : -1; return Math.max(1, n); };
  const nf = (style === 'diatrunghai' && villa) ? 3 : oddN(W, villa ? 3.9 : cfg.bay);
  if (nf < 3) return null;
  const s = W / nf, ci = (nf - 1) / 2, xs = Array.from({ length: nf }, (_, i) => -hw + s * (i + 0.5));
  const nl = villa ? nf : Math.min(nf, cfg.loggiaBays), Lg = nl * s, lx0 = -Lg / 2, lx1 = Lg / 2;
  const rec = 0.15, aZ = cfg.arcA, tA = 0.4, full = Lg >= W - 0.05;
  const zRec = hd - rec, zArc = hd + aZ;
  const inL = xs.map((x, i) => [x, i]).filter(([x]) => x > lx0 && x < lx1);
  const arches = [];
  if (style === 'moorish') {
    const wc = Math.min(2.9, s - 0.9);
    for (const [x, i] of inL) {
      if (i === ci) arches.push({ cx: x, w: wc });
      else { const w = (s - 0.62 - 0.34) / 2; arches.push({ cx: x - (w + 0.34) / 2, w }, { cx: x + (w + 0.34) / 2, w }); }
    }
  } else if (style === 'tuscan') {
    const w = s - 0.55;
    for (const [x] of inL) arches.push({ cx: x, w });
  } else {
    const w = s - 0.62;
    for (const [x] of inL) arches.push({ cx: x, w });
  }
  arches.sort((a, c) => a.cx - c.cx);
  const ed = [lx0, ...arches.flatMap((a) => [a.cx - a.w / 2, a.cx + a.w / 2]), lx1];
  const cols = [];
  for (let i = 0; i < ed.length; i += 2) {
    const a = ed[i], c = ed[i + 1], g = c - a;
    if (g < 0.02) continue;
    const cx = (a + c) / 2;
    if (style === 'diatrunghai') cols.push({ x: cx, z: zArc, w: Math.max(0.28, g), d: tA });
    else if (style === 'tuscan') cols.push({ x: cx, z: zArc, w: g <= 0.75 ? 0.44 : g, d: g <= 0.75 ? 0.44 : tA });
    else cols.push({ x: cx, z: zArc, w: g <= 0.75 ? Math.max(0.28, g * 0.75) : g, d: g <= 0.75 ? 0.34 : tA });
  }
  const zA = hd + aZ + tA, zr = hd - rec;
  const returns = [-1, 1].map((sx) => ({
    x: sx * (Lg / 2 + (full ? -0.275 : 0.275)), z: (zA + zr) / 2, w: 0.55, d: zA - zr,
  }));
  return { style, rec, aZ, tA, Lg, lx0, lx1, zRec, zArc, full, cols, returns };
}

function outerStair(b, sign, layout = null, villa = false) {
  const n = Math.ceil(b.plinth / 0.175), tread = 0.30;
  let width = Math.min(6, b.w * 0.3);
  let edge = b.d / 2 + 1.2;
  if (layout?.style === 'palladian' && sign === 1) {
    const po = palladianPorticoSpec(b, villa);
    edge = Math.max(edge, po.deck);
    width = Math.max(width, po.stairW);
  }
  const steps = Array.from({ length: n }, (_, j) => ({
    ...dims(0, sign * (edge + (n - j - 0.5) * tread), width, tread),
    y: (j + 1) * b.plinth / n,
    rise: b.plinth / n,
  }));
  return {
    sign, steps,
    route: [{ x: 0, z: sign * (edge + n * tread + 0.9), y: 0 }, { x: 0, z: sign * (b.d / 2 - 0.7), y: b.plinth }],
  };
}

function flight(b, from, y, length, acrossZ, sign, band, profile) {
  const n = Math.ceil(length / 0.18), rise = length / n, tread = profile.tread;
  const run = (n - 1) * tread, sw = profile.width, clear = 0.78;
  const A = (a, v) => acrossZ ? { x: v, z: a } : { x: a, z: v };
  const R = (a, v, da, dv) => ({ ...A(a, v), w: acrossZ ? dv : da, d: acrossZ ? da : dv });
  const P = (a, v, h) => ({ ...A(a, v), y: h });
  const pos = (t) => sign * t;
  const steps = Array.from({ length: n - 1 }, (_, i) => ({
    ...R(pos(-run / 2 + (i + 0.5) * tread), band, tread, sw),
    y: y + rise * (i + 1), rise,
  }));
  const hole = R(0, band, run, sw + 0.04);
  const keep = R(0, band, run + 2 * clear + 0.7, sw + 0.68);
  const rails = [];
  for (const side of [-1, 1]) {
    const v = band + side * sw / 2;
    rails.push({ a: P(pos(-run / 2), v, y + rise), b: P(pos(run / 2), v, y + length) });
  }
  const route = [P(pos(-run / 2 - clear), band, y), P(pos(run / 2 + clear), band, y + length)];
  const guards = [R(pos(-run / 2), band, 0.12, sw + 0.08), ...[-1, 1].map((s) => R(0, band + s * sw / 2, run, 0.12))];
  return { from, to: from + 1, steps, route, rails, guards, hole, keep, acrossZ, rise, tread, run, sw, band, sign, y, top: y + length };
}

function wallAt(r, y, h) { return { ...r, y, h }; }
function wallsFor(b, i, y, h) {
  const W = b.w, D = b.d, t = 0.20, out = [];
  for (const sign of [-1, 1]) {
    if (i > 0 || (sign < 0 && !b.back)) out.push(wallAt(dims(0, sign * D / 2, W + t, t), y, h));
    else for (const j of [-1, 1]) out.push(wallAt(dims(j * (W / 4 + 0.6), sign * D / 2, W / 2 - 1.2, t), y, h));
    out.push(wallAt(dims(sign * W / 2, 0, t, D), y, h));
  }
  return out;
}

function portalFor(b, floor, blocked) {
  for (const z of [-b.d * 0.22, -b.d * 0.16, 0, b.d * 0.14, b.d * 0.19]) {
    const zone = dims(0, z + 0.60, 2.6, 2.64);
    if (blocked.some((r) => intersectsEstateRect(zone, r))) continue;
    return { x: 0, z, spawnX: 0, spawnZ: z + 1.45, y: floor.y, keep: zone };
  }
  return { x: 0, z: -0.28, spawnX: 0, spawnZ: 0.28, y: floor.y, keep: dims(0, 0, 2.6, 1.2) };
}

// 12 chủng loại nội thất Blender AAA (mỗi loại 3 phong cách = 36 mẫu).
export const SLOT_TYPES = {
  seat: { name: 'Ghế tựa', w: 0.96, d: 0.94, h: 0.98 },
  desk: { name: 'Án thư', w: 1.72, d: 0.84, h: 0.80 },
  cabinet: { name: 'Tủ lưu vật', w: 1.30, d: 0.62, h: 1.64 },
  bed: { name: 'Giường nghỉ', w: 1.98, d: 2.30, h: 1.15 },
  lantern: { name: 'Đèn chân', w: 0.60, d: 0.60, h: 0.95 },
  vase: { name: 'Bình gốm', w: 0.52, d: 0.52, h: 0.77 },
  screen: { name: 'Bình phong', w: 2.02, d: 0.52, h: 1.85 },
  planter: { name: 'Chậu cây', w: 0.92, d: 0.83, h: 1.25 },
  chime: { name: 'Giá chuông', w: 0.71, d: 0.57, h: 1.57 },
  teatable: { name: 'Bàn trà đạo', w: 1.28, d: 0.82, h: 0.54 },
  altar: { name: 'Hương án', w: 1.72, d: 0.72, h: 1.18 },
  bookshelf: { name: 'Tàng thư giá', w: 1.52, d: 0.52, h: 1.95 },
};

// Chương trình nội thất chuẩn phong thủy theo công năng tầng:
//  0: Chính sảnh nghi lễ (hương án / bình phong tựa hậu + bàn trà + ghế + đèn + bình + chậu)
//  1: Thư phòng & Tàng thư (tàng thư giá + án thư tựa tường + ghế + đèn + bình + chuông)
//  2: Phòng nghỉ & Tĩnh thất (giường lệch trục cửa + bình phong + tủ + bàn trà + đèn + ghế)
//  3: Yến sảnh & Trà thất (bàn trà đạo + ghế + chậu cây + giá chuông + bình phong + đèn + bình)
//  4: Lầu vọng cảnh & Cầm kỳ (án thư + tàng thư giá + giá chuông + bàn trà + đèn + bình + chậu)
const PROP_PROGRAMS = [
  ['altar', 'screen', 'teatable', 'seat', 'lantern', 'vase', 'planter'],
  ['bookshelf', 'desk', 'seat', 'lantern', 'vase', 'planter', 'chime'],
  ['bed', 'screen', 'cabinet', 'teatable', 'lantern', 'seat', 'vase'],
  ['teatable', 'seat', 'planter', 'chime', 'screen', 'lantern', 'cabinet'],
  ['desk', 'bookshelf', 'chime', 'teatable', 'lantern', 'vase', 'seat'],
];

export const estatePropFamily = (S) => S.fam === 'modern' ? 2 : S.fam === 'western' ? 1 : 0;

function furniture(b, floor, h, kind, reserved) {
  const variant = (h + floor.i) % PROP_PROGRAMS.length;
  const programIdx = floor.i === 0 ? (b.main ? 0 : (h % 2 ? 3 : 1)) : (floor.i + variant) % PROP_PROGRAMS.length;
  const types = PROP_PROGRAMS[programIdx];
  const slots = [], pad = 0.42;
  const bounds = (r) => Math.abs(r.x) + r.w / 2 < b.w / 2 - 0.48 && Math.abs(r.z) + r.d / 2 < b.d / 2 - 0.48;
  const allowed = (r) => bounds(r) && !reserved.some((k) => intersectsEstateRect(k, r, pad)) && !slots.some((k) => intersectsEstateRect(k.bounds, r, 0.65));
  // Vách sau ưu tiên hương án / tàng thư / giường tựa sơn, khoảng giữa giữ minh đường thông thoáng, hai bên là bàn trà / ghế / đèn / bình.
  const side = (h + floor.i) % 2 ? 1 : -1, used = new Set();
  const poses = [
    [side * 0.34, -0.32, 0], [-side * 0.34, -0.32, 0],
    [side * 0.35, 0.08, -side * Q], [-side * 0.35, 0.10, side * Q],
    [side * 0.35, 0.34, -side * Q], [-side * 0.35, 0.34, side * Q],
    [side * 0.20, -0.30, 0], [-side * 0.20, -0.30, 0],
    [side * 0.26, 0.30, 0], [-side * 0.26, 0.30, 0],
    [side * 0.37, -0.14, -side * Q], [-side * 0.37, -0.14, side * Q],
    [side * 0.17, 0.24, 0], [-side * 0.17, 0.24, 0],
    [side * 0.22, -0.06, 0], [-side * 0.22, -0.04, 0],
  ];
  for (const [i, type] of types.entries()) {
    const t = SLOT_TYPES[type];
    const backPref = type === 'bed' || type === 'screen' || type === 'altar' || type === 'bookshelf';
    for (let j = 0; j < poses.length; j++) {
      const p = (j + (backPref ? 0 : i + variant)) % poses.length;
      if (used.has(p)) continue;
      const [u, v, ry] = poses[p], x = b.w * u, z = b.d * v;
      // Giường không đặt chính diện trục cửa tầng trệt (chuẩn phong thủy dương trạch)
      if (type === 'bed' && Math.abs(x) < 1.5 && Math.abs(ry) < 0.5) continue;
      const across = Math.abs(ry) > 1, rect = dims(x, z, across ? t.d : t.w, across ? t.w : t.d);
      const use = { x: x + Math.sin(ry) * (t.d / 2 + 0.65), z: z + Math.cos(ry) * (t.d / 2 + 0.65) };
      if (!allowed(rect) || !bounds(dims(use.x, use.z, 0.48, 0.48)) || reserved.some((k) => rectContains(k, use.x, use.z, 0.09))) continue;
      used.add(p);
      slots.push({ ...t, id: `${b.id}:${floor.i}:${type}`, kind: type, x, z, ry, bounds: rect, use, theme: kind });
      break;
    }
  }
  return slots;
}

function coreOf(b, n, fh, layout, h) {
  const maxAxis = b.d >= 12.4 && AXIS_Z.has(layout.style);
  const alongZ = (maxAxis && ((h % 3 !== 1) || b.w < b.d)) || b.d > b.w + 0.6;
  const axis = alongZ ? b.d : b.w, across = alongZ ? b.w : b.d;
  const nSteps = Math.ceil(fh / 0.18), tread = cap((axis - 2.65) / (nSteps - 1), 0.247, 0.29);
  const width = cap(across * 0.20, MIN_STAIR_W, 2.25);
  const band = (across / 2 - width / 2 - 1.15), hand = (h % 4 < 2 ? 1 : -1), swap = (h % 3 === 0) !== STRAIGHT.has(layout.style);
  const stairs = Array.from({ length: n - 1 }, (_, i) => flight(b, i, b.plinth + i * fh, fh, alongZ, (swap && i % 2 ? -1 : 1) * hand, (i % 2 ? -1 : 1) * hand * band, { tread, width }));
  const villa = h >= 16;
  return { stairs, exterior: [outerStair(b, 1, layout, villa), ...(b.back ? [outerStair(b, -1, layout, villa)] : [])] };
}

function buildingLevels(b, layout, h, ground, n, fh, kind) {
  const { stairs, exterior } = coreOf(b, n, fh, layout, h);
  const floors = Array.from({ length: n }, (_, i) => {
    const y = b.plinth + i * fh, incoming = stairs[i - 1], outgoing = stairs[i];
    const reserved = [incoming?.keep, outgoing?.keep].filter(Boolean);
    const portal = portalFor(b, { y }, reserved.filter((s) => s.w > 2.5 && s.d > 2.5));
    const doors = i === 0 ? [dims(0, b.d / 2 - 1.45, 2.65, 2.9), ...(b.back ? [dims(0, 1.45 - b.d / 2, 2.65, 2.9)] : [])] : [];
    const hallName = (b.main && layout.site?.rooms?.[i]) || (i === 0 ? b.name : MID[i % MID.length]);
    const floor = {
      i, name: hallName, y, h: fh, portal, slabs: cutSlab(b.w, b.d, incoming?.hole), hole: incoming?.hole || null,
      guards: incoming?.guards.map((g) => wallAt(g, y, 1.05)) || [], walls: wallsFor(b, i, y, fh - SLAB),
      keep: [...reserved, ...doors, portal.keep], slots: [], k: i === 0 ? ground?.k ?? null : null,
    };
    floor.slots = furniture(b, floor, h, kind, floor.keep);
    return floor;
  });
  return { id: b.id, b, floors, stairs, exterior, family: estatePropFamily(layout.S) };
}

/** Compose real playable floors for all buildings AND towers while preserving legacy zone IDs & indices. */
export function buildEstateLevels(layout, h) {
  const villa = h >= 16, zones = layout.zones.map((z) => ({ ...z }));
  const hallLevels = layout.buildings.map((original) => {
    const n = original.main
      ? (villa ? Math.max(2, original.floors) : HOUSE_LEVELS[layout.style] || 3)
      : (WING_LEVELS[layout.style] || 2);
    const fh = villa ? (original.floors === 3 ? 3.3 : 3.15) : original.main ? (layout.S.fam === 'asian' ? 3.30 : 3.65) : 3.20;
    const shellH = layout.S.fam === 'asian' && !villa ? n * fh * 1.14 : n * fh;
    const b = { ...original, h: Math.max(original.h, shellH), floors: n };
    return buildingLevels(b, layout, h, zones.find((z) => z.id === b.id), n, fh, 'hall');
  });
  const towerLevels = villa ? [] : estateTowerLevels(layout, h);
  const levels = [...hallLevels, ...towerLevels];
  for (const v of levels) for (const f of v.floors) {
    const b = v.b;
    if (f.k != null) {
      zones[f.k] = { ...zones[f.k], level: f.i, buildingId: b.id, levelHeight: f.h, levelKeep: f.keep };
    } else {
      f.k = zones.length;
      zones.push({
        k: f.k, id: `${b.id}_floor_${f.i}`, kind: 'hall',
        name: `${b.name} · Tầng ${f.i + 1} · ${f.name}`,
        x: b.x, z: b.z, ry: b.ry || 0, w: b.w, d: b.d,
        h: f.h - SLAB, plinth: f.y, buildingId: b.id,
        level: v.tower ? f.i + 10 : f.i, tower: !!v.tower,
        levelHeight: f.h, levelKeep: f.keep,
      });
    }
  }
  const flatSlots = levels.flatMap((v) => v.floors.flatMap((f) => f.slots));
  flatSlots.forEach((s, i) => { s.index = i; });
  const towers = towerLevels.length ? towerLevels.map((v) => v.b) : (layout.towers || []);
  return { ...layout, buildings: hallLevels.map((v) => v.b), towers, levels, zones, flatSlots };
}

/** Ánh xạ chân người sang gian/tầng (cả nhà chính, sương điện lẫn tháp), loại trên mái. */
export function estateLevelAt(layout, lx, lz, y) {
  for (const v of layout.levels || []) {
    const b = v.b, q = levelLocal(b, lx, lz), floors = v.floors, top = floors[floors.length - 1];
    if (Math.abs(q.x) > b.w / 2 + 0.08 || Math.abs(q.z) > b.d / 2 + 0.08 || (y != null && (y < b.plinth - 0.36 || y >= top.y + top.h - 0.16))) continue;
    let f = floors[0];
    if (y != null) for (let i = 1; i < floors.length; i++) if (y >= floors[i].y - 0.08) f = floors[i];
    return { building: v, floor: f, x: q.x, z: q.z };
  }
  return null;
}
