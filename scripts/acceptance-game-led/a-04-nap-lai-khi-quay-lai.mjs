// ============================================================================
//  a-04 — VẬT ĐƯỢC NẠP LẠI KHI QUAY LẠI NƠI ĐÓ: khung hình của một nơi lúc GHÉ LẠI (sau khi nơi đó
//         đã được gỡ khỏi cảnh vì đi xa) phải giống lúc GHÉ ĐẦU, và lượng vật vẽ ra không giảm.
//
//  Kịch bản (giả lập iPhone 13 Pro, bản dev của chính cây đang kiểm):
//    · tiên phủ 290 và tiên phủ 286 (mỗi phủ 2 góc): ghé (đợi dựng trọn) → bắt khung → về Sơn Môn cho phủ gỡ
//      khỏi cảnh (số khuôn viên đang dựng về lại như trước) → ghé lại → bắt lại.
//    · phố Anh Hoa Lý (cách Sơn Môn ~1,7 km, 1 góc): ghé → bắt khung → về Sơn Môn (vật của phố bị dỡ khỏi
//      cảnh — đếm vật của phố còn trong cảnh) → ghé lại → bắt lại.
//  Khung so = KHUNG THẬT trên màn hình (vòng lặp của game vẽ qua composer; không dùng snapshot() bỏ hậu kỳ).
//  Mỗi ảnh = GÓI 20 khung liên tiếp ở cùng góc: trung vị theo từng điểm ảnh (thứ đang nhích rơi ra ngoài) và
//  đánh dấu điểm đang nhích để không so. Camera cố định (setDebugCam). Cảnh đặt ở cùng một «thời điểm» ở cả hai
//  lần ghé: đồng hồ trang ghim 12:00 trưa một ngày cố định, ánh sáng trưa (setDebugHour 12), pha hoạt ảnh (gió,
//  nước, mây) ghim đứng yên trong lúc vẽ; lựa chọn đồ hoạ đã lưu = «vừa» để game không tự hạ bậc theo tải.
//  «Giống» = đúng mọi điều kiện của _a-lib.mjs judge: cùng cỡ khung vẽ, game không tự hạ theo tải (đang hạ =
//  phép đo không hợp lệ → rớt, chạy lại lúc máy rảnh); điểm đang nhích không nhiều hơn quá 10 % màn hình; số toàn
//  ảnh (sáng ≤ 1,5 %, tương phản ≤ 4 %, bão hoà ≤ 8 %, nét ≤ 10 %); trên điểm đứng yên: không vùng 80×60 điểm
//  ảnh nào lệch trung bình ≥ 20/255 hay có ≥ 800/4800 điểm lệch > 40/255, ≤ 0,5 % điểm lệch > 40/255, lệch
//  trung bình ≤ max(3 × sàn nhiễu, 3/255). SÀN NHIỄU = hai lần bắt cùng góc cách 3 s lúc GHÉ ĐẦU.
//  (ngưỡng «vùng lệch trung bình» là 20 chứ không phải 12: giữa hai lần ghé cách nhau vài phút, dải chân trời xa
//  của chính mã cũ nhích tới 12,6 — xem hiệu chỉnh ở _a-lib.mjs LIM).
//  «Lượng vật vẽ ra KHÔNG GIẢM» = số đo của chính game cho một khung vẽ trọn (renderer.frameStats, đọc KHÔNG kèm
//  lượt đổ bóng — game tự thưa nhịp bóng theo fps) lúc ghé lại ≥ 0,94 lần lúc ghé đầu; lệnh vẽ cũng thế. Chỉ đòi
//  không giảm: «vật bị thiếu» làm lượng vẽ giảm; lượng vẽ tăng ở lần ghé lại là việc của phép đo bộ nhớ (a-01),
//  không phải «thiếu vật» — chính mã cũ ở phủ 290 đã vẽ gấp đôi lúc ghé lại mà ảnh không đổi.
//  Quay lại một tiên phủ mà 70 s không thấy mốc «khối va chạm xong» → rớt ngay ở dòng riêng, không bắt khung ở một cảnh
//  dở. Dòng ấy TÁCH «quá chậm» khỏi «thiếu vật»: đếm vật của phủ trong cảnh — đủ như lần ghé đầu (≥ 90 %) thì báo
//  «QUÁ CHẬM … không kết luận được: chạy lại lúc máy rảnh»; thiếu vật thì báo «phủ không được dựng lại trọn».
//  GHÉ LẠI PHỐ: sau khi đủ 18 s và cảnh lặng, chờ thêm (tối đa 45 s kể từ lúc đi) cho số vật của phố trở lại ≥ 90 % lúc
//  ghé đầu (dòng kiểm riêng) rồi mới bắt khung — 13/12 có MỘT lần ở chính mã cũ (17:55, máy rảnh, chạy song song một phép
//  đo khác) cả dải nhà phố không được nạp lại khi ghé lại: 356 lệnh vẽ thay vì 398, 11,45 % điểm ảnh lệch > 40/255;
//  các lần khác (kể cả lần dò riêng 18:00) phố dựng lại đủ sau ~5–10 s. Kèm in nhật ký sập («dọn mô hình», «dựng villa»…)
//  quanh hai lần ghé để soi cơ chế.
//  Mã CHƯA sửa 13/12 với BẢN CUỐI này (máy rảnh, chạy song song một phép đo khác): 18:12 → 32 đạt / 0 không đạt (348 s);
//  18:28 → 32 đạt / 0 không đạt (330 s) — cả 5 góc lúc ghé lại vẽ y hệt lúc ghé đầu (1.254.126 / 1.618.806 / 1.126.434 /
//  1.695.867 / 1.879.361 tam giác; 313 / 346 / 241 / 584 / 398 lệnh vẽ), phố nạp lại đủ 389 vật sau 21 s.
//  ĐỘT BIẾN trên bản sao mã gốc — lần DỰNG LẠI một tiên phủ thì giấu một nửa số vật ngay trên tổ gốc của phủ (m4, 18:43 với
//  bản cuối này, 349 s) → ĐỎ 8 dòng ở cả 4 góc tiên phủ: khung hình lúc ghé lại khác lúc ghé đầu (10–26 % điểm ảnh lệch >
//  40/255) và lượng vật vẽ ra lúc ghé lại giảm còn 0,30–0,79 lần (313 → 103 lệnh vẽ ở tiên phủ 290; 24 đạt / 8 không đạt).
//  Phép so ảnh bắt được vật có ≥ ~800 điểm ảnh lệch > 40/255; vật nhỏ hơn phải giảm lượng vẽ ≥ 6 % mới thấy.
//  Ảnh bằng chứng khi khác nhau: os.tmpdir()/hq-game-led-a-evidence/a-04/.
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-04-nap-lai-khi-quay-lai.mjs
// ============================================================================
import { runCheck, newIphonePage, enterWorld, sleep, travel, waitCrumb, crumbs, playerWorld, builtCount, heavenPlots, plotArrival, setView, waitDrawStable, settle, PRESERVE_SRC, QUALITY_MID, pinRenderTime, captureStack, guardCapture, compareCaptures, judge, fmtFloor, stateMismatch, stateRest, checkSameImage, drawStats } from './_a-lib.mjs';

const TRI_LO = 0.94, CALL_LO = 0.94;   // lượng vẽ lúc ghé lại được ít nhất là bao nhiêu lần lúc ghé đầu
const FLOOR_GAP = 3000;
const STREET_R = 400;   // bán kính quanh giữa phố để đếm vật của phố còn trong cảnh

/** số vật (mạng lưới / điểm / tuyến / sprite) của cảnh có tâm bao tròn trong bán kính r quanh (x, z) */
const nearCount = (page, x, z, r) => page.evaluate(([x, z, r]) => {
  let n = 0;
  window.__hq.renderer.scene.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.geometry) return;
    try { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const c = o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); if (Math.hypot(c.x - x, c.z - z) <= r) n++; } catch (e) { /* */ }
  });
  return n;
}, [x, z, r]);
/** nhật ký sập của trang: { t0, crumbs } (để ghi lại lúc game dọn mô hình / dựng lại nhà quanh mỗi lần ghé phố) */
const logInfo = (page) => page.evaluate(() => { const lg = JSON.parse(localStorage.getItem('huyenquan:crashlog') || '{}'); return { t0: lg.t0 ?? null, crumbs: lg.crumbs || [] }; });
/** các dòng nhật ký MỚI (bỏ nhịp) kể từ danh sách `since`, giờ tính từ mốc trang tRefMs (Date.now() của trang) */
const logWatch = async (page, since, tRefMs) => {
  const lg = await logInfo(page);
  return { all: lg.crumbs, list: lg.crumbs.filter((x) => !since.includes(x) && !/^[\d.]+s nhịp/.test(x)).map((c) => { const m = /^([\d.]+)s (.*)$/.exec(c); return `+${m && Number.isFinite(tRefMs) ? (Number(m[1]) - (tRefMs - lg.t0) / 1000).toFixed(1) : '?'}s ${m ? m[2] : c}`.slice(0, 90); }) };
};
const pageNow = (page) => page.evaluate(() => Date.now());
const RELOAD_MIN = 0.9;    // lúc ghé lại phố, số vật của phố phải trở lại ít nhất bao nhiêu lần lúc ghé đầu
const RELOAD_MAX_S = 45;   // … chờ tối đa bao nhiêu giây kể từ lúc đi ghé lại

await runCheck('a-04 — vật được nạp lại khi quay lại nơi đó (ảnh lần ghé lại giống lần ghé đầu)', async ({ rep, R }) => {
  const srv = await R.devServer();
  const { page, net } = await newIphonePage(R, { initScripts: [PRESERVE_SRC], storage: QUALITY_MID, fixedClock: true });
  await enterWorld(page, srv.base);
  const base = await playerWorld(page);
  const plots = await heavenPlots();
  if (!rep.check(await page.evaluate(() => (window.__hqAccPreserved || 0) > 0), 'ngữ cảnh WebGL của game giữ lại khung đã vẽ (đọc được khung thật trên màn hình)', 'ngữ cảnh WebGL không giữ khung — không đọc được khung hình')) return;
  if (!rep.check(await pinRenderTime(page), 'ghim được thời điểm hoạt ảnh của cảnh (móc renderer.frame của game)', 'không ghim được thời điểm hoạt ảnh (window.__hq.renderer.frame không phải hàm game đang gọi) — hai lần bắt không lặp lại được, không so được')) return;
  const PHO = { x: -1679, z: -81, name: 'Anh Hoa Lý' };
  const viewsOfPlot = (P) => {
    const A = plotArrival(P), dx = P.x - A[0], dz = P.z - A[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, px = -uz, pz = ux;
    return [
      { id: `phu${P.h}-san-chinh`, cam: { pos: [A[0] + ux * 50, 8, A[1] + uz * 50], look: [P.x, 5, P.z] } },
      { id: `phu${P.h}-tu-tren-xuong`, cam: { pos: [P.x + px * 190, 75, P.z + pz * 190], look: [P.x, 0, P.z] } },
    ];
  };
  const places = [];
  for (const h of [290, 286]) { const P = plots.find((p) => p.h === h); if (P) places.push({ kind: 'plot', h, P, at: plotArrival(P), views: viewsOfPlot(P) }); else rep.fail(`không tìm thấy tiên phủ ${h} trong danh sách của game — không có nơi để ghé / ghé lại`); }
  places.push({ kind: 'street', at: [PHO.x, PHO.z], views: [{ id: 'pho-anh-hoa-ly', cam: { pos: [PHO.x + 12, 6, PHO.z + 16], look: [PHO.x, 3, PHO.z] } }] });
  const street0 = await nearCount(page, PHO.x, PHO.z, STREET_R);

  /** một gói khung ở góc hiện tại (kèm lỗi nếu không bắt được) */
  const snap = async () => { try { return { cap: await captureStack(page) }; } catch (e) { return { bad: `không bắt được gói khung — ${e && e.message ? String(e.message).slice(0, 160) : e}` }; } };
  /** bắt khung ở các góc của một nơi: mỗi góc một gói khung + số đo lượng vẽ; withFloor → thêm một lần bắt cách 3 s để lấy sàn nhiễu */
  const shoot = async (vs, withFloor) => {
    const out = [];
    for (const v of vs) {
      await setView(page, { ...v.cam, hour: 12 }); await waitDrawStable(page);
      const s1 = await snap(), draw = await drawStats(page, 5);
      const row = { id: v.id, cap: s1.cap, draw, bad: s1.bad || guardCapture(s1.cap) || stateRest(s1.cap) };
      if (withFloor && !row.bad) {
        await sleep(FLOOR_GAP);
        const s2 = await snap();
        row.bad = row.bad || s2.bad || stateRest(s2.cap) || stateMismatch(s1.cap, s2.cap);
        if (!row.bad) row.floor = compareCaptures(s1.cap, s2.cap);
      }
      out.push(row);
    }
    await setView(page, { pos: null }); // trả camera bám khách
    return out;
  };
  const home = async (built0) => {
    await travel(page, base[0], base[1], 'về Sơn Môn');
    let ok = false;
    for (let t = 0; t < 40 && !ok; t++) { const q = await playerWorld(page); if (Math.hypot(q[0] - base[0], q[1] - base[1]) < 2 && (await builtCount(page)) === built0) ok = true; else await sleep(500); }
    await sleep(8000); // cho khuôn viên / ô phố được gỡ hẳn
    return ok;
  };
  const compare = (first, again, where) => {
    for (const f of first) {
      const g = again.find((x) => x.id === f.id);
      const label = `«${f.id}» (${where})`;
      if (!g) { rep.fail(`${label}: không bắt được khung lúc ghé lại`); continue; }
      if (!rep.check(!f.bad && !g.bad, `${label}: phép bắt hợp lệ ở cả hai lần ghé`, `${label}: phép bắt không hợp lệ — lần ghé đầu: ${f.bad || 'ok'} · lần ghé lại: ${g.bad || 'ok'} — chạy lại lúc máy rảnh`)) continue;
      if (!f.floor) { rep.fail(`${label}: không có sàn nhiễu (hai lần bắt lúc ghé đầu không cùng trạng thái vẽ) — không kết luận được`); continue; }
      const fj = judge(f.floor);
      if (!rep.check(fj.ok, `${label}: lúc ghé đầu, cùng góc bắt hai lần cách 3 s thì giống nhau (${fmtFloor(f.floor)})`, `${label}: lúc ghé đầu, cùng góc bắt hai lần cách 3 s mà khung hình đã khác — ${fj.why.join('; ')} · ${fmtFloor(f.floor)}`)) continue;
      const sm = stateMismatch(f.cap, g.cap);
      if (!rep.check(!sm, `${label}: hai lần ghé ở cùng trạng thái vẽ (cỡ khung ${f.cap.w}×${f.cap.h}, không tự hạ theo tải)`, `${label}: ${sm} — phép so không hợp lệ (chạy lại lúc máy rảnh)`)) continue;
      rep.note(`${label}: ${fmtFloor(f.floor)}`);
      void checkSameImage(rep, 'a-04', f.id, `${label}: khung hình lúc ghé lại so với lúc ghé đầu`, f.cap, g.cap, f.floor);
      const rt = g.draw.tris / f.draw.tris, rc = g.draw.calls / f.draw.calls;
      rep.check(rt >= TRI_LO && rc >= CALL_LO,
        `${label}: lượng vật vẽ ra lúc ghé lại không giảm (tam giác ${f.draw.tris.toLocaleString('en-US')} → ${g.draw.tris.toLocaleString('en-US')} = ${rt.toFixed(2)}×, lệnh vẽ ${f.draw.calls} → ${g.draw.calls} = ${rc.toFixed(2)}×; cho phép ≥ ${TRI_LO})`,
        `${label}: lượng vật vẽ ra lúc ghé lại GIẢM — tam giác ${f.draw.tris.toLocaleString('en-US')} → ${g.draw.tris.toLocaleString('en-US')} (${rt.toFixed(2)}×), lệnh vẽ ${f.draw.calls} → ${g.draw.calls} (${rc.toFixed(2)}×) (cho phép ≥ ${TRI_LO}) — vật bị thiếu khi nạp lại`);
    }
  };

  const built0 = await builtCount(page);
  const t0 = Date.now();
  await sleep(10000);
  for (const pl of places) {
    const tag = pl.kind === 'plot' ? `tiên phủ ${pl.h}` : `phố ${PHO.name}`;
    if (Date.now() - t0 > 400000) { rep.fail(`kịp đo ${tag} (script còn thời gian)`, `không kịp đo ${tag}: script đã chạy ${Math.round((Date.now() - t0) / 1000)} s — máy quá chậm hoặc game treo ở chặng trước (xem các dòng KHÔNG ĐẠT trên)`); continue; }
    // ── ghé đầu ──
    let before = null;
    if (pl.kind === 'plot') { before = await crumbs(page); await travel(page, pl.at[0], pl.at[1], `ghé ${tag}`); const tv = Date.now(); const vox = await waitCrumb(page, /khối va chạm xong/, { after: before, maxMs: 70000 }); pl.vox1 = !!vox; pl.ms1 = vox ? Date.now() - tv : null; await settle(page, 5000, 25000); pl.obj1 = await nearCount(page, pl.P.x, pl.P.z, 300); }
    else {
      let lgPrev = (await logInfo(page)).crumbs;
      pl.tGo1 = await pageNow(page);
      await travel(page, pl.at[0], pl.at[1], `ghé ${tag}`);
      await settle(page, 18000, 32000);
      const w = await logWatch(page, lgPrev, pl.tGo1); pl.log1 = w.list; lgPrev = w.all; pl.lg = lgPrev;
    }
    const pos1 = await playerWorld(page);
    const there1 = pl.kind === 'street' ? await nearCount(page, PHO.x, PHO.z, STREET_R) : null;
    if (pl.kind === 'street') pl.obj1 = there1;
    const S1 = await shoot(pl.views, true);
    // ── về Sơn Môn: nơi đó phải được gỡ khỏi cảnh ──
    const back = await home(built0);
    const thereHome = pl.kind === 'street' ? await nearCount(page, PHO.x, PHO.z, STREET_R) : null;
    if (pl.kind === 'street') { const w = await logWatch(page, pl.lg, pl.tGo1); pl.logH = w.list; pl.lg = w.all; }
    // ── ghé lại ──
    if (pl.kind === 'plot') {
      before = await crumbs(page); await travel(page, pl.at[0], pl.at[1], `ghé lại ${tag}`);
      const vox = await waitCrumb(page, /khối va chạm xong/, { after: before, maxMs: 70000 }); pl.vox2 = !!vox;
      if (!pl.vox2) {
        // không thấy mốc «khối va chạm xong» trong 70 s → cảnh còn dở: không bắt khung ở một cảnh dở, báo thẳng — nhưng TÁCH
        // «quá chậm» khỏi «thiếu vật»: đếm vật của phủ trong cảnh so với lần ghé đầu, và xem lần ghé đầu dựng mất bao lâu
        const n2 = await nearCount(page, pl.P.x, pl.P.z, 300), p2 = await playerWorld(page), there = Math.hypot(p2[0] - pl.P.x, p2[1] - pl.P.z) <= 300;
        const enoughObj = pl.obj1 != null && n2 >= 0.9 * pl.obj1;
        rep.fail(`quay lại ${tag} sau khi đã rời phủ: phủ được dựng lại TRỌN (thấy mốc «khối va chạm xong» trong 70 s)`, there && enoughObj
          ? `quay lại ${tag}: QUÁ CHẬM — 70 s mà chưa thấy mốc «khối va chạm xong» (lần ghé đầu thấy mốc sau ${pl.ms1 == null ? '?' : Math.round(pl.ms1 / 1000)} s) dù trong cảnh đã có ${n2} vật của phủ (lần ghé đầu ${pl.obj1}) — KHÔNG phải thiếu vật; máy đang chậm / mốc ghi muộn nên không kết luận được: chạy lại lúc máy rảnh`
          : `quay lại ${tag}: 70 s không thấy mốc «khối va chạm xong»${there ? '' : ' (người chơi không đứng trong phủ)'} và trong cảnh chỉ có ${n2} vật của phủ so với ${pl.obj1 ?? '?'} lúc ghé đầu — phủ không được dựng lại trọn: vật của phủ không được nạp lại${net.pageErrors.length ? ` · lỗi JavaScript: ${String(net.pageErrors[net.pageErrors.length - 1]).slice(0, 200)}` : ''}`);
        await setView(page, { pos: null });
        continue;
      }
      await settle(page, 5000, 25000);
    } else {
      // ghé lại phố: chờ cho đủ 18 s và cảnh lặng, rồi chờ thêm (tối đa ~45 s kể từ lúc đi) tới số vật của phố trở lại
      // ≥ 90 % lúc ghé đầu — 13/12 có một lần ở chính mã cũ (17:55) cả dải nhà phố không được nạp lại: 356 lệnh vẽ thay vì 398
      pl.tGo2 = await pageNow(page);
      await travel(page, pl.at[0], pl.at[1], `ghé lại ${tag}`);
      await settle(page, 18000, 32000);
      for (let t = 0; ; t++) { pl.obj2 = await nearCount(page, PHO.x, PHO.z, STREET_R); const el = ((await pageNow(page)) - pl.tGo2) / 1000; pl.reloadS = Math.round(el); if (pl.obj2 >= RELOAD_MIN * (pl.obj1 ?? Infinity) || el >= RELOAD_MAX_S) break; await sleep(1000); }
      const w = await logWatch(page, pl.lg, pl.tGo2); pl.log2 = w.list; pl.lg = w.all;
    }
    const pos2 = await playerWorld(page);
    const S2 = await shoot(pl.views, false);
    const inside = (p) => (pl.kind === 'plot' ? Math.hypot(p[0] - pl.P.x, p[1] - pl.P.z) <= 300 : Math.hypot(p[0] - PHO.x, p[1] - PHO.z) < 60);
    if (pl.kind === 'plot') {
      const built1 = pl.vox1 && (await builtCount(page)) > built0, built2 = pl.vox2 && (await builtCount(page)) > built0;
      rep.check(built1 && inside(pos1) && built2 && inside(pos2) && back, `phép đo hợp lệ (${tag}): dựng trọn ở cả hai lần ghé, đứng trong phủ, và lúc về Sơn Môn phủ đã gỡ khỏi cảnh`, `phép đo không hợp lệ (${tag}): ghé đầu dựng=${built1}/trong phủ=${inside(pos1)}, lúc về Sơn Môn phủ đã gỡ=${back}, ghé lại dựng=${built2}/trong phủ=${inside(pos2)}`);
    } else {
      rep.note(`${tag} (cách Sơn Môn ${Math.round(Math.hypot(PHO.x - base[0], PHO.z - base[1]))} m): vật của phố trong cảnh — trước khi đi ${street0}, lúc đứng ở phố ${there1}, lúc về Sơn Môn ${thereHome}`);
      rep.check(inside(pos1) && inside(pos2) && back && there1 >= 20 && thereHome <= Math.max(5, 0.2 * there1), `phép đo hợp lệ (${tag}): tới nơi ở cả hai lần ghé, về được Sơn Môn, và lúc ở Sơn Môn vật của phố đã bị dỡ khỏi cảnh (${there1} vật lúc ở phố → ${thereHome} lúc về Sơn Môn)`, `phép đo không hợp lệ (${tag}): tới=${inside(pos1)}, về=${back}, tới lại=${inside(pos2)}, vật của phố trong cảnh ${street0} → ${there1} (ở phố) → ${thereHome} (về Sơn Môn) — nơi này không được gỡ khỏi cảnh khi vắng mặt nên không có «nạp lại» để đo`);
      rep.note(`  nhật ký sập quanh hai lần ghé (bỏ nhịp; +giây tính từ lúc đi ghé đầu / lúc đi ghé lại) — ghé đầu: ${pl.log1?.join(' | ') || '(không có dòng mới)'} · về Sơn Môn rồi đi ghé lại: ${pl.logH?.join(' | ') || '(không có dòng mới)'} · ghé lại: ${pl.log2?.join(' | ') || '(không có dòng mới)'}`);
      rep.check(pl.obj2 >= RELOAD_MIN * there1, `${tag}: lúc ghé lại vật của phố được nạp lại đủ — đếm ${pl.obj2} vật sau ${pl.reloadS} s kể từ lúc đi (lúc ghé đầu ${there1} vật; đòi ≥ ${Math.round(RELOAD_MIN * 100)} %, chờ tối đa ${RELOAD_MAX_S} s)`, `${tag}: lúc ghé lại vật của phố KHÔNG được nạp lại đủ — chỉ đếm ${pl.obj2} vật sau ${pl.reloadS} s kể từ lúc đi ghé lại, lúc ghé đầu ${there1} vật (đòi ≥ ${Math.round(RELOAD_MIN * 100)} %)`);
    }
    compare(S1, S2, `${tag}, ghé lại sau khi gỡ`);
  }
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong lúc ghé / ghé lại', net.pageErrors.slice(0, 3).join(' | '));
}, { limitMs: 470000 });
