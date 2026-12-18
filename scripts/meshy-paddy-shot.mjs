// Ảnh kiểm ruộng chăn trâu (fauna/paddy.js): đi tới thửa ruộng, chờ trâu tải, chụp 3 góc (rộng · thấp ngang bờ · cận mạ) + in stats.
import { chromium } from 'playwright'; import sharp from 'sharp';
const OUT = 'output/meshy-integrate-2026-12-18/ingame';
const b = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await page.goto('http://localhost:5180/game.html', { waitUntil: 'domcontentloaded', timeout: 240000 });
await page.waitForSelector('#hq-gate button', { timeout: 120000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden && window.__hqFauna, null, { timeout: 240000 });
const P = await page.evaluate(() => window.__hqFauna.stats.paddy);
console.log('paddy', JSON.stringify(P));
if (!P) { console.log('TRƯỢT  không tìm được chỗ đặt ruộng'); process.exit(1); }
await page.evaluate(([x, z]) => { window.__hq.api.travel(x + 26, z + 26, 'đo'); window.__hq.api.setDebugHour?.(10); window.__hq.renderer?.setDebugHour?.(10); }, [P.x, P.z]);
await page.waitForTimeout(18000);
const shots = [['rong', 22, 9, 0.7], ['bo', 9, 1.2, 2.1], ['can', 3.2, 0.9, 1.3]];
const tiles = [];
for (const [n, dist, up, ang] of shots) {
  const d = await page.evaluate(([P, dist, up, ang]) => { const R = window.__hq.renderer, gl = R.webgl, C = R.camera.constructor, V = R.camera.position.constructor; const H = window.__hqFauna.herds.find((h) => h.tag === 'nam-mon'); const y = H?.members[0]?.view?.root.position.y ?? 0; const a = ang + P.yaw; const cam = new C(40, gl.domElement.width / gl.domElement.height, 0.05, 2000); cam.position.set(P.x + Math.sin(a) * dist, y + up, P.z + Math.cos(a) * dist); cam.lookAt(new V(P.x, y + 0.3, P.z)); cam.updateMatrixWorld(); gl.render(R.scene, cam); return gl.domElement.toDataURL('image/jpeg', 0.88); }, [P, dist, up, ang]);
  const buf = Buffer.from(d.split(',')[1], 'base64'); const md = await sharp(buf).metadata();
  tiles.push(await sharp(buf).resize(640, Math.round((640 * md.height) / md.width)).composite([{ input: Buffer.from(`<svg width="640" height="24"><rect width="640" height="24" fill="#000a"/><text x="6" y="17" font-size="15" fill="#ff0" font-family="Arial">ruộng trâu — ${n}</text></svg>`), top: 0, left: 0 }]).jpeg().toBuffer());
}
const h = (await sharp(tiles[0]).metadata()).height;
await sharp({ create: { width: 640 * 3, height: h, channels: 3, background: '#000' } }).composite(tiles.map((t, i) => ({ input: t, left: i * 640, top: 0 }))).jpeg({ quality: 85 }).toFile(`${OUT}/paddy.jpg`);
const herd = await page.evaluate(() => { const H = window.__hqFauna.herds.find((h) => h.tag === 'nam-mon'); const P = window.__hqFauna.stats.paddy; return H.members.map((a) => ({ act: a.act, dCenter: +Math.hypot(a.x - P.x, a.z - P.z).toFixed(1) })); });
console.log(JSON.stringify({ herd, errs }));
await b.close();
