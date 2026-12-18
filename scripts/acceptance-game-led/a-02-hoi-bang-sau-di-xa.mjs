// ============================================================================
//  a-02 — BỘ NHỚ HỒI BÌNH SAU CHUYẾN «Sơn Môn → đi xa trên mặt đất → Sơn Môn», mỗi chuyến
//         một nơi khác (phố / sảnh nghề ngoài thành, cách 1,3–1,7 km).
//
//  Kịch bản (giả lập iPhone 13 Pro, bản dev của chính cây đang kiểm):
//    vào game ở Sơn Môn → đợi cảnh đứng yên → đo MỨC GỐC → với mỗi đích (3–4 đích khác hướng):
//    đi tới → đứng 25 s cho đồ quanh đích nạp đủ → về đúng điểm cũ → đợi cảnh đứng yên → đo.
//    Ít nhất 3 chuyến, tối đa 4 (chuyến 4 chỉ bắt đầu nếu chưa quá 4 phút 10 s kể từ lúc vào game; 3 chuyến tối thiểu chỉ bắt
//    đầu nếu chưa quá 5 phút 30 s kể từ lúc vào game VÀ còn thời gian cho trọn chuyến trước trần 8 phút — mỗi chuyến đi xa mất
//    ~90–110 s: 25 s đứng ở đích + ≥ 46 s chờ số đo đứng yên; không kịp thì báo «chỉ chạy được 2 chuyến» = phép đo vô hiệu).
//  Đo ở Sơn Môn, sau khi ép dọn rác VÀ sau khi các số đo GPU đã đứng yên (cảnh vừa về còn nạp lại /
//  nhả texture không vẽ ≥ 30 s — đo sớm sẽ tính nhầm là rò):
//    · byte texture GPU + byte hình học GPU — còn sống trên GPU, đếm bằng móc WebGL2 thật
//    · byte texture CPU — pixel của mọi canvas + ImageBitmap còn được giữ
//  Ngưỡng (số đo, không theo thời gian) — đo trên mã CHƯA sửa 13/12 (commit nền ca6db5d, máy này):
//    · texture + hình học GPU ở Sơn Môn sau MỖI chuyến ≤ mức gốc + 15 MB và ≤ chuyến trước + 15 MB; riêng
//      texture, riêng hình học cũng ≤ mức gốc + 15 MB
//      (mã cũ, đo 13/12: +50,6 / +63,7 / +50,9 MB giữ lại sau chuyến 1 / 2 / 3 — texture +32,4 / +38,0 / +21,2,
//       hình học +18,2 / +25,7 / +29,8, mức gốc 349 MB — cùng cỡ «~40 MB mỗi chuyến đi xa» của hồ sơ rò A2; ngưỡng
//       15 MB lấy theo docs/IOS-DICH-CHUYEN-MANIFEST.md §24 «GL ở Sơn Môn sau chuyến đi ≤ đối chứng + 15 MB»)
//    · texture CPU giữ thêm ≤ 8 MB so với mức gốc, và ≤ 4 MB sau mỗi chuyến
//  Đích phải cách Sơn Môn ≥ 1,3 km (đo bằng toạ độ). Số đo còn nhích sau khi hết giờ chờ — ở MỨC GỐC lẫn sau mỗi chuyến →
//  phép đo vô hiệu (rớt, chạy lại lúc máy rảnh), không lấy số. Đỉnh byte GPU trong mỗi chuyến chỉ in ra để tham khảo (mỗi chuyến
//  một nơi khác nhau); phép so đỉnh + «ngay sau khi tới nơi» của chuỗi nhảy liên tiếp nằm ở a-15.
//  Ngoài các phép so với mức gốc / chuyến trước, còn đòi bộ nhớ KHÔNG NHÍCH THEO SỐ CHUYẾN: sau chuyến cuối so với
//  sau chuyến đầu ≤ 6 MB GPU / 3 MB CPU (bắt rò đều từng chuyến khi chỉ chạy 3 chuyến).
//  Chặng đi THẲNG từ phố này sang phố khác (không về Sơn Môn) đo riêng ở a-12 — phép đo ở Sơn Môn trong script này
//  không thấy được bản «sửa» chỉ quét rác lúc về Sơn Môn.
//  Mã CHƯA sửa 13/12 (máy rảnh, 17:49, 357 s): 10 đạt / 3 không đạt → ĐỎ đúng chỗ rò: texture + hình học GPU ở Sơn Môn giữ
//  thêm +55,0 / +68,1 / +72,1 MB so với mức gốc 339,9 MB (riêng texture +33,5 / +39,0 / +39,0 MB, hình học +21,5 / +29,0 /
//  +33,1 MB — cho phép ≤ 15 MB), sau chuyến cuối so với sau chuyến đầu GPU +17,1 MB (≈ 8,5 MB mỗi chuyến — cho phép ≤ 6).
//  HEAP JS SAU DỌN RÁC (lượt soát 4): thêm một ngưỡng cho byte heap JS sau khi ép dọn rác 2 lần (≤ mức gốc + 20 MB) — phép
//  đếm canvas + ImageBitmap không thấy bản sửa «giấu» dữ liệu điểm ảnh vào mảng. Đo mã cũ 13/12 (chính phép này): heap sau
//  chuyến hơn mức gốc +3,2 / +3,5 / +4,8 MB (ngưỡng cao gấp 4 lần nhiễu). Đệm nhị phân (ArrayBuffer của mảng / DataView) thì KHÔNG đo được: thử Runtime.queryObjects với ArrayBuffer.prototype rồi với 10 lớp mảng đều không đếm được đối tượng nào mà mỗi lần chụp chậm thêm ~60–100 s → đã bỏ (ghi ở Spec).m
//  khảo (chưa đặt ngưỡng — chưa có số nhiễu).
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-02-hoi-bang-sau-di-xa.mjs
// ============================================================================
import { runCheck, newIphonePage, enterWorld, sleep, travel, playerWorld, makeMeter, waitGpuStable, fmtSnap, fmtDelta, mbSigned, MB, GL_HOOK_SRC, PEAK_SRC, peakStart, peakStop } from './_a-lib.mjs';

// đích: toạ độ lấy từ chính danh sách trạm của game theo id (world.x/z); thiếu thì dùng số ghi sẵn (13/12)
const DESTS = [
  { id: null, name: 'Anh Hoa Lý', x: -1679, z: -81 },
  { id: 'trach', name: 'Sảnh Trạch Nhật', x: 1318.6, z: 19 },
  { id: 'thuvien', name: 'Thư Lâu', x: 19, z: -1318.6 },
  { id: 'tuongphap', name: 'Sảnh Tượng Pháp', x: 945.8, z: -919 },
];
const MIN_TRIPS = 3, MAX_TRIPS = 4;
const MIN_FAR = 1300;        // «đi xa»: đích cách Sơn Môn ít nhất 1,3 km (đo bằng toạ độ người chơi)
const DRIFT_GPU = 6 * MB;    // từ sau chuyến 1 tới sau chuyến cuối, GPU ở Sơn Môn không nhích lên quá mức này (bắt rò đều từng chuyến)
const DRIFT_CPU = 3 * MB;    // …và texture CPU cũng vậy
const STAY_AWAY = 25000;      // đứng ở đích bao lâu cho đồ quanh đích nạp đủ
const TOL_CPU = 8 * MB;       // byte texture CPU giữ thêm so với mức gốc
const TOL_CPU_STEP = 4 * MB;  // …và so với chuyến trước
const TOL_GPU = 15 * MB;      // byte (texture + hình học) GPU giữ thêm — so với mức gốc VÀ so với chuyến trước
const TOL_HEAP = 20 * MB;     // byte heap JS (sau khi ép dọn rác) giữ thêm so với mức gốc — đóng lỗ «chuyển dữ liệu điểm ảnh sang mảng»
const BUDGET_MS = 250000;     // sau mốc này (kể từ lúc vào game) không bắt đầu chuyến TÙY CHỌN (chuyến 4) nữa
const MIN_BUDGET_MS = 330000; // …còn 3 chuyến tối thiểu vẫn được bắt đầu tới mốc này (máy chậm vì đang bị chia sẻ) — mỗi chuyến
                              // đi xa mất ~90–110 s (25 s đứng ở đích + ≥ 46 s chờ số đo đứng yên); mốc cũ 300 s làm chuyến 3
                              // bị bỏ qua ở chính mã cũ khi máy chạy hai phép cùng lúc (13/12 19:31: chỉ 2 chuyến)
const LIMIT_MS = 470000;      // trần 8 phút của script

await runCheck('a-02 — bộ nhớ hồi bình sau «Sơn Môn → đi xa → Sơn Môn», mỗi chuyến một nơi', async ({ rep, R }) => {
  const tScript = Date.now();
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
  if (!rep.check(B0.glTex > 0 && B0.glBuf > 0 && B0.canvasN > 0, 'đọc được số đo gốc (GPU texture / hình học / canvas)', `glTex=${B0.glTex} glBuf=${B0.glBuf} canvas=${B0.canvasN}`)) return;

  const stations = await page.evaluate(() => (Array.isArray(window.__hq.STATIONS) ? window.__hq.STATIONS.map((s) => ({ id: s.id, x: s.world?.x, z: s.world?.z })) : []));
  const rows = [];
  let prev = B0;
  for (let k = 0; k < MAX_TRIPS; k++) {
    const tTrip = Date.now();
    const used = tTrip - tEnter, tripMs = rows.length ? Math.max(...rows.map((r) => r.ms)) : 0, left = LIMIT_MS - (tTrip - tScript);
    const noTime = k > 0 && left < tripMs + 20000;   // còn thời gian cho trọn một chuyến (dài nhất trong các chuyến đã chạy + 20 s) trước trần 8 phút không
    if ((k >= MIN_TRIPS && used > BUDGET_MS) || used > MIN_BUDGET_MS || noTime) { rep.note(`dừng ở ${k} chuyến (${k >= MIN_TRIPS ? 'đủ tối thiểu' : 'CHƯA đủ tối thiểu'}${noTime ? ` — không còn thời gian cho chuyến kế trước trần 8 phút (còn ${Math.round(left / 1000)} s, một chuyến đã mất ${Math.round(tripMs / 1000)} s)` : ''})`); break; }
    const d0 = DESTS[k % DESTS.length];
    const st = d0.id ? stations.find((s) => s.id === d0.id) : null;
    const dest = { name: d0.name, x: st && Number.isFinite(st.x) ? st.x : d0.x, z: st && Number.isFinite(st.z) ? st.z : d0.z };
    const far = Math.hypot(dest.x - base[0], dest.z - base[1]);
    await peakStart(page);
    if (!(await travel(page, dest.x, dest.z, `đo ${dest.name}`))) { rep.fail(`chuyến ${k + 1}: game không nhận lệnh đi tới ${dest.name} (${Math.round(dest.x)},${Math.round(dest.z)})`); break; }
    await sleep(STAY_AWAY);
    const there = await playerWorld(page);
    const arrived = Math.hypot(there[0] - dest.x, there[1] - dest.z) < 60;
    if (!(await travel(page, base[0], base[1], 'về Sơn Môn'))) { rep.fail(`chuyến ${k + 1}: game không nhận lệnh về Sơn Môn`); break; }
    let back = false;
    for (let t = 0; t < 40 && !back; t++) { const q = await playerWorld(page); if (Math.hypot(q[0] - base[0], q[1] - base[1]) < 2) back = true; else await sleep(500); }
    const sy = await waitGpuStable(page, { minMs: 40000, maxMs: 80000 });
    const pk = await peakStop(page);
    rep.note(`  đỉnh byte GPU từ lúc đi tới lúc về đứng yên: texture + hình học ${(pk.maxTotal / MB).toFixed(1)} MB (texture ${(pk.maxTex / MB).toFixed(1)}, hình học ${(pk.maxBuf / MB).toFixed(1)}; ${pk.n} mẫu) — tham khảo: mỗi chuyến một nơi khác nhau nên không so`);
    const after = await M.snap(`sau chuyến ${k + 1}`);
    rows.push({ k: k + 1, name: dest.name, far, arrived, back, stable: sy.stable, before: prev, after, ms: Date.now() - tTrip });
    rep.note(`chuyến ${k + 1}: ${dest.name} @${Math.round(dest.x)},${Math.round(dest.z)} · cách ${Math.round(far)} m · tới nơi: ${arrived ? 'đúng' : 'SAI'} · về gốc: ${back ? 'đúng' : 'CHƯA'} · đợi ${Math.round(sy.ms / 1000)} s cho số đo đứng yên (${sy.stable ? 'yên' : 'còn nhích'})`);
    rep.note(`  Sơn Môn sau chuyến, so với GỐC: ${fmtDelta(B0, after)}`);
    rep.note(`  Sơn Môn sau chuyến, so với TRƯỚC CHUYẾN: ${fmtDelta(prev, after)}`);
    prev = after;
  }

  // ── điều kiện ──
  rep.check(rows.length >= MIN_TRIPS, `chạy đủ ≥ ${MIN_TRIPS} chuyến khứ hồi (có ${rows.length})`, `chỉ chạy được ${rows.length} chuyến trong giới hạn thời gian — không đủ để kết luận`);
  rep.check(rows.length > 0 && rows.every((r) => r.arrived && r.back && r.far >= MIN_FAR), `mỗi chuyến đều hợp lệ: tới được đích cách ≥ ${(MIN_FAR / 1000).toFixed(1)} km, về đúng điểm cũ ở Sơn Môn`, `chuyến không hợp lệ: ${rows.filter((r) => !(r.arrived && r.back && r.far >= MIN_FAR)).map((r) => `${r.k}(${r.name}: tới=${r.arrived}, về=${r.back}, cách ${Math.round(r.far)} m)`).join(' ') || 'không có chuyến nào'}`);
  if (rows.length) {
    const unsteady = rows.filter((r) => !r.stable);
    rep.check(unsteady.length === 0, 'mỗi số đo ở Sơn Môn đều đứng yên sau khi chờ (không còn nhích) — số đo chưa đứng yên không được dùng', `số đo ở Sơn Môn còn nhích sau khi hết giờ chờ ở chuyến ${unsteady.map((r) => r.k).join(', ')} — không kết luận được (chạy lại lúc máy rảnh)`);
    const last = rows[rows.length - 1].after;
    rep.note(`số đo sau chuyến cuối: ${fmtSnap(last)}`);
    rep.note(`  cỡ canvas giữ nhiều nhất sau chuyến cuối: ${JSON.stringify(last.sizes)}`);
    const gpu = (s) => s.glTex + s.glBuf;
    const perTrip = (f) => rows.map((r) => mbSigned(f(r))).join(' / ');
    const overBase = rows.filter((r) => gpu(r.after) > gpu(B0) + TOL_GPU);
    rep.check(overBase.length === 0, `texture + hình học GPU ở Sơn Môn sau MỖI chuyến không vượt mức gốc quá ${(TOL_GPU / MB).toFixed(0)} MB (theo từng chuyến: ${perTrip((r) => gpu(r.after) - gpu(B0))} MB)`,
      `texture + hình học GPU giữ thêm sau chuyến: ${rows.map((r) => `${r.k}: ${mbSigned(gpu(r.after) - gpu(B0))} MB (texture ${mbSigned(r.after.glTex - B0.glTex)}, hình học ${mbSigned(r.after.glBuf - B0.glBuf)})`).join(' · ')} — mức gốc ${(gpu(B0) / MB).toFixed(1)} MB`);
    const partOver = rows.filter((r) => r.after.glTex > B0.glTex + TOL_GPU || r.after.glBuf > B0.glBuf + TOL_GPU);
    rep.check(partOver.length === 0, 'riêng texture GPU và riêng hình học GPU sau mỗi chuyến cũng không vượt mức gốc quá 15 MB (không thành phần nào giữ lại nhiều rồi bù qua thành phần kia)', `một thành phần GPU giữ lại quá 15 MB sau chuyến ${partOver.map((r) => `${r.k}: texture ${mbSigned(r.after.glTex - B0.glTex)} MB, hình học ${mbSigned(r.after.glBuf - B0.glBuf)} MB`).join('; ')}`);
    const overStep = rows.slice(1).filter((r) => gpu(r.after) > gpu(r.before) + TOL_GPU);
    rep.check(overStep.length === 0, 'texture + hình học GPU ở Sơn Môn không nhích lên sau từng chuyến (≤ chuyến trước + 15 MB)', `GPU tăng thêm so với chuyến trước ở chuyến ${overStep.map((r) => `${r.k}: ${mbSigned(gpu(r.after) - gpu(r.before))} MB`).join(', ')}`);
    if (rows.length >= MIN_TRIPS) {
      const first = rows[0].after, dG = gpu(last) - gpu(first), dC = last.cpuTex - first.cpuTex;
      rep.check(dG <= DRIFT_GPU && dC <= DRIFT_CPU,
        `bộ nhớ ở Sơn Môn không nhích lên theo số chuyến: sau chuyến cuối so với sau chuyến đầu — GPU ${mbSigned(dG)} MB, texture CPU ${mbSigned(dC)} MB (cho phép ≤ ${DRIFT_GPU / MB} MB GPU / ${DRIFT_CPU / MB} MB CPU qua ${rows.length - 1} bước)`,
        `bộ nhớ nhích lên theo số chuyến: sau chuyến cuối so với sau chuyến đầu — GPU ${mbSigned(dG)} MB (texture ${mbSigned(last.glTex - first.glTex)}, hình học ${mbSigned(last.glBuf - first.glBuf)}), texture CPU ${mbSigned(dC)} MB — rò đều khoảng ${(Math.max(0, dG) / MB / (rows.length - 1)).toFixed(1)} MB GPU mỗi chuyến`);
    }
    const worstCpu = rows.reduce((a, r) => (r.after.cpuTex > a.after.cpuTex ? r : a), rows[0]);
    rep.check(worstCpu.after.cpuTex - B0.cpuTex <= TOL_CPU, `texture CPU (canvas + bitmap) giữ lại ở Sơn Môn không vượt ${(TOL_CPU / MB).toFixed(0)} MB so với trước khi đi (theo từng chuyến: ${perTrip((r) => r.after.cpuTex - B0.cpuTex)} MB)`,
      `texture CPU giữ thêm ${mbSigned(worstCpu.after.cpuTex - B0.cpuTex)} MB sau chuyến ${worstCpu.k} (canvas ${B0.canvasN} → ${worstCpu.after.canvasN}); theo từng chuyến: ${perTrip((r) => r.after.cpuTex - B0.cpuTex)} MB`);
    const stepCpu = rows.slice(1).filter((r) => r.after.cpuTex > r.before.cpuTex + TOL_CPU_STEP);
    rep.check(stepCpu.length === 0, 'texture CPU ở Sơn Môn không nhích lên sau từng chuyến (≤ chuyến trước + 4 MB)', `texture CPU tăng thêm so với chuyến trước ở chuyến ${stepCpu.map((r) => `${r.k}: ${mbSigned(r.after.cpuTex - r.before.cpuTex)} MB`).join(', ')}`);
    // HEAP JS SAU DỌN RÁC: chốt thêm để bản sửa «giấu» dữ liệu điểm ảnh trong heap JS — đối tượng, mảng thường (thoát khỏi phép đếm canvas +
    // bitmap) không qua. Đo mã cũ 13/12 (chính phép này): heap sau chuyến hơn mức gốc +3,2 / +3,5 / +4,8 MB — ngưỡng 20 MB
    // cao gấp 4 lần nhiễu. Đệm nhị phân (ArrayBuffer của mảng / DataView) nằm NGOÀI heap JS nên không đo được — ghi ở Spec.
    const heapOk = B0.heap > 0 && rows.every((r) => r.after.heap > 0);
    const heapOver = rows.filter((r) => r.after.heap > B0.heap + TOL_HEAP);
    rep.check(heapOk && heapOver.length === 0, `byte heap JS (sau khi ép dọn rác 2 lần) ở Sơn Môn sau MỖI chuyến không vượt mức gốc quá ${TOL_HEAP / MB} MB (theo từng chuyến: ${perTrip((r) => r.after.heap - B0.heap)} MB`,
      !heapOk ? 'không đọc được byte heap JS (performance.memory) — phép đo heap vô hiệu, chạy lại lúc máy rảnh' : `byte heap JS giữ thêm sau chuyến (dữ liệu điểm ảnh được giữ trong heap JS thì không còn nằm trong phép đếm canvas + bitmap): ${rows.map((r) => `${r.k}: ${mbSigned(r.after.heap - B0.heap)} MB`).join(' · ')} — mức gốc ${(B0.heap / MB).toFixed(1)} MB, cho phép ≤ +${TOL_HEAP / MB} MB`);
  }
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong lúc đi về', net.pageErrors.slice(0, 3).join(' | '));
}, { limitMs: LIMIT_MS });
