// ============================================================================
//  QUANG HỌC › DA · MẮT · MÔI · MI — MỘT vật liệu cho mọi đầu người (docs/QUANG-HOC-MANIFEST.md §11)
//
//  Không ảnh da riêng cho từng người: lỗ chân lông, vân da, loang máu, nếp môi, sợi mày, chân râu tính trong shader theo toạ độ ĐẦU (mm)
//  + mặt nạ theo đỉnh; hai ảnh lát 512² dùng chung cho cả game, sinh trên GPU lúc vào. Số riêng của mỗi đầu (màu da, máu, tuổi, môi, tóc,
//  mống mắt, độ mở mắt) đi nhờ hai «xương số» trong ảnh xương → mọi đầu chung một chương trình, một bộ uniform.
//  Da: tán xạ dưới da tích phân sẵn theo độ cong (Penner 2011; hồ sơ 6 Gauss của d'Eon 2007), hai thuỳ bóng (Karis 2016), ánh sáng xuyên vành tai.
//  Mắt: giác mạc lồi khúc xạ xuống mống mắt, tụ quang phía đối đèn, bờ mí đổ bóng lên nhãn cầu, màng nước mắt soi trời.
// ============================================================================
import * as THREE from 'three';
import { ghiKho } from './gpu.js';
import { coGlsl, coFrag } from './nguoi-co.js';

/** Vị trí hai «xương số» trong bộ xương đầu (nguoi-dau.js › XUONG) */
export const SO = 14, SO2 = 15, NET = 16, NET2 = 17, HAM = 9, CONG = 0.16;

// ---------------------------------------------------------------------------------------------------------------- bảng tán xạ dưới da
/** Bảng W × H RGBA (float): ngang = N·L −1…1, dọc = độ cong 0…CONG (1/mm). */
export function bangDa(W = 64, H = 32) {
  const G = [[0.0064, 0.233, 0.455, 0.649], [0.0484, 0.100, 0.336, 0.344], [0.187, 0.118, 0.198, 0], [0.567, 0.113, 0.007, 0.007], [1.99, 0.358, 0.004, 0], [7.41, 0.078, 0, 0]], o = new Float32Array(W * H * 4), n = 72;
  for (let j = 0; j < H; j++) {
    const r = 1 / Math.max(CONG * (j + 0.5) / H, 1.5e-3), lim = Math.min(Math.PI, 11 / r), K = []; let w0 = 0, w1 = 0, w2 = 0;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 - 1, x = Math.sign(t) * t * t * lim, dx = 2 * Math.abs(t) * lim * 2 / n, d = 2 * r * Math.sin(Math.abs(x) / 2); let a = 0, b = 0, c = 0; for (const [v, p, q, s] of G) { const e = Math.exp(-d * d / (2 * v)) / (6.2832 * v) * dx; a += p * e; b += q * e; c += s * e; } K.push([x, a, b, c]); w0 += a; w1 += b; w2 += c; }
    for (let i = 0; i < W; i++) { const th = Math.acos(Math.max(-1, Math.min(1, (i + 0.5) / W * 2 - 1))), k = (j * W + i) * 4; let a = 0, b = 0, c = 0; for (const [x, p, q, s] of K) { const l = Math.max(0, Math.cos(th + x)); a += l * p; b += l * q; c += l * s; } o[k] = a / w0; o[k + 1] = b / w1; o[k + 2] = c / w2; o[k + 3] = 1; }
  }
  return o;
}
function anhBang() {
  const W = 64, H = 32, f = bangDa(W, H), h = new Uint16Array(f.length); for (let i = 0; i < f.length; i++) h[i] = THREE.DataUtils.toHalfFloat(f[i]);
  const t = new THREE.DataTexture(h, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.name = 'qh-da-tanxa'; t.needsUpdate = true; return t;
}

// ---------------------------------------------------------------------------------------------------------------- ảnh lát vân da (24 mm, liền mạch)
const LAT = 24; // mm một ô
const VAN = /* glsl */`
precision highp float; varying vec2 vUv;
vec3 h3( vec2 p, float N, float s ) { p = mod( p, N ); vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) + s * 0.137 ); q += dot( q, q.yxz + 33.33 ); return fract( ( q.xxy + q.yzz ) * q.zyx ); }
float lo( vec2 u, float N, float s, float a, float b ) { vec2 p = u * N, i = floor( p ), f = p - i; float h = 0.0; for ( int y = -1; y <= 1; y++ ) for ( int x = -1; x <= 1; x++ ) { vec2 o = vec2( x, y ); vec3 r = h3( i + o, N, s ); vec2 d = o + 0.5 + ( r.xy - 0.5 ) * 0.86 - f; d.y *= 0.82; float R = mix( a, b, r.z * r.z ); h = max( h, exp( - dot( d, d ) / ( R * R ) ) * mix( 0.42, 1.0, r.z ) ); } return h; }
float ranh( vec2 u, float N, float s ) { vec2 p = u * N, i = floor( p ), f = p - i; float a = 9.0, b = 9.0; for ( int y = -1; y <= 1; y++ ) for ( int x = -1; x <= 1; x++ ) { vec2 o = vec2( x, y ); vec2 d = o + 0.5 + ( h3( i + o, N, s ).xy - 0.5 ) * 0.92 - f; float e = length( d ); if ( e < a ) { b = a; a = e; } else if ( e < b ) b = e; } return smoothstep( 0.0, 0.40, b - a ); }
float nh( vec2 u, float N, float s ) { vec2 p = u * N, i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h3( i, N, s ).x, h3( i + vec2( 1, 0 ), N, s ).x, f.x ), mix( h3( i + vec2( 0, 1 ), N, s ).x, h3( i + vec2( 1, 1 ), N, s ).x, f.x ), f.y ); }
float P( vec2 u ) { return lo( u, 19.0, 1.0, 0.085, 0.20 ); }
float M( vec2 u ) { vec2 w = u + ( vec2( nh( u, 7.0, 3.0 ), nh( u, 7.0, 5.0 ) ) - 0.5 ) * 0.03; return ranh( w, 44.0, 2.0 ) * 0.62 + ranh( w, 91.0, 4.0 ) * 0.26 + nh( u, 30.0, 6.0 ) * 0.30; }
void main() {
  #ifdef CAO
    gl_FragColor = vec4( P( vUv ), M( vUv ), nh( vUv, 5.0, 7.0 ) * 0.5 + nh( vUv, 11.0, 8.0 ) * 0.3 + nh( vUv, 23.0, 9.0 ) * 0.2, lo( vUv, 27.0, 11.0, 0.10, 0.17 ) );
  #else
    const float e = 0.0013; vec2 x = vec2( e, 0.0 ), y = vec2( 0.0, e ); float k = 1.0 / ( 2.0 * e * ${LAT}.0 ); // độ dốc thật: mm cao / mm dài
    vec2 a = - vec2( P( vUv + x ) - P( vUv - x ), P( vUv + y ) - P( vUv - y ) ) * k * 0.085, b = vec2( M( vUv + x ) - M( vUv - x ), M( vUv + y ) - M( vUv - y ) ) * k * 0.034;
    gl_FragColor = vec4( a, b ) * 0.5 + 0.5;
  #endif
}`;
let vanMat = null;
/** Hai chương trình nướng, gửi biên dịch từ lúc vào game (gpu.js › hamNong). */
export const chuanBiVanDa = () => (vanMat ||= [{}, { CAO: '' }].map((defines) => ghiKho(new THREE.ShaderMaterial({ defines, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: VAN, depthTest: false, depthWrite: false, toneMapped: false, fog: false }))));
/** Sinh hai ảnh lát trên GPU (một lần). */
export function sinhVanDa(renderer, cao = 512) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), geo = new THREE.PlaneGeometry(2, 2), sc = new THREE.Scene(), me = new THREE.Mesh(geo); me.frustumCulled = false; sc.add(me);
  const cu = renderer.getRenderTarget(), au = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  const [mDoc, mCao] = chuanBiVanDa(), lam = (mat, name) => {
    const t = new THREE.WebGLRenderTarget(cao, cao, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, stencilBuffer: false, generateMipmaps: true, colorSpace: THREE.NoColorSpace }); t.texture.anisotropy = 4; t.texture.name = name;
    me.material = mat; renderer.setRenderTarget(t); renderer.render(sc, cam); me.material.dispose(); return t.texture;
  };
  const r = { doc: lam(mDoc, 'qh-da-doc'), cao: lam(mCao, 'qh-da-cao') }; vanMat = null; renderer.setRenderTarget(cu); renderer.autoClear = au; renderer.shadowMap.autoUpdate = sh; geo.dispose(); return r;
}

// ---------------------------------------------------------------------------------------------------------------- GLSL
/** Lệch dáng mặt của từng người ngay trong bước đỉnh (mặt dài / rộng / trán / hàm: bốn số ở ô trống của hai «xương số»): cả phố dùng chung một lưới mỗi mô hình
 *  mà không ai trùng mặt. Công thức là nanMat của nguoi-khuon.js, chỉ phần lệch. */
export const V_NAN = /* glsl */`
float dSs( float a, float b, float x ) { float t = clamp( ( x - a ) / ( b - a ), 0.0, 1.0 ); return t * t * ( 3.0 - 2.0 * t ); }
vec3 dNan( vec3 m ) {
  vec4 a = getBoneMatrix( ${SO}.0 )[ 3 ]; mat4 T = getBoneMatrix( ${SO2}.0 ); vec3 p = m * 1000.0; float ky = 0.085 * a.z, kr = 5.2 * a.w, kt = 0.07 * T[ 1 ].w, kh = 5.0 * T[ 2 ].w, ax = abs( p.x ), y = p.y;
  if ( y < - 12.0 ) p.y = - 12.0 + max( y + 12.0, - 110.0 ) * ( 1.0 + ky ) + min( 0.0, y + 122.0 ); else if ( y > 24.0 ) p.y = 24.0 + ( y - 24.0 ) * ( 1.0 + kt * dSs( - 90.0, 10.0, p.z ) );
  p.x += ( p.x < 0.0 ? - 1.0 : 1.0 ) * ( kr * dSs( 36.0, 66.0, ax ) * dSs( - 100.0, - 30.0, p.z ) * ( 1.0 - 0.5 * dSs( 20.0, 80.0, y ) ) * ( 1.0 - 0.4 * dSs( - 40.0, - 100.0, y ) ) + kh * dSs( 24.0, 56.0, ax ) * dSs( - 34.0, - 76.0, y ) * ( 1.0 - dSs( - 108.0, - 150.0, y ) ) * dSs( - 112.0, - 30.0, p.z ) );
  return p * 0.001;
}
${coGlsl(NET, NET2, HAM)}`;
const V_PARS = /* glsl */`
attribute vec4 aPt; attribute vec4 aA; attribute vec4 aC;
varying vec4 vDp; varying vec4 vDa; varying vec4 vDc; varying highp vec4 vDq; varying highp vec4 vDh;
`;
/* cổ có râu che (uv.y = 1): cổ mới lùi 4,5 mm theo tia nhìn (chỉ đổi độ sâu, không đổi chỗ trên màn hình): ở mép cổ áo vải luôn thắng da dù hai mặt chỉ cách nhau một, hai milimét. Cổ ghép vào da gốc: nhích ra 2,2 mm để phủ lên da gốc ở dải nối */
const V_LUI = /* glsl */`
#ifdef USE_SKINNING
{ float wc = dot( vec4( equal( skinIndex, vec4( 1.0 ) ) ) + vec4( equal( skinIndex, vec4( 2.0 ) ) ), skinWeight ); if ( wc > 0.0 && aPt.x < 0.002 ) gl_Position = projectionMatrix * vec4( mvPosition.xyz * ( 1.0 + ( uv.y > 0.985 ? 0.0045 : uv.y < 0.7 ? - 0.0040 : 0.0 ) * wc / max( 0.1, length( mvPosition.xyz ) ) ), 1.0 ); }
#endif`;
/** Cơ mặt (nguoi-co.js): chỉ da và túi miệng (vành túi dính liền môi); nhãn cầu, lệ, mi, răng, lưỡi không đi theo */
const V_CO = /* glsl */`
#ifdef USE_SKINNING
if ( aPt.x < 0.002 || ( aPt.x > 0.0176 && aPt.y < 0.5 ) ) dCoPhap( position * 1000.0, objectNormal );
#endif
`;
const V_MAIN = /* glsl */`
#ifdef USE_SKINNING
{ vDp = aPt; vDa = aA; vDc = aC; mat4 b = getBoneMatrix( 0.0 ); vec3 w = skinned.xyz - b[ 3 ].xyz; vDq = vec4( position * 1000.0, uv.x ); vDh = vec4( w * mat3( b ) / dot( b[ 0 ].xyz, b[ 0 ].xyz ) * 1000.0, uv.y ); }
#endif
`;
/** Phần chung của da và tóc: đọc xương, bóng tự đổ giải tích của sống mũi, cung mày, cằm. */
export const F_CHUNG = /* glsl */`
uniform highp sampler2D boneTexture; uniform highp mat4 modelViewMatrix;
vec4 dRow( int b, int k ) { int j = b * 4 + k, w = textureSize( boneTexture, 0 ).x; return texelFetch( boneTexture, ivec2( j % w, j / w ), 0 ); }
mat3 dRot( int b ) { return mat3( normalize( dRow( b, 0 ).xyz ), normalize( dRow( b, 1 ).xyz ), normalize( dRow( b, 2 ).xyz ) ); }
mat3 dMv( int b ) { mat3 m = mat3( modelViewMatrix ) * dRot( b ); return mat3( normalize( m[ 0 ] ), normalize( m[ 1 ] ), normalize( m[ 2 ] ) ); } // xương nằm trong hệ nhân vật → hệ camera
// bóng của một khối bầu dục lên điểm p theo tia l (không gian đầu, mm): khoảng cách gần nhất giữa tia và khối / bề rộng nửa tối
float dBau( vec3 p, vec3 l, vec3 c, vec3 r, float mem ) {
  vec3 o = ( p - c ) / r, d = l / r; float dd = dot( d, d ), b = dot( o, d ), oo = dot( o, o ), t = - b / dd; if ( t <= 0.0 ) return 1.0;
  float h = sqrt( max( oo - b * b / dd, 0.0 ) ), m = min( r.x, min( r.y, r.z ) ); return 1.0 - ( 1.0 - smoothstep( - 0.6, 1.0, ( h - 1.0 ) * m / ( mem + t * 0.075 ) ) ) * smoothstep( 0.02, 0.22, sqrt( oo ) - 1.0 );
}
float dBong( vec3 p, vec3 l ) {
  float s = 1.0; vec3 q = vec3( abs( p.x ), p.yz );
  if ( p.y < 24.0 && p.y > - 108.0 && p.z > - 30.0 ) { // sống mũi (xiên theo mặt) + chóp mũi + cánh mũi
    vec3 pp = vec3( p.xy, p.z + p.y * 0.30 ), ll = vec3( l.xy, l.z + l.y * 0.30 ); s *= dBau( pp, ll, vec3( 0.0, - 9.0, 11.0 ), vec3( 6.8, 27.0, 9.5 ), 1.6 ) * dBau( p, l, vec3( 0.0, - 32.5, 21.0 ), vec3( 13.5, 9.0, 15.0 ), 1.4 );
  }
  if ( p.y < 22.0 && p.y > - 60.0 && p.z > - 20.0 ) s *= mix( 1.0, dBau( p, l, vec3( sign( p.x + 1e-4 ) * 27.0, 28.0, 5.0 ), vec3( 27.0, 8.6, 15.5 ), 4.2 ), 0.26 ); // cung mày
  if ( p.y < - 66.0 ) s *= mix( dBau( p, l, vec3( 0.0, - 64.0, - 30.0 ), vec3( 57.0, 42.0, 48.0 ), 3.0 ), 1.0, smoothstep( - 90.0, - 112.0, p.y ) ); // cằm đổ xuống cổ; sát cổ áo thì để bóng thật (bản đồ bóng) lo, như da cũ ngay bên dưới
  return s;
}
`;
const F_PARS = /* glsl */`
varying vec4 vDp; varying vec4 vDa; varying vec4 vDc; varying highp vec4 vDq; varying highp vec4 vDh;
uniform sampler2D uDaD; uniform sampler2D uDaH; uniform sampler2D uSss;
${coFrag(NET, NET2)}
float gPart = 0.0, gDao = 1.0, gCong = 0.05, gMong = 0.1, gF0 = 0.028, gNhanB = 1.0, gLo = 0.0, gTo = 0.0; vec3 gGN = vec3( 0.0, 0.0, 1.0 ), gHp = vec3( 0.0 ), gIris = vec3( 0.0 ); mat3 gDR = mat3( 1.0 ), gER = mat3( 1.0 ); vec2 gIq = vec2( 0.0 ); float gIr = 9.0, gMatA = 0.0065;
const float RT[ 8 ] = float[ 8 ]( 0.0, 8.6, 15.2, 22.8, 29.8, 36.6, 46.8, 57.0 ), RD[ 8 ] = float[ 8 ]( 0.0, 5.4, 11.4, 18.3, 25.4, 32.4, 43.4, 54.0 ); // ranh giới răng trên, dưới (mm dọc cung, từ giữa)
float dSh( float u, float a, float b ) { u = clamp( u, 1e-3, 0.999 ); float p = a / ( a + b ); return pow( u, a ) * pow( 1.0 - u, b ) / ( pow( p, a ) * pow( 1.0 - p, b ) ); }
// sợi mày trong hệ (dọc mày X mm, ngang mày Y mm): ba lớp sợi theo dòng chảy; trả độ phủ
float dMay( float s, float t, float seed, float day, float px ) {
  float X = s * 41.0, Y = t * 3.4, a = 0.0;
  for ( int k = 0; k < 8; k++ ) { // 0–4 mọc từ mép dưới lên và ra ngoài, 5–7 từ mép trên xuống; gốc nằm trên một hàng, cả sợi suy từ toạ độ gốc
    float f = float( k ), up = k < 5 ? 1.0 : - 1.0, y0 = k < 5 ? mix( - 3.5, 1.4, f * 0.25 ) : mix( 3.4, 0.6, ( f - 5.0 ) * 0.5 ), dy = ( Y - y0 ) * up; if ( dy < 0.0 ) continue;
    float fi = k < 5 ? mix( 1.26, 0.50, smoothstep( - 0.05, 0.46, s ) ) - 0.20 * smoothstep( 0.45, 1.0, s ) - ( 0.5 - fract( f * 0.618 ) ) * 0.16 : mix( 0.52, 0.22, smoothstep( 0.10, 0.60, s ) ), n = sin( fi ), u = ( X - dy * cos( fi ) / n ) / 0.40 + f * 0.37 + seed; for ( int o = -1; o <= 1; o++ ) { /* sợi lệch góc nhau nên phải xét cả sợi hàng xóm */ float id = floor( u ) + float( o ), r1 = fract( sin( id * 12.9898 + f * 4.1 ) * 43758.5453 ), r2 = fract( sin( id * 78.233 + f * 9.7 ) * 24634.6345 ), q = dy / ( n * ( k < 5 ? mix( 4.0, 7.4, r1 ) * mix( 1.0, 0.72, f * 0.25 ) : mix( 2.6, 5.0, r1 ) ) );
    if ( q > 1.0 || r2 > day * smoothstep( - 0.10, 0.16, s + ( r1 - 0.5 ) * 0.10 ) || ( k > 4 && s < 0.10 + r1 * 0.10 ) ) continue;
    float w = 0.055 * ( 1.0 - q * 0.86 ) * ( 0.75 + 0.5 * r1 ), d = abs( u - id - 0.5 + ( r2 - 0.5 ) * 0.6 + ( fract( r1 * 7.31 ) - 0.5 ) * 2.4 * q ) * 0.40 * n, aa = max( px * 0.62, 0.010 );
    a = 1.0 - ( 1.0 - a ) * ( 1.0 - ( 1.0 - smoothstep( w - aa * 0.4, w + aa, d ) ) * min( 1.0, w * 1.9 / aa ) );
    }
  }
  return a;
}
`;
const F_MAIN = /* glsl */`
#ifdef USE_SKINNING
{
  vec4 kDp = clamp( vDp, 0.0, 1.0 ), kDa = clamp( vDa, 0.0, 1.0 ), kDc = clamp( vDc, 0.0, 1.0 ); // MSAA: tam giác mảnh nhìn nghiêng thì tâm điểm ảnh nằm ngoài tam giác, hệ số 0…1 bị ngoại suy lên hàng trăm (đo: 32.752 trong ảnh HDR) → loé trắng
  gPart = floor( kDp.x * 255.0 + 0.5 ); vec3 p = vDq.xyz; gHp = vDh.xyz; gGN = normal; gDao = kDc.x; gDR = dMv( 0 );
  vec4 A0 = dRow( ${SO}, 0 ), A1 = dRow( ${SO}, 1 ), A2 = dRow( ${SO}, 2 ), A3 = dRow( ${SO}, 3 ), B0 = dRow( ${SO2}, 0 ), B1 = dRow( ${SO2}, 1 ), B2 = dRow( ${SO2}, 2 ), B3 = dRow( ${SO2}, 3 );
  // A0 màu da, loang · A1 máu, tuổi, dầu, chân râu · A2 màu môi, bóng môi · A3 hạt, độ dày mày, 0, 0 · B0 xi, W, xếch, mở mắt · B1 nhắm T, P, đồng tử, 0 · B2 màu tóc, 0 · B3 màu mống, trang điểm (viền mi, phấn mắt, da mịn)
  float px = max( length( dFdx( p ) ), length( dFdy( p ) ) ), seed = A3.x, tuoi = A1.y, tp = B3.w; vec3 al = A0.rgb; float ro = 0.46; dCoDoc( p.x );
  if ( gPart < 0.5 || ( gPart > 1.5 && gPart < 2.5 ) ) { // ===== DA
    if ( vDq.y < - 62.0 && vDh.w < 0.60 ) { // mép dưới của cổ: tan dần vào da cổ gốc
      diffuseColor.a = smoothstep( 0.425, 0.535, vDh.w );
      #ifdef ALPHA_TO_COVERAGE
        diffuseColor.a = clamp( diffuseColor.a + ( qhIgn( gl_FragCoord.xy ) - 0.5 ) * 0.26 * smoothstep( 0.0, 0.1, diffuseColor.a ), 0.0, 1.0 ); if ( diffuseColor.a < 0.02 ) discard;
      #else
        if ( diffuseColor.a < qhIgn( gl_FragCoord.xy ) + 0.004 ) discard;
      #endif
    }
    float moi = kDp.y, qu = kDp.w, hong = kDa.y, rau = kDa.z, bo = kDc.w, wet = step( 1.5, gPart ); gDao = mix( 0.95, gDao, vDq.y < - 62.0 ? smoothstep( 0.47, 0.68, vDh.w ) : 1.0 ); /* dải nối: da cũ bên dưới không có độ khuất nướng sẵn */ gMong = kDa.w; gCong = max( kDc.y * ${CONG}, 0.006 );
    vec3 nq = normal * gDR; if ( moi > 0.01 && wet < 0.5 ) { vec3 hy = dRow( 0, 1 ).xyz; gDao = mix( gDao, max( gDao, mix( 0.36, 0.80, smoothstep( - 0.4, 0.5, nq.y ) ) ), smoothstep( 0.4, 5.0, - 94.0 * dot( dRow( 9, 2 ).xyz, hy ) / dot( hy, hy ) + dot( dHe( p.x ), vec2( 1.0, - 1.0 ) ) ) * smoothstep( 0.0, 0.3, moi ) ); } /* hé miệng: khe giữa hai môi hết khuất, lòng môi dưới ướt đón trời */ vec3 w3 = pow( abs( nq ), vec3( 5.0 ) ); w3 /= w3.x + w3.y + w3.z;
    float T = exp( - pow( ( abs( p.x ) - 6.0 ) / 17.0, 2.0 ) - pow( ( p.y + 24.0 ) / 20.0, 2.0 ) ) + 0.55 * exp( - pow( p.x / 30.0, 2.0 ) - pow( ( p.y - 50.0 ) / 20.0, 2.0 ) ) * step( 0.0, p.z ) + 0.5 * exp( - pow( p.x / 15.0, 2.0 ) - pow( ( p.y + 88.0 ) / 11.0, 2.0 ) ) * step( - 20.0, p.z ); T = clamp( T, 0.0, 1.0 );
    float mi = smoothstep( 9.0, 3.0, abs( p.y + 1.0 ) ) * smoothstep( 9.0, 17.0, abs( p.x ) ) * ( 1.0 - smoothstep( 50.0, 58.0, abs( p.x ) ) ); // vùng mí: da mỏng, mịn
    vec4 n0 = qhN4( p * 0.10 + seed ), n1 = qhN4( p * 0.36 + seed * 1.7 ), n2 = qhN4( p * 1.15 + seed ); float lop = 0.0, van = 0.5, chan = 0.0, hh = 0.0, nep = 0.0, gap = 0.0;
    float gan = 1.0 - smoothstep( 0.22, 0.75, px );
    if ( gan > 0.0 ) {
      vec3 q = p / ${LAT}.0, gx = dFdx( q ), gy = dFdy( q ); q += seed;
      vec4 z = textureGrad( uDaD, q.xy, gx.xy, gy.xy ) * 2.0 - 1.0, x = textureGrad( uDaD, q.zy, gx.zy, gy.zy ) * 2.0 - 1.0, y = textureGrad( uDaD, q.xz, gx.xz, gy.xz ) * 2.0 - 1.0, hz = textureGrad( uDaH, q.xy, gx.xy, gy.xy ) * w3.z + textureGrad( uDaH, q.zy, gx.zy, gy.zy ) * w3.x + textureGrad( uDaH, q.xz, gx.xz, gy.xz ) * w3.y;
      float ap = ( 0.35 + 0.85 * T + 0.35 * hong + 0.25 * rau ) * ( 1.0 - moi ) * ( 1.0 - mi * 0.8 ) * ( 1.0 - wet ) * ( 0.75 + tuoi * 0.6 ), am = ( 0.70 + 0.35 * mi + tuoi * 0.35 ) * ( 1.0 - 0.6 * moi ) * ( 1.0 - wet );
      vec3 g = w3.z * vec3( z.xy, 0.0 ) * ap + w3.x * vec3( 0.0, x.y, x.x ) * ap + w3.y * vec3( y.x, 0.0, y.y ) * ap + ( w3.z * vec3( z.zw, 0.0 ) + w3.x * vec3( 0.0, x.w, x.z ) + w3.y * vec3( y.z, 0.0, y.w ) ) * am;
      g *= gan; g -= nq * dot( g, nq ); normal = normalize( gDR * ( nq - g ) ); lop = hz.r * ap * gan; van = mix( 0.5, hz.g, am * gan ); chan = hz.a * gan;
    }
    // nếp nhăn, nếp môi: độ cao (mm) → bẻ pháp tuyến theo đạo hàm màn hình
    {
      float ax = abs( p.x ), h = 0.0, t2 = tuoi * tuoi; vec4 nt = qhN4( p * 0.032 + seed * 2.3 );
      { float y = p.y + ( nt.r - 0.5 ) * 13.0 + ( n0.r - 0.5 ) * 2.2 - ax * 0.05, k = smoothstep( 32.0, 40.0, p.y ) * ( 1.0 - smoothstep( 62.0, 74.0, p.y ) ) * ( 1.0 - smoothstep( 34.0, 52.0, ax ) ); h -= k * ( 0.015 + 0.80 * smoothstep( 0.22, 0.95, tuoi ) + ( 0.42 + 0.55 * tuoi ) * mix( max( e1, e2 * 0.6 ), e2, smoothstep( 14.0, 34.0, ax ) ) ) * pow( 0.5 + 0.5 * cos( y * 0.66 ), mix( mix( 9.0, 5.0, tuoi ), 3.6, max( e1, e2 ) * ( 1.0 - tuoi ) ) ) * ( 0.20 + 1.1 * nt.g + 0.5 * n1.g * n0.a ); } // trán
      { float r = length( vec2( ax - 46.0, p.y - 1.0 ) ), a = atan( p.y - 1.0, ax - 46.0 ); h -= ( t2 * 0.66 + e6 * ( 0.10 + 0.62 * tuoi ) ) * smoothstep( 4.0, 8.0, r ) * ( 1.0 - smoothstep( 17.0, 31.0, r ) ) * smoothstep( 0.95, 0.4, abs( a ) ) * pow( 0.5 + 0.5 * cos( a * 11.0 + n0.g * 3.0 ), 5.0 ); } // chân chim
      { float d = length( vec2( ( ax - 31.0 ) * 0.62, p.y - 4.0 ) ); h -= ( 0.02 + 0.40 * smoothstep( 0.10, 0.95, tuoi ) + ( e6 * 0.24 + e7 * 0.16 ) * ( 0.45 + 0.9 * tuoi ) ) * exp( - pow( ( ax - 30.0 ) / 13.0, 2.0 ) ) * smoothstep( - 6.0, - 9.0, p.y ) * smoothstep( - 21.0, - 15.0, p.y ) * pow( 0.5 + 0.5 * cos( d * 1.9 + n0.b * 2.0 ), 4.0 ); } // dưới mắt
      if ( tuoi > 0.25 || eCo > 0.004 ) { float g = smoothstep( 0.25, 0.95, tuoi ), lx = nt.b * 5.0 - 2.5;
        h -= ( g * 0.60 + e4 * ( 0.34 + 0.85 * tuoi ) ) * exp( - pow( ( ax - 8.2 - ( p.y - 20.0 ) * 0.08 + lx * 0.5 ) / mix( 1.5, 2.6, e4 * ( 1.0 - tuoi ) ), 2.0 ) ) * ( 0.55 + 0.6 * step( 0.0, p.x ) ) * smoothstep( 9.0, 15.0, p.y ) * ( 1.0 - smoothstep( 27.0, 37.0, p.y ) ); // cau mày
        h -= ( g * 0.42 + e9 * 0.55 + e4 * 0.16 ) * ( exp( - pow( ( p.y - 7.5 + ax * 0.10 + lx * 0.6 ) / 0.8, 2.0 ) ) + 0.6 * exp( - pow( ( p.y - 3.4 + ax * 0.12 + lx * 0.6 ) / 0.7, 2.0 ) ) ) * ( 1.0 - smoothstep( 8.0, 13.0, ax ) ); // sống mũi
        { float v = clamp( ( - 33.0 - p.y ) / 32.0, 0.0, 1.3 ), cx = 20.5 + 13.5 * pow( v, 1.25 ), d = ax - cx + lx * 0.5; float gc = min( e12 * 0.85 + e10 * 0.65 + e9 * 0.55, 1.1 ); gap = gc * exp( - d * d / ( d < 0.0 ? 120.0 : 30.0 ) ) * smoothstep( - 27.0, - 37.0, p.y ) * ( 1.0 - smoothstep( - 54.0, - 68.0, p.y ) ) * ( 1.0 - moi ); h -= ( ( g + gc * ( 0.42 + 0.70 * tuoi ) ) * 1.05 * exp( - pow( d / mix( 2.0, 3.2, gc * ( 1.0 - g ) ), 2.0 ) ) + ( 0.22 * g * g * smoothstep( 0.35, 0.7, nt.a + n1.g * 0.3 ) + ( e12 * ( 0.10 + 0.55 * tuoi ) + e14 * 0.4 ) * smoothstep( - 46.0, - 54.0, p.y ) ) * exp( - pow( ( d - 8.5 ) / 1.6, 2.0 ) ) ) * smoothstep( - 31.0, - 37.0, p.y ) * ( 1.0 - smoothstep( - 68.0, - 76.0, p.y ) * 1.0 ); } // rãnh mũi – má và nếp má song song
        h -= ( g * 0.66 + e15 * ( 0.45 + 0.4 * tuoi ) ) * exp( - pow( ( ax - 27.5 - ( - 66.0 - p.y ) * 0.16 + lx * 0.4 ) / 1.8, 2.0 ) ) * smoothstep( - 63.0, - 68.0, p.y ) * smoothstep( - 92.0, - 84.0, p.y ); // khoé miệng xuống cằm
        h -= g * g * 0.24 * pow( 0.5 + 0.5 * cos( p.x * 1.55 + n0.g * 3.0 ), 8.0 ) * smoothstep( - 45.0, - 48.0, p.y ) * smoothstep( - 57.0, - 54.0, p.y ) * ( 1.0 - smoothstep( 17.0, 24.0, ax ) ); // nếp dọc môi trên
        { float c = qhN4( vec3( ax * 0.30 + p.y * 0.22, p.y * 0.30 - ax * 0.20, seed + 4.0 ) ).a, m = smoothstep( 18.0, 34.0, ax ) * smoothstep( - 92.0, - 70.0, p.y ) * ( 1.0 - smoothstep( - 8.0, 2.0, p.y ) ); h -= g * g * 0.24 * m * ( 1.0 - smoothstep( 0.0, 0.22, c ) ); } // rạn da má
        if ( e17 > 0.01 ) { float m = exp( - pow( p.x / 15.0, 2.0 ) - pow( ( p.y + 93.0 ) / 9.0, 2.0 ) ); h += e17 * m * ( ( n1.r - 0.5 ) * 0.9 + ( qhN4( p * 0.22 + seed ).b - 0.5 ) * 1.3 ); } // đẩy cằm: da sần vỏ cam
      }
      nep = min( max( - h, 0.0 ), mix( 0.30, 1.6, smoothstep( 0.10, 0.70, tuoi ) ) ); /* mặt trẻ: nếp do cơ chỉ là chỗ lõm nhận bóng, không nhuộm sẫm (nhuộm thì rãnh mũi – má thành ria mép) */
      { float k = smoothstep( - 118.0, - 126.0, p.y ) * step( - 80.0, p.z ); h -= k * ( 0.10 + 0.5 * tuoi ) * pow( 0.5 + 0.5 * cos( p.y * 0.30 + ax * 0.02 + n0.r * 2.5 ), 14.0 ); } // ngấn cổ
      { float c = qhN4( vec3( p.x * 3.3 + n1.r * 1.6, p.y * 0.34 + p.z * 0.2, seed ) ).a, c2 = qhN4( vec3( p.x * 6.6 + n2.r, p.y * 0.7, seed + 9.0 ) ).a; hh = moi * ( mix( 0.80, smoothstep( 0.0, 0.36, c ), 1.0 - smoothstep( 0.10, 0.30, px ) ) * 0.66 + mix( 0.78, smoothstep( 0.0, 0.45, c2 ), 1.0 - smoothstep( 0.05, 0.15, px ) ) * 0.34 ); h += hh * 0.11; } // nếp môi dọc (0,3 mm và 0,15 mm): nhỏ hơn điểm ảnh thì lấy trung bình, không thì môi lấm tấm
      h += ( n1.b - 0.5 ) * 0.16 * ( 1.0 - moi ) * ( 1.0 - mi ) + ( n2.b - 0.5 ) * 0.045 * ( 1.0 - moi ); // gồ ghề vừa: 3 mm và 1 mm
      vec3 X = dFdx( - vViewPosition ), Y = dFdy( - vViewPosition ); float sc = 0.001 * length( X ) / max( length( dFdx( p ) ) * 0.001, 1e-7 ); normal = qhPerturb( X, Y, normal, vec2( dFdx( h ), dFdy( h ) ) * sc * ( 1.0 - smoothstep( 1.2, 3.5, px ) ), 0.75 );
    }
    // --- màu: nền + máu + sắc tố
    float min1 = 1.0 - 0.42 * tp, mau = A1.x * ( hong * 0.60 + ( ( n0.r - 0.45 ) * 0.20 + ( n1.g - 0.5 ) * 0.22 + ( n2.r - 0.5 ) * 0.16 ) * min1 + bo * 0.22 ), sac = A0.w * ( ( n0.g - 0.5 ) * 0.26 + ( n1.r - 0.5 ) * 0.22 ) * min1 + qu * ( 0.10 + 0.40 * smoothstep( 0.05, 0.7, tuoi ) ) * ( 1.0 - 0.75 * tp ) + T * 0.04;
    { vec4 t = qhN4( p * 0.21 + 31.0 + seed ); float dm = smoothstep( 0.70, 0.96, t.r * 0.86 + n1.b * 0.14 ); sac += dm * ( 0.05 + 0.34 * tuoi * tuoi * ( 0.35 + 0.65 * smoothstep( -52.0, -14.0, p.y ) ) ) * A0.w; } // tàn nhang, đồi mồi: đốm đặc, mép mềm, thưa dần quanh miệng (chỗ ít nắng)
    al *= exp( - max( mau, - 0.25 ) * vec3( 0.06, 0.60, 0.52 ) ) * exp( - max( sac, - 0.3 ) * vec3( 0.34, 0.60, 0.80 ) );
    al *= exp( - nep * vec3( 0.25, 0.33, 0.35 ) ); al *= mix( vec3( 1.0 ), vec3( 1.025, 0.925, 0.88 ), gap * 0.80 ); al *= 1.0 - lop * 0.24; al *= 0.94 + 0.12 * van; // lòng nếp nhăn sẫm, đỏ hơn; nếp gấp do cơ: hai bờ da hắt sáng vào nhau nên ấm lên (không có thì da trẻ trong rãnh ngả xám theo trời)
    { float r = rau * A1.w, d = smoothstep( 0.35, 0.75, chan ); al = mix( al, al * vec3( 0.60, 0.66, 0.70 ), r * 0.55 ); al = mix( al, B2.rgb * 1.6 + 0.01, r * d * 0.62 ); } // chân râu cạo: xanh xám + chấm sợi
    { vec3 lm = A2.rgb * ( 0.90 + 0.24 * n1.r ) * ( 0.88 + hh * 0.15 ); al = mix( al, lm, smoothstep( 0.0, 1.0, moi ) * mix( 0.42, 0.90, A2.w ) ); }
    { float mo = step( 0.9, bo ) * step( p.y, - 50.0 ); al = mix( al, mix( vec3( 0.40, 0.155, 0.115 ), vec3( 0.20, 0.045, 0.035 ), mo ), bo * bo * 0.75 ); } if ( wet > 0.5 ) al = mix( vec3( 0.30, 0.075, 0.055 ), vec3( 0.47, 0.19, 0.15 ), moi );
    { float vs = qhN4( vec3( p.x * 2.6, p.y * 0.22 + seed, p.z * 0.9 ) ).b, td = kDa.x + ( vs - 0.5 ) * 0.42 * kDa.x * ( 1.0 - kDa.x ) * 4.0 + ( n0.b - 0.5 ) * 0.34 * step( 0.01, kDa.x ); td = smoothstep( 0.06, 0.88, td ); al = mix( al, B2.rgb * 0.85 + al * 0.10, clamp( td, 0.0, 0.94 ) ); gLo = max( gLo, td * 0.6 ); gDao *= 1.0 - 0.42 * smoothstep( 0.0, 0.55, kDa.x ) * step( 20.0, p.y ); } // da đầu dưới chân tóc; mái tóc che bớt trời ở sát chân
    { float cm = smoothstep( 0.17, 0.33, bo ) * smoothstep( - 3.0, - 1.0, p.y ) * step( p.y, 16.0 ) * step( - 6.0, p.z ); al = mix( al, B2.rgb * 0.7 + al * 0.10, cm * mix( 0.62, 0.90, A2.w ) * ( 1.0 - 0.6 * tuoi ) ); } // chân mi trên: hàng gốc mi dày thành một vệt sẫm
    // --- viền mi: hàng chân mi trên là một vệt sẫm dày dần ra đuôi mắt (ai cũng có); trang điểm thì dày hơn, có đuôi, phấn mắt nâu hồng. Toạ độ lúc nghỉ nên vệt đi theo mí khi nháy
    if ( wet < 0.5 && p.z > - 12.0 && p.y > - 12.0 && p.y < 20.0 ) {
      float ax = abs( p.x ), u = ( ax - B0.x ) / B0.y, ng = max( u - 1.0, 0.0 ) * B0.y, nen = - 1.9 - max( 0.0, B0.z - 2.6 ) * 0.5 + B0.z * clamp( u, 0.0, 1.0 ) + ng * ( 0.30 + 0.16 * tp ), up = nen + B0.w * 0.52 * dSh( clamp( u, 0.0, 1.0 ), 0.56, 0.74 ) * step( u, 1.0 ), lo = nen - B0.w * 0.48 * dSh( clamp( u, 0.0, 1.0 ), 0.9, 0.66 ) * step( u, 1.0 ), dm = p.y - up;
      float th = ( mix( 0.45, 0.95, smoothstep( 0.05, 0.6, u ) ) + tp * mix( 0.08, 0.55, smoothstep( 0.25, 0.95, u ) ) ) * smoothstep( - 0.03, 0.06, u ) * ( 1.0 - smoothstep( 0.0, 0.9 + 1.7 * tp, ng ) ) * ( 1.0 - 0.45 * tuoi ), rg = min( px, 1.4 ) * 0.55; float k = ( 1.0 - smoothstep( th * 0.55, th * 1.10 + 0.16 + rg, u < 1.0 ? abs( dm - 0.05 ) : abs( dm ) ) ) * step( 0.04, th );
      { float mb = smoothstep( 0.0, 1.5, dm ) * ( 1.0 - smoothstep( 4.0, 10.5, dm ) ) * smoothstep( - 0.05, 0.35, u ) * ( 1.0 - smoothstep( 1.0, 1.22, u ) ); al *= mix( vec3( 1.0 ), vec3( 0.80, 0.60, 0.55 ), mb * tp * 0.55 ); }
      { float md = ( 1.0 - smoothstep( 0.2, 0.9 + 0.7 * tp + rg, abs( lo - p.y ) ) ) * smoothstep( 0.25, 0.9, u ) * ( 1.0 - smoothstep( 1.0, 1.06, u ) ); al *= mix( vec3( 1.0 ), vec3( 0.42, 0.33, 0.30 ), md * ( 0.30 + 0.50 * tp ) ); }
      al = mix( al, B2.rgb * 0.45 * step( B2.g, 0.1 ) + vec3( 0.006, 0.0045, 0.004 ) + B2.rgb * 0.22 * step( 0.1, B2.g ), k * ( 0.74 + 0.18 * tp ) * ( 1.0 - 0.35 * tuoi ) * ( 1.0 - 0.72 * smoothstep( 0.0, 2.0, ng ) ) ); gLo = max( gLo, k * 0.6 );
    }
    // --- mày
    float md = kDp.z * A3.y; if ( md > 0.01 && wet < 0.5 ) { vec3 mMay = mix( B2.rgb, B2.rgb * vec3( 0.46, 0.37, 0.30 ) + al * 0.06, smoothstep( 0.06, 0.14, B2.g ) * ( 1.0 - smoothstep( 0.30, 0.50, B2.g ) ) ); /* tóc hoa râm: mày bạc chậm hơn tóc nên còn nâu sẫm (để nguyên màu tóc thì ngả xanh trên nền da) */ float s = ( vDq.w - 0.1 ) / 0.8, t = ( vDh.w - 0.5 ) / 0.22 / ( 0.94 + max( A3.y - 0.9, 0.0 ) * 0.72 ), e = smoothstep( 1.32, 0.45, abs( t ) ) * smoothstep( - 0.10, 0.07, s ) * smoothstep( 1.10, 0.90, s ), so = dMay( s, t, seed, clamp( e * A3.y * 1.1, 0.0, 1.0 ), px ) * step( 0.02, e ); { float xa = smoothstep( 0.10, 0.55, px ); al = mix( al, mix( al * mix( 0.52, 0.86, smoothstep( 0.05, 0.3, B2.g ) ), min( mMay * 1.3, vec3( 0.50, 0.46, 0.41 ) ), 0.45 * xa + 0.30 ), clamp( e * e * ( 0.50 + 0.38 * xa ) * smoothstep( - 0.08, 0.26, s ) * A3.y * ( 0.8 + 0.4 * n1.b ), 0.0, 0.92 ) ); } /* xa thì sợi nhỏ hơn điểm ảnh: dồn vào nền mày */ al = mix( al, min( mMay, vec3( 0.52, 0.485, 0.44 ) ) * ( 0.74 + 0.5 * n2.g ), so * 0.92 ); gTo = so; }
    ro = 0.475 + 0.035 * tp - 0.13 * T * A1.z * ( 1.0 - 0.60 * tp ) - 0.05 * hong * A1.z * ( 1.0 - 0.7 * tp ) + 0.05 * rau + tuoi * 0.03 + ( n2.b - 0.5 ) * 0.10 - ( van - 0.5 ) * 0.10; ro = mix( ro, mix( 0.40, 0.23, A2.w ), moi ); ro = mix( ro, 0.30, bo * bo ); ro = mix( ro, 0.16, wet ); ro = mix( ro, 0.55, gTo );
    gLo = max( max( gLo, lop * 0.7 + gTo * 0.4 ), moi * ( 1.0 - smoothstep( 0.42, 0.93, gDao ) ) ); // khe môi khép: môi trên che đèn, không có vệt bóng ướt
    { float ong = mix( 40.0, 1.6, max( max( wet, bo * bo ), moi * 0.7 ) ), a = ro * ro; vec3 du = dFdx( normal ), dv = dFdy( normal ); ro = sqrt( sqrt( a * a + min( 0.25 * px * px / ( ong * ong ), 0.9 ) + min( 0.5 * ( dot( du, du ) + dot( dv, dv ) ), 0.18 ) ) ); } // lọc bóng theo phương sai pháp tuyến (Tokuyoshi, Kaplanyan 2019); chỗ ướt cong bán kính ~1,6 mm: nhỏ hơn điểm ảnh thì đốm bóng phải nhoè ra (không thì loé trắng ban đêm)
  } else if ( gPart < 1.5 ) { // ===== NHÃN CẦU
    float sg = p.x < 0.0 ? - 1.0 : 1.0; vec2 l = vec2( ( vDq.w - 0.5 ) * 26.0 * sg, ( vDh.w - 0.5 ) * 26.0 ); float r = length( l ); gER = dMv( sg > 0.0 ? 7 : 8 );
    vec3 nc = vec3( l, sqrt( max( 60.84 - r * r, 1.0 ) ) ) / 7.8, ns = normalize( normal * gER ), nl = normalize( mix( nc, ns, smoothstep( 5.0, 6.5, r ) ) ); normal = normalize( gER * nl ); gGN = normal;
    vec3 v = normalize( vViewPosition ) * gER, d = refract( - v, nl, 0.7485 ); float z = r < 5.9 ? 5.29 + sqrt( max( 60.84 - r * r, 0.0 ) ) : sqrt( max( 144.0 - r * r, 1.0 ) ); vec2 q = l + d.xy * ( z - 9.9 ) / max( - d.z, 0.25 ); float rI = 5.95 + 0.65 * smoothstep( 9.4, 11.4, B0.w ) + 0.6 * smoothstep( 11.9, 12.9, B0.w ) /* trẻ con: mống mắt đã to bằng người lớn trên khuôn mặt nhỏ */, ri = length( q ) / rI; gIq = q / rI; gIr = r < rI + 0.65 ? ri : 9.0;
    vec4 c0 = qhN4( vec3( l * 0.42, seed ) ), c1 = qhN4( vec3( l.x * 0.55 + c0.r * 1.6, l.y * 1.5 + c0.g * 1.6, seed + 3.0 ) ); float ngoai = smoothstep( 6.2, 11.5, r );
    vec3 tr = vec3( 0.520, 0.468, 0.436 ); { float tg = smoothstep( - 9.6, - 12.4, l.x * sg ); tr = mix( tr, vec3( 0.56, 0.27, 0.22 ), tg * 0.85 ); } tr = mix( tr, vec3( 0.52, 0.31, 0.26 ), ngoai * 0.34 + ngoai * ( 1.0 - smoothstep( 0.0, 0.16, c1.a ) ) * 0.42 ); tr = mix( tr, tr * vec3( 1.0, 0.93, 0.78 ), tuoi * 0.7 ); // lòng trắng: mạch máu dày dần ra hai khoé, già ngả vàng
    vec2 h = q / max( length( q ), 1e-3 ); vec4 f0 = qhN4( vec3( h * 9.0 + 20.0, ri * 1.6 + seed ) ), f1 = qhN4( vec3( h * 21.0 + 40.0, ri * 2.6 + seed ) ), f2 = qhN4( vec3( h * 4.0 + 11.0, ri * 7.0 ) ); float soi = smoothstep( 0.18, 0.85, f0.b * 0.52 + f1.b * 0.48 ), vo = exp( - pow( ( ri - 0.47 - ( f0.r - 0.5 ) * 0.10 ) / 0.11, 2.0 ) );
    vec3 mo = B3.rgb * ( 0.42 + 1.35 * soi ) * ( 1.0 + vo * 0.70 ) * mix( vec3( 1.0 ), vec3( 1.28, 0.98, 0.70 ), vo * 0.7 ) * ( 0.80 + 0.45 * f2.r ); mo *= 1.0 - 0.78 * smoothstep( 0.70, 1.04, ri ); mo = mix( vec3( 0.0016 ), mo, smoothstep( B1.z - 0.015, B1.z + 0.035, ri ) );
    float vien = smoothstep( 0.86, 1.14, r / rI ); al = mix( mo, tr, vien ); al *= mix( 1.0, 0.62, exp( - pow( ( r - rI ) / 0.62, 2.0 ) ) ); gIris = vec3( 1.0 - vien );
    // bờ mí che trời và nắng: khoảng cách tới hai đường mí (đã tính lúc nhắm)
    float ax = abs( gHp.x ), u = ( ax - B0.x ) / B0.y, nen = - 1.9 - max( 0.0, B0.z - 2.6 ) * 0.5 + B0.z * clamp( u, 0.0, 1.0 ), up = nen + B0.w * 0.52 * dSh( u, 0.56, 0.74 ), lo = nen - B0.w * 0.48 * dSh( u, 0.9, 0.66 ), nh = sg > 0.0 ? B1.x : B1.y; up = mix( up, lo + 0.6, nh ); float du = up - gHp.y, dd = gHp.y - lo, goc = min( ax - B0.x + 0.8, B0.x + B0.y + 0.8 - ax );
    gNhanB = smoothstep( - 0.6, 4.4, du ) ; gDao = ( 0.16 + 0.84 * gNhanB ) * ( 0.42 + 0.58 * smoothstep( - 0.4, 2.2, dd ) ) * ( 0.55 + 0.45 * smoothstep( 0.0, 5.0, goc ) ); gLo = du; // gLo: mm dưới bờ mí trên
    ro = clamp( 0.055 + 0.05 * max( px - 0.35, 0.0 ), 0.055, 0.5 ); gF0 = 0.026; gCong = 0.08; gMatA = clamp( 0.0055 + 0.016 * px * px, 0.0065, 0.36 );
  } else if ( gPart > 3.5 ) { // ===== RĂNG · LƯỠI · TÚI MIỆNG. gIr: cao so với mép môi trên (mm) · gMatA: miệng hở mấy mm · gNhanB: sâu sau môi mấy mm
    vec3 hy = dRow( 0, 1 ).xyz; gMatA = max( - 94.0 * dot( dRow( 9, 2 ).xyz, hy ) / dot( hy, hy ), 0.0 ); gIr = ( kDa.x - 0.5 ) * 40.0 - gMatA * kDa.y; { vec2 m = dHe( p.x ); gIr -= m.x; gMatA += max( m.x - m.y, 0.0 ); } gNhanB = kDa.w * 64.0; gDao = kDc.x * smoothstep( 0.0, gPart < 4.5 ? 3.6 : 7.0, gMatA ); gCong = 0.04;
    if ( gPart < 4.5 ) {
      bool tren = kDp.y > 0.5; float s = abs( vDq.w - 0.5 ) * 116.0, a = 0.0, b = 8.6, id = 0.0; for ( int i = 0; i < 7; i ++ ) { float e = tren ? RT[ i ] : RD[ i ]; if ( s >= e ) { a = e; b = tren ? RT[ i + 1 ] : RD[ i + 1 ]; id = float( i ); } }
      float w = b - a, t = ( s - a ) / w * 2.0 - 1.0, g = vDh.w * ( tren ? 11.5 : 9.6 ), aa = px * 0.7, r1 = fract( sin( ( id + ( vDq.w < 0.5 ? 11.0 : 3.0 ) + ( tren ? 0.0 : 29.0 ) ) * 12.9898 + seed ) * 43758.5453 );
      float nhai = smoothstep( 0.0, 0.30, kDp.z ); /* qua bờ cắn: mặt nhai và mặt trong, ở đó g không còn là độ cao thật */ float loi = smoothstep( - 0.3 - aa, 0.3 + aa, g - ( tren ? 8.4 : 7.2 ) - 1.2 * ( 0.4 - t * t ) ), khe = max( ( 0.26 + 0.34 * tuoi ) * ( 1.0 - 0.15 * nhai ) / ( 1.0 + 1.6 * px ) * ( 1.0 - smoothstep( 0.0, 0.15 + aa, ( 1.0 - abs( t ) ) * w * 0.5 ) ), ( 1.0 - nhai ) * smoothstep( 0.02, 0.26 + aa, ( 0.95 + r1 * 0.25 ) * pow( abs( t ), 6.0 ) - g ) ); /* chỉ hở ở góc giữa hai răng, nhìn từ phía trước */
      al = mix( vec3( 0.770, 0.725, 0.645 ), vec3( 0.500, 0.385, 0.235 ), smoothstep( 0.25, 1.0, tuoi ) ) * ( 0.92 + 0.11 * r1 ) * ( id > 1.5 && id < 2.5 ? vec3( 0.97, 0.94, 0.87 ) : vec3( 1.0 ) ); al *= mix( vec3( 0.80, 0.84, 0.88 ), vec3( 1.0 ), smoothstep( 0.2, 2.6, g ) ); al *= 1.0 - 0.90 * khe * ( 1.0 - loi ); al = mix( al, vec3( 0.47, 0.165, 0.145 ), loi );
      { vec3 T = cross( gDR[ 1 ], normal ); normal = normalize( normal + T / max( length( T ), 0.25 ) * ( vDq.w < 0.5 ? - 1.0 : 1.0 ) * sign( t ) * pow( abs( t ), 3.0 ) * 0.75 * ( 1.0 - nhai ) * ( 1.0 - loi ) * ( 1.0 - smoothstep( 0.6, 2.5, px ) ) ); }
      gDao *= ( 1.0 - 0.5 * khe ) * ( tren ? 1.0 : 0.58 ); if ( ! tren ) al *= vec3( 1.0, 0.93, 0.86 ); /* răng dưới nằm sau môi, dưới bóng hàm trên; ánh sáng tới đó đã dội qua lưỡi, lợi */ ro = mix( 0.22, 0.34, loi ); gF0 = 0.045;
    } else if ( kDp.y > 0.5 ) { vec4 n0 = qhN4( p * 0.9 + seed ); al = vec3( 0.43, 0.165, 0.140 ) * ( 0.80 + 0.4 * n0.r ); ro = 0.34; }
    else { al = vec3( 0.30, 0.075, 0.060 ); ro = 0.42; }
    { float a2 = ro * ro; ro = sqrt( sqrt( a2 * a2 + min( 0.05 * px * px, 0.9 ) ) ); }
  } else { // ===== MI: từng sợi trong dải
    float u = vDq.w, t = vDh.w, tr = step( 0.5, kDp.y ), n = mix( 44.0, 62.0, tr ), a = 0.0, px2 = fwidth( u ) * n; for ( int k = 0; k < 3; k++ ) { float s = u * n * ( 1.0 - float( k ) * 0.21 ) + float( k ) * 3.7 + seed, i = floor( s ), r = fract( sin( i * 12.9898 + float( k ) * 7.7 + tr * 3.0 ) * 43758.5453 ), r2 = fract( r * 57.31 ), L = 0.42 + 0.58 * r2, cum = ( floor( i / 3.0 ) + 0.5 ) * 3.0 - i - 0.5, c = 0.5 + ( r - 0.5 ) * 0.6 + ( cum * 0.42 + ( r2 - 0.5 ) * 1.5 ) * t * t, w = mix( 0.23, 0.30, tr ) * ( 1.0 - t / L * 0.86 ), d = abs( s - i - c ), aa = max( px2 * 0.7, 0.02 ); a = max( a, ( 1.0 - smoothstep( w - aa, w + aa, d ) ) * step( t, L ) * min( 1.0, w * 1.9 / aa ) ); }
    diffuseColor.a = a * ( tr > 0.5 ? 1.0 : 0.72 ) * smoothstep( 0.0, 0.03, u ) * smoothstep( 1.0, 0.96, u ); al = min( B2.rgb * 0.5, vec3( 0.085 ) ); ro = 0.5; gF0 = 0.03; gDao = 0.75; gCong = 0.02; gGN = normal = normalize( gDR * vec3( 0.0, 0.35, 1.0 ) );
    #ifdef ALPHA_TO_COVERAGE
      if ( diffuseColor.a < 0.02 ) discard;
    #else
      if ( diffuseColor.a < 0.30 + 0.35 * qhIgn( gl_FragCoord.xy ) ) discard;
    #endif
  }
  if ( ! ( dot( normal, normal ) > 0.25 ) ) normal = gGN; diffuseColor.rgb = al; roughnessFactor = clamp( ro, 0.05, 1.0 );
}
#endif
`;
// Mô hình chiếu sáng riêng: thay RE_Direct của three (mọi đèn hướng, đèn điểm, đèn chiếu đều đi qua đây)
const F_DIRECT = /* glsl */`
void RE_Direct_Dau( const in IncidentLight dl, const in vec3 gp, const in vec3 gn, const in vec3 gv, const in vec3 gcc, const in PhysicalMaterial m, inout ReflectedLight rl ) {
  vec3 L = dl.direction, H = normalize( L + gv ), lh = L * gDR; float nl = saturate( dot( gn, L ) ), nh = saturate( dot( gn, H ) ), nv = clamp( abs( dot( gn, gv ) ), 0.06, 1.0 ), vh = saturate( dot( gv, H ) ), fr = gF0 + ( 1.0 - gF0 ) * pow( 1.0 - vh, 5.0 );
  if ( gPart > 0.5 && gPart < 1.5 ) { // mắt
    vec3 le = L * gER; float bm = smoothstep( - 0.5, 1.0, ( gLo - 0.3 ) / ( 0.7 + 3.4 * max( lh.y, 0.0 ) / max( lh.z, 0.25 ) ) ) * dBong( gHp + vec3( 0.0, 0.0, 2.0 ), lh ), dk = saturate( ( dot( gn, L ) + 0.22 ) / 1.22 );
    // mống mắt nằm phẳng dưới giác mạc: phía đối diện đèn được giác mạc hội tụ nên sáng hơn phía gần đèn
    float tu = gIr < 1.2 ? saturate( 0.35 + le.z * 0.65 ) * ( 0.42 + 1.9 * pow( saturate( 0.5 - 0.5 * dot( gIq, le.xy ) * 1.7 ), 2.2 ) ) : 0.0;
    vec3 k = mix( vec3( dk * dk * 0.35 + dk * 0.65 ), vec3( tu ), gIris ); rl.directDiffuse += dl.color * k * bm * BRDF_Lambert( m.diffuseColor );
    float a = gMatA /* mắt nhỏ hơn vài điểm ảnh thì đốm sáng phải nở ra, nếu không sẽ nhấp nháy */, q = nh * nh * ( a - 1.0 ) + 1.0; rl.directSpecular += dl.color * nl * min( a / ( PI * q * q ), 55.0 ) * 0.25 * fr * bm; return;
  }
  if ( gPart > 3.5 ) { // răng, lưỡi: chỉ nhận tia lọt qua khe giữa hai môi
    float h2 = gIr + gNhanB * lh.y / max( lh.z, 0.12 ), lot = smoothstep( 0.9, - 0.9, h2 ) * smoothstep( - 0.9, 0.9, h2 + gMatA ) * smoothstep( 0.0, 0.15, lh.z ) * smoothstep( 0.4, 2.0, gMatA ) * ( gPart < 4.5 ? 1.0 : gDao ); rl.directDiffuse += dl.color * lot * saturate( dot( gn, L ) * 0.7 + 0.3 ) * BRDF_Lambert( m.diffuseColor );
    float r = m.roughness; rl.directSpecular += dl.color * nl * lot * min( D_GGX( pow2( r ), nh ) * V_GGX_SmithCorrelated( pow2( r ), nl, nv ), 12.0 ) * fr; return;
  }
  if ( gPart > 2.5 ) { rl.directDiffuse += dl.color * ( 0.35 + 0.4 * nl ) * BRDF_Lambert( m.diffuseColor ); return; }
  float ng = dot( gGN, L ), nd = dot( gn, L ), bong = dBong( gHp, lh ), v = gCong * ${(1 / CONG).toFixed(3)};
  vec3 D = vec3( texture2D( uSss, vec2( ng * 0.5 + 0.5, v ) ).r, texture2D( uSss, vec2( mix( ng, nd, 0.5 ) * 0.5 + 0.5, v ) ).g, texture2D( uSss, vec2( mix( ng, nd, 0.75 ) * 0.5 + 0.5, v ) ).b );
  D *= vec3( pow( bong, 0.55 ), pow( bong, 0.84 ), bong * ( 0.90 + 0.10 * bong ) ) * mix( 1.0, gDao, 0.45 ) * smoothstep( 0.02, 0.42, gDao );
  // xuyên qua chỗ mỏng (vành tai, cánh mũi): chỉ còn đỏ
  float bk = saturate( dot( - gv, L ) * 0.75 + 0.25 ), xt = gMong * gMong * ( saturate( - ng * 0.8 + 0.20 ) * 0.22 + bk * bk * bk * saturate( 0.4 - ng ) * 0.30 ); D += xt * vec3( 1.0, 0.31, 0.17 );
  rl.directDiffuse += dl.color * D * BRDF_Lambert( m.diffuseColor );
  // hai thuỳ bóng + lông tơ
  float r = m.roughness, a1 = pow2( r * 0.74 ), a2 = pow2( min( r * 1.32, 1.0 ) ), sp = min( ( D_GGX( a2, nh ) * 0.42 + D_GGX( a1, nh ) * 0.58 ) * V_GGX_SmithCorrelated( pow2( r ), nl, nv ), 22.0 ); // góc sượt: chia cho số gần 0, từng ra 17.040 (đo) → loé trắng
  rl.directSpecular += dl.color * nl * sp * fr * bong * mix( 1.0, gDao, 0.6 ) * ( 1.0 - gLo );
  rl.directDiffuse += dl.color * bong * saturate( ng * 0.6 + 0.4 ) * pow( 1.0 - nv, 4.0 ) * 0.10 * RECIPROCAL_PI;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Dau
`;
const F_AFTER = /* glsl */`
{
  float o = clamp( gDao, 0.02, 1.0 ), nv = saturate( dot( geometryNormal, geometryViewDir ) );
  if ( gPart > 0.5 && gPart < 1.5 ) { // mắt: hàng mi và mí trên che nửa trên vòm trời trong ảnh phản chiếu
    vec3 r = reflect( - geometryViewDir, geometryNormal ) * gDR; float k = smoothstep( - 0.2, 0.75, r.y ) * ( 1.0 - 0.75 * smoothstep( 1.0, 5.0, gLo ) ); reflectedLight.indirectDiffuse *= o * mix( vec3( 1.0 ), vec3( 0.78 + 0.5 * max( - gIq.y, 0.0 ) ), gIris ); reflectedLight.indirectSpecular *= mix( 0.25, 1.0, o ) * ( 1.0 - 0.72 * k );
  } else {
    vec3 t = qhAOTint( o, max( material.diffuseColor, vec3( 0.02 ) ) ); t.r = mix( t.r, sqrt( t.r ), 0.35 ); reflectedLight.indirectDiffuse *= t;
    reflectedLight.indirectDiffuse *= gPart > 4.5 ? vec3( 1.10, 0.99, 0.93 ) : gPart > 3.5 ? vec3( 1.05, 1.0, 0.97 ) : 1.0 + gMong * vec3( 0.09, 0.02, 0.0 ); /* trong miệng: ánh sáng dội từ môi, lưỡi ngả hồng */ reflectedLight.indirectSpecular *= saturate( pow( nv + o, 1.6 ) - 1.0 + o ) * ( 1.0 - gLo ) * ( gPart > 3.5 ? 0.6 : gPart > 2.5 ? 0.12 : 1.0 );
  }
}
`;

/** Vật liệu đầu người. kho: { doc, cao } từ sinhVanDa(); a2c = khung vẽ có MSAA. */
export function vatLieuDau(kho, { a2c = true } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, side: THREE.FrontSide, shadowSide: THREE.DoubleSide /* mặc định vẽ bóng bằng mặt sau: bờ mí, môi trên mặt khuất nắng sẽ sáng rực */, alphaToCoverage: a2c }), U = { uDaD: { value: kho.doc }, uDaH: { value: kho.cao }, uSss: { value: anhBang() } }; m.name = 'qh-dau'; m.defines.QH_DAU = m.defines.QH_NGUOI = '';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${V_PARS}`).replace('#include <skinning_pars_vertex>', `#include <skinning_pars_vertex>\n${V_NAN}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${V_CO}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nif ( aPt.x < 0.002 || aPt.x > 0.0137 ) transformed = dNan( transformed ) + gCo * 0.001;').replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${V_MAIN}`).replace('#include <project_vertex>', `#include <project_vertex>\n${V_LUI}`);
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${F_CHUNG}\n${F_PARS}\n${F_DIRECT}`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif ( ! ( dot( normal, normal ) > 0.25 ) ) normal = normalize( vViewPosition ); nonPerturbedNormal = normal;') // mép trong môi, mí ở lưới xa: hai pháp tuyến ngược nhau nội suy ra 0 → NaN → loé trắng
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${F_MAIN}`).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3( gF0 ); material.specularF90 = 1.0; gQhAO = mix( 1.0, gQhAO, 0.45 );' /* bóng khuất màn hình ở cự ly gần loang lổ; đầu đã có độ khuất nướng riêng (gDao) */)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${F_AFTER}`);
  };
  m.customProgramCacheKey = () => 'qh-dau-38';
  m.userData.U = U; return m;
}
