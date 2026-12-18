// ============================================================================
//  ĐẶT TÊN cho hàm đã rút gọn trong profile (việc «tốc độ vào game», đợt 2 — 26/11): bản build production
//  đổi tên hàm thành aH / jM… nên kết quả của loading-tasks / loading-window khó đọc. Script này lấy lại
//  toạ độ (dòng : cột) của từng hàm nóng trong chunk đã build rồi in thêm 110 ký tự ngữ cảnh quanh đó.
//    node scripts/loading-name.mjs <file.cpuprofile> <thư mục build/assets> [số hàm = 24] [từMs] [tớiMs]
// ============================================================================
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const [file, distDir, topArg = '24', fromArg = '0', toArg = '1e12'] = process.argv.slice(2);
if (!file || !distDir) { console.error('dùng: node scripts/loading-name.mjs <file.cpuprofile> <thư mục assets của bản build> [số hàm] [từMs] [tớiMs]'); process.exit(2); }
const p = JSON.parse(readFileSync(file, 'utf8'));
const TOP = Number(topArg), from = Number(fromArg) * 1e3, to = Number(toArg) * 1e3;
const byId = new Map(p.nodes.map((x) => [x.id, x]));
const parent = new Map(); for (const n of p.nodes) for (const c of n.children || []) parent.set(c, n.id);

const cache = new Map();
const ctx = (cf) => {
  const name = (cf.url || '').split('/').pop().split('?')[0];
  if (!name || !/\.js$/.test(name)) return '(trình duyệt / thư viện native)';
  const line = cf.lineNumber, col = cf.columnNumber;
  const k = `${name}:${line}:${col}`;
  if (cache.has(k)) return cache.get(k);
  let out = '(không thấy chunk)';
  try {
    if (!cache.has(`f:${name}`)) cache.set(`f:${name}`, existsSync(resolve(distDir, name)) ? readFileSync(resolve(distDir, name), 'utf8').split('\n') : null);
    const lines = cache.get(`f:${name}`);
    if (lines && lines[line] != null) { const L = lines[line]; out = L.slice(Math.max(0, col - 46), col) + ' ▶ ' + L.slice(col, col + 74); }
  } catch (e) { out = '(lỗi đọc chunk: ' + e.message + ')'; }
  cache.set(k, out.replace(/\s+/g, ' '));
  return cache.get(k);
};

const self = new Map(), incl = new Map();
let at = 0, busy = 0;
for (let i = 0; i < p.samples.length; i++) {
  at += p.timeDeltas[i] || 0; const d = p.timeDeltas[i] || 0;
  if (at < from || at > to) continue;
  const cf = byId.get(p.samples[i]).callFrame;
  if (/\(idle\)/.test(cf.functionName)) continue;
  busy += d;
  const key = (c) => `${c.functionName || '(ẩn danh)'} @ ${(c.url || '').split('/').pop().split('?')[0]}:${c.lineNumber + 1}:${c.columnNumber + 1}`;
  self.set(key(cf), (self.get(key(cf)) || 0) + d);
  const seen = new Set(); let j = p.samples[i];
  while (j != null && !seen.has(j)) { seen.add(j); const kk = key(byId.get(j).callFrame); incl.set(kk, (incl.get(kk) || 0) + d); j = parent.get(j); }
}
const frameOf = (k) => { const m = /^(.*) @ ([^:]*):(\d+):(\d+)$/.exec(k); return m && { functionName: m[1], url: m[2] ? 'x/' + m[2] : '', lineNumber: Number(m[3]) - 1, columnNumber: Number(m[4]) - 1 }; };
const ms = (v) => String(Math.round(v / 1000)).padStart(6);
console.log(`khoảng ${fromArg}–${toArg === '1e12' ? 'hết' : toArg} ms · bận ${Math.round(busy / 1000)} ms · ${file}`);
const show = (title, entries, filter) => {
  console.log(`— ${title} —`);
  for (const [k, v] of entries.filter(([k]) => !filter.test(k)).sort((x, y) => y[1] - x[1]).slice(0, TOP)) console.log(`${ms(v)} ${k}\n         ${ctx(frameOf(k))}`);
};
show('thời gian GỒN (không tính "(program)", gc)', [...incl], /@ :1:\d+$|\(program\)|garbage collector/);
show('tự-thời gian', [...self], /^$/);
