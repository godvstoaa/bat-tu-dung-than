// ============================================================================
//  b-07 — Thầy luận AI và nhân vật AI CÓ MẶT, MỞ ĐƯỢC và GỌI ĐÚNG ENDPOINT — kiểm
//         với máy chủ GIẢ (không gọi dịch vụ AI thật).
//  · Mở lạnh bản iOS (dist-ios/ chính thức) trong iPhone giả lập chạy trong vỏ
//    Capacitor iOS; vào thế giới; lập lá số cho người chơi bằng lối mà bản có (cổng
//    nhập bát tự nếu còn, nếu không còn thì biểu mẫu lập lá số trong game); gặp thầy →
//    gõ câu hỏi → gửi.
//  · «Gọi đúng endpoint» = máy chủ giả nhận được POST tới
//    https://battu.god8.shop/zai/api/paas/v4/chat/completions với mô hình
//    glm-5.3-flash, stream, mang đúng câu hỏi (src/game/ai-model.js gameAiConfig).
//    Yêu cầu phải là URL TUYỆT ĐỐI tới host có máy chủ: đường dẫn tương đối
//    /zai/... trên máy thật là capacitor://localhost → không có gì phục.
//  · «Nhân vật AI có mặt» = lời gọi mang thông điệp hệ thống của nhân vật thầy.
//  · Câu trả lời của máy chủ giả phải hiện trong khung hỏi; thử cả lối «Nghe Thầy
//    luận án này» sau khi giải xong một án.
//  · ĐỎ trên mã cũ: thầy «đang tĩnh toạ», không có khung hỏi, không có nút luận án.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-07-ai-goi-dung-endpoint.mjs
// ============================================================================
import path from 'node:path';
import { runCheck, distIosStable, distIosFreshness, newIphonePage, waitForGameFirst, reachWorld, openStation, openMasterChat, setupSelfChart, askMaster, makeAiMock, personaMessage, solveCaseByUi, resourceErrors, AI_PATH, AI_MODEL, PROD_ORIGIN, PANEL_TEXT, sleep, ROOT } from './_b-lib.mjs';

const token = () => Math.floor(Math.random() * 1e6);
const flat = (s, n = 90) => String(s || '').replace(/\s+/g, ' ').slice(0, n);

await runCheck('b-07 — Thầy luận AI gọi đúng endpoint (máy chủ giả)', async ({ rep, R }) => {
  const stable = await distIosStable();
  if (!stable.ready) return rep.fail(stable.reason);
  const fresh = distIosFreshness();
  const ai = makeAiMock();
  const srv = await R.serveStatic(path.join(ROOT, 'dist-ios'));
  const { page, net } = await newIphonePage(R, { native: true, ai: ai.handler });
  await page.goto(srv.base + '/', { waitUntil: 'load', timeout: 90000 });
  await waitForGameFirst(page, 8000);
  const world = await reachWorld(page);
  if (!rep.check(world.ok, 'vào được trong thế giới game', world.ok ? 'đã vào thế giới 3D' : world.reason)) return;
  const chart = await setupSelfChart(page);
  rep.note(`lá số của người chơi trước khi gặp thầy: ${chart.ok ? `có — qua ${chart.via}` : `KHÔNG có — ${chart.steps.join('; ')}`}`);

  // (1) khung hỏi thầy: mở được và gọi endpoint
  const m = await openMasterChat(page);
  const opened = m.ok && !/tĩnh toạ/i.test(m.panel?.text || '');
  rep.check(opened, 'Thầy luận AI mở được: gặp thầy thì có khung hỏi (thầy không «tĩnh toạ»)', m.ok ? `lối: ${m.path} · bảng: «${m.panel.title}»` : m.reason);
  if (!opened) return rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
  const Q = `Thầy luận giúp tôi dụng thần và cách cục của lá số này? (mốc ${token()})`;
  await askMaster(page, Q);
  const got = await page.waitForFunction((tok) => (document.getElementById('hq-panel-body')?.innerText || '').includes(tok), ai.token, { timeout: 90000 }).then(() => true, () => false);
  await sleep(600);
  const txt = await PANEL_TEXT(page);
  const hit = net.aiHits.find((h) => h.body && JSON.stringify(h.body).includes(Q.slice(0, 24)));
  const rel = srv.relativeApi().filter((x) => x.path.startsWith('/zai/'));
  rep.check(!!hit, 'Thầy luận AI gọi được: máy chủ giả nhận được lời gọi AI mang đúng câu hỏi của người chơi (đường dẫn đúng hay sai tính ở dòng kế tiếp)', hit ? `có lời gọi mang câu hỏi: ${hit.method || 'POST'} ${hit.url}` : `máy chủ giả không nhận được yêu cầu AI nào mang câu hỏi` + (rel.length ? ` · ${rel.length} yêu cầu đi đường dẫn TƯƠNG ĐỐI ${rel[0].path} — trên máy thật là capacitor://localhost, không có máy chủ nào phục` : '') + (net.external.length ? ` · yêu cầu ra host khác đã bị chặn: ${[...new Set(net.external.map((u) => new URL(u).host))].join(', ')}` : ''));
  if (hit) {
    const u = new URL(hit.url);
    const b = hit.body || {};
    rep.check(u.origin === PROD_ORIGIN && u.pathname === AI_PATH && hit.method === 'POST', 'endpoint là URL tuyệt đối tới host có proxy AI, đúng đường dẫn, phương thức POST', `${hit.method} ${u.origin}${u.pathname}`);
    rep.check(b.model === AI_MODEL && b.stream === true && Array.isArray(b.messages) && b.messages.some((x) => x.role === 'user' && String(x.content).includes(Q.slice(0, 20))), 'nội dung yêu cầu là đúng câu hỏi, theo dạng chat completions với mô hình của game', `mô hình «${b.model}» · stream=${b.stream} · ${(b.messages || []).length} thông điệp`);
    const persona = personaMessage(b.messages);
    rep.check(!!persona, 'nhân vật AI có mặt: lời gọi AI mang thông điệp hệ thống của nhân vật (dòng đầu «== NHÂN VẬT: … ==»)', persona ? `«${flat(String(persona.content).split('\n')[0].trim(), 60)}» · ${String(persona.content).length} ký tự` : `${(b.messages || []).filter((x) => x.role === 'system').length} thông điệp hệ thống nhưng KHÔNG có thông điệp nhân vật nào`);
  }
  rep.check(got && txt.includes(ai.token) && !/Luận cục bộ|Mất kết nối|bộ luân giải cục bộ/i.test(txt), 'câu trả lời của máy chủ giả hiện trong khung hỏi, không rơi về luận cục bộ', got ? (txt.includes(ai.token) ? `thấy đúng chuỗi mốc «${ai.token}»` : 'thấy chuỗi mốc khác') : `chờ 90 s không thấy câu trả lời · ngoài mạng: ${net.external.length}`);

  // (2) «Nghe Thầy luận án này» sau khi giải xong một án
  await openStation(page, 'an0');
  await page.waitForSelector('#hq-panel-body .hq-case [data-role="title"]', { timeout: 20000 });
  const solved = await solveCaseByUi(page);
  const btn = solved ? await page.getByRole('button', { name: /Nghe Thầy luận án này/ }).count() : 0;
  rep.check(solved && btn > 0, 'giải xong án có nút «Nghe Thầy luận án này»', solved ? (btn > 0 ? 'nút có mặt' : 'không có nút') : 'không giải được án qua giao diện');
  const before = net.aiHits.length;
  if (btn > 0) {
    await page.getByRole('button', { name: /Nghe Thầy luận án này/ }).first().dispatchEvent('click');
    const got2 = await page.waitForFunction((tok) => (document.getElementById('hq-panel-body')?.innerText || '').includes(tok), ai.token, { timeout: 90000 }).then(() => true, () => false);
    const more = net.aiHits.slice(before).filter((h) => h.body && h.body.model === AI_MODEL);
    rep.check(got2 && more.length >= 1 && more.every((h) => h.url.startsWith(PROD_ORIGIN + AI_PATH)), '«Nghe Thầy luận án này» gửi câu hỏi của khách tới đúng endpoint và hiện câu trả lời', `${more.length} yêu cầu AI mới${more.length ? ` tới ${new URL(more[0].url).pathname}` : ''} · câu trả lời hiện: ${got2 ? 'có' : 'không'}`);
  }
  const resErr = resourceErrors(net);
  rep.check(resErr.length === 0 && srv.missingAssets().length === 0, 'không thiếu tài nguyên khi tải bộ máy AI và các công cụ tra cứu của thầy', `lỗi tài nguyên: ${resErr.length} · yêu cầu tệp không có trong dist-ios: ${srv.missingAssets().length}` + (resErr.length ? ` · ${resErr[0]}` : srv.missingAssets().length ? ` · ${srv.missingAssets()[0].path}` : ''));
  rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
});
