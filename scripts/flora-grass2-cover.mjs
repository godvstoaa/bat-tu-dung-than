// ============================================================================
//  ẢNH CẬN LỚP PHỦ ĐẤT TRONG GAME — nghiệm thu việc «Cỏ giống thật» đợt 2 (26/11/2026).
//  Bụi / hoa / sỏi chỉ mọc THEO CỤM quanh sông · hồ · đường (world3d.js › createGroundCover) nên không có sẵn
//  điểm chụp: script đi tới một chỗ ven nước (heightAt ≈ WATER + 0,1), đợi lớp phủ dựng, rồi tìm trong scene
//  các InstancedMesh theo TÊN VẬT LIỆU (rock_pebble · lfm_bloom · shrub_card), lấy vị trí bản sao gần người
//  nhất và đặt camera cách 1,4–2,4 m, cao 0,5–0,9 m. Mỗi loại 1 ảnh + số đo frameStats.
//    QUALITY=high node scripts/flora-grass2-cover.mjs http://127.0.0.1:5320/game.html <thư mục ra>
//  Script chỉ đọc — không sửa game.
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5320/game.html';
const OUT = argv.find((a) => !a.startsWith('http')) || 'output/flora-char-2026-11-25/grass2/after/cover';
const HOUR = Number(process.env.HOUR || 10), QUALITY = process.env.QUALITY || 'high';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await context.addInitScript((q) => { try { localStorage.setItem('huyenquan:quality', q); localStorage.removeItem('huyenquan:autoLow'); } catch (e) { /* ignore */ } }, QUALITY);
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
await page.goto(URL_, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 120000 });
if (await page.$('#hq-gate input[name=date]')) {
  const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
  if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
}
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 });
await page.evaluate((h) => window.__hq.renderer.setDebugHour?.(h), HOUR);
await page.waitForTimeout(3000);
const clean = () => page.evaluate(() => document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()));
const shoot = async (path) => { const a = await page.screenshot({ path }); await page.waitForTimeout(500); return page.screenshot({ path }); };

// 1) chỗ ven nước: quét lưới 25 m quanh điểm đồng bằng, lấy ô GẦN NHẤT có cao độ trong vành bờ sông / hồ
//    (world3d.js › createGroundCover: h0 ∈ [WATER − 0,5 ; WATER + 2,6] mới đặt trúc non + sỏi + hoa bờ)
const spot = await page.evaluate(async () => {
  const T = await import('/src/game/terrain.js');
  let best = null, bd = 1e9;
  const R = Math.min(Math.abs(T.WORLD || 6000) * 0.5 - 60, 3600), STEP = 20;
  for (let dx = -R; dx <= R; dx += STEP) {
    for (let dz = -R; dz <= R; dz += STEP) {
      const x = 2180 + dx, z = 0 + dz;
      const d = Math.hypot(dx, dz);
      if (d >= bd) continue;
      const h = T.heightAt(x, z);
      if (h >= T.WATER - 0.3 && h <= T.WATER + 2.2) { bd = d; best = { x, z, h, d }; }
    }
  }
  return best;
});
if (!spot) { console.log('không tìm thấy chỗ ven nước'); await browser.close(); process.exit(2); }
await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'chụp'), [spot.x, spot.z]);
await page.waitForTimeout(12000);
await clean();

// 2) tìm bản sao gần nhất theo tên vật liệu → ảnh cận
const WANTS = [['pebble', 'rock_pebble', 1.5, 0.6], ['flower', 'lfm_bloom', 1.4, 0.7], ['shrub', 'shrub_card', 2.0, 0.9]];
const results = [];
for (const [tag, matName, dist, up] of WANTS) {
  const it = await page.evaluate(async ({ matName, dist }) => {
    const R = window.__hq.renderer, T = await import('/src/game/terrain.js');
    const P = window.__hq.player;
    const px = P?.x ?? R.cam?.target?.x, pz = P?.z ?? R.cam?.target?.z;
    let best = null, ims = 0, n = 0;
    R.scene.traverse((o) => {                    // đọc thẳng instanceMatrix (16 số/bản sao) — không cần THREE trong trang
      if (!o.isInstancedMesh || !(o.count > 0) || !o.material || !(o.material.name || '').startsWith(matName) || !o.instanceMatrix) return;
      ims++; n += o.count;
      const e = o.instanceMatrix.array;
      for (let i = 0; i < o.count; i++) {
        const k = i * 16, x = e[k + 12], y = e[k + 13], z = e[k + 14];
        const d = Math.hypot(x - px, z - pz);
        if (!best || d < best.d) best = { d, x, y, z, s: Math.hypot(e[k], e[k + 2]) };
      }
    });
    if (!best) return null;
    best.g = R.groundY ? R.groundY(best.x, best.z, 1) : T.heightAt(best.x, best.z);
    return { ...best, ims, n, dist };
  }, { matName, dist });
  if (!it) { console.log(tag, 'không có bản sao nào trong tầm'); results.push({ tag, found: false }); continue; }
  const cam = { pos: [it.x - it.dist * 0.8, Math.max(it.g, it.y) + up, it.z - it.dist * 0.6], look: [it.x, it.y + 0.12 * it.s, it.z] };
  await page.evaluate((c) => window.__hq.renderer.setDebugCam(c), cam);
  await page.waitForTimeout(1500); await clean();
  const file = `${tag}-${matName}-cover.png`;
  await shoot(`${OUT}/${file}`);
  const fs = await page.evaluate(() => window.__hq.renderer.frameStats?.() || null);
  results.push({ tag, matName, file, instance: { x: +it.x.toFixed(1), y: +it.y.toFixed(2), z: +it.z.toFixed(1), s: +it.s.toFixed(3), d: +it.d.toFixed(1) }, meshes: it.ims, copies: it.n, cam, fs });
  console.log(tag, JSON.stringify(results[results.length - 1].instance), `mesh ${it.ims} · bản sao ${it.n}`, JSON.stringify(fs));
  await page.evaluate(() => window.__hq.renderer.setDebugCam(null));
}
writeFileSync(`${OUT}/stats.json`, JSON.stringify({ url: URL_, quality: QUALITY, hour: HOUR, spot, results, errs }, null, 1));
console.log(`xong ${results.filter((r) => r.found !== false).length}/${WANTS.length} loại · ${errs.length} lỗi · ${OUT}`);
await browser.close();
