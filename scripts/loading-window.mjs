// Cộng tự-thời gian theo KHOẢNG THỜI GIAN của một file .cpuprofile (ms tính từ lúc bắt đầu ghi profile ≈ cú bấm):
//   node scripts/loading-window.mjs <file.cpuprofile> <từMs> <tớiMs> [số hàm = 16]
import { readFileSync } from 'node:fs';
const [file, a, b, n] = process.argv.slice(2);
const p = JSON.parse(readFileSync(file, 'utf8'));
const byId = new Map(p.nodes.map((x) => [x.id, x]));
const from = Number(a) * 1e3, to = Number(b) * 1e3, N = Number(n || 16); // thời điểm của profile tính bằng microgiây; đối số là ms (× 1e3 — trước đây nhân 1e6 nên mọi khoảng đều là cả profile)
const self = new Map(), parent = new Map();
for (const x of p.nodes) for (const c of x.children || []) parent.set(c, x.id);
const label = (x) => { const cf = x.callFrame; return `${cf.functionName || '(ẩn danh)'} @ ${(cf.url || '').split('/').pop().split('?')[0]}:${cf.lineNumber + 1}`; };
let at = 0, busy = 0, idle = 0; // ms-tính-từ-đầu-profile (tương đối)
const incl = new Map();
for (let i = 0; i < p.samples.length; i++) {
  at += p.timeDeltas[i] || 0; const d = p.timeDeltas[i] || 0;
  if (at < from || at > to) continue;
  const s = byId.get(p.samples[i]), cf = s.callFrame;
  if (/\(idle\)/.test(cf.functionName)) { idle += d; continue; }
  busy += d; const k = label(s); self.set(k, (self.get(k) || 0) + d);
  const seen = new Set(); let j = p.samples[i];
  while (j != null && !seen.has(j)) { seen.add(j); const kk = label(byId.get(j)); incl.set(kk, (incl.get(kk) || 0) + d); j = parent.get(j); }
}
const ms = (v) => String(Math.round(v / 1000)).padStart(6);
const show = (title, entries, filter) => { console.log(`— ${title} —`); for (const [k, v] of entries.filter(([k]) => !filter.test(k)).sort((x, y) => y[1] - x[1]).slice(0, N)) console.log(`  ${ms(v)} ${k}`); };
console.log(`khoảng ${a}–${b} s · bận ${Math.round(busy / 1000)} ms · rảnh ${Math.round(idle / 1000)} ms`);
show('tự-thời gian nhiều nhất', [...self], /^$/);
show('thời gian gồn nhiều nhất (không tính "(program)", gc, thư viện three)', [...incl], /@ :0|garbage collector|BufferGeometryUtils-|chunk-|three\.module/);
