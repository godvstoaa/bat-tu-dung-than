// Chụp bộ ảnh chuẩn: node scripts/quanghoc-shots.mjs --out output/x --views sonmon,pho --hours 10,17.4,21 [--q qh=off] [--quality high] [--settle 9000] [--measure]
import { writeFileSync, mkdirSync } from 'node:fs';
import { launch, enter, goto, shoot, setHour, measure, VIEWS } from './quanghoc-lib.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] == null ? true : process.argv[i + 1]); };
const OUT = arg('out', 'output/quang-hoc/tmp'), views = String(arg('views', 'sonmon')).split(','), hours = String(arg('hours', '10')).split(',').map(Number);
mkdirSync(OUT, { recursive: true });
const { browser, ctx } = await launch({ uncapped: !!arg('uncapped', false) });
const rep = { q: arg('q', ''), quality: arg('quality', 'high'), shots: {} };
try {
  const { page, errs, enterMs } = await enter(ctx, { q: arg('q', ''), quality: arg('quality', 'high'), hour: hours[0] });
  rep.enterMs = enterMs;
  for (const v of views) {
    const V = VIEWS[v]; if (!V) { console.log('không có điểm', v); continue; }
    await goto(page, V, { settle: Number(arg('settle', 9000)), hour: hours[0] });
    for (const h of hours) {
      await setHour(page, h); await page.waitForTimeout(900);
      const key = `${v}-h${h}`; await shoot(page, `${OUT}/${key}.jpg`);
      if (arg('measure', false)) rep.shots[key] = await measure(page, 2500);
    }
  }
  rep.errs = errs.slice(0, 12);
} finally { await browser.close(); }
writeFileSync(`${OUT}/report.json`, JSON.stringify(rep, null, 1)); console.log(JSON.stringify(rep, null, 1));
