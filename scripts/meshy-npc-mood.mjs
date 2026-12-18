// Tâm trạng + nhận thức NPC người (characters.js › perceive, manifest MESHY-CREDIT §7.6, luật §3.2–3.3).
// đợt 5b: thêm va (0,5 m), chạy vụt (4,5 m/s), bỏ đi, lây cảm xúc — 6 loại sự kiện (evP / evR).
// 8 thương nhân (E 0,75) + 8 thầy (E 0,3) đứng vòng tròn 12 m; người chơi (setViewer) đi tới từng người tới 3 m, đứng 12 s, đi tiếp; 10 phút mô phỏng.
// Đo: số lần nhận thức / phản ứng / bỏ qua · độ trễ phản ứng (sd) · cặp phản ứng cùng bước · tỉ lệ cử chỉ theo tính cách ·
// JS divergence phân bố việc giữa hai nhóm · biên độ tâm trạng.
import { chromium } from 'playwright';
const PORT = +(process.argv.find((a, i) => process.argv[i - 1] === '--port') || 5180);
const b = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await page.goto(`http://localhost:${PORT}/game.html`, { waitUntil: 'domcontentloaded', timeout: 240000 });
await page.waitForSelector('#hq-gate button', { timeout: 120000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 240000 });
await page.waitForTimeout(4000);
const r = await page.evaluate(async () => {
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((u) => /\/src\/game\/characters\.js/.test(u)) || '/src/game/characters.js';
  const C = await import(url); const V3 = window.__hq.renderer.camera.position.constructor;
  const rigs = []; for (let i = 0; i < 16; i++) rigs.push(i % 2 ? 'master' : 'npc_merchant');
  const chs = []; for (const id of rigs) chs.push(await C.createCharacter(id));
  // chờ tới khi MỌI người có clip .anim2 (breathe) — chờ cố định 12 s từng làm 2/5 lần đo chỉ có 8 clip gốc → JSD 0,16 giả
  let waited = 0; while (waited < 90000 && !chs.every((c) => c.has('breathe'))) { await new Promise((res) => setTimeout(res, 1000)); waited += 1000; }
  await new Promise((res) => setTimeout(res, 2000)); const allClips = chs.every((c) => c.has('breathe'));
  const OX = 5000, OZ = 5000; // xa thành phố: chỉ đo não
  chs.forEach((c, i) => { const a = (i / 16) * Math.PI * 2; c.obj.position.set(OX + Math.cos(a) * 12, 0, OZ + Math.sin(a) * 12); c.obj.updateMatrixWorld(true); });
  const st0 = JSON.parse(JSON.stringify(C.npcBrainStats));
  const acts = [{}, {}], gest = [0, 0], prev = chs.map(() => null); let reactSame = 0, prevReacted = st0.reacted; const moodMin = [9, 9], moodMax = [-9, -9];
  const ONCE = new Set(['bow', 'wave', 'hello', 'pick', 'agree', 'scratch', 'hip', 'listen', 'shrug', 'pickup', 'rub', 'salute', 'vai', 'fan', 'hawk', 'pant', 'gawk', 'inspect']);
  const vp = new V3();
  for (let s = 0; s < 6000; s++) {
    const t = s * 0.1; globalThis.__nbClock = 30000 + t;
    // người chơi: 36 s mỗi người (đi 8 s, dừng 12 s ở 3 m, lùi ra 16 s)
    // ghé thứ 3 (k % 3 = 1): tới sát 0,5 m (va) · ghé thứ 4 (k % 4 = 2): rời đi bằng chạy vụt 4,5 m/s theo tiếp tuyến qua người kế bên
    const k = Math.floor(t / 36) % 16, ph = t % 36, a = (k / 16) * Math.PI * 2, stop = k % 3 === 1 ? 0.5 : 3, rr = ph < 8 ? 6 - (ph / 8) * (6 - stop) : ph < 20 ? stop : stop + ((ph - 20) / 16) * (12 - stop);
    if (k % 4 === 2 && ph >= 20) { const R0 = 12 - stop, u = (ph - 20) * 4.5; vp.set(OX + Math.cos(a) * R0 - Math.sin(a) * u, 1.6, OZ + Math.sin(a) * R0 + Math.cos(a) * u); }
    else vp.set(OX + Math.cos(a) * (12 - rr), 1.6, OZ + Math.sin(a) * (12 - rr));
    C.setViewer(vp); globalThis.__nbPlayer = vp;
    for (const c of chs) c.update(0.1);
    const rNow = C.npcBrainStats.reacted; if (rNow - prevReacted > 1) reactSame += rNow - prevReacted - 1; prevReacted = rNow;
    chs.forEach((c, i) => { const n = c.clipNow()?.[0] || '?', g = i % 2; if (n !== prev[i] && ONCE.has(n)) gest[g]++; prev[i] = n; if (s % 10 === 9) { acts[g][n] = (acts[g][n] || 0) + 1; const m = c.mood(); moodMin[g] = Math.min(moodMin[g], m.A); moodMax[g] = Math.max(moodMax[g], m.A); } });
  }
  globalThis.__nbClock = undefined; globalThis.__nbPlayer = undefined;
  const st1 = C.npcBrainStats; const delays = st1.delays.slice(st0.delays.length);
  const mean = delays.reduce((x, y) => x + y, 0) / (delays.length || 1), sd = Math.sqrt(delays.reduce((x, y) => x + (y - mean) ** 2, 0) / (delays.length || 1));
  const keys = [...new Set([...Object.keys(acts[0]), ...Object.keys(acts[1])])], N = acts.map((a) => Object.values(a).reduce((x, y) => x + y, 0));
  const P = keys.map((k) => (acts[0][k] || 0) / N[0]), Q = keys.map((k) => (acts[1][k] || 0) / N[1]), M = P.map((p, i) => (p + Q[i]) / 2);
  const kl = (A, B) => A.reduce((x, a, i) => x + (a > 0 ? a * Math.log2(a / B[i]) : 0), 0);
  const traits = [chs[0].mood(), chs[1].mood()];
  for (const c of chs) c.dispose();
  return { perceived: st1.perceived - st0.perceived, reacted: st1.reacted - st0.reacted, ignored: st1.ignored - st0.ignored, delayMean: +mean.toFixed(2), delaySd: +sd.toFixed(2), delayMin: Math.min(...delays), delayMax: Math.max(...delays), reactSameStep: reactSame,
    gesturesMerchant: gest[0], gesturesMaster: gest[1], allClips, waited, jsd: +(0.5 * kl(P, M) + 0.5 * kl(Q, M)).toFixed(3), top: acts.map((a, g) => Object.entries(a).sort((x, y) => y[1] - x[1]).slice(0, 9).map(([k, v]) => k + ':' + (v / N[g] * 100).toFixed(0))), arousalRange: { merchant: [moodMin[0], moodMax[0]], master: [moodMin[1], moodMax[1]] }, traits,
    evP: Object.fromEntries(Object.entries(st1.evP).map(([k, v]) => [k, v - (st0.evP[k] || 0)])), evR: Object.fromEntries(Object.entries(st1.evR).map(([k, v]) => [k, v - (st0.evR[k] || 0)])) };
});
console.log(JSON.stringify({ ...r, errs }, null, 1));
const chk = (ok, t) => console.log((ok ? 'ĐẠT ' : 'TRƯỢT') + '  ' + t);
chk(r.allClips, `mọi nhân vật đủ clip .anim2 trước khi đo (chờ ${r.waited / 1000} s)`);
chk(r.perceived > 0 && r.reacted > 0, 'cổng nhận thức chạy thật (perceived, reacted > 0)');
chk(r.ignored > 0, 'có người tự quyết KHÔNG phản ứng');
chk(r.delaySd >= 0.2, 'độ trễ phản ứng trải ra (sd ≥ 0,2 s)');
chk(r.reactSameStep <= 2, 'không cả dàn phản ứng cùng bước (≤ 2 lần trong 10 phút)');
chk(r.gesturesMerchant >= 1.5 * r.gesturesMaster, 'thương nhân (hướng ngoại) cử chỉ ≥ 1,5× thầy (điềm tĩnh)');
chk(r.jsd >= 0.1, 'phân bố việc hai tính cách khác nhau (JS divergence ≥ 0,1 bit)');
chk(r.arousalRange.merchant[1] - r.arousalRange.merchant[0] > 0.15, 'tâm trạng thật sự dao động theo sự kiện (biên độ A > 0,15)');
chk(Object.values(r.evR).filter((v) => v > 0).length >= 5, `≥ 5 loại sự kiện có phản ứng thật (${Object.keys(r.evR).join(', ')})`);
chk((r.evR.touch || 0) / (r.evP.touch || 1) > (r.evR.greet || 0) / (r.evP.greet || 1), 'bị va phản ứng nhiều hơn được chào (tỉ lệ)');
chk(r.jsd >= 0.3, 'JS divergence giữ ≥ 0,3 bit (goal 4b)');
chk(errs.length === 0, '0 lỗi trang');
await b.close();
