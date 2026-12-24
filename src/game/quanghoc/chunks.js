// QUANG HỌC › vá mô hình ánh sáng dùng chung của three (r170). Docs: docs/QUANG-HOC-MANIFEST.md §3 (phương án D), §4.
//
// Không sửa từng vật liệu. Hai việc:
//  1) thay nội dung vài THREE.ShaderChunk (sương, ánh sáng, AO, bề mặt) — mọi shader dựng sẵn và mọi `.replace('#include <…>')`
//     đang có trong game vẫn chạy, vì `#include` được giải SAU khi các hàm onBeforeCompile sửa chuỗi;
//  2) biến `Material.prototype.onBeforeCompile` thành thuộc tính có get/set: hàm riêng của từng vật liệu được giữ nguyên, trước khi
//     gọi nó thì gắn uniform chung BẰNG THAM CHIẾU (đổi một chỗ, mọi chương trình đều thấy).
// Phải được import trước khi vật liệu nào kịp biên dịch (render3d.js import ngay sau three).
import * as THREE from 'three';
import { NOISE, noiseData, surface, capture, ssr, shadow } from './surface.js';
import { tagIndoor, cuaSo, vong } from './trongnha.js';
import { nhuomMau } from './nhuom.js';

/** Uniform chung. `qhU` là MỘT mảng số thực 30 × vec4: mỗi lần đổi vật liệu chỉ tốn một lệnh uniform4fv. */
export const N_U = 30;
export const U = {
  qhU: { value: new Float32Array(N_U * 4) },
  qhField: { value: null },  // sampler2DArray: 0 tĩnh gần · 1 nắng gần · 2 tĩnh xa · 3 nắng xa · 4 tập ghép (đèn, vòm trời, bóng mây)
  qhScreen: { value: null }, // RGBA8: AO · bóng tiếp xúc · độ sâu 16 bit (khung trước)
  qhNz: { value: null }, // nhiễu 64³ RGBA (surface.js › qhN4)
  qhPrev: { value: null }, qhZ: { value: null }, // khung trước nửa phân giải: màu HDR có mip · độ sâu tuyến tính (chỉ vật liệu QH_SSR đọc)
};
// chỉ số ô trong qhU
export const I = { cam: 0, L0: 1, L1: 2, light: 3, sun: 4, fog: 5, sky: 6, az: 7, amb: 8, lamp: 9, vp: 10, scr: 14, surf: 15, art: 16, bounce: 17, cloud: 18, misc: 19, fx: 20, chr: 21, ssr: 22, sh: 23, cap: 24, lreg: 25, hero: 26, win: 27, win2: 28, winS: 29 };
// fx: nổi khối theo ảnh màu (m) · thớ nhỏ (m) · bẩn / rêu · độ ướt — chr: da · viền trời · bóng vải · cửa sổ sáng đèn — ssr: bật · tầm (m) · nhám trần · 0 — sh: PCSS bật · bán kính dò (uv) · hệ số vệt mờ · nhỏ nhất (uv) — cap: đang chụp mặt đất · trần cao (m) · bán kính thành · 0 (thao.js) — lamp: mạnh · 0 · cao độ sàn (trong nhà) · 0 — lreg: góc x, z · 1/cỡ của vùng đèn gần · 1 = ngoài trời (có mức xa) — hero: chân người chơi x, y, z · bật bóng — win: x vách trái, phải · z ô cửa đầu · bước — win2: số ô + 32 × kiểu song · cao tâm · nửa rộng · nửa cao — winS: hướng nắng qua cửa · độ mạnh (0 = phòng không cửa sổ) (phong.js)
export const setU = (i, x, y, z, w) => { const a = U.qhU.value, o = i * 4; a[o] = x; a[o + 1] = y; a[o + 2] = z; if (w !== undefined) a[o + 3] = w; };
export const getU = (i, k) => U.qhU.value[i * 4 + k];

/** Bộ đếm đọc được khi đo (luật §4.6): móc đã gắn bao nhiêu shader, vật liệu nào lọt móc. */
export const hookStats = { attached: 0, custom: 0, late: 0, skin: 0, missing: [] };

// ---------------------------------------------------------------------------------------------------------------- GLSL
// Bản đồ vòm trời: phương vị đối xứng quanh mặt trời, cao độ dày mẫu sát chân trời (Hillaire 2020 §5.3). Hàng = √(1 − √(1 − |y|)) thay cho √(asin|y| / 90°): gần như đều theo góc,
// nghịch đảo gọn |y| = v²(2 − v²) (sky.js › F_VIEW). Riêng lệnh asin chiếm 10–12 % thời gian biên dịch của MỌI shader có sương (đo 24/12, mười vòng).
export const GLSL_ATLAS = /* glsl */`
vec2 qhSkyUv(vec3 d, vec2 az) {
  float v = 0.5 + 0.5 * sign(d.y) * sqrt(1.0 - sqrt(max(1.0 - abs(d.y), 0.0)));
  float hl = length(d.xz);
  float c = hl > 1e-4 ? dot(d.xz, az) / hl : 1.0;
  return vec2(sqrt(clamp(0.5 - 0.5 * c, 0.0, 1.0)), v);
}`;

const PARS = /* glsl */`
#define QH 1
uniform highp vec4 qhU[${N_U}];
uniform highp sampler2DArray qhField;
uniform highp sampler2D qhScreen;
`;

export const FOG_FN = /* glsl */`
${GLSL_ATLAS}
vec3 qhSkyLut(vec3 d) {
  // lớp ghép: vòm trời nằm ở gốc (0,5 · 0,5), rộng misc.w × 0,5625·misc.w điểm ảnh trên lớp cỡ misc.z
  vec2 px = vec2(1.0, 0.5625) * qhU[${I.misc}].w, uv = clamp(qhSkyUv(d, qhU[${I.az}].xy) * px, vec2(0.5), px - 0.5) / qhU[${I.misc}].z;
  return textureLod(qhField, vec3(0.5 + uv, 4.0), 0.0).rgb;
}
// màu «không khí» theo hướng nhìn: vật càng xa càng tan vào ĐÚNG màu trời ở phía sau nó
vec3 qhAirColor(vec3 dir) {
  vec3 d = normalize(vec3(dir.x, max(dir.y, 0.018), dir.z));
  vec3 sky = qhSkyLut(d) * qhU[${I.sky}].rgb * qhU[${I.sky}].w;
  return mix(sky, qhU[${I.art}].rgb, qhU[${I.art}].w);
}
vec3 qhAirT(vec3 off, float dist) {
  float H = qhU[${I.fog}].y, k = off.y * H;
  float e0 = exp(-max(qhU[${I.cam}].y + 6.0, 0.0) * H);
  float avg = abs(k) < 1e-3 ? 1.0 - 0.5 * k : (1.0 - exp(-clamp(k, -30.0, 30.0))) / k;
  float tm = qhU[${I.fog}].x * dist * min(e0 * avg, 4.0);
  vec3 tr = vec3(0.428, 1.0, 2.441) * qhU[${I.fog}].z * dist;
  return max(exp(-(tr + tm)), vec3(1.0 - qhU[${I.fog}].w));
}
vec3 qhAerial(vec3 col, vec3 off) {
  float dist = length(off);
  vec3 T = qhAirT(off, dist), A = qhAirColor(off / max(dist, 1e-3));
  // nhìn thẳng mặt trời thấp: lớp không khí ngắn trước nhà cửa không thể chói bằng cả bầu trời sau nó → nén mềm, xa thì trả lại để chân trời vẫn liền
  A *= mix(1.0 / (1.0 + max(max(A.r, max(A.g, A.b)) - 0.55, 0.0) * 1.1), 1.0, smoothstep(1500.0, 7000.0, dist));
  return col * T + A * (1.0 - T);
}
`;

// Trường thế giới (bóng xa, độ thoáng trời, hắt sáng, đèn đêm) + ảnh màn hình khung trước (AO, bóng tiếp xúc)
const LIGHT_FN = /* glsl */`
// QH_BE_PHAP: vật liệu bẻ pháp tuyến theo ảnh vân (kể cả bằng mã riêng: đất QH_OWN, nước, đá). Trường bóng xa và độ thoáng phải hỏi bằng pháp tuyến GỐC: chỗ hỏi lệch theo
// pháp tuyến tới 1,4 m, bẻ theo từng điểm ảnh thì mỗi điểm hỏi một nơi → mặt cỏ, mặt đất thành vụn sáng tối cỡ một điểm ảnh, lấp lánh khi quay máy (đo 24/12).
#if defined( USE_NORMALMAP ) || defined( USE_BUMPMAP ) || defined( QH_OWN ) || defined( QH_WATER ) || ( defined( QH_ROCK ) && ! defined( DOUBLE_SIDED ) )
#define QH_BE_PHAP
#endif
float gQhAO = 1.0, gQhCS = 1.0, gQhV = 1.0, gQhB = 0.0, gQhG = 0.0, gQhLeaf = 0.0, gQhSkin = 0.0, gQhRS = 0.0, gQhKe = 1.0, gQhBien = 0.0; vec3 gQhLeafT = vec3(1.10, 1.22, 0.42);
vec2 gQhS = vec2(-1e5); vec3 gQhW = vec3(0.0), gQhN = vec3(0.0, 1.0, 0.0);
float qhZa(vec4 s) { return exp2(dot(s.ba, vec2(65280.0, 255.0)) / 65535.0 * 16.0 - 2.0); }
vec3 qhScreenAt(vec3 w) {
  vec4 c = mat4(qhU[${I.vp}], qhU[${I.vp + 1}], qhU[${I.vp + 2}], qhU[${I.vp + 3}]) * vec4(w, 1.0);
  if (c.w < 0.05) return vec3(1.0, 1.0, 0.0);
  vec2 uv = c.xy / c.w * 0.5 + 0.5;
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec3(1.0, 1.0, 0.0);
  ivec2 p = ivec2(uv * qhU[${I.scr}].xy); vec4 s = texelFetch(qhScreen, p, 0);
  float ok = 1.0 - smoothstep(0.02, 0.07, abs(qhZa(s) - c.w) / c.w); vec3 r = vec3(mix(vec2(1.0), s.rg, ok), ok);
  #if !defined( QH_LEAF ) && !defined( USE_ALPHATEST )
  if (ok < 0.5 && qhU[${I.scr}].x > 8.0) { // chỗ vừa lộ ra sau lưng người, thú đang động: khung trước còn bị che nên không có số → mượn của điểm cùng hàng, cùng độ sâu. Trước 24/12 coi như không khuất: bóng sáng mờ kéo theo chân người chạy
    vec3 t = vec3(0.0); float u = qhU[${I.scr}].x / 800.0; int R = int(qhU[${I.scr}].x) - 1;
    for (int i = 0; i < 4; i++) { vec4 q = texelFetch(qhScreen, ivec2(clamp(p.x + int((i < 2 ? 7.0 : 16.0) * u) * ((i & 1) * 2 - 1), 0, R), p.y), 0); float m = (1.0 - smoothstep(0.02, 0.07, abs(qhZa(q) - c.w) / c.w)) * (i < 2 ? 3.0 : 1.0); t += vec3(q.rg * m, m); }
    if (t.z > 0.3) r = vec3(mix(t.xy / t.z, s.rg, ok), 1.0);
  }
  #endif
  return r;
}
void qhPrepare(vec3 w, vec3 n) {
  gQhW = w; gQhN = n;
  if (qhU[${I.misc}].x < 0.5) return;
  float cao = smoothstep(60.0, 200.0, w.y) * 0.62 + smoothstep(290.0, 430.0, w.y) * 0.95; gQhB = cao; // trên cao: đáy đảo bay, đá treo nhận nắng hắt từ mặt đất bên dưới; trên tầng mây 345 m thì thêm mặt mây trắng
  vec3 sc = qhScreenAt(w);
  gQhAO = mix(1.0, sc.x, qhU[${I.amb}].x) * gQhKe; gQhCS = mix(1.0, sc.y, qhU[${I.amb}].y);
  // lệch theo pháp tuyến: tường quay về phía nắng không tự lấy bóng của chính khối nhà mình
  vec4 lv = qhU[${I.L0}]; float ly = 0.0;
  #ifdef QH_XA
    float lech = 2.6; // nhà xa: hộp nhà mình trong trường cao độ phủ cả diềm mái (0,9 m) + nửa ô chéo → đứng ra ngoài hẳn mới lấy bóng
  #else
    float lech = lv.w * 1.4;
  #endif
  vec2 p = w.xz + n.xz * lech, uv = (p - lv.xy) * lv.z, a = abs(uv - 0.5);
  if (max(a.x, a.y) > 0.49) { lv = qhU[${I.L1}]; ly = 2.0; p = w.xz + n.xz * lv.w * 1.2; uv = (p - lv.xy) * lv.z; a = abs(uv - 0.5); if (max(a.x, a.y) > 0.495) return; }
  vec4 st = textureLod(qhField, vec3(uv, ly), 0.0), sn = textureLod(qhField, vec3(uv, ly + 1.0), 0.0);
  // hộp công trình lấy đỉnh cao nhất của cả nhà: mái dốc nằm DƯỚI đỉnh hộp nên không được để hộp nhà mình che mái mình
  float y = max(w.y, st.r + 0.05), own = smoothstep(0.12, 0.38, n.y) * step(st.r + 0.32 * (st.a - st.r), y) * step(1.2, st.a - st.r);
  y = mix(y, max(y, st.a), own);
  gQhG = st.r; gQhS = sn.rg - y; gQhB = max(sn.b * (1.0 - min(cao, 1.0)), cao);
  float up = clamp((y - st.r) / max(st.b, 1.0), 0.0, 1.0);
  gQhV = mix(1.0, mix(st.g, 1.0, up * up * (3.0 - 2.0 * up)), qhU[${I.amb}].z);
}
// k: 0 = trong vùng bản đồ bóng gần, 1 = ra ngoài
float qhSunVis(float k) {
  if (qhU[${I.misc}].x < 0.5) return 1.0;
  float nearS = 1.0 - smoothstep(0.45, 1.75, gQhS.x), far = 1.0 - smoothstep(0.45, 1.75, gQhS.y);
  float v = mix(far, nearS, k);
  v = mix(1.0, v, qhU[${I.light}].w);
  // bóng mây trôi trên mặt đất
  vec4 cl = qhU[${I.cloud}];
  if (cl.w > 0.0) {
    vec2 q = (gQhW.xz + cl.xy) * cl.z;
    if (all(greaterThan(q, vec2(0.004))) && all(lessThan(q, vec2(0.996)))) v *= mix(1.0, textureLod(qhField, vec3(vec2(0.5, 0.75) + q * 0.25, 4.0), 0.0).r, cl.w);
  }
  return v * gQhCS;
}
vec3 qhAOTint(float ao, vec3 alb) { // AO nhiều lần dội (Jimenez 2016): vật sáng màu không bị xám bẩn ở khe
  vec3 a = 2.0404 * alb - 0.3324, b = -4.7951 * alb + 0.6417, c = 2.7552 * alb + 0.6903;
  return max(vec3(ao), ((ao * a + b) * ao + c) * ao);
}
// nắng hắt từ mặt đất và tường quanh đó
vec3 qhBounce() {
  float side = 0.5 - 0.5 * gQhN.y;
  return qhU[${I.bounce}].rgb * gQhB * (side + 0.55 * (1.0 - gQhV));
}
// trường đèn: cả nghìn đèn lồng gộp thành MỘT đèn giả cho mỗi điểm. Trả độ rọi vuông góc; ld = hướng tới đèn, dk = độ đồng hướng (0 toả đều … 1 một ngọn)
// Hai lớp gần giữ tổng có trọng số độ sáng của: màu · cự ly ngang | vectơ lệch (m) · độ cao đèn → một ngọn đèn cho ĐÚNG hướng và ĐÚNG suy giảm theo cự ly ba chiều
vec3 qhLamps(out vec3 ld, out float dk) {
  vec4 L = qhU[${I.lamp}], R = qhU[${I.lreg}], F = qhU[${I.L1}];
  vec2 uv = (gQhW.xz - R.xy) * R.z, a = abs(uv - 0.5), q = clamp(uv, vec2(0.002), vec2(0.998)) * 0.5, uf = (gQhW.xz - F.xy) * F.z, af = abs(uf - 0.5);
  float nr = 1.0 - smoothstep(0.42, 0.48, max(a.x, a.y)), fr = (1.0 - nr) * R.w * step(max(af.x, af.y), 0.49), h = gQhW.y - mix(L.z, gQhG, R.w);
  vec4 c = textureLod(qhField, vec3(q, 4.0), 0.0), d = textureLod(qhField, vec3(q + vec2(0.5, 0.0), 4.0), 0.0);
  float w = 1.0 / max(d.w, 1e-4), dh = d.z - h, rm = c.a * w, r2 = rm * rm, e2 = r2 + dh * dh;
  vec3 v = vec3(d.x * w, dh, d.y * w); dk = clamp(length(v) / sqrt(e2 + 1e-3), 0.0, 1.0) * nr; ld = normalize(v + vec3(0.0, 0.01, 0.0));
  return (c.rgb * nr * min((r2 + 8.0) / (e2 + 1.6), 2.4) + textureLod(qhField, vec3(clamp(uf, vec2(0.002), vec2(0.998)) * 0.5 + vec2(0.0, 0.5), 4.0), 0.0).rgb * fr * exp(-max(h - 3.0, 0.0) * 0.2)) * L.x;
}
${cuaSo(I)}
// bóng mềm người chơi dưới đèn: tia tới đèn gặp viên con nhộng 1,7 m (cự ly gần nhất giữa tia và đoạn thẳng)
float qhCap(vec3 l) {
  vec4 H = qhU[${I.hero}]; vec3 o = gQhW - H.xyz - vec3(0.0, 0.28, 0.0); float D = dot(l, o), s = clamp((o.y - l.y * D) / max(1.0 - l.y * l.y, 1e-3), 0.0, 1.18), t = max(l.y * s - D, 0.04);
  return mix(1.0, smoothstep(-0.05 - t * 0.10, 0.03 + t * 0.10, length(o + l * t - vec3(0.0, s, 0.0)) - 0.25), H.w);
}
`;

const PROLOGUE = /* glsl */`
#if defined( USE_FOG )
{
  mat3 qhV3 = mat3( viewMatrix );
  #ifdef QH_DA_LAY
    gQhN = normalize( geometryNormal * qhV3 ); // khối chi tiết (surface.js) đã đọc trường: chỉ cập nhật pháp tuyến. Gọi lần hai thì trình biên dịch chép đôi cả khối (đo 23/12: 1.323 → 1.228 lệnh)
  #elif defined( QH_BE_PHAP ) // hỏi bóng xa theo mặt tường THẬT: lệch theo pháp tuyến đã bẻ thì mép gạch «ngẩng lên» hỏi trúng chỗ có nắng → sọc trắng giữa bóng râm (mức thấp, 23/12)
    qhPrepare( cameraPosition - vViewPosition * qhV3, normalize( nonPerturbedNormal * qhV3 ) ); gQhN = normalize( geometryNormal * qhV3 );
  #else
    qhPrepare( cameraPosition - vViewPosition * qhV3, normalize( geometryNormal * qhV3 ) );
  #endif
}
#endif
`;

// phản chiếu theo màn hình: thay phần môi trường ở nơi dò trúng; nước luôn soi, đá chỉ soi khi ướt / bóng
const SSR_USE = /* glsl */`
#if defined( QH_SSR ) && defined( USE_FOG ) && defined( RE_IndirectSpecular )
vec4 qhQ = vec4( 0.0 ); float qhRg = material.roughness;
#ifdef QH_WATER // gợn sóng nhỏ hơn điểm ảnh: hai điểm kề soi hai nơi khác hẳn nhau → mặt hồ vỡ vụn. Phần pháp tuyến biến thiên giữa hai điểm ảnh chuyển thành độ nhám (Tokuyoshi 2019) → bóng soi mờ đi đúng mức
{ vec3 a = dFdx( geometryNormal ), b = dFdy( geometryNormal ); float r4 = qhRg * qhRg; r4 *= r4; qhRg = sqrt( sqrt( r4 + min( 0.5 * ( dot( a, a ) + dot( b, b ) ), 0.10 ) ) ); }
#endif
if ( qhU[${I.ssr}].x > 0.0 && qhU[${I.misc}].x > 0.5 && material.roughness < qhU[${I.ssr}].z ) {
	vec3 qhR = reflect( - geometryViewDir, geometryNormal ) * mat3( viewMatrix );
	#ifdef QH_WATER
		qhR.y = max( qhR.y, 0.015 ); qhR = normalize( qhR );
	#endif
	qhQ = qhSSR( gQhW, qhR, qhRg );
}
if ( qhQ.a > 0.002 ) {
	gQhRS = qhQ.a * qhU[${I.ssr}].x * smoothstep( qhU[${I.ssr}].z, qhU[${I.ssr}].z * 0.6, material.roughness );
	radiance = mix( radiance, qhQ.rgb, gQhRS );
	#ifdef USE_CLEARCOAT
		clearcoatRadiance = mix( clearcoatRadiance, qhQ.rgb, gQhRS );
	#endif
}
#endif
`;
// nước: phần trong suốt chỉ áp cho màu khối nước; ánh phản chiếu giữ nguyên độ sáng dù nước nông
const WATER_OUT = /* glsl */`
#if defined( QH_WATER ) && defined( USE_FOG ) && defined( STANDARD )
if ( qhU[${I.misc}].x > 0.5 ) {
	float qhFr = 0.02 + 0.98 * pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 5.0 ), qhA = 1.0 - ( 1.0 - diffuseColor.a ) * ( 1.0 - qhFr );
	outgoingLight = ( totalDiffuse * diffuseColor.a + ( outgoingLight - totalDiffuse ) ) / max( qhA, 1e-3 ); diffuseColor.a = qhA;
}
#endif
`;

const DIR_SHADOW = /* glsl */`
		#if ( UNROLLED_LOOP_INDEX == 0 ) && defined( USE_FOG )
		#if !( defined( QH_XA ) || defined( QH_GRASS ) || defined( QH_OWN ) || defined( QH_WATER ) || defined( QH_ROCK ) ) // những thứ không bao giờ ở trong phòng: khỏi biên dịch mã song cửa (133 lệnh)
		if ( qhU[${I.winS}].w > 0.0 ) directLight.color *= qhWin( gQhW, length( vViewPosition ) * 0.0009 ) * gQhCS; // trong phòng: nắng lọt qua song cửa
		else
		#endif
		{
			#if defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 )
				vec2 qhC = abs( vDirectionalShadowCoord[ 0 ].xy / vDirectionalShadowCoord[ 0 ].w - 0.5 ) * 2.0;
				directLight.color *= qhSunVis( receiveShadow ? smoothstep( 0.80, 0.97, max( qhC.x, qhC.y ) ) : 1.0 );
			#else
				directLight.color *= qhSunVis( 1.0 );
			#endif
		}
		#if ( defined( QH_DETAIL ) || defined( USE_NORMALMAP_TANGENTSPACE ) ) && !defined( QH_LEAF )
		if ( gQhLeaf <= 0.0 ) { // mặt quay lưng với nắng mà mạch gạch bẻ pháp tuyến ngược lên vẫn «bắt nắng» → vệt sáng giữa bóng râm. Chiang 2019 (Taming the Shadow Terminator): tắt êm theo pháp tuyến CHƯA bẻ
			float qhG = clamp( dot( nonPerturbedNormal, directLight.direction ) / max( dot( geometryNormal, directLight.direction ) * dot( nonPerturbedNormal, geometryNormal ), 1e-4 ), 0.0, 1.0 ); directLight.color *= qhG * ( 1.0 + qhG - qhG * qhG );
		}
		#endif
		#endif
`;

// lá mỏng: nắng xuyên qua phiến lá (mặt khuất nắng sáng lên màu vàng lục) + rực khi nhìn ngược nắng
const TRANSLUCENT = /* glsl */`
		#if ( UNROLLED_LOOP_INDEX == 0 ) && defined( USE_FOG )
		if ( gQhLeaf > 0.0 ) {
			float qhBk = saturate( dot( - geometryViewDir, directLight.direction ) ), qhNb = saturate( 0.30 - 0.70 * dot( geometryNormal, directLight.direction ) );
			reflectedLight.directDiffuse += directLight.color * ( qhNb * 0.62 + qhBk * qhBk * qhBk * qhBk * 1.5 ) * gQhLeaf * gQhLeafT * BRDF_Lambert( material.diffuseColor );
		}
		#ifdef USE_SKINNING
		if ( gQhSkin > 0.0 ) { // máu dưới da: ánh sáng lan qua ranh sáng–tối, phần lan chỉ còn đỏ
			float qhNl = dot( geometryNormal, directLight.direction ), qhWr = saturate( ( qhNl + 0.42 ) / 1.42 );
			reflectedLight.directDiffuse += directLight.color * max( vec3( 0.0 ), qhWr * qhWr * vec3( 1.05, 0.98, 0.95 ) - saturate( qhNl ) ) * vec3( 1.0, 0.36, 0.22 ) * gQhSkin * qhU[${I.chr}].x * BRDF_Lambert( material.diffuseColor );
		}
		#endif
		#endif
`;

const INDIRECT = /* glsl */`
#if defined( RE_IndirectDiffuse ) && defined( USE_FOG )
if ( qhU[${I.misc}].x > 0.5 ) {
	vec3 qhAlb = material.diffuseColor;
	#ifdef QH_THAN
		gQhAO = max( gQhAO, 0.55 * gQhSkin ); // da trong cổ chữ V: khe nông, hở ra trước, da lại tán sáng, mà AO màn hình cho 0 → nâu đen như râu. Phải đặt ở đây: qhPrepare chạy trước khi biết điểm nào là da
	#endif
	reflectedLight.indirectDiffuse *= qhAOTint( gQhAO * mix( 1.0, gQhV, 0.9 ), qhAlb );
	reflectedLight.indirectDiffuse += qhBounce() * mix( 1.0, gQhAO, 0.8 ) * BRDF_Lambert( qhAlb );
	if ( qhU[${I.lamp}].x > 0.002 ) {
		vec3 qhLw; float qhDk; vec3 qhLc = qhLamps( qhLw, qhDk ) * mix( 1.0, gQhAO, 0.7 );
		#ifndef USE_SKINNING
			qhLc *= mix( 1.0, qhCap( qhLw ), qhDk );
		#endif
		#ifdef USE_SKINNING // người: đèn treo trên cao, mặt hơi cúi thì tối hơn ngực áo tới 6 lần. Da tán xạ kéo sáng qua mép tối; sàn hắt đèn ngược lên cằm, má
			#ifdef QH_NGUOI
				float qhDa9 = 1.0;
			#else
				float qhDa9 = gQhSkin;
			#endif
			#ifdef QH_DAU
				float qhKh = gDao;
			#else
				float qhKh = gQhAO;
			#endif
			float qhNL = dot( gQhN, qhLw ), qhVg = mix( saturate( qhNL * 0.87 + 0.13 ), saturate( qhNL * 0.68 + 0.32 ), qhDa9 );
			reflectedLight.indirectDiffuse += qhLc * qhKh * ( 0.5 - 0.5 * gQhN.y ) * vec3( 0.26, 0.195, 0.135 ) * BRDF_Lambert( qhAlb );
		#else
			float qhVg = max( saturate( dot( gQhN, qhLw ) * 0.87 + 0.13 ), gQhLeaf * 0.5 );
		#endif
		reflectedLight.directDiffuse += qhLc * mix( 0.45, qhVg, qhDk ) * BRDF_Lambert( qhAlb );
		#ifdef STANDARD
		{ // vệt bóng của đèn: GGX rút gọn, đèn lồng rộng nên không nhọn hơn 0,04
			vec3 l = ( viewMatrix * vec4( qhLw, 0.0 ) ).xyz; float al = material.roughness * material.roughness + 0.04, a2 = al * al, nh = saturate( dot( geometryNormal, normalize( l + geometryViewDir ) ) ), qd = nh * nh * ( a2 - 1.0 ) + 1.0;
			reflectedLight.directSpecular += qhLc * saturate( dot( geometryNormal, l ) ) * material.specularColor * ( min( a2 / ( PI * qd * qd ), 24.0 ) * 0.25 * qhDk );
		}
		#endif
	}
	#if defined( STANDARD ) && defined( USE_ENVMAP )
		reflectedLight.indirectSpecular *= mix( computeSpecularOcclusion( saturate( dot( geometryNormal, geometryViewDir ) ), gQhAO * mix( 1.0, gQhV, 0.75 ), material.roughness ), 1.0, gQhRS );
	#endif
	#if NUM_HEMI_LIGHTS > 0
		if ( gQhLeaf > 0.0 ) reflectedLight.indirectDiffuse += hemisphereLights[ 0 ].skyColor * gQhLeafT * ( gQhLeaf * 0.42 * mix( 1.0, gQhV, 0.8 ) * gQhAO ) * BRDF_Lambert( qhAlb ); // trời sáng xuyên phiến lá: lòng tán không đen kịt
	#endif
	#if defined( USE_SKINNING ) && ( NUM_HEMI_LIGHTS > 0 ) && !defined( QH_NGUOI )
	{ // viền trời: tách người khỏi nền; vải nhận thêm lớp lông tơ óng ở góc xiên
		float qhNv = saturate( dot( geometryNormal, geometryViewDir ) ), qhF = pow( 1.0 - qhNv, 3.0 ), qhUpK = 0.35 + 0.65 * saturate( gQhN.y * 0.6 + 0.5 );
		vec3 qhSky = hemisphereLights[ 0 ].skyColor * RECIPROCAL_PI * mix( 1.0, gQhV, 0.8 ) * gQhAO;
		reflectedLight.indirectDiffuse += qhSky * qhF * qhUpK * ( qhU[${I.chr}].y * mix( vec3( 0.32 ), qhAlb, 0.55 ) + qhU[${I.chr}].z * ( 1.0 - gQhSkin ) * qhAlb );
	}
	#endif
}
#endif
`;

// Đường cong hiển thị khi vẽ thẳng ra màn hình (mức thấp, không có đường ống hậu kỳ): GT7 theo kênh, đã rút gọn
export const GLSL_CURVE = /* glsl */`
vec3 qhCurve( vec3 x ) { // đỉnh 2,5 · α 0,25 · giữa 0,538 · tuyến tính 0,444 · chân 1,28 (Polyphony, SIGGRAPH 2025)
  const float P = 2.5, m = 0.538, l = 0.444, k = ( l - 1.0 ) / ( 0.25 - 1.0 );
  vec3 w = smoothstep( vec3( 0.0 ), vec3( m ), x );
  vec3 toe = m * pow( max( x, vec3( 0.0 ) ) / m, vec3( 1.28 ) );
  vec3 lin = mix( toe, x, w );
  vec3 sh = P * l + P * k - P * k * exp( l / k ) * exp( -x / ( k * P ) );
  return mix( lin, sh, step( vec3( l * P ), x ) ) / P;
}`;

// ------------------------------------------------------------------------------------------------------------- cài đặt
let installed = false, shadowBase = '';
/** Bóng mềm dần (PCSS) hay PCF của three. Gọi trước lần biên dịch đầu tiên. */
export const shadowMode = (soft) => { THREE.ShaderChunk.shadowmap_pars_fragment = shadowBase + shadow(I, soft); };
const FN = Symbol('qh.fn'), RAW = Symbol('qh.raw');
const wraps = new WeakMap(), tagged = new WeakSet(), CO0 = new Float32Array(44);

function attach(sh, m) {
  const u = sh.uniforms; if (!u || u.qhU) return;
  if (sh.skinning) { hookStats.skin++; sh.fragmentShader = `#define USE_SKINNING\n${m?.defines && 'QH_NGUOI' in m.defines ? '' : 'varying vec4 vQhDa;\n#define QH_MAU\ncentroid varying vec4 vQhMau;\nuniform vec4 qhDa;\nuniform vec4 qhDaCu;\nuniform vec4 qhNv;\nuniform float qhCo[ 44 ];\nuniform vec3 qhVn[ 3 ];\n'}${sh.fragmentShader}`; if (m) for (const k of ['qhDa', 'qhDaCu', 'qhNv']) { if (!m.userData[k]?.value?.isVector4) m.userData[k] = { value: new THREE.Vector4(0, 0, 0, 0) }; u[k] = m.userData[k]; } if (m) { if (!(m.userData.qhCo?.value instanceof Float32Array)) m.userData.qhCo = { value: CO0 }; u.qhCo = m.userData.qhCo; u.qhVn = oVai(m); } } // qhNv: nếp vải (nguoi-nep.js) · qhVn: màu vải dệt sau khi nhuộm, độ sáng da tay · qhCo: đường viền cổ áo · qhDa: màu da mặt mới áp cho tay, ngực của thân cũ (nguoi.js › mauTay)
  // USE_SKINNING: three chỉ khai báo cờ này cho phần đỉnh → trước 23/12 mọi nhánh da / vải ở phần điểm ảnh im lặng không chạy
  u.qhU = U.qhU; u.qhField = U.qhField; u.qhScreen = U.qhScreen; u.qhPrev = U.qhPrev; u.qhZ = U.qhZ; u.qhNz = U.qhNz; hookStats.attached++;
}
/**
 * Vật liệu người cũ (characters.js) cộng thẳng hai lượng sáng CỐ ĐỊNH vào ảnh: «tán xạ da» 0,16 × màu và viền trắng ấm 0,12–0,22, giờ nào cũng như giờ nào.
 * Áo trắng ban ngày sáng 0,23–0,28 (đo HDR) nên viền chìm; ban đêm áo chỉ còn 0,026–0,080, viền sáng gấp 1,5–4,5 lần chính cái áo → người như hình cắt dán (24/12).
 * Tán xạ da: nhân với ánh sáng da thật sự nhận. Viền: bỏ, vì «viền trời» ở QH_LIGHT làm đúng việc đó theo màu trời từng giờ.
 */
export const SANG_CO_DINH = [
  ['outgoingLight += diffuseColor.rgb * vec3(1.0, 0.55, 0.42) * hqSkin * 0.16;', 'outgoingLight += totalDiffuse * vec3(1.0, 0.55, 0.42) * hqSkin * 0.16;'],
  ['outgoingLight += vec3(1.0, 0.94, 0.84) * rim * (0.12 + 0.1 * hqSkin); }', '}'],
];
function sangThat(sh) { let F = sh.fragmentShader, n = 0; for (const [a, b] of SANG_CO_DINH) if (F.includes(a)) { F = F.replace(a, () => b); n++; } if (n) { sh.fragmentShader = F; hookStats.sangThat = (hookStats.sangThat || 0) + n; } }
/** Thảm cỏ tiên phủ (tienphu/lawn-turf.js) lát ảnh cỏ 13 m nên nhìn từ trên thấy ô vuông lặp → giữ màu chữ ký của phủ, mặt cỏ tính theo toạ độ (surface.js › qhTham) */
const thamCo = (sh) => { if (!sh.fragmentShader.includes('if (uOn > 0.5) {')) return; hookStats.tham = (hookStats.tham || 0) + 1; sh.fragmentShader = `#define QH_THAM\nvec3 gThamC = vec3( 0.0 );\n${sh.fragmentShader.replace('if (uOn > 0.5) {', 'gThamC = diffuseColor.rgb;\nif (uOn > 9.0) {')}`; };
/**
 * Cỏ Blender của game (flora/*.js) còn dùng ở mức thấp và điện thoại. Ba chỗ phải hợp với cách tô mới:
 *  · mã gốc đặt lại `normal` sau khi three đã lật nó cho mặt sau, còn pháp tuyến gốc vẫn lật → phép tắt nắng theo mặt phẳng (Chiang) coi mặt sau lá là khuất nắng: lá đen thui (24/12);
 *  · lá không phải tường: bỏ nổi khối, bùn, rêu (QH_GRASS), đặt độ xuyên sáng của lá;
 *  · sắc lá qua cùng phép «lục neon → lục cỏ thật» với mặt đất, không thì bụi cỏ sáng hơn nền như dán vào. Hoa giữ màu cánh, chỉ đổi phần xanh.
 */
const coCu = (sh) => {
  const F = sh.fragmentShader; if (!F.includes('centroid varying vec3 vGCol')) return; hookStats.coCu = (hookStats.coCu || 0) + 1; const hoa = F.includes('seasonalFlowerTint');
  sh.fragmentShader = `#define QH_GRASS\n#define QH_LEAF\n${F.replace('normal = normalize(vNormal);', 'normal = normalize(vNormal); nonPerturbedNormal = normal;').replace('#include <alphamap_fragment>', `#ifdef QH_LIGHT
if ( qhU[${I.misc}].x > 0.5 ) { float k = qhGreenK( diffuseColor.rgb ); ${hoa ? 'diffuseColor.rgb = qhGreen( diffuseColor.rgb, k, qhU[' + I.surf + '].w );' : 'diffuseColor.rgb = qhGreen( diffuseColor.rgb, mix( 0.55, 1.0, k ), clamp( qhU[' + I.surf + '].w + ( vGH - 0.5 ) * 0.3, 0.0, 1.0 ) ) * mix( 0.80, 1.40, vGH );'} gQhLeaf = 0.30; gQhLeafT = vec3( 1.10, 1.16, 0.55 ); }
#endif
#include <alphamap_fragment>`)}`;
};
const HOA = new Set([0xe85a7a, 0xf2a6c0, 0xe8a02a]); // màu bồn hoa theo mùa (tienphu/mats.js › flower)
const tagVuon = (m) => { if (!m.isMeshStandardMaterial) return; if (m.name === 'estate_fixtures_baked_PBR') m.defines.QH_GAN = ''; if (m.map) return; const h = m.color.getHex(); if (m.roughness === 0.8 && HOA.has(h)) m.defines.QH_BON = ''; else if (m.roughness === 0.95 && h === 0x3f6b3a) m.defines.QH_GIAU = ''; };
/**
 * Áo nhuộm (characters.js › hq_recolor). Ngưỡng chọn vải (KEYS) và bảng màu ghi theo sRGB, shader lại so và tô trên màu tuyến tính → chỉ bắt được 0–55 % diện tích áo, phần sót giữ màu gốc thành vết loang như quét sơn
 * (đo 24/12, tuyến tính → sRGB: npc_lao 33 → 69 %, npc_nu 50 → 93 %, master 0 → 79 %, npc_merchant 0 → 63 %). Ở đây so và tô trong sRGB, mép mặt nạ mềm, và chỉ nhuộm chỗ có NHÃN VẢI (nguoi-cat.js › ganVai → vQhMau.w:
 * 1 vải · 0,75 đỉnh chung · 0,5 da, tóc, mũ): so trong sRGB mà không có nhãn thì da mặt nhạt màu cũng thành «vải trắng», áo lem lên mặt. Lưới chưa có nhãn (0: iPhone, vài khung đầu) giữ nguyên phép cũ.
 * Màu đích kéo về dải vải nhuộm thật: S 0,82 → 0,65, V 0,80 → 0,70 (lụa đỏ đo được ~0,64 / 0,70); để nguyên thì đỏ, lục trên cả tấm áo thành màu nguyên chất (ART_BIBLE §5 cấm). qhNhuom: cùng phép cho vải dệt mới (surface.js).
 * Tắt: ?qhoff=nhuom.
 */
export const NHUOM = [
  ['float robe = uTint.x * max(hq_key(hsv, uKR), hq_neut(hsv, uNR));', 'float qhV = vQhMau.w, qhT = smoothstep( 0.80, 0.97, qhV ); bool qhN = qhV > 0.25; float qhKd = qhN ? smoothstep( 0.55, 0.72, qhV ) : 1.0; vec3 qhS = qhN ? hq_rgb2hsv( qhMa( diffuseColor.rgb ) ) : hsv;\n  float robe = uTint.x * qhKd * max( qhKey( qhS, uKR, qhT ), qhNeu( qhS, uNR, qhT ) );'],
  ['float nSashHit = hq_neut(hsv, uNS);', 'float nSashHit = qhKd * qhNeu( qhS, uNS, qhT );'],
  ['float sashKeyHit = hq_key(hsv, uKS);', 'float sashKeyHit = qhKd * qhKey( qhS, uKS, qhT );'],
  [/if \(robe > 0\.5\) \{[^}]*\} else if \(sash > 0\.5\) \{[^}]*\}/, '{ bool d = sash > robe; float w = max( robe, sash ); diffuseColor.rgb = mix( diffuseColor.rgb, qhDoi( qhS, d ? mix( uAcc, uUpp, hasUpp * nSashHit ) : uPri, d ? vec2( uRef.y, uFull.y ) : vec2( uRef.x, uFull.x ), qhN ), w ); hqCloth = w; }'],
];
const HAM_NHUOM = `vec3 qhMa( vec3 c ) { return pow( max( c, vec3( 0.0 ) ), vec3( 0.4545 ) ); }
float qhKey( vec3 h, vec4 k, float t ) { return ( 1.0 - smoothstep( k.y, k.y * mix( 1.5, 2.2, t ) + 0.004, hq_hd( h.x, k.x ) ) ) * smoothstep( k.z * 0.62, k.z, h.y ) * smoothstep( k.w * 0.45, k.w, h.z ) * ( 1.0 - hq_skin_hue( h ) * ( 1.0 - t ) ); }
float qhNeu( vec3 h, vec4 k, float t ) { return k.w * ( 1.0 - smoothstep( k.x, k.x * mix( 1.35, 1.7, t ) + 0.01, h.y ) ) * smoothstep( k.y * 0.70, k.y, h.z ) * ( 1.0 - smoothstep( k.z, k.z + 0.08, h.z ) ) * ( 1.0 - hq_skin_hue( h ) * ( 1.0 - t ) ); }
vec3 qhDoi( vec3 h, vec3 t, vec2 k, bool n ) { if ( n ) { t.z *= 1.0 - 0.15 * t.y; t.y *= 1.0 - 0.25 * t.y; } vec3 q = hq_recolor( h, t, k.x, k.y ); return n ? pow( max( q, vec3( 0.0 ) ), vec3( 2.2 ) ) : q; }
`;
/** Mí mắt của đầu CŨ (characters.js › hq_lid): có đầu mới thì không ai thấy nữa. Bỏ hai lời gọi là bỏ tám lần đọc ảnh, và hai loại rig mí thành cùng một mã (nguoi.js › chungMa). */
export const MI_CU = /if \(uBlink > 0\.002\) \{[^}]*\}/;
const coDoan = (F, a) => (typeof a === 'string' ? F.includes(a) : a.test(F)), bangMau = new WeakMap(); // vật liệu người → bộ uniform màu nhuộm của nó
/** Ô uniform qhVn của một vật liệu người: [vải, đai, (độ sáng bàn tay, –, –)]. Ai đến trước (biên dịch hay nguoi.js › mauTay) thì tạo */
export const oVai = (m) => (m.userData.qhVn?.value?.[2]?.isVector3 ? m.userData.qhVn : (m.userData.qhVn = { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(1, 0, 0)] }));
/** Màu vải dệt sau khi nhuộm → qhVn. Gọi khi vừa biên dịch (có uniform) và khi vừa có màu vải gốc (nguoi.js › mauTay): hai việc đến trước sau tuỳ lúc */
export function tinhVai(m) { const V = m.userData.qhVn?.value, c = m.userData.qhCo?.value, u = bangMau.get(m); if (!V?.[1]?.isVector3 || !c) return; const mau = [c[32], c[33], c[34]], dai = [0.084, 0.033, 0.067]; V[0].fromArray(u ? nhuomMau(mau, u) : mau); V[1].fromArray(u ? nhuomMau(dai, u) : dai); hookStats.vai = (hookStats.vai || 0) + 1; }
const nhuom = (sh, m) => {
  const F = sh.fragmentShader, i = F.lastIndexOf('void main() {'); if (i < 0 || F.startsWith('#define QH_THAN')) return; const nguoi = F.includes('vec3 hq_recolor('); if (!nguoi) return; const co = F.includes('uniform vec4 uKR') && F.includes('vQhMau;') && NHUOM.every(([a]) => coDoan(F, a));
  if (co) { hookStats.nhuom = (hookStats.nhuom || 0) + 1; if (m) bangMau.set(m, sh.uniforms); } else hookStats.nhuomLech = (hookStats.nhuomLech || 0) + 1; if (m) tinhVai(m); if (I.dauCu) return; // máy không dùng đầu mới (iPhone): không lưới nào bị cắt, không có nhãn vải → giữ nguyên shader gốc
  let duoi = F.slice(i).replace(MI_CU, ''); if (co && !I.tatNhuom) for (const [a, b] of NHUOM) duoi = duoi.replace(a, () => b); sh.fragmentShader = `#define QH_THAN\n${F.slice(0, i)}${co ? HAM_NHUOM : ''}${duoi}`;
};
const defWrap = Object.assign(function (sh) { if (!sh?.shaderID) return; attach(sh, this); if (sh.skinning) nhuom(sh, this); }, { [RAW]: null });
function wrapOf(f) {
  if (!f) return defWrap;
  let w = wraps.get(f);
  if (!w) {
    w = function (sh, r) { if (sh?.shaderID) attach(sh, this); const q = f.call(this, sh, r); if (sh?.fragmentShader) { if (sh.shaderID && sh.skinning) { nhuom(sh, this); sangThat(sh); } if (sh.fragmentShader.includes('uTurfMean')) thamCo(sh); coCu(sh); } return q; };
    w[RAW] = f; w.toString = () => f.toString(); wraps.set(f, w); hookStats.custom++;
  }
  return w;
}

// so khớp không phụ thuộc khoảng trắng: bản dựng `three.module.js` đã nén tab / dòng trống trong chunk
const must = (name, from, to) => {
  const s = THREE.ShaderChunk[name], src = from.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
  const m = s && new RegExp(src).exec(s);
  if (!m) { hookStats.missing.push(`${name}: ${from.trim().slice(0, 48)}`); return false; }
  THREE.ShaderChunk[name] = s.slice(0, m.index) + to + s.slice(m.index + m[0].length); return true;
};

/** Cài một lần, trước lần biên dịch đầu tiên. Trả false (không đổi gì) nếu chunk của three khác bản đã kiểm. */
const ROCK = /(^|_)(da|rock|cliff|vach)(_|$)|day_da/i; // tên vật liệu đá trong GLB của game: dao_vua_da, …
export function installHook() {
  if (installed) return true;
  { const t = new THREE.Data3DTexture(noiseData(64), 64, 64, 64); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; t.name = 'qh-nhieu'; U.qhNz.value = t; }
  const C = THREE.ShaderChunk, keep = { ...C };
  C.common += PARS;
  C.skinning_pars_vertex += '\n#ifdef USE_SKINNING\n\tattribute vec4 aDa; varying vec4 vQhDa; attribute vec4 aQhMau; attribute vec4 aVai; attribute vec4 aNgaT; attribute vec4 aNgaB; centroid varying vec4 vQhMau;\n#endif\n'; C.skinning_vertex += '\n#ifdef USE_SKINNING\n\tvQhDa = aDa; vQhMau = vec4( aQhMau.rgb, aVai.x );\n#endif\n';
  // --- pháp tuyến theo dáng (nguoi-phap.js): đạo hàm của mặt vải ĐÃ biến dạng, kể cả phần do trọng số xương đổi dần; lưới không có hai thuộc tính thì ra đúng pháp tuyến cũ
  must('skinnormal_vertex', 'skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix; objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz; #ifdef USE_TANGENT objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz; #endif', `{
		vec4 gT = aNgaT - vec4( 0.0, 0.0, 0.0, 1.0 ), gB = aNgaB - vec4( 0.0, 0.0, 0.0, 1.0 ), q0 = bindMatrix * vec4( position, 1.0 );
		vec3 p0 = ( skinMatrix * q0 ).xyz, dX = ( boneMatX * q0 ).xyz - p0, dY = ( boneMatY * q0 ).xyz - p0, dZ = ( boneMatZ * q0 ).xyz - p0, dW = ( boneMatW * q0 ).xyz - p0;
		vec3 n0 = normalize( objectNormal ); float sg = n0.z >= 0.0 ? 1.0 : - 1.0, h = - 1.0 / ( sg + n0.z ), k = n0.x * n0.y * h; // hệ trục Duff 2017, y hệt nguoi-phap.js
		vec3 t0 = vec3( 1.0 + sg * n0.x * n0.x * h, sg * k, - sg * n0.x ), b0 = vec3( k, sg + n0.y * n0.y * h, - n0.y );
		mat3 qM = mat3( skinMatrix ) * mat3( bindMatrix ), qI = mat3( bindMatrixInverse );
		vec3 t1 = qM * t0 + dX * gT.x + dY * gT.y + dZ * gT.z + dW * gT.w, b1 = qM * b0 + dX * gB.x + dY * gB.y + dZ * gB.z + dW * gB.w, n1 = determinant( mat3( boneMatX ) ) < 0.0 ? cross( b1, t1 ) : cross( t1, b1 ); // thú, người bản soi gương (tỉ lệ âm): tích có hướng đổi dấu
		#ifdef USE_TANGENT
			objectTangent = qI * ( t1 * dot( objectTangent, t0 ) + b1 * dot( objectTangent, b0 ) );
		#endif
		objectNormal = qI * ( dot( n1, n1 ) > 1e-20 * dot( t1, t1 ) * dot( b1, b1 ) ? normalize( n1 ) : qM * n0 );
	}
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;`);
  // chốt ở điểm ảnh: pháp tuyến nội suy lệch mặt tam giác THẬT quá ~70° (mép gấp, chỗ một đỉnh chịu hơn bốn xương) thì kéo về; không có chốt này mặt lót áo phản chiếu trọn bầu trời, thành mảng bìa xám
  must('normal_fragment_begin', '#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) #ifdef USE_TANGENT', `#if defined( QH_MAU ) && defined( STANDARD ) && ! defined( FLAT_SHADED )
	{ vec3 g = cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ); float l = length( g ); if ( l > 0.0 ) { g /= l; float d = dot( normal, g ); if ( d < 0.35 ) normal = normalize( normal + g * ( 0.35 - d ) ); } }
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT`);
  C.map_fragment += '\n#if defined( QH_MAU ) && defined( USE_MAP ) && defined( STANDARD )\n\tif ( vQhMau.r + vQhMau.g + vQhMau.b > 0.012 ) diffuseColor.rgb = diffuse * vQhMau.rgb * vQhMau.rgb; // lưới xa rách UV: màu đọc sẵn ở đỉnh (nguoi-xa.js)\n#endif\n';
  // --- sương: phối cảnh không khí theo hướng nhìn
  C.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying highp vec3 vQhOff;\n\tvarying highp vec3 vQhLoc;\n#endif\n';
  // vQhLoc: toạ độ của chính vật, tính bằng mét (đã nhân tỉ lệ) — vân bề mặt bám theo vật khi nó di chuyển
  C.fog_vertex = `#ifdef USE_FOG
	vQhOff = mvPosition.xyz * mat3( viewMatrix );
	{ vec3 qs = vec3( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ), length( modelMatrix[ 2 ].xyz ) );
	#ifdef USE_INSTANCING
		qs *= vec3( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 1 ].xyz ), length( instanceMatrix[ 2 ].xyz ) );
	#endif
	vQhLoc = position * qs; }
#endif
`;
  C.fog_pars_fragment = `#ifdef USE_FOG\n\tuniform vec3 fogColor;\n\t#ifdef FOG_EXP2\n\t\tuniform float fogDensity;\n\t#else\n\t\tuniform float fogNear;\n\t\tuniform float fogFar;\n\t#endif\n\tvarying highp vec3 vQhOff;\n\t#if defined( QH_VONG ) || defined( QH_COT )\n\t\tvarying highp vec3 vQhLoc;\n\t#endif\n${FOG_FN}\n\tvec3 qhFogged( vec3 c ) {\n\t\tvec3 r;\n\t\tif ( qhU[${I.misc}].x > 0.5 ) r = qhAerial( c, vQhOff );\n\t\telse {\n\t\t#ifdef FOG_EXP2\n\t\t\tfloat f = 1.0 - exp( - fogDensity * fogDensity * dot( vQhOff, vQhOff ) );\n\t\t#else\n\t\t\tfloat f = smoothstep( fogNear, fogFar, length( vQhOff ) );\n\t\t#endif\n\t\tr = mix( c, fogColor, f );\n\t\t}\n\t\treturn r;\n\t}\n#endif\n`;
  // vẽ thẳng ra màn hình thì tone-map nằm TRƯỚC chỗ tính sương của three → tính sương sớm hơn, ngay trước tone-map
  C.tonemapping_fragment = `#if defined( USE_FOG ) && defined( TONE_MAPPING )\n\tgl_FragColor.rgb = qhFogged( gl_FragColor.rgb );\n#endif\n${C.tonemapping_fragment}`;
  C.fog_fragment = '#if defined( USE_FOG ) && ! defined( TONE_MAPPING )\n\tgl_FragColor.rgb = qhFogged( gl_FragColor.rgb );\n#endif\n';
  // --- ánh sáng
  C.lights_pars_begin += `\n#ifndef QH_LIGHT\n#define QH_LIGHT\n#ifdef USE_FOG\n\tvarying highp vec3 vQhLoc;\n#endif\n${NOISE}\n${LIGHT_FN}\n${ssr(I)}\n#endif\n`;
  shadowBase = C.shadowmap_pars_fragment; shadowMode(false);
  must('lights_fragment_begin', 'getShadow( directionalShadowMap[ i ]', 'qhShadow( directionalShadowMap[ i ]');
  C.lights_fragment_maps += SSR_USE;
  must('lights_fragment_begin', 'vec3 geometryClearcoatNormal = vec3( 0.0 );', `vec3 geometryClearcoatNormal = vec3( 0.0 );\n${PROLOGUE}`);
  const RED = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); } #pragma unroll_loop_end #endif #if ( NUM_RECT_AREA_LIGHTS > 0 )';
  must('lights_fragment_begin', RED, `${DIR_SHADOW}\n\t\tRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n${TRANSLUCENT}\n\t}\n\t#pragma unroll_loop_end\n#endif\n#if ( NUM_RECT_AREA_LIGHTS > 0 )`);
  // vật liệu PBR đã nhận trời qua môi trường: bớt đèn bán cầu để khỏi cộng hai lần
  must('lights_fragment_begin', '#if defined( RE_IndirectSpecular ) vec3 radiance = vec3( 0.0 );', `#if defined( RE_IndirectDiffuse ) && defined( STANDARD ) && defined( USE_ENVMAP ) && defined( USE_FOG )\n\tif ( qhU[${I.misc}].x > 0.5 ) irradiance *= qhU[${I.misc}].y;\n#endif\n\n#if defined( RE_IndirectSpecular )\n\tvec3 radiance = vec3( 0.0 );`);
  C.aomap_fragment += INDIRECT;
  C.specularmap_fragment += vong(I);
  // --- nếp vải mô phỏng sẵn (nguoi-nep.js): R, G độ dốc · B độ hở của nếp · A độ dốc² (trung bình theo mip → phần dốc bị gộp trong một điểm ảnh, cộng vào độ nhám ở surface.js)
  must('normal_fragment_maps', 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', `#if defined( QH_MAU ) && defined( QH_LIGHT )
	vec4 qhNm = texture2D( normalMap, vNormalMapUv ); vec3 mapN = qhNm.xyz * 2.0 - 1.0;
	if ( qhNv.w > 0.5 ) {
		float qhK = qhNv.x * ( 1.0 - qhNv.z * smoothstep( 9.5, 14.5, length( vViewPosition ) ) );
		gQhBien = max( qhNm.a - dot( mapN.xy, mapN.xy ), 0.0 ) * qhK * qhK; gQhKe = mix( 1.0, mix( 0.50, 1.0, smoothstep( 0.10, 0.55, qhNm.b ) ), qhK );
		mapN.xy *= qhK; mapN.z = sqrt( max( 1.0 - dot( mapN.xy, mapN.xy ), 0.05 ) );
	}
#else
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
#endif`);
  C.opaque_fragment = WATER_OUT + C.opaque_fragment;
  // soi từng thành phần: ?qhdbg=1 rồi đặt qh.dbg = 1 AO · 2 bóng tiếp xúc · 3 độ thoáng · 4 hắt sáng · 5 bóng xa · 6 đèn · 7 gián tiếp · 8 trực tiếp
  if (typeof location !== 'undefined' && /[?&]qhdbg/.test(location.search)) C.opaque_fragment += `
#if defined( RE_IndirectDiffuse ) && defined( USE_FOG )
{ vec3 qhLD; float qhLK; vec3 qhLT = qhLamps( qhLD, qhLK ); float m = qhU[${I.cloud + 1}].x > 0.5 ? qhU[${I.scr}].z : 0.0; if ( m > 0.5 ) { vec3 q = m < 1.5 ? vec3( gQhAO ) : m < 2.5 ? vec3( gQhCS ) : m < 3.5 ? vec3( gQhV ) : m < 4.5 ? vec3( gQhB ) : m < 5.5 ? vec3( 1.0 - smoothstep( 0.45, 1.75, gQhS.x ), 1.0 - smoothstep( 0.45, 1.75, gQhS.y ), 0.0 ) : m < 6.5 ? qhLT : m < 7.5 ? reflectedLight.indirectDiffuse * 4.0 : reflectedLight.directDiffuse; gl_FragColor.rgb = q * 0.8; } }
#endif
`;
  // --- màu theo đỉnh: MSAA lấy mẫu ở tâm điểm ảnh, tâm nằm NGOÀI tam giác mảnh thì nội suy vọt ra hàng nghìn lần (đo được 32.752 ở thân nhân vật xa).
  // Ghi 8 bit thì tự cắt, ghi HDR thì thành đốm sáng rồi loá ra cả khung → lấy mẫu trong phần tam giác thật sự che (centroid)
  for (const k of ['color_pars_vertex', 'color_pars_fragment']) C[k] = C[k].replace(/\tvarying vec/g, '\tcentroid varying vec');
  // --- bề mặt
  must('lights_physical_fragment', 'PhysicalMaterial material;', `${surface(I, true)}\nPhysicalMaterial material;`);
  must('lights_lambert_fragment', 'LambertMaterial material;', `${surface(I, false)}\nLambertMaterial material;`);
  must('lights_phong_fragment', 'BlinnPhongMaterial material;', `${surface(I, false)}\nBlinnPhongMaterial material;`);
  C.dithering_fragment += capture(I);
  // vật trang trí lọt vào giữa ống kính và người chơi: tan dần thay vì che nửa màn hình (chỉ vật liệu gắn QH_GAN: `discard` làm mất phép thử sâu sớm nên không bật cho tất cả)
  C.clipping_planes_fragment = `#ifdef QH_GAN\n{ float d = length( vViewPosition ); if ( d < 3.2 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) > smoothstep( 1.9, 3.2, d ) ) discard; }\n#endif\n${C.clipping_planes_fragment}`;
  // --- đường cong hiển thị cho lượt vẽ thẳng
  must('tonemapping_pars_fragment', 'vec3 CustomToneMapping( vec3 color ) { return color; }', `${GLSL_CURVE}\nvec3 CustomToneMapping( vec3 color ) { return qhCurve( color * toneMappingExposure ); }`);
  if (hookStats.missing.length) { // three đổi chunk → trả lại nguyên trạng, game vẽ như cũ
    for (const k of Object.keys(keep)) C[k] = keep[k];
    console.warn('[quanghoc] chunk của three khác bản r170 đã kiểm, giữ cách vẽ cũ:', hookStats.missing);
    return false;
  }
  const P = THREE.Material.prototype;
  Object.defineProperty(P, 'onBeforeCompile', {
    configurable: true, enumerable: false,
    get() { return wrapOf(this[FN]); },
    set(f) { this[FN] = f ? (f[RAW] !== undefined ? f[RAW] : f) : null; },
  });
  P.customProgramCacheKey = function () {
    if (this.defines && !tagged.has(this)) { tagged.add(this); if (ROCK.test(this.name)) this.defines.QH_ROCK = ''; tagIndoor(this); tagVuon(this); } // gắn cờ trước khi three băm khoá chương trình
    // vật liệu tạo trước khi móc được cài: hàm nằm ở thuộc tính riêng → chuyển vào móc
    if (Object.hasOwn(this, 'onBeforeCompile')) { const f = this.onBeforeCompile; delete this.onBeforeCompile; this.onBeforeCompile = f; hookStats.late++; }
    return `${this[FN] ? this[FN].toString() : ''}|qh1`;
  };
  installed = true;
  return true;
}
export const isInstalled = () => installed;
