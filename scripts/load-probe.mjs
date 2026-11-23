// ĐO MÀN NẠP (docs/IOS-DICH-CHUYEN-MANIFEST.md §13): giả lập iPhone, mức chất lượng Q (mặc định mid), lấy mẫu bộ nhớ tiến trình trang
// mỗi 250 ms từ lúc bấm vào game tới 6 s sau khi màn nạp mở; in đỉnh + số hình / texture / shader trên GPU + ước tính GPU.
//   URL=… Q=mid node scripts/load-probe.mjs
import { chromium, devices } from 'playwright';
import { execSync } from 'child_process';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const ctx = await browser.newContext({ ...devices['iPhone 13 Pro'], viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
if (process.env.Q) await page.addInitScript((q) => { try { localStorage.setItem('huyenquan:quality', q); localStorage.setItem('huyenquan:iosq2', '1'); } catch (e) { /* */ } }, process.env.Q);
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
let peak = 0, done = false, after = 0;
const t0 = Date.now();
while (after < 24) {
  await new Promise((r) => setTimeout(r, 250));
  peak = Math.max(peak, await procMem());
  if (!done) done = await page.evaluate(() => !!document.getElementById('hq-loading')?.hidden).catch(() => false); else after++;
}
const st = await page.evaluate(() => {
  const R = window.__hq.renderer, i = R.webgl.info, sc = R.scene, T = new Set(), G = new Set();
  sc.traverse((o) => { if (o.geometry) G.add(o.geometry); for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture) T.add(t); } });
  let gb = 0; for (const g of G) { if (!R.webgl.properties || true) {} for (const a of Object.values(g.attributes)) gb += (a.count || 0) * (a.itemSize || 1) * 4; if (g.index) gb += g.index.count * 4; }
  let tb = 0; for (const t of T) { const im = t.image; const w = im?.width || im?.data?.width || t.userData.w || 0, h = im?.height || im?.data?.height || t.userData.h || 0; tb += Math.min(w, 1024) * Math.min(h, 1024) * 4 * 1.33; }
  return { q: document.documentElement.dataset.hqQuality, hinhGPU: i.memory.geometries, textureGPU: i.memory.textures, shader: i.programs.length, texCanhMB: Math.round(tb / 1e6), hinhCanhMB: Math.round(gb / 1e6) };
});
console.log(`nạp ${((Date.now() - t0) / 1000).toFixed(0)} s · đỉnh trang ${peak} MB · lúc xong ${await procMem()} MB ·`, JSON.stringify(st));
await browser.close();
