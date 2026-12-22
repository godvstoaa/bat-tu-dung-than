// QUANG HỌC › MỘC — kết cấu lá và vỏ cây vẽ bằng canvas (0 byte tải). Ảnh lá: 2 × 2 nhánh nhỏ khác nhau; ảnh vỏ: màu + độ cao (alpha) để đánh gờ.
import * as THREE from 'three';
import { rngOf } from './moc-gen.js';

const TAU = Math.PI * 2;
const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${Math.max(0, Math.min(100, s))}%,${Math.max(0, Math.min(96, l))}%,${a})`;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: false })]; };

// một lá, gốc ở (0,0), ngọn về +x, dài L
function path(g, type, L) {
  g.beginPath();
  if (type === 'maple') { // 5 thuỳ nhọn
    const P = [[0, 0], [0.20, 0.10], [0.05, 0.46], [0.34, 0.27], [0.42, 0.60], [0.58, 0.24], [1, 0]]; g.moveTo(0, 0); for (const [x, y] of P.slice(1)) g.lineTo(x * L, -y * L); for (const [x, y] of P.slice(0, -1).reverse()) g.lineTo(x * L, y * L);
  } else if (type === 'fan') { g.moveTo(0, 0); g.quadraticCurveTo(L * 0.45, -L * 0.12, L * 0.72, -L * 0.62); g.quadraticCurveTo(L * 0.98, -L * 0.42, L * 0.98, -L * 0.06); g.lineTo(L * 0.74, 0); g.lineTo(L * 0.98, L * 0.06); g.quadraticCurveTo(L * 0.98, L * 0.42, L * 0.72, L * 0.62); g.quadraticCurveTo(L * 0.45, L * 0.12, 0, 0); }
  else { const W = L * ({ oval: 0.27, round: 0.44, lance: 0.145, willow: 0.075, petal: 0.42 }[type] || 0.27), a = type === 'round' ? 0.12 : 0.26, b = type === 'willow' ? 0.5 : 0.72; g.moveTo(0, 0); g.bezierCurveTo(L * a, -W * 1.25, L * b, -W * 1.05, L, 0); g.bezierCurveTo(L * b, W * 1.05, L * a, W * 1.25, 0, 0); }
  g.closePath();
}
function leaf(g, type, x, y, rot, L, c, r, k = 1) {
  const h = c[0] + (r() - 0.5) * 14, s = c[1] * (0.85 + r() * 0.3), l = c[2] * (0.80 + r() * 0.42) * k;
  g.save(); g.translate(x, y); g.rotate(rot); if (r() < 0.5) g.scale(1, -1); g.scale(1, 0.72 + r() * 0.28); // lá nghiêng: hẹp lại
  const gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, hsl(h + 4, s, l * 0.72)); gr.addColorStop(0.45, hsl(h, s, l)); gr.addColorStop(1, hsl(h - 6, s * 0.95, l * 1.16));
  path(g, type, L); g.fillStyle = gr; g.fill(); g.save(); g.clip();
  g.fillStyle = hsl(h + 6, s, l * 0.55, 0.42); g.fillRect(0, 0, L, L); // nửa lá gập xuống tối hơn
  g.strokeStyle = hsl(h - 10, s * 0.7, l * 1.55, 0.55); g.lineWidth = Math.max(1, L * 0.022); g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); g.stroke();
  if (L > 34 && type !== 'fan') { g.globalAlpha = 0.35; g.lineWidth = Math.max(0.7, L * 0.010); g.beginPath(); for (let i = 1; i < 6; i++) { const t = i / 6; g.moveTo(L * t, 0); g.lineTo(L * (t + 0.14), -L * 0.26); g.moveTo(L * t, 0); g.lineTo(L * (t + 0.14), L * 0.26); } g.stroke(); g.globalAlpha = 1; }
  g.restore(); path(g, type, L); g.strokeStyle = hsl(h + 8, s, l * 0.38, 0.55); g.lineWidth = Math.max(0.8, L * 0.014); g.stroke(); g.restore();
}
function pinnate(g, x, y, rot, L, c, r, k) { // lá kép lông chim (hoè, me, tần bì)
  g.save(); g.translate(x, y); g.rotate(rot); g.strokeStyle = hsl(c[0] + 6, c[1] * 0.7, c[2] * 0.75); g.lineWidth = Math.max(1, L * 0.012); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, L * 0.04, L, L * 0.02); g.stroke();
  const n = 7; for (let i = 0; i < n; i++) { const t = 0.16 + 0.80 * i / (n - 1), l = L * 0.24 * (1 - 0.25 * t); leaf(g, 'oval', L * t, L * 0.03 * t, -1.05 + r() * 0.2, l, c, r, k); leaf(g, 'oval', L * t, L * 0.03 * t, 1.05 - r() * 0.2, l, c, r, k); } leaf(g, 'oval', L, L * 0.02, 0, L * 0.20, c, r, k); g.restore();
}
function flower(g, x, y, R, c, r, k = 1) {
  const a0 = r() * TAU, sq = 0.62 + r() * 0.38, l = c[2] * (0.90 + r() * 0.14) * k; g.save(); g.translate(x, y); g.rotate(r() * TAU); g.scale(1, sq); for (let i = 0; i < 5; i++) { g.save(); g.rotate(a0 + i * TAU / 5); const gr = g.createLinearGradient(0, 0, R, 0); gr.addColorStop(0, hsl(c[0] - 4, c[1] * 1.15, l * 0.72)); gr.addColorStop(0.5, hsl(c[0], c[1], l * 0.96)); gr.addColorStop(1, hsl(c[0] + 4, c[1] * 0.7, Math.min(95, l * 1.08))); path(g, 'petal', R); g.fillStyle = gr; g.fill(); g.strokeStyle = hsl(c[0] - 6, c[1], l * 0.62, 0.35); g.lineWidth = 1; g.stroke(); g.restore(); }
  g.fillStyle = hsl(44, 80, 58); for (let i = 0; i < 7; i++) { const a = r() * TAU, d = R * (0.10 + r() * 0.16); g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, Math.max(1, R * 0.045), 0, TAU); g.fill(); } g.restore();
}
function twig(g, S, K, c, r) { // vẽ một nhánh trong ô S × S, gốc ở giữa cạnh dưới
  const T = K.leaf, stem = T === 'blossom' ? [16, 26, 17] : T === 'needle' ? [26, 26, 24] : [32, 24, 22], bx = S * (0.5 + (r() - 0.5) * 0.06), cx = S * (0.5 + (r() - 0.5) * 0.34), ex = S * (0.5 + (r() - 0.5) * 0.26), Y = (t) => S * (0.99 - 0.86 * t), X = (t) => (1 - t) * (1 - t) * bx + 2 * t * (1 - t) * cx + t * t * ex;
  const ang = (t) => Math.atan2(Y(t + 0.02) - Y(t), X(t + 0.02) - X(t)), line = (w) => { g.strokeStyle = hsl(...stem); g.lineCap = 'round'; for (let i = 0; i < 12; i++) { g.lineWidth = Math.max(1.5, w * (1 - i / 14)); g.beginPath(); g.moveTo(X(i / 12), Y(i / 12)); g.lineTo(X((i + 1) / 12), Y((i + 1) / 12)); g.stroke(); } };
  if (T === 'needle') { // chùm kim: gốc tối, ngọn sáng
    line(S * 0.014); g.lineCap = 'round'; for (const [n, k] of [[30, 0.55], [34, 1]]) for (let b = 0; b < n; b++) { const t = 0.10 + 0.90 * r(), x = X(t), y = Y(t), a = ang(Math.min(0.96, t)), side = r() < 0.5 ? -1 : 1; for (let i = 0; i < 9; i++) { const an = a + side * (0.25 + r() * 0.95), L = S * (0.13 + r() * 0.10) * (1 - 0.25 * t), x2 = x + Math.cos(an) * L, y2 = y + Math.sin(an) * L; const l = c[2] * (0.62 + r() * 0.62) * k; const gr = g.createLinearGradient(x, y, x2, y2); gr.addColorStop(0, hsl(c[0], c[1], l * 0.55)); gr.addColorStop(1, hsl(c[0] - 16, c[1] * 1.1, l * 1.35)); g.strokeStyle = gr; g.lineWidth = S * 0.0074; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + (r() - 0.5) * L * 0.2, (y + y2) / 2, x2, y2); g.stroke(); } }
    return;
  }
  if (T === 'frond') { // tàu dừa: sống lá giữa, lá chét thuôn dài hai bên, ngả dần về ngọn; khe hở giữa các lá chét
    const x0 = S * 0.5, yy = (t) => S * (0.992 - 0.984 * t), n = 40;
    for (const [k, off] of [[0.60, 0.5], [1, 0]]) for (let i = 0; i < n; i++) for (const sd of [-1, 1]) {
      const t = 0.035 + 0.955 * (i + off + (r() - 0.5) * 0.4) / n; if (t > 0.995 || r() < 0.025) continue; const L = S * 0.47 * Math.pow(Math.sin(Math.PI * (0.13 + 0.80 * t)), 0.62) * (0.90 + r() * 0.12), a = 1.30 - 0.86 * t + (r() - 0.5) * 0.12, W = S * 0.0074 * (1 - 0.35 * t), X0 = x0 + sd * S * 0.004, Y0 = yy(t), dx = Math.sin(a) * sd, dy = -Math.cos(a), X1 = X0 + dx * L, Y1 = Y0 + dy * L + L * 0.10, mx = X0 + dx * L * 0.5, my = Y0 + dy * L * 0.5 - L * 0.02, px = -dy, py = dx;
      const l = c[2] * (0.78 + r() * 0.40) * k, gr = g.createLinearGradient(X0, Y0, X1, Y1); gr.addColorStop(0, hsl(c[0] - 6, c[1], l * 1.12)); gr.addColorStop(0.55, hsl(c[0] + (r() - 0.5) * 10, c[1], l)); gr.addColorStop(1, hsl(c[0] - 20, c[1] * 0.95, l * 1.22)); g.fillStyle = gr; g.beginPath(); g.moveTo(X0 + px * W * 0.5, Y0 + py * W * 0.5); g.quadraticCurveTo(mx + px * W * 1.5, my + py * W * 1.5, X1, Y1); g.quadraticCurveTo(mx - px * W * 1.5, my - py * W * 1.5, X0 - px * W * 0.5, Y0 - py * W * 0.5); g.closePath(); g.fill();
      g.strokeStyle = hsl(c[0] - 14, c[1] * 0.7, l * 1.5, 0.5); g.lineWidth = Math.max(0.6, S * 0.0014); g.beginPath(); g.moveTo(X0, Y0); g.quadraticCurveTo(mx, my, X1, Y1); g.stroke();
    }
    for (let i = 0; i < 14; i++) { g.strokeStyle = hsl(66, 38, 46 - i); g.lineCap = 'round'; g.lineWidth = Math.max(1.4, S * 0.017 * (1 - i / 15)); g.beginPath(); g.moveTo(x0, yy(i / 14)); g.lineTo(x0, yy((i + 1) / 14)); g.stroke(); } return;
  }
  if (T === 'tre') { // cành tre: nhánh mảnh, ba chùm lá mũi mác xoè như bàn tay
    for (let i = 0; i < 10; i++) { g.strokeStyle = hsl(68, 30, 34); g.lineWidth = Math.max(1, S * 0.007 * (1 - i / 12)); g.beginPath(); g.moveTo(X(i / 10), Y(i / 10)); g.lineTo(X((i + 1) / 10), Y((i + 1) / 10)); g.stroke(); }
    for (const [k, off] of [[0.58, 0.06], [1, 0]]) for (const t of [0.24, 0.44, 0.64, 0.86]) { const n = 5 + Math.floor(r() * 3), a0 = ang(Math.min(0.96, t)), sd = r() < 0.5 ? -1 : 1; for (let i = 0; i < n; i++) { const a = a0 + (t > 0.8 ? 0 : sd * 0.55) + ((i + 0.5) / n - 0.5) * 2.5 + (r() - 0.5) * 0.25; leaf(g, 'willow', X(Math.max(0, t - off)) + Math.cos(a) * S * 0.02, Y(Math.max(0, t - off)) + Math.sin(a) * S * 0.02, a, S * (0.24 + r() * 0.13), c, r, k); } } return;
  }
  if (T === 'dai') { // hoa đại: chùm lá dài toả từ đầu cành mập, hoa trắng nhị vàng ở giữa
    line(S * 0.034); const hx = X(0.62), hy = Y(0.62); for (const [n, k] of [[8, 0.62], [9, 1]]) for (let i = 0; i < n; i++) { const a = (i + r() * 0.4) / n * TAU; leaf(g, 'oval', hx + Math.cos(a) * S * 0.02, hy + Math.sin(a) * S * 0.02, a, S * (0.30 + r() * 0.09), c, r, k); }
    for (let i = 0, m = 3 + Math.floor(r() * 5); i < m; i++) { const a = r() * TAU, d = S * 0.115 * Math.sqrt(r()); flower(g, hx + Math.cos(a) * d, hy + Math.sin(a) * d, S * (0.052 + r() * 0.012), [48, 46, 90], r); } return;
  }
  if (T === 'spray') { // trắc bá: nhánh dẹt phân nhánh như lông vũ
    const fr = (x, y, a, L, d, k) => { const x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L, l = c[2] * (0.70 + r() * 0.60) * k; g.strokeStyle = hsl(c[0] + (r() - 0.5) * 16, c[1], l); g.lineWidth = S * (0.010 + 0.006 * d); g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); if (d > 0) for (let i = 0; i < 5; i++) { const t = 0.18 + i * 0.19; fr(x + (x2 - x) * t, y + (y2 - y) * t, a + (i & 1 ? 1 : -1) * (0.62 + r() * 0.2), L * (0.52 - 0.22 * t), d - 1, k); } };
    g.lineCap = 'round'; for (const k of [0.55, 0.8, 1.08]) for (let i = 0; i < 8; i++) { const t = 0.04 + 0.80 * (i + r()) / 8; fr(X(t), Y(t), ang(t) + (i & 1 ? 1 : -1) * (0.45 + r() * 0.35), S * (0.34 - 0.16 * t), 2, k); } fr(X(0.7), Y(0.7), ang(0.7), S * 0.26, 2, 1.1); return;
  }
  if (T === 'blossom' && c[2] > 60) { // hoa: chùm quanh cành, ít lá non nâu đồng
    line(S * 0.020); for (const [n, k] of [[26, 0.80], [30, 1]]) for (let i = 0; i < n; i++) { const t = 0.10 + 0.88 * r(), d = S * 0.17 * Math.sqrt(r()) * (1.15 - 0.4 * t), a = r() * TAU; flower(g, X(t) + Math.cos(a) * d, Y(t) + Math.sin(a) * d, S * (0.050 + r() * 0.022), c, r, k); } for (let i = 0; i < 6; i++) { const t = 0.3 + 0.7 * r(); leaf(g, 'oval', X(t), Y(t), r() * TAU, S * 0.09, [18, 46, 40], r); } return;
  }
  // nhánh chính + 4 nhánh con toả hai bên: thẻ đầy cả ô vuông, viền lởm chởm thật, không đều răng như lông vũ
  const type = T === 'blossom' ? 'oval' : T, big = { oval: 0.185, round: 0.165, lance: 0.27, maple: 0.215, fan: 0.17, willow: 0.25, pinnate: 0.30 }[type] || 0.19, put = type === 'pinnate' ? pinnate : (G, x, y, a, L, C, R, k) => leaf(G, type, x, y, a, L, C, R, k), dens = { pinnate: 0.55, maple: 0.75, willow: 1.2 }[type] || 1;
  const stems = [[X, Y, ang, 1]]; if (type !== 'willow') for (let i = 0; i < 4; i++) { const t0 = 0.12 + i * 0.17 + r() * 0.06, sd = i & 1 ? 1 : -1, a0 = ang(t0) + sd * (0.72 + r() * 0.3), L = S * (0.46 - 0.07 * i) * (0.9 + r() * 0.2), x0 = X(t0), y0 = Y(t0), bend = -sd * 0.35; stems.push([(t) => x0 + Math.cos(a0 + bend * t) * L * t, (t) => y0 + Math.sin(a0 + bend * t) * L * t, () => a0 + bend, 0.62]); }
  for (let i = 0; i < 16 * dens; i++) { const q = stems[Math.floor(r() * stems.length)], t = 0.1 + 0.85 * r(); put(g, q[0](t) + (r() - 0.5) * S * 0.08, q[1](t) + (r() - 0.5) * S * 0.05, q[2](t) + (r() - 0.5) * 2.8, S * big * (0.8 + r() * 0.3), c, r, 0.58); } // lớp sau, tối
  for (const [x, y, a, k] of stems.slice().reverse()) { g.strokeStyle = hsl(...stem); g.lineCap = 'round'; g.lineWidth = Math.max(1.2, S * 0.012 * k); g.beginPath(); g.moveTo(x(0), y(0)); for (let i = 1; i <= 8; i++) g.lineTo(x(i / 8), y(i / 8)); g.stroke(); const n = Math.max(3, Math.round((k === 1 ? 17 : 8) * dens)); for (let i = 0; i < n; i++) { const t = Math.min(1, (k === 1 ? 0.10 : 0.22) + 0.90 * (i + r() * 0.5) / n), sd = i & 1 ? 1 : -1, sp = (type === 'willow' ? 0.42 : 0.95) * (1 - 0.6 * t); put(g, x(t), y(t), a(Math.min(0.97, t)) + sd * (sp + (r() - 0.5) * 0.6), S * big * (1 - 0.25 * t) * (0.82 + r() * 0.34), c, r, 1); } }
}
const TEX = new Map();
export function leafAtlas(kind, K, season, size) {
  const key = `${K.leaf}|${K.col[season]}|${size}`; if (TEX.has(key)) return TEX.get(key);
  const [cn, g] = cv(size, size), S = size / 2, r = rngOf(kind.length * 97 + season * 13 + 5), c = K.col[season];
  for (let i = 0; i < 4; i++) { g.save(); g.beginPath(); g.rect((i & 1) * S + 2, (i >> 1) * S + 2, S - 4, S - 4); g.clip(); g.translate((i & 1) * S, (i >> 1) * S); twig(g, S, K, c, r); g.restore(); }
  g.fillStyle = hsl(30, 22, 24); g.fillRect(0, size - Math.max(3, size * 0.0058), Math.max(3, size * 0.0058), Math.max(3, size * 0.0058)); // ô đặc cho vỏ (moc-gen OPAQUE)
  const t = new THREE.CanvasTexture(cn); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.name = `moc-la-${kind}`; TEX.set(key, t); return t;
}
/** Vỏ cây 128 × 256, lặp được; alpha = độ cao. nut: nứt dọc sâu · thong: vảy lớn đỏ nâu · dao: vân ngang bóng · bach: nhẵn, loang sáng */
export function barkTexture(type) {
  if (TEX.has(type)) return TEX.get(type);
  const W = 128, H = 256, D = new Uint8Array(W * H * 4), r = rngOf(type.charCodeAt(0) * 31 + 7), lat = new Float32Array(4096); for (let i = 0; i < 4096; i++) lat[i] = r();
  const vn = (x, y, px, py, o) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), q = (a, b) => lat[((((a % px) + px) % px) * 57 + (((b % py) + py) % py) * 131 + o * 911) & 4095]; return (q(xi, yi) * (1 - u) + q(xi + 1, yi) * u) * (1 - v) + (q(xi, yi + 1) * (1 - u) + q(xi + 1, yi + 1) * u) * v; };
  const cell = (x, y, px, py) => { let a = 9, b = 9, id = 0; const xi = Math.floor(x), yi = Math.floor(y); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = (((xi + i) % px) + px) % px, cy = (((yi + j) % py) + py) % py, k = (cx * 73 + cy * 179) & 4095, d = Math.hypot(xi + i + lat[k] * 0.9 - x, yi + j + lat[(k + 1777) & 4095] * 0.9 - y); if (d < a) { b = a; a = d; id = k; } else if (d < b) b = d; } return [b - a, lat[id]]; };
  const C = { nut: [[0.115, 0.090, 0.068], [0.30, 0.255, 0.205]], thong: [[0.090, 0.050, 0.034], [0.34, 0.205, 0.135]], dao: [[0.070, 0.044, 0.038], [0.225, 0.150, 0.125]], bach: [[0.20, 0.185, 0.155], [0.42, 0.40, 0.35]], dua: [[0.105, 0.088, 0.070], [0.345, 0.310, 0.255]], tre: [[0.070, 0.082, 0.024], [0.285, 0.330, 0.105]] }[type];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, w = (vn(u * 4, v * 4, 4, 4, 1) - 0.5) * 0.10; let h, m = vn(u * 8, v * 16, 8, 16, 2) * 0.6 + vn(u * 32, v * 48, 32, 48, 3) * 0.4;
    if (type === 'nut') { const a = 1 - Math.abs(vn((u + w) * 9, v * 3, 9, 3, 4) * 2 - 1), b = 1 - Math.abs(vn((u - w) * 17, v * 6, 17, 6, 5) * 2 - 1); h = 1 - Math.pow(a, 5) * 0.85 - Math.pow(b, 6) * 0.45; h = h * 0.8 + m * 0.2; }
    else if (type === 'thong') { const [e, id] = cell((u + w) * 5, v * 7, 5, 7); h = Math.min(1, e * 3.2) * (0.62 + id * 0.38) * 0.85 + m * 0.15; }
    else if (type === 'tre') { const f = (v * 4) % 1, e = Math.min(f, 1 - f); h = 0.62 + (m - 0.5) * 0.16 + (e < 0.035 ? 0.34 : 0) - (e > 0.035 && e < 0.075 ? 0.42 : 0) + 0.10 * f; }
    else if (type === 'dua') { const f = (v * 9 + (vn(u * 4, v * 9, 4, 9, 4) - 0.5) * 0.35 + 9) % 1, e = Math.min(f, 1 - f), c = 1 - Math.abs(vn(u * 11, v * 5, 11, 5, 5) * 2 - 1); h = 0.30 + 0.55 * Math.min(1, e * 7) + 0.10 * f - Math.pow(c, 9) * 0.30 + (m - 0.5) * 0.22; }
    else if (type === 'dao') { const b = vn(u * 3, v * 40, 3, 40, 6), l = Math.pow(1 - Math.abs(b * 2 - 1), 8) * (vn(u * 7, v * 22, 7, 22, 7) > 0.52 ? 1 : 0.15); h = 0.50 + 0.38 * l + (m - 0.5) * 0.25; }
    else { const p = vn((u + w) * 3, v * 4, 3, 4, 8); h = 0.62 + (p - 0.5) * 0.5 + (m - 0.5) * 0.22 - Math.pow(1 - Math.abs(vn(u * 5, v * 14, 5, 14, 9) * 2 - 1), 14) * 0.4; }
    h = Math.max(0, Math.min(1, h)); const k = h * (0.86 + 0.28 * m), o = (y * W + x) * 4; for (let q = 0; q < 3; q++) D[o + q] = Math.round(255 * Math.sqrt(C[0][q] + (C[1][q] - C[0][q]) * k)); D[o + 3] = Math.round(h * 255);
  }
  const t = new THREE.DataTexture(D, W, H, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.name = `moc-vo-${type}`; TEX.set(type, t); return t;
}
