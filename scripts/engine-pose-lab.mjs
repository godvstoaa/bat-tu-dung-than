// ============================================================================
//  engine-pose-lab.mjs — chạy PHÒNG ĐO tư thế thủ tục (output/…/charfix/arms/engine/lab/lab.js) bằng Playwright.
//  Mỗi tổ hợp (rig × nguồn mô hình × mã) = một trang; gọi window.__lab.run(<tư thế>) → ghi số đo (JSON) + ảnh (jpg).
//  Việc B đợt «tỉ lệ tay». CHỈ ĐỌC mô hình: cần server kiểm riêng đang chạy (cổng 5345):
//      node node_modules/vite/bin/vite.js --config scripts/engine-pose-vite.config.mjs --host 127.0.0.1 --port 5345 --strictPort
//  rồi:
//      node scripts/engine-pose-lab.mjs --port 5345 --rigs npc_nu --variants orig-old,cand-old,orig-new,cand-new --tag b1
//        --variants  <nguồn>-<mã>   nguồn: orig = public/models (BẢN GỐC) · cand = bản ỨNG VIÊN (header x-char-preview)
//                      mã: old = bản sao nguồn trước khi sửa · new = src/game đang có
//        --poses    all | danh sách cách dấu phẩy
//        --noimg    không ghi ảnh (chỉ số đo — dùng cho rig không đổi)
//        --ref      nhãn của lần chạy có số đo rig GỐC để vẽ điểm đánh dấu (mặc định: nhãn hiện tại, thiếu thì tìm lần gần nhất)
//  MỘT trình duyệt headless tại một thời điểm; tắt ngay khi xong.
// ============================================================================
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LABDIR = path.join(ROOT, 'output/flora-char-2026-11-25/charfix/arms/engine/lab');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const PORT = +flag('--port', 5345);
const RIGS = flag('--rigs', 'npc_nu').split(',').map((s) => s.trim()).filter(Boolean);
const VARIANTS = flag('--variants', 'orig-old,cand-old,orig-new,cand-new').split(',').map((s) => s.trim()).filter(Boolean);
const TAG = flag('--tag', 'run');
const ONLY = flag('--poses', 'all');
const IMG = !args.includes('--noimg');
const REFTAG = flag('--ref', TAG);
const URL_ = `http://127.0.0.1:${PORT}/output/flora-char-2026-11-25/charfix/arms/engine/lab/index.html`;
const OUT = path.join(LABDIR, TAG);
fs.mkdirSync(OUT, { recursive: true });
const list = (p) => (fs.existsSync(p) ? fs.readdirSync(p).filter((f) => f.endsWith('.json')) : []);
const refOf = (rig) => {
  const tags = [REFTAG, ...fs.readdirSync(LABDIR).filter((d) => fs.statSync(path.join(LABDIR, d)).isDirectory()).map((d) => ({ d, t: fs.statSync(path.join(LABDIR, d)).mtimeMs })).sort((a, b) => b.t - a.t).map((o) => o.d)];
  for (const t of tags) { const f = path.join(LABDIR, t, `data-${rig}-orig-old.json`); if (fs.existsSync(f)) return { tag: t, json: JSON.parse(fs.readFileSync(f, 'utf8')) }; }
  return null;
};
const NOISE = /favicon|net::ERR_|WebSocket|ws:\/\/|status of 5\d\d|Failed to load resource|ERR_BLOCKED_BY_CLIENT/;
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
let bad = 0;
try {
  for (const rig of RIGS) {
    for (const variant of VARIANTS) {
      const [models, mod] = variant.split('-');
      const refNow = refOf(rig); // tính TRƯỚC MỖI biến thể: biến thể sau có ngay số đo rig gốc của chính lần chạy này để vẽ điểm đánh dấu
      const context = await browser.newContext({ viewport: { width: 520, height: 600 }, extraHTTPHeaders: models === 'cand' ? { 'x-char-preview': 'candidate' } : {} });
      await context.addInitScript((r) => {
        // nhịp ngẫu nhiên của engine GHIM theo hạt giống (thời điểm clip, hipRest đo lúc tạo nhân vật…) → rig gốc và ứng viên đo trên cùng một tư thế nền
        let s = 20261127; Math.random = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
        window.__labRef = r;
      }, refNow ? refNow.json.poses : null);
      const ref = refNow;
      const page = await context.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push('pageerror: ' + String(e.message).slice(0, 300)));
      page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
      page.on('requestfailed', (r) => errs.push('requestfailed: ' + r.url().slice(0, 160) + ' ' + (r.failure()?.errorText || '')));
      const rec = { rig, models, mod, lab: models === 'cand' ? 'ứng viên' : 'gốc', refTag: ref?.tag || null, started: new Date().toISOString(), poses: {} };
      try {
        await page.goto(`${URL_}?rig=${rig}&mod=${mod}&lab=${encodeURIComponent(rec.lab)}`, { waitUntil: 'commit', timeout: 120000 });
        await page.waitForFunction(() => window.__lab?.ready === true, null, { timeout: 180000 });
        rec.info = await page.evaluate(() => window.__lab.info);
        const names = ONLY === 'all' ? rec.info.names : ONLY.split(',').map((s) => s.trim()).filter((n) => rec.info.names.includes(n));
        const dir = path.join(OUT, `${rig}-${variant}`); if (IMG) fs.mkdirSync(dir, { recursive: true });
        for (const name of names) {
          const r = await page.evaluate((n) => window.__lab.run(n), name);
          if (IMG) for (const [v, url] of Object.entries(r.jpg)) fs.writeFileSync(path.join(dir, `${name}-${v}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
          rec.poses[name] = { ...r.data, jpg: IMG ? Object.keys(r.jpg) : [] };
        }
        rec.glbs = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => /\.glb/.test(e.name)).map((e) => ({ file: e.name.replace(/^.*\/models\//, '').replace(/[?#].*$/, ''), bytes: e.encodedBodySize || e.transferSize || 0 })));
        rec.pageErrs = await page.evaluate(() => window.__lab.errs());
        rec.ok = true;
      } catch (e) {
        rec.ok = false; rec.error = String(e?.message || e).slice(0, 400); bad++;
        console.log(`LỖI ${rig} ${variant}: ${rec.error}`);
      }
      rec.errors = [...errs, ...(rec.pageErrs || [])].filter((e) => !NOISE.test(e));
      if (rec.errors.length) bad++;
      delete rec.pageErrs;
      const a = rec.poses?.seat_calm?.arm || rec.poses?.[Object.keys(rec.poses)[0]]?.arm;
      console.log(`${rig} · ${variant}: ${Object.keys(rec.poses).length} tư thế · tay R ${a ? (a.R.L1 * 100).toFixed(2) + '/' + (a.R.L2 * 100).toFixed(2) : '?'} cm · clip ${rec.info?.clips?.length ?? '?'} · lỗi trang ${rec.errors.length}` + (rec.errors.length ? ' · ' + rec.errors.slice(0, 2).join(' | ') : ''));
      fs.writeFileSync(path.join(OUT, `data-${rig}-${variant}.json`), JSON.stringify(rec));
      await context.close();
    }
  }
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
