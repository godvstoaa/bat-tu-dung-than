// ============================================================================
//  KIỂM TILE CỎ BAKE + ĐƯỜNG ĐI FALLBACK CỦA NỀN ĐẤT (việc «nền đất», FEEDBACK_LOG 25/11) — node thường.
//    node scripts/test-game-flora-turf.mjs
//  Mỗi mục in ✅ / ❌; trượt mục nào thì thoát mã 1.
//    1–5. mô-đun thuần src/game/ground-tile.js — kiểm tile · lấy mẫu lại 512 / 256 / cỡ lẻ · dựng lại thang độ cao
//         (trung bình + p95 trùng đích ± 2 %) · tile → lớp 0 · bộ nạp (404, HTML thay ảnh, sai khổ, treo)
//    6. src/game/ground-tex.js › groundLayersData(S, tile) — không tile / tile hỏng → BYTE Y HỆT mã trước khi sửa
//         (hash vàng GOLDEN, chụp từ bản cũ bằng --capture-golden) · có tile → lớp 0 = tile, lớp 1–3 không đổi
//    7. scripts/flora-pack-turf.mjs — pack + --check trên cặp master giả trong thư mục tạm
//  Canvas 2D trong node là BỘ GIẢ tất định (node không có OffscreenCanvas): phần nét vẽ chỉ mang tính hình thức,
//  nhưng nền, lớp 1–3, đóng gói, normal là mã thật. Nét vẽ thật được kiểm trên Chromium qua
//  output/flora-char-2026-11-25/turf-pipeline/ (export-before.json so với export.json).
//  Lấy lại hash vàng khi grassLayer đổi CÓ CHỦ ĐÍCH (in mã cũ ra một file rồi):
//    git show <commit-cũ>:src/game/ground-tex.js > /tmp/ground-tex-old.js
//    node scripts/test-game-flora-turf.mjs --capture-golden /tmp/ground-tex-old.js
// ============================================================================
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import zlib from 'node:zlib';
import sharp from 'sharp';
import * as T from '../src/game/ground-tile.js';
import { PACK, png16, png16Encode, seamRatio } from './flora-pack-turf.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PACK_JS = join(ROOT, 'scripts', 'flora-pack-turf.mjs');

// ---------- bộ giả canvas 2D tất định ----------
function installCanvasStub() {
  const greyOf = (s) => {
    if (typeof s !== 'string') return 128;
    let m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/); if (m) return Math.round((+m[1] * 299 + +m[2] * 587 + +m[3] * 114) / 1000);
    m = s.match(/^#([0-9a-f]{6})$/i); if (m) { const v = parseInt(m[1], 16); return Math.round((((v >> 16) & 255) * 299 + ((v >> 8) & 255) * 587 + (v & 255) * 114) / 1000); }
    return 128;
  };
  class Ctx2D {
    constructor(c) { this.canvas = c; this.fillStyle = '#000'; this.strokeStyle = '#000'; this.lineWidth = 1; this.lineCap = 'butt'; this.img = null; this.ops = 0; }
    createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; }
    putImageData(id) { this.img = new Uint8ClampedArray(id.data); }
    getImageData(x, y, w, h) { const d = new Uint8ClampedArray(w * h * 4); if (this.img) d.set(this.img.subarray(0, d.length)); return { width: w, height: h, data: d }; }
    // nét / hình: bôi k điểm ảnh theo số thứ tự phép vẽ + độ sáng màu (tất định trong từng lớp)
    _paint(style, k) {
      if (!this.img) return;
      const S = this.canvas.width, g = greyOf(style), n = S * S;
      for (let j = 0; j < k; j++) { this.ops++; const p = ((Math.imul(this.ops, 2654435761) ^ Math.imul(g + 1, 40503)) >>> 0) % n, v = (g + j) & 255; this.img[p * 4] = this.img[p * 4 + 1] = this.img[p * 4 + 2] = this.img[p * 4 + 3] = v; }
    }
    stroke() { this._paint(this.strokeStyle, 3); }
    fill() { this._paint(this.fillStyle, 2); }
    beginPath() {} moveTo() {} lineTo() {} quadraticCurveTo() {} closePath() {} arc() {} ellipse() {}
    createRadialGradient() { return { addColorStop() {} }; }
  }
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; this._c = new Ctx2D(this); } getContext() { return this._c; } };
}

const sha = (b) => createHash('sha1').update(b).digest('hex').slice(0, 16);
const layerHashes = (d) => { const n = d.S * d.S * 4; return { alb: sha(d.alb), nrm: sha(d.nrm), l0a: sha(d.alb.subarray(0, n)), l0n: sha(d.nrm.subarray(0, n)) }; };

// ---------- chế độ chụp hash vàng từ mã CŨ ----------
if (process.argv[2] === '--capture-golden') {
  const old = process.argv[3];
  if (!old || !existsSync(old)) { console.error('dùng: --capture-golden <file ground-tex.js bản cũ>'); process.exit(2); }
  const { registerHooks } = await import('node:module');
  const src = readFileSync(old, 'utf8'), target = pathToFileURL(join(ROOT, 'src', 'game', 'ground-tex.js')).href;
  registerHooks({ load(url, ctx, next) { return url === target ? { format: 'module', source: src, shortCircuit: true } : next(url, ctx); } });
  installCanvasStub();
  const GT = await import('../src/game/ground-tex.js');
  const out = {};
  for (const S of [64, 256]) { out[S] = layerHashes(GT.groundLayersData(S)); console.log('GOLDEN', S, JSON.stringify(out[S])); }
  console.log(`const GOLDEN = ${JSON.stringify(out)};`);
  process.exit(0);
}

// ---------- công cụ ----------
let bad = 0, n = 0;
const check = (name, ok, note = '') => { n++; console.log(`${ok ? '✅' : '❌'} ${name}${note ? ' — ' + note : ''}`); if (!ok) bad++; };
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const allFinite = (a) => { for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) return false; return true; };
const close = (got, want, rel = 0.02, abs = 1e-4) => Math.abs(got - want) <= Math.max(abs, rel * Math.abs(want));
const sameFrom = (A, B, from) => { for (let i = from; i < A.length; i++) if (A[i] !== B[i]) return false; return A.length === B.length; };

/** Tile giả tất định: albedo nhiễu + vân, độ cao hai mức đất / ngọn có chuyển tiếp. */
function makeTile(S, seed = 7) {
  const r = rng(seed), alb = new Uint8ClampedArray(S * S * 4), h = new Uint8Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, u = x / S, v = y / S;
    const blade = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 5 + Math.sin(v * Math.PI * 2 * 3) * 2) * Math.cos(v * Math.PI * 2 * 4);
    const g = blade * (0.75 + 0.25 * r());
    alb[i * 4] = 40 + 90 * g; alb[i * 4 + 1] = 70 + 110 * g; alb[i * 4 + 2] = 20 + 50 * g; alb[i * 4 + 3] = 255;
    h[i] = Math.round(255 * Math.min(1, Math.max(0, (blade - 0.35) / 0.3)));
  }
  return { alb, h, S };
}
/** Tham chiếu lấy mẫu trung bình diện tích (cài đặt riêng, không tách trục): mỗi điểm đích cộng mọi điểm nguồn chồng lấp. */
function refResample(src, S0, C, S) {
  const out = new Float64Array(S * S * C);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    for (let j = 0; j < S0; j++) {
      const oy = Math.max(0, Math.min((y + 1) * S0, (j + 1) * S) - Math.max(y * S0, j * S));
      if (oy <= 0) continue;
      for (let i = 0; i < S0; i++) {
        const ox = Math.max(0, Math.min((x + 1) * S0, (i + 1) * S) - Math.max(x * S0, i * S));
        if (ox <= 0) continue;
        for (let c = 0; c < C; c++) out[(y * S + x) * C + c] += ox * oy * src[(j * S0 + i) * C + c];
      }
    }
    for (let c = 0; c < C; c++) out[(y * S + x) * C + c] /= S0 * S0;
  }
  return out;
}
/** Trả dữ liệu nén của chunk IDAT đầu tiên trong một PNG. */
const idatOf = (buf) => { let p = 8; while (p + 12 <= buf.length) { const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8); if (type === 'IDAT') return buf.subarray(p + 8, p + 8 + len); p += 12 + len; } throw new Error('PNG không có IDAT'); };

console.log('1. ground-tile.js — kiểm tile');
{
  const S = 64, N = S * S;
  const good = [{ alb: new Uint8ClampedArray(N * 4), h: new Uint8Array(N), S }, { alb: new Uint8Array(N * 4), h: new Uint8ClampedArray(N), S }, { alb: Buffer.alloc(N * 4), h: Buffer.alloc(N), S }];
  check('validGroundTile nhận { alb RGBA, h, S } với Uint8ClampedArray / Uint8Array / Buffer', good.every(T.validGroundTile));
  const detached = new Uint8Array(N * 4); structuredClone(detached, { transfer: [detached.buffer] });
  const badTiles = [null, undefined, {}, [], { S }, { alb: new Uint8Array(N * 4), h: new Uint8Array(N) }, { alb: new Uint8Array(N * 4 - 1), h: new Uint8Array(N), S }, { alb: new Uint8Array(N * 4), h: new Uint8Array(N - 1), S }, { alb: detached, h: new Uint8Array(N), S }, { alb: [1, 2], h: [1], S }, { alb: new Uint8Array(N * 4), h: new Uint8Array(N), S: 64.5 }, { alb: new Uint8Array(N * 4), h: new Uint8Array(N), S: 1 }, { alb: new Uint8Array(N * 4), h: new Uint8Array(N), S: 5000 }];
  const leaked = badTiles.map((t, i) => (T.validGroundTile(t) ? i : -1)).filter((i) => i >= 0);
  check(`validGroundTile loại ${badTiles.length} dạng hỏng (null, {}, thiếu / ngắn / rỗng bộ đệm, S lạ)`, leaked.length === 0, leaked.length ? `lọt qua: mục ${leaked.join(',')}` : '');
}

console.log('2. ground-tile.js — lấy mẫu lại (trung bình diện tích, tuần hoàn)');
{
  const r = rng(11);
  let worst = 0, worstAt = '';
  for (const [S0, S] of [[16, 16], [16, 8], [12, 7], [12, 5], [5, 8], [12, 17], [9, 9], [7, 3], [64, 41]]) {
    const src = new Uint8Array(S0 * S0 * 4); for (let i = 0; i < src.length; i++) src[i] = (r() * 256) | 0;
    const out = T.resampleArea(src, S0, 4, S), ref = refResample(src, S0, 4, S);
    for (let i = 0; i < out.length; i++) { const d = Math.abs(out[i] - ref[i]); if (d > worst) { worst = d; worstAt = `${S0}→${S}`; } }
  }
  check('khớp tham chiếu bruteforce ở 9 cỡ (gồm thu 12→7, 12→5, 7→3 và phóng 5→8, 12→17)', worst <= 1e-3, `lệch lớn nhất ${worst.toExponential(1)} ở ${worstAt}`);
  const ident = new Uint8Array(9 * 9 * 4); for (let i = 0; i < ident.length; i++) ident[i] = (i * 7) & 255;
  check('S = S0 → bản chép nguyên giá trị', T.resampleArea(ident, 9, 4, 9).every((v, i) => v === ident[i]));
  const big = new Uint8Array(512 * 512 * 4); const rb = rng(5); for (let i = 0; i < big.length; i++) big[i] = (rb() * 256) | 0;
  const half = T.resampleArea(big, 512, 4, 256);
  let d256 = 0;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) for (let c = 0; c < 4; c++) {
    const m = (big[((y * 2) * 512 + x * 2) * 4 + c] + big[((y * 2) * 512 + x * 2 + 1) * 4 + c] + big[((y * 2 + 1) * 512 + x * 2) * 4 + c] + big[((y * 2 + 1) * 512 + x * 2 + 1) * 4 + c]) / 4;
    d256 = Math.max(d256, Math.abs(half[(y * 256 + x) * 4 + c] - m));
  }
  check('512 → 256 = trung bình đúng ô 2×2', d256 <= 1e-4, `lệch lớn nhất ${d256}`);
  // nguồn tuần hoàn tần thấp → lấy lại đúng hàm gốc, không méo
  const S0 = 512, S = 333, f = (x, y, sz) => 128 + 90 * Math.sin((x / sz) * Math.PI * 2 * 3) * Math.cos((y / sz) * Math.PI * 2 * 2);
  const per = new Uint8Array(S0 * S0); for (let y = 0; y < S0; y++) for (let x = 0; x < S0; x++) per[y * S0 + x] = Math.round(f(x + 0.5, y + 0.5, S0));
  const odd = T.resampleArea(per, S0, 1, S);
  let err = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) err = Math.max(err, Math.abs(odd[y * S + x] - f(x + 0.5, y + 0.5, S)));
  check('cỡ lẻ 333: nguồn sin tuần hoàn lấy lại đúng (không lệch pha, không méo)', err < 2.5, `sai số lớn nhất ${err.toFixed(2)} trên biên độ 180`);
  // tính TUẦN HOÀN của phép lấy mẫu: lưới đích chia ĐÚNG một chu kỳ nguồn (trung bình giữ nguyên ở mọi cỡ), và ở cỡ
  // chia hết (256 = low của game, 128) mọi ô đích — kể cả hai ô hai bên mép cuối↔đầu — có cùng hình học, nên với nhiễu
  // hạt trắng tỉ lệ MAD mép/kề ≈ 1 (không có đường may).
  const rw = rng(77), noise = new Uint8Array(S0 * S0); for (let i = 0; i < noise.length; i++) noise[i] = (rw() * 256) | 0;
  let mSrc = 0; for (let i = 0; i < noise.length; i++) mSrc += noise[i]; mSrc /= noise.length;
  const kept = [333, 300, 511, 600].map((Sz) => { const a = T.resampleArea(noise, S0, 1, Sz); let m = 0; for (let i = 0; i < a.length; i++) m += a[i]; return Math.abs(m / a.length - mSrc); });
  check('lưới đích chia đúng một chu kỳ nguồn: trung bình giữ nguyên ở cỡ 333 / 300 / 511 / 600 (lệch < 0,5 mức)', kept.every((d) => d < 0.5), `lệch ${kept.map((d) => d.toFixed(3)).join(' · ')}`);
  const ratios = [256, 128].map((Sz) => { const s = seamRatio(Float32Array.from(T.resampleArea(noise, S0, 1, Sz)), Sz, Sz); return Math.max(s.col, s.row); });
  check('cỡ chia hết (256 = low của game, 128): mép cuối↔đầu lệch nhau đúng như hai mép kề (tỉ lệ ≈ 1, < 1,1)', ratios.every((v) => v < 1.1), `tỉ lệ ${ratios.map((v) => v.toFixed(3)).join(' · ')} (1.0 = không thấy đường may)`);
}

console.log('3. ground-tile.js — dựng lại thang độ cao (trung bình + p95 = thang cũ, đơn điệu)');
{
  const r = rng(23), N = 8192, u = () => r();
  const dists = {
    'nền đất nhiều (u²)': () => u() * u(),
    'đều': () => u(),
    'dồn giữa (tổng 3 đều)': () => (u() + u() + u()) / 3,
    'hai cực đất / ngọn': () => (u() < 0.45 ? 0.05 * u() : 0.9 + 0.1 * u()),
    'ngọn ép sát 1': () => 0.75 + 0.25 * u(),
  };
  const targets = [['thang cũ 512', T.TURF.oldHeight[512]], ['thang cũ 256', T.TURF.oldHeight[256]], ['cao', { mean: 0.9, p95: 0.99 }], ['thấp', { mean: 0.1, p95: 0.5 }], ['phẳng', { mean: 0.6, p95: 0.62 }]];
  const fails = [], modes = {};
  for (const [dn, gen] of Object.entries(dists)) {
    const t = new Float32Array(N); for (let i = 0; i < N; i++) t[i] = gen();
    for (const [tn, tg] of targets) {
      const fit = T.fitHeightRemap(t, tg), out = new Float32Array(N);
      for (let i = 0; i < N; i++) { const v = fit.a + fit.b * t[i]; out[i] = v < 0 ? 0 : v > 1 ? 1 : v; }
      const got = T.heightTargets(out), mono = fit.b >= 0 && allFinite(out) && out.every((v) => v >= 0 && v <= 1);
      modes[fit.mode] = (modes[fit.mode] || 0) + 1;
      if (!(close(got.mean, tg.mean) && close(got.p95, tg.p95) && mono && fit.exact)) fails.push(`${dn}→${tn}: mean ${got.mean.toFixed(4)}/${tg.mean.toFixed(4)} · p95 ${got.p95.toFixed(4)}/${tg.p95.toFixed(4)} · ${fit.mode}${fit.exact ? '' : ' (không khớp được)'}`);
    }
  }
  check('25 tổ hợp (5 dạng phân bố × 5 đích): trung bình + p95 lệch ≤ 2 %, bản đồ đơn điệu, trong [0,1]', fails.length === 0, fails.length ? fails.join(' · ') : `các dạng gặp: ${Object.entries(modes).map(([k, v]) => `${k} ×${v}`).join(', ')}`);
  const flat = T.fitHeightRemap(new Float32Array(1000).fill(0.3), { mean: 0.5, p95: 0.9 });
  check('tile phẳng (một mức) → trải đúng trung bình cũ, không chia 0, không NaN', flat.mode === 'phẳng' && flat.b === 0 && flat.a === 0.5 && flat.mean === 0.5 && Number.isFinite(flat.p95));
  const none = T.fitHeightRemap(new Float32Array(16).fill(0.2), null);
  check('không có đích → giữ nguyên thang (a = 0, b = 1)', none.a === 0 && none.b === 1 && none.mode === 'giữ nguyên');
}

console.log('4. ground-tile.js — tileToLayer (tile → lớp 0)');
{
  const tile = makeTile(512, 7), toByte = (v) => Math.max(0, Math.min(255, v * 255)) | 0;   // đúng cách đóng gói rgba() của ground-tex.js
  const OLD = T.TURF.oldHeight;
  const L512 = T.tileToLayer(tile, 512, OLD[512]);
  let rgbDiff = 0; for (let i = 0; i < 512 * 512; i++) for (let c = 0; c < 3; c++) rgbDiff = Math.max(rgbDiff, Math.abs(toByte(L512.rgb[i * 3 + c]) - tile.alb[i * 4 + c]));
  check('S = 512: albedo lớp 0 = đúng từng byte albedo tile', rgbDiff === 0, `lệch lớn nhất ${rgbDiff}`);
  const st = T.heightTargets(L512.h);
  check('S = 512: độ cao sau dựng lại thang trùng thang cũ ± 2 %', close(st.mean, OLD[512].mean) && close(st.p95, OLD[512].p95), `mean ${st.mean.toFixed(4)} (đích ${OLD[512].mean.toFixed(4)}) · p95 ${st.p95.toFixed(4)} (đích ${OLD[512].p95.toFixed(4)}) · ${L512.fit.mode} a=${L512.fit.a.toFixed(3)} b=${L512.fit.b.toFixed(3)}`);
  const L256 = T.tileToLayer(tile, 256, OLD[256]);
  let boxDiff = 0;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) for (let c = 0; c < 3; c++) {
    const m = (tile.alb[((y * 2) * 512 + x * 2) * 4 + c] + tile.alb[((y * 2) * 512 + x * 2 + 1) * 4 + c] + tile.alb[((y * 2 + 1) * 512 + x * 2) * 4 + c] + tile.alb[((y * 2 + 1) * 512 + x * 2 + 1) * 4 + c]) / 4;
    boxDiff = Math.max(boxDiff, Math.abs(toByte(L256.rgb[(y * 256 + x) * 3 + c]) - Math.round(m)));
  }
  const st256 = T.heightTargets(L256.h);
  check('S = 256 (low): albedo = trung bình 2×2, độ cao trùng thang cũ 256 ± 2 %', boxDiff === 0 && close(st256.mean, OLD[256].mean) && close(st256.p95, OLD[256].p95), `albedo lệch ${boxDiff} · mean ${st256.mean.toFixed(4)} (đích ${OLD[256].mean.toFixed(4)}) · p95 ${st256.p95.toFixed(4)} (đích ${OLD[256].p95.toFixed(4)})`);
  const L333 = T.tileToLayer(tile, 333, OLD[512]);
  const st333 = T.heightTargets(L333.h);
  check('cỡ lẻ S = 333: đủ kích thước, hữu hạn, thống kê khớp đích ± 2 %', L333.rgb.length === 333 * 333 * 3 && L333.h.length === 333 * 333 && allFinite(L333.rgb) && allFinite(L333.h) && close(st333.mean, OLD[512].mean) && close(st333.p95, OLD[512].p95), `mean ${st333.mean.toFixed(4)} · p95 ${st333.p95.toFixed(4)}`);
  const ident = T.tileToLayer(tile, 512, null);
  let hDiff = 0; for (let i = 0; i < 512 * 512; i++) hDiff = Math.max(hDiff, Math.abs(ident.h[i] - tile.h[i] / 255));
  check('targets = null → giữ nguyên thang tile (chỉ kẹp [0,1])', hDiff < 1e-6, `lệch ${hDiff.toExponential(1)}`);
  const ident2 = T.tileToLayer(tile, 256, null), ref256 = refResample(tile.h, 512, 1, 256);
  let hDiff2 = 0; for (let i = 0; i < 256 * 256; i++) hDiff2 = Math.max(hDiff2, Math.abs(ident2.h[i] - ref256[i] / 255));
  check('targets = null, S = 256 → độ cao = trung bình 2×2 của tile (về [0,1])', hDiff2 < 1e-5, `lệch ${hDiff2.toExponential(1)}`);
  const degen = [{ alb: new Uint8ClampedArray(64), h: new Uint8Array(16), S: 2 }, { alb: new Uint8ClampedArray(64).fill(255), h: new Uint8Array(16).fill(255), S: 2 }, { alb: new Uint8ClampedArray(16 * 4).fill(200), h: new Uint8Array(16).fill(90), S: 4 }];
  const okD = degen.every((t) => { for (const S of [2, 3, 7, 64]) for (const tg of [{ mean: 0.4, p95: 0.8 }, null]) { const L = T.tileToLayer(t, S, tg); if (!allFinite(L.rgb) || !allFinite(L.h) || L.h.some((v) => v < 0 || v > 1) || L.rgb.some((v) => v < 0.5 / 255 - 1e-9 || v > 255.5 / 255 + 1e-9)) return false; } return true; });
  check('tile suy biến (đất trống, ngọn kín, một mức) × S = 2/3/7/64: không NaN, trong [0,1]', okD);
  const a1 = T.tileToLayer(tile, 256, OLD[256]), a2 = T.tileToLayer(tile, 256, OLD[256]);
  check('tất định: hai lần dựng ra y hệt', sha(Buffer.from(a1.rgb.buffer)) === sha(Buffer.from(a2.rgb.buffer)) && sha(Buffer.from(a1.h.buffer)) === sha(Buffer.from(a2.h.buffer)));
}

console.log('5. ground-tile.js — bộ nạp (fallback khi thiếu / hỏng)');
{
  const WEBP = Buffer.alloc(64); Buffer.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]).copy(WEBP);
  const PNG = Buffer.alloc(64); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(PNG);
  const mkFetch = (table) => async (url) => {
    const e = table[new URL(url).pathname];
    if (!e) return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
    if (e.hang) return new Promise(() => {});
    return { ok: e.status === 200, status: e.status, arrayBuffer: async () => e.body.buffer.slice(e.body.byteOffset, e.body.byteOffset + e.body.byteLength) };
  };
  const dec = (size) => async () => new Uint8ClampedArray(size * size * 4).fill(128);
  const A = '/' + T.TURF.alb, H = '/' + T.TURF.h;
  const full = { [A]: { status: 200, body: WEBP }, [H]: { status: 200, body: PNG } };
  const base = 'http://test.local/game.html';
  const state = () => T.turfState();
  const t1 = await T.loadGroundTile({ base, size: 4, fetch: mkFetch(full), decode: dec(4) });
  check('tải đủ 2 file → tile { alb, h, S } hợp lệ, trạng thái ok', !!t1 && T.validGroundTile(t1) && t1.S === 4 && t1.h[0] === 128 && t1.alb[3] === 128 && state().state === 'ok');
  check('URL: models/… tính tương đối theo document.baseURI (đúng kiểu assets.js › modelUrl)', new URL(T.TURF.alb, base).pathname === A && new URL(T.TURF.h, 'https://example.test/game.html').pathname === H && new URL(T.TURF.alb, 'https://example.test/app/index.html').pathname === '/app/' + T.TURF.alb);
  const t404 = await T.loadGroundTile({ base, size: 4, fetch: mkFetch({ ...full, [A]: { status: 404, body: Buffer.alloc(0) } }), decode: dec(4) });
  check('404 → null (lớp 0 về procedural)', t404 === null && state().state === 'failed' && /HTTP 404/.test(state().reason), state().reason);
  const tHtml = await T.loadGroundTile({ base, size: 4, fetch: mkFetch({ ...full, [A]: { status: 200, body: Buffer.from('<!doctype html><html>…</html>') } }), decode: dec(4) });
  check('máy chủ trả HTML 200 thay ảnh (web thiếu file tĩnh) → null', tHtml === null && /không phải ảnh/.test(state().reason), state().reason);
  const tSize = await T.loadGroundTile({ base, size: 4, fetch: mkFetch(full), decode: async () => new Uint8ClampedArray(3 * 3 * 4) });
  check('giải mã ra sai khổ → null', tSize === null && /thiếu điểm ảnh/.test(state().reason), state().reason);
  const tThrow = await T.loadGroundTile({ base, size: 4, fetch: mkFetch(full), decode: async () => { throw new Error('decode boom'); } });
  check('giải mã văng lỗi → null (không ném ra ngoài)', tThrow === null && /decode boom/.test(state().reason), state().reason);
  const t0 = Date.now();
  const tHang = await T.loadGroundTile({ base, size: 4, timeoutMs: 150, fetch: mkFetch({ [A]: { hang: true }, [H]: { status: 200, body: PNG } }), decode: dec(4) });
  const wait = Date.now() - t0;
  check('máy chủ treo → bỏ sau đúng thời hạn (không chờ vô hạn)', tHang === null && wait >= 140 && wait < 1500 && /quá 150 ms/.test(state().reason), `chờ ${wait} ms · ${state().reason}`);
  const tNoApi = await T.loadGroundTile();
  check('môi trường thiếu API (node: không document / createImageBitmap) → null ngay', tNoApi === null && /API thiếu/.test(state().reason), state().reason);
  const tOff = await T.loadGroundTile({ base, size: 4, disabled: true, fetch: mkFetch(full), decode: dec(4) });
  check('disabled → null, trạng thái off (không tải)', tOff === null && state().state === 'off');
  check('cờ ?turf=off / turf=0 / OFF → tắt; ?turf=1 hay thiếu → bật', T.turfDisabled('?turf=off') && T.turfDisabled('?x=1&turf=0') && T.turfDisabled('?turf=OFF') && !T.turfDisabled('?turf=1') && !T.turfDisabled('') && !T.turfDisabled('?turfx=off'));
  const F = await import('../src/game/ground-tile.js?fresh=' + Date.now());
  check('turfTileSync: undefined lúc chưa xong', F.turfTileSync() === undefined);
  const p1 = F.groundTile({ base, size: 4, fetch: mkFetch(full), decode: dec(4) });
  check('turfTileSync: vẫn undefined khi đang tải', F.turfTileSync() === undefined);
  const p2 = F.groundTile({ base, size: 4, fetch: mkFetch(full), decode: dec(4) }), v = await p1;
  check('groundTile(): gọi nhiều lần chỉ tải MỘT lần (cùng một lời hứa), xong thì đọc được đồng bộ', p1 === p2 && !!v && F.turfTileSync() === v && (await p2) === v);
  const G = await import('../src/game/ground-tile.js?fresh2=' + Date.now());
  const gv = await G.groundTile();
  check('groundTile() không bao giờ từ chối (môi trường thiếu API → null)', gv === null && G.turfTileSync() === null && G.turfState().state === 'failed');
}

console.log('6. ground-tex.js › groundLayersData(S, tile)');
installCanvasStub();
{
  const GT = await import('../src/game/ground-tex.js');
  // Hash vàng: 4 lớp của groundLayersData(S) ở mã TRƯỚC khi sửa (ground-tex.js sha1 cd9a6be1…), chụp bằng --capture-golden.
  const GOLDEN = { 64: { alb: 'ca4b43719e429f38', nrm: '325639e2130582a0', l0a: '14bc97618ec3e525', l0n: '03e47671483d2572' }, 256: { alb: '38ab8b19e5032092', nrm: 'bd0e9d24551f2469', l0a: '6b8f7bdafc9db44b', l0n: '1e2320edc28e129d' } };
  const P64 = GT.groundLayersData(64, null), g64 = layerHashes(P64);
  check('S = 64, tile = null → 4 lớp byte y hệt mã cũ (alb + normal, cả riêng lớp 0)', g64.alb === GOLDEN[64].alb && g64.nrm === GOLDEN[64].nrm && g64.l0a === GOLDEN[64].l0a && g64.l0n === GOLDEN[64].l0n, `alb ${g64.alb} / ${GOLDEN[64].alb} · nrm ${g64.nrm} / ${GOLDEN[64].nrm}`);
  const P256 = GT.groundLayersData(256, null), g256 = layerHashes(P256);
  check('S = 256, tile = null → 4 lớp byte y hệt mã cũ', g256.alb === GOLDEN[256].alb && g256.nrm === GOLDEN[256].nrm && g256.l0a === GOLDEN[256].l0a && g256.l0n === GOLDEN[256].l0n, `alb ${g256.alb} / ${GOLDEN[256].alb} · nrm ${g256.nrm} / ${GOLDEN[256].nrm}`);
  const noArg = layerHashes(GT.groundLayersData(64)), badObj = layerHashes(GT.groundLayersData(64, {})), undefTile = layerHashes(GT.groundLayersData(64, undefined));
  check('không truyền tile / undefined / {} → y hệt mã cũ', [noArg, badObj, undefTile].every((g) => g.alb === GOLDEN[64].alb && g.nrm === GOLDEN[64].nrm));
  const empty = new Uint8Array(64 * 64 * 4); structuredClone(empty, { transfer: [empty.buffer] });
  const D1 = GT.groundLayersData(64, { alb: empty, h: new Uint8Array(64 * 64), S: 64 }), D2 = GT.groundLayersData(64, { alb: new Uint8Array(10), h: new Uint8Array(5), S: 64 });
  check('tile hỏng (bộ đệm đã chuyển giao → rỗng; quá ngắn) → y hệt mã cũ, usedTile = false', [D1, D2].every((d) => layerHashes(d).alb === GOLDEN[64].alb && layerHashes(d).nrm === GOLDEN[64].nrm && d.usedTile === false));
  check('bản procedural trả usedTile = false, đủ 4 lớp', P64.usedTile === false && P256.usedTile === false && P64.n === 4 && P256.S === 256 && P256.alb.length === 256 * 256 * 16);

  const OLD = T.TURF.oldHeight;
  const statA = (d, S, p) => { const h = new Float32Array(S * S); for (let i = 0; i < S * S; i++) h[i] = d.alb[i * 4 + 3] / 255; return T.heightTargets(h)[p]; };
  const tile64 = makeTile(64, 3), T64 = GT.groundLayersData(64, tile64);
  let rgb64 = 0; for (let i = 0; i < 64 * 64; i++) for (let c = 0; c < 3; c++) rgb64 = Math.max(rgb64, Math.abs(T64.alb[i * 4 + c] - tile64.alb[i * 4 + c]));
  check('S = 64 + tile hợp lệ: lớp 0 rgb = tile, lớp 1–3 KHÔNG đổi, usedTile = true', T64.usedTile === true && rgb64 === 0 && sameFrom(T64.alb, P64.alb, 64 * 64 * 4) && sameFrom(T64.nrm, P64.nrm, 64 * 64 * 4), `rgb lệch ${rgb64}`);
  check('S = 64 (cỡ lạ → tự đo thang procedural một lần rồi nhớ): độ cao A giữ trung bình lớp cũ ± 2 % (+ tròn byte)', close(statA(T64, 64, 'mean'), statA(P64, 64, 'mean') + 0.5 / 255), `${statA(T64, 64, 'mean').toFixed(4)} so với ${statA(P64, 64, 'mean').toFixed(4)}`);

  const tile512 = makeTile(512, 7), T512 = GT.groundLayersData(512, tile512), P512 = GT.groundLayersData(512, null);
  check('S = 512 + tile: lớp 1–3 (đất / đá / lát) byte y hệt bản procedural, usedTile = true', sameFrom(T512.alb, P512.alb, 512 * 512 * 4) && sameFrom(T512.nrm, P512.nrm, 512 * 512 * 4) && T512.usedTile === true);
  check('S = 512: độ cao A trùng thang cũ đã đo (trung bình 0,5952 · p95 0,9490) ± 2 %', close(statA(T512, 512, 'mean'), OLD[512].mean, 0.02, 0.5 / 255) && close(statA(T512, 512, 'p95'), OLD[512].p95, 0.02, 1.5 / 255), `A: mean ${statA(T512, 512, 'mean').toFixed(4)} · p95 ${statA(T512, 512, 'p95').toFixed(4)}`);
  const T256 = GT.groundLayersData(256, tile512);
  check('S = 256 (low) + tile 512: lớp 1–3 y hệt procedural, độ cao A trùng thang cũ 256 (0,2873 / 0,7020) ± 2 %', T256.usedTile === true && sameFrom(T256.alb, P256.alb, 256 * 256 * 4) && sameFrom(T256.nrm, P256.nrm, 256 * 256 * 4) && close(statA(T256, 256, 'mean'), OLD[256].mean, 0.02, 0.5 / 255) && close(statA(T256, 256, 'p95'), OLD[256].p95, 0.02, 1.5 / 255), `A: mean ${statA(T256, 256, 'mean').toFixed(4)} · p95 ${statA(T256, 256, 'p95').toFixed(4)}`);
  const L256 = T.tileToLayer(tile512, 256, OLD[256]);
  let rgb256 = 0; for (let i = 0; i < 256 * 256; i++) for (let c = 0; c < 3; c++) rgb256 = Math.max(rgb256, Math.abs(T256.alb[i * 4 + c] - (L256.rgb[i * 3 + c] * 255 | 0)));
  check('S = 256 (low): albedo lớp 0 = tile lấy mẫu 2×2, đúng byte', rgb256 === 0, `lệch ${rgb256}`);
  const T333 = GT.groundLayersData(333, tile512), P333 = GT.groundLayersData(333, null);
  check('cỡ lẻ S = 333 + tile 512: đủ kích thước, lớp 1–3 y hệt procedural', T333.alb.length === 333 * 333 * 16 && T333.nrm.length === 333 * 333 * 16 && T333.usedTile === true && sameFrom(T333.alb, P333.alb, 333 * 333 * 4) && sameFrom(T333.nrm, P333.nrm, 333 * 333 * 4));
  // hằng số thang cũ còn khớp số đo Chromium gần nhất (file do measure-old-grass.mjs ghi; thiếu thì bỏ qua)
  const mj = join(ROOT, 'output', 'flora-char-2026-11-25', 'turf-pipeline', 'old-grass-height.json');
  if (existsSync(mj)) {
    const j = JSON.parse(readFileSync(mj, 'utf8'));
    const dr = [512, 256].map((S) => Math.max(Math.abs(j.main.out[S].float.mean - OLD[S].mean) / OLD[S].mean, Math.abs(j.main.out[S].float.p95 - OLD[S].p95) / OLD[S].p95));
    check('TURF.oldHeight (256 / 512) khớp số đo Chromium của grassLayer (lệch ≤ 0,5 %)', dr.every((d) => d <= 0.005), `lệch 512 ${(dr[0] * 100).toFixed(3)} % · 256 ${(dr[1] * 100).toFixed(3)} %`);
  } else console.log('⚠ bỏ qua: chưa có old-grass-height.json (chạy measure-old-grass.mjs để có)');
}

console.log('7. scripts/flora-pack-turf.mjs — pack + --check trên master giả');
{
  const tmp = mkdtempSync(join(tmpdir(), 'hq-flora-turf-'));
  try {
    const M = join(tmp, 'masters'), M2 = join(tmp, 'masters-gap'), M3 = join(tmp, 'masters-badpng'), O = join(tmp, 'out'), O2 = join(tmp, 'out2'), R = join(tmp, 'report.json');
    mkdirSync(M); mkdirSync(M2); mkdirSync(M3);
    // master giả 512² tuần hoàn: albedo sRGB + độ cao 16 bit (sóng sin nguyên chu kỳ + nhiễu hạt)
    const S = 512, r = rng(99), alb = Buffer.alloc(S * S * 3), h16 = new Uint16Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, g = Math.min(1, Math.max(0, 0.5 + 0.5 * Math.sin((x / S) * 6.2832 * 4) * Math.cos((y / S) * 6.2832 * 3) + (r() - 0.5) * 0.2));
      alb[i * 3] = 60 + 70 * g; alb[i * 3 + 1] = 95 + 80 * g; alb[i * 3 + 2] = 30 + 40 * g;
      h16[i] = Math.round(65535 * g);
    }
    const albPng = await sharp(alb, { raw: { width: S, height: S, channels: 3 } }).png().toBuffer(), hPng = png16Encode(S, S, h16);
    writeFileSync(join(M, PACK.masterAlb), albPng); writeFileSync(join(M, PACK.masterH), hPng);
    const cli = (args) => spawnSync(process.execPath, [PACK_JS, ...args], { encoding: 'utf8', cwd: ROOT });
    const p1 = cli(['--masters', M, '--out', O, '--report', R]);
    check('pack master giả → thoát 0, in ✅, tạo đúng 2 file', p1.status === 0 && /✅ pack xong/.test(p1.stdout) && existsSync(join(O, PACK.outAlb)) && existsSync(join(O, PACK.outH)), (p1.stderr || p1.stdout).trim().split('\n').slice(-1)[0].slice(0, 160));
    const s1 = [sha(readFileSync(join(O, PACK.outAlb))), sha(readFileSync(join(O, PACK.outH)))];
    const p2 = cli(['--masters', M, '--out', O, '--report', R]);
    check('idempotent: pack lần hai ra y hệt byte', p2.status === 0 && s1[0] === sha(readFileSync(join(O, PACK.outAlb))) && s1[1] === sha(readFileSync(join(O, PACK.outH))));
    // đọc file trong thư mục tạm qua Buffer: sharp mở theo đường dẫn thì libvips giữ ánh xạ file → Windows không xoá được thư mục
    const oA = readFileSync(join(O, PACK.outAlb)), oH = readFileSync(join(O, PACK.outH));
    const ma = await sharp(oA).metadata(), mh = await sharp(oH).metadata();
    check('ra đúng dạng: webp 512² 3 kênh KHÔNG alpha · PNG xám 8 bit 512²', ma.format === 'webp' && ma.width === 512 && ma.height === 512 && ma.channels === 3 && ma.hasAlpha === false && mh.format === 'png' && mh.width === 512 && mh.height === 512 && mh.channels === 1 && mh.depth === 'uchar', `albedo ${ma.format} ${ma.channels}k${ma.hasAlpha ? ' có alpha' : ''} · cao ${mh.format} ${mh.channels}k ${mh.depth}`);
    const c1 = cli(['--check', '--masters', M, '--out', O, '--report', R]);
    check('--check khi khớp → thoát 0, mọi dòng ✅', c1.status === 0 && /✅ public khớp master/.test(c1.stdout) && !/❌/.test(c1.stdout), c1.stdout.trim().split('\n').slice(-1)[0].slice(0, 140));
    const hv = await sharp(oH).toColourspace('b-w').raw().toBuffer({ resolveWithObject: true });
    let hMin = 255, hMax = 0; for (const v of hv.data) { if (v < hMin) hMin = v; if (v > hMax) hMax = v; }
    check('độ cao 16 bit → 8 bit giữ đúng dải 0 = đất → 1 = ngọn', hv.info.width === 512 && hMin <= 2 && hMax >= 253, `min ${hMin} · max ${hMax}`);
    const hb = readFileSync(join(O, PACK.outH)); hb[hb.length >> 2] ^= 0x5a; writeFileSync(join(O, PACK.outH), hb);
    const c2 = cli(['--check', '--masters', M, '--out', O, '--report', R]);
    check('--check khi file bị sửa 1 byte → thoát 1, in ❌ KHÁC byte', c2.status === 1 && /❌.*KHÁC byte/.test(c2.stdout), c2.stdout.split('\n').filter((l) => l.startsWith('❌')).map((l) => l.slice(0, 90)).join(' · '));
    // master KHÔNG liền mạch: nửa trái tối, nửa phải sáng → cạnh cuối chạm cạnh đầu
    const gap = Buffer.alloc(S * S * 3); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = x < S / 2 ? 20 : 220; gap[(y * S + x) * 3] = gap[(y * S + x) * 3 + 1] = gap[(y * S + x) * 3 + 2] = v; }
    writeFileSync(join(M2, PACK.masterAlb), await sharp(gap, { raw: { width: S, height: S, channels: 3 } }).png().toBuffer()); writeFileSync(join(M2, PACK.masterH), hPng);
    const p3 = cli(['--masters', M2, '--out', O2, '--report', R]);
    check('master hở mép (nửa tối / nửa sáng) → pack báo ❌ mép, thoát 1', p3.status === 1 && /❌.*mép/.test(p3.stdout), p3.stdout.split('\n').filter((l) => l.includes('mép')).map((l) => l.slice(0, 130)).join(' · '));
    // master độ cao viết sai kiểu Blender: mỗi dòng THỪA một byte 00 trước byte lọc (libpng / libvips báo lỗi)
    {
      const raw = zlib.inflateSync(idatOf(hPng)), bad = Buffer.alloc(raw.length + S);
      for (let y = 0; y < S; y++) { bad[y * (S * 2 + 2)] = 0; raw.copy(bad, y * (S * 2 + 2) + 1, y * (S * 2 + 1), (y + 1) * (S * 2 + 1)); }
      const CT = new Int32Array(256); for (let k = 0; k < 256; k++) { let c = k; for (let b = 0; b < 8; b++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CT[k] = c; }
      const crc = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = CT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
      const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'latin1'), data]); const cc = Buffer.alloc(4); cc.writeUInt32BE(crc(td)); return Buffer.concat([len, td, cc]); };
      const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 16;
      writeFileSync(join(M3, PACK.masterAlb), albPng);
      writeFileSync(join(M3, PACK.masterH), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(bad, { level: 6 })), chunk('IEND', Buffer.alloc(0))]));
    }
    const rep = png16(readFileSync(join(M3, PACK.masterH)));
    check('png16 đọc qua được master viết sai (repaired = true), dữ liệu độ cao y hệt bản đúng', rep.repaired === true && rep.data.length === h16.length && rep.data.every((v, i) => v === h16[i]));
    const p4 = cli(['--masters', M3, '--out', O2, '--report', R]);
    check('pack master viết sai → vẫn ra đúng tile (⚠ cảnh báo), thoát 0', p4.status === 0 && /⚠.*KHÔNG phải PNG hợp lệ/.test(p4.stdout) && sha(readFileSync(join(O2, PACK.outH))) === s1[1] && sha(readFileSync(join(O2, PACK.outAlb))) === s1[0], p4.stdout.split('\n').filter((l) => l.startsWith('⚠')).map((l) => l.slice(0, 110)).join(' · '));
    const p5 = cli(['--masters', join(tmp, 'no-such-dir'), '--out', O2, '--report', R]);
    check('thiếu master → thoát 1, báo thiếu master', p5.status === 1 && /thiếu master/.test(p5.stderr + p5.stdout), (p5.stderr || '').trim().slice(0, 120));
    // file public thật (bất kể đang chứa stand-in hay tile Blender): đúng dạng + liền mạch
    const pubA = join(ROOT, PACK.defaultOut, PACK.outAlb), pubH = join(ROOT, PACK.defaultOut, PACK.outH);
    if (existsSync(pubA) && existsSync(pubH)) {
      const pubAb = readFileSync(pubA), pubHb = readFileSync(pubH);
      const pa = await sharp(pubAb).removeAlpha().raw().toBuffer({ resolveWithObject: true }), ph = await sharp(pubHb).toColourspace('b-w').raw().toBuffer({ resolveWithObject: true });
      const L = new Uint8Array(pa.info.width * pa.info.height); for (let i = 0; i < L.length; i++) L[i] = 0.2126 * pa.data[i * 3] + 0.7152 * pa.data[i * 3 + 1] + 0.0722 * pa.data[i * 3 + 2];
      const gray = new Uint8Array(ph.info.width * ph.info.height); for (let i = 0; i < gray.length; i++) gray[i] = ph.data[i * ph.info.channels];
      const sa = seamRatio(L, 512, 512), sh = seamRatio(gray, 512, 512), maP = await sharp(pubAb).metadata(), mhP = await sharp(pubHb).metadata();
      let m = [0, 0, 0]; for (let i = 0; i < L.length; i++) { m[0] += pa.data[i * 3]; m[1] += pa.data[i * 3 + 1]; m[2] += pa.data[i * 3 + 2]; }
      check('public/models/flora-turf-*: webp 512² không alpha · PNG xám 8 bit · mép liền (≤ ' + PACK.seamMax + ')', maP.format === 'webp' && maP.channels === 3 && !maP.hasAlpha && pa.info.width === 512 && mhP.format === 'png' && mhP.channels === 1 && mhP.depth === 'uchar' && Math.max(sa.col, sa.row) <= PACK.seamMax && Math.max(sh.col, sh.row) <= PACK.seamMax, `albedo sRGB trung bình (${m.map((v) => (v / L.length).toFixed(1)).join(', ')}) · mép albedo ${Math.max(sa.col, sa.row).toFixed(2)} · cao ${Math.max(sh.col, sh.row).toFixed(2)}`);
    } else console.log('⚠ bỏ qua: chưa có public/models/flora-turf-*');
  } finally {
    // Windows: libvips có thể còn giữ file một lúc sau khi thoát → xoá có thử lại; không xoá được thì chỉ báo, không tính trượt
    try { rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (e) { console.log('⚠ không dọn được thư mục tạm', tmp, '—', e.code); }
  }
}

console.log(bad ? `❌ ${bad}/${n} kiểm tra trượt` : `✅ đủ ${n} kiểm tra tile cỏ bake + đường đi fallback nền đất`);
process.exit(bad ? 1 : 0);
