// ============================================================================
//  ẢNH BẢN ĐỒ THEO VỊ TRÍ TRONG GAME (việc «bản đồ biệt phủ + bản đồ riêng từng tầng», FEEDBACK_LOG 25/11).
//  Mở bằng phím M thật (đường đi của người chơi: main.js → openCityMap → map-ui.js → interiorMap) tại:
//    khuôn viên biệt phủ · biệt thự · tiên phủ (rồi bấm tab tầng khác) · phòng lưới; riêng «tầng 2 trong nhà»
//  mở qua API với người chơi giả đứng trên tầng (vì không đi thang được trong headless).
//    node scripts/interior-map-shots.mjs [url] [outDir]
//  Chỉ đọc — không sửa game. In cấp bản đồ (levelOf), số liệu stats() và lỗi trang.
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5305/game.html';
const OUT = argv.find((a) => !a.startsWith('http')) || 'output/flora-char-2026-11-25/maps/shots';
mkdirSync(OUT, { recursive: true });
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const report = [];
for (const dev of [{ id: 'desktop', w: 1280, h: 720, mobile: false }, { id: 'mobile', w: 390, h: 844, mobile: true }]) {
  const context = await browser.newContext({ viewport: { width: dev.w, height: dev.h }, deviceScaleFactor: dev.mobile ? 2 : 1, isMobile: dev.mobile, hasTouch: dev.mobile });
  const page = await context.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200) + (process.env.STACK ? ' @ ' + String(e.stack || '').split('\n').slice(0, 5).join(' ‹ ').slice(0, 700) : '')));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket|ECONNREFUSED|proxy error/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
  await page.goto(URL_, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#hq-gate button', { timeout: 120000 });
  if (await page.$('#hq-gate input[name=date]')) {
    const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
    if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
  }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
  await go.first().waitFor({ timeout: 30000 }); await go.first().click();
  await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 });
  await page.evaluate(() => window.__hq.renderer.setDebugHour?.(10));
  await page.waitForTimeout(2500);
  const clean = () => page.evaluate(() => document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()));
  const info = () => page.evaluate(() => { const m = document.querySelector('.hq-mapfull'); return { open: !!m, cls: m ? m.className : '', title: (m?.querySelector('h1,h2,h3,.hq-imap-title,.im-title')?.textContent || '').trim().slice(0, 80), text: (m?.innerText || '').replace(/\s+/g, ' ').slice(0, 260), canvases: m ? m.querySelectorAll('canvas').length : 0, w: m ? m.getBoundingClientRect().width : 0, h: m ? m.getBoundingClientRect().height : 0, stats: window.__imapStats ? window.__imapStats() : null }; });
  const travel = async (x, z, wait) => { await page.evaluate(([x, z]) => { document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()); return window.__hq.api.travel(x, z, 'chụp bản đồ'); }, [x, z]); await page.waitForTimeout(wait); };
  const pressM = async () => { await clean(); await page.keyboard.press('m'); await page.waitForSelector('.hq-mapfull', { timeout: 8000 }); await page.waitForTimeout(1500); await clean(); };
  const esc = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(500); };

  const SC = [
    { id: 'estate-0', wait: 15000, at: async () => { const M = await import('/src/game/mansions.js'); const p = M.estateByH(0).toWorld(25, 30); return [p.x, p.z, 0]; } },
    { id: 'villa-16', wait: 15000, at: async () => { const M = await import('/src/game/mansions.js'); const p = M.estateByH(16).toWorld(0, 6); return [p.x, p.z, 16]; } },
    { id: 'tien-283', wait: 26000, at: async () => { const M = await import('/src/game/mansions.js'); const p = M.estateByH(283).toWorld(-40, 40); return [p.x, p.z, 283]; }, tab: /Tầng\s*[5-7]|Vọng Đài/ },
    { id: 'room-0', wait: 12000, at: async () => { const R = await import('/src/game/rooms.js'); const o = R.roomSpecs()[0].origin; return [o.x + 1, o.z + 1, 0]; } },
  ];
  for (const s of SC) {
    if (ONLY.length && !ONLY.includes(s.id)) continue;
    if (dev.mobile && !['estate-0', 'room-0'].includes(s.id)) continue;
    try {
      const [x, z] = await page.evaluate(s.at);
      await travel(x, z, s.wait);
      const lv = await page.evaluate(async () => { try { const I = await import('/src/game/interior-map/index.js'), W = await import('/src/game/world.js'), P = window.__hq.player; const w = W.tileToWorld(P.x, P.y); const r = I.interiorMap().whereOf({ x: w.x, z: w.z, h: P.h || 0, y3: P.phys?.y3 ?? null }); return `cấp ${r.level}${r.kind ? ' · ' + r.kind : ''}${r.floorI != null ? ' · tầng ' + r.floorI : ''}`; } catch (e) { return 'lỗi ' + String(e).slice(0, 100); } }).catch(() => 'n/a');
      await pressM();
      const i1 = await info();
      await page.screenshot({ path: `${OUT}/${dev.id}-${s.id}.png` });
      let i2 = null;
      if (s.tab) {
        const t = page.locator('.hq-mapfull button', { hasText: s.tab }).first();
        if (await t.count()) { await t.click(); await page.waitForTimeout(1500); await clean(); i2 = await info(); await page.screenshot({ path: `${OUT}/${dev.id}-${s.id}-tab.png` }); }
      }
      await esc();
      const closed = await page.evaluate(() => !document.querySelector('.hq-mapfull'));
      report.push({ dev: dev.id, id: s.id, open: i1.open, cls: i1.cls, title: i1.title, canvases: i1.canvases, box: [Math.round(i1.w), Math.round(i1.h)], text: i1.text.slice(0, 120), tab: i2 ? i2.title : null, closedByEsc: closed, lv, errs: errs.splice(0) });
      console.log(dev.id, s.id, JSON.stringify({ open: i1.open, cls: i1.cls, title: i1.title, canv: i1.canvases, box: [Math.round(i1.w), Math.round(i1.h)], tab: i2 ? i2.title : null, closedByEsc: closed, where: lv, errs: report.at(-1).errs.length }));
    } catch (e) { report.push({ dev: dev.id, id: s.id, error: e.message.slice(0, 300), errs: errs.splice(0) }); console.log(dev.id, s.id, 'LỖI', e.message.slice(0, 200)); }
  }
  // tầng 2 trong nhà: mở qua API với người chơi giả đứng trên tầng 2 của toà chính (Chu Tước Phủ)
  if (!ONLY.length || ONLY.includes('floor-2')) {
    try {
      const r = await page.evaluate(async () => {
        const M = await import('/src/game/mansions.js'); const I = await import('/src/game/interior-map/index.js');
        const lot = M.estateByH(0), v = lot.layout?.levels?.[0]; if (!v) return { err: 'lot không có levels' };
        const f = v.floors.find((q) => q.i === 1) || v.floors[v.floors.length - 1]; const p = lot.toWorld(v.b.x, v.b.z);
        const pl = { x: p.x, z: p.z, h: 0.4, y3: (f.y ?? f.i * 3.2) + 0.3 };
        const lv = I.interiorMap().levelOf(pl), where = I.interiorMap().whereOf(pl);
        const ok = await I.interiorMap().open(document.getElementById('hq-game') || document.body, { player: () => pl });
        return { lv, where: { level: where.level, kind: where.kind, name: where.name, floorI: where.floorI, floorName: where.floorName }, ok, floors: v.floors.length };
      });
      await page.waitForTimeout(2000); await clean();
      const i = await info();
      await page.screenshot({ path: `${OUT}/${dev.id}-floor-2.png` });
      await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      report.push({ dev: dev.id, id: 'floor-2', ...r, title: i.title, canvases: i.canvases, box: [Math.round(i.w), Math.round(i.h)], closedByEsc: await page.evaluate(() => !document.querySelector('.hq-mapfull')), errs: errs.splice(0) });
      console.log(dev.id, 'floor-2', JSON.stringify({ ...r, title: i.title, canv: i.canvases, errs: report.at(-1).errs.length }).slice(0, 300));
    } catch (e) { report.push({ dev: dev.id, id: 'floor-2', error: e.message.slice(0, 300) }); console.log(dev.id, 'floor-2 LỖI', e.message.slice(0, 200)); }
  }
  await context.close();
}
writeFileSync(`${OUT}/report.json`, JSON.stringify({ url: URL_, report }, null, 1));
console.log(`xong ${report.length} cảnh · ${report.reduce((a, r) => a + (r.errs?.length || 0), 0)} lỗi trang · ${OUT}/report.json`);
await browser.close();
