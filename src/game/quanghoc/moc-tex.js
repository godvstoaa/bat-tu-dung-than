// ============================================================================
//  QUANG HỌC › MỘC — KẾT CẤU LÁ VÀ VỎ CÂY vẽ bằng mã (0 byte tải). Không dùng three: chạy trong Worker (moc-tho.js) hoặc ở luồng chính.
//
//  Ảnh lá: 2 × 2 nhánh nhỏ khác nhau. Mỗi nhánh có trục, nhánh bên so le, nhánh con; lá ĐÚNG CỠ THẬT (4–15 cm) mọc dọc nhánh, đóng dấu từ kho lá vẽ sẵn.
//  Trước 23/12: ~18 lá to gấp ba lấp kín cả tấm → mỗi tấm 70 cm đọc ra thành MỘT chiếc lá khổng lồ. Nay 150–300 lá, viền là các «ngón» lá tách nhau, trời lọt qua kẽ.
//  HƯỚNG TỪNG LÁ nằm trong kênh alpha: trong lòng lá alpha = 0,6 + 0,37 · mã, mã = góc nghiêng của phiến lá (hai nửa gập hai mã) → shader nghiêng pháp tuyến
//  theo từng lá, tán lấp lánh như thật mà không tốn thêm ảnh nào. alpha = 1 nghĩa là không nghiêng.
//  Ảnh vỏ: màu + độ cao (alpha) để đánh gờ.
// ============================================================================
import { rngOf } from './moc-gen.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, floor, round, sqrt, pow, ceil } = Math;
const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${max(0, min(100, s))}%,${max(0, min(96, l))}%,${a})`;
const bang = (w, h) => (typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h));
const but = (c) => c.getContext('2d', { willReadFrequently: true });
const tra = (...L) => { for (const c of L) c.width = c.height = 0; }; // trả vùng nhớ ngay: đợi trình duyệt tự dọn thì mỗi ảnh lá treo thêm 10 MB

// ------------------------------------------------------------------------------------------------- một lá, gốc ở (0,0), ngọn về +x, dài L
function path(g, type, L) {
  g.beginPath();
  if (type === 'maple') { // 5 thuỳ nhọn
    const P = [[0, 0], [0.20, 0.10], [0.05, 0.46], [0.34, 0.27], [0.42, 0.60], [0.58, 0.24], [1, 0]]; g.moveTo(0, 0); for (const [x, y] of P.slice(1)) g.lineTo(x * L, -y * L); for (const [x, y] of P.slice(0, -1).reverse()) g.lineTo(x * L, y * L);
  } else if (type === 'fan') { g.moveTo(0, 0); g.quadraticCurveTo(L * 0.45, -L * 0.12, L * 0.72, -L * 0.62); g.quadraticCurveTo(L * 0.98, -L * 0.42, L * 0.98, -L * 0.06); g.lineTo(L * 0.74, 0); g.lineTo(L * 0.98, L * 0.06); g.quadraticCurveTo(L * 0.98, L * 0.42, L * 0.72, L * 0.62); g.quadraticCurveTo(L * 0.45, L * 0.12, 0, 0); }
  else if (type === 'petal') { const W = L * 0.40; g.moveTo(0, 0); g.bezierCurveTo(L * 0.20, -W * 1.15, L * 0.80, -W * 1.25, L, -L * 0.10); g.lineTo(L * 0.88, 0); g.lineTo(L, L * 0.10); g.bezierCurveTo(L * 0.80, W * 1.25, L * 0.20, W * 1.15, 0, 0); } // cánh anh đào: đầu cánh khuyết
  else { const W = L * ({ oval: 0.27, round: 0.44, lance: 0.145, willow: 0.080 }[type] || 0.27), a = type === 'round' ? 0.12 : 0.26, b = type === 'willow' ? 0.5 : 0.72; g.moveTo(0, 0); g.bezierCurveTo(L * a, -W * 1.25, L * b, -W * 1.05, L, 0); g.bezierCurveTo(L * b, W * 1.05, L * a, W * 1.25, 0, 0); }
  g.closePath();
}
function leaf(g, type, L, c, r, k = 1) {
  const h = c[0] + (r() - 0.5) * 16, s = c[1] * (0.85 + r() * 0.3), l = c[2] * (0.84 + r() * 0.34) * k;
  g.save(); g.scale(1, 0.66 + r() * 0.34); // lá nghiêng: hẹp lại
  const gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, hsl(h + 4, s, l * 0.76)); gr.addColorStop(0.45, hsl(h, s, l)); gr.addColorStop(1, hsl(h - 6, s * 0.95, l * 1.12));
  path(g, type, L); g.fillStyle = gr; g.fill(); g.save(); g.clip();
  g.fillStyle = hsl(h + 6, s, l * 0.62, 0.34); g.fillRect(0, 0, L, L); // nửa lá gập xuống tối hơn
  g.strokeStyle = hsl(h - 10, s * 0.7, l * 1.5, 0.55); g.lineWidth = max(0.8, L * 0.024); g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); g.stroke();
  if (L > 30 && type !== 'fan') { g.globalAlpha = 0.30; g.lineWidth = max(0.6, L * 0.010); g.beginPath(); for (let i = 1; i < 6; i++) { const t = i / 6; g.moveTo(L * t, 0); g.lineTo(L * (t + 0.14), -L * 0.26); g.moveTo(L * t, 0); g.lineTo(L * (t + 0.14), L * 0.26); } g.stroke(); g.globalAlpha = 1; }
  g.restore(); path(g, type, L); g.strokeStyle = hsl(h + 8, s, l * 0.48, 0.42); g.lineWidth = max(0.6, L * 0.012); g.stroke(); g.restore();
}
function pinnate(g, L, c, r, k) { // lá kép lông chim (hoè, me, tần bì): 13 lá chét
  const w = (t) => L * 0.035 * sin(t * 2.6); g.strokeStyle = hsl(c[0] + 6, c[1] * 0.7, c[2] * 0.70 * k); g.lineWidth = max(0.9, L * 0.010); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.4, L * 0.05, L * 0.82, w(0.9)); g.stroke();
  const n = 6, mot = (x, y, a, l) => { g.save(); g.translate(x, y); g.rotate(a); leaf(g, 'oval', l, c, r, k); g.restore(); };
  for (let i = 0; i < n; i++) { const t = 0.17 + 0.66 * i / (n - 1), l = L * 0.205 * (1 - 0.30 * abs(t - 0.45)); mot(L * t, w(t), -1.0 + r() * 0.25, l); mot(L * t, w(t), 1.0 - r() * 0.25, l); } mot(L * 0.82, w(0.9), 0, L * 0.18);
}
function flower(g, R, c, r, k) { // năm cánh, tâm hồng đậm, nhị vàng
  const l = c[2] * (0.94 + r() * 0.09) * k, s = c[1]; g.save(); g.rotate(r() * TAU); g.scale(1, 0.55 + r() * 0.45); const a0 = r() * TAU;
  for (let i = 0; i < 5; i++) { g.save(); g.rotate(a0 + i * TAU / 5); const gr = g.createLinearGradient(0, 0, R, 0); gr.addColorStop(0, hsl(c[0] - 6, s * 1.25, l * 0.74)); gr.addColorStop(0.42, hsl(c[0], s, l * 0.97)); gr.addColorStop(1, hsl(c[0] + 3, s * 0.8, min(95, l * 1.05))); path(g, 'petal', R); g.fillStyle = gr; g.fill(); g.strokeStyle = hsl(c[0] - 6, s * 0.9, l * 0.80, 0.55); g.lineWidth = max(0.5, R * 0.035); g.stroke(); g.restore(); }
  g.fillStyle = hsl(c[0] - 14, s * 0.95, 48 * k); g.beginPath(); g.arc(0, 0, R * 0.13, 0, TAU); g.fill(); g.fillStyle = hsl(46, 78, 62 * k); for (let i = 0; i < 7; i++) { const a = r() * TAU, d = R * (0.16 + r() * 0.18); g.beginPath(); g.arc(cos(a) * d, sin(a) * d, max(0.6, R * 0.045), 0, TAU); g.fill(); } g.restore();
}

// ------------------------------------------------------------------------------------------------- kho dấu: lá vẽ sẵn + bản mã hướng cùng hình
const maMau = (v) => `rgb(${round(max(0, min(1, v)) * 255)},0,0)`;
/** n dấu, mỗi dấu trong ô w × h; tâm quay (px, h/2). ve(g, i): vẽ dấu thứ i với gốc ở tâm quay. mui: số múi mang mã riêng (2 = hai nửa lá, 5 = năm cánh hoa) */
function kho(n, w, h, px, r, ve, mui = 2) {
  w = ceil(w); h = ceil(h); const c = bang(w * n, h), d = bang(w * n, h), q = bang(w * n, h), g = but(c), m = but(d), z = but(q);
  const o = (b, i) => { b.save(); b.beginPath(); b.rect(i * w + 1, 1, w - 2, h - 2); b.clip(); b.translate(i * w + px, h / 2); };
  for (let i = 0; i < n; i++) {
    o(g, i); ve(g, i); g.restore(); const v = r(); o(z, i);
    if (mui === 2) { z.fillStyle = maMau(v); z.fillRect(-w, -h, w * 2, h); z.fillStyle = maMau((v + 0.22) % 1); z.fillRect(-w, 0, w * 2, h); } else for (let e = 0; e < mui; e++) { z.fillStyle = maMau((v + e / mui) % 1); z.beginPath(); z.moveTo(0, 0); z.arc(0, 0, w + h, e / mui * TAU, (e + 1) / mui * TAU + 0.02); z.fill(); } z.restore();
  }
  m.drawImage(c, 0, 0); m.globalCompositeOperation = 'source-in'; m.drawImage(q, 0, 0); tra(q); return { n, w, h, px, c, d }; // giữ hình của lá, thay màu bằng mã
}
/** Đóng một dấu vào cả hai bảng (màu, mã hướng) */
function dong(o, K, i, x, y, a, s, lat) { for (const [g, c] of [[o.g, K.c], [o.m, K.d]]) { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, lat ? -s : s); g.drawImage(c, i * K.w, 0, K.w, K.h, -K.px, -K.h / 2, K.w, K.h); g.restore(); } }

// ------------------------------------------------------------------------------------------------- khung một nhánh nhỏ
/** Đoạn cành cong: o(t) trả vị trí + hướng, t ∈ [0, 1] */
function cong(x, y, a, L, uon) { const n = 14, X = [x], Y = [y], A = [a]; for (let i = 1; i <= n; i++) { const b = a + uon * i / n; X.push(X[i - 1] + cos(b) * L / n); Y.push(Y[i - 1] + sin(b) * L / n); A.push(b); } return { L, X, Y, A, n, o(t) { const f = min(n - 1e-4, max(0, t * n)), i = floor(f), u = f - i; return [X[i] + (X[i + 1] - X[i]) * u, Y[i] + (Y[i + 1] - Y[i]) * u, A[i] + (A[i + 1] - A[i]) * u]; } }; }
/** Khung trong ô S × S, gốc ở giữa cạnh dưới: trục + nhánh bên so le + nhánh con. le: lề để lá không chạm mép ô (thẻ không bị cắt thẳng). */
function khung(S, r, { phu = 7, xoe = 0.85, dai = 0.42, con = 2, le = 0.10 }) {
  const tr = cong(S * (0.5 + (r() - 0.5) * 0.05), S * 0.99, -Math.PI / 2 + (r() - 0.5) * 0.30, S * (0.96 - le), (r() - 0.5) * 0.45), T = [{ ...tr, bac: 0 }], sg = r() < 0.5 ? 1 : -1;
  const vua = (x, y, a, L) => { const m = S * le, cx = cos(a), sy = sin(a); let k = L; if (cx > 0.05) k = min(k, (S - m - x) / cx); if (cx < -0.05) k = min(k, (x - m) / -cx); if (sy < -0.05) k = min(k, (y - m) / -sy); if (sy > 0.05) k = min(k, (S - m * 0.6 - y) / sy); return max(S * 0.03, k); };
  for (let i = 0; i < phu; i++) {
    const t = 0.09 + 0.80 * (i + 0.15 + r() * 0.5) / phu, sd = (i & 1 ? 1 : -1) * sg, [x, y, a] = tr.o(t), b = a + sd * (xoe + (r() - 0.5) * 0.35), L = vua(x, y, b, S * dai * (1 - 0.52 * t) * (0.80 + r() * 0.35)), q = cong(x, y, b, L, -sd * (0.25 + r() * 0.35)); T.push({ ...q, bac: 1 });
    for (let j = 0; j < con; j++) { const u = 0.30 + 0.45 * (j + r() * 0.6) / max(1, con), s2 = (j & 1 ? 1 : -1) * sd, [x2, y2, a2] = q.o(u), e = a2 + s2 * (xoe * 0.85 + (r() - 0.5) * 0.3), L2 = vua(x2, y2, e, L * (0.52 - 0.22 * u) * (0.8 + r() * 0.4)); T.push({ ...cong(x2, y2, e, L2, -s2 * 0.3), bac: 2 }); }
  }
  return T;
}
const veCanh = (g, S, T, mau, day) => { g.lineCap = 'round'; for (const c of T) { const w = day * S * [1, 0.55, 0.36][c.bac]; for (let i = 0; i < c.n; i++) { g.strokeStyle = hsl(mau[0], mau[1], mau[2] * (0.85 + 0.3 * (i & 1))); g.lineWidth = max(0.8, w * (1 - 0.72 * i / c.n)); g.beginPath(); g.moveTo(c.X[i], c.Y[i]); g.lineTo(c.X[i + 1], c.Y[i + 1]); g.stroke(); } } };

/** Khối: gốc mỗi nhánh con tối (bị che), ngọn sáng (đón nắng). Lá trộn vào nhau khi thu nhỏ, còn mảng sáng tối cỡ nhánh thì ở lại → từ 30 m trở đi thẻ vẫn có khối. */
function khoi(g, S, Q, c, toi = 0.56, sang = 0.30) {
  g.save(); g.globalCompositeOperation = 'source-atop'; const dom = (x, y, R, mau, a) => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, hsl(...mau, a)); q.addColorStop(1, hsl(...mau, 0)); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); };
  for (const q of Q) for (const t of q.bac === 0 ? [0.25, 0.50, 0.72] : q.bac === 1 ? [0.18] : []) { const [x, y] = q.o(t); dom(x, y, S * (q.bac ? 0.10 : 0.13), [c[0] + 8, min(90, c[1] * 1.35), c[2] * 0.26], toi); }
  for (const q of Q) if (q.bac < 2) { const [x, y] = q.o(0.92); dom(x, y - S * 0.012, S * 0.105, [c[0] - 12, c[1], min(92, c[2] * 1.55)], sang); } g.restore();
}
// L: cỡ lá (phần của cạnh ô) · gap: khoảng cách hai lá (× cỡ lá) · goc: góc lá so với cành · phu, con: số nhánh bên, nhánh con · xoe, dai: độ xoè, độ dài nhánh bên
const LA = {
  oval: { L: 0.092, gap: 0.38, goc: 0.85, phu: 8, con: 2, xoe: 0.94, dai: 0.52, le: 0.10 }, round: { L: 0.088, gap: 0.48, goc: 1.0, phu: 8, con: 2, xoe: 0.92, dai: 0.50, le: 0.10 }, lance: { L: 0.165, gap: 0.24, goc: 0.66, phu: 7, con: 1, xoe: 0.92, dai: 0.46, le: 0.15 },
  maple: { L: 0.118, gap: 0.50, goc: 1.05, phu: 7, con: 2, xoe: 0.98, dai: 0.52, le: 0.12 }, fan: { L: 0.076, gap: 0.42, goc: 1.05, phu: 8, con: 2, xoe: 0.92, dai: 0.52, le: 0.09, chum: 1 }, pinnate: { L: 0.235, gap: 0.21, goc: 0.95, phu: 6, con: 1, xoe: 0.95, dai: 0.44, le: 0.18 },
};
/** Vẽ một nhánh trong ô S × S; B: kho dấu của loài (dựng một lần cho cả bốn ô) */
function twig(o, S, K, c, r, B) {
  const T = K.leaf, g = o.g, stem = T === 'blossom' ? [14, 24, 20] : T === 'needle' ? [26, 28, 25] : [32, 24, 24], bat = (b) => floor(r() * B[b].n);
  if (T === 'needle') { // thông: mỗi đầu cành một CHÙM kim toả tròn, giữa các chùm là khoảng trống
    const Q = khung(S, r, { phu: 6, con: 1, xoe: 0.98, dai: 0.60, le: 0.13 }), dat = (k) => { for (const q of Q) for (const t of q.bac === 0 ? [0.66, 1] : [1]) { if (!k && r() < 0.35) continue; const [x, y, a] = q.o(t), e = k ? 0 : S * 0.05; dong(o, B[k], bat(k), x + (r() - 0.5) * e, y + (r() - 0.5) * e, a + (r() - 0.5) * 0.5, 0.80 + r() * 0.35, r() < 0.5); } };
    dat(0); veCanh(g, S, Q, stem, 0.016); dat(1); khoi(g, S, Q, c, 0.50, 0.22); return;
  }
  if (T === 'spray') { // trắc bá: nhánh dẹt phân nhánh như lông vũ, nhiều lớp
    const Q = khung(S, r, { phu: 8, con: 1, xoe: 0.62, dai: 0.44, le: 0.20 }); veCanh(g, S, Q, stem, 0.012);
    for (let k = 0; k < 3; k++) for (const q of Q) { const n = [7, 4, 2][q.bac]; for (let i = 0; i < n; i++) { const [x, y, a] = q.o((i + 0.4 + r() * 0.5) / n * 0.92), e = S * 0.03 * (2 - k); if (k < 2 && r() < 0.3) continue; dong(o, B[k], bat(k), x + (r() - 0.5) * e, y + (r() - 0.5) * e, a + (i & 1 ? 1 : -1) * (0.15 + r() * 0.45), 0.72 + r() * 0.4, r() < 0.5); } } khoi(g, S, Q, c, 0.55, 0.28); return;
  }
  if (T === 'frond') { // tàu dừa: sống lá giữa, lá chét thuôn dài hai bên, ngả dần về ngọn; khe hở giữa các lá chét
    const x0 = S * 0.5, yy = (t) => S * (0.992 - 0.984 * t), n = 40;
    for (const [k, off] of [[0.60, 0.5], [1, 0]]) for (let i = 0; i < n; i++) for (const sd of [-1, 1]) {
      const t = 0.035 + 0.955 * (i + off + (r() - 0.5) * 0.4) / n; if (t > 0.995 || r() < 0.025) continue; const L = S * 0.47 * pow(sin(Math.PI * (0.13 + 0.80 * t)), 0.62) * (0.90 + r() * 0.12), a = 1.30 - 0.86 * t + (r() - 0.5) * 0.12, W = S * 0.0074 * (1 - 0.35 * t), X0 = x0 + sd * S * 0.004, Y0 = yy(t), dx = sin(a) * sd, dy = -cos(a), X1 = X0 + dx * L, Y1 = Y0 + dy * L + L * 0.10, mx = X0 + dx * L * 0.5, my = Y0 + dy * L * 0.5 - L * 0.02, px = -dy, py = dx;
      const l = c[2] * (0.78 + r() * 0.40) * k, gr = g.createLinearGradient(X0, Y0, X1, Y1), hinh = (G) => { G.beginPath(); G.moveTo(X0 + px * W * 0.5, Y0 + py * W * 0.5); G.quadraticCurveTo(mx + px * W * 1.5, my + py * W * 1.5, X1, Y1); G.quadraticCurveTo(mx - px * W * 1.5, my - py * W * 1.5, X0 - px * W * 0.5, Y0 - py * W * 0.5); G.closePath(); G.fill(); };
      gr.addColorStop(0, hsl(c[0] - 6, c[1], l * 1.12)); gr.addColorStop(0.55, hsl(c[0] + (r() - 0.5) * 10, c[1], l)); gr.addColorStop(1, hsl(c[0] - 20, c[1] * 0.95, l * 1.22)); g.fillStyle = gr; hinh(g); o.m.fillStyle = maMau(r()); hinh(o.m);
      g.strokeStyle = hsl(c[0] - 14, c[1] * 0.7, l * 1.5, 0.5); g.lineWidth = max(0.6, S * 0.0014); g.beginPath(); g.moveTo(X0, Y0); g.quadraticCurveTo(mx, my, X1, Y1); g.stroke();
    }
    for (let i = 0; i < 14; i++) { g.strokeStyle = hsl(66, 38, 46 - i); g.lineCap = 'round'; g.lineWidth = max(1.4, S * 0.017 * (1 - i / 15)); g.beginPath(); g.moveTo(x0, yy(i / 14)); g.lineTo(x0, yy((i + 1) / 14)); g.stroke(); } return;
  }
  if (T === 'tre') { // cành tre: nhánh mảnh, các chùm lá mũi mác xoè như bàn tay
    const Q = khung(S, r, { phu: 6, con: 1, xoe: 0.70, dai: 0.40, le: 0.17 }), dat = (b, bo) => { for (const q of Q) for (const t of q.bac === 0 ? [0.30, 0.52, 0.76, 1] : [0.45, 1]) { if (r() < bo) continue; const [x, y, a] = q.o(t), n = 4 + floor(r() * 3); for (let i = 0; i < n; i++) dong(o, B[b], bat(b), x, y, a + ((i + 0.5) / n - 0.5) * 2.3 + (r() - 0.5) * 0.3, 0.75 + r() * 0.4, r() < 0.5); } };
    dat(0, 0.4); veCanh(g, S, Q, [68, 30, 36], 0.008); dat(1, 0.1); return;
  }
  if (T === 'dai') { // hoa đại: chùm lá dài toả từ đầu cành mập, hoa trắng nhị vàng ở giữa
    const Q = [{ ...cong(S * 0.5, S * 0.99, -Math.PI / 2 + (r() - 0.5) * 0.2, S * 0.44, (r() - 0.5) * 0.3), bac: 0 }], [hx, hy] = Q[0].o(1); veCanh(g, S, Q, stem, 0.040); for (const [n, b] of [[8, 0], [9, 1]]) for (let i = 0; i < n; i++) dong(o, B[b], bat(b), hx, hy, (i + r() * 0.4) / n * TAU, 0.85 + r() * 0.3, r() < 0.5);
    for (let i = 0, m = 3 + floor(r() * 5); i < m; i++) { const a = r() * TAU, d = S * 0.115 * sqrt(r()); dong(o, B[2], bat(2), hx + cos(a) * d, hy + sin(a) * d, 0, 0.9 + r() * 0.2); } return;
  }
  if (T === 'willow') { // liễu: chín tơ mảnh buông song song, lá hẹp xuôi theo tơ
    const Q = [], m = 9; for (let i = 0; i < m; i++) { const x = S * (0.16 + 0.68 * (i + 0.2 + r() * 0.6) / m); Q.push({ ...cong(x, S * 0.99, -Math.PI / 2 - (0.5 - x / S) * 0.25 + (r() - 0.5) * 0.10, S * (0.68 + r() * 0.22), (r() - 0.5) * 0.35), bac: 1 }); }
    const dat = (b, bo) => { for (const q of Q) { const n = round(q.L / (S * 0.022)); for (let i = 0; i < n; i++) { if (r() < bo) continue; const t = (i + r() * 0.6) / n, [x, y, a] = q.o(t); dong(o, B[b], bat(b), x, y, a + (i & 1 ? 1 : -1) * (0.30 + r() * 0.35), (0.75 + r() * 0.4) * (1 - 0.3 * t * t), r() < 0.5); } } };
    dat(0, 0.55); veCanh(g, S, Q, [58, 30, 34], 0.007); dat(1, 0.12); return;
  }
  if (T === 'blossom' && c[2] > 60) { // hoa: từng chùm tròn 4–8 bông dọc cành, vài lá non nâu đồng; cành lộ giữa các chùm
    const Q = khung(S, r, { phu: 8, con: 2, xoe: 0.98, dai: 0.54, le: 0.09 }), C = []; veCanh(g, S, Q, stem, 0.018);
    for (const q of Q) { const n = max(1, round(q.L / (S * 0.066))), b0 = q.bac ? 0.20 : 0.16; for (let i = 0; i < n; i++) { const [x, y] = q.o(b0 + (1 - b0) * (i + 0.3 + r() * 0.65) / n); if (r() < 0.93) C.push([x, y]); } }
    const rai = (x, y, n, R, b, k0) => { for (let i = 0; i < n; i++) { const a = r() * TAU, d = S * R * sqrt(r()), k = b(); dong(o, B[k], bat(k), x + cos(a) * d, y + sin(a) * d, 0, k0 + r() * 0.4); } };
    for (const [x, y] of C) if (r() < 0.8) rai(x + S * 0.008, y + S * 0.010, 4, 0.050, () => 0, 0.80);
    for (const [x, y] of C) { rai(x, y, 4 + floor(r() * 5), 0.044, () => (r() < 0.42 ? 1 : 2), 0.80); if (r() < 0.16) dong(o, B[3], bat(3), x, y, r() * TAU, 0.8 + r() * 0.4, r() < 0.5); } khoi(g, S, Q, [c[0] - 8, c[1] * 0.9, 150], 0.42, 0.40); return;
  }
  // cây lá rộng: lá mọc so le hai bên mọi nhánh, ngọn nhánh là lá non nhỏ và sáng hơn
  const P = LA[T === 'blossom' ? 'oval' : T] || LA.oval, L = P.L * S, Q = khung(S, r, P);
  const dat = (lop) => { for (const q of Q) {
    const b0 = q.bac === 0 ? 0.22 : 0.10, n = max(2, round(q.L * (1 - b0) / (L * P.gap) * (lop ? 1 : 0.62)));
    for (let i = 0; i <= n; i++) {
      const cuoi = i === n, t = b0 + (1 - b0) * (cuoi ? 1 : (i + r() * 0.5) / n), [x, y, a] = q.o(t), sd = i & 1 ? 1 : -1, e = lop ? 0 : S * 0.030, k = (0.76 + r() * 0.36) * (cuoi ? 0.92 : 1 - 0.18 * t * (q.bac ? 1 : 0.4)), b = lop ? (r() < 0.40 - 0.25 * t ? 1 : 2) : 0;
      for (let u = 0; u < (P.chum && !cuoi ? 2 : 1); u++) dong(o, B[b], bat(b), x + (r() - 0.5) * e, y + (r() - 0.5) * e, a + (cuoi ? (r() - 0.5) * 0.4 : (u ? -sd : sd) * P.goc * (1 - 0.35 * t) + (r() - 0.5) * 0.55), k, r() < 0.5);
    }
  } };
  dat(0); veCanh(g, S, Q, stem, 0.013); dat(1); khoi(g, S, Q, c);
}
/** Kho dấu của một loài: các lớp tối (trong tán) → sáng (ngoài tán) */
function khoLoai(K, c, S, r) {
  const T = K.leaf;
  if (T === 'frond') return [];
  if (T === 'needle') { const L = S * 0.118; return [0.56, 1].map((k) => kho(6, S * 0.35, S * 0.27, S * 0.215, r, (g) => { // một chùm: 0,165 S đầu cành, kim toả 20°–72°
    g.lineCap = 'round'; for (const [n, m] of [[70, 0.62], [84, 1]]) for (let i = 0; i < n; i++) { const t = r(), x = (t - 1) * S * 0.165, a = (i & 1 ? 1 : -1) * (1.65 - 1.25 * t + (r() - 0.5) * 0.60), l = L * (0.72 + r() * 0.38), x2 = x + cos(a) * l, y2 = sin(a) * l, s = c[2] * (0.72 + r() * 0.52) * k * m, gr = g.createLinearGradient(x, 0, x2, y2); gr.addColorStop(0, hsl(c[0], c[1], s * 0.62)); gr.addColorStop(1, hsl(c[0] - 12, c[1] * 1.05, s * 1.22)); g.strokeStyle = gr; g.lineWidth = max(1, S * 0.0030); g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + cos(a) * l * 0.55, sin(a) * l * 0.60, x2, y2); g.stroke(); }
    g.fillStyle = hsl(34, 34, 40 * k); g.beginPath(); g.ellipse(S * 0.004, 0, S * 0.012, S * 0.0052, 0, 0, TAU); g.fill(); }, 9)); } // búp non
  if (T === 'spray') { const L = S * 0.25; return [0.52, 0.80, 1.10].map((k) => kho(5, L * 1.12 + 6, L * 0.92, 3, r, (g) => { g.lineCap = 'round'; const fr = (x, y, a, l, d) => { const x2 = x + cos(a) * l, y2 = y + sin(a) * l, s = c[2] * (0.74 + r() * 0.52) * k; g.strokeStyle = hsl(c[0] + (r() - 0.5) * 16, c[1], s); g.lineWidth = max(0.9, S * (0.0052 + 0.0034 * d)); g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); if (d > 0) for (let i = 0, n = d > 1 ? 8 : 5; i < n; i++) { const t = 0.14 + 0.82 * i / n; fr(x + (x2 - x) * t, y + (y2 - y) * t, a + (i & 1 ? 1 : -1) * (0.60 + r() * 0.18), l * (d > 1 ? 0.46 - 0.26 * t : 0.40 - 0.16 * t), d - 1); } }; fr(0, 0, 0, L, 2); })); }
  const don = (n, t, L, cao, ks) => ks.map((k) => kho(n, L + 6, S * cao + 6, 3, r, (g) => leaf(g, t, L, c, r, k)));
  if (T === 'tre') return don(8, 'willow', S * 0.185, 0.04, [0.60, 1]);
  if (T === 'willow') return don(8, 'willow', S * 0.128, 0.034, [0.62, 1]);
  if (T === 'dai') return [...don(6, 'oval', S * 0.36, 0.24, [0.62, 1]), kho(6, S * 0.14, S * 0.14, S * 0.07, r, (g) => flower(g, S * 0.058, [48, 40, 92], r, 1), 5)];
  if (T === 'blossom' && c[2] > 60) { const R = S * 0.0265; return [...[0.74, 0.90, 1].map((k) => kho(12, R * 2 + 6, R * 2 + 6, R + 3, r, (g) => flower(g, R, c, r, k), 5)), kho(5, S * 0.075 + 6, S * 0.06, 3, r, (g) => leaf(g, 'oval', S * 0.075, [20, 44, 40], r, 1))]; }
  const t = T === 'blossom' ? 'oval' : T, L = (LA[t] || LA.oval).L * S, hc = { maple: 1.24, fan: 1.28, round: 0.98, pinnate: 0.62, lance: 0.36 }[t] || 0.66;
  return [0.50, 0.80, 1.04].map((k) => kho(8, L + 6, L * hc + 6, 3, r, (g) => (t === 'pinnate' ? pinnate(g, L, c, r, k) : leaf(g, t, L, c, r, k))));
}

const TT = new Float32Array(256), NG = new Uint8Array(4097); for (let i = 0; i < 256; i++) { const c = i / 255; TT[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; } for (let i = 0; i <= 4096; i++) { const c = i / 4096; NG[i] = round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); }
/**
 * Ảnh lá size × size, byte RGBA đã lật sẵn (dòng đầu là đáy). alpha = độ phủ × (0,6 + 0,37 · mã hướng).
 * that: màu thật (đưa vào bộ nén BC3); không thì màu đã nhân alpha trong không gian tuyến tính, để mip của card chia lại ra đúng màu (moc.js mocTap).
 */
export function anhLaByte(kind, K, season, size, that = false) {
  if (typeof OffscreenCanvas === 'undefined' && typeof document === 'undefined') return null;
  const g = but(bang(size, size)), m = but(bang(size, size)), S = size / 2, r = rngOf(kind.length * 97 + season * 13 + 5), c = K.col[season], B = khoLoai(K, c, S, r);
  for (const q of [g, m]) q.setTransform(1, 0, 0, -1, 0, size);
  for (let i = 0; i < 4; i++) { for (const q of [g, m]) { q.save(); q.beginPath(); q.rect((i & 1) * S + 2, (i >> 1) * S + 2, S - 4, S - 4); q.clip(); q.translate((i & 1) * S, (i >> 1) * S); } twig({ g, m }, S, K, c, r, B); g.restore(); m.restore(); }
  const D = g.getImageData(0, 0, size, size).data, M = m.getImageData(0, 0, size, size).data; tra(g.canvas, m.canvas, ...B.flatMap((K) => [K.c, K.d]));
  for (let i = 0; i < D.length; i += 4) { const a = D[i + 3]; if (!a) continue; const k = M[i + 3] > 127 ? 0.6 + 0.37 * M[i] / 255 : 1; D[i + 3] = a * k; if (!that && k < 1) for (let e = 0; e < 3; e++) D[i + e] = NG[(TT[D[i + e]] * k * 4096 + 0.5) | 0]; }
  const n = max(3, size * 0.0058); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * size + x) * 4; D[o] = 75; D[o + 1] = 60; D[o + 2] = 48; D[o + 3] = 255; } // ô đặc cho vỏ (moc-gen OPAQUE)
  return D;
}

/**
 * Hệ số nhân alpha cho từng mức thu nhỏ để tỉ lệ điểm vượt ngưỡng 0,42 ở mức nào cũng BẰNG mức gốc (Castaño 2010).
 * Nhân một hệ số ước chừng như trước thì hoặc tán thưa dần rồi biến mất, hoặc mọi kẽ hở bị lấp kín, thẻ thành một mảng đặc. → 11 số (ảnh 1024: mức 0…10)
 */
export function buPhu(D, size, ng = 0.42) {
  let A = new Float32Array(size * size), w = size, n0 = 0; for (let i = 0; i < A.length; i++) { A[i] = D[i * 4 + 3] / 255; if (A[i] > ng) n0++; } const C = n0 / A.length, H = new Uint32Array(1025), ra = [1];
  while (ra.length < 11) {
    if (w > 1) { const m = w >> 1, B = new Float32Array(m * m); for (let y = 0, o = 0; y < m; y++) for (let x = 0; x < m; x++, o++) { const i = y * 2 * w + x * 2; B[o] = (A[i] + A[i + 1] + A[i + w] + A[i + w + 1]) * 0.25; } A = B; w = m; }
    if (w < 8) { ra.push(ra[ra.length - 1]); continue; } // dưới 4 điểm mỗi ô thì không còn gì để đo
    H.fill(0); for (let i = 0; i < A.length; i++) H[(A[i] * 1024) | 0]++; let s = 0, k = 1024; const can = C * A.length; while (k > 1 && s + H[k] < can) s += H[k--]; ra.push(max(0.7, min(4, ng / (k / 1024))));
  }
  return ra;
}

// ------------------------------------------------------------------------------------------------- vỏ cây
/** Độ gồ (m) khi độ cao đi từ 0 tới 1 */
export const GO_VO = { nut: 0.030, thong: 0.034, dao: 0.007, bach: 0.004, dua: 0.012, tre: 0.004 };
/** Vỏ cây W × 2W, lặp được, một ô ≈ 45 × 90 cm; alpha = độ cao. nut: rãnh dọc đan mắt lưới · thong: mảng lớn bong từng lớp · dao: vân ngang bóng · bach: nhẵn, loang, bong mảng · dua: ngấn lá · tre: đốt */
export function veVo(type, W = 256) {
  const H = W * 2, D = new Uint8Array(W * H * 4), r = rngOf(type.charCodeAt(0) * 31 + 7), lat = new Float32Array(4096); for (let i = 0; i < 4096; i++) lat[i] = r();
  const vn = (x, y, px, py, o) => { const xi = floor(x), yi = floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = (((yi % py) + py) % py) * 131, y1 = ((((yi + 1) % py) + py) % py) * 131, b = o * 911, p = lat[(x0 * 57 + y0 + b) & 4095], q = lat[(x1 * 57 + y0 + b) & 4095], s = lat[(x0 * 57 + y1 + b) & 4095], t = lat[(x1 * 57 + y1 + b) & 4095]; return (p + (q - p) * u) * (1 - v) + (s + (t - s) * u) * v; };
  const cell = (x, y, px, py) => { let a = 9, b = 9, id = 0; const xi = floor(x), yi = floor(y); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = (((xi + i) % px) + px) % px, cy = (((yi + j) % py) + py) % py, k = (cx * 73 + cy * 179) & 4095, d = Math.hypot(xi + i + lat[k] * 0.9 - x, yi + j + lat[(k + 1777) & 4095] * 0.9 - y); if (d < a) { b = a; a = d; id = k; } else if (d < b) b = d; } return [b - a, lat[id], id, a]; };
  const cell2 = (x, y, px, py) => { let a = 9, b = 9, id = 0, ax = 0, ay = 0, bx = 0, by = 0; const xi = floor(x), yi = floor(y); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = (((xi + i) % px) + px) % px, cy = (((yi + j) % py) + py) % py, k = (cx * 73 + cy * 179 + 607) & 4095, X = xi + i + lat[k] * 0.86, Y = yi + j + lat[(k + 1777) & 4095] * 0.86, d = Math.hypot(X - x, Y - y); if (d < a) { b = a; bx = ax; by = ay; a = d; ax = X; ay = Y; id = k; } else if (d < b) { b = d; bx = X; by = Y; } } const dx = abs(bx - ax), dy = abs(by - ay); return [b - a, lat[(id + 501) & 4095], dx / (dx + dy + 1e-6)]; }; // [khoảng tới ranh giới, số riêng của mảng, ranh giới dọc bao nhiêu]
  const ss = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, tron = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t], song = (x, y, px, py, o) => abs(vn(x, y, px, py, o) * 2 - 1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, w = (vn(u * 4, v * 4, 4, 4, 1) - 0.5) * 0.12 + (vn(u * 9, v * 12, 9, 12, 11) - 0.5) * 0.05, mi = vn(u * 32, v * 48, 32, 48, 3) * 0.6 + vn(u * 80, v * 140, 80, 140, 12) * 0.4, m = vn(u * 8, v * 16, 8, 16, 2); let h, C;
    if (type === 'nut') { // sống dọc dài 30 cm lượn, đan nhau, rãnh hẹp đen; mặt sống có xơ dọc và nứt con
      const [e] = cell((u + w * 1.3) * 8, v * 3 + w * 1.6, 8, 3), [e2] = cell((u + w) * 17, v * 9 + w * 2, 17, 9), khe = 0.10 + 0.22 * vn(u * 5, v * 6, 5, 6, 9), xo = vn((u + w * 0.6) * 44, v * 7, 44, 7, 6), sg = ss(khe * 0.15, khe, e), n2 = 1 - ss(0.02, 0.13, e2);
      h = sg * (0.74 + 0.26 * m) - n2 * 0.20 * sg + ((xo - 0.5) * 0.22 + (mi - 0.5) * 0.16) * sg; C = tron(tron([0.036, 0.028, 0.023], [0.170, 0.136, 0.106], ss(0.02, 0.50, h)), [0.340, 0.306, 0.256], ss(0.45, 0.98, h) * (0.50 + 0.50 * m)).map((q) => q * (0.84 + 0.32 * xo));
    } else if (type === 'thong') { // rãnh sâu chạy DỌC, vết đứt ngang mảnh và nông, mặt mảng là vảy mỏng chồng lớp mép răng cưa; sườn rãnh đỏ gỉ, mặt ngoài xám phong hoá. Bản đầu viền đen đều quanh từng ô: ra da hươu cao cổ
      const uu = u + w * 0.75 + (vn(u * 14, v * 9, 14, 9, 21) - 0.5) * 0.045, vv = v + w * 0.5 + (vn(u * 10, v * 16, 10, 16, 22) - 0.5) * 0.05;
      const c1 = cell2(uu * 5, vv * 2, 5, 2), c2 = cell2(uu * 10 + 0.37 * c1[1], vv * 6, 10, 6), rong = vn(u * 5, v * 6, 5, 6, 9), r1 = (0.07 + 0.62 * rong * rong + 0.10 * rong) * (0.12 + 0.88 * c1[2] * c1[2]), r2 = (0.03 + 0.16 * vn(u * 9, v * 11, 9, 11, 19)) * (0.25 + 0.75 * c2[2]);
      const p1 = ss(0, r1 + 0.02, c1[0]), p2 = ss(0, r2 + 0.02, c2[0]), sau = 0.35 + 0.65 * c1[2], n = vn(uu * 24, v * 12, 24, 12, 8) * 0.50 + vn(uu * 52, v * 30, 52, 30, 10) * 0.30 + mi * 0.20, q = (n * 0.75 + c2[1] * 0.45) * 5, fq = q - floor(q), st = min(1, (floor(q) + ss(0.70, 1, fq)) / 5.4), mep = ss(0.52, 0.74, fq) * (1 - ss(0.78, 1, fq));
      h = 0.10 + (p1 * sau + (1 - sau)) * (0.34 + 0.12 * p2 + 0.30 * st + 0.10 * c1[1]) + (mi - 0.5) * 0.12; const d1 = p1 * sau + (1 - sau), xo = vn(uu * 60, v * 9, 60, 9, 16), xam = ss(0.05, 1.0, st * 0.50 + c2[1] * 0.16 + m * 0.34 + (xo - 0.5) * 0.30) * ss(0.25, 1, d1);
      C = tron(tron([0.034, 0.023, 0.018], [0.150, 0.097, 0.070], ss(0, 0.85, d1)), [0.228, 0.196, 0.166], xam).map((c) => c * (0.70 + 0.42 * mi + 0.18 * xo) * (0.80 + 0.20 * p2) * (1 - 0.30 * mep * d1));
    } else if (type === 'tre') { const f = (v * 4) % 1, e = min(f, 1 - f); h = 0.62 + (m - 0.5) * 0.10 + (mi - 0.5) * 0.06 + (e < 0.035 ? 0.34 : 0) - (e > 0.035 && e < 0.075 ? 0.42 : 0) + 0.10 * f; C = tron([0.070, 0.082, 0.024], [0.285, 0.330, 0.105], h * (0.88 + 0.24 * m)); }
    else if (type === 'dua') { const f = (v * 9 + (vn(u * 4, v * 9, 4, 9, 4) - 0.5) * 0.35 + 9) % 1, e = min(f, 1 - f), c = 1 - song(u * 11, v * 5, 11, 5, 5); h = 0.30 + 0.55 * min(1, e * 7) + 0.10 * f - pow(c, 9) * 0.30 + (m - 0.5) * 0.12 + (mi - 0.5) * 0.18; C = tron([0.105, 0.088, 0.070], [0.345, 0.310, 0.255], h * (0.86 + 0.28 * mi)); }
    else if (type === 'dao') { // anh đào: da bóng nâu tía, sọc ngang mảnh, hàng lỗ thở ngang nhô lên sáng màu
      const sr = vn(u * 3, v * 64, 3, 64, 6) * 0.6 + vn(u * 7, v * 30, 7, 30, 7) * 0.4, cy = floor(v * 30), ux = u * 6 + floor(lat[(cy * 37 + 5) & 4095] * 97) / 16.17, cx = floor(ux), kk = ((cx % 6) * 73 + cy * 179 + 311) & 4095, co = lat[kk] < 0.42 ? 1 : 0, dx = (ux - cx - 0.5 - (lat[(kk + 9) & 4095] - 0.5) * 0.3) / (0.12 + 0.30 * lat[(kk + 77) & 4095]), dy = (v * 30 - cy - 0.5) / (0.13 + 0.15 * lat[(kk + 131) & 4095]), rr = dx * dx + dy * dy, l = co * (1 - ss(0.55, 1, rr)), vi = co * ss(0.6, 1, rr) * (1 - ss(1, 1.9, rr));
      h = 0.40 + 0.42 * l + (sr - 0.5) * 0.26 + (mi - 0.5) * 0.12 - vi * 0.14; C = tron(tron([0.080, 0.050, 0.044], [0.225, 0.150, 0.126], 0.15 + 0.55 * sr + 0.35 * m), [0.360, 0.275, 0.225], l * 0.8).map((q) => q * (1 - 0.45 * vi));
    } else { // bach: da nhẵn, loang xám kem, chỗ bong lộ lớp non vàng đất, lỗ thở lấm tấm nằm ngang
      const p = vn((u + w) * 5, v * 7, 5, 7, 8) * 0.52 + vn((u - w) * 12, v * 16, 12, 16, 9) * 0.30 + vn(u * 31, v * 40, 31, 40, 15) * 0.18, bo = ss(0.585, 0.602, p), vien = bo * (1 - ss(0.602, 0.632, p)), [, , k0, a] = cell(u * 13, v * 40, 13, 40), ri = 0.08 + 0.16 * lat[(k0 + 313) & 4095], lt = lat[(k0 + 977) & 4095] < 0.34 ? 1 - ss(ri * 0.5, ri, a) : 0, xo = vn(u * 46, v * 12, 46, 12, 14), k = 0.86 + 0.28 * mi;
      h = 0.62 - bo * 0.30 + vien * 0.10 + (mi - 0.5) * 0.20 + (xo - 0.5) * 0.16 + lt * 0.12; C = tron(tron([0.225, 0.206, 0.174], [0.415, 0.394, 0.342], 0.15 + 0.60 * m + 0.25 * xo), [0.395, 0.322, 0.232], bo * 0.70); C = tron(C, [0.165, 0.138, 0.108], max(vien * 0.60, lt * 0.5)).map((q) => q * k);
    }
    h = max(0, min(1, h)); const o = (y * W + x) * 4; for (let q = 0; q < 3; q++) D[o + q] = round(255 * sqrt(max(0, min(1, C[q])))); D[o + 3] = round(h * 255);
  }
  return D;
}
