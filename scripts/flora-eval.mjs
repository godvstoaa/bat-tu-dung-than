// ============================================================================
//  CHẠY MỘT ĐOẠN JS TRONG GAME ĐANG CHẠY (đã qua cổng, cảnh đã dựng) và in kết quả JSON — dùng để đo,
//  dò mà không phải sửa game:  node scripts/flora-eval.mjs <url> <file.js>
//  <file.js> = MÃ của một hàm async TỰ CHỨA (được chuyển nguyên văn vào trang — không import gì), viết
//  `export default async () => {...}` hoặc chỉ `async () => {...}`. Đọc như văn bản nên để ở đâu cũng chạy.
// ============================================================================
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5305/game.html';
const file = argv.find((a) => a.endsWith('.js') || a.endsWith('.mjs'));
if (!file) { console.error('thiếu <file.js>'); process.exit(2); }
const fn = new Function(`return (${readFileSync(file, 'utf8').replace(/\bexport\s+default\s+/, '').replace(/;\s*$/, '')})`)();

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const page = await (await browser.newContext({ viewport: { width: Number(process.env.W || 1280), height: Number(process.env.H || 720) } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
try {
  await page.goto(URL_, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#hq-gate button', { timeout: 120000 });
  if (await page.$('#hq-gate input[name=date]')) {
    const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
    if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
  }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
  await go.first().waitFor({ timeout: 30000 }); await go.first().click();
  await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 }); // có renderer VÀ màn nạp đã ẩn (màn nạp bị ẩn một tích tắc ngay sau cú bấm cổng)
  await page.waitForTimeout(Number(process.env.SETTLE || 2500));
  const out = await page.evaluate(fn);
  console.log(JSON.stringify(out, null, 1));
} catch (e) { console.error('LỖI:', e.message); errs.push('fatal: ' + e.message); }
if (errs.length) console.error('lỗi trang:', errs.slice(0, 8).join(' | '));
await browser.close();
