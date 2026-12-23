// QUANG HỌC — giữ sẵn MỘT phiên game để chụp / đo / thử số trong vài giây (vào game lại tốn ~20–30 s mỗi lần).
//   node scripts/quanghoc-live.mjs serve [--port 5299] [--q qh=off]      (chạy nền)
//   node scripts/quanghoc-live.mjs shots --out output/x --views sonmon,pho --hours 10,21 [--settle 4000] [--measure 3000]
//   node scripts/quanghoc-live.mjs eval "window.__hq.renderer.qh.report()"
//   node scripts/quanghoc-live.mjs reload [--q qh=off] [--quality mid]   · stop
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { launch, enter, goto, shoot, measure, setHour, VIEWS } from './quanghoc-lib.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const arg = (k, d) => { const i = rest.indexOf('--' + k); return i < 0 ? d : rest[i + 1]; };
const PORT = +arg('port', process.env.QH_LIVE_PORT || 5299);

if (cmd === 'serve') {
  let S = null, B = await launch({ w: +arg('w', 1600), h: +arg('h', 900), uncapped: rest.includes('--uncapped') });
  const start = async (q, quality) => { if (S) await S.page.close(); S = await enter(B.ctx, { q, quality }); S.q = q; S.quality = quality; await S.page.waitForTimeout(2500); return { enterMs: S.enterMs, errs: S.errs }; };
  const run = async (m) => {
    if (m.cmd === 'reload') return start(m.q ?? S?.q ?? '', m.quality ?? S?.quality ?? 'high');
    if (m.cmd === 'eval') return S.page.evaluate(m.js);
    if (m.cmd === 'shoot') { await shoot(S.page, m.path); return m.path; }
    if (m.cmd === 'shots') {
      const r = { shots: [], errs: null };
      for (const [v, V] of m.views) for (const h of m.hours) {
        await goto(S.page, V, { settle: m.settle ?? 4000, hour: h }); if (m.js) { await S.page.evaluate(m.js); } await S.page.waitForTimeout(m.wait ?? 900);
        const path = `${m.out}/${v}-h${h}.jpg`; await shoot(S.page, path); const it = { path };
        if (m.measure) it.perf = await measure(S.page, m.measure); r.shots.push(it);
      }
      r.errs = S.errs.splice(0); return r;
    }
    return 'lệnh lạ';
  };
  let q = Promise.resolve();
  const srv = http.createServer((req, res) => {
    let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => {
      const m = JSON.parse(b || '{}'); if (m.cmd === 'stop') { res.end('"ok"'); srv.close(); B.browser.close().then(() => process.exit(0)); return; }
      q = q.then(() => run(m)).then((r) => res.end(JSON.stringify(r ?? null)), (e) => { res.statusCode = 500; res.end(JSON.stringify({ error: String(e.stack || e).slice(0, 1500), errs: S?.errs?.slice(0, 8) })); });
    });
  });
  console.log('vào game…', JSON.stringify(await start(arg('q', ''), arg('quality', 'high'))).slice(0, 1500));
  srv.listen(PORT, '127.0.0.1', () => console.log('sẵn sàng ở', PORT));
} else {
  const m = { cmd };
  if (cmd === 'shots') Object.assign(m, { out: arg('out', 'output/live'), views: arg('views', 'sonmon').split(',').map((k) => [k, VIEWS[k]]), // gửi cả điểm nhìn: sửa quanghoc-lib.mjs không cần mở lại phiên
    hours: arg('hours', '10').split(',').map(Number), settle: +arg('settle', 4000), wait: +arg('wait', 900), measure: +arg('measure', 0), js: arg('js', null) });
  if (cmd === 'eval') m.js = rest[0]?.startsWith('@') ? readFileSync(rest[0].slice(1), 'utf8') : rest[0];
  if (cmd === 'reload') { if (rest.includes('--q')) m.q = arg('q', ''); if (rest.includes('--quality')) m.quality = arg('quality'); }
  const t = Date.now();
  const req = http.request({ host: '127.0.0.1', port: PORT, method: 'POST' }, (res) => { let b = ''; res.on('data', (d) => (b += d)); res.on('end', () => { try { console.log(JSON.stringify(JSON.parse(b), null, 1).slice(0, 6000)); } catch (e) { console.log(b.slice(0, 3000)); } console.log(((Date.now() - t) / 1000).toFixed(1) + ' s'); }); });
  req.on('error', (e) => { console.log('không nối được phiên giữ sẵn:', e.message); process.exit(1); }); req.end(JSON.stringify(m));
}
