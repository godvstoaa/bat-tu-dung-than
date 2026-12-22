// ============================================================================
//  QUANG HỌC › TRONG NHÀ — sơn son, xà vẽ hoa văn, cửa lưới, đèn lồng, ảnh môi trường của căn phòng
//
//  Trước: vách điện là ảnh 256 px vẽ 70 vạch ngang rồi kéo dãn lên 14 m; xà, cửa lưới, đèn lồng là khối một màu.
//  Nay tính theo toạ độ thật (mét) của vật nên nét ở mọi cự ly và không tốn thêm ảnh nào:
//    QH_SON      sơn son: thớ dọc chìm dưới sơn, rạn chân chim, ám khói hương lên cao, bóng ở tầm tay (QH_SON_VAN: vách ghép ván 32 cm)
//    QH_HOA      xà vẽ kiểu 和玺 / 旋子: ô lam – lục xen kẽ, đầu mũi tên, nẹp vàng, mây cuộn (tham chiếu: Thái Hoà Điện)
//    QH_LUOI     cửa lưới «tam giao lục uyển» 三交六椀 dán giấy, trời ngoài hắt qua giấy
//    QH_CUA      cửa bức bàn của nhà phố (ảnh 128 × 320): đêm giấy cửa hắt ánh nến, ~60 % nhà còn thức, mỗi ô một độ sáng
//    QH_DEN      đèn lồng: nan dọc, đai đầu, giấy sáng ở giữa tối dần ra rìa
//  Vật liệu nằm trong tệp của phiên khác (interior.js) nên nhận theo CHỮ KÝ: tên ảnh hoặc màu gốc, gắn cờ trước khi three băm khoá.
// ============================================================================
import * as THREE from 'three';
import { LAT_NAME } from './lat.js';

const SIGN = { ffd27a: 'QH_NGOC', f3e7c8: 'QH_SONG', '3a4f7a': 'QH_LUOI', '1f5a55': 'QH_HOA', c62a1c: 'QH_DEN' };
export const nhaStats = { ngoc: 0, vong: 0, son: 0, cua: 0, luoi: 0, hoa: 0, den: 0, song: 0 };

/** Song gỗ và nắng qua cửa sổ (chèn vào LIGHT_FN và vào lượt thể tích): qhSong = phần gỗ che ở toạ độ u (m) trong ô cửa, qhWin = phần nắng tới điểm p. */
export const cuaSo = (I) => /* glsl */`
float qhDai(float d, float h, float s) { return clamp((min(d + s, h) - max(d - s, -h)) / (2.0 * s), 0.0, 1.0); } // thanh nửa rộng h nhìn qua cửa trượt nửa rộng s
float qhLuoiD(float x, float S) { return abs(fract(x / S + 0.5) - 0.5) * S; }
float qhSong(vec2 u, vec2 b, float kieu, float s) {
  vec2 a = abs(u), e = b - a; float d, h = 0.013, tb = 0.15;
  if (kieu < 0.5) { // khung đèn lồng 燈籠框: lòng để trống, nan ngắn nối ra khung
    vec2 q = a - b + 0.27; d = min(abs(q.x), abs(q.y)); if (q.y > 0.0) d = min(d, qhLuoiD(u.x, 0.30)); if (q.x > 0.0) d = min(d, qhLuoiD(u.y, 0.24)); tb = 0.08;
  } else if (kieu < 1.5) d = min(qhLuoiD((u.x + u.y) * 0.7071, 0.155), qhLuoiD((u.x - u.y) * 0.7071, 0.155)); // ô chéo 斜格
  else if (kieu < 2.5) { float v = u.y + b.y, r = floor(v / 0.25); d = min(qhLuoiD(v, 0.25), qhLuoiD(u.x + mod(r, 2.0) * 0.15, 0.30)); tb = 0.17; } // bước gấm 步步錦
  else { vec3 k = vec3(u.x, dot(u, vec2(0.5, 0.8660254)), dot(u, vec2(-0.5, 0.8660254))); d = min(qhLuoiD(k.x, 0.17), min(qhLuoiD(k.y, 0.17), qhLuoiD(k.z, 0.17))); tb = 0.38; h = 0.0105; } // tam giao lục uyển
  float w = mix(qhDai(d, h, s), tb, smoothstep(0.045, 0.12, s));
  return max(w, 1.0 - smoothstep(0.055 - s, 0.055 + s, min(e.x, e.y)));
}
float qhWin(vec3 p, float px) {
  vec4 A = qhU[${I.win}], B = qhU[${I.win2}], D = qhU[${I.winS}];
  float t = ((D.x > 0.0 ? A.y : A.x) - p.x) / D.x; if (t <= 0.0) return 0.0;
  vec3 q = p + D.xyz * t; float k = clamp(floor((q.z - A.z) / A.w + 0.5), 0.0, mod(B.x, 32.0) - 1.0), s = 0.003 + t * 0.0052 + px; // nửa bóng: mặt trời rộng 0,53°
  vec2 u = vec2(q.z - A.z - k * A.w, q.y - B.y), e = B.zw - abs(u); float m = min(e.x, e.y); if (m < -s) return 0.0;
  return smoothstep(-s, s, m) * (1.0 - qhSong(u, B.zw, floor(B.x / 32.0), s)) * D.w;
}
`;
/** Gắn cờ một lần cho mỗi vật liệu (gọi trong customProgramCacheKey). */
export function tagIndoor(m) {
  const d = m.defines; if (!d || m.isMeshPhysicalMaterial) return;
  const tn = m.map?.name || ''; if (LAT_NAME.test(m.name)) { d.QH_LAT = d.QH_LAT_BAND = d.QH_SSR = ''; return; }
  if (tn.startsWith('qh-son')) { d.QH_SON = ''; if (tn === 'qh-son-van') d.QH_SON_VAN = ''; nhaStats.son++; return; }
  const im = m.map?.image; if (im && im.width === 128 && im.height === 320) { d.QH_CUA = ''; nhaStats.cua++; return; }
  if (m.map || !m.color) return; const k = SIGN[m.color.getHexString()]; if (!k) return;
  d[k] = ''; nhaStats[{ QH_NGOC: 'ngoc', QH_SONG: 'song', QH_LUOI: 'luoi', QH_HOA: 'hoa', QH_DEN: 'den' }[k]]++;
}

/** Chèn đầu khối bề mặt: đã có qhWp, qhNw, qhD, qhQa/qhQb (đạo hàm vQhLoc), diffuseColor, roughnessFactor, metalnessFactor, totalEmissiveRadiance, qhDH. */
export const indoorSurface = (I) => /* glsl */`
      #if defined( QH_SON ) || defined( QH_HOA ) || defined( QH_LUOI ) || defined( QH_DEN ) || defined( QH_SONG ) || defined( QH_NGOC )
        #define QH_VE
        float qhPx = qhD * 0.0011 + 0.0012, qhHh = qhWp.y - mix( qhU[${I.lamp}].z, gQhG, qhU[${I.lreg}].w );
      #endif
      #ifdef QH_SON
      {
        vec3 p = vQhLoc; vec4 g0 = qhN4( vec3( p.x * 26.0, p.y * 0.85, p.z * 26.0 ) ), g1 = qhN4( vec3( p.x * 6.0, p.y * 0.30, p.z * 6.0 ) + 11.0 ), cr = qhN4( p * vec3( 13.0, 4.5, 13.0 ) );
        float gr = ( g0.b - 0.5 ) * qhNear, h = gr * 0.0009, tone = 1.0 + gr * 0.26 + ( g1.r - 0.5 ) * 0.20;
        #ifdef QH_SON_VAN
          float u = abs( qhNw.x ) > abs( qhNw.z ) ? p.z : p.x, id = floor( u / 0.32 ), e = 0.16 - abs( fract( u / 0.32 ) - 0.5 ) * 0.32, jn = 1.0 - smoothstep( 0.004, 0.004 + qhPx * 1.6, e );
          tone *= 0.90 + 0.20 * fract( sin( id * 12.9898 ) * 43758.5453 ); tone *= 1.0 - jn * 0.62; h -= jn * 0.0035;
          // nẹp ngang mạ vàng chia ô vách, cách nhau 3,4 m
          float nb = abs( fract( qhHh / 3.4 ) - 0.5 ) * 3.4, band = 1.0 - smoothstep( 0.045, 0.045 + qhPx * 1.5, 1.7 - nb );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.62, 0.40, 0.13 ), band * 0.9 ); metalnessFactor = mix( metalnessFactor, 0.85, band ); h += band * 0.012; tone = mix( tone, 1.0, band );
        #endif
        float ck = ( 1.0 - smoothstep( 0.0, 0.05, cr.a ) ) * qhNear * smoothstep( 0.45, 0.75, g1.g ), soot = smoothstep( 2.5, 11.0, qhHh ), hand = exp( - pow( ( qhHh - 1.1 ) * 1.3, 2.0 ) );
        diffuseColor.rgb *= tone * ( 1.0 - ck * 0.34 ) * mix( vec3( 1.0 ), vec3( 0.60, 0.55, 0.52 ), soot );
        roughnessFactor = clamp( 0.36 + ( g1.b - 0.5 ) * 0.30 + soot * 0.22 - hand * 0.10 + ck * 0.25, 0.16, 0.95 );
        qhDH += vec2( dFdx( h ), dFdy( h ) );
      }
      #endif
      #ifdef QH_HOA
      {
        vec3 p = vQhLoc; bool zl = abs( p.z ) > 0.27 && abs( p.x ) < 0.27; float u = zl ? p.z : p.x, v = abs( qhNw.y ) > 0.6 ? ( zl ? p.x : p.z ) : p.y;
        float m = u / 3.2, id = floor( m ), t = abs( fract( m ) - 0.5 ) * 3.2, e = t + abs( v ) * 0.55, od = mod( id, 2.0 ), w = qhPx;
        vec3 lam = vec3( 0.030, 0.085, 0.260 ), luc = vec3( 0.022, 0.150, 0.095 ), son = vec3( 0.300, 0.040, 0.022 ), a = mix( lam, luc, od ), b = mix( luc, lam, od ), c = a; float gd = 0.0;
        c = mix( c, b, smoothstep( 0.86, 0.86 + w, e ) ); c = mix( c, son, smoothstep( 1.22, 1.22 + w, e ) );
        gd = max( gd, 1.0 - smoothstep( 0.014, 0.014 + w, min( abs( e - 0.86 ), min( abs( e - 1.04 ), abs( e - 1.22 ) ) ) ) );
        gd = max( gd, 1.0 - smoothstep( 0.012, 0.012 + w, abs( abs( v ) - 0.232 ) ) );
        // mây cuộn mạ vàng trong ô giữa; chuỗi hạt trong dải kẹp
        float s1 = abs( v - 0.085 * sin( u * 6.2831853 / 0.8 ) ), s2 = abs( v + 0.060 * sin( u * 6.2831853 / 0.4 + 1.1 ) ), rg = abs( length( vec2( fract( u / 0.4 ) * 0.4 - 0.2, v ) ) - 0.072 );
        gd = max( gd, ( 1.0 - smoothstep( 0.010, 0.010 + w, min( s1, min( s2 + 0.004, rg ) ) ) ) * ( 1.0 - smoothstep( 0.78, 0.80, e ) ) );
        gd = max( gd, ( 1.0 - smoothstep( 0.030, 0.030 + w, length( vec2( e - 1.13, fract( v / 0.09 + 0.5 ) * 0.09 - 0.045 ) ) ) ) * step( abs( v ), 0.21 ) );
        gd *= 1.0 - smoothstep( 30.0, 80.0, qhD ) * 0.6; float old = qhN4( qhWp * 2.3 ).b;
        diffuseColor.rgb = mix( c * ( 0.72 + old * 0.5 ), vec3( 0.80, 0.52, 0.17 ), gd ) * mix( 1.0, 0.72, smoothstep( 6.0, 13.0, qhHh ) ); metalnessFactor = gd * 0.9; roughnessFactor = mix( 0.62, 0.30 + old * 0.18, gd );
        float h = gd * 0.0035; qhDH += vec2( dFdx( h ), dFdy( h ) );
      }
      #endif
      #ifdef QH_LUOI
      {
        vec3 p = vQhLoc; vec2 q = abs( qhNw.x ) > 0.6 ? p.zy : p.xy; float face = step( 0.6, max( abs( qhNw.x ), abs( qhNw.z ) ) ), w = qhPx, S = 0.17;
        vec2 bx = vec2( 1.3, 1.6 ) - abs( q ); float fr = 1.0 - smoothstep( 0.10, 0.10 + w, min( bx.x, bx.y ) ); fr = max( fr, 1.0 - smoothstep( 0.035, 0.035 + w, abs( q.y + 0.62 ) ) );
        vec3 k = vec3( q.x, dot( q, vec2( 0.5, 0.8660254 ) ), dot( q, vec2( -0.5, 0.8660254 ) ) ) / S, dl = abs( fract( k + 0.5 ) - 0.5 ) * S; // ba hướng nan 0°, 60°, 120°
        float bar = 1.0 - smoothstep( 0.0105, 0.0105 + w, min( dl.x, min( dl.y, dl.z ) ) ), nd = 1.0 - smoothstep( 0.024, 0.024 + w, length( vec2( max( dl.x, max( dl.y, dl.z ) ), 0.0 ) ) );
        float low = 1.0 - smoothstep( -0.62, -0.62 + w, q.y ), wood = max( fr, max( bar * ( 1.0 - low ), low ) ) , gd = max( nd * ( 1.0 - low ) * ( 1.0 - fr ), ( 1.0 - smoothstep( 0.012, 0.012 + w, abs( length( ( q - vec2( 0.0, -1.06 ) ) * vec2( 0.42, 1.0 ) ) - 0.26 ) ) ) * low );
        wood = mix( 1.0, wood, face ); gd *= face; float gt = qhN4( vec3( p.x * 22.0, p.y * 0.9, p.z * 22.0 ) ).b, pp = qhN4( vec3( q * 7.0, 3.0 ) ).b;
        diffuseColor.rgb = mix( mix( vec3( 0.46, 0.40, 0.29 ) * ( 0.8 + pp * 0.4 ), vec3( 0.200, 0.030, 0.018 ) * ( 0.75 + gt * 0.5 ), wood ), vec3( 0.72, 0.46, 0.15 ), gd ); metalnessFactor = gd * 0.85; roughnessFactor = mix( mix( 0.85, 0.40, wood ), 0.32, gd );
        #if NUM_HEMI_LIGHTS > 0
          totalEmissiveRadiance += ( hemisphereLights[ 0 ].skyColor * vec3( 1.0, 0.92, 0.78 ) * 0.42 + qhU[${I.sun}].rgb * vec3( 1.0, 0.88, 0.66 ) * 0.10 * qhU[${I.winS}].w * step( 0.0, - qhNw.x * qhU[${I.winS}].x ) ) * ( 0.7 + pp * 0.6 ) * ( 1.0 - wood ) * ( 1.0 - gd );
        #endif
        float h = max( wood * 0.012, fr * 0.02 ) * qhNear; qhDH += vec2( dFdx( h ), dFdy( h ) );
      }
      #endif
      #ifdef QH_SONG
      { // cửa sổ song gỗ dán giấy của tiệm, nhà, miếu: nan nổi 3 cm trước mặt giấy (thấy thành nan khi nhìn xiên), giấy sáng theo trời và nắng thật
        vec3 p = vQhLoc, vw = normalize( cameraPosition - qhWp ); vec4 B = qhU[${I.win2}]; vec2 u = p.zy, hb = B.z > 0.1 ? B.zw : vec2( 0.9, 0.75 ); float face = step( 0.6, abs( qhNw.x ) ), kd = floor( B.x / 32.0 );
        float wood = qhSong( u, hb, kd, qhPx ), bk = qhSong( u - vw.zy / max( abs( vw.x ), 0.2 ) * 0.032, hb, kd, qhPx + 0.004 ), nan = mix( 1.0, wood, face ), hong = clamp( bk - wood, 0.0, 1.0 ) * face, giay = ( 1.0 - nan ) * ( 1.0 - hong );
        float gt = qhN4( vec3( p.x * 22.0, p.y * 2.0, p.z * 2.0 ) ).b, pp = qhN4( vec3( u * vec2( 9.0, 26.0 ), 3.0 ) ).b, lo = qhN4( vec3( u * 1.6, qhWp.z * 0.2 ) ).r;
        diffuseColor.rgb = mix( vec3( 0.50, 0.44, 0.33 ) * ( 0.8 + pp * 0.4 ), vec3( 0.120, 0.050, 0.026 ) * ( 0.65 + gt * 0.7 ), max( nan, hong ) ) * ( 1.0 - hong * 0.45 ); roughnessFactor = mix( 0.88, 0.46, nan ); metalnessFactor = 0.0;
        float nang = qhU[${I.winS}].w * step( 0.0, - qhNw.x * qhU[${I.winS}].x ); totalEmissiveRadiance = vec3( 0.0 );
        #if NUM_HEMI_LIGHTS > 0
          totalEmissiveRadiance = ( hemisphereLights[ 0 ].skyColor * vec3( 1.0, 0.92, 0.78 ) * 0.40 + qhU[${I.sun}].rgb * vec3( 1.0, 0.88, 0.66 ) * 0.10 * nang ) * ( 0.72 + pp * 0.30 + lo * 0.35 ) * giay * ( 0.80 + 0.35 * smoothstep( - hb.y, hb.y, u.y ) );
        #endif
        float h = nan * 0.014 * qhNear; qhDH += vec2( dFdx( h ), dFdy( h ) );
      }
      #endif
      #ifdef QH_NGOC
      { // dấu trạm: tinh thể hổ phách — cạnh bắt sáng, lòng sâu, một vệt sáng trôi từ dưới lên (cũ: khối vàng phẳng)
        vec3 a = abs( vQhLoc ); float R = max( a.x + a.y + a.z, 1e-3 ), eg = min( a.x, min( a.y, a.z ) ) / R, fr = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 2.2 ), ed = 1.0 - smoothstep( 0.0, 0.055, eg ), bd = smoothstep( 0.16, 0.0, abs( fract( vQhLoc.y / R * 0.42 - qhU[${I.cam}].w * 0.28 ) - 0.5 ) ), iv = qhN4( vQhLoc * 9.0 ).b;
        if ( qhIgn( gl_FragCoord.xy ) > smoothstep( 1.0, 3.2, qhD ) ) discard; diffuseColor.rgb = vec3( 0.090, 0.036, 0.007 ); roughnessFactor = 0.10; metalnessFactor = 0.0;
        totalEmissiveRadiance = vec3( 1.0, 0.40, 0.06 ) * ( 0.05 + 0.22 * iv + 0.55 * fr ) + vec3( 1.0, 0.70, 0.28 ) * ( ed * 0.75 + bd * 0.28 );
      }
      #endif
      #ifdef QH_CUA
      if ( qhU[${I.lamp}].x > 0.02 ) {
        float mx = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ), mn = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ), giay = smoothstep( 0.20, 0.34, mx ) * ( 1.0 - smoothstep( 0.45, 0.68, ( mx - mn ) / max( mx, 1e-3 ) ) );
        vec3 o = floor( qhWp * vec3( 0.30, 0.34, 0.30 ) + 0.5 ); float a = fract( sin( dot( o, vec3( 12.9898, 39.346, 78.233 ) ) ) * 43758.5453 ), b = fract( a * 91.7 );
        totalEmissiveRadiance += giay * step( a, 0.62 ) * ( 0.35 + 1.15 * b ) * mix( vec3( 1.0, 0.40, 0.10 ), vec3( 1.0, 0.62, 0.28 ), fract( a * 37.0 ) ) * ( 0.70 + 0.6 * qhN4( qhWp * 1.7 ).r ) * clamp( qhU[${I.lamp}].x * 0.5, 0.0, 1.0 ) * qhU[${I.chr}].w;
      }
      #endif
      #ifdef QH_DEN
      {
        vec3 d = normalize( vQhLoc + vec3( 0.0, 1e-4, 0.0 ) ); float rb = abs( fract( acos( clamp( d.x / max( length( d.xz ), 1e-3 ), -1.0, 1.0 ) ) * 2.546479 ) - 0.5 ), cap = smoothstep( 0.90, 0.92, abs( d.y ) ), nv = saturate( dot( normal, normalize( vViewPosition ) ) ), nan = 1.0 - smoothstep( 0.03, 0.09, rb );
        totalEmissiveRadiance *= ( 1.0 - cap ) * ( 1.0 - nan * 0.55 ) * ( 0.22 + 1.15 * pow( nv, 1.4 ) ) * ( 0.80 + 0.35 * qhN4( vQhLoc * 31.0 ).b );
        diffuseColor.rgb = mix( diffuseColor.rgb * ( 1.0 - nan * 0.5 ), vec3( 0.70, 0.45, 0.15 ), cap ); metalnessFactor = cap * 0.85; roughnessFactor = mix( 0.75, 0.35, cap );
      }
      #endif
`;

/** Vòng dưới chân trạm (MeshBasicMaterial + RingGeometry): vành phẳng → vòng bát quái quay chậm, mỗi ô một quẻ. Chèn vào specularmap_fragment (chỉ Basic / Lambert / Phong có). */
export const vong = (I) => /* glsl */`
#if defined( QH_VONG ) && defined( USE_FOG )
{
  float r = length( vQhLoc.xy ); vec2 R = r > 1.55 ? vec2( 1.6, 2.1 ) : r > 1.1 ? vec2( 1.2, 1.45 ) : r > 0.41 ? vec2( 0.42, 0.55 ) : vec2( 0.28, 0.40 );
  float t = ( r - R.x ) / ( R.y - R.x ), w = fwidth( t ) + 0.02, a = ( atan( vQhLoc.y, vQhLoc.x ) + qhU[${I.cam}].w * 0.12 ) * 1.27323954, id = mod( floor( a ), 8.0 ), f = abs( fract( a ) - 0.5 );
  float vi = 1.0 - smoothstep( 0.05, 0.05 + w, min( t, 1.0 - t ) ), h = ( t - 0.20 ) / 0.60 * 3.0, k = floor( h ), bit = mod( floor( id / exp2( clamp( k, 0.0, 2.0 ) ) ), 2.0 ), wf = fwidth( a ) + 0.01;
  float hao = step( 0.0, h ) * step( h, 3.0 ) * ( 1.0 - smoothstep( 0.26, 0.26 + w * 3.0, abs( fract( h ) - 0.5 ) ) ) * ( 1.0 - smoothstep( 0.33, 0.33 + wf, f ) ) * mix( smoothstep( 0.045, 0.045 + wf, f ), 1.0, bit );
  diffuseColor = vec4( mix( vec3( 1.0, 0.56, 0.16 ), vec3( 1.0, 0.76, 0.38 ), hao ) * 1.35, diffuseColor.a * clamp( vi * 0.85 + hao + 0.07, 0.0, 1.0 ) );
}
#endif
#if defined( QH_COT ) && defined( USE_FOG )
{ // cột lụa dẫn đường: ống trụ mép cứng → cột sáng mềm rìa, vệt trôi lên, tan khi camera lại gần
  vec3 n = normalize( cross( dFdx( vQhOff ), dFdy( vQhOff ) ) ); float nv = abs( dot( n, normalize( vQhOff ) ) ), a = atan( vQhLoc.z, vQhLoc.x ), t = qhU[${I.cam}].w;
  diffuseColor.a *= nv * nv * ( 1.05 + 0.55 * sin( a * 7.0 + vQhLoc.y * 2.1 - t * 1.7 ) * sin( a * 3.0 - vQhLoc.y * 1.3 + t * 0.9 ) ) * smoothstep( 1.4, 4.6, length( vQhOff ) );
}
#endif
`;
/** Gắn cờ cho vòng trạm có sẵn trong cảnh; phải chạy trước lần biên dịch đầu. */
export function restyle(root) {
  const silk = root.getObjectByName?.('saga_waypoint_beacon')?.children.find((c) => c.material?.blending === THREE.AdditiveBlending); if (silk && !silk.material.defines) { silk.material.defines = { QH_COT: '' }; silk.material.needsUpdate = true; nhaStats.vong++; }
  root.traverse((m) => { const t = m.material; if (!m.isMesh || !t?.isMeshBasicMaterial || t.map || t.defines || m.geometry.type !== 'RingGeometry') return; const h = t.color.getHexString(); if (h !== 'ffd27a' && h !== 'ffd36a') return; t.defines = { QH_VONG: '' }; t.needsUpdate = true; nhaStats.vong++; });
}

/** Ảnh môi trường của căn phòng: vách sơn son, sàn đá tối, trần khuất, một vòng đèn + dải cửa giấy. Đồ vàng và sàn bóng phản chiếu đúng căn phòng thay vì trời. */
export function createRoomEnv() {
  const u = { uWin: { value: new THREE.Color(0.1, 0.12, 0.16) }, uLamp: { value: 9 } };
  const m = new THREE.ShaderMaterial({
    name: 'QuangHocPhong', side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: u,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`varying vec3 vD; uniform vec3 uWin; uniform float uLamp;
      void main() {
        vec3 d = normalize(vD); float az = atan(d.z, d.x), y = d.y;
        vec3 wall = mix(vec3(0.105, 0.030, 0.018), vec3(0.200, 0.060, 0.030), smoothstep(-0.25, 0.15, y) * (1.0 - smoothstep(0.15, 0.75, y)));
        wall *= 0.72 + 0.28 * smoothstep(0.30, 0.42, abs(fract(az * 2.228) - 0.5)); // nhịp cột
        vec3 c = mix(wall, vec3(0.030, 0.026, 0.020), smoothstep(0.55, 0.80, y)); c = mix(vec3(0.085, 0.060, 0.038), c, smoothstep(-0.42, -0.20, y));
        // cửa giấy hai bên hông
        float side = smoothstep(0.80, 0.95, abs(d.x)); c += uWin * side * smoothstep(0.10, 0.14, y) * (1.0 - smoothstep(0.42, 0.48, y)) * step(0.22, abs(fract(az * 3.2) - 0.5));
        // đèn lồng và nến: đốm ấm gọn, cao thấp khác nhau
        for (int i = 0; i < 12; i++) { float a = (float(i) + 0.31 * float((i * 7) % 5)) * 0.5235988, e = 0.16 + 0.10 * float(i % 3); vec3 l = vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e)); c += vec3(1.0, 0.56, 0.22) * uLamp * exp((dot(d, l) - 1.0) * 900.0); }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), m)); return { scene: s, u };
}
