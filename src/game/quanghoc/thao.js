// ============================================================================
//  QUANG HỌC › THẢO — cỏ GPU phủ 66 m, mọc theo CHÍNH mặt đất đang vẽ
//
//  Hệ cũ hỏi luật từng khu trên CPU nên trong thành, sân, đảo trời đều trọc (đo: độ phủ 0). Ở đây: đi được 14 m thì chụp mặt đất từ trên
//  xuống một lần (ảnh 0,25 m/điểm, chia 4 khung): mỗi điểm giữ màu nền, mức «xanh», cao độ THẬT của lưới. Chỗ nào xanh thì mọc, cao độ và
//  màu lấy từ ảnh nên cỏ không lơ lửng, không lệch màu nền, tự chừa đường, nhà, bàn ghế, hồ.
//  Vẽ: mảnh cỏ 2 / 4 / 8 m theo cự ly, cắt theo góc nhìn trên CPU, mỗi cấp một lệnh vẽ. Lá là đường cong Bézier trong vertex shader.
//  Cùng ảnh đó dùng để rải lá rụng và hoa rơi quanh từng cây Mộc (đúng loài, nằm sát mặt đất / bậc đá).
// ============================================================================
import * as THREE from 'three';
import { WIND } from '../fx-foliage.js';
import { U, I, setU, getU } from './chunks.js';
import { ghiKho } from './gpu.js';
import { tallVersion } from '../obstacles.js';
import { WATER } from '../terrain.js';
import { litterTrees } from './moc.js';
import { seasonOf } from '../season.js';

export const CAP_LAYER = 5, CAP_LOW = 6; // địa hình (chụp từ cao) · mọi nền khác (chụp từ ngang đầu người, bỏ mái và tán phía trên)
export const thaoStats = { on: false, caps: 0, quads: 0, capMs: 0, tagged: 0, tiles: 0, patches: [0, 0, 0], tris: 0, cov: 0, litter: 0, cullMs: 0 };
let ON = false; export const thaoOn = () => ON;
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// một mảnh: n lá, mỗi lá `seg` đốt; position = (t dọc lá, bên −1…1, thứ tự lá trong khóm)
function patchGeo(n, seg, tuft, seed) {
  const r = rng(seed), pos = [], ap = [], idx = [], side = Math.ceil(Math.sqrt(n));
  for (let i = 0; i < n; i++) {
    const x = ((i % side) + r()) / side, z = (Math.floor(i / side) + r()) / side, h1 = r(), h2 = r();
    for (let b = 0; b < tuft; b++) {
      const o = pos.length / 3, q = (h2 + b * 0.381966) % 1;
      for (let s = 0; s < seg; s++) { const t = s / seg; pos.push(t, -1, b, t, 1, b); ap.push(x, z, h1, q, x, z, h1, q); }
      pos.push(1, 0, b); ap.push(x, z, h1, q);
      for (let s = 0; s < seg - 1; s++) { const a = o + s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const a = o + (seg - 1) * 2; idx.push(a, a + 1, a + 2);
    }
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(ap, 4)); g.setIndex(idx); g.instanceCount = 0; return g;
}

const GROUND = /* glsl */`
uniform highp sampler2D tG; uniform vec4 uC; // tâm xz, cỡ m, số điểm
vec3 unpackC( float v ) { float r = floor( v / 16384.0 ), g = floor( ( v - r * 16384.0 ) / 128.0 ), b = v - r * 16384.0 - g * 128.0; vec3 c = vec3( r, g, b ) / 127.0; return c * c; }
vec4 ground( vec2 w, out float y ) { // x màu gói, y mức xanh, z cao độ, w độ hoang
  vec2 f = vec2( ( w.x - uC.x ) / uC.z + 0.5, 0.5 - ( w.y - uC.y ) / uC.z ) * uC.w; ivec2 i = ivec2( floor( f ) ), m = ivec2( int( uC.w ) - 1 );
  if ( f.x < 1.0 || f.y < 1.0 || f.x > uC.w - 1.0 || f.y > uC.w - 1.0 ) { y = -1000.0; return vec4( 0.0, 0.0, -1000.0, 0.0 ); }
  vec4 c = texelFetch( tG, i, 0 ); vec2 q = f - 0.5; ivec2 j = ivec2( floor( q ) ); q -= vec2( j );
  float a = texelFetch( tG, j, 0 ).b, b = texelFetch( tG, min( j + ivec2( 1, 0 ), m ), 0 ).b, d = texelFetch( tG, min( j + ivec2( 0, 1 ), m ), 0 ).b, e = texelFetch( tG, min( j + ivec2( 1, 1 ), m ), 0 ).b;
  float lo = min( min( a, b ), min( d, e ) ), hi = max( max( a, b ), max( d, e ) ); y = hi - lo > 0.75 ? c.b : mix( mix( a, b, q.x ), mix( d, e, q.x ), q.y ); return c;
}`;
const V_PARS = /* glsl */`
attribute vec4 aP, aT; centroid varying vec3 vGC; varying vec2 vGT; uniform float uT, uGust, uPx; uniform vec2 uDir; uniform vec4 uHero, uLod; uniform vec3 uTip; uniform vec2 uBloom;
${GROUND}
float h2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h2( i + vec2( 0.0, 1.0 ) ), h2( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
vec3 gPos, gNor;
void blade() {
  vec2 of = aP.xy; if ( aT.w > 1.5 ) of = 1.0 - of; if ( mod( aT.w, 2.0 ) > 0.5 ) of = vec2( of.y, 1.0 - of.x );
  vec2 root = aT.xy + of * aT.z; float y, t = position.x, sd = position.y, bi = position.z; vec4 g = ground( root, y ); vec3 gc = unpackC( g.r );
  float r1 = h2( floor( root * 37.0 ) + bi ), r2 = fract( r1 * 57.31 ), r3 = fract( r1 * 113.7 ), dist = distance( root, cameraPosition.xz ), big = vn( root * 0.21 ), clump = vn( root * 1.3 + 9.0 );
  // giữ lá theo mức xanh của nền; chuyển cấp: lá co dần về 0 ở hai mép vòng
  // đồng hoang (g.a → 1): cỏ úa ngả ô liu nên mức xanh thấp, vẫn mọc kín; hai phần ba số lá gần là lớp thấp trải nền, phần còn lại mới vươn cao
  float r4 = fract( r1 * 211.3 ), tham = uLod.x < 0.0 ? g.a * step( 0.36, r4 ) : 0.0, keep = step( aP.z * 0.96 + 0.02, mix( smoothstep( 0.16, 0.52, g.g ), smoothstep( 0.06, 0.26, g.g ), g.a ) * ( 0.72 + 0.5 * clump ) ), k = keep * smoothstep( uLod.x - 3.0, uLod.x, dist ) * ( 1.0 - smoothstep( uLod.y - 4.0, uLod.y, dist ) );
  k *= smoothstep( 0.35, 1.3, distance( vec3( root.x, y, root.y ), cameraPosition ) );
  float wild = g.a, h = mix( 0.082, 0.255, wild ) * ( 0.55 + 0.9 * r2 ) * ( 0.45 + 1.05 * big ) * ( 0.70 + 0.6 * clump ); if ( r3 > 0.965 ) h *= mix( 1.0, 1.7, wild ); h = min( h, mix( 0.17, 0.62, wild ) ) * mix( 1.0, 0.36 + 0.20 * r2, tham );
  float fl = uLod.x < 0.0 ? step( 1.0 - uBloom.x * ( 0.35 + 1.3 * vn( root * 0.33 + 40.0 ) ), h2( floor( root * 53.0 ) + bi + 7.0 ) ) : 0.0; if ( fl > 0.5 ) h *= 1.35; h *= k * uLod.w;
  float an = ( r1 + bi * 0.23 ) * 6.2831853 + clump * 2.5; vec2 dv = vec2( cos( an ), sin( an ) );
  // gió: sóng lớn chạy trên đồng + rung nhỏ từng lá
  float wv = vn( root * 0.075 - uDir * uT * 0.55 ), wf = sin( uT * ( 2.6 + r2 * 1.7 ) + r1 * 40.0 + root.x * 0.6 ) * 0.5 + 0.5, wd = uGust * ( smoothstep( 0.30, 0.85, wv ) * 0.75 + 0.10 ) * ( 0.75 + 0.35 * wf );
  vec2 away = root - uHero.xz; float hd = length( away ), tr = uHero.w * smoothstep( 0.72, 0.10, hd ) * step( abs( uHero.y - y ), 1.2 );
  vec2 lean = dv * ( 0.22 + 0.55 * r3 + 0.30 * tham ) + uDir * wd * mix( 0.45, 0.85, wild ) + ( hd > 1e-3 ? away / hd : dv ) * tr * 1.5; float ll = length( lean ); lean *= min( 1.0, 1.15 / max( ll, 1e-3 ) ); ll = min( ll, 1.15 );
  vec3 P0 = vec3( root.x, y - 0.012, root.y ), P2 = P0 + vec3( lean.x * h, h * sqrt( max( 0.08, 1.0 - 0.62 * ll * ll ) ), lean.y * h ), P1 = P0 + vec3( lean.x * h * 0.18, h * 0.72, lean.y * h * 0.18 );
  vec3 a = mix( P0, P1, t ), b = mix( P1, P2, t ), p = mix( a, b, t ), tg = normalize( b - a + vec3( 0.0, 1e-4, 0.0 ) );
  vec3 v = normalize( cameraPosition - p ), s0 = normalize( vec3( -dv.y, 0.0, dv.x ) ), s1 = normalize( cross( tg, v ) + 1e-4 ); s1 *= dot( s1, s0 ) < 0.0 ? -1.0 : 1.0; vec3 s = normalize( mix( s0, s1, 0.62 ) );
  // lá hẹp hơn một điểm ảnh thì lúc trúng lúc trượt mẫu → cả đồng lấp lánh khi quay máy (đo 23/12: 10,8 % điểm ảnh). Bề rộng không xuống dưới ~1,2 điểm ảnh; đổi lại nét riêng
  // từng lá (sáng tối, khô tươi, hướng mặt) nhạt dần về trung bình, đúng như mắt trộn nhiều lá trong một điểm ảnh. ro: 1 = lá đủ rộng để thấy riêng.
  float wt = uLod.z * ( 0.75 + 0.5 * r2 ) * ( uLod.x < 0.0 ? mix( 1.0, 0.86, wild ) : 0.8 + 0.5 * wild ), wm = 0.60 * uPx * distance( vec3( root.x, y, root.y ), cameraPosition ), ro = smoothstep( 0.22, 1.0, wt / wm );
  float w = max( wt * ( 1.0 - t * t * 0.92 ), wm * ( 1.0 - 0.85 * smoothstep( 0.55, 1.0, t ) ) ) * step( 0.001, k );
  if ( fl > 0.5 ) w *= t < 0.6 ? 0.40 : 3.3;
  gPos = p + s * sd * w; vec3 n = normalize( cross( s, tg ) ); if ( dot( n, v ) < 0.0 ) n = -n; gNor = normalize( n * 0.42 * mix( 0.35, 1.0, ro ) + vec3( 0.0, 0.92, 0.0 ) + s * sd * 0.30 * ro );
  // màu: gốc = nền sẫm (che khuất), ngọn sáng ngả vàng; từng khóm lệch sắc, vài lá khô
  float lum = dot( gc, vec3( 0.30, 0.59, 0.11 ) ); vec3 fresh = mix( gc, vec3( 0.105, 0.150, 0.040 ) * ( lum / 0.115 ), 0.45 ), tip = fresh * mix( uTip, vec3( 1.42, 1.32, 1.04 ), wild * 0.7 ) * ( 1.05 + 0.45 * mix( 0.5, r2, ro ) ) * mix( vec3( 1.0 ), mix( vec3( 1.16, 1.0, 0.86 ), vec3( 0.80, 0.94, 0.98 ), mix( 0.5, r4, ro ) ), wild ) * ( 1.0 - 0.24 * tham ), dry = vec3( 0.300, 0.245, 0.105 ) * ( 0.6 + 0.6 * mix( 0.5, r2, ro ) );
  float kho = 0.92 - 0.10 * big - 0.34 * uBloom.y - 0.10 * wild; tip = mix( tip, dry, mix( 1.0 - kho, step( kho, r3 ), ro ) * 0.75 ); vGC = mix( fresh * 0.40, tip, smoothstep( 0.0, 0.85, t ) ) * ( 0.86 + 0.28 * big ); vGT = vec2( t, k );
  if ( fl > 0.5 && t > 0.6 ) { float q = vn( root * 0.45 + 70.0 ); vGC = q < 0.42 ? vec3( 0.62, 0.60, 0.52 ) : q < 0.66 ? vec3( 0.68, 0.44, 0.035 ) : vec3( 0.34, 0.22, 0.56 ); }
  if ( k <= 0.001 ) gPos = vec3( 0.0, -1e5, 0.0 );
}`;

const V_LIT = /* glsl */`
attribute vec4 aL, aQ, aK; attribute vec3 aA, aB; centroid varying vec3 vGC; varying vec2 vU; varying float vSh; uniform float uT, uGust; uniform vec2 uDir;
${GROUND}
vec3 gPos, gNor;
void leaf() { // aL: góc, bán kính (0–1), hạt, kiểu (0 nằm đất, 1 đang rơi) · aQ: gốc cây xyz, bán kính rải · aK: cao tán, cỡ lá, độ dày rải, dáng
  float fall = step( 0.5, aL.w ), ph = fract( uT * ( 0.045 + 0.03 * aL.z ) + aL.z * 7.31 + aQ.x * 0.13 ), rr = aL.y * aQ.w * mix( 1.0, 0.62, fall ); vec2 c = vec2( cos( aL.x + aQ.z ), sin( aL.x + aQ.z ) ) * rr, w = aQ.xz + c; float y;
  if ( fall > 0.5 ) w += uDir * ph * ( 2.2 + 2.0 * aL.z ) * uGust + vec2( sin( uT * 1.3 + aL.z * 30.0 ), cos( uT * 1.1 + aL.z * 50.0 ) ) * 0.28;
  vec4 g = ground( w, y ); float ok = step( abs( y - aQ.y ), 1.6 ) * step( fall > 0.5 ? 0.0 : aL.z, aK.z * ( 1.25 - aL.y ) ), lift = fall * max( 0.0, aQ.y + aK.x * ( 0.55 + 0.35 * aL.z ) - y ) * ( 1.0 - ph );
  float a = aL.z * 40.0 + uT * fall * ( 1.5 + aL.z * 2.0 ), tl = mix( 0.10 + 0.30 * fract( aL.z * 19.0 ), 1.0, fall * smoothstep( 0.0, 0.3, lift ) ); vec3 u = vec3( cos( a ), 0.0, sin( a ) ), v = vec3( -sin( a ), 0.0, cos( a ) ); v = normalize( v + vec3( 0.0, tl * sin( a * 1.7 + uT * fall * 2.2 ), 0.0 ) );
  float s = aK.y * ( 0.7 + 0.6 * fract( aL.z * 7.7 ) ) * ok * smoothstep( 46.0, 36.0, distance( w, cameraPosition.xz ) ); vec3 n = normalize( cross( v, u ) ); if ( n.y < 0.0 ) n = -n; vU = position.xy;
  gPos = vec3( w.x, y + 0.008 + 0.012 * fract( aL.z * 3.3 ) + lift, w.y ) + ( u * position.x + v * position.y + n * ( position.x * position.x ) * 0.35 ) * s; gNor = normalize( n + vec3( 0.0, 0.5, 0.0 ) ); vSh = aK.w; vGC = mix( aA, aB, fract( aL.z * 13.7 ) ) * ( 0.75 + 0.5 * fract( aL.z * 29.0 ) ); if ( s <= 0.0 ) gPos = vec3( 0.0, -1e5, 0.0 );
}`;

function material(name, vp, call, frag, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.7, ...extra }); m.name = name; m.defines = { ...m.defines, QH_LEAF: '', QH_GRASS: '' }; m.userData.u = {};
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, WIND, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${vp}`).replace('#include <beginnormal_vertex>', `${call}\nvec3 objectNormal = gNor;`).replace('#include <begin_vertex>', 'vec3 transformed = gPos;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\ncentroid varying vec3 vGC; ${frag.pars}`).replace('#include <map_fragment>', frag.color).replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => `${name}-3|qh1`; return m;
}

/** Gọi trước khi dựng thế giới (render3d), để world3d biết mà không dựng hệ cỏ cũ. */
export function initThao({ renderer, scene, high = true }) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return null;
  ON = thaoStats.on = true;
  const S = high ? 160 : 112, N = high ? 640 : 448, TL = 2, G = S / TL, R = high ? [0, 14, 38, 64] : [0, 10, 24, 42], D = high ? [140, 26, 4.5] : [70, 14, 3];
  const mk = () => { const t = new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false }); t.texture.name = 'qh-dat'; return t; };
  const rt = [mk(), mk()], small = new THREE.WebGLRenderTarget(G, G, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); let front = 0;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 700); cam.up.set(0, 0, -1); const HI = 260, LO = 3.2, FAR = 700, gl = renderer.getContext();
  const u = { tG: { value: rt[0].texture }, uC: { value: new THREE.Vector4(1e7, 1e7, S, N) }, uHero: { value: new THREE.Vector4(0, -1e4, 0, 0) }, uPx: { value: 1e-3 }, uTip: { value: new THREE.Vector3(1.62, 1.46, 1.02) }, uBloom: { value: new THREE.Vector2(...({ xuan: [0.030, 0.05], ha: [0.018, 0.0], thu: [0.012, 0.30], dong: [0.008, 0.22] }[seasonOf()] || [0.01, 0.2])) } }; // tỉ lệ hoa dại · độ úa
  // --- ba cấp cỏ
  const root = new THREE.Group(); root.name = 'thao'; root.userData.noCollide = true; scene.add(root);
  const FR = { pars: 'varying vec2 vGT;', color: '{ diffuseColor.rgb = vGC;\n#ifdef QH_LIGHT\n gQhLeaf = 0.42 * vGT.x; gQhLeafT = vec3( 1.10, 1.18, 0.50 );\n#endif\n}' };
  const L = [[TL, D[0], high ? 3 : 2, 1, 0.0042], [TL * 2, D[1], 2, 1, 0.0105], [TL * 4, D[2], 1, 5, 0.021]].map(([sz, d, seg, tuft, wd], l) => {
    const n = Math.round(sz * sz * d), geo = patchGeo(n, seg, tuft, 71 + l), side = Math.ceil(R[l + 1] * 2 / sz) + 2, cap = side * side, at = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); at.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aT', at);
    const mat = material(`thao-${l}`, V_PARS, 'blade();', FR); Object.assign(mat.userData.u, u, { uLod: { value: new THREE.Vector4(l ? R[l] - 1 : -9, R[l + 1], wd, [1, 1.05, 1.15][l]) } });
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.renderOrder = 1; m.matrixAutoUpdate = false; m.name = `thao:${l}`; m.visible = false; root.add(m); return { m, geo, at, sz, tris: geo.index.count / 3, r0: l ? R[l] - 5 : 0, r1: R[l + 1] };
  });
  // --- lá rụng + hoa rơi quanh cây
  const nl = high ? 150 : 80, nf = high ? 12 : 6, lg = new THREE.InstancedBufferGeometry(); {
    const r = rng(907), p = [], al = [], ix = []; for (let i = 0; i < nl + nf; i++) { const o = p.length / 3, a = r() * 6.2832, q = Math.pow(r(), 0.62), h = r(), f = i >= nl ? 1 : 0; p.push(-1, 0, 0, 0, -0.62, 0, 1, 0, 0, 0, 0.62, 0); for (let k = 0; k < 4; k++) al.push(a, q, h, f); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    lg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); lg.setAttribute('aL', new THREE.Float32BufferAttribute(al, 4)); lg.setIndex(ix);
  }
  const LC = 72, la = ['aQ', 'aK'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(LC * 4), 4); lg.setAttribute(n, a); return a; }), lc = ['aA', 'aB'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(LC * 3), 3); lg.setAttribute(n, a); return a; }); lg.instanceCount = 0;
  const lm = material('thao-la', V_LIT, 'leaf();', { pars: 'varying vec2 vU; varying float vSh;', color: '{ vec2 q = vU; float e = vSh > 0.5 ? abs( q.x ) * 0.55 + abs( q.y ) * 1.35 : length( q * vec2( 0.9, 1.35 ) ); if ( e > 0.78 ) discard; diffuseColor.rgb = vGC * ( 0.82 + 0.30 * smoothstep( 0.02, 0.10, abs( q.y ) ) );\n#ifdef QH_LIGHT\n gQhLeaf = 0.35;\n#endif\n}' }, { roughness: 0.72 });
  Object.assign(lm.userData.u, u); const lit = new THREE.Mesh(lg, lm); lit.frustumCulled = false; lit.receiveShadow = true; lit.matrixAutoUpdate = false; lit.name = 'thao:la-rung'; lit.visible = false; root.add(lit);

  // --- chụp mặt đất
  const fsm = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform highp sampler2D t; void main(){ ivec2 o = ivec2(gl_FragCoord.xy) * ${N / G}; float m = 0.0, lo = 1e5, hi = -1e5, s = 0.0; for (int y = 0; y < ${N / G}; y++) for (int x = 0; x < ${N / G}; x++) { vec4 c = texelFetch(t, o + ivec2(x, y), 0); m = max(m, c.g); s += c.g; if (c.g > 0.03) { lo = min(lo, c.b); hi = max(hi, c.b); } } gl_FragColor = vec4(m, lo, hi, s / ${(N / G) ** 2}.0); }` })); fsm.frustumCulled = false;
  ghiKho(fsm.material); const fscn = new THREE.Scene(); fscn.add(fsm); const fcam = new THREE.Camera(), clr = new THREE.Color(), seen = new WeakSet();
  const lit3 = (m) => m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial) && m.fog !== false && !m.transparent && !m.userData.voMo && !(m.alphaTest > 0) && m.defines?.QH_LEAF === undefined && m.defines?.QH_GRASS === undefined; // cờ là chuỗi rỗng: phải so với undefined
  // chỉ chụp vật đã biên dịch xong chương trình: chụp vật lạ là ép biên dịch ngay giữa khung (đo lần đầu: khựng 4,7 s)
  const PR = renderer.properties, list = [], ready = (m, o) => { const q = PR.get(m), p = q.currentProgram; return !!p && (!p.isReady || p.isReady()) && !!q.instancing === !!o.isInstancedMesh; };
  function gate() { let n = 0; for (let i = list.length - 1; i >= 0; i--) { const o = list[i]; if (!o.parent) { list.splice(i, 1); seen.delete(o); continue; } const m = o.material; const l = m.defines?.QH_OWN !== undefined ? CAP_LAYER : CAP_LOW; if (Array.isArray(m) ? m.every((q) => ready(q, o)) : ready(m, o)) { o.layers.enable(l); n++; } else o.layers.disable(l); } thaoStats.ready = n; }
  function tag() { scene.traverse((o) => { if (o.isLight) { o.layers.enable(CAP_LAYER); o.layers.enable(CAP_LOW); return; } if (!o.isMesh || seen.has(o)) return; seen.add(o); if (o.isSkinnedMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; if (ms.every(lit3)) { list.push(o); thaoStats.tagged++; } }); gate(); }
  let job = null, C = null, cov = null, ver = -1, lastCap = -99, busy = false, t = 0;
  function quad(j, q) {
    const h = S / 2, x0 = (q & 1) ? 0 : -h, y0 = (q >> 1) ? 0 : -h, tg = rt[front ^ 1], N2 = N / 2; cam.left = x0; cam.right = x0 + h; cam.bottom = y0; cam.top = y0 + h;
    const k = { ac: renderer.autoClear, sa: renderer.shadowMap.autoUpdate, mw: scene.matrixWorldAutoUpdate, bg: scene.background, t: renderer.getRenderTarget(), a: renderer.getClearAlpha() }; renderer.getClearColor(clr);
    tg.viewport.set((q & 1) * N2, (q >> 1) * N2, N2, N2); tg.scissor.copy(tg.viewport); tg.scissorTest = true; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; scene.matrixWorldAutoUpdate = false; scene.background = null; const mx = getU(I.misc, 0); setU(I.cap, 1, 0, 2125, WATER); U.qhU.value[I.misc * 4] = 1;
    renderer.setRenderTarget(tg); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, false);
    // hai lượt chung một thang độ sâu: lượt thấp đặt máy ngay trên đầu người, mặt phẳng gần cắt sạch mái và tán (không cần lệnh discard trong shader)
    for (const [lay, top] of [[CAP_LAYER, HI], [CAP_LOW, LO]]) {
      cam.layers.set(lay); cam.near = 0; cam.far = FAR - HI + top; cam.updateProjectionMatrix(); cam.position.set(j.x, j.y + top, j.z); cam.lookAt(j.x, j.y - 10, j.z); cam.updateMatrixWorld();
      gl.depthRange((HI - top) / FAR, 1); renderer.render(scene, cam);
    }
    gl.depthRange(0, 1); setU(I.cap, 0, 0, 0, 0); U.qhU.value[I.misc * 4] = mx; tg.scissorTest = false; tg.viewport.set(0, 0, N, N); renderer.setRenderTarget(k.t); renderer.setClearColor(clr, k.a); renderer.autoClear = k.ac; renderer.shadowMap.autoUpdate = k.sa; scene.matrixWorldAutoUpdate = k.mw; scene.background = k.bg; thaoStats.quads++;
  }
  function finish(j) {
    const tg = rt[front ^ 1], keep = renderer.getRenderTarget(), ac = renderer.autoClear; fsm.material.uniforms.t.value = tg.texture; renderer.autoClear = false; renderer.setRenderTarget(small); renderer.render(fscn, fcam); renderer.setRenderTarget(keep); renderer.autoClear = ac;
    busy = true; const buf = new Float32Array(G * G * 4);
    renderer.readRenderTargetPixelsAsync(small, 0, 0, G, G, buf).then(() => { front ^= 1; u.tG.value = rt[front].texture; u.uC.value.set(j.x, j.z, S, N); C = j; cov = buf; let c = 0, n = 0; for (let i = 0; i < G * G; i++) if (buf[i * 4] > 0.12) { n++; c += buf[i * 4 + 3]; } thaoStats.cov = +(c / (G * G)).toFixed(3); thaoStats.tiles = n; thaoStats.caps++; busy = false; }, () => { busy = false; });
  }
  const kt = new THREE.Vector2(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere();
  function cull(px, pz, camera) {
    const t0 = performance.now(); fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let tris = 0; const x0 = C.x - S / 2, z1 = C.z + S / 2, cx = camera.position.x, cz = camera.position.z;
    L.forEach((l, li) => {
      const k = l.sz / TL, a = l.at.array; let n = 0; const i0 = Math.floor((px - l.r1 - x0) / l.sz), j0 = Math.floor((pz - l.r1 - (C.z - S / 2)) / l.sz), m = Math.ceil(l.r1 * 2 / l.sz) + 1;
      for (let j = Math.max(0, j0); j < Math.min(G / k, j0 + m); j++) for (let i = Math.max(0, i0); i < Math.min(G / k, i0 + m); i++) {
        const wx = x0 + i * l.sz, wz = C.z - S / 2 + j * l.sz, mx = wx + l.sz / 2, mz = wz + l.sz / 2, d = Math.hypot(mx - cx, mz - cz), h = l.sz * 0.71; if (d - h > l.r1 || d + h < l.r0) continue;
        let mm = 0, lo = 1e5, hi = -1e5; for (let b = 0; b < k; b++) for (let e = 0; e < k; e++) { const o = ((G - 1 - (j * k + b)) * G + i * k + e) * 4; if (cov[o] > 0.05) { mm = Math.max(mm, cov[o]); lo = Math.min(lo, cov[o + 1]); hi = Math.max(hi, cov[o + 2]); } } if (mm <= 0.05) continue;
        sp.center.set(mx, (lo + hi) / 2 + 0.2, mz); sp.radius = h + (hi - lo) / 2 + 0.4; if (!fr.intersectsSphere(sp)) continue; if (n >= a.length / 4) break;
        a[n * 4] = wx; a[n * 4 + 1] = wz; a[n * 4 + 2] = l.sz; a[n * 4 + 3] = ((Math.round(wx / l.sz) * 7 + Math.round(wz / l.sz) * 13) % 4 + 4) % 4; n++;
      }
      l.at.clearUpdateRanges(); l.at.addUpdateRange(0, n * 4); l.at.needsUpdate = n > 0; l.geo.instanceCount = n; l.m.visible = n > 0; thaoStats.patches[li] = n; tris += n * l.tris;
    });
    thaoStats.tris = tris; thaoStats.cullMs = +(thaoStats.cullMs * 0.95 + (performance.now() - t0) * 0.05).toFixed(3);
  }
  let litAt = -9;
  function litter(px, pz) {
    const T = litterTrees(px, pz, 48, LC); let n = 0; for (const q of T) { la[0].array.set([q.x, q.y, q.z, q.r], n * 4); la[1].array.set([q.h, q.size, q.amount, q.shape], n * 4); lc[0].array.set(q.a, n * 3); lc[1].array.set(q.b, n * 3); n++; } for (const a of [...la, ...lc]) a.needsUpdate = true; lg.instanceCount = n; lit.visible = n > 0; thaoStats.litter = n;
  }
  return {
    root, stats: thaoStats, u, L,
    /** (px, py, pz) người chơi; camera máy quay; chạy trước khi vẽ cảnh. */
    update({ x: px, y: py, z: pz, camera, dt, active = true }) {
      t += dt; root.visible = active; if (!active) return; u.uHero.value.set(px, py, pz, 1); u.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, renderer.getDrawingBufferSize(kt).y); // góc nhìn của một điểm ảnh
      if (!job && !busy) { const far = !C || Math.hypot(px - C.x, pz - C.z) > 14 || Math.abs(py - C.y) > 4, st = ver !== tallVersion.n || t - lastCap > 12; if ((far && t - lastCap > 0.25) || (st && t - lastCap > 3)) { ver = tallVersion.n; lastCap = t; tag(); job = { x: Math.round(px / 8) * 8, y: py, z: Math.round(pz / 8) * 8, q: 0 }; } }
      if (job) { const t0 = performance.now(); quad(job, job.q++); if (job.q > 3) { const j = job; job = null; finish(j); } thaoStats.capMs = +(Math.max(thaoStats.capMs * 0.98, performance.now() - t0)).toFixed(2); }
      if (cov) { cull(px, pz, camera); if (t - litAt > 1) { litAt = t; litter(px, pz); } }
    },
    bytes: () => N * N * 20 * 2 + G * G * 16,
  };
}
