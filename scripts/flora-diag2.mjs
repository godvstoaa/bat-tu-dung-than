// ============================================================================
//  CHẨN ĐOÁN «LÁ 3D KHÔNG THẤY» — tách lỗi ở khâu ĐỈNH (đặt / co khe) hay khâu MÀU (atlas / ánh sáng).
//  Chạy trên server có móc cỏ (5306):  node scripts/flora-diag2.mjs [url] [x] [z]
//  1. đi tới điểm, ĐỢI trường nướng xong thật (uReady = 1, tâm trường gần người chơi);
//  2. chép công thức vertex shader sang JS: đếm khe lá còn sống (co > 0,5) quanh chân, so cao độ gốc với nền;
//  3. ghi đè vật liệu lá = màu đỏ tươi phát sáng, không atlas → đọc ngược pixel: có mảnh lá nào tới màn hình không;
//  4. ảnh: bình thường · lá neon · lá neon + ẩn mọi lưới nền (thấy lá bị chôn dưới nền).
//  Kết quả: output/flora-char-2026-11-25/engine/diag2/{report.json, *.png}
// ============================================================================
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5306/game.html';
const X = Number(argv.find((a) => /^-?\d+(\.\d+)?$/.test(a) && !a.startsWith('http')) ?? 2180), Z = argv.filter((a) => /^-?\d+(\.\d+)?$/.test(a)).length > 1 ? Number(argv.filter((a) => /^-?\d+(\.\d+)?$/.test(a))[1]) : 0;
const OUT = 'output/flora-char-2026-11-25/engine/diag2';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
try {
  await page.goto(URL_, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#hq-gate button', { timeout: 120000 });
  if (await page.$('#hq-gate input[name=date]')) {
    const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
    if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
  }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
  await go.first().waitFor({ timeout: 30000 }); await go.first().click();
  await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 }); // có renderer VÀ màn nạp đã ẩn (màn nạp bị ẩn một tích tắc ngay sau cú bấm cổng)
  await page.waitForTimeout(1500);
  const XZ = argv.includes('--here') ? await page.evaluate(() => { const p = window.__flora.__dbg.U.uPlayer.value; return [p.x, p.z]; }) : [X, Z];
  if (!argv.includes('--here')) { // như shot-flora.mjs: đặt giờ + dời lớp hướng dẫn rồi mới đi; in lý do bị chặn nếu có
    await page.evaluate(() => window.__hq.renderer.setDebugHour?.(10));
    await page.waitForTimeout(3000);
    const tv = await page.evaluate(([x, z]) => { document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()); const b = window.__hq.api.fastTravelBlockReason?.(); const ok = window.__hq.api.travel(x, z, 'chụp'); return { ok, block: b || null }; }, XZ);
    console.log('travel:', JSON.stringify(tv));
    await page.waitForTimeout(4000);
  }
  const t0 = Date.now();
  const waited = await page.evaluate(async ([x, z]) => {
    const t0 = performance.now();
    while (performance.now() - t0 < 60000) {
      const f = window.__flora?.stats?.().field;
      if (f && !f.busy && f.bakes > 0 && Math.hypot(f.centre[0] - x, f.centre[1] - z) < 18) return Math.round(performance.now() - t0);
      await new Promise((r) => setTimeout(r, 100));
    }
    return -1;
  }, XZ);
  const report = { url: URL_, at: XZ, waitFieldMs: waited, wallMs: Date.now() - t0 };
  // ---- 2. chép công thức vertex shader sang JS, đếm khe còn sống
  report.cpu = await page.evaluate(async ([x, z]) => {
    const F = window.__flora, D = F.__dbg, U = D.U, R = window.__hq.renderer;
    const C = await import('/src/game/flora/flora-core.js');
    const cam = R.camera.position, P = R.player || null;
    const U_ = U, org = U_.uFieldOrigin.value, size = U_.uFieldSize.value, res = U_.uRes.value, Cc = U_.uCenter.value, buf = D.baker.buf;
    const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const rows = [];
    for (const p of D.parts) {
      if (p.kind !== 'blade') continue;
      const g = p.mesh.geometry, ia = g.getAttribute('aInst'), arr = ia.data.array, st = ia.data.stride, off = ia.offset, ring = g.getAttribute('aRing').array;
      const n = g.instanceCount, sp = p.spec[0], out = { node: p.node, sp, n, max: g._maxInstanceCount ?? null, alive: 0, near3: 0, sumKeep: 0, sumEdge: 0, sumNear: 0, above: 0, below: 0, maxDy: 0, minDy: 0, holdMin: 1, holdMax: 0 };
      const fld = [0, 0, 0, 0], pt = [0, 0];
      for (let i = 0; i < n; i++) {
        const q = i * st + off, ax = arr[q], az = arr[q + 1], hold = arr[q + 2];
        const half = 0.5 * ring[1];
        const rx = ((((ax - Cc.x + half) % ring[1]) + ring[1]) % ring[1]) - half, rz = ((((az - Cc.z + half) % ring[1]) + ring[1]) % ring[1]) - half;
        const wx = Cc.x + rx, wz = Cc.z + rz;
        C.sampleField(buf, res, org.x, org.y, size, wx, wz, fld);
        C.patch2(wx, wz, pt);
        const open = 1 - (fld[3] >= 0.5 ? 1 : 0);
        const want = sp < 0.5 ? 1 - 0.8 * open + 0.8 * open * (0.18 + 0.82 * ss(0.28, 0.50, pt[0]))
          : sp < 1.5 ? open * ss(0.40, 0.60, pt[1]) : open * ss(0.56, 0.74, pt[1]) * (1 - ss(0.20, 0.55, fld[2]));
        const keep = ss(hold - 0.06, hold + 0.06, fld[1] * want), edge = 1 - ss(ring[0] * 0.72, ring[0], Math.hypot(rx, rz));
        const near = ss(ring[2], ring[3], Math.hypot(wx - cam.x, wz - cam.z) + Math.max(0, cam.y - fld[0] - 1.2));
        out.holdMin = Math.min(out.holdMin, hold); out.holdMax = Math.max(out.holdMax, hold);
        if (keep * edge * near > 0.5) { out.alive++; out.sumKeep += keep; out.sumEdge += edge; out.sumNear += near; }
        if (Math.hypot(wx - x, wz - z) < 3 && keep > 0.5) {
          out.near3++;
          const dy = fld[0] - R.groundY(wx, wz, 1);
          if (dy >= -0.03) out.above++; else out.below++;
          out.maxDy = Math.max(out.maxDy, dy); out.minDy = Math.min(out.minDy, dy);
        }
      }
      const pos = g.getAttribute('position'); g.computeBoundingBox();
      const bb = g.boundingBox;
      out.bb = [bb.min.toArray().map((v) => +v.toFixed(3)), bb.max.toArray().map((v) => +v.toFixed(3))];
      out.attrs = Object.keys(g.attributes).join(',');
      out.h = +p.h.toFixed(3); out.y0 = +p.y0.toFixed(3); out.spec = p.spec.map((v) => +v.toFixed(3)); out.ring = Array.from(ring.slice(0, 4));
      rows.push(out);
    }
    return { rows, u: { ready: U_.uReady.value, center: U_.uCenter.value.toArray().map((v) => +v.toFixed(2)), player: U_.uPlayer.value.toArray().map((v) => +v.toFixed(2)), origin: U_.uFieldOrigin.value.toArray().map((v) => +v.toFixed(2)), size, res, turf: U_.uTurf.value.toArray() }, cam: cam.toArray().map((v) => +v.toFixed(2)), fieldTex: { type: U_.uField.value.type, fmt: U_.uField.value.format, img: U_.uField.value.image?.width, ver: U_.uField.value.version }, stats: F.stats(),
      // chi tiết: 10 khe đầu của lawn_0 (mọi thành phần) + thống kê bộ đệm trường + so với bộ mẫu vùng gọi thẳng
      detail: (() => {
        const p = D.parts.find((q) => q.node === 'flora_lawn_0'); if (!p) return null;
        const g = p.mesh.geometry, ia = g.getAttribute('aInst'), arr = ia.data.array, st = ia.data.stride, off = ia.offset, ring = g.getAttribute('aRing').array;
        const ss2 = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
        const fld = [0, 0, 0, 0], pt = [0, 0], tmp = [0, 0, 0, 0], rows2 = [];
        for (let i = 0; i < 10; i++) {
          const q = i * st + off, ax = arr[q], az = arr[q + 1], hold = arr[q + 2], half = 0.5 * ring[1];
          const rx = ((((ax - Cc.x + half) % ring[1]) + ring[1]) % ring[1]) - half, rz = ((((az - Cc.z + half) % ring[1]) + ring[1]) % ring[1]) - half;
          const wx = Cc.x + rx, wz = Cc.z + rz;
          C.sampleField(buf, res, org.x, org.y, size, wx, wz, fld); C.patch2(wx, wz, pt);
          D.zones.sample(wx, wz, tmp);
          const open = 1 - (fld[3] >= 0.5 ? 1 : 0), want = 1 - 0.8 * open + 0.8 * open * (0.18 + 0.82 * ss2(0.28, 0.50, pt[0]));
          rows2.push({ ax: +ax.toFixed(2), az: +az.toFixed(2), hold: +hold.toFixed(2), rx: +rx.toFixed(2), rz: +rz.toFixed(2), fld: fld.map((v) => +v.toFixed(3)), direct: tmp.map((v) => +v.toFixed(3)), patch: pt.map((v) => +v.toFixed(2)), want: +want.toFixed(2), keep: +ss2(hold - 0.06, hold + 0.06, fld[1] * want).toFixed(2), len: +Math.hypot(rx, rz).toFixed(2) });
        }
        let dens = 0, nan = 0, hs = 0, cnt = 0; for (let k = 0; k < buf.length; k += 4) { cnt++; if (buf[k + 1] > 0.5) dens++; if (Number.isNaN(buf[k])) nan++; hs += buf[k]; }
        // bản đồ mật độ thô (mỗi ký tự = 4×4 ô ≈ 2,2 m): '#' dày · '+' vừa · '.' thưa · ' ' trống · '@' ô chứa người chơi
        const pi = Math.min(res - 1, Math.max(0, Math.floor(((U_.uPlayer.value.x - org.x) / size) * res))), pj = Math.min(res - 1, Math.max(0, Math.floor(((U_.uPlayer.value.z - org.y) / size) * res)));
        const map = [];
        for (let j = 0; j < res; j += 4) { let s = ''; for (let i = 0; i < res; i += 4) { let m = 0, h = 0; for (let dj = 0; dj < 4; dj++) for (let di = 0; di < 4; di++) { const k = ((j + dj) * res + (i + di)) * 4; m = Math.max(m, buf[k + 1]); h = buf[k]; } const at = pi >= i && pi < i + 4 && pj >= j && pj < j + 4; s += at ? '@' : m > 0.75 ? '#' : m > 0.25 ? '+' : m > 0.02 ? '.' : ' '; } map.push(s); }
        const line = []; for (let k = -8; k <= 8; k++) { const r = D.zones.sample(Cc.x + k, Cc.z, tmp); line.push(`${k > 0 ? '+' : ''}${k}:${r[1] > 0 ? r[1].toFixed(2) : '0'}/${r[0].toFixed(2)}`); }
        return { inst: { stride: st, offset: off, len: arr.length, arr0: Array.from(arr.slice(0, 8)).map((v) => +v.toFixed(3)) }, rows: rows2, buf: { cells: cnt, dense: dens, nan, meanH: +(hs / cnt).toFixed(3), baked: { ...D.baker.baked }, stat: { ...D.baker.stat }, cell: [pi, pj], map, line, atPlayer: (() => { const r = D.zones.sample(Cc.x, Cc.z, tmp); return r.map((v) => +v.toFixed(3)); })() } };
      })() };
  }, XZ);
  // ---- 3–4. lá neon: vật liệu lá mất atlas, phát sáng đỏ; rồi ẩn mọi lưới nền
  const g0 = await page.evaluate(() => { const R = window.__hq.renderer; const g = R.groundY(R.camera.position.x, R.camera.position.z, 1); return [R.camera.position.x, g, R.camera.position.z]; });
  await page.evaluate(([x, g, z]) => window.__hq.renderer.setDebugCam({ pos: [x, g + 1, z - 4], look: [x, g + 0.25, z] }), g0);
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()));
  await page.screenshot({ path: `${OUT}/low-normal.png` });
  const neon = await page.evaluate(() => {
    const F = window.__flora, D = F.__dbg, R = window.__hq.renderer, m = D.mats.blade;
    const keep = { map: m.map, color: m.color.getHex(), emissive: m.emissive.getHex(), tone: m.toneMapped };
    m.map = null; m.color.set(0xff0040); m.emissive.set(0xff0040); m.toneMapped = false; m.needsUpdate = true;
    const count = () => {
      const gl = R.webgl.getContext(), w = R.webgl.domElement.width, h = R.webgl.domElement.height;
      R.webgl.setRenderTarget(null); R.webgl.render(R.scene, R.camera);
      const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let c = 0, minY = h, maxY = 0, minX = w, maxX = 0;
      for (let i = 0, y = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (px[i] > 120 && px[i + 1] < 60 && px[i + 2] > 40 && px[i + 2] < 140) { c++; if (y < minY) minY = y; if (y > maxY) maxY = y; if (x < minX) minX = x; if (x > maxX) maxX = x; }
      const info = R.webgl.info.render;
      return { px: c, w, h, box: c ? [minX, minY, maxX, maxY] : null, calls: info.calls, tris: info.triangles };
    };
    const a = count();
    window.__diagKeep = keep;
    return { keep, withGround: a };
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/low-neon.png` });
  const hidden = await page.evaluate(() => {
    const R = window.__hq.renderer, list = [];
    R.scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !/flora/.test(o.name) && o.visible && o.parent?.name !== 'flora') { o.geometry?.computeBoundingSphere?.(); const r = o.geometry?.boundingSphere?.radius || 0; if (r > 12) { list.push(o); o.visible = false; } } });
    window.__diagHidden = list;
    const gl = R.webgl.getContext(), w = R.webgl.domElement.width, h = R.webgl.domElement.height;
    R.webgl.setRenderTarget(null); R.webgl.render(R.scene, R.camera);
    const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let c = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 120 && px[i + 1] < 60 && px[i + 2] > 40 && px[i + 2] < 140) c++;
    return { hidden: list.length, px: c };
  });
  await page.screenshot({ path: `${OUT}/low-neon-noground.png` });
  await page.evaluate(() => {
    const m = window.__flora.__dbg.mats.blade, k = window.__diagKeep;
    for (const o of window.__diagHidden || []) o.visible = true;
    m.map = k.map; m.color.setHex(k.color); m.emissive.setHex(k.emissive); m.toneMapped = k.tone; m.needsUpdate = true;
  });
  report.neon = neon; report.noGround = hidden;
  report.errs = errs.slice(0, 8);
  writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
  const c = report.cpu;
  console.log(`đợi trường ${report.waitFieldMs} ms · uReady ${c.u.ready} · center ${c.u.center} · player ${c.u.player} · cam ${c.cam}`);
  console.log(`fieldTex ${JSON.stringify(c.fieldTex)} · stats calls ${c.stats.calls} tris ${c.stats.tris} inst ${c.stats.instances}`);
  for (const r of c.rows) console.log(`${r.node.padEnd(15)} sp ${r.sp} khe ${r.n} sống ${r.alive} (gần 3 m ${r.near3}: trên nền ${r.above} / dưới ${r.below}, dy ${r.minDy.toFixed(2)}..${r.maxDy.toFixed(2)}) hold ${r.holdMin.toFixed(2)}..${r.holdMax.toFixed(2)} h ${r.h} y0 ${r.y0} ring ${JSON.stringify(r.ring.map((v) => +v.toFixed(2)))}`);
  if (c.detail) {
    console.log(`aInst ${JSON.stringify(c.detail.inst)} · buf ${JSON.stringify({ ...c.detail.buf, map: undefined, line: undefined })}`);
    console.log(`  dọc x qua tâm: ${c.detail.buf.line.join(' ')}`);
    console.log(c.detail.buf.map.join('\n'));
    for (const r of c.detail.rows) console.log(`  khe ax ${r.ax} az ${r.az} hold ${r.hold} → rel ${r.rx},${r.rz} trường ${JSON.stringify(r.fld)} thẳng ${JSON.stringify(r.direct)} mảng ${JSON.stringify(r.patch)} want ${r.want} keep ${r.keep} len ${r.len}`);
  }
  console.log(`NEON (có nền): pixel ${neon.withGround.px}/${neon.withGround.w}×${neon.withGround.h} hộp ${JSON.stringify(neon.withGround.box)} calls ${neon.withGround.calls} tris ${neon.withGround.tris}`);
  console.log(`NEON (ẩn ${hidden.hidden} lưới nền lớn): pixel ${hidden.px}`);
  if (errs.length) console.log('lỗi trang:', errs.slice(0, 5).join(' | '));
} catch (e) { console.error('LỖI:', e.message); errs.push('fatal: ' + e.message); }
await browser.close();
