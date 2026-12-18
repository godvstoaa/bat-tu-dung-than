// ============================================================================
//  ẢNH KIỂM BẢN BUILD PRODUCTION TƯƠNG ĐƯƠNG (không có /src/ nên không dùng được shot-flora.mjs): qua cổng,
//  chờ mở màn, chụp 1 ảnh + in frameStats.  node scripts/shot-prod.mjs <url> <out.png> [desktop|mobile]
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const argv = process.argv.slice(2);
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5308/game.html';
const OUT = argv.find((a) => a.endsWith('.png')) || 'output/flora-char-2026-11-25/loading/prod-shot.png';
const PROFILE = argv.find((a) => a === 'desktop' || a === 'mobile') || 'desktop';
mkdirSync(dirname(OUT), { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const ctx = await browser.newContext({ viewport: PROFILE === 'mobile' ? { width: 390, height: 844 } : { width: 1280, height: 720 }, deviceScaleFactor: PROFILE === 'mobile' ? 2 : 1, isMobile: PROFILE === 'mobile', hasTouch: PROFILE === 'mobile' });
await ctx.route(/\/(api|ws)\//, (r) => r.abort());
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
try {
  await page.goto(URL_, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#hq-gate button', { timeout: 120000 });
  if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 30000 });
  const t0 = Date.now(); await go.first().click();
  await page.waitForFunction(() => { const l = document.getElementById('hq-loading'), f = document.querySelector('.hq-loadfx'); return l?.hidden && (!f || f.hidden); }, null, { timeout: 300000 });
  const wait = Date.now() - t0;
  // (đợt 2 tốc độ vào game) phần xa của cảnh dựng tiếp sau khi mở màn → chờ hàng đó rỗng (và đủ SETTLE_MS kể từ lúc mở màn)
  // rồi mới chụp: so «cảnh đầy đủ như trước» với bản cũ. Bản cũ không có window.__staged → chỉ chờ SETTLE_MS.
  await page.evaluate(() => { window.__sett0 = performance.now(); });
  await page.waitForFunction((ms) => performance.now() - window.__sett0 >= ms && (window.__staged?.pending?.() ?? 0) === 0, Number(process.env.SETTLE_MS || 0), { timeout: 240000 }).catch(() => {});
  const settleDone = await page.evaluate(() => Math.round(performance.now() - window.__sett0));
  await page.evaluate(() => { window.__hq?.renderer?.setDebugHour?.(10); document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()); });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: OUT });
  const fs = await page.evaluate(() => window.__hq?.renderer?.frameStats?.() || null);
  console.log(`${PROFILE} · chờ ${wait} ms · chụp sau khi mở màn ${settleDone} ms · frameStats ${JSON.stringify(fs)} · ảnh ${OUT} · lỗi ${errs.length}${errs.length ? ' · ' + errs.slice(0, 3).join(' | ') : ''}`);
} catch (e) { console.log('LỖI:', e.message.slice(0, 200), '· lỗi trang:', errs.slice(0, 4).join(' | ')); }
await browser.close();
