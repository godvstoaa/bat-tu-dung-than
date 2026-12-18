// Đọc stats() của hệ cỏ ở một bậc đồ hoạ khoá trước: node flora-tier-stats.mjs <url> <high|mid|low> [x z]
import { chromium } from 'playwright';
const [url, q, xa = '2180', za = '0'] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await context.addInitScript((q) => { try { localStorage.setItem('huyenquan:quality', q); localStorage.removeItem('huyenquan:autoLow'); } catch (e) { /* ignore */ } }, q);
const page = await context.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 120000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 });
await page.evaluate(() => window.__hq.renderer.setDebugHour?.(10)); await page.waitForTimeout(2000);
await page.evaluate(([x, z]) => { document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()); return window.__hq.api.travel(x, z, 'đo'); }, [Number(xa), Number(za)]);
await page.waitForTimeout(9000);
const r = await page.evaluate(() => {
  const F = window.__flora, s = F.stats(), D = F.__dbg;
  return { quality: s.quality, calls: s.calls, inst: s.instances, tris: s.tris, budget: s.budgetTris, enabled: s.enabled, empty: s.empty, field: s.field, parts: D.parts.map((p) => ({ node: p.node, n: p.mesh.geometry.instanceCount, cap: p.cap, vis: p.mesh.visible })), cards: D.UC ? { sizes: D.UC.uCardSize.value.map((v) => v.toArray().map((x) => +x.toFixed(2))) } : null, info: window.__hq.renderer.frameStats?.() };
});
console.log(q, JSON.stringify(r), errs.length ? 'LỖI ' + errs.join(' | ') : '');
await browser.close();
