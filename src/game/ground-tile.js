// ============================================================================
//  HUYỀN GIỚI — tile cỏ bake Blender thay lớp cỏ vẽ tay (public/models/flora-turf-alb.webp +
//  flora-turf-h.png, 512², liền mạch đúng 3,2 m — docs/designs/CO-THAT-VA-NHAN-VAT-BLENDER-2026-11-25.md §4.4).
//  Việc «nền đất» 25/11. Mô-đun THUẦN: không three, không đụng DOM lúc nạp mô-đun → test bằng node thường
//  (scripts/test-game-flora-turf.mjs). Hai bên dùng:
//    · gen.js         → groundTile(): tải + giải mã MỘT lần trên luồng chính; gen('ground') chờ nó rồi gửi sang Worker
//    · ground-tex.js  → tileToLayer(): lớp 0 = albedo tile lấy mẫu lại tới S + độ cao dựng lại thang cũ
//  Lỗi bất kỳ (404, máy chủ trả HTML thay ảnh, giải mã hỏng, API thiếu, sai khổ, treo quá 6 s) → null
//  → lớp 0 về procedural cũ (grassLayer): không bao giờ làm gãy game.
// ----------------------------------------------------------------------------
//  ĐỘ CAO: shader địa hình trộn lớp theo kênh A của albedo (= byte độ cao):
//    b = max(c[i].a + w[i] − (hmax − 0,28), 0)   (world3d.js, khối map_fragment)
//  Nên độ cao tile KHÔNG dùng thô: nó được dựng lại thang (đơn điệu, kẹp [0,1]) cho trùng TRUNG BÌNH và
//  BÁCH PHÂN VỊ 95 của lớp cỏ thủ tục cũ cùng S → mép cỏ / đất / đường giữ đúng dáng trộn như trước.
//  Thang cũ đo MỘT lần (Chromium, cùng một máy, cùng nguồn grassLayer) và ghi vào TURF.oldHeight cho 2 cỡ game
//  dùng thật (512 = high/mid, 256 = low). Sửa grassLayer → đo lại:
//    node output/flora-char-2026-11-25/turf-pipeline/measure-old-grass.mjs http://127.0.0.1:5307/game.html
//  Cỡ khác (hiện game không dùng) → ground-tex.js tự đo lúc chạy rồi nhớ theo S.
// ============================================================================
export const TURF = Object.freeze({
  size: 512,            // khổ file đã pack (public/models/flora-turf-*), điểm ảnh
  metres: 3.2,          // cạnh tile theo mét — trùng hệ số lặp uA = wp / 3.2 của shader
  timeoutMs: 6000,      // trần chờ tải + giải mã; quá → bỏ tile
  alb: 'models/flora-turf-alb.webp',
  h: 'models/flora-turf-h.png',
  oldHeight: Object.freeze({
    256: Object.freeze({ mean: 0.28729925, p95: 0.7019608 }),
    512: Object.freeze({ mean: 0.59521581, p95: 0.94901961 }),
  }),
});

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const isU8 = (x) => x instanceof Uint8Array || x instanceof Uint8ClampedArray;
const errMsg = (e) => String((e && e.message) || e).slice(0, 160);
const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

// ---------- kiểm tile ----------
/** Tile hợp lệ: { alb: Uint8ClampedArray RGBA S·S·4, h: Uint8Array S·S, S nguyên 2..4096 } — bộ đệm đã chuyển giao (rỗng) bị loại. */
export function validGroundTile(tile) {
  if (!tile || typeof tile !== 'object') return false;
  const S = tile.S;
  if (!Number.isInteger(S) || S < 2 || S > 4096) return false;
  return isU8(tile.alb) && isU8(tile.h) && tile.alb.length >= S * S * 4 && tile.h.length >= S * S;
}

// ---------- lấy mẫu lại (trung bình diện tích, tuần hoàn) ----------
// Bảng một trục: điểm đích x phủ đúng đoạn nguồn [x·S0/S, (x+1)·S0/S) (đơn vị 1/S điểm ảnh), trọng số = phần chồng lấp.
// Toàn số nguyên → không trôi dấu phẩy; nguồn tuần hoàn (tile) nên mép cuối–đầu vẫn liền mạch.
function axisMap(S0, S) {
  const out = new Array(S);
  for (let x = 0; x < S; x++) {
    const a = x * S0, b = (x + 1) * S0, js = [], ws = [];
    for (let j = Math.floor(a / S); j <= Math.floor((b - 1) / S); j++) {
      const o = Math.min(b, (j + 1) * S) - Math.max(a, j * S);
      if (o > 0) { js.push(((j % S0) + S0) % S0); ws.push(o / S0); }
    }
    out[x] = [Int32Array.from(js), Float64Array.from(ws)];
  }
  return out;
}
/**
 * Trung bình diện tích (hộp) tuần hoàn của src (S0×S0, C kênh) về S×S → Float32Array(S·S·C).
 * S = S0 → bản chép nguyên giá trị · S < S0 → gộp vùng (512→256 = trung bình 2×2 đúng) · S > S0 → nội suy theo vùng.
 */
export function resampleArea(src, S0, C, S) {
  const n = S * S * C, out = new Float32Array(n);
  if (!Number.isInteger(S) || S < 1 || S > 8192 || !(S0 >= 1) || !(C >= 1) || src.length < S0 * S0 * C) return out;
  if (S === S0) { out.set(src.subarray(0, n)); return out; }
  const mx = axisMap(S0, S), my = axisMap(S0, S), tmp = new Float32Array(S0 * S * C);
  for (let y = 0; y < S0; y++) {
    const r = y * S0 * C, ro = y * S * C;
    for (let x = 0; x < S; x++) {
      const [js, ws] = mx[x], k = ro + x * C;
      for (let t = 0; t < js.length; t++) { const w = ws[t], p = r + js[t] * C; for (let c = 0; c < C; c++) tmp[k + c] += w * src[p + c]; }
    }
  }
  for (let y = 0; y < S; y++) {
    const [js, ws] = my[y], ro = y * S * C;
    for (let t = 0; t < js.length; t++) {
      const w = ws[t], p = js[t] * S * C;
      for (let i = 0; i < S * C; i++) out[ro + i] += w * tmp[p + i];
    }
  }
  return out;
}

// ---------- thang độ cao ----------
const qSorted = (s, p) => s[Math.min(s.length - 1, Math.floor(s.length * p))];
/** Trung bình + bách phân vị p (mặc định 95) của một trường độ cao — «đích» để dựng lại thang tile. */
export function heightTargets(h, p = 0.95) {
  const s = Float32Array.from(h).sort();
  let m = 0; for (let i = 0; i < h.length; i++) m += h[i];
  return { mean: h.length ? m / h.length : 0, p95: h.length ? qSorted(s, p) : 0, n: h.length };
}
// chỉ số đầu tiên của ts (đã sắp xếp) mà giá trị > x
function upperBound(ts, x) {
  let lo = 0, hi = ts.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (ts[mid] <= x) lo = mid + 1; else hi = mid; }
  return lo;
}
/**
 * Dựng lại thang độ cao: h = kẹp(a + b·t, 0, 1), đơn điệu tăng (b ≥ 0), để p95(h) = target.p95 và trung bình(h) = target.mean.
 * Affine không kẹp có nghiệm đóng. Khi bị kẹp (đất → 0, ngọn → 1): giữ p95 đúng bằng a = p95 − b·q rồi tìm b bằng chia đôi
 * trên t đã sắp xếp + tổng tiền tố (mỗi lần thử O(log n)).
 * @returns {{ a: number, b: number, mode: string, exact: boolean, mean: number, p95: number }}
 */
export function fitHeightRemap(t, target) {
  const n = t.length, ts = Float32Array.from(t).sort(), pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + ts[i];
  const m = n ? pre[n] / n : 0, q = n ? qSorted(ts, 0.95) : 0;
  const meanAt = (a, b) => {
    if (!(b > 0)) return clamp01(a);
    const j0 = upperBound(ts, -a / b), j1 = upperBound(ts, (1 - a) / b);   // v ≤ 0 trước j0, v > 1 từ j1
    return (a * (j1 - j0) + b * (pre[j1] - pre[j0]) + (n - j1)) / n;
  };
  const Mo = target ? target.mean : NaN, Po = target ? target.p95 : NaN;
  const done = (a, b, mode, exact) => ({ a, b, mode, exact, mean: meanAt(a, b), p95: clamp01(a + b * q) });
  if (!n || !Number.isFinite(Mo) || !Number.isFinite(Po)) return done(0, 1, 'giữ nguyên', false);
  if (q - m < 1e-7) return done(clamp01(Mo), 0, 'phẳng', false);             // tile gần một mức → trải đúng trung bình cũ
  const b = (Po - Mo) / (q - m), a0 = Po - b * q;
  if (a0 >= 0 && a0 + b <= 1) return done(a0, b, 'affine', true);
  // Bị kẹp ở một hoặc hai đầu. f(b) = trung bình khớp p95 − trung bình đích; cần f(lo) ≥ 0 ≥ f(hi) rồi chia đôi theo hàm mũ.
  const f = (bb) => meanAt(Po - bb * q, bb) - Mo;
  let lo = b, hi = b;
  if (f(b) >= 0) { for (let k = 0; k < 400 && f(hi) > 0; k++) hi *= 1.25; }                       // đất bị kẹp về 0 (trung bình dư) → tăng tương phản
  else { for (let k = 0; k < 400 && f(lo) < 0 && lo > 1e-12; k++) lo /= 1.25; }                   // ngọn bị kẹp về 1 (trung bình thiếu) → giảm tương phản
  const exact = f(lo) >= 0 && f(hi) <= 0;
  if (exact) for (let k = 0; k < 60; k++) { const mid = Math.sqrt(lo * hi); if (f(mid) >= 0) lo = mid; else hi = mid; }
  return done(Po - Math.sqrt(lo * hi) * q, Math.sqrt(lo * hi), 'affine+kẹp', exact);
}

/**
 * Tile → «lớp» đúng dạng grassLayer của ground-tex.js: { S, rgb: Float32Array(S·S·3) sRGB, h: Float32Array(S·S) }.
 * rgb = albedo tile lấy mẫu lại tới S (trung bình diện tích) · h = độ cao tile lấy mẫu lại rồi dựng lại thang theo targets
 * (targets = null → giữ nguyên thang, chỉ kẹp [0,1]). fit = số đo phép dựng lại thang (để test / dò).
 */
export function tileToLayer(tile, S, targets = null) {
  const N = S * S, rgb = new Float32Array(N * 3), h = new Float32Array(N);
  const a = resampleArea(tile.alb, tile.S, 4, S);
  for (let i = 0; i < N; i++) {
    // lưu (byte + 0,5)/255: rgba() của ground-tex.js nhân 255 rồi cắt số nguyên → trả lại ĐÚNG byte của tile
    rgb[i * 3] = (Math.round(a[i * 4]) + 0.5) / 255; rgb[i * 3 + 1] = (Math.round(a[i * 4 + 1]) + 0.5) / 255; rgb[i * 3 + 2] = (Math.round(a[i * 4 + 2]) + 0.5) / 255;
  }
  // độ cao: byte 0..255 → lấy mẫu lại → về [0,1] TRƯỚC khi dựng lại thang (thang tính theo 0 = đất, 1 = ngọn cao nhất)
  const t = resampleArea(tile.h, tile.S, 1, S);
  for (let i = 0; i < N; i++) t[i] /= 255;
  const fit = fitHeightRemap(t, targets);
  for (let i = 0; i < N; i++) h[i] = clamp01(fit.a + fit.b * t[i]);
  return { S, rgb, h, fit };
}

// ---------- nạp tile trên luồng chính (trình duyệt) ----------
const state = { state: 'idle', reason: '', ms: 0, readyAt: 0, S: 0 };
let value;   // undefined = chưa xong · null = không có tile · tile = có
/** Trạng thái lần nạp gần nhất: { state: 'idle'|'off'|'loading'|'ok'|'failed', reason, ms, readyAt, S } — để dò / đo. */
export function turfState() { return { ...state }; }
/**
 * Đọc tile ĐỒNG BỘ: tile khi đã giải mã xong · null khi đã trả lời là không có · undefined khi còn đang tải.
 * gen.js dùng để gửi job 'ground' ngay trong cùng một nhịp (giữ đúng thứ tự việc trong Worker như bản cũ).
 */
export function turfTileSync() { return value; }
let once = null;
/** Tile đã giải mã (hoặc null). Mô-đun giữ MỘT lời hứa — gọi nhiều lần vẫn chỉ tải một lần; không bao giờ từ chối. */
export function groundTile(opts) {
  if (!once) once = loadGroundTile(opts).catch((e) => { value = null; Object.assign(state, { state: 'failed', reason: 'lỗi ngoài dự kiến: ' + errMsg(e) }); return null; });
  return once;
}

/** Cờ gỡ để kiểm: ?turf=off → không tải tile, lớp 0 luôn về procedural. */
export function turfDisabled(search = typeof location !== 'undefined' ? location.search : '') {
  try { const v = new URLSearchParams(search).get('turf'); return v != null && /^(0|off|no|false)$/i.test(v.trim()); } catch (e) { return false; }
}

// chữ ký đầu file (chống máy chủ trả trang HTML 200 thay ảnh — chuyện vẫn xảy ra trên web khi thiếu file tĩnh)
const MAGIC = {
  webp: (b) => b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  png: (b) => b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a,
};

// giải mã bằng createImageBitmap + canvas 2D (trình duyệt) → RGBA size²·size²
async function browserDecode(buf, size, CIB) {
  let bmp;
  try { bmp = await CIB(new Blob([buf]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }   // giữ nguyên byte sRGB
  catch (e) { bmp = await CIB(new Blob([buf])); }                                                        // trình duyệt cũ không nhận tuỳ chọn
  try {
    if (bmp.width !== size || bmp.height !== size) throw new Error(`khổ ${bmp.width}×${bmp.height} ≠ ${size}×${size}`);
    const cv = typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: size, height: size }) : new OffscreenCanvas(size, size);
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('không có canvas 2D');
    ctx.drawImage(bmp, 0, 0);
    return ctx.getImageData(0, 0, size, size).data;
  } finally { if (bmp && bmp.close) bmp.close(); }
}

/**
 * Tải + giải mã 2 file tile, trả tile { alb, h, S } hoặc null. Mọi lỗi đều trả null kèm lý do trong turfState().
 * Tham số có thể tiêm để test (node): base, fetch, decode(buf, kind, size) → RGBA, disabled.
 */
export async function loadGroundTile(o = {}) {
  const t0 = now(), size = o.size || TURF.size, timeoutMs = o.timeoutMs || TURF.timeoutMs;
  const done = (st, reason, tile) => { value = tile || null; Object.assign(state, { state: st, reason: reason || '', ms: +(now() - t0).toFixed(1), readyAt: now(), S: tile ? tile.S : 0 }); return tile || null; };
  if (o.disabled ?? turfDisabled()) return done('off', '?turf=off');
  Object.assign(state, { state: 'loading', reason: '' });
  const base = o.base ?? (typeof document !== 'undefined' ? document.baseURI : null);
  const fetchImpl = o.fetch ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  const decode = o.decode ?? (typeof createImageBitmap === 'function' ? (buf, kind, sz) => browserDecode(buf, sz, createImageBitmap.bind(globalThis)) : null);
  if (!base || !fetchImpl || !decode) return done('failed', 'API thiếu (fetch / createImageBitmap / canvas 2D)');
  const files = { alb: (o.files && o.files.alb) || TURF.alb, h: (o.files && o.files.h) || TURF.h };
  let urls;
  try { urls = { alb: new URL(files.alb, base).href, h: new URL(files.h, base).href }; } catch (e) { return done('failed', 'URL hỏng: ' + errMsg(e)); }
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const deadline = t0 + timeoutMs;
  // mỗi bước phải xong trước hạn chung; quá hạn → huỷ fetch + trả null (không chờ giải mã treo)
  const guard = (p) => {
    let id;
    const timer = new Promise((_, rej) => { id = setTimeout(() => { const e = new Error(`quá ${timeoutMs} ms`); if (ctrl) ctrl.abort(e); rej(e); }, Math.max(0, deadline - now())); });
    return Promise.race([p, timer]).finally(() => clearTimeout(id));
  };
  try {
    const get = async (url, kind) => {
      const r = await guard(fetchImpl(url, ctrl ? { signal: ctrl.signal } : undefined));
      if (!r || !r.ok) throw new Error(`HTTP ${r ? r.status : '?'} · ${kind}`);
      const buf = new Uint8Array(await guard(r.arrayBuffer()));
      if (!MAGIC[kind](buf)) throw new Error(`không phải ảnh ${kind} (máy chủ trả trang khác thay ảnh)`);
      return buf;
    };
    const [ba, bh] = await Promise.all([get(urls.alb, 'webp'), get(urls.h, 'png')]);
    const [alb, hh] = await Promise.all([guard(decode(ba, 'alb', size)), guard(decode(bh, 'h', size))]);
    if (!isU8(alb) || !isU8(hh) || alb.length < size * size * 4 || hh.length < size * size * 4) throw new Error('giải mã thiếu điểm ảnh');
    const h = new Uint8Array(size * size);
    for (let i = 0; i < h.length; i++) h[i] = hh[i * 4];       // PNG xám: R = G = B
    const tile = { alb: new Uint8ClampedArray(alb.buffer, alb.byteOffset, size * size * 4), h, S: size };
    if (!validGroundTile(tile)) throw new Error('tile không hợp lệ sau giải mã');
    return done('ok', '', tile);
  } catch (e) {
    return done('failed', errMsg(e));
  }
}
