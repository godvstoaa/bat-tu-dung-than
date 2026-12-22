// ============================================================================
//  QUANG HỌC › VƯỜN — ruộng lúa và luống cây thuốc dựng TỪNG LÁ (thay hình nón cắm trên sọc màu)
//
//  · luống đất: lưới vồng theo hàng, rãnh sâu ~14 cm, mép vỡ không đều
//  · vườn thuốc: 4 loài trồng xen theo hàng — nhân sâm (lá kép chân vịt, chùm quả đỏ), cúc hoa vàng, đan sâm (bông tím đứng), ngải cứu
//  · ruộng lúa: khóm lúa cong theo gió đứng trong lớp nước mỏng; mùa đông là ruộng cải xanh
//  Mỗi loài một InstancedMesh; số cây có trần nên ruộng lớn thì thưa ra chứ không phình tam giác.
// ============================================================================
import * as THREE from 'three';
import { WIND } from '../fx-foliage.js';
import { seasonOf } from '../season.js';
import { waterMaterial } from '../water3d.js';

const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const vuonStats = { beds: 0, plants: 0, tris: 0 };

// ---- bút vẽ cây: gom đỉnh + màu tuyến tính
class Pen {
  constructor(seed) { this.p = []; this.n = []; this.c = []; this.i = []; this.r = rng(seed); }
  v(x, y, z, nx, ny, nz, c, k = 1) { this.p.push(x, y, z); const l = Math.hypot(nx, ny, nz) || 1; this.n.push(nx / l, ny / l, nz / l); this.c.push(c[0] * k, c[1] * k, c[2] * k); return this.p.length / 3 - 1; }
  /** lá: gốc (x,y,z), hướng yaw, ngẩng `up` (rad), dài L, rộng W, cong xuống `droop`, seg đốt, màu gốc / ngọn */
  leaf(x, y, z, yaw, up, L, W, droop, seg, c0, c1, fold = 0.25) {
    const dx = Math.cos(yaw), dz = Math.sin(yaw), sx = -dz, sz = dx; let px = x, py = y, pz = z, a = up, prev = null; const st = L / seg;
    for (let s = 0; s <= seg; s++) {
      const t = s / seg, w = W * Math.sin(Math.PI * Math.min(1, 0.10 + t * 0.90)) ** 0.8 * (t === 1 ? 0 : 1), k = 0.62 + 0.38 * t, c = c0.map((v, q) => v + (c1[q] - v) * t), ca = Math.cos(a), sa = Math.sin(a), nx = -dx * sa, ny = ca, nz = -dz * sa;
      const row = t === 1 ? [this.v(px, py, pz, nx, ny + 0.4, nz, c, k)] : [this.v(px + sx * w, py + w * fold, pz + sz * w, nx - sx * 0.5, ny + 0.4, nz - sz * 0.5, c, k), this.v(px, py, pz, nx, ny + 0.4, nz, c, k * 1.18), this.v(px - sx * w, py + w * fold, pz - sz * w, nx + sx * 0.5, ny + 0.4, nz + sz * 0.5, c, k)];
      if (prev) { if (row.length === 1) this.i.push(prev[0], row[0], prev[1], prev[1], row[0], prev[2]); else this.i.push(prev[0], row[0], prev[1], prev[1], row[0], row[1], prev[1], row[1], prev[2], prev[2], row[1], row[2]); }
      prev = row; px += dx * ca * st; py += sa * st; pz += dz * ca * st; a -= droop / seg;
    }
  }
  stem(x0, y0, z0, x1, y1, z1, w, c) { for (const q of [0, Math.PI / 2]) { const sx = Math.cos(q) * w, sz = Math.sin(q) * w, a = this.v(x0 - sx, y0, z0 - sz, -sz, 0.3, sx, c, 0.6), b = this.v(x0 + sx, y0, z0 + sz, -sz, 0.3, sx, c, 0.6), d = this.v(x1, y1, z1, -sz, 0.3, sx, c); this.i.push(a, b, d); } }
  ball(x, y, z, r, c) { const o = this.p.length / 3; for (const [a, b, d] of [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0]]) this.v(x + a * r, y + b * r, z + d * r, a, b + 0.2, d, c, b < 0 ? 0.6 : 1); for (let k = 0; k < 4; k++) { const a = 1 + k, b = 1 + (k + 1) % 4; this.i.push(o, o + b, o + a, o + 5, o + a, o + b); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
const G0 = [0.030, 0.062, 0.018], G1 = [0.092, 0.165, 0.040], T = Math.PI * 2;
const PLANT = {
  sam(P) { const r = P.r; for (let s = 0; s < 4; s++) { const a = s / 4 * T + r(), h = 0.26 + r() * 0.10, x = Math.cos(a) * 0.10, z = Math.sin(a) * 0.10; P.stem(0, 0, 0, x, h, z, 0.006, [0.10, 0.075, 0.03]); for (let k = 0; k < 5; k++) P.leaf(x, h, z, a + (k - 2) * 0.62, 0.35 - Math.abs(k - 2) * 0.1, 0.15 - Math.abs(k - 2) * 0.022, 0.032, 0.9, 3, G0, G1); } P.stem(0, 0, 0, 0.01, 0.46, 0, 0.005, [0.11, 0.10, 0.03]); for (let k = 0; k < 7; k++) { const a = k * 2.4, q = k < 1 ? 0 : 0.022; P.ball(0.01 + Math.cos(a) * q, 0.47 + (k % 3) * 0.014, Math.sin(a) * q, 0.013, [0.50, 0.022, 0.012]); } },
  cuc(P) { const r = P.r; for (let k = 0; k < 16; k++) { const a = r() * T, h = 0.05 + r() * 0.24, q = 0.04 + r() * 0.05; P.leaf(Math.cos(a) * q, h, Math.sin(a) * q, a, 0.5, 0.10 + r() * 0.05, 0.026, 0.9, 2, G0, [0.080, 0.130, 0.050]); } for (let s = 0; s < 6; s++) { const a = s / 6 * T + r() * 0.6, q = 0.05 + r() * 0.12, h = 0.33 + r() * 0.12, x = Math.cos(a) * q, z = Math.sin(a) * q; P.stem(x * 0.3, 0, z * 0.3, x, h, z, 0.004, G0); for (let k = 0; k < 8; k++) P.leaf(x, h, z, k / 8 * T, 0.45, 0.042, 0.010, 0.5, 1, [0.66, 0.36, 0.014], [0.80, 0.52, 0.030], 0.1); P.ball(x, h + 0.008, z, 0.011, [0.42, 0.20, 0.010]); } },
  dan(P) { const r = P.r; for (let k = 0; k < 10; k++) { const a = k / 10 * T + r() * 0.4; P.leaf(Math.cos(a) * 0.02, 0.02 + r() * 0.05, Math.sin(a) * 0.02, a, 0.55, 0.16 + r() * 0.05, 0.034, 1.0, 2, G0, [0.075, 0.120, 0.045]); } for (let s = 0; s < 5; s++) { const a = s * 2.4, q = 0.03 + r() * 0.06, h = 0.40 + r() * 0.16, x = Math.cos(a) * q * 1.6, z = Math.sin(a) * q * 1.6; P.stem(x * 0.4, 0, z * 0.4, x, h, z, 0.004, [0.07, 0.06, 0.06]); for (let k = 0; k < 9; k++) { const y = h * (0.52 + 0.5 * k / 9), b = k * 2.1; P.leaf(x, y, z, b, 0.55, 0.034 * (1.15 - k / 12), 0.011, 0.4, 1, [0.115, 0.045, 0.235], [0.275, 0.145, 0.480], 0.1); } } },
  ngai(P) { const r = P.r; for (let s = 0; s < 5; s++) { const a = s / 5 * T + r(), q = 0.05 + r() * 0.05, h = 0.32 + r() * 0.16, x = Math.cos(a) * q, z = Math.sin(a) * q; P.stem(x * 0.4, 0, z * 0.4, x, h, z, 0.005, [0.09, 0.08, 0.04]); for (let k = 0; k < 7; k++) { const y = h * (0.22 + 0.78 * k / 7), b = k * 2.4 + s; P.leaf(x * (0.4 + 0.6 * y / h), y, z * (0.4 + 0.6 * y / h), b, 0.5, 0.12 * (1.2 - y / h * 0.6), 0.024, 0.9, 2, [0.040, 0.066, 0.034], [0.125, 0.170, 0.095]); } } },
  lua(P) { const r = P.r; for (let k = 0; k < 11; k++) { const a = r() * T, q = r() * 0.035, dry = r() < 0.18; P.leaf(Math.cos(a) * q, 0, Math.sin(a) * q, a, 1.36 - r() * 0.25, 0.42 + r() * 0.22, 0.0075, 0.9 + r() * 0.7, 3, [0.045, 0.082, 0.022], dry ? [0.300, 0.230, 0.070] : [0.135, 0.205, 0.045], 0.5); } },
  cai(P) { const r = P.r; for (let k = 0; k < 13; k++) { const a = k * 2.39996, o = k / 13, L = 0.20 - o * 0.10; P.leaf(Math.cos(a) * 0.012, 0.01, Math.sin(a) * 0.012, a, 0.45 + o * 0.85, L + r() * 0.03, 0.072 - o * 0.03, 0.9 - o * 1.1, 3, [0.300, 0.340, 0.200], o > 0.6 ? [0.175, 0.250, 0.060] : [0.055, 0.115, 0.030], 0.35); } },
};
const GEO = new Map(); const geoOf = (k, v) => { const id = `${k}${v}`; if (!GEO.has(id)) { const P = new Pen(311 + v * 97 + k.length * 13 + k.charCodeAt(0)); PLANT[k](P); GEO.set(id, P.geo()); } return GEO.get(id); };

let MAT = null, SOIL = null;
function plantMat() {
  if (MAT) return MAT; const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide, envMapIntensity: 0.8 }); m.name = 'qh-vuon'; m.defines.QH_LEAF = '';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, WIND);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uGust; uniform vec2 uDir;').replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
#ifdef USE_INSTANCING
  { vec2 o = instanceMatrix[ 3 ].xz; float h = position.y * position.y, w = sin( uT * 1.6 + dot( o, vec2( 0.31, 0.23 ) ) ) * 0.5 + 0.5 + 0.35 * sin( uT * 4.3 + o.x * 2.1 + position.x * 9.0 ); mat3 r = mat3( instanceMatrix ); vec2 d = vec2( dot( uDir, r[ 0 ].xz ), dot( uDir, r[ 2 ].xz ) ) / max( length( r[ 0 ] ), 1e-3 ); transformed.xz += d * w * h * 0.42 * uGust; }
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n#ifdef QH_LIGHT\n gQhLeaf = 0.45; gQhLeafT = vec3( 1.10, 1.16, 0.55 );\n#endif').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;');
  };
  return (MAT = m);
}
const soilMat = () => SOIL || (SOIL = Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }), { name: 'qh-dat-vuon' }));

/** Luống + cây cho mảnh ruộng w × d (m), gốc ở giữa, mặt đất y = 0. Trả THREE.Group. */
export function bed({ w, d, herb = false, seed = 1, lite = false }) {
  const g = new THREE.Group(), r = rng(seed * 7919 + 17), winter = seasonOf() === 'dong', wet = !herb && !winter, W = w - 0.7, D = d - 0.7; g.name = 'vuon';
  // --- đất vồng luống
  const row = wet ? 0.30 : 0.85, NR = Math.max(1, Math.floor(D / row)), sub = wet ? 0.5 : 7, nx = Math.max(6, Math.min(90, Math.round(W / 0.55))), nz = wet ? Math.max(6, Math.round(D / 0.6)) : NR * sub, pos = [], col = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = (i / nx - 0.5) * W, z = (j / nz - 0.5) * D, ph = ((z + D / 2) / row) % 1, hill = wet ? 0 : Math.pow(Math.sin(ph * Math.PI), 0.7), n = r() - 0.5, edge = Math.min(1, Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z)) / 0.25);
    pos.push(x + n * 0.05, (wet ? 0.012 + n * 0.02 : 0.015 + hill * 0.135 + n * 0.035) * edge + 0.01, z + (r() - 0.5) * 0.05); const k = (0.62 + hill * 0.42 + n * 0.30) * (wet ? 0.55 : 1); col.push(0.125 * k, 0.082 * k, 0.050 * k);
    if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sg.setIndex(idx); sg.computeVertexNormals();
  const soil = new THREE.Mesh(sg, soilMat()); soil.receiveShadow = true; g.add(soil);
  if (wet) { const wg = new THREE.PlaneGeometry(W - 0.2, D - 0.2, Math.max(2, Math.round(W / 2)), Math.max(2, Math.round(D / 2))); wg.rotateX(-Math.PI / 2); const wm = new THREE.Mesh(wg, waterMaterial({ kind: 'pond', color: '#4a4633', tile: 0.4 })); wm.position.y = 0.055; wm.receiveShadow = true; wm.userData.dynamic = true; g.add(wm); }
  // --- cây: hàng theo z, cây theo x
  const cap = lite ? 420 : 1700; let step = wet ? 0.27 : herb ? 0.46 : 0.44; while (NR * (W / step) > cap) step *= 1.12;
  const kinds = herb ? ['sam', 'cuc', 'dan', 'ngai'] : [winter ? 'cai' : 'lua'], put = new Map(), V = 3;
  for (let j = 0; j < NR; j++) { const z = -D / 2 + (j + 0.5) * row, k = kinds[Math.floor(j / 2) % kinds.length], n = Math.floor((W - 0.5) / step); for (let i = 0; i < n; i++) { if (r() < (wet ? 0.03 : 0.07)) continue; const id = `${k}|${Math.floor(r() * V)}`; if (!put.has(id)) put.set(id, []); put.get(id).push([-W / 2 + 0.35 + (i + 0.5) * step + (r() - 0.5) * step * 0.35, wet ? 0.01 : 0.125, z + (r() - 0.5) * row * 0.18, r() * T, 0.78 + r() * 0.42]); } }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  for (const [id, a] of put) { const [k, v] = id.split('|'), geo = geoOf(k, +v), im = new THREE.InstancedMesh(geo, plantMat(), a.length), s0 = k === 'lua' ? 1 : k === 'cai' ? 1.25 : 1.1; a.forEach((q, i) => { im.setMatrixAt(i, M.compose(P.set(q[0], q[1], q[2]), Q.setFromAxisAngle(UP, q[3]), S.setScalar(q[4] * s0))); const t = 0.86 + ((i * 0.618) % 1) * 0.28; im.setColorAt(i, C.setRGB(t * (0.96 + ((i * 0.37) % 1) * 0.1), t, t * 0.94)); }); im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.name = `vuon:${id}`; g.add(im); vuonStats.plants += a.length; vuonStats.tris += a.length * geo.index.count / 3; }
  vuonStats.beds++; return g;
}
