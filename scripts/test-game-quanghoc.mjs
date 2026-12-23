// ============================================================================
//  TEST QUANG HỌC (thuần Node, không cần trình duyệt): những phần dựng bằng mã phải ra lưới lành, đúng ngân sách tam giác.
//    node scripts/test-game-quanghoc.mjs            → đủ 22 mặt, 4 bậc (≈ 20 giây)
//    node scripts/test-game-quanghoc.mjs --nhanh    → 6 mặt, bậc 1–3 (≈ 6 giây)
//  Kiểm: chunk của three còn khớp chỗ vá · bộ tỉa shader · nhẹ khung hình (vỏ nhà đặc, thứ tự vẽ, ma trận vật ẩn) · 25 loài cây · nén ảnh lá · 265 khuôn viên xa · đầu + tóc (số hữu hạn, trọng số, sọ kín, ngân sách, mí đủ dày, hai người khác nhau)
//        · cơ mặt (số đo người thật, da không lật, răng không chọc môi) · bộ não nét mặt (tỉ lệ, độ trễ, không đồng loạt) · bảng nhãn cắt đầu cũ · lưới xa rách UV được đọc màu theo đỉnh
// ============================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { installHook, hookStats } from '../src/game/quanghoc/chunks.js';
import { growTree as sinhCay, thanhLuoi, KIND, rngOf } from '../src/game/quanghoc/moc-gen.js';
import { chuoiMip, nenAnh, giaiBC3 } from '../src/game/quanghoc/nen.js';
import { dungPhuXa } from '../src/game/quanghoc/phuxa.js';
import { estates } from '../src/game/mansions.js';
import { lam } from '../src/game/quanghoc/nguoi-tho.js';
import { XUONG, vienCo } from '../src/game/quanghoc/nguoi-dau.js';
import { HO_SO, soDau } from '../src/game/quanghoc/nguoi-ho-so.js';
import { NHAN } from '../src/game/quanghoc/nguoi-nhan.js';
import { CO, TEN, KHOI, truong, coGlsl, coFrag } from '../src/game/quanghoc/nguoi-co.js';
import { SO, SO2, NET, NET2, HAM as XHAM } from '../src/game/quanghoc/nguoi-da.js';
import { BANG_NET, KENH } from '../src/game/quanghoc/nguoi-net.js';
import { moPhong } from './quanghoc-net.mjs';
import { nhanCua } from '../src/game/quanghoc/nguoi-cat.js';
import { vaMauXa, luoiRach, xaStats } from '../src/game/quanghoc/nguoi-xa.js';
import { tia } from '../src/game/quanghoc/tia.js';
import { voMo, motLuot, xepDac, ganMaTran, nheStats } from '../src/game/quanghoc/nhe.js';
import { BIG } from '../src/game/tienphu/flora-spec.js';
import { OF_MODEL } from '../src/game/quanghoc/moc-gen.js';

const growTree = (...a) => { const t = sinhCay(...a); return { ...t, near: thanhLuoi(THREE, t.near), mid: thanhLuoi(THREE, t.mid) }; };
const NHANH = process.argv.includes('--nhanh'); let pass = 0; const fails = [];
const check = (name, fn) => { try { const r = fn(); pass++; console.log(`  ✓ ${name}${r ? ` — ${r}` : ''}`); } catch (e) { fails.push(`${name} → ${e.message}`); console.log(`  ✗ ${name} → ${e.message}`); } };
const huuHan = (a, ten) => { for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) throw new Error(`${ten}[${i}] = ${a[i]}`); };
const tam = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const luoiLanh = (g, ten) => { for (const k in g.attributes) huuHan(g.attributes[k].array, `${ten}.${k}`); if (g.index) { const n = g.attributes.position.count, I = g.index.array; for (let i = 0; i < I.length; i++) if (I[i] >= n) throw new Error(`${ten}: chỉ số ${I[i]} ≥ ${n} đỉnh`); } };

console.log('QUANG HỌC');
check('chỗ vá shader còn khớp chunk của three (đổi bản three mà lệch là báo)', () => { assert.equal(installHook(), true); assert.deepEqual(hookStats.missing, []); return `three r${THREE.REVISION}`; });

// ------------------------------------------------------------------------------------------------- mã shader · việc mỗi khung
check('tỉa shader: chỉ bỏ nhánh tính được chắc chắn, gặp thứ lạ thì giữ cả khối', () => {
  const g = (s) => tia(s).split('\n').map((l) => l.trim()).filter(Boolean).join(' ');
  assert.equal(g('#define A\n#ifdef A\nco;\n#else\nkhong;\n#endif'), '#define A co;');
  assert.equal(g('#ifdef B\nco;\n#endif\nsau; // chú thích\n/* dài\nhai dòng */ cuoi;'), 'sau; cuoi;');
  assert.equal(g('#define N 3\n#if N > 4\na;\n#elif N == 3 && defined( N ) && ! defined( M )\nb;\n#else\nc;\n#endif'), '#define N 3 b;');
  assert.equal(g('#if defined( A ) || ( 2 * 3 - 5 ) == 1\na;\n#endif'), 'a;');
  const la = '#ifdef GL_ES\na;\n#else\nb;\n#endif'; assert.equal(g(la), la.replace(/\n/g, ' ')); // hằng của trình điều khiển: không đoán
  const mo = '#ifdef GL_X\n#define K 1\n#endif\n#ifdef K\na;\n#endif'; assert.match(g(mo), /#ifdef K a; #endif/); // tên định nghĩa trong khối giữ nguyên: có hay không đều có thể
  assert.match(g('#define F( x ) ( x * 2 )\n#if F( 1 ) > 1\na;\n#endif'), /#if F\( 1 \) > 1 a; #endif/); // macro có tham số
  assert.equal(g('#define A 1\n#undef A\n#ifdef A\na;\n#endif\nz;').endsWith('z;'), true); assert.doesNotMatch(g('#define A 1\n#undef A\n#ifdef A\nmat;\n#endif'), /mat;/);
  const C = THREE.ShaderLib.physical.fragmentShader.replace(/^[ \t]*#include +<([\w./]+)>/gm, (_, k) => THREE.ShaderChunk[k]), t = tia('#version 300 es\n#define STANDARD\n' + C); assert.ok(t.length < C.length * 0.75); assert.equal(tia(t), t, 'tỉa lần hai phải giữ nguyên');
  assert.equal((t.match(/^\s*#\s*if/gm) || []).length, (t.match(/^\s*#\s*endif/gm) || []).length); return `shader chuẩn ${C.length} → ${t.length} ký tự`;
});
check('vỏ nhà: đặc khi độ mờ 1, trong suốt khi mờ, một lượt vẽ, khoá chương trình không đổi', () => {
  const m = voMo(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })), duc = () => m.transparent === false && m.blending === THREE.NormalBlending && !m.alphaToCoverage; // ba điều kiện của tham số «opaque» trong three
  const v0 = m.version; assert.equal(m.transparent, false); assert.equal(m.blending, THREE.NoBlending); assert.equal(m.forceSinglePass, true); assert.equal(duc(), false);
  m.opacity = 0.22; assert.equal(m.transparent, true); assert.equal(m.blending, THREE.NormalBlending); assert.equal(duc(), false); assert.equal(m.opacity, 0.22);
  m.opacity += (1 - m.opacity) * 0.9999; assert.equal(m.transparent, false); assert.equal(duc(), false); assert.equal(m.version, v0, 'không được đòi biên dịch lại');
  const c = m.clone(); assert.equal(c.opacity, m.opacity); assert.equal(c.transparent, false);
  const p = (o) => { const q = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, ...o }); motLuot(q); return q.forceSinglePass; }; assert.equal(p({ depthWrite: false }), true); assert.equal(p({}), false); assert.equal(p({ blending: THREE.AdditiveBlending }), true);
  const k = new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false }); motLuot(k); assert.equal(k.forceSinglePass, false, 'kính có hai lớp vẫn vẽ sau trước');
});
check('thứ tự vẽ vật đặc: trong 30 m trước, rồi gom theo vật liệu, loại vật, gần trước xa sau', () => {
  const g = new THREE.BoxGeometry(), A = new THREE.MeshBasicMaterial(), B = new THREE.MeshBasicMaterial(), L = []; let id = 0;
  for (const mt of [B, A]) for (const z of [9, 3, 6]) { L.push({ id: id++, object: new THREE.Mesh(g, mt), material: mt, groupOrder: 0, renderOrder: 0, z }); L.push({ id: id++, object: new THREE.InstancedMesh(g, mt, 1), material: mt, groupOrder: 0, renderOrder: 0, z: z - 1 }); }
  L.push({ id: id++, object: new THREE.Mesh(g, A), material: A, groupOrder: 0, renderOrder: 0, z: 80 }, { id: id++, object: new THREE.Mesh(g, B), material: B, groupOrder: 0, renderOrder: -1, z: 90 }); L.sort(xepDac); assert.deepEqual(L.map((e) => `${e.material === A ? 'A' : 'B'}${e.object.isInstancedMesh ? 'n' : 't'}${e.z}`), ['Bt90', 'At3', 'At6', 'At9', 'An2', 'An5', 'An8', 'Bt3', 'Bt6', 'Bt9', 'Bn2', 'Bn5', 'Bn8', 'At80']);
});
check('ma trận: vật ẩn đứng yên thì không đi vào cây con; dời, thêm con hay hiện lại đều đúng như three', () => {
  const s = new THREE.Scene(), a = new THREE.Group(), b = new THREE.Group(), c = new THREE.Mesh(), w = new THREE.Vector3(), o = (q) => w.setFromMatrixPosition(q.matrixWorld).x; s.add(a); a.add(b); b.add(c); a.position.x = 5; b.position.x = 2; c.position.x = 1; ganMaTran(s);
  b.visible = false; s.updateMatrixWorld(); assert.equal(o(c), 8, 'lần đầu gặp vật ẩn phải tính đủ'); const n0 = nheStats.bo; s.updateMatrixWorld(); s.updateMatrixWorld(); assert.equal(nheStats.bo, n0 + 2);
  a.position.x = 10; s.updateMatrixWorld(); assert.equal(o(c), 13, 'cha dời khi đang ẩn'); const d = new THREE.Mesh(); d.position.x = 4; b.add(d); s.updateMatrixWorld(); assert.equal(o(d), 16, 'con thêm lúc đang ẩn');
  c.position.x = 3; s.updateMatrixWorld(); assert.equal(o(c), 13); b.visible = true; s.updateMatrixWorld(); assert.equal(o(c), 15, 'hiện lại là đúng ngay khung đó'); b.visible = false; c.position.x = 1; s.updateMatrixWorld(); assert.equal(o(c), 13, 'ẩn lần nữa: đi hết một lượt rồi mới nghỉ');
  c.position.x = 7; s.updateMatrixWorld(true); assert.equal(o(c), 19, 'gọi ép buộc thì không bỏ gì');
});

// ----------------------------------------------------------------------------------------------------------------- cây
check('cây lớn của phủ đều dựng bằng mã, chỉ cây xén và cam chậu giữ mô hình cũ (không loài nào rơi về oldtree.js trên luồng chính)', () => { const L = Object.entries(BIG).filter(([, b]) => { const k = b.proc || b.m; return !OF_MODEL[k] && !KIND[k]; }).map(([k]) => k); assert.deepEqual(L, ['topiary', 'camchau']); assert.ok(L.every((k) => !BIG[k].proc)); return `${Object.keys(BIG).length} loài`; });
check('25 loài cây: lưới lành, gần ≤ 13 000 tam giác, vừa ≤ 5 500, bản nhẹ ít hơn bản đủ', () => {
  let mx = 0; for (const k of Object.keys(KIND)) { const a = growTree(k, 1), b = growTree(k, 1, { lite: true }); for (const [n, g] of [['near', a.near], ['mid', a.mid], ['lite.near', b.near], ['lite.mid', b.mid]]) luoiLanh(g, `${k}.${n}`); assert.ok(tam(a.near) <= 13000, `${k} gần ${tam(a.near)}`); assert.ok(tam(a.mid) <= 5500, `${k} vừa ${tam(a.mid)}`); assert.ok(tam(b.near) < tam(a.near), `${k}: bản nhẹ không nhẹ hơn`); mx = Math.max(mx, tam(a.near)); } return `${Object.keys(KIND).length} loài, nặng nhất ${mx}`;
});
check('cùng loài khác hạt giống → khác dáng; cùng hạt → y hệt', () => { const a = growTree('hoe', 1).near.attributes.position.array, b = growTree('hoe', 2).near.attributes.position.array, c = growTree('hoe', 1).near.attributes.position.array; assert.ok(a.length !== b.length || a.some((v, i) => v !== b[i])); assert.deepEqual([...c.slice(0, 300)], [...a.slice(0, 300)]); });

check('khung bao, cầu bao tính sẵn trong Worker đúng bằng three tính', () => { for (const k of ['da', 'dua', 'tre', 'kuromatsu']) { const g = growTree(k, 1).near, b = g.boundingBox.clone(), c = g.boundingSphere.clone(); g.computeBoundingBox(); g.computeBoundingSphere(); assert.ok(b.min.distanceTo(g.boundingBox.min) + b.max.distanceTo(g.boundingBox.max) < 1e-6, k); assert.ok(Math.abs(c.radius - g.boundingSphere.radius) + c.center.distanceTo(g.boundingSphere.center) < 1e-6, k); } });
check('nén ảnh lá BC3: còn một phần tư, màu lệch ≤ 6/255, mép lá không ngả đen, mọi mức tới 1 × 1', () => {
  const W = 512, H = 192, D = new Uint8Array(W * H * 4), r = rngOf(11), la = Array.from({ length: 40 }, () => { const k = 0.55 + r() * 0.8; return [r() * W, r() * H, 12 + r() * 26, 62 * k, 124 * k, (30 + r() * 14) * k]; }); // lá tròn chồng nhau, cùng sắc khác sáng tối như ảnh lá thật, mép mịn 1 điểm
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; for (const [cx, cy, R, a, b, c] of la) { const d = Math.hypot(x - cx, y - cy), f = Math.min(1, Math.max(0, R - d + 0.5)); if (f > D[o + 3] / 255 || f === 1) { const k = 0.8 + 0.3 * (y - cy) / R; D[o] = a * k; D[o + 1] = b * k; D[o + 2] = c * k; D[o + 3] = Math.round(f * 255); } } }
  const M = chuoiMip(D, W, H, true), N = nenAnh(D, W, H, true); assert.equal(M.length, 10); assert.equal(N.at(-1).width * N.at(-1).height, 1); assert.equal(N[0].data.length, W * H); let ea = 0, eb = 0;
  for (const [i, m] of M.slice(0, 5).entries()) { const O = giaiBC3(N[i].data, m.w, m.h); let e = 0, n = 0, a = 0; for (let j = 0; j < O.length; j += 4) { a += (O[j + 3] - m.D[j + 3]) ** 2; if (m.D[j + 3] > 90) { n += 3; for (let c = 0; c < 3; c++) e += (O[j + c] - m.D[j + c]) ** 2; } } if (n > 300) ea = Math.max(ea, Math.sqrt(e / n)); eb = Math.max(eb, Math.sqrt(a / (O.length / 4))); } assert.ok(ea <= 6 && eb <= 8, `màu ${ea.toFixed(1)}, phủ ${eb.toFixed(1)}`);
  const O = giaiBC3(N[0].data, W, H); let trong = 0, sang = 0; for (let j = 0; j < O.length; j += 4) if (D[j + 3] < 8) { const y = (j / 4 / W) | 0, x = (j / 4) % W; if (x > 0 && x < W - 1 && y > 0 && y < H - 1 && [j - 4, j + 4, j - W * 4, j + W * 4].some((q) => D[q + 3] > 200)) { trong++; if (O[j + 1] > 0.7 * Math.min(...[j - 4, j + 4, j - W * 4, j + W * 4].filter((q) => D[q + 3] > 200).map((q) => D[q + 1]))) sang++; } } assert.ok(trong > 50 && sang / trong > 0.97, `chỗ trống sát mép: ${sang}/${trong} mang màu lá`); return `màu lệch ${ea.toFixed(1)}, phủ ${eb.toFixed(1)}, ${trong} điểm trống sát mép đều mang màu lá`;
});
check('mã chạy trong Worker không kéo three theo (gói Worker nhẹ, khởi động nhanh)', () => { for (const f of ['moc-gen', 'moc-tex', 'moc-tho', 'nen', 'nguoi-khuon', 'nguoi-dau', 'nguoi-toc', 'nguoi-khoi', 'nguoi-tho', 'nguoi-co', 'nguoi-net']) assert.doesNotMatch(readFileSync(new URL(`../src/game/quanghoc/${f}.js`, import.meta.url), 'utf8'), /from ['"]three/, f); });

// ---------------------------------------------------------------------------------------------------------------- phủ xa
check('265 khuôn viên xa: một lưới lành, ≤ 140 000 tam giác, khuôn viên nào cũng có nhà', () => {
  const E = estates(), g = dungPhuXa(E); luoiLanh(g, 'phủ xa'); assert.equal(E.length, 265); assert.ok(tam(g) <= 140000, `${tam(g)} tam giác`); const co = new Set(g.attributes.aEst.array); for (let i = 0; i < E.length; i++) assert.ok(co.has(i), `khuôn viên ${i} trống`); return `${tam(g)} tam giác`;
});

// ----------------------------------------------------------------------------------------------------------------- người
const NGAN = [[38000, 34000], [12000, 9000], [3600, 3000], [1100, 3000]] /* đầu · tóc mỗi bậc; bậc 0 gồm 1.500 tam giác khoang miệng */, ids = NHANH ? ['hero_m', 'hero_f', 'npc_lao', 'npc_linh', 'npc_nu', 'npc_be'] : Object.keys(HO_SO), dau0 = new Map(), dau2 = new Map(), T = [0, 0, 0, 0]; let mx = 0;
const viec = (id, bac) => { const B = NHAN[id], H = HO_SO[id]; return { khoa: id, q: H.q, khoi: H.khoi || null, kieu: id, hat: 1.3, bac, ep: B.ep, coAo: B.co ? { co: B.co, rc: B.rc, wc: B.wc, nguc: B.nguc, giu: B.giu, xoe: B.xoe } : null, cu: B.cu || null, bim: B.bim || null, vo: !!B.boc && bac === 1 }; };
check('mỗi mô hình có đủ hồ sơ mặt + bảng nhãn; đường viền cổ áo hữu hạn mọi hướng', () => { assert.equal(Object.keys(HO_SO).length, 22); for (const id of Object.keys(HO_SO)) { const B = NHAN[id]; assert.ok(B, id); if (B.co) for (let a = 0; a < 360; a += 3) { const y = vienCo(B.co, Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)); assert.ok(y > -230 && y < -30, `${id} hướng ${a}°: ${y}`); } } });
for (const id of ids) check(`mặt ${id}`, () => {
  const s = []; for (let bac = NHANH ? 1 : 0; bac < 4; bac++) {
    const o = lam(viec(id, bac)); mx = Math.max(mx, o.ms);
    for (const [ten, g] of [['đầu', o.dau], ['tóc', o.toc]]) {
      if (!g) { assert.ok(ten === 'tóc', 'thiếu đầu'); continue; } for (const k of ['pos', 'nor', 'uv']) huuHan(g[k], `${ten} bậc ${bac} ${k}`); const n = g.pos.length / 3; for (let i = 0; i < g.ix.length; i++) if (g.ix[i] >= n) throw new Error(`${ten} bậc ${bac}: chỉ số vượt`);
      for (let i = 0; i < g.SW.length; i += 4) { if (g.SW[i] + g.SW[i + 1] + g.SW[i + 2] + g.SW[i + 3] !== 255) throw new Error(`${ten} bậc ${bac}: trọng số đỉnh ${i / 4} không đủ 1`); for (let e = 0; e < 4; e++) if (g.SI[i + e] >= XUONG.length - 4) throw new Error(`${ten}: xương ${g.SI[i + e]}`); }
      const t = g.ix.length / 3, tr = NGAN[bac][ten === 'đầu' ? 0 : 1]; assert.ok(t <= tr, `${ten} bậc ${bac}: ${t} > ${tr} tam giác`);
    }
    const tong = (o.dau.ix.length + (o.toc ? o.toc.ix.length : 0)) / 3; T[bac] += tong; s.push(tong); if (bac === 1) dau0.set(id, o); if (bac === 2) dau2.set(id, o);
  } return s.join(' · ');
});
check('sọ kín: nhìn từ sau, trên, hai bên không lọt vào trong (160 tia mỗi người)', () => {
  for (const [id, o] of dau0) { const g = o.dau, P = g.pos, I = g.ix; let hut = 0; for (let k = 0; k < 160; k++) { const u = (k + 0.5) / 160, ph = k * 2.39996, y = 0.1 + 0.85 * u, r = Math.sqrt(1 - y * y), d = [r * Math.sin(ph), y, -Math.abs(r * Math.cos(ph))], c = [0, 0.03, -0.075]; let trung = false; for (let t = 0; t < I.length && !trung; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, e = I[t + 2] * 3, e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[e] - P[a], P[e + 1] - P[a + 1], P[e + 2] - P[a + 2]], h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], q = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (Math.abs(q) < 1e-12) continue; const f = 1 / q, s = [c[0] - P[a], c[1] - P[a + 1], c[2] - P[a + 2]], uu = f * (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]); if (uu < -1e-4 || uu > 1.0001) continue; const w = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], vv = f * (d[0] * w[0] + d[1] * w[1] + d[2] * w[2]); if (vv < -1e-4 || uu + vv > 1.0001) continue; if (f * (e2[0] * w[0] + e2[1] * w[1] + e2[2] * w[2]) > 0.02) trung = true; } if (!trung) hut++; } assert.equal(hut, 0, `${id}: ${hut}/160 tia lọt`); } return `${dau0.size} người`;
});
check('hai người khác nhau thì mặt khác nhau (độ sâu mặt trước lệch trung bình ≥ 0,7 mm), bề ngang đầu 150–215 mm', () => {
  const NX = 41, NY = 57, do_ = (g) => { const Z = new Float32Array(NX * NY).fill(-1e9), P = g.pos, I = g.ix; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, X = (k) => P[k] * 400 + 20, Y = (k) => P[k + 1] * 400 + 38; const xa = X(a), xb = X(b), xc = X(c), ya = Y(a), yb = Y(b), yc = Y(c), D = (xb - xa) * (yc - ya) - (xc - xa) * (yb - ya); if (Math.abs(D) < 1e-9) continue; for (let y = Math.max(0, Math.ceil(Math.min(ya, yb, yc))); y <= Math.min(NY - 1, Math.max(ya, yb, yc)); y++) for (let x = Math.max(0, Math.ceil(Math.min(xa, xb, xc))); x <= Math.min(NX - 1, Math.max(xa, xb, xc)); x++) { const u = ((x - xa) * (yc - ya) - (xc - xa) * (y - ya)) / D, v = ((xb - xa) * (y - ya) - (x - xa) * (yb - ya)) / D; if (u < 0 || v < 0 || u + v > 1) continue; const z = (P[a + 2] * (1 - u - v) + P[b + 2] * u + P[c + 2] * v) * 1000; if (z > Z[y * NX + x]) Z[y * NX + x] = z; } } return Z; }; // bản đồ độ sâu 100 × 140 mm, ô 2,5 mm
  const L = [...dau0].map(([id, o]) => { const r = o.so.rong * 1000; assert.ok(r > 150 && r < 215, `${id} rộng ${r.toFixed(0)}`); return [id, do_(o.dau)]; }); let nho = 1e9, cap = '', soSanh = 0;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { let s = 0, k = 0; for (let q = 0; q < NX * NY; q++) if (L[i][1][q] > -40 && L[j][1][q] > -40) { s += Math.abs(L[i][1][q] - L[j][1][q]); k++; } if (k < 1200) continue; soSanh++; s /= k; if (s < nho) { nho = s; cap = `${L[i][0]} – ${L[j][0]}`; } }
  assert.equal(soSanh, L.length * (L.length - 1) / 2, `chỉ so được ${soSanh} cặp`); assert.ok(nho >= 0.7, `${cap}: ${nho.toFixed(2)} mm`); return `${soSanh} cặp, giống nhau nhất ${cap}: ${nho.toFixed(1)} mm`;
});
check('miệng (bậc 1 và 2): khép thì không lộ răng, túi miệng; hé 8,5 mm thì thấy răng và không nhìn xuyên đầu (3 hướng)', () => {
  const HM = XUONG.indexOf('ham'), chieu = (g, th, yaw) => { // ảnh độ sâu 44 × 30 mm quanh miệng, ô 1 mm: bộ phận gần nhất trong các mặt quay về phía nhìn; −1 = trống
    const n = g.pos.length / 3, Q = new Float32Array(n * 3), ct = Math.cos(th), st = Math.sin(th), cy = Math.cos(yaw), sy = Math.sin(yaw), W = 45, Hh = 31, Z = new Float32Array(W * Hh).fill(-1e9), K = new Int8Array(W * Hh).fill(-1);
    for (let i = 0; i < n; i++) { let w = 0; for (let e = 0; e < 4; e++) if (g.SI[i * 4 + e] === HM) w += g.SW[i * 4 + e] / 255; const x = g.pos[i * 3] * 1000, y = g.pos[i * 3 + 1] * 1000, z = g.pos[i * 3 + 2] * 1000, a = y + 14, b = z + 70, y2 = y + w * (a * ct - b * st - a), z2 = z + w * (a * st + b * ct - b); Q[i * 3] = x * cy - (z2 - 10) * sy; Q[i * 3 + 1] = y2; Q[i * 3 + 2] = x * sy + (z2 - 10) * cy; }
    let my = 0, mk = 0; for (let i = 0; i < n; i++) if (g.pt[i * 4] === 4 && g.pt[i * 4 + 1] && g.uv[i * 2 + 1] < 2000 && Math.abs(g.pos[i * 3]) < 0.004) { my += g.pos[i * 3 + 1] * 1000; mk++; } assert.ok(mk, 'không thấy răng cửa'); const y0 = my / mk - 15;
    for (let t = 0; t < g.ix.length; t += 3) { const a = g.ix[t] * 3, b = g.ix[t + 1] * 3, c = g.ix[t + 2] * 3, X = (k) => Q[k] + 22, Y = (k) => Q[k + 1] - y0, xa = X(a), xb = X(b), xc = X(c), ya = Y(a), yb = Y(b), yc = Y(c), D = (xb - xa) * (yc - ya) - (xc - xa) * (yb - ya); if (D <= 1e-9) continue; /* mặt sau bị card loại */ for (let y = Math.max(0, Math.ceil(Math.min(ya, yb, yc))); y <= Math.min(Hh - 1, Math.max(ya, yb, yc)); y++) for (let x = Math.max(0, Math.ceil(Math.min(xa, xb, xc))); x <= Math.min(W - 1, Math.max(xa, xb, xc)); x++) { const u = ((x - xa) * (yc - ya) - (xc - xa) * (y - ya)) / D, v = ((xb - xa) * (y - ya) - (x - xa) * (yb - ya)) / D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0002) continue; const z = Q[a + 2] * (1 - u - v) + Q[b + 2] * u + Q[c + 2] * v; if (z > Z[y * W + x]) { Z[y * W + x] = z; K[y * W + x] = g.pt[g.ix[t] * 4]; } } }
    return K; };
  let it = 1e9; for (const [id, o] of [...dau0, ...[...dau2].map(([id, o]) => [`${id} bậc 2`, o])]) for (const yaw of [0, 0.6, -0.6]) { const k0 = chieu(o.dau, 0, yaw), k1 = chieu(o.dau, 0.09, yaw), lo = k0.filter((v) => v > 3).length, ho = k1.reduce((s, v, i) => { if (v >= 0) return s; const d = i - i % 45; return s + (k1.subarray(d, i).some((e) => e >= 0) && k1.subarray(i + 1, d + 45).some((e) => e >= 0) ? 1 : 0); }, 0) /* ô trống có da ở cả hai bên mới là lỗ; mép ngoài là viền cằm */, thay = k1.filter((v) => v > 3).length; assert.equal(lo, 0, `${id} hướng ${yaw}: khép miệng mà lộ ${lo} ô`); assert.equal(ho, 0, `${id} hướng ${yaw}: nhìn xuyên ${ho} ô`); assert.ok(k1.includes(4) && thay > 40, `${id} hướng ${yaw}: chỉ thấy ${thay} ô trong miệng`); it = Math.min(it, thay); } return `ít nhất ${it} mm² trong miệng lộ ra khi hé`;
});
check('bộ số da, tóc gửi cho shader đều hữu hạn', () => { for (const id of dau0.keys()) { const o = dau0.get(id), [a, b] = soDau(HO_SO[id], o.M, o.q, 1.3, HO_SO[id].da); huuHan(a, `${id}.so`); huuHan(b, `${id}.so2`); } });

// --------------------------------------------------------------------------------------------------- cơ mặt, bộ não nét mặt (manifest §12)
check('bốn «xương số» nằm đúng chỗ shader đọc; mã cơ mặt sinh đủ khối từ bảng', () => {
  for (const [ten, i] of [['so', SO], ['so2', SO2], ['net', NET], ['net2', NET2], ['ham', XHAM]]) assert.equal(XUONG[i], ten); assert.equal(XUONG.length, NET2 + 1); const c = coGlsl(NET, NET2, XHAM), f = coFrag(NET, NET2); assert.equal(c.split('vec4 q = (').length - 1, Math.ceil(KHOI.length / 4)); for (const s of [c, f]) assert.doesNotMatch(s, /undefined|NaN|Infinity/); for (const k of KHOI) assert.ok(k.length === 9 && k.slice(1, 8).every(Number.isFinite) && k[3] > 0 && k[4] > 0, String(k)); const cho = Object.values(CO); assert.equal(new Set(cho).size, cho.length, 'hai số chung một chỗ'); assert.ok(Math.max(...cho) < 32); return `${KHOI.length} khối, ${TEN.length} trọng số`;
});
const boCo = (o, M) => { const w = new Float32Array(32); w[0] = 1; for (const k in o) if (k !== 'ham') for (const t of CO[k] !== undefined ? [k] : [k + 'T', k + 'P']) w[CO[t]] = o[k]; for (const k in M) w[CO[k]] = M[k]; return w; }, hamCua = (g) => { const n = g.pos.length / 3, h = new Float64Array(n); for (let i = 0; i < n; i++) for (let e = 0; e < 4; e++) if (g.SI[i * 4 + e] === XHAM) h[i] += g.SW[i * 4 + e] / 255; return h; };
/** Đỉnh sau khi cơ mặt kéo rồi hàm xoay (mm), như shader làm */
const dienMat = (g, h, W, ham) => { const n = h.length, Q = new Float64Array(n * 3), c = Math.cos(ham), s = Math.sin(ham); for (let i = 0; i < n; i++) { const p = [g.pos[i * 3] * 1000, g.pos[i * 3 + 1] * 1000, g.pos[i * 3 + 2] * 1000], d = g.pt[i * 4] === 0 ? truong(p, h[i], W) : [0, 0, 0], y = p[1] + d[1], z = p[2] + d[2], a = y + 14, e = z + 70; Q[i * 3] = p[0] + d[0]; Q[i * 3 + 1] = y + h[i] * (a * c - e * s - a); Q[i * 3 + 2] = z + h[i] * (a * s + e * c - e); } return Q; };
const NET_THU = { 'cười rộng': { n12: 1, n6: 1, n10: 0.35, n7: 0.3, ham: 0.075 }, 'cười to': { n12: 1, n6: 1, n10: 0.5, n7: 0.6, ham: 0.15 }, 'ngạc nhiên': { n1: 1, n2: 1, n5: 1, ham: 0.14 }, 'cau': { n4: 1, n7: 0.5, n24: 0.35 }, 'buồn': { n1: 0.7, n4: 0.4, n15: 1, n17: 0.9 }, 'gồng': { n4: 0.8, n7: 0.7, n9: 1, n10: 0.6, n38: 1, n16: 0.5 }, 'mím': { n24: 1, n17: 0.5, n14: 0.45 }, 'nói a': { n16: 0.55, n10: 0.12, ham: 0.115 } };
check('cơ mặt đúng cỡ người thật: khoé miệng 9–16 mm ở 22–52°, môi trên ≥ 5 mm, mày lên 3–7 mm, bờ mí đứng yên', () => {
  const L = { khoe: [], goc: [], moi: [], may: [], mi: [] }; for (const [id, o] of dau0) {
    const g = o.dau, M = o.M.co, h = hamCua(g), n = h.length, P = (i) => [g.pos[i * 3] * 1000, g.pos[i * 3 + 1] * 1000, g.pos[i * 3 + 2] * 1000], doi = (i, k) => truong(P(i), h[i], boCo({ [k]: 1 }, M)), gan = (x, y) => { let b = -1, d = 1e9; for (let i = 0; i < n; i++) { if (g.pt[i * 4] || g.pos[i * 3 + 2] < -0.03) continue; const p = P(i), e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; b = i; } } return b; };
    { const d = doi(gan(M.ml, M.yMieng), 'n12'), l = Math.hypot(...d), a = Math.atan2(d[1], Math.hypot(d[0], d[2])) * 57.3; L.khoe.push(l); L.goc.push(a); assert.ok(l >= 9 && l <= 16 && a >= 22 && a <= 52, `${id}: khoé ${l.toFixed(1)} mm ở ${a.toFixed(0)}°`); } { const d = doi(gan(30, M.yMay), 'n1')[1] + doi(gan(30, M.yMay), 'n2')[1]; L.may.push(d); assert.ok(d >= 3 && d <= 7, `${id}: mày lên ${d.toFixed(1)} mm`); }
    let m = 0, mi = 0; const W = boCo(NET_THU['cười rộng'], M), K = ['n1', 'n2', 'n4', 'n6', 'n9', 'n12'].map((k) => boCo({ [k]: 1 }, M)); for (let i = 0; i < n; i++) { if (g.pt[i * 4]) continue; const p = P(i); if (g.pt[i * 4 + 1] > 128 && Math.abs(p[0]) < 5 && h[i] < 0.3) m = Math.max(m, truong(p, h[i], W)[1]); if (g.C[i * 4 + 3] > 150 && p[1] > -15 && p[2] > -40) for (const w of K) mi = Math.max(mi, Math.hypot(...truong(p, h[i], w))); } L.moi.push(m); L.mi.push(mi); assert.ok(m >= 5, `${id}: môi trên chỉ lên ${m.toFixed(1)} mm`); assert.ok(mi <= 0.4, `${id}: bờ mí bị kéo ${mi.toFixed(2)} mm`);
  } const k = (a, d = 1) => `${Math.min(...a).toFixed(d)}–${Math.max(...a).toFixed(d)}`; return `khoé ${k(L.khoe)} mm, ${k(L.goc, 0)}° · môi trên ${k(L.moi)} · mày ${k(L.may)} · bờ mí ≤ ${Math.max(...L.mi).toFixed(2)} mm`;
});
check('tám nét mặt mạnh nhất: da không lật, răng không chọc qua môi (cách ≥ 1,5 mm); cười nhẹ môi vẫn khép', () => {
  let ganNhat = 1e9, o1 = '', khe = -1e9; for (const [id, o] of dau0) {
    const g = o.dau, M = o.M.co, h = hamCua(g), n = h.length, I = g.ix, P = Float64Array.from(g.pos, (v) => v * 1000), rang = [], quanh = []; for (let i = 0; i < n; i++) if (g.pt[i * 4] === 4 && g.pt[i * 4 + 2] < 128) rang.push(i); for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3; if (!g.pt[I[t] * 4] && P[a + 2] > -20 && Math.abs(P[a]) < 40 && P[a + 1] < -35 && P[a + 1] > -110) quanh.push(t); }
    const trong = (i) => g.C[i * 4 + 3] === 255; /* hai hàng đỉnh lòng môi: khuất sau môi */ const phap = (S, t) => { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, u = [S[b] - S[a], S[b + 1] - S[a + 1], S[b + 2] - S[a + 2]], v = [S[c] - S[a], S[c + 1] - S[a + 1], S[c + 2] - S[a + 2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
    for (const ten in NET_THU) { const Q = dienMat(g, h, boCo(NET_THU[ten], M), NET_THU[ten].ham || 0); let lat = 0; for (let t = 0; t < I.length; t += 3) { if (g.pt[I[t] * 4] || trong(I[t]) || trong(I[t + 1]) || trong(I[t + 2])) continue; const A = phap(P, t), B = phap(Q, t), l = Math.hypot(...A) * Math.hypot(...B); if (l > 4e-4 && (A[0] * B[0] + A[1] * B[1] + A[2] * B[2]) / l < -0.1) lat++; } assert.ok(lat <= 6, `${id} «${ten}»: ${lat} tam giác lật`);
      const Z = new Float64Array(n).fill(-1e9); for (const t of quanh) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x0 = Math.min(Q[a], Q[b], Q[c]), x1 = Math.max(Q[a], Q[b], Q[c]), y0 = Math.min(Q[a + 1], Q[b + 1], Q[c + 1]), y1 = Math.max(Q[a + 1], Q[b + 1], Q[c + 1]), D = (Q[b] - Q[a]) * (Q[c + 1] - Q[a + 1]) - (Q[c] - Q[a]) * (Q[b + 1] - Q[a + 1]); if (Math.abs(D) < 1e-9) continue; for (const i of rang) { const x = Q[i * 3], y = Q[i * 3 + 1]; if (x < x0 || x > x1 || y < y0 || y > y1) continue; const u = ((x - Q[a]) * (Q[c + 1] - Q[a + 1]) - (Q[c] - Q[a]) * (y - Q[a + 1])) / D, v = ((Q[b] - Q[a]) * (y - Q[a + 1]) - (x - Q[a]) * (Q[b + 1] - Q[a + 1])) / D; if (u >= 0 && v >= 0 && u + v <= 1) Z[i] = Math.max(Z[i], Q[a + 2] + u * (Q[b + 2] - Q[a + 2]) + v * (Q[c + 2] - Q[a + 2])); } }
      for (const i of rang) if (Z[i] > -1e8 && Z[i] - Q[i * 3 + 2] < ganNhat) { ganNhat = Z[i] - Q[i * 3 + 2]; o1 = `${id} «${ten}»`; } }
    { const Q = dienMat(g, h, boCo({ n12: 0.45 }, M), 0); let tr = 1e9, du = -1e9; for (let i = 0; i < n; i++) if (!g.pt[i * 4] && g.pt[i * 4 + 1] > 128 && Math.abs(P[i * 3]) < 5) { if (h[i] < 0.3 && P[i * 3 + 1] > M.yMieng - 1.5) tr = Math.min(tr, Q[i * 3 + 1]); else if (h[i] > 0.6) du = Math.max(du, Q[i * 3 + 1]); } khe = Math.max(khe, tr - du); assert.ok(tr - du <= 0, `${id}: cười nhẹ mà hở môi ${(tr - du).toFixed(1)} mm`); }
  } assert.ok(ganNhat >= 1.5, `${o1}: răng cách da ${ganNhat.toFixed(1)} mm`); return `răng sát da nhất ${ganNhat.toFixed(1)} mm (${o1})`;
});
check('bộ não nét mặt: tỉ lệ như người thật (±35 %), không đồng loạt, cùng hạt thì cùng kết quả', () => {
  const phut = NHANH ? 5 : 10, A = moPhong({ phut, che: 'noi' }), cau = A.L.reduce((a, e) => a + e.cau, 0), lech = []; for (const [t, [p]] of Object.entries(BANG_NET)) { const c = A.L.reduce((a, e) => a + (e.dem[t] || 0), 0) / cau * 100; if (p >= 3) { lech.push(c / p - 1); assert.ok(Math.abs(c / p - 1) < 0.35, `${t}: ${c.toFixed(1)} so với ${p} trên 100 câu`); } } const cuoi = A.L.reduce((a, e) => a + e.cuoi, 0), that = A.L.reduce((a, e) => a + e.cuoiThat, 0) / cuoi; assert.ok(that >= 0.9, `chỉ ${(that * 100).toFixed(0)} % nụ cười có cơ vòng mắt`); assert.ok(A.trung <= A.trungNgauNhien * 1.3 + 0.01, `hai người trùng nét ${(A.trung * 100).toFixed(1)} %, ngẫu nhiên ${(A.trungNgauNhien * 100).toFixed(1)} %`);
  for (const e of A.L) for (let i = 0; i < KENH; i++) assert.ok(Number.isFinite(e.S.w[i]) && e.S.w[i] >= 0 && e.S.w[i] <= 1, `${e.id} kênh ${i}: ${e.S.w[i]}`);
  const T = []; for (let k = 0; k < 6; k++) for (const e of moPhong({ phut: 0.25, che: 'mot', hat: 50 + k, suKien: { luc: 6, dP: 0.18, dA: 0.22 } }).L) if (e.phanUng.length) T.push(e.phanUng[0]); T.sort((a, b) => a - b); const q = (p) => T[Math.floor(p * (T.length - 1))], tan = q(0.9) - q(0.1); assert.ok(q(0.5) >= 0.2 && q(0.5) <= 0.9 && tan >= 0.3, `trễ giữa ${q(0.5).toFixed(2)} s, trải ${tan.toFixed(2)} s`);
  const [x, y] = [0, 1].map(() => moPhong({ phut: 0.5, che: 'noi', ids: ['npc_be', 'master'], hat: 4, luu: true }).L); for (let i = 0; i < 2; i++) assert.deepEqual(x[i].v.map((v) => [...v]), y[i].v.map((v) => [...v]), 'cùng hạt mà khác kết quả'); const B = moPhong({ phut, che: 'nhin', ids: ['npc_be', 'master'], hat: 9 }).L; assert.ok((B[0].dem.cuoi || 0) > 1.5 * (B[1].dem.cuoi || 0), 'bé trai phải hay cười hơn Thầy');
  return `${cau} câu · lệch bảng ${(Math.min(...lech) * 100).toFixed(0)}…+${(Math.max(...lech) * 100).toFixed(0)} % · trùng ${(A.trung * 100).toFixed(1)} % (ngẫu nhiên ${(A.trungNgauNhien * 100).toFixed(1)} %) · phản ứng trễ ${q(0.1).toFixed(2)}–${q(0.9).toFixed(2)} s`;
});

// --------------------------------------------------------------------------------------------------- cắt đầu cũ, lưới xa
check('bảng nhãn giải nén đủ ô, chỉ có nhãn 0–4', () => { for (const id of Object.keys(NHAN)) { const B = NHAN[id], g = new THREE.BufferGeometry(), n = B.r * B.r, uv = new Float32Array(n * 6); for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) { uv[i * 6 + e * 2] = (i % B.r + 0.5) / B.r; uv[i * 6 + e * 2 + 1] = (Math.floor(i / B.r) + 0.5) / B.r; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: n * 3 }, (_, i) => i), 1)); const N = nhanCua(g, id, B), dem = [0, 0, 0, 0, 0]; for (const v of N) { assert.ok(v <= 4, `${id}: nhãn ${v}`); dem[v]++; } assert.ok(dem[2] > n * 0.004, `${id}: không có mặt để bỏ`); assert.ok(dem[0] > n * 0.05, `${id}: không có vải để giữ`); } });
check('lưới xa rách UV → có màu theo đỉnh đúng ảnh; lưới lành → không đụng', () => {
  const S = 64, anh = new Uint8ClampedArray(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = (y * S + x) * 4; anh[o] = x < S / 2 ? 200 : 20; anh[o + 1] = 40; anh[o + 2] = x < S / 2 ? 20 : 200; anh[o + 3] = 255; } // nửa trái đỏ, nửa phải lam
  const cu = globalThis.document; globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {}, getImageData: () => ({ data: anh }) }) }) };
  try {
    const M = 12, tao = (rach) => { const P = [], U = [], I = []; for (let y = 0; y <= M; y++) for (let x = 0; x <= M; x++) { P.push(x * 0.05, y * 0.05, 0); const phai = rach && (x + y) % 3 === 0; U.push((phai ? 0.55 : 0.03) + x / M * 0.4, 0.05 + y / M * 0.9); } for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const a = y * (M + 1) + x; I.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); } if (rach) { const n = P.length / 3; for (let t = 0; t < 60; t++) { const x = 1 + (t * 5) % (M - 1), y = Math.floor(t / 4) % M; I.push(...[0, 1, M + 1].map((d) => y * (M + 1) + x + d)); } assert.ok(n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
    const nguoi = (g) => { const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial()); m.material.map = { image: { width: S, height: S }, flipY: false }; const o = new THREE.Group(); o.add(m); return { obj: o }; }, lanh = tao(false), rach = tao(true); vaMauXa(nguoi(lanh)); vaMauXa(nguoi(rach)); assert.equal(xaStats.loi, 0);
    assert.equal(luoiRach(lanh), false); assert.ok(!lanh.attributes.aQhMau); assert.equal(luoiRach(rach), true); const Q = rach.attributes.aQhMau; assert.ok(Q, 'thiếu aQhMau'); assert.equal(Q.itemSize, 4); let dung = 0; for (let i = 0; i < Q.count; i++) { const trai = rach.attributes.uv.getX(i) < 0.5, r = Q.getX(i) ** 2, b = Q.getZ(i) ** 2; assert.ok(Q.getX(i) > 0 && Q.getZ(i) > 0, 'màu 0 nghĩa là «không có»'); if (trai ? r > b * 4 : b > r * 4) dung++; } assert.ok(dung / Q.count > 0.95, `chỉ ${dung}/${Q.count} đỉnh đúng màu`); return `${dung}/${Q.count} đỉnh đúng màu`;
  } finally { globalThis.document = cu; }
});

console.log(`\ntest-game-quanghoc: ${pass} đạt, ${fails.length} hỏng · tam giác trung bình mỗi bậc ${T.map((v) => Math.round(v / ids.length)).join(' / ')} · dựng lâu nhất ${mx.toFixed(0)} ms`);
if (fails.length) { console.error(fails.join('\n')); process.exit(1); }
