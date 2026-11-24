// KIỂM KÊ TEXTURE trong cảnh (docs/IOS-DICH-CHUYEN-MANIFEST.md §19 — KTX2): giả lập iPhone, dịch chuyển tới phủ X,Z, chờ dựng, rồi
// liệt kê MỌI texture đang được vật liệu trong cảnh dùng: nguồn (canvas / ImageBitmap / ảnh / DataTexture / nén), cỡ, ước lượng byte GPU
// (RGBA8 × 1,33 mip, hoặc khối nén), nhóm theo nguồn và theo tên nhóm cha. Tuỳ chọn HALLS=n vào n sảnh trước khi đếm.
//   URL=http://localhost:5233/game.html X=6134 Z=1142 node scripts/tex-inventory.mjs
import { chromium, devices } from 'playwright';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const ctx = await browser.newContext({ ...devices['iPhone 13 Pro'], viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
// nguồn canvas: ghi ngăn xếp lúc tạo canvas (tên hàm của bản dev) — để biết module nào vẽ
if (process.env.STACK) await page.addInitScript(() => { const ce = Document.prototype.createElement; Document.prototype.createElement = function (n, o) { const e = ce.call(this, n, o); if (String(n).toLowerCase() === 'canvas') e.__stk = (new Error().stack || '').split(String.fromCharCode(10)).slice(2, 7).map((l) => l.trim().replace(/^at /, '').replace(/\(?https?:\/\/[^/]+\/(assets\/)?/, '').replace(/\?[^:]*/, '').replace(/\)$/, '')).join(' ← '); return e; }; });
const errs = []; page.on('pageerror', (e) => errs.push('LỖI ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' || /KTX2|basis/i.test(m.text())) errs.push(m.type() + ' ' + m.text().slice(0, 160)); });
const glbs = new Map(); page.on('response', async (r) => { const u = r.url(); if (/\/models\/.*\.glb/.test(u)) glbs.set(u.split('/models/')[1], Number(r.headers()['content-length'] || 0)); });
await page.goto(process.env.URL, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 90000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 60000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 180000 });
await page.waitForTimeout(5000);
const inv = (label) => page.evaluate((label) => {
  const sc = window.__hq.renderer.scene, T = new Map();
  sc.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture && !T.has(t)) T.set(t, { o, k }); } });
  const kinds = {}, groups = {}, rows = [];
  for (const [t, { o, k }] of T) {
    const im = t.image; let src = t.isCompressedTexture ? 'nén' : t.isDataTexture || im?.data ? 'data' : im instanceof HTMLCanvasElement || im instanceof OffscreenCanvas ? 'canvas' : typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap ? 'bitmap' : im instanceof HTMLImageElement ? 'img' : t.isVideoTexture ? 'video' : 'khác';
    const w = im?.width || t.mipmaps?.[0]?.width || 0, h = im?.height || t.mipmaps?.[0]?.height || 0;
    const b = src === 'nén' ? w * h * 1.33 : w * h * 4 * (t.generateMipmaps === false ? 1 : 1.33);
    let p = o, nm = ''; const chain = []; for (let i = 0; i < 12 && p; i++, p = p.parent) if (p.name) chain.push(p.name);
    nm = chain.find((n) => /^(m\d|tp|tien|est|hall|tower|grp|city|mansion|estate)/i.test(n)) || chain[0] || '?';
    const top = chain[chain.length - 2] || chain[chain.length - 1] || '?';
    kinds[src] = (kinds[src] || 0) + b; groups[top] = (groups[top] || 0) + b;
    rows.push([b, `${src} ${w}x${h} ${k} ${chain.slice(0, 3).join('<')}${im?.__stk ? ' ⟨' + im.__stk + '⟩' : ''}${t.name ? ' «' + t.name + '»' : ''}`]);
    if (im?.__stk) { const f = im.__stk.split(' ← ').slice(0, 2).join(' ← '); groups['C:' + f] = (groups['C:' + f] || 0) + b; }
  }
  const mb = (o) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => [k, Math.round(v / 1e6)]));
  return { label, n: T.size, totalMB: Math.round(rows.reduce((s, r) => s + r[0], 0) / 1e6), kinds: mb(kinds), groups: mb(groups), top: rows.sort((a, b) => b[0] - a[0]).slice(0, 30).map((r) => `${(r[0] / 1e6).toFixed(1)}MB ${r[1]}`), info: window.__hq.renderer.renderer?.info?.memory };
}, label);
const pr = (r) => { console.log(`== ${r.label}: ${r.n} texture, ~${r.totalMB} MB (RGBA8+mip)  info=${JSON.stringify(r.info)}`); console.log(' theo nguồn', JSON.stringify(r.kinds)); console.log(' theo nhóm', JSON.stringify(r.groups)); for (const l of r.top) console.log('  ', l); };
pr(await inv('Sơn Môn (vừa vào game)'));
await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'đo'), [Number(process.env.X || 6134), Number(process.env.Z || 1142)]);
await page.waitForTimeout(Number(process.env.WAIT || 25) * 1000);
pr(await inv('trong phủ'));
// vào HALLS sảnh đầu (đồ sảnh nạp lười) rồi đếm lại
const halls = await page.evaluate(() => { const out = []; window.__hq.renderer.scene.traverse((o) => { if (/^hall\d+$/.test(o.name) && o.parent?.name !== 'hallsWhole') { o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements; out.push([e[12], e[14]]); } }); return out; });
for (const [x, z] of halls.slice(0, Number(process.env.HALLS || 0))) { await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'sảnh'), [x, z]); await page.waitForTimeout(4000); }
if (Number(process.env.HALLS || 0)) pr(await inv(`sau ${process.env.HALLS} sảnh`));
if (process.env.LIST) (await import('fs')).writeFileSync(process.env.LIST, [...glbs.keys()].map((k) => k.replace(/\.glb$/, '')).join(String.fromCharCode(10)));
console.log('GLB đã tải:', [...glbs].map(([k, v]) => `${k} ${Math.round(v / 1024)}K`).join(' | '));
// bộ nhớ CPU của texture nén (mipmaps giữ trong JS) + heap
console.log('CPU texture nén:', JSON.stringify(await page.evaluate(() => { const T = new Set(); window.__hq.renderer.scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture) T.add(t); } }); let n = 0, b = 0, ib = 0; for (const t of T) { if (t.isCompressedTexture) { n++; for (const mm of t.mipmaps || []) b += mm.data?.byteLength || 0; } else if (t.image && t.image.width && !(t.image instanceof HTMLCanvasElement)) ib += t.image.width * t.image.height * 4; } return { nén: n, mipMB: Math.round(b / 1e6), ảnhCPU_MB: Math.round(ib / 1e6), heap: Math.round(performance.memory.usedJSHeapSize / 1e6) }; })));
// ảnh so sánh: cạnh cây cổ thụ đầu tiên (bản near) và cách đó 120 m (ảnh xa / impostor)
if (process.env.SHOTDIR) {
  const tp = await page.evaluate(() => { let p = null; window.__hq.renderer.scene.traverse((o) => { if (!p && o.isInstancedMesh && o.count > 0 && /bigtrees/.test(o.parent?.name + o.parent?.parent?.name + o.parent?.parent?.parent?.name)) { const m = new (o.matrixWorld.constructor)(); o.getMatrixAt(0, m); m.premultiply(o.matrixWorld); p = [m.elements[12], m.elements[14]]; } }); return p; });
  console.log('cây đầu:', JSON.stringify(tp));
  if (tp) for (const [tag, d] of [['tree', 7], ['far', 120]]) { await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'ảnh'), [tp[0] + d, tp[1] + d * 0.3]); await page.waitForTimeout(9000); await page.screenshot({ path: `${process.env.SHOTDIR}/${tag}.png` }); }
}
console.log('lỗi / KTX2 trong console:', errs.length); for (const e of [...new Set(errs)].slice(0, 12)) console.log('  ', e);
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
await browser.close();
