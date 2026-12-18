// ============================================================================
//  b-21 — scripts/verify-ios-review-path.mjs (sau viết lại) BẮT ĐƯỢC việc CÁC GIAN BÓI biến mất
//         khỏi thế giới trong khi tên gọi vẫn đúng như bản web.
//  · KHÔNG gỡ commit: gỡ cả commit «bật lại bói» thì tên thương hiệu hỏng cùng lúc với phần bói
//    (TEXT và cờ nằm chung src/game/features.js) — script chết ở kiểm tên («FAIL cổng game mang tên
//    bản web…»), không chứng minh được gì về kiểm bói. Thay vào đó, trên BẢN NHÁP (git clone ở thư
//    mục tạm — không đụng repo gốc hay cây đang kiểm) của mã ĐÃ COMMIT ở HEAD:
//      (a) dựng HEAD → đo: game là màn đầu, đủ 18 gian bói / vận hạn, đọc được thương hiệu / triện /
//          nhãn sổ;
//      (b) vá CUỐI src/game/features.js để 14 gian bói / vận hạn biến mất khỏi danh sách gian — tên
//          gọi (thương hiệu, triện, nhãn sổ), Sổ Mệnh, thầy giữ nguyên → dựng lại → đo lại: game vẫn
//          là màn đầu, 0/14 gian bói, tên gọi trùng trước khi vá → đó là biến thể;
//      (c) chép ĐÚNG script ĐANG CÓ ở cây (chưa commit cũng tính — trong bản nháp là bản đã commit)
//          lên bản nháp rồi chạy → script phải TỰ BÁO KHÔNG ĐẠT.
//    Script chỉ kiểm «game là màn đầu» + tên + tra cứu mà không mở gian bói / thẻ Xăm, Đèn của Sổ
//    Mệnh sẽ báo ĐẠT trên biến thể này → rớt.
//  · Không dựng được biến thể (HEAD chưa đúng, hoặc cách cài đặt không cho tắt gian qua
//    FEATURES.stations) → không chứng minh được gì → rớt kèm lý do.
//  · Script được kiểm chạy với mạng ngoài bị chặn ở mọi tầng. «Tự báo không đạt» = (i) thoát ≠ 0 do chính script, không
//    có dấu vết sập vì môi trường; hoặc (ii) script ĐÃ IN một dòng khẳng định không đạt của chính mình rồi vẫn chạy nốt
//    các bước sau (ở bản 14 gian biến mất, mỗi lần mở gian bị mất phải chờ hết giờ) tới khi phép đo dừng nó. In FAIL mà
//    vẫn thoát 0, hoặc treo im lặng, đều không tính.
//  · ĐỎ trên mã cũ: HEAD chưa có gian bói.
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-21-script-review-path-bat-boi-tat.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { runCheck, refuseOnMainTree, cloneRepo, buildIosOf, quickBehaviorOf, patchDivinationOff, runRepoScript, readScriptResult, selfReported, saidOf, namesKept, namesText, within, DIVINATION_IDS, ROOT } from './_b-lib.mjs';

const REL = 'scripts/verify-ios-review-path.mjs';
const HALLS = DIVINATION_IDS.filter((id) => !/^(door_|exit_)/.test(id)).length; // 14 gian bói / vận hạn (không kể cửa vào / cửa ra)
const T0 = Date.now();
const desc = (b) => b.gameFirst ? `game là màn đầu · ${b.halls}/${HALLS} gian bói (${b.div}/${DIVINATION_IDS.length} kể cửa) · ${namesText(b)}` : `game KHÔNG còn là màn đầu · ${namesText(b)}`;

await runCheck('b-21 — script verify bắt được việc các gian bói biến mất (tên gọi vẫn đúng)', async ({ rep, R }) => {
  if (refuseOnMainTree(rep, 'tạo bản nháp (git clone) của cây ở thư mục tạm, vá features.js và dựng lại bản iOS trong đó')) return; // cây đang kiểm là CÂY CHÍNH → không dựng gì, không ghi gì
  const file = path.join(ROOT, REL);
  if (!fs.existsSync(file)) return rep.fail(`cây không có ${REL} — script kiểm đường dẫn tra cứu chưa được viết`);
  const script = fs.readFileSync(file); // ĐÚNG script đang có ở cây (chưa commit cũng tính)
  rep.note(`script được kiểm: ${REL} của cây — ${script.length} byte, bản ĐANG CÓ`);
  let clone;
  try { clone = cloneRepo(R); } catch (e) { return rep.fail(`không tạo được bản nháp của repo: ${e.message}`); }

  // (a) mã đã commit ở HEAD
  await buildIosOf(R, clone);
  const head = await quickBehaviorOf(R, clone);
  rep.check(head.gameFirst && head.div === DIVINATION_IDS.length, 'bản iOS dựng từ mã ĐÃ COMMIT ở HEAD: game là màn đầu, đủ 18 gian bói / vận hạn', desc(head));
  if (!(head.gameFirst && head.div === DIVINATION_IDS.length)) return;

  // (b) biến thể: tắt 14 gian bói, giữ nguyên tên gọi
  if (!patchDivinationOff(clone)) return rep.fail('bản nháp không có src/game/features.js để vá — không dựng được biến thể «tắt gian bói, giữ tên»');
  await buildIosOf(R, clone);
  const mut = await quickBehaviorOf(R, clone);
  const kept = namesKept(head, mut);
  const isMut = mut.gameFirst && mut.halls === 0 && kept;
  rep.check(isMut, `dựng được biến thể «${HALLS} gian bói / vận hạn biến mất, tên gọi và thầy giữ nguyên» bằng cách vá features.js của bản nháp`, isMut ? desc(mut) : !mut.gameFirst ? `sau khi vá game KHÔNG còn là màn đầu — không phải biến thể này (${desc(mut)})` : mut.halls > 0 ? `vá xong vẫn còn ${mut.halls}/${HALLS} gian bói — cách cài đặt này không tắt gian qua FEATURES.stations, không dựng được biến thể` : `vá xong tên gọi đổi theo (${namesText(head)} → ${namesText(mut)}) — không phải biến thể này`);
  if (!isMut) return;

  // (c) chạy ĐÚNG script đang có của cây trên biến thể
  fs.writeFileSync(path.join(clone, REL), script);
  // tối đa 4 phút: script kiểu «mỗi bước bọc lại, lỗi cũng đi tiếp» ở bản 14 gian biến mất phải chờ hết giờ ở mỗi gian bị mất
  const r = readScriptResult(await runRepoScript(R, { root: clone, timeoutMs: within(240000, T0, 450000) }));
  rep.check(selfReported(r), 'chạy script ĐANG CÓ của cây trên biến thể «gian bói biến mất, tên gọi vẫn đúng»: script TỰ BÁO KHÔNG ĐẠT', r.pass ? `script vẫn báo ĐẠT (${r.tail.slice(0, 90)}) — tên gọi vẫn đúng nên không thể chết ở kiểm tên: script không kiểm gian bói bằng hành vi` : saidOf(r));
});
