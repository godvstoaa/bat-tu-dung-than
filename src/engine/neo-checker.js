// [NEO-CHECKER v1] Đo tính chính xác NEO-DATA của câu trả lời AI vs brief.
//   Mô tả: dịch học khó verify "luận đúng/sai", nhưng NEO-DATA (tứ trụ, ngũ hành %,
//   thập thần, vượng suy, đại vận, sát phương...) tính bằng thuật toán → verify được.
//   Hàm này extract neo tokens từ response AI, so sánh vs brief → score + conflicts.
//
//   Score = matches / (matches + conflicts) × 100. Cao hơn = AI neo data đúng càng nhiều.
//   Conflicts = red flags nặng: bịa Tử Vi, nói vượng khi brief ghi nhược, lục đạo sai...
//
//   KHÔNG đo "luận đúng" (vd "năm 2028 giàu" — chỉ verify khi sự kiện xảy ra).
//   CHỈ đo: AI có đứng trên DATA ĐÚNG không.
// [RESTORE 2026-08-18] file bị mất khi process song song prune artifacts — viết lại nguyên bản.
// [WP2 2026-12-30] sửa 4 lỗi đo trên bản ghi 28/12 (test: scripts/test-ai-neo-checker.mjs):
//   (1) bắt oan AI trích ĐIỀU KIỆN công thức («phép dọa dành cho thân nhược…») → strip trích dẫn
//       + guard phủ định/điều kiện/tiền điều kiện/câu AI tự sửa trước khi dò conflict;
//   (2) nhánh else-if làm mất match khi câu nói CẢ vượng lẫn nhược → both-appear tính match cho
//       vế khớp brief, chỉ conflict khi vế trái brief đứng trần;
//   (3) pattern mở subject (thân|nhật chủ|mệnh) — «Nhật chủ vượng đủ nhậm quan» trước đây trốn;
//   (4) can-chi khớp thêm TÊN VIỆT («Mậu Ngọ») từ bảng GAN/ZHI sẵn có + flag trụ sai (canChiWrong)
//       + flag lật Dụng thần (dungContradict). Shape đầu ra giữ nguyên (admin tương thích ngược).
// [WP2-R2 2026-12-30] theo kính soát ngược (1 high + 6 med + 2 low): bỏ strip-quote → guard phạm vi
//   câu; điều kiện «nếu…,»; tự-sửa chỉ strip phần thừa nhận; em dash vào lớp dừng; vế trần trái
//   brief luôn conflict (không both-appear miễn); dungContradict không oan động từ thường; can-chi
//   chỉ đối chiếu 4 trụ thật của brief + dò cặp Hán + yearCtx hẹp + không phân biệt hoa/thường.
// [G3a 2026-12-31] mở lại từ ĐÓNG BĂNG để sửa HẸP 6 giới hạn (kính Z, mỗi sửa hẹp điều kiện,
//   không nới; test đỏ→xanh: scripts/test-ai-neo-checker.mjs mục 3a): (A1) flip Dụng neo chủ ngữ
//   tự-xưng đứng trước phủ định — hết oan «Tài của con không phải Kim, mà là Thủy»; (A2) mở flip
//   «không (phải)? (là|hành|nằm ở)? WX mà (lại là|là)? WX» dò bản THÔ — hết sót «Dụng thần của
//   con không phải là Kim, mà là Mộc»; (A3) meta-sign chỉ tính CÙNG MỆNH ĐỂ (kẹp cửa sổ ±30 cả
//   hai phía) — «thân nhược rõ rồi, không cần bàn cãi» là critical; (A4) miễn năm/vận theo CẶP
//   (ngữ cảnh trái ≤12 ký tự cùng mệnh đề khớp năm|vận|lưu niên), bỏ miễn theo CÂU — «gặp năm
//   Giáp Thìn» hết oan mà «Trụ ngày …» giữa câu có năm vẫn soi; (A5) negFlip đòi keyword
//   vượng/nhược trong đuôi bị phủ định + chủ ngữ trong ≤31 ký tự trái cắt mệnh đề — hết oan
//   «lo thân mình yếu, không hề dám»; (A6) filler «của …» của dungRe đổi whitelist tự-xưng
//   (_DUNG_OWNER_SRC) — «Dụng của mẹ con / của anh / của lá số khác» hết asserted oan.
// [G3X 2026-12-31] siết tiếp 3 hồi quy do chính kính 3a đẻ ra (test: scripts/test-ai-neo-checker.mjs
//   mục 3X + T4 của scripts/test-ai-dayun-label.mjs; thước đo: ~/.zcode/tmp-aierr/g3x/): (B) miễn
//   năm/vận theo cặp thêm năm 4 CHỮ SỐ trần đứng trước cặp (\d{4}, ≤12 ký tự cùng mệnh đề — hết oan
//   «Riêng 2038 Mậu Ngọ trùng phục ngâm trụ Ngày» từng đỏ admin log cho câu ĐÚNG; T4 ev-1439 50→100,
//   pin giữ nguyên) và NGHỊCH LẠI siết: ngữ cảnh trái NGAY trước chữ «năm» là trụ|sinh|tuổi|mệnh|
//   ngày sinh (≤6 ký tự) → KHÔNG miễn cặp đó («Trụ năm Giáp Tý» / «sinh năm Mậu Dần» = trụ thật của
//   tứ trụ, bịa vẫn phải soi) + «sinh năm …» vào explicitPillarRe → critical; (C) CÂU kết thúc bằng
//   '?' (hoặc '!' nghi vấn đuôi «chứ/à/ư») KHÔNG phải khẳng định → tuyên bố vượng/nhược/Dụng trong
//   CẢ câu đó (mọi mệnh đề) chỉ là mention (low + note 'mention'), kể cả dấu hiệu meta nằm mệnh đề
//   khác — hết critical oan «Thân nhược — ý thầy là gì?»; câu KỂ có '?' ở câu SAU («Thân nhược rồi.
//   Cần gì bàn nữa?») vẫn critical. Cả 3 sửa đều SIẾT hoặc hồi quy, không đổi shape đầu ra.
// [HF 2026-12-31] SỬA NÓNG sau deploy 45ff1243 — neo-checker OAN trên câu trả lời ĐÚNG (lượt 2
//   live: model nói «Dụng chính là THỔ» + đá phản biện «AI khác nói thân nhược, Dụng Hỏa» mà chip
//   0% + critical; evidence offline-repro/offline-brief trong ~/.zcode/tmp-aierr/live-chip/, test
//   đỏ→xanh: scripts/test-ai-neo-checker.mjs mục HF + ~/.zcode/tmp-aierr/hotfix/): (A1) so
//   asserted/brief case-sensitive — «THỔ» ≠ «Thổ» → khai ĐÚNG viết hoa bị dính conflict thay vì
//   match → chuẩn hoá NFC + hoa/thường ở MỌI chỗ so (Dụng asserted/flip, % ngũ hành; nhập resp/
//   brief NFC một lần ở cửa checkNeo); (A2) dungRe thiếu «chính (là)» — «Dụng chính là THỔ» vô
//   hình → thêm nhóm verb, owner whitelist tự-xưng giữ nguyên (ngôi thứ ba vẫn sạch); (A3) guard
//   quote không phủ quy chiếu PHẢN BIỆN của BÊN KHÁC có quote bọc claim («AI khác nói "…"»,
//   «nơi khác», «bên khác», «cách nói "…"», «lời (của) … khác "…"») → thêm guard HẸP CHỈ khi có
//   cặp quote bọc claim — câu KHÔNG quote vẫn chấm điểm; quote của CHÍNH model («Thầy khẳng định
//   "…"») vẫn là khẳng định — sai engine vẫn phải bắt (nguyên tắc Phase 1); (A4) _briefVuongsuy
//   trả null với nhãn «trung hòa (cân bằng — Dụng theo cách cục)» (regex cũ không vượt '(') → mục
//   vượng/nhược bị bỏ qua hẳn — lấy nhãn ĐẦU trước '('; 'trung hòa' → 'cân'; khẳng định trần MỘT
//   CỰC (nhược/vượng) vs brief cân → vuongsuyContradict mức HIGH (không critical — TÓM TẮT MỆNH
//   của chính brief có thể ghi «Nhật Chủ … (vượng)», tránh oan chiều vượng; vào chip, không rung ⚠).
// [HF2 2026-12-31] ĐỢT 2 (dòng §1 «Sửa nóng sau deploy 31/12», kính hotfix2 — thước đo:
//   ~/.zcode/tmp-aierr/hotfix2/ red.log → green.log): (A6) 4 móc case-sensitive cùng họ HF/A1:
//   _briefRealm thêm cờ 'i' (brief «Nhân đạo» viết thường từng làm mục lục đạo bỏ qua hẳn);
//   resp.includes(star/r) Tử Vi + lục đạo so trên bản _N() (chiều dài/chỉ số giữ nguyên — resp
//   đã NFC); so hướng sát phương qua TOKEN dài-nhất-first hai vế («nên bắc/BẮC» hết sót; «nên
//   Đông Bắc» hết oan thành «Bắc» — substring cũ). Riêng A5 của đợt 2 ĐÃ LÙI ở đợt 3 (HF3).
// [HF3 2026-12-31] ĐỢT 3 (vòng sửa sau xác nhận hotfix2-confirm — thước đo:
//   ~/.zcode/tmp-aierr/hotfix3/ red.log → green.log): (R1) LÙI A5 đợt 2 (xoá _AGREE_RE/
//   _AGREE_BLOCK_RE + replacer chèn lại claim): cụm tán thành KHÔNG nhắm vào quote («sai hoàn
//   toàn, quả vậy», «kết luận của thầy là đúng vậy, còn cách nói "Dụng Hỏa" sai rồi», «…mới
//   đúng vậy» không lặp «Dụng Thổ») bị đọc thành TIẾP NHẬN claim → chèn lại → [critical]
//   dungContradict OAN 12/12 câu ĐÚNG (p4.mjs họ B — chính nhóm chip-0%-oan mà đợt 1 sửa để
//   diệt). Guard quote về trạng thái ĐÃ XÁC NHẬN của HF/A3: chỉ gỡ claim trong quote có quy
//   chiếu bên khác, KHÔNG chèn lại. Đổi giá đã duyệt: tán thành trong cùng câu («thấy đúng
//   vậy») không còn bắt — SÓT ĐÃ BIẾT, ghi «Chưa đạt» ở docs §10. (R2) VÁ A6 sát phương:
//   đợt 2 lỡ đổi regex brief thành «SAT PHUONG» không dấu trong khi brief thật luôn ghi có dấu
//   (ai.js) → satPhuongViolate 0/325 trên brief thật trong khi HEAD bắt 325/325 (p6.mjs) →
//   regex về dạng CÓ DẤU `SAT\s+PHƯƠNG` + cờ 'i', giữ token hướng dài-nhất-first.
import { GAN, ZHI } from './constants.js'; // [WP2] tái dùng bảng tên Hán-Việt sẵn có — KHÔNG lập bảng thứ hai

// [HF/A1] chuẩn hoá so sánh: NFC (AI có thể xuất tổ hợp) + hoa/thường — CHỈ dùng để SO, không
//   đổi dữ liệu hiển thị (said/token vẫn giữ nguyên văn người dùng viết).
const _N = (s) => String(s || '').normalize('NFC').toLowerCase();

// ---- pattern helpers ----
const _CAN = '[甲乙丙丁戊己庚辛壬癸]';
const _ZHI = '[子丑寅卯辰巳午未申酉戌亥]';
const _CAN_VI = 'Giap|At|Binh|Dinh|Mau|Ky|Canh|Tan|Nham|Quy';
const _ZHI_VI = 'Ty|Suu|Dan|Mao|Thin|Ty|Ngo|Mui|Than|Dau|Tuat|Hoi';
const _WX_VI = 'Mộc|Hỏa|Thổ|Kim|Thủy';

// [G3a/A1+A6 2026-12-31] whitelist CHỦ NGỮ TỰ-XƯNG dùng chung một nguồn: neo flip Dụng (A1/A2)
//   và filler «của …» của dungRe (A6). Giữ «mệnh» + đuôi «này» («của lá số này») để không mất
//   test hiện có (A06 «của mệnh», V4 «của lá số này») — vẫn hẹp hơn filler {0,12} cũ vốn ăn
//   cả ngôi thứ ba («Dụng của mẹ con / của anh / của lá số khác»).
const _DUNG_OWNER_SRC = 'của\\s+(?:con|tôi|mình|em|chủ|mệnh|lá\\s+số)(?:\\s+này)?';

// [WP2] tên Việt can/chi SINH TỪ bảng GAN/ZHI của constants.js (Giáp…Quý / Tý…Hợi) — một nguồn duy nhất.
//   [LOW-8] tra theo CHỮ THƯỜNG để «đinh mão» cũng khớp «Đinh Mão»; an toàn vì cặp phải là
//   can+chi LIỀN NHAU — «thân vượng» không tạo cặp giả («thân» là chi, phải có can đứng trước).
const _VI_GAN = {}; for (const [han, g] of Object.entries(GAN)) _VI_GAN[g.vi.toLowerCase()] = han;
const _VI_ZHI = {}; for (const [han, z] of Object.entries(ZHI)) _VI_ZHI[z.vi.toLowerCase()] = han;
const _VI_PAIR_SRC = '(' + Object.values(GAN).map((g) => g.vi).join('|') + ')\\s+(' + Object.values(ZHI).map((z) => z.vi).join('|') + ')';
const _viPairToHan = (canVi, zhiVi) => { const c = _VI_GAN[String(canVi).toLowerCase()]; const z = _VI_ZHI[String(zhiVi).toLowerCase()]; return (c && z) ? c + z : null; };
const _hanPairToVi = (pair) => (GAN[pair[0]] && ZHI[pair[1]]) ? GAN[pair[0]].vi + ' ' + ZHI[pair[1]].vi : null;

/** [WP2-R2/MED-3] BỎ hẳn cơ chế strip-quote: nó vừa BẮT OAN (quote 350-460 ký tự vượt cap không
 *  được gỡ → «thân nhược» trần trong quote bị coi là khẳng định) vừa SÓT (khẳng định sai nằm trong
 *  quote ngắn bị che mất). Thay bằng GUARD CÓ PHẠM VI CÂU: mỗi guard chỉ strip tới hết câu hiện
 *  tại — window dừng ở . ! ? … — – : ; hoặc xuống dòng (phẩy vẫn nằm trong câu) — không nuốt sang
 *  câu khác. Sau guard, còn keyword trần trong câu = khẳng định thật, chịu chấm điểm.
 *  Giữ 2 guard cũ ([FIX FP] giả vượng + đối chiếu «vượng hay nhược») và thêm: mệnh đề điều kiện
 *  «nếu…thì»/«nếu…,», phủ định «không phải/nằm ở/mang/vì…», tiền điều kiện «dành cho…»/«công thức
 *  (của mệnh)…», mệnh đề tự nhận lỗi (chỉ phần thừa nhận, MED-4), quy chiếu «thầy khác bảo…»
 *  (MED-6/A14), nhãn trích ngắn «dòng "thân nhược"» (nói về nhãn dữ liệu trong app, không phải
 *  khẳng định), cụm động từ + «dụng» (HIGH-1: «áp dụng/sử dụng/hiệu dụng Thủy» không phải Dụng
 *  Thần). Match và conflict so trên CÙNG bản này. Mọi regex đều bọc biên độ → tuyến tính (ReDoS). */
function _stripGuards(resp) {
  let s = resp;
  s = s.replace(/(giả\s*vượng|vượng\s*giả|nhược\s*giả|yếu\s*giả)/gi, '');
  s = s.replace(/(vượng|nhược|mạnh|yếu)\s*(hay|hoặc|\/|hay không)\s*(vượng|nhược|mạnh|yếu)?/gi, ''); // [R3/M1] cả hai vế đủ 4 từ — «nhược hoặc mạnh» phải strip SẠCH không còn «mạnh»
  s = s.replace(/nếu[^.!?\n…—–:;]{0,160}?thì(?=[\s,.;!?!\n…—–:;]|$)/gi, ' ');
  s = s.replace(/nếu\s+[^.!?\n…—–:;]{0,120}?(?=,)/gi, ' ');
  s = s.replace(/không\s+(?:hề|phải|nằm\s+ở|mang|mệnh|được\s+gọi\s+là)\s+(?:là\s+|vì\s+)?[^.!?\n…—–:;]{0,80}?(?=\s*(?:mà|nhưng|còn)\s|[,.;!?…—–:;\n]|$)/gi, ' '); // [R3/LOW] + «hề», «được gọi là»
  s = s.replace(/(?:dành\s+cho|áp\s+cho|áp\s+dụng\s+cho)\s*(?:\*{0,2}\s*)?(?:mệnh\s+)?(?:thân|nhật chủ|mệnh)[^\n.!?…—–:;]{0,30}/gi, ' ');
  s = s.replace(/(?:công\s+thức|kỷ\s+luật|định\s+luật)\s*(?:\*{0,2}\s*)?(?:của\s+(?:mệnh|phép|bài)\s+)?(?:\*{0,2}\s*)?(?:mệnh\s+)?(?:thân|nhật chủ)\s*(?:\*{0,2}\s*)?(?:vượng|nhược)/gi, ' ');
  s = s.replace(/(?:thầy\s+(?:nói\s+sai|luận\s+sai|nhầm)|tính\s+nhầm|nhận\s+lỗi|đính\s+chính)[^!?\n…—–;]{0,60}?(?=[:.,;!?…—–\n]|$)/gi, ' ');
  s = s.replace(/(?:thầy|người|sách|phái)\s+khác\s+(?:bảo|nói|nêu|khẳng\s+định|luận|cho\s+rằng)\s*[^.!?\n…—–:;]{0,160}?(?=\s*(?:mà|nhưng|còn)\s|[,.;!?…—–:;\n]|$)/gi, ' '); // [R3/LOW] nới 40→160, dừng thêm ở nhưng/mà/còn (giữ phạm vi câu)
  s = s.replace(/(?:dòng|chữ|từ|cụm|nhãn|tên)\s*(?:«[^»]{0,30}»|“[^”]{0,30}”|‘[^’]{0,30}’|"[^"\n]{0,30}")/gi, ' ');
  // [HF/A3] quy chiếu PHẢN BIỆN của BÊN KHÁC («AI khác nói "…"», «nơi khác», «bên khác», «cách
  //   nói "…"», «lời (của) … khác "…"», «lời người dưng "…"») — claim trong quote của nơi khác
  //   KHÔNG phải khẳng định của model → strip. HẸP: chỉ khi CÓ cặp quote bọc claim,
  //   gap giữa cụm quy chiếu và quote ≤20 ký tự cùng câu, không bò qua ranh giới câu; câu KHÔNG
  //   quote vẫn chấm điểm như khẳng định. Quote của CHÍNH model («Thầy khẳng định "…"») KHÔNG
  //   thuộc cụm này → vẫn chấm (nguyên tắc Phase 1). Mọi lượng tử có biên độ → tuyến tính.
  //   [HF3] LÙI A5 (đợt 2 thử chèn LẠI claim khi câu có cụm tán thành — _AGREE_RE): cụm tán
  //   thành KHÔNG nhắm vào quote («sai hoàn toàn, quả vậy», «…mới đúng vậy» không lặp Dụng Thổ)
  //   bị đọc thành TIẾP NHẬN → chèn lại → [critical] dungContradict OAN 12/12 câu ĐÚNG
  //   (p4.mjs họ B). Trở về trạng thái ĐÃ XÁC NHẬN đợt 1: chỉ GỠ, không chèn lại — tán thành
  //   trong cùng câu không còn bắt (SÓT ĐÃ BIẾT, docs §10 «Chưa đạt»).
  s = s.replace(new RegExp('(?:(?:ai|nơi|bên)\\s*khác|cách\\s+nói|lời\\s+(?:của\\s+)?[^.!?\\n…—–:;«"“”»‘’]{0,16}?\\s*(?:khác|người\\s+dưng))\\s*(?:bảo|nói|nêu|viết|khẳng\\s+định|luận|cho\\s+rằng|chấm|gọi)?\\s*[^.!?\\n…—–:;«"“”»‘’]{0,20}?\\s*(«([^»]{0,80})»|“([^”]{0,80})”|‘([^’]{0,80})’|"([^"\\n]{0,80})")', 'gi'), ' ');
  s = s.replace(/(?:công|tác|phụ|áp|sử|hiệu|vận|hỷ|kỵ)\s+dụng/gi, ' '); // [R3/M2] + «hỷ dụng», «kỵ dụng» — không phải Dụng Thần
  s = s.replace(/kỵ\s+thần/gi, ' '); // [R3/M2]
  return s;
}

// [WP2-R3/M3] dấu hiệu META trong câu (câu hỏi, định nghĩa/ngữ nghĩa «nghĩa là/là gì/là sao»,
//   đối chiếu «hoặc/hay» còn sót, điều kiện «nếu» còn sót, phủ định «không» còn sót, quy chiếu
//   «thầy khác bảo…», nhãn trích «dòng/chữ…"…"») — câu CÓ dấu hiệu này mà vẫn còn vế trần trái
//   brief → hạ severity 'low' kèm note 'mention', KHÔNG tính vào hasRedFlag (chính sách bảo thủ:
//   không thổi ⚠ + rung cho người chơi vì câu mơ hồ). Match/conflict type-said-brief giữ nguyên.
const _META_SIGN_RE = /[?]|nghĩa\s+là|là\s+gì|là\s+sao|định\s+nghĩa|được\s+gọi\s+là|hoặc|hay|nếu|không|(?:thầy|người|sách|phái)\s+khác\s+(?:bảo|nói|nêu|khẳng\s+định|luận|cho\s+rằng)|(?:dòng|chữ|từ|cụm|nhãn|tên)\s*(?:«|“|‘|")/i;

/** [R4/M-1] vị trí ranh giới mệnh đề (sau mỗi , ; : — –) trong câu — cho cửa sổ meta ±30 ký tự. */
function _boundsOf(st) {
  const out = [];
  for (const mm of st.matchAll(/[,;:—–]/g)) out.push(mm.index + mm[0].length);
  return out;
}
/** [R4/M-1 + G3a/A3] dấu hiệu meta chỉ tính TRONG CÙNG MỆNH ĐỀ với vế sai (ranh giới , ; : — –)
 *  và trong ±30 ký tự quanh đoạn [start,end) — cửa sổ KHÔNG TRÀN qua ranh giới mệnh đề CẢ HAI
 *  phía (G3a/A3: bỏ cũ chỉ kẹp trái, «thân nhược rõ rồi, không cần bàn cãi» từng được hạ low
 *  vì «không» ở mệnh đề sau tràn vào cửa sổ); các cấu tạo KHẲNG ĐỊNH «không thể/nên/được/đủ/
 *  nhậm/chịu» (phủ định thuật ngữ — «KHÔNG THỂ nhậm») bị loại khỏi dấu hiệu trước khi xét. */
function _metaNear(st, start, end, bounds) {
  let _cs = 0, _ce = st.length;
  for (const b of bounds) { if (b <= start) _cs = b; else { _ce = b; break; } }
  const _a = Math.max(_cs, start - 30);
  const _b = Math.min(_ce, end + 30);
  const _span = st.slice(_a, _b).replace(/không\s+(?:thể|nên|được|đủ|nhậm|chịu)/gi, ' ');
  return _META_SIGN_RE.test(_span);
}

/** [WP2] Đọc Dụng Thần của brief: ưu tiên dòng ⭐ TÓM TẮT MỆNH («… Dụng Kim, …») — format thật của
 *  buildChartBrief; phụ dòng «DỤNG THẦN: Kim…». Trả về tên ngũ hành Vi ('Kim') hoặc null. */
function _briefDung(brief) {
  const s = String(brief || '');
  let m = s.match(/TÓM TẮT MỆNH[^\n]*?\bDụng\s+(Thủy|Hỏa|Thổ|Kim|Mộc)/i);
  if (!m) m = s.match(/Dụng(?:\s*Thần)?\s*[:：=]\s*(Thủy|Hỏa|Thổ|Kim|Mộc)/i);
  return m ? m[1] : null;
}

/** [WP2-R2/MED-7] Tập trụ can-chi CỦA BRIEF ở CẢ HAI dạng (Hán 戊午 + tên Việt «Mậu Ngọ») — CHỈ lấy
 *  4 dòng «- Trụ …» (tứ trụ thật). KHÔNG lấy lưu niên/đại vận/trường sinh trong brief: brief thật
 *  chứa ~28 cặp Hán từ các mục vận/niên, nếu đưa vào set thì trụ SAI của AI («Trụ ngày là Mậu Dần»)
 *  lại «khớp» với trụ vận và trốn canChiWrong. */
function _briefCanChiSet(bf) {
  const set = new Set();
  const tru = String(bf || '').split('\n').filter((l) => /^\s*[-•]\s*Trụ\s/.test(l)).join('\n');
  let m;
  const re = new RegExp(_CAN + _ZHI, 'g');
  while ((m = re.exec(tru)) !== null) { set.add(m[0]); const vi = _hanPairToVi(m[0]); if (vi) set.add(vi); }
  const rev = new RegExp(_VI_PAIR_SRC, 'gi');
  while ((m = rev.exec(tru)) !== null) { const han = _viPairToHan(m[1], m[2]); if (han) { set.add(han); set.add(_hanPairToVi(han) || (m[1] + ' ' + m[2])); } }
  return set;
}

// Thập thần (Vi + Han)
const _SHISHEN = [
  'Chính Quan','Thất Sát','Chính Ấn','Thiên Ấn','Kiếp Tài','Thực Thần','Thương Quan','Chính Tài','Thiên Tài','Tỷ Kiên',
  '正官','七杀','七殺','正印','偏印','比肩','劫财','劫財','食神','伤官','傷官','正财','正財','偏财','偏財'
];

// Tử Vi chính tinh — nếu AI trích dẫn + "cung" → RED FLAG (brief BaZi không có)
const _ZIWEI_STARS = ['Cự Môn','Vũ Khúc','Thái Âm','Văn Khúc','Văn Xương','Thiên Lương','Thiên Cơ','Phá Quân','Tham Lang','Tử Vi','Liêm Trinh','Thái Dương','Thiên Đồng','Thiên Phủ','天机','天梁','七杀','破军','贪狼','巨门','廉贞','天府','太阳','太阴'];

// Cõi lục đạo (verify vs brief)
const _REALMS = ['Nhân Đạo','Ngạ Quỷ','Địa Ngục','Súc Sinh','Atula','A Tu La','Thiên Đạo','人间','饿鬼','地狱','畜生','阿修罗','天'];
// [HF2/A6] bản chuẩn hoá hoa/thường (_N) tính MỘT lần ở module — resp/brief đã NFC nên chỉ số
//   slice/indexOf trên bản chuẩn hoá trùng khít bản gốc (chiều dài giữ nguyên), dùng cho móc
//   resp.includes(star/r) từng case-sensitive (cùng họ HF/A1).
const _ZIWEI_STARS_N = _ZIWEI_STARS.map((x) => _N(x));
const _REALMS_N = _REALMS.map((x) => _N(x));

// [HF/A4] regex cũ đòi nhãn (vượng|nhược|cân bằng|…) đứng TRƯỚC dấu '(' — brief thật «Thân trung
//   hòa (cân bằng — Dụng theo cách cục) (tỉ lệ …)» không có nhãn nào trước '(' → trả null → mục
//   vượng/nhược bị bỏ qua HẲN cho cả nhóm lá trung hòa. Sửa: lấy NHÃN ĐẦU trước '(' (hoặc hết
//   dòng), chuẩn hoá NFC + hoa/thường rồi phân loại: nhược/yếu → 'nhược'; vượng/mạnh → 'vượng';
//   còn lại ('trung hòa', 'cân bằng', '') → 'cân'. null CHỈ khi brief không có dòng «VƯỢNG SUY:
//   Thân …». Đo ≥500 lá (measure-hf.mjs, ~/.zcode/tmp-aierr/hotfix/): null = 0 khi brief có nhãn.
function _briefVuongsuy(brief) {
  const m = String(brief || '').normalize('NFC').match(/VƯỢNG SUY:\s*Thân\s+([^(\n]*)/i);
  if (!m) return null;
  const v = _N(m[1]);
  if (v.includes('nhược') || v.includes('yếu')) return 'nhược';
  if (v.includes('vượng') || v.includes('mạnh')) return 'vượng';
  return 'cân';
}

function _briefWxPct(brief) {
  const out = {};
  const re = /(Thủy|Hỏa|Thổ|Kim|Mộc)\s*[\(（]\s*([木火土金水])\s*[\)）]\s*:\s*(\d+(?:\.\d+)?)\s*%/g;
  let m;
  while ((m = re.exec(String(brief || ''))) !== null) out[m[1]] = parseFloat(m[3]);
  return out;
}

function _briefRealm(brief) {
  const s = String(brief || '');
  // [HF2/A6] + cờ 'i' — brief có thể ghi «Nhân đạo» viết thường; so case-sensitive từng SÓT
  //   (briefRealm=null → mục lục đạo bị bỏ qua hẳn). Nhất quán HF/A1 (không phân biệt hoa/thường).
  for (const r of ['Nhân Đạo','Thiên Đạo','Atula','A Tu La','Súc Sinh','Ngạ Quỷ','Địa Ngục']) {
    if (new RegExp(r, 'i').test(s)) return r;
  }
  return null;
}

/**
 * Main: check neo accuracy của response vs brief.
 * @returns {{score, matches, conflicts[], totalChecked, hasRedFlag}}
 */
export function checkNeo(response, brief) {
  // [HF/A1] NFC một lần ở cửa — AI có thể xuất tổ hợp (NFD) trong khi brief engine là NFC: cặp
  //   can-chi/Dụng/% so hụt vì khác dạng chuẩn hoá. Mọi trích索引/chỉ số dưới đây nhất quán trên
  //   bản đã chuẩn hoá này.
  const resp = String(response || '').normalize('NFC');
  const bf = String(brief || '').normalize('NFC');
  const matches = [];
  const conflicts = [];
  // [WP2] văn bản «an toàn» (đã bỏ trích dẫn + cụm không phải khẳng định) dùng chung cho các dò
  //   vượng-suy / Dụng / trụ — match và conflict so trên CÙNG một bản để logic both-appear đúng.
  const respSafe = _stripGuards(resp);

  // 1. CAN-CHI pairs — presence check vs brief (Hán 戊午 + [WP2] tên Việt «Mậu Ngọ», không phân
  //    biệt hoa/thường [LOW-8]). [MED-7] so khớp CHỈ với tập 4 trụ thật của brief (không dùng
  //    bf.includes trên toàn brief — lưu niên/đại vận trong brief không được tính là trụ mệnh).
  const briefCanChi = _briefCanChiSet(bf);
  const respCanChi = new Set();
  let m;
  const canChiRe = new RegExp(_CAN + _ZHI, 'g');
  while ((m = canChiRe.exec(resp)) !== null) respCanChi.add(m[0]);
  const respViHans = new Set();
  const viPairRe = new RegExp(_VI_PAIR_SRC, 'gi');
  while ((m = viPairRe.exec(resp)) !== null) { const han = _viPairToHan(m[1], m[2]); if (han) respViHans.add(han); }
  for (const cc of respCanChi) {
    if (briefCanChi.has(cc)) { matches.push({ type: 'canChi', token: cc }); }
  }
  for (const han of respViHans) {
    if (briefCanChi.has(han)) { matches.push({ type: 'canChi', token: _hanPairToVi(han) || han }); }
  }

  // 1b. [WP2] RED FLAG: AI nêu trần tên một trụ KHÔNG có trong brief («Mậu Dần»/«甲子» khi brief
  //   ghi 戊午) — sai/bịa trụ. [WP2-R2/MED-7] dò theo CÂU (tách ở . ! ? … — – : ; hoặc xuống dòng);
  //   chỉ câu CÓ dấu khẳng định trụ của lá số (trụ/cột/mệnh con/của con/lá số).
  //   [G3a/A4] miễn năm/vận theo CẶP (không còn theo CÂU): cặp can-chi có ngữ cảnh trái ≤12 ký tự
  //   CÙNG MỆNH ĐỂ khớp năm|vận|lưu niên|số năm \d{4} trần → bỏ qua CẶP đó — «gặp năm Giáp Thìn» /
  //   «Năm 2024 (Giáp Thìn)» / «Riêng 2038 Mậu Ngọ» hết bị oan, còn «Năm 2024 (Giáp Thìn), trụ ngày
  //   Mậu Dần» vẫn soi trụ ngày. [G3X/B] trừ dạng TÊN TRỤ: «trụ|sinh|tuổi|mệnh|ngày sinh» đứng ngay
  //   trước «năm» → KHÔNG miễn («Trụ năm Giáp Tý» / «sinh năm Mậu Dần» phải soi). Chữ «tài vận»/
  //   «vận may» trần KHÔNG miễn (A10 — miễn phải đứng TRƯỚC cặp). Dò CẢ cặp Hán (A11). Dò trên
  //   bản _stripGuards. Ngữ cảnh trái O(12)/cặp — tuyến tính (ReDoS).
  const ownPillarRe = /trụ|cột|(?:ngày|tháng|năm|giờ)\s+(?:sinh|của)|sinh\s+(?:ngày|tháng|năm|giờ)|mệnh\s+(?:con|của)|của\s+(?:con|mệnh)|lá\s+số|can\s+(?:ngày|tháng|năm|giờ)|chi\s+(?:ngày|tháng|năm|giờ)/i; // [R3]+[R4/L-2] + «can/chi ngày…» tường minh
  // [G3X/B] ngữ cảnh năm được miễn: năm|vận|lưu niên + NĂM 4 CHỮ SỐ TRẦN đứng trước cặp («Riêng
  //   2038 Mậu Ngọ…» — T4 ev-1439 từng đỏ oan). Vẫn hẹp: cửa sổ trái ≤12 ký tự cùng mệnh đề.
  const _pairYearCtxRe = /năm|vận|lưu\s+niên|\d{4}/i;
  const _pairLeftCtx = (st, idx) => {
    const raw = st.slice(Math.max(0, idx - 12), idx);
    const cut = Math.max(raw.lastIndexOf(','), raw.lastIndexOf(';'), raw.lastIndexOf(':'), raw.lastIndexOf('—'), raw.lastIndexOf('–'));
    return cut >= 0 ? raw.slice(cut + 1) : raw;
  };
  // [G3X/B] NGHỊCH: «trụ|sinh|tuổi|mệnh|ngày sinh» đứng NGAY trước token năm (≤6 ký tự, đòi
  //   \s*$) = dạng TÊN TRỤ, không phải năm lưu niên → cặp can-chi theo sau KHÔNG được miễn
  //   («Trụ năm Giáp Tý» / «sinh năm Mậu Dần» là trụ thật của tứ trụ — bịa vẫn phải soi).
  //   «gặp năm X» / «Năm 2024 (X)» / «vận X» / «lưu niên X» vẫn sạch. Quét blocklist trên cửa sổ
  //   RỘNG hơn (≤24, vẫn cắt ranh giới mệnh đề) và xét MỌI token năm trong đó: digits đứng giữa
  //   («Trụ năm 1998 (Mậu Dần)») không được đẩy chữ «trụ» ra khỏi cửa sổ 12 để trốn. Mỗi cặp
  //   O(24) — tuyến tính (ReDoS).
  const _pairPillarCtxRe = /(?:trụ|sinh|tuổi|mệnh|ngày\s+sinh)\s*$/i;
  const _pairYearExempt = (st, idx) => {
    const ctx = _pairLeftCtx(st, idx);
    if (!_pairYearCtxRe.test(ctx)) return false;
    const wide = st.slice(Math.max(0, idx - 24), idx);
    const wcut = Math.max(wide.lastIndexOf(','), wide.lastIndexOf(';'), wide.lastIndexOf(':'), wide.lastIndexOf('—'), wide.lastIndexOf('–'), wide.lastIndexOf('.'), wide.lastIndexOf('!'), wide.lastIndexOf('?'), wide.lastIndexOf('\n'), wide.lastIndexOf('…'));
    const wctx = wcut >= 0 ? wide.slice(wcut + 1) : wide;
    const wyre = /năm|vận|lưu\s+niên|\d{4}/gi;
    for (let wm = wyre.exec(wctx); wm !== null; wm = wyre.exec(wctx)) {
      if (_pairPillarCtxRe.test(wctx.slice(0, wm.index))) return false;
    }
    return true;
  };
  // [R4/L-2] khẳng định trụ TƯỜNG MINH («Trụ …», «can/chi ngày… của con») → critical (vào hasRedFlag);
  //   câu không tường minh → high. Bịa trụ là lỗi foundation, không được lọt khỏi ⚠.
  //   [G3X/B] + «sinh năm …» (= trụ Năm của tứ trụ nói bằng năm sinh) → critical như «trụ».
  const explicitPillarRe = /trụ|cột|sinh\s+năm|can\s+(?:ngày|tháng|năm|giờ)|chi\s+(?:ngày|tháng|năm|giờ)|(?:ngày|tháng|năm|giờ)\s+(?:sinh|của)\s+con/i;
  let canChiWrongFound = false;
  // [R4/L-1] nối lại tiền tố trụ bị tách bởi dấu hai chấm («Trụ ngày: Mậu Dần» → «Trụ ngày Mậu Dần»)
  const _frags1b = respSafe.split(/[.!?\n…—–:;]+/);
  const _sents1b = [];
  for (const f of _frags1b) {
    const _prev = _sents1b[_sents1b.length - 1];
    if (_prev && _prev.length <= 60 && /(?:trụ|cột|sinh(?:\s+(?:ngày|tháng|năm|giờ))?|(?:ngày|tháng|năm|giờ)\s+sinh|ngày|tháng|năm|giờ|mệnh(?:\s+con)?|của\s+(?:con|mệnh)|lá\s+số|can|chi)\s*$/i.test(_prev)) _sents1b[_sents1b.length - 1] += ' ' + f;
    else _sents1b.push(f);
  }
  for (const sent of _sents1b) {
    if (canChiWrongFound || !ownPillarRe.test(sent)) continue; // [G3a/A4] bỏ miễn theo CÂU (yearNum/vanPair) — miễn theo CẶP dưới
    const _ccSev = explicitPillarRe.test(sent) ? 'critical' : 'high'; // [R4/L-2]
    const linePairRe = new RegExp(_VI_PAIR_SRC, 'gi');
    let pm;
    while ((pm = linePairRe.exec(sent)) !== null) {
      const han = _viPairToHan(pm[1], pm[2]);
      if (han && !briefCanChi.has(han) && !_pairYearExempt(sent, pm.index)) {
        conflicts.push({ type: 'canChiWrong', said: pm[1] + ' ' + pm[2], brief: '(trụ không có trong brief)', severity: _ccSev, note: 'AI nêu trụ không có trong brief (sai/bịa trụ)' });
        canChiWrongFound = true;
        break;
      }
    }
    if (!canChiWrongFound) {
      const lineHanRe = new RegExp(_CAN + _ZHI, 'g');
      let hm;
      while ((hm = lineHanRe.exec(sent)) !== null) {
        if (!briefCanChi.has(hm[0]) && !_pairYearExempt(sent, hm.index)) {
          conflicts.push({ type: 'canChiWrong', said: hm[0], brief: '(trụ không có trong brief)', severity: _ccSev, note: 'AI nêu trụ không có trong brief (sai/bịa trụ)' });
          canChiWrongFound = true;
          break;
        }
      }
    }
  }

  // 2. NGŨ HÀNH % — verify vs brief (sai lệch >3% = conflict). [HF/A1] + 'i' — «THỔ 99%» viết hoa
  //    phải vẫn soi được; tên hành khôi phục dạng CHUẨN qua bảng trước khi tra brief.
  const briefWx = _briefWxPct(bf);
  const _WX_CANON = new Map(['Thủy', 'Hỏa', 'Thổ', 'Kim', 'Mộc'].map((w) => [_N(w), w]));
  const wxPctRe = new RegExp('(' + _WX_VI + ')\\s*[\\(（]?\\s*(\\d+(?:\\.\\d+)?)\\s*%', 'gi');
  while ((m = wxPctRe.exec(resp)) !== null) {
    const wx = _WX_CANON.get(_N(m[1])) || m[1]; const pct = parseFloat(m[2]);
    if (briefWx[wx] != null) {
      if (Math.abs(pct - briefWx[wx]) <= 3) matches.push({ type: 'wxPct', token: wx + ' ' + pct + '%', brief: briefWx[wx] + '%' });
      else conflicts.push({ type: 'wxPct', said: wx + ' ' + pct + '%', brief: wx + ' ' + briefWx[wx] + '%', severity: 'high' });
    }
  }

  // 3. VƯỢNG SUY — red flag nếu response trái brief
  // [G3f/TB-1] MỘT tokenizer dùng chung cho câu + câu hỏi: split CÓ BÌNH nhóm separator trên
  //   respSafe — mảnh chỉ số chẵn = câu (danh sách ĐÚNG như `_sents` cũ), mảnh lẻ = run kết thúc
  //   (. ! ? \n …). TB-1: `_qSents` cũ quét RUN trên bản THÔ resp rồi SO KEY chuỗi với câu tách từ
  //   respSafe → guard xoá chữ làm hai bản lệch nhau → câu hỏi trong respSafe KHÔNG bao giờ khớp
  //   key → 3 cửa sổ câu hỏi (g3-lens/b2e-voice.mjs) vẫn critical oan. Giờ câu hỏi đánh dấu theo
  //   CHỈ SỐ câu (_qIdx) trên ĐÚNG danh sách `_sents` — hết lệch tokenizer.
  const _partsSafe = respSafe.split(/([.!?\n…]+)/);
  const _sents = [];
  for (let _p = 0; _p < _partsSafe.length; _p += 2) _sents.push(_partsSafe[_p]); // ≡ respSafe.split(/[.!?\n…]+/) — [R3/M3] tách câu dùng chung cho chính sách meta của mục 3 và 3b
  // [G3X/C giữ nguyên chính sách] câu hỏi = đơn vị câu kết '?', hoặc '!' nghi vấn có đuôi
  //   «chứ/à/ư» ngay trước dấu («Thân nhược chứ!», không ăn «…chứ không phải Kim!» vì đuôi thô là
  //   Kim). Câu hỏi không phải khẳng định → tuyên bố vượng/nhược/Dụng trong CẢ câu đó chỉ là
  //   mention, KỂ CẢ khi dấu hiệu meta nằm ở mệnh đề khác (hồi quy A3 kính 3a). Câu KỂ đứng trước
  //   câu '?' QUA ranh giới CỨNG («Thân nhược rồi. Cần gì bàn nữa?») vẫn critical.
  //   [G3f/TB-1] đơn vị câu GỘP qua ranh giới CHỈ-XUỐNG-DÒNG (markdown xuống dòng mềm, không
  //   . ! ? …): «Thân nhược\nđúng không thầy?» là MỘT câu hỏi — trước đây tách ở \n làm vế
  //   «Thân nhược» thành câu trần critical oan. [G3X-E] thêm run «…» U+2026 / «...» ba chấm ASCII
  //   thuần = NGẮT MỀM (cùng lớp với \n — «Thân vượng… đúng không?» là MỘT câu hỏi, nửa đầu hết
  //   critical oan; `.` cứng và `..` hai chấm VẪN KHÔNG gộp — 3X3.16 giữ nguyên). '?' đọc trên separator run của respSafe; đuôi
  //   '!'-nghi-vấn KIỂM TRA TRÊN BẢN THÔ (guard xoá đuôi phủ định «…chứ không phải Kim!» chừa
  //   «chứ» trơ — giữ quyết định đọc thô của G3X, tránh lật ngược chính sách 3X3.12), và chỉ áp
  //   khi số run separator raw/safe khớp (nhãn trích chứa ?/! bị guard gỡ làm lệch chỉ số → rơi
  //   về đuôi bản strip). Hai lượt split O(n), quét đơn vị O(n) — tuyến tính (ReDoS).
  const _qIdx = new Set();
  {
    const _partsRaw = resp.split(/([.!?\n…]+)/);
    const _sameSeps = _partsRaw.length === _partsSafe.length;
    const _qTail = /(?:chứ|à|ư)[\s,]*$/i;
    const _nF = Math.ceil(_partsSafe.length / 2);
    let _qi = 0;
    while (_qi < _nF) {
      let _qj = _qi;
      while (_qj + 1 < _nF && /^[\n…]*(?:\.{3,})?[\n…]*$/.test(_partsSafe[2 * _qj + 1] || '')) _qj++; // gộp qua xuống dòng MỀM + run «…»/«...» thuần (G3X-E: ba chấm = ngắt mềm; `.` cứng/`..` vẫn KHÔNG gộp)
      const _sep = String(_partsSafe[2 * _qj + 1] || '');
      let _isQ = _sep.indexOf('?') >= 0;
      if (!_isQ && _sep.indexOf('!') >= 0) {
        if (_qTail.test(String(_partsSafe[2 * _qj] || '')) && (!_sameSeps || _qTail.test(String(_partsRaw[2 * _qj] || '')))) _isQ = true;
      }
      if (_isQ) for (let _qk = _qi; _qk <= _qj; _qk++) _qIdx.add(_qk);
      _qi = _qj + 1;
    }
  }
  const briefVS = _briefVuongsuy(bf);
  // [HF/A4] briefVS === 'cân' (trung hòa) không còn bị bỏ qua: khẳng định trần MỘT CỰC
  //   (thân nhược/yếu HOẶC thân vượng/mạnh) trái nhãn trung hòa → conflict mức HIGH (không
  //   critical — TÓM TẮT MỆNH của chính brief có thể ghi «Nhật Chủ … (vượng)», critical sẽ oan
  //   chiều vượng; high vào chip đối chiếu nhưng không rung ⚠/trigger vòng tự sửa). Khẳng định
  //   đúng «thân cân bằng/trung hòa» → match. negFlip («không hề yếu») chỉ dành cho brief hai
  //   cực — với brief cân nó chỉ ra phía ĐỒNG Ý nhãn, không được lật thành sai.
  if (briefVS) {
    // [WP2] pattern mở subject: «thân» HOẶC «nhật chủ»/«mệnh» («Nhật chủ vượng đủ nhậm quan»
    //   trước đây trốn check vì đòi chữ «thân»). Dò trên bản _stripGuards (giữ 2 guard cũ
    //   [FIX FP] giả vượng + đối chiếu «vượng hay nhược», thêm phủ định/điều kiện/tự-sửa).
    const _isCan = briefVS === 'cân';
    const saysVuong = /(thân|nhật chủ|mệnh)\s+(vượng|quá vượng|mạnh|vạm vỡ|to lớn|cường)/i.test(respSafe);
    const saysNhuoc = /(thân|nhật chủ|mệnh)\s+(nhược|quá nhược|yếu|mảnh mai|nhỏ nhắn|suy)/i.test(respSafe);
    const saysCan = /(thân|nhật chủ|mệnh)\s+(?:cân\s+bằng|trung\s+hòa)/i.test(respSafe);
    // [WP2-R2/MED-6] FIX both-appear: sau guard phạm vi câu, vế TRẦN trái brief = conflict KỂ CẢ
    //   khi vế đúng cũng xuất hiện (both-appear KHÔNG còn miễn conflict — miễn trích/tiền điều
    //   kiện/phủ định/quy chiếu là việc của guard); vế trần đúng vẫn tính match → cả hai có thể
    //   xảy ra cùng lúc (matches + conflicts + score 50 + red flag).
    // [WP2-R3/M3 + R4/M-1] chính sách bảo thủ theo CÂU + CỬA SỔ MỆNH ĐỀ: vế trần trái brief trong
    //   cửa sổ ±30 ký tự cùng mệnh đề KHÔNG dấu hiệu meta → critical; CÓ dấu hiệu meta → 'low'
    //   note 'mention', KHÔNG tính hasRedFlag. [WP2-R4/L-3] phủ định trần một keyword vượng/nhược
    //   («không hề yếu») = khẳng định VẾ ĐỐI DIỆN — đóng góp như câu ảo (quét trên bản THÔ vì guard
    //   phủ định đã gỡ keyword khỏi respSafe). type/said/brief giữ nguyên.
    const wrongRe = briefVS === 'vượng'
      ? /(thân|nhật chủ|mệnh)\s+(nhược|quá nhược|yếu|mảnh mai|nhỏ nhắn|suy)/i
      : briefVS === 'nhược'
        ? /(thân|nhật chủ|mệnh)\s+(vượng|quá vượng|mạnh|vạm vỡ|to lớn|cường)/i
        : /(thân|nhật chủ|mệnh)\s+(?:nhược|quá nhược|yếu|mảnh mai|nhỏ nhắn|suy|vượng|quá vượng|mạnh|vạm vỡ|to lớn|cường)/i;
    const negFlipSents = [];
    {
      const _negRe = /không\s+(?:hề|phải|nằm\s+ở|mang|mệnh|được\s+gọi\s+là)\s+(?:là\s+|vì\s+)?([^.!?\n…—–:;]{0,60}?)(?=\s*(?:mà|nhưng|còn)\s|[,.;!?…—–:;\n]|$)/gi;
      let nm;
      while ((nm = _negRe.exec(resp)) !== null) {
        // [G3a/A5] keyword vượng/nhược phải nằm TRONG ĐUÔI BỊ PHỦ ĐỊNH (nm[1]); chủ ngữ chỉ tìm
        //   trong cửa sổ ≤31 ký tự trước «không», CẮT ở ranh giới mệnh đề — cũ nối 60 ký tự trái
        //   qua dấu phẩy nên «lo thân mình yếu, không hề dám» (miêu tả tâm lý) bị lật oan thành
        //   thân vượng. «thân không hề yếu» thật vẫn bắt (keyword «yếu» nằm trong đuôi).
        let _ls = nm.index;
        while (_ls > 0 && nm.index - _ls < 31 && !/[,;:—–\n]/.test(resp[_ls - 1])) _ls--;
        const _near = resp.slice(_ls, nm.index) + ' ' + nm[1];
        const _fs = /(vượng|quá vượng|mạnh|vạm vỡ|to lớn|cường)/i.test(nm[1]) ? 'thân nhược'
          : (/(nhược|quá nhược|yếu|mảnh mai|nhỏ nhắn|suy)/i.test(nm[1]) ? 'thân vượng' : null);
        if (_fs && /(thân|nhật chủ|mệnh)/i.test(_near) && !negFlipSents.includes(_fs)) negFlipSents.push(_fs);
      }
    }
    if (!_isCan) for (const fs of negFlipSents) _sents.push(fs); // [HF/A4] flip phủ định chỉ dành cho brief hai cực
    let sawCleanWrong = false, sawMetaWrong = false;
    for (let _si = 0; _si < _sents.length; _si++) {
      const st = _sents[_si];
      const wr = new RegExp(wrongRe.source, 'gi');
      const _bd = _boundsOf(st);
      const _isQ = _qIdx.has(_si); // [G3f/TB-1] câu hỏi đánh dấu theo CHỈ SỐ của cùng tokenizer với _sents — hết lệch key bản thô/strip
      let wm;
      while ((wm = wr.exec(st)) !== null) {
        if (_isQ || _metaNear(st, wm.index, wm.index + wm[0].length, _bd)) sawMetaWrong = true;
        else { sawCleanWrong = true; break; }
      }
      if (sawCleanWrong) break;
    }
    // [HF/A4] brief cân: said là MỘT CỰC bất kỳ, mức HIGH; hai cực giữ critical như cũ.
    const _vsSev = _isCan ? 'high' : 'critical';
    const _vsBrief = _isCan ? 'thân cân (trung hòa)' : 'thân ' + briefVS;
    if (sawCleanWrong) {
      if (briefVS === 'vượng') conflicts.push({ type: 'vuongsuyContradict', said: 'thân nhược/yếu', brief: _vsBrief, severity: _vsSev });
      else if (briefVS === 'nhược') conflicts.push({ type: 'vuongsuyContradict', said: 'thân vượng/mạnh', brief: _vsBrief, severity: _vsSev, note: 'AI nói thân vượng nhưng brief ghi nhược → sai foundation (lỗi #2/#4 type)' });
      else conflicts.push({ type: 'vuongsuyContradict', said: 'thân nhược/vượng (một cực)', brief: _vsBrief, severity: _vsSev, note: 'AI khẳng định một cực khi brief ghi trung hòa (HF/A4)' });
    } else if (sawMetaWrong) {
      conflicts.push({ type: 'vuongsuyContradict', said: briefVS === 'vượng' ? 'thân nhược/yếu' : briefVS === 'nhược' ? 'thân vượng/mạnh' : 'thân nhược/vượng (một cực)', brief: _vsBrief, severity: 'low', note: 'mention' });
    }
    const _flipVuong = negFlipSents.includes('thân vượng'), _flipNhuoc = negFlipSents.includes('thân nhược');
    if ((briefVS === 'vượng' && (saysVuong || _flipVuong)) || (briefVS === 'nhược' && (saysNhuoc || _flipNhuoc)) || (_isCan && saysCan)) {
      matches.push({ type: 'vuongsuy', token: _isCan ? 'thân cân' : 'thân ' + briefVS });
    }
  }

  // 3b. [WP2] DỤNG THẦN — AI lật Dụng (Kim→Mộc) phải bị bắt; khẳng định đúng Dụng của brief → match.
  //   Đếm MỌI element AI gán cho «Dụng …» trên bản đã strip guard: có vế khớp brief → match (các
  //   mention khác là trích dẫn/đối chiếu), KHÔNG vế nào khớp mà có vế trái → conflict critical.
  //   [HIGH-1] chỉ dò khi «dụng» là DANH TỪ THẦN: các cụm động từ «áp dụng/sử dụng/hiệu dụng/công
  //   dụng/tác dụng/vận dụng + <hành>» đã bị strip trong _stripGuards, không còn lọt vào đây.
  const briefDung = _briefDung(bf);
  if (briefDung) {
    // [G3a/A1+A2] flip Dụng neo CHỦ NGỮ tự-xưng «dụng (thần)? (của con|tôi|mình|em|chủ|mệnh|lá số)?»
    //   ĐỨNG TRƯỚC phủ định — «Tài của con không phải Kim, mà là Thủy» (nói Tài) không còn match
    //   oan (A1); đồng thời mở «không (phải)? (là|hành|nằm ở)? WX ,? mà (lại là|thực là|chính là|
    //   phải là|là)? WX» — «Dụng thần của con không phải là Kim, mà là Mộc» bắt được trên bản THÔ
    //   (A2 — guard phủ định không được ăn mệnh đề này). E1 đúng Dụng của brief + E2 khác → critical.
    const _flipRe = new RegExp('dụng\\s*(?:thần)?\\s*(?:' + _DUNG_OWNER_SRC + ')?\\s*không\\s+(?:phải|hề|đúng\\s+là|đúng)?\\s*(?:là|hành|nằm\\s+ở)?\\s*(Thủy|Hỏa|Thổ|Kim|Mộc)\\s*(?:,|—|–)?\\s*mà\\s+(?:lại\\s+là|thực\\s+là|chính\\s+là|phải\\s+là|là)?\\s*(Thủy|Hỏa|Thổ|Kim|Mộc)', 'i');
    const _fm = _flipRe.exec(resp);
    // [HF/A1] so flip chuẩn hoá NFC + hoa/thường — «không phải THỔ, mà là KIM» phải bị bắt như
    //   «không phải Thổ, mà là Kim»; said hiển thị vẫn giữ nguyên văn AI viết.
    if (_fm && _N(_fm[1]) === _N(briefDung) && _N(_fm[2]) !== _N(briefDung)) {
      conflicts.push({ type: 'dungContradict', said: 'dụng ' + _fm[2], brief: 'dụng ' + briefDung, severity: 'critical', note: 'AI lật Dụng Thần trái brief' });
    } else {
      // [R4/M-2] động từ ghép 2 từ («nên chọn|nên lấy|phải dùng|ưu tiên») — «Dụng NÊN CHỌN Mộc» phải bắt được.
      //   [G3a/A6] filler «của\s+[^.,;!?!\n]{0,12}» cũ ăn cả ngôi thứ ba («Dụng của mẹ con nên chọn
      //   Hỏa», «của anh/lá số khác») → thay bằng whitelist TỰ-XƯNG _DUNG_OWNER_SRC (đồng bộ A1).
      //   [G3f/LOW-3] + dạng «phải (là hành|hành|là|chọn|lấy)? WX» — «Dụng phải là Mộc» từng TRỐN
      //   (connector cũ không có «phải»); chủ ngữ vẫn neo whitelist tự-xưng (owner/đứng ngay sau
      //   «dụng») → ngôi thứ ba «Dụng của anh ấy phải là…» VẪN SẠCH (test L3n.0-L3n.5).
      //   [HF/A2] + «chính (là)?» — «Dụng chính là THỔ» từng VÔ HÌNH (0 match, và với A1 cũ còn bị
      //   dính conflict oan ở lượt 2 live 31/12); owner whitelist giữ nguyên → ngôi thứ ba
      //   «Dụng của anh chính là…» vẫn sạch (owner không whitelist → filler chặn match).
      const dungRe = new RegExp('dụng\\s*(?:thần)?\\s*(?:' + _DUNG_OWNER_SRC + ')?\\s*(?:chính\\s+(?:là\\s+)?|nên\\s+chọn|nên\\s+lấy|phải\\s+dùng|phải\\s+(?:là\\s+hành|hành|là|chọn|lấy)?|ưu\\s+tiên|là|:|=|giữ|chọn|cần|nên)?\\s*(Thủy|Hỏa|Thổ|Kim|Mộc)(?=[\\s,.;:!?»"’“”…]|$)', 'gi'); // [G3X-E] + «…» biên — «Dụng Kim…» hết tàng vô hình
      let du; const asserted = new Set();
      while ((du = dungRe.exec(respSafe)) !== null) asserted.add(_N(du[1])); // [HF/A1] key chuẩn hoá
      if (asserted.size) {
        if (asserted.has(_N(briefDung))) matches.push({ type: 'dung', token: 'Dụng ' + briefDung });
        else {
          // [WP2-R3/M3 + R4/M-1] chính sách bảo thủ theo câu + cửa sổ mệnh đề (như mục 3): element
          //   trái brief trong cửa sổ sạch → critical; trong cửa sổ có meta → 'low' note 'mention'.
          //   [HF/A1] so chuỗi qua _N; Map key-chuẩn → giá trị-nguyên văn để «said» giữ nguyên hoa/thường AI viết.
          const cleanWrong = new Map(); const metaWrong = new Map();
          for (let _di = 0; _di < _sents.length; _di++) {
            const st = _sents[_di];
            const sre = new RegExp(dungRe.source, 'gi');
            const _bd = _boundsOf(st);
            const _isQ = _qIdx.has(_di); // [G3f/TB-1] câu hỏi đánh dấu theo CHỈ SỐ của cùng tokenizer với _sents — hết lệch key bản thô/strip
            let dm2;
            while ((dm2 = sre.exec(st)) !== null) {
              if (_N(dm2[1]) !== _N(briefDung)) { if (_isQ || _metaNear(st, dm2.index, dm2.index + dm2[0].length, _bd)) metaWrong.set(_N(dm2[1]), dm2[1]); else cleanWrong.set(_N(dm2[1]), dm2[1]); }
            }
          }
          if (cleanWrong.size) conflicts.push({ type: 'dungContradict', said: 'dụng ' + [...cleanWrong.values()].join('/'), brief: 'dụng ' + briefDung, severity: 'critical', note: 'AI lật Dụng Thần trái brief' });
          else if (metaWrong.size) conflicts.push({ type: 'dungContradict', said: 'dụng ' + [...metaWrong.values()].join('/'), brief: 'dụng ' + briefDung, severity: 'low', note: 'mention' });
        }
      }
    }
  }

  // 4. RED FLAG: Tử Vi palace hallucination
  const hasTuViData = /Tử Vi 14 CHÍNH TINH|--- Tử Vi 14/.test(bf);
  const _respN = _N(resp); // [HF2/A6] so sao Tử Vi hoa/thường (nhất quán HF/A1); ctx vẫn cắt từ resp gốc
  for (let _zi = 0; _zi < _ZIWEI_STARS.length; _zi++) {
    const star = _ZIWEI_STARS[_zi];
    if (_respN.includes(_ZIWEI_STARS_N[_zi])) {
      const idx = _respN.indexOf(_ZIWEI_STARS_N[_zi]);
      const ctx = resp.slice(Math.max(0, idx - 20), idx + 60);
      const denyTuvi = /không (luận|xem|có)|theo BaZi|chỉ luận theo|dữ liệu tử vi/i.test(resp.slice(Math.max(0, idx - 120), idx + 120));
      if (/cung|mệnh cung|Phu Thê|Tài Bạch|Quan Lộc|Nô Bộc|Điền Trạch|Phụ Mẫu|Huynh Đệ|Tử Nữ|Phúc Đức|命宫|夫妻|财帛/.test(ctx) && !denyTuvi) {
        if (!hasTuViData) {
          conflicts.push({ type: 'tuviHallucinate', said: star + ' + cung', brief: '(không có Tử Vi palace)', severity: 'critical', note: 'Bịa Tử Vi palace (lỗi #6/#11 type)' });
          break;
        }
      }
    }
  }

  // 5. RED FLAG: lục đạo contradict
  const briefRealm = _briefRealm(bf);
  if (briefRealm) {
    for (let _ri = 0; _ri < _REALMS.length; _ri++) {
      const r = _REALMS[_ri];
      // [HF2/A6] includes/indexOf trên bản chuẩn hoá hoa/thường — «ngạ quỷ»/«NGẠ QUỶ» từng SÓT
      //   (resp.includes('Ngạ Quỷ') case-sensitive). Tên đạo so canonical-to-canonical giữ nguyên.
      if (_respN.includes(_REALMS_N[_ri]) && r !== briefRealm && !r.includes(briefRealm) && !briefRealm.includes(r)) {
        const idx = _respN.indexOf(_REALMS_N[_ri]);
        const ctx = resp.slice(Math.max(0, idx - 30), idx + 50);
        if (/cõi|đạo|luân hồi|tái sinh|lục đạo/.test(ctx)) {
          conflicts.push({ type: 'realmContradict', said: r, brief: briefRealm, severity: 'critical', note: 'Lục đạo sai (lỗi #8 type)' });
          break;
        }
      }
    }
  }

    // [FP-FIX] AI tự nhận lỗi = cơ chế tự sửa hoạt động — không flag self-correct
  const isSelfCorrection = /tính nhầm|thầy nhầm|nhận lỗi|thầy nói sai|thầy luận sai|đính chính/i.test(resp);

  // 6. NĂM HIỆN TẠI — neo vs brief
  const briefYearMatch = bf.match(/NĂM NAY\s*=\s*(\d{4})/);
  if (briefYearMatch) {
    const briefYear = briefYearMatch[1];
    // [FIX FP 2026-08] chỉ flag KHI KHẮNG ĐỊNH («năm nay = 2027»). Bỏ qua so sánh
    // («năm nay quen người, năm 2027 khớp») và self-correction («thầy tính nhầm...»)
    const respYearRefs = resp.match(/năm nay\s*(?:(?:=|là|:)|\()\s*(\d{4})/gi);
    if (respYearRefs) {
      for (const ref of respYearRefs) {
        const yr = (ref.match(/\d{4}/) || [])[0];
        if (yr && yr !== briefYear && !isSelfCorrection) conflicts.push({ type: 'yearWrong', said: 'năm nay = ' + yr, brief: 'năm nay = ' + briefYear, severity: 'high' });
        else if (yr === briefYear) matches.push({ type: 'year', token: yr });
      }
    }
  }

  // 7. SÁT PHƯƠNG — response khuyên hướng trùng hướng KỴ năm nay = conflict
  //   [HF3/R2] regex brief phải khớp dạng CÓ DẤU «SAT PHƯƠNG» (buildChartBrief luôn ghi có dấu,
  //   src/engine/ai.js) — đợt 2 lỡ đổi thành «SAT PHUONG» không dấu → mục này chết trên brief
  //   thật (0/325 lá, HEAD bắt 325/325 — p6.mjs). Cờ 'i' + \s+ cho khoan hoá khoảng trắng;
  //   spData giữ nguyên văn từ bf để token hướng hiển thị đúng hoa.
  const satPhuongMatch = bf.match(/SAT\s+PHƯƠNG[^\n]*TỔNG HỢP[^\n]*?:\s*([^\n]+)/i);
  if (satPhuongMatch) {
    const spData = satPhuongMatch[1];
    const badDirs = [];
    // [HF2/A6] tách hướng DÀI-NHẤT-FIRST — «Đông Bắc (…» từng bị cắt thành «Đông» (thứ tự
    //   nhánh cũ «Đông(?: Nam)?» đứng trước «Đông Bắc»), làm hai vế lệch token khi so.
    const dirRe = /(Đông Bắc|Tây Bắc|Đông Nam|Tây Nam|Bắc|Nam|Đông|Tây)\s*\(/g;
    let dm;
    while ((dm = dirRe.exec(spData)) !== null) badDirs.push(dm[1]);
    if (badDirs.length) {
      // [HF2/A6] so hướng qua TOKEN dài-nhất-first trên bản chuẩn hoá (_N, nhất quán HF/A1):
      //   hết SÓT khai viết thường/HOA («nên bắc»/«nên BẮC» — includes() case-sensitive cũ bỏ
      //   sót); hết OAN hướng GHÉP sạch («nên Đông Bắc» từng dính substring «Bắc»). Token lấy
      //   TỪ VỰNG hướng, không substring tự do → «an giấc» v.v. không tạo token giả. Biên trái
      //   là NHÓM CAPTURE bắt ký tự đứng trước (token nằm ở nhóm 2), biên phải là lookahead —
      //   [HF4] KHÔNG dùng lookbehind: Safari < 16.4 văng SyntaxError lúc PARSE cả chunk mà
      //   checkNeo chạy trên browser (src/main.js) → AI chat chết hẳn iPhone cũ (test HF4-A.0).
      const _dirTokenRe = /(^|[^a-zà-ỹđ])(đông\s+bắc|tây\s+bắc|đông\s+nam|tây\s+nam|bắc|nam|đông|tây)(?![a-zà-ỹđ])/gi;
      const _canonDir = (x) => _N(x).replace(/\s+/g, ' ');
      const adviceRe = /(hướng|đầu giường|cửa|bàn|bếp)\s+(?:nên|tốt nhất|hay)\s+([A-Za-zÀ-ỹĐđ ]+?)(?:[\.\,\n]|$)/gi;
      while ((dm = adviceRe.exec(resp)) !== null) {
        const _toks = new Set([...dm[2].matchAll(_dirTokenRe)].map((t) => _canonDir(t[2])));
        for (const bd of badDirs) {
          if (_toks.has(_canonDir(bd))) {
            conflicts.push({ type: 'satPhuongViolate', said: 'khuyên hướng ' + bd, brief: 'hướng ' + bd + ' phạm sát phương năm nay', severity: 'high', note: 'Khuyên hướng phạm sát phương (lỗi #10 type)' });
          }
        }
      }
    }
  }

    // [FP-FIX] AI tự nhận lỗi = cơ chế tự sửa hoạt động — không flag self-correct
  const total = matches.length + conflicts.length;
  const score = total > 0 ? Math.round((matches.length / total) * 100) : null;
  const hasRedFlag = conflicts.some((c) => c.severity === 'critical');
  return { score, matches: matches.length, conflicts: conflicts.slice(0, 10), totalChecked: total, hasRedFlag };
}

/** Helper cho admin display: format 1 conflict thành 1 dòng. */
export function formatConflict(c) {
  if (!c) return '';
  const sev = c.severity === 'critical' ? '🔴' : c.severity === 'high' ? '🟠' : '🟡';
  return sev + ' [' + c.type + '] AI nói: «' + (c.said || '?') + '» — brief: «' + (c.brief || '?') + '»' + (c.note ? ' · ' + c.note : '');
}
