// ============================================================================
//  c-10 — MỌI TEST HIỆN CÓ của phần mạng và tiền chạy NGOẠI TUYẾN (node thuần, không máy chủ) vẫn đạt
//        trên mã của cây đang kiểm.                           [KẾT QUẢ BẮT BUỘC 7 · chốt hồi quy]
//
//  Phạm vi lấy TỰ ĐỘNG từ package.json của cây đang kiểm (như repo tự chạy chúng, kể cả cờ --import):
//   · mọi test của script npm test:hardening (12 test gia cố worker) và test:mmo (2 test giao thức/phòng);
//   · mọi test khác nạp mô-đun mạng/tiền của máy chủ (worker/index.js, quan-room, economy, accounts, auth,
//     llm; src/game econ-core, transfer, net, protocol, inventory, market, divination);
//   · các test tiền / tài khoản / bản lưu cố định: test-game-transfer, test-money-recovery,
//     test-game-recovery-account, test-save-conflict, test-game-auth;
//   trừ test cần máy chủ (thuộc c-09). Phạm vi là HỢP với các test loại đó ở BẢN GỐC package.json (commit
//   nền): test bị gỡ khỏi script npm vẫn được chạy và bị báo. Đạt = thoát mã 0.
//  CHỐNG NỚI TEST: mỗi file test được so với BẢN GỐC ở commit nền (ca6db5d — «chụp cây chính 2026-12-12 —
//  bản nền cho ios-game-led»). File nào đã bị sửa thì NGOÀI bản trong cây, bộ kiểm còn chạy BẢN GỐC (nội dung
//  lấy từ git, nạp qua hook `load` của Node — _c-baseline-*.mjs) trên chính mã đã sửa: bản gốc phải vẫn đạt.
//  SỬA 16/12/2026 (chủ run, sau khi bộ tiêu chuẩn C đã được chấp nhận): các test MỚI của gói (test-econ-ledger,
//  test-quan-admit, test-ws-gate) được đăng ký vào script npm test:game theo yêu cầu kiểm toán nhưng KHÔNG có ở
//  commit nền ca6db5d — baselineStatus() vẫn trả 'changed' với file vắng ở nền (diff khác rỗng) nên bộ kiểm đòi
//  «bản gốc» oan và báo «không lấy được bản gốc» / «test bị nới để che lỗi?». Giờ: với test KHÔNG có ở nền
//  (baselineHas = false) bộ kiểm KHÔNG đòi bản gốc, KHÔNG báo nới; chạy trên mã đã sửa như thường — đạt thì ghi
//  rõ «(test mới — không có bản gốc để đối chiếu; chỉ kiểm: đạt trên mã đã sửa)», đỏ thì vẫn KHÔNG ĐẠT. Test CÓ
//  sẵn ở nền: phép «vẫn phải lấy được bản gốc / bản gốc phải đạt / không bị nới» GIỮ NGUYÊN, không yếu hơn.
//  Chạy: cd <cây đang kiểm> && node <cây chính>/scripts/acceptance-game-led/c-10-test-hien-co-mang-va-tien-ngoai-tuyen.mjs
// ============================================================================
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeReporter, armWatchdog, npmTestIndex, baselineTestIndex, serverTestFiles, offlineTestFiles, baselineStatus, baselineAvailable, baselineHas, BASELINE_COMMIT, runTest, summarizeOut, reportCrash, ROOT } from './_c-lib.mjs';

const TEST_MS = 120000;

const R = makeReporter('c-10 · mọi test hiện có của phần mạng và tiền (ngoại tuyến) vẫn đạt');
let tmpDir = null;
const stopWatch = armWatchdog(7 * 60 * 1000, async () => { if (tmpDir) { try { fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (e) { /* bỏ */ } } }, R);

try {
  const idx = npmTestIndex();
  const base = baselineTestIndex(); // chỉ mục test của BẢN GỐC package.json (null: cây không có git/commit nền)
  const serverFiles = serverTestFiles(idx, base);
  const files = offlineTestFiles(idx, serverFiles, base);
  if (!files.length) R.cannot('package.json của cây đang kiểm không liệt kê test nào của phần mạng/tiền theo cách của repo (script test… chạy «node scripts/test-*.mjs») và các file mặc định cũng không có');
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-acc-c-off-'));
  const env = { TEMP: tmpDir, TMP: tmpDir };
  if (!baselineAvailable()) R.note(`KHÔNG đối chiếu được bản nền ${BASELINE_COMMIT} (cây đang kiểm không phải cây git hoặc không còn commit này) — chỉ chạy test có trong cây, không phát hiện được test bị nới hay bị gỡ`);
  R.note(`phạm vi: ${files.length} test ngoại tuyến (hợp của package.json hiện thời và bản gốc) — ${files.map((f) => path.basename(f, '.mjs').replace(/^test-/, '')).join(', ')}`);
  const verdict = (rel, r, how, fresh = false) => {
    const sum = summarizeOut(r.out, 14);
    if (r.code === 0) { R.ok(`test hiện có ${rel} đạt — ${how}${fresh ? ' (test mới — không có bản gốc để đối chiếu; chỉ kiểm: đạt trên mã đã sửa)' : ''} (${r.ms} ms · ${sum.last.slice(0, 90)})`); return true; }
    R.fail(`test hiện có ${rel} KHÔNG đạt — ${how} (thoát mã ${r.code}${r.timeout ? ', quá 120 giây' : ''}) · dòng cuối: ${sum.last.slice(0, 160)}`);
    R.note(`--- đuôi output của ${rel} ---\n${sum.tail}`);
    return false;
  };
  const changed = [];
  for (const rel of files) {
    const info = idx.get(rel) || (base && base.get(rel)) || { loader: null, scripts: [] };
    if (!fs.existsSync(path.join(ROOT, rel))) { R.fail(`cây đang kiểm không còn file test hiện có ${rel} — test bị xoá khỏi cây`); continue; }
    const fresh = !baselineHas(rel); // (SỬA 16/12/2026) test MỚI của gói — không có ở commit nền
    const how = info.loader ? `nguyên văn, loader ${info.loader} như package.json` : 'nguyên văn';
    const r = await runTest(rel, { loader: info.loader, env, timeoutMs: TEST_MS, tmpDir });
    verdict(rel, r, how, fresh);
    // test vẫn phải được package.json chạy tự động
    if (!idx.has(rel)) R.fail(`test ${rel} ĐÃ BỊ GỠ khỏi mọi script npm «test…» của package.json (commit ${BASELINE_COMMIT} còn chạy nó) — không còn được chạy tự động`);
    else if (base && !base.has(rel)) R.note(`LƯU Ý CHO NGƯỜI ĐỌC DIFF: test ${rel} là test MỚI so với commit ${BASELINE_COMMIT} (không đòi bản gốc ở nền vì nó không có ở nền) — đọc diff của file test này`);
    if (!fresh && baselineStatus(rel) === 'changed') {
      changed.push(rel);
      const r0 = await runTest(rel, { loader: info.loader, env, timeoutMs: TEST_MS, original: true, tmpDir });
      if (verdict(rel, r0, `BẢN GỐC ở commit ${BASELINE_COMMIT}`)) R.note(`LƯU Ý CHO NGƯỜI ĐỌC DIFF: test ${rel} ĐÃ BỊ SỬA so với commit ${BASELINE_COMMIT} — đọc diff của file test này (xem có nới assert không)`);
      else R.fail(`test hiện có ${rel} ĐÃ BỊ SỬA và BẢN GỐC (commit ${BASELINE_COMMIT}) không còn đạt trên mã đã sửa — test bị nới để che lỗi?`);
    }
  }
  if (changed.length) R.note(`tóm tắt cho người đọc diff: ${changed.length} test trong phạm vi đã bị sửa so với commit nền: ${changed.join(', ')}`);
  if (base && baselineStatus('package.json') === 'changed') R.note(`LƯU Ý CHO NGƯỜI ĐỌC DIFF: package.json đã bị sửa so với commit ${BASELINE_COMMIT} — đọc diff của phần scripts/test`);
} catch (e) {
  reportCrash(R, e);
} finally {
  if (tmpDir) { try { fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (e) { /* bỏ */ } }
  stopWatch();
  process.exit(await R.finish());
}
