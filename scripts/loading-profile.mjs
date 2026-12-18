// ============================================================================
//  PROFILE CPU LÚC VÀO GAME (việc «tốc độ vào game», FEEDBACK_LOG 25/11): ghi mẫu CPU từ cú bấm
//  «Bước qua cổng» tới khi màn chờ ẩn, in các hàm tốn tự-thời gian nhiều nhất và việc dài theo giai đoạn.
//    node scripts/loading-profile.mjs <url> <outPrefix> [desktop|mobile]
//  → <outPrefix>.cpuprofile (mở được bằng DevTools → Performance → Load profile) + <outPrefix>.txt
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const argv = process.argv.slice(2);
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5308/game.html';
import { existsSync } from 'node:fs';
// tiền tố ra: hoặc `<tiền tố>.cpuprofile` / `.txt`, hoặc tiền tố trần (26/11: trước đây tiền tố trần bị bỏ qua → rơi về đường dẫn
// mặc định và ĐÈ file profile cũ của đợt trước). Đã có file rồi thì từ chối, trừ khi FORCE=1 — không đè số đo của đợt khác.
const OUT = argv.find((a) => a.endsWith('.cpuprofile') || a.endsWith('.txt'))?.replace(/\.(cpuprofile|txt)$/, '')
  || argv.slice(1).find((a) => !a.startsWith('http') && a !== 'desktop' && a !== 'mobile' && !a.endsWith('.json'))
  || 'output/flora-char-2026-11-25/loading/profile';
if (!process.env.FORCE && existsSync(`${OUT}.cpuprofile`)) { console.error(`đã có ${OUT}.cpuprofile — không đè (FORCE=1 để ghi lại)`); process.exit(2); }
const PROFILE = argv.find((a) => a === 'desktop' || a === 'mobile') || 'desktop';
mkdirSync(dirname(OUT), { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const ctx = await browser.newContext({ viewport: PROFILE === 'mobile' ? { width: 390, height: 844 } : { width: 1280, height: 720 }, deviceScaleFactor: PROFILE === 'mobile' ? 3 : 1, isMobile: PROFILE === 'mobile', hasTouch: PROFILE === 'mobile',
  userAgent: PROFILE === 'mobile' ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' : undefined });
await ctx.route(/\/(api|ws)\//, (r) => r.abort());
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
if (PROFILE === 'mobile') {
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
}
await page.goto(URL_, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 180000 });
if (await page.$('#hq-gate input[name=date]')) {
  const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
  if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
}
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
await go.first().waitFor({ timeout: 60000 });
await page.evaluate(() => { window.__stages = []; window.__sT0 = performance.now(); const mo = new MutationObserver(() => { const l = document.getElementById('hq-loading'); window.__stages.push([Math.round(performance.now() - window.__sT0), (l?.innerText || '').replace(/\s+/g, ' ').slice(0, 40)]); }); mo.observe(document.getElementById('hq-loading'), { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] }); });
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
const tClick = Date.now();
await go.first().click().catch(() => {});
await page.waitForFunction(() => { const l = document.getElementById('hq-loading'), f = document.querySelector('.hq-loadfx'); return l?.hidden && (!f || f.hidden); }, null, { timeout: 400000 }).catch(() => {});
const waitMs = Date.now() - tClick;
const { profile } = await cdp.send('Profiler.stop');
const stages = await page.evaluate(() => window.__stages);
writeFileSync(`${OUT}.cpuprofile`, JSON.stringify(profile));

// tự-thời gian theo hàm
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
const self = new Map(), total = new Map();
const dt = profile.timeDeltas; let idle = 0;
for (let i = 0; i < profile.samples.length; i++) {
  const n = byId.get(profile.samples[i]), cf = n.callFrame, d = dt[i] || 0;
  const key = `${cf.functionName || '(ẩn danh)'} @ ${(cf.url || '').split('/').pop().split('?')[0]}:${cf.lineNumber + 1}`;
  if (/\(idle\)/.test(cf.functionName) || /program|garbage collector/i.test(cf.functionName) && false) { idle += d; continue; }
  self.set(key, (self.get(key) || 0) + d);
}
// tổng theo URL
const byFile = new Map();
for (const [k, v] of self) { const f = k.split(' @ ')[1] || '?'; byFile.set(f, (byFile.get(f) || 0) + v); }
// thời gian GỒN (inclusive) theo hàm — mỗi mẫu cộng cho mọi tổ tiên một lần → biết ai gọi mergeGeometries nhiều nhất
const parentOf = new Map(); for (const n of profile.nodes) for (const c of n.children || []) parentOf.set(c, n.id);
const incl = new Map();
for (let i = 0; i < profile.samples.length; i++) {
  const d = dt[i] || 0; if (!d) continue; const seen = new Set(); let id = profile.samples[i];
  while (id != null && !seen.has(id)) { seen.add(id); const cf = byId.get(id).callFrame; const key = `${cf.functionName || '(ẩn danh)'} @ ${(cf.url || '').split('/').pop().split('?')[0]}:${cf.lineNumber + 1}`; incl.set(key, (incl.get(key) || 0) + d); id = parentOf.get(id); }
}
const lines = [];
lines.push(`profile ${PROFILE} · chờ sau bấm ${waitMs} ms · mẫu ${profile.samples.length} · idle ${idle} ms`);
lines.push('— giai đoạn (ms sau cú bấm, tính theo đồng hồ trang) —');
for (let i = 0; i < stages.length; i++) lines.push(`  ${String(stages[i][0]).padStart(7)}  ${stages[i][1]}`);
lines.push('— 30 hàm tốn tự-thời gian nhiều nhất (ms) —');
for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 30)) lines.push(`  ${String(Math.round(v / 1000)).padStart(7)}  ${k}`);
lines.push('— theo file (ms tự-thời gian) —');
for (const [k, v] of [...byFile].sort((a, b) => b[1] - a[1]).slice(0, 14)) lines.push(`  ${String(Math.round(v / 1000)).padStart(7)}  ${k}`);
lines.push('— 34 hàm của game tốn thời gian GỒN nhiều nhất (ms, không tính thư viện three) —');
for (const [k, v] of [...incl].filter(([k]) => !/BufferGeometryUtils|@\s:0|three\.module/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 34)) lines.push(`  ${String(Math.round(v / 1000)).padStart(7)}  ${k}`);
writeFileSync(`${OUT}.txt`, lines.join('\n'));
console.log(lines.join('\n'));
await browser.close();
