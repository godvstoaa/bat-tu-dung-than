// ============================================================================
//  FACEGEN — KHUÔN MẶT THEO BÁT TỰ + GIỚI TÍNH (THUẦN: 0 Three.js / 0 DOM / import 0)
//  Spec: output/flora-char-2026-11-25/design/facegen-spec.md §2 · §3 · §5.
//  KB nguồn quyền uy — CHỈ ĐỌC, chép NGUYÊN VĂN xuống đây (scripts/test-game-facegen.mjs đối chiếu
//  từng chữ với engine; engine đổi thì test đỏ):
//    · src/engine/appearance-engine.js — GAN_APPEARANCE (十干体象 + 五行相貌), WX_APPEARANCE_MOD, BEAUTY_COMBOS
//    · src/engine/physiognomy.js — FACE_PALACES (12 cung) · physiognomy-extra.js — FACE_READING §2, §3
//  Không import engine: adapter faceFromAnalyze nhận R đã tính sẵn, không kéo lunar-javascript vào bundle renderer.
//
//  VÀO  chartFields = { dayGan, wxPct:{木,火,土,金,水}, yongPrimary, yongJi, strengthLevel,
//                       gods:{quansa,thucan,thuong} [, age] }  — thiếu trường nào thì bỏ luật của trường đó
//  RA    { morphs:{mq_*: -1..1}, skinShift, beard, type, bias:{h,b}, rules:[ruleId], info }
//  · định tuyệt đối theo (fields, gender, seed) · mọi giá trị có biên · KHÔNG bao giờ ném lỗi.
//  · chưa lập số (không có dayGan) → trung tính: mọi morph 0; biết giới + có seed → chỉ jitter ≤ 0.12.
//  · KHÔNG làm ở pha này (báo cáo «chưa làm»): uniform uFace (browDark/lipWarm), nốt ruồi.
//  · RÂU: beard = lá số «kêu» râu ('long' | 'goatee' | null) — KHÔNG phải shader: chỉ thành thật qua PHỤ KIỆN CÓ SẴN
//    (npc-variety › enrichNpc gắn npc_beard_long / npc_beard_goatee khi vai + rig cho phép). Nhân vật không mang gear
//    râu PHẢI dùng faceWithoutBeard() — describeFace không được nói «râu» về một mặt không râu.
// ============================================================================

// --- hạt sinh: CÙNG thuật toán npc-variety.seededRng (FNV-1a + mulberry32). Không import để tránh vòng import
//     (npc-variety import facegen này) — test khẳng định hai hàm cho cùng dãy số ---
export function hashStr(str) {
  let h = 2166136261 >>> 0;
  const s = String(str ?? '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}
export function seededRng(seed) {
  let s = (typeof seed === 'string' ? hashStr(seed) : (seed >>> 0)) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// 12 morph (shape key) — TÊN GIỐNG NHAU trên mọi rig, THỨ TỰ CỐ ĐỊNH (1 program shader duy nhất, spec §3)
// ---------------------------------------------------------------------------
export const FACE_MORPHS = Object.freeze([
  'mq_face_long', 'mq_jaw_wide', 'mq_chin_taper', 'mq_chin_round', 'mq_cheek_high', 'mq_cheek_full',
  'mq_brow_bone', 'mq_eye_wide', 'mq_eye_narrow', 'mq_nose_bridge', 'mq_nose_round', 'mq_lip_full',
]);
// Cặp ĐỐI NHAU trên cùng một trục: cùng lúc chỉ MỘT morph khác 0, |tổng| ≤ 1 → hai morph không «đánh nhau»
export const FACE_AXES = Object.freeze({
  chin: Object.freeze(['mq_chin_taper', 'mq_chin_round']),   // + thon nhọn / − tròn đầy
  cheek: Object.freeze(['mq_cheek_high', 'mq_cheek_full']),  // + gò má nổi / − hai má đầy
  eye: Object.freeze(['mq_eye_wide', 'mq_eye_narrow']),      // + mở to / − kéo dài dẹt
});

// ---------------------------------------------------------------------------
// KB chép nguyên văn (đối chiếu engine trong test)
// ---------------------------------------------------------------------------
/** = GAN_APPEARANCE (appearance-engine.js) — 十干体象 + 五行相貌 */
export const GAN_FACE = Object.freeze({
  '甲': Object.freeze({ vi: 'Giáp Mộc', xiang: 'cây đại thụ', height: 'cao', build: 'mỏng, thẳng, vai rộng', face: 'mặt dài, xương hàm rõ', skin: 'xanh/vàng ngả xanh', hair: 'tóc dày, cứng, đen', eyes: 'mắt sâu, có thần', feature: 'thẳng thắn, uy nghi, dáng vóc lớn' }),
  '乙': Object.freeze({ vi: 'Ất Mộc', xiang: 'cỏ/đường leo', height: 'trung bình', build: 'thanh mảnh, dẻo dai', face: 'mặt oval/thanh tú', skin: 'trắng ngả xanh', hair: 'tóc mềm, mượt', eyes: 'mắt dài, dịu', feature: 'duyên dáng, mềm mại, lông mày đẹp' }),
  '丙': Object.freeze({ vi: 'Bính Hỏa', xiang: 'mặt trời', height: 'trung bình/trên', build: 'tròn, đầy đặn', face: 'mặt tròn/trái tim, gò má cao', skin: 'đỏ/hồng, ấm', hair: 'tóc dày, có thể xoăn', eyes: 'mắt to, sáng, lấp lánh', feature: 'rạng rỡ, nhiệt tình, khó giấu' }),
  '丁': Object.freeze({ vi: 'Đinh Hỏa', xiang: 'ngọn đèn/sao', height: 'nhỏ/trung', build: 'thanh tú, nhỏ', face: 'trán rộng, miệng đẹp, mặt thanh', skin: 'trắng, mịn', hair: 'tóc mềm, thẳng', eyes: 'mắt sáng nhưng dịu, có trực giác', feature: 'tinh tế, thanh lịch, ấm áp' }),
  '戊': Object.freeze({ vi: 'Mậu Thổ', xiang: 'tường thành', height: 'cao/trên', build: 'chắc, to, rộng', face: 'mặt vuông, hàm to, mũi to', skin: 'ngăm/vàng đậm', hair: 'tóc thô, dày', eyes: 'mắt to, trầm', feature: 'vạm vỡ, uy nghi, dáng vóc lớn' }),
  '己': Object.freeze({ vi: 'Kỷ Thổ', xiang: 'đất ruộng', height: 'trung bình', build: 'đầy đặn, tròn', face: 'mặt tròn, mũi đầy, môi dày', skin: 'ngăm nhưng mềm', hair: 'tóc dày, đen', eyes: 'mắt tròn, hiền', feature: 'đầy đặn, phúc hậu, dễ gần' }),
  '庚': Object.freeze({ vi: 'Canh Kim', xiang: 'vũ khí/kim loại', height: 'cao', build: 'mỏng, gân guốc', face: 'gương cạnh rõ, gò má cao, mũi sống cao', skin: 'trắng, khô', hair: 'tóc cứng, thẳng', eyes: 'mắt sắc, có ánh kim', feature: 'sắc sảo, góc cạnh, nam tính' }),
  '辛': Object.freeze({ vi: 'Tân Kim', xiang: 'trang sức', height: 'nhỏ/trung', build: 'thanh tú, nhỏ', face: 'mặt oval, lông mày đẹp, ngũ quan tinh tế', skin: 'trắng mịn, mỏng', hair: 'tóc mềm, mượt', eyes: 'mắt sáng, duyên', feature: 'thanh tú, đẹp, tinh tế, nữ tính' }),
  '壬': Object.freeze({ vi: 'Nhâm Thủy', xiang: 'sông lớn/biển', height: 'cao/trên', build: 'đầy đặn, to', face: 'mặt tròn/to, mắt to', skin: 'đen/ngăm ẩm', hair: 'tóc dày, đen, dày', eyes: 'mắt to, sâu, linh hoạt', feature: 'to lớn, uy nghi, khí chất mạnh' }),
  '癸': Object.freeze({ vi: 'Quý Thủy', xiang: 'mưa/sương', height: 'nhỏ/trung', build: 'nhỏ, mềm, tròn', face: 'mặt tròn nhỏ, môi đầy, má phúng phính', skin: 'trắng ẩm, mịn', hair: 'tóc mềm, mượt, đen', eyes: 'mắt sáng,long lanh, ướt', feature: 'nhỏ nhắn, duyên, thanh tú' }),
});
/** = WX_APPEARANCE_MOD (appearance-engine.js) — ngũ hành 旺 → diện mạo modifier */
export const WX_FACE_MOD = Object.freeze({
  '木': Object.freeze({ tooMuch: 'gầy, cao quá, xương lộ, tóc khô', tooLittle: 'thấp, yếu, tóc thưa', balanced: 'thanh tú, cân đối' }),
  '火': Object.freeze({ tooMuch: 'đỏ mặt, mụn, tóc khô/xoăn, mắt充血', tooLittle: 'nhợt nhạt, thiếu sức sống, mắt vô thần', balanced: 'sáng, ấm, rạng rỡ' }),
  '土': Object.freeze({ tooMuch: 'thick, nặng, da sạm, mụn đầu đen', tooLittle: 'gầy, da khô, xương lộ', balanced: 'chắc, đầy đặn, phúc hậu' }),
  '金': Object.freeze({ tooMuch: 'sắc quá, gò má cao, da khô/bong', tooLittle: 'mềm, thiếu sắc, da xỉn', balanced: 'sắc sảo, góc cạnh vừa phải' }),
  '水': Object.freeze({ tooMuch: 'béo, sưng, da dầu, mắt phù', tooLittle: 'khô, nhăn, thiếu độ ẩm', balanced: 'mịn, ẩm, dẻo dai' }),
});
/** = BEAUTY_COMBOS (appearance-engine.js) — nhan sắc kinh điển */
export const FACE_BEAUTY = Object.freeze({
  jinShui: Object.freeze({ name: 'Kim Thủy phùng', condition: 'Kim + Thủy đều vượng', effect: 'CỰC ĐẸP — da trắng + ẩm = nhan sắc xuất chúng.' }),
  muHuo: Object.freeze({ name: 'Mộc Hỏa thông minh', condition: 'Mộc + Hỏa đều vượng', effect: 'Sáng + duyên — đẹp rạng rỡ, khí chất văn nhã.' }),
  muJin: Object.freeze({ name: 'Mộc bị Kim điêu', condition: 'Mộc vượng + Kim chế', effect: 'Đẹp sắc sảo — như gỗ được điêu khắc.' }),
  liuhe: Object.freeze({ name: 'Lục hợp', condition: 'địa chi có lục hợp', effect: 'Dáng vẻ珠 lệ — tính thiện, nhan sắc đẹp.' }),
  muJinBing: Object.freeze({ name: 'Mộc Kim + Bính hỏa', condition: 'Mộc + Kim + Bính hỏa', effect: 'Tần phi tương — cực kỳ đẹp.' }),
});

export const WUXING = Object.freeze(['木', '火', '土', '金', '水']);
const GAN10 = Object.freeze([...'甲乙丙丁戊己庚辛壬癸']), ZHI12 = Object.freeze([...'子丑寅卯辰巳午未申酉戌亥']);
const GAN_WX = Object.freeze({ 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' });
const SHENG = Object.freeze({ 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' });   // hành nó SINH
const KE = Object.freeze({ 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' });       // hành nó KHẮC
const SHENG_BY = Object.freeze(Object.fromEntries(WUXING.map((w) => [SHENG[w], w]))); // hành SINH ra nó (Ấn)
const KE_BY = Object.freeze(Object.fromEntries(WUXING.map((w) => [KE[w], w])));       // hành KHẮC nó (Quan Sát)
const GODS = Object.freeze({ quansa: Object.freeze(['正官', '七殺']), thucan: Object.freeze(['食神', '正印', '偏印']), thuong: Object.freeze(['傷官', '正財', '偏財']) });

// ---------------------------------------------------------------------------
// Bảng ánh xạ lá số → morph (spec §2 — mỗi dòng TRÍCH rule KB ở cuối)
// 9 «trục»: long, jaw, brow, bridge, noseR, lip là morph đơn; chin / cheek / eye là trục của cặp đối nhau
// (dấu + = morph thứ nhất của cặp, dấu − = morph thứ hai).
// ---------------------------------------------------------------------------
const GAN_BASE = { // NỀN dáng theo NHẬT CHỦ — GAN_APPEARANCE[gan].face
  '甲': { long: 0.85, jaw: 0.35 },                                // 'mặt dài, xương hàm rõ'
  '乙': { chin: 0.30, cheek: -0.10, jaw: -0.15, eye: -0.25 },     // 'mặt oval/thanh tú' · mắt 'mắt dài, dịu'
  '丙': { cheek: 0.55, chin: 0.30, long: -0.10 },                 // 'mặt tròn/trái tim, gò má cao'
  '丁': { long: 0.25, lip: 0.35, cheek: 0.15 },                   // 'trán rộng, miệng đẹp, mặt thanh'
  '戊': { jaw: 0.85, noseR: 0.55, chin: -0.10 },                  // 'mặt vuông, hàm to, mũi to'
  '己': { cheek: -0.65, chin: -0.35, noseR: 0.45, lip: 0.45 },    // 'mặt tròn, mũi đầy, môi dày'
  '庚': { cheek: 0.60, bridge: 0.65, jaw: 0.50, brow: 0.25 },     // 'gương cạnh rõ, gò má cao, mũi sống cao'
  '辛': { chin: 0.45, bridge: 0.25, lip: 0.10 },                  // 'mặt oval, lông mày đẹp, ngũ quan tinh tế'
  '壬': { eye: 0.65, cheek: -0.50, chin: -0.20, long: -0.15 },    // 'mặt tròn/to, mắt to'
  '癸': { lip: 0.50, cheek: -0.70, chin: -0.30, long: -0.20 },    // 'mặt tròn nhỏ, môi đầy, má phúng phính'
};
const GAN_SKIN = Object.freeze({ 木: 0, 火: 0.03, 土: 0.03, 金: -0.03, 水: -0.03 }); // skinShift → uVar.x: Kim/Thủy −, Hỏa/Thổ +
/** thiên hướng chiều cao / bề ngang theo GAN_APPEARANCE[gan].height/build (NPC: kẹp trong range RIG_META) */
export const GAN_BIAS = Object.freeze({
  '甲': Object.freeze({ h: 1, b: -0.6 }),   '乙': Object.freeze({ h: 0, b: -1 }),      '丙': Object.freeze({ h: 0.5, b: 1 }),
  '丁': Object.freeze({ h: -0.5, b: -1 }),  '戊': Object.freeze({ h: 0.75, b: 1 }),    '己': Object.freeze({ h: 0, b: 0.8 }),
  '庚': Object.freeze({ h: 1, b: -0.7 }),   '辛': Object.freeze({ h: -0.5, b: -1 }),   '壬': Object.freeze({ h: 0.75, b: 1 }),
  '癸': Object.freeze({ h: -0.5, b: -0.3 }),
});
const WX_MOD = { // WX_APPEARANCE_MOD[wx].tooMuch / tooLittle → dáng mặt; [2] = cộng thêm skinShift
  '木': { tooMuch: { cheek: 0.30, long: 0.15 }, tooLittle: { long: -0.25, jaw: -0.20 } },
  '火': { tooMuch: { }, tooLittle: { eye: -0.15 } },
  '土': { tooMuch: { cheek: -0.35, chin: -0.25, jaw: 0.15 }, tooLittle: { cheek: 0.25, jaw: -0.15 } },
  '金': { tooMuch: { cheek: 0.35, bridge: 0.15 }, tooLittle: { cheek: -0.25, bridge: -0.25, brow: -0.15 } },
  '水': { tooMuch: { cheek: -0.35, chin: -0.25, long: -0.15, eye: -0.20 }, tooLittle: { lip: -0.20, cheek: 0.15 } },
};
const WX_SKIN = { 火: { tooMuch: 0.06, tooLittle: -0.05 }, 土: { tooMuch: 0.04 }, 水: { tooLittle: 0.03 } }; // 'đỏ mặt' · 'nhợt nhạt' · 'da sạm' · 'khô'
const WX_REGION = { // «vùng tướng» của từng hành (spec §2: Dụng thần được bổ → nới nhẹ vùng này; Kỵ thần thừa → thái quá)
  '木': { long: 1 }, '火': { eye: 1 }, '土': { cheek: -1, chin: -1 }, '金': { bridge: 1, jaw: 1 }, '水': { eye: 1, lip: 1 },
};
const W_JI = 0.20;        // Kỵ thần: modifier tooMuch × 0.5 (= 0.5 × biên độ quá mạnh)
const W_YONG = 0.20;      // Dụng thần: 0.5 × tooMuch → balanced
const MOD_CAP = 0.60;     // LOẠI TƯỚNG do nhật chủ quyết: tổng modifier (hành / Dụng Kỵ / vượng suy / thập thần) không lấn quá nền
const JIT = 0.08, JIT_NEUTRAL = 0.12;
const AXES = Object.freeze(['long', 'jaw', 'chin', 'cheek', 'brow', 'eye', 'bridge', 'noseR', 'lip']); // thứ tự rút jitter (cố định)
const ZERO_BIAS = Object.freeze({ h: 0, b: 0 });

/** 6 hình mặt — FACE_READING §2 (physiognomy-extra.js): nhận dạng bằng bộ morph cuối cùng */
export const FACE_TYPES = Object.freeze({
  dien: Object.freeze({ vi: 'chữ Điền (田)', note: 'vuông, trán ≈ cằm, xương hàm rõ' }),
  do: Object.freeze({ vi: 'chữ Do (由)', note: 'trán hẹp, cằm/hàm rộng' }),
  giap: Object.freeze({ vi: 'chữ Giáp (甲)', note: 'trán rộng, cằm hẹp' }),
  dung: Object.freeze({ vi: 'chữ Dụng (用)', note: 'giữa mặt (gò má) nở, hai đầu thót' }),
  muc: Object.freeze({ vi: 'chữ Mục (目)', note: 'dài–hẹp, trán–cằm đều thon' }),
  than: Object.freeze({ vi: 'chữ Thân (申)', note: 'trán–cằm hẹp, giữa mặt hơi thắt' }),
});

// ---------------------------------------------------------------------------
// Dọn đầu vào — không bao giờ ném lỗi
// ---------------------------------------------------------------------------
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const r3 = (v) => +(Math.round(v * 1000) / 1000).toFixed(3);
const fin = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };

/** 'nam' | 'nữ' | null — nhận mọi cách ghi của engine (core.js isMaleGender) + 1/0 */
export function normalizeGender(g) {
  const s = String(g == null ? '' : g).trim().toLowerCase();
  if (['nam', 'male', 'm', 'man', 'boy', '男', '1'].includes(s)) return 'nam';
  if (['nữ', 'nu', 'female', 'f', 'woman', 'girl', '女', '0'].includes(s)) return 'nữ';
  return null;
}
function cleanPct(p) {
  if (!p || typeof p !== 'object') return null;
  const out = {}; let sum = 0;
  for (const w of WUXING) { const v = fin(p[w]); out[w] = v != null && v > 0 ? v : 0; sum += out[w]; }
  if (!(sum > 0)) return null;
  // Số % của engine (wx.pct) giữ NGUYÊN — đúng sang số với assessAppearance (ngưỡng 40 % / 15 % / 25 %);
  // chỉ đổi ra % khi người gọi đưa trọng số thô (tổng xa 100).
  if (Math.abs(sum - 100) > 2) for (const w of WUXING) out[w] = +(out[w] / sum * 100).toFixed(1);
  return out;
}

// ---------------------------------------------------------------------------
// Ngày can chi THUẦN TOÁN — chu kỳ 60 ngày chạy đều trên lịch Gregory (không cần lunar-javascript)
// Đã đối chiếu engine chart.js › buildChart trên 6.800 ngày ngẫu nhiên 1900–2099 (test): 0 lệch.
// hour >= 23 → tính ngày hôm sau (子时换日 — cùng quy ước ziShiRoll của engine).
// ---------------------------------------------------------------------------
const jdn = (y, m, d) => { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045; };
export function dayGanOf(year, month, day, hour = null) {
  const fy = fin(year), fm = fin(month), fd = fin(day);
  if (fy == null || fm == null || fd == null) return null;
  const y = Math.trunc(fy), m = Math.trunc(fm), d0 = Math.trunc(fd);
  if (!(y >= -4712 && y <= 9999) || !(m >= 1 && m <= 12) || !(d0 >= 1 && d0 <= 31)) return null;
  const h = fin(hour), roll = (h != null && h >= 23) ? 1 : 0;
  const chk = new Date(y, m - 1, d0);
  if (chk.getMonth() !== m - 1 || chk.getDate() !== d0) return null; // ngày không có thật (30/2, 32/1…) → coi như chưa lập số
  const dt = new Date(y, m - 1, d0 + roll); // 23:xx → ngày hôm sau
  const k = (jdn(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()) + 49) % 60;
  return { gan: GAN10[k % 10], zhi: ZHI12[k % 12], wx: GAN_WX[GAN10[k % 10]] };
}

// ---------------------------------------------------------------------------
// Adapter: kết quả analyze() của engine → chartFields (đúng các trường spec §5, không lấy gì khác)
// ---------------------------------------------------------------------------
const thisYear = () => { try { return new Date().getFullYear(); } catch (e) { return 2000; } };
export function chartFieldsOf(R) {
  const c = (R && typeof R === 'object') ? (R.chart || R) : null; // assessAppearance nhận cả lá bọc .chart lẫn trụ trực tiếp
  const out = {};
  const gan = c?.dayMaster?.gan || c?.dayGan || null;
  out.dayGan = GAN_BASE[gan] ? gan : null;
  const pct = cleanPct(R?.wx?.pct); if (pct) out.wxPct = pct;
  const y = R?.yong;
  if (y && typeof y === 'object') {
    if (WUXING.includes(y.primary)) out.yongPrimary = y.primary;
    if (WUXING.includes(y.ji)) out.yongJi = y.ji;
  }
  if (typeof R?.strength?.level === 'string' && R.strength.level) out.strengthLevel = R.strength.level;
  const pillars = c?.pillars;
  if (pillars && typeof pillars === 'object') { // đếm THẬP THẦN trên 3 can năm / tháng / giờ (trụ ngày = 日主)
    const gods = { quansa: 0, thucan: 0, thuong: 0 };
    for (const k of ['year', 'month', 'time']) {
      const gd = pillars[k]?.ganGod;
      for (const g of Object.keys(gods)) if (GODS[g].includes(gd)) gods[g]++;
    }
    out.gods = gods;
  }
  const yr = fin(c?.input?.year);
  if (yr != null && yr > 0) out.age = clamp(thisYear() - yr, 0, 130); // cùng cách assessAppearance tính tuổi
  return out;
}
/** R = kết quả chartOf()/analyze(). gender thiếu → lấy theo lá số (chart.input.gender). */
export function faceFromAnalyze(R, gender = null, seed = null) {
  const g = normalizeGender(gender) ?? normalizeGender(R?.chart?.input?.genderNorm) ?? normalizeGender(R?.chart?.input?.gender);
  return faceFromChart(chartFieldsOf(R), g, seed);
}

// ---------------------------------------------------------------------------
// Lá số TỔNG HỢP cho NPC — thuần seed, RẺ (không chạy analyze(): đỡ CPU cho đám đông)
// dayGan ∈ 10 can · wxPct dịu quanh 20 % (≈ 22 % lá lệch nhẹ một hành 30–45 %) · thập thần 3 can · vượng suy · Dụng/Kỵ
// ---------------------------------------------------------------------------
export function syntheticChartForNpc(seed, age = 30) {
  const r = seededRng(`npcchart|${seed ?? ''}`);
  const dayGan = GAN10[Math.floor(r() * 10) % 10], dm = GAN_WX[dayGan];
  const spread = r() < 0.22 ? 15 : 7;
  const raw = {}; let sum = 0;
  for (const w of WUXING) { const v = Math.max(0, 20 + (r() - 0.5) * 2 * spread); raw[w] = v; sum += v; }
  const wxPct = {}; for (const w of WUXING) wxPct[w] = +(raw[w] / sum * 100).toFixed(1);
  const strong = r() < 0.45;
  const pool = strong ? [SHENG[dm], KE[dm], KE_BY[dm]] : [SHENG_BY[dm], dm]; // vượng → Thực/Tài/Quan tiết khắc; nhược → Ấn/Tỷ
  const yongPrimary = pool[Math.floor(r() * pool.length) % pool.length];
  const gods = { quansa: 0, thucan: 0, thuong: 0 };
  for (let i = 0; i < 3; i++) { // 3 can năm/tháng/giờ: Tỷ Kiếp 20 % · Thực Ấn 30 % · Thương Tài 30 % · Quan Sát 20 %
    const x = r();
    if (x < 0.2) continue; else if (x < 0.5) gods.thucan++; else if (x < 0.8) gods.thuong++; else gods.quansa++;
  }
  const lv = r();
  const a = fin(age);
  return {
    dayGan, wxPct, yongPrimary, yongJi: KE_BY[yongPrimary], gods,
    strengthLevel: strong ? (lv < 0.2 ? 'Thân quá vượng' : 'Thân vượng') : (lv < 0.25 ? 'Thân quá nhược' : 'Thân nhược'),
    ...(a != null ? { age: clamp(a, 0, 130) } : {}),
  };
}

// ---------------------------------------------------------------------------
// HÀM CHÍNH — chartFields + giới tính + seed → bộ tham số mặt
// ---------------------------------------------------------------------------
function emptyMorphs() { const m = {}; for (const n of FACE_MORPHS) m[n] = 0; return m; }
function neutralFace(g, seed) {
  const morphs = emptyMorphs(), rules = [];
  const hasSeed = seed != null && String(seed).length > 0;
  if (g && hasSeed) { // «chưa lập số, tướng chưa định»: chỉ nét riêng theo hạt, không thêm tướng giới
    const rnd = seededRng(`face|${seed}`);
    const j = () => r3((rnd() - 0.5) * 2 * JIT_NEUTRAL);
    for (const k of ['long', 'jaw', 'brow', 'bridge', 'noseR', 'lip']) morphs[`mq_${{ long: 'face_long', jaw: 'jaw_wide', brow: 'brow_bone', bridge: 'nose_bridge', noseR: 'nose_round', lip: 'lip_full' }[k]}`] = j();
    for (const [ax, [plus, minus]] of Object.entries(FACE_AXES)) { const v = j(); morphs[v >= 0 ? plus : minus] = Math.abs(v); }
  }
  return Object.freeze({ morphs: Object.freeze(morphs), skinShift: 0, beard: null, type: null, bias: ZERO_BIAS, rules: Object.freeze(rules), info: null });
}

export function faceFromChart(fields, gender, seed = null) {
  const F = (fields && typeof fields === 'object') ? fields : {};
  const g = normalizeGender(gender) ?? normalizeGender(F.gender);
  const gan = GAN_BASE[F.dayGan] ? F.dayGan : null;
  if (!gan) return neutralFace(g, seed); // chưa lập số → trung tính, không ném lỗi

  const base = GAN_BASE[gan], mod = {};
  const rules = [`GAN_${gan}`];
  const add = (k, v) => { if (v) mod[k] = (mod[k] || 0) + v; };

  // 1. Hành chủ đạo — đúng cách assessAppearance chọn (dominant = max; ≥ 40 % QUÁ MẠNH, ≤ 15 % QUÁ YẾU, còn lại cân)
  const pct = cleanPct(F.wxPct);
  let dom = null, domPct = 0, kind = null;
  if (pct) {
    for (const w of WUXING) if (dom === null || pct[w] > pct[dom]) dom = w;
    domPct = pct[dom];
    kind = domPct >= 40 ? 'tooMuch' : domPct <= 15 ? 'tooLittle' : 'balanced';
    rules.push(`WX_${dom}.${kind}`);
    for (const [k, v] of Object.entries(WX_MOD[dom][kind] || {})) add(k, v);
  }
  const beauty = [];
  const atLeast = (w, n) => !!(pct && pct[w] >= n); // cùng ngưỡng 25 % với assessAppearance
  const jinShui = atLeast('金', 25) && atLeast('水', 25), muHuo = atLeast('木', 25) && atLeast('火', 25), muJin = atLeast('木', 25) && atLeast('金', 25);
  if (muHuo) { beauty.push('muHuo'); rules.push('BEAUTY_COMBOS.muHuo'); add('eye', 0.15); }                     // 'Sáng + duyên — đẹp rạng rỡ'
  if (muJin) { beauty.push('muJin'); rules.push('BEAUTY_COMBOS.muJin'); add('jaw', 0.25); add('cheek', 0.30); } // 'Mộc Kim điêu khắc: jaw góc + gò má nổi'
  if (jinShui) { beauty.push('jinShui'); rules.push('BEAUTY_COMBOS.jinShui'); add('cheek', 0.10); add('lip', 0.15); } // mặt «sắc sảo mềm»

  // 2. Dụng thần được bổ → vùng tướng của hành đó nới nhẹ (dấu đẹp); Kỵ thần thừa → dấu «thái quá»
  const yp = WX_REGION[F.yongPrimary] ? F.yongPrimary : null, yj = WX_REGION[F.yongJi] ? F.yongJi : null;
  if (yp) { rules.push(`YONG_${yp}`); for (const [k, s] of Object.entries(WX_REGION[yp])) add(k, s * W_YONG); }
  if (yj) { rules.push(`JI_${yj}`); for (const [k, s] of Object.entries(WX_REGION[yj])) add(k, -s * W_JI); }

  // 3. Thân vượng → má cằm đầy (vượng khí hiện hình); Thân nhược → má hóp nhẹ
  const lv = String(F.strengthLevel || '');
  if (/nhược/.test(lv)) { const q = /quá/.test(lv); rules.push(q ? 'STRENGTH.quaNhuoc' : 'STRENGTH.nhuoc'); add('cheek', q ? 0.30 : 0.20); }
  else if (/vượng/.test(lv)) { const q = /quá/.test(lv); rules.push(q ? 'STRENGTH.quaVuong' : 'STRENGTH.vuong'); add('cheek', q ? -0.35 : -0.25); add('chin', q ? -0.30 : -0.25); }

  // 4. Thập thần (3 can năm/tháng/giờ): Quan Sát ≥ 2 nét cương · Thực Ấn ≥ 2 phúc hậu · Thương Tài ≥ 2 mắt dài sắc
  const gd = (F.gods && typeof F.gods === 'object') ? F.gods : {};
  if ((fin(gd.quansa) | 0) >= 2) { rules.push('GODS.quansa'); add('brow', 0.30); add('jaw', 0.30); }
  if ((fin(gd.thucan) | 0) >= 2) { rules.push('GODS.thucan'); add('cheek', -0.25); add('lip', 0.25); }
  if ((fin(gd.thuong) | 0) >= 2) { rules.push('GODS.thuong'); add('eye', -0.30); }

  // 5. Giới tính (GAN_APPEARANCE can Kim: 庚 «nam tính» / 辛 «nữ tính»); râu chỉ nam biết chắc là nam
  //    (người chơi mặc định rig hero_m nên giới tính thiếu → tướng nam, KHÔNG râu — không ném lỗi)
  const gen = {}, gKnown = g;
  if (g === 'nữ') { rules.push('GENDER.nữ'); gen.cheek = -0.25; gen.lip = 0.25; gen.eye = 0.15; gen.chin = 0.20; }
  else { rules.push(g === 'nam' ? 'GENDER.nam' : 'GENDER_default'); gen.jaw = 0.20; gen.brow = 0.30; }

  // 6. Râu: nam · tuổi ≥ 28 · Kim/Thổ vượng (nhật chủ can Kim/Thổ, hoặc hành chủ đạo Kim/Thổ ≥ 40 %)
  const ganWx = GAN_WX[gan];
  const strongWx = (kind === 'tooMuch' && (dom === '金' || dom === '土')) ? dom : null;
  const beardWx = strongWx || ((ganWx === '金' || ganWx === '土') ? ganWx : null);
  const age = fin(F.age);
  let beard = null;
  if (gKnown === 'nam' && beardWx && age != null && age >= 28) {
    beard = (beardWx === '金' || gan === '戊') ? 'long' : 'goatee';
    rules.push(`BEARD.${beard}`);
  }

  // 7. Ghép: nền + modifier (kẹp) + tướng giới + jitter (± 0.08, seededRng('face|<seed>') — hai lá giống nhau không thành sinh đôi)
  const rnd = seededRng(`face|${seed ?? ''}`);
  const jit = {}; for (const k of AXES) jit[k] = (rnd() - 0.5) * 2 * JIT;
  // Nét ĐỊNH TƯỚNG của nhật chủ (nền ≠ 0) không bị modifier / jitter kéo về quá nửa hoặc lật dấu: LOẠI TƯỚNG do lá số quyết
  // (vd. 甲 mặt dài ≥ 0,425 với MỌI lá số; 癸 nữ môi đầy ≥ 0,25 + 0,25 ≥ 0,45). Tướng giới tính cộng lên sau, không bị mài.
  const axis = (k, b = 0) => {
    const raw = b + clamp(mod[k] || 0, -MOD_CAP, MOD_CAP) + jit[k];
    const v = (b > 0 ? Math.max(raw, b * 0.5) : b < 0 ? Math.min(raw, b * 0.5) : raw) + (gen[k] || 0);
    return r3(clamp(v, -1, 1));
  };
  const morphs = emptyMorphs();
  morphs.mq_face_long = axis('long', base.long); morphs.mq_jaw_wide = axis('jaw', base.jaw); morphs.mq_brow_bone = axis('brow', base.brow);
  morphs.mq_nose_bridge = axis('bridge', base.bridge); morphs.mq_nose_round = axis('noseR', base.noseR); morphs.mq_lip_full = axis('lip', base.lip);
  const pair = (ax, k) => { const v = axis(k, base[k]); morphs[FACE_AXES[ax][v >= 0 ? 0 : 1]] = Math.abs(v); }; // cặp đối nhau: chỉ một morph khác 0
  pair('chin', 'chin'); pair('cheek', 'cheek'); pair('eye', 'eye');

  // 8. Sắc da → uVar.x có sẵn (charMaterial kẹp ± 0.1): hành nhật chủ + modifier + nhan sắc (Kim Thủy phùng thắng cùng lúc có Mộc Hỏa)
  let sk = GAN_SKIN[ganWx] + (kind ? (WX_SKIN[dom]?.[kind] || 0) : 0);
  if (muHuo) sk = Math.max(sk + 0.05, 0.02);   // 'Sáng + duyên — đẹp rạng rỡ' → ấm, má hồng
  if (jinShui) sk = Math.min(sk - 0.06, -0.03); // 'da trắng + ẩm' → lạnh sáng
  const skinShift = r3(clamp(fin(sk) ?? 0, -0.1, 0.1));

  return Object.freeze({
    morphs: Object.freeze(morphs), skinShift, beard, type: classifyFace(morphs), bias: GAN_BIAS[gan], rules: Object.freeze(rules),
    info: Object.freeze({ gan, gender: gKnown, dominant: dom, dominantPct: dom ? domPct : null, modType: kind, beauty: Object.freeze(beauty), yongPrimary: yp, yongJi: yj }),
  });
}

/**
 * Bản mặt KHÔNG khai râu: bỏ `beard` + mọi rule BEARD.* (morph / da / các rule khác giữ nguyên). Trả lại đúng đối tượng
 * nếu mặt vốn không có râu. Dùng cho nhân vật không mang gear râu (người chơi, NPC mà vai / rig không cho phép).
 */
export function faceWithoutBeard(params) {
  if (!params || typeof params !== 'object' || params.beard == null) return params;
  const rules = (Array.isArray(params.rules) ? params.rules : []).filter((r) => !String(r).startsWith('BEARD.'));
  return Object.freeze({ ...params, beard: null, rules: Object.freeze(rules) });
}

/** 12 số theo FACE_MORPHS (thứ tự cố định) — thiếu / NaN → 0 */
export function faceMorphVector(params) {
  const m = (params && params.morphs && typeof params.morphs === 'object') ? params.morphs : {};
  return FACE_MORPHS.map((n) => { const v = fin(m[n]); return v == null ? 0 : clamp(v, -1, 1); });
}
/** Chữ ký gọn của bộ mặt (26 hex: 12 morph lượng tử hoá 1/255 + skinShift) — dùng cho visualSignature chống nhân bản */
export function faceKey(params) {
  let s = '';
  for (const v of faceMorphVector(params)) s += clamp(Math.round((v + 1) * 127.5), 0, 255).toString(16).padStart(2, '0');
  const sk = fin(params?.skinShift) ?? 0;
  return s + clamp(Math.round((clamp(sk, -0.1, 0.1) + 0.1) * 1275), 0, 255).toString(16).padStart(2, '0');
}
function classifyFace(m) {
  const L = m.mq_face_long, J = m.mq_jaw_wide, T = m.mq_chin_taper, R = m.mq_chin_round, H = m.mq_cheek_high, F = m.mq_cheek_full, K = F + 0.5 * H;
  const score = {
    dien: J - 0.5 * Math.abs(T - R) - 0.3 * Math.max(0, L),          // vuông, xương hàm rõ
    do: 0.6 * J + 1.2 * R + 0.4 * F - 0.2 * Math.max(0, L),           // cằm/hàm rộng (mặt tròn, đầy)
    giap: T - 0.4 * J,                                                 // cằm hẹp
    dung: 0.5 * K + 0.5 * H - 0.6 * J + 0.3 * T - 0.2 * Math.abs(L),  // giữa mặt (gò má) nở, hai đầu thót
    muc: L - 0.8 * J - 0.3 * Math.abs(T - R),                          // dài–hẹp
    than: 1.1 * L - 0.5 * J - 0.5 * K,                                 // trán–cằm hẹp, giữa mặt thắt
  };
  let best = null, bv = 0.15; // mặt phẳng (mọi morph nhỏ) → không gán hình
  for (const k of Object.keys(FACE_TYPES)) if (score[k] > bv) { bv = score[k]; best = k; }
  return best;
}

// ---------------------------------------------------------------------------
// Người chơi — chỉ đọc hồ sơ ĐÃ LƯU (main.js cổng vào + applyIncarnation): KHÔNG thêm trường save, KHÔNG chạy engine
//   state.player = { look, birth:{y,m,d,h,mi,gender,hourUnknown}, yong:{primary,accent,ji}, robe, accent, incarnation?:{year,month,day,hour,minute,gender} }
// Có gì dùng nấy: nhật chủ (ngày can tính thuần), giới tính, Dụng / Kỵ. Ngũ hành % · vượng suy · thập thần không nằm trong
// hồ sơ → những luật đó không chạy cho người chơi (mọi đường tạo mặt người chơi đều qua MỘT hàm này nên không lệch nhau).
// ---------------------------------------------------------------------------
export function playerChartFields(player) {
  const p = (player && typeof player === 'object') ? player : {};
  const inc = p.incarnation, b = p.birth;
  const useInc = !!(inc && typeof inc === 'object' && fin(inc.year) != null && fin(inc.month) != null && fin(inc.day) != null);
  const src = useInc ? inc : b;
  if (!src || typeof src !== 'object' || fin(src.year ?? src.y) == null || fin(src.month ?? src.m) == null || fin(src.day ?? src.d) == null) return null;
  const hour = useInc ? fin(inc.hour) : (b.hourUnknown ? null : fin(b.h));
  const dp = dayGanOf(src.year ?? src.y, src.month ?? src.m, src.day ?? src.d, hour);
  if (!dp) return null;
  const yong = (p.yong && typeof p.yong === 'object') ? p.yong : {};
  const out = { dayGan: dp.gan };
  if (WUXING.includes(yong.primary)) out.yongPrimary = yong.primary;
  if (WUXING.includes(yong.ji)) out.yongJi = yong.ji;
  // tuổi để xét râu: theo NGÀY SINH THẬT (nhân vật không đổi tuổi khi đầu thai); không có thì theo năm của lá số đang dùng
  const by = fin(b?.y);
  out.age = clamp(thisYear() - (by ?? fin(src.year ?? src.y)), 0, 130);
  return out;
}
export function playerGender(player) {
  const p = (player && typeof player === 'object') ? player : {};
  return normalizeGender(p.incarnation?.gender) ?? normalizeGender(p.birth?.gender) ?? (p.look === 'hero_f' ? 'nữ' : p.look === 'hero_m' ? 'nam' : null);
}
/** Mặt người chơi từ hồ sơ đã lưu. seed thiếu → dùng khóa sinh của lá số đang dùng (đầu thai đổi lá → đổi nét riêng). */
export function faceForPlayer(player, seed = null) {
  const p = (player && typeof player === 'object') ? player : {};
  const src = (p.incarnation && fin(p.incarnation.year) != null) ? p.incarnation : p.birth;
  const s = src && typeof src === 'object' ? `${src.year ?? src.y}-${src.month ?? src.m}-${src.day ?? src.d}-${src.hour ?? src.h}-${src.minute ?? src.mi}` : '';
  const key = seed ?? (s ? `${s}|${playerGender(p) || ''}` : null);
  // Rig hero chưa nhận gear râu ở chỗ tạo nhân vật (render3d › ensureHero không truyền gear; râu người chơi là quyết định
  // riêng — đụng phụ kiện người chơi tự chọn) → mặt người chơi KHÔNG khai râu: mô tả phải nói đúng điều đang thấy.
  // Lá số vẫn cho lời «nên râu» qua faceFromChart(playerChartFields(p), …).beard khi nào nối gear người chơi.
  return faceWithoutBeard(faceFromChart(playerChartFields(p), playerGender(p), key));
}

// ---------------------------------------------------------------------------
// GIẢI THÍCH — câu Việt TRÍCH rule KB. Mỗi câu mang token (GAN_ / WX_ / BEAUTY_ / CUNG_).
// Chưa lập số → «Tướng sẽ định khi lập lá số». lang dành cho sau (mới có 'vi'; UI bọc qua tx() khi cần).
// ---------------------------------------------------------------------------
const WX_VI = Object.freeze({ 木: 'Mộc', 火: 'Hỏa', 土: 'Thổ', 金: 'Kim', 水: 'Thủy' });
const KIND_VI = Object.freeze({ tooMuch: 'QUÁ MẠNH', tooLittle: 'QUÁ YẾU', balanced: 'cân' });
const REGION_VI = Object.freeze({
  '木': 'mặt dài, mày mềm', '火': 'mắt sáng', '土': 'má, cằm đầy', '金': 'sống mũi, góc hàm', '水': 'mắt to, môi đầy',
});
// KHÓA = id rule NGUYÊN VĂN như faceFromChart đẩy vào `rules` (GENDER.nam · GENDER.nữ · STRENGTH.vuong · GENDER_default…).
// Tra THẲNG RULE_TEXT[id] — không đổi dạng id bằng regex ở đây (lỗi thật 25/11: regex bắt «GENDER_» / «STRENGTH_» gạch dưới
// trong khi id là «GENDER.nam» → mọi câu thân vượng / thập thần / râu / giới tính rơi âm thầm; test «mọi rule id đều có câu» chặn hồi quy).
const RULE_TEXT = Object.freeze({
  GENDER_default: () => 'Chưa rõ giới tính — mang tướng nam mặc định: hàm rộng, gò mày rõ (GAN_APPEARANCE.庚 · «nam tính»)',
  'GENDER.nam': () => 'Tướng nam — hàm rộng, gò mày rõ (GAN_APPEARANCE.庚 · «sắc sảo, góc cạnh, nam tính»)',
  'GENDER.nữ': () => 'Tướng nữ — má, môi đầy, mắt to, cằm thon (GAN_APPEARANCE.辛 · «thanh tú, đẹp, tinh tế, nữ tính»)',
  'BEARD.long': () => 'Râu dài — nam, Kim vượng, tuổi từ 28 (GAN_APPEARANCE.庚 · WX_APPEARANCE_MOD.金)',
  'BEARD.goatee': () => 'Râu dê — nam, Thổ vượng, tuổi từ 28 (GAN_APPEARANCE.戊 · WX_APPEARANCE_MOD.土)',
  'STRENGTH.vuong': () => 'Thân vượng, khí hiện hình — má cằm đầy (五行相貌 · GAN_APPEARANCE.build)',
  'STRENGTH.quaVuong': () => 'Thân quá vượng, khí tràn — má cằm rất đầy (五行相貌 · GAN_APPEARANCE.build)',
  'STRENGTH.nhuoc': () => 'Thân nhược — má hóp nhẹ (五行相貌 · GAN_APPEARANCE.build)',
  'STRENGTH.quaNhuoc': () => 'Thân quá nhược — má hóp (五行相貌 · GAN_APPEARANCE.build)',
  'GODS.quansa': () => 'Quan Sát ≥ 2 — gò mày, góc hàm nét cương (FACE_READING §3 · ngũ quan; ý Quan Sát ứng CUNG_官禄)',
  'GODS.thucan': () => 'Thực Ấn ≥ 2 — má đầy, môi dày, phúc hậu (FACE_READING §3 · ngũ quan; ý phúc hậu ứng CUNG_福德)',
  'GODS.thuong': () => 'Thương Tài ≥ 2 — mắt dài sắc (FACE_READING §3 · ngũ quan; ý Tài ứng CUNG_妻妾)',
});
const RULE_TOKEN = /GAN_|WX_|BEAUTY_|CUNG_/;

export function describeFace(params, lang = 'vi') {
  const p = (params && typeof params === 'object') ? params : null;
  const rules = Array.isArray(p?.rules) ? p.rules : [];
  if (!rules.length) return ['Tướng sẽ định khi lập lá số'];
  const inf = p.info || {};
  const out = [];
  for (const raw of rules) {
    const r = String(raw);
    let s = null;
    const gan = GAN_FACE[r.slice(4)];       // GAN_甲
    const wx = /^WX_([木火土金水])\.(tooMuch|tooLittle|balanced)$/.exec(r);
    const beauty = /^BEAUTY_COMBOS\.(\w+)$/.exec(r);
    const yong = /^(YONG|JI)_([木火土金水])$/.exec(r);
    const fixed = RULE_TEXT[r]; // GENDER_* · BEARD_* · STRENGTH_* · GODS_* — tra bằng đúng id rule
    if (r.startsWith('GAN_') && gan) s = `Nhật chủ ${gan.vi} — ${gan.xiang}: ${gan.face} (十干体象 · GAN_APPEARANCE.${r.slice(4)})`;
    else if (wx) {
      const w = wx[1], k = wx[2], m = WX_FACE_MOD[w]?.[k] || '';
      const lead = k === 'balanced' ? `Ngũ hành cân, ${WX_VI[w]} dẫn đầu` : `Hành ${WX_VI[w]} chủ đạo`;
      s = `${lead}${inf.dominantPct != null ? ` ${inf.dominantPct} %` : ''} — ${k === 'balanced' ? '' : `${KIND_VI[k]}: `}${m} (五行相貌 · WX_APPEARANCE_MOD.${w}.${k})`;
    } else if (beauty && FACE_BEAUTY[beauty[1]]) { const b = FACE_BEAUTY[beauty[1]]; s = `${b.name} — ${b.condition}: ${b.effect} (BEAUTY_COMBOS.${beauty[1]})`; }
    else if (yong && REGION_VI[yong[2]]) s = yong[1] === 'YONG'
      ? `Dụng thần ${WX_VI[yong[2]]} — tướng phát theo Dụng: ${REGION_VI[yong[2]]} (WX_APPEARANCE_MOD.${yong[2]}.balanced × 0.5)`
      : `Kỵ thần ${WX_VI[yong[2]]} thừa — vùng tướng ${WX_VI[yong[2]]} (${REGION_VI[yong[2]]}) hơi thái quá (WX_APPEARANCE_MOD.${yong[2]}.tooMuch × 0.5)`;
    else if (fixed) s = fixed();
    if (s && RULE_TOKEN.test(s)) out.push(s);
  }
  const t = FACE_TYPES[p.type];
  if (t) out.push(`Hình mặt ${t.vi} — ${t.note} (FACE_READING §2 · CUNG_相貌)`);
  return out;
}
