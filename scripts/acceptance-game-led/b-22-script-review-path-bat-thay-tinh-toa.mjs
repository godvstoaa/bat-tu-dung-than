// ============================================================================
//  b-22 — scripts/verify-ios-review-path.mjs (sau viết lại) BẮT ĐƯỢC việc THẦY không còn khung
//         hỏi — tên gọi và các gian bói vẫn nguyên.
//  · Trên BẢN NHÁP (git clone ở thư mục tạm — không đụng repo gốc hay cây đang kiểm) của mã ĐÃ
//    COMMIT ở HEAD:
//      (a) dựng HEAD → vào thế giới → mở TỪNG gian + lối Sổ Mệnh: còn chỗ nào mở ra
//          khung hỏi thầy (phải có ≥ 1 gian);
//      (b) vá CUỐI src/game/features.js: FEATURES.ai = false → dựng lại → vào thế giới
//          → mở từng gian: 0 gian có khung hỏi, lối Sổ Mệnh cũng không hỏi được, tên
//          gọi và số gian y như trước khi vá → đó là biến thể;
//      (c) chép ĐÚNG script ĐANG CÓ ở cây (chưa commit cũng tính) lên bản nháp rồi chạy → script
//          phải TỰ BÁO KHÔNG ĐẠT.
//    Script chỉ kiểm «game là màn đầu» + gian bói + tra cứu mà không gặp thầy (không đợi ô gõ câu
//    hỏi) sẽ báo ĐẠT trên biến thể này → rớt.
//  · Không dựng được biến thể (HEAD chưa đúng, hoặc cách cài đặt không tắt được thầy qua FEATURES.ai)
//    → không chứng minh được gì → rớt kèm lý do.
//  · Script được kiểm chạy với mạng ngoài bị chặn ở mọi tầng. «Tự báo không đạt» = (i) thoát ≠ 0 do chính script, không
//    có dấu vết sập vì môi trường; hoặc (ii) script ĐÃ IN một dòng khẳng định không đạt của chính mình rồi vẫn chạy nốt
//    các bước sau (ở bản thầy không còn khung hỏi, mỗi lần gặp thầy phải chờ hết giờ) tới khi phép đo dừng nó. In FAIL
//    mà vẫn thoát 0, hoặc treo im lặng, đều không tính.
//  · ĐỎ trên mã cũ: HEAD chưa có gian nào có khung hỏi.
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-22-script-review-path-bat-thay-tinh-toa.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { runCheck, refuseOnMainTree, cloneRepo, buildIosOf, worldBehaviorOf, masterAskable, worldDesc, patchMasterOff, runRepoScript, readScriptResult, selfReported, saidOf, namesKept, namesText, within, ROOT } from './_b-lib.mjs';

const REL = 'scripts/verify-ios-review-path.mjs';
const T0 = Date.now();

await runCheck('b-22 — script verify bắt được việc thầy không còn khung hỏi', async ({ rep, R }) => {
  if (refuseOnMainTree(rep, 'tạo bản nháp (git clone) của cây ở thư mục tạm, vá features.js và dựng lại bản iOS trong đó')) return; // cây đang kiểm là CÂY CHÍNH → không dựng gì, không ghi gì
  const file = path.join(ROOT, REL);
  if (!fs.existsSync(file)) return rep.fail(`cây không có ${REL} — script kiểm đường dẫn tra cứu chưa được viết`);
  const script = fs.readFileSync(file); // ĐÚNG script đang có ở cây (chưa commit cũng tính)
  rep.note(`script được kiểm: ${REL} của cây — ${script.length} byte, bản ĐANG CÓ`);
  let clone;
  try { clone = cloneRepo(R); } catch (e) { return rep.fail(`không tạo được bản nháp của repo: ${e.message}`); }

  // (a) mã đã commit ở HEAD
  await buildIosOf(R, clone);
  const head = await worldBehaviorOf(R, clone);
  rep.check(head.entered && masterAskable(head), 'bản iOS dựng từ mã ĐÃ COMMIT ở HEAD: vào được thế giới, có gian mở ra là khung hỏi thầy', worldDesc(head));
  if (!(head.entered && masterAskable(head))) return;

  // (b) biến thể: thầy không còn khung hỏi ở bất kỳ gian nào / lối nào, giữ nguyên tên gọi và các gian
  if (!patchMasterOff(clone)) return rep.fail('bản nháp không có src/game/features.js để vá — không dựng được biến thể «thầy không khung hỏi»');
  await buildIosOf(R, clone);
  const mut = await worldBehaviorOf(R, clone);
  const kept = namesKept(head, mut) && mut.halls === head.halls;
  const isMut = mut.entered && !masterAskable(mut) && kept;
  rep.check(isMut, 'dựng được biến thể «thầy không còn khung hỏi ở mọi gian, tên gọi và các gian bói giữ nguyên» bằng cách vá FEATURES.ai của bản nháp', isMut ? worldDesc(mut) : !mut.entered ? `sau khi vá không vào được thế giới — không phải biến thể này (${worldDesc(mut)})` : masterAskable(mut) ? `vá xong vẫn còn chỗ hỏi được thầy (${worldDesc(mut)}) — cách cài đặt này không tắt được thầy qua FEATURES.ai, không dựng được biến thể` : `vá xong tên gọi / số gian đổi theo (${namesText(head)} → ${namesText(mut)}) — không phải biến thể này`);
  if (!isMut) return;

  // (c) chạy ĐÚNG script đang có của cây trên biến thể
  fs.writeFileSync(path.join(clone, REL), script);
  // tối đa 4 phút: script kiểu «mỗi bước bọc lại, lỗi cũng đi tiếp» ở bản thầy không còn khung hỏi phải chờ hết giờ ở mỗi lần gặp thầy
  const r = readScriptResult(await runRepoScript(R, { root: clone, timeoutMs: within(240000, T0, 450000) }));
  rep.check(selfReported(r), 'chạy script ĐANG CÓ của cây trên biến thể «thầy không còn khung hỏi, mọi thứ khác giữ nguyên»: script TỰ BÁO KHÔNG ĐẠT', r.pass ? `script vẫn báo ĐẠT (${r.tail.slice(0, 90)}) — gian bói và tên gọi vẫn nguyên nên không thể chết ở các kiểm đó: script không gặp thầy / không kiểm ô gõ câu hỏi` : saidOf(r));
});
