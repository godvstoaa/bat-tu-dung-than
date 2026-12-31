// ============================================================================
//  得令 得地 得势 — 3 PHÁP ĐO VƯỢNG SUY (WHY thân mạnh/yếu)
//  "Vì sao tôi thân mạnh (hay yếu)? Mạnh do ĐẮC LỆNH, ĐẮC ĐỊA hay ĐẮC THẾ?"
//  * 3 pháp cổ (cùng bổ sung cho scoreWuXing/analyzeStrength):
//    1) 得令 (đắc lệnh): hành Nhật Chủ = hành tháng lệnh (hoặc hành Ấn sinh nó).
//    2) 得地 (đắc địa): Nhật Chủ THÔNG CĂN trong tàng can (có «rễ»).
//    3) 得势 (đắc thế): nhiều thiên can/tàng cùng hành (Tỷ Kiếp trợ).
//  * Đạt ≥2 pháp → thân mạnh «chính thống»; đạt 0-1 → thân nhược. ĐẶC BIỆT: nếu
//    mạnh nhưng KHÔNG do 3 pháp mà do Ấn vượng (tài nguyên quá dồi dào) → «thân mạnh
//    do Ấn» — mạnh nhưng dễ thụ động/phụ thuộc/ít quyết đoán.
//  * [WP1 30/12/2026] verdict/summary HOÀ GIẢI theo verdict cha R.strength (analyzeStrength
//    — nơi quyết Dụng Thần): không bao giờ trái hướng với cha — mở đầu theo hướng khớp
//    cha, chẩn đoán N/3 pháp thành dữ kiện phụ (cờ reconciled=true). Hai bên tự đồng
//    hướng thì giữ nguyên chữ cũ (reconciled=false). Số đo không đổi — chỉ chọn chữ.
//  Nguồn: 渊海子平 得令得地得势, 滴天髓 旺衰判断, 子平真诠 身强身弱.
// ============================================================================
import { GAN, HIDDEN, HIDDEN_WEIGHT, WX_VI } from './constants.js';
import { tongGen } from './tonggen.js';

const SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' }; // a sinh b

/**
 * @returns {{ deLenh, deDia, deShi, count, dmWx, monthMainWx, monthCommandWx, silingWx, root, biCount, yinWx, yinRoot, verdict, driver, note, summary, reconciled }}
 *  reconciled: true khi verdict 3 pháp được hoà giải theo verdict cha R.strength
 *  (khớp hướng tổng hợp — gồm nhóm «mạnh do Ấn»); false khi hai bên tự đồng hướng.
 */
export function strength3Fa(R) {
  const dmWx = R.chart.dayMaster.wx;
  const monthMainWx = R.strength?.monthMainWx;
  const pillars = R.chart.pillars;

  // 1) 得令: can THỐNG LỆNH (人元司令分野 月令用事) = 日主 hành hoặc lệnh sinh 日主 (Ấn).
  //   [IMPROV 1 sync với chart.js analyzeStrength] trước đây dùng NHỊ PHÂN bản khí nguyệt chi
  //   (monthMainWx) — sai với sinh nửa đầu tháng khi dư khí thống lệnh (vd 甲 sinh 辰月 ngày ≤9:
  //   乙木司令, bản khí 戊 → nhận thất lệnh oan). Nay ưu tiên R.strength.siling / R.siling
  //   (can 司令 theo ngày-into-tháng, chart.js computeSiling) → fallback bản khí khi null.
  const silingWx = (R.strength && R.strength.siling && R.strength.siling.wx) || (R.siling && R.siling.wx) || null;
  const cmdWx = silingWx || monthMainWx || null;
  const deLenh = cmdWx != null && (cmdWx === dmWx || SHENG[cmdWx] === dmWx);

  // 2) 得地: thông căn (tổng căn of 日主 hành)
  const root = tongGen(R.chart, dmWx);
  const deDia = root.total >= 1.0; // có căn đáng kể

  // 3) 得势: «干透比劫» — đếm THIÊN CAN Tỷ/Kiếp LỘ (cùng hành) ngoài Nhật Can.
  //   [loop 72 sửa double-count] trước đây cũng cộng tàng can (+0.5) → trùng 得地 (tongGen
  //   đã đếm tàng dmWx). Cổ法 (渊海子平) phân biệt: 得地 = thông căn (tàng, đo ĐỘ SÂU rễ);
  //   得势 = thiên can tỷ KIẾP LỘ (đo SỐ LƯỢNG đồng minh lộ). Tàng thuộc 得地, không thuộc 得势.
  let biCount = 0;
  for (const k of ['year', 'month', 'day', 'time']) {
    const p = pillars[k];
    if (k !== 'day' && GAN[p.gan].wx === dmWx) biCount += 1; // thiên can tỷ lộ
  }
  const deShi = biCount >= 1.5; // ≥2 can tỷ lộ = «党众多» (đắc thế rõ)

  const count = [deLenh, deDia, deShi].filter(Boolean).length;

  // Ấn lực (resource) — để detect «mạnh do Ấn»
  const yinWx = SHENG[dmWx] ? (Object.entries(SHENG).find(([, v]) => v === dmWx) || [])[0] : null; // hành sinh dm
  const yinRoot = yinWx ? tongGen(R.chart, yinWx).total : 0;

  let verdict, driver;
  if (count >= 2) { verdict = 'Thân mạnh (chính thống)'; driver = `đạt ${count}/3 pháp (${[deLenh && 'đắc lệnh', deDia && 'đắc địa', deShi && 'đắc thế'].filter(Boolean).join(', ') || 'không'}).`; }
  else if (count === 1) { verdict = 'Thân nhược nhẹ'; driver = `chỉ đạt 1/3 pháp.`; }
  else { verdict = 'Thân nhược'; driver = `không đạt pháp nào trong 3 pháp.`; }

  // đặc biệt: mạnh do Ấn (resource vượng) dù 3 pháp yếu — note giữ nguyên chữ + điều kiện
  let note = '';
  if (R.strength?.strong && count <= 1 && yinRoot >= 1.5) {
    note = ` → «mạnh do Ấn» (căn ${yinRoot.toFixed(1)}): mạnh nhưng dễ thụ động/phụ thuộc/ít quyết đoán, cần khắc phục bằng Dụng (Tài/Thực) thúc đẩy hành động.`;
  }

  // [WP1 30/12/2026 — sửa AI SAI hướng verdict] Hoà giải CHỮ với verdict cha R.strength
  // (analyzeStrength — nơi QUYẾT Dụng Thần). Trước đây module tự khai verdict độc lập →
  // ~26,6% lá strong=true bị 3 pháp kết luận «Thân nhược.» và ~4,0% lá strong=false bị
  // nói «Thân mạnh» — brief AI (ai.js WHY VƯỢNG SUY) in hai dòng kề nhau trái chiều, UI
  // (main.js renderStrength3Fa) in summary thô cho người chơi. Nay KHÔNG đổi số đo nào
  // (deLenh/deDia/deShi/root/biCount/yinRoot/count/note y nguyên) — chỉ nhánh CHỌN CHỮ:
  // mở đầu theo hướng khớp cha, chẩn đoán N/3 pháp thành dữ kiện phụ, lời giải thích
  // CHỈ dẫn số ĐÃ ĐO trong hàm (root, biCount, yinRoot, count).
  const parentStrong = R.strength ? (R.strength.strong === true ? true : R.strength.strong === false ? false : null) : null; // [F3] strict — thiếu/undefined → null → rơi nhánh (3) chữ cũ
  const faFlags = `得令=${deLenh ? '✓' : '✗'}, 得地=${deDia ? '✓' + ` (căn ${root.total})` : '✗'}, 得势=${deShi ? '✓' + ` (tỷ ${biCount})` : '✗'}`;
  let reconciled = false; // true = verdict 3 pháp ĐÃ hoà giải theo verdict cha
  let summary;
  if (R.strength && parentStrong === true && count <= 1) {
    // (1) cha nói VƯỢNG, 3 pháp đọc yếu (0-1 pháp) — gồm cả lá «mạnh do Ấn» cũ:
    // verdict mở đầu «Thân vượng» khớp cha, note «mạnh do Ấn» (nếu có) giữ nguyên.
    reconciled = true;
    verdict = 'Thân vượng (tổng hợp engine)';
    // [F1] câu «chủ yếu từ Ấn» chỉ khi Ấn THỰC SỰ thống trị: điểm ngũ hành Ấn > điểm Nhật Chủ
    // (R.wx.score — cùng bảng điểm analyzeStrength dùng; field thiếu → câu tổng quát, không bịa).
    const anScore = R.wx && R.wx.score ? R.wx.score[yinWx] : undefined;
    const dmScore = R.wx && R.wx.score ? R.wx.score[dmWx] : undefined;
    const anThongTri = typeof anScore === 'number' && typeof dmScore === 'number' && anScore > dmScore;
    const giaiThich = yinWx && yinRoot >= 1.2 && anThongTri
      ? `Sức mạnh đến chủ yếu từ Ấn (${WX_VI[yinWx]}) có căn (yinRoot ${yinRoot.toFixed(2)}) mà 3 pháp chính không đếm.`
      : 'Sức mạnh đến từ căn nhánh/trung khí và phép tổng hợp (kể cả điều hậu) mà 3 pháp chính không đếm.';
    summary = `Nhật Chủ ${WX_VI[dmWx]}: ${verdict} — chẩn đoán ${count}/3 pháp (${faFlags}): ${driver} ${giaiThich}${note}`;
  } else if (R.strength && parentStrong === false && count >= 2) {
    // (2) NHÁNH ĐỐI XỨNG — cha nói NHƯỢC, 3 pháp đọc mạnh (≥2 pháp): verdict mở đầu
    // «Thân nhược» khớp cha; giải thích bằng đúng yếu tố analyzeStrength dùng thật
    // (tỉ lệ phù trợ thân = thân+Ấn đối lại khắc/tiết, cộng phụ 得令/得地 vào effRatio).
    reconciled = true;
    verdict = 'Thân nhược (tổng hợp engine)';
    // [F2] mệnh đề Dụng theo SỰ THẬT: Dụng ∈ {DM, Ấn} → Phù Ức trợ thân; Dụng ngoài nhóm
    // (override Điều Hậu / cách cục đặc biệt — chart.js computeFuYi/findYongShen) → nói đè.
    const yongP = R.yong && R.yong.primary;
    const dungClause = yongP == null ? '' : (yongP === dmWx || yongP === yinWx)
      ? ' Dụng Thần theo Phù Ức hướng trợ thân.'
      : ' Dụng Thần bị Điều Hậu / cách cục đặc biệt đè, không hẳn trợ thân.';
    summary = `Nhật Chủ ${WX_VI[dmWx]}: ${verdict} — chẩn đoán ${count}/3 pháp đọc mạnh (${faFlags}): ${driver} Phép tổng hợp (tỉ lệ phù trợ thân đối lại lực khắc/tiết, kể cả cộng 得令/得地) chấm nhược.${dungClause}`;
  } else {
    // (3) hai bên tự đồng hướng — giữ nguyên chữ cũ.
    summary = `Nhật Chủ ${WX_VI[dmWx]}: ${verdict}. ${driver}${note} (${faFlags}).`;
  }

  return { deLenh, deDia, deShi, count, dmWx, monthMainWx, monthCommandWx: cmdWx, silingWx,
    root: root.total, biCount, yinWx, yinRoot, verdict, driver, note, summary, reconciled };
}

export { SHENG };
