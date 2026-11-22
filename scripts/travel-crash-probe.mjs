// TÁI HIỆN SẬP KHI DỊCH CHUYỂN (docs/IOS-DICH-CHUYEN-MANIFEST.md §8): giả lập iPhone (UA iOS + cảm ứng → đường IOS / coarse),
// dịch chuyển liên tục, bắt: mất ngữ cảnh WebGL, nạp lại trang, lỗi JS, tác vụ dài; lấy mẫu dày (250 ms) quanh mỗi lần dịch chuyển.
//   URL=http://localhost:5196/game.html N=12 WAIT=12000 node scripts/travel-crash-probe.mjs
import { chromium, devices } from 'playwright';
import { execSync } from 'child_process';
const SPOTS = JSON.parse(process.env.SPOTS || '[[1365,1376],[-1286,-1490],[0,2190],[-1800,1260],[-69,1990],[1942,64],[0,120],[-1942,-67]]');
const N = Number(process.env.N || 12), WAIT = Number(process.env.WAIT || 12000);
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-precise-memory-info', ...(process.env.ARGS ? process.env.ARGS.split(' ') : [])] });
const ctx = await browser.newContext({ ...devices['iPhone 13 Pro'], viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
// bộ nhớ RIÊNG của tiến trình trang (renderer: JS + worker + ảnh giải mã + canvas) và tiến trình GPU — Windows (Get-Process)
const bcdp = await browser.newBrowserCDPSession();
const procMem = async () => {
  const { processInfo } = await bcdp.send('SystemInfo.getProcessInfo');
  const by = {}; for (const p of processInfo) (by[p.type] ||= []).push(p.id);
  const ids = [...(by.renderer || []), ...(by.gpu || [])];
  const out = execSync(`powershell -NoProfile -Command "Get-Process -Id ${ids.join(',')} | ForEach-Object { $_.Id.ToString() + ' ' + $_.PrivateMemorySize64 }"`).toString();
  const mb = {}; for (const l of out.trim().split('\n')) { const [id, b] = l.trim().split(' '); mb[id] = Math.round(b / 1e6); }
  return { r: Math.max(...(by.renderer || []).map((i) => mb[i] || 0)), gpu: (by.gpu || []).map((i) => mb[i] || 0)[0] };
};
const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(1);
await page.addInitScript(() => {
  window.__ev = [];
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, o) {
    const c = gc.call(this, t, o);
    if (/webgl/.test(t) && !this.__lw) { this.__lw = 1; this.addEventListener('webglcontextlost', () => { window.__ev.push('CONTEXTLOST ' + performance.now().toFixed(0)); console.warn('PROBE contextlost'); }); }
    return c;
  };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 300) window.__ev.push(`longtask ${e.duration.toFixed(0)}ms @${e.startTime.toFixed(0)}`); }).observe({ entryTypes: ['longtask'] }); } catch (e) { /* */ }
});
page.on('pageerror', (e) => console.log(T(), 'PAGEERROR', e.message.slice(0, 220)));
page.on('console', (m) => { const t = m.text(); if (/PROBE|huyenquan|ngữ cảnh|THREE\.|vite\]|Error/i.test(t) && !/WebSocket|Failed to load resource/.test(t)) console.log(T(), 'console.' + m.type(), t.slice(0, 220)); });
page.on('framenavigated', (f) => { if (f === page.mainFrame()) console.log(T(), 'NAV', f.url()); });
page.on('crash', () => console.log(T(), 'PAGE CRASH'));
await page.goto(process.env.URL || 'http://localhost:5196/game.html', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 90000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 60000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 180000 });
await page.waitForTimeout(4000);
console.log(T(), 'IN GAME', JSON.stringify(await page.evaluate(() => ({ q: document.documentElement.dataset.hqQuality, pr: window.__hq.renderer.webgl.getPixelRatio(), maxTex: window.__hq.renderer.webgl.capabilities.maxTextureSize }))));
const sample = () => page.evaluate(() => { const R = window.__hq?.renderer; if (!R) return null; const i = R.webgl.info; return { h: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : -1, g: i.memory.geometries, t: i.memory.textures, p: i.programs.length, lost: R.webgl.getContext().isContextLost(), ev: window.__ev.splice(0) }; });
for (let k = 0; k < N; k++) {
  const [x, z] = SPOTS[k % SPOTS.length];
  const ok = await page.evaluate(([x, z]) => { if (!window.__hq) return false; window.__hq.api.travel(x, z, 'đo'); return true; }, [x, z]).catch(() => false);
  if (!ok) { console.log(T(), 'không còn __hq — trang đã nạp lại / chết'); break; }
  let peak = { h: 0, g: 0, t: 0, p: 0, r: 0, gpu: 0 }, first = null, last = null; const evs = []; let pm0 = await procMem();
  for (let s = 0; s < WAIT / 250; s++) {
    await page.waitForTimeout(250);
    const r = await sample().catch(() => null); if (!r) { console.log(T(), 'mẫu rỗng'); break; }
    if (s % 4 === 0) Object.assign(r, await procMem());
    first ||= r; last = r; for (const q of ['h', 'g', 't', 'p', 'r', 'gpu']) if (r[q] != null) peak[q] = Math.max(peak[q], r[q]); evs.push(...r.ev); if (r.lost) { console.log(T(), 'CONTEXT LOST'); break; }
  }
  console.log(T(), `#${k + 1} → ${x},${z}`, 'trước', JSON.stringify(pm0), 'đỉnh', JSON.stringify(peak), 'cuối', JSON.stringify({ h: last?.h, g: last?.g, t: last?.t, p: last?.p }), evs.length ? 'SỰ KIỆN ' + evs.join(' | ') : '');
  if (process.env.SHOT && k < SPOTS.length) await page.screenshot({ path: `${process.env.SHOT}/${k + 1}_${x}_${z}.png` });
  if (last?.lost) break;
}
await browser.close();
