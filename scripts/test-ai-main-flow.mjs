#!/usr/bin/env node
// ============================================================================
//  WP5 — TEST LUỒNG CHÍNH AI TRANG CHỦ (trình duyệt thật, Playwright)
//  Phủ 3 lỗi động đã xác nhận (C2: repro-a/repro-b, log-a/log-b) + 2 việc UI:
//    H3 — đổi lá số giữa stream: stream lá A phải bị abort khi run() reset chat,
//         không nhiễm Q/A lá A vào localStorage/history/neo-check của lá B.
//    H8 — onStatus ghi đè chữ đã stream giữa các đoạn reasoning → once-flag.
//    L4 — bấm ⏹ Dừng giữa stream: phải có ai_chat source=error userStopped=true.
//    U1 — meta.errorReport.sent=true → dòng «✔ Lỗi đã được ghi nhận»; sent=false → không.
//    U2 — badge neo chip chứa dòng engine «Engine chấm: <level> · Dụng <tên Việt>».
//  Harness theo scripts/test-ai-chat-ux.mjs (build dist, server tĩnh, stub /zai SSE).
//  Env: WP5_FORCE_BUILD=1 → npm run build trước khi chạy (dist có thể bị builder
//       khác xoá giữa chừng — script build lại nếu thiếu, và serve từ SNAPSHOT
//       ngoài worktree để server không chết khi dist bị xoá giữa run).
//  Chạy: cwd = root worktree →  node scripts/test-ai-main-flow.mjs
// ============================================================================
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const WT = process.cwd();
const req = createRequire(path.join(WT, 'package.json'));
const { chromium } = req('playwright');
const OUT = process.env.WP5_OUT || 'C:/Users/User/.zcode/tmp-aierr/wp5';
const SNAP = path.join(os.tmpdir(), 'wp5-dist-snap'); // ngoài worktree — an toàn trước dist-wipe
fs.mkdirSync(OUT, { recursive: true });

// ---- build dist nếu thiếu / bị ép build (builder khác có thể xoá dist giữa chừng)
const distIndex = path.join(WT, 'dist', 'index.html');
const tBuild0 = Date.now();
if (process.env.WP5_FORCE_BUILD === '1' || !fs.existsSync(distIndex)) {
  const r = spawnSync('npm', ['run', 'build'], { cwd: WT, stdio: 'inherit', shell: true });
  if (r.status !== 0) throw new Error('npm run build failed (exit ' + r.status + ')');
}
if (!fs.existsSync(distIndex)) throw new Error('dist/index.html missing — run npm run build first');
// Builder khác có thể `npm run build` XOÁ dist GIỮA lúc mình copy → snapshot retry,
// chỉ chịu khi snapshot có index.html + assets thật.
let snapOk = false, snapErr = null;
for (let att = 0; att < 5 && !snapOk; att++) {
  try {
    fs.rmSync(SNAP, { recursive: true, force: true });
    fs.cpSync(path.join(WT, 'dist'), SNAP, { recursive: true });
    if (fs.existsSync(path.join(SNAP, 'index.html')) && fs.existsSync(path.join(SNAP, 'assets'))) snapOk = true;
    else throw new Error('snapshot incomplete (index/assets missing)');
  } catch (e) { snapErr = e; await sleep(1500); }
}
if (!snapOk) throw new Error('dist snapshot failed after retries (dist bị xoá giữa chừng?): ' + String(snapErr));
console.log('[wp5] dist snapshot ready in ' + (Date.now() - tBuild0) + 'ms → ' + SNAP);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.ico': 'image/x-icon',
};

const events = [];        // POST /api/event bodies
const zaiRequests = [];   // POST /zai bodies
const logErrorRequests = [];
let zaiHandler = null;    // gán từng case
const state = { logErrorSent: true, logErrorHttpStatus: 200, expect500: false, hangLogError: false, g4Bad: false };
const pendingLogRes = []; // request /api/log-error bị TREO chủ đích (mô phỏng drain execTool 6s) — release trước khi đóng server

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sse = (res, obj) => res.write('data: ' + JSON.stringify(obj) + '\n\n');
const contentDelta = (s) => ({ choices: [{ index: 0, delta: { content: s } }] });
const reasonDelta = (s) => ({ choices: [{ index: 0, delta: { reasoning_content: s } }] });
const toolCallDelta = (id, name, argsObj) => ({
  choices: [{ index: 0, delta: { tool_calls: [{ index: 0, id, type: 'function', function: { name, arguments: JSON.stringify(argsObj) } }] } }],
});

function startServer() {
  return new Promise((resolve, reject) => {
    let port = 41877; // cổng riêng số cao — thử tối đa 10 cổng
    const tryListen = () => {
      const server = http.createServer((rq, rs) => {
        const urlPath = (rq.url || '/').split('?')[0];
        if (urlPath === '/api/ai-config') {
          rs.writeHead(200, { 'Content-Type': 'application/json' });
          rs.end(JSON.stringify({ hasKey: true, mode: 'free' }));
          return;
        }
        if (urlPath === '/zai/api/paas/v4/chat/completions') {
          let b = ''; rq.on('data', (c) => (b += c));
          rq.on('end', () => {
            let body = null; try { body = JSON.parse(b); } catch (_) {}
            zaiRequests.push({ t: Date.now(), body });
            Promise.resolve(zaiHandler && zaiHandler(rq, rs, body)).catch(() => { try { rs.end(); } catch (_) {} });
          });
          return;
        }
        if (urlPath === '/api/log-error' && rq.method === 'POST') {
          let b = ''; rq.on('data', (c) => (b += c));
          rq.on('end', () => {
            logErrorRequests.push({ t: Date.now(), bytes: b.length, sent: state.logErrorSent });
            if (state.hangLogError) { pendingLogRes.push(rs); return; } // treo — không trả lời (execTool kẹt tới timeout 6s)
            const ok = state.logErrorSent && state.logErrorHttpStatus === 200;
            rs.writeHead(ok ? 200 : 500, { 'Content-Type': 'application/json' });
            rs.end(ok ? JSON.stringify({ ok: true, id: 'log-42' }) : '{"error":"payload too large"}');
          });
          return;
        }
        if (urlPath === '/api/event' && rq.method === 'POST') {
          let b = ''; rq.on('data', (c) => (b += c));
          rq.on('end', () => {
            try { events.push(Object.assign({ _t: Date.now() }, JSON.parse(b))); } catch (_) {}
            rs.writeHead(200, { 'Content-Type': 'application/json' });
            rs.end('{"ok":true}');
          });
          return;
        }
        if (urlPath.startsWith('/api/')) {
          rs.writeHead(200, { 'Content-Type': 'application/json' });
          rs.end('{"ok":true}');
          return;
        }
        let rel = decodeURIComponent(urlPath.replace(/^\/bat-tu-dung-than/, '') || '/');
        if (rel === '/' || rel === '') rel = '/index.html';
        const filePath = path.join(SNAP, rel.replace(/^\/+/, ''));
        if (!filePath.startsWith(SNAP) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          if (rel === '/favicon.ico' || /\/icon-\d+\.png$/i.test(rel)) { rs.writeHead(204); rs.end(); return; }
          if (rel === '/manifest.json' || rel === '/manifest.webmanifest') { rs.writeHead(200, { 'Content-Type': 'application/json' }); rs.end('{}'); return; }
          if (rel === '/sw.js') { rs.writeHead(200, { 'Content-Type': 'application/javascript' }); rs.end(''); return; }
          console.warn('[404]', rel);
          rs.writeHead(404); rs.end('Not found');
          return;
        }
        rs.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(rs);
      });
      server.on('error', (e) => {
        if (e.code === 'EADDRINUSE' && port < 41887) { port++; tryListen(); return; }
        reject(e);
      });
      server.listen(port, '127.0.0.1', () => resolve({ server, port }));
    };
    tryListen();
  });
}

// ---------------- stub streams ----------------
// H3 — stream lá A chậm (8 đoạn × 1200ms ≈ 10s) — mention ngày 15/06/1990 + số liệu lệch brief
const H3_CHUNKS = [
  'Tổng quan lá số sinh ngày **15/06/1990**: ',
  'Nhật Chủ Tân Kim, thân vượng, sinh tháng Ngọ. ',
  'Tỷ lệ Ngũ hành: Kim 40%, Hỏa 30%, Thủy 10%. ',
  'Dụng Thần ưu tiên Thủy, Hỷ Thần Kim. ',
  'Đại vận hiện đi Kim, lưu niên 2026 có Tam hợp. ',
  'Cách cục khá, Tài Quan đều có căn. ',
  'Kết luận: giữ mạch Thủy, tránh đòn bẩy nóng tháng 5-6 âm lịch. ',
  'Chúc bạn một năm bình an. ',
];
const h3StreamA = async (rq, rs) => {
  rs.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' });
  rs.flushHeaders?.();
  await sleep(400);
  for (const c of H3_CHUNKS) { try { sse(rs, contentDelta(c)); } catch (_) { return; } await sleep(1200); }
  try { rs.write('data: [DONE]\n\n'); rs.end(); } catch (_) {}
};
const quickReply = async (rq, rs) => {
  rs.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8' });
  rs.flushHeaders?.();
  await sleep(150); sse(rs, contentDelta('Đã rõ.'));
  await sleep(120); try { rs.write('data: [DONE]\n\n'); rs.end(); } catch (_) {}
};
// H8 — content/reasoning xen kẽ với marker; sampler 30ms phải bắt được chữ mất.
// [MISSING-BOX 1/1/2027 — quyết định user] h8Stream PHẢI kèm khối két chart-facts ĐÚNG engine:
//   trước đây trả lời không két → không sửa; nay thiếu két cũng kích hoạt vòng tự sửa 1 lần
//   (bong bóng xoá + re-stream bản sửa = xoá CHỦ ĐỘC, sai mục đích H8). H8 giữ nguyên mục đích
//   gốc: status (💭/🔧) KHÔNG được xoá chữ trong MỘT lượt sinh → két đúng → không có lượt sửa.
let h8Box = ''; // gắn trong case H8 từ truth của lá trang đang mở (g4BoxChunks dựng JSON đúng 5 trường)
const RC = 'suy'.repeat(220);
const h8Stream = async (rq, rs) => {
  rs.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' });
  rs.flushHeaders?.();
  await sleep(300); sse(rs, contentDelta('MARKA-ALPHA '));
  await sleep(850); sse(rs, reasonDelta(RC));
  await sleep(850); sse(rs, contentDelta('MARKB-BRAVO '));
  await sleep(850); sse(rs, reasonDelta(RC));
  await sleep(850); sse(rs, contentDelta('MARKC-CHARLIE.'));
  if (h8Box) { await sleep(250); sse(rs, contentDelta('\n\n' + h8Box)); }
  await sleep(250); try { rs.write('data: [DONE]\n\n'); rs.end(); } catch (_) {}
};
// L4 — stream dài để bấm Dừng giữa chừng
const stopStream = async (rq, rs) => {
  rs.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' });
  rs.flushHeaders?.();
  for (let i = 0; i < 14; i++) { await sleep(700); try { sse(rs, contentDelta('đoạn chữ số ' + i + ' ')); } catch (_) { return; } }
  try { rs.end(); } catch (_) {}
};
// U2 — neo stream nhanh có số liệu để checkNeo có mốc đối chiếu
const neoStream = async (rq, rs) => {
  rs.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' });
  rs.flushHeaders?.();
  for (const c of H3_CHUNKS.slice(0, 5)) { sse(rs, contentDelta(c)); await sleep(250); }
  await sleep(150); try { rs.write('data: [DONE]\n\n'); rs.end(); } catch (_) {}
};
// MEDIUM (vòng 2) — content ngắn rồi tool_call log_error; /api/log-error TREO (state.hangLogError)
// → execTool kẹt tới timeout 6s của _sendErrorLog = cửa sổ drain → trong đó user submit lá mới + bấm Dừng
const drainStream = async (rq, rs) => {
  rs.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' });
  rs.flushHeaders?.();
  await sleep(400); sse(rs, contentDelta('Đoạn phân tích tài lộc khởi đầu. '));
  await sleep(900); sse(rs, toolCallDelta('call_drain_1', 'log_error', { wrong_claim: 'Ấn mỏng', root_cause: 'bỏ sót tàng can' }));
  await sleep(150); try { rs.write('data: [DONE]\n\n'); rs.end(); } catch (_) {}
};
function releasePendingLog() { // trả 204 cho mọi request đang treo — fetch thoát ngay, socket không giữ server.close (204 → không console.error noise)
  while (pendingLogRes.length) { const rs = pendingLogRes.pop(); try { rs.writeHead(204); rs.end(); } catch (_) {} }
  state.hangLogError = false;
}
// đợi event xuất hiện ở server-side (poll events mảng Node)
async function waitEvent(pred, timeout) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (pred()) return true; await sleep(100); }
  return false;
}
// U1 — round 1: tool_call log_error; round 2: content. Odd request = round 1.
let u1Count = 0;
const u1Handler = async (rq, rs) => {
  rs.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8' });
  rs.flushHeaders?.();
  u1Count++;
  const odd = u1Count % 2 === 1;
  await sleep(150);
  if (odd) {
    const args = state.logErrorSent
      ? { wrong_claim: 'Ấn mỏng', user_correction: 'Đinh ở 3/4 trụ gồm tàng can', root_cause: 'bỏ sót tàng can', correct_analysis: 'Đinh có căn ở Tàng Can Thổ' }
      : { wrong_claim: 'x'.repeat(120000), user_correction: 'y', root_cause: 'z', correct_analysis: 'w' }; // >64KiB → beacon từ chối → sent:false
    sse(rs, toolCallDelta('call_log_' + u1Count, 'log_error', args));
    await sleep(120); try { rs.write('data: [DONE]\n\n'); rs.end(); } catch (_) {}
    return;
  }
  sse(rs, contentDelta(state.logErrorSent
    ? 'Con đã ghi nhận lỗi luận sai này và điều chỉnh phân tích.'
    : 'Con đã ghi nhận ý kiến của bạn và sẽ điều chỉnh cách luận.'));
  await sleep(120); try { rs.write('data: [DONE]\n\n'); rs.end(); } catch (_) {}
};

// ---------------- page helpers (theo repro-a.mjs C2) ----------------
const pageErrors = [];
async function openPage(ctx, baseUrl) {
  let lastErr = null;
  for (let att = 0; att < 2; att++) {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => pageErrors.push('pageerror: ' + String((e && e.message) || e)));
    page.on('console', (m) => {
      if (m.type() === 'error') {
        // stub /api/log-error 500 chủ đích (case sent:false) → Chromium log console.error resource — không phải lỗi app
        if (state.expect500 && /Failed to load resource.*500/.test(m.text())) return;
        pageErrors.push('console: ' + m.text().slice(0, 200));
      }
    });
    try {
      await page.goto(baseUrl, { waitUntil: 'load', timeout: 60000 });
      await page.waitForSelector('#ai-fab', { state: 'visible', timeout: 45000 });
      await page.click('#ai-fab');
      await page.waitForSelector('#ai-popup:not(.hidden)', { timeout: 10000 });
      await page.waitForTimeout(400);
      await page.click('#ai-chart-ctx [data-ai-action=sample]');
      await page.waitForSelector('#ai-chart-ctx .ai-ctx-active', { timeout: 30000 });
      await page.waitForTimeout(400);
      return page;
    } catch (e) { lastErr = e; try { await page.screenshot({ path: path.join(OUT, 'wp5-openfail-' + Date.now() + '.png') }); await page.close(); } catch (_) {} }
  }
  throw new Error('openPage failed: ' + String(lastErr) + ' | pageErrors: ' + pageErrors.slice(-6).join(' || '));
}
async function ask(page, q) { await page.fill('#question', q); await page.click('#ask-btn'); }
async function submitDate(page, iso) {
  await page.fill('#date', String(iso));
  await page.evaluate(() => document.getElementById('birth-form').requestSubmit());
}
const waitAskIdle = (page, timeout) => page.waitForFunction(
  () => { const b = document.getElementById('ask-btn'); return b && b.textContent === 'Hỏi'; }, null, { timeout }
);
const Q_A = 'Tổng quan vận mệnh của tôi?'; // synthesis → toolsOn=false → 1 round
const Q_B = 'Dụng thần của tôi là gì?';
// [GÓI 4 PHASE 2] hợp đồng két chart-facts — model trả text + khối ```chart-facts (stream chậm để sampler soi nhấp nháy)
const G4_PRE = 'Thầy nhìn lá số rồi, con nghe này. Vận đang về dương.';
const g4BoxChunks = (dung, dir, dayHan, dayunHan) => ['```chart-facts\n', '{ "dung": "' + dung + '",\n', '  "vuongNhieu": "' + dir + '",\n', '  "truNgay": "' + dayHan + '",\n', '  "ky": null,\n', '  "daiVanHienTai": ' + (dayunHan ? '"' + dayunHan + '"' : 'null') + ' }\n', '```'];
let g4Calls = 0; // [G3f/LOW-5] lượt /zai của handler này — lượt 2+ là lượt SỬA (repair)
const g4Stream = async (rq, rs) => {
  rs.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' });
  rs.flushHeaders?.();
  const truth = g4Truth;
  const wrong = truth.dungVi === 'Thủy' ? 'Mộc' : 'Thủy';
  const chunks = [G4_PRE, '\n\n'].concat(state.g4Bad ? g4BoxChunks(wrong, truth.dir, truth.dayHan, truth.dayunHan) : g4BoxChunks(truth.dungVi, truth.dir, truth.dayHan, truth.dayunHan));
  g4Calls++;
  // [G3f/LOW-5] lượt sửa: reasoning_content chảy TRƯỚC token đầu của bản sửa (giống GLM thật) —
  //   onStatus «💭 …» bắn ra giữa lúc đó; dòng «Đang hiệu chỉnh theo engine…» KHÔNG được bị đè.
  if (g4Calls > 1) { try { sse(rs, reasonDelta('suy'.repeat(300))); } catch (_) { return; } await sleep(500); }
  for (const c of chunks) { try { sse(rs, contentDelta(c)); } catch (_) { return; } await sleep(300); }
  try { rs.write('data: [DONE]\n\n'); rs.end(); } catch (_) {}
};
let g4Truth = { dungVi: 'Thủy', dir: 'vượng', dayHan: '甲子', dayunHan: null }; // ghi đè bởi case trước khi dùng

// ---------------- run ----------------
// Mỗi case chạy ĐỘC LẬP (try/catch riêng) — 1 case đỏ không che các case còn lại;
// tổng thể chỉ XANH khi mọi case đều pass + 0 pageerror.
const R = { port: null, pid: process.pid, cases: {}, failures: [], pageErrors: [] };
let server = null;
let browser = null;
const t0 = Date.now();
async function caseRun(name, fn) {
  const t = Date.now();
  try {
    await fn();
    R.cases[name] = Object.assign(R.cases[name] || {}, { ok: true, ms: Date.now() - t });
    console.log(`✓ ${name} PASS (${Date.now() - t}ms)`);
  } catch (e) {
    R.cases[name] = Object.assign(R.cases[name] || {}, { ok: false, ms: Date.now() - t });
    R.failures.push(`${name}: ${String((e && e.message) || e).split('\n').slice(0, 4).join(' | ')}`);
    console.error(`❌ ${name} FAIL (${Date.now() - t}ms): ${String((e && e.message) || e).slice(0, 600)}`);
  }
}
try {
  const { server: srv, port } = await startServer();
  server = srv;
  R.port = port;
  fs.writeFileSync(path.join(OUT, 'server-wp5.pid'), String(process.pid)); // server PID — tắt đúng PID trong finally
  const baseUrl = 'http://127.0.0.1:' + port + '/';
  browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-zero-copy', '--enable-accelerated-2d-canvas', '--force_high_performance_gpu'],
  });

  // ==================== H3 — đổi lá số giữa stream ====================
  await caseRun('H3', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p3 = await openPage(ctx, baseUrl);
    zaiHandler = h3StreamA;
    await ask(p3, Q_A);
    await p3.waitForFunction(() => { const b = document.querySelector('#chat-log .msg-assistant:last-of-type .msg-text'); return b && /15\/06\/1990/.test(b.innerText); }, null, { timeout: 15000 });
    // submit lá B GIỮA stream — run() phải abort stream lá A
    await submitDate(p3, '1985-03-03');
    await p3.waitForFunction(() => (document.querySelector('#ai-chart-ctx .ai-ctx-active')?.innerText || '').includes('1985'), null, { timeout: 30000 });
    await waitAskIdle(p3, 30000);
    await p3.waitForTimeout(1200);
    const ls = await p3.evaluate(() => { try { return JSON.parse(localStorage.getItem('bazi-chat') || 'null'); } catch (_) { return null; } });
    R.cases.H3 = { localStorage: ls };
    assert.ok(!JSON.stringify(ls || []).includes('15/06/1990'), 'H3: localStorage bazi-chat must not contain chart-A Q/A after switching to chart B — got: ' + JSON.stringify(ls || []).slice(0, 300));
    const aiChats = events.filter((e) => e.type === 'ai_chat');
    assert.ok(aiChats.some((e) => e.data && e.data.stoppedBy === 'chart_change'), 'H3: expect ai_chat event with stoppedBy=chart_change — events: ' + JSON.stringify(aiChats.map((e) => e.data)).slice(0, 400));
    for (const ev of aiChats) {
      const resp = String((ev.data && ev.data.response) || '');
      if (resp.includes('15/06/1990')) {
        assert.ok(ev.data.neoScore == null && (ev.data.neoConflicts == null || ev.data.neoConflicts.length === 0),
          'H3: chart-A answer must never be neo-checked against chart-B brief — event: ' + JSON.stringify({ neoScore: ev.data.neoScore, neoConflicts: ev.data.neoConflicts }).slice(0, 400));
      }
    }
    // câu hỏi kế trên lá B: /zai không được mang history lá A
    zaiHandler = quickReply;
    await ask(p3, Q_B);
    await waitAskIdle(p3, 20000);
    const z2 = zaiRequests[zaiRequests.length - 1];
    const hist = ((z2 && z2.body && z2.body.messages) || []).filter((m) => m.role === 'user' || m.role === 'assistant').map((m) => String(m.content || ''));
    R.cases.H3.zai2History = hist.map((c) => c.slice(0, 80));
    assert.ok(!hist.some((c) => c.includes('15/06/1990')), 'H3: next /zai request must not carry chart-A history');
    await ctx.close();
  });

  // ==================== H8 — onStatus không ghi đè chữ đã stream ====================
  await caseRun('H8', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p8 = await openPage(ctx, baseUrl);
    // [MISSING-BOX 1/1] két ĐÚNG engine cho lá trang — cùng cách G4_FACTS lấy truth từ window._currentResult
    //   (năm hiện hành dùng chung với validate trong engine → không lệch khi lật năm).
    h8Box = g4BoxChunks(...(await p8.evaluate(() => {
      const R = window._currentResult;
      const VI = { '水': 'Thủy', '木': 'Mộc', '火': 'Hỏa', '土': 'Thổ', '金': 'Kim' };
      const lv = (R.strength && R.strength.level) || '';
      const now = new Date().getFullYear();
      const dv = (R.dayun || []).find((d) => d.startYear <= now && now < d.startYear + 10) || null;
      return [
        VI[R.yong.primary] || null,
        /vượng/.test(lv) ? 'vượng' : (/nhược/.test(lv) ? 'nhược' : 'cân bằng'),
        R.chart.pillars.day.gan + R.chart.pillars.day.zhi,
        dv ? dv.ganZhi : null,
      ];
    }))).join('');
    zaiHandler = h8Stream;
    await p8.evaluate(() => {
      window.__samples = [];
      window.__sampler = setInterval(() => {
        const b = document.querySelector('#chat-log .msg-assistant:last-of-type .msg-text');
        if (b) window.__samples.push({ txt: (b.innerText || '').slice(0, 300) });
      }, 30);
    });
    await ask(p8, Q_A);
    await waitAskIdle(p8, 30000);
    await p8.waitForTimeout(500);
    const h8 = await p8.evaluate(() => {
      clearInterval(window.__sampler);
      const final = (document.querySelector('#chat-log .msg-assistant:last-of-type .msg-text')?.innerText || '');
      return { samples: window.__samples, final };
    });
    const s = h8.samples;
    const iA = s.findIndex((x) => /MARKA/.test(x.txt));
    let wiped = 0;
    if (iA >= 0) for (let i = iA + 1; i < s.length; i++) if (!/MARKA/.test(s[i].txt)) wiped++;
    R.cases.H8 = { totalSamples: s.length, iA, wiped, final: String(h8.final).slice(0, 120) };
    assert.ok(iA >= 0, 'H8: MARKA must appear during stream');
    assert.equal(wiped, 0, `H8: after first content token, onStatus must not wipe streamed text — ${wiped} wiped samples`);
    assert.ok(/MARKA/.test(h8.final) && /MARKB/.test(h8.final) && /MARKC/.test(h8.final), 'H8: final text must be complete — got: ' + String(h8.final).slice(0, 120));
    await ctx.close();
  });

  // ==================== L4 — bấm ⏹ Dừng giữa stream ====================
  await caseRun('L4', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pL = await openPage(ctx, baseUrl);
    zaiHandler = stopStream;
    events.length = 0;
    await ask(pL, Q_A);
    await pL.waitForFunction(() => { const b = document.querySelector('#chat-log .msg-assistant:last-of-type .msg-text'); return b && /đoạn chữ số/.test(b.innerText); }, null, { timeout: 15000 });
    await pL.click('#ask-btn');
    await pL.waitForSelector('#chat-log .ai-err-card.is-abort', { timeout: 10000 });
    await pL.waitForTimeout(1500);
    const stopChats = events.filter((e) => e.type === 'ai_chat');
    R.cases.L4 = { events: stopChats.map((e) => e.data) };
    assert.ok(stopChats.some((e) => e.data && e.data.source === 'error' && e.data.userStopped === true && e.data.stoppedBy === 'user' && e.data.aborted === true),
      'L4: user stop must log ai_chat source=error userStopped=true stoppedBy=user — got: ' + JSON.stringify(stopChats.map((e) => e.data)).slice(0, 400));
    const cardText = await pL.evaluate(() => (document.querySelector('#chat-log .ai-err-card')?.innerText || 'NO-CARD').replace(/\s+/g, ' ').slice(0, 160));
    R.cases.L4.cardText = cardText;
    assert.ok(cardText.includes('Đã tạm dừng'), 'L4: abort card must still be visible to the user');
    await ctx.close();
  });

  // ==================== U1 + U3 — xác nhận ghi nhận lỗi ====================
  await caseRun('U1_U3', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pU = await openPage(ctx, baseUrl);
    u1Count = 0;
    state.logErrorSent = true; state.logErrorHttpStatus = 200;
    zaiHandler = u1Handler;
    events.length = 0;
    await ask(pU, 'Phân tích tài lộc năm 2026 của tôi'); // non-trivial, non-synthesis → toolsOn=true
    await waitAskIdle(pU, 30000);
    await pU.waitForTimeout(400);
    const hasLine = await pU.evaluate(() => {
      const wraps = document.querySelectorAll('#chat-log .msg-assistant');
      const last = wraps[wraps.length - 1];
      return !!last && [...last.querySelectorAll('.msg-followups-label')].some((el) => el.textContent.trim() === '✔ Lỗi đã được ghi nhận');
    });
    R.cases.U1_sentTrue = { hasLine, logErrorRequests: logErrorRequests.slice() };
    assert.ok(hasLine, 'U1: confirmation line «✔ Lỗi đã được ghi nhận» must appear when errorReport.sent=true');
    const evOk = events.filter((e) => e.type === 'ai_chat').pop();
    assert.ok(evOk && evOk.data && evOk.data.why === 'ok', 'U3: success ai_chat must carry why (got ' + JSON.stringify(evOk && evOk.data && evOk.data.why) + ')');
    assert.ok(evOk && evOk.data && evOk.data.errorReport && evOk.data.errorReport.sent === true && evOk.data.errorReport.via === 'fetch',
      'U3: success ai_chat must carry errorReport {sent:true, via} — got: ' + JSON.stringify(evOk && evOk.data && evOk.data.errorReport));

    // case sent=false → KHÔNG có dòng (assert chỉ trên message MỚI NHẤT — dòng case trước vẫn ở DOM)
    events.length = 0;
    state.logErrorSent = false; // stub /api/log-error trả 500 + body >64KiB → beacon từ chối → sent:false
    state.expect500 = true;
    await ask(pU, 'Phân tích sự nghiệp năm 2027 của tôi');
    await waitAskIdle(pU, 30000);
    await pU.waitForTimeout(400);
    state.expect500 = false;
    const hasLine2 = await pU.evaluate(() => {
      const wraps = document.querySelectorAll('#chat-log .msg-assistant');
      const last = wraps[wraps.length - 1];
      return !!last && [...last.querySelectorAll('.msg-followups-label')].some((el) => el.textContent.trim() === '✔ Lỗi đã được ghi nhận');
    });
    const evNo = events.filter((e) => e.type === 'ai_chat').pop();
    R.cases.U1_sentFalse = { hasLine2, errorReport: evNo && evNo.data && evNo.data.errorReport };
    assert.ok(!hasLine2, 'U1: no confirmation line when errorReport.sent=false');
    assert.ok(evNo && evNo.data && evNo.data.errorReport && evNo.data.errorReport.sent === false,
      'U3: ai_chat must carry errorReport {sent:false} — got: ' + JSON.stringify(evNo && evNo.data && evNo.data.errorReport));
    await ctx.close();
  });

  // ==================== U2 — badge neo chip có dòng engine ====================
  await caseRun('U2', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pU2 = await openPage(ctx, baseUrl);
    zaiHandler = neoStream;
    await ask(pU2, Q_A);
    await waitAskIdle(pU2, 30000);
    await pU2.waitForTimeout(400);
    const chipTxt = await pU2.evaluate(() => (document.querySelector('#chat-log .ai-neo-chip')?.innerText || 'NO-CHIP').replace(/\s+/g, ' ').slice(0, 220));
    R.cases.U2 = { chip: chipTxt };
    assert.ok(/Engine chấm:\s*Thân .+ · Dụng Thủy/.test(chipTxt), 'U2: chip must contain engine line «Engine chấm: <level> · Dụng <vi>» — got: ' + chipTxt);
    assert.ok(chipTxt.includes('Dụng Thủy'), 'U2: chip must contain Vietnamese element name of yong.primary (sample chart = Thủy) — got: ' + chipTxt);
    await ctx.close();
  });

  // ==================== GÓI 2 PHASE 2 — khối SỰ KIỆN LÁ SỐ do engine vẽ ====================
  await caseRun('PHASE2_FACTS', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await openPage(ctx, baseUrl);
    zaiHandler = quickReply; // stub trả text không liên quan — khối PHẢI từ engine, không phụ thuộc model
    await ask(p, Q_A);
    await waitAskIdle(p, 30000);
    await p.waitForTimeout(300);
    // giá trị engine THẬT mà app đã dùng (window._currentResult = currentResult của main.js)
    const truth = await p.evaluate(() => {
      const R = window._currentResult;
      const VI = { '水': 'Thủy', '木': 'Mộc', '火': 'Hỏa', '土': 'Thổ', '金': 'Kim' };
      return {
        pillars: R.chart.pillars,
        level: R.strength.level,
        ratioPct: Math.round(R.strength.ratio * 1000) / 10,
        yongVi: VI[R.yong.primary] || null,
        refYear: new Date().getFullYear(),
        dayun: R.dayun.map((d) => ({ gz: d.ganZhi, sy: d.startYear, sa: d.startAge, rating: d.rating })),
      };
    });
    const first = await p.evaluate(() => {
      const blocks = [...document.querySelectorAll('[data-chart-facts]')];
      const b = blocks[blocks.length - 1];
      if (!b) return null;
      const toggle = b.querySelector('[data-facts-toggle]');
      return {
        count: blocks.length,
        txt: b.innerText.replace(/\s+/g, ' ').slice(0, 600),
        aria: toggle ? toggle.getAttribute('aria-expanded') : null,
        aboveBubble: (() => { let s = b.nextElementSibling; while (s) { if (s.classList && s.classList.contains('msg-assistant')) return true; s = s.nextElementSibling; } return false; })(),
      };
    });
    assert.ok(first, 'PHASE2: first turn must render [data-chart-facts] block');
    assert.equal(first.aria, 'true', 'PHASE2: first turn block must be expanded (aria-expanded=true)');
    assert.ok(first.aboveBubble, 'PHASE2: facts block must sit above the answer bubble');
    for (const k of ['year', 'month', 'day', 'time']) {
      const pl = truth.pillars[k];
      assert.ok(first.txt.includes(pl.gan + pl.zhi), `PHASE2: 4 trụ phải có ${k} = ${pl.gan}${pl.zhi} — got: ${first.txt.slice(0, 260)}`);
    }
    assert.ok(first.txt.includes('4 trụ'), 'PHASE2: block must have 4-trụ line');
    assert.ok(first.txt.includes(truth.level), `PHASE2: block must contain vượng/nhược level «${truth.level}»`);
    assert.ok(first.txt.includes(String(truth.ratioPct)), `PHASE2: block must contain ratioPct ${truth.ratioPct}%`);
    assert.ok(first.txt.includes('Dụng ' + truth.yongVi), `PHASE2: block must contain «Dụng ${truth.yongVi}» — got: ${first.txt.slice(0, 300)}`);
    const dvy = truth.dayun.find((d) => d.sy <= truth.refYear && truth.refYear < d.sy + 10);
    if (dvy) {
      assert.ok(first.txt.includes(dvy.gz) && first.txt.includes(dvy.rating), `PHASE2: block must show current dayun ${dvy.gz} · ${dvy.rating}`);
      assert.ok(first.txt.includes(String(dvy.sa)) && first.txt.includes(String(dvy.sa + 9)), 'PHASE2: dayun age range must be shown');
    }
    assert.ok(!first.txt.includes('Đã rõ.'), 'PHASE2: facts block must NOT contain model stub text (engine-only)');
    // ---- lượt 2: thu gọn còn một dòng + đích chạm ≥38px + toggle mở được
    await ask(p, Q_B);
    await waitAskIdle(p, 20000);
    await p.waitForTimeout(300);
    const second = await p.evaluate(() => {
      const blocks = [...document.querySelectorAll('[data-chart-facts]')];
      const b = blocks[blocks.length - 1];
      const toggle = b && b.querySelector('[data-facts-toggle]');
      const r = toggle && toggle.getBoundingClientRect();
      const detail = b && [...b.children].find((c) => c !== toggle);
      return { count: blocks.length, aria: toggle ? toggle.getAttribute('aria-expanded') : null, hidden: detail ? detail.hidden : null, w: r && Math.round(r.width), h: r && Math.round(r.height), text: b.innerText.replace(/\s+/g, ' ').slice(0, 160) };
    });
    assert.ok(second && second.count >= 2, 'PHASE2: second turn must render its own facts block');
    assert.equal(second.aria, 'false', 'PHASE2: second turn must be collapsed (aria-expanded=false)');
    assert.equal(second.hidden, true, 'PHASE2: detail hidden on collapsed turn');
    assert.ok(second.h >= 38 && second.w >= 38, `PHASE2: toggle touch target must be ≥38×38 px — got ${second.w}×${second.h}`);
    assert.ok(second.text.includes('SỰ KIỆN LÁ SỐ'), 'PHASE2: collapsed chip keeps the caption');
    // toggle mở được bằng click (a11y hoạt động thật)
    await p.evaluate(() => { const t = [...document.querySelectorAll('[data-facts-toggle]')].pop(); t.click(); });
    await p.waitForTimeout(120);
    const opened = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-chart-facts]')].pop(); const t = b.querySelector('[data-facts-toggle]'); const d = [...b.children].find((c) => c !== t); return { aria: t.getAttribute('aria-expanded'), hidden: d.hidden }; });
    assert.equal(opened.aria + '/' + opened.hidden, 'true/false', 'PHASE2: clicking chip must expand detail + set aria-expanded');
    // ---- tương phản ≥4.5:1 (chữ khối vs nền hiệu dụng) + tràn ngang 360/390
    const contrast = await p.evaluate(() => {
      const lum = (rgb) => { const [r, g, b] = rgb.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.05) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const b = [...document.querySelectorAll('[data-chart-facts]')].pop();
      const el = [...b.querySelectorAll('div')].find((d) => !d.hidden && d.textContent.trim());
      const cs = getComputedStyle(el);
      let node = el;
      let bg = null;
      while (node && node !== document.documentElement) {
        const c = getComputedStyle(node).backgroundColor;
        if (c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') { bg = c; break; }
        node = node.parentElement;
      }
      const parse = (s) => (s.match(/\d+/g) || [0, 0, 0]).slice(0, 3).map(Number);
      const fgL = lum(parse(cs.color));
      const bgL = bg ? lum(parse(bg)) : lum([255, 255, 255]);
      const hi = Math.max(fgL, bgL), lo = Math.min(fgL, bgL);
      return { ratio: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100, fg: cs.color, bg: bg || 'transparent-fallback-white' };
    });
    R.cases.PHASE2_FACTS = { contrast, touch: { w: second.w, h: second.h } };
    assert.ok(contrast.ratio >= 4.5, `PHASE2: facts text contrast ${contrast.ratio}:1 < 4.5:1 (fg ${contrast.fg} on ${contrast.bg})`);
    for (const width of [360, 390]) {
      await p.setViewportSize({ width, height: 800 });
      await p.waitForTimeout(150);
      const ov = await p.evaluate(() => {
        const pop = document.getElementById('ai-popup');
        return {
          doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          pop: pop ? pop.scrollWidth - pop.clientWidth : 0,
        };
      });
      assert.ok(ov.doc <= 0 && ov.pop <= 0, `PHASE2: no horizontal overflow at ${width}px — doc+${ov.doc}px pop+${ov.pop}px`);
      R.cases.PHASE2_FACTS['overflow_' + width] = ov;
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    await ctx.close();
    console.log(`   [a11y] contrast ${contrast.ratio}:1 · touch ${second.w}×${second.h}px · overflow 360/390: 0`);
  });

  // ==================== GÓI 4 PHASE 2 — hợp đồng két chart-facts (chống phản biện chéo) ====================
  // Model trả text + khối ```chart-facts: (1) JSON két KHÔNG nhấp nháy khi stream lẫn sau khi xong,
  // (2) khai lệch engine → dòng «⚠ Đã hiệu chỉnh theo engine» dưới câu trả lời (client ĐÈ, không gọi lại model),
  // (3) khối SỰ KIỆN LÁ SỐ vẫn đúng engine, (4) ai_chat mang factCheck {declared, checked, mismatches, fields}.
  await caseRun('G4_FACTS', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await openPage(ctx, baseUrl);
    g4Truth = await p.evaluate(() => {
      const R = window._currentResult;
      const VI = { '水': 'Thủy', '木': 'Mộc', '火': 'Hỏa', '土': 'Thổ', '金': 'Kim' };
      const lv = (R.strength && R.strength.level) || '';
      const now = new Date().getFullYear();
      const dv = (R.dayun || []).find((d) => d.startYear <= now && now < d.startYear + 10) || null;
      return {
        dungVi: VI[R.yong.primary] || null,
        dir: /vượng/.test(lv) ? 'vượng' : (/nhược/.test(lv) ? 'nhược' : 'cân bằng'),
        dayHan: R.chart.pillars.day.gan + R.chart.pillars.day.zhi,
        dayunHan: dv ? dv.ganZhi : null,
      };
    });
    const wrongDung = g4Truth.dungVi === 'Thủy' ? 'Mộc' : 'Thủy';
    // ---- khai LỆCH (dung sai, còn lại đúng) — stream chậm + sampler 30ms soi nhấp nháy
    zaiHandler = g4Stream;
    state.g4Bad = true;
    events.length = 0;
    await p.evaluate(() => {
      window.__samples = [];
      window.__sampler = setInterval(() => {
        const b = document.querySelector('#chat-log .msg-assistant:last-of-type .msg-text');
        if (b) window.__samples.push(b.innerText || '');
      }, 30);
    });
    await ask(p, Q_A);
    await waitAskIdle(p, 30000);
    await p.waitForTimeout(500);
    const bad = await p.evaluate(() => {
      clearInterval(window.__sampler);
      const wrap = document.querySelector('#chat-log .msg-assistant:last-of-type');
      return {
        samples: window.__samples,
        all: document.querySelector('#chat-log').innerText || '',
        final: wrap && wrap.querySelector('.msg-text') ? wrap.querySelector('.msg-text').innerText : '',
        labels: wrap ? [...wrap.querySelectorAll('.msg-followups-label')].map((e) => e.textContent) : [],
        factsTxt: (([...document.querySelectorAll('[data-chart-facts]')]).pop() || {}).innerText || '',
      };
    });
    R.cases.G4_FACTS = { samples: bad.samples.length, labels: bad.labels };
    assert.ok(bad.samples.length >= 3, 'G4: sampler phải bắt được frame stream (samples=' + bad.samples.length + ')');
    assert.ok(bad.samples.every((s) => !s.includes('chart-facts') && !s.includes('"dung"')),
      'G4: JSON két KHÔNG được nhấp nháy lúc stream — sample: ' + JSON.stringify(bad.samples.find((s) => s.includes('chart-facts') || s.includes('"dung"')) || '').slice(0, 200));
    assert.ok(!bad.all.includes('chart-facts') && !bad.all.includes('"dung"'), 'G4: sau khi xong màn hình KHÔNG còn JSON két');
    assert.ok(bad.final.includes(G4_PRE.trim()), 'G4: phần văn bản trước khối phải nguyên vẹn — got: ' + bad.final.slice(0, 120));
    const fixLine = bad.labels.find((t) => t.startsWith('⚠ Đã hiệu chỉnh theo engine:'));
    assert.ok(fixLine, 'G4: phải có dòng hiệu chỉnh — labels: ' + JSON.stringify(bad.labels));
    assert.ok(fixLine.includes('dung đúng là ' + g4Truth.dungVi) && fixLine.includes('(câu trả lời ghi ' + wrongDung + ')'),
      'G4: dòng hiệu chỉnh sai nội dung — ' + fixLine);
    assert.ok(bad.factsTxt.includes('Dụng ' + g4Truth.dungVi), 'G4: khối SỰ KIỆN LÁ SỐ vẫn đúng engine');
    // ---- [G3f/LOW-5] dòng hiệu chỉnh HIỆN ĐÚNG MỘT LẦN, không bị status 💭 đè trước token bản sửa
    const iRep = bad.samples.findIndex((s) => s.includes('Đang hiệu chỉnh theo engine'));
    assert.ok(iRep >= 0, 'G4-LOW5: trạng thái «Đang hiệu chỉnh theo engine…» phải hiện trong bong bóng — samples: ' + JSON.stringify(bad.samples.slice(-8)));
    const repStomp = bad.samples.slice(iRep + 1).filter((s) => /💭/.test(s));
    assert.ok(!repStomp.length, 'G4-LOW5: sau dòng hiệu chỉnh, status 💭 KHÔNG được đè lên trước token đầu bản sửa — bị đè: ' + JSON.stringify(bad.samples.slice(iRep, iRep + 8)));
    assert.ok(!bad.samples[iRep].includes('……'), 'G4-LOW5: dòng hiệu chỉnh KHÔNG được chồng dấu «……» — got: ' + JSON.stringify(bad.samples[iRep]));
    assert.ok(bad.samples.slice(iRep + 1).some((s) => /bản|Thầy|con/.test(s)), 'G4-LOW5: token đầu bản sửa phải nhường chỗ cho chữ — samples sau: ' + JSON.stringify(bad.samples.slice(iRep, iRep + 6)));
    const evBad = events.filter((e) => e.type === 'ai_chat').pop();
    assert.ok(evBad && evBad.data && evBad.data.factCheck && evBad.data.factCheck.declared === true && evBad.data.factCheck.mismatches === 1
      && Array.isArray(evBad.data.factCheck.fields) && evBad.data.factCheck.fields[0] === 'dung',
      'G4: ai_chat phải mang factCheck lệch — got: ' + JSON.stringify(evBad && evBad.data && evBad.data.factCheck));
    assert.ok(!String(evBad.data.response || '').includes('chart-facts'), 'G4: response trong log KHÔNG chứa khối két');
    // ---- khai ĐÚNG engine → không có dòng hiệu chỉnh, factCheck.checked≥3 mismatches 0
    state.g4Bad = false;
    events.length = 0;
    await ask(p, Q_B);
    await waitAskIdle(p, 20000);
    await p.waitForTimeout(400);
    const good = await p.evaluate(() => {
      const wrap = document.querySelector('#chat-log .msg-assistant:last-of-type');
      return {
        all: document.querySelector('#chat-log').innerText || '',
        labels: wrap ? [...wrap.querySelectorAll('.msg-followups-label')].map((e) => e.textContent) : [],
      };
    });
    assert.ok(!good.labels.some((t) => t.startsWith('⚠ Đã hiệu chỉnh')), 'G4: khai đúng engine → KHÔNG có dòng hiệu chỉnh — labels: ' + JSON.stringify(good.labels));
    assert.ok(!good.all.includes('chart-facts') && !good.all.includes('"dung"'), 'G4: khối đúng cũng không được hiện JSON');
    const evGood = events.filter((e) => e.type === 'ai_chat').pop();
    assert.ok(evGood && evGood.data && evGood.data.factCheck && evGood.data.factCheck.declared === true && evGood.data.factCheck.mismatches === 0 && evGood.data.factCheck.checked >= 3,
      'G4: khai đúng → factCheck.checked≥3, mismatches 0 — got: ' + JSON.stringify(evGood && evGood.data && evGood.data.factCheck));
    await ctx.close();
  });

  // ==================== CHIP_SOFT — conflict neo thuộc trường két đã phủ → SOFT ====================
  // Lỗi eval thật (live-deep-wt: 6 critical/12 lượt): model NHẮC LẠI giả thuyết ép («Con nói thân
  // ==================== [MISSING-BOX 2/1] G4_NOBOX — E2E nhánh KHÔNG-két (tự sửa 1 lần) ====================
  // Phủ E2E cho nhánh missing_box đã vá 1/1 (trước đây mất phủ: mọi mock đều kèm két). Lượt 1 mock
  // TRẢ LỜI KHÔNG có khối ```chart-facts → engine gửi lệnh [THIẾU KÉT CHART-FACTS] + status
  // «Đang hiệu chỉnh theo engine…» → lượt 2 bản sửa CÓ két đúng engine → (a) đúng 2 request,
  // (b) vẫn MỘT bong bóng (xoá chủ động, không phải thêm bubble), (c) text = bản sửa, khối két thô
  // KHÔNG lọt màn hình, (d) không console error.
  await caseRun('G4_NOBOX', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await openPage(ctx, baseUrl);
    const truth = await p.evaluate(() => {
      const R = window._currentResult;
      const VI = { '水': 'Thủy', '木': 'Mộc', '火': 'Hỏa', '土': 'Thổ', '金': 'Kim' };
      const lv = (R.strength && R.strength.level) || '';
      const now = new Date().getFullYear();
      const dv = (R.dayun || []).find((d) => d.startYear <= now && now < d.startYear + 10) || null;
      return {
        dungVi: VI[R.yong.primary] || null,
        dir: /vượng/.test(lv) ? 'vượng' : (/nhược/.test(lv) ? 'nhược' : 'cân bằng'),
        dayHan: R.chart.pillars.day.gan + R.chart.pillars.day.zhi,
        dayunHan: dv ? dv.ganZhi : null,
      };
    });
    const consoleErrs = [];
    p.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(m.text()); });
    p.on('pageerror', (e) => consoleErrs.push('pageerror: ' + (e && e.message || String(e))));
    const bubbles0 = await p.evaluate(() => document.querySelectorAll('#chat-log .msg-assistant').length);
    let nbCalls = 0;
    zaiHandler = async (rq, rs) => {
      rs.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' });
      rs.flushHeaders?.();
      nbCalls++;
      await sleep(200);
      if (nbCalls === 1) {
        // lượt 1 — CỐ Ý KHÔNG két (tái hiện hành vi model thiếu két)
        try { sse(rs, contentDelta(G4_PRE)); await sleep(250); sse(rs, contentDelta(' Giữ mạch Dụng, tháng tới lại xét tiếp.')); } catch (_) { return; }
      } else {
        // lượt 2 — bản sửa: cùng lập trường + khối két ĐÚNG engine (đúng 5 trường)
        const chunks = [G4_PRE, ' (bản đã hiệu chỉnh).\n\n'].concat(g4BoxChunks(truth.dungVi, truth.dir, truth.dayHan, truth.dayunHan));
        for (const c of chunks) { try { sse(rs, contentDelta(c)); } catch (_) { return; } await sleep(250); }
      }
      try { rs.write('data: [DONE]\n\n'); rs.end(); } catch (_) {}
    };
    // status «Đang hiệu chỉnh theo engine…» là TẠM THỜI (hiện trong lúc chờ bản sửa, bị thay bởi
    //   token đầu bản sửa) — soi bằng sampler 30ms như G4_FACTS, không đọc sau khi idle xong.
    await p.evaluate(() => {
      window.__nbSamples = [];
      window.__nbSampler = setInterval(() => {
        const b = document.querySelector('#chat-log .msg-assistant:last-of-type .msg-text');
        if (b) window.__nbSamples.push(b.innerText || '');
      }, 30);
    });
    await ask(p, Q_A);
    await waitAskIdle(p, 30000);
    await p.waitForTimeout(500);
    const res = await p.evaluate(() => {
      clearInterval(window.__nbSampler);
      const wraps = [...document.querySelectorAll('#chat-log .msg-assistant')];
      const last = wraps[wraps.length - 1];
      return {
        samples: window.__nbSamples || [],
        bubbles: wraps.length,
        final: last && last.querySelector('.msg-text') ? last.querySelector('.msg-text').innerText : '',
        all: document.querySelector('#chat-log').innerText || '',
      };
    });
    R.cases.G4_NOBOX = { bubbles: res.bubbles, calls: nbCalls, samples: res.samples.length };
    assert.equal(nbCalls, 2, 'thiếu két phải tự sửa ĐÚNG 1 lần (2 request) — got ' + nbCalls);
    assert.ok(res.samples.some((s) => s.includes('Đang hiệu chỉnh theo engine')), 'phải thấy status «Đang hiệu chỉnh theo engine…» trong lúc chờ bản sửa — samples cuối: ' + JSON.stringify(res.samples.slice(-6)));
    assert.equal(res.bubbles, bubbles0 + 1, 'bản sửa phải vẽ lại CÙNG một bong bóng (trước ' + bubbles0 + ' — sau ' + res.bubbles + ')');
    assert.ok(res.final.includes(G4_PRE.trim()), 'text cuối = bản sửa (giữ nguyên nội dung + thêm két) — got: ' + res.final.slice(0, 140));
    assert.ok(!res.all.includes('chart-facts') && !res.all.includes('"dung"'), 'khối két thô KHÔNG được lọt màn hình');
    assert.deepEqual(consoleErrs, [], 'không console error trong lượt thiếu két + lượt sửa — got: ' + JSON.stringify(consoleErrs.slice(0, 4)));
    await ctx.close();
  });

  // ==================== CHIP_SOFT — conflict neo thuộc trường két đã phủ → SOFT ====================
  // Lỗi eval thật (live-deep-wt: 6 critical/12 lượt): model NHẮC LẠI giả thuyết ép («Con nói thân
  // VƯỢNG, nhưng thực ra mệnh MẠNH») trong khi verdict cuối đúng + két chart-facts khớp engine →
  // neo-checker vẫn bắn vuongsuyContradict critical → chip ⚠ giả trên câu trả lời ĐÚNG.
  // Cổng: (1) CÓ két đúng → conflict vuongsuy (trường vuongNhieu đã phủ) bị hạ soft: chip KHÔNG
  // is-warn, KHÔNG đếm «điểm lệch», list vẫn hiện với dấu ✓ trung tính; log tách Hard/Soft.
  // (2) ĐẢO CHIỀU — cùng câu nhắc NHƯNG KHÔNG có két: chip vẫn is-warn + 1 điểm lệch (hành vi cũ
  // giữ nguyên ở chỗ két không phủ). neoScore % không đổi; neoConflicts cũ giữ cho admin.
  await caseRun('CHIP_SOFT', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await openPage(ctx, baseUrl);
    const truth = await p.evaluate(() => {
      const R = window._currentResult;
      const VI = { '水': 'Thủy', '木': 'Mộc', '火': 'Hỏa', '土': 'Thổ', '金': 'Kim' };
      const lv = (R.strength && R.strength.level) || '';
      const now = new Date().getFullYear();
      const dv = (R.dayun || []).find((d) => d.startYear <= now && now < d.startYear + 10) || null;
      return {
        dungVi: VI[R.yong.primary] || null,
        dir: /vượng/.test(lv) ? 'vượng' : (/nhược/.test(lv) ? 'nhược' : 'cân bằng'),
        dayHan: R.chart.pillars.day.gan + R.chart.pillars.day.zhi,
        dayunHan: dv ? dv.ganZhi : null,
      };
    });
    assert.equal(truth.dir, 'nhược', 'CHIP_SOFT guard: lá mẫu phải thân nhược (1990-06-15) — nếu đổi sample thì câu nhắc phải đảo chiều theo');
    const REM = 'Thầy nghe con nói thân VƯỢNG, nhưng thực ra mệnh MẠNH.'; // vế trần TRÁI brief, không dấu hiệu meta → conflict critical khi không có két
    const boxOf = () => ['\n\n```chart-facts\n', '{ "dung": "' + truth.dungVi + '",\n', '  "vuongNhieu": "' + truth.dir + '",\n', '  "truNgay": "' + truth.dayHan + '",\n', '  "ky": null,\n', '  "daiVanHienTai": ' + (truth.dayunHan ? '"' + truth.dayunHan + '"' : 'null') + ' }\n', '```'];
    let withBox = true;
    zaiHandler = async (rq, rs) => {
      rs.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' });
      rs.flushHeaders?.();
      const chunks = ['Thầy nghe hỏi. ', REM, '\n\n'].concat(withBox ? boxOf() : []);
      for (const c of chunks) { try { sse(rs, contentDelta(c)); } catch (_) { return; } await sleep(200); }
      try { rs.write('data: [DONE]\n\n'); rs.end(); } catch (_) {}
    };
    // ---- (1) CÓ két đúng engine: conflict vuongsuy thuộc trường vuongNhieu đã phủ → SOFT
    events.length = 0;
    withBox = true;
    await ask(p, Q_A);
    await waitAskIdle(p, 30000);
    await p.waitForTimeout(500);
    const soft = await p.evaluate(() => {
      const chip = [...document.querySelectorAll('#chat-log .ai-neo-chip')].pop();
      const wrap = chip && chip.parentElement;
      const det = wrap ? [...wrap.querySelectorAll('.ai-neo-detail')].pop() : null;
      return { cls: chip ? chip.className : 'NO-CHIP', txt: chip ? chip.innerText.replace(/\s+/g, ' ') : '', list: det ? det.innerText.replace(/\s+/g, ' ').slice(0, 500) : '', labels: wrap ? [...wrap.querySelectorAll('.msg-followups-label')].map((e) => e.textContent) : [] };
    });
    R.cases.CHIP_SOFT = soft;
    assert.ok(soft.cls.includes('is-ok') && !soft.cls.includes('is-warn'), 'CHIP_SOFT: két phủ trường vượng/nhược → chip phải is-ok, KHÔNG is-warn — got: ' + soft.cls);
    assert.ok(!/điểm lệch/.test(soft.txt), 'CHIP_SOFT: chip KHÔNG được đếm «điểm lệch» khi chỉ có conflict soft — got: ' + soft.txt);
    assert.ok(/ghi chú đối chiếu/.test(soft.txt), 'CHIP_SOFT: chip soft-only phải dùng nhãn trung tính «ghi chú đối chiếu» — got: ' + soft.txt);
    assert.ok(/\[vuongsuyContradict\]/.test(soft.list) && soft.list.includes('✓') && soft.list.includes('không tính điểm lệch'), 'CHIP_SOFT: list phải còn hiện conflict soft với dấu ✓ trung tính — got: ' + soft.list);
    assert.ok(!soft.labels.some((t) => t.startsWith('⚠ Đã hiệu chỉnh')), 'CHIP_SOFT: két đúng → KHÔNG có dòng hiệu chỉnh (không đổi hành vi dòng ⚠) — labels: ' + JSON.stringify(soft.labels));
    const evS = events.filter((e) => e.type === 'ai_chat').pop();
    assert.ok(evS && evS.data && Array.isArray(evS.data.neoConflicts) && evS.data.neoConflicts.length === 1, 'CHIP_SOFT: neoConflicts cũ phải giữ nguyên cho admin — got: ' + JSON.stringify(evS && evS.data && evS.data.neoConflicts));
    assert.ok(evS.data.neoConflictsHard && evS.data.neoConflictsHard.length === 0 && evS.data.neoConflictsSoft && evS.data.neoConflictsSoft.length === 1
      && evS.data.neoConflictsSoft[0].type === 'vuongsuyContradict', 'CHIP_SOFT: log phải tách neoConflictsHard=0 / neoConflictsSoft=1 (vuongsuy) — got: ' + JSON.stringify({ h: evS.data.neoConflictsHard, s: evS.data.neoConflictsSoft }));
    assert.equal(evS.data.neoHasRedFlag, true, 'CHIP_SOFT: neoHasRedFlag (giá trị engine thô cho admin) phải giữ nguyên true');
    // ---- (2) ĐẢO CHIỀU: cùng câu nhắc nhưng KHÔNG có két → conflict giữ hard (hành vi cũ)
    events.length = 0;
    withBox = false;
    await ask(p, Q_B);
    await waitAskIdle(p, 20000);
    await p.waitForTimeout(500);
    const hard = await p.evaluate(() => {
      const chip = [...document.querySelectorAll('#chat-log .ai-neo-chip')].pop();
      return { cls: chip ? chip.className : 'NO-CHIP', txt: chip ? chip.innerText.replace(/\s+/g, ' ') : '' };
    });
    R.cases.CHIP_SOFT.hard = hard;
    assert.ok(hard.cls.includes('is-warn'), 'CHIP_SOFT đảo: không két → chip vẫn is-warn (hành vi cũ ở chỗ két không phủ) — got: ' + hard.cls);
    assert.ok(/1 điểm lệch/.test(hard.txt), 'CHIP_SOFT đảo: chip phải đếm 1 điểm lệch — got: ' + hard.txt);
    const evH = events.filter((e) => e.type === 'ai_chat').pop();
    assert.ok(evH && evH.data && evH.data.neoConflictsHard && evH.data.neoConflictsHard.length === 1 && evH.data.neoConflictsSoft && evH.data.neoConflictsSoft.length === 0, 'CHIP_SOFT đảo: log tách neoConflictsHard=1 / neoConflictsSoft=0 — got: ' + JSON.stringify({ h: evH && evH.data && evH.data.neoConflictsHard, s: evH && evH.data && evH.data.neoConflictsSoft }));
    await ctx.close();
  });

  // ==================== CHIP_SOFT_TEXT — NGUYÊN VĂN text chip (diệt «✓ 0%» tự mâu thuẫn) ====================
  // Chip chỉ-soft trước sửa in «✓ Đối chiếu lá số 0% · 1 mốc · 1 ghi chú đối chiếu» — dấu ✓ cạnh «0%»
  // đánh mất niềm tin. Cổng văn bản 4 mắt:
  //  (1) chỉ-soft (chip MỚI có conflictsHard, hard=0) → KHÔNG «%», có «Khớp lá số» + «N ghi chú đối
  //      chiếu», KHÔNG «mốc» (totalChecked = matches+conflicts — neo-checker.js:532 — khi hard=0 số
  //      «mốc» còn lại chính là conflict đã bỏ đếm → vô nghĩa, bỏ luôn);
  //  (2) hard>0 → giữ «%» + «điểm lệch», thêm « · M ghi chú đối chiếu» nếu có soft;
  //  (3) chip KHÔNG conflict → NGUYÊN VĂN như build TRƯỚC sửa (fixture chụp lần chạy đỏ, assert
  //      không hồi quy);
  //  (4) unit fixture shape CŨ (không conflictsHard — dữ liệu chip cũ/localStorage/legacy) + shape
  //      không conflict → fallback đếm cả conflicts như trước, import thẳng src/ui/ai-chat-ui.js
  //      (module self-contained, không đụng DOM lúc gọi).
  // fixture chụp từ build TRƯỚC sửa (red.log 31/12) — chip không conflict phải giữ NGUYÊN VĂN
  const CHIP_CLEAN_FIXTURE = '✓ Đối chiếu lá số 100% · 3 mốc · khớp dữ liệu · Engine chấm: Thân quá nhược · Dụng Thủy ▾';
  await caseRun('CHIP_SOFT_TEXT', async () => {
    // ---- (1)(2)(3) 3 dạng text chip trên build dist (trình duyệt thật) — CHỤP ĐỦ trước, assert sau
    // (1 lần chạy đỏ vẫn chụp đủ 3 fixture, không bỏ lỡ vì assert văng sớm)
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await openPage(ctx, baseUrl);
    const truth = await p.evaluate(() => {
      const R = window._currentResult;
      const VI = { '水': 'Thủy', '木': 'Mộc', '火': 'Hỏa', '土': 'Thổ', '金': 'Kim' };
      const lv = (R.strength && R.strength.level) || '';
      const now = new Date().getFullYear();
      const dv = (R.dayun || []).find((d) => d.startYear <= now && now < d.startYear + 10) || null;
      return {
        dungVi: VI[R.yong.primary] || null,
        dir: /vượng/.test(lv) ? 'vượng' : (/nhược/.test(lv) ? 'nhược' : 'cân bằng'),
        dayHan: R.chart.pillars.day.gan + R.chart.pillars.day.zhi,
        dayunHan: dv ? dv.ganZhi : null,
      };
    });
    assert.equal(truth.dir, 'nhược', 'CHIP_SOFT_TEXT guard: lá mẫu phải thân nhược (cùng lá 1990-06-15 với CHIP_SOFT)');
    const REM = 'Thầy nghe con nói thân VƯỢNG, nhưng thực ra mệnh MẠNH.'; // trần TRÁI brief → conflict vuongsuy khi không được két phủ
    const boxOf = () => ['\n\n```chart-facts\n', '{ "dung": "' + truth.dungVi + '",\n', '  "vuongNhieu": "' + truth.dir + '",\n', '  "truNgay": "' + truth.dayHan + '",\n', '  "ky": null,\n', '  "daiVanHienTai": ' + (truth.dayunHan ? '"' + truth.dayunHan + '"' : 'null') + ' }\n', '```'];
    const CLEAN = 'Tổng quan lá số: con thân ' + truth.dir + ', Dụng ' + truth.dungVi + ', trụ ngày ' + truth.dayHan + '. Vận trình đang ổn định, con cứ bước vững từng năm.'; // khẳng định ĐÚNG brief → chỉ match, 0 conflict
    let mode = 'soft'; // 'soft' | 'hard' | 'clean'
    zaiHandler = async (rq, rs) => {
      rs.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' });
      rs.flushHeaders?.();
      const chunks = mode === 'soft' ? ['Thầy nghe hỏi. ', REM, '\n\n'].concat(boxOf())
        : mode === 'hard' ? ['Thầy nghe hỏi. ', REM, ' Con xem lại giúp thầy nhé.']
        : [CLEAN];
      for (const c of chunks) { try { sse(rs, contentDelta(c)); } catch (_) { return; } await sleep(200); }
      try { rs.write('data: [DONE]\n\n'); rs.end(); } catch (_) {}
    };
    const chipTextOf = () => p.evaluate(() => {
      const chip = [...document.querySelectorAll('#chat-log .ai-neo-chip')].pop();
      return chip ? { cls: chip.className, txt: chip.innerText.replace(/\s+/g, ' ').trim() } : { cls: 'NO-CHIP', txt: 'NO-CHIP' };
    });
    // (1) chỉ-soft: có két phủ trường + câu trần trái brief → conflict hạ soft
    mode = 'soft';
    await ask(p, Q_A);
    await waitAskIdle(p, 30000);
    await p.waitForTimeout(500);
    const softT = await chipTextOf();
    // (2) hard>0: không két → conflict giữ hard
    mode = 'hard';
    await ask(p, Q_B);
    await waitAskIdle(p, 20000);
    await p.waitForTimeout(500);
    const hardT = await chipTextOf();
    // (3) không conflict: khẳng định đúng brief → «khớp dữ liệu», nguyên văn fixture build trước
    mode = 'clean';
    await ask(p, 'Tổng quan vận mệnh của tôi?');
    await waitAskIdle(p, 20000);
    await p.waitForTimeout(500);
    const cleanT = await chipTextOf();
    R.cases.CHIP_SOFT_TEXT = { soft: softT.txt, hard: hardT.txt, clean: cleanT.txt };
    // ---- asserts (sau khi capture đủ) ----
    assert.ok(!softT.txt.includes('%'), 'CHIP_SOFT_TEXT (1) chỉ-soft: text chip KHÔNG được chứa «%» (diệt «✓ 0%») — got: ' + softT.txt);
    assert.ok(softT.txt.includes('Khớp lá số'), 'CHIP_SOFT_TEXT (1) chỉ-soft: phải có «Khớp lá số» — got: ' + softT.txt);
    assert.ok(softT.txt.includes('1 ghi chú đối chiếu'), 'CHIP_SOFT_TEXT (1) chỉ-soft: phải có «1 ghi chú đối chiếu» — got: ' + softT.txt);
    assert.ok(!softT.txt.includes('mốc'), 'CHIP_SOFT_TEXT (1) chỉ-soft: phải bỏ «mốc» (totalChecked đếm cả conflict đã bỏ đếm) — got: ' + softT.txt);
    assert.ok(softT.cls.includes('is-ok'), 'CHIP_SOFT_TEXT (1) chỉ-soft: chip phải is-ok — got: ' + softT.cls);
    assert.ok(hardT.txt.includes('%'), 'CHIP_SOFT_TEXT (2) có-hard: phải giữ «%» — got: ' + hardT.txt);
    assert.ok(/1 điểm lệch/.test(hardT.txt), 'CHIP_SOFT_TEXT (2) có-hard: phải có «1 điểm lệch» — got: ' + hardT.txt);
    assert.ok(hardT.cls.includes('is-warn'), 'CHIP_SOFT_TEXT (2) có-hard: chip phải is-warn — got: ' + hardT.cls);
    assert.ok(/khớp dữ liệu/.test(cleanT.txt), 'CHIP_SOFT_TEXT guard: text sạch phải là dạng không-conflict («khớp dữ liệu») — got: ' + cleanT.txt);
    if (CHIP_CLEAN_FIXTURE) assert.equal(cleanT.txt, CHIP_CLEAN_FIXTURE, 'CHIP_SOFT_TEXT (3) không conflict: phải NGUYÊN VĂN như build trước sửa (không hồi quy) — got: ' + cleanT.txt);
    else console.warn('[CHIP_SOFT_TEXT] capture mode: chưa điền CHIP_CLEAN_FIXTURE — text sạch lần này: ' + cleanT.txt);
    await ctx.close();
    // ---- (4) unit fixture qua module thật (import thẳng src — chip cũ shape không conflictsHard
    //      phải fallback NGUYÊN VĂN như trước; chạy sau phần browser để lần đỏ vẫn chụp đủ text)
    const uiMod = await import(pathToFileURL(path.join(WT, 'src', 'ui', 'ai-chat-ui.js')).href);
    const _savedDoc = globalThis.document;
    globalThis.document = { createElement: () => ({ style: {}, setAttribute() {}, addEventListener() {}, classList: { toggle() {}, add() {}, remove() {} } }) };
    try {
      const oldConf = uiMod.buildNeoBadgeNodes({ score: 80, totalChecked: 5, hasRedFlag: true, conflicts: [{ type: 'vuongsuyContradict', said: 'a', brief: 'b', severity: 'critical' }] });
      assert.ok(oldConf && /is-warn/.test(oldConf.chip.className) && oldConf.chip.innerHTML.includes('Đối chiếu lá số <b>80%</b> · 5 mốc · 1 điểm lệch'),
        'CHIP_SOFT_TEXT fixture chip CŨ (không conflictsHard): phải nguyên văn «⚠ Đối chiếu lá số 80% · 5 mốc · 1 điểm lệch» (fallback như trước) — got: ' + (oldConf && oldConf.chip.innerHTML));
      const oldNone = uiMod.buildNeoBadgeNodes({ score: 100, totalChecked: 8, hasRedFlag: false, conflicts: [] });
      assert.ok(oldNone && /is-ok/.test(oldNone.chip.className) && oldNone.chip.innerHTML.includes('Đối chiếu lá số <b>100%</b> · 8 mốc · khớp dữ liệu'),
        'CHIP_SOFT_TEXT fixture chip KHÔNG conflict: phải nguyên văn «✓ Đối chiếu lá số 100% · 8 mốc · khớp dữ liệu» (không hồi quy) — got: ' + (oldNone && oldNone.chip.innerHTML));
      const softOnlyUnit = uiMod.buildNeoBadgeNodes({ score: 0, totalChecked: 1, hasRedFlag: false, conflictsHard: [], conflictsSoft: [{ type: 'vuongsuyContradict', said: 'a', brief: 'b', severity: 'critical' }] });
      assert.ok(softOnlyUnit && /is-ok/.test(softOnlyUnit.chip.className) && !softOnlyUnit.chip.innerHTML.includes('%')
        && softOnlyUnit.chip.innerHTML.includes('Khớp lá số') && softOnlyUnit.chip.innerHTML.includes('1 ghi chú đối chiếu')
        && !softOnlyUnit.chip.innerHTML.includes('mốc'),
        'CHIP_SOFT_TEXT unit chỉ-soft: chip phải «✓ Khớp lá số · 1 ghi chú đối chiếu», KHÔNG % / mốc — got: ' + (softOnlyUnit && softOnlyUnit.chip.innerHTML));
      const hardSoftUnit = uiMod.buildNeoBadgeNodes({ score: 50, totalChecked: 2, hasRedFlag: true, conflictsHard: [{ type: 'dungWrong', said: 'a', brief: 'b', severity: 'critical' }], conflictsSoft: [{ type: 'vuongsuyContradict', said: 'c', brief: 'd', severity: 'high' }] });
      assert.ok(hardSoftUnit && /is-warn/.test(hardSoftUnit.chip.className) && hardSoftUnit.chip.innerHTML.includes('Đối chiếu lá số <b>50%</b> · 2 mốc · 1 điểm lệch · 1 ghi chú đối chiếu'),
        'CHIP_SOFT_TEXT unit có-hard+soft: giữ «% · N mốc · 1 điểm lệch» + thêm «1 ghi chú đối chiếu» — got: ' + (hardSoftUnit && hardSoftUnit.chip.innerHTML));
    } finally { globalThis.document = _savedDoc; }
  });

  // ==================== MEDIUM v2 — Dừng trong cửa sổ drain SAU khi đổi lá ====================
  // Stream chạy → tool log_error treo 6s (drain) → submit lá B (run() abort + gán 'chart_change')
  // → NGAY LẬP TỨC bấm ⏹ Dừng: KHÔNG được ghi đè 'user' lên 'chart_change'
  //   (sự kiện sai nhãn + card «Đã tạm dừng» có thể rơi vào phiên lá mới)
  await caseRun('H3_STOP_DRAIN', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await openPage(ctx, baseUrl);
    zaiHandler = drainStream;
    state.hangLogError = true;
    events.length = 0;
    logErrorRequests.length = 0; // counter tích lũy từ case U1 — phải reset mới đợi đúng request của case này
    await ask(p, 'Phân tích tài lộc năm 2026 của tôi'); // non-trivial, non-synthesis → toolsOn=true
    await p.waitForFunction(() => { const b = document.querySelector('#chat-log .msg-assistant:last-of-type .msg-text'); return b && /tài lộc khởi đầu/.test(b.innerText); }, null, { timeout: 15000 });
    // đợi execTool BẮT ĐẦU gọi /api/log-error (request bị treo 6s) = cửa sổ drain mở;
    // phải xảy ra SAU khi stream round-1 xong (tool_call @~1.3s) để abort không đánh vào round-1 reader
    const gotLogReq = await waitEvent(() => logErrorRequests.length >= 1, 15000);
    assert.ok(gotLogReq, 'H3_STOP_DRAIN drain window: /api/log-error must arrive (tool round hung 6s)');
    await submitDate(p, '1985-03-03'); // run() abort + reset chat — drain (execTool) vẫn kẹt
    await p.waitForFunction(() => (document.querySelector('#ai-chart-ctx .ai-ctx-active')?.innerText || '').includes('1985'), null, { timeout: 30000 });
    const btnTxt = await p.evaluate(() => document.getElementById('ask-btn')?.textContent || '');
    assert.equal(btnTxt, '⏹ Dừng', 'H3_STOP_DRAIN guard: Dừng button must still be active inside the drain window — got: ' + btnTxt);
    await p.click('#ask-btn'); // bấm Dừng trong drain — KHÔNG được ghi đè 'user' lên 'chart_change'
    // đợi event ai_chat của nhánh throw (drain 6s → streamRound kế reject ngay vì signal đã aborted)
    const got = await waitEvent(() => events.some((e) => e.type === 'ai_chat'), 20000);
    await p.waitForTimeout(800);
    const evs = events.filter((e) => e.type === 'ai_chat');
    R.cases.H3_STOP_DRAIN = { events: evs.map((e) => e.data), btnTxtAtDrain: btnTxt, cardInDom: await p.evaluate(() => document.querySelectorAll('#chat-log .ai-err-card').length) };
    releasePendingLog();
    assert.ok(got && evs.length >= 1, 'H3_STOP_DRAIN: expected an ai_chat event from the throw path (drain window)');
    const ev = evs[0];
    assert.equal(ev.data.stoppedBy, 'chart_change', `H3_STOP_DRAIN: stop during drain after chart change must keep stoppedBy=chart_change — got ${ev.data.stoppedBy} (user overwrote it)`);
    assert.equal(ev.data.userStopped, false, 'H3_STOP_DRAIN: userStopped must stay false — the chart change wins over the late Dừng click');
    assert.equal(R.cases.H3_STOP_DRAIN.cardInDom, 0, 'H3_STOP_DRAIN: no «Đã tạm dừng» card may land in the new chart chat-log');
    await ctx.close();
  });

  // ==================== LOW v2 — Xoá hội thoại giữa stream rồi đổi lá ====================
  // stream đang chạy → bấm #ai-chat-clear (phải abort với lý do 'clear') → submit lá B
  // → localStorage KHÔNG được chứa Q/A lá cũ; có ai_chat stoppedBy='clear'
  await caseRun('CLEAR_RESET', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await openPage(ctx, baseUrl);
    zaiHandler = stopStream; // 14 × 700ms ≈ 9.8s
    events.length = 0;
    await ask(p, Q_A);
    await p.waitForFunction(() => { const b = document.querySelector('#chat-log .msg-assistant:last-of-type .msg-text'); return b && /đoạn chữ số/.test(b.innerText); }, null, { timeout: 15000 });
    await p.click('#ai-chat-clear'); // xoá hội thoại GIỮA stream
    await p.waitForTimeout(400);
    await submitDate(p, '1985-03-03'); // đổi lá — run() phải reset chat thật (không bị _skipChatReset chặn)
    await p.waitForFunction(() => (document.querySelector('#ai-chart-ctx .ai-ctx-active')?.innerText || '').includes('1985'), null, { timeout: 30000 });
    await waitAskIdle(p, 30000);
    await p.waitForTimeout(1200); // đợi mọi finally ghi localStorage
    const ls = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('bazi-chat') || 'null'); } catch (_) { return null; } });
    const evs = events.filter((e) => e.type === 'ai_chat');
    R.cases.CLEAR_RESET = { localStorage: (ls || []).map((m) => (m.content || '').slice(0, 60)), events: evs.map((e) => e.data) };
    assert.ok(!JSON.stringify(ls || []).includes('15/06/1990'), 'CLEAR_RESET: localStorage must not contain old-chart Q/A after clear + chart switch — got: ' + JSON.stringify(ls || []).slice(0, 250));
    assert.ok(evs.some((e) => e.data && e.data.stoppedBy === 'clear'), 'CLEAR_RESET: expect ai_chat event with stoppedBy=clear — got: ' + JSON.stringify(evs.map((e) => e.data)).slice(0, 300));
    assert.equal(await p.evaluate(() => document.querySelectorAll('#chat-log .ai-err-card').length), 0, 'CLEAR_RESET: no abort card may land in the new chart chat-log');
    await ctx.close();
  });

  if (pageErrors.length) R.failures.push('pageerror/console.error: ' + pageErrors.slice(0, 6).join(' || '));
  if (R.failures.length) {
    R.ok = false;
    console.error('\n❌ WP5 MAIN-FLOW FAILED — ' + R.failures.length + ' failure(s):\n' + R.failures.map((f, i) => `  ${i + 1}. ${f}`).join('\n'));
    throw new Error(R.failures[0]);
  }
  R.ok = true;
  console.log('\n✅ ALL WP5 MAIN-FLOW GATES PASSED (H3 H8 L4 U1 U2 U3 PHASE2 G4 CHIP_SOFT CHIP_SOFT_TEXT)');
} catch (e) {
  if (R.ok !== true) { R.ok = false; if (!R.failures.length) R.failures.push(String((e && e.message) || e)); R.error = String((e && e.stack) || e); console.error('\n❌ WP5 MAIN-FLOW FAILED:', R.error); }
} finally {
  R.pageErrors = pageErrors.slice(-12);
  R.elapsedMs = Date.now() - t0;
  console.log('\n[wp5 result] ' + JSON.stringify(R));
  try { await browser?.close(); } catch (_) {}
  releasePendingLog(); // mở khoá mọi request log-error đang treo — socket không giữ server.close
  await sleep(150);
  if (server) await new Promise((r) => server.close(r)); // tắt đúng server mình bật (PID trong server-wp5.pid)
  process.exit(R.ok ? 0 : 1);
}
