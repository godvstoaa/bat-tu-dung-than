// ============================================================================
//  QUANG HỌC › DÃY NÚI VIỄN CẢNH — địa hình thật thay 3 lớp «bìa cắt» bám camera, có XÓI MÒN.
//  Vòng núi đứng yên quanh thế giới (bán kính 4,7–11 km): đi hay bay thì núi xê dịch so với nhau (thị sai), có sườn sáng sườn tối.
//
//  Bản đầu nặn đỉnh bằng luỹ thừa của nhiễu gờ → ra rừng gai nhọn, lưới 38 m một đỉnh nên sườn phẳng lì. Bản này dựng trên GPU, một lần:
//   1) khối núi lớn: nhiễu gờ 3 quãng, bẻ miền (ảnh cực 4096 góc × 320 bán kính, số thực 32 bit)
//   2) nước xói: 6 quãng «khe» — sóng cosin đặt trên lưới điểm lệch, gờ sóng luôn chạy XUÔI theo dốc của tầng trước, nên khe con đổ vào khe mẹ
//   3) pháp tuyến + độ khe ghi vào một ảnh, đọc theo TỪNG ĐIỂM ẢNH (11 m) — lưới chỉ lo đường viền
//  Màu: rừng ở sườn thoải, đá ở gờ và vách, tuyết theo mùa đọng trong khe; chân núi chìm trong lớp mù thấp. 0 byte tải.
// ============================================================================
import * as THREE from 'three';
import { fsMat } from './gpu.js';
import { seasonOf } from '../season.js';

const R0 = 4.7, RW = 6.4, RP = 1.25; // km: bán kính trong, bề rộng vành, luỹ thừa rải vòng (dày ở mép trong)
const POLAR = /* glsl */`
const float R0 = ${R0.toFixed(2)}, RW = ${RW.toFixed(2)}, RP = ${RP.toFixed(2)};
float radV(float v) { return R0 + RW * pow(clamp(v, 0.0, 1.0), RP); }
float vRad(float r) { return pow(clamp((r - R0) / RW, 0.0, 1.0), 1.0 / RP); }`;
const HASH = /* glsl */`
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float gn(vec2 x) { vec2 i = floor(x), f = fract(x), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define G(o) dot(normalize(h22(i + o) * 2.0 - 1.0 + 1e-4), f - o)
  return mix(mix(G(vec2(0.0)), G(vec2(1.0, 0.0)), u.x), mix(G(vec2(0.0, 1.0)), G(vec2(1.0)), u.x), u.y) * 1.42; }`;
// 1) khối núi (km)
const F_BASE = /* glsl */`varying vec2 vUv; ${POLAR} ${HASH}
void main() {
  float a = vUv.x * 6.28318531, r = radV(vUv.y); vec2 p = vec2(cos(a), sin(a)) * r;
  float e = smoothstep(4.72, 6.6, r) * (1.0 - smoothstep(9.8, 11.05, r));
  vec2 w = p + vec2(gn(p * 0.40 + 3.1), gn(p * 0.40 + 17.7)) * 0.95 + vec2(gn(p * 1.1 + 7.0), gn(p * 1.1 + 31.0)) * 0.22;
  float am = 1.0, f = 0.27, s = 0.0, n = 0.0, pv = 1.0; for (int i = 0; i < 3; i++) { float v = 1.0 - abs(gn(w * f + float(i) * 11.3)); v *= v; s += v * am * pv; n += am; pv = min(1.0, v * 1.5); am *= 0.50; f *= 2.05; }
  float k = s / n, mass = smoothstep(-0.55, 0.50, gn(p * 0.17 + 20.0)), foot = 0.5 + 0.5 * gn(p * 0.8 + 5.0);
  float peak = smoothstep(0.34, 0.98, k); // đỉnh bầu, không vót kim
  gl_FragColor = vec4(-0.16 + e * (0.10 + 0.10 * foot + mix(0.22, 1.0, mass) * (0.34 * k + 1.12 * peak)), 0.0, 0.0, 1.0);
}`;
// 2) nước xói: gờ sóng nằm dọc theo dốc
const F_EROSION = /* glsl */`varying vec2 vUv; uniform highp sampler2D tH; uniform vec2 uN; ${POLAR} ${HASH}
float H(ivec2 i) { i.x = int(mod(float(i.x), uN.x)); i.y = clamp(i.y, 0, int(uN.y) - 1); return texelFetch(tH, i, 0).r; }
vec3 rill(vec2 p, vec2 side) { // giá trị + đạo hàm của chùm sóng; side = hướng ngang dốc × 2π
  vec2 ip = floor(p), fp = fract(p); vec3 s = vec3(0.0); float n = 0.0;
  for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) { vec2 o = vec2(float(i), float(j)), d = fp - o - (h22(ip + o) - 0.5) * 0.9; float w = exp(-dot(d, d) * 2.1), q = dot(d, side); s += vec3(cos(q), -sin(q) * side) * w; n += w; }
  return s / n; }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); float h = H(c), a = vUv.x * 6.28318531, r = radV(vUv.y); vec2 er = vec2(cos(a), sin(a)), et = vec2(-er.y, er.x), p = er * r;
  float da = 6.28318531 / uN.x * r * 6.0, r1 = radV((float(c.y) + 3.5) / uN.y), r0 = radV((float(c.y) - 2.5) / uN.y);
  vec2 g = et * (H(c + ivec2(3, 0)) - H(c - ivec2(3, 0))) / da + er * (H(c + ivec2(0, 3)) - H(c - ivec2(0, 3))) / max(r1 - r0, 1e-4);
  float amp = 0.135, f = 1.55, rid = 0.0, rw = 0.0, up = smoothstep(-0.10, 0.25, h);
  for (int i = 0; i < 6; i++) {
    float sl = length(g); vec2 dn = sl > 1e-4 ? g / sl : vec2(1.0, 0.0); vec3 e = rill(p * f + float(i) * 7.7, vec2(-dn.y, dn.x) * 5.6);
    float m = smoothstep(0.06, 0.75, sl) * up; e.x = e.x * 0.5 - 0.10; h += e.x * amp * m; g += e.yz * 0.5 * f * amp * m; rid += e.x * m * amp; rw += amp * 0.5; amp *= 0.47; f *= 2.0;
  }
  gl_FragColor = vec4(h, clamp(rid / rw * 0.5 + 0.5, 0.0, 1.0), 0.0, 1.0);
}`;
// 3) pháp tuyến (xz), cao độ, độ khe
const F_NORMAL = /* glsl */`varying vec2 vUv; uniform highp sampler2D tH; uniform vec2 uN; ${POLAR}
vec2 H(ivec2 i) { i.x = int(mod(float(i.x), uN.x)); i.y = clamp(i.y, 0, int(uN.y) - 1); return texelFetch(tH, i, 0).rg; }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec2 h = H(c); float a = vUv.x * 6.28318531, r = radV(vUv.y); vec2 er = vec2(cos(a), sin(a)), et = vec2(-er.y, er.x);
  float da = 6.28318531 / uN.x * r * 2.0, dr = radV((float(c.y) + 1.5) / uN.y) - radV((float(c.y) - 0.5) / uN.y);
  vec2 g = et * (H(c + ivec2(1, 0)).r - H(c - ivec2(1, 0)).r) / da + er * (H(c + ivec2(0, 1)).r - H(c - ivec2(0, 1)).r) / max(dr, 1e-4); vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  gl_FragColor = vec4(n.x, n.z, h.r, h.g);
}`;

// 4) bắt sống núi: hàng đỉnh cách nhau ~70 m, sống núi nằm lọt giữa hai hàng → viền trời thành răng cưa. Mỗi đỉnh lưới dò trong nửa ô trên và
//    nửa ô dưới; có cực đại nằm trong khoảng thì dời đỉnh ra đúng đó. Sống núi đi từ ô này sang ô kia thì hai đỉnh gặp nhau ở biên → viền liền.
const F_SONG = /* glsl */`uniform highp sampler2D tH; uniform vec2 uN, uL; ${POLAR}
float Hv(int x, float y) { float t = clamp(y, 0.0, uN.y - 1.0), i = floor(t); int a = int(i); return mix(texelFetch(tH, ivec2(x, a), 0).r, texelFetch(tH, ivec2(x, min(a + 1, int(uN.y) - 1)), 0).r, t - i); }
void main() {
  float j = floor(gl_FragCoord.y), nr = uL.y - 1.0; int x = int(mod(floor(floor(gl_FragCoord.x) / uL.x * uN.x), uN.x));
  float k = uN.y / nr, y0 = j * k - 0.5, best = -1e9, at = 0.0, h0 = Hv(x, y0);
  for (int i = -8; i <= 8; i++) { float d = float(i) / 16.0, h = Hv(x, y0 + d * k); if (h > best) { best = h; at = d; } }
  bool trong = abs(at) < 0.499 || (at > 0.0 ? Hv(x, y0 + (at + 0.0625) * k) <= best : Hv(x, y0 + (at - 0.0625) * k) <= best); // cực đại thật, không phải sườn đang leo tiếp
  if (!trong || j < 0.5 || j > nr - 0.5) { at = 0.0; best = h0; }
  gl_FragColor = vec4(at, best, 0.0, 1.0);
}`;

/** @param renderer bộ vẽ · uT { value } giây (mù trôi) */
export function createFarlands({ renderer, fs, high = true, uT = { value: 0 } } = {}) {
  const SEC = high ? 16 : 12, NT = high ? 2048 : 960, NR = high ? 96 : 48, TW = high ? 4096 : 2048, TH = high ? 320 : 192, group = new THREE.Group(); group.name = 'qh-farlands';
  const mk = (type, w = TW, h = TH, lin = false) => { const t = new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, minFilter: lin ? THREE.LinearFilter : THREE.NearestFilter, magFilter: lin ? THREE.LinearFilter : THREE.NearestFilter, wrapS: THREE.RepeatWrapping, depthBuffer: false, generateMipmaps: false }); return t; };
  const map = mk(THREE.HalfFloatType, TW, TH, true); map.texture.name = 'qh-nui';
  const song = mk(THREE.HalfFloatType, NT, NR + 1); song.texture.name = 'qh-nui-song';
  const m1 = fsMat(F_BASE), m2 = fsMat(F_EROSION, { tH: { value: null }, uN: { value: new THREE.Vector2(TW, TH) } }), m3 = fsMat(F_NORMAL, { tH: m2.uniforms.tH, uN: m2.uniforms.uN }), m4 = fsMat(F_SONG, { tH: m2.uniforms.tH, uN: m2.uniforms.uN, uL: { value: new THREE.Vector2(NT, NR + 1) } }); // dựng sớm để hamNong() biên dịch song song
  let baked = false; const F32 = renderer.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType;
  function bake() {
    baked = true; const a = mk(F32), b = mk(F32), tH = m2.uniforms.tH;
    fs.begin(); fs.pass(m1, a); tH.value = a.texture; fs.pass(m2, b); tH.value = b.texture; fs.pass(m3, map); fs.pass(m4, song); fs.end();
    a.dispose(); b.dispose(); m1.dispose(); m2.dispose(); m3.dispose(); m4.dispose();
  }
  const snow = { xuan: 1080, ha: 1500, thu: 1220, dong: 780 }[seasonOf()] ?? 1300; // đường tuyết (m)
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, envMapIntensity: 1 }), u = { tNui: { value: map.texture }, tSong: { value: song.texture }, uT, uSnow: { value: snow } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vMp; varying vec2 vMu; uniform highp sampler2D tNui, tSong; ${POLAR}`)
      .replace('#include <beginnormal_vertex>', `ivec2 qi = ivec2( int( mod( position.x + 0.5, ${NT}.0 ) ), int( position.y + 0.5 ) ); vec4 qs = texelFetch( tSong, qi, 0 ); vMu = vec2( position.x / ${NT}.0, ( position.y + qs.x ) / ${NR}.0 ); vec4 qm = textureLod( tNui, vMu, 0.0 ); vec3 objectNormal = vec3( qm.x, sqrt( max( 0.0, 1.0 - dot( qm.xy, qm.xy ) ) ), qm.y );`)
      .replace('#include <begin_vertex>', 'float qa = vMu.x * 6.28318531, qr = radV( vMu.y ) * 1000.0; vec3 transformed = vec3( cos( qa ) * qr, qs.y * 1000.0, sin( qa ) * qr ); vMp = transformed;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMp; varying vec2 vMu; uniform highp sampler2D tNui; uniform float uT, uSnow;')
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
{
  vec4 qm = texture2D( tNui, vMu ); vec3 wn = vec3( qm.x, sqrt( max( 0.0, 1.0 - dot( qm.xy, qm.xy ) ) ), qm.y ); float rid = qm.w; // rid > 0,5: gờ · < 0,5: khe
  // chi tiết nhỏ hơn ảnh: tán rừng (~26 m) và thớ đá đứng (~14 × 60 m), tắt dần khi quá xa để không nhấp nháy
  float px = length( vViewPosition ) * 0.0011, fd = 1.0 - smoothstep( 9.0, 16.0, px ); vec3 q = vMp / 26.0, e = vec3( 0.45, 0.0, 0.0 );
  float c0 = qhNoise3( q ), r0 = qhNoise3( vMp * vec3( 0.070, 0.016, 0.070 ) ), big = qhNoise3( vMp * 0.0042 + 9.0 ), c1 = qhNoise3( vec3( vMp.x * 0.8 + vMp.z * 0.6, vMp.y * 1.3, vMp.z * 0.8 - vMp.x * 0.6 ) * 0.0128 + 4.0 );
  vec3 gc = vec3( qhNoise3( q + e.xyy ) - c0, qhNoise3( q + e.yxy ) - c0, qhNoise3( q + e.yyx ) - c0 );
  float cliff = smoothstep( 0.78, 0.60, wn.y + ( big - 0.5 ) * 0.10 - ( rid - 0.5 ) * 0.22 ), hi = smoothstep( 560.0, 1050.0, vMp.y + ( big - 0.5 ) * 360.0 + ( rid - 0.5 ) * 260.0 ), rock = clamp( max( cliff, hi * 0.85 ), 0.0, 1.0 );
  float sn = smoothstep( uSnow - 160.0, uSnow + 170.0, vMp.y + ( big - 0.5 ) * 240.0 - ( rid - 0.5 ) * 420.0 ) * smoothstep( 0.50, 0.74, wn.y + ( c1 - 0.5 ) * 0.10 * ( 1.0 - smoothstep( 16.0, 34.0, px ) ) + ( c0 - 0.5 ) * 0.12 * fd );
  wn = normalize( wn - gc * ( 1.0 - rock ) * ( 1.0 - sn ) * 1.5 * fd - vec3( 1.0, 0.0, 1.0 ) * ( r0 - 0.5 ) * rock * ( 1.0 - sn ) * 0.75 * fd );
  normal = normalize( ( viewMatrix * vec4( wn, 0.0 ) ).xyz );
  vec3 forest = mix( vec3( 0.026, 0.048, 0.024 ), vec3( 0.075, 0.092, 0.036 ), clamp( c0 * 0.65 + big * 0.55 - 0.1, 0.0, 1.0 ) ), stone = mix( vec3( 0.120, 0.112, 0.102 ), vec3( 0.300, 0.278, 0.246 ), clamp( r0 * 0.7 + rid * 0.5 - 0.1, 0.0, 1.0 ) );
  diffuseColor.rgb = mix( mix( forest, stone, rock ), vec3( 0.80, 0.84, 0.90 ), sn ) * mix( 0.62, 1.0, smoothstep( 0.20, 0.62, rid ) ); // khe sâu khuất trời
}`)
      // mù thấp: chân núi tan vào màu không khí, mép mù lượn và trôi chậm
      .replace('#include <opaque_fragment>', /* glsl */`#include <opaque_fragment>
#if defined( USE_FOG ) && defined( QH )
{ vec3 o = vMp - cameraPosition; float n = qhNoise3( vec3( vMp.xz * 0.00095 + vec2( uT * 0.0045, uT * 0.002 ), 1.7 ) ) * 0.65 + qhNoise3( vec3( vMp.xz * 0.0031 - uT * 0.006, 5.0 ) ) * 0.35, m = smoothstep( -40.0 + 520.0 * n, -190.0 + 300.0 * n, vMp.y );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, qhAirColor( normalize( o ) ), m * 0.90 ); }
#endif`);
  };
  mat.customProgramCacheKey = () => 'qh-farlands-4|qh1';
  // lưới chỉ giữ (góc, bán kính); cao độ lấy từ ảnh trong vertex shader
  let sec = 0;
  // vật mồi một tam giác rỗng: cho khâu hâm nóng của render3d thấy vật liệu núi TRƯỚC khung đầu (núi dựng dần sau đó, trước đây biên dịch giữa khung: khựng 0,5 s)
  const moi = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), mat); moi.name = 'nui:moi'; moi.frustumCulled = false; moi.geometry.setIndex([0, 1, 2]); group.add(moi);
  function step() {
    if (!baked) { bake(); return true; } if (sec >= SEC) return false; if (sec === SEC - 1) { group.remove(moi); moi.geometry.dispose(); }
    const n = NT / SEC, i0 = sec * n, L = NR + 1, pos = new Float32Array((n + 1) * L * 3), idx = new Uint16Array(n * NR * 6); let o = 0, q = 0;
    for (let i = 0; i <= n; i++) for (let j = 0; j < L; j++) { pos[o++] = i0 + i; pos[o++] = j; pos[o++] = 0; if (i < n && j < NR) { const a = i * L + j, b = a + L; idx.set([a, a + 1, b, b, a + 1, b + 1], q); q += 6; } }
    const g = new THREE.BufferGeometry(), am = (sec + 0.5) / SEC * Math.PI * 2, rm = (R0 + RW / 2) * 1000; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(Math.cos(am) * rm, 500, Math.sin(am) * rm), 4300);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = false; m.castShadow = false; m.matrixAutoUpdate = false; m.renderOrder = -9; m.name = `nui:${sec}`; group.add(m); sec++; return true;
  }
  return { group, step, get done() { return sec >= SEC; }, map, u, bytes: () => (TW * TH + NT * (NR + 1)) * 8, tris: () => group.children.reduce((a, m) => a + m.geometry.index.count / 3, 0) };
}
