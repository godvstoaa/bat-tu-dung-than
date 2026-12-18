// ============================================================================
//  TEST SUITE: Hệ thống Việt hóa 100% & Đa ngôn ngữ 3 thứ tiếng (vi · en · zh)
//  Chạy: node scripts/test-game-i18n.mjs
// ============================================================================
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  LANGS, LANG_INFO, LANG_STORAGE_KEY,
  getLang, getLocale, initLang, setLang, onLangChange,
  L, t, tx, registerLangPack, registerCanvasRedraw, redrawAllCanvases,
  fmtWx, fmtGanZhi, fmtTaiSuiName, fmtHexagram, fmtJieQi, fmtAlmanac,
  replaceClassicalTerms, cleanVi, clearTxCache,
} from '../src/game/i18n.js';
import packEn from '../src/game/i18n/pack-en.js';
import packZh from '../src/game/i18n/pack-zh.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

registerLangPack('en', packEn);
registerLangPack('zh', packZh);

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
}
async function testAsync(name, fn) {
  await fn();
  passed += 1;
}

const VN_DIACRITIC_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;
const FOREIGN_SCRIPT_RE = /[\u0370-\u03FF\u0400-\u04FF\u0590-\u06FF\u0900-\u097F\u0E00-\u0E7F\u0F00-\u0FFF\u2E80-\u2EFF\u3000-\u303F\u3040-\u30FF\u31C0-\u31EF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/;
const CJK_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
const BANNED_VI_WORDS_RE = /(?<!\p{L})(Online|Offline|Email|WASD|Esc|Click|Panel|Engine|Checkpoint|WebGL|GPU|NPC|VIP|Travertine|Bonsai|Art Deco|Gothic|Mughal|Tudor|Minaret|Chhatri)(?!\p{L})/iu;
const STRAY_EN_IN_ZH_RE = /(?<!\p{L})(Online|Offline|Email|WASD|Esc|Click|Panel|Engine|Settings|Language|Account|Inventory|Wardrobe|Compass|Almanac|Fortune|Master|Street|Market|Garden|Floor|Stage|Shift|Copper|Silver|Gold)(?!\p{L})/iu;

// 1. Core metadata & classical terms
test('3 languages configured cleanly', () => {
  assert.deepEqual(LANGS, ['vi', 'en', 'zh']);
  assert.equal(LANG_INFO.vi.label, 'Tiếng Việt');
  assert.equal(LANG_INFO.en.label, 'English');
  assert.equal(LANG_INFO.zh.label, '中文');
  assert.equal(LANG_INFO.vi.locale, 'vi-VN');
  assert.equal(LANG_INFO.en.locale, 'en-US');
  assert.equal(LANG_INFO.zh.locale, 'zh-CN');
});

test('Classical terms format cleanly in vi / en / zh', () => {
  assert.equal(fmtWx('木', 'vi'), 'Mộc');
  assert.equal(fmtWx('木', 'en'), 'Wood');
  assert.equal(fmtWx('木', 'zh'), '木');

  assert.equal(fmtGanZhi('甲子', 'vi'), 'Giáp Tý');
  assert.ok(!VN_DIACRITIC_RE.test(fmtGanZhi('甲子', 'en')));
  assert.ok(!CJK_RE.test(fmtGanZhi('甲子', 'en')));
  assert.equal(fmtGanZhi('甲子', 'zh'), '甲子');

  assert.ok(!FOREIGN_SCRIPT_RE.test(fmtTaiSuiName('金辨大将军', 'vi')));
  assert.ok(!VN_DIACRITIC_RE.test(fmtTaiSuiName('金辨大将军', 'en')));
  assert.ok(CJK_RE.test(fmtTaiSuiName('金辨大将军', 'zh')));

  assert.ok(!FOREIGN_SCRIPT_RE.test(fmtHexagram('乾', 'vi')));
  assert.ok(!VN_DIACRITIC_RE.test(fmtHexagram('乾', 'en')));
  assert.ok(CJK_RE.test(fmtHexagram('乾', 'zh')));

  assert.ok(!FOREIGN_SCRIPT_RE.test(fmtJieQi('立春', 'vi')));
  assert.ok(!VN_DIACRITIC_RE.test(fmtJieQi('立春', 'en')));
  assert.equal(fmtJieQi('立春', 'zh'), '立春');

  assert.ok(!FOREIGN_SCRIPT_RE.test(fmtAlmanac('嫁娶', 'vi')));
  assert.ok(!VN_DIACRITIC_RE.test(fmtAlmanac('嫁娶', 'en')));
  assert.equal(fmtAlmanac('嫁娶', 'zh'), '嫁娶');
});

test('cleanVi removes all foreign scripts and stray foreign UI words', () => {
  const dirty = [
    'Mộc (木) · Giáp Tý (甲子) · 坎 (Khảm)',
    'Chơi Online · click nút WASD · bấm Esc · nhập Email',
    'Điểm VIP · hỏi NPC · trợ lý AI · mở panel · lỗi WebGL',
    'Chữ Thái กขค · Chữ Tạng ཀཁག · Chữ Nga землю · 全角！',
  ];
  for (const s of dirty) {
    const out = cleanVi(s);
    assert.ok(!FOREIGN_SCRIPT_RE.test(out), `Foreign script leaked in cleanVi("${s}") -> "${out}"`);
    assert.ok(!BANNED_VI_WORDS_RE.test(out), `Banned word leaked in cleanVi("${s}") -> "${out}"`);
  }
});

// 2. Pack integrity: every exact value in packEn & packZh obeys strict script rules
test('EN pack exact table has 0 Vietnamese diacritics and 0 CJK characters', () => {
  const leaks = [];
  for (const [k, v] of Object.entries(packEn.exact)) {
    if (k === 'Tiếng Việt' || k === '中文') continue;
    if (VN_DIACRITIC_RE.test(v) || CJK_RE.test(v)) {
      leaks.push(`${k} => ${v}`);
      if (leaks.length >= 20) break;
    }
  }
  assert.equal(leaks.length, 0, `EN exact leaks:\n${leaks.join('\n')}`);
});

test('ZH pack exact table has 0 Vietnamese diacritics and 0 stray English UI words', () => {
  const leaks = [];
  for (const [k, v] of Object.entries(packZh.exact)) {
    if (k === 'Tiếng Việt' || k === 'English') continue;
    if (VN_DIACRITIC_RE.test(v) || STRAY_EN_IN_ZH_RE.test(v)) {
      leaks.push(`${k} => ${v}`);
      if (leaks.length >= 20) break;
    }
  }
  assert.equal(leaks.length, 0, `ZH exact leaks:\n${leaks.join('\n')}`);
});

// 3. Key gameplay & UI string translations across all 3 languages
const SAMPLE_STRINGS = [
  'HUYỀN QUÁN',
  'HỌC QUÁN',
  'BÁT QUÁI THÀNH',
  'THIÊN KIM LÂU',
  'CHỢ CHU TƯỚC',
  'NAM THIÊN MÔN',
  'Sổ Mệnh',
  'Bàn Thầy',
  'La Bàn',
  'Xin Xăm',
  'Gieo Quẻ',
  'Lịch Ngày',
  'Địa Điểm',
  'Kho Đồ',
  'Tàng Y Các',
  'Bản Đồ',
  'Chân Nghề',
  'Cài đặt',
  'Tài khoản',
  '3 lượng vàng 4 lượng bạc',
  '15 đồng 5 hào',
  '0Đ',
  '3V 4B',
  'Cấp 12',
  '✦ 120 Phúc Khí',
  '💎 45 Ngọc',
  'Bước 2/5 · Xem Dụng Thần',
  'Thẻ số 28',
  'Đang cháy · còn 04:30',
  'Hôm nay đã làm đủ 3 ca. Nghỉ ngơi đã, mai làm tiếp.',
  'Đã mua «Áo Gấm Thanh Long»',
  'Không đủ tiền (cần 500 đồng).',
  'Về nhà — phong thủy 86/100 · +25 Phúc Khí',
  'Nhật chủ Giáp Mộc sinh tháng Dần, đắc lệnh thân vượng, nên lấy Kim làm Dụng thần.',
  'Cổng Đại Vận Giáp Tuất',
  'Khâu 2/4',
  'Nhịp đã dùng 3/8',
  'Đang dựng Bát Quái Thành…',
  'Năm 2026 · vị thứ 43/60 · Văn Triết Đại Tướng Quân',
  '🧭 Tân thủ 1/4 · Hỏi thầy Tử Bình',
  '(còn 30 tới Khách Quen)',
  'Quán rượu gần nhất',
  'Cơm bình dân, Bánh bao, Mì nước, Bát nước thảo mộc',
];

test('All sample UI & gameplay strings translate cleanly across vi / en / zh', () => {
  clearTxCache();
  for (const s of SAMPLE_STRINGS) {
    const vi = tx(s, 'vi');
    const en = tx(s, 'en');
    const zh = tx(s, 'zh');

    assert.ok(vi.length > 0, `Empty vi for "${s}"`);
    assert.ok(!FOREIGN_SCRIPT_RE.test(vi), `VI foreign script leak: "${s}" -> "${vi}"`);
    assert.ok(!BANNED_VI_WORDS_RE.test(vi), `VI banned word leak: "${s}" -> "${vi}"`);

    assert.ok(en.length > 0, `Empty en for "${s}"`);
    assert.ok(!VN_DIACRITIC_RE.test(en), `EN VN-diacritic leak: "${s}" -> "${en}"`);
    assert.ok(!CJK_RE.test(en), `EN CJK leak: "${s}" -> "${en}"`);
    assert.ok(!/\$[1-9]/.test(en), `EN raw regex placeholder leak: "${s}" -> "${en}"`);

    assert.ok(zh.length > 0, `Empty zh for "${s}"`);
    assert.ok(!VN_DIACRITIC_RE.test(zh), `ZH VN-diacritic leak: "${s}" -> "${zh}"`);
    assert.ok(!STRAY_EN_IN_ZH_RE.test(zh), `ZH stray EN leak: "${s}" -> "${zh}"`);
    assert.ok(!/\$[1-9]/.test(zh), `ZH raw regex placeholder leak: "${s}" -> "${zh}"`);
    assert.ok(CJK_RE.test(zh), `ZH missing CJK characters: "${s}" -> "${zh}"`);
  }
  // Guard against double-translating already-English UI toasts
  assert.equal(tx('Switched to English.', 'en'), 'Switched to English.');
});

// 4. Runtime state, persistence, listeners, and Canvas redraw callbacks
await testAsync('setLang persists, notifies listeners, and triggers registered Canvas redraws', async () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };

  const events = [];
  const offListener = onLangChange((lang) => events.push(lang));

  let canvasDraws = [];
  const dummyTex = { needsUpdate: false };
  const offCanvas = registerCanvasRedraw(dummyTex, (lang) => {
    canvasDraws.push(lang);
  });

  await initLang('vi');
  assert.equal(getLang(), 'vi');
  assert.equal(getLocale(), 'vi-VN');

  await setLang('en');
  assert.equal(getLang(), 'en');
  assert.equal(getLocale(), 'en-US');
  assert.equal(store.get(LANG_STORAGE_KEY), 'en');
  assert.equal(dummyTex.needsUpdate, true);
  assert.equal(t('doc.title'), 'Mystic Hall Online — BaZi & Feng Shui Sanctuary');

  dummyTex.needsUpdate = false;
  await setLang('zh');
  assert.equal(getLang(), 'zh');
  assert.equal(getLocale(), 'zh-CN');
  assert.equal(store.get(LANG_STORAGE_KEY), 'zh');
  assert.equal(dummyTex.needsUpdate, true);
  assert.equal(t('doc.title'), '玄馆在线 — 游历八字与风水雅境');

  await setLang('vi');
  assert.equal(getLang(), 'vi');
  assert.equal(store.get(LANG_STORAGE_KEY), 'vi');
  assert.deepEqual(events, ['en', 'zh', 'vi']);
  assert.deepEqual(canvasDraws.slice(-3), ['en', 'zh', 'vi']);

  offCanvas();
  offListener();
  delete globalThis.localStorage;
});

// 5. Static audit of game.html (zero foreign scripts & zero banned foreign UI text)
test('game.html contains 0 foreign script characters and 0 banned UI words', () => {
  const html = fs.readFileSync(path.join(ROOT, 'game.html'), 'utf8');
  // Strip style/script blocks
  const visible = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  assert.ok(!FOREIGN_SCRIPT_RE.test(visible), `Foreign script found in game.html: ${visible}`);
  assert.ok(!BANNED_VI_WORDS_RE.test(visible), `Banned UI word found in game.html: ${visible}`);
});

console.log(`test-game-i18n: PASS (${passed} suites)`);
