// ============================================================================
//  QUANG HỌC › BỀ MẶT — GLSL dùng chung cho mọi vật liệu có sẵn (chunks.js chèn vào ShaderChunk)
//
//  · nổi khối lấy từ chính ảnh màu: mạch gạch, thớ gỗ, vân ngói tối hơn mặt → lõm xuống, ăn nắng xiên (vật liệu không có normal map)
//  · vật liệu MỘT MÀU nhận thớ nhỏ theo toạ độ của chính vật (mét), nên thuyền, cửa, đồ cầm tay di chuyển mà vân không trôi
//  · bùn bắn chân tường, vệt nước chảy, rêu chỗ khuất nắng: dựa vào độ cao so với đất + độ thoáng trời của trường thế giới
//  · sương đêm / mưa: đá thấm tối, vũng nước phẳng, phản chiếu dò theo màn hình khung trước (SSR)
//  · nhân vật: da có viền đỏ ở ranh sáng tối, viền trời quanh người, bóng nắng mềm dần theo khoảng cách vật che (PCSS)
// ============================================================================

import { indoorSurface } from './trongnha.js';
import { latSurface } from './lat.js';

export const NOISE = /* glsl */`
uniform highp sampler3D qhNz;
// Ảnh nhiễu 64³ sinh lúc vào game: r, g nhiễu rời · b ba tầng chồng (hạt đá, thớ gỗ) · a khe nứt. Làm mịn toạ độ rồi để phần cứng nội suy →
// đúng bằng nhiễu giá trị bậc ba. Bản số học (8 lần băm một điểm, ~23 điểm một shader) khiến MỖI shader biên dịch lâu gấp 7–10 lần: đo 22/12, manifest §8.
vec4 qhN4( vec3 x ) { vec3 i = floor( x ), f = x - i; f = f * f * ( 3.0 - 2.0 * f ); return textureLod( qhNz, ( mod( i, 64.0 ) + f + 0.5 ) * 0.015625, 0.0 ); }
float qhNoise3( vec3 x ) { return qhN4( x ).r; }
float qhIgn( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
float qhLumH( vec3 c ) { return sqrt( max( dot( c, vec3( 0.30, 0.59, 0.11 ) ), 0.0 ) ); }
// mặt đá núi: x độ sáng (0–1), yz chênh cao (m) sang điểm ảnh kề theo X và Y. Lớp trầm tích nghiêng · khối nứt cột 1,6 m · khối con 0,45 m · hạt 8 cm và 2 cm.
// px, py: bước (m) giữa hai điểm ảnh kề. Đọc lại nhiễu ở đúng hai điểm kề chứ không dFdx( cao độ ): đạo hàm chung cho cả cụm 2×2 làm vết nứt vỡ thành ô vuông.
// Tắt dần theo cỡ THẬT của điểm ảnh trên mặt đá, nên nhìn xiên cũng không vỡ (trước chỉ theo cự ly).
#ifdef QH_OWN
// sườn đất dốc 42–60°: cùng thứ sa thạch với cột đá (dada.js), nhô khỏi lớp đất thành từng KHỐI. Tầng dày 0,55–1,75 m, mạch đứng so le theo tầng, mỗi khối thò thụt riêng, đất lấp chỗ trũng.
// Hai bản đã bỏ: khe nứt của vách đứng (trên sườn thoải hiện ra như mê cung đất sét) và bậc ngang chạy suốt (như đường đồng mức, ruộng bậc thang).
float qhHI( ivec3 v ) { uvec3 u = uvec3( v ) * uvec3( 1597334673U, 3812015801U, 2798796415U ); return float( ( u.x ^ u.y ^ u.z ) * 1597334673U ) * 2.3283064e-10; }
// x cao (m) của mặt khối so với sườn · y hạt riêng của khối · z 0 đáy khe … 1 mặt khối · w 0 chân tầng … 1 mép trên
vec4 qhKhoi( vec3 p, vec4 w, vec4 v ) {
  float y = ( dot( p, vec3( 0.07, 1.0, - 0.05 ) ) + ( w.r - 0.5 ) * 2.8 + ( v.g - 0.5 ) * 0.5 ) / 2.3, i = floor( y ), f = y - i; int ii = int( i );
  float s = 0.24 + 0.52 * qhHI( ivec3( ii, 7, 3 ) ), t = step( s, f ), d = t > 0.5 ? 1.0 - s : s; f = ( f - s * t ) / d; int k = ii * 2 + int( t );
  float r = qhHI( ivec3( k, 1, 9 ) ), g = 0.62 + ( qhHI( ivec3( k, 5, 2 ) ) - 0.5 ) * 1.1; vec2 c = vec2( 3.6, 2.6 ) * mix( 0.6, 1.6, r ), a = vec2( cos( g ), sin( g ) ); // mỗi tầng một hướng mạch, một cỡ khối
  vec2 j = vec2( p.x * a.x + p.z * a.y, p.z * a.x - p.x * a.y ) / c + vec2( r * 17.3, r * 9.1 ) + ( v.ba - 0.5 ) * 0.42, ij = floor( j ), fj = j - ij;
  float u = qhHI( ivec3( ivec2( ij ), k + 4096 ) ), xe = 0.22 + 0.56 * fract( u * 7.13 ), o = u > 0.45 ? step( xe, fj.x ) : 0.0; // quá nửa số khối còn vỡ thêm một nhát lệch tâm
  float h = qhHI( ivec3( ivec2( ij ), k * 2 + int( o ) ) ), ex = min( fj.x, 1.0 - fj.x ); if ( u > 0.45 ) ex = min( ex, abs( fj.x - xe ) );
  float e = min( ex * c.x, min( fj.y, 1.0 - fj.y ) * c.y ), khe = smoothstep( 0.0, 0.06 + 0.10 * r, e );
  return vec4( ( smoothstep( 0.0, 0.10 + 0.22 * r, f ) - f ) * min( d * 1.15, 0.60 ) * mix( 0.10, 1.0, h ) + ( h - 0.5 ) * 0.66 - ( 1.0 - khe ) * 0.13, h, khe, f );
}
#else
vec3 qhRock( vec3 p, vec3 px, vec3 py ) {
  float lx = length( px ), ly = length( py ), fp = max( lx, ly ) * 0.65 + min( lx, ly ) * 0.35;
  float n1 = 1.0 - smoothstep( 0.075, 0.30, fp ), n2 = 1.0 - smoothstep( 0.028, 0.095, fp ), n3 = 1.0 - smoothstep( 0.009, 0.030, fp );
  vec4 w = qhN4( p * 0.13 ); vec3 q = p + ( w.rgb - 0.5 ) * vec3( 1.8, 0.9, 1.8 ), t = vec3( p.x * 0.05, p.y * 0.62 + w.r * 2.2 + p.x * 0.07, p.z * 0.05 );
  const vec3 S1 = vec3( 5.0, 2.3, 5.0 ), S2 = vec3( 18.0, 9.0, 18.0 ); vec3 tx = vec3( px.x * 0.05, px.y * 0.62 + px.x * 0.07, px.z * 0.05 ), ty = vec3( py.x * 0.05, py.y * 0.62 + py.x * 0.07, py.z * 0.05 );
  float st = qhN4( t ).g; vec2 dh = ( vec2( qhN4( t + tx ).g, qhN4( t + ty ).g ) - st ) * 0.34;
  float k1 = 0.62, k2 = 0.5, g1 = 0.0, g2 = 0.0;
  if ( n1 > 0.0 ) { vec3 a = q * S1; float r = 0.34 + fp * 0.6, h = smoothstep( 0.0, r, qhN4( a ).a ); k1 = mix( 0.62, h, n1 ); dh += ( smoothstep( vec2( 0.0 ), vec2( r ), vec2( qhN4( a + px * S1 ).a, qhN4( a + py * S1 ).a ) ) - h ) * 0.17 * n1; }
  if ( n2 > 0.0 ) {
    vec3 a = q * S2 + 7.0, b = q * 12.0; float h = smoothstep( 0.0, 0.40, qhN4( a ).a ), e = qhN4( b ).b; k2 = mix( 0.5, h, n2 ); g1 = ( e - 0.5 ) * n2;
    dh += ( ( smoothstep( vec2( 0.0 ), vec2( 0.40 ), vec2( qhN4( a + px * S2 ).a, qhN4( a + py * S2 ).a ) ) - h ) * 0.045 + ( vec2( qhN4( b + px * 12.0 ).b, qhN4( b + py * 12.0 ).b ) - e ) * 0.020 ) * n2;
  }
  if ( n3 > 0.0 ) { vec3 a = q * 47.0; float e = qhN4( a ).b; g2 = ( e - 0.5 ) * n3; dh += ( vec2( qhN4( a + px * 47.0 ).b, qhN4( a + py * 47.0 ).b ) - e ) * 0.007 * n3; }
  return vec3( clamp( 0.18 + st * 0.30 + k1 * 0.26 + k2 * 0.20 + g1 * 0.16 + g2 * 0.20, 0.0, 1.0 ), dh );
}
#endif
float gQhHo = 0.0; vec3 gQhDaM = vec3( 1.0 ); vec4 gQhChan = vec4( 0.0 ); // vật liệu đá tự khai: gQhDaM nhân vào sau mọi lớp vân đá (tầng sáng tối, khuất sáng); gQhChan màu đất chân đá + mức hoà (dada.js)
// bẻ pháp tuyến theo chênh cao THẬT (mét) giữa hai điểm ảnh kề — Mikkelsen 2010, không chuẩn hoá nên độ dốc đúng ở mọi cự ly
vec3 qhPerturb( vec3 X, vec3 Y, vec3 N, vec2 dH, float lim ) {
  vec3 r1 = cross( Y, N ), r2 = cross( N, X ); float d = dot( X, r1 ), a = abs( d );
  vec3 g = sign( d ) * ( dH.x * r1 + dH.y * r2 ); g *= min( 1.0, a * lim / max( length( g ), 1e-12 ) );
  return normalize( max( a, 1e-12 ) * N - g ); // a = 0 (tam giác suy biến) từng cho 0/0
}
// lục neon → lục cỏ thật: độ sáng nén về albedo cỏ đo được (≤ 0,15), sắc ngả ô liu, úa dần theo mùa
float qhGreenK( vec3 c ) { return smoothstep( 1.05, 1.36, c.g / max( c.r, 1e-3 ) ) * smoothstep( 1.50, 2.20, c.g / max( c.b, 1e-3 ) ); }
vec3 qhGreen( vec3 c, float k, float dry ) { float l = dot( c, vec3( 0.30, 0.59, 0.11 ) ); return mix( c, mix( vec3( 0.80, 1.14, 0.36 ), vec3( 1.22, 0.99, 0.46 ), dry ) * 0.155 * ( 1.0 - exp( - l / 0.125 ) ), k * 0.88 ); }
float gQhGr = 0.0; // mức xanh của nền (thao.js trồng cỏ theo số này)
// thảm cỏ cắt: màu chữ ký của từng phủ quyết định độ úa; mảng 48 m · 9 m · 1,9 m chồng nhau nên không lặp; sợi mịn chỉ hiện ở gần
vec3 qhTham( vec3 c, vec3 w, float d ) {
  vec4 a = qhN4( w * 0.021 + 1.7 ), b = qhN4( w * 0.11 + 3.1 ), e = qhN4( w * 0.53 + 9.2 ); float m = a.r * 0.42 + b.g * 0.34 + e.b * 0.24 - 0.5, n = 1.0 - smoothstep( 14.0, 70.0, d );
  vec3 g = qhGreen( c, 1.0, clamp( smoothstep( 0.55, 1.12, c.r / max( c.g, 1e-3 ) ) * 0.66 + m * 0.75, 0.0, 1.0 ) ) * ( 1.0 + m * 0.62 );
  return g * ( 1.0 + ( qhN4( vec3( w.x * 7.0, 0.0, w.z * 7.0 ) ).b - 0.5 ) * 0.42 * n );
}
// bồn hoa: bông tròn ba màu trên nền lá, xa thì tan về màu trung bình
vec3 qhHoa( vec3 c, vec3 w, float d ) {
  vec2 q = w.xz / 0.21, i = floor( q ); vec4 h = qhN4( vec3( i.x, 11.0, i.y ) ), k = qhN4( w * 0.34 + 4.0 ), l = qhN4( w * 6.5 ); float r = length( fract( q ) - 0.5 - ( h.rg - 0.5 ) * 0.42 ), b = 1.0 - smoothstep( 0.27, 0.40, r ), f = smoothstep( 9.0, 42.0, d );
  vec3 la = vec3( 0.036, 0.072, 0.020 ) * ( 0.55 + 0.9 * l.b ), mau = k.r < 0.40 ? c * 0.72 : k.r < 0.62 ? mix( c, vec3( 0.80, 0.76, 0.70 ), 0.62 ) : k.g < 0.45 ? vec3( 0.60, 0.33, 0.035 ) : c * vec3( 0.55, 0.42, 0.85 );
  return mix( mix( la, mau * ( 0.55 + 0.60 * ( 1.0 - r ) ), b ), mix( vec3( 0.036, 0.072, 0.020 ), mau * 0.86, 0.46 ) * ( 0.82 + 0.36 * l.b ), f );
}
`;

/** Ảnh nhiễu 64³ RGBA8 (1 MB), lặp liền mạch. */
export function noiseData(n = 64) {
  let s = 20260722; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 24) / 255, d = new Uint8Array(n * n * n * 4), sm = (t) => t * t * (3 - 2 * t);
  const lat = (m) => { const a = Float32Array.from({ length: m ** 3 }, rnd), k = m / n; return (x, y, z) => { // lưới m³ lặp, nội suy bậc ba
    const X = x * k, Y = y * k, Z = z * k, i = Math.floor(X), j = Math.floor(Y), l = Math.floor(Z), u = sm(X - i), v = sm(Y - j), w = sm(Z - l), I = (i + 1) % m, J = ((j + 1) % m) * m, L = ((l + 1) % m) * m * m, jm = j * m, lm = l * m * m;
    const p = a[i + jm + lm], q = a[I + jm + lm], r = a[i + J + lm], t = a[I + J + lm], e = a[i + jm + L], f = a[I + jm + L], g = a[i + J + L], h = a[I + J + L], A = p + (q - p) * u, B = r + (t - r) * u, C = e + (f - e) * u, D = g + (h - g) * u, E = A + (B - A) * v; return E + (C + (D - C) * v - E) * w; }; };
  const o1 = lat(16), o2 = lat(8), c1 = lat(8), c2 = lat(16); let q = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    d[q++] = rnd() * 255; d[q++] = rnd() * 255; const v = (rnd() * 0.40 + o1(x, y, z) * 0.36 + o2(x, y, z) * 0.24 - 0.5) * 1.35 + 0.5; d[q++] = Math.max(0, Math.min(255, v * 255));
    d[q++] = Math.min(255, Math.min(Math.abs(c1(x, y, z) * 2 - 1), Math.abs(c2(x, y, z) * 2 - 1) * 1.5) * 255);
  }
  return d;
}

/** Chèn trước khi dựng `material`: chỉnh diffuseColor, roughnessFactor, normal. */
export const surface = (I, rough) => /* glsl */`
#if !defined( USE_SKINNING ) && !defined( USE_ALPHATEST ) && !defined( QH_WATER ) && !defined( QH_GRASS )
  #define QH_DETAIL
#endif
#if defined( USE_FOG )
{
  #ifdef QH_DETAIL
    vec3 qhPX = dFdx( - vViewPosition ), qhPY = dFdy( - vViewPosition ), qhQa = dFdx( vQhLoc ), qhQb = dFdy( vQhLoc );
    #if defined( USE_MAP ) && !defined( USE_NORMALMAP ) && !defined( USE_BUMPMAP ) && !defined( QH_OWN ) && !defined( QH_SON )
      #define QH_RELIEF
      vec2 qhUa = dFdx( vMapUv ), qhUb = dFdy( vMapUv );
    #endif
  #endif
  #define QH_DA_LAY
  #if defined( QH_BE_PHAP ) // hỏi bóng xa, độ thoáng theo mặt tường THẬT: mép gạch «ngẩng lên» trong ảnh pháp tuyến bị coi là mái nhà nên thoát bóng → sọc trắng giữa bóng râm (23/12)
    qhPrepare( cameraPosition - vViewPosition * mat3( viewMatrix ), normalize( nonPerturbedNormal * mat3( viewMatrix ) ) );
  #else
    qhPrepare( cameraPosition - vViewPosition * mat3( viewMatrix ), normalize( normal * mat3( viewMatrix ) ) );
  #endif
  if ( qhU[${I.misc}].x > 0.5 ) {
    #if defined( QH_LAT ) && defined( USE_NORMALMAP )
      normal = nonPerturbedNormal; // mạch của ảnh cũ không được lọt vào độ bóng, đèn, bóng phủ
    #endif
    mat3 qhV3 = mat3( viewMatrix );
    vec3 qhWp = cameraPosition - vViewPosition * qhV3, qhNw = normalize( normal * qhV3 );
    #ifdef QH_OWN
      float qhDoc = normalize( nonPerturbedNormal * qhV3 ).y; // độ dốc THẬT của mặt đất: hỏi «cỏ hay đá» bằng pháp tuyến đã bẻ theo ảnh vân thì trên sườn 35–40° mỗi điểm ảnh trả lời một kiểu → đất dưới cỏ thành vụn sáng tối (24/12)
    #endif
    float qhD = length( vViewPosition );
    // kẹp albedo: tường trắng 1,0 không tồn tại ngoài đời (tuyết mới 0,85)
    float qhMx = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ), qhLim = qhU[${I.surf}].x, qhKnee = qhLim * 0.72, qhT = max( qhMx - qhKnee, 0.0 );
    diffuseColor.rgb *= ( min( qhMx, qhKnee ) + ( qhLim - qhKnee ) * qhT / ( qhT + qhLim - qhKnee ) ) / max( qhMx, 1e-4 );
    #if defined( USE_ALPHATEST ) && defined( DOUBLE_SIDED ) && !defined( QH_LEAF ) && !defined( USE_SKINNING )
      gQhLeaf = 0.55;
    #endif
    #ifdef QH_GIAY
      gQhLeaf = 0.70; gQhLeafT = vec3( 1.12, 0.90, 0.62 ); // giấy dó: nắng xuyên qua
    #endif
    #if defined( USE_SKINNING ) && !defined( QH_NGUOI )
    { // da: nhận theo sắc độ (đỏ > lục > lam ở tỉ lệ của da người); vải trắng, vàng kim, gỗ rơi ngoài dải
      float s = max( diffuseColor.r + diffuseColor.g + diffuseColor.b, 1e-3 ); vec2 c = diffuseColor.rb / s;
      gQhSkin = smoothstep( 0.415, 0.455, c.x ) * ( 1.0 - smoothstep( 0.60, 0.68, c.x ) ) * smoothstep( 0.065, 0.11, c.y ) * ( 1.0 - smoothstep( 0.245, 0.285, c.y ) ) * smoothstep( 0.10, 0.24, s );
      #ifdef QH_THAN // thân người có thể đã cắt đầu cũ (chunks.js › nhuom). Thú, chim không mang phần này: 54 % thời gian biên dịch của shader có xương (đo 24/12)
      #ifdef USE_MAP
        vec2 qhTx = vec2( textureSize( map, 0 ) ), qhGx = dFdx( vMapUv ) * qhTx, qhGy = dFdy( vMapUv ) * qhTx; float qhMip = max( 1.7, 0.5 * log2( max( dot( qhGx, qhGx ), dot( qhGy, qhGy ) ) + 1e-9 ) + 0.4 );
      #endif
      float qhLan = 0.0;
      float qhCao = 0.0; vec2 qhMm = vec2( fwidth( vQhDa.y ) * 300.0, fwidth( vQhDa.z ) * 700.0 ); bool qhVa = vQhDa.w > 0.7; vec3 qhV0 = vec3( qhCo[ 32 ], qhCo[ 33 ], qhCo[ 34 ] ), qhV1 = vQhDa.x < - 0.04 ? qhVn[ 0 ] : qhV0; // màu vải: của ảnh gốc · sau khi nhuộm áo (tính sẵn bằng JS: nhuom.js)
      vec3 P = vec3( vQhDa.y * 300.0, vQhDa.z * 700.0, qhVa ? ( vQhDa.w - 0.9 ) * 3000.0 : vQhDa.w * 300.0 ); // vị trí lúc nghỉ trong khung đầu, mm
      // nếp vải rủ: tính bằng công thức, không đọc ảnh nhiễu — đạo hàm của ảnh phóng to bị bậc 1/256 điểm ảnh, hiện thành vân tay trên áo
      float qhNq = P.x * 0.066 + 1.7 * sin( P.y * 0.0094 + P.x * 0.011 ) + 0.9 * sin( P.x * 0.029 + 1.7 ), qhNep = 0.5 + 0.31 * sin( qhNq ) + 0.15 * sin( qhNq * 1.83 + P.y * 0.017 + 1.1 ) + 0.04 * sin( qhNq * 3.3 - P.y * 0.021 );
      if ( abs( qhCo[ 38 ] - 1.0 ) < 0.5 && vQhDa.x < - 0.04 && P.y < - 60.0 ) { // áo may lại của master (nguoi-may.js): áo khoác hai nẹp vàng · áo trong cổ giao lĩnh, vạt trái đè vạt phải · cổ lót trắng · đai
        vec3 cAo = qhV1, cDai = qhVn[ 1 ], cVang = vec3( 0.40, 0.285, 0.135 );
        float ax = abs( P.x ), tr = smoothstep( - 96.0, - 56.0, P.z ), fw = clamp( max( qhMm.x, qhMm.y ) * 0.7, 0.35, 9.0 ), yd = - 447.0 - ax * ax * 0.00074;
        float e = mix( length( P.xz + vec2( 0.0, 76.0 ) ) - 58.5, ax - ( P.y > - 380.0 ? 57.0 + 25.5 * clamp( ( - 104.0 - P.y ) / 276.0, 0.0, 1.0 ) : 82.5 - 0.13 * ( P.y + 380.0 ) ), tr ), kc = qhVa ? 1.0 : mix( 1.0, smoothstep( - 398.0, - 374.0, P.y ), tr ); // e > 0: áo khoác; kc: dưới −386 mm phía trước đã có nẹp thật của mô hình
        float d1 = ( - 104.0 - 1.9 * max( 46.0 - P.x, 0.0 ) - P.y ) * 0.466, d2 = ( - 104.0 - 1.9 * max( 46.0 + P.x, 0.0 ) - P.y ) * 0.466, dn = max( d1, d2 ); // cách mép cổ của vạt trên, vạt dưới
        if ( qhVa && e < 0.0 && dn < - 9.0 ) discard; // lòng cổ áo: lộ cổ thật
        #define QH_NG( a ) smoothstep( - fw, fw, a )
        #define QH_NC( a ) smoothstep( - 1.8, 1.8, a )
        vec4 nm = qhN4( P * 0.42 ); vec3 vA = cAo * ( 0.66 + 0.70 * qhNep ) * ( 0.86 + 0.28 * nm.b ), vD = cDai * ( 0.80 + 0.40 * nm.b );
        float g1 = QH_NG( d1 ), u = mix( d2, d1, g1 ), da = QH_NG( 20.0 - u ), ch = min( QH_NG( 2.2 - u ) + da * QH_NG( u - 17.4 ), 1.0 ), b = 1.0 - 0.55 * ( 1.0 - g1 ) * exp( min( d1, 0.0 ) / 4.5 );
        vec3 c = mix( mix( vA, vD, da ), cVang, ch ); float h = 1.4 * QH_NC( d1 ) + 0.8 * QH_NC( 20.0 - u ) + 5.0 * qhNep * smoothstep( 20.0, 44.0, u );
        float tg = QH_NG( - dn ); c = mix( c, vec3( 0.56, 0.545, 0.50 ), tg ); b = mix( b, 1.0 - 0.5 * exp( min( dn, 0.0 ) / 2.2 ), tg );
        float dl = QH_NG( yd - P.y ) * QH_NG( P.y + 561.0 ), pl = ( yd - P.y ) / 19.0 + 0.10 * sin( P.x * 0.035 ), f = 0.5 - 0.5 * cos( 6.2832 * pl ), re = pow( 0.5 + 0.5 * cos( 6.2832 * pl ), 14.0 ); b *= 1.0 - 0.5 * ( 1.0 - dl ) * exp( - max( max( P.y - yd, - 561.0 - P.y ), 0.0 ) / 6.0 );
        c = mix( c, cDai * ( 0.84 + 0.34 * f - 0.42 * re ) * ( 0.86 + 0.28 * nm.g ), dl ); h = mix( h, 4.4 + 1.5 * f, smoothstep( - 2.5, 2.5, yd - P.y ) * smoothstep( - 2.5, 2.5, P.y + 561.0 ) );
        float kh = QH_NG( e ) * kc, ne = kh * QH_NG( 12.0 - e ); b = mix( b * ( 1.0 - 0.6 * kc * exp( min( e, 0.0 ) / 7.0 ) ), 1.0 - 0.3 * exp( - max( e - 12.0, 0.0 ) / 4.0 ), kh );
        c = mix( mix( c, vA, kh ), cVang * ( 0.74 + 0.5 * nm.b ) * ( 1.0 - 0.35 * smoothstep( 1.1, 0.0, abs( e - 6.0 ) ) ), ne ); h = mix( h, 6.0 + 1.2 * QH_NC( 12.0 - e ) + 5.0 * qhNep * smoothstep( 12.0, 36.0, e ), smoothstep( - 3.0, 3.0, e ) * kc );
        float w = qhVa ? 1.0 : smoothstep( 0.10, 0.80, - vQhDa.x ); if ( ! qhVa && kc < 0.99 ) { vec3 t = diffuseColor.rgb; float sc = t.r + t.g + t.b, sa = 1.0 - min( t.r, min( t.g, t.b ) ) / max( max( t.r, max( t.g, t.b ) ), 1e-4 ); w *= mix( smoothstep( 0.16, 0.30, sc ) * smoothstep( 0.30, 0.20, sa ), 1.0, kc ); } // dưới ngực: đai, nẹp, áo thật còn nguyên → chỉ thay điểm ảnh râu bạc sót
        diffuseColor.rgb = mix( diffuseColor.rgb, c * clamp( b, 0.16, 1.0 ), w ); qhCao = qhVa ? h * 0.001 * ( 1.0 - smoothstep( 1.5, 6.0, fw ) ) : 0.0; ${rough ? 'roughnessFactor = mix( 0.84, 0.52, ne * w );' : ''}
      } else if ( abs( qhCo[ 38 ] - 3.0 ) < 0.5 && vQhDa.x < - 0.04 && P.y < - 60.0 ) { // áo cổ khoét (ông lão, bà cụ): ngực trần dệt mới, vải quanh mép cổ vẽ lại
        vec4 nm = qhN4( P * 0.42 ); float fw = clamp( max( qhMm.x, qhMm.y ) * 0.7, 0.35, 9.0 ), q9 = pow( abs( P.x ) / 93.0, 1.6 ), d = P.y - mix( qhCo[ 42 ] + qhCo[ 43 ] * q9, qhCo[ 40 ] + qhCo[ 41 ] * q9, smoothstep( - 130.0, - 40.0, P.z ) ) - 5.0 * ( nm.g - 0.5 ), da = smoothstep( - fw, fw, d ), w = qhVa ? 1.0 : smoothstep( 0.10, 0.80, - vQhDa.x ) * mix( 1.0, smoothstep( 0.6, 0.9, - vQhDa.x ), da ); // d > 0: trên mép áo (nguoi-may.js › mepCo)
        float ax = abs( P.x ), cx = ( P.y + 150.0 - 0.29 * ( ax - 15.0 ) ) / 6.5, xd = step( - 60.0, P.z ) * exp( - cx * cx ) * smoothstep( 10.0, 26.0, ax ) * ( 1.0 - smoothstep( 76.0, 96.0, ax ) ), ho = step( - 60.0, P.z ) * exp( - ( ax * ax + ( P.y + 149.0 ) * ( P.y + 149.0 ) ) / 170.0 ); // xương đòn, hõm ức
        vec3 cA = qhV1 * ( 0.80 + 0.36 * qhNep ) * ( 0.86 + 0.28 * nm.b ) * ( 1.0 - 0.34 * smoothstep( 1.6, 0.4, abs( d + 7.0 ) ) ), cD = qhDa.rgb * pow( qhDaCu.w * dot( vec3( qhDaCu.x, 1.0 - qhDaCu.x - qhDaCu.y, qhDaCu.y ), vec3( 0.2126, 0.7152, 0.0722 ) ), 0.72 ) * ( 0.90 + 0.14 * nm.b ) * ( 1.0 - 0.42 * exp( - max( d, 0.0 ) / 5.0 ) ) * ( 1.0 - 0.20 * smoothstep( 70.0, 46.0, length( P.xz + vec2( 0.0, 90.0 ) ) ) ) * ( 1.0 - 0.12 * ho );
        diffuseColor.rgb = mix( diffuseColor.rgb, mix( cA, cD, da ), w ); gQhSkin = mix( gQhSkin, da, w ); if ( ! qhVa ) normal = normalize( mix( normal, nonPerturbedNormal, w ) ); /* ảnh pháp tuyến dưới râu cũ có vết ô vuông */ qhCao = ( ( 0.0032 * xd - 0.0034 * ho ) * da + 0.0014 * smoothstep( 1.8, - 1.8, d ) + 0.004 * qhNep * smoothstep( 0.0, - 24.0, d ) ) * ( qhVa ? 1.0 - smoothstep( 1.5, 6.0, fw ) : 0.0 ) + 0.0003 * qhCo[ 39 ] * sin( P.x * 1.7 ) * sin( P.y * 1.7 ) * ( 1.0 - da ) * w * ( 1.0 - smoothstep( 0.45, 1.3, fw ) );
      } else if ( abs( qhCo[ 38 ] - 4.0 ) < 0.5 && vQhDa.x < - 0.04 && P.y < - 60.0 ) { // vết màu da vẽ lem trên vải (vai phu xe): khác sắc vải thì trả về màu vải, giữ hạt sáng tối của ảnh
        vec3 vv = qhV1, t = diffuseColor.rgb, lw = vec3( 0.2126, 0.7152, 0.0722 ); float v = smoothstep( 0.014, 0.045, length( t.rb / max( t.r + t.g + t.b, 1e-3 ) - vv.rb / ( vv.r + vv.g + vv.b ) ) ) * smoothstep( 0.04, 0.35, - vQhDa.x );
        diffuseColor.rgb = mix( t, vv * clamp( mix( 1.0, dot( t, lw ) / mix( dot( vv, lw ), 0.23, v ), 0.7 ), 0.6, 1.3 ), v );
      } else if ( vQhDa.x < - 0.25 || ( qhDa.w > 1.5 && vQhDa.x > 0.5 ) ) {
        if ( P.y < - 40.0 ) { // cổ áo: trên đường viền đã đo (32 phương vị quanh trục cổ, nội suy B-spline) là cổ mới, dưới là áo cũ
          float u = atan( P.x, P.z + 76.0 + max( 0.0, - 34.0 - P.y ) * 0.2 ) * 5.0929582 + 32.0, q = fract( u ), q2 = q * q, q3 = q2 * q; int k = int( floor( u ) );
          float d = P.y - ( qhCo[ ( k + 31 ) % 32 ] * ( 1.0 - 3.0 * q + 3.0 * q2 - q3 ) + qhCo[ k % 32 ] * ( 4.0 - 6.0 * q2 + 3.0 * q3 ) + qhCo[ ( k + 1 ) % 32 ] * ( 1.0 + 3.0 * q + 3.0 * q2 - 3.0 * q3 ) + qhCo[ ( k + 2 ) % 32 ] * q3 ) / 6.0;
          if ( d > ( vQhDa.x > 0.5 ? ( qhDa.w > 2.5 ? 0.6 : 4.0 ) : 0.0 ) || ( qhDa.w > 2.5 && vQhDa.x > 0.5 && abs( u - 32.0 ) > 9.9 && P.y > - 210.0 && length( P.xz + vec2( 0.0, 76.0 ) ) < 118.0 ) ) discard; // da gốc giữ lại: cổ mới phủ lên và tan dần (nguoi-da.js)
          if ( qhDa.w > 2.5 && d > - 7.0 ) { vec3 t = diffuseColor.rgb; float sc = t.r + t.g + t.b, mx = max( t.r, max( t.g, t.b ) ), sa = 1.0 - min( t.r, min( t.g, t.b ) ) / max( mx, 1e-4 ); if ( qhDaCu.z > 0.5 ? sc > 0.84 && sa < 0.36 : sc < 0.14 && sa < 0.62 ) qhLan = 1.0; } // tóc cũ lẫn trong dải nối → tô thành da
        }
        if ( vQhDa.x < 0.0 && qhCo[ 35 ] > 0.2 && vQhDa.z > 0.55 ) { diffuseColor.rgb = qhV1; if ( abs( qhDa.w - 2.0 ) < 0.5 ) gQhSkin = 1.0; } // miếng vá, lớp lót áo dưới tóc dài: màu vải quanh đó (ngực trần: màu da)
        else if ( qhVa ) { diffuseColor.rgb = qhV1 * ( 0.84 + 0.30 * qhNep ) * ( 0.94 + 0.12 * qhN4( P * 0.42 ).b ); qhCao = 0.0042 * qhNep; } // vải trơn dệt vào lỗ dưới tóc cũ
        else if ( vQhDa.x < 0.0 ) { // mép mũ (theo màu da cũ), vải sát tóc dài cũ (theo màu tóc cũ): xét trên ảnh đã làm mờ ~2 mm để mép liền nét
          vec3 dc = diffuseColor.rgb;
          #ifdef USE_MAP
            dc = vQhMau.r + vQhMau.g + vQhMau.b < 0.012 ? textureLod( map, vMapUv, qhMip ).rgb * diffuse : vQhMau.rgb * vQhMau.rgb * diffuse; // màu trước khi nhuộm áo
          #endif
          float sc = max( dc.r + dc.g + dc.b, 1e-3 ); vec2 e = dc.rb / sc - qhDaCu.xy; if ( P.y > - 40.0 && P.y < 160.0 && sc > qhDaCu.w * 0.5 && e.x > - max( 0.035, ( qhDaCu.x - 0.40 ) * 0.62 ) && e.x < 0.11 && e.y > - 0.07 && e.y < max( 0.035, ( 0.285 - qhDaCu.y ) * 0.55 ) ) discard;
          if ( qhCo[ 35 ] > 0.5 && ( abs( P.x ) > qhCo[ 36 ] || P.z < qhCo[ 37 ] ) ) { float sv = qhV0.r + qhV0.g + qhV0.b; vec2 ev = dc.rb / sc - qhV0.rb / sv; if ( dot( ev, ev ) > 0.02 || ( sc < sv * qhCo[ 39 ] && dot( ev, ev ) > 0.0015 ) ) diffuseColor.rgb = qhV1; } // vải dưới tóc cũ: điểm ảnh khác sắc vải (tóc, viền nhoè, bóng tóc nướng sẵn) → màu vải
          float mx = max( dc.r, max( dc.g, dc.b ) ), mn = min( dc.r, min( dc.g, dc.b ) ), sa = 1.0 - mn / max( mx, 1e-4 ); if ( qhDaCu.z > 0.5 ? sc > 0.84 && sa < 0.36 : qhDaCu.z < - 0.5 && sc < 0.16 && sa < 0.62 ) { if ( qhCo[ 35 ] < 0.5 ) discard; diffuseColor.rgb = qhV1; }
        }
      }
      ${rough ? 'if ( abs( qhCo[ 38 ] - 1.0 ) < 0.5 ) roughnessFactor = max( roughnessFactor, mix( 0.80, 0.50, smoothstep( 0.03, 0.10, diffuseColor.r - diffuseColor.b ) ) );' : ''} // áo dạ của master: ảnh gốc cho độ nhám 0,55 nên dưới nắng vải chàm bạc phếch như nhựa; nẹp vàng thì giữ bóng
      #endif
      ${rough ? `{ float q = smoothstep( 0.80, 0.97, vQhMau.w ) * step( 1.001, qhNv.y ); roughnessFactor = mix( roughnessFactor, max( roughnessFactor, min( roughnessFactor * qhNv.y, 0.88 ) ), q ); roughnessFactor = sqrt( sqrt( min( pow( roughnessFactor, 4.0 ) + gQhBien, 1.0 ) ) ); }` : ''} // vải nhám đúng loại (nguoi-nep.js › NHAM); nếp nhỏ hơn điểm ảnh thành độ nhám
      #ifdef QH_THAN
      vec2 qhCd = vec2( dFdx( qhCao ), dFdy( qhCao ) ); if ( dot( qhCd, qhCd ) > 0.0 ) { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float de = dot( sx, r1 ); normal = normalize( abs( de ) * normal - sign( de ) * ( qhCd.x * r1 + qhCd.y * r2 ) ); } // nếp, mép áo may nổi khối
      #endif
      if ( qhNv.w > 0.5 ) { vec3 V = normalize( vViewPosition ); float nv = dot( normal, V ), n0 = 0.60 * max( dot( nonPerturbedNormal, V ), 0.0 ) + 0.05; if ( nv < n0 ) normal = normalize( normal + V * ( n0 - nv ) ); } // nhìn xiên: sườn nếp quay lưng về máy quay bị nếp trước che, không bao giờ thấy. Để nguyên thì nó nhận trọn viền trời và phản chiếu → sọc trắng đen dọc mép tay áo
      #ifdef QH_THAN
      float k = min( max( vQhDa.x, 0.0 ) * qhDa.w, 1.0 ); if ( k > 0.0 && abs( qhDa.w - 2.2 ) < 0.1 ) { float sc = max( diffuseColor.r + diffuseColor.g + diffuseColor.b, 1e-3 ); k *= 1.0 - smoothstep( 0.045, 0.080, length( diffuseColor.rb / sc - qhDaCu.xy ) ); } /* npc_ba: vải be gần màu da, bảng nhãn nướng lẫn vài tam giác → chỉ nhuộm điểm ảnh đúng sắc da cũ */ bool qhChi = k > 0.0 && ( vQhDa.z < - 0.34 || abs( vQhDa.y ) > 0.62 ); if ( k > 0.0 && vQhDa.x < 0.97 && ( qhChi || abs( qhDa.w - 2.0 ) < 0.1 ) ) { float sc = max( diffuseColor.r + diffuseColor.g + diffuseColor.b, 1e-3 ); vec2 e = diffuseColor.rb / sc - qhDaCu.xy; float dt = dot( e, vec2( 0.789, - 0.614 ) ), dv = abs( dot( e, vec2( 0.614, 0.789 ) ) ), dr = smoothstep( 0.85, 0.88, vQhDa.x ) * 0.06; k = min( k * 1.15, 1.0 ) * ( 1.0 - smoothstep( 0.05 + dr, 0.085 + dr, dv ) ) * smoothstep( - 0.105 - dr * 1.4, - 0.065 - dr * 1.1, dt ) * ( 1.0 - smoothstep( 0.30 + dr, 0.38 + dr, dt ) ); /* dr: nằm trọn trong mảng da thì nới, bóng sáng nhạt màu trên bắp tay vẫn là da */ k = max( k, smoothstep( 0.42, 0.20, sc / qhDaCu.w ) * smoothstep( 0.80, 0.87, vQhDa.x ) ); } /* cẳng tay, chân: mép tay áo, ống quần giữ nguyên */ float qhPh = 0.0; if ( qhDa.w > 2.5 && k > 0.0 && vQhDa.z > - 0.386 ) { qhPh = 0.72 * smoothstep( - 0.386, - 0.32, vQhDa.z ); vec3 t = diffuseColor.rgb; float sc = max( t.r + t.g + t.b, 1e-3 ); vec2 e = t.rb / sc - vec2( 0.47, 0.225 ); float dv = abs( dot( e, vec2( 0.614, 0.789 ) ) ), dt = dot( e, vec2( 0.789, - 0.614 ) ); k *= max( qhLan, ( 1.0 - smoothstep( 0.028, 0.05, dv ) ) * smoothstep( - 0.125, - 0.085, dt ) * ( 1.0 - smoothstep( 0.17, 0.24, dt ) ) * smoothstep( 0.08, 0.18, sc / qhDaCu.w ) ); /* da người nằm quanh một đường thẳng trong mặt phẳng (đỏ, lam) */ if ( qhLan > 0.5 ) diffuseColor.rgb = vec3( qhDaCu.w * 0.25 ); } /* dải da sát áo: chỉ nhuộm điểm ảnh màu da, vải giữ nguyên */ if ( k > 0.0 ) { float qhTl = qhChi ? mix( 1.0, qhVn[ 2 ].x, max( smoothstep( 0.62, 1.4, abs( vQhDa.y ) ), 1.0 - smoothstep( - 0.90, - 0.70, vQhDa.z ) ) ) : 1.0; /* bốn mô hình có ảnh tay tối hay sáng hơn mặt tới hai lần: bù theo số đo (NHAN.tl), tăng dần từ vai xuống */ diffuseColor.rgb = mix( diffuseColor.rgb, qhDa.rgb * qhTl * pow( max( mix( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ), qhDaCu.w * 0.335, qhPh ), abs( qhDa.w - 2.0 ) < 0.5 ? qhDaCu.w * 0.2 : ( qhChi ? qhDaCu.w * 0.13 : 1e-4 ) ), 0.72 ), k ); /* qhPh: da trong cổ áo chữ V kéo về độ sáng của mặt (ảnh gốc nướng sẵn bóng cằm, nam chính còn 0,44); 0,335 = độ sáng / tổng ba kênh của da */ /* ngực trần: da từng nằm khuất dưới râu cũ có ảnh màu đen → không tối hơn 60 % da thường */ gQhSkin = max( gQhSkin, k ); } // tay, ngực: giữ nếp sáng tối của ảnh cũ, sắc da theo mặt mới
      #endif
    }
    #endif
    #ifdef QH_DETAIL
    {
      vec4 qhF = qhU[${I.fx}], qhA = qhN4( qhWp * 0.31 ), qhC = qhN4( qhWp * vec3( 1.9, 0.75, 1.9 ) + 7.3 ); // hai lần đọc này nuôi mọi vệt loang bên dưới
      float qhNear = 1.0 - smoothstep( 12.0, 62.0, qhD ), qhUp = smoothstep( 0.62, 0.90, qhNw.y ), qhWall = 1.0 - smoothstep( 0.30, 0.68, abs( qhNw.y ) );
      // loang màu diện rộng
      float qhM = qhA.r * 0.6 + qhC.r * 0.4 - 0.5;
      diffuseColor.rgb *= 1.0 + qhM * qhU[${I.surf}].z * ( 1.0 - smoothstep( 120.0, 420.0, qhD ) );
      ${rough ? `roughnessFactor = clamp( roughnessFactor + qhM * 0.88 * qhU[${I.surf}].z, 0.04, 1.0 );` : ''}
      gQhGr = qhGreenK( diffuseColor.rgb );
      #if defined( QH_THAM )
        diffuseColor.rgb = qhTham( gThamC, qhWp, qhD ); gQhGr = smoothstep( 0.86, 0.94, qhNw.y );
      #elif defined( QH_BON )
        diffuseColor.rgb = qhHoa( diffuseColor.rgb, qhWp, qhD ); gQhGr = 0.0; ${rough ? 'roughnessFactor = 0.92;' : ''}
      #elif defined( QH_LUONG )
      { // luống rau sau nhà: hàng cây cách 0,72 m trên đất xới; cỏ Thảo mọc đúng theo hàng thành rau thật ở gần
        vec2 q = vQhLoc.xz; float hg = abs( fract( q.x / 0.72 ) - 0.5 ) * 2.0, pl = smoothstep( 0.40, 0.68, hg + ( qhC.b - 0.5 ) * 0.7 ); vec4 lo = qhN4( vec3( q.x * 2.6, 3.0, q.y * 2.6 ) ), gi = qhN4( floor( qhWp * 0.09 ) + 5.0 );
        vec3 dat = vec3( 0.135, 0.094, 0.060 ) * ( 0.62 + 0.76 * qhC.b ), la = mix( vec3( 0.050, 0.100, 0.026 ), mix( vec3( 0.130, 0.170, 0.050 ), vec3( 0.090, 0.120, 0.075 ), step( 0.55, gi.r ) ), lo.b );
        diffuseColor.rgb = mix( dat, la * ( 0.80 + 0.45 * qhA.b ), pl * 0.92 ); gQhGr = pl * 0.8 * smoothstep( 0.86, 0.94, qhNw.y );
      }
      #elif defined( QH_GIAU )
        diffuseColor.rgb = vec3( 0.040, 0.082, 0.024 ) * ( 0.45 + 1.15 * mix( qhN4( qhWp * 9.0 ).b, qhC.b, smoothstep( 10.0, 45.0, qhD ) ) ) * ( 0.82 + 0.36 * qhA.g ); gQhGr = 0.0;
      #elif defined( QH_THAMX )
        if ( gQhTm > 1.5 ) { diffuseColor.rgb = qhHoa( diffuseColor.rgb, qhWp, qhD ); gQhGr = 0.0; }
        else if ( gQhTm > 0.5 ) { diffuseColor.rgb = qhTham( diffuseColor.rgb, qhWp, qhD ); gQhGr = 0.0; }
        else { gQhGr *= smoothstep( 0.86, 0.94, qhNw.y ); diffuseColor.rgb = qhGreen( diffuseColor.rgb, gQhGr, clamp( qhU[${I.surf}].w + ( qhA.g - 0.5 ) * 0.7, 0.0, 1.0 ) ); }
      #elif defined( QH_OWN )
        gQhGr *= smoothstep( 0.55, 0.72, qhDoc ); gQhHo = smoothstep( 6.0, 30.0, max( max( abs( qhWp.x ), abs( qhWp.z ) ), ( abs( qhWp.x ) + abs( qhWp.z ) ) * 0.70710678 ) - 2130.0 );
        { float gk = qhGreenK( diffuseColor.rgb ); diffuseColor.rgb = qhGreen( diffuseColor.rgb, gk, clamp( qhU[${I.surf}].w + ( qhA.g - 0.5 ) * 0.7, 0.0, 1.0 ) );
          gk *= smoothstep( 14.0, 48.0, qhD ) * smoothstep( 0.80, 0.94, qhDoc ) * 0.88; if ( gk > 0.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, qhTham( vec3( 0.100, 0.130, 0.045 ), qhWp, qhD ), gk ); } // sân cỏ trong thành: quá 15 m thì bỏ ảnh lát 3,2 m (nhìn từ trên thấy ô chấm đều)
      #else
        gQhGr *= smoothstep( 0.86, 0.94, qhNw.y );
        diffuseColor.rgb = qhGreen( diffuseColor.rgb, gQhGr, clamp( qhU[${I.surf}].w + ( qhA.g - 0.5 ) * 0.7, 0.0, 1.0 ) );
      #endif
      // nổi khối theo chính ảnh màu: mạch tối lõm xuống
      vec2 qhDH = vec2( 0.0 );
${rough ? indoorSurface(I) + latSurface(I) : ''}      #ifdef QH_RELIEF
      if ( qhNear > 0.0 && qhF.x > 0.0 ) {
        float h0 = qhLumH( textureGrad( map, vMapUv, qhUa, qhUb ).rgb );
        qhDH = vec2( qhLumH( textureGrad( map, vMapUv + qhUa, qhUa, qhUb ).rgb ) - h0, qhLumH( textureGrad( map, vMapUv + qhUb, qhUa, qhUb ).rgb ) - h0 ) * qhF.x * qhNear;
      }
      #endif
      // thớ nhỏ: vật liệu trơn = vân kéo dọc; có ảnh = hạt mịn ở cự ly gần (ảnh 512 px phóng to không còn nhoè)
      #if !defined( QH_OWN ) && !defined( QH_VE )
      {
        #ifdef USE_MAP
          const vec3 S = vec3( 80.0 ); float gA = 0.0021 * ( 1.0 - smoothstep( 6.0, 20.0, qhD ) ) * step( 1e-5, qhF.y ), gK = 0.34 * ( 1.0 - smoothstep( 6.0, 20.0, qhD ) );
        #else
          const vec3 S = vec3( 40.0, 10.0, 40.0 ); float gA = qhF.y * qhNear, gK = 0.36 * qhNear;
        #endif
        if ( gA > 0.0 ) {
          vec3 q = ( vQhLoc - floor( vQhLoc * 0.015625 ) * 64.0 ) * S; float m0 = qhN4( q ).b;
          qhDH += vec2( qhN4( q + qhQa * S ).b - m0, qhN4( q + qhQb * S ).b - m0 ) * gA; diffuseColor.rgb *= 1.0 + ( m0 - 0.5 ) * gK;
          ${rough ? 'roughnessFactor = clamp( roughnessFactor + ( 0.5 - m0 ) * gK * 0.55, 0.04, 1.0 );' : ''}
        }
      }
      #endif
      #ifdef QH_OWN
      { // đồng cỏ quá tầm lá thật: bụi 1,8 m và 0,6 m lồi lõm, mảng 7 m và 30 m đậm úa xen nhau; tắt theo cỡ điểm ảnh trên đất
        float qhCoThat = qhU[${I.surf}].y; // 1: có thảm cỏ dựng hình (thao.js) · 0: mức thấp, điện thoại — mặt đất tự lo phần bụi cỏ ngay từ gần và không tối đi như đất dưới tán cỏ
        float co = qhGreenK( diffuseColor.rgb ) * smoothstep( mix( 3.0, 26.0, qhCoThat ), mix( 11.0, 62.0, qhCoThat ), qhD ) * smoothstep( 0.62, 0.80, qhDoc ) * gQhHo, duoi = smoothstep( 0.06, 0.26, gQhGr ) * gQhHo * ( 1.0 - smoothstep( 9.0, 30.0, qhD ) );
        diffuseColor.rgb *= 1.0 - 0.28 * duoi * qhCoThat; normal = normalize( mix( normal, normalize( vNormal ), 0.65 * duoi ) ); // đất dưới tán cỏ thật ở gần: khuất sáng, bớt nổi vân ảnh lát (trông như da thuộc)
        if ( co > 0.0 ) {
          float fp = max( length( qhPX ), length( qhPY ) ) * 0.6 + min( length( qhPX ), length( qhPY ) ) * 0.4, f1 = 1.0 - smoothstep( 0.40, 1.5, fp ), f2 = 1.0 - smoothstep( 0.13, 0.46, fp ), f3 = 1.0 - smoothstep( 1.6, 6.0, fp );
          vec4 t1 = qhN4( qhWp * vec3( 0.55, 0.25, 0.55 ) + 2.3 ), t2 = qhN4( qhWp * 1.7 + 5.9 ), t3 = qhN4( qhWp * vec3( 0.14, 0.05, 0.14 ) + 8.1 ), t4 = qhN4( qhWp * vec3( 0.033, 0.01, 0.033 ) + 3.7 );
          float b1 = ( t1.b * 0.65 + t1.r * 0.35 - 0.5 ) * f1, b2 = ( t2.b - 0.5 ) * f2, h = b1 * 0.42 + b2 * 0.16; qhDH += vec2( dFdx( h ), dFdy( h ) ) * co;
          float sac = ( t4.r - 0.5 ) * 0.9 + ( t3.g - 0.5 ) * 0.8 * f3; vec3 g = diffuseColor.rgb * ( 1.0 + b1 * 0.95 + b2 * 0.75 + ( t3.b - 0.5 ) * 0.40 * f3 + ( t4.b - 0.5 ) * 0.34 ) * mix( vec3( 1.0 ), sac > 0.0 ? vec3( 1.28, 1.05, 0.78 ) : vec3( 0.78, 0.94, 0.90 ), min( abs( sac ) * 1.7, 1.0 ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, max( g, vec3( 0.004 ) ), co );
        }
      }
      #endif
      #if ( defined( QH_ROCK ) && !defined( USE_NORMALMAP ) ) || defined( QH_OWN )
      { // đá: thớ lớp, khe nứt, địa y; địa hình thì chỉ ở vách dốc
        #ifdef QH_OWN
        float rk = ( 1.0 - smoothstep( 0.58, 0.76, qhDoc + ( qhC.g - 0.5 ) * 0.16 ) ) * ( 1.0 - smoothstep( 190.0, 480.0, qhD ) ) * gDaLo;
        if ( rk > 0.0 ) {
          vec3 pX = qhPX * qhV3, pY = qhPY * qhV3; float lx = length( pX ), ly = length( pY ), fp = max( lx, ly ) * 0.65 + min( lx, ly ) * 0.35;
          vec4 w = qhN4( qhWp * 0.085 + 2.0 ), v = qhN4( qhWp * 0.41 + 6.0 ), m = qhN4( qhWp * vec3( 0.052, 0.085, 0.052 ) + 4.0 ), t = qhN4( qhWp * 1.7 + 5.9 );
          float n = 1.0 - smoothstep( 0.10, 0.46, fp ), n2 = 1.0 - smoothstep( 0.028, 0.095, fp ), n3 = 1.0 - smoothstep( 0.009, 0.030, fp );
          float lo = smoothstep( 0.40, 0.68, m.b * 0.60 + m.r * 0.40 + ( 0.60 - qhDoc ) * 0.95 ), dat = mix( 0.42, - 0.24, lo ) + ( v.r - 0.5 ) * 0.46 + ( t.b - 0.5 ) * 0.26; // mức đất phủ (m): đá lộ từng mảng 10–20 m, càng dốc càng nhiều
          float g1 = 0.0, g2 = 0.0; vec2 e2 = vec2( 0.0 ); if ( n2 > 0.0 ) { vec3 b = qhWp * 12.0; float e = qhN4( b ).b; g1 = ( e - 0.5 ) * n2; e2 = vec2( qhN4( b + pX * 12.0 ).b, qhN4( b + pY * 12.0 ).b ) - e; }
          vec4 k0 = vec4( 0.0, 0.5, 1.0, 0.5 ); float phu = 1.0 - lo;
          if ( n > 0.0 ) {
            k0 = qhKhoi( qhWp, w, v ); phu = mix( phu, smoothstep( - 0.04, 0.05, dat - k0.x + g1 * 0.10 ), n );
            qhDH += ( vec2( max( qhKhoi( qhWp + pX, w, v ).x, dat ), max( qhKhoi( qhWp + pY, w, v ).x, dat ) ) - max( k0.x, dat ) ) * n * rk;
          }
          if ( n2 > 0.0 ) qhDH += e2 * mix( 0.026, 0.050, phu ) * n2 * rk;
          if ( n3 > 0.0 ) { vec3 a = qhWp * 47.0; float e = qhN4( a ).b; g2 = ( e - 0.5 ) * n3; qhDH += ( vec2( qhN4( a + pX * 47.0 ).b, qhN4( a + pY * 47.0 ).b ) - e ) * 0.009 * n3 * rk; }
          float tang = qhN4( vec3( qhWp.x * 0.05, qhWp.y * 1.5 + w.r * 3.0 + qhWp.x * 0.07, qhWp.z * 0.05 ) ).g; // vân lớp mỏng trong đá
          vec3 da = mix( vec3( 0.150, 0.140, 0.124 ), vec3( 0.205, 0.168, 0.118 ), qhA.b ) * ( 0.70 + 0.34 * tang + 0.36 * ( k0.y - 0.5 ) * n + 0.55 * g1 + 0.5 * g2 ) * mix( 1.0, mix( 0.40, 1.0, k0.z ) * mix( 0.52, 1.06, smoothstep( 0.0, 0.34, k0.w ) ), n );
          da = mix( da, vec3( 0.100, 0.112, 0.060 ), smoothstep( 0.52, 0.76, qhA.a * 0.5 + qhC.b * 0.5 ) * 0.42 ); // địa y
          float xanh = smoothstep( 0.42, 0.56, qhC.g * 0.55 + m.g * 0.45 + ( t.b - 0.5 ) * 0.55 * n + g1 * 0.5 ); vec3 cd = mix( vec3( 0.122, 0.100, 0.066 ), vec3( 0.086, 0.112, 0.036 ), xanh ) * ( 1.0 + ( t.b - 0.5 ) * 0.9 + g1 * 0.8 + g2 * 0.5 );
          diffuseColor.rgb = mix( diffuseColor.rgb, max( mix( da, cd, phu ), vec3( 0.006 ) ), rk * 0.94 );
          ${rough ? 'roughnessFactor = mix( roughnessFactor, 0.92, rk );' : ''}
        }
        #else
        float rk = 1.0 - smoothstep( 190.0, 480.0, qhD );
        if ( rk > 0.0 ) {
          vec3 r0 = qhRock( qhWp, qhPX * qhV3, qhPY * qhV3 ); float h0 = r0.x; qhDH += r0.yz * rk;
          float l = max( dot( diffuseColor.rgb, vec3( 0.30, 0.59, 0.11 ) ), 0.07 ); vec3 st = mix( vec3( 0.86, 0.94, 1.06 ), vec3( 1.13, 1.0, 0.80 ), qhA.b ) * l;
          diffuseColor.rgb = mix( diffuseColor.rgb, st * ( 0.50 + 1.0 * h0 ), rk * 0.88 );
          float li = smoothstep( 0.55, 0.78, qhA.a * 0.5 + qhC.b * 0.5 ) * smoothstep( 0.0, 0.7, qhNw.y ), gr = smoothstep( 0.80, 0.94, qhNw.y + ( h0 - 0.5 ) * 0.5 );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.115, 0.125, 0.070 ), rk * clamp( li * 0.6 + gr * 0.55, 0.0, 0.8 ) );
          ${rough ? 'roughnessFactor = mix( roughnessFactor, 0.90, rk );' : ''}
        }
        #endif
      }
      #endif
      #if defined( QH_OWN ) || defined( QH_ROCK )
      { // vách núi ngoài 250 m: rãnh nước xói dọc, tầng đá ngang, khối lớn 90 m — trước đây chỉ còn một mảng nâu trơn lộ ô ảnh lặp
        #ifdef QH_OWN
          float rx = ( 1.0 - smoothstep( 0.56, 0.77, qhDoc ) ) * smoothstep( 110.0, 400.0, qhD );
        #else
          float rx = smoothstep( 110.0, 400.0, qhD );
        #endif
        if ( rx > 0.0 ) {
          vec4 k0 = qhN4( qhWp * vec3( 0.011, 0.0034, 0.011 ) ), k1 = qhN4( qhWp * vec3( 0.036, 0.0085, 0.036 ) + k0.r * 0.8 ), tg = qhN4( vec3( qhWp.x * 0.004, qhWp.y * 0.046 + k0.g * 1.7, qhWp.z * 0.004 ) ), k2 = qhN4( qhWp * vec3( 0.13, 0.034, 0.13 ) );
          float fp = max( length( qhPX ), length( qhPY ) ), gf = 1.0 - smoothstep( 0.7, 2.4, fp ), g0 = smoothstep( 0.0, 0.46, k0.a ), g1 = mix( 0.62, smoothstep( 0.0, 0.42, k1.a ), 1.0 - smoothstep( 2.6, 9.0, fp ) ), g2 = mix( 0.62, smoothstep( 0.0, 0.5, k2.a ), gf ), hh = g0 * 24.0 + g1 * 8.0 + tg.g * 4.0 + g2 * 1.4 * gf;
          qhDH += vec2( dFdx( hh ), dFdy( hh ) ) * rx;
          vec3 da = mix( vec3( 0.150, 0.150, 0.146 ), vec3( 0.225, 0.190, 0.146 ), k0.b ) * ( 0.26 + 0.50 * g0 * g1 + 0.36 * tg.g + 0.22 * g2 );
          float co = smoothstep( 0.50, 0.70, tg.r * 0.55 + k1.b * 0.55 ) * smoothstep( 0.22, 0.60, qhNw.y ); da = mix( da, vec3( 0.075, 0.098, 0.042 ), co * 0.75 ); // cỏ bám bậc đá
          diffuseColor.rgb = mix( diffuseColor.rgb, da, rx * 0.92 );
        }
        #ifdef QH_ROCK
          diffuseColor.rgb = mix( diffuseColor.rgb * gQhDaM, gQhChan.rgb, gQhChan.a );
        #endif
      }
      #endif
      normal = qhPerturb( qhPX, qhPY, normal, qhDH, 0.85 );
      // bẩn: bùn chân tường, vệt nước, rêu (chỉ ngoài trời, nơi trường thế giới đã có dữ liệu)
      float qhOut = qhU[${I.light}].w * qhF.z * ( 1.0 - smoothstep( 160.0, 320.0, qhD ) ), hg = qhWp.y - gQhG;
      {
        float n2 = qhNoise3( vec3( qhWp.x * 3.4, qhWp.y * 0.24, qhWp.z * 3.4 ) + 5.1 ), mud = qhWall * exp( - max( hg - qhC.g * 0.5, 0.0 ) * 2.6 ) * step( -0.8, hg ), run = qhWall * smoothstep( 0.52, 0.86, n2 ) * smoothstep( 0.2, 1.4, hg );
        #ifdef QH_XA
          run *= 0.3;
        #endif
        vec3 g0 = diffuseColor.rgb;
        diffuseColor.rgb = mix( g0, g0 * vec3( 0.325, 0.292, 0.247 ) + vec3( 0.037, 0.030, 0.021 ), clamp( mud * 0.62, 0.0, 1.0 ) * qhOut ) * ( 1.0 - run * 0.24 * qhOut );
        #ifndef QH_OWN
          float gx = max( g0.r, max( g0.g, g0.b ) ), gs = ( gx - min( g0.r, min( g0.g, g0.b ) ) ) / max( gx, 1e-3 ), grey = ( 1.0 - smoothstep( 0.22, 0.46, gs ) ) * ( 1.0 - smoothstep( 0.42, 0.62, gx ) );
          float mo = smoothstep( 0.52, 0.72, qhC.b * 0.6 + qhA.a * 0.4 ) * ( qhUp * 0.55 + qhWall * exp( - max( hg, 0.0 ) * 1.1 ) ) * grey * ( 1.0 - 0.65 * smoothstep( 0.15, 0.7, gQhB ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.080, 0.098, 0.034 ) * ( 0.7 + qhC.g * 0.6 ), clamp( mo * 0.75, 0.0, 1.0 ) * qhOut );
        #endif
      }
      // ẩm ướt: mặt ngửa ngoài trời thấm tối, trũng đọng nước phẳng lì; sàn đá trong điện là gạch mài dầu trẩu (kim gạch) nên soi đèn
      ${rough ? /* glsl */`
      #ifndef QH_VE
        totalEmissiveRadiance *= 0.50 + 0.66 * saturate( dot( normal, normalize( vViewPosition ) ) ); // giấy, lụa phát sáng: tối dần ra rìa nên thấy khối
      #endif
      #ifdef QH_SSR
        { float md = qhU[${I.amb}].w * qhUp; roughnessFactor = mix( roughnessFactor, clamp( 0.20 + ( qhA.b * 0.5 + qhC.b * 0.5 ) * 0.22 + ( 1.0 - smoothstep( 0.10, 0.24, dot( diffuseColor.rgb, vec3( 0.34 ) ) ) ) * 0.05, 0.12, 0.48 ), md ); diffuseColor.rgb *= 1.0 - 0.30 * md; }
      #endif
      float qhWet = qhF.w * qhUp * smoothstep( 0.18, 0.55, gQhV ) * qhU[${I.light}].w * ( 1.0 - smoothstep( 90.0, 260.0, qhD ) );
      {
        float pd = smoothstep( 0.55, 0.67, qhA.a * 0.62 + qhC.a * 0.26 + ( 0.5 - min( roughnessFactor, 1.0 ) ) * 0.10 + 0.06 ) * smoothstep( 0.93, 0.985, qhNw.y );
        // đất, cỏ, gỗ mộc là mặt XỐP: nước ngấm vào, chỉ sẫm đi chứ không thành gương (trước 23/12 trăng soi vườn rau trắng như sương giá)
        float xM = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ), xop = smoothstep( 0.20, 0.42, ( xM - min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ) ) / max( xM, 1e-3 ) );
        #ifdef QH_OWN
          xop = max( xop, gQhGr );
        #endif
        pd *= 1.0 - xop;
        diffuseColor.rgb *= mix( 1.0, mix( mix( 0.68, 0.50, pd ), 0.76, xop ), qhWet );
        roughnessFactor = mix( roughnessFactor, mix( mix( min( roughnessFactor, 0.42 ), 0.055, pd ), max( roughnessFactor * 0.9, 0.80 ), xop ), qhWet );
        normal = normalize( mix( normal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz, pd * qhWet * 0.94 ) );
      }` : ''}
    }
    #endif
  }
}
#endif
`;

/** Cuối shader: đang chụp mặt đất cho cỏ (thao.js) thì ghi màu nền gói 21 bit · mức xanh · cao độ · độ hoang. Không `discard`: trần cao cắt bằng mặt phẳng gần. */
export const capture = (I) => /* glsl */`
#if defined( QH_DETAIL ) && defined( USE_FOG )
if ( qhU[${I.cap}].x > 0.5 ) {
  vec3 w = cameraPosition - vViewPosition * mat3( viewMatrix ), c = floor( sqrt( clamp( diffuseColor.rgb, 0.0, 1.0 ) ) * 127.0 + 0.5 );
  #ifdef QH_OWN
    float g = gQhGr * smoothstep( 0.08, 0.45, w.y - qhU[${I.cap}].w ), k = smoothstep( qhU[${I.cap}].z - 20.0, qhU[${I.cap}].z + 60.0, max( max( abs( w.x ), abs( w.z ) ), ( abs( w.x ) + abs( w.z ) ) * 0.70710678 ) );
  #else
    float g = gQhGr, k = 0.22;
  #endif
  gl_FragColor = vec4( c.r * 16384.0 + c.g * 128.0 + c.b, g, w.y, k );
}
#endif
`;

/** Phản chiếu dò theo màn hình khung trước: màu nửa phân giải có mip (qhPrev), độ sâu tuyến tính (qhZ). Trả rgb + độ tin. */
export const ssr = (I) => /* glsl */`
#ifdef QH_SSR
uniform highp sampler2D qhPrev, qhZ;
vec4 qhSSR( vec3 w, vec3 r, float rough ) {
  mat4 M = mat4( qhU[${I.vp}], qhU[${I.vp + 1}], qhU[${I.vp + 2}], qhU[${I.vp + 3}] );
  vec4 a = M * vec4( w + gQhN * 0.03, 1.0 ), d = M * vec4( r, 0.0 ); if ( a.w < 0.2 ) return vec4( 0.0 );
  float L = qhU[${I.ssr}].y; if ( d.w < 0.0 ) L = min( L, ( a.w - 0.25 ) / - d.w );
  vec4 b = a + d * L; float ka = 1.0 / a.w, kb = 1.0 / b.w; vec2 pa = a.xy * ka, dp = b.xy * kb - pa;
  vec2 q = abs( dp ) + 1e-6, t2 = ( 1.0 - sign( dp ) * pa ) / q; float tm = min( 1.0, min( t2.x, t2.y ) ); if ( tm <= 0.0 ) return vec4( 0.0 );
  float s0 = 0.0, z0 = a.w; const int N = 42; vec2 hit = vec2( -2.0 ), pm = hit; float zh = 0.0, em = 1e9, zm = 0.0;
  for ( int i = 0; i < N; i ++ ) {
    float s = float( i + 1 ) / float( N ); s = tm * s * mix( s, 1.0, 0.45 ); // bước ĐỀU, không lệch ngẫu nhiên từng điểm ảnh: game không khử răng cưa theo thời gian nên độ lệch hiện nguyên thành vân ô bàn cờ quanh mọi bóng soi trên mặt hồ (đo 24/12: chấm lẻ 0,62 → 0,40 %)
    vec2 p = pa + dp * s; float z = 1.0 / ( ka + ( kb - ka ) * s ), e = z - textureLod( qhZ, p * 0.5 + 0.5, 0.0 ).r;
    if ( e > 0.0 && e < max( 0.45 + z * 0.012, abs( z - z0 ) * 1.35 ) ) {
      float lo = s0, hi = s; for ( int k = 0; k < 5; k ++ ) { float m = ( lo + hi ) * 0.5; if ( 1.0 / ( ka + ( kb - ka ) * m ) > textureLod( qhZ, ( pa + dp * m ) * 0.5 + 0.5, 0.0 ).r ) hi = m; else lo = m; }
      hit = pa + dp * hi; zh = 1.0 / ( ka + ( kb - ka ) * hi ); break;
    }
    if ( e > 0.0 && e < em ) { em = e; pm = p; zm = z; }
    s0 = s; z0 = z;
  }
  float k = 1.0;
  if ( hit.x < -1.5 && em < 1.2 + zm * 0.12 ) { hit = pm; zh = zm; } // vật mảnh (vòng hào quang, cột) che đúng lúc tia chạm tường → tia «trượt» lấy nhầm màu đèn, thành chấm lấm tấm: dùng điểm gần nhất tia từng đi sau
  if ( hit.x < -1.5 ) { // không trúng gì: nếu tia bay lên trời trong khung hình thì lấy luôn trời + mây + núi ở đó
    if ( d.w < 0.02 ) return vec4( 0.0 ); hit = d.xy / d.w; if ( max( abs( hit.x ), abs( hit.y ) ) > 0.99 || textureLod( qhZ, hit * 0.5 + 0.5, 0.0 ).r < 1300.0 ) return vec4( 0.0 ); zh = 3000.0;
  }
  vec2 uv = hit * 0.5 + 0.5, e = smoothstep( vec2( 0.0 ), vec2( 0.07, 0.10 ), uv ) * smoothstep( vec2( 0.0 ), vec2( 0.07, 0.10 ), 1.0 - uv );
  float lod = clamp( log2( 1.0 + rough * rough * 620.0 * min( abs( zh - a.w ), 60.0 ) / max( zh, 1.0 ) ), 0.0, 5.0 ); // bán kính nón phản chiếu tính bằng điểm ảnh nửa phân giải: cự ly × α ÷ độ sâu × tiêu cự (~540 px)
  return vec4( min( textureLod( qhPrev, uv, lod ).rgb, vec3( 30.0 ) ), e.x * e.y * k );
}
#endif
`;

/** Bóng nắng mềm dần: dò vật che rồi mới chọn cỡ vệt mờ. Thay lời gọi getShadow của đèn hướng. Mỗi máy chỉ mang MỘT cách tính (chunks.js › shadowMode). */
export const shadow = (I, soft) => /* glsl */`
#if defined( USE_SHADOWMAP ) && defined( QH ) && ( NUM_DIR_LIGHT_SHADOWS > 0 )
float qhShadow( sampler2D m, vec2 sz, float ity, float bias, float rad, vec4 sc ) {
${soft ? /* glsl */`  float R = 1.0; vec4 S = qhU[${I.sh}]; vec3 p = sc.xyz / sc.w; p.z += bias;
  if ( p.x > 0.002 && p.y > 0.002 && p.x < 0.998 && p.y < 0.998 && p.z < 1.0 ) {
    float a = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853, bs = 0.0, bn = 0.0; vec2 v = vec2( cos( a ), sin( a ) ), v0 = v; const mat2 G = mat2( -0.737369, 0.675490, -0.675490, -0.737369 );
    for ( int i = 0; i < 8; i ++ ) { float d = unpackRGBAToDepth( textureLod( m, p.xy + v * sqrt( float( i ) * 0.125 ) * S.y, 0.0 ) ); /* mẫu đầu nằm đúng tâm: trước 24/12 bỏ sót tâm, bóng cẳng chân, cành cây lấm tấm hạt trắng */ if ( d < p.z ) { bs += d; bn += 1.0; } v = G * v; }
    if ( bn > 0.5 ) {
      float pen = clamp( ( p.z - bs / bn ) * S.z, S.w, S.y ), s = 0.0; v = v0;
      for ( int i = 0; i < 14; i ++ ) { s += step( p.z, unpackRGBAToDepth( textureLod( m, p.xy + v * sqrt( ( float( i ) + 0.5 ) / 14.0 ) * pen, 0.0 ) ) ); v = G * v; }
      R = mix( 1.0, s / 14.0, ity );
    }
  }
  return R;` : '  return getShadow( m, sz, ity, bias, rad, sc );'}
}
#endif
`;
