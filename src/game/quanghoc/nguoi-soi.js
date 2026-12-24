// ============================================================================
//  QUANG HỌC › SỢI TÓC — ảnh sợi sinh trên GPU + mô hình bóng của sợi (Karis 2016, rút từ Marschner 2003 / d'Eon 2011)
//  Một vật liệu cho mọi mái tóc, râu; màu tóc lấy từ «xương số» của đầu (nguoi-da.js). Độ phủ → số mẫu MSAA (alpha to coverage) nên không phải
//  xếp thứ tự trong suốt; không có MSAA thì rải theo nhiễu xanh. R ánh phản chiếu mặt sợi · TT ánh xuyên sợi khi ngược nắng · TRT ánh nâu dội trong sợi.
// ============================================================================
import * as THREE from 'three';
import { ghiKho } from './gpu.js';
import { SO2, F_CHUNG, V_NAN } from './nguoi-da.js';

const SOI = /* glsl */`
precision highp float; varying vec2 vUv;
float h( float a, float b ) { return fract( sin( a * 127.1 + b * 311.7 ) * 43758.5453 ); }
void main() { // R sáng tối lớp đặc · G độ phủ vừa · B độ phủ thưa · A số riêng của sợi trên cùng. Lặp liền cả hai chiều.
  float px = 1.0 / 512.0, sang = 0.16, vua = 0.0, thua = 0.0, id0 = 0.35, v = vUv.y * 6.2831853;
  for ( int L = 0; L < 9; L++ ) {
    float l = float( L ), n = L < 5 ? 34.0 : 22.0, w0 = L < 5 ? 0.0023 : 0.0019;
    for ( int o = -1; o <= 1; o++ ) {
      float x = vUv.x * n + l * 0.37, i = floor( x ) + float( o ), k = mod( i, n ), r = h( k, l ), r2 = h( k + 41.0, l ), r3 = h( k + 83.0, l );
      float clump = ( floor( ( i + 0.5 ) / 5.0 ) * 5.0 + 2.5 - i - 0.5 ) * 0.16 * ( 0.5 + 0.5 * sin( v + r * 0.6 ) );
      float c = i + 0.5 + ( r - 0.5 ) * 0.9 + clump + sin( v * ( 1.0 + floor( r2 * 3.0 ) ) + r3 * 6.28 ) * 0.34 + sin( v * ( 4.0 + floor( r3 * 4.0 ) ) + r * 6.28 ) * 0.07, d = abs( x - c ) / n, w = w0 * ( 0.65 + 0.7 * r2 ), a = 1.0 - smoothstep( w - px * 0.4, w + px * 0.9, d );
      float tron = sqrt( max( 0.0, 1.0 - pow( min( d / ( w + px ), 1.0 ), 2.0 ) ) ), b = ( 0.46 + 0.54 * r3 ) * ( 0.52 + 0.48 * tron ) * ( 0.55 + 0.45 * l / 8.0 );
      if ( a > 0.0 ) { sang = mix( sang, b, a ); id0 = mix( id0, r3, step( 0.4, a ) ); }
      if ( L < 5 && r > 0.18 ) vua = max( vua, a ); if ( L > 5 && r > 0.45 ) thua = max( thua, a );
    }
  }
  gl_FragColor = vec4( sang, vua, thua, id0 );
}`;
let soiMat = null;
export const chuanBiSoi = () => (soiMat ||= ghiKho(new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: SOI, depthTest: false, depthWrite: false, toneMapped: false, fog: false })));
export function sinhSoi(renderer, w = 512, h = 1024) {
  const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, stencilBuffer: false, generateMipmaps: true, colorSpace: THREE.NoColorSpace }); t.texture.anisotropy = 8; t.texture.name = 'qh-soi-toc';
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), me = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), chuanBiSoi()); me.frustumCulled = false; sc.add(me); soiMat = null;
  const cu = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(t); renderer.render(sc, cam); renderer.setRenderTarget(cu); renderer.shadowMap.autoUpdate = sh; me.geometry.dispose(); me.material.dispose(); return t.texture;
}

const V_PARS = /* glsl */`
attribute vec4 aT; attribute vec4 aH; varying vec4 vTt; varying vec4 vTh; varying vec2 vTu; varying highp vec3 vTp;
`;
const V_MAIN = /* glsl */`
#ifdef USE_SKINNING
{ vTh = aH; vTu = uv; vTt = vec4( ( modelViewMatrix * vec4( mat3( skinMatrix ) * aT.xyz, 0.0 ) ).xyz, aT.w ); mat4 b = getBoneMatrix( 0.0 ); vTp = ( skinned.xyz - b[ 3 ].xyz ) * mat3( b ) / dot( b[ 0 ].xyz, b[ 0 ].xyz ) * 1000.0; }
#endif
`;
const F_PARS = /* glsl */`
varying vec4 vTt; varying vec4 vTh; varying vec2 vTu; varying highp vec3 vTp; uniform sampler2D uSoi;
vec3 gTt = vec3( 0.0, 1.0, 0.0 ), gTc = vec3( 0.01 ), gTn = vec3( 0.0, 0.0, 1.0 ); float gTj = 0.0, gTao = 1.0, gTmong = 0.0, gTr = 0.3, gTbac = 0.0, gTtr = 0.0; mat3 gDR = mat3( 1.0 );
float dG( float b, float t ) { return exp( - 0.5 * t * t / ( b * b ) ) / ( 2.5066 * b ); }
float dF( float c ) { return 0.0466 + 0.9534 * pow( 1.0 - c, 5.0 ); }
vec3 dSoi( vec3 L, vec3 V, vec3 T, vec3 C, float r, float mo ) {
  float sl = clamp( dot( T, L ), - 0.999, 0.999 ), sv = clamp( dot( T, V ), - 0.999, 0.999 ), cd = cos( 0.5 * abs( asin( sv ) - asin( sl ) ) ); vec3 lp = L - sl * T, vp = V - sv * T; float cp = dot( lp, vp ) * inversesqrt( dot( lp, lp ) * dot( vp, vp ) + 1e-4 ), ch = sqrt( saturate( 0.5 + 0.5 * cp ) ), np = 1.19 / cd + 0.36 * cd, b = r * r; vec3 S = vec3( 0.0 );
  { float a = - 0.07 + gTj, sa = sin( a ), ca = cos( a ), sh = 2.0 * sa * ( ca * ch * sqrt( 1.0 - sv * sv ) + sa * sv ); S += dG( b * 1.414 * max( ch, 0.05 ), sl + sv - sh ) * 0.25 * ch * dF( sqrt( saturate( 0.5 + 0.5 * dot( V, L ) ) ) ) * mo; }
  { float a = 1.0 / np, h = ch * ( 1.0 + a * ( 0.6 - 0.8 * cp ) ), f = dF( cd * sqrt( saturate( 1.0 - h * h ) ) ), g = 1.0 - f; vec3 t = pow( C, vec3( 0.5 * sqrt( max( 1.0 - h * h * a * a, 0.0 ) ) / cd ) ); S += dG( b * 0.5 + 0.02, sl + sv - 0.035 ) * exp( - 3.65 * cp - 3.98 ) * g * g * t * gTmong; }
  { float f = dF( cd * 0.5 ), g = 1.0 - f; vec3 t = pow( C, vec3( 0.8 / cd ) ); S += dG( b * 2.0, sl + sv - 0.14 - gTj ) * exp( 17.0 * cp - 16.78 ) * g * g * f * t * mo; }
  return S;
}
void RE_Direct_Toc( const in IncidentLight dl, const in vec3 gp, const in vec3 gn, const in vec3 gv, const in vec3 gcc, const in PhysicalMaterial m, inout ReflectedLight rl ) {
  vec3 L = dl.direction; float nl = dot( gTn, L ), mo = smoothstep( - 0.30, 0.45, nl ) * gTao; vec3 fn = normalize( gv - gTt * dot( gv, gTt ) ); float w = saturate( ( dot( normalize( fn + gTn ), L ) + 1.0 ) * 0.25 ), kj = 1.0 - abs( dot( gTt, L ) );
  rl.directSpecular += dl.color * dSoi( L, gv, gTt, gTc, gTr, mo ) * PI * 0.42;
  rl.directDiffuse += dl.color * sqrt( gTc ) * RECIPROCAL_PI * mix( w, kj, 0.33 ) * mix( 0.30, 1.0, mo ) * gTao * ( 1.0 + 0.36 * gTtr ); // tóc trắng gần như không hút sáng: ánh sáng dội qua lại nhiều sợi rồi mới ra → sáng gần bằng vải trắng (0,85 thì râu Thầy cháy trắng 74 % giữa nắng, mất hết sợi)
}
#undef RE_Direct
#define RE_Direct RE_Direct_Toc
`;
const F_MAIN = /* glsl */`
#ifdef USE_SKINNING
{
  vec4 k = texture2D( uSoi, vTu ), B2 = dRow( ${SO2}, 2 ); B2.rgb = mix( B2.rgb, vec3( 0.52, 0.50, 0.47 ), clamp( vTt.w * ( 0.7 + 0.6 * k.a ), 0.0, 1.0 ) ); float lop = vTh.x, goc = vTh.y * 30.0, ng = vTh.w, s = k.a, a = lop < 0.25 ? 1.0 : lop < 0.75 ? k.g : k.b;
  float cat = mix( 0.60, 1.03, s ); a *= ( 1.0 - smoothstep( cat - 0.07, cat, ng ) );
  if ( lop < 0.25 ) { // lớp đặc: chân tóc thưa dần trong 14 mm (tóc tơ), ngọn tách thành sợi
    float rr = max( k.g, k.b ), nz = qhN4( vTp * 0.16 ).b, d0 = s * 17.0 - 1.0 + ( nz - 0.5 ) * 12.0; a *= mix( rr * 0.60 * smoothstep( d0, d0 + 7.0, goc ), 1.0, smoothstep( 13.0, 27.0, goc + ( nz - 0.5 ) * 9.0 ) ); /* sợi thật mảnh hơn điểm ảnh: ở mép chỉ phủ một phần, da đầu sẫm dần gánh phần còn lại */ a *= mix( 1.0, saturate( rr + 0.15 ), smoothstep( 0.45, 0.78, ng ) );
  } else a *= smoothstep( s * 9.0 - 1.0, s * 9.0 + 4.0, goc ) * mix( 0.45, 1.0, smoothstep( 4.0, 22.0, goc ) );
  float f = fwidth( a ); a = mix( a, saturate( ( a - 0.5 ) / max( f, 0.12 ) + 0.5 ), saturate( 0.8 - f * 3.0 ) );
  #ifdef ALPHA_TO_COVERAGE
    if ( a < 0.06 ) discard;
  #else
    if ( a < 0.22 + 0.5 * qhIgn( gl_FragCoord.xy ) ) discard;
  #endif
  diffuseColor.a = a; gTt = normalize( vTt.xyz ); gTn = normalize( normal ); vec3 v = normalize( vViewPosition ); if ( dot( gTn, v ) < - 0.15 ) gTn = - gTn;
  // lọn: mỗi 4–9 mm bề ngang một lọn, nằm nghiêng và nhô khác nhau → vệt sáng gãy thành từng khúc như tóc thật, không còn một vòng liền như mũ nhựa
  vec4 l1 = qhN4( vec3( vTu.x * 2.7 + 3.0, vTu.y * 0.55, 5.0 ) ), l2 = qhN4( vec3( vTu.x * 6.5 + 11.0, vTu.y * 0.9, 9.0 ) ); float lon = l1.r * 0.62 + l2.g * 0.38 - 0.5, kheL = smoothstep( 0.30, 0.52, l1.b * 0.5 + l2.b * 0.5 );
  gTt = normalize( gTt + gTn * lon * 0.62 ); { vec3 bn = cross( gTn, gTt ); gTn = normalize( gTn + bn * ( l2.r - 0.5 ) * 0.9 + bn * ( l1.g - 0.5 ) * 0.7 ); }
  float bac = gTbac = smoothstep( 0.12, 0.45, max( B2.r, B2.g ) ); gTtr = smoothstep( 0.46, 0.58, B2.g ); gTj = ( s - 0.5 ) * 0.13; gTao = clamp( vTh.z, 0.05, 1.0 ) * mix( 0.52 + 0.55 * k.r, 0.70 + 0.34 * k.r, bac ); gTao *= mix( 0.30, 1.0, smoothstep( - 4.0, 27.0, goc ) ) * mix( 0.62, 1.06, kheL ); /* gốc tóc nằm lút giữa đám tóc: tối, không bắt bóng */ gTmong = smoothstep( 0.2, 0.9, lop ) * 0.8 + 0.12; gTc = B2.rgb * ( 0.75 + 0.5 * s ); gTr = mix( 0.30, 0.36, s );
  normal = normalize( mix( gTn, normalize( v - gTt * dot( v, gTt ) ), 0.45 ) ); gTao = mix( gTao, sqrt( gTao ), gTtr * 0.7 ); diffuseColor.rgb = sqrt( gTc ) * ( mix( 0.26, 0.62, bac ) + 0.16 * gTtr ); roughnessFactor = 0.42; gDR = dMv( 0 );
}
#endif
`;
const F_AFTER = /* glsl */`
{ float o = gTao; reflectedLight.indirectDiffuse *= o * o * 0.5 + o * 0.5; float sv = dot( gTt, geometryViewDir ); reflectedLight.indirectSpecular *= o * o * ( 0.35 + 0.65 * ( 1.0 - sv * sv ) ) * ( 0.36 + 0.31 * gTbac ); }
`;
export function vatLieuToc(soi, { a2c = true } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0, side: THREE.DoubleSide, alphaToCoverage: a2c }), U = { uSoi: { value: soi } }; m.name = 'qh-toc'; m.defines.QH_TOC = m.defines.QH_NGUOI = '';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${V_PARS}`).replace('#include <skinning_pars_vertex>', `#include <skinning_pars_vertex>\n${V_NAN}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef USE_SKINNING\ndCoPhap( position * 1000.0, objectNormal );\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = dNan( transformed ) + gCo * 0.001;').replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${V_MAIN}`);
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${F_CHUNG}\n${F_PARS}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${F_MAIN}`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3( 0.046 ); material.specularF90 = mix( 0.09, 0.28, gTbac ); gQhAO = mix( 1.0, gQhAO, 0.6 );').replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${F_AFTER}`);
  };
  m.customProgramCacheKey = () => 'qh-toc-12'; m.userData.U = U; return m;
}
