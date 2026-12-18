// ============================================================================
//  KHUÔN VIÊN ĐI BỘ (thuần JS, tất định) — 16 BIỆT PHỦ + 240 BIỆT THỰ ở vành phủ Ngoại Thành.
//  Lô do cityblocks.mansionPlots / villaLots quy hoạch; bố cục trong lô theo phong thủy và phong cách
//  (estate-layout.estateLayout). Mỗi «khuôn viên» (unit): { h (chỉ số căn rao bán), kind 'phu'|'villa', name,
//  style, S, W, D, x, z, ry, layout, zones, toWorld, gate, facing } — h khớp estate-core (0–15 phủ, 16–255 biệt thự).
//  Xuất cả hình học va chạm (tường rào có khe cổng, vách nhà có khe cửa, nền, mặt nước, gò sau) và người trong phủ.
// ============================================================================
import * as BQ from './batquai.js';
import { BELT } from './cityblocks.js';
import { phuPlots as mansionPlots, villaPlots as villaLots } from './city4.js'; // v4: biệt phủ / biệt thự dời sang thành mới, giữ h
import { estateLayout, STYLES, VILLA_DISTRICT_NAME, compassOf } from './estate-layout.js';
import { estateLevelAt, palladianPorticoSpec } from './estate-levels.js';
import { estateFloor0Walls } from './estate-level-physics.js';
import { PHU_COUNT } from './estate-core.js';
import { heavenLayout } from './heaven.js';
import { tienPlan } from './tienphu/plan.js';
import { npcSegmentClear, planNpcPath, settleNpc } from './npc-navigation.js';
import { createNameRegistry, createVarietyDirector } from './npc-variety.js';

const PHU_NAME = {
  li: ['Chu Tước Phủ', 'Ly Minh Phủ'], kun: ['Hậu Đức Phủ', 'Khôn Ninh Phủ'], dui: ['Duyệt Trạch Phủ', 'Minh Nguyệt Phủ'],
  qian: ['Càn Nguyên Phủ', 'Thiên Hành Phủ'], kan: ['Huyền Thủy Phủ', 'Thanh Tuyền Phủ'], gen: ['Trấn Nhạc Phủ', 'Cấn Sơn Phủ'],
  zhen: ['Phong Lôi Phủ', 'Thanh Long Phủ'], xun: ['Thanh Phong Phủ', 'Bách Thảo Phủ'],
};
/** cửa nhà (khung cục bộ nhà): giữa mặt trước (+z), mặt sau nếu back */
export const DOOR_W = 2.4;

function makeUnit(base) {
  const g = BQ.guaById(base.g);
  // tiên phủ Cửu Trọng Thiên: quy hoạch riêng 520 × 520 m + lầu 10 tầng (tienphu/plan.js — TIEN-PHU-MANIFEST §6)
  const TP = base.heaven ? tienPlan(base.k) : null;
  const S = TP ? TP.S : STYLES[base.style];
  const L = TP || estateLayout(base.kind, base.style, base.W, base.D, base.h);
  const u = { ...base, wx: g.wx, S, layout: L, zones: L.zones, halls: L.zones.filter((z) => z.kind === 'hall') };
  u.toWorld = (lx, lz) => toW(u, lx, lz);
  const gw = toW(u, 0, base.D / 2 + (base.kind === 'phu' ? 4.5 : 1.8)); u.gate = { x: gw.x, z: gw.z };
  u.facing = compassOf(Math.sin(base.ry), Math.cos(base.ry));
  u.walls = TP ? TP.walls : fenceList(u);
  if (TP) { u.tp = TP; u.halls = L.zones.filter((z) => z.kind === 'hall' && !z.tower); }
  return u;
}
let CACHE = null;
/** mọi khuôn viên: [16 phủ (h 0–15), 240 biệt thự (h 16–255), 9 tiên phủ Cửu Trọng Thiên (h 283–291, kind 'phu', heaven)] */
export function estates() {
  if (CACHE) return CACHE;
  const phu = mansionPlots().map((p) => makeUnit({ ...p, h: p.k, kind: 'phu', name: PHU_NAME[p.g][p.k % 2] }));
  const villas = villaLots().map((l) => makeUnit({ ...l, k: l.i, h: PHU_COUNT + l.i, kind: 'villa', name: `${VILLA_DISTRICT_NAME[l.district]} số ${l.n + 1}` }));
  const tien = heavenLayout().plots.map((p) => makeUnit({ ...p, k: p.i, kind: 'phu', heaven: true, tien: p.id }));
  CACHE = [...phu, ...villas, ...tien];
  return CACHE;
}
export const mansions = () => estates().filter((u) => u.kind === 'phu' && !u.heaven);
let BYH = null; // h → khuôn viên (tiên phủ h 283–291 không trùng chỉ số mảng)
export const estateByH = (h) => (BYH ||= new Map(estates().map((m) => [m.h, m]))).get(h) || null;
export const mansion = (k) => mansions()[k] || null;
function toW(m, lx, lz) { const c = Math.cos(m.ry), s = Math.sin(m.ry); return { x: m.x + c * lx + s * lz, z: m.z - s * lx + c * lz }; }
/** thế giới → cục bộ khuôn viên */
export function toLocal(m, x, z) { const c = Math.cos(m.ry), s = Math.sin(m.ry), dx = x - m.x, dz = z - m.z; return { x: c * dx - s * dz, z: s * dx + c * dz }; }
// lưới tra nhanh khuôn viên theo ô 64 m
let GRID = null;
function grid() {
  if (GRID) return GRID;
  GRID = new Map();
  for (const m of estates()) {
    const R = Math.hypot(m.W, m.D) / 2 + 2;
    for (let i = Math.floor((m.x - R) / 64); i <= Math.floor((m.x + R) / 64); i++) for (let j = Math.floor((m.z - R) / 64); j <= Math.floor((m.z + R) / 64); j++) {
      const k = `${i},${j}`; if (!GRID.has(k)) GRID.set(k, []); GRID.get(k).push(m);
    }
  }
  return GRID;
}
/** khuôn viên chứa điểm (x, z) thế giới (trong tường rào) */
export function mansionAt(x, z, pad = 0) {
  for (const m of grid().get(`${Math.floor(x / 64)},${Math.floor(z / 64)}`) || []) { const l = toLocal(m, x, z); if (Math.abs(l.x) <= m.W / 2 + pad && Math.abs(l.z) <= m.D / 2 + pad) return m; }
  return null;
}
/** khuôn viên gần điểm (để dựng chi tiết / tra nhanh): danh sách trong bán kính r */
export function estatesNear(x, z, r) { return estates().filter((m) => Math.hypot(m.x - x, m.z - z) < r); }
/** gian chứa điểm (cục bộ khuôn viên, hỗ trợ cao độ y cho công trình nhiều tầng & tháp) */
export function hallAtLocal(m, lx, lz, y = null) {
  if (m.layout.levels) {
    const hit = estateLevelAt(m.layout, lx, lz, y);
    return hit ? m.zones[hit.floor.k] : null;
  }
  for (const h of m.halls) {
    const c = Math.cos(h.ry), s = Math.sin(h.ry), dx = lx - h.x, dz = lz - h.z, ax = c * dx - s * dz, az = s * dx + c * dz;
    if (Math.abs(ax) < h.w / 2 && Math.abs(az) < h.d / 2) return h;
  }
  return null;
}

/** Tường rào (khung cục bộ): { x, z, len, ry, h, t } — khe cổng giữa mặt tiền, phủ có thêm cửa hậu */
function fenceList(m) {
  const W = [], hw = m.W / 2, hd = m.D / 2, phu = m.kind === 'phu';
  const H = phu ? ({ iron: 2.4, hedge: 1.8, modern: 2.2 }[m.S.fence] || 4) : ({ iron: 1.6, hedge: 1.4, modern: 1.4 }[m.S.fence] || 2), T = phu ? 0.8 : 0.6;
  const seg = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0); if (len > 0.05) W.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, len, ry: Math.atan2(-(z1 - z0), x1 - x0), h: H, t: T }); };
  const gw = m.layout.gate.w / 2;
  seg(-hw, hd, -gw, hd); seg(gw, hd, hw, hd);
  if (phu) { seg(-hw, -hd, -1.6, -hd); seg(1.6, -hd, hw, -hd); } else seg(-hw, -hd, hw, -hd);
  seg(-hw, -hd, -hw, hd); seg(hw, -hd, hw, hd);
  return W;
}

/** mặt nước chia phần: ao (elip) có cầu trên trục · bể / kênh hai bên trục · vườn hoa có đài phun giữa · vườn đá */
export function waterParts(m) {
  const out = [], phu = m.kind === 'phu';
  for (const w of m.layout.water) {
    const onAxis = Math.abs(w.x) < 0.1, pw = phu ? 2.6 : 1.2;
    if (w.kind === 'pond' || w.kind === 'lotus') out.push({ shape: 'ellipse', x: w.x, z: w.z, rx: w.w / 2, rz: w.d / 2, kind: w.kind, bridge: onAxis ? { x: 0, z0: w.z + w.d / 2 + 1.5, z1: w.z - w.d / 2 - 1.5, w: phu ? 2.8 : 1.6 } : null });
    else if (w.kind === 'pool' || w.kind === 'canal') {
      if (onAxis) for (const sx of [-1, 1]) out.push({ shape: 'rect', x: sx * (pw + (w.w / 2 - pw) / 2), z: w.z, w: w.w / 2 - pw, d: w.d, kind: w.kind });
      else out.push({ shape: 'rect', x: w.x, z: w.z, w: w.w, d: w.d, kind: w.kind });
      if (w.kind === 'canal' && onAxis) out.push({ shape: 'fountain', x: 0, z: w.z, r: phu ? 2.2 : 0.9, kind: w.kind });
    } else if (w.kind === 'parterre') {
      if (onAxis) for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push({ shape: 'hedge', x: sx * (pw + (w.w / 2 - pw) / 2), z: w.z + sz * w.d / 4, w: Math.max(0.8, w.w / 2 - pw - 1), d: Math.max(0.8, w.d / 2 - 1.4), kind: w.kind });
      else out.push({ shape: 'hedge', x: w.x, z: w.z - w.d / 4, w: w.w - 0.6, d: w.d / 2 - 0.6, kind: w.kind });
      out.push({ shape: 'fountain', x: w.x, z: onAxis ? w.z : w.z + w.d / 4, r: phu ? 2.6 : 0.8, kind: w.kind });
    } else if (w.kind === 'zen') {
      out.push({ shape: 'gravel', x: w.x, z: w.z, w: w.w, d: w.d, kind: w.kind });
      const k = phu ? 1 : 0.35;
      for (let i = 0; i < 5; i++) out.push({ shape: 'rock', x: w.x + (i - 2) * w.w / 5.5 + (i % 2 ? 1.2 : -0.8) * k, z: w.z + (i % 2 ? w.d / 5 : -w.d / 6), r: (0.9 + (i % 3) * 0.4) * k, kind: w.kind });
    }
  }
  return out;
}

// Inward depth (metres from lot front fence z = m.D / 2 toward courtyard) of each Biệt Phủ gatehouse
// so the architectural blueprint lectern never clips inside deep gatehouses or folded leaves.
const PHU_GATE_DEPTH = {
  cungdinh: 9.4, giangnam: 9.4, hanok: 9.4,
  mughal: 9.2, tudor: 7.4, bali: 7.2, thai: 6.4,
  moorish: 6.2, kinh: 5.6, tuscan: 5.1, nhietdoi: 4.9,
  nhatban: 4.8, toigian: 4.8, palladian: 4.2, chateau: 4.2, hue: 2.0,
};

/** Canonical local (x, z) of the architectural lectern — shared by estate-gardens.js, mansion3d.js & mansions.js. */
export function estateLecternPos(m) {
  const hd = m.D / 2;
  if (m.kind === 'villa') return { x: -2.4, z: hd - 2.6 };
  const depth = PHU_GATE_DEPTH[m.style] ?? 4.0;
  return { x: -4.6, z: hd - Math.max(5.4, depth + 1.6) };
}

function bayListPure(L, target, cMin = 0) {
  const n = Math.max(1, 2 * Math.round((L / target - 1) / 2) + 1);
  const c = Math.max(cMin, L / n);
  if (n === 1) return [L];
  const o = (L - c) / (n - 1), out = [];
  for (let i = 0; i < n; i++) out.push(i === (n - 1) / 2 ? c : o);
  return out;
}
function bayEdgesPure(bays) {
  const L = bays.reduce((a, b) => a + b, 0), xs = [-L / 2];
  for (const b of bays) xs.push(xs[xs.length - 1] + b);
  return xs;
}
const clampNum = (v, a, b) => Math.max(a, Math.min(b, v));
const oddInt = (n) => (n % 2 ? n : n + 1);

/** Per-style gatehouse colliders (exact3 + talls + walkable plinth plats + 2D obbs) for all 16 Biệt Phủ & 240 Biệt Thự. */
function addGatehouseColliders(m, { boxAll, box3, plat, tall }) {
  const L = m.layout, hd = m.D / 2, gw = L.gate.w, phu = m.kind === 'phu', st = m.style;
  const vv = (((m.k ?? m.h) % 3) + 3) % 3;
  // Helper in gate-local coords (gx = x, gz = offset from z = m.D / 2)
  const gBox = (gx, gz, hw, hd2, y1, top = y1, in2D = true) => {
    if (in2D) boxAll(gx, hd + gz, hw, hd2, 0, 0, y1, top);
    else { box3(gx, hd + gz, hw, hd2, 0, 0, y1); if (top > 0) tall(gx, hd + gz, hw, hd2, 0, top); }
  };
  const gPlat = (gx, gz, w, d, top) => plat(gx, hd + gz, w, d, 0, top);
  const gTall = (gx, gz, hw, hd2, top) => tall(gx, hd + gz, hw, hd2, 0, top);

  if (!phu) {
    // 240 Biệt Thự (8 phong cách × 3 biến thể)
    if (st === 'giangnam' || st === 'hanok') {
      for (const sx of [-1, 1]) gBox(sx * (gw / 2 + 0.35), 0, 0.40, 0.45, 3.5, 4.7);
      gTall(0, 0, gw / 2 + 0.7, 0.55, 4.7);
    } else if (st === 'nhavuon') {
      if (vv === 1) {
        const w = gw + 0.3, a = 0.56;
        for (const sx of [-1, 1]) gBox(sx * (w / 2 + a / 2), -0.4, 0.42, 0.42, 4.5, 5.2);
      } else if (vv === 2) {
        const r = (gw + 0.3) / 2;
        for (const sx of [-1, 1]) gBox(sx * (r + 0.45), -0.4, 0.45, 0.42, 4.5, 6.2);
        gTall(0, -0.4, r + 0.9, 0.45, 6.2);
      } else {
        const w = gw + 0.3, a = 0.62;
        for (const sx of [-1, 1]) gBox(sx * (w / 2 + a / 2), -0.45, 0.41, 0.41, 3.3, 5.0);
        gTall(0, -0.45, w / 2 + a, 0.5, 5.0);
      }
    } else if (st === 'nhatban') {
      const xp = gw / 2 + 0.22, leafL = gw / 2 - 0.1;
      for (const sx of [-1, 1]) {
        gBox(sx * xp, -0.3, 0.25, 0.25, 3.0, 4.2);
        gBox(sx * (xp - 0.24), -0.55 - leafL / 2, 0.08, leafL / 2, 2.5, 2.5, false);
        gBox(sx * (xp + 1.1), -0.3, 0.80, 0.35, 2.2, 2.6);
      }
      gTall(0, -0.3, xp + 0.85, 0.9, 4.2);
    } else if (st === 'toigian' || st === 'nhietdoi') {
      const px = gw / 2 + 0.3;
      if (vv === 1) {
        const wx = -px - 0.6;
        gBox(wx - 0.4, -0.35, 1.05, 0.28, 2.6, 3.2);
        gBox(px, 0.4, 0.14, 0.14, 3.0, 3.2);
        gBox(wx - 1.4 - gw / 2 + 1.6, -1.0, gw / 2, 0.10, 1.9, 1.9, false);
        gTall((wx - 1.5 + px + 0.5) / 2, -0.2, (px + 0.5 - (wx - 1.5)) / 2, 1.05, 3.2);
      } else {
        for (const sx of [-1, 1]) gBox(sx * px, -0.3, 0.34, 0.34, 3.0, 3.4);
        gBox(px + 0.35 + gw / 2, -0.75, gw / 2, 0.10, 1.9, 1.9, false);
        gTall(0, -0.3, px + 0.6, 0.9, 3.4);
      }
    } else if (st === 'phap') {
      const pw = vv === 1 ? 0.62 : 0.55, xp = gw / 2 + pw / 2 + 0.04, leafL = gw / 2 - 0.04;
      for (const sx of [-1, 1]) {
        gBox(sx * xp, -pw / 2, pw / 2 + 0.10, pw / 2 + 0.10, 2.6, 3.4);
        gBox(sx * (gw / 2), -leafL / 2, 0.07, leafL / 2, 1.9, 1.9, false);
      }
    } else { // diatrunghai
      const w = gw + 0.2, pw = 0.75, d = 0.6, W = w + 2 * pw, leafL = w / 2 - 0.05;
      if (vv === 1) {
        const ph = 0.84;
        for (const sx of [-1, 1]) {
          gBox(sx * (w / 2 + ph / 2), -d / 2, 0.48, 0.48, 3.0, 4.2);
          gBox(sx * (W / 2 + 0.9), -0.2, 0.90, 0.23, 2.0, 2.4);
          gBox(sx * (w / 2 - 0.08), -d / 2 + 0.05 - leafL / 2, 0.07, leafL / 2, 2.65, 2.65, false);
        }
      } else {
        for (const sx of [-1, 1]) {
          gBox(sx * (w / 2 + pw / 2), -d / 2, pw / 2 + 0.06, d / 2 + 0.06, 4.5, vv === 2 ? 7.3 : 5.2);
          gBox(sx * (W / 2 + 0.8), -0.2, 0.80, 0.23, 2.2, 2.6);
          gBox(sx * (w / 2 - 0.08), -d - leafL / 2, 0.07, leafL / 2, 3.0, 3.0, false);
        }
        gTall(0, -d / 2, W / 2 + 0.2, d / 2 + 0.2, vv === 2 ? 7.3 : 5.2);
      }
    }
    return;
  }

  // 16 Biệt Phủ — cổng môn lâu / tam quan / darwaza / gatehouse / nagaya-mon / candi bentar / hiện đại
  if (st === 'cungdinh' || st === 'giangnam' || st === 'hanok') {
    const sideB = Math.max(3.2, (gw + 9 - 4.6) / 2), archW = 4.6, W = 2 * sideB + archW, D = 6.2;
    const zc = -D / 2 - 0.8; // -3.9
    for (const sx of [-1, 1]) gBox(sx * (archW / 2 + sideB / 2), zc, sideB / 2, D / 2, 6.5, 9.7);
    gTall(0, zc, archW / 2, D / 2, 9.7);
    // Walkable Môn Lâu plinth (h = 0.9 m) + 5 steps front & back (matching est-cn.js:218)
    gPlat(0, zc, W + 1.6, D + 1.6, 0.9);
    const nSt = 5, tread = 0.30, stepW = 4.2;
    for (let j = 0; j < nSt; j++) {
      const top = (j + 1) * (0.9 / nSt), dist = (nSt - j - 0.5) * tread;
      gPlat(0, dist, stepW, tread + 0.04, top);
      gPlat(0, -(D + 1.6) - dist, stepW, tread + 0.04, top);
    }
  } else if (st === 'hue') {
    const zc = -0.9, cw = gw + 0.4, a = 1.0, sw = 2.6;
    const xi = cw / 2 + a / 2, xo = xi + a / 2 + sw + a / 2;
    for (const sx of [-1, 1]) {
      gBox(sx * xi, zc, 0.65, 0.65, 8.9, 9.2);
      gBox(sx * (xi + a / 2 + sw / 2), zc, sw / 2, 0.65, 4.6, 6.2);
      gBox(sx * xo, zc, 0.60, 0.60, 7.7, 8.0);
    }
    gTall(0, zc, cw / 2, 0.85, 10.7);
  } else if (st === 'thai') {
    const cw = gw + 0.4, zc = -1.0, Dg = 2.0, pw = 1.6, xP = cw / 2 + pw / 2, wl = 3.2;
    for (const sx of [-1, 1]) {
      gBox(sx * xP, zc, pw / 2 + 0.15, Dg / 2 + 0.15, 6.0, 13.7);
      gBox(sx * (xP - pw / 2 - 0.1), zc - Dg / 2 - cw / 4 - 0.05, 0.12, (cw / 2 - 0.1) / 2, 4.05, 4.05, false);
      gBox(sx * (xP + pw / 2 + wl / 2), zc, wl / 2, 0.35, 4.0, 4.0);
    }
    gTall(0, zc, cw / 2 + pw, Dg / 2 + 0.3, 13.7);
  } else if (st === 'nhatban') {
    const xp = gw / 2 + 0.28, zf = -0.45, zr = -4.0, wingL = 4.6, wd = 4.2, leafL = gw / 2 - 0.15;
    for (const sx of [-1, 1]) {
      gBox(sx * xp, zf, 0.45, 0.45, 5.4, 8.6);
      gBox(sx * xp, zr, 0.35, 0.35, 4.8, 8.6);
      gBox(sx * (xp - 0.42), zf - 0.32 - leafL / 2, 0.10, leafL / 2, 4.65, 4.65, false);
      gBox(sx * (xp + 0.35 + wingL / 2), -wd / 2, wingL / 2, wd / 2, 4.0, 6.2);
    }
    gTall(0, (zf + zr) / 2, xp + 1.0, (zf - zr) / 2 + 1.0, 8.6);
  } else if (st === 'bali') {
    const x0 = gw / 2, r0 = 3.0, zc = -r0 * 0.92 - 0.02, wingL = 2.4;
    for (const sx of [-1, 1]) {
      gBox(sx * (x0 + r0 / 2), zc, r0 / 2, r0 * 0.92, 10.5, 11.4);
      gBox(sx * (x0 + r0 * 0.9 + wingL / 2), -0.4, wingL / 2, 0.40, 2.6, 2.6);
    }
    gPlat(0, zc, 2 * x0, 2 * r0 + 0.6, 0.45);
    for (const dir of [1, -1]) {
      const zEdge = zc + dir * (r0 + 0.3);
      for (let j = 0; j < 2; j++) gPlat(0, zEdge + dir * ((2 - j - 0.5) * 0.32), 2 * x0 - 0.4, 0.36, (j + 1) * 0.225);
    }
  } else if (st === 'mughal') {
    const ow = gw + 0.4, pier = 4.6, W = ow + 2 * pier, Dg = 8.0;
    for (const sx of [-1, 1]) {
      gBox(sx * (ow / 2 + pier / 2), -Dg / 2, pier / 2, Dg / 2, 13.4, 19.5);
      for (const gz of [0, -Dg]) gBox(sx * W / 2, gz, 0.95, 0.95, 15.0, 18.0);
    }
    gTall(0, -Dg / 2, ow / 2, Dg / 2, 19.5);
    gPlat(0, -Dg / 2, W + 1.2, Dg + 1.2, 0.25);
  } else if (st === 'tudor') {
    const ow = gw + 0.3, pier = 3.0, W = ow + 2 * pier, Dg = 6.0;
    for (const sx of [-1, 1]) {
      gBox(sx * (ow / 2 + pier / 2), -Dg / 2, pier / 2, Dg / 2, 10.6, 17.1);
      for (const gz of [0, -Dg]) gBox(sx * W / 2, gz, 1.25, 1.25, 13.5, 17.1);
    }
    gTall(0, -Dg / 2, ow / 2, Dg / 2, 17.1);
    gPlat(0, -Dg / 2, W, Dg + 1.0, 0.12);
  } else if (st === 'palladian' || st === 'chateau') {
    const pw = 1.3, xp = gw / 2 + pw / 2 + 0.05, xs0 = xp + pw / 2, leafL = gw / 2 - 0.05;
    for (const sx of [-1, 1]) {
      gBox(sx * xp, -pw / 2, pw / 2 + 0.10, pw / 2 + 0.10, 5.5, 7.0);
      gBox(sx * (gw / 2), -leafL / 2, 0.08, leafL / 2, 3.6, 3.6, false);
      if (st === 'palladian') {
        const run = 3.6, pw2 = 0.85;
        gBox(sx * (xs0 + run / 2), -0.3, run / 2, 0.35, 2.8, 2.8);
        gBox(sx * (xs0 + run + pw2 / 2), -0.3, 0.52, 0.52, 3.5, 3.8);
      } else {
        const lw = 3.2, ld = 3.2;
        gBox(sx * (xs0 + lw / 2 + 0.2), -ld / 2 - 0.15, lw / 2 + 0.15, ld / 2 + 0.15, 4.2, 7.4);
      }
    }
  } else if (st === 'moorish') {
    const w = gw + 0.4, Wg = w + 7.2, Dg = 6.0, pier = (Wg - w) / 2, leafL = w / 2 - 0.05;
    for (const sx of [-1, 1]) {
      gBox(sx * (w / 2 + pier / 2), -Dg / 2, pier / 2, Dg / 2, 10.5, 12.7);
      gBox(sx * (w / 2 - 0.08), -1.15 - leafL / 2, 0.08, leafL / 2, 3.0, 3.0, false);
      gBox(sx * (Wg / 2 + 1.6), -0.3, 1.6, 0.35, 4.6, 4.6);
    }
    gTall(0, -Dg / 2, w / 2, Dg / 2, 12.7);
  } else if (st === 'tuscan') {
    const w = gw + 0.4, Wg = w + 7.2, Dt = 3.4, pier = (Wg - w) / 2, leafL = w / 2 - 0.05;
    for (const sx of [-1, 1]) {
      gBox(sx * (w / 2 + pier / 2), -Dt / 2, pier / 2, Dt / 2, 8.4, 9.5);
      gBox(sx * (w / 2 - 0.08), -0.85 - leafL / 2, 0.08, leafL / 2, 3.2, 3.2, false);
      gBox(sx * (Wg / 2 + 1.5), -0.3, 1.5, 0.35, 3.8, 4.4);
    }
    gTall(0, -Dt / 2, w / 2, Dt / 2, 9.5);
  } else if (st === 'kinh') {
    const gx = gw / 2 + 0.5;
    gBox(-(gx + 2.3), -3.2, 2.3, 2.2, 3.6, 3.6);
    gBox(gx + 1.0, 0.9, 0.14, 0.14, 3.2, 3.55);
    gBox(gx + 2.8, -0.65, 2.8, 0.50, 2.8, 2.8);
    gTall(-1.9, -2.3, gx + 3.5, 3.7, 3.6);
  } else if (st === 'toigian') {
    const gx = gw / 2 + 0.5;
    gBox(-(gx + 2.6), -2.45, 2.6, 2.1, 3.6, 4.0);
    gBox(gx + 2.5, -0.65, 2.5, 0.55, 2.8, 2.8);
    gTall(-0.6, -2.1, gx + 1.4, 3.3, 4.0);
  } else if (st === 'nhietdoi') {
    const gx = gw / 2 + 0.5;
    gBox(-(gx + 1.7), -0.9, 1.7, 0.65, 3.0, 3.0);
    gBox(gx + 2.6, -0.72, 2.6, 0.45, 2.6, 2.6);
    for (const x of [-gx + 0.15, gx - 0.15]) for (const z of [0.9, -4.6]) gBox(x, z, 0.16, 0.16, 3.4, 3.85);
    gTall(0, -1.9, gx + 1.8, 4.3, 3.85);
  }

  // Outer guardian lions (Asian estates) or stone urn pedestals (Palladian & Chateau) — no phantom lions elsewhere
  if (m.S.fam === 'asian') {
    for (const sx of [-1, 1]) gBox(sx * (gw / 2 + 2.4), 2.4, 0.8, 1.1, 2.5, 2.5);
  } else if (st === 'palladian' || st === 'chateau') {
    for (const sx of [-1, 1]) gBox(sx * (gw / 2 + 2.4), 2.4, 0.75, 1.0, 3.1, 3.1);
  }
}

/** Exact per-style colliders + entrance step + roof tall for each of the 16 Biệt Phủ pavilions. */
function addPavilionColliders(m, pv, { boxAll, box3, plat, tall }) {
  const st = m.style, ph = st === 'nhatban' ? 0.38 : 0.50;
  const H = Math.max(3.2, pv.h || 3.4);
  plat(pv.x, pv.z, pv.w + 1.2, pv.d + 1.2, 0, ph);
  // Front entrance step when plinth >= 0.45 m for smooth entry
  if (ph >= 0.45) plat(pv.x, pv.z + pv.d / 2 + 0.55, 2.4, 0.70, 0, ph * 0.5);
  // Roof tall (modern flat pavilions ~4.6 m, traditional/classic/west/tudor/mughal ~9.2 m)
  const roofTop = (st === 'kinh' || st === 'toigian' || st === 'nhietdoi') ? 4.6 : 9.2;
  tall(pv.x, pv.z, pv.w / 2 + 0.6, pv.d / 2 + 0.6, 0, roofTop);

  const pBox = (lx, lz, hw, hd2, y0 = ph, y1 = ph + H, lry = 0, in2D = false) => {
    if (in2D) boxAll(pv.x + lx, pv.z + lz, hw, hd2, lry, y0, y1, 0);
    else box3(pv.x + lx, pv.z + lz, hw, hd2, lry, y0, y1);
  };

  if (st === 'cungdinh' || st === 'giangnam' || st === 'hanok') {
    const n = pv.octa ? 8 : 4, a = Math.min(2.7, Math.min(pv.w, pv.d) / 2 - 0.8), R = a / Math.cos(Math.PI / n);
    const verts = Array.from({ length: n }, (_, k) => { const th = (2 * Math.PI * k) / n + Math.PI / n; return [Math.cos(th) * R, Math.sin(th) * R]; });
    for (const [vx, vz] of verts) pBox(vx, vz, 0.20, 0.20, ph, ph + H, 0, true);
    for (let k = 0; k < n; k++) {
      const [ax, az] = verts[k], [bx, bz] = verts[(k + 1) % n], mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (mz > a * 0.7) continue; // front entrance open
      const len = Math.hypot(bx - ax, bz - az) - 0.35, ry = Math.atan2(-(bz - az), bx - ax);
      if (len > 0.2) pBox(mx, mz, len / 2, 0.18, ph, ph + 0.95, ry);
    }
  } else if (st === 'hue') {
    const W = Math.min(pv.w, pv.d) - 1.2, c = W * 0.44, xs = [-W / 2, -c / 2, c / 2, W / 2];
    for (const x of xs) for (const z of xs) pBox(x, z, 0.18, 0.18, ph, ph + 2.9, 0, Math.abs(x) === W / 2 || Math.abs(z) === W / 2);
    // Wooden perimeter railings (back, left, right, flanking front — leaving center c open)
    pBox(0, -W / 2, W / 2 - 0.2, 0.12, ph, ph + 0.85);
    for (const sx of [-1, 1]) {
      pBox(sx * W / 2, 0, 0.12, W / 2 - 0.2, ph, ph + 0.85);
      pBox(sx * (c / 2 + (W / 2 - c / 2) / 2), W / 2, (W / 2 - c / 2) / 2 - 0.15, 0.12, ph, ph + 0.85);
    }
  } else if (st === 'thai') {
    const a = Math.min(pv.w, pv.d) - 1.6, W = a * 0.86;
    for (const sx of [-1, 1]) for (const z of [-a / 2, 0, a / 2]) pBox(sx * W / 2, z, 0.22, 0.22, ph, ph + 3.1, 0, true);
  } else if (st === 'nhatban') {
    const a = Math.min(pv.w, pv.d) / 2 - 1.05;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pBox(sx * a, sz * a, 0.16, 0.16, ph, ph + 3.0, 0, true);
  } else if (st === 'bali') {
    const a = Math.min(pv.w, pv.d) / 2 - 0.95;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pBox(sx * a, sz * a, 0.24, 0.24, ph, ph + H, 0, true);
    for (const sx of [-1, 1]) pBox(sx * (a - 0.35), 0, 0.28, a - 0.25, ph, ph + 0.52);
    pBox(0, -a, a - 0.15, 0.08, ph, ph + 0.95);
  } else if (st === 'kinh') {
    const A = pv.w / 2;
    for (const [cx, cz] of [[-A + 0.9, -A + 1.4], [A - 3.3, -A + 1.4], [-A + 0.9, A - 1.4], [A - 3.3, A - 1.4]]) pBox(cx, cz, 0.16, 0.16, ph, ph + H, 0, true);
    pBox(-0.6, -A + 0.5, 1.6, 0.12, ph, ph + H, 0, true); // free-standing onyx wall
    pBox(-A + 0.25, -0.2, 0.15, 2.3, ph, ph + H, 0, true); // left travertine wall
    pBox(-0.55, -1.05, Math.max(0.5, A - 2.15), 0.12, ph, ph + H, 0, true); // glass screen
    pBox(-0.7, A - 2.3, 1.2, 0.31, ph, ph + 0.48); // travertine bench
  } else if (st === 'toigian') {
    const A = pv.w / 2;
    pBox(0, -A + 0.175, A, 0.175, ph, ph + H, 0, true); // back concrete wall
    pBox(-A + 0.175, -A + 2.45, 0.175, 2.1, ph, ph + H, 0, true); // left concrete L-wall
    pBox(A - 0.6, A - 0.3, 0.12, 0.12, ph, ph + H, 0, true); // front steel post
    pBox(0.4, -A + 0.7, 1.5, 0.28, ph, ph + 0.50); // concrete bench
  } else if (st === 'nhietdoi') {
    const c = pv.w / 2 - 0.75;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pBox(sx * c, sz * c, 0.22, 0.22, ph, ph + H, 0, true);
    pBox(0, -c - 0.1, c - 0.3, 0.12, ph, ph + 2.4, 0, true); // back louver wall
    pBox(0, -0.6, 1.2, 0.85, ph, ph + 0.56); // daybed
  } else if (st === 'palladian') {
    const R = Math.min(pv.w, pv.d) / 2 - 0.75;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; pBox(Math.sin(a) * R, Math.cos(a) * R, 0.22, 0.22, ph, ph + H, 0, true); }
  } else if (st === 'chateau') {
    const a = Math.min(pv.w, pv.d) / 2 - 0.4;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pBox(sx * (a - 0.5), sz * (a - 0.5), 0.50, 0.50, ph, ph + H, 0, true);
  } else if (st === 'moorish') {
    const half = Math.min(pv.w, pv.d) / 2 - 0.35;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pBox(sx * (half - 0.17), sz * (half - 0.17), 0.22, 0.22, ph, ph + 2.6, 0, true);
    for (const s of [-1, 1]) for (const q of [-1, 1]) {
      pBox(q * 1.31, s * (half - 0.17), 0.16, 0.16, ph, ph + 2.6);
      pBox(s * (half - 0.17), q * 1.31, 0.16, 0.16, ph, ph + 2.6);
    }
    pBox(0, 0, 0.72, 0.72, ph, ph + 0.82, 0, true); // central stone fuente
  } else if (st === 'tuscan') {
    const half = Math.min(pv.w, pv.d) / 2 - 0.35;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pBox(sx * (half - 0.25), sz * (half - 0.25), 0.28, 0.28, ph, ph + 2.7, 0, true);
    for (const s of [-1, 1]) {
      pBox(0, s * (half - 0.17), 0.22, 0.22, ph, ph + 2.7);
      pBox(s * (half - 0.17), 0, 0.22, 0.22, ph, ph + 2.7);
    }
  } else if (st === 'tudor') {
    const h = (Math.min(pv.w, pv.d) - 1.2) / 2;
    for (const x of [-h, 0, h]) for (const z of [-h, 0, h]) if (x || z) pBox(x, z, 0.16, 0.16, ph, ph + H, 0, true);
    pBox(0, -h, h - 0.15, 0.10, ph, ph + 1.0);
    for (const sx of [-1, 1]) pBox(sx * h, 0, 0.10, h - 0.15, ph, ph + 1.0);
  } else if (st === 'mughal') {
    const ba = Math.min(pv.w, pv.d) / 2 - 0.15, a = Math.max(3.2, ba - 0.15), ap = a * 0.74;
    const ngon = (r) => Array.from({ length: 8 }, (_, k) => { const th = (2 * Math.PI * k) / 8 + Math.PI / 8; return [Math.cos(th) * r, Math.sin(th) * r]; });
    for (const [cx, cz] of ngon(a)) pBox(cx, cz, 0.20, 0.20, ph, ph + H, 0, true);
    const vs = ngon(ap);
    for (let i = 0; i < 8; i++) {
      const p = vs[i], q = vs[(i + 1) % 8], mz = (p[1] + q[1]) / 2;
      if (mz > ap * 0.9) continue; // front entrance open
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]) - 0.3;
      if (len > 0.2) pBox((p[0] + q[0]) / 2, mz, len / 2, 0.21, ph, ph + 0.78, Math.atan2(-(q[1] - p[1]), q[0] - p[0]));
    }
  }
}

/** Exact ground-floor hall protrusions (porticoes, colonnades, wings, pilotis, porches, bays, turrets, balustrades). */
function addHallProtrusions(m, h, { boxAll, box3, plat, tall }) {
  const st = m.style, phu = m.kind === 'phu', vv = (((m.k ?? m.h) % 3) + 3) % 3;
  const hw = h.w / 2, hd = h.d / 2, P = h.plinth, fh = h.h / Math.max(1, h.floors || 1);
  const c = Math.cos(h.ry || 0), s = Math.sin(h.ry || 0);
  const Lc = (ax, az) => ({ x: h.x + c * ax + s * az, z: h.z - s * ax + c * az });
  const hBox = (ax, az, w, d, y0 = P, y1 = P + fh, in2D = false, top = 0) => {
    const p = Lc(ax, az);
    if (in2D) boxAll(p.x, p.z, w / 2, d / 2, h.ry || 0, y0, y1, top);
    else { box3(p.x, p.z, w / 2, d / 2, h.ry || 0, y0, y1); if (top > 0) tall(p.x, p.z, w / 2, d / 2, h.ry || 0, top); }
  };

  if (st === 'palladian') {
    const po = palladianPorticoSpec(h, !phu);
    const pd = Lc(0, po.deckZ);
    plat(pd.x, pd.z, po.deckW, po.deckD, h.ry || 0, P);
    for (const cx of po.cols) hBox(cx, po.zc, po.D * 1.05, po.D * 1.05, P, P + po.Hc, true);
  } else if (st === 'chateau') {
    for (const sx of [-1, 1]) for (const x of [1.85, 2.6]) hBox(sx * x, hd + 0.5, 0.52, 0.52, P, P + Math.min(3.9, fh), true);
  } else if (st === 'kinh') {
    const floatBox = (h.floors || 1) === 2;
    for (const sx of floatBox ? [1] : [-1, 1]) hBox(sx * (hw - 0.175), hd + 0.8, 0.35, 1.6, P, P + fh, true);
  } else if (st === 'toigian') {
    const n = h.floors || 1, sub = n === 2 && phu;
    if (n >= 2 && !sub && (phu || vv === 0)) {
      const ov = phu ? 1.8 : 1.5;
      for (const sx of [-1, 1]) hBox(sx * h.w * 0.3, hd + ov - 0.45, 0.38, 0.38, P, P + fh, true);
    }
  } else if (st === 'tudor') {
    const main = h.id === 'main' && phu, pw = clampNum(h.w * 0.14, 3.6, 4.8), porch = h.w >= 14, pd = 1.1;
    // Side brick chimney breasts (est-tudor.js:299-301)
    for (const sx of [-1, 1]) hBox(sx * (hw + 0.5), 0, 1.0, 2.6, 0, P + h.h + 4, true, P + h.h + 6);
    // Front porch piers & side walls (open 2.8 m Tudor arch)
    if (porch) {
      const dW = 2.8, sw = Math.max(0.4, (pw - dW) / 2);
      for (const sx of [-1, 1]) {
        hBox(sx * (pw / 2 - 0.3), hd + pd / 2, 0.60, pd, P, P + fh, true);
        hBox(sx * (dW / 2 + sw / 2), hd + pd - 0.3, sw, 0.60, P, P + fh, true);
      }
    }
    // Ground-floor canted projecting bays (est-tudor.js:191-193, 224-240)
    if (main) {
      const avoid = porch ? pw / 2 + 0.6 : 1.8, L = hw - 0.9, mN = Math.max(1, Math.round((L - avoid) / 3.6));
      if (mN >= 3) {
        const bayU = avoid + ((L - avoid) * 0.5) / mN;
        for (const sx of [-1, 1]) hBox(sx * bayU, hd + 0.475, 2.2, 0.95, P, P + 3.6, true);
      }
    }
  } else if (st === 'mughal') {
    const ta = (h.id === 'main' && phu) ? 1.3 : 0.95;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) hBox(sx * hw, sz * hd, ta * 2, ta * 2, P, P + h.h + 2, true, P + h.h + 4);
  } else if (st === 'thai') {
    const main = h.id === 'main', zCol = hd + 0.75, n = oddInt(Math.round(h.w / 3.4));
    const mk = [{ x: 0, hw: main ? 4.2 : 2.9 }]; if (main) mk.push({ x: -h.w * 0.31, hw: 2.7 }, { x: h.w * 0.31, hw: 2.7 });
    const cw = main ? 0.62 : 0.52;
    for (const [zz, sz] of [[zCol, 1], ...(h.back ? [[-zCol, -1]] : [])]) {
      for (let i = 0; i <= n; i++) {
        const x = -hw - 0.3 + ((h.w + 0.6) * i) / n;
        if (sz > 0 && mk.some((mk2) => Math.abs(x - mk2.x) < mk2.hw + 0.6)) continue;
        hBox(x, zz, cw, cw, P, P + h.h, true);
      }
      if (sz > 0) for (const mk2 of mk) for (const s2 of [-1, 1]) hBox(mk2.x + s2 * (mk2.hw - 0.35), zz, cw, cw, P, P + h.h, true);
    }
    // Plinth perimeter balustrades leaving stair gaps clear
    const sw = Math.min(6, h.w * 0.3), x1 = hw + 1.0, z1 = hd + 1.0, g = sw / 2 + 0.45;
    const fSeg = x1 - g;
    if (fSeg > 0.2) for (const sx of [-1, 1]) hBox(sx * (g + fSeg / 2), z1, fSeg, 0.22, P, P + 0.90);
    for (const sx of [-1, 1]) hBox(sx * x1, 0, 0.22, 2 * z1, P, P + 0.90);
    if (h.back) { if (fSeg > 0.2) for (const sx of [-1, 1]) hBox(sx * (g + fSeg / 2), -z1, fSeg, 0.22, P, P + 0.90); }
    else hBox(0, -z1, 2 * x1, 0.22, P, P + 0.90);
  } else if (st === 'bali') {
    const cx = hw + 0.95, cz = hd + 0.95;
    const cxs = bayEdgesPure(bayListPure(2 * cx, 3.0, 3.6)), czs = bayEdgesPure(bayListPure(2 * cz, 3.0));
    for (const x of cxs) for (const z of [-cz, cz]) hBox(x, z, 0.48, 0.48, P, P + 3.5, true);
    for (const z of czs.slice(1, -1)) for (const x of [-cx, cx]) hBox(x, z, 0.48, 0.48, P, P + 3.5, true);
  } else if (st === 'cungdinh' && P >= 1) {
    const sw = Math.min(6, h.w * 0.3), x1 = hw + 0.95, z1 = hd + 0.95, g = sw / 2 + 0.30, fSeg = x1 - g;
    if (fSeg > 0.2) for (const sx of [-1, 1]) hBox(sx * (g + fSeg / 2), z1, fSeg, 0.22, P, P + 1.05);
    for (const sx of [-1, 1]) hBox(sx * x1, 0, 0.22, 2 * z1, P, P + 1.05);
    if (h.back) { if (fSeg > 0.2) for (const sx of [-1, 1]) hBox(sx * (g + fSeg / 2), -z1, fSeg, 0.22, P, P + 1.05); }
    else hBox(0, -z1, 2 * x1, 0.22, P, P + 1.05);
  } else if (st === 'nhatban') {
    const sw = Math.min(6, h.w * 0.3), nSt = Math.max(1, Math.ceil(P / 0.175)), run = nSt * 0.30;
    for (const dir of h.back ? [1, -1] : [1]) {
      for (const sx of [-1, 1]) hBox(sx * (sw / 2 + 0.20), dir * (hd + 1.2 + (run + 0.25) / 2), 0.40, run + 0.25, 0, P + 0.18);
    }
  }
}

/** Hình học va chạm đầy đủ của một khuôn viên (thế giới):
 *   · `obbs`        — tập 2D tương thích ngược (NPC nav, test-game-mansion, test-game-estate-upgrade)
 *   · `outdoorObbs` — chỉ vật cản ngoài trời không có tầng chơi phía trên (hàng rào, nước, gò, cây) cho 2D solid
 *   · `exact3`      — mọi OBB xoay chính xác có giới hạn chiều cao (vách tầng 0, tháp tầng 0, cổng, đình, cầu, tiểu cảnh, hiên/trụ)
 *   · `plats`       — mọi nền & bậc bước lên được (nhà, portico Palladian, đình + bậc, tháp, cầu, nền cổng Môn Lâu/Bali/Mughal/Tudor)
 *   · `talls`       — mọi hộp chiều cao thật cho addTall (hàng rào, nhà, tháp, cổng, mái đình, nước, gò đá/hàng rào, cây, lan can cầu, tiểu cảnh)
 */
export function mansionSolids(m) {
  const obbs = [], outdoorObbs = [], exact3 = [], plats = [], talls = [];
  const L = m.layout, phu = m.kind === 'phu';
  const W = (lx, lz) => toW(m, lx, lz);
  const box = (lx, lz, hw, hd, lry = 0) => { const p = W(lx, lz); obbs.push({ x: p.x, z: p.z, hw, hd, ry: lry + m.ry }); };
  const boxOut = (lx, lz, hw, hd, lry = 0) => {
    const p = W(lx, lz), o = { x: p.x, z: p.z, hw, hd, ry: lry + m.ry };
    obbs.push(o); outdoorObbs.push(o);
  };
  const box3 = (lx, lz, hw, hd, lry = 0, y0 = 0, y1 = 3.5) => {
    if (hw <= 0.01 || hd <= 0.01 || y1 <= y0 + 0.01) return;
    const p = W(lx, lz);
    exact3.push({ x: p.x, z: p.z, hw, hd, ry: lry + m.ry, y0, y1 });
  };
  const tall = (lx, lz, hw, hd, lry = 0, top = 3.5) => {
    if (hw <= 0.01 || hd <= 0.01 || top <= 0) return;
    const p = W(lx, lz);
    talls.push({ x: p.x, z: p.z, hw, hd, ry: lry + m.ry, top });
  };
  const boxAll = (lx, lz, hw, hd, lry = 0, y0 = 0, y1 = 3.5, top = y1) => {
    box(lx, lz, hw, hd, lry);
    box3(lx, lz, hw, hd, lry, y0, y1);
    if (top > 0) tall(lx, lz, hw, hd, lry, top);
  };
  const plat = (lx, lz, w, d, lry = 0, top = 0) => {
    const p = W(lx, lz);
    plats.push({ x: p.x, z: p.z, w, d, ry: lry + m.ry, top });
  };

  // 1. Tường rào bao lô (2D outdoor + talls)
  for (const w of m.walls) {
    boxOut(w.x, w.z, w.len / 2, w.t / 2, w.ry);
    tall(w.x, w.z, w.len / 2, w.t / 2, w.ry, w.h + 0.3);
  }

  // 2. Nhà: legacy 2D obbs (cho NPC nav & test cũ) + exact3 vách tầng 0 (KHÔNG rò tầng 2–7, KHÔNG co khe cửa xoay) + nền + phần nhô kiến trúc + talls
  const levelById = new Map((L.levels || []).map((lv) => [lv.id, lv]));
  for (const h of L.buildings) {
    const c = Math.cos(h.ry), s = Math.sin(h.ry), Lc = (ax, az) => ({ x: h.x + c * ax + s * az, z: h.z - s * ax + c * az });
    const t = 0.6, hw = h.w / 2, hd = h.d / 2, side = (h.w - DOOR_W) / 2;
    for (const sz of [1, -1]) {
      if (sz > 0 || h.back) for (const sx of [-1, 1]) { const p = Lc(sx * (DOOR_W / 2 + side / 2), sz * hd); box(p.x, p.z, side / 2, t / 2, h.ry); }
      else { const p = Lc(0, sz * hd); box(p.x, p.z, hw, t / 2, h.ry); }
    }
    for (const sx of [-1, 1]) { const p = Lc(sx * hw, 0); box(p.x, p.z, t / 2, hd, h.ry); }
    plat(h.x, h.z, h.w + (phu ? 2.4 : 1.2), h.d + (phu ? 2.4 : 1.2), h.ry, h.plinth);
    tall(h.x, h.z, h.w / 2 + 0.6, h.d / 2 + 0.6, h.ry, h.plinth + h.h + Math.min(5.2, (h.d + 3) * 0.27) * 0.55);
    const lv = levelById.get(h.id);
    if (lv) exact3.push(...estateFloor0Walls(m, lv));
    else {
      // Fallback for legacy layouts without levels
      const y1 = h.plinth + Math.min(4.2, h.h);
      for (const sz of [1, -1]) {
        if (sz > 0 || h.back) for (const sx of [-1, 1]) { const p = Lc(sx * (DOOR_W / 2 + side / 2), sz * hd); box3(p.x, p.z, side / 2, 0.12, h.ry, 0, y1); }
        else { const p = Lc(0, sz * hd); box3(p.x, p.z, hw, 0.12, h.ry, 0, y1); }
      }
      for (const sx of [-1, 1]) { const p = Lc(sx * hw, 0); box3(p.x, p.z, 0.12, hd, h.ry, 0, y1); }
    }
    addHallProtrusions(m, h, { boxAll, box3, plat, tall });
  }

  // 3. 16 Đình / Thủy Tạ / Sala / Tholos / Gloriette / Barcelona / Ando / Bale
  for (const pv of L.pavs) addPavilionColliders(m, pv, { boxAll, box3, plat, tall });

  // 4. 16 Tháp đa tầng (exact footprint 1:1 với est-*.js + estate-tower-levels.js, không rò tầng 2–7)
  const playableTowers = new Map((L.levels || []).filter((lv) => lv.tower).map((lv) => [lv.id, lv]));
  for (const t of L.towers || []) {
    const lv = playableTowers.get(t.id);
    const tb = lv?.b;
    if (!tb) {
      boxOut(t.x, t.z, t.w * 0.42, t.d * 0.42);
      tall(t.x, t.z, t.w * 0.48, t.d * 0.48, 0, t.h);
      continue;
    }
    const tr = tb.ry || 0, c = Math.cos(tr), s = Math.sin(tr), Lc = (ax, az) => ({ x: tb.x + c * ax + s * az, z: tb.z - s * ax + c * az });
    const wallT = 0.6, hw = tb.w / 2, hd = tb.d / 2, side = (tb.w - DOOR_W) / 2;
    for (const sx of [-1, 1]) { const p = Lc(sx * (DOOR_W / 2 + side / 2), hd); box(p.x, p.z, side / 2, wallT / 2, tr); }
    { const p = Lc(0, -hd); box(p.x, p.z, hw, wallT / 2, tr); }
    for (const sx of [-1, 1]) { const p = Lc(sx * hw, 0); box(p.x, p.z, wallT / 2, hd, tr); }
    plat(tb.x, tb.z, tb.w + 2.4, tb.d + 2.4, tr, tb.plinth || 0.54);
    tall(tb.x, tb.z, tb.w / 2, tb.d / 2, tr, tb.h);
    exact3.push(...estateFloor0Walls(m, lv));
  }

  // 5. Mặt nước / đài phun / bồn cây / đá + 13 Cầu ao (lan can height-bounded [0.45, 1.12] trong exact3 + talls)
  for (const p of waterParts(m)) {
    if (p.shape === 'ellipse') {
      const st = phu ? 1 : 0.5;
      for (let a = -p.rx; a <= p.rx; a += st) for (let b = -p.rz; b <= p.rz; b += st) {
        if ((a / p.rx) ** 2 + (b / p.rz) ** 2 > 1 || (p.bridge && Math.abs(a) < p.bridge.w / 2 + 0.3)) continue;
        boxOut(p.x + a, p.z + b, st * 0.55, st * 0.55);
      }
      tall(p.x, p.z, p.rx, p.rz, 0, 0.3);
      if (p.bridge) {
        const len = Math.abs(p.bridge.z0 - p.bridge.z1), cz = (p.bridge.z0 + p.bridge.z1) / 2;
        plat(p.bridge.x, cz, p.bridge.w, len, 0, 0.45);
        for (const side of [-1, 1]) {
          const rx = p.bridge.x + side * (p.bridge.w / 2 - 0.09);
          box3(rx, cz, 0.09, len / 2, 0, 0.45, 1.12);
          tall(rx, cz, 0.09, len / 2, 0, 1.12);
        }
      }
    } else if (p.shape === 'rect' || p.shape === 'hedge') {
      boxOut(p.x, p.z, p.w / 2, p.d / 2);
      tall(p.x, p.z, p.w / 2, p.d / 2, 0, p.shape === 'hedge' ? 1.0 : 0.3);
    } else if (p.shape === 'fountain' || p.shape === 'rock') {
      boxOut(p.x, p.z, p.r, p.r);
      tall(p.x, p.z, p.r, p.r, 0, p.shape === 'fountain' ? 2.4 : 1.0);
    }
  }

  // 6. Gò sau (tọa sơn): đá (3,2 m) / bờ rào cây (2,0 m phủ / 1,4 m biệt thự) + addTall thật
  if (L.mound.kind !== 'trees') {
    boxOut(L.mound.x, L.mound.z, L.mound.w / 2, L.mound.d / 2);
    tall(L.mound.x, L.mound.z, L.mound.w / 2, L.mound.d / 2, 0, L.mound.kind === 'rock' ? 3.2 : (phu ? 2.0 : 1.4));
  }

  // 7. Cây xanh
  for (const t of L.trees) {
    const r = t.kind === 'bamboo' || t.kind === 'hedge' ? (phu ? 1.1 : 0.6) : 0.45;
    boxOut(t.x, t.z, r, r);
    tall(t.x, t.z, 0.6, 0.6, 0, t.kind === 'hedge' ? 1.2 : t.kind === 'cypress' ? 7.5 : 5.5);
  }

  // 8. 256 Cổng phủ & biệt thự (trụ/cánh/nhà gác/tháp góc/nền bước + sư tử hoặc trụ bình đúng phong cách)
  addGatehouseColliders(m, { boxAll, box3, plat, tall });

  // 9. 1.376 Tiểu cảnh sân vườn: 256 bàn bản vẽ + 576 đèn sân vườn + 544 chậu/đỉnh đá (khớp 1:1 estate-gardens.js)
  const lec = estateLecternPos(m);
  box3(lec.x, lec.z, 0.43, 0.34, 0, 0, 1.22);
  tall(lec.x, lec.z, 0.43, 0.34, 0, 1.22);
  if (phu) box(lec.x, lec.z, 0.43, 0.34);

  const hScale = phu ? 1.0 : 0.76;
  for (const lt of L.accents?.lanterns || []) {
    if (!Number.isFinite(lt?.x) || !Number.isFinite(lt?.z)) continue;
    const r = 0.28 * hScale, h = 2.0 * hScale;
    box3(lt.x, lt.z, r, r, 0, 0, h);
    tall(lt.x, lt.z, r, r, 0, h);
    if (phu) box(lt.x, lt.z, r, r);
  }
  for (const urn of L.accents?.urns || []) {
    if (!Number.isFinite(urn?.x) || !Number.isFinite(urn?.z)) continue;
    const r = phu ? 0.42 : 0.30, h = phu ? 1.32 : 0.88;
    box3(urn.x, urn.z, r, r, 0, 0, h);
    tall(urn.x, urn.z, r, r, 0, h);
    if (phu) box(urn.x, urn.z, r, r);
  }

  return { obbs, plats, outdoorObbs, exact3, talls };
}

// ---------------------------------------------------------------------------
// Người trong phủ — toạ độ cục bộ → thế giới; hướng nghỉ = hướng phủ (nhìn ra cổng). Biệt thự: không có
// ---------------------------------------------------------------------------
const HO = ['Trương', 'Vương', 'Lý', 'Triệu', 'Chu', 'Ngô', 'Trịnh', 'Tôn', 'Hà', 'Lục'];
const TEN_NAM = ['Phúc', 'Thọ', 'An', 'Trung', 'Nghĩa', 'Tín', 'Lộc', 'Bảo'];
const TEN_NU = ['Xuân', 'Thu', 'Hạnh', 'Liên', 'Cúc', 'Đào', 'Nguyệt', 'Mai'];
// 0.35 m body + up to sqrt(2) * 0.25 m raster-cell overhang.
const NPC_PAD = 0.75, NPC_LOT_INSET = 1;
const NPC_NAV = new WeakMap();

// The NPC layout uses the SAME solids as walking, not a second hard-coded
// promenade. Work in the lot's local frame so rotations do not change routing.
function mansionNpcNavigation(m) {
  if (NPC_NAV.has(m)) return NPC_NAV.get(m);
  const solids = mansionSolids(m), hw = m.W / 2 - NPC_LOT_INSET, hd = m.D / 2 - NPC_LOT_INSET;
  const boxes = solids.obbs.map((o) => ({ ...toLocal(m, o.x, o.z), hw: o.hw + NPC_PAD, hd: o.hd + NPC_PAD, c: Math.cos(o.ry - m.ry), s: Math.sin(o.ry - m.ry) }));
  const platforms = solids.plats.map((p) => ({ ...toLocal(m, p.x, p.z), hw: p.w / 2, hd: p.d / 2, top: p.top, c: Math.cos(p.ry - m.ry), s: Math.sin(p.ry - m.ry) }));
  const within = (p) => Math.abs(p.x) <= hw + 1e-6 && Math.abs(p.z) <= hd + 1e-6;
  const local = (p, b) => { const x = p.x - b.x, z = p.z - b.z; return { x: b.c * x - b.s * z, z: b.s * x + b.c * z }; };
  const blocked = (x, z) => {
    const p = { x, z };
    return !within(p) || boxes.some((b) => { const a = local(p, b); return Math.abs(a.x) <= b.hw && Math.abs(a.z) <= b.hd; });
  };
  const ground = (x, z) => {
    let y = 0;
    for (const b of platforms) { const p = local({ x, z }, b); if (Math.abs(p.x) < b.hw && Math.abs(p.z) < b.hd) y = Math.max(y, b.top); }
    return y;
  };
  // Exact closed segment / padded OBB slab intersection. Checking vertices alone
  // misses water and rotated side wings between otherwise clear endpoints.
  const segmentClear = (a, b) => {
    if (!within(a) || !within(b)) return false; // inset lot is convex
    return !boxes.some((box) => {
      const p = local(a, box), q = local(b, box); let lo = 0, hi = 1;
      for (const [v, d, half] of [[p.x, q.x - p.x, box.hw], [p.z, q.z - p.z, box.hd]]) {
        if (Math.abs(d) < 1e-9) { if (Math.abs(v) > half) return false; }
        else {
          const t0 = (-half - v) / d, t1 = (half - v) / d;
          lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
          if (lo > hi) return false;
        }
      }
      return true;
    });
  };
  const env = { blocked, ground, segmentClear };
  function stand(p) {
    const q = { x: Math.max(-hw, Math.min(hw, p.x)), z: Math.max(-hd, Math.min(hd, p.z)) };
    if (settleNpc(q, env)) return { x: q.x, z: q.z };
    // A changed layout may cover the whole preferred stand's 4 m neighbourhood.
    // Choose the nearest free 1 m lot sample, deterministically and finitely.
    let best = null, dist = Infinity;
    for (let z = -hd; z <= hd; z++) for (let x = -hw; x <= hw; x++) {
      const d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d < dist && !blocked(x, z)) { best = { x, z }; dist = d; }
    }
    if (!best) throw new Error(`No body-clear NPC stand in ${m.name}`);
    return best;
  }
  function route(points) {
    const out = [stand(points[0])];
    for (let k = 1; k < points.length; k++) {
      const a = out[out.length - 1], b = stand(points[k]), count = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 20));
      for (let j = 1; j <= count; j++) {
        const to = j === count ? b : stand({ x: a.x + (b.x - a.x) * j / count, z: a.z + (b.z - a.z) * j / count });
        const from = out[out.length - 1];
        if (Math.hypot(to.x - from.x, to.z - from.z) < 1e-6) continue;
        const leg = npcSegmentClear(from, to, env) ? [to] : planNpcPath(from, to, env);
        // Keep a valid partial patrol (or a clear stationary stand) if a new
        // layout disconnects this task. Never join across an unplanned gap.
        if (!leg.length) return out;
        out.push(...leg);
      }
    }
    return out;
  }
  const worldBlocked = (x, z) => { const p = toLocal(m, x, z); return blocked(p.x, p.z); };
  const worldSegmentClear = (a, b) => segmentClear(toLocal(m, a.x, a.z), toLocal(m, b.x, b.z));
  const nav = { route, routes: new Map(), worldBlocked, worldSegmentClear };
  NPC_NAV.set(m, nav);
  return nav;
}

function safeMansionNpcs(m, npcs) {
  // Heaven's bespoke 520 m plans/voxel floors are not represented by these
  // terrestrial solids. Preserve their existing authored positions and paths.
  if (m.heaven) return npcs;
  const nav = mansionNpcNavigation(m);
  return npcs.map((n) => {
    let route = nav.routes.get(n.id);
    if (!route) {
      route = nav.route((n.path || [n]).map((p) => toLocal(m, p.x, p.z))).map((p) => m.toWorld(p.x, p.z));
      nav.routes.set(n.id, route);
    }
    const path = route.map((p) => ({ x: p.x, z: p.z }));
    return { ...n, x: path[0].x, z: path[0].z, path: path.length > 1 ? path : null, outdoor: true, navBlocked: nav.worldBlocked, navSegmentClear: nav.worldSegmentClear };
  });
}

let ESTATE_NAMES = null;
function mansionPersonalNames(h) {
  if (!ESTATE_NAMES) {
    ESTATE_NAMES = new Map();
    const reg = createNameRegistry();
    const list = estates().filter((u) => u.kind === 'phu').sort((a, b) => a.h - b.h);
    for (const u of list) {
      const seed = `phu_staff|${u.h}`;
      ESTATE_NAMES.set(u.h, {
        gacL: reg.alloc({ seed: `${seed}|gac-1`, gender: 'nam', style: 'two' }),
        gacR: reg.alloc({ seed: `${seed}|gac1`, gender: 'nam', style: 'two' }),
        qgBase: reg.alloc({ seed: `${seed}|qg`, gender: 'nam', style: 'two' }),
        vuonBase: reg.alloc({ seed: `${seed}|vuon`, gender: u.h % 2 ? 'nữ' : 'nam', style: 'two' }),
        hauBase: reg.alloc({ seed: `${seed}|hau`, gender: 'nữ', style: 'two' }),
      });
    }
  }
  return ESTATE_NAMES.get(h) || {
    gacL: `${HO[h % HO.length]} ${TEN_NAM[h % TEN_NAM.length]}`,
    gacR: `${HO[(h + 3) % HO.length]} ${TEN_NAM[(h + 4) % TEN_NAM.length]}`,
    qgBase: `${HO[(h + 1) % HO.length]} ${TEN_NAM[(h + 2) % TEN_NAM.length]}`,
    vuonBase: `${HO[(h + 2) % HO.length]} ${TEN_NU[(h + 1) % TEN_NU.length]}`,
    hauBase: `${HO[(h + 4) % HO.length]} ${TEN_NU[(h + 5) % TEN_NU.length]}`,
  };
}

export function mansionNpcs(m, info = {}) {
  if (m.kind !== 'phu') return [];
  const mode = info.mode || 'sale', owner = info.owner || '', L = m.layout, main = L.buildings[0];
  const nm = mansionPersonalNames(m.h);
  const at = (lx, lz) => { const p = m.toWorld(lx, lz); return { x: p.x, z: p.z }; };
  const path = (pts) => { const P = pts.map(([x, z]) => at(x, z)); return { path: P, x: P[0].x, z: P[0].z }; };
  const base = { gua: m.g, wx: m.wx, near: 45 }, face = m.ry, hw = m.W / 2, hd = m.D / 2;
  const west = m.S.fam === 'western' || m.S.fam === 'modern';
  const out = [];
  const gateLines = {
    sale: [`${m.name} đang rao bán — giấy tờ ở ngay cổng, hoặc hỏi Nha Môn Địa Ốc.`, `Phủ ${m.W * m.D} m², kiểu ${m.S.name}, ${m.facing.text}.`, 'Ngài cứ vào xem, chủ cũ dặn mở cổng cho khách.'],
    own: [`Bẩm ${owner || 'chủ nhân'}, phủ vẫn yên ổn.`, 'Mời chủ nhân vào, quản gia đang chờ trước chính đường.', 'Đêm nay tiểu nhân canh cổng, chủ nhân cứ yên giấc.'],
    visit: [`Đây là ${m.name} của ${owner}.`, 'Chủ nhân dặn: khách tới chơi cứ tự nhiên dạo vườn.', 'Xin đừng động vào đồ trong nhà, khách quan.'],
  }[mode] || [];
  for (const sx of [-1, 1]) {
    out.push({
      ...base,
      id: `phu${m.h}_gac${sx}`,
      name: sx < 0 ? nm.gacL : nm.gacR,
      role: west ? 'Bảo vệ' : 'Gác cổng phủ',
      gender: 'nam',
      look: sx < 0 ? 'hero_m' : 'npc_merchant',
      lines: gateLines,
      ...at(sx * (L.gate.w / 2 + 1), hd + 1.4),
      path: null,
      face,
    });
  }
  const qgLines = {
    sale: ['Tiểu nhân trông phủ thay chủ cũ — đã lâu chưa có người ở.', `Nhà chính ${m.facing.text} — ${m.facing.trach}, sau lưng có gò, trước mặt có nước: thế tọa sơn hướng thủy.`, 'Mua phủ rồi có thể bày đồ cả trong nhà lẫn ngoài vườn.'],
    own: ['Gian nào cũng chờ chủ nhân bài trí — đồ mua ở các tiệm trong thành.', 'Bàn thờ tựa vách sau, nhìn ra cửa thì phong thủy tốt.', 'Nước trước nhà là minh đường, giữ cho trong thì tài lộc tụ.', 'Mỗi ngày chủ nhân về phủ, khí lành lại tụ thêm.'],
    visit: [`${owner} đi vắng, mời khách dạo một vòng.`, 'Chính đường bày biện theo ý chủ nhân, đẹp lắm phải không?', 'Khách thấy được thì ra cổng khen phủ một tiếng nhé.'],
  }[mode] || [];
  const fz = main.d / 2 + main.plinth; // khung CỦA công trình chính (tiên phủ: lệch tâm / xoay theo bản vẽ)
  const mr = main.ry || 0, mc = Math.cos(mr), ms = Math.sin(mr), atM = (u, v) => at(main.x + mc * u + ms * v, main.z - ms * u + mc * v);
  const pathM = (pts) => { const Pp = pts.map(([u, v]) => atM(u, v)); return { path: Pp, x: Pp[0].x, z: Pp[0].z }; };
  out.push({
    ...base,
    id: `phu${m.h}_qg`,
    name: `${mode === 'sale' ? 'Lão' : 'Quản gia'} ${nm.qgBase}`,
    role: mode === 'sale' ? 'Người trông phủ' : 'Quản gia',
    gender: 'nam',
    look: 'master',
    lines: qgLines,
    ...atM(Math.min(6, main.w / 3), fz + 2.4),
    path: null,
    face: face + mr,
  });
  const femGarden = m.h % 2 === 1;
  out.push({
    ...base,
    id: `phu${m.h}_vuon`,
    name: `${femGarden ? 'Thím' : 'Lão Nông'} ${nm.vuonBase}`,
    role: 'Người làm vườn',
    gender: femGarden ? 'nữ' : 'nam',
    look: femGarden ? (m.h % 4 === 3 ? 'npc_ba' : 'npc_villager') : 'npc_lao',
    lines: ['Cây trong phủ phải tỉa đều tay mới đẹp.', 'Cá dưới nước đớp mồi tung tăng.', 'Gò sau phủ trồng thêm cây cho vững thế tọa sơn.'],
    ...path([[-hw + 7, hd - 9], [-3, hd - 9], [hw - 7, hd - 9]]),
  });
  if (mode !== 'sale') {
    out.push({
      ...base,
      id: `phu${m.h}_hau`,
      name: `${west ? 'Cô' : 'Thị nữ'} ${nm.hauBase}`,
      role: west ? 'Người giúp việc' : 'Thị nữ',
      gender: 'nữ',
      look: m.h % 2 ? 'npc_nu' : 'hero_f',
      lines: ['Trà mới pha, mời khách.', 'Chính đường vừa lau dọn xong.', 'Tối nay thắp đèn quanh hồ nhé.'],
      ...pathM([[-main.w / 2 + 2, fz + 4], [main.w / 2 - 2, fz + 4]]),
    });
  }
  const settled = safeMansionNpcs(m, out);
  const dir = createVarietyDirector({ cellSize: 800 });
  return settled.map((n, idx) => dir.enrichNpc(n, { seed: `${m.h}|${n.id}`, radius: 800, keepLines: idx < 3 }));
}

export { BELT };
