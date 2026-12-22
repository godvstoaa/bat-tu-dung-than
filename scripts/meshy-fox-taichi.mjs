// Nghiệm thu lô «đốt nốt 57 credit» 22/12 (manifest MESHY-CREDIT §8): cáo trắng ngoài thế giới + bài thái cực của 4 rig điềm tĩnh.
//   node scripts/meshy-fox-taichi.mjs     (server dev :5180) → ảnh output/meshy-fox-2026-12-22/{fox,taichi}.jpg
import { chromium } from 'playwright'; import sharp from 'sharp';
const OUT = 'output/meshy-fox-2026-12-22', RIGS = ['master', 'npc_lao', 'npc_thay', 'npc_daosi'];
const b = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 1000, height: 700 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await page.goto('http://localhost:5180/game.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForSelector('#hq-gate button', { timeout: 60000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden && window.__hqFauna, null, { timeout: 120000 });
// ---- thái cực: 4 rig, 8 phút mô phỏng mỗi điều kiện (vắng khách / khách đứng 3 m) ----
const t = await page.evaluate(async (RIGS) => {
  const f = (re) => performance.getEntriesByType('resource').map((e) => e.name).find((u) => re.test(u));
  const C = await import(f(/\/src\/game\/characters\.js/)), THREE = await import(f(/\/deps\/three\.js/));
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x4a4640); sc.add(new THREE.HemisphereLight(0xfff2e0, 0x504030, 1.7)); const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(2, 4, 3); sc.add(dl);
  const chs = []; for (const id of RIGS) { const c = await C.createCharacter(id); c.obj.position.set(9000, 0, 9000 + chs.length * 40); sc.add(c.obj); chs.push(c); }
  C.setViewer(new THREE.Vector3(9000, 1.5, 9002));
  for (let i = 0; i < 60 && !chs.every((c) => c.has('taichi')); i++) { chs.forEach((c) => c.update(0.02)); await new Promise((r) => setTimeout(r, 250)); }
  const res = { has: chs.map((c) => c.has('taichi')) }, B = C.npcBrainStats, dt = 0.1;
  const s0 = B.taichi; let on = chs.map(() => 0), n = chs.map(() => 0), was = chs.map(() => false), startT = []; const N = 4800;
  for (let k = 0; k < N; k++) { chs.forEach((c, i) => { C.setViewer(c.obj.position); c.update(dt); const cn = c.clipNow()?.[0], x = cn === 'taichi'; if (x) { on[i]++; if (!was[i]) { n[i]++; startT.push([i, +(k * dt).toFixed(1)]); } } was[i] = x; }); if (k % 400 === 0) await new Promise((r) => setTimeout(r)); }
  res.alone = { counter: B.taichi - s0, starts: n, startT, sharePct: on.map((x) => +(100 * x / N).toFixed(1)) }; res.held0 = B.taichiHeld;
  // khách đứng cạnh: dời nhân vật tới sát người chơi thật
  const p = window.__hq.renderer.camera.position; const F = await import(f(/facegen\/apply-face\.js/) || '/src/game/facegen/apply-face.js').catch(() => ({})); const pl = F.playerCharacter?.()?.obj?.getWorldPosition?.(new THREE.Vector3()) || p;
  chs.forEach((c, i) => c.obj.position.set(pl.x + 2 + i * 0.5, pl.y, pl.z + 1)); const s1 = B.taichi; was = chs.map(() => true); let st = 0;
  for (let k = 0; k < 250; k++) chs.forEach((c) => c.update(dt)); const s2 = B.taichi;
  for (let k = 0; k < 2400; k++) { chs.forEach((c) => { C.setViewer(c.obj.position); c.update(dt); }); if (k % 400 === 0) await new Promise((r) => setTimeout(r)); }
  res.near = { starts: B.taichi - s2, held: B.taichiHeld - res.held0 };
  // ảnh: ép clip ở 5 pha
  const gl = window.__hq.renderer.webgl, shots = [];
  for (const id of RIGS) { const c = await C.createCharacter(id); sc.add(c.obj); C.setViewer(new THREE.Vector3(0, 1.5, 2)); for (let i = 0; i < 40 && !(c.has('taichi') && c.lodState().nearState === 'ready'); i++) { c.update(0.02); await new Promise((r) => setTimeout(r, 150)); }
    globalThis.__npcBrainOff = true; c.play ? c.play('taichi') : c.setBase('taichi'); let last = 0;
    for (const T of [1, 3, 5, 7, 9]) { while (last < T) { c.update(0.05); last += 0.05; } c.obj.updateMatrixWorld(true); chs.forEach((q) => (q.obj.visible = false)); const cam = new THREE.PerspectiveCamera(30, gl.domElement.width / gl.domElement.height, 0.05, 50); cam.position.set(1.4, 1.2, 4); cam.lookAt(0, 0.9, 0); gl.setRenderTarget(null); gl.render(sc, cam); shots.push([id, T, c.clipNow()?.[0], gl.domElement.toDataURL('image/jpeg', 0.85)]); }
    globalThis.__npcBrainOff = false; sc.remove(c.obj); c.dispose(); }
  chs.forEach((c) => c.dispose()); return { res, shots };
}, RIGS);
const S = 240, tiles = []; for (const [id, T, cn, d] of t.shots) { const ib = Buffer.from(d.split(',')[1], 'base64'), m = await sharp(ib).metadata(), c = Math.min(m.width, m.height); tiles.push(await sharp(ib).extract({ left: (m.width - c) >> 1, top: (m.height - c) >> 1, width: c, height: c }).resize(S, S).composite([{ input: Buffer.from(`<svg width="${S}" height="18"><text x="4" y="14" font-size="13" fill="#ff0" font-family="Arial">${id} ${T}s ${cn}</text></svg>`), top: 0, left: 0 }]).jpeg().toBuffer()); }
await sharp({ create: { width: 5 * S, height: 4 * S, channels: 3, background: '#000' } }).composite(tiles.map((x, i) => ({ input: x, left: (i % 5) * S, top: Math.floor(i / 5) * S }))).jpeg({ quality: 86 }).toFile(`${OUT}/taichi.jpg`);
// ---- cáo ngoài thế giới ----
const herds = await page.evaluate(() => window.__hqFauna.herds.filter((h) => h.sp === 'fox').map((h) => ({ tag: h.tag, x: h.x, z: h.z, n: h.members.length })));
const ft = [], gaps = []; let fi = null;
for (const h of herds) {
  await page.evaluate(([x, z]) => { window.__hq.api.travel(x + 11, z + 11, 'đo cáo'); window.__hq.api.setDebugHour?.(10); }, [h.x, h.z]);
  await page.waitForFunction((tag) => window.__hqFauna.herds.find((q) => q.sp === 'fox' && q.tag === tag).state === 'ready', h.tag, { timeout: 40000 }); await page.waitForTimeout(3000);
  for (let k = 0; k < 3; k++) {
    await page.evaluate(([tag, act]) => { const a = window.__hqFauna.herds.find((q) => q.sp === 'fox' && q.tag === tag).members[0]; a.act = act; a.clipWant = { rest: ['idle2'], eat: ['eat'], wander: ['walk'], happy: ['happy'], flee: ['run'] }[act]; a.holdT = 6; a.target = act === 'wander' || act === 'flee' ? { x: a.x + 6, z: a.z + 3 } : null; }, [h.tag, [['rest', 'eat', 'wander'], ['happy', 'flee', 'rest']][herds.indexOf(h)][k]]); await page.waitForTimeout(2200);
    const s = await page.evaluate(([tag, ang]) => { const H = window.__hqFauna.herds.find((q) => q.sp === 'fox' && q.tag === tag), a = H.members[0]; { const m = a.view.meshes[0], P = m.geometry.attributes.position, w = m.position.clone(); a.view.root.updateMatrixWorld(true); m.skeleton.update(); let lo = 1e9; for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, w); w.applyMatrix4(m.matrixWorld); if (w.y < lo) lo = w.y; } window.__gap = +((lo - a.view.root.position.y) * 100).toFixed(1); } const R = window.__hq.renderer, gl = R.webgl, Cm = R.camera.constructor, V = R.camera.position.constructor, y = a.view.root.position.y; const cam = new Cm(36, gl.domElement.width / gl.domElement.height, 0.05, 2000); const an = a.yaw + ang; cam.position.set(a.x + Math.sin(an) * 2.6, y + 0.8, a.z + Math.cos(an) * 2.6); cam.lookAt(new V(a.x, y + 0.25, a.z)); cam.updateMatrixWorld(); gl.render(R.scene, cam); return { gap: window.__gap, act: a.act, clip: a.view.clipName, head: !!a.view.head, neck: a.view.necks.length, img: gl.domElement.toDataURL('image/jpeg', 0.88) }; }, [h.tag, [0.6, -0.9, 1.6][k]]);
    fi = { head: s.head, neck: s.neck }; gaps.push([s.clip, s.gap]); ft.push(await sharp(Buffer.from(s.img.split(',')[1], 'base64')).resize(480, 336).composite([{ input: Buffer.from(`<svg width="480" height="22"><text x="6" y="16" font-size="15" fill="#ff0" font-family="Arial">fox @ ${h.tag} ${s.act}/${s.clip} hở ${s.gap} cm</text></svg>`), top: 0, left: 0 }]).jpeg().toBuffer());
  }
}
await sharp({ create: { width: 1440, height: 336 * herds.length, channels: 3, background: '#000' } }).composite(ft.map((x, i) => ({ input: x, left: (i % 3) * 480, top: Math.floor(i / 3) * 336 }))).jpeg({ quality: 88 }).toFile(`${OUT}/fox.jpg`);
console.log(JSON.stringify({ ...t.res, herds, fi, errs }));
let bad = 0; const chk = (ok, s) => { console.log((ok ? 'ĐẠT ' : 'TRƯỢT') + '  ' + s); if (!ok) bad++; };
chk(t.res.has.every(Boolean), '4 rig có clip taichi');
chk(t.res.alone.counter > 0 && t.res.alone.sharePct.every((x) => x <= 25), `vắng khách: thái cực có chạy và không lấn át (${t.res.alone.starts.join('/')} lần / 8 phút, ${t.res.alone.sharePct.join('/')} % thời gian)`);
const gap = (() => { const q = t.res.alone.startT; let g = 1e9; for (const x of q) for (const y of q) if (x[0] !== y[0]) g = Math.min(g, Math.abs(x[1] - y[1])); return g; })();
chk(gap >= 0.3, `không múa đồng loạt: hai người khác nhau bắt đầu cách nhau ít nhất ${gap.toFixed(1)} s (giờ bắt đầu ${t.res.alone.startT.map((x) => x.join(':')).join(' ')})`);
chk(t.res.near.starts === 0 && t.res.near.held > 0, `khách < 6 m: không múa (bắt đầu ${t.res.near.starts}, cổng giữ lại ${t.res.near.held})`);
chk(herds.length === 2 && fi?.head && fi.neck > 0, `cáo: ${herds.map((h) => h.tag + '×' + h.n).join(', ')}, có xương đầu / cổ để nhìn người`);
chk(gaps.length > 0 && gaps.every(([c, g]) => g >= -1.5 && g <= (c === 'run' ? 7 : 1.5)), `cáo chạm đất mọi clip (−1,5…1,5 cm; phi nước đại ≤ 7): ${gaps.map((x) => x.join(' ')).join(' · ')}`);
chk(errs.length === 0, '0 lỗi trang'); await b.close(); process.exit(bad ? 1 : 0);
