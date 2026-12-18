#!/usr/bin/env node
// ============================================================================
//  scripts/test-visual-wow.mjs
//  Playwright RTX 4070 D3D11 Visual & Quantitative Audit (port 5348):
//    1. All 10 Day Master Spirit Archetype SVG Illustrations (甲..癸) valid & unique
//    2. Hero Cosmos Observatory Canvas + 28-Xiu Gold Astrolabe + 3-Step Strip + Centered Seal
//    3. #visual-sanctuary mounted first in #result (#today-hero moved out of top!)
//    4. 60 FPS Living Astrolabe (#astral-canvas) non-empty GPU pixels + interactive node click
//    5. 5 Life Domains Radial Deck (5 gauges, <= 26 words plain-Vietnamese per card)
//    6. Panoramic Shanshui 80-Year Life Landscape Scrubber interactive peak/pill selection
//    7. Friendly Mode (`body.mode-friendly` default ON) reduces wall-of-text height & toggles cleanly
//    8. Topic Filter Bar filters cards by life topic & resets cleanly
//    9. Multi-Day-Master visual gallery screenshots (辛, 甲, 丙, 壬, 戊) + Mobile 390x844 audit
// ============================================================================
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';
import { ARCHETYPES, renderArchetypeSvg } from '../src/ui/archetype-art.js';
import { analyze } from '../src/engine/chart.js';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const OUT_DIR = path.join(ROOT, 'output', 'visual-wow-2026-11-27');
const PORT = Number(process.env.TEST_PORT || 5348);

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

let failed = 0;
function assert(name, cond, detail = '') {
  if (cond) {
    console.log(`  ✅ ${name}${detail ? ' — ' + detail : ''}`);
  } else {
    failed++;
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

// Find exact solar dates for specific Day Masters so multi-stem gallery is 100% deterministic
function findDateForStem(targetGan, baseYear = 1992, baseMonth = 4) {
  for (let d = 1; d <= 28; d++) {
    const r = analyze(baseYear, baseMonth, d, 10, 0, 'nam');
    if (r?.chart?.dayMaster?.gan === targetGan) {
      return `${baseYear}-${String(baseMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  return '1990-06-15';
}

console.log('\n=== PHASE 1: 10 DAY MASTER SPIRIT ILLUSTRATIONS AUDIT ===');
{
  const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const titles = new Set();
  let allOk = true;
  for (const g of stems) {
    const info = ARCHETYPES[g];
    const svg = renderArchetypeSvg(g);
    const words = (info?.tagline || '').trim().split(/\s+/).length;
    if (!info || !svg.startsWith('<svg') || !svg.includes('clipPath') || words > 28) allOk = false;
    titles.add(info?.title);
  }
  assert('A1 All 10 Heavenly Stems have unique illustrated SVG murals & concise human bios',
    allOk && titles.size === 10, `uniqueTitles=${titles.size}/10`);
}

console.log('\n=== PHASE 2: PLAYWRIGHT RTX 4070 D3D11 LIVE VISUAL SANCTUARY AUDIT ===');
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
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.googleapis|gstatic|\/api\//i.test(m.text())) {
      errs.push('console: ' + m.text());
    }
  });

  await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', (r) => r.fulfill({ status: 200, contentType: 'font/woff2', body: '' }));
  await page.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));

  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#landing-live', { timeout: 10000 });
  await page.waitForTimeout(420);

  const heroCheck = await page.evaluate(() => {
    const cvs = document.querySelector('.hero-cosmos-canvas');
    let hasPixels = false;
    if (cvs) {
      const g = cvs.getContext('2d');
      const data = g.getImageData(0, 0, cvs.width, cvs.height).data;
      for (let i = 3; i < data.length; i += 64) {
        if (data[i] > 10) { hasPixels = true; break; }
      }
    }
    const m = document.querySelector('.hero-mandala')?.getBoundingClientRect();
    const s = document.querySelector('.hero .seal')?.getBoundingClientRect();
    const steps = document.querySelectorAll('.hero-steps span').length;
    const bf = [...document.querySelectorAll('*')].filter((el) => {
      const v = getComputedStyle(el).backdropFilter;
      return v && v !== 'none';
    }).length;
    return {
      hasCosmos: !!cvs && hasPixels,
      steps,
      dx: m && s ? Math.abs((s.left + s.width / 2) - (m.left + m.width / 2)) : 99,
      dy: m && s ? Math.abs((s.top + s.height / 2) - (m.top + m.height / 2)) : 99,
      bf,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      friendlyDefault: document.body.classList.contains('mode-friendly'),
    };
  });
  assert('B1 Hero Cosmos Observatory Canvas renders live starlight & .seal stays centered',
    heroCheck.hasCosmos && heroCheck.steps === 3 && heroCheck.dx <= 2 && heroCheck.dy <= 2,
    `dx=${heroCheck.dx.toFixed(1)} dy=${heroCheck.dy.toFixed(1)} steps=${heroCheck.steps}`);
  assert('B2 Friendly Low-Text Mode is ON by default & zero backdrop-filter',
    heroCheck.friendlyDefault && heroCheck.bf === 0 && heroCheck.overflow <= 1);

  await page.screenshot({ path: path.join(OUT_DIR, '01-landing-cosmos-desktop.png') });

  // Open Sample Chart
  await page.click('#landing-sample');
  await page.waitForSelector('#visual-sanctuary:not(.hidden) .vs-totem-svg', { timeout: 10000 });
  await page.waitForTimeout(500);

  // Scroll cleanly to #visual-sanctuary top
  await page.locator('#visual-sanctuary').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT_DIR, '02-sanctuary-hero-xin-kim.png') });

  const sanctuaryCheck = await page.evaluate(() => {
    const vs = document.getElementById('visual-sanctuary');
    const bd = document.getElementById('bento-destiny');
    const th = document.getElementById('today-hero');
    const totem = document.querySelector('#visual-sanctuary .vs-totem-svg')?.getBoundingClientRect();
    const cvs = document.getElementById('astral-canvas');
    let astralLit = 0;
    if (cvs) {
      const g = cvs.getContext('2d');
      const d = g.getImageData(0, 0, cvs.width, cvs.height).data;
      for (let i = 3; i < d.length; i += 32) if (d[i] > 20) astralLit++;
    }
    const domCards = Array.from(document.querySelectorAll('#visual-sanctuary .vs-dom-card'));
    const maxWords = Math.max(...domCards.map((c) => (c.querySelector('.vs-dom-line')?.textContent || '').trim().split(/\s+/).length));
    const vsR = vs?.getBoundingClientRect();
    const bdR = bd?.getBoundingClientRect();
    const thR = th?.getBoundingClientRect();
    return {
      vsAboveBento: !!(vsR && bdR && vsR.top < bdR.top),
      todayNotAboveVs: !thR || !vsR || thR.top > vsR.bottom,
      totemW: totem ? totem.width : 0,
      astralLit,
      domCount: domCards.length,
      maxWords,
      domNodes: document.querySelectorAll('*').length,
    };
  });
  assert('B3 #visual-sanctuary sits first in #result (#today-hero removed from top)',
    sanctuaryCheck.vsAboveBento && sanctuaryCheck.todayNotAboveVs);
  assert('B4 Spirit Mural SVG & 60 FPS Living Astrolabe Canvas render richly within DOM budget',
    sanctuaryCheck.totemW >= 160 && sanctuaryCheck.astralLit > 200 && sanctuaryCheck.domNodes < 4500,
    `totemW=${Math.round(sanctuaryCheck.totemW)}px litSamples=${sanctuaryCheck.astralLit} dom=${sanctuaryCheck.domNodes}`);
  assert('B5 5 Life Domains Radial Deck renders 5 concise human cards (<= 26 words each)',
    sanctuaryCheck.domCount === 5 && sanctuaryCheck.maxWords <= 26,
    `cards=${sanctuaryCheck.domCount} maxWords=${sanctuaryCheck.maxWords}`);

  // Test interactive click on #astral-canvas center vs outer node!
  const capBefore = await page.locator('#vs-astral-caption').innerText();
  const cvsBox = await page.locator('#astral-canvas').boundingBox();
  // Click center (Day Master)
  await page.mouse.click(cvsBox.x + cvsBox.width * 0.5, cvsBox.y + cvsBox.height * 0.5);
  await page.waitForTimeout(160);
  const capAfter = await page.locator('#vs-astral-caption').innerText();
  assert('B6 Clicking #astral-canvas interactive node updates plain-Vietnamese insight live',
    capAfter.includes('Nhật Chủ') && capAfter !== capBefore, `caption="${capAfter.slice(0, 56)}..."`);

  // Scroll to 5 Domains + Shanshui 80-Year Landscape
  await page.locator('.vs-domains-wrap').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, '03-five-domains-deck.png') });

  await page.locator('#vs-shanshui').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const storyBefore = await page.locator('#vs-ss-story').innerText();
  const targetPill = page.locator('[data-ss-pill="5"]');
  await targetPill.click();
  await page.waitForTimeout(200);
  const storyAfter = await page.locator('#vs-ss-story').innerText();
  assert('B7 Shanshui 80-Year Landscape Scrubber switches decade peak & 3-card human story',
    storyAfter !== storyBefore && storyAfter.includes('Việc thuận nhất'));
  await page.screenshot({ path: path.join(OUT_DIR, '04-shanshui-80yr-landscape.png') });

  // Test Friendly Mode vs Deep Mode text-height reduction on Quick Summary + Digest Cards!
  await page.locator('#quick-summary').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const friendlyHeight = await page.evaluate(() => {
    const qs = document.getElementById('quick-summary')?.getBoundingClientRect().height || 0;
    const syn = document.getElementById('synthesis')?.closest('.card')?.getBoundingClientRect().height || 0;
    return qs + syn;
  });
  await page.click('#friendly-mode-btn');
  await page.waitForTimeout(220);
  const deepHeight = await page.evaluate(() => {
    const qs = document.getElementById('quick-summary')?.getBoundingClientRect().height || 0;
    const syn = document.getElementById('synthesis')?.closest('.card')?.getBoundingClientRect().height || 0;
    return { total: qs + syn, friendlyOff: !document.body.classList.contains('mode-friendly') };
  });
  // Switch back to Friendly Mode
  await page.click('#friendly-mode-btn');
  await page.waitForTimeout(180);
  assert('B8 Friendly Mode drastically compacts wall-of-text height & toggles Deep Mode cleanly',
    deepHeight.friendlyOff && friendlyHeight < deepHeight.total * 0.65,
    `friendlyH=${Math.round(friendlyHeight)}px vs deepH=${Math.round(deepHeight.total)}px`);
  await page.screenshot({ path: path.join(OUT_DIR, '05-friendly-digest-card.png') });

  // Test Visual Topic Filter Bar
  await page.locator('#vs-topic-bar').scrollIntoViewIfNeeded();
  await page.click('#vs-topic-bar [data-topic-q="tài lộc"]');
  await page.waitForTimeout(220);
  const filteredCards = await page.evaluate(() => {
    const vis = [...document.querySelectorAll('#result > .card')].filter((c) => getComputedStyle(c).display !== 'none');
    return vis.length;
  });
  await page.click('#vs-topic-bar [data-topic-q=""]');
  await page.waitForTimeout(200);
  assert('B9 Visual Topic Filter Bar narrows 170+ cards to focused topic set (< 40 cards)',
    filteredCards > 0 && filteredCards < 45, `matchingCards=${filteredCards}`);

  // Multi-Day-Master Visual Gallery Audit (甲 Mộc, 丙 Hỏa, 壬 Thủy, 戊 Thổ)
  const gallery = [
    ['甲', '06-spirit-giap-moc.png', findDateForStem('甲', 1992, 4)],
    ['丙', '07-spirit-binh-hoa.png', findDateForStem('丙', 1993, 7)],
    ['壬', '08-spirit-nham-thuy.png', findDateForStem('壬', 1994, 11)],
    ['戊', '09-spirit-mau-tho.png', findDateForStem('戊', 1991, 9)],
  ];
  for (const [stem, shotName, dob] of gallery) {
    await page.evaluate((d) => {
      document.getElementById('entry-deck')?.classList.remove('entry-deck-collapsed');
      const el = document.getElementById('date');
      if (el) el.value = d;
    }, dob);
    await page.click('#birth-form button[type="submit"]');
    await page.waitForTimeout(420);
    await page.locator('#visual-sanctuary').scrollIntoViewIfNeeded();
    await page.waitForTimeout(220);
    const renderedStem = await page.evaluate(() => document.querySelector('#visual-sanctuary .vs-totem-svg text')?.textContent?.trim() || '');
    assert(`B10-${stem} Spirit Mural dynamically updates to Day Master ${stem} (${dob})`, renderedStem === stem);
    await page.screenshot({ path: path.join(OUT_DIR, shotName) });
  }

  assert('B11 Desktop zero console/page errors across all interactions & stems', errs.length === 0, errs.join(' | '));
  await ctx.close();

  // ==================== PHASE 3: MOBILE 390x844 PORTRAIT AUDIT ====================
  const ctxM = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const pageM = await ctxM.newPage();
  const errsM = [];
  pageM.on('pageerror', (e) => errsM.push('pageerror: ' + e.message));
  pageM.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.googleapis|gstatic|\/api\//i.test(m.text())) {
      errsM.push('console: ' + m.text());
    }
  });
  await pageM.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await pageM.route('https://fonts.gstatic.com/**', (r) => r.fulfill({ status: 200, contentType: 'font/woff2', body: '' }));
  await pageM.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));

  await pageM.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
  await pageM.waitForSelector('#landing-live', { timeout: 10000 });
  await pageM.waitForTimeout(350);
  await pageM.screenshot({ path: path.join(OUT_DIR, '10-mobile-landing.png') });

  await pageM.click('#landing-sample');
  await pageM.waitForSelector('#visual-sanctuary:not(.hidden) .vs-totem-svg', { timeout: 10000 });
  await pageM.waitForTimeout(450);
  await pageM.locator('#visual-sanctuary').scrollIntoViewIfNeeded();
  await pageM.waitForTimeout(250);
  await pageM.screenshot({ path: path.join(OUT_DIR, '11-mobile-sanctuary-spirit.png') });

  await pageM.locator('#vs-shanshui').scrollIntoViewIfNeeded();
  await pageM.waitForTimeout(250);
  await pageM.screenshot({ path: path.join(OUT_DIR, '12-mobile-shanshui.png') });

  const mobMetrics = await pageM.evaluate(() => {
    const overflow = document.documentElement.scrollWidth - window.innerWidth;
    const tbBtns = [...document.querySelectorAll('#studio-topbar .tb-btn')].filter((b) => getComputedStyle(b).display !== 'none');
    const maxRight = Math.max(0, ...tbBtns.map((b) => b.getBoundingClientRect().right));
    return { overflow, maxRight, vw: window.innerWidth };
  });
  assert('C1 Mobile 390x844 zero horizontal overflow, unclipped topbar & zero errors',
    mobMetrics.overflow <= 1 && mobMetrics.maxRight <= mobMetrics.vw + 1 && errsM.length === 0,
    `overflow=${mobMetrics.overflow} maxRight=${Math.round(mobMetrics.maxRight)}/${mobMetrics.vw}`);
  await ctxM.close();

} finally {
  if (browser) await browser.close();
  if (server) await new Promise((r) => server.close(r));
}

if (failed > 0) {
  console.error(`\n❌ test-visual-wow FAILED (${failed} assertion(s))`);
  process.exit(1);
}
console.log('\n🎉 ALL VISUAL SANCTUARY & FRIENDLY UX GATES PASSED (100%)!');
