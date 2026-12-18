// ============================================================================
//  FLORA · HÌNH DẠNG DỰNG SẴN (stand-in) — dùng khi GLB Blender chưa có (loadModel trả null).
//  Cùng TÊN node, cùng thuộc tính đỉnh (POSITION, NORMAL, TEXCOORD_0, COLOR_0) với hợp đồng asset §4:
//    flora_lawn_0..2 (80 / 90 / 100 tam giác) · flora_meadow_0..2 (70 / 77 / 91) · flora_tall_0..2 (56 / 63 / 70)
//    flora_card_lawn|meadow|tall (3 thẻ đứng nghiêng 18° + 2 thẻ nằm = 10 tam giác) · flora_card_flower (6 tam giác)
//  Đơn vị mét, gốc = tâm đáy, không scale node. GLB thật xuất hiện → flora.js thay hình học + texture, không đổi mã.
//  · phần hình học chỉ cần three (test Node chạy được); phần vẽ texture cần canvas (trình duyệt).
// ============================================================================
import * as THREE from 'three';
import { mulberry32, TURF_MEAN_SRGB } from './flora-core.js';
import { CARD_SIZE } from './flora-shaders.js';

const DEG = Math.PI / 180;
/** đặc tả bụi lá dựng sẵn — số lá khớp cận tam giác hợp đồng (mỗi lá lawn 5 tam giác, meadow / tall 7) */
export const STANDIN_SPEC = Object.freeze({
  lawn: { blades: [16, 18, 20], segs: 3, h: [0.06, 0.11], w: [0.0035, 0.005], spread: 0.05, droop: [0.2, 0.9], soft: 0.55 },
  meadow: { blades: [10, 11, 13], segs: 4, h: [0.26, 0.46], w: [0.006, 0.009], spread: 0.09, droop: [0.4, 1.25], soft: 0.5 },
  tall: { blades: [8, 9, 10], segs: 4, h: [0.70, 1.05], w: [0.008, 0.012], spread: 0.12, droop: [0.3, 0.9], soft: 0.45 },
});

function pack(pos, nor, uv, col, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** bụi lá: mỗi lá một dải cong (gốc → ngọn), vặn dọc, rộng thon dần về ngọn · normals nghiêng lên (chiếu mềm) */
export function standinBladeClump(species, variant = 0) {
  const sp = STANDIN_SPEC[species];
  if (!sp) throw new Error(`standinBladeClump: loài lạ «${species}»`);
  const r = mulberry32(4001 + variant * 977 + species.length * 131), n = sp.blades[variant] ?? sp.blades[0];
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const rows = sp.segs + 1, pts = new Float32Array(rows * 3), hw = new Float32Array(rows);
  for (let b = 0; b < n; b++) {
    const a0 = r() * Math.PI * 2, rad = sp.spread * Math.sqrt(r());
    const bx = Math.cos(a0) * rad, bz = Math.sin(a0) * rad;
    const phi = a0 + (r() - 0.5) * 2.6; // hướng ngả: tỏa ra ngoài ± ngẫu nhiên
    const arc = sp.h[0] + (sp.h[1] - sp.h[0]) * r(), w0 = sp.w[0] + (sp.w[1] - sp.w[0]) * r();
    const t0 = (4 + r() * 20) * DEG, t1 = t0 + (sp.droop[0] + (sp.droop[1] - sp.droop[0]) * r());
    const twist = (r() - 0.5) * 2.4, dry = r() < 0.06, phase = r(), vary = r();
    const segLen = arc / sp.segs;
    let px = bx, py = 0, pz = bz;
    pts[0] = px; pts[1] = py; pts[2] = pz;
    for (let s = 1; s <= sp.segs; s++) {
      const t = s / sp.segs, th = t0 + (t1 - t0) * Math.pow((t + (s - 1) / sp.segs) * 0.5, 1.6);
      px += Math.sin(th) * Math.cos(phi) * segLen; py += Math.cos(th) * segLen; pz += Math.sin(th) * Math.sin(phi) * segLen;
      pts[s * 3] = px; pts[s * 3 + 1] = py; pts[s * 3 + 2] = pz;
    }
    const base = pos.length / 3;
    const wx0 = -Math.sin(phi), wz0 = Math.cos(phi); // phương rộng gốc (nằm ngang, vuông góc hướng ngả)
    for (let s = 0; s < sp.segs; s++) {
      const t = s / sp.segs, i0 = Math.max(0, s - 1) * 3, i1 = (s + 1) * 3;
      let tx = pts[i1] - pts[i0], ty = pts[i1 + 1] - pts[i0 + 1], tz = pts[i1 + 2] - pts[i0 + 2];
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl; // tiếp tuyến
      const tw = twist * t, c = Math.cos(tw), sn = Math.sin(tw);
      // rộng = (rộng gốc)·cos + (tiếp tuyến × rộng gốc)·sin (vặn quanh tiếp tuyến), rồi trực giao hoá với tiếp tuyến
      let vx = wx0 * c + ty * wz0 * sn, vy = (tz * wx0 - tx * wz0) * sn, vz = wz0 * c - ty * wx0 * sn;
      const dot = vx * tx + vy * ty + vz * tz; vx -= tx * dot; vy -= ty * dot; vz -= tz * dot;
      const vl = Math.hypot(vx, vy, vz) || 1; vx /= vl; vy /= vl; vz /= vl;
      let nx = vy * tz - vz * ty, ny = vz * tx - vx * tz, nz = vx * ty - vy * tx; // pháp tuyến mặt lá = rộng × tiếp tuyến
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      // nghiêng về hướng lên để khóm được chiếu như một khối mềm
      const k = 1 - sp.soft, snx = nx * k, sny = ny * k + sp.soft, snz = nz * k, sl = Math.hypot(snx, sny, snz);
      hw[s] = (w0 / 2) * (0.8 + 0.35 * Math.sin(Math.PI * t)) * Math.pow(1 - t, 0.55);
      const cx = pts[s * 3], cy = pts[s * 3 + 1], cz = pts[s * 3 + 2], q = hw[s];
      pos.push(cx - vx * q, cy - vy * q, cz - vz * q, cx + vx * q, cy + vy * q, cz + vz * q);
      for (let e = 0; e < 2; e++) { nor.push(snx / sl, sny / sl, snz / sl); col.push(dry ? 0.55 : 0, phase, vary, 1); }
      uv.push(0, t, 1, t);
    }
    const tip = pos.length / 3, last = base + (sp.segs - 1) * 2;
    pos.push(pts[sp.segs * 3], pts[sp.segs * 3 + 1], pts[sp.segs * 3 + 2]);
    nor.push(nor[last * 3], nor[last * 3 + 1], nor[last * 3 + 2]);
    col.push(dry ? 0.55 : 0, phase, vary, 1); uv.push(0.5, 1);
    for (let s = 0; s < sp.segs - 1; s++) {
      const a = base + s * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    idx.push(last, last + 1, tip);
  }
  return pack(pos, nor, uv, col, idx);
}

/** một tứ giác: (dx, dz) = phương rộng, (ux, uy, uz) = phương thứ hai, w / h = độ dài theo hai phương · màu (đứng 0 / ngửa 1, tỉ lệ cao) */
function quad(pos, nor, uv, col, idx, { cx = 0, cy = 0, cz = 0, dx, dz, ux, uy, uz, w, h, top, flip = false }) {
  const b = pos.length / 3;
  const corners = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]; // gốc-trái, gốc-phải, đỉnh-phải, đỉnh-trái
  const nx = -dz * uy, ny = dz * ux - dx * uz, nz = dx * uy, nl = Math.hypot(nx, ny, nz) || 1; // rộng × cao
  for (const [u, v] of corners) {
    pos.push(cx + dx * u * w + ux * v * h, cy + uy * v * h, cz + dz * u * w + uz * v * h);
    nor.push(top ? 0 : nx / nl, top ? 1 : ny / nl, top ? 0 : nz / nl);
    uv.push(u + 0.5, v); col.push(top ? 1 : 0, v, 0, 1);
  }
  if (flip) idx.push(b, b + 1, b + 2, b, b + 2, b + 3); else idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
}

/** thẻ: 3 thẻ đứng nghiêng 18° (đỉnh ngả ra ngoài) + 2 thẻ nằm · đơn vị rộng 1 × cao 1 · TEXCOORD_0 = uv cục bộ (lv = 0 mép trên) */
export function standinCardClump(tiltDeg = 18, lying = 0.7) {
  const pos = [], nor = [], uv = [], col = [], idx = [], tilt = tiltDeg * DEG;
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3, dx = Math.cos(a), dz = -Math.sin(a), nx = Math.sin(a), nz = Math.cos(a);
    quad(pos, nor, uv, col, idx, { dx, dz, ux: nx * Math.sin(tilt), uy: Math.cos(tilt), uz: nz * Math.sin(tilt), w: 1, h: 1, top: false, flip: k % 2 === 1 });
  }
  for (const [a, y] of [[0, 0.03], [Math.PI / 4, 0.07]]) {
    const dx = Math.cos(a), dz = -Math.sin(a);
    quad(pos, nor, uv, col, idx, { cy: y, dx, dz, ux: -dz * lying, uy: 0, uz: dx * lying, w: lying, h: 1, top: true });
  }
  return pack(pos, nor, uv, col, idx);
}

/** cụm hoa: 2 thẻ đứng chéo nghiêng ngược nhau + 1 thẻ nằm · đơn vị cao 1, rộng 0,5 */
export function standinFlowerClump() {
  const pos = [], nor = [], uv = [], col = [], idx = [], t = Math.sin(8 * DEG), c = Math.cos(8 * DEG);
  quad(pos, nor, uv, col, idx, { dx: 1, dz: 0, ux: 0, uy: c, uz: t, w: 0.5, h: 1, top: false });
  quad(pos, nor, uv, col, idx, { dx: 0, dz: 1, ux: -t, uy: c, uz: 0, w: 0.5, h: 1, top: false, flip: true });
  quad(pos, nor, uv, col, idx, { cy: 0.02, dx: 1, dz: 0, ux: 0, uy: 0, uz: 1, w: 0.5, h: 0.5, top: true });
  return pack(pos, nor, uv, col, idx);
}

/** bộ node dựng sẵn — khoá = tên node GLB */
export function standinNodes() {
  const nodes = {};
  for (const sp of ['lawn', 'meadow', 'tall']) for (let v = 0; v < 3; v++) nodes[`flora_${sp}_${v}`] = standinBladeClump(sp, v);
  for (const sp of ['lawn', 'meadow', 'tall']) nodes[`flora_card_${sp}`] = standinCardClump();
  nodes.flora_card_flower = standinFlowerClump();
  return nodes;
}

// ----------------------------------------------------------------------------
//  TEXTURE DỰNG SẴN (canvas) — cùng bố cục atlas với hợp đồng; màu lá lấy trung bình tile cỏ (TURF_MEAN_SRGB)
// ----------------------------------------------------------------------------
const texOf = (cv) => {
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  return t;
};
const rgb = (c) => `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(',')})`;
const canvas = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };

/** atlas lá 1024×512 đục: v = 0 ở dòng trên (gốc) → 1 ở dòng dưới (ngọn); gân dọc + gốc sẫm; trung bình = màu nền cỏ */
function bladeAtlasCanvas(mean) {
  const W = 1024, H = 512, cv = canvas(W, H), ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H), d = img.data, r = mulberry32(77);
  const strip = new Float32Array(W); { let a = 0; for (let x = 0; x < W; x++) { a += (r() - 0.5) * 0.9; a *= 0.86; strip[x] = a; } }
  const blot = new Float32Array(16 * 8); for (let i = 0; i < blot.length; i++) blot[i] = r() - 0.5;
  const acc = [0, 0, 0];
  const raw = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = y / (H - 1), k = (0.90 + 0.17 * v) * (1 + strip[x] * 0.09 + blot[((y >> 6) * 16 + (x >> 6)) % blot.length] * 0.12), q = (y * W + x) * 3;
    raw[q] = mean[0] * k; raw[q + 1] = mean[1] * k * (1 - 0.05 * v); raw[q + 2] = mean[2] * k * (1 - 0.12 * v);
    acc[0] += raw[q]; acc[1] += raw[q + 1]; acc[2] += raw[q + 2];
  }
  for (let i = 0, p = 0; i < raw.length; i += 3, p += 4) {
    d[p] = raw[i] * mean[0] * W * H / acc[0]; d[p + 1] = raw[i + 1] * mean[1] * W * H / acc[1]; d[p + 2] = raw[i + 2] * mean[2] * W * H / acc[2]; d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

const PAL = {
  green: (r, vr) => [84 + vr * 6 + r() * 16, 116 + r() * 18, 50 + r() * 10],
  dry: (r) => [166 + r() * 20, 156 + r() * 16, 92 + r() * 16],
};
/** bụi cỏ nhìn ngang — vẽ trong hệ MÉT của thẻ: x ∈ [−w/2, w/2], y ∈ [0, h] (ctx đã đặt biến đổi) */
function drawTuft(ctx, w, h, sp, vr, r) {
  const N = sp === 0 ? 30 + vr * 5 : sp === 1 ? 12 + vr * 2 : 9 + vr;
  const bw = sp === 0 ? 0.0045 : sp === 1 ? 0.009 : 0.013, lean = sp === 0 ? 0.62 : sp === 1 ? 1.0 : 0.7;
  const dryK = [0.05, 0.22, 0.32][vr];
  ctx.save(); ctx.translate(0, 0.03 * h); ctx.scale(1, 0.2); // bóng đất dưới khóm
  const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.5); sg.addColorStop(0, 'rgba(20,28,10,0.5)'); sg.addColorStop(1, 'rgba(20,28,10,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, w * 0.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.lineCap = 'round';
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N + ((r() - 0.5) * 0.7) / N, x0 = (r() - 0.5) * w * 0.18;
    const top = h * (sp === 0 ? 0.5 + 0.5 * r() : 0.4 + 0.6 * r()), x1 = (t - 0.5) * w * lean * (0.6 + 0.7 * r());
    const base = r() < dryK ? PAL.dry(r) : PAL.green(r, vr);
    const lg = ctx.createLinearGradient(x0, 0, x1, top);
    lg.addColorStop(0, rgb(base.map((v) => v * 0.42))); lg.addColorStop(0.5, rgb(base.map((v) => v * 0.9))); lg.addColorStop(1, rgb(base.map((v) => v * 1.16)));
    ctx.strokeStyle = lg; ctx.lineWidth = bw * (0.7 + 0.7 * r());
    ctx.beginPath(); ctx.moveTo(x0, 0); ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.3, top * 0.6, x1, top); ctx.stroke();
  }
}
/** bụi cỏ nhìn từ trên — tán tỏa tròn, tâm sẫm */
function drawRosette(ctx, sp, vr, r) {
  const S = 0.7 * CARD_SIZE[sp][0], N = sp === 0 ? 36 : sp === 1 ? 20 : 14, bw = sp === 0 ? 0.004 : 0.008;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, S * 0.5); g.addColorStop(0, 'rgba(18,26,10,0.6)'); g.addColorStop(0.55, 'rgba(18,26,10,0.18)'); g.addColorStop(1, 'rgba(18,26,10,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, S * 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < N; i++) {
    const a = r() * Math.PI * 2, L = S * (0.22 + 0.26 * r()), base = r() < [0.05, 0.22, 0.32][vr] ? PAL.dry(r) : PAL.green(r, vr);
    const lg = ctx.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
    lg.addColorStop(0, rgb(base.map((v) => v * 0.5))); lg.addColorStop(1, rgb(base.map((v) => v * 1.12)));
    ctx.strokeStyle = lg; ctx.lineWidth = bw * (0.8 + 0.8 * r());
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * L, Math.sin(a) * L); ctx.stroke();
  }
}

/** atlas thẻ 1024²: 9 ô đứng 128×256 (2 hàng) + 9 ô ngửa 128×128 từ y = 512 · ô c = loài·3 + biến thể */
export function standinCardAtlas(mean = TURF_MEAN_SRGB) {
  const cv = canvas(1024, 1024), ctx = cv.getContext('2d'), r = mulberry32(5151);
  ctx.clearRect(0, 0, 1024, 1024);
  for (let c = 0; c < 9; c++) {
    const sp = Math.floor(c / 3), vr = c % 3, [w, h] = CARD_SIZE[sp];
    ctx.save(); ctx.translate((c % 8) * 128, Math.floor(c / 8) * 256 + 256); ctx.scale(128 / w, -256 / h); // gốc đáy-giữa ô, y hướng lên
    drawTuft(ctx, w, h, sp, vr, r); ctx.restore();
    ctx.save(); ctx.translate((c % 8) * 128 + 64, 512 + Math.floor(c / 8) * 128 + 64); ctx.scale(128 / (0.7 * w), 128 / (0.7 * w));
    drawRosette(ctx, sp, vr, r); ctx.restore();
  }
  return cv;
}

const FLOWER_SPEC = [
  { petal: [242, 240, 230], core: [232, 200, 90], n: [9, 12, 16], len: 27, wid: 10 }, // cúc trắng
  { petal: [244, 218, 124], core: [138, 90, 32], n: [13, 16, 21], len: 22, wid: 7 }, // cúc vàng
  { petal: [206, 108, 158], core: [236, 208, 110], n: [8, 10, 13], len: 30, wid: 14 }, // cúc tím hồng
];
function drawHead(ctx, f, vr, r, R = 1) {
  const n = f.n[vr];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + vr * 0.3, L = f.len * R * (0.9 + 0.2 * r()), W = f.wid * R * (0.9 + 0.2 * r());
    ctx.save(); ctx.rotate(a); ctx.translate(L * 0.5 + 6 * R, 0);
    ctx.fillStyle = rgb(f.petal.map((v, i) => v * (i === 2 ? 0.98 : 1) * (k % 2 ? 0.92 : 1)));
    ctx.beginPath(); ctx.ellipse(0, 0, L * 0.5, W * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = rgb(f.core); ctx.beginPath(); ctx.arc(0, 0, (9 + vr) * R, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(90,60,10,0.35)'; for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.arc((r() - 0.5) * 10 * R, (r() - 0.5) * 10 * R, 1.2 * R, 0, Math.PI * 2); ctx.fill(); }
}
/** atlas hoa 1152×640: ô đứng 128×256 hàng 0 cột 0–8, ô ngửa 128×128 từ y = 512 · ô = loài·3 + biến thể */
export function standinFlowerAtlas() {
  const cv = canvas(1152, 640), ctx = cv.getContext('2d'), r = mulberry32(7373);
  ctx.clearRect(0, 0, 1152, 640);
  for (let c = 0; c < 9; c++) {
    const f = FLOWER_SPEC[Math.floor(c / 3)], vr = c % 3, hh = 150 + vr * 14, hx = (r() - 0.5) * 10;
    ctx.save(); ctx.translate(c * 128 + 64, 256); ctx.scale(1, -1); // gốc đáy-giữa ô, y hướng lên (pixel)
    ctx.lineCap = 'round';
    const sg = ctx.createLinearGradient(0, 0, 0, hh); sg.addColorStop(0, '#33501f'); sg.addColorStop(1, '#5d8433');
    ctx.strokeStyle = sg; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(hx * 0.2, hh * 0.55, hx, hh); ctx.stroke();
    ctx.fillStyle = '#557a2c';
    for (const [u, sgn] of [[0.38, 1], [0.6, -1]]) { ctx.save(); ctx.translate(hx * u * u, hh * u); ctx.rotate(sgn * 0.9); ctx.beginPath(); ctx.ellipse(sgn * 11, 0, 12, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    ctx.translate(hx, hh); drawHead(ctx, f, vr, r, 1);
    ctx.restore();
    ctx.save(); ctx.translate(c * 128 + 64, 512 + 64); drawHead(ctx, f, vr, r, 1.55); // nhìn từ trên: đầu hoa toả tròn
    ctx.fillStyle = '#4f7229'; for (let k = 0; k < 3; k++) { ctx.save(); ctx.rotate(r() * 6.28); ctx.beginPath(); ctx.ellipse(40, 0, 18, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    ctx.restore();
  }
  return cv;
}

/** bộ texture dựng sẵn: { blade, card, flower } — flora.js nhả khi dispose / khi đổi sang GLB thật */
export function standinTextures(mean = TURF_MEAN_SRGB) {
  return { blade: texOf(bladeAtlasCanvas(mean)), card: texOf(standinCardAtlas(mean)), flower: texOf(standinFlowerAtlas()) };
}
