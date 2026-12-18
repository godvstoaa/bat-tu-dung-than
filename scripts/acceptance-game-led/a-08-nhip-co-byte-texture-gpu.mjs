// ============================================================================
//  a-08 — MỖI NHỊP TRONG NHẬT KÝ SẬP CÓ THÊM SỐ BYTE TEXTURE GPU — và số đó là số đo thật, đổi theo bộ nhớ
//         texture thật đang giữ trên GPU.
//
//  Nhật ký sập = localStorage «huyenquan:crashlog» = { t0 (Date.now() lúc mở trang), crumbs [...] }; nhịp =
//  dòng «<giây kể từ t0>s nhịp: …»; mỗi dòng nhịp được xếp NHỊP DÀY (cách dòng nhịp trước ≤ 1,6 s — trong cửa
//  sổ 40 s sau một chuyến) hoặc NHỊP THƯA (cách ≥ 3,5 s) theo đúng khoảng cách ghi trong nhật ký, không theo chữ
//  của mốc chuyến.
//  Kịch bản (iPhone giả lập, bản dev của chính cây đang kiểm): vào game, đứng yên 26 s (nhịp thưa) → một chuyến
//  xe ngựa đi Anh Hoa Lý rồi về Sơn Môn (nhịp dày ~80 dòng) → đứng thêm 20 s (nhịp thưa) → đọc lại nhật ký.
//  Đối chứng độc lập: byte texture còn sống trên GPU, đếm bằng móc WebGL2 thật (móc GL gắn trước mọi script của
//  trang), lấy mẫu mỗi 0,25 s cùng đồng hồ với nhật ký.
//  Một dòng nhịp «có số byte texture GPU» khi trong dòng có một số kèm đơn vị byte (B / byte / KB / MB / GB…)
//  và quanh số đó có chữ chỉ bộ nhớ đồ hoạ (GPU / VRAM…) cùng chữ chỉ texture (texture / tex / kết cấu / ảnh).
//  «BYTE TEXTURE GPU» GỒM GÌ — nói rõ để bản báo số hợp lý không rớt oan: byte của mọi texture WebGL còn sống,
//  gồm texture NỘI DUNG (ảnh, atlas, bản đồ độ cao, texture nén theo byte thật các mức) và ĐÍCH KẾT XUẤT (bản đồ bóng
//  đổ, đích hậu kỳ). Số của game phải khớp MỘT trong hai cách tính — (T) tổng cả đích kết xuất, hoặc (N) chỉ texture
//  nội dung — ở ≥ 90 % dòng, và phải nhất quán (cùng một cách tính cho mọi dòng; số nào khớp thì dùng cách ấy).
//  Dò 13/12 trên mã cũ: đích kết xuất chiếm 43,7 MB trong 148,7 MB texture GPU ở phố (29 %) — hai cách tính khác nhau
//  đủ để phải nói rõ.
//  Số đó còn phải là SỐ ĐO THẬT:
//    · đúng cỡ với số đo độc lập đúng lúc đó (trong 0,7…1,3 lần, ± 8 MB) ở ≥ 90 % dòng;
//    · ĐỔI THEO bộ nhớ texture thật: qua các dòng nhịp, chuỗi số ghi đi cùng chiều với chuỗi đo (tương quan ≥ 0,7)
//      và tổng biên độ đổi của chuỗi ghi bằng 0,5–2 lần tổng biên độ đổi của chuỗi đo — một số cứng (ghi mãi một
//      giá trị, hoặc chỉ đo một lần lúc mở game) thì rớt dù «đúng cỡ».
//  Phép đối chiếu chỉ kết luận được khi giữa các dòng nhịp bộ nhớ texture thật đổi ≥ 20 MB; không đủ thì KHÔNG ĐẠT
//  (không chỉ in ghi chú).
//
//  Mã CHƯA sửa 13/12 (máy rảnh, 18:18, 108 s): 44/44 dòng nhịp (36 dày, 8 thưa) KHÔNG có số byte texture GPU — dòng nhịp
//  chỉ có «hình … · texture … · shader …» (SỐ LƯỢNG texture, không có byte) → ĐỎ đúng (3 đạt / 3 không đạt).
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-08-nhip-co-byte-texture-gpu.mjs
// ============================================================================
import { runCheck, newIphonePage, enterWorld, sleep, playerWorld, GL_HOOK_SRC, MB } from './_a-lib.mjs';

const SERIES_SRC = `(() => { setInterval(() => { try { if (!window.__hqAccGlSum) return; const g = window.__hqAccGlSum(); (window.__hqAccGlSeries = window.__hqAccGlSeries || []).push([Date.now(), g.tex, g.rt ?? 0]); if (window.__hqAccGlSeries.length > 2400) window.__hqAccGlSeries.shift(); } catch (e) { /* */ } }, 250); })();`;
const MIN_DENSE = 12, MIN_SPARSE = 3;   // cần ít bao nhiêu dòng nhịp dày / thưa
const LO = 0.7, HI = 1.3, ABS = 8 * MB;  // số ghi / số đo độc lập phải ở trong khoảng này (± 8 MB)
// «BYTE TEXTURE GPU» GỒM GÌ: TỔNG byte của mọi texture WebGL còn sống = texture NỘI DUNG (ảnh, atlas, bản đồ độ cao…)
// + ĐÍCH KẾT XUẤT (bản đồ bóng đổ, đích hậu kỳ). Số của game phải khớp MỘT trong hai cách tính, và phải nhất quán:
// (T) tổng cả đích kết xuất, hoặc (N) chỉ texture nội dung — ≥ 90 % dòng khớp theo cùng một cách.
const OK_FRAC = 0.9;                     // …ở ít bao nhiêu phần trăm dòng
const MIN_CORR = 0.7, TV_LO = 0.5, TV_HI = 2, MIN_RANGE = 20 * MB;

function toBytes(num, unit) {
  let s = String(num).replace(/[\u00a0 ]/g, '');
  const U = String(unit).toUpperCase(), mult = /GI|GB/.test(U) ? 1e9 : /MI|MB/.test(U) ? 1e6 : /KI|KB/.test(U) ? 1e3 : 1;
  const dots = (s.match(/\./g) || []).length, commas = (s.match(/,/g) || []).length;
  if (dots && commas) { if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); } // có cả hai dấu: dấu đứng sau là thập phân
  else if (dots + commas > 1) s = s.replace(/[.,]/g, ''); // nhiều dấu giống nhau: ngăn hàng nghìn
  else if (dots || commas) { const sep = dots ? '.' : ','; const dec = s.slice(s.lastIndexOf(sep) + 1); if (!(dec.length === 3 && mult === 1)) s = s.replace(sep, '.'); else s = s.replace(sep, ''); } // một dấu: 3 chữ số + đơn vị B → ngăn hàng nghìn, còn lại thập phân
  return Number(s) * mult;
}
/** danh sách số kèm đơn vị byte trong dòng mà quanh đó có chữ chỉ bộ nhớ đồ hoạ VÀ chữ chỉ texture */
function gpuBytesAll(text) {
  const re = /(\d(?:[\d.,\u00a0 ]*\d)?)\s*(bytes?|KiB|MiB|GiB|KB|MB|GB|B)\b/gi;
  const out = []; let m;
  while ((m = re.exec(text))) {
    const ctx = text.slice(Math.max(0, m.index - 44), m.index) + '¦' + text.slice(re.lastIndex, re.lastIndex + 16);
    if (/(GPU|VRAM|bộ nhớ đồ hoạ|bộ nhớ đồ họa)/i.test(ctx) && /(tex|kết cấu|texture|ảnh)/i.test(ctx)) out.push(toBytes(m[1], m[2]));
  }
  return out;
}
const firstGpuBytes = (text) => { const a = gpuBytesAll(text); return a.length ? a[0] : null; };
const pearson = (xs, ys) => { const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; } return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : NaN; };
const tv = (xs) => { let s = 0; for (let i = 1; i < xs.length; i++) s += Math.abs(xs[i] - xs[i - 1]); return s; };

await runCheck('a-08 — mỗi nhịp trong nhật ký sập có số byte texture GPU, và số đó là số đo thật', async ({ rep, R }) => {
  const srv = await R.devServer();
  const { page, net } = await newIphonePage(R, { initScripts: [GL_HOOK_SRC, SERIES_SRC] });
  await enterWorld(page, srv.base);
  await sleep(26000);                                   // nhịp thưa (mỗi 5 s)
  const base = await playerWorld(page);
  for (const [x, z, wait] of [[-1679, -81, 14000], [base[0], base[1], 22000]]) { // một chuyến đi và về — nhịp dày (mỗi giây)
    await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'đo nhịp'), [x, z]);
    await sleep(wait);
  }
  const lg = await page.evaluate(() => { const lg = JSON.parse(localStorage.getItem('huyenquan:crashlog') || '{}'); return { t0: lg.t0 ?? null, crumbs: lg.crumbs || [], series: window.__hqAccGlSeries || [] }; });
  const beats = lg.crumbs.map((c) => { const m = /^([\d.]+)s (.*)$/.exec(c); return m ? { t: Number(m[1]), text: m[2] } : null; }).filter((x) => x && /^nhịp[: ]/.test(x.text)).sort((a, b) => a.t - b.t);
  // xếp dày / thưa theo khoảng cách với dòng nhịp trước
  for (let i = 0; i < beats.length; i++) beats[i].kind = i === 0 ? 'thưa' : beats[i].t - beats[i - 1].t <= 1.6 ? 'dày' : beats[i].t - beats[i - 1].t >= 3.5 ? 'thưa' : beats[i - 1].kind;
  const dense = beats.filter((b) => b.kind === 'dày'), sparse = beats.filter((b) => b.kind === 'thưa');
  rep.note(`nhật ký: t0 = ${lg.t0} · ${lg.crumbs.length} dòng · nhịp dày ${dense.length} dòng, nhịp thưa ${sparse.length} dòng · mẫu đối chứng ${lg.series.length}`);
  rep.note(`  vd nhịp dày: «${(dense.slice(-1)[0] || {}).text?.slice(0, 190) || '(không có)'}»`);
  rep.note(`  vd nhịp thưa: «${(sparse.slice(-1)[0] || {}).text?.slice(0, 190) || '(không có)'}»`);
  rep.check(dense.length >= MIN_DENSE && sparse.length >= MIN_SPARSE, `đọc được đủ dòng nhịp để kết luận (${dense.length} dòng nhịp dày ≥ ${MIN_DENSE}, ${sparse.length} dòng nhịp thưa ≥ ${MIN_SPARSE})`, `không đủ dòng nhịp: ${dense.length} dày, ${sparse.length} thưa — không kết luận được`);

  // ── (1) sự có mặt ──
  const missing = beats.filter((b) => firstGpuBytes(b.text) == null), zero = beats.filter((b) => { const v = gpuBytesAll(b.text); return v.length > 0 && v.every((x) => x === 0); });
  rep.check(beats.length > 0 && missing.length === 0, `MỖI dòng nhịp (${beats.length} dòng) đều có số byte texture GPU kèm đơn vị, chữ chỉ bộ nhớ đồ hoạ và chữ chỉ texture`, `${missing.length}/${beats.length} dòng nhịp KHÔNG có số byte texture GPU, vd: ${missing.slice(0, 2).map((b) => `«${b.text.slice(0, 150)}»`).join(' ')}`);
  rep.check(zero.length === 0, 'số byte texture GPU trong nhịp không bao giờ là 0', `${zero.length} dòng nhịp ghi 0 byte`);

  // ── (2)(3) là số đo thật: đối chiếu với móc WebGL2 (theo hai cách tính «texture GPU»: tổng / chỉ nội dung) ──
  const rows = [];
  for (const b of beats) {
    const vals = gpuBytesAll(b.text); if (!vals.length) continue;
    const at = lg.t0 + b.t * 1000;
    let best = null, bd = Infinity; for (const [t, v, rt] of lg.series) { const d = Math.abs(t - at); if (d < bd) { bd = d; best = [v, v - rt]; } }
    if (bd <= 1000 && best && best[0] > 0) rows.push({ b, logged: vals, ref: best[0], refC: best[1] });
  }
  const inBand = (v, ref) => v >= ref * LO - ABS && v <= ref * HI + ABS;                 // (v − ref) trong khoảng cho phép
  const okT = rows.filter((r) => r.logged.some((v) => inBand(v, r.ref))).length;            // khớp cách (T): tổng mọi texture
  const okN = rows.filter((r) => r.logged.some((v) => inBand(v, r.refC))).length;           // khớp cách (N): chỉ texture nội dung
  const refKey = okN > okT ? 'refC' : 'ref', refName = refKey === 'refC' ? 'chỉ texture nội dung' : 'tổng mọi texture (nội dung + đích kết xuất)';
  const off = rows.filter((r) => !r.logged.some((v) => inBand(v, r[refKey]))), good = Math.max(okT, okN);
  rep.check(rows.length >= 10 && off.length <= Math.floor(rows.length * (1 - OK_FRAC)), `số byte ghi trong nhịp đúng cỡ với byte texture GPU thật còn sống ở đúng lúc đó (${good}/${rows.length} dòng ở trong ${LO}…${HI} lần số đo độc lập ± ${ABS / MB} MB, tính theo «${refName}»; tính theo tổng mọi texture thì ${okT} dòng khớp, chỉ texture nội dung thì ${okN} dòng; cho phép ≥ ${OK_FRAC * 100} % theo MỘT cách tính)`, !rows.length ? 'không có dòng nhịp nào mang số byte texture GPU để đối chiếu với số đo độc lập (0 dòng — xem dòng trên)' : `${off.length}/${rows.length} dòng nhịp có số byte texture GPU mà lệch quá cỡ so với byte texture GPU đo bằng móc WebGL2 — tính theo tổng mọi texture thì ${okT} dòng khớp, chỉ texture nội dung thì ${okN} dòng${rows.length < 10 ? ` — chỉ đối chiếu được ${rows.length} dòng (quá ít)` : ''}${off.length ? `; vd: ${off.slice(0, 3).map((r) => `ghi ${r.logged.join('/')} B, đo tổng ${Math.round(r.ref)} B / nội dung ${Math.round(r.refC)} B lúc ${r.b.t}s`).join('; ')}` : ''}`);
  // chuỗi: mỗi dòng lấy số ghi gần số đo nhất (theo cách tính khớp nhiều hơn)
  const xs = rows.map((r) => r[refKey]), ys = rows.map((r) => r.logged.reduce((a, v) => (Math.abs(v - r[refKey]) < Math.abs(a - r[refKey]) ? v : a), r.logged[0]));
  const range = rows.length ? Math.max(...xs) - Math.min(...xs) : 0, corr = xs.length >= 10 ? pearson(xs, ys) : NaN, tvr = rows.length >= 10 ? tv(ys) / tv(xs) : NaN;
  rep.note(rows.length ? `  đối chứng: byte texture thật qua các dòng nhịp: thấp nhất ${(Math.min(...xs) / MB).toFixed(1)} MB, cao nhất ${(Math.max(...xs) / MB).toFixed(1)} MB (đổi ${(range / MB).toFixed(1)} MB) · chuỗi ghi: tương quan ${isNaN(corr) ? 'không tính được (chuỗi không đổi)' : corr.toFixed(2)}, tổng biên độ đổi ghi/đo ${isNaN(tvr) ? '?' : tvr.toFixed(2)} lần` : '  đối chứng: chưa có dòng nhịp nào có cả số ghi lẫn mẫu đo để đối chiếu');
  const valid = rows.length >= 10 && range >= MIN_RANGE;
  rep.check(valid, `phép đối chiếu có nghĩa: giữa các dòng nhịp bộ nhớ texture thật đổi ≥ ${MIN_RANGE / MB} MB (đổi ${(range / MB).toFixed(1)} MB qua ${rows.length} dòng)`, `không đối chiếu được: chỉ có ${rows.length} dòng nhịp có mẫu đối chứng, bộ nhớ texture thật đổi ${(range / MB).toFixed(1)} MB (cần ≥ ${MIN_RANGE / MB} MB)${rows.length ? ' — không kết luận được số ghi có phải số đo thật không' : ' — không có dòng nào mang số để đối chiếu (vì không dòng nhịp nào có số byte texture GPU, xem dòng trên)'}`);
  if (valid) {
    rep.check(!isNaN(corr) && corr >= MIN_CORR, `số byte ghi trong nhịp ĐỔI THEO bộ nhớ texture thật (tương quan ${corr.toFixed(2)} ≥ ${MIN_CORR})`, `số byte ghi trong nhịp không đổi theo bộ nhớ texture thật: tương quan ${isNaN(corr) ? 'không tính được (số ghi không đổi dù bộ nhớ thật đổi)' : corr.toFixed(2)} — số ghi là số cứng / không phải số đo bộ nhớ texture`);
    rep.check(tvr >= TV_LO && tvr <= TV_HI, `tổng biên độ đổi của chuỗi ghi bằng ${tvr.toFixed(2)} lần của chuỗi đo (cho phép ${TV_LO}–${TV_HI})`, `tổng biên độ đổi của chuỗi ghi bằng ${tvr.toFixed(2)} lần của chuỗi đo (cho phép ${TV_LO}–${TV_HI}) — chuỗi ghi không phản ánh mức đổi của bộ nhớ texture thật`);
  }
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt', net.pageErrors.slice(0, 3).join(' | '));
});
