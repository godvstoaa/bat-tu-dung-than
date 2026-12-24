// ============================================================================
//  MẶT NƯỚC DÙNG CHUNG (kênh, hào, kênh dẫn, sông, hồ): sóng dời đỉnh cùng công thức với water.js (WAVES, wind),
//  pháp tuyến hai lớp trôi theo dòng chảy, Fresnel / phản chiếu trời (PMREM). Đồng hồ nước chung: tick(t) mỗi khung.
//  Gợn chạm (uRipples): 8 vòng (x, z, t0, amp) ghi bởi ripple(x, z) — mọi mặt nước dùng chung một uniform
//  (vật liệu cache theo key nên KHÔNG được để per-key, kẻo hai hồ lệch nhịp gợn) → hồ sen nhoẻn thật.
// ============================================================================
import * as THREE from 'three';
import { WAVES, AMP, wind, setWaterTime, waterTime } from './water.js';

/** đồng hồ nước (giây) — world3d gọi tick mỗi khung; motion / thuyền đọc water.waterTime() để nổi khớp mặt sóng */
export const time = waterTime;
export const RIPPLE_N = 8, RIPPLE_LIFE = 1.7;
const SHARED = {
  uT: { value: 0 }, uWindA: { value: 0 },
  uRipples: { value: Array.from({ length: RIPPLE_N }, () => new THREE.Vector4(0, 0, -1e3, 0)) },
};
let ripNext = 0;
export function tick(t) { setWaterTime(t); SHARED.uT.value = t; SHARED.uWindA.value = wind(t).a; }
/** API gợn cho code khác gọi khi chạm nước: mặt nước (hồ, kênh, sông thế giới) nhoẻn vòng SÓNG THẬT tại (x, z) */
export function ripple(x, z, amp = 1) {
  const v = SHARED.uRipples.value[ripNext]; ripNext = (ripNext + 1) % RIPPLE_N;
  v.set(x, z, SHARED.uT.value, Math.min(1.5, Math.max(0.25, amp)));
}

/** GLSL: float wvH(vec2 p) — độ cao sóng chuẩn hoá (nhân biên độ ngoài), cùng hằng số với water.waveHeight;
 *  ripH/ripG — gợn chạm (dời đỉnh + độ dốc vòng loang), cộng TRỰC TIẾP (không nhân uAmp của từng loại nước) */
export const waveGLSL = () => `
uniform float uT; uniform float uWindA; uniform vec4 uRipples[${RIPPLE_N}];
float wvH(vec2 p) {
  float h = 0.0, c, s;
${WAVES.map((w) => `  c = cos(uWindA + ${w.ang.toFixed(4)}); s = sin(uWindA + ${w.ang.toFixed(4)}); h += ${w.a.toFixed(4)} * sin(${w.k.toFixed(5)} * (p.x * c + p.y * s) - ${w.w.toFixed(5)} * uT + ${w.ph.toFixed(4)});`).join('\n')}
  return h;
}
vec2 wvG(vec2 p) {
  vec2 g = vec2(0.0); float c, s, q;
${WAVES.map((w) => `  c = cos(uWindA + ${w.ang.toFixed(4)}); s = sin(uWindA + ${w.ang.toFixed(4)}); q = ${(w.a * w.k).toFixed(5)} * cos(${w.k.toFixed(5)} * (p.x * c + p.y * s) - ${w.w.toFixed(5)} * uT + ${w.ph.toFixed(4)}); g += vec2(q * c, q * s);`).join(String.fromCharCode(10))}
  return g;
}
float ripH(vec2 p) {
  float h = 0.0;
  for (int i = 0; i < ${RIPPLE_N}; i++) {
    vec4 r = uRipples[i];
    float age = uT - r.z, k = age / ${RIPPLE_LIFE.toFixed(1)};
    if (r.w > 0.001 && age > 0.0 && k < 1.0) {
      float rad = 0.22 + k * 2.6 * r.w;
      h += exp(-abs(distance(p, r.xy) - rad) * 7.0) * (1.0 - k) * r.w * 0.045;
    }
  }
  return h;
}
vec2 ripG(vec2 p) {
  vec2 g = vec2(0.0);
  for (int i = 0; i < ${RIPPLE_N}; i++) {
    vec4 r = uRipples[i];
    float age = uT - r.z, k = age / ${RIPPLE_LIFE.toFixed(1)};
    if (r.w > 0.001 && age > 0.0 && k < 1.0) {
      vec2 dv = p - r.xy; float d = max(length(dv), 1e-4), rad = 0.22 + k * 2.6 * r.w;
      g += (dv / d) * (-7.0 * exp(-abs(d - rad) * 7.0)) * (1.0 - k) * r.w * 0.045;
    }
  }
  return g;
}`;
export const SHARED_UNIFORMS = SHARED;

let NORMAL = null;
function waterNormal() {
  if (NORMAL) return NORMAL;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), img = g.createImageData(N, N);
  const waves = Array.from({ length: 9 }, (_, i) => ({ kx: Math.round(Math.cos(i * 2.4) * (2 + i)), kz: Math.round(Math.sin(i * 2.4) * (2 + i)), a: 1 / (1 + i * 0.6), p: i * 1.7 }));
  const H = (x, z) => waves.reduce((s2, w) => s2 + w.a * Math.sin(((w.kx * x + w.kz * z) / N) * Math.PI * 2 + w.p), 0);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const dx = H(x + 1, z) - H(x - 1, z), dz = H(x, z + 1) - H(x, z - 1), l = Math.hypot(dx * 6, dz * 6, 1), o = (z * N + x) * 4;
    img.data[o] = 128 + (-dx * 6 / l) * 127; img.data[o + 1] = 128 + (-dz * 6 / l) * 127; img.data[o + 2] = 128 + (1 / l) * 127; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0); NORMAL = new THREE.CanvasTexture(c); NORMAL.wrapS = NORMAL.wrapT = THREE.RepeatWrapping;
  return NORMAL;
}

const CACHE = new Map();
/**
 * Vật liệu mặt nước cho lưới đặt sẵn (kênh / hào / hồ): đỉnh dời theo sóng + gợn chạm (lưới cần đủ ô — ≤ 4 m),
 * pháp tuyến trôi theo hướng dòng chảy flow (vec2 thế giới, m/s). kind → biên độ AMP.
 * Hồ (kind 'pond'): thêm màu sâu/nông + bọt ven bờ theo khoảng cách mép lưới (vShore từ uv — không cần attribute).
 */
export function waterMaterial({ kind = 'canal', flow = [0, 0], color = '#173c42', tile = 1 } = {}) {
  const key = `${kind}:${flow.join(',')}:${color}:${tile}`;
  if (CACHE.has(key)) return CACHE.get(key);
  // (phản chiếu vừa phải: clearcoat 1 + nhám 0,05 làm mặt kênh loang lổ trắng như giấy bạc dưới trời sáng)
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.16, metalness: 0.02, clearcoat: 0.35, clearcoatRoughness: 0.12, normalMap: waterNormal(), normalScale: new THREE.Vector2(0.16, 0.16), envMapIntensity: 0.65, transparent: true, opacity: 0.92 });
  m.defines = { ...m.defines, QH_WATER: '', QH_SSR: '' }; // Quang Học: soi bóng cảnh thật (quanghoc/surface.js)
  const U = { uAmp: { value: AMP[kind] ?? 0.1 }, uFlow: { value: new THREE.Vector2(flow[0], flow[1]) }, uTile: { value: tile } };
  const pond = kind === 'pond';
  const shoreGLSL = pond ? `
    float shoreK = smoothstep(0.05, 0.6, vShore);
    vec3 shallowC = vec3(0.16, 0.34, 0.30), deepC = vec3(0.035, 0.115, 0.105);
    diffuseColor.rgb = mix(shallowC, deepC, shoreK);
    float foam = (1.0 - smoothstep(0.02, 0.3, vShore)) * (0.55 + 0.45 * sin(vWP.x * 2.7 + vWP.y * 2.2 + uT * 1.5));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.93, 0.90), clamp(foam, 0.0, 1.0) * 0.75);` : '';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, SHARED, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${waveGLSL()}\nuniform float uAmp; varying vec2 vWP; varying float vShore;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
{ vec2 wp0 = (modelMatrix * vec4(position, 1.0)).xz;
  vec2 wg = wvG(wp0) * uAmp + ripG(wp0);
  objectNormal = normalize(vec3(-wg.x, 1.0, -wg.y)); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vec4 wpos = modelMatrix * vec4(transformed, 1.0); vWP = wpos.xz;
vShore = 1.0 - max(abs(uv.x - 0.5), abs(uv.y - 0.5)) * 2.0;
transformed.y += wvH(wpos.xz) * uAmp + ripH(wpos.xz);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uT; uniform vec2 uFlow; uniform float uTile; varying vec2 vWP; varying float vShore;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n{${shoreGLSL}\n}`)
      .replace('#include <normal_fragment_maps>', `
      { vec2 fl = uFlow * uT * 0.12;
        vec2 uvA = vWP / (13.0 * uTile) + vec2(uT * 0.011, uT * 0.007) - fl * 0.6, uvB = vec2(vWP.x * 0.8 - vWP.y * 0.6, vWP.x * 0.6 + vWP.y * 0.8) / (5.9 * uTile) + vec2(-uT * 0.009, uT * 0.014) - fl;
        vec3 nA = texture2D(normalMap, uvA).xyz * 2.0 - 1.0, nB = texture2D(normalMap, uvB).xyz * 2.0 - 1.0;
        vec3 mapN = normalize(vec3((nA.xy + nB.xy) * normalScale, nA.z * nB.z));
        normal = normalize(tbn * mapN); }`);
  };
  // pond có GLSL bờ riêng (vShore dùng trong fragment) → key cache chương trình phải khác loại khác
  m.customProgramCacheKey = () => `water-shared-v5${pond ? '-pond' : ''}`;
  if (pond) { m.color.set('#1d4a44'); m.normalScale.set(0.28, 0.28); m.opacity = 0.78; m.envMapIntensity = 0.9; m.roughness = 0.07; m.clearcoat = 0.25; } // hồ sen: phản chiếu đèn + trời rõ, nước trong thấy cá, bọt ven bờ
  CACHE.set(key, m);
  return m;
}
