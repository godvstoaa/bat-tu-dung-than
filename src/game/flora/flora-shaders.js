// ============================================================================
//  FLORA · GLSL — ba chương trình (lá · thẻ · hoa), chuỗi thuần (không three) để test Node soi được.
//  Cách nối: MeshStandardMaterial + onBeforeCompile như hệ cũ (fx-foliage.js):
//    · '#include <common>'            → thêm uniform / attribute / hàm (FLORA_COMMON)
//    · '#include <beginnormal_vertex>'→ TOÀN bộ đặt / cull / co / gió của từng khe (mọi tính toán ở
//                                        vertex shader, KHÔNG ghi instanceMatrix mỗi khung) + objectNormal
//    · '#include <begin_vertex>'      → vec3 transformed = gPos;
//    · thẻ / hoa: '#include <uv_vertex>' → tính ô atlas theo COLOR_0.r + biến thể của khe, ghi đè vMapUv
//  Toạ độ gPos là toạ độ THẾ GIỚI (lưới đứng ở gốc scene, ma trận đơn vị).
// ============================================================================
import { RING_EDGE } from './flora-core.js';

/** ngưỡng mảng — một chỗ duy nhất, shader nhận nguyên văn */
export const PATCH = Object.freeze({
  keepW: 0.06, // dải mềm quanh ngưỡng giữ: nướng lại trường → khóm co / dãn nhẹ, không bật tắt
  cellA1: 1.5, cellA2: 0.6, cellB1: 1.1, cellB2: 0.5, // cỡ ô nhiễu 2 quãng (m)
  thinLo: 0.28, thinHi: 0.50, thinMin: 0.18, thinK: 0.8, // mảng thưa — nền đất ló ra
  meadowLo: 0.40, meadowHi: 0.60, // cỏ đồng chỉ mọc nơi mảng B cao
  tallLo: 0.56, tallHi: 0.74, // cỏ cao: mảng B rất cao + chỗ ẩm (độ khô thấp)
  darkLo: 0.52, darkHi: 0.80, darkH: 0.35, darkK: 0.22, // mảng cao / sẫm
  shortLo: 0.20, shortHi: 0.42, shortH: 0.30, shortDry: 0.45, // mảng thấp / vàng
  seasonK: 0.3, // độ mạnh sắc mùa (0..1) — nền đất không đổi mùa nên lá chỉ nghiêng sắc nhẹ (khớp màu nền)
  rootAO: 0.38, // sẫm gốc lá
  tipLift: 0.18, // ngọn lá sáng hơn (lá non + xuyên sáng) → bụi có thể hình trên nền
  scaleDist: 3.5, scaleMax: 2.0, // cỡ bụi theo khoảng cách TỚI CAMERA: lá tỉ lệ thật (3–4 mm) nhỏ hơn một điểm ảnh ở 5 m → rộng × (khoảng cách / scaleDist) tới hạn scaleMax, cao × căn bậc hai; sát camera giữ tỉ lệ thật
  leanUp: 0.6, // pháp tuyến lá nghiêng lên (lá mỏng xuyên sáng — không thành vệt tối trên nền)
  cardDist: 4.0, cardK: 2.4, cardLean: 0.75, // thẻ: phóng theo căn bậc hai (khoảng cách / cardDist), tối đa cardK; pháp tuyến nghiêng mạnh về phía trên (thẻ đứng quay ngược nắng không thành vệt tối)
  lawnMixBlade: 0.5, // ở tiên phủ: lá thật đổi sắc nửa về màu thảm (giữ nửa sắc tự nhiên — lá khô vẫn vàng nâu); thẻ cỏ dại đổi toàn bộ (xem FRAG_LAWN)
  lawnFlatCard: 0.6, // thẻ cỏ dại ở tiên phủ: kéo độ sáng 60 % về mức thảm (chúng vốn sẫm hơn hẳn → không còn thành vệt sẫm trên thảm)
});
/** ẩn khi sát camera (m) theo cao lá: [gần, xa] — camera cao hơn eye (m) so với nền thì dần không ẩn */
export const HIDE = Object.freeze({ eye: 1.2, lawn: [0.25, 0.8], meadow: [0.45, 1.3], tall: [0.9, 2.5], flower: [0.5, 1.4] });
/** thẻ hiện dần khi ra xa camera (m, cộng phần camera cao hơn nền): thẻ sân · thẻ đồng · thẻ cao */
export const CARD_FADE = Object.freeze([[2.5, 5], [4, 8], [5, 10]]);
/** cỡ thẻ mặc định [rộng, cao] (m) — GLB thật có thì lấy khung bao node */
export const CARD_SIZE = Object.freeze([[0.22, 0.13], [0.55, 0.48], [0.85, 1.05]]);
export const FLOWER_SIZE = 0.3;
const v2 = (a) => `vec2(${a[0]}, ${a[1]})`;
/** hằng số JS → số THỰC trong GLSL (2 → "2.0", 0.38 → "0.38"): GLSL ES không tự đổi int sang float — thiếu dấu chấm là shader không biên dịch */
export const gnum = (v) => { let t = Number(v).toFixed(6); while (t.endsWith('0')) t = t.slice(0, -1); if (t.endsWith('.')) t += '0'; return t; };

/** bảng mùa của hệ cũ (fx-foliage.js › GRASS_COLOR_GLSL) — giữ nguyên sắc */
export const SEASON_PALETTES_GLSL = /* glsl */`
vec3 seasonGrass(float variation) {
  vec3 spring = mix(vec3(0.075, 0.12, 0.022), vec3(0.13, 0.18, 0.037), variation);
  vec3 summer = mix(vec3(0.045, 0.085, 0.018), vec3(0.085, 0.13, 0.03), variation);
  vec3 autumn = mix(vec3(0.12, 0.075, 0.018), vec3(0.18, 0.105, 0.026), variation);
  vec3 winter = mix(vec3(0.06, 0.07, 0.037), vec3(0.095, 0.10, 0.052), variation);
  float springWeight = 1.0 - step(0.5, uSeason);
  float summerWeight = step(0.5, uSeason) * (1.0 - step(1.5, uSeason));
  float autumnWeight = step(1.5, uSeason) * (1.0 - step(2.5, uSeason));
  float winterWeight = step(2.5, uSeason);
  return spring * springWeight + summer * summerWeight + autumn * autumnWeight + winter * winterWeight;
}
vec3 seasonalDryColor() {
  vec3 summer = vec3(0.24, 0.2, 0.075);
  vec3 autumn = vec3(0.22, 0.145, 0.045);
  vec3 winter = vec3(0.18, 0.17, 0.105);
  float autumnWeight = step(1.5, uSeason) * (1.0 - step(2.5, uSeason));
  float winterWeight = step(2.5, uSeason);
  return summer * (1.0 - autumnWeight - winterWeight) + autumn * autumnWeight + winter * winterWeight;
}
vec3 seasonalFlowerTint() {
  vec3 spring = vec3(1.06, 1.02, 1.08);
  vec3 summer = vec3(1.0, 1.04, 0.95);
  vec3 autumn = vec3(1.08, 0.95, 0.82);
  vec3 winter = vec3(0.90, 0.95, 1.08);
  float springWeight = 1.0 - step(0.5, uSeason);
  float summerWeight = step(0.5, uSeason) * (1.0 - step(1.5, uSeason));
  float autumnWeight = step(1.5, uSeason) * (1.0 - step(2.5, uSeason));
  float winterWeight = step(2.5, uSeason);
  return spring * springWeight + summer * summerWeight + autumn * autumnWeight + winter * winterWeight;
}`;

/** trường mật độ + gió dùng chung (một đồng hồ / một hướng với cây và nước: WIND của fx-foliage) */
export const FLORA_COMMON = /* glsl */`
uniform highp sampler2D uField; uniform vec2 uFieldOrigin; uniform float uFieldSize; uniform float uRes;
uniform vec3 uCenter; uniform vec3 uPlayer; uniform vec3 uPlayerVel;
uniform float uReady; uniform float uSeason; uniform float uFlowerP;
uniform float uT; uniform vec2 uDir; uniform float uGust;
uniform vec3 uTurf; uniform vec3 uTurfRef;
uniform vec2 uCardSize[3]; // cỡ thẻ [rộng, cao] (m): sân · đồng · cao
uniform float uFlowerSize; // cao cụm hoa (m)
attribute vec4 aInst; // x, z trong miền xuyến · nghỉ giữ (0..1, so với mật độ) · hạt giống (0..1)
attribute vec4 aSpec; // (loài, biến thể, cao tự nhiên của khóm (m), gốc lệch / trộn pháp tuyến lên trên)
attribute vec4 aRing; // (bán kính vòng, cạnh miền xuyến, ẩn-gần, ẩn-xa)
attribute vec4 color; // COLOR_0 của asset: lá (độ khô, pha gió, biến thiên màu, —) · thẻ (đứng 0 / ngửa 1, tỉ lệ cao, —, —)
centroid varying vec3 vGCol; centroid varying float vGH;
vec3 gPos;
// trường: texelFetch nội suy 4 ô — y như fx-foliage; ngoài miền đã nướng → mật độ 0
vec4 gField(vec2 w) {
  vec2 f = (w - uFieldOrigin) / uFieldSize * uRes - 0.5;
  ivec2 i = ivec2(floor(f)); vec2 t = fract(f); ivec2 m = ivec2(int(uRes) - 1);
  vec4 a = texelFetch(uField, clamp(i, ivec2(0), m), 0), b = texelFetch(uField, clamp(i + ivec2(1, 0), ivec2(0), m), 0);
  vec4 c = texelFetch(uField, clamp(i + ivec2(0, 1), ivec2(0), m), 0), d = texelFetch(uField, clamp(i + ivec2(1, 1), ivec2(0), m), 0);
  vec4 v = mix(mix(a, b, t.x), mix(c, d, t.x), t.y);
  vec2 q = (w - uFieldOrigin) / uFieldSize;
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) v.g = 0.0;
  return v;
}
// hash không dùng sin (ổn định mọi GPU)
float gHash(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float gHash2(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float gNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash2(i), gHash2(i + vec2(1.0, 0.0)), f.x), mix(gHash2(i + vec2(0.0, 1.0)), gHash2(i + vec2(1.0, 1.0)), f.x), f.y);
}
// mảng cỏ: 2 quãng nhiễu trên toạ độ thế giới — A (thưa / cao / sẫm) và B (cỏ đồng, cỏ cao)
vec2 gPatch(vec2 w) {
  float a = 0.65 * gNoise(w / ${gnum(PATCH.cellA1)} + 7.3) + 0.35 * gNoise(w / ${gnum(PATCH.cellA2)} + 19.1);
  float b = 0.60 * gNoise(w / ${gnum(PATCH.cellB1)} + 3.7) + 0.40 * gNoise(w / ${gnum(PATCH.cellB2)} + 11.9);
  return vec2(a, b);
}
// ô atlas → uv (gốc trên-trái, glTF flipY = false): ô đứng theo hàng 0.., cột c % số cột; ô ngửa từ y = uAtlas.w
// lùi nửa texel để lọc tuyến tính không dính ô kế bên
uniform vec4 uAtlas; uniform vec2 uCellSide; uniform vec2 uCellTop;
vec2 gCellUV(vec2 luv, float c, float top) {
  float col = mod(c, uAtlas.z), band = floor(c / uAtlas.z);
  vec2 sz = mix(uCellSide, uCellTop, top);
  vec2 org = vec2(col * sz.x, mix(band * sz.y, uAtlas.w + band * sz.y, top));
  return (org + 0.5 + clamp(luv, 0.0, 1.0) * (sz - 1.0)) / uAtlas.xy;
}
${SEASON_PALETTES_GLSL}
/** hệ số màu nhân vào albedo nướng: mùa theo BẢNG CŨ nhưng lấy tương đối (chia cho màu hạ cùng biến thiên)
 *  để khối lá giữ đúng màu tile cỏ; độ khô trộn về màu rơm của bảng cũ (chia cho màu nền tile). */
vec3 gSeasonTint(float variation, float dry) {
  vec3 summer = mix(vec3(0.045, 0.085, 0.018), vec3(0.085, 0.13, 0.03), variation);
  vec3 t = mix(vec3(1.0), seasonGrass(variation) / summer, ${gnum(PATCH.seasonK)});
  return mix(t, seasonalDryColor() / uTurfRef, dry);
}`;

/** phần chung của khe thẻ / hoa: vị trí thế giới + trường + mảng */
const INSTANCE_HEAD = /* glsl */`
vec2 g_rel = mod(aInst.xy - uCenter.xz + 0.5 * aRing.y, aRing.y) - 0.5 * aRing.y;
vec2 g_root = uCenter.xz + g_rel;
vec4 g_F = gField(g_root);
float g_sd = aInst.w, g_open = 1.0 - step(0.5, g_F.a);
vec2 g_P = gPatch(g_root);
float g_tallP = g_open * smoothstep(${gnum(PATCH.tallLo)}, ${gnum(PATCH.tallHi)}, g_P.y) * (1.0 - smoothstep(0.20, 0.55, g_F.b));
float g_meadowP = g_open * smoothstep(${gnum(PATCH.meadowLo)}, ${gnum(PATCH.meadowHi)}, g_P.y);
float g_thin = mix(1.0, ${gnum(PATCH.thinMin)} + (1.0 - ${gnum(PATCH.thinMin)}) * smoothstep(${gnum(PATCH.thinLo)}, ${gnum(PATCH.thinHi)}, g_P.x), g_open * ${gnum(PATCH.thinK)});
`;

// ============================================================================
//  LÁ THẬT (lawn ×3, meadow ×2, cỏ cao ×1 — chung một vật liệu, khác nhau qua aSpec / aRing)
// ============================================================================
export const BLADE_VERTEX = /* glsl */`
vec2 fl_rel = mod(aInst.xy - uCenter.xz + 0.5 * aRing.y, aRing.y) - 0.5 * aRing.y;
vec2 fl_root = uCenter.xz + fl_rel;
vec4 fl_F = gField(fl_root);
float fl_sd = aInst.w, fl_open = 1.0 - step(0.5, fl_F.a);
vec2 fl_P = gPatch(fl_root);
// giữ / cull: mật độ trường × mảng (dải mềm quanh ngưỡng → không bật tắt khi nướng lại);
// thảm cỏ (kênh A ≠ 0) chỉ có lá sân — không cỏ đồng, không cỏ cao
float fl_thin = mix(1.0, ${gnum(PATCH.thinMin)} + (1.0 - ${gnum(PATCH.thinMin)}) * smoothstep(${gnum(PATCH.thinLo)}, ${gnum(PATCH.thinHi)}, fl_P.x), fl_open * ${gnum(PATCH.thinK)});
float fl_want = aSpec.x < 0.5 ? fl_thin
  : (aSpec.x < 1.5 ? fl_open * smoothstep(${gnum(PATCH.meadowLo)}, ${gnum(PATCH.meadowHi)}, fl_P.y)
                   : fl_open * smoothstep(${gnum(PATCH.tallLo)}, ${gnum(PATCH.tallHi)}, fl_P.y) * (1.0 - smoothstep(0.20, 0.55, fl_F.b)));
float fl_keep = smoothstep(aInst.z - ${gnum(PATCH.keepW)}, aInst.z + ${gnum(PATCH.keepW)}, fl_F.g * fl_want) * uReady;
// tắt dần về mép vòng bằng cách co về 0; ẩn khi sát camera (theo cao lá)
float fl_edge = 1.0 - smoothstep(aRing.x * ${gnum(RING_EDGE)}, aRing.x, length(fl_rel)); // cận tăng dần: smoothstep cận đảo là KHÔNG XÁC ĐỊNH trong GLSL
float fl_near = smoothstep(aRing.z, aRing.w, distance(fl_root, cameraPosition.xz) + max(0.0, cameraPosition.y - fl_F.r - ${HIDE.eye}));
float fl_sc = fl_keep * fl_edge * fl_near;
// dáng: xoay + co giãn không đều theo khe; mảng cao/sẫm, mảng thấp/vàng
float fl_dark = smoothstep(${gnum(PATCH.darkLo)}, ${gnum(PATCH.darkHi)}, fl_P.x) * fl_open;
float fl_short = (1.0 - smoothstep(${gnum(PATCH.shortLo)}, ${gnum(PATCH.shortHi)}, fl_P.x)) * fl_open;
float fl_hK = (0.62 + 0.38 * fl_F.g) * (0.75 + 0.55 * gHash(fl_sd + 0.37)) * (1.0 + ${gnum(PATCH.darkH)} * fl_dark - ${gnum(PATCH.shortH)} * fl_short);
float fl_wK = 0.78 + 0.48 * gHash(fl_sd + 0.61);
float fl_ang = 6.2831853 * gHash(fl_sd + 0.83);
vec2 fl_dir = vec2(cos(fl_ang), sin(fl_ang)), fl_side = vec2(-fl_dir.y, fl_dir.x);
float fl_cd = distance(fl_root, cameraPosition.xz);
float fl_ke = aSpec.x < 0.5 ? 1.0 : (aSpec.x < 1.5 ? 0.5 : 0.34); // cỏ sân phóng đủ; cỏ đồng / cỏ cao vốn đã to → chỉ phóng theo căn / căn bậc ba
float fl_kw = pow(min(${gnum(PATCH.scaleMax)}, max(1.0, fl_cd / ${gnum(PATCH.scaleDist)})), fl_ke), fl_kh = sqrt(fl_kw); // rộng theo khoảng cách, cao theo căn bậc hai
vec3 fl_lp = position;
fl_lp.xz *= fl_wK * fl_kw; fl_lp.y *= fl_hK * fl_kh;
float fl_H = aSpec.z * fl_hK * fl_kh; // cao khóm (m)

float fl_hf = clamp(uv.y, 0.0, 1.0); // v = 0 ở gốc → 1 ở ngọn (hợp đồng asset)
// chân lá bám địa hình: gốc lấy cao độ trường ngay dưới chân, ngọn theo tâm khóm (không xé lá trên dốc)
vec2 fl_bp = fl_root + fl_dir * fl_lp.x + fl_side * fl_lp.z;
float fl_gy = mix(gField(fl_bp).r, fl_F.r, fl_hf);
// gió: một đồng hồ / một hướng với cây và nước + pha riêng từng lá (COLOR_0.g) + sóng gust chạy theo hướng gió
float fl_ph = color.g * 6.2831853;
float fl_sway = sin(uT * 1.7 + fl_root.x * 0.23 + fl_root.y * 0.17 + fl_ph) * 0.55 + sin(uT * 2.9 + fl_root.x * 0.71 - fl_root.y * 0.45 + fl_ph * 1.7) * 0.22;
float fl_gust = 0.55 + 0.45 * sin(uT * 0.37 + fl_root.x * 0.021 + fl_root.y * 0.013);
vec2 fl_bend = uDir * (fl_sway * fl_gust * 0.30);
fl_bend += uDir * pow(max(sin(dot(fl_root, uDir) * 0.55 - uT * 1.9), 0.0), 3.0) * 0.45 * uGust;
// rạp quanh chân người + uốn theo vận tốc chạy, lò xo hồi khi dừng (giữ công thức cũ)
vec2 fl_away = fl_root - uPlayer.xz; float fl_pd = length(fl_away);
float fl_tr = (1.0 - smoothstep(0.15, 1.2, fl_pd)) * step(abs(uPlayer.y - fl_F.r), 1.5);
vec2 fl_vel = uPlayerVel.xz; float fl_vm = length(fl_vel);
vec2 fl_vdir = fl_vm > 0.01 ? fl_vel / fl_vm : vec2(0.0);
float fl_vk = min(1.0, fl_vm / 4.0) * 0.6;
fl_bend += (fl_pd > 0.001 ? fl_away / fl_pd : vec2(0.0)) * fl_tr * 1.1 + fl_vdir * fl_vk * (1.0 - smoothstep(0.2, 2.2, fl_pd));
// uốn ∝ (tỉ lệ cao)² ; ngọn hạ theo cung khi cong
float fl_k2 = fl_hf * fl_hf;
vec3 fl_off = vec3(fl_bp.x - fl_root.x, fl_gy - fl_F.r + fl_lp.y, fl_bp.y - fl_root.y);
fl_off.xz += fl_bend * (fl_k2 * fl_H);
fl_off.y -= dot(fl_bend, fl_bend) * fl_k2 * fl_H * 0.18;
// chân lá lún 2 cm vào đất (không z-fighting với nền); aSpec.w = cao độ điểm thấp nhất của hình (gốc lệch)
gPos = vec3(fl_root.x, fl_F.r - (0.02 + aSpec.w) * fl_sc, fl_root.y) + fl_off * fl_sc;
// pháp tuyến từ hình học (đã nghiêng lên) xoay theo góc khe
vec3 objectNormal = normalize(mix(vec3(fl_dir.x * normal.x + fl_side.x * normal.z, normal.y, fl_dir.y * normal.x + fl_side.y * normal.z), vec3(0.0, 1.0, 0.0), ${gnum(PATCH.leanUp)}));
// màu: bảng mùa × độ khô (trường + COLOR_0.r) nhân vào albedo nướng; sẫm gốc (AO)
float fl_var = gHash(fl_sd + 0.19);
float fl_dry = clamp(fl_F.b * (0.85 - 0.3 * fl_var) + color.r * 0.35 + ${gnum(PATCH.shortDry)} * fl_short + (fl_var > 0.97 ? 0.45 : 0.0), 0.0, 1.0);
vGCol = gSeasonTint(fl_var, fl_dry) * mix(${gnum(PATCH.rootAO)}, 1.0 + ${gnum(PATCH.tipLift)}, smoothstep(0.0, 0.75, fl_hf)) * (0.92 + 0.16 * color.b) * (1.0 - ${gnum(PATCH.darkK)} * fl_dark) * uTurf;
vGH = fl_hf;`;

// ============================================================================
//  THẺ (1 lệnh vẽ: 3 thẻ đứng nghiêng + 2 thẻ nằm; loài của khe do mảng quyết định, ô atlas tính ở đây)
//  COLOR_0 = (R đứng 0 / ngửa 1, G tỉ lệ cao, B 0, A 1) · TEXCOORD_0 = uv cục bộ của thẻ (lv = 0 ở mép trên)
// ============================================================================
export const CARD_UV = /* glsl */`
${INSTANCE_HEAD}
float g_u = gHash(g_sd + 0.11);
float g_sp = (g_tallP > 0.5 && g_u < 0.12) ? 2.0 : ((g_meadowP > 0.5 && g_u < 0.55) ? 1.0 : 0.0); // cỏ cao ít (12 % khe trong mảng rất cao), cỏ đồng 55 % khe trong mảng // 0 thẻ sân · 1 thẻ đồng · 2 thẻ cao
float g_vr = floor(gHash(g_sd + 0.47) * 3.0); // biến thể 0..2
vec2 g_uv = gCellUV(uv, g_sp * 3.0 + g_vr, color.r); // ô c = loài·3 + biến thể`;

export const CARD_VERTEX = /* glsl */`
float c_want = g_sp < 0.5 ? g_thin : (g_sp < 1.5 ? g_meadowP : g_tallP);
float c_keep = smoothstep(aInst.z - ${gnum(PATCH.keepW)}, aInst.z + ${gnum(PATCH.keepW)}, g_F.g * c_want) * uReady;
float c_edge = 1.0 - smoothstep(aRing.x * ${gnum(RING_EDGE)}, aRing.x, length(g_rel));
float c_dc = distance(g_root, cameraPosition.xz) + max(0.0, cameraPosition.y - g_F.r - ${HIDE.eye});
// thẻ hiện dần khi ra xa camera (lá thật đã nhỏ hơn một điểm ảnh) — theo loài, không bật tắt đột ngột
vec2 c_nf = g_sp < 0.5 ? ${v2(CARD_FADE[0])} : (g_sp < 1.5 ? ${v2(CARD_FADE[1])} : ${v2(CARD_FADE[2])});
float c_sc = c_keep * c_edge * smoothstep(c_nf.x, c_nf.y, c_dc);
vec2 c_size = g_sp < 0.5 ? uCardSize[0] : (g_sp < 1.5 ? uCardSize[1] : uCardSize[2]);
float c_ang = 6.2831853 * gHash(g_sd + 0.83);
vec2 c_dir = vec2(cos(c_ang), sin(c_ang)), c_side = vec2(-c_dir.y, c_dir.x);
// dốc đất lấy từ trường: thẻ nằm nằm theo mặt đất
float c_hx = gField(g_root + vec2(0.6, 0.0)).r - gField(g_root - vec2(0.6, 0.0)).r;
float c_hz = gField(g_root + vec2(0.0, 0.6)).r - gField(g_root - vec2(0.0, 0.6)).r;
vec3 c_up = normalize(vec3(-c_hx / 1.2, 1.0, -c_hz / 1.2));
vec3 c_lp = position; // đơn vị: rộng 1 × cao 1
float c_kq = clamp(c_dc / ${gnum(PATCH.cardDist)}, 1.0, ${gnum(PATCH.cardK * PATCH.cardK)});
float c_k = pow(c_kq, g_sp < 0.5 ? 0.5 : (g_sp < 1.5 ? 0.25 : 0.12)); // thẻ xa phóng theo khoảng cách — cỏ sân phóng đủ (căn bậc hai), cỏ đồng / cỏ cao vốn đã to nên gần như giữ cỡ
c_lp.xz *= c_size.x * c_k * (0.65 + 0.7 * gHash(g_sd + 0.73)); c_lp.y *= c_size.y * c_k * (0.65 + 0.7 * gHash(g_sd + 0.91)); // cỡ đa dạng 0,65–1,35
float c_la = 6.2831853 * gHash(g_sd + 0.23), c_lk = 0.55 * gHash(g_sd + 0.29) * gHash(g_sd + 0.29); // nghiêng ngả: hướng ngẫu nhiên, góc tùy khe (bình phương → đa số đứng thẳng, ít khe ngả mạnh)
float c_hf = clamp(color.g, 0.0, 1.0);
// gió: nhấp nhô nhẹ theo bình phương tỉ lệ cao, cùng nhịp + cùng hướng với lá
float c_sway = sin(uT * 1.7 + g_root.x * 0.23 + g_root.y * 0.17) * 0.55 + sin(uT * 2.9 + g_root.x * 0.71 - g_root.y * 0.45) * 0.22;
float c_gust = 0.55 + 0.45 * sin(uT * 0.37 + g_root.x * 0.021 + g_root.y * 0.013);
vec2 c_bend = uDir * (c_sway * c_gust * 0.06) + uDir * pow(max(sin(dot(g_root, uDir) * 0.55 - uT * 1.9), 0.0), 3.0) * 0.10 * uGust;
vec2 c_away = g_root - uPlayer.xz; float c_pd = length(c_away);
float c_tr = (1.0 - smoothstep(0.15, 1.2, c_pd)) * step(abs(uPlayer.y - g_F.r), 1.5);
c_bend += (c_pd > 0.001 ? c_away / c_pd : vec2(0.0)) * c_tr * 0.25; // rạp nhẹ quanh chân người
vec2 c_o = c_dir * c_lp.x + c_side * c_lp.z + vec2(cos(c_la), sin(c_la)) * (c_lk * c_lp.y);
float c_k2 = c_hf * c_hf * c_size.y;
gPos = vec3(g_root.x, g_F.r, g_root.y) + c_sc * vec3(c_o.x + c_bend.x * c_k2, c_lp.y - dot(c_bend, c_bend) * c_k2 * 0.5, c_o.y + c_bend.y * c_k2);
gPos.y += c_sc * (c_up.x * c_o.x + c_up.z * c_o.y) / max(c_up.y, 0.6); // thẻ nằm theo mặt dốc
vec3 objectNormal = normalize(mix(mix(vec3(c_dir.x * normal.x + c_side.x * normal.z, normal.y, c_dir.y * normal.x + c_side.y * normal.z), c_up, aSpec.w), vec3(0.0, 1.0, 0.0), ${gnum(PATCH.cardLean)}) + vec3(0.0, 1e-3, 0.0));
// màu thẻ: 10 % khe vàng khô (gHash > 0,9)
vGCol = gSeasonTint(gHash(g_sd + 0.19), clamp(g_F.b * 0.8 + (g_sp > 1.5 ? 0.15 : 0.0) + (gHash(g_sd + 0.37) > 0.9 ? 0.55 : 0.0), 0.0, 1.0)) * (0.94 + 0.12 * gHash(g_sd + 0.31)) * uTurf;
vGH = c_hf;`;

// ============================================================================
//  HOA DẠI (2 thẻ đứng chéo + 1 thẻ nằm; 9 ô = 3 loài × 3 biến thể; tỉ lệ theo mùa)
// ============================================================================
export const FLOWER_UV = /* glsl */`
${INSTANCE_HEAD}
vec2 g_uv = gCellUV(uv, floor(gHash(g_sd + 0.11) * 9.0), color.r); // ô 0..8`;

export const FLOWER_VERTEX = /* glsl */`
float o_m = g_F.g * uFlowerP * g_open * smoothstep(0.50, 0.70, g_P.y); // chỗ dày + mảng cỏ đồng, tỉ lệ theo mùa
float o_w = 0.3 * max(o_m, 1e-3);
float o_keep = smoothstep(aInst.z - o_w, aInst.z + o_w, o_m) * smoothstep(0.50, 0.62, g_F.g) * uReady;
float o_edge = 1.0 - smoothstep(aRing.x * ${gnum(RING_EDGE)}, aRing.x, length(g_rel));
float o_near = smoothstep(aRing.z, aRing.w, distance(g_root, cameraPosition.xz) + max(0.0, cameraPosition.y - g_F.r - ${HIDE.eye}));
float o_s = o_keep * o_edge * o_near * (0.7 + 0.6 * gHash(g_sd + 0.53)); // to nhỏ tự nhiên theo khe
float o_ang = 6.2831853 * gHash(g_sd + 0.83);
float o_cs = cos(o_ang), o_sn = sin(o_ang);
float o_hh = clamp(color.g, 0.0, 1.0);
float o_sway = sin(uT * 1.7 + g_root.x * 0.23 + g_root.y * 0.17) * 0.55 + sin(uT * 2.9 + g_root.x * 0.71 - g_root.y * 0.45) * 0.22;
float o_gust = 0.55 + 0.45 * sin(uT * 0.37 + g_root.x * 0.021 + g_root.y * 0.013);
vec2 o_bend = uDir * (o_sway * o_gust * 0.4);
vec2 o_away = g_root - uPlayer.xz; float o_pd = length(o_away);
float o_tr = (1.0 - smoothstep(0.15, 1.2, o_pd)) * step(abs(uPlayer.y - g_F.r), 1.5);
o_bend += (o_pd > 0.001 ? o_away / o_pd : vec2(0.0)) * o_tr * 1.1;
vec3 o_lp = position * uFlowerSize;
vec3 o_off = vec3(o_lp.x * o_cs - o_lp.z * o_sn, o_lp.y, o_lp.x * o_sn + o_lp.z * o_cs);
o_off.xz += o_bend * (o_hh * o_hh * 0.3);
gPos = vec3(g_root.x, g_F.r - 0.04 * o_near, g_root.y) + o_off * o_s;
vec3 objectNormal = normalize(mix(vec3(o_lp.x * 0.6, 1.0, o_lp.z * 0.6), vec3(0.0, 1.0, 0.0), aSpec.w) + vec3(0.0, 1e-3, 0.0));
vGH = o_hh;`;

// ---- fragment
const FRAG_LAWN_U = 'uniform vec3 uLawn; uniform float uLawnK; uniform float uLawnMix; uniform float uLawnFlat;'; // màu thảm phủ · độ mạnh 0..1 · tỉ lệ trộn của vật liệu này · kéo độ sáng về mức thảm
export const FRAG_VARY = `centroid varying vec3 vGCol; centroid varying float vGH; ${FRAG_LAWN_U}`;
export const FRAG_CARD_COMMON = `centroid varying vec3 vGCol; centroid varying float vGH; uniform vec4 uAtlas; ${FRAG_LAWN_U}`;
export const FRAG_FLOWER_COMMON = `centroid varying vec3 vGCol; centroid varying float vGH; uniform vec4 uAtlas; uniform float uSeason;\n${SEASON_PALETTES_GLSL}`;
/** thẻ mỏng mất dần ở mip cao (lọc làm loãng alpha): bù theo mức mip ước lượng để bụi cỏ không biến mất ở xa */
export const FRAG_ALPHA_BOOST = /* glsl */`
#ifdef USE_MAP
  float flMip = log2(max(length(dFdx(vMapUv * uAtlas.xy)), length(dFdy(vMapUv * uAtlas.xy))));
  diffuseColor.a = min(1.0, diffuseColor.a * exp2(min(max(flMip, 0.0), 4.0) * 0.6));
#endif`;
/**
 * MÀU THẢM TIÊN PHỦ (26/11): thảm phủ có màu trung bình riêng (mỗi phủ một chữ ký, phủ chọn mùa còn thành úa / tuyết) còn
 * lá + thẻ nướng theo màu cỏ ngoài trời → cỏ dại xanh đậm lấm tấm trên thảm. Ở đây đổi SẮC điểm ảnh về màu thảm (uLawn) nhưng
 * GIỮ ĐỘ SÁNG TƯƠNG ĐỐI (lá khô vẫn tối / sáng hơn lá non như cũ). Nhân từng kênh thì lá khô bị hồng. uLawnK = 0 ở thế giới mở.
 * uLawnFlat: kéo thêm ĐỘ SÁNG về mức thảm (1,0) — chỉ cho thẻ cỏ dại (vốn sẫm hơn hẳn cỏ ngoài trời): lá thật để 0.
 */
export const FRAG_LAWN = /* glsl */`{
  vec3 fl_lw = vec3(0.2126, 0.7152, 0.0722);
  vec3 fl_re = uLawn * mix(dot(diffuseColor.rgb, fl_lw) / max(dot(uLawn, fl_lw), 1e-5), 1.0, uLawnFlat);
  diffuseColor.rgb = mix(diffuseColor.rgb, fl_re, uLawnMix * uLawnK);
}`;
/** màu nhân vào albedo sau map + đổi sắc về màu thảm (lá thật, thẻ); pháp tuyến hai mặt không lật mặt sau (thẻ / lá mỏng) */
export const FRAG_COLOR = 'diffuseColor.rgb *= vGCol;\n' + FRAG_LAWN;
export const FRAG_FLOWER_COLOR = 'diffuseColor.rgb *= mix(0.82, 1.0, vGH) * seasonalFlowerTint();';
export const FRAG_NORMAL = 'normal = normalize(vNormal);';
