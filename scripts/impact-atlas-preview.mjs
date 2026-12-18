// Xem ảnh atlas decal / hạt + số đo lưới mảnh vỡ thủ tục (chỉ để soi — không đụng game). node scripts/impact-atlas-preview.mjs
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
const R = new URL('../', import.meta.url).href;
const sharp = (await import('sharp')).default;
const S = await import(new URL('src/game/impact/impact-standin.js', R));
const D = await import(new URL('src/game/impact/impact-debris-mesh.js', R));
const out = fileURLToPath(new URL('output/flora-char-2026-11-25/impact/atlas/', R));
let t = Date.now(); const a = S.paintDecalAtlas(256); const msA = Date.now() - t;
// nền kẻ ô + màu nền đất / cỏ để soi decal trung tính
const bg = Buffer.alloc(a.w * a.h * 4);
for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const k = (y * a.w + x) * 4, cx = (x / 256) | 0, cy = (y / 256) | 0, g = ((x % 256) < 2 || (y % 256) < 2) ? 60 : ((cx + cy) % 2 ? [150, 122, 88] : [120, 140, 78]); bg[k] = g === 60 ? 60 : g[0]; bg[k + 1] = g === 60 ? 60 : g[1]; bg[k + 2] = g === 60 ? 60 : g[2]; bg[k + 3] = 255; }
// các ô được nhuộm màu nền như trong game (độ sáng trung tính × GROUND_TINT)
const TINT = { 6: [0.56, 0.44, 0.31], 7: [0.56, 0.44, 0.31], 8: [0.56, 0.44, 0.31], 9: [0.5, 0.5, 0.5], 10: [0.5, 0.5, 0.5], 11: [0.52, 0.40, 0.27], 12: [0.36, 0.45, 0.2] };
for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const k = (y * a.w + x) * 4, ci = ((y / 256) | 0) * 4 + ((x / 256) | 0), tn = TINT[ci], al = a.data[k + 3] / 255; for (let c = 0; c < 3; c++) { const lum = a.data[k + c] / 255, v = tn ? Math.pow(lum, 2.2) * Math.pow(tn[c], 2.2) : lum; const disp = tn ? Math.pow(v, 1 / 2.2) : v; bg[k + c] = Math.round(bg[k + c] * (1 - al) + Math.min(255, disp * 255) * al); } }
await sharp(bg, { raw: { width: a.w, height: a.h, channels: 4 } }).png().toFile(out + 'decal-atlas-256-tinted.png');
await sharp(Buffer.from(a.data.buffer), { raw: { width: a.w, height: a.h, channels: 4 } }).png().toFile(out + 'decal-atlas-256-raw.png');
t = Date.now(); const p = S.paintParticleAtlas(64); const msP = Date.now() - t;
const pb = Buffer.alloc(p.w * p.h * 4, 40); for (let i = 0; i < p.w * p.h; i++) pb[i * 4 + 3] = 255;
for (let i = 0; i < p.w * p.h; i++) { const al = p.data[i * 4 + 3] / 255; for (let c = 0; c < 3; c++) pb[i * 4 + c] = Math.round(40 * (1 - al) + p.data[i * 4 + c] * al); }
await sharp(pb, { raw: { width: p.w, height: p.h, channels: 4 } }).resize(p.w * 3, p.h * 3, { kernel: 'nearest' }).png().toFile(out + 'particle-atlas.png');
t = Date.now(); const V = D.buildProcVariants(); const msV = Date.now() - t;
let bad = 0; const rows = [];
for (const [fam, vs] of Object.entries(V)) for (const [i, v] of vs.entries()) {
  let nan = 0, outward = 0, tot = 0, minOut = 1e9; const n = v.pos.length / 3, cen = [0, 0, 0];
  for (let j = 0; j < n; j += 3) { const c = [(v.pos[j * 3] + v.pos[j * 3 + 3] + v.pos[j * 3 + 6]) / 3, (v.pos[j * 3 + 1] + v.pos[j * 3 + 4] + v.pos[j * 3 + 7]) / 3, (v.pos[j * 3 + 2] + v.pos[j * 3 + 5] + v.pos[j * 3 + 8]) / 3]; const d = c[0] * v.nrm[j * 3] + c[1] * v.nrm[j * 3 + 1] + c[2] * v.nrm[j * 3 + 2]; tot++; if (d < 0) outward++; minOut = Math.min(minOut, d); }
  for (const arr of [v.pos, v.nrm, v.col]) for (const x of arr) if (!Number.isFinite(x)) nan++;
  const ok = !nan && (outward === 0 || fam === 'leaf' || fam === 'wood');
  if (!ok) bad++;
  rows.push(`${fam}[${i}] tris ${v.tris} verts ${n} ext ${v.ext.map((e) => e.toFixed(3)).join('×')} NaN ${nan} tam giác hướng vào ${outward}/${tot} (min dot ${minOut.toFixed(4)})${ok ? '' : '  ✗'}`);
}
writeFileSync(out + 'mesh-stats.txt', rows.join('\n') + '\n');
console.log(`atlas decal 1024²: ${msA} ms · atlas hạt: ${msP} ms · mảnh vỡ: ${msV} ms · lỗi hướng/NaN: ${bad}\n` + rows.join('\n'));
