// Phủ nặng: mảng BufferAttribute còn sống — phần nằm trong cảnh vs phần không trong cảnh (bộ nhớ đệm), nhóm theo ArrayBuffer nền + tên.
//   URL=http://localhost:5377/game.html PT=6134,2358 node scripts/tmp/phu-attr.mjs
import { chromium, devices } from 'playwright';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const ctx = await browser.newContext({ ...devices['iPhone 13 Pro'], viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
await page.goto(process.env.URL, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 90000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 60000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 180000 });
await page.waitForTimeout(8000);
const [x, z] = (process.env.PT || '6134,2358').split(',').map(Number);
await page.evaluate(() => { globalThis.__protoA = null; window.__hq.renderer.scene.traverse((o) => { const a = o.geometry?.attributes?.position; if (!globalThis.__protoA && a && !a.isInterleavedBufferAttribute) { let p = Object.getPrototypeOf(a); while (Object.getPrototypeOf(p) !== Object.prototype) p = Object.getPrototypeOf(p); globalThis.__protoA = p; } }); });
{ const { result: pr } = await cdp.send('Runtime.evaluate', { expression: '__protoA', objectGroup: 'p0' }); const { objects: ob } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: pr.objectId, objectGroup: 'p0' });
  await cdp.send('Runtime.callFunctionOn', { objectId: ob.objectId, objectGroup: 'p0', functionDeclaration: 'function () { const w = (globalThis.__pre = new WeakSet()); for (const a of this) w.add(a); }' }); await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'p0' }); }
if (process.env.PT !== 'none') await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'đo'), [x, z]);
await page.waitForTimeout(Number(process.env.WAIT || 35) * 1000);
await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(1500);
const { result: proto, exceptionDetails: ex } = await cdp.send('Runtime.evaluate', { objectGroup: 'q', expression: `(() => { let r; window.__hq.renderer.scene.traverse((o) => { if (!r && o.isMesh && o.geometry?.attributes?.position && !o.geometry.attributes.position.isInterleavedBufferAttribute && true) { let p = Object.getPrototypeOf(o.geometry.attributes.position); while (Object.getPrototypeOf(p) !== Object.prototype) p = Object.getPrototypeOf(p); r = p; } }); return r; })()` });
if (!proto.objectId) { console.log(JSON.stringify(ex || proto).slice(0, 500)); process.exit(1); }
const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: proto.objectId, objectGroup: 'q' });
const { result } = await cdp.send('Runtime.callFunctionOn', { objectId: objects.objectId, objectGroup: 'q', returnByValue: true, functionDeclaration: `function () {
  const inScene = new Set(); const geoName = new Map();
  window.__hq.renderer.scene.traverse((o) => { const g = o.geometry; if (!g) return; for (const a of Object.values(g.attributes)) inScene.add(a.data || a); if (g.index) inScene.add(g.index); });
  let tot = 0, sc = 0; const bufs = new Map();
  for (const a of this) {
    const d = Object.getOwnPropertyDescriptor(a, 'array'); if (d && d.get) continue; // đã nhả về GPU
    const arr = a.array; if (!arr) continue; const b = arr.byteLength; tot += b;
    if (inScene.has(a)) { sc += b; continue; }
    const key = (globalThis.__pre.has(a) ? 'CŨ ' : 'MỚI ') + (arr.buffer.byteLength > arr.byteLength * 1.5 ? 'view-trên-ArrayBuffer ' + Math.round(arr.buffer.byteLength / 1e6) + 'MB' : 'riêng') + ' · ' + (a.name || '') + ' it' + a.itemSize + ' ' + arr.constructor.name;
    const e = bufs.get(key) || [0, 0]; e[0] += b; e[1]++; bufs.set(key, e);
  }
  const sharedBufs = new Map(); for (const a of this) { const d = Object.getOwnPropertyDescriptor(a, 'array'); if (d && d.get) continue; const arr = a.array; if (arr && !inScene.has(a) && arr.buffer.byteLength > arr.byteLength * 1.5) sharedBufs.set(arr.buffer, arr.buffer.byteLength); }
  let shared = 0; for (const v of sharedBufs.values()) shared += v;
  return { tot: Math.round(tot / 1e6), inScene: Math.round(sc / 1e6), offScene: Math.round((tot - sc) / 1e6), sharedBufsOff: sharedBufs.size + ':' + Math.round(shared / 1e6) + 'MB', top: [...bufs].sort((p, q) => q[1][0] - p[1][0]).slice(0, 15).map(([k, v]) => [k, Math.round(v[0] / 1e6), v[1]]) };
}` });
console.log(JSON.stringify(result.value, null, 1));
console.log('heap', await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6)));
await browser.close();
