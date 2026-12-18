#!/usr/bin/env node
// ============================================================================
//  PLAYWRIGHT RTX 4070 D3D11 AUDIT — AI Giải Mệnh UI/UX (Desktop & Mobile)
//  Serves production dist/ on 127.0.0.1:5343 with clean API stubs,
//  verifies unit formatting/XSS, onboarding, context strip, Markdown,
//  expandable drawer, 14-topic drawer, settings modal, 5-theme WCAG contrast,
//  clear-restore, Escape close, and 390px mobile bottom-sheet.
// ============================================================================
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import {
  formatAiMarkdown, renderChartContextHtml, renderWelcomeCardHtml,
  renderErrorCardHtml, renderThinkingHtml, getMasterCrestSvg,
} from '../src/ui/ai-chat-ui.js';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'output', 'ai-giai-menh-ux-2026-11-27');
const PORT = 5343;
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (urlPath === '/api/ai-config') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ hasKey: true, mode: 'free' }));
        return;
      }
      if (urlPath === '/zai/api/paas/v4/chat/completions') {
        const replyMd = [
          '## Tổng quan vận năm nay cho lá số Tân Kim',
          '',
          'Dựa trên Tứ Trụ **15/06/1990 (Nam)**, Nhật Chủ **Tân Kim** sinh tháng Ngọ (Hỏa vượng), cần **Dụng Thần Thủy** điều hậu và **Hỷ Thần Kim** trợ thân.',
          '',
          '> «Tân Kim sinh tháng Ngọ, trước lấy Nhâm Thủy làm thanh mát, phối Kỷ Thổ hoặc Kim tỷ trợ để giữ căn khí.»',
          '',
          '### Điểm sáng tài lộc & sự nghiệp',
          '- **Tài vận:** Nên ưu tiên dòng tiền ổn định, tránh đòn bẩy nóng trong các tháng Hỏa vượng (tháng 5–6 âm lịch).',
          '- **Quý nhân:** Thuận hợp cộng tác với người mệnh **Thủy / Kim**, làm việc ở môi trường mát mẻ, minh bạch dữ liệu.',
          '',
          '### 3 bước hành động thực tế',
          '1. Chốt kế hoạch tài chính theo quý, giữ quỹ dự phòng ít nhất `20%`.',
          '2. Tận dụng hướng **Bắc** hoặc **Tây** khi bố trí bàn làm việc.',
          '3. Giữ nhịp nghỉ ngơi điều độ, bổ sung nước và giảm đồ cay nóng.',
        ].join('\n');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          id: 'mock-bazi-ux',
          choices: [{ index: 0, message: { role: 'assistant', content: replyMd }, finish_reason: 'stop' }],
        }));
        return;
      }
      if (urlPath.startsWith('/api/')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }
      let rel = decodeURIComponent(urlPath.replace(/^\/bat-tu-dung-than/, '') || '/');
      if (rel === '/' || rel === '') rel = '/index.html';
      const filePath = path.join(DIST, rel.replace(/^\/+/, ''));
      if (!filePath.startsWith(DIST) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        // Sparse-checkout worktrees omit unrelated root public/ PWA files; serve clean minimal stubs
        if (rel === '/favicon.ico' || /\/icon-\d+\.png$/i.test(rel)) { res.writeHead(204); res.end(); return; }
        if (rel === '/manifest.json' || rel === '/manifest.webmanifest') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{}'); return; }
        if (rel === '/sw.js') { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(''); return; }
        console.warn('[404]', rel);
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

function runUnitChecks() {
  // 1. XSS escaping + rich Markdown blocks
  const md = formatAiMarkdown(
    '## Tổng quan <script>alert(1)</script>\n\n'
    + 'Đoạn có **in đậm**, *nghiêng* và `mã`.\n\n'
    + '> Cổ pháp trích dẫn\n\n'
    + '- Mục một\n- Mục hai\n\n'
    + '1. Bước 1\n2. Bước 2\n\n'
    + '---\n### Kết luận'
  );
  assert.ok(!md.includes('<script>'), 'XSS script tag must be escaped');
  assert.ok(md.includes('&lt;script&gt;'), 'Escaped script tag preserved');
  assert.ok(md.includes('<h4 class="md-h md-h2">'), 'H2 rendered');
  assert.ok(md.includes('<h5 class="md-h md-h3">'), 'H3 rendered');
  assert.ok(md.includes('<blockquote class="md-quote">'), 'Blockquote rendered');
  assert.ok(md.includes('<ul class="md-list">'), 'Unordered list rendered');
  assert.ok(md.includes('<ol class="md-olist">'), 'Ordered list rendered');
  assert.ok(md.includes('<hr class="md-hr">'), 'Horizontal rule rendered');
  assert.ok(md.includes('<strong>in đậm</strong>'), 'Bold rendered');

  // 2. Context strip empty vs active
  const emptyCtx = renderChartContextHtml(null);
  assert.ok(emptyCtx.includes('data-ai-action="sample"'), 'Empty context has sample CTA');
  const activeCtx = renderChartContextHtml({
    chart: { input: { day: 15, month: 6, year: 1990, gender: 'Nam' }, day: { gan: '辛', wx: '金' } },
    yong: { primary: '水' },
    synthesis: { score: 64 },
  }, { GAN: { '辛': { vi: 'Tân', wx: '金' } }, WX_VI: { '金': 'Kim', '水': 'Thủy' } });
  assert.ok(activeCtx.includes('15/06/1990') && activeCtx.includes('Tân Kim') && activeCtx.includes('Thủy') && activeCtx.includes('64/100'));

  // 3. Welcome, thinking, crest, error card
  assert.ok(getMasterCrestSvg(false).includes('>解<') && getMasterCrestSvg(true).includes('>改<'));
  assert.ok(renderThinkingHtml('Đang tra…').includes('ai-dots'));
  assert.ok(renderWelcomeCardHtml({ brand: { vi: 'Giải Mệnh', zh: '解命', greet: 'Chào' }, hasChart: false }).includes('ai-starter-grid'));
  assert.ok(renderErrorCardHtml({ message: 'Mạng lỗi', lastQuestion: 'Vận năm nay?' }).includes('data-ai-retry="Vận năm nay?"'));
  console.log('✓ Unit checks on src/ui/ai-chat-ui.js passed');
}

function lum(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const la = lum(a), lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

let server = null;
let browser = null;

try {
  runUnitChecks();
  assert.ok(fs.existsSync(path.join(DIST, 'index.html')), 'dist/index.html missing — run npm run build first');
  server = await startServer();

  // Mandatory RTX 4070 D3D11 ANGLE GPU backend (no swiftshader)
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

  const errors = [];
  const baseUrl = `http://127.0.0.1:${PORT}/`;

  // ==================== DESKTOP 1440×900 ====================
  const ctxDesk = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctxDesk.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });

  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#ai-fab', { state: 'visible', timeout: 10000 });

  // 1. Open popup before entering birth chart
  await page.click('#ai-fab');
  await page.waitForSelector('#ai-popup:not(.hidden)', { timeout: 5000 });
  await page.waitForTimeout(260);

  const deskNoChart = await page.evaluate(() => {
    const pop = document.getElementById('ai-popup');
    const starters = pop.querySelectorAll('.ai-starter-btn').length;
    const hasSampleCta = !!pop.querySelector('[data-ai-action="sample"]');
    const hasCrest = !!pop.querySelector('#ai-head-crest svg');
    const bdCount = [...pop.querySelectorAll('*'), pop].filter((el) => {
      const bf = getComputedStyle(el).backdropFilter;
      return bf && bf !== 'none';
    }).length;
    const overflow = pop.scrollWidth > pop.clientWidth + 1;
    const suggestCollapsed = document.getElementById('chat-suggest').classList.contains('is-collapsed');
    const welcomeText = pop.querySelector('.ai-welcome')?.innerText || '';
    const askBoxW = pop.querySelector('.ask-box').getBoundingClientRect().width;
    const popW = pop.getBoundingClientRect().width;
    return { starters, hasSampleCta, hasCrest, bdCount, overflow, suggestCollapsed, welcomeText, askBoxW, popW };
  });
  assert.equal(deskNoChart.starters, 4, 'Expected 4 starter cards');
  assert.equal(deskNoChart.hasSampleCta, true, 'Expected 1-click sample CTA');
  assert.equal(deskNoChart.hasCrest, true, 'Expected master SVG crest');
  assert.equal(deskNoChart.bdCount, 0, 'Expected zero backdrop-filter inside AI popup');
  assert.equal(deskNoChart.overflow, false, 'Zero horizontal overflow inside popup');
  assert.equal(deskNoChart.suggestCollapsed, true, '14-topic drawer collapsed by default');
  assert.ok(!deskNoChart.welcomeText.includes('\uFFFD'), 'No broken surrogate replacement char in welcome text');
  assert.ok(deskNoChart.askBoxW >= deskNoChart.popW - 36, `Composer ask-box should span full popup width (${Math.round(deskNoChart.askBoxW)}/${Math.round(deskNoChart.popW)})`);
  await page.screenshot({ path: path.join(OUT, 'ai-01-desktop-welcome-nochart.png') });
  console.log('✓ Gate 1: Desktop welcome (no chart) PASS');

  // 2. Click 1-click Sample Chart CTA inside AI popup
  await page.click('#ai-chart-ctx [data-ai-action="sample"]');
  await page.waitForSelector('#ai-chart-ctx .ai-ctx-active', { timeout: 15000 });
  await page.waitForTimeout(300);

  const ctxText = await page.locator('#ai-chart-ctx').innerText();
  assert.ok(ctxText.includes('15/06/1990'), `Chart context should show sample date, got: ${ctxText}`);
  assert.ok(ctxText.includes('Dụng'), `Chart context should show Dụng Thần, got: ${ctxText}`);
  assert.ok(!ctxText.includes('[object Object]'), `Chart context must not render [object Object]: ${ctxText}`);
  assert.ok(/Nhật Chủ:\s*\S+/.test(ctxText), `Chart context should render real Nhật Chủ name: ${ctxText}`);
  const styleRowHeight = await page.locator('.ai-style-bar').evaluate((el) => el.getBoundingClientRect().height);
  assert.ok(styleRowHeight <= 48, `Style bar should stay single-row on compact desktop (<=48px), got ${styleRowHeight}px`);
  await page.screenshot({ path: path.join(OUT, 'ai-02-desktop-with-chart.png') });
  console.log('✓ Gate 2: 1-click sample chart + context strip + single-row style bar PASS');

  // 3. Click first starter card → ask question → verify Markdown + actions + follow-ups
  await page.click('.ai-starter-btn >> nth=0');
  await page.waitForSelector('.msg-assistant .msg-actions', { timeout: 15000 });
  await page.waitForTimeout(300);

  const convState = await page.evaluate(() => {
    const userMsgs = document.querySelectorAll('#chat-log .msg-user').length;
    const aiMsgs = document.querySelectorAll('#chat-log .msg-assistant').length;
    const lastBody = document.querySelector('#chat-log .msg-assistant:last-of-type .msg-text');
    const actionBtns = document.querySelectorAll('#chat-log .msg-assistant:last-of-type .msg-action-btn').length;
    const followups = document.querySelectorAll('#chat-log .msg-assistant:last-of-type .followup-chip').length;
    const exportDisabled = document.getElementById('ai-chat-export').disabled;
    const hasRichHtml = !!lastBody && (lastBody.querySelectorAll('p,h4,h5,ul,ol,strong').length > 0);
    const hasWelcome = !!document.querySelector('#chat-log .ai-welcome');
    return { userMsgs, aiMsgs, actionBtns, followups, exportDisabled, hasRichHtml, hasWelcome };
  });
  assert.ok(convState.userMsgs >= 1 && convState.aiMsgs >= 1, 'Expected user & assistant messages');
  assert.ok(convState.actionBtns >= 3, 'Expected message actions (copy, feedback, optional TTS)');
  assert.ok(convState.followups >= 1, 'Expected follow-up suggestion chips');
  assert.equal(convState.exportDisabled, false, 'Export button should be enabled after chat');
  assert.equal(convState.hasRichHtml, true, 'Assistant message should contain formatted HTML');
  assert.equal(convState.hasWelcome, false, 'Welcome card should clear once conversation begins');

  // Open 14-topic quick drawer via 💡 Gợi ý toggle
  await page.click('#ai-suggest-toggle');
  await page.waitForTimeout(180);
  const suggestOpenCount = await page.locator('#chat-suggest:not(.is-collapsed) .suggest-chip').count();
  assert.equal(suggestOpenCount, 14, 'Expected all 14 quick-topic chips visible when toggled open');
  await page.screenshot({ path: path.join(OUT, 'ai-03-desktop-conversation-drawer.png') });
  await page.click('#ai-suggest-close');
  await page.waitForTimeout(150);
  console.log('✓ Gate 3: Conversation, Markdown, actions, follow-ups & 14-topic drawer PASS');

  // 4. Expanded Reading Mode on Desktop
  const compactWidth = await page.locator('#ai-popup').evaluate((el) => el.getBoundingClientRect().width);
  await page.click('#ai-popup-expand');
  await page.waitForTimeout(300);
  const expandedState = await page.evaluate(() => {
    const pop = document.getElementById('ai-popup');
    const bd = document.getElementById('ai-popup-backdrop');
    return {
      isExpanded: pop.classList.contains('is-expanded'),
      width: Math.round(pop.getBoundingClientRect().width),
      backdropVisible: !bd.classList.contains('hidden'),
      overflow: pop.scrollWidth > pop.clientWidth + 1,
    };
  });
  assert.equal(expandedState.isExpanded, true, 'Popup should enter expanded mode');
  assert.ok(expandedState.width >= 640 && expandedState.width > compactWidth + 150, `Expected wide reading mode >=640px, got ${expandedState.width}`);
  assert.equal(expandedState.backdropVisible, true, 'Backdrop visible in expanded mode');
  assert.equal(expandedState.overflow, false, 'No horizontal overflow in expanded mode');
  await page.screenshot({ path: path.join(OUT, 'ai-04-desktop-expanded.png') });

  // Collapse back
  await page.click('#ai-popup-expand');
  await page.waitForTimeout(260);
  console.log(`✓ Gate 4: Expanded Reading Mode (${Math.round(compactWidth)}px → ${expandedState.width}px) PASS`);

  // 5. Settings Modal (#ai-modal)
  await page.click('#ai-settings-btn');
  await page.waitForSelector('#ai-modal:not(.hidden)', { timeout: 5000 });
  await page.waitForTimeout(200);
  const modalState = await page.evaluate(() => ({
    hasSwitch: !!document.querySelector('#ai-modal .ai-switch #cfg-enabled'),
    hasAdvancedDetails: !!document.getElementById('ai-cfg-advanced'),
    hasPreset: !!document.getElementById('cfg-preset'),
    hasTest: !!document.getElementById('cfg-test'),
  }));
  assert.equal(modalState.hasSwitch, true);
  assert.equal(modalState.hasAdvancedDetails, true);
  assert.equal(modalState.hasPreset, true);
  assert.equal(modalState.hasTest, true);
  await page.screenshot({ path: path.join(OUT, 'ai-05-desktop-settings-modal.png') });
  await page.click('#cfg-cancel');
  await page.waitForSelector('#ai-modal.hidden', { state: 'attached', timeout: 5000 });
  console.log('✓ Gate 5: Settings modal toggle switch & collapsible advanced fields PASS');

  // 6. Style switch + Clear chat restores Welcome + 5-Theme Contrast Check + Escape closes popup
  await page.click('#ai-style .seg-btn[data-style="can-bang"]');
  const activeStyle = await page.locator('#ai-style .seg-btn.active').getAttribute('data-style');
  assert.equal(activeStyle, 'can-bang');

  await page.click('#ai-chat-clear');
  await page.waitForTimeout(180);
  const welcomeRestored = await page.locator('#chat-log .ai-welcome').count();
  assert.equal(welcomeRestored, 1, 'Clear chat should restore welcome card instead of blank screen');

  // Verify 5 Dụng Thần theme contrast ratios in AI popup
  const themeContrasts = await page.evaluate(() => {
    const parseRgb = (str) => (str.match(/\d+/g) || [0, 0, 0]).slice(0, 3).map(Number);
    const themes = ['木', '火', '土', '金', '水'];
    const orig = document.body.className;
    const out = {};
    for (const t of themes) {
      document.body.className = `theme-${t}`;
      const cs = getComputedStyle(document.body);
      const probe = document.createElement('div');
      probe.style.cssText = 'position:fixed;left:-9999px;color:var(--silk);background:var(--surface-1);border-color:var(--btn-ink);outline-color:var(--gold)';
      document.body.appendChild(probe);
      const pcs = getComputedStyle(probe);
      out[t] = {
        silk: parseRgb(pcs.color),
        surf1: parseRgb(pcs.backgroundColor),
        btnInk: parseRgb(pcs.borderTopColor),
        gold: parseRgb(pcs.outlineColor),
      };
      probe.remove();
    }
    document.body.className = orig;
    return out;
  });
  for (const [t, c] of Object.entries(themeContrasts)) {
    const textRatio = contrast(c.silk, c.surf1);
    const btnRatio = contrast(c.btnInk, c.gold);
    assert.ok(textRatio >= 7.0, `Theme ${t} body text contrast ${textRatio.toFixed(2)} < 7.0`);
    assert.ok(btnRatio >= 7.0, `Theme ${t} send button contrast ${btnRatio.toFixed(2)} < 7.0`);
  }
  console.log('✓ Gate 6: Clear-restore + 5-Theme WCAG AAA contrast (>= 7.0:1) PASS');

  // Capture NTCM vermilion state visual check (switch theme-火 + low-mode preview class check)
  await page.evaluate(() => {
    const pop = document.getElementById('ai-popup');
    pop.classList.add('ai-popup-low');
    const w = pop.querySelector('.ai-welcome');
    if (w) w.classList.add('is-low');
  });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, 'ai-06-desktop-ntcm-style.png') });
  await page.evaluate(() => {
    const pop = document.getElementById('ai-popup');
    pop.classList.remove('ai-popup-low');
    const w = pop.querySelector('.ai-welcome');
    if (w) w.classList.remove('is-low');
  });

  // Escape key closes popup
  await page.keyboard.press('Escape');
  await page.waitForSelector('#ai-popup.hidden', { state: 'attached', timeout: 3000 });
  const fabBack = await page.locator('#ai-fab').isVisible();
  assert.equal(fabBack, true, 'Escape should close popup and restore FAB');
  console.log('✓ Gate 7: Escape key closes popup cleanly PASS');
  await ctxDesk.close();

  // ==================== MOBILE 390×844 ====================
  const ctxMob = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const mpage = await ctxMob.newPage();
  mpage.on('pageerror', (e) => errors.push('mobile pageerror: ' + e.message));
  mpage.on('console', (m) => { if (m.type() === 'error') errors.push('mobile console.error: ' + m.text()); });

  await mpage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await mpage.waitForSelector('#ai-fab', { state: 'visible', timeout: 10000 });
  await mpage.click('#ai-fab');
  await mpage.waitForSelector('#ai-popup:not(.hidden)', { timeout: 5000 });
  await mpage.waitForTimeout(260);

  const mobWelcome = await mpage.evaluate(() => {
    const pop = document.getElementById('ai-popup');
    const handle = pop.querySelector('.ai-sheet-handle');
    const expBtn = document.getElementById('ai-popup-expand');
    const sendBtn = document.getElementById('ask-btn');
    const starter = pop.querySelector('.ai-starter-btn');
    const q = document.getElementById('question');
    return {
      docOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      popOverflow: pop.scrollWidth > pop.clientWidth + 1,
      handleVisible: getComputedStyle(handle).display !== 'none',
      expandHidden: getComputedStyle(expBtn).display === 'none',
      sendH: Math.round(sendBtn.getBoundingClientRect().height),
      starterH: Math.round(starter.getBoundingClientRect().height),
      inputFontPx: parseFloat(getComputedStyle(q).fontSize),
    };
  });
  assert.equal(mobWelcome.docOverflow, false, 'Mobile 0 horizontal doc overflow');
  assert.equal(mobWelcome.popOverflow, false, 'Mobile 0 horizontal popup overflow');
  assert.equal(mobWelcome.handleVisible, true, 'Mobile sheet handle visible');
  assert.equal(mobWelcome.expandHidden, true, 'Desktop expand button hidden on mobile');
  assert.ok(mobWelcome.sendH >= 40, `Mobile send button height ${mobWelcome.sendH}px < 40px`);
  assert.ok(mobWelcome.starterH >= 44, `Mobile starter card height ${mobWelcome.starterH}px < 44px`);
  assert.ok(mobWelcome.inputFontPx >= 16, `Mobile textarea font ${mobWelcome.inputFontPx}px < 16px (iOS auto-zoom risk)`);
  await mpage.screenshot({ path: path.join(OUT, 'ai-07-mobile-welcome.png') });

  // Run sample & ask question on mobile
  await mpage.click('#ai-chart-ctx [data-ai-action="sample"]');
  await mpage.waitForSelector('#ai-chart-ctx .ai-ctx-active', { timeout: 15000 });
  await mpage.click('.ai-starter-btn >> nth=0');
  await mpage.waitForSelector('.msg-assistant .msg-actions', { timeout: 15000 });
  await mpage.waitForTimeout(300);

  const mobChatOverflow = await mpage.evaluate(() => {
    const pop = document.getElementById('ai-popup');
    return pop.scrollWidth > pop.clientWidth + 1;
  });
  assert.equal(mobChatOverflow, false, 'Mobile active chat 0 horizontal overflow');
  await mpage.screenshot({ path: path.join(OUT, 'ai-08-mobile-chat.png') });
  console.log('✓ Gate 8: Mobile 390×844 welcome + active chat + touch targets PASS');
  await ctxMob.close();

  assert.equal(errors.length, 0, `Unexpected browser errors:\n${errors.join('\n')}`);
  console.log('\n✅ ALL AI GIẢI MỆNH UI/UX GATES PASSED (0 errors)');
} finally {
  await browser?.close();
  if (server) await new Promise((r) => server.close(r));
}
