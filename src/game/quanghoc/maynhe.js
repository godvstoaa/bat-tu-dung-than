// ============================================================================
//  QUANG HỌC › MÂY NHẸ — mây quanh đảo bay cho mức thấp và điện thoại (không có ống hậu kỳ, không có nhiễu 3D để dò tia như mayle.js)
//
//  Trước: mỗi cụm là một quả cầu bẹp trong suốt, chồng lên nhau thành đĩa phẳng.
//  · lúc nạp (một lần, trên GPU): dò tia 4 dáng mây tích (cầu chồng + nhiễu bông), ghi lại nắng tới từng chỗ từ SÁU hướng (phải, trái, trên, dưới, sau, trước)
//    và độ đục. Cách «six-way lighting» của khói trong game (Unity VFX Graph 2022, Unreal 5): giữ được khối, ruột tối, viền sáng khi ngược nắng.
//  · lúc chơi: mỗi cụm là một tấm quay về mắt, HAI lần đọc ảnh rồi trộn theo hướng nắng thật → đổi giờ, đổi góc nhìn là đổi sáng, không dò tia.
//  Hình của tấm lấy theo bóng của đúng ellipsoid cụm mây (mayle.js) nên nhìn ngang thì dẹt, ngước lên từ phố thì tròn đầy.
// ============================================================================
import * as THREE from 'three';
import { U, I, N_U, FOG_FN } from './chunks.js';
import { ghiKho } from './gpu.js';
import { LOCAL, boCum } from './mayle.js';
import { rng } from '../textures.js';

const N = 4, OW = 384, OH = 192; // số dáng · cỡ ô (điểm ảnh)
export const CAU = 26;
/** Các quả cầu của một dáng mây: hàng đáy to, hàng giữa, chóp, rồi cục nhỏ mọc trên lưng cục lớn. Hộp chứa: x ±1,1 · y ±0,5 · z ±0,6. */
export function cauMay(hat) {
  const r = rng(hat), B = [], them = (n, x0, y0, y1, r0, r1, zz) => { for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n * 2 - 1) * x0 + (r() - 0.5) * x0 * 0.5 / n * 2, k = 1 - 0.45 * Math.abs(x); B.push([x, y0 + r() * (y1 - y0), (r() - 0.5) * zz, (r0 + r() * (r1 - r0)) * k]); } };
  them(7, 0.72, -0.20, -0.10, 0.28, 0.38, 0.26); them(4, 0.44, -0.04, 0.06, 0.24, 0.33, 0.30); them(2, 0.20, 0.08, 0.13, 0.20, 0.27, 0.16);
  const lech = (r() - 0.5) * 0.34; for (const b of B) if (b[1] > 0) b[0] += lech; // chóp không nằm giữa
  for (let i = 0; B.length < CAU; i++) { const m = B[Math.floor(r() * 13)], a = (r() * 1.3 - 0.15) * Math.PI, g = (r() - 0.5) * 1.6, k = m[3] * (0.78 + r() * 0.14), b = [m[0] + Math.cos(a) * Math.cos(g) * k, m[1] + Math.sin(a) * Math.cos(g) * k, m[2] + Math.sin(g) * k, m[3] * (0.34 + r() * 0.26)]; if (i > 400 || (Math.abs(b[0]) + b[3] < 1.0 && b[1] + b[3] < 0.46 && b[1] - b[3] > -0.44 && Math.abs(b[2]) + b[3] < 0.56)) B.push(b); }
  return B;
}
const NUONG = /* glsl */`
uniform vec4 uB[${CAU}]; uniform vec3 uH; varying vec2 vUv;
const mat3 X1 = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.00, 0.48, 0.64, 0.60), X2 = mat3(0.60, -0.64, 0.48, 0.00, 0.60, 0.80, -0.80, -0.48, 0.36); // xoay từng bậc nhiễu: hết sọc thẳng trục
float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
  return mix(mix(mix(h13(i), h13(i + e.yxx), f.x), mix(h13(i + e.xyx), h13(i + e.yyx), f.x), f.y), mix(mix(h13(i + e.xxy), h13(i + e.yxy), f.x), mix(h13(i + e.xyy), h13(i + e.yyy), f.x), f.y), f.z); }
float bong(vec3 p) { return 1.0 - abs(vn(p) * 2.0 - 1.0); } // nhiễu bông: gờ tròn, khe hẹp
float khoi(vec3 p) { float s = -1.0; for (int i = 0; i < ${CAU}; i++) s = max(s, 1.0 - length(p - uB[i].xyz) / (uB[i].w * 1.16)); return s - max(0.0, -0.30 - p.y) * 2.6; } // đáy hơi phẳng
float dac(vec3 p, bool ky) {
  float s = khoi(p); if (s < 0.02) return 0.0; vec3 q = X1 * (p + uH), w = X2 * q, x = X1 * w; float e = 0.46 * (1.0 - bong(q * 3.7)) + 0.30 * (1.0 - bong(w * 8.1 + 3.1));
  if (ky) e += 0.20 * (1.0 - bong(x * 17.0 + 7.7)) + 0.12 * (1.0 - bong(X2 * x * 35.0)) + 0.07 * (1.0 - vn(x * 71.0)); else e += 0.18;
  return clamp((s * 1.95 - e * (1.0 - 0.45 * smoothstep(0.15, 0.55, s))) * 2.4, 0.0, 1.0);
}
float toi(vec3 p, vec3 l, float n) { float od = n, a = 0.0, h = 0.030; for (int i = 0; i < 6; i++) { od += dac(p + l * (a + h * 0.5), false) * h; a += h; h *= 1.55; } od *= 9.0; /* n: nắng từ SAU tới phải xuyên thêm một lớp mỏng, không thì viền mây ngược trăng sáng như vẽ nét */ return (exp(-od) + 0.42 * exp(-od * 0.30) + 0.13 * exp(-od * 0.08)) / 1.55; }
void main() {
  bool trai = vUv.x < 0.5; vec2 uv = vec2(fract(vUv.x * 2.0), vUv.y); vec3 p = vec3((uv.x - 0.5) * 2.2, uv.y - 0.5, 0.6), C = vec3(0.0); float T = 1.0, sg = trai ? 1.0 : -1.0; const float B = 48.0, dz = 1.2 / B;
  for (float i = 0.0; i < B; i++) {
    p.z = 0.6 - (i + 0.5) * dz; float k = dac(p, true); if (k <= 0.004) continue; float st = exp(-k * 21.0 * dz), w = T * (1.0 - st) * (1.0 - 0.45 * exp(-k * 5.0)); T *= st;
    for (int h = 0; h < 3; h++) { vec3 l = h == 0 ? vec3(1.0, 0.0, 0.0) : h == 1 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, -1.0); C += w * toi(p, l * sg, h == 2 && trai ? 0.15 : 0.0) * abs(l); } if (T < 0.015) break; // gọi một chỗ trong vòng lặp: viết sáu lần thì biên dịch gấp ba
  }
  gl_FragColor = vec4(C, 1.0 - T); // màu đã nhân độ đục: thu nhỏ (mip) không bị viền
}`;
const V = /* glsl */`
attribute vec4 aC, aR, aD; uniform highp vec4 qhU[${N_U}]; uniform float uT; varying vec2 vQ; varying vec3 vOff; flat varying vec4 vS; flat varying vec3 vL;
void main() {
  float a = aR.w, c = cos(a), s = sin(a); vec3 o = aC.xyz; o.xz += vec2(0.92, 0.39) * sin(uT * 0.021 * aD.x + aD.y) * aD.z; o.y += sin(uT * 0.043 + aD.y * 1.7) * aR.y * 0.05;
  vec3 C = (modelMatrix * vec4(o, 1.0)).xyz, f = cameraPosition - C; float D = length(f); f /= max(D, 0.01);
  vec3 tr = normalize(mix(vec3(0.0, 1.0, 0.0), vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), smoothstep(0.86, 0.98, abs(f.y)))), r = normalize(cross(tr, f)), u = cross(f, r); // nhìn thẳng đứng: lấy trục đứng của máy quay
  // nửa bề rộng, nửa bề cao của bóng ellipsoid theo hai trục của tấm
  #define ELP(v) length(vec3(c * v.x - s * v.z, v.y, s * v.x + c * v.z) * aR.xyz)
  float W = ELP(r) * 1.10, H = ELP(u) * 1.22, mir = fract(aC.w * 11.31) < 0.5 ? 1.0 : -1.0; vec3 w = C + r * (position.x * W) + u * (position.y * H) + f * min(min(W, H) * 0.45, D * 0.4);
  vQ = position.xy; vOff = w - cameraPosition; vec3 L = qhU[${I.light}].xyz; vL = vec3(dot(L, r) * mir, dot(L, u), dot(L, f)); vS = vec4(mir, floor(fract(aC.w * 3.77) * ${N}.0), aD.w * smoothstep(0.7, 2.1, D / max(W, H)), 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const F = /* glsl */`
uniform highp vec4 qhU[${N_U}]; uniform highp sampler2DArray qhField; uniform sampler2D tMay; uniform vec3 uCloudSun, uCloudAmb, uTint; uniform float uTintK; varying vec2 vQ; varying vec3 vOff; flat varying vec4 vS; flat varying vec3 vL;
${FOG_FN}
float hg(float c, float g) { return (1.0 - g * g) / (12.566371 * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
void main() {
  vec2 uv = vec2(vQ.x * vS.x * 0.25 + 0.25, (vQ.y * 0.5 + 0.5 + vS.y) / ${N}.0); vec4 a = texture2D(tMay, uv), b = texture2D(tMay, uv + vec2(0.5, 0.0)); float al = a.a * vS.z; if (al < 0.004) discard;
  float dist = length(vOff), c = dot(vOff / dist, qhU[${I.light}].xyz), li = dot(vL * vL, vec3(vL.x > 0.0 ? a.r : b.r, vL.y > 0.0 ? a.g : b.g, vL.z > 0.0 ? b.b : a.b)) * 1.55 * min(mix(hg(c, 0.62), hg(c, -0.15), 0.45), 0.24);
  vec3 col = (uCloudSun * li + uCloudAmb * (a.a * 0.46 + a.g * 0.46 + b.g * 0.08)) * mix(vec3(1.0), uTint, uTintK), T = qhAirT(vOff, dist); col = col / a.a * T + qhAirColor(vOff / dist) * (1.0 - T);
  gl_FragColor = vec4(col, al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= gl_FragColor.a; // nhân sau khi đổi màu: vẽ thẳng ra màn hình cũng đúng
}`;

/** @param shared { uCloudSun, uCloudAmb } */
export function createMayNhe({ renderer, fs, camera, shared }) {
  const tam = new THREE.WebGLRenderTarget(OW * 2, OH * N, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace }); tam.texture.name = 'qh-may-nhe'; tam.texture.anisotropy = 2;
  const nuong = ghiKho(new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: NUONG, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
    uniforms: { uB: { value: Array.from({ length: CAU }, () => new THREE.Vector4()) }, uH: { value: new THREE.Vector3() } } }));
  const uT = { value: 0 }, live = new Set(); let i = 0;
  LOCAL.banks = (items, { name = 'qh-may', renderOrder = 3, tint = null, keep = 1 } = {}) => {
    const mat = new THREE.ShaderMaterial({ name: 'QuangHocMayNhe', vertexShader: V, fragmentShader: F, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { qhU: U.qhU, qhField: U.qhField, tMay: { value: tam.texture }, ...shared, uT, uTint: tint?.color || { value: new THREE.Color(1, 1, 1) }, uTintK: tint?.k || { value: 0 } } });
    const b = boCum({ items, keep, khuon: new THREE.PlaneGeometry(2, 2), mat, camera, name, renderOrder }); b.meshes[0].visible = i >= N; live.add(b.meshes[0]); return b;
  };
  return {
    done: false, stats: LOCAL.stats, texture: tam.texture,
    /** Nướng một dáng mỗi lần gọi (lúc nạp, khi luồng chính rảnh). Chương trình chưa biên dịch xong thì đợi lượt sau, không bắt luồng chính đứng chờ. */
    step() {
      const p = renderer.properties.get(nuong).currentProgram; if (p && !p.isReady() && (this.cho = (this.cho || 0) + 1) < 600) return;
      const B = cauMay(71 + i * 13); nuong.uniforms.uB.value.forEach((v, k) => v.fromArray(B[k])); nuong.uniforms.uH.value.set(i * 5.3 + 1.7, i * 2.9, i * 7.1);
      const cu = renderer.getRenderTarget(); tam.viewport.set(0, OH * i, OW * 2, OH); tam.scissor.copy(tam.viewport); tam.scissorTest = true; fs.begin(); fs.pass(nuong, tam); fs.end(cu);
      if (++i >= N) { this.done = true; for (const m of live) m.visible = true; nuong.dispose(); LOCAL.stats.nuong = N; }
    },
    update(t) { uT.value = t; },
  };
}
