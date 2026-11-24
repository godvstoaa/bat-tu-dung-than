// Vòng kiểm tự động 2026-11-24: nhật ký máy thật bản game-8l2Nz7l8 — KHÔNG dịch chuyển, đi bộ ở Sơn Môn 3 phút, chết lúc tới @31,36
// (hình 1123 → 1180, texture 311 → 331). Giả lập iPhone đi đúng chuỗi điểm trong nhật ký bằng walkTo, đo mỗi giây.
//   U=1.6 URL=http://localhost:<cổng bản dev>/game.html PTS="11,16 31,36 45,50" node scripts/sonmon-walk.mjs  (bản dev: cần window.__hq)
import { chromium, devices } from 'playwright';
import { execSync } from 'child_process';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const ctx = await browser.newContext({ ...devices['iPhone 13 Pro'], viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, B = new Map(), T = new Map(), G = (globalThis.__gl = { B, T });
  const bound = new WeakMap(); // gl → { [target]: buffer }, texture đang gắn theo đơn vị
  const st = (gl) => { let s = bound.get(gl); if (!s) bound.set(gl, (s = { buf: {}, tex: {}, unit: 0 })); return s; };
  const bb = P.bindBuffer; P.bindBuffer = function (t, b) { st(this).buf[t] = b; return bb.call(this, t, b); };
  const bd = P.bufferData; P.bufferData = function (t, d, ...r) { const b = st(this).buf[t]; if (b) B.set(b, typeof d === 'number' ? d : d?.byteLength || 0); return bd.call(this, t, d, ...r); };
  const db = P.deleteBuffer; P.deleteBuffer = function (b) { B.delete(b); return db.call(this, b); };
  const at = P.activeTexture; P.activeTexture = function (u) { st(this).unit = u; return at.call(this, u); };
  const bt = P.bindTexture; P.bindTexture = function (t, x) { st(this).tex[st(this).unit + ':' + t] = x; return bt.call(this, t, x); };
  const cur = (gl, t) => st(gl).tex[st(gl).unit + ':' + t];
  const bpp = (f) => ({ 0x93B0: 1, 0x93D0: 1, 0x8E8C: 1, 0x8E8D: 1, 0x83F1: 0.5, 0x83F3: 1, 0x9274: 0.5, 0x9278: 1, 0x8C43: 4, 0x8058: 4, 0x881A: 8, 0x8814: 16, 0x822E: 4, 0x8229: 1, 0x8D62: 2 }[f] ?? 4);
  const ts = P.texStorage2D; P.texStorage2D = function (t, lv, f, w, h) { const x = cur(this, t); if (x) T.set(x, Math.round(w * h * bpp(f) * (lv > 1 ? 1.33 : 1) * (t === 0x8513 ? 6 : 1))); return ts.call(this, t, lv, f, w, h); };
  const ts3 = P.texStorage3D; P.texStorage3D = function (t, lv, f, w, h, d) { const x = cur(this, t); if (x) T.set(x, Math.round(w * h * d * bpp(f) * (lv > 1 ? 1.33 : 1))); return ts3.call(this, t, lv, f, w, h, d); };
  const ti = P.texImage2D; P.texImage2D = function (t, lv, f, ...r) { const x = cur(this, t); if (x && lv === 0) { const w = typeof r[0] === 'number' ? r[0] : r[r.length - 1]?.width || 0, h = typeof r[1] === 'number' ? r[1] : r[r.length - 1]?.height || 0; T.set(x, Math.max(T.get(x) || 0, Math.round(w * h * bpp(f) * 1.33))); } return ti.apply(this, [t, lv, f, ...r]); };
  const dt = P.deleteTexture; P.deleteTexture = function (x) { T.delete(x); return dt.call(this, x); };
});
page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
const bcdp = await browser.newBrowserCDPSession();
const mem = async () => {
  const { processInfo } = await bcdp.send('SystemInfo.getProcessInfo');
  const pick = (t) => processInfo.filter((p) => p.type === t).map((p) => p.id);
  const q = (ids) => (ids.length ? Math.max(...execSync(`powershell -NoProfile -Command "Get-Process -Id ${ids.join(',')} | ForEach-Object { $_.PrivateMemorySize64 }"`).toString().trim().split('\n').map((b) => Math.round(Number(b) / 1e6))) : 0);
  return { r: q(pick('renderer')), g: q(pick('GPU')) };
};
await page.goto(process.env.URL, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 90000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 60000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 180000 });
await page.evaluate((u) => { window.__U = u; }, Number(process.env.U));
const st = () => page.evaluate(() => { const r = window.__hq.renderer, R = r.renderer || r.gl || r.webgl, p = window.__hq.player, U = window.__U; return { x: Math.round((p.x - 10) * U), z: Math.round((p.y - 7) * U), geo: R?.info?.memory?.geometries, tex: R?.info?.memory?.textures, heap: Math.round(performance.memory.usedJSHeapSize / 1e6), gb: Math.round([...globalThis.__gl.B.values()].reduce((a, b) => a + b, 0) / 1e6), gt: Math.round([...globalThis.__gl.T.values()].reduce((a, b) => a + b, 0) / 1e6) }; });
console.log('vào', JSON.stringify(await st()), JSON.stringify(await mem()));
let seen = 0; const crumbs = () => page.evaluate(() => JSON.parse(localStorage.getItem('huyenquan:crashlog') || '{}').crumbs || []);
const t0 = Date.now(); let peak = 0, peakGL = 0;
const pts = (process.env.PTS || '-1,40 0,36 -6,38 -11,26 -11,23 -8,29 -6,20 -1,6 -3,3 2,-2 1,-3 10,7 11,16 31,36 45,50 60,70').split(' ').map((s) => s.split(',').map(Number));
for (const [x, z] of pts) {
  await page.evaluate(([x, z]) => { const U = window.__U; window.__hq.walkTo({ x: x / U + 10, y: z / U + 7 }); }, [x, z]);
  for (let i = 0; i < Number(process.env.STEP || 8); i++) {
    await page.waitForTimeout(1000);
    const s = await st(), m = await mem(); peak = Math.max(peak, m.r + m.g); peakGL = Math.max(peakGL, s.gb + s.gt);
    const c = await crumbs(); const fresh = c.slice(seen).filter((l) => !/^\S+ nhịp/.test(l)); seen = c.length;
    console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s @${s.x},${s.z} →${x},${z}  trang ${m.r} GPU ${m.g} tổng ${m.r + m.g}  heap ${s.heap}  hình ${s.geo} tex ${s.tex} GL đệm ${s.gb} tex ${s.gt} MB ${fresh.join(' | ').slice(0, 140)}`);
    if (Math.hypot(s.x - x, s.z - z) < 1.5) break;
  }
}
console.log('đỉnh tổng', peak, 'đỉnh GL (đệm+tex)', peakGL);
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
await browser.close();
