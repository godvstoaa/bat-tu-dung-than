// QUANG HỌC › LUT khí quyển trên GPU (Hillaire 2020) + vòm trời + môi trường phản chiếu. Bản CPU cùng mô hình: atmos.js.
import * as THREE from 'three';
import { fsMat, rt } from './gpu.js';
import { ATM, MT_TROI } from './atmos.js';
import { U, I, N_U, GLSL_ATLAS } from './chunks.js';

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };
const cotMT = [0, 1, 2].map((c) => `vec3(${MT_TROI.map((r) => f(r[c]))})`).join(', '); // GLSL xếp theo cột
const MEDIUM = /* glsl */`
#define PI 3.14159265359
const float Rg = ${f(ATM.Rg)}, Rt = ${f(ATM.Rt)};
const vec3 bR = vec3(${ATM.bR.map(f)}), bO = vec3(${ATM.bO.map(f)});
uniform float uMie;
void medium(float h, out vec3 sR, out float sM, out vec3 ext) {
  float dR = exp(-h / ${f(ATM.HR)}), dM = exp(-h / ${f(ATM.HM)}) * uMie, dO = max(0.0, 1.0 - abs(h - 25.0) / 15.0);
  sR = bR * dR; sM = ${f(ATM.bMs)} * dM; ext = sR + vec3(${f(ATM.bMe)} * dM) + bO * dO;
}
float topD(float r, float mu) { return max(0.0, -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + Rt * Rt))); }
bool hitG(float r, float mu) { return mu < 0.0 && r * r * (mu * mu - 1.0) + Rg * Rg >= 0.0; }
float gndD(float r, float mu) { return -r * mu - sqrt(max(0.0, r * r * (mu * mu - 1.0) + Rg * Rg)); }
const float HH = ${Math.sqrt(ATM.Rt ** 2 - ATM.Rg ** 2).toFixed(6)};
vec2 tUv(float r, float mu) { float rho = sqrt(max(0.0, r * r - Rg * Rg)), d = topD(r, mu), a = Rt - r; return vec2((d - a) / (rho + HH - a), rho / HH); }
`;
const LOOK = /* glsl */`
uniform sampler2D tT, tM;
vec3 Tr(float r, float mu) { return hitG(r, mu) ? vec3(0.0) : textureLod(tT, clamp(tUv(r, mu), vec2(0.002, 0.008), vec2(0.998, 0.992)), 0.0).rgb; }
vec3 Ms(float r, float ms) { return textureLod(tM, clamp(vec2(ms * 0.5 + 0.5, (r - Rg) / (Rt - Rg)), vec2(0.016), vec2(0.984)), 0.0).rgb; }
`;

const F_TRANS = /* glsl */`varying vec2 vUv; ${MEDIUM}
void main() {
  float rho = HH * vUv.y, r = sqrt(rho * rho + Rg * Rg), a = Rt - r, b = rho + HH, d = a + vUv.x * (b - a);
  float mu = d == 0.0 ? 1.0 : clamp((HH * HH - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0), dt = topD(r, mu) / 40.0;
  vec3 s = vec3(0.0), sR, e; float sM;
  for (int i = 0; i < 40; i++) { float t = (float(i) + 0.5) * dt; medium(sqrt(r * r + t * t + 2.0 * r * mu * t) - Rg, sR, sM, e); s += e; }
  gl_FragColor = vec4(exp(-s * dt), 1.0);
}`;
const F_MS = /* glsl */`varying vec2 vUv; ${MEDIUM} uniform sampler2D tT;
vec3 Tr(float r, float mu) { return hitG(r, mu) ? vec3(0.0) : textureLod(tT, tUv(r, mu), 0.0).rgb; }
void main() {
  vec2 q = clamp((vUv * 32.0 - 0.5) / 31.0, 0.0, 1.0);
  float ms = q.x * 2.0 - 1.0, r = Rg + max(0.01, q.y * (Rt - Rg)), sx = sqrt(max(0.0, 1.0 - ms * ms));
  vec3 L = vec3(0.0), F = vec3(0.0), sR, e; float sM;
  for (int k = 0; k < 64; k++) {
    float y = 1.0 - (2.0 * float(k) + 1.0) / 64.0, a = float(k) * 2.399963, rr = sqrt(1.0 - y * y); vec3 d = vec3(cos(a) * rr, y, sin(a) * rr), T = vec3(1.0);
    bool g = hitG(r, y); float dt = (g ? gndD(r, y) : topD(r, y)) / 20.0;
    for (int i = 0; i < 20; i++) {
      float s = (float(i) + 0.5) * dt, ri = sqrt(r * r + s * s + 2.0 * r * y * s); medium(ri - Rg, sR, sM, e);
      vec3 sc = sR + sM, st = exp(-e * dt), In = (1.0 - st) / max(e, vec3(1e-7));
      L += T * sc * Tr(ri, (r * ms + s * (d.x * sx + d.y * ms)) / ri) * In / (4.0 * PI); F += T * sc * In; T *= st;
    }
    if (g) L += T * Tr(Rg, ms) * max(0.0, ms) * ${f(ATM.ground)} / PI;
  }
  L /= 64.0; F /= 64.0; gl_FragColor = vec4(L / (1.0 - F), 1.0);
}`;
const F_VIEW = /* glsl */`varying vec2 vUv; ${MEDIUM} ${LOOK} uniform vec3 uS; uniform vec2 uPx;
void main() {
  vec2 q = clamp((vUv * uPx - 0.5) / (uPx - 1.0), 0.0, 1.0);
  float v = q.y * 2.0 - 1.0, a = v * v, c = 1.0 - 2.0 * q.x * q.x, mu = sign(v) * a * (2.0 - a), hl = sqrt(max(0.0, 1.0 - mu * mu)); // nghịch đảo của qhSkyUv (chunks.js)
  vec3 s = vec3(sqrt(max(0.0, 1.0 - uS.y * uS.y)), uS.y, 0.0), d = vec3(hl * c, mu, hl * sqrt(max(0.0, 1.0 - c * c)));
  float r = Rg + 0.2; bool g = hitG(r, mu); float D = g ? gndD(r, mu) : topD(r, mu), c0 = dot(d, s), G = ${f(ATM.g)};
  float pR = 3.0 / (16.0 * PI) * (1.0 + c0 * c0), pM = 3.0 / (8.0 * PI) * (1.0 - G * G) / (2.0 + G * G) * (1.0 + c0 * c0) / pow(1.0 + G * G - 2.0 * G * c0, 1.5);
  vec3 L = vec3(0.0), T = vec3(1.0), sR, e; float sM, pt = 0.0;
  for (int i = 0; i < 36; i++) {
    float k = (float(i) + 1.0) / 36.0, t = D * k * k, dt = t - pt, s0 = pt + dt * 0.4; pt = t;
    float ri = sqrt(r * r + s0 * s0 + 2.0 * r * mu * s0); medium(ri - Rg, sR, sM, e);
    float mus = (r * s.y + s0 * c0) / ri; vec3 st = exp(-e * dt);
    vec3 S = Tr(ri, mus) * (sR * pR + sM * pM) + Ms(ri, mus) * (sR + sM);
    L += T * S * (1.0 - st) / max(e, vec3(1e-7)); T *= st;
  }
  if (g) L += T * Tr(Rg, s.y) * max(0.0, s.y) * ${f(ATM.ground)} / PI;
  L = max(mat3(${cotMT}) * L, vec3(0.02 * L.g)); // ba vạch phổ → sRGB (atmos.js)
  gl_FragColor = vec4(min(L, vec3(4.0)), 1.0);
}`;

export function createSky(renderer, fs, { half = THREE.HalfFloatType } = {}) {
  const tT = rt(256, 64, { type: half, name: 'qh-trans' }), tM = rt(32, 32, { type: half, name: 'qh-ms' });
  const uMie = { value: ATM.mie };
  const mT = fsMat(F_TRANS, { uMie }), mM = fsMat(F_MS, { uMie, tT: { value: tT.texture } });
  const mV = fsMat(F_VIEW, { uMie, tT: { value: tT.texture }, tM: { value: tM.texture }, uS: { value: new THREE.Vector3(0, 1, 0) }, uPx: { value: new THREE.Vector2(192, 108) } });
  let base = false; const stats = { base: 0, view: 0 };
  return {
    stats,
    /** Tính lại vòm trời cho hướng nắng `s`, ghi vào lớp ghép của trường (ô uv 0,5 · 0,5). */
    update(s, arrayRT, layer, w) {
      fs.begin();
      if (!base) { fs.pass(mT, tT); fs.pass(mM, tM); base = true; stats.base++; }
      const N = arrayRT.width, h = Math.round(w * 0.5625);
      mV.uniforms.uS.value.copy(s); mV.uniforms.uPx.value.set(w, h);
      arrayRT.viewport.set(N / 2, N / 2, w, h); arrayRT.scissor.set(N / 2, N / 2, w, h); arrayRT.scissorTest = true;
      fs.pass(mV, arrayRT, layer);
      arrayRT.viewport.set(0, 0, N, N); arrayRT.scissor.set(0, 0, N, N); arrayRT.scissorTest = false;
      fs.end(); stats.view++;
    },
    dispose() { tT.dispose(); tM.dispose(); },
  };
}

// --------------------------------------------------------------------------------------------------------- vòm trời
const DOME_V = 'varying vec3 vD; void main(){ vD = position; vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = vec4(c.xy, c.w * 0.99999, c.w); }';
export const SKY_PARS = /* glsl */`
uniform highp vec4 qhU[${N_U}]; uniform highp sampler2DArray qhField;
${GLSL_ATLAS}
vec3 qhSkyLut(vec3 d) {
  vec2 px = vec2(1.0, 0.5625) * qhU[${I.misc}].w, uv = clamp(qhSkyUv(d, qhU[${I.az}].xy) * px, vec2(0.5), px - 0.5) / qhU[${I.misc}].z;
  return textureLod(qhField, vec3(0.5 + uv, 4.0), 0.0).rgb;
}`;
/** Vòm trời ban ngày + chạng vạng từ LUT; đêm nhường cho vòm ngân hà cũ (alpha → 0). */
export function createDome(shared) {
  const m = new THREE.ShaderMaterial({
    name: 'QuangHocDome', side: THREE.BackSide, depthWrite: false, depthTest: true, transparent: true, fog: false, toneMapped: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { qhU: U.qhU, qhField: U.qhField, ...shared },
    vertexShader: DOME_V,
    fragmentShader: /* glsl */`
      varying vec3 vD; ${SKY_PARS}
      uniform vec3 uSunDir, uSunDisc, uCloudSun, uCloudAmb; uniform sampler2D tCloud; uniform float uCloudOn, uTime;
      vec2 octa(vec3 d) { vec2 p = d.xz / (abs(d.x) + abs(d.y) + abs(d.z)); return vec2(p.x + p.y, p.x - p.y) * 0.5 + 0.5; }
      void main() {
        vec3 d = normalize(vD), dh = normalize(vec3(d.x, max(d.y, 0.012), d.z));
        vec3 col = qhSkyLut(dh) * qhU[${I.sky}].rgb * qhU[${I.sky}].w;
        float c = dot(d, uSunDir), up = smoothstep(-0.006, 0.004, d.y);
        // đĩa nắng: mép tối dần (limb darkening) — sáng thật để bloom tự nở, không vẽ quầng giả
        float r = acos(clamp(c, -1.0, 1.0)) / 0.0072, mu = sqrt(max(0.0, 1.0 - r * r));
        vec3 disc = uSunDisc * step(r, 1.0) * (0.35 + 0.65 * mu) * up;
        float day = 1.0 - qhU[${I.art}].w, Tc = 1.0; vec3 cloud = vec3(0.0);
        if (uCloudOn > 0.0 && d.y > 0.0) {
          vec2 cu = octa(d), cp = 0.62 / vec2(textureSize(tCloud, 0)); vec4 cl = 0.25 * (textureLod(tCloud, cu + cp, 0.0) + textureLod(tCloud, cu - cp, 0.0) + textureLod(tCloud, cu + vec2(cp.x, -cp.y), 0.0) + textureLod(tCloud, cu + vec2(-cp.x, cp.y), 0.0)); /* lọc hình lều 3×3: xoá vân nhiễu rải khung */ float k = smoothstep(0.0, 0.035, d.y) * uCloudOn, air = exp(-cl.b * 0.030) * k; // mây xa tan vào màu trời
          Tc = 1.0 - air * (1.0 - cl.a); cloud = (uCloudSun * cl.r + uCloudAmb * cl.g) * air;
        }
        // nhân sẵn alpha: ngày phủ kín vòm cũ; đêm chỉ còn mây, vòm ngân hà + sao lộ ra ở chỗ trời quang
        gl_FragColor = vec4((col + disc) * day * Tc + cloud, 1.0 - (1.0 - day) * Tc);
        #ifdef TONE_MAPPING // vẽ thẳng ra màn hình (mức thấp): phơi sáng + đường cong + sRGB như mọi vật khác. Thiếu khối này trời ban ngày ra màu chàm thẫm (23/12)
          float al = max(gl_FragColor.a, 1e-3); gl_FragColor.rgb = linearToOutputTexel(vec4(toneMapping(gl_FragColor.rgb / al), 1.0)).rgb * gl_FragColor.a;
        #endif
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), m);
  mesh.name = 'qh-dome'; mesh.frustumCulled = false; mesh.renderOrder = -16; mesh.matrixAutoUpdate = false; // vẽ sau sao (−19) và trăng (−18): mây che được cả hai
  return mesh;
}
/** Cảnh nguồn cho PMREM: nửa trên là trời (không đĩa nắng — nắng đã có đèn hướng), nửa dưới là đất nhận trời. */
export function createEnvScene() {
  const u = { qhU: U.qhU, qhField: U.qhField, uGround: { value: new THREE.Color(0.1, 0.1, 0.1) }, uCover: { value: new THREE.Vector4(0, 0, 0, 0) } };
  const m = new THREE.ShaderMaterial({
    name: 'QuangHocEnv', side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: u,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; ${SKY_PARS} uniform vec3 uGround; uniform vec4 uCover;
      void main() { vec3 d = normalize(vD); vec3 s = min(qhSkyLut(normalize(vec3(d.x, max(d.y, 0.02), d.z))) * qhU[${I.sky}].rgb, vec3(0.35)); s = mix(s, uCover.rgb, uCover.a * smoothstep(0.0, 0.25, d.y));
        gl_FragColor = vec4(mix(uGround, s, smoothstep(-0.05, 0.03, d.y)), 1.0); }`,
  });
  const s = new THREE.Scene(); const mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), m); s.add(mesh);
  return { scene: s, u };
}
