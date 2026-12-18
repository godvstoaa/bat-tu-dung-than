// ============================================================================
//  b-04 — Trong bản iOS, các ĐIỆN BÓI và VẬN HẠN kèm cửa vào có mặt đúng như bản
//         web VÀ dùng được; trong hai điện vận hạn có khắc dữ liệu lá số của người chơi.
//  · So với bản web dựng từ CÙNG mã (dựng ra thư mục tạm, không ghi vào cây):
//    danh sách gian của game iOS phải trùng đúng danh sách gian của bản web, và đủ
//    18 gian/cửa bị tắt ở mã cũ: xam, sen, que, vanbia, van0…van8, thaitue,
//    door_vanmenh, exit_vanmenh, door_thaitue, exit_thaitue (src/game/features.js).
//  · «Dùng được» = mở từng gian ra có nội dung riêng, và với gian có thao tác thì
//    thao tác chạy thật: Xin xăm giữ nút lắc → thẻ rơi → xin keo có kết quả; Hồ Sen
//    gõ điều ước → thả đèn → điều ước hiện lại; Gieo quẻ → bấm gieo → ra quẻ đọc
//    được; Bia Vận Mệnh / 9 cổng đại vận / Thái Tuế mở ra có nội dung.
//  · «Bói cho bản thân» = nút «Sổ Mệnh» trên thanh công cụ: đủ thẻ như bản web
//    (Hồ sơ, Xăm, Đèn — src/game/stations.js openBook), Hồ sơ → «Bản thân» mở ra
//    lá số tứ trụ của chính người chơi, có nút «Hỏi Thầy về lá số này».
//  · «Cửa vào» Vận Mệnh Các / Thái Tuế Điện: qua cửa đứng trong điện cạnh «Cửa
//    điện», đi ra trở về cạnh cửa vào.
//  · «Trong điện có dữ liệu lá số của người chơi» (mã cũ tắt ở src/game/main.js:801
//    syncRooms): trong Vận Mệnh Các, biển tên 9 cổng đại vận ghi can chi + đoạn tuổi khớp
//    bảng Bia Vận Mệnh (cùng tính từ lá số của người chơi); trong Thái Tuế Điện, bề mặt khắc
//    (bài vị, vách bài vị) có chữ ký nét vẽ TRÙNG bản web cùng mã với cùng lá số, và thắp đèn ở
//    Bàn Lễ thì trong điện có vật sáng lên.
//  · Thầy ở các điện có thầy (m_vanxuong, m_daumau, m_laoquan…) mở ra là khung hỏi đúng như tập
//    gian có khung hỏi của bản web cùng mã (b-06 đo riêng, ở đây đo luôn vì đã có bản web).
//  · Lá số của người chơi được lập bằng lối mà bản đang kiểm có: cổng nhập bát tự nếu
//    còn, nếu không còn thì biểu mẫu lập lá số trong game (xem _b-lib setupSelfChart).
//  · Mở lạnh trong iPhone giả lập chạy trong vỏ Capacitor iOS.
//  · ĐỎ trên mã cũ: thiếu cả 18 gian/cửa; sổ gọi là «Sổ Tu Học», không có thẻ
//    Xăm / Đèn, không có nút hỏi thầy.
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-04-dien-boi-co-va-dung-duoc.mjs
// ============================================================================
import path from 'node:path';
import { runCheck, refuseOnMainTree, distIosStable, distIosFreshness, newIphonePage, waitForGameFirst, reachWorld, stationsOf, openStation, closePanel, buildWebTemp, tap, findControl, clickControl, listControls, enterRoom, exitRoom, stationLabels, vanList, agesOf, sceneScan, sceneChanged, canvasSigs, sigDiff, lightThaiTueLamp, chatStations, setupSelfChart, PANEL_TEXT, DIVINATION_IDS, sleep, ROOT } from './_b-lib.mjs';

const chatIds = (rows) => rows.filter((r) => r.chat).map((r) => r.id);

const GATE_IDS = ['van0', 'van1', 'van2', 'van3', 'van4', 'van5', 'van6', 'van7', 'van8'];
const WISH = 'MOC DIEU UOC ' + Math.floor(Math.random() * 1e6);
const flat = (s, n = 150) => String(s || '').replace(/\s+/g, ' ').slice(0, n);

/** Xin xăm: giữ nút lắc tới khi thẻ rơi, xin keo tới khi có kết quả */
async function useXam(page) {
  const shake = page.locator('#hq-panel-body button', { hasText: /lắc/i }).first();
  if (!(await shake.count())) return { dropped: false, cast: false };
  await shake.scrollIntoViewIfNeeded().catch(() => {}); // bảng trên điện thoại cuộn được: nút lắc ban đầu nằm dưới mép màn hình
  await sleep(300);
  const box = await shake.boundingBox();
  const vp = page.viewportSize();
  if (!box || box.y + box.height / 2 > vp.height - 4 || box.y + box.height / 2 < 4) return { dropped: false, cast: false };
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const t0 = Date.now();
  let dropped = false;
  while (Date.now() - t0 < 15000) { if (/thẻ rơi ra|Xin keo/i.test(await PANEL_TEXT(page))) { dropped = true; break; } await sleep(150); }
  await page.mouse.up();
  if (!dropped) return { dropped: false, cast: false };
  for (let i = 0; i < 4; i++) {
    const jiao = page.locator('#hq-panel-body button', { hasText: /Xin keo/i }).first();
    if (!(await jiao.count())) break;
    await jiao.dispatchEvent('click');
    await sleep(600);
  }
  return { dropped: true, cast: /chấp nhận|chưa thuận|chưa đủ duyên/i.test(await PANEL_TEXT(page)) };
}
/** Hồ Sen: gõ điều ước → thả đèn → điều ước hiện lại */
async function useSen(page) {
  const wish = page.locator('#hq-panel-body textarea[name="wish"]').first();
  if (!(await wish.count())) return { floatedBefore: /đang trôi trên hồ/i.test(await PANEL_TEXT(page)), made: false };
  await wish.fill(WISH);
  await page.locator('#hq-panel-body button', { hasText: /Thả đèn/i }).first().dispatchEvent('click');
  await sleep(700);
  const t = await PANEL_TEXT(page);
  return { floatedBefore: false, made: t.includes(WISH) && /trôi|chạm mặt nước/i.test(t) };
}
/** Gieo quẻ: nếu gian mở ra là khung hỏi thầy kèm nút phụ «Tự gieo quẻ» thì bấm nút ấy; rồi bấm nút gieo → có quẻ đọc được */
async function castQue(page) {
  const out = { opened: false, cast: false, how: 'không có nút gieo nào' };
  const extra = await findControl(page, /tự\s*gieo quẻ|gieo quẻ\s*\(/i, { exact: false });
  if (extra) { await clickControl(page, extra, 3000).catch(() => {}); await sleep(900); out.how = `qua nút «${extra.text}»; `; }
  const before = (await PANEL_TEXT(page)).length;
  const btns = (await listControls(page)).filter((c) => /gieo/i.test(c.norm) && !/tự/.test(c.norm));
  if (!btns.length) return out;
  await clickControl(page, btns[0], 3000).catch(() => {});
  const ok = await page.waitForFunction((n) => { const t = document.getElementById('hq-panel-body')?.innerText || ''; return t.length > n + 60 && /quẻ/i.test(t) && /Thể|Dụng|hào/i.test(t); }, before, { timeout: 12000 }).then(() => true, () => false);
  return { opened: true, cast: ok, how: out.how + `bấm «${btns[0].text}» → ${ok ? 'ra quẻ có thể/dụng' : 'không thấy quẻ nào được đọc'}` };
}

await runCheck('b-04 — điện bói và vận hạn có mặt, dùng được như bản web', async ({ rep, R }) => {
  if (refuseOnMainTree(rep, 'dựng bản web của mã đang kiểm ra thư mục tạm để so chữ ký nét vẽ')) return; // cây đang kiểm là CÂY CHÍNH → không dựng gì, không ghi gì
  const stable = await distIosStable();
  if (!stable.ready) return rep.fail(stable.reason);
  const fresh = distIosFreshness();

  // (A) bản web cùng mã: danh sách gian, tập gian có khung hỏi thầy, và bề mặt khắc trong Thái Tuế Điện
  let webIds = null, webChat = null, webTt = null;
  try {
    const web = await R.serveStatic(await buildWebTemp(R));
    const wp = (await newIphonePage(R, { native: false })).page;
    await wp.goto(web.base + '/game.html', { waitUntil: 'load', timeout: 90000 });
    const w = await reachWorld(wp);
    if (w.ok) {
      webIds = await stationsOf(wp);
      webChat = chatIds(await chatStations(wp));
      const en = await enterRoom(wp, 'door_thaitue', 'exit_thaitue');
      if (en.entered) { await sleep(2500); webTt = await sceneScan(wp, { group: 'room-thaitue' }); await exitRoom(wp, 'exit_thaitue', 'door_thaitue').catch(() => {}); }
    }
    await wp.context().close();
  } catch (e) { rep.note('không dựng/đọc được bản web: ' + String(e.message).split('\n')[0]); }

  // (B) bản iOS trong vỏ native
  const srv = await R.serveStatic(path.join(ROOT, 'dist-ios'));
  const { page } = await newIphonePage(R, { native: true });
  await page.goto(srv.base + '/', { waitUntil: 'load', timeout: 90000 });
  await waitForGameFirst(page, 8000);
  const world = await reachWorld(page);
  const ids = (await stationsOf(page)) || [];
  rep.check(world.ok, 'vào được trong thế giới game bản iOS', world.ok ? 'đã vào thế giới 3D' : world.reason);
  if (!world.ok) return rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
  const chart = await setupSelfChart(page);
  rep.note(`lá số của người chơi trước khi dùng các gian bói: ${chart.ok ? `có — qua ${chart.via}` : `KHÔNG có — ${chart.steps.join('; ')}`}`);
  rep.check(Array.isArray(webIds) && webIds.length > 0, 'đọc được danh sách gian của bản web cùng mã', webIds ? `${webIds.length} gian` : 'không đọc được');
  const missing = DIVINATION_IDS.filter((id) => !ids.includes(id));
  rep.check(missing.length === 0, 'bản iOS có đủ điện bói, vận hạn và cửa vào (18 gian/cửa bị tắt ở mã cũ)', `có ${DIVINATION_IDS.length - missing.length}/${DIVINATION_IDS.length}` + (missing.length ? ` · thiếu: ${missing.join(', ')}` : ''));
  const onlyWeb = Array.isArray(webIds) ? webIds.filter((id) => !ids.includes(id)) : [];
  const onlyIos = Array.isArray(webIds) ? ids.filter((id) => !webIds.includes(id)) : [];
  rep.check(Array.isArray(webIds) && webIds.length > 0 && onlyWeb.length === 0 && onlyIos.length === 0, 'danh sách gian của bản iOS trùng đúng danh sách gian của bản web', !Array.isArray(webIds) || !webIds.length ? 'không có bản web để so' : `iOS ${ids.length} gian · web ${webIds.length} gian` + (onlyWeb.length ? ` · chỉ web có: ${onlyWeb.join(', ')}` : '') + (onlyIos.length ? ` · chỉ iOS có: ${onlyIos.join(', ')}` : ''));

  if (ids.includes('xam')) {
    const x = await openStation(page, 'xam');
    const used = x.open ? await useXam(page) : { dropped: false, cast: false };
    rep.check(x.open && /lắc|ống xăm/i.test(x.title + x.text) && used.dropped && used.cast, 'Xin xăm dùng được: mở được, giữ nút lắc có thẻ rơi, xin keo có kết quả', `bảng: «${x.title}» · thẻ rơi: ${used.dropped ? 'có' : 'không'} · xin keo có kết quả: ${used.cast ? 'có' : 'không'}`);
  }
  if (ids.includes('sen')) {
    const s = await openStation(page, 'sen');
    const used = s.open ? await useSen(page) : { made: false };
    rep.check(s.open && /điều ước|thả đèn/i.test(s.text) && (used.made || used.floatedBefore), 'Điều ước hoa đăng dùng được: gõ điều ước, thả đèn, điều ước hiện lại', `bảng: «${s.title}» · thả đèn được: ${used.made ? 'có' : 'không'}`);
  }
  if (ids.includes('que')) {
    const q = await openStation(page, 'que');
    const cast = q.open ? await castQue(page) : { cast: false, how: 'gian không mở ra' };
    rep.check(q.open && cast.cast, 'Gieo quẻ dùng được: mở được, bấm gieo thì ra quẻ đọc được', `bảng: «${q.title}» · ${cast.how}`);
  }
  if (ids.includes('vanbia')) {
    const v = await openStation(page, 'vanbia');
    rep.check(v.open && /đại vận/i.test(v.text) && v.text.length > 80, 'Bia Vận Mệnh mở được, có các đại vận', `bảng: «${v.title}» · ${v.text.length} chữ`);
  }
  const gates = [];
  for (let i = 0; i <= 8; i++) {
    if (!ids.includes('van' + i)) { gates.push(`van${i}:thiếu`); continue; }
    const g = await openStation(page, 'van' + i);
    gates.push(`van${i}:${g.open && /Đại vận \d/i.test(g.title + g.text) ? 'ok' : 'trống'}`);
    await closePanel(page);
  }
  rep.check(gates.length === 9 && gates.every((g) => g.endsWith(':ok')), 'Cả 9 cổng đại vận mở được, có nội dung', gates.join(' '));
  if (ids.includes('thaitue')) {
    const t = await openStation(page, 'thaitue');
    rep.check(t.open && /Thái Tuế/i.test(t.title + t.text) && t.text.length > 80, 'Bàn Lễ Thái Tuế mở được, có nội dung', `bảng: «${t.title}» · ${t.text.length} chữ`);
  }

  // (C) bói cho bản thân: Sổ Mệnh → thẻ Xăm / Đèn / Hồ sơ như bản web → «Bản thân» → lá số của chính người chơi
  const book = { title: '', tabs: [], self: '', chart: false, ask: false };
  try {
    await closePanel(page);
    await tap(page, '#hq-book');
    await sleep(900);
    Object.assign(book, await page.evaluate(() => ({ title: (document.getElementById('hq-panel-title')?.textContent || '').trim(), tabs: [...document.querySelectorAll('#hq-panel-body [role=tab]')].map((t) => (t.textContent || '').trim()) })));
    const tab = await findControl(page, /^Hồ sơ$/i, { exact: false });
    if (tab) { await clickControl(page, tab, 4000); await sleep(600); }
    const self = await findControl(page, /Bản thân/i, { exact: false });
    if (self) { await clickControl(page, self, 4000); await sleep(1500); }
    const full = (await PANEL_TEXT(page)).replace(/\n+/g, ' / ');
    book.self = full.slice(0, 220);
    book.chart = /Nhật chủ/i.test(full) && /Dụng thần|Thân (vượng|nhược)/i.test(full) && /Giờ/.test(full) && /Ngày/.test(full) && /Tháng/.test(full) && /Năm/.test(full);
    book.ask = !!(await findControl(page, /Hỏi Thầy về lá số này/i, { exact: false }));
  } catch (e) { book.self = 'lỗi: ' + String(e.message).split('\n')[0]; }
  rep.check(/Sổ Mệnh/.test(book.title) && ['Xăm', 'Đèn', 'Hồ sơ'].every((t) => book.tabs.includes(t)), 'Sổ Mệnh của người chơi có đủ thẻ như bản web (gồm Hồ sơ, Xăm, Đèn)', `tiêu đề: «${book.title}» · thẻ: ${book.tabs.join(' | ') || '(không có)'}`);
  rep.check(book.chart === true, 'bói cho bản thân: Hồ sơ → «Bản thân» mở ra lá số tứ trụ (Giờ · Ngày · Tháng · Năm) của chính người chơi kèm nhật chủ, thân, dụng thần', `nội dung: «${book.self.slice(0, 160)}»`);
  rep.check(book.ask, 'lá số của bản thân có nút «Hỏi Thầy về lá số này» như bản web', book.ask ? 'nút có mặt' : 'không có nút hỏi thầy');

  // (C2) thầy ở các điện có thầy: tập gian mở ra là khung hỏi của bản iOS trùng tập của bản web cùng mã
  await closePanel(page);
  const iosChatRows = await chatStations(page);
  const iosChat = chatIds(iosChatRows);
  const chatMissing = (webChat || []).filter((id) => !iosChat.includes(id));
  const chatExtra = iosChat.filter((id) => !(webChat || []).includes(id));
  rep.check(Array.isArray(webChat) && webChat.length > 0 && chatMissing.length === 0 && chatExtra.length === 0, 'mọi gian có thầy ở bản web (bàn thầy, các điện có thầy, thầy giải quẻ…) mở ra là khung hỏi ở bản iOS — không điện nào thiếu', !Array.isArray(webChat) || !webChat.length ? 'không đọc được tập gian có khung hỏi của bản web' : chatMissing.length || chatExtra.length ? `${iosChat.length}/${webChat.length} gian có khung hỏi · thiếu: ${chatMissing.join(', ')}${chatExtra.length ? ` · thừa: ${chatExtra.join(', ')}` : ''}` : `trùng đúng ${webChat.length} gian: ${webChat.join(', ')}`);

  // (D) cửa vào hai điện + trong điện có khắc dữ liệu lá số của người chơi
  await closePanel(page);
  const van = { door: false, out: false, note: '', rows: [], aligned: false, bia: 0, gzSame: 0, gzDistinct: 0 };
  if (ids.includes('door_vanmenh') && ids.includes('exit_vanmenh') && ids.includes('vanbia')) {
    const en = await enterRoom(page, 'door_vanmenh', 'exit_vanmenh');
    van.door = en.entered;
    if (en.entered) {
      await sleep(2500); // điện dựng xong, biển được khắc
      const lb = await stationLabels(page, GATE_IDS);
      van.note = lb.err || '';
      van.aligned = !!lb.aligned; van.labels = lb.map || {};
      const bia = await openStation(page, 'vanbia', { settleMs: 15000 });
      const list = bia.open ? await vanList(page) : [];
      van.bia = list.length;
      await closePanel(page);
      const tok = (s) => String(s || '').replace(/★/g, '').split('·')[0].replace(/\s+/g, '');
      van.rows = GATE_IDS.map((id, i) => { const L = van.labels[id] || ''; const a = agesOf(L), b = agesOf(list[i]?.ages); return { carved: /·/.test(L) && !!a, agesOk: !!a && !!b && a[0] === b[0] && a[1] === b[1], gz: tok(L), gzPanel: tok(list[i]?.gz) }; });
      van.gzSame = van.rows.filter((r) => r.gz && r.gz === r.gzPanel).length;
      van.gzDistinct = new Set(van.rows.map((r) => r.gz).filter(Boolean)).size;
      await sleep(600);
      van.out = (await exitRoom(page, 'exit_vanmenh', 'door_vanmenh')).exited;
    }
  } else van.note = 'thiếu cửa vào / cửa ra / bia của Vận Mệnh Các';
  const carved = van.rows.filter((r) => r.carved).length, agesOk = van.rows.filter((r) => r.agesOk).length;
  rep.check(van.door && van.out, 'cửa vào «Vận Mệnh Các» dùng được: qua cửa đứng trong điện cạnh cửa ra, đi ra trở về cạnh cửa vào', van.door ? `vào được: có · ra lại được: ${van.out ? 'có' : 'không'}` : 'không đi qua được cửa vào');
  rep.check(carved === 9 && agesOk === 9 && (van.gzSame === 9 || van.gzDistinct === 9), 'trong Vận Mệnh Các, biển tên 9 cổng đại vận khắc can chi + đoạn tuổi theo lá số của người chơi, khớp bảng Bia Vận Mệnh', `${carved}/9 cổng có khắc đoạn tuổi · ${agesOk}/9 khớp tuổi với bia (${van.bia} dòng) · can chi trùng bia: ${van.gzSame}/9 (9 nhãn ${van.gzDistinct} can chi khác nhau)` + (van.note ? ` · ${van.note}` : '') + (carved < 9 ? ` · ví dụ nhãn: «${flat(GATE_IDS.map((id) => van.labels?.[id]).join(' | '), 120)}»` : ''));

  const tt = { door: false, out: false, scanned: false, changed: -1, lamp: null, note: '', scan: null };
  if (ids.includes('door_thaitue') && ids.includes('exit_thaitue') && ids.includes('thaitue')) {
    const en = await enterRoom(page, 'door_thaitue', 'exit_thaitue');
    tt.door = en.entered;
    if (en.entered) {
      await sleep(2500);
      // điểm đứng của bàn lễ trong thế giới 3D: không tìm được nhóm vật của điện theo tên thì lấy vật quanh điểm này
      const near = await page.evaluate(() => { const s = window.__hq.stationById ? window.__hq.stationById('thaitue') : null; return s && s.world && Number.isFinite(s.world.x) ? { x: s.world.x, z: s.world.z } : null; }).catch(() => null);
      const a = await sceneScan(page, { group: 'room-thaitue', near });
      await sleep(900);
      const n = await sceneScan(page, { group: 'room-thaitue', near });
      tt.lamp = await lightThaiTueLamp(page);
      await sleep(1500);
      const b = await sceneScan(page, { group: 'room-thaitue', near });
      tt.note = [a.err, n.err, b.err].filter(Boolean).join(' · ');
      if (!a.err) { tt.scanned = true; tt.scan = a; }
      tt.changed = sceneChanged(a, n, b);
      await closePanel(page);
      await sleep(500);
      tt.out = (await exitRoom(page, 'exit_thaitue', 'door_thaitue')).exited;
    }
  } else tt.note = 'thiếu cửa vào / cửa ra / bàn lễ của Thái Tuế Điện';
  rep.check(tt.door && tt.out, 'cửa vào «Thái Tuế Điện» dùng được: qua cửa đứng trong điện cạnh cửa ra, đi ra trở về cạnh cửa vào', tt.door ? `vào được: có · ra lại được: ${tt.out ? 'có' : 'không'}` : 'không đi qua được cửa vào');
  rep.check(tt.door && !!tt.lamp && tt.lamp.ok, 'Bàn Lễ Thái Tuế trong điện thắp đèn được', tt.door ? (tt.lamp ? (tt.lamp.ok ? (tt.lamp.already ? 'đèn đã cháy sẵn' : 'bấm thắp → bảng báo đèn đã cháy') : tt.lamp.reason) : 'không đọc được bảng Bàn Lễ') : 'không vào được điện để thắp');
  rep.check(tt.door && tt.changed >= 1, 'thắp đèn xong thì cảnh 3D trong Thái Tuế Điện có vật mới sáng lên (đèn được vẽ theo dữ liệu của người chơi)', tt.changed >= 1 ? `${tt.changed} vật 3D trong điện đổi trạng thái (so với hai lần đo nền trước khi thắp)` : !tt.door ? 'không vào được điện để đo' : `0 vật 3D trong điện đổi trạng thái sau khi thắp đèn${tt.note ? ` · ${tt.note}` : ''}`);
  // bề mặt khắc trong Thái Tuế Điện (vách bài vị, bài vị) phải giống của bản web cùng mã với cùng lá số: so chữ ký nét vẽ theo cỡ bề mặt
  {
    const ws = canvasSigs(webTt), is = canvasSigs(tt.scan);
    const sizes = Object.keys(ws).length;
    if (!tt.door || !tt.scanned || !webTt || webTt.err) rep.note(`không so được bề mặt khắc trong Thái Tuế Điện với bản web (web: ${webTt ? (webTt.err || sizes + ' cỡ bề mặt') : 'không vào được điện ở bản web'} · iOS: ${tt.scanned ? (tt.note || Object.keys(is).length + ' cỡ bề mặt') : 'không vào được điện'})`);
    else {
      const d = sigDiff(ws, is);
      rep.check(d.bad.length === 0 && sizes > 0, 'bề mặt khắc trong Thái Tuế Điện (bài vị, vách bài vị) của bản iOS trùng bản web cùng mã với cùng lá số', d.bad.length ? `KHÁC bản web ở ${d.bad.length}/${d.n} cỡ bề mặt: ${d.bad.join('; ')}` : `${d.n} cỡ bề mặt (${Object.keys(ws).join(', ')}), chữ ký nét vẽ trùng bản web`);
    }
  }
  rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
});
