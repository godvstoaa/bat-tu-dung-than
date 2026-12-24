// ============================================================================
//  QUANG HỌC › không gian màn hình: AO bitmask, bóng tiếp xúc, ánh sáng thể tích — CHỈ từ độ sâu, không vẽ lại cảnh.
//  (GTAOPass của three từng bị bỏ vì −37 % khung/giây: nó vẽ lại cả cảnh để lấy pháp tuyến — docs/DOHOA-MANIFEST.md)
//
//  Kết quả KHÔNG nhân đè lên ảnh cuối. Khung sau, vật liệu đọc lại (chiếu ngược theo camera cũ, loại điểm lệch độ sâu) và chỉ
//  trừ vào ánh sáng GIÁN TIẾP; bóng tiếp xúc chỉ trừ vào nắng. Nhờ vậy chỗ có nắng không bị viền đen kiểu SSAO.
// ============================================================================
import * as THREE from 'three';
import { fsMat, rt, rtBytes } from './gpu.js';
import { U, I, N_U, setU } from './chunks.js';
import { cuaSo } from './trongnha.js';

const COMMON = /* glsl */`
uniform vec4 uTan; // xy: tan nửa góc nhìn, zw: cỡ ảnh nửa phân giải
// ô nửa phân giải i = ĐÚNG điểm ảnh 2i của ảnh đủ (tâm lệch 0,25 ô). Không trộn min/max: ở mặt đất nhìn xiên nó bẻ pháp tuyến hàng chục độ
vec3 vp(vec2 px, float z) { return vec3(((px - 0.25) / uTan.zw * 2.0 - 1.0) * uTan.xy * z, -z); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;
const F_Z = /* glsl */`uniform highp sampler2D tD; uniform vec2 uNF;
float lin(float d) { return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
void main() { gl_FragColor = vec4(lin(texelFetch(tD, ivec2(gl_FragCoord.xy) * 2, 0).r), 0.0, 0.0, 1.0); }`;
const F_AO = (S, K, C) => /* glsl */`${COMMON}
uniform highp sampler2D tZ; uniform vec3 uL; uniform vec4 uAo; uniform float uFr; // uAo: bán kính m, bề dày, cỡ điểm ảnh ở 1 m, bật bóng tiếp xúc
float Z(ivec2 p) { return texelFetch(tZ, clamp(p, ivec2(0), ivec2(uTan.zw) - 1), 0).r; }
uint pc(uint v) { v = v - ((v >> 1) & 0x55555555u); v = (v & 0x33333333u) + ((v >> 2) & 0x33333333u); return (((v + (v >> 4)) & 0x0F0F0F0Fu) * 0x01010101u) >> 24; }
void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy); float z = Z(ip);
  if (z > 1400.0) { gl_FragColor = vec4(1.0, 1.0, z, 1.0); return; }
  vec2 fc = vec2(ip) + 0.5; vec3 P = vp(fc, z);
  float zl = Z(ip - ivec2(1, 0)), zr = Z(ip + ivec2(1, 0)), zd = Z(ip - ivec2(0, 1)), zu = Z(ip + ivec2(0, 1));
  vec3 dx = abs(zl - z) < abs(zr - z) ? P - vp(fc - vec2(1.0, 0.0), zl) : vp(fc + vec2(1.0, 0.0), zr) - P;
  vec3 dy = abs(zd - z) < abs(zu - z) ? P - vp(fc - vec2(0.0, 1.0), zd) : vp(fc + vec2(0.0, 1.0), zu) - P;
  vec3 N = normalize(cross(dx, dy)), V = normalize(-P); if (dot(N, V) < 0.0) N = -N;
  P += N * z * 0.0022;
  float n0 = ign(fc + 5.588238 * uFr), n1 = fract(n0 * 7.13 + uFr * 0.61803);
  // bán kính theo mét ở gần; ở xa giữ tối thiểu 9 điểm ảnh để nhà cửa phía xa vẫn có khối
  float pr = clamp(uAo.x * uAo.z / z, 9.0, 72.0), th = uAo.y + z * 0.012, ao = 0.0;
  for (int s = 0; s < ${S}; s++) {
    float a = (float(s) + n0) * ${(Math.PI / S).toFixed(6)}; vec2 om = vec2(cos(a), sin(a));
    vec3 D = vec3(om, 0.0), T = normalize(D - V * dot(D, V)), ax = cross(D, V), pn = N - ax * (dot(N, ax) / max(dot(ax, ax), 1e-6));
    float pl = max(length(pn), 1e-4), cg = clamp(dot(pn, V) / pl, -1.0, 1.0), sg = sign(dot(T, pn)) * sqrt(max(0.0, 1.0 - cg * cg)); uint bits = 0u;
    for (int k = 0; k < ${K * 2}; k++) {
      float sd = (k & 1) == 0 ? 1.0 : -1.0, q = (float(k >> 1) + n1) / ${K.toFixed(1)}; vec2 sp = fc + om * sd * (1.0 + q * q * pr);
      if (sp.x < 0.0 || sp.y < 0.0 || sp.x >= uTan.z || sp.y >= uTan.w) continue;
      float zs = Z(ivec2(sp)); vec3 d = vp(floor(sp) + 0.5, zs) - P; float l = length(d); if (l < 1e-4) continue;
      vec3 b = d - V * th; vec2 ct = vec2(dot(d, V) / l, dot(b, V) / max(length(b), 1e-4)), st = sqrt(max(vec2(0.0), 1.0 - ct * ct));
      vec2 co = ct * cg + sd * st * sg, si = sd * st * cg - ct * sg; si = mix(si, vec2(sd), step(co, vec2(0.0))); // quá chân trời: dấu theo PHÍA đang dò (góc mặt sau có thể vượt π)
      si = si * 0.5 + 0.5; float lo = min(si.x, si.y), hi = max(si.x, si.y); uint cnt = uint(clamp((hi - lo) * 32.0 + n1, 0.0, 32.0));
      if (cnt > 0u) bits |= (0xFFFFFFFFu >> (32u - cnt)) << uint(clamp(lo * 32.0, 0.0, 31.0));
    }
    ao += 1.0 - float(pc(bits)) / 32.0;
  }
  ao /= ${S.toFixed(1)};
  float cs = 1.0;
  if (uAo.w > 0.0 && dot(N, uL) > 0.02) {
    float len = clamp(z * 0.04, 0.28, 9.0), bias = 0.012 + z * 0.0016, tk = len * 0.55 + z * 0.01;
    for (int i = 0; i < ${C}; i++) {
      float t = (float(i) + n1 + 0.15) / ${C.toFixed(1)}; vec3 q = P + uL * len * t * t; if (q.z > -0.31) break;
      vec2 uv = (q.xy / (-q.z * uTan.xy) * 0.5 + 0.5) * uTan.zw + 0.25; if (uv.x < 0.0 || uv.y < 0.0 || uv.x >= uTan.z || uv.y >= uTan.w) break;
      float dz = -q.z - Z(ivec2(uv)); if (dz > bias && dz < tk) { cs = smoothstep(0.75, 1.0, t); break; }
    }
  }
  gl_FragColor = vec4(ao, cs, z, 1.0);
}`;
const F_TEMP = /* glsl */`${COMMON}
uniform highp sampler2D tA, tP; uniform mat4 uCam, uPrev; uniform float uReset;
void main() { // tích luỹ theo thời gian: chiếu điểm này về khung trước, lệch độ sâu thì bỏ lịch sử
  ivec2 ip = ivec2(gl_FragCoord.xy); vec4 c = texelFetch(tA, ip, 0); vec4 w = uCam * vec4(vp(vec2(ip) + 0.5, c.b), 1.0), q = uPrev * w;
  vec2 uv = q.xy / q.w * 0.5 + 0.5; float k = 1.0;
  if (uReset < 0.5 && q.w > 0.1 && uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) {
    vec4 h = textureLod(tP, uv + 0.25 / uTan.zw, 0.0); float e = abs(h.b - q.w) / q.w; k = mix(0.11, 1.0, smoothstep(0.03, 0.10, e));
    vec2 mn = c.rg, mx = c.rg; for (int i = 0; i < 4; i++) { vec2 s = texelFetch(tA, clamp(ip + ivec2(i == 0 ? 2 : i == 1 ? -2 : 0, i == 2 ? 2 : i == 3 ? -2 : 0), ivec2(0), ivec2(uTan.zw) - 1), 0).rg; mn = min(mn, s); mx = max(mx, s); }
    vec2 hh = clamp(h.rg, mn - 0.10, mx + 0.10); c.rg = mix(hh, c.rg, k);
  }
  gl_FragColor = c;
}`;
const F_UPS = /* glsl */`${COMMON}
uniform highp sampler2D tD, tA; uniform vec2 uNF;
float lin(float d) { return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
void main() { // về đủ phân giải: 12 ô nửa phân giải quanh điểm, trọng số theo độ sâu → mép vật sắc, không quầng
  float z = lin(texelFetch(tD, ivec2(gl_FragCoord.xy), 0).r); vec2 h = (gl_FragCoord.xy - 0.5) * 0.5, f0 = floor(h), fr = h - f0; vec2 s = vec2(0.0); float w = 0.0;
  for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) {
    if ((x == -1 || x == 2) && (y == -1 || y == 2)) continue;
    vec4 a = texelFetch(tA, clamp(ivec2(f0) + ivec2(x, y), ivec2(0), ivec2(uTan.zw) - 1), 0); vec2 d = vec2(float(x), float(y)) - fr;
    float k = exp(-dot(d, d) * 0.42) * (exp(-abs(a.b - z) / (0.012 * z + 0.02)) + 1e-4); s += a.rg * k; w += k;
  }
  s /= w; float e = clamp((log2(max(z, 0.26)) + 2.0) / 16.0, 0.0, 1.0) * 65535.0, hi = floor(e / 256.0);
  gl_FragColor = vec4(s, hi / 255.0, floor(e - hi * 256.0) / 255.0);
}`;
// ánh sáng thể tích: nắng xuyên khe mái, tán cây; quầng đèn trong sương đêm
const F_VOL = /* glsl */`${COMMON}
#include <packing>
uniform highp sampler2D tZ, tSh; uniform highp sampler2DArray qhField; uniform highp vec4 qhU[${N_U}]; uniform mat4 uCam, uSh; uniform vec4 uV; uniform float uFr, uShOn; uniform vec2 uRes;
float near(vec3 w) {
  vec4 c = uSh * vec4(w, 1.0); vec3 p = c.xyz / c.w; if (uShOn < 0.5 || p.x < 0.01 || p.y < 0.01 || p.x > 0.99 || p.y > 0.99 || p.z > 1.0) return -1.0;
  return step(p.z - 0.0012, unpackRGBAToDepth(textureLod(tSh, p.xy, 0.0)));
}
${cuaSo(I)}
float hg(float c, float g) { return (1.0 - g * g) / (12.566371 * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes; float z = texelFetch(tZ, ivec2(uv * uTan.zw), 0).r;
  vec3 vd = vec3((uv * 2.0 - 1.0) * uTan.xy, -1.0), wd = mat3(uCam) * vd, o = uCam[3].xyz; float ln = length(vd), T = min(z, uV.y);
  vec3 rd = wd / ln; float c = dot(rd, qhU[${I.light}].xyz), ph = mix(hg(c, 0.72), 0.0796, 0.35), n = ign(gl_FragCoord.xy + 5.588238 * uFr), pt = 0.0; vec3 L = vec3(0.0);
  for (int i = 0; i < 22; i++) {
    float q = (float(i) + n) / 22.0, t = T * q * (0.35 + 0.65 * q), dt = t - pt; pt = t; vec3 w = o + wd * t;
    vec2 u0 = (w.xz - qhU[${I.L0}].xy) * qhU[${I.L0}].z; bool in0 = max(abs(u0.x - 0.5), abs(u0.y - 0.5)) < 0.49;
    vec2 S = in0 ? textureLod(qhField, vec3(u0, 1.0), 0.0).rg : vec2(-1000.0); float a = near(w), v = a < 0.0 ? 1.0 - smoothstep(-0.6, 0.9, S.x - w.y) : a * (1.0 - smoothstep(-0.6, 0.9, S.y - w.y));
    vec4 R = qhU[${I.lreg}]; float g = R.w < 0.5 ? qhU[${I.lamp}].z : in0 ? textureLod(qhField, vec3(u0, 0.0), 0.0).r : 0.0, h = max(0.0, w.y - g), rho = exp(-h * uV.z); vec2 ul = (w.xz - R.xy) * R.z, al = abs(ul - 0.5);
    if (qhU[${I.winS}].w > 0.0) v = max(a, 0.0) * qhWin(w, 0.012); // luồng nắng qua song cửa
    vec3 l = qhU[${I.sun}].rgb * v * ph * uV.x;
    if (qhU[${I.lamp}].x > 0.01) l += textureLod(qhField, vec3(clamp(ul, 0.002, 0.998) * 0.5, 4.0), 0.0).rgb * (1.0 - smoothstep(0.42, 0.48, max(al.x, al.y))) * uV.w * exp(-abs(h - 2.2) * 0.42);
    L += l * rho * dt * ln;
  }
  gl_FragColor = vec4(min(L, vec3(6.0)), z);
}`;
const F_VBLUR = /* glsl */`uniform highp sampler2D tA, tP; uniform vec2 uRes, uD; uniform float uK;
void main() { vec2 uv = gl_FragCoord.xy / uRes; vec4 c = textureLod(tA, uv, 0.0); vec3 s = c.rgb; float w = 1.0;
  for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec4 a = textureLod(tA, uv + uD * float(i), 0.0); float k = exp(-float(i * i) * 0.14) * exp(-abs(a.a - c.a) / (0.06 * c.a + 0.3)); s += a.rgb * k; w += k; }
  gl_FragColor = vec4(mix(textureLod(tP, uv, 0.0).rgb, s / w, uK), c.a); } // a = độ sâu, để lúc phóng lên đủ phân giải không tràn qua mép vật`;

export function createScreen({ renderer, fs, camera, sun, pipeline, high = true, vol = true }) {
  const F = THREE.FloatType, NEAR = THREE.NearestFilter;
  const zH = rt(1, 1, { type: F, format: THREE.RedFormat, filter: NEAR, name: 'qh-z' }), raw = rt(1, 1, { filter: NEAR, name: 'qh-ao0' }), h = [0, 1].map((i) => rt(1, 1, { name: `qh-aoH${i}` }));
  const scr = rt(1, 1, { type: THREE.UnsignedByteType, filter: NEAR, name: 'qh-scr' }); U.qhZ.value = zH.texture;
  const v = vol ? [0, 1, 2, 3].map((i) => rt(1, 1, { name: `qh-v${i}` })) : [];
  const uTan = { value: new THREE.Vector4() }, uNF = { value: new THREE.Vector2() }, uFr = { value: 0 }, uCam = { value: new THREE.Matrix4() }, uPrev = { value: new THREE.Matrix4() };
  const mZ = fsMat(F_Z, { tD: { value: pipeline.hdr.depthTexture }, uNF });
  const mA = fsMat(high ? F_AO(2, 5, 9) : F_AO(1, 5, 6), { tZ: { value: zH.texture }, uTan, uFr, uL: { value: new THREE.Vector3() }, uAo: { value: new THREE.Vector4(1.9, 0.55, 1, 1) } });
  const mT = fsMat(F_TEMP, { tA: { value: raw.texture }, tP: { value: null }, uTan, uCam, uPrev, uReset: { value: 1 } });
  const mU = fsMat(F_UPS, { tD: { value: pipeline.hdr.depthTexture }, tA: { value: null }, uTan, uNF });
  const uRes = { value: new THREE.Vector2() };
  const mV = vol ? fsMat(F_VOL, { tZ: { value: zH.texture }, tSh: { value: null }, uSh: { value: new THREE.Matrix4() }, uShOn: { value: 0 }, qhField: U.qhField, qhU: U.qhU, uCam, uTan, uFr, uRes, uV: { value: new THREE.Vector4(0.0011, 150, 0.03, 0.012) } }) : null;
  const mB = vol ? fsMat(F_VBLUR, { tA: { value: null }, tP: { value: null }, uRes, uD: { value: new THREE.Vector2() }, uK: { value: 1 } }) : null;
  const stats = { ao: 0, vol: 0, reset: 0, high };
  let hi = 0, reset = true, fr = 0, volOn = true; const vpM = new THREE.Matrix4(), lastPos = new THREE.Vector3(1e9, 0, 0);

  pipeline.onSize = (W, H) => {
    const a = W >> 1, b = H >> 1; zH.setSize(a, b); raw.setSize(a, b); h.forEach((t) => t.setSize(a, b)); scr.setSize(W, H); v.forEach((t) => t.setSize(W >> 2, H >> 2));
    uTan.value.z = a; uTan.value.w = b; reset = true; setU(I.scr, W, H, 0, 0);
  };
  pipeline.hooks.afterScene = (dt, W, H) => {
    const ty = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); uTan.value.x = ty * camera.aspect; uTan.value.y = ty; uNF.value.set(camera.near, camera.far);
    fr = (fr + 1) % 64; uFr.value = fr;
    if (lastPos.distanceTo(camera.position) > 12) { reset = true; stats.reset++; } lastPos.copy(camera.position); // nhảy camera: bỏ lịch sử
    uPrev.value.copy(vpM); uCam.value.copy(camera.matrixWorld);
    fs.pass(mZ, zH);
    mA.uniforms.uAo.value.z = (H >> 1) / (2 * ty); mA.uniforms.uL.value.set(U.qhU.value[I.light * 4], U.qhU.value[I.light * 4 + 1], U.qhU.value[I.light * 4 + 2]).transformDirection(camera.matrixWorldInverse);
    fs.pass(mA, raw);
    mT.uniforms.tP.value = h[hi].texture; mT.uniforms.uReset.value = reset ? 1 : 0; hi ^= 1; fs.pass(mT, h[hi]);
    mU.uniforms.tA.value = h[hi].texture; fs.pass(mU, scr); U.qhScreen.value = scr.texture;
    vpM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); U.qhU.value.set(vpM.elements, I.vp * 4); stats.ao++;
    if (vol && volOn) {
      const m = sun.shadow.map, u = mV.uniforms; u.uShOn.value = m && sun.castShadow ? 1 : 0; if (m) { u.tSh.value = m.texture; u.uSh.value.copy(sun.shadow.matrix); }
      uRes.value.set(v[0].width, v[0].height); fs.pass(mV, v[0]);
      const b = mB.uniforms; b.uK.value = 1; b.tP.value = v[0].texture; b.tA.value = v[0].texture; b.uD.value.set(1 / v[0].width, 0); fs.pass(mB, v[1]);
      const cur = 2 + (fr & 1), prv = 5 - cur; b.tA.value = v[1].texture; b.tP.value = v[prv].texture; b.uD.value.set(0, 1 / v[0].height); b.uK.value = reset ? 0.999 : 0.22; fs.pass(mB, v[cur]);
      pipeline.tVol.value = v[cur].texture; pipeline.vol.value = 1; stats.vol++;
    }
    reset = false;
  };
  return { stats, scr, ao: mA.uniforms.uAo.value, volU: mV?.uniforms.uV.value, reset() { reset = true; }, set khoiSang(v) { volOn = v; if (!v) pipeline.vol.value = 0; }, bytes: () => [zH, raw, ...h, scr, ...v].reduce((a, t) => a + rtBytes(t), 0) };
}
