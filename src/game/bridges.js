// ============================================================================
//  CẦU & THỦY MÔN (thuần, tất định — river3d / landmarks dựng hình + nền đi được, boats.js kiểm tĩnh không và
//  trụ cầu, test). Mỗi cầu: { id, kind, x, z, ax, az (hướng băng qua nước, đơn vị), L (nửa chiều dài băng qua),
//  f (nửa phần đỉnh phẳng), H (độ cao đỉnh mặt cầu, tuyệt đối), y0 / y1 (cao độ hai đầu), W (bề rộng), water (mực nước
//  dưới cầu), thick (dày mặt cầu), piers: [{ x, z, r }] }.
//  Cầu lưng gù trong thành (kiểu Tô Châu): tĩnh không ≥ 5,5 m trên mặt nước ở giữa lòng kênh, chân cầu nằm gọn trong
//  lòng nước (không chắn đường bờ), lên xuống bằng bậc đá thoải (mỗi bậc ≤ 0,55 m — motion.STEP_UP 0,65).
// ============================================================================
import { GUA, OCT_A, toWorld, gateWidth } from './batquai.js';
import { MOAT, AVE_CANAL, OUTLET, CANAL_WATER, CANAL_CLEAR } from './canals.js';
import { RINGS, BELT, TRUNG_A, OUTER_A } from './cityblocks.js';
import * as T from './terrain.js';
import { bridges as layoutBridges, deckTop as layoutDeckTop, waterGates as layoutWaterGates } from './citylayout.js';
import { octMax } from './waterways.js';

export const DECK_T = 0.6;                                  // dày mặt cầu (đáy cầu = mặt − 0,6)
const HUMP_H = CANAL_WATER + CANAL_CLEAR + DECK_T;          // đỉnh mặt cầu thành: 5,3 m
const QUAY = 0.35;                                          // mặt bờ kè
export const ARCH_R = CANAL_CLEAR;                          // vòm cuốn: cao 5,5 m trên mặt nước (tĩnh không)
export const ARCH_W = 7.5;                                  // nửa bề rộng lòng vòm (vòm bán elip rộng 15 m — thuyền hoa 3,6 m có ~3 m lệch hai bên)

/** cao độ mặt cầu tại toạ độ t dọc hướng băng qua (−L…L) */
export function deckTop(b, t) {
  if (b.r0 != null) return layoutDeckTop(b, t); // v4: cầu citylayout (dốc ramp cos, ≤ 8%)
  if (b.r0 != null) { // dốc riêng từng đầu: r0 / r1 = chiều dài dốc lên từ đầu −L / xuống tới đầu +L (0 = phẳng tới đầu)
    const e = (k) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, k)))) / 2;
    if (b.r0 > 0 && t < -b.L + b.r0) return b.y0 + (b.H - b.y0) * e((t + b.L) / b.r0);
    if (b.r1 > 0 && t > b.L - b.r1) return b.y1 + (b.H - b.y1) * e((b.L - t) / b.r1);
    return b.H;
  }
  const a = Math.abs(t);
  if (a <= b.f) return b.H;
  if (a >= b.L) return t < 0 ? b.y0 : b.y1;
  const k = (a - b.f) / (b.L - b.f), e = (1 - Math.cos(Math.PI * (1 - k))) / 2; // cosin: thoải ở chân, thoải ở đỉnh
  return (t < 0 ? b.y0 : b.y1) + (b.H - (t < 0 ? b.y0 : b.y1)) * e;
}
/** toạ độ cục bộ (t dọc băng qua, n ngang) của điểm (x, z) */
export const localOf = (b, x, z) => ({ t: (x - b.x) * b.ax + (z - b.z) * b.az, n: -(x - b.x) * b.az + (z - b.z) * b.ax });

let CITY = null;
/** cầu trong thành: 8 cầu qua hào (8 đại lộ) + cầu qua kênh Khảm / Tốn ở mọi vành phố / vành phủ */
export function cityBridges() {
  return []; // v4: kênh / hào cũ đã bỏ (địa hình không khắc nữa) — cầu thành v4 là citylayout.bridges (riverBridges)
}
export function cityBridgesOld() {
  if (CITY) return CITY;
  const out = [];
  const outEdge = MOAT.a + MOAT.w / 2;
  const ring0 = RINGS[0];
  for (const g of GUA) {
    // chân trong = mặt ngoài cổng Nội Thành (cổng nhô ra hào), chân ngoài = trên bờ kè ngoài hào
    const di = gateWidth(g) / (g.id === 'kan' ? 2.76 : 2.13), u0 = OCT_A + di / 2, u1 = outEdge + 6; // chân ngoài trên bờ kè (trước vành 195,5)
    if (AVE_CANAL.gua.includes(g.id)) {
      // KHẢM / TỐN — kênh đổ vào hào ngay trước cổng: CẦU GÁC (thủy kiều trên cột) — bậc đá lên từ mặt cổng, mặt cầu bằng
      // cao 5,3 m chạy dọc trục tới cầu vành ${ring0.a} (bằng phẳng trên miệng kênh); gầm thông thuyền cả dọc lẫn ngang
      const uA = ring0.a, cA = toWorld(g, (u0 + uA) / 2, 0);
      out.push({ id: `moat_${g.id}`, kind: 'moat', open: true, x: cA.x, z: cA.z, ax: g.dir[0], az: g.dir[1], L: (uA - u0) / 2, r0: 7.5, r1: 0, H: HUMP_H, y0: 0, y1: HUMP_H, W: 10, water: CANAL_WATER, thick: DECK_T, cols: [-(uA - u0) / 2 + 7.5, (uA - u0) / 2 - 1], piers: [] });
      const cB = toWorld(g, uA, 0);
      out.push({ id: `canal_${g.id}_${uA}`, kind: 'canal', open: true, x: cB.x, z: cB.z, ax: -g.dir[1], az: g.dir[0], L: 21, r0: 9.4, r1: 9.4, H: HUMP_H, y0: QUAY, y1: QUAY, W: ring0.w + 2, water: CANAL_WATER, thick: DECK_T, cols: [-AVE_CANAL.v1 - 0.4, AVE_CANAL.v1 + 0.4], piers: [] });
      continue;
    }
    const c = toWorld(g, (u0 + u1) / 2, 0);
    out.push({ id: `moat_${g.id}`, kind: 'moat', x: c.x, z: c.z, ax: g.dir[0], az: g.dir[1], L: (u1 - u0) / 2, f: 3, H: HUMP_H, y0: 0, y1: QUAY, W: Math.min(gateWidth(g) - 4, 20), water: CANAL_WATER, thick: DECK_T, arch: ARCH_R, archW: Math.min(ARCH_W, outEdge - (u0 + u1) / 2 - 0.3), archT: 0, piers: [] }); // vòm dưới đỉnh cầu (nửa ngoài hào = lạch thuyền, canals.MOAT_LANE)
  }
  const crossU = [...RINGS, BELT.ringIn, BELT.ringOut].filter((r) => r.a > outEdge + 4);
  for (const id of AVE_CANAL.gua) {
    const g = GUA.find((q) => q.id === id), u1max = id === OUTLET.gua ? OUTLET.u1 : AVE_CANAL.u1;
    for (const r of crossU) {
      if (r.a > u1max - 4 || Math.abs(r.a - TRUNG_A) < 14 || Math.abs(r.a - OUTER_A) < 14 || r === ring0) continue; // trong thủy môn thì không dựng cầu · vành đầu: cầu gác ở trên
      const c = toWorld(g, r.a, 0), ax = -g.dir[1], az = g.dir[0]; // băng qua theo v
      out.push({ id: `canal_${id}_${r.a}`, kind: 'canal', x: c.x, z: c.z, ax, az, L: AVE_CANAL.v1 + 0.6, f: 3, H: HUMP_H, y0: QUAY, y1: QUAY, W: r.w + 2, water: CANAL_WATER, thick: DECK_T, arch: ARCH_R, archW: ARCH_W, piers: [] });
    }
  }
  CITY = out;
  return out;
}

// cầu sông / thủy môn thêm lúc chạy (landmarks dựng cầu lớn Huyền Hà; cityblocks3d dựng thủy môn)
const EXTRA = [];
export function addBridge(b) { EXTRA.push(b); return b; }
export const allBridges = () => [...cityBridges(), ...riverBridges(), ...EXTRA];

// CẦU LỚN HUYỀN HÀ (Nam Môn Đại Kiều): thẳng Nam từ cổng Cảnh Môn (Ly), băng sông chỗ cắt vuông góc. Hai bờ cao
// 16–22 m nên mặt cầu gần như bằng (đỉnh = bờ cao + 1,5 m), tĩnh không giữa dòng ~28 m — thuyền buồm cột 12 m qua thoải
// mái. Nhịp giữa 40 m trên lạch, các nhịp 30 m; trụ đá có va chạm cho thuyền / người bơi.
// v4: 5 cầu qua Huyền Hà trong thành (citylayout.bridges — 3 cầu đại lộ 30 m, 2 cầu bộ 6 m; mặt cầu cao 4 m trên mặt phố,
// dốc ≤ 8 %, tĩnh không 9 m); thêm toạ độ t / bề dày trụ cho river3d.riverBridgeBody
let RB = null;
export function riverBridges() {
  if (RB) return RB;
  RB = layoutBridges().map((b) => ({ ...b, piers: b.piers.map((p) => ({ ...p, t: (p.x - b.x) * b.ax + (p.z - b.z) * b.az, hw: b.W / 2 + 0.8, hd: p.r })) }));
  return RB;
}
/** thủy môn trên đường kênh (tĩnh không cố định, trụ hai bên) — để thuyền buồm cột cao bị chặn */
export function waterGates() {
  // v4: 3 thủy môn ở tường thành (citylayout.waterGates) — vòm cao 7 m: thuyền buồm cột 12 m không qua
  return layoutWaterGates().map((w) => ({ id: w.id, x: w.x, z: w.z, ax: w.tx, az: w.tz, halfLen: 6, halfW: w.w / 2, clear: 7, water: -6 }));
}
/**
 * Tĩnh không tại (x, z): khoảng từ mặt nước tới đáy công trình phía trên (m), Infinity nếu không có gì che.
 * Dùng cho thuyền: thuyền cao hơn tĩnh không thì không qua được.
 */
export function clearanceAt(x, z) {
  let c = Infinity;
  for (const b of allBridges()) {
    if (Math.abs(x - b.x) > b.L + b.W && Math.abs(z - b.z) > b.L + b.W) continue;
    const { t, n } = localOf(b, x, z);
    if (Math.abs(t) > b.L || Math.abs(n) > b.W / 2 + 0.5) continue;
    let under = deckTop(b, t) - b.thick - b.water;
    if (b.arch) { const at = (t - (b.archT || 0)) / (b.archW || b.arch); under = Math.min(under, Math.abs(at) < 1 ? b.arch * Math.sqrt(1 - at * at) : 0); } // ngoài lòng vòm là tường đá
    c = Math.min(c, under);
  }
  for (const w of waterGates()) {
    const t = (x - w.x) * w.ax + (z - w.z) * w.az, n = -(x - w.x) * w.az + (z - w.z) * w.ax;
    if (Math.abs(t) <= w.halfLen && Math.abs(n) <= w.halfW) c = Math.min(c, w.clear);
  }
  return c;
}
/**
 * NHỊP THỦY MÔN (docs/THUY-MON-MANIFEST.md — dùng chung cho hình archcity/watergate.js và va chạm thuyền):
 * mặt nước rộng w dọc tường → n vòm lẻ, trụ p = 2 m, nhịp s ≤ 9,3 m (Bàn Môn Tô Châu: vòm nước 9,3 m), đỉnh vòm
 * cao crown = 8,4 m trên mặt nước (tĩnh không thuyền 7 m + vành đá). centers: tâm vòm (m, dọc tường, gốc ở tâm sông).
 */
export function waterGateBays(w) {
  const p = 2.0; let n = Math.max(1, Math.round(w / 9.3)); if (n % 2 === 0) n += 1;
  while ((w - (n - 1) * p) / n > 9.3) n += 2;
  const s = (w - (n - 1) * p) / n, centers = Array.from({ length: n }, (_, i) => -w / 2 + s / 2 + i * (s + p));
  return { n, s, p, centers, crown: 8.4 };
}
/** khung tường tại thủy môn: pháp tuyến ra ngoài (n) + bề rộng mặt nước dọc tường */
export function waterGateFrame(w) {
  const e = 1, gx = octMax(w.x + e, w.z) - octMax(w.x - e, w.z), gz = octMax(w.x, w.z + e) - octMax(w.x, w.z - e), L = Math.hypot(gx, gz) || 1;
  const nx = gx / L, nz = gz / L, c = Math.abs(w.ax * nx + w.az * nz) || 1;
  return { nx, nz, tx: -nz, tz: nx, wAlong: w.halfW * 2 / c };
}
let WGP = null;
/** trụ thủy môn: mỗi trụ 4 vòng tròn dọc bề dày tường (thân −4…+3,5 m + mũi rẽ nước) — thuyền va trụ thì nảy */
export function waterGatePiers() {
  if (WGP) return WGP;
  WGP = [];
  for (const w of waterGates()) {
    const f = waterGateFrame(w), { s, p, centers, n } = waterGateBays(f.wAlong);
    const pz = [centers[0] - s / 2 - p / 2, ...centers.slice(0, -1).map((c, i) => (c + centers[i + 1]) / 2), centers[n - 1] + s / 2 + p / 2];
    for (const z of pz) for (const [u, r] of [[-6.4, 0.9], [-3.2, 1.2], [0, 1.2], [3.2, 1.2], [5.8, 0.9]]) WGP.push({ x: w.x + f.tx * z + f.nx * u, z: w.z + f.tz * z + f.nz * u, r });
  }
  return WGP;
}
/** trụ cầu + trụ thủy môn (vật cản cho thuyền / người bơi): [{ x, z, r }] */
export const piers = () => [...allBridges().flatMap((b) => b.piers || []), ...waterGatePiers()];

/** nền đi được theo dốc mặt cầu: lát mỏng (0,45 m — bậc ≤ 0,55 m) dọc hướng băng qua — addPlatform(x, z, w, d, ry, top) */
export function bridgePlatforms(b, step = 0.45) {
  const out = [], n = Math.ceil((2 * b.L) / step), ds = (2 * b.L) / n, ry = Math.atan2(-b.az, b.ax);
  for (let i = 0; i < n; i++) {
    const t = -b.L + (i + 0.5) * ds;
    out.push({ x: b.x + b.ax * t, z: b.z + b.az * t, w: ds + 0.02, d: b.W, ry, top: deckTop(b, t) });
  }
  return out;
}

export const WIDE_BRIDGE_MIN_W = 18;
/** Cầu rộng (đại lộ 30 m) có đình giữa cầu & lầu cổng hai đầu; cầu bộ (6 m) chỉ đặt 4 trụ đá góc đầu cầu. */
export const isWideBridge = (b) => b.W >= WIDE_BRIDGE_MIN_W;
/** Toạ độ cục bộ (t dọc cầu, n ngang cầu) của 4 trụ đá đầu cầu bộ (0,55×0,55 m, nằm gọn 100 % trên mặt cầu). */
export function footbridgePierOffsets(b) {
  const tOff = Math.max(1, b.L - 2.0);
  const nOff = Math.max(0.5, b.W / 2 - 0.35);
  const out = [];
  for (const sg of [-1, 1]) for (const sn of [-1, 1]) out.push({ t: sg * tOff, n: sn * nOff, sg, sn });
  return out;
}

/**
 * Va chạm theo cao độ 3D (addSolid3) cho cầu qua sông Huyền Hà:
 *  · hai lan can dọc toàn nhịp [deckY, deckY + 1,25] — không bước rơi xuống sông, không chặn thuyền / người bơi dưới gầm;
 *  · cầu đại lộ (W ≥ 18 m): đình giữa cầu (AK.hall 9 × 10 m, open:true) + hai lầu cổng đầu cầu (AK.gateHouse);
 *  · cầu bộ (W < 18 m): 4 trụ đá đầu cầu (0,55 × 0,55 m) nằm gọn trên mặt cầu 6 m — không còn đình/lầu treo ngoài mép;
 *  · trụ đá dưới nước [đáy, deckTop − thick] — chặn người bơi xuyên trụ, không chạm mặt cầu.
 */
export function bridgeSolids3(b) {
  const out = [];
  const rySpan = Math.atan2(-b.az, b.ax); // local +X dọc cầu (ax, az), local +Z ngang cầu (−az, ax)
  const ryArch = Math.atan2(b.ax, b.az);  // khớp AK.hall / AK.gateHouse: local +X ngang cầu (az, −ax), local +Z dọc cầu (ax, az)
  const along = (t) => ({ x: b.x + b.ax * t, z: b.z + b.az * t });
  const ptArch = (c, lx, lz) => ({ x: c.x + b.az * lx + b.ax * lz, z: c.z - b.ax * lx + b.az * lz });

  // 1) Lan can trái / phải dọc toàn nhịp (−L+0,5 … +L−0,5)
  const span0 = -b.L + 0.5, span1 = b.L - 0.5, segLen = 4.0;
  const nSeg = Math.max(1, Math.ceil((span1 - span0) / segLen)), dt = (span1 - span0) / nSeg;
  const railOff = b.W / 2 - 0.18;
  for (let i = 0; i < nSeg; i++) {
    const t0 = span0 + i * dt, t1 = t0 + dt, tm = (t0 + t1) / 2;
    const y0 = Math.min(deckTop(b, t0), deckTop(b, t1)), y1 = Math.max(deckTop(b, t0), deckTop(b, t1)) + 1.35;
    const c = along(tm);
    for (const sn of [-1, 1]) {
      out.push({ x: c.x + sn * railOff * b.az, z: c.z - sn * railOff * b.ax, hw: dt / 2 + 0.05, hd: 0.2, ry: rySpan, y0, y1 });
    }
  }

  if (isWideBridge(b)) {
    // 2) Đình giữa cầu (AK.hall w=9, d=10, h=4.2, plinth=0.25, open=true): 8 cột hai hông (|lx| = 5,2), lòng cầu giữa thông
    {
      const c = along(0), y = deckTop(b, 0), y1 = y + 4.45;
      for (const sx of [-1, 1]) for (const lz of [-5.7, -1.9, 1.9, 5.7]) {
        const p = ptArch(c, sx * 5.2, lz);
        out.push({ x: p.x, z: p.z, hw: 0.42, hd: 0.42, ry: ryArch, y0: y, y1 });
      }
    }

    // 3) Hai lầu cổng đầu cầu (AK.gateHouse w = W + 2, d = 6, h = 5, plinth = 0.2): chừa lối xe giữa |lx| < 2,15
    {
      const w = b.W + 2, hwOut = w / 2 + 0.7, gap = 2.15, wing = hwOut - gap;
      const bays = Math.max(2, Math.round(w / 3.8)), bayW = (w + 1.4) / bays;
      for (const sg of [-1, 1]) {
        const t = sg * (b.L - 6), c = along(t), y = deckTop(b, t), y1 = y + 5.2;
        if (wing > 0.2) for (const sx of [-1, 1]) {
          const p = ptArch(c, sx * (gap + wing / 2), 0);
          out.push({ x: p.x, z: p.z, hw: wing / 2, hd: 0.45, ry: ryArch, y0: y, y1 });
        }
        for (let i = 0; i <= bays; i++) {
          const lx = -hwOut + i * bayW;
          if (Math.abs(lx) < gap + 0.15) continue;
          for (const sz of [-1, 1]) {
            const p = ptArch(c, lx, sz * 3.7);
            out.push({ x: p.x, z: p.z, hw: 0.42, hd: 0.42, ry: ryArch, y0: y, y1 });
          }
        }
      }
    }
  } else {
    // Cầu bộ 6 m: 4 trụ đá chạm khắc đầu cầu (khớp 100 % với river3d.riverBridgeBody)
    for (const p of footbridgePierOffsets(b)) {
      const c = along(p.t), y = deckTop(b, p.t);
      out.push({ x: c.x - p.n * b.az, z: c.z + p.n * b.ax, hw: 0.30, hd: 0.30, ry: rySpan, y0: y, y1: y + 2.45 });
    }
  }

  // 4) Trụ đá dưới nước (chặn người bơi xuyên trụ, kết thúc dưới đáy dầm nên không chạm mặt cầu)
  for (const p of b.piers || []) {
    const under = deckTop(b, p.t) - b.thick;
    out.push({ x: p.x, z: p.z, hw: p.hd || p.r || 1.6, hd: b.W / 2 + 0.4, ry: rySpan, y0: -17, y1: under });
  }
  return out;
}
