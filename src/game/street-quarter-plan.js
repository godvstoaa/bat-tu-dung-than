// Append-only street kiosks. This plan reads existing lots and shops; it never allocates either.
// The roadside/plaza samplers below are also used by citydress3d for the *existing* props.
import * as L from './citylayout.js';
import { allHouses, inPhuPlot, isRemoved, phuPlots, villaPlots, walkers4 } from './city4.js';
import { cityShops } from './shops.js';
import { itemsOfShop } from './items.js';
import { heightAt } from './terrain.js';
import { isWater, LAKE, octMax } from './waterways.js';

export const KIOSK = Object.freeze({ hw: 1.15, hd: 0.8, height: 2.64, stand: 1.4, radius: 1.2,
  solidHw: 1.07, solidHd: 0.56, solidZ: -0.24 }); // one solid counter/body; the 1.4 m service opening faces +z
const SEED = 'kq-v1';
const WALK_CLEAR = 0.75; // 0.3 m body probe + 0.5 m collision-cell diagonal/2, rounded up
const APPROACH = 6.2;
const BUCKET = 64;
const squared = (x, z) => x * x + z * z;
export function dressHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export const dressRand = (s) => (dressHash(s) % 10007) / 10007;
export const stallWidth = (seed) => 3 + dressRand(seed + 'w');

const frame = (a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  return { len, tx: dx / len, tz: dz / len };
};
const centreOf = (p) => ({ x: p.reduce((s, q) => s + q.x, 0) / p.length, z: p.reduce((s, q) => s + q.z, 0) / p.length });
const inCell = (c, x, z) => x >= c.x0 && x < c.x1 && z >= c.z0 && z < c.z1;
function segmentDistance(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (squared(dx, dz) || 1)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}
export function nearDressCross(cell, x, z, self) {
  return cell.roads.some((r) => r !== self && !r.bridge && segmentDistance(x, z, r.a, r.b) < r.w / 2 + 2);
}

/** Exact legacy trees, lanterns and avenue stalls, including which trunk cell owns each prop. */
export function roadDressSlots(cell, tree, lamp, stall) {
  for (const r of cell.roads) {
    if (r.bridge || (r.kind !== 'avenue' && r.kind !== 'ring')) continue;
    const { len, tx, tz } = frame(r.a, r.b), nx = -tz, nz = tx, avenue = r.kind === 'avenue';
    const step = avenue ? 14 : 32, off = r.w / 2 - 1.2;
    for (let s = step / 2; s < len; s += step) {
      const px = r.a.x + tx * s, pz = r.a.z + tz * s;
      if (!inCell(cell, px, pz)) continue;
      const k = Math.round(s / step);
      for (const sv of [-1, 1]) {
        const x = px + nx * off * sv, z = pz + nz * off * sv;
        if (nearDressCross(cell, x, z, r) || inPhuPlot(x, z)) continue;
        const ry = Math.atan2(-nx * sv, -nz * sv);
        if (avenue && tree) tree(x, z, `${r.id}|${k}|${sv}`, dressHash(`${r.id}|${sv}`) & 1 ? 'hoe' : 'du');
        if (!avenue || k % 2 === 0) lamp(x - tx * 3, z - tz * 3, ry - Math.PI / 2, k % 4 === 0);
        if (avenue && stall && k % 3 === (sv > 0 ? 1 : 2)) {
          const sx = px + tx * step / 2 + nx * (off - 1.6) * sv, sz = pz + tz * step / 2 + nz * (off - 1.6) * sv;
          if (!nearDressCross(cell, sx, sz, r)) stall(sx, sz, ry, `av${r.id}${k}${sv}`);
        }
      }
    }
  }
}

export function perimeterSlots(p, cx, cz, step, inset, phase, visit) {
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], { len, tx, tz } = frame(a, b), n = Math.max(1, Math.floor(len / step));
    const side = Math.sign((cx - a.x) * -tz + (cz - a.z) * tx);
    for (let k = 0; k + phase < n; k++) {
      const t = (k + phase) / n;
      let x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const d = Math.hypot(cx - x, cz - z) || 1;
      x += ((cx - x) / d) * inset; z += ((cz - z) / d) * inset;
      visit(x, z, i, k, Math.atan2(-tz * side, tx * side));
    }
  }
}

export function plazaMarketAvoid(plaza, cx, cz) {
  const middle = plaza.id.startsWith('plaza-trung');
  return [{ ...plaza.centre, r: middle ? 26 : 14 },
    ...L.landmarks().filter((m) => m.plaza === plaza.id).map(({ x, z }) => ({ x, z, r: 34 })),
    ...L.stations().filter((s) => Math.hypot(s.x - cx, s.z - cz) < 120).map(({ x, z }) => ({ x, z, r: 12 })),
    ...(middle ? [{ ...centreOf(plaza.polys[0]), r: 24 }] : [])];
}

export function insideDressQuad(p, x, z) {
  let sign = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], cross = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
    if (Math.abs(cross) < 1e-9) continue;
    if (sign && Math.sign(cross) !== sign) return false;
    sign = Math.sign(cross);
  }
  return true;
}

/** Legacy market footprints must be reserved in both quality tiers. */
export function marketDressSlots(p, seed, avoid, low, visit) {
  const xs = p.map((q) => q.x), zs = p.map((q) => q.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const ry = Math.atan2(p[1].x - p[0].x, p[1].z - p[0].z), sx = low ? 12 : 8, sz = low ? 14 : 9;
  let k = 0;
  for (let a = x0 + 7; a < x1 - 6; a += sx) for (let b = z0 + 7; b < z1 - 6; b += sz) {
    const sd = `${seed}|${k++}`, x = a + (dressRand(sd) - 0.5) * 1.2, z = b + (dressRand(sd + 'b') - 0.5) * 1.2;
    if (!insideDressQuad(p, x, z) || avoid.some((q) => Math.hypot(x - q.x, z - q.z) < q.r) || dressRand(sd + 'e') < 0.15) continue;
    if (p.some((q, i) => segmentDistance(x, z, q, p[(i + 1) % p.length]) < 6)) continue;
    const flip = dressHash(sd) & 1 ? 1 : -1;
    visit(x, z, ry + (flip > 0 ? 0 : Math.PI), sd, x + Math.sin(ry) * 1.2 * flip, z + Math.cos(ry) * 1.2 * flip);
  }
}

// OBB checks use the same local x/z axes as THREE and obstacles.addSolidOBB.
export const quarterBox = (x, z, ry, hw, hd) => {
  const c = Math.cos(ry), s = Math.sin(ry);
  return { x, z, ry, hw, hd, tx: c, tz: -s, nx: s, nz: c };
};
const at = (b, x, z) => ({ x: b.x + b.tx * x + b.nx * z, z: b.z + b.tz * x + b.nz * z });
const corners = (b) => [at(b, -b.hw, -b.hd), at(b, b.hw, -b.hd), at(b, b.hw, b.hd), at(b, -b.hw, b.hd)];
function intersects(a, b) {
  const x = b.x - a.x, z = b.z - a.z;
  for (const [u, v] of [[a.tx, a.tz], [a.nx, a.nz], [b.tx, b.tz], [b.nx, b.nz]]) {
    const ra = a.hw * Math.abs(a.tx * u + a.tz * v) + a.hd * Math.abs(a.nx * u + a.nz * v);
    const rb = b.hw * Math.abs(b.tx * u + b.tz * v) + b.hd * Math.abs(b.nx * u + b.nz * v);
    if (Math.abs(x * u + z * v) > ra + rb + 1e-7) return false;
  }
  return true;
}
const span = (a, b, pad) => quarterBox((a.x + b.x) / 2, (a.z + b.z) / 2,
  Math.atan2(a.z - b.z, b.x - a.x), Math.hypot(b.x - a.x, b.z - a.z) / 2 + pad, pad);
const diskHits = (d, b) => {
  const x = d.x - b.x, z = d.z - b.z;
  return squared(Math.max(0, Math.abs(x * b.tx + z * b.tz) - b.hw), Math.max(0, Math.abs(x * b.nx + z * b.nz) - b.hd)) <= d.r * d.r;
};
const extents = (b) => b.r != null ? [b.r, b.r] : [Math.abs(b.tx) * b.hw + Math.abs(b.nx) * b.hd, Math.abs(b.tz) * b.hw + Math.abs(b.nz) * b.hd];
function clearanceIndex() {
  const grid = new Map();
  function each(b, visit) {
    const [ex, ez] = extents(b);
    for (let i = Math.floor((b.x - ex) / BUCKET); i <= Math.floor((b.x + ex) / BUCKET); i++) {
      for (let j = Math.floor((b.z - ez) / BUCKET); j <= Math.floor((b.z + ez) / BUCKET); j++) visit(i * 4096 + j);
    }
  }
  return {
    add(reason, b, road = null) {
      const entry = { reason, b, road };
      each(b, (k) => { let list = grid.get(k); if (!list) grid.set(k, (list = [])); list.push(entry); });
    },
    reasons(b, source, stand, out) {
      each(b, (k) => { for (const entry of grid.get(k) || []) {
        const { reason, b: other, road } = entry;
        if ((road && road === source) || out.has(reason)) continue;
        // A pedestrian can cross the access lane, but neither the kiosk nor its standing pocket can sit on the route.
        const tested = reason === 'walker' && stand ? stand : b;
        if (other.r != null ? diskHits(other, tested) : intersects(tested, other)) out.add(reason);
      } });
    },
  };
}

function existingClearance(roads, plazas) {
  const keep = clearanceIndex();
  const disk = (reason, x, z, r) => keep.add(reason, { x, z, r });
  const door = (d, nx, nz, reach = 4.1) => keep.add('door', span(d, { x: d.x + nx * reach, z: d.z + nz * reach }, 1.15));
  const stall = (x, z, ry, seed) => {
    const b = quarterBox(x, z, ry, stallWidth(seed) / 2 + 0.28, 1.28); // fabric roof, posts and stock all project forward
    keep.add('stall', { ...b, ...at(b, 0, 1) });
  };
  for (const road of roads) if (!road.bridge) keep.add('intersection', span(road.a, road.b, road.w / 2 + 2), road);
  for (const b of L.bridges()) keep.add('bridge', quarterBox(b.x, b.z, Math.atan2(-b.az, b.ax), b.L + 24, b.W / 2 + 7));
  for (const s of L.stations()) disk('station', s.x, s.z, 12); // includes the horse, cart and both lanterns
  for (const s of L.spawnPoints()) disk('station', s.x, s.z, 3.5);
  for (const m of L.landmarks()) {
    if (m.w) {
      const ry = Math.atan2(m.door.x - m.x, m.door.z - m.z);
      keep.add('landmark', quarterBox(m.x, m.z, ry, m.w / 2 + 2.5, m.d / 2 + 2.5));
      disk('landmark', m.door.x, m.door.z, 13); // terrace stairs and the profession desk + its props, not just the building
    }
  }
  for (const p of [...phuPlots(), ...villaPlots()]) {
    const b = quarterBox(p.x, p.z, p.ry, p.W / 2 + 0.8, p.D / 2 + 0.8), gate = at(b, 0, p.D / 2 + (p.u0 != null ? 4.5 : 1.8));
    keep.add('estate', b);
    disk('estate', gate.x, gate.z, 4.5);
  }
  for (const h of allHouses()) {
    const b = quarterBox(h.x, h.z, h.ry, h.w / 2 + 0.14, h.d / 2 + 0.14);
    keep.add('lot', b); // includes the original lot of replaced houses
    door(h.door, h.nx, h.nz);
    if (!isRemoved(h.id) && (h.use === 'shop' || h.use === 'fortune') && h.w >= 5.5 && dressHash(`${h.id}|aw`) % 4 === 0) {
      keep.add('stall', { ...b, ...at(b, 0, h.d / 2 + 0.75), hw: Math.min(h.w - 1, 4.2) / 2 + 0.3, hd: 1.02 });
    }
  }
  for (const walker of walkers4()) for (let i = 1; i < walker.path.length; i++) {
    keep.add('walker', span(walker.path[i - 1], walker.path[i], WALK_CLEAR));
  }
  for (const id of L.cityCells()) {
    const cell = L.cell(id);
    for (const g of cell.gaps) {
      const b = quarterBox(g.x, g.z, Math.atan2(g.nx, g.nz), g.w / 2 + 0.55, 0.7);
      keep.add('fence', b);
      const p = at(b, 0, -2.2); disk('tree', p.x, p.z, 1.1);
    }
    for (const g of cell.gardens) { disk('tree', g.x, g.z, 1.3); disk('lamp', g.x + g.nx * 3, g.z + g.nz * 3, 0.7); }
    roadDressSlots(cell, (x, z) => disk('tree', x, z, 1.1), (x, z, ry) => {
      disk('lamp', x, z, 0.55);
      keep.add('lamp', quarterBox(x + Math.cos(ry) * 0.4, z - Math.sin(ry) * 0.4, ry, 0.7, 0.5)); // lantern and projecting arm
    }, stall);
  }
  for (const p of plazas) for (const poly of p.polys) {
    const { x, z } = centreOf(poly);
    // Civic plazas contain deterministic market/trees. Ward courts with wells are not candidates.
    const avoid = plazaMarketAvoid(p, x, z);
    for (const q of avoid) disk('plazaApproach', q.x, q.z, q.r);
    perimeterSlots(poly, x, z, 13, 3, 0.5, (tx, tz) => disk('tree', tx, tz, 1.35));
    for (const low of [false, true]) marketDressSlots(poly, `mk${p.id}${Math.round(x)}`, avoid, low, stall);
  }
  return keep;
}

const ORDER = ['boundary', 'water', 'bridge', 'station', 'estate', 'landmark', 'plazaApproach', 'intersection', 'lot', 'door', 'walker', 'lamp', 'tree', 'stall', 'fence', 'kiosk', 'shop'];
function dryAndFlat(b, y) {
  // Sub-metre samples with a quay-wide water reserve, including the roof corners and the whole walking approach.
  const w = Math.ceil(b.hw * 2 / 0.6), d = Math.ceil(b.hd * 2 / 0.6);
  for (let i = 0; i <= w; i++) for (let j = 0; j <= d; j++) {
    const p = at(b, b.hw * (2 * i / w - 1), b.hd * (2 * j / d - 1));
    if (isWater(p.x, p.z, L.CITY.QUAY_W) || Math.hypot(p.x - LAKE.x, p.z - LAKE.z) < LAKE.r + 25 || Math.abs(heightAt(p.x, p.z) - y) > 0.25) return false;
  }
  return true;
}

function* roadsideSlots(roads) {
  for (const road of roads) {
    if (road.bridge || (road.kind !== 'avenue' && road.kind !== 'ring')) continue;
    const { len, tx, tz } = frame(road.a, road.b), avenue = road.kind === 'avenue';
    const step = avenue ? 14 : 64, first = avenue ? 7 : 16, shift = avenue ? 7 : 16;
    for (let s = first; s + shift < len; s += step) for (const side of [-1, 1]) {
      const k = Math.round(s / step);
      if (avenue && k % 3 !== (side > 0 ? 2 : 0)) continue; // other phase belongs to the existing stall row
      const x = road.a.x + tx * (s + shift), z = road.a.z + tz * (s + shift);
      const nx = tz * side, nz = -tx * side; // inward, toward the unoccupied road core
      // Both fallbacks are inboard of the pedestrian line and leave an unbuilt central strip (≥ 13 m on rings).
      const choices = (avenue ? [13.2, 11.2] : [10.5, 7.7]).map((off) => ({ x: x - nx * off, z: z - nz * off }));
      yield { kind: road.kind, source: road.id, road, ry: Math.atan2(nx, nz), choices };
    }
  }
}

function plazaSlots(plazas) {
  const out = [];
  for (const p of plazas) for (const poly of p.polys) {
    const { x, z } = centreOf(poly);
    perimeterSlots(poly, x, z, 13, 2.2, 1, (x, z, edge, slot, ry) => out.push({ kind: 'plaza', source: p.id, poly, ry, choices: [{ x, z }] }));
  }
  return out;
}

function parentIndex() {
  const byDistrict = new Map(), sells = new Map();
  for (const s of cityShops()) {
    if (!s.house?.door) continue;
    if (!sells.has(s.type)) sells.set(s.type, itemsOfShop(s.type).some((it) => !it.rare && (it.price.xu || it.price.ngoc)));
    if (!sells.get(s.type)) continue; // real catalog at every stall; don't point at a service-only building
    const key = s.house.district;
    if (!byDistrict.has(key)) byDistrict.set(key, []);
    byDistrict.get(key).push(s);
  }
  return ({ x, z }) => {
    let best = null, dist = Infinity;
    for (const s of byDistrict.get(L.districtOf(x, z).id) || []) {
      const d = squared(x - s.house.door.x, z - s.house.door.z);
      if (d < dist) { best = s; dist = d; } // cityShops is already in persisted shop-key order; ties keep the earlier key
    }
    return best;
  };
}

/** Computes the same result independent of cell streaming, quality, time and save state. No runtime writes. */
export function planStreetQuarters() {
  const roads = L.roads(), plazas = L.plazas(), keep = existingClearance(roads, plazas), findParent = parentIndex();
  const kiosks = [], stats = Object.fromEntries(['avenue', 'ring', 'plaza'].map((kind) => [kind, {
    slots: 0, accepted: 0, shifted: 0, rejected: 0, primaryHits: {}, rejectedBy: {},
  }]));
  for (const slot of [...roadsideSlots(roads), ...plazaSlots(plazas)]) {
    const { kind, ry, source, road, poly, choices } = slot, row = stats[kind];
    row.slots++;
    let fail = null;
    for (let i = 0; i < choices.length; i++) {
      const { x, z } = choices[i], y = heightAt(x, z), body = quarterBox(x, z, ry, KIOSK.hw, KIOSK.hd);
      const stand = at(body, 0, KIOSK.stand), end = at(body, 0, APPROACH), access = span(stand, end, WALK_CLEAR);
      const pocket = quarterBox(stand.x, stand.z, ry, 0.7, 0.55), points = [...corners(body), ...corners(access)];
      const reasons = new Set();
      if (points.some((p) => octMax(p.x, p.z) < L.CITY.SONMON_A + 12 || octMax(p.x, p.z) > L.CITY.A - 28 ||
        (poly && !insideDressQuad(poly, p.x, p.z)))) reasons.add('boundary');
      if (points.some((p) => inPhuPlot(p.x, p.z)) || inPhuPlot(x, z)) reasons.add('estate');
      keep.reasons(body, road, null, reasons);
      keep.reasons(access, road, pocket, reasons);
      if (!dryAndFlat(body, y) || !dryAndFlat(access, y)) reasons.add('water');
      const shop = !reasons.size && findParent(stand);
      if (!reasons.size && !shop) reasons.add('shop');
      if (i === 0) for (const r of reasons) row.primaryHits[r] = (row.primaryHits[r] || 0) + 1;
      fail = ORDER.find((r) => reasons.has(r));
      if (fail) continue;
      // Coordinate IDs, never an accepted-list index: rejecting a neighbor does not renumber anything.
      const id = `${SEED}:${kind}:${source}:${Math.round(x * 1000)}:${Math.round(z * 1000)}`;
      kiosks.push({ id, kind, source, cell: L.cellIdAt(x, z), x, y, z, ry, stand, end, shifted: i > 0,
        shopKey: `shop:${shop.k}`, shopName: shop.name, trade: shop.type, finish: dressHash(id) % 4 });
      keep.add('kiosk', body); keep.add('kiosk', access);
      row.accepted++; if (i > 0) row.shifted++;
      break;
    }
    if (fail) { row.rejected++; row.rejectedBy[fail] = (row.rejectedBy[fail] || 0) + 1; }
  }
  return { kiosks, stats };
}
