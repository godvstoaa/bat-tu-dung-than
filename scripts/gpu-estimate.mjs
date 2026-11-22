// ƯỚC TÍNH BỘ NHỚ GPU (docs/IOS-DICH-CHUYEN-MANIFEST.md §11) — trên iPhone, texture + bộ đệm hình WebGL TÍNH CHUNG vào trần tab Safari
// (~1,5 GB mềm). Giả lập iPhone; lúc vào game và sau dịch chuyển (X,Z): texture (cỡ đã đẩy lên GPU, có mipmap ×1,33) + hình (đỉnh + chỉ số).
//   URL=… node scripts/gpu-estimate.mjs
import { chromium, devices } from 'playwright';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ ...devices['iPhone 13 Pro'], viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.goto(process.env.URL, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 90000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 60000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 180000 });
const est = () => page.evaluate(() => {
  const sc = window.__hq.renderer.scene, T = new Set(), G = new Set();
  sc.traverse((o) => { if (o.geometry) G.add(o.geometry); for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture) T.add(t); } });
  let tb = 0, big = 0; for (const t of T) { const im = t.image; const w = im?.width || im?.data?.width || t.userData.w || 0, h = im?.height || im?.data?.height || t.userData.h || 0; const b = Math.min(w, 1024) * Math.min(h, 1024) * 4 * (t.generateMipmaps === false ? 1 : 1.33); tb += b; if (Math.max(w, h) > 512) big++; }
  let gb = 0; for (const g of G) { for (const a of Object.values(g.attributes)) gb += (a.count || 0) * (a.itemSize || 1) * (a.array?.BYTES_PER_ELEMENT || 4); if (g.index) gb += g.index.count * (g.index.array?.BYTES_PER_ELEMENT || 4); }
  return { textures: T.size, texMB: Math.round(tb / 1e6), over512: big, geoMB: Math.round(gb / 1e6), gpuMB: Math.round((tb + gb) / 1e6) };
});
await page.waitForTimeout(6000);
console.log('vào game  ', JSON.stringify(await est()));
if (process.env.LIST) for (const l of await page.evaluate(() => { const sc = window.__hq.renderer.scene, M = new Map(); sc.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture) { const im = t.image; const w = im?.width || im?.data?.width || t.userData.w || 0, h = im?.height || im?.data?.height || t.userData.h || 0; if (Math.max(w, h) > 512 && !M.has(t)) { let p = o, nm = ''; for (let i = 0; i < 5 && p; i++, p = p.parent) if (p.name) { nm = p.name; break; } M.set(t, `${w}x${h} ${im ? im.constructor.name : 'freed'} ${k} ${o.isSkinnedMesh ? 'SKIN ' : ''}${nm.slice(0, 30)} ${(im?.src || t.name || '').slice(-30)}`); } } } }); return [...M.values()].sort(); })) console.log('  ', l);
await page.evaluate(() => window.__hq.api.travel(4918, 1142, 'đo'));
await page.waitForTimeout(20000);
console.log('Cửu Trọng Thiên', JSON.stringify(await est()));
await page.screenshot({ path: process.env.SHOT || 'output/ios-mem/gpu-est.png' });
await browser.close();
