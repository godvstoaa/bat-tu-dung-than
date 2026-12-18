// ============================================================================
//  ẢNH ĐIỆN THOẠI 390×844 — nghiệm thu việc «Cỏ giống thật» đợt 2 (26/11/2026) trên khung điện thoại dọc.
//  Tương tự scripts/shot-flora.mjs (cùng cổng vào game, cùng giờ, cùng cách đặt người + camera) nhưng khung
//  390×844 tỉ lệ điểm ảnh 2, cảm ứng. Mỗi điểm: ảnh camera game + số đo frameStats / p95 → <out>/<id>-phone.png.
//    ONLY=mo-thap QUALITY=mid node scripts/flora-grass2-phone.mjs http://127.0.0.1:5320/game.html <thư mục ra>
//  Chỉ điểm có toạ độ tường minh (at.x / at.z). Script chỉ đọc — không sửa game.
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { SHOTS } from './flora-shots.mjs';

const argv = process.argv.slice(2);
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5320/game.html';
const OUT = argv.find((a) => !a.startsWith('http')) || 'output/flora-char-2026-11-25/grass2/after/phone';
const ONLY = (process.env.ONLY || 'mo-thap').split(',').filter(Boolean);
const HOUR = Number(process.env.HOUR || 10), QUALITY = process.env.QUALITY || 'mid';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await context.addInitScript((q) => { try { localStorage.setItem('huyenquan:quality', q); localStorage.removeItem('huyenquan:autoLow'); } catch (e) { /* ignore */ } }, QUALITY);
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
await page.goto(URL_, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 120000 });
if (await page.$('#hq-gate input[name=date]')) {
  const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
  if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
}
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 });
await page.evaluate((h) => window.__hq.renderer.setDebugHour?.(h), HOUR);
await page.waitForTimeout(3000);
const clean = () => page.evaluate(() => document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()));
const shoot = async (path) => { await page.screenshot({ path }); await page.waitForTimeout(400); return page.screenshot({ path }); }; // hai lần: khung WebGL đen thi thoả ra đầu phiên
const results = [];
for (const s of SHOTS) {
  if (!ONLY.includes(s.id) || s.at.x == null) continue;
  const v = await page.evaluate(async (s) => {
    const R = window.__hq.renderer, gy = (x, z, y = 1) => (R.groundY ? R.groundY(x, z, y) : 0);
    const x = s.at.x, z = s.at.z, g = gy(x, z, s.at.y ?? 1), [dx, dz] = s.dir || [0, 1];
    const back = (dist, up) => { const cx = x - dx * dist, cz = z - dz * dist; return [cx, Math.max(g, gy(cx, cz, s.at.y ?? 1)) + up, cz]; };
    return { x, z, g, cams: { low: { pos: back(4, 1), look: [x, g + 0.25, z] }, macro: { pos: back(1.6, 0.5), look: [x, g + 0.05, z] } } };
  }, s);
  await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'chụp'), [v.x, v.z]);
  await page.waitForTimeout(s.waitMs || 9000);
  await clean();
  const files = [];
  await shoot(`${OUT}/${s.id}-phone.png`); files.push(`${s.id}-phone.png`);
  const stats = await page.evaluate(async () => {
    const d = []; let last = performance.now(); const t0 = last;
    await new Promise((res) => { const f = (t) => { d.push(t - last); last = t; if (t - t0 < 3000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    const q = d.slice(5).sort((p, r) => p - r), at = (k) => q[Math.min(q.length - 1, Math.floor(q.length * k))] ?? null;
    return { fs: window.__hq.renderer.frameStats?.() || null, frames: { n: q.length, p50: at(0.5), p95: at(0.95) }, dpr: window.devicePixelRatio, size: [innerWidth, innerHeight] };
  });
  for (const [nm, c] of Object.entries(v.cams)) {
    await page.evaluate((c) => window.__hq.renderer.setDebugCam(c), c);
    await page.waitForTimeout(1300); await clean();
    await shoot(`${OUT}/${s.id}-${nm}-phone.png`); files.push(`${s.id}-${nm}-phone.png`);
  }
  await page.evaluate(() => window.__hq.renderer.setDebugCam(null));
  results.push({ id: s.id, at: { x: +v.x.toFixed(1), z: +v.z.toFixed(1) }, ...stats, files });
  console.log(s.id, JSON.stringify(stats.fs), `p95 ${stats.frames.p95?.toFixed(1)} ms`, JSON.stringify(stats.size), 'dpr', stats.dpr);
}
writeFileSync(`${OUT}/stats.json`, JSON.stringify({ url: URL_, quality: QUALITY, hour: HOUR, results, errs }, null, 1));
console.log(`xong ${results.length} điểm · ${errs.length} lỗi · ${OUT}`);
await browser.close();
