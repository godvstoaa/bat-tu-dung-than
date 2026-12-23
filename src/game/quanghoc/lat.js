// ============================================================================
//  QUANG HỌC › LÁT ĐÁ PHIẾN — tính theo mét trong hệ toạ độ của chính vật, nét ở mọi cự ly
//
//  Trước: sân, bậc, nền điện dùng ảnh 256 px cho mỗi ô 10 m (4 cm một điểm ảnh) → mạch đá nhoè; sân đảo trời là một màu phẳng.
//  Nay mỗi phiến có sắc, độ nghiêng, độ nhám riêng; mạch 9 mm có gờ vát, góc sứt, vết đục, vân đá. Ảnh cũ chỉ còn cho màu trung bình.
//    QH_LAT       sàn: phiến 1,24 × 0,62 m so le (trong nhà: gạch vuông 0,8 m) · mặt đứng: đá xây 0,92 × 0,40 m
//    QH_LAT_BAND  thêm dải đá sẫm chia ô 9,92 m, nút hình thoi ở chỗ giao (sân lớn của đảo trời, Cửu Trùng)
//    QH_LAT_PHO   sân và quảng trường trong phố (citydress3d.js): giá trị = màu đá gốc, thêm loang, bụi, rêu · QH_LAT_GACH: gạch xanh đan chiếu
// ============================================================================
export const LAT_NAME = /^dao_vua_san$/; // tên vật liệu trong GLB: lối đi đảo trời (phần cỏ cùng vật liệu được chừa theo mức xanh)

export const latSurface = (I) => /* glsl */`
      #ifdef QH_LAT
      #ifndef QH_VE
        #define QH_VE
      #endif
      {
        vec3 oN = cross( qhQa, qhQb ), aN = abs( oN ); bool mY = aN.y >= max( aN.x, aN.z ), mX = aN.x > aN.z; float fl = step( 0.70, abs( qhNw.y ) ), nha = qhU[${I.amb}].w * fl, nr = 1.0 - smoothstep( 7.0, 24.0, qhD ), far = smoothstep( 35.0, 130.0, qhD );
        vec2 g = mY ? vQhLoc.xz : vec2( mX ? vQhLoc.z : vQhLoc.x, vQhLoc.y ), SZ = fl > 0.5 ? mix( vec2( 1.24, 0.62 ), vec2( 0.80 ), nha ) : vec2( 0.92, 0.40 );
        // vết chân điểm ảnh theo TỪNG trục: nhìn xiên thì mạch ngang bị nén, hẹp hơn điểm ảnh thì nhạt dần chứ không đứt nét
        vec2 ga = mY ? qhQa.xz : vec2( mX ? qhQa.z : qhQa.x, qhQa.y ), gb = mY ? qhQb.xz : vec2( mX ? qhQb.z : qhQb.x, qhQb.y ), w2 = ( abs( ga ) + abs( gb ) ) * 0.6 + 0.0012, cv = clamp( 0.014 / w2, 0.0, 1.0 ); float w = max( w2.x, w2.y );
        #ifdef QH_LAT_GACH // sân nhà: gạch xanh 30 × 15 cm, hai viên một ô, ô kề nhau quay vuông góc (tịch văn — kiểu đan chiếu)
          SZ = vec2( 0.30, 0.15 ); vec2 ck = floor( g / 0.30 ), f = g - ck * 0.30; float dn = mod( ck.x + ck.y, 2.0 ); if ( dn > 0.5 ) { f = f.yx; ga = ga.yx; gb = gb.yx; w2 = w2.yx; cv = cv.yx; }
          float vi = step( 0.15, f.y ); f.y -= vi * 0.15; vec2 id = vec2( ck.x * 2.0 + vi, ck.y + 0.5 * dn );
          // hàng viền: gạch đặt dọc theo mép sân; vMep = khoảng cách (m) tới bốn cạnh, tuyến tính nên nội suy đúng tuyệt đối
          vec4 mA = dFdx( vMep ), mB = dFdy( vMep ); float mx = min( vMep.x, vMep.z ), my = min( vMep.y, vMep.w ), mp = min( mx, my );
          if ( mp < 0.15 ) { bool ngg = mx <= my; float al = ngg ? vMep.y : vMep.x; vec2 eA = ngg ? ( vMep.x < vMep.z ? vec2( mA.x, mB.x ) : vec2( mA.z, mB.z ) ) : ( vMep.y < vMep.w ? vec2( mA.y, mB.y ) : vec2( mA.w, mB.w ) ), lA = ngg ? vec2( mA.y, mB.y ) : vec2( mA.x, mB.x );
            ga = vec2( lA.x, eA.x ); gb = vec2( lA.y, eA.y ); w2 = ( abs( ga ) + abs( gb ) ) * 0.6 + 0.0012; cv = clamp( 0.014 / w2, 0.0, 1.0 ); id = vec2( floor( al / 0.30 ), ngg ? ( vMep.x < vMep.z ? 71.0 : 72.0 ) : ( vMep.y < vMep.w ? 73.0 : 74.0 ) ); f = vec2( fract( al / 0.30 ) * 0.30, mp ); }
          vec2 d2 = min( f, SZ - f );
        #else
          float ry = floor( g.y / SZ.y ); vec2 q = vec2( g.x / SZ.x + ( mod( ry, 2.0 ) * 0.5 + ( fract( sin( ry * 91.17 ) * 43758.5453 ) - 0.5 ) * 0.22 ) * ( 1.0 - nha ), g.y / SZ.y ), id = floor( q ), f = ( q - id ) * SZ, d2 = min( f, SZ - f );
        #endif
        float r1 = fract( sin( dot( id, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), r2 = fract( r1 * 57.31 ), r3 = fract( r1 * 113.7 );
        vec4 n1 = qhN4( vec3( g * 5.5, r1 * 40.0 ) ), n2 = qhN4( vec3( g * 1.7 + r1 * 17.0, r2 * 30.0 ) );
        vec2 e2 = d2 - smoothstep( 0.58, 0.82, n1.b ) * 0.016 * step( 0.30, r3 ) * ( 1.0 - nha * 0.7 ) + ( n1.g - 0.5 ) * 0.003, j2 = ( 1.0 - smoothstep( vec2( 0.0045 ), 0.0045 + w2, e2 ) ) * cv, bt = clamp( ( e2 - 0.0045 ) / ( 0.0155 + w2 ), 0.0, 1.0 ), bs = bt * bt * ( 3.0 - 2.0 * bt );
        float jn = max( j2.x, j2.y ), bv = min( bs.x, bs.y );
        // độ dốc gờ vát tính thẳng bằng đạo hàm (sai phân màn hình chỉ có một giá trị cho mỗi ô 2 × 2 → gờ gãy khúc)
        vec2 gh = 6.0 * bt * ( 1.0 - bt ) / ( 0.0155 + w2 ) * sign( SZ * 0.5 - f ) * cv * cv * 0.0060; gh *= bs.x < bs.y ? vec2( 1.0, 0.0 ) : vec2( 0.0, 1.0 ); gh += ( vec2( r3, r2 ) - 0.5 ) / SZ * 0.009 * ( 1.0 - nha * 0.75 );
        float ch = ( qhN4( vec3( dot( g, vec2( 0.8, 0.6 ) ) * 60.0, dot( g, vec2( -0.6, 0.8 ) ) * 5.0, r1 * 20.0 ) ).r - 0.5 ) * nr * ( 1.0 - nha ), vein = 1.0 - smoothstep( 0.0, 0.05, abs( n2.r * 0.62 + n1.g * 0.38 - 0.5 ) );
        #ifdef USE_MAP
          vec3 b = min( diffuse * textureLod( map, vMapUv, 9.0 ).rgb, vec3( 0.66 ) );
        #else
          vec3 b = diffuseColor.rgb;
        #endif
        float gocL = dot( b, vec3( 0.33 ) );
        #ifdef QH_LAT_PHO
          b = vec3( QH_LAT_PHO );
        #else
        { float L = dot( b, vec3( 0.30, 0.59, 0.11 ) ); b = mix( b, mix( b / max( L, 0.02 ), vec3( 1.025, 1.0, 0.950 ), 0.80 ) * 0.34 * pow( max( L, 0.02 ) * 4.0, 0.40 ), fl * ( 1.0 - nha ) ); } // đá lát ngoài trời: ảnh cũ là nâu 0,08 → kéo về đá vôi / đá xanh đo thật (0,20–0,42), giữ chênh sáng tối giữa lối và sân
        #endif
        vec3 c = b * mix( ( 0.82 + 0.34 * r1 ), 1.0, far * 0.7 ) * mix( vec3( 1.05, 1.0, 0.92 ), vec3( 0.95, 1.0, 1.05 ), r2 ) * ( 1.0 + ( n1.b - 0.5 ) * 0.30 * ( 1.0 - far ) + ch * 0.22 ) * ( 1.0 - vein * mix( 0.07, 0.20, nha ) * ( 1.0 - far ) );
        float bd = 0.0;
        #ifdef QH_LAT_BAND
          vec2 bg = abs( fract( g / 9.92 + 0.5 ) - 0.5 ) * 9.92; vec2 b2 = 1.0 - smoothstep( vec2( 0.31 ), 0.31 + w2, bg ); float bm = min( bg.x, bg.y ), ic = bg.x + bg.y; bd = max( b2.x, b2.y ) * fl;
          vec2 l2 = ( 1.0 - smoothstep( vec2( 0.0050 ), 0.0050 + w2, abs( bg - 0.31 ) ) ) * cv, t2 = ( 1.0 - smoothstep( vec2( 0.0050 ), 0.0050 + w2, abs( fract( bg / 1.24 ) - 0.5 ) * 1.24 ) ) * cv * b2.yx; float bl = max( max( l2.x, l2.y ), max( t2.x, t2.y ) ), dm = 1.0 - smoothstep( 0.26, 0.26 + w, ic );
          c = mix( c, b * vec3( 0.46, 0.55, 0.55 ) * ( 0.86 + 0.3 * n1.b ), bd ); c = mix( c, b * vec3( 1.08, 0.98, 0.80 ), dm * fl ); jn = mix( jn * ( 1.0 - bd ), 1.0, max( bl, 1.0 - smoothstep( 0.004, 0.004 + w, abs( ic - 0.26 ) ) ) * fl );
        #endif
        #ifdef QH_LAT_PHO // sân, quảng trường trong phố: loang 6 m, bụi ven mạch, rêu (sân biệt thự: màu đỉnh ngả xanh → rêu dày)
          float ram = 0.0;
          #if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
            ram = smoothstep( 0.03, 0.09, vColor.g - vColor.r );
          #endif
          vec4 n3 = qhN4( vec3( g * 0.16, 9.1 ) ); float ven = 1.0 - smoothstep( 0.0, 0.11 * SZ.x + 0.01, min( d2.x, d2.y ) + ( n2.g - 0.5 ) * 0.05 ), re = smoothstep( 0.62 - 0.22 * ram, 0.82 - 0.22 * ram, n3.b * 0.7 + n1.b * 0.3 ) * max( max( jn, ven * 0.35 ), ram * 0.55 * n1.g );
          c *= ( 0.80 + 0.40 * ( n3.b * 0.65 + n3.g * 0.35 ) ) * ( 1.0 - 0.22 * ven * ( 0.35 + n2.b ) * ( 1.0 - far ) );
        #endif
        c = mix( c, b * vec3( 0.36, 0.34, 0.31 ), jn * ( 1.0 - far * 0.8 ) * ( 1.0 - nha * 0.35 ) );
        #ifdef QH_LAT_PHO
          c = mix( c, vec3( 0.070, 0.088, 0.034 ), re * 0.62 );
          #ifdef QH_LAT_GACH // mép sân: gạch mất, gạch mẻ, đất và rêu lấn vào → không còn đường cắt thẳng như tấm giấy đặt trên cỏ
            float lan = mp - 0.055 * n1.g - 0.10 * smoothstep( 0.45, 0.75, n2.b ); if ( lan < 0.004 || ( mp < 0.15 && r2 < 0.07 ) ) discard;
            c = mix( c, mix( vec3( 0.085, 0.072, 0.046 ), vec3( 0.082, 0.104, 0.036 ), n2.g ), ( 1.0 - smoothstep( 0.0, 0.22, lan ) ) * 0.80 );
          #endif
        #endif
        float k = 1.0;
        #ifndef USE_MAP
          k = fl * ( 1.0 - gQhGr ) * smoothstep( 0.10, 0.22, gocL );
          { // phần cỏ cùng vật liệu (đảo trời): trước là một màu trơn như tấm nhựa. Mảng 6 m, cụm 0,6 m, thảm ngọn 5 cm; nhỏ hơn điểm ảnh thì tan dần
            vec4 a1 = qhN4( vec3( g * 0.17, 3.7 ) ), a2 = qhN4( vec3( g * 1.7, 5.1 ) ), a3 = qhN4( vec3( g.x * 19.0 + g.y * 7.0, g.y * 11.0 - g.x * 3.0, 2.3 ) ); float t3 = clamp( 0.030 / w, 0.0, 1.0 ), kc = gQhGr * fl;
            vec3 cg = diffuseColor.rgb * ( 0.62 + 0.76 * a1.b ) * ( 0.74 + 0.52 * a2.b ) * ( 1.0 + ( a3.r - 0.5 ) * 1.1 * t3 ); cg = mix( cg, cg * vec3( 1.50, 1.12, 0.60 ), smoothstep( 0.52, 0.78, a1.g ) * 0.5 );
            diffuseColor.rgb = mix( diffuseColor.rgb, cg, kc ); roughnessFactor = mix( roughnessFactor, 0.95, kc ); float hc = a2.b * 0.035 + a3.r * 0.014 * t3; qhDH += vec2( dFdx( hc ), dFdy( hc ) ) * kc * ( 1.0 - far );
          }
        #endif
        diffuseColor.rgb = mix( diffuseColor.rgb, c, k ); roughnessFactor = mix( roughnessFactor, clamp( 0.66 + ( r2 - 0.5 ) * 0.22 - bv * 0.08 * r3 + n1.b * 0.10 + jn * 0.2, 0.3, 0.95 ), k );
        float h = n1.b * 0.0018 * nr + ch * 0.0011;
        qhDH += ( vec2( dFdx( h ), dFdy( h ) ) + vec2( dot( gh, ga ), dot( gh, gb ) ) ) * k * ( 1.0 - far );
      }
      #endif
`;

// ------------------------------------------------------------------------------------------- mặt phố (world3d.js, shader mặt đất)
// Trước: ảnh lát 512 px cho mỗi ô 2,4 m, mạch rộng 5–7 cm, viền loang. Nay tính theo mét, ba dải: vỉa hè gạch xanh 36 × 18 cm · lòng đường đá xanh 90 × 45 cm · ngự đạo đá vôi 150 × 75 cm.
/** gDoc: độ dốc mặt đá (dh/dx, dh/dz) · gNhD: độ nhám · gHd: gồ ghề nhỏ (m), đạo hàm lấy sau vòng lặp (duongMin). duong() trả màu + độ cao 0…1 để trộn mép với cỏ. */
export const DUONG = /* glsl */`
#ifdef QH
vec4 qhN4( vec3 x ); // thân hàm nằm ở phần nhiễu chung, chèn sau đoạn này
vec2 gDoc = vec2( 0.0 ); float gNhD = 0.9, gHd = 0.0;
vec4 duong( vec2 g, vec2 ga, vec2 gb, float dIn, bool he, float D ) {
  bool ngu = !he && dIn > 6.8; vec2 SZ = he ? vec2( 0.36, 0.18 ) : ngu ? vec2( 1.50, 0.75 ) : vec2( 0.90, 0.45 );
  vec4 k = he ? vec4( 0.008, 0.006, 0.02, 0.007 ) : ngu ? vec4( 0.010, 0.016, 0.10, 0.018 ) : vec4( 0.012, 0.013, 0.24, 0.017 ); // mạch · gờ vát · lệch hàng · sứt góc (m)
  vec3 b = he ? vec3( 0.232, 0.236, 0.236 ) : ngu ? vec3( 0.388, 0.366, 0.334 ) : vec3( 0.292, 0.290, 0.278 );
  vec2 w2 = ( abs( ga ) + abs( gb ) ) * 0.6 + 0.0012, cv = clamp( vec2( k.x * 1.6 ) / w2, 0.0, 1.0 ); float w = max( w2.x, w2.y ), far = smoothstep( 40.0, 160.0, D ), nr = 1.0 - smoothstep( 6.0, 22.0, D );
  float ry = floor( g.y / SZ.y ); vec2 q = vec2( g.x / SZ.x + mod( ry, 2.0 ) * 0.5 + ( fract( sin( ry * 91.17 ) * 43758.5453 ) - 0.5 ) * k.z, g.y / SZ.y ), id = floor( q ), f = ( q - id ) * SZ, d2 = min( f, SZ - f );
  float r1 = fract( sin( dot( id, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), r2 = fract( r1 * 57.31 ), r3 = fract( r1 * 113.7 );
  vec4 n1 = qhN4( vec3( g * 5.5, r1 * 40.0 ) ), n2 = qhN4( vec3( g * 1.7 + r1 * 17.0, r2 * 30.0 ) ), n3 = qhN4( vec3( g * 0.16, 3.7 ) );
  vec2 e2 = d2 - smoothstep( 0.58, 0.82, n1.b ) * k.w * step( 0.30, r3 ) + ( n1.g - 0.5 ) * 0.003, j2 = ( 1.0 - smoothstep( vec2( k.x * 0.5 ), k.x * 0.5 + w2, e2 ) ) * cv, bt = clamp( ( e2 - k.x * 0.5 ) / ( k.y + w2 ), 0.0, 1.0 ), bs = bt * bt * ( 3.0 - 2.0 * bt );
  float jn = max( j2.x, j2.y ), bv = min( bs.x, bs.y ), ven = 1.0 - smoothstep( 0.0, 0.11 * SZ.x + 0.01, min( d2.x, d2.y ) + ( n2.g - 0.5 ) * 0.05 );
  vec2 gh = 6.0 * bt * ( 1.0 - bt ) / ( k.y + w2 ) * sign( SZ * 0.5 - f ) * cv * cv * k.y * 0.39; gh *= bs.x < bs.y ? vec2( 1.0, 0.0 ) : vec2( 0.0, 1.0 ); gh += ( vec2( r3, r2 ) - 0.5 ) / SZ * 0.007;
  float ch = ( qhN4( vec3( dot( g, vec2( 0.8, 0.6 ) ) * 60.0, dot( g, vec2( -0.6, 0.8 ) ) * 5.0, r1 * 20.0 ) ).r - 0.5 ) * nr * ( he ? 0.35 : 1.0 ), vein = 1.0 - smoothstep( 0.0, 0.045, abs( n2.r * 0.62 + n1.g * 0.38 - 0.5 ) );
  float nut = step( 0.86, r3 ) * ( 1.0 - smoothstep( 0.010, 0.030 + w * 1.5, n2.a ) ) * ( 1.0 - smoothstep( 14.0, 40.0, D ) ) * ( he ? 0.0 : 1.0 ); // một phần bảy số phiến có vết nứt
  float di = he ? 0.0 : ngu ? 0.5 : smoothstep( 1.6, 3.4, dIn ) * ( 1.0 - smoothstep( 4.8, 6.2, dIn ) ); // chỗ nhiều người, xe đi: nhẵn và sáng hơn
  vec3 c = b * mix( 0.80 + 0.37 * r1, 1.0, far * 0.7 ) * mix( vec3( 1.05, 1.0, 0.92 ), vec3( 0.95, 1.0, 1.06 ), r2 ) * ( 1.0 + ( n1.b - 0.5 ) * 0.34 * ( 1.0 - far ) + ch * 0.20 ) * ( 1.0 - vein * 0.09 * ( 1.0 - far ) );
  c *= ( 0.80 + 0.40 * ( n3.b * 0.65 + n3.g * 0.35 ) ) * ( 1.0 + 0.10 * di ) * ( 1.0 - 0.22 * ven * ( 0.35 + n2.b ) * ( 1.0 - far ) ); // loang lớn 6 m · mòn · bụi đọng ven mạch
  c = mix( c, b * vec3( 0.34, 0.32, 0.285 ), max( jn * ( 1.0 - far * 0.8 ), nut * 0.85 ) );
  float re = smoothstep( 0.62, 0.80, n3.b * 0.7 + n1.b * 0.3 ) * ( he ? 1.0 : 1.0 - smoothstep( 1.2, 3.2, dIn ) ) * max( jn, ven * 0.35 ); c = mix( c, vec3( 0.070, 0.088, 0.034 ), re * 0.62 ); // rêu trong mạch, chỗ ít chân người
  gHd = ( n1.b * 0.0018 * nr + ch * 0.0011 - nut * 0.003 ) * ( 1.0 - far );
  gDoc = gh * ( 1.0 - far ); gNhD = clamp( 0.74 + ( r2 - 0.5 ) * 0.20 - 0.14 * di + n1.b * 0.10 + jn * 0.2 - bv * 0.06 * r3, 0.35, 0.97 );
  return vec4( c, 0.30 + 0.45 * bv + 0.20 * n1.b - 0.2 * jn );
}
vec2 duongMin( vec2 ga, vec2 gb ) { vec2 dh = vec2( dFdx( gHd ), dFdy( gHd ) ); float dt = ga.x * gb.y - ga.y * gb.x; return abs( dt ) < 1e-12 ? vec2( 0.0 ) : clamp( vec2( dh.x * gb.y - dh.y * ga.y, dh.y * ga.x - dh.x * gb.x ) / dt, -0.35, 0.35 ); }
#endif
`;
