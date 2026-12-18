// ============================================================================
//  SO SÁNH XEN KẼ CÁC BẢN BUILD (việc «tốc độ vào game», đợt 2 — 26/11): chạy loading-probe.mjs luân phiên
//  A → B → C… (mỗi lượt một trình duyệt mới, cache trống) rồi in trung vị của từng bên và % so với A.
//    node scripts/loading-ab.mjs <urlA> <urlB> [<urlC>…] <thư mục ra> [desktop|mobile] [số vòng = 3]
//  Máy này ồn: chỉ khác biệt TƯƠNG ĐỐI giữa các bản đo xen kẽ là đáng tin. File đã có (chạy lại tiếp) thì giữ, trừ FORCE=1.
// ============================================================================
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const argv = process.argv.slice(2);
const urls = argv.filter((a) => a.startsWith('http'));
const rest = argv.filter((a) => !a.startsWith('http'));
const outDir = rest[0], profile = rest[1] || 'desktop', ROUNDS = Number(rest[2] || 3);
if (urls.length < 2 || !outDir) { console.error('dùng: node scripts/loading-ab.mjs <urlA> <urlB> [<urlC>…] <thư mục ra> [desktop|mobile] [số vòng]'); process.exit(2); }
// mỗi chế độ một thư mục con (desktop / mobile) — chạy lại tiếp không lẫn số đo của chế độ kia
const outDir2 = /[\\/]desktop$/.test(outDir) || /[\\/]mobile$/.test(outDir) ? outDir : resolve(outDir, profile);
mkdirSync(outDir2, { recursive: true });
const probe = resolve('scripts/loading-probe.mjs');
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const SIDES = 'ABCDEFGH'.split('');
const runs = Object.fromEntries(urls.map((_, i) => [SIDES[i], []]));
const tag = (u) => (/loadstage=(\w+)/.exec(u)?.[1] ? ` (${/loadstage=(\w+)/.exec(u)[1]})` : ` (${u.match(/:(\d+)/)?.[1] || '?'})`);
for (let r = 0; r < ROUNDS; r++) {
  for (let s = 0; s < urls.length; s++) {
    const side = SIDES[s], url = urls[s];
    const out = resolve(outDir2, `${side}-${r + 1}.json`);
    if (existsSync(out) && !process.env.FORCE) { runs[side].push(JSON.parse(readFileSync(out, 'utf8')).runs[0]); continue; } // chạy lại tiếp: giữ số đo cũ
    const t0 = Date.now();
    const p = spawnSync(process.execPath, [probe, url, out, profile], { env: { ...process.env, RUNS: '1' }, encoding: 'utf8' });
    const line = (p.stdout || '').split('\n').find((l) => l.startsWith('lần')) || (p.stderr || '').slice(-300);
    console.log(`vòng ${r + 1} · ${side}${tag(url)} · ${Math.round((Date.now() - t0) / 1000)} s · ${line}`);
    if (existsSync(out)) runs[side].push(JSON.parse(readFileSync(out, 'utf8')).runs[0]);
  }
}
const keys = [['waitMs', 'chờ sau bấm (ms)'], ['longTotal', 'luồng chính bận (ms)'], ['longMax', 'cú chặn dài nhất (ms)'], ['bytes', 'byte tải'], ['resCount', 'yêu cầu'], ['gateMs', 'cổng (ms)']];
const sum = {};
console.log(`\n— ${profile} · ${ROUNDS} vòng xen kẽ · ${outDir2} —`);
for (const side of Object.keys(runs)) console.log(`${side}${tag(urls[SIDES.indexOf(side)])}`);
for (const [k, label] of keys) {
  const m = Object.fromEntries(Object.keys(runs).map((side) => [side, med(runs[side].map((x) => x[k]))]));
  sum[k] = { med: m, raw: Object.fromEntries(Object.keys(runs).map((side) => [side, runs[side].map((x) => x[k])])) };
  console.log(`${label.padEnd(26)}` + Object.keys(runs).map((side) => `${side} ${String(m[side]).padStart(8)} [${sum[k].raw[side].join(' ')}]`).join('   ') + `   ${Object.keys(runs).slice(1).map((side) => `${side} ${m.A ? (((m[side] - m.A) / m.A) * 100).toFixed(1) : '?'} %`).join(' · ')}`);
}
const errs = Object.fromEntries(Object.keys(runs).map((side) => [side, runs[side].flatMap((x) => x.errs || [])]));
console.log('lỗi trang: ' + Object.keys(errs).map((side) => `${side} ${errs[side].length}${errs[side].length ? ' · ' + errs[side].slice(0, 2).join(' | ') : ''}`).join(' · '));
writeFileSync(resolve(outDir2, `summary-${profile}-${Date.now()}.json`), JSON.stringify({ urls, profile, rounds: ROUNDS, sum, errs }, null, 1));
