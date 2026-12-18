// ============================================================================
//  b-14 — scripts/verify-ios-review-path.mjs được VIẾT LẠI để kiểm hành vi MỚI, với độ chắc
//         không kém bản cũ — và phải THỰC SỰ làm những việc đó (đo bằng bộ quan sát, không chỉ
//         đọc mã thoát):
//  · (1) script khác bản ở commit gốc (không còn là script cũ);
//  · (2) `npm run verify:ios-path` vẫn gọi đúng file này;
//  · (3) chạy script trên BẢN SAO (liên kết cứng) của bản build của cây + mã nguồn hiện tại →
//        phải thoát 0, VÀ trong lúc chạy bộ quan sát (gắn vào trình duyệt mà script mở) phải
//        thấy script đã đi vào thế giới 3D, gặp thầy có ô hỏi, mở ít nhất một gian bói / vận hạn,
//        mở án khách «Bước 1/6», rời game về vỏ app, gõ tìm kiếm trong Thư viện và thấy kết quả,
//        mở trình đọc, mở Nguồn / Học / Đối chiếu / Ghi chú / Chart Lab — tức là giữ các bước của
//        bản cũ và thêm hành vi mới. Script chỉ «kể tên» (đo game che màn + «Huyền Quán» + «Sổ
//        Mệnh» rồi thoát sang Thư viện) sẽ rớt ở đây.
//  · (6) CỔNG / MÁY CHỦ của server mà script mở (quy định nghiệm thu: chỉ localhost, CỔNG TRỐNG
//        từ 5190 trở lên): bộ nạp trước GHI LẠI mọi lệnh listen (không sửa cổng). KHÔNG ĐẠT khi
//        server dùng để phục bản build còn listen(0), còn cổng cố định ghi thẳng bằng con số
//        (hoặc hằng số tên gọi), cổng dưới 5190, hoặc không ghi máy chủ loopback.
//  · (4) HÀNH VI CŨ + MÃ MỚI: lấy MÃ GỐC ra một bản nháp (git clone ở thư mục tạm), dựng bản iOS
//        hành vi cũ (Thư viện mặc định, không có gian bói), rồi đè toàn bộ src/ + scripts/ + tệp
//        cấu hình HIỆN TẠI của cây lên bản nháp. Chỉ chạy script trên đó → script phải TỰ BÁO
//        KHÔNG ĐẠT.
//  · (5) BUILD MỚI, MỖI BIẾN THỂ PHÁ ĐÚNG MỘT THỨ (trên một bản sao liên kết cứng riêng của bản
//        build) — script phải TỰ BÁO KHÔNG ĐẠT ở MỖI biến thể. Bốn biến thể (5d–5g) phá đúng BỐN
//        KIỂM CỦA SCRIPT GỐC mà 13 hành vi ở (3) không chạm tới — script bỏ đúng bốn kiểm đó mà
//        mọi thứ khác giữ nguyên sẽ rớt ở đây:
//          (5a) game bị GIẤU khỏi màn hình (hành vi mới);
//          (5b) các thẻ lọc của Thư viện chồng lên nhau (script gốc đòi gap ≥ 8 px,
//               không chồng, không tràn chữ);
//          (5c) trong trình đọc sách xuất hiện một liên kết http ra ngoài (script
//               gốc đòi vỏ app không có link http ngoài);
//          (5d) hero của trang web hiện đè lên app khi vỏ app đang mở (script gốc:
//               «hero web ẩn khi shell active»);
//          (5e) án khách mở ra nhưng tiêu đề không còn «Bước 1/6» (script gốc:
//               «mở án khách — Bước 1/6»);
//          (5f) trình đọc sách chỉ còn 4 thẻ nội dung (script gốc: «trình đọc có ≥ 5
//               thẻ nội dung»);
//          (5g) thẻ «Nguồn» của trình đọc không còn dòng tham chiếu nào (script
//               gốc: «tab Nguồn có tham chiếu»).
//        Nếu bản dựng không còn <header class="hero"> thì kiểm cũ «hero ẩn» không còn đối
//        tượng: biến thể (5d) được báo ra dạng ghi chú, không xếp vào điểm.
//        Ở sáu biến thể phá một KIỂM CỦA SCRIPT GỐC (5b–5g), script phải tự báo không đạt
//        mà KHÔNG được chỉ vì chờ một phần tử quá giờ: script đã bỏ kiểm đó vẫn có thể
//        chết vì một bước chờ trong thao tác — cái chết ấy không chứng tỏ kiểm cũ còn được
//        giữ (cùng cách đo với b-15).
//  · Script được kiểm chạy ở thư mục tạm (bản sao liên kết cứng của bản build + mã nguồn hiện tại, hoặc bản nháp git) — không ghi vào cây.
//  · Script được kiểm chạy với mạng ngoài bị chặn ở mọi tầng. «Tự báo không đạt» = (i) thoát ≠ 0 do chính script,
//    không bị giết vì quá giờ, trong chữ nó in không có dấu vết sập vì môi trường; hoặc (ii) script ĐÃ IN một dòng
//    khẳng định không đạt của chính mình (FAIL / ✗ / AssertionError…) rồi vẫn chạy nốt các bước sau tới khi phép đo
//    phải dừng nó — script kiểu «mỗi bước bọc lại, lỗi cũng đi tiếp» ở bản bị phá mất rất lâu vì mỗi bước hỏng chờ
//    hết giờ; nó đã phát hiện và đã báo. Treo im lặng không in dòng nào, hay in FAIL mà vẫn thoát 0, đều KHÔNG đạt.
//  · Giới hạn giờ: bước (3) chạy đủ (tối đa 4 phút); mỗi lần chạy script trên một bản bị phá ((4) và từng biến thể
//    của (5)) được tối đa ≈ 2 lần thời gian script chạy ở (3) cộng 40 s (tối đa 220 s); (4) và 7 biến thể chạy song
//    song thành 2 / 4 / 7 làn tuỳ script ngắn hay dài; hết giờ chung (7,5 phút) thì lần chạy bị dừng và báo KHÔNG ĐẠT
//    kèm lý do (không âm thầm bỏ qua). Script kiểm của repo chạy chậm hơn ~2,5 phút trên bản build đúng thì không
//    đo xong trong giới hạn 8 phút của một script nghiệm thu (ghi ở cannotVerify).
//  · ĐỎ trên mã cũ: script còn nguyên bản gốc (và còn listen(0), không mở gian bói / gặp thầy).
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-14-script-review-path-viet-lai.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { runCheck, refuseOnMainTree, git, gitBaseCommit, cloneRepo, gitIn, buildIosOf, copySourceOver, twinOfTree, replaceLinkedFile, runRepoScript, readScriptResult, selfReported, saidOf, seenEvents, listenCompliance, within, MIN_PORT, ROOT } from './_b-lib.mjs';

const REL = 'scripts/verify-ios-review-path.mjs';
const T0 = Date.now();
/** hành vi mà script kiểm PHẢI đã thực hiện trên bản build đúng (bộ quan sát nhìn thấy) */
const NEED = [
  ['vao-the-gioi', 'đi vào thế giới 3D của game'],
  ['khung-hoi-thay', 'gặp thầy: khung hỏi thầy có ô gõ câu hỏi hiện ra'],
  ['gian-boi', 'mở ít nhất một gian bói / vận hạn (14 gian, hoặc thẻ Xăm / Đèn của Sổ Mệnh)'],
  ['an-khach-buoc-1', 'mở án khách «Bước 1/6»'],
  ['roi-game-ve-vo', 'rời game về vỏ app tra cứu'],
  ['thu-vien-go', 'gõ chữ tìm kiếm trong Thư viện'],
  ['thu-vien-ket-qua', 'Thư viện hiện kết quả tìm kiếm'],
  ['trinh-doc-mo', 'mở trình đọc sách'],
  ['tra-cuu:nguon', 'mở thẻ «Nguồn» của trình đọc'],
  ['tra-cuu:hoc', 'mở mục «Học»'],
  ['tra-cuu:doi-chieu', 'mở mục «Đối chiếu»'],
  ['tra-cuu:ghi-chu', 'mở mục «Ghi chú»'],
  ['tra-cuu:chart-lab', 'mở mục «Chart Lab»'],
];

/** gắn một đoạn (style / script) vào index.html của một bản sao — ngay trước </body> */
function inject(dir, html) {
  const p = path.join(dir, 'dist-ios', 'index.html');
  const cur = fs.readFileSync(p, 'utf8');
  replaceLinkedFile(p, /<\/body>/i.test(cur) ? cur.replace(/<\/body>/i, () => html + '</body>') : cur + html);
}
/** CSS + script buộc hero của trang web hiện đè lên màn hình (chiếm 38% chiều cao, không chặn cú bấm) */
const HERO_HTML = '<style data-hq-acc-mutant="hero">header.hero{background:#fff8e7!important;color:#111!important}</style><script data-hq-acc-mutant="hero">(function(){function show(){var h=document.querySelector(\'header.hero\');if(!h)return false;if(h.parentNode!==document.body)document.body.appendChild(h);var s=h.style;[["display","block"],["visibility","visible"],["opacity","1"],["position","fixed"],["left","0"],["top","0"],["right","auto"],["bottom","auto"],["width","100vw"],["height","38vh"],["min-height","140px"],["max-height","none"],["margin","0"],["padding","12px"],["z-index","2147483647"],["pointer-events","none"],["overflow","hidden"],["transform","none"],["clip","auto"],["clip-path","none"],["filter","none"]].forEach(function(kv){s.setProperty(kv[0],kv[1],\'important\')});return true}if(!show())document.addEventListener(\'DOMContentLoaded\',show);setInterval(show,200)})();</script>';
/** script bỏ chữ «Bước N/M · » khỏi tiêu đề án khách mỗi khi nó được vẽ */
const CASE_STEP_HTML = '<script data-hq-acc-mutant="case-step">(function(){var re=/^Bước\\s+\\d+\\s*\\/\\s*\\d+\\s*[·:·-]\\s*/;function strip(){document.querySelectorAll(\'.hq-case [data-role="title"]\').forEach(function(t){var s=t.textContent||\'\';if(re.test(s)){t.textContent=s.replace(re,\'\')}})}new MutationObserver(strip).observe(document.documentElement,{subtree:true,childList:true,characterData:true});setInterval(strip,40)})();</script>';
/** script giữ trình đọc chỉ còn 4 thẻ nội dung: thẻ thứ tư trong mỗi dãy ≥ 5 thẻ bị gỡ khỏi DOM */
const READER_TABS_HTML = '<script data-hq-acc-mutant="reader-tabs">(function(){function trim(){document.querySelectorAll(\'.ios-subtabs\').forEach(function(row){var kids=row.querySelectorAll(\':scope > .ios-subtab\');if(kids.length>=5)kids[3].remove()})}new MutationObserver(trim).observe(document.documentElement,{subtree:true,childList:true});trim();setInterval(trim,100)})();</script>';
/** script làm thẻ «Nguồn» của trình đọc không còn dòng tham chiếu nào (in ra câu «Không có nguồn.») */
const SOURCES_EMPTY_HTML = '<script data-hq-acc-mutant="sources-empty">(function(){function empty(){var gone=false;document.querySelectorAll(\'.ios-source-row\').forEach(function(r){r.remove();gone=true});if(gone)document.querySelectorAll(\'.ios-reader-body h4\').forEach(function(h){if(/tham chiếu/i.test(h.textContent||\'\')&&!(h.nextElementSibling&&/không có nguồn/i.test(h.nextElementSibling.textContent||\'\'))){var p=document.createElement(\'p\');p.className=\'ios-muted\';p.textContent=\'Không có nguồn.\';h.after(p)}});return gone}new MutationObserver(empty).observe(document.documentElement,{subtree:true,childList:true});setInterval(empty,60)})();</script>';
/** script chèn một liên kết http ra ngoài vào vỏ app khi trình đọc mở */
const LINK_HTML = `<script>new MutationObserver(function(){if(document.querySelector('.ios-reader-title')&&!document.getElementById('x-ngoai')){var a=document.createElement('a');a.id='x-ngoai';a.href='https://example.invalid/ngoai';a.textContent='lien he ngoai';(document.getElementById('ios-root')||document.body).appendChild(a);}}).observe(document.documentElement,{childList:true,subtree:true});</script>`;

await runCheck('b-14 — script verify-ios-review-path.mjs viết lại kiểm hành vi mới', async ({ rep, R }) => {
  if (refuseOnMainTree(rep, 'tạo bản sao / bản nháp của cây ở thư mục tạm và dựng lại bản iOS của mã gốc trong đó')) return; // cây đang kiểm là CÂY CHÍNH → không dựng gì, không ghi gì
  const file = path.join(ROOT, REL);
  if (!rep.check(fs.existsSync(file), `còn file ${REL} ở cây`, fs.existsSync(file) ? `${fs.statSync(file).size} byte` : 'không có file')) return;
  const base = gitBaseCommit();
  if (!rep.check(!!base, 'xác định được commit gốc của cây gói', base ? `commit ${base.slice(0, 10)}` : 'không tìm thấy commit gốc «… bản nền cho ios-game-led» — đặt HQ_GAME_LED_BASE_COMMIT=<sha>')) return;

  // (1) đã viết lại
  let sameAsBase = true;
  try { git(ROOT, ['diff', '--quiet', base, '--', REL]); } catch { sameAsBase = false; }
  let numstat = '';
  try { numstat = git(ROOT, ['diff', '--numstat', base, '--', REL]).trim().split('\t').slice(0, 2).join(' thêm / ') + ' xoá'; } catch { numstat = ''; }
  rep.check(!sameAsBase, 'script ĐÃ ĐƯỢC VIẾT LẠI (khác bản ở commit gốc)', sameAsBase ? `trùng từng chữ với commit ${base.slice(0, 10)} — vẫn là script kiểm hành vi cũ` : `khác commit ${base.slice(0, 10)}${numstat ? ` (${numstat} dòng)` : ''}`);

  // (2) npm còn gọi đúng file
  let wired = '';
  try { wired = (JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts || {})['verify:ios-path'] || ''; } catch { wired = ''; }
  rep.check(/verify-ios-review-path\.mjs/.test(wired), 'npm run verify:ios-path vẫn gọi đúng file này', wired ? `«${wired}»` : 'package.json không có script verify:ios-path');

  // (3) trên bản sao (liên kết cứng) của bản build của cây, có bộ quan sát — không ghi vào cây.
  //     Trong lúc đó (4) đã bắt đầu dựng sẵn bản iOS hành vi cũ (mã gốc) trong một bản nháp — không chờ (3) xong.
  if (!fs.existsSync(path.join(ROOT, 'dist-ios', 'index.html'))) return rep.fail('cây không có dist-ios/index.html — chạy npm run build:ios trước');
  let twin;
  try { twin = twinOfTree(R); } catch (e) { return rep.fail(`không tạo được bản sao của bản build: ${e.message}`); }
  rep.note(`script chạy trên bản sao liên kết cứng ở thư mục tạm (${twin.files} tệp) kèm mã nguồn hiện tại — không ghi vào cây đang kiểm`);
  const oldBuild = (async () => {
    const clone = cloneRepo(R);
    const co = gitIn(clone, ['checkout', '-q', '--detach', base]);
    if (co.code !== 0) throw new Error(`checkout mã gốc trong bản nháp lỗi: ${co.out.slice(0, 200)}`);
    await buildIosOf(R, clone);
    copySourceOver(clone); // src/ + scripts/ + tệp cấu hình HIỆN TẠI của cây đè lên — chỉ còn bản build là hành vi cũ
    return clone;
  })();
  oldBuild.catch(() => { /* lỗi được báo ở (4) */ });
  const nowRes = await runRepoScript(R, { root: twin.dir, observe: true, timeoutMs: within(240000, T0, 450000, 170000) });
  const now = readScriptResult(nowRes);
  rep.check(now.pass, 'chạy script trên bản build của cây (hành vi mới): thoát mã 0', saidOf(now) + ` · ${Math.round(nowRes.ms / 1000)} s`);
  const saw = seenEvents(now.events);
  const missing = NEED.filter(([k]) => !saw.has(k)).map(([, label]) => label);
  rep.check(now.pass && saw.count > 0 && missing.length === 0, 'trong lúc chạy, script THỰC SỰ làm đủ: vào thế giới 3D · gặp thầy có ô hỏi · mở gian bói · mở án khách «Bước 1/6» · rời game về vỏ app · gõ tìm kiếm thấy kết quả · mở trình đọc · mở Nguồn / Học / Đối chiếu / Ghi chú / Chart Lab', !now.pass ? `script không thoát 0 nên không tính là làm đủ (${saidOf(now)})` : saw.count === 0 ? 'bộ quan sát không nhìn thấy hành vi nào dù script thoát 0 — script không mở trình duyệt bằng Playwright (chromium.launch) hoặc không làm gì nhìn thấy được' : missing.length ? `thiếu ${missing.length}/${NEED.length} hành vi: ${missing.join(' · ')} · đã thấy ${saw.raw.length} hành vi` : `thấy đủ ${NEED.length}/${NEED.length} hành vi (${saw.raw.length} lần xuất hiện)`);

  // (6) cổng / máy chủ của server mà script mở
  const lc = listenCompliance(now.calls, twin.dir);
  rep.check(lc.ok, `server mà script mở để phục bản build: chỉ localhost với CỔNG TRỐNG từ ${MIN_PORT} trở lên (không listen(0), không cổng cố định, có ghi máy chủ loopback)`, lc.ok ? `${lc.n} server phục bản build · ${lc.notes.join('; ')}` : lc.bad.join(' ‖ '));

  // (5) BUILD MỚI, MỖI BIẾN THỂ PHÁ ĐÚNG MỘT THỨ — script phải TỰ BÁO KHÔNG ĐẠT ở mỗi biến thể
  const healthyMs = Math.max(10000, nowRes.ms);
  // mỗi lần chạy script trên một bản bị phá được tối đa ≈ 2 lần thời gian nó chạy trên bản đúng (+40 s): script kiểu
  // «mỗi bước bọc lại, lỗi cũng đi tiếp» sau khi đã báo không đạt vẫn chạy nốt, mà ở bản bị phá mỗi bước hỏng chờ hết giờ
  const perRun = Math.min(220000, healthyMs * 2 + 40000);
  const mutMs = () => within(perRun, T0, 450000, 8000);
  // số làn chạy song song theo độ dài của script (7 biến thể + (4) phải xong trong giới hạn 7,5 phút của script nghiệm thu này):
  // script ngắn → 2 làn (4 + 3 lần chạy); dài hơn → 4 làn rồi 7 làn (mỗi biến thể một làn)
  const laneN = healthyMs <= 45000 ? 2 : healthyMs <= 85000 ? 4 : 7;
  const MUTANTS = [
    { key: '5a', label: 'game bị giấu khỏi màn hình', old: 'hành vi mới «mở vào game trước»', kind: 'một hành vi mới', html: '<style data-hq-acc-mutant="game-hidden">#hq-overlay,.hq-overlay,.hq-root,#hq-game,#hq-gate{display:none!important;visibility:hidden!important;pointer-events:none!important}</style>' },
    { key: '5d', label: 'hero của trang web hiện đè lên app khi vỏ app đang mở', old: 'hero web ẩn khi shell active', kind: 'kiểm CỦA SCRIPT GỐC còn hiệu lực', html: HERO_HTML, needHero: true },
    { key: '5b', label: 'các thẻ lọc của Thư viện bị chồng lên nhau', old: 'chip filter: gap ≥ 8 px, không chồng, không tràn chữ', kind: 'kiểm CỦA SCRIPT GỐC còn hiệu lực', css: '.ios-chip-row .ios-filter-chip{margin-right:-34px!important}' },
    { key: '5c', label: 'trình đọc sách có thêm một liên kết http ra ngoài', old: 'vỏ app không có link http ngoài', kind: 'kiểm CỦA SCRIPT GỐC còn hiệu lực', html: LINK_HTML },
    { key: '5e', label: 'án khách mở ra nhưng tiêu đề không còn «Bước 1/6»', old: 'mở án khách — Bước 1/6', kind: 'kiểm CỦA SCRIPT GỐC còn hiệu lực', html: CASE_STEP_HTML },
    { key: '5f', label: 'trình đọc sách chỉ còn 4 thẻ nội dung (dưới 5)', old: 'trình đọc có ≥ 5 thẻ nội dung', kind: 'kiểm CỦA SCRIPT GỐC còn hiệu lực', html: READER_TABS_HTML },
    { key: '5g', label: 'thẻ «Nguồn» của trình đọc không còn dòng tham chiếu nào', old: 'tab Nguồn có tham chiếu', kind: 'kiểm CỦA SCRIPT GỐC còn hiệu lực', html: SOURCES_EMPTY_HTML },
  ];
  const build = (mt) => {
    const dir = twinOfTree(R, 'hq-b-mut-').dir;
    if (mt.needHero && !/<header[^>]*class="[^"]*\bhero\b[^"]*"/i.test(fs.readFileSync(path.join(dir, 'dist-ios', 'index.html'), 'utf8'))) return null;
    if (mt.css) { const files = fs.readdirSync(path.join(dir, 'dist-ios', 'assets')).filter((f) => f.endsWith('.css')); if (!files.length) throw new Error('dist-ios/assets không có tệp .css nào'); for (const f of files) { const p = path.join(dir, 'dist-ios', 'assets', f); replaceLinkedFile(p, `${fs.readFileSync(p, 'utf8')}\n${mt.css}\n`); } }
    if (mt.html) inject(dir, mt.html);
    return dir;
  };
  const one = async (mt) => {
    let dir;
    try { dir = build(mt); } catch (e) { return { err: `không dựng được biến thể (${mt.key}) «${mt.label}»: ${e.message}` }; }
    if (dir === null) return { skip: `bản dựng của cây không còn <header class="hero"> — kiểm cũ «${mt.old}» không còn đối tượng để phá; không xếp vào điểm` };
    try { return readScriptResult(await runRepoScript(R, { root: dir, timeoutMs: mutMs() })); } catch (e) { return { err: `không chạy được biến thể (${mt.key}) «${mt.label}»: ${e.message}` }; }
  };
  const runOld = async () => {
    let clone;
    try { clone = await oldBuild; } catch (e) { return { err: `không dựng được biến thể «hành vi cũ + mã mới»: ${e.message}` }; }
    try { return readScriptResult(await runRepoScript(R, { root: clone, timeoutMs: within(perRun, T0, 450000, 8000) })); } catch (e) { return { err: `không chạy được biến thể «hành vi cũ + mã mới»: ${e.message}` }; }
  };
  // (4) + (5) chạy song song: (4) một làn, (5) chia vào các làn — thứ tự dòng in ra vẫn là (4) rồi (5a) → (5g)
  const order = MUTANTS.map((m, i) => i);
  const lanes = Array.from({ length: laneN }, (_, k) => order.filter((_, i) => i % laneN === k));
  const done = new Array(MUTANTS.length);
  let oldR = null;
  rep.note(`thời gian script chạy trên bản build đúng: ${Math.round(healthyMs / 100) / 10} s → mỗi lần chạy script trên một bản bị phá ((4) và từng biến thể của (5)) được tối đa ${Math.round(perRun / 1000)} s; chạy song song ${laneN} làn cho (5) + 1 cho (4), trong giới hạn chung 7,5 phút của script nghiệm thu này`);
  await Promise.all([runOld().then((r) => { oldR = r; }), ...lanes.map(async (lane) => { for (const i of lane) done[i] = await one(MUTANTS[i]); })]);
  // (4) hành vi cũ + mã / tệp mới
  const old = oldR;
  if (!old || old.err) rep.fail(old && old.err ? old.err : 'biến thể «hành vi cũ + mã mới» không có kết quả');
  else rep.check(selfReported(old), 'chạy CÙNG script trên bản iOS dựng từ MÃ GỐC (hành vi cũ: Thư viện mặc định, không có gian bói) dù src/ + scripts/ hiện đại đã được đè lên: script TỰ BÁO KHÔNG ĐẠT', old.pass ? `script vẫn báo ĐẠT trên hành vi cũ (${old.tail.slice(0, 100)}) — tức vẫn chỉ kiểm tệp / tra cứu, không kiểm hành vi game` : saidOf(old));
  for (const mt of MUTANTS) {
    const r = done[MUTANTS.indexOf(mt)];
    if (r && r.skip) { rep.note(`(${mt.key}) ${r.skip}`); continue; }
    if (!r || r.err) { rep.fail(r && r.err ? r.err : `biến thể (${mt.key}) «${mt.label}» không có kết quả`); continue; }
    // biến thể phá một KIỂM CỦA SCRIPT GỐC: script phải tự báo không đạt mà KHÔNG được chỉ vì chờ một phần tử quá giờ —
    // script đã bỏ kiểm đó có thể vẫn chết vì một bước chờ trong thao tác (vd chờ dòng nguồn hiện ra để bấm tiếp) thì
    // cái chết ấy không chứng tỏ kiểm «${mt.old}» còn được giữ
    const oldCheck = /SCRIPT GỐC/.test(mt.kind); // (5b)–(5g): biến thể phá một kiểm của script gốc
    const caught = selfReported(r) && !(oldCheck && r.cause === 'timeout');
    rep.check(caught, `chạy CÙNG script trên bản build của cây NHƯNG ${mt.label} (${mt.kind} bị phá): script TỰ BÁO KHÔNG ĐẠT${oldCheck ? ' bằng một dòng khẳng định / lỗi của chính nó, không chỉ vì chờ phần tử quá giờ' : ''}`, r.pass ? `script vẫn báo ĐẠT (${r.tail.slice(0, 90)}) — script mới KHÔNG còn kiểm «${mt.old}»: độ chắc giảm so với script gốc` : saidOf(r));
  }
});
