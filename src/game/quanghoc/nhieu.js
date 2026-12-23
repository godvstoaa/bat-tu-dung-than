// QUANG HỌC › nhiễu và số ngẫu nhiên cho bộ dựng khối (daobay.js, dada.js) — thuần số, chạy được trong Node.
export const TAU = Math.PI * 2, kep = (x, a, b) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = kep((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Băm ba số nguyên → 0 … 1. */
export const bam = (x, y, s) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Nhiễu gradien hai chiều, −1 … 1. */
export function gn(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (a, b) => { const t = bam(i + a, j + b, s) * TAU; return Math.cos(t) * (fx - a) + Math.sin(t) * (fy - b); };
  const p = g(0, 0) + (g(1, 0) - g(0, 0)) * u, q = g(0, 1) + (g(1, 1) - g(0, 1)) * u; return (p + (q - p) * v) * 1.42;
}
/** Nhiễu gờ: 1 trên sống, thấp dần hai bên. */
export const go = (x, y, s) => 1 - Math.abs(gn(x, y, s));
/** Giá trị lớn hơn, chỗ gặp nhau bo mềm bề rộng k. */
export const maxMem = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
