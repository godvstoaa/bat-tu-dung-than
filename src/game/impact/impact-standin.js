// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact-standin.js · ĐỒ HOẠ THỦ TỤC (thuần JS — không THREE, không DOM, không canvas 2D).
//  Vẽ thẳng vào mảng RGBA / mảng toạ độ để: (1) TẤT ĐỊNH — cùng seed cùng ảnh, test Node so từng byte;
//  (2) chạy được ở Node. Đây là BẢN TẠM trong lúc chờ asset Blender (Luật 3D số 2 — không primitive mặc định):
//  mảnh vỡ là khối lồi VÁT CẠNH thật (3 biến thể lưới mỗi họ), decal vẽ vết nứt radial nhiều nhánh.
//  Khi public/models/impact-* xuất hiện, impact-assets.js tự đổi sang atlas / GLB của Blender.
//   · paintDecalAtlas(cell)   atlas 4×4 ô (khớp hợp đồng gen_impact_decals.py › cells_json)
//   · paintParticleAtlas()    atlas hạt: bụi · giọt · lá · tia · vương miện · bọt · hạt cát · vòng
//   · buildProcVariants()     { chip, clod, wood, leaf } × 3 biến thể { pos, nrm, col, ext }
// ============================================================================
import { seedRng, rnd, rr, hash2i, clamp, sst } from './impact-core.js';
import { CELL_KIND, CELL_TIER } from './impact-recipes.js';

const TAU = Math.PI * 2;
const smooth = (t) => t * t * (3 - 2 * t);

/** nhiễu giá trị 2D trong [−1, 1] (lưới nguyên, nội suy mượt) — tất định theo seed. */
function vnoise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = smooth(x - ix), fy = smooth(y - iy);
  const h = (a, b) => hash2i(a, b, s) / 2147483648 - 1;
  const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1), e = a + (b - a) * fx;
  return e + ((c + (d - c) * fx) - e) * fy;
}
const fbm = (x, y, s) => vnoise(x, y, s) * 0.62 + vnoise(x * 2.13 + 5.1, y * 2.13 - 3.3, s + 7) * 0.26 + vnoise(x * 4.31 - 1.7, y * 4.31 + 9.2, s + 13) * 0.12;

// ---------------------------------------------------------------- công cụ vẽ
function painter(cell, cols, rows) {
  const w = cell * cols, h = cell * rows, data = new Uint8Array(w * h * 4);
  const P = { data, w, h, cell, ox: 0, oy: 0 };
  /** «over» thẳng alpha (SrcAlpha / OneMinusSrcAlpha). rgb 0–255 · a 0–1. */
  P.px = (px, py, r, g, b, a) => {
    if (a <= 0.003 || px < 0 || py < 0 || px >= cell || py >= cell) return;
    const k = ((P.oy + py) * w + (P.ox + px)) * 4, da = data[k + 3] / 255, oa = a + da * (1 - a);
    data[k] = (r * a + data[k] * da * (1 - a)) / oa; data[k + 1] = (g * a + data[k + 1] * da * (1 - a)) / oa;
    data[k + 2] = (b * a + data[k + 2] * da * (1 - a)) / oa; data[k + 3] = oa * 255;
  };
  /** nét đoạn vex rộng w0 → w1 (px), mép chống răng cưa 1 px. */
  P.seg = (x0, y0, x1, y1, w0, w1, c, a) => {
    const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy, m = Math.max(w0, w1) * 0.5 + 1.5;
    const xa = Math.max(0, Math.floor(Math.min(x0, x1) - m)), xb = Math.min(cell - 1, Math.ceil(Math.max(x0, x1) + m));
    const ya = Math.max(0, Math.floor(Math.min(y0, y1) - m)), yb = Math.min(cell - 1, Math.ceil(Math.max(y0, y1) + m));
    for (let py = ya; py <= yb; py++) for (let px = xa; px <= xb; px++) {
      const cx = px + 0.5, cy = py + 0.5;
      const t = L2 > 1e-9 ? clamp(((cx - x0) * dx + (cy - y0) * dy) / L2, 0, 1) : 0;
      const d = Math.hypot(cx - (x0 + dx * t), cy - (y0 + dy * t)), cov = clamp(0.5 * (w0 + (w1 - w0) * t) - d + 0.5, 0, 1);
      if (cov > 0.004) P.px(px, py, c[0], c[1], c[2], cov * a);
    }
  };
  /** quầng mềm dọc đoạn (rộng gấp `spread` lần, tan dần) — đất / bụi bật hai bên khe. */
  P.glow = (x0, y0, x1, y1, w, c, a, spread) => {
    const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy, m = w * spread + 2;
    const xa = Math.max(0, Math.floor(Math.min(x0, x1) - m)), xb = Math.min(cell - 1, Math.ceil(Math.max(x0, x1) + m));
    const ya = Math.max(0, Math.floor(Math.min(y0, y1) - m)), yb = Math.min(cell - 1, Math.ceil(Math.max(y0, y1) + m));
    for (let py = ya; py <= yb; py++) for (let px = xa; px <= xb; px++) {
      const cx = px + 0.5, cy = py + 0.5;
      const t = L2 > 1e-9 ? clamp(((cx - x0) * dx + (cy - y0) * dy) / L2, 0, 1) : 0;
      const d = Math.hypot(cx - (x0 + dx * t), cy - (y0 + dy * t)), r = w * spread * (1 - 0.35 * t);
      if (d < r) P.px(px, py, c[0], c[1], c[2], a * (1 - d / r) ** 1.5);
    }
  };
  /** đĩm tròn: alpha đầy tới r0 rồi tan về 0 ở r1; mép gãy theo nhiễu. */
  P.disc = (x, y, r0, r1, c, a, ns = 0, seed = 1) => {
    const xa = Math.max(0, Math.floor(x - r1 - 2)), xb = Math.min(cell - 1, Math.ceil(x + r1 + 2));
    const ya = Math.max(0, Math.floor(y - r1 - 2)), yb = Math.min(cell - 1, Math.ceil(y + r1 + 2));
    for (let py = ya; py <= yb; py++) for (let px = xa; px <= xb; px++) {
      const d = Math.hypot(px + 0.5 - x, py + 0.5 - y); if (d > r1) continue;
      const q = d / r1 + (ns ? ns * fbm((px + P.ox) * 0.045, (py + P.oy) * 0.045, seed) : 0);
      const aa = a * (1 - sst(r0 / r1, 1, q)); if (aa > 0.004) P.px(px, py, c[0], c[1], c[2], aa);
    }
  };
  /** tô cả ô theo hàm pixel: fn(u, v, o) → false = bỏ qua; ngược lại ghi o.r/g/b (0–1) · o.a. */
  P.fill = (fn) => {
    const o = { r: 1, g: 1, b: 1, a: 0 };
    for (let py = 0; py < cell; py++) for (let px = 0; px < cell; px++) {
      o.a = 0; o.r = o.g = o.b = 1;
      if (fn((px + 0.5) / cell, (py + 0.5) / cell, o) && o.a > 0.003) P.px(px, py, o.r * 255, o.g * 255, o.b * 255, o.a);
    }
  };
  return P;
}

/**
 * Đổi atlas thủ tục sang HỆ SỐ TỐI: decal được VẼ KIỂU NHÂN MÀU lên nền (kết quả = màu nền × hệ số) nên khớp mọi nền
 * đất / cỏ / đá / tuyết mà không phải đoán màu nền. Mỗi kênh: 0,22 + 0,78·L (L = 1 → không đổi, L = 0 → tối 78 %).
 */
function toMultiplier(data) {
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) { data[i] = data[i + 1] = data[i + 2] = 255; continue; }
    for (let c = 0; c < 3; c++) data[i + c] = Math.round(255 * (0.22 + 0.78 * Math.min(1, data[i + c] / 255)));
  }
}

/** Loang RGB ra vùng trong suốt (không viền tối khi tạo mip / lọc song tuyến) — chỉ quét dải viền, không quét cả ảnh. */
function dilateRGB(data, w, h, passes) {
  const solid = new Uint8Array(w * h), frontier = [], next = [];
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] >= 10) { solid[i] = 1; frontier.push(i); }
  for (let p = 0; p < passes; p++) {
    next.length = 0;
    for (const i of frontier) {
      const x = i % w, y = (i / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = yy * w + xx; if (solid[j]) continue;
        solid[j] = 2; next.push(j);
        let k = 0, r = 0, g = 0, b = 0;
        for (let ey = -1; ey <= 1; ey++) for (let ex = -1; ex <= 1; ex++) {
          const qx = xx + ex, qy = yy + ey; if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
          const q = qy * w + qx; if (data[q * 4 + 3] < 10) continue;
          k++; r += data[q * 4]; g += data[q * 4 + 1]; b += data[q * 4 + 2];
        }
        if (k) { data[j * 4] = r / k; data[j * 4 + 1] = g / k; data[j * 4 + 2] = b / k; }
      }
    }
    for (const j of next) solid[j] = 1;
    frontier.length = 0; for (const j of next) frontier.push(j);
  }
}

// ---------------------------------------------------------------- các ô decal
const DARK_SOIL = [30, 25, 18], SOIL = [150, 132, 104], DARK_STONE = [22, 21, 19], LIP = [228, 224, 214];

/** Nứt đất: 3–5 nhánh chính zig-zag từ tâm ra, mảnh dần; nhánh con, cung nối thành mảng; đất bật hai bên khe. */
function cellSoilCrack(P, sev) {
  const c = P.cell, cx = c * 0.5, cy = c * 0.5, R = c * 0.42, nMain = 3 + sev;
  seedRng(4100 + sev * 17);
  const a0 = rnd() * TAU, baseW = c * (0.019 + 0.006 * sev), mids = [];
  for (let k = 0; k < nMain; k++) {
    let ang = a0 + (k / nMain) * TAU + rr(-0.25, 0.25), len = R * rr(0.74, 0.97), step = len / (8 + sev * 2);
    let x = cx + Math.cos(ang) * c * 0.02, y = cy + Math.sin(ang) * c * 0.02, w = baseW * rr(0.85, 1.2);
    const steps = 8 + sev * 2;
    for (let i = 1; i <= steps; i++) {
      ang += rr(-0.17, 0.17);
      const nx = x + Math.cos(ang) * step, ny = y + Math.sin(ang) * step, w1 = w * (1 - 0.86 * (i / steps) ** 1.4);
      P.glow(x, y, nx, ny, w, SOIL, 0.20, 2.6);
      P.seg(x, y, nx, ny, w, w1, DARK_SOIL, 0.95 - 0.06 * sev);
      if (i === (steps >> 1)) mids.push([x, y]);
      if (i >= 2 && i < steps && rnd() < 0.22 + 0.09 * sev) {                              // nhánh con
        let bx = x, by = y, ba = ang + (rnd() < 0.5 ? -1 : 1) * rr(0.55, 1.05), bw = w * 0.5;
        for (let j = 0; j < 3; j++) {
          ba += rr(-0.12, 0.12); const ex = bx + Math.cos(ba) * step * 0.9, ey = by + Math.sin(ba) * step * 0.9;
          P.seg(bx, by, ex, ey, bw, bw * 0.55, DARK_SOIL, 0.85); bx = ex; by = ey; bw *= 0.6;
        }
      }
      x = nx; y = ny; w = w1;
    }
  }
  if (sev >= 1) for (let k = 0; k < nMain; k++) {                                          // cung nối giữa các nhánh → mảng
    const a = mids[k], b = mids[(k + 1) % nMain];
    P.seg(a[0], a[1], b[0], b[1], baseW * 0.5, baseW * 0.32, DARK_SOIL, 0.68);
  }
  P.disc(cx, cy, c * (0.085 + 0.02 * sev), SOIL, 0.14, 1, 0.4, 3);                          // tâm nén
  P.disc(cx, cy, c * 0.04, DARK_SOIL, 0.22, 1, 0.4, 5);
  for (let i = 0; i < 8 + sev * 6; i++) {                                                  // vụn đất
    const a = rnd() * TAU, d = rr(0.03, 0.19) * c, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    P.seg(x, y, x + Math.cos(a + 1.3) * rr(0.02, 0.05) * c, y + Math.sin(a + 1.3) * rr(0.02, 0.05) * c, baseW * 0.7, 0.3, [52, 43, 31], 0.7);
  }
}

/** Nứt đá lát: gãy góc hơn (ngắn, gấp), kẻ tóc → 5 nhánh; mép bong sáng phía nắng + mảng bong đá. */
function cellPavingCrack(P, sev) {
  const c = P.cell, cx = c * 0.5, cy = c * 0.5, R = c * 0.42, nMain = 3 + sev;
  seedRng(4300 + sev * 19);
  const a0 = rnd() * TAU, baseW = c * (0.009 + 0.007 * sev);
  for (let k = 0; k < nMain; k++) {
    let ang = a0 + (k / nMain) * TAU + rr(-0.2, 0.2), len = R * rr(0.8, 0.98), steps = 5 + sev, step = len / steps;
    let x = cx + Math.cos(ang) * c * 0.015, y = cy + Math.sin(ang) * c * 0.015, w = baseW * rr(0.8, 1.2);
    for (let i = 1; i <= steps; i++) {
      ang += rr(-0.32, 0.32);
      const nx = x + Math.cos(ang) * step, ny = y + Math.sin(ang) * step, w1 = w * (1 - 0.7 * i / steps);
      P.seg(x + 1.6, y + 1.6, nx + 1.6, ny + 1.6, w * 0.7, w1 * 0.5, LIP, 0.40);              // mép bong bắt sáng
      P.seg(x - 1.1, y - 1.1, nx - 1.1, ny - 1.1, w * 0.8, w1 * 0.5, [8, 8, 8], 0.35);         // bóng khe
      P.seg(x, y, nx, ny, w, w1, DARK_STONE, 0.96);
      if (i >= 1 && i < steps && rnd() < 0.2 + 0.12 * sev) {
        let bx = x, by = y, ba = ang + (rnd() < 0.5 ? -1 : 1) * rr(0.6, 1.1), bw = w * 0.5;
        for (let j = 0; j < 2; j++) { ba += rr(-0.25, 0.25); const ex = bx + Math.cos(ba) * step * 0.8, ey = by + Math.sin(ba) * step * 0.8; P.seg(bx, by, ex, ey, bw, bw * 0.4, DARK_STONE, 0.85); bx = ex; by = ey; bw *= 0.55; }
      }
      x = nx; y = ny; w = w1;
    }
  }
  for (let i = 0; i < 3 + sev * 3; i++) {                                                  // mảng bong (spall)
    const a = rnd() * TAU, d = rr(0.04, 0.3) * c, r = rr(0.02, 0.055) * c, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    P.disc(x, y, r * 0.7, r, [176, 170, 158], 0.72, 0.3, 11 + i);
    P.disc(x, y, r * 0.84, r * 1.1, [80, 76, 70], 0.16, 0.3, 11 + i);
  }
  P.disc(cx, cy, c * 0.05, c * 0.1, [76, 72, 66], 0.32, 0.35, 13);
}

/** Hố lõm (đất / cát / tuyết — nhuộm màu nền khi vẽ): lòng tối dần vào tâm, viền sáng phía nắng, bóng tiếp xúc. */
function cellCrater(P, sev) {
  const o = { r: 1, g: 1, b: 1, a: 0 }, k = 0.26 + 0.1 * sev, RE = 0.345;
  P.fill((u, v, t) => {
    const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y) / RE;
    if (r > 1.26) return false;
    const n1 = fbm(u * 7.3, v * 7.3, 21 + sev), re = r + 0.07 * n1, q = clamp(1 - re * re, 0, 1);
    const nx = -2.2 * x / RE, nz = -2.2 * y / RE, nl = Math.hypot(nx, 1, nz);                  // pháp tuyến lòng chảo
    const shade = 0.5 + 0.5 * (-0.5 * nx + 0.72 - 0.62 * nz) / nl;                            // nắng từ trên-trái: dot(n, L)
    let lum = (1 - 0.45 * q ** 0.8 * k) * (0.72 + 0.4 * shade), a = (1 - sst(0.84, 1.0, re)) * Math.min(0.85, 0.55 + 0.1 * sev);
    if (r > 0.86 && r < 1.1) {                                                               // gờ nhô: sáng phía đón nắng (trên-trái)
      const sr = 0.5 + 0.5 * (0.5 * nx - 0.72 - 0.62 * nz * -1) / Math.hypot(nx, 1, nz) ;
      lum += 0.42 * sst(0.86, 0.95, r) * (1 - sst(0.95, 1.06, r)) * (0.35 + 0.65 * (1 - sr));
    }
    lum *= 1 + 0.07 * fbm(u * 19 + 3, v * 19 - 2, 33 + sev);
    t.r = lum; t.g = lum * 0.985; t.b = lum * 0.965; t.a = a;
    if (re > 0.98) {                                                                          // bóng tiếp xúc phía khuất
      const side = clamp((0.55 * x + 0.83 * y) / (Math.hypot(x, y) + 1e-6), 0, 1);
      const cs = sst(0.98, 1.06, re) * (1 - sst(1.06, 1.26, re)) * side * 0.55;
      if (cs > 0) { const oa = cs + a * (1 - cs); t.r = t.g = t.b = (0.30 * cs + t.r * a * (1 - cs)) / oa; t.a = oa; }
    }
    return true;
  });
  seedRng(4500 + sev * 23);
  const c = P.cell;
  for (let i = 0; i < 4 + sev * 3; i++) {                                                  // vết nứt toả từ mép hố
    let a = rnd() * TAU, d = c * rr(0.16, 0.23), w = c * (0.007 + 0.002 * sev), x = c * 0.5 + Math.cos(a) * d, y = c * 0.5 + Math.sin(a) * d;
    for (let j = 0; j < 3; j++) { a += rr(-0.3, 0.3); const ex = x + Math.cos(a) * c * 0.045, ey = y + Math.sin(a) * c * 0.045; P.seg(x, y, ex, ey, w, w * 0.5, [30, 25, 18], 0.75); x = ex; y = ey; }
  }
  for (let i = 0; i < 22 + sev * 16; i++) {                                                // cục đất / vụn trong lòng
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.3 * c;
    P.disc(c * 0.5 + Math.cos(a) * d, c * 0.5 + Math.sin(a) * d, 0.4, c * rr(0.006, 0.014), [70, 64, 54], 0.2, 0.3, 77);
  }
}

/** Vòng cỏ dập: vành cỏ nằm ra theo tia, tâm hơi sẫm. */
function cellGrassRing(P) {
  P.fill((u, v, t) => {
    const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y) / 0.46;
    if (r > 1.1) return false;
    const nz = fbm(u * 9.1, v * 9.1, 91), streak = 0.5 + 0.5 * Math.sin(Math.atan2(y, x) * 26 + 3.2 * nz);
    const band = sst(0.16, 0.5, r) * (1 - sst(0.84, 1.0, r + 0.07 * nz));
    t.r = (0.50 + 0.46 * streak * (0.55 + 0.45 * nz)) * (0.80 + 0.20 * band); t.g = t.r * 0.99; t.b = t.r * 0.93;
    t.a = (band * (0.34 + 0.50 * streak) + (1 - sst(0.0, 0.34, r)) * 0.30) * 0.92;
    return true;
  });
}

/** Vết xước (gỗ / đá): 4 nét gần song song, lõi tối, mép dưới-phải sáng. */
function cellScratch(P) {
  const c = P.cell;
  seedRng(4700);
  const base = rr(0.25, 1.05);
  for (let i = 0; i < 4; i++) {
    const ang = base + rr(-0.13, 0.13), len = c * rr(0.5, 0.74), off = (i - 1.5) * c * 0.05 + rr(-0.008, 0.008) * c;
    const mx = c * 0.5 - Math.sin(ang) * off, my = c * 0.5 + Math.cos(ang) * off;
    const x0 = mx - Math.cos(ang) * len / 2, y0 = my - Math.sin(ang) * len / 2, x1 = mx + Math.cos(ang) * len / 2, y1 = my + Math.sin(ang) * len / 2;
    P.seg(x0 + 1.5, y0 + 1.5, x1 + 1.5, y1 + 1.5, c * 0.008, c * 0.002, [232, 228, 220], 0.45);
    P.seg(x0 - 1, y0 - 1, x1 - 1, y1 - 1, c * 0.009, c * 0.003, [14, 12, 10], 0.4);
    P.seg(x0, y0, x1, y1, c * 0.013, c * 0.003, [26, 22, 17], 0.92);
  }
}

/** Dấu giày vải (trái / phải): đế phẳng, mũi tròn, eo thắt, gót tròn; viền đất dồn sáng; đường chỉ ngang. side −1 = trái. */
function cellBoot(P, side) {
  P.fill((u, v, t) => {
    const L = 0.68, tt = (v - 0.16) / L;                                                    // 0 = mũi … 1 = gót
    if (tt < -0.1 || tt > 1.12) return false;
    const toe = 0.105, heel = 0.076, xc = 0.5 + side * 0.012 * Math.sin(Math.PI * clamp(tt, 0, 1)) * (1 - clamp(tt, 0, 1));
    let hw;
    if (tt < 0.1) hw = Math.sqrt(Math.max(0, toe * toe - ((0.1 - tt) * L) ** 2));
    else if (tt < 0.3) hw = toe + (0.117 - toe) * sst(0.1, 0.3, tt);
    else if (tt < 0.62) hw = 0.117 - 0.038 * sst(0.3, 0.62, tt);
    else if (tt < 0.92) hw = 0.079 - 0.003 * sst(0.62, 0.92, tt);
    else hw = Math.sqrt(Math.max(0, heel * heel - ((tt - 0.92) * L) ** 2));
    const dx = Math.abs(u - xc), edge = hw - dx;
    if (edge < -0.022) return false;
    const e = edge * P.cell, nz = fbm(u * 31, v * 31, 5), inside = clamp(e + 0.5, 0, 1);
    const rim = 1 - sst(0, 2.2, e), ridge = (1 - inside) * sst(-7, -1.5, e) * (1 - sst(-1.5, 0.5, e));
    const stitch = 1 - 0.13 * (0.5 + 0.5 * Math.sin(v * 84 + 1.3 * nz)) * sst(0.14, 0.86, tt);
    const pad = (tt < 0.3 || tt > 0.68) ? 0.9 : 1;
    let lum = (0.60 + rim * 0.14) * stitch * pad * (1 + 0.05 * nz), a = inside * 0.92;
    if (ridge > 0) { const oa = ridge * 0.42 + a * (1 - ridge * 0.42); lum = (1.22 * ridge * 0.42 + lum * a * (1 - ridge * 0.42)) / oa; a = oa; }
    t.r = lum; t.g = lum * 0.985; t.b = lum * 0.96; t.a = a;
    return true;
  });
}

/** Vết cháy (T3 trên đá / đá lát): vành muội đen mép gãy, toả vệt theo tia. */
function cellScorch(P) {
  P.fill((u, v, t) => {
    const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y) / 0.42;
    if (r > 1.08) return false;
    const n = fbm(u * 6.5 + 2, v * 6.5 - 4, 61), streak = 0.5 + 0.5 * Math.sin(Math.atan2(y, x) * 9 + 2.2 * n);
    const a = (1 - sst(0.25, 1.0, r + 0.16 * n)) * (0.72 + 0.24 * streak) * 0.9;
    const warm = sst(0.35, 0.9, r) * 0.5;
    t.r = 0.085 + 0.2 * warm; t.g = 0.07 + 0.12 * warm; t.b = 0.06 + 0.06 * warm; t.a = Math.max(0, a);
    return true;
  });
}

/** Vệt bụi phẳng (dùng cho cú đáp nhẹ trên nền cứng). */
function cellDust(P) {
  P.fill((u, v, t) => {
    const r = Math.hypot(u - 0.5, v - 0.5) / 0.44;
    if (r > 1.05) return false;
    const n = fbm(u * 8, v * 8, 81);
    t.r = 0.84 + 0.06 * n; t.g = t.r; t.b = t.r * 0.98; t.a = 0.42 * (1 - sst(0.1, 1, r + 0.18 * n));
    return true;
  });
}

/** Bán kính hình chính trong ô (tỉ lệ so với cỡ ô) — hình vuông decal rộng gấp 1 / (2·fill) so với cỡ vết. */
export const ATLAS_FILL = { soil_crack: 0.42, paving_crack: 0.42, crater: 0.33, boot: 0.4, scratch: 0.38, grass_ring: 0.42, dust: 0.44, scorch: 0.42, spare: 0.4 };

/**
 * Vẽ atlas decal 4×4 thành CÔNG VIỆC: step() vẽ thêm đúng MỘT ô (≈ 8–18 ms ở 256 px) — trình duyệt rảnh khung nào
 * vẽ ô đó, không giữ chân lúc vào game. finish() vẽ nốt + loang RGB rồi trả { data, w, h, cell, cols, rows, neutral: true }.
 */
export function createDecalAtlasJob(cell = 256) {
  const P = painter(cell, 4, 4); let i = 0;
  const job = {
    step() {
      if (i >= 16) return false;
      P.ox = (i % 4) * cell; P.oy = (i >> 2) * cell;
    switch (CELL_KIND[i]) {
      case 'soil_crack': cellSoilCrack(P, CELL_TIER[i] - 1); break;                 // cấp 1,2,3 → nhẹ / vừa / nặng
      case 'paving_crack': cellPavingCrack(P, Math.min(2, CELL_TIER[i] - 2)); break; // cấp 2,3,3
      case 'crater': cellCrater(P, CELL_TIER[i] - 1); break;
      case 'boot': cellBoot(P, i === 9 ? -1 : 1); break;
      case 'scratch': cellScratch(P); break;
      case 'grass_ring': cellGrassRing(P); break;
      case 'dust': cellDust(P); break;
      case 'scorch': cellScorch(P); break;
      default: break;                                                               // spare: để trống
      }
      i++; return i < 16;
    },
    finish() {
      while (job.step());
      toMultiplier(P.data);                                                           // atlas thủ tục vẽ theo độ sáng → hệ số TỐI (nhân màu)
      dilateRGB(P.data, P.w, P.h, Math.max(1, cell >> 6));
      return { data: P.data, w: P.w, h: P.h, cell, cols: 4, rows: 4, neutral: true, multiply: true };
    },
  };
  return job;
}
/** Vẽ đồng bộ cả atlas (Node test / máy không có bộ lập lịch). */
export function paintDecalAtlas(cell = 256) { return createDecalAtlasJob(cell).finish(); }

// ---------------------------------------------------------------- atlas hạt (8 ô ngang 64²)
export const PCOLS = 8;
export const P_PUFF = 0, P_DROP = 1, P_LEAF = 2, P_SPARK = 3, P_SHEET = 4, P_FOAM = 5, P_GRAIN = 6, P_RING = 7;
export function paintParticleAtlas(cell = 64) {
  const P = painter(cell, PCOLS, 1);
  const blob = (i, fn) => { P.ox = i * cell; P.fill(fn); };
  blob(P_PUFF, (u, v, t) => {                     // bụi: tròn mềm, mép xốp
    const r = Math.hypot(u - 0.5, v - 0.5) / 0.44; if (r > 1.05) return false;
    const n = fbm(u * 7, v * 7, 101);
    t.r = t.g = t.b = 0.96 + 0.04 * n; t.a = Math.pow(Math.max(0, 1 - r - 0.14 * n), 1.6) * 0.95; return true;
  });
  blob(P_DROP, (u, v, t) => {                     // giọt: hạt cứng, mép mềm 1 px, más sáng lệch trên-trái
    const x = (u - 0.5) / 0.26, y = (v - 0.52) / 0.34, r = Math.hypot(x, y);
    if (r > 1.2) return false;
    const hi = 1 - sst(0, 0.5, Math.hypot((u - 0.44) / 0.07, (v - 0.42) / 0.09));
    t.r = t.g = t.b = 0.88 + 0.12 * hi; t.a = clamp(1.3 - r, 0, 1) * 0.96; return true;
  });
  blob(P_LEAF, (u, v, t) => {                     // lá: thoi nhọn, gân giữa, mép răng nhẹ
    const x = (u - 0.5) / 0.2, y = (v - 0.5) / 0.44; if (Math.abs(y) > 1.1) return false;
    const hw = 0.42 * Math.sin(Math.PI * Math.pow(clamp((y + 1) / 2, 0, 1), 0.85)) * (1 - 0.12 * Math.abs(Math.sin(y * 19)));
    const e = (hw - Math.abs(x)) * 12;
    if (e < -0.3) return false;
    const vein = 1 - sst(0.015, 0.05, Math.abs(x)), side = 0.5 + 0.5 * Math.sin((y * 9 - Math.abs(x) * 5) * Math.PI);
    t.r = 0.86 + 0.16 * vein - 0.05 * side; t.g = t.r; t.b = t.r * 0.9; t.a = clamp(e + 0.5, 0, 1) * 0.97; return true;
  });
  blob(P_SPARK, (u, v, t) => {                    // tia lửa: lõi trắng nóng, quầng vàng cam
    const r = Math.hypot(u - 0.5, v - 0.5) / 0.3; if (r > 1.05) return false;
    const core = 1 - sst(0, 0.28, r);
    t.r = 1.0; t.g = 0.72 + 0.28 * core; t.b = 0.3 + 0.7 * core; t.a = Math.max(0, 1 - sst(0.1, 1, r)) * 0.98; return true;
  });
  blob(P_SHEET, (u, v, t) => {                    // vương miện nước: tờ dựng, đáy đặc, mép trên rách thành răng
    if (v < 0.08 || v > 0.92 || Math.abs(u - 0.5) > 0.5) return false;
    const tooth = 0.5 + 0.5 * Math.sin(u * 26 + 1.6 * fbm(u * 9, 3, 55)), top = 0.1 + 0.5 * (1 - tooth), x = Math.abs(u - 0.5) * 2;
    const body = sst(top - 0.06, top + 0.1, v), streak = 0.75 + 0.25 * Math.sin(u * 70 + v * 3), edge = 1 - sst(0.7, 1.0, x);
    t.r = t.g = t.b = 0.93 * streak + 0.07; t.a = body * edge * (0.55 + 0.4 * (1 - v)); return true;
  });
  blob(P_FOAM, (u, v, t) => {                     // bọt trên mặt nước: đĩm xốp
    const r = Math.hypot(u - 0.5, v - 0.5) / 0.44; if (r > 1.05) return false;
    const n = fbm(u * 11 + 7, v * 11 - 3, 66);
    t.r = t.g = t.b = 0.95 + 0.05 * n; t.a = (1 - sst(0.25, 1, r + 0.2 * n)) * (0.55 + 0.3 * n) * 0.9; return true;
  });
  blob(P_GRAIN, (u, v, t) => {                    // hạt cát / tuyết: chấm cứng
    const r = Math.hypot(u - 0.5, v - 0.5) / 0.16; if (r > 1.3) return false;
    t.r = t.g = t.b = 1; t.a = clamp(1.25 - r, 0, 1); return true;
  });
  blob(P_RING, (u, v, t) => {                     // vòng tròn mảnh (sóng lan trên nền cứng)
    const r = Math.hypot(u - 0.5, v - 0.5) / 0.44, d = Math.abs(r - 0.8) / 0.11; if (d > 1.3) return false;
    t.r = t.g = t.b = 1; t.a = clamp(1.2 - d, 0, 1) * 0.75; return true;
  });
  dilateRGB(P.data, P.w, P.h, 4);
  return { data: P.data, w: P.w, h: P.h, cell, cols: PCOLS, rows: 1 };
}
