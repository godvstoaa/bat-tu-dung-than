// ============================================================================
//  ẢNH 1 s / 3 s / 10 s SAU KHI MỞ MÀN (đợt 2 tốc độ vào game — 26/11): so với bản nền để biết phần «dựng tiếp sau màn» có hiện
//  hình trước mặt người chơi / có màn trống không. Mở màn = lúc #hq-loading vừa ẩn (hết mờ dần).
//    node scripts/loading-shots3.mjs <url> <tiền tố ảnh> [desktop|mobile]   → <tiền tố>-1s.png · -3s.png · -10s.png
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const argv = process.argv.slice(2);
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5320/game.html';
const OUT = argv.find((a) => !a.startsWith('http') && a !== 'desktop' && a !== 'mobile') || 'output/flora-char-2026-11-25/load2/shots/shot'; // tiền tố ảnh (đối số không phải URL / chế độ)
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
  await page.waitForFunction(() => { const l = document.getElementById('hq-loading'), f = document.querySelector('.hq-loadfx'); return l?.hidden && (!f || f.hidden); }, null, { timeout: 400000 });
  const wait = Date.now() - t0;
  // gỡ thẻ hướng dẫn / tóm tắt (che cảnh) NGAY khi mở màn — không đợi: ảnh 1 s phải đúng là ảnh giây thứ nhất
  await page.evaluate(() => { window.__inT0 = performance.now(); document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()); window.__hq?.renderer?.setDebugHour?.(10); });
  const at = [];
  for (const s of [1, 3, 10]) {
    await page.waitForFunction((ms) => performance.now() - window.__inT0 >= ms, s * 1000, { timeout: 120000 }).catch(() => {});
    const t = Date.now() - t0 - wait; // ms thật kể từ lúc mở màn (khung nào chậm thì trễ hơn mốc)
    await page.screenshot({ path: `${OUT}-${s}s.png` });
    const st = await page.evaluate(() => ({ staged: window.__staged?.pending?.() ?? null, cur: window.__staged?.current?.() ?? null })).catch(() => ({}));
    at.push(`${s}s→${Math.round(t)} ms (việc còn ${st.staged ?? '—'}${st.cur ? ':' + st.cur : ''})`);
  }
  const fs = await page.evaluate(() => window.__hq?.renderer?.frameStats?.() || null).catch(() => null);
  console.log(`${PROFILE} · chờ ${wait} ms · ảnh [${at.join(' · ')}] · frameStats ${JSON.stringify(fs)} · lỗi ${errs.length}${errs.length ? ' · ' + errs.slice(0, 3).join(' | ') : ''}`);
} catch (e) { console.log('LỖI:', e.message.slice(0, 200), '· lỗi trang:', errs.slice(0, 4).join(' | ')); }
await browser.close();
