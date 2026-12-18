// ============================================================================
//  b-15 — scripts/verify-ios-review-path.mjs (sau viết lại) VẪN BẮT ĐƯỢC tra cứu hỏng — và phải
//         báo bằng MỘT KHẲNG ĐỊNH của script, không phải chỉ vì chờ một phần tử quá giờ.
//  · Biến thể HẸP: bản sao (liên kết cứng) của bản build của cây + mã nguồn / script hiện tại,
//    trong đó corpus/index.json bỏ ĐÚNG các mục khớp với chuỗi mà CHÍNH SCRIPT gõ vào ô tìm
//    kiếm của Thư viện (biết được nhờ bộ quan sát ở bước 1; script không gõ gì thì lấy chuỗi
//    ghi thẳng trong mã script). Vỏ Thư viện, thẻ lọc, danh mục vẫn nguyên — chỉ «tìm kinh»
//    không còn ra kết quả (vd 1523 → 1522 mục).
//    (Rút rỗng cả kho thì Thư viện không còn thẻ lọc và MỌI script đều chết vì chờ phần tử
//    quá giờ — kể cả script không hề kiểm tìm kinh — nên không dùng cách đó.)
//  · Bước 1: chạy script trên bản sao lành (có bộ quan sát) → phải thoát 0.
//  · Bước 2: chạy script trên biến thể hẹp → phải tự báo không đạt BẰNG MỘT DÒNG KHẲNG ĐỊNH của script
//    (FAIL / ✗ / KHÔNG ĐẠT / not ok / AssertionError): (i) tự thoát ≠ 0 và có dòng đó; hoặc (ii) đã in dòng
//    đó rồi vẫn chạy nốt các bước sau (ở bản hỏng mỗi bước chờ hết giờ nên rất lâu) tới khi phép đo dừng nó.
//    Script chỉ ném lỗi vì chờ phần tử quá giờ («locator.click: Timeout …»), treo im lặng, hay in FAIL mà vẫn
//    thoát 0, KHÔNG được tính là đã bắt được. Lần chạy trên biến thể hẹp được tối đa ≈ 2 lần thời gian chạy trên
//    bản lành cộng 40 s (tối đa 220 s). Script «kể tên» không hề tìm kinh → không có chuỗi để làm hỏng, hoặc vẫn
//    báo ĐẠT → rớt.
//  · Script được kiểm chạy với mạng ngoài bị chặn ở mọi tầng; server của script được ghi lại
//    (quy định cổng do b-14 kết luận).
//  · XANH sẵn trên mã cũ (đo được: script gốc in dòng «FAIL  search 穷通宝鉴 có kết
//    quả» rồi mới chết vì chờ phần tử — nên tính là tự báo không đạt bằng khẳng
//    định). Đây là CHỐT CHẶN HỒI QUY: script viết lại không được yếu hơn bản gốc.
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-15-script-review-path-bat-tra-cuu-hong.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { runCheck, refuseOnMainTree, twinOfTree, replaceLinkedFile, runRepoScript, readScriptResult, saidOf, seenEvents, distIosStable, distIosFreshness, within, ROOT } from './_b-lib.mjs';
const REL = 'scripts/verify-ios-review-path.mjs';
const T0 = Date.now();

/** chuỗi script có thể tìm: những gì bộ quan sát thấy được gõ vào ô Thư viện; không có thì chuỗi ghi thẳng trong mã script mà kho có mục khớp */
function queriesOf(saw, file, items) {
  const typed = [...new Set(saw.raw.filter((x) => x.startsWith('thu-vien-go:')).map((x) => x.slice('thu-vien-go:'.length).trim()).filter(Boolean))];
  if (typed.length) return typed;
  let src = ''; try { src = fs.readFileSync(file, 'utf8'); } catch { return []; }
  const hit = (q) => items.some((it) => JSON.stringify(it).toLowerCase().includes(q.toLowerCase()));
  const out = [];
  for (const m of src.matchAll(/['"`]([^'"`\n]{2,40})['"`]/g)) { const q = m[1].trim(); if (q.length >= 2 && hit(q) && !out.includes(q)) out.push(q); if (out.length >= 6) break; }
  return out;
}

await runCheck('b-15 — script verify-ios-review-path.mjs vẫn bắt được tra cứu hỏng', async ({ rep, R }) => {
  if (refuseOnMainTree(rep, 'tạo bản sao (liên kết cứng) của bản build của cây ở thư mục tạm rồi chạy script kiểm của repo trong đó')) return; // cây đang kiểm là CÂY CHÍNH → không dựng gì, không ghi gì
  const file = path.join(ROOT, REL);
  const stable = await distIosStable();
  if (!rep.check(fs.existsSync(file) && stable.ready, `có ${REL} và dist-ios/ của cây`, !fs.existsSync(file) ? `thiếu ${REL}` : stable.ready ? 'đủ' : stable.reason)) return;
  const fresh = distIosFreshness();

  // (1) bản sao lành + bộ quan sát
  const twin = twinOfTree(R);
  const goodRes = await runRepoScript(R, { root: twin.dir, observe: true, timeoutMs: within(240000, T0, 450000, 240000) });
  const good = readScriptResult(goodRes);
  const saw = seenEvents(good.events);
  rep.check(good.pass, 'chạy script trên bản sao lành của bản build cây: thoát mã 0', saidOf(good) + ` · ${Math.round(goodRes.ms / 1000)} s`);

  // (2) biến thể hẹp: bỏ đúng mục khớp chuỗi script tìm
  const idx = path.join(twin.dir, 'dist-ios', 'corpus', 'index.json');
  if (!rep.check(fs.existsSync(idx), 'bản build của cây có corpus/index.json (kho tìm kiếm)', '')) return;
  let orig; try { orig = JSON.parse(fs.readFileSync(idx, 'utf8')); } catch (e) { return rep.fail(`corpus/index.json không đọc được: ${e.message}`); }
  const items = Array.isArray(orig) ? orig : (orig.items || []);
  const qs = queriesOf(saw, path.join(twin.dir, REL), items);
  const typed = saw.raw.filter((x) => x.startsWith('thu-vien-go:')).length;
  if (!rep.check(qs.length > 0, 'biết được script gõ tìm gì trong Thư viện (bộ quan sát thấy ô tìm kiếm có chữ, hoặc mã script có chuỗi khớp mục kho)', qs.length ? `${qs.length} chuỗi: ${qs.map((q) => `«${q}»`).join(', ')} (${typed ? 'thấy được gõ' : 'lấy từ mã script'})` : `bộ quan sát không thấy script gõ chữ nào vào ô Thư viện, mã script cũng không có chuỗi nào khớp mục kho — script không tìm kinh`)) return;
  const keep = items.filter((it) => !qs.some((q) => JSON.stringify(it).toLowerCase().includes(q.toLowerCase())));
  const removed = items.length - keep.length;
  if (!rep.check(removed > 0 && removed <= items.length - 50, 'dựng được biến thể hẹp: bỏ đúng mục khớp chuỗi script tìm, kho vẫn gần như nguyên vẹn', removed > 0 && removed <= items.length - 50 ? `bỏ ${removed}/${items.length} mục khớp «${qs.join('», «')}» — vỏ Thư viện, thẻ lọc, danh mục giữ nguyên` : removed === 0 ? `chuỗi «${qs.join('», «')}» không khớp mục nào của kho (${items.length} mục) — ở bản lành tìm kiếm đã không ra gì` : `bỏ ${removed}/${items.length} mục — quá rộng, không còn là biến thể hẹp`)) return;
  replaceLinkedFile(idx, JSON.stringify(Array.isArray(orig) ? keep : { ...orig, total: keep.length, items: keep })); // gỡ liên kết rồi ghi tệp mới — không đụng bản gốc
  const r = readScriptResult(await runRepoScript(R, { root: twin.dir, timeoutMs: within(Math.min(220000, Math.max(90000, goodRes.ms * 2 + 40000)), T0, 450000, 8000) })); // tối đa ≈ 2 lần thời gian chạy trên bản lành (+40 s)
  // «tự báo không đạt bằng khẳng định» = (i) tự thoát ≠ 0 và trong chữ nó in có dòng khẳng định không đạt; hoặc (ii) nó ĐÃ IN dòng
  // khẳng định đó rồi vẫn chạy nốt các bước sau (ở bản hỏng mỗi bước chờ hết giờ nên rất lâu) tới khi phép đo dừng nó
  const caught = (r.verdict && r.cause === 'assert') || (r.timedOut && r.reported === true);
  const why = r.pass ? `script vẫn báo ĐẠT khi tìm «${qs[0]}» không thể ra kết quả (${r.tail.slice(0, 90)}) — không có kiểm «tìm kinh có kết quả»` : r.cause === 'timeout' ? `script chỉ dừng vì chờ một phần tử quá giờ («${(r.failLines[0] || r.tail).slice(0, 110)}») — không có khẳng định nào của script báo «tìm kinh có kết quả» thất bại` : caught && !r.timedOut ? `«${(r.failLines[0] || r.tail).slice(0, 120)}»` : saidOf(r);
  rep.check(caught, 'chạy script trên biến thể hẹp (tìm kinh không ra kết quả): script TỰ BÁO KHÔNG ĐẠT bằng một khẳng định của nó', why + ` · biến thể: kho ${items.length} → ${keep.length} mục, vỏ Thư viện nguyên vẹn`);
  rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
});
