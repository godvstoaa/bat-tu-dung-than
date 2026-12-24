// ============================================================================
//  QUANG HỌC › ĐÁ (2/2) — cột đá kiểu Trương Gia Giới quanh ba khối núi ngoài thành, khối đá nứt trên mọi sườn dốc gần người chơi. 0 byte tải.
//
//  Vì sao: địa hình là một hàm cao độ. Hai ngọn «peak» san phẳng chóp để đặt cung điện nên từ trong thành nhìn ra là hai gốc cây cụt; sườn
//  dốc chỉ là mặt lưới nghiêng quệt vân đá. Hàm cao độ là luật chơi (đi, leo, đứng) nên giữ nguyên, đá thật được đặt THÊM ở nơi dốc quá 42°,
//  chỗ người chơi vốn không leo được.
//   · cột: mỗi cụm 6–8 phiến chữ nhật dựng đứng cắt theo hai bộ khe gần vuông góc, chung 12 mặt lớp (lớp mềm thụt vào thành gờ), lên cao mất
//     dần từng khối thành bậc. Đỉnh và bậc có thông (Mộc). Cột lớn chặn được người đang bay (addSolid3). Bản đầu là cột tròn 6–9 cạnh: nhìn như ống khói → bỏ.
//   · khối: đa diện cắt bởi hai bộ khe đứng gần vuông góc + mặt lớp + bảy mặt lẻ, cạnh bo nhẹ; mỗi cụm 4–5 khối xếp theo sườn
//  Hai bậc chi tiết, xếp lại khi người chơi đi 20 m. Ô 64 m sinh dần, mỗi khung tối đa ~1,5 ms.
// ============================================================================
import * as THREE from 'three';
import * as T from '../terrain.js';
import { addSolid3, platformTop, blockedByBuilding } from '../obstacles.js';
import { makeShadowOnly } from '../assets.js';
import { mocPlant } from './moc.js';
import { TAU, bam } from './nhieu.js';
import { dungCot, dungKhoi, chonCot, chonKhoi, chonRung, O_, SO_DANG } from './dahinh.js';

export const daStats = { cot: 0, thong: 0, rung: 0, mom: 0, khoi: 0, o: 0, gan: 0, xa: 0, tris: 0, xep: 0 };
export function createDa({ scene, tier = 3 }) {
  const root = new THREE.Group(); root.name = 'qh-da'; root.userData.noCollide = true; scene.add(root);
  const mat = new THREE.MeshStandardMaterial({ color: '#8d867a', roughness: 0.95, metalness: 0 }); mat.name = 'qh_da_voi'; mat.defines.QH_ROCK = '';
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aDa; attribute vec4 aDat; varying vec3 vDa; varying float vChan;').replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
vDa = aDa;
#ifdef USE_INSTANCING
{ vec3 p = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz, c = ( modelMatrix * instanceMatrix[ 3 ] ).xyz; vChan = ( p.y - aDat.x - dot( aDat.yz, p.xz - c.xz ) ) / aDat.w; } // cao trên mặt đất dưới chân (mặt phẳng tiếp xúc của từng khối), tính theo bề dày dải hoà
#else
 vChan = 1.0;
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDa; varying float vChan;').replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
{ // sa thạch: tầng sáng tối chạy suốt cụm, khe giữa hai phiến và mép dưới gờ tối, chân lẫn đất, mặt bậc phủ rêu cỏ. Nhân SAU vân đá (surface.js › gQhDaM) nên ở xa vẫn còn
  float xa = smoothstep( 110.0, 420.0, length( vViewPosition ) ), len = normalize( normal * mat3( viewMatrix ) ).y;
  gQhDaM = mix( 0.84, 1.75, xa ) * mix( 0.74, 1.20, vDa.z ) * mix( vDa.x, vDa.x * vDa.x, 0.5 ) * mix( vec3( 1.20, 1.0, 0.76 ), vec3( 1.02, 1.0, 0.92 ), fract( vDa.z * 7.3 ) );
  gQhDaM = mix( gQhDaM, vec3( 0.42, 0.62, 0.22 ) * mix( 1.0, 1.5, xa ), smoothstep( 0.55, 0.80, len ) * 0.85 );
  gQhChan = vec4( mix( vec3( 0.088, 0.078, 0.052 ), vec3( 0.058, 0.078, 0.028 ), smoothstep( 0.35, 0.65, qhN4( ( cameraPosition - vViewPosition * mat3( viewMatrix ) ) * 0.09 ).r ) ), 0.92 * ( 1.0 - smoothstep( 0.0, 1.0, vChan + ( qhN4( ( cameraPosition - vViewPosition * mat3( viewMatrix ) ) * 0.31 ).b - 0.5 ) * 0.5 ) ) ); // chân lẫn vào đất, cỏ quanh nó
}`);
  };
  mat.customProgramCacheKey = () => 'qh-da-4|qh1';
  const KHUON = SO_DANG * 2 + 6, G = { c: [], k: [] }, IM = new Map(); let cots = null, viec = 0, thong = null; const rung = [];
  const xaKhoi = tier >= 3 ? 620 : tier === 2 ? 400 : 200, ganKhoi = tier >= 3 ? 110 : 60, ganCot = tier >= 3 ? 480 : tier === 2 ? 260 : 0;
  const im = (key, geo, need, bong = false) => { let m = IM.get(key); if (m && m.instanceMatrix.count >= need) return m; const cap = Math.max(16, Math.ceil(need * 1.5)); if (m) { root.remove(m); m.dispose(); } const g2 = new THREE.BufferGeometry(); for (const k in geo.attributes) g2.setAttribute(k, geo.attributes[k]); g2.setIndex(geo.index); g2.boundingSphere = geo.boundingSphere; g2.setAttribute('aDat', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage)); m = new THREE.InstancedMesh(g2, mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.name = `da:${key}`; m.userData.noCollide = true; m.castShadow = false; m.receiveShadow = !bong; m.matrixAutoUpdate = false; if (bong) makeShadowOnly(m); IM.set(key, m); root.add(m); return m; };
  const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3();
  const mt = (it) => { // ma trận của một khối: ngả theo sườn 35 %
    N.set(it.nx * 0.35, 1, it.nz * 0.35).normalize(); Q.setFromUnitVectors(Y, N).multiply(Q2.setFromAxisAngle(Y, it.yaw)); const c = it.c; return M.compose(V.set(it.x, it.y, it.z), Q, S.set(c * (0.9 + 0.3 * it.k), c * (0.85 + 0.35 * bam((it.k * 999) | 0, 3, 7)), c)).toArray(new Float32Array(16)); };
  const O = new Map(), cho = []; let lx = 1e9, lz = 1e9, bn = true;
  const loai = (x, z) => T.cityOctDist(x, z) < 24 || Math.hypot(x, z) > T.EDGE - 60 || platformTop(x, z) != null || blockedByBuilding(x, z);
  /** dựng dần: khuôn → cột → thông. Trả false khi hết. */
  function step() {
    if (viec < SO_DANG * 2) { const k = viec % SO_DANG, g = viec < SO_DANG; G.c[viec] = dungCot(401 + k * 91, g && tier >= 2); viec++; return true; }
    if (viec < KHUON) { const i = viec - SO_DANG * 2; G.k[i] = dungKhoi(i % 3, i < 3 && tier >= 2); viec++; return true; }
    if (viec === KHUON) { viec++; cots = chonCot(tier >= 2 ? 1 : 0.6); daStats.cot = cots.length; for (const c of cots) { c.m = M.compose(V.set(c.x, c.y0, c.z), Q.setFromAxisAngle(Y, c.yaw), S.set(c.R, c.H, c.R)).toArray(new Float32Array(16)); c.dat = [c.h, c.gx, c.gz, Math.max(5, c.R * 0.75)]; if (c.R > 11) addSolid3(c.x, c.z, c.R * 0.70, c.R * 0.70, -c.yaw, c.y0, c.y0 + c.H * 0.98); } bn = true; return true; }
    if (viec === KHUON + 1) { viec++; if (tier < 2) return true; const L = []; // thông trên đỉnh và trên bậc đá, đúng chỗ khối đá đã rơi
      cots.forEach((c, i) => { const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw); G.c[c.v].userData.bac.forEach((q, k) => { const r = q.r * c.R; if (r < (q.dinh ? 2.2 : 2.0) || bam(i, 90 + k, 5) > (q.dinh ? 0.72 : 0.50)) return; const n = q.dinh && r > 5 ? 2 : 1; for (let e = 0; e < n; e++) { const b = bam(i * 31 + k, 85 + e, 3), a = bam(i * 31 + k, 81 + e, 3) * TAU, d = n > 1 ? r * 0.55 : r * 0.15, x = q.x * c.R + Math.cos(a) * d, z = q.z * c.R + Math.sin(a) * d, t = 0.86 + 0.2 * b; L.push({ kind: 'kuromatsu', x: c.x + cy * x + sy * z, y: c.y0 + q.y * c.H - 0.1, z: c.z - sy * x + cy * z, r: b, h: Math.min(q.dinh ? 14 : 8, 3.2 + r * 1.1 + 3.5 * b), w: 0.8, kw: 1, lean: (q.dinh ? 0.10 : 0.34) * (b - 0.5), yaw: a * 3, tint: [t * 0.96, t, t * 0.92] }); } }); }); daStats.thong = L.length; thong = mocPlant(root, L); return true; }
    if (viec < KHUON + 5) { const L = tier >= 2 ? chonRung(viec - KHUON - 2, cots, tier >= 3 ? 1 : 0.6) : null; viec++; if (L) { daStats.rung += L.length; rung.push(mocPlant(root, L)); } return true; }
    return false;
  }
  function xep(px, pz, py) {
    const D = new Map(), day = (k, m) => { let a = D.get(k); if (!a) D.set(k, (a = [])); a.push(m); }; daStats.gan = daStats.xa = daStats.khoi = daStats.mom = 0; daStats.xep++;
    for (const c of cots || []) { const d = Math.hypot(c.x - px, c.z - pz) - c.R, g = d < Math.min(ganCot, c.R * 14); day(`c${g ? c.v : c.v + SO_DANG}`, c); daStats[g ? 'gan' : 'xa']++; if (d < 70) day(`bc${c.v + SO_DANG}`, c); }
    const n = Math.ceil(xaKhoi / O_), cx = Math.floor(px / O_), cz = Math.floor(pz / O_), al = Math.max(0, py - T.heightAt(px, pz));
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { if (Math.hypot(i, j) * O_ > xaKhoi + 45) continue; const L = O.get((cx + i) * 4096 + cz + j); if (!L) continue; for (const it of L) { const d = Math.hypot(it.x - px, it.z - pz, al); if (it.dinh) { if (d > xaKhoi) continue; day(`c${d < it.R * 16 && tier >= 2 ? it.v : it.v + SO_DANG}`, it); daStats.mom++; if (d < 60) day(`bc${it.v + SO_DANG}`, it); continue; } if (d > xaKhoi || (d > 260 && it.c < 2.4)) continue; const g = d < ganKhoi; day(`k${g ? it.v : it.v + 3}`, it); daStats.khoi++; if (d < 60) day(`bk${it.v + 3}`, it); } }
    daStats.tris = 0; for (const m of IM.values()) m.count = 0;
    for (const [k, a] of D) { const bong = k[0] === 'b', q = bong ? k.slice(1) : k, m = im(k, G[q[0]][+q.slice(1)], a.length, bong); const D4 = m.geometry.attributes.aDat; a.forEach((x, i) => { m.instanceMatrix.array.set(x.m, i * 16); D4.array.set(x.dat, i * 4); }); m.count = a.length; m.instanceMatrix.needsUpdate = D4.needsUpdate = true; if (!bong) daStats.tris += a.length * m.geometry.attributes.position.count / 3; }
    for (const m of IM.values()) m.visible = m.count > 0;
  }
  return {
    root, step, mat, get done() { return viec >= KHUON + 5; }, stats: daStats,
    update(px, pz, py, hien) {
      root.visible = hien; if (!hien || !cots) return;
      const d = Math.hypot(px - lx, pz - lz);
      if (d > 20 || bn) { // ô mới vào tầm: xếp hàng, gần trước
        if (d > 20) { lx = px; lz = pz; cho.length = 0; const n = Math.ceil(xaKhoi / O_), cx = Math.floor(px / O_), cz = Math.floor(pz / O_); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const r = Math.hypot(i, j); if (r * O_ > xaKhoi + 45) continue; const k = (cx + i) * 4096 + cz + j; if (!O.has(k)) cho.push([r, cx + i, cz + j, k]); } cho.sort((a, b) => b[0] - a[0]); if (O.size > 1400) O.clear(); }
        bn = false; xep(px, pz, py);
      }
      if (cho.length) { const t0 = performance.now(); while (cho.length && performance.now() - t0 < 1.5) { const [, cx, cz, k] = cho.pop(); if (O.has(k)) continue; const L = chonKhoi(cx, cz, loai); for (const it of L) { it.m = it.dinh ? M.compose(V.set(it.x, it.y0, it.z), Q.setFromAxisAngle(Y, it.yaw), S.set(it.R, it.H, it.R)).toArray(new Float32Array(16)) : mt(it); it.dat = [it.h, it.gx, it.gz, it.dinh ? it.R * 0.5 : it.c * 0.55]; } O.set(k, L); } daStats.o = O.size; if (!cho.length || cho.length % 40 === 0) bn = true; }
    },
  };
}
