// QUANG HỌC › đường ống tạo ảnh thay EffectComposer: cảnh HDR → bloom lọc kép → tự phơi sáng → bảng màu GT7 → màn hình.
// Giữ nguyên giao diện mà render3d.js đang dùng (render / setSize / setPixelRatio / readBuffer) nên phần hâm nóng shader, hạ bậc
// theo fps và frameStats() chạy như cũ.
import * as THREE from 'three';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { fsMat, ghiKho, rt, rtBytes } from './gpu.js';
import { U, I, setU } from './chunks.js';
import { bakeLut, bakeLutNow, LUT_N, EV_MIN, EV_MAX } from './grade.js';

const LEVELS = 6;
const F_DOWN = /* glsl */`varying vec2 vUv; uniform sampler2D tA; uniform vec2 uT; uniform float uFirst;
// 13 mẫu / 5 hộp chồng nhau; bậc đầu nhân trọng số Karis để đốm sáng một điểm ảnh không nhấp nháy
float kw(vec3 c) { return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722))); }
vec3 s(float x, float y) { vec3 c = textureLod(tA, vUv + uT * vec2(x, y), 0.0).rgb; return clamp(c, vec3(0.0), vec3(60.0)); }
void main() {
  vec3 a = s(-2.0, 2.0), b = s(0.0, 2.0), c = s(2.0, 2.0), d = s(-2.0, 0.0), e = s(0.0, 0.0), f = s(2.0, 0.0), g = s(-2.0, -2.0), h = s(0.0, -2.0), i = s(2.0, -2.0);
  vec3 j = s(-1.0, 1.0), k = s(1.0, 1.0), l = s(-1.0, -1.0), m = s(1.0, -1.0), o;
  if (uFirst > 0.5) {
    vec3 g0 = (a + b + d + e) * 0.25, g1 = (b + c + e + f) * 0.25, g2 = (d + e + g + h) * 0.25, g3 = (e + f + h + i) * 0.25, g4 = (j + k + l + m) * 0.25;
    float w0 = kw(g0) * 0.125, w1 = kw(g1) * 0.125, w2 = kw(g2) * 0.125, w3 = kw(g3) * 0.125, w4 = kw(g4) * 0.5;
    o = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  } else o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  gl_FragColor = vec4(o, 1.0);
}`;
const F_UP = /* glsl */`varying vec2 vUv; uniform sampler2D tA, tB; uniform vec2 uT; uniform float uK;
vec3 s(float x, float y) { return textureLod(tA, vUv + uT * vec2(x, y), 0.0).rgb; }
void main() {
  vec3 u = (s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0)) * 0.0625 + (s(0.0, -1.0) + s(-1.0, 0.0) + s(1.0, 0.0) + s(0.0, 1.0)) * 0.125 + s(0.0, 0.0) * 0.25;
  gl_FragColor = vec4(mix(textureLod(tB, vUv, 0.0).rgb, u, uK), 1.0);
}`;
// độ sáng trung bình (log) có trọng số giữa khung, thích nghi dần theo thời gian — toàn bộ trên GPU, không đọc ngược về CPU
const F_LUM = /* glsl */`uniform sampler2D tA, tP; uniform float uDt, uReset;
void main() {
  float s = 0.0, w = 0.0;
  for (int y = 0; y < 9; y++) for (int x = 0; x < 16; x++) {
    vec2 uv = (vec2(float(x), float(y)) + 0.5) / vec2(16.0, 9.0), q = uv - vec2(0.5, 0.46);
    float k = exp(-dot(q, q) * 3.2), l = dot(textureLod(tA, uv, 0.0).rgb, vec3(0.2126, 0.7152, 0.0722));
    s += log2(clamp(l, 0.004, 24.0)) * k; w += k;
  }
  float n = s / w, p = texelFetch(tP, ivec2(0), 0).r;
  float sp = n > p ? 1.6 : 0.8;                       // chói lên thì mắt co nhanh, tối đi thì nở chậm
  gl_FragColor = vec4(uReset > 0.5 || !(p > -30.0 && p < 30.0) ? n : mix(p, n, 1.0 - exp(-uDt * sp)), 0.0, 0.0, 1.0);
}`;
const F_COMP = /* glsl */`varying vec2 vUv;
uniform sampler2D tH, tB, tL; uniform highp sampler2D tV, tD; uniform highp sampler3D tG0, tG1; uniform vec2 uNF;
uniform vec2 uPx; uniform vec4 uExp, uFx; uniform float uGm, uT, uVol, uDbg;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// ánh sáng thể tích ở 1/4 phân giải → đủ phân giải: 9 ô quanh điểm, trọng số theo độ sâu
vec3 thetich() {
  float z = uNF.x * uNF.y / (uNF.y - texelFetch(tD, ivec2(gl_FragCoord.xy), 0).r * (uNF.y - uNF.x)), w = 0.0; ivec2 m = textureSize(tV, 0) - 1; vec2 p = vUv * vec2(m + 1) - 0.5, f = floor(p + 0.5); vec3 s = vec3(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = f + vec2(float(x), float(y)), d = o - p; vec4 a = texelFetch(tV, clamp(ivec2(o), ivec2(0), m), 0); float k = exp(-dot(d, d) * 1.3) * (exp(-abs(a.a - z) / (0.02 * z + 0.05)) + 1e-4); s += a.rgb * k; w += k; }
  return s / w;
}
vec3 lut(vec3 c) {
  vec3 q = clamp((log2(max(c, vec3(0.0)) + ${Math.pow(2, EV_MIN).toFixed(8)}) - ${EV_MIN.toFixed(1)}) / ${(EV_MAX - EV_MIN).toFixed(1)}, 0.0, 1.0) * ${((LUT_N - 1) / LUT_N).toFixed(8)} + ${(0.5 / LUT_N).toFixed(8)};
  vec3 a = textureLod(tG0, q, 0.0).rgb; return uGm > 0.004 ? mix(a, textureLod(tG1, q, 0.0).rgb, uGm) : a;
}
void main() {
  vec3 c = textureLod(tH, vUv, 0.0).rgb;
  // nét thích nghi (kiểu CAS): bù độ mềm của khử răng cưa, tự yếu đi ở mép tương phản mạnh nên không viền trắng
  vec3 n = textureLod(tH, vUv + vec2(0.0, uPx.y), 0.0).rgb, s = textureLod(tH, vUv - vec2(0.0, uPx.y), 0.0).rgb, e = textureLod(tH, vUv + vec2(uPx.x, 0.0), 0.0).rgb, w = textureLod(tH, vUv - vec2(uPx.x, 0.0), 0.0).rgb;
  float lc = lum(c), mn = min(lc, min(min(lum(n), lum(s)), min(lum(e), lum(w)))), mx = max(lc, max(max(lum(n), lum(s)), max(lum(e), lum(w))));
  float amp = sqrt(clamp(min(mn, 4.0 - mx) / max(mx, 1e-4), 0.0, 1.0));
  c = max(c + (4.0 * c - n - s - e - w) * amp * uFx.x, vec3(0.0));
  if (!(lum(c) >= 0.0)) c = vec3(0.0);                // NaN từ vật liệu lỗi không được lan ra bloom
  if (uVol > 0.0) c += thetich() * uVol;
  vec3 b = textureLod(tB, vUv, 0.0).rgb;
  c = mix(c, b, uFx.y);
  // phơi sáng: giá trị tay theo giờ kéo về phía số đo, kẹp ±
  float ev = clamp((log2(uExp.y) - texelFetch(tL, ivec2(0), 0).r - log2(uExp.x)) * uExp.z, -uExp.w, uExp.w);
  c *= uExp.x * exp2(ev);
  vec2 q = (vUv - 0.5) * vec2(1.0, uPx.x / uPx.y);
  c *= 1.0 - uFx.z * smoothstep(0.08, 0.62, dot(q, q) * 2.2);
  vec3 o = lut(c);
  float g = ign(gl_FragCoord.xy + 5.588238 * mod(uT * 60.0, 64.0)) - 0.5;
  o += g * (uFx.w * (1.0 - lum(o)) + 1.0 / 255.0);
  gl_FragColor = vec4(o, 1.0);
}`;

export function createPipeline({ renderer, scene, camera, fs, msaa = 4, smaa = false, bloom = true, state }) {
  const halfT = THREE.HalfFloatType;
  let w = 1, h = 1, pr = 1, W = 1, H = 1;
  // --- cảnh HDR + độ sâu đọc được
  const hdr = rt(1, 1, { depth: true, name: 'qh-hdr' }); hdr.samples = msaa;
  hdr.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); hdr.depthTexture.minFilter = hdr.depthTexture.magFilter = THREE.NearestFilter;
  const ldr = smaa ? rt(1, 1, { type: THREE.UnsignedByteType, name: 'qh-ldr' }) : null;
  // --- bloom
  const down = Array.from({ length: LEVELS }, (_, i) => rt(1, 1, { name: `qh-d${i}` })); down[0].texture.generateMipmaps = true; down[0].texture.minFilter = THREE.LinearMipmapLinearFilter; U.qhPrev.value = down[0].texture; // ảnh khung trước cho phản chiếu
  const up = Array.from({ length: LEVELS - 1 }, (_, i) => rt(1, 1, { name: `qh-u${i}` }));
  const mD = fsMat(F_DOWN, { tA: { value: null }, uT: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
  const mU = fsMat(F_UP, { tA: { value: null }, tB: { value: null }, uT: { value: new THREE.Vector2() }, uK: { value: 0.5 } });
  const lumRT = [0, 1].map((i) => rt(1, 1, { filter: THREE.NearestFilter, name: `qh-l${i}` })); let li = 0;
  const mL = fsMat(F_LUM, { tA: { value: null }, tP: { value: null }, uDt: { value: 0.016 }, uReset: { value: 1 } });
  // --- bảng màu
  const mkLut = (data) => { const t = new THREE.Data3DTexture(data, LUT_N, LUT_N, LUT_N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  const luts = { day: mkLut(bakeLutNow('day')) }; let baking = null;
  const lutOf = (n) => { // bảng chưa nướng: nướng rải ra các khung sau, tạm dùng bảng ngày
    if (luts[n]) return luts[n];
    if (!baking) baking = { n, it: bakeLut(n) };
    return luts.day;
  };
  const mC = fsMat(F_COMP, { // userData.qhMan ở dưới: vẽ ra đích phụ (có SMAA) hoặc thẳng ra màn hình
    tH: { value: hdr.texture }, tB: { value: null }, tL: { value: null }, tV: { value: null }, tD: { value: hdr.depthTexture }, uNF: { value: new THREE.Vector2(0.3, 1000) }, tG0: { value: luts.day }, tG1: { value: luts.day },
    uPx: { value: new THREE.Vector2() }, uExp: { value: new THREE.Vector4(2.4, 0.42, 0.4, 0.9) }, uFx: { value: new THREE.Vector4(0.07, 0.055, 0.16, 0.012) }, uGm: { value: 0 }, uT: { value: 0 }, uVol: { value: 0 }, uDbg: { value: 0 },
  });
  // công tắc giữ tên cũ để đoạn hạ bậc theo fps trong render3d.js dùng nguyên
  const bloomCtl = { enabled: bloom, strength: 0, threshold: 0 };
  const smaaPass = smaa ? new SMAAPass(1, 1) : null; if (smaaPass) { smaaPass.enabled = false; smaaPass.renderToScreen = true; for (const k of ['materialEdges', 'materialWeights', 'materialBlend']) if (smaaPass[k]) ghiKho(smaaPass[k]); if (smaaPass.materialBlend) smaaPass.materialBlend.userData.qhMan = 1; }
  mC.userData.qhMan = 1;
  const hooks = { afterScene: null, beforeScene: null };
  const stats = { frames: 0, bloom: 0, smaa: 0, lum: 0, lut: 0 };
  let reset = true, tPrev = 0;

  function alloc() {
    W = Math.max(1, Math.floor(w * pr)); H = Math.max(1, Math.floor(h * pr));
    hdr.setSize(W, H); ldr?.setSize(W, H); smaaPass?.setSize(W, H);
    let a = W, b = H;
    for (let i = 0; i < LEVELS; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); down[i].setSize(a, b); if (i < LEVELS - 1) up[i].setSize(a, b); }
    mC.uniforms.uPx.value.set(1 / W, 1 / H);
    pipe.onSize?.(W, H);
  }
  function doBloom() {
    const d = mD.uniforms, u = mU.uniforms; let src = hdr;
    for (let i = 0; i < LEVELS; i++) { d.tA.value = src.texture; d.uT.value.set(1 / src.width, 1 / src.height); d.uFirst.value = i === 0 ? 1 : 0; fs.pass(mD, down[i]); src = down[i]; }
    for (let i = LEVELS - 2; i >= 0; i--) { u.tA.value = src.texture; u.tB.value = down[i].texture; u.uT.value.set(1 / src.width, 1 / src.height); u.uK.value = [0.52, 0.56, 0.6, 0.62, 0.62][i]; fs.pass(mU, up[i]); src = up[i]; }
    stats.bloom++; return src.texture;
  }
  const pipe = {
    hdr, stats, hooks, bloom: bloomCtl, smaa: smaaPass, fx: mC.uniforms.uFx.value, exp: mC.uniforms.uExp.value, vol: mC.uniforms.uVol, tVol: mC.uniforms.tV,
    onSize: null,
    get readBuffer() { return hdr; }, get writeBuffer() { return hdr; },
    get renderTarget1() { return hdr; }, get renderTarget2() { return hdr; },
    /** ngày ↔ vàng ↔ đêm: hai bảng gần nhất và tỉ lệ trộn */
    setLook(a, b, k) { mC.uniforms.tG0.value = lutOf(a); mC.uniforms.tG1.value = lutOf(b); mC.uniforms.uGm.value = k; },
    resetExposure() { reset = true; },
    /** nướng lại bảng màu sau khi sửa LOOKS (chỉ dùng khi dò ảnh) */
    rebake() { for (const n of Object.keys(luts)) luts[n] = mkLut(bakeLutNow(n)); pipe.relook?.(); },
    /** đổi số mẫu khử răng cưa (máy yếu): lập lại đích vẽ, không biên dịch lại chương trình nào */
    soMau(n) { if (hdr.samples === n || !msaa) return; hdr.samples = n; hdr.dispose(); },
    setPixelRatio(v) { if (v === pr) return; pr = v; alloc(); }, setSize(a, b) { w = a; h = b; alloc(); },
    render() {
      const now = performance.now(), dt = Math.min(0.1, Math.max(0.001, (now - tPrev) / 1000)); tPrev = now;
      if (baking) { const r = baking.it.next(); if (r.done) { luts[baking.n] = mkLut(r.value); baking = null; stats.lut++; pipe.relook?.(); } }
      hooks.beforeScene?.(dt);
      setU(I.misc, 1, U.qhU.value[I.misc * 4 + 1], U.qhU.value[I.misc * 4 + 2]); // bật móc CHỈ trong lượt vẽ cảnh chính
      renderer.setRenderTarget(hdr); renderer.render(scene, camera);
      U.qhU.value[I.misc * 4] = 0;
      fs.begin();
      hooks.afterScene?.(dt, W, H);
      const c = mC.uniforms;
      if (bloomCtl.enabled) { c.tB.value = doBloom(); c.uFx.value.y = state.bloomK; } else { c.tB.value = hdr.texture; c.uFx.value.y = 0; if (!stats.lumLow) { mD.uniforms.tA.value = hdr.texture; mD.uniforms.uT.value.set(1 / W, 1 / H); mD.uniforms.uFirst.value = 1; fs.pass(mD, down[0]); } }
      const l = mL.uniforms; l.tA.value = (bloomCtl.enabled ? down[3] : down[0]).texture; l.tP.value = lumRT[li].texture; l.uDt.value = dt; l.uReset.value = reset ? 1 : 0; reset = false; li ^= 1; fs.pass(mL, lumRT[li]); stats.lum++;
      c.tL.value = lumRT[li].texture; c.uT.value = (now / 1000) % 64;
      const useS = smaaPass?.enabled; c.uNF.value.set(camera.near, camera.far);
      fs.pass(mC, useS ? ldr : null);
      if (useS) { stats.smaa++; smaaPass.render(renderer, null, ldr); }
      fs.end(); stats.frames++;
    },
    bytes() { return [hdr, ldr, ...down, ...up].reduce((a, t) => a + rtBytes(t), W * H * 4 * (1 + msaa)); },
  };
  return pipe;
}
