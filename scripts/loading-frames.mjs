// ============================================================================
//  ĐO KHUNG SAU KHI MỞ MÀN (đợt 2 tốc độ vào game — 26/11): p50 / p95 / p99 khoảng cách khung trong 10 s đầu sau khi màn chờ
//  ẩn, thời điểm phần «dựng tiếp sau màn» xong hết (window.__staged — src/game/loading/staged.js), danh sách ảnh xa cây (.imp.*)
//  và các đoạn việc > 8 ms (__perf). Để so bản cũ / bản mới: phần xa dời sang sau màn không được làm khung tệ hơn.
//    node scripts/loading-frames.mjs <url> <out.json> [desktop|mobile]      (env RUNS = số lượt, mặc định 1)
//  Chặn /api và /ws. Chỉ đo — không sửa game.
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const argv = process.argv.slice(2);
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5320/game.html';
const OUT = argv.find((a) => a.endsWith('.json')) || 'output/flora-char-2026-11-25/load2/frames.json';
const PROFILE = argv.find((a) => a === 'desktop' || a === 'mobile') || 'desktop';
const RUNS = Number(process.env.RUNS || 1), WINDOW_S = Number(process.env.WINDOW_S || 10);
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
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 160)));
  await page.goto(URL_, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#hq-gate button', { timeout: 180000 });
  if (await page.$('#hq-gate input[name=date]')) {
    const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
    if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
  }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
  await go.first().waitFor({ timeout: 60000 });
  const tClick = Date.now();
  await go.first().click();
  await page.waitForFunction(() => { const l = document.getElementById('hq-loading'), f = document.querySelector('.hq-loadfx'); return l?.hidden && (!f || f.hidden); }, null, { timeout: 400000 });
  const waitMs = Date.now() - tClick;
  // ghi khoảng cách khung + số việc còn trong hàng «dựng tiếp sau màn» ngay trong trang (không làm phiền luồng chính)
  await page.evaluate((winS) => {
    window.__fr = { d: [], staged: [], doneAt: null, t0: performance.now() };
    let last = performance.now(), saw = false;
    const tick = (t) => {
      const now = performance.now();
      window.__fr.d.push(+(t - last).toFixed(1)); last = t;
      const p = window.__staged?.pending?.() ?? 0;
      if (p > 0) saw = true; else if (saw && window.__fr.doneAt == null) window.__fr.doneAt = Math.round(now - window.__fr.t0);
      window.__fr.staged.push(p);
      if (now - window.__fr.t0 < winS * 1000) requestAnimationFrame(tick); else window.__fr.end = now;
    };
    requestAnimationFrame(tick);
  }, WINDOW_S);
  await page.waitForFunction((winS) => performance.now() - window.__fr.t0 >= winS * 1000 + 200, WINDOW_S, { timeout: WINDOW_S * 1000 + 120000 });
  const data = await page.evaluate(() => {
    const d = window.__fr.d.slice(1).sort((a, b) => a - b); // khung đầu (đang ở giữa lúc gắn bộ ghi) bỏ
    const q = (p) => d.length ? d[Math.min(d.length - 1, Math.floor(d.length * p))] : null;
    const imp = performance.getEntriesByType('resource').filter((r) => /\.imp\./.test(r.name)).map((r) => ({ n: r.name.split('/').pop(), t: r.transferSize || 0 }));
    return { frames: d.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: d[d.length - 1] || 0, over100: d.filter((x) => x > 100).length, over250: d.filter((x) => x > 250).length,
      doneAt: window.__fr.doneAt, stagedLeft: window.__fr.staged[window.__fr.staged.length - 1] ?? null, hasStaged: !!window.__staged,
      imp, impBytes: imp.reduce((a, b) => a + b.t, 0), perf: (window.__perf?.top?.() || []).slice(0, 14).map((e) => `${e.n} ×${e.count} ${e.total} ms (tối đa ${e.max})`),
      fs: (() => { try { return window.__hq?.renderer?.frameStats?.() || null; } catch (e) { return null; } })() };
  });
  runs.push({ waitMs, ...data, errs: errs.slice(0, 5) });
  console.log(`lần ${k + 1}: chờ ${waitMs} ms · ${data.frames} khung/${WINDOW_S} s · p50 ${data.p50} · p95 ${data.p95} · p99 ${data.p99} · tối đa ${data.max} ms · >100 ms ${data.over100} · dựng tiếp xong +${data.doneAt ?? '—'} ms · ảnh .imp ${impCount(data)} (${(data.impBytes / 1024) | 0} KB) · lỗi ${errs.length}`);
  await ctx.close();
}
const med = (k) => runs.map((r) => r[k]).filter((x) => x != null).sort((a, b) => a - b)[Math.floor(runs.length / 2)];
writeFileSync(OUT, JSON.stringify({ url: URL_, profile: PROFILE, windowS: WINDOW_S, runs, median: { waitMs: med('waitMs'), p95: med('p95'), p99: med('p99'), max: med('max'), doneAt: med('doneAt') } }, null, 1));
console.log(`trung vị: p95 ${med('p95')} · p99 ${med('p99')} · tối đa ${med('max')} → ${OUT}`);
await browser.close();
function impCount(d) { return d.imp.length; }
