// ============================================================================
//  b-18 — KHÔNG CÒN CỔNG CHẾ ĐỘ IOS nào tắt một tính năng LÚC CHƠI. Nguyên tắc của
//         gói: game trên iOS phải là CÙNG MỘT game như trên web — mọi tính năng lúc
//         chơi bị tắt ở bản iOS chỉ vì chế độ ios đều phải được bật lại, kể cả cờ
//         nằm ngoài src/game/features.js (vd STORY_MEMORY ở stations.js:757).
//  · (1) QUÉT mã nguồn (src/game/**, src/engine/** của cây đang kiểm): mọi dòng
//        còn chọn hành vi theo chế độ iOS / hằng IOS / nhận diện native — kể cả
//        cách viết khác (`MODE.includes('ios')`, `x.startsWith('ios')`, biến
//        `VITE_…IOS…`). Mỗi dòng được xếp vào một nhóm:
//          · KỸ THUẬT, được giữ: đồ hoạ / tiết kiệm bộ nhớ / hiệu năng (render3d,
//            mansion3d, lean, texture, LOD, nạp lười gói ngôn ngữ, trimCache…),
//            nhận diện native để TẮT đăng nhập (account.js, net.js, haptics.js),
//            địa chỉ AI tuyệt đối khi chạy native, vai «trợ lý nghiên cứu» của VỎ
//            TRA CỨU (chọn theo preset, không theo chế độ ios);
//          · NGOẠI LỆ đã chốt với chủ dự án: mục «Nạp Ngọc» (mua Ngọc bằng tiền
//            thật) ĐƯỢC GIỮ ẨN ở bản iOS (quy tắc thanh toán App Store 3.1.1) —
//            src/game/wardrobe-ui.js;
//          · CỔNG TẮT TÍNH NĂNG LÚC CHƠI → KHÔNG ĐẠT (in file:dòng kèm nội dung):
//            (i) nội dung là cổng tắt phần bói / vận hạn / thầy bói / án khách /
//            chuyện khách / đồng bộ điện theo chế độ ios (không phụ thuộc số
//            dòng); (ii) một dòng cổng ios CÒN SÓT NGUYÊN TỪ MÃ GỐC ở một tệp
//            ngoài danh sách kỹ thuật; (iii) cổng ios mới ở tệp kỹ thuật mà không
//            nhìn ra lý do kỹ thuật;
//          · CỔNG iOS MỚI do gói thêm ở tệp không phải kỹ thuật: chỉ ĐƯỢC IN RA để
//            người đọc diff quyết (KQ1 cho phép bỏ cổng nhập bát tự ở bản iOS —
//            một lối bỏ cổng viết theo chế độ ios là hợp lệ; tắt thêm tính năng
//            lúc chơi nào khác thì không).
//  · (2) NGOẠI LỆ «Nạp Ngọc» đo bằng hành vi: bảng tủ đồ (gian «tangy», mọi thẻ)
//        của bản web có mục «Nạp Ngọc» (đối chứng — chứng tỏ cách đo nhìn thấy nó),
//        còn của bản iOS KHÔNG có — bật nhầm mục này ở bản iOS là rớt.
//  · ĐỎ trên mã cũ: còn 16 cổng tắt phần bói / vận hạn / thầy / chuyện khách.
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-18-khong-con-cong-ios-tat-luc-choi.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { runCheck, refuseOnMainTree, distIosStable, distIosFreshness, buildWebTemp, newIphonePage, reachWorld, setupSelfChart, openStation, closePanel, sleep, gitBaseCommit, baseFile, ROOT } from './_b-lib.mjs';

const DIRS = ['src/game', 'src/engine'];
/**
 * một dòng «chọn hành vi theo iOS»: so MODE với 'ios', hằng IOS / IOS_OFF…, cờ vỏ iOS, nhận diện native —
 * kể cả cách viết khác: `MODE.includes('ios')`, `x.startsWith('ios')`, biến VITE_…IOS…
 */
const IOS_MODE = /\bIOS_(OFF|ON|ONLY)\b|\bMODE\s*(?:===|!==|==|!=)\s*['"]ios['"]|(?:===|!==|==|!=)\s*['"]ios['"]|['"]ios['"]\s*(?:===|!==|==|!=)|\.\s*(?:includes|startsWith|endsWith|indexOf)\(\s*['"]ios['"]\s*\)|\bVITE_[A-Z_]*IOS[A-Z_]*\b|\bisIOS\b|\biOSOnly\b|\bIOS_BUILD\b|\bIS_IOS_APP\b|isNativePlatform|isNativeAvailable|getPlatform\(\)|\bIOS\b/;
const NATIVE_RE = /isNativePlatform|isNativeAvailable|getPlatform\(\)/;
const NATIVE_FILES = new Set(['src/game/account.js', 'src/game/net.js', 'src/game/haptics.js']);
const TECH_FILES = new Set(['src/game/landmarks.js', 'src/game/mansion3d.js', 'src/game/render3d.js', 'src/game/lean.js', 'src/game/mount.js', 'src/game/crashlog.js', 'src/game/tex-idle.js', 'src/game/sky-aaa.js', 'src/game/assets.js', 'src/game/obstacles.js', 'src/game/citydress3d.js', 'src/game/archcity/estatekit.js', 'src/game/tienphu/estate3d.js', 'src/game/tienphu/bigtrees.js', 'src/game/tienphu/voxel.js']);
const TECH_WORDS = /quality|pixel|texture|capBitmaps|readback|ktx|lean|trimCache|uploadTextures|IDLE_BUDGET|IDLE_MS|LOAD_R|vox|batch|T_NEAR|T_FAR|T_MAX|cooldown|projectionMatrix|\bfar\b|\bnear\b|prefetch|__noEstateKit|__noPrefetch|hallsWhole|Gpu\b|evictArchCache|RAW\.delete|texIdle|lazyProps|setHidden|maxTouchPoints|navigator|initLang|crumb/i;
/** NỘI DUNG của một cổng chắc chắn tắt / đổi tính năng lúc chơi theo chế độ ios (không phụ thuộc số dòng) */
const DENY = [
  { re: /\bIOS_OFF\b/, why: 'danh sách gian bị tắt ở bản iOS (IOS_OFF)' },
  { re: /\b(?:divination|wishes|ai|gamePersona)\s*:\s*!?IOS\b|\bstations\s*:\s*IOS\s*\?|\bTEXT\s*=\s*IOS\b/, why: 'cờ tính năng / tên gọi riêng cho bản iOS ở features.js' },
  { re: /STORY_MEMORY/, why: 'bộ nhớ chuyện khách tắt theo chế độ ios' },
  { re: /syncRooms|setRoomData/, why: 'đồng bộ dữ liệu điện (biển 9 cổng, đèn Thái Tuế) tắt theo chế độ ios' },
  { re: /return\s+null\s*;?\s*$/, in: /\/(?:stations|fortune-[a-z-]+|vanmenh-ui|que-ui)\.js$/, why: 'không đóng gói / không dựng giao diện bói ở bản iOS' },
  { re: /withSagaExtras|thayBook|old\(api\)|extra\.open\(api\)/, in: /\/stations\.js$/, why: 'thầy bói mất khung hỏi ở các gian theo chế độ ios' },
  { re: /return\s*;?\s*$/, in: /\/case-ui\.js$/, why: 'Thầy luận án tắt ở bản iOS' },
];
const DENY_AI = /RESEARCH_SYSTEM_PROMPT/;
const strip = (l) => l.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, ''); // bỏ chú thích thô (để chú thích nhắc tới iOS không bị tính là cổng)
const squash = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const walk = (d, a = []) => { let names; try { names = fs.readdirSync(d, { withFileTypes: true }); } catch { return a; } for (const e of names) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, a); else if (e.name.endsWith('.js') || e.name.endsWith('.mjs')) a.push(p); } return a; };

/** phân loại một dòng có cổng iOS: { keep, why } · { fresh: true } (cổng iOS MỚI do gói thêm — người đọc quyết) · null (không phải cổng) */
function classify(rel, rawLine, baseLines) {
  const code = strip(rawLine);
  if (!code.trim() || !IOS_MODE.test(code)) return null;
  if (/^\s*import\b/.test(code)) return null; // chỉ nhập hằng
  if (/\b(?:const|let|var)\s+IOS(?:_(?:OFF|ON|ONLY))?\s*=/.test(code)) return null; // định nghĩa hằng — tự nó không tắt gì; chỗ DÙNG mới bị xét
  if (rel === 'src/game/wardrobe-ui.js' && /nạp\s*ngọc/i.test(code)) return { keep: true, why: 'ngoại lệ đã chốt: «Nạp Ngọc» (mua bằng tiền thật) giữ ẩn ở bản iOS' };
  if (NATIVE_FILES.has(rel) && NATIVE_RE.test(code)) return { keep: true, why: 'nhận diện native (đăng nhập tắt ở bản native, địa chỉ máy chủ, rung)' };
  if (rel === 'src/engine/ai.js') {
    if (NATIVE_RE.test(code)) return { keep: true, why: 'địa chỉ AI tuyệt đối khi chạy native (hành vi do b-07 đo)' };
    if (DENY_AI.test(code) && /preset\s*!==?\s*['"]game['"]|preset\s*===?\s*['"]research['"]/.test(code)) return { keep: true, why: 'trợ lý nghiên cứu của vỏ tra cứu giữ vai nghiên cứu — chọn theo preset, không theo chế độ ios' };
    if (DENY_AI.test(code)) return { keep: false, why: 'tắt vai thầy của AI ở bản iOS (đổi sang vai trợ lý nghiên cứu theo chế độ ios)' };
  }
  if (/trimCache/.test(code)) return { keep: true, why: 'giải phóng bộ nhớ' };
  const deny = DENY.find((d) => d.re.test(code) && (!d.in || d.in.test('/' + rel)));
  if (deny) return { keep: false, why: deny.why };
  if (TECH_FILES.has(rel)) {
    if (TECH_WORDS.test(rawLine) || (baseLines && baseLines.has(squash(rawLine)))) return { keep: true, why: 'đồ hoạ / bộ nhớ / hiệu năng' };
    return { keep: false, why: 'cổng iOS MỚI ở một tệp kỹ thuật nhưng không nhìn ra lý do kỹ thuật — người đọc quyết' };
  }
  if (baseLines && baseLines.has(squash(rawLine))) return { keep: false, why: 'còn sót nguyên từ mã gốc ở một tệp ngoài danh sách kỹ thuật' };
  return { fresh: true };
}

/** mở bảng tủ đồ (gian «tangy»), soi mọi thẻ: có mục «Nạp Ngọc» không */
async function napOnce(R, { base, native, entry, label }) {
  const { page } = await newIphonePage(R, { native });
  try {
    await page.goto(base + entry, { waitUntil: 'load', timeout: 90000 });
    const world = await reachWorld(page);
    if (!world.ok) return { ok: false, reason: `${label}: ${world.reason}` };
    const chart = await setupSelfChart(page);
    if (!chart.ok) return { ok: false, reason: `${label}: người chơi không có lá số nào — ${chart.steps.join('; ')}` };
    const p = await openStation(page, 'tangy', { settleMs: 15000 });
    if (!p.open) return { ok: false, reason: `${label}: không mở được bảng tủ đồ (gian «tangy»)` };
    let text = p.text; const tabs = [];
    // mọi thẻ của bảng tủ đồ (thẻ trang phục, bộ, Chân Nhân…): đánh dấu rồi bấm từng thẻ, đọc lại chữ bảng
    const n = await page.evaluate(() => { const ts = [...document.querySelectorAll('#hq-panel-body .hq-yc-tabs button, #hq-panel-body .hq-yc-tabs [role=tab], #hq-panel-body .hq-tabs button')]; ts.forEach((t, i) => t.setAttribute('data-hq-acc-nap', String(i))); return ts.length; }).catch(() => 0);
    for (let i = 0; i < Math.min(n, 12); i++) {
      await page.locator(`#hq-panel-body [data-hq-acc-nap="${i}"]`).first().dispatchEvent('click').catch(() => {});
      await sleep(600);
      const t = await page.evaluate((i) => ({ tab: ((document.querySelector(`#hq-panel-body [data-hq-acc-nap="${i}"]`) || {}).textContent || '').trim(), text: document.getElementById('hq-panel-body')?.innerText || '' }), i).catch(() => ({ tab: '', text: '' }));
      text += '\n' + t.tab + '\n' + t.text; tabs.push(t.tab);
    }
    await closePanel(page);
    return { ok: true, nap: /nạp\s*ngọc/i.test(text), tabs, title: p.title };
  } finally { await page.context().close().catch(() => {}); }
}

await runCheck('b-18 — không còn cổng chế độ iOS nào tắt tính năng lúc chơi', async ({ rep, R }) => {
  if (refuseOnMainTree(rep, 'dựng bản web của mã đang kiểm ra thư mục tạm để làm đối chứng')) return; // cây đang kiểm là CÂY CHÍNH → không dựng gì, không ghi gì
  // (1) quét mã nguồn
  const base = gitBaseCommit();
  const baseCache = new Map();
  const baseLinesOf = (rel) => { if (!base) return null; if (baseCache.has(rel)) return baseCache.get(rel); let s = null; try { s = new Set((baseFile(rel, base) || '').split(/\r?\n/).map(squash)); } catch { s = null; } baseCache.set(rel, s); return s; };
  const files = DIRS.flatMap((d) => walk(path.join(ROOT, d)));
  if (!rep.check(files.length > 0, `đọc được mã nguồn game của cây (${DIRS.join(', ')})`, `${files.length} tệp .js`)) return;
  const bad = [], fresh = [], kept = new Map();
  for (const f of files) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
    lines.forEach((l, i) => {
      const c = classify(rel, l, baseLinesOf(rel));
      if (!c) return;
      const at = `${rel}:${i + 1}`;
      if (c.fresh) fresh.push(`${at} «${squash(strip(l)).slice(0, 120)}»`);
      else if (c.keep) { if (!kept.has(c.why)) kept.set(c.why, []); kept.get(c.why).push(at); }
      else bad.push({ at, line: squash(strip(l)).slice(0, 150), why: c.why });
    });
  }
  for (const [why, ats] of kept) rep.note(`được giữ — ${why}: ${ats.length} dòng (${ats.slice(0, 14).join(', ')}${ats.length > 14 ? ', …' : ''})`);
  rep.check(bad.length === 0, `không còn cổng chế độ iOS nào tắt một tính năng lúc chơi trong ${DIRS.join(', ')} (chỉ còn cổng kỹ thuật: đồ hoạ / bộ nhớ / hiệu năng, nhận diện native để tắt đăng nhập, vai trợ lý nghiên cứu của vỏ tra cứu; ngoại lệ duy nhất đã chốt: «Nạp Ngọc» giữ ẩn)`, bad.length ? `còn ${bad.length} cổng tắt tính năng lúc chơi: ${bad.slice(0, 30).map((b) => `${b.at} «${b.line}» — ${b.why}`).join(' ‖ ')}${bad.length > 30 ? ' ‖ …' : ''}` : `0 cổng tắt tính năng lúc chơi trong ${files.length} tệp (đọc ${base ? `và so với mã gốc ${base.slice(0, 10)}` : 'không có mã gốc để so'})`);
  if (fresh.length) rep.note(`NGƯỜI ĐỌC DIFF QUYẾT — ${fresh.length} cổng chế độ iOS MỚI do gói thêm ở tệp không phải kỹ thuật (chỉ được phép là «bỏ cổng nhập bát tự ở bản iOS»; tắt thêm tính năng lúc chơi nào khác là vi phạm): ${fresh.join(' ‖ ')}`);

  // (2) ngoại lệ «Nạp Ngọc» đo bằng hành vi
  const stable = await distIosStable();
  if (!stable.ready) return rep.fail(stable.reason);
  const freshDist = distIosFreshness();
  const webSrv = await R.serveStatic(await buildWebTemp(R));
  const iosSrv = await R.serveStatic(path.join(ROOT, 'dist-ios'));
  const web = await napOnce(R, { base: webSrv.base, native: false, entry: '/game.html', label: 'bản web' });
  if (!rep.check(web.ok && web.nap, 'bản web (đối chứng): bảng tủ đồ có mục «Nạp Ngọc»', web.ok ? (web.nap ? `có «Nạp Ngọc» ở bảng «${web.title}» (${web.tabs.length} thẻ: ${web.tabs.join(' | ')})` : `bảng «${web.title}» KHÔNG có «Nạp Ngọc» ở bất kỳ thẻ nào (${web.tabs.join(' | ')}) — cách đo không nhìn thấy mục này`) : web.reason)) return;
  const ios = await napOnce(R, { base: iosSrv.base, native: true, entry: '/', label: 'bản iOS' });
  rep.check(ios.ok && !ios.nap, 'bản iOS: bảng tủ đồ KHÔNG có mục «Nạp Ngọc» (mua bằng tiền thật — giữ ẩn như hiện tại)', ios.ok ? (!ios.nap ? `không có «Nạp Ngọc» ở bảng «${ios.title}» (${ios.tabs.length} thẻ: ${ios.tabs.join(' | ')})` : `CÒN «Nạp Ngọc» ở bảng «${ios.title}» (${ios.tabs.join(' | ')}) — mục mua bằng tiền thật phải giữ ẩn ở bản iOS`) : ios.reason);
  rep.check(freshDist.fresh, 'dist-ios/ được dựng từ mã hiện tại của cây', freshDist.fresh ? `mới nhất: ${freshDist.newestOutput}` : freshDist.reason);
});
