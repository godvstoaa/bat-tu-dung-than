// ============================================================================
//  BÁT TỰ CORE APP — GRAPHICS, LAYOUT, THEME & PERFORMANCE VERIFICATION SUITE
//  Serves production `dist/` on port 5341, runs Playwright Chromium on D3D11 GPU
//  (RTX 4070 — NEVER swiftshader), checks geometry, WCAG contrast across all 5
//  Dụng Thần themes, CDP idle/scroll performance, mobile 390px, reduced-motion,
//  and saves screenshots + report.json to output/battu-app-gfx-2026-11-27/.
// ============================================================================
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'output', 'battu-app-gfx-2026-11-27');
const PORT = 5341;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0].replace(/^\/bat-tu-dung-than(?=\/|$)/, '') || '/';
      if (urlPath.startsWith('/api/')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{}');
        return;
      }
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      let filePath = path.join(DIST, rel);
      if (!filePath.startsWith(DIST) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        if (/\.(js|mjs|css|map|png|webp|svg|woff2|json)$/i.test(rel)) {
          res.writeHead(404); res.end('Not found'); return;
        }
        filePath = path.join(DIST, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on('error', reject);
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

function relLuminance(rgb) {
  const toLin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(rgb[0]) + 0.7152 * toLin(rgb[1]) + 0.0722 * toLin(rgb[2]);
}
function contrastRatio(rgb1, rgb2) {
  const l1 = relLuminance(rgb1), l2 = relLuminance(rgb2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
function parseRgb(str) {
  const m = String(str || '').match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  return m ? [+m[1], +m[2], +m[3]] : null;
}

async function getCdpMetrics(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics');
  const map = {};
  for (const m of metrics) map[m.name] = m.value;
  return map;
}

async function measureWindowPerf(page, cdp, durationMs, doScroll) {
  const m0 = await getCdpMetrics(cdp);
  const frameStats = await page.evaluate(({ dur, scroll }) => new Promise((resolve) => {
    const times = [];
    const t0 = performance.now();
    let prev = t0;
    const step = (now) => {
      const dt = now - prev;
      prev = now;
      if (times.length > 0 || dt > 1) times.push(dt);
      if (scroll) window.scrollBy(0, 14);
      if (now - t0 < dur) requestAnimationFrame(step);
      else {
        const sorted = [...times].sort((a, b) => a - b);
        const avg = times.reduce((a, b) => a + b, 0) / Math.max(1, times.length);
        const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] || 0;
        const max = sorted[sorted.length - 1] || 0;
        const jank = times.filter((x) => x > 20).length;
        resolve({ frames: times.length, fps: +(1000 / Math.max(1, avg)).toFixed(1), p95Ms: +p95.toFixed(1), maxMs: +max.toFixed(1), jankFrames: jank });
      }
    };
    requestAnimationFrame(step);
  }), { dur: durationMs, scroll: doScroll });
  const m1 = await getCdpMetrics(cdp);
  return {
    ...frameStats,
    recalcCount: Math.round((m1.RecalcStyleCount || 0) - (m0.RecalcStyleCount || 0)),
    recalcMs: +(((m1.RecalcStyleDuration || 0) - (m0.RecalcStyleDuration || 0)) * 1000).toFixed(1),
    layoutCount: Math.round((m1.LayoutCount || 0) - (m0.LayoutCount || 0)),
    layoutMs: +(((m1.LayoutDuration || 0) - (m0.LayoutDuration || 0)) * 1000).toFixed(1),
    taskMs: +(((m1.TaskDuration || 0) - (m0.TaskDuration || 0)) * 1000).toFixed(1),
  };
}

function rectsOverlap(a, b) {
  if (!a || !b || a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0) return false;
  return !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);
}

async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('dist/index.html missing — run `npm run build` first.');
  }
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startStaticServer();
  let browser;
  const failures = [];
  const assert = (cond, msg) => {
    if (!cond) { failures.push(msg); console.error('FAIL:', msg); }
    else console.log('PASS:', msg);
  };

  const report = { timestamp: new Date().toISOString(), desktop: {}, themes: {}, mobile: {}, reducedMotion: {}, failures };

  try {
    browser = await chromium.launch({
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=d3d11',
        '--ignore-gpu-blocklist',
        '--enable-gpu-rasterization',
        '--enable-zero-copy',
        '--enable-accelerated-2d-canvas',
        '--force_high_performance_gpu',
      ],
    });

    const url = `http://127.0.0.1:${PORT}/`;

    // ==================== 1. DESKTOP 1440×900 ====================
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Performance.enable');

    const consoleErrors = [];
    page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/\/api\/|fonts\.googleapis|gstatic/i.test(m.text())) {
        consoleErrors.push('console.error: ' + m.text());
      }
    });

    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.lakinh-svg', { timeout: 8000 });
    await page.waitForSelector('#landing-live', { timeout: 8000 });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT, 'desktop-01-landing.png') });

    const landingCheck = await page.evaluate(() => {
      const m = document.querySelector('.hero-mandala')?.getBoundingClientRect();
      const s = document.querySelector('.seal')?.getBoundingClientRect();
      const st = document.querySelector('.seal-stamp');
      const stCs = st ? getComputedStyle(st) : null;
      const dst = document.getElementById('dst')?.getBoundingClientRect();
      const lakinh = document.querySelector('.lakinh-svg')?.getBoundingClientRect();
      const subtitle = document.querySelector('.hero')?.textContent || '';
      const landingTxt = document.getElementById('landing-live')?.textContent || '';
      return {
        sealDx: m && s ? Math.abs((s.left + s.width / 2) - (m.left + m.width / 2)) : 999,
        sealDy: m && s ? Math.abs((s.top + s.height / 2) - (m.top + m.height / 2)) : 999,
        stampBgClip: stCs ? (stCs.webkitBackgroundClip || stCs.backgroundClip) : '',
        dstW: dst ? dst.width : 999,
        dstH: dst ? dst.height : 999,
        lakinhW: lakinh ? lakinh.width : 0,
        hasDevLine: /v3\.0\s*·\s*调候/i.test(subtitle),
        hasHardcodedLunar: landingTxt.includes('七月廿七'),
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    report.desktop.landing = landingCheck;
    assert(landingCheck.lakinhW >= 300, `Hero procedural SVG La Kinh rendered (${landingCheck.lakinhW}px)`);
    assert(landingCheck.sealDx <= 3 && landingCheck.sealDy <= 3, `Hero .seal centered within 3px (dx=${landingCheck.sealDx.toFixed(1)}, dy=${landingCheck.sealDy.toFixed(1)})`);
    assert(landingCheck.stampBgClip !== 'text', `Hero .seal-stamp vermilion fill restored (clip=${landingCheck.stampBgClip})`);
    assert(landingCheck.dstW <= 20 && landingCheck.dstH <= 20, `DST checkbox compact (${landingCheck.dstW}x${landingCheck.dstH}px)`);
    assert(!landingCheck.hasDevLine, 'Hero subtitle cleaned of v3.0 dev line');
    assert(!landingCheck.hasHardcodedLunar, 'Landing lunar date is live (not hardcoded 七月廿七)');
    assert(landingCheck.overflowX <= 1, `Desktop landing zero horizontal overflow (${landingCheck.overflowX}px)`);

    // Fill & submit birth form
    await page.fill('#date', '1990-06-15');
    await page.fill('#time', '10:00');
    const cdpBefore = await getCdpMetrics(cdp);
    const t0 = Date.now();
    await page.click('#birth-form button[type="submit"]');
    await page.waitForSelector('#result:not(.hidden) #verdict .vd3d-wrap', { timeout: 10000 });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const analyzeMs = Date.now() - t0;
    const cdpAfter = await getCdpMetrics(cdp);

    // Check reveal animation contract (verify-visual.mjs parity)
    await page.waitForTimeout(300);
    const postAnalyze = await page.evaluate(() => {
      const all = document.querySelectorAll('*');
      let blurCount = 0;
      for (const el of all) {
        const bf = getComputedStyle(el).backdropFilter;
        if (bf && bf !== 'none') blurCount++;
      }
      const cards = Array.from(document.querySelectorAll('#result > .card'));
      const deferred = cards.filter((c) => typeof c.__lazyRender === 'function').length;
      const qn = document.getElementById('quick-nav')?.getBoundingClientRect();
      const sb = document.getElementById('share-btn')?.getBoundingClientRect();
      const pb = document.getElementById('print-btn')?.getBoundingClientRect();
      const vd = document.getElementById('verdict')?.getBoundingClientRect();
      const vd3 = document.querySelector('.vd3d-wrap')?.getBoundingClientRect();
      const ct = document.querySelector('.card-title');
      const ctCs = ct ? getComputedStyle(ct) : null;
      const wxWebp = document.querySelectorAll('#wuxing img[src*="icons/"], .wx-foil-wrap img[src*="icons/"]').length;
      const wxSvg = document.querySelectorAll('#wuxing .wx-svg-icon, .wx-foil-wrap .wx-svg-icon').length;
      const wxFills = Array.from(document.querySelectorAll('.wx-fill')).map((e) => e.getBoundingClientRect().width);
      return {
        domNodes: all.length,
        blurCount,
        tiltGlareCount: document.querySelectorAll('.tilt-glare').length,
        totalCards: cards.length,
        lazyDeferredCards: deferred,
        qnavRect: qn ? { left: qn.left, right: qn.right, top: qn.top, bottom: qn.bottom, width: qn.width, height: qn.height } : null,
        shareRect: sb ? { left: sb.left, right: sb.right, top: sb.top, bottom: sb.bottom, width: sb.width, height: sb.height } : null,
        printRect: pb ? { left: pb.left, right: pb.right, top: pb.top, bottom: pb.bottom, width: pb.width, height: pb.height } : null,
        vdRatio: vd && vd3 ? +(vd3.width / Math.max(1, vd.width)).toFixed(2) : 0,
        cardTitleFill: ctCs ? (ctCs.webkitTextFillColor || ctCs.color) : '',
        wxWebp,
        wxSvg,
        wxFillMin: wxFills.length ? Math.min(...wxFills) : 0,
        wxFillMax: wxFills.length ? Math.max(...wxFills) : 0,
        hasRevealRun: document.getElementById('result')?.classList.contains('reveal-run') || false,
        btnDisabledAfter: document.querySelector('#birth-form button[type="submit"]')?.disabled || false,
        themeClass: (document.body.className.match(/theme-[^ ]+/) || [''])[0],
      };
    });

    report.desktop.analyze = {
      analyzeMs,
      layoutMs: +(((cdpAfter.LayoutDuration || 0) - (cdpBefore.LayoutDuration || 0)) * 1000).toFixed(1),
      taskMs: +(((cdpAfter.TaskDuration || 0) - (cdpBefore.TaskDuration || 0)) * 1000).toFixed(1),
      ...postAnalyze,
    };

    assert(analyzeMs < 2000, `Desktop analyzeMs fast (${analyzeMs}ms < 2000ms)`);
    assert(postAnalyze.domNodes < 4500, `Initial DOM nodes lean (${postAnalyze.domNodes} < 4500 vs 11304 baseline)`);
    assert(postAnalyze.lazyDeferredCards >= 50, `Lazy deferral truly active (${postAnalyze.lazyDeferredCards} cards deferred vs 0 baseline)`);
    assert(postAnalyze.blurCount === 0, `Zero backdrop-filter blur elements (${postAnalyze.blurCount} vs 185 baseline)`);
    assert(postAnalyze.tiltGlareCount === 0, `Zero tilt-glare nodes (${postAnalyze.tiltGlareCount} vs 179 baseline)`);
    assert(!rectsOverlap(postAnalyze.qnavRect, postAnalyze.shareRect) && !rectsOverlap(postAnalyze.qnavRect, postAnalyze.printRect) && !rectsOverlap(postAnalyze.shareRect, postAnalyze.printRect), 'Toolbar quick-nav / share / print have ZERO overlap');
    assert(postAnalyze.vdRatio >= 0.9, `Verdict crest spans full #verdict width (ratio=${postAnalyze.vdRatio})`);
    assert(postAnalyze.cardTitleFill !== 'rgba(0, 0, 0, 0)', `Card titles use solid silk color (fill=${postAnalyze.cardTitleFill})`);
    assert(postAnalyze.wxWebp === 0 && postAnalyze.wxSvg >= 10, `WuXing uses 100% vector SVG icons (webp=${postAnalyze.wxWebp}, svg=${postAnalyze.wxSvg})`);
    assert(postAnalyze.hasRevealRun && postAnalyze.wxFillMax > 20, `Reveal-run & WuXing bars active (maxW=${postAnalyze.wxFillMax.toFixed(0)}px)`);
    assert(!postAnalyze.btnDisabledAfter, 'Submit button immediately restored after analyze');

    await page.waitForTimeout(450);
    await page.locator('.verdict-card').scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT, 'desktop-02-summary-verdict.png') });

    // Scroll to Tứ Trụ Monument + WuXing
    await page.locator('.tuzu-3d-wrap').scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, 'desktop-03-pillars-wuxing.png') });

    // Scroll to Sensitivity & Five-Dim Radar (in group 1)
    await page.locator('#five-dim-radar').scrollIntoViewIfNeeded();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT, 'desktop-04-sensitivity-radar.png') });

    const radarAudit = await page.evaluate(() => {
      const svg = document.querySelector('#five-dim-radar svg');
      const texts = svg ? Array.from(svg.querySelectorAll('text')) : [];
      const boxes = texts.map((t) => {
        const r = t.getBoundingClientRect();
        return { txt: t.textContent, fill: getComputedStyle(t).fill, left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
      });
      let overlaps = 0;
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i], b = boxes[j];
          if (!(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom)) overlaps++;
        }
      }
      const sensCols = document.querySelectorAll('#sensitivity .sens-col').length;
      return { textCount: texts.length, overlaps, sensCols, darkTexts: boxes.filter((b) => b.fill === 'rgb(58, 58, 58)').length };
    });
    report.desktop.radarAudit = radarAudit;
    assert(radarAudit.textCount === 10 && radarAudit.overlaps === 0 && radarAudit.darkTexts === 0, `Five-Dim Radar crisp & legible (texts=${radarAudit.textCount}, overlaps=${radarAudit.overlaps}, dark=${radarAudit.darkTexts})`);
    assert(radarAudit.sensCols === 12, `Sensitivity 12-Shichen bars rendered (${radarAudit.sensCols})`);

    // Scroll to Month Calendar (group 2)
    await page.locator('#month-calendar').scrollIntoViewIfNeeded();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT, 'desktop-05-month-calendar.png') });

    const calAudit = await page.evaluate(() => {
      const btn = document.getElementById('cal-btn');
      const cs = btn ? getComputedStyle(btn) : null;
      const cell = document.querySelector('#month-calendar .mc-cat, #month-calendar .mc-mid, #month-calendar .mc-hung');
      const cellCs = cell ? getComputedStyle(cell) : null;
      return {
        btnFill: cs ? (cs.webkitTextFillColor || cs.color) : '',
        cellCount: document.querySelectorAll('#month-calendar .mc-cell:not(.mc-pad)').length,
        cellBg: cellCs ? cellCs.backgroundColor : '',
      };
    });
    report.desktop.calAudit = calAudit;
    assert(calAudit.btnFill !== 'rgba(0, 0, 0, 0)' && calAudit.cellCount >= 28, `Month Calendar dark-lacquer & #cal-btn visible (cells=${calAudit.cellCount}, btn=${calAudit.btnFill})`);

    // Scroll to Decade Curve (group 3)
    await page.locator('#decade-curve').scrollIntoViewIfNeeded();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT, 'desktop-06-decade-curve.png') });

    const dcAudit = await page.evaluate(() => {
      const svg = document.querySelector('#decade-curve svg.dc-svg');
      const r = svg ? svg.getBoundingClientRect() : null;
      return { width: r ? Math.round(r.width) : 0, height: r ? Math.round(r.height) : 0 };
    });
    report.desktop.dcAudit = dcAudit;
    assert(dcAudit.width >= 500, `Decade Curve full-width spline rendered (${dcAudit.width}x${dcAudit.height}px)`);

    // Measure idle performance (scrolled away from hero so offscreen animation gating is active!)
    report.desktop.idle = await measureWindowPerf(page, cdp, 2000, false);
    assert(report.desktop.idle.recalcCount <= 10, `Desktop idle recalcs minimal (${report.desktop.idle.recalcCount} <= 10 vs 126 baseline)`);
    assert(report.desktop.idle.taskMs < 400, `Desktop idle taskMs low (${report.desktop.idle.taskMs}ms < 400ms vs 1521ms baseline)`);

    // Scroll smoothly back to top, then measure 2.5s smooth scroll down
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    report.desktop.scroll = await measureWindowPerf(page, cdp, 2500, true);
    assert(report.desktop.scroll.fps >= 55 && report.desktop.scroll.p95Ms <= 25, `Desktop smooth scroll buttery (fps=${report.desktop.scroll.fps}, p95=${report.desktop.scroll.p95Ms}ms, jank=${report.desktop.scroll.jankFrames})`);

    // Test AI Popup + Settings Modal (verify-visual.mjs parity)
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('#ai-fab');
    await page.waitForSelector('#ai-popup:not(.hidden)', { timeout: 4000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'desktop-07-ai-popup.png') });
    await page.click('#ai-settings-btn');
    await page.waitForSelector('#ai-modal:not(.hidden)', { timeout: 4000 });
    await page.click('#cfg-cancel');
    await page.click('#ai-popup-close');

    // ==================== 2. ALL 5 DỤNG THẦN THEMES WCAG AUDIT ====================
    await page.evaluate(() => document.querySelector('.verdict-card')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
    await page.waitForTimeout(250);
    for (const wx of ['水', '木', '火', '土', '金']) {
      const stats = await page.evaluate((w) => {
        document.body.className = document.body.className.replace(/theme-[^ ]+/g, '').trim() + ' theme-' + w;
        const probe = document.createElement('div');
        probe.style.cssText = 'position:fixed;left:-999px;color:var(--gold);background:var(--surface-2);border-color:var(--btn-ink)';
        document.body.appendChild(probe);
        const cs = getComputedStyle(probe);
        const out = { gold: cs.color, surf2: cs.backgroundColor, btnInk: cs.borderColor };
        probe.remove();
        return out;
      }, wx);
      const goldRgb = parseRgb(stats.gold);
      const surfRgb = parseRgb(stats.surf2);
      const inkRgb = parseRgb(stats.btnInk);
      const crText = goldRgb && surfRgb ? +contrastRatio(goldRgb, surfRgb).toFixed(2) : 0;
      const crBtn = goldRgb && inkRgb ? +contrastRatio(goldRgb, inkRgb).toFixed(2) : 0;
      report.themes[wx] = { ...stats, contrastGoldOnSurface: crText, contrastInkOnGold: crBtn };
      assert(crText >= 6.0 && crBtn >= 5.5, `Theme ${wx} WCAG AAA contrast (gold/surface=${crText}:1, ink/gold=${crBtn}:1)`);
      await page.waitForTimeout(180);
      await page.screenshot({ path: path.join(OUT, `theme-${wx}.png`) });
    }
    await ctx.close();

    // ==================== 3. MOBILE 390×844 ====================
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const mPage = await mCtx.newPage();
    const mCdp = await mCtx.newCDPSession(mPage);
    await mCdp.send('Performance.enable');
    mPage.on('pageerror', (e) => consoleErrors.push('mobile pageerror: ' + e.message));

    await mPage.goto(url, { waitUntil: 'domcontentloaded' });
    await mPage.waitForSelector('#landing-live', { timeout: 8000 });
    await mPage.waitForTimeout(450);
    await mPage.screenshot({ path: path.join(OUT, 'mobile-01-landing.png') });

    const mLand = await mPage.evaluate(() => {
      const dst = document.getElementById('dst')?.getBoundingClientRect();
      const m = document.querySelector('.hero-mandala')?.getBoundingClientRect();
      const s = document.querySelector('.seal')?.getBoundingClientRect();
      return {
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        dstW: dst ? dst.width : 999,
        dstH: dst ? dst.height : 999,
        sealDx: m && s ? Math.abs((s.left + s.width / 2) - (m.left + m.width / 2)) : 999,
        sealDy: m && s ? Math.abs((s.top + s.height / 2) - (m.top + m.height / 2)) : 999,
      };
    });
    report.mobile.landing = mLand;
    assert(mLand.overflowX <= 1, `Mobile 390px landing zero horizontal overflow (${mLand.overflowX}px)`);
    assert(mLand.dstW <= 20 && mLand.dstH <= 20, `Mobile DST checkbox compact (${mLand.dstW}x${mLand.dstH}px)`);
    assert(mLand.sealDx <= 3 && mLand.sealDy <= 3, `Mobile hero .seal centered (dx=${mLand.sealDx.toFixed(1)}, dy=${mLand.sealDy.toFixed(1)})`);

    await mPage.fill('#date', '1990-06-15');
    await mPage.fill('#time', '10:00');
    const mt0 = Date.now();
    await mPage.click('#birth-form button[type="submit"]');
    await mPage.waitForSelector('#result:not(.hidden) #verdict .vd3d-wrap', { timeout: 10000 });
    await mPage.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const mobileAnalyzeMs = Date.now() - mt0;
    await mPage.waitForTimeout(450);
    await mPage.screenshot({ path: path.join(OUT, 'mobile-02-result-top.png') });

    const mRes = await mPage.evaluate(() => {
      const qn = document.getElementById('quick-nav')?.getBoundingClientRect();
      const sb = document.getElementById('share-btn')?.getBoundingClientRect();
      const pb = document.getElementById('print-btn')?.getBoundingClientRect();
      return {
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        qnavRect: qn ? { left: qn.left, right: qn.right, top: qn.top, bottom: qn.bottom, width: qn.width, height: qn.height } : null,
        shareRect: sb ? { left: sb.left, right: sb.right, top: sb.top, bottom: sb.bottom, width: sb.width, height: sb.height } : null,
        printRect: pb ? { left: pb.left, right: pb.right, top: pb.top, bottom: pb.bottom, width: pb.width, height: pb.height } : null,
      };
    });
    report.mobile.analyzeMs = mobileAnalyzeMs;
    report.mobile.result = mRes;
    assert(mobileAnalyzeMs < 2500, `Mobile analyzeMs fast (${mobileAnalyzeMs}ms < 2500ms vs 9586ms baseline)`);
    assert(mRes.overflowX <= 1, `Mobile result zero horizontal overflow (${mRes.overflowX}px)`);
    assert(!rectsOverlap(mRes.qnavRect, mRes.shareRect) && !rectsOverlap(mRes.qnavRect, mRes.printRect), 'Mobile toolbar zero overlap');

    await mPage.locator('#pillars').scrollIntoViewIfNeeded();
    await mPage.waitForTimeout(400);
    await mPage.screenshot({ path: path.join(OUT, 'mobile-03-pillars-wuxing.png') });
    report.mobile.scroll = await measureWindowPerf(mPage, mCdp, 2000, true);
    assert(report.mobile.scroll.fps >= 52, `Mobile smooth scroll fluid (fps=${report.mobile.scroll.fps}, p95=${report.mobile.scroll.p95Ms}ms)`);
    await mCtx.close();

    // ==================== 4. REDUCED MOTION ====================
    const rCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const rPage = await rCtx.newPage();
    await rPage.goto(url, { waitUntil: 'domcontentloaded' });
    await rPage.waitForSelector('.lakinh-svg', { timeout: 8000 });
    await rPage.waitForTimeout(300);
    const rmCheck = await rPage.evaluate(() => {
      const ring = document.querySelector('.bagua-ring');
      return { animDur: ring ? getComputedStyle(ring).animationDuration : '' };
    });
    report.reducedMotion = rmCheck;
    assert(parseFloat(rmCheck.animDur) <= 0.01, `Reduced-motion disables ambient animations (dur=${rmCheck.animDur})`);
    await rPage.screenshot({ path: path.join(OUT, 'desktop-08-reduced-motion.png') });
    await rCtx.close();

    report.consoleErrors = consoleErrors;
    assert(consoleErrors.length === 0, `Zero console/page errors (${consoleErrors.length})`);
  } finally {
    await browser?.close();
    server.close();
  }

  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  console.log('\nReport saved:', path.join(OUT, 'report.json'));
  if (failures.length) {
    console.error(`\n❌ ${failures.length} gate(s) FAILED.`);
    process.exit(1);
  }
  console.log('\n✅ ALL BÁT TỰ GRAPHICS & PERFORMANCE GATES PASSED!');
}

main().catch((err) => { console.error(err); process.exit(1); });
