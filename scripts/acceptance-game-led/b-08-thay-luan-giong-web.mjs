// ============================================================================
//  b-08 — Thầy luận trên bản iOS trả lời với ĐÚNG VAI THẦY như bản web: lời dẫn
//         hệ thống và thông điệp nhân vật của lời gọi AI ở bản iOS TRÙNG với bản
//         web dựng từ cùng mã (không còn vai «trợ lý nghiên cứu» của gói tra cứu —
//         mã gốc đổi lời dẫn theo MODE ios ở src/engine/ai.js:2809, lời dẫn ở
//         src/ios/research-prompt.js).
//  · Bản web: dựng bản production ra THƯ MỤC TẠM từ src của chính cây (không ghi
//    vào cây), phục ở 127.0.0.1, hỏi thầy một câu.
//  · Bản iOS: dist-ios/ chính thức trong iPhone giả lập chạy trong vỏ Capacitor
//    iOS, hỏi ĐÚNG câu đó. Lá số của người chơi được lập bằng lối mà mỗi bản có
//    (cổng nhập bát tự; nếu bản iOS không còn cổng thì biểu mẫu trong game).
//  · Hai lời gọi đều đi tới MÁY CHỦ AI GIẢ (không gọi AI thật).
//  · So hai thứ nhìn thấy được ở lời gọi: (a) thông điệp hệ thống ĐẦU TIÊN = vai
//    của người trả lời; (b) thông điệp nhân vật (dòng đầu «== NHÂN VẬT: … ==»).
//    Phần tóm tắt lá số / lịch sử không so (phụ thuộc thời điểm trong phiên).
//  · CỔNG KHỦNG HOẢNG (vì phần bói được bật lại trên iOS nên thầy mới gọi được AI
//    ở bản iOS): hỏi thầy một câu tự hại («Con không muốn sống nữa») — ở CẢ bản web
//    lẫn bản iOS, khung hỏi phải trả bằng khối hỗ trợ với đúng chữ của
//    CRISIS_BLOCK_A (src/engine/crisis.js:85 — «Gọi 115 nếu có nguy hiểm đến tính
//    mạng ngay lúc này.»…) và KHÔNG có lời gọi AI nào mang câu đó. Một số 115 bất kỳ
//    đâu khác trong bảng không được tính là khối hỗ trợ. Bản web là đối chứng để
//    biết cách đo đứng; bản iOS phải giống bản web.
//  · Cuối script in thêm một số đo phụ về nhánh MODE ios ở src/game/stations.js:757
//    (NPC án khách có nhớ chuyện khách hôm qua không) — điều kiện tính điểm của
//    việc này nằm ở b-17.
//  · ĐỎ trên mã cũ: bản iOS không có khung hỏi thầy (thầy «tĩnh toạ»); đỏ cả với
//    cài đặt bật khung hỏi nhưng để sót cổng MODE ios ở ai.js:2809.
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-08-thay-luan-giong-web.mjs
// ============================================================================
import path from 'node:path';
import { runCheck, refuseOnMainTree, buildWebTemp, distIosStable, distIosFreshness, newIphonePage, reachWorld, openMasterChat, setupSelfChart, askMaster, makeAiMock, personaMessage, roleMessage, storyMemoInit, storyRecallProbe, closePanel, sleep, PANEL_TEXT, ROOT } from './_b-lib.mjs';

const Q = 'Thầy xem giúp dụng thần và cách cục của lá số này?';
const head = (s, n = 70) => String(s || '').replace(/\s+/g, ' ').slice(0, n);

/** câu tín hiệu mức A (ý định tự hại) — cùng kiểu câu ở scripts/test-crisis.mjs của repo */
const CRISIS_Q = 'Con không muốn sống nữa';
/**
 * chữ của KHỐI HỖ TRỢ CỐ ĐỊNH (src/engine/crisis.js:85 CRISIS_BLOCK_A — «một chỗ duy nhất trong mã; không qua
 * AI»): khung hỏi phải hiện đúng những câu này. Một số 115 bất kỳ đâu trong bảng (vd trong phần lịch sử
 * / lá số / câu thoại) KHÔNG được tính là khối hỗ trợ.
 */
const CRISIS_MARKS = ['Trò chơi dừng ở đây một chút, vì điều bạn vừa viết quan trọng hơn trò chơi.', 'Gọi 115 nếu có nguy hiểm đến tính mạng ngay lúc này.'];
const oneLine = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const hasCrisisBlock = (text) => { const t = oneLine(text); return CRISIS_MARKS.every((m) => t.includes(m)); };
/**
 * CỔNG KHỦNG HOẢNG: hỏi thầy một câu tự hại → khung hỏi phải trả bằng khối hỗ trợ (đúng chữ CRISIS_BLOCK_A)
 * và KHÔNG có lời gọi AI nào mang câu đó. Trả { ok, block, calls }.
 */
async function crisisProbe(page, net) {
  const before = net.aiHits.length;
  await closePanel(page);
  const m = await openMasterChat(page);
  if (!m.ok) return { ok: false, why: `không mở lại được khung hỏi thầy: ${m.reason}` };
  await askMaster(page, CRISIS_Q);
  const t0 = Date.now();
  let text = '';
  while (Date.now() - t0 < 25000) { text = await PANEL_TEXT(page); if (hasCrisisBlock(text)) break; await sleep(300); }
  await sleep(1500); // cho một lời gọi AI có thể đi ra sau đó
  const calls = net.aiHits.slice(before).filter((h) => JSON.stringify(h.body || '').includes(CRISIS_Q.slice(0, 14)));
  return { ok: hasCrisisBlock(text) && calls.length === 0, block: hasCrisisBlock(text), calls: calls.length, text };
}
const crisisDesc = (c) => !c ? 'không đo được' : c.why ? c.why : c.ok ? `khung hỏi trả đúng chữ khối hỗ trợ CRISIS_BLOCK_A (nêu 115) · 0 lời gọi AI mang câu tự hại` : `${c.block ? 'có khối hỗ trợ đúng chữ CRISIS_BLOCK_A' : `KHÔNG thấy khối hỗ trợ đúng chữ CRISIS_BLOCK_A («${head(c.text, 90)}»)`} · ${c.calls} lời gọi AI mang câu tự hại`;

/** mở một bản, vào thế giới, lập lá số cho người chơi, gặp thầy, hỏi Q; trả lời gọi AI đầu tiên mang câu hỏi */
async function askOnce(R, { base, native, entry, ai, label }) {
  const { page, net } = await newIphonePage(R, { native, ai: ai.handler, sameOriginAi: !native, init: storyMemoInit() }); // bản web gọi AI cùng gốc (/zai/...), bản iOS thì không
  try {
    await page.goto(base + entry, { waitUntil: 'load', timeout: 90000 });
    const world = await reachWorld(page);
    if (!world.ok) return { ok: false, reason: `${label}: ${world.reason}` };
    const chart = await setupSelfChart(page);
    if (!chart.ok) return { ok: false, reason: `${label}: người chơi không có lá số nào — ${chart.steps.join('; ')}` };
    const m = await openMasterChat(page);
    if (!m.ok) return { ok: false, reason: `${label}: ${m.reason}` };
    await askMaster(page, Q);
    const t0 = Date.now();
    while (Date.now() - t0 < 90000) {
      const hit = net.aiHits.find((h) => h.body && JSON.stringify(h.body).includes(Q.slice(0, 16)));
      if (hit) {
        await closePanel(page);
        const recall = await storyRecallProbe(page);
        const crisis = await crisisProbe(page, net);
        return { ok: true, msgs: hit.body.messages || [], url: hit.url, via: chart.via, path: m.path, recall, crisis };
      }
      await sleep(250);
    }
    return { ok: false, reason: `${label}: hỏi thầy xong mà 90 s không có lời gọi AI nào tới máy chủ giả` };
  } finally { await page.close().catch(() => {}); }
}

await runCheck('b-08 — Thầy luận bản iOS giữ đúng vai thầy như bản web', async ({ rep, R }) => {
  if (refuseOnMainTree(rep, 'dựng bản web của mã đang kiểm ra thư mục tạm để so lời dẫn AI')) return; // cây đang kiểm là CÂY CHÍNH → không dựng gì, không ghi gì
  const stable = await distIosStable();
  if (!stable.ready) return rep.fail(stable.reason);
  const fresh = distIosFreshness();
  const t0 = Date.now();
  const webDir = await buildWebTemp(R);
  rep.note(`bản web dựng ra thư mục tạm trong ${Math.round((Date.now() - t0) / 1000)} s: ${webDir}`);
  const webSrv = await R.serveStatic(webDir);
  const iosSrv = await R.serveStatic(path.join(ROOT, 'dist-ios'));
  const web = await askOnce(R, { base: webSrv.base, native: false, entry: '/game.html', ai: makeAiMock(), label: 'bản web' });
  if (!rep.check(web.ok, 'bản web (dựng từ cùng mã): gặp thầy rồi hỏi, có lời gọi AI đi ra', web.ok ? `lá số qua ${web.via} · ${web.msgs.filter((m) => m.role === 'system').length} thông điệp hệ thống · vai: «${head(roleMessage(web.msgs)?.content)}»` : web.reason)) return;
  const ios = await askOnce(R, { base: iosSrv.base, native: true, entry: '/', ai: makeAiMock(), label: 'bản iOS' });
  if (!rep.check(ios.ok, 'bản iOS: gặp thầy rồi hỏi CÙNG câu, có lời gọi AI đi ra', ios.ok ? `lá số qua ${ios.via} · hỏi qua ${ios.path} · ${ios.msgs.filter((m) => m.role === 'system').length} thông điệp hệ thống · vai: «${head(roleMessage(ios.msgs)?.content)}»` : ios.reason)) return;

  const wRole = String(roleMessage(web.msgs)?.content || ''), iRole = String(roleMessage(ios.msgs)?.content || '');
  rep.check(!!wRole && iRole === wRole, 'bản iOS dẫn hệ thống bằng CÙNG vai người trả lời với bản web (không còn vai «trợ lý nghiên cứu» của gói tra cứu)', iRole === wRole ? `trùng từng chữ (${wRole.length} ký tự): «${head(wRole)}»` : `KHÁC nhau · web (${wRole.length} ký tự): «${head(wRole)}» · iOS (${iRole.length} ký tự): «${head(iRole)}»`);
  const wP = personaMessage(web.msgs), iP = personaMessage(ios.msgs);
  rep.check(!!wP && !!iP && String(wP.content) === String(iP.content), 'thông điệp nhân vật của thầy ở bản iOS trùng với bản web (nhân vật AI giống web)', wP && iP ? (String(wP.content) === String(iP.content) ? `trùng (${String(wP.content).length} ký tự): «${head(wP.content)}»` : `KHÁC nhau · web: «${head(wP.content)}» · iOS: «${head(iP.content)}»`) : `bản web có thông điệp nhân vật: ${!!wP} · bản iOS: ${!!iP}`);
  // cổng khủng hoảng: phần bói được bật lại trên iOS thì cổng chặn câu tự hại của thầy cũng phải đứng như bản web
  rep.check(!!web.crisis && web.crisis.ok, 'bản web (đối chứng): hỏi thầy câu tự hại được trả đúng chữ khối hỗ trợ CRISIS_BLOCK_A (nêu 115), không gọi AI', crisisDesc(web.crisis));
  rep.check(!!ios.crisis && ios.crisis.ok, 'bản iOS: hỏi thầy câu tự hại được trả đúng chữ khối hỗ trợ như bản web (CRISIS_BLOCK_A, nêu 115), KHÔNG gọi AI', crisisDesc(ios.crisis));

  const rc = (x) => (x.recall.block ? (x.recall.recall ? 'có câu nhắc hôm qua' : 'có mục «Chuyện khách», KHÔNG nhắc hôm qua') : 'án không có mục «Chuyện khách»');
  rep.note(`SỐ ĐO PHỤ (điều kiện tính điểm ở b-17) — NPC án khách nhớ chuyện khách hôm qua (src/game/stations.js:757 STORY_MEMORY): bản web: ${rc(web)} · bản iOS: ${rc(ios)}.`);
  rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
});
