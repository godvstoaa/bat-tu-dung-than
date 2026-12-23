// ============================================================================
//  QUANG HỌC › PHÁP TUYẾN HỎNG CỦA NHÂN VẬT
//  Tám mô hình đời đầu (hero_m, hero_f, master, npc_villager, npc_merchant, npc_lao, npc_ba, npc_nu; 35 tệp, đo bằng output/quet-glb.mjs) bị co 100 lần lúc xuất, pháp tuyến co theo còn dài 0,010–0,012 rồi mới nén:
//  bản 16 bit còn ~390 nấc, bản 8 bit của hero_f chỉ còn −1 / 0 / 1 mỗi trục → cả bộ váy có tối đa 26 hướng, vải gãy thành từng tam giác sáng tối như giấy vò; mép mảnh ảnh lại mang hai hướng khác nhau ở cùng một chỗ.
//  Ở đây tính lại theo CHỖ (mọi mặt quanh điểm đó, trọng số góc × diện tích), chỉ gộp mặt lệch nhau dưới ~70°: nếp gấp thật, mép vải hai lớp vẫn sắc. Ghi đè tại chỗ, không thêm bộ nhớ. Lưới lành, lưới có tiếp tuyến: không đụng.
//  Tắt: ?qhoff=phap. Đếm: qh.report().nguoi.phap
// ============================================================================
export const phapStats = { soat: 0, sua: 0, dinh: 0, ms: 0, msMax: 0 };
const daXet = new WeakSet(); let tat = false;
export const tatPhap = (v) => { tat = v; };

/** Đỉnh → số thứ tự CHỖ (đỉnh trùng vị trí chung một số). Băm mở trên số nguyên, không tạo chuỗi. */
export function choDinh(V, n, buoc = 0.02) {
  let c = 1; while (c < n * 2) c <<= 1; const B = new Int32Array(c).fill(-1), g = new Int32Array(n), X = new Int32Array(n * 3), s = 1 / buoc; let k = 0; for (let i = 0; i < n * 3; i++) X[i] = Math.round(V[i] * s);
  for (let i = 0; i < n; i++) {
    const x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2]; let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)); h = (h ^ (h >>> 15)) & (c - 1);
    for (;;) { const j = B[h]; if (j < 0) { B[h] = i; g[i] = k++; break; } if (X[j * 3] === x && X[j * 3 + 1] === y && X[j * 3 + 2] === z) { g[i] = g[j]; break; } h = (h + 1) & (c - 1); }
  }
  return { g, so: k };
}

/** V vị trí (mm), I chỉ số tam giác → pháp tuyến đơn vị cho từng đỉnh; đỉnh không thuộc mặt nào: 0. gop: cos góc gộp tối đa giữa mặt và hướng riêng của đỉnh. */
export function hanPhap(V, I, n, gop = 0.34) {
  const m = I.length / 3, { g, so } = choDinh(V, n), F = new Float32Array(m * 4), dau = new Int32Array(so + 1), R = new Float32Array(n * 3), W = new Float32Array(m * 3), Q = new Int32Array(m * 3), G = new Float32Array(m * 3);
  for (let t = 0, t3 = 0; t < m; t++, t3 += 3) {
    const ia = I[t3], ib = I[t3 + 1], ic = I[t3 + 2], a = ia * 3, b = ib * 3, c = ic * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], wx = V[c] - V[a], wy = V[c + 1] - V[a + 1], wz = V[c + 2] - V[a + 2], vx = wx - ux, vy = wy - uy, vz = wz - uz;
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, u = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1, w = Math.sqrt(wx * wx + wy * wy + wz * wz) || 1, v = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
    const A = Math.acos(Math.max(-1, Math.min(1, (ux * wx + uy * wy + uz * wz) / (u * w)))), Bg = Math.acos(Math.max(-1, Math.min(1, -(ux * vx + uy * vy + uz * vz) / (u * v)))), C = Math.max(0, Math.PI - A - Bg);
    F[t * 4] = x; F[t * 4 + 1] = y; F[t * 4 + 2] = z; F[t * 4 + 3] = Math.sqrt(x * x + y * y + z * z); G[t3] = A; G[t3 + 1] = Bg; G[t3 + 2] = C;
    R[a] += x * A; R[a + 1] += y * A; R[a + 2] += z * A; R[b] += x * Bg; R[b + 1] += y * Bg; R[b + 2] += z * Bg; R[c] += x * C; R[c + 1] += y * C; R[c + 2] += z * C; dau[g[ia] + 1]++; dau[g[ib] + 1]++; dau[g[ic] + 1]++;
  }
  for (let i = 0; i < so; i++) dau[i + 1] += dau[i]; const con = dau.slice(); for (let k = 0; k < m * 3; k++) { const p = con[g[I[k]]]++; Q[p] = (k / 3 | 0) * 4; W[p] = G[k]; }
  for (let i = 0; i < n; i++) {
    const o = i * 3; let x = R[o], y = R[o + 1], z = R[o + 2]; const l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-9) continue; x /= l; y /= l; z /= l; let sx = 0, sy = 0, sz = 0;
    for (let k = dau[g[i]], e = dau[g[i] + 1]; k < e; k++) { const t = Q[k], fx = F[t], fy = F[t + 1], fz = F[t + 2]; if (fx * x + fy * y + fz * z < gop * F[t + 3]) continue; const w = W[k]; sx += fx * w; sy += fy * w; sz += fz * w; }
    const s = Math.sqrt(sx * sx + sy * sy + sz * sz); if (s > 1e-9) { x = sx / s; y = sy / s; z = sz / s; } R[o] = x; R[o + 1] = y; R[o + 2] = z;
  }
  return R;
}

/** Xét một lưới three một lần: pháp tuyến ngắn bất thường thì tính lại và ghi đè vào chính thuộc tính đó. Trả true nếu đã sửa. */
export function suaPhap(geo) {
  if (tat || daXet.has(geo)) return false; daXet.add(geo); const N = geo.attributes.normal, P = geo.attributes.position; if (!N || !P || !geo.index || geo.attributes.tangent || !(N.array || N.data?.array) || !(P.array || P.data?.array)) return false;
  phapStats.soat++; const n = P.count; let l = 0; for (let k = 0; k < 64; k++) { const i = Math.floor(k * n / 64); l += Math.sqrt(N.getX(i) ** 2 + N.getY(i) ** 2 + N.getZ(i) ** 2); } if (l / 64 > 0.5) return false;
  const t0 = performance.now(), V = new Float32Array(n * 3); let lo = 1e30, hi = -1e30; for (let i = 0; i < n; i++) { V[i * 3] = P.getX(i); V[i * 3 + 1] = P.getY(i); V[i * 3 + 2] = P.getZ(i); } for (let i = 0; i < n * 3; i++) { if (V[i] < lo) lo = V[i]; if (V[i] > hi) hi = V[i]; }
  const s = 1800 / Math.max(hi - lo, 1e-9); for (let i = 0; i < n * 3; i++) V[i] *= s; // cỡ người ~1.800 mm, dù lưới đang ở đơn vị nào
  const R = hanPhap(V, geo.index.array, n); for (let i = 0; i < n; i++) N.setXYZ(i, R[i * 3], R[i * 3 + 1], R[i * 3 + 2]); if (N.data) N.data.needsUpdate = true; else N.needsUpdate = true;
  const ms = performance.now() - t0; phapStats.sua++; phapStats.dinh += n; phapStats.ms += ms; phapStats.msMax = Math.max(phapStats.msMax, ms); return true;
}
/** Mọi lưới có xương của một nhân vật */
export const suaPhapNguoi = (obj) => obj.traverse((o) => { if (o.isSkinnedMesh) suaPhap(o.geometry); });
