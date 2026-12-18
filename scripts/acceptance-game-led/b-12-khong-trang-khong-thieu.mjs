// ============================================================================
//  b-12 — Bản iOS KHÔNG TRẮNG MÀN HÌNH, KHÔNG THIẾU TÀI NGUYÊN: mở lạnh → vào thế
//         giới → dùng tra cứu → đi hết mọi gian có trong thế giới → tài nguyên tải
//         đủ, không màn nào trống.
//  · Bản iOS = dist-ios/ CHÍNH THỨC của cây, iPhone giả lập chạy trong vỏ
//    Capacitor iOS, phục ở 127.0.0.1 (mọi tệp phải có sẵn trong gói).
//  · «Có hình» = vùng giữa canvas 3D có ≥ 24 mức màu và không màu nào chiếm > 90%
//    (đo trên ảnh chụp); «mở lạnh không trắng» = app hiện ra giao diện (≥ 200 chữ,
//    ≥ 8 nút).
//  · «Có nội dung» = CÙNG MỘT ngưỡng ≥ 40 chữ (MIN_CHARS) cho MỌI màn, không màn nào
//    dùng ngưỡng khác: trình đọc sách (chữ đang hiện của khung trình đọc), vùng tra cứu
//    đang hiện (Học, Đối chiếu, Ghi chú — «Ghi chú» của khách mới vốn chỉ ~100 chữ) VÀ
//    bảng của từng gian. Gian mở ra mà dưới 40 chữ — kể cả bảng chỉ còn một câu «Gian
//    đang sửa, mời quay lại sau.» — là BẢNG TRỐNG (dòng «không gian nào mở ra thành
//    bảng trống»); gian không mở ra được bảng nào cũng rớt. (Đo được ở mã gốc: gian ít
//    chữ nhất ~170 chữ; trình đọc ~720 chữ; «Đối chiếu» ~80 chữ; «Ghi chú» của khách
//    mới ~110 chữ.)
//    Thư viện / Chart Lab đo bằng hành vi riêng (tìm kinh ra kết quả; lập được lá số).
//  · Trong trình đọc: MỞ thẻ «Nguồn» rồi đo số DÒNG NGUỒN ĐANG HIỆN (có hộp thật
//    trên màn hình, có chữ nguồn, dòng đầu không bị lớp khác che) — phải ≥ 1 dòng;
//    dòng nguồn chỉ nằm trong DOM mà bị display:none / trong suốt / [hidden] thì
//    tính là KHÔNG ĐẠT.
//  · «Treo ở màn đang tải» = sau tối đa 8 s bảng vẫn còn biểu tượng tải, hoặc vẫn
//    còn một dòng «đang …» («Đang mở án…», «… đang bày lá số…», «Đang vào điện…» —
//    bắt mọi kiểu chữ, không phải ba câu đã biết).
//  · «Thiếu tài nguyên» = module/chunk/CSS/tệp tải hỏng, HTTP ≥ 400 với tệp, hoặc
//    yêu cầu tệp không có trong dist-ios. Không tính «thăm dò tuỳ chọn» <id>.hd.glb
//    (bản iOS xoá cố ý, game nạp nếu may) — chỉ báo số lần.
//  · Gian mở qua API kiểm thử của game (window.__hq, chỉ phơi ở 127.0.0.1); gian
//    loại cửa/ra/knock đổi cảnh nên bỏ qua.
//  · Đây là CHỐT CHẶN HỒI QUY: vốn đạt từ trước (ở mã gốc 24 gian không phải
//    cửa/ra/knock, sau khi bật bói 38 gian — vẫn phải đạt).
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-12-khong-trang-khong-thieu.mjs
// ============================================================================
import path from 'node:path';
import { runCheck, distIosStable, distIosFreshness, newIphonePage, appShows, reachWorld, exerciseResearch, sourcesDesc, backToGame, openStation, closePanel, canvasStats, resourceErrors, dbg, sleep, ROOT } from './_b-lib.mjs';

const MIN_COLORS = 24, MAX_TOP = 0.9, MIN_CHARS = 40, TOUR_MS = 330000; // ≥ 40 chữ = «có nội dung» (nhiều hơn một tiêu đề; «Ghi chú» của khách mới vốn chỉ ~100 chữ; gian ít chữ nhất đo được ~170 chữ); sau 5,5 phút gian chưa mở được bị báo «không chạy kịp» = KHÔNG ĐẠT (không âm thầm bỏ qua)
const SKIP_KINDS = ['door', 'exit', 'knock'];

await runCheck('b-12 — bản iOS không trắng màn hình, không thiếu tài nguyên', async ({ rep, R }) => {
  const T0 = Date.now();
  const stable = await distIosStable();
  if (!stable.ready) return rep.fail(stable.reason);
  const fresh = distIosFreshness();
  const srv = await R.serveStatic(path.join(ROOT, 'dist-ios'));
  const { page, net } = await newIphonePage(R, { native: true });
  await page.goto(srv.base + '/', { waitUntil: 'load', timeout: 90000 });

  // (1) mở lạnh: có app để nhìn, không trắng (bản cũ mở vào Thư viện, bản mới mở vào game — cả hai đều phải có giao diện)
  const first = await appShows(page, 45000);
  if (!rep.check(first.ok, 'mở lạnh không trắng màn hình: app hiện ra giao diện (≥ 200 chữ, ≥ 8 nút)', first.ok ? `sau ${first.ms} ms: ${first.chars} chữ, ${first.buttons} nút đang hiện` : `45 s không thấy giao diện — ${first.chars} chữ, ${first.buttons} nút`)) return;
  const world = await reachWorld(page);
  if (!rep.check(world.ok, 'vào được trong thế giới game', world.ok ? `đã vào thế giới 3D (${world.via})` : world.reason)) return;
  const c0 = await canvasStats(page);
  rep.check(!!c0 && c0.colors >= MIN_COLORS && c0.topFrac <= MAX_TOP, 'thế giới 3D có hình: canvas nhiều màu, không phải một màu', c0 ? `${c0.colors} mức màu · màu đông nhất ${Math.round(c0.topFrac * 100)}% · ${c0.w}×${c0.h}` : 'không đo được canvas 3D');

  // (2) tra cứu: mỗi màn có nội dung
  const ex = await exerciseResearch(page);
  rep.check(ex.search.opened && ex.search.results > 0, 'Thư viện: mở được, tìm kinh có kết quả', ex.search.opened ? `${ex.search.results} kết quả tìm「穷通宝鉴」` : 'không mở được Thư viện từ game');
  rep.check(ex.search.reader === true && ex.search.readerChars >= MIN_CHARS, `trình đọc sách mở ra có nội dung (≥ ${MIN_CHARS} chữ đang hiện)`, ex.search.reader ? `${ex.search.readerChars} chữ đang hiện · ${ex.search.tabs} thẻ nội dung` : 'không mở được trình đọc');
  const src = ex.search.sources || null;
  rep.check(!!src && src.opened && src.shown >= 1 && src.onTop >= 1, 'trong trình đọc: thẻ «Nguồn» mở được và có ≥ 1 dòng nguồn ĐANG HIỆN trên màn hình (không chỉ nằm trong DOM)', sourcesDesc(src));
  for (const k of ['study', 'compare', 'notes']) { const v = ex.views[k] || {}; rep.check(v.ok && v.chars >= MIN_CHARS, `{${k}} mở ra có nội dung (≥ ${MIN_CHARS} chữ)`, v.ok ? `${v.chars} chữ` : 'không mở được'); }
  rep.check(ex.lab.opened && ex.lab.chart === true, 'Chart Lab mở ra và lập được lá số', ex.lab.opened ? (ex.lab.chart ? 'lá số «TÂN KIM» hiện ra' : 'mở được nhưng không lập được lá số') : 'không mở được Chart Lab');
  rep.check(await backToGame(page), 'từ tra cứu quay lại được thế giới 3D', 'game chiếm lại màn hình');

  // (3) đi hết các gian
  const list = await page.evaluate((skip) => (window.__hq && Array.isArray(window.__hq.STATIONS) ? window.__hq.STATIONS : []).filter((s) => s && !skip.includes(s.kind)).map((s) => ({ id: s.id, name: String(s.name || s.title || ''), kind: s.kind })), SKIP_KINDS);
  const rows = [];
  for (const it of list) {
    if (Date.now() - T0 > TOUR_MS) { rows.push({ ...it, open: false, chars: 0, loading: false, note: 'không chạy kịp' }); continue; }
    await closePanel(page);
    const p = await openStation(page, it.id, { settleMs: 8000 });
    rows.push({ ...it, open: p.open, chars: p.text.length, loading: p.loading, text: p.text });
    dbg('gian', it.id, JSON.stringify({ open: p.open, chars: p.text.length, loading: p.loading }));
  }
  await closePanel(page);
  await sleep(1500);
  // CÙNG MỘT ngưỡng «có nội dung» cho tra cứu lẫn gian: ≥ MIN_CHARS (40) chữ. Bảng mở ra mà dưới ngưỡng — kể cả
  // bảng chỉ còn một câu «Gian đang sửa, mời quay lại sau.» — là BẢNG TRỐNG; gian không mở ra được gì cũng rớt.
  const opened = rows.filter((r) => r.open && r.chars >= MIN_CHARS);
  const blank = rows.filter((r) => r.open && r.chars < MIN_CHARS);
  const notOpen = rows.filter((r) => !r.open && !r.note);
  const loading = rows.filter((r) => r.loading);
  const unvisited = rows.filter((r) => r.note);
  const least = rows.filter((r) => r.open && !r.note).sort((a, b) => a.chars - b.chars).slice(0, 3).map((r) => `${r.id} ${r.chars} chữ`).join(', ');
  const oneLine = (s) => String(s || '').replace(/\s+/g, ' ');
  rep.check(list.length > 0 && unvisited.length === 0 && notOpen.length === 0, `mở được từng gian trong thế giới (${rows.length} gian loại trừ cửa/ra/knock)`, `${rows.length} gian · mở ra có ≥ ${MIN_CHARS} chữ: ${opened.length} · mở ra nhưng dưới ${MIN_CHARS} chữ: ${blank.length} · không mở được: ${notOpen.length} · không chạy kịp: ${unvisited.length}` + (unvisited.length ? ` (${unvisited.map((r) => r.id).join(', ')})` : '') + (notOpen.length ? ` · không mở được: ${notOpen.map((r) => `${r.id} «${r.name}»`).slice(0, 12).join(', ')}` : ''));
  rep.check(blank.length === 0, `không gian nào mở ra thành bảng trống (mở ra mà dưới ${MIN_CHARS} chữ — kể cả bảng chỉ còn một câu «đang sửa, mời quay lại sau»)`, blank.length ? `bảng trống: ${blank.map((r) => `${r.id} «${r.name}»: ${r.chars} chữ («${oneLine(r.text).slice(0, 60)}»)`).join(' ‖ ')}` : `${opened.length} bảng đều có ≥ ${MIN_CHARS} chữ (ít chữ nhất: ${least})`);
  rep.check(loading.length === 0, 'không gian nào treo ở màn «đang …» (sau 8 s vẫn còn biểu tượng tải hoặc dòng «đang …»)', loading.length ? `còn màn tải: ${loading.map((r) => `${r.id} («${String(r.text).replace(/\s+/g, ' ').slice(0, 50)}»)`).join(', ')}` : 'không còn màn tải');
  const c1 = await canvasStats(page);
  rep.check(!!c1 && c1.colors >= MIN_COLORS && c1.topFrac <= MAX_TOP, 'đóng các bảng rồi thế giới 3D vẫn có hình', c1 ? `${c1.colors} mức màu · màu đông nhất ${Math.round(c1.topFrac * 100)}%` : 'không đo được canvas 3D');

  // (4) tài nguyên
  const resErr = resourceErrors(net);
  const missing = srv.missingAssets();
  const probes = srv.optionalProbes();
  if (probes.length) rep.note(`thăm dò tuỳ chọn (không tính là thiếu): ${probes.length} lần 404 ${[...new Set(probes.map((p) => p.path.split('/').pop()))].slice(0, 8).join(', ')} — bản .hd.glb bản iOS xoá cố ý (ios-postbuild.mjs:19-21), game nạp nếu may (characters.js:370)`);
  rep.check(resErr.length === 0, 'không module / chunk / CSS / tệp nào tải hỏng trong suốt phiên', resErr.length ? `${resErr.length} lỗi: ${resErr.slice(0, 3).join(' ‖ ')}` : '0 lỗi tải');
  rep.check(missing.length === 0, 'mọi tệp app yêu cầu đều có trong dist-ios', missing.length ? `${missing.length} yêu cầu không có tệp: ${missing.slice(0, 3).map((m) => `${m.status} ${m.path}`).join(' ‖ ')}` : `${srv.log.filter((x) => x.status === 200).length} yêu cầu tệp, tất cả có`);
  rep.check(fresh.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', fresh.fresh ? `mới nhất: ${fresh.newestOutput}` : fresh.reason);
});
