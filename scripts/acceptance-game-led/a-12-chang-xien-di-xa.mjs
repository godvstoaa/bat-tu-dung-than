// ============================================================================
//  a-12 — CHẶNG XIÊN GIỮA HAI NƠI XA: đi thẳng từ phố A sang phố B (không về Sơn Môn) thì bộ nhớ ở B
//         không dính theo A — số đo ở B khi tới từ A không vượt số đo ở B khi tới từ Sơn Môn quá
//         15 MB GPU / 8 MB CPU.
//
//  Vì sao cần: một bản «sửa» chỉ quét rác lúc VỀ SƠN MÔN vẫn qua phép đo ở Sơn Môn của a-02. Ở đây số đo lấy
//  NGAY Ở NƠI ĐÍCH, theo cả hai đường tới, cùng một phép chờ:
//    · thẳng:  Sơn Môn → phố B → đợi số đo đứng yên → đo          (B_direct)
//    · xiên:   Sơn Môn → phố A (đứng 25 s cho đồ quanh A nạp đủ) → đi THẲNG sang phố B → đợi số đo đứng yên → đo   (B_chain)
//  Cặp nơi: A = phố Anh Hoa Lý, B = Thư Lâu — cách nhau ~2,1 km; đường thẳng A → B đi cách Sơn Môn hơn 1 km
//  (nên «về Sơn Môn» không thể xảy ra lảng tránh giữa chặng).
//  Đo (sau khi ép dọn rác, sau khi các số đo GPU đã đứng yên ≥ 30 s):
//    · byte texture GPU + byte hình học GPU — còn sống trên GPU, đếm bằng móc WebGL2 thật
//    · byte texture CPU — pixel của mọi canvas + ImageBitmap còn được giữ
//  Ngưỡng: GPU (texture + hình học) ở B_chain ≤ B_direct + 15 MB; riêng texture, riêng hình học cũng ≤ +15 MB;
//  texture CPU ≤ +8 MB — cùng mức a-02 đòi ở Sơn Môn.
//  Phép đo chỉ hợp lệ khi: tới được B ở cả hai lần (đứng trong 60 m), về được Sơn Môn giữa hai lần, đứng ở A đủ
//  25 s, đường đi A → B không đi gần Sơn Môn, cả hai số đo đều đứng yên sau khi chờ.
//  Mã CHƯA sửa 13/12 (dưới tải CPU của việc khác, 17:17, 326 s; phép đo vẫn hợp lệ): 6 đạt / 1 không đạt → ĐỎ đúng chỗ rò:
//  ở Thư Lâu khi tới từ phố Anh Hoa Lý, GPU giữ thêm +29,8 MB so với khi tới từ Sơn Môn (riêng hình học +21,5 MB, texture
//  +8,4 MB — cho phép ≤ +15 MB từng phần và tổng); texture CPU +4,7 MB.
//  HEAP JS SAU DỌN RÁC (lượt soát 4): thêm một ngưỡng cho byte heap JS sau khi ép dọn rác 2 lần (≤ +20 MB so với lần tới
//  từ Sơn Môn) — phép đếm canvas + ImageBitmap không thấy bản sửa «giấu» dữ liệu điểm ảnh vào mảng. Đo mã cũ 13/12: +7,9 MB.
//  Đệm nhị phân (ArrayBuffer của mảng / DataView) thì KHÔNG đo được: thử Runtime.queryObjects với ArrayBuffer.prototype rồi với 10 lớp mảng đều không đếm được đối tượng nào mà mỗi lần chụp chậm thêm ~60–100 s → đã bỏ (ghi ở Spec).
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-12-chang-xien-di-xa.mjs
// ============================================================================
import { runCheck, newIphonePage, enterWorld, sleep, travel, playerWorld, makeMeter, waitGpuStable, fmtSnap, fmtDelta, mbSigned, MB, GL_HOOK_SRC } from './_a-lib.mjs';

const A0 = { id: null, name: 'Anh Hoa Lý', x: -1679, z: -81 };       // nơi đi ngang
const B0 = { id: 'thuvien', name: 'Thư Lâu', x: 19, z: -1318.6 };     // nơi bị đo
const TOL_GPU = 15 * MB, TOL_CPU = 8 * MB;
const TOL_HEAP = 20 * MB;     // byte heap JS (sau khi ép dọn rác) giữ thêm — đóng lỗ «chuyển dữ liệu điểm ảnh sang mảng»
const STAY_AT_A = 25000;      // đứng ở A bao lâu cho đồ quanh A nạp đủ
const ARRIVE_R = 60, NEAR_BASE = 500;

await runCheck('a-12 — chặng xiên phố A → phố B: bộ nhớ ở B khi tới từ A so với khi tới từ Sơn Môn', async ({ rep, R }) => {
  const srv = await R.devServer();
  const { ctx, page, net } = await newIphonePage(R, { initScripts: [GL_HOOK_SRC] });
  await enterWorld(page, srv.base);
  if (!rep.check(await page.evaluate(() => typeof window.__hqAccGlSum === 'function' && typeof window.__hq?.api?.travel === 'function'), 'móc đo WebGL2 và móc đo của game (window.__hq) có mặt', 'thiếu __hqAccGlSum hoặc window.__hq — không đo được')) return;
  const M = await makeMeter(await R.browser(), ctx, page);
  const base = await playerWorld(page);
  const stations = await page.evaluate(() => (Array.isArray(window.__hq.STATIONS) ? window.__hq.STATIONS.map((s) => ({ id: s.id, x: s.world?.x, z: s.world?.z })) : []));
  const place = (d) => { const st = d.id ? stations.find((s) => s.id === d.id) : null; return { name: d.name, x: st && Number.isFinite(st.x) ? st.x : d.x, z: st && Number.isFinite(st.z) ? st.z : d.z }; };
  const A = place(A0), B = place(B0);
  await waitGpuStable(page, { minMs: 40000, maxMs: 90000 });
  rep.note(`mức tham khảo ở Sơn Môn lúc bắt đầu: ${fmtSnap(await M.snap('tham khảo'))}`);

  /** đi tới nơi p (đến trong bán kính tới nơi thì thôi); ghi quãng đường người chơi đi (có đi gần Sơn Môn không) */
  const go = async (p, tag) => {
    const path = []; let stop = false;
    const watch = (async () => { while (!stop) { try { path.push(await playerWorld(page)); } catch (e) { /* đang chuyển cảnh */ } await sleep(250); } })();
    const ok = await travel(page, p.x, p.z, `${tag} ${p.name}`);
    let pos = null;
    for (let t = 0; t < 240 && ok; t++) { pos = await playerWorld(page); if (Math.hypot(pos[0] - p.x, pos[1] - p.z) < ARRIVE_R) break; await sleep(250); }
    stop = true; await watch;
    await sleep(1500);
    if (!ok || !pos) return null;
    return { arrived: Math.hypot(pos[0] - p.x, pos[1] - p.z) < ARRIVE_R, nearBase: path.length ? Math.min(...path.map((q) => Math.hypot(q[0] - base[0], q[1] - base[1]))) : null, samples: path.length };
  };
  /** đứng yên ở nơi đang đứng cho số đo GPU đứng yên rồi đo */
  const measureHere = async (label) => { const st = await waitGpuStable(page, { minMs: 30000, maxMs: 60000, stepMs: 2000 }); return { st, s: await M.snap(label) }; };
  const home = async () => {
    if (!(await travel(page, base[0], base[1], 'về Sơn Môn'))) return false;
    for (let t = 0; t < 40; t++) { const q = await playerWorld(page); if (Math.hypot(q[0] - base[0], q[1] - base[1]) < 5) return true; await sleep(500); }
    return false;
  };

  // 1) THẲNG: Sơn Môn → B
  const d = await go(B, 'thẳng tới');
  if (!d) { rep.fail(`game không nhận lệnh đi tới ${B.name} (đường thẳng)`); return; }
  const D = await measureHere(`B (${B.name}) khi tới từ Sơn Môn`);
  // 2) về Sơn Môn
  const back = await home();
  // 3) tới A, đứng một lúc
  const a = await go(A, 'tới phố A');
  if (!a) { rep.fail(`game không nhận lệnh đi tới ${A.name}`); return; }
  const posA = await playerWorld(page);
  await sleep(STAY_AT_A);
  const leftA = await page.evaluate(() => { const g = window.__hqAccGlSum(); return { tex: g.tex, buf: g.buf }; });
  // 4) đi THẲNG A → B
  const c = await go(B, 'đi thẳng A → B');
  if (!c) { rep.fail(`game không nhận lệnh đi thẳng từ ${A.name} sang ${B.name}`); return; }
  const C = await measureHere(`B (${B.name}) khi tới từ ${A.name}`);

  const fS = (p) => Math.hypot(p.x - base[0], p.z - base[1]), fAB = Math.hypot(B.x - A.x, B.z - A.z);
  rep.note(`Sơn Môn → ${B.name} @${Math.round(B.x)},${Math.round(B.z)} (cách ${Math.round(fS(B))} m): tới nơi ${d.arrived ? 'đúng' : 'SAI'} · chờ ${Math.round(D.st.ms / 1000)} s (${D.st.stable ? 'yên' : 'CÒN NHÍCH'})`);
  rep.note(`về Sơn Môn: ${back ? 'đúng' : 'CHƯA'} → ${A.name} @${Math.round(A.x)},${Math.round(A.z)} (cách Sơn Môn ${Math.round(fS(A))} m): tới nơi ${a.arrived ? 'đúng' : 'SAI'} · đứng ${STAY_AT_A / 1000} s · lúc rời: GPU texture ${(leftA.tex / MB).toFixed(1)} MB, hình học ${(leftA.buf / MB).toFixed(1)} MB`);
  rep.note(`đi thẳng ${A.name} → ${B.name} (cách nhau ${Math.round(fAB)} m): tới nơi ${c.arrived ? 'đúng' : 'SAI'} · quãng đường (${c.samples} mẫu vị trí) gần nhất cách Sơn Môn ${c.nearBase == null ? '?' : Math.round(c.nearBase) + ' m'} · chờ ${Math.round(C.st.ms / 1000)} s (${C.st.stable ? 'yên' : 'CÒN NHÍCH'})`);
  rep.note(`${B.name} khi tới từ Sơn Môn:   ${fmtSnap(D.s)}`);
  rep.note(`${B.name} khi tới từ ${A.name}: ${fmtSnap(C.s)}`);
  rep.note(`chênh (từ A − từ Sơn Môn): ${fmtDelta(D.s, C.s)}`);

  // ── điều kiện ──
  const inA = Math.hypot(posA[0] - A.x, posA[1] - A.z) < ARRIVE_R;
  rep.check(d.arrived && c.arrived && back && a.arrived && inA, 'phép đo hợp lệ: tới được nơi bị đo ở cả hai lần, về được Sơn Môn giữa hai lần, tới được nơi đi ngang', `phép đo không hợp lệ: tới B (thẳng)=${d.arrived}, về Sơn Môn=${back}, tới A=${a.arrived}, đứng trong A=${inA}, tới B (xiên)=${c.arrived}`);
  rep.check(fS(A) >= 1300 && fS(B) >= 1300 && fAB >= 1300, `hai nơi đều là «đi xa»: cách Sơn Môn ${Math.round(fS(A))} m / ${Math.round(fS(B))} m, cách nhau ${Math.round(fAB)} m (cần ≥ 1.300 m)`, `hai nơi không đủ xa: ${Math.round(fS(A))} / ${Math.round(fS(B))} / ${Math.round(fAB)} m`);
  rep.check(c.nearBase != null && c.nearBase > NEAR_BASE, `chặng A → B là đi thẳng, không đi ngang Sơn Môn (đường đi gần nhất cách ${c.nearBase == null ? '?' : Math.round(c.nearBase)} m)`, `đường đi A → B đi qua sát Sơn Môn (gần nhất ${c.nearBase == null ? '?' : Math.round(c.nearBase)} m) — phép đo không tách được «quét lúc về Sơn Môn»`);
  rep.check(D.st.stable && C.st.stable, 'cả hai số đo ở B đều đứng yên sau khi chờ (không còn nhích)', `số đo chưa đứng yên sau ${Math.round(Math.max(D.st.ms, C.st.ms) / 1000)} s (${D.st.stable ? '' : 'lần thẳng còn nhích '}${!D.st.stable && !C.st.stable ? ', ' : ''}${C.st.stable ? '' : 'lần xiên còn nhích'}) — không kết luận được`);
  const gpu = (s) => s.glTex + s.glBuf, over = [];
  if (gpu(C.s) - gpu(D.s) > TOL_GPU) over.push(`texture + hình học GPU giữ thêm ${mbSigned(gpu(C.s) - gpu(D.s))} MB`);
  if (C.s.glTex - D.s.glTex > TOL_GPU) over.push(`riêng texture GPU ${mbSigned(C.s.glTex - D.s.glTex)} MB`);
  if (C.s.glBuf - D.s.glBuf > TOL_GPU) over.push(`riêng hình học GPU ${mbSigned(C.s.glBuf - D.s.glBuf)} MB`);
  if (C.s.cpuTex - D.s.cpuTex > TOL_CPU) over.push(`texture CPU ${mbSigned(C.s.cpuTex - D.s.cpuTex)} MB`);
  // heap JS sau dọn rác: chốt thêm «giữ dữ liệu điểm ảnh trong heap JS — đối tượng, mảng thường» (thoát phép đếm canvas + bitmap); ĐỆM NHỊ PHÂN (ArrayBuffer) nằm ngoài heap JS nên không đo được; đo mã cũ 13/12: +7,9 MB
  if (!(D.s.heap > 0 && C.s.heap > 0)) over.push('không đọc được byte heap JS — không kết luận được, chạy lại lúc máy rảnh');
  else if (C.s.heap - D.s.heap > TOL_HEAP) over.push(`byte heap JS sau dọn rác ${mbSigned(C.s.heap - D.s.heap)} MB`);
  rep.check(over.length === 0,
    `đi thẳng từ ${A.name} sang ${B.name} không để lại tài nguyên của ${A.name}: ở ${B.name} GPU ${mbSigned(gpu(C.s) - gpu(D.s))} MB (texture ${mbSigned(C.s.glTex - D.s.glTex)}, hình học ${mbSigned(C.s.glBuf - D.s.glBuf)}), texture CPU ${mbSigned(C.s.cpuTex - D.s.cpuTex)} MB, heap JS ${mbSigned(C.s.heap - D.s.heap)} MB — cho phép ≤ +${TOL_GPU / MB} MB GPU, +${TOL_CPU / MB} MB CPU, +${TOL_HEAP / MB} MB heap`,
    `ở ${B.name} khi tới từ ${A.name} giữ thêm so với khi tới từ Sơn Môn: ${over.join(' · ')} (cho phép ≤ +${TOL_GPU / MB} MB GPU từng phần và tổng, ≤ +${TOL_CPU / MB} MB CPU, ≤ +${TOL_HEAP / MB} MB heap sau dọn rác)`);
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong lúc đi', net.pageErrors.slice(0, 3).join(' | '));
}, { limitMs: 470000 });
