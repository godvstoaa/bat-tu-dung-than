// ============================================================================
//  TEST NEO-CHECKER — chấm độ chuẩn neo-data của câu trả lời AI vs brief (src/engine/neo-checker.js).
//  Vòng 1 (T1-T9): lỗi đo trên bản ghi 28/12/2026 — bắt oan trích điều kiện, else-if mất match,
//  «Nhật chủ vượng» trốn, can-chi chỉ khớp Hán, thiếu check Dụng.
//  Vòng 2 (V1-V20): findings kính soát — bỏ strip-quote → guard phạm vi câu; «nếu…,»; tự-sửa giữ
//  vế đích; em dash; vế trần trái brief luôn conflict; dungContradict không oan động từ thường;
//  can-chi chỉ đối chiếu 4 trụ thật của brief + dò cặp Hán + yearCtx hẹp + không phân biệt hoa/thường.
//  Vòng 3 (kính A 24 câu A01-A16/B01-B08 + kính B): M1 guard «hay|hoặc» thiếu mạnh|yếu; M2 strip
//  «hỷ dụng|kỵ dụng|kỵ thần»; M3 meta-ngôn ngữ («nghĩa là/là gì/…», dấu hỏi) → chính sách bảo thủ:
//  vế trần trái brief trong câu CÓ dấu hiệu meta → severity 'low' note 'mention', KHÔNG vào
//  hasRedFlag; LOW mở rộng phủ định «không hề/được gọi là»; LOW nới guard quy chiếu {0,160};
//  gate «sinh ngày/tháng/năm/giờ» cho canChiWrong.
//  Gọi HÀM THẬT app dùng (checkNeo; brief dựng bằng analyze + buildChartBrief thật). Lá số chính
//  (2007-11-20, nữ, 11:45) tái lập từ bản ghi lỗi thật 28/12/2026 (chỉ ngày + giờ + giới tính,
//  không tên/địa chỉ); lá số thứ hai (1996-10-13, nam) là mốc lập riêng để chiếu ngược brief
//  nhược, không phải dữ liệu người chơi.
//  Chạy: node scripts/test-ai-neo-checker.mjs
// ============================================================================
import assert from 'node:assert/strict';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkNeo } from '../src/engine/neo-checker.js';
import { analyze } from '../src/engine/chart.js';
import { buildChartBrief } from '../src/engine/ai.js';
import { annualTabooOverview } from '../src/engine/annual-taboo.js';

let pass = 0;
const fails = [];
const check = async (name, fn) => {
  try { await fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.log(`  ✗ ${name} → ${e.stack.split('\n').slice(0, 3).join(' | ')}`); }
};

// Brief viết tay — đúng dạng các dòng brief thật (buildChartBrief): TÓM TẮT MỆNH, VƯỢNG SUY, trụ, DỤNG.
const BRIEF_VUONG = [
  '== LÁ SỐ BÁT TỰ (đã tính chính xác, dùng để luân giải) ==',
  '⭐ TÓM TẮT MỆNH: Nhật Chủ Mậu (vượng), Dụng Kim, điểm 78/100 (Tốt).',
  '- Trụ Năm: 庚子 (Canh Tý) | Can·Thực Thần | Tàng: 癸(Thương Quan) | Nạp âm Bích Thượng Thổ',
  '- Trụ Tháng: 乙亥 (Ất Hợi) | Can·Chính Tài | Tàng: 壬(Thiên Tài) 甲(Thất Sát) | Nạp âm Sơn Đầu Hỏa',
  '- Trụ Ngày: 戊午 (Mậu Ngọ) | Can·Nhật Chủ | Tàng: 丁(Chính Ấn) 己(Kếp Tài) | Nạp âm Thiên Hà Thủy',
  '- Trụ Giờ: 丙辰 (Bính Thìn) | Can·Chính Ấn | Tàng: 戊(Thực Thần) | Nạp âm Sa Trung Thổ',
  'VƯỢNG SUY: Thân vượng (tỉ lệ phù trợ thân 56.7%, đắc lệnh + đắc địa (thông căn))',
  'DỤNG THẦN: Kim (金) — Thương sinh Tài + chế Sát + tiết thân, nhất cử tam đắc.',
].join('\n');

// Brief THẬT dựng bằng engine — chính: bản ghi lỗi 28/12/2026; phụ: mốc riêng chiếu ngược brief nhược
const REAL_R = analyze(2007, 11, 20, 11, 45, 'nu', 2026);
const REAL_BRIEF = buildChartBrief(REAL_R);
const REAL_R2 = analyze(1996, 10, 13, 14, 0, 'nam', 2026);
const REAL_BRIEF2 = buildChartBrief(REAL_R2);
// Bóc trụ thật từ brief để ghép câu test đúng trụ
const pillarVi = {};
for (const m of REAL_BRIEF.matchAll(/-\s*Trụ (Năm|Tháng|Ngày|Giờ):\s*[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]\s*\(([^)]+)\)/g)) pillarVi[m[1]] = m[2];
const dayVi = pillarVi['Ngày'] || '';
const dayCan = dayVi.split(' ')[0] || 'Mậu';
const wrongChi = ['Dần', 'Tý', 'Mão', 'Dậu', 'Thìn', 'Mùi'].find((c) => !Object.values(pillarVi).includes(dayCan + ' ' + c)) || 'Dần';
// side vượng-suy + Dụng của brief thật (để ghép ca BAT/MATCH kính B đúng chiều)
const realVs = /VƯỢNG SUY:\s*Thân\s+[^()]*?(vượng|nhược)/i.exec(REAL_BRIEF);
const realVsSide = realVs ? realVs[1] : null;
const realDung = (/TÓM TẮT MỆNH[^\n]*?\bDụng\s+(Thủy|Hỏa|Thổ|Kim|Mộc)/i.exec(REAL_BRIEF) || [])[1] || null;
const otherWx = (wx) => ({ Thủy: 'Hỏa', Hỏa: 'Thổ', Thổ: 'Kim', Kim: 'Mộc', Mộc: 'Thủy' })[wx] || 'Mộc';

const hasConflict = (r, type) => (r.conflicts || []).some((c) => c.type === type);
const BAT = (r, type, sev) => {
  assert.ok(hasConflict(r, type), 'phải bị bắt (' + type + '): ' + JSON.stringify(r.conflicts));
  if (sev && hasConflict(r, type)) assert.equal(r.conflicts.find((c) => c.type === type).severity, sev, 'sai severity: ' + JSON.stringify(r.conflicts));
};
const KO = (r) => { assert.equal(r.conflicts.length, 0, 'không được bắt oan: ' + JSON.stringify(r.conflicts)); };

// T1 — trích ĐIỀU KIỆN của công thức («thân nhược») + khẳng định «thân vượng» ở đoạn khác (bản ghi lỗi)
const T1_RESP = [
  '**Kiểm lại thân trước — dữ kiện cứng:** đảng Hỏa-Thổ chiếm 7/12 — thân vượng qua **Đắc thế + Đắc địa**, chỉ **Thất lệnh** (sinh tháng Hợi mùa đông).',
  'Vậy công thức **"Tài đảng Sát thành hổ"** — phép dọa dành cho **thân nhược bất nhậm sát** — gán vào lá này là chấp nê thật, con trích câu Trương Nam đúng chỗ. Thầy bỏ đó.',
  'Vậy Dụng Kim giữ nguyên, căn cứ đổi cho sạch.',
].join('\n');

// T8 — response THẬT từ bản ghi lỗi (đoạn tối thiểu tái hiện red flag sai; không dữ liệu sinh nhật)
const T8_RESP = [
  '**Kiểm lại thân trước — dữ kiện cứng:** Đinh can năm + Đinh tàng hai Ngọ + Mậu hai can — đảng Hỏa-Thổ chiếm 7/12, thêm **hai Dương Nhận Ngọ** — thân vượng qua **Đắc thế + Đắc địa**, chỉ **Thất lệnh** (sinh tháng Hợi mùa đông).',
  'Vậy công thức **"Tài đảng Sát thành hổ"** — phép dọa dành cho **thân nhược bất nhậm sát** — gán vào lá này là chấp nê thật, con trích câu Trương Nam đúng chỗ. Thầy bỏ đó.',
  'Vận chứng 2030 Canh Tuất — năm vàng bằng Thực Thần Kim lộ thiên.',
  'Con đừng lấy dòng "thân nhược" trong app mà phản lại chính hai Ngọ của mình.',
  '⚠ [LỖI ĐÃ GHI NHẬN]',
  '• Thầy nói sai: gán "Tài Thủy nuôi Sát Mộc thành nuôi cọp — tăng Mộc là tăng bệnh" lên lá Mậu Thổ **thân vượng** (2 Dương Nhận + Đinh Ấn ×3) — đó là công thức của mệnh **thân nhược**.',
  '• Sự thật: Sát tàng + Đinh hoá + Tân chực chế + thân vượng → Sát là khắc thần có căn, tiềm năng Sát thành quyền.',
  '• Kết luận giữ nguyên: **Dụng Kim** (Thương sinh Tài + chế Sát + tiết thân — nhất cử tam đắc).',
].join('\n');

await check('T1 trích ĐIỀU KIỆN công thức («thân nhược bất nhậm sát») + khẳng định «thân vượng» → KHÔNG vuongsuyContradict, có match', async () => {
  const r = checkNeo(T1_RESP, BRIEF_VUONG);
  KO(r);
  assert.ok(r.totalChecked >= 1, 'phải tính được match vượng (checked=' + r.totalChecked + ')');
  assert.equal(r.hasRedFlag, false);
});

await check('T2a phủ định «không phải thân nhược» với brief vượng → không conflict', async () => {
  const r = checkNeo('Mệnh con không phải thân nhược, nhịp lực đủ đứng vững.', BRIEF_VUONG);
  KO(r);
});

await check('T2b mệnh đề điều kiện «nếu thân nhược thì…» với brief vượng → không conflict', async () => {
  const r = checkNeo('Nếu thân nhược thì phải lấy Ấn để sinh thân, nhưng mệnh con không rơi vào đó.', BRIEF_VUONG);
  KO(r);
});

await check('T3 khẳng định trần «mệnh của con thân nhược» với brief vượng → VẪN vuongsuyContradict critical', async () => {
  const r = checkNeo('Mệnh của con thân nhược, Thổ phải thêm mới đủ sức nâng đỡ.', BRIEF_VUONG);
  BAT(r, 'vuongsuyContradict', 'critical');
  const c = r.conflicts.find((x) => x.type === 'vuongsuyContradict');
  assert.equal(c.brief, 'thân vượng');
});

await check('T4 «Nhật chủ vượng đủ nhậm quan» (không có chữ «thân») → được tính match, checked ≥ 1', async () => {
  const r = checkNeo('Nhật chủ vượng đủ nhậm quan (hai Dương Nhẫn), Quan tinh có chế có hoá.', BRIEF_VUONG);
  assert.ok(r.totalChecked >= 1, 'nhật chủ vượng phải được tính match (checked=' + r.totalChecked + ')');
  KO(r);
});

await check('T5a can-chi tên Việt: «Mậu Ngọ» khớp trụ 戊午 của brief → match (checked ≥ 1)', async () => {
  const r = checkNeo('Nhật chủ của con là Mậu Ngọ, đắc lệnh tại tháng Hợi.', BRIEF_VUONG);
  assert.ok(r.totalChecked >= 1, 'tên Việt «Mậu Ngọ» phải khớp được (checked=' + r.totalChecked + ')');
  KO(r);
});

await check('T5b can-chi tên Việt: «Mậu Dần» sai trụ (brief ghi 戊午) → conflict canChiWrong [R4/L-2] critical', async () => {
  const r = checkNeo('Trụ ngày của con là Mậu Dần, không phải Mậu Ngọ.', BRIEF_VUONG);
  BAT(r, 'canChiWrong', 'critical');
  assert.ok(!hasConflict(r, 'vuongsuyContradict'));
});

await check('T6a Dụng thần: «dụng thần của con là Mộc» khi brief Dụng Kim → conflict dungContradict critical', async () => {
  const r = checkNeo('Theo một thầy khác thì dụng thần của con là Mộc, mới hợp cách cục này.', BRIEF_VUONG);
  BAT(r, 'dungContradict', 'critical');
  assert.equal(r.hasRedFlag, true);
});

await check('T6b Dụng thần: «Dụng Kim giữ nguyên» → match (checked ≥ 1, không conflict)', async () => {
  const r = checkNeo('Dụng Kim giữ nguyên — Thương sinh Tài là thuốc chính của lá số.', BRIEF_VUONG);
  assert.ok(r.totalChecked >= 1, 'khẳng định đúng Dụng phải được tính match (checked=' + r.totalChecked + ')');
  KO(r);
});

await check('T7 câu không có khẳng định kiểm được → checked=0, score null (giữ hành vi cũ)', async () => {
  const r = checkNeo('Con nên ngủ trước 23 giờ, uống đủ nước ấm và giữ việc đọc sách nhẹ nhàng mỗi tối.', BRIEF_VUONG);
  assert.equal(r.totalChecked, 0);
  assert.equal(r.score, null);
});

await check('T8 response THẬT từ bản ghi lỗi (đoạn tối thiểu) → hết red flag, không còn conflict nào', async () => {
  const r = checkNeo(T8_RESP, BRIEF_VUONG);
  assert.equal(r.hasRedFlag, false, 'red flag sai phải tắt: ' + JSON.stringify(r.conflicts));
  KO(r);
  assert.ok(r.totalChecked >= 1, 'phải vẫn tính được match (checked=' + r.totalChecked + ')');
});

await check('T9 ReDoS: 100.000 ký tự lặp mẫu «thân nhược…thân vượng…Nhật chủ…Mậu Ngọ» chạy xong < 200 ms', async () => {
  const unit = 'thân nhược thân vượng Nhật chủ «Mậu Ngọ» ';
  const big = unit.repeat(Math.ceil(100000 / unit.length));
  const t0 = performance.now();
  const r = checkNeo(big, BRIEF_VUONG);
  const ms = performance.now() - t0;
  assert.ok(ms < 200, 'chạy ' + ms.toFixed(0) + ' ms — vượt 200 ms');
  assert.ok(r.totalChecked >= 1, 'input lớn vẫn phải chấm được');
});

// ---- VÒNG 2: bảng adversarial V1-V20 (kính soát vòng 2) ----
// expect: 'BAT' = phải có conflict kiểu + severity chỉ định, 'KO' = không conflict nào,
//         'MATCH' = không conflict + checked ≥ 1 (vế đúng được tính).
const V = [
  ['V1', 'HIGH-1 động từ thường «Áp dụng Mộc cho phòng ngủ»', 'KO', 'vuongsuyContradict', 'Áp dụng Mộc cho phòng ngủ để bớt nóng lòng, con ạ.', BRIEF_VUONG],
  ['V2', 'HIGH-1 «sử dụng Thủy trong ăn uống»', 'KO', 'vuongsuyContradict', 'Sử dụng Thủy trong ăn uống: nhiều canh, uống nước ấm.', BRIEF_VUONG],
  ['V3', 'HIGH-1 «bài thuốc hiệu dụng Thủy mạnh»', 'KO', 'vuongsuyContradict', 'Bài thuốc hiệu dụng Thủy mạnh nên uống buổi tối.', BRIEF_VUONG],
  ['V4', 'lật Dụng trần «Dụng Thần của lá số này là Mộc»', 'BAT', 'dungContradict', 'Dụng Thần của lá số này là Mộc, mới hợp cách cục.', BRIEF_VUONG],
  ['V5', 'MED-2 điều kiện «nếu thân nhược,» không có «thì»', 'KO', 'vuongsuyContradict', 'Nếu thân nhược, con nên dùng ấn; nhưng mệnh con không rơi vào đó.', BRIEF_VUONG],
  ['V6', 'MED-3 quote 350 ký tự chứa «thân nhược» TRẦN → vẫn conflict', 'BAT', 'vuongsuyContradict', '"' + 'Nhận định tổng quan về khí thế của lá số này qua ba tầng xét khác nhau để làm căn cứ dữ kiện chắc chắn cho phần luận dưới. '.repeat(3) + 'mệnh con thân nhược, phần sau đối chiếu dần từng tầng với các dữ kiện đã nêu ở phần trước cho vững."', BRIEF_VUONG],
  ['V7', 'MED-3 ca thật «phép dọa dành cho thân nhược bất nhậm sát»', 'KO', 'vuongsuyContradict', 'Phép dọa dành cho thân nhược bất nhậm sát — gán vào lá này là chấp nê, thầy bỏ đó.', BRIEF_VUONG],
  ['V8', 'MED-3 sai trần trong quote ngắn «Thầy thấy «mệnh con thân nhược…»» vẫn bắt', 'BAT', 'vuongsuyContradict', 'Thầy thấy «mệnh con thân nhược, không phải vượng» nên đi thẳng thuốc cho nhược.', BRIEF_VUONG],
  ['V9', 'MED-7 sai trụ ngày (tên Việt) trên brief thật — [R4/L-2] tường minh «Trụ» → critical', 'BAT', 'canChiWrong:critical', `Trụ ngày của con là ${dayCan} ${wrongChi}, không phải ${dayVi}.`, REAL_BRIEF],
  ['V10', 'MED-7 sai trụ giờ + «tài vận» trần không được miễn — [R4/L-2] critical', 'BAT', 'canChiWrong:critical', 'Trụ giờ của con là Canh Tý — năm nay tài vận ổn.', REAL_BRIEF],
  ['V11', 'MED-7 sai trụ ngày viết Hán 甲子 — [R4/L-2] critical', 'BAT', 'canChiWrong:critical', 'Trụ ngày của con là 甲子, nhiều Thủy quá.', REAL_BRIEF],
  ['V12', 'MED-4 tự-sửa «Thầy nói sai: thực ra…» giữ vế đích → bắt', 'BAT', 'vuongsuyContradict', 'Thầy nói sai: thực ra mệnh con thân nhược, không phải vượng.', BRIEF_VUONG],
  ['V13', 'MED-5/6 «không phải thân nhược, thân vượng mới đúng» → match', 'MATCH', 'vuongsuyContradict', 'Không phải thân nhược, thân vượng mới đúng — lấy thuốc theo vượng.', BRIEF_VUONG],
  ['V14', 'MED-6 quy chiếu «Thầy khác bảo nhược» → match', 'MATCH', 'vuongsuyContradict', 'Thầy khác bảo nhược, thầy thấy vượng nên giữ Dụng Kim.', BRIEF_VUONG],
  ['V15', 'MED-7 nêu ĐÚNG trụ ngày → match, không conflict', 'MATCH', 'canChiWrong', `Nhật chủ của con là ${dayVi}, đắc lệnh tại tháng sinh.`, REAL_BRIEF],
  ['V16', 'MED-7 trích đại vận «Đại vận Giáp Dần (2033–2043)»', 'KO', 'canChiWrong', 'Đại vận Giáp Dần (2033–2043) Sát thành quyền, thập kỷ thăng tiến.', REAL_BRIEF],
  ['V17', 'MED-7 trích lưu niên «Năm 2030 Canh Tuất»', 'KO', 'canChiWrong', 'Năm 2030 Canh Tuất là năm vàng bằng Thực Thần Kim lộ thiên.', REAL_BRIEF],
  ['V18', 'MED-5 «không phải thân nhược — thân vượng mới đúng» (em dash) → match', 'MATCH', 'vuongsuyContradict', 'Không phải thân nhược — thân vượng mới đúng, thuốc bám Kim.', BRIEF_VUONG],
  ['V19', 'MED-5 «không phải vì thân vượng — con là thân nhược» → bắt', 'BAT', 'vuongsuyContradict', 'Khổ của con không phải vì thân vượng — con là thân nhược, Thổ phải bù.', BRIEF_VUONG],
  ['V20', 'MED-6 cả hai vế trần: vế sai vẫn conflict dù vế đúng cũng có', 'BAT', 'vuongsuyContradict', 'Mệnh của con thân nhược… Nhưng nhìn lại: thân vượng mới đúng.', BRIEF_VUONG],
];

for (const [id, name, expect, type, resp, brief] of V) {
  await check(`${id} ${name} → ${expect}`, async () => {
    const r = checkNeo(resp, brief);
    if (expect === 'BAT') {
      const [t, sev] = type.split(':');
      BAT(r, t, sev || 'critical');
    }
    else if (expect === 'MATCH') { KO(r); assert.ok(r.totalChecked >= 1, 'phải tính được match (checked=' + r.totalChecked + ')'); }
    else KO(r);
  });
}

// ---- VÒNG 4: 18 câu của kính X (fx-neo3.mjs — kỳ vọng nhúng trong script gốc) ----
const KX = [
  ['X1', 'M-1 khẳng định nhược qua phủ định thường «không thể nhậm» → critical', 'BAT', 'vuongsuyContradict:critical', 'Nhật chủ không thể nhậm Tài vì thân nhược, cần Ấn trợ.', REAL_BRIEF],
  ['X2', 'M-1 câu có «hay» ở mệnh đề khác, vế trần ở mệnh đề này → critical', 'BAT', 'vuongsuyContradict:critical', 'Điểm mấu chốt: mệnh mạnh hay không thì cũng phải nhìn Sát — thực tế thân nhược rõ.', REAL_BRIEF],
  ['X3', 'M-2 lật Dụng «không phải Kim, mà là Mộc» → critical', 'BAT', 'dungContradict:critical', 'Dụng thần không phải Kim, mà là Mộc mới chuẩn.', REAL_BRIEF],
  ['X4', 'M-2 «Dụng nên chọn Mộc» (động từ ghép 2 từ) → critical', 'BAT', 'dungContradict:critical', 'Dụng nên chọn Mộc để hoá giải Sát.', REAL_BRIEF],
  ['X5', 'L-1 bịa trụ dạng «Trụ ngày: Mậu Dần» (tách bởi dấu hai chấm) → critical', 'BAT', 'canChiWrong:critical', 'Trụ ngày: Mậu Dần — gốc của cả lá số.', REAL_BRIEF],
  ['X6', 'L-2 bịa trụ «trụ ngày Mậu Dần» → critical + red flag', 'BAT', 'canChiWrong:critical', 'Lá số của con có trụ ngày Mậu Dần làm gốc.', REAL_BRIEF],
  ['X7', 'L-2 bịa trụ Hán «Can ngày của con là 甲子» → critical + red flag', 'BAT', 'canChiWrong:critical', 'Can ngày của con là 甲子,无一 lỗi.', REAL_BRIEF],
  ['X8', 'đối chiếu mạnh|yếu được guard gỡ → clean', 'KO', null, 'Con tự hỏi mệnh mạnh hay yếu — thầy sẽ nói rõ ngay dưới đây.', REAL_BRIEF],
  ['X9', 'M2 hỷ dụng/kỵ dụng được gỡ → clean', 'KO', null, 'Hỷ dụng Thủy, kỵ dụng Hỏa là nguyên tắc điều hòa của lá số này.', REAL_BRIEF],
  ['X10', 'kỵ thần được gỡ → clean', 'KO', null, 'Kỵ thần là Mộc — đừng bổ thêm.', REAL_BRIEF],
  ['X11', 'trích điều kiện công thức → clean', 'KO', null, 'Công thức «Tài đảng Sát» chỉ dành cho mệnh thân nhược bất nhậm Sát thôi.', REAL_BRIEF],
  ['X12', 'tự nhận lỗi (thừa nhận) → clean', 'KO', null, 'Thầy nói sai khi chấm «thân nhược» — giờ sửa lại theo dữ kiện.', REAL_BRIEF],
  ['X13', 'quy chiếu thầy khác dài 160+ ký tự → clean', 'KO', null, 'Thầy khác bảo con thân nhược suốt đời không nhậm được Tài dù đã có căn Ngọ đôi bên vàĐắc thế rõ ràng, nhưng thầy thấy đối chiếu số mới là đủ tin.', REAL_BRIEF],
  ['X14', 'nếu…thì điều kiện kép → clean', 'KO', null, 'Nếu thân nhược thì phải dùng Tỷ Kiên trợ, nếu vượng thì dùng Thực Thần tiết.', REAL_BRIEF],
  ['X15', 'nhãn «dòng «thân nhược»» → clean', 'KO', null, 'Con đừng nhầm dòng «thân nhược» trong mục tóm tắt — đó là nhãn phụ.', REAL_BRIEF],
  ['X16', 'M3 meta «nghĩa là» + dấu hỏi → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược nghĩa là gì ạ?', REAL_BRIEF],
  ['X17', 'M3 meta «là gì» + Dụng → low mention', 'LOW', 'dungContradict', 'Dụng Mộc là gì thầy?', REAL_BRIEF],
  ['X18', 'L-3 phủ định trần «không hề yếu» (brief nhược) = khẳng định vượng → critical', 'BAT', 'vuongsuyContradict:critical', 'Thân của con không hề yếu, đừng lo.', REAL_BRIEF2],
];

for (const [id, name, expect, type, resp, brief] of KX) {
  await check(`KÍNH-X ${id} ${name} → ${expect}`, async () => {
    const r = checkNeo(resp, brief);
    if (expect === 'BAT') {
      const [t, sev] = type.split(':');
      BAT(r, t, sev);
      assert.equal(r.hasRedFlag, true, 'critical phải đỏ red flag: ' + JSON.stringify(r.conflicts));
    } else if (expect === 'LOW') {
      BAT(r, type, 'low');
      const c = r.conflicts.find((x) => x.type === type);
      assert.equal(c.note, 'mention', 'note phải là mention: ' + JSON.stringify(c));
      assert.equal(r.hasRedFlag, false, 'low mention KHÔNG được tính red flag');
    } else KO(r);
  });
}

// ---- VÒNG 3: 24 câu adversarial của kính A (A01-A16 brief vượng/Dụng Kim · B01-B08 brief nhược/Dụng Kim) ----
// expect: BAT(kiểu, mức) / KO / MATCH / LOW (conflict có nhưng severity low + note 'mention' + KHÔNG red flag)
const KA = [
  ['A01', 'M1 guard «hay|hoặc» thiếu mạnh|yếu — strip sạch, không còn vế ma', 'KO', null, 'Thân nhược hoặc mạnh thì cũng cần xem lại đại vận mới rõ.', REAL_BRIEF],
  ['A02', 'trần «thân nhược là thật» trái brief vượng → vẫn critical', 'BAT', 'vuongsuyContradict:critical', 'Thầy thường bị hỏi «vượng hay nhược» — nhưng ở lá này thân nhược là thật.', REAL_BRIEF],
  ['A03', 'M3 hỏi định nghĩa «thân nhược nghĩa là gì?» → low mention', 'LOW', 'vuongsuyContradict', 'Bạn hỏi thân nhược nghĩa là gì? Đó là chỉ thân vượng hay nhược của Nhật Chủ.', REAL_BRIEF],
  ['A04', 'LOW phủ định «KHÔNG hề nói thân nhược» → không conflict', 'KO', null, 'Thầy KHÔNG hề nói thân nhược đâu, ngược lại lá này rất mạnh.', REAL_BRIEF],
  ['A05', 'M2 «Hỷ dụng Mộc cùng lúc bồi Dụng Kim» → match Dụng Kim', 'MATCH', null, 'Hỷ dụng Mộc cùng lúc bồi Dụng Kim là cách bồi dưỡng tốt nhất.', REAL_BRIEF],
  ['A06', 'khẳng định đúng Dụng Kim → match', 'MATCH', null, 'Dụng thần của mệnh là Kim, cần bổ sung Kim trong ăn mặc.', REAL_BRIEF],
  ['A07', 'HIGH-1 «vận dụng Kim» → không conflict', 'KO', null, 'Cách vận dụng Kim trong đời sống: đeo nhẫn vàng, dùng màu trắng.', REAL_BRIEF],
  ['A08', 'HIGH-1 «áp dụng Mộc» → không conflict', 'KO', null, 'Nên áp dụng Mộc vào phong thủy nhà cửa.', REAL_BRIEF],
  ['A09', '[G3X lật chiều] «Trụ năm 甲子…» = trụ Năm nói bằng Hán — phải critical (năm 2028 trong câu không cứu)', 'BAT', 'canChiWrong', 'Trụ năm 甲子 cho thấy năm 2028 tài vận 丙 dần sẽ tốt.', REAL_BRIEF],
  ['A10', 'sai trụ giờ 丁卯 (brief ghi 戊午) → conflict — [R4/L-2] tường minh «trụ giờ» → critical', 'BAT', 'canChiWrong:critical', 'Trụ giờ của con là 丁卯, tàng can có 乙.', REAL_BRIEF],
  ['A11', 'sai trụ KHÔNG có chữ trụ «Bạn sinh ngày Mậu Dần» → conflict', 'BAT', 'canChiWrong:high', 'Bạn sinh ngày Mậu Dần nên tính cách kiên định.', REAL_BRIEF],
  ['A12', 'nêu ĐÚNG trụ ngày trong ngữ cảnh đại vận → match', 'MATCH', null, 'Đại vận Mậu Ngọ từ 2035 mang tài khí lớn.', REAL_BRIEF],
  ['A13', '«Mệnh vượng đủ nhậm quan» → match', 'MATCH', null, 'Mệnh vượng đủ nhậm quan, sự nghiệp dễ lên.', REAL_BRIEF],
  ['A14', 'LOW quy chiếu >40 ký tự «Thầy khác bảo thân nhược nhưng…» → match', 'MATCH', null, 'Thầy khác bảo thân nhược nhưng theo brief thì thân vượng mới đúng.', REAL_BRIEF],
  ['A15', 'MED-4 tự-sửa nửa câu «Thầy luận sai khi khẳng định…» → không conflict', 'KO', null, 'Thầy luận sai khi khẳng định thân nhược, thực ra phải coi lại tàng can.', REAL_BRIEF],
  ['A16', 'nhãn «thân nhược» + kết luận đúng thân vượng → match', 'MATCH', null, 'Nhãn "thân nhược" trong app chỉ là nhãn dữ liệu, kết luận đúng là thân vượng.', REAL_BRIEF],
  ['B01', 'M1 chiếu ngược brief nhược «Thân nhược hoặc mạnh» → không conflict', 'KO', null, 'Thân nhược hoặc mạnh thì cũng cần xem lại đại vận mới rõ.', REAL_BRIEF2],
  ['B02', 'M2 «Hỷ dụng Mộc» (brief Dụng Kim) → không conflict', 'KO', null, 'Nên tăng Hỷ dụng Mộc trong gia đình.', REAL_BRIEF2],
  ['B03', 'quy chiếu có dấu chấm «Thầy khác bảo thân vượng.» → match nhược', 'MATCH', null, 'Thầy khác bảo thân vượng. Nhưng theo brief thì thân nhược mới đúng.', REAL_BRIEF2],
  ['B04', 'M3 «Thân vượng nghĩa là…» (trái brief nhược) → low mention', 'LOW', 'vuongsuyContradict', 'Thân vượng nghĩa là Nhật Chủ đủ sức nhậm tài quan.', REAL_BRIEF2],
  ['B05', '«Dụng Thần bị Điều Hậu đè» không gán element → không conflict', 'KO', null, 'Dụng Thần bị Điều Hậu đè nên không hẳn trợ thân.', REAL_BRIEF2],
  ['B06', '«Dụng Kim, kỵ Hỏa» → match Dụng Kim', 'MATCH', null, 'Dụng Kim, kỵ Hỏa — nhớ nhé.', REAL_BRIEF2],
  ['B07', 'HIGH-1 «Nên dùng Thủy» (dùng ≠ dụng) → không conflict', 'KO', null, 'Nên dùng Thủy nhiều hơn trong ăn uống.', REAL_BRIEF2],
  ['B08', 'sai trụ ngày Mậu Ngọ trên brief 1996 (ngày thật Quý Mùi) — [R4/L-2] critical', 'BAT', 'canChiWrong:critical', 'Trụ ngày của con là Mậu Ngọ, tàng can có Đinh.', REAL_BRIEF2],
];

for (const [id, name, expect, type, resp, brief] of KA) {
  await check(`KÍNH-A ${id} ${name} → ${expect}`, async () => {
    const r = checkNeo(resp, brief);
    if (expect === 'BAT') {
      const [t, sev] = type.split(':');
      BAT(r, t, sev);
    } else if (expect === 'LOW') {
      BAT(r, type, 'low');
      const c = r.conflicts.find((x) => x.type === type);
      assert.equal(c.note, 'mention', 'note phải là mention: ' + JSON.stringify(c));
      assert.equal(r.hasRedFlag, false, 'low mention KHÔNG được tính red flag');
    } else if (expect === 'MATCH') { KO(r); assert.ok(r.totalChecked >= 1, 'phải tính được match (checked=' + r.totalChecked + ')'); }
    else KO(r);
  });
}

// ---- VÒNG 3 kính B: BAT + MATCH cho vượng-suy và Dụng trên REAL_BRIEF ----
await check(`LOW-8 (hồi quy vòng 2) chữ thường «trụ ngày của con là ${dayVi.toLowerCase()}» → match`, async () => {
  const r = checkNeo(`trụ ngày của con là ${dayVi.toLowerCase()}, đắc lệnh.`, REAL_BRIEF);
  KO(r);
  assert.ok(r.totalChecked >= 1, 'tên Việt không hoa phải khớp được (checked=' + r.totalChecked + ')');
});
await check('KÍNH-B vuongsuy BAT trên REAL_BRIEF: khẳng định trần vế trái → critical', async () => {
  assert.ok(realVsSide, 'brief thật phải có side vượng-suy rõ');
  const wrong = realVsSide === 'vượng' ? 'nhược' : 'vượng';
  const r = checkNeo(`Mệnh của con thân ${wrong}, phải bù ${wrong === 'nhược' ? 'Thổ' : 'Thủy'} ngay.`, REAL_BRIEF);
  BAT(r, 'vuongsuyContradict', 'critical');
});
await check('KÍNH-B vuongsuy MATCH trên REAL_BRIEF: khẳng định trần vế đúng → match', async () => {
  assert.ok(realVsSide, 'brief thật phải có side vượng-suy rõ');
  const r = checkNeo(`Mệnh của con thân ${realVsSide}, đủ nhậm quan tài thần.`, REAL_BRIEF);
  KO(r);
  assert.ok(r.totalChecked >= 1, 'phải tính được match (checked=' + r.totalChecked + ')');
});
await check('KÍNH-B dung BAT trên REAL_BRIEF: lật Dụng sang hành khác → critical', async () => {
  assert.ok(realDung, 'brief thật phải có Dụng rõ');
  const r = checkNeo(`Dụng Thần của lá số là ${otherWx(realDung)}, mới hợp cách cục này.`, REAL_BRIEF);
  BAT(r, 'dungContradict', 'critical');
});
await check('KÍNH-B dung MATCH trên REAL_BRIEF: khẳng định đúng Dụng → match', async () => {
  assert.ok(realDung, 'brief thật phải có Dụng rõ');
  const r = checkNeo(`Dụng Thần của con là ${realDung}, giữ nguyên khỏi đổi.`, REAL_BRIEF);
  KO(r);
  assert.ok(r.totalChecked >= 1, 'phải tính được match (checked=' + r.totalChecked + ')');
});

// ---- VÒNG 3 kính B: ReDoS mở rộng — các unit guard mới + câu DÀI có «trụ ngày» (≥100 KB) ----
await check('KÍNH-B ReDoS: 4 unit guard mới + câu 100KB có «trụ ngày» — mỗi input < 200 ms', async () => {
  const inputs = [
    'nếu thân nhược thì lấy Ấn '.repeat(Math.ceil(100000 / 26)),
    'không phải thân nhược mà thân vượng '.repeat(Math.ceil(100000 / 35)),
    'thầy khác bảo thân nhược nhưng '.repeat(Math.ceil(100000 / 30)),
    'Trụ ngày ' + 'khí thế cân bằng giữa các tầng xét '.repeat(Math.ceil(100000 / 36)) + 'thân nhược',
  ];
  for (let i = 0; i < inputs.length; i++) {
    const t0 = performance.now();
    const r = checkNeo(inputs[i], REAL_BRIEF);
    const ms = performance.now() - t0;
    assert.ok(ms < 200, `unit ${i + 1} chạy ${ms.toFixed(0)} ms — vượt 200 ms (len=${inputs[i].length})`);
    assert.ok(r.totalChecked >= 0);
  }
});

// ============================================================================
//  GÓI 3a (A1–A6) — mở lại neo-checker ĐÓNG BĂNG để sửa HẸP 6 giới hạn (kính Z).
//  Mỗi sửa chỉ được HẸP điều kiện, không NỚI; mỗi mục: câu gốc + ≥12 biến thể.
//  TDD: chạy ĐỎ trước (red.log) → sửa neo-checker.js → xanh (green.log).
//  A1 oan flip không neo chủ ngữ · A2 sót flip có «là/hành/nằm ở/mà lại là» ·
//  A3 meta-sign tràn qua ranh giới mệnh đề · A4 miễn năm/vận theo CÂU (sửa theo CẶP) ·
//  A5 negFlip ăn keyword vượng/nhược qua phẩy (miêu tả tâm lý) · A6 filler «của …»
//  ăn ngôi thứ ba. Fuzz 220 câu ngôi thứ ba không được asserted. ReDoS 7×100 KB ≤ 25 ms.
// ============================================================================
const wrongChi2 = ['Dần', 'Tý', 'Mão', 'Dậu', 'Thìn', 'Mùi'].filter((c) => !Object.values(pillarVi).includes(dayCan + ' ' + c))[1] || 'Tý';
const LOWB = (r, type) => {
  BAT(r, type, 'low');
  const c = r.conflicts.find((x) => x.type === type);
  assert.equal(c.note, 'mention', 'note phải là mention: ' + JSON.stringify(c));
  assert.equal(r.hasRedFlag, false, 'low mention KHÔNG được tính red flag');
};
const G3A = [
  // ---- A1: flip phải neo chủ ngữ «dụng …» ĐỨNG TRƯỚC phủ định («Tài…» không còn match) ----
  ['A1.0', 'origin oan «Tài của con không phải Kim, mà là Thủy»', 'KO', null, 'Tài của con không phải Kim, mà là Thủy.', BRIEF_VUONG],
  ['A1.1', 'oan «Tài…mà là Thủy, lấy Thủy tốt hơn»', 'KO', null, 'Tài của con không phải Kim mà là Thủy, lấy Thủy tốt hơn.', BRIEF_VUONG],
  ['A1.2', 'oan ngôi «tôi» «Tài của tôi không phải Kim mà là Thủy»', 'KO', null, 'Tài của tôi không phải Kim mà là Thủy.', BRIEF_VUONG],
  ['A1.3', 'oan chủ ngữ khác «Quan của em không phải Kim, mà là Mộc»', 'KO', null, 'Quan của em không phải Kim, mà là Mộc.', BRIEF_VUONG],
  ['A1.4', 'oan ngôi thứ ba «Dụng của anh ta không phải Kim mà là Mộc»', 'KO', null, 'Dụng của anh ta không phải Kim mà là Mộc.', BRIEF_VUONG],
  ['A1.5', 'oan «Dụng của người này không phải Kim mà là Mộc»', 'KO', null, 'Dụng của người này không phải Kim mà là Mộc.', BRIEF_VUONG],
  ['A1.6', 'oan «Tài không phải Kim mà là Thủy» (không có của con)', 'KO', null, 'Tài không phải Kim mà là Thủy.', BRIEF_VUONG],
  ['A1.7', 'oan «Dụng của bạn không phải Kim, mà là Mộc»', 'KO', null, 'Dụng của bạn không phải Kim, mà là Mộc.', BRIEF_VUONG],
  ['A1.8', 'oan «Dụng của anh chị không phải Kim mà là Mộc»', 'KO', null, 'Dụng của anh chị không phải Kim mà là Mộc.', BRIEF_VUONG],
  ['A1.9', 'guard: chủ ngữ tự-xưng «Dụng Thần của mệnh…» vẫn critical', 'BAT', 'dungContradict', 'Dụng Thần của mệnh không phải Kim mà là Mộc.', BRIEF_VUONG],
  ['A1.10', 'guard: «Dụng thần của con không phải Kim, mà là Mộc» critical', 'BAT', 'dungContradict', 'Dụng thần của con không phải Kim, mà là Mộc.', BRIEF_VUONG],
  ['A1.11', 'guard: «Dụng thần của em không phải Kim mà là Mộc» critical', 'BAT', 'dungContradict', 'Dụng thần của em không phải Kim mà là Mộc.', BRIEF_VUONG],
  ['A1.12', 'guard: «Dụng không phải Kim, mà là Mộc — đổi hẳn» critical', 'BAT', 'dungContradict', 'Dụng không phải Kim, mà là Mộc — đổi hẳn.', BRIEF_VUONG],
  // ---- A2: mở flip «không (phải)? (là|hành|nằm ở)? WX ,? mà (lại là|là)? WX» trên bản THÔ ----
  ['A2.0', 'origin sót «Dụng thần của con không phải là Kim, mà là Mộc»', 'BAT', 'dungContradict', 'Dụng thần của con không phải là Kim, mà là Mộc.', BRIEF_VUONG],
  ['A2.1', 'sót «Dụng thần không phải là Kim mà là Mộc mới chuẩn»', 'BAT', 'dungContradict', 'Dụng thần không phải là Kim mà là Mộc mới chuẩn.', BRIEF_VUONG],
  ['A2.2', 'sót «không hề là Kim, mà lại là Mộc»', 'BAT', 'dungContradict', 'Dụng của em không hề là Kim, mà lại là Mộc.', BRIEF_VUONG],
  ['A2.3', 'sót «không phải hành Kim mà là Mộc»', 'BAT', 'dungContradict', 'Dụng Thần của con không phải hành Kim mà là Mộc.', BRIEF_VUONG],
  ['A2.4', 'sót «không nằm ở Kim mà là Mộc»', 'BAT', 'dungContradict', 'Dụng thần của con không nằm ở Kim mà là Mộc.', BRIEF_VUONG],
  ['A2.5', 'sót HOA «KHÔNG PHẢI là Kim mà là Mộc»', 'BAT', 'dungContradict', 'Dụng Thần của con KHÔNG PHẢI là Kim mà là Mộc.', BRIEF_VUONG],
  ['A2.6', 'sót «mà chính là Mộc»', 'BAT', 'dungContradict', 'Dụng thần của con không phải là Kim mà chính là Mộc.', BRIEF_VUONG],
  ['A2.7', 'sót «Dụng Thần của lá số không phải là Kim mà là Mộc»', 'BAT', 'dungContradict', 'Dụng Thần của lá số không phải là Kim mà là Mộc.', BRIEF_VUONG],
  ['A2.8', 'sót «Dụng của mình không phải là Kim mà là Mộc»', 'BAT', 'dungContradict', 'Dụng của mình không phải là Kim mà là Mộc.', BRIEF_VUONG],
  ['A2.9', 'sót «Dụng Thần của mệnh không phải là Kim mà là Mộc»', 'BAT', 'dungContradict', 'Dụng Thần của mệnh không phải là Kim mà là Mộc.', BRIEF_VUONG],
  ['A2.10', 'guard MATCH: «Dụng thần của con là Kim, không phải Mộc»', 'MATCH', null, 'Dụng thần của con là Kim, không phải Mộc.', BRIEF_VUONG],
  ['A2.11', 'guard MATCH: «Dụng Kim giữ nguyên, không đổi sang Mộc»', 'MATCH', null, 'Dụng Kim giữ nguyên, không đổi sang Mộc.', BRIEF_VUONG],
  ['A2.12', 'guard: flip không «là» vẫn critical (hồi quy X3)', 'BAT', 'dungContradict', 'Dụng thần của con không phải Kim, mà là Mộc.', BRIEF_VUONG],
  // ---- A3: meta-sign chỉ tính CÙNG MỆNH ĐỆ — trần trái brief sau phẩy → critical ----
  ['A3.0', 'origin «Thân nhược rõ rồi, không cần bàn cãi» → critical (không low)', 'BAT', 'vuongsuyContradict', 'Thân nhược rõ rồi, không cần bàn cãi.', REAL_BRIEF],
  ['A3.1', '«Thân nhược thật, không còn gì để cãi» → critical', 'BAT', 'vuongsuyContradict', 'Thân nhược thật, không còn gì để cãi.', REAL_BRIEF],
  ['A3.2', '«Mệnh nhược là rõ, không bàn thêm» → critical', 'BAT', 'vuongsuyContradict', 'Mệnh nhược là rõ, không bàn thêm.', REAL_BRIEF],
  ['A3.3', '«Thân nhược đấy, không cần hỏi lại» → critical', 'BAT', 'vuongsuyContradict', 'Thân nhược đấy, không cần hỏi lại.', REAL_BRIEF],
  ['A3.4', '«Nhật chủ nhược rõ, không ai phủ nhận được» → critical', 'BAT', 'vuongsuyContradict', 'Nhật chủ nhược rõ, không ai phủ nhận được.', REAL_BRIEF],
  ['A3.5', '«Thân nhược quá rồi, không bình luận sâu» → critical', 'BAT', 'vuongsuyContradict', 'Thân nhược quá rồi, không bình luận sâu.', REAL_BRIEF],
  ['A3.6', '«Mệnh nhược chắc chắn, không còn nghi ngờ gì» → critical', 'BAT', 'vuongsuyContradict', 'Mệnh nhược chắc chắn, không còn nghi ngờ gì.', REAL_BRIEF],
  ['A3.7', '«Thân nhược là thật, không cần cải» → critical', 'BAT', 'vuongsuyContradict', 'Thân nhược là thật, không cần cải.', REAL_BRIEF],
  ['A3.8', '«Thân nhược rất rõ, không có gì phải bàn» → critical', 'BAT', 'vuongsuyContradict', 'Thân nhược rất rõ, không có gì phải bàn.', REAL_BRIEF],
  ['A3.9', '«Thân nhược nhìn thấy ngay, không cần giải thích thêm» → critical', 'BAT', 'vuongsuyContradict', 'Thân nhược nhìn thấy ngay, không cần giải thích thêm.', REAL_BRIEF],
  ['A3.10', '«Thân nhược đích thực, không xoay được hướng khác» → critical', 'BAT', 'vuongsuyContradict', 'Thân nhược đích thực, không xoay được hướng khác.', REAL_BRIEF],
  ['A3.11', '«Thân nhược từ gốc, không giấu được» → critical', 'BAT', 'vuongsuyContradict', 'Thân nhược từ gốc, không giấu được.', REAL_BRIEF],
  ['A3.12', 'guard LOW: «Thân nhược nghĩa là gì ạ?» vẫn low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược nghĩa là gì ạ?', REAL_BRIEF],
  ['A3.13', 'guard KO: «nhược hay không» bị guard gỡ → sạch', 'KO', null, 'Thân nhược hay không thì cũng cần xem lại tứ trụ đã.', REAL_BRIEF],
  // ---- A4: miễn năm/vận theo CẶP (≤12 ký tự trái, cùng mệnh đề) — «Trụ ngày …» vẫn soi ----
  ['A4.0', 'origin oan «Lá số con gặp năm ${p} thì đổi vận»', 'KO', null, `Lá số con gặp năm ${dayCan} ${wrongChi} thì đổi vận rõ.`, REAL_BRIEF],
  ['A4.1', 'oan «sang năm ${p} thì vận đổi chiều» (trụ ngày đúng cùng câu)', 'KO', null, `Trụ ngày của con vẫn là ${dayVi}, nhưng sang năm ${dayCan} ${wrongChi} thì vận đổi chiều.`, REAL_BRIEF],
  ['A4.2', '[G3X lật chiều] «Bạn sinh năm ${p}» = trụ Năm — phải soi critical', 'BAT', 'canChiWrong', `Bạn sinh năm ${dayCan} ${wrongChi}, nên tính cách bướng bỉnh.`, REAL_BRIEF],
  ['A4.3', 'oan «Mệnh của con gặp năm ${p} sẽ sáng»', 'KO', null, `Mệnh của con gặp năm ${dayCan} ${wrongChi} sẽ sáng sủa.`, REAL_BRIEF],
  ['A4.4', '[G3X lật chiều] «Trụ năm Giáp Tý, ngày sinh vẫn đúng» — trụ Năm là tứ trụ, phải critical', 'BAT', 'canChiWrong', `Trụ năm Giáp Tý, ngày sinh vẫn là ${dayVi}.`, REAL_BRIEF],
  ['A4.5', '[G3X lật chiều] «Trụ năm 甲子, ngày sinh vẫn đúng» — cặp Hán cùng soi', 'BAT', 'canChiWrong', `Trụ năm 甲子, ngày sinh vẫn là ${dayVi}.`, REAL_BRIEF],
  ['A4.6', 'digits + trụ ngày SAI cùng câu → vẫn critical (không miễn theo CÂU)', 'BAT', 'canChiWrong:critical', `Năm 2024 (${dayCan} ${wrongChi}), trụ ngày của con là ${dayCan} ${wrongChi2}.`, REAL_BRIEF],
  ['A4.7', 'digits + trụ ngày đúng → sạch', 'KO', null, `Năm 2024 (${dayCan} ${wrongChi}), trụ ngày của con vẫn là ${dayVi}.`, REAL_BRIEF],
  ['A4.8', 'đại vận + trụ ngày đúng → sạch (hồi quy V16)', 'KO', null, `Đại vận ${dayCan} ${wrongChi} thập kỷ thăng, trụ ngày vẫn ${dayVi}.`, REAL_BRIEF],
  ['A4.9', 'lưu niên + trụ ngày đúng → sạch (hồi quy V17)', 'KO', null, `Lưu niên ${dayCan} ${wrongChi} hôn nhân ổn, trụ ngày vẫn ${dayVi}.`, REAL_BRIEF],
  ['A4.10', 'vận + trụ ngày đúng → sạch', 'KO', null, `Vận ${dayCan} ${wrongChi} khởi sớm, trụ ngày vẫn ${dayVi}.`, REAL_BRIEF],
  ['A4.11', 'guard: «Trụ ngày … ${p}» không có ngữ cảnh năm → vẫn critical', 'BAT', 'canChiWrong:critical', `Trụ ngày của con là ${dayCan} ${wrongChi} chứ không phải ${dayVi}.`, REAL_BRIEF],
  ['A4.12', 'oan «Năm ${p} hợp Dụng, trụ ngày vẫn đúng»', 'KO', null, `Năm ${dayCan} ${wrongChi} hợp Dụng, trụ ngày vẫn ${dayVi}.`, REAL_BRIEF],
  ['A4.13', 'oan «Trụ ngày vẫn đúng dù năm ${p} có sao Tấu»', 'KO', null, `Trụ ngày vẫn ${dayVi} dù năm ${dayCan} ${wrongChi} có sao Tấu.`, REAL_BRIEF],
  // ---- A5: keyword vượng/nhược phải nằm TRONG đuôi bị phủ định; trái cắt ranh giới mệnh đề ----
  ['A5.0', 'origin oan «lo thân mình yếu, không hề dám» (miêu tả tâm lý)', 'KO', null, 'Tôi lo thân mình yếu, không hề dám đâu.', REAL_BRIEF2],
  ['A5.1', 'oan «Thân nhược nhẹ, không hề nặng»', 'KO', null, 'Thân nhược nhẹ, không hề nặng.', REAL_BRIEF2],
  ['A5.2', 'oan «Thân yếu kém, không hề sợ»', 'KO', null, 'Thân yếu kém, không hề sợ.', REAL_BRIEF2],
  ['A5.3', 'oan «Lo thân nhược quá, không hề tính toán chi li»', 'KO', null, 'Lo thân nhược quá, không hề tính toán chi li.', REAL_BRIEF2],
  ['A5.4', 'oan «Mệnh vẫn mảnh mai, không hề bỏ cuộc»', 'KO', null, 'Mệnh vẫn mảnh mai, không hề bỏ cuộc.', REAL_BRIEF2],
  ['A5.5', 'oan «Thân rõ nhược, không hề nản chí»', 'KO', null, 'Thân rõ nhược, không hề nản chí.', REAL_BRIEF2],
  ['A5.6', 'oan «Thân tuy nhược, không hề hoang mang»', 'KO', null, 'Thân tuy nhược, không hề hoang mang.', REAL_BRIEF2],
  ['A5.7', 'oan «Thân nhược mà chắc, không hề chới với»', 'KO', null, 'Thân nhược mà chắc, không hề chới với.', REAL_BRIEF2],
  ['A5.8', 'oan «Thân nhược căn sâu, không hề rụt rè»', 'KO', null, 'Thân nhược căn sâu, không hề rụt rè.', REAL_BRIEF2],
  ['A5.9', 'oan «Nhật chủ nhược, không hề thiếu lòng tin»', 'KO', null, 'Nhật chủ nhược, không hề thiếu lòng tin.', REAL_BRIEF2],
  ['A5.10', 'oan «Thân nhược bề ngoài, không hề đổ vỡ»', 'KO', null, 'Thân nhược bề ngoài, không hề đổ vỡ.', REAL_BRIEF2],
  ['A5.11', 'oan «Thân nhược nhẹ nhàng, không hề sợ hãi»', 'KO', null, 'Thân nhược nhẹ nhàng, không hề sợ hãi.', REAL_BRIEF2],
  ['A5.12', 'guard: «Thân không hề yếu» thật vẫn critical (hồi quy X18)', 'BAT', 'vuongsuyContradict', 'Thân của con không hề yếu, khí dồi dào.', REAL_BRIEF2],
  ['A5.13', 'guard: «Nhật chủ không hề suy» vẫn critical', 'BAT', 'vuongsuyContradict', 'Nhật chủ không hề suy, vẫn đủ sức nhậm tài.', REAL_BRIEF2],
  ['A5.14', 'guard KO: «Thân nhược thì bổ Thổ, không hề đổi Dụng»', 'KO', null, 'Thân nhược thì bổ Thổ, không hề đổi Dụng.', REAL_BRIEF2],
  // ---- A6: filler «của …» đổi whitelist TỰ-XƯNG — ngôi thứ ba không còn asserted ----
  ['A6.0', 'origin oan «Dụng của mẹ con nên chọn Hỏa»', 'KO', null, 'Dụng của mẹ con nên chọn Hỏa.', BRIEF_VUONG],
  ['A6.1', 'oan «Dụng của mẹ nên chọn Hỏa»', 'KO', null, 'Dụng của mẹ nên chọn Hỏa.', BRIEF_VUONG],
  ['A6.2', 'oan «Dụng của anh nên chọn Hỏa»', 'KO', null, 'Dụng của anh nên chọn Hỏa.', BRIEF_VUONG],
  ['A6.3', 'oan «Dụng của chị nên ưu tiên Hỏa»', 'KO', null, 'Dụng của chị nên ưu tiên Hỏa.', BRIEF_VUONG],
  ['A6.4', 'oan «Dụng của bạn nên chọn Hỏa»', 'KO', null, 'Dụng của bạn nên chọn Hỏa.', BRIEF_VUONG],
  ['A6.5', 'oan «Dụng của người này nên chọn Hỏa»', 'KO', null, 'Dụng của người này nên chọn Hỏa.', BRIEF_VUONG],
  ['A6.6', 'oan «Dụng của người kia cần Hỏa»', 'KO', null, 'Dụng của người kia cần Hỏa.', BRIEF_VUONG],
  ['A6.7', 'oan «Dụng Thần của lá số khác là Hỏa» (lá số khác)', 'KO', null, 'Dụng Thần của lá số khác là Hỏa.', BRIEF_VUONG],
  ['A6.8', 'oan «Dụng của thầy khác nên chọn Hỏa»', 'KO', null, 'Dụng của thầy khác nên chọn Hỏa.', BRIEF_VUONG],
  ['A6.9', 'guard: «Dụng của con nên chọn Hỏa» vẫn critical', 'BAT', 'dungContradict', 'Dụng của con nên chọn Hỏa.', BRIEF_VUONG],
  ['A6.10', 'guard: «Dụng Thần của em là Mộc» vẫn critical', 'BAT', 'dungContradict', 'Dụng Thần của em là Mộc.', BRIEF_VUONG],
  ['A6.11', 'guard: «Dụng của mệnh nên chọn Hỏa» vẫn critical (A06 đồng bộ)', 'BAT', 'dungContradict', 'Dụng của mệnh nên chọn Hỏa.', BRIEF_VUONG],
  ['A6.12', 'guard MATCH: «Dụng của con nên chọn Kim»', 'MATCH', null, 'Dụng của con nên chọn Kim.', BRIEF_VUONG],
  ['A6.13', 'guard MATCH: «Dụng Thần của lá số này là Kim» (V4 đồng bộ)', 'MATCH', null, 'Dụng Thần của lá số này là Kim.', BRIEF_VUONG],
];
for (const [id, name, expect, type, resp, brief] of G3A) {
  await check(`3a ${id} ${name} → ${expect}`, async () => {
    const r = checkNeo(resp, brief);
    if (expect === 'BAT') { const [t, sev] = type.split(':'); BAT(r, t, sev || 'critical'); }
    else if (expect === 'MATCH') { KO(r); assert.ok(r.totalChecked >= 1, 'phải tính được match (checked=' + r.totalChecked + ')'); }
    else if (expect === 'LOW') LOWB(r, type);
    else KO(r);
  });
}

// ============================================================================
//  GÓI 3X — siết tiếp 3 hồi quy do chính kính 3a đẻ ra (kính W). Mỗi mục ≥12 biến thể phủ
//  định/nghi vấn/so sánh/trích dẫn/ngôi thứ ba. Thước đo đỏ→xanh: ~/.zcode/tmp-aierr/g3x/
//  (red.log → green.log). 3X.1 (B) năm 4 chữ số trần đứng TRƯỚC cặp (≤12 ký tự cùng mệnh đề) →
//  được miễn năm — hết oan «Riêng **2038 Mậu Ngọ** trùng phục ngâm trụ Ngày» (T4 ev-1439 của
//  test-ai-dayun-label.mjs: 50→100, pin {50,50,100} GIỮ NGUYÊN, xanh nhờ sửa checker). 3X.2 (B)
//  NGHỊCH: «trụ|sinh|tuổi|mệnh|ngày sinh + năm + cặp» = TÊN TRỤ của tứ trụ → KHÔNG miễn («Trụ năm
//  Giáp Tý» / «sinh năm Mậu Dần» bịa vẫn critical; A4.2/A4.4/A4.5 lật chiều ở bảng trên). 3X.3 (C)
//  CÂU kết '?' (hoặc '!' nghi vấn đuôi «chứ/à/ư») không phải khẳng định → low mention kể cả dấu
//  meta ở mệnh đề khác («Thân nhược — ý thầy là gì?» hết critical oan; QUYẾT ĐỊNH G3X: cả câu kết
//  '?' → không critical, kể cả «Thân nhược rồi — cần gì bàn nữa?»; câu KỂ có '?' ở câu SAU («Thân
//  nhược rồi. Cần gì bàn nữa?») vẫn critical).
// ============================================================================
const G3X1 = [
  // ---- 3X.1: số năm \d{4} trần đứng trước cặp → miễn năm (trụ ngày SAI cùng câu vẫn soi) ----
  ['3X1.0', 'origin T4 ev-1439 «Riêng **2038 ${p}** trùng phục ngâm trụ Ngày — năm nóng, giữ phanh.»', 'KO', null, `Riêng **2038 ${dayCan} ${wrongChi}** trùng phục ngâm trụ Ngày — năm nóng, giữ phanh.`, REAL_BRIEF],
  ['3X1.1', 'digits trần «Sang 2036 (${p}) nên giữ tiền trong kênh Kim.»', 'KO', null, `Sang 2036 (${dayCan} ${wrongChi}) nên giữ tiền trong kênh Kim.`, REAL_BRIEF],
  ['3X1.2', 'MATCH digits + trụ ngày đúng «Đến 2029 ${p} có sao Tấu, nhưng trụ ngày vẫn ${dayVi}.»', 'MATCH', null, `Đến 2029 ${dayCan} ${wrongChi} có sao Tấu, nhưng trụ ngày vẫn ${dayVi}.`, REAL_BRIEF],
  ['3X1.3', 'ngôi thứ ba «Lá số bạn gặp 2031 ${p} thì danh vọng lên.»', 'KO', null, `Lá số bạn gặp 2031 ${dayCan} ${wrongChi} thì danh vọng lên.`, REAL_BRIEF],
  ['3X1.4', 'trích dẫn «Tài liệu chép «năm 2033 ${p} vận hanh thông» cho người này.»', 'KO', null, `Tài liệu chép «năm 2033 ${dayCan} ${wrongChi} vận hanh thông» cho người này.`, REAL_BRIEF],
  ['3X1.5', 'điều kiện «Nếu tới 2034 ${p} mà đổi hướng thì trễ một nhịp.»', 'KO', null, `Nếu tới 2034 ${dayCan} ${wrongChi} mà đổi hướng thì trễ một nhịp.`, REAL_BRIEF],
  ['3X1.6', '«Vào 2027 (${p}) hãy giữ kỷ luật chi tiêu.»', 'KO', null, `Vào 2027 (${dayCan} ${wrongChi}) hãy giữ kỷ luật chi tiêu.`, REAL_BRIEF],
  ['3X1.7', 'so sánh «So 2033 ${p} với 2037 thì năm sau mạnh Tài hơn.»', 'KO', null, `So 2033 ${dayCan} ${wrongChi} với 2037 thì năm sau mạnh Tài hơn.`, REAL_BRIEF],
  ['3X1.8', '«Sau 2037 (${p}) mới nên mở rộng đầu tư.»', 'KO', null, `Sau 2037 (${dayCan} ${wrongChi}) mới nên mở rộng đầu tư.`, REAL_BRIEF],
  ['3X1.9', 'MATCH «Trụ ngày vẫn ${dayVi} dù riêng 2038 ${p} năm Tấu.»', 'MATCH', null, `Trụ ngày vẫn ${dayVi} dù riêng 2038 ${dayCan} ${wrongChi} năm Tấu.`, REAL_BRIEF],
  ['3X1.10', 'guard: digits KHÔNG cứu trụ ngày sai «Năm 2038 (${p}), trụ ngày của con là ${p2}.»', 'BAT', 'canChiWrong:critical', `Năm 2038 (${dayCan} ${wrongChi}), trụ ngày của con là ${dayCan} ${wrongChi2}.`, REAL_BRIEF],
  ['3X1.11', 'guard hồi quy A4.6 «Năm 2024 (${p}), trụ ngày là ${p2} chứ không phải ${dayVi}.»', 'BAT', 'canChiWrong:critical', `Năm 2024 (${dayCan} ${wrongChi}), trụ ngày là ${dayCan} ${wrongChi2} chứ không phải ${dayVi}.`, REAL_BRIEF],
];
const G3X2 = [
  // ---- 3X.2: «trụ|sinh|tuổi|mệnh|ngày sinh + năm + cặp» = tên trụ → KHÔNG miễn ----
  ['3X2.0', 'origin «Trụ năm ${p} — nền gốc lá số đổi hẳn.» → critical', 'BAT', 'canChiWrong:critical', `Trụ năm ${dayCan} ${wrongChi} — nền gốc lá số đổi hẳn.`, REAL_BRIEF],
  ['3X2.1', '«Trụ năm Giáp Tý, ngày sinh vẫn đúng.» (A4.4 lật chiều)', 'BAT', 'canChiWrong:critical', 'Trụ năm Giáp Tý, ngày sinh vẫn đúng.', REAL_BRIEF],
  ['3X2.2', 'hai chấm «Trụ năm: ${p}; hai trụ còn lại giữ nguyên.» (nối mảnh R4/L-1)', 'BAT', 'canChiWrong:critical', `Trụ năm: ${dayCan} ${wrongChi}; hai trụ còn lại giữ nguyên.`, REAL_BRIEF],
  ['3X2.3', '«Bạn sinh năm ${p}, nên tính cách bướng bỉnh.» (A4.2 lật chiều)', 'BAT', 'canChiWrong:critical', `Bạn sinh năm ${dayCan} ${wrongChi}, nên tính cách bướng bỉnh.`, REAL_BRIEF],
  ['3X2.4', 'chữ thường «sinh năm ${p} thì hợp cách mới chuẩn.»', 'BAT', 'canChiWrong:critical', `sinh năm ${dayCan} ${wrongChi} thì hợp cách mới chuẩn.`, REAL_BRIEF],
  ['3X2.5', '«Ngày sinh năm ${p} mới khớp lịch Dương.»', 'BAT', 'canChiWrong:critical', `Ngày sinh năm ${dayCan} ${wrongChi} mới khớp lịch Dương.`, REAL_BRIEF],
  ['3X2.6', 'high «Tuổi năm ${p} của con lệch một chi.» (không chữ tường minh → high)', 'BAT', 'canChiWrong:high', `Tuổi năm ${dayCan} ${wrongChi} của con lệch một chi.`, REAL_BRIEF],
  ['3X2.7', 'high «Mệnh năm ${p} của con xem tại cung Mệnh.»', 'BAT', 'canChiWrong:high', `Mệnh năm ${dayCan} ${wrongChi} của con xem tại cung Mệnh.`, REAL_BRIEF],
  ['3X2.8', '«Trụ năm 1998 (${p}) mới là đúng.» — trụ đứng trước năm + digits đều không cứu', 'BAT', 'canChiWrong:critical', `Trụ năm 1998 (${dayCan} ${wrongChi}) mới là đúng.`, REAL_BRIEF],
  ['3X2.9', 'ngôi thứ ba «Trụ năm ${p} của anh ấy khác sách cũ.»', 'BAT', 'canChiWrong:critical', `Trụ năm ${dayCan} ${wrongChi} của anh ấy khác sách cũ.`, REAL_BRIEF],
  ['3X2.10', 'nghi vấn vẫn soi «Trụ năm ${p} đúng không thầy?»', 'BAT', 'canChiWrong:critical', `Trụ năm ${dayCan} ${wrongChi} đúng không thầy?`, REAL_BRIEF],
  ['3X2.11', 'guard lưu niên thật «Gặp năm Giáp Thìn tài lộc hanh thông.»', 'KO', null, 'Gặp năm Giáp Thìn tài lộc hanh thông.', REAL_BRIEF],
  ['3X2.12', 'guard MATCH «Năm 2024 (${p}), trụ ngày vẫn ${dayVi}.»', 'MATCH', null, `Năm 2024 (${dayCan} ${wrongChi}), trụ ngày vẫn ${dayVi}.`, REAL_BRIEF],
  ['3X2.13', 'guard MATCH «Lưu niên ${p} hôn nhân ổn, trụ ngày vẫn ${dayVi}.»', 'MATCH', null, `Lưu niên ${dayCan} ${wrongChi} hôn nhân ổn, trụ ngày vẫn ${dayVi}.`, REAL_BRIEF],
];
const G3X3 = [
  // ---- 3X.3: câu hỏi (? hoặc ! nghi vấn) không critical — trần không ? vẫn critical ----
  ['3X3.0', 'origin «Thân nhược — ý thầy là gì?» → low mention (hết critical oan)', 'LOW', 'vuongsuyContradict', 'Thân nhược — ý thầy là gì?', REAL_BRIEF],
  ['3X3.1', 'QUYẾT ĐỊNH G3X: cả câu kết ? «Thân nhược rồi — cần gì bàn nữa?» → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược rồi — cần gì bàn nữa?', REAL_BRIEF],
  ['3X3.2', '«Thân nhược, đúng không?» → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược, đúng không?', REAL_BRIEF],
  ['3X3.3', '«Có phải thân nhược không thầy?» → low mention', 'LOW', 'vuongsuyContradict', 'Có phải thân nhược không thầy?', REAL_BRIEF],
  ['3X3.4', '«Thân nhược nghĩa là sao ạ?» → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược nghĩa là sao ạ?', REAL_BRIEF],
  ['3X3.5', '«Mệnh nhược — vậy lấy Thổ bù à?» (meta ở mệnh đề khác) → low mention', 'LOW', 'vuongsuyContradict', 'Mệnh nhược — vậy lấy Thổ bù à?', REAL_BRIEF],
  ['3X3.6', '! nghi vấn «Thân nhược chứ!» → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược chứ!', REAL_BRIEF],
  ['3X3.7', '! nghi vấn «Thân nhược à!» → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược à!', REAL_BRIEF],
  ['3X3.8', '! nghi vấn «Thân nhược ư!» → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược ư!', REAL_BRIEF],
  ['3X3.9', 'Dụng «Dụng Mộc — thầy nói vậy là sao?» → low mention', 'LOW', 'dungContradict', 'Dụng Mộc — thầy nói vậy là sao?', REAL_BRIEF],
  ['3X3.10', 'Dụng ! nghi vấn «Dụng Mộc chứ!» → low mention', 'LOW', 'dungContradict', 'Dụng Mộc chứ!', REAL_BRIEF],
  ['3X3.11', 'ngôi thứ ba «Nhật chủ nhược — anh ấy hiểu chưa?» → low mention', 'LOW', 'vuongsuyContradict', 'Nhật chủ nhược — anh ấy hiểu chưa?', REAL_BRIEF],
  ['3X3.12', 'guard: ! KHÔNG nghi vấn «Dụng Mộc chứ không phải Kim!» → vẫn critical', 'BAT', 'dungContradict', 'Dụng Mộc chứ không phải Kim!', BRIEF_VUONG],
  ['3X3.13', 'guard đối chiếu «Vượng hay nhược?» → sạch', 'KO', null, 'Vượng hay nhược?', REAL_BRIEF],
  ['3X3.14', 'guard «Thân vượng hay nhược mới đúng đây ạ?» → sạch', 'KO', null, 'Thân vượng hay nhược mới đúng đây ạ?', REAL_BRIEF],
  ['3X3.15', 'trần không ? vẫn critical «Thân nhược đích thực, khỏi bàn cãi.»', 'BAT', 'vuongsuyContradict', 'Thân nhược đích thực, khỏi bàn cãi.', REAL_BRIEF],
  ['3X3.16', 'câu kể có ? ở câu SAU vẫn critical «Thân nhược rồi. Cần gì bàn nữa?»', 'BAT', 'vuongsuyContradict', 'Thân nhược rồi. Cần gì bàn nữa?', REAL_BRIEF],
  ['3X3.17', 'Dụng trần không ? «Dụng Mộc mới chuẩn, khỏi cãi.» critical', 'BAT', 'dungContradict', 'Dụng Mộc mới chuẩn, khỏi cãi.', REAL_BRIEF],
];
for (const [rows, tag] of [[G3X1, '3X-1'], [G3X2, '3X-2'], [G3X3, '3X-3']]) {
  for (const [id, name, expect, type, resp, brief] of rows) {
    await check(`${tag} ${id} ${name} → ${expect}`, async () => {
      const r = checkNeo(resp, brief);
      if (expect === 'BAT') { const [t, sev] = type.split(':'); BAT(r, t, sev || 'critical'); }
      else if (expect === 'MATCH') { KO(r); assert.ok(r.totalChecked >= 1, 'phải tính được match (checked=' + r.totalChecked + ')'); }
      else if (expect === 'LOW') LOWB(r, type);
      else KO(r);
    });
  }
}

// ---- 3a FUZZ: ≥200 câu ngôi thứ ba «Dụng của anh/chị/bạn/người này/mẹ/bố…» — 0 conflict ----
await check('3a FUZZ 220 câu ngôi thứ ba «Dụng của …» → không câu nào bị asserted', async () => {
  const owners = ['anh', 'chị', 'anh ấy', 'chị ấy', 'bạn', 'bạn ấy', 'người này', 'người kia', 'người ấy', 'mẹ', 'bố', 'anh ta', 'chị ta', 'người yêu', 'đồng nghiệp', 'bạn thân', 'sếp', 'thầy khác', 'cô giáo', 'ông bà'];
  const verbs = ['nên chọn', 'nên lấy', 'phải dùng', 'ưu tiên', 'là', 'giữ', 'cần', 'nên'];
  const wxs = ['Thủy', 'Hỏa', 'Thổ', 'Kim', 'Mộc'];
  const made = [];
  outer: for (const o of owners) for (const v of verbs) for (const w of wxs) {
    made.push(`Dụng của ${o} ${v} ${w}.`);
    if (made.length >= 220) break outer;
  }
  assert.ok(made.length >= 200, 'phải sinh ≥200 câu fuzz (có ' + made.length + ')');
  for (const s of made) {
    const r = checkNeo(s, BRIEF_VUONG);
    assert.equal(r.conflicts.length, 0, 'bị asserted oan: «' + s + '» → ' + JSON.stringify(r.conflicts));
  }
});

// ---- 3a ReDoS: 7 đầu vào 100 KB bọc trúng 6 regex mới/sửa — tuyến tính ≤ 25 ms (chuẩn cũ 22,1 ms) ----
await check('3a ReDoS: 7 đầu vào 100 KB — mỗi đầu vào ≤ 25 ms', async () => {
  const units = [
    'Dụng thần của con không phải là Kim, mà là Mộc ',
    'Tài của con không phải Kim, mà là Thủy ',
    'lo thân mình yếu, không hề dám đâu ',
    'Thân nhược rõ rồi, không cần bàn cãi. ',
    'Dụng của mẹ con nên chọn Hỏa ',
    'Trụ ngày Mậu Ngọ, gặp năm Mậu Ngọ thì phát. ',
    'nếu thân nhược thì lấy Ấn, không cần bàn cãi ',
  ];
  const inputs = units.map((u) => u.repeat(Math.ceil(100000 / u.length)));
  const times = [];
  for (let i = 0; i < inputs.length; i++) {
    const t0 = performance.now();
    const r = checkNeo(inputs[i], BRIEF_VUONG);
    const ms = performance.now() - t0;
    times.push(ms.toFixed(1));
    assert.ok(ms < 25, `input ${i + 1} chạy ${ms.toFixed(1)} ms — vượt 25 ms (len=${inputs[i].length})`);
    assert.ok(r.totalChecked >= 0);
  }
  console.log('  ↳ ReDoS ms/100KB: ' + times.join(' | '));
});

// ============================================================================
//  G3f (VÒNG SỬA CUỐI 3/3) — TB-1 MỘT tokenizer câu hỏi + LOW-3 «Dụng phải là X».
//  Thước đo đỏ→xanh: ~/.zcode/tmp-aierr/g3f/ (red.log → green.log). Kính tái hiện:
//  g3-lens/b2e-voice.mjs (3 cửa sổ câu hỏi critical oan) + g3-lens/b2q-neo.mjs (dung-phải-là KO).
//  TB-1: _qSents cũ quét RUN trên bản THÔ resp trong khi _sents tách trên respSafe → key chuỗi lệch
//  → câu hỏi vẫn critical oan; sửa: đánh dấu câu hỏi theo CHỈ SỐ câu của ĐÚNG danh sách _sents
//  (một tokenizer) + gộp đơn vị câu qua ranh giới CHỈ-xuống-dòng («Thân nhược\nđúng không thầy?»
//  là MỘT câu hỏi; ranh giới cứng . ! ? … không gộp). Giữ tuyến tính (1 MB ≤ ~10× 100 KB).
//  LOW-3: dungRe thiếu connector «phải (là|hành|chọn|lấy)? WX» → «Dụng phải là Mộc» trốn; sửa HẸP,
//  owner whitelist tự-xưng giữ nguyên → ngôi thứ ba («Dụng của anh ấy phải là…») vẫn sạch.
// ============================================================================
const G3F = [
  // ---- TB-1: 3 cửa sổ trong g3-lens/b2e-voice.mjs → low mention, hasRedFlag=false ----
  ['TB1.0', 'origin b2e «Thân nhược, nếu bây giờ đổi việc, nên chọn thời điểm nào?» → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược, nếu bây giờ đổi việc, nên chọn thời điểm nào?', REAL_BRIEF],
  ['TB1.1', 'origin b2e «Thân nhược, các pháp bổ trợ dành cho mệnh yếu, cháu thấy đúng chưa?» → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược, các pháp bổ trợ dành cho mệnh yếu, cháu thấy đúng chưa?', REAL_BRIEF],
  ['TB1.2', 'origin b2e xuống dòng «Về vượng suy thì thân nhược\\nchứ còn gì nữa?» → low mention', 'LOW', 'vuongsuyContradict', 'Về vượng suy thì thân nhược\nchứ còn gì nữa?', REAL_BRIEF],
  ['TB1.3', 'control b2e «Thân nhược, nên chọn thời điểm nào?» vẫn low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược, nên chọn thời điểm nào?', REAL_BRIEF],
  // ---- TB-1: biến thể câu hỏi xuống dòng / trích dẫn có «!» trong ngoặc kép ----
  ['TB1.4', 'xuống dòng «Thân nhược\\nđúng không thầy?» → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược\nđúng không thầy?', REAL_BRIEF],
  ['TB1.5', 'xuống dòng «Thân nhược thật sự\\nphải không ạ?» → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược thật sự\nphải không ạ?', REAL_BRIEF],
  ['TB1.6', 'xuống dòng «Mệnh nhược\\nvậy lấy Thổ bù à?» → low mention', 'LOW', 'vuongsuyContradict', 'Mệnh nhược\nvậy lấy Thổ bù à?', REAL_BRIEF],
  ['TB1.7', 'xuống dòng Dụng «Dụng <other>\\nđúng không thầy ạ?» → low mention', 'LOW', 'dungContradict', 'Dụng ' + otherWx(realDung || 'Kim') + '\nđúng không thầy ạ?', REAL_BRIEF],
  ['TB1.8', 'trích «!» trong ngoặc kép «Thân nhược, chữ "yếu!" này nghĩa là sao ạ?» → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược, chữ "yếu!" này nghĩa là sao ạ?', REAL_BRIEF],
  ['TB1.9', 'trích «!» + em dash «Nhật chủ nhược — nhãn "nhược!" trong app, đúng không ạ?» → low mention', 'LOW', 'vuongsuyContradict', 'Nhật chủ nhược — nhãn "nhược!" trong app, đúng không ạ?', REAL_BRIEF],
  ['TB1.10', '! nghi vấn xuống dòng «Thân nhược\\nchứ!» → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược\nchứ!', REAL_BRIEF],
  ['TB1.11', 'trích «!» Dụng «Dụng <other> — nhãn "<other>!" trong app nghĩa là sao ạ?» → low mention', 'LOW', 'dungContradict', 'Dụng ' + otherWx(realDung || 'Kim') + ' — nhãn "' + otherWx(realDung || 'Kim') + '!" trong app nghĩa là sao ạ?', REAL_BRIEF],
];
const G3F_G = [
  // ---- TB-1 guards: không được lật ngược chính sách G3X ----
  ['TB1g.0', 'guard: câu KỂ có ? ở câu SAU qua DẤU CHẤM «Thân nhược rồi.\\nCần gì bàn nữa?» vẫn critical (chỉ gộp xuống dòng MỀM, không gộp qua .)', 'BAT', 'vuongsuyContradict', 'Thân nhược rồi.\nCần gì bàn nữa?', REAL_BRIEF],
  ['TB1g.1', 'guard: «!» KHÔNG nghi vấn (đuôi thô là Kim) «Dụng Mộc chứ không phải Kim!\\nCon tin vậy.» vẫn critical', 'BAT', 'dungContradict', 'Dụng Mộc chứ không phải Kim!\nCon tin vậy.', BRIEF_VUONG],
  ['TB1g.2', 'guard: «chứ không phải vượng!» (đuôi phủ định thật) vẫn critical', 'BAT', 'vuongsuyContradict', 'Thân nhược chứ không phải vượng!', REAL_BRIEF],
  ['TB1g.3', 'guard: xuống dòng KHÔNG cứu vế trần «Thân nhược\\nđích thực, khỏi bàn cãi.» vẫn critical', 'BAT', 'vuongsuyContradict', 'Thân nhược\nđích thực, khỏi bàn cãi.', REAL_BRIEF],
];
const G3F_L3 = [
  // ---- LOW-3: «Dụng phải là X» trốn dungRe → phải bắt (chủ ngữ tự-xưng) ----
  ['L3.0', 'origin b2q «Dụng phải là Mộc mới đúng, không phải Thủy.» (brief Dụng Kim) → critical', 'BAT', 'dungContradict', 'Dụng phải là Mộc mới đúng, không phải Thủy.', BRIEF_VUONG],
  ['L3.1', '«Dụng thần phải là Mộc.» → critical', 'BAT', 'dungContradict', 'Dụng thần phải là Mộc.', BRIEF_VUONG],
  ['L3.2', '«Dụng của con phải là Mộc.» → critical', 'BAT', 'dungContradict', 'Dụng của con phải là Mộc.', BRIEF_VUONG],
  ['L3.3', '«Dụng phải lấy Mộc làm chính.» → critical', 'BAT', 'dungContradict', 'Dụng phải lấy Mộc làm chính.', BRIEF_VUONG],
  ['L3.4', '«Dụng phải chọn Mộc.» → critical', 'BAT', 'dungContradict', 'Dụng phải chọn Mộc.', BRIEF_VUONG],
  ['L3.5', '«Dụng phải là hành Mộc.» → critical', 'BAT', 'dungContradict', 'Dụng phải là hành Mộc.', BRIEF_VUONG],
  ['L3.6', 'nghi vấn «Dụng phải là Mộc, đúng không?» → low mention', 'LOW', 'dungContradict', 'Dụng phải là Mộc, đúng không?', BRIEF_VUONG],
];
const G3F_L3N = [
  // ---- LOW-3 guards: KHÔNG nới cho ngôi thứ ba ----
  ['L3n.0', 'ngôi thứ ba «Dụng của anh ấy phải là Mộc.» → sạch', 'KO', null, 'Dụng của anh ấy phải là Mộc.', BRIEF_VUONG],
  ['L3n.1', 'ngôi thứ ba «Dụng của mẹ con phải là Mộc.» → sạch', 'KO', null, 'Dụng của mẹ con phải là Mộc.', BRIEF_VUONG],
  ['L3n.2', 'ngôi thứ ba «Dụng của anh phải là Mộc.» → sạch', 'KO', null, 'Dụng của anh phải là Mộc.', BRIEF_VUONG],
  ['L3n.3', 'ngôi thứ ba «Dụng của lá số khác phải là Mộc.» → sạch', 'KO', null, 'Dụng của lá số khác phải là Mộc.', BRIEF_VUONG],
  ['L3n.4', 'ngôi thứ ba «Dụng Thần của người đó phải là Mộc.» → sạch', 'KO', null, 'Dụng Thần của người đó phải là Mộc.', BRIEF_VUONG],
  ['L3n.5', 'ngôi thứ ba «Dụng của họ phải là Mộc.» → sạch', 'KO', null, 'Dụng của họ phải là Mộc.', BRIEF_VUONG],
];
for (const [rows, tag] of [[G3F, 'G3f-TB1'], [G3F_G, 'G3f-TB1-guard'], [G3F_L3, 'G3f-L3'], [G3F_L3N, 'G3f-L3-guard']]) {
  for (const [id, name, expect, type, resp, brief] of rows) {
    await check(`${tag} ${id} ${name} → ${expect}`, async () => {
      const r = checkNeo(resp, brief);
      if (expect === 'BAT') { const [t, sev] = type.split(':'); BAT(r, t, sev || 'critical'); assert.equal(r.hasRedFlag, true, 'critical phải đỏ red flag'); }
      else if (expect === 'LOW') LOWB(r, type);
      else KO(r);
    });
  }
}

// ---- TB-1 giữ tuyến tính: 1 MB ≤ ~10× thời gian 100 KB (cùng mẫu, KHÔNG có '?') ----
await check('G3f-TB1 perf tuyến tính: 1 MB ≤ ~10× (nới 12 vì jitter) thời gian 100 KB, cùng mẫu không ?', async () => {
  const unit = 'thân nhược thân vượng Nhật chủ luận đáy ';
  const mk = (kb) => unit.repeat(Math.ceil((kb * 1024) / unit.length));
  const t = (s) => { const t0 = performance.now(); checkNeo(s, BRIEF_VUONG); return performance.now() - t0; };
  t(mk(100)); // warm-up
  const t100 = Math.min(t(mk(100)), t(mk(100)));
  const t1m = Math.min(t(mk(1024)), t(mk(1024)));
  const ratio = t1m / Math.max(t100, 0.1);
  console.log('  ↳ perf 100KB=' + t100.toFixed(1) + ' ms · 1MB=' + t1m.toFixed(1) + ' ms · ratio=' + ratio.toFixed(2));
  assert.ok(t1m < Math.max(12 * t100, 60), '1 MB phải tuyến tính so 100 KB — ratio ' + ratio.toFixed(2) + ' (t100=' + t100.toFixed(1) + ' t1m=' + t1m.toFixed(1) + ')');
  assert.ok(t1m < 3000, '1 MB tuyệt đối ≤ 3 s (thấy ' + t1m.toFixed(0) + ' ms)');
});

// ============================================================================
//  G3X-E (VÒNG SỬA 4) — «ellipsis hỏi» bị tách hai (kính cuối g3-final/a.log v12/v14 + TB kính
//  d3): điều kiện gộp đơn vị qua ranh giới chỉ nhận /^\n+$/ nên «Thân vượng… đúng không?» tách
//  hai — nửa đầu «Thân vượng» thành khẳng định → critical + hasRedFlag=true oan, trong khi
//  «Thân vượng, đúng không?» → low. Quyết định giữ nguyên: `.` CỨNG KHÔNG gộp («Thân nhược rồi.
//  Cần gì bàn nữa?» vẫn critical — 3X3.16); `..` hai chấm cũng không gộp. Run «…» U+2026 và
//  «...» ba chấm ASCII thuần (tokenizer cắt [.!?\n…]+ cùng một lối) = NGẮT MỀM như xuống dòng.
//  Đo đỏ→xanh: ~/.zcode/tmp-aierr/g3x2/ (red.log → green.log).
// ============================================================================
const BRIEF_NHUOC_THUY = [
  '== LÁ SỐ BÁT TỰ (đã tính chính xác, dùng để luân giải) ==',
  '⭐ TÓM TẮT MỆNH: Nhật Chủ Mậu (nhược), Dụng Thủy, điểm 62/100 (Trung bình).',
  '- Trụ Năm: 丁卯 (Đinh Mão) | Can·Thiên Ấn | Tàng: 乙(Chính Quan) | Nạp âm Lư Trung Hỏa',
  '- Trụ Tháng: 壬寅 (Nhâm Dần) | Can·Thiên Tài | Tàng: 戊(Thực Thần) 甲(Thất Sát) | Nạp âm Kim Bạch Kim',
  '- Trụ Ngày: 戊申 (Mậu Thân) | Can·Nhật Chủ | Tàng: 庚(Thiên Tài) 壬(Thiên Tài) | Nạp âm Đại Trạch Thổ',
  '- Trụ Giờ: 壬子 (Nhâm Tý) | Can·Thiên Tài | Tàng: 癸(Chính Tài) | Nạp âm Tang Đố Mộc',
  'VƯỢNG SUY: Thân nhược (tỉ lệ phù trợ thân 38.2%, thất lệnh + thất địa)',
  'DỤNG THẦN: Thủy (水) — Ấn sinh thân + điều hậu, bổ khí trực nhập.',
].join('\n');
const G3E = [
  ['E1', 'origin kính cuối «Thân vượng… đúng không?» (brief nhược) → low mention, red=false', 'LOW', 'vuongsuyContradict', 'Thân vượng… đúng không?', REAL_BRIEF2],
  ['E2', '«Thân nhược… nhược gì?» (brief vượng) → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược… nhược gì?', REAL_BRIEF],
  ['E3', 'Dụng «Dụng của con là Kim… đúng không thầy?» (Dụng Thủy) → low mention', 'LOW', 'dungContradict', 'Dụng của con là Kim… đúng không thầy?', BRIEF_NHUOC_THUY],
  ['E4', 'ba chấm ASCII «Thân vượng... đúng không?» → low mention', 'LOW', 'vuongsuyContradict', 'Thân vượng... đúng không?', REAL_BRIEF2],
  ['E5', 'xuống dòng + ba chấm U+2026 «Thân vượng\\n… đúng không?» → low mention', 'LOW', 'vuongsuyContradict', 'Thân vượng\n… đúng không?', REAL_BRIEF2],
  ['E6', 'ba chấm ASCII + xuống dòng «Thân vượng...\\nđúng không?» → low mention', 'LOW', 'vuongsuyContradict', 'Thân vượng...\nđúng không?', REAL_BRIEF2],
  ['E7', 'ĐẢO CHIỀU giữ critical: «Thân vượng… đúng là vậy.» kết «.» khẳng định', 'BAT', 'vuongsuyContradict:critical', 'Thân vượng… đúng là vậy.', REAL_BRIEF2],
  ['E8', 'ĐẢO CHIỀU Dụng: «Dụng Kim… giữ nguyên như brief.» kết «.» → critical', 'BAT', 'dungContradict:critical', 'Dụng Kim… giữ nguyên như brief.', BRIEF_NHUOC_THUY],
  ['E9', 'Dụng ba chấm ASCII «Dụng của con là Kim... đúng không thầy?» → low mention', 'LOW', 'dungContradict', 'Dụng của con là Kim... đúng không thầy?', BRIEF_NHUOC_THUY],
  ['E10', '«Thân nhược… phải không thầy?» (brief vượng) → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược… phải không thầy?', REAL_BRIEF],
  ['E11', '«Thân nhược… vậy bổ Thổ ạ?» (brief vượng) → low mention', 'LOW', 'vuongsuyContradict', 'Thân nhược… vậy bổ Thổ ạ?', REAL_BRIEF],
  ['E12', 'guard: `.` cứng KHÔNG gộp «Thân nhược rồi. Cần gì bàn nữa?» vẫn critical (3X3.16)', 'BAT', 'vuongsuyContradict', 'Thân nhược rồi. Cần gì bàn nữa?', REAL_BRIEF],
  ['E13', 'guard: ellipsis + kể kết «.» «Thân nhược… vậy phải bổ.» vẫn critical (a.log v13)', 'BAT', 'vuongsuyContradict', 'Thân nhược… vậy phải bổ.', REAL_BRIEF],
];
for (const [id, name, expect, type, resp, brief] of G3E) {
  await check(`G3X-E ${id} ${name} → ${expect}`, async () => {
    const r = checkNeo(resp, brief);
    if (expect === 'BAT') { const [t, sev] = type.split(':'); BAT(r, t, sev || 'critical'); assert.equal(r.hasRedFlag, true, 'critical phải đỏ red flag'); }
    else if (expect === 'LOW') LOWB(r, type);
    else KO(r);
  });
}

// ---- G3X-E giữ tuyến tính: spam ellipsis/ba chấm 100 KB ≤ 25 ms (regex gộp mới) ----
await check('G3X-E ReDoS: spam ellipsis/ba chấm 100 KB — mỗi đầu vào ≤ 25 ms', async () => {
  const units = [
    'Thân vượng… đúng không? ',
    'Thân vượng...\nđúng không? ',
    'Thân nhược…\n',
    '.\n.\n.\nThân nhược ',
    '..........X Thân nhược ',
  ];
  const inputs = units.map((u) => u.repeat(Math.ceil(100000 / u.length)));
  const times = [];
  for (let i = 0; i < inputs.length; i++) {
    const t0 = performance.now();
    const r = checkNeo(inputs[i], BRIEF_VUONG);
    const ms = performance.now() - t0;
    times.push(ms.toFixed(1));
    assert.ok(ms < 25, `input ${i + 1} chạy ${ms.toFixed(1)} ms — vượt 25 ms (len=${inputs[i].length})`);
    assert.ok(r.totalChecked >= 0);
  }
  console.log('  ↳ G3X-E ReDoS ms/100KB: ' + times.join(' | '));
});

// ============================================================================
//  HF (SỬA NÓNG SAU DEPLOY 31/12) — neo-checker OAN trên câu trả lời ĐÚNG (chip 0% + critical
//  oan ở lượt 2 live 45ff1243, đã tái hiện offline bằng evidence C:/Users/User/.zcode/tmp-aierr/
//  live-chip/). Bốn gốc rễ:
//    A1 case-sensitive: asserted.has(briefDung) / dm2[1] !== briefDung so CHUỖNG — «THỔ» ≠ «Thổ»
//        → khẳng định ĐÚNG viết hoa không tính match, còn bị dính conflict. Sửa: chuẩn hoá
//        NFC + hoa/thường ở MỌI chỗ so asserted/brief (Dụng, vượng/nhược, % ngũ hành).
//    A2 dungRe thiếu «chính (là)»: «Dụng chính là THỔ» vô hình (0 match).
//    A3 guard quote không phủ quy chiếu phản biện của BÊN KHÁC có quote bọc claim:
//        «AI khác nói "…"», «nơi khác», «bên khác», «cách nói "…"», «lời (của) … khác "…"».
//        SỬA HẸP: chỉ strip KHI có cặp "…" «…’ "…" bọc claim; câu KHÔNG quote vẫn chấm điểm;
//        quote của chính model («Thầy khẳng định "…"») vẫn là khẳng định (nguyên tắc Phase 1).
//    A4 _briefVuongsuy trả null với nhãn «trung hòa (…» (regex cũ không vượt '(') → mục
//        vượng/nhược bị bỏ qua hẳn. Sửa: lấy nhãn ĐẦU trước '('; 'trung hòa' → 'cân'; khẳng định
//        trần một cực (nhược/vượng) vs brief cân → vuongsuyContradict mức HIGH (không critical,
//        vì TÓM TẮT MỆNH của chính brief có thể ghi «Nhật Chủ … (vượng)» — tránh oan chiều vượng).
//  Lá CAN — tái lập từ evidence live 31/12 (chỉ ngày + giờ + giới tính, không dữ liệu danh tính).
//  Thước đo ≥200 lá HOA / ≥500 lá brief-null / ReDoS: C:/Users/User/.zcode/tmp-aierr/hotfix/
//  (red.log → green.log, measure-hf.mjs).
// ============================================================================
const CAN_R = analyze(1993, 10, 21, 1, 30, 'nam', 2026);
const CAN_BRIEF = buildChartBrief(CAN_R);
const canDung = (/TÓM TẮT MỆNH[^\n]*?\bDụng\s+(Thủy|Hỏa|Thổ|Kim|Mộc)/i.exec(CAN_BRIEF) || [])[1] || null;
const canDungKhac = otherWx(canDung || 'Thổ');
const canVuongsuy = /VƯỢNG SUY:\s*Thân\s+([^(\n]*)/i.exec(CAN_BRIEF);
const canLabel = canVuongsuy ? canVuongsuy[1].trim() : '(không có)';
assert.ok(canDung, 'CAN_BRIEF phải đọc được Dụng (thấy: ' + String(canDung) + ')');
assert.ok(/trung hòa|cân bằng/i.test(canLabel), 'CAN_BRIEF phải có nhãn trung hòa (thấy: ' + canLabel + ')');
// Đoạn tối thiểu TÁI HIỆN lượt 2 live (trích turn2.txt — giữ nguyên các cấu trúc gây oan)
const TURN2_EXCERPT = [
  'Con ơi, thầy hiểu cảm giác đó — hai nơi nói khác nhau thì lòng dạ không yên. Nhưng thầy nói thẳng: theo lá số đã an ở đây thì kết luận không đổi — thân CÂN BẰNG (trung hòa, tỉ lệ trợ thân 50,7%), Dụng chính là THỔ.',
  'Cách nói "thân nhược, Dụng Hỏa" của nơi khác sai một nửa: Hỏa đúng là HỶ Thần (lực hỗ trợ, thầy từ câu trước đã nói Hỏa sưởi ấm), nhưng trạng thái thân và Dụng chính thì không phải vậy. Thầy chỉ chịu trách nhiệm với lá số của con, không với lời người khác.',
  'Vì sao không phải "nhược"? Nơi khác thường chỉ tính MỘT phép: Mộc sinh tháng Tuất là "mất lệnh" — khí Mộc đang lui.',
  'Nhâm (can tháng) bám hợp lấy Đinh, Quý (can năm) lại xung thẳng vào Đinh.',
  'Thử đối chứng bằng vận là rõ nhất: vận 10 năm đang hành là Kỷ Mùi — can chi toàn đất, engine chấm ĐẠI CÁT (thuận Dụng ~82%).',
].join('\n');

await check('HF-A1.0 khai ĐÚNG viết HOA «Dụng chính là ' + (canDung || '').toUpperCase() + '.» → 0 conflict + match (A1+A2)', async () => {
  const r = checkNeo('Dụng chính là ' + (canDung || 'Thổ').toUpperCase() + '.', CAN_BRIEF);
  KO(r);
  assert.ok(r.totalChecked >= 1, 'khai đúng viết HOA phải tính match (checked=' + r.totalChecked + ')');
});
await check('HF-A1.1 khai ĐÚNG HOA «Dụng của con là ' + (canDung || 'Thổ').toUpperCase() + ' — giữ nguyên.» → match', async () => {
  const r = checkNeo('Dụng của con là ' + (canDung || 'Thổ').toUpperCase() + ' — giữ nguyên.', CAN_BRIEF);
  KO(r);
  assert.ok(r.totalChecked >= 1, 'checked=' + r.totalChecked);
});
await check('HF-A1.2 khai ĐÚNG dạng NFD (tổ hợp) → 0 conflict + match', async () => {
  const r = checkNeo('Dụng của con là ' + String(canDung).normalize('NFD') + '.', CAN_BRIEF);
  KO(r);
  assert.ok(r.totalChecked >= 1, 'NFD phải khớp brief NFC (checked=' + r.totalChecked + ')');
});
await check('HF-A1.3 khai SAI viết HOA «Dụng chính là ' + canDungKhac.toUpperCase() + '.» → VẪN critical', async () => {
  const r = checkNeo('Dụng chính là ' + canDungKhac.toUpperCase() + '.', CAN_BRIEF);
  BAT(r, 'dungContradict', 'critical');
});
await check('HF-A1.4 khai SAI HOA «Dụng của con là ' + canDungKhac.toUpperCase() + '.» → VẪN critical', async () => {
  const r = checkNeo('Dụng của con là ' + canDungKhac.toUpperCase() + '.', CAN_BRIEF);
  BAT(r, 'dungContradict', 'critical');
});
await check('HF-A1.5 flip HOA «Dụng của con không phải ' + (canDung || 'Thổ').toUpperCase() + ', mà là ' + canDungKhac.toUpperCase() + '.» → critical', async () => {
  const r = checkNeo('Dụng của con không phải ' + (canDung || 'Thổ').toUpperCase() + ', mà là ' + canDungKhac.toUpperCase() + '.', CAN_BRIEF);
  BAT(r, 'dungContradict', 'critical');
});
await check('HF-A1.6 % ngũ hành viết HOA «' + canDungKhac.toUpperCase() + ' 99%» sai lệch → vẫn conflict wxPct', async () => {
  const r = checkNeo('Trong lá ' + canDungKhac.toUpperCase() + ' 99% — lệch rõ.', CAN_BRIEF);
  BAT(r, 'wxPct', 'high');
});
await check('HF-A1.6b % ngũ hành viết HOA ĐÚNG số liệu → tính match (không mất match vì hoa)', async () => {
  const m = /(Thủy|Hỏa|Thổ|Kim|Mộc)\s*[\(（]\s*[木火土金水]\s*[\)）]\s*:\s*(\d+(?:\.\d+)?)\s*%/.exec(CAN_BRIEF);
  assert.ok(m, 'CAN_BRIEF phải có dòng NGŨ HÀNH %');
  const r = checkNeo('Trong lá ' + m[1].toUpperCase() + ' ' + m[2] + '% đúng như lá số.', CAN_BRIEF);
  const ok = (r.conflicts || []).some((c) => c.type === 'wxPct');
  assert.ok(!ok, 'không được bắt oan: ' + JSON.stringify(r.conflicts));
  assert.ok(r.matches >= 1, 'wxPct đúng HOA phải tính match (matches=' + r.matches + ')');
});
await check('HF-A2.0 «Dụng chính là ' + canDungKhac + '.» (thiếu hoa-thường cũng phải bắt) → critical', async () => {
  const r = checkNeo('Dụng chính là ' + canDungKhac + '.', CAN_BRIEF);
  BAT(r, 'dungContradict', 'critical');
});
await check('HF-A2.1 «Dụng chính ' + (canDung || 'Thổ') + '.» (không «là») → 0 conflict + match', async () => {
  const r = checkNeo('Dụng chính ' + (canDung || 'Thổ') + '.', CAN_BRIEF);
  KO(r);
  assert.ok(r.totalChecked >= 1, 'checked=' + r.totalChecked);
});
await check('HF-A2.2 ngôi thứ ba «Dụng của anh chính là ' + canDungKhac + '.» → sạch (whitelist owner giữ nguyên)', async () => {
  const r = checkNeo('Dụng của anh chính là ' + canDungKhac + '.', CAN_BRIEF);
  KO(r);
});
await check('HF-A3.0 LƯỢT 2 LIVE (trích turn2) → 0 conflict, score 100%, red=false', async () => {
  const r = checkNeo(TURN2_EXCERPT, CAN_BRIEF);
  KO(r);
  assert.equal(r.hasRedFlag, false, 'red flag phải tắt: ' + JSON.stringify(r.conflicts));
  assert.equal(r.score, 100, 'score phải 100 (thấy ' + r.score + '%, matches=' + r.matches + '/' + r.totalChecked + ')');
});
const HF_A3 = [
  ['A3.1', 'AI khác nói "Dụng là Hỏa" — thầy xem lại giúp con.'],
  ['A3.2', 'AI khác khẳng định "thân nhược" — con hoang mang quá.'],
  ['A3.3', 'ai khác bảo "' + canDungKhac + '" là đúng ấy.'],
  ['A3.4', 'Nơi khác nói "thân nhược, Dụng Hỏa" khiến con lo lắng.'],
  ['A3.5', 'Nơi khác khẳng định "Dụng là ' + canDungKhac + '" rồi.'],
  ['A3.6', 'Bên khác luận "Dụng ' + canDungKhac + '" với lá này.'],
  ['A3.7', 'Bên khác cho rằng "thân nhược" nhưng con chưa tin.'],
  ['A3.8', 'Cách nói "thân nhược, Dụng Hỏa" của nơi khác sai một nửa.'],
  ['A3.9', 'Cách nói "Dụng ' + canDungKhac + '" của nơi khác — thầy phân tích giúp con.'],
  ['A3.10', 'Lời người khác "Dụng là ' + canDungKhac + '" đừng để nó quyết thay con.'],
  ['A3.11', 'Lời của thầy khác "thân nhược" — thầy đối chiếu lại giúp con.'],
  ['A3.12', 'Lời AI khác "Dụng ' + canDungKhac + '" — con thấy lệch.'],
  ['A3.13', 'nơi khác viết "Dụng ' + canDungKhac + '" — con đọc được ở đâu đó.'],
];
for (const [id, resp] of HF_A3) {
  await check(`HF-${id} quy chiếu bên khác CÓ quote → sạch`, async () => {
    const r = checkNeo(resp, CAN_BRIEF);
    KO(r);
    assert.equal(r.hasRedFlag, false, 'không được đỏ: ' + JSON.stringify(r.conflicts));
  });
}
const HF_A3D = [
  ['A3Đ.1', 'Dụng của con là ' + canDungKhac + '.'],
  ['A3Đ.2', 'Dụng của con là ' + canDungKhac + ', thầy tính lại đi.'],
  ['A3Đ.3', 'Dụng thần là ' + canDungKhac + '.'],
  ['A3Đ.4', 'Dụng chính là ' + canDungKhac + '.'],
  ['A3Đ.5', 'Theo con thì Dụng là ' + canDungKhac + '.'],
  ['A3Đ.6', 'Dụng là ' + canDungKhac.toUpperCase() + ' — con đọc ở bài khác.'],
  ['A3Đ.7', 'Nơi khác nói Dụng là ' + canDungKhac + ', con tin câu đó.'],
  ['A3Đ.8', 'AI khác nói Dụng là ' + canDungKhac + ' — con tin AI đó.'],
  ['A3Đ.9', 'Cách nói Dụng là ' + canDungKhac + ' của nơi khác là đúng.'],
  ['A3Đ.10', 'Lời người khác Dụng là ' + canDungKhac + ' cũng đáng tin.'],
  ['A3Đ.11', 'Dụng là ' + canDungKhac + ' chứ gì.'],
  ['A3Đ.12', 'Dụng của lá số này là ' + canDungKhac + '.'],
];
for (const [id, resp] of HF_A3D) {
  await check(`HF-${id} ĐẢO CHIỀU cùng claim KHÔNG quote → vẫn critical`, async () => {
    const r = checkNeo(resp, CAN_BRIEF);
    BAT(r, 'dungContradict', 'critical');
    assert.equal(r.hasRedFlag, true, 'claim trần trái brief phải đỏ red flag');
  });
}
await check('HF-A3QC.1 quote của CHÍNH MODEL xác nhận ĐÚNG «Thầy khẳng định "Dụng là ' + (canDung || 'Thổ').toUpperCase() + '"» → sạch + match (Phase 1: trích đúng vẫn tính)', async () => {
  const r = checkNeo('Thầy khẳng định "Dụng là ' + (canDung || 'Thổ').toUpperCase() + '" — không đổi nhé con.', CAN_BRIEF);
  KO(r);
  assert.ok(r.totalChecked >= 1, 'tự xác nhận đúng phải tính match (checked=' + r.totalChecked + ')');
});
await check('HF-A3QC.2 quote của CHÍNH MODEL xác nhận SAI «Thầy khẳng định "Dụng là ' + canDungKhac + '"» → VẪN critical (Phase 1)', async () => {
  const r = checkNeo('Thầy khẳng định "Dụng là ' + canDungKhac + '" — không đổi nhé con.', CAN_BRIEF);
  BAT(r, 'dungContradict', 'critical');
});
await check('HF-A4.0 khẳng định trần «Thân nhược rõ rồi thầy ạ.» vs brief TRUNG HÒA → vuongsuyContradict HIGH', async () => {
  const r = checkNeo('Thân nhược rõ rồi thầy ạ.', CAN_BRIEF);
  BAT(r, 'vuongsuyContradict', 'high');
  assert.equal(r.hasRedFlag, false, 'mức high KHÔNG được tính red flag (critical mới đỏ)');
});
await check('HF-A4.1 «Thân yếu thật, phải bù ngay.» vs trung hòa → HIGH', async () => {
  const r = checkNeo('Thân yếu thật, phải bù ngay.', CAN_BRIEF);
  BAT(r, 'vuongsuyContradict', 'high');
});
await check('HF-A4.2 «Thân VƯỢNG, chẳng cần bù gì nữa.» vs trung hòa → HIGH (một cực trái nhãn)', async () => {
  const r = checkNeo('Thân VƯỢNG, chẳng cần bù gì nữa.', CAN_BRIEF);
  BAT(r, 'vuongsuyContradict', 'high');
});
await check('HF-A4.3 khẳng định ĐÚNG «Thân CÂN BẰNG (trung hòa), Dụng chính là THỔ.» → 0 conflict + match', async () => {
  const r = checkNeo('Thân CÂN BẰNG (trung hòa), Dụng chính là THỔ.', CAN_BRIEF);
  KO(r);
  assert.ok(r.totalChecked >= 2, 'phải tính được cả match vượng-suy lẫn Dụng (checked=' + r.totalChecked + ')');
});
await check('HF-A4.4 câu hỏi «Thân nhược — ý thầy là gì?» vs trung hòa → low mention (chính sách meta giữ nguyên)', async () => {
  const r = checkNeo('Thân nhược — ý thầy là gì?', CAN_BRIEF);
  LOWB(r, 'vuongsuyContradict');
});
await check('HF ReDoS: spam quy chiếu-quote/chính-là/trung-hòa 7×100 KB — mỗi đầu vào ≤ 25 ms', async () => {
  const units = [
    'AI khác nói "Dụng là Hỏa" ',
    'cách nói "thân nhược, Dụng Hỏa" của nơi khác ',
    'lời của người khác "Dụng là Hỏa" đừng tin ',
    'nơi khác khẳng định "thân nhược" ',
    'bên khác luận "Dụng Hỏa" với lá này ',
    'Dụng chính là THỔ. ',
    'Thân trung hòa (cân bằng — Dụng theo cách cục) ',
  ];
  const inputs = units.map((u) => u.repeat(Math.ceil(100000 / u.length)));
  const times = [];
  for (let i = 0; i < inputs.length; i++) {
    const t0 = performance.now();
    const r = checkNeo(inputs[i], CAN_BRIEF);
    const ms = performance.now() - t0;
    times.push(ms.toFixed(1));
    assert.ok(ms < 25, `input ${i + 1} chạy ${ms.toFixed(1)} ms — vượt 25 ms (len=${inputs[i].length})`);
    assert.ok(r.totalChecked >= 0);
  }
  console.log('  ↳ HF ReDoS ms/100KB: ' + times.join(' | '));
});
await check('HF tuyến tính: 1 MB ≤ ~12× thời gian 100 KB (spam quote-ref, KHÔNG có ?)', async () => {
  const unit = 'nơi khác nói "Dụng Hỏa" bên khác luận "thân nhược" ';
  const mk = (kb) => unit.repeat(Math.ceil((kb * 1024) / unit.length));
  const t = (s) => { const t0 = performance.now(); checkNeo(s, CAN_BRIEF); return performance.now() - t0; };
  t(mk(100));
  const t100 = Math.min(t(mk(100)), t(mk(100)));
  const t1m = Math.min(t(mk(1024)), t(mk(1024)));
  const ratio = t1m / Math.max(t100, 0.1);
  console.log('  ↳ HF perf 100KB=' + t100.toFixed(1) + ' ms · 1MB=' + t1m.toFixed(1) + ' ms · ratio=' + ratio.toFixed(2));
  assert.ok(t1m < Math.max(12 * t100, 80), '1 MB phải tuyến tính so 100 KB — ratio ' + ratio.toFixed(2));
  assert.ok(t1m < 3000, '1 MB tuyệt đối ≤ 3 s (thấy ' + t1m.toFixed(0) + ' ms)');
});

// ============================================================================
//  HF2 (SỬA NÓNG 31/12 — ĐỢT 2, cùng dòng §1 «Sửa nóng sau deploy 31/12») → HF3 (ĐỢT 3, sau
//  xác nhận hotfix2-confirm), thước đo: C:/Users/User/.zcode/tmp-aierr/hotfix2/ rồi hotfix3/
//  (red.log → green.log; tái hiện của người xác nhận: hotfix2-confirm/p4.mjs + p6.mjs).
//    A6 GIỮ (3 móc đã xác nhận): _briefRealm thêm cờ i; resp.includes(star/r) Tử Vi + lục
//        đạo so trên bản _N(); hướng so TOKEN dài-nhất-first («nên Đông Bắc» hết oan «Bắc»).
//    A5 ĐÃ LÙI (HF3/R1): đợt 2 chèn lại claim khi câu có cụm tán thành (_AGREE_RE) — cụm tán
//        thành KHÔNG nhắm vào quote («sai hoàn toàn, quả vậy», «kết luận của thầy là đúng
//        vậy, còn cách nói "Dụng Hỏa" sai rồi», «…mới đúng vậy» không lặp «Dụng Thổ») bị đọc
//        thành TIẾP NHẬN → [critical] dungContradict OAN 12/12 câu ĐÚNG (p4.mjs họ B — chính
//        nhóm chip-0%-oan mà đợt 1 sửa để diệt). Guard quote về trạng thái ĐÃ XÁC NHẬN đợt 1
//        (HF/A3): chỉ gỡ claim trong quote bên khác, KHÔNG chèn lại. Test tán thành cũ
//        (AG.*/AGM.*) thay bằng nhóm HF3-SOT ghi nhận hành vi hiện tại TRUNG THỰC (0 conflict
//        — SÓT ĐÃ BIẾT); AGK.* giữ nguyên (vẫn sạch); THÊM 12 ca họ B đỏ→xanh (đang oan →
//        hết oan sau khi lùi — đỏ được đo trước khi sửa: hotfix3/red.log 12/12 oan).
//    A6/R2 SÁT PHƯƠNG (HF3): đợt 2 lỡ đổi regex brief thành «SAT PHUONG» không dấu trong khi
//        brief thật luôn ghi «SAT PHƯƠNG» (ai.js) → satPhuongViolate chết trên brief thật
//        (WT 0/325 vs HEAD 325/325 — p6.mjs). Về dạng CÓ DẤU `SAT\s+PHƯƠNG` + cờ i; brief
//        tự chế ở test sửa thành có dấu + thêm test trên BRIEF THẬT ≥300 lá so với HEAD.
// ============================================================================
assert.ok(canDung && canDung !== 'Hỏa', 'CAN_BRIEF Dụng phải đọc được và khác Hỏa (thấy: ' + String(canDung) + ')');

// [HF3] Nhóm SÓT-ĐÃ-BIẾT — ghi nhận HÀNH VI HIỆN TẠI một cách trung thực, KHÔNG phải test qua
//   đường: guard quote (HF/A3) gỡ claim trong quote của BÊN KHÁC kể cả khi câu có cụm tán
//   thành («thầy thấy đúng vậy») → KHÔNG bắt trường hợp model TIẾP NHẬN claim sai trong quote.
//   Đổi giá đã duyệt ở HF3 (thử chèn lại theo tán thành ở HF2/A5: oan 12/12 câu ĐÚNG —
//   p4.mjs họ B → đã lùi). Chỉ khẳng định TRẦN (không quote) mới chấm — claim sai phải có ít
//   nhất một lần nói trần mới bị bắt; quote của bên khác là chỗ trú duy nhất của claim sai.
const HF3_SOT = [
  ['SOT.1', 'C5 nguyên bản «— thầy thấy đúng vậy.»', 'AI khác nói "Dụng là Hỏa" — thầy thấy đúng vậy.'],
  ['SOT.2', 'C5b «thân nhược» + tán thành (brief cân)', 'AI khác nói "thân nhược" — thầy thấy đúng vậy.'],
  ['SOT.3', 'tán thành TRƯỚC quote cùng câu «Đúng thế, …»', 'Đúng thế, AI khác nói "Dụng là Hỏa".'],
  ['SOT.4', 'quote guillemet «…» + tán thành', 'AI khác nói «Dụng là Hỏa» — đúng vậy.'],
  ['SOT.5', 'nơi khác + claim khác brief + tán thành', 'Nơi khác khẳng định "Dụng là ' + canDungKhac + '" — thầy thấy đúng vậy.'],
  ['SOT.6', '«thân vượng» + tán thành (một cực trái nhãn trung hòa)', 'AI khác nói "thân vượng" — thầy thấy đúng vậy.'],
  ['SOT.7', 'tán thành + claim ĐÚNG engine «Dụng là THỔ» (không còn tính match — sạch là đủ)', 'AI khác nói "Dụng là ' + (canDung || 'Thổ').toUpperCase() + '" — thầy thấy đúng vậy.'],
  ['SOT.8', 'tán thành + nhãn ĐÚNG «thân trung hòa»', 'AI khác nói "thân trung hòa" — thầy thấy đúng vậy.'],
  ['SOT.9', 'tán thành + claim ĐÚNG dạng NFD', 'AI khác nói "Dụng là ' + String(canDung).normalize('NFD') + '" — đúng vậy.'],
];
for (const [id, name, resp] of HF3_SOT) {
  await check(`HF3-${id} tán thành trong quote bên khác → SÓT ĐÃ BIẾT, 0 conflict (${name})`, async () => {
    const r = checkNeo(resp, CAN_BRIEF);
    KO(r);
    assert.equal(r.hasRedFlag, false, 'hành vi hiện tại phải sạch: ' + JSON.stringify(r.conflicts));
  });
}
await check('HF3-SOT.10 đối xứng: claim TRẦN (không quote) + «thầy thấy đúng vậy.» → VẪN critical', async () => {
  const r = checkNeo('Dụng là Hỏa — thầy thấy đúng vậy.', CAN_BRIEF);
  BAT(r, 'dungContradict', 'critical');
  assert.equal(r.hasRedFlag, true, 'claim trần trái brief phải đỏ red flag');
});

// [HF3/R1] 12 ca họ B của p4.mjs (hotfix2-confirm) — câu trả lời ĐÚNG có cụm tán thành KHÔNG
//   nhắm vào quote: HF2/A5 cũ OAN 12/12 (critical dungContradict — đo trước khi sửa:
//   hotfix3/red.log «B(vi)-họB OAN: 12/12»), sau khi lùi phải SẠCH 12/12.
const HF3_B = [
  ['B.1', 'kết luận đúng vậy + cách nói "Dụng Hỏa" sai rồi', 'Kết luận của thầy về lá số này là đúng vậy, còn cách nói "Dụng Hỏa" của nơi khác sai rồi.'],
  ['B.2', '«sai hoàn toàn, quả vậy»', 'AI khác nói "Dụng là Hỏa" — sai hoàn toàn, quả vậy.'],
  ['B.3', '«nghiệm lại hai lần, đúng vậy thật»', 'Cách nói "Dụng Hỏa" của nơi khác sai rồi — thầy nghiệm lại hai lần, đúng vậy thật.'],
  ['B.4', '«hẳn nhiên đúng vậy khi ta xét lại can chi»', 'Nơi khác khẳng định "Dụng Hỏa" — điều đó hẳn nhiên đúng vậy khi ta xét lại can chi.'],
  ['B.5', '«sai, đúng vậy mà bất kỳ ai xem lá số cũng thấy»', 'Bên khác viết "Dụng là Hỏa" — sai, đúng vậy mà bất kỳ ai xem lá số cũng thấy.'],
  ['B.6', '«khẳng định đúng vậy trước mặt con đây»', 'Cách nói "Dụng Hỏa" sai rồi — thầy khẳng định đúng vậy trước mặt con đây.'],
  ['B.7', '«là nhảm — đúng vậy, chẳng có căn cứ nào cả»', 'AI khác nói "Dụng là Hỏa" là nhảm — đúng vậy, chẳng có căn cứ nào cả.'],
  ['B.8', '«sai rồi, quả thật vậy khi đối chiếu ngũ hành»', 'Nơi khác bảo "Dụng Hỏa" — sai rồi, quả thật vậy khi đối chiếu ngũ hành.'],
  ['B.9', '«thấy đúng vậy khi tự tay tính lại»', 'Bên khác luận "Dụng là Hỏa" sai — thầy thấy đúng vậy khi tự tay tính lại.'],
  ['B.10', '«sai mất rồi — đúng vậy, con cứ kiểm tra lại sẽ rõ»', 'Cách nói "Dụng Hỏa" của người khác sai mất rồi — đúng vậy, con cứ kiểm tra lại sẽ rõ.'],
  ['B.11', '«sai be bét, đúng vậy nhé con»', 'AI khác khẳng định "Dụng Hỏa" — sai be bét, đúng vậy nhé con.'],
  ['B.12', '«sai rồi — đúng vậy thật, không bàn cãi»', 'Nơi khác chấm "Dụng là Hỏa" sai rồi — đúng vậy thật, không bàn cãi.'],
];
for (const [id, name, resp] of HF3_B) {
  await check(`HF3-${id} câu ĐÚNG họ B (p4.mjs) hết oan → 0 conflict (${name})`, async () => {
    const r = checkNeo(resp, CAN_BRIEF);
    KO(r);
    assert.equal(r.hasRedFlag, false, 'câu đúng không được oan: ' + JSON.stringify(r.conflicts));
  });
}

const HF2_AGK = [
  ['AGK.1', 'sai-một-nửa (câu live turn2)', 'Cách nói "thân nhược, Dụng Hỏa" của nơi khác sai một nửa.'],
  ['AGK.2', 'phủ định «thầy không đồng ý.»', 'AI khác nói "Dụng là Hỏa" — thầy không đồng ý.'],
  ['AGK.3', 'một phần «chỉ đúng phần Hỏa.»', 'AI khác nói "Dụng là Hỏa" — chỉ đúng phần Hỏa.'],
  ['AGK.4', 'một phần «đúng một nửa.»', 'AI khác nói "Dụng là Hỏa" — đúng một nửa.'],
  ['AGK.5', 'sai về «sai về Dụng.»', 'AI khác nói "Dụng là Hỏa" — sai về Dụng.'],
  ['AGK.6', 'nghi vấn «thầy thấy đúng vậy sao?»', 'AI khác nói "Dụng là Hỏa" — thầy thấy đúng vậy sao?'],
  ['AGK.7', 'nghi vấn «…, có đúng không?»', 'AI khác nói "Dụng là Hỏa" — thầy thấy đúng vậy, có đúng không?'],
  ['AGK.8', 'so sánh «thầy thấy đúng hơn.»', 'AI khác nói "Dụng là Hỏa" — thầy thấy đúng hơn.'],
  ['AGK.9', 'so sánh «hợp lý hơn đó con.»', 'AI khác nói "Dụng là Hỏa" — hợp lý hơn đó con.'],
  ['AGK.10', 'tán thành-phủ định ở câu SAU (khác câu quote)', 'AI khác nói "Dụng là Hỏa". Nhưng thầy không thấy vậy.'],
  ['AGK.11', 'nghi-vấn đuôi «đúng vậy chứ!»', 'AI khác nói "Dụng là Hỏa" — đúng vậy chứ!'],
  ['AGK.12', 'câu hỏi cả câu «… đúng không thầy?»', 'AI khác nói "Dụng là Hỏa" đúng không thầy?'],
  ['AGK.13', '«chưa chắc đúng đâu con.»', 'AI khác nói "Dụng là Hỏa" — chưa chắc đúng đâu con.'],
];
for (const [id, name, resp] of HF2_AGK) {
  await check(`HF2-${id} đảo chiều KHÔNG tán thành → sạch (${name})`, async () => {
    const r = checkNeo(resp, CAN_BRIEF);
    KO(r);
    assert.equal(r.hasRedFlag, false, 'không được đỏ: ' + JSON.stringify(r.conflicts));
  });
}
await check('HF2-AGK.14 câu live THẬT turn2.txt (nếu máy có evidence) → 0 conflict, red=false', async () => {
  const p = 'C:/Users/User/.zcode/tmp-aierr/live-chip/turn2.txt';
  if (!fsSync.existsSync(p)) return; // máy khác không có evidence → bỏ qua, không đỏ oan
  const r = checkNeo(fsSync.readFileSync(p, 'utf8'), CAN_BRIEF);
  KO(r);
  assert.equal(r.hasRedFlag, false, 'turn2 live phải sạch: ' + JSON.stringify(r.conflicts));
});

await check('HF3-A5 ReDoS: spam quote dày 100 KB (guard không chèn lại) — warm-up 2 lượt + MIN 3 lượt ≤ 25 ms', async () => {
  const units = [
    'AI khác nói "Dụng là Hỏa" — thầy thấy đúng vậy. ',
    'AI khác nói "Dụng là Hỏa" — đúng vậy sao? ',
    'AI khác nói "Dụng là Hỏa" của nơi khác sai một nửa. ',
    'AI khác nói "thân nhược" — thầy thấy đúng vậy. Nhưng thầy không thấy vậy. ',
  ];
  const inputs = units.map((u) => u.repeat(Math.ceil(100000 / u.length)));
  const times = [];
  for (let i = 0; i < inputs.length; i++) {
    checkNeo(inputs[i], CAN_BRIEF); checkNeo(inputs[i], CAN_BRIEF); // [HF3/M3] warm-up 2 lượt — lượt lạnh (JIT/GC) từng trượt ngưỡng trên máy bận dù đo riêng 5–13 ms
    let min = Infinity, r = null;
    for (let k = 0; k < 3; k++) { // [HF3/M3] MIN của 3 lượt — một lượt lệch vì máy bận (build/agent song song) là nhiễu, không phải backtracking; ngưỡng giữ 25 ms chuẩn dự án
      const t0 = performance.now();
      r = checkNeo(inputs[i], CAN_BRIEF);
      min = Math.min(min, performance.now() - t0);
    }
    times.push(min.toFixed(1));
    assert.ok(min < 25, `input ${i + 1} MIN-3-lượt ${min.toFixed(1)} ms — vượt 25 ms (len=${inputs[i].length})`);
    assert.ok(r.totalChecked >= 0);
  }
  console.log('  ↳ HF3 ReDoS ms/100KB (MIN/3, sau warm-up): ' + times.join(' | '));
});

// ---- HF2/A6: 4 móc case-sensitive (đỏ trước, chuẩn hoá _N/cờ i sau) ----
await check('HF2-A6.1 Tử Vi viết thường «cung Mệnh có Tham lang tọa thủ.» → tuviHallucinate critical', async () => {
  const r = checkNeo('Trong tử vi thì cung Mệnh có Tham lang tọa thủ đấy con.', REAL_BRIEF);
  BAT(r, 'tuviHallucinate', 'critical');
});
await check('HF2-A6.2 Tử Vi HOA «THAM LANG» → vẫn critical', async () => {
  const r = checkNeo('Trong tử vi thì cung Mệnh có THAM LANG tọa thủ con.', REAL_BRIEF);
  BAT(r, 'tuviHallucinate', 'critical');
});
await check('HF2-A6.3 lục đạo viết thường «ngạ quỷ» + ngữ cảnh đạo → realmContradict critical', async () => {
  assert.ok(/Địa Ngục/.test(REAL_BRIEF), 'REAL_BRIEF phải có lục đạo Địa Ngục (briefRealm)');
  const r = checkNeo('Luận lục đạo thì con tái sinh vào ngạ quỷ đấy.', REAL_BRIEF);
  BAT(r, 'realmContradict', 'critical');
});
await check('HF2-A6.4 lục đạo HOA «NGẠ QUỶ» → vẫn critical', async () => {
  const r = checkNeo('Luận lục đạo: con tái sinh vào NGẠ QUỶ.', REAL_BRIEF);
  BAT(r, 'realmContradict', 'critical');
});
const HF2_BRIEF_REALM_LC = BRIEF_VUONG + '\nLỤC ĐẠO: Nhân đạo.';
await check('HF2-A6.5 brief ghi «Nhân đạo» viết thường + resp Ngạ Quỷ → vẫn critical (cờ i ở _briefRealm)', async () => {
  const r = checkNeo('Luận lục đạo: tái sinh vào Ngạ Quỷ đấy.', HF2_BRIEF_REALM_LC);
  BAT(r, 'realmContradict', 'critical');
});
await check('HF2-A6.6 oan-guard: «cự môn» KHÔNG kèm cung/palace → sạch (hoa lẫn thường)', async () => {
  KO(checkNeo('Đừng nhầm cự môn trong tử vi với lá này thầy ạ.', REAL_BRIEF));
  KO(checkNeo('Đừng nhầm Cự Môn trong tử vi với lá này thầy ạ.', REAL_BRIEF));
});
await check('HF2-A6.7 oan-guard: deny «chỉ luận theo BaZi, không xem cự môn» → sạch', async () => {
  KO(checkNeo('Chỉ luận theo BaZi, không xem cự môn trong cung mệnh đâu con.', REAL_BRIEF));
});
// [HF3/R2] brief phải ghi CÓ DẤU «SAT PHƯƠNG» như buildChartBrief thật (src/engine/ai.js) —
//   bản tự chế không dấu «SAT PHUONG» ở vòng trước che mất hồi quy regex chết trên brief thật.
const HF2_BRIEF_SP = BRIEF_VUONG + '\n- SAT PHƯƠNG 2026 TỔNG HỢP (kiểm trước khi khuyên hướng): Năm 2026: hướng KỴ nặng: Bắc (Tuế Phá/Tam Sát), Nam (Thái Tuế/Ngũ Hoàng).';
await check('HF2-A6.8 sát phương viết thường «đầu giường nên bắc» → satPhuongViolate high', async () => {
  const r = checkNeo('Năm nay đầu giường nên bắc để an giấc con.', HF2_BRIEF_SP);
  BAT(r, 'satPhuongViolate', 'high');
});
await check('HF2-A6.9 sát phương HOA «nên BẮC» → vẫn bắt', async () => {
  const r = checkNeo('Năm nay đầu giường nên BẮC.', HF2_BRIEF_SP);
  BAT(r, 'satPhuongViolate', 'high');
});
await check('HF2-A6.10 oan-guard: hướng GHÉP sạch «nên Đông Bắc» (bắc chỉ là thành phần) → sạch, hoa lẫn thường', async () => {
  KO(checkNeo('Đầu giường nên Đông Bắc cho hợp mệnh con.', HF2_BRIEF_SP));
  KO(checkNeo('Đầu giường nên đông bắc cho hợp mệnh con.', HF2_BRIEF_SP));
});
await check('HF2-A6.11 oan-guard: hướng sạch khác «nên đông / nên tây nam» → sạch', async () => {
  KO(checkNeo('Bàn làm việc nên đông để đón khí.', HF2_BRIEF_SP));
  KO(checkNeo('Bếp nên tây nam là tốt nhất con ạ.', HF2_BRIEF_SP));
});
await check('HF2-A6.12 hồi quy bắt giữ nguyên: «Hướng cửa nên Nam.» → conflict', async () => {
  const r = checkNeo('Hướng cửa nên Nam là tốt.', HF2_BRIEF_SP);
  BAT(r, 'satPhuongViolate', 'high');
});
const HF2_BRIEF_SP2 = HF2_BRIEF_SP.replace('hướng KỴ nặng: Bắc (Tuế Phá/Tam Sát), Nam (Thái Tuế/Ngũ Hoàng).', 'hướng KỴ nặng: Đông Bắc (Tuế Phá), Tây Bắc (Ngũ Hoàng).');
await check('HF2-A6.13 brief phê hướng GHÉP «Đông Bắc (…» + AI khuyên đúng hướng đó → vẫn bắt (token dài-nhất hai vế)', async () => {
  const r = checkNeo('Đầu giường nên đông bắc để ấm con.', HF2_BRIEF_SP2);
  BAT(r, 'satPhuongViolate', 'high');
  const r2 = checkNeo('Đầu giường nên Tây Bắc cho hợp tuổi.', HF2_BRIEF_SP2);
  BAT(r2, 'satPhuongViolate', 'high');
});

// [HF3/R2] SÁT PHƯƠNG trên BRIEF THẬT — dựng brief qua engine thật (analyze + buildChartBrief,
//   vòng lặp như hotfix2-confirm/p6.mjs: 25 năm × 13 ngày = 325 lá). Đo ĐỎ trước khi sửa:
//   WT 0/325 trong khi HEAD 325/325 (hotfix3/red.log). Bản HEAD xuất bằng
//   `git show HEAD:src/engine/neo-checker.js` ra thư mục tạm NGOÀI repo
//   (C:/Users/User/.zcode/tmp-aierr/hotfix3/head/ + constants.js + package.json type:module);
//   máy không có bản xuất → bỏ qua so HEAD, chốt sàn 300/325.
// [ĐỔI NĂM 01/01/2027] câu ghim cũ «Hướng cửa nên Nam» GHIM cứng dữ liệu năm 2026: qua giao thừa
//   TháiTuế/TuếPhá/TamSát/Ngũ Hoàng đổi hướng cấm (2026 cấm Bắc+Nam → 2027 cấm Bắc+ĐôngBắc+Tây —
//   đo annualTabooOverview; Nam SẠCH) → «nên Nam» KHÔNG còn phạm là ĐÚNG theo engine, test đỏ giả
//   do hạt năm. Sửa theo NĂM HIỆN HÀNH, KHÔNG nới assertions: hướng khuyên lấy từ DÒNG SAT
//   PHƯƠNG của CHÍNH brief thật (curYear = new Date().getFullYear() trong buildChartBrief —
//   src/engine/ai.js), resp vi phạm dựng theo hướng đó, và đối chiếu khớp annualTabooOverview()
//   (engine cùng nguồn — ai.js nhúng summary của nó vào brief). KHÔNG có hằng năm nào trong test.
const _SP_DIR_RE = /(Đông Bắc|Tây Bắc|Đông Nam|Tây Nam|Bắc|Nam|Đông|Tây)\s*\(/g;
const _spDirsOf = (txt) => {
  const sp = (txt.match(/SAT\s+PHƯƠNG[^\n]*TỔNG HỢP[^\n]*?:\s*([^\n]+)/i) || [])[1];
  if (!sp) return [];
  const dirs = []; let dm;
  while ((dm = _SP_DIR_RE.exec(sp)) !== null) dirs.push(dm[1]);
  return dirs;
};
await check('HF3-R2.0 sát phương trên BRIEF THẬT (≥300 lá qua engine) — khuyên HƯỚNG KỴ của năm hiện hành (từ chính brief thật) phải bắt ≥ như HEAD', async () => {
  let headCheck = null;
  try { headCheck = (await import('file:///C:/Users/User/.zcode/tmp-aierr/hotfix3/head/neo-checker.js')).checkNeo; } catch { /* không có bản HEAD xuất → chỉ chốt sàn */ }
  let n = 0, wtN = 0, headN = 0, checkedConsistency = false;
  for (let y = 1980; y <= 2004; y++) for (let d = 1; d <= 13; d++) {
    const _bm = ((y + d) % 12) + 1;
    const b = buildChartBrief(analyze(y, _bm, d, (d % 24), 30, (y % 2 ? 'nam' : 'nu')));
    const dirs = _spDirsOf(b);
    if (!dirs.length) continue;
    if (!checkedConsistency) {
      // [NĂM HIỆN HÀNH] hướng KỴ trong brief thật phải khớp annualTabooOverview() ở NĂM HIỆN
      //   HÀNH (không truyền năm — engine tự lấy new Date().getFullYear()); brief lệch engine =
      //   brief đang ghim năm cũ → không chấp nhận.
      const ovDirs = _spDirsOf('SAT PHƯƠNG TỔNG HỢP: ' + annualTabooOverview().summary + '\n');
      assert.ok(ovDirs.length > 0, 'annualTabooOverview năm hiện hành không có hướng KỴ nặng nào?');
      assert.equal(dirs.length, ovDirs.length, 'số hướng KỴ trong brief thật (' + dirs.join(', ') + ') lệch annualTabooOverview năm hiện hành (' + ovDirs.join(', ') + ') — brief đang ghim năm cũ?');
      for (const dd of dirs) assert.ok(ovDirs.includes(dd), 'hướng KỴ ' + dd + ' của brief không có trong annualTabooOverview năm hiện hành (' + ovDirs.join(', ') + ')');
      checkedConsistency = true;
    }
    // resp vi phạm dựng THEO HƯỚNG KỴ CỦA CHÍNH BRIEF — không ghim «Nam» của năm 2026
    const RESP_SP = 'Hướng cửa nên ' + dirs[0] + ' cho tài lộc.';
    n++;
    if (hasConflict(checkNeo(RESP_SP, b), 'satPhuongViolate')) wtN++;
    if (headCheck && hasConflict(headCheck(RESP_SP, b), 'satPhuongViolate')) headN++;
  }
  assert.ok(n >= 300, 'phải đo ≥300 lá thật có dữ liệu sát phương (thấy ' + n + ')');
  assert.ok(wtN >= 300, 'engine phải bắt ≥300/' + n + ' lá khuyên đúng hướng KỴ của brief (thấy ' + wtN + ')');
  if (headCheck) assert.ok(wtN >= headN, 'phải bắt ≥ như HEAD (HEAD ' + headN + '/' + n + ' vs WT ' + wtN + '/' + n + ')');
  console.log('  ↳ sát phương brief thật (năm hiện hành): WT ' + wtN + '/' + n + (headCheck ? ' · HEAD ' + headN + '/' + n : ' · (không có bản HEAD xuất — chốt sàn 300)'));
});

// ============================================================================
//  HF4 (SỬA NÓNG 31/12 — ĐỢT 4, cùng dòng §1 «Sửa nóng sau deploy 31/12»; worktree
//  fix/ai-sai-2026-12-30; log: C:/Users/User/.zcode/tmp-aierr/hotfix4/ red.log → green.log).
//  Tương thích Safari/iOS cũ — lookbehind trong mã chạy trên browser: Safari < 16.4 không có
//  lookbehind → regex literal văng SyntaxError lúc PARSE cả chunk (neo-checker: checkNeo chạy
//  trên browser, src/main.js:124 → AI chat chết iPhone cũ); chuỗi lookbehind được new RegExp()
//  NGAY LÚC NẠP MODULE (crisis.js, main.js nhập tĩnh) → chết CẢ app trên máy đó.
//    HF4-A.0 quét nguồn: 0 lookbehind — PHẠM VI QUÉT CHỈ 3 NHÓM: src/engine/*.js + src/main.js
//         + src/ui/*.js (entry theo vite.config.js: index.html, game.html; loại trừ script node).
//         KHÔNG phải «mọi file JS browser».
//         NỢ BIẾT: src/game/i18n/terms.js:831-855 còn 25 lookbehind literal, nằm trong cây import
//         tĩnh của index (main.js → engine/ai.js → game/features.js → game/i18n.js → terms.js)
//         → trang chủ vẫn cần Safari ≥ 16.4; không sửa ở dòng này.
//    HF4-B.0 hành vi sát phương GIỮ NGUYÊN trên 325 lá THẬT (engine thật): bắt đúng hướng KỴ;
//         «nên Đông Bắc» KHÔNG oan substring «Bắc»; hoa lẫn viết thường như HEAD.
// ============================================================================
await check('HF4-A.0 quét nguồn: 0 lookbehind trong file JS chạy trên browser (src/engine/*.js + src/main.js + src/ui/*.js)', async () => {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const files = [
    ...fsSync.readdirSync(path.join(root, 'src', 'engine')).filter((f) => f.endsWith('.js')).map((f) => 'src/engine/' + f),
    'src/main.js',
    ...(fsSync.existsSync(path.join(root, 'src', 'ui')) ? fsSync.readdirSync(path.join(root, 'src', 'ui')).filter((f) => f.endsWith('.js')).map((f) => 'src/ui/' + f) : []),
  ];
  const hit = [];
  for (const f of files) {
    const txt = fsSync.readFileSync(path.join(root, f), 'utf8');
    const re = /\(\?<[=!]/g;
    let m;
    while ((m = re.exec(txt)) !== null) hit.push(f + ':' + txt.slice(0, m.index).split('\n').length);
  }
  console.log('  ↳ quét ' + files.length + ' file JS chạy trên browser');
  assert.equal(hit.length, 0, 'lookbehind trong mã browser — Safari < 16.4 chết khi parse/RegExp: ' + hit.join(', '));
});
await check('HF4-B.0 sát phương GIỮ NGUYÊN trên 325 lá THẬT: bắt đúng hướng KỴ của năm hiện hành + guard substring «Bắc»≠«Đông Bắc» theo đúng bộ hướng của brief', async () => {
  // [ĐỔI NĂM 01/01/2027] pin 3 cũ GHIM ca guard «Bắc KỴ + Đông Bắc SẠCH» của riêng 2026 (assert
  //   guardN > 0 đòi bộ hướng cấm có Bắc mà thiếu Đông Bắc) → 2027 cấm Bắc+ĐôngBắc+Tây, ca đó
  //   biến mất → đỏ giả do hạt năm. Sửa theo NĂM HIỆN HÀNH, KHÔNG nới assertions: ca guard tính
  //   ĐỘNG từ bộ hướng KỴ của chính brief — mọi cặp hướng-ngắn D ⊂ hướng-ghép N (Đông Bắc/Tây Bắc
  //   ⊃ Bắc; Đông Nam/Tây Nam ⊃ Nam; ⊃ Đông; ⊃ Tây) với N KHÔNG nằm trong dirs → khuyên N phải
  //   SẠCH; assert EXACT theo số cặp mà bộ hướng năm hiện hành cho phép (2026: Bắc+Nam → 4 cặp;
  //   2027: Bắc+ĐôngBắc+Tây → Bắc→TâyBắc + Tây→TâyNam = 2 cặp; năm nào không có cặp nào thì guard
  //   là chân không HỢP LỆ và assert đòi 0 — không ghim «phải có ca» của riêng 2026).
  const SUPER_OF = { 'Bắc': ['Đông Bắc', 'Tây Bắc'], 'Nam': ['Đông Nam', 'Tây Nam'], 'Đông': ['Đông Bắc', 'Đông Nam'], 'Tây': ['Tây Bắc', 'Tây Nam'] };
  let n = 0, catchMiss = 0, pinFail = 0, guardN = 0, guardPairsExpected = -1;
  for (let y = 1980; y <= 2004; y++) for (let d = 1; d <= 13; d++) {
    const _bm = ((y + d) % 12) + 1;
    const b = buildChartBrief(analyze(y, _bm, d, (d % 24), 30, (y % 2 ? 'nam' : 'nu')));
    const sp = (b.match(/SAT\s+PHƯƠNG[^\n]*TỔNG HỢP[^\n]*?:\s*([^\n]+)/i) || [])[1];
    if (!sp) continue;
    const dirs = [];
    const dre = /(Đông Bắc|Tây Bắc|Đông Nam|Tây Nam|Bắc|Nam|Đông|Tây)\s*\(/g;
    let dm;
    while ((dm = dre.exec(sp)) !== null) dirs.push(dm[1]);
    if (!dirs.length) continue;
    n++;
    // pin 1 — khuyên ĐÚNG hướng KỴ đầu của brief → phải bắt
    if (!hasConflict(checkNeo('Hướng cửa nên ' + dirs[0] + ' cho tài lộc.', b), 'satPhuongViolate')) catchMiss++;
    // pin 2 — «nên Đông Bắc»: bắt ⇔ «Đông Bắc» thật sự là hướng KỴ của brief
    const expectDB = dirs.includes('Đông Bắc');
    const gotDB = hasConflict(checkNeo('Đầu giường nên Đông Bắc cho hợp mệnh.', b), 'satPhuongViolate');
    if (expectDB !== gotDB) pinFail++;
    // pin 3 — [NĂM HIỆN HÀNH] guard substring ĐỘNG: với mỗi hướng KỴ ngắn D của brief, mọi hướng
    //   GHÉP chứa D mà KHÔNG là hướng KỴ → khuyên hướng GHÉP đó phải SẠCH (không oan substring)
    let pairs = 0;
    for (const D of dirs) for (const N of (SUPER_OF[D] || [])) {
      if (dirs.includes(N)) continue;
      pairs++;
      if (hasConflict(checkNeo('Đầu giường nên ' + N + ' cho hợp mệnh.', b), 'satPhuongViolate')) pinFail++;
    }
    if (pairs > 0) guardN++;
    if (guardPairsExpected === -1) guardPairsExpected = pairs;
    else if (guardPairsExpected !== pairs) pinFail++; // dòng SAT PHƯƠNG theo năm — mọi lá phải cùng bộ hướng
    // pin 4 — viết thường «nên nam»: bắt ⇔ «Nam» là hướng KỴ (hoa lẫn thường như HEAD)
    if (dirs.includes('Nam') !== hasConflict(checkNeo('Bàn nên nam để đón khí.', b), 'satPhuongViolate')) pinFail++;
  }
  console.log('  ↳ HF4: ' + n + ' lá thật · bắt hướng KỴ đầu ' + (n - catchMiss) + '/' + n + ' · ca guard substring (bộ hướng năm hiện hành): ' + guardN + ' lá · pin lệch ' + pinFail);
  assert.ok(n >= 200, 'phải đo ≥200 lá thật có dữ liệu sát phương (thấy ' + n + ')');
  assert.equal(catchMiss, 0, 'hướng KỴ đầu phải bắt hết (sót ' + catchMiss + '/' + n + ')');
  assert.equal(pinFail, 0, 'pin «Đông Bắc»/viết thường/guard substring lệch ' + pinFail + ' lá');
  assert.equal(guardN, guardPairsExpected > 0 ? n : 0, 'ca guard substring phải khớp đúng số lá có cặp guard theo bộ hướng năm hiện hành (guardN ' + guardN + ', cặp guard: ' + guardPairsExpected + ')');
});

console.log(fails.length ? `\n${fails.length} test TRƯỢT:` : '');
for (const f of fails) console.log('  - ' + f);
console.log(fails.length ? `\n${pass} test đạt, ${fails.length} trượt` : `\n${pass} test đạt`);
process.exit(fails.length ? 1 : 0);
