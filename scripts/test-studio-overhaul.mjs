// ============================================================================
//  scripts/test-studio-overhaul.mjs — E2E Verification Suite (/goal)
//  Verifies:
//    A. Han-Viet dictionary coverage (>= 98% core verses, zero ASCII leaks)
//       & Triple-Layer Citation renderer XSS safety
//    B. Whole-Page Imperial Studio (Desktop 1440x900 & Mobile 390x844):
//       - Sticky .studio-topbar, 2-col .entry-deck Bento Landing, Daily 3-layer Quote
//       - Analyzed 2-col .studio-workspace + Left Sticky Chapter Rail + 4-tile #bento-destiny
//       - Focus Mode chapter isolation toggle & Citation Compact toggle
//       - Triple-Layer Citations (.cite-tri with .cite-han + .cite-hv + .cite-vi) across
//         Reasoning Chains (ZERO "Tiểu Thông Bảo Giám"!), DITIANSUI, Qianli, CaiMenh,
//         Remedy, Chenggu, Sanshishu, Heluo, Guiguzi, Qiuqian
//    C. Real Admin Command Center (worker/admin.js + worker/admin-ui.js) on port 5345:
//       - Auth gate (401 without token), cookie + URL token hygiene strip
//       - ALL 5 tabs (overview, visitors, ai, ops, system)
//       - Interactive 30d SVG chart metric switcher, Visitor Dossier slide-over,
//         Chat Detail modal, Ctrl+K Command Palette, Toast notifications
//       - XSS Injection safety (<img src=x onerror="window.__xss=1"> in KV data)
//       - Mobile 390x844 Admin responsiveness, 0 console/page errors, 0 backdrop-filter
//  Hardware Mandate: RTX 4070 D3D11 ANGLE (NEVER swiftshader), zero orphan servers.
// ============================================================================

import fs from 'fs';
import path from 'path';
import http from 'http';
import { chromium } from 'playwright';
import { toHanViet, hanVietCoverage, HANVIET_DICT_SIZE } from '../src/ui/hanviet-dict.js';
import { DITIANSUI_FULL, QIANLI_CITATION, LIAOFAN_CITATION, REASONING_CITATIONS, renderCitationBox } from '../src/ui/classical-citations.js';
import { handleAdminRoute } from '../worker/admin.js';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const OUT_DIR = path.join(ROOT, 'output', 'studio-admin-2026-11-27');
fs.mkdirSync(OUT_DIR, { recursive: true });

const PORT_APP = 5344;
const PORT_ADMIN = 5345;
const ADMIN_TOKEN = 'studio-admin-token-2026';

const GPU_ARGS = [
  '--use-gl=angle',
  '--use-angle=d3d11',
  '--ignore-gpu-blocklist',
  '--enable-gpu-rasterization',
  '--enable-zero-copy',
  '--enable-accelerated-2d-canvas',
  '--force_high_performance_gpu',
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
};

const results = [];
function assert(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' — ' + detail : ''}`);
}

// ============================================================================
// PART A — Unit check Han-Viet dictionary & Citation XSS safety
// ============================================================================
async function runUnitChecks() {
  const files = ['src/engine/kb.js', 'src/engine/qianli.js', 'src/engine/remedy-fate.js', 'src/engine/chenggu.js', 'src/engine/sanshishu.js', 'src/engine/qiuqian.js', 'src/engine/heluo.js'];
  const combined = files.map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^\s*\/\/.*$/gm, '')).join('\n');
  const cov = hanVietCoverage(combined);
  assert('A1 Han-Viet coverage >= 98% across core engine classics', cov.ratio >= 0.98, `${cov.covered}/${cov.total} (${(cov.ratio * 100).toFixed(2)}%), dict=${HANVIET_DICT_SIZE}`);

  const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const all10 = stems.every((s) => DITIANSUI_FULL[s]?.han && DITIANSUI_FULL[s]?.hv && DITIANSUI_FULL[s]?.vi && DITIANSUI_FULL[s].vi.length > 90);
  assert('A2 DITIANSUI_FULL covers all 10 Heavenly Stems with full 3 layers', all10, '10/10 stems complete');

  const xssHtml = renderCitationBox({ han: '<script>alert(1)</script>甲木', hv: '<b>x</b>', vi: '<img src=x onerror=alert(1)>', source: '<svg/onload=1>' });
  assert('A3 renderCitationBox escapes all HTML/XSS tags', !/<script|<img|<svg/i.test(xssHtml) && xssHtml.includes('&lt;script&gt;') && xssHtml.includes('&lt;img'), 'escaped cleanly');

  const sampleHv = toHanViet('命由我作，福自己求。');
  assert('A4 toHanViet produces accented Vietnamese without stem-cap glitches', sampleHv === 'Mệnh do ngã tác, phúc tự kỷ cầu.', sampleHv);
}

// ============================================================================
// Static server for dist/ (port 5344)
// ============================================================================
function startAppServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, `http://127.0.0.1:${PORT_APP}`);
      // Stub telemetry/inbox endpoints cleanly so zero 404 console noise
      if (u.pathname.startsWith('/api/')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, msg: null }));
        return;
      }
      let rel = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname);
      let fp = path.join(DIST_DIR, rel);
      if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) fp = path.join(DIST_DIR, 'index.html');
      const ext = path.extname(fp).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(PORT_APP, '127.0.0.1', () => resolve(srv));
  });
}

// ============================================================================
// Mock Cloudflare KV + Economy DO wrapping REAL worker/admin.js (port 5345)
// ============================================================================
function createSeededAdminEnv() {
  const store = new Map();
  const now = Date.now();
  const day = (n) => new Date(now - n * 86400000).toISOString().slice(0, 10);

  // Seed realistic events including an XSS attack payload in user question & name!
  const xssPayload = '<img src=x onerror="window.__xss=1"> Nguyễn Văn A';
  const events = [
    { ts: now - 30_000, type: 'ai_chat', ip: '14.232.180.12', country: 'VN', city: 'Hanoi', ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0', data: { sid: 'sid-alpha-001', q: 'Mệnh Giáp Mộc sinh tháng Ngọ nên chọn nghề gì? <img src=x onerror="window.__xss=1">', response: 'Theo Cùng Thông Bảo Giám, Giáp Mộc sinh tháng Ngọ thuộc Hỏa vượng tiết khí, cần Quý Thủy điều hậu làm đầu và Canh Kim bổ trợ.', source: 'ai', durationMs: 2840, rounds: 1, neoScore: 94, neoChecked: 6, neoConflicts: [] } },
    { ts: now - 60_000, type: 'ai_question', ip: '14.232.180.12', country: 'VN', city: 'Hanoi', ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0', data: { sid: 'sid-alpha-001', q: 'Mệnh Giáp Mộc sinh tháng Ngọ nên chọn nghề gì?' } },
    { ts: now - 90_000, type: 'chart', ip: '14.232.180.12', country: 'VN', city: 'Hanoi', ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0', data: { sid: 'sid-alpha-001', name: xssPayload, dob: '1990-06-15', time: '10:00', gender: 'nam', score: 82, grade: 'Thượng Cát', fortune: 'Phú Quý Hanh Thông', patternQ: 'Thành Cách', strong: false, yong: '水' } },
    { ts: now - 120_000, type: 'visit', ip: '14.232.180.12', country: 'VN', city: 'Hanoi', ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0', data: { sid: 'sid-alpha-001', ref: 'google.com', loadMs: 640 } },
    { ts: now - 300_000, type: 'ai_chat', ip: '113.190.44.88', country: 'VN', city: 'Ho Chi Minh City', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5) Safari/604.1', data: { sid: 'sid-beta-002', q: 'Đại vận 35 tuổi có hợp khởi nghiệp không?', response: 'Đại vận Canh Tuất có Thiên Tài sinh Quan, nhưng cần chú ý Dụng Thần Thủy để cân bằng táo khí.', source: 'ai', durationMs: 4120, rounds: 2, neoScore: 76, neoChecked: 5, neoConflicts: [{ type: 'yong_mismatch', detail: 'nhắc hành phụ trước hành chính' }] } },
    { ts: now - 360_000, type: 'chart', ip: '113.190.44.88', country: 'VN', city: 'Ho Chi Minh City', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5) Safari/604.1', data: { sid: 'sid-beta-002', name: 'Trần Minh Anh', dob: '1994-11-08', time: '21:30', gender: 'nu', score: 74, grade: 'Trung Thượng', fortune: 'Hậu Vận Phát', patternQ: 'Bại Trung Hữu Thành', strong: true, yong: '木' } },
    { ts: now - 400_000, type: 'visit', ip: '113.190.44.88', country: 'VN', city: 'Ho Chi Minh City', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5) Safari/604.1', data: { sid: 'sid-beta-002', ref: 'facebook.com', loadMs: 920 } },
    { ts: now - 500_000, type: 'chart', ip: '171.244.19.5', country: 'VN', city: 'Da Nang', ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari/605.1', data: { sid: 'sid-alpha-001', name: 'Lê Hoàng Nam', dob: '1988-03-22', time: '06:15', gender: 'nam', score: 68, grade: 'Trung Bình', fortune: 'Bình Ổn', patternQ: 'Bình Cách', strong: true, yong: '火' } },
    { ts: now - 700_000, type: 'error', ip: '171.244.19.5', country: 'VN', city: 'Da Nang', ua: 'Mozilla/5.0', data: { msg: 'Upstream timeout 429 on fallback backend' } },
  ];

  store.set('events:log', JSON.stringify(events));
  store.set('cnt:visit', '412');
  store.set('cnt:chart', '286');
  store.set('cnt:ai_question', '164');
  store.set('cnt:ai_chat', '159');
  store.set('cnt:error', '3');
  store.set('cnt:all', '1024');
  store.set('cnt:free_calls', '142');
  store.set('cnt:free_ok', '138');
  store.set('cnt:free_err', '4');
  store.set('cnt:feedback', '48');
  store.set('cnt:feedback_good', '44');
  store.set('cnt:feedback_bad', '4');
  store.set('ai:enabled', '1');
  store.set('ai:free_enabled', '1');
  store.set('ai:config', JSON.stringify({
    mode: 'free',
    model: 'glm-5.2',
    zaiKey: 'zai-secret-key-9999',
    freePool: [
      { name: 'NVIDIA NIM', endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions', model: 'z-ai/glm4.7', apiKey: 'nvapi-mock-1234' },
      { name: 'Groq Fast', endpoint: 'https://api.groq.com/openai/v1/chat/completions', model: 'llama-3.3-70b', apiKey: 'gsk-mock-5678' },
    ],
  }));
  store.set('neo:baseline', JSON.stringify({ avg: 84, ts: now - 7 * 86400000 }));
  store.set('feedback:log', JSON.stringify([
    { ts: now - 180_000, ip: '14.232.180.12', rating: 'good', q: 'Mệnh Giáp Mộc chọn nghề gì?', comment: 'Giải thích có trích dẫn 3 tầng cực kỳ dễ hiểu!' },
    { ts: now - 600_000, ip: '113.190.44.88', rating: 'bad', q: 'Vận tình duyên năm nay', comment: 'Muốn phân tích kỹ hơn tháng 8 âm lịch' },
  ]));
  store.set('err:2026-11-27-1', JSON.stringify({ ts: new Date(now - 900_000).toISOString(), type: 'ai_stream', q: 'Xem đại vận', err: 'Stream aborted by timeout at 28s' }));
  store.set('mmo:reports', JSON.stringify([
    { id: 'rpt-101', ts: now - 420_000, by: 'MinhTriet', target: 'SpamBot99', reason: 'Quảng cáo rác sảnh trà', msg: 'Link spam trong phòng sảnh chính', done: false },
    { id: 'rpt-100', ts: now - 86400_000, by: 'ThuHa', target: 'User77', reason: 'Ngôn từ thiếu chuẩn mực', msg: 'Đã nhắc nhở', done: true, note: 'Đã cảnh cáo lần 1' },
  ]));
  store.set('vnote:14.232.180.12', JSON.stringify({ note: 'Khách VIP đã đặt lịch xem sâu', tags: ['vip', 'tu-van'], ts: now - 500_000 }));
  store.set('vprof:1990-06-15|10:00|nam', JSON.stringify({ name: xssPayload, dob: '1990-06-15', time: '10:00', gender: 'nam', ip: '14.232.180.12', score: 82, grade: 'Thượng Cát', yong: '水', lastTs: now - 90_000 }));
  store.set('block:185.220.101.44', '1');
  store.set('audit:log', JSON.stringify([
    { ts: now - 1200_000, action: 'ai_config', ip: '127.0.0.1', detail: { mode: 'free', model: 'glm-5.2' } },
    { ts: now - 3600_000, action: 'ip_block', ip: '127.0.0.1', detail: { ip: '185.220.101.44', block: true } },
  ]));

  for (let i = 0; i < 30; i++) {
    const base = 18 + Math.round(12 * Math.sin(i * 0.45)) + (i % 5) * 3;
    store.set('dayagg:' + day(i), JSON.stringify({
      visit: base * 2, chart: base, ai_question: Math.round(base * 0.6), ai_chat: Math.round(base * 0.58),
      free_calls: Math.round(base * 0.5), error: i % 9 === 0 ? 1 : 0, all: base * 4,
    }));
  }

  const econQueue = [
    { id: 'dv-901', master: 'Thầy Thanh Vân', text: 'Luận giải chi tiết Đại Vận Canh Thìn — Dụng Thần Thủy đắc lực, thích hợp mở rộng học thuật.' },
  ];

  const ADMIN_KV = {
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async put(k, v) { store.set(k, String(v)); },
    async delete(k) { store.delete(k); },
    async list({ prefix = '', limit = 1000 } = {}) {
      const keys = [...store.keys()].filter((k) => k.startsWith(prefix)).slice(0, limit).map((name) => ({ name }));
      return { keys, list_complete: true };
    },
  };

  const ECONOMY = {
    idFromName(name) { return name; },
    get() {
      return {
        async call(method, _who, payload) {
          if (method === 'stats') return { totalSupply: 184500, dailySink: 12400, activeShops: 14, avgReadingPrice: 350 };
          if (method === 'dv_review' && payload && payload.id) {
            const idx = econQueue.findIndex((x) => x.id === payload.id);
            if (idx >= 0) econQueue.splice(idx, 1);
            return { ok: true, reviewed: payload.id, fraud: !!payload.fraud };
          }
          return { queue: econQueue };
        },
      };
    },
  };

  return { ADMIN_TOKEN, ADMIN_PATH: 'admin', ADMIN_KV, ECONOMY };
}

function startAdminServer(env) {
  return new Promise((resolve) => {
    const srv = http.createServer(async (req, res) => {
      try {
        const u = new URL(req.url, `http://127.0.0.1:${PORT_ADMIN}`);
        const chunks = [];
        for await (const ch of req) chunks.push(ch);
        const body = chunks.length ? Buffer.concat(chunks) : undefined;
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (v != null) headers.set(k, Array.isArray(v) ? v.join(', ') : String(v));
        }
        const cfReq = new Request(u.toString(), {
          method: req.method,
          headers,
          body: ['GET', 'HEAD'].includes(req.method) ? undefined : body,
        });
        const cfRes = await handleAdminRoute(cfReq, env, u);
        if (!cfRes) { res.writeHead(404); res.end('Not found'); return; }
        const outHeaders = {};
        cfRes.headers.forEach((v, k) => { outHeaders[k] = v; });
        res.writeHead(cfRes.status, outHeaders);
        const buf = Buffer.from(await cfRes.arrayBuffer());
        res.end(buf);
      } catch (e) {
        res.writeHead(500); res.end(String(e && e.message || e));
      }
    });
    srv.listen(PORT_ADMIN, '127.0.0.1', () => resolve(srv));
  });
}

// ============================================================================
// MAIN TEST RUNNER
// ============================================================================
async function main() {
  await runUnitChecks();

  const appSrv = await startAppServer();
  const adminEnv = createSeededAdminEnv();
  const adminSrv = await startAdminServer(adminEnv);
  let browser;

  try {
    browser = await chromium.launch({ headless: true, args: GPU_ARGS });

    // ==================== PART B: WHOLE-PAGE IMPERIAL STUDIO (DESKTOP 1440x900) ====================
    const ctxD = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pageD = await ctxD.newPage();
    const errsD = [];
    pageD.on('pageerror', (e) => errsD.push('pageerror: ' + e.message));
    pageD.on('console', (m) => { if (m.type() === 'error') errsD.push('console.error: ' + m.text()); });

    await pageD.goto(`http://127.0.0.1:${PORT_APP}/`, { waitUntil: 'domcontentloaded' });
    await pageD.waitForSelector('#landing-live', { timeout: 10000 });
    await pageD.waitForTimeout(400);

    // Check 2-column Bento entry deck & Topbar & Landing 3-layer quote
    const landingMetrics = await pageD.evaluate(() => {
      const tb = document.getElementById('studio-topbar');
      const form = document.querySelector('.form-card');
      const land = document.getElementById('landing-live');
      const fr = form?.getBoundingClientRect();
      const lr = land?.getBoundingClientRect();
      const ldQuote = land?.querySelector('.cite-tri');
      const has3 = !!(ldQuote?.querySelector('.cite-han') && ldQuote?.querySelector('.cite-hv') && ldQuote?.querySelector('.cite-vi'));
      const mqText = land?.querySelector('.ld-marquee')?.textContent || '';
      const overflow = document.documentElement.scrollWidth - window.innerWidth;
      const bdCount = [...document.querySelectorAll('*')].filter((el) => {
        const bf = getComputedStyle(el).backdropFilter;
        return bf && bf !== 'none';
      }).length;
      return {
        topbarH: tb ? tb.getBoundingClientRect().height : 0,
        twoColLanding: !!(fr && lr && Math.abs(fr.top - lr.top) < 20 && lr.left > fr.left + 200),
        has3LayerDailyQuote: has3,
        marqueeBilingual: mqText.includes('Cùng Thông Bảo Giám') && mqText.includes('Tích Thiên Tủy'),
        overflow,
        backdropCount: bdCount,
      };
    });
    assert('B1 Desktop Sticky Topbar mounted cleanly', landingMetrics.topbarH >= 40 && landingMetrics.topbarH <= 72, `h=${landingMetrics.topbarH}px`);
    assert('B2 Desktop 2-Column Bento Entry Stage (Form + Thiên Thời side by side)', landingMetrics.twoColLanding);
    assert('B3 Landing Daily Quote has full 3 layers (Hán + Phiên âm + Dịch)', landingMetrics.has3LayerDailyQuote);
    assert('B4 Landing Classics Marquee is bilingual with Cùng Thông Bảo Giám', landingMetrics.marqueeBilingual);
    assert('B5 Landing Desktop zero horizontal overflow & zero backdrop-filter', landingMetrics.overflow <= 1 && landingMetrics.backdropCount === 0, `overflow=${landingMetrics.overflow}, bf=${landingMetrics.backdropCount}`);

    await pageD.screenshot({ path: path.join(OUT_DIR, '01-landing-desktop.png'), fullPage: false });

    // Submit sample chart via Landing CTA!
    await pageD.click('#landing-sample');
    await pageD.waitForSelector('#bento-destiny .bd-grid', { timeout: 10000 });
    await pageD.waitForSelector('#studio-rail .sr-item', { timeout: 10000 });
    await pageD.waitForTimeout(500);

    // Scroll to #bento-destiny for screenshot
    await pageD.locator('#bento-destiny').scrollIntoViewIfNeeded();
    await pageD.waitForTimeout(300);
    await pageD.screenshot({ path: path.join(OUT_DIR, '02-studio-bento-rail-desktop.png'), fullPage: false });

    const studioMetrics = await pageD.evaluate(() => {
      const rail = document.getElementById('studio-rail');
      const res = document.getElementById('result');
      const rr = rail?.getBoundingClientRect();
      const resR = res?.getBoundingClientRect();
      const tiles = document.querySelectorAll('#bento-destiny .bd-tile').length;
      const chapters = document.querySelectorAll('#studio-rail .sr-item').length;
      const rc = document.getElementById('reasoning-hero');
      const rcText = rc?.textContent || '';
      const rcCites = rc ? rc.querySelectorAll('.cite-tri').length : 0;
      const pillVisible = !document.getElementById('topbar-chart-pill')?.classList.contains('hidden');
      const overflow = document.documentElement.scrollWidth - window.innerWidth;
      return {
        railVisible: !!(rr && rr.width >= 200 && resR && resR.left > rr.right - 2),
        tiles,
        chapters,
        rcCites,
        noMistranslation: !rcText.includes('Tiểu Thông Bảo Giám') && !rcText.includes('THÁNG LỆNH LÀ CỐI'),
        hasCorrectBook: rcText.includes('Tử Bình Chân Thuyên') && rcText.includes('Tích Thiên Tủy'),
        pillVisible,
        overflow,
      };
    });
    assert('B6 Desktop 2-col Studio Workspace (Left Sticky Rail + Main Editorial)', studioMetrics.railVisible && studioMetrics.chapters >= 8, `chapters=${studioMetrics.chapters}`);
    assert('B7 Executive Bento Destiny Overview renders 4 tiles + Topbar pill', studioMetrics.tiles === 4 && studioMetrics.pillVisible, `tiles=${studioMetrics.tiles}`);
    assert('B8 Reasoning Chains have 5 triple-layer citations & ZERO old mistranslations', studioMetrics.rcCites === 5 && studioMetrics.noMistranslation && studioMetrics.hasCorrectBook, `rcCites=${studioMetrics.rcCites}`);
    assert('B9 Studio Workspace Desktop zero horizontal overflow', studioMetrics.overflow <= 1, `overflow=${studioMetrics.overflow}`);

    // Screenshot Reasoning Chains 3-layer citations
    await pageD.locator('#reasoning-hero').scrollIntoViewIfNeeded();
    await pageD.waitForTimeout(300);
    await pageD.screenshot({ path: path.join(OUT_DIR, '03-reasoning-citations-desktop.png'), fullPage: false });

    // Force-expand all groups & trigger lazy render on key classical citation cards so we verify ALL of them!
    const citationAudit = await pageD.evaluate(async () => {
      // Expand every h2.grp and invoke __lazyRender on target cards
      document.querySelectorAll('#result > h2.grp').forEach((g) => { g.classList.remove('collapsed'); g.setAttribute('aria-expanded', 'true'); });
      const ids = ['classic', 'qianli', 'remedy', 'remedy-fate', 'chenggu', 'sanshishu', 'heluo', 'guiguzi'];
      for (const id of ids) {
        const inner = document.getElementById(id);
        const card = inner?.closest('.card');
        if (card) {
          card.style.display = '';
          if (typeof card.__lazyRender === 'function') card.__lazyRender();
        }
      }
      // Also cast Qiuqian so #qiuqian renders!
      const qqBtn = document.getElementById('qq-cast-btn');
      if (qqBtn) qqBtn.click();
      await new Promise((r) => setTimeout(r, 200));

      const report = {};
      for (const id of [...ids, 'qiuqian']) {
        const el = document.getElementById(id);
        const cite = el?.querySelector('.cite-tri');
        const han = cite?.querySelector('.cite-han')?.textContent?.trim() || '';
        const hv = cite?.querySelector('.cite-hv')?.textContent?.trim() || '';
        const vi = cite?.querySelector('.cite-vi')?.textContent?.trim() || '';
        report[id] = { hasCite: !!cite, hanLen: han.length, hvLen: hv.length, viLen: vi.length };
      }
      return report;
    });
    const all9CitationsOk = Object.values(citationAudit).every((r) => r.hasCite && r.hanLen > 4 && r.hvLen > 4 && r.viLen > 8);
    assert('B10 All 9 classical cards render 3-layer citations (Hán + Phiên âm + Dịch)', all9CitationsOk, JSON.stringify(citationAudit));

    // Screenshot DITIANSUI (#classic) & Qianli (#qianli) & Heluo (#heluo)
    await pageD.locator('#classic').scrollIntoViewIfNeeded();
    await pageD.waitForTimeout(250);
    await pageD.screenshot({ path: path.join(OUT_DIR, '04-classic-ditiansui-3layer.png'), fullPage: false });

    await pageD.locator('#heluo').scrollIntoViewIfNeeded();
    await pageD.waitForTimeout(250);
    await pageD.screenshot({ path: path.join(OUT_DIR, '05-heluo-guiguzi-3layer.png'), fullPage: false });

    // Test Focus Mode ("Chỉ chương này") + Citation Compact Toggle!
    await pageD.evaluate(() => window.scrollTo(0, 0));
    await pageD.click('#studio-rail .sr-mode-btn[data-mode="focus"]');
    await pageD.waitForTimeout(250);
    const focusCheck = await pageD.evaluate(() => {
      const visibleGrps = [...document.querySelectorAll('#result > h2.grp')].filter((g) => g.style.display !== 'none').length;
      return { visibleGrps };
    });
    assert('B11 Studio Rail Focus Mode isolates exactly 1 active chapter', focusCheck.visibleGrps === 1, `visibleGrps=${focusCheck.visibleGrps}`);
    await pageD.screenshot({ path: path.join(OUT_DIR, '06-studio-focus-mode.png'), fullPage: false });
    // Restore full view
    await pageD.click('#studio-rail .sr-mode-btn[data-mode="all"]');
    await pageD.click('#cite-mode-btn');
    const compactOn = await pageD.evaluate(() => document.body.classList.contains('cite-compact'));
    await pageD.click('#cite-mode-btn');
    assert('B12 Topbar Citation Mode Toggle switches cite-compact cleanly', compactOn === true);
    assert('B13 Desktop Studio zero console/page errors', errsD.length === 0, errsD.join(' | '));
    await ctxD.close();

    // ==================== PART B-MOBILE: WHOLE-PAGE STUDIO MOBILE 390x844 ====================
    const ctxM = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const pageM = await ctxM.newPage();
    const errsM = [];
    pageM.on('pageerror', (e) => errsM.push('pageerror: ' + e.message));
    pageM.on('console', (m) => { if (m.type() === 'error') errsM.push('console.error: ' + m.text()); });

    await pageM.goto(`http://127.0.0.1:${PORT_APP}/`, { waitUntil: 'domcontentloaded' });
    await pageM.waitForSelector('#landing-live', { timeout: 10000 });
    await pageM.waitForTimeout(350);
    await pageM.screenshot({ path: path.join(OUT_DIR, '07-mobile-landing.png'), fullPage: false });
    await pageM.click('#landing-sample');
    await pageM.waitForSelector('#bento-destiny .bd-grid', { timeout: 10000 });
    await pageM.waitForTimeout(450);
    await pageM.locator('#bento-destiny').scrollIntoViewIfNeeded();
    await pageM.waitForTimeout(300);
    await pageM.screenshot({ path: path.join(OUT_DIR, '08-mobile-studio-bento.png'), fullPage: false });
    const mobCheck = await pageM.evaluate(() => {
      const overflow = document.documentElement.scrollWidth - window.innerWidth;
      const tbBtns = [...document.querySelectorAll('#studio-topbar .tb-btn')].filter((b) => getComputedStyle(b).display !== 'none');
      const maxRight = Math.max(0, ...tbBtns.map((b) => b.getBoundingClientRect().right));
      return { overflow, maxRight, vw: window.innerWidth };
    });
    assert('B14 Mobile 390x844 Studio zero horizontal overflow, zero topbar clip & zero errors', mobCheck.overflow <= 1 && mobCheck.maxRight <= mobCheck.vw + 1 && errsM.length === 0, JSON.stringify(mobCheck));
    await ctxM.close();

    // ==================== PART C: REAL ADMIN COMMAND CENTER (PORT 5345) ====================
    // C0: Verify 401 without token
    const unauthRes = await fetch(`http://127.0.0.1:${PORT_ADMIN}/admin`);
    assert('C0 Admin route returns 401 Unauthorized without token', unauthRes.status === 401, `status=${unauthRes.status}`);

    const ctxA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pageA = await ctxA.newPage();
    const errsA = [];
    pageA.on('pageerror', (e) => errsA.push('pageerror: ' + e.message));
    pageA.on('console', (m) => { if (m.type() === 'error') errsA.push('console.error: ' + m.text()); });

    await pageA.goto(`http://127.0.0.1:${PORT_ADMIN}/admin?token=${ADMIN_TOKEN}`, { waitUntil: 'domcontentloaded' });
    await pageA.waitForSelector('#kpi-grid .kpi', { timeout: 10000 });
    await pageA.waitForTimeout(450);

    const adminOverview = await pageA.evaluate(() => {
      const kpis = document.querySelectorAll('#kpi-grid .kpi').length;
      const svgChart = !!document.querySelector('#trend-chart svg path');
      const hourlyBars = document.querySelectorAll('#hourly-chart svg rect').length;
      const tokenStripped = !location.href.includes('token=');
      const xssTriggered = !!window.__xss;
      const bfCount = [...document.querySelectorAll('*')].filter((el) => {
        const bf = getComputedStyle(el).backdropFilter;
        return bf && bf !== 'none';
      }).length;
      const overflow = document.documentElement.scrollWidth - window.innerWidth;
      return { kpis, svgChart, hourlyBars, tokenStripped, xssTriggered, bfCount, overflow };
    });
    assert('C1 Admin Overview renders 8 KPIs + 30d SVG Chart + 24h Bars + Token URL stripped',
      adminOverview.kpis === 8 && adminOverview.svgChart && adminOverview.hourlyBars === 24 && adminOverview.tokenStripped,
      JSON.stringify(adminOverview));
    assert('C2 Admin zero backdrop-filter & zero horizontal overflow', adminOverview.bfCount === 0 && adminOverview.overflow <= 1, `bf=${adminOverview.bfCount}, overflow=${adminOverview.overflow}`);

    // Test interactive metric switcher on 30d chart
    await pageA.click('#trend-pills .seg-pill:nth-child(3)');
    await pageA.waitForTimeout(150);
    await pageA.screenshot({ path: path.join(OUT_DIR, '09-admin-overview.png'), fullPage: false });

    // TAB 2: Visitors & Live 3s + Chat Modal + Visitor Dossier Slide-over + XSS Check
    await pageA.click('.nav-item[data-tab="visitors"]');
    await pageA.waitForSelector('#tbl-events tbody tr', { timeout: 8000 });
    await pageA.waitForTimeout(300);
    await pageA.screenshot({ path: path.join(OUT_DIR, '10-admin-visitors.png'), fullPage: false });

    // Open Chat Inspector Modal by clicking first ai_chat row
    await pageA.click('#tbl-events tbody tr.click-row');
    await pageA.waitForSelector('#chat-modal.open', { timeout: 5000 });
    await pageA.waitForTimeout(200);
    const chatModalOk = await pageA.evaluate(() => {
      const txt = document.getElementById('chat-modal-body')?.textContent || '';
      return txt.includes('Cùng Thông Bảo Giám') && !window.__xss;
    });
    assert('C3 Admin Chat Inspector Modal renders escaped transcript safely (zero XSS)', chatModalOk);
    await pageA.click('#chat-modal [data-close]');

    // Open Visitor Dossier Drawer by clicking IP button
    await pageA.click('#tbl-events tbody .ip-btn');
    await pageA.waitForSelector('#visitor-modal.open .txt', { timeout: 5000 });
    await pageA.waitForTimeout(250);
    await pageA.screenshot({ path: path.join(OUT_DIR, '11-admin-visitor-drawer.png'), fullPage: false });
    const xssAfterDrawer = await pageA.evaluate(() => !!window.__xss);
    assert('C4 Admin Visitor Dossier Drawer escapes XSS payload in name/question', !xssAfterDrawer);
    await pageA.click('#visitor-modal [data-close]');

    // TAB 3: AI · Neo Accuracy · Feedback Flywheel · Error Log
    await pageA.click('.nav-item[data-tab="ai"]');
    await pageA.waitForSelector('#neo-box .pill', { timeout: 8000 });
    await pageA.waitForSelector('#err-log-box table', { timeout: 8000 });
    await pageA.waitForTimeout(300);
    const aiTabOk = await pageA.evaluate(() => {
      const neo = document.getElementById('neo-box')?.textContent || '';
      const fb = document.getElementById('fb-box')?.textContent || '';
      const err = document.getElementById('err-log-box')?.textContent || '';
      const pool = document.querySelectorAll('#pool-list .form-row').length;
      return { neoOk: neo.includes('Neo TB:'), fbOk: fb.includes('Hài lòng'), errOk: err.includes('Stream aborted'), pool };
    });
    assert('C5 Admin AI Tab unlocks Neo Accuracy + Feedback Flywheel + Error Log + Free Pool',
      aiTabOk.neoOk && aiTabOk.fbOk && aiTabOk.errOk && aiTabOk.pool === 2, JSON.stringify(aiTabOk));
    await pageA.screenshot({ path: path.join(OUT_DIR, '12-admin-ai-neo-feedback.png'), fullPage: false });

    // TAB 4: Huyền Quán MMO & Economy Ops
    await pageA.click('.nav-item[data-tab="ops"]');
    await pageA.waitForSelector('#mmo-box .card', { timeout: 8000 });
    await pageA.waitForSelector('#econ-box .pill', { timeout: 8000 });
    await pageA.waitForTimeout(300);
    const opsTabOk = await pageA.evaluate(() => {
      const mmo = document.getElementById('mmo-box')?.textContent || '';
      const econ = document.getElementById('econ-box')?.textContent || '';
      return { mmoOk: mmo.includes('SpamBot99'), econOk: econ.includes('184.500') || econ.includes('184,500') || econ.includes('Thầy Thanh Vân') };
    });
    assert('C6 Admin Ops Tab unlocks MMO Reports Queue + Economy DO & Master Review', opsTabOk.mmoOk && opsTabOk.econOk, JSON.stringify(opsTabOk));
    await pageA.screenshot({ path: path.join(OUT_DIR, '13-admin-ops-mmo-econ.png'), fullPage: false });

    // TAB 5: System · Security · Audit + Ctrl+K Command Palette + Toast
    await pageA.click('.nav-item[data-tab="system"]');
    await pageA.waitForSelector('#audit-box table', { timeout: 8000 });
    await pageA.waitForTimeout(250);
    await pageA.screenshot({ path: path.join(OUT_DIR, '14-admin-system-audit.png'), fullPage: false });

    // Trigger Ctrl+K Command Palette & Toast via Refresh
    await pageA.keyboard.press('Control+k');
    await pageA.waitForSelector('#cmd-modal.open .cmd-item', { timeout: 4000 });
    const cmdCount = await pageA.locator('#cmd-list .cmd-item').count();
    await pageA.keyboard.press('Escape');
    await pageA.click('#btn-refresh');
    await pageA.waitForSelector('#toast-stack .toast', { timeout: 4000 });
    assert('C7 Admin Ctrl+K Command Palette & Toast Stack work cleanly', cmdCount >= 6);
    assert('C8 Admin Desktop zero console/page errors & zero XSS', errsA.length === 0 && !(await pageA.evaluate(() => !!window.__xss)), errsA.join(' | '));
    await ctxA.close();

    // Admin Mobile 390x844
    const ctxAM = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const pageAM = await ctxAM.newPage();
    await pageAM.goto(`http://127.0.0.1:${PORT_ADMIN}/admin?token=${ADMIN_TOKEN}`, { waitUntil: 'domcontentloaded' });
    await pageAM.waitForSelector('#kpi-grid .kpi', { timeout: 10000 });
    await pageAM.waitForTimeout(350);
    const adminMobOverflow = await pageAM.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert('C9 Admin Mobile 390x844 zero horizontal overflow', adminMobOverflow <= 1, `overflow=${adminMobOverflow}`);
    await pageAM.screenshot({ path: path.join(OUT_DIR, '15-admin-mobile.png'), fullPage: false });
    await ctxAM.close();
  } finally {
    await browser?.close();
    appSrv.close();
    adminSrv.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed.`);
  if (failed.length) {
    console.error('FAILED CHECKS:', failed.map((f) => f.name).join(', '));
    process.exit(1);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
