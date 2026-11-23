// ĐI VÀO SẢNH TIÊN PHỦ (docs/IOS-DICH-CHUYEN-MANIFEST.md §17): nhật ký máy chủ 2026-11-23 14:39 — phủ 285 dựng xong trọn, chạy đều 60 khung
// 9 s rồi tab chết KHÔNG một dòng nhật ký (người chơi đang đi trong phủ). Giả lập iPhone: dịch chuyển tới phủ, chờ dựng xong, rồi đưa người
// chơi lần lượt vào giữa các sảnh; mỗi 500 ms in bộ nhớ tiến trình trang + tiến trình GPU (trên iPhone cả hai tính vào trần tab).
//   URL=http://localhost:5190/game.html X=6134 Z=1142 HALLS=3 node scripts/tien-walk.mjs
import { chromium, devices } from 'playwright';
import { execSync } from 'child_process';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const ctx = await browser.newContext({ ...devices['iPhone 13 Pro'], viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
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
await page.waitForTimeout(5000);
let seen = 0; const crumbs = () => page.evaluate(() => JSON.parse(localStorage.getItem('huyenquan:crashlog') || '{}').crumbs || []);
seen = (await crumbs()).length;
const t0 = Date.now(); let peak = { r: 0, g: 0, s: 0 };
const sample = async (n) => {
  for (let i = 0; i < n; i++) {
    await page.waitForTimeout(500);
    const m = await mem(); peak = { r: Math.max(peak.r, m.r), g: Math.max(peak.g, m.g), s: Math.max(peak.s, m.r + m.g) };
    const h = await page.evaluate(() => [Math.round(performance.memory.usedJSHeapSize / 1e6), (() => { const r = window.__hq.renderer, R = r.renderer || r.gl || r.webgl; return `${R?.info?.memory?.geometries} vẽ ${R?.info?.render?.calls}`; })()]);
    const c = await crumbs(); const fresh = c.slice(seen).filter((l) => !/^\S+ nhịp/.test(l)); seen = c.length;
    console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s  trang ${String(m.r).padStart(5)}  GPU ${String(m.g).padStart(5)}  tổng ${String(m.r + m.g).padStart(5)} MB  heap ${String(h[0]).padStart(4)}  hình ${h[1]}  ${fresh.join(' | ').slice(0, 160)}`);
  }
};
console.log('trước', JSON.stringify(await mem()));
await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'đo'), [Number(process.env.X || 6134), Number(process.env.Z || 1142)]);
await sample(Number(process.env.WAIT || 40));
// các sảnh của phủ (nhóm «hallN»), gần tâm phủ trước
const halls = await page.evaluate(() => {
  const sc = window.__hq.renderer.scene, out = [], v = { x: 0, y: 0, z: 0 };
  sc.traverse((o) => { if (/^hall\d+$/.test(o.name) && o.parent?.name !== 'hallsWhole') { o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements; out.push({ n: o.name, x: e[12], z: e[14] }); } });
  return out;
});
// dung lượng lưới (đỉnh + chỉ số) từng phần của phủ — đếm theo count (mảng CPU có thể đã nhả về GPU)
console.log('MB lưới', JSON.stringify(await page.evaluate(() => {
  const sc = window.__hq.renderer.scene, out = {};
  const size = (root) => { let b = 0, n = 0; const G = new Set(); root.traverse((o) => { if (o.geometry && !G.has(o.geometry)) { G.add(o.geometry); n++; for (const a of Object.values(o.geometry.attributes)) b += (a.count || 0) * (a.itemSize || 1) * 4; if (o.geometry.index) b += o.geometry.index.count * 4; } }); return `${(b / 1e6).toFixed(1)}MB/${n}`; };
  sc.traverse((o) => { if (/^(hallsWhole|hall\d+|towerSkin|hallFurniture|hallbases|pavs)$/.test(o.name) || o.name.startsWith('tower') || o.name.startsWith('floor')) out[(o.parent?.name === 'hallsWhole' ? 'W.' : '') + o.name] = size(o) + (o.visible ? '' : ' ẩn'); });
  return out;
})));
console.log('sảnh:', halls.length, halls.slice(0, 6).map((h) => `${h.n}@${Math.round(h.x)},${Math.round(h.z)}`).join(' '));
const est = () => page.evaluate(() => {
  const sc = window.__hq.renderer.scene, T = new Map(), G = new Set();
  sc.traverse((o) => { if (o.geometry) G.add(o.geometry); for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture) T.set(t, o); } });
  let tb = 0; const big = []; for (const [t, o] of T) { const im = t.image; const w = im?.width || im?.data?.width || t.userData.w || 0, h = im?.height || im?.data?.height || t.userData.h || 0; const b = w * h * 4 * 1.33; tb += b; let p = o, nm = ''; for (let i = 0; i < 6 && p; i++, p = p.parent) if (p.name) { nm = p.name; break; } big.push([b, `${w}x${h} ${nm}`]); }
  let gb = 0; for (const g of G) { for (const a of Object.values(g.attributes)) gb += (a.count || 0) * (a.itemSize || 1) * 4; if (g.index) gb += g.index.count * 4; }
  return { tex: T.size, texMB: Math.round(tb / 1e6), geoMB: Math.round(gb / 1e6), top: big.sort((a, b) => b[0] - a[0]).slice(0, 40).map((x) => x[1]) };
});
let E0 = await est();
for (const h of halls.slice(0, Number(process.env.HALLS || 2))) {
  console.log(`--- vào ${h.n}`);
  await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'sảnh'), [h.x, h.z]);
  await sample(Number(process.env.N || 6));
  const E1 = await est(); console.log('texture', E0.tex, '→', E1.tex, E0.texMB, '→', E1.texMB, 'MB · lưới', E0.geoMB, '→', E1.geoMB, 'MB'); console.log('  mới:', E1.top.filter((x) => !E0.top.includes(x)).slice(0, 12).join(' | ')); E0 = E1;
}
console.log('đỉnh', JSON.stringify(peak));
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
await browser.close();
