// Playable secondary towers (all 16 Biệt Phủ). All rectangles are building-local
// metres, +z faces the 2.4 m entrance and y is the exact walking surface.
// Independent of estate-levels.js, which composes these levels into layout.levels.
const SLAB = 0.24;
const PLINTH = 0.54;
const FRONT_HALL = 4.65;
const WALL = 0.20;
const RAIL_PAD = 0.15;
const GAP = 0.32;
const MIN_BREADTH = 9.6;
const rect = (x, z, w, d) => ({ x, z, w, d });
const point = (x, z, y) => ({ x, z, y });

// Storeys & viewing crown per architectural style (heights match est-*.js towers).
const PROGRAMS = {
  cungdinh: [7, 3.30, 'Đài vọng tiên'], moorish: [6, 3.40, 'Đài ngắm vườn'],
  hue: [5, 3.15, 'Lầu chuông đón gió'], tuscan: [6, 3.45, 'Hành lang chuông đá'],
  nhatban: [6, 3.15, 'Đài vọng cảnh tầng cao'], kinh: [7, 3.35, 'Đài kính toàn cảnh'],
  palladian: [6, 3.50, 'Đài vọng cảnh'], chateau: [7, 3.45, 'Vọng lâu mái đá'],
  giangnam: [7, 3.15, 'Lầu ngắm trăng'], toigian: [5, 3.20, 'Phòng nhìn trời'],
  hanok: [5, 3.10, 'Lầu chuông phong cảnh'], tudor: [6, 3.35, 'Gác đồng hồ'],
  thai: [6, 3.25, 'Lầu đón bình minh'], nhietdoi: [5, 3.25, 'Hiên trên tán'],
  mughal: [7, 3.40, 'Đài vòm cẩm thạch'], bali: [6, 3.10, 'Lầu chóp nhiều tầng'],
};
// True ground-floor tower footprint (w × d) per style — 1:1 with est-*.js exterior walls.
export const TOWER_FOOTPRINT = {
  hue: [10.6, 10.6],
};
const ROOMS = {
  asian: ['Sảnh nghinh khách', 'Trà thất', 'Tàng thư', 'Gian cầm kỳ', 'Thư phòng', 'Gian tĩnh tu'],
  western: ['Sảnh tiếp khách', 'Phòng đọc', 'Tàng thư', 'Phòng nhạc', 'Phòng nghỉ', 'Gian trưng bày'],
  modern: ['Sảnh đón', 'Phòng đọc', 'Phòng sinh hoạt', 'Gian trưng bày', 'Phòng nghỉ', 'Vườn trên cao'],
  mughal: ['Sảnh khảm đá', 'Gian trà', 'Tàng thư', 'Phòng nhạc', 'Thư phòng', 'Gian tĩnh tu'],
};

const TOWER_SLOT_TYPES = {
  seat: { name: 'Ghế tựa', w: 0.96, d: 0.94, h: 0.98 },
  desk: { name: 'Án thư', w: 1.72, d: 0.84, h: 0.80 },
  lantern: { name: 'Đèn chân', w: 0.60, d: 0.60, h: 0.95 },
  vase: { name: 'Bình gốm', w: 0.52, d: 0.52, h: 0.77 },
  planter: { name: 'Chậu cây', w: 0.92, d: 0.83, h: 1.25 },
  chime: { name: 'Giá chuông', w: 0.71, d: 0.57, h: 1.57 },
  teatable: { name: 'Bàn trà đạo', w: 1.28, d: 0.82, h: 0.54 },
  bookshelf: { name: 'Tàng thư giá', w: 1.52, d: 0.52, h: 1.95 },
  altar: { name: 'Hương án', w: 1.72, d: 0.72, h: 1.18 },
};
const TOWER_PROGRAMS = [
  ['lantern', 'vase', 'planter', 'seat'],
  ['teatable', 'seat', 'lantern', 'chime'],
  ['bookshelf', 'desk', 'lantern', 'vase'],
  ['altar', 'lantern', 'chime', 'planter'],
];

const intersects = (a, b, pad = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + pad;
const inside = (r, x, z, pad = 0) => Math.abs(r.x - x) <= r.w / 2 + pad && Math.abs(r.z - z) <= r.d / 2 + pad;

function cutFloor(b, hole) {
  if (!hole) return [rect(0, 0, b.w, b.d)];
  const left = hole.x - hole.w / 2, right = hole.x + hole.w / 2;
  const front = hole.z + hole.d / 2;
  return [
    rect((left - b.w / 2) / 2, 0, left + b.w / 2, b.d),
    rect((right + b.w / 2) / 2, 0, b.w / 2 - right, b.d),
    rect((left + right) / 2, (front + b.d / 2) / 2, right - left, b.d / 2 - front),
  ].filter((r) => r.w > 0.02 && r.d > 0.02);
}

function wallsFor(b, i, y, height) {
  const walls = [
    { ...rect(0, -b.d / 2, b.w, WALL), y, h: height },
    ...[-1, 1].map((s) => ({ ...rect(s * b.w / 2, 0, WALL, b.d), y, h: height })),
  ];
  if (i > 0) walls.push({ ...rect(0, b.d / 2, b.w, WALL), y, h: height });
  else {
    const side = (b.w - 2.4) / 2;
    for (const s of [-1, 1]) walls.push({ ...rect(s * (1.2 + side / 2), b.d / 2, side, WALL), y, h: height });
    if (height > 2.7) walls.push({ ...rect(0, b.d / 2, 2.4, WALL), y: y + 2.7, h: height - 2.7 });
  }
  return walls;
}

function switchback(b, from, fh, side) {
  const y = b.plinth + from * fh, top = b.plinth + (from + 1) * fh;
  const half = Math.ceil(fh / (2 * 0.18)), rise = fh / (2 * half);
  const sw = Math.min(1.85, (b.w - 1.6) / 4);
  const outer = b.w / 2 - 0.30, inner = outer - 2 * sw - GAP;
  const lowX = side * (inner + sw / 2), highX = side * (outer - sw / 2);
  const front = b.d / 2 - FRONT_HALL;
  const tread = Math.min(0.28, (b.d - FRONT_HALL - 1.65 - 0.30) / half);
  const run = half * tread, back = front - run;
  const mid = y + fh / 2;
  const landingBack = -b.d / 2 + 0.30, landingDepth = back - landingBack;
  const turnZ = back - landingDepth / 2;
  const bandWidth = outer - inner;
  const landing = { ...rect(side * (inner + outer) / 2, (back + landingBack) / 2, bandWidth, landingDepth), y: mid, rise: SLAB };
  const steps = [], route = [point(0, front + 0.70, y), point(lowX, front + 0.70, y)];
  const append = (p) => {
    const a = route[route.length - 1], n = Math.ceil(Math.hypot(p.x - a.x, p.z - a.z) / 1.4);
    for (let j = 1; j <= n; j++) route.push(point(a.x + (p.x - a.x) * j / n, a.z + (p.z - a.z) * j / n, a.y + (p.y - a.y) * j / n));
  };
  for (let j = 0; j < half; j++) {
    const step = { ...rect(lowX, front - (j + 0.5) * tread, sw, tread), y: y + (j + 1) * rise, rise };
    steps.push(step);
    append(point(step.x, step.z, step.y));
  }
  append(point(lowX, turnZ, mid));
  append(point(highX, turnZ, mid));
  for (let j = 0; j < half; j++) {
    const step = { ...rect(highX, back + (j + 0.5) * tread, sw, tread), y: y + (half + j + 1) * rise, rise };
    steps.push(step);
    append(point(step.x, step.z, step.y));
  }
  append(point(highX, front + 0.70, top));
  append(point(0, front + 0.70, top));

  const rails = [];
  const rail = (a, end, acrossZ) => rails.push({ a, b: end, acrossZ });
  for (const s of [-1, 1]) {
    const lx = lowX + s * (sw / 2 + RAIL_PAD), hx = highX + s * (sw / 2 + RAIL_PAD);
    rail(point(lx, front, y + rise), point(lx, back, mid), true);
    rail(point(hx, back, mid + rise), point(hx, front, top), true);
  }
  for (const edge of [inner - RAIL_PAD, outer + RAIL_PAD]) {
    rail(point(side * edge, back, mid), point(side * edge, landingBack, mid), true);
  }

  const innerEdge = inner - RAIL_PAD;
  const hole = rect(side * (innerEdge + b.w / 2) / 2, (-b.d / 2 + front) / 2, b.w / 2 - innerEdge, front + b.d / 2);
  const guardFront = front - 0.18, divider = inner + sw + GAP / 2;
  const guards = [
    rect(side * innerEdge, (-b.d / 2 + guardFront) / 2, 0.12, guardFront + b.d / 2),
    rect(side * (innerEdge + divider) / 2, guardFront, divider - innerEdge, 0.12),
  ];
  const keep = rect(side * (innerEdge + b.w / 2) / 2, (-b.d / 2 + front + 1.20) / 2, b.w / 2 - innerEdge, front + 1.20 + b.d / 2);
  return {
    from, to: from + 1, steps, route, rails, landings: [landing], hole, guards, keep,
    acrossZ: true, y, top, rise, tread, run, sw, side,
  };
}

function exteriorStair(b) {
  const n = Math.ceil(b.plinth / 0.18), rise = b.plinth / n, tread = 0.30;
  const edge = b.d / 2 + 1.20, width = Math.min(3.2, b.w - 1.0);
  const steps = Array.from({ length: n }, (_, j) => ({
    ...rect(0, edge + (n - j - 0.5) * tread, width, tread), y: (j + 1) * rise, rise,
  }));
  return { sign: 1, steps, route: [point(0, edge + n * tread + 0.9, 0), point(0, b.d / 2 - 0.90, b.plinth)] };
}

function towerFurniture(b, floor, h) {
  const types = TOWER_PROGRAMS[(floor.i + h) % TOWER_PROGRAMS.length];
  const slots = [];
  const bounds = (r) => Math.abs(r.x) + r.w / 2 < b.w / 2 - 0.45 && Math.abs(r.z) + r.d / 2 < b.d / 2 - 0.45;
  const allowed = (r) => bounds(r) && !floor.keep.some((k) => intersects(k, r, 0.25)) && !slots.some((k) => intersects(k.bounds, r, 0.48));
  const Q = Math.PI / 2;
  const poses = [
    [-b.w * 0.34, b.d * 0.24, Q], [b.w * 0.34, b.d * 0.24, -Q],
    [-b.w * 0.34, b.d * 0.36, Q], [b.w * 0.34, b.d * 0.36, -Q],
    [-b.w * 0.26, -b.d * 0.32, 0], [b.w * 0.26, -b.d * 0.32, 0],
    [-b.w * 0.34, -b.d * 0.08, Q], [b.w * 0.34, -b.d * 0.08, -Q],
  ];
  const used = new Set();
  for (const kind of types) {
    const t = TOWER_SLOT_TYPES[kind];
    if (!t) continue;
    for (let j = 0; j < poses.length; j++) {
      if (used.has(j)) continue;
      const [x, z, ry] = poses[j], across = Math.abs(ry) > 1;
      const r = rect(x, z, across ? t.d : t.w, across ? t.w : t.d);
      const use = { x: x + Math.sin(ry) * (t.d / 2 + 0.62), z: z + Math.cos(ry) * (t.d / 2 + 0.62) };
      if (!allowed(r) || !bounds(rect(use.x, use.z, 0.42, 0.42)) || floor.keep.some((k) => inside(k, use.x, use.z, 0.05))) continue;
      used.add(j);
      slots.push({ ...t, id: `${b.id}:${floor.i}:${kind}`, kind, x, z, ry, bounds: r, use, theme: 'tower' });
      break;
    }
  }
  return slots;
}

function towerLevels(t, layout, h) {
  const fam = layout.S.fam, profile = PROGRAMS[layout.style] || [5, 3.20, 'Đài vọng cảnh'];
  const available = t.h - PLINTH - 0.65;
  const n = Math.max(4, Math.min(7, profile[0], Math.floor(available / 3.0)));
  const fh = Math.min(profile[1], available / n);
  const [fpW, fpD] = TOWER_FOOTPRINT[layout.style] || [MIN_BREADTH, MIN_BREADTH];
  const b = {
    ...t, w: Math.max(MIN_BREADTH, Math.min(t.w, fpW)), d: Math.max(MIN_BREADTH, Math.min(t.d, fpD)),
    ry: t.ry || 0, back: false, plinth: PLINTH, floors: n,
  };
  const hand = h % 2 ? -1 : 1;
  const stairs = Array.from({ length: n - 1 }, (_, i) => switchback(b, i, fh, i % 2 ? -hand : hand));
  const rooms = ROOMS[fam] || ROOMS.asian;
  const floors = Array.from({ length: n }, (_, i) => {
    const y = b.plinth + i * fh, incoming = stairs[i - 1], outgoing = stairs[i];
    const front = b.d / 2 - FRONT_HALL;
    const portalKeep = rect(0, b.d / 2 - FRONT_HALL / 2, 2.8, FRONT_HALL);
    const portalZ = Math.min(b.d / 2 - 2.25, front + 1.85);
    const portal = { x: 0, z: portalZ, spawnX: 0, spawnZ: Math.min(b.d / 2 - 0.95, portalZ + 1.35), y, keep: portalKeep };
    const floor = {
      i, y, h: fh, k: null, name: i === n - 1 ? profile[2] : rooms[i % rooms.length], portal,
      slabs: cutFloor(b, incoming?.hole), hole: incoming?.hole || null,
      guards: (incoming?.guards || []).map((r) => ({ ...r, y, h: 1.05 })),
      walls: wallsFor(b, i, y, fh - SLAB),
      keep: [incoming?.keep, outgoing?.keep, rect(0, front + 0.70, b.w, 1.3), portalKeep].filter(Boolean),
      slots: [],
    };
    floor.slots = towerFurniture(b, floor, h);
    return floor;
  });
  return {
    id: b.id, b, floors, stairs, exterior: [exteriorStair(b)],
    family: fam === 'modern' ? 2 : fam === 'western' ? 1 : 0, tower: true,
  };
}

export function estateTowerLevels(layout, h) {
  if (!Number.isInteger(h) || h < 0 || h > 255) return [];
  return (layout.towers || []).map((tower) => towerLevels(tower, layout, h));
}
