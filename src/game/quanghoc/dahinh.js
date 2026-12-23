// ============================================================================
//  QUANG HỌC › ĐÁ (1/2) — hình khối và chỗ đặt: cột đá xếp lớp, khối đá nứt. Thuần số (chỉ mượn BufferGeometry), chạy được trong Node.
//  Vì sao và cách bày trong cảnh: dada.js.
// ============================================================================
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from '../terrain.js';
import { TAU, kep, ss, bam, gn } from './nhieu.js';

const goi = () => ({ p: [], d: [], i: [] });
const xong = (o, goc) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('aDa', new THREE.Float32BufferAttribute(o.d, 3)); g.setIndex(o.i); const c = toCreasedNormals(g, goc); g.dispose(); c.computeBoundingSphere(); return c; };

// Một cụm cột sa thạch (kiểu Trương Gia Giới): KHÔNG phải cột tròn. Đá nứt theo hai bộ khe đứng gần vuông góc thành các phiến chữ nhật; mọi phiến trong cụm
// cắt qua CÙNG những mặt lớp nên vân tầng chạy suốt. Càng lên cao phiến càng mất dần từng khối ở một bên → bậc, gờ, bóng đổ; cây bụi mọc trên bậc (dada.js).
const MAT_LOP = (n, s) => { const B = [0], day = [], mem = []; let y = 0; for (let k = 0; k < n; k++) { const q = bam(k, 4, s), m = k > 0 && k < n - 1 && bam(k, 6, s) < 0.34 && !mem[k - 1]; mem.push(m); y += m ? 0.22 + 0.20 * q : 0.55 + 1.25 * q * q; B.push(y); day.push(bam(k, 10, s)); } return { B: B.map((v) => v / y), mem, day }; };
/** Các phiến của một cụm: tâm (x, z), nửa rộng a × nửa dày b, góc xoay, chiều cao (đã ghim vào mặt lớp), các lần rơi khối { k, ben, con }. */
function phien(s, L) {
  const O = [], n2 = 3 + Math.floor(bam(5, 1, s) * 2.2), h = (i, k) => bam(i, k, s + 5), ghim = (y) => { let k = 1; while (k < L.B.length - 1 && L.B[k + 1] <= y + 1e-6) k++; return k; };
  const nap = (i, x, z, a, b, H) => { const top = Math.max(2, ghim(H)), roi = []; const m = 1 + Math.floor(h(i, 41) * 2.6); for (let e = 0; e < m; e++) { const k = Math.round(top * (0.42 + 0.50 * h(i * 5 + e, 43))); if (k > 0 && k < top) roi.push({ k, ben: Math.floor(h(i * 5 + e, 45) * 4), con: 0.46 + 0.32 * h(i * 5 + e, 47) }); } O.push({ x, z, a, b, g: (h(i, 49) - 0.5) * 0.24 + (h(i, 50) < 0.5 ? 0 : 1.5708), top, roi, i, ng: [(h(i, 51) - 0.5) * 0.09, (h(i, 52) - 0.5) * 0.09] }); };
  nap(0, 0, 0, 0.60 + 0.14 * h(0, 1), 0.42 + 0.14 * h(0, 2), 1);
  nap(1, 0.58 + 0.12 * h(1, 3), 0.26 * (h(1, 4) - 0.5), 0.40 + 0.14 * h(1, 1), 0.34 + 0.16 * h(1, 2), 0.80 + 0.16 * h(1, 5));
  nap(2, -0.54 - 0.12 * h(2, 3), 0.40 * (h(2, 4) - 0.5), 0.36 + 0.14 * h(2, 1), 0.32 + 0.14 * h(2, 2), 0.62 + 0.26 * h(2, 5));
  for (let i = 0; i < n2; i++) { const t = (i + 0.7 * h(3 + i, 3)) / n2 * TAU, r = 0.78 + 0.34 * h(3 + i, 4); nap(3 + i, Math.cos(t) * r, Math.sin(t) * r, 0.21 + 0.17 * h(3 + i, 1), 0.18 + 0.13 * h(3 + i, 2), 0.26 + 0.50 * h(3 + i, 5)); }
  return O;
}
/** Cụm cột đơn vị (rộng ~1, cao 1). Trả lưới; lưới.userData.bac = các mặt bậc { x, y, z, r } trồng được cây. */
export function dungCot(s, gan) {
  const o = goi(), L = MAT_LOP(12, s), ds = phien(s, L), bac = [];
  for (const c of ds) {
    const cg = Math.cos(c.g), sg = Math.sin(c.g), goc = o.p.length / 3, hang = [], ex = [1, 1, 1, 1]; // ex: còn lại bao nhiêu ở mỗi bên +u, +v, −u, −v
    for (let k = 0; k < c.top; k++) {
      for (const e of c.roi) if (e.k === k) { const cu = ex[e.ben]; ex[e.ben] = Math.max(0.30, cu * e.con); const giua = (cu + ex[e.ben]) / 2, u = e.ben === 0 ? giua * c.a : e.ben === 2 ? -giua * c.a : 0, v = e.ben === 1 ? giua * c.b : e.ben === 3 ? -giua * c.b : 0; bac.push({ x: c.x + cg * u - sg * v, z: c.z + sg * u + cg * v, y: L.B[k], r: (cu - ex[e.ben]) * (e.ben & 1 ? c.b : c.a) * 0.5 }); }
      const lui = L.mem[k] ? 0.050 + 0.030 * bam(k, 12 + c.i, s) : 0.020 * bam(k, 14 + c.i, s), a = L.B[k], b = L.B[k + 1], e = Math.min(0.010, (b - a) * 0.16), nho = k + 1 < c.top && L.mem[k] && !L.mem[k + 1];
      const lien = !gan && k && !L.mem[k] && !L.mem[k - 1] && !c.roi.some((q) => q.k === k); if (lien) { const q = hang[hang.length - 1]; q.y = b - e; q.t = nho ? 0.55 : 1; continue; } // bậc xa: hai lớp cứng liền nhau gộp một
      hang.push({ y: a + (k ? e : 0), lui, k, ex: [...ex], t: L.mem[k] ? 0.78 : 1 }, { y: b - e, lui: lui + 0.008 * bam(k, 16 + c.i, s), k, ex: [...ex], t: nho ? 0.55 : L.mem[k] ? 0.74 : 1 });
    }
    // mặt cắt: 4 góc vát, mỗi cạnh một khe đứng làm hai nửa lệch nhau (chạy suốt chiều cao)
    const C = []; for (let q = 0; q < 4; q++) { const vat = 0.05 + 0.10 * bam(q, 21 + c.i, s), tk = 0.34 + 0.32 * bam(q, 23 + c.i, s), d1 = 0.075 * bam(q, 25 + c.i, s), d2 = 0.075 * bam(q, 27 + c.i, s); C.push(gan ? [[-1 + vat, d1], [tk * 2 - 1 - 0.03, d1], [tk * 2 - 1 + 0.03, d2], [1 - vat, d2]] : [[-1, d1]]); }
    const nT = C[0].length * 4;
    hang.forEach((h, j) => {
      const w = 1 + 0.16 * (1 - ss(0, 0.16, h.y)) - 0.07 * h.y;
      for (let q = 0; q < 4; q++) for (const [t, d] of C[q]) { // cạnh q: 0 = +u, 1 = +v, 2 = −u, 3 = −v; t chạy dọc cạnh theo chiều ngược kim đồng hồ
        const na = c.a * w, nb = c.b * w, E = h.ex; let u, v; const ra = h.lui + d * Math.min(c.a, c.b) * 1.6;
        if (q === 0) { u = na * E[0] - ra; v = t > 0 ? t * nb * E[1] : t * nb * E[3]; } else if (q === 1) { v = nb * E[1] - ra; u = t > 0 ? -t * na * E[2] : -t * na * E[0]; } else if (q === 2) { u = -na * E[2] + ra; v = t > 0 ? -t * nb * E[3] : -t * nb * E[1]; } else { v = -nb * E[3] + ra; u = t > 0 ? t * na * E[0] : t * na * E[2]; }
        const X = c.x + cg * u - sg * v + c.ng[0] * h.y, Z = c.z + sg * u + cg * v + c.ng[1] * h.y; let kh = 1;
        for (const m of ds) { if (m === c || h.y > L.B[m.top]) continue; const dx = X - m.x - m.ng[0] * h.y, dz = Z - m.z - m.ng[1] * h.y, mu = Math.abs(Math.cos(m.g) * dx + Math.sin(m.g) * dz) - m.a * w, mv = Math.abs(-Math.sin(m.g) * dx + Math.cos(m.g) * dz) - m.b * w; kh = Math.min(kh, 0.50 + 0.50 * ss(-0.02, 0.20, Math.max(mu, mv))); } // sát phiến bên: khe tối
        o.p.push(X, h.y, Z); o.d.push(h.t * kh * (0.74 + 0.26 * ss(0, 0.14, h.y)), h.y, L.day[h.k]);
      }
    });
    const J = hang.length; for (let j = 0; j < J - 1; j++) for (let i = 0; i < nT; i++) { const a = goc + j * nT + i, b = goc + j * nT + (i + 1) % nT; o.i.push(a, a + nT, b, b, a + nT, b + nT); }
    // đỉnh: mặt lớp lồi lõm nhẹ
    const v = goc + (J - 1) * nT, c0 = o.p.length / 3; let mx = 0, mz = 0; for (let i = 0; i < nT; i++) { mx += o.p[(v + i) * 3] / nT; mz += o.p[(v + i) * 3 + 2] / nT; } const yt = L.B[c.top];
    for (let i = 0; i < nT; i++) { const a = v + i; o.p.push(mx + (o.p[a * 3] - mx) * 0.62, yt + 0.010 * bam(i >> 1, 31 + c.i, s), mz + (o.p[a * 3 + 2] - mz) * 0.62); o.d.push(1.05, 1, 0.8); const b = v + (i + 1) % nT, p = c0 + i, q = c0 + (i + 1) % nT; o.i.push(a, p, b, b, p, q); }
    o.p.push(mx, yt + 0.012, mz); o.d.push(1.05, 1, 0.8); const t = o.p.length / 3 - 1; for (let i = 0; i < nT; i++) o.i.push(c0 + i, t, c0 + (i + 1) % nT);
    bac.push({ x: mx, y: yt, z: mz, r: Math.min(c.a * (ex[0] + ex[2]), c.b * (ex[1] + ex[3])) * 0.5, dinh: 1 });
  }
  const g = xong(o, 0.62); g.userData.bac = bac; return g;
}

/** Một khối đá góc cạnh. */
function khoi(o, { x = 0, y = 0, z = 0, R, yaw = 0, s, q }) {
  const P = [], th = bam(1, 1, s) * TAU, them = (a, n, d) => P.push([Math.cos(a) * Math.sqrt(1 - n * n), n, Math.sin(a) * Math.sqrt(1 - n * n), d]);
  for (const e of [0, Math.PI]) { them(th + e, 0.10 * (bam(e ? 2 : 3, 2, s) - 0.5), 0.70 + 0.22 * bam(e ? 2 : 3, 3, s)); them(th + e + 1.5708 + (bam(e ? 4 : 5, 2, s) - 0.5) * 0.4, 0.12 * (bam(e ? 4 : 5, 4, s) - 0.5), 0.70 + 0.22 * bam(e ? 4 : 5, 3, s)); }
  them(bam(6, 1, s) * TAU, 0.985, 0.62 + 0.20 * bam(6, 2, s)); them(0, -0.999, 0.8);
  for (let i = 0; i < 7; i++) them(bam(i, 7, s) * TAU, bam(i, 8, s) * 1.5 - 0.65, 0.78 + 0.18 * bam(i, 9, s));
  const F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]], cy = Math.cos(yaw), sy = Math.sin(yaw), rl = bam(9, 9, s);
  for (const [n, u, v] of F) {
    const g = o.p.length / 3;
    for (let j = 0; j <= q; j++) for (let i = 0; i <= q; i++) {
      const a = Math.tan((i / q - 0.5) * 1.5708), b = Math.tan((j / q - 0.5) * 1.5708); let dx = n[0] + u[0] * a + v[0] * b, dy = n[1] + u[1] * a + v[1] * b, dz = n[2] + u[2] * a + v[2] * b; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
      let r = 9; for (const p of P) { const t = dx * p[0] + dy * p[1] + dz * p[2]; if (t < 0.12) continue; const w = p[3] / t, h = Math.max(0.05 - Math.abs(r - w), 0) / 0.05; r = Math.min(r, w) - h * h * 0.0125; }
      r *= 1 + 0.030 * gn(dx * 2.3 + dy * 1.7 + s, dz * 2.3 - dy * 1.3, s); const X = dx * r * R[0], Y = dy * r * R[1], Z = dz * r * R[2];
      o.p.push(x + cy * X + sy * Z, y + Y, z - sy * X + cy * Z); o.d.push(kep(0.74 + 0.36 * (dy * 0.5 + 0.5), 0.5, 1.1), kep(0.5 + dy * 0.5, 0, 1), rl);
    }
    for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const a = g + j * (q + 1) + i, b = a + 1, c = a + q + 1, d = c + 1; o.i.push(a, b, c, b, d, c); }
  }
}
/** Cụm khối đơn vị: khối chính cỡ 1; trục +z là phía xuôi dốc. */
export function dungKhoi(k, gan) {
  const o = goi(), s = 301 + k * 53, q = gan ? 6 : 2, L = [
    [{ R: [1, 0.86, 0.80], y: 0.10 }, { x: -1.05, z: 0.10, y: -0.12, R: [0.66, 0.58, 0.60], yaw: 0.5 }, { x: 0.92, z: 0.34, y: -0.22, R: [0.58, 0.46, 0.52], yaw: -0.4 }, { x: 0.20, z: 0.86, y: -0.38, R: [0.52, 0.34, 0.44], yaw: 0.9 }, { x: -0.52, z: 0.96, y: -0.44, R: [0.30, 0.24, 0.28], yaw: 0.2 }],
    [{ R: [1.35, 0.62, 0.66], y: 0.06, yaw: 0.2 }, { x: 0.36, y: 0.52, z: -0.16, R: [0.72, 0.44, 0.52], yaw: -0.3 }, { x: -1.12, z: 0.34, y: -0.20, R: [0.50, 0.42, 0.46], yaw: 1.1 }, { x: 0.98, z: 0.58, y: -0.30, R: [0.40, 0.32, 0.38], yaw: 0.4 }],
    [{ R: [0.74, 1.20, 0.68], y: 0.20 }, { x: 0.82, z: -0.10, y: 0.0, R: [0.54, 0.84, 0.56], yaw: 0.6 }, { x: -0.76, z: 0.14, y: -0.10, R: [0.50, 0.66, 0.50], yaw: -0.7 }, { x: 0.30, z: 0.72, y: -0.40, R: [0.46, 0.30, 0.40], yaw: 0.3 }, { x: -0.36, z: 0.92, y: -0.46, R: [0.26, 0.20, 0.24], yaw: 1.4 }],
  ][k]; L.forEach((b, i) => { if (!gan && i > 3) return; khoi(o, { ...b, s: s + i * 7, q }); }); return xong(o, 0.55);
}

/** Số dạng cụm cột. */
export const SO_DANG = 4;
/** Vị trí cột: vành quanh hai núi bằng đỉnh, thành trong và ngoài vành thung lũng. Thuần số. */
export function chonCot(muc = 1) {
  const L = [], them = (g, i, a, r, R, cao, tu) => {
    const x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r; let lo = 1e9, hi = -1e9, doc = 9; for (let k = 0; k < 8; k++) { const b = k / 8 * TAU, h = T.heightAt(x + Math.cos(b) * R, z + Math.sin(b) * R); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    for (let k = 0; k < 4; k++) { const b = k / 4 * TAU + a; doc = Math.min(doc, T.slopeAt(x + Math.cos(b) * R * 0.9, z + Math.sin(b) * R * 0.9, 4)); } if (doc < 0.82) return; // chân cột lấn ra chỗ đi được thì bỏ
    const y0 = lo - 4, dinh = tu ? Math.min(tu, y0 + cao) : hi + cao; if (dinh - y0 < R * 1.6) return; L.push({ x, z, y0, R, H: dinh - y0, h: T.heightAt(x, z), gx: (T.heightAt(x + R, z) - T.heightAt(x - R, z)) / (2 * R), gz: (T.heightAt(x, z + R) - T.heightAt(x, z - R)) / (2 * R), yaw: bam(i, 71, g.x | 0) * TAU, v: Math.floor(bam(i, 72, g.x | 0) * SO_DANG), hi });
  };
  for (const g of T.REGIONS) {
    const s = (g.x * 7 + g.z) | 0;
    if (g.kind === 'peak') {
      const pad = T.peakPadH(g);
      for (const [r0, dr, n, R0, dR, t0, dt, k] of [[212, 9, 34, 17, 15, -0.20, 0.26, 1], [246, 12, 38, 12, 11, -0.42, 0.26, 2], [292, 20, 40, 8, 9, 0, 0, 3]]) for (let i = 0; i < n * muc; i++) {
        const a = (i + bam(i, 40 + k, s) * 0.85) / (n * muc) * TAU, R = R0 + dR * bam(i, 44 + k, s), r = r0 + dr * (bam(i, 48 + k, s) * 2 - 1); them(g, i + k * 100, a, r, R, k === 3 ? 22 + 70 * bam(i, 52, s) : 400, k === 3 ? 0 : pad * (1 + t0 + dt * bam(i, 56 + k, s)));
      }
    } else if (g.kind === 'valley') {
      for (const [r0, dr, n, R0, dR, c0, dc, k] of [[232, 18, 38, 10, 12, 30, 80, 1], [300, 26, 34, 12, 13, 24, 46, 2], [372, 26, 36, 17, 17, 10, 46, 5], [440, 30, 60, 15, 20, 12, 58, 3], [502, 24, 64, 14, 19, 10, 62, 6], [560, 26, 70, 11, 16, 8, 62, 4]]) for (let i = 0; i < n * muc; i++) {
        const a = (i + bam(i, 40 + k, s) * 0.85) / (n * muc) * TAU; them(g, i + k * 100, a, r0 + dr * (bam(i, 48 + k, s) * 2 - 1), R0 + dR * bam(i, 44 + k, s), c0 + dc * bam(i, 52 + k, s), 0);
      }
    }
  }
  return L;
}
/** Rừng trên sườn vách của khối núi thứ k (0–2): chân cột đá ngoài đời luôn lẫn trong tán cây; sườn trơ thì cột trông như treo lơ lửng. Thuần số. */
export function chonRung(k, cot, muc = 1) {
  const g = T.REGIONS.filter((r) => r.kind === 'peak' || r.kind === 'valley')[k]; if (!g) return null;
  const L = [], s = (g.x * 3 + g.z * 5) | 0, gan = cot.filter((c) => Math.hypot(c.x - g.x, c.z - g.z) < 900), [r0, r1, n] = g.kind === 'valley' ? [178, 650, 3600] : [228, 590, 1700];
  const LOAI = ['thongrung', 'thongrung', 'longnao', 'hoe', 'thongrung', 'keyaki', 'longnao', 'thongrung', 'thongrung', 'longnao', 'hoe', 'thongrung', 'keyaki', 'phong'], them = (x, z, i, cao) => {
    const h = T.heightAt(x, z); if (h < T.WATER + 3) return; const sl = T.slopeAt(x, z, 4); if (sl > 1.95) return; for (const c of gan) if (Math.hypot(c.x - x, c.z - z) < c.R * 0.92 && h < c.y0 + c.H * 0.95) return;
    const b = bam(i, 5, s), t = 0.80 + 0.26 * bam(i, 6, s); L.push({ kind: LOAI[Math.floor(bam(i, 7, s) * LOAI.length)], x, y: h - 0.5 - sl * 0.4, z, r: b, h: cao * (0.75 + 0.5 * bam(i, 8, s)), w: 0.9, kw: 1, lean: 0.08 * (b - 0.5), yaw: b * 19, tint: [t * (0.94 + 0.10 * bam(i, 9, s)), t, t * 0.90] });
  };
  for (let i = 0; i < n * muc; i++) { const r = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * bam(i, 1, s)), a = bam(i, 2, s) * TAU, x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r; if (bam(i, 3, s) < 0.30 + 0.70 * ss(-0.35, 0.35, gn(x / 75, z / 75, 5))) them(x, z, i, 14); }
  gan.forEach((c, i) => { if (c.R < 10) return; const q = Math.atan2(-c.gz, -c.gx); for (let e = 0; e < (muc < 1 ? 2 : 4); e++) { const a = q + (bam(i, 60 + e, s) - 0.5) * 2.4, r = c.R * (1.0 + 0.35 * bam(i, 64 + e, s)); them(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, 9000 + i * 7 + e, 13); } }); // chân cột phía xuôi dốc
  return L;
}
/** Cạnh một ô khối đá (m). */
export const O_ = 64;
/** Khối đá trong một ô 64 m: chỉ trên dốc quá 42°, mọc thành đám. Thuần số. */
export function chonKhoi(cx, cz, loai = () => false) {
  const L = []; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) {
    const s = 907, a = cx * 9 + i, b = cz * 9 + j, x = (cx + (i + bam(a, b, s)) / 9) * O_, z = (cz + (j + bam(b, a, s)) / 9) * O_, dam = gn(x / 41, z / 41, 5); if (bam(a, b, s + 1) > 0.13 + 0.42 * ss(-0.15, 0.55, dam)) continue;
    const e = 2.5, h = T.heightAt(x, z), gx = (T.heightAt(x + e, z) - T.heightAt(x - e, z)) / (2 * e), gz = (T.heightAt(x, z + e) - T.heightAt(x, z - e)) / (2 * e), sl = Math.hypot(gx, gz); if (sl < 0.92 || h < T.WATER + 1.5) continue;
    const c = 1.5 + 5.2 * Math.pow(bam(a, b, s + 2), 2.2) + 3.6 * ss(1.1, 2.4, sl) * bam(a, b, s + 3), tx = -gz / sl, tz = gx / sl; // dọc theo đường đồng mức
    if (Math.min(T.slopeAt(x + tx * c * 1.3, z + tz * c * 1.3, 2), T.slopeAt(x - tx * c * 1.3, z - tz * c * 1.3, 2), T.slopeAt(x - gx / sl * c, z - gz / sl * c, 2)) < 0.84 || loai(x, z)) continue;
    L.push({ x, z, y: h - c * 0.20, c, h, gx, gz, yaw: Math.atan2(-gx, -gz) + (bam(a, b, s + 4) - 0.5) * 0.9, nx: -gx, nz: -gz, v: Math.floor(bam(a, b, s + 5) * 3), k: bam(a, b, s + 6) });
  }
  { // mỏm đá trên đỉnh nhọn: lưới đất 3–8 m vẽ đỉnh gờ thành kim tự tháp, ngoài đời đỉnh nhọn thế nào cũng lộ đá
    const b = 8, n = O_ / b, H = (i, j) => T.heightAt(cx * O_ + i * b, cz * O_ + j * b); let m = -1e9, mi = 0, mj = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const h = H(i, j); if (h > m) { m = h; mi = i; mj = j; } }
    let x = cx * O_ + mi * b, z = cz * O_ + mj * b; for (const e of [4, 2, 1]) for (let k = 0; k < 8; k++) { const X = x + Math.cos(k * 0.7854) * e, Z = z + Math.sin(k * 0.7854) * e, h = T.heightAt(X, Z); if (h > m) { m = h; x = X; z = Z; } }
    let roi = 0, it = 1e9; for (let k = 0; k < 8; k++) { const d = m - T.heightAt(x + Math.cos(k * 0.7854) * 9, z + Math.sin(k * 0.7854) * 9); roi += d / 8; it = Math.min(it, d); }
    if (it > 1.0 && roi > 4.2 && m > T.WATER + 12 && !loai(x, z)) { const r = bam(cx, cz, 911), R = Math.min(4.4, 1.5 + roi * 0.17 + 1.0 * r), y0 = m - 1.4 * R * roi / 9 * 1.25 - 2; L.push({ x, z, y0, R, H: m + 0.5 + roi * 0.14 + 1.9 * bam(cz, cx, 913) - y0, h: m - roi * R / 9 * 0.8, gx: 0, gz: 0, yaw: r * TAU, v: Math.floor(bam(cx, cz, 917) * SO_DANG), dinh: 1 }); } // cụm phiến nhỏ cắm sâu dưới đất (bản đầu là khối tròn to: thành nấm đá đội đầu)
  }
  return L;
}
