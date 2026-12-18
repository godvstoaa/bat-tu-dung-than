// Ngủ gục bàn (deskdoze, characters.js › hasDesk) — manifest MESHY-CREDIT §7.7.
// Dựng đúng bộ bàn của nội thất (pr_table_long rộng 1,15 m cao ≈ 0,75 m, ghế pr_chair cách tâm bàn 0,935 m như interior-build › tableSet).
// (1) ảnh: 4 rig ngồi ghế ở kiểu sit / deskdoze → output/meshy-integrate-2026-12-18/sit/desk.jpg
// (2) mô phỏng 10 phút: 8 người ngồi CÓ bàn, 8 người ngồi KHÔNG bàn → có bàn: dò thấy + có ngủ gục; không bàn: 0 lần deskdoze.
import { chromium } from 'playwright'; import sharp from 'sharp';
const OUT = 'output/meshy-integrate-2026-12-18/sit', RIGS = ['npc_thusinh', 'master', 'npc_dan', 'npc_hautra'];
const b = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await page.goto('http://localhost:5180/game.html', { waitUntil: 'domcontentloaded', timeout: 240000 });
await page.waitForSelector('#hq-gate button', { timeout: 120000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 240000 });
await page.waitForFunction(() => window.__hqFauna?.stats?.paddy, null, { timeout: 60000 });
await page.evaluate(() => { const P = window.__hqFauna.stats.paddy; window.__hq.api.travel(P.x + 26, P.z + 26, 'đo'); window.__hq.api.setDebugHour?.(10); window.__hq.renderer?.setDebugHour?.(10); });
await page.waitForTimeout(8000);
await page.evaluate(() => { window.__hq.api.setDebugHour?.(10); window.__hq.renderer?.setDebugHour?.(10); });
await page.waitForTimeout(1500);
const res = await page.evaluate(async (RIGS) => {
  const res = (re) => performance.getEntriesByType('resource').map((e) => e.name).find((u) => re.test(u));
  const C = await import(res(/\/src\/game\/characters\.js/) || '/src/game/characters.js'), A = await import(res(/\/src\/game\/assets\.js/) || '/src/game/assets.js'), THREE = await import(res(/\/deps\/three\.js/));
  const OB = await import('/src/game/obstacles.js'), TR = await import('/src/game/terrain.js');
  const R = window.__hq.renderer, sc = R.scene, gl = R.webgl;
  const fit = async (id, width) => { const g = await A.loadModel(id); const o = g.scene.clone(true); const bx = new THREE.Box3().setFromObject(o), sz = bx.getSize(new THREE.Vector3()); const k = width / Math.max(sz.x, sz.z); o.scale.multiplyScalar(k); o.position.y = -bx.min.y * k; const w = new THREE.Group(); w.add(o); return { w, h: sz.y * k }; };
  const P = window.__hqFauna.stats.paddy, TX = P.x + 26, TZ = P.z + 26; // điểm người chơi vừa dịch chuyển tới (đi được chắc chắn)
  const gY = (x, z) => { const h = TR.heightAt(x, z), p = OB.platformTop(x, z, h + 2); return p != null && p > h - 0.5 && p < h + 2.5 ? p : h; };
  const y0 = gY(TX, TZ); let sx = null, sz = null, fw = new THREE.Vector3();
  for (let k = 0; k < 24 && sx == null; k++) { const a = k * 0.785 + (k >> 3) * 0.39, d = 3 + (k >> 3) * 1; const x = TX + Math.cos(a) * d, z = TZ + Math.sin(a) * d; if (TR.walkable(x, z) && !OB.blockedStatic(x, z) && TR.heightAt(x, z) > TR.WATER + 0.3 && Math.abs(gY(x, z) - y0) < 0.3) { sx = x; sz = z; fw.set(x - TX, 0, z - TZ).normalize(); } }
  if (sx == null) { sx = TX + 3; sz = TZ; fw.set(1, 0, 0); }
  const y = gY(sx, sz), h0 = y;
  const face = Math.atan2(-fw.x, -fw.z); // ghế quay về phía camera, bàn ở trước mặt người ngồi
  const tbl = await fit('pr_table_long', 1.15), chair = await fit('pr_chair', 0.55);
  const fx = Math.sin(face), fz = Math.cos(face);
  tbl.w.position.set(sx + fx * 0.935, y, sz + fz * 0.935); tbl.w.rotation.y = face; sc.add(tbl.w);
  chair.w.position.set(sx, y, sz); chair.w.rotation.y = face; sc.add(chair.w); sc.updateMatrixWorld(true);
  const shots = [];
  { const w = []; for (const id of RIGS) w.push(await C.createCharacter(id)); await new Promise((r) => setTimeout(r, 15000)); for (const c of w) c.dispose(); } // làm nóng .anim/.anim2
  for (const id of RIGS) {
    const ch = await C.createCharacter(id); ch.obj.position.set(sx, y, sz); ch.obj.rotation.y = face; sc.add(ch.obj);
    await new Promise((r) => setTimeout(r, 6000));
    for (const n of ['sit', 'deskdoze']) {
      ch.setBase('sit'); ch.sitStyle(n); for (let k = 0; k < 40; k++) { ch.chairSit(0.45, k * 0.05); ch.update(0.05); }
      const cam = new R.camera.constructor(32, gl.domElement.width / gl.domElement.height, 0.05, 200);
      const sideX = Math.cos(face), sideZ = -Math.sin(face);
      cam.position.set(TX + fw.z * 1.2, y0 + 1.7, TZ - fw.x * 1.2); // đứng cạnh chỗ người chơi, nhìn ra bộ bàn ghế
      cam.lookAt(new THREE.Vector3(sx + fx * 0.35, y + 0.75, sz + fz * 0.35)); cam.updateMatrixWorld();
      if (!globalThis.__dbg) { globalThis.__dbg = { sx, sz, y, h0, cam: cam.position.toArray().map((v) => +v.toFixed(2)), tbl: tbl.w.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)), chr: ch.obj.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)), inScene: !!tbl.w.parent, gameCam: R.camera.position.toArray().map((v) => +v.toFixed(1)), tblVisible: tbl.w.visible }; }
      const bn = {}; ch.obj.updateMatrixWorld(true); ch.obj.traverse((o) => { if (o.isBone) bn[o.name] = o; }); const top = y + tbl.h, wp = (o) => o ? o.getWorldPosition(new THREE.Vector3()) : null;
      const hd = wp(bn.Head || bn.head || Object.values(bn).find((o) => /head$/i.test(o.name))), hl = wp(bn.LeftHand), hr = wp(bn.RightHand);
      const fwd = (v) => v ? +((v.x - sx) * fx + (v.z - sz) * fz).toFixed(2) : null;
      const stretch = () => { const r = [], va = new THREE.Vector3(), vb = new THREE.Vector3(), ra = new THREE.Vector3(), rb = new THREE.Vector3(); ch.obj.traverse((o) => { if (!o.isSkinnedMesh || !o.visible) return; const g = o.geometry, ix = g.index, P0 = g.attributes.position, nT = (ix ? ix.count : P0.count) / 3, step = Math.max(1, Math.floor(nT / 3000));
        const r1 = []; for (let t = 0; t < nT; t += step) for (let e = 0; e < 3; e++) { const i = ix ? ix.getX(t * 3 + e) : t * 3 + e, j = ix ? ix.getX(t * 3 + (e + 1) % 3) : t * 3 + (e + 1) % 3; ra.fromBufferAttribute(P0, i); rb.fromBufferAttribute(P0, j); const L0 = ra.distanceTo(rb); if (L0 < 1e-4) continue; o.getVertexPosition(i, va); o.getVertexPosition(j, vb); r1.push(va.distanceTo(vb) / L0); }
        const s1 = [...r1].sort((a, b) => a - b), m1 = s1[Math.floor(s1.length / 2)] || 1; for (const v of r1) r.push(v / m1); });
        r.sort((a, b) => a - b); const md = 1; return r.length ? { s99: +(r[Math.floor(r.length * 0.99)] / md).toFixed(2), s999: +(r[Math.floor(r.length * 0.999)] / md).toFixed(2), sMax: +(r[r.length - 1] / md).toFixed(2) } : {}; };
      const m = { ...stretch(), headTop: hd ? +(hd.y - top).toFixed(3) : null, headFwd: fwd(hd), handL: hl ? +(hl.y - top).toFixed(3) : null, handR: hr ? +(hr.y - top).toFixed(3) : null, handFwdL: fwd(hl), handFwdR: fwd(hr) };
      gl.render(sc, cam); shots.push({ id, n, clip: ch.clipNow()?.[0], m, img: gl.domElement.toDataURL('image/jpeg', 0.86) });
    }
    if (id === 'master') { // cận cảnh bên hông: khớp bàn tắt / bật (A/B)
      for (const off of [true, false]) {
        globalThis.__deskFitOff = off; ch.setBase('sit'); ch.sitStyle('deskdoze'); for (let k = 0; k < 40; k++) { ch.chairSit(0.45, k * 0.05); ch.update(0.05); }
        const cam = new R.camera.constructor(30, gl.domElement.width / gl.domElement.height, 0.05, 200), sX = Math.cos(face), sZ = -Math.sin(face);
        cam.position.set(sx + fx * 0.3 + sX * 3.2, y + 1.1, sz + fz * 0.3 + sZ * 3.2); cam.lookAt(new THREE.Vector3(sx + fx * 0.3, y + 0.75, sz + fz * 0.3)); cam.updateMatrixWorld();
        gl.render(sc, cam); shots.push({ id, n: off ? 'side-fit-off' : 'side-fit-on', clip: ch.clipNow()?.[0], m: {}, img: gl.domElement.toDataURL('image/jpeg', 0.86) });
      }
      globalThis.__deskFitOff = undefined;
    }
    ch.unseat(); sc.remove(ch.obj); ch.dispose();
  }
  // mô phỏng: 8 người cạnh bàn (cùng chỗ, lần lượt không cần — dò bàn chỉ phụ thuộc vị trí) + 8 người ở chỗ không bàn (cách 30 m)
  const st0 = { ...C.npcBrainStats }; const withT = [], noT = [];
  for (let i = 0; i < 16; i++) { const c = await C.createCharacter(RIGS[i % 4]); c.obj.rotation.y = face; if (i < 8) { c.obj.position.set(sx, y, sz); withT.push(c); } else { c.obj.position.set(sx + 30 * fz, y, sz - 30 * fx); noT.push(c); } sc.add(c.obj); }
  sc.updateMatrixWorld(true); await new Promise((r) => setTimeout(r, 6000));
  const cnt = [{}, {}];
  for (const c of [...withT, ...noT]) c.setBase('sit');
  for (let s = 0; s < 6000; s++) { globalThis.__nbClock = 40000 + s * 0.1; [withT, noT].forEach((L, g) => { for (const c of L) { c.chairSit(0.45, s * 0.1); c.update(0.1); if (s % 10 === 9) { const k = c.clipNow()?.[0]; cnt[g][k] = (cnt[g][k] || 0) + 1; } } }); }
  globalThis.__nbClock = undefined; const st1 = C.npcBrainStats;
  for (const c of [...withT, ...noT]) { c.unseat(); sc.remove(c.obj); c.dispose(); }
  sc.remove(tbl.w); sc.remove(chair.w);
  return { dbg: globalThis.__dbg, shots, sim: { tableHeight: +tbl.h.toFixed(2), withTable: cnt[0], noTable: cnt[1], deskProbes: st1.deskProbes - st0.deskProbes, deskFound: st1.deskFound - st0.deskFound, deskDoze: st1.deskDoze - st0.deskDoze, deskHits: st1.deskHits.slice(-12), deskFit: st1.deskFit - st0.deskFit, deskFitRad: st1.deskFitRad, sitRejected: st1.sitRejected - st0.sitRejected } };
}, RIGS);
const tiles = [];
for (const s of res.shots) { const ib = Buffer.from(s.img.split(',')[1], 'base64'), md = await sharp(ib).metadata(); const cw = Math.round(md.height * 0.9); tiles.push(await sharp(ib).extract({ left: Math.round((md.width - cw) / 2), top: Math.round(md.height * 0.05), width: cw, height: Math.round(md.height * 0.9) }).resize(320, 320).composite([{ input: Buffer.from(`<svg width="320" height="22"><rect width="320" height="22" fill="#000a"/><text x="5" y="16" font-size="14" fill="#ff0" font-family="Arial">${s.id} ${s.n} → ${s.clip}</text></svg>`), top: 0, left: 0 }]).jpeg().toBuffer()); }
await sharp({ create: { width: 320 * 4, height: 320 * Math.ceil(tiles.length / 4), channels: 3, background: '#000' } }).composite(tiles.map((t, i) => ({ input: t, left: (i % 4) * 320, top: Math.floor(i / 4) * 320 }))).jpeg({ quality: 84 }).toFile(`${OUT}/desk.jpg`);
console.log(JSON.stringify({ dbg: res.dbg, sim: res.sim, errs }, null, 1));
for (const s of res.shots) console.log('ĐO', s.id.padEnd(12), s.n.padEnd(9), JSON.stringify(s.m));
const dz = res.shots.filter((s) => s.n === 'deskdoze');
const chk = (ok, t) => console.log((ok ? 'ĐẠT ' : 'TRƯỢT') + '  ' + t);
chk(res.sim.deskProbes > 0, 'cổng dò bàn chạy thật (deskProbes > 0)');
chk(res.sim.deskFound > 0 && (res.sim.withTable.deskdoze || 0) > 0, 'có bàn: dò thấy + có lúc ngủ gục bàn');
chk(!(res.sim.noTable.deskdoze > 0), 'không bàn: 0 lần ngủ gục bàn');
chk(res.sim.sitRejected === 0, '0 kiểu ngồi bị loại (gập gối đúng)');
chk(errs.length === 0, '0 lỗi trang');
chk(res.sim.deskFit > 0, 'cổng khớp bàn chạy thật (deskFit > 0)');
chk(dz.every((s) => s.m.handL > 0.02 && s.m.handL < 0.12 && s.m.handR > 0.02 && s.m.handR < 0.12), 'gục bàn: hai tay đặt trên mặt bàn (+0,02…+0,12 m) cả 4 rig');
chk(dz.every((s) => s.m.headTop >= 0.07), 'gục bàn: đầu không xuyên mặt bàn (≥ +0,07 m) cả 4 rig');
await b.close();
