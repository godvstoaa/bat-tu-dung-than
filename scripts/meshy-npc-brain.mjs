// 20 phút mô phỏng (đợt 5d: 10 phút cho entropy từng rig dao động ±0,3 giữa các lần — cổng đo nhiễu; ngưỡng giữ nguyên)
// Đo A/B não chọn dáng đứng NPC (characters.js › vary, manifest MESHY-CREDIT §7.5): globalThis.__npcBrainOff = true (cách cũ) vs não mới.
// Trong game thật (vite dev --port, mặc định 5180): 8 rig cũ × 3 bản = 24 người chạy XEN KẼ cùng đồng hồ mô phỏng (dt 0,1 s, 10 phút).
// Đo: entropy dáng từng rig (mẫu 1 s) · cặp đổi sang CÙNG clip trong CÙNG bước · % thời gian một cặp cùng rig đứng cùng clip ·
// số phút trung bình trước khi một người lặp lại đúng kiểu vừa làm 2 lần trước.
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
await page.evaluate(async (rigs) => { const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => /\/src\/game\/characters\.js/.test(u)) || '/src/game/characters.js'; const C = await import(url); const chs = []; for (const id of rigs) chs.push(await C.createCharacter(id)); await new Promise((r) => setTimeout(r, 12000)); for (const c of chs) c.dispose(); }, RIGS); // làm nóng .anim/.anim2
const res = {};
for (const mode of ['cu', 'moi']) {
  res[mode] = await page.evaluate(async ([rigs, off]) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => /\/src\/game\/characters\.js/.test(u)) || '/src/game/characters.js';
    const C = await import(url);
    globalThis.__npcBrainOff = off;
    const chs = []; for (const id of rigs) for (let k = 0; k < 3; k++) chs.push(await C.createCharacter(id));
    await new Promise((r) => setTimeout(r, 6000));
    const st0 = { ...C.npcBrainStats }; const clips = chs.map((c) => Object.keys(c.actions).length);
    const cnt = chs.map(() => ({})), prev = chs.map(() => null), hist = chs.map(() => []);
    let sameSwitch = 0, sameTime = 0, pairT = 0, repeats = 0, switches = 0; const t0 = performance.now();
    for (let s = 0; s < 12000; s++) {
      globalThis.__nbClock = 10000 + s * 0.1;
      for (const ch of chs) ch.update(0.1);
      const now = chs.map((ch) => (ch.clipNow() || ['?'])[0]);
      const sw = [];
      now.forEach((n, i) => { if (n !== prev[i]) { if (prev[i] != null) { sw.push(i); switches++; const h = hist[i]; if (h.length >= 2 && h[h.length - 2] === n) repeats++; h.push(n); } else hist[i].push(n); prev[i] = n; } });
      for (let a = 0; a < sw.length; a++) for (let c = a + 1; c < sw.length; c++) if (now[sw[a]] === now[sw[c]]) sameSwitch++;
      if (s % 10 === 9) { now.forEach((n, i) => { cnt[i][n] = (cnt[i][n] || 0) + 1; }); for (let i = 0; i < chs.length; i += 3) for (const [x, y] of [[i, i + 1], [i, i + 2], [i + 1, i + 2]]) { pairT++; if (now[x] === now[y]) sameTime++; } }
    }
    const ms = performance.now() - t0;
    globalThis.__nbClock = undefined; globalThis.__npcBrainOff = false;
    const H = {};
    rigs.forEach((id, r) => { const m = {}; for (let k = 0; k < 3; k++) for (const [n, v] of Object.entries(cnt[r * 3 + k])) m[n] = (m[n] || 0) + v; const N = Object.values(m).reduce((a, v) => a + v, 0); H[id] = +(-Object.values(m).reduce((h, v) => h + (v / N) * Math.log2(v / N), 0)).toFixed(3); });
    const st1 = C.npcBrainStats;
    for (const ch of chs) ch.dispose();
    return { clipsMin: Math.min(...clips), clipsMax: Math.max(...clips), H, sameSwitchPerMin: +(sameSwitch / 20).toFixed(2), sameTimePct: +((100 * sameTime) / pairT).toFixed(1), abaRepeatPct: +((100 * repeats) / switches).toFixed(1), switches, msPerCharStep: +(ms / 12000 / chs.length).toFixed(4), brain: { decisions: st1.decisions - st0.decisions, gestures: st1.gestures - st0.gestures, syncAvoided: st1.syncAvoided - st0.syncAvoided } };
  }, [RIGS, mode === 'cu']);
}
const rows = RIGS.map((id) => ({ id, cu: res.cu.H[id], moi: res.moi.H[id], tang: +(res.moi.H[id] - res.cu.H[id]).toFixed(3) }));
console.table(rows);
const out = { cu: { ...res.cu, H: undefined }, moi: { ...res.moi, H: undefined }, meanCu: +(rows.reduce((s, r) => s + r.cu, 0) / 8).toFixed(3), meanMoi: +(rows.reduce((s, r) => s + r.moi, 0) / 8).toFixed(3), errs };
console.log(JSON.stringify(out, null, 1));
const chk = (ok, t) => console.log((ok ? 'ĐẠT ' : 'TRƯỢT') + '  ' + t);
chk(res.moi.brain.decisions > 0, 'cổng não mới chạy thật (decisions > 0)');
chk(res.moi.sameSwitchPerMin <= 0.5 * res.cu.sameSwitchPerMin, 'cặp đổi sang cùng clip cùng bước giảm ≥ 50 % so với cách cũ');
chk(res.cu.clipsMin === res.moi.clipsMin && res.cu.clipsMax === res.moi.clipsMax, 'hai lượt có cùng số clip (so công bằng)');
chk(res.moi.sameTimePct < res.cu.sameTimePct, '% thời gian cặp cùng rig đứng cùng clip giảm');
chk(res.moi.abaRepeatPct < res.cu.abaRepeatPct, 'lặp kiểu A-B-A giảm');
chk(rows.every((r) => r.moi >= r.cu - 0.05), 'entropy từng rig không giảm');
chk(res.moi.msPerCharStep < 0.05, 'chi phí < 0,05 ms / người / bước');
await b.close();
