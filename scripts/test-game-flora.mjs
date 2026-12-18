// ============================================================================
//  KIỂM HỆ CỎ MỚI (src/game/flora/*) — Node thuần, không DOM:
//    node scripts/test-game-flora.mjs
//  · ngân sách vòng nằm trong trần tam giác từng bậc
//  · trường mật độ nướng tất định (độc lập nhịp nướng, độcliertiếp) + tra trường
//  · bộ mẫu vùng chọn đúng bộ mẫu (tra cứu giả): biệt phủ / biệt thự · tiên phủ · setLocalOwner
//  · ánh xạ ô atlas → uv (đủ 9 ô × đứng / ngửa, thẻ + hoa)
//  · GLSL đủ bộ phận bắt buộc · hình dựng sẵn đúng hợp đồng · điểm móc world3d.js
// ============================================================================
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as C from '../src/game/flora/flora-core.js';
import * as G from '../src/game/flora/flora-shaders.js';
import { createLotMask, createZoneSampler, shapeInside } from '../src/game/flora/flora-zones.js';
import { applyHooks, HOOKS, ROOT } from './flora-hooks.mjs';

let bad = 0, n = 0;
const check = (name, ok, note = '') => { n++; console.log(`${ok ? '✅' : '❌'} ${name}${note ? ' — ' + note : ''}`); if (!ok) bad++; };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const balanced = (s) => { let d = 0; for (const ch of s.replace(/\/\/[^\n]*/g, '')) { if (ch === '{') d++; else if (ch === '}') d--; if (d < 0) return false; } return d === 0; };

// ------------------------------------------------------------------ A. ngân sách vòng
console.log('\n— A. Ngân sách vòng & trần tam giác');
const Rh = C.resolveRings('high'), Rm = C.resolveRings('mid'), Rl = C.resolveRings('low');
for (const [q, R] of [['high', Rh], ['mid', Rm], ['low', Rl]]) check(`${q}: Σ tam giác ${R.tris} ≤ trần ${R.cap} (cận trên hợp đồng asset)`, R.tris <= R.cap && R.cap === C.CAP_TRIS[q]);
check('high nằm trong trần 200k (ngang hệ cũ 216k) · mid dưới hệ cũ 192k', Rh.tris <= C.CAP_TRIS.high && Rh.tris > 150000 && Rm.tris < 192000, `${Rh.tris} · ${Rm.tris}`);
check('low: một vòng lá nhỏ quanh chân (bán kính ≤ 2 m, khe bội 3) + thẻ + ít hoa, không cỏ đồng, ≤ trần 22k — bản đầu 8k không lá nhìn phẳng', !!Rl.lawn && !Rl.meadow && Rl.lawn.r <= 2 && Rl.lawn.n > 0 && Rl.lawn.n % 3 === 0 && Rl.cards.n > 0 && Rl.flowers.n > 0 && Rl.tris <= 22000 && Rl.tris > 15000, `${Rl.tris} · lá ${Rl.lawn.n} khóm trong ${Rl.lawn.r} m`);
check('khe lá là bội của 3 (chia đều 3 biến thể, mỗi lưới 1/3 khe)', Rh.lawn.n % 3 === 0 && Rh.meadow.n % 3 === 0 && Rm.lawn.n % 3 === 0 && Rh.lawn.per === Rh.lawn.n / 3 && Rh.meadow.per === Rh.meadow.n / 3);
check('cỏ cao đi trong khe thứ ba của vòng cỏ đồng (cùng bộ đệm, không vòng riêng)', Rh.meadow.per * (2 * C.CONTRACT_TRIS.meadow[1] + C.CONTRACT_TRIS.tall[1]) === Rh.meadow.tris);
check('số khe = πr²·d làm tròn xuống bội 3', Rh.lawn.n === Math.floor(Math.round(Math.PI * C.BUDGETS.high.lawn.r ** 2 * C.BUDGETS.high.lawn.d) / 3) * 3 && near(Rh.lawn.area, 2 * C.BUDGETS.high.lawn.r) && near(Rh.meadow.area, 2 * C.BUDGETS.high.meadow.r) && Rh.lawn.density > 15);
check('trường phủ rộng hơn vòng lớn nhất (margin để kịp nướng khi đi)', Rh.field.size === 2 * (Math.max(Rh.cards.r, Rh.flowers.r) + Rh.field.margin) && Rh.field.cell > 0.3 && Rh.field.cell < 0.8, `${Rh.field.size} · ô ${Rh.field.cell}`);
const big = C.resolveRings('high', { lawn: 300, meadow: 300, tall: 300, card: 30, flower: 12 });
check('hình thật to hơn hợp đồng → tự bớt khe, vẫn ≤ trần', big.tris <= big.cap && big.lawn.n < Rh.lawn.n && big.tris > 0 && big.lawn.n % 3 === 0, `${big.tris} · lawn ${big.lawn.n} · cards ${big.cards.n}`);
const zero = C.resolveRings('high', { lawn: 1e7, meadow: 1e7, tall: 1e7, card: 1e6, flower: 1e6 });
check('tam giác quá lớn → cắt về 0, không vượt trần', zero.tris === 0 && zero.lawn.n === 0 && zero.cards.n === 0 && zero.flowers.n === 0);
const small = C.resolveRings('high', { lawn: 40, meadow: 50, tall: 40, card: 6, flower: 3 });
check('hình thật nhỏ hơn → giữ nguyên ngân sách, tổng nhỏ hơn', small.lawn.n === Rh.lawn.n && small.tris < Rh.tris, `${small.tris}`);
check('bậc lạ → về mid', C.resolveRings('ultra').quality === 'mid');
check('ngân sách xuất JSON được (stats / window.__flora.rings)', Number.isFinite(JSON.parse(JSON.stringify(Rh)).tris));

// ------------------------------------------------------------------ B. trường mật độ
console.log('\n— B. Trường mật độ: nướng tất định, từ TÂM RA NGOÀI, lưới khoá toạ độ thế giới, theo ngân sách ms');
let clock = 0, calls = 0;
const sam = (x, z) => { calls++; clock += 2; return [10 + 0.5 * x - 0.25 * z, x < 0 ? 0.5 : 0, 0.3, 0]; };
const mk = (f = sam, o = {}) => C.createFieldBaker({ res: 8, size: 32, sampleAt: f, now: () => clock, chunk: 1, ...o }); // chunk 1 ô: mỗi lần dời gốc = một dải 8 ô
const run = (cx, cz, pattern) => { clock = 0; const b = mk(); b.start(cx, cz, 7); let done = 0; while (b.busy) { b.step(pattern); if (b.justDone) done++; } return { b, done }; };
const bake = (b, cx, cz, ver) => { const c0 = calls; b.start(cx, cz, ver); while (b.busy) b.step(1e9); return calls - c0; }; // → số mẫu đã lấy
const A = run(100, 7, 1), B = run(100, 7, Infinity), Cc = mk(); Cc.start(100, 7, 7); Cc.step(Infinity);
check('hai mẻ cùng tâm → trường trùng từng byte', same(A.b.buf, B.b.buf));
check('nhịp nướng không đổi kết quả (16 ô/lần so với cả trường một lần)', same(A.b.buf, Cc.buf));
check('mẻ xong báo justDone đúng một lần', A.done === 1 && B.done === 1 && !Cc.busy && A.b.stat.bakes === 1);
{ const o = A.b.baked, st = A.b.size / A.b.res;
  check('gốc trường = góc tây bắc, gần «tâm − nửa cạnh» và KHOÁ theo lưới thế giới; phiên bản ghi nhận', Math.abs(o.ox - (100 - 16)) <= st + 1e-9 && Math.abs(o.oz - (7 - 16)) <= st + 1e-9 && Math.abs(o.ox / st - Math.round(o.ox / st)) < 1e-9 && Math.abs(o.oz / st - Math.round(o.oz / st)) < 1e-9 && o.ver === 7 && o.cx === 100 && o.cz === 7, `${o.ox} · ${o.oz}`); }
const D = mk(); bake(D, -40, 90, 1); const first = D.buf.slice(); bake(D, 500, 500, 2); bake(D, -40, 90, 1);
check('nướng lại cùng chỗ trên cùng baker → trường y như lần đầu', same(first, D.buf));
check('rảnh → step() không làm gì, radius = ∞', D.step(5) === 0 && !D.justDone && D.radius === Infinity);
check('đã đúng hết thì start() cùng chỗ cùng phiên bản KHÔNG tạo mẻ mới', (D.start(-40, 90, 1), !D.busy));
clock = 0; const E = mk(); E.start(0, 0, 0); const r0 = E.radius; const e1 = E.step(10), e2 = E.step(100), e3 = E.step(100);
check('tôn trọng ngân sách ms (đồng hồ giả: mỗi mẫu 2 ms; soi đồng hồ mỗi 16 mẫu → 16 ô/lần cho tới khi đủ)', r0 === 0 && e1 === 16 && e2 === 48 && e3 === 0 && E.baked.cov > 0, `${r0} · ${e1} · ${e2} · ${e3} ô`);
let cov = 0; for (let k = 1; k < E.buf.length; k += 4) if (E.buf[k] > 0.02) cov++;
check('độ phủ đếm đúng: nửa trường có cỏ', near(E.baked.cov, 0.5) && cov === 32, `${E.baked.cov}`);
check('kênh A (vùng) và độ khô được chép nguyên', near(E.buf[2], 0.3, 1e-6) && E.buf[3] === 0);
{ // từ tâm ra: mẻ đầu chỉ nướng 16 ô giữa trường
  clock = 0; const G = mk(() => { clock += 2; return [1, 1, 0, 0]; }); G.start(0, 0, 0); const n = G.step(1);
  let inMid = 0, out = 0; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const v = G.buf[(j * 8 + i) * 4], mid = i >= 2 && i < 6 && j >= 2 && j < 6; if (mid) inMid += v > 0 ? 1 : 0; else out += v > 0 ? 1 : 0; }
  check('thứ tự TỪ TÂM RA NGOÀI: 16 mẫu đầu là đúng khối 4×4 giữa trường, radius > 0 và chưa xong', n === 16 && inMid === 16 && out === 0 && G.radius > 0 && G.busy && G.dirty && !G.justDone, `${n} · giữa ${inMid} · ngoài ${out} · r ${G.radius.toFixed(1)}`);
  while (G.busy) G.step(1e9);
  check('xong cả mẻ: radius = ∞, covWithin tính được', !G.busy && G.radius === Infinity && G.justDone && near(G.covWithin(8), 1));
}
{ // lưới khoá toạ độ thế giới: đi một ô → chỉ nướng dải 8 ô mới; mọi ô đúng với toạ độ thế giới của nó
  let nh = 0; const f = (x, z) => { nh++; return [x * 1000 + z, 1, 0, 0]; }, at = (i, j, o) => f(o.ox + (i + 0.5) * 4, o.oz + (j + 0.5) * 4)[0];
  const ok = (b) => { const o = b.baked; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (Math.abs(b.buf[(j * 8 + i) * 4] - at(i, j, o)) > 1e-6) return false; return true; };
  const H = mk(f); bake(H, 0, 0, 1); const full = nh, o0 = { ...H.baked };
  let m0 = nh; bake(H, 4.5, 0, 1); const strip = nh - m0; // tâm lệch 4,5 m > nửa cạnh khối (2 m) → dời gốc đúng 1 ô theo x
  check('đi một ô: chỉ nướng DẢI 8 ô mới (' + strip + ' mẫu so với ' + full + '), gốc dời đúng 1 ô, mọi ô đúng toạ độ thế giới', full === 64 && strip === 8 && H.baked.ox === o0.ox + 4 && H.baked.oz === o0.oz && ok(H) && H.stat.shifts === 1, `${full} · ${strip} · ${H.baked.ox} vs ${o0.ox}`);
  m0 = nh; bake(H, 4.5, 0, 1); const stay = nh - m0;
  check('đứng yên: không mẫu nào được lấy thêm', stay === 0 && ok(H));
  m0 = nh; bake(H, 4.5, 0, 2); const ver = nh - m0;
  check('vật cản đổi (phiên bản) → nướng lại cả trường', ver === 64 && ok(H) && H.baked.ver === 2);
  m0 = nh; bake(H, 500, 500, 2); const jump = nh - m0;
  check('nhảy xa → cả trường là ô mới, đúng toạ độ thế giới', jump === 64 && ok(H) && Math.abs(H.baked.ox - (500 - 16)) <= 4 && Math.abs(H.baked.oz - (500 - 16)) <= 4);
  m0 = nh; bake(H, 508.5, 508.5, 2); const diag = nh - m0;
  check('đi chéo 2 ô: góc + hai dải (28 ô mới), mọi ô vẫn đúng', diag === 28 && ok(H), `${diag}`);
}

// ------------------------------------------------------------------ C. tra trường (song song gField của shader)
console.log('\n— C. Tra trường (nội suy 4 ô)');
const F = C.createFieldBaker({ res: 16, size: 64, sampleAt: (x, z) => [10 + 0.5 * x - 0.25 * z, 0.8, 0.1, 0], now: () => 0 });
F.start(0, 0, 0); F.step(1e9, Infinity);
const out = [0, 0, 0, 0]; let maxErr = 0;
for (let i = 0; i < 400; i++) { const x = -30 + Math.random() * 60, z = -30 + Math.random() * 60; C.sampleField(F.buf, 16, -32, -32, 64, x, z, out); maxErr = Math.max(maxErr, Math.abs(out[0] - (10 + 0.5 * x - 0.25 * z))); } // trong vùng tâm texel (mép ngoài bị kẹp, như shader)
check('mặt phẳng tái tạo đúng (nội suy song tuyến)', maxErr < 1e-4, `sai số ${maxErr.toExponential(1)}`);
C.sampleField(F.buf, 16, -32, -32, 64, 5, 5, out); check('trong miền: mật độ giữ nguyên', near(out[1], 0.8, 1e-6) && out[3] === 0);
C.sampleField(F.buf, 16, -32, -32, 64, 40, 5, out); const d0 = out[1]; C.sampleField(F.buf, 16, -32, -32, 64, 5, 40, out);
check('ngoài miền đã nướng → mật độ 0', d0 === 0 && out[1] === 0);
check('tra trường không cấp phát (mảng ra dùng lại)', C.sampleField(F.buf, 16, -32, -32, 64, 1, 1, out) === out);

// ------------------------------------------------------------------ D. rải khe
console.log('\n— D. Rải khe instance trên miền xuyến');
const a = C.layoutInstances(900, 14, 5), b = C.layoutInstances(900, 14, 5);
check('tất định', same(a, b));
let inRange = true; for (let i = 0; i < a.length; i += 4) inRange = inRange && a[i] >= 0 && a[i] < 14 && a[i + 1] >= 0 && a[i + 1] < 14 && a[i + 2] >= 0 && a[i + 2] < 1 && a[i + 3] >= 0 && a[i + 3] < 1;
check('toạ độ trong miền [0, cạnh), nghỉ / hạt giống trong [0, 1)', inRange && a.length === 3600);
const inDisc = (i, cx, cz, r) => Math.hypot(a[i * 4] - cx, a[i * 4 + 1] - cz) < r;
const per = [0, 0, 0]; for (let i = 0; i < 900; i++) if (inDisc(i, 7, 7, 3.5)) per[i % 3]++;
check('mỗi biến thể (thứ tự % 3) rải đều khắp miền', per.every((v) => v > 55 && v < 130), `tâm: ${per}`);
const lv = C.layoutInstances(900, 14, 5, { levels: 3 }), quad = new Array(12).fill(0);
for (let L = 0; L < 3; L++) for (let i = L * 300; i < (L + 1) * 300; i++) quad[L * 4 + (lv[i * 4] > 7 ? 1 : 0) + (lv[i * 4 + 1] > 7 ? 2 : 0)]++;
check('tầng khe: mỗi tầng phủ đều 4 góc (cắt instanceCount vẫn còn mẫu đều)', quad.every((v) => v >= 50), `${quad}`);
check('không khe / không miền → mảng rỗng', C.layoutInstances(0, 14, 5).length === 0 && C.layoutInstances(10, 0, 5).length === 0);
let m = 0, s2 = 0; const N = 20000, pp = [0, 0]; let dNear = 0, dFar = 0;
for (let i = 0; i < N; i++) { const p = C.patch2(Math.random() * 500, Math.random() * 500, pp); m += p[0]; s2 += p[1]; dNear += Math.abs(C.patch2(i * 0.37, i * 0.11, pp)[0] - C.patch2(i * 0.37 + 0.05, i * 0.11, pp)[0]); dFar += Math.abs(C.patch2(i * 0.37, i * 0.11, pp)[0] - C.patch2(i * 0.37 + 7.3, i * 0.11 + 9.1, pp)[0]); }
check('nhiễu mảng: tất định, trong [0,1], trung bình ≈ 0,5, có tương quan không gian', C.patch2(3, 4, pp)[0] === C.patch2(3, 4, pp)[0] && near(m / N, 0.5, 0.02) && near(s2 / N, 0.5, 0.02) && dNear < dFar * 0.6, `${(m / N).toFixed(3)} · gần ${(dNear / N).toFixed(3)} < xa ${(dFar / N).toFixed(3)}`);

// ------------------------------------------------------------------ E. atlas
console.log('\n— E. Ô atlas → uv (thẻ + hoa)');
let okC = true, okR = true;
for (const atlas of [C.CARD_ATLAS, C.FLOWER_ATLAS]) for (let c = 0; c < 9; c++) for (const top of [false, true]) {
  const r = C.cellRect(c, top, atlas);
  const u00 = C.cellUV(c, top, 0, 0, atlas), u11 = C.cellUV(c, top, 1, 1, atlas);
  const px00 = [u00[0] * atlas.w, u00[1] * atlas.h], px11 = [u11[0] * atlas.w, u11[1] * atlas.h];
  okC = okC && Math.abs(px00[0] - (r.x + 0.5)) < 1e-9 && Math.abs(px00[1] - (r.y + 0.5)) < 1e-9 && Math.abs(px11[0] - (r.x + r.w - 0.5)) < 1e-9 && Math.abs(px11[1] - (r.y + r.h - 0.5)) < 1e-9 && u00[0] >= 0 && u11[0] <= 1 && u00[1] >= 0 && u11[1] <= 1;
  okR = okR && r.x + r.w <= atlas.w && r.y + r.h <= atlas.h;
}
check('9 ô × đứng / ngửa × 2 atlas: góc uv nằm đúng trong ô, lùi nửa texel, không tràn ảnh', okC && okR);
const cr = (c, top, at = C.CARD_ATLAS) => { const r = C.cellRect(c, top, at); return `${r.x},${r.y},${r.w},${r.h}`; };
check('thẻ: ô đứng 128×256, hàng 0–1, cột c%8 (c=8 xuống hàng 1)', cr(0, false) === '0,0,128,256' && cr(7, false) === '896,0,128,256' && cr(8, false) === '0,256,128,256');
check('thẻ: ô ngửa 128×128 từ y=512', cr(0, true) === '0,512,128,128' && cr(8, true) === '0,640,128,128');
check('hoa: ô đứng 128×256 hàng 0 cột 0–8 (ảnh rộng 1152), ô ngửa từ y=512', cr(8, false, C.FLOWER_ATLAS) === '1024,0,128,256' && cr(8, true, C.FLOWER_ATLAS) === '1024,512,128,128' && cr(0, true, C.FLOWER_ATLAS) === '0,512,128,128');
check('ô c = loài·3 + biến thể: 3 loài × 3 biến thể chiếm đủ 9 ô không chồng', new Set(Array.from({ length: 9 }, (_, c) => cr(c, false))).size === 9 && new Set(Array.from({ length: 9 }, (_, c) => cr(c, true))).size === 9);
const gc = G.FLORA_COMMON;
check('GLSL gCellUV cùng công thức (cột c % số cột, hàng floor(c / số cột), lùi nửa texel)', gc.includes('mod(c, uAtlas.z)') && gc.includes('floor(c / uAtlas.z)') && gc.includes('mix(band * sz.y, uAtlas.w + band * sz.y, top)') && gc.includes('org + 0.5 + clamp(luv, 0.0, 1.0) * (sz - 1.0)'));

// ------------------------------------------------------------------ F. GLSL
console.log('\n— F. GLSL: đủ bộ phận bắt buộc');
const need = (s, name, list) => check(name, list.every((x) => s.includes(x)), list.filter((x) => !s.includes(x)).join(' · ') || undefined);
need(gc, 'common: trường texelFetch, gió WIND chung, 2 quãng nhiễu 2 mảng, mùa cũ', ['uniform highp sampler2D uField', 'texelFetch', 'uniform float uT; uniform vec2 uDir; uniform float uGust;', 'uniform float uSeason;', 'gNoise(w / 1.5', 'gNoise(w / 0.6', 'gNoise(w / 1.1', 'gNoise(w / 0.5', 'seasonGrass', 'seasonalDryColor', 'attribute vec4 aInst', 'attribute vec4 color']);
need(G.BLADE_VERTEX, 'lá: xuyến, tra trường, cull trong vertex shader, keep mềm', ['mod(aInst.xy - uCenter.xz', 'gField(fl_root)', 'smoothstep(aInst.z - 0.06, aInst.z + 0.06, fl_F.g * fl_want)', 'step(0.5, fl_F.a)']);
{ // hồi quy 25/11: hằng JS chèn vào GLSL mà là số nguyên (2, 4) → shader không biên dịch, cỏ biến mất im lặng
  const intLit = (src) => (src.match(/[(,]s*d+s*[,)]|[(,]s*d+s+[-+*/]s/g) || []);
  const parts = [G.FLORA_COMMON, G.BLADE_VERTEX, G.CARD_UV, G.CARD_VERTEX, G.FLOWER_UV, G.FLOWER_VERTEX].map((src, i) => [i, intLit(typeof src === 'string' ? src : String(src))]).filter(([, b]) => b.length);
  check('GLSL: hằng số chèn vào shader đều là số THỰC (có dấu chấm) — không có số nguyên đứng riêng trong biểu thức', parts.length === 0, parts.map(([i, b]) => `${i}:${b.join(' ')}`).join(' · ') || 'sạch');
}
{ // hồi quy 25/11: một dòng lệnh GLSL bị cắt giữa chừng (ghi đè dòng có dính phần đuôi) → shader không biên dịch
  const bad = [];
  const chunks = { FLORA_COMMON: G.FLORA_COMMON, BLADE: G.BLADE_VERTEX, CARD_UV: G.CARD_UV, CARD: G.CARD_VERTEX, FLOWER_UV: G.FLOWER_UV, FLOWER: G.FLOWER_VERTEX, FRAG: [G.FRAG_ALPHA_BOOST, G.FRAG_COLOR, G.FRAG_NORMAL].join('\n') };
  for (const [nm, src] of Object.entries(chunks)) {
    const text = String(src).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); // bỏ chú thích rồi mới soi
    // câu lệnh hỏng: một lời gọi đóng ngoặc xong thì NGAY dòng sau là một gán khác (thiếu «;» ở giữa)
    const cut = text.match(/\)\s*(?!(?:vec[234]|float|int|bool|mat[234]|if|for|while|return|#)\b)([A-Za-z_]\w*)\s*=/g) || [];
    const open = (text.match(/\{/g) || []).length, close = (text.match(/\}/g) || []).length;
    if (cut.length || open !== close) bad.push(`${nm}: ${cut.slice(0, 2).map((m) => JSON.stringify(m.trim())).join(' ¦ ')} {=${open} }=${close}`);
  }
  check('GLSL: không có câu lệnh bị cắt giữa chừng (thiếu «;»), ngoặc khối cân', bad.length === 0, bad.join(' · ') || 'sạch');
}
need(G.BLADE_VERTEX, 'lá: co về 0 ở mép vòng, ẩn sát camera, xoay + co giãn khe', ['1.0 - smoothstep(aRing.x * 0.72, aRing.x, length(fl_rel))', 'cameraPosition.xz', '6.2831853 * gHash', '0.75 + 0.55 * gHash', '0.78 + 0.48 * gHash']);
need(G.BLADE_VERTEX, 'lá: gió ∝ (tỉ lệ cao)² + sóng gust theo hướng gió + đẩy chân người + vận tốc', ['fl_k2 = fl_hf * fl_hf', 'dot(fl_root, uDir) * 0.55 - uT * 1.9', 'uPlayer.xz', 'uPlayerVel.xz', 'color.g * 6.2831853']);
need(G.BLADE_VERTEX, 'lá: lún 2 cm, pháp tuyến hình học xoay theo khe rồi nghiêng lên, cỡ theo khoảng cách camera, mùa × khô × AO gốc', ['(0.02 + aSpec.w) * fl_sc', 'normalize(mix(vec3(fl_dir.x * normal.x', 'fl_kw', 'fl_cd / ', 'gSeasonTint(fl_var, fl_dry)', 'mix(0.38, 1.0 + 0.18, smoothstep(0.0, 0.75, fl_hf))', '* uTurf']);
need(G.CARD_UV, 'thẻ: ô atlas từ COLOR_0.r + biến thể khe, loài theo mảng', ['gCellUV(uv, g_sp * 3.0 + g_vr, color.r)', 'g_tallP', 'g_meadowP']);
need(G.CARD_VERTEX, 'thẻ: hiện dần khi ra xa camera, cỡ theo loài, nằm theo dốc', ['smoothstep(c_nf.x, c_nf.y, c_dc)', 'uCardSize[0]', 'c_up.x * c_o.x']);
need(G.FLOWER_UV, 'hoa: 9 ô', ['gCellUV(uv, floor(gHash(g_sd + 0.11) * 9.0), color.r)']);
need(G.FLOWER_VERTEX, 'hoa: tỉ lệ theo mùa, mép vòng co về 0', ['uFlowerP', '1.0 - smoothstep(aRing.x * 0.72, aRing.x, length(g_rel))']);
need(G.FRAG_ALPHA_BOOST, 'thẻ / hoa: bù alpha theo mip', ['exp2', 'uAtlas']);
// màu thảm tiên phủ (26/11): lá + thẻ đổi sắc về màu thảm, GIỮ độ sáng tương đối (nhân từng kênh thì lá khô bị hồng — đã loại)
need(G.FRAG_COLOR, 'màu thảm: đổi sắc về uLawn theo độ sáng tương đối của điểm ảnh, trộn theo uLawnMix × uLawnK (0 ở thế giới mở = không đổi gì)', ['diffuseColor.rgb *= vGCol;', 'dot(diffuseColor.rgb, fl_lw) / max(dot(uLawn, fl_lw), 1e-5)', 'diffuseColor.rgb = mix(diffuseColor.rgb, fl_re, uLawnMix * uLawnK)']);
check('màu thảm: chương trình lá + thẻ khai báo đủ uniform uLawn / uLawnK / uLawnMix; hoa KHÔNG đổi sắc theo thảm', G.FRAG_VARY.includes('uniform vec3 uLawn; uniform float uLawnK; uniform float uLawnMix;') && G.FRAG_CARD_COMMON.includes('uniform vec3 uLawn; uniform float uLawnK; uniform float uLawnMix;') && !G.FRAG_FLOWER_COLOR.includes('uLawn') && !G.FRAG_FLOWER_COMMON.includes('uLawn'));
check('màu thảm: tỉ lệ trộn lá thật ở giữa 0..1 (giữ một nửa sắc tự nhiên), thẻ cỏ dại = 1 (đổi toàn bộ — flora.js) và kéo độ sáng về mức thảm 0..1', G.PATCH.lawnMixBlade > 0 && G.PATCH.lawnMixBlade < 1 && G.FRAG_COLOR.includes('mix(dot(diffuseColor.rgb, fl_lw) / max(dot(uLawn, fl_lw), 1e-5), 1.0, uLawnFlat)') && G.PATCH.lawnFlatCard > 0 && G.PATCH.lawnFlatCard < 1);
{ const src = readFileSync(join(ROOT, 'src/game/flora/flora.js'), 'utf8');
  check('màu thảm (engine): mặc định uLawnK = 0 → thế giới mở không đổi gì; lá trộn PATCH.lawnMixBlade (không kéo độ sáng), thẻ trộn 1 + kéo PATCH.lawnFlatCard; hỏi zones.lawnColour mỗi 0,5 s', src.includes('uLawnK: { value: 0 }') && src.includes('uLawnMix: { value: PATCH.lawnMixBlade }, uLawnFlat: { value: 0 }') && src.includes('uLawnMix: { value: 1 }, uLawnFlat: { value: PATCH.lawnFlatCard }') && src.includes('zones.lawnColour(px, pz)') && src.includes('t - lawnAt > 0.5') && src.includes('lawnColour: lawnColourOf')); }
check('mỗi khối GLSL đóng mở ngoặc cân', [gc, G.BLADE_VERTEX, G.CARD_UV, G.CARD_VERTEX, G.FLOWER_UV, G.FLOWER_VERTEX, G.SEASON_PALETTES_GLSL].every(balanced));
check('không ghi instanceMatrix ở đâu (mọi khe nằm trong vertex shader)', ![gc, G.BLADE_VERTEX, G.CARD_UV, G.CARD_VERTEX, G.FLOWER_UV, G.FLOWER_VERTEX].some((s) => s.includes('instanceMatrix')));
check('alphaTest 0,45 là thuộc tính vật liệu (không nằm trong shader)', !gc.includes('alphaTest') && !G.CARD_VERTEX.includes('alphaTest'));
check('hằng số một chỗ: shader nhận đúng ngưỡng đã khai báo', G.BLADE_VERTEX.includes(`${G.PATCH.keepW}`) && G.BLADE_VERTEX.includes(`${G.PATCH.meadowLo}, ${G.PATCH.meadowHi}`) && G.CARD_VERTEX.includes(`vec2(${G.CARD_FADE[2][0]}, ${G.CARD_FADE[2][1]})`));

// ------------------------------------------------------------------ H. hình dựng sẵn
console.log('\n— H. Hình dựng sẵn đúng hợp đồng asset');
const S = await import('../src/game/flora/flora-standin.js');
const nodes = S.standinNodes();
check('đủ 13 node đúng tên GLB', Object.keys(nodes).sort().join() === ['flora_lawn_0', 'flora_lawn_1', 'flora_lawn_2', 'flora_meadow_0', 'flora_meadow_1', 'flora_meadow_2', 'flora_tall_0', 'flora_tall_1', 'flora_tall_2', 'flora_card_lawn', 'flora_card_meadow', 'flora_card_tall', 'flora_card_flower'].sort().join());
const rngOf = { lawn: C.CONTRACT_TRIS.lawn, meadow: C.CONTRACT_TRIS.meadow, tall: C.CONTRACT_TRIS.tall }, hOf = { lawn: [0.06, 0.11], meadow: [0.26, 0.46], tall: [0.70, 1.05] };
let triOk = true, hOk = true, attrOk = true, rootOk = true, finite = true;
for (const [name, g] of Object.entries(nodes)) {
  const sp = (name.match(/^flora_(lawn|meadow|tall)_\d$/) || [])[1], t = g.index.count / 3;
  g.computeBoundingBox();
  if (sp) { const r = rngOf[sp]; triOk = triOk && t >= r[0] && t <= r[1]; hOk = hOk && g.boundingBox.max.y >= hOf[sp][0] && g.boundingBox.max.y <= hOf[sp][1] * 1.02; }
  else triOk = triOk && t === (name === 'flora_card_flower' ? 6 : 10);
  attrOk = attrOk && ['position', 'normal', 'uv', 'color'].every((k) => g.getAttribute(k)) && g.getAttribute('color').itemSize === 4 && g.getAttribute('uv').itemSize === 2 && g.getAttribute('normal').itemSize === 3;
  rootOk = rootOk && Math.abs(g.boundingBox.min.y) < 1e-4;
  finite = finite && g.getAttribute('position').array.every(Number.isFinite) && g.getAttribute('normal').array.every(Number.isFinite);
}
check('tam giác/khóm trong khoảng hợp đồng (lá) · thẻ 10 · hoa 6', triOk);
check('cao khóm trong khoảng hợp đồng (sân 6–11 cm · đồng 26–46 · cao 70–105)', hOk);
check('thuộc tính POSITION · NORMAL · TEXCOORD_0 · COLOR_0(vec4), đơn vị mét, gốc tâm đáy', attrOk && rootOk && finite);
const card = nodes.flora_card_lawn, cc = card.getAttribute('color'), cu = card.getAttribute('uv'), cn = card.getAttribute('normal');
let flag = true, side = 0, top = 0;
for (let i = 0; i < cc.count; i++) { const r = cc.getX(i); flag = flag && (r === 0 || r === 1) && cc.getY(i) >= 0 && cc.getY(i) <= 1; if (r === 0) side++; else top++; }
check('thẻ: 3 đứng + 2 nằm = 20 đỉnh (12 đứng · 8 nằm), COLOR_0.r = đứng 0 / ngửa 1, G = tỉ lệ cao, uv cục bộ 0..1', side === 12 && top === 8 && flag && cu.array.every((v) => v >= 0 && v <= 1) && cn.getY(12) === 1);
check('ngân sách với tam giác dựng sẵn = ngân sách hợp đồng (không cắt thêm)', C.resolveRings('high', { lawn: 100, meadow: 91, tall: 70, card: 10, flower: 6 }).tris === Rh.tris);
check('stub ?noflora: cùng giá trị trả, rỗng, stats không vẽ', (() => { const s = C.floraStub('x'); return s.mesh === null && s.empty && typeof s.update === 'function' && typeof s.setDensity === 'function' && typeof s.dispose === 'function' && s.stats().calls === 0; })());

// ------------------------------------------------------------------ I. bộ mẫu vùng
console.log('\n— I. Bộ mẫu vùng chọn đúng bộ mẫu (tra cứu giả)');
const mkUnit = (o) => ({ ...o, ry: 0, toWorld: (lx, lz) => ({ x: o.x + lx, z: o.z + lz }) });
// lô 44×22, tâm thế giới (122, 11): lối 2×16 qua tâm · ao elip (8,6) 3×2 · nhà (−14,5) 8×6 · gô sau · thông (−5,−7)
const est = mkUnit({ h: 7, kind: 'phu', x: 122, z: 11, W: 44, D: 22, layout: {
  trees: [{ kind: 'pine', x: -5, z: -7, scale: 1 }], paths: [{ x: 0, z: 0, w: 2, d: 16, ry: 0, surface: 'stone' }],
  buildings: [{ x: -14, z: 5, w: 8, d: 6, ry: 0, plinth: 0.6 }], mound: { kind: 'rock', x: 0, z: -9.5, w: 40, d: 3 },
} });
// tiên phủ 520×520, tâm (1260, 260): lối 6×40 · hồ chữ nhật (60,20) 80×40 có đảo (60,14) r 8 · điện (0,−100)
const hea = mkUnit({ h: 286, kind: 'phu', heaven: true, x: 1260, z: 260, W: 520, D: 520, layout: {
  paths: [{ x: 0, z: 0, w: 6, d: 40, ry: 0 }], islands: [{ x: 60, z: 14, r: 8 }], beds: [], trees: [{ x: 20, z: -60, R: 2 }], lamps: [{ x: 10, z: 10 }],
} });
let baseCalls = 0;
const baseSample = (x, z) => { baseCalls++; return [7 + (x - 100) * 0.01, x < 100 ? 0.4 : 0, 0.2]; };
const deps = {
  mansionAt: (x, z) => (x >= 100 && x <= 144 && z >= 0 && z <= 22 ? est : x >= 1000 && x <= 1520 && z >= 0 && z <= 520 ? hea : null),
  toLocal: (m, x, z) => ({ x: x - m.x, z: z - m.z }),
  mansionSolids: () => ({ obbs: [], outdoorObbs: [{ x: 122, z: 22, hw: 22, hd: 0.4, ry: 0 }], exact3: [], // hàng rào
    talls: [{ x: 117, z: 4, hw: 0.6, hd: 0.6, ry: 0 }, { x: 130, z: 17, hw: 0.3, hd: 0.3, ry: 1.2 }], plats: [{ x: 108, z: 16, w: 10.4, d: 8.4, ry: 0, top: 0.6 }] }), // khối gốc cây, ô nước, nền nhà
  waterParts: () => [{ shape: 'ellipse', x: 8, z: 6, rx: 3, rz: 2 }],
  tienCollision: () => ({ plats: [{ x: 0, z: -100, w: 40, d: 25, ry: 0, top: 0.9 }], polys: [], pits: [{ x: 60, z: 20, hw: 40, hd: 20 }], s2: [], s3: [], tall: [] }),
  platformTop: (x, z) => (x >= 127 && x <= 131 && z >= 2 && z <= 6 ? 0.3 : null), blocked: (x, z) => x >= 119 && x <= 121 && z >= 5 && z <= 7,
  skyY: 0,
};
const Z = createZoneSampler({ sample: baseSample, deps });
const v = Z.sample(50, 50);
check('ngoài lô → mẫu nền của thế giới mở nguyên văn (cao độ, mật độ, khô, vùng 0)', v[0] === 6.5 && v[1] === 0.4 && v[2] === 0.2 && v[3] === 0 && baseCalls === 1, `${v}`);
check('biệt phủ, thảm cỏ trống → mật độ 1, cao độ theo nền, vùng 1, cỏ trồng không khô', (() => { const r = Z.sample(135, 11); return near(r[1], 1) && near(r[0], 7.35) && r[3] === 1 && r[2] === 0.05; })(), `${Z.sample(135, 11)}`);
check('trên lối v garden đã vẽ → không cỏ', Z.sample(122, 11)[1] < 0.02, `${Z.sample(122, 11)[1].toFixed(3)}`);
check('trong ao (elip) → không cỏ; mép ao mềm rồi cỏ trở lại', Z.sample(130, 17)[1] === 0 && Z.sample(134.5, 17)[1] > 0.9, `${Z.sample(134.5, 17)[1].toFixed(2)}`);
check('nền nhà (podium) → không cỏ', Z.sample(108, 16)[1] === 0);
check('sân trước nhà (apron estate-gardens) → không cỏ', Z.sample(108, 20.7)[1] === 0, `${Z.sample(108, 20.7)[1].toFixed(2)}`);
check('gô sau → không cỏ; ngay trước gô có cỏ', Z.sample(135, 2)[1] === 0 && Z.sample(135, 4)[1] > 0.9);
check('hàng rào → không cỏ; trong hàng rào có cỏ', Z.sample(135, 22)[1] === 0 && Z.sample(135, 20.5)[1] > 0.9);
check('gốc cây: đúng gốc không cỏ, cách 1,2 m có cỏ (bỏ ô vuông 0,6 m của khối va chạm)', Z.sample(117, 4)[1] === 0 && Z.sample(118.2, 4)[1] > 0.9, `${Z.sample(118.2, 4)[1].toFixed(2)}`);
check('nền bục (platformTop) → không cỏ', Z.sample(129, 4)[1] === 0);
check('vật cản (blocked) → không cỏ', Z.sample(120, 6)[1] === 0);
check('tiên phủ: thảm cỏ → mật độ 1, cao độ 0,04 (HỆ VẼ cục bộ — không phải 460: lá từng lơ lửng 460 m trên thảm), vùng 2', (() => { const r = Z.sample(1260, 300); return near(r[1], 1) && near(r[0], 0.04) && r[3] === 2; })(), `${Z.sample(1260, 300)}`);
check('tiên phủ: lối lát / nền điện / hố hồ → không cỏ', Z.sample(1260, 260)[1] < 0.02 && Z.sample(1260, 160)[1] === 0 && Z.sample(1350, 280)[1] === 0);
check('tiên phủ: đảo giữa hồ vẫn có cỏ (cao độ −0,02), ngoài thảm cỏ (lùi 0,9 m) không', Z.sample(1320, 274)[1] > 0.9 && near(Z.sample(1320, 274)[0], -0.02) && Z.sample(1260, 519.7)[1] === 0 && Z.sample(1260, 519)[1] > 0.2, `${Z.sample(1320, 274)[1].toFixed(2)} · ${Z.sample(1260, 519)[1].toFixed(2)}`);
check('setLocalOwner → hệ thế giới bỏ qua tiên phủ (trả mẫu nền = 0), gỡ quyền → cỏ trở lại', (() => { Z.setLocalOwner('tien-local'); const r = Z.sample(1260, 300); Z.setLocalOwner(null); return r[1] === 0 && r[3] === 0 && Z.localOwner === null && Z.sample(1260, 300)[1] > 0.9; })());
check('biệt phủ không bị ảnh hưởng khi tiên phủ có chủ cục bộ', (() => { Z.setLocalOwner('x'); const r = Z.sample(135, 11); Z.setLocalOwner(null); return r[1] > 0.9; })());
check('mẫu trả mảng dùng lại — không cấp phát mỗi lần', Z.sample(1, 1) === Z.sample(2, 2) && Z.stats().masks === 2);
check('tra cứu ném lỗi → rơi về mẫu nền, không làm gãy khung', (() => { const B = createZoneSampler({ sample: baseSample, deps: { ...deps, mansionSolids: () => { throw new Error('boom'); }, tienCollision: () => { throw new Error('boom'); } } }); return B.sample(135, 11)[1] === 0 && B.sample(1260, 300)[1] === 0 && B.sample(50, 50)[1] === 0.4; })());
check('màu thảm → hệ cỏ: tiên phủ đã ghi màu thảm thì trả [r, g, b]; phủ thường / ngoài phủ / thiếu deps / có chủ cục bộ / tra lỗi → null', (() => {
  const T = createZoneSampler({ sample: baseSample, deps: { ...deps, lawnColour: (m) => (m === hea ? [0.27, 0.30, 0.14] : null) } });
  const a = T.lawnColour(1260, 300), b = T.lawnColour(135, 11), c0 = T.lawnColour(50, 50);
  T.setLocalOwner('x'); const o = T.lawnColour(1260, 300); T.setLocalOwner(null);
  const d = createZoneSampler({ sample: baseSample, deps }).lawnColour(1260, 300);
  const e = createZoneSampler({ sample: baseSample, deps: { ...deps, lawnColour: () => { throw new Error('boom'); } } }).lawnColour(1260, 300);
  return !!a && a[0] === 0.27 && a[1] === 0.30 && a[2] === 0.14 && b === null && c0 === null && o === null && d === null && e === null;
})());
const obb = { t: 0, x: 5, z: 5, hw: 2, hd: 1, c: 1, s: 0 };
check('hình chặn: hộp xoay / elip / tròn + đệm', shapeInside(obb, 5, 5) && shapeInside(obb, 6.9, 5) && !shapeInside(obb, 7.1, 5) && shapeInside(obb, 7.1, 5, 0.2) && !shapeInside(obb, 5, 6.2) && shapeInside({ t: 1, x: 0, z: 0, rx: 2, rz: 1 }, 1.9, 0) && !shapeInside({ t: 1, x: 0, z: 0, rx: 2, rz: 1 }, 0, 1.1) && !shapeInside({ t: 2, x: 0, z: 0, r: 1 }, 0.8, 0.8) && shapeInside({ t: 2, x: 0, z: 0, r: 1 }, 0.8, 0.8, 0.2));
const M = createLotMask({ W: 10, D: 10, cell: 0.25, blockers: [{ ...obb, x: 0, z: 0 }] }); // lô 10×10, gốc ở tâm lô
check('mặt nạ lô: trong hình chặn = 0, ngoài = 1, mép mềm một ô, ngoài lô = 0', M.free(0, 0) === 0 && M.free(4.8, 4.8) === 1 && Math.abs(M.free(2, 0) - 0.5) < 1e-9 && M.free(2.3, 0) === 1 && M.free(0, 1.3) === 1 && M.free(5.5, 0) === 0, `${M.free(2, 0)} · ô ${M.tiles}`);

// ------------------------------------------------------------------ J. điểm móc
console.log('\n— J. Điểm móc world3d.js (scripts/flora-hooks.mjs)');
const [A1, A2, Bk] = ['A1', 'A2', 'B'].map((id) => HOOKS.find((h) => h.id === id));
const fixture = ['// đầu file', A1.find, 'function giữa() {}', A2.find, 'void main() {', Bk.find, '}'].join('\n');
const r1 = applyHooks(fixture, ['A1', 'A2']);
const count = (s, sub) => s.split(sub).length - 1;
check('áp A1 + A2 lên chuỗi mẫu: mỗi móc đúng một lần', r1.state.A1 === 'áp' && r1.state.A2 === 'áp' && count(r1.source, A1.replace) === 1 && count(r1.source, A2.replace) === 1 && !r1.source.includes(A2.find) && count(r1.source, A1.find) === 1);
check('móc B không được áp khi không chọn', !r1.source.includes(Bk.replace) && r1.source.includes(Bk.find));
const r2 = applyHooks(r1.source, ['A1', 'A2']);
check('áp lần hai → không đổi gì (có sẵn)', r2.source === r1.source && r2.state.A1 === 'có sẵn' && r2.state.A2 === 'có sẵn');
const r3 = applyHooks(fixture.replace('createGrassFX(scene', 'createGrassFX( scene'), ['A1', 'A2']);
check('dòng gốc đã trôi → báo KHÔNG THẤY, không đoán', r3.state.A2 === 'KHÔNG THẤY DÒNG GỐC' && r3.state.A1 === 'áp' && !r3.source.includes(A2.replace));
const real = readFileSync(join(ROOT, 'src/game/world3d.js'), 'utf8');
for (const h of HOOKS) check(`world3d.js · móc ${h.id} chưa trôi`, real.includes(h.find) || real.includes(h.replace), real.includes(h.replace) ? 'đã áp' : 'chưa áp (còn dòng gốc)');
const m1 = /^import \{ tickWind[^\r\n]*\} from '\.\/fx-foliage\.js';/m.exec(real), m2 = /^.*create(?:GrassFX|Flora)\(scene, \{ quality, sample: grassSample, version: solidCount \}\);/m.exec(real); // trước hoặc sau khi áp móc A2; dòng thật có thể mang chú thích cuối
check('chữ ký gọi trong file thật khớp createFlora(scene, { quality, sample, version }) — chấp nhận cả trước và sau khi áp móc', !!m1 && !!m2 && (m2[0].includes(A2.find) || m2[0].includes(A2.replace)) && m1[0].includes(A1.find));

console.log(bad ? `\n❌ ${bad}/${n} kiểm tra trượt` : `\n✅ đủ ${n} kiểm tra hệ cỏ`);
process.exit(bad ? 1 : 0);
