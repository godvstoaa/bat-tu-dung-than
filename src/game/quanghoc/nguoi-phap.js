// ============================================================================
//  QUANG HỌC › PHÁP TUYẾN THEO DÁNG (docs/QUANG-HOC-MANIFEST.md §11.14)
//  Phép da–xương thường chỉ XOAY pháp tuyến theo xương, quên rằng trọng số xương đổi dần trên mặt vải. Vạt áo vắt giữa hai chân: chân đá lên, vải nằm ngang, mà ánh sáng vẫn tính như vải rủ thẳng;
//  mặt lót thì pháp tuyến quay hẳn ra sau máy quay → phản chiếu trọn bầu trời, thành mảng bìa xám (Sư Phụ, ông lang).
//  Mặt vải sau khi biến dạng: p' = Σ wᵢ Mᵢ p. Lấy đạo hàm theo hai hướng nằm trên mặt vải: ∂p' = Σ wᵢ Mᵢ t + Σ ∂wᵢ (Mᵢ p − p'); tích có hướng của hai đạo hàm là pháp tuyến ĐÚNG.
//  Thứ duy nhất phải chuẩn bị là ∂wᵢ (độ đổi trọng số trên mặt vải): tính một lần lúc nạp lưới, cất vào hai thuộc tính đỉnh aNgaT, aNgaB.
//  Tarini, Panozzo, Sorkine-Hornung 2014, «Accurate and Efficient Lighting for Skinned Models» (CGF 33). Tắt: ?qhoff=dang. Đếm: qh.report().nguoi.dang
// ============================================================================
// Tệp này không nhập three: chạy được trong Worker (nguoi-nep-tho.js) và trong bài kiểm Node. Phần gắn vào lưới: nguoi-dang.js.
import { choDinh } from './nguoi-min.js';

/**
 * V vị trí (n×3, đơn vị thô của lưới) · N pháp tuyến đơn vị (n×3) · I chỉ số · X xương (n×4) · W trọng số (n×4).
 * Trả { T, B }: n×4, độ đổi trọng số của bốn xương theo hai hướng tiếp tuyến t, b dựng từ pháp tuyến (hàm truc bên dưới, shader dựng y hệt) · theo: số ô xương trống đã ghi thêm xương của đỉnh bên cạnh (sửa X tại chỗ, trọng số vẫn 0).
 */
export function tinhDang(V, N, I, X, W, n, cung = 0.2) {
  let lo = 1e30, hi = -1e30; for (let i = 0; i < n * 3; i++) { if (V[i] < lo) lo = V[i]; if (V[i] > hi) hi = V[i]; } const co = 1800 / Math.max(hi - lo, 1e-9), M = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) M[i] = V[i] * co; // choDinh gộp theo 0,02 mm
  const m = I.length / 3, { g, so } = choDinh(M, n), dau = new Int32Array(so + 1), Q = new Int32Array(m * 3), F = new Float32Array(m * 4); let theo = 0;
  for (let k = 0; k < m * 3; k++) dau[g[I[k]] + 1]++; for (let i = 0; i < so; i++) dau[i + 1] += dau[i]; const con = dau.slice(); for (let k = 0; k < m * 3; k++) Q[con[g[I[k]]]++] = k / 3 | 0;
  for (let t = 0; t < m; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = M[b] - M[a], uy = M[b + 1] - M[a + 1], uz = M[b + 2] - M[a + 2], wx = M[c] - M[a], wy = M[c + 1] - M[a + 1], wz = M[c + 2] - M[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; F[t * 4] = x; F[t * 4 + 1] = y; F[t * 4 + 2] = z; F[t * 4 + 3] = Math.sqrt(x * x + y * y + z * z); }
  const T = new Float32Array(n * 4), B = new Float32Array(n * 4), nang = (i, x) => { const o = i * 4; return (X[o] === x ? W[o] : 0) + (X[o + 1] === x ? W[o + 1] : 0) + (X[o + 2] === x ? W[o + 2] : 0) + (X[o + 3] === x ? W[o + 3] : 0); };
  const G = new Float64Array(12), x4 = new Int32Array(4), la = new Map(); // la: xương lạ (có ở đỉnh bên, không có ở đỉnh này) → tổng độ đổi
  for (let i = 0; i < n; i++) {
    const o = i * 4, nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2]; let trong = 0; for (let e = 0; e < 4; e++) { x4[e] = W[o + e] > 0 ? X[o + e] : -1; if (x4[e] < 0) trong++; } if (trong === 3) { let khac = false; for (let q = dau[g[i]], z = dau[g[i] + 1]; q < z && !khac; q++) for (let e = 0; e < 3 && !khac; e++) if (nang(I[Q[q] * 3 + e], x4[0] < 0 ? x4[1] < 0 ? x4[2] < 0 ? x4[3] : x4[2] : x4[1] : x4[0]) < 0.999) khac = true; if (!khac) continue; } // cả vùng đi theo đúng một xương: đạo hàm bằng 0
    if (trong) { la.clear(); for (let q = dau[g[i]], z = dau[g[i] + 1]; q < z; q++) for (let e = 0; e < 3; e++) { const j = I[Q[q] * 3 + e] * 4; for (let h = 0; h < 4; h++) { const w = W[j + h], x = X[j + h]; if (w > 0.02 && x !== x4[0] && x !== x4[1] && x !== x4[2] && x !== x4[3]) la.set(x, (la.get(x) || 0) + w); } } if (la.size) { const ds = la.size > 1 ? [...la].sort((p, q) => q[1] - p[1]) : [...la]; let k = 0; for (let e = 0; e < 4 && k < ds.length; e++) if (x4[e] < 0) { X[o + e] = x4[e] = ds[k++][0]; theo++; } } } // ô trống nhận xương của đỉnh bên: trọng số 0 nên vị trí không đổi, nhưng đạo hàm có mặt nó
    G.fill(0); let s = 0; for (let q = dau[g[i]], z = dau[g[i] + 1]; q < z; q++) {
      const t = Q[q], f = t * 4, fx = F[f], fy = F[f + 1], fz = F[f + 2], fl = F[f + 3]; if (fl < 1e-9 || fx * nx + fy * ny + fz * nz < cung * fl) continue; // mặt bên kia nếp gấp, lớp vải khác
      const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2], a3 = a * 3, b3 = b * 3, c3 = c * 3, ux = V[b3] - V[a3], uy = V[b3 + 1] - V[a3 + 1], uz = V[b3 + 2] - V[a3 + 2], wx = V[c3] - V[a3], wy = V[c3 + 1] - V[a3 + 1], wz = V[c3 + 2] - V[a3 + 2];
      const p1x = wy * fz - wz * fy, p1y = wz * fx - wx * fz, p1z = wx * fy - wy * fx, p2x = fy * uz - fz * uy, p2y = fz * ux - fx * uz, p2z = fx * uy - fy * ux, k = co * co / fl; s += fl; // ∇w = (Δw₁ (e₂×n) + Δw₂ (n×e₁)) / |n|², nhân diện tích
      for (let e = 0; e < 4; e++) { const x = x4[e]; if (x < 0) continue; const w0 = nang(a, x), d1 = (nang(b, x) - w0) * k, d2 = (nang(c, x) - w0) * k; G[e * 3] += d1 * p1x + d2 * p2x; G[e * 3 + 1] += d1 * p1y + d2 * p2y; G[e * 3 + 2] += d1 * p1z + d2 * p2z; }
    }
    if (s < 1e-9) continue; const sg = nz >= 0 ? 1 : -1, h = -1 / (sg + nz), k = nx * ny * h, tx = 1 + sg * nx * nx * h, ty = sg * k, tz = -sg * nx, bx = k, by = sg + ny * ny * h, bz = -ny; // Duff và cộng sự 2017: hệ trục từ pháp tuyến, không rẽ nhánh
    for (let e = 0; e < 4; e++) { const gx = G[e * 3] / s, gy = G[e * 3 + 1] / s, gz = G[e * 3 + 2] / s; T[o + e] = gx * tx + gy * ty + gz * tz; B[o + e] = gx * bx + gy * by + gz * bz; }
  }
  return { T, B, theo };
}

const f1 = new Float32Array(1), u1 = new Uint32Array(f1.buffer);
/** Số thực 16 bit; nhỏ hơn 6e-5 coi như 0 */
const nua = (v) => { f1[0] = v; const x = u1[0], d = (x >>> 16) & 0x8000, e = ((x >>> 23) & 255) - 112; return e <= 0 ? 0 : e >= 31 ? d | 0x7bff : d | (e << 10) | ((x >>> 13) & 1023); };
/** Bốn số một đỉnh → 16 bit. Thành phần w cất +1: lưới không có thuộc tính này thì card trả (0, 0, 0, 1) = không đổi gì. */
export const nenDang = (A) => { const o = new Uint16Array(A.length); for (let i = 0; i < o.length; i++) o[i] = nua(i % 4 === 3 ? A[i] + 1 : A[i]); return o; };
/** Việc trọn gói cho Worker: { V, N, I, X, W, n } → { T, B (16 bit), X (nếu có ô xương mới), theo, ms } */
export function lamDang({ V, N, I, X, W, n }) { const t0 = performance.now(), { T, B, theo } = tinhDang(V, N, I, X, W, n); return { T: nenDang(T), B: nenDang(B), X: theo ? X : null, theo, ms: performance.now() - t0 }; }
