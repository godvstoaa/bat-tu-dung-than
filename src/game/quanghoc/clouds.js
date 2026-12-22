// ============================================================================
//  QUANG HỌC › MÂY THỂ TÍCH vẽ rải nhiều khung vào ảnh toàn cảnh bát diện (nửa cầu trên)
//
//  Mỗi khung chỉ dò tia 1/16 ảnh (một ô 256×256) nên mây có khối, có viền sáng, có đáy tối mà tốn dưới 0,5 ms. Ảnh lưu bốn số
//  không màu — phần nắng tán xạ, phần trời tán xạ, quãng xa, độ trong — màu nắng / trời nhân lúc vẽ vòm, nên đổi giờ là mây đổi màu ngay.
//  Nhiễu 3D 64³ (Perlin–Worley lặp được) sinh trên GPU lúc vào game: 0 byte tải thêm.
//  Bóng mây: cùng hàm mật độ chiếu xuống đất thành ảnh 256² phủ 8 km quanh người chơi, trôi theo gió.
// ============================================================================
import * as THREE from 'three';
import { fsMat, rt, rtBytes } from './gpu.js';
import { I, setU } from './chunks.js';

const F_NOISE = /* glsl */`varying vec2 vUv; uniform float uZ;
vec3 h3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
float perlin(vec3 x, float f) { x *= f; vec3 i = floor(x), t = fract(x), u = t * t * t * (t * (t * 6.0 - 15.0) + 10.0); float r = 0.0;
  for (int k = 0; k < 8; k++) { vec3 o = vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1)), g = h3(mod(i + o, f)) * 2.0 - 1.0; vec3 w = mix(1.0 - u, u, o); r += dot(g, t - o) * w.x * w.y * w.z; } return r; }
float worley(vec3 x, float f) { x *= f; vec3 i = floor(x), t = fract(x); float m = 1.0;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) { vec3 o = vec3(float(a), float(b), float(c)), d = o + h3(mod(i + o, f)) - t; m = min(m, dot(d, d)); } return 1.0 - sqrt(m); }
float wf(vec3 p, float f) { return worley(p, f) * 0.625 + worley(p, f * 2.0) * 0.25 + worley(p, f * 4.0) * 0.125; }
void main() {
  vec3 p = vec3(vUv, uZ); float n = 0.0, a = 1.0, f = 4.0; for (int i = 0; i < 4; i++) { n += perlin(p, f) * a; a *= 0.5; f *= 2.0; } n = clamp(n * 0.62 + 0.5, 0.0, 1.0);
  float w = wf(p, 4.0), pw = clamp((n - (w - 1.0)) / (2.0 - w) , 0.0, 1.0);
  gl_FragColor = vec4(pw, wf(p, 8.0), n, worley(p, 3.0));
}`;
const DENS = /* glsl */`
uniform highp sampler3D tN; uniform vec4 uW; // xy gió (km), z độ phủ, w thời gian
const float C0 = 1.35, C1 = 3.6;            // đáy / đỉnh tầng mây (km)
float rm(float v, float a, float b, float c, float d) { return c + clamp((v - a) / (b - a), 0.0, 1.0) * (d - c); }
float cover(vec2 p) { vec2 q = (p + uW.xy) * 0.021; float a = textureLod(tN, vec3(q, 0.23), 0.0).b, b = textureLod(tN, vec3(q * 2.7 + 0.31, 0.61), 0.0).b; return a * 0.62 + b * 0.38; }
float dens(vec3 p, float h, bool hi) {
  float cv = smoothstep(uW.z, uW.z + 0.20, cover(p.xz)); if (cv < 0.01) return 0.0;
  float top = mix(0.35, 1.0, cv), g = smoothstep(0.0, 0.10, h) * (1.0 - smoothstep(top * 0.45, top, h));
  vec3 q = p + vec3(uW.x, 0.0, uW.y); float b = textureLod(tN, q * 0.135, 0.0).r, d = rm(b, 1.0 - 0.72 * cv * g, 1.0, 0.0, 1.0); if (d <= 0.0) return 0.0;
  if (hi) { float e = textureLod(tN, q * vec3(0.62, 0.8, 0.62) + 0.17, 0.0).g; d = rm(d, mix(e, 1.0 - e, clamp(1.0 - h * 3.0, 0.0, 1.0)) * 0.42, 1.0, 0.0, 1.0); }
  return d * cv;
}`;
const F_MARCH = (S, L) => /* glsl */`varying vec2 vUv; ${DENS}
uniform vec3 uL; uniform float uJ;
const float R = 6360.0;
float shell(float y, float H) { return -R * y + sqrt(R * R * y * y + 2.0 * R * H + H * H); }
float hg(float c, float g) { return (1.0 - g * g) / (12.566371 * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
void main() {
  vec2 u = vUv * 2.0 - 1.0, q = vec2(u.x + u.y, u.x - u.y) * 0.5; float y = 1.0 - abs(q.x) - abs(q.y);
  if (y <= 0.002) { gl_FragColor = vec4(0.0, 0.0, 60.0, 1.0); return; }
  vec3 d = normalize(vec3(q.x, y, q.y)); float a = shell(d.y, C0), b = min(shell(d.y, C1), a + 26.0), n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uJ);
  float dt = (b - a) / ${S.toFixed(1)}, T = 1.0, sun = 0.0, amb = 0.0, zd = 0.0, zw = 0.0, c = dot(d, uL);
  float p0 = mix(hg(c, 0.78), hg(c, -0.22), 0.42), p1 = mix(hg(c, 0.42), hg(c, -0.12), 0.45);
  if (a < 95.0) for (int i = 0; i < ${S}; i++) {
    float t = a + (float(i) + n) * dt; vec3 p = d * t; float alt = p.y + dot(p.xz, p.xz) / (2.0 * R), h = clamp((alt - C0) / (C1 - C0), 0.0, 1.0); p.y = alt;
    float s = dens(p, h, true); if (s <= 0.004) continue;
    float od = 0.0, ls = 0.09; vec3 lp = p; for (int k = 0; k < ${L}; k++) { lp += uL * ls; float lh = (lp.y - C0) / (C1 - C0); if (lh > 1.0) break; od += dens(lp, clamp(lh, 0.0, 1.0), k < 2) * ls; ls *= 1.9; }
    float e = s * 9.0, st = exp(-e * dt), o = od * 9.0;
    // tán xạ nhiều lần gần đúng: hai quãng tám, quãng sau tắt chậm và toả đều hơn; viền «bột» tối ở mặt đón nắng mỏng
    float li = (exp(-o) * p0 + 0.52 * exp(-o * 0.28) * p1 + 0.20 * exp(-o * 0.07) * 0.0796) * (1.0 - 0.55 * exp(-e * 0.9));
    float w = T * (1.0 - st); sun += w * li; amb += w * (0.30 + 0.70 * h); zd += w * t; zw += w; T *= st; if (T < 0.015) { T = 0.0; break; }
  }
  // tơ mây tầng cao 8 km: mỏng, kéo sợi theo gió
  float ta = shell(d.y, 8.0); vec2 cp = d.xz * ta + uW.xy * 1.6; vec2 cq = vec2(cp.x * 0.012 + cp.y * 0.004, cp.y * 0.034 - cp.x * 0.010);
  float ci = textureLod(tN, vec3(cq, 0.4), 0.0).b * 0.6 + textureLod(tN, vec3(cq * vec2(2.3, 3.7) + 0.2, 0.8), 0.0).b * 0.4; ci = smoothstep(0.53, 0.86, ci) * 0.42 * smoothstep(0.02, 0.22, d.y);
  sun += T * ci * (mix(hg(c, 0.7), 0.0796, 0.6)) * 0.9; amb += T * ci * 0.5; zd += T * ci * ta; zw += T * ci; T *= 1.0 - ci * 0.7;
  gl_FragColor = vec4(sun, amb, zw > 0.001 ? zd / zw : 60.0, T);
}`;
const F_SHADOW = /* glsl */`varying vec2 vUv; ${DENS} uniform vec3 uL; uniform vec4 uO;
void main() { vec2 w = (uO.xy + vUv * uO.z) * 0.001; float od = 0.0; vec3 l = uL / max(uL.y, 0.22);
  for (int i = 0; i < 6; i++) { float h = (float(i) + 0.5) / 6.0, y = mix(C0, C1, h); od += dens(vec3(w.x + l.x * y, y, w.y + l.z * y), h, false); }
  gl_FragColor = vec4(mix(1.0, exp(-od * 1.9), 0.86), 0.0, 0.0, 1.0); }`;

export function createClouds({ renderer, fs, field, size = 1024 }) {
  const n3 = new THREE.WebGL3DRenderTarget(64, 64, 64, { depthBuffer: false });
  Object.assign(n3.texture, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, generateMipmaps: false, name: 'qh-noise3' });
  const pano = rt(size, size, { name: 'qh-cloud' }), TILE = size >> 2;
  const tN = { value: n3.texture }, uW = { value: new THREE.Vector4(0, 0, 0.47, 0) }, uL = { value: new THREE.Vector3(0, 1, 0) }, uJ = { value: 0 };
  const mN = fsMat(F_NOISE, { uZ: { value: 0 } });
  const mM = fsMat(size >= 1024 ? F_MARCH(30, 5) : F_MARCH(20, 4), { tN, uW, uL, uJ }, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendSrcAlpha: THREE.ConstantAlphaFactor, blendDstAlpha: THREE.OneMinusConstantAlphaFactor });
  mM.blendAlpha = 1;
  const mS = fsMat(F_SHADOW, { tN, uW, uL, uO: { value: new THREE.Vector4() } });
  // thứ tự ô: xoắn từ giữa ra để đỉnh trời và chân trời đều được làm mới xen kẽ
  const order = [5, 10, 0, 15, 6, 9, 3, 12, 1, 14, 7, 8, 2, 13, 4, 11];
  let init = false, k = 0, first = true, t = 0; const stats = { tiles: 0, full: 0, shadow: 0 }, last = new THREE.Vector3(9, 9, 9), so = { x: 1e9, z: 1e9, t: -99, wx: 0, wz: 0 };
  const wind = new THREE.Vector2(0, 0), SZ = 8192;
  const tile = (i, alpha) => { const x = (i % 4) * TILE, y = (i >> 2) * TILE; pano.viewport.set(x, y, TILE, TILE); pano.scissor.set(x, y, TILE, TILE); pano.scissorTest = true; mM.blendAlpha = alpha; tileUv.set(x / size, y / size, TILE / size, TILE / size); fs.pass(mM, pano); stats.tiles++; };
  // vUv phải là uv của CẢ ảnh dù chỉ vẽ một ô
  const tileUv = new THREE.Vector4(0, 0, 1, 1); mM.uniforms.uTile = { value: tileUv };
  mM.vertexShader = 'uniform vec4 uTile; varying vec2 vUv; void main(){ vUv = uTile.xy + (position.xy * 0.5 + 0.5) * uTile.zw; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  function shadow(x, z) {
    const N = field.target.width, w = N >> 2, tg = field.target; so.x = x; so.z = z; so.t = t; so.wx = wind.x; so.wz = wind.y;
    mS.uniforms.uO.value.set(x - SZ / 2, z - SZ / 2, SZ, 0); tg.viewport.set(N / 2, N * 0.75, w, w); tg.scissor.set(N / 2, N * 0.75, w, w); tg.scissorTest = true;
    fs.pass(mS, tg, 4); tg.viewport.set(0, 0, N, N); tg.scissor.set(0, 0, N, N); tg.scissorTest = false; stats.shadow++;
  }
  return {
    texture: pano.texture, noise: n3.texture, stats, uW: uW.value, bytes: () => rtBytes(pano) + 64 ** 3 * 4,
    invalidate() { first = true; },
    update({ dir, dt, x, z, strength }) {
      t += dt; wind.x += dt * 0.011; wind.y += dt * 0.0046; // ~12 m/s, đơn vị km — cùng hướng gió chung của game
      fs.begin();
      if (!init) { init = true; for (let i = 0; i < 64; i++) { mN.uniforms.uZ.value = (i + 0.5) / 64; fs.pass(mN, n3, i); } }
      uW.value.x = wind.x; uW.value.y = wind.y; uL.value.copy(dir);
      const jump = first || last.angleTo(dir) > 0.06;
      if (jump) { first = false; stats.full++; for (let j = 0; j < 3; j++) { uJ.value = j * 0.382; for (let i = 0; i < 16; i++) tile(i, j ? 1 / (j + 1) : 1); } last.copy(dir); }
      else { uJ.value = (uJ.value + 0.61803) % 1; tile(order[k], 0.17); k = (k + 1) % 16; if (k === 0) last.copy(dir); }
      pano.viewport.set(0, 0, size, size); pano.scissor.set(0, 0, size, size); pano.scissorTest = false;
      if (jump || t - so.t > 12 || Math.hypot(x - so.x, z - so.z) > 900) shadow(x, z);
      fs.end();
      // giữa hai lần dựng, bóng trượt đúng quãng gió đã thổi (mật độ chỉ tịnh tiến theo gió)
      setU(I.cloud, -(so.x - SZ / 2) + (wind.x - so.wx) * 1000, -(so.z - SZ / 2) + (wind.y - so.wz) * 1000, 1 / SZ, strength);
    },
  };
}
