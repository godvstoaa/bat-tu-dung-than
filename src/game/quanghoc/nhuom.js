// QUANG HỌC › NHUỘM VẢI, bản JS của phép nhuộm trong shader (chunks.js › HAM_NHUOM, characters.js › hq_*).
// Vải dệt mới (miếng vá, áo may lại) chỉ có một hai màu gốc cho cả bộ áo, mà màu đích của từng người không đổi sau khi tạo → tính một lần ở đây rồi gửi vào uniform qhVn.
// Trước 24/12 shader tự tính lại cho từng điểm ảnh: chép cả hai lượt nhuộm vào mọi shader thân người, riêng phần đó chiếm 13 % thời gian biên dịch.
const { abs, max, min, floor } = Math, kep = (x, a, b) => (x < a ? a : x > b ? b : x), em = (a, b, x) => { const t = kep((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, tron = (a, b, t) => a + (b - a) * t, V3 = (v) => (Array.isArray(v) ? v : v.toArray());

/** hq_rgb2hsv */
export function hsv([r, g, b]) {
  const p = b <= g ? [g, b, 0, -1 / 3] : [b, g, -1, 2 / 3], q = p[0] <= r ? [r, p[1], p[2], p[0]] : [p[0], p[1], p[3], r], d = q[0] - min(q[3], q[1]);
  return [abs(q[2] + (q[3] - q[1]) / (6 * d + 1e-10)), d / (q[0] + 1e-10), q[0]];
}
/** hq_hsv2rgb */
export const rgb = ([h, s, v]) => [1, 2 / 3, 1 / 3].map((k) => { const x = h + k; return v * tron(1, kep(abs((x - floor(x)) * 6 - 3) - 1, 0, 1), s); });
const hd = (a, b) => { const d = abs(a - b); return min(d, 1 - d); };
/** hq_recolor */
const doi = (h, t, ref, full) => rgb([t[0], t[1] * max(full, em(0.14, 0.55, h[1] + 0.1)), kep(full >= 0.65 ? t[2] * (0.62 + 0.46 * h[2]) : h[2] * t[2] / max(ref, 0.12), 0.04, 0.98)]);
/** qhKey, qhNeu, qhDoi với t = 1 (chỗ chắc chắn là vải, không phải canh sắc da) */
const khoa = (h, k) => (1 - em(k[1], k[1] * 2.2 + 0.004, hd(h[0], k[0]))) * em(k[2] * 0.62, k[2], h[1]) * em(k[3] * 0.45, k[3], h[2]);
const trung = (h, k) => k[3] * (1 - em(k[0], k[0] * 1.7 + 0.01, h[1])) * em(k[1] * 0.70, k[1], h[2]) * (1 - em(k[2], k[2] + 0.08, h[2]));
const toVai = (h, t, r, f) => { const z = t[2] * (1 - 0.15 * t[1]), y = t[1] * (1 - 0.25 * t[1]); return doi(h, [t[0], y, z], r, f).map((x) => max(x, 0) ** 2.2); };

/** Màu vải c (tuyến tính) sau khi nhuộm theo bộ uniform của vật liệu người { uTint, uKR, uNR, uKS, uNS, uPri, uAcc, uUpp, uRef, uFull, uVar } */
export function nhuomMau(c, u) {
  const v = (k) => V3(u[k].value), T = v('uTint'), R = v('uRef'), F = v('uFull'), W = v('uVar'), h = hsv(c.map((x) => max(x, 0) ** 0.4545)), ro = T[0] * max(khoa(h, v('uKR')), trung(h, v('uNR'))), ns = trung(h, v('uNS')), hu = T[2] >= 0.5 ? W[3] : 0, sa = (1 - ro) * max(T[1] * khoa(h, v('uKS')), tron(T[1], T[2], hu) * ns);
  let o = c.slice(); if (ro > 0) { const q = toVai(h, v('uPri'), R[0], F[0]); o = o.map((x, i) => tron(x, q[i], ro)); } if (sa > 0.002) { const A = v('uAcc'), U = v('uUpp'), q = toVai(h, A.map((x, i) => tron(x, U[i], hu * ns)), R[1], F[1]); o = o.map((x, i) => tron(x, q[i], sa)); }
  const k = max(ro, sa) > 0.5 ? 1 + W[2] * 0.18 : 1; return o.map((x) => x * k);
}
