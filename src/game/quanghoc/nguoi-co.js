// ============================================================================
//  QUANG HỌC › CƠ MẶT (docs/QUANG-HOC-MANIFEST.md §12). Thuần JS, đơn vị mm, chạy được trong Node.
//  Mọi đầu người chung một hệ toạ độ chuẩn (gốc giữa hai mắt), nên mỗi cơ mặt kiểu FACS chỉ là vài khối chuông có số đo, tính thẳng ở phần đỉnh:
//  không morph target, không ảnh lệch, dùng được cho mọi bậc chi tiết và cả tóc, râu. MỘT bảng số (KHOI) sinh ra cả mã GLSL lẫn hàm JS để đo.
//  Trọng số cơ + năm mốc riêng của đầu đi nhờ hai «xương số» nữa trong ảnh xương (nguoi-dau.js › XUONG: net, net2).
// ============================================================================
/** Chỗ của từng số trong 32 số (hai ma trận, theo cột). T: bên trái nhân vật (x > 0), P: bên phải. co: có cơ nào đang chạy không */
export const CO = {
  co: 0, n9: 1, n17: 2, n24: 3, n1T: 4, n1P: 5, n2T: 6, n2P: 7, n4T: 8, n4P: 9, n6T: 10, n6P: 11, n12T: 12, n12P: 13, n10T: 14, n10P: 15,
  n15T: 16, n15P: 17, n14T: 18, n14P: 19, n16: 20, n7: 21, n38: 22, n5: 23, yMay: 24, yMui: 25, yMieng: 26, yCam: 27, ml: 28, he: 29, yMat: 30, rMat: 31,
};
/** Tên các cơ (không kể cờ và mốc), để trộn và để đo */
export const TEN = Object.keys(CO).filter((k) => /^n\d/.test(k));
/** Mốc của khuôn: mày, cánh mũi, khe môi, cằm, nửa bề rộng miệng; giữa hai bờ mí và nửa khoảng cách của chúng (mm thật, không quy về khuôn: vùng chừa bờ mí ôm đúng mắt từng người, mắt trẻ con to hơn người lớn 3 mm) */
export const KHUON = { yMay: 20, yMui: -36, yMieng: -62.8, yCam: -92, ml: 25, yMat: -0.4, rMat: 8.2 };

/** [cơ, tâm x, y, bán kính x, y, dời x (ra ngoài), y (lên), z (ra trước), vùng]. Tâm x > 0: một khối mỗi bên. Vùng: tren / duoi = chỉ môi trên / dưới · mi = chừa bờ mí. n12h: phần tách môi của cơ cười, chỉ chạy khi cười mạnh (cười nhẹ môi vẫn khép) */
export const KHOI = [
  ['n1', 14, 22, 17, 14, 0.4, 5.2, 0.5, 'mi'], ['n1', 12, 46, 20, 14, 0, 2.2, 0, ''],
  ['n2', 43, 22, 17, 14, 0, 5.0, 0.3, 'mi'], ['n2', 42, 45, 18, 14, 0, 1.9, 0, ''],
  ['n4', 15, 19, 12, 10, -2.9, -2.9, 0.9, 'mi'], ['n4', 36, 21, 15, 10, -1.0, -2.0, 0.5, 'mi'], ['n4', 0, 19, 6, 11, 0, -1.3, 1.5, ''],
  ['n6', 35, -21, 17, 10, 0.8, 4.2, 1.5, 'mi'], ['n6', 53, 0, 9, 13, -2.0, 0.6, 0.2, 'mi'],
  ['n9', 14, -33, 9, 10, 0.8, 4.0, 1.2, ''], ['n9', 10, 14, 11, 11, -0.8, -3.2, 1.3, 'mi'], ['n9', 9, -52, 12, 8, 0, 2.4, 0, 'tren'],
  ['n10', 9.5, -56, 13.5, 9, 0.2, 4.5, -0.4, 'tren'], ['n10', 20, -41, 9, 10, 0.8, 2.8, 1.3, ''],
  ['n12', 25.5, -61.5, 16.5, 13.5, 7.7, 7.3, -4.8, ''], ['n12', 37, -40, 17, 17, 1.8, 5.2, 1.6, 'mi'], ['n12', 33, -46, 10, 13, 0.6, 0.8, 1.3, ''], ['n12h', 0, -58, 14, 9, 0, 2.0, -0.6, 'tren'], ['n12', 21, -53, 9, 8, 0, 0, 1.7, 'tren'], ['n12h', 13, -68, 9, 9, 0, -2.4, 0, 'duoi'], ['n12h', 0, -66, 12, 8, 0, -0.9, -1.0, 'duoi'],
  ['n14', 26, -61, 9, 9, 2.4, 0.6, -3.6, ''],
  ['n15', 26, -66, 13, 12, -0.6, -5.4, -1.4, ''],
  ['n16', 11, -72, 12, 8, 0.6, -4.2, 0.6, 'duoi'],
  ['n17', 0, -92, 17, 11, 0, 4.2, 1.8, ''], ['n17', 0, -70, 19, 7, 0, 2.6, 1.8, 'duoi'],
  ['n38', 14, -36, 5, 6, 1.4, 0, 0, ''],
];
const DOI = new Set(['n1', 'n2', 'n4', 'n6', 'n10', 'n12', 'n12h', 'n14', 'n15']); // cơ có hai bên riêng
const HE = [0.35, 0.95]; // cơ cười bắt đầu tách môi ở mức này, tách hết ở mức kia
/** Mím môi (24) và cười (12) làm môi dẹt quanh khe môi: hệ số dẹt, lùi (mm) */
const DET = { n24: [0.60, 2.0], n12: [0.16, 0.8] };

const { abs, exp, min, max } = Math, ss = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

/** Dời của điểm p (mm, lúc nghỉ) dưới 32 số W; ham: trọng số xương hàm ở đỉnh đó (0 môi trên … 1 môi dưới). Cùng công thức với GLSL bên dưới */
export function truong(p, ham, W) {
  const K = KHUON, sg = p[0] < 0 ? -1 : 1, bay = W[CO.yMay] || K.yMay, mu = W[CO.yMui] || K.yMui, mi = W[CO.yMieng] || K.yMieng, ca = W[CO.yCam] || K.yCam;
  let ax = abs(p[0]), y = p[1]; y = y > 0 ? y * K.yMay / bay : y > mu ? y * K.yMui / mu : y > mi ? K.yMui + (y - mu) * (K.yMieng - K.yMui) / (mi - mu) : K.yMieng + (y - mi) * (K.yCam - K.yMieng) / (ca - mi);
  ax *= mix(1, K.ml / (W[CO.ml] || K.ml), ss(-38, -54, y)); const e = ((ax - 32.5) / 19) ** 2 + ((p[1] - (W[CO.rMat] ? W[CO.yMat] : K.yMat)) / (W[CO.rMat] || K.rMat)) ** 2, vung = { '': 1, mi: ss(0.95, 2.9, e), tren: 1 - ss(0.06, 0.34, ham), duoi: ss(0.30, 0.62, ham) }, d = [0, 0, 0];
  for (const [n, cx, cy, rx, ry, dx, dy, dz, v] of KHOI) {
    const doi = DOI.has(n), h = n === 'n12h', m = h ? 'n12' : n; let a = doi ? W[CO[m + (sg > 0 ? 'T' : 'P')]] : W[CO[m]], b = doi ? W[CO[m + (sg > 0 ? 'P' : 'T')]] : cx ? W[CO[m]] : 0; if (h) { a = ss(HE[0], HE[1], a); b = ss(HE[0], HE[1], b); } if (!a && !b) continue;
    const f = exp(-(((y - cy) / ry) ** 2)) * vung[v], kO = a * f * exp(-(((ax - cx) / rx) ** 2)), kD = b * f * exp(-(((ax + cx) / rx) ** 2)); d[0] += sg * (kO - kD) * dx; d[1] += (kO + kD) * dy; d[2] += (kO + kD) * dz;
  }
  const sc = min(1, (ca - mi) / (K.yCam - K.yMieng)); d[1] *= mix(1, sc, ss(0, 12, K.yMieng - y)); // cằm ngắn hơn khuôn: khối chuông bị ép hẹp theo, nên phần dời dưới môi cũng phải nhỏ lại, không thì môi dưới gập vào nhau
  const g = exp(-(((y - K.yMieng) / 13) ** 2)) * (1 - ss(19, 30, ax)), m = W[CO.n24], c = (W[CO.n12T] + W[CO.n12P]) * 0.5; d[1] -= (y - K.yMieng) * (y < K.yMieng ? sc : 1) * g * (m * DET.n24[0] + c * DET.n12[0]); d[2] -= g * (m * DET.n24[1] + c * DET.n12[1]);
  const k = (W[CO.he] || 1) * ss(-50, -14, p[2]); return [d[0] * k, d[1] * k, d[2] * k];
}

// ---------------------------------------------------------------------------------------------------------------- GLSL sinh từ bảng
const so = (x) => { const s = String(+x.toFixed(6)); return /[.e]/.test(s) ? s : `${s}.0`; }, v4 = (a) => `vec4( ${[0, 1, 2, 3].map((i) => so(a[i] ?? 0)).join(', ')} )`;
/** Biểu thức trọng số cùng bên / khác bên trong GLSL (c1, c2, c3, l0 đã đổi chỗ theo bên của đỉnh) */
const RIENG = { n1: ['c1.x', 'c1.y'], n2: ['c1.z', 'c1.w'], n4: ['c2.x', 'c2.y'], n6: ['c2.z', 'c2.w'], n12: ['c3.x', 'c3.y'], n12h: ['h3.x', 'h3.y'], n10: ['c3.z', 'c3.w'], n15: ['l0.x', 'l0.y'], n14: ['l0.z', 'l0.w'], n9: ['gCoK[ 0 ].y'], n17: ['gCoK[ 0 ].z'], n24: ['gCoK[ 0 ].w'], n16: ['gCoL[ 1 ].x'], n38: ['gCoL[ 1 ].z'] };
const VUNG = { '': '1.0', mi: 'vm', tren: 'vt', duoi: 'vd' };
function khoiGlsl() { // bốn khối một lượt (vec4): ít lệnh, biên dịch nhanh
  let o = ''; for (let i = 0; i < KHOI.length; i += 4) {
    const g = KHOI.slice(i, i + 4), c = (k) => v4(g.map((r) => r[k])), iv = (k) => v4(g.map((r) => 1 / r[k])), ch = (f) => `vec4( ${[0, 1, 2, 3].map((j) => (g[j] ? f(g[j]) : '0.0')).join(', ')} )`;
    const a = ch((r) => RIENG[r[0]][0]), b = ch((r) => (RIENG[r[0]][1] ?? (r[1] ? RIENG[r[0]][0] : '0.0')));
    o += `{ vec4 q = ( y - ${c(2)} ) * ${iv(4)}, u = ( ax - ${c(1)} ) * ${iv(3)}, v = ( ax + ${c(1)} ) * ${iv(3)}, f = ${ch((r) => VUNG[r[8]])} * exp( - q * q ), kO = ${a} * f * exp( - u * u ), kD = ${b} * f * exp( - v * v ), k = kO + kD; d += vec3( sg * dot( kO - kD, ${c(5)} ), dot( k, ${c(6)} ), dot( k, ${c(7)} ) ); }\n`;
  } return o;
}
/** Phần đỉnh: nạp hai xương số, dời của một điểm, và dời + pháp tuyến mới (sai phân hai tiếp tuyến, bước 0,6 mm). net, net2, ham: chỉ số xương */
export const coGlsl = (net, net2, ham) => /* glsl */`
mat4 gCoK, gCoL; vec3 gCo = vec3( 0.0 );
float dHam() { return dot( vec4( equal( skinIndex, vec4( ${ham}.0 ) ) ), skinWeight ); }
vec3 dCo( vec3 p, float hm ) {
  vec4 m = gCoL[ 2 ]; float sg = p.x < 0.0 ? - 1.0 : 1.0, ax = abs( p.x ), y = p.y; vec3 d = vec3( 0.0 );
  y = y > 0.0 ? y * ${so(KHUON.yMay)} / m.x : y > m.y ? y * ${so(KHUON.yMui)} / m.y : y > m.z ? ${so(KHUON.yMui)} + ( y - m.y ) * ${so(KHUON.yMieng - KHUON.yMui)} / ( m.z - m.y ) : ${so(KHUON.yMieng)} + ( y - m.z ) * ${so(KHUON.yCam - KHUON.yMieng)} / ( m.w - m.z );
  ax *= mix( 1.0, ${so(KHUON.ml)} / gCoL[ 3 ].x, 1.0 - smoothstep( - 54.0, - 38.0, y ) ); vec2 e = vec2( ( ax - 32.5 ) / 19.0, ( p.y - gCoL[ 3 ].z ) / gCoL[ 3 ].w ); float vm = smoothstep( 0.95, 2.9, dot( e, e ) ), vt = 1.0 - smoothstep( 0.06, 0.34, hm ), vd = smoothstep( 0.30, 0.62, hm );
  vec4 c1 = gCoK[ 1 ], c2 = gCoK[ 2 ], c3 = gCoK[ 3 ], l0 = gCoL[ 0 ]; if ( sg < 0.0 ) { c1 = c1.yxwz; c2 = c2.yxwz; c3 = c3.yxwz; l0 = l0.yxwz; } vec2 h3 = smoothstep( ${so(HE[0])}, ${so(HE[1])}, c3.xy );
  ${khoiGlsl()}
  { float r = y - ${so(KHUON.yMieng)}, sc = min( 1.0, ( m.w - m.z ) * ${so(1 / (KHUON.yCam - KHUON.yMieng))} ); d.y *= mix( 1.0, sc, smoothstep( 0.0, 12.0, - r ) );
  float g = exp( - r * r / 169.0 ) * ( 1.0 - smoothstep( 19.0, 30.0, ax ) ), n = gCoK[ 0 ].w, c = ( c3.x + c3.y ) * 0.5; d.y -= r * ( r < 0.0 ? sc : 1.0 ) * g * ( n * ${so(DET.n24[0])} + c * ${so(DET.n12[0])} ); d.z -= g * ( n * ${so(DET.n24[1])} + c * ${so(DET.n12[1])} ); }
  return d * gCoL[ 3 ].y * smoothstep( - 50.0, - 14.0, p.z );
}
/** p: điểm lúc nghỉ (mm); n: pháp tuyến, sửa tại chỗ. Kết quả dời nằm ở gCo (mm) */
void dCoPhap( vec3 p, inout vec3 n ) {
  gCoK = getBoneMatrix( ${net}.0 ); if ( gCoK[ 0 ].x < 0.004 ) return; gCoL = getBoneMatrix( ${net2}.0 ); float hm = dHam(); gCo = dCo( p, hm ); if ( dot( gCo, gCo ) < 1e-5 ) return;
  vec3 t = normalize( abs( n.y ) < 0.9 ? vec3( n.z, 0.0, - n.x ) : vec3( 0.0, - n.z, n.y ) ), b = cross( n, t ), u = t + ( dCo( p + t * 0.6, hm ) - gCo ) / 0.6, v = b + ( dCo( p + b * 0.6, hm ) - gCo ) / 0.6, k = cross( u, v ); float l = length( k ); if ( l > 0.05 && dot( k, n ) > 0.0 ) n = k / l;
}
`;

/** Mí mắt theo cơ: [khép thêm của mí trên 0…1, mí dưới nâng (rad quanh tâm mắt)] — mí do xương mí lái (nguoi.js), không phải do trường cơ */
export const miCo = (W, S) => { const a = W[CO[`n6${S}`]], b = W[CO.n7], m = W[CO.n5]; return [0.15 * a + 0.22 * b - 0.34 * m, 0.115 * a + 0.105 * b - 0.03 * m]; };

/** Phần điểm ảnh: đọc 32 số; e*: trọng số từng cơ ở bên của điểm đang vẽ (chuyển êm qua giữa mặt); dHe(x): môi trên, môi dưới lên mấy mm tại x (đèn trong miệng cần biết khe hở) */
export const coFrag = (net, net2) => {
  const K = KHUON, l = (v) => { const o = []; for (const [n, cx, cy, rx, ry, , dy, , vg] of KHOI) { const f = exp(-(((K.yMieng - cy) / ry) ** 2)) * dy; if (abs(f) < 0.06 || (vg && vg !== v)) continue; const e = { n9: 'e9', n10: 'e10', n12: 'e12', n12h: 'e12h', n14: 'e14', n15: 'e15', n16: 'e16', n17: 'e17' }[n]; if (!e) continue; o.push(`${so(f)} * ${DOI.has(n) ? `( ${e} * dKc( ( ax - ${so(cx)} ) / ${so(rx)} ) + ${e}k * dKc( ( ax + ${so(cx)} ) / ${so(rx)} ) )` : cx ? `${e} * ( dKc( ( ax - ${so(cx)} ) / ${so(rx)} ) + dKc( ( ax + ${so(cx)} ) / ${so(rx)} ) )` : `${e} * dKc( ax / ${so(rx)} )`}`); } return o.join(' + '); };
  return /* glsl */`
float eCo = 0.0, e1 = 0.0, e2 = 0.0, e4 = 0.0, e6 = 0.0, e7 = 0.0, e9 = 0.0, e10 = 0.0, e12 = 0.0, e14 = 0.0, e15 = 0.0, e16 = 0.0, e17 = 0.0, e24 = 0.0, e10k = 0.0, e12k = 0.0, e14k = 0.0, e15k = 0.0, e12h = 0.0, e12hk = 0.0;
float dKc( float x ) { return exp( - x * x ); }
void dCoDoc( float x ) {
  vec4 a = dRow( ${net}, 0 ); eCo = a.x; if ( eCo < 0.004 ) return; vec4 b = dRow( ${net}, 1 ), c = dRow( ${net}, 2 ), d = dRow( ${net}, 3 ), f = dRow( ${net2}, 0 ), g = dRow( ${net2}, 1 ); float t = smoothstep( - 5.0, 5.0, x );
  e9 = a.y; e17 = a.z; e24 = a.w; e1 = mix( b.y, b.x, t ); e2 = mix( b.w, b.z, t ); e4 = mix( c.y, c.x, t ); e6 = mix( c.w, c.z, t ); e12 = mix( d.y, d.x, t ); e10 = mix( d.w, d.z, t ); e15 = mix( f.y, f.x, t ); e14 = mix( f.w, f.z, t ); e16 = g.x; e7 = g.y; e12k = d.x + d.y - e12; { vec2 h = smoothstep( ${so(HE[0])}, ${so(HE[1])}, d.xy ); e12h = mix( h.y, h.x, t ); e12hk = h.x + h.y - e12h; } e10k = d.z + d.w - e10; e15k = f.x + f.y - e15; e14k = f.z + f.w - e14;
}
vec2 dHe( float x ) { if ( eCo < 0.004 ) return vec2( 0.0 ); float ax = abs( x ); return vec2( ${l('tren')}, ${l('duoi')} ); }
`; };
