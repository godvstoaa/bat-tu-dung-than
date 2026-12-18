// ============================================================================
//  FLORA · LÕI LOGIC THUẦN — không three, không DOM (scripts/test-game-flora.mjs nạp thẳng trong Node).
//  Thiết kế: docs/designs/CO-THAT-VA-NHAN-VAT-BLENDER-2026-11-25.md §5.
//    · ngân sách vòng + trần tam giác theo bậc đồ hoạ  (CAP_TRIS / BUDGETS / resolveRings)
//    · rải khe instance trên miền xuyến                 (layoutInstances)
//    · nướng trường mật độ tăng dần theo ngân sách ms  (createFieldBaker) + tra trường (sampleField)
//    · ô atlas → UV, nhiễu mảng                          (cellUV / patch2 — bản JS song song với GLSL)
//  Không import gì cả: flora.js (trình duyệt) và test (Node) dùng chung từng dòng.
// ============================================================================

/** trần tam giác của TOÀN hệ (lá + thẻ + hoa, kể cả khe đã co về 0) theo bậc — hệ cũ 192k (mid) / 216k (high) */
export const CAP_TRIS = Object.freeze({ low: 22000, mid: 150000, high: 280000 }); // hệ cũ: 192k (mid) / 216k (high) — lá thật vòng gần phải dày mới đọc ra ở camera chơi; low 22k (26/11, trước 8k): đủ cho một vòng lá quanh chân
/** tam giác/khóm theo hợp đồng asset Blender (§4): [thấp nhất, cao nhất] */
export const CONTRACT_TRIS = Object.freeze({ lawn: [80, 100], meadow: [70, 91], tall: [56, 70], card: [10, 10], flower: [6, 6] });

/** id loài — ghi vào aSpec.x, shader đọc nguyên văn */
export const SPECIES = Object.freeze({ LAWN: 0, MEADOW: 1, TALL: 2, CARD_LAWN: 3, CARD_MEADOW: 4, CARD_TALL: 5, FLOWER: 6 });
/** kênh A của trường: 0 = thế giới mở (sample của world3d) · 1 = thảm cỏ biệt phủ / biệt thự · 2 = thảm cỏ tiên phủ */
export const KIND = Object.freeze({ OPEN: 0, ESTATE: 1, HEAVEN: 2 });
/** vòng co về 0 từ RING_EDGE·r tới r (không bật tắt đột ngột) */
export const RING_EDGE = 0.72;
/** cao độ màu cỏ nền (sRGB 0–255) — mục tiêu trung bình của tile cỏ (thiết kế §4.4); lá cỏ lấy đây làm gốc */
export const TURF_MEAN_SRGB = Object.freeze([92, 120, 58]);
export const SEASON_INDEX = Object.freeze({ xuan: 0, ha: 1, thu: 2, dong: 3 });
export const FLOWER_RATE = Object.freeze({ xuan: 0.10, ha: 0.06, thu: 0.03, dong: 0.01 }); // tỉ lệ khe có hoa theo mùa (§4.3 cũ)

/**
 * Ngân sách vòng điểm xuất phát (điều chỉnh theo ảnh): r = bán kính (m) tính từ tâm miền C,
 * d = mật độ danh định — số khe = πr²·d. Khe rải đều trên miền xuyến vuông cạnh 2r nên mật độ THẬT
 * trong vòng ≈ 0,785·d (góc miền nằm ngoài vòng).
 */
const ring = (r, d, n = null) => ({ r, d, n });
export const BUDGETS = Object.freeze({
  high: { lawn: ring(4.5, 33), meadow: ring(9, 1.6), cards: ring(14, 3.0), flowers: ring(14, 0, 120), field: { res: 128, margin: 14 }, bakeMs: [5, 3] },
  mid: { lawn: ring(4.0, 18.0), meadow: ring(9, 1.3), cards: ring(12, 3.4), flowers: ring(12, 0, 60), field: { res: 96, margin: 12 }, bakeMs: [5, 3] }, // 25/11: dày lại — bản đầu (3,2 m · 8/m², trần 90k) nhìn phẳng như không có cỏ; hệ cũ ở mid dùng tới 192k
  low: { lawn: ring(1.8, 14), cards: ring(10, 2.2), flowers: ring(10, 0, 30), field: { res: 64, margin: 10 }, bakeMs: [5, 3] }, // low: một vòng lá nhỏ quanh chân (26/11 — bản đầu không bụi lá, nhìn phẳng như không có cỏ), không cỏ đồng — thẻ + ít hoa
});
const RING_ORDER = ['flowers', 'cards', 'meadow', 'lawn']; // thứ tự nhường tam giác: dễ bớt nhất trước
const isBlade = (k) => k === 'lawn' || k === 'meadow';

/**
 * Chốt ngân sách vòng cho một bậc: số khe từng loài + tam giác tương ứng, cắt xuống cho nằm trong trần.
 * `tris` = tam giác/khóm thực đo của hình đang dùng (mặc định: cận trên hợp đồng asset).
 * Mỗi loài lá chia đều 3 biến thể (mỗi lưới vẽ một phần ba khe, không đè nhau) nên số khe là bội của 3.
 */
export function resolveRings(quality, tris = CONTRACT_TRIS) {
  const q = Object.hasOwn(BUDGETS, quality) ? quality : 'mid';
  const b = BUDGETS[q], cap = CAP_TRIS[q];
  const maxOf = (k) => { const v = tris[k]; return Array.isArray(v) ? v[1] : v; };
  const T = { lawn: maxOf('lawn'), meadow: maxOf('meadow'), tall: maxOf('tall'), card: maxOf('card'), flower: maxOf('flower') };
  const stepOf = (k) => (isBlade(k) ? 3 : 1);
  const trisOf = (k, n) => {
    if (k === 'meadow') { const per = n / 3; return per * T.meadow * 2 + per * T.tall; } // 2 khe cỏ đồng + 1 khe cỏ cao
    return n * (k === 'lawn' ? T.lawn : k === 'cards' ? T.card : T.flower);
  };
  const S = {};
  for (const k of RING_ORDER) {
    if (!b[k]) continue;
    const raw = b[k].n ?? Math.round(Math.PI * b[k].r * b[k].r * b[k].d), step = stepOf(k), n = raw - (raw % step);
    S[k] = { r: b[k].r, area: 2 * b[k].r, n, per: isBlade(k) ? n / 3 : n, density: +(n / (Math.PI * b[k].r * b[k].r)).toFixed(3), tris: trisOf(k, n) };
  }
  let total = RING_ORDER.reduce((a, k) => a + (S[k] ? S[k].tris : 0), 0);
  // cắt theo thứ tự: mỗi loài giữ lại tối thiểu 20 %; vẫn vượt thì vòng hai xoá hẳn từ dễ bớt nhất
  for (const pass of [0, 1]) {
    for (const k of RING_ORDER) {
      if (total <= cap || !S[k] || S[k].n === 0) continue;
      const step = stepOf(k), groups = S[k].n / step, unit = trisOf(k, step);
      const keepMin = pass === 0 ? Math.floor(groups * 0.2) : 0;
      const keep = Math.max(keepMin, groups - Math.ceil((total - cap) / unit));
      if (keep >= groups) continue;
      const n = keep * step, t = trisOf(k, n);
      total -= S[k].tris - t; S[k].n = n; S[k].per = isBlade(k) ? n / 3 : n; S[k].tris = t;
      S[k].density = +(n / (Math.PI * S[k].r * S[k].r)).toFixed(3);
    }
  }
  const rMax = Math.max(0, ...Object.values(S).map((o) => o.r));
  const size = 2 * (rMax + b.field.margin);
  return { quality: q, cap, tris: Math.round(total), ...S, field: { res: b.field.res, margin: b.field.margin, size, cell: +(size / b.field.res).toFixed(4) }, bakeMs: [...b.bakeMs] };
}

/** rng tất định (mulberry32) */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Rải `n` khe instance đều khắp miền xuyến cạnh `area`: lưới rung (mỗi ô một khe) — cùng mật độ, không xếp hàng.
 * Trả Float32Array(n·4): (x, z trong miền, nghỉ giữ-không 0..1, hạt giống 0..1).
 * `levels` > 1: khe xếp theo TẦNG (tầng 0 = mật độ nền, mỗi tầng thêm một lưới rung lệch nửa ô) nên cắt
 * `geometry.instanceCount` xuống vẫn còn mẫu đều khắp — dùng cho «mật độ lá theo cao độ camera».
 * Thứ tự trong tầng: variant = thứ tự % 3 (mỗi biến thể nhận đúng 1/3 ô, rải đều).
 */
export function layoutInstances(n, area, seed = 1, { jitter = 0.45, levels = 1 } = {}) {
  if (!(n > 0) || !(area > 0)) return new Float32Array(0); // không khe / không miền → không vẽ gì
  const out = new Float32Array(n * 4);
  const r = mulberry32(seed);
  let rank = 0;
  for (let L = 0; L < levels && rank < n; L++) {
    const nL = Math.min(n - rank, Math.floor(n / levels) + (L < n % levels ? 1 : 0));
    const k = Math.ceil(Math.sqrt(nL)), cell = area / k, cells = k * k;
    const ox = L ? cell * 0.5 : 0, oz = L ? cell * 0.37 : 0;
    for (let c = 0; c < cells && rank < n; c++) {
      if (((((c + 1) * nL) / cells) | 0) === (((c * nL) / cells) | 0)) continue; // ô bỏ — phân bố đều (Bresenham)
      const gx = c % k, gz = (c / k) | 0, q = rank * 4;
      out[q] = (((gx + 0.5 + (r() - 0.5) * 2 * jitter) * cell + ox) % area + area) % area;
      out[q + 1] = (((gz + 0.5 + (r() - 0.5) * 2 * jitter) * cell + oz) % area + area) % area;
      out[q + 2] = r(); out[q + 3] = r();
      rank++;
    }
  }
  return out;
}

/** thứ tự duyệt ô TỪ TÂM RA NGOÀI — đếm theo khoảng cách nguyên (2i+1−res)² + (2j+1−res)², không sắp xếp nổi */
const ringOrder = (res) => {
  const n = res * res, e = 2 * res - 1, max = 2 * e * e, cnt = new Int32Array(max + 2), key = new Int32Array(n);
  for (let j = 0, c = 0; j < res; j++) for (let i = 0; i < res; i++, c++) { const a = 2 * i + 1 - res, b = 2 * j + 1 - res; key[c] = a * a + b * b; cnt[key[c] + 1]++; }
  for (let k = 1; k <= max + 1; k++) cnt[k] += cnt[k - 1];
  const out = new Int32Array(n);
  for (let c = 0; c < n; c++) out[cnt[key[c]]++] = c;
  return out;
};

/**
 * Nướng trường mật độ [cao độ, mật độ 0..1, độ khô 0..1, vùng] — tăng dần theo ngân sách ms mỗi khung, tất định.
 * Lưới KHÓA THEO TOẠ ĐỘ THẾ GIỚI theo khối `chunk × chunk` ô (gốc trường luôn là bội của cạnh khối): đi lại chỉ
 * nướng dải khối mới vào miền, không nướng lại cả trường; vật cản đổi hoặc nhảy xa thì nướng tất cả — theo thứ tự
 * TỪ TÂM RA NGOÀI nên lá quanh người chơi có trước, thẻ xa có sau. `buf` là chính texture của shader (không chép).
 * `sampleAt(x, z)` → mảng (được dùng lại tuỳ ý); `now()` tiêm được để test.
 * step(budgetMs) → số ô vừa nướng; `dirty` = có ô mới ghi (bên gọi báo texture đẩy lên GPU); `radius` = bán kính (m)
 * quanh tâm trường mà mọi ô trong đó đã đúng (Infinity khi rảnh); `justDone` = true đúng mẻ vừa xong cả trường.
 */
export function createFieldBaker({ res, size, sampleAt, chunk = 8, now = () => performance.now() }) {
  const buf = new Float32Array(res * res * 4), st = size / res, nc = Math.max(1, Math.round(res / chunk)), ch = Math.round(res / nc), cs = ch * st;
  const ORDER = ringOrder(res), valid = new Uint8Array(nc * nc), left = new Int32Array(nc * nc);
  const baked = { ox: NaN, oz: NaN, cx: NaN, cz: NaN, ver: -1, cov: 0 }; // ox/oz = góc tây bắc của trường (gửi shader)
  const stat = { bakes: 0, ms: 0, msLast: 0, samplesLast: 0, shifts: 0 };
  let job = null, justDone = false, dirty = false, tmp = null;
  const align = (v) => Math.round(v / cs) * cs;
  /** tâm C đã rời khỏi nửa cạnh khối quanh giữa trường → phải dời gốc (có độ trễ nên không bật tắt khi đứng yên trên mép) */
  const mustMove = (cx, cz) => !Number.isFinite(baked.ox) || Math.abs(cx - (baked.ox + size / 2)) > cs * 0.5 + 1e-6 || Math.abs(cz - (baked.oz + size / 2)) > cs * 0.5 + 1e-6;
  const radiusOf = (c) => { const j = (c / res) | 0, a = 2 * (c - j * res) + 1 - res, b = 2 * j + 1 - res; return 0.5 * st * Math.sqrt(a * a + b * b); };
  /** dời gốc đúng dx·dz khối: dữ liệu trượt trong buffer (ô giữ nguyên toạ độ thế giới), khối trống về 0 và thành ô chưa nướng */
  const shift = (dx, dz) => {
    stat.shifts++;
    if (Math.abs(dx) >= nc || Math.abs(dz) >= nc) { buf.fill(0); valid.fill(0); return; }
    tmp ||= new Float32Array(buf.length); tmp.set(buf);
    const keep = valid.slice(), W = ch * 4;
    for (let cj = 0; cj < nc; cj++) for (let ci = 0; ci < nc; ci++) {
      const si = ci + dx, sj = cj + dz, ok = si >= 0 && si < nc && sj >= 0 && sj < nc, k = cj * nc + ci;
      valid[k] = ok ? keep[sj * nc + si] : 0;
      for (let r = 0; r < ch; r++) {
        const d = ((cj * ch + r) * res + ci * ch) * 4, s = ok ? ((sj * ch + r) * res + si * ch) * 4 : 0;
        if (ok) buf.set(tmp.subarray(s, s + W), d); else buf.fill(0, d, d + W);
      }
    }
  };
  const start = (cx, cz, ver = 0) => {
    justDone = false;
    const mvx = !Number.isFinite(baked.ox) || Math.abs(cx - (baked.ox + size / 2)) > cs * 0.5 + 1e-6, mvz = !Number.isFinite(baked.ox) || Math.abs(cz - (baked.oz + size / 2)) > cs * 0.5 + 1e-6;
    if (Number.isFinite(baked.ox) && !mvx && !mvz && ver === baked.ver) return; // mọi ô còn đúng → không có việc
    const nox = mvx ? align(cx - size / 2) : baked.ox, noz = mvz ? align(cz - size / 2) : baked.oz;
    if (ver !== baked.ver) valid.fill(0); // vật cản đổi → nướng lại cả trường
    if (Number.isFinite(baked.ox) && (nox !== baked.ox || noz !== baked.oz)) shift(Math.round((nox - baked.ox) / cs), Math.round((noz - baked.oz) / cs));
    Object.assign(baked, { ox: nox, oz: noz, cx, cz, ver });
    for (let k = 0; k < valid.length; k++) left[k] = valid[k] ? 0 : ch * ch;
    job = { cur: 0, n: 0, r: 0 };
  };
  const step = (budgetMs = 4) => {
    justDone = false; dirty = false;
    if (!job) return 0;
    let n = 0;
    const t0 = now(), N = ORDER.length;
    while (job.cur < N) {
      const c = ORDER[job.cur++], j = (c / res) | 0, i = c - j * res, k = ((j / ch) | 0) * nc + ((i / ch) | 0);
      if (left[k] > 0) {
        const v = sampleAt(baked.ox + (i + 0.5) * st, baked.oz + (j + 0.5) * st), q = c * 4;
        buf[q] = v[0]; buf[q + 1] = v[1]; buf[q + 2] = v[2] || 0; buf[q + 3] = v[3] || 0;
        if (--left[k] === 0) valid[k] = 1;
        n++; job.n++;
        if ((n & 15) === 0 && now() - t0 >= budgetMs) break;
      } else if ((job.cur & 255) === 0 && now() - t0 >= budgetMs) break;
    }
    job.r = job.cur < N ? radiusOf(ORDER[job.cur]) : Infinity;
    dirty = n > 0;
    if (job.cur >= N) {
      let cov = 0; for (let q = 1; q < buf.length; q += 4) if (buf[q] > 0.02) cov++;
      baked.cov = cov / (res * res);
      stat.bakes++; stat.msLast = now() - t0; stat.samplesLast = job.n; stat.ms += stat.msLast;
      job = null; justDone = true;
    }
    return n;
  };
  /** tỉ lệ ô có cỏ trong vòng bán kính r (m) quanh GIỮA trường — «vùng này có cỏ không» mà không phải đợi nướng xong */
  const covWithin = (r) => {
    const half = res / 2, rr = r / st;
    let n = 0, d = 0;
    for (let j = 0; j < res; j++) { const dz = j + 0.5 - half; if (Math.abs(dz) > rr) continue; for (let i = 0; i < res; i++) { const dx = i + 0.5 - half; if (dx * dx + dz * dz > rr * rr) continue; n++; if (buf[(j * res + i) * 4 + 1] > 0.02) d++; } }
    return n ? d / n : 0;
  };
  return { res, size, chunk: ch, buf, baked, stat, start, step, covWithin, mustMove, get busy() { return !!job; }, get justDone() { return justDone; }, get dirty() { return dirty; }, get radius() { return job ? job.r : Infinity; } };
}

/** Bản JS của gField() trong shader: nội suy 4 ô, ngoài miền → mật độ 0 */
export function sampleField(buf, res, ox, oz, size, x, z, out = [0, 0, 0, 0]) {
  const fx = (x - ox) / size * res - 0.5, fz = (z - oz) / size * res - 0.5;
  const i0 = Math.floor(fx), j0 = Math.floor(fz), tx = fx - i0, tz = fz - j0;
  const cl = (v) => (v < 0 ? 0 : v > res - 1 ? res - 1 : v);
  for (let c = 0; c < 4; c++) {
    const a = buf[(cl(j0) * res + cl(i0)) * 4 + c], b = buf[(cl(j0) * res + cl(i0 + 1)) * 4 + c];
    const d = buf[(cl(j0 + 1) * res + cl(i0)) * 4 + c], e = buf[(cl(j0 + 1) * res + cl(i0 + 1)) * 4 + c];
    const top = a + (b - a) * tx, bot = d + (e - d) * tx;
    out[c] = top + (bot - top) * tz;
  }
  const qx = (x - ox) / size, qz = (z - oz) / size;
  if (qx < 0 || qz < 0 || qx > 1 || qz > 1) out[1] = 0;
  return out;
}

// ---- nhiễu mảng: bản JS THỐNG KÊ của gPatch() trong shader (không trùng bit — chỉ để test / gỡ lỗi)
const sm = (t) => t * t * (3 - 2 * t);
export function hash2i(i, j) {
  let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function valueNoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), tx = sm(x - i), tz = sm(z - j);
  const a = hash2i(i, j), b = hash2i(i + 1, j), c = hash2i(i, j + 1), d = hash2i(i + 1, j + 1);
  const top = a + (b - a) * tx, bot = c + (d - c) * tx;
  return top + (bot - top) * tz;
}
/** (mảng A, mảng B) 0..1 tại toạ độ thế giới — 2 quãng: ô 1,5 m + 0,6 m (A), 1,1 m + 0,5 m (B) */
export function patch2(x, z, out = [0, 0]) {
  out[0] = 0.65 * valueNoise(x / 1.5 + 7.3, z / 1.5 + 7.3) + 0.35 * valueNoise(x / 0.6 + 19.1, z / 0.6 + 19.1);
  out[1] = 0.60 * valueNoise(x / 1.1 + 3.7, z / 1.1 + 3.7) + 0.40 * valueNoise(x / 0.5 + 11.9, z / 0.5 + 11.9);
  return out;
}

// ---- atlas thẻ / hoa (pixel, gốc trên-trái = uv (0, 0) như glTF flipY = false)
/** thẻ: 1024² · ô đứng 128×256 xếp 2 hàng (8 cột), ô ngửa 128×128 từ y = 512 · ô c = loài·3 + biến thể (0..8) */
export const CARD_ATLAS = Object.freeze({ w: 1024, h: 1024, cols: 8, side: [128, 256], top: [128, 128], topY: 512 });
/** hoa: rộng 1152 (9 cột) · ô đứng 128×256 hàng 0 cột 0–8, ô ngửa 128×128 từ y = 512 */
export const FLOWER_ATLAS = Object.freeze({ w: 1152, h: 640, cols: 9, side: [128, 256], top: [128, 128], topY: 512 });
/** hình chữ nhật ô (px) — giống hệt công thức gCellUV() trong shader */
export function cellRect(c, top, atlas = CARD_ATLAS) {
  const col = c % atlas.cols, band = Math.floor(c / atlas.cols), [w, h] = top ? atlas.top : atlas.side;
  return { x: col * w, y: top ? atlas.topY + band * h : band * h, w, h };
}
/** uv trong ô: (lu, lv) 0..1 là toạ độ cục bộ của thẻ (lv = 0 ở mép TRÊN ảnh) */
export function cellUV(c, top, lu, lv, atlas = CARD_ATLAS) {
  const r = cellRect(c, top, atlas); // lùi nửa texel — y hệt gCellUV() trong flora-shaders.js
  return [(r.x + 0.5 + lu * (r.w - 1)) / atlas.w, (r.y + 0.5 + lv * (r.h - 1)) / atlas.h];
}

// ---- màu
export const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const linearToSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
export const TURF_MEAN_LINEAR = Object.freeze(TURF_MEAN_SRGB.map((v) => srgbToLinear(v / 255)));

/** stub trống — cùng giá trị trả với createFlora (dùng khi ?noflora=1) */
export function floraStub(reason = 'stub') {
  return { mesh: null, flowers: null, get empty() { return true; }, update() {}, setDensity() {}, dispose() {},
    stats() { return { stub: true, reason, calls: 0, tris: 0, instances: 0, rings: null, field: null }; } };
}
