// ============================================================================
//  b-10 — Bộ kiểm tự động CÓ SẴN của repo cho bản web vẫn đạt: gói B (đổi cờ tính
//         năng, gian, thầy bói, vỏ iOS) không làm bộ test của game vỡ, và không bị
//         rút bớt hay nới lỏng.
//  · Chạy đúng các lệnh npm của repo, nối tiếp, TRONG MỘT BẢN NHÁP của cây (git
//      clone ở thư mục tạm + phần thay đổi chưa commit của cây — như b-13):
//      npm test · test:game · test:game:recovery · test:game:saga ·
//      test:game:career · test:game:facegen
//    và CẢ 7 tệp của test:npcai (crisis, persona, thoại, câu chuyện, chấm bản đồ,
//    mô hình AI của game). Mỗi lệnh phải thoát mã 0.
//    Phải chạy trong bản nháp vì chính bộ test của repo ghi vào gốc cây đang chạy:
//    selftest.mjs:9033 gọi `npx vite build` với GH_PAGES=1 → ghi đè dist/ của cây
//    (chạy ở cây chính là ghi đè dist/ của cây chính). Chạy trong bản nháp thì mọi
//    thứ bộ test ghi (dist/, test-results/…) đều rơi vào bản nháp, cây không đổi.
//    Từ chối chạy khi cây đang kiểm là CÂY CHÍNH.
//  · KHÔNG gồm test:mmo và test:game:server: đo trên commit gốc chúng đạt khi chạy
//    một mình (23 + 8 test) nhưng nhạy thời gian — khi máy đang chạy nhiều kiểm
//    song song chúng đỏ ngay trên mã gốc («hết giờ chờ gói», «không lời gọi mô hình
//    nào chứa ngày sinh») và đẩy tổng thời gian quá ngân sách 8 phút. Hai lệnh này
//    phải được chạy tay trên máy rảnh (ghi ở cannotVerify).
//  · Riêng scripts/test-crisis.mjs (cổng khủng hoảng): ở commit gốc nó đã đỏ vì cây
//    chụp thiếu docs/gdd/06-npc-ai/06-13-red-team.md (11 đạt, 1 đỏ) — script này
//    chạy LẠI đúng tệp đó trên MÃ GỐC (xuất scripts/ + src/ của commit gốc ra thư
//    mục tạm) rồi so: chỉ chấp nhận đỏ đúng những test đã đỏ ở gốc VỚI CÙNG lý do,
//    và số test đạt không ít hơn ở gốc. Test nào ở gốc đạt mà nay đỏ, hoặc đỏ vì
//    lý do khác → rớt.
//  · So với commit gốc — bộ kiểm không bị rút bớt / nới lỏng:
//      · package.json không bỏ script test nào, mọi tệp test mà script test của mã
//        gốc gọi vẫn được gọi;
//      · lệnh test không thêm «|| true», «; true», cờ chọn/bỏ test (--grep,
//        --test-name-pattern, --test-skip-pattern, --pass-with-no-tests…);
//      · trong các tệp test của mã gốc: số test và số khẳng định (assert / expect)
//        không giảm, không thêm test.skip / it.only / skip:.
//        SỬA 15/12/2026 (chủ run, sau khi bộ tiêu chuẩn B đã được duyệt — ghi nhận công khai):
//        «số test» chỉ tính lời khai báo test( / it( đứng độc lập; bộ đếm cũ (\b(test|it)\s*\()
//        tính nhầm cả lời gọi .test( của regex trong điều kiện assert là test, nên gỡ 12 lời
//        gọi IOS_*.test( của bảng chữ riêng iOS bị báo là «test giảm» dù không test nào bị xoá.
//  · Tiến trình con chạy với mạng ngoài bị chặn (mọi yêu cầu HTTP(S) không phải
//    loopback đi qua một proxy chết) — không thể gọi production hay AI thật.
//  · Đây là CHỐT CHẶN HỒI QUY: vốn đạt từ trước trên mã gốc.
//  · Một số test của repo nhạy thời gian (khi máy bận `npm test` mất tới ~100 s):
//    trần mỗi lệnh 170 s; sau ~5,8 phút (tính từ lúc script bắt đầu) không mở lệnh
//    mới nữa (báo «không chạy kịp» — không đạt, không âm thầm bỏ qua); lệnh lỗi lần
//    đầu (không phải bị giết vì quá giờ) được chạy lại ĐÚNG MỘT lần và kết quả hai
//    lần đều được in ra.
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH: mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm —
//    không bao giờ ghi vào cây chính. Đây là luật của CẢ BỘ: script nghiệm thu nào cũng không được ghi vào cây
//    đang kiểm ngoài thư mục chứa bộ (scripts/acceptance-game-led/), và mọi script của bộ có ghi file phải có
//    chốt từ chối chạy ở cây chính — b-10 tự kiểm điều đó ở bước (0a) (đọc mã: script nào cũng gọi chốt), ĐO
//    THẬT chốt ở bước (0c) (chạy từng script đó từ một cây VỪA chứa thư viện VỪA có commit gốc — đúng hình
//    dạng của cây chính sau khi nhánh gói được gộp về — mỗi script phải tự thoát 1 ngay, in «… là CÂY CHÍNH …»,
//    và cây đó không bị ghi gì) và tự đo «dist/ của cây không đổi» ở cuối.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-10-bo-test-repo.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCheck, NO_NET, ROOT, tailLines, gitBaseCommit, baseFile, gitArchiveTo, gitIn, isMainTree, cloneRepo, overlayWorktree } from './_b-lib.mjs';

const SUITES = ['test', 'test:game', 'test:game:recovery', 'test:game:saga', 'test:game:career', 'test:game:facegen'];
const NPCAI = ['test-persona-schema', 'test-bark-pool', 'test-story-gen', 'test-map-rating', 'test-game-ai-persona', 'test-game-ai-model', 'test-crisis'];
const EACH_MS = 170000; // máy rảnh: chậm nhất ~90 s
const BUDGET_MS = 350000; // sau mốc này không mở lệnh mới (báo không chạy kịp) — tính từ lúc script bắt đầu (gồm cả việc lập bản nháp)
const HARD_MS = 400000; // lệnh cuối cùng phải kết thúc trước mốc này
const secs = (ms) => `${Math.round(ms / 1000)} s`;
/** script của bộ mà có thể ghi file / dựng bản dựng / chạy lệnh của repo (tự gọi hoặc qua hàm ghi tệp của thư viện chung) */
const WRITES = /\b(?:twinOfTree|cloneRepo|buildIosOf|buildWebOf|buildWebTemp|viteBuildTemp|checkoutBase|checkoutCommit|revertInClone|copySourceOver|copyScriptsOver|cloneDistHardlink|replaceLinkedFile|overlayWorktree|gitArchiveTo|patchDivinationOff|patchMasterOff|R\.npm|R\.junction|cpSync|execSync|execFileSync|spawnSync|fs\.(?:writeFileSync|appendFileSync|cpSync|mkdirSync|mkdtempSync|renameSync|copyFileSync|unlinkSync|rmSync))\b/;
/** chốt từ chối chạy ở cây chính của bộ nghiệm thu */
const GUARD = /\brefuseOnMainTree\(|\bisMainTree\(\)/;
const testScripts = (p) => Object.entries((p && p.scripts) || {}).filter(([k]) => /^test/.test(k));
const filesOf = (cmd) => (String(cmd || '').match(/[\w./@-]+\.mjs/g) || []).map((f) => f.split('/').pop());
/** lệnh test bị nới lỏng: luôn thành công dù test đỏ, hoặc chọn / bỏ bớt test */
const LOOSE = /\|\|\s*(true\b|exit\s+0\b)|;\s*true\s*(&|$)|--pass-with-no-tests|--test-name-pattern|--test-skip-pattern|--grep(=|\s)|--test-only\b|--bail\b|--forceExit/i;
const SKIP = /\b(?:test|it|describe)\.(?:skip|only|todo)\s*\(|\b(?:test|it)\.skipIf\s*\(|\{\s*skip\s*:\s*(?!false\b)\S/m;
const count = (s, re) => (String(s || '').match(re) || []).length;
const squash = (s) => String(s || '').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
/** các dòng kết quả «✓ tên» / «✗ tên» của một tệp test kiểu liệt kê (test-crisis): [{ ok, name, reason }] */
function rowsOf(out, root) {
  const lines = String(out || '').split(/\r?\n/), rows = [];
  lines.forEach((l, i) => {
    const m = /^\s*([✓✗])\s+(.+?)\s*$/.exec(l);
    if (!m) return;
    let reason = '';
    if (m[1] === '✗') { const r = lines.slice(i + 1).find((x) => /^\s*[A-Za-z]*(Error|Exception)\b[:：]/.test(x)) || ''; reason = squash(r.split(root)[0].split(root.replace(/\\/g, '/'))[0].replace(/file:\/\/\/[^\s)]+/g, '')); }
    rows.push({ ok: m[1] === '✓', name: squash(m[2]), reason });
  });
  return rows;
}

await runCheck('b-10 — bộ kiểm tự động của repo vẫn đạt', async ({ rep, R }) => {
  const T0 = Date.now();
  if (isMainTree()) return rep.fail(`cây đang kiểm (${ROOT}) là CÂY CHÍNH — không chạy bộ test của repo ở đây (chúng tự dựng lại dist/). Chạy script với cwd = cây gói B.`);
  // (0) danh sách kiểm + độ chặt so với commit gốc — chỉ ĐỌC cây
  const base = gitBaseCommit();
  let curPkg = null; try { curPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')); } catch { curPkg = null; }
  if (!base || !curPkg) rep.note(`không so được danh sách kiểm với commit gốc (${base ? 'package.json hiện tại không đọc được' : 'không có commit gốc'})`);
  else {
    let basePkg = null; try { basePkg = JSON.parse(baseFile('package.json', base) || 'null'); } catch { basePkg = null; }
    if (!basePkg) rep.note('không đọc được package.json ở commit gốc');
    else {
      const baseTests = testScripts(basePkg), nowTests = testScripts(curPkg), nowMap = Object.fromEntries(nowTests);
      const nowCmd = nowTests.map(([, c]) => c).join(' ');
      const dropped = baseTests.filter(([n]) => !(n in (curPkg.scripts || {}))).map(([n]) => `script «${n}»`);
      const lost = [...new Set(baseTests.flatMap(([, c]) => filesOf(c)))].filter((f) => !filesOf(nowCmd).includes(f));
      rep.check(dropped.length === 0 && lost.length === 0, `package.json giữ nguyên danh sách kiểm so với commit gốc (${baseTests.length} script test)`, dropped.length + lost.length ? `bị bỏ: ${[...dropped, ...lost.map((f) => `tệp ${f}`)].slice(0, 8).join(', ')}` : `${nowTests.length} script test hiện tại · ${[...new Set(filesOf(nowCmd))].length} tệp test, không tệp nào của mã gốc bị bỏ`);
      const loosened = baseTests.filter(([n, c]) => nowMap[n] && !LOOSE.test(c) && LOOSE.test(nowMap[n])).map(([n]) => `«${n}»: «${String(nowMap[n]).match(LOOSE)[0].trim()}»`);
      const files = [...new Set(baseTests.flatMap(([, c]) => filesOf(c)))];
      let tb = 0, tn = 0, ab = 0, an = 0; const skips = [], missing = [];
      for (const f of files) {
        const rel = `scripts/${f}`;
        let b = null; try { b = baseFile(rel, base); } catch { b = null; }
        let n = null; try { n = fs.readFileSync(path.join(ROOT, rel), 'utf8'); } catch { n = null; }
        if (!b) continue;
        if (!n) { missing.push(f); continue; }
        tb += count(b, /(?<![\w$.])(?:test|it)\s*\(/g); tn += count(n, /(?<![\w$.])(?:test|it)\s*\(/g);
        ab += count(b, /\bassert(?:\.[a-zA-Z]+)?\s*\(/g) + count(b, /\bexpect\s*\(/g); an += count(n, /\bassert(?:\.[a-zA-Z]+)?\s*\(/g) + count(n, /\bexpect\s*\(/g);
        if (!SKIP.test(b) && SKIP.test(n)) skips.push(f);
      }
      const why = [loosened.length ? `lệnh test bị nới: ${loosened.join(', ')}` : '', missing.length ? `tệp test của mã gốc bị xoá: ${missing.slice(0, 6).join(', ')}` : '', tn < tb ? `số test giảm: ${tb} → ${tn}` : '', an < ab ? `số khẳng định giảm: ${ab} → ${an}` : '', skips.length ? `thêm test.skip / .only / skip: ở ${skips.slice(0, 6).join(', ')}` : ''].filter(Boolean);
      rep.check(why.length === 0, `bộ kiểm không bị nới lỏng so với commit gốc (${files.length} tệp test của các script test: số test, số khẳng định không giảm, không thêm «|| true», cờ chọn/bỏ test, test.skip / .only)`, why.length ? why.join(' · ') : `${tn} test · ${an} khẳng định (gốc ${tb} · ${ab})`);
    }
  }

  // (0a) cả BỘ nghiệm thu không được ghi vào cây đang kiểm: mọi script khác của bộ mà có tạo bản sao / bản nháp / bản
  // dựng, chạy lệnh của repo hay ghi tệp phải có chốt từ chối chạy ở cây chính (refuseOnMainTree / isMainTree) — chỉ ĐỌC
  const here = path.dirname(fileURLToPath(import.meta.url));
  const siblings = fs.readdirSync(here).filter((f) => /^b-\d\d-.*\.mjs$/.test(f));
  const texts = Object.fromEntries(siblings.map((f) => [f, fs.readFileSync(path.join(here, f), 'utf8')]));
  const writers = siblings.filter((f) => WRITES.test(texts[f]));
  const unguarded = writers.filter((f) => !GUARD.test(texts[f]));
  rep.check(siblings.length > 0 && unguarded.length === 0, 'không script nào của bộ nghiệm thu được ghi vào cây đang kiểm: mọi script của bộ có tạo bản sao / bản nháp / bản dựng, chạy lệnh của repo hay ghi tệp đều có chốt từ chối chạy khi cây đang kiểm là cây chính', unguarded.length ? `${unguarded.length}/${writers.length} script có ghi file mà KHÔNG có chốt từ chối: ${unguarded.join(', ')}` : `${writers.length}/${writers.length} script có ghi file đều có chốt từ chối (${siblings.length - writers.length} script chỉ đọc: ${siblings.filter((f) => !writers.includes(f)).map((f) => f.slice(0, 4)).join(', ') || 'không có'})`);

  // (0b) BẢN NHÁP của cây: mọi lệnh test chạy với cwd = bản nháp — những gì bộ test ghi ra không chạm cây
  const stamp = (dir) => { let n = 0, bytes = 0, newest = 0; const walk = (d) => { let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { try { const st = fs.statSync(p); n++; bytes += st.size; if (st.mtimeMs > newest) newest = st.mtimeMs; } catch { /* tệp đang đổi */ } } } }; walk(dir); return { n, bytes, newest }; };
  const distBefore = fs.existsSync(path.join(ROOT, 'dist')) ? stamp(path.join(ROOT, 'dist')) : null;
  let copy;
  try {
    copy = cloneRepo(R);
    const ov = overlayWorktree(copy);
    rep.note(`bộ test chạy trong bản nháp ở thư mục tạm (đè lên bản nháp ${ov.copied} tệp đang thay đổi chưa commit, bỏ ${ov.removed} tệp đã xoá) — KHÔNG ghi vào cây đang kiểm`);
  } catch (e) { return rep.fail(`không tạo được bản nháp của repo để chạy bộ test: ${e.message}`); }

  // (0c) ĐO THẬT chốt «không chạy ở cây chính» — (0a) chỉ ĐỌC mã; ở đây CHẠY. Bản nháp vừa lập là clone của repo
  //      của cây nên CÓ commit gốc «bản nền…» trong lịch sử. Chép đúng thư viện + các script có ghi file ĐANG
  //      được dùng vào nó → cây VỪA chứa thư viện VỪA có commit gốc = đúng hình dạng của cây chính sau khi nhánh
  //      gói được gộp về (lúc đó «cây không có commit gốc» không còn nhận ra được cây chính — vd khi hàm chốt gọi
  //      một tên chưa import, lỗi bị try/catch nuốt mất). Chạy TỪNG script đó TỪ chính cây này (cwd = cây, tệp
  //      script nằm trong cây): script phải tự thoát 1 NGAY, in «… là CÂY CHÍNH …», và cây không bị ghi gì.
  const PROBE_MS = 20000; // script chốt đúng thoát sau ~1–2 s (nạp playwright + sharp, in một dòng, thoát); script không chốt thì đã bắt đầu clone / dựng / mở trình duyệt
  const PROBE_TOTAL_MS = 60000; // đã có script không tự thoát (mỗi lần ~PROBE_MS) thì không ngồi chờ đủ
  const need = writers.length + 1; // _b-lib.mjs + các script có ghi file
  const probeDir = path.join(copy, 'scripts', 'acceptance-game-led');
  let probeCopied = 0;
  try { fs.mkdirSync(probeDir, { recursive: true }); for (const f of ['_b-lib.mjs', ...writers]) { fs.copyFileSync(path.join(here, f), path.join(probeDir, f)); probeCopied++; } } catch { /* số tệp chép được báo ở dưới */ }
  let baseInCopy = null; try { baseInCopy = gitBaseCommit(copy); } catch { baseInCopy = null; }
  /** dấu của cả cây: tên các mục ở gốc + dấu (số tệp / byte / giờ mới nhất) của các thư mục git bỏ qua mà script có thể ghi + trạng thái git */
  const treeMark = () => {
    const dirStamp = (d) => { const p = path.join(copy, d); if (!fs.existsSync(p)) return `${d}:-`; const s = stamp(p); return `${d}:${s.n}/${s.bytes}/${s.newest}`; };
    return [fs.readdirSync(copy).sort().join('|'), ...['dist', 'dist-ios', 'test-results', 'public/corpus'].map(dirStamp), gitIn(copy, ['status', '--porcelain=v1', '--untracked-files=all']).out].join(' ‖ ');
  };
  const markBefore = treeMark();
  const probes = [];
  const probeReady = probeCopied === need && !!baseInCopy;
  if (probeReady) {
    for (const f of writers) {
      if (probes.reduce((s, p) => s + p.ms, 0) > PROBE_TOTAL_MS) break;
      const r = await R.run(process.execPath, [path.join(probeDir, f)], { cwd: copy, timeoutMs: PROBE_MS, env: NO_NET });
      const line = String(r.out || '').split(/\r?\n/).find((l) => /CÂY CHÍNH/.test(l)) || '';
      probes.push({ f: f.slice(0, 4), ms: r.ms, line: line.trim().split(copy).join('<cây>'), ok: r.code === 1 && !!line && !r.timedOut, why: r.timedOut ? `bị giết vì quá ${Math.round(PROBE_MS / 1000)} s mà CHƯA thoát (dòng cuối «${tailLines(r.out, 1).slice(0, 120)}»)` : `thoát ${r.code}${line ? '' : ', không in dòng «CÂY CHÍNH»'} («${tailLines(r.out, 1).slice(0, 120)}»)` });
    }
  }
  const markAfter = treeMark();
  const badProbes = probes.filter((p) => !p.ok);
  const probeMs = probes.reduce((s, p) => s + p.ms, 0);
  const sec = (ms) => `${Math.round(ms / 100) / 10} s`;
  const probeWhy = !baseInCopy ? `bản nháp ${copy} KHÔNG có commit gốc «bản nền cho ios-game-led» (gitBaseCommit → ${baseInCopy}) — không dựng được cây «vừa chứa thư viện vừa có commit gốc» để đo`
    : probeCopied < need ? `chỉ chép được ${probeCopied}/${need} tệp (thư viện + các script có ghi file) vào bản nháp ${probeDir}`
    : probes.length < writers.length ? `đo ${probes.length}/${writers.length} script rồi dừng sau ${sec(probeMs)}: ${badProbes.length} script KHÔNG tự thoát 1 ngay — ${badProbes.map((p) => `${p.f} ${p.why}`).join(' · ')}`
    : badProbes.length ? `${writers.length - badProbes.length}/${writers.length} script tự thoát 1 ngay; KHÔNG đạt: ${badProbes.map((p) => `${p.f} ${p.why}`).join(' · ')}`
    : `${writers.length}/${writers.length} script (${writers.map((f) => f.slice(0, 4)).join(', ')}) tự thoát 1 sau ${sec(Math.min(...probes.map((p) => p.ms)))}–${sec(Math.max(...probes.map((p) => p.ms)))} (tổng ${sec(probeMs)}), mỗi script in «${probes[0].line.slice(0, 170)}»`;
  rep.check(probeReady && writers.length > 0 && probes.length === writers.length && badProbes.length === 0, `chốt «không chạy ở cây chính» HOẠT ĐỘNG THẬT: đặt cwd ở một cây vừa chứa thư viện vừa có commit gốc (bản nháp ${path.basename(copy)}), chạy TỪNG script của bộ có ghi file (${writers.length} script) từ chính cây đó — mỗi script tự thoát 1 ngay và in «… là CÂY CHÍNH …»`, probeWhy);
  const markTxt = (m) => { const p = m.split(' ‖ '); return `${p.slice(1, 5).join(' · ')} · git status ${p[5].split(/\r?\n/).filter(Boolean).length} dòng`; };
  const ran = probes.map((p) => p.f).join(', ');
  rep.check(probes.length > 0 && markBefore === markAfter, 'chốt dừng script TRƯỚC KHI ghi gì: sau khi chạy các script đó tại cây «có thư viện + có commit gốc», cây không đổi (trạng thái git, dist/, dist-ios/, test-results/, public/corpus/ giữ nguyên)', probes.length === 0 ? 'chưa chạy được script nào tại cây đó nên không có gì để so' : markBefore === markAfter ? `không đổi sau ${ran}: ${markTxt(markAfter)}` : `cây đó ĐỔI sau khi chạy ${ran} — trước: ${markTxt(markBefore).slice(0, 260)} · sau: ${markTxt(markAfter).slice(0, 260)}`);

  const jobs = [...SUITES.map((s) => ({ label: `npm run ${s}`, npm: s })), ...NPCAI.map((f) => ({ label: `node scripts/${f}.mjs`, cmd: process.execPath, args: [`scripts/${f}.mjs`], crisis: f === 'test-crisis' }))];
  // R3b 18/12: trần mỗi lệnh theo SỐ LỆNH của chuỗi npm script (k = số phần cách bởi &&): max(170 s, k × 9 s) — chuỗi 50 lệnh chạy 346–351 s nên trần cũ 170 s giết oan; sàn 170 s giữ nguyên cho chuỗi ngắn
  const nCmd = (s) => 1 + (String((curPkg?.scripts || {})[s] || '').match(/&&/g) || []).length;
  const eachMs = (j) => Math.max(EACH_MS, (j && j.npm ? nCmd(j.npm) : 1) * 9000);
  const EXTRA = SUITES.reduce((s, x) => s + Math.max(0, eachMs({ npm: x }) - EACH_MS), 0); // chỉ cộng ĐÚNG phần vượt của các suite
  const cap = (j) => Math.max(15000, Math.min(eachMs(j), HARD_MS + EXTRA - (Date.now() - T0)));
  const once = async (j) => (j.npm ? R.npm(j.npm, { cwd: copy, timeoutMs: cap(j), env: NO_NET }) : R.run(j.cmd, j.args, { cwd: copy, timeoutMs: cap(j), env: NO_NET }));
  for (const j of jobs) {
    if (Date.now() - T0 > BUDGET_MS + EXTRA) { rep.fail(`${j.label} không chạy kịp: ${secs(Date.now() - T0)} đã qua — có lệnh trước đó treo hoặc chậm bất thường`); continue; }
    const t0 = Date.now();
    let r = await once(j);
    let retry = '';
    if (r.code !== 0 && !r.timedOut && !j.crisis && Date.now() - T0 < BUDGET_MS + EXTRA - 100000) {
      // một số test của repo nhạy thời gian (đo hạn chờ bằng đồng hồ): lỗi lần đầu thì chạy lại ĐÚNG MỘT lần và báo cả hai lần
      await new Promise((ok) => setTimeout(ok, 2000));
      const first = `lần 1 thoát ${r.code} sau ${secs(Date.now() - t0)}: «${tailLines(r.out, 1).slice(0, 140)}»`;
      r = await once(j);
      retry = r.code === 0 ? ` · ${first} → chạy lại đạt` : ` · ${first}`;
    }
    const dur = secs(Date.now() - t0);
    if (r.code === 0) { rep.check(true, `${j.label} thoát mã 0`, `${dur} · «${tailLines(r.out).slice(0, 90)}»${retry}`); continue; }
    if (!j.crisis) { rep.check(false, `${j.label} thoát mã 0`, `mã thoát ${r.timedOut ? `(bị giết vì quá giờ: k = ${nCmd(j.npm)}, trần = ${Math.round(cap(j) / 1000)}s)` : r.code} · ${dur} · dòng cuối: «${tailLines(r.out).slice(0, 150)}»${retry}`); continue; }
    // cổng khủng hoảng: so với chính tệp đó chạy trên MÃ GỐC
    let baseRows = null, how = '';
    try {
      const dir = R.tempDir('hq-b-base-');
      // xuất đúng mã gốc (trừ public/ — mô hình quá lớn, tệp test kiểu này không đọc): chạy tệp đó ở nguyên trạng của gốc
      gitArchiveTo(ROOT, base, ['scripts', 'src', 'package.json', 'worker', 'functions', 'selftest.mjs', 'vite.config.js', 'index.html', 'game.html', 'resources'], dir);
      R.junction(path.join(dir, 'node_modules'), path.join(ROOT, 'node_modules'));
      const b = await R.run(process.execPath, ['scripts/test-crisis.mjs'], { cwd: dir, timeoutMs: 120000, env: NO_NET });
      baseRows = rowsOf(b.out, dir); how = `mã gốc thoát ${b.code}`;
    } catch (e) { how = `không chạy được test-crisis trên mã gốc: ${e.message}`; }
    const now = rowsOf(r.out, copy);
    const key = (x) => `${x.name} ‖ ${x.reason}`;
    const baseFail = new Set((baseRows || []).filter((x) => !x.ok).map(key));
    const nowFail = now.filter((x) => !x.ok);
    const newRed = nowFail.filter((x) => !baseFail.has(key(x)));
    const okRed = nowFail.length > 0 && newRed.length === 0 && now.filter((x) => x.ok).length >= (baseRows || []).filter((x) => x.ok).length && !r.timedOut;
    rep.check(okRed, 'test-crisis (cổng khủng hoảng): thoát 0, hoặc chỉ đỏ đúng những test đã đỏ ở commit gốc với cùng lý do và số test đạt không ít hơn', r.timedOut ? `bị giết vì quá giờ: k = ${nCmd(j.npm)}, trần = ${Math.round(cap(j) / 1000)}s` : !baseRows ? how : nowFail.length === 0 ? `thoát ${r.code} nhưng không đọc được dòng kết quả «✓ / ✗» nào (${tailLines(r.out, 2).slice(0, 160)})` : okRed ? `đỏ đúng ${nowFail.length} test đã đỏ ở gốc: «${nowFail.map((x) => x.name.slice(0, 60)).join('»; «')}» · ${now.filter((x) => x.ok).length} đạt (gốc: ${(baseRows || []).filter((x) => x.ok).length} đạt, ${how})` : `${newRed.length ? `test đỏ MỚI so với gốc: «${newRed.map((x) => x.name.slice(0, 70)).join('»; «')}»` : `số test đạt ${now.filter((x) => x.ok).length} ít hơn ở gốc (${(baseRows || []).filter((x) => x.ok).length})`} · thoát ${r.code} · ${dur} · ${how}`);
  }
  // (cuối) bằng chứng trực tiếp: cây đang kiểm không bị bộ test ghi vào
  const distAfter = fs.existsSync(path.join(ROOT, 'dist')) ? stamp(path.join(ROOT, 'dist')) : null;
  const sameDist = distBefore ? !!(distAfter && distAfter.n === distBefore.n && distAfter.bytes === distBefore.bytes && distAfter.newest === distBefore.newest) : !distAfter;
  const stampTxt = (s) => (s ? `${s.n} tệp · ${(s.bytes / 1048576).toFixed(1)} MB · mới nhất ${new Date(s.newest).toISOString()}` : 'không có');
  rep.check(sameDist, 'cây đang kiểm không bị bộ test ghi vào: dist/ của cây giữ nguyên trước và sau khi chạy (số tệp, số byte, dấu giờ mới nhất)', sameDist ? (distBefore ? `dist/ giữ nguyên: ${stampTxt(distBefore)}` : 'cây không có dist/ trước và sau khi chạy') : `dist/ của cây ĐỔI sau khi chạy bộ test — trước: ${stampTxt(distBefore)} · sau: ${stampTxt(distAfter)}`);
}, { limitMs: 900000 });
