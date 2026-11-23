// DÒNG THỜI GIAN BỘ NHỚ SAU DỊCH CHUYỂN (docs/IOS-DICH-CHUYEN-MANIFEST.md §11): giả lập iPhone, nhảy tới (X,Z), mỗi 500 ms in
// bộ nhớ riêng tiến trình trang + heap JS + các dòng nhật ký sập mới (crashlog) → biết bước nào làm bộ nhớ vọt.
//   URL=… X=4918 Z=1142 SECS=30 node scripts/tien-timeline.mjs
import { chromium, devices } from 'playwright';
import { execSync } from 'child_process';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const ctx = await browser.newContext({ ...devices['iPhone 13 Pro'], viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const bcdp = await browser.newBrowserCDPSession();
const procMem = async () => {
  const { processInfo } = await bcdp.send('SystemInfo.getProcessInfo');
  const ids = processInfo.filter((p) => p.type === 'renderer').map((p) => p.id);
  const out = execSync(`powershell -NoProfile -Command "Get-Process -Id ${ids.join(',')} | ForEach-Object { $_.PrivateMemorySize64 }"`).toString();
  return Math.max(...out.trim().split('\n').map((b) => Math.round(Number(b) / 1e6)));
};
await page.goto(process.env.URL, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 90000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 60000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 180000 });
await page.waitForTimeout(5000);
const X = Number(process.env.X || 4918), Z = Number(process.env.Z || 1142);
let seen = 0; const crumbs = () => page.evaluate(() => JSON.parse(localStorage.getItem('huyenquan:crashlog') || '{}').crumbs || []);
seen = (await crumbs()).length;
console.log('trước', await procMem(), 'MB');
await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'đo'), [X, Z]);
const t0 = Date.now(); let peak = 0;
for (let i = 0; i < Number(process.env.SECS || 30) * 2; i++) {
  await page.waitForTimeout(500);
  const r = await procMem(); peak = Math.max(peak, r);
  const h = await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6));
  const c = await crumbs(); const fresh = c.slice(seen).filter((l) => !/^\S+ nhịp/.test(l)); seen = c.length;
  console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s  trang ${String(r).padStart(5)} MB  heap ${String(h).padStart(5)}  ${fresh.join(' | ').slice(0, 200)}`);
}
console.log('đỉnh', peak, 'MB', 'nhả GPU', JSON.stringify(await page.evaluate(() => globalThis.__gpuFree ? { MB: Math.round(globalThis.__gpuFree.bytes / 1e6), docLai: globalThis.__gpuFree.readback } : null)));
if (process.env.RB) for (const [k, n] of await page.evaluate(() => [...(globalThis.__rb || new Map())].sort((a, b) => b[1] - a[1]).slice(0, 14))) console.log(String(n).padStart(6), k.slice(0, 230));
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
await browser.close();
