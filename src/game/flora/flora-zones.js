// ============================================================================
//  FLORA · BỘ MẪU VÙNG — ngoài `sample` của thế giới mở, trường mật độ còn nhận thêm thảm cỏ
//  ở nơi hệ cũ trả 0 (docs/designs/CO-THAT-VA-NHAN-VAT-BLENDER-2026-11-25.md §5 «Vùng»):
//    (a) 16 biệt phủ + 240 biệt thự nội thành (mansionAt → unit thường): mật độ 1 trong lô, trừ nền nhà /
//        bục / vật cản / nước / lối vườn đã vẽ / gô sau; cao độ theo mẫu nền của thế giới.
//    (b) 9 tiên phủ (unit.heaven, mặt nền y = SKY_Y): mặt nạ cỏ từ tienCollision(plan) + lối lát + sỏi cào +
//        nền đình / lầu; trừ hố hồ (đảo giữa hồ vẫn có cỏ).
//  Thuần JS, KHÔNG import module nặng — mọi tra cứu nhận qua `deps` (thật: flora.js · giả: test Node).
//  Mặt nạ mỗi lô nướng theo Ô 16 m, tính lúc cần rồi giữ lại → không giật khi vừa bước vào phủ 520 m.
// ============================================================================

const TILE = 16; // m
const LOT_PAD = 0.12; // lùi mép lối lát / nền: cỏ không chui lên đá (m)
const maskKey = (x, z) => `${x.toFixed(4)},${z.toFixed(4)}`;

// ---- hình chặn (toạ độ cục bộ lô): 0 = hộp xoay · 1 = elip · 2 = tròn
const OBB = (x, z, hw, hd, ry = 0) => ({ t: 0, x, z, hw, hd, c: Math.cos(ry || 0), s: Math.sin(ry || 0) });
const ELL = (x, z, rx, rz) => ({ t: 1, x, z, rx, rz });
const CIR = (x, z, r) => ({ t: 2, x, z, r });
function bounds(s) {
  if (s.t === 0) { const R = Math.hypot(s.hw, s.hd); return [s.x - R, s.z - R, s.x + R, s.z + R]; }
  const R = s.t === 1 ? Math.max(s.rx, s.rz) : s.r;
  return [s.x - R, s.z - R, s.x + R, s.z + R];
}
export function shapeInside(s, px, pz, pad = 0) {
  const dx = px - s.x, dz = pz - s.z;
  if (s.t === 0) { const ax = s.c * dx - s.s * dz, az = s.s * dx + s.c * dz; return Math.abs(ax) <= s.hw + pad && Math.abs(az) <= s.hd + pad; }
  if (s.t === 1) return (dx / (s.rx + pad)) ** 2 + (dz / (s.rz + pad)) ** 2 <= 1;
  return dx * dx + dz * dz <= (s.r + pad) ** 2;
}
const finite = (v) => Number.isFinite(v);

/** ô hình chữ nhật đã vẽ (lối / sân / gò): chỉ nhận hộp đủ số đo */
const isRect = (p) => !!p && finite(p.x) && finite(p.z) && p.w > 0 && p.d > 0 && finite(p.w + p.d);

/**
 * Mặt nạ cỏ của một lô (cục bộ lô, gốc = tâm lô): blockers chặn, holes mở lại (đảo giữa hồ),
 * region = vùng cỏ hợp lệ (không có → cả lô). free(lx, lz) → 0..1 (nội suy song tuyến → mép mềm 1 ô).
 */
export function createLotMask({ W, D, cell = 0.25, blockers = [], holes = [], region = null }) {
  const nx = Math.ceil(W / cell), nz = Math.ceil(D / cell), tw = Math.ceil(TILE / cell);
  const x0 = -W / 2, z0 = -D / 2;
  const buckets = new Map(), holeBuckets = new Map(), tiles = new Map();
  const bucket = (map, s) => {
    const [ax, az, bx, bz] = bounds(s);
    for (let i = Math.floor((ax - x0) / TILE); i <= Math.floor((bx - x0) / TILE); i++)
      for (let j = Math.floor((az - z0) / TILE); j <= Math.floor((bz - z0) / TILE); j++) {
        const k = i * 4096 + j; let l = map.get(k); if (!l) map.set(k, (l = [])); l.push(s);
      }
  };
  for (const s of blockers) bucket(buckets, s);
  for (const s of holes) bucket(holeBuckets, s);
  function tile(ti, tj) {
    const k = ti * 4096 + tj; let t = tiles.get(k);
    if (t) return t;
    t = new Uint8Array(tw * tw);
    const bx = x0 + ti * TILE, bz = z0 + tj * TILE;
    const paint = (s, v) => {
      const [ax, az, cx, cz] = bounds(s);
      const i0 = Math.max(0, Math.floor((ax - bx) / cell)), i1 = Math.min(tw - 1, Math.floor((cx - bx) / cell));
      const j0 = Math.max(0, Math.floor((az - bz) / cell)), j1 = Math.min(tw - 1, Math.floor((cz - bz) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (shapeInside(s, bx + (i + 0.5) * cell, bz + (j + 0.5) * cell)) t[j * tw + i] = v;
    };
    if (region) paint(region, 255); else t.fill(255);
    for (const s of buckets.get(k) || []) paint(s, 0);
    for (const s of holeBuckets.get(k) || []) paint(s, 255);
    tiles.set(k, t);
    return t;
  }
  const at = (i, j) => {
    if (i < 0 || j < 0 || i >= nx || j >= nz) return 0;
    const ti = Math.floor((i * cell) / TILE), tj = Math.floor((j * cell) / TILE);
    return tile(ti, tj)[(j - tj * tw) * tw + (i - ti * tw)] / 255;
  };
  function free(lx, lz) {
    const fx = (lx - x0) / cell - 0.5, fz = (lz - z0) / cell - 0.5;
    const i0 = Math.floor(fx), j0 = Math.floor(fz), tx = fx - i0, tz = fz - j0;
    const a = at(i0, j0), b = at(i0 + 1, j0), c = at(i0, j0 + 1), d = at(i0 + 1, j0 + 1);
    const top = a + (b - a) * tx, bot = c + (d - c) * tx;
    return top + (bot - top) * tz;
  }
  return { free, cell, get tiles() { return tiles.size; } };
}

// ---- (a) biệt phủ / biệt thự nội thành: hình chặn từ mansionSolids (va chạm thật: nhà + phần nhô, đình, tháp,
//      cổng, nước, tường rào, bàn vẽ, đèn, chậu) + lối vườn đã vẽ + sân trước nhà + gô sau + gốc cây.
function cityBlockers(m, deps) {
  const L = m.layout || {}, phu = m.kind === 'phu', ry = m.ry || 0;
  const out = [];
  // nước theo hình thật (elip / hộp / đài phun / sỏi) — lùi mép 0,3 m cho triền đá
  const water = [];
  for (const p of deps.waterParts(m)) {
    if (p.shape === 'ellipse') water.push(ELL(p.x, p.z, p.rx + 0.3, p.rz + 0.3));
    else if (p.shape === 'rect') water.push(OBB(p.x, p.z, p.w / 2 + 0.3, p.d / 2 + 0.3));
    else if (p.shape === 'hedge' || p.shape === 'gravel') water.push(OBB(p.x, p.z, p.w / 2 + LOT_PAD, p.d / 2 + LOT_PAD));
    else if (p.shape === 'fountain' || p.shape === 'rock') water.push(CIR(p.x, p.z, p.r + 0.3));
  }
  out.push(...water);
  // mọi khối va chạm (thế giới) → lô; bỏ khối lưới ô trong lòng nước (đã có hình nước thật, mép mượt hơn)
  // và khối 0,6 m quanh gốc cây (thay bằng gốc nhỏ — không để ô đất trống vuông dưới tán)
  const S = deps.mansionSolids(m);
  const trunks = new Set();
  for (const t of L.trees || []) { const p = m.toWorld(t.x, t.z); trunks.add(maskKey(p.x, p.z)); }
  const push = (e, pad) => {
    if (!e || !finite(e.x) || !finite(e.z)) return;
    if (trunks.has(maskKey(e.x, e.z))) return;
    const l = deps.toLocal(m, e.x, e.z), hw = e.hw ?? e.w / 2, hd = e.hd ?? e.d / 2;
    if (water.some((s) => shapeInside(s, l.x, l.z, 0.75))) return;
    out.push(OBB(l.x, l.z, hw + pad, hd + pad, (e.ry || 0) - ry));
  };
  for (const e of S.obbs || []) push(e, LOT_PAD);
  for (const e of S.outdoorObbs || []) push(e, LOT_PAD);
  for (const e of S.exact3 || []) push(e, 0.05);
  for (const e of S.talls || []) push(e, 0.05);
  for (const p of S.plats || []) push(p, 0.15);
  // gốc cây
  for (const t of L.trees || []) out.push(CIR(t.x, t.z, t.kind === 'bamboo' || t.kind === 'hedge' ? 0.55 : 0.26 * (t.scale || 1) + 0.08));
  // lối vườn đã vẽ (estate-sites › routeStrips: hộp xoay { x, z, w, d, ry })
  for (const p of L.paths || []) if (isRect(p)) out.push(OBB(p.x, p.z, p.w / 2 + LOT_PAD, p.d / 2 + 0.02, p.ry));
  // sân trước nhà (estate-gardens › pave(apron)): phủ rộng main.w + 6 (biệt thự: main.w), sâu 5 (biệt thự: 1,6)
  const main = (L.buildings || [])[0];
  if (isRect(main)) {
    const d = phu ? 5 : 1.6, u = main.d / 2 + (finite(main.plinth) ? main.plinth : 0) + d / 2 + 0.6, r = main.ry || 0;
    out.push(OBB(main.x + Math.sin(r) * u, main.z + Math.cos(r) * u, (main.w + (phu ? 6 : 0)) / 2 + LOT_PAD, d / 2 + LOT_PAD, r));
  }
  // gô sau (đá / hàng rào cây / gô đất): mặt đất nhô cao — không trồng bụi
  if (isRect(L.mound)) out.push(OBB(L.mound.x, L.mound.z, L.mound.w / 2, L.mound.d / 2));
  return out;
}

// ---- (b) tiên phủ: mặt nạ từ tienCollision(plan) + bài trí sân vườn; vùng cỏ = hình estate3d.js › shapeWithHoles
function heavenBlockers(m, deps) {
  const P = m.layout, out = [];
  const C = deps.tienCollision(P);
  const isle = (x, z) => (P.islands || []).some((il) => Math.abs(il.x - x) < 1e-6 && Math.abs(il.z - z) < 1e-6);
  for (const p of C.plats || []) if (isRect(p)) out.push(OBB(p.x, p.z, p.w / 2 + 0.12, p.d / 2 + 0.12, p.ry));
  for (const p of C.polys || []) if (!isle(p.x, p.z)) out.push(CIR(p.x, p.z, p.a * Math.cos(Math.PI / p.n))); // đá bước / nền lầu đa giác
  for (const p of C.pits || []) { if (p.rx) out.push(ELL(p.x, p.z, p.rx + 0.3, p.rz + 0.3)); else out.push(OBB(p.x, p.z, p.hw + 0.3, p.hd + 0.3)); }
  for (const key of ['s2', 's3', 'tall']) for (const e of C[key] || []) if (e && finite(e.x)) out.push(OBB(e.x, e.z, e.hw + 0.05, e.hd + 0.05, e.ry));
  for (const p of P.paths || []) if (isRect(p)) out.push(OBB(p.x, p.z, p.w / 2 + LOT_PAD, p.d / 2 + 0.02, p.ry));
  for (const p of [P.zen, P.forecourt, ...(P.beds || [])]) if (isRect(p)) out.push(OBB(p.x, p.z, p.w / 2 + LOT_PAD, p.d / 2 + LOT_PAD));
  if (P.fountain) out.push(CIR(P.fountain.x, P.fountain.z, P.fountain.r + 0.4));
  for (const s of P.stupas || []) out.push(CIR(s.x, s.z, s.r + 0.4));
  for (const s of P.statues || []) out.push(CIR(s.x, s.z, Math.max(0.6, (s.s || 2) * 0.6)));
  for (const s of P.stones || []) out.push(CIR(s.x, s.z, s.r));
  for (const [x, z] of P.flagPoles || []) out.push(CIR(x, z, 0.35));
  for (const b of P.benches || []) out.push(OBB(b.x, b.z, 1.15, 0.45, b.ry));
  for (const l of P.lamps || []) out.push(CIR(l.x, l.z, 0.4));
  for (const r of P.rocks || []) out.push(CIR(r.x, r.z, r.r * 0.9 + 0.15));
  for (const t of P.trees || []) out.push(CIR(t.x, t.z, Math.min(0.9, Math.max(0.3, (t.R || 1) * 0.3))));
  const holes = (P.islands || []).map((il) => CIR(il.x, il.z, Math.max(0.2, il.r - 0.5)));
  const hw = (m.W ?? P.W) / 2 - 0.9, hd = (m.D ?? P.D) / 2 - 0.9; // thảm cỏ lùi 0,9 m trong tường (estate3d.js:320)
  return { blockers: out, holes, region: OBB(0, 0, hw, hd) };
}

/**
 * Bộ mẫu vùng. `sample(x, z)` → [cao độ, mật độ 0..1, độ khô 0..1, vùng KIND] (mảng dùng lại — không cấp phát).
 * `setLocalOwner(key)`: trình dựng cỏ cục bộ của tiên phủ nhận quyền → hệ thế giới BỎ qua các phủ đó (không trồng đôi).
 */
export function createZoneSampler({ sample, deps, dryness = { estate: 0.05, heaven: 0.05 }, maxMasks = 24 } = {}) {
  const masks = new Map(); // unit → mask (giữ tối đa maxMasks lô, lâu không hỏi thì bỏ)
  const out = [0, 0, 0, 0], loc = { x: 0, z: 0 };
  let owner = null;
  const base = (x, z) => {
    const v = sample(x, z) || [0, 0, 0];
    out[0] = v[0] || 0; out[1] = v[1] > 0 ? Math.min(1, v[1]) : 0; out[2] = v[2] || 0; out[3] = 0;
    return out;
  };
  function maskOf(m, build) {
    let e = masks.get(m);
    if (e) { masks.delete(m); masks.set(m, e); return e.mask; } // LRU: đưa về cuối hàng
    let spec;
    try { spec = build(m); } catch (e) { spec = [OBB(0, 0, m.W / 2, m.D / 2)]; } // quy hoạch lô đọc không được → cả lô không cỏ
    const cell = m.heaven ? 0.5 : 0.25;
    e = { mask: createLotMask({ W: m.W, D: m.D, cell, blockers: spec.blockers || spec, holes: spec.holes, region: spec.region }), cell };
    masks.set(m, e);
    if (masks.size > maxMasks) masks.delete(masks.keys().next().value);
    return e.mask;
  }
  const sampleAt = (x, z) => { try { return sampleZone(x, z); } catch (e) { return base(x, z); } }; // tra cứu lỗi → mẫu nền
  function sampleZone(x, z) {
    const m = deps.mansionAt(x, z);
    if (!m) return base(x, z);
    if (m.heaven) {
      if (owner) return base(x, z); // tiên phủ đã có trình dựng cỏ riêng
      const o = deps.toLocal(m, x, z);
      loc.x = o.x; loc.z = o.z;
      const f = maskOf(m, (u) => heavenBlockers(u, deps)).free(o.x, o.z);
      const isle = f > 0 && (m.layout?.islands || []).some((il) => (o.x - il.x) ** 2 + (o.z - il.z) ** 2 < il.r * il.r);
      // cao độ trong HỆ TOẠ ĐỘ VẼ: tiên phủ nằm trong nhóm heaven ở y = 0 (KHÔNG phải SKY_Y 460 — đó là nền va chạm của đảo trời);
      // mặt thảm 0,04 m (raycast 25/11; estate3d.js shapeWithHoles y 0,04), đảo giữa hồ thấp hơn 6 cm
      out[0] = (deps.skyY || 0) + (isle ? -0.02 : 0.04); out[1] = f; out[2] = dryness.heaven; out[3] = 2; // KIND.HEAVEN
      return out;
    }
    const o = deps.toLocal(m, x, z);
    loc.x = o.x; loc.z = o.z;
    let f = maskOf(m, (u) => cityBlockers(u, deps)).free(o.x, o.z);
    const v = base(x, z), h = v[0];
    if (f > 0 && (deps.platformTop(x, z, h) != null || deps.blocked(x, z, h))) f = 0; // nền / bục / vật cản
    out[0] = h; out[1] = f; out[2] = dryness.estate; out[3] = 1; // KIND.ESTATE
    return out;
  }
  return {
    sample: sampleAt,
    setLocalOwner(key) { owner = key || null; },
    get localOwner() { return owner; },
    /** màu thảm trung bình [r, g, b] của tiên phủ tại (x, z) — xem lawn-turf.js › lawnColourOf; null = không đổi sắc (thành thị) */
    lawnColour(x, z) { if (owner || !deps.lawnColour) return null; try { return deps.lawnColour(deps.mansionAt(x, z)); } catch (e) { return null; } },
    /** vị trí vừa mẫu gần nhất (cục bộ lô) + số lô đang giữ mặt nạ — gỡ lỗi / đo */
    stats() { return { masks: masks.size, local: { ...loc } }; },
    /** tra bằng LÔ để test: trả về hàm free(lx, lz) của mặt nạ lô đó */
    maskOf(m) { return maskOf(m, m.heaven ? (u) => heavenBlockers(u, deps) : (u) => cityBlockers(u, deps)); },
    cityBlockers: (m) => cityBlockers(m, deps),
    heavenBlockers: (m) => heavenBlockers(m, deps),
  };
}
