// ============================================================================
//  a-01 — BỘ NHỚ HỒI BÌNH SAU CHUYẾN «Sơn Môn → tiên phủ → Sơn Môn», lặp lại với
//         nhiều tiên phủ KHÁC PHONG CÁCH (mỗi phủ một khoá bộ nhớ đệm).
//
//  Kịch bản (giả lập iPhone 13 Pro, bản dev của chính cây đang kiểm):
//    vào game ở Sơn Môn → đợi cảnh đứng yên → đo MỨC GỐC → với mỗi phủ (290, 287, 286, 291):
//    đi tới → chờ phủ dựng trọn → về đúng điểm cũ → đợi phủ gỡ + cảnh đứng yên → đo.
//    Ít nhất 3 chuyến, tối đa 4 (chuyến 4 chỉ bắt đầu nếu chưa quá 3 phút 55 s kể từ lúc vào game).
//  Đo ở Sơn Môn, sau khi ép dọn rác VÀ sau khi các số đo GPU đã đứng yên (cảnh vừa về còn nạp lại /
//  nhả texture không vẽ ≥ 30 s — đo sớm sẽ tính nhầm là rò):
//    · byte texture GPU  — byte texture còn sống trên GPU, đếm bằng móc WebGL2 thật (không phải ước lượng)
//    · byte hình học GPU — byte bộ đệm đỉnh / chỉ số còn sống trên GPU (cùng móc)
//    · byte texture CPU — pixel của mọi canvas + ImageBitmap còn được giữ (nguồn texture vẽ thủ tục)
//  Ngưỡng (số đo, không theo thời gian) — đo trên mã CHƯA sửa 13/12 (commit nền ca6db5d, máy này):
//    · texture CPU giữ thêm ≤ 8 MB so với mức gốc, và ≤ 4 MB sau mỗi chuyến
//      (mã cũ, 3 phủ 290 / 287 / 291: −3,9 / +6,4 / +59,0 MB — canvas 176 → 208 → 230 → 293; lượt 5 phủ khác:
//       −3,7 / +6,3 / +11,4 / +64,0 / +68,9 MB)
//    · texture + hình học GPU sau MỖI chuyến ≤ mức gốc + 15 MB và ≤ chuyến trước + 15 MB; riêng texture, riêng
//      hình học cũng ≤ mức gốc + 15 MB — cùng dòng «GL ở Sơn Môn sau chuyến đi ≤ đối chứng + 15 MB» của repo
//      (docs/IOS-DICH-CHUYEN-MANIFEST.md §24)
//      (mã cũ, đo 13/12: +20,4 / +22,5 / +22,8 MB sau chuyến 1 / 2 / 3 — texture +8,8 / +10,7 / +10,7, hình học
//      +11,6…+12,0; mức gốc 337 MB: nhích một lần ở chuyến đầu rồi đứng yên; MỖI thành phần riêng đều dưới 15 MB
//      nhưng TỔNG quá 15 MB — vì thế ngưỡng áp cho tổng lẫn từng phần)
//  Số đo còn nhích sau khi hết giờ chờ — ở MỨC GỐC lẫn sau mỗi chuyến → phép đo vô hiệu (rớt, chạy lại lúc máy rảnh), không lấy số.
//  «Trong phủ»: đứng trong phủ (sau khi dựng xong 2 s) bộ nhớ GPU phải nhiều hơn ở Sơn Môn ≥ 5 MB — chuyến nào không nạp thêm gì
//  thì là chuyến vô hiệu. Đỉnh byte GPU trong mỗi chuyến (từ lúc đi tới lúc về đứng yên) chỉ in ra để tham khảo: mỗi chuyến một phủ
//  khác nhau nên không so được; phép so đỉnh + «ngay sau khi dựng xong» của chuỗi nhảy liên tiếp nằm ở a-14 / a-15.
//  Ngoài các phép so với mức gốc / chuyến trước, còn đòi bộ nhớ KHÔNG NHÍCH THEO SỐ CHUYẾN: sau chuyến cuối so với
//  sau chuyến đầu ≤ 6 MB GPU / 3 MB CPU (bắt rò đều từng chuyến khi chỉ chạy 3 chuyến).
//  Chặng đi THẲNG từ tiên phủ này sang tiên phủ khác (không về Sơn Môn) đo riêng ở a-11 — phép đo ở Sơn Môn trong
//  script này không thấy được bản «sửa» chỉ quét rác lúc về Sơn Môn.
//  Mã CHƯA sửa 13/12 (16:58, 347 s): 10 đạt / 4 không đạt → ĐỎ đúng chỗ rò: texture CPU giữ lại +59,0 MB sau chuyến 3
//  (canvas 176 → 293; so với chuyến trước +10,0 / +52,5 MB — cho phép ≤ 8 / ≤ 4 MB), texture + hình học GPU ở Sơn Môn giữ
//  thêm +22,3 / +22,5 / +23,9 MB so với mức gốc (cho phép ≤ 15 MB), sau chuyến cuối so với sau chuyến đầu texture CPU +62,6 MB.
//  HEAP JS SAU DỌN RÁC (lượt soát 4): thêm một ngưỡng cho byte heap JS sau khi ép dọn rác 2 lần (≤ mức gốc + 20 MB) — phép
//  đếm canvas + ImageBitmap không thấy bản sửa «giấu» dữ liệu điểm ảnh vào mảng. Đo mã cũ 13/12: chính a-02 heap sau chuyến
//  hơn mức gốc +3,2 / +3,5 / +4,8 MB (ngưỡng cao gấp 4 lần nhiễu); ở a-01 mã cũ giữ thêm +34…+125 MB (cùng lúc texture
//  CPU bị giữ lại). Đệm nhị phân (ArrayBuffer của mảng / DataView) thì KHÔNG đo được: thử Runtime.queryObjects với ArrayBuffer.prototype rồi với 10 lớp mảng đều không đếm được đối tượng nào mà mỗi lần chụp chậm thêm ~60–100 s → đã bỏ (ghi ở Spec).
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-01-hoi-bang-sau-tien-phu.mjs
// ============================================================================
import { runCheck, newIphonePage, enterWorld, sleep, travel, waitCrumb, crumbs, playerWorld, builtCount, heavenPlots, plotArrival, makeMeter, waitGpuStable, fmtSnap, fmtDelta, mbSigned, MB, GL_HOOK_SRC, PEAK_SRC, peakStart, peakStop } from './_a-lib.mjs';

const ORDER = [290, 287, 286, 291]; // tiên phủ 283–291, mỗi phủ một phong cách thien_*; 286 = phủ giữ nhiều canvas nhất ở mã cũ
const MIN_TRIPS = 3, MAX_TRIPS = 4;
const TOL_CPU = 8 * MB;      // byte texture CPU giữ thêm so với mức gốc
const TOL_CPU_STEP = 4 * MB; // …và so với chuyến trước
const TOL_GPU = 15 * MB;     // byte (texture + hình học) GPU giữ thêm — so với mức gốc VÀ so với chuyến trước
const TOL_HEAP = 20 * MB;    // byte heap JS (sau khi ép dọn rác) giữ thêm so với mức gốc — đóng lỗ «chuyển dữ liệu điểm ảnh sang mảng»
const BUDGET_MS = 235000;    // sau mốc này (kể từ lúc vào game) không bắt đầu chuyến TÙY CHỌN (chuyến 4) nữa
const MIN_BUDGET_MS = 300000; // …còn 3 chuyến tối thiểu vẫn được bắt đầu tới mốc này (máy chậm vì đang bị chia sẻ)
const DRIFT_GPU = 6 * MB;    // từ sau chuyến 1 tới sau chuyến cuối, GPU ở Sơn Môn không nhích lên quá mức này (bắt rò đều từng chuyến)
const DRIFT_CPU = 3 * MB;    // …và texture CPU cũng vậy

await runCheck('a-01 — bộ nhớ hồi bình sau «Sơn Môn → tiên phủ → Sơn Môn» lặp lại', async ({ rep, R }) => {
  const srv = await R.devServer();
  const { ctx, page, net } = await newIphonePage(R, { initScripts: [GL_HOOK_SRC, PEAK_SRC] });
  const tEnter = Date.now();
  const bootMs = await enterWorld(page, srv.base);
  rep.note(`vào game sau ${bootMs} ms · server dev ${srv.base}`);
  if (!rep.check(await page.evaluate(() => typeof window.__hqAccGlSum === 'function' && typeof window.__hq?.api?.travel === 'function'), 'móc đo WebGL2 và móc đo của game (window.__hq) có mặt', 'thiếu __hqAccGlSum hoặc window.__hq — không đo được')) return;

  const M = await makeMeter(await R.browser(), ctx, page);
  const base = await playerWorld(page);
  const st0 = await waitGpuStable(page, { minMs: 40000, maxMs: 90000 });
  rep.note(`mức gốc: đợi ${Math.round(st0.ms / 1000)} s cho số đo GPU đứng yên (${st0.stable ? 'đứng yên' : 'VẪN NHÍCH khi hết giờ'})`);
  if (!rep.check(st0.stable, `mức gốc đứng yên sau ${Math.round(st0.ms / 1000)} s chờ — các phép so với mức gốc có nghĩa`, `mức gốc VẪN NHÍCH khi hết ${Math.round(st0.ms / 1000)} s chờ — phép so với mức gốc vô hiệu (máy đang bận: chạy lại lúc máy rảnh)`)) return;
  const B0 = await M.snap('gốc');
  rep.note(`mức gốc @${base.join(',')}: ${fmtSnap(B0)}`);
  rep.note(`  cỡ canvas giữ nhiều nhất lúc gốc: ${JSON.stringify(B0.sizes)}`);
  if (!rep.check(B0.glTex > 0 && B0.glBuf > 0 && B0.canvasN > 0, 'đọc được số đo gốc (GPU texture / hình học / canvas)', `glTex=${B0.glTex} glBuf=${B0.glBuf} canvas=${B0.canvasN}`)) return;

  const plots = await heavenPlots();
  const byH = new Map(plots.map((p) => [p.h, p]));
  const rows = [];
  let prev = B0;
  for (let k = 0; k < MAX_TRIPS; k++) {
    const used = Date.now() - tEnter;
    if ((k >= MIN_TRIPS && used > BUDGET_MS) || used > MIN_BUDGET_MS) { rep.note(`dừng ở ${k} chuyến (${k >= MIN_TRIPS ? 'đủ tối thiểu' : 'CHƯA đủ tối thiểu'}, giữ thời gian cho các phép đo)`); break; }
    const p = byH.get(ORDER[k % ORDER.length]);
    if (!p) { rep.fail(`không có tiên phủ ${ORDER[k]} trong danh sách của game`); break; }
    const [ax, az] = plotArrival(p);
    const built0 = await builtCount(page);
    const before = await crumbs(page);
    await peakStart(page);
    if (!(await travel(page, ax, az, `đo phủ ${p.h}`))) { rep.fail(`chuyến ${k + 1}: game không nhận lệnh đi tới ${p.name} (${ax},${az})`); break; }
    const framed = await waitCrumb(page, /khung xong/, { after: before, maxMs: 60000 });
    const vox = framed ? await waitCrumb(page, /khối va chạm xong/, { after: before, maxMs: 20000 }) : null;
    const pos = await playerWorld(page);
    const inside = Math.hypot(pos[0] - p.x, pos[1] - p.z) <= 300;
    await sleep(2000);
    const inPhu = await page.evaluate(() => { const s = window.__hqAccGlSum(); const W = window.__hq.renderer.webgl; return { tex: s.tex, buf: s.buf, n: W.info.memory.textures, geo: W.info.memory.geometries }; });
    if (!(await travel(page, base[0], base[1], 'về Sơn Môn'))) { rep.fail(`chuyến ${k + 1}: game không nhận lệnh về Sơn Môn`); break; }
    let unloaded = false;
    for (let t = 0; t < 40 && !unloaded; t++) { const q = await playerWorld(page); if (Math.hypot(q[0] - base[0], q[1] - base[1]) < 2 && (await builtCount(page)) === built0) unloaded = true; else await sleep(500); }
    const st = await waitGpuStable(page, { minMs: 40000, maxMs: 80000 });
    const pk = await peakStop(page);
    const after = await M.snap(`sau chuyến ${k + 1}`);
    rep.note(`  đỉnh byte GPU từ lúc đi tới lúc về đứng yên: texture + hình học ${(pk.maxTotal / MB).toFixed(1)} MB (texture ${(pk.maxTex / MB).toFixed(1)}, hình học ${(pk.maxBuf / MB).toFixed(1)}; ${pk.n} mẫu) — tham khảo: mỗi chuyến một phủ khác nhau nên không so`);
    rows.push({ k: k + 1, h: p.h, name: p.name, style: p.style, built: !!framed, vox: !!vox, inside, unloaded, inPhu, stable: st.stable, before: prev, after });
    rep.note(`chuyến ${k + 1}: ${p.name} (${p.style}) @${ax},${az} — dựng khung: ${framed ? 'xong' : 'KHÔNG thấy mốc'} · khối va chạm: ${vox ? 'xong' : 'chưa'} · đứng trong phủ: ${inside ? 'đúng' : 'SAI'} · về gốc phủ đã gỡ: ${unloaded ? 'đúng' : 'CHƯA'} · đợi ${Math.round(st.ms / 1000)} s cho số đo đứng yên (${st.stable ? 'yên' : 'còn nhích'})`);
    rep.note(`  trong phủ: GPU texture ${(inPhu.tex / MB).toFixed(1)} MB (${inPhu.n}) · GPU hình học ${(inPhu.buf / MB).toFixed(1)} MB · hình ${inPhu.geo}`);
    rep.note(`  Sơn Môn sau chuyến, so với GỐC: ${fmtDelta(B0, after)}`);
    rep.note(`  Sơn Môn sau chuyến, so với TRƯỚC CHUYẾN: ${fmtDelta(prev, after)}`);
    prev = after;
  }

  // ── điều kiện ──
  rep.check(rows.length >= MIN_TRIPS, `chạy đủ ≥ ${MIN_TRIPS} chuyến khứ hồi (có ${rows.length})`, `chỉ chạy được ${rows.length} chuyến trong giới hạn thời gian — không đủ để kết luận`);
  rep.check(rows.length > 0 && rows.every((r) => r.built && r.inside && r.unloaded), 'mỗi chuyến đều hợp lệ: tới được vào phủ, phủ dựng xong, về Sơn Môn thì phủ được gỡ khỏi cảnh', `chuyến không hợp lệ: ${rows.filter((r) => !(r.built && r.inside && r.unloaded)).map((r) => `${r.k}(dựng=${r.built}, trong phủ=${r.inside}, gỡ=${r.unloaded})`).join(' ') || 'không có chuyến nào'}`);
  if (rows.length) {
    const inGpu = (r) => r.inPhu ? r.inPhu.tex + r.inPhu.buf : -1, baseGpu = B0.glTex + B0.glBuf;
    const noPhu = rows.filter((r) => !(r.inPhu && inGpu(r) > baseGpu + 5 * MB));
    rep.check(rows.length > 0 && noPhu.length === 0, `mỗi chuyến đều nạp tiên phủ thật: đứng trong phủ, bộ nhớ GPU (texture + hình học) nhiều hơn ở Sơn Môn ít nhất 5 MB (theo từng chuyến: ${rows.map((r) => mbSigned(inGpu(r) - baseGpu)).join(' / ')} MB)`, `chuyến không nạp thêm gì lên GPU khi ở trong phủ (phủ không được dựng / số đo trong phủ không đọc được): ${noPhu.map((r) => `${r.k}: trong phủ ${(inGpu(r) / MB).toFixed(1)} MB so với mức gốc ${(baseGpu / MB).toFixed(1)} MB`).join(' · ') || 'không có chuyến nào'}`);
    const unsteady = rows.filter((r) => !r.stable);
    rep.check(unsteady.length === 0, 'mỗi số đo ở Sơn Môn đều đứng yên sau khi chờ (không còn nhích) — số đo chưa đứng yên không được dùng', `số đo ở Sơn Môn còn nhích sau khi hết giờ chờ ở chuyến ${unsteady.map((r) => r.k).join(', ')} — không kết luận được (chạy lại lúc máy rảnh)`);
    const last = rows[rows.length - 1].after;
    rep.note(`số đo sau chuyến cuối: ${fmtSnap(last)}`);
    rep.note(`  cỡ canvas giữ nhiều nhất sau chuyến cuối: ${JSON.stringify(last.sizes)}`);
    const gpu = (s) => s.glTex + s.glBuf;
    const perTrip = (f) => rows.map((r) => mbSigned(f(r))).join(' / ');
    const worstCpu = rows.reduce((a, r) => (r.after.cpuTex > a.after.cpuTex ? r : a), rows[0]);
    rep.check(worstCpu.after.cpuTex - B0.cpuTex <= TOL_CPU,
      `texture CPU (canvas + bitmap) giữ lại ở Sơn Môn không vượt ${(TOL_CPU / MB).toFixed(0)} MB so với trước khi đi (theo từng chuyến: ${perTrip((r) => r.after.cpuTex - B0.cpuTex)} MB)`,
      `texture CPU bị giữ lại thêm ${mbSigned(worstCpu.after.cpuTex - B0.cpuTex)} MB sau chuyến ${worstCpu.k} (canvas ${B0.canvasN} → ${worstCpu.after.canvasN}) — cho phép ≤ ${(TOL_CPU / MB).toFixed(0)} MB; theo từng chuyến: ${perTrip((r) => r.after.cpuTex - B0.cpuTex)} MB`);
    const stepCpu = rows.slice(1).filter((r) => r.after.cpuTex > r.before.cpuTex + TOL_CPU_STEP);
    rep.check(stepCpu.length === 0, 'texture CPU ở Sơn Môn không nhích lên sau từng chuyến (≤ chuyến trước + 4 MB)', `texture CPU tăng thêm so với chuyến trước ở chuyến ${stepCpu.map((r) => `${r.k}: ${mbSigned(r.after.cpuTex - r.before.cpuTex)} MB`).join(', ')}`);
    const overBase = rows.filter((r) => gpu(r.after) > gpu(B0) + TOL_GPU);
    rep.check(overBase.length === 0, `texture + hình học GPU ở Sơn Môn sau MỖI chuyến không vượt mức gốc quá ${(TOL_GPU / MB).toFixed(0)} MB (theo từng chuyến: ${perTrip((r) => gpu(r.after) - gpu(B0))} MB)`,
      `texture + hình học GPU giữ thêm sau chuyến: ${rows.map((r) => `${r.k}: ${mbSigned(gpu(r.after) - gpu(B0))} MB (texture ${mbSigned(r.after.glTex - B0.glTex)}, hình học ${mbSigned(r.after.glBuf - B0.glBuf)})`).join(' · ')} — mức gốc ${(gpu(B0) / MB).toFixed(1)} MB`);
    const partOver = rows.filter((r) => r.after.glTex > B0.glTex + TOL_GPU || r.after.glBuf > B0.glBuf + TOL_GPU);
    rep.check(partOver.length === 0, 'riêng texture GPU và riêng hình học GPU sau mỗi chuyến cũng không vượt mức gốc quá 15 MB (không thành phần nào giữ lại nhiều rồi bù qua thành phần kia)', `một thành phần GPU giữ lại quá 15 MB sau chuyến ${partOver.map((r) => `${r.k}: texture ${mbSigned(r.after.glTex - B0.glTex)} MB, hình học ${mbSigned(r.after.glBuf - B0.glBuf)} MB`).join('; ')}`);
    if (rows.length >= MIN_TRIPS) {
      const first = rows[0].after, dG = gpu(last) - gpu(first), dC = last.cpuTex - first.cpuTex;
      rep.check(dG <= DRIFT_GPU && dC <= DRIFT_CPU,
        `bộ nhớ ở Sơn Môn không nhích lên theo số chuyến: sau chuyến cuối so với sau chuyến đầu — GPU ${mbSigned(dG)} MB, texture CPU ${mbSigned(dC)} MB (cho phép ≤ ${DRIFT_GPU / MB} MB GPU / ${DRIFT_CPU / MB} MB CPU qua ${rows.length - 1} bước)`,
        `bộ nhớ nhích lên theo số chuyến: sau chuyến cuối so với sau chuyến đầu — GPU ${mbSigned(dG)} MB (texture ${mbSigned(last.glTex - first.glTex)}, hình học ${mbSigned(last.glBuf - first.glBuf)}), texture CPU ${mbSigned(dC)} MB — rò đều khoảng ${(Math.max(0, dG) / MB / (rows.length - 1)).toFixed(1)} MB GPU mỗi chuyến`);
    }
    const overStep = rows.slice(1).filter((r) => gpu(r.after) > gpu(r.before) + TOL_GPU);
    rep.check(overStep.length === 0, 'texture + hình học GPU ở Sơn Môn không nhích lên sau từng chuyến (≤ chuyến trước + 15 MB)', `GPU tăng thêm so với chuyến trước ở chuyến ${overStep.map((r) => `${r.k}: ${mbSigned(gpu(r.after) - gpu(r.before))} MB`).join(', ')}`);
    // HEAP JS SAU DỌN RÁC: chốt thêm để bản sửa «giấu» dữ liệu điểm ảnh trong heap JS — đối tượng, mảng thường (thoát khỏi phép đếm canvas +
    // bitmap) không qua. Đo mã cũ 13/12: ở a-02 heap sau chuyến hơn mức gốc +3,2…+4,8 MB; ở a-14 / a-15 hai lần ghé «đã ấm»
    // lệch nhau ≤ 1 MB — ngưỡng 20 MB cao gấp 4 lần nhiễu. Đệm nhị phân (ArrayBuffer của mảng / DataView) nằm NGOÀI heap JS nên không đo được — ghi ở Spec.
    const heapOk = B0.heap > 0 && rows.every((r) => r.after.heap > 0);
    const heapOver = rows.filter((r) => r.after.heap > B0.heap + TOL_HEAP);
    rep.check(heapOk && heapOver.length === 0, `byte heap JS (sau khi ép dọn rác 2 lần) ở Sơn Môn sau MỖI chuyến không vượt mức gốc quá ${TOL_HEAP / MB} MB (theo từng chuyến: ${perTrip((r) => r.after.heap - B0.heap)} MB`,
      !heapOk ? 'không đọc được byte heap JS (performance.memory) — phép đo heap vô hiệu, chạy lại lúc máy rảnh' : `byte heap JS giữ thêm sau chuyến (dữ liệu điểm ảnh được giữ trong heap JS thì không còn nằm trong phép đếm canvas + bitmap): ${rows.map((r) => `${r.k}: ${mbSigned(r.after.heap - B0.heap)} MB`).join(' · ')} — mức gốc ${(B0.heap / MB).toFixed(1)} MB, cho phép ≤ +${TOL_HEAP / MB} MB`);
  }
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong lúc đi về', net.pageErrors.slice(0, 3).join(' | '));
}, { limitMs: 470000 });
