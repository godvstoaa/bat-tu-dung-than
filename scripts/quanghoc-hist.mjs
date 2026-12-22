// QUANG HỌC — đo ảnh chụp: phân vị độ sáng, độ bão hoà, tỉ lệ bệt đen / cháy trắng (docs/QUANG-HOC-MANIFEST.md §5).
//   node scripts/quanghoc-hist.mjs a.jpg b.jpg …      · bỏ hai dải đen trên/dưới của khung chụp thử nếu có
import sharp from 'sharp';
for (const f of process.argv.slice(2)) {
  const im = sharp(f), m = await im.metadata(), W = 640, H = Math.round(m.height * W / m.width), d = await im.resize(W, H).removeAlpha().raw().toBuffer();
  let y0 = 0, y1 = H - 1; const row = (y) => { let s = 0; for (let x = 0; x < W; x += 8) { const o = (y * W + x) * 3; s = Math.max(s, d[o], d[o + 1], d[o + 2]); } return s; }; while (y0 < H / 3 && row(y0) < 34) y0++; while (y1 > H * 2 / 3 && row(y1) < 34) y1--; y0 += 2; y1 -= 2;
  const L = [], h = new Array(256).fill(0); let sat = 0, wr = 0, n = 0, blk = 0, wht = 0, lin = 0; const ln = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  for (let y = y0; y <= y1; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 3, r = d[o], g = d[o + 1], b = d[o + 2], l = 0.2126 * r + 0.7152 * g + 0.0722 * b, mx = Math.max(r, g, b), mn = Math.min(r, g, b); h[Math.round(l)]++; sat += mx ? (mx - mn) / mx : 0; wr += (r - b); lin += 0.2126 * ln(r) + 0.7152 * ln(g) + 0.0722 * ln(b); n++; if (mx < 8) blk++; if (mn > 247) wht++; }
  const p = (q) => { let a = 0; for (let i = 0; i < 256; i++) { a += h[i]; if (a >= n * q) return i; } return 255; }; let e = 0; for (const c of h) if (c) e -= c / n * Math.log2(c / n);
  console.log(f.split('/').slice(-2).join('/').padEnd(28), `p1 ${p(0.01)}`.padEnd(8), `p10 ${p(0.1)}`.padEnd(9), `p50 ${p(0.5)}`.padEnd(9), `p90 ${p(0.9)}`.padEnd(9), `p99 ${p(0.99)}`.padEnd(9), `bh ${(sat / n).toFixed(2)}`, `ấm ${(wr / n).toFixed(0)}`.padEnd(8), `đen ${(blk / n * 100).toFixed(1)}%`, `cháy ${(wht / n * 100).toFixed(1)}%`, `entropy ${e.toFixed(2)}`);
}
