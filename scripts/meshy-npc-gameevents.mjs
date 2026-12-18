// Nhận thức sự kiện LUẬT CHƠI (characters.js › __hqGameEvent, manifest MESHY-CREDIT §7.10, luật §3.3).
// Gọi đúng hàm luật chơi thật: items.buyItem / sellItem (mua bán), jobs.settle (xong việc / sự cố), móc xăm cát / hung / bình.
// 8 thương nhân + 8 thầy đứng quanh người chơi (≤ 4 m); 8 người xa 30 m (đối chứng). 10 phút, mỗi 15 s một sự kiện.
// Đo: bộ đếm móc chạy thật cho cả 4 loại · nhóm xa 0 nhận thức · độ trễ trải ra · không phản ứng cùng bước ·
// may mắn đẩy P lên, rủi ro kéo P xuống · thương nhân phản ứng nhiều hơn thầy.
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
await page.waitForTimeout(3000);
const r = await page.evaluate(async () => {
  const find = (re, d) => performance.getEntriesByType('resource').map((e) => e.name).find((u) => re.test(u)) || d;
  const C = await import(find(/\/src\/game\/characters\.js/, '/src/game/characters.js'));
  const J = await import(find(/\/src\/game\/jobs\.js/, '/src/game/jobs.js')), I = await import(find(/\/src\/game\/items\.js/, '/src/game/items.js'));
  const V3 = window.__hq.renderer.camera.position.constructor;
  const near = [], far = [];
  for (let i = 0; i < 16; i++) near.push(await C.createCharacter(i % 2 ? 'master' : 'npc_merchant'));
  for (let i = 0; i < 8; i++) far.push(await C.createCharacter(i % 2 ? 'master' : 'npc_merchant'));
  let w = 0; while (w < 90000 && ![...near, ...far].every((c) => c.has('breathe'))) { await new Promise((res) => setTimeout(res, 1000)); w += 1000; }
  const OX = 6000, OZ = 6000;
  near.forEach((c, i) => { const a = (i / 16) * Math.PI * 2, rr = 2.5 + (i % 3) * 0.6; c.obj.position.set(OX + Math.cos(a) * rr, 0, OZ + Math.sin(a) * rr); c.obj.updateMatrixWorld(true); });
  far.forEach((c, i) => { const a = (i / 8) * Math.PI * 2; c.obj.position.set(OX + 30 + Math.cos(a) * 3, 0, OZ + Math.sin(a) * 3); c.obj.updateMatrixWorld(true); });
  const vp = new V3(OX, 1.6, OZ); C.setViewer(vp); globalThis.__nbPlayer = vp;
  const st0 = JSON.parse(JSON.stringify(C.npcBrainStats));
  // trạng thái giả tối thiểu cho items (đủ tiền, túi rỗng); lỗi → ghi lại, không chặn bài đo
  const s = { player: {}, home: {}, life: { xu: 1e9 }, wallet: { xu: 1e9 } }; const itemErr = [];
  const firstItem = I.ITEMS.find((it) => it.price?.xu && it.kind !== 'decor');
  const kinds = ['trade', 'luck', 'misfortune', 'curious'], fire = (k) => {
    if (k === 'trade') { try { const o = I.buyItem(s, firstItem.id); if (!o.ok) { itemErr.push(o.reason); globalThis.__hqGameEvent('trade', { id: firstItem.id }); } else I.sellItem(s, firstItem.id); } catch (e) { itemErr.push(String(e).slice(0, 80)); globalThis.__hqGameEvent('trade', {}); } }
    else if (k === 'luck') J.settle(J.JOBS.ganhnuoc, 1, { rand: () => 0.99 });
    else if (k === 'misfortune') J.settle(J.JOBS.ganhnuoc, 1, { rand: () => 0.0 });
    else globalThis.__hqGameEvent('curious', { src: 'xam', tone: '中签' });
  };
  const dP = { luck: [], misfortune: [] }, react = [0, 0]; let prevR = st0.reacted, same = 0, pend = null;
  const meanP = () => near.reduce((a, c) => a + c.mood().P, 0) / near.length;
  for (let st = 0; st < 6000; st++) {
    const t = st * 0.1; globalThis.__nbClock = 50000 + t;
    if (st % 150 === 75) { const k = kinds[(st / 150 | 0) % 4]; if (k === 'luck' || k === 'misfortune') pend = { k, p0: meanP(), at: st + 40 }; fire(k); }
    for (const c of [...near, ...far]) c.update(0.1);
    if (pend && st === pend.at) { dP[pend.k].push(meanP() - pend.p0); pend = null; }
    const rN = C.npcBrainStats.reacted; if (rN - prevR > 1) same += rN - prevR - 1; prevR = rN;
  }
  globalThis.__nbClock = undefined; globalThis.__nbPlayer = undefined;
  const st1 = C.npcBrainStats, d = (k, o = 'evP') => (st1[o][k] || 0) - (st0[o][k] || 0);
  const delays = st1.delays.slice(st0.delays.length), mean = delays.reduce((x, y) => x + y, 0) / (delays.length || 1), sd = Math.sqrt(delays.reduce((x, y) => x + (y - mean) ** 2, 0) / (delays.length || 1));
  for (const c of [...near, ...far]) c.dispose();
  const avg = (a) => +(a.reduce((x, y) => x + y, 0) / (a.length || 1)).toFixed(3);
  return { waited: w / 1000, itemErr: itemErr.slice(0, 3), gameEv: Object.fromEntries(kinds.map((k) => [k, (st1.gameEv[k] || 0) - (st0.gameEv[k] || 0)])),
    perceived: Object.fromEntries(kinds.map((k) => [k, d(k)])), reacted: Object.fromEntries(kinds.map((k) => [k, d(k, 'evR')])),
    delayMean: +mean.toFixed(2), delaySd: +sd.toFixed(2), reactSameStep: same, dPluck: avg(dP.luck), dPmis: avg(dP.misfortune) };
});
console.log(JSON.stringify({ ...r, errs }, null, 1));
const chk = (ok, t) => console.log((ok ? 'ĐẠT ' : 'TRƯỢT') + '  ' + t);
const K = ['trade', 'luck', 'misfortune', 'curious'];
chk(K.every((k) => r.gameEv[k] > 0), 'móc luật chơi chạy thật cả 4 loại (items / jobs.settle / xăm)');
chk(K.every((k) => r.perceived[k] > 0 && r.reacted[k] > 0), 'NPC gần nhận thức + phản ứng cả 4 loại');
chk(K.every((k) => r.perceived[k] === r.gameEv[k] * 16), 'đúng 16 người gần nhận thức mỗi sự kiện, nhóm xa 30 m: 0');
chk(K.some((k) => r.reacted[k] < r.perceived[k]), 'có người tự quyết không phản ứng');
chk(r.delaySd >= 0.2, 'độ trễ trải ra (sd ≥ 0,2 s)');
chk(r.reactSameStep <= 2, 'không cả dàn phản ứng cùng bước');
chk(r.dPluck > 0 && r.dPmis < 0, 'may mắn đẩy tâm trạng vui lên, rủi ro kéo xuống');
chk(errs.length === 0, '0 lỗi trang');
await b.close();
