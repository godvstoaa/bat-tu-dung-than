// Nghiệm thu lô Meshy 12/2026 TRONG GAME THẬT (docs/MESHY-CREDIT-2026-12-MANIFEST.md §8):
//   node scripts/meshy-ingame-shots.mjs [fauna|npc|perf|all]      (server dev :5180)
// fauna: dịch chuyển tới từng đàn → chờ não + mixer chạy → chụp bằng camera riêng trong cùng cảnh, cùng ánh sáng; in stats
// npc:   dựng 14 rig mới quanh người chơi, chụp toàn thân ở idle / đi / cử chỉ thêm (.anim.glb tải muộn) + đếm rig trong dân phố
// perf:  FPS + ms/khung ở Sơn Môn 20 s, có thú và ?nofauna=1
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
const OUT = 'output/meshy-integrate-2026-12-18/ingame'; mkdirSync(OUT, { recursive: true });
const MODE = process.argv[2] || 'all';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });

async function enter(q = '') {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error' && !/auth|ws\/quan|WebSocket|500/.test(m.text())) errs.push('console: ' + m.text().slice(0, 300)); if (/fauna|characters\]/.test(m.text())) errs.push('log: ' + m.text().slice(0, 200)); });
  await page.goto('http://localhost:5180/game.html' + q, { waitUntil: 'domcontentloaded', timeout: 240000 });
  await page.waitForSelector('#hq-gate button', { timeout: 120000 });
  if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 30000 }); await go.first().click();
  await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 240000 });
  await page.evaluate(() => { window.__hq?.renderer?.setDebugHour?.(10); window.__hq?.api?.setDebugHour?.(10); });
  await page.waitForTimeout(3000);
  return { page, errs };
}
// chụp cảnh bằng camera riêng nhìn vào (x, y, z) từ hướng ang, cách dist, cao up
const camShot = (page, at, dist, up, ang = 0.6, fov = 40) => page.evaluate(([at, dist, up, ang, fov]) => {
  const R = window.__hq.renderer, gl = R.webgl, C = R.camera.constructor, V3 = R.camera.position.constructor;
  const cam = new C(fov, gl.domElement.width / gl.domElement.height, 0.05, 2000);
  cam.position.set(at[0] + Math.sin(ang) * dist, at[1] + up, at[2] + Math.cos(ang) * dist); cam.lookAt(new V3(...at)); cam.updateMatrixWorld();
  gl.render(R.scene, cam); return gl.domElement.toDataURL('image/jpeg', 0.88);
}, [at, dist, up, ang, fov]);
const save = async (d, f, label) => { const b = Buffer.from(d.split(',')[1], 'base64'); const W = (await sharp(b).metadata()).width; await sharp(b).composite([{ input: Buffer.from(`<svg width="${W}" height="44"><rect width="${W}" height="44" fill="#000a"/><text x="12" y="31" font-size="26" fill="#ff0" font-family="Arial">${label}</text></svg>`), top: 0, left: 0 }]).jpeg({ quality: 85 }).toFile(f); };
const report = {};

if (MODE === 'fauna' || MODE === 'all') {
  const { page, errs } = await enter();
  const herds = await page.evaluate(() => window.__hqFauna.herds.map((h) => ({ sp: h.sp, tag: h.tag, x: h.x, z: h.z, n: h.members.length })));
  report.faunaHerds = herds; report.faunaSkipped = await page.evaluate(() => window.__hqFauna.stats.skipped);
  const seen = new Set();
  for (const h of herds) {
    const key = h.sp; if (seen.has(key)) continue; seen.add(key);
    // đứng xa 26 m (ngoài tầm sợ của mọi loài) rồi chụp bằng ống kính dài vào con gần tâm đàn nhất
    await page.evaluate(([x, z]) => window.__hq.api.travel(x + 18, z + 18, 'đo thú'), [h.x, h.z]);
    await page.evaluate(() => window.__hq.api.setDebugHour?.(10));
    await page.waitForTimeout(16000); // tải model + não chạy vài quyết định
    const info = await page.evaluate(([tag, sp]) => { const H = window.__hqFauna.herds.find((q) => q.tag === tag && q.sp === sp); const m = H.members.filter((a) => a.view && a.view.root.visible); const cx = H.x, cz = H.z; m.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz)); const a = m[0]; return { state: H.state, acts: H.members.map((q) => q.act + ':' + (q.view?.clipName || '-')), at: a ? [a.x, a.view.root.position.y, a.z] : null }; }, [h.tag, h.sp]);
    report['herd_' + h.sp] = info;
    if (!info.at) continue;
    const big = { buffalo: 1, horse: 1 }[h.sp] ? 1 : 0, small = { cat: 1, rabbit: 1 }[h.sp] ? 1 : 0;
    const d = await camShot(page, [info.at[0], info.at[1] + (big ? 0.8 : small ? 0.15 : 0.3), info.at[2]], big ? 9 : small ? 2.6 : 4.5, big ? 2.2 : small ? 0.6 : 1.0, 0.7, 40);
    await save(d, `${OUT}/fauna-${h.sp}.jpg`, `${h.sp} @ ${h.tag} — ${info.acts.join(' ')}`);
    await page.screenshot({ path: `${OUT}/fauna-${h.sp}-game.jpg`, quality: 80 });
  }
  // chạy xộc vào đàn hươu: đếm con bỏ chạy + độ trễ phản ứng thật trong game
  const deer = herds.find((h) => h.sp === 'deer');
  if (deer) {
    await page.evaluate(([x, z]) => window.__hq.api.travel(x + 40, z + 40, 'đo thú'), [deer.x, deer.z]);
    await page.waitForTimeout(8000);
    const before = await page.evaluate((tag) => window.__hqFauna.herds.find((q) => q.tag === tag && q.sp === 'deer').members.map((a) => a.stats.reactions.length), deer.tag);
    await page.evaluate(([x, z]) => window.__hq.api.travel(x + 3, z + 3, 'đo thú'), [deer.x, deer.z]);
    await page.waitForTimeout(4000);
    report.deerScare = await page.evaluate(([tag, b]) => window.__hqFauna.herds.find((q) => q.tag === tag && q.sp === 'deer').members.map((a, i) => ({ act: a.act, fear: +a.fear.toFixed(2), newReactions: a.stats.reactions.slice(b[i]) })), [deer.tag, before]);
  }
  // đứng yên cạnh đàn chó (6 m) 25 s: đếm đầu quay, lần nhìn người chơi, tiếng kêu muốn phát; chụp cận đầu chó
  const dog = herds.find((h) => h.sp === 'dog');
  if (dog) {
    const p0 = await page.evaluate(([tag]) => { const H = window.__hqFauna.herds.find((q) => q.tag === tag && q.sp === 'dog'); const a = H.members[0]; return [a.x, a.z]; }, [dog.tag]);
    await page.evaluate(([x, z]) => window.__hq.api.travel(x + 5, z + 4, 'đo thú'), p0);
    const s0 = await page.evaluate(() => ({ ...window.__hqFauna.stats }));
    // ghi góc đầu (gy) mỗi 0,1 s trong 60 s → tự tương quan ở độ trễ 3 s (manifest §6 goal 3: < 0,5)
    report.dogGazeAC = await page.evaluate(([tag]) => new Promise((res) => { const H = window.__hqFauna.herds.find((q) => q.tag === tag && q.sp === 'dog'); const ser = H.members.map(() => []); const iv = setInterval(() => H.members.forEach((a, i) => ser[i].push(a.view ? a.view.gy : 0)), 100); setTimeout(() => { clearInterval(iv); res(ser.map((x) => { const n = x.length, m = x.reduce((p, q) => p + q, 0) / n, v = x.reduce((p, q) => p + (q - m) ** 2, 0); const L = 30; let c = 0; for (let k = 0; k + L < n; k++) c += (x[k] - m) * (x[k + L] - m); return { n, sd: +Math.sqrt(v / n).toFixed(3), ac3s: v ? +(c / v).toFixed(3) : null }; })); }, 60000); }), [dog.tag]);
    const s1 = await page.evaluate(() => ({ ...window.__hqFauna.stats }));
    report.dogLinger = { gazeShifts: s1.gazeShifts - s0.gazeShifts, gazePlayer: s1.gazePlayer - s0.gazePlayer, headTurns: s1.headTurns - s0.headTurns, callsWanted: s1.callsWanted - s0.callsWanted };
    const g = await page.evaluate(([tag]) => { const H = window.__hqFauna.herds.find((q) => q.tag === tag && q.sp === 'dog'); return H.members.map((a) => ({ act: a.act, gaze: a.view?.gaze?.k, gy: +(a.view?.gy || 0).toFixed(2), gp: +(a.view?.gp || 0).toFixed(2), mirror: a.mirrorFixed, at: a.view ? [a.x, a.view.root.position.y, a.z] : null })); }, [dog.tag]);
    report.dogGaze = g;
    for (const [i, m] of g.entries()) if (m.at) { const d = await camShot(page, [m.at[0], m.at[1] + 0.4, m.at[2]], 2.4, 0.5, 0.4 + i * 1.6, 40); await save(d, `${OUT}/fauna-dog-gaze-${i}.jpg`, `dog ${i} ${m.act} gaze=${m.gaze} yaw=${m.gy} pitch=${m.gp} mirror=${m.mirror}`); }
  }
  report.faunaStats = await page.evaluate(() => ({ ...window.__hqFauna.stats, msPerFrame: +(window.__hqFauna.stats.ms / window.__hqFauna.stats.frames).toFixed(3) }));
  report.faunaErrs = errs.slice(0, 10);
  await page.context().close();
}

if (MODE === 'npc' || MODE === 'all') {
  const { page, errs } = await enter();
  // dân phố: rig nào đang được dùng (npc-variety chọn theo vai)
  report.cityLooks = await page.evaluate(async () => { const C = await import('/src/game/city4.js'); const cnt = {}; for (const w of C.walkers4()) cnt[w.look] = (cnt[w.look] || 0) + 1; return cnt; });
  const spot = await page.evaluate(async () => { const C = await import('/src/game/city4.js'); const w = C.walkers4(); const p = w[0].path?.[0] || w[0]; return { x: p.x, z: p.z }; });
  await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'đo'), [spot.x, spot.z]);
  await page.waitForTimeout(10000);
  const IDS = ['npc_thay', 'npc_dan', 'npc_thuong', 'npc_linh', 'npc_daosi', 'npc_be', 'npc_begai', 'npc_thusinh', 'npc_phunhan', 'npc_phu', 'npc_hautra', 'npc_ngu', 'npc_lang', 'npc_quan'];
  await page.evaluate(async ([ids, sx, sz]) => {
    const url = (performance.getEntriesByType('resource').map((e) => e.name).find((u) => /\/src\/game\/characters\.js/.test(u)) || '/src/game/characters.js'); const C = await import(url); const TR = await import('/src/game/terrain.js');
    const sc = window.__hq.renderer.scene, list = [];
    for (let i = 0; i < ids.length; i++) { const ch = await C.createCharacter(ids[i]); const x = sx + (i - 6.5) * 1.3, z = sz + 6; ch.obj.position.set(x, TR.heightAt(x, z), z); sc.add(ch.obj); list.push(ch); }
    window.__nvChars = list; window.__nvAt = [sx, TR.heightAt(sx, sz + 6), sz + 6]; let last = performance.now();
    const tick = () => { const now = performance.now(); const dt = (now - last) / 1000; last = now; for (const c of list) c.update(dt); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  }, [IDS, spot.x, spot.z]);
  await page.waitForTimeout(9000); // chờ .anim.glb + lưới gần
  report.npcClips = await page.evaluate(() => window.__nvChars.map((c) => { const a = c.actions ? Object.keys(c.actions) : (c.clips?.() || []); return a.length; }));
  const at = await page.evaluate(() => window.__nvAt);
  for (const [lab, fn] of [['idle', (c) => c.play?.('idle')], ['walk', (c) => c.play?.('walk')]]) {
    await page.evaluate((lab) => { for (const c of window.__nvChars) c.play?.(lab); }, lab);
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__hq.api.setDebugHour?.(10));
    const d = await camShot(page, [at[0], at[1] + 0.9, at[2]], 12.5, 0.6, 0, 36);
    await save(d, `${OUT}/npc-row-${lab}.jpg`, `14 rig Meshy 12/2026 — ${lab} (ánh sáng trong game)`);
  }
  report.npcErrs = errs.slice(0, 10);
  await page.context().close();
}

if (MODE === 'perf' || MODE === 'all') {
  for (const q of ['', '?nofauna=1']) {
    const { page } = await enter(q);
    const p = await page.evaluate(() => window.__hqFauna?.herds?.find((h) => h.tag === 'son-mon') || { x: 24, z: 46 });
    await page.evaluate(([x, z]) => window.__hq.api.travel(x + 6, z + 6, 'đo'), [p.x, p.z]);
    await page.waitForTimeout(12000);
    report['perf' + (q || '_fauna')] = await page.evaluate(() => new Promise((res) => { const ts = []; let last = performance.now(); const t0 = last; const f = () => { const n = performance.now(); ts.push(n - last); last = n; if (n - t0 < 20000) requestAnimationFrame(f); else { ts.sort((a, b) => a - b); res({ frames: ts.length, fps: +(ts.length / 20).toFixed(1), p50: +ts[ts.length >> 1].toFixed(1), p95: +ts[Math.floor(ts.length * 0.95)].toFixed(1), fauna: window.__hqFauna?.stats ? { visible: window.__hqFauna.stats.visible, msPerFrame: +(window.__hqFauna.stats.ms / window.__hqFauna.stats.frames).toFixed(3) } : null }); } }; requestAnimationFrame(f); }));
    await page.context().close();
  }
}
writeFileSync(`${OUT}/report-${MODE}.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1).slice(0, 6000));
await browser.close();
