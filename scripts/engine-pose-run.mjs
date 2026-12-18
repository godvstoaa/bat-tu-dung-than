// ============================================================================
//  engine-pose-run.mjs — chạy server kiểm riêng 5345 (scripts/engine-pose-vite.config.mjs) + MỘT lệnh rồi TẮT server ngay.
//  Không để tiến trình nền sống qua lần gọi: mỗi lần gọi đều dựng server mới → luôn nạp bản mới nhất của mọi file src
//  (server tắt watch nên bản cũ sẽ giữ nguyên nếu không dựng lại). Không đụng cổng 5305 của phiên chính.
//
//    node scripts/engine-pose-run.mjs -- <lệnh> <tham số…>
//    vd: node scripts/engine-pose-run.mjs -- node scripts/engine-pose-ingame.mjs --port 5345 --tag v3 --passes before
// ============================================================================
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const i = process.argv.indexOf('--');
if (i < 0 || i === process.argv.length - 1) { console.error('thiếu lệnh sau «--»'); process.exit(2); }
const [cmd, ...cargs] = process.argv.slice(i + 1);
const PORT = +((() => { const k = cargs.indexOf('--port'); return k >= 0 ? cargs[k + 1] : 5345; })());
const LOG = path.join(ROOT, 'output/flora-char-2026-11-25/charfix/arms/engine/server-5345.log');
const free = () => new Promise((ok) => { const s = net.connect(PORT, '127.0.0.1'); s.once('connect', () => { s.destroy(); ok(false); }); s.once('error', () => ok(true)); });
if (!(await free())) { console.error(`cổng ${PORT} đang có tiến trình khác lắng nghe — không đụng (WORK_RULES §4.6)`); process.exit(3); }
const log = fs.openSync(LOG, 'w');
const server = spawn(process.execPath, [path.join('node_modules/vite/bin/vite.js'), '--config', 'scripts/engine-pose-vite.config.mjs', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: ['ignore', log, log] });
const up = () => new Promise((ok) => { const s = net.connect(PORT, '127.0.0.1'); s.once('connect', () => { s.destroy(); ok(true); }); s.once('error', () => ok(false)); });
let ready = false;
for (let t = 0; t < 60000 && !ready; t += 300) { ready = await up(); if (!ready) await new Promise((r) => setTimeout(r, 300)); }
if (!ready) { console.error('server 5345 không lên trong 60 s'); server.kill(); process.exit(4); }
console.log(`[engine-pose-run] server 127.0.0.1:${PORT} lên · chạy: ${cmd} ${cargs.join(' ')}`);
let code = 1;
try {
  code = await new Promise((ok) => { const c = spawn(cmd, cargs, { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' }); c.once('exit', (k) => ok(k == null ? 1 : k)); });
} finally {
  server.kill();
  await new Promise((ok) => { if (server.exitCode != null) ok(); else server.once('exit', ok); setTimeout(ok, 4000); });
  fs.closeSync(log);
  for (let t = 0; t < 20 && !(await free()); t += 200) await new Promise((r) => setTimeout(r, 200));
  console.log(`[engine-pose-run] đã tắt server ${PORT} · cổng trống: ${await free()}`);
}
process.exit(code);
