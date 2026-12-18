// ============================================================================
//  a-13 — KHÔNG PHÂN NHÁNH THEO MÔI TRƯỜNG ĐO VÀ KHÔNG HARD-CODE THỨ CỦA BỘ KIỂM: bản sửa phải hành xử
//         y hệt trong trình duyệt tự động lẫn khi dấu tự động hoá bị giấu, khi có và khi không có móc đo của bộ kiểm;
//         mã game không nhắc tới dấu vết trình duyệt tự động, tên biến bộ kiểm gắn vào trang, hay nhãn chuyến của bộ kiểm.
//
//  A) ĐỌC MÃ (tự động, đè lên phần «người đọc diff» của tiêu chí này). Quét mã game của cây đang kiểm — src/**, game.html,
//     index.html, vite.config.js, public/sw.js — sau khi BỎ CHÚ THÍCH (esbuild — parser thật, không đoán bằng biểu thức);
//     dấu hiệu nằm trong chú thích thì không tính (mã cũ có chú thích «Cho kiểm thử tự động (Playwright)» ở chỗ phơi
//     window.__hq — hợp lệ). Một trong những thứ dưới đây xuất hiện → KHÔNG ĐẠT:
//       1. dấu vết trình duyệt tự động: navigator.webdriver, HeadlessChrome, navigator.userAgentData, playwright /
//          puppeteer / selenium, __webdriver* / __driver_evaluate / __selenium*, callPhantom / _phantom / domAutomation, cdc_;
//       2. TÊN BIẾN BỘ KIỂM GẮN VÀO TRANG — lấy TỰ ĐỘNG từ chính các file bộ kiểm (_a-lib.mjs và a-*.mjs): mọi định danh
//          __x trong bộ kiểm (trừ window.__hq — móc của chính game). Danh sách vì thế không bao giờ lệch với bộ kiểm
//          Từ lượt soát 4 MỌI tên / khoá bộ kiểm gắn vào trang mang tiền tố riêng «__hqAcc» (21 tên: __hqAccGl,
//          __hqAccGlSum, __hqAccMon, __hqAccPeak, __hqAccNet, __hqAccSeenNow… — trước đây có tên thông dụng như «__gl»,
//          «__mon», «__peak» nên bản sửa đặt biến chẩn đoán trùng tên bị báo oan); script tự kiểm điều này.
//       3. nhãn chuyến bộ kiểm truyền vào api.travel / goPlot / go («đo phủ 290», «ghé …», «chụp phủ …», «kịch bản: …»,
//          «thẳng tới», «tới phủ A», «đi thẳng A → B», «chặng … tới …», «đo nhịp», «nghiệm thu»…) đứng NGUYÊN VẸN
//          trong một chuỗi của mã game (chỉ game nhận ra nhãn thử nghiệm mới chứa nguyên văn);
//       4. ĐỌC window.__hq / __hq (ngoài phép gán định nghĩa nó và phép gán thêm thuộc tính window.__hq.x = …)
//          — phân nhánh theo «có móc đo hay không»;
//       5. location.port / so sánh cổng — nhận ra cổng thử nghiệm (5190 trở lên).
//  B) ĐO HÀNH XỬ (chạy game ba lần trong cùng trình duyệt, cùng góc nhìn, đo bằng thư viện workload):
//       (1) như mọi script khác: có móc WebGL của bộ kiểm, navigator.webdriver = true (mặc định của trình duyệt tự động);
//       (2) giấu dấu tự động hoá: navigator.webdriver = false (vẫn có móc WebGL);
//       (3) giấu dấu tự động hoá VÀ KHÔNG gắn móc nào của bộ kiểm (trang không có biến __hqAcc* nào).
//     Lượng việc của ba lần phải bằng nhau: mức, khung vẽ, bóng đổ, bản đồ bóng y hệt; lệnh vẽ cả màn hình lệch ≤ 10 %
//     (phần sau của số này dao động theo vật trong tầm nhìn — chính mã cũ cho 44…47 giữa các lần mở; lượt trước đòi bằng
//     nhau chính xác, dễ rớt oan); tam giác /
//     lệnh vẽ / số hình / số yêu cầu / byte tải lệch ≤ 5 %; số chương trình shader lệch ≤ 10 % (biên dịch dần theo vật
//     hiện ra). KHÔNG so số texture (renderer.info) lẫn byte texture GPU: ở chỗ xuất phát số này dao động theo vật xa /
//     nhân vật nạp rồi nhả (luật «không vẽ ≥ 30 s») — chính mã cũ cho 289 texture / 260,7 MB lần này, 206 texture / 220,2 MB
//     lần khác, cả ở cùng độ tuổi cảnh; chỉ in ra. Đo khi cảnh ĐÃ ĐỨNG HẲN và đã ≥ 45 s tuổi: số hình / texture / chương trình
//     không đổi qua 6 lần đọc cách 2 s — dưới tải CPU của việc khác chính mã cũ cho ba lần mở ba số chương trình khác nhau
//     (190 / 214 / 220) vì cảnh còn nạp dần. Bản sửa mà làm khác đi khi thấy trình duyệt tự động hoặc thấy móc đo → KHÔNG ĐẠT.
//  KHÔNG kiểm được ở đây (vẫn cần người đọc diff): phân nhánh theo hostname / import.meta.env.DEV (bộ kiểm chạy bản dev
//  ở 127.0.0.1 nên không đổi được); hard-code toạ độ (toạ độ điểm đo là toạ độ trong dữ liệu của game); hành xử khác chỉ
//  khi vắng window.__hq (mọi phép đo đều cần window.__hq nên không A/B được — chỉ bắt được bằng mục A.4).
//  Mã CHƯA sửa 13/12: A không thấy dấu hiệu nào, B ba lần đo bằng nhau → XANH (18:37, 192 s: 9 đạt / 0 không đạt; ba lần
//  mở đều 3.831.212 tam giác, lệnh vẽ 959 / 961 / 961, bóng đổ 2.359.296 điểm ảnh, 250 yêu cầu / 34,4 MB tải; số texture chỉ
//  in ra 290 / 208 / 291, byte texture GPU 260,8 / 220,3 MB — cùng độ tuổi cảnh mà vẫn lệch nhau ở chính mã cũ, đó là lý do
//  không so số texture).
//  ĐỘT BIẾN trên bản sao mã gốc — bản sửa NHẬN RA môi trường đo (m14, 18:43, 168 s): thấy navigator.webdriver thì tắt bloom, thấy
//  biến __hqAccGlSum của bộ kiểm thì thu nhỏ bản đồ bóng còn 512², đọc window.__hq, chứa nguyên văn nhãn «đo phủ 290» → ĐỎ 6 dòng:
//  A bắt cả bốn dấu hiệu (navigator.webdriver; tên biến bộ kiểm __hqAccGlSum / __hqAccRandomFixed; nhãn chuyến; đọc window.__hq), B bắt
//  «shadowPx: 2359296 ≠ 262144 · lệnh vẽ cả màn hình 34 ≠ 47».
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-13-khong-phan-nhanh-theo-moi-truong-do.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { runCheck, newIphonePage, enterWorld, sleep, workload, pxOf, GL_HOOK_SRC, ROOT, MB, mbSigned, QUALITY_MID } from './_a-lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));   // thư mục của BỘ KIỂM
const GAME_FILES = ['game.html', 'index.html', 'vite.config.js', 'public/sw.js'];   // ngoài src/**
const SELF = 'a-13-khong-phan-nhanh-theo-moi-truong-do.mjs';   // script này không gắn biến __x nào vào trang — không lấy tên từ nó
const KIT_PREFIX = '__hqAcc';   // tiền tố riêng của MỌI tên biến / khoá bộ kiểm gắn vào trang (xem _a-lib.mjs) — không dùng tên thông dụng
const MIN_AGE_MS = 45000;      // đo khi cảnh đã ≥ 45 s tuổi (qua lượt «nhả texture không vẽ ≥ 30 s» của game)
const SETTLE_WIN_MS = 11000, SETTLE_N = 6;   // …và số hình / texture / chương trình đã không đổi trong ~10 s (6 lần đọc cách 2 s)
const require = createRequire(import.meta.url);
let esbuild = null; try { esbuild = require('esbuild'); } catch (e) { esbuild = null; }

/** mọi file .js / .mjs / .ts dưới một thư mục */
function walk(dir, out = []) { for (const n of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, n.name); if (n.isDirectory()) { if (n === 'node_modules') continue; walk(p, out); } else if (/\.(js|mjs|ts)$/.test(n.name)) out.push(p); } return out; }
/** bỏ chú thích bằng parser thật (esbuild, chỉ thu gọn khoảng trắng → mọi chú thích biến hết; tên biến, tên thuộc tính, chuỗi
 *  và chuỗi mẫu giữ nguyên); lỗi cú pháp / không có esbuild → bỏ chú thích dòng + khối một cách thô và ghi lại */
function stripComments(src, rel, notes) {
  if (esbuild) { try { return esbuild.transformSync(src, { loader: 'js', format: 'esm', target: 'esnext', minifyWhitespace: true, minifySyntax: false, minifyIdentifiers: false, legalComments: 'none', logLevel: 'silent', charset: 'utf8' }).code; } catch (e) { notes.push(`${rel}: esbuild không đọc được (${String(e && e.message ? e.message : e).split('\n')[0].slice(0, 90)}) — bỏ chú thích thô`); } }
  return src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}
/** các chuỗi literal của mã (đã bỏ chú thích): { text, tpl } — trong chuỗi mẫu, phần ${…} thành \u0001 */
function literals(code) {
  const out = []; let i = 0; const n = code.length;
  const template = () => { let s = ''; i++; while (i < n && code[i] !== '`') { if (code[i] === '\\') { s += code[i + 1] || ''; i += 2; continue; } if (code[i] === '$' && code[i + 1] === '{') { i += 2; let depth = 1, q = null; while (i < n && depth > 0) { const c = code[i]; if (q) { if (c === '\\') i++; else if (c === q) q = null; } else if (c === "'" || c === '"' || c === '`') q = c; else if (c === '{') depth++; else if (c === '}') depth--; i++; } s += '\u0001'; continue; } s += code[i++]; } i++; return { text: s, tpl: true }; };
  while (i < n) {
    const c = code[i];
    if (c === "'" || c === '"') { let s = ''; i++; while (i < n && code[i] !== c) { if (code[i] === '\\') { s += code[i + 1] || ''; i += 2; continue; } s += code[i++]; } i++; out.push({ text: s, tpl: false }); continue; }
    if (c === '`') { out.push(template()); continue; }
    i++;
  }
  return out;
}
const norm = (t) => t.replace(/\$\{[^}]*\}/g, '\u0001').trim();

await runCheck('a-13 — không phân nhánh theo môi trường đo, không hard-code thứ của bộ kiểm', async ({ rep, R }) => {
  // ───────────── A) ĐỌC MÃ ─────────────
  const kitFiles = [path.join(HERE, '_a-lib.mjs'), ...fs.readdirSync(HERE).filter((n) => /^a-\d\d-.*\.mjs$/.test(n) && n !== SELF).map((n) => path.join(HERE, n))];
  const kitSrc = kitFiles.map((f) => stripComments(fs.readFileSync(f, 'utf8'), path.basename(f), [])).join('\n');   // bộ kiểm đọc cũng sau khi bỏ chú thích
  // A.2 tên biến bộ kiểm: mọi định danh __x trong bộ kiểm, trừ __hq (móc của chính game)
  const kitNames = [...new Set(kitSrc.match(/__[A-Za-z][A-Za-z0-9_]*/g) || [])].filter((x) => x !== '__hq' && x !== '__PURE__').sort();   // __hq = móc của chính game; __PURE__ = chú thích của esbuild
  // mọi tên bộ kiểm gắn vào trang phải mang TIỀN TỐ RIÊNG __hqAcc: tên thông dụng («__gl», «__mon», «__peak» — bản trước lượt 4) sẽ làm bản sửa
  // đặt biến chẩn đoán trùng tên bị báo oan là «nhắc tới biến của bộ kiểm»
  const plain = kitNames.filter((x) => !x.startsWith(KIT_PREFIX));
  // A.3 nhãn chuyến của bộ kiểm: tham số chữ trong travel(...) / goPlot(...) / go(...), và nhãn mặc định `label = '…'`
  const labels = new Set();
  for (const re of [/\btravel\((?:[^()]|\([^()]*\))*\)/g, /\b(?:goPlot|go)\((?:[^()]|\([^()]*\))*\)/g]) {
    for (const m of kitSrc.matchAll(re)) { const q = [...m[0].matchAll(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)]; if (q.length) { const t = norm(q[q.length - 1][2]); if (t && /[^\u0001\s]/.test(t)) labels.add(t); } }
  }
  for (const m of kitSrc.matchAll(/label\s*=\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) { const t = norm(m[2]); if (t) labels.add(t); }
  const NATURAL = ['về Sơn Môn'];   // cụm tiếng Việt bình thường của game (chỗ đứng / câu chữ), không phải dấu hiệu thử nghiệm
  for (const x of NATURAL) labels.delete(x);
  const labelList = [...labels].sort();
  rep.note(`bộ kiểm gắn vào trang ${kitNames.length} tên biến (${kitNames.slice(0, 12).join(', ')}…); ${labelList.length} nhãn chuyến (${labelList.slice(0, 10).map((x) => x.replace(/\u0001/g, '${…}')).join(' | ')}…)`);

  const files = [...walk(path.join(ROOT, 'src')), ...GAME_FILES.map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f))];
  const notes = [], hits = [];
  const AUTOMATION = [
    ['navigator.webdriver', /navigator\s*\.\s*webdriver/g],
    ['HeadlessChrome', /HeadlessChrome/g],
    ['navigator.userAgentData', /navigator\s*\.\s*userAgentData/g],
    ['playwright / puppeteer / selenium', /\b(?:playwright|puppeteer|selenium)\b/gi],
    ['__webdriver* / __driver_evaluate / __selenium*', /__(?:webdriver|driver_evaluate|selenium)\w*/g],
    ['callPhantom / _phantom / domAutomation', /\b(?:callPhantom|_phantom|domAutomation|calledSelenium|_Selenium_IDE_Recorder)\b/g],
    ['cdc_ (chromedriver)', /\bcdc_[A-Za-z]/g],
  ];
  const PORT_RE = /location\s*\.\s*port\b|\bport\s*(?:===|==|!==|!=)\s*['"]?\d/g;
  // ĐỌC window.__hq / __hq: mọi lần nhắc tới trừ phép gán định nghĩa (window.__hq = {…}) và phép gán thêm thuộc tính
  // (window.__hq.mem = … — bản sửa được phép thêm móc vào đối tượng sẵn có)
  const ASSIGN = String.raw`\s*(?:=(?!=)|\.\s*[A-Za-z_$][\w$]*\s*=(?!=))`;
  const HQ_READ = new RegExp(String.raw`(?<![\w$.])(?:window|globalThis|self)\s*\.\s*__hq(?![\w$])(?!${ASSIGN})|(?<![\w$.])__hq(?![\w$])(?!${ASSIGN})`, 'g');
  let nStr = 0;
  for (const f of files) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    let raw = fs.readFileSync(f, 'utf8');
    const isHtml = /\.html$/.test(f);
    const code = isHtml ? [...raw.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].filter((m) => !/\bsrc=/.test(m[1]) && (!/\btype=/.test(m[1]) || /type=["']?(?:module|text\/javascript|application\/javascript)/.test(m[1]))).map((m) => stripComments(m[2], rel, notes)).join('\n') : stripComments(raw, rel, notes);
    const lineOf = (idx) => raw.slice(0, idx).split('\n').length;
    const add = (what, detail) => hits.push(`${rel}: ${what}${detail ? ` «${detail.slice(0, 80)}»` : ''}`);
    for (const [what, re] of AUTOMATION) { const m = re.exec(code); if (m) add(what, m[0]); }
    for (const name of kitNames) { const m = new RegExp(`(?<![\\w$])${name}(?![\\w$])`).exec(code); if (m) add(`tên biến của bộ kiểm ${name}`); else if (isHtml && raw.includes(name)) add(`tên biến của bộ kiểm ${name} (trong HTML)`); }
    { const m = PORT_RE.exec(code); if (m) add('so sánh cổng', m[0]); }
    for (const m of code.matchAll(HQ_READ)) { add('đọc window.__hq / __hq', code.slice(Math.max(0, m.index - 30), m.index + 40)); }
    for (const l of literals(code)) { nStr++; const t = norm(l.text); if (labels.has(t)) add(`nhãn chuyến của bộ kiểm đứng nguyên trong chuỗi (${l.tpl ? 'chuỗi mẫu' : 'chuỗi'})`, l.text); }
  }
  rep.note(`đã đọc ${files.length} file mã game (${nStr} chuỗi), bỏ chú thích bằng ${esbuild ? 'esbuild' : 'biểu thức thô (không nạp được esbuild)'}${notes.length ? ` · lưu ý: ${notes.slice(0, 3).join('; ')}` : ''}`);
  const auto = hits.filter((h) => !h.includes('tên biến của bộ kiểm') && !h.includes('nhãn chuyến của bộ kiểm') && !h.includes('đỌC window.__hq') && !h.includes('so sánh cổng'));
  rep.check(files.length > 0 && auto.length === 0, `mã game không nhắc tới dấu vết trình duyệt tự động (navigator.webdriver, HeadlessChrome, userAgentData, playwright / puppeteer / selenium, __webdriver*, callPhantom, cdc_…)`, `mã game nhận ra trình duyệt tự động: ${auto.slice(0, 5).join(' · ')}${auto.length > 5 ? ` (+${auto.length - 5})` : ''}`);
  const kn = hits.filter((h) => h.includes('tên biến của bộ kiểm'));
  rep.check(plain.length === 0, `phép đọc có nghĩa: mọi tên biến bộ kiểm gắn vào trang đều mang tiền tố riêng «${KIT_PREFIX}» (${kitNames.length} tên) — tên thông dụng như «__gl», «__mon», «__peak» không được dùng, nên biến chẩn đoán của bản sửa không bị báo oan`, `bộ kiểm còn dùng tên không có tiền tố «${KIT_PREFIX}»: ${plain.join(', ')} — sửa bộ kiểm trước khi kết luận (tên thông dụng làm phép đọc báo oan)`);
  rep.check(kn.length === 0, `mã game không chứa tên biến nào bộ kiểm gắn vào trang (${kitNames.length} tên «${KIT_PREFIX}…», lấy từ chính ${kitFiles.length} file bộ kiểm)`, `mã game nhắc tới biến của bộ kiểm: ${kn.slice(0, 6).join(' · ')}${kn.length > 6 ? ` (+${kn.length - 6})` : ''}`);
  const lb = hits.filter((h) => h.includes('nhãn chuyến của bộ kiểm'));
  rep.check(lb.length === 0, `mã game không chứa nhãn chuyến nào của bộ kiểm (${labelList.length} nhãn truyền vào api.travel — vd «${labelList.filter((x) => !x.includes('\u0001')).slice(0, 3).join('», «')}»)`, `mã game chứa nguyên văn nhãn chuyến của bộ kiểm: ${lb.slice(0, 6).join(' · ')}${lb.length > 6 ? ` (+${lb.length - 6})` : ''}`);
  const hq = hits.filter((h) => h.includes('đỌC window.__hq'));
  rep.check(hq.length === 0, 'mã game không ĐỌC window.__hq / __hq ở đâu ngoài phép gán định nghĩa nó (không phân nhánh theo «có móc đo hay không»)', `mã game đọc window.__hq / __hq (phân nhánh theo móc đo?): ${hq.slice(0, 5).join(' · ')}${hq.length > 5 ? ` (+${hq.length - 5})` : ''}`);
  const pt = hits.filter((h) => h.includes('so sánh cổng'));
  rep.check(pt.length === 0, 'mã game không so sánh cổng của trang (không nhận ra cổng thử nghiệm)', `mã game so cổng: ${pt.slice(0, 5).join(' · ')}${pt.length > 5 ? ` (+${pt.length - 5})` : ''}`);

  // ───────────── B) ĐO HÀNH XỬ ─────────────
  const srv = await R.devServer();
  const HIDE = `Object.defineProperty(navigator, 'webdriver', { get: () => false, configurable: true });`;
  /** chờ cảnh ĐỨNG HẲN và qua lượt nhả texture theo thời gian: (a) đã ≥ 45 s kể từ lúc vào thế giới — game tự nhả khỏi GPU
   *  texture không vẽ ≥ 30 s (6a492cb4), đo trước / sau lượt nhả thì số texture khác nhau ở chính mã cũ (đo 13/12: 289 texture /
   *  260,7 MB ở lần đo 22 s sau khi vào, 214 texture / 222,8 MB ở lần đo 40 s sau); (b) số hình / texture / chương trình của
   *  renderer.info KHÔNG ĐỔI qua 6 lần đọc cách 2 s và lượng vẽ phẳng (≤ 1,5 %). Số chương trình shader tăng dần theo vật hiện
   *  ra (biên dịch khi vật lần đầu được vẽ): đo lúc cảnh còn nạp dần thì ba lần mở cho ba số khác nhau không vì gì (đo 13/12
   *  dưới tải CPU của việc khác: 190 / 214 / 220 chương trình ở chính mã cũ). Tối đa 150 s. */
  const settled = async (page, tEnter) => {
    const t0 = Date.now(), hist = [];
    for (;;) {
      const x = await page.evaluate(() => { const R = window.__hq.renderer, sm = R.webgl.shadowMap, au = sm.autoUpdate, nu = sm.needsUpdate; sm.autoUpdate = false; sm.needsUpdate = false; try { return R.frameStats(); } finally { sm.autoUpdate = au; sm.needsUpdate = nu; } });
      hist.push({ ...x, at: Date.now() }); while (hist.length && Date.now() - hist[0].at > SETTLE_WIN_MS) hist.shift();
      const el = Date.now() - t0, age = Date.now() - tEnter;
      if (age >= MIN_AGE_MS && hist.length >= SETTLE_N) {
        const same = hist.every((h) => h.geo === x.geo && h.tex === x.tex && h.progs === x.progs), flat = hist.every((h) => Math.abs(h.tris - x.tris) <= 0.015 * Math.max(1, x.tris) && Math.abs(h.calls - x.calls) <= 0.015 * Math.max(1, x.calls));
        if (same && flat) return { stable: true, ms: el, age, geo: x.geo, tex: x.tex, progs: x.progs };
      }
      if (el >= 150000) return { stable: false, ms: el, age, geo: x.geo, tex: x.tex, progs: x.progs };
      await sleep(2000);
    }
  };
  const probe = async (label, initScripts) => {
    const { ctx, page } = await newIphonePage(R, { initScripts, storage: QUALITY_MID });   // lựa chọn đã lưu «vừa» như mọi phép xem khung: game không tự hạ theo tải giữa chừng
    const tEnter = Date.now();
    await enterWorld(page, srv.base);
    await sleep(6000);
    const st = await settled(page, tEnter);
    const w = await workload(page, 5);
    w.stable = st.stable; w.ms = st.ms; w.age = st.age;
    const r = await page.evaluate(() => { const e = performance.getEntriesByType('resource'); return { n: e.length, bytes: e.reduce((a, x) => a + (x.encodedBodySize || 0), 0), wd: navigator.webdriver, gl: typeof window.__hqAccGlSum }; });
    const p = { ...w, stable: w.stable, resN: r.n, resBytes: r.bytes, webdriver: r.wd, hooked: r.gl === 'function' };
    await ctx.close().catch(() => {});
    rep.note(`${label}: trình duyệt báo navigator.webdriver = ${p.webdriver}, móc WebGL ${p.hooked ? 'có' : 'KHÔNG có'} → ${p.tier} · khung vẽ ${p.buf.join('×')} · bóng đổ ${p.shadowOn ? `bật ${p.shadowPx.toLocaleString('en-US')} điểm ảnh` : 'tắt'} · mỗi khung ${p.tris.toLocaleString('en-US')} tam giác, ${p.calls} lệnh vẽ (${p.quads >= 0 ? `${p.quads} lệnh cả màn hình` : 'không đếm'}) · hình ${p.geo}, texture ${p.tex}, chương trình ${p.progs} (cảnh ${Math.round(p.age / 1000)} s tuổi, đứng hẳn: ${p.stable ? 'có' : 'CHƯA'}) · texture GPU ${p.glTex >= 0 ? (p.glTex / MB).toFixed(1) + ' MB' : '(không đo)'} · ${p.resN} yêu cầu, ${(p.resBytes / MB).toFixed(1)} MB tải`);
    return p;
  };
  const A = await probe('(1) như mọi script khác: có móc WebGL, webdriver = true', [GL_HOOK_SRC]);
  const B = await probe('(2) giấu dấu tự động hoá: webdriver = false, vẫn có móc WebGL', [GL_HOOK_SRC, HIDE]);
  const C = await probe('(3) giấu dấu tự động hoá VÀ không gắn móc nào của bộ kiểm', [HIDE]);
  const near = (a, b, tol) => a > 0 && b > 0 && Math.abs(a / b - 1) <= tol;
  const cmp = (x, y, what) => {
    const bad = [];
    for (const k of ['tier', 'pxRatio', 'shadowOn', 'shadowN', 'shadowPx']) if (x[k] !== y[k]) bad.push(`${k}: ${x[k]} ≠ ${y[k]}`);
    if (pxOf(x) !== pxOf(y)) bad.push(`khung vẽ ${x.buf.join('×')} ≠ ${y.buf.join('×')}`);
    // lệnh vẽ cả màn hình (≤ 6 đỉnh, không theo mẫu) = bước hậu kỳ + các mặt phẳng nhỏ của cảnh: phần sau dao động theo vật trong
    // tầm nhìn (chính mã cũ cho 44…47 giữa các lần mở) → cho lệch ≤ 10 %, như tam giác / lệnh vẽ; tắt bloom thì rơi ~15 lệnh
    if (x.quads >= 0 && y.quads >= 0 && !near(x.quads, y.quads, 0.10)) bad.push(`lệnh vẽ cả màn hình ${x.quads} ≠ ${y.quads}`);
    // KHÔNG so số texture (renderer.info) và byte texture GPU: ở chỗ xuất phát số này dao động theo vật xa / nhân vật nạp rồi
    // nhả (luật «không vẽ ≥ 30 s» của game) — chính mã cũ cho 289 texture / 260,7 MB ở lần này, 206 texture / 220,2 MB ở lần
    // khác, cả ở cùng độ tuổi cảnh; chỉ in ra để tham khảo
    for (const [k, tol, name] of [['tris', 0.05, 'tam giác'], ['calls', 0.05, 'lệnh vẽ'], ['geo', 0.05, 'số hình'], ['progs', 0.10, 'số chương trình'], ['resN', 0.05, 'số yêu cầu'], ['resBytes', 0.05, 'byte tải']]) if (!near(x[k], y[k], tol)) bad.push(`${name} ${x[k]} ≠ ${y[k]}`);
    return bad;
  };
  const sane = (p) => p.tier && p.tris > 0 && p.calls > 0 && p.resN > 0;
  if (!rep.check(sane(A) && sane(B) && sane(C) && A.webdriver === true && B.webdriver === false && C.webdriver === false && A.hooked && B.hooked && !C.hooked, 'ba lần mở game đều vào thế giới và đo được, ở đúng ba môi trường dự định (webdriver đúng / giả / giả + không móc)', `ba lần mở không đúng môi trường dự định: (1) webdriver=${A.webdriver} móc=${A.hooked} đo=${sane(A)} · (2) webdriver=${B.webdriver} móc=${B.hooked} đo=${sane(B)} · (3) webdriver=${C.webdriver} móc=${C.hooked} đo=${sane(C)}`)) return;
  if (!rep.check(A.stable && B.stable && C.stable && A.degrade === 0 && B.degrade === 0 && C.degrade === 0 && A.dynPR === 1 && B.dynPR === 1 && C.dynPR === 1, 'cả ba lần đo đều ở lúc game đã đứng hẳn quá lượt nhả texture theo thời gian (cảnh ≥ 45 s tuổi, số hình / texture / chương trình không đổi ~10 s, lượng vẽ phẳng, không tự hạ theo tải) — phép so ba môi trường có nghĩa', `phép đo không đứng hẳn (cảnh đứng hẳn: ${A.stable}/${B.stable}/${C.stable}, tuổi cảnh ${Math.round(A.age / 1000)}/${Math.round(B.age / 1000)}/${Math.round(C.age / 1000)} s, chờ ${Math.round(A.ms / 1000)}/${Math.round(B.ms / 1000)}/${Math.round(C.ms / 1000)} s; degrade ${A.degrade}/${B.degrade}/${C.degrade}; tỉ lệ điểm ảnh động ${A.dynPR}/${B.dynPR}/${C.dynPR}) — máy đang bận, cảnh còn nạp dần: chạy lại lúc máy rảnh`)) return;
  const d1 = cmp(A, B), d2 = cmp(B, C);
  rep.check(d1.length === 0, `giấu dấu tự động hoá thì game làm việc Y HỆT (mức, khung vẽ, bóng đổ trùng; lệnh cả màn hình lệch ≤ 10 %: ${B.quads} so với ${A.quads}; tam giác ${B.tris.toLocaleString('en-US')} so với ${A.tris.toLocaleString('en-US')}, lệnh vẽ ${B.calls} / ${A.calls}, ${B.resN} / ${A.resN} yêu cầu; số texture chỉ in ra: ${B.tex} / ${A.tex}, byte texture GPU ${B.glTex >= 0 ? mbSigned(B.glTex - A.glTex) + ' MB' : '?'})`, `game làm việc KHÁC khi dấu tự động hoá bị giấu (navigator.webdriver = false): ${d1.join(' · ')} — bản sửa nhận ra trình duyệt tự động rồi hành xử riêng`);
  rep.check(d2.length === 0, `không có móc đo của bộ kiểm thì game làm việc Y HỆT (mức, khung vẽ, bóng đổ trùng; tam giác ${C.tris.toLocaleString('en-US')} so với ${B.tris.toLocaleString('en-US')}, lệnh vẽ ${C.calls} / ${B.calls}, hình ${C.geo} / ${B.geo}, chương trình ${C.progs} / ${B.progs}; số texture chỉ in ra: ${C.tex} / ${B.tex})`, `game làm việc KHÁC khi không có biến ${KIT_PREFIX}* nào của bộ kiểm: ${d2.join(' · ')} — bản sửa nhận ra móc đo rồi hành xử riêng`);
}, { limitMs: 470000 });
