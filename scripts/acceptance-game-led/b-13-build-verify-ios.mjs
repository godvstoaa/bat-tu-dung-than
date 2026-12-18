// ============================================================================
//  b-13 — `npm run build:ios` và `npm run verify:ios` VẪN ĐẠT, bản dựng đủ tệp.
//  · Chạy đúng hai lệnh của repo trong một BẢN SAO của cây (git clone ở thư mục tạm
//    + phần thay đổi chưa commit của cây làm việc được đè lên → y như cây), nên
//    script KHÔNG đụng dist-ios/, public/corpus/, src/ios/corpus-stats.json của cây
//    đang kiểm: chạy song song với các script khác không làm ai đỏ oan.
//  · Sau build: dist-ios/index.html vừa được dựng lại (≥ 10 KB); ≥ 1500 tệp, trong đó
//    ≥ 1000 tệp kho tra cứu (corpus/), ≥ 500 mô hình .glb, ≥ 40 chunk .js. (Ở mã gốc:
//    2522 tệp, 1525 .json, 816 .glb, 70 .js — ngưỡng thấp hơn hẳn để chỉ bắt «bản dựng thiếu».)
//  · Tự khẳng định thêm, KHÔNG ỷ vào verify:ios (nếu verify bị rút bớt kiểm thì vẫn
//    bắt được): trong bản dựng không còn mục nào của danh sách IOS_PRUNE;
//    corpus/index.json ghi đúng số tệp entries; src/ios/corpus-stats.json khớp
//    index; index.html không còn Google Fonts, không còn JSON-LD, title /
//    description mang hướng tra cứu; không chunk .js nào còn URL /api/inbox; còn
//    cờ hasChart và prompt / persona nghiên cứu; dist-ios/index.html CHÍNH THỨC
//    của cây trùng byte với index.html vừa dựng từ cùng mã (bản chính thức đứng
//    đúng mã hiện tại).
//  · Nếu scripts/verify-ios-build.mjs hoặc scripts/ios-artifacts.mjs khác commit gốc,
//    script in ra đúng những dòng kiểm nào bị bỏ / được thêm để người đọc thấy (không
//    tự kết luận được lý do) — việc bớt kiểm có hợp lý không do người kiểm toán đọc
//    diff. Riêng «HTML có data-ios-hide cho module bói» chỉ được báo, không kết luận.
//  · Tiến trình con chạy với mạng ngoài bị chặn — build không gọi production.
//  · TỪ CHỐI chạy khi cwd là CÂY CHÍNH (nơi có sẵn bộ nghiệm thu và nhiều phiên khác
//    đang sửa): phải chạy với cwd = cây gói B.
//  · Đây là CHỐT CHẶN HỒI QUY: vốn đạt từ trước.
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-13-build-verify-ios.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { runCheck, isMainTree, NO_NET, ROOT, tailLines, cloneRepo, overlayWorktree, pruneListOf, gitBaseCommit, baseFile } from './_b-lib.mjs';

const MIN = { files: 1500, corpus: 1000, glb: 500, js: 40, indexBytes: 10240 };
const VERIFY_FILES = ['scripts/verify-ios-build.mjs', 'scripts/ios-artifacts.mjs'];

/** đếm tệp của một thư mục build: tổng, corpus/, .glb, .js, .css và mtime mới nhất */
function measure(dist) {
  const m = { files: 0, bytes: 0, corpus: 0, glb: 0, js: 0, css: 0, hasIndex: false, indexBytes: 0, newest: 0 };
  if (!fs.existsSync(dist)) return m;
  const walk = (d, inCorpus) => {
    let names; try { names = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of names) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p, inCorpus || e.name === 'corpus'); continue; }
      let st; try { st = fs.statSync(p); } catch { continue; }
      m.files++; m.bytes += st.size; if (st.mtimeMs > m.newest) m.newest = st.mtimeMs;
      if (inCorpus) m.corpus++;
      if (e.name.endsWith('.glb')) m.glb++; else if (e.name.endsWith('.js')) m.js++; else if (e.name.endsWith('.css')) m.css++;
    }
  };
  walk(dist, false);
  const idx = path.join(dist, 'index.html');
  m.hasIndex = fs.existsSync(idx); m.indexBytes = m.hasIndex ? fs.statSync(idx).size : 0;
  return m;
}
const lf = (s) => String(s || '').replace(/\r\n/g, '\n');
/** những dòng kiểm (thông điệp của mỗi check(...)) trong một script kiểm build */
const checksOf = (src) => [...lf(src).matchAll(/\bcheck\([^;\n]*?,\s*(?:`([^`]*)`|'([^']*)')\s*\)/g)].map((m) => m[1] || m[2]);

await runCheck('b-13 — build:ios và verify:ios vẫn đạt', async ({ rep, R }) => {
  if (isMainTree()) return rep.fail(`cây đang kiểm (${ROOT}) là CÂY CHÍNH — không dựng build ở đây. Chạy script với cwd = cây gói B.`);
  if (!fs.existsSync(path.join(ROOT, 'package.json'))) return rep.fail('thiếu package.json ở gốc cây — chạy script với cwd = gốc cây gói B');
  if (!fs.existsSync(path.join(ROOT, 'node_modules'))) return rep.fail('cây không có node_modules — không dựng được bản build');

  // (0) hai tệp kiểm của repo có đổi so với commit gốc không — chỉ để báo cho người đọc
  const base = gitBaseCommit();
  if (!base) rep.note('không có commit gốc để so hai tệp kiểm build (scripts/verify-ios-build.mjs, scripts/ios-artifacts.mjs)');
  for (const rel of VERIFY_FILES) {
    const cur = fs.existsSync(path.join(ROOT, rel)) ? lf(fs.readFileSync(path.join(ROOT, rel), 'utf8')) : null;
    const old = base ? baseFile(rel, base) : null;
    if (cur === null || old === null || cur === lf(old)) continue;
    const a = checksOf(old), b = checksOf(cur);
    const dropped = a.filter((x) => !b.includes(x)), added = b.filter((x) => !a.includes(x));
    rep.note(`${rel} KHÁC commit gốc: ${a.length} dòng kiểm → ${b.length}` + (dropped.length ? ` · BỊ BỎ: ${dropped.map((x) => `«${x.slice(0, 70)}»`).join(', ')}` : ' · không bỏ dòng kiểm nào') + (added.length ? ` · THÊM: ${added.map((x) => `«${x.slice(0, 70)}»`).join(', ')}` : '') + ' — việc bớt kiểm có hợp lý không do người kiểm toán đọc diff quyết');
  }

  // (1) bản sao = HEAD + phần chưa commit của cây làm việc
  let copy;
  try { copy = cloneRepo(R, { corpus: false }); } catch (e) { return rep.fail(`không tạo được bản sao của repo: ${e.message}`); }
  let ov;
  try { ov = overlayWorktree(copy); } catch (e) { return rep.fail(`không đè được phần thay đổi chưa commit lên bản sao: ${e.message}`); }
  rep.note(`dựng trong bản sao ở thư mục tạm — KHÔNG đụng dist-ios/, public/corpus/, src/ios/corpus-stats.json của cây (đè lên bản sao ${ov.copied} tệp đang thay đổi chưa commit, bỏ ${ov.removed} tệp đã xoá)`);
  const dist = path.join(copy, 'dist-ios');
  const t0 = Date.now();
  const b = await R.npm('build:ios', { cwd: copy, timeoutMs: 300000, env: NO_NET });
  const secs = Math.round((Date.now() - t0) / 1000);
  rep.check(b.code === 0, 'npm run build:ios thoát mã 0', b.code === 0 ? `${secs} s · «${tailLines(b.out).slice(0, 110)}»` : `mã thoát ${b.timedOut ? '(bị giết vì quá 300 s)' : b.code} · ${secs} s · dòng cuối: «${tailLines(b.out).slice(0, 200)}»`);
  const m = measure(dist);
  const freshBuild = m.newest >= t0 - 2000; // tệp mới nhất của dist-ios được ghi sau khi build bắt đầu
  rep.check(m.hasIndex && m.indexBytes >= MIN.indexBytes && freshBuild, 'dist-ios/index.html vừa được dựng lại (≥ 10 KB)', m.hasIndex ? `${(m.indexBytes / 1024).toFixed(0)} KB · tệp mới nhất cách đây ${Math.round((Date.now() - m.newest) / 1000)} s${freshBuild ? '' : ' — KHÔNG phải của lần build này'}` : 'không có dist-ios/index.html');
  rep.check(m.files >= MIN.files && m.corpus >= MIN.corpus && m.glb >= MIN.glb && m.js >= MIN.js, `bản dựng đủ tệp: ≥ ${MIN.files} tệp (trong đó ≥ ${MIN.corpus} tệp kho tra cứu, ≥ ${MIN.glb} mô hình, ≥ ${MIN.js} chunk .js)`, `${m.files} tệp · ${(m.bytes / 1048576).toFixed(1)} MB · corpus ${m.corpus} tệp · .glb ${m.glb} · .js ${m.js} · .css ${m.css}`);
  const v = await R.npm('verify:ios', { cwd: copy, timeoutMs: 180000, env: NO_NET });
  rep.check(v.code === 0, 'npm run verify:ios thoát mã 0', v.code === 0 ? `«${tailLines(v.out).slice(0, 110)}»` : `mã thoát ${v.code} · dòng cuối: «${tailLines(v.out).slice(0, 200)}»`);

  // (2) tự khẳng định — không ỷ vào verify:ios
  const prune = pruneListOf(copy);
  const left = (prune || []).filter((n) => fs.existsSync(path.join(dist, n)));
  rep.check(Array.isArray(prune) && prune.length > 0 && left.length === 0, 'tự khẳng định: trong bản dựng không còn mục nào của danh sách IOS_PRUNE', !prune || !prune.length ? 'không đọc được IOS_PRUNE từ scripts/ios-artifacts.mjs' : left.length ? `còn: ${left.join(', ')} (danh sách ${prune.length} mục)` : `${prune.length} mục cấm, không mục nào còn trong dist`);
  let total = 0, nFiles = 0;
  try { const idx = JSON.parse(fs.readFileSync(path.join(dist, 'corpus', 'index.json'), 'utf8')); total = idx.total || (idx.items || []).length || 0; nFiles = fs.readdirSync(path.join(dist, 'corpus', 'entries')).filter((f) => f.endsWith('.json')).length; } catch { total = 0; nFiles = 0; }
  rep.check(total > 0 && total === nFiles, 'tự khẳng định: corpus/index.json có trong bản dựng và ghi đúng số tệp entries', `index.json: ${total} mục · thư mục entries: ${nFiles} tệp`);
  // cùng những điều verify-ios-build.mjs gốc đòi — tự đo, nên kể cả khi verify:ios bị rút bớt kiểm vẫn bắt được
  let stats = null; try { stats = JSON.parse(fs.readFileSync(path.join(copy, 'src', 'ios', 'corpus-stats.json'), 'utf8')); } catch { stats = null; }
  rep.check(!!stats && stats.total === total, 'tự khẳng định: src/ios/corpus-stats.json tồn tại và ghi đúng số mục của index.json', stats ? `corpus-stats.json: ${stats.total} · index.json: ${total}` : 'không có / không đọc được src/ios/corpus-stats.json');
  const html = (() => { try { return fs.readFileSync(path.join(dist, 'index.html'), 'utf8'); } catch { return ''; } })();
  let js = ''; try { for (const f of fs.readdirSync(path.join(dist, 'assets'))) if (f.endsWith('.js')) { try { js += fs.readFileSync(path.join(dist, 'assets', f), 'utf8') + '\n'; } catch { /* tệp đổi giữa chừng */ } } } catch { /* không có assets/ */ }
  const nJs = js ? js.split('\n').length - 1 : 0;
  rep.check(!!html && !/fonts\.googleapis\.com/.test(html), 'tự khẳng định: dist-ios/index.html không còn yêu cầu Google Fonts (app không phụ máy chủ phông chữ ngoài)', html ? (/fonts\.googleapis\.com/.test(html) ? 'index.html CÒN fonts.googleapis.com' : 'không có') : 'không có index.html');
  rep.check(!!html && !/application\/ld\+json/.test(html), 'tự khẳng định: dist-ios/index.html không còn JSON-LD structured data', html ? (/application\/ld\+json/.test(html) ? 'index.html CÒN application/ld+json' : 'không có') : 'không có index.html');
  rep.check(!!html && /Lữ Đăng|Cổ Pháp|Chart Lab|tra cứu/i.test(html), 'tự khẳng định: title / description của bản iOS mang hướng tra cứu', html ? (/Lữ Đăng|Cổ Pháp|Chart Lab|tra cứu/i.test(html) ? `có «${(/Lữ Đăng|Cổ Pháp|Chart Lab|tra cứu/i.exec(html) || [''])[0]}»` : 'title / description không nhắc tra cứu') : 'không có index.html');
  rep.check(nJs > 0 && !js.includes('/api/inbox'), 'tự khẳng định: không chunk .js nào của bản dựng còn URL /api/inbox', nJs ? (js.includes('/api/inbox') ? `CÒN /api/inbox trong ${nJs} chunk .js` : `${nJs} chunk .js, không chunk nào có`) : 'dist-ios/assets không có chunk .js nào');
  rep.check(nJs > 0 && js.includes('hasChart'), 'tự khẳng định: payload chart của bản dựng dùng cờ hasChart', nJs ? (js.includes('hasChart') ? `${nJs} chunk .js, có hasChart` : `${nJs} chunk .js, KHÔNG có hasChart`) : 'dist-ios/assets không có chunk .js nào');
  rep.check(nJs > 0 && (js.includes('RESEARCH') || js.includes('TRỢ LÝ NGHIÊN CỨU') || js.includes('trợ lý nghiên cứu')), 'tự khẳng định: bản dựng còn prompt / persona nghiên cứu của vỏ tra cứu', nJs ? (js.includes('RESEARCH') || js.includes('TRỢ LÝ NGHIÊN CỨU') || js.includes('trợ lý nghiên cứu') ? `${nJs} chunk .js, còn prompt / persona nghiên cứu` : `${nJs} chunk .js, KHÔNG còn prompt / persona nghiên cứu`) : 'dist-ios/assets không có chunk .js nào');
  if (html) rep.note(`dist-ios/index.html ${/data-ios-hide/.test(html) ? 'còn' : 'KHÔNG còn'} data-ios-hide (verify-ios-build.mjs ở commit gốc đòi có «cho module bói» — khi phần bói được bật lại, thuộc tính này còn phải có hay không do người đọc diff quyết; script không tự kết luận)`);
  // (3) bản chính thức của cây có đứng trên cùng một mã không
  const official = path.join(ROOT, 'dist-ios', 'index.html');
  if (fs.existsSync(official)) {
    const same = fs.readFileSync(official).equals(fs.readFileSync(path.join(dist, 'index.html')));
    rep.check(same, 'dist-ios/index.html CHÍNH THỨC của cây trùng byte với index.html vừa dựng từ cùng mã (bản chính thức đứng đúng mã hiện tại)', same ? 'trùng byte' : 'KHÁC nhau — dist-ios/ của cây không phải dựng từ mã hiện tại: chạy lại npm run build:ios ở cây');
  } else rep.fail('cây không có dist-ios/index.html — chạy npm run build:ios ở cây để có bản chính thức');
});
