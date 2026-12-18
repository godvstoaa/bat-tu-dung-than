// ============================================================================
//  a-11 — CHẶNG XIÊN GIỮA HAI TIÊN PHỦ: đi thẳng từ tiên phủ A sang tiên phủ B (không về Sơn Môn) thì
//         bộ nhớ ở B không dính theo A — số đo ở B khi tới từ A không vượt số đo ở B khi tới từ Sơn Môn
//         quá 15 MB GPU / 8 MB CPU.
//
//  Vì sao cần: một bản «sửa» chỉ quét rác lúc VỀ SƠN MÔN (hoặc chỉ quét sau khi đứng yên rất lâu) vẫn qua
//  phép đo ở Sơn Môn của a-01. Ở đây số đo lấy NGAY Ở TIÊN PHỦ, theo cả hai đường tới, cùng một phép chờ:
//    · thẳng:  Sơn Môn → B → đợi số đo đứng yên → đo            (B_direct)
//    · xiên:   Sơn Môn → A (dựng trọn, đứng thêm 10 s cho A có đủ tài nguyên) → đi THẲNG sang B → đợi số đo đứng yên → đo
//                                                                        (B_chain)
//  Đo (sau khi ép dọn rác, sau khi các số đo GPU đã đứng yên ≥ 40 s — cảnh vừa tới còn nạp lại rồi mới nhả
//  texture không vẽ ≥ 30 s):
//    · byte texture GPU + byte hình học GPU — còn sống trên GPU, đếm bằng móc WebGL2 thật
//    · byte texture CPU — pixel của mọi canvas + ImageBitmap còn được giữ
//  Ngưỡng: GPU (texture + hình học) ở B_chain ≤ B_direct + 15 MB; riêng texture, riêng hình học cũng ≤ +15 MB;
//  texture CPU ≤ +8 MB — cùng mức a-01 đòi ở Sơn Môn.
//  Cặp phủ: A = Huyền Thiên Phủ 286 (phong cách thien_huyen — ở mã cũ là phủ giữ lại nhiều texture canvas nhất:
//  +52,5 MB sau một chuyến, xem a-01), B = U Thiên Phủ 287 — hai phủ cạnh nhau, đường A → B cách Sơn Môn > 4 km
//  nên «về Sơn Môn» không thể xảy ra lảng tránh giữa chặng.
//  Phép đo chỉ hợp lệ khi: cả hai lần đều dựng trọn phủ, đứng trong phủ; lúc về Sơn Môn phủ B đã gỡ khỏi cảnh;
//  lúc đi A → B người chơi không đi ngang Sơn Môn; cả hai số đo đều đứng yên (không nhích) sau khi chờ.
//  Mã CHƯA sửa 13/12 (dưới tải CPU của việc khác, 17:10, 393 s; phép đo vẫn hợp lệ): 6 đạt / 1 không đạt → ĐỎ đúng chỗ rò:
//  ở U Thiên Phủ 287 khi tới từ Huyền Thiên Phủ 286, texture CPU giữ thêm +52,7 MB so với khi tới từ Sơn Môn (canvas 200 →
//  264; cho phép ≤ +8 MB); GPU không vượt (texture −3,3 MB, hình học +7,2 MB).
//  HEAP JS SAU DỌN RÁC (lượt soát 4): thêm một ngưỡng cho byte heap JS sau khi ép dọn rác 2 lần (≤ +20 MB so với lần tới
//  từ Sơn Môn) — phép đếm canvas + ImageBitmap không thấy bản sửa «giấu» dữ liệu điểm ảnh vào mảng. Đo mã cũ 13/12: +0,1 MB.
//  Đệm nhị phân (ArrayBuffer của mảng / DataView) thì KHÔNG đo được: thử Runtime.queryObjects với ArrayBuffer.prototype rồi với 10 lớp mảng đều không đếm được đối tượng nào mà mỗi lần chụp chậm thêm ~60–100 s → đã bỏ (ghi ở Spec).
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-11-chang-xien-tien-phu.mjs
// ============================================================================
import { runCheck, newIphonePage, enterWorld, sleep, travel, waitCrumb, crumbs, playerWorld, builtCount, heavenPlots, plotArrival, makeMeter, waitGpuStable, fmtSnap, fmtDelta, mbSigned, MB, GL_HOOK_SRC } from './_a-lib.mjs';

const A_H = 286, B_H = 287;   // phủ đi ngang (A) và phủ bị đo (B)
const TOL_GPU = 15 * MB, TOL_CPU = 8 * MB;
const TOL_HEAP = 20 * MB;     // byte heap JS (sau khi ép dọn rác) giữ thêm — đóng lỗ «chuyển dữ liệu điểm ảnh sang mảng»
const STAND_AT_A = 10000;     // đứng ở A bao lâu sau khi dựng trọn, cho A có đủ tài nguyên trên máy

await runCheck('a-11 — chặng xiên tiên phủ A → tiên phủ B: bộ nhớ ở B khi tới từ A so với khi tới từ Sơn Môn', async ({ rep, R }) => {
  const srv = await R.devServer();
  const { ctx, page, net } = await newIphonePage(R, { initScripts: [GL_HOOK_SRC] });
  await enterWorld(page, srv.base);
  if (!rep.check(await page.evaluate(() => typeof window.__hqAccGlSum === 'function' && typeof window.__hq?.api?.travel === 'function'), 'móc đo WebGL2 và móc đo của game (window.__hq) có mặt', 'thiếu __hqAccGlSum hoặc window.__hq — không đo được')) return;
  const M = await makeMeter(await R.browser(), ctx, page);
  const base = await playerWorld(page);
  const plots = await heavenPlots();
  const A = plots.find((p) => p.h === A_H), B = plots.find((p) => p.h === B_H);
  if (!rep.check(!!A && !!B, `có tiên phủ ${A_H} và ${B_H} trong danh sách của game`, `không tìm thấy tiên phủ ${A_H} / ${B_H} — không có chặng xiên để đo`)) return;
  await waitGpuStable(page, { minMs: 40000, maxMs: 90000 });
  const built0 = await builtCount(page);
  rep.note(`mức tham khảo ở Sơn Môn lúc bắt đầu: ${fmtSnap(await M.snap('tham khảo'))}`);

  /** đi tới phủ p (bằng đường xe ngựa), chờ dựng trọn; ghi lại quãng đường người chơi đi (có đi ngang Sơn Môn không) */
  const goPlot = async (p, tag) => {
    const [ax, az] = plotArrival(p), before = await crumbs(page);
    const path = []; let stop = false;
    const watch = (async () => { while (!stop) { try { path.push(await playerWorld(page)); } catch (e) { /* đang chuyển cảnh */ } await sleep(300); } })();
    if (!(await travel(page, ax, az, `${tag} ${p.name}`))) { stop = true; await watch; return null; }
    const framed = await waitCrumb(page, /khung xong/, { after: before, maxMs: 60000 });
    const vox = framed ? await waitCrumb(page, /khối va chạm xong/, { after: before, maxMs: 30000 }) : null;
    stop = true; await watch;
    const pos = await playerWorld(page), inside = Math.hypot(pos[0] - p.x, pos[1] - p.z) <= 300;
    const nearBase = path.length ? Math.min(...path.map((q) => Math.hypot(q[0] - base[0], q[1] - base[1]))) : null;
    return { ax, az, framed: !!framed, vox: !!vox, inside, nearBase, samples: path.length };
  };
  /** đứng yên ở nơi đang đứng cho số đo GPU đứng yên rồi đo */
  const measureHere = async (label) => { const st = await waitGpuStable(page, { minMs: 40000, maxMs: 80000, stepMs: 2000 }); return { st, s: await M.snap(label) }; };
  const home = async () => {
    if (!(await travel(page, base[0], base[1], 'về Sơn Môn'))) return false;
    for (let t = 0; t < 40; t++) { const q = await playerWorld(page); if (Math.hypot(q[0] - base[0], q[1] - base[1]) < 2 && (await builtCount(page)) === built0) return true; await sleep(500); }
    return false;
  };

  // 1) THẲNG: Sơn Môn → B
  const d = await goPlot(B, 'thẳng tới');
  if (!d) { rep.fail('game không nhận lệnh đi tới tiên phủ B (đường thẳng)'); return; }
  const D = await measureHere(`B (${B.name}) khi tới từ Sơn Môn`);
  // 2) về Sơn Môn cho B được gỡ khỏi cảnh
  const back = await home();
  // 3) tới A, dựng trọn, đứng thêm một lúc
  const a = await goPlot(A, 'tới phủ A');
  if (!a) { rep.fail('game không nhận lệnh đi tới tiên phủ A'); return; }
  const leftA = await page.evaluate(() => { const g = window.__hqAccGlSum(); return { tex: g.tex, buf: g.buf }; });
  await sleep(STAND_AT_A);
  const posA = await playerWorld(page), builtA = await builtCount(page);
  // 4) đi THẲNG A → B
  const c = await goPlot(B, 'đi thẳng A → B');
  if (!c) { rep.fail('game không nhận lệnh đi thẳng từ phủ A sang phủ B'); return; }
  const C = await measureHere(`B (${B.name}) khi tới từ ${A.name}`);

  const distAB = Math.hypot(B.x - A.x, B.z - A.z);
  rep.note(`Sơn Môn → ${B.name} (${B.style}) @${d.ax},${d.az}: dựng khung ${d.framed ? 'xong' : 'KHÔNG thấy mốc'} · khối va chạm ${d.vox ? 'xong' : 'chưa'} · đứng trong phủ: ${d.inside ? 'đúng' : 'SAI'} · chờ ${Math.round(D.st.ms / 1000)} s cho số đo đứng yên (${D.st.stable ? 'yên' : 'CÒN NHÍCH'})`);
  rep.note(`về Sơn Môn phủ đã gỡ: ${back ? 'đúng' : 'CHƯA'} → tới ${A.name} (${A.style}) @${a.ax},${a.az}: dựng khung ${a.framed ? 'xong' : 'KHÔNG thấy mốc'} · khối va chạm ${a.vox ? 'xong' : 'chưa'} · đứng trong phủ: ${a.inside ? 'đúng' : 'SAI'} · lúc rời A (sau ${STAND_AT_A / 1000} s đứng): GPU texture ${(leftA.tex / MB).toFixed(1)} MB, hình học ${(leftA.buf / MB).toFixed(1)} MB`);
  rep.note(`đi thẳng ${A.name} → ${B.name} (cách nhau ${Math.round(distAB)} m): dựng khung ${c.framed ? 'xong' : 'KHÔNG thấy mốc'} · khối va chạm ${c.vox ? 'xong' : 'chưa'} · đứng trong phủ: ${c.inside ? 'đúng' : 'SAI'} · quãng đường (${c.samples} mẫu vị trí) gần nhất cách Sơn Môn ${c.nearBase == null ? '?' : Math.round(c.nearBase) + ' m'} · chờ ${Math.round(C.st.ms / 1000)} s (${C.st.stable ? 'yên' : 'CÒN NHÍCH'})`);
  rep.note(`B khi tới từ Sơn Môn:   ${fmtSnap(D.s)}`);
  rep.note(`B khi tới từ ${A.name}: ${fmtSnap(C.s)}`);
  rep.note(`chênh (từ A − từ Sơn Môn): ${fmtDelta(D.s, C.s)}`);

  // ── điều kiện ──
  const okTrip = d.framed && d.vox && d.inside && a.framed && a.vox && a.inside && c.framed && c.vox && c.inside && back;
  rep.check(okTrip, 'phép đo hợp lệ: cả hai lần tới B phủ đều dựng trọn và đứng trong phủ; A dựng trọn; lúc về Sơn Môn phủ B đã gỡ khỏi cảnh', `phép đo không hợp lệ: tới B (thẳng) dựng=${d.framed}/va chạm=${d.vox}/trong phủ=${d.inside} · về Sơn Môn đã gỡ=${back} · A dựng=${a.framed}/${a.vox}/${a.inside} · tới B (xiên) dựng=${c.framed}/${c.vox}/${c.inside}`);
  const inA = Math.hypot(posA[0] - A.x, posA[1] - A.z) <= 300;
  rep.check(inA && builtA > built0 && c.nearBase != null && c.nearBase > 1000, `chặng A → B là đi thẳng: lúc xuất phát người chơi đứng trong ${A.name} (phủ đang dựng: ${builtA - built0} khuôn viên), đường đi không đi ngang Sơn Môn (gần nhất ${c.nearBase == null ? '?' : Math.round(c.nearBase)} m)`, `chặng A → B không phải đi thẳng: đứng trong A=${inA}, khuôn viên đang dựng=${builtA - built0}, đường đi gần Sơn Môn nhất ${c.nearBase == null ? '?' : Math.round(c.nearBase)} m`);
  rep.check(D.st.stable && C.st.stable, 'cả hai số đo ở B đều đứng yên sau khi chờ (không còn nhích)', `số đo chưa đứng yên sau ${Math.round(Math.max(D.st.ms, C.st.ms) / 1000)} s (${D.st.stable ? '' : 'lần thẳng còn nhích '}${!D.st.stable && !C.st.stable ? ', ' : ''}${C.st.stable ? '' : 'lần xiên còn nhích'}) — không kết luận được`);
  const gpu = (s) => s.glTex + s.glBuf;
  const over = [];
  if (gpu(C.s) - gpu(D.s) > TOL_GPU) over.push(`texture + hình học GPU giữ thêm ${mbSigned(gpu(C.s) - gpu(D.s))} MB`);
  if (C.s.glTex - D.s.glTex > TOL_GPU) over.push(`riêng texture GPU ${mbSigned(C.s.glTex - D.s.glTex)} MB`);
  if (C.s.glBuf - D.s.glBuf > TOL_GPU) over.push(`riêng hình học GPU ${mbSigned(C.s.glBuf - D.s.glBuf)} MB`);
  if (C.s.cpuTex - D.s.cpuTex > TOL_CPU) over.push(`texture CPU ${mbSigned(C.s.cpuTex - D.s.cpuTex)} MB`);
  // heap JS sau dọn rác: chốt thêm «giữ dữ liệu điểm ảnh trong heap JS — đối tượng, mảng thường» (thoát phép đếm canvas + bitmap); ĐỆM NHỊ PHÂN (ArrayBuffer) nằm ngoài heap JS nên không đo được; đo mã cũ 13/12: +0,1 MB
  if (!(D.s.heap > 0 && C.s.heap > 0)) over.push('không đọc được byte heap JS — không kết luận được, chạy lại lúc máy rảnh');
  else if (C.s.heap - D.s.heap > TOL_HEAP) over.push(`byte heap JS sau dọn rác ${mbSigned(C.s.heap - D.s.heap)} MB`);
  rep.check(over.length === 0,
    `đi thẳng từ ${A.name} sang ${B.name} không để lại tài nguyên của ${A.name}: ở ${B.name} GPU ${mbSigned(gpu(C.s) - gpu(D.s))} MB (texture ${mbSigned(C.s.glTex - D.s.glTex)}, hình học ${mbSigned(C.s.glBuf - D.s.glBuf)}), texture CPU ${mbSigned(C.s.cpuTex - D.s.cpuTex)} MB, heap JS ${mbSigned(C.s.heap - D.s.heap)} MB — cho phép ≤ +${TOL_GPU / MB} MB GPU, +${TOL_CPU / MB} MB CPU, +${TOL_HEAP / MB} MB heap`,
    `ở ${B.name} khi tới từ ${A.name} giữ thêm so với khi tới từ Sơn Môn: ${over.join(' · ')} (cho phép ≤ +${TOL_GPU / MB} MB GPU từng phần và tổng, ≤ +${TOL_CPU / MB} MB CPU, ≤ +${TOL_HEAP / MB} MB heap sau dọn rác)`);
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong lúc đi', net.pageErrors.slice(0, 3).join(' | '));
}, { limitMs: 470000 });
