// ============================================================================
//  QUANG HỌC › DÃY NÚI VIỄN CẢNH — địa hình thật thay 3 lớp «bìa cắt» bám camera.
//  Vòng núi đứng yên quanh thế giới (bán kính 4,7–11 km): đi hay bay thì núi xê dịch so với nhau (thị sai), có sườn sáng sườn tối theo
//  nắng, chân tan vào sương thấp. Sinh bằng nhiễu gờ + bẻ miền, gợi Hoàng Sơn: khối lớn, đỉnh vót, vách đứng. 0 byte tải.
// ============================================================================
import * as THREE from 'three';

const P = (() => { const p = new Uint8Array(512); let s = 9127; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); const a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) p[i] = a[i & 255]; return p; })();
const G = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]];
function n2(x, y) { // Perlin 2D
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (i, j, a, b) => { const q = G[P[(P[(X + i) & 255] + Y + j) & 255] & 7]; return q[0] * a + q[1] * b; };
  const a = g(0, 0, fx, fy), b = g(1, 0, fx - 1, fy), c = g(0, 1, fx, fy - 1), d = g(1, 1, fx - 1, fy - 1);
  return (a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v) * 1.42;
}
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Cao độ (m) tại (x, z) km tính từ tâm thế giới. */
export function peakHeight(x, z) {
  const r = Math.hypot(x, z), e = ss(4.75, 6.3, r) * (1 - ss(9.4, 11.0, r)); if (e <= 0) return -160;
  const wx = x + n2(x * 0.42 + 3.1, z * 0.42) * 0.85, wz = z + n2(x * 0.42, z * 0.42 + 7.7) * 0.85;
  let a = 1, f = 0.52, s = 0, n = 0, prev = 1;
  for (let i = 0; i < 6; i++) { let v = 1 - Math.abs(n2(wx * f + i * 11.3, wz * f - i * 5.7)); v *= v; s += v * a * prev; n += a; prev = Math.min(1, v * 1.6); a *= 0.52; f *= 2.08; }
  const k = s / n, mass = 0.30 + 0.70 * ss(-0.35, 0.55, n2(x * 0.19 + 20, z * 0.19 + 4)); // khối lớn / đèo thấp xen nhau
  const spire = Math.pow(Math.max(0, k - 0.42) / 0.58, 1.7);                                   // đỉnh vót
  return -160 + e * (120 + mass * (620 * k + 1750 * spire));
}

export function createFarlands({ high = true } = {}) {
  const SEC = 12, NT = high ? 1152 : 576, NR = high ? 60 : 32, group = new THREE.Group(); group.name = 'qh-farlands';
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMp; varying vec3 vMn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMp = position; vMn = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMp; varying vec3 vMn;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ // gờ đá và khe nước ở hai cỡ, bẻ pháp tuyến theo đạo hàm nhiễu
  vec3 q = vMp * 0.0052; vec2 e = vec2(0.35, 0.0); float a = qhNoise3( q ), b = qhNoise3( q * 3.1 + 4.0 );
  vec3 g = vec3( qhNoise3( q + e.xyy ) - a, qhNoise3( q + e.yxy ) - a, qhNoise3( q + e.yyx ) - a ) * 2.2 + vec3( qhNoise3( q * 3.1 + 4.0 + e.xyy ) - b, qhNoise3( q * 3.1 + 4.0 + e.yxy ) - b, qhNoise3( q * 3.1 + 4.0 + e.yyx ) - b ) * 1.5;
  vec3 wn = normalize( normalize( vMn ) - g * 0.75 ); normal = normalize( ( viewMatrix * vec4( wn, 0.0 ) ).xyz );
  float st = smoothstep( 0.80, 0.52, wn.y + ( a - 0.5 ) * 0.25 ), hi = smoothstep( 520.0, 1150.0, vMp.y + ( b - 0.5 ) * 260.0 );
  vec3 forest = mix( vec3( 0.040, 0.070, 0.036 ), vec3( 0.085, 0.105, 0.048 ), a ), rock = mix( vec3( 0.150, 0.145, 0.138 ), vec3( 0.270, 0.255, 0.232 ), b );
  diffuseColor.rgb = mix( forest, rock, clamp( st + hi * 0.55, 0.0, 1.0 ) );
}`);
  };
  mat.customProgramCacheKey = () => 'qh-farlands-1|qh1';
  // dựng rải: mỗi lần gọi step() xong một cung (12 cung) để không khựng khung
  let sec = 0; const H = new Float32Array((NT + 1) * (NR + 1));
  const rad = (j) => 4.7 + 6.4 * Math.pow(j / NR, 1.25), ang = (i) => (i / NT) * Math.PI * 2;
  function step() {
    if (sec >= SEC) return false; const n = NT / SEC, i0 = sec * n, W = n + 3, L = NR + 1, h = new Float32Array(W * L);
    const hx = (i, j) => h[(i + 1) * L + j];
    for (let i = -1; i <= n + 1; i++) for (let j = 0; j < L; j++) { const a = ang(i0 + i), r = rad(j); h[(i + 1) * L + j] = peakHeight(Math.cos(a) * r, Math.sin(a) * r); }
    const pos = new Float32Array((n + 1) * L * 3), nor = new Float32Array((n + 1) * L * 3), idx = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    const pt = (i, j, o) => { const a = ang(i0 + i), r = rad(j) * 1000; return o.set(Math.cos(a) * r, hx(i, j), Math.sin(a) * r); };
    for (let i = 0; i <= n; i++) for (let j = 0; j < L; j++) {
      const k = (i * L + j) * 3; pt(i, j, A); pos[k] = A.x; pos[k + 1] = A.y; pos[k + 2] = A.z;
      pt(i + 1, j, B).sub(pt(i - 1, j, C)); const tx = B.x, ty = B.y, tz = B.z; pt(i, Math.min(NR, j + 1), B).sub(pt(i, Math.max(0, j - 1), C));
      A.set(ty * B.z - tz * B.y, tz * B.x - tx * B.z, tx * B.y - ty * B.x).normalize(); if (A.y < 0) A.negate(); nor[k] = A.x; nor[k + 1] = A.y; nor[k + 2] = A.z;
      if (i < n && j < NR) { const a = i * L + j, b = a + L; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = false; m.castShadow = false; m.matrixAutoUpdate = false; m.renderOrder = -9; group.add(m); sec++; return true;
  }
  return { group, step, get done() { return sec >= SEC; }, tris: () => group.children.reduce((a, m) => a + m.geometry.index.count / 3, 0), H };
}
