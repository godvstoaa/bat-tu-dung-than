// ============================================================================
//  b-05 — Cách gọi trong bản iOS GIỐNG BẢN WEB trên mọi màn người dùng đi tới được — kể cả
//         TRIỆN ở cổng game (#hq-gate-han) theo từng ngôn ngữ và chữ khắc trên biển bục thầy.
//    Giá trị để so lấy từ bản web dựng từ CÙNG MÃ (src/game/features.js TEXT.brand / TEXT.han).
//  · TRIỆN: mã cũ lấy TEXT.han qua khóa i18n 'brand.seal.ios' = «HỌC QUÁN» / STUDY HALL /
//    «学 馆» (src/game/i18n.js:81; hiển thị ở src/game/markup.js:10, 32 px — game.css:65-67).
//    Chữ này cũng là chữ khắc trên biển bục thầy (src/game/render3d.js:410
//    masterDais(undefined, TEXT.han), biển 512×192 của textures.js signTex). Script đọc triện
//    ở cổng theo TIẾNG VIỆT / TIẾNG ANH / TIẾNG TRUNG (mở địa chỉ trang với ?lang=vi|en|zh —
//    lối chọn ngôn ngữ ngay khi mở mà chính mã nguồn dùng, src/game/i18n.js detectInitialLang;
//    trang phải thực sự ở ngôn ngữ đó mới tính là đã soi) và so với triện của bản web cùng mã ở
//    đúng ngôn ngữ đó; chữ khắc trên biển bục thầy so CHỮ KÝ nét vẽ (24×8 ô) với biển của bản web cùng mã.
//  · Tên cũ theo ngôn ngữ: vi «Học Quán», «Sổ Tu Học», «Điểm Tu Học», «Điểm Thiện Hành»,
//    «Tĩnh tâm · tu học», «tĩnh toạ»; en thêm Study Hall / Study Ledger / Study Points; zh thêm
//    学馆 / 研习簿 / 研习点 (gói dịch src/game/i18n/en-ui.js:829-831, zh-ui.js:821-823).
//    Chữ thường «tĩnh tâm» (vd «dâng trầm tĩnh tâm») là của cả bản web — không cấm.
//  · SOI ở bản tiếng Việt: màn đầu (cổng + vỏ app), HUD (nhãn nút, chú thích, tiêu đề cổng),
//    mọi nút của dock («Bảng chọn»: mở từng bảng), bảng «Địa điểm» (từng thẻ), «Sổ Mệnh» (từng
//    thẻ), biển tên trạm trong thế giới 3D, và VỎ APP sau khi rời game (nút thoát của game): tên
//    các thẻ + bảng giới thiệu của game trong vỏ app. Ở bản en / zh: màn đầu, HUD, biển tên
//    trạm, Địa điểm, Sổ Mệnh, vỏ app. Không soi nội dung kho tra cứu (tên sách, mục kinh).
//  · Lá số của người chơi được lập bằng lối mà bản đang kiểm có (cổng hoặc biểu mẫu trong game).
//  · ĐỎ trên mã cũ: «Sổ Tu Học», «Điểm Tu Học», triện «HỌC QUÁN», «Học Quán» (cả ở vỏ app),
//    «Tĩnh tâm · tu học», «Điểm Thiện Hành».
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-05-cach-goi-giong-web.mjs
// ============================================================================
import path from 'node:path';
import { runCheck, refuseOnMainTree, buildWebTemp, distIosStable, distIosFreshness, newIphonePage, waitForGameFirst, reachWorld, openStation, closePanel, openPlaces, panelTabs, sweepDockPanels, shellChrome, backToGame, setupSelfChart, oldWordsIn, sleep, langUrl, langOf, sealOf, webSeals, squeeze, daisSignSigs, sigDiff, OLD_WORDS, LANGS, timeLeft, tap, ROOT } from './_b-lib.mjs';

const RESEARCH_NAMES = ['Thư viện', 'Học', 'Đối chiếu', 'Ghi chú', 'Chart Lab'];
const bodyText = (page) => page.evaluate(() => document.body.innerText || '');

/** đọc nhanh các nhãn trong thế giới 3D mà không phụ thuộc ngôn ngữ: HUD, biển tên trạm, thẻ «Địa điểm», thẻ «Sổ Mệnh» */
async function quickLabels(page) {
  const hud = await page.evaluate(() => (document.getElementById('hq-game')?.innerText || ''));
  const labels = await page.evaluate(() => [...document.querySelectorAll('.hq-labels .hq-label')].map((e) => (e.textContent || '').trim()).join(' | '));
  let places = '';
  try { await tap(page, '#hq-menu'); await sleep(800); places = (await panelTabs(page)).map((t) => `${t.tab}\n${t.text}`).join('\n'); } catch (e) { places = ''; }
  await closePanel(page);
  let book = '';
  try { await tap(page, '#hq-book'); await sleep(800); book = (await panelTabs(page)).map((t) => `${t.tab}\n${t.text}`).join('\n'); } catch (e) { book = ''; }
  await closePanel(page);
  return { hud, labels, places, book };
}
/** phần khung của vỏ app: tên các thẻ + bảng giới thiệu của game (thẻ không phải tra cứu) */
const shellText = (sh) => ({ names: sh.tabs.map((t) => t.name).join(' | '), text: sh.tabs.filter((t) => !RESEARCH_NAMES.some((n) => n.toLowerCase() === t.name.toLowerCase())).map((t) => [t.heading, t.lead, t.buttons].join(' ')).join(' ') });

const oneLine = (s) => String(s || '').replace(/\s+/g, ' ').trim();

await runCheck('b-05 — cách gọi trong bản iOS giống bản web', async ({ rep, R }) => {
  if (refuseOnMainTree(rep, 'dựng bản web của mã đang kiểm ra thư mục tạm để so triện / biển')) return; // cây đang kiểm là CÂY CHÍNH → không dựng gì, không ghi gì
  const T0 = Date.now();
  const stable = await distIosStable();
  if (!stable.ready) return rep.fail(stable.reason);
  const fresh = distIosFreshness();
  const srv = await R.serveStatic(path.join(ROOT, 'dist-ios'));

  // (0) bản web cùng mã: triện theo từng ngôn ngữ + chữ khắc trên biển bục thầy
  const webSrv = await R.serveStatic(await buildWebTemp(R));
  const webSeal = await webSeals(R, webSrv);
  let webDais = null;
  {
    const w = (await newIphonePage(R, { native: false })).page;
    try {
      await w.goto(webSrv.base + '/game.html', { waitUntil: 'load', timeout: 90000 });
      if ((await reachWorld(w)).ok) webDais = await daisSignSigs(w);
    } catch (e) { rep.note(`không đọc được chữ khắc biển bục thầy ở bản web: ${String(e.message).split('\n')[0]}`); }
    finally { await w.context().close().catch(() => {}); }
  }

  const seal = {}, first = {}, firstText = {}, worldText = {}, shells = {}, pageLang = {};
  let dais = null, viScanned = '', vi = {};
  for (const lang of LANGS) {
    const { page } = await newIphonePage(R, { native: true });
    try {
      await page.goto(langUrl(srv.base, '/', lang), { waitUntil: 'load', timeout: 90000 });
      await waitForGameFirst(page, 8000);
      seal[lang] = await sealOf(page);
      pageLang[lang] = await langOf(page); // bản iOS thực sự đang ở ngôn ngữ này mới tính là đã soi
      firstText[lang] = await bodyText(page);
      if (lang === 'vi') {
        const world = await reachWorld(page);
        if (!rep.check(world.ok, 'vào được trong thế giới game', world.ok ? 'đã vào thế giới 3D' : world.reason)) return;
        const chart = await setupSelfChart(page);
        rep.note(`lá số của người chơi: ${chart.ok ? `có — qua ${chart.via}` : `KHÔNG có — ${chart.steps.join('; ')}`}`);
        dais = await daisSignSigs(page);
        // (1) HUD
        const labels = await page.evaluate(() => ({
          book: (document.getElementById('hq-book')?.textContent || '').trim(),
          phuc: document.getElementById('hq-phuc')?.getAttribute('title') || '',
          brand: (document.getElementById('hq-gate-title')?.textContent || '').trim(),
          vitals: [...document.querySelectorAll('#hq-game [title]')].map((e) => e.getAttribute('title') || '').find((t) => /Sinh tồn/.test(t)) || '',
          dock: [...document.querySelectorAll('.hq-dbtn')].map((b) => (b.textContent || '').trim()).join(' | '),
        }));
        // (2) bảng Công đức (Lư Hương) + mọi bảng mở từ dock + Địa điểm (từng thẻ) + Sổ Mệnh (từng thẻ)
        const huong = await openStation(page, 'huong');
        await closePanel(page);
        const dockRows = await sweepDockPanels(page, async (pg, p) => oldWordsIn(p.title + '\n' + p.text, OLD_WORDS.vi).map((w) => `«${w}» ở bảng «${p.title || '(không tiêu đề)'}»`));
        await openPlaces(page);
        const placeTabs = await panelTabs(page);
        const places = placeTabs.map((t) => t.text).join('\n');
        const placeNames = placeTabs.map((t) => t.tab).join(' | ');
        const spiritTab = placeTabs.find((t) => /xem bói/i.test(t.tab));
        await closePanel(page);
        await tap(page, '#hq-book');
        await sleep(800);
        const bookTabs = await panelTabs(page);
        await closePanel(page);
        // (3) biển tên trạm trong thế giới
        const worldLabels = await page.evaluate(() => [...document.querySelectorAll('.hq-labels .hq-label')].map((e) => (e.textContent || '').trim()).join(' | '));
        // (4) vỏ app sau khi rời game
        const shell = await shellChrome(page);
        if (shell.left) await backToGame(page);
        shells.vi = shell;
        vi = { labels, huong, placeTabs, placeNames, spiritTab, dockRows, bookTabs };

        rep.check(/Sổ Mệnh/.test(labels.book), 'sổ trên thanh công cụ gọi là «Sổ Mệnh» như bản web', `nhãn: «${labels.book}»`);
        rep.check(/Phúc Khí/.test(labels.phuc), 'điểm trên HUD gọi là «Phúc Khí» như bản web', `chú thích: «${labels.phuc}»`);
        rep.check(labels.brand === 'Huyền Quán', 'thương hiệu trong game là «Huyền Quán» như bản web', `tiêu đề cổng: «${labels.brand}»`);
        rep.check(/Âm Đức/.test(labels.vitals) && /Âm Đức/.test(huong.text), 'điểm âm đức gọi là «Âm Đức» như bản web (HUD và bảng Công đức)', `HUD: «${labels.vitals}» · bảng Lư Hương có «Âm Đức»: ${/Âm Đức/.test(huong.text)}`);
      const hText = oneLine(huong.text), placesText = oneLine(places), spiritText = oneLine(spiritTab && spiritTab.text); // chữ trên màn hình gộp về một dấu cách giữa hai từ (không phụ thuộc cách ngắt dòng)
      rep.check(/Giải hạn/.test(hText) && !/Tịnh tâm (ngày|tuần)|Tĩnh tâm (ngày|tuần)/i.test(hText), 'bảng Công đức dùng chữ «Giải hạn» như bản web, không còn «Tịnh/Tĩnh tâm»', `có «Giải hạn»: ${/Giải hạn/.test(hText)} · còn «Tịnh/Tĩnh tâm ngày/tuần»: ${/Tịnh tâm (ngày|tuần)|Tĩnh tâm (ngày|tuần)/i.test(hText)}`);
      rep.check(/Xem bói/i.test(placesText) && !/Tĩnh tâm · tu học/i.test(placesText), 'thẻ Địa điểm gọi là «Xem bói · tâm linh» như bản web', `thẻ: ${placeNames || '(không đọc được bảng Địa điểm)'}`);
      rep.check(!!spiritTab && /thầy bói gần nhất/i.test(spiritText) && !/điểm (tu học|cổ học)/i.test(spiritText), 'trong thẻ «Xem bói», mục thầy bói gọi là «Quầy thầy bói gần nhất» như bản web, không còn «Điểm tu học»', spiritTab ? (/thầy bói gần nhất/i.test(spiritText) ? 'có «… thầy bói gần nhất»' : 'không thấy «thầy bói gần nhất»') + (/điểm (tu học|cổ học)/i.test(spiritText) ? ' · còn chữ «điểm tu học/cổ học»' : '') : 'không có thẻ «Xem bói» trong bảng Địa điểm');
        viScanned = [firstText.vi, labels.book, labels.phuc, labels.brand, labels.dock, huong.text, places, ...bookTabs.map((t) => t.tab + '\n' + t.text), ...dockRows.map((r) => r.label + '\n' + r.title + '\n' + r.text), worldLabels].join('\n');
      } else if (timeLeft(T0) > 110000) {
        // (2b) bản en / zh: vào thế giới rồi đọc nhanh HUD, biển tên trạm, Địa điểm, Sổ Mệnh
        const world = await reachWorld(page);
        if (world.ok) { const q = await quickLabels(page); worldText[lang] = [q.hud, q.labels, q.places, q.book].join('\n'); }
        else rep.note(`bản ${lang}: không vào được thế giới để soi trong thế giới (${world.reason})`);
        const shell = await shellChrome(page);
        if (shell.left) shells[lang] = shell;
      } else rep.note(`hết giờ trước khi soi trong thế giới ở bản ${lang} — bản ${lang} chỉ soi được màn đầu`);
    } finally { await page.context().close().catch(() => {}); }
  }

  // (A) TRIỆN ở cổng theo từng ngôn ngữ, so với bản web cùng mã
  const sealRows = [], sealBad = [];
  const wrongLang = LANGS.filter((lang) => pageLang[lang] !== lang || !webSeal[lang] || webSeal[lang].lang !== lang);
  rep.check(wrongLang.length === 0, `bản iOS và bản web cùng mã mở lên đúng ngôn ngữ ở cả 3 ngôn ngữ khi mở địa chỉ với ?lang=vi|en|zh (không đúng ngôn ngữ thì các phép soi ở ngôn ngữ đó vô nghĩa)`, wrongLang.length ? wrongLang.map((lang) => `${lang}: bản iOS «${pageLang[lang] || '(không rõ)'}» · bản web «${(webSeal[lang] && webSeal[lang].lang) || '(không rõ)'}»`).join(' ‖ ') : LANGS.map((lang) => `${lang}: iOS «${pageLang[lang]}» · web «${webSeal[lang] && webSeal[lang].lang}»`).join(' · '));
  for (const lang of LANGS) {
    const w = webSeal[lang], i = seal[lang];
    if (!i || !i.exists) { sealRows.push(`${lang}: bản iOS không có phần tử triện`); if (w && w.exists && w.han) sealBad.push(`${lang}: bản web có triện «${w.han}» còn bản iOS không có phần tử triện nào`); continue; }
    sealRows.push(`${lang}: «${i.han}»`);
    if (!i.han) sealBad.push(`${lang}: triện của bản iOS để trống`);
    else if (!w || !w.han) sealBad.push(`${lang}: không đọc được triện của bản web để so`);
    else if (squeeze(i.han) !== squeeze(w.han)) sealBad.push(`${lang}: iOS «${i.han}» ≠ bản web «${w.han}»`);
  }
  rep.check(sealBad.length === 0, 'triện ở cổng game (#hq-gate-han) của bản iOS trùng triện của bản web cùng mã ở cả 3 ngôn ngữ (vi / en / zh)', sealBad.length ? sealBad.join(' ‖ ') : sealRows.join(' · '));

  // (B) CHỮ KHẮC trên biển bục thầy (cùng TEXT.han) — so chữ ký nét vẽ với bản web cùng mã
  {
    const w = webDais, i = dais;
    if (!w || w.err || !i || i.err) rep.note(`không đo được chữ khắc trên biển bục thầy (web: ${w ? (w.err || `${(w.sigs || []).length} biển`) : 'không đo'} · iOS: ${i ? (i.err || `${(i.sigs || []).length} biển`) : 'không đo'}) — chưa kết luận được về biển bục thầy`);
    else {
      const d = sigDiff({ '512x192': w.sigs }, { '512x192': i.sigs });
      rep.check(d.bad.length === 0, 'chữ khắc trên biển bục thầy của bản iOS trùng biển của bản web cùng mã (cùng TEXT.han)', d.bad.length ? `KHÁC nhau: bản web ${(w.sigs || []).length} biển 512×192 · bản iOS ${(i.sigs || []).length} biển — biển bục thầy còn khắc chữ khác bản web` : `${(i.sigs || []).length} biển 512×192, chữ ký nét vẽ trùng bản web`);
    }
  }

  // (C) TÊN CŨ trong game (tiếng Việt: soi đầy đủ)
  const dockFound = (vi.dockRows || []).flatMap((r) => r.found);
  const found = [...new Set(oldWordsIn(viScanned, OLD_WORDS.vi).concat(dockFound))];
  rep.check(found.length === 0, `tiếng Việt: không còn cách gọi của bản iOS cũ ở màn đầu, HUD, ${(vi.dockRows || []).length} bảng của dock, ${(vi.placeTabs || []).length} thẻ Địa điểm, ${(vi.bookTabs || []).length} thẻ Sổ Mệnh, biển tên trạm`, found.length ? `còn: ${found.join(', ')}` : `đã soi ${viScanned.length} chữ: 0 từ cũ trong ${OLD_WORDS.vi.length} từ cấm`);

  // (D) TÊN CŨ ở bản en / zh (màn đầu + trong thế giới)
  const firstBad = LANGS.map((lang) => ({ lang, w: oldWordsIn(firstText[lang] || '', OLD_WORDS[lang]) })).filter((x) => x.w.length);
  rep.check(firstBad.length === 0, 'màn đầu của app ở cả 3 ngôn ngữ không còn tên gọi của bản iOS cũ', firstBad.length ? firstBad.map((x) => `${x.lang}: còn ${x.w.map((w) => `«${w}»`).join(', ')}`).join(' ‖ ') : `0 từ cũ ở màn đầu của ${LANGS.length} ngôn ngữ`);
  const other = LANGS.filter((l) => l !== 'vi');
  const worldBad = other.map((lang) => ({ lang, w: oldWordsIn(worldText[lang] || '', OLD_WORDS[lang]) })).filter((x) => x.w.length);
  const seen = other.filter((l) => worldText[l] && pageLang[l] === l);
  rep.check(worldBad.length === 0 && seen.length === other.length, 'ở bản tiếng Anh và tiếng Trung: HUD + biển tên trạm + Địa điểm + Sổ Mệnh trong thế giới không còn tên cũ', worldBad.length ? worldBad.map((x) => `${x.lang}: còn ${x.w.map((w) => `«${w}»`).join(', ')}`).join(' ‖ ') : seen.length === other.length ? `đã soi trong thế giới ở ${seen.length}/${other.length} ngôn ngữ: 0 từ cũ` : `chỉ soi được trong thế giới ở ${seen.length}/${other.length} ngôn ngữ (hết giờ)`);

  // (E) VỖ APP sau khi rời game — phải đọc được ÍT NHẤT MỘT vỏ app đủ (đã rời game VÀ đọc được tên các thẻ);
  //      không rời được game / không đọc được thẻ nào ở ngôn ngữ nào là KHÔNG ĐẠT (không «không kết luận được»)
  const shellRows = [], shellBad = [];
  let shellsRead = 0;
  for (const lang of Object.keys(shells)) {
    const sh = shells[lang]; if (!sh.left || !sh.tabs.length) continue;
    shellsRead++;
    const s = shellText(sh);
    const f = oldWordsIn(s.names + '\n' + s.text, OLD_WORDS[lang] || OLD_WORDS.vi);
    if (f.length) shellBad.push(`${lang}: còn ${f.map((x) => `«${x}»`).join(', ')} · thẻ: ${s.names}`);
    else shellRows.push(`${lang}: ${sh.tabs.length} thẻ (${s.names}) — không có tên cũ`);
  }
  const shellsTried = Object.keys(shells).length;
  rep.check(shellBad.length === 0 && shellsRead > 0, 'sau khi rời game, vỏ app không còn gọi game bằng tên của bản iOS cũ ở tên thẻ lẫn bảng giới thiệu của game', shellBad.length ? shellBad.join(' ‖ ') : shellsRead > 0 ? shellRows.join(' · ') : `KHÔNG ĐẠT: ${shellsTried ? `đã rời game ở ${shellsTried} ngôn ngữ nhưng không đọc được tên thẻ nào của vỏ app` : 'không rời được game về vỏ app ở ngôn ngữ nào'} — chưa soi được tên game trong vỏ app`);
  rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
});
