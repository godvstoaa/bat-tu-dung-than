// Phân tích 1 file .cpuprofile: tìm các "cú chặn" (chuỗi mẫu liên tiếp có cùng khung đáy = một task của luồng
// chính) dài nhất, và trong mỗi cú in các hàm tốn nhiều nhất (gồm cả hàm của game gọi tới).
//   node scripts/loading-tasks.mjs <file.cpuprofile> [số cú = 6] [số hàm = 14]
import { readFileSync } from 'node:fs';

const file = process.argv[2];
const N = Number(process.argv[3] || 6), M = Number(process.argv[4] || 14);
const p = JSON.parse(readFileSync(file, 'utf8'));
const byId = new Map(p.nodes.map((n) => [n.id, n]));
const parent = new Map(); for (const n of p.nodes) for (const c of n.children || []) parent.set(c, n.id);
const label = (n) => { const cf = n.callFrame; return `${cf.functionName || '(ẩn danh)'} @ ${(cf.url || '').split('/').pop().split('?')[0]}:${cf.lineNumber + 1}`; };
// mỗi task: (khung NGAY DƯỚI (root) = việc cao nhất của luồng chính, chuỗi liên tiếp)
const runs = []; let cur = null; let at = p.startTime + (p.timeDeltas[0] || 0);
const rootId = p.nodes.find((n) => n.callFrame.functionName === '(root)')?.id;
for (let i = 0; i < p.samples.length; i++) {
  at += p.timeDeltas[i] || 0;
  const cf0 = byId.get(p.samples[i]).callFrame;
  if (/\(idle\)/.test(cf0.functionName)) { cur = null; continue; } // bỏ khoảng rảnh
  let id = p.samples[i]; while (parent.get(id) !== rootId && parent.has(id)) id = parent.get(id); // khung ngay dưới (root)
  const cf = byId.get(id).callFrame;
  if (!cur || cur.root !== id) { cur = { root: id, at, dur: 0, self: new Map(), incl: new Map() }; runs.push(cur); }
  cur.dur += p.timeDeltas[i] || 0;
  const d = p.timeDeltas[i] || 0;
  const s = byId.get(p.samples[i]); const k = label(s); cur.self.set(k, (cur.self.get(k) || 0) + d);
  const seen = new Set(); let j = p.samples[i];
  while (j != null && !seen.has(j)) { seen.add(j); const kk = label(byId.get(j)); cur.incl.set(kk, (cur.incl.get(kk) || 0) + d); j = parent.get(j); }
}
const top = runs.slice().sort((a, b) => b.dur - a.dur).slice(0, N);
const ms = (v) => String(Math.round(v / 1000)).padStart(6);
console.log(`tổng ${runs.length} task · bận ${Math.round(runs.reduce((a, r) => a + r.dur, 0) / 1000)} ms`);
for (const r of top) {
  console.log(`\n■ cú dài ${ms(r.dur)} ms · bắt đầu +${ms(r.at - p.startTime)} ms · gốc: ${label(byId.get(r.root))}`);
  const own = [...r.incl].filter(([k]) => !/@\s:0|\(program\)|garbage collector/.test(k)).sort((a, b) => b[1] - a[1]);
  const roots = own.filter(([k]) => /src\/game\/|\.js:\d+$/.test(k)).slice(0, 0);
  // các hàm "cao nhất" (gần gốc task nhất) trong cây gọi = việc mà game đang làm
  const chain = []; const seen = new Set();
  for (const [k, v] of own) { if (chain.length >= 7) break; const f = k.split(' @ ')[0]; if (seen.has(f)) continue; seen.add(f); chain.push(`${ms(v)} ${k}`); }
  console.log('  việc của game (thời gian gồn, từ chung → riêng):'); for (const c of chain) console.log('    ' + c);
  console.log('  tự-thời gian nhiều nhất:'); for (const [k, v] of [...r.self].sort((a, b) => b[1] - a[1]).slice(0, M)) console.log(`    ${ms(v)} ${k}`);
}
