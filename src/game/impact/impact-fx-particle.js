// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact-fx-particle.js · POOL HẠT (1 InstancedMesh ≤ 96 hạt = 1 lệnh vẽ, 2 tam giác / hạt).
//  Một pool cho mọi loại hạt, chọn hình bằng ô atlas (aCell) + bảng tham số theo loại:
//   puff (bụi: tròn mềm, nở ra) · drop (giọt nước: trọng lực, chết khi chạm mặt nước) · spark (tia lửa) ·
//   sheet (tờ vương miện nước dựng đứng) · foam (vệt bọt nằm trên mặt nước) · grain (hạt cát / tuyết) · ring (vòng sóng lan).
//  Trạng thái nằm ngay trong mảng thuộc tính (aPos / aPrm / aCol) — update() không cấp phát.
//  Màu nhân với sáng cảnh (uLight) nên bụi ban đêm tối theo; sương như mọi vật liệu khác.
// ============================================================================
import * as THREE from 'three';
import { paintParticleAtlas, PCOLS, P_PUFF, P_DROP, P_SPARK, P_SHEET, P_FOAM, P_GRAIN, P_RING } from './impact-standin.js';
import { srgb2lin } from './impact-fx-decal.js';

//            trọng lực  kéo   nở   bao   ô
const TYPE = {  //          m/s²  1/s   /s   (0 nở thẳng · 1 phồng rồi xẹp)
  puff:  { g: -0.35, drag: 2.4, grow: 1.5, env: 0, cell: P_PUFF, fade: 1.4 },
  drop:  { g: 13.0, drag: 0.5, grow: 0, env: 0, cell: P_DROP, fade: 0.35 },
  spark: { g: 17.0, drag: 0.4, grow: 0, env: 0, cell: P_SPARK, fade: 0.6 },
  sheet: { g: 15.0, drag: 0.3, grow: 0, env: 1, cell: P_SHEET, fade: 1.0, mode: 1 },
  foam:  { g: 0, drag: 0, grow: 1.1, env: 0, cell: P_FOAM, fade: 0.7, mode: 3 },
  grain: { g: 15.0, drag: 0.8, grow: 0, env: 0, cell: P_GRAIN, fade: 0.5 },
  ring:  { g: 0, drag: 0, grow: 3.2, env: 0, cell: P_RING, fade: 1.0, mode: 3 },
};
export const PUFF = 0, DROP = 1, SPARK = 2, SHEET = 3, FOAM = 4, GRAIN = 5, RING = 6;
const LIST = ['puff', 'drop', 'spark', 'sheet', 'foam', 'grain', 'ring'];

const VERT = `
attribute vec3 aPos; attribute vec4 aPrm; attribute vec4 aCol; attribute float aCell;
uniform vec3 uRight; uniform vec3 uUp; uniform float uCell;
varying vec2 vUv; varying vec4 vCol; varying float vFogDepth;
void main() {
	float mode = aPrm.w, c = cos(aPrm.z), s = sin(aPrm.z);
	vec2 cr = vec2(position.x * c - position.y * s, position.x * s + position.y * c);
	vec3 right = uRight, up = uUp;                                                      // 0: billboard quay về camera
	if (mode > 2.5) { right = vec3(c, 0.0, -s); up = vec3(s, 0.0, c); cr = position.xy; }              // 3: nằm trên mặt nước
	else if (mode > 0.5) { right = vec3(c, 0.0, -s); up = vec3(0.0, 1.0, 0.0); cr.x = position.x; }    // 1: tờ dựng đứng hướng ra ngoài
	float h = aPrm.x * aPrm.y;
	vec3 wp = aPos + right * (cr.x * aPrm.x) + up * ((mode > 0.5 && mode < 1.5 ? cr.y + 1.0 : cr.y) * h);
	vUv = vec2((aCell + uv.x) * uCell, uv.y); vCol = aCol;
	vec4 mv = modelViewMatrix * vec4(wp, 1.0);
	vFogDepth = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
uniform sampler2D uMap; uniform vec3 uLight; uniform vec3 fogColor; uniform float fogDensity;
varying vec2 vUv; varying vec4 vCol; varying float vFogDepth;
void main() {
	vec4 t = texture2D(uMap, vUv);
	float a = vCol.a * t.a;
	if (a < 0.004) discard;
	gl_FragColor = vec4(vCol.rgb * uLight * t.rgb, a);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#ifdef USE_FOG
	float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
	gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
	#endif
}`;

/** Pool hạt. N = 0 → tắt hẳn (không tạo mesh). */
export function createParticles(scene, camera, N = 96) {
  if (!(N > 0)) return { mesh: null, alive: 0, peak: 0, calls: 0, tris: 0, bytes: 0, spawn() {}, update() {}, setLight() {}, dispose() {} };
  const atlas = paintParticleAtlas(64);
  const tex = new THREE.DataTexture(atlas.data, atlas.w, atlas.h, THREE.RGBAFormat);
  tex.flipY = true; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const A = {
    aPos: new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3), aPrm: new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4),
    aCol: new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), aCell: new THREE.InstancedBufferAttribute(new Float32Array(N), 1),
  };
  for (const k in A) geo.setAttribute(k, A[k]);
  geo.instanceCount = N;
  const U = { uMap: { value: tex }, uCell: { value: 1 / PCOLS }, uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uLight: { value: new THREE.Vector3(1, 1, 1) }, fogColor: { value: new THREE.Color(0xd8cbb0) }, fogDensity: { value: 0.00085 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.visible = false;
  scene.add(mesh);

  const ty = new Int8Array(N).fill(-1), vel = new Float32Array(N * 3), rv = new Float32Array(N), age = new Float32Array(N), life = new Float32Array(N), fin = new Float32Array(N);
  const grav = new Float32Array(N), drag = new Float32Array(N), grow = new Float32Array(N), env = new Uint8Array(N), fpow = new Float32Array(N), base = new Float32Array(N), baseA = new Float32Array(N), floor = new Float32Array(N);
  const P = A.aPos.array, PR = A.aPrm.array, C = A.aCol.array, CE = A.aCell.array;
  let alive = 0, peak = 0, cur = 0, top = -1, warm = 4;

  /**
   * Sinh một hạt. t: PUFF… · (x, y, z) + vận tốc · size (bán kính, m) · asp: tỉ lệ cao / rộng · rot / rv: góc + tốc quay
   * · cr, cg, cb: màu sRGB 0–1 · a: alpha đỉnh · lifeS · floorY (chạm thì biến mất) · fadeIn (s).
   */
  function spawn(t, x, y, z, vx, vy, vz, size, asp, rot, rvv, cr, cg, cb, a, lifeS, floorY = -1e9, fadeIn = 0.05) {
    let i = -1;
    for (let k = 0; k < N; k++) { const c = (cur + k) % N; if (ty[c] < 0) { i = c; break; } }
    if (i < 0) i = cur; else cur = (i + 1) % N;
    const T = TYPE[LIST[t]], i3 = i * 3, i4 = i * 4;
    if (ty[i] < 0) alive++;
    ty[i] = t; P[i3] = x; P[i3 + 1] = y; P[i3 + 2] = z; vel[i3] = vx; vel[i3 + 1] = vy; vel[i3 + 2] = vz;
    PR[i4] = size; PR[i4 + 1] = asp; PR[i4 + 2] = rot; PR[i4 + 3] = T.mode || 0;
    C[i4] = srgb2lin(cr); C[i4 + 1] = srgb2lin(cg); C[i4 + 2] = srgb2lin(cb); C[i4 + 3] = 0;
    CE[i] = T.cell; rv[i] = rvv; age[i] = 0; life[i] = lifeS; fin[i] = fadeIn; grav[i] = T.g; drag[i] = T.drag; grow[i] = T.grow; env[i] = T.env; fpow[i] = T.fade; base[i] = size; baseA[i] = a; floor[i] = floorY;
    if (alive > peak) peak = alive; if (i > top) top = i;
    return i;
  }

  const api = {
    mesh, spawn,
    get alive() { return alive; }, get peak() { return peak; }, get calls() { return alive > 0 ? 1 : 0; }, get tris() { return alive > 0 ? (top + 1) * 2 : 0; },
    get bytes() { return atlas.w * atlas.h * 4 * 1.34 + N * 56 + 4 * 8 * 4; },
    setLight(r, g, b) { U.uLight.value.set(r, g, b); },
    update(dt) {
      if (top < 0) { if (warm > 0) { warm--; mesh.visible = warm > 0; geo.instanceCount = warm > 0 ? 1 : 0; } return; }   // 3 khung đầu: ấm shader
      let hi = -1;
      for (let i = 0; i <= top; i++) {
        const t = ty[i];
        if (t < 0) continue;
        const i3 = i * 3, i4 = i * 4, a = (age[i] += dt);
        if (a >= life[i] || P[i3 + 1] < floor[i]) { ty[i] = -1; C[i4 + 3] = 0; alive--; continue; }
        hi = i;
        const k = a / life[i], dr = Math.max(0, 1 - drag[i] * dt);
        vel[i3 + 1] += grav[i] * dt; vel[i3] *= dr; vel[i3 + 1] *= dr; vel[i3 + 2] *= dr;
        P[i3] += vel[i3] * dt; P[i3 + 1] += vel[i3 + 1] * dt; P[i3 + 2] += vel[i3 + 2] * dt;
        const sz = env[i] ? Math.pow(Math.sin(Math.PI * k), 0.6) : 1 + grow[i] * k;
        PR[i4] = base[i] * sz; PR[i4 + 2] += rv[i] * dt;
        C[i4 + 3] = baseA[i] * (fin[i] > 0 && a < fin[i] ? a / fin[i] : 1) * Math.pow(1 - k, fpow[i]);
      }
      top = hi;
      mesh.visible = top >= 0 || warm > 0; geo.instanceCount = top + 1 || (warm > 0 ? 1 : 0);
      if (warm > 0) warm--;
      if (top >= 0) {
        const e = camera.matrixWorld.elements; U.uRight.value.set(e[0], e[1], e[2]); U.uUp.value.set(e[4], e[5], e[6]);
        A.aPos.needsUpdate = true; A.aPrm.needsUpdate = true; A.aCol.needsUpdate = true; A.aCell.needsUpdate = true;
      }
    },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); tex.dispose(); },
  };
  return api;
}
