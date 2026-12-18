// ============================================================================
//  ĐO THỜI GIAN VÀO GAME (việc «màn chờ + tốc độ vào game», FEEDBACK_LOG 25/11): nạp game trên một bản build
//  production tương đương, ghi dòng thời gian → cổng → bấm → màn chờ ẩn, việc dài (long task), tài nguyên.
//    node scripts/loading-probe.mjs <url> <out.json> [desktop|mobile]
//  Chặn /api và /ws để không gửi sự kiện / không phụ thuộc máy chủ. Chỉ đo — không sửa game.
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const argv = process.argv.slice(2);
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5308/game.html';
const OUT = argv.find((a) => a.endsWith('.json')) || 'output/flora-char-2026-11-25/loading/probe.json';
const PROFILE = argv.find((a) => a === 'desktop' || a === 'mobile') || 'desktop';
const RUNS = Number(process.env.RUNS || 3);
mkdirSync(resolve(OUT, '..'), { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const runs = [];
for (let k = 0; k < RUNS; k++) {
  const ctx = await browser.newContext({ viewport: PROFILE === 'mobile' ? { width: 390, height: 844 } : { width: 1280, height: 720 }, deviceScaleFactor: PROFILE === 'mobile' ? 3 : 1, isMobile: PROFILE === 'mobile', hasTouch: PROFILE === 'mobile',
    userAgent: PROFILE === 'mobile' ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' : undefined });
  await ctx.route(/\/(api|ws)\//, (r) => r.abort());
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  if (PROFILE === 'mobile') {
    await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await page.addInitScript(() => {
    window.__lp = { t0: performance.now(), marks: {}, long: [], res: [] };
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lp.long.push({ s: +(e.startTime - window.__lp.t0).toFixed(0), d: +e.duration.toFixed(0) }); }).observe({ type: 'longtask', buffered: true }); } catch (e) { /* ignore */ }
    document.addEventListener('DOMContentLoaded', () => { window.__lp.marks.domcontentloaded = +(performance.now() - window.__lp.t0).toFixed(0); });
  });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 160)));
  await page.goto(URL_, { waitUntil: 'domcontentloaded' });
  const tGate = Date.now();
  await page.waitForSelector('#hq-gate button', { timeout: 180000 });
  const gateMs = Date.now() - tGate;
  if (await page.$('#hq-gate input[name=date]')) {
    const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
    if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
  }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
  await go.first().waitFor({ timeout: 60000 });
  const ready = await page.evaluate(() => performance.now());
  await go.first().click();
  const tClick = Date.now();
  await page.waitForFunction(() => { const l = document.getElementById('hq-loading'); return l && (!l.hidden || l.querySelector('button')); }, null, { timeout: 120000 }).catch(() => {}); // màn chờ đã hiện (hoặc game báo lỗi) — màn chờ mới giữ #hq-loading ẩn đúng 2 khung hình
  // từng chữ của màn chờ + thời điểm xuất hiện
  const stages = [];
  const poll = setInterval(async () => { try { const s = await page.evaluate(() => { const l = document.getElementById('hq-loading'); return l?.hidden ? null : ((l?.innerText || '') + ' ¦ ' + (document.querySelector('.hq-loadfx-count')?.textContent || '')).replace(/\s+/g, ' ').trim().slice(0, 60); }); if (s && stages[stages.length - 1]?.text !== s) stages.push({ text: s, at: Date.now() - tClick }); } catch (e) { /* trang đang bận */ } }, 100);
  await page.waitForFunction(() => { const l = document.getElementById('hq-loading'), f = document.querySelector('.hq-loadfx'); return l?.hidden && (!f || f.hidden); }, null, { timeout: 300000 });
  clearInterval(poll);
  await page.waitForFunction(() => { const f = document.querySelector('.hq-loadfx'); return !f || f.hidden; }, null, { timeout: 30000 }).catch(() => {});
  const hiddenMs = Date.now() - tClick;
  await page.waitForTimeout(1500);
  const data = await page.evaluate(() => {
    const lp = window.__lp, res = performance.getEntriesByType('resource').map((r) => ({ n: r.name.split('/').pop().split('?')[0].slice(0, 48), t: Math.round(r.transferSize || 0), dur: Math.round(r.duration), end: Math.round(r.responseEnd - lp.t0) }));
    const by = {}; let total = 0; for (const r of res) { const e = r.n.includes('.') ? r.n.split('.').pop() : '?'; by[e] = by[e] || { n: 0, bytes: 0 }; by[e].n++; by[e].bytes += r.t; total += r.t; }
    return { long: lp.long, longTotal: lp.long.reduce((a, b) => a + b.d, 0), longMax: Math.max(0, ...lp.long.map((x) => x.d)), resCount: res.length, bytes: total, byType: by, top: res.sort((a, b) => b.t - a.t).slice(0, 12), frameStats: window.__hq?.renderer?.frameStats?.() || null };
  });
  runs.push({ gateMs, readyMinusGate: Math.round(ready - (tClick - gateMs)), waitMs: hiddenMs, stages, errs: errs.slice(0, 5), ...data });
  console.log(`lần ${k + 1}: cổng ${gateMs} ms · chờ sau bấm ${hiddenMs} ms · ${data.resCount} tài nguyên · ${(data.bytes / 1048576).toFixed(1)} MB · việc dài ${data.longTotal} ms (lớn nhất ${data.longMax}) · ${errs.length} lỗi`);
  await ctx.close();
}
const med = (k) => runs.map((r) => r[k]).sort((a, b) => a - b)[Math.floor(runs.length / 2)];
writeFileSync(OUT, JSON.stringify({ url: URL_, profile: PROFILE, runs, median: { gateMs: med('gateMs'), waitMs: med('waitMs'), bytes: med('bytes'), longTotal: med('longTotal') } }, null, 1));
console.log(`trung vị: cổng ${med('gateMs')} ms · chờ ${med('waitMs')} ms · ${(med('bytes') / 1048576).toFixed(1)} MB → ${OUT}`);
await browser.close();
