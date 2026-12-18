// ============================================================================
//  HUYỀN QUÁN — Hệ thống đa ngôn ngữ 3 thứ tiếng (Tiếng Việt · English · 中文)
//  - Mặc định: `vi` (thuần Việt 100%, không sót ký tự ngoại ngữ).
//  - Hỗ trợ chuyển đổi tức thì giữa `vi` / `en` / `zh` không cần tải lại trang,
//    đồng bộ cả DOM, thuộc tính trợ năng, tiêu đề trang và toàn bộ texture chữ 3D/2D.
//  - Gói `en` và `zh` nạp lười (dynamic import) để không tốn bộ nhớ trên iOS.
// ============================================================================

import {
  WX_T, GAN_T, ZHI_T, TRI_T, SHAN_T, JIEQI_T, OFFICER_T, GOD_T, PATTERN_T,
  HEX_T, LIUQIN_T, XLR_T, JKJ_T, ZIWEI_T, TONE_T, DIR_T, ALMANAC_T, TAISUI_NAME_T,
  fmtWx, fmtGan, fmtZhi, fmtZodiac, fmtGanZhi, fmtShan, fmtTrigram,
  fmtJieQi, fmtOfficer, fmtGod, fmtHexagram, fmtTone, fmtAlmanac, fmtZhaiGua, fmtDir, fmtTaiSuiName,
  replaceClassicalTerms, cleanVi,
} from './i18n/terms.js';

export {
  WX_T, GAN_T, ZHI_T, TRI_T, SHAN_T, JIEQI_T, OFFICER_T, GOD_T, PATTERN_T,
  HEX_T, LIUQIN_T, XLR_T, JKJ_T, ZIWEI_T, TONE_T, DIR_T, ALMANAC_T, TAISUI_NAME_T,
  fmtWx, fmtGan, fmtZhi, fmtZodiac, fmtGanZhi, fmtShan, fmtTrigram,
  fmtJieQi, fmtOfficer, fmtGod, fmtHexagram, fmtTone, fmtAlmanac, fmtZhaiGua, fmtDir, fmtTaiSuiName,
  replaceClassicalTerms, cleanVi,
};

export const LANGS = ['vi', 'en', 'zh'];
export const LANG_STORAGE_KEY = 'huyenquan:lang';

export const LANG_INFO = {
  vi: { code: 'vi', label: 'Tiếng Việt', hudLabel: 'Việt', locale: 'vi-VN' },
  en: { code: 'en', label: 'English', hudLabel: 'EN', locale: 'en-US' },
  zh: { code: 'zh', label: '中文', hudLabel: '中文', locale: 'zh-CN' },
};

const VALID = new Set(LANGS);

function detectInitialLang() {
  try {
    if (typeof location !== 'undefined' && location.search) {
      const q = new URLSearchParams(location.search).get('lang');
      if (q && VALID.has(q)) return q;
    }
  } catch (e) { /* ignore */ }
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved && VALID.has(saved)) return saved;
    }
  } catch (e) { /* ignore */ }
  return 'vi';
}

let currentLang = detectInitialLang();
const packs = { vi: null, en: null, zh: null };
const loadingPacks = { en: null, zh: null };
const listeners = new Set();
const canvasRegistry = new Set(); // { ref: WeakRef|null, draw: Function }
const observedRoots = new Set();
let applyingDom = false;

// Bảng từ điển lõi cho phần vỏ trang & chuyển ngôn ngữ (sẵn sàng ngay cả trước khi nạp pack)
const CORE_KEYS = {
  'doc.title': {
    vi: 'Huyền Quán Trực Tuyến — đi xem bát tự, phong thủy',
    en: 'Mystic Hall Online — BaZi & Feng Shui Sanctuary',
    zh: '玄馆在线 — 游历八字与风水雅境',
  },
  'doc.title.ios': {
    vi: 'Học Quán — học cổ pháp bát tự, phong thủy',
    en: 'Study Hall — Classical BaZi & Feng Shui',
    zh: '学馆 — 古法八字与风水研习',
  },
  'doc.desc': {
    vi: 'Một gian huyền quán yên tĩnh trên trình duyệt: ngồi bàn thầy lập tứ trụ, xoay la bàn hướng nhà, xin xăm, thắp nhang, uống trà, thả đèn hoa đăng.',
    en: 'A serene browser sanctuary: cast your Four Pillars with the Master, spin the Feng Shui compass, draw fortune sticks, light incense, sip tea, and float lotus lanterns.',
    zh: '一方静谧的东方雅馆：坐于先生案前排盘论四柱、转动风水罗盘、摇签问卜、焚香品茗、放莲花灯。',
  },
  'lang.title': { vi: 'Ngôn ngữ', en: 'Language', zh: '语言设置' },
  'lang.switched': { vi: 'Đã chuyển sang Tiếng Việt.', en: 'Switched to English.', zh: '已切换为中文。' },
  'lang.aria': { vi: 'Chọn ngôn ngữ hiển thị', en: 'Select display language', zh: '选择显示语言' },
  'brand.seal.web': { vi: 'HUYỀN QUÁN', en: 'MYSTIC HALL', zh: '玄 馆' },
  'brand.seal.ios': { vi: 'HỌC QUÁN', en: 'STUDY HALL', zh: '学 馆' },
  'sign.huyenquan': { vi: 'HUYỀN QUÁN', en: 'MYSTIC HALL', zh: '玄 馆' },
  'sign.hocquan': { vi: 'HỌC QUÁN', en: 'STUDY HALL', zh: '学 馆' },
  'sign.hauson': { vi: 'HẬU SƠN', en: 'BACK MOUNTAIN', zh: '后 山' },
  'sign.chutuocthi': { vi: 'CHỢ CHU TƯỚC', en: 'VERMILION MARKET', zh: '朱 雀 市' },
  'sign.thienthe': { vi: 'THIÊN THÊ', en: 'SKY STAIRWAY', zh: '天 梯' },
  'sign.namthienmon': { vi: 'NAM THIÊN MÔN', en: 'SOUTH HEAVEN GATE', zh: '南 天 门' },
  'sign.dao': { vi: 'ĐẠO', en: 'TAO', zh: '道' },
  'sign.menh': { vi: 'MỆNH', en: 'FATE', zh: '命' },
  'sign.vanmenh': { vi: 'VẬN MỆNH', en: 'DESTINY', zh: '运 命' },
  'sign.thaitue': { vi: 'THÁI TUẾ', en: 'TAI SUI', zh: '太 岁' },
  'sign.daituongquan': { vi: 'ĐẠI TƯỚNG QUÂN', en: 'GRAND GENERAL', zh: '大 将 军' },
  'sign.cinema': { vi: 'RẠP CHIẾU BÓNG', en: 'CINEMA', zh: '影 院' },
  'sign.gym': { vi: 'PHÒNG LUYỆN THÂN', en: 'GYMNASIUM', zh: '健 身 馆' },
  'sign.pool': { vi: 'HỒ BƠI', en: 'SWIMMING POOL', zh: '游 泳 池' },
  'sign.thienkimlau': { vi: 'THIÊN KIM LÂU', en: 'GOLDEN TOWER', zh: '天 金 楼' },
  'sign.batquaithanh': { vi: 'BÁT QUÁI THÀNH', en: 'EIGHT TRIGRAMS CITY', zh: '八 卦 城' },
  'coin.heads': { vi: 'Chữ', en: 'Yang', zh: '字' },
  'coin.tails': { vi: 'Hoa', en: 'Yin', zh: '花' },
  'gender.male': { vi: 'Nam', en: 'Male', zh: '男' },
  'gender.female': { vi: 'Nữ', en: 'Female', zh: '女' },
};

export function getLang() {
  return currentLang;
}

export function getLocale() {
  return LANG_INFO[currentLang]?.locale || 'vi-VN';
}

export function L(map, lang = currentLang) {
  if (!map || typeof map !== 'object') return String(map ?? '');
  const v = map[lang] ?? map.vi ?? '';
  return lang === 'vi' ? cleanVi(v) : v;
}

export function t(key, vars = null, lang = currentLang) {
  const rec = CORE_KEYS[key] || packs[lang]?.keys?.[key];
  let out = rec ? (typeof rec === 'string' ? rec : (rec[lang] ?? rec.vi ?? key)) : key;
  if (vars && typeof vars === 'object') {
    for (const [k, v] of Object.entries(vars)) {
      out = out.split(`{${k}}`).join(String(v ?? ''));
    }
  }
  return lang === 'vi' ? cleanVi(out) : out;
}

export async function loadLangPack(lang) {
  if (lang === 'vi' || !VALID.has(lang)) return null;
  if (packs[lang]) return packs[lang];
  if (!loadingPacks[lang]) {
    loadingPacks[lang] = (lang === 'en'
      ? import('./i18n/pack-en.js')
      : import('./i18n/pack-zh.js')
    ).then((m) => {
      packs[lang] = m.default || m;
      return packs[lang];
    }).catch((err) => {
      console.error(`[i18n] Không tải được gói ngôn ngữ ${lang}:`, err);
      loadingPacks[lang] = null;
      return null;
    });
  }
  return loadingPacks[lang];
}

// Dùng trong test hoặc preload đồng bộ khi đã có gói
export function registerLangPack(lang, pack) {
  if (VALID.has(lang)) packs[lang] = pack;
}

export function applyDocumentLang(lang = currentLang, isIos = false) {
  if (typeof document === 'undefined') return;
  try {
    document.documentElement.lang = lang;
    document.documentElement.dataset.hqLang = lang;
    document.title = t(isIos ? 'doc.title.ios' : 'doc.title', null, lang);
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', t('doc.desc', null, lang));
  } catch (e) { /* ignore */ }
}

export async function initLang(preferred = null, isIos = false) {
  const target = (preferred && VALID.has(preferred)) ? preferred : detectInitialLang();
  currentLang = target;
  if (target !== 'vi') await loadLangPack(target);
  applyDocumentLang(target, isIos);
  return target;
}

export async function setLang(nextLang, { persist = true, isIos = false } = {}) {
  if (!VALID.has(nextLang)) return currentLang;
  if (nextLang !== 'vi') await loadLangPack(nextLang);
  const changed = currentLang !== nextLang;
  currentLang = nextLang;
  if (persist) {
    try { localStorage.setItem(LANG_STORAGE_KEY, nextLang); } catch (e) { /* ignore */ }
  }
  applyDocumentLang(nextLang, isIos);
  // 1. Cập nhật lại toàn bộ DOM đã theo dõi
  relocalizeAllRoots();
  // 2. Vẽ lại toàn bộ texture chữ trên Canvas 3D/2D
  redrawAllCanvases();
  // 3. Báo cho các thành phần đăng ký (HUD, Gate, Panel đang mở, Picker...)
  for (const fn of [...listeners]) {
    try { fn(nextLang, changed); } catch (e) { console.error('[i18n] listener error:', e); }
  }
  return nextLang;
}

export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ============================================================================
//  ĐĂNG KÝ CANVAS 3D/2D TỰ ĐỘNG VẼ LẠI KHI ĐỔI NGÔN NGỮ
//  Dùng WeakRef giữ texture (nếu hỗ trợ) để không rò rỉ bộ nhớ trên iOS.
// ============================================================================
export function registerCanvasRedraw(target, drawFn) {
  if (typeof drawFn !== 'function') return () => {};
  try { drawFn(currentLang); } catch (e) { console.error('[i18n] canvas initial draw:', e); }
  const entry = {
    ref: (target && typeof WeakRef !== 'undefined') ? new WeakRef(target) : null,
    target: (target && typeof WeakRef === 'undefined') ? target : null,
    draw: drawFn,
  };
  canvasRegistry.add(entry);
  return () => canvasRegistry.delete(entry);
}

export function redrawAllCanvases() {
  for (const entry of [...canvasRegistry]) {
    if (entry.ref) {
      const obj = entry.ref.deref();
      if (!obj || obj._hqDisposed) {
        canvasRegistry.delete(entry);
        continue;
      }
      try {
        entry.draw(currentLang, obj);
        if ('needsUpdate' in obj) obj.needsUpdate = true;
      } catch (e) { console.error('[i18n] canvas redraw:', e); }
    } else {
      try { entry.draw(currentLang, entry.target); } catch (e) { console.error('[i18n] canvas redraw:', e); }
    }
  }
}

// ============================================================================
//  BỘ DỊCH CHUỖI ĐA TẦNG `tx(input, lang)`
//  1. Nếu `lang === 'vi'`: trả về chuỗi thuần Việt qua `cleanVi`.
//  2. Nếu `lang === 'en'` | `'zh'`:
//     a) Tra khớp chính xác trong pack.exact (phủ toàn bộ UI, dữ liệu thế giới, Chân Nghề, NPC).
//     b) Tra khớp mẫu chuẩn hóa khoảng trắng / dấu ngoặc.
//     c) Áp dụng các quy tắc mẫu có tham số (pack.patterns — số, tên người chơi, ngày tháng, đơn vị).
//     d) Tách chuỗi ghép theo dấu phân cách (` · `, ` — `, ` | `, `\n`, `: `, `, `) rồi dịch từng vế.
//     e) Dịch thuật ngữ cổ học & từ khóa còn lại qua pack.glossary + terms.js.
// ============================================================================
const txCache = { en: new Map(), zh: new Map() };
const MAX_CACHE = 8000;

function cacheGet(lang, key) {
  const m = txCache[lang];
  return m ? m.get(key) : undefined;
}
function cacheSet(lang, key, val) {
  const m = txCache[lang];
  if (!m) return;
  if (m.size >= MAX_CACHE) m.clear();
  m.set(key, val);
}

// Nhận diện chuỗi chỉ là số / biểu tượng / ký hiệu không cần dịch
const NO_TEXT_RE = /^[\s0-9.,:;!?·•—–\-+=/*%()[\]{}<>|\\/@#$^&~`"'«»“”‘’°±×÷✓✗✕▲▼◄►●○◌✦★☆♥♦♣♠\p{Extended_Pictographic}\uFE0F\u200D]+$/u;

function applyCase(template, result) {
  if (!template || !result) return result;
  // Nếu đầu vào toàn chữ hoa (vd tên biển 3D) thì giữ hoa với tiếng Anh
  if (/^[A-ZÀ-Ỹ0-9\s·—\-–:!?.,/()]+$/.test(template) && /[A-ZÀ-Ỹ]/.test(template)) {
    return result.toUpperCase();
  }
  return result;
}

function translateSingle(s, pack, lang) {
  if (!s || NO_TEXT_RE.test(s)) return s;

  // 1. Khớp chính xác
  const exact = pack.exact;
  if (exact) {
    if (Object.prototype.hasOwnProperty.call(exact, s)) return exact[s];
    // Thử chữ thường / chữ hoa đầu câu
    const cap = s[0].toUpperCase() + s.slice(1);
    if (Object.prototype.hasOwnProperty.call(exact, cap)) {
      const hit = exact[cap];
      return lang === 'en' && /^[a-zà-ỹ]/.test(s) ? hit[0].toLowerCase() + hit.slice(1) : hit;
    }
    const low = s.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(exact, low)) {
      const hit = exact[low];
      return lang === 'en' ? applyCase(s, hit) : hit;
    }
    // Thử chuẩn hóa khoảng trắng & bỏ dấu câu cuối
    const norm = s.replace(/\s+/g, ' ').trim();
    if (norm !== s && Object.prototype.hasOwnProperty.call(exact, norm)) return exact[norm];
    const mTrail = norm.match(/^(.+?)([.!?:…]+)$/);
    if (mTrail && Object.prototype.hasOwnProperty.call(exact, mTrail[1])) {
      const tr = exact[mTrail[1]];
      const punct = lang === 'zh' ? mTrail[2].replace(/\./g, '。').replace(/:/g, '：').replace(/\?/g, '？').replace(/!/g, '！') : mTrail[2];
      return tr.endsWith(punct) ? tr : `${tr}${punct}`;
    }
    // Thử bỏ tiền tố biểu tượng cảm xúc (vd: "📜 Bàn Thầy Tử Bình")
    const mEmoji = norm.match(/^([\p{Extended_Pictographic}\uFE0F\u200D✓✗✕⚠●○◌✦★☆←→↑↓▲▼·•]+\s+)(.+)$/u);
    if (mEmoji) {
      const body = translateSingle(mEmoji[2], pack, lang);
      if (body !== mEmoji[2]) return `${mEmoji[1]}${body}`;
    }
    // Thử bỏ ngoặc kép / ngoặc tròn bao quanh
    const mWrap = norm.match(/^([«“"(])(.+)([»”")])$/);
    if (mWrap) {
      const inner = translateSingle(mWrap[2], pack, lang);
      if (inner !== mWrap[2]) {
        const lq = lang === 'zh' ? (mWrap[1] === '(' ? '（' : '「') : (mWrap[1] === '(' ? '(' : '"');
        const rq = lang === 'zh' ? (mWrap[3] === ')' ? '）' : '」') : (mWrap[3] === ')' ? ')' : '"');
        return `${lq}${inner}${rq}`;
      }
    }
  }

  // 2. Quy tắc mẫu có tham số (patterns)
  if (pack.patterns) {
    for (const [re, repl] of pack.patterns) {
      if (re.test(s)) {
        const out = typeof repl === 'function'
          ? s.replace(re, (...args) => repl(...args.slice(0, -2), (sub) => tx(sub, lang)))
          : s.replace(re, repl);
        if (out !== s) return out;
      }
    }
  }

  return s;
}

const VN_DIACRITIC_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

export function tx(input, lang = currentLang) {
  const raw = String(input ?? '');
  if (!raw) return '';
  if (lang === 'vi') return cleanVi(raw);

  const pack = packs[lang];
  if (!pack) return raw;

  const lead = raw.match(/^\s*/)[0];
  const trail = raw.match(/\s*$/)[0];
  const core = raw.trim();
  if (!core || NO_TEXT_RE.test(core)) return raw;

  const cached = cacheGet(lang, core);
  if (cached !== undefined) return `${lead}${cached}${trail}`;

  // Chuẩn hóa bản Việt sạch trước khi tra (để cả chuỗi có Hán từ engine cũng khớp được)
  let out = translateSingle(core, pack, lang);
  let matchedExact = out !== core;

  if (out === core) {
    const cleaned = cleanVi(core);
    if (cleaned !== core) {
      out = translateSingle(cleaned, pack, lang);
      if (out !== cleaned) matchedExact = true;
    }
  }

  // Nếu vẫn chưa khớp cả câu: thử tách theo dòng, dấu " · ", " — ", " | ", "; "
  if (out === core) {
    const seps = ['\n', '  ·  ', ' · ', ' — ', ' – ', ' | ', '; ', ' → ', ' / '];
    for (const sep of seps) {
      if (core.includes(sep)) {
        const parts = core.split(sep);
        const mapped = parts.map((p) => tx(p, lang));
        if (mapped.some((m, i) => m !== parts[i])) {
          const outSep = (lang === 'zh' && sep === '; ') ? '；' : sep;
          out = mapped.join(outSep);
          matchedExact = true;
          break;
        }
      }
    }
  }

  // Danh sách liệt kê phân tách bởi ", " (vd thực đơn, món ăn, tính năng)
  if (out === core && core.includes(', ')) {
    const parts = core.split(', ');
    if (parts.length >= 2 && parts.length <= 12) {
      let exactHits = 0;
      const mapped = parts.map((p) => {
        const pt = p.trim();
        const t1 = translateSingle(pt, pack, lang);
        if (t1 !== pt) { exactHits += 1; return t1; }
        return tx(pt, lang);
      });
      if ((exactHits >= 2 || (parts.length === 2 && exactHits >= 1 && parts.every((p) => p.length <= 36)))
        && mapped.some((m, i) => m !== parts[i])) {
        out = mapped.join(lang === 'zh' ? '、' : ', ');
        matchedExact = true;
      }
    }
  }

  // Thử tách phần "Nhãn: giá trị" hoặc "Tên (giải thích)"
  if (out === core) {
    const mColon = core.match(/^([^:]{2,48}):\s+(.+)$/);
    if (mColon) {
      const k = tx(mColon[1], lang);
      const v = tx(mColon[2], lang);
      if (k !== mColon[1] || v !== mColon[2]) {
        out = lang === 'zh' ? `${k}：${v}` : `${k}: ${v}`;
      }
    }
  }
  if (out === core) {
    const mParen = core.match(/^(.+?)\s*\(([^()]+)\)(.*)$/);
    if (mParen) {
      const a = tx(mParen[1], lang);
      const b = tx(mParen[2], lang);
      const c = mParen[3] ? tx(mParen[3], lang) : '';
      if (a !== mParen[1] || b !== mParen[2] || c !== mParen[3]) {
        out = lang === 'zh' ? `${a}（${b}）${c}` : `${a} (${b})${c}`;
      }
    }
  }

  // Cuối cùng: nếu chưa khớp trọn gói hoặc còn sót chữ Việt / ngoại ngữ, áp dụng bộ thay thế cụm từ + thuật ngữ
  const needsFallback = !matchedExact && (
    VN_DIACRITIC_RE.test(out)
    || out === core
    || (lang === 'en' && /[\u3400-\u9FFF]/.test(out))
    || (lang === 'zh' && /[A-Za-z]/.test(out))
  );
  if (typeof pack.fallback === 'function' && needsFallback) {
    out = pack.fallback(out);
  } else if (lang === 'en' && /[\u3400-\u9FFF]/.test(out)) {
    out = replaceClassicalTerms(out, 'en');
  }

  cacheSet(lang, core, out);
  return `${lead}${out}${trail}`;
}

export function clearTxCache() {
  txCache.en.clear();
  txCache.zh.clear();
}

// ============================================================================
//  TỰ ĐỘNG ĐỊA PHƯƠNG HÓA DOM (MutationObserver + lưu nguyên bản `vi`)
//  Bảo đảm MỌI nút/văn bản/thuộc tính hiển thị trong toàn bộ 288 file game
//  đều chuyển ngôn ngữ tức thì và 0 ký tự lạc ngôn ngữ ở cả 3 chế độ.
// ============================================================================
const origTextMap = new WeakMap(); // TextNode -> original Vietnamese string
const appliedTextMap = new WeakMap(); // TextNode -> last string written by i18n
const origAttrMap = new WeakMap(); // Element -> Map<attrName, original Vietnamese string>
const appliedAttrMap = new WeakMap(); // Element -> Map<attrName, last string written by i18n>
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA']);
const LOCALIZED_ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];

function isSkippedElement(el) {
  let cur = el;
  while (cur && cur.nodeType === 1) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (cur.hasAttribute('data-hq-no-i18n') || cur.hasAttribute('data-hq-lang-picker')) return true;
    cur = cur.parentElement;
  }
  return false;
}

function localizeTextNode(node) {
  if (!node || node.nodeType !== 3) return;
  const parent = node.parentElement;
  if (!parent || parent.hasAttribute('data-hq-key') || isSkippedElement(parent)) return;
  const val = node.nodeValue;
  if (!val || !val.trim()) return;

  let orig = origTextMap.get(node);
  if (orig === undefined) {
    orig = val;
    origTextMap.set(node, orig);
  }
  const next = tx(orig, currentLang);
  if (next !== val) {
    appliedTextMap.set(node, next);
    node.nodeValue = next;
  }
}

function localizeAttributes(el) {
  if (!el || el.nodeType !== 1 || isSkippedElement(el)) return;
  if (el.hasAttribute('data-hq-key')) {
    const key = el.getAttribute('data-hq-key');
    const next = t(key, null, currentLang);
    if (el.textContent !== next) el.textContent = next;
  }
  let map = origAttrMap.get(el);
  let amap = appliedAttrMap.get(el);
  for (const attr of LOCALIZED_ATTRS) {
    if (!el.hasAttribute(attr)) continue;
    const val = el.getAttribute(attr);
    if (!val || !val.trim()) continue;
    if (!map) { map = new Map(); origAttrMap.set(el, map); }
    let orig = map.get(attr);
    if (orig === undefined) {
      orig = val;
      map.set(attr, orig);
    }
    const next = tx(orig, currentLang);
    if (next !== val) {
      if (!amap) { amap = new Map(); appliedAttrMap.set(el, amap); }
      amap.set(attr, next);
      el.setAttribute(attr, next);
    }
  }
}

export function localizeSubtree(root) {
  if (!root || typeof document === 'undefined') return;
  const prev = applyingDom;
  applyingDom = true;
  try {
    if (root.nodeType === 3) {
      localizeTextNode(root);
      return;
    }
    if (root.nodeType === 1) {
      if (isSkippedElement(root)) return;
      localizeAttributes(root);
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n = walker.nextNode();
    while (n) {
      if (n.nodeType === 3) localizeTextNode(n);
      else if (n.nodeType === 1) localizeAttributes(n);
      n = walker.nextNode();
    }
  } finally {
    applyingDom = prev;
  }
}

export function relocalizeAllRoots() {
  if (typeof document === 'undefined') return;
  for (const r of [...observedRoots]) {
    if (!r.isConnected && r !== document.body) {
      observedRoots.delete(r);
      continue;
    }
    localizeSubtree(r);
  }
}

export function installDomAutoLocalizer(root) {
  if (!root || typeof MutationObserver === 'undefined') return () => {};
  if (observedRoots.has(root)) {
    localizeSubtree(root);
    return () => {};
  }
  observedRoots.add(root);
  localizeSubtree(root);
  const obs = new MutationObserver((mutations) => {
    if (applyingDom) return;
    applyingDom = true;
    try {
      for (const m of mutations) {
        if (m.type === 'characterData') {
          const n = m.target;
          if (n.nodeType === 3 && n.parentElement && !isSkippedElement(n.parentElement)) {
            if (n.nodeValue === appliedTextMap.get(n)) continue;
            origTextMap.set(n, n.nodeValue);
            localizeTextNode(n);
          }
        } else if (m.type === 'attributes') {
          const el = m.target;
          if (el.nodeType === 1 && !isSkippedElement(el) && LOCALIZED_ATTRS.includes(m.attributeName)) {
            const cur = el.getAttribute(m.attributeName) || '';
            if (cur === appliedAttrMap.get(el)?.get(m.attributeName)) continue;
            let map = origAttrMap.get(el);
            if (!map) { map = new Map(); origAttrMap.set(el, map); }
            map.set(m.attributeName, cur);
            localizeAttributes(el);
          }
        } else if (m.type === 'childList') {
          for (const added of m.addedNodes) {
            if (added.nodeType === 1 || added.nodeType === 3) localizeSubtree(added);
          }
        }
      }
    } finally {
      applyingDom = false;
    }
  });
  obs.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: LOCALIZED_ATTRS,
  });
  return () => {
    obs.disconnect();
    observedRoots.delete(root);
  };
}

// ============================================================================
//  GIAO DIỆN CHỌN 3 NGÔN NGỮ (Việt · Anh · Trung)
//  Dùng tại Cổng vào, Thanh HUD và Bảng Cài đặt trong Sổ Mệnh.
// ============================================================================
export function createLangPicker({ className = 'hq-lang-bar', onAfterChange = null } = {}) {
  const wrap = document.createElement('div');
  wrap.className = className;
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('data-hq-lang-picker', '1');
  wrap.setAttribute('aria-label', t('lang.aria'));

  const btns = new Map();
  for (const code of LANGS) {
    const info = LANG_INFO[code];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hq-lang-opt';
    b.dataset.lang = code;
    b.textContent = info.label;
    b.onclick = async () => {
      if (getLang() === code) return;
      b.disabled = true;
      try {
        await setLang(code);
        onAfterChange?.(code);
      } finally {
        b.disabled = false;
      }
    };
    wrap.append(b);
    btns.set(code, b);
  }

  const sync = (lang) => {
    wrap.setAttribute('aria-label', t('lang.aria', null, lang));
    for (const [code, b] of btns) {
      const on = code === lang;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    }
  };
  sync(currentLang);
  const off = onLangChange(sync);
  wrap._hqOffLang = off;
  return wrap;
}
