// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact-debris-mesh.js · LƯỚI MẢNH VỠ THỦ TỤC (thuần JS, tất định theo seed).
//  Không khối hộp / lập phương trần (ART_BIBLE, Luật 3D số 3): mỗi họ 3 biến thể LƯỚI khác nhau, cạnh đều vát
//  (bắt sáng), màu + AO nướng vào màu đỉnh (Luật 3D số 6), đáy phẳng để chạm đất (Luật 3D số 7).
//   · chip  (đá / đá lát): mảnh lồi vát cạnh — dẹt · nêm · khối xéo
//   · clod  (đất / cát / tuyết): cục tròn xù xì — tròn · hai bướu · dẹt đáy phẳng
//   · wood  (gỗ): mảnh vót nhọn · khúc gãy · bào cong (dải mỏng, hai mặt)
//   · leaf  (cỏ): lá thoi · lá tròn · lá khía — gập gân giữa
//  Mỗi biến thể: { pos, nrm, col (Float32Array không chỉ mục), ext: [nửa kích thước x, y, z] } — trục dài = X,
//  trục mảnh = Y; dài nhất chuẩn hoá = 1 m (kích thước thật do ma trận từng bản đặt). GLB của Blender (khi có)
//  đi qua cùng dạng này → impact-fx.js không phân biệt nguồn.
// ============================================================================
import { seedRng, rr, hash2i, sst } from './impact-core.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mid = (ps) => [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length, ps.reduce((s, p) => s + p[2], 0) / ps.length];
/** cơ sở trực giao (e1, e2) của mặt phẳng vuông góc n sao cho e1 × e2 = n. */
const basis = (n) => { const h = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], k = dot(h, n), e1 = norm([h[0] - n[0] * k, h[1] - n[1] * k, h[2] - n[2] * k]); return [e1, cross(n, e1)]; };
const angleAround = (p, c, e1, e2) => { const d = sub(p, c); return Math.atan2(dot(d, e2), dot(d, e1)); };

// ---------------------------------------------------------------- khối lồi vát cạnh
/** Vỏ lồi của ≤ 8 điểm → các mặt đa giác, đỉnh XOAY VÒNG NGƯỢC CHIỀU KIM ĐỒNG HỒ nhìn từ phía ngoài. */
function hullFaces(pts) {
  const n = pts.length, eps = 1e-7, tris = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const e1 = sub(pts[j], pts[i]), e2 = sub(pts[k], pts[i]), c = cross(e1, e2), ln = Math.hypot(c[0], c[1], c[2]);
    if (ln < 1e-9) continue;
    const nn = [c[0] / ln, c[1] / ln, c[2] / ln], d0 = dot(nn, pts[i]);
    let side = 0, ok = true;
    for (let m = 0; m < n; m++) {
      if (m === i || m === j || m === k) continue;
      const d = dot(nn, pts[m]) - d0;
      if (d > eps) { if (side < 0) { ok = false; break; } side = 1; } else if (d < -eps) { if (side > 0) { ok = false; break; } side = -1; }
    }
    if (ok) tris.push(side < 0 ? { n: nn, d: d0, v: [i, j, k] } : { n: [-nn[0], -nn[1], -nn[2]], d: -d0, v: [i, k, j] });
  }
  const groups = [];
  for (const t of tris) {
    const g = groups.find((q) => dot(q.n, t.n) > 0.9995 && Math.abs(q.d - t.d) < 1e-4);
    if (g) { for (const v of t.v) if (g.v.indexOf(v) < 0) g.v.push(v); } else groups.push({ n: t.n, d: t.d, v: t.v.slice() });
  }
  for (const g of groups) {
    g.c = mid(g.v.map((i) => pts[i]));
    const [e1, e2] = basis(g.n);
    g.v.sort((p, q) => angleAround(pts[p], g.c, e1, e2) - angleAround(pts[q], g.c, e1, e2));
  }
  return groups;
}

/**
 * Khối lồi vát cạnh: mỗi mặt THU VÀO theo phương trong một khoảng b, các mặt thu vào nối với nhau bằng dải
 * vát (góc nhọn của khối gốc), đỉnh gốc bị cắt thành n-gon nhỏ. Nhãn: 0 mặt · 1 dải vát · 2 nón đỉnh.
 */
function bevelHull(pts, bevel) {
  const F = hullFaces(pts);
  if (F.length < 4) return null;
  const pos = [], nrm = [], tag = [];
  const tri = (a, b, c, n, tg) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let i = 0; i < 3; i++) { nrm.push(n[0], n[1], n[2]); tag.push(tg); } };
  for (const f of F) {                                              // mặt chính thu vào + quạt tam giác
    const m = f.v.length, q = [];
    let inr = Infinity;
    for (const i of f.v) inr = Math.min(inr, Math.hypot(...sub(pts[i], f.c)));
    const b = Math.min(bevel, inr * 0.3);
    for (let i = 0; i < m; i++) {
      const p = pts[f.v[(i - 1 + m) % m]], cur = pts[f.v[i]], nx = pts[f.v[(i + 1) % m]];
      const n1 = norm(cross(f.n, sub(cur, p))), n2 = norm(cross(f.n, sub(nx, cur))), d1 = norm(sub(cur, p)), d2 = norm(sub(nx, cur));
      const rhs = sub(n2, n1).map((x) => x * b);                    // t·d1 − s·d2 = (n2 − n1)·b
      const a = Math.abs(d1[0]) > Math.abs(d1[1]) ? (Math.abs(d1[0]) > Math.abs(d1[2]) ? 0 : 2) : (Math.abs(d1[1]) > Math.abs(d1[2]) ? 1 : 2), bb = (a + 1) % 3;
      const det = d2[a] * d1[bb] - d1[a] * d2[bb];
      let out;
      if (Math.abs(det) < 1e-7) out = cur.map((x, i2) => x + (n1[i2] + n2[i2]) * b * 0.5);
      else { const t = (d2[a] * rhs[bb] - rhs[a] * d2[bb]) / det; out = cur.map((x, i2) => x + n1[i2] * b + d1[i2] * t); }
      q.push(out);
    }
    f.q = q;
    const cf = mid(q);
    for (let i = 0; i < m; i++) tri(cf, q[i], q[(i + 1) % m], f.n, 0);
  }
  const dir = new Map();                                             // cạnh có hướng (u→v) → mặt chứa nó
  for (const f of F) for (let i = 0; i < f.v.length; i++) dir.set(f.v[i] * 64 + f.v[(i + 1) % f.v.length], f);
  for (const f of F) for (let i = 0; i < f.v.length; i++) {         // dải vát cạnh (mỗi cạnh một lần: u < v)
    const u = f.v[i], v = f.v[(i + 1) % f.v.length];
    if (u > v) continue;
    const g = dir.get(v * 64 + u);
    if (!g) continue;
    const A = f.q[i], B = f.q[(i + 1) % f.v.length], gi = g.v.indexOf(u), D = g.q[gi], C = g.q[(gi + 1) % g.v.length], n = norm([f.n[0] + g.n[0], f.n[1] + g.n[1], f.n[2] + g.n[2]]);
    tri(A, D, C, n, 1); tri(A, C, B, n, 1);
  }
  for (let u = 0; u < pts.length; u++) {                             // nón nhỏ ở đỉnh bị cắt
    const inc = F.filter((f) => f.v.indexOf(u) >= 0);
    if (inc.length < 3) continue;
    const d = norm(inc.reduce((s, f) => [s[0] + f.n[0], s[1] + f.n[1], s[2] + f.n[2]], [0, 0, 0])), [e1, e2] = basis(d);
    inc.sort((p, q) => angleAround(p.q[p.v.indexOf(u)], pts[u], e1, e2) - angleAround(q.q[q.v.indexOf(u)], pts[u], e1, e2));
    const ps = inc.map((f) => f.q[f.v.indexOf(u)]), c = mid(ps);
    for (let i = 0; i < ps.length; i++) tri(c, ps[i], ps[(i + 1) % ps.length], d, 2);
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), tag: new Uint8Array(tag) };
}

// ---------------------------------------------------------------- cục tròn xù xì
const PHI = (1 + Math.sqrt(5)) / 2;
const ICO_V = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]].map(norm);
const ICO_F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
/** Cục đất / cát / tuyết: 12 đỉnh · 20 mặt, bán kính gãy theo hướng + bướu, tô mượt; flat = cắt đáy phẳng. Nhãn 3 = đáy. */
function clodRaw(sx, sy, sz, amp, lobes, flat, seed) {
  seedRng(seed);
  const dirs = []; for (let i = 0; i < lobes; i++) dirs.push(norm([rr(-1, 1), rr(-1, 1), rr(-1, 1)]));
  const base = flat ? -sy * 0.4 : -Infinity;
  const v = ICO_V.map((p) => {
    let r = 1 + amp * rr(-1, 1);
    for (const d of dirs) { const k = Math.max(0, dot(p, d)); r += 0.15 * k * k * k; }
    return [p[0] * r * sx, Math.max(base, p[1] * r * sy), p[2] * r * sz];
  });
  const vn = v.map(() => [0, 0, 0]), faces = [];
  for (const f of ICO_F) {
    let [a, b, c] = f, n = cross(sub(v[b], v[a]), sub(v[c], v[a])), cen = mid([v[a], v[b], v[c]]);
    if (dot(n, cen) < 0) { [b, c] = [c, b]; n = cross(sub(v[b], v[a]), sub(v[c], v[a])); }
    faces.push([a, b, c]);
    for (const i of [a, b, c]) { vn[i][0] += n[0]; vn[i][1] += n[1]; vn[i][2] += n[2]; }
  }
  const pos = [], nrm = [], tag = [];
  for (const f of faces) for (const i of f) {
    const isBase = flat && v[i][1] <= base + 1e-6, n = isBase ? [0, -1, 0] : norm(vn[i]);
    pos.push(v[i][0], v[i][1], v[i][2]); nrm.push(n[0], n[1], n[2]); tag.push(isBase ? 3 : 0);
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), tag: new Uint8Array(tag) };
}

// ---------------------------------------------------------------- bào gỗ cong, lá
/** Dải mỏng 5 tiết diện cong dần + vặn dần (bào gỗ) — hai mặt, nhãn 4. */
function ribbon(N, section, tagValue) {
  const pos = [], nrm = [], tag = [], S = [];
  for (let i = 0; i < N; i++) S.push(section(i / (N - 1)));
  const tri = (a, b, c) => { const n = norm(cross(sub(b, a), sub(c, a))); pos.push(...a, ...b, ...c); for (let k = 0; k < 3; k++) { nrm.push(...n); tag.push(tagValue); } };
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < S[i].length - 1; j++) { tri(S[i][j], S[i + 1][j], S[i + 1][j + 1]); tri(S[i][j], S[i + 1][j + 1], S[i][j + 1]); }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), tag: new Uint8Array(tag) };
}
/** Bào gỗ: dải rộng 2w, cong thành vòm, vặn gần 70° dọc chiều dài. */
function shavingRaw() {
  return ribbon(5, (t) => {
    const x = t - 0.5, th = 1.2 * (t - 0.5), c = Math.cos(th), s = Math.sin(th), w = 0.11 * (1 - 0.3 * Math.abs(2 * t - 1)), y0 = 0.15 * Math.sin(Math.PI * t);
    return [[x, y0 - w * s, -w * c], [x, y0 + w * s, w * c]];
  }, 4);
}
/** Lá: gân giữa thẳng, hai mép gập lên, đầu thon theo biến thể. */
function leafRaw(variant) {
  return ribbon(6, (t) => {
    const x = t - 0.5, sn = Math.sin(Math.PI * Math.max(1e-4, Math.min(1 - 1e-4, t)));
    const hw = variant === 0 ? 0.16 * sn ** 0.75 : variant === 1 ? 0.24 * sn ** 0.5 : 0.21 * sn ** 0.7 * (1 + 0.24 * Math.sin(3 * Math.PI * t + 0.5));
    const fold = 0.55 * hw, droop = -0.10 * t * t;
    return [[x, droop + fold, -hw], [x, droop, 0], [x, droop + fold, hw]];
  }, 0);
}

// ---------------------------------------------------------------- chuẩn hoá + nướng màu đỉnh
const AO = (ny) => 0.74 + 0.26 * (0.5 + 0.5 * ny);
/** Dịch tâm về khối bao, co trục dài nhất về 1 m; tô màu đỉnh (nhân màu thực thể). tint = tông ngẫu nhiên mỗi TAM GIÁC. */
function finish(raw, color, seed) {
  const p = raw.pos, n = p.length / 3;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, k = 1 / Math.max(x1 - x0, y1 - y0, z1 - z0);
  const tint = new Float32Array(n / 3 + 1);
  for (let t = 0; t < n / 3; t++) {
    const gx = Math.round(((p[t * 9] + p[t * 9 + 3] + p[t * 9 + 6]) / 3) * 173), gy = Math.round(((p[t * 9 + 1] + p[t * 9 + 4] + p[t * 9 + 7]) / 3) * 173), gz = Math.round(((p[t * 9 + 2] + p[t * 9 + 5] + p[t * 9 + 8]) / 3) * 173);
    tint[t] = hash2i(gx, gy, gz ^ (seed * 7919));
  }
  const col = new Float32Array(n * 3), c = [1, 1, 1];
  for (let i = 0; i < n; i++) {
    p[i * 3] = (p[i * 3] - cx) * k; p[i * 3 + 1] = (p[i * 3 + 1] - cy) * k; p[i * 3 + 2] = (p[i * 3 + 2] - cz) * k;
    c[0] = c[1] = c[2] = 1;
    color(c, p[i * 3], p[i * 3 + 1], p[i * 3 + 2], raw.nrm[i * 3], raw.nrm[i * 3 + 1], raw.nrm[i * 3 + 2], raw.tag[i], tint[i / 3 | 0]);
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
  }
  return { pos: p, nrm: raw.nrm, col, ext: [(x1 - x0) * k / 2, (y1 - y0) * k / 2, (z1 - z0) * k / 2], tris: n / 3 };
}
const unit = (h) => ((h >>> 0) % 10007) / 10007;            // 0..1 từ hash 32-bit
// màu đá: mỗi TAM GIÁC một tông (mặt đá lộ vân), dải vát sáng hơn (mẻ mới vỡ), mặt quay xuống tối hơn (AO)
function chipColor(c, x, y, z, nx, ny, nz, tag, h) {
  const j = 0.9 + unit(h) * 0.16, k = j * AO(ny) * (tag === 1 ? 1.12 : tag === 2 ? 1.05 : 1);
  c[0] = k; c[1] = k * 0.995; c[2] = k * 0.975;
}
// màu cục đất / tuyết: tông theo ĐỈNH (lưới chia sẻ nên liền mạch), đáy phẳng nhạt như dính bụi
function clodColor(c, x, y, z, nx, ny, nz, tag, h) {
  const k = (0.82 + unit(hash2i(tag & 7, tag >> 3, 77)) * 0.2) * AO(ny) * (tag >> 3 ? 1.07 : 1);
  c[0] = k; c[1] = k * 0.985; c[2] = k * 0.965;
}
// màu gỗ: thớ dọc trục dài, đầu cắt sẫm, bào mỏng sáng hơn
function woodColor(c, x, y, z, nx, ny, nz, tag, h) {
  const g = 1 + 0.1 * Math.sin(x * 46 + unit(h) * 6.28), j = (0.93 + unit(h ^ 991) * 0.14) * g;
  const k = j * AO(ny) * (Math.abs(nx) > 0.7 ? 0.8 : 1) * (tag === 4 ? 1.08 : 1);
  c[0] = k * 1.04; c[1] = k; c[2] = k * 0.94;
}
// màu lá: gân giữa nhạt, mép ngả vàng
function leafColor(c, x, y, z, nx, ny, nz, tag, h) {
  const e = Math.min(1, Math.abs(z) / 0.2), vein = (1 - sst(0.012, 0.05, Math.abs(z))) * 0.14, j = 0.94 + unit(h) * 0.12;
  c[0] = (1 + vein) * j; c[1] = (1 - 0.05 * e + vein * 0.8) * j; c[2] = (0.86 - 0.1 * e) * j;
}
const jit = (pts, a) => pts.map((p) => [p[0] + rr(-a, a), p[1] + rr(-a, a), p[2] + rr(-a, a)]);

/** Toàn bộ biến thể thủ tục: { chip, clod, wood, leaf } — mỗi họ 3 biến thể. */
export function buildProcVariants() {
  seedRng(9001);
  const chip = [
    bevelHull(jit([[0.5, 0.1, 0.05], [-0.32, 0.13, 0.4], [-0.44, 0.09, -0.3], [0.3, -0.1, -0.44], [-0.52, -0.08, 0.18], [0.12, -0.12, 0.46]], 0.03), 0.05),
    bevelHull(jit([[0.5, 0.2, 0.02], [-0.42, 0.26, 0.34], [-0.38, 0.24, -0.34], [0.12, -0.3, 0.36], [-0.16, -0.28, -0.38]], 0.03), 0.055),
    bevelHull(jit([[0.42, 0.18, 0.28], [-0.4, 0.24, 0.36], [0.1, 0.3, -0.48], [0.44, -0.22, -0.26], [-0.42, -0.2, -0.28], [-0.08, -0.26, 0.46]], 0.03), 0.05),
  ].map((r, i) => finish(r, chipColor, 9100 + i));
  const clod = [
    clodRaw(1, 0.74, 0.88, 0.16, 0, false, 9201), clodRaw(1, 0.8, 0.9, 0.12, 2, false, 9202), clodRaw(1, 0.52, 0.8, 0.2, 1, true, 9203),
  ].map((r, i) => finish(r, clodColor, 9300 + i));
  const wood = [
    bevelHull(jit([[0.5, 0.02, 0], [0.14, 0.07, 0.07], [0.12, -0.06, 0.05], [0.12, 0.0, -0.08], [-0.42, 0.06, 0.09], [-0.4, -0.05, -0.07]], 0.012), 0.022),
    bevelHull(jit([[0.46, 0.16, 0.1], [-0.44, 0.2, 0.22], [-0.36, 0.18, -0.28], [0.3, -0.2, 0.3], [-0.1, -0.24, -0.3], [0.12, 0.24, -0.02]], 0.02), 0.04),
    shavingRaw(),
  ].map((r, i) => finish(r, woodColor, 9400 + i));
  const leaf = [leafRaw(0), leafRaw(1), leafRaw(2)].map((r, i) => finish(r, leafColor, 9500 + i));
  return { chip, clod, wood, leaf };
}
export { bevelHull, clodRaw, ribbon, finish };
