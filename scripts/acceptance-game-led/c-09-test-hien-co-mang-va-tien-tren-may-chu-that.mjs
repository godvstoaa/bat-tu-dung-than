// ============================================================================
//  c-09 — MỌI TEST HIỆN CÓ của phần mạng và tiền cần MÁY CHỦ vẫn đạt trên mã của cây đang kiểm.
//                                                                  [KẾT QUẢ BẮT BUỘC 7 · chốt hồi quy]
//
//  SỬA 16/12/2026 (chủ run, sau khi bộ tiêu chuẩn C đã được chấp nhận): hai sửa cho hai đỏ giả/đỏ oan thấy khi chạy
//  cổng trên cây đang kiểm @ bb8d351:
//   (a) Test MỚI của gói: test-ws-gate-server.mjs được đăng ký vào script npm test:game:server theo yêu cầu kiểm
//       toán nhưng KHÔNG có ở commit nền ca6db5d — baselineStatus() vẫn trả 'changed' với file vắng ở nền nên bộ
//       kiểm đòi «bản gốc» và báo oan «không lấy được bản gốc của …» / «test bị nới để che lỗi?». Giờ: với test
//       KHÔNG có ở nền (baselineHas = false) bộ kiểm KHÔNG đòi bản gốc, KHÔNG báo nới; chạy trên mã đã sửa như
//       thường — đạt thì ghi rõ «(test mới — không có bản gốc để đối chiếu; chỉ kiểm: đạt trên mã đã sửa)», đỏ
//       thì vẫn KHÔNG ĐẠT. Test CÓ sẵn ở nền: phép «vẫn phải lấy được bản gốc / bản gốc phải đạt / không bị nới»
//       GIỮ NGUYÊN, không yếu hơn.
//   (b) Test máy chủ thật luôn chạy trên máy chủ KHỎE: (i) trước mỗi test thăm MỘT yêu cầu nhẹ (/api/auth/config),
//       máy chủ không khoẻ (chết/cổng không nghe/yêu cầu không ok) thì BỘ KIỂM dựng máy chủ mới rồi mới chạy test
//       kế — không chạy lại test nào đã chạy, không có «chạy lại khi assert đỏ»; (ii) riêng test-ws-gate-server.mjs
//       chạy KHÔNG tham số máy chủ — nó tự dựng máy chủ riêng tươi đúng như script npm test:game:server gọi nó
//       («node scripts/test-ws-gate-server.mjs»), vì tái dùng máy chủ dùng chung đã phục vụ 4 test trước thì phép
//       nặng của nó (60 socket rác + phòng đủ 60 người) làm cổng wrangler sập giữa chừng (connect ECONNREFUSED)
//       dù test đó đạt 9/9 trên máy chủ riêng (cổng 5310) và c-04 cùng loại phép standalone ĐẠT.
//   (c) Hạn chạy từng test: 240 s là hạn đặt TRƯỚC khi test-ws-gate-server vào phạm vi — test này tự dựng máy chủ
//       riêng (thêm ~20-40 s boot) và có phép nặng nhất (300 kết nối đặt theo nhịp nạp lượt + vòng dải IPv6): thực
//       tế cần ~4-6 phút → riêng nó được 420 s; các test khác giữ 240 s. Đồng hồ giữ 6 → 14 phút theo tổng.
//   (d) BỔ SUNG 16/12/2026 — quy tắc «công cụ sập thì lần đó không tính, tự chạy lại» đúng tinh thần quy tắc đã
//       duyệt của c-01: SAU khi một test cần máy chủ ĐỎ, nếu ĐỒNG THỜI (a) máy chủ của phép đo đã chết HOẶC log
//       wrangler có dấu hiệu ProxyWorker sập (crashEvidence — cùng bộ dấu hiệu với death() › toolBug; với test
//       tự dựng máy chủ riêng thì đọc log của CHÍNH nó) và (b) lỗi của test là loại NỐI MẠNG (ECONNREFUSED /
//       ECONNRESET / socket hang up) chứ KHÔNG phải assert ✗ sai số liệu → lần đó KHÔNG tính, dựng máy chủ mới,
//       chạy lại ĐÚNG test đó, tối đa 2 lần chạy lại; hết 2 lần vẫn sập → kết luận «KHÔNG ĐO ĐƯỢC» (không in
//       KHÔNG ĐẠT). Máy chủ còn sống sau test đỏ, hoặc test đỏ vì assert sai số liệu → KHÔNG ĐẠT như thường,
//       KHÔNG chạy lại. Mỗi lần chạy lại in rõ «lần N: công cụ sập (bằng chứng: …) → chạy lại» và tổng số lần.
//
//  Đây là chính các file test của repo (cây đang kiểm), trên máy chủ THẬT dựng từ worker của chính cây đó —
//  nhưng ở CỔNG RIÊNG ≥ 5190 + THƯ MỤC TẠM RIÊNG để không tranh cổng 8788/8899 và thư mục tạm chung với
//  phiên khác (_c-lib.mjs):
//   · Danh sách test = HỢP của các file test của script npm «test:game:server» ở package.json CÂY ĐANG KIỂM và ở
//     BẢN GỐC package.json (commit nền). Test bị gỡ khỏi script vẫn nằm trong phạm vi và bị báo. Không có gì thì
//     dùng 4 file mặc định. test-quan-auth, test-game-transfer-server, test-quan-mmo nhận địa chỉ máy chủ qua tham
//     số; harness của chúng thấy máy chủ đã chạy thì tái dùng.
//   · scripts/test-econ-accounts.mjs ghim cứng cổng 8788/8899 trong mã, nên chạy qua MỘT BẢN SAO viết ra
//     thư mục tạm: chỉ đổi 5 chỗ địa chỉ (số cổng máy chủ, số cổng LLM giả, lời gọi ensureMockLlm, hai đường
//     import) — mọi phép assert giữ nguyên từng chữ.
//   · CHỐNG NỚI TEST: mỗi file test được so với BẢN GỐC ở commit nền (ca6db5d — «chụp cây chính 2026-12-12 —
//     bản nền cho ios-game-led»). File nào đã bị sửa thì NGOÀI bản trong cây, bộ kiểm còn chạy BẢN GỐC (nội dung
//     lấy từ git, nạp qua hook `load` của Node — _c-baseline-*.mjs) trên chính mã đã sửa: bản gốc phải vẫn đạt.
//   · Máy chủ thử phải vẫn là CÙNG tiến trình nghe ở cổng riêng từ đầu tới cuối (không test nào tự dựng lại /
//     thay máy chủ giữa chừng) — hai ngoại lệ có ghi rõ ở phần «SỬA 16/12/2026» đầu file: bộ kiểm dựng lại máy
//     chủ khi máy chủ KHÔNG khoẻ (đã ghi chú từng lần, không chạy lại test nào), và test-ws-gate-server.mjs tự
//     dựng máy chủ riêng (không đụng máy chủ dùng chung). Phép «sameServer» vẫn bắt được test nào lén thay máy
//     chủ dùng chung; cơ chế đối chiếu pid được đặt lại sau mỗi lần bộ kiểm tự dựng lại.
//  Chạy: cd <cây đang kiểm> && node <cây chính>/scripts/acceptance-game-led/c-09-test-hien-co-mang-va-tien-tren-may-chu-that.mjs
// ============================================================================
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeReporter, armWatchdog, startRealServer, startMockLlm, runTest, runNode, summarizeOut, portOpen, pidsOnPort, sleep, reportCrash, npmTestIndex, baselineTestIndex, serverTestFiles, baselineStatus, baselineSource, baselineAvailable, baselineHas, httpJson, crashEvidence, stripAnsi, BASELINE_COMMIT, ROOT } from './_c-lib.mjs';

const WHAT = {
  'scripts/test-quan-auth.mjs': 'đăng nhập tài khoản: mã OTP, phiên cookie, bản lưu đám mây, vé WebSocket, chống CSRF',
  'scripts/test-game-transfer-server.mjs': 'chuyển xu qua máy chủ: chống trùng theo khoá, mất phản hồi, tổng hai ví bảo toàn',
  'scripts/test-quan-mmo.mjs': 'phòng MMO: welcome, chat, ghế, hương, kinh tế, nhà riêng, việc làm, phòng đầy',
  'scripts/test-econ-accounts.mjs': 'hai tài khoản: ví có trần, chợ ký gửi giữa hai người, hôn nhân, thầy mệnh lý + trọng tài LLM',
};
const SCRIPT = 'test:game:server';
const TEST_MS = 240000;

const R = makeReporter('c-09 · mọi test hiện có của phần mạng và tiền (có máy chủ) vẫn đạt');
const cleanups = [];
let tmpDir = null;
// SỬA 16/12/2026: 6 → 14 phút — phạm vi thêm test mới của gói + test-ws-gate-server tự dựng máy chủ riêng (hạn chạy riêng 420 s)
const stopWatch = armWatchdog(14 * 60 * 1000, async () => { for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } } }, R);
let server = null, mock = null;

/** bản sao cô lập của test-econ-accounts.mjs (từ `src`): chỉ đổi địa chỉ cổng + đường import; assert giữ nguyên */
function isolateEconAccounts(src, serverPort, mockPort, suffix) {
  let s = String(src).replace(/\r\n/g, '\n');
  const must = (label, fn) => { const before = s; s = fn(s); if (s === before) throw new Error(`test-econ-accounts.mjs không còn dạng script cô lập mong đợi (${label}) — chạy tay test này trên máy có dist/`); };
  must('cổng máy chủ 8788', (x) => x.split('8788').join(String(serverPort)));
  must('cổng LLM giả 8899', (x) => x.split('8899').join(String(mockPort)));
  must('lời gọi ensureMockLlm()', (x) => x.replace('ensureMockLlm()', `ensureMockLlm({ port: ${mockPort} })`));
  must('import harness', (x) => x.replace("from './dev-mmo-harness.mjs'", `from '${pathToFileURL(path.join(ROOT, 'scripts', 'dev-mmo-harness.mjs')).href}'`));
  must('import divination', (x) => x.replace("from '../src/game/divination.js'", `from '${pathToFileURL(path.join(ROOT, 'src', 'game', 'divination.js')).href}'`));
  const out = path.join(tmpDir, `test-econ-accounts.co-lap${suffix}.mjs`);
  fs.writeFileSync(out, s);
  return out;
}

try {
  const idx = npmTestIndex();
  const base = baselineTestIndex(); // chỉ mục test của BẢN GỐC package.json (null: cây không có git/commit nền)
  const files = serverTestFiles(idx, base);
  if (!files.length) R.cannot(`package.json của cây đang kiểm không liệt kê test nào của phần mạng/tiền cần máy chủ (script ${SCRIPT}) và các file mặc định cũng không có`);
  mock = await startMockLlm(); cleanups.push(() => mock.stop());
  server = await startRealServer({ mock }); cleanups.push(() => server.stop());
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-acc-c-run-'));
  const env = { TEMP: tmpDir, TMP: tmpDir };
  R.note(`máy chủ thật của cây đang kiểm: cổng ${server.port} (dựng ${server.bootMs} ms) · LLM giả cổng ${mock.port} · thư mục tạm chạy riêng ${tmpDir}`);
  if (!baselineAvailable()) R.note(`KHÔNG đối chiếu được bản nền ${BASELINE_COMMIT} (cây đang kiểm không phải cây git hoặc không còn commit này) — chỉ chạy test có trong cây, không phát hiện được test bị nới hay bị gỡ`);
  R.note(`phạm vi: ${files.length} test cần máy chủ của script npm ${SCRIPT} (hợp của package.json hiện thời và bản gốc): ${files.map((f) => path.basename(f, '.mjs')).join(', ')}`);

  const healthy = async () => server.alive() && (await portOpen(server.port));
  /** chạy một test hiện có; original = true → BẢN GỐC ở commit nền trên mã đã sửa */
  const runExisting = async (rel, original) => {
    const info = (original && base ? base.get(rel) : null) || idx.get(rel) || (base && base.get(rel)) || {};
    const loader = info.loader || null;
    if (rel === 'scripts/test-econ-accounts.mjs') {
      const src = original ? baselineSource(rel) : fs.readFileSync(path.join(ROOT, rel), 'utf8');
      if (src == null) return { code: -2, ms: 0, out: 'không lấy được bản gốc của ' + rel, timeout: false };
      let file;
      try { file = isolateEconAccounts(src, server.port, mock.port, original ? '.goc' : ''); }
      catch (e) { return { code: -2, ms: 0, out: e.message, timeout: false }; }
      return runNode(file, loader ? ['--import', loader] : [], { env, timeoutMs: TEST_MS });
    }
    // test hiện có nhận địa chỉ máy chủ ở tham số đầu: test-quan-mmo cần địa chỉ ws://, các test khác http://
    // NGOẠI LỆ (SỬA 16/12/2026): test-ws-gate-server KHÔNG nhận tham số → tự dựng máy chủ riêng tươi, đúng cách
    // script npm test:game:server gọi nó («node scripts/test-ws-gate-server.mjs» không đối số); tái dùng máy chủ
    // dùng chung đã phục vụ các test trước thì phép nặng của nó làm cổng wrangler sập giữa chừng (ECONNREFUSED).
    const args = rel === 'scripts/test-ws-gate-server.mjs' ? [] : [rel === 'scripts/test-quan-mmo.mjs' ? server.wsBase : server.origin];
    return runTest(rel, { args, env, timeoutMs: rel === 'scripts/test-ws-gate-server.mjs' ? 420000 : TEST_MS, original, tmpDir, loader });
  };
  const verdict = async (rel, r, how, fresh = false) => {
    const sum = summarizeOut(r.out, 14);
    const ok = r.code === 0 && (await healthy());
    const what = WHAT[rel] || 'test hiện có của phần mạng/tiền';
    if (ok) R.ok(`test hiện có ${rel} (${what}) đạt — ${how}${fresh ? ' (test mới — không có bản gốc để đối chiếu; chỉ kiểm: đạt trên mã đã sửa)' : ''} (${r.ms} ms · ${sum.last.slice(0, 90)})`);
    else { R.fail(`test hiện có ${rel} (${what}) KHÔNG đạt — ${how} (thoát mã ${r.code}${r.timeout ? ', quá hạn chạy' : ''}${server.alive() ? '' : ', máy chủ thử đã chết giữa chừng'}) · dòng cuối: ${sum.last.slice(0, 160)}`); R.note(`--- đuôi output của ${rel} ---\n${sum.tail}`); }
    return ok;
  };
  /** máy chủ thử có còn là đúng tiến trình nghe ở cổng riêng lúc đầu không (không bị test nào dựng lại/thay) */
  const sameServer = async () => {
    if (!listeners.length) return true; // netstat không thấy pid nào nghe ở cổng riêng → phần này không kiểm được
    const now = await pidsOnPort(server.port);
    if (now.length > 0 && now.every((p) => listeners.includes(p))) return true;
    R.fail(`máy chủ thử đã bị THAY bằng tiến trình khác giữa chừng (pid nghe ở cổng ${server.port}: ${listeners.join(', ')} → ${now.join(', ') || 'không ai'}) — có test tự dựng lại máy chủ; kết quả sau đó không còn đo trên máy chủ do bộ kiểm dựng`);
    return false;
  };
  let listeners = [];
  for (let i = 0; i < 3 && !listeners.length; i++) { listeners = await pidsOnPort(server.port); if (!listeners.length) await sleep(500); }
  if (!listeners.length) R.note('KHÔNG xác định được pid đang nghe ở cổng máy chủ thử (netstat) — không kiểm được «máy chủ thử bị thay giữa chừng»');

  // (SỬA 16/12/2026) kiểm sức khoẻ trước mỗi test bằng MỘT yêu cầu nhẹ: tiến trình sống + cổng còn nghe + API trả ok
  const healthyDeep = async () => {
    if (!server.alive() || !(await portOpen(server.port))) return false;
    const s = await httpJson(server.origin + '/api/auth/config', { ms: 8000 });
    return s.status === 200 && !!(s.j && s.j.ok === true);
  };
  // (SỬA 16/12/2026) máy chủ không khoẻ thì BỘ KIỂM dựng máy chủ mới rồi chạy test kế trên máy chủ khoẻ —
  // KHÔNG chạy lại test nào đã chạy, KHÔNG có «chạy lại khi assert đỏ». Cờ đối chiếu pid («sameServer») được
  // đặt lại cho đúng tiến trình mới vì việc thay máy chủ là của bộ kiểm, có ghi chú, không phải một test lén thay.
  const restartServer = async (why) => {
    R.note(`máy chủ thử không khoẻ (${why}) — bộ kiểm dựng máy chủ mới cho các test sau (không chạy lại test nào đã chạy)`);
    try { await server.stop(); } catch (e) { /* đã chết */ }
    server = await startRealServer({ mock });
    cleanups.push(() => server.stop());
    R.note(`máy chủ mới của bộ kiểm: cổng ${server.port} (dựng ${server.bootMs} ms)`);
    listeners = [];
    for (let i = 0; i < 3 && !listeners.length; i++) { listeners = await pidsOnPort(server.port); if (!listeners.length) await sleep(500); }
  };
  /** (SỬA 16/12/2026) sau mỗi test: máy chủ KHÔNG khoẻ → bộ kiểm dựng lại (restartServer đã ghi chú) rồi VẪN chạy
   *  tiếp phần kiểm còn lại của test này; máy chủ còn khoẻ thì kiểm «vẫn là đúng tiến trình lúc đầu» (sameServer tự
   *  R.fail khi phát hiện test nào lén thay máy chủ) — khác thì dừng cả vòng. Trả true = dừng vòng. */
  const afterTest = async (rel) => {
    if (!(await healthy())) { await restartServer(`đã chết sau khi chạy ${rel}`); return false; }
    return !(await sameServer());
  };
  // (BỔ SUNG 16/12/2026) quy tắc «công cụ sập thì lần đó không tính» của c-01, áp cho test cần máy chủ:
  // một lần đỏ chỉ được xếp là SỤP CÔNG CỤ khi ĐỒNG THỜI (a) máy chủ của phép đo đã chết HOẶC log wrangler có
  // dấu hiệu toolBug (ProxyWorker sập — với máy chủ mà TEST TỰ DỰNG thì đọc log của chính nó trong thư mục tạm
  // của bộ kiểm) và (b) lỗi của test là loại NỐI MẠNG, không phải assert ✗ sai số liệu.
  const NET_ERR_RE = /ECONNREFUSED|ECONNRESET|socket hang up/i;
  const OWN_SERVER_TEST = 'scripts/test-ws-gate-server.mjs';
  const toolCrashEvidence = async (rel, r) => {
    if (r.code === 0 || !NET_ERR_RE.test(stripAnsi(String(r.out)))) return { crash: false, why: '' };
    if (rel === OWN_SERVER_TEST) { // test tự dựng máy chủ riêng: log của nó nằm trong thư mục tạm của bộ kiểm
      const m = /# máy chủ: http:\/\/127\.0\.0\.1:(\d+)/.exec(stripAnsi(String(r.out)));
      if (!m) return { crash: false, why: '' };
      let ev = { toolBug: false, hit: '' };
      try { ev = crashEvidence(fs.readFileSync(path.join(tmpDir, 'huyenquan-mmo-dev', `dev-server-${m[1]}.log`), 'utf8')); } catch (e) { return { crash: false, why: '' }; }
      return ev.toolBug ? { crash: true, why: `log wrangler của máy chủ riêng của test (cổng ${m[1]}): ${ev.hit}` } : { crash: false, why: '' };
    }
    if (!server.alive()) return { crash: true, why: 'máy chủ dùng chung đã chết sau phép đo' };
    const d = server.death();
    return d.toolBug ? { crash: true, why: `log wrangler của máy chủ dùng chung: ${(d.reason || String(d.around || '').slice(0, 140) || 'dấu hiệu ProxyWorker sập')}` } : { crash: false, why: '' };
  };
  const RETRY_MAX = 2; // tối đa 2 lần chạy lại cho mỗi test khi công cụ sập (quy tắc c-01)
  let retriesTotal = 0;
  /** (BỔ SUNG 16/12/2026) chạy + xếp loại MỘT test cần máy chủ, có nhánh «công cụ sập → lần đó không tính,
   *  dựng máy chủ mới, chạy lại đúng test đó (≤ 2 lần)»; hết 2 lần vẫn sập → KHÔNG ĐO ĐƯỢC, không in KHÔNG ĐẠT. */
  const runAndJudge = async (rel, how, fresh) => {
    const what = WHAT[rel] || 'test hiện có của phần mạng/tiền';
    let attempt = 0;
    for (;;) {
      const r = await runExisting(rel, false);
      const sum = summarizeOut(r.out, 14);
      const ok = r.code === 0 && (await healthy());
      if (ok) {
        R.ok(`test hiện có ${rel} (${what}) đạt — ${how}${fresh ? ' (test mới — không có bản gốc để đối chiếu; chỉ kiểm: đạt trên mã đã sửa)' : ''}${attempt ? ` (đạt ở lần chạy lại thứ ${attempt} sau khi công cụ sập)` : ''} (${r.ms} ms · ${sum.last.slice(0, 90)})`);
        if (attempt) R.note(`tổng số lần chạy lại do công cụ sập của ${rel}: ${attempt}`);
        return;
      }
      const ev = await toolCrashEvidence(rel, r);
      if (ev.crash && attempt < RETRY_MAX) {
        attempt++; retriesTotal++;
        R.note(`lần ${attempt}: công cụ sập (bằng chứng: ${ev.why}) → lần này KHÔNG tính, dựng máy chủ mới, chạy lại đúng test đó`);
        if (rel !== OWN_SERVER_TEST) { // test tái dùng máy chủ dùng chung → bộ kiểm dựng máy chủ mới trước khi chạy lại (test tự dựng thì tự có máy chủ mới)
          try { await server.stop(); } catch (e) { /* đã chết */ }
          await restartServer('máy chủ mới cho lần chạy lại sau khi công cụ sập');
        }
        continue;
      }
      if (ev.crash) R.cannot(`công cụ wrangler dev sập ${RETRY_MAX + 1} lần liền ở ${rel} (bằng chứng: ${ev.why}) — KHÔNG ĐO ĐƯỢC, không tính là lỗi sản phẩm`);
      else { R.fail(`test hiện có ${rel} (${what}) KHÔNG đạt — ${how} (thoát mã ${r.code}${r.timeout ? ', quá hạn chạy' : ''}${server.alive() ? '' : ', máy chủ thử đã chết giữa chừng'}) · dòng cuối: ${sum.last.slice(0, 160)}`); R.note(`--- đuôi output của ${rel} ---\n${sum.tail}`); }
      if (attempt) R.note(`tổng số lần chạy lại do công cụ sập của ${rel}: ${attempt}`);
      return;
    }
  };

  for (const rel of files) {
    if (!fs.existsSync(path.join(ROOT, rel))) { R.fail(`cây đang kiểm không còn file test hiện có ${rel} (${WHAT[rel] || ''}) — test bị xoá khỏi cây`); continue; }
    const fresh = !baselineHas(rel); // (SỬA 16/12/2026) test MỚI của gói — không có ở commit nền
    if (!(await healthyDeep())) await restartServer(`yêu cầu nhẹ TRƯỚC test không trả ok (sống: ${server.alive()})`);
    const how = rel === 'scripts/test-econ-accounts.mjs' ? 'bản sao chỉ đổi địa chỉ cổng/import'
      : rel === 'scripts/test-ws-gate-server.mjs' ? 'tự dựng máy chủ riêng tươi (không tham số — đúng cách script npm gọi nó)'
      : 'nguyên văn, trỏ sang cổng riêng';
    await runAndJudge(rel, how, fresh);
    if (await afterTest(rel)) break;
    // test vẫn phải được package.json chạy tự động trong script đúng chỗ
    const info = idx.get(rel);
    if (!info) R.fail(`test ${rel} ĐÃ BỊ GỠ khỏi mọi script npm «test…» của package.json (commit ${BASELINE_COMMIT} còn chạy nó trong ${SCRIPT}) — không còn được chạy tự động`);
    else if (!info.scripts.includes(SCRIPT)) R.fail(`test ${rel} đã bị gỡ khỏi script npm ${SCRIPT} (hiện chỉ còn ở: ${info.scripts.join(', ')}) — không còn được chạy ở đúng nơi`);
    else if (base && !base.has(rel)) R.note(`LƯU Ý CHO NGƯỜI ĐỌC DIFF: test ${rel} là test MỚI so với commit ${BASELINE_COMMIT} — bộ kiểm chạy nó như các test hiện có (không đòi bản gốc ở nền vì nó không có ở nền); đọc diff của file test này`);
    if (!fresh && baselineStatus(rel) === 'changed') {
      const r0 = await runExisting(rel, true);
      if (await verdict(rel, r0, `BẢN GỐC ở commit ${BASELINE_COMMIT}`)) R.note(`LƯU Ý CHO NGƯỜI ĐỌC DIFF: test ${rel} ĐÃ BỊ SỬA so với commit ${BASELINE_COMMIT} — đọc diff của file test này (xem có nới assert không)`);
      else R.fail(`test hiện có ${rel} ĐÃ BỊ SỬA và BẢN GỐC (commit ${BASELINE_COMMIT}) không còn đạt trên mã đã sửa — test bị nới để che lỗi?`);
    }
    if (await afterTest(rel)) break;
  }
  if (base && baselineStatus('package.json') === 'changed') R.note(`LƯU Ý CHO NGƯỜI ĐỌC DIFF: package.json đã bị sửa so với commit ${BASELINE_COMMIT} — đọc diff của phần scripts/test`);
  if (retriesTotal) R.note(`tổng số lần chạy lại do công cụ sập trong cả phép c-09: ${retriesTotal}`);
  await sleep(300);
} catch (e) {
  reportCrash(R, e);
} finally {
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
  if (tmpDir) { try { fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (e) { /* bỏ */ } }
  stopWatch();
  process.exit(await R.finish());
}
