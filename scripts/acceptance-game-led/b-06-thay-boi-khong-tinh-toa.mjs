// ============================================================================
//  b-06 — Thầy bói NPC không còn «tĩnh toạ»: MỌI gian có khung hỏi thầy ở bản web đều mở ra
//         là khung hỏi ở bản iOS. Tập gian đó LẤY TỪ QUAN SÁT bản web dựng từ cùng mã (mở
//         từng gian, xem có ô gõ câu hỏi .hq-master input[name="q"]) chứ không từ một danh
//         sách ghi sẵn — để sót dù chỉ MỘT nhánh chế độ iOS (vd hallMaster, src/game/stations.js:1025
//         ở mã gốc) thì ba điện có thầy m_vanxuong / m_daumau / m_laoquan (:1100-1102) vẫn mất khung hỏi.
//  · Bản iOS (dist-ios/ chính thức) trong iPhone giả lập chạy trong vỏ Capacitor iOS, vào thế
//    giới, lập lá số cho người chơi bằng lối mà bản có (cổng nhập bát tự nếu còn, nếu không còn
//    thì biểu mẫu lập lá số trong game), rồi:
//      (1) đứng cạnh quầy thầy bói (Phố Thầy Bói): game hiện nút nhắc «Xem bói · …»; bấm nút đó →
//          bảng thầy mở ra có ô gõ câu hỏi (không phải câu «… đang tĩnh toạ, hôm khác hãy hỏi» —
//          src/game/fortune-ui.js:41);
//      (2) mở TỪNG gian trong thế giới: tập gian mở ra là khung hỏi phải TRÙNG ĐÚNG tập của bản web
//          (ở mã gốc bản web có 12 gian: thay, tuvi, que, hophon, cachcuc, dieuhau, tuongphap,
//          trach, duongtrach, m_vanxuong, m_daumau, m_laoquan);
//      (3) giải một án khách (đáp án tuỳ ý) → kết quả có nút «Nghe Thầy luận án này».
//  · Chỉ đọc giao diện; KHÔNG gửi câu hỏi nào tới máy chủ AI (b-07 lo phần đó).
//  · Việc «đứng cạnh quầy» dùng móc thử nghiệm của game (window.__hq, chỉ phơi ở 127.0.0.1) vì
//    từ Sơn Môn không đi bộ thẳng tới phố được; mọi bước sau là thao tác thật trên nút do game
//    tự hiện.
//  · ĐỎ trên mã cũ: thầy «đang tĩnh toạ», 0/12 gian có khung hỏi, không có nút luận án.
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-06-thay-boi-khong-tinh-toa.mjs
// ============================================================================
import path from 'node:path';
import { runCheck, refuseOnMainTree, buildWebTemp, distIosStable, distIosFreshness, newIphonePage, waitForGameFirst, reachWorld, chatStations, closePanel, standAtFortuneStall, waitPanelSettled, openMasterChat, setupSelfChart, solveCaseByUi, activate, resourceErrors, ROOT } from './_b-lib.mjs';

const flat = (s, n = 90) => String(s || '').replace(/\s+/g, ' ').slice(0, n);

await runCheck('b-06 — thầy bói NPC không còn «tĩnh toạ», khung hỏi mở ra ở mọi gian có thầy như bản web', async ({ rep, R }) => {
  if (refuseOnMainTree(rep, 'dựng bản web của mã đang kiểm ra thư mục tạm để so tập gian có khung hỏi')) return; // cây đang kiểm là CÂY CHÍNH → không dựng gì, không ghi gì
  const stable = await distIosStable();
  if (!stable.ready) return rep.fail(stable.reason);
  const fresh = distIosFreshness();

  // (0) bản web cùng mã: gian nào mở ra là khung hỏi thầy
  let webRows = null;
  try {
    const wp = (await newIphonePage(R, { native: false })).page;
    await wp.goto((await R.serveStatic(await buildWebTemp(R))).base + '/game.html', { waitUntil: 'load', timeout: 90000 });
    const w = await reachWorld(wp);
    if (w.ok) webRows = await chatStations(wp);
    await wp.context().close();
  } catch (e) { rep.note('không đọc được tập gian có khung hỏi của bản web: ' + String(e.message).split('\n')[0]); }
  const webChat = (webRows || []).filter((r) => r.chat).map((r) => r.id);

  const srv = await R.serveStatic(path.join(ROOT, 'dist-ios'));
  const { page, net } = await newIphonePage(R, { native: true });
  await page.goto(srv.base + '/', { waitUntil: 'load', timeout: 90000 });
  await waitForGameFirst(page, 8000);
  const world = await reachWorld(page);
  if (!rep.check(world.ok, 'vào được trong thế giới game', world.ok ? 'đã vào thế giới 3D' : world.reason)) return;
  const chart = await setupSelfChart(page);
  rep.note(`lá số của người chơi trước khi gặp thầy: ${chart.ok ? `có — qua ${chart.via}` : `KHÔNG có — ${chart.steps.join('; ')}`}`);

  // (1) thầy bói NPC trong thế giới
  await closePanel(page);
  const stall = await standAtFortuneStall(page);
  rep.check(stall.ok && /bói/i.test(stall.prompt), 'đứng cạnh quầy thầy bói trong thế giới: game tự hiện nút nhắc «Xem bói · …»', stall.ok ? `quầy «${stall.name}» · nút nhắc: «${stall.prompt}»` : stall.reason);
  let npc = { open: false, hasChat: false, text: '', title: '' };
  if (stall.ok) {
    await activate(page, '#hq-prompt');
    npc = await waitPanelSettled(page);
  }
  let chatOk = npc.open && npc.hasChat && !/tĩnh toạ/i.test(npc.text), how = 'bấm nút nhắc cạnh quầy → khung hỏi mở ra';
  if (!chatOk && /bát tự/i.test(npc.text)) {
    // quầy nói người chơi «chưa khắc bát tự» dù người chơi đã có lá số: phải còn một lối hỏi được về lá số của mình
    const m = await openMasterChat(page);
    chatOk = m.ok; how = `quầy chỉ nói «${flat(npc.text, 60)}» → ${m.ok ? `hỏi được qua ${m.path}` : `cũng không hỏi được: ${m.reason}`}`;
  }
  const now = await page.evaluate(() => document.getElementById('hq-panel-body')?.innerText || '');
  const silent = /tĩnh toạ/i.test(npc.text) || /tĩnh toạ/i.test(now);
  rep.check(chatOk && !silent, 'gặp thầy bói thì mở ra khung hỏi có ô gõ câu hỏi — thầy không còn «tĩnh toạ»', npc.open ? `${how} · chữ «tĩnh toạ» ở các bảng đã mở: ${silent ? 'CÒN — «' + flat((/tĩnh toạ[^\n]*/i.exec(npc.text + now) || [''])[0], 70) + '»' : 'không'}` : 'bấm nút nhắc rồi mà không có bảng nào mở ra');

  // (2) mở TỪNG gian: tập gian có khung hỏi của bản iOS phải trùng đúng tập của bản web
  await closePanel(page);
  const iosRows = await chatStations(page);
  const iosChat = iosRows.filter((r) => r.chat).map((r) => r.id);
  const missing = webChat.filter((id) => !iosChat.includes(id));
  const extra = iosChat.filter((id) => !webChat.includes(id));
  const desc = (id) => { const r = iosRows.find((x) => x.id === id) || {}; return `${id}${r.open ? ` (bảng «${r.title || '(trống)'}»)`: ' (không mở ra)'}`; };
  rep.check(webRows !== null && webChat.length > 0, 'đọc được tập gian có khung hỏi thầy của bản web cùng mã', webRows ? `${webRows.length} gian đã mở thử · ${webChat.length} gian có khung hỏi: ${webChat.join(', ')}` : 'không dựng / đọc được bản web');
  rep.check(webChat.length > 0 && missing.length === 0 && extra.length === 0, 'mọi gian mở ra là khung hỏi thầy ở bản web đều mở ra là khung hỏi ở bản iOS (không gian nào thiếu, không gian nào thừa)', webChat.length === 0 ? 'không có tập của bản web để so' : missing.length || extra.length ? `${iosChat.length}/${webChat.length} gian có khung hỏi · thiếu ${missing.length}: ${missing.map(desc).join(', ')}${extra.length ? ` · thừa ${extra.length}: ${extra.join(', ')}` : ''}` : `trùng đúng ${webChat.length} gian: ${webChat.join(', ')} (đã mở thử ${iosRows.length} gian)`);

  // (3) nút «Nghe Thầy luận án này» sau khi giải xong án
  await page.evaluate(() => { document.getElementById('hq-panel-close')?.click(); if (window.__hq && window.__hq.openStation) window.__hq.openStation('an0'); });
  await page.waitForSelector('#hq-panel-body .hq-case [data-role="title"]', { timeout: 20000 }).catch(() => {});
  const solved = await solveCaseByUi(page);
  const btns = solved ? await page.evaluate(() => [...document.querySelectorAll('#hq-panel-body button')].filter((b) => /luận án/i.test(b.textContent || '')).map((b) => (b.textContent || '').trim())) : [];
  rep.check(solved && btns.length > 0, 'giải xong án khách có nút «Nghe Thầy luận án này»', solved ? (btns.length ? `nút: «${btns[0]}»` : 'kết quả án không có nút luận án') : 'không giải được án qua giao diện');

  const resErr = resourceErrors(net);
  const probes = srv.optionalProbes();
  if (probes.length) rep.note(`thăm dò tuỳ chọn (không tính là thiếu): ${probes.length} lần 404 ${[...new Set(probes.map((p) => p.path.split('/').pop()))].join(', ')} — bản .hd.glb bản iOS xoá cố ý (ios-postbuild.mjs:19-21), game nạp nếu may (characters.js:370)`);
  rep.check(resErr.length === 0 && srv.missingAssets().length === 0, 'không thiếu tài nguyên khi mở các gian có thầy', `lỗi tài nguyên: ${resErr.length} · yêu cầu tệp không có trong dist-ios: ${srv.missingAssets().length}` + (resErr.length ? ` · ${resErr[0]}` : srv.missingAssets().length ? ` · ${srv.missingAssets()[0].path}` : ''));
  rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
});
