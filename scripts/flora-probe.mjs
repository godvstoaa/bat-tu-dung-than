// ============================================================================
//  DÒ ĐIỂM CÓ CỎ THẬT trong game đang chạy (việc «Cỏ giống thật toàn game»): dùng lại đúng công thức
//  mật độ của world3d.js › grassSample để chọn toạ độ chụp ảnh trước / sau.
//    node scripts/flora-probe.mjs [url]      → in JSON các điểm theo vùng
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const URL_ = process.argv.slice(2).find((a) => a.startsWith('http')) || 'http://127.0.0.1:5305/game.html';
const OUT = process.env.OUT || 'output/flora-char-2026-11-25/probe.json';
mkdirSync(OUT.slice(0, OUT.lastIndexOf('/')), { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
await page.goto(URL_, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 120000 });
if (await page.$('#hq-gate input[name=date]')) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 240000 });
await page.waitForTimeout(2500);
const out = await page.evaluate(async () => {
  const T = await import('/src/game/terrain.js');
  const { inCourt } = await import('/src/game/court.js');
  const { groundAt, ROAD_RES } = await import('/src/game/terrain-mesh.js');
  const { roadField, makeRoadSampler } = await import('/src/game/roads.js');
  const { platformTop, blockedByBuilding } = await import('/src/game/obstacles.js');
  const RF = roadField(ROAD_RES), roadAt = makeRoadSampler(RF), GB = new Float32Array(7);
  const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const sample = (x, z) => {
    let h = T.heightAt(x, z);
    if (inCourt(x, z) || h < T.WATER + 0.6 || Math.hypot(x, z) > T.EDGE) return [h, 0, 0, 0];
    const oo = T.cityOctDist(x, z); if (oo < -6 && oo > -(T.CITY_OCT - 166)) return [h, 0, 0, oo];
    const e = 1.2, sl = Math.hypot(T.heightAt(x + e, z) - T.heightAt(x - e, z), T.heightAt(x, z + e) - T.heightAt(x, z - e)) / (2 * e);
    groundAt(x, z, h, sl, GB);
    let d = Math.max(0, Math.min(1, GB[0] * 1.15 - GB[1] * 0.9 - GB[2] * 1.6 - GB[3] * 3));
    if (d > 0) d *= sst(0.6, 2.8, roadAt(x, z));
    if (d > 0 && (platformTop(x, z) != null || blockedByBuilding(x, z))) d = 0;
    return [h, d, 0, oo];
  };
  const zones = {
    'dia-trong-thanh': (x, z, oo) => Math.hypot(x, z) < 160, 'vanh-trong-tuong': (x, z, oo) => oo >= -8 && oo <= 2,
    'ngoai-thanh-gan': (x, z, oo) => oo > 4 && oo < 300, 'ngoai-thanh-xa': (x, z, oo) => oo >= 300 && oo < 1500, 'vuon-xa': (x, z, oo) => oo >= 1500,
  };
  const best = {};
  for (let a = 0; a < 360; a += 6) for (let r = 60; r <= 4600; r += 20) {
    const x = Math.cos(a * Math.PI / 180) * r, z = Math.sin(a * Math.PI / 180) * r, [h, d, , oo] = sample(x, z);
    if (d < 0.6) continue;
    for (const [name, ok] of Object.entries(zones)) if (ok(x, z, oo)) { const band = h < 30 ? 'thap' : h < 130 ? 'doi' : h < 260 ? 'cao' : 'nui'; const k = `${name}-${band}`; if (!best[k] || d > best[k].d) best[k] = { x: +x.toFixed(1), z: +z.toFixed(1), h: +h.toFixed(1), d: +d.toFixed(2), oo: +oo.toFixed(0) }; }
  }
  const M = await import('/src/game/mansions.js'), est = [];
  for (const h of [0, 6, 12, 16, 60, 120, 200, 283, 284, 285, 286, 287, 288, 289, 290, 291]) { const m = M.estateByH(h); if (m) est.push({ h, name: m.name, x: +m.x.toFixed(1), z: +m.z.toFixed(1), W: m.W, D: m.D, ry: +m.ry.toFixed(3), style: m.style }); }
  return { WATER: T.WATER, EDGE: T.EDGE, CITY_OCT: T.CITY_OCT, best, estates: est };
});
writeFileSync(OUT, JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out.best)) console.log(k.padEnd(28), JSON.stringify(v));
console.log('→', OUT);
await browser.close();
