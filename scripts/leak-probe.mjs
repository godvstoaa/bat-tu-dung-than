// RÒ BỘ NHỚ NGOÀI HEAP JS (docs/IOS-DICH-CHUYEN-MANIFEST.md §17): trong tiên phủ, bộ nhớ tiến trình trang tăng ~3,5 MB/s trong khi heap JS đứng yên.
// Đếm theo thời gian: đọc-ngược-GPU, số hình / texture trong renderer, ArrayBuffer mới tạo (vá constructor), canvas, ImageBitmap.
import { chromium, devices } from 'playwright';
import { execSync } from 'child_process';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const ctx = await browser.newContext({ ...devices['iPhone 13 Pro'], viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.addInitScript(() => {
  const C = (globalThis.__alloc = { ab: 0, abBytes: 0, stacks: new Map(), canvas: 0, bitmap: 0 });
  for (const T of [Float32Array, Uint32Array, Uint16Array, Uint8Array, Int16Array, Int32Array, Uint8ClampedArray]) {
    // đếm mảng lớn (≥ 64 KB) tạo trong cửa sổ đo
    const P = new Proxy(T, { construct(t, a) { const r = Reflect.construct(t, a); if (C.on && r.byteLength >= 65536) { C.ab++; C.abBytes += r.byteLength; const s = (new Error().stack || '').split('\n').slice(2, 6).map((x) => x.trim().replace(/\(.*\/assets\//, '(').slice(0, 90)).join(' < '); C.stacks.set(s, (C.stacks.get(s) || 0) + r.byteLength); } return r; } });
    globalThis[T.name] = P;
  }
  const cE = Document.prototype.createElement; Document.prototype.createElement = function (n, ...a) { if (C.on && /canvas/i.test(n)) C.canvas++; return cE.call(this, n, ...a); };
  const cib = globalThis.createImageBitmap; globalThis.createImageBitmap = function (...a) { if (C.on) C.bitmap++; return cib.apply(this, a); };
});
const bcdp = await browser.newBrowserCDPSession();
const mem = async () => { const { processInfo } = await bcdp.send('SystemInfo.getProcessInfo'); const ids = processInfo.filter((p) => p.type === 'renderer').map((p) => p.id); return Math.max(...execSync(`powershell -NoProfile -Command "Get-Process -Id ${ids.join(',')} | ForEach-Object { $_.PrivateMemorySize64 }"`).toString().trim().split('\n').map((b) => Math.round(Number(b) / 1e6))); };
await page.goto(process.env.URL, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 90000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 60000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 180000 });
await page.waitForTimeout(4000);
if (process.env.X) { await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'đo'), [Number(process.env.X), Number(process.env.Z)]); await page.waitForTimeout(Number(process.env.WAIT || 30) * 1000); }
const snap = () => page.evaluate(() => { const r = window.__hq.renderer, R = r.renderer || r.gl || r.webgl || null; const info = R?.info; return { heap: Math.round(performance.memory.usedJSHeapSize / 1e6), rb: globalThis.__gpuFree?.readback, geo: info?.memory?.geometries, tex: info?.memory?.textures, ab: __alloc.ab, abMB: Math.round(__alloc.abBytes / 1e6), canvas: __alloc.canvas, bitmap: __alloc.bitmap, keys: R ? '' : Object.keys(r).slice(0, 30).join(',') }; });
await page.evaluate(() => { __alloc.on = true; });
for (let i = 0; i < Number(process.env.N || 8); i++) { const m = await mem(); console.log(`trang ${m}`, JSON.stringify(await snap())); await page.waitForTimeout(2500); }
for (const [s, b] of await page.evaluate(() => [...__alloc.stacks].sort((a, b) => b[1] - a[1]).slice(0, 10))) console.log(String(Math.round(b / 1e6)).padStart(5), 'MB', s);
await browser.close();
