// ============================================================================
//  ẢNH CỎ / LỚP PHỦ MẶT ĐẤT TRONG GAME 3D (việc «Cỏ giống thật toàn game», FEEDBACK_LOG 25/11).
//  Mỗi điểm chụp 3 góc — game (camera thật của người chơi), low (4 m, cao 1 m, nhìn ngang cỏ),
//  macro (1,6 m, cao 0,5 m) — cùng số đo frameStats + thời gian khung hình để so trước / sau.
//    node scripts/shot-flora.mjs [url] [outDir]
//    TAG=before|after · ONLY=id1,id2 · HOUR=10 · QUALITY=high|mid|low
//  Danh sách điểm: scripts/flora-shots.mjs. Script chỉ đọc — không sửa game.
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { SHOTS } from './flora-shots.mjs';

const URL_ = process.argv.slice(2).find((a) => a.startsWith('http')) || 'http://127.0.0.1:5305/game.html';
const TAG = process.env.TAG || 'before';
const OUT = process.argv.slice(2).find((a) => !a.startsWith('http')) || `output/flora-char-2026-11-25/${TAG}/game`;
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const HOUR = Number(process.env.HOUR || 10), QUALITY = process.env.QUALITY || 'high';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
// khoá mức đồ hoạ để ảnh trước / sau cùng một bậc chi tiết
await context.addInitScript((q) => { try { if (q) localStorage.setItem('huyenquan:quality', q); localStorage.removeItem('huyenquan:autoLow'); } catch (e) { /* ignore */ } }, QUALITY === 'auto' ? '' : QUALITY);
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
await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 }); // có renderer VÀ màn nạp đã ẩn (màn nạp bị ẩn một tích tắc ngay sau cú bấm cổng)
await page.evaluate((h) => window.__hq.renderer.setDebugHour?.(h), HOUR);
await page.waitForTimeout(3000);

const clean = () => page.evaluate(() => document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()));
const luminance = async (buf) => { const s = await sharp(buf).stats(); return (s.channels[0].mean + s.channels[1].mean + s.channels[2].mean) / 3; };
const shoot = async (path) => { // WebGL đầu phiên thi thoả ra khung đen — chụp lại một lần
  let buf = await page.screenshot({ path });
  if (await luminance(buf) < 6) { await page.waitForTimeout(2500); buf = await page.screenshot({ path }); }
  return buf;
};
const results = [];
for (const s of SHOTS) {
  if (ONLY.length && !ONLY.includes(s.id)) continue;
  const v = await page.evaluate(async (s) => {
    const R = window.__hq.renderer, gy = (x, z, y = 1) => (R.groundY ? R.groundY(x, z, y) : 0);
    const W = await import('/src/game/world.js');
    let x, z;
    if (s.at.start) { const p = W.tileToWorld(W.START.x, W.START.y); x = p.x; z = p.z; }
    else if (s.at.estate != null) { const M = await import('/src/game/mansions.js'); const p = M.estateByH(s.at.estate).toWorld(s.at.local[0], s.at.local[1]); x = p.x; z = p.z; }
    else { x = s.at.x; z = s.at.z; }
    const g = gy(x, z, s.at.y ?? 1), [dx, dz] = s.dir || [0, 1];
    // camera đặt LÙI theo -dir: trên dốc nền sau lưng có thể cao hơn → lấy max hai cao độ để không chìm xuống đất
    const back = (dist, up) => { const cx = x - dx * dist, cz = z - dz * dist; return [cx, Math.max(g, gy(cx, cz, s.at.y ?? 1)) + up, cz]; };
    const cams = {
      low: { pos: back(4, 1), look: [x, g + 0.25, z] },
      macro: { pos: back(1.6, 0.5), look: [x, g + 0.05, z] },
      ...(s.cams || {}),
    };
    return { x, z, g, cams };
  }, s);
  await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'chụp'), [v.x, v.z]);
  await page.waitForTimeout(s.waitMs || 9000);
  await clean();
  const files = [];
  const a = await shoot(`${OUT}/${s.id}-1-game.png`); files.push(`${s.id}-1-game.png`);
  const stats = await page.evaluate(async () => {
    const d = []; let last = performance.now(); const t0 = last;
    await new Promise((res) => { const f = (t) => { d.push(t - last); last = t; if (t - t0 < 3000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    const q = d.slice(5).sort((p, r) => p - r), at = (k) => q[Math.min(q.length - 1, Math.floor(q.length * k))] ?? null;
    return { fs: window.__hq.renderer.frameStats?.() || null, frames: { n: q.length, p50: at(0.5), p95: at(0.95) } };
  });
  for (const [nm, c] of Object.entries(v.cams)) {
    await page.evaluate((c) => window.__hq.renderer.setDebugCam(c), c);
    await page.waitForTimeout(1300); await clean();
    await shoot(`${OUT}/${s.id}-${nm}.png`); files.push(`${s.id}-${nm}.png`);
  }
  await page.evaluate(() => window.__hq.renderer.setDebugCam(null));
  results.push({ id: s.id, name: s.name || '', at: { x: +v.x.toFixed(1), z: +v.z.toFixed(1), y: +v.g.toFixed(2) }, ...stats, files });
  console.log(s.id, JSON.stringify({ ...v, x: +v.x.toFixed(1), z: +v.z.toFixed(1), g: +v.g.toFixed(2), cams: undefined }), JSON.stringify(stats.fs), `p95 ${stats.frames.p95?.toFixed(1)} ms`);
}
writeFileSync(`${OUT}/stats.json`, JSON.stringify({ url: URL_, tag: TAG, quality: QUALITY, hour: HOUR, results, errs }, null, 1));
console.log(`xong ${results.length} điểm · ${errs.length} lỗi · ${OUT}`);
await browser.close();
