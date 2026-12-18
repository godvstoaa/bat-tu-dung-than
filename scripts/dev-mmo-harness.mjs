// ============================================================================
//  HARNESS MÁY CHỦ DEV THẬT cho test tích hợp (test-quan-mmo / test-quan-auth /
//  test-econ-accounts / test-game-transfer-server) — ensureDevServer + ensureMockLlm + stopServers.
//
//  Vì sao có file này: 4 test tích hợp cần máy chủ dev THẬT (wrangler dev + workerd +
//  Durable Objects — scripts/dev-mmo.mjs › `npm run dev:mmo`, cổng 8788) nhưng cổng QA chạy
//  từng script bằng `node scripts/test-*.mjs` mà không dựng máy chủ → cả 4 đỏ ECONNREFUSED /
//  SKIP dù assert chưa được chạy thật. Harness tự dựng ĐÚNG máy chủ thật khi cổng vắng —
//  KHÔNG mock máy chủ, KHÔNG hạ assert:
//    · cổng đã có máy chủ dev (GET /api/auth/config trả JSON) → tái dùng, không đụng tiến trình ai.
//    · cổng trống → xoá state dev tạm (.wrangler trong thư mục tạm của dev-mmo — reset limit
//      OTP/việc làm/nhà riêng để chạy lại liên tục không đỏ giả; state này là scratch máy dev),
//      nạp KV cục bộ «ai:config» trỏ mock-LLM (scripts/mock-llm.mjs cổng 8899 — chỉ máy dev,
//      model phải đúng GAME_AI_MODEL «glm-5.3-flash», worker/llm.js › llmBackends),
//      rồi `node scripts/dev-mmo.mjs <cổng>`, chờ sẵn sàng tối đa 120 giây.
//    · xong test chỉ tắt đúng tiến trình MÌNH dựng — taskkill /F /T cả cây (dev-mmo → wrangler
//      → workerd; giết mỗi workerd không đủ, supervisor wrangler sẽ mọc workerd mới), chờ cổng
//      nhả thật sự để không để lại workerd zombie giữa các lần chạy.
//    · cổng bị tiến trình lạ chiếm (không phải API máy chủ dev) hoặc base phi-loopback →
//      ném lỗi rõ ràng (exit 1), không tự mạo danh dựng đè lên cổng người khác.
//  Giới hạn chỉ-loopback giữ đúng hợp đồng bảo mật của test-game-transfer-server.mjs.
// ============================================================================
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEV_DIR = path.join(os.tmpdir(), 'huyenquan-mmo-dev'); // cùng thư mục với scripts/dev-mmo.mjs
const WRANGLER_BIN = path.join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const AI_CONFIG_KEY = 'ai:config';
// pool miễn phí chỉ nhận mục chạy đúng GAME_AI_MODEL (basename khớp, xem worker/llm.js › llmBackends)
const AI_CONFIG_VALUE = JSON.stringify({ freePool: [{ name: 'mock', endpoint: 'http://127.0.0.1:8899/v1', model: 'glm-5.3-flash', apiKey: 'test' }] });

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const started = []; // tiến trình harness này dựng — stopServers() chỉ tắt những cái này
let exitArmed = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const isLoopbackBase = (base) => {
  try { return LOOPBACK.has(new URL(String(base).replace(/^ws/i, 'http')).hostname.toLowerCase()); }
  catch (e) { return false; }
};
export const portOfBase = (base, fallback = 8788) => {
  try { const u = new URL(String(base).replace(/^ws/i, 'http')); return Number(u.port) || (u.protocol === 'https:' ? 443 : 80); }
  catch (e) { return fallback; }
};

/** GET ra JSON loopback? — probe «máy chủ đã sẵn sàng chưa». Lỗi/timeout/500 → null.
 *  Đọc JSON bất kể content-type: mock-llm trả /log không kèm header Content-Type (scripts/mock-llm.mjs). */
async function getJson(origin, pathname, ms = 3000) {
  try {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
    const r = await fetch(origin + pathname, { signal: ac.signal });
    clearTimeout(t);
    if (r.status >= 500) return null;
    return await r.json().catch(() => null);
  } catch (e) { return null; }
}

/** giết cả cây tiến trình (dev-mmo → wrangler → workerd); giết mỗi workerd không đủ vì supervisor mọc lại */
async function killTree(child) {
  if (!child || child.pid == null) return;
  if (child.exitCode !== null || child.signalCode !== null) return; // đã thoát
  if (process.platform === 'win32') {
    await new Promise((res) => {
      const k = spawn('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore' });
      k.on('exit', () => res()); k.on('error', () => res());
      setTimeout(() => res(), 15000);
    });
  } else {
    try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { try { child.kill('SIGKILL'); } catch (e2) { /* đã chết */ } }
  }
}

/** chờ cổng nhả thật sự (TIME_WAIT của client không tính — chỉ quan tâm ai còn LISTENING) */
async function portFreed(port, host = '127.0.0.1', ms = 10000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const stillOpen = await new Promise((res) => {
      const s = net.connect({ port, host }, () => { s.destroy(); res(true); });
      s.on('error', () => res(false));
      s.setTimeout(800, () => { s.destroy(); res(false); });
    });
    if (!stillOpen) return true;
    await sleep(300);
  }
  return false;
}

const tailFile = (p, n = 1200) => { try { const b = fs.readFileSync(p, 'utf8'); return b.slice(-n); } catch (e) { return '(không đọc được log)'; } };

/** lưới an toàn: nếu script văng lỗi giữa chừng (unhandled rejection) mà chưa kịp stopServers()
 *  thì lúc process exit vẫn fire taskkill quét cây — cháy xén, không để workerd zombie. */
function armExitCleanup() {
  if (exitArmed) return;
  exitArmed = true;
  process.on('exit', () => {
    for (const s of started.splice(0, started.length)) {
      try {
        if (s.child.exitCode !== null || s.child.signalCode !== null) continue;
        if (process.platform === 'win32') spawn('taskkill', ['/F', '/T', '/PID', String(s.child.pid)], { stdio: 'ignore' });
        else try { process.kill(-s.child.pid, 'SIGKILL'); } catch (e2) { /* đã chết */ }
      } catch (e) { /* bỏ qua — đang exit */ }
    }
  });
}

/** nạp KV cục bộ ai:config (ADMIN_KV --local) trong đúng thư mục dev của dev-mmo — chạy TRƯỚC khi
 *  dựng máy chủ (tránh hai tiến trình đụng sqlite state). Đây là đường đi tài liệu hoá trong
 *  header test-econ-accounts.mjs, chỉ ở máy dev. */
async function seedAiConfigKv() {
  fs.mkdirSync(DEV_DIR, { recursive: true });
  const r = spawn(process.execPath, [WRANGLER_BIN, 'kv', 'key', 'put', AI_CONFIG_KEY, AI_CONFIG_VALUE, '--binding', 'ADMIN_KV', '--local'], { cwd: DEV_DIR, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '', err = '';
  r.stdout.on('data', (d) => { out += d; });
  r.stderr.on('data', (d) => { err += d; });
  const code = await new Promise((res) => {
    const t = setTimeout(() => { try { r.kill('SIGKILL'); } catch (e) { /* đã chết */ } res(-1); }, 90000);
    r.on('exit', (c) => { clearTimeout(t); res(c ?? -1); });
    r.on('error', () => { clearTimeout(t); res(-1); });
  });
  if (code !== 0) throw new Error(`nạp KV ${AI_CONFIG_KEY} (--local) lỗi (exit ${code}): ${(err || out).slice(-400)}`);
}

/** Xoá state scratch dev một cách kiên nhẫn. Vì sao: trên Windows, file sqlite của workerd vừa bị
 *  taskkill /F (test trước, tiến trình khác) hoặc Defender/indexer có thể còn giữ khoá THOÁNG QUA
 *  vài giây → rmSync văng EPERM/EBUSY ngay cả khi không còn máy chủ nào (lỗi cổng vòng 2). Trình tự:
 *  chờ cổng nhả (tranh chấp teardown chéo-tiến trình) → rmSync có maxRetries (Node tự thử lại
 *  EPERM/EBUSY) → lặp vài đợt. Bất khả thi trả false (chạy tiếp với state cũ — test dùng email/khoá
 *  mới theo thời gian) thay vì làm chết cả cổng; caller in cảnh báo rõ. */
async function wipeDevState(port) {
  const stateDir = path.join(DEV_DIR, '.wrangler');
  await portFreed(port, '127.0.0.1', 15000);
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      fs.rmSync(stateDir, { recursive: true, force: true, maxRetries: 15, retryDelay: 400 }); // ≈6s kiên nhẫn mỗi đợt
      return true;
    } catch (e) {
      if (attempt === 3) break;
      await sleep(1200);
    }
  }
  console.warn(`[dev-mmo-harness] CẢNH BÁO: không xoá được state scratch ${stateDir} sau 3 đợt (EPERM/EBUSY — file bị khoá bởi tiến trình khác/phần mềm quét virus). Chạy tiếp với state cũ.`);
  return false;
}

/**
 * Bảo đảm có máy chủ dev thật ở `base` (chỉ loopback) trước khi chạy test.
 * Trả { started, origin }: started=true nghĩa là tiến trình này tự dựng — caller nên stopServers() khi xong.
 * Hủy điều kiện thành lỗi (exit 1) chứ không SKIP: cổng chiếm bởi tiến trình lạ / boot hỏng là sự thật phải báo đỏ.
 */
export async function ensureDevServer({ base = 'http://127.0.0.1:8788', port, waitMs = 120000, wipe = true, seedAiConfig = false } = {}) {
  if (!isLoopbackBase(base)) throw new Error(`base ${base} không phải loopback — harness chỉ tự dựng máy chủ dev cho 127.0.0.1 / localhost / ::1`);
  const p = Number(port) || portOfBase(base);
  const origin = `http://127.0.0.1:${p}`;
  armExitCleanup();
  if (await getJson(origin, '/api/auth/config')) return { started: false, origin }; // đã có máy chủ dev — tái dùng
  fs.mkdirSync(DEV_DIR, { recursive: true });
  if (wipe) await wipeDevState(p); // state scratch máy dev → mỗi lần chạy như lần đầu
  if (seedAiConfig) await seedAiConfigKv();
  const logPath = path.join(DEV_DIR, `dev-server-${p}.log`);
  fs.appendFileSync(logPath, `\n[harness] ${new Date().toISOString()} dựng máy chủ: node scripts/dev-mmo.mjs ${p}\n`);
  const out = fs.openSync(logPath, 'a');
  const child = spawn(process.execPath, [path.join(ROOT, 'scripts', 'dev-mmo.mjs'), String(p)], { cwd: ROOT, stdio: ['ignore', out, out], detached: process.platform !== 'win32' });
  started.push({ child, port: p });
  const t0 = Date.now();
  for (;;) {
    if (child.exitCode !== null || child.signalCode !== null) { try { fs.closeSync(out); } catch (e) { /* đã đóng */ } throw new Error(`máy chủ dev (${origin}) thoát sớm (exit ${child.exitCode ?? child.signalCode}) — đuôi log ${logPath}: ${tailFile(logPath)}`); }
    if (await getJson(origin, '/api/auth/config')) { try { fs.closeSync(out); } catch (e) { /* đã đóng */ } return { started: true, origin }; }
    if (Date.now() - t0 > waitMs) {
      await killTree(child);
      try { fs.closeSync(out); } catch (e) { /* đã đóng */ }
      throw new Error(`máy chủ dev (${origin}) không sẵn sàng sau ${waitMs}ms — đuôi log ${logPath}: ${tailFile(logPath)}`);
    }
    await sleep(700);
  }
}

/** Bảo đảm mock-LLM chuẩn OpenAI ở 8899 (scripts/mock-llm.mjs) — chỉ test nào gọi mô hình mới cần (econ-accounts). */
export async function ensureMockLlm({ port = 8899, waitMs = 20000 } = {}) {
  const origin = `http://127.0.0.1:${port}`;
  armExitCleanup();
  if (await getJson(origin, '/log', 2000)) return { started: false };
  const child = spawn(process.execPath, [path.join(ROOT, 'scripts', 'mock-llm.mjs')], { cwd: ROOT, stdio: 'ignore', detached: process.platform !== 'win32' });
  started.push({ child, port });
  const t0 = Date.now();
  while (Date.now() - t0 < waitMs) {
    if (child.exitCode !== null || child.signalCode !== null) throw new Error(`mock-llm (${origin}) thoát sớm (exit ${child.exitCode ?? child.signalCode})`);
    if (await getJson(origin, '/log', 1500)) return { started: true };
    await sleep(300);
  }
  await killTree(child);
  throw new Error(`mock-llm (${origin}) không sẵn sàng sau ${waitMs}ms`);
}

/** Tắt CHỈ các tiến trình harness này dựng, chờ cổng nhả thật — gọi 1 lần cuối trước process.exit. */
export async function stopServers() {
  const mine = started.splice(0, started.length);
  for (const s of mine) await killTree(s.child);
  for (const s of mine) await portFreed(s.port);
  await sleep(500); // nhịp cho Windows nhả handle file sqlite (test kế tiếp có thể xoá state ngay)
}
