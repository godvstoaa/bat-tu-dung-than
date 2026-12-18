// ============================================================================
//  KIỂM TILE CỎ 1024² + CHỌN CỠ TILE THEO BẬC ĐỒ HOẠ (việc «Cỏ giống thật» đợt 2 — 26/11/2026).
//    node scripts/test-game-flora-turf1k.mjs
//  · src/game/tienphu/lawn-turf.js nạp được trong Node (không đụng DOM lúc nạp mô-đun) · pickTurfFile đúng luật bậc;
//  · public/models/flora-turf-alb-1k.webp + flora-turf-h-1k.png khớp byte với master Blender 2048², đúng khổ / định dạng,
//    liền mép, trong ngân sách (albedo ≤ 350 KB · cao ≤ 900 KB);
//  · hai file 512² (flora-turf-alb.webp · flora-turf-h.png — bậc low còn dùng) NGUYÊN so với md5 đã chốt.
// ============================================================================
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import * as THREE from 'three';
import { lawnColourOf, noteLawnColour, pickTurfFile, TURF_FILES, turfState, turfSize } from '../src/game/tienphu/lawn-turf.js';
import { PACK1K, checkTurf1k } from './flora-pack-turf-1k.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MD5_512 = Object.freeze({ // md5 hai file 512² đã chốt 25/11/2026 (output/flora-char-2026-11-25/turf-pipeline/pack-report.json) — không được đổi
  'flora-turf-alb.webp': '1173028342f846441abe930269390154', 'flora-turf-h.png': 'f98a1010b988e80153c613ffdb213514' });
let n = 0, bad = 0;
const check = (name, ok) => { n++; if (!ok) bad++; console.log(`${ok ? '✅' : '❌'} ${name}`); };
const md5 = (f) => createHash('md5').update(readFileSync(f)).digest('hex');
const P = (...a) => join(ROOT, 'public', 'models', ...a);

// ---------- 1) chọn cỡ tile theo bậc ----------
check('lawn-turf.js nạp được trong Node: trạng thái đầu «missing», cỡ 0', turfState() === 'missing' && turfSize() === 0);
check('tên file: 512² = flora-turf-alb.webp · 1024² = flora-turf-alb-1k.webp (file 512² giữ nguyên tên)',
  TURF_FILES.sd === 'models/flora-turf-alb.webp' && TURF_FILES.hd === 'models/flora-turf-alb-1k.webp');
check('bậc low → 512² (tiết kiệm bộ nhớ iPhone)', pickTurfFile({ quality: 'low' }) === TURF_FILES.sd);
check('bậc mid → 1024²', pickTurfFile({ quality: 'mid' }) === TURF_FILES.hd);
check('bậc high → 1024²', pickTurfFile({ quality: 'high' }) === TURF_FILES.hd);
check('để tự chọn, máy bàn → 1024²', pickTurfFile({ quality: null }) === TURF_FILES.hd);
check('để tự chọn, máy cảm ứng → 512²', pickTurfFile({ quality: null, coarse: true }) === TURF_FILES.sd);
check('để tự chọn, GPU phần mềm → 512²', pickTurfFile({ quality: null, softGl: true }) === TURF_FILES.sd);
check('bậc lạ / rỗng («auto», «») coi như để tự chọn — không văng', pickTurfFile({ quality: 'auto' }) === TURF_FILES.hd && pickTurfFile({ quality: '' }) === TURF_FILES.hd);

// ---------- 2) file 1024² ----------
const c = await checkTurf1k();
for (const x of c.notes) check(x.text, x.level === 'ok');
const ma = await sharp(readFileSync(P(PACK1K.outAlb))).metadata(), mh = await sharp(readFileSync(P(PACK1K.outH))).metadata();
check('albedo 1k: WebP 1024², 3 kênh, không alpha', ma.format === 'webp' && ma.width === 1024 && ma.height === 1024 && ma.channels === 3 && !ma.hasAlpha);
check('cao 1k: PNG xám 8 bit 1024², 1 kênh', mh.format === 'png' && mh.width === 1024 && mh.height === 1024 && mh.channels === 1 && mh.depth === 'uchar');
const dev = Math.max(...c.report.meanAlbSRGB.map((v, i) => Math.abs(v - PACK1K.targetMean[i])));
check(`albedo 1k trung bình (${c.report.meanAlbSRGB.join(', ')}) lệch mục tiêu ≤ 1 — y hệt bản 512² (cùng master)`, dev <= 1);
check(`albedo 1k ≤ 350 KB (${(c.report.out.alb.bytes / 1024).toFixed(1)} KB, quality ${c.report.out.alb.quality})`, c.report.out.alb.bytes <= PACK1K.albBudget);
check(`cao 1k ≤ 900 KB (${(c.report.out.h.bytes / 1024).toFixed(1)} KB)`, c.report.out.h.bytes <= PACK1K.hBudget);

// ---------- 3) hai file 512² nguyên vẹn ----------
for (const [f, h] of Object.entries(MD5_512)) check(`512² ${f} nguyên vẹn (md5 ${h.slice(0, 8)}…)`, md5(P(f)) === h);
const m512 = await sharp(readFileSync(P('flora-turf-alb.webp'))).metadata();
check('512² vẫn là 512² (bậc low không đổi tài nguyên)', m512.width === 512 && m512.height === 512);

// ---------- 4) màu thảm theo phủ → hệ cỏ 3D (lawnColourOf) ----------
{
  const mat = { color: new THREE.Color('#8f9468') }; // chữ ký nền Trung Hoa
  const hea = { h: 283, heaven: true }, city = { h: 7 }, far = { h: 284, heaven: true };
  check('chưa ghi nhận → null (không đổi sắc)', lawnColourOf(hea) === null && lawnColourOf(null) === null && lawnColourOf(city) === null);
  noteLawnColour(hea, mat); noteLawnColour(city, mat); noteLawnColour(null, mat);
  const k = lawnColourOf(hea);
  check('tiên phủ đã ghi → trả đúng màu thảm tuyến tính [r, g, b] (bản sao — sửa mảng trả về không lem vào vật liệu)', !!k && ['r', 'g', 'b'].every((ch, i) => k[i] === mat.color[ch]) && k !== mat.color, k ? k.map((x) => x.toFixed(4)).join(' · ') : '');
  check('phủ thường / null / phủ khác chưa dựng → null (thành thị dùng nền đất thế giới)', lawnColourOf(city) === null && lawnColourOf(null) === null && lawnColourOf(far) === null);
  noteLawnColour(hea, { color: new THREE.Color('#dfe6e8') });
  check('đổi mùa phủ sang tuyết → màu thảm đổi theo, ba kênh đều sáng hơn 0,7 (cỏ phủ sương / tuyết)', (() => { const s = lawnColourOf(hea); return s[0] > 0.7 && s[1] > 0.7 && s[2] > 0.7; })());
  check('vật liệu không có màu → không văng, không ghi', (() => { noteLawnColour(far, null); noteLawnColour({ h: 285, heaven: true }, {}); return lawnColourOf(far) === null && lawnColourOf({ h: 285, heaven: true }) === null; })());
}

console.log(bad ? `❌ ${bad}/${n} kiểm tra trượt` : `✅ đủ ${n} kiểm tra tile cỏ 1024² + chọn cỡ theo bậc`);
process.exit(bad ? 1 : 0);
