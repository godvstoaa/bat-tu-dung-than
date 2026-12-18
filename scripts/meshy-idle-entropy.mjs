// Đo entropy dáng đứng của 8 rig cũ TRƯỚC (globalThis.__noAnim2 = true) / SAU khi có <rig>.anim2.glb (manifest MESHY-CREDIT §6 goal 2: tăng ≥ 0,5 bit).
// Trong game thật (vite dev cổng --port, mặc định 5180): tạo 3 bản mỗi rig, chạy vary/mixer bằng dt cố định 0,1 s × 6 000 bước (10 phút), lấy mẫu clipNow mỗi 1 s.
import { chromium } from 'playwright';
const PORT = +(process.argv.find((a, i) => process.argv[i - 1] === '--port') || 5180);
const RIGS = ['hero_m', 'hero_f', 'master', 'npc_villager', 'npc_merchant', 'npc_lao', 'npc_ba', 'npc_nu'];
const b = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await page.goto(`http://localhost:${PORT}/game.html`, { waitUntil: 'domcontentloaded', timeout: 240000 });
await page.waitForSelector('#hq-gate button', { timeout: 120000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 240000 });
await page.waitForTimeout(5000);
// làm nóng: tải sẵn .anim + .anim2 mọi rig (lượt «trước» không bị thiếu .anim vì tải chậm)
await page.evaluate(async (rigs) => { const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => /\/src\/game\/characters\.js/.test(u)) || '/src/game/characters.js'; const C = await import(url); const chs = []; for (const id of rigs) chs.push(await C.createCharacter(id)); await new Promise((r) => setTimeout(r, 10000)); for (const c of chs) c.dispose(); }, RIGS);
const res = {};
for (const mode of ['truoc', 'sau']) {
  res[mode] = await page.evaluate(async ([rigs, off]) => {
    globalThis.__noAnim2 = off;
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => /\/src\/game\/characters\.js/.test(u)) || '/src/game/characters.js';
    const C = await import(url); const out = {};
    for (const id of rigs) {
      const chs = []; for (let k = 0; k < 3; k++) chs.push(await C.createCharacter(id));
      await new Promise((r) => setTimeout(r, 2500)); // chờ .anim / .anim2 gắn vào mixer
      const cnt = {}; let n = 0;
      for (const ch of chs) for (let s = 0; s < 6000; s++) { ch.update(0.1); if (s % 10 === 9) { const c = ch.clipNow(); if (c) { cnt[c[0]] = (cnt[c[0]] || 0) + 1; n++; } } }
      const H = -Object.values(cnt).reduce((h, v) => h + (v / n) * Math.log2(v / n), 0);
      out[id] = { H: +H.toFixed(3), kinds: Object.keys(cnt).length, clips: Object.keys(chs[0].actions).length, n };
      for (const ch of chs) ch.dispose();
    }
    globalThis.__noAnim2 = false; return out;
  }, [RIGS, mode === 'truoc']);
}
const rows = RIGS.map((id) => ({ id, truoc: res.truoc[id].H, sau: res.sau[id].H, tang: +(res.sau[id].H - res.truoc[id].H).toFixed(3), kieuTruoc: res.truoc[id].kinds, kieuSau: res.sau[id].kinds, clipTruoc: res.truoc[id].clips, clipSau: res.sau[id].clips }));
console.table(rows);
const mean = (k) => +(rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(3);
const minInc = Math.min(...rows.map((r) => r.tang));
console.log(JSON.stringify({ meanTruoc: mean('truoc'), meanSau: mean('sau'), meanTang: mean('tang'), minTang: minInc, errs }));
console.log((mean('tang') >= 0.5 ? 'ĐẠT' : 'TRƯỢT') + '  entropy dáng đứng trung bình tăng ≥ 0,5 bit');
await b.close();
