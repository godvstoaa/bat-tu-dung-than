// ============================================================================
//  b-17 — NPC án khách ở bản iOS NHỚ CHUYỆN KHÁCH HÔM QUA như bản web (cùng một
//         game như web — kể cả cờ nằm ngoài src/game/features.js).
//  · Ở mã gốc, nhánh chế độ iOS ở src/game/stations.js:757
//    (`const STORY_MEMORY = MODE !== 'ios'`) làm bản iOS KHÔNG ghi / không đọc
//    bộ nhớ «khach:<pid>:<ngày>», nên án khách có mục «Chuyện khách» nhưng không
//    bao giờ nhắc chuyện hôm qua; bản web thì nhắc (một lần / ngày / phiên).
//  · Đo từ ngoài, bằng cùng một phép ở cả hai bản:
//      · trước khi trang nạp, ghi sẵn vào localStorage của trang: mã người chơi
//        «hq-acc-memo» và dấu nhớ hôm qua «Cô Tám · nghiem-thu · CD-cuoi»;
//      · vào thế giới, lập lá số cho người chơi bằng lối mà bản có (cổng nhập bát
//        tự nếu còn, nếu không thì biểu mẫu trong game);
//      · mở án khách đầu tiên, đọc chữ bảng.
//    «Có mục Chuyện khách» = bảng án có chữ «Chuyện khách»; «nhắc hôm qua» = có câu
//    «Hôm qua Cô Tám cũng ghé quán hỏi chuyện». Không gọi AI, không gọi mạng.
//  · Bản web dựng từ cùng mã là ĐỐI CHỨNG: phải có cả mục lẫn câu nhắc (chứng tỏ
//    cách đo đứng). Bản iOS phải có cả hai như bản web.
//  · ĐỎ trên mã cũ: bản iOS không nhắc chuyện hôm qua.
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-17-npc-nho-chuyen-khach.mjs
// ============================================================================
import path from 'node:path';
import { runCheck, refuseOnMainTree, buildWebTemp, distIosStable, distIosFreshness, newIphonePage, reachWorld, setupSelfChart, storyMemoInit, storyRecallProbe, ROOT } from './_b-lib.mjs';

/** mở một bản, vào thế giới, lập lá số, mở án khách đầu tiên rồi đọc mục «Chuyện khách» và câu nhắc hôm qua */
async function recallOnce(R, { base, native, entry, label }) {
  const { page } = await newIphonePage(R, { native, init: storyMemoInit() });
  try {
    await page.goto(base + entry, { waitUntil: 'load', timeout: 90000 });
    const world = await reachWorld(page);
    if (!world.ok) return { ok: false, reason: `${label}: ${world.reason}` };
    const chart = await setupSelfChart(page);
    if (!chart.ok) return { ok: false, reason: `${label}: người chơi không có lá số nào — ${chart.steps.join('; ')}` };
    const memo = await page.evaluate(() => ({ pid: localStorage.getItem('huyenquan:pid') || '', keys: Object.keys(localStorage).filter((k) => k.startsWith('khach:')).length }));
    const recall = await storyRecallProbe(page);
    return { ok: true, recall, memo, via: chart.via };
  } finally { await page.context().close().catch(() => {}); }
}
const desc = (x) => !x.recall.block ? `bảng án KHÔNG có mục «Chuyện khách» (${x.recall.chars} chữ)` : x.recall.recall ? 'có mục «Chuyện khách» VÀ có câu «Hôm qua Cô Tám cũng ghé quán hỏi chuyện»' : 'có mục «Chuyện khách» nhưng KHÔNG có câu nhắc hôm qua';

await runCheck('b-17 — NPC án khách ở bản iOS nhớ chuyện khách hôm qua như bản web', async ({ rep, R }) => {
  if (refuseOnMainTree(rep, 'dựng bản web của mã đang kiểm ra thư mục tạm để làm đối chứng')) return; // cây đang kiểm là CÂY CHÍNH → không dựng gì, không ghi gì
  const stable = await distIosStable();
  if (!stable.ready) return rep.fail(stable.reason);
  const fresh = distIosFreshness();
  const webSrv = await R.serveStatic(await buildWebTemp(R));
  const iosSrv = await R.serveStatic(path.join(ROOT, 'dist-ios'));

  const web = await recallOnce(R, { base: webSrv.base, native: false, entry: '/game.html', label: 'bản web' });
  if (!rep.check(web.ok && web.memo.keys > 0, 'bản web (đối chứng): vào thế giới, có lá số, dấu nhớ hôm qua nằm sẵn trong localStorage của trang', web.ok ? (web.memo.keys > 0 ? `lá số qua ${web.via} · ${web.memo.keys} dấu nhớ «khach:…» · pid «${web.memo.pid}»` : `KHÔNG thấy dấu nhớ «khach:…» nào trong localStorage (pid «${web.memo.pid}») — không cài được dữ liệu hôm qua, không đo được`) : web.reason)) return;
  rep.check(web.recall.block && web.recall.recall, 'bản web (đối chứng): án khách có mục «Chuyện khách» và nhắc chuyện khách hôm qua', desc(web));

  const ios = await recallOnce(R, { base: iosSrv.base, native: true, entry: '/', label: 'bản iOS' });
  if (!rep.check(ios.ok && ios.memo.keys > 0, 'bản iOS: vào thế giới, có lá số, dấu nhớ hôm qua nằm sẵn trong localStorage của trang', ios.ok ? (ios.memo.keys > 0 ? `lá số qua ${ios.via} · ${ios.memo.keys} dấu nhớ «khach:…» · pid «${ios.memo.pid}»` : `KHÔNG thấy dấu nhớ «khach:…» nào trong localStorage (pid «${ios.memo.pid}») — không cài được dữ liệu hôm qua, không đo được`) : ios.reason)) return;
  rep.check(ios.recall.block, 'bản iOS: án khách có mục «Chuyện khách» như bản web', desc(ios));
  rep.check(ios.recall.recall, 'bản iOS: NPC nhắc chuyện khách hôm qua như bản web (câu «Hôm qua Cô Tám cũng ghé quán hỏi chuyện»)', ios.recall.recall ? desc(ios) : `${desc(ios)} — trong khi dấu nhớ hôm qua đã nằm sẵn (${ios.memo.keys} mục «khach:…»): bản iOS không đọc bộ nhớ chuyện khách (còn nhánh chế độ iOS tắt ở src/game/stations.js:757 STORY_MEMORY)`);
  rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
});
