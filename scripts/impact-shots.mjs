// ============================================================================
//  ẢNH & SỐ ĐO «Đạo Diễn Va Chạm» TRONG GAME THẬT (server kiểm có móc, cổng 5313). Script chỉ ĐỌC / điều khiển — không sửa game.
//    node scripts/impact-shots.mjs [url] [--q=high|mid|low] [--mobile] [--only=a,b8,b30,c1,...] [--hour=10]
//                                    [--out=<thư mục>] [--tag=<tiền tố tên file>]   (id sand = sand26 · snow = snow8m)
//  · Hiệu ứng đi qua MÓC THẬT: đặt trạng thái người chơi (__hq.player.phys) hoặc tự bước vật lý (MO.moveFree rồi
//    FXJ.land → impactLand, impactObserve — y hệt main.js freeStep); ĐÚNG vòng lặp của game vẽ.
//  · ẢNH: đóng băng thời gian của Đạo Diễn đúng khung va chạm rồi bước TỪNG KHUNG 1/60 s (2 · 8 · 20 · 60 · 240 khung)
//    trước mỗi lần chụp — chụp một ảnh mất ~0,9 s nên canh thời gian thật không bắt được khung 0,1–0,4 s.
//  · SỐ ĐO: lượt riêng chạy THỜI GIAN THẬT (không đóng băng) — thời gian khung 2,6 s sau va chạm so với đứng yên,
//    frameStats đỉnh, đỉnh pool; HeapProfiler lấy mẫu cho 100 cú sau khi ấm pool.
//  Chờ vào game: __hq.renderer có VÀ #hq-loading.hidden === true (màn chờ ẩn rồi hiện lại một tích tắc sau cú bấm cổng).
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5313/game.html';
const QUALITY = arg('q', 'high'), MOBILE = argv.includes('--mobile'), HOUR = Number(arg('hour', 10));
const ONLY = new Set(arg('only', '').split(',').filter(Boolean));
const BASE = fileURLToPath(new URL('../output/flora-char-2026-11-25/impact/', import.meta.url));
// --out=<thư mục> · --tag=<tiền tố tên file> (việc asset Blender va chạm 26/11): ảnh trước / sau phải đặt tên KHÁC NHAU, không ghi đè ảnh nghiệm thu cũ
const OUTDIR = arg('out', '');
const OUT = OUTDIR ? path.join(path.resolve(fileURLToPath(new URL('../', import.meta.url)), OUTDIR), path.sep) : `${BASE}shots/${MOBILE ? 'phone-390x844' : 'desktop-1600x900'}-${QUALITY}/`;
mkdirSync(OUT, { recursive: true });
const tag = arg('tag', MOBILE ? 'phone' : 'desk');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ALIAS = { sand: 'sand26', snow: 'snow8m' };                                   // tên gọi trong đề bài va chạm Blender
const want = (id) => !ONLY.size || ONLY.has(id) || ONLY.has(ALIAS[id]);
const SITES = { grass: [2180, 0], dirt: [2170, 0], stone: [2160, 0], rock: [2300, -140], snow: [2240, -1720], water: [1240, 630] };

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const context = await browser.newContext(MOBILE
  ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  : { viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
await context.addInitScript((q) => { try { if (q) localStorage.setItem('huyenquan:quality', q); localStorage.removeItem('huyenquan:autoLow'); } catch (e) { /* ignore */ } }, QUALITY);
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 240)));
page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' && !/Failed to load resource|WebSocket/.test(t)) || /\[impact-hooks\]|\[impact\]/.test(t)) errs.push('console: ' + t.slice(0, 240)); });

// ---------------------------------------------------------------- vào game
async function boot() {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await page.goto(URL_, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#hq-gate button', { timeout: 180000 });
      if (await page.$('#hq-gate input[name=date]')) {
        const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
        if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
      }
      const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
      await go.first().waitFor({ timeout: 60000 }); await go.first().click();
      await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 300000 });
      return;
    } catch (e) { if (attempt === 3) throw e; console.log('vào game lỗi, thử lại:', e.message.slice(0, 120)); }
  }
}
await boot();
if (!(await page.evaluate(() => !!window.__impact && !!window.__impact.fx))) { console.error('window.__impact không có — server không phục bản đã móc. Chạy: node node_modules/vite/bin/vite.js --config scripts/impact-vite.config.mjs --port 5313'); process.exit(2); }

await page.evaluate(async (h) => {
  const R = window.__hq.renderer;
  R.setDebugHour?.(h);
  window.__impact.flush();                                                             // vẽ nốt atlas decal ngay
  const MO = await import('/src/game/motion.js'), T = await import('/src/game/terrain.js'), W = await import('/src/game/world.js'), OB = await import('/src/game/obstacles.js');
  const D = (window.__drv = { MO, T, W, OB, base: 5.6 });
  D.sync = () => {                                                                      // = phần ghi lại của main.js freeStep
    const pl = window.__hq.player, P = pl.phys, t = W.worldToTile(P.x, P.z);
    pl.x = t.x; pl.y = t.y; pl.alt = P.alt; pl.air = P.air; pl.swim = P.swim; pl.wade = P.wade; pl.y3 = P.y3; pl.waterY = P.waterY; pl.climb = !!P.climb; pl.gliding = P.gliding; pl.stamina = P.stamina; pl.path = [];
  };
  /** Đặt người chơi tại (x, z), cao hơn nền dy mét (dy > 0 = trên không — vòng lặp THẬT của game làm cú rơi). */
  D.tp = (x, z, dy = 0) => {
    const pl = window.__hq.player, P = pl.phys || (pl.phys = { x, z });
    const g = D.base(x, z);
    P.x = x; P.z = z; P.y3 = g + dy; P.vy = 0; P.air = dy > 0.05; P.climb = null; P.splash = 0; pl.sitting = false; pl.flying = false; pl.boat = null; pl.ride = null; pl.path = [];
    D.sync();
    return g;
  };
  /** Nhảy ĐÚNG như người chơi: bấm nút nhảy của game (pointerdown → moveIn.jump) — vòng lặp game làm toàn bộ cú nhảy. */
  /** Mốc đo độ cao: mặt đất, hoặc MẶT NƯỚC nếu chỗ đó ngập nước (rơi 8 m xuống sông = từ 8 m TRÊN mặt nước). */
  D.base = (x, z) => { const h = T.heightAt(x, z); return Math.max(MO.groundHeight(x, z, h + 1), MO.waterLevelAt(x, z, h + 1) ?? -1e9); };
  D.jump = () => { const b = document.getElementById('hq-jump'); if (!b) return false; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'touch' })); setTimeout(() => b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'touch' })), 60); return true; };
  /** Tự bước vật lý secs giây theo hướng thế giới (dx, dz) — mỗi khung 1 bước moveFree rồi impactLand / impactObserve như main.js. */
  D.run = (secs, dx, dz, o = {}) => new Promise((res) => {
    const t0 = performance.now(); let jumped = !o.jump;
    const f = (now) => {
      const P = window.__hq.player.phys, dt = Math.min(0.05, Math.max(0.004, (now - (D._last || now)) / 1000)); D._last = now;
      const preAir = !!P.air, preVy = P.vy || 0, inp = { dx, dz, mag: 1, sprint: !!o.sprint, jump: !jumped, hold: false, canClimb: false };
      jumped = true;
      D.OB.setActors([]);                                                            // NPC đứng cạnh («Khách Vãng Lai») chặn hướng đi — vòng lặp game đặt lại ở khung sau
      MO.moveFree(P, inp, dt, D.base);
      if (preAir && !P.air && preVy < -4) window.__impact.feedLand(P.x, P.y3, P.z, preVy, false);
      window.__impact.observe(P, { dx, dz, mag: 1, preAir, preVy }, dt);
      D.sync();
      if (now - t0 < secs * 1000) requestAnimationFrame(f); else { D._last = 0; D.driving = false; res(); }
    };
    D._last = 0; D.driving = true; requestAnimationFrame(f);
  });
  /** ĐÓNG BĂNG thời gian của Đạo Diễn đúng khung va chạm rồi BƯỚC TỪNG KHUNG 1/60 s. Vòng lặp game vẫn vẽ; vật lý game vẫn chạy. */
  D.arm = (on = true, obs = true, kinds = null) => {
    const d = window.__impact;
    D.armObs = obs; D.armKinds = kinds;
    if (!D.patched) {
      D.patched = true; D.realUpdate = d.update; D.realFeed = d.feedLand; D.realObserve = d.observe; D.paused = false; D.simT = 0;
      d.update = (dt, t, ctx) => { D.ctx = ctx; if (D.paused) D.realUpdate.call(d, 0, D.simT, ctx); else { D.simT = t; D.realUpdate.call(d, dt, t, ctx); } };
      d.feedLand = (...a) => { const r = D.realFeed.apply(d, a); if (D.armOn) D.paused = true; return r; };
      d.observe = (...a) => { if (D.driving && !a[1].dx && !a[1].dz && !a[1].mag) return null; const r = D.realObserve.apply(d, a); if (D.armOn && D.armObs && r && r.kind && !(D.armKinds && !D.armKinds.includes(r.kind))) D.paused = true; return r; };
    }
    D.armOn = on; D.paused = false;
  };
  D.freeze = () => { D.armOn = true; D.paused = true; };
  D.step = (n) => { const d = window.__impact; for (let i = 0; i < n; i++) { D.simT += 1 / 60; D.realUpdate.call(d, 1 / 60, D.simT, D.ctx || { px: 0, py: 0, pz: 0 }); } };
  D.release = () => { D.armOn = false; D.paused = false; };
  D.cam = (x, z, y, dist = 5.5, h = 2.4, az = 35, lookUp = 0.25) => {
    const a = (az * Math.PI) / 180;
    window.__hq.renderer.setDebugCam({ pos: [x + Math.sin(a) * dist, y + h, z + Math.cos(a) * dist], look: [x, y + lookUp, z] });
  };
  D.gameCam = () => window.__hq.renderer.setDebugCam(null);
  D.camFor = (o, x, z, g) => { if (o.cam === false) D.gameCam(); else D.cam(x, z, g, o.dist ?? 5.5, o.h ?? 2.4, o.az ?? 35, o.lookUp ?? 0.25); };
  D.clean = () => document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove());
  /** Lấy mẫu mỗi khung trong secs giây: thời gian khung + đỉnh pool / lệnh vẽ / tam giác của Đạo Diễn. */
  D.sample = (secs) => new Promise((res) => {
    const out = { frames: [], peak: { particles: 0, debris: 0, decals: 0, calls: 0, tris: 0 }, by: {} };
    const t0 = performance.now(); let last = t0;
    const f = (t) => {
      const st = window.__impact.stats();
      for (const k in out.peak) out.peak[k] = Math.max(out.peak[k], st[k]);
      for (const k in st.debrisByFamily) out.by[k] = Math.max(out.by[k] || 0, st.debrisByFamily[k]);
      out.frames.push(t - last); last = t;
      if (t - t0 < secs * 1000) requestAnimationFrame(f); else res(out);
    };
    requestAnimationFrame(f);
  });
  D.now = () => { const st = window.__impact.stats(); return { particles: st.particles, debris: st.debris, decals: st.decals, decalsFoot: st.decalsFoot, calls: st.calls, tris: st.tris, pos: st.player && st.player.map((v) => +v.toFixed(2)) }; };
  D.st = () => { const s = window.__impact.stats(); return JSON.parse(JSON.stringify({ quality: s.quality, cheap: s.cheap, decals: s.decals, decalsImpact: s.decalsImpact, decalsFoot: s.decalsFoot, debris: s.debris, debrisByFamily: s.debrisByFamily, particles: s.particles, calls: s.calls, tris: s.tris, gpuBytes: s.gpuBytes, atlasReady: s.atlasReady, assets: s.assets, events: s.events, player: s.player })); };
  D.fs = () => window.__hq.renderer.frameStats();
}, HOUR);

const results = { url: URL_, quality: QUALITY, device: MOBILE ? 'phone 390×844 @2x' : 'desktop 1600×900', hour: HOUR, idle: null, shots: [], realtime: {} };
const lum = async (buf) => { const s = await sharp(buf).stats(); return (s.channels[0].mean + s.channels[1].mean + s.channels[2].mean) / 3; };
async function snap(name) {
  const file = `${OUT}${tag}-${name}.png`;
  let buf = await page.screenshot({ path: file });
  if ((await lum(buf)) < 5) { await sleep(1500); buf = await page.screenshot({ path: file }); }     // WebGL đầu phiên thi thoảng ra khung đen → chụp lại
  return `${tag}-${name}.png`;
}
const fstat = (f) => { const q = f.filter((x) => x > 0).sort((a, b) => a - b); return { n: q.length, p50: +q[Math.floor(q.length * 0.5)]?.toFixed(1), p95: +q[Math.floor(q.length * 0.95)]?.toFixed(1), max: +q[q.length - 1]?.toFixed(1) }; };
async function travel(x, z, label) {
  const ok = await page.evaluate(([x, z, l]) => window.__hq.api.travel(x, z, l), [x, z, label]);
  if (!ok) console.log('  travel bị chặn:', JSON.stringify(await page.evaluate(() => window.__hq.api.fastTravelBlockReason?.())));
  await page.waitForFunction(() => { const i = window.__hq.renderer?.info?.(); return i && !(i.pending > 0); }, null, { timeout: 40000 }).catch(() => {});
  await sleep(1500);
  return ok;
}
const fsPeak = () => page.evaluate(() => { const f = window.__drv.fs(); return { calls: f.calls, tris: f.tris, progs: f.progs, geo: f.geo, tex: f.tex }; });
const planNow = () => page.evaluate(() => ({ surface: window.__impact.plan.surface, tier: window.__impact.plan.tier }));
const raf2 = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const waitHit = (id) => page.waitForFunction(() => window.__drv.paused === true, null, { timeout: 9000 }).catch(() => console.log(`  ${id}: KHÔNG thấy va chạm (chưa đóng băng)`));
async function clearOld(x, z) { await page.evaluate(([x, z]) => { window.__impact.fx.decals.update(60, 1e6, 1e6); window.__drv.tp(x, z, 0.05); }, [x, z]); await sleep(450); }
/** Chụp dãy khung: bước tới từng mốc (khung 1/60 s kể từ lúc va chạm), chờ 2 khung vẽ rồi chụp; ghi số hạt / mảnh / decal lúc đó. */
async function shots(id, frames) {
  const files = [], at = []; let last = 0;
  for (const f of frames) {
    await page.evaluate((n) => window.__drv.step(n), f - last); last = f;
    await raf2();
    files.push(await snap(`${id}-${files.length + 1}`)); at.push({ frame: f, ms: Math.round((f * 1000) / 60), ...(await page.evaluate(() => window.__drv.now())) });
  }
  return { files, at };
}
/** Lượt THỜI GIAN THẬT (không đóng băng, không chụp): thời gian khung + đỉnh pool trong 2,6 s sau va chạm, so với 2 s đứng yên. */
async function settleFrames() {
  for (let i = 0; i < 8; i++) { const s = await page.evaluate(() => window.__drv.sample(0.6)); const q = s.frames.slice(2).sort((a, b) => a - b); if ((q[Math.floor(q.length * 0.95)] || 0) < 70) return true; await sleep(700); }
  return false;
}
async function realtime(id, x, z, dy, opt = {}) {
  await settleFrames();
  const done = page.evaluate(([x, z, dy, o]) => { window.__drv.release(); window.__drv.clean(); const g = window.__drv.tp(x, z, dy); window.__drv.camFor(o, x, z, g); return window.__drv.sample(2.6); }, [x, z, dy, opt]);
  const c0 = JSON.stringify(await page.evaluate(() => window.__impact.count));
  await page.waitForFunction((c) => JSON.stringify(window.__impact.count) !== c, c0, { timeout: 9000 }).catch(() => {});
  const peakFs = await fsPeak();
  const sample = await done;
  const idleF = await page.evaluate(() => window.__drv.sample(2.0));
  const rec = { frame: fstat(sample.frames), frameIdle: fstat(idleF.frames), peak: sample.peak, by: sample.by, frameStatsPeak: peakFs };
  results.realtime[id] = rec; console.log('  thời gian thật', id, JSON.stringify({ frame: rec.frame, idle: rec.frameIdle, peak: rec.peak, fs: peakFs }));
  await sleep(2600);
  return rec;
}
/** THẾ RƠI GIỮA KHÔNG (nhóm p): thả người chơi từ dy mét, KHÔNG đóng băng, chụp liên tiếp ảnh JPEG nhỏ (~0,15–0,25 s mỗi ảnh);
 *  ghi thời điểm thật của từng ảnh kể từ lúc thả để biết ảnh nào đang rơi / đã đáp. */
async function airShots(id, x, z, dy, opt = {}) {
  await travel(x, z, id); await clearOld(x, z);
  await page.evaluate(([x, z, dy, o]) => { window.__drv.release(); window.__drv.clean(); const g = window.__drv.tp(x, z, dy); window.__drv.camFor(o, x, z, g); }, [x, z, dy, opt]);
  const t0 = Date.now(), files = [], at = [];
  for (let i = 1; i <= (opt.n || 8); i++) {
    const file = `${OUT}${tag}-${id}-${i}.jpg`;
    await page.screenshot({ type: 'jpeg', quality: 86, path: file });
    files.push(path.basename(file)); at.push({ ms: Date.now() - t0, ...(await page.evaluate(() => window.__drv.now())) });
  }
  const rec = { id, kind: 'air', site: [x, z], drop: dy, files, at, events: await page.evaluate(() => window.__drv.st().events) };
  results.shots.push(rec); console.log(id, JSON.stringify(rec.at.map((a) => a.ms)));
  return rec;
}
/** Rơi tự do từ dy mét tại (x, z): ĐỢI vòng lặp game làm cú đáp (FXJ.land → móc → đóng băng), chụp dãy khung. */
async function fall(id, x, z, dy, opt = {}) {
  await travel(x, z, id); await clearOld(x, z);
  if (opt.real) { await realtime(id, x, z, dy, opt); await clearOld(x, z); }                // lượt đo thời gian thật để lại vết → xoá: không in ĐÈ 2 lớp (nhân đôi độ tối)
  await page.evaluate(([x, z, dy, o]) => { window.__drv.clean(); const g = window.__drv.tp(x, z, dy); window.__drv.camFor(o, x, z, g); window.__drv.arm(true); }, [x, z, dy, opt]);
  await sleep(Math.max(0, Math.sqrt((2 * dy) / 20) * 1000 - 60));
  await waitHit(id);
  const sh = await shots(id, opt.frames || [2, 8, 20, 60, 240]);
  await page.evaluate(() => window.__drv.release());
  const plan = await planNow();
  const rec = { id, kind: 'fall', at: [x, z], drop: dy, ...sh, surface: plan.surface, tier: plan.tier, frameStatsPeak: await fsPeak(), events: await page.evaluate(() => window.__drv.st().events) };
  results.shots.push(rec); console.log(id, JSON.stringify({ surface: rec.surface, tier: rec.tier, last: sh.at[sh.at.length - 1] }));
  return rec;
}
/** Tự bước vật lý theo hướng (dx, dz) trong secs giây (vòng lặp game vẫn vẽ). */
async function driven(id, x, z, dx, dz, secs, o = {}) {
  await travel(x, z, id);
  await page.evaluate(([x, z]) => { window.__drv.tp(x, z, 0.05); }, [x, z]); await sleep(450);
  await page.evaluate(([x, z, o]) => { window.__drv.clean(); window.__drv.camFor(o, x + (o.camX || 0), z, window.__drv.T.heightAt(x, z) + (o.camY || 0)); if (o.freezeOnHit) window.__drv.arm(true, true, o.kinds || null); else window.__drv.release(); }, [x, z, o]);
  const t0 = Date.now(), files = [], tl = [];
  const running = page.evaluate(([s, dx, dz, o]) => window.__drv.run(s, dx, dz, o), [secs, dx, dz, o]);
  let last = 0;
  if (o.freezeOnHit) {
    await waitHit(id);
    for (const f of [2, 8, 16, 36]) { await page.evaluate((n) => window.__drv.step(n), f - last); last = f; await raf2(); files.push(await snap(`${id}-${files.length + 1}`)); tl.push({ frame: f, ...(await page.evaluate(() => window.__drv.now())) }); }
    await page.evaluate(() => window.__drv.release());
  } else for (const ms of o.snaps || [1300, 2500, 3700]) { await sleep(Math.max(0, ms - (Date.now() - t0))); files.push(await snap(`${id}-${files.length + 1}`)); tl.push({ ms: Date.now() - t0, ...(await page.evaluate(() => window.__drv.now())) }); }
  await running;
  const after = await page.evaluate(() => window.__drv.st());
  const rec = { id, kind: 'driven', at: [x, z], files, at: tl, events: after.events, decalsFoot: after.decalsFoot };
  results.shots.push(rec); console.log(id, JSON.stringify({ events: after.events, decalsFoot: after.decalsFoot, at: tl }));
  return rec;
}
/** Gọi tay API land() với nền chỉ định (nền không có gần điểm thử: cát, gỗ) — đóng băng ngay khung đầu. */
async function forced(id, kind, v, opt = {}) {
  const x = SITES.dirt[0] + (opt.dx || 0), z = SITES.dirt[1] + (opt.dz || 0);
  await page.evaluate(([x, z, o]) => { window.__drv.clean(); window.__drv.tp(x + 2, z + 2, 0.05); window.__drv.camFor(o, x, z, window.__drv.T.heightAt(x, z)); }, [x, z, opt]);
  await sleep(300);
  await page.evaluate(([x, z, kind, v]) => { window.__impact.fx.decals.update(60, 1e6, 1e6); window.__drv.freeze(); window.__impact.land(x, window.__drv.T.heightAt(x, z), z, v, kind); }, [x, z, kind, v]);
  const sh = await shots(id, opt.frames || [2, 8, 20, 60, 240]);
  await page.evaluate(() => window.__drv.release());
  const rec = { id, kind: 'forced', forcedSurface: kind, v, ...sh, frameStatsPeak: await fsPeak() };
  results.shots.push(rec); console.log(id, JSON.stringify({ forced: kind, last: sh.at[sh.at.length - 1] }));
  return rec;
}

// ---------------------------------------------------------------- số đo nền (không hiệu ứng)
await travel(2180, 0, 'đo va chạm');
results.idle = await page.evaluate(() => { const f = window.__drv.fs(); const gl = window.__hq.renderer.webgl.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return { frameStats: f, info: window.__hq.renderer.info(), quality: document.documentElement.dataset.hqQuality, dpr: window.__hq.renderer.webgl.getPixelRatio(), stats: window.__drv.st(), gl: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) }; });
console.log('nền', JSON.stringify({ fs: results.idle.frameStats, q: results.idle.quality, dpr: results.idle.dpr, gl: results.idle.gl, impact: { calls: results.idle.stats.calls, gpuMB: +(results.idle.stats.gpuBytes / 1048576).toFixed(2), atlas: results.idle.stats.atlasReady, assets: results.idle.stats.assets } }));

// (a) nhảy thường trên cỏ — nút nhảy THẬT của game (#hq-jump). Vật lý game vẫn chạy khi Đạo Diễn đóng băng, nên
//     lúc BẬT và lúc ĐÁP chụp trong hai lần nhảy riêng (lần đáp chỉ ghim ở FXJ.land).
if (want('a')) {
  await travel(SITES.grass[0], SITES.grass[1], 'a');
  for (const [id, o, obs, frames] of [['a-takeoff', { dist: 3.6, h: 1.1, az: 70, lookUp: 0.3 }, true, [2, 6, 14]], ['a-jump', { dist: 4.2, h: 1.3, az: 55, lookUp: 0.4 }, false, [2, 8, 22, 90]], ['a-jump-game', { cam: false }, false, [2, 8, 22, 90]]]) {
    await clearOld(2180, 0);
    await page.evaluate(([o, obs]) => { window.__drv.clean(); window.__drv.camFor(o, 2180, 0, 0.44); window.__drv.arm(true, obs); }, [o, obs]);
    await page.evaluate(() => window.__drv.jump());
    await waitHit(id);
    const sh = await shots(id, frames);
    await page.evaluate(() => window.__drv.release());
    results.shots.push({ id, kind: 'jump', ...sh, plan: await planNow(), frameStatsPeak: await fsPeak() });
    console.log(id, JSON.stringify({ plan: await planNow(), at: sh.at }));
  }
}
// (b) rơi có gia tốc 8 m / 30 m trên đất
if (want('b8')) await fall('b-dirt-8m', SITES.dirt[0], SITES.dirt[1], 8, { real: true });
if (want('b30')) await fall('b-dirt-30m', SITES.dirt[0], SITES.dirt[1], 30, { dist: 7, h: 3.2, real: true });
if (want('b30g')) await fall('b-dirt-30m-game', SITES.dirt[0], SITES.dirt[1], 30, { cam: false });
// (c) đâm tường khi đi bộ / khi nhảy — tường thành phía đông = vật cản đầu tiên về phía -x
if (want('c1') || want('c2')) {
  const wall = await page.evaluate(() => {
    const { MO, T } = window.__drv;
    for (let z = -90; z <= 90; z += 3) for (let x = 2178; x > 2090; x -= 0.5) if (MO.surfaceAt(x, z, T.heightAt(x, z) + 0.3).solid) return [x, z, +T.heightAt(x + 5, z).toFixed(2)];
    return null;
  });
  results.wall = wall; console.log('tường:', JSON.stringify(wall));
  if (wall) {
    const [wx, wz] = wall;
    await driven('c-wall-walk', wx + 6.5, wz, -1, 0, 1.9, { freezeOnHit: true, kinds: [7], camX: 1.2, dist: 4.4, h: 1.6, az: 118, lookUp: 0.9 });
    await driven('c-wall-jump', wx + 9, wz, -1, 0, 1.6, { freezeOnHit: true, kinds: [7], sprint: true, jump: true, camX: 1.2, dist: 5, h: 1.8, az: 118, lookUp: 1.0 });
  }
}
// (p) THẾ NGƯỜI (impact-poses.js qua móc R1 — nhóm kiểm 26/11): cận camera, khung dày quanh lúc tiếp đất (thế rơi → gập gối /
//     kiễu chống tay → trở về thế đứng) + loạt ảnh thời gian thật giữa không.   --only=p
if (want('p')) {
  const PCAM = { dist: 3.4, h: 1.15, az: 38, lookUp: 0.8, frames: [1, 3, 6, 10, 16, 24, 36, 54, 90, 150, 300] };
  await airShots('p-air-12m', SITES.grass[0] + 3, SITES.grass[1] + 3, 12, { dist: 8, h: 4.2, az: 38, lookUp: 6.0, n: 8 });
  await fall('p-land-8m', SITES.grass[0] + 3, SITES.grass[1] + 3, 8, PCAM);
  await fall('p-land-30m', SITES.dirt[0] + 2, SITES.dirt[1] + 2, 30, { ...PCAM, dist: 4.2 });
}
// (d) chất nền khác nhau
if (want('stone8')) await fall('d-stone-8m', SITES.stone[0], SITES.stone[1], 8);
if (want('stone30')) await fall('d-stone-30m', SITES.stone[0] + 1.5, SITES.stone[1], 30, { dist: 6.5, h: 3, real: true });
if (want('grass30')) await fall('d-grass-30m', SITES.grass[0] + 3, SITES.grass[1] + 3, 30, { dist: 6.5, h: 3 });
if (want('rock')) await fall('d-rock-8m', SITES.rock[0], SITES.rock[1], 8, { dist: 5.5, h: 2.6, az: 60 });
if (want('water')) await fall('d-water-8m', SITES.water[0], SITES.water[1], 8, { dist: 6, h: 2.2, real: true });
if (want('snow')) await fall('d-snow-8m', SITES.snow[0], SITES.snow[1], 8);
if (want('sand')) await forced('d-sand-26', 'sand', 26, { dx: 5, dz: -5 });
if (want('wood')) await forced('d-wood-20', 'wood', 20, { dx: -5, dz: 6 });
// (e) lớp «vui»: dấu chân khi đi trên đất (thời gian thật — vệt dài 3 s)
if (want('feet')) await driven('e-footprints', SITES.dirt[0] + 9, SITES.dirt[1] - 5, -1, 0, 3.0, { dist: 6.5, h: 4.4, az: 165, lookUp: 0.2 });
// (f) biến mất đúng hạn: vết T3 đất — bước khung tới 0,5 s · 40 s (còn nguyên) · 42 s (mờ dần) · 43 s (hết)
if (want('f')) {
  const [x, z] = [SITES.dirt[0] + 2, SITES.dirt[1] + 3];
  await travel(x, z, 'f');
  await page.evaluate(([x, z]) => { window.__drv.clean(); window.__drv.tp(x + 4, z + 4, 0.05); const g = window.__drv.T.heightAt(x, z); window.__drv.cam(x, z, g, 5.2, 3.8, 20, 0.1); window.__impact.fx.decals.update(60, 1e6, 1e6); window.__drv.arm(true, false); window.__drv.freeze(); window.__impact.land(x, g, z, 30, 'dirt'); }, [x, z]);
  const sh = await shots('f-crater', [30, 2400, 2500, 2700]);
  const st = await page.evaluate(() => ({ st: window.__drv.st(), visible: window.__impact.fx.decals.mesh.visible }));
  await page.evaluate(() => window.__drv.release());
  results.shots.push({ id: 'f-fade', kind: 'fade', ...sh, after: st.st, visibleAfter: st.visible }); console.log('f-fade', JSON.stringify({ at: sh.at, decalsImpact: st.st.decalsImpact, visible: st.visible }));
}
// phân bổ bộ nhớ của 100 cú liên tiếp sau khi ấm pool (CDP HeapProfiler lấy mẫu)
try {
  const cdp = await context.newCDPSession(page);
  await page.evaluate(() => { const d = window.__impact; for (let i = 0; i < 120; i++) { d.land(2170 + (i % 7) * 1.5, 0, (i % 5) * 1.2, 14 + (i % 13), ['dirt', 'rock', 'grass', 'stone'][i % 4]); d.update(0.05, i * 0.05, { px: 2170, py: 0, pz: 0 }); } for (let i = 0; i < 200; i++) d.update(0.05, 10 + i * 0.05, { px: 2170, py: 0, pz: 0 }); });
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 4096 });
  await page.evaluate(() => { const d = window.__impact; for (let i = 0; i < 100; i++) { d.land(2170 + (i % 7) * 1.5, 0, (i % 5) * 1.2, 14 + (i % 13), ['dirt', 'rock', 'grass', 'stone'][i % 4]); for (let f = 0; f < 8; f++) d.update(0.0167, 20 + i * 0.2 + f * 0.0167, { px: 2170, py: 0, pz: 0 }); } });
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  const nodes = new Map(); (function walk(nd) { nodes.set(nd.id, nd); for (const c of nd.children || []) walk(c); })(profile.head);
  let bytes = 0, total = 0; const byFn = {};
  for (const s of profile.samples) { total += s.size; let nd = nodes.get(s.nodeId), hit = null; for (let g = 0; nd && g < 200; g++) { if (/\/src\/game\/impact\//.test(nd.callFrame.url)) { hit = nd.callFrame.functionName || '(anonymous)'; break; } nd = nd.parent != null ? nodes.get(nd.parent) : null; } if (hit) { bytes += s.size; byFn[hit] = (byFn[hit] || 0) + s.size; } }
  results.alloc100 = { bytesInImpactFrames: bytes, perEvent: Math.round(bytes / 100), totalSampled: total, byFn: Object.entries(byFn).sort((a, b) => b[1] - a[1]).slice(0, 6) };
  console.log('cấp phát 100 cú (khung impact):', JSON.stringify(results.alloc100));
} catch (e) { results.alloc100 = { error: e.message.slice(0, 160) }; }
results.errs = errs.slice(0, 20);
const mx = (key) => Math.max(0, ...results.shots.map((s) => Math.max(0, ...(s.at || []).map((a) => a[key] || 0), ...(s.up || []).map((a) => a[key] || 0))));
results.peakAll = { particles: mx('particles'), debris: mx('debris'), decals: mx('decals'), calls: Math.max(0, ...Object.values(results.realtime).map((r) => r.peak.calls)) };
writeFileSync(`${OUT}${ONLY.size ? 'stats-' + [...ONLY].sort().join('_') + '.json' : 'stats.json'}` , JSON.stringify(results, null, 1));   // lượt --only riêng không ghi đè stats.json của lượt đầy đủ
console.log(`xong ${results.shots.length} kịch bản · ${errs.length} lỗi · ${OUT}`);
await browser.close();
