// ============================================================================
//  QUANG HỌC › MỘC (2/2) — vật liệu lá, ảnh xa 24 hướng, và BỘ GOM: mọi cây của thành vẽ chung vài chục lệnh
//
//  Trước: mỗi ô phố tự nhân bản cây riêng → đo được 566 cây xa trên 419 lưới (1,35 cây một lệnh vẽ). Ở đây mọi cây đăng ký vào một
//  chỗ, chia theo (loài, biến thể, cấp) rồi mỗi nhóm một InstancedMesh; đi 5 m mới chia lại một lần.
//  Ảnh xa: chụp chính cây đó 8 phương × 3 góc cao ngay lúc chạy, kèm pháp tuyến → xa vẫn ăn nắng đúng hướng, nhìn từ trên vẫn ra cây.
// ============================================================================
import * as THREE from 'three';
import { WIND } from '../fx-foliage.js';
import { seasonOf } from '../season.js';
import { KIND, OF_MODEL, growTree, thanhLuoi, rngOf } from './moc-gen.js';
import { anhLaByte, buPhu, veVo, GO_VO } from './moc-tex.js';
import { TAM } from './tam.js';

let R = null, LITE = false; // renderer + mức gọn, index.js đặt
export const setMoc = (renderer, lite = false) => { R = renderer; LITE = lite; };
/** render3d gọi một lần, trước khi dựng thế giới: từ đây bigtrees.js và rừng trồng cây bằng Mộc. */
export function initMoc(renderer, scene, lite) { setMoc(renderer, lite); return createMocWorld(scene); }
/** đầu nhân vật + mắt máy quay: lá nằm giữa hai điểm này tan ra (không giấu cả cây như trước) */
export const HERO = { uHero: { value: new THREE.Vector4(0, -1e4, 0, 0) } };
export const mocReady = () => !!R;
export const mocKind = (model) => OF_MODEL[model] || (KIND[model] ? model : null);
const SEASON = { xuan: 0, ha: 1, thu: 2, dong: 3 };
export const mocStats = { kinds: 0, buildMs: 0, thoMs: 0, tho: 0, thoLoi: 0, nenLa: 0, nenXa: 0, nenLoi: 0, nenMs: 0, nenCho: 0, trees: 0, near: 0, mid: 0, far: 0, tris: 0, draws: 0, rebuilds: 0 };

const WIND_V = /* glsl */`
#ifdef USE_INSTANCING
  mat3 qI = mat3( instanceMatrix ); float qP = dot( instanceMatrix[ 3 ].xz, vec2( 0.131, 0.173 ) );
  vec2 qW = vec2( dot( uDir, qI[ 0 ].xz ), dot( uDir, qI[ 2 ].xz ) ) / max( length( qI[ 0 ] ), 1e-4 );
#else
  float qP = 0.0; vec2 qW = uDir;
#endif
  float qG = ( 0.55 + 0.30 * sin( uT * 0.41 + qP * 0.37 ) + 0.15 * sin( uT * 0.17 + qP * 0.11 ) ) * uGust;`;
const V_PARS = 'attribute vec4 aM; attribute vec2 aB; centroid varying vec4 vM; varying vec2 vB; uniform float uT, uGust; uniform vec2 uDir;\n';
const V_MOVE = /* glsl */`#include <begin_vertex>
  vM = aM; vB = aB;
  ${WIND_V}
  float qA = ( sin( uT * 0.9 + qP ) * 0.011 + sin( uT * 2.1 + qP * 1.7 + aM.y * 6.2832 ) * 0.0045 * aM.x ) * position.y * position.y * qG;
  float qF = sin( uT * ( 4.6 + aM.y * 3.0 ) + aM.y * 40.0 + qP ) * 0.0024 * aM.x * ( 0.35 + aB.x ) * qG;
  float qH = aM.x * max( 0.0, aB.x - 0.75 ) * ( sin( uT * 1.35 + qP + position.y * 8.0 + aM.y * 3.0 ) * 0.014 + 0.010 ) * qG; // tơ liễu
  transformed.xz += qW * ( qA + qH ); transformed += normal * qF;`;
// at: cỡ ảnh; số âm = ảnh nén BC3, màu trong ảnh là màu thật (nen.js), không cần chia lại.
// Ảnh không nén: vùng rỗng của ảnh lá mang màu 0 nên mức thu nhỏ trả về «màu × độ phủ». Nâng độ phủ mà quên chia lại màu → mép lá đen như viền mực (đo 23/12: mép còn 22–40 % màu thật).
// Đọc nét hơn chuẩn 0,2 mức: 0,6 làm tán cây nhấp nháy thêm 16 % khi quay máy mà mắt không thấy nét hơn (đo 24/12).
// gMl: mức thu nhỏ đang đọc · gMa: alpha thô = độ phủ × (0,6 + 0,37 · mã hướng của lá), xem moc-tex.js
const F_TAP = /* glsl */`
float gMl = 0.0, gMa = 1.0; uniform float uBu[ 11 ];
vec4 mocTap( sampler2D t, vec2 u, float at ) {
  vec4 q = texture2D( t, u, - 0.2 ); float s = abs( at ), la = length( dFdx( u ) ) * s, lb = length( dFdy( u ) ) * s, mx = max( la, lb ), mn = max( min( la, lb ), 1e-4 );
  gMl = clamp( log2( mx / min( mx / mn, 4.0 ) + 1e-6 ) - 0.2, 0.0, 9.99 ); gMa = q.a; // card lọc dị hướng 4 lần: nhìn xiên vẫn đọc mức nét hơn
  if ( at > 0.0 ) q.rgb *= min( 1.0 / max( q.a, 0.02 ), mix( 1.7, 8.0, min( gMl, 1.0 ) ) ); int i = int( gMl ); q.a *= mix( uBu[ i ], uBu[ i + 1 ], fract( gMl ) ); return q; }`; // uBu: hệ số từng mức để kẽ hở giữa các lá giữ nguyên tỉ lệ ở mọi cự ly (moc-tex.js buPhu)
/** Sắc lá đổi theo từng thẻ: hai đầu dải nhân vào màu ảnh. Hoa có dải riêng: nhân vàng lục vào hồng thì ra màu thịt cá hồi (lỗi trước 23/12). */
const dai = (K) => { const h = K.col[SEASON[seasonOf()] ?? 1][0]; return K.leaf === 'blossom' && (h > 300 || h < 20) ? [new THREE.Vector3(0.88, 0.76, 0.81), new THREE.Vector3(1.12, 1.08, 1.10)] : [new THREE.Vector3(0.92, 1.08, 0.80), new THREE.Vector3(1.42, 1.28, 1.04)]; };
const F_BUMP = /* glsl */`
vec3 mocBump( vec3 P, vec3 N, float h, float hx, float hy ) { vec3 a = dFdx( P ), b = dFdy( P ), r1 = cross( b, N ), r2 = cross( N, a ); float d = dot( a, r1 ); return normalize( abs( d ) * N - sign( d ) * ( ( hx - h ) * r1 + ( hy - h ) * r2 ) ); }`;

// màu ánh nắng xuyên lá: lá xanh → vàng lục; hoa → hồng; lá thu → cam
const transTint = (K) => { const h = K.col[SEASON[seasonOf()] ?? 1][0]; return K.leaf === 'blossom' && (h > 300 || h < 20) ? new THREE.Vector3(1.05, 0.92, 0.96) : h < 58 || h > 330 ? new THREE.Vector3(1.25, 0.98, 0.50) : new THREE.Vector3(1.10, 1.22, 0.42); };
function leafMaterial(tex, bark, K) {
  const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.42, alphaToCoverage: !LITE, side: THREE.DoubleSide, roughness: 0.78, metalness: 0, envMapIntensity: 0.9 });
  m.name = 'moc'; m.defines = { ...m.defines, QH_LEAF: '' };
  const u = m.userData.mocU = { tBark: { value: bark }, uAt: { value: tex.userData.at }, uBu: { value: tex.userData.bu }, uTr: { value: K.leaf === 'needle' || K.leaf === 'spray' ? 0.60 : K.leaf === 'blossom' ? 0.7 : 0.8 }, uTc: { value: transTint(K) }, uDa: { value: dai(K)[0] }, uDb: { value: dai(K)[1] }, uGo: { value: GO_VO[K.bark] || 0.02 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, WIND, HERO, u);
    sh.vertexShader = V_PARS + sh.vertexShader.replace('#include <begin_vertex>', V_MOVE);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\ncentroid varying vec4 vM; varying vec2 vB; uniform sampler2D tBark; uniform float uAt, uTr, uGo; uniform vec3 uTc, uDa, uDb; uniform vec4 uHero;' + F_TAP + F_BUMP)
      .replace('#include <map_fragment>', /* glsl */`
  if ( vM.x > 0.5 ) {
    vec4 q = mocTap( map, vMapUv, uAt );
    vec3 fn = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ); q.a *= smoothstep( 0.04, 0.26, abs( dot( fn, normalize( vViewPosition ) ) ) ); // thẻ nhìn nghiêng: tan đi, không lộ thành vạch
    if ( uHero.w > 0.5 ) { vec3 e = uHero.xyz - cameraPosition, p = - vViewPosition * mat3( viewMatrix ); float el = length( e ), t = dot( p, e ) / ( el * el ); if ( t < 1.0 ) { float d = length( p - e * max( t, 0.0 ) ); float e1 = min( el * 0.30, 1.0 ); q.a *= smoothstep( 0.0, 0.42, d - e1 * ( 0.45 + 1.25 * vM.y ) ); } q.a *= smoothstep( 0.9, 1.5, length( p ) - vM.y * 0.9 ); }
    q.rgb *= mix( uDa, uDb, vM.w ) * mix( 0.60, 1.0, vM.z );
    diffuseColor *= q;
    #ifdef QH_LIGHT
      gQhLeaf = uTr * vM.z * mix( 1.0, 0.70 + 0.6 * fract( gMa * 19.7 ), max( 0.0, 1.0 - gMl * 0.32 ) ); gQhLeafT = uTc;
    #endif
  } else { vec4 b = texture2D( tBark, vB ); diffuseColor.rgb *= b.rgb * b.rgb * vM.z; }`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
  if ( vM.x > 0.5 ) { // mỗi lá một hướng: mã nằm trong alpha, xa dần thì tan (mức thu nhỏ trộn nhiều lá)
    normal = normalize( vNormal ); float id = ( gMa - 0.6 ) * 2.7027, kn = 0.58 * smoothstep( -0.03, 0.03, id ) * ( 1.0 - smoothstep( 1.01, 1.06, id ) ) * max( 0.0, 1.0 - gMl * 0.32 );
    if ( kn > 0.0 ) { vec3 t1 = normalize( cross( normal, vec3( 0.31, 0.11, 0.94 ) ) ); normal = normalize( normal + ( t1 * cos( id * 6.2832 ) + cross( normal, t1 ) * sin( id * 6.2832 ) ) * kn ); }
  }
  else { vec3 n = normalize( vNormal ); float h = texture2D( tBark, vB ).a, hx = texture2D( tBark, vB + dFdx( vB ) ).a, hy = texture2D( tBark, vB + dFdy( vB ) ).a; normal = mocBump( - vViewPosition, n, h * uGo, hx * uGo, hy * uGo ); }`);
  };
  m.customProgramCacheKey = () => 'moc-7|qh1'; m.userData.windLibForest = true; m.userData.windV2Forest = 'fol'; return m;
}

// --------------------------------------------------------------------------------------------- ảnh xa
const AZ = 8, EL = [0.14, 0.62, 1.22];
const BAKE_V = 'attribute vec4 aM; attribute vec2 aB; varying vec4 vM; varying vec2 vB, vU; varying vec3 vN; void main() { vM = aM; vB = aB; vU = uv; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';
const BAKE_F = /* glsl */`varying vec4 vM; varying vec2 vB, vU; varying vec3 vN; uniform sampler2D tL, tBark; uniform float uMode, uAt; uniform vec3 uDa, uDb;${F_TAP}
void main() { vec3 c; if ( vM.x > 0.5 ) { vec4 q = mocTap( tL, vU, uAt ); if ( q.a < 0.40 ) discard; c = min( q.rgb * mix( uDa, uDb, vM.w ) * mix( 0.26, 0.86, vM.z ), vec3( 1.0 ) ); } else { vec4 b = texture2D( tBark, vB ); c = b.rgb * b.rgb * vM.z * 0.62; } // thẻ phẳng không có AO màn hình và bóng tự che của tán → gộp sẵn vào ảnh (đo: thiếu thì xa sáng hơn gần 1,3 lần)
  gl_FragColor = uMode < 0.5 ? vec4( sqrt( c ), 1.0 ) : vec4( normalize( vN ) * 0.5 + 0.5, 1.0 ); }`;
let bakeMat = null, bakeScene = null, bakeMesh = null, bakeCam = null; const bakeSau = {}; // cỡ → độ sâu dùng chung khi nướng. Trước 23/12 mỗi ảnh giữ một bộ đệm riêng suốt đời: 25 loài × 3 dáng × 2 ảnh = 225 MB bỏ không (đo ở tầng WebGL)
function impostor(geo, tex, bark, K, ww) {
  const F = LITE ? 64 : 128, S = Math.max(1.06, ww * 1.03), mk = (name, f) => { const w = f * AZ, h = f * EL.length, t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, depthTexture: (bakeSau[f] ||= new THREE.DepthTexture(w, h, THREE.UnsignedIntType)), generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); t.texture.name = name; t.texture.anisotropy = 2; return t; };
  const co = [F, F >> 1], rt = [mk('moc-xa', co[0]), mk('moc-xa-n', co[1])]; // hướng mặt lá trong tán đổi chậm: nửa cỡ là đủ, bớt 112 MB
  if (!bakeScene) { bakeMat = new THREE.ShaderMaterial({ vertexShader: BAKE_V, fragmentShader: BAKE_F, side: THREE.DoubleSide, toneMapped: false, fog: false, uniforms: { tL: { value: null }, tBark: { value: null }, uMode: { value: 0 }, uAt: { value: 1024 }, uBu: { value: null }, uDa: { value: null }, uDb: { value: null } } }); bakeMesh = new THREE.Mesh(geo, bakeMat); bakeMesh.frustumCulled = false; bakeScene = new THREE.Scene(); bakeScene.add(bakeMesh); bakeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20); }
  bakeMesh.geometry = geo; bakeMat.uniforms.tL.value = tex; bakeMat.uniforms.uAt.value = tex.userData.at; bakeMat.uniforms.uBu.value = tex.userData.bu; bakeMat.uniforms.tBark.value = bark; [bakeMat.uniforms.uDa.value, bakeMat.uniforms.uDb.value] = dai(K); const h = S / 2; bakeCam.left = bakeCam.bottom = -h; bakeCam.right = bakeCam.top = h; bakeCam.updateProjectionMatrix();
  const keep = { t: R.getRenderTarget(), c: R.getClearColor(new THREE.Color()), a: R.getClearAlpha(), ac: R.autoClear, sh: R.shadowMap.autoUpdate };
  R.autoClear = false; R.shadowMap.autoUpdate = false;
  for (let m = 0; m < 2; m++) {
    const f = co[m]; bakeMat.uniforms.uMode.value = m; R.setClearColor(0x000000, 0); // nền rỗng tuyệt đối: shader chia lại cho độ phủ nên mép tán giữ đúng màu lá (trước: three nhân màu nền với alpha 0 → viền đen)
    rt[m].scissorTest = false; rt[m].viewport.set(0, 0, f * AZ, f * EL.length); R.setRenderTarget(rt[m]); R.clear();
    for (let e = 0; e < EL.length; e++) for (let a = 0; a < AZ; a++) { const an = a / AZ * Math.PI * 2, ce = Math.cos(EL[e]); bakeCam.position.set(Math.sin(an) * ce * 8, 0.5 + Math.sin(EL[e]) * 8, Math.cos(an) * ce * 8); bakeCam.lookAt(0, 0.5, 0); bakeCam.updateMatrixWorld(); rt[m].viewport.set(a * f, e * f, f, f); R.setRenderTarget(rt[m]); R.render(bakeScene, bakeCam); }
    rt[m].viewport.set(0, 0, f * AZ, f * EL.length); // mip dựng khi rời đích vẽ
  }
  R.setRenderTarget(keep.t); R.setClearColor(keep.c, keep.a); R.autoClear = keep.ac; R.shadowMap.autoUpdate = keep.sh;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), S * 0.75); g.boundingBox = new THREE.Box3(new THREE.Vector3(-h, 0, -h), new THREE.Vector3(h, 1, h));
  const mt = new THREE.MeshStandardMaterial({ map: rt[0].texture, alphaTest: 0.38, alphaToCoverage: !LITE, roughness: 0.85, metalness: 0, envMapIntensity: 0.9, side: THREE.DoubleSide }); mt.name = 'moc-xa'; mt.defines = { ...mt.defines, QH_LEAF: '' };
  const u = { tNrm: { value: rt[1].texture }, uNen: { value: 0 }, uS: { value: S }, uTr: { value: K.leaf === 'needle' || K.leaf === 'spray' ? 0.45 : 0.55 }, uTc: { value: transTint(K) } };
  mt.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, WIND, u);
    sh.vertexShader = 'uniform float uT, uGust, uS; uniform vec2 uDir; varying vec4 vF; varying float vK; varying vec2 vY;\n' + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */`
  vec3 transformed;
  { ${WIND_V}
    #ifdef USE_INSTANCING
      mat3 qR = mat3( modelMatrix ) * qI; vec3 qC = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.5, 0.0, 1.0 ) ).xyz;
    #else
      mat3 qR = mat3( modelMatrix ); vec3 qC = ( modelMatrix * vec4( 0.0, 0.5, 0.0, 1.0 ) ).xyz;
    #endif
    qR[ 0 ] = normalize( qR[ 0 ] ); qR[ 1 ] = normalize( qR[ 1 ] ); qR[ 2 ] = normalize( qR[ 2 ] );
    vec3 l = normalize( ( cameraPosition - qC ) * qR ); if ( length( l.xz ) < 0.02 ) l = normalize( l + vec3( 0.03, 0.0, 0.0 ) );
    float fa = atan( l.x, l.z ) / 6.2831853 * ${AZ}.0; fa += fa < 0.0 ? ${AZ}.0 : 0.0; float a0 = floor( fa ), a1 = mod( a0 + 1.0, ${AZ}.0 ); vK = smoothstep( 0.25, 0.75, fa - a0 );
    float el = asin( clamp( l.y, -1.0, 1.0 ) ), row = el < ${((EL[0] + EL[1]) / 2).toFixed(3)} ? 0.0 : el < ${((EL[1] + EL[2]) / 2).toFixed(3)} ? 1.0 : 2.0; vec2 f = vec2( ${(1 / AZ).toFixed(6)}, ${(1 / EL.length).toFixed(6)} ), q = uv * 0.985 + 0.0075;
    vF = vec4( ( vec2( mod( a0, ${AZ}.0 ), row ) + q ) * f, ( vec2( a1, row ) + q ) * f );
    vec3 rt = normalize( vec3( l.z, 0.0, - l.x ) ), up = cross( l, rt ); transformed = vec3( 0.0, 0.5, 0.0 ) + ( rt * position.x + up * position.y ) * uS;
    transformed.xz += qW * sin( uT * 0.9 + qP ) * 0.009 * max( 0.0, uv.y ) * uv.y * qG; vY = normalize( vec2( qR[ 0 ].x, qR[ 0 ].z ) ); }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tNrm; uniform float uNen, uTr; uniform vec3 uTc; varying vec4 vF; varying float vK; varying vec2 vY;')
      .replace('#include <map_fragment>', /* glsl */`
  { vec4 q = texture2D( map, vF.xy ), q2 = texture2D( map, vF.zw ); if ( uNen > 0.5 ) { q.rgb *= q.a; q2.rgb *= q2.a; } q = mix( q, q2, vK ); q.rgb /= max( q.a, 0.02 ); vec2 a = dFdx( vF.xy ) * vec2( ${F * AZ}.0, ${F * EL.length}.0 ), b = dFdy( vF.xy ) * vec2( ${F * AZ}.0, ${F * EL.length}.0 ); q.a *= 1.0 + max( 0.0, 0.5 * log2( max( dot( a, a ), dot( b, b ) ) + 1e-6 ) ) * 0.22; diffuseColor *= vec4( q.rgb * q.rgb, q.a );
    #ifdef QH_LIGHT
      gQhLeaf = uTr; gQhLeafT = uTc;
    #endif
  }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= 0.25;') // tán thật tự che phần lớn ánh trời phản chiếu; thẻ phẳng thì không → màng xám phủ lên lá
      .replace('#include <normal_fragment_maps>', /* glsl */`{ vec4 n4 = texture2D( tNrm, vF.xy ), m4 = texture2D( tNrm, vF.zw ); if ( uNen > 0.5 ) { n4.rgb *= n4.a; m4.rgb *= m4.a; } n4 = mix( n4, m4, vK ); vec3 n = n4.xyz / max( n4.a, 0.02 ) * 2.0 - 1.0; n = normalize( vec3( n.x * vY.x - n.z * vY.y, n.y, n.x * vY.y + n.z * vY.x ) ); normal = normalize( ( viewMatrix * vec4( n, 0.0 ) ).xyz ); }`);
  };
  mt.customProgramCacheKey = () => `moc-xa4-${F}|qh1`; mt.userData.windLibForest = true; mt.userData.windV2Forest = 'imp';
  const xa = { geo: g, mat: mt, rt, /** đổi sang ảnh đã nén, trả hai ảnh chụp lại cho card */ doi([a, b]) { a.name = 'moc-xa'; b.name = 'moc-xa-n'; R.initTexture(a); R.initTexture(b); mt.map = a; u.tNrm.value = b; u.uNen.value = 1; for (const t of rt) { t.depthTexture = null; t.dispose(); } xa.rt = null; } };
  if (nenDuoc()) { xaCho.push(xa); nenCayXa(); } return xa;
}

// ------------------------------------------------------------------------------------------- luồng phụ sinh cây (moc-tho.js)
// Tối đa một, hai hoặc bốn Worker tuỳ số nhân (25 loài ≈ 7,8 giây CPU, phần lớn là vẽ ảnh lá): chỉ mở thêm khi mọi thợ đều đang bận.
// Thợ rảnh vẫn giữ 30–60 MB (vùng nhớ riêng + mảng chưa dọn) nên thợ phụ rảnh 1,5 giây là nghỉ, thợ cuối cùng 15 giây (đo 24/12: bộ nhớ đỉnh của trang). Sang vùng có loài mới lại gọi.
// Trình duyệt không cho Worker, hoặc Worker hỏng → null, người gọi tự làm ở luồng chính.
const THO = { w: [], cho: new Map(), so: 0, hong: false };
const boTho = (w) => { const i = THO.w.indexOf(w); if (i >= 0) THO.w.splice(i, 1); clearTimeout(w.gio); w.terminate(); }, nghiTho = () => { for (const w of [...THO.w]) boTho(w); };
function moTho() {
  const w = new Worker(new URL('./moc-tho.js', import.meta.url), { type: 'module' }); w.viec = 0; THO.w.push(w); mocStats.thoMo = Math.max(mocStats.thoMo || 0, THO.w.length);
  w.onmessage = ({ data: o }) => { w.viec--; const f = THO.cho.get(o.id); THO.cho.delete(o.id); if (o.loi) { mocStats.thoLoi++; console.warn('[quanghoc] Worker sinh cây báo lỗi, làm ở luồng chính:', o.loi); } f?.(o.loi ? null : o); if (!w.viec) { clearTimeout(w.gio); w.gio = setTimeout(boTho, THO.w[0] === w ? 15000 : 1500, w); } };
  w.onerror = (e) => { console.warn('[quanghoc] Worker sinh cây không chạy, làm ở luồng chính:', e?.message); mocStats.thoLoi++; THO.hong = true; nghiTho(); for (const f of THO.cho.values()) f(null); THO.cho.clear(); };
  return w;
}
function thoCay() {
  if (THO.hong) return null; let r = null; for (const w of THO.w) if (!r || w.viec < r.viec) r = w; const nh = navigator.hardwareConcurrency || 4;
  if ((!r || r.viec) && THO.w.length < (LITE || nh < 8 ? 1 : nh < 16 ? 2 : 4)) try { r = moTho(); } catch (e) { THO.hong = true; nghiTho(); return null; }
  clearTimeout(r.gio); return r;
}
const nhoTho = (m) => new Promise((xong) => { const w = thoCay(); if (!w) { xong(null); return; } m.id = ++THO.so; THO.cho.set(m.id, xong); w.viec++; w.postMessage(m, m.nen?.D ? [m.nen.D.buffer] : []); });

// ------------------------------------------------------------------------------------------- nén ảnh lá, ảnh cây xa (nen.js): 304 → 76 MB
let S3 = null; const nenDuoc = () => (S3 ??= !/(^|,)nen(,|$)/.test(new URLSearchParams(globalThis.location?.search || '').get('qhoff') || '') && R.extensions.has('WEBGL_compressed_texture_s3tc') && R.extensions.has('WEBGL_compressed_texture_s3tc_srgb')); // đo riêng: ?qhoff=nen. Điện thoại không có S3TC → giữ ảnh thường
const anhNen = (muc, srgb, af) => { const t = new THREE.CompressedTexture(muc, muc[0].width, muc[0].height, THREE.RGBA_S3TC_DXT5_Format, THREE.UnsignedByteType, THREE.UVMapping, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearMipmapLinearFilter, af, srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace); t.needsUpdate = true; t.onUpdate = () => { for (const m of t.mipmaps) m.data = null; t.onUpdate = null; }; return t; };
const doi = (ms) => new Promise((r) => setTimeout(r, ms));
/** Đọc ảnh vừa chụp về máy mà không bắt card dừng: chép vào bộ đệm, chờ card báo xong rồi mới lấy */
const demDoc = new Map(); // cỡ → mảng đọc ảnh, thợ nén xong trả lại để dùng tiếp (trước: mỗi ảnh một mảng mới 2–7 MB rồi bỏ)
async function docAnh(rt) {
  const gl = R.getContext(), w = rt.width, h = rt.height, giu = R.getRenderTarget(), b = gl.createBuffer(); R.setRenderTarget(rt); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 4, gl.STREAM_READ); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); R.setRenderTarget(giu);
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); let ok = false; for (let i = 0; i < 300 && !ok && !gl.isContextLost(); i++) { await doi(12); const k = gl.clientWaitSync(s, 0, 0); if (k === gl.WAIT_FAILED) break; ok = k !== gl.TIMEOUT_EXPIRED; } gl.deleteSync(s);
  let D = null; if (ok) { D = demDoc.get(w * h * 4) || new Uint8Array(w * h * 4); demDoc.delete(D.length); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, D); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); } gl.deleteBuffer(b); return D;
}
const xaCho = [], DUNG = new Map(); let xaChay = false; // DUNG: khoá ảnh lá → các vật liệu đang dùng nó
/** Lần lượt từng ảnh, chỉ khi không còn loài nào đang chờ sinh: người chơi thấy cây trước, bộ nhớ hạ sau. Phần tử: ảnh lá { la: [loài, mùa, cỡ], khoa } hoặc cây xa của impostor() */
async function nenCayXa() {
  if (xaChay) return; xaChay = true; while (xaCho.length) {
    mocStats.nenCho = xaCho.length; await doi(THO.cho.size ? 500 : 24); if (THO.cho.size) continue; const f = xaCho.shift(), T = [];
    if (f.la) { try { const k = await nhoTho({ nen: { la: f.la } }); if (!k) throw new Error('Worker không trả ảnh lá'); mocStats.nenMs += Math.round(k.ms); const cu = TEX.get(f.khoa), t = anhNen(k.muc, true, 4); t.userData.at = -f.la[2]; t.userData.bu = cu.userData.bu; t.name = cu.name; R.initTexture(t); TEX.set(f.khoa, t); for (const m of DUNG.get(f.khoa) || []) { m.map = t; m.userData.mocU.uAt.value = t.userData.at; } cu.dispose(); mocStats.nenLa++; } catch (e) { mocStats.nenLoi++; console.warn('[quanghoc] nén ảnh lá hỏng, giữ ảnh thường:', e); } continue; }
    try { for (const rt of f.rt) { const D = await docAnh(rt), k = D && await nhoTho({ nen: { D, w: rt.width, h: rt.height, srgb: false } }); if (!k) break; if (k.D) demDoc.set(k.D.length, k.D); mocStats.nenMs += Math.round(k.ms); T.push(anhNen(k.muc, false, 2)); } if (T.length === 2) { f.doi(T); mocStats.nenXa++; } else mocStats.nenLoi++; } catch (e) { mocStats.nenLoi++; console.warn('[quanghoc] nén ảnh cây xa hỏng, giữ ảnh thường:', e); }
  } xaChay = false; mocStats.nenCho = 0; demDoc.clear();
}
// lên card rồi thì bỏ bản trong bộ nhớ máy: 66 lưới + 22 ảnh lá ≈ 100 MB (mất ngữ cảnh đồ hoạ thì render3d dựng lại cả trang, không ai đọc lại mảng)
const boMang = function () { this.array = null; }, thanhCay = (a) => { const g = thanhLuoi(THREE, a); for (const k in g.attributes) g.attributes[k].onUpload(boMang); g.index.onUpload(boMang); return g; };
const TEX = new Map();
const anhByte = (D, w, h) => { const t = new THREE.DataTexture(D, w, h, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.image = { data: null, width: w, height: h }; t.onUpdate = null; }; return t; };
function anhLa(khoa, kind, K, se, size, D, bu) {
  if (TEX.has(khoa)) return TEX.get(khoa); if (!D) bu = buPhu(D = anhLaByte(kind, K, se, size), size); const tho = !!bu && THO.w.length > 0, t = anhByte(new Uint8Array(D.buffer), size, size); t.userData.bu = bu;
  if (tho && nenDuoc()) { xaCho.push({ la: [kind, se, size], khoa }); nenCayXa(); } t.userData.at = size; t.colorSpace = THREE.SRGBColorSpace; t.name = `moc-la-${kind}`; TEX.set(khoa, t); return t;
}
function anhVo(loai, D) { if (TEX.has(loai)) return TEX.get(loai); const w = LITE ? 128 : 256, t = anhByte(D || veVo(loai, w), w, w * 2); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.name = `moc-vo-${loai}`; TEX.set(loai, t); return t; }

// ------------------------------------------------------------------------------------------- khuôn theo loài
const TPL = new Map(), rest = () => new Promise((r) => setTimeout(r, 0));
export const VARIANTS = () => (LITE ? 1 : 3);
/** Khuôn loài: [{ near, mid, far: { geo, mat }, ww }] theo biến thể. Dựng rải: mỗi bước nhường luồng chính. */
export function mocTemplate(kind) {
  if (TPL.has(kind)) return TPL.get(kind);
  const pr = (async () => {
    const K = KIND[kind]; if (!K || !R) return null; const se = SEASON[seasonOf()] ?? 1, size = LITE ? 512 : 1024, khoa = `${K.leaf}|${K.col[se]}|${size}`, n = VARIANTS();
    const kq = await nhoTho({ kind, se, size, lite: LITE, n, la: !TEX.has(khoa), vo: !TEX.has(K.bark) }); if (kq) { mocStats.tho++; mocStats.thoMs += Math.round(kq.ms); }
    let t1 = performance.now(), ms = 0; const tex = anhLa(khoa, kind, K, se, size, kq?.la, kq?.bu), bark = anhVo(K.bark, kq?.vo), mat = leafMaterial(tex, bark, K), out = []; if (!DUNG.has(khoa)) DUNG.set(khoa, []); DUNG.get(khoa).push(mat); ms += performance.now() - t1;
    for (let v = 0; v < n; v++) { await rest(); t1 = performance.now(); const g = kq ? kq.cay[v] : growTree(kind, v + 1, { lite: LITE }), near = thanhCay(g.near), far = impostor(near, TEX.get(khoa) /* có thể vừa đổi sang bản nén */, bark, K, g.ww); out.push({ near: { geo: near, mat }, mid: { geo: thanhCay(g.mid), mat }, far, ww: g.ww, stats: g.stats }); ms += performance.now() - t1; }
    mocStats.kinds++; mocStats.buildMs += Math.round(ms); return out;
  })();
  TPL.set(kind, pr); return pr;
}

// ----------------------------------------------------------------------------------------------- bộ gom
const LOD = { near: 46, mid: 120, get far() { return LITE ? 760 : 2600; } };
let W = null;
export function createMocWorld(scene) {
  const root = new THREE.Group(); root.name = 'moc'; root.userData.noCollide = true; scene.add(root);
  const sets = new Set(), bk = new Map(); let lx = 1e9, lz = 1e9, dirty = true, last = 0, sig = '';
  const attached = (g) => { for (let o = g; o; o = o.parent) { if (!o.visible) return false; if (o === scene) return true; } return false; };
  const buf = (key, geo, mat, need, shadow) => {
    let b = bk.get(key); if (b && b.cap >= need) return b; const cap = Math.max(16, Math.ceil(need * 1.5)); if (b) { root.remove(b.im); b.im.dispose(); }
    const im = new THREE.InstancedMesh(geo, mat, cap); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = shadow; im.receiveShadow = true; im.matrixAutoUpdate = false; im.name = `moc:${key}`; im.userData.noCollide = true; root.add(im); b = { im, cap, n: 0 }; bk.set(key, b); return b;
  };
  function rebuild(px, pz) {
    const L = new Map(), xa = LOD.far, al = TAM.alt * TAM.alt; let n = 0; mocStats.near = mocStats.mid = mocStats.far = 0;
    for (const s of sets) { if (!s.on || !s.items) continue; for (const it of s.items) { const dx = it.wx - px, dz = it.wz - pz, d = Math.sqrt(dx * dx + dz * dz + al); if (d > xa) continue; const l = d < LOD.near ? 'near' : d < LOD.mid ? 'mid' : 'far', k = `${it.kind}|${it.v}|${l}`; let a = L.get(k); if (!a) L.set(k, (a = [])); a.push(it); n++; mocStats[l]++; } }
    for (const b of bk.values()) b.n = 0; mocStats.trees = n; mocStats.tris = 0; mocStats.draws = 0;
    for (const [k, a] of L) { const t = a[0].tpl, l = k.slice(k.lastIndexOf('|') + 1), b = buf(k, t[l].geo, t[l].mat, a.length, l === 'near'), M = b.im.instanceMatrix, C = b.im.instanceColor; a.forEach((it, i) => { M.array.set(it.m, i * 16); C.array.set(it.c, i * 3); }); b.n = a.length; M.needsUpdate = C.needsUpdate = true; mocStats.tris += a.length * t[l].geo.index.count / 3; mocStats.draws++; }
    for (const b of bk.values()) { b.im.count = b.n; b.im.visible = b.n > 0; } mocStats.rebuilds++;
  }
  W = {
    root, sets, lod: LOD,
    add(s) { sets.add(s); dirty = true; },
    update(px, pz, t, hero) {
      if (hero) HERO.uHero.value.set(hero.x, hero.y, hero.z, 1);
      if (t - last > 0.4) { last = t; for (const s of sets) { const on = attached(s.group); if (on !== s.on) { s.on = on; dirty = true; if (on && s.items) s.place(); } if (!on) { s.off = (s.off || 0) + 1; if (s.off > 150) sets.delete(s); } else s.off = 0; } }
      if (!dirty && Math.hypot(px - lx, pz - lz) < (TAM.alt > 30 ? 16 : 5)) return; dirty = false; lx = px; lz = pz; rebuild(px, pz);
    },
    touch() { dirty = true; },
  };
  return W;
}
/** Thay plantBigTrees khi Quang Học bật: cùng giao diện { group, update, ready, stats }. items: [{ kind (loài Mộc), x, z, h, w, lean, yaw, tint }] cục bộ của parent. */
export function mocPlant(parent, items) {
  const group = new THREE.Group(); group.name = 'bigtrees'; group.userData.noCollide = true; parent.add(group);
  const s = { group, on: false, items: null, place: null }, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
  const ready = Promise.all([...new Set(items.map((i) => i.kind))].map((k) => mocTemplate(k).then((t) => [k, t]))).then((T) => {
    const by = new Map(T); const list = []; for (const it of items) { const t = by.get(it.kind); if (!t) continue; const v = Math.floor(it.r * 997) % t.length, tp = t[v]; list.push({ kind: it.kind, v, tpl: tp, it, m: new Float32Array(16), c: it.tint, wx: 0, wz: 0 }); }
    s.place = () => { group.updateWorldMatrix(true, false); for (const q of list) { const { it, tpl } = q, w = it.h * Math.min(1.3, Math.max(0.72, it.w / tpl.ww)) * it.kw; E.set(Math.cos(it.r * 6.28) * it.lean, it.yaw, Math.sin(it.r * 6.28) * it.lean); M.compose(V.set(it.x, (it.y || 0) - 0.05, it.z), Q.setFromEuler(E), S.set(w, it.h, w)).premultiply(group.matrixWorld); M.toArray(q.m); q.wx = q.m[12]; q.wz = q.m[14]; } };
    s.items = list; s.on = false; W?.touch();
  });
  W?.add(s);
  return { group, ready, update() { if (W && !W.sets.has(s)) W.add(s); }, stats: () => ({ n: items.length, near: 0, mid: 0, far: 0, tris: 0, meshes: 0 }) };
}
/** Cây gần (px, pz) kèm màu / cỡ / độ dày lá rụng theo loài + mùa — thao.js rải lá và thả cánh hoa rơi. */
const LEAFY = { frond: [0, 0.05, 1], tre: [0.55, 0.055, 1], dai: [0.35, 0.07, 1], blossom: [0.95, 0.040, 1], maple: [0.75, 0.062, 1], fan: [0.80, 0.055, 0], oval: [0.42, 0.060, 0], pinnate: [0.40, 0.044, 0], round: [0.45, 0.056, 0], lance: [0.30, 0.080, 1], willow: [0.45, 0.066, 1], needle: [0.16, 0.040, 1], spray: [0.05, 0.030, 1] };
export function litterTrees(px, pz, rad, max) {
  const o = [], se = SEASON[seasonOf()] ?? 1, c1 = new THREE.Color(), c2 = new THREE.Color(); if (!W) return o;
  for (const s of W.sets) { if (!s.on || !s.items) continue; for (const q of s.items) { const d = Math.hypot(q.wx - px, q.wz - pz); if (d < rad) o.push({ d, q }); } }
  o.sort((a, b) => a.d - b.d); o.length = Math.min(o.length, max);
  return o.map(({ q }) => {
    const K = KIND[q.kind], [am, size, shape] = LEAFY[K.leaf] || LEAFY.oval, c = K.col[se], cold = se >= 2 && K.leaf !== 'blossom', h = q.it.h; c1.setHSL(c[0] / 360, c[1] / 100, c[2] / 100);
    if (K.leaf === 'blossom' && c[0] > 300) { c1.setRGB(0.80, 0.42, 0.50); c2.setRGB(0.86, 0.62, 0.66); } else { c1.setHSL((cold ? 34 : 48) / 360, 0.55, 0.34); c2.copy(c1).setHSL((cold ? 20 : 66) / 360, 0.52, cold ? 0.26 : 0.30); }
    return { x: q.wx, y: q.m[13] + 0.05, z: q.wz, r: Math.max(1.4, h * q.tpl.ww * 0.62), h, size, amount: am * (cold ? 1.25 : 1), shape, a: c1.toArray(), b: c2.toArray() };
  });
}
/** Khuôn cho rừng (world3d.createForestLib): cùng dạng libParts { parts, refH, refMax } nhưng chuẩn hoá cao 1. */
const FOREST = { pinea: ['thongrung', 0], pineb: ['thongrung', 1], broad: ['longnao', 0], broad2: ['hoe', 1], willow: ['lieutang', 0], peach: ['sakura', 0] };
export const FOREST_LOD = { near: 42, mid: 105, nNear: 56, nMid: 170, imp: 128 };
/** Gọi thợ dựng các loài của rừng ngay từ đầu, khỏi đợi tính xong vị trí cây rồi mới gọi. */
export const hamRung = () => { if (R) for (const [k] of Object.values(FOREST)) mocTemplate(k); };
export async function mocForest(key) {
  const e = FOREST[key], t = e && R && await mocTemplate(e[0]); if (!t) return null; const q = t[e[1] % t.length], f = (l) => ({ parts: [{ geo: q[l].geo, mat: q[l].mat }], refH: 1, refMax: Math.max(1, q.ww) }); return { near: f('near'), mid: f('mid'), far: q.far };
}
