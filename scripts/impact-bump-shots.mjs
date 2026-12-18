// ============================================================================
//  ẢNH «ĐẼM TƯỜNG» GỌI THẲNG QUA API ĐẠO DIỄN (window.__impact.bump) — bổ sung cho scripts/impact-shots.mjs:
//  harness «tự bước vật lý» của script kia chưa đi tới được tường (NPC đứng cạnh chặn), nên hiệu ứng đâm tường
//  chưa có ảnh. Script này: tìm mặt tường bằng motion.surfaceAt, đặt camera nhìn nghiêng vào tường, gọi bump
//  (đi · nhảy) rồi chụp theo thời gian thật (JPEG nhỏ để mỗi ảnh ~0,15 s). Chỉ đọc / điều khiển — không sửa game.
//    node scripts/impact-bump-shots.mjs [url] [outDir]
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5305/game.html';
const OUT = argv.find((a) => !a.startsWith('http')) || 'output/flora-char-2026-11-25/impact/shots-bump';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await context.addInitScript(() => { try { localStorage.setItem('huyenquan:quality', 'high'); localStorage.removeItem('huyenquan:autoLow'); } catch (e) { /* ignore */ } });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && !/Failed to load resource|WebSocket|ECONNREFUSED|proxy error/.test(t)) errs.push('console: ' + t.slice(0, 200)); });
await page.goto(URL_, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 120000 });
if (await page.$('#hq-gate input[name=date]')) {
  const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
  if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
}
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 });
await page.evaluate(() => window.__hq.renderer.setDebugHour?.(10));
await page.waitForTimeout(2000);
const report = { url: URL_, errs };
// tìm mặt tường (đứng ở phía +x của tường thành đông, nhìn về −x)
const wall = await page.evaluate(async () => {
  const MO = await import('/src/game/motion.js'), T = await import('/src/game/terrain.js');
  for (let z = -90; z <= 90; z += 3) for (let x = 2178; x > 2090; x -= 0.5) if (MO.surfaceAt(x, z, T.heightAt(x, z) + 0.3).solid) return [x, z, +T.heightAt(x + 5, z).toFixed(2)];
  return null;
});
report.wall = wall;
if (wall) {
  const [wx, wz, h] = wall;
  // người chơi đứng cách tường 1,2 m; camera chếch 35° nhìn vào điểm chạm, cao 1,5 m
  await page.evaluate(([wx, wz, h]) => {
    document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove());
    const px = wx + 1.2, pz = wz;
    window.__wall = { wx, wz, h };
    window.__wallCam = () => { const R = window.__hq.renderer; R.setDebugCam({ pos: [wx + 4.2, h + 1.5, wz + 2.6], look: [wx + 0.2, h + 0.9, wz] }); };
    window.__hq.api.travel(px, pz, 'chụp đâm tường');
  }, wall);
  await page.waitForTimeout(4000);
  const has = await page.evaluate(() => !!window.__impact);
  report.hasImpact = has;
  // mỗi ảnh JPEG nhỏ mất ~0,15–0,25 s → 4 ảnh liên tiếp tương ứng ~0 · 0,2–0,3 · 0,4–0,5 · 0,7–0,9 s sau cú va
  const shoot = async (name, fn) => {
    await page.evaluate(fn);
    const t0 = Date.now(), at = [];
    for (let i = 1; i <= 4; i++) { await page.screenshot({ type: 'jpeg', quality: 82, path: `${OUT}/${name}-${i}.jpg` }); at.push(Date.now() - t0); }
    report[name] = { framesMs: at };
  };
  await page.evaluate(() => { window.__wallCam(); document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()); });
  await page.screenshot({ type: 'jpeg', quality: 82, path: `${OUT}/b-before.jpg` });
  if (has) {
    await shoot('b-walk', () => { const w = window.__wall; window.__wallCam(); window.__impact.bump(w.wx + 0.35, w.h, w.wz, 1, 0, 9.5, 'stone', false); });
    await page.waitForTimeout(2500);
    await shoot('b-jump', () => { const w = window.__wall; window.__wallCam(); window.__impact.bump(w.wx + 0.35, w.h + 1.1, w.wz, 1, 0, 7, 'stone', true); });
    report.stats = await page.evaluate(() => (window.__impact.stats ? window.__impact.stats() : null));
  }
}
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report));
await browser.close();
