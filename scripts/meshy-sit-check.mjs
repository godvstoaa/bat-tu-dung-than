// Kiểu ngồi ghế mới (sit2 khoanh tay · sit3 vừa ngồi vừa nói · sit4 vỗ tay · doze ngủ gật) — manifest MESHY-CREDIT §7.5.
// (1) ảnh: mỗi rig ngồi trên ghế đá thật (hộp 0,45 m) ở 5 kiểu → output/meshy-integrate-2026-12-18/sit/sheet-<n>.jpg
// (2) mô phỏng 10 phút 16 người ngồi: số quyết định ngồi, số kiểu bị loại (không gập gối), phân bố kiểu, cặp đổi cùng kiểu cùng bước.
import { chromium } from 'playwright'; import sharp from 'sharp'; import fs from 'node:fs';
const PORT = +(process.argv.find((a, i) => process.argv[i - 1] === '--port') || 5180), OUT = 'output/meshy-integrate-2026-12-18/sit'; fs.mkdirSync(OUT, { recursive: true });
const RIGS = (process.argv.find((a, i) => process.argv[i - 1] === '--rigs') || 'hero_m,hero_f,master,npc_villager,npc_merchant,npc_lao,npc_ba,npc_nu,npc_thay,npc_dan,npc_thuong,npc_linh,npc_daosi,npc_be,npc_begai,npc_thusinh,npc_phunhan,npc_phu,npc_hautra,npc_ngu,npc_lang,npc_quan').split(',');
const STY = ['sit', 'sit2', 'sit3', 'sit4', 'doze'];
const b = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await page.goto(`http://localhost:${PORT}/game.html`, { waitUntil: 'domcontentloaded', timeout: 240000 });
await page.waitForSelector('#hq-gate button', { timeout: 120000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 240000 });
await page.evaluate(() => { window.__hq.api.travel(24, 46, 'đo'); window.__hq?.api?.setDebugHour?.(10); });
await page.waitForTimeout(8000);
await page.evaluate(async (rigs) => { const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => /\/src\/game\/characters\.js/.test(u)) || '/src/game/characters.js'; const C = await import(url); const chs = []; for (const id of rigs) chs.push(await C.createCharacter(id)); await new Promise((r) => setTimeout(r, 20000)); for (const c of chs) c.dispose(); }, RIGS); // làm nóng .anim/.anim2
await page.evaluate(() => window.__hq?.api?.setDebugHour?.(10));
const tiles = [];
for (const id of RIGS) {
  const shots = await page.evaluate(async ([id, STY]) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => /\/src\/game\/characters\.js/.test(u)) || '/src/game/characters.js';
    const C = await import(url); const THREE = await import(performance.getEntriesByType('resource').map((e) => e.name).find((u) => /\/deps\/three\.js/.test(u))); const TR = await import('/src/game/terrain.js');
    const R = window.__hq.renderer, sc = R.scene, P = window.__hq.api.player?.() || { x: 24, z: 46 };
    const OB = await import('/src/game/obstacles.js'); const gc = R.camera.position, fw = new THREE.Vector3(); R.camera.getWorldDirection(fw); fw.y = 0; fw.normalize(); const x = gc.x + fw.x * 3.5, z = gc.z + fw.z * 3.5, h0 = TR.heightAt(x, z), pt = OB.platformTop(x, z, h0 + 2), y = pt != null && pt > h0 - 0.5 && pt < h0 + 2.5 ? pt : h0;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.5), new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.9 }));
    bench.position.set(x, y + 0.225, z); sc.add(bench);
    bench.rotation.y = Math.atan2(-fw.x, -fw.z); const ch = await C.createCharacter(id); ch.obj.position.set(x, y, z); ch.obj.rotation.y = Math.atan2(-fw.x, -fw.z); sc.add(ch.obj);
    await new Promise((r) => setTimeout(r, 7000));
    const out = []; const gl = R.webgl, Cam = R.camera.constructor, V = R.camera.position.constructor;
    for (const n of STY) {
      const has = n === 'sit' || ch.has(n);
      if (!has) { out.push(null); continue; }
      ch.setBase('sit'); ch.sitStyle(n);
      for (let k = 0; k < 40; k++) { ch.chairSit(0.45, k * 0.05); ch.update(0.05); }
      const cam = new Cam(30, gl.domElement.width / gl.domElement.height, 0.05, 200); cam.position.set(x - fw.x * 2.6 + fw.z * 1.2, y + 1.25, z - fw.z * 2.6 - fw.x * 1.2); cam.lookAt(new V(x, y + 0.7, z)); cam.updateMatrixWorld();
      gl.render(sc, cam); out.push({ n, clip: ch.clipNow()?.[0], img: gl.domElement.toDataURL('image/jpeg', 0.85) });
    }
    ch.unseat(); sc.remove(ch.obj); sc.remove(bench); ch.dispose();
    return out;
  }, [id, STY]);
  for (const s of shots) {
    if (!s) { tiles.push(await sharp({ create: { width: 256, height: 256, channels: 3, background: '#333' } }).jpeg().toBuffer()); continue; }
    const ib = Buffer.from(s.img.split(',')[1], 'base64'), md = await sharp(ib).metadata(); const cw = Math.round(md.height * 0.8), chh = Math.round(md.height * 0.84);
    tiles.push(await sharp(ib).extract({ left: Math.round((md.width - cw) / 2), top: Math.round(md.height * 0.08), width: cw, height: chh }).resize(256, 256, { fit: 'cover' }).composite([{ input: Buffer.from(`<svg width="256" height="20"><rect width="256" height="20" fill="#000a"/><text x="4" y="15" font-size="13" fill="#ff0" font-family="Arial">${id} ${s.n} → ${s.clip}</text></svg>`), top: 0, left: 0 }]).jpeg().toBuffer());
  }
}
const per = 8; for (let p = 0; p * per < RIGS.length; p++) { const T = tiles.slice(p * per * 5, (p + 1) * per * 5); await sharp({ create: { width: 256 * 5, height: 256 * Math.ceil(T.length / 5), channels: 3, background: '#000' } }).composite(T.map((t, i) => ({ input: t, left: (i % 5) * 256, top: Math.floor(i / 5) * 256 }))).jpeg({ quality: 82 }).toFile(`${OUT}/sheet-${p}.jpg`); }
// mô phỏng 16 người ngồi 10 phút
const sim = await page.evaluate(async (rigs) => {
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => /\/src\/game\/characters\.js/.test(u)) || '/src/game/characters.js';
  const C = await import(url); const st0 = { ...C.npcBrainStats };
  const chs = []; for (let i = 0; i < 16; i++) { const c = await C.createCharacter(rigs[i % rigs.length]); chs.push(c); }
  await new Promise((r) => setTimeout(r, 6000));
  for (const c of chs) c.setBase('sit');
  const cnt = {}, prev = chs.map(() => null); let same = 0, n = 0;
  for (let s = 0; s < 6000; s++) { globalThis.__nbClock = 20000 + s * 0.1; for (const c of chs) { c.chairSit(0.45, s * 0.1); c.update(0.1); } const now = chs.map((c) => c.clipNow()?.[0]); const sw = []; now.forEach((k, i) => { if (k !== prev[i]) { if (prev[i] != null) sw.push(i); prev[i] = k; } }); for (let a = 0; a < sw.length; a++) for (let c = a + 1; c < sw.length; c++) if (now[sw[a]] === now[sw[c]]) same++; if (s % 10 === 9) for (const k of now) { cnt[k] = (cnt[k] || 0) + 1; n++; } }
  globalThis.__nbClock = undefined; const st1 = C.npcBrainStats; for (const c of chs) { c.unseat(); c.dispose(); }
  const H = -Object.values(cnt).reduce((h, v) => h + (v / n) * Math.log2(v / n), 0);
  return { dist: cnt, H: +H.toFixed(3), sameSwitchPerMin: +(same / 10).toFixed(2), sitDecisions: st1.sitDecisions - st0.sitDecisions, sitRejected: st1.sitRejected - st0.sitRejected };
}, RIGS);
console.log(JSON.stringify({ sim, errs }, null, 1));
const chk = (ok, t) => console.log((ok ? 'ĐẠT ' : 'TRƯỢT') + '  ' + t);
chk(sim.sitDecisions > 0, 'cổng não ngồi chạy thật (sitDecisions > 0)');
chk(Object.keys(sim.dist).filter((k) => /^sit|doze/.test(k)).length >= 4, 'thấy ≥ 4 kiểu ngồi khác nhau trong 10 phút');
chk(sim.H >= 1.5, 'entropy kiểu ngồi ≥ 1,5 bit');
chk(sim.sameSwitchPerMin <= 0.5, 'cặp đổi sang cùng kiểu cùng bước ≤ 0,5 /phút');
chk(errs.length === 0, '0 lỗi trang');
await b.close();
