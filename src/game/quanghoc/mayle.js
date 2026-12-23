// ============================================================================
//  QUANG HỌC › MÂY CỤC BỘ — mây ôm đảo bay và biển mây tầng trời, dò tia trong khối (thay lưới «cumulus» bẹt và tấm FBM phẳng)
//
//  · cụm mây: mỗi cụm một ellipsoid, 10 bước dò, nhiễu 3D chung với mây trời; nắng qua mây tính theo quãng đường còn lại tới mặt ellipsoid
//  · biển mây: một đĩa tròn, dò tia xuống lớp dày 45–70 m, có đỉnh sáng, khe tối, thấy đất qua chỗ hở
//  Màu nắng / trời lấy cùng uniform với vòm mây nên đổi giờ là đổi màu cùng lúc. Che khuất hai tầng: (1) ghi độ sâu của MẶT TRƯỚC đám mây để card so với
//  độ sâu khung này: người, nhà đứng trước mây luôn thắng, kể cả lúc vừa cắt cảnh; (2) vật nằm TRONG mây: hỏi độ sâu khung trước tại đúng điểm thế giới
//  (chiếu lại bằng ma trận khung trước) để cắt ngắn tia, chỗ giao mềm.
// ============================================================================
import * as THREE from 'three';
import { U, I, N_U, FOG_FN } from './chunks.js';

/** sky-aaa.js hỏi ở đây: có thì trả mây khối, không thì dựng lưới cũ. */
export const LOCAL = { banks: null, sea: null, stats: { puffs: 0, groups: 0, sorts: 0, seas: 0 } };

const PARS = /* glsl */`
uniform highp vec4 qhU[${N_U}]; uniform highp sampler2DArray qhField; uniform highp sampler2D qhZ; uniform highp sampler3D tN;
uniform vec3 uCloudSun, uCloudAmb, uTint; uniform float uT, uTintK;
${FOG_FN}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float hg(float c, float g) { return (1.0 - g * g) / (12.566371 * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
// quãng tới vật chắn đầu tiên dọc tia, theo độ sâu khung trước
float scene(vec3 ro, vec3 rd, float t) {
  t = max(t, 2.0); vec4 c = mat4(qhU[${I.vp}], qhU[${I.vp + 1}], qhU[${I.vp + 2}], qhU[${I.vp + 3}]) * vec4(ro + rd * t, 1.0); if (c.w < 0.05) return 1e6;
  vec2 uv = c.xy / c.w * 0.5 + 0.5; if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return 1e6;
  float z = textureLod(qhZ, uv, 0.0).r; return z > 1300.0 ? 1e6 : z / c.w * t;
}
flat varying vec2 vPz; // hai số của ma trận chiếu: khoảng cách → độ sâu
float doSau(vec3 p) { float z = min((viewMatrix * vec4(p, 1.0)).z, -0.02); return clamp((vPz.x * z + vPz.y) / -z * 0.5 + 0.5, 0.0, 1.0); }
vec4 finish(vec3 col, float a, vec3 off) { // sương xa + nhân sẵn alpha
  float dist = length(off); vec3 T = qhAirT(off, dist), g = mix(vec3(1.0), uTint, uTintK); return vec4(col * g * T + qhAirColor(off / max(dist, 1e-3)) * (1.0 - T) * a, a);
}
`;
const V_PUFF = /* glsl */`
attribute vec4 aC, aR, aD; varying vec3 vW; flat varying vec3 vC, vR; flat varying vec4 vS; flat varying vec2 vPz; uniform float uT;
void main() {
  vPz = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);
  float a = aR.w, c = cos(a), s = sin(a); vec3 o = aC.xyz; o.xz += vec2(0.92, 0.39) * sin(uT * 0.021 * aD.x + aD.y) * aD.z; o.y += sin(uT * 0.043 + aD.y * 1.7) * aR.y * 0.05;
  vec3 p = position * aR.xyz; p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); vec4 w = modelMatrix * vec4(o + p, 1.0);
  vW = w.xyz; vC = (modelMatrix * vec4(o, 1.0)).xyz; vR = aR.xyz; vS = vec4(c, s, aC.w, aD.w); gl_Position = projectionMatrix * viewMatrix * w;
}`;
const F_PUFF = /* glsl */`
varying vec3 vW; flat varying vec3 vC, vR; flat varying vec4 vS;
${PARS}
vec3 toL(vec3 v) { return vec3(vS.x * v.x - vS.y * v.z, v.y, vS.y * v.x + vS.x * v.z) / vR; }
void main() {
  vec3 ro = cameraPosition, rd = normalize(vW - ro), o = toL(ro - vC), d = toL(rd); float A = dot(d, d), B = dot(o, d), D = B * B - A * (dot(o, o) - 1.0); if (D <= 0.0) discard;
  D = sqrt(D); float t0 = max((-B - D) / A, 0.0), t1 = (-B + D) / A; if (t1 <= 0.5) discard; gl_FragDepth = doSau(ro + rd * t0);
  float ts = scene(ro, rd, t0); t1 = min(t1, ts); if (t1 <= t0) discard;
  vec3 L = qhU[${I.light}].xyz, l = toL(L); float La = dot(l, l), c = dot(rd, L), ph = mix(hg(c, 0.62), hg(c, -0.15), 0.45), sg = 5.2 / (2.0 * vR.y), f = 0.62 / max(vR.x, vR.z), n = ign(gl_FragCoord.xy + vS.z * 17.0);
  float dt = (t1 - t0) / 13.0, T = 1.0, nr = 1.0 - smoothstep(90.0, 420.0, t0); vec3 col = vec3(0.0);
  for (int i = 0; i < 13; i++) {
    float t = t0 + (float(i) + n) * dt; vec3 p = o + d * t, q = p; q.y *= q.y < 0.0 ? 1.55 : 1.0; float s = 1.0 - dot(q, q); if (s <= 0.0) continue;
    vec3 w = (ro + rd * t) * f + vS.z + vec3(uT * 0.004, 0.0, uT * 0.0017); vec4 a = textureLod(tN, w * 0.92, 0.0); float e = textureLod(tN, w * 2.7, 0.0).g, e2 = nr > 0.0 ? textureLod(tN, w * 7.3 + 0.4, 0.0).g : 0.6;
    float k = clamp((s * 1.72 - (1.0 - a.r) * 1.30 - (1.0 - e) * 0.62 - (1.0 - mix(0.6, e2, nr)) * 0.26) * 2.6, 0.0, 1.0); if (k <= 0.003) continue;
    float b = dot(p, l), sl = (-b + sqrt(max(b * b - La * (dot(p, p) - 1.0), 0.0))) / La, od = sl * sg * 0.42;
    float li = (exp(-od) + 0.42 * exp(-od * 0.30) + 0.13 * exp(-od * 0.08)) * ph * (1.0 - 0.45 * exp(-k * 5.0)), st = exp(-k * sg * dt);
    col += T * (1.0 - st) * (uCloudSun * li + uCloudAmb * (0.42 + 0.58 * clamp(p.y * 0.6 + 0.5, 0.0, 1.0))); T *= st; if (T < 0.02) break;
  }
  float a = (1.0 - T) * vS.w * smoothstep(0.0, vR.y * 0.35, ts - t0) * smoothstep(0.0, vR.y * 0.8, length(vC - ro) - vR.y * 0.25); if (a < 0.004) discard;
  gl_FragColor = finish(col * a / max(1.0 - T, 1e-3), a, (ro + rd * (t0 + t1) * 0.5) - ro);
}`;
const V_SEA = 'varying vec3 vW; flat varying vec2 vPz; void main() { vPz = vec2(projectionMatrix[2][2], projectionMatrix[3][2]); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const F_SEA = /* glsl */`
varying vec3 vW; uniform vec4 uS; uniform vec4 uK; // uS: đáy, đỉnh, bán kính, độ phủ · uK: tâm xz, độ đục, 1/cỡ vân
${PARS}
float dens(vec3 p, float h, bool hi) {
  vec3 q = vec3(p.x, p.y * 1.4, p.z) * uK.w + vec3(uT * 0.0016, 0.0, uT * 0.0007); float cv = textureLod(tN, q * 0.31 + 0.37, 0.0).b * 0.55 + textureLod(tN, q * vec3(0.83, 0.2, 0.83) + 0.11, 0.0).b * 0.45;
  float top = clamp((cv - (1.0 - uS.w)) * 2.6 + 0.12, 0.0, 1.0); if (top <= 0.02) return 0.0; float b = textureLod(tN, q * 1.35, 0.0).r, g = 1.0 - smoothstep(top * 0.55, top, h);
  float d = clamp((b - (1.0 - g * 0.95)) / max(g * 0.95, 0.05), 0.0, 1.0); if (hi && d > 0.0) d = clamp((d - textureLod(tN, q * 4.7, 0.0).g * 0.34) / 0.66, 0.0, 1.0); return d;
}
void main() {
  vec3 ro = cameraPosition, rd = normalize(vW - ro); float th = uS.y - uS.x; if (rd.y > -0.0005) discard;
  float t0 = max((uS.y - ro.y) / rd.y, 0.0), t1 = (uS.x - ro.y) / rd.y; if (t1 <= 0.0) discard; gl_FragDepth = doSau(ro + rd * t0); t1 = min(t1, t0 + th * 16.0);
  float ts = scene(ro, rd, t0); if (ts < t0) discard; t1 = min(t1, ts);
  vec3 L = qhU[${I.light}].xyz; float c = dot(rd, L), ph = mix(hg(c, 0.55), hg(c, -0.20), 0.5), dt = (t1 - t0) / 22.0, n = ign(gl_FragCoord.xy), T = 1.0, zd = 0.0, zw = 0.0; vec3 col = vec3(0.0);
  for (int i = 0; i < 22; i++) {
    float t = t0 + (float(i) + n) * dt; vec3 p = ro + rd * t; float h = (p.y - uS.x) / th, k = dens(p, h, true); if (k <= 0.004) continue;
    float od = (dens(p + L * th * 0.14, h + L.y * 0.14, false) * 0.14 + dens(p + L * th * 0.42, h + L.y * 0.42, false) * 0.34) * th * uK.z;
    float li = (exp(-od) + 0.45 * exp(-od * 0.28) + 0.16 * exp(-od * 0.07)) * ph * (1.0 - 0.4 * exp(-k * 6.0)), st = exp(-k * uK.z * dt), w = T * (1.0 - st);
    col += w * (uCloudSun * li + uCloudAmb * (0.34 + 0.66 * clamp(h * 1.4, 0.0, 1.0))); zd += w * t; zw += w; T *= st; if (T < 0.015) { T = 0.0; break; }
  }
  float e = 1.0 - smoothstep(uS.z * 0.72, uS.z, length(ro.xz + rd.xz * t0 - uK.xy)), a = (1.0 - T) * e; if (a < 0.004) discard;
  gl_FragColor = finish(col * e, a, rd * (zw > 0.0 ? zd / zw : t0));
}`;

/** @param shared { tN, uCloudSun, uCloudAmb } · @param camera để xếp thứ tự xa → gần */
export function installLocalClouds({ shared, camera }) {
  const uT = { value: 0 }, live = new Set(), base = () => ({ qhU: U.qhU, qhField: U.qhField, qhZ: U.qhZ, ...shared, uT, uTint: { value: new THREE.Color(1, 1, 1) }, uTintK: { value: 0 } });
  const opts = { transparent: true, depthWrite: false, depthTest: true, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const _v = new THREE.Vector3();
  LOCAL.banks = (items, { name = 'qh-may', renderOrder = 3, tint = null, keep = 1 } = {}) => {
    const list = items.filter((_, i) => keep >= 1 || (i * 0.61803) % 1 < keep), n = list.length, g = new THREE.InstancedBufferGeometry(), s = new THREE.IcosahedronGeometry(1.19, 1); g.setAttribute('position', s.attributes.position); if (s.index) g.setIndex(s.index);
    const src = [new Float32Array(n * 4), new Float32Array(n * 4), new Float32Array(n * 4)], at = src.map((a, k) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(['aC', 'aR', 'aD'][k], b); return b; });
    list.forEach((it, i) => { src[0].set([it.x, it.y, it.z, (i * 0.7548 + 0.13) % 7], i * 4); src[1].set([it.sx * 1.62, it.sy * 1.75, it.sz * 1.32, it.ry || 0], i * 4); src[2].set([it.drift ?? 1, it.phase ?? i, (it.span ?? 12) * 0.7, Math.min(1, it.alpha ?? 1)], i * 4); });
    g.instanceCount = n; const u = base(); if (tint) { u.uTint = tint.color; u.uTintK = tint.k; }
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'QuangHocMayLe', vertexShader: V_PUFF, fragmentShader: F_PUFF, uniforms: u, side: THREE.BackSide, ...opts })); m.frustumCulled = false; m.renderOrder = renderOrder; m.name = name;
    const grp = new THREE.Group(); grp.name = name; grp.add(m); const ord = Array.from({ length: n }, (_, i) => i), dist = new Float32Array(n), last = new THREE.Vector3(1e9, 0, 0);
    const sort = () => { m.getWorldPosition(_v); const cx = camera.position.x - _v.x, cy = camera.position.y - _v.y, cz = camera.position.z - _v.z; if (Math.hypot(cx - last.x, cy - last.y, cz - last.z) < 6) return; last.set(cx, cy, cz); LOCAL.stats.sorts++;
      for (let i = 0; i < n; i++) dist[i] = Math.hypot(src[0][i * 4] - cx, src[0][i * 4 + 1] - cy, src[0][i * 4 + 2] - cz) - src[1][i * 4 + 1]; ord.sort((a, b) => dist[b] - dist[a]); for (let k = 0; k < 3; k++) { for (let i = 0; i < n; i++) at[k].array.set(src[k].subarray(ord[i] * 4, ord[i] * 4 + 4), i * 4); at[k].needsUpdate = true; } };
    m.onBeforeRender = sort; sort(); LOCAL.stats.puffs += n; LOCAL.stats.groups++; live.add(m);
    return { group: grp, meshes: [m], material: m.material, items: list, dispose() { g.dispose(); m.material.dispose(); live.delete(m); } };
  };
  LOCAL.sea = ({ cx = 0, cz = 0, y0, y1, radius, cover = 0.6, opacity = 0.09, size = 420, renderOrder = 2, tint = null, name = 'qh-bien-may' }) => {
    const u = base(); u.uS = { value: new THREE.Vector4(y0, y1, radius, cover) }; u.uK = { value: new THREE.Vector4(cx, cz, opacity, 1 / size) }; if (tint) { u.uTint = tint.color; u.uTintK = tint.k; }
    const geo = new THREE.CircleGeometry(radius, 72); geo.rotateX(-Math.PI / 2); const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ name: 'QuangHocBienMay', vertexShader: V_SEA, fragmentShader: F_SEA, uniforms: u, side: THREE.DoubleSide, ...opts }));
    m.position.set(cx, y1, cz); m.renderOrder = renderOrder; m.frustumCulled = false; m.name = name; const grp = new THREE.Group(); grp.name = name; grp.add(m); LOCAL.stats.seas++;
    m.onBeforeRender = () => { m.position.y = camera.position.y > y1 ? y1 : (y0 + Math.min(camera.position.y - 0.6, y1)) * 0.5; }; // đứng trong mây: hạ đĩa xuống dưới mắt để tia vẫn được vẽ
    return { group: grp, mesh: m, layers: [{ mesh: m, geo, mat: m.material }], dispose() { geo.dispose(); m.material.dispose(); } };
  };
  return { update(t) { uT.value = t; }, stats: LOCAL.stats };
}
