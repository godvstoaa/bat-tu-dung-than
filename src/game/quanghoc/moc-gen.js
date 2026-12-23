// ============================================================================
//  QUANG HỌC › MỘC (1/2) — SINH CÂY BẰNG CODE: khung cành, thân, thẻ lá, kết cấu lá / vỏ. 0 byte tải.
//
//  Khung cành: chiếm không gian (Runions 2007) — điểm hút rải trong các thuỳ tán, cành tự vươn tới chỗ có ánh sáng.
//  Bề dày cành: da Vinci — lũy thừa bề dày cành mẹ bằng tổng lũy thừa các cành con.
//  Lá: thẻ «nhánh nhỏ» 12–20 lá vẽ bằng canvas; pháp tuyến theo thuỳ tán (khối mềm), che khuất tính trên lưới mật độ 3D
//  (trong tán tối, ngoài sáng) — đó là phần mà model quét đặc 49.000 tam giác không có.
//  Mọi hình chuẩn hoá: gốc (0,0,0), cao 1.
//  Thuần số, không dùng three: chạy trong Worker (moc-tho.js), trong Node (bài kiểm) và ở luồng chính khi trình duyệt không cho Worker.
// ============================================================================

const TAU = Math.PI * 2, { sin, cos, abs, min, max, sqrt, hypot, pow, exp, floor, round } = Math;
export const rngOf = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const lerp = (a, b, t) => a + (b - a) * t, sat = (x) => min(1, max(0, x)), ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// -------------------------------------------------------------------------------------------------- bảng loài
// form: dáng tán · w: rộng / cao · yb: chân tán · fork: chỗ chẻ thân · base: bán kính gốc (× cao) · leaf / bark: kiểu lá / vỏ
// card: cỡ thẻ (× cao) · n: số thẻ bản gần · col: [sắc, bão hoà %, sáng %] theo mùa xuân · hạ · thu · đông
export const KIND = {
  longnao: { form: 'dome', w: 0.96, yb: 0.27, fork: 0.20, base: 0.030, leaf: 'oval', bark: 'nut', card: 0.088, n: 1900, lobes: 10, col: [[92, 40, 36], [100, 36, 31], [88, 36, 33], [98, 32, 31]] },
  hoe: { form: 'dome', w: 0.92, yb: 0.30, fork: 0.24, base: 0.030, leaf: 'pinnate', bark: 'nut', card: 0.092, n: 1800, lobes: 9, col: [[86, 46, 38], [94, 42, 33], [62, 52, 40], [74, 34, 35]] },
  keyaki: { form: 'vase', w: 0.86, yb: 0.34, fork: 0.24, base: 0.028, leaf: 'oval', bark: 'bach', card: 0.080, n: 1900, lobes: 9, col: [[84, 48, 39], [92, 42, 33], [30, 62, 42], [36, 44, 38]] },
  phong: { form: 'dome', w: 1.02, yb: 0.27, fork: 0.18, base: 0.026, leaf: 'maple', bark: 'bach', card: 0.105, n: 1500, lobes: 9, col: [[82, 46, 38], [96, 38, 32], [10, 70, 40], [6, 66, 36]] },
  bachqua: { form: 'cone', w: 0.62, yb: 0.20, fork: 0.72, base: 0.026, leaf: 'fan', bark: 'nut', card: 0.085, n: 1700, lobes: 12, col: [[76, 50, 42], [90, 44, 35], [47, 82, 50], [45, 76, 49]] },
  xoai: { form: 'dome', w: 0.88, yb: 0.22, fork: 0.18, base: 0.032, leaf: 'lance', bark: 'nut', card: 0.105, n: 1700, lobes: 9, col: [[96, 38, 34], [104, 38, 29], [98, 36, 30], [102, 34, 29]] },
  da: { form: 'umbrella', w: 1.28, yb: 0.42, fork: 0.22, base: 0.052, leaf: 'oval', bark: 'bach', card: 0.092, n: 2100, lobes: 14, roots: 16, col: [[96, 38, 33], [104, 36, 29], [98, 34, 30], [102, 32, 29]] },
  muamy: { form: 'umbrella', w: 1.42, yb: 0.52, fork: 0.26, base: 0.036, leaf: 'pinnate', bark: 'nut', card: 0.090, n: 2000, lobes: 14, col: [[92, 42, 34], [98, 40, 31], [90, 38, 32], [96, 36, 31]] },
  sakura: { form: 'umbrella', w: 1.18, yb: 0.36, fork: 0.20, base: 0.034, leaf: 'blossom', bark: 'dao', card: 0.110, n: 1500, lobes: 11, col: [[344, 62, 84], [100, 40, 34], [22, 58, 40], [344, 62, 84]] },
  lieutang: { form: 'weep', w: 1.02, yb: 0.30, fork: 0.26, base: 0.036, leaf: 'willow', bark: 'nut', card: 0.120, n: 1700, lobes: 9, col: [[74, 50, 42], [84, 46, 35], [58, 52, 42], [68, 36, 38]] },
  duonglhasa: { form: 'column', w: 0.34, yb: 0.10, fork: 0.9, base: 0.018, leaf: 'round', bark: 'bach', card: 0.066, n: 1600, lobes: 12, col: [[82, 46, 40], [92, 40, 35], [48, 70, 46], [52, 46, 42]] },
  tanbi: { form: 'dome', w: 0.66, yb: 0.24, fork: 0.42, base: 0.024, leaf: 'pinnate', bark: 'nut', card: 0.078, n: 1700, lobes: 12, col: [[90, 44, 37], [98, 40, 32], [54, 60, 42], [70, 34, 35]] },
  degai: { form: 'dome', w: 0.70, yb: 0.22, fork: 0.40, base: 0.025, leaf: 'oval', bark: 'nut', card: 0.080, n: 1700, lobes: 12, col: [[88, 46, 37], [96, 42, 31], [32, 58, 40], [38, 40, 36]] },
  doan: { form: 'cone', w: 0.64, yb: 0.18, fork: 0.60, base: 0.024, leaf: 'round', bark: 'nut', card: 0.076, n: 1700, lobes: 12, col: [[86, 48, 38], [96, 42, 32], [50, 64, 44], [56, 40, 38]] },
  buxu: { form: 'column', w: 0.46, yb: 0.05, fork: 0.92, base: 0.030, leaf: 'spray', bark: 'dao', card: 0.090, n: 1700, lobes: 14, col: [[104, 30, 35], [108, 30, 32], [102, 27, 32], [104, 25, 31]] },
  bachy: { form: 'column', w: 0.17, yb: 0.04, fork: 0.94, base: 0.018, leaf: 'spray', bark: 'dao', card: 0.050, n: 1700, lobes: 14, col: [[108, 30, 32], [112, 30, 30], [106, 27, 30], [108, 25, 29]] },
  kuromatsu: { form: 'cloud', w: 0.96, yb: 0.36, fork: 0.96, base: 0.036, leaf: 'needle', bark: 'thong', card: 0.110, n: 1500, lobes: 11, lean: 0.20, col: [[98, 36, 38], [104, 34, 35], [96, 31, 35], [98, 28, 33]] },
  thongcn: { form: 'cloud', w: 0.98, yb: 0.42, fork: 0.97, base: 0.032, leaf: 'needle', bark: 'thong', card: 0.100, n: 1600, lobes: 12, lean: 0.12, col: [[98, 38, 39], [104, 36, 36], [96, 32, 36], [98, 30, 34]] },
  dua: { form: 'palm', w: 0.56, yb: 0.55, base: 0.0165, leaf: 'frond', bark: 'dua', card: 0.30, n: 26, lobes: 0, lean: 0.13, col: [[82, 40, 35], [86, 40, 32], [78, 42, 34], [84, 36, 32]] },
  tre: { form: 'tre', w: 0.50, yb: 0.30, base: 0.0052, leaf: 'tre', bark: 'tre', card: 0.120, n: 14, lobes: 0, col: [[88, 42, 39], [94, 40, 35], [84, 40, 37], [84, 36, 36]] },
  dai: { form: 'umbrella', w: 1.22, yb: 0.36, fork: 0.15, base: 0.036, leaf: 'dai', bark: 'bach', card: 0.150, n: 900, lobes: 12, col: [[96, 40, 35], [100, 38, 31], [92, 38, 34], [98, 34, 31]] },
  thongrung: { form: 'cloud', w: 0.56, yb: 0.30, fork: 0.98, base: 0.022, leaf: 'needle', bark: 'thong', card: 0.092, n: 1300, lobes: 13, lean: 0.06, col: [[100, 35, 37], [106, 33, 34], [98, 30, 34], [100, 27, 32]] },
  thuytung: { form: 'dome', w: 0.94, yb: 0.10, fork: 0.34, base: 0.050, leaf: 'spray', bark: 'dao', card: 0.092, n: 2000, lobes: 12, col: [[122, 27, 25], [126, 27, 22], [118, 25, 23], [122, 23, 21]] },
  thongba: { form: 'cloud', w: 0.46, yb: 0.50, fork: 0.98, base: 0.020, leaf: 'needle', bark: 'thong', card: 0.090, n: 1300, lobes: 11, lean: 0.04, col: [[94, 36, 40], [100, 34, 36], [92, 31, 37], [98, 28, 34]] },
  ashoka: { form: 'column', w: 0.18, yb: 0.06, fork: 0.94, base: 0.018, leaf: 'lance', bark: 'bach', card: 0.072, n: 1700, lobes: 14, col: [[104, 44, 31], [110, 42, 27], [98, 46, 35], [106, 38, 27]] },
};
/** model cũ (tên m trong flora-spec) → loài Mộc; loài vắng mặt (cây xén, cam chậu) giữ model cũ */
export const OF_MODEL = { dua: 'dua', dai: 'dai', tre: 'tre', soi: 'longnao', hoe: 'hoe', keyaki: 'keyaki', phong: 'phong', bachqua: 'bachqua', xoai: 'xoai', da: 'da', muamy: 'muamy', sakura: 'sakura', lieutang: 'lieutang', duonglhasa: 'duonglhasa', tanbi: 'tanbi', degai: 'degai', doan: 'doan', buxu: 'buxu', bachy: 'bachy', kuromatsu: 'kuromatsu', thongcn: 'thongcn' };

// ------------------------------------------------------------------------------------------- thuỳ tán theo dáng
function lobesOf(K, r) {
  const L = [], W = K.w / 2, n = K.lobes, add = (x, y, z, rx, ry) => L.push({ x, y, z, rx, ry: min(ry, 0.995 - y > 0 ? max(ry * 0.6, min(ry, 1.0 - y)) : ry), k: rx * rx });
  const a0 = r() * TAU;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, a = a0 + i * 2.39996 + (r() - 0.5) * 0.7, j = 0.85 + r() * 0.3;
    if (K.form === 'dome') { const y = lerp(K.yb + 0.10, 0.86, pow(t, 0.8)), e = W * sqrt(max(0.05, 1 - pow((y - K.yb - 0.16) / (1.02 - K.yb - 0.16), 2))), R = W * 0.44 * j * (1 - 0.28 * t); add(cos(a) * max(0, e - R * 0.72), y, sin(a) * max(0, e - R * 0.72), R, R * 0.74); }
    else if (K.form === 'vase') { const y = lerp(K.yb + 0.16, 0.88, pow(t, 0.75)), e = W * lerp(0.55, 1, ss(K.yb, 0.72, y)) * (y > 0.8 ? 0.72 : 1), R = W * 0.42 * j; add(cos(a) * max(0, e - R * 0.7), y, sin(a) * max(0, e - R * 0.7), R, R * 0.72); }
    else if (K.form === 'umbrella') { const y = lerp(K.yb + 0.10, 0.88, pow(t, 0.62)) + (r() - 0.5) * 0.04, e = W * sqrt(max(0.04, 1 - pow((y - K.yb - 0.12) / (1.04 - K.yb - 0.12), 2))), R = W * 0.36 * j; add(cos(a) * max(0, e - R * 0.6), y, sin(a) * max(0, e - R * 0.6), R, R * 0.50); }
    else if (K.form === 'cone') { const y = lerp(K.yb + 0.07, 0.90, t), e = W * lerp(1, 0.16, pow((y - K.yb) / (1 - K.yb), 1.25)), R = max(0.055, e * 0.62 * j); add(cos(a) * max(0, e - R * 0.7), y, sin(a) * max(0, e - R * 0.7), R, R * 0.85); }
    else if (K.form === 'column') { const y = lerp(K.yb + 0.08, 0.93, t), e = W * pow(sin(min(1, 0.16 + t * 0.92) * Math.PI), 0.42), R = max(0.03, e * 0.80 * j); add(cos(a) * e * 0.28, y, sin(a) * e * 0.28, R, max(0.075, R * 1.1)); }
    else if (K.form === 'weep') { const y = lerp(0.56, 0.90, pow(t, 0.7)), e = W * 0.66 * sqrt(max(0.05, 1 - pow((y - 0.6) / 0.46, 2))), R = W * 0.36 * j; add(cos(a) * max(0, e - R * 0.4), y, sin(a) * max(0, e - R * 0.4), R, R * 0.55); }
    else { const y = lerp(K.yb + 0.03, 0.93, pow(t, 0.85)), e = W * lerp(1, 0.22, pow(t, 1.35)), R = max(0.075, (0.34 * W + 0.04) * j * (1 - 0.3 * t)); add(cos(a) * max(0, e - R * 0.75) * (i === n - 1 ? 0.1 : 1), y, sin(a) * max(0, e - R * 0.75) * (i === n - 1 ? 0.1 : 1), R, R * 0.34); }
  }
  return L;
}

// ------------------------------------------------------------------------------------------- khung cành
function skeleton(K, r, lobes) {
  const X = [], Y = [], Z = [], par = [], kids = [], node = (x, y, z, p) => { X.push(x); Y.push(y); Z.push(z); par.push(p); kids.push([]); if (p >= 0) kids[p].push(X.length - 1); return X.length - 1; };
  const step = 0.030, la = r() * TAU, lean = (K.lean || 0.05) * (0.7 + r() * 0.6), cloud = K.form === 'cloud', axis = K.fork > 0.55;
  const top = axis ? min(0.93, K.fork) : K.fork, nT = max(4, round(top / step)); let p = -1;
  for (let i = 0; i <= nT; i++) { // thân chính: hơi nghiêng, uốn; tùng uốn chữ S
    const t = i / nT, h = t * top, b = cloud ? sin(t * 4.4 + la) * lean * 0.42 * sqrt(t) : sin(t * 3 + la) * 0.010; p = node(cos(la) * (lean * t * t * 0.6 + b), h, sin(la) * (lean * t * t * 0.6 + b * 0.8), p);
  }
  if (cloud) for (const l of lobes) { const h = l.y, i = min(nT, round((h / top) * nT)); l.x += X[i]; l.z += Z[i]; }
  // điểm hút
  const kSum = lobes.reduce((a, l) => a + l.k, 0), N = 460, px = [], py = [], pz = [];
  for (const l of lobes) for (let i = 0, n = max(10, round(N * l.k / kSum)); i < n; i++) { const u = r() * 2 - 1, a = r() * TAU, q = sqrt(1 - u * u), d = pow(r(), 0.42); px.push(l.x + cos(a) * q * l.rx * d); py.push(l.y + u * l.ry * d); pz.push(l.z + sin(a) * q * l.rx * d); }
  const M = px.length, nd = new Float32Array(M).fill(1e9), ni = new Int32Array(M).fill(-1), dead = new Uint8Array(M), look = (from) => { for (let q = 0; q < M; q++) { if (dead[q]) continue; for (let i = from; i < X.length; i++) { const d = hypot(px[q] - X[i], py[q] - Y[i], pz[q] - Z[i]); if (d < nd[q]) { nd[q] = d; ni[q] = i; } } if (nd[q] < 0.036) dead[q] = 1; } };
  // dáng trục: nhánh chỉ mọc từ đoạn có tán
  const y0 = axis ? K.yb * 0.75 : top * 0.9; { let i0 = 0; while (i0 < X.length - 1 && Y[i0] < y0) i0++; look(i0); }
  for (let it = 0; it < 70 && X.length < 1250; it++) {
    const acc = new Map(); for (let q = 0; q < M; q++) { if (dead[q]) continue; const i = ni[q], d = nd[q] || 1e-4; let a = acc.get(i); if (!a) acc.set(i, (a = [0, 0, 0])); a[0] += (px[q] - X[i]) / d; a[1] += (py[q] - Y[i]) / d; a[2] += (pz[q] - Z[i]) / d; }
    if (!acc.size) break; const from = X.length; let grew = 0;
    for (const [i, a] of acc) {
      if (kids[i].length > 3) { for (let q = 0; q < M; q++) if (ni[q] === i && !dead[q] && nd[q] < step * 1.6) dead[q] = 1; if (kids[i].length > 5) continue; }
      let dx = a[0], dy = a[1], dz = a[2]; let l = hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; const pi = par[i]; if (pi >= 0) { dx += (X[i] - X[pi]) / step * 0.38; dy += (Y[i] - Y[pi]) / step * 0.38; dz += (Z[i] - Z[pi]) / step * 0.38; }
      dx += (r() - 0.5) * 0.36; dy += (r() - 0.5) * 0.30 + (cloud ? -0.05 : 0.10); dz += (r() - 0.5) * 0.36; l = hypot(dx, dy, dz) || 1; const x = X[i] + dx / l * step, y = min(0.99, Y[i] + dy / l * step), z = Z[i] + dz / l * step;
      if (kids[i].some((k) => hypot(X[k] - x, Y[k] - y, Z[k] - z) < step * 0.35)) continue; node(x, y, z, i); grew++;
    }
    if (!grew) break; look(from);
  }
  // bề dày: da Vinci (mũ 2,3)
  const n = X.length, R = new Float32Array(n), E = 2.3, tip = 0.0011; for (let i = n - 1; i >= 0; i--) { if (!kids[i].length) R[i] = tip; else { let s = 0; for (const k of kids[i]) s += pow(R[k], E); R[i] = pow(s, 1 / E); } }
  const k0 = (K.base - tip) / max(1e-6, R[0] - tip); for (let i = 0; i < n; i++) R[i] = tip + (R[i] - tip) * k0;
  return { X, Y, Z, par, kids, R, n };
}

// ------------------------------------------------------------------------------------------- dựng lưới
class Mesh {
  constructor() { this.p = []; this.n = []; this.u = []; this.m = []; this.b = []; this.i = []; }
  v(x, y, z, nx, ny, nz, u, v, kind, ph, ao, hue, bu, bv) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.m.push(kind, ph, ao, hue); this.b.push(bu, bv); return this.p.length / 3 - 1; }
  /** Mảng số thô + khung bao [x0 y0 z0 x1 y1 z1] + bán kính cầu quanh tâm khung */
  geo() {
    const P = new Float32Array(this.p), o = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { const k = i % 3, v = P[i]; if (v < o[k]) o[k] = v; if (v > o[k + 3]) o[k + 3] = v; }
    const cx = (o[0] + o[3]) / 2, cy = (o[1] + o[4]) / 2, cz = (o[2] + o[5]) / 2; let R = 0; for (let i = 0; i < P.length; i += 3) R = max(R, (P[i] - cx) ** 2 + (P[i + 1] - cy) ** 2 + (P[i + 2] - cz) ** 2);
    return { p: P, n: new Float32Array(this.n), u: new Float32Array(this.u), m: new Float32Array(this.m), b: new Float32Array(this.b), i: P.length / 3 > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), box: o, cau: sqrt(R) };
  }
}
/** Mảng số thô → THREE.BufferGeometry */
export function thanhLuoi(THREE, a) {
  const g = new THREE.BufferGeometry(), f = (v, k) => new THREE.BufferAttribute(v, k), [x0, y0, z0, x1, y1, z1] = a.box; g.setAttribute('position', f(a.p, 3)); g.setAttribute('normal', f(a.n, 3)); g.setAttribute('uv', f(a.u, 2)); g.setAttribute('aM', f(a.m, 4)); g.setAttribute('aB', f(a.b, 2)); g.setIndex(f(a.i, 1));
  g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), a.cau); return g;
}
const OPAQUE = 0.004; // góc ảnh lá luôn đặc: đỉnh của vỏ trỏ vào đó để lượt đổ bóng (chỉ đọc alpha của ảnh lá) không đục thủng thân
function barkTubes(B, S, minR, detail) {
  const { X, Y, Z, par, kids, R } = S, stack = [[0, -1]];
  while (stack.length) {
    const [s, from] = stack.pop(), ch = from >= 0 ? [from] : []; let i = s;
    for (;;) { ch.push(i); let best = -1; for (const k of kids[i]) if (R[k] >= minR && (best < 0 || R[k] > R[best])) best = k; for (const k of kids[i]) if (k !== best && R[k] >= minR) stack.push([k, i]); if (best < 0) break; i = best; }
    if (ch.length < 2) continue;
    const r0 = R[s], sides = r0 > 0.013 ? (detail ? 10 : 7) : r0 > 0.006 ? (detail ? 7 : 5) : r0 > 0.0028 ? 5 : 3;
    let ux = 1, uy = 0, uz = 0, len = 0, prev = null; const rep = max(1, round(r0 / 0.009));
    for (let q = 0; q < ch.length; q++) {
      const a = ch[max(0, q - 1)], b = ch[min(ch.length - 1, q + 1)], c = ch[q]; let tx = X[b] - X[a], ty = Y[b] - Y[a], tz = Z[b] - Z[a], l = hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      if (q) len += hypot(X[c] - X[ch[q - 1]], Y[c] - Y[ch[q - 1]], Z[c] - Z[ch[q - 1]]); const d = ux * tx + uy * ty + uz * tz; ux -= tx * d; uy -= ty * d; uz -= tz * d; l = hypot(ux, uy, uz); if (l < 0.05) { ux = abs(ty) > 0.9 ? 1 : 0; uy = 0; uz = abs(ty) > 0.9 ? 0 : 1; const e = ux * tx + uz * tz; ux -= tx * e; uy -= ty * e; uz -= tz * e; l = hypot(ux, uy, uz) || 1; } ux /= l; uy /= l; uz /= l;
      const wx = ty * uz - tz * uy, wy = tz * ux - tx * uz, wz = tx * uy - ty * ux; let rad = q === 0 && from >= 0 ? min(R[c], R[s] * 1.35) : R[c]; if (q === ch.length - 1) rad *= 0.5;
      const flare = s === 0 ? 1 + 0.95 * exp(-Y[c] / 0.026) : 1, row = [];
      for (let k = 0; k <= sides; k++) { const an = k / sides * TAU, lob = s === 0 ? 1 + 0.10 * sin(an * 3 + 1.3) + 0.22 * exp(-Y[c] / 0.03) * sin(an * 5 + 0.4) : 1, ca = cos(an), sa = sin(an), nx = ux * ca + wx * sa, ny = uy * ca + wy * sa, nz = uz * ca + wz * sa, rr = rad * flare * lob; row.push(B.v(X[c] + nx * rr, Y[c] + ny * rr - (s === 0 && q === 0 ? 0.012 : 0), Z[c] + nz * rr, nx, ny, nz, OPAQUE, OPAQUE, 0, 0, lerp(0.55, 1, ss(0, 0.05, Y[c])), 0, k / sides * rep, len / 0.11)); }
      if (prev) for (let k = 0; k < sides; k++) B.i.push(prev[k], row[k], prev[k + 1], prev[k + 1], row[k], row[k + 1]); prev = row;
    }
  }
}
/** Rải thẻ lá: vị trí ở cành nhỏ, hướng vươn ra ngoài; trả mảng thẻ đã tính che khuất. */
function scatter(K, S, lobes, r) {
  const { X, Y, Z, par, kids, R, n } = S, twig = []; const rT = K.form === 'cloud' ? 0.0034 : 0.0040, yMin = K.form === 'column' ? K.yb : K.yb * 0.92;
  for (let i = 1; i < n; i++) if (R[i] < rT && Y[i] > yMin) twig.push(i); if (!twig.length) for (let i = 1; i < n; i++) if (!kids[i].length) twig.push(i);
  const C = [], s0 = K.card, weep = K.form === 'weep', cloud = K.form === 'cloud'; const lobeAt = (x, y, z) => { let b = null, bd = 1e9; for (const l of lobes) { const d = hypot((x - l.x) / l.rx, (y - l.y) / l.ry, (z - l.z) / l.rx); if (d < bd) { bd = d; b = l; } } return [b, bd]; };
  for (let q = 0; q < K.n; q++) {
    const i = twig[(q * 7919 + floor(r() * 7)) % twig.length], p = par[i], s = s0 * (0.72 + r() * 0.56) * (kids[i].length ? 1 : 1.08);
    let bx = X[i] - X[p], by = Y[i] - Y[p], bz = Z[i] - Z[p], l = hypot(bx, by, bz) || 1; const x = X[i] + (r() - 0.5) * s * 0.9, y = Y[i] + (r() - 0.5) * s * (cloud ? 0.35 : 0.7), z = Z[i] + (r() - 0.5) * s * 0.9, [L] = lobeAt(x, y, z);
    let ox = x - L.x, oy = (y - L.y) * (cloud ? 2.2 : 1.2) + 0.02, oz = z - L.z; const ol = hypot(ox, oy, oz) || 1; ox /= ol; oy /= ol; oz /= ol;
    if (weep) { // tơ liễu: chuỗi thẻ rủ xuống từ đầu cành
      if (q % 5) continue; const drop = (0.20 + r() * 0.42) * min(1, (Y[i] - 0.10) / 0.5), m = max(2, round(drop / (s * 0.66))), a = r() * TAU, hx = X[i] + ox * 0.03, hz = Z[i] + oz * 0.03;
      for (let j = 0; j < m; j++) { const t = j / m, w = 0.02 + 0.05 * t; C.push({ x: hx + ox * w, y: Y[i] - drop * t, z: hz + oz * w, dx: ox * 0.12, dy: -1, dz: oz * 0.12, nx: cos(a + j * 0.5), ny: 0.05, nz: sin(a + j * 0.5), s: s * (1 - 0.2 * t), ox, oy: 0.25, oz, L, sway: 0.4 + t, ph: (q * 0.137) % 1 }); }
      continue;
    }
    let dx = bx / l * 0.55 + ox * 0.75 + (r() - 0.5) * 0.9, dy = by / l * 0.4 + oy * 0.55 + (r() - 0.5) * 0.7 + (cloud ? 0.30 : 0.05), dz = bz / l * 0.55 + oz * 0.75 + (r() - 0.5) * 0.9; l = hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    // mặt lá quay về phía ngoài + lên trên, có nhiễu để tán không thành vỏ
    let nx = ox * 0.6 + (r() - 0.5) * 1.3, ny = oy * 0.5 + 0.55 + (r() - 0.5) * 1.0, nz = oz * 0.6 + (r() - 0.5) * 1.3; const d = nx * dx + ny * dy + nz * dz; nx -= dx * d; ny -= dy * d; nz -= dz * d; l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    C.push({ x, y, z, dx, dy, dz, nx, ny, nz, s, ox, oy, oz, L, sway: 0.35, ph: (q * 0.618034) % 1 });
  }
  return veil(C, K, r);
}
/** che khuất: tích phân mật độ lá theo 5 hướng lên trời trên lưới 28³ */
function veil(C, K, r) {
  const G = 28, W = max(0.35, K.w * 0.62), gd = new Float32Array(G * G * G), cell = (x, y, z) => { const a = floor((x / W * 0.5 + 0.5) * G), b = floor(y * G), c = floor((z / W * 0.5 + 0.5) * G); return a < 0 || b < 0 || c < 0 || a >= G || b >= G || c >= G ? -1 : a + G * (b + G * c); };
  for (const c of C) { const k = cell(c.x + c.dx * c.s * 0.4, c.y + c.dy * c.s * 0.4, c.z + c.dz * c.s * 0.4); if (k >= 0) gd[k] += c.s * c.s; }
  const cv = (2 * W / G) * (2 * W / G), dirs = [[0, 1, 0], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7]];
  for (const c of C) { let ao = 0; const x = c.x + c.dx * c.s * 0.4, y = c.y + c.dy * c.s * 0.4, z = c.z + c.dz * c.s * 0.4; for (const [a, b, e] of dirs) { let s = 0; for (let t = 1; t <= 9; t++) { const k = cell(x + a * t * 0.036, y + b * t * 0.036, z + e * t * 0.036); if (k >= 0) s += gd[k]; } ao += exp(-s / cv * 0.30); } c.ao = 0.22 + 0.78 * ao / 5; c.hue = r() * 2 - 1 + (c.L.h ??= (r() - 0.5) * 1.2); }
  return C;
}
function leafCards(B, C, stride, scale) {
  for (let q = 0; q < C.length; q += stride) {
    const c = C[q], s = c.s * scale, h = s * 0.5, cx = c.dy * c.nz - c.dz * c.ny, cy = c.dz * c.nx - c.dx * c.nz, cz = c.dx * c.ny - c.dy * c.nx, cell = q % 4, u0 = (cell & 1) * 0.5, v0 = (cell >> 1) * 0.5, e = 0.006, id = [];
    for (let k = 0; k < 4; k++) {
      const a = k === 0 || k === 3 ? -1 : 1, t = k < 2 ? 0 : 1, sag = t * s * 0.13, lift = (a > 0 ? 1 : -1) * 0; const x = c.x + cx * a * h + c.dx * (t * s - s * 0.10) + c.nx * lift, y = c.y + cy * a * h + c.dy * (t * s - s * 0.10) - sag, z = c.z + cz * a * h + c.dz * (t * s - s * 0.10);
      // pháp tuyến: khối thuỳ tán là chính, mặt thẻ là phụ
      let nx = c.ox * 0.95 + (x - c.L.x) / c.L.rx * 0.45 + c.nx * 0.34, ny = c.oy * 0.95 + (y - c.L.y) / c.L.ry * 0.40 + c.ny * 0.34 + 0.30, nz = c.oz * 0.95 + (z - c.L.z) / c.L.rx * 0.45 + c.nz * 0.34; const l = hypot(nx, ny, nz) || 1;
      id.push(B.v(x, y, z, nx / l, ny / l, nz / l, u0 + (a > 0 ? 0.5 - e : e), v0 + (t ? 0.5 - e : e), 1, c.ph, c.ao, sat(c.hue * 0.33 + 0.5), t * c.sway * 2, 0));
    }
    B.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
  }
}
/** Rễ khí của cây đa: dây mảnh buông từ cành ngang xuống gần đất. */
function aerialRoots(B, K, S, r) {
  const { X, Y, Z, R, n } = S, c = []; for (let i = 0; i < n; i++) if (R[i] > 0.0045 && R[i] < 0.016 && Y[i] > K.yb * 0.9 && hypot(X[i], Z[i]) > 0.10) c.push(i);
  for (let q = 0; q < K.roots && c.length; q++) { const i = c[floor(r() * c.length)], end = r() < 0.45 ? 0 : 0.10 + r() * 0.16, F = { X: [], Y: [], Z: [], par: [], kids: [], R: [] }, m = 7, a = r() * TAU; for (let k = 0; k <= m; k++) { const t = k / m; F.X.push(X[i] + cos(a) * 0.012 * sin(t * 5)); F.Y.push(lerp(Y[i], end, t)); F.Z.push(Z[i] + sin(a) * 0.012 * sin(t * 4)); F.R.push(lerp(0.0030, end ? 0.0012 : 0.0036, t)); F.kids.push(k < m ? [k + 1] : []); } F.R[0] = 0.0031; barkTubes(B, F, 0.0001, false); }
}
/** Bụi tre: 14 thân có đốt, gốc chụm, ngọn trĩu cong ra ngoài; cành lá mảnh mọc từ đốt giữa trở lên. */
function growBamboo(K, r, lite) {
  const nC = lite ? 8 : K.n, culms = [], C = [], out = {};
  for (let i = 0; i < nC; i++) {
    const a = i * 2.39996 + r() * 0.5, d = 0.052 * sqrt((i + 0.4) / nC), h = lerp(1, 0.66, pow(i / nC, 0.8)) * (0.92 + r() * 0.08), lean = 0.10 + 0.20 * (i / nC) + r() * 0.07, N = 12, S = { X: [], Y: [], Z: [], par: [], kids: [], R: [], n: N + 1 }, ca = cos(a), sa = sin(a), L = { x: ca * (d + lean * 0.45), y: h * 0.70, z: sa * (d + lean * 0.45), rx: 0.17, ry: 0.34, h: (r() - 0.5) * 1.1 };
    for (let j = 0; j <= N; j++) { const t = j / N, b = d + lean * (0.22 * t + 0.78 * pow(t, 2.6)), nod = 0.10 * h * pow(max(0, t - 0.72) / 0.28, 2) * (0.6 + lean * 2); S.X.push(ca * b); S.Y.push(h * t - nod); S.Z.push(sa * b); S.par.push(j - 1); S.kids.push(j < N ? [j + 1] : []); S.R.push(lerp(K.base * (0.8 + r() * 0.1), 0.0011, pow(t, 1.25))); }
    culms.push(S);
    for (let j = 0, m = 34; j < m; j++) { // lá: đốt từ 30 % chiều cao, dày dần lên ngọn
      const t = 0.30 + 0.70 * pow((j + r()) / m, 0.72), q = min(N - 1, floor(t * N)), f = t * N - q, x = lerp(S.X[q], S.X[q + 1], f), y = lerp(S.Y[q], S.Y[q + 1], f), z = lerp(S.Z[q], S.Z[q + 1], f), b = j * 2.39996 + a + r() * 0.6, s = K.card * (0.72 + r() * 0.5) * lerp(0.86, 1.08, t), dy = -0.10 - r() * 0.55 + (t > 0.9 ? -0.3 : 0.15), l0 = hypot(1, dy), dx = cos(b) / l0, dz = sin(b) / l0, e = dy / l0;
      let nx = -dx * e * 0.8 + (r() - 0.5) * 0.7, ny = 0.8 + (r() - 0.5) * 0.7, nz = -dz * e * 0.8 + (r() - 0.5) * 0.7; const k = nx * dx + ny * e + nz * dz; nx -= dx * k; ny -= e * k; nz -= dz * k; const l = hypot(nx, ny, nz) || 1; let ox = x - L.x + dx * s * 0.6, oy = (y - L.y) * 0.5 + 0.02, oz = z - L.z + dz * s * 0.6; const ol = hypot(ox, oy, oz) || 1; ox /= ol; oy /= ol; oz /= ol;
      C.push({ x, y, z, dx, dy: e, dz, nx: nx / l, ny: ny / l, nz: nz / l, s, ox, oy, oz, L, sway: 0.55 + t * 0.4, ph: (C.length * 0.618034) % 1 });
    }
  }
  veil(C, K, r); for (const c of C) c.ao = lerp(c.ao, 1, 0.24); // bụi tre thưa: trời lọt vào nhiều hơn tán cây
  for (const [name, minR, st, sc] of lite ? [['near', 0.0012, 2, 1.35], ['mid', 0.0022, 5, 1.95]] : [['near', 0, 1, 1], ['mid', 0.0018, 3, 1.62]]) { const B = new Mesh(); for (const S of culms) { S.R[0] = max(S.R[0], minR + 1e-5); barkTubes(B, S, minR, false); } leafCards(B, C, st, sc); out[name] = B.geo(); }
  return Object.assign(out, { cards: C.length });
}
/** Dừa: thân cong có ngấn, tàu lá là dải cong gấp chữ V (sống lá nhô, hai cánh rủ), tàu già cụp xuống, buồng quả dưới nách lá. */
function growPalm(K, r, lite) {
  const la = r() * TAU, lean = K.lean * (0.5 + r() * 0.9), N = 16, top = 0.80, S = { X: [], Y: [], Z: [], par: [], kids: [], R: [], n: N + 1 };
  for (let i = 0; i <= N; i++) { const t = i / N, b = lean * (pow(t, 1.7) + 0.10 * sin(t * 5 + la)); S.X.push(cos(la) * b); S.Y.push(t * top); S.Z.push(sin(la) * b); S.par.push(i - 1); S.kids.push(i < N ? [i + 1] : []); S.R.push(lerp(K.base, 0.0098, pow(t, 0.7))); }
  const cx = S.X[N], cy = S.Y[N], cz = S.Z[N], F = []; for (let i = 0; i < K.n; i++) { const t = i / (K.n - 1); F.push({ az: i * 2.39996 + (r() - 0.5) * 0.35, el: lerp(1.36, -0.72, pow(t, 0.92)) + (r() - 0.5) * 0.16, L: K.card * (0.80 + r() * 0.26) * lerp(0.82, 1.04, sin(min(1, t * 1.25) * Math.PI * 0.6)), bend: lerp(1.15, 0.78, t) * (0.85 + r() * 0.3), roll: (r() - 0.5) * 0.7, old: ss(0.80, 1, t), ph: r(), cell: i & 3, hue: r(), t }); }
  const out = {};
  for (const [name, seg, mid] of lite ? [['near', 5, 0], ['mid', 3, 1]] : [['near', 9, 0], ['mid', 4, 1]]) {
    const B = new Mesh(); barkTubes(B, S, 0, !mid && !lite);
    if (!mid) for (let i = 0; i < 8; i++) { const a = i * 2.39996, q = 0.018 + r() * 0.012, x = cx + cos(a) * q, y = cy - 0.020 - r() * 0.026, z = cz + sin(a) * q, R = 0.0092, id = []; for (let v = 0; v <= 4; v++) for (let u = 0; u <= 6; u++) { const f = v / 4 * Math.PI, o = u / 6 * TAU, nx = sin(f) * cos(o), ny = cos(f), nz = sin(f) * sin(o); id.push(B.v(x + nx * R, y + ny * R * 1.18, z + nz * R, nx, ny, nz, OPAQUE, OPAQUE, 0, 0, 0.62, 0, u * 0.1, v * 0.02)); } for (let v = 0; v < 4; v++) for (let u = 0; u < 6; u++) { const o = v * 7 + u; B.i.push(id[o], id[o + 1], id[o + 7], id[o + 1], id[o + 8], id[o + 7]); } }
    F.forEach((f, q) => {
      if (mid && q % 4 === 3) return; const ca = cos(f.az), sa = sin(f.az), bx = -sa, bz = ca, u0 = (f.cell & 1) * 0.5, v0 = (f.cell >> 1) * 0.5, e = 0.004; let x = cx, y = cy + 0.006, z = cz, prev = null; const ds = f.L * (mid ? 1.04 : 1) / seg;
      for (let j = 0; j <= seg; j++) {
        const s = j / seg, el = f.el - f.bend * pow(s, 1.25), tx = ca * cos(el), ty = sin(el), tz = sa * cos(el); if (j) { x += tx * ds; y += ty * ds; z += tz * ds; }
        // N = B × T; xoắn nhẹ dọc tàu lá
        let nx = -bz * ty, ny = bz * tx - bx * tz, nz = bx * ty; const k = ny < 0 ? -1 : 1; nx *= k; ny *= k; nz *= k; const tw = f.roll * s, sx = bx * cos(tw) + nx * sin(tw), sy = ny * sin(tw), sz = bz * cos(tw) + nz * sin(tw), mx = nx * cos(tw) - bx * sin(tw), my = ny * cos(tw), mz = nz * cos(tw) - bz * sin(tw);
        const w = f.L * (mid ? 0.200 : 0.180) * pow(sin(Math.PI * (0.10 + 0.84 * s)), 0.55), fi = 0.42 + 0.50 * f.old + 0.18 * s, ao = lerp(0.50, 1, ss(0, 0.45, s)) * lerp(1, 0.62, f.t), sway = s * 1.5, hue = sat(0.32 + f.hue * 0.25 + f.old * 0.65 + s * 0.14), ox = (x - cx) * 1.6, oy = 0.25, oz = (z - cz) * 1.6;
        const put = (a) => { const qx = x + sx * a * w * cos(fi) - mx * abs(a) * w * sin(fi), qy = y + sy * a * w * cos(fi) - my * abs(a) * w * sin(fi), qz = z + sz * a * w * cos(fi) - mz * abs(a) * w * sin(fi); let gx = mx + sx * a * 0.55 + ox, gy = my + sy * a * 0.55 + oy, gz = mz + sz * a * 0.55 + oz; const l = hypot(gx, gy, gz) || 1; return B.v(qx, qy, qz, gx / l, gy / l, gz / l, u0 + e + (0.5 - 2 * e) * (a * 0.5 + 0.5), v0 + e + (0.5 - 2 * e) * s, 1, f.ph, ao, hue, sway, 0); };
        const row = [put(-1), put(0), put(1)]; if (prev) for (let c = 0; c < 2; c++) B.i.push(prev[c], prev[c + 1], row[c], prev[c + 1], row[c + 1], row[c]); prev = row;
      }
    });
    out[name] = B.geo();
  }
  return out;
}
/** Cây hoàn chỉnh: { near, mid } (mảng số thô, chuẩn hoá cao 1; thanhLuoi đổi ra lưới) + bề rộng tán thật. */
export function growTree(kind, seed = 1, { lite = false } = {}) {
  const K = KIND[kind], r = rngOf(seed * 7919 + kind.length * 131 + kind.charCodeAt(0) * 977); if (K.form === 'palm' || K.form === 'tre') { const o = K.form === 'tre' ? growBamboo(K, r, lite) : growPalm(K, r, lite), b = o.near.box; o.ww = max(b[3] - b[0], b[5] - b[2]); o.top = b[4]; o.stats = { nodes: 17, cards: K.n, near: o.near.i.length / 3, mid: o.mid.i.length / 3 }; return o; }
  const L = lobesOf(K, r), S = skeleton(K, r, L), C = scatter(K, S, L, r), out = {};
  for (const [name, minR, st, sc] of lite ? [['near', 0.0030, 3, 1.62], ['mid', 0.0048, 7, 2.35]] : [['near', 0.0015, 1, 1], ['mid', 0.0036, 4, 1.82]]) { const B = new Mesh(); barkTubes(B, S, minR, name === 'near'); if (K.roots && name === 'near') aerialRoots(B, K, S, rngOf(seed + 5)); leafCards(B, C, st, sc); out[name] = B.geo(); }
  const b = out.near.box; out.ww = max(b[3] - b[0], b[5] - b[2]); out.top = b[4]; out.stats = { nodes: S.n, cards: C.length, near: out.near.i.length / 3, mid: out.mid.i.length / 3 };
  return out;
}
