// ĐO BỘ NHỚ QUA CHUỖI DỊCH CHUYỂN (docs/IOS-DICH-CHUYEN-MANIFEST.md) — iOS (Safari / WKWebView) giết trang khi vượt trần bộ nhớ
// (~1–1,5 GB tuỳ máy) → «crash mỗi lần dịch chuyển». Ghi sau mỗi bước: heap JS (Chrome), số geometry / texture / chương trình,
// ước tính byte bộ đệm GPU (đỉnh + chỉ số + texture), số đèn / lưới trong cảnh. Mức chất lượng ép 'mid' như máy cảm ứng.
//   Q=mid N=1 node scripts/mem-travel.mjs   (N = số vòng lặp chuỗi điểm)
import { chromium } from 'playwright';
const SPOTS = JSON.parse(process.env.SPOTS || '[[1365,1376],[-1286,-1490],[0,2190],[-1800,1260],[-69,1990],[1942,64],[0,120],[-1942,-67]]');
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); const page = await ctx.newPage();
await page.addInitScript((q) => { try { localStorage.setItem('huyenquan:quality', q); } catch (e) { /* */ } }, process.env.Q || 'mid');
if (process.env.INIT) await page.addInitScript((f) => { for (const k of f.split(',')) globalThis[k] = true; }, process.env.INIT);
page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 160)));
page.on('framenavigated', (f) => { if (f === page.mainFrame()) console.log('NAV', f.url()); });
await page.goto(process.env.URL || 'http://localhost:5181/game.html', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 60000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 60000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 180000 });
await page.waitForTimeout(5000);
const snap = (label) => page.evaluate((label) => {
  try { window.gc?.(); } catch (e) { /* */ }
  const R = window.__hq?.renderer; if (!R) return { label, err: 'không có renderer (trang nạp lại?)' }; const gl = R.webgl, sc = R.scene; const inf = gl.info;
  let gb = 0, meshes = 0, tris = 0; const geos = new Set(), texs = new Set();
  sc.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine) { meshes++; if (o.geometry) geos.add(o.geometry); for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture) texs.add(t); } } });
  for (const g of geos) { for (const a of Object.values(g.attributes)) gb += a.array?.byteLength || 0; if (g.index) gb += g.index.array.byteLength; }
  let tb = 0; for (const t of texs) { const im = t.image; const w = im?.width || im?.data?.width || 0, h = im?.height || im?.data?.height || 0; tb += w * h * 4 * (t.generateMipmaps === false ? 1 : 1.33); }
  const by = {};
  for (const c of sc.children) { let n = 0, b = 0, kids = c.children.length; c.traverse((q) => { if (q.isMesh || q.isPoints || q.isLine) { n++; const g = q.geometry; if (g && !g.__c) { g.__c = 1; for (const a of Object.values(g.attributes)) b += a.array?.byteLength || 0; if (g.index) b += g.index.array.byteLength; } } }); const k = (c.name || c.type); by[k] = by[k] || [0, 0, 0]; by[k][0] += n; by[k][1] += b; by[k][2] += kids; }
  sc.traverse((q) => { if (q.geometry) delete q.geometry.__c; });
  const top = Object.entries(by).sort((a, b) => b[1][1] - a[1][1]).slice(0, 12).map(([k, v]) => `${k}:${v[0]}m/${Math.round(v[1] / 1e6)}MB/${v[2]}c`).join(' ');
  const lm = sc.children.find((c) => c.name === 'landmarks'); const lmBy = {};
  if (lm) for (const c of lm.children) { let n = 0; c.traverse((q) => { if (q.isMesh) n++; }); const k = (c.name || c.type); const sub = c.children.map((x) => x.name || x.type).slice(0, 3).join('+'); lmBy[k + '[' + sub + ']'] = (lmBy[k + '[' + sub + ']'] || 0) + n; }
  const city = lm && lm.children.find((c) => c.children.some((x) => /thuymon/.test(x.name || ''))); const cBy = {};
  if (city) for (const c of city.children) { let n = 0; c.traverse((q) => { if (q.isMesh) n++; }); const k = (c.name || c.type).replace(/[:_]\d.*$/, ''); cBy[k] = cBy[k] || [0, 0]; cBy[k][0] += n; cBy[k][1]++; }
  const cityTop = Object.entries(cBy).sort((a, b) => b[1][0] - a[1][0]).slice(0, 10).map(([k, v]) => `${k}:${v[0]}m/${v[1]}g`).join(' | ');
  const lmTop = Object.entries(lmBy).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k}:${v}`).join(' | ');
  return { cityTop, lmTop, top, label, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : -1, geo: inf.memory.geometries, tex: inf.memory.textures, progs: inf.programs.length, sceneGeoMB: Math.round(gb / 1e6), sceneTexMB: Math.round(tb / 1e6), meshes };
}, label);
const out = [await snap('start')];
const N = Number(process.env.N || 1);
for (let k = 0; k < N; k++) for (const [x, z] of SPOTS) {
  await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'đo'), [x, z]);
  await page.waitForTimeout(Number(process.env.WAIT || 14000));
  out.push(await snap(`${x},${z}`));
}
for (const r of out) console.log(JSON.stringify(r));
await browser.close();
