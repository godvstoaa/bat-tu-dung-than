// ============================================================================
//  QUANG HỌC › TRƯỜNG THẾ GIỚI 2,5D  (docs/QUANG-HOC-MANIFEST.md §4.1)
//
//  Bản đồ bóng của three chỉ phủ ±45 m quanh người chơi; ngoài đó cả thành phố không có bóng. Ở đây dựng một TRƯỜNG CAO ĐỘ từ dữ
//  liệu sẵn có (hộp đỉnh công trình trong obstacles.js + bản đồ độ cao địa hình + danh sách cây) rồi suy ra, cho mọi điểm (x, z):
//    S    cao độ mép bóng: điểm ở cao y có nắng khi y > S           → bóng công trình, bóng núi, tới 2 km mỗi phía
//    V    phần bầu trời nhìn thấy từ mặt đất (0–1) + cao trung bình của vật che → hẻm tối, quảng trường sáng
//    B    phần mặt đất quanh đó đang có nắng                         → nắng hắt lên tường và mái hiên trong bóng
//    đèn  độ rọi RGB + hướng trội của MỌI đèn lồng                   → phố đêm sáng mà không cần hàng nghìn đèn thật
//
//  Bóng tính bằng NHÂN ĐÔI BƯỚC: S₀ = h, S_{k+1}(x) = max(S_k(x), S_k(x + 2ᵏL) − 2ᵏ·tanθ). Mười lượt vẽ, mỗi lượt hai lần đọc, bằng
//  dò 1.024 bước. Chỉ tính lại khi nắng xoay > 0,25° (~1 phút), khi người chơi đi > 90 m hoặc khi có công trình mới.
// ============================================================================
import * as THREE from 'three';
import { fsMat, ghiKho, rt, rtBytes, VERT } from './gpu.js';
import { I, setU } from './chunks.js';
import { tallList, tallVersion } from '../obstacles.js';
import { LIGHTS } from '../lights.js';

const WATER = -6, WORLD = 8192;
const F_GROUND = /* glsl */`varying vec2 vUv; uniform sampler2D tD; uniform vec4 uR;
void main() {
  vec2 w = uR.xy + vUv * uR.z, u = w / ${WORLD}.0 + 0.5; float g = -70.0;
  if (all(greaterThan(u, vec2(0.0))) && all(lessThan(u, vec2(1.0)))) g = textureLod(tD, u, 0.0).r + ${WATER}.0;
  gl_FragColor = vec4(max(g, ${WATER}.0), g, 0.0, 1.0);
}`;
const V_BOX = /* glsl */`attribute vec4 aA, aB; varying vec2 vL; varying vec4 vB; uniform vec4 uR; uniform float uMin;
void main() {
  float s = step(uMin, max(aA.z, aA.w)); vec2 h = max(aA.zw + 0.35, vec2(uR.z / uR.w * 0.5)), l = position.xy * h * s;
  vec2 w = aA.xy + vec2(aB.x * l.x + aB.y * l.y, -aB.y * l.x + aB.x * l.y);
  vL = position.xy; vB = aB; gl_Position = vec4((w - uR.xy) / uR.z * 2.0 - 1.0, 0.0, 1.0);
}`;
const F_BOX = /* glsl */`varying vec2 vL; varying vec4 vB;
void main() {
  float t = vB.z;
  if (vB.w > 0.0) t = mix(vB.w, vB.z, abs(vL.y));                       // nhà mái dốc: nóc ở giữa, diềm hai bên
  else if (vB.w < 0.0) { float r = dot(vL, vL); if (r > 1.0) discard; t = vB.z + vB.w * r; } // tán cây: vòm, thấp dần ra rìa
  gl_FragColor = vec4(t, -1000.0, 0.0, 1.0);
}`;
const F_STEP = /* glsl */`varying vec2 vUv; uniform sampler2D tS; uniform vec2 uD; uniform float uDrop;
void main() {
  float a = textureLod(tS, vUv, 0.0).r; vec2 p = vUv + uD;
  float b = all(greaterThan(p, vec2(0.0))) && all(lessThan(p, vec2(1.0))) ? textureLod(tS, p, 0.0).r - uDrop : -1000.0;
  gl_FragColor = vec4(max(a, b), 0.0, 0.0, 1.0);
}`;
const F_VIS = /* glsl */`varying vec2 vUv; uniform sampler2D tS, tH; uniform float uW, uM;
void main() { float g = max(textureLod(tH, vUv, 0.0).g, ${WATER}.0), s = textureLod(tS, vUv, 0.0).r; gl_FragColor = vec4(uW * smoothstep(-1.6, 1.6, g + 1.7 - s), uM * max(0.0, s - g), 0.0, 1.0); }`;
const F_LIT = /* glsl */`varying vec2 vUv; uniform sampler2D tS, tH;
void main() { vec2 h = textureLod(tH, vUv, 0.0).rg; float g = max(h.g, ${WATER}.0); gl_FragColor = vec4((1.0 - smoothstep(0.4, 1.8, textureLod(tS, vUv, 0.0).r - g)) * (1.0 - smoothstep(0.8, 2.5, h.r - g)), 0.0, 0.0, 1.0); }`;
const F_BLUR = /* glsl */`varying vec2 vUv; uniform sampler2D tS; uniform vec2 uD;
void main() { float s = 0.0, w = 0.0; for (int i = -6; i <= 6; i++) { float k = exp(-float(i * i) * 0.055); s += textureLod(tS, vUv + uD * float(i), 0.0).r * k; w += k; } gl_FragColor = vec4(s / w, 0.0, 0.0, 1.0); }`;
const F_STATIC = /* glsl */`varying vec2 vUv; uniform sampler2D tH, tV;
void main() { vec2 h = textureLod(tH, vUv, 0.0).rg, v = textureLod(tV, vUv, 0.0).rg; gl_FragColor = vec4(max(h.g, ${WATER}.0), clamp(v.r, 0.0, 1.0), clamp(v.g * 1.15 + 2.0, 2.0, 120.0), h.r); }`;
const F_SUN = /* glsl */`varying vec2 vUv; uniform sampler2D tS, tB; uniform vec2 uD; uniform float uDrop;
void main() {
  vec2 p = vUv + uD; float far = all(greaterThan(p, vec2(0.0))) && all(lessThan(p, vec2(1.0))) ? textureLod(tS, p, 0.0).r - uDrop : -1000.0;
  gl_FragColor = vec4(textureLod(tS, vUv, 0.0).r, far, textureLod(tB, vUv, 0.0).r, 0.0);
}`;
const V_LAMP = /* glsl */`attribute vec4 aA, aB; varying vec2 vL; varying vec4 vC; uniform vec4 uR; uniform float uRad, uHouse;
void main() { vL = position.xy * uRad; vC = vec4(aB.rgb * mix(1.0, uHouse, aA.z), aA.w); gl_Position = vec4((aA.xy + vL - uR.xy) / uR.z * 2.0 - 1.0, 0.0, 1.0); }`;
const F_LAMP = /* glsl */`varying vec2 vL; varying vec4 vC; uniform float uRad, uDir, uH0;
void main() {
  float r2 = dot(vL, vL), q = r2 / (uRad * uRad); if (q > 1.0) discard;
  float k = (1.0 - q) * (1.0 - q) * uH0 / (r2 + uH0); vec3 c = vC.rgb * k;
  if (uDir > 0.5) { float l = dot(c, vec3(0.3, 0.6, 0.1)); gl_FragColor = vec4(-vL * l, vC.a * l, l); }
  else gl_FragColor = vec4(c, dot(c, vec3(0.3, 0.6, 0.1)) * sqrt(r2));
}`;
// lệch ngang (m) và độ sáng giữ nguyên tổng, độ cao đèn chia sẵn (nội suy giữa hai ô không bị kéo về 0)
const F_LDIR = /* glsl */`varying vec2 vUv; uniform sampler2D tS; void main() { vec4 d = textureLod(tS, vUv, 0.0); gl_FragColor = vec4(d.xy, d.w > 1e-5 ? clamp(d.z / d.w, 0.3, 16.0) : 3.0, d.w); }`;
const F_COPY = 'varying vec2 vUv; uniform sampler2D tS; void main() { gl_FragColor = textureLod(tS, vUv, 0.0); }';

const inst = (vert, frag, uniforms, eq) => ghiKho(new THREE.ShaderMaterial({
  uniforms, vertexShader: vert, fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide,
  transparent: true, blending: THREE.CustomBlending, blendEquation: eq, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
}));
function instGeo(cap) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const n of ['aA', 'aB']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
  g.instanceCount = 0; return g;
}

export function createField(renderer, fs, { N, near = 1024, world, on = true, onLamps = null }) {
  const HF = THREE.HalfFloatType, M = N >> 1, R = THREE.RedFormat, RG = THREE.RGFormat;
  const target = new THREE.WebGLArrayRenderTarget(N, N, 5, { depthBuffer: false });
  Object.assign(target.texture, { type: HF, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, name: 'qh-field' });
  const tH = rt(N, N, { type: HF, format: RG, name: 'qh-h' }), s = [0, 1].map((i) => rt(N, N, { type: HF, format: R, name: `qh-s${i}` }));
  const m = [0, 1].map((i) => rt(M, M, { type: HF, format: R, name: `qh-m${i}` })), acc = rt(M, M, { type: HF, format: RG, name: 'qh-acc' });
  const lampT = rt(M, M, { type: HF, name: 'qh-lamp' });
  const all = [tH, ...s, ...m, acc, lampT];

  const uR = { value: new THREE.Vector4() }, tD = { value: null };
  const mGround = fsMat(F_GROUND, { tD, uR }), mStep = fsMat(F_STEP, { tS: { value: null }, uD: { value: new THREE.Vector2() }, uDrop: { value: 0 } });
  const mVis = fsMat(F_VIS, { tS: { value: null }, tH: { value: tH.texture }, uW: { value: 0 }, uM: { value: 0 } }, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  const mLit = fsMat(F_LIT, { tS: { value: null }, tH: { value: tH.texture } }), mBlur = fsMat(F_BLUR, { tS: { value: null }, uD: { value: new THREE.Vector2() } });
  const mStatic = fsMat(F_STATIC, { tH: { value: tH.texture }, tV: { value: acc.texture } }), mSun = fsMat(F_SUN, { tS: { value: null }, tB: { value: m[0].texture }, uD: { value: new THREE.Vector2() }, uDrop: { value: 0 } });
  const mCopy = fsMat(F_COPY, { tS: { value: null } }), mLDir = fsMat(F_LDIR, { tS: { value: null } }), mClear = fsMat('uniform vec4 uC; void main(){ gl_FragColor = uC; }', { uC: { value: new THREE.Vector4() } });
  // cảnh nhân bản: hộp công trình + tán cây, và đèn
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scn = new THREE.Scene(); scn.matrixWorldAutoUpdate = false;
  let boxCap = 16384, boxG = instGeo(boxCap); const uMin = { value: 0 };
  const boxes = new THREE.Mesh(boxG, inst(V_BOX, F_BOX, { uR, uMin }, THREE.MaxEquation)); boxes.frustumCulled = false; scn.add(boxes);
  const lampG = instGeo(20480), uRad = { value: 18 }, uDir = { value: 0 }, uH0 = { value: 9 }, uHouse = { value: 1 };
  const lamps = new THREE.Mesh(lampG, inst(V_LAMP, F_LAMP, { uR, uRad, uDir, uH0, uHouse }, THREE.AddEquation)); lamps.frustumCulled = false; scn.add(lamps);
  const drawInst = (which, tgt) => { boxes.visible = which === 'box'; lamps.visible = which === 'lamp'; renderer.setRenderTarget(tgt); renderer.render(scn, cam); };

  // vật nhỏ hơn 0,42 ô bị phình thành cả một ô (cột đèn 0,5 m → mảng tối 4–6 m ở mức thấp, đo 23/12): bỏ khỏi trường
  const lv = [{ size: near, layer: 0, cx: 1e9, cz: 1e9, u: I.L0, reach: 110, min: Math.max(0.45, 0.42 * near / N) }, { size: 4096, layer: 2, cx: 1e9, cz: 1e9, u: I.L1, reach: 460, min: Math.max(2.2, 0.42 * 4096 / N) }];
  setU(I.L0, 1e7, 1e7, 1 / 1024, 1); setU(I.L1, 1e7, 1e7, 1 / 4096, 4);
  const stats = { on, jobs: 0, full: 0, sun: 0, lamp: 0, boxes: 0, houses: 0, trees: 0, lamps: 0, passes: 0, ready: false };
  const dir = new THREE.Vector3(0.4, 0.8, 0.3), done = new THREE.Vector3(9, 9, 9);
  const LP = { cx: 1e9, cz: 1e9, size: M, room: null }; // vùng đèn gần: 1 m một ô ngoài trời, ~0,2 m trong nhà
  setU(I.lreg, 1e7, 1e7, 1 / M, 1);
  let inited = false, ready = false, job = null, ver = -1, verAt = 0, now = 0, lampAt = -9, lampKey = '', boot = true;

  function clearAll() {
    fs.begin();
    for (let l = 0; l < 5; l++) { mClear.uniforms.uC.value.set(l === 4 ? 0 : l % 2 ? -1000 : 0, l === 4 ? 0 : l % 2 ? -1000 : 1, l === 4 ? 0 : l % 2 ? 1 : 2, l === 4 ? 1 : 0); fs.pass(mClear, target, l); }
    fs.end(); inited = true;
  }
  // -------------------------------------------------------------------------------------------- dữ liệu
  function loadBoxes() {
    const trees = world?.treeLists, nT = trees ? trees.pine.length + trees.leaf.length : 0, need = tallList.length + nT;
    if (need > boxCap) { boxCap = Math.ceil(need * 1.3); boxG.dispose(); boxG = instGeo(boxCap); boxes.geometry = boxG; }
    const A = boxG.attributes.aA.array, B = boxG.attributes.aB.array; let n = 0, h = 0;
    for (const r of tallList) {
      if (!(r.top > -1000) || Math.abs(r.x) > 4200) continue; // dải phòng phía Đông không thuộc bầu trời này
      A[n * 4] = r.x; A[n * 4 + 1] = r.z; A[n * 4 + 2] = r.hw; A[n * 4 + 3] = r.hd;
      B[n * 4] = r.c; B[n * 4 + 1] = r.s; B[n * 4 + 2] = Math.min(r.top, 440); B[n * 4 + 3] = r.ridge > r.top ? r.ridge : 0; if (r.ridge) h++; n++;
    }
    stats.boxes = n; stats.houses = h; stats.trees = 0;
    if (trees) for (const [L, H, rad] of [[trees.pine, 12.5, 2.6], [trees.leaf, 9.5, 4.2]]) for (const t of L) {
      A[n * 4] = t.x; A[n * 4 + 1] = t.z; A[n * 4 + 2] = A[n * 4 + 3] = rad * t.s; B[n * 4] = 1; B[n * 4 + 1] = 0; B[n * 4 + 2] = t.y + H * t.s; B[n * 4 + 3] = -H * t.s * 0.45; n++; stats.trees++;
    }
    boxG.attributes.aA.needsUpdate = boxG.attributes.aB.needsUpdate = true; boxG.instanceCount = n;
  }
  const setR = (L, cx, cz) => uR.value.set(cx - L.size / 2, cz - L.size / 2, L.size, N);
  function drawHeight(L, cx, cz) {
    setR(L, cx, cz); uMin.value = L.min; tD.value = world.depthTex;
    fs.pass(mGround, tH); drawInst('box', tH); stats.passes += 2;
  }
  /** nhân đôi bước theo hướng (dx, dz) đơn vị, độ dốc tan; trả đích chứa S. buf: cặp đích cùng cỡ */
  function sweep(buf, L, dx, dz, tan, reach) {
    const n = buf[0].width, tx = L.size / n, u = mStep.uniforms, K = Math.max(3, Math.min(Math.log2(n), Math.ceil(Math.log2(reach / Math.max(tan, 0.05) / tx))));
    let src = tH, i = 0;
    for (let k = 0; k < K; k++) { const d = 2 ** k; u.tS.value = src.texture; u.uD.value.set(dx * d / n, dz * d / n); u.uDrop.value = d * tx * tan; fs.pass(mStep, buf[i]); src = buf[i]; i ^= 1; stats.passes++; }
    return src;
  }
  // -------------------------------------------------------------------------------------------- dựng một mức
  function* build(L, cx, cz, full) {
    stats.jobs++; drawHeight(L, cx, cz);
    if (full) { // độ thoáng trời: 8 phương × 3 góc cao; phần trời của mỗi dải theo cos² (mặt ngang)
      stats.full++;
      mClear.uniforms.uC.value.set(0.07, 0, 0, 1); fs.pass(mClear, acc);
      for (let a = 0; a < 8; a++) {
        const p = (a + 0.35) / 8 * Math.PI * 2, dx = Math.cos(p), dz = Math.sin(p);
        for (const [tan, w, h] of [[0.268, 0.165, 0], [0.70, 0.40, 1], [1.73, 0.365, 0]]) {
          const o = sweep(m, L, dx, dz, tan, Math.min(L.reach, 60 + L.size * 0.05)); mVis.uniforms.tS.value = o.texture; mVis.uniforms.uW.value = w / 8; mVis.uniforms.uM.value = h / 8; fs.pass(mVis, acc); stats.passes++;
          yield;
        }
      }
    }
    // bóng nắng
    const hl = Math.hypot(dir.x, dir.z) || 1e-3, dx = dir.x / hl, dz = dir.z / hl, tan = Math.max(0.05, dir.y / hl);
    const S = sweep(s, L, dx, dz, tan, L.reach);
    mLit.uniforms.tS.value = S.texture; fs.pass(mLit, m[0]);
    for (const [a, b, x, y] of [[0, 1, 1, 0], [1, 0, 0, 1]]) { mBlur.uniforms.tS.value = m[a].texture; mBlur.uniforms.uD.value.set(x * 1.5 / M, y * 1.5 / M); fs.pass(mBlur, m[b]); }
    if (full) fs.pass(mStatic, target, L.layer);
    mSun.uniforms.tS.value = S.texture; const far = 47; mSun.uniforms.uD.value.set(dx * far / L.size, dz * far / L.size); mSun.uniforms.uDrop.value = far * tan; fs.pass(mSun, target, L.layer + 1);
    stats.passes += 5; stats.sun++;
    L.cx = cx; L.cz = cz; L.dir = dir.clone(); setU(L.u, cx - L.size / 2, cz - L.size / 2, 1 / L.size, L.size / N);
  }
  // -------------------------------------------------------------------------------------------- đèn đêm
  const col = new THREE.Color();
  function buildLamps(room, floor, extra) {
    const A = lampG.attributes.aA.array, B = lampG.attributes.aB.array, cap = lampG.attributes.aA.count; let n = 0;
    const pts = []; const put = (x, z, y, r, g, b, p, base, house, dot = true) => { if (n >= cap) return; if (dot) pts.push(x, base + y, z, r, g, b, p, house); A[n * 4] = x; A[n * 4 + 1] = z; A[n * 4 + 2] = house; A[n * 4 + 3] = y; B[n * 4] = r * p; B[n * 4 + 1] = g * p; B[n * 4 + 2] = b * p; n++; };
    const gy = (x, z) => world.groundY ? world.groundY(x, z) : 0;
    if (room) { for (const l of LIGHTS) if (l.room === room && l.power > 0) { col.set(l.color); put(l.x, l.z, Math.max(0.3, l.y - floor), col.r, col.g, col.b, l.power, floor, 0); } if (extra) for (const e of extra) put(e[0], e[1], e[2], e[3], e[4], e[5], 1, floor, 0, false); }
    else for (const l of LIGHTS) { if (l.room || !(l.power > 0) || Math.abs(l.x) > 4200) continue; if (l.gy === undefined) l.gy = gy(l.x, l.z); col.set(l.color); put(l.x, l.z, Math.min(15, Math.max(0.8, l.y - l.gy)), col.r, col.g, col.b, l.power, l.gy, 0, l.color !== '#ff7a2f'); } // than hương (incense3d): chỉ rọi, không có đốm sáng
    // cửa nhà phố: ~65 % nhà còn thắp đèn, vị trí trước hiên (mặt +z cục bộ), độ sáng khác nhau từng nhà
    if (!room) for (const r of tallList) {
      if (!r.ridge || !(r.top > -1000)) continue; const q = Math.abs(Math.sin(r.x * 12.9898 + r.z * 78.233) * 43758.5453) % 1; if (q > 0.65) continue;
      const d = r.hd + 1.1; put(r.x + r.s * d, r.z + r.c * d, 2.3, 1.0, 0.50 + q * 0.16, 0.16 + q * 0.1, 0.42 + q * 0.7, r.ridge - (r.ridge - r.top) / 0.38, 1);
    }
    lampG.attributes.aA.needsUpdate = lampG.attributes.aB.needsUpdate = true; lampG.instanceCount = n; stats.lamps = n; if (!room) onLamps?.(pts);
  }
  function drawLamps(room = null, floor = 0, extra = null) {
    stats.lamp++; buildLamps(room, floor, extra); const region = (x, y, w) => { target.viewport.set(x, y, w, w); target.scissor.set(x, y, w, w); target.scissorTest = true; };
    const one = (L, d, rad, h0, x, y) => {
      uR.value.set(L.cx - L.size / 2, L.cz - L.size / 2, L.size, M); uDir.value = d; uRad.value = rad; uH0.value = h0; mClear.uniforms.uC.value.set(0, 0, 0, 0); fs.pass(mClear, lampT); drawInst('lamp', lampT);
      const c = d ? mLDir : mCopy; c.uniforms.tS.value = lampT.texture; region(x, y, M); fs.pass(c, target, 4);
    };
    uHouse.value = 0.95; one(LP, 0, room ? 15 : 19, 8, 0, 0); one(LP, 1, room ? 15 : 19, 8, M, 0); if (!room) { uHouse.value = 1.6; one(lv[1], 0, 26, 30, 0, M); }
    setU(I.lreg, LP.cx - LP.size / 2, LP.cz - LP.size / 2, 1 / LP.size, room ? 0 : 1);
    target.viewport.set(0, 0, N, N); target.scissor.set(0, 0, N, N); target.scissorTest = false; stats.passes += 9;
  }
  // -------------------------------------------------------------------------------------------- mỗi khung
  const snap = (v, g) => Math.round(v / g) * g;
  return {
    target, texture: target.texture, stats, lv, tH,
    get ready() { return ready && on; },
    invalidate() { boot = true; },
    /** Xoá nền một lần, TRƯỚC khi vòm trời ghi LUT vào lớp ghép (xoá sau là mất LUT của khung đầu). */
    ensure() { if (!inited) clearAll(); },
    bytes: () => rtBytes(target) + all.reduce((a, t) => a + rtBytes(t), 0),
    update({ x, y = 0, z, dir: d, night = 0, dt = 0.016, room = null, extra = null, extraKey = '' }) { // extra: nguồn sáng phụ của phòng (cửa sổ, nắng dội) — phong.js
      if (!inited) clearAll();
      if (!on || !(world?.depthTex?.image?.width >= 256)) return;
      now += dt; dir.copy(d);
      if (room) { // trong nhà: chỉ đèn của phòng này, thắp mọi giờ; ra ngoài thì dựng lại trọn trường
        boot = true; ready = false; stats.ready = false; job = null; if (now - lampAt < 0.25) return; let k = room, n = 0;
        for (const l of LIGHTS) if (l.room === room) { n += l.power * 7.3 + l.x + l.z * 1.7 + l.y * 3.1; } k += n.toFixed(2) + extraKey;
        if (k !== lampKey || Math.hypot(x - LP.cx, z - LP.cz) > 26) { lampKey = k; lampAt = now; LP.size = 96; LP.cx = snap(x, 8); LP.cz = snap(z, 8); LP.room = room; setU(I.L0, 1e7, 1e7, 1 / 1024, 1); setU(I.L1, 1e7, 1e7, 1 / 4096, 4); fs.begin(); drawLamps(room, y, extra?.()); fs.end(); }
        return;
      }
      if (tallVersion.n !== ver && (now - verAt > 2.5 || boot)) { ver = tallVersion.n; verAt = now; loadBoxes(); for (const L of lv) L.stale = true; }
      const jump = boot || Math.hypot(x - lv[0].cx, z - lv[0].cz) > lv[0].size * 0.42;
      fs.begin();
      if (jump) { // vào game / dịch chuyển / đổi giờ thử: dựng trọn ngay trong khung này
        boot = false; job = null; loadBoxes(); ver = tallVersion.n; for (const L of lv) { for (const _ of build(L, snap(x, 32), snap(z, 32), true)); L.stale = false; } ready = true; stats.ready = true; done.copy(dir); lampKey = '';
      } else {
        if (!job) {
          for (const L of lv) {
            const off = Math.max(Math.abs(x - L.cx), Math.abs(z - L.cz)), mv = off > L.size * 0.09;
            if (mv || L.stale) { L.stale = false; job = build(L, mv ? snap(x, 32) : L.cx, mv ? snap(z, 32) : L.cz, true); if (mv && L === lv[0]) lampKey = ''; break; }
            if (!L.dir || L.dir.angleTo(dir) > 0.0044) { job = build(L, L.cx, L.cz, false); break; }
          }
        }
        if (job) for (let i = 0; i < 2; i++) if (job.next().done) { job = null; break; }
      }
      if (night > 0.02 && ready && !job) { // đèn: dựng lại khi vùng đổi hoặc danh sách đèn đổi, thưa nhất 2 s
        if (LP.room || Math.max(Math.abs(x - LP.cx), Math.abs(z - LP.cz)) > M * 0.1) { LP.room = null; LP.size = M; LP.cx = snap(x, 16); LP.cz = snap(z, 16); }
        const k = `${LP.cx},${LP.cz},${lv[1].cx},${lv[1].cz},${LIGHTS.length},${ver}`; if (k !== lampKey && now - lampAt > (lampKey ? 2 : 0)) { lampKey = k; lampAt = now; drawLamps(); }
      }
      fs.end();
    },
  };
}
export { VERT };
