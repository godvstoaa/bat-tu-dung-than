// QUANG HỌC — đo XEN KẼ bản mới / bản cũ trong một trình duyệt, cùng tải nền:  node scripts/quanghoc-ab.mjs <views> <hours> [quality] [rộng] [cao] [chuỗi truy vấn bản B]
import { launch, enter, goto, veDo, measure, VIEWS } from './quanghoc-lib.mjs';
const [views, hours, quality = 'high', W = '1920', H = '1080', qB = 'qh=off', fps = ''] = process.argv.slice(2), B = await launch({ uncapped: true, w: +W, h: +H });
const ctx2 = await B.browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1 }); for (const c of [B.ctx, ctx2]) await c.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let q = []; window.__dung = false; window.requestAnimationFrame = (f) => (window.__dung ? (q.push(f), 0) : raf(f)); window.__pause = () => { window.__dung = true; }; window.__chay = () => { window.__dung = false; const L = q; q = []; for (const f of L) raf(f); }; });
const P = []; for (const [q, c] of [['', B.ctx], [qB, ctx2]]) { const S = await enter(c, { q, quality }); console.log(q || 'mới', 'vào', S.enterMs, 'ms'); await S.page.waitForTimeout(1200); await S.page.evaluate(() => window.__pause()); P.push(S.page); }
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1], f = (v) => v.toFixed(1).padStart(5);
for (const v of views.split(',')) for (const h of hours.split(',')) {
  for (const p of P) { await p.bringToFront(); await p.evaluate(() => window.__chay()); await goto(p, VIEWS[v], { settle: 3600, hour: +h }); await p.waitForTimeout(500); await p.evaluate(() => window.__pause()); await p.waitForTimeout(80); }
  const R = [[], []], F = [[], []]; for (let k = 0; k < 7; k++) for (const i of [0, 1]) { await P[i].bringToFront(); R[i].push(await veDo(P[i], 5)); }
  if (fps) for (let k = 0; k < 2; k++) for (const i of [0, 1]) { await P[i].bringToFront(); await P[i].evaluate(() => window.__chay()); await P[i].waitForTimeout(200); F[i].push((await measure(P[i], 800)).fps); await P[i].evaluate(() => window.__pause()); }
  const S = []; for (const p of P) S.push(await p.evaluate(() => { const s = window.__hq.renderer.frameStats(); return [s.calls, s.tris, window.__hq.renderer.webgl.info.programs.length]; }));
  const c = [0, 1].map((i) => med(R[i].map((x) => x[0]))), g = [0, 1].map((i) => med(R[i].map((x) => x[1])));
  console.log(v.padEnd(10), h.padEnd(5), `trọn khung ${f(g[0])} / ${f(g[1])} ms (${((g[0] / g[1] - 1) * 100).toFixed(0)} %) · gửi lệnh ${f(c[0])} / ${f(c[1])} ms${fps ? ` · fps ${f(med(F[0]))} / ${f(med(F[1]))}` : ''} · lệnh ${S[0][0]} / ${S[1][0]} · ${(S[0][1] / 1e6).toFixed(2)} / ${(S[1][1] / 1e6).toFixed(2)} M · prog ${S[0][2]} / ${S[1][2]}`);
}
await B.browser.close();
