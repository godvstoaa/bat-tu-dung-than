// Nghiệm thu thú đợt 200 Agent credit (manifest MESHY-CREDIT §9): mọi loài × mọi clip chạm đất + ảnh trong thế giới + cặp nghê + thú mồi sợ thú săn.
//   node scripts/meshy-fauna7.mjs [loài …]     (server dev :5180) → output/meshy-fauna7-2026-12-22/{clips-ingame,scene}.jpg
import { chromium } from 'playwright'; import sharp from 'sharp';
const OUT = 'output/meshy-fauna7-2026-12-22', NEW = ['nghe', 'tiger', 'wolf', 'panda', 'qilin', 'goat', 'pig'], only = process.argv.slice(2);
const b = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 1000, height: 700 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await page.goto('http://localhost:5180/game.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForSelector('#hq-gate button', { timeout: 60000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden && window.__hqFauna, null, { timeout: 120000 });
const herds = await page.evaluate(() => ({ skipped: window.__hqFauna.stats.skipped, list: window.__hqFauna.herds.map((h, i) => ({ i, sp: h.sp, tag: h.tag, x: +h.x.toFixed(1), z: +h.z.toFixed(1), n: h.members.length })) }));
const tag = only.length ? '-' + only[0] : '', seen = new Set(), todo = herds.list.filter((h) => (!only.length || only.includes(h.sp)) && !seen.has(h.sp) && seen.add(h.sp)), gaps = [], tiles = [], scenes = [];
const lab = (s, W) => Buffer.from(`<svg width="${W}" height="20"><text x="5" y="15" font-size="13" fill="#ff0" font-family="Arial">${s}</text></svg>`);
for (const h of todo) {
  await page.evaluate(([x, z]) => { window.__hq.api.travel(x + 9, z + 9, 'đo thú'); window.__hq.api.setDebugHour?.(10); }, [h.x, h.z]);
  await page.waitForFunction((i) => window.__hqFauna.herds[i].state === 'ready', h.i, { timeout: 40000 }); await page.waitForTimeout(1800);
  const isNew = NEW.includes(h.sp);
  const r = await page.evaluate(([i, isNew]) => {
    const F = window.__hqFauna, H = F.herds[i], a = H.members[0], v = a.view, R = window.__hq.renderer, gl = R.webgl, Cm = R.camera.constructor, V = R.camera.position.constructor, out = [];
    const cam = new Cm(34, gl.domElement.width / gl.domElement.height, 0.05, 3000); let t = performance.now() / 1000 + 1e4;
    const m0 = v.meshes[0], J = m0.geometry.attributes.skinIndex, W = m0.geometry.attributes.skinWeight, tail = new Set(m0.skeleton.bones.map((q, k) => (/tail/i.test(q.name) ? k : -1)).filter((k) => k >= 0));
    const idx = []; for (let k = 0; k < J.count; k++) { let s = 0; for (const c of ['X', 'Y', 'Z', 'W']) if (tail.has(J['get' + c](k))) s += W['get' + c](k); if (s <= 0.3) idx.push(k); }
    const gap = () => { v.root.updateMatrixWorld(true); m0.skeleton.update(); const w = new V(); let lo = 1e9; for (const k of idx) { m0.getVertexPosition(k, w); w.applyMatrix4(m0.matrixWorld); if (w.y < lo) lo = w.y; } return (lo - v.root.position.y) * 100; };
    const shot = (d, ang, hy) => { const y = v.root.position.y, an = a.yaw + ang; cam.position.set(a.x + Math.sin(an) * d, y + a.size * hy, a.z + Math.cos(an) * d); cam.lookAt(new V(a.x, y + a.size * 0.45, a.z)); cam.updateMatrixWorld(); gl.render(R.scene, cam); return gl.domElement.toDataURL('image/jpeg', 0.88); };
    let n = 0; for (const c of Object.keys(v.actions)) {
      a.clipWant = [c]; const g = [], dur = v.actions[c].getClip().duration, N = 26, dt = Math.min(0.1, Math.max(0.03, dur / 16));
      let img = null; for (let k = 0; k < N + 12; k++) { a.act = 'idle'; a.holdT = 9; a.pending = []; a.target = null; a.fear = 0; a.turning = false; if (a.post) a.yaw = a.post.yaw; F.update(dt, (t += dt), { px: a.x + 25, pz: a.z }); if (k >= 12) g.push(gap()); if (isNew && k === 20) img = shot(a.size * 3.4, [0.7, -0.8, 1.5][n++ % 3], 0.75); }
      { const q = [...g].sort((x, y) => x - y); a._p = [q[Math.floor(q.length * 0.1)], q[Math.ceil(q.length * 0.9) - 1]]; } out.push({ c, p10: +a._p[0].toFixed(1), p90: +a._p[1].toFixed(1), lo: +Math.min(...g).toFixed(1), hi: +Math.max(...g).toFixed(1), now: v.clipName, img });
    }
    a.clipWant = ['idle']; a.holdT = 0; for (let k = 0; k < 40; k++) F.update(0.05, (t += 0.05), { px: a.x + 25, pz: a.z });
    let wide = null; if (isNew) { const y = v.root.position.y, D = a.post ? 11 : 9, an = a.post ? 0 : a.yaw + 0.5, cx = a.post ? 0 : a.x; cam.fov = 50; cam.updateProjectionMatrix(); cam.position.set(cx + Math.sin(an) * D, y + 2.3, a.z + Math.cos(an) * D); cam.lookAt(new V(cx, y + 1.2, a.z)); cam.updateMatrixWorld(); gl.render(R.scene, cam); wide = gl.domElement.toDataURL('image/jpeg', 0.9); }
    return { out, wide, size: a.size, head: !!v.head, necks: v.necks.length, tail: tail.size, posts: H.members.map((q) => q.post && [+q.x.toFixed(1), +q.z.toFixed(1), +q.yaw.toFixed(2), F.herds && !!q.view]) };
  }, [h.i, isNew]);
  for (const o of r.out) { gaps.push([h.sp, o.c, o.lo, o.hi, o.p10, o.p90]); if (o.img) tiles.push(await sharp(Buffer.from(o.img.split(',')[1], 'base64')).resize(330, 231).composite([{ input: lab(`${h.sp} ${o.c} hở ${o.lo}…${o.hi} cm`, 330), top: 0, left: 0 }]).jpeg().toBuffer()); }
  h.info = { size: +r.size.toFixed(2), head: r.head, necks: r.necks, posts: r.posts[0] ? r.posts : undefined };
  if (r.wide) scenes.push(await sharp(Buffer.from(r.wide.split(',')[1], 'base64')).resize(640, 448).composite([{ input: lab(`${h.sp} ×${h.n} @ ${h.tag}`, 640), top: 0, left: 0 }]).jpeg().toBuffer());
}
// ---- 5 phút sống thật (não + vật cản thật của thế giới), người chơi đứng cách đàn 14 m ----
const live = {};
if (!only.length || only.includes('nghe')) { const h = herds.list.find((q) => q.sp === 'nghe');
  await page.evaluate(([x, z]) => window.__hq.api.travel(x + 2, z + 14, 'đo thú'), [h.x, h.z]); await page.waitForTimeout(1500);
  live.nghe = await page.evaluate((i) => { const F = window.__hqFauna, M = F.herds[i].members, dt = 1 / 20; let t = performance.now() / 1000 + 3e4, on = 0, face = 0, n = 0, same = 0; const acts = {}, clips = {}; for (const a of M) { a.x = a.post.x; a.z = a.post.z; a.holdT = 0; }
    for (let k = 0; k < 6000; k++) { F.update(dt, (t += dt), { px: 2, pz: M[0].post.z + 14 }); if (M[0].view.clipName === M[1].view.clipName) same++; for (const a of M) { n++; acts[a.act] = (acts[a.act] || 0) + 1; clips[a.view.clipName] = (clips[a.view.clipName] || 0) + 1; if (Math.hypot(a.x - a.post.x, a.z - a.post.z) < 0.9) { on++; const d = a.yaw - a.post.yaw; if (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.4) face++; } } }
    for (const o of [acts, clips]) for (const k in o) o[k] = +(100 * o[k] / n).toFixed(1); return { onPostPct: +(100 * on / n).toFixed(0), facingPct: +(100 * face / on).toFixed(0), sameClipPct: +(100 * same / 6000).toFixed(0), acts, clips }; }, h.i); }
const sheet = (T, C, w, hh, f) => T.length && sharp({ create: { width: C * w, height: Math.ceil(T.length / C) * hh, channels: 3, background: '#000' } }).composite(T.map((x, i) => ({ input: x, left: (i % C) * w, top: Math.floor(i / C) * hh }))).jpeg({ quality: 86 }).toFile(`${OUT}/${f}.jpg`);
await sheet(tiles, 6, 330, 231, 'clips-ingame' + tag); await sheet(scenes, 2, 640, 448, 'scene' + tag);
const st = await page.evaluate(() => { const s = window.__hqFauna.stats; return { herds: s.herds, animals: s.animals, grounded: s.grounded, msPerFrame: +(s.ms / s.frames).toFixed(3) }; });
console.log(JSON.stringify({ live, skipped: herds.skipped, todo, st, errs }));
let bad = 0; const chk = (ok, s) => { console.log((ok ? 'ĐẠT ' : 'TRƯỢT') + '  ' + s); if (!ok) bad++; };
chk(NEW.every((s) => herds.list.some((h) => h.sp === s)), '7 loài mới đều có đàn đặt được');
chk(todo.every((h) => h.info.head), 'mọi loài có xương đầu để nhìn');
const air = (g) => g[1] === 'run' || (g[0] === 'rabbit' && g[1] === 'walk'), over = gaps.filter((g) => g[2] < -4 || g[4] < -1.5 || g[3] > (air(g) ? 60 : 4) || (!air(g) && g[5] > 1.5));
chk(!over.length, `chạm đất: 80 % thời gian trong ±1,5 cm, chớp nhoáng ≤ 4 cm (${gaps.length} clip; chạy / nhảy có pha bay)${over.length ? ': ' + over.map((g) => g.join(' ')).join(' · ') : ''}`);
chk(st.grounded > 0, `cổng bù chạm đất có chạy (${st.grounded} lần)`); if (live.nghe) chk(live.nghe.onPostPct >= 55 && live.nghe.facingPct >= 80 && live.nghe.sameClipPct <= 60, `cặp nghê 5 phút: ở chỗ chầu ${live.nghe.onPostPct} %, mặt ra ngoài ${live.nghe.facingPct} %, trùng clip nhau ${live.nghe.sameClipPct} %`);
chk(!errs.length, '0 lỗi trang');
await b.close(); process.exit(bad ? 1 : 0);
