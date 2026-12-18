// ============================================================================
//  a-07 — CHUYỂN CHỖ BẰNG MỌI ĐƯỜNG ĐỀU ĐỂ LẠI MỐC «BẮT ĐẦU CHUYẾN» TRONG NHẬT KÝ SẬP — kể cả
//         các chuyến đi NGAY SAU một chuyến khác (trong 40 s).
//
//  Ba đường chuyển chỗ của game, đi qua đúng bảng chọn «Địa điểm» như người chơi:
//    · «menu đi»      — thẻ «🐎 Đi lại» → dòng trạm xe ngựa  → travelTo  (xe ngựa)
//    · «dịch chuyển»  — thẻ «Xem bói · tâm linh» → dòng «Sảnh Trạch Nhật» (sảnh nghề ngoài thành) → teleportTo
//    · «đặt vào vị trí» — thẻ «🏡 Nhà đất» → dòng tiên phủ «Đi · miễn phí» → placeAt (cưỡi mây)
//  Kịch bản: 3 chuyến liên tiếp, mỗi chuyến bắt đầu < 10 s sau chuyến trước (trong «cửa sổ nóng» 40 s của
//  nhật ký), rồi sau khi cửa sổ nóng qua, một chuyến «đặt vào vị trí» nữa để đối chứng.
//
//  MỐC «bắt đầu chuyến» của một chuyến = một dòng MỚI trong nhật ký sập (localStorage «huyenquan:crashlog») mà:
//    (1) được ghi ĐÚNG LÚC chuyến bắt đầu: mốc thời gian của dòng (giây kể từ lúc mở trang — cùng đồng hồ với
//        Date.now() của trang) nằm trong khoảng từ lúc bấm chọn đích tới lúc người chơi được thấy đã chuyển
//        chỗ > 150 m + 2,5 s. Mốc ghi muộn (vd chỉ còn «nhảy vị trí» sau khi cửa sổ nóng đã qua) không tính;
//    (2) ghi «→ <đích>»: sau dấu «→» có tên đích như trên dòng đã bấm (hoặc ít nhất nửa số từ của tên), hoặc toạ
//        độ đích trong phạm vi 60 m chỗ người chơi tới.
//  Mỗi chuyến phải thật sự chuyển chỗ > 150 m (kiểm vị trí người chơi trước / sau) — nếu không, phép đo vô nghĩa.
//  Phép đo chỉ kết luận được khi chuyến 2 và 3 thật sự bắt đầu < 40 s sau chuyến trước (còn trong cửa sổ nóng).
//
//  Mã CHƯA sửa 13/12 (máy rảnh, 18:06, 112 s): «dịch chuyển» và «cưỡi mây tới tiên phủ» đi ngay sau một chuyến khác thì KHÔNG
//  để lại mốc nào (mốc «nhảy vị trí» của mã cũ chỉ ghi khi cửa sổ nóng đã qua) → ĐỎ đúng hai dòng (9 đạt / 2 không đạt); hai
//  chuyến đối chứng đạt: «xe ngựa» ghi mốc 360 ms sau lúc bấm, «cưỡi mây» sau khi cửa sổ nóng qua ghi mốc «nhảy vị trí
//  5526,2015 → 4918,1142» 692 ms sau lúc bấm. (Dưới tải CPU của việc khác cùng mốc ghi muộn hơn: 800…900 ms sau lúc bấm — nên
//  ngưỡng tính từ lúc THẤY người chơi đã chuyển chỗ, không tính từ lúc bấm.)
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-07-moc-bat-dau-chuyen-moi-duong.mjs
// ============================================================================
import { runCheck, newIphonePage, enterWorld, sleep, crumbs, playerWorld } from './_a-lib.mjs';

const HOT_MS = 40000;     // cửa sổ nóng của nhật ký sau một mốc (crashlog.js travelStart)
const LATE_MS = 2500;     // mốc được chậm nhất bao lâu sau khi thấy người chơi đã chuyển chỗ
const NEAR_M = 60;        // toạ độ đích ghi trong mốc cách chỗ người chơi tới không quá bao xa
const trips = [
  { path: 'menu đi (xe ngựa)', tab: 'travel', row: 'Ga Quảng Trường Huyền Thành' },
  { path: 'dịch chuyển (sảnh nghề ngoài thành)', tab: 'spirit', row: 'Sảnh Trạch Nhật' },
  { path: 'đặt vào vị trí (cưỡi mây tới tiên phủ)', tab: 'estate', row: 'Quân Thiên Phủ' },
  { path: 'đặt vào vị trí, sau khi cửa sổ nóng đã qua', tab: 'estate', row: 'U Thiên Phủ', afterHot: true },
];
const norm = (s) => String(s).normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
const words = (s) => new Set(norm(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1));
/** sau dấu «→» có phải là đích: tên của dòng đã bấm (hoặc ≥ nửa số từ của tên), hoặc toạ độ gần chỗ người chơi tới */
function namesDest(text, row, landed) {
  const after = text.split('→').slice(1).join('→');
  if (!after.trim()) return false;
  if (norm(after).includes(norm(row))) return true;
  const R = words(row); let common = 0; for (const w of R) if (words(after).has(w)) common++;
  if (R.size && common / R.size >= 0.5) return true;
  for (const m of after.matchAll(/(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)/g)) { if (Math.hypot(Number(m[1]) - landed[0], Number(m[2]) - landed[1]) <= NEAR_M) return true; }
  return false;
}
const logInfo = (page) => page.evaluate(() => { const lg = JSON.parse(localStorage.getItem('huyenquan:crashlog') || '{}'); return { t0: lg.t0 ?? null, crumbs: lg.crumbs || [] }; });
const parse = (c) => { const m = /^([\d.]+)s (.*)$/.exec(c); return m ? { t: Number(m[1]), text: m[2] } : { t: NaN, text: c }; };
/** mở bảng «Địa điểm», bấm thẻ + dòng; trả giờ trang (Date.now()) ngay trước lúc bấm dòng */
async function goByMenu(page, tab, row) {
  await page.keyboard.press('Escape').catch(() => {}); // đóng bảng sảnh nghề (nếu còn mở từ chuyến trước)
  await page.evaluate(() => { try { window.__hq.api.panel?.close?.(); } catch (e) { /* */ } window.__hq.api.openPlaces(); });
  await page.waitForSelector('button.hq-place', { timeout: 20000 });
  await page.click(`.hq-places [data-t="${tab}"]`);
  await sleep(300);
  const btn = page.locator('button.hq-place', { hasText: row }).first();
  await btn.waitFor({ timeout: 10000 });
  const tClick = await page.evaluate(() => Date.now());
  await btn.click();
  return tClick;
}
const pos = async (page) => { const p = await playerWorld(page); return [p[0], p[1], await page.evaluate(() => Date.now())]; };

await runCheck('a-07 — mọi đường chuyển chỗ đều để lại mốc «bắt đầu chuyến» trong nhật ký sập', async ({ rep, R }) => {
  const srv = await R.devServer();
  const { page, net } = await newIphonePage(R);
  await enterWorld(page, srv.base);
  await sleep(5000);
  const c0 = (await logInfo(page)).crumbs;
  if (!rep.check(Array.isArray(c0) && (await logInfo(page)).t0 > 0, `nhật ký sập đọc được (localStorage «huyenquan:crashlog», ${c0.length} dòng)`, 'không đọc được nhật ký sập (hoặc thiếu mốc thời gian t0)')) return;
  let lastStart = 0; const starts = [];
  for (const t of trips) {
    if (t.afterHot) { const wait = HOT_MS + 2000 - (Date.now() - lastStart); if (wait > 0) { rep.note(`chờ ${Math.round(wait / 1000)} s cho cửa sổ nóng của nhật ký qua…`); await sleep(wait); } }
    const before = (await logInfo(page)).crumbs, P0 = await pos(page);
    lastStart = Date.now();
    let ok = true, err = '';
    let tClick = null;
    try { tClick = await goByMenu(page, t.tab, t.row); } catch (e) { ok = false; err = String(e && e.message ? e.message : e).split('\n')[0].slice(0, 160); }
    // thấy người chơi đã chuyển chỗ > 150 m chưa
    let P1 = P0;
    for (let i = 0; i < 150 && ok && Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) <= 150; i++) { await sleep(200); P1 = await pos(page); }
    const moved = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) > 150;
    // đợi người chơi đứng yên ở nơi tới
    let Pf = P1, still = 0;
    for (let i = 0; i < 60 && still < 2; i++) { await sleep(300); const q = await pos(page); still = Math.hypot(q[0] - Pf[0], q[1] - Pf[1]) < 2 ? still + 1 : 0; Pf = q; }
    await sleep(1200); // cho dòng mốc được ghi xuống bộ nhớ
    const lg = await logInfo(page), fresh = lg.crumbs.filter((x) => !before.includes(x)).map(parse);
    const sec = (tMs) => ((tMs - lg.t0) / 1000).toFixed(1);
    const lo = (tClick - lg.t0) / 1000 - 0.5, hi = (P1[2] - lg.t0) / 1000 + LATE_MS / 1000;
    const withArrow = fresh.filter((x) => Number.isFinite(x.t) && /→/.test(x.text) && !/^nhịp/.test(x.text));
    const inTime = withArrow.filter((x) => x.t >= lo && x.t <= hi);
    const good = inTime.filter((x) => namesDest(x.text, t.row, Pf));
    const gap = starts.length ? tClick - starts[starts.length - 1] : null;
    const z0 = good.length ? Math.min(...good.map((x) => x.t)) : null;   // mốc hợp lệ gần nhất — độ trễ tính từ lúc bấm chỉ in ra để soi (ngưỡng là «≤ 2,5 s sau khi thấy đã chuyển chỗ»)
    if (ok) starts.push(tClick);
    rep.note(`«${t.path}» — thẻ «${t.tab}» dòng «${t.row}»: @${P0[0]},${P0[1]} → @${Pf[0]},${Pf[1]} (${Math.round(Math.hypot(Pf[0] - P0[0], Pf[1] - P0[1]))} m) · bấm lúc ${sec(tClick)} s · thấy đã chuyển chỗ lúc ${sec(P1[2])} s${z0 != null ? ` · mốc gần nhất cách lúc bấm ${Math.round((z0 - (tClick - lg.t0) / 1000) * 1000)} ms, cách lúc thấy đã chuyển chỗ ${Math.round((z0 - (P1[2] - lg.t0) / 1000) * 1000)} ms` : ''}${gap != null ? ` · bắt đầu ${Math.round(gap / 1000)} s sau chuyến trước` : ''} · dòng mới có «→»: ${withArrow.length ? withArrow.map((x) => `«${x.t}s ${x.text.slice(0, 70)}»`).join(' ') : 'KHÔNG CÓ'} · trong khoảng thời gian cho phép [${lo.toFixed(1)} s…${hi.toFixed(1)} s] và ghi đúng đích: ${good.length}`);
    if (!ok) { rep.fail(`«${t.path}»: không đi được qua bảng chọn «Địa điểm» — ${err}`); continue; }
    if (!rep.check(moved, `«${t.path}»: chuyến đi thật (người chơi chuyển chỗ > 150 m)`, `«${t.path}»: người chơi không chuyển chỗ (@${P0[0]},${P0[1]} → @${Pf[0]},${Pf[1]}) — phép đo vô nghĩa`)) continue;
    rep.check(good.length >= 1,
      `«${t.path}» để lại mốc «bắt đầu chuyến» trong nhật ký sập: ghi ngay khi chuyến bắt đầu (dòng lúc ${good.map((x) => x.t + ' s').join(', ')}) và ghi «→ <đích>»`,
      `«${t.path}» KHÔNG để lại mốc «bắt đầu chuyến» nào đúng lúc, đúng đích trong nhật ký sập — ${!withArrow.length ? 'không có dòng mới nào dạng «… → …» (chỉ có: ' + (fresh.filter((x) => !/^nhịp/.test(x.text)).map((x) => x.text.slice(0, 50)).join(' | ') || 'không có dòng mới') + ')' : withArrow.every((x) => x.t > hi) ? `chỉ có mốc ghi MUỘN (${withArrow.map((x) => (x.t - lo).toFixed(0) + ' s sau khi chuyến bắt đầu').join(', ')})` : withArrow.every((x) => x.t < lo) ? 'chỉ có mốc ghi TRƯỚC lúc bấm chọn đích' : 'có mốc trong khoảng thời gian nhưng sau dấu «→» không phải đích của chuyến'}`);
  }
  if (starts.length >= 3) {
    const g2 = starts[1] - starts[0], g3 = starts[2] - starts[1];
    rep.check(g2 > 0 && g2 < HOT_MS && g3 > 0 && g3 < HOT_MS, `phép đo hợp lệ: chuyến 2 và 3 thật sự bắt đầu trong cửa sổ nóng 40 s của nhật ký (${(g2 / 1000).toFixed(1)} s và ${(g3 / 1000).toFixed(1)} s sau chuyến trước)`, `phép đo không hợp lệ: chuyến 2 bắt đầu ${(g2 / 1000).toFixed(1)} s, chuyến 3 ${(g3 / 1000).toFixed(1)} s sau chuyến trước — đã ra ngoài cửa sổ nóng, không còn là «chuyến đi ngay sau một chuyến khác»`);
  } else rep.fail('không đi được đủ 3 chuyến liên tiếp — không kiểm được «chuyến ngay sau chuyến»');
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong lúc chuyển chỗ', net.pageErrors.slice(0, 3).join(' | '));
});
