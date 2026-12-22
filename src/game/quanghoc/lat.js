// ============================================================================
//  QUANG HỌC › LÁT ĐÁ PHIẾN — tính theo mét trong hệ toạ độ của chính vật, nét ở mọi cự ly
//
//  Trước: sân, bậc, nền điện dùng ảnh 256 px cho mỗi ô 10 m (4 cm một điểm ảnh) → mạch đá nhoè; sân đảo trời là một màu phẳng.
//  Nay mỗi phiến có sắc, độ nghiêng, độ nhám riêng; mạch 9 mm có gờ vát, góc sứt, vết đục, vân đá. Ảnh cũ chỉ còn cho màu trung bình.
//    QH_LAT       sàn: phiến 1,24 × 0,62 m so le (trong nhà: gạch vuông 0,8 m) · mặt đứng: đá xây 0,92 × 0,40 m
//    QH_LAT_BAND  thêm dải đá sẫm chia ô 9,92 m, nút hình thoi ở chỗ giao (sân lớn của đảo trời, Cửu Trùng)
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
        float ry = floor( g.y / SZ.y ); vec2 q = vec2( g.x / SZ.x + ( mod( ry, 2.0 ) * 0.5 + ( fract( sin( ry * 91.17 ) * 43758.5453 ) - 0.5 ) * 0.22 ) * ( 1.0 - nha ), g.y / SZ.y ), id = floor( q ), f = ( q - id ) * SZ, d2 = min( f, SZ - f );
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
        { float L = dot( b, vec3( 0.30, 0.59, 0.11 ) ); b = mix( b, mix( b / max( L, 0.02 ), vec3( 1.025, 1.0, 0.950 ), 0.80 ) * 0.34 * pow( max( L, 0.02 ) * 4.0, 0.40 ), fl * ( 1.0 - nha ) ); } // đá lát ngoài trời: ảnh cũ là nâu 0,08 → kéo về đá vôi / đá xanh đo thật (0,20–0,42), giữ chênh sáng tối giữa lối và sân
        vec3 c = b * mix( ( 0.82 + 0.34 * r1 ), 1.0, far * 0.7 ) * mix( vec3( 1.05, 1.0, 0.92 ), vec3( 0.95, 1.0, 1.05 ), r2 ) * ( 1.0 + ( n1.b - 0.5 ) * 0.30 * ( 1.0 - far ) + ch * 0.22 ) * ( 1.0 - vein * mix( 0.07, 0.20, nha ) * ( 1.0 - far ) );
        float bd = 0.0;
        #ifdef QH_LAT_BAND
          vec2 bg = abs( fract( g / 9.92 + 0.5 ) - 0.5 ) * 9.92; vec2 b2 = 1.0 - smoothstep( vec2( 0.31 ), 0.31 + w2, bg ); float bm = min( bg.x, bg.y ), ic = bg.x + bg.y; bd = max( b2.x, b2.y ) * fl;
          vec2 l2 = ( 1.0 - smoothstep( vec2( 0.0050 ), 0.0050 + w2, abs( bg - 0.31 ) ) ) * cv, t2 = ( 1.0 - smoothstep( vec2( 0.0050 ), 0.0050 + w2, abs( fract( bg / 1.24 ) - 0.5 ) * 1.24 ) ) * cv * b2.yx; float bl = max( max( l2.x, l2.y ), max( t2.x, t2.y ) ), dm = 1.0 - smoothstep( 0.26, 0.26 + w, ic );
          c = mix( c, b * vec3( 0.46, 0.55, 0.55 ) * ( 0.86 + 0.3 * n1.b ), bd ); c = mix( c, b * vec3( 1.08, 0.98, 0.80 ), dm * fl ); jn = mix( jn * ( 1.0 - bd ), 1.0, max( bl, 1.0 - smoothstep( 0.004, 0.004 + w, abs( ic - 0.26 ) ) ) * fl );
        #endif
        c = mix( c, b * vec3( 0.36, 0.34, 0.31 ), jn * ( 1.0 - far * 0.8 ) * ( 1.0 - nha * 0.35 ) );
        float k = 1.0;
        #ifndef USE_MAP
          k = fl * ( 1.0 - gQhGr ) * smoothstep( 0.10, 0.22, gocL );
        #endif
        diffuseColor.rgb = mix( diffuseColor.rgb, c, k ); roughnessFactor = mix( roughnessFactor, clamp( 0.66 + ( r2 - 0.5 ) * 0.22 - bv * 0.08 * r3 + n1.b * 0.10 + jn * 0.2, 0.3, 0.95 ), k );
        float h = n1.b * 0.0018 * nr + ch * 0.0011;
        qhDH += ( vec2( dFdx( h ), dFdy( h ) ) + vec2( dot( gh, ga ), dot( gh, gb ) ) ) * k * ( 1.0 - far );
      }
      #endif
`;
