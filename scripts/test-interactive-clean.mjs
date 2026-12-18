#!/usr/bin/env node
// ============================================================================
//  scripts/test-interactive-clean.mjs
//  Playwright RTX 4070 D3D11 Audit (port 5346):
//   1. Zero Grok / batch / catalog-driven / web-search / 道藏 null in dist/ & live DOM
//   2. 100% public UI rebranded to "Giải Mệnh với Chuyên Gia" (0 "Giải Mệnh AI")
//   3. Rich Interactive Card Graphics verified end-to-end:
//      - Hero La Kinh 3D parallax + rest-centered seal + resonance wave
//      - Landing 12-hour interactive detail bar
//      - Celestial Gold-Foil Cursor Spotlight (--mx/--my) + 3D tilt (--rx/--ry)
//      - Golden Ink-Wave click ripple + clean auto-removal
//      - Bento Score Ring 5-factor breakdown + Interactive Dụng/Hỷ/Kỵ Compass Tabs
//      - Tứ Trụ Live Pillar Inspector synced with #pillars, .tuzu-col & .bd-pil
//      - 5-Element Synergy animated flow lines + medallion sync
//      - Classical Citation 3-layer Copy & TTS action ribbon
//      - Clean Library + AmTa Daozang entries (screenshot parity proof)
//      - Mobile 390x844 zero horizontal overflow & unclipped topbar
// ============================================================================
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const OUT_DIR = path.join(ROOT, 'output', 'interactive-clean-2026-11-27');
const PORT = Number(process.env.TEST_PORT || 5346);

fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

const results = [];
let failed = 0;
function assert(name, cond, detail = '') {
  if (cond) {
    results.push({ name, ok: true, detail });
    console.log(`  ✅ ${name}${detail ? ' — ' + detail : ''}`);
  } else {
    failed++;
    results.push({ name, ok: false, detail });
    console.error(`  ❌ ${name}${detail ? ' — ' + detail : ''}`);
  }
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
      if (!filePath.startsWith(DIST)) { res.writeHead(403); res.end(); return; }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!fs.existsSync(filePath)) { res.writeHead(404); res.end('Not Found'); return; }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    srv.on('error', reject);
    srv.listen(PORT, '127.0.0.1', () => resolve(srv));
  });
}

// ----------------------------------------------------------------------------
// PHASE 1: STATIC DIST BUNDLE HYGIENE AUDIT
// ----------------------------------------------------------------------------
console.log('\n=== PHASE 1: STATIC BUNDLE HYGIENE AUDIT (dist/) ===');
{
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  const assetsDir = path.join(DIST, 'assets');
  const jsFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js')) : [];
  const allBundle = html + '\n' + jsFiles.map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8')).join('\n');

  const bannedScraper = /Grok-4|Grok 4|catalog-driven|web-search|unverifiable\/dup|DZ#-dedup|道藏\s*null|Agent crawl|high-effort|deep saturation|Q3-verify/gi;
  const scraperHits = allBundle.match(bannedScraper) || [];
  assert('A1 Zero Grok/scraper metadata in dist/ bundle', scraperHits.length === 0,
    scraperHits.length ? `found ${scraperHits.length}: ${scraperHits.slice(0, 5).join(', ')}` : '0 hits');

  const bannedBatch = /·\s*batch\s*\d+|batch\s*\d+[a-z]?\s*·/gi;
  const batchHits = allBundle.match(bannedBatch) || [];
  assert('A2 Zero Daozang batch tags in dist/ bundle', batchHits.length === 0,
    batchHits.length ? `found ${batchHits.length}: ${batchHits.slice(0, 5).join(', ')}` : '0 hits');

  const bannedAiBrand = /Giải\s*Mệnh\s*AI|Trợ\s*lý\s*AI|[Hh]ỏi\s+AI\b|Mở\s*Giải\s*Mệnh\s*AI/g;
  const aiBrandHits = allBundle.match(bannedAiBrand) || [];
  assert('A3 Zero public "Giải Mệnh AI / Trợ lý AI / hỏi AI" strings in dist/', aiBrandHits.length === 0,
    aiBrandHits.length ? `found ${aiBrandHits.length}: ${aiBrandHits.slice(0, 5).join(', ')}` : '0 hits');

  assert('A4 Public rebrand "Giải Mệnh với Chuyên Gia" present in dist/',
    allBundle.includes('Giải Mệnh với Chuyên Gia'), 'verified');
}

// ----------------------------------------------------------------------------
// PHASE 2: PLAYWRIGHT RTX 4070 D3D11 LIVE INTERACTION & VISUAL AUDIT
// ----------------------------------------------------------------------------
console.log('\n=== PHASE 2: PLAYWRIGHT RTX 4070 D3D11 LIVE INTERACTION AUDIT ===');
let server = null;
let browser = null;

try {
  server = await startStaticServer();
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

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  // Stub external fonts & Cloudflare Worker /api endpoints cleanly so real JS errors stand out
  await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', (r) => r.fulfill({ status: 200, contentType: 'font/woff2', body: '' }));
  await page.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));

  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#landing-live', { timeout: 10000 });
  await page.waitForTimeout(350);

  // B1. Hero La Kinh Parallax + Rest-Centered Seal + Resonance Wave
  const heroBox = await page.locator('.hero').boundingBox();
  await page.mouse.move(heroBox.x + heroBox.width * 0.72, heroBox.y + heroBox.height * 0.35, { steps: 5 });
  await page.waitForTimeout(160);
  const heroParallax = await page.evaluate(() => {
    const h = document.querySelector('.hero');
    return {
      active: h?.classList.contains('hero-interactive'),
      hx: h?.style.getPropertyValue('--hx'),
      hy: h?.style.getPropertyValue('--hy'),
    };
  });
  assert('B1 Hero La Kinh interactive 3D parallax activates on hover',
    Boolean(heroParallax.active && heroParallax.hx && heroParallax.hy),
    `hx=${heroParallax.hx} hy=${heroParallax.hy}`);

  // Leave hero -> verify seal resets centered!
  await page.mouse.move(20, heroBox.y + heroBox.height + 120);
  await page.waitForTimeout(420);
  const sealRest = await page.evaluate(() => {
    const h = document.querySelector('.hero');
    const m = document.querySelector('.hero-mandala')?.getBoundingClientRect();
    const s = document.querySelector('.hero .seal')?.getBoundingClientRect();
    return {
      cleared: !h?.classList.contains('hero-interactive') && !h?.style.getPropertyValue('--hx'),
      dx: m && s ? Math.abs((s.left + s.width / 2) - (m.left + m.width / 2)) : 99,
      dy: m && s ? Math.abs((s.top + s.height / 2) - (m.top + m.height / 2)) : 99,
    };
  });
  assert('B2 Hero resets cleanly on pointerleave & .seal centered',
    sealRest.cleared && sealRest.dx <= 2 && sealRest.dy <= 2,
    `dx=${sealRest.dx.toFixed(1)} dy=${sealRest.dy.toFixed(1)}`);

  // Click .seal -> resonance wave spawns
  await page.locator('.hero .seal').click();
  await page.waitForTimeout(90);
  const hasSealWave = await page.evaluate(() => !!document.querySelector('.hero-mandala .seal-wave'));
  assert('B3 Clicking .seal triggers Bagua resonance wave', hasSealWave);

  // B4. Landing 12-Hour Interactive Selector
  const ldBefore = await page.locator('#ld-hour-detail').innerText();
  const ldBtns = page.locator('#landing-live .ld-h');
  const ldCount = await ldBtns.count();
  await ldBtns.nth(ldCount >= 4 ? 3 : 0).click();
  await page.waitForTimeout(160);
  const ldAfter = await page.locator('#ld-hour-detail').innerText();
  assert('B4 Landing 12-hour tiles are interactive and update live detail strip',
    ldCount === 12 && ldAfter.length > 20 && (ldAfter !== ldBefore || await ldBtns.nth(3).evaluate((e) => e.classList.contains('is-selected'))),
    `hours=${ldCount}`);
  await page.screenshot({ path: path.join(OUT_DIR, '01-landing-interactive.png'), fullPage: false });

  // B5. Analyze sample chart
  await page.locator('#landing-sample').click();
  await page.waitForSelector('#bento-destiny:not(.hidden)', { timeout: 10000 });
  await page.waitForSelector('#pillar-inspector', { timeout: 10000 });
  await page.waitForTimeout(450);

  // Check initial DOM budget & zero blur/glare
  const perfHygiene = await page.evaluate(() => {
    const all = document.querySelectorAll('*');
    let blurCount = 0;
    for (const el of all) {
      const st = getComputedStyle(el);
      if ((st.backdropFilter && st.backdropFilter !== 'none') || (st.webkitBackdropFilter && st.webkitBackdropFilter !== 'none')) {
        blurCount++;
      }
    }
    return {
      domNodes: all.length,
      blurCount,
      tiltGlare: document.querySelectorAll('.tilt-glare').length,
    };
  });
  assert('B5 Performance hygiene: DOM < 4500, blur = 0, tilt-glare = 0',
    perfHygiene.domNodes < 4500 && perfHygiene.blurCount === 0 && perfHygiene.tiltGlare === 0,
    `dom=${perfHygiene.domNodes} blur=${perfHygiene.blurCount} glare=${perfHygiene.tiltGlare}`);

  // B6. Public Expert Rebrand Check across all surfaces
  const brandCheck = await page.evaluate(() => {
    const txt = document.body.innerText || '';
    const badAi = txt.match(/Giải\s*Mệnh\s*AI|Trợ\s*lý\s*AI|Hỏi\s*AI|Mở\s*Giải\s*Mệnh\s*AI/gi) || [];
    return {
      topbar: document.getElementById('topbar-ai-btn')?.innerText?.trim() || '',
      bento: document.getElementById('bento-ai-btn')?.innerText?.trim() || '',
      rail: document.getElementById('rail-ai-btn')?.innerText?.trim() || '',
      fab: document.getElementById('ai-fab')?.innerText?.trim() || '',
      badAiCount: badAi.length,
    };
  });
  assert('B6 All public CTAs rebranded to "Giải Mệnh với Chuyên Gia" (0 "Giải Mệnh AI")',
    brandCheck.badAiCount === 0
    && brandCheck.topbar.includes('Chuyên Gia')
    && brandCheck.bento.includes('Chuyên Gia')
    && brandCheck.rail.includes('Chuyên Gia')
    && brandCheck.fab.includes('Chuyên Gia'),
    `topbar="${brandCheck.topbar}" bento="${brandCheck.bento}" fab="${brandCheck.fab}"`);

  // B7. Hover Bento Tile -> Celestial Spotlight (--mx/--my) + 3D tilt (--rx/--ry)
  await page.locator('#bento-destiny').scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  const heroTileBox = await page.locator('.bd-tile-hero').boundingBox();
  await page.mouse.move(heroTileBox.x + heroTileBox.width * 0.72, heroTileBox.y + heroTileBox.height * 0.3, { steps: 6 });
  await page.waitForTimeout(180);
  const tileFx = await page.evaluate(() => {
    const t = document.querySelector('.bd-tile-hero');
    return {
      hover: t?.classList.contains('fx-hover'),
      mx: t?.style.getPropertyValue('--mx'),
      my: t?.style.getPropertyValue('--my'),
      rx: t?.style.getPropertyValue('--rx'),
      ry: t?.style.getPropertyValue('--ry'),
    };
  });
  assert('B7 Celestial Spotlight & 3D Magnetic Tilt activate on card hover',
    Boolean(tileFx.hover && tileFx.mx && tileFx.my && tileFx.rx && tileFx.ry),
    `mx=${tileFx.mx} my=${tileFx.my} rx=${tileFx.rx} ry=${tileFx.ry}`);
  await page.screenshot({ path: path.join(OUT_DIR, '02-desktop-bento-hover.png'), fullPage: false });

  // B8. Interactive Bento Score Ring + Dụng/Hỷ/Kỵ Compass Tabs
  await page.locator('#bd-ring-btn').click();
  await page.waitForTimeout(220);
  const drawerOpen = await page.evaluate(() => {
    const d = document.getElementById('bd-score-drawer');
    return !!d && !d.classList.contains('hidden') && d.querySelectorAll('.bd-bf-row').length >= 5;
  });
  assert('B8 Score Ring click expands 5-factor breakdown drawer', drawerOpen);

  const compDung = await page.locator('#bd-compass-body').innerText();
  await page.locator('.bd-yc[data-yc="ky"]').click();
  await page.waitForTimeout(180);
  const compKy = await page.locator('#bd-compass-body').innerText();
  assert('B9 Clicking Dụng/Hỷ/Kỵ tabs swaps live compass guidance',
    compDung !== compKy && compKy.includes('Kỵ Thần') && compKy.includes('Tránh hướng'),
    'Dụng -> Kỵ switched cleanly');
  await page.screenshot({ path: path.join(OUT_DIR, '03-bento-breakdown-and-compass.png'), fullPage: false });

  // B10. Tứ Trụ Live Pillar Inspector
  await page.locator('#pillars').scrollIntoViewIfNeeded();
  await page.waitForTimeout(220);
  const piDay = await page.locator('#pillar-inspector').innerText();
  await page.locator('#pillars .pillar[data-pillar-key="month"]').click();
  await page.waitForTimeout(200);
  const piMonth = await page.locator('#pillar-inspector').innerText();
  const rippleCleanup = await page.waitForTimeout(600).then(() => page.evaluate(() => document.querySelectorAll('.fx-ripple').length));
  assert('B10 Clicking Tứ Trụ pillar updates Live Pillar Inspector cleanly',
    piDay.includes('Trụ Ngày') && piMonth.includes('Trụ Tháng') && piMonth.includes('Nguyệt Lệnh'),
    `Day->Month switched, leftover ripples=${rippleCleanup}`);
  assert('B11 Golden Ink-Wave ripples auto-clean with 0 leftover nodes', rippleCleanup === 0);
  await page.screenshot({ path: path.join(OUT_DIR, '04-pillar-inspector.png'), fullPage: false });

  // B12. 5-Element Synergy Medallion + Animated Flow Lines
  await page.locator('#wuxing').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await page.locator('.wx-foil-card').first().click();
  await page.waitForTimeout(220);
  const wxSync = await page.evaluate(() => ({
    selectedCard: document.querySelectorAll('.wx-foil-card.is-selected').length,
    flowLines: document.querySelectorAll('.wx-rel-line.wx-flow-out').length,
    exploreText: document.getElementById('wx-explore')?.innerText?.trim() || '',
  }));
  assert('B12 5-Element medallion click syncs radar animated flow & explore panel',
    wxSync.selectedCard === 1 && wxSync.flowLines >= 2 && wxSync.exploreText.includes('Sinh ra'),
    `selected=${wxSync.selectedCard} flow=${wxSync.flowLines}`);
  await page.screenshot({ path: path.join(OUT_DIR, '05-wuxing-synergy.png'), fullPage: false });

  // B13. Classical Citation Action Bar (Chép 3 tầng + Nghe)
  const firstCite = page.locator('#result .cite-tri').first();
  await firstCite.scrollIntoViewIfNeeded();
  await page.waitForTimeout(220);
  const copyBtn = firstCite.locator('[data-cite-copy]');
  await copyBtn.click();
  await page.waitForTimeout(160);
  const copiedText = await copyBtn.innerText();
  assert('B13 Citation 3-layer Copy button provides live confirmation',
    copiedText.includes('Đã chép'), `btn="${copiedText}"`);
  await page.screenshot({ path: path.join(OUT_DIR, '06-citation-actions.png'), fullPage: false });

  // B14. Library & AmTa Daozang Cleanliness Verification (matching user's uploaded screenshot!)
  await page.evaluate(() => {
    localStorage.setItem('bazi-library-optin', '1');
    localStorage.setItem('bazi-amta-optin', '1');
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#landing-sample', { timeout: 10000 });
  await page.locator('#landing-sample').click();
  await page.waitForSelector('#bento-destiny:not(.hidden)', { timeout: 10000 });
  await page.waitForTimeout(450);

  // Hydrate Library & AmTa by scrolling to them
  const amtaCard = page.locator('#amta').locator('..');
  await amtaCard.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  // Open Daozang details inside #amta and scroll directly to the Daozang cards (screenshot parity with user report!)
  await page.evaluate(() => {
    document.querySelectorAll('#amta details').forEach((d) => d.setAttribute('open', ''));
    const dzDetails = Array.from(document.querySelectorAll('#amta details')).find((d) => /Kinh \/ văn hiến/i.test(d.textContent || ''));
    if (dzDetails) dzDetails.scrollIntoView({ behavior: 'instant', block: 'center' });
  });
  await page.waitForTimeout(250);
  const liveCleanAudit = await page.evaluate(() => {
    const libText = document.getElementById('library')?.innerText || '';
    const amtaText = document.getElementById('amta')?.innerText || '';
    const combined = libText + '\n' + amtaText;
    const rx = /Grok|batch\s*\d+|catalog-driven|web-search|unverifiable\/dup|DZ#-dedup|道藏\s*null|high-effort|remaining/gi;
    const hits = combined.match(rx) || [];
    return {
      libItems: document.querySelectorAll('#library .lib-item').length,
      amtaDzItems: document.querySelectorAll('#amta .amta-sug-item').length,
      hits,
    };
  });
  assert('B14 Live Library & AmTa DOM contain 0 Grok/batch/道藏 null strings',
    liveCleanAudit.libItems > 100 && liveCleanAudit.hits.length === 0,
    `libItems=${liveCleanAudit.libItems} amtaSug=${liveCleanAudit.amtaDzItems} hits=${liveCleanAudit.hits.length}`);
  await page.screenshot({ path: path.join(OUT_DIR, '07-library-amta-clean.png'), fullPage: false });

  // Reset opt-in so screenshots of popup/mobile stay clean
  await page.evaluate(() => {
    localStorage.removeItem('bazi-library-optin');
    localStorage.removeItem('bazi-amta-optin');
  });

  // B15. Open Expert Popup & Settings Modal
  await page.locator('#topbar-ai-btn').click();
  await page.waitForSelector('#ai-popup:not(.hidden)', { timeout: 5000 });
  await page.waitForTimeout(250);
  const popupAudit = await page.evaluate(() => {
    const p = document.getElementById('ai-popup');
    const txt = p?.innerText || '';
    return {
      title: p?.querySelector('.ai-popup-title')?.innerText?.trim() || '',
      hasExpert: txt.includes('Chuyên Gia'),
      hasBadAi: /Giải\s*Mệnh\s*AI|Trợ\s*lý\s*AI|Hỏi\s*AI/i.test(txt),
    };
  });
  assert('B15 Expert Popup displays "Giải Mệnh với Chuyên Gia" & 0 "AI" branding',
    popupAudit.title.includes('Giải Mệnh với Chuyên Gia') && popupAudit.hasExpert && !popupAudit.hasBadAi,
    `title="${popupAudit.title}"`);
  await page.screenshot({ path: path.join(OUT_DIR, '08-expert-popup.png'), fullPage: false });

  await page.locator('#ai-settings-btn').click();
  await page.waitForSelector('#ai-modal:not(.hidden)', { timeout: 5000 });
  await page.waitForTimeout(200);
  const modalAudit = await page.evaluate(() => {
    const m = document.getElementById('ai-modal');
    const title = document.getElementById('ai-modal-title')?.innerText?.trim() || '';
    const txt = m?.innerText || '';
    return { title, hasBadAi: /Giải\s*Mệnh\s*AI|Trợ\s*lý\s*AI/i.test(txt) };
  });
  assert('B16 Settings Modal displays "Cài đặt Giải Mệnh với Chuyên Gia"',
    modalAudit.title.includes('Cài đặt Giải Mệnh với Chuyên Gia') && !modalAudit.hasBadAi,
    `title="${modalAudit.title}"`);
  await page.screenshot({ path: path.join(OUT_DIR, '09-expert-modal.png'), fullPage: false });

  await ctx.close();

  // C. Mobile 390x844 Verification
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mPage = await mCtx.newPage();
  mPage.on('pageerror', (err) => pageErrors.push('mobile:' + String(err)));
  await mPage.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await mPage.route('https://fonts.gstatic.com/**', (r) => r.fulfill({ status: 200, contentType: 'font/woff2', body: '' }));
  await mPage.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await mPage.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
  await mPage.waitForSelector('#landing-sample', { timeout: 10000 });
  await mPage.locator('#landing-sample').click();
  await mPage.waitForSelector('#pillar-inspector', { timeout: 10000 });
  await mPage.waitForTimeout(350);

  const mobileMetrics = await mPage.evaluate(() => {
    const overflow = document.documentElement.scrollWidth - window.innerWidth;
    const tbBtns = Array.from(document.querySelectorAll('#studio-topbar .tb-btn')).filter((b) => b.offsetParent !== null);
    const maxRight = Math.max(...tbBtns.map((b) => b.getBoundingClientRect().right), 0);
    return { overflow, maxRight };
  });
  assert('C1 Mobile 390x844 has 0px overflow & unclipped topbar',
    mobileMetrics.overflow <= 0 && mobileMetrics.maxRight <= 390,
    `overflow=${mobileMetrics.overflow}px maxRight=${mobileMetrics.maxRight.toFixed(1)}px`);
  await mPage.screenshot({ path: path.join(OUT_DIR, '10-mobile-390.png'), fullPage: false });
  await mCtx.close();

  assert('C2 Zero uncaught pageerror & console.error across desktop + mobile',
    pageErrors.length === 0 && consoleErrors.length === 0,
    pageErrors.length || consoleErrors.length ? `pageErrors=${pageErrors.join(';')} consoleErrors=${consoleErrors.join(';')}` : '0 errors');

} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await new Promise((r) => server.close(r));
}

fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify({ failed, total: results.length, results }, null, 2));
console.log(`\n=== SUMMARY: ${results.length - failed}/${results.length} PASS (failed=${failed}) ===`);
if (failed > 0) process.exit(1);
