// ============================================================================
//  QUANG HỌC › RỄ ĐÁ CỦA ĐẢO BAY — núi lộn ngược treo dưới chín đĩa đảo, dựng bằng code, 0 byte tải
//
//  Đĩa đảo gốc là một chóp nón nông (đáy sâu 0,48 × bán kính, vành tròn tuyệt đối): đứng dưới thành nhìn lên thấy đúng một chiếc đĩa bay.
//  Ở đây mỗi đảo được ốp thêm một khối đá treo:
//   · bề mặt là cao độ LỘN NGƯỢC trên lưới cực (góc × bán kính): một chóp chính + 5–8 chóp phụ dài ngắn khác nhau, gộp bằng max mềm
//   · gân và rãnh dọc chạy từ vành xuống mũi (nhiễu gờ theo góc quanh từng chóp), bậc đá ngang kiểu núi vôi, vụn nhỏ ba quãng
//   · vành nhô ra 1–8 % bán kính theo nhiễu góc: hết nét tròn, có gờ cỏ hẹp
//   · dây leo và rễ cây rủ quanh vành: một nhóm nhân bản, ảnh vẽ bằng canvas
//  Ba dáng cho đảo ngoài + một dáng riêng cho đảo chủ, mỗi đảo xoay một góc. Không đụng va chạm và nền đi được (terrain.js).
// ============================================================================
import * as THREE from 'three';
import { SKY_DISTRICT, SKY_Y } from '../terrain.js';
import { TAU, kep, ss, bam, gn, go, maxMem } from './nhieu.js';

/** Bán kính vành theo góc (đơn vị: bán kính đảo). */
export const vanh = (th, s) => { const c = Math.cos(th), n = Math.sin(th); return 1.012 + 0.030 * ss(-0.5, 0.7, gn(c * 1.7, n * 1.7, s)) + 0.034 * ss(-0.1, 0.8, gn(c * 4.3, n * 4.3, s + 3)) + 0.012 * gn(c * 11, n * 11, s + 5); };
/** Bộ chóp treo của một đảo. */
export function chop(s, sau, { r0 = 0.62, lech = 0.30, n = 6, dai = 0.55 } = {}) {
  const L = [{ x: (bam(1, 1, s) - 0.5) * 2 * lech, z: (bam(2, 1, s) - 0.5) * 2 * lech, h: sau, r: r0 }];
  for (let i = 0; i < n; i++) { const a = (i + bam(i, 7, s) * 0.85) / n * TAU, d = 0.34 + bam(i, 8, s) * 0.40, k = bam(i, 9, s); L.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, h: sau * (dai + (0.95 - dai) * k * k) * (1.10 - 0.42 * d), r: 0.20 + 0.17 * bam(i, 10, s) + 0.10 * k }); }
  return L;
}
/** Bốn dáng: mũi giáo lệch tâm · bè rộng nhiều mũi · hai mũi dài ngắn · đảo chủ. */
export const DANG = [
  { seed: 101, sau: 1.26, r0: 0.60, lech: 0.26, n: 6, dai: 0.50 }, { seed: 137, sau: 0.98, r0: 0.44, lech: 0.40, n: 9, dai: 0.66 },
  { seed: 173, sau: 1.42, r0: 0.50, lech: 0.34, n: 5, dai: 0.62 }, { seed: 211, sau: 0.88, r0: 0.52, lech: 0.16, n: 9, dai: 0.60 },
];
/** Độ sâu dưới mặt đảo tại (x, z) — luôn sâu hơn đáy đĩa gốc (0,48 − 0,46 ρ). */
export function sauTai(x, z, C, s) {
  const rho = Math.hypot(x, z), nen = 0.56 - 0.45 * rho; let d = nen;
  C.forEach((c, i) => {
    const dx = x - c.x, dz = z - c.z, q = Math.hypot(dx, dz) || 1e-6, ux = dx / q, uz = dz / q;
    // gân dọc: méo bán kính theo hướng nhìn từ trục chóp; gân lớn 3–4 múi, gân nhỏ 9–11 múi
    const g1 = go(ux * 1.5 + i * 3.1, uz * 1.5, s + 11), g2 = go(ux * 4.1 + i, uz * 4.1 + q * 1.2, s + 17), t = q / (c.r * (0.70 + 0.36 * g1 + 0.18 * g2));
    if (t < 1) { const v = 1 - t; d = maxMem(d, nen * 0.55 + (c.h - nen * 0.55) * (0.62 * v + 0.38 * v * v * (3 - 2 * v)), 0.10); }
  });
  const e = ss(1.03, 0.90, rho); d += e * (0.085 * (go(x * 3.1, z * 3.1, s + 23) - 0.62) + 0.042 * (go(x * 7.3, z * 7.3, s + 29) - 0.62) + 0.018 * gn(x * 17, z * 17, s + 31));
  // bậc đá ngang (núi vôi): vách đứng rồi thềm hẹp, dày mỏng khác nhau
  const b = 0.115, w = d / b + 0.55 * gn(x * 2.3, z * 2.3, s + 37), f = w - Math.floor(w); d += (Math.floor(w) + ss(0.12, 0.62, f) - w) * b * 0.55 * e;
  return Math.max(d, 0.515 - 0.45 * rho);
}

/** Lưới đơn vị (bán kính 1, mặt đảo y = 0). aRe: r = khuất sáng, g = rêu, b = tầng đá. */
export function dungRe({ nT, nR, ...D0 }) {
  const { seed, sau } = D0, C = chop(seed, sau, D0), J = nR + 5, pos = new Float32Array((nT * J) * 3), D = new Float32Array(nT * J), col = new Float32Array(nT * J * 3), idx = [];
  for (let i = 0; i < nT; i++) {
    const th = i / nT * TAU, c = Math.cos(th), n = Math.sin(th), V = vanh(th, seed), k = gn(c * 5.1, n * 5.1, seed + 41), man = 0.105 + 0.15 * ss(-0.1, 0.75, gn(c * 2.9, n * 2.9, seed + 61)) + 0.05 * ss(-0.2, 0.7, gn(c * 9, n * 9, seed + 67)); // man: màn đá dựng ở vành rủ xuống dài ngắn khác nhau
    for (let j = 0; j < J; j++) {
      let r, y; const o = i * J + j;
      if (j === 0) { r = 0.955; y = -0.021; } else if (j === 1) { r = V - 0.012; y = -0.028 - 0.010 * ss(-0.4, 0.6, k); } else if (j === 2) { r = V; y = -0.044; } else if (j === 3) { r = V - 0.004 + 0.008 * k; y = -man * 0.62; } else if (j === 4) { r = V - 0.020; y = -man; }
      else { const u = 1 - (j - 5) / (nR - 1); r = Math.pow(u, 0.86) * (V - 0.050); y = -sauTai(c * r, n * r, C, seed); }
      pos[o * 3] = c * r; pos[o * 3 + 1] = y; pos[o * 3 + 2] = n * r; D[o] = -y;
    }
  }
  for (let i = 0; i < nT; i++) for (let j = 0; j < J - 1; j++) { const a = i * J + j, b = ((i + 1) % nT) * J + j; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  // khuất sáng: so độ sâu với trung bình vòng lân cận rộng 1 và 3 ô — rãnh nằm NÔNG hơn xung quanh thì tối
  const at = (i, j) => D[((i % nT) + nT) % nT * J + kep(j, 4, J - 1)];
  for (let i = 0; i < nT; i++) for (let j = 0; j < J; j++) {
    const o = i * J + j, m1 = (at(i - 2, j) + at(i + 2, j) + at(i, j - 2) + at(i, j + 2)) / 4, m2 = (at(i - 6, j) + at(i + 6, j) + at(i, j - 5) + at(i, j + 5)) / 4;
    const hoc = j < 4 ? 0 : (m1 - D[o]) * 9 + (m2 - D[o]) * 3.2; // > 0: đang nằm trong hốc
    col[o * 3] = kep(0.94 - hoc, 0.34, 1.12); col[o * 3 + 1] = ss(0.20, 0.03, D[o]) * (0.65 + 0.35 * gn(i * 0.31, j * 0.9, seed + 43)); col[o * 3 + 2] = bam(Math.floor(D[o] / 0.057), 3, seed);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aRe', new THREE.BufferAttribute(col, 3)); g.setIndex(nT * J > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1)); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

/** Ảnh dây leo rủ: thân mảnh, lá nhỏ mọc hai bên, dài ngắn khác nhau. */
function anhDay() {
  const W = 256, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.lineCap = 'round';
  for (let k = 0; k < 15; k++) {
    const x0 = 12 + (k + r() * 0.8) / 15 * (W - 24), dai = H * (0.34 + 0.62 * Math.pow(r(), 0.8)), am = 4 + r() * 9, ph = r() * 6, re = r() < 0.28, X = (y) => x0 + Math.sin(y * 0.013 + ph) * am * (y / H);
    g.strokeStyle = re ? '#6b5a45' : '#3f4a2a'; g.lineWidth = re ? 2.6 : 1.7; g.beginPath(); for (let y = 0; y <= dai; y += 8) g.lineTo(X(y), y); g.stroke();
    if (re) continue;
    for (let y = 4; y < dai; y += 5.2 + r() * 4) for (const b of [-1, 1]) { if (r() < 0.2) continue; const l = (7.5 + r() * 5.5) * (1 - 0.45 * y / dai), a = b * (0.55 + r() * 0.8), px = X(y), q = 0.72 + r() * 0.5;
      g.save(); g.translate(px, y); g.rotate(-a); g.fillStyle = `rgb(${Math.round(72 * q)},${Math.round(98 * q)},${Math.round(38 * q)})`; g.beginPath(); g.ellipse(0, l * 0.62, l * 0.30, l * 0.62, 0, 0, TAU); g.fill(); g.restore(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

export function createDaoBay({ high = true, a2c = false } = {}) {
  const group = new THREE.Group(); group.name = 'qh-daobay';
  const mat = new THREE.MeshStandardMaterial({ color: '#8f887c', roughness: 0.96, metalness: 0 }); mat.name = 'qh_dao_da'; mat.defines.QH_ROCK = '';
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRe; varying vec3 vRe;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRe = aRe;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRe;')
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
{ // tầng đá sáng tối xen nhau, hốc tối, rêu quanh vành
  diffuseColor.rgb *= mix( 1.40, 2.35, smoothstep( 110.0, 420.0, length( vViewPosition ) ) ) * mix( 0.80, 1.16, vRe.z ) * vRe.x * mix( vec3( 1.05, 1.0, 0.93 ), vec3( 0.95, 0.98, 1.02 ), vRe.z );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.070, 0.092, 0.034 ), clamp( vRe.y * 1.1, 0.0, 0.85 ) );
}`);
  };
  mat.customProgramCacheKey = () => 'qh-daobay-3|qh1';
  const nT = high ? 132 : 72, nR = high ? 46 : 24, G = [null, null, null, null], viec = SKY_DISTRICT.map((s, i) => ({ s, k: i === 0 ? 3 : (i - 1) % 3, xoay: i === 0 ? 0 : (i * 2.399) % TAU }));
  let n = 0, leo = null; 
  const doiLeo = () => { // dây leo: treo sát mép vành, mặt hướng ra ngoài, lệch ngẫu nhiên
    const tex = anhDay(), g = new THREE.PlaneGeometry(1, 1, 1, 3).translate(0, -0.5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * Math.sin(-p.getY(i) * 2.6)); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide, alphaTest: a2c ? 0.12 : 0.34, alphaToCoverage: a2c }); m.name = 'qh_dao_leo';
    const M = []; const o = new THREE.Object3D();
    for (const v of viec) {
      const R = v.s.r, sl = Math.round((high ? 62 : 26) * Math.sqrt(R / 90)), se = DANG[v.k].seed;
      for (let i = 0; i < sl; i++) { const th = (i + bam(i, 21, se + v.s.x) * 0.9) / sl * TAU; if (gn(Math.cos(th) * 3, Math.sin(th) * 3, se + 51) < -0.25) continue; // chừa quãng trống
        const r = (vanh(th, se) - 0.004) * R, a = th + v.xoay, k = bam(i, 22, se); o.position.set(v.s.x + Math.cos(a) * r, SKY_Y - R * (0.030 + 0.05 * bam(i, 23, se)), v.s.z + Math.sin(a) * r); o.rotation.set(0, Math.PI / 2 - a + (bam(i, 24, se) - 0.5) * 0.9, 0); const h = 7 + 19 * k * k + R * 0.03; o.scale.set(h * (0.34 + 0.2 * bam(i, 25, se)), h, h * 0.5); o.updateMatrix(); M.push(o.matrix.clone()); }
    }
    leo = new THREE.InstancedMesh(g, m, M.length); M.forEach((q, i) => leo.setMatrixAt(i, q)); leo.instanceMatrix.needsUpdate = true; leo.name = 'dao:leo'; leo.frustumCulled = false; leo.castShadow = leo.receiveShadow = false; group.add(leo);
  };
  function step() { // mỗi khung dựng một phần
    if (n > viec.length) return false; if (n === viec.length) { doiLeo(); n++; return true; }
    const v = viec[n++]; G[v.k] ||= dungRe({ ...DANG[v.k], nT: v.k === 3 ? Math.round(nT * 1.35) : nT, nR: v.k === 3 ? Math.round(nR * 1.3) : nR });
    const m = new THREE.Mesh(G[v.k], mat); m.position.set(v.s.x, SKY_Y, v.s.z); m.rotation.y = -v.xoay; const f = v.s.r + (v.k === 3 ? 0 : v.s.r > 100 ? 2 : 1.5); m.scale.set(f, f, f); m.name = `dao:re:${v.s.id}`; m.castShadow = false; m.receiveShadow = false; m.updateMatrixWorld(true); m.matrixAutoUpdate = false; group.add(m); return true;
  }
  return { group, step, get done() { return n > viec.length; }, tris: () => group.children.reduce((a, m) => a + m.geometry.index.count / 3 * (m.isInstancedMesh ? m.count : 1), 0) };
}
