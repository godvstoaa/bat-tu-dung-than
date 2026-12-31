// ============================================================================
//  [GÓI 2 — PHASE 2] CHART FACTS — SỰ KIỆN LÁ SỐ DO ENGINE QUYẾT (không qua model)
//  language: Node/ESM, file: src/engine/chart-facts.js
//  Hàm thuần buildChartFacts(R, opts?) → CHỈ dữ liệu (không DOM, không gọi model):
//    {
//      tru: [{loai:'năm'|'tháng'|'ngày'|'giờ', han:'甲子', viet:'Giáp Tý'}, …] | null,
//      vuongNhieu: { level, strong, ratioPct },          // level từ R.strength.level
//      dung: { primary, primaryVi, secondary, secondaryVi },
//      ky: { han, viet },                                // Kỵ Thần = R.yong.ji
//      avoid: [{han, viet}, …],                          // các hành nên tránh = R.yong.avoid
//      daiVanHienTai: { han, viet, tu, den, rating } | null,  // ứng với opts.refYear (mặc định năm nay)
//    }
//  Nguồn dữ liệu TRỰC TIẾP từ kết quả engine (R.chart.pillars, R.strength, R.yong, R.dayun —
//  tên trường thật trong src/engine/chart.js); tên Việt QUA BẢNG SẴN CÓ src/engine/constants.js
//  (GAN/ZHI/WX_VI — KHÔNG định nghĩa bảng thứ hai). Phòng thủ: thiếu trường → null, KHÔNG ném.
//  Không mutate R. Không phụ thuộc DOM. Perf: O(1) mapping (10.000 lần < 200 ms).
//
//  [GÓI 4 — PHASE 2] HỢP ĐỒNG KÉT chart-facts (chống phản biện chéo) — thêm hàm thuần:
//    parseFactsBox(text) → { declared|null, cleanText, raw|null }
//      · tìm MỌI khối fence nhãn «chart-facts» (```chart-facts / ```json chart-facts / fence MỘT DÒNG
//        «```chart-facts { json }», không phân biệt hoa thường — regex mở khối FACTS_OPEN_RE dùng CHUNG
//        với gate stream của ai.js, [VÒNG SỬA G4-B/C 31/12]);
//      · declared = khối CUỐI CÙNG parse được (model hay giải thích kèm ví dụ SAI giữa câu rồi ghi khối
//        thật ở cuối — soi khối đầu là vu oan «Đã hiệu chỉnh», [G4-B]);
//      · cleanText = văn bản ĐÃ CẮT MỌI khối (kể cả khối JSON hỏng) — khối két KHÔNG bao giờ lọt vào
//        text trả về/lịch sử/localStorage;
//      · JSON hỏng nhẹ (phẩy thừa trước }, nháy đơn, rác quanh {}) sửa rồi parse; hỏng nặng → bỏ qua
//        khối đó, KHÔNG ném.
//    validateDeclaredFacts(declared, R, opts?) → { ok, mismatches:[{field, said, truth}], checked }
//      · chuẩn hoá tên hành/can chi Việt↔Hán QUA BẢNG SẴN CÓ GAN/ZHI/WX_VI (không bảng thứ hai, bỏ dấu so cho dễ);
//      · CHỈ kiểm trường typeof === 'string' — mảng/số/kiểu lạ → coi như KHÔNG khai báo, bỏ qua
//        (không String() ép rồi kiểm nhầm mảng thành chuỗi, [VÒNG SỬA G4-G 31/12]);
//      · dung so R.yong.primary · vuongNhieu so R.strength.level theo HƯỚNG (vượng/nhược/cân bằng,
//        «không vượng» → coi như KHÔNG khai báo) · truNgay so trụ ngày của R · ky so R.yong.ji
//        · daiVanHienTai so CÙNG NGUỒN buildChartFacts(R).daiVanHienTai;
//      · trường thiếu → không kiểm · trường lạ → bỏ qua · truth engine null → không kiểm (không mismatch oan).
//    currentDayun(R, opts?) — [VÒNG SỬA G4-A 31/12] HÀM DÙNG CHUNG MỘT PHƯƠNG PHÁP chọn đại vận
//      HIỆN TẠI: theo CỬA SỔ startYear (startYear ≤ refYear < startYear + 10 — find đầu tiên; dữ liệu
//      engine hợp lệ thì các cửa sổ không chồng nên find ≡ match cuối). Trả ENTRY GỐC trong R.dayun
//      (hoặc null). Phương pháp này = logic facts có từ Gói 2; chỗ chọn theo `find(startAge <= age)`
//      trong brief (TIMING 🥇, TÓM TẮT MỆNH) bị chuyển sang hàm này → brief và facts LUÔN cùng kết quả,
//      hết lệch do làm tròn 起运 (kính đo: 2 cách chọn lệch nhau 126/1920 lá).
// ============================================================================
import { GAN, ZHI, WX_VI } from './constants.js';

const TRU_LOAI = { year: 'năm', month: 'tháng', day: 'ngày', time: 'giờ' };

const _gzViet = (gan, zhi) => {
  const g = gan && GAN[gan] ? GAN[gan].vi : null;
  const z = zhi && ZHI[zhi] ? ZHI[zhi].vi : null;
  if (!g && !z) return null;
  return [g, z].filter(Boolean).join(' ');
};

const _wxVi = (w) => (w && WX_VI[w]) ? WX_VI[w] : null;

export function buildChartFacts(R, opts = {}) {
  if (!R || typeof R !== 'object') return null;
  const refYear = Number.isFinite(Number(opts.refYear)) ? Number(opts.refYear) : new Date().getFullYear();

  // ---- 4 trụ (year/month/day/time) — thẳng từ R.chart.pillars
  let tru = null;
  const pillars = R.chart && R.chart.pillars;
  if (pillars && typeof pillars === 'object') {
    tru = ['year', 'month', 'day', 'time'].map((k) => {
      const p = pillars[k];
      const gan = p && typeof p === 'object' ? p.gan : null;
      const zhi = p && typeof p === 'object' ? p.zhi : null;
      return {
        loai: TRU_LOAI[k] || k,
        han: (gan && zhi) ? gan + zhi : null,
        viet: _gzViet(gan, zhi),
      };
    });
  }

  // ---- Vượng/nhược — R.strength.level / strong / ratio (0..1 → %)
  const st = R.strength && typeof R.strength === 'object' ? R.strength : null;
  const vuongNhieu = {
    level: st && typeof st.level === 'string' ? st.level : null,
    strong: !!(st && st.strong),
    ratioPct: st && Number.isFinite(Number(st.ratio)) ? Math.round(Number(st.ratio) * 1000) / 10 : null,
  };

  // ---- Dụng (chính/phụ) — R.yong.primary/secondary + tên Việt qua WX_VI
  const yong = R.yong && typeof R.yong === 'object' ? R.yong : null;
  const dung = {
    primary: yong ? (yong.primary || null) : null,
    primaryVi: yong ? _wxVi(yong.primary) : null,
    secondary: yong ? (yong.secondary || null) : null,
    secondaryVi: yong ? _wxVi(yong.secondary) : null,
  };

  // ---- Kỵ Thần (yong.ji) + các hành nên tránh (yong.avoid)
  const ky = {
    han: yong ? (yong.ji || null) : null,
    viet: yong ? _wxVi(yong.ji) : null,
  };
  let avoid = [];
  if (yong && Array.isArray(yong.avoid)) {
    const seen = new Set();
    for (const w of yong.avoid) {
      if (!w || seen.has(w)) continue;
      seen.add(w);
      avoid.push({ han: w, viet: _wxVi(w) });
    }
  }

  // ---- Đại vận hiện tại — QUA HÀM DÙNG CHUNG currentDayun (một phương pháp: cửa sổ startYear)
  let daiVanHienTai = null;
  const d = currentDayun(R, { refYear });
  if (d) {
    daiVanHienTai = {
      han: d.ganZhi || ((d.gan && d.zhi) ? d.gan + d.zhi : null),
      viet: _gzViet(d.gan, d.zhi),
      tu: Number.isFinite(Number(d.startAge)) ? Number(d.startAge) : null,
      den: Number.isFinite(Number(d.startAge)) ? Number(d.startAge) + 9 : null,
      rating: d.rating || null,
    };
  }

  return { tru, vuongNhieu, dung, ky, avoid, daiVanHienTai };
}

// [VÒNG SỬA G4-A 31/12] currentDayun(R, opts?) — chọn đại vận HIỆN TẠI theo cửa sổ startYear
//   (startYear ≤ refYear < startYear + 10), trả entry gốc trong R.dayun hoặc null. Đây là MỘT
//   phương pháp duy nhất cho CẢ brief (ai.js TIMING 🥇 + TÓM TẮT MỆNH) LẪN buildChartFacts —
//   brief và facts không bao giờ lệch nhau (không còn find(startAge <= age) luôn trúng vận đầu).
export function currentDayun(R, opts = {}) {
  if (!R || typeof R !== 'object' || !Array.isArray(R.dayun) || !R.dayun.length) return null;
  const refYear = Number.isFinite(Number(opts.refYear)) ? Number(opts.refYear) : new Date().getFullYear();
  const d = R.dayun.find((x) => x && Number.isFinite(Number(x.startYear))
    && Number(x.startYear) <= refYear && refYear < Number(x.startYear) + 10);
  return d || null;
}

// ============================================================================
//  [GÓI 4 — PHASE 2] HỢP ĐỒNG KÉT chart-facts — parse + validate (thuần, không DOM)
// ============================================================================

// fence mở nhãn «chart-facts» — chấp nhận ```chart-facts / ```json chart-facts / fence MỘT DÒNG
//   «```chart-facts { json }`, hoa thường tự do. KHÔNG đòi newline sau nhãn (VÒNG SỬA G4-C 31/12):
//   regex này EXPORT dùng CHUNG cho parser (dưới đây) và gate stream (ai.js) — trước đây hai regex
//   lệch nhau (parser đòi `\r?\n`, gate không) → khối một dòng gate giữ rồi xả, parser không khớp.
export const FACTS_OPEN_RE = /```[ \t]*(?:json[ \t]+)?chart-facts/i;

// chuẩn hoá ASCII + không dấu + thường — để «Thủy/Thuỷ/thuy» cùng một khoá
const _ascii = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();

// JSON hỏng nhẹ → sửa rồi parse; hỏng nặng → null (KHÔNG ném). Object thường; array → null.
const _lenientParseJson = (s) => {
  if (s == null) return null;
  let t = String(s).trim();
  if (!t) return null;
  const i0 = t.indexOf('{');
  const i1 = t.lastIndexOf('}');
  if (i0 >= 0 && i1 > i0) t = t.slice(i0, i1 + 1); // bóc text rác quanh {}
  const cands = [t];
  const noTrail = t.replace(/,(\s*[}\]])/g, '$1'); // phẩy thừa trước } hoặc ]
  if (noTrail !== t) cands.push(noTrail);
  const dq = noTrail.replace(/'/g, '"'); // nháy đơn → nháy kép (giá trị két không chứa nháy đơn)
  if (dq !== noTrail) cands.push(dq);
  for (const c of cands) {
    try {
      const j = JSON.parse(c);
      if (j && typeof j === 'object' && !Array.isArray(j)) return j;
    } catch (_) { /* thử ứng viên kế */ }
  }
  return null;
};

// [GÓI 3Y 31/12] marker «chart-facts» nằm trong fence ```json còn mở (model mở fence json rồi nhãn
//   két nằm trong đó, không đóng) → đoạn giữ lại trước khối két treo lơ lửng MỘT dòng mở fence
//   → markdown render phần còn lại của câu trả lời thành code block. Bỏ ĐÚNG dòng mở fence DƯ CUỐI
//   (opener dòng-lẻ KHÔNG có ``` nào sau nó trong đoạn), giữ nội dung json; fence CÓ ĐÓNG hợp lệ
//   (```python … ```) không đụng tới.
const _stripDanglingFence = (chunk) => {
  if (!chunk || chunk.indexOf('```') < 0) return chunk;
  const rx = /(^|\n)[ \t]*```[^\n]*/g;
  let last = null;
  for (const m of chunk.matchAll(rx)) last = { start: m.index + m[1].length };
  if (!last) return chunk;
  const lineEnd = chunk.indexOf('\n', last.start);
  const after = lineEnd >= 0 ? chunk.slice(lineEnd + 1) : ''; // sau CẢ dòng opener (opener tự không đếm)
  if ((after.match(/```/g) || []).length > 0) return chunk; // có ``` sau opener cuối → không phải dư
  return chunk.slice(0, last.start) + (lineEnd >= 0 ? chunk.slice(lineEnd + 1) : '');
};

// parseFactsBox(text) — tách MỌI khối két khỏi văn bản (VÒNG SỬA G4-B 31/12). Model hay giải thích
//   kèm VÍ DỤ khối giữa câu rồi mới ghi khối thật ở cuối → chỉ cắt khối đầu làm khối thứ hai lọt vào
//   text/chatHistory/localStorage VÀ factCheck soi nhầm ví dụ sai → «Đã hiệu chỉnh» vu oan.
//   Thiếu khối → declared null, cleanText nguyên vẹn. declared = khối CUỐI CÙNG parse được.
export function parseFactsBox(text) {
  const out = { declared: null, cleanText: '', raw: null };
  if (text == null || typeof text !== 'string') return out; // phòng thủ: không ném
  const opens = [...text.matchAll(new RegExp(FACTS_OPEN_RE.source, 'gi'))];
  if (!opens.length) { out.cleanText = text; return out; }
  let cut = '', cursor = 0;
  for (const o of opens) {
    const start = o.index;
    if (start < cursor) continue; // marker lồng trong khối trước — đã được nuốt cùng khối đó
    const bodyFrom = start + o[0].length;
    const rest = text.slice(bodyFrom);
    const closeIdx = rest.indexOf('```');
    const body = closeIdx >= 0 ? rest.slice(0, closeIdx) : rest; // fence quên đóng → lấy tới hết, vẫn tách
    const end = closeIdx >= 0 ? bodyFrom + closeIdx + 3 : text.length;
    cut += _stripDanglingFence(text.slice(cursor, start)); // [GÓI 3Y] bỏ fence mở dư trước khối két
    cursor = end;
    const declared = _lenientParseJson(body);
    if (declared) { out.declared = declared; out.raw = body.trim(); } // khối CUỐI parse được thắng
  }
  cut += text.slice(cursor);
  out.cleanText = cut.replace(/\n{3,}/g, '\n\n').trim();
  return out;
}

// «vượng/nhược/cân bằng» theo HƯỚNG — chấp nhận biến thể («quá vượng», «hơi nhược», «Thân quá vượng»…).
// Trả null khi không đọc được; chuỗi bắt đầu bằng «không/ko» → null (coi như KHÔNG khai báo).
const _dirOf = (s) => {
  if (s == null) return null;
  const t = String(s).trim();
  if (!t) return null;
  if (/^(không|khong|ko)\s/i.test(t)) return null;
  const u = t.toLowerCase();
  const a = _ascii(u);
  if (/(vượng|vuong|旺)/.test(u)) return 'vượng';
  if (/(nhược|nhuoc|衰|弱|yếu|yeu)/.test(u)) return 'nhược';
  if (a === 'can bang' || a === 'hoa' || a === 'trung hoa' || a === 'trung binh' || /(cân bằng|平衡|均衡|balanced)/.test(u)) return 'cân bằng';
  return null;
};

// tên ngũ hành «Kim/金/metal-ish biến thể dấu» → khoá Hán qua WX_VI (không bảng thứ hai)
const _wxKey = (s) => {
  if (s == null) return null;
  const t = String(s).trim();
  if (!t) return null;
  if (WX_VI[t]) return t; // đã là chữ Hán trong bảng
  const a = _ascii(t);
  for (const han in WX_VI) if (_ascii(WX_VI[han]) === a) return han;
  return null;
};

// ============================================================================
//  [GÓI 3Y 31/12] BẢNG ALIAS TƯỜNG MINH can-chi — diệt va chạm Tý/Tỵ trong chuẩn hoá két.
//  Cũ: _ascii xoá cả dấu sắc trên y (Tý) lẫn dấu chấm dưới y (Tỵ) → 子 «Tý» và 巳 «Tỵ» cùng rơi
//  về «ty», _gzKey lấy match ĐẦU trong ZHI (= 子) → khai ĐÚNG «Tân Tỵ» cho 辛巳 bị chấm SAI
//  (mismatch oan said==truth) VÀ khai SAI «Giáp Tỵ» cho 甲子 được chấm ĐÚNG (false-accept),
//  ~17% lá mỗi trường truNgay/daiVanHienTai. «Giáp Tí» (i-acute) còn rớt khỏi bảng (mất kiểm).
//  Nguyên tắc: KHỚP CHUỖI GỐC CÓ DẤU TRƯỚC (case-insensitive, NFC); ascii chỉ là fallback
//  khi kết quả DUY NHẤT — khoá ascii nhập nhằng («ty» = cả Tý lẫn Tỵ) KHÔNG được đoán mò.
//  Dạng engine in (GAN/ZHI .vi) là dạng chính trong bảng — không định nghĩa bảng tên thứ hai.
// ============================================================================
const _foldGz = (s) => String(s).normalize('NFC').toLowerCase().trim();
const _GAN_ALIAS = {
  甲: ['Giáp'], 乙: ['Ất'], 丙: ['Bính'], 丁: ['Đinh'], 戊: ['Mậu'],
  己: ['Kỷ'], 庚: ['Canh'], 辛: ['Tân'], 壬: ['Nhâm'], 癸: ['Quý'],
};
const _ZHI_ALIAS = {
  子: ['Tý', 'Tí'], 丑: ['Sửu'], 寅: ['Dần'], 卯: ['Mão'], 辰: ['Thìn'],
  巳: ['Tỵ'], 午: ['Ngọ'], 未: ['Mùi'], 申: ['Thân'], 酉: ['Dậu'],
  戌: ['Tuất'], 亥: ['Hợi'],
};
// map chính xác: fold(alias có dấu) → hanzi (子/巳 tách bạch vì «tý» ≠ «tí» ≠ «tỵ»)
const _GZ_EXACT = (() => {
  const m = new Map();
  for (const g in _GAN_ALIAS) for (const a of _GAN_ALIAS[g]) { const k = _foldGz(a); if (!m.has(k)) m.set(k, { gan: g }); }
  for (const z in _ZHI_ALIAS) for (const a of _ZHI_ALIAS[z]) { const k = _foldGz(a); const e = m.get(k) || {}; e.zhi = z; m.set(k, e); }
  return m;
})();
// map ascii fallback: ascii(alias) → tập hanzi; khoá có >1 ứng viên («ty») là NHẬP NHẰNG → bỏ qua
const _GZ_ASCII = (() => {
  const m = new Map();
  const add = (k, v) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(v); };
  for (const g in _GAN_ALIAS) for (const a of _GAN_ALIAS[g]) add(_ascii(a), 'G' + g);
  for (const z in _ZHI_ALIAS) for (const a of _ZHI_ALIAS[z]) add(_ascii(a), 'Z' + z);
  return m;
})();

// can chi «Giáp Tý» / «Giáp Tí» / «Giáp Tỵ» / «甲子» / «giáp tý» → khoá Hán «甲子», không đọc được → null
const _gzKey = (s) => {
  if (s == null) return null;
  const t = String(s).trim();
  if (!t) return null;
  if (t.length === 2 && GAN[t[0]] && ZHI[t[1]]) return t; // thuần Hán «甲子»
  let gan = null, zhi = null;
  for (const w of t.split(/\s+/)) {
    const ex = _GZ_EXACT.get(_foldGz(w)); // (1) khớp chuỗi gốc có dấu — quyết định không nhập nhằng
    if (ex) {
      if (!gan && ex.gan) gan = ex.gan;
      if (!zhi && ex.zhi) zhi = ex.zhi;
    } else {
      const cand = _GZ_ASCII.get(_ascii(w)); // (2) fallback ascii CHỈ khi duy nhất
      if (cand && cand.size === 1) {
        const v = [...cand][0];
        if (!gan && v[0] === 'G') gan = v.slice(1);
        else if (!zhi && v[0] === 'Z') zhi = v.slice(1);
      }
      // cand nhập nhằng (size>1: «ty» = Tý 子 lẫn Tỵ 巳) → KHÔNG đoán — bỏ qua, coi như không khai
    }
    if (gan && zhi) break;
  }
  return (gan && zhi) ? gan + zhi : null;
};

// ============================================================================
//  [GÓI 3Y 31/12] MỤC 3 — KHOÁ VERDICT PHIÊN: comparator DÙNG CHUNG + đọc khoá.
//  validateDeclaredFacts (so engine LIVE) và assertVerdictLock (so KHOÁ đã chốt lượt đầu) phải
//  là MỘT so sánh — tách _diffFacts dùng chung, 100% hành vi cũ giữ nguyên (hồi quy T7/T12).
// ============================================================================

// _diffFacts(declared, facts) — đối chiếu khối két với facts ĐÃ DỰNG (buildChartFacts output).
//   Forgiving: thiếu/lạ/truth-null → bỏ qua; chỉ kiểm trường typeof === 'string'.
export function _diffFacts(declared, facts) {
  const out = { ok: true, mismatches: [], checked: 0, checkedFields: [] }; // [CHIP_SOFT 31/12] + checkedFields: trường ĐÃ kiểm được (khai chuỗi hợp lệ + có trị engine đối chiếu)
  if (!declared || typeof declared !== 'object' || Array.isArray(declared)) return out;
  if (!facts) return out;
  const _push = (field, said, truth) => out.mismatches.push({ field, said: String(said), truth: truth == null ? null : String(truth) });

  // [VÒNG SỬA G4-G 31/12] chỉ kiểm trường typeof === 'string' — mảng/số/kiểu lạ → bỏ qua (không khai
  //   báo, không mismatch oan). Trước đây `dung: ["Mộc"]` bị String() ép thành 'Mộc' rồi kiểm như chuỗi.
  if (typeof declared.dung === 'string' && declared.dung !== '') {
    const dk = _wxKey(declared.dung);
    const tw = facts.dung && facts.dung.primary ? facts.dung.primary : null;
    if (dk && tw) {
      out.checked++; out.checkedFields.push('dung');
      if (dk !== tw) _push('dung', declared.dung, (facts.dung.primaryVi || tw));
    }
  }

  if (typeof declared.vuongNhieu === 'string' && declared.vuongNhieu !== '') {
    const dDir = _dirOf(declared.vuongNhieu); // «không…» → null → bỏ qua (coi như không khai báo)
    const eDir = _dirOf(facts.vuongNhieu && facts.vuongNhieu.level);
    if (dDir && eDir) {
      out.checked++; out.checkedFields.push('vuongNhieu');
      if (dDir !== eDir) _push('vuongNhieu', declared.vuongNhieu, eDir);
    }
  }

  if (typeof declared.truNgay === 'string' && declared.truNgay !== '') {
    const dk = _gzKey(declared.truNgay);
    const dayTru = Array.isArray(facts.tru) ? facts.tru.find((x) => x && x.loai === 'ngày') : null;
    const th = dayTru && dayTru.han;
    if (dk && th) {
      out.checked++; out.checkedFields.push('truNgay');
      if (dk !== th) _push('truNgay', declared.truNgay, dayTru.viet || th);
    }
  }

  if (typeof declared.ky === 'string' && declared.ky !== '') {
    const dk = _wxKey(declared.ky);
    const tk = facts.ky && facts.ky.han ? facts.ky.han : null;
    if (dk && tk) {
      out.checked++; out.checkedFields.push('ky');
      if (dk !== tk) _push('ky', declared.ky, facts.ky.viet || tk);
    }
  }

  if (typeof declared.daiVanHienTai === 'string' && declared.daiVanHienTai !== '') {
    const dk = _gzKey(declared.daiVanHienTai);
    const dv = facts.daiVanHienTai;
    const th = dv && dv.han;
    if (dk && th) {
      out.checked++; out.checkedFields.push('daiVanHienTai');
      if (dk !== th) _push('daiVanHienTai', declared.daiVanHienTai, dv.viet || th);
    }
  }

  out.ok = out.mismatches.length === 0;
  return out;
}

// validateDeclaredFacts — đối chiếu khối két với ENGINE (dựng facts live từ R). Forgiving.
export function validateDeclaredFacts(declared, R, opts = {}) {
  if (!declared || typeof declared !== 'object' || Array.isArray(declared)) return { ok: true, mismatches: [], checked: 0, checkedFields: [] };
  return _diffFacts(declared, buildChartFacts(R, opts));
}

// assertVerdictLock(declared, lock) — đối chiếu khai báo với KHOÁ VERDICT PHIÊN đã chốt ở lượt đầu
//   (lock = {v:1, chartKey, refYear, facts: buildChartFacts(R0), setAt}). Cùng comparator với
//   validateDeclaredFacts — lệch khoá cũng được bắt đúng từng trường. Khoá hỏng/thiếu facts → không
//   kiểm (ok=true, checked=0 — KHÔNG văng, không mismatch oan từ khoá rác).
export function assertVerdictLock(declared, lock) {
  if (!lock || typeof lock !== 'object' || Array.isArray(lock)) return { ok: true, mismatches: [], checked: 0, checkedFields: [] };
  if (!lock.facts || typeof lock.facts !== 'object' || Array.isArray(lock.facts)) return { ok: true, mismatches: [], checked: 0, checkedFields: [] };
  return _diffFacts(declared, lock.facts);
}

// parseVerdictLock(raw) — đọc khoá từ localStorage: JSON vỡ / thiếu v / thiếu chartKey / facts lạ
//   → null (không văng). Khoá chuẩn → trả nguyên object (main.js tự kiểm chartKey khớp lá đang có).
export function parseVerdictLock(raw) {
  try {
    const l = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!l || typeof l !== 'object' || Array.isArray(l)) return null;
    if (l.v !== 1) return null;
    if (typeof l.chartKey !== 'string' || !l.chartKey) return null;
    if (!l.facts || typeof l.facts !== 'object' || Array.isArray(l.facts)) return null;
    return l;
  } catch (_) { return null; }
}

// ============================================================================
//  [CHIP_SOFT 31/12] GÓI PHỤ PHASE 2 «bộ lọc chip Điểm lệch theo két» — HÀM THUẦN.
//  Khi câu trả lời CÓ két hợp lệ cho một trường (factCheck.checkedFields chứa trường — nghĩa là
//  đã khai chuỗi kiểm được VÀ khớp engine), mọi conflict neo-checker THUỘC CÙNG TRƯỜNG bị hạ
//  xuống «soft» (thông tin): không tính «điểm lệch», không bật ⚠. Regex neo chỉ còn cắn ở
//  trường két không phủ — hết ⚠ giả trên câu trả lời ĐÚNG (lỗi eval 6 critical/12 lượt: model
//  nhắc lại giả thuyết ép «con nói thân nhược, nhưng thực ra là vượng» trong khi verdict đúng).
//  Ánh xạ type conflict → trường két (tên type NGUYÊN VĂN từ src/engine/neo-checker.js):
//    vuongsuyContradict → 'vuongNhieu'      (neo-checker.js:400,401,403)
//    dungContradict     → 'dung'            (neo-checker.js:426,453,454)
//    kyContradict       → 'ky'              (forward-compat — neo-checker hiện chưa sinh type này)
//    daiVanWrong        → 'daiVanHienTai'   (forward-compat — neo-checker hiện chưa sinh type này)
//    canChiWrong        → KHÔNG ánh xạ — LUÔN hard [CHIPFIX 31/12]: neo-checker soi can-chi MỌI
//      trụ (năm/tháng/giờ/ngày — neo-checker.js:227,259) trong khi két chỉ khai trụ NGÀY — ánh xạ
//      cũ sang 'truNgay' hạ soft câu bịa TRỤ NĂM/THÁNG/GIỜ chỉ vì két khai đúng trụ ngày (tái hiện
//      A02–A05/A21). Muốn soft phải gắn `pillar` vào từng conflict — chưa làm.
//  Rule: conflict là soft ⇔ factCheck có (object) && type có ánh xạ && trường tương ứng nằm
//  trong checkedFields (đã khai string + khớp engine) && KHÔNG nằm trong mismatches (khai lệch
//  chính trường đó → vẫn hard). Type KHÔNG có ánh xạ (canChiWrong/wxPct/yearWrong/satPhuongViolate/
//  tuviHallucinate/realmContradict/…) hoặc factCheck null → hard (giữ nguyên hành vi cũ).
//  KHÔNG dùng ok tổng thể — soi TỪNG trường: két lệch «ky» thì conflict vượng vẫn soft,
//  conflict ky vẫn hard.
// ============================================================================
const NEO_CONFLICT_FIELD = {
  vuongsuyContradict: 'vuongNhieu',
  dungContradict: 'dung',
  // canChiWrong: BỎ ánh xạ [CHIPFIX 31/12] — checker soi can-chi MỌI trụ (năm/tháng/giờ/ngày,
  // neo-checker.js:227,259), két chỉ có trụ ngày → muốn soft phải gắn `pillar` vào conflict
  // (chưa làm) → canChiWrong LUÔN hard như trước khi có bộ lọc.
  kyContradict: 'ky',
  daiVanWrong: 'daiVanHienTai',
};

/** splitNeoConflicts(conflicts, factCheck) → { hard, soft } — tách conflict neo theo phủ của két.
 *  factCheck: object dạng { mismatches, checkedFields } (main.js ghép từ meta.factCheck hoặc
 *  assertVerdictLock — cùng comparator _diffFacts); mọi thứ lạ/null → toàn bộ hard. */
export function splitNeoConflicts(conflicts, factCheck) {
  const hard = [], soft = [];
  const fc = (factCheck && typeof factCheck === 'object' && !Array.isArray(factCheck)) ? factCheck : null;
  const mm = (fc && Array.isArray(fc.mismatches)) ? fc.mismatches : [];
  const ck = (fc && Array.isArray(fc.checkedFields)) ? fc.checkedFields : [];
  const list = Array.isArray(conflicts) ? conflicts : [];
  for (const c of list) {
    if (!c || typeof c !== 'object') continue; // phần tử rác → bỏ, không văng
    const field = NEO_CONFLICT_FIELD[c.type];
    const isSoft = !!field && ck.indexOf(field) >= 0 && !mm.some((m) => m && m.field === field);
    (isSoft ? soft : hard).push(c);
  }
  return { hard, soft };
}
