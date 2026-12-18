// ============================================================================
//  THƯ VIỆN CHUNG cho bộ nghiệm thu GÓI B (bản iOS mở vào game trước + bật lại
//  phần bói) — scripts/acceptance-game-led/b-NN-*.mjs import file này. Tự nó KHÔNG
//  phải là một kiểm tra; import không gây tác dụng phụ.
//
//  · Gốc cây đang kiểm = process.cwd(); mọi src/, scripts/, dist-ios/, node_modules
//    đọc từ đó — KHÔNG tính từ vị trí file này, KHÔNG trỏ về cây chính.
//  · Bản iOS được kiểm là dist-ios/ CHÍNH THỨC của cây (npm run build:ios), phục qua
//    server tĩnh ở 127.0.0.1, cổng trống ≥ 5190. /api/* tương đối trả 404 như trên máy
//    thật (capacitor://localhost không có máy chủ phía sau).
//  · Môi trường native được giả lập bằng CHÍNH file cầu native thật của Capacitor
//    (node_modules/@capacitor/ios/.../native-bridge.js) + lớp phía native giả: plugin
//    App/Haptics/Keyboard/ScreenOrientation/StatusBar có header như JSExport.swift.
//    Trung thực với Capacitor 8: KHÔNG có window.Capacitor.isNativeAvailable.
//  · Không gọi mạng ngoài localhost ở mọi cấp: trình duyệt khởi động với mọi tên miền
//    ngoài 127.0.0.1/localhost đều không phân giải được (--host-resolver-rules), và mọi
//    yêu cầu không phải loopback bị page.route chặn. Chỉ endpoint AI (/zai/... ở host
//    production) được «giả lập phía máy chủ» — không bao giờ đi ra mạng thật.
//  · KHÔNG script nào của bộ ghi vào cây đang kiểm (ngoài thư mục bộ kiểm định, ở cây
//    chính): mọi bản dựng (kể cả build:ios), mọi lệnh npm của repo — KỂ CẢ bộ test (b-10:
//    chính bộ test của repo tự dựng lại dist/ của nơi nó chạy, selftest.mjs:9033) — và
//    mọi script kiểm CỦA CHÍNH REPO (vd scripts/verify-ios-review-path.mjs — nó ghi ảnh
//    chụp vào test-results/) đều chạy trong bản sao / bản nháp ở thư mục tạm; dist/,
//    dist-ios/, public/corpus, src/ của cây chỉ được ĐỌC → các script chạy song song với
//    nhau không làm nhau đỏ oan, và chạy xong cả bộ thì cây không đổi gì.
//  · MỌI script của bộ mà bản thân ghi file / dựng build / tạo bản nháp / chạy lệnh của
//    repo đều có chốt refuseOnMainTree: từ chối chạy khi cây đang kiểm là CÂY CHÍNH.
//  · Thư mục tạm nằm trong os.tmpdir(); junction chỉ trỏ ĐỌC (node_modules). Dọn: gỡ
//    junction TRƯỚC bằng unlink (không đụng đích), mới xoá phần còn lại, rồi kiểm lại
//    đích còn nguyên.
// ============================================================================
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url'; // fileURLToPath: isMainTree() tính gốc của chính thư viện này
import { chromium } from 'playwright';
import sharp from 'sharp';

export const ROOT = path.resolve(process.cwd()); // cây đang kiểm
export const MIN_PORT = 5190;
export const PROD_ORIGIN = 'https://battu.god8.shop';
export const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
/** các gian bói + vận hạn + cửa vào bị tắt trên iOS ở mã cũ (src/game/features.js: ALL, IOS_OFF) */
export const DIVINATION_IDS = ['xam', 'sen', 'que', 'vanbia', 'van0', 'van1', 'van2', 'van3', 'van4', 'van5', 'van6', 'van7', 'van8', 'thaitue', 'door_vanmenh', 'exit_vanmenh', 'door_thaitue', 'exit_thaitue'];
/** endpoint AI của game (src/game/ai-model.js gameAiConfig) + host duy nhất có proxy /zai */
export const AI_PATH = '/zai/api/paas/v4/chat/completions';
export const AI_MODEL = 'glm-5.3-flash';
/** ngày giờ dùng khi phải lập lá số cho người chơi (cả ở cổng lẫn ở form lập lá số trong game) */
export const SELF_BIRTH = { date: '1995-06-15', time: '08:30' };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const dbg = (...a) => { if (process.env.HQ_ACC_DEBUG) process.stderr.write(`[dbg ${Date.now() % 100000}] ${a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')}\n`); };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const norm = (s) => String(s || '').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();

// ---------------------------------------------------------------------------
// BÁO KẾT QUẢ: từng dòng «ĐẠT» / «KHÔNG ĐẠT — lý do» kèm số đo; dòng cuối «KẾT QUẢ: PASS|FAIL»
// ---------------------------------------------------------------------------
export function makeReporter(title) {
  let bad = 0, good = 0;
  const say = (s) => console.log(s);
  say(`# ${title}`);
  say(`# cây đang kiểm: ${ROOT} · node ${process.version} · ${new Date().toISOString()}`);
  return {
    note: (text) => say(`# ${text}`),
    get failed() { return bad; },
    get passed() { return good; },
    /** điều kiện đúng → «ĐẠT — điều kiện (số đo)»; sai → «KHÔNG ĐẠT — điều kiện (số đo)». Trả true/false. */
    check(cond, text, measure) {
      if (cond) { good++; say(`ĐẠT — ${text}${measure ? ` (${measure})` : ''}`); return true; }
      bad++; say(`KHÔNG ĐẠT — ${text}${measure ? ` (${measure})` : ''}`); return false;
    },
    fail(text) { bad++; say(`KHÔNG ĐẠT — ${text}`); },
    async finish() {
      if (!good && !bad) { bad++; say('KHÔNG ĐẠT — không đo được điều kiện nào (kiểm không chạy tới nơi)'); }
      if (globalThis.__hqWatchdogFired && !bad) { bad++; say('KHÔNG ĐẠT — script chạy quá giờ (treo)'); }
      say(bad ? `KẾT QUẢ: FAIL (${bad} không đạt, ${good} đạt)` : `KẾT QUẢ: PASS (${good} đạt)`);
      return bad ? 1 : 0;
    },
  };
}

/** đồng hồ giữ: hết giờ thì in dòng không đạt + «KẾT QUẢ: FAIL», dọn rồi thoát 1 (không treo) */
export function armWatchdog(ms, cleanup) {
  const t = setTimeout(async () => {
    globalThis.__hqWatchdogFired = true;
    try { await Promise.race([cleanup(), sleep(15000)]); } catch (e) { /* bỏ */ }
    await sleep(8000); // cho thân kiểm tự thoát ra sau khi tài nguyên bị dọn
    console.log(`KHÔNG ĐẠT — script chạy quá ${Math.round(ms / 1000)} s (treo)`);
    console.log('KẾT QUẢ: FAIL');
    process.exit(1);
  }, ms);
  return () => clearTimeout(t);
}

/** bọc thân kiểm: lỗi ném ra cũng thành một dòng KHÔNG ĐẠT; mọi tài nguyên được dọn trong finally; thoát 0 chỉ khi mọi điều kiện đạt */
export async function runCheck(title, body, { limitMs = 450000 } = {}) {
  const rep = makeReporter(title);
  const R = createResources();
  const stopWatchdog = armWatchdog(limitMs, () => R.dispose());
  process.exitCode = 1;
  try { await body({ rep, R }); }
  catch (e) {
    if (globalThis.__hqWatchdogFired) rep.fail('script chạy quá giờ (treo) — có bước không bao giờ kết thúc');
    else {
      rep.fail(`lỗi khi chạy kiểm: ${e && e.message ? e.message : e}`);
      process.stderr.write(`${(e && e.stack) || e}\n`);
    }
  } finally {
    try { await R.dispose(); } catch (e) { rep.fail(`không dọn sạch tiến trình / thư mục tạm: ${e && e.message}`); }
    stopWatchdog();
  }
  process.exitCode = (await rep.finish()) ? 1 : 0;
}

// ---------------------------------------------------------------------------
// TÀI NGUYÊN: server, trình duyệt, thư mục tạm, tiến trình con — dọn hết trong dispose()
// ---------------------------------------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.basis': 'application/octet-stream',
  '.wasm': 'application/wasm', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.map': 'application/json', '.md': 'text/markdown; charset=utf-8',
};
/** đường dẫn trông như một tệp tài nguyên (không phải lời gọi API) */
export const looksLikeAsset = (p) => String(p).toLowerCase().endsWith('.html') || /\.(js|mjs|css|json|webmanifest|png|jpe?g|webp|gif|svg|ico|glb|ktx2|basis|wasm|woff2?|ttf|otf|xml)$/i.test(String(p).split('?')[0]);
/**
 * «thăm dò tuỳ chọn» — không tính là thiếu tài nguyên: bản texture 2048 <id>.hd.glb của nhân vật,
 * game nạp NẾU MAY (src/game/characters.js:370 `.catch(() => null)`) còn bản iOS xoá cố ý
 * (scripts/ios-postbuild.mjs:19-21 «điện thoại không dùng bản … 2048»). Thiếu tệp này không làm
 * hỏng tính năng nào; script vẫn báo số lần 404 để người đọc biết.
 */
export const isOptionalHd = (u) => /\/models\/[^/]+\.hd\.glb$/i.test(String(u).split('?')[0]);

/** cổng Chromium từ chối mở (ERR_UNSAFE_PORT) trong dải 5190–8189: trình duyệt chặn các cổng của dịch vụ khác (X11, SANE, IRC…) — chọn trúng thì đỏ oan */
const UNSAFE_PORTS = new Set([6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697]);
/** một cổng trống trên 127.0.0.1, từ 5190 trở lên, mà trình duyệt chịu mở */
const takenPorts = new Set();
export async function freePort() {
  for (let i = 0; i < 600; i++) {
    const cand = MIN_PORT + Math.floor(Math.random() * 3000);
    if (takenPorts.has(cand) || UNSAFE_PORTS.has(cand)) continue;
    const ok = await new Promise((res) => { const s = net.createServer(); s.once('error', () => res(false)); s.listen(cand, '127.0.0.1', () => s.close(() => res(true))); });
    if (ok) { takenPorts.add(cand); return cand; }
  }
  throw new Error('không tìm được cổng trống ≥ ' + MIN_PORT);
}

/** gỡ một đường dẫn: nếu là liên kết (junction/symlink) chỉ gỡ liên kết, không bao giờ đi vào đích */
function removeLinkOrFile(p) {
  let st; try { st = fs.lstatSync(p); } catch { return; }
  if (st.isSymbolicLink()) { try { fs.unlinkSync(p); } catch { try { fs.rmdirSync(p); } catch { /* đã gỡ */ } } return; }
  if (st.isDirectory()) { for (const n of fs.readdirSync(p)) removeLinkOrFile(path.join(p, n)); try { fs.rmdirSync(p); } catch { /* bận */ } return; }
  try { fs.unlinkSync(p); } catch { /* file đang bận — bỏ */ }
}

export function createResources() {
  const servers = [], browsers = [], temps = [], kids = [], junctions = [];
  return {
    /** thư mục tạm mới trong os.tmpdir() */
    tempDir(prefix = 'hq-game-led-b-') { const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix)); temps.push(d); return d; },
    /** junction CHỈ ĐỌC tới một thư mục có sẵn (node_modules…). Không tạo đè. */
    junction(linkPath, target) {
      if (fs.existsSync(linkPath)) throw new Error(`đã tồn tại, không tạo junction đè: ${linkPath}`);
      fs.symlinkSync(path.resolve(target), linkPath, 'junction');
      junctions.push({ link: path.resolve(linkPath), target: fs.realpathSync(path.resolve(target)) });
    },
    /** server tĩnh phục một thư mục build ở 127.0.0.1 (cổng ≥ 5190). /api/* → 404 như máy thật. */
    async serveStatic(dir) { const s = await serveStatic(dir); servers.push(s); return s; },
    // GPU thật nếu có (thế giới 3D chỉ chạy ~2 khung/giây khi render bằng phần mềm → mọi thao tác chờ
    // «phần tử đứng yên» của Playwright rất chậm); máy không có GPU thì Chromium tự quay về phần mềm
    async browser() { if (!browsers[0]) browsers[0] = await chromium.launch({ headless: true, args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost', '--no-proxy-server', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] }); return browsers[0]; },
    /** chạy lệnh con; quá giờ tự giết cả cây tiến trình */
    run(cmd, args, opts) { const p = runCmd(cmd, args, opts); kids.push(p.child); return p; },
    /** chạy một script npm của repo trong cây đang kiểm */
    npm(script, opts) { const p = npmCmd(script, opts); kids.push(p.child); return p; },
    async dispose() {
      for (const c of kids) { try { await killTree(c); } catch { /* đã thoát */ } }
      for (const b of browsers) { try { await b.close(); } catch { /* đã đóng */ } }
      for (const s of servers) { try { await s.close(); } catch { /* đã đóng */ } }
      for (const j of junctions) { try { removeLinkOrFile(j.link); } catch { /* bỏ */ } }
      for (const d of temps) { try { removeLinkOrFile(d); } catch { /* bỏ */ } }
      for (const j of junctions) if (!fs.existsSync(j.target)) throw new Error(`ĐÍCH JUNCTION BỊ MẤT SAU KHI DỌN: ${j.target}`);
    },
  };
}

async function serveStatic(dir) {
  dir = path.resolve(dir);
  const log = [];
  const server = http.createServer((req, res) => {
    let pathname = (req.url || '/').split('?')[0].split('#')[0];
    try { pathname = decodeURIComponent(pathname); } catch { /* giữ nguyên */ }
    const isApi = /^\/api\//.test(pathname);
    if (pathname === '/') pathname = '/index.html';
    if (req.method === 'OPTIONS') { res.writeHead(204, CORS); res.end(); return; }
    const notFound = (type) => { log.push({ path: pathname, status: 404, bytes: 0, api: isApi }); res.writeHead(404, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(type.startsWith('json') ? '{"ok":false,"err":"no_server"}' : 'not found'); };
    if (isApi) { notFound('application/json; charset=utf-8'); return; } // máy thật: capacitor://localhost/api/... không có gì phục
    if (req.method !== 'GET' && req.method !== 'HEAD') { log.push({ path: pathname, status: 405, bytes: 0 }); res.writeHead(405); res.end(); return; }
    const file = path.resolve(dir, '.' + path.posix.normalize(pathname));
    if (!(file === dir || file.startsWith(dir + path.sep))) { log.push({ path: pathname, status: 403, bytes: 0 }); res.writeHead(403); res.end(); return; }
    let st = null; try { st = fs.statSync(file); } catch { st = null; }
    if (!st || !st.isFile()) { notFound('text/plain; charset=utf-8'); return; }
    log.push({ path: pathname, status: 200, bytes: st.size });
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  });
  const port = await freePort();
  await new Promise((res, rej) => { server.once('error', rej); server.listen(port, '127.0.0.1', res); });
  return {
    port, base: `http://127.0.0.1:${port}`, log,
    /** tài nguyên thiếu = 404/403/405 của đường dẫn trông như tệp (API type /api, /zai không tính; thăm dò tuỳ chọn .hd.glb tính riêng) */
    missingAssets: () => log.filter((x) => x.status >= 400 && !x.api && looksLikeAsset(x.path) && !isOptionalHd(x.path)),
    /** số lần 404 của thăm dò tuỳ chọn <id>.hd.glb (không tính là thiếu; chỉ báo) */
    optionalProbes: () => log.filter((x) => x.status >= 400 && isOptionalHd(x.path)),
    /** lời gọi API theo đường dẫn TƯƠNG ĐỐI tới gốc gói (trên máy thật là capacitor://localhost → hỏng) */
    relativeApi: () => log.filter((x) => x.api || /^\/(zai|nvidia|groq|bigmodel|deepseek|openai|cf-ai)\//.test(x.path)),
    async close() {
      if (server.closeAllConnections) server.closeAllConnections();
      await new Promise((res) => server.close(() => res()));
    },
  };
}

/** giết cả cây tiến trình con (npm → node → vite): giết mỗi con không đủ trên Windows */
async function killTree(child) {
  if (!child || child.exitCode !== null || child.signalCode) return;
  try { spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 20000 }); } catch { /* bỏ */ }
  try { child.kill(); } catch { /* bỏ */ }
}

/**
 * chạy lệnh, gom stdout+stderr (giữ 240 000 ký tự cuối), quá giờ tự giết cả cây tiến trình.
 * Trả một Promise cho { code, signal, ms, out, timedOut }; promise có thêm .child (tiến trình con) để dọn khi kết thúc.
 */
export function runCmd(cmd, args, { cwd = ROOT, timeoutMs = 300000, shell = false, env = {} } = {}) {
  let child = null;
  const p = new Promise((resolve) => {
    const t0 = Date.now();
    let out = '', done = false;
    child = spawn(cmd, args, { cwd, shell, windowsHide: true, env: { ...process.env, CI: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    const grab = (b) => { out = (out + b.toString('utf8')).slice(-240000); };
    child.stdout.on('data', grab); child.stderr.on('data', grab);
    const finish = (r) => { if (done) return; done = true; clearTimeout(timer); resolve({ ...r, ms: Date.now() - t0, out }); };
    const timer = setTimeout(() => { if (done) return; killTree(child).then(() => finish({ code: null, signal: 'timeout', timedOut: true })); }, timeoutMs);
    child.once('error', (e) => finish({ code: -1, signal: null, out: out + `\n[lỗi mở lệnh] ${e.message}` }));
    child.once('close', (code, signal) => finish({ code, signal }));
  });
  p.child = child;
  return p;
}
export const npmRun = (script, opts = {}) => runCmd('npm', ['run', script], { shell: process.platform === 'win32', ...opts });
export const nodeRun = (args, opts = {}) => runCmd(process.execPath, args, opts);
/** chạy một script npm của repo (vd 'build:ios'); Windows: qua shell bằng NGUYÊN dòng lệnh, không ghép đối số */
export const npmCmd = (script, opts = {}) => (process.platform === 'win32' ? runCmd(`npm run ${script}`, [], { shell: true, ...opts }) : runCmd('npm', ['run', script], opts));

// ---------------------------------------------------------------------------
// GIT (chỉ đọc với cây đang kiểm): commit gốc, lịch sử, xuất cây của một commit ra thư mục tạm
// ---------------------------------------------------------------------------
export function git(tree, args) {
  const r = spawnSync('git', ['-C', tree, '-c', 'core.quotepath=false', ...args], { encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} lỗi ${r.status}: ${(r.stderr || '').slice(0, 300)}`);
  return r.stdout || '';
}
/**
 * commit GỐC của cây gói (bản chụp trước khi làm):HQ_GAME_LED_BASE_COMMIT ghi đè (SHA); không thì lấy commit
 * không có cha nào có chủ đề «… bản nền cho ios-game-led». Không thấy → null (kèm lý do).
 * HQ_GAME_LED_BASE_TREE: repo khác để đọc commit gốc (mặc định là chính cây đang kiểm).
 */
export function gitBaseCommit(tree = ROOT) {
  const src = process.env.HQ_GAME_LED_BASE_TREE || tree;
  if (process.env.HQ_GAME_LED_BASE_COMMIT) return git(src, ['rev-parse', '--verify', process.env.HQ_GAME_LED_BASE_COMMIT + '^{commit}']).trim();
  const roots = git(src, ['rev-list', '--max-parents=0', 'HEAD']).trim().split('\n').filter(Boolean);
  for (const r of roots) if (/bản nền cho ios-game-led/i.test(git(src, ['log', '-1', '--format=%s', r]))) return r;
  return null;
}
/** xuất một số đường dẫn của một commit ra thư mục (chỉ những đường dẫn có trong commit đó). Trả danh sách đã xuất. */
export function gitArchiveTo(tree, commit, wantedPaths, dest) {
  const have = new Set(git(tree, ['ls-tree', '--name-only', commit]).split('\n').map((s) => s.trim()).filter(Boolean));
  const use = wantedPaths.filter((p) => have.has(p));
  if (!use.length) throw new Error('commit không có đường dẫn nào trong danh sách');
  const buf = spawnSync('git', ['-C', tree, 'archive', '--format=tar', commit, '--', ...use], { windowsHide: true, maxBuffer: 1024 * 1024 * 1024 });
  if (buf.status !== 0) throw new Error(`git archive lỗi: ${String(buf.stderr).slice(0, 300)}`);
  fs.mkdirSync(dest, { recursive: true });
  // đưa kho tar qua stdin («-f -»): đường dẫn «C:\…» ở đối số -f bị tar của Git Bash hiểu thành tên máy từ xa
  const ex = spawnSync('tar', ['-x', '-f', '-', '-C', dest], { input: buf.stdout, encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  if (ex.status !== 0) throw new Error(`tar -x lỗi: ${(ex.stderr || '').slice(0, 300)}`);
  return use;
}
/** các commit sau commit gốc (cũ nhất trước): [{ c, subject, files }] */
export function commitsAfterBase(base = gitBaseCommit()) {
  if (!base) return [];
  return git(ROOT, ['rev-list', '--reverse', `${base}..HEAD`]).trim().split('\n').filter(Boolean).map((c) => ({ c, subject: git(ROOT, ['log', '-1', '--format=%s', c]).trim(), files: git(ROOT, ['diff-tree', '--no-commit-id', '--name-only', '-r', c]).split('\n').map((s) => s.trim()).filter(Boolean) }));
}
const BOI_FILES = /^src\/game\/(features\.js|stations\.js|fortune-[a-z-]+\.js|vanmenh-ui\.js|que-ui\.js|case-ui\.js)$/;
/** trong danh sách commit: những commit đụng mã nguồn dựng bản build (src/, index.html, game.html). Thứ tự thử: commit đụng src/game/features.js trước, rồi commit đụng module bói / vận hạn (BOI_FILES), cùng hạng thì mới nhất trước — chỉ là thứ tự ĐỂ TÌM cho nhanh, mọi commit trong danh sách đều được thử tới khi hết giờ */
export function sourceCommits(list) {
  const hit = list.filter((i) => i.files.some((f) => /^(src\/|index\.html$|game\.html$)/.test(f))); // list: cũ nhất trước
  const score = (i) => (i.files.includes('src/game/features.js') ? 2 : 0) + (i.files.some((f) => BOI_FILES.test(f)) ? 1 : 0);
  return hit.map((i, k) => ({ i, k, s: score(i) })).sort((x, y) => y.s - x.s || y.k - x.k).map((x) => x.i);
}
/**
 * bản nháp (git clone) của repo của cây, ở thư mục tạm: trong đó được tuỳ ý checkout / revert / reset —
 * không đụng repo gốc hay cây làm việc (chỉ đọc). Kèm junction chỉ đọc node_modules.
 * corpus: true (mặc định) → chép public/corpus (phần git bỏ qua) vào bản nháp để dựng được bản iOS;
 *         false → không chép: để chính build:ios của repo tự sinh kho (dùng cho b-13).
 */
export function cloneRepo(R, { corpus = true } = {}) {
  const dir = R.tempDir('hq-b-clone-');
  const r = spawnSync('git', ['clone', '-q', ROOT, dir], { encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git clone cây đang kiểm lỗi: ${(r.stderr || '').slice(0, 300)}`);
  R.junction(path.join(dir, 'node_modules'), path.join(ROOT, 'node_modules'));
  // public/corpus phải có để dựng bản iOS: CHÉP (11 MB), không dùng junction — script của repo chạy trong
  // bản nháp không thể ghi ngược vào cây đang kiểm
  if (corpus && fs.existsSync(path.join(ROOT, 'public', 'corpus'))) fs.cpSync(path.join(ROOT, 'public', 'corpus'), path.join(dir, 'public', 'corpus'), { recursive: true });
  return dir;
}
/**
 * đè phần thay đổi CHƯA COMMIT của cây làm việc (không gồm tệp bị git bỏ qua) lên một bản sao đã có
 * mã của HEAD → bản sao trùng với cây làm việc. Trả { copied, removed }.
 */
export function overlayWorktree(dest) {
  const parts = git(ROOT, ['status', '--porcelain=v1', '-z', '--untracked-files=all']).split('\0').filter(Boolean);
  let copied = 0, removed = 0;
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i], xy = entry.slice(0, 2), file = entry.slice(3);
    if (xy[0] === 'R' || xy[0] === 'C') i++; // -z: tên cũ nằm ở phần tử kế tiếp
    const from = path.join(ROOT, file), to = path.join(dest, file);
    if (fs.existsSync(from) && fs.statSync(from).isFile()) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); copied++; }
    else if (fs.existsSync(to)) { removeLinkOrFile(to); removed++; }
  }
  for (const n of fs.readdirSync(ROOT)) if (/^\.env(\.|$)/.test(n) && !/meshy/i.test(n) && fs.statSync(path.join(ROOT, n)).isFile()) { fs.copyFileSync(path.join(ROOT, n), path.join(dest, n)); copied++; }
  return { copied, removed };
}
/** lệnh git trong một bản nháp (được phép đổi trạng thái vì đó là bản sao của riêng script). Trả { code, out } */
export function gitIn(dir, args) {
  const r = spawnSync('git', ['-C', dir, '-c', 'core.quotepath=false', '-c', 'user.name=nghiem-thu', '-c', 'user.email=nghiem-thu@localhost', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
/** trong bản nháp: về đúng HEAD rồi gỡ một commit (revert). Trả true nếu gỡ sạch (xung đột → hoàn lại, false). */
export function revertInClone(clone, head, commit) {
  gitIn(clone, ['reset', '-q', '--hard', head]);
  gitIn(clone, ['clean', '-qfd']); // chỉ tệp chưa theo dõi KHÔNG bị bỏ qua (KHÔNG dùng -x: junction node_modules cũng bị bỏ qua); dist-ios/, public/corpus giữ nguyên
  const rv = gitIn(clone, ['revert', '--no-edit', commit]);
  if (rv.code !== 0) { gitIn(clone, ['revert', '--abort']); gitIn(clone, ['reset', '-q', '--hard', head]); return false; }
  return true;
}
/**
 * cây đang kiểm có phải là CÂY CHÍNH không (nơi đặt bộ nghiệm thu, node_modules thật, nhiều phiên
 * khác đang sửa — ở đó mọi lệnh npm / vite của repo ghi thẳng vào cây chính):
 *  (a) cây đang kiểm CHÍNH LÀ cây chứa thư viện này: so đường dẫn thật (đã qua junction) của cwd
 *      với thư mục gốc của chính file này — không phụ thuộc cây có commit gốc hay chưa (sau khi
 *      nhánh gói được gộp về, cây chính cũng có commit gốc «bản nền…» trong lịch sử);
 *  (b) dự phòng khi thư viện được chép đi nơi khác: cây chứa bản sao thư viện này mà không có
 *      commit gốc «bản nền cho ios-game-led» (sau khi nhánh gói được gộp về, cây chính CÓ commit gốc —
 *      lúc đó chỉ (a) còn nhận ra cây chính).
 * Chốt này được b-10 đo THẬT (chạy từng script có ghi file từ một cây vừa chứa thư viện vừa có commit gốc).
 */
/** đường dẫn thật của một thư mục: qua junction/symlink VÀ về đúng hoa/thường trên đĩa — Windows không phân biệt
 *  hoa/thường nhưng so chuỗi thì có: fs.realpathSync (bản JS) giữ nguyên hoa/thường như người gõ, chỉ
 *  fs.realpathSync.native mới trả tên thật. */
function realDir(p) {
  let r;
  try { r = fs.realpathSync.native(p); } catch { r = fs.realpathSync(p); }
  r = String(r).replace(/[\\/]+$/, '');
  return process.platform === 'win32' ? r.toLowerCase() : r;
}
export function isMainTree() {
  try {
    const home = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
    if (realDir(ROOT) === realDir(home)) return true;
  } catch { /* thư viện không nằm trong một cây — xét tiếp */ }
  if (!fs.existsSync(path.join(ROOT, 'scripts', 'acceptance-game-led', '_b-lib.mjs'))) return false;
  try { return !gitBaseCommit(ROOT); } catch { return true; }
}
/**
 * CHỐT cho script của bộ có ghi file / dựng build / chạy lệnh của repo: đang ở CÂY CHÍNH thì in một
 * dòng KHÔNG ĐẠT và trả true để thân kiểm dừng ngay (trước khi ghi gì, dựng gì). what = việc script
 * này sẽ làm (để in cho người chạy biết).
 * Dùng đầu thân kiểm: `if (refuseOnMainTree(rep, '…')) return;`
 */
export function refuseOnMainTree(rep, what) {
  if (!isMainTree()) return false;
  rep.fail(`cây đang kiểm (${ROOT}) là CÂY CHÍNH — script này ${what} nên KHÔNG được chạy ở đây. Chạy với cwd = cây gói (bản chụp riêng của repo), không phải cây chính.`);
  return true;
}
/** nội dung một đường dẫn ở commit gốc (để so với bản hiện tại mà không phải xuất cả cây) */
export function baseFile(rel, base = gitBaseCommit()) { try { return git(ROOT, ['show', `${base}:${rel}`]); } catch { return null; } }

// ---------------------------------------------------------------------------
// DỰNG BẢN BUILD RA THƯ MỤC TẠM bằng chính vite.config.js của gốc mã tương ứng.
//   cwd đặt ở thư mục tạm → plugin sw-auto-version (ghi dist/sw.js theo cwd) không đụng cây;
//   đầu vào truyền tuyệt đối → không phụ thuộc cwd.
// ---------------------------------------------------------------------------
export async function viteBuildTemp({ root, mode, outDir }) {
  const vite = await import('vite');
  const cwd0 = process.cwd();
  const scratch = path.join(path.dirname(outDir), `cwd-${process.pid}-${Date.now()}`);
  fs.mkdirSync(scratch, { recursive: true });
  process.chdir(scratch);
  try {
    await vite.build({
      root, configFile: path.join(root, 'vite.config.js'), mode, logLevel: 'error',
      build: { outDir, emptyOutDir: true, rollupOptions: { input: { index: path.join(root, 'index.html'), ...(mode === 'ios' ? {} : { game: path.join(root, 'game.html') }) } } },
    });
  } finally { process.chdir(cwd0); try { removeLinkOrFile(scratch); } catch { /* bỏ */ } }
  return outDir;
}
/** nhánh web (không phải iOS) của chính mã đang kiểm, dựng ra Temp để quan sát */
export async function buildWebTemp(R) { return buildWebOf(R, ROOT); }
/** bản web của một gốc mã bất kỳ (thư mục tạm), dựng ra thư mục tạm. Không ghi vào gốc đó. */
export async function buildWebOf(R, root) { const outDir = path.join(R.tempDir('hq-b-web-'), 'dist-web'); return viteBuildTemp({ root, mode: 'production', outDir }); }
/**
 * xuất MÃ NGUỒN của commit gốc ra thư mục tạm (chỉ đọc git, không đụng cây làm việc) + junction chỉ đọc
 * node_modules và public → dựng được bản build của «trước khi làm» để so. Trả { dir, commit, exported } hoặc null.
 */
export function checkoutBase(R, commit = gitBaseCommit()) { return checkoutCommit(R, commit); }
/** như checkoutBase nhưng với commit bất kỳ (vd HEAD) */
export function checkoutCommit(R, commit) {
  if (!commit) return null;
  const dir = R.tempDir('hq-b-src-');
  const exported = gitArchiveTo(process.env.HQ_GAME_LED_BASE_TREE || ROOT, commit, ['src', 'scripts', 'index.html', 'game.html', 'vite.config.js', 'vite.career.config.mjs', 'package.json', 'package-lock.json', 'worker', 'functions'], dir);
  R.junction(path.join(dir, 'node_modules'), path.join(ROOT, 'node_modules'));
  R.junction(path.join(dir, 'public'), path.join(ROOT, 'public'));
  return { dir, commit, exported };
}
/**
 * dựng bản iOS cho một gốc mã đã xuất (đúng kiểu build:ios nhưng BỎ build-corpus — bước đó ghi vào
 * public/corpus; ở đây dùng nguyên kho đã có). dist-ios nằm tại <root>/dist-ios.
 */
export async function buildIosOf(R, root) {
  const dist = path.join(root, 'dist-ios');
  await viteBuildTemp({ root, mode: 'ios', outDir: dist });
  const post = await R.run(process.execPath, ['scripts/ios-postbuild.mjs'], { cwd: root, timeoutMs: 180000, env: NO_NET });
  if (post.code !== 0) throw new Error(`ios-postbuild của ${root} lỗi ${post.code}: ${String(post.out).slice(-300)}`);
  return dist;
}
/** mạng ngoài bị chặn cho tiến trình con: mọi yêu cầu HTTP(S) không phải loopback đi qua một proxy chết ở cổng 9 */
export const NO_NET = { NODE_USE_ENV_PROXY: '1', HTTP_PROXY: 'http://127.0.0.1:9', HTTPS_PROXY: 'http://127.0.0.1:9', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' };

/**
 * (chạy TRONG TRANG do script của repo mở) BỘ QUAN SÁT: không sửa gì, chỉ nhìn DOM theo nhịp 200 ms và in
 * một dòng console cho mỗi hành vi xuất hiện LẦN ĐẦU — tiến trình con ghi lại vào sổ quan sát. Nhờ đó biết
 * được script đã THỰC SỰ làm gì (chứ không chỉ đọc mã thoát):
 *   vao-the-gioi · khung-hoi-thay · gian-boi:<id> (14 gian bói / vận hạn, hoặc thẻ Xăm / Đèn của Sổ Mệnh) ·
 *   an-khach-buoc-1 · roi-game-ve-vo · thu-vien-go:<chuỗi đã gõ> · thu-vien-ket-qua · trinh-doc-mo ·
 *   tra-cuu:nguon / hoc / doi-chieu / ghi-chu / chart-lab
 */
function hqPageObserver() {
  const TAG = '[nghiệm thu] quan sát: ';
  const DIV = ['xam', 'sen', 'que', 'vanbia', 'van0', 'van1', 'van2', 'van3', 'van4', 'van5', 'van6', 'van7', 'van8', 'thaitue'];
  const seen = new Set();
  const say = (k) => { if (seen.has(k)) return; seen.add(k); try { console.log(TAG + k); } catch (e) { /* trang đã đóng */ } };
  const vis = (el) => { try { if (!el || el.hidden) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 1 && r.height > 1 && !el.closest('[hidden]'); } catch (e) { return false; } };
  const any = (sel) => { for (const el of document.querySelectorAll(sel)) if (vis(el)) return true; return false; };
  const txt = (el) => ((el && el.textContent) || '').trim().replace(/\s+/g, ' ');
  const tick = () => {
    try {
      const gate = document.getElementById('hq-gate'), hud = document.getElementById('hq-game'), canvas = document.getElementById('hq-canvas');
      if (vis(hud) && vis(canvas) && canvas.width > 100 && !!(window.__hq && window.__hq.renderer)) say('vao-the-gioi');
      if (vis(document.querySelector('.hq-master input[name="q"], .hq-master textarea[name="q"]'))) say('khung-hoi-thay');
      if (vis(document.getElementById('hq-panel')) && document.getElementById('hq-panel-body')) {
        const body = document.getElementById('hq-panel-body');
        const title = txt(document.getElementById('hq-panel-title'));
        if (title) say('bảng:' + title); // lần đầu mỗi bảng của game hiện ra (để đọc lại script đã mở những bảng nào)
        const list = (window.__hq && Array.isArray(window.__hq.STATIONS)) ? window.__hq.STATIONS : [];
        const st = list.find((s) => s && String((s && (s.name || s.title)) || '').trim().replace(/\s+/g, ' ') === title);
        if (st && DIV.includes(st.id)) say('gian-boi:' + st.id);
        if (/^sổ mệnh$/i.test(title)) { const on = body.querySelector('[role="tab"][aria-selected="true"]'); if (on && /^(xăm|đèn)$/i.test(txt(on))) say('gian-boi:sou-menh-' + txt(on).toLowerCase()); }
        const ct = body.querySelector('.hq-case [data-role="title"]');
        if (ct && /bước\s*1\s*\/\s*6|step\s*1\s*\/\s*6/i.test(txt(ct))) say('an-khach-buoc-1');
      }
      const q = document.getElementById('ios-lib-q');
      if (q && vis(q) && String(q.value || '').trim()) say('thu-vien-go:' + String(q.value).trim().slice(0, 40));
      if (any('.ios-list-item')) say('thu-vien-ket-qua');
      if (any('.ios-reader-title')) say('trinh-doc-mo');
      if (any('.ios-source-row')) say('tra-cuu:nguon');
      if (any('.ios-learn')) say('tra-cuu:hoc');
      if (any('.ios-compare')) say('tra-cuu:doi-chieu');
      if (vis(document.getElementById('ios-panel-notes'))) say('tra-cuu:ghi-chu');
      if (vis(document.getElementById('ios-panel-lab'))) say('tra-cuu:chart-lab');
      const ov = document.getElementById('hq-overlay');
      if (seen.has('vao-the-gioi') && ov && (ov.hidden || !vis(ov)) && !vis(gate) && any('#ios-root [role="tabpanel"], #ios-root .ios-panel')) say('roi-game-ve-vo');
    } catch (e) { /* trang đang đổi */ }
  }
  // nhìn theo SỰ KIỆN DOM (không chỉ theo nhịp): script kiểm mở rồi đóng một bảng rất nhanh (dưới 200 ms)
  // thì soi theo nhịp sẽ bỏ sót — mọi thay đổi DOM đều chấm một lần ngay sau đó, cộng nhịp 200 ms làm nền.
  let queued = false;
  const soon = () => { if (queued) return; queued = true; Promise.resolve().then(() => { queued = false; tick(); }); };
  try { new MutationObserver(soon).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class', 'style', 'aria-selected', 'aria-hidden', 'value'] }); } catch (e) { /* không có MutationObserver */ }
  setInterval(tick, 200);
}

/**
 * (chạy trong TIẾN TRÌNH CON, nạp trước script kiểm của chính repo — NODE_OPTIONS --import):
 *  · chặn mọi kết nối ra ngoài localhost — http/https.request của node ném lỗi nếu máy chủ không phải loopback;
 *  · trình duyệt do Playwright mở với mọi tên miền ngoài 127.0.0.1/localhost đều không phân giải được;
 *  · cấm cài đặt gói;
 *  · server mà script mở: GHI LẠI lệnh listen (cổng, máy chủ, dòng gọi) vào sổ HQ_ACC_CALL_LOG — KHÔNG sửa cổng.
 *    Chỉ ép máy chủ về loopback để không mở ra ngoài máy; việc ghi máy chủ sai vẫn nằm trong sổ. Server thật sự
 *    dùng để phục bản build được ghi lại thành bản ghi «serve» (b-14 dựa vào đó để kết luận);
 *  · khi có HQ_ACC_OBSERVE_LOG: gắn bộ quan sát vào mọi trang của trình duyệt mà script mở.
 * Đồng bộ (không await) để mọi lớp bảo vệ đứng chắc TRƯỚC khi script của repo bắt đầu chạy.
 */
function hqPreloadMain(require, OBSERVER) {
  const { syncBuiltinESMExports, createRequire } = require('node:module');
  const path = require('node:path');
  const cp = require('node:child_process');
  const net = require('node:net');
  const fs = require('node:fs');
  const LOOP = new Set(['127.0.0.1', 'localhost', '::1', '']);
  const isLoop = (h) => LOOP.has(String(h === undefined || h === null ? '' : h).toLowerCase());
  const tag = '[nghiệm thu] chặn: ';
  for (const name of ['node:http', 'node:https']) {
    const mod = require(name);
    const orig = mod.request;
    mod.request = function (...a) {
      let u = a[0];
      if (u && typeof u === 'object' && typeof u.on === 'function') u = a[1];
      try {
        const o = (typeof u === 'string' || u instanceof URL) ? new URL(String(u), 'http://127.0.0.1/') : (u || {});
        const host = String(o.hostname || o.host || '').replace(/:\d+$/, '').replace(/^\[(.*)\]$/, '$1').toLowerCase();
        if (!LOOP.has(host)) throw new Error(tag + 'kết nối ra ngoài localhost: ' + (host || '(không rõ máy chủ)'));
      } catch (e) { if (String(e && e.message).startsWith(tag)) throw e; }
      return orig.apply(this, a);
    };
    // như node:http.get gốc: gửi luôn yêu cầu (req.end()) — thiếu req.end() thì yêu cầu không bao giờ đi ra, script tự gọi máy chủ của mình sẽ treo
    mod.get = function (...a) { const req = mod.request(...a); if (req && typeof req.end === 'function') req.end(); return req; };
  }
  // server mà script mở: ghi lại lệnh (không sửa cổng), chỉ ép máy chủ về loopback
  const CALL_LOG = process.env.HQ_ACC_CALL_LOG || '';
  const write = (o) => { if (!CALL_LOG) return; try { fs.appendFileSync(CALL_LOG, JSON.stringify(o) + '\n'); } catch (e) { /* không ghi được sổ */ } };
  const caller = () => { const st = String((new Error().stack || '')).split('\n'); for (let i = 2; i < st.length && i < 12; i++) { const l = st[i].trim(); if (l && !/no-egress|node:(net|http|https|internal|tls|_http|stream)/.test(l)) return l; } return ''; };
  const track = (server, info) => {
    let used = false, actual = null;
    const done = () => { if (info.done) return; info.done = true; if (used) write({ k: 'serve', pid: info.pid, main: info.main, port: info.port, host: info.host, at: info.at, actual }); };
    server.on('listening', () => { try { const a = server.address(); actual = a && a.port; } catch (e) { /* bỏ */ } });
    server.on('request', () => { used = true; });
    server.on('upgrade', () => { used = true; });
    server.on('close', done);
    process.once('exit', done);
  };
  const origListen = net.Server.prototype.listen;
  net.Server.prototype.listen = function (...a) {
    try {
      let port, host;
      if (a[0] && typeof a[0] === 'object') { port = a[0].port; host = a[0].host; }
      else if (typeof a[0] === 'number' || (typeof a[0] === 'string' && /^\d+$/.test(a[0]))) { port = a[0]; host = typeof a[1] === 'string' ? a[1] : undefined; }
      if (port !== undefined) { const info = { k: 'listen', pid: process.pid, main: String(process.argv[1] || ''), port: String(port), host: host === undefined || host === null ? null : String(host), at: caller(), done: false }; write(info); track(this, info); }
    } catch (e) { /* bỏ */ }
    if (a[0] && typeof a[0] === 'object') { if (!isLoop(a[0].host)) a[0] = { ...a[0], host: '127.0.0.1' }; }
    else if (typeof a[0] === 'number' || (typeof a[0] === 'string' && /^\d+$/.test(a[0]))) {
      if (a[1] === undefined || a[1] === null || typeof a[1] === 'function') a.splice(1, 0, '127.0.0.1');
      else if (!isLoop(a[1])) a[1] = '127.0.0.1';
    }
    return origListen.apply(this, a);
  };
  // cấm cài đặt gói (node_modules của bản nháp là junction tới node_modules dùng chung)
  const INSTALL = /\b(npm|npm\.cmd|pnpm|yarn|yarn\.cmd|bun)(\.exe)?("?)\s+(("?[\w@./-]+"?\s+)*)(install|ci|i|add|update)\b/i;
  for (const name of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync']) {
    const orig = cp[name];
    cp[name] = function (cmd, ...rest) {
      const line = [cmd].concat(Array.isArray(rest[0]) ? rest[0] : (rest[0] === undefined || rest[0] === null ? [] : [rest[0]])).filter((x) => typeof x === 'string').join(' ');
      if (INSTALL.test(line)) throw new Error(tag + 'cài đặt gói: ' + line.slice(0, 80));
      return orig.call(this, cmd, ...rest);
    };
  }
  syncBuiltinESMExports();
  // trình duyệt do Playwright mở: không phân giải được tên miền ngoài; tuỳ chọn gắn bộ quan sát
  const ARGS = ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost', '--no-proxy-server', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
  let pw = null;
  try { pw = createRequire(path.join(process.cwd(), 'package.json'))('playwright'); } catch { try { pw = createRequire(path.join(process.cwd(), 'package.json'))('@playwright/test'); } catch { pw = null; } }
  const OBS_LOG = process.env.HQ_ACC_OBSERVE_LOG || '';
  const OTAG = '[nghiệm thu] quan sát: ';
  const hookPage = (pg) => { pg.on('console', (m) => { try { const t = m.text(); if (typeof t === 'string' && t.startsWith(OTAG)) fs.appendFileSync(OBS_LOG, JSON.stringify({ ev: t.slice(OTAG.length).trim(), t: Date.now() }) + '\n'); } catch (e) { /* bỏ */ } }); };
  const hookContext = async (ctx) => { if (OBS_LOG) { await ctx.addInitScript({ content: '(' + OBSERVER.toString() + ')()' }).catch(() => {}); ctx.on('page', hookPage); } return ctx; };
  if (pw) for (const n of ['chromium', 'firefox', 'webkit']) {
    const b = pw[n];
    if (!b) continue;
    if (typeof b.launch === 'function') { const o = b.launch.bind(b); b.launch = async (opts = {}) => { const browser = await o({ ...opts, args: [...((opts && opts.args) || []), ...ARGS] }); if (OBS_LOG) { const nc = browser.newContext.bind(browser); browser.newContext = async (...c) => hookContext(await nc(...c)); } return browser; }; }
    if (typeof b.launchPersistentContext === 'function') { const o = b.launchPersistentContext.bind(b); b.launchPersistentContext = async (dir, opts = {}) => hookContext(await o(dir, { ...opts, args: [...((opts && opts.args) || []), ...ARGS] })); }
  }
}
function preloadSource() {
  return `import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);\nconst OBSERVER = ${hqPageObserver.toString()};\ntry { (${hqPreloadMain.toString()})(require, OBSERVER); } catch (e) { try { console.error('[nghiệm thu] bộ nạp trước lỗi: ' + (e && e.message)); } catch (x) { /* bỏ */ } }\n`;
}
function readJsonl(file) {
  let s = ''; try { s = fs.readFileSync(file, 'utf8'); } catch { return []; }
  const out = [];
  for (const l of s.split('\n')) { const t = l.trim(); if (!t) continue; try { out.push(JSON.parse(t)); } catch { /* dòng chưa ghi xong */ } }
  return out;
}
/**
 * chạy MỘT SCRIPT KIỂM CỦA CHÍNH CÂY (vd scripts/verify-ios-review-path.mjs) với cwd = root, mạng ngoài bị
 * chặn ở mọi tầng (NO_NET + bộ nạp trước ở trên). observe: true → gắn bộ quan sát. Trả
 * { code, ms, out, timedOut, calls: [lệnh listen / serve đã ghi], events: [hành vi đã thấy] }.
 */
export async function runRepoScript(R, { root, script = 'scripts/verify-ios-review-path.mjs', timeoutMs = 240000, observe = false } = {}) {
  const dir = R.tempDir('hq-b-nonet-');
  const file = path.join(dir, 'no-egress.mjs');
  fs.writeFileSync(file, preloadSource());
  const callLog = path.join(dir, 'listen.jsonl'), obsLog = path.join(dir, 'observe.jsonl');
  const env = { ...NO_NET, NODE_OPTIONS: `--import=${pathToFileURL(file).href}`, HQ_ACC_CALL_LOG: callLog };
  if (observe) env.HQ_ACC_OBSERVE_LOG = obsLog;
  const r = await R.run(process.execPath, [script], { cwd: root, timeoutMs, env });
  return { ...r, calls: readJsonl(callLog), events: readJsonl(obsLog) };
}
const CRASH = /ERR_MODULE_NOT_FOUND|Cannot find (module|package)|ERR_PNPM|browserType\.launch|Executable doesn't exist|EADDRINUSE|SyntaxError|ENOENT|Thiếu dist-ios|\[nghiệm thu\] chặn:|bộ nạp trước lỗi/i;
const ASSERT_LINE = /(^|\s)(FAIL|KHÔNG ĐẠT|✗|✖|✘|not ok)(\s|$|:)|\bfailed\b/i;
const TIMEOUT_LINE = /Timeout|timed out|time-?out/i;
const ERROR_LINE = /Error|lỗi|Exception/i;
/** những dòng cuối có ý nghĩa của một đầu ra lệnh (bỏ dòng phiên bản node / cảnh báo deprecated của node) */
export function tailLines(out, n = 2) {
  const ls = String(out || '').split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !/^Node\.js v\d/.test(s) && !/^\(Use `node --trace-deprecation/.test(s) && !/DeprecationWarning: Passing args to a child process/.test(s));
  return ls.slice(-n).join(' / ');
}
/**
 * đọc kết quả một script kiểm của repo. Trả { pass, verdict, cause, failLines, crash, tail, timedOut }.
 *  · verdict («tự báo không đạt») = thoát ≠ 0 do chính script, không bị giết vì quá giờ, không sập vì môi trường;
 *  · cause = lý do dừng: 'pass' · 'assert' (script in MỘT DÒNG KHẲNG ĐỊNH không đạt: FAIL / ✗ / KHÔNG ĐẠT / not ok,
 *    hoặc lỗi kiểu AssertionError) · 'timeout' (chỉ vì chờ một phần tử quá giờ — script ném lỗi, không tự khẳng
 *    định) · 'error' (lỗi khác do ném ra) · 'crash' (sập vì môi trường: thiếu module, không mở được trình duyệt…)
 *    · 'killed' (bị giết vì chạy quá giờ).
 */
export function readScriptResult(r) {
  const out = String(r.out || '');
  const lines = out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  // dòng tổng kết kiểu «[review-path] 27 PASS / 0 FAIL» KHÔNG phải một khẳng định thất bại (0 FAIL) — chỉ khi số FAIL > 0 mới tính
  const zeroFail = (l) => /\b0\s*FAIL\b/.test(l) && !/\b[1-9]\d*\s*FAIL\b/.test(l);
  const failLines = lines.filter((l) => ASSERT_LINE.test(l) && !zeroFail(l));
  const assertErr = lines.filter((l) => /AssertionError/.test(l));
  const timeLines = lines.filter((l) => TIMEOUT_LINE.test(l) && !/^\s*at\s/.test(l));
  const errLines = lines.filter((l) => ERROR_LINE.test(l) && !/^\s*at\s/.test(l));
  const crash = lines.filter((l) => CRASH.test(l));
  const why = failLines.length ? failLines : assertErr.length ? assertErr : timeLines.length ? timeLines.slice(0, 1) : errLines.slice(0, 1);
  const cause = r.code === 0 ? 'pass' : r.timedOut ? 'killed' : crash.length ? 'crash' : (failLines.length || assertErr.length) ? 'assert' : timeLines.length ? 'timeout' : 'error';
  return { code: r.code, pass: r.code === 0, verdict: r.code !== 0 && !r.timedOut && crash.length === 0, cause, failLines: why, crash, tail: lines.slice(-1)[0] || '', timedOut: !!r.timedOut, calls: r.calls || [], events: r.events || [], reported: failLines.length > 0 || assertErr.length > 0 };
}
/**
 * script TỰ BÁO KHÔNG ĐẠT trên một bản bị phá:
 *  (i) chính script thoát ≠ 0 (không bị giết vì quá giờ, không sập vì môi trường) — như trước; hoặc
 *  (ii) phép đo phải dừng nó vì quá giờ NHƯNG TRƯỚC ĐÓ nó ĐÃ IN một dòng khẳng định không đạt của chính mình
 *      (FAIL / ✗ / KHÔNG ĐẠT / not ok / AssertionError) — script kiểu «mỗi bước bọc lại, lỗi cũng đi tiếp» sau khi báo
 *      không đạt vẫn chạy nốt các bước sau (ở bản bị phá, mỗi bước hỏng chờ tới hết giờ nên rất lâu): nó đã phát hiện
 *      và đã báo lỗi; treo im lặng không in dòng nào thì KHÔNG tính.
 * Script in FAIL mà vẫn thoát 0 thì ở (i) bị bắt ngay (thoát 0 trên bản bị phá = vẫn báo ĐẠT).
 */
export const selfReported = (r) => !!r && (r.verdict || (!!r.timedOut && r.reported === true));
/** câu chữ vì sao bị dừng (rỗng nếu script tự thoát) */
export const stoppedNote = (r) => (r && r.timedOut ? ` · phép đo dừng script này sau ${Math.round((r.ms || 0) / 1000)} s (quá thời lượng cho phép của lần chạy)` : '');
/** câu chữ tóm tắt kết quả một script kiểm của repo */
export const saidOf = (r) => r.pass ? `thoát 0 · «${r.tail.slice(0, 110)}»` : (r.timedOut && r.reported) ? `đã tự in dòng khẳng định không đạt («${(r.failLines[0] || r.tail).slice(0, 140)}») rồi vẫn chạy tiếp các bước sau — phép đo dừng nó sau ${Math.round((r.ms || 0) / 1000)} s` : r.timedOut ? `bị giết vì chạy quá ${Math.round((r.ms || 0) / 1000)} s mà KHÔNG in dòng khẳng định / lỗi nào của chính script (chỉ có «${(r.failLines[0] || r.tail).slice(0, 110)}»)` : !r.verdict ? `thoát ≠ 0 nhưng vì SẬP / BỊ CHẶN (không phải tự báo): «${(r.crash[0] || r.tail).slice(0, 160)}»` : r.cause === 'assert' ? `tự báo không đạt bằng một khẳng định của script: «${(r.failLines[0] || r.tail).slice(0, 140)}»` : r.cause === 'timeout' ? `thoát ${r.code ?? '≠ 0'} CHỈ vì chờ một phần tử quá giờ (không có khẳng định nào của script): «${(r.failLines[0] || r.tail).slice(0, 140)}»` : `thoát ${r.code ?? '≠ 0'}, tự báo không đạt: «${(r.failLines[0] || r.tail).slice(0, 140)}»`;
/** những hành vi bộ quan sát đã thấy: has(name) khớp đúng tên hoặc tiền tố «name:…» */
export function seenEvents(events = []) {
  const raw = events.map((e) => String((e && e.ev) || '')).filter(Boolean);
  const has = (name) => raw.some((x) => x === name || x.startsWith(name + ':'));
  const first = (prefix) => (raw.find((x) => x.startsWith(prefix)) || '').slice(prefix.length);
  return { raw, has, first, count: raw.length };
}
/**
 * kết luận về server mà script kiểm mở (quy định nghiệm thu: chỉ localhost, CỔNG TRỐNG từ 5190 trở lên), dựa trên
 * sổ lệnh listen/serve của bộ nạp trước. KHÔNG ĐẠT khi server dùng để phục: listen(0) (hệ điều hành chọn cổng —
 * có thể dưới 5190), cổng cố định ghi thẳng bằng con số trong mã, cổng dưới 5190, hoặc không ghi máy chủ loopback.
 * Cổng lấy từ một biến / biểu thức (vd chọn cổng trống rồi mới listen) và máy chủ '127.0.0.1' → đạt.
 */
export function listenCompliance(calls = [], root = ROOT) {
  const listens = calls.filter((c) => c.k === 'listen');
  const serves = calls.filter((c) => c.k === 'serve');
  const short = (at) => { const cs = callSite(at); return cs ? `${path.basename(cs.file)}:${cs.line}` : '(không rõ dòng)'; };
  if (!listens.length) return { ok: false, n: 0, bad: ['script không mở bất kỳ server HTTP nào (không có lệnh listen nào được ghi lại)'], notes: [] };
  if (!serves.length) return { ok: false, n: 0, bad: ['script mở server nhưng không có server nào thực sự phục bản build (không nhận yêu cầu nào) — không đo được cổng/máy chủ'], notes: listens.map((c) => `listen(${c.port}${c.host ? `, «${c.host}»` : ''}) ${short(c.at)}`) };
  const bad = [], notes = [];
  for (const c of serves) {
    const where = short(c.at), p = Number(c.port);
    const lit = Number.isFinite(p) ? literalPort(c, root) : { literal: false, reason: '' };
    if (p === 0) bad.push(`listen(0) — để hệ điều hành chọn cổng, có thể rơi dưới ${MIN_PORT} (${where})`);
    else if (Number.isFinite(p) && p < MIN_PORT) bad.push(`cổng ${p} dưới ${MIN_PORT} (${where})`);
    else if (lit.literal) bad.push(lit.reason + ` — không chọn cổng trống (${where})`);
    else notes.push(`cổng ${c.actual || c.port} ${lit.reason || 'lấy từ một biến / biểu thức'}`);
    if (c.host === null || c.host === undefined || c.host === '') bad.push(`listen không ghi máy chủ — server mở ở mọi giao diện chứ không phải chỉ localhost (${where})`);
    else if (!/^(127\.0\.0\.1|localhost|::1)$/i.test(c.host)) bad.push(`máy chủ «${c.host}» không phải loopback (${where};` + ' bộ nạp đã ép về 127.0.0.1)');
  }
  return { ok: bad.length === 0, n: serves.length, bad: [...new Set(bad)], notes: [...new Set(notes)] };
}
/** vị trí trong mã của script nơi gọi listen (theo dòng ngăn xếp của lệnh gọi): { file, line }, hoặc null nếu không đọc ra được.
 *  Chấp nhận cả địa chỉ file:///… (script .mjs) lẫn đường dẫn thường, kể cả đường dẫn có dấu cách (script .cjs). */
function callSite(at) {
  const s = String(at || '');
  const m = /\((.+?):(\d+):\d+\)\s*$/.exec(s) || /(?:^|\s)(\S+?):(\d+):\d+\s*$/.exec(s) || /(?:^|\s)([A-Za-z]:\\\S.*?):(\d+):\d+\s*$/.exec(s);
  if (!m) return null;
  let file = m[1];
  if (/^file:\/\//i.test(file)) { file = file.replace(/^file:\/\/\//i, ''); try { file = decodeURIComponent(file); } catch { /* giữ nguyên */ } }
  return { file, line: Number(m[2]) };
}
/** cổng của lệnh listen có phải là SỐ GHI THẲNG trong mã (hoặc một hằng số tên gọi bằng con số) không.
 *  Cố định = biểu thức cổng của lệnh listen ghi đúng con số đang nghe: viết thẳng «listen(5199, …)» (kể cả cuộc gọi
 *  xuống dòng, hoặc «listen({ host, port: 5199 })»), hoặc một tên mà lời khai báo cuối cùng trước dòng gọi gán bằng
 *  đúng số đó («const PORT = 5199;», «let port = process.env.PORT || 5199;»), hoặc một biểu thức chỉ để số đó lên.
 *  KHÔNG tính là cố định khi script tự tăng cổng rồi nghe lại khi gặp cổng bận («EADDRINUSE … + 1 … listen(…)») — đó là
 *  cách chọn cổng trống lúc chạy (đi từ một hằng số gốc lên), không phải một cổng cố định. */
function literalPort(c, root) {
  const cs = callSite(c.at);
  if (!cs) return { literal: false, reason: '' };
  let lines; try { lines = fs.readFileSync(cs.file, 'utf8').split(/\r?\n/); } catch { return { literal: false, reason: '' }; }
  const src = lines.join('\n');
  const retryUp = /EADDRINUSE[\s\S]{0,500}(?:\+\+|\+=\s*1|\+\s*1)[\s\S]{0,500}\.listen\(/.test(src);
  const port = Number(c.port);
  // biểu thức cổng của lệnh listen: chữ đầu tiên trong ngoặc (cuộc gọi có thể xuống dòng)…
  const win = lines.slice(Math.max(0, cs.line - 1), cs.line + 4).join('\n');
  const call = /\.listen\(\s*([\s\S]*?)[,)]/.exec(win);
  let expr = call ? call[1].trim() : '';
  // …hoặc giá trị sau «port:» của dạng listen({ host, port })
  const obj = /\.listen\(\s*(\{[\s\S]*?\})\s*,?\s*[),]/.exec(win);
  const objPort = obj ? /\bport\s*:\s*([^,}]+)/.exec(obj[1]) : null;
  if (objPort) expr = objPort[1].trim();
  // «văn bản ghi đúng số cổng này» = một số đứng riêng (không dính vào số khác hay vào một số thập phân), hoặc một
  // phép tính chỉ toàn số và toán tử (+ * / % − ngoặc) có kết quả bằng số đó («5100 + 99»)
  const writesPort = (text) => {
    if (text.length > 0 && new RegExp('(?<![\\d.])' + port + '(?![\\d.])').test(text)) return true;
    if (/^[\d\s()+*/%().-]+$/.test(text) && /[+*/%-]/.test(text)) { try { return Number(Function('"use strict";return (' + text + ')')()) === port; } catch { return false; } }
    return false;
  };
  const num = /^\d+$/.test(expr), name = /^[A-Za-z_$][\w$]*$/.test(expr);
  let fixed = num && Number(expr) === port;
  if (!fixed && name) {
    const before = lines.slice(0, Math.max(0, cs.line - 1)).join('\n');
    const decl = new RegExp('(?:const|let|var)\\s+' + expr.replace(/\$/g, '\\$') + '\\s*=\\s*([^;\\n]+)', 'g');
    let d, init = '';
    while ((d = decl.exec(before))) init = d[1].trim();
    fixed = !!init && !/\(/.test(init) && writesPort(init); // lời khai báo ghi số này mà không gọi gì (vd «process.env.PORT || 5199»)
  } else if (!fixed && !num && !name) fixed = writesPort(expr);
  if (!fixed) return { literal: false, reason: '' };
  return retryUp ? { literal: false, reason: `đi từ một hằng số gốc (${port}) nhưng script tự tăng rồi nghe lại khi cổng bận (EADDRINUSE)` } : { literal: true, reason: `cổng cố định ${port} ghi thẳng bằng con số` };
}
/** đè toàn bộ thư mục scripts/ của cây lên thư mục scripts/ của một bản nháp (script kiểm hiện tại có thể cần file phụ mới đặt cạnh nó) */
export function copyScriptsOver(destRoot) { fs.cpSync(path.join(ROOT, 'scripts'), path.join(destRoot, 'scripts'), { recursive: true }); return destRoot; }
/**
 * đè MÃ NGUỒN + script HIỆN TẠI của cây lên một bản nháp (src/, scripts/, index.html, game.html, vite.config.js…):
 * bản nháp sau đó có «mã/artifact mới» của cây nhưng vẫn giữ bản build cũ đã dựng sẵn trong dist-ios/.
 */
export function copySourceOver(destRoot) {
  copyScriptsOver(destRoot);
  fs.cpSync(path.join(ROOT, 'src'), path.join(destRoot, 'src'), { recursive: true });
  for (const p of ['index.html', 'game.html', 'vite.config.js', 'vite.career.config.mjs', 'package.json', 'package-lock.json', 'capacitor.config.json', 'worker', 'functions']) {
    const from = path.join(ROOT, p); if (!fs.existsSync(from)) continue;
    fs.cpSync(from, path.join(destRoot, p), { recursive: true });
  }
  return destRoot;
}
/** sao chép một thư mục build bằng LIÊN KẾT CỨNG (nhanh, không chép hàng trăm MB). Trả số tệp. */
export function cloneDistHardlink(src, dest) {
  let n = 0;
  const walk = (s, d) => {
    fs.mkdirSync(d, { recursive: true });
    for (const e of fs.readdirSync(s, { withFileTypes: true })) {
      const sp = path.join(s, e.name), dp = path.join(d, e.name);
      if (e.isDirectory()) walk(sp, dp);
      else { fs.linkSync(sp, dp); n++; }
    }
  };
  walk(src, dest);
  return n;
}
/** thay một tệp trong bản sao liên kết cứng: PHẢI gỡ liên kết trước rồi ghi tệp mới — ghi đè lên liên kết sẽ sửa luôn bản gốc */
export function replaceLinkedFile(file, content) {
  if (fs.existsSync(file)) fs.unlinkSync(file);
  fs.writeFileSync(file, content);
}
/**
 * BẢN SAO của cây để chạy script kiểm CỦA CHÍNH REPO (vd scripts/verify-ios-review-path.mjs) mà KHÔNG ghi vào
 * cây đang kiểm: dist-ios/ của cây chép bằng LIÊN KẾT CỨNG (nhanh, không chép hàng trăm MB) + mã nguồn, script,
 * tệp cấu hình hiện tại của cây + junction node_modules. Script chạy với cwd = bản sao này: ảnh chụp, tệp phụ
 * nó ghi ra đều rơi vào bản sao (thư mục tạm), không rơi vào cây. Trả { dir, files }.
 */
export function twinOfTree(R, prefix = 'hq-b-twin-') {
  const dir = R.tempDir(prefix);
  const n = cloneDistHardlink(path.join(ROOT, 'dist-ios'), path.join(dir, 'dist-ios'));
  copySourceOver(dir);
  R.junction(path.join(dir, 'node_modules'), path.join(ROOT, 'node_modules'));
  return { dir, files: n };
}
// ---------------------------------------------------------------------------
// dist-ios/ CHÍNH THỨC của cây: có không, có đứng yên, có mới hơn mã nguồn không
// ---------------------------------------------------------------------------
function newestMtime(full, rel, acc) {
  let st; try { st = fs.statSync(full); } catch { return acc; }
  if (!st.isDirectory()) { if (st.mtimeMs > acc.t) { acc.t = st.mtimeMs; acc.f = rel; } return acc; }
  let names; try { names = fs.readdirSync(full); } catch { return acc; }
  for (const n of names) newestMtime(path.join(full, n), rel + '/' + n, acc);
  return acc;
}
/** chờ dist-ios đứng yên (không có tiến trình build khác đang ghi). Trả { ready, reason } */
export async function distIosStable(maxMs = 60000) {
  const dist = path.join(ROOT, 'dist-ios');
  const sig = () => `${newestMtime(dist, 'dist-ios', { t: 0, f: '' }).t.toFixed(0)}|${fs.existsSync(path.join(dist, 'index.html'))}`;
  let last = sig(), stableSince = Date.now();
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    await sleep(1000);
    const now = sig();
    if (now !== last) { last = now; stableSince = Date.now(); }
    else if (Date.now() - stableSince >= 2500 && now.endsWith('true')) return { ready: true, waitedMs: Date.now() - t0 };
  }
  return { ready: false, reason: fs.existsSync(path.join(dist, 'index.html')) ? 'dist-ios/ đang bị tiến trình khác ghi liên tục' : 'thiếu dist-ios/index.html — chạy npm run build:ios trước' };
}
/** mã nguồn có mới hơn bản build không (so mtime; corpus so đúng byte). Trả { fresh, reason, lagSec } */
export function distIosFreshness() {
  const dist = path.join(ROOT, 'dist-ios');
  const out = newestMtime(path.join(dist, 'assets'), 'dist-ios/assets', { t: 0, f: '' });
  let worst = { t: 0, f: '' };
  // public/corpus KHÔNG so mtime (build-corpus sinh lại trước mỗi lần build, lại có thể bị tiến trình khác
  // chạm vào) — so đúng byte ở dưới
  const pubDir = path.join(ROOT, 'public');
  const inputs = ['src', ...(fs.existsSync(pubDir) ? fs.readdirSync(pubDir).filter((n) => n !== 'corpus').map((n) => 'public/' + n) : []), 'scripts/build-corpus.mjs', 'scripts/ios-postbuild.mjs', 'scripts/ios-artifacts.mjs', 'scripts/ios-clean-outdir.mjs', 'index.html', 'vite.config.js', 'package.json', 'package-lock.json'];
  for (const p of inputs) {
    const acc = newestMtime(path.join(ROOT, p), p, { t: 0, f: '' });
    if (acc.f && acc.t > worst.t) worst = acc;
  }
  // public/corpus do build-corpus sinh: bản trong dist-ios phải trùng byte
  const a = path.join(ROOT, 'public', 'corpus', 'index.json'), b = path.join(dist, 'corpus', 'index.json');
  if (fs.existsSync(a) && fs.existsSync(b) && !fs.readFileSync(a).equals(fs.readFileSync(b))) worst = { t: Infinity, f: 'public/corpus/index.json' };
  const lagSec = Math.max(0, Math.round((worst.t - out.t) / 1000));
  const fresh = !(worst.t > out.t + 1500);
  return { fresh, lagSec, newestInput: worst.f, newestOutput: out.f, reason: fresh ? '' : `dist-ios/ cũ hơn mã nguồn ${lagSec} s (file mới nhất «${worst.f}») — bản đang kiểm không phải dựng từ mã hiện tại: chạy lại npm run build:ios` };
}
/** danh sách IOS_PRUNE đọc từ scripts/ios-artifacts.mjs của một gốc mã (không nạp mô-đun); null nếu không đọc được */
export function pruneListOf(root) {
  const f = path.join(root, 'scripts', 'ios-artifacts.mjs');
  if (!fs.existsSync(f)) return null;
  const m = /IOS_PRUNE\s*=\s*\[([\s\S]*?)\]/.exec(fs.readFileSync(f, 'utf8'));
  return m ? [...m[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map((x) => x[1]) : null;
}

// ---------------------------------------------------------------------------
// GIẢ LẬP NATIVE (Capacitor 8, iOS): lớp native phía dưới + CHÍNH native-bridge.js + stub plugin
// ---------------------------------------------------------------------------
const PLUGIN_HEADERS = [
  { name: 'App', methods: ['exitApp', 'minimizeApp', 'toggleBackButtonHandler', 'getInfo', 'getState', 'getLaunchUrl', 'getAppLanguage'] },
  { name: 'Haptics', methods: ['impact', 'notification', 'vibrate', 'selectionStart', 'selectionChanged', 'selectionEnd'] },
  { name: 'Keyboard', methods: ['show', 'hide', 'setStyle', 'setResizeMode', 'getResizeMode'] },
  { name: 'ScreenOrientation', methods: ['orientation', 'lock', 'unlock'] },
  { name: 'StatusBar', methods: ['setStyle', 'setBackgroundColor', 'show', 'hide', 'getInfo', 'setOverlaysWebView'] },
].map((p) => ({ name: p.name, methods: [{ name: 'addListener', rtype: null }, { name: 'removeListener', rtype: null }, { name: 'removeAllListeners', rtype: 'promise' }, { name: 'checkPermissions', rtype: 'promise' }, { name: 'requestPermissions', rtype: 'promise' }, ...p.methods.map((m) => ({ name: m, rtype: /^(getInfo|getState|getLaunchUrl|getAppLanguage|getResizeMode|orientation)$/.test(m) ? 'promise' : null }))] }));
const PROMISE_METHODS = /^(removeAllListeners|checkPermissions|requestPermissions|getInfo|getState|getLaunchUrl|getAppLanguage|getResizeMode|orientation)$/;

/** script 1 (trước mọi script của trang): phía native giả — nhận message, tự trả lời lời gọi Promise */
function hqNativeUnderlay(headers) {
  const calls = [];
  window.__hqAccNative = { calls };
  const reply = (d) => {
    const h = (window.Capacitor.PluginHeaders || []).find((x) => x.name === d.pluginId);
    const m = h && h.methods.find((x) => x.name === d.methodName);
    if (!d.callbackId || d.callbackId === '-1' || !m || m.rtype !== 'promise') return;
    let data = {};
    if (d.pluginId === 'App' && d.methodName === 'getInfo') data = { name: 'Lữ Đăng', id: 'shop.god8.lvdang', build: '1.0.0', version: '1.0.0' };
    else if (d.pluginId === 'App' && d.methodName === 'getState') data = { isActive: true };
    else if (d.pluginId === 'App' && d.methodName === 'getLaunchUrl') data = { url: '' };
    else if (d.pluginId === 'App' && d.methodName === 'getAppLanguage') data = { value: 'vi' };
    else if (d.pluginId === 'Keyboard' && d.methodName === 'getResizeMode') data = { mode: 'body' };
    else if (d.pluginId === 'ScreenOrientation' && d.methodName === 'orientation') data = { type: 'portrait' };
    else if (d.pluginId === 'StatusBar' && d.methodName === 'getInfo') data = { visible: true, style: 'DARK', color: '#0a0913', overlaysWebView: false };
    setTimeout(() => { try { window.Capacitor.fromNative({ callbackId: d.callbackId, pluginId: d.pluginId, methodName: d.methodName, success: true, data }); } catch (e) { /* cầu đã gỡ */ } }, 0);
  };
  const post = (d) => { try { calls.push({ plugin: d.pluginId, method: d.methodName }); reply(d); } catch (e) { /* bỏ */ } };
  window.webkit = { messageHandlers: { bridge: { postMessage: post }, capacitor: { postMessage: post } } };
  window.Capacitor = window.Capacitor || {};
  window.Capacitor.PluginHeaders = headers;
}
/** script 3: như JSExport.swift — stub plugin trên window.Capacitor.Plugins */
function hqNativePluginStubs(headers) {
  const p = (window.Capacitor.Plugins = window.Capacitor.Plugins || {});
  for (const h of headers) {
    const t = (p[h.name] = {});
    t.addListener = (eventName, callback) => window.Capacitor.addListener(h.name, eventName, callback);
    t.removeAllListeners = () => window.Capacitor.nativePromise(h.name, 'removeAllListeners');
  }
}
/** file cầu native thật của @capacitor/ios: lấy ở node_modules của cây đang kiểm, không có thì lấy ở chỗ script chạy */
export function nativeBridgeFile() {
  const rel = ['Capacitor', 'Capacitor', 'assets', 'native-bridge.js'];
  const local = path.join(ROOT, 'node_modules', '@capacitor', 'ios', ...rel);
  if (fs.existsSync(local)) return local;
  // cây đang kiểm không có node_modules: lấy ở chỗ thư viện này chạy (leo từ tệp vào tới gốc gói)
  const req = createRequire(import.meta.url);
  let base = null;
  for (const spec of ['@capacitor/ios/package.json', '@capacitor/ios']) { try { base = req.resolve(spec); break; } catch { base = null; } }
  if (base) for (let d = path.dirname(base); ; d = path.dirname(d)) { const f = path.join(d, ...rel); if (fs.existsSync(f)) return f; if (path.dirname(d) === d) break; }
  return local;
}

/**
 * Một trang iPhone dọc (390×844, cảm ứng). native: true → chạy trong vỏ Capacitor iOS.
 *   ai: hàm (route, req) → trả lời giả cho POST /zai/... ở host production (mặc định 503).
 *   sameOriginAi: true → dùng khi xem bản WEB: lời gọi AI /zai/... theo đường dẫn TƯƠNG ĐỐI cùng
 *     gốc (proxy của chính host web) cũng được máy chủ giả bắt. Bản iOS KHÔNG bật cờ này: đường
 *     dẫn tương đối phải lọt tới server tĩnh và bị ghi lại là lỗi (máy thật: capacitor://localhost).
 *   init: hàm chạy trước mọi script của trang (chuẩn bị localStorage, hạt giống…).
 * Trả { ctx, page, net } với net = { aiHits, apiHits, external, pageErrors, consoleErrors, failed, bad }.
 */
export async function newIphonePage(R, { native = true, ai = null, sameOriginAi = false, init = null } = {}) {
  const browser = await R.browser();
  // dọc 390×844, cảm ứng, tỉ lệ điểm ảnh 1 (đủ để đo hành vi và «có hình», không ép GPU/headless render 9 lần số điểm ảnh)
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: IPHONE_UA, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
  const net = { aiHits: [], apiHits: [], external: [], pageErrors: [], consoleErrors: [], failed: [], bad: [] };
  if (native) {
    await ctx.addInitScript(hqNativeUnderlay, PLUGIN_HEADERS);
    await ctx.addInitScript({ content: fs.readFileSync(nativeBridgeFile(), 'utf8') });
    await ctx.addInitScript(hqNativePluginStubs, PLUGIN_HEADERS);
  }
  if (init) await ctx.addInitScript(init);
  await ctx.route('**/*', async (route) => {
    const req = route.request();
    let u; try { u = new URL(req.url()); } catch { return route.abort(); }
    const loop = u.hostname === '127.0.0.1' || u.hostname === 'localhost';
    if ((u.origin === PROD_ORIGIN || (loop && sameOriginAi)) && u.pathname.startsWith('/zai/')) {
      let body = null; try { body = JSON.parse(req.postData() || 'null'); } catch { body = null; }
      net.aiHits.push({ url: u.href, method: req.method(), body });
      if (ai) return ai(route, req);
      return route.fulfill({ status: 503, headers: CORS, contentType: 'application/json', body: '{"error":"mock off"}' });
    }
    if (loop) return route.fallback();
    if (u.pathname.startsWith('/api/')) {
      net.apiHits.push({ url: u.href, method: req.method(), via: 'absolute' });
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: '{"ok":false}' });
    }
    net.external.push(u.href);
    return route.abort('blockedbyclient');
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => net.pageErrors.push(String(e && e.message ? e.message : e).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') net.consoleErrors.push(m.text().slice(0, 300)); });
  page.on('requestfailed', (r) => net.failed.push({ url: r.url(), err: (r.failure() && r.failure().errorText) || '' }));
  page.on('response', (r) => { if (r.status() >= 400) net.bad.push({ url: r.url(), status: r.status() }); });
  return { ctx, page, net };
}

/** máy chủ AI giả: trả về đúng một chuỗi mốc (chỉ chữ số và chữ không bị lớp tự dịch đổi) để tìm lại trong giao diện */
export function makeAiMock() {
  const token = 'QZM' + crypto.randomBytes(6).toString('hex').toUpperCase();
  const handler = async (route) => {
    let s = '';
    for (let i = 0; i < token.length; i += 7) s += `data: ${JSON.stringify({ choices: [{ delta: { content: token.slice(i, i + 7) } }] })}\n\n`;
    s += 'data: [DONE]\n\n';
    return route.fulfill({ status: 200, headers: { 'Content-Type': 'text/event-stream', ...CORS }, body: s });
  };
  return { token, handler };
}
/**
 * thông điệp hệ thống của NHÂN VẬT trong một lời gọi AI: dòng đầu «== NHÂN VẬT: <tên> ==»
 * (src/game/npc-personas.js:128, chèn ở src/engine/ai.js:2815). KHÔNG tính tóm tắt lá số —
 * trong tóm tắt cũng có chữ «PERSONA». Trả { content } hoặc null.
 */
export const personaMessage = (msgs) => (Array.isArray(msgs) ? msgs : []).find((m) => m && m.role === 'system' && /^\s*==\s*NHÂN VẬT\s*:/i.test(String(m.content || ''))) || null;
/** thông điệp hệ thống ĐẦU TIÊN của lời gọi AI = vai của người trả lời. Trả { content } hoặc null */
export const roleMessage = (msgs) => (Array.isArray(msgs) ? msgs : []).find((m) => m && m.role === 'system') || null;
const head = (s, n = 70) => String(s || '').replace(/\s+/g, ' ').slice(0, n);

// ---------------------------------------------------------------------------
// QUAN SÁT MÀN HÌNH / VÀO GAME (dùng cho cả bản cũ lẫn bản mới)
// ---------------------------------------------------------------------------
/**
 * mở lạnh KHÔNG TRẮNG MÀN HÌNH: trong maxMs phải có giao diện để nhìn — ≥ 200 chữ và ≥ 8 nút/điều khiển
 * đang hiện (vỏ app, trang web hay game đều được). Trả { ok, ms, chars, buttons }.
 */
export async function appShows(page, maxMs = 45000) {
  const t0 = Date.now();
  let s = { chars: 0, buttons: 0 };
  while (Date.now() - t0 < maxMs) {
    s = await page.evaluate(() => {
      const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !el.closest('[hidden]'); };
      return { chars: (document.body.innerText || '').trim().length, buttons: [...document.querySelectorAll('button,[role=tab],a[href]')].filter(vis).length };
    }).catch(() => ({ chars: 0, buttons: 0 }));
    if (s.chars >= 200 && s.buttons >= 8) return { ok: true, ms: Date.now() - t0, ...s };
    await sleep(250);
  }
  return { ok: false, ms: Date.now() - t0, ...s };
}
/**
 * game có đang là màn chính không. Lấy 160 điểm rải đều trên màn hình, hỏi mỗi điểm «phần tử
 * nằm trên cùng là gì»: điểm thuộc gốc game (.hq-root, gồm cả cổng và HUD) đếm là game.
 * Trả { gate, hud, gameVisible, cover (0..1), hasRoot, gateTitle }.
 */
export async function screenState(page) {
  return page.evaluate(() => {
    const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return !el.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
    const gate = document.getElementById('hq-gate'), hud = document.getElementById('hq-game');
    const root = gate?.closest('.hq-root') || hud?.closest('.hq-root');
    let cover = 0, samples = 0;
    if (root && (vis(gate) || vis(hud))) {
      const vw = innerWidth, vh = innerHeight;
      for (let ix = 0; ix < 10; ix++) for (let iy = 0; iy < 16; iy++) {
        samples++;
        const top = document.elementFromPoint((ix + 0.5) * vw / 10, (iy + 0.5) * vh / 16);
        if (top && root.contains(top) && vis(top)) cover++;
      }
    }
    return {
      gate: vis(gate), hud: vis(hud), gameVisible: vis(gate) || vis(hud), cover: samples ? +(cover / samples).toFixed(3) : 0, hasRoot: !!root,
      gateTitle: (gate?.querySelector('#hq-gate-title')?.textContent || '').trim(),
    };
  });
}
/** không bấm gì: chờ game chiếm ≥ 80% màn hình. Trả { ok, ms, state } */
export async function waitForGameFirst(page, maxMs = 45000) {
  const t0 = Date.now();
  let state = await screenState(page);
  while (Date.now() - t0 < maxMs) {
    if (state.gameVisible && state.cover >= 0.8) return { ok: true, ms: Date.now() - t0, state };
    await sleep(200);
    state = await screenState(page);
  }
  return { ok: false, ms: Date.now() - t0, state };
}
/**
 * lỗi do THIẾU TÀI NGUYÊN: module nạp động hỏng, chunk/tệp tải hỏng (không tính lỗi API
 * không có máy chủ, và không tính các lỗi JavaScript khác của game).
 */
export function resourceErrors(net) {
  const re = /dynamically imported module|module script failed|Importing a module|Loading (CSS )?chunk|Unexpected token '<'/i;
  const assetFail = (u) => { try { const p = new URL(u).pathname; return /\.(js|mjs|css|json|glb|ktx2|wasm|woff2?|png|jpe?g|webp)$/i.test(p); } catch { return false; } };
  return [
    ...net.pageErrors.filter((m) => re.test(m)),
    ...net.consoleErrors.filter((m) => re.test(m)),
    ...net.failed.filter((f) => f.err !== 'net::ERR_ABORTED' && assetFail(f.url) && !isOptionalHd(f.url)).map((f) => `${f.url.split('/').pop()} — ${f.err}`),
    ...net.bad.filter((b) => assetFail(b.url) && !isOptionalHd(b.url)).map((b) => `HTTP ${b.status} ${b.url.split('?')[0].split('/').pop()}`),
  ].filter((m) => !/assets\] không nạp được \S+\.hd\b/.test(m)); // thăm dò tuỳ chọn <id>.hd (characters.js:370) — xem isOptionalHd
}
/** chờ vào được thế giới: HUD game hiện, màn chờ ẩn, bộ dựng 3D có mặt */
export async function waitWorld(page, timeout = 240000) {
  await page.waitForFunction(() => {
    const g = document.getElementById('hq-game'); if (!g || g.hidden) return false;
    const l = document.getElementById('hq-loading'); if (l && !l.hidden) return false;
    const f = document.querySelector('.hq-loadfx'); if (f && !f.hidden) return false;
    return !!(window.__hq && window.__hq.renderer);
  }, null, { timeout });
}
const gateFormVisible = (page) => page.locator('#hq-gate-form input[name=date]').first().isVisible().catch(() => false);
/**
 * qua cổng nhập bát tự (nếu cổng còn hiện): nhập ngày giờ → «Mặc phẩm phục» / «Bước qua cổng」 → vào thế giới.
 * gateMs: chờ tối đa bấy nhiêu để HUD hiện; timeout: chờ tối đa để thế giới dựng xong. Trả { hadGate, ms }
 */
export async function passGateAndEnterWorld(page, { gateMs = 60000, timeout = 240000 } = {}) {
  const t0 = Date.now();
  const hadGate = await gateFormVisible(page);
  if (hadGate) {
    await page.locator('#hq-gate-form input[name=date]').first().fill(SELF_BIRTH.date);
    const timeIn = page.locator('#hq-gate-form input[name=time]');
    if ((await timeIn.count()) > 0) await timeIn.first().fill(SELF_BIRTH.time);
    await page.locator('#hq-gate-form button[type=submit]').first().click();
  }
  const t1 = Date.now();
  while (Date.now() - t1 < gateMs) {
    const hud = page.locator('#hq-game:not([hidden])');
    if ((await hud.count()) > 0 && (await hud.first().isVisible().catch(() => false))) break;
    // nút «Mặc phẩm phục» (#hq-wear, sau biểu mẫu) rồi mới tới «Bước qua cổng» (#hq-enter — chỉ ở bản KHÔNG có biểu mẫu
    // nhập bát tự): nhận theo id (không phụ thuộc ngôn ngữ hiển thị), thiếu id thì theo chữ tiếng Việt
    const wear = page.locator('#hq-wear:visible').first();
    if (await wear.count()) await wear.click({ timeout: 5000 }).catch(() => {});
    else if (!hadGate) { const enter = page.locator('#hq-enter:visible').first(); if (await enter.count()) await enter.click({ timeout: 5000 }).catch(() => {}); }
    else { const step = page.locator('#hq-gate button:visible', { hasText: /Bước qua cổng|Mặc phẩm phục/ }).first(); if (await step.count()) await step.click({ timeout: 5000 }).catch(() => {}); }
    await sleep(400);
  }
  await waitWorld(page, timeout);
  return { hadGate, ms: Date.now() - t0 };
}
/** bấm như người dùng: dock trên điện thoại xếp quạt sau «Bảng chọn» thì mở quạt trước */
export async function tap(page, target) {
  const loc = typeof target === 'string' ? page.locator(target).first() : target;
  if (!(await loc.isVisible().catch(() => false))) {
    const fan = page.locator('.hq-fan-tg');
    if ((await fan.count()) > 0 && (await fan.first().isVisible().catch(() => false))) await fan.first().dispatchEvent('click');
    await sleep(400);
  }
  return activate(page, loc);
}
/**
 * đi TỚI MÀN CỔNG của game mà không đi qua cổng: bản mới game là màn đầu; bản cũ mở tab «… Quán»
 * rồi «Vào … Quán». Trả true khi cổng hoặc HUD của game hiện lên.
 */
export async function reachGate(page, { maxMs = 60000 } = {}) {
  await page.waitForFunction(() => document.readyState === 'complete' && (document.getElementById('ios-root') || document.querySelector('.hq-root')), null, { timeout: 60000 }).catch(() => {});
  await sleep(1500);
  const t0 = Date.now();
  let opened = false;
  while (Date.now() - t0 < maxMs) {
    const s = await screenState(page);
    if (s.gate || s.hud) return true;
    if (!opened) {
      const tab = await findControl(page, /Quán/i, { exact: false });
      if (tab) { await clickControl(page, tab, 4000).catch(() => {}); await sleep(800); }
      const go = await findControl(page, /^Vào .*Quán$/i, { exact: false });
      if (go) { await clickControl(page, go, 4000).catch(() => {}); opened = true; await sleep(800); continue; }
      if (!tab) await sleep(400);
      continue;
    }
    await sleep(400);
  }
  return false;
}
/**
 * vào thế giới bằng bất kỳ lối nào bản đang kiểm có: game đã là màn đầu thì đi tiếp qua cổng;
 * còn không thì mở tab/nút «… Quán» → «Vào … Quán» → cổng. Trả { ok, via, reason }.
 * gateMs / worldTimeout: chờ tối đa ở cổng và cho thế giới dựng xong (đặt ngắn khi đo bản bị hỏng).
 */
export async function reachWorld(page, { maxMs = 90000, gateMs = 60000, worldTimeout = 240000 } = {}) {
  // để trang đứng yên trước khi tìm lối: vỏ app đã gắn xong và 1,2 s không đổi DOM
  await page.waitForFunction(() => document.readyState === 'complete' && (document.getElementById('ios-root') || document.querySelector('.hq-root')), null, { timeout: 60000 }).catch(() => {});
  await sleep(1500);
  const t0 = Date.now();
  let opened = false;
  while (Date.now() - t0 < maxMs) {
    const s = await screenState(page);
    if (s.gate || s.hud) {
      try { await passGateAndEnterWorld(page, { gateMs, timeout: worldTimeout }); return { ok: true, via: opened ? 'qua tab/nút vào quán' : 'game là màn đầu' }; }
      catch (e) { return { ok: false, reason: 'không vào được thế giới 3D: ' + String(e.message).split('\n')[0] }; }
    }
    if (!opened) {
      let tab = await findControl(page, /Quán/i, { exact: false });
      if (tab) { await clickControl(page, tab, 4000).catch(() => {}); await sleep(800); }
      const go = await findControl(page, /^Vào .*Quán$/i, { exact: false });
      if (go) { await clickControl(page, go, 4000).catch(() => {}); opened = true; await sleep(800); continue; }
      if (!tab) { await sleep(400); }
      continue;
    }
    await sleep(400);
  }
  return { ok: false, reason: 'không thấy game (cổng hoặc HUD) để đi vào' };
}

// ---------------------------------------------------------------------------
// TÌM ĐIỀU KHIỂN THEO TÊN (không phụ thuộc id/class của vỏ app)
// ---------------------------------------------------------------------------
/** điều khiển đang hiện, bấm được: button / [role=tab] / [role=button] / a / [role=menuitem] */
export async function listControls(page) {
  return page.evaluate(() => {
    const norm = (s) => String(s || '').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return !el.disabled && el.getAttribute('aria-disabled') !== 'true' && !el.closest('[hidden],[aria-hidden="true"]') && cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
    document.querySelectorAll('[data-hq-acc]').forEach((e) => e.removeAttribute('data-hq-acc')); // số cũ có thể đã trỏ sang phần tử khác
    let n = 0;
    return [...document.querySelectorAll('button,[role="tab"],[role="button"],a[href],[role="menuitem"],[role="link"],[role="option"],summary')]
      .filter(vis)
      .map((el) => { el.setAttribute('data-hq-acc', String(++n)); const raw = el.getAttribute('aria-label') || el.textContent || ''; return { k: n, text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50), label: (el.getAttribute('aria-label') || '').slice(0, 60), norm: norm(raw), normText: norm(el.textContent) }; });
  });
}
/** tìm điều khiển theo tên: khớp đúng tên (sau khi bỏ ký hiệu/khoảng trắng) hoặc theo biểu thức chính quy */
export async function findControl(page, name, { exact = true, exclude = null } = {}) {
  const list = await listControls(page);
  const hit = list.find((c) => {
    const m = exact ? (c.norm === norm(name) || c.normText === norm(name)) : (name instanceof RegExp ? (name.test(c.norm) || name.test(c.normText) || name.test(c.label) || name.test(c.text.trim())) : false);
    return m;
  });
  return hit || null;
}
/**
 * «bấm» một điều khiển: thử bấm thật (như người dùng); nếu thế giới 3D đang render khiến Playwright
 * chờ «phần tử đứng yên» quá lâu thì gửi thẳng sự kiện click cho chính phần tử đó.
 */
export async function activate(page, target, timeout = 3000) {
  const loc = typeof target === 'string' ? page.locator(target).first() : target;
  try { await loc.click({ timeout }); return 'click'; }
  catch (e) { await loc.dispatchEvent('click', {}, { timeout }); return 'sự kiện click'; }
}
export async function clickControl(page, c, timeout = 3000) { return activate(page, page.locator(`[data-hq-acc="${c.k}"]`).first(), timeout); }

// ---------------------------------------------------------------------------
// GIAN / BẢNG CỦA GAME
// ---------------------------------------------------------------------------
/** chữ của bảng đang mở (innerText, tự bỏ phần ẩn) */
export const PANEL_TEXT = (page) => page.evaluate(() => (document.getElementById('hq-panel-body')?.innerText || ''));
/** bảng có «đang tải» không (dùng cho chuỗi chữ bất kỳ): có một dòng bắt đầu bằng «đang … » kết thúc bằng dấu ba chấm, hoặc «vui lòng chờ» */
export const isLoadingText = (t) => String(t || '').split('\n').some((l) => /^\s*đang\s[^\n]{0,60}?(…|\.\.\.)\s*$|^\s*(vui lòng|xin)\s(chờ|đợi)/i.test(l));
export async function closePanel(page) {
  await page.evaluate(() => { const c = document.getElementById('hq-panel-close'); if (c && !c.hidden) c.click(); }).catch(() => {});
  await sleep(250);
}
export const stationsOf = (page) => page.evaluate(() => (window.__hq && Array.isArray(window.__hq.STATIONS)) ? window.__hq.STATIONS.map((s) => s.id) : null);
/**
 * (chạy TRONG trang) đọc trạng thái bảng của game: { open, title, text, hasChat, loading, settled }.
 * «Đang tải» = có biểu tượng tải, HOẶC bảng chỉ còn mỗi một dòng «đang …» (bắt mọi kiểu chữ:
 * «Đang mở án…», «… đang bày lá số…», «Đang vào điện…»…) — một dòng «đang ngồi…» nằm giữa
 * nhiều chữ khác là nội dung, không phải màn tải.
 */
function hqPanelProbe() {
  const p = document.getElementById('hq-panel'), b = document.getElementById('hq-panel-body');
  const open = !!p && !p.hidden && !!b;
  const text = open ? (b.innerText || '').trim() : '';
  const lines = text.split('\n').map((s) => s.trim()).filter(Boolean);
  const loadLine = (l) => /^đang\s[^\n]{0,60}?(…|\.\.\.)$/i.test(l) || /^(vui lòng|xin)\s(chờ|đợi)/i.test(l);
  let rest = 0; for (const l of lines) if (!loadLine(l)) rest += l.length;
  const loading = open && (!!b.querySelector('.hq-loadbox, .hq-skeleton, [aria-busy="true"]') || (lines.some((l) => /^đang\s/i.test(l)) && rest < 60));
  const hasChat = open && !!b.querySelector('.hq-master input[name=q]');
  return { open, title: open ? (document.getElementById('hq-panel-title')?.textContent || '').trim() : '', text, hasChat, loading, settled: open && !!text && (hasChat || !!b.querySelector('.hq-master-ask') || !loading) };
}
/** chờ bảng của game đứng yên: có khung hỏi thầy, hoặc không còn «đang …». Trả trạng thái bảng (xem hqPanelProbe) */
export async function waitPanelSettled(page, timeout = 30000) {
  const t0 = Date.now();
  let s = await page.evaluate(hqPanelProbe).catch(() => ({ open: false, title: '', text: '', hasChat: false, loading: false, settled: false }));
  while (Date.now() - t0 < timeout && !(s.open && s.settled)) { await sleep(250); s = await page.evaluate(hqPanelProbe).catch(() => s); }
  return s;
}
/** mở một gian qua API kiểm thử của game (window.__hq, chỉ có ở 127.0.0.1) và chờ bảng đứng yên. Trả { open, title, text, hasChat, loading, settled } */
export async function openStation(page, id, { settleMs = 30000 } = {}) {
  await page.evaluate((id) => { document.getElementById('hq-panel-close')?.click(); if (window.__hq && window.__hq.openStation) window.__hq.openStation(id); }, id);
  await sleep(150);
  return waitPanelSettled(page, settleMs);
}
/** mở bảng «Địa điểm» bằng nút của người chơi rồi trả chữ bảng */
export async function openPlaces(page) {
  const btn = page.locator('#hq-menu');
  await tap(page, btn);
  await page.waitForFunction(() => !document.getElementById('hq-panel').hidden && /Địa điểm/.test(document.getElementById('hq-panel-title')?.textContent || ''), null, { timeout: 15000 });
  return page.evaluate(() => (document.getElementById('hq-panel-body')?.innerText || ''));
}
/** với bảng đang mở: bấm lần lượt từng thẻ [role=tab] trong bảng, trả [{ tab, text }] của mỗi thẻ */
export async function panelTabs(page, { maxTabs = 12, settleMs = 700 } = {}) {
  const out = [];
  for (let i = 0; i < maxTabs; i++) {
    const has = await page.evaluate((i) => { const ts = [...document.querySelectorAll('#hq-panel-body [role=tab]')]; if (!ts[i]) return null; ts[i].setAttribute('data-hq-acc-tab', String(i)); return (ts[i].textContent || '').trim().replace(/\s+/g, ' '); }, i);
    if (has === null) break;
    await page.locator(`[data-hq-acc-tab="${i}"]`).first().dispatchEvent('click').catch(() => {});
    await sleep(settleMs);
    const text = await PANEL_TEXT(page);
    if (!out.some((o) => o.tab === has)) out.push({ tab: has, text });
  }
  return out;
}
/**
 * đi qua từng nút của dock (Bảng chọn): bấm nút, đọc bảng mở ra, đóng. visit(page, panel) trả mảng phát hiện
 * (chuỗi) cho bảng đó. Trả [{ label, open, title, text, found }].
 */
export async function sweepDockPanels(page, visit, { settleMs = 900 } = {}) {
  const n = await page.evaluate(() => { const bs = [...document.querySelectorAll('.hq-dbtn')]; bs.forEach((b, i) => b.setAttribute('data-hq-acc-dock', String(i))); return bs.length; });
  const rows = [];
  for (let i = 0; i < n; i++) {
    await closePanel(page);
    const label = (await page.locator(`[data-hq-acc-dock="${i}"]`).first().textContent().catch(() => '') || '').trim();
    await page.locator(`[data-hq-acc-dock="${i}"]`).first().dispatchEvent('click').catch(() => {});
    await sleep(settleMs);
    const p = await page.evaluate(() => { const el = document.getElementById('hq-panel'), b = document.getElementById('hq-panel-body'); return { open: !!el && !el.hidden && !!b, title: (document.getElementById('hq-panel-title')?.textContent || '').trim(), text: b ? (b.innerText || '') : '' }; }).catch(() => ({ open: false, title: '', text: '' }));
    rows.push({ label, ...p, found: await visit(page, p).catch((e) => [`(không soi được: ${String(e.message).split('\n')[0]})`]) });
    if (!p.open) { const c = await findControl(page, /^(đóng|đóng lại|quay lại|quay về)$/i, { exact: false }); if (c) await clickControl(page, c, 2000).catch(() => {}); }
  }
  await closePanel(page);
  return rows;
}
/** trạng thái bảng đang mở của game (xem hqPanelProbe): { open, title, text, hasChat, loading, settled } */
export const panelState = (page) => page.evaluate(hqPanelProbe);
/**
 * đặt người chơi ĐỨNG CẠNH quầy thầy bói trong thế giới (qua móc thử nghiệm window.__hq — chỉ game
 * phục ở 127.0.0.1 mới phơi; tương đương đã đi tới đó), KHÔNG bấm gì. Trả
 * { ok, id, name, verb, prompt, reason } — prompt = chữ nút nhắc game TỰ hiện khi đứng gần.
 * Quầy được tìm theo loại / tên («Thầy Bói»), không theo số hiệu.
 */
export async function standAtFortuneStall(page, { timeout = 10000 } = {}) {
  const st = await page.evaluate(() => {
    const h = window.__hq;
    if (!h || !h.player) return { err: 'game không phơi móc thử nghiệm window.__hq (chỉ có khi phục ở 127.0.0.1)' };
    const isStall = (s) => !!s && !!s.spot && (s.kind === 'fortune' || /thầy bói/i.test(String(s.name || '')));
    let s = (Array.isArray(h.STATIONS) ? h.STATIONS : []).find(isStall);
    if (!s && typeof h.stationById === 'function') { for (let i = 0; i < 9000 && !s; i++) { const x = h.stationById('door:' + i); if (isStall(x)) s = x; } }
    if (!s) return { err: 'trong thế giới không có quầy thầy bói nào (trạm loại fortune hoặc tên «… Thầy Bói»)' };
    const cands = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1]].map(([dx, dy]) => ({ x: s.spot.x + dx, y: s.spot.y + dy }));
    const p = cands.find((q) => (typeof h.blockedAt === 'function' ? !h.blockedAt(q.x, q.y) : true)) || cands[0];
    h.player.path = []; h.player.pending = null;
    h.player.x = p.x; h.player.y = p.y;
    return { id: s.id, name: s.name || '', verb: s.verb || '' };
  });
  if (st.err) return { ok: false, reason: st.err };
  const t0 = Date.now();
  let prompt = '';
  while (Date.now() - t0 < timeout) {
    prompt = await page.evaluate(() => { const b = document.getElementById('hq-prompt'); return b && !b.hidden ? (b.textContent || '').trim() : ''; });
    if (prompt) break;
    await sleep(250);
  }
  return { ok: !!prompt, id: st.id, name: st.name, verb: st.verb, prompt, reason: prompt ? '' : `đã đặt người chơi cạnh quầy «${st.name}» nhưng ${timeout} ms game không hiện nút nhắc tương tác` };
}

// ---------------------------------------------------------------------------
// LÁ SỐ CỦA NGƯỜI CHƠI — không phụ thuộc việc bản iOS còn cổng nhập bát tự hay không.
//   Ở mã gốc, bát tự (state.player.birth) VÀ hồ sơ «Bản thân» chỉ được ghi khi bấm «Mặc phẩm phục»
//   của cổng (src/game/main.js:3171-3179). Bản iOS mới có thể không giữ cổng → người chơi phải lập
//   lá số bằng lối khác trong game (form của Bàn Thầy, src/game/stations.js:194-202).
// ---------------------------------------------------------------------------
/** { hook, birth, birthData, profiles } đọc từ trạng thái game (window.__hq.state) */
export async function chartState(page) {
  return page.evaluate(() => {
    const h = window.__hq, st = h && h.state, p = st && st.player;
    return { hook: !!h, birth: !!(p && p.birth && p.birth.y), birthData: p && p.birth && p.birth.y ? { y: p.birth.y, m: p.birth.m, d: p.birth.d, h: p.birth.h, mi: p.birth.mi } : null, profiles: st && Array.isArray(st.profiles) ? st.profiles.map((x) => String(x.label || '')) : null };
  }).catch(() => ({ hook: false, birth: false, birthData: null, profiles: null }));
}
/**
 * điền MỘT biểu mẫu có ô ngày (input[type=date]) đang hiện trong game (trừ cổng) rồi bấm gửi.
 * Trả true nếu có biểu mẫu để điền.
 */
export async function fillDateForm(page, { label = 'Bản thân' } = {}) {
  const has = await page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !el.closest('[hidden]'); };
    document.querySelectorAll('[data-hq-acc-form]').forEach((e) => e.removeAttribute('data-hq-acc-form'));
    for (const f of document.querySelectorAll('form')) { if (f.id === 'hq-gate-form' || !vis(f)) continue; if (f.querySelector('input[type=date]')) { f.setAttribute('data-hq-acc-form', '1'); return true; } }
    return false;
  });
  if (!has) return false;
  const form = page.locator('form[data-hq-acc-form="1"]').first();
  const name = form.locator('input[name=label], input[name=name]');
  if ((await name.count()) > 0 && !(await name.first().inputValue().catch(() => ''))) await name.first().fill(label).catch(() => {});
  await form.locator('input[type=date]').first().fill(SELF_BIRTH.date);
  const time = form.locator('input[type=time]');
  if ((await time.count()) > 0 && !(await time.first().isDisabled().catch(() => true))) await time.first().fill(SELF_BIRTH.time).catch(() => {});
  await form.locator('[type=submit]').first().dispatchEvent('click');
  await sleep(900);
  return true;
}
/**
 * Người chơi CÓ LÁ SỐ CỦA MÌNH sau khi đã vào thế giới — đi mọi lối mà bản đang kiểm có:
 *   1) bát tự đã có sẵn (đã đi qua cổng) → xong;
 *   2) cổng nhập bát tự còn hiện → đi qua cổng;
 *   3) trong game có nút kiểu «khắc / sửa / nhập bát tự» → bấm, điền ngày giờ;
 *   4) lập hồ sơ «Bản thân» bằng biểu mẫu lập lá số trong game (Bàn Thầy, hoặc Sổ Mệnh → Hồ sơ).
 * Trả { ok, birth, self, via, steps, profiles }: ok = có bát tự HOẶC có hồ sơ «Bản thân».
 */
export async function setupSelfChart(page, { gateMs = 60000 } = {}) {
  const out = { ok: false, birth: false, self: false, via: '', steps: [], profiles: null, birthData: null };
  const read = async () => Object.assign(out, await chartState(page));
  await read();
  if (out.birth) { out.ok = true; out.via = 'bát tự của người chơi đã có sẵn'; return out; }
  // 2) cổng nhập bát tự
  if (await gateFormVisible(page)) {
    await passGateAndEnterWorld(page, { gateMs });
    await read();
    if (out.birth) { out.ok = true; out.via = 'cổng nhập bát tự của game'; return out; }
    out.steps.push('đã đi qua cổng nhưng bát tự không được ghi vào người chơi');
  } else out.steps.push('màn hình không có cổng nhập bát tự');
  // 3) nút khắc / sửa / nhập bát tự trong game
  await closePanel(page);
  const carve = await findControl(page, /(sửa|khắc|nhập)\s*bát\s*tự/i, { exact: false });
  if (carve) {
    await clickControl(page, carve, 3000).catch(() => {});
    await sleep(800);
    if (await gateFormVisible(page)) await passGateAndEnterWorld(page, { gateMs });
    else if (await fillDateForm(page)) { await sleep(700); }
    await read();
    if (out.birth) { out.ok = true; out.via = `nút «${carve.text || carve.label}» trong game`; return out; }
    out.steps.push(`bấm «${carve.text || carve.label}» nhưng bát tự không được ghi`);
    await closePanel(page);
  } else out.steps.push('không thấy nút khắc / sửa / nhập bát tự nào đang hiện');
  // 4) hồ sơ «Bản thân» qua biểu mẫu lập lá số
  const before = (out.profiles || []).length;
  for (const path of ['thay', 'book']) {
    await closePanel(page);
    if (path === 'thay') await openStation(page, 'thay', { settleMs: 15000 });
    else { await tap(page, '#hq-book'); await sleep(800); }
    let form = await fillDateForm(page);
    if (!form) {
      const ex = await findControl(page, /láplásố|thêmngười|thêmhồsơ|lậphồsơ/i, { exact: false });
      if (ex) { await clickControl(page, ex, 3000).catch(() => {}); await sleep(700); form = await fillDateForm(page); }
    }
    if (!form && path === 'book') {
      const tab = await findControl(page, /^hồsơ$/i, { exact: false });
      if (tab) { await clickControl(page, tab, 3000).catch(() => {}); await sleep(500); const add = await findControl(page, /láplásố|thêmngười|thêmhồsơ|lậphồsơ/i, { exact: false }); if (add) { await clickControl(page, add, 3000).catch(() => {}); await sleep(700); form = await fillDateForm(page); } }
    }
    if (form) {
      await sleep(900);
      await read();
      if ((out.profiles || []).some((l) => /bản thân/i.test(l)) || (out.profiles || []).length > before) { out.self = true; out.ok = true; out.via = path === 'thay' ? 'biểu mẫu lập lá số ở gian Bàn Thầy' : 'biểu mẫu lập lá số trong Sổ Mệnh → Hồ sơ'; return out; }
      out.steps.push(`gửi biểu mẫu lập lá số (${path}) xong nhưng không thấy hồ sơ mới`);
    } else out.steps.push(`không có biểu mẫu lập lá số nào ở «${path === 'thay' ? 'gian Bàn Thầy' : 'Sổ Mệnh → Hồ sơ'}»`);
  }
  await closePanel(page);
  await read();
  out.self = (out.profiles || []).some((l) => /bản thân/i.test(l));
  out.ok = out.birth || out.self;
  return out;
}
/**
 * mở KHUNG HỎI THẦY để hỏi về lá số của chính người chơi, bằng lối mà bản đang kiểm có:
 *   a) gặp thầy ở gian Bàn Thầy (src/game/stations.js openThay) có ô hỏi → dùng;
 *   b) thầy nói «chưa khắc bát tự» → Sổ Mệnh → Hồ sơ → «Bản thân» → «Hỏi Thầy về lá số này».
 * Trả { ok, path, panel, reason }.
 */
export async function openMasterChat(page, { settleMs = 30000 } = {}) {
  const st = await openStation(page, 'thay', { settleMs });
  if (st.open && st.hasChat && !/tĩnh toạ/i.test(st.text)) return { ok: true, path: 'gian Bàn Thầy', panel: st };
  let p2 = { open: false, hasChat: false, text: '', title: '' };
  if (/bát tự/i.test(st.text)) {
    await closePanel(page);
    await tap(page, '#hq-book');
    await sleep(700);
    const tab = await findControl(page, /^hồsơ$/i, { exact: false });
    if (tab) { await clickControl(page, tab, 3000).catch(() => {}); await sleep(500); }
    const self = await findControl(page, /bảnthân/i, { exact: false });
    if (self) { await clickControl(page, self, 4000).catch(() => {}); await sleep(1200); }
    const ask = await findControl(page, /hỏithầpvềlásốnày/i, { exact: false });
    if (ask) { await clickControl(page, ask, 4000).catch(() => {}); }
    p2 = await waitPanelSettled(page, settleMs);
    if (p2.open && p2.hasChat && !/tĩnh toạ/i.test(p2.text)) return { ok: true, path: 'Sổ Mệnh → Hồ sơ → Bản thân → «Hỏi Thầy về lá số này»', panel: p2 };
    return { ok: false, path: '', panel: p2, reason: `gặp thầy không có ô hỏi («${st.text.replace(/\n+/g, ' / ').slice(0, 70)}»), lối qua Sổ Mệnh → «Bản thân» cũng không mở ra khung hỏi${p2.open ? ` («${p2.text.replace(/\n+/g, ' / ').slice(0, 70)}»)` : ''}` };
  }
  return { ok: false, path: '', panel: st, reason: `gặp thầy không có khung hỏi: bảng «${st.title}» ${st.open ? `«${st.text.replace(/\n+/g, ' / ').slice(0, 80)}»` : 'không mở ra'}` };
}
/** gõ câu hỏi vào khung hỏi thầy đang mở rồi gửi */
export async function askMaster(page, q) {
  const input = page.locator('#hq-panel-body .hq-master input[name=q]').first();
  await input.fill(q);
  await page.locator('#hq-panel-body .hq-master button[data-role=send]').first().dispatchEvent('click');
}

// ---------------------------------------------------------------------------
// TRONG ĐIỆN: cửa vào / cửa ra, biển tên trạm, cảnh 3D
// ---------------------------------------------------------------------------
const spotOf = (page, id) => page.evaluate((id) => { const h = window.__hq; const s = h && h.stationById ? h.stationById(id) : null; return s && s.spot && Number.isFinite(s.spot.x) ? { x: s.spot.x, y: s.spot.y } : null; }, id).catch(() => null);
const nearSpot = async (page, s) => { if (!s) return false; const p = await page.evaluate(() => ({ x: window.__hq.player.x, y: window.__hq.player.y })).catch(() => null); return !!p && Math.hypot(p.x - s.x, p.y - s.y) < 3; };
/** đi QUA cửa vào một điện (dùng chính lối vào của game) → người chơi đứng trong điện cạnh cửa ra. Trả { entered, ms, missing } */
export async function enterRoom(page, doorId, exitId, { maxMs = 15000 } = {}) {
  const exit = await spotOf(page, exitId);
  if (!(await spotOf(page, doorId)) || !exit) return { entered: false, missing: true };
  await closePanel(page);
  await page.evaluate((id) => { window.__hq.openStation(id); }, doorId);
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) { await sleep(400); if (await nearSpot(page, exit)) return { entered: true, ms: Date.now() - t0 }; }
  return { entered: false, ms: Date.now() - t0 };
}
/** đi RA khỏi điện (bấm cửa ra) → người chơi đứng cạnh cửa vào. Trả { exited, ms } */
export async function exitRoom(page, exitId, doorId, { maxMs = 15000 } = {}) {
  await closePanel(page);
  await page.evaluate((id) => { window.__hq.openStation(id); }, exitId);
  const door = await spotOf(page, doorId);
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) { await sleep(400); if (await nearSpot(page, door)) return { exited: true, ms: Date.now() - t0 }; }
  return { exited: false, ms: Date.now() - t0 };
}
/** đi qua cửa vào điện rồi quay ra — «vào được» = đứng cạnh cửa ra trong phòng; «ra được» = về cạnh cửa vào. Trả { entered, exited, missing } */
export async function walkThroughDoor(page, doorId, exitId, opts = {}) {
  const a = await enterRoom(page, doorId, exitId, opts);
  if (!a.entered) return { entered: false, exited: false, missing: a.missing };
  await sleep(700);
  const b = await exitRoom(page, exitId, doorId, opts);
  return { entered: true, exited: b.exited, inMs: a.ms };
}
/**
 * biển tên (nhãn HTML game vẽ trên trạm) của một số trạm, tra theo đúng thứ tự trạm trong danh sách
 * window.__hq.STATIONS (src/game/render3d.js:784 tạo nhãn theo STATIONS.map). aligned = các nhãn
 * «không đổi theo lá số» (cửa vào, cửa ra, bia) vẫn nằm đúng ô của chúng.
 */
export async function stationLabels(page, ids) {
  return page.evaluate((ids) => {
    const h = window.__hq; if (!h || !Array.isArray(h.STATIONS)) return { err: 'game không phơi danh sách trạm' };
    const els = [...document.querySelectorAll('.hq-labels > .hq-label')];
    const map = {}; let aligned = true;
    const textAt = (id) => { const i = h.STATIONS.findIndex((s) => s.id === id); return i >= 0 && els[i] ? (els[i].textContent || '').trim() : null; };
    for (const id of ids) map[id] = textAt(id);
    for (const id of ['door_vanmenh', 'exit_vanmenh', 'vanbia', 'door_thaitue', 'exit_thaitue']) { const i = h.STATIONS.findIndex((s) => s.id === id); if (i >= 0 && els[i] && (els[i].textContent || '').trim() !== String(h.STATIONS[i].name || '').trim()) aligned = false; }
    return { map, aligned };
  }, ids).catch((e) => ({ err: String(e.message).slice(0, 80) }));
}
/** các dòng của bảng Bia Vận Mệnh: [{ gz, ages }] — 9 đại vận tính từ lá số của người chơi */
export const vanList = (page) => page.evaluate(() => [...document.querySelectorAll('#hq-panel-body .hq-van-list > li')].map((li) => ({ gz: (li.querySelector('.hq-han')?.textContent || '').trim(), ages: (li.querySelector('span')?.textContent || '').trim() })));
const AGES = /(\d+)\s*[–\-−—]\s*(\d+)\s*tuổi/i;
/** tuổi «a–b tuổi» trong một chuỗi → [a, b] hoặc null */
export const agesOf = (s) => { const m = AGES.exec(String(s || '')); return m ? [Number(m[1]), Number(m[2])] : null; };
/**
 * quét CẢNH 3D của game (bắt cảnh qua chính lệnh vẽ của bộ dựng) trong phạm vi một nhóm đối tượng
 * (vd 'room-thaitue'): chữ ký trạng thái của từng đối tượng (hiện/ẩn, cường độ sáng, màu phát sáng,
 * màu chất liệu) + mọi texture vẽ bằng canvas ≥ canvasMinArea điểm ảnh: tỷ lệ còn TRONG SUỐT (chưa vẽ
 * gì), tỷ lệ «có nét vẽ» khác màu nền, và chữ ký thô 24×8 ô của nét vẽ (để so hai bề mặt cùng cỡ giữa hai
 * bản build). Trả { objects, scoped, canvases:[{w,h,blank,ink,sig}], sig } hoặc { err }.
 * Không tìm được nhóm theo tên thì lấy những đối tượng đứng gần điểm { x, z } trong thế giới (near).
 */
export async function sceneScan(page, { group = null, canvasMinArea = 60000, near = null, nearR = 24 } = {}) {
  return page.evaluate(async ({ group, canvasMinArea, near, nearR }) => {
    const h = window.__hq, r = h && h.renderer, gl = r && r.webgl;
    if (!gl || typeof gl.render !== 'function') return { err: 'game không phơi bộ dựng 3D (window.__hq.renderer.webgl)' };
    let scene = null;
    const own = Object.prototype.hasOwnProperty.call(gl, 'render'), orig = gl.render;
    gl.render = function (s) { if (s && s.isScene) scene = s; return orig.apply(this, arguments); };
    const t0 = Date.now();
    while (!scene && Date.now() - t0 < 8000) await new Promise((res) => setTimeout(res, 100));
    if (own) gl.render = orig; else delete gl.render;
    if (!scene) return { err: '8 s không bắt được khung hình 3D nào' };
    let scope = scene, scoped = false;
    if (group) {
      const g = scene.getObjectByName(group);
      if (g) { scope = g; scoped = true; }
      else { const key = String(group).replace(/^room-/, ''); let alt = null; scene.traverse((o) => { if (!alt && o.name && String(o.name).toLowerCase().includes(key)) alt = o; }); if (alt) { scope = alt; scoped = true; } }
    }
    const tmp = scene.position.clone();
    let far = 0;
    const nearOf = (o) => { if (!near || scoped) return true; o.getWorldPosition(tmp); return Math.hypot(tmp.x - near.x, tmp.z - near.z) <= nearR; };
    const sig = {}, canvases = new Map();
    const walk = (o, vis) => {
      const v = vis && o.visible !== false;
      if (nearOf(o)) {
        if (o.isLight) sig[o.uuid] = [v ? 1 : 0, Math.round((o.intensity || 0) * 100), Math.round((o.power || 0))];
        else if (o.isMesh || o.isPoints || o.isSprite || o.isLine) {
          const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
          let em = 0, col = 0;
          for (const m of mats) {
            if (!m) continue;
            if (m.emissive) em += (m.emissiveIntensity === undefined ? 1 : m.emissiveIntensity);
            if (m.color) col ^= m.color.getHex();
            if (m.emissive) col ^= m.emissive.getHex() << 1;
            for (const map of [m.map, m.emissiveMap]) { const img = map && map.image; if (img && img.tagName === 'CANVAS' && img.width * img.height >= canvasMinArea && !canvases.has(img)) canvases.set(img, true); }
          }
          sig[o.uuid] = [v ? 1 : 0, Math.round(em * 50), col];
        }
      } else far++;
      for (const c of o.children) walk(c, v);
    };
    walk(scope, true);
    const out = [];
    for (const c of canvases.keys()) {
      try {
        const g = c.getContext('2d'); if (!g) { out.push({ w: c.width, h: c.height, err: 'không có ngữ cảnh 2d' }); continue; }
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0, clear = 0, top = 0; const hist = new Map();
        const step = Math.max(1, Math.round((c.width * c.height) / 40000)) * 4;
        for (let i = 0; i < d.length; i += step) {
          n++;
          if (d[i + 3] < 8) { clear++; continue; }
          const k = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4); const v = (hist.get(k) || 0) + 1; hist.set(k, v); if (v > top) top = v;
        }
        // chữ ký thô 24×8 ô (độ sáng trung bình của mỗi ô, lượng hoá 0–7): hai canvas cùng chữ khắc → cùng chữ ký
        let sig = '';
        for (let y = 0; y < 8; y++) for (let x = 0; x < 24; x++) { let sum = 0, cnt = 0; for (let yy = Math.floor(y * c.height / 8); yy < Math.floor((y + 1) * c.height / 8); yy += 2) for (let xx = Math.floor(x * c.width / 24); xx < Math.floor((x + 1) * c.width / 24); xx += 2) { const o = (yy * c.width + xx) * 4; sum += 0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2]; cnt++; } sig += String(Math.min(7, Math.round((cnt ? sum / cnt : 0) / 32))); }
        out.push({ w: c.width, h: c.height, blank: n ? +(clear / n).toFixed(3) : 1, ink: n > clear ? +(1 - top / (n - clear)).toFixed(3) : 0, sig });
      } catch (e) { out.push({ w: c.width, h: c.height, err: String(e && e.message).slice(0, 60) }); }
    }
    return { objects: Object.keys(sig).length, scoped, canvases: out, sig };
  }, { group, canvasMinArea, near, nearR });
}

/** số đối tượng 3D đổi trạng thái giữa hai lần quét (bỏ những đối tượng tự đổi do hoạt ảnh — đo bằng hai lần quét nền) */
export function sceneChanged(base, noise, after) {
  if (!base || !base.sig || !after || !after.sig) return -1;
  const keys = new Set([...Object.keys(base.sig), ...Object.keys(after.sig)]);
  const noiseKeys = new Set(); const changed = new Set();
  if (noise && noise.sig) for (const k of new Set([...Object.keys(base.sig), ...Object.keys(noise.sig)])) if (JSON.stringify(base.sig[k]) !== JSON.stringify(noise.sig[k])) noiseKeys.add(k);
  for (const k of keys) if (!noiseKeys.has(k) && JSON.stringify(base.sig[k]) !== JSON.stringify(after.sig[k])) changed.add(k);
  return changed.size;
}
/** ở Bàn Lễ Thái Tuế: thắp đèn an Thái Tuế như người chơi. Trả { ok, already, reason } */
export async function lightThaiTueLamp(page) {
  const t = await openStation(page, 'thaitue', { settleMs: 20000 });
  if (!t.open) return { ok: false, already: false, reason: 'không mở được Bàn Lễ Thái Tuế' };
  if (/đã cháy \d+ ngày/i.test(t.text)) return { ok: true, already: true };
  const btn = await findControl(page, /thắpđènantháituế/i, { exact: false });
  if (!btn) return { ok: false, already: false, reason: `bảng Bàn Lễ không có nút thắp đèn («${t.text.replace(/\n+/g, ' / ').slice(0, 90)}»)` };
  await clickControl(page, btn, 4000).catch(() => {});
  const done = await page.waitForFunction(() => /đã cháy \d+ ngày/i.test(document.getElementById('hq-panel-body')?.innerText || ''), null, { timeout: 15000 }).then(() => true, () => false);
  return { ok: done, already: false, reason: done ? '' : 'bấm thắp đèn xong mà bảng không báo đèn đã cháy' };
}

// ---------------------------------------------------------------------------
// ẢNH / CHỮ TRÊN MÀN HÌNH
// ---------------------------------------------------------------------------
/** số màu / màu chiếm nhiều nhất / độ lệch sáng của vùng giữa canvas 3D (đo «không trắng màn hình») */
export async function canvasStats(page) {
  const box = await page.locator('#hq-canvas').boundingBox();
  if (!box || box.width < 50 || box.height < 50) return null;
  const w = box.width * 0.6, h = box.height * 0.6;
  const buf = await page.screenshot({ clip: { x: box.x + (box.width - w) / 2, y: box.y + (box.height - h) / 2, width: w, height: h } });
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  const hist = new Map(); let sum = 0, sum2 = 0; const n = info.width * info.height;
  for (let i = 0; i < n; i++) { const o = i * info.channels; const r = data[o], g = data[o + 1], b = data[o + 2]; const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4); hist.set(key, (hist.get(key) || 0) + 1); const l = 0.299 * r + 0.587 * g + 0.114 * b; sum += l; sum2 += l * l; }
  const mean = sum / n; let top = 0; for (const v of hist.values()) if (v > top) top = v;
  return { colors: hist.size, topFrac: +(top / n).toFixed(3), lumSd: +Math.sqrt(Math.max(0, sum2 / n - mean * mean)).toFixed(1), w: Math.round(box.width), h: Math.round(box.height) };
}
/** chữ đang hiện trên màn hình (innerText tự bỏ phần ẩn) */
export const visibleText = (page) => page.evaluate(() => (document.body.innerText || ''));
/** những từ cũ còn trong một chuỗi (so không phân biệt hoa thường) */
// so tên cũ sau khi bỏ mọi dấu cách / dấu câu («学 馆» = «学馆», «Tĩnh tâm · tu học» = «tĩnh tâm · tu học» ở mọi cách ngắt dòng)
export const oldWordsIn = (text, words) => { const t = squeeze(text); return words.filter((w) => t.includes(squeeze(w))); };
/**
 * rời game về VỎ APP như người chơi (nút thoát của game), rồi đọc phần KHUNG của vỏ app: tên các thẻ,
 * và với mỗi thẻ: tiêu đề, các đoạn giới thiệu của bảng introduction, nhãn nút chính. Không đọc nội dung
 * kho tra cứu (danh mục sách…). Trả { left, tabs:[{ name, heading, lead, buttons }] }.
 */
export async function shellChrome(page) {
  const out = { left: false, tabs: [] };
  await closePanel(page);
  const exit = page.locator('#hq-exit:visible, #hq-gate-exit:visible');
  if ((await exit.count()) > 0) { await exit.first().dispatchEvent('click').catch(() => {}); await sleep(900); }
  out.left = await page.evaluate(() => { const tb = document.querySelector('#ios-root [role=tablist], .ios-tabbar'); return !!tb && tb.getBoundingClientRect().height > 2 && getComputedStyle(tb).display !== 'none'; });
  if (!out.left) return out;
  for (let i = 0; i < 10; i++) {
    const name = await page.evaluate((i) => { const ts = [...document.querySelectorAll('#ios-root [role=tab], .ios-tabbar [role=tab]')]; if (!ts[i]) return null; ts.forEach((t, j) => t.removeAttribute('data-hq-acc-tab')); ts[i].setAttribute('data-hq-acc-tab', '1'); return (ts[i].textContent || '').trim().replace(/\s+/g, ' '); }, i);
    if (name === null) break;
    await page.locator('[data-hq-acc-tab="1"]').first().dispatchEvent('click').catch(() => {});
    await sleep(900);
    const info = await page.evaluate(() => {
      const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 2 && r.height > 2 && !el.closest('[hidden]'); };
      const p = [...document.querySelectorAll('#ios-root [role=tabpanel], .ios-panel')].find(vis);
      if (!p) return null;
      return { heading: [...p.querySelectorAll('h1,h2')].filter(vis).map((e) => (e.textContent || '').trim()).join(' | '), lead: [...p.querySelectorAll('.ios-placeholder > p, .ios-day-card > p')].filter(vis).map((e) => (e.textContent || '').trim()).join(' '), buttons: [...p.querySelectorAll('button')].filter(vis).map((e) => (e.textContent || '').trim()).filter(Boolean).slice(0, 6).join(' | ') };
    });
    if (info) out.tabs.push({ name, ...info });
  }
  return out;
}

// ---------------------------------------------------------------------------
// TRA CỨU: tìm lối vào từng mục từ trong game, bất kể vỏ app bố trí ra sao
// ---------------------------------------------------------------------------
export const RESEARCH = [
  { key: 'library', name: 'Thư viện', heading: /Thư viện|Kho kinh|Kinh điển/i },
  { key: 'study', name: 'Học', heading: /Lộ trình học/i },
  { key: 'compare', name: 'Đối chiếu', heading: /Đối chiếu nguồn/i },
  { key: 'notes', name: 'Ghi chú', heading: /Ghi chú/i },
  { key: 'lab', name: 'Chart Lab', heading: /Chart Lab/i },
];
/** tiêu đề khớp biểu thức đang hiện (không bị lớp khác che) */
export async function headingVisible(page, re, timeout = 12000) {
  return (await firstOnTop(page, page.getByRole('heading', { name: re }), timeout)) >= 0;
}
/**
 * chỉ số phần tử ĐẦU TIÊN trong danh sách đang thực sự nhìn thấy được: có hộp, và tại tâm của nó
 * phần tử nằm trên cùng chính là nó (hoặc cha/con của nó) — tức không bị lớp khác (vd overlay game) che.
 * Trả -1 nếu trong thời gian chờ không có phần tử nào thoả.
 */
export async function firstOnTop(page, locator, timeout = 6000) {
  const t0 = Date.now();
  do {
    const n = Math.min(await locator.count(), 12);
    for (let i = 0; i < n; i++) {
      const ok = await locator.nth(i).evaluate((el) => {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return false;
        for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.5, 0.25], [0.5, 0.75]]) {
          const top = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
          if (top && (top === el || el.contains(top) || top.contains(el))) return true;
        }
        return false;
      }).catch(() => false);
      if (ok) return i;
    }
    await sleep(250);
  } while (Date.now() - t0 < timeout);
  return -1;
}
/**
 * tìm rồi mở một mục tra cứu từ màn hình hiện tại, bất kể vỏ app bố trí ra sao. Mỗi lối chỉ thử một lần:
 *   1) điều khiển mang đúng tên đang hiện → bấm;
 *   2) dock điện thoại xếp quạt → mở «Bảng chọn»; nút kiểu «Tra cứu / Nghiên cứu / Menu» → bấm;
 *   3) đang trong một bảng khác → «Đóng / Quay lại / ←»;
 *   4) trong game 3D → nút thoát game của chính game.
 * Trả { ok, via, reason }.
 */
export async function openResearch(page, item, { allowExit = true } = {}) {
  const tried = new Set();
  let via = '';
  const t0 = Date.now();
  const ready = () => (item.key === 'library'
    ? firstOnTop(page, page.locator('input[type="search"]'), 5000).then((i) => i >= 0) // Thư viện: có ô tìm kiếm nhìn thấy được
    : headingVisible(page, item.heading, 5000));
  for (let round = 0; round < 12 && Date.now() - t0 < 90000; round++) {
    const direct = await findControl(page, item.name);
    dbg('openResearch', item.name, 'vòng', round, 'trực tiếp =', direct && direct.text);
    if (direct) {
      await clickControl(page, direct);
      const ok = await ready(); dbg('  sẵn sàng?', ok);
      if (ok) return { ok: true, via: via || 'trực tiếp' };
    }
    // dock điện thoại xếp quạt: mở một lần để xem có nút vào tra cứu không
    const fan = page.locator('.hq-fan-tg');
    if ((await fan.count()) > 0 && (await fan.first().isVisible().catch(() => false)) && !tried.has('fan')) {
      tried.add('fan');
      await fan.first().dispatchEvent('click');
      await sleep(500);
      const inFan = await findControl(page, /Tra cứu|Nghiên cứu|Menu/i, { exact: false });
      dbg('  sau mở quạt: nút tra cứu trong quạt =', inFan && inFan.text);
      if (inFan) { via = via || 'bảng chọn'; tried.add('open:' + inFan.k); await clickControl(page, inFan); await sleep(500); continue; }
    }
    // quạt đang mở che mọi nút khác → đóng trước khi bấm ngoài dock
    if (await page.evaluate(() => !!document.querySelector('.hq-dock.hq-fan.open'))) { await fan.first().dispatchEvent('click'); await sleep(400); }
    const opener = await findControl(page, /Tra cứu|Nghiên cứu|Menu/i, { exact: false });
    if (opener && !tried.has('open:' + opener.k)) { tried.add('open:' + opener.k); via = via || 'nút tra cứu'; await clickControl(page, opener); continue; }
    const back = await findControl(page, /^(Đóng|Quay lại|←)$/, { exact: false });
    dbg('  opener/back =', opener && opener.text, back && back.text, 'đã thử:', [...tried].join(','));
    if (back && !tried.has('back:' + back.k)) { tried.add('back:' + back.k); via = via || (/←/.test(back.text) ? 'nút ← thoát game' : 'nút đóng/quay lại'); await clickControl(page, back); await sleep(500); continue; }
    if (allowExit) {
      const exit = page.locator('#hq-exit:visible, #hq-gate-exit:visible');
      if ((await exit.count()) > 0 && !tried.has('exit')) { tried.add('exit'); via = via || 'thoát game'; await exit.first().dispatchEvent('click'); await sleep(700); continue; }
    }
    await sleep(300);
  }
  return { ok: false, via, reason: 'không tìm thấy lối vào «' + item.name + '» từ trong game' };
}
/** số chữ của vùng đang hiện chứa tiêu đề khớp biểu thức (0 = không có vùng nào) */
export async function viewTextLength(page, re) {
  return page.evaluate((src) => {
    const rx = new RegExp(src, 'i');
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !el.closest('[hidden]'); };
    for (const h of document.querySelectorAll('h1,h2,h3,h4,[role="heading"]')) {
      if (!vis(h) || !rx.test(h.textContent || '')) continue;
      let p = h;
      while (p && p !== document.body) { const r = p.getBoundingClientRect(); if (r.width >= 200 && r.height >= 120 && (p.innerText || '').length > 40) return (p.innerText || '').length; p = p.parentElement; }
    }
    return 0;
  }, re.source);
}

/**
 * mở thẻ «Nguồn» của trình đọc rồi đo số DÒNG NGUỒN ĐANG HIỆN — tính dòng nguồn có hộp thật trên màn hình (không
 * bị display:none / visibility:hidden / trong suốt hẳn / nằm dưới cha [hidden], có chữ nguồn, không chỉ là nút
 * «Sao chép»), và dòng đầu tiên không bị lớp khác che. Trả
 * { opened, selected, dom, shown, onTop, chars, sample } — opened = thẻ Nguồn được chọn VÀ bảng đã đổi sang
 * phần nguồn (có dòng nguồn, hoặc tiêu đề «Tham chiếu», hoặc câu «Không có nguồn»).
 */
export async function openSourcesTab(page) {
  const out = { opened: false, selected: false, dom: 0, shown: 0, onTop: 0, chars: 0, sample: '' };
  const tab = page.getByRole('tab', { name: /^Nguồn$/i });
  let target = null;
  for (let i = 0, n = Math.min(await tab.count(), 6); i < n; i++) { const t = tab.nth(i); if (await t.isVisible().catch(() => false)) { target = t; break; } }
  if (!target) return out; // trình đọc không có thẻ «Nguồn» nào đang hiện
  await target.scrollIntoViewIfNeeded().catch(() => {}); // dãy thẻ cuộn ngang: «Nguồn» là thẻ cuối, có thể nằm ngoài mép
  await sleep(200);
  await activate(page, target, 6000);
  out.selected = await page.waitForFunction(() => [...document.querySelectorAll('[role="tab"]')].some((t) => /^nguồn$/i.test((t.textContent || '').trim()) && t.getAttribute('aria-selected') === 'true'), null, { timeout: 8000 }).then(() => true, () => false);
  await sleep(500);
  const m = await page.evaluate(() => {
    const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity || '1') > 0.05 && r.width > 1 && r.height > 1 && !el.closest('[hidden]'); };
    const textOf = (row) => { const c = row.querySelector('.ios-source-text, code'); if (c && norm(c.textContent)) return norm(c.textContent); const b = row.querySelector('button'); return norm(b ? row.innerText.replace(b.innerText, '') : row.innerText); };
    const rows = [...document.querySelectorAll('.ios-source-row')];
    const shown = rows.filter((r) => vis(r) && textOf(r).length >= 4);
    let onTop = 0;
    for (const r of shown.slice(0, 3)) {
      r.scrollIntoView({ block: 'center' });
      const b = r.getBoundingClientRect();
      const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      if (t && (t === r || r.contains(t))) onTop++;
    }
    return {
      dom: rows.length, shown: shown.length, onTop, chars: shown.reduce((n, r) => n + textOf(r).length, 0), sample: shown[0] ? textOf(shown[0]).slice(0, 70) : '',
      heading: [...document.querySelectorAll('h4')].some((h) => vis(h) && /tham chiếu/i.test(h.textContent || '')),
      empty: [...document.querySelectorAll('p')].some((p) => vis(p) && /không có nguồn/i.test(p.textContent || '')),
    };
  }).catch(() => null);
  if (!m) return out;
  Object.assign(out, { dom: m.dom, shown: m.shown, onTop: m.onTop, chars: m.chars, sample: m.sample });
  out.opened = out.selected && (m.dom > 0 || m.heading || m.empty);
  return out;
}
export const sourcesDesc = (s) => !s ? 'không đo được' : !s.selected ? `thẻ «Nguồn» của trình đọc không chọn được` : !s.opened ? `thẻ «Nguồn» được chọn nhưng bảng không đổi sang phần nguồn` : s.shown === 0 ? `bảng Nguồn không có DÒNG NGUỒN NÀO ĐANG HIỆN (trong DOM có ${s.dom} dòng)` : `${s.shown} dòng nguồn đang hiện (trong DOM ${s.dom} dòng · ${s.chars} chữ · ${s.onTop} dòng đầu không bị che) · vd «${s.sample}»`;

/**
 * chạy các chức năng tra cứu tới nơi. Trả { search:{opened,via,typed,results,reader,tabs,readerChars,sources}, views:{study,compare,notes}, lab:{opened,sample,chart} }
 *   · search.reader = trình đọc mở ra (tiêu đề hiện); search.tabs = số thẻ nội dung đang hiện;
 *   · search.readerChars = số chữ ĐANG HIỆN của trình đọc (đo TRƯỚC khi mở thẻ «Nguồn» — thẻ Tóm lược);
 *   · search.sources = kết quả MỞ thẻ «Nguồn» rồi đo dòng nguồn đang hiện (xem openSourcesTab).
 */
export async function exerciseResearch(page) {
  const out = { search: {}, views: {}, lab: {} };
  // 1) Thư viện: gõ tên kinh → có kết quả → mở trình đọc (≥ 5 mục nội dung)
  const lib = await openResearch(page, RESEARCH[0]);
  out.search = { opened: lib.ok, via: lib.via, typed: false, results: 0, reader: false, tabs: 0 };
  if (lib.ok) {
    const box = page.locator('input[type="search"]');
    let input = box.nth(await firstOnTop(page, box, 3000));
    if (!(await input.count())) input = page.locator('input[type="text"]').nth(await firstOnTop(page, page.locator('input[type="text"]'), 2000));
    if (await input.count()) {
      await input.fill('穷通宝鉴').catch(() => {});
      out.search.typed = true;
      await sleep(900);
      // bản iOS tiếng Việt có thể hiện âm Hán Việt thay vì chữ Hán («穷通宝鉴» / «Cùng Thông Bảo Giám»)
      const results = page.getByText(/穷通宝鉴|Cùng Thông Bảo Giám/i);
      const first = await firstOnTop(page, results, 5000);
      out.search.results = first >= 0 ? (await results.count()) : 0;
      if (first >= 0) {
        await activate(page, results.nth(first));
        out.search.reader = await headingVisible(page, /穷通宝鉴|Cùng Thông Bảo Giám/, 8000);
        const tabs = page.getByRole('tab', { name: /^(Tóm lược|Nguyên văn|Lập luận|Bản dịch|Nguồn)$/ });
        out.search.tabs = await tabs.evaluateAll((els) => els.filter((el) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; }).length).catch(() => 0);
        // 1a) chữ ĐANG HIỆN của trình đọc (cùng dùng cho ngưỡng «có nội dung» ở b-12): khung ngoài cùng của vỏ app
        //     đang hiện mà chứa tiêu đề trình đọc (innerText tự bỏ phần ẩn: display:none / visibility:hidden / [hidden])
        out.search.readerChars = await page.evaluate(() => {
          const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !el.closest('[hidden]'); };
          const p = [...document.querySelectorAll('[role="tabpanel"], .ios-panel, .ios-panels')].filter((el) => vis(el) && el.querySelector('.ios-reader-title')).pop(); // khung TRONG CÙNG đang hiện
          return p ? (p.innerText || '').trim().length : 0;
        }).catch(() => 0);
        // 1b) thẻ «Nguồn»: MỞ thẻ rồi đo số dòng nguồn ĐANG HIỆN (không chỉ có trong DOM)
        out.search.sources = await openSourcesTab(page);
      }
    }
  }
  // 2) Học / Đối chiếu / Ghi chú: mở được và có nội dung
  for (const it of RESEARCH.slice(1, 4)) {
    const r = await openResearch(page, it);
    out.views[it.key] = { ok: r.ok, via: r.via, chars: r.ok ? await viewTextLength(page, it.heading) : 0 };
  }
  // 3) Chart Lab + lập lá số: mở Chart Lab (có tứ trụ case mẫu) → mở bản đầy đủ với case mẫu → lá số hiện ra
  const lab = await openResearch(page, RESEARCH[4]);
  out.lab = { opened: lab.ok, via: lab.via, sample: false, chart: false };
  if (lab.ok) {
    const t = await visibleText(page);
    out.lab.sample = (/庚午/.test(t) || /Canh Ngọ/i.test(t)) && (/癸巳/.test(t) || /Quý Tỵ/i.test(t));
    const go = await findControl(page, /đầy đủ|lập lá số|case mẫu/i, { exact: false });
    if (go) await clickControl(page, go);
    out.lab.chart = await page.waitForFunction(() => /TÂN\s+KIM/i.test(document.body.innerText || ''), null, { timeout: 25000 }).then(() => true, () => false);
  }
  return out;
}

/** từ bất kỳ màn tra cứu nào quay lại game 3D đang chiếm màn hình (≥ 80% màn). Trả true/false */
export async function backToGame(page, { maxMs = 30000 } = {}) {
  const t0 = Date.now();
  const inGame = async () => { const s = await screenState(page); return s.gameVisible && s.cover >= 0.8; };
  if (await inGame()) return true;
  while (Date.now() - t0 < maxMs) {
    if (await page.evaluate(() => !!document.querySelector('.hq-dock.hq-fan.open'))) { await page.locator('.hq-fan-tg').first().dispatchEvent('click'); await sleep(300); }
    // 1) đang ở trang web đầy đủ (Chart Lab bản đầy đủ) → «← Vỏ nghiên cứu» quay về vỏ app
    const shellBack = await findControl(page, /Vỏ nghiên cứu/i, { exact: false });
    if (shellBack) { await clickControl(page, shellBack, 3000).catch(() => {}); await sleep(900); if (await inGame()) return true; }
    // 2) trong vỏ app → tab «… Quán»; 3) trang giới thiệu → «Vào … Quán»; 4) bảng khác → Đóng / Quay lại
    const tab = await findControl(page, /Quán/i, { exact: false });
    if (tab) { await clickControl(page, tab, 3000).catch(() => {}); await sleep(900); if (await inGame()) return true; }
    const go = await findControl(page, /^Vào .*Quán$/i, { exact: false });
    if (go) { await clickControl(page, go, 3000).catch(() => {}); await sleep(900); if (await inGame()) return true; }
    const back = await findControl(page, /^(Đóng|Quay lại|←)$/, { exact: false });
    if (back) { await clickControl(page, back, 3000).catch(() => {}); await sleep(700); if (await inGame()) return true; }
    await sleep(400);
  }
  return false;
}

// ---------------------------------------------------------------------------
// DẤU VÂN TAY HÀNH VI CỦA BẢN WEB (b-09)
// ---------------------------------------------------------------------------
/**
 * DẤU VÂN TAY HÀNH VI CỦA BẢN WEB (một bản build web, nhìn từ ngoài): trang chủ «/» (tiêu đề, thẻ,
 * nút, tiêu đề mục, có vỏ iOS không) và trang «/game.html» (lời dẫn ở cổng, nhãn sổ/điểm/thương hiệu/
 * điểm âm đức trên HUD, nhãn dock, danh sách gian, tên các thẻ Địa điểm, nút đăng nhập, thầy có khung
 * hỏi, và LỜI GỌI AI của game: đường dẫn, mô hình, vai (thông điệp hệ thống đầu), nhân vật).
 * Chỉ lấy thứ tất định — không lấy giờ, tên ngẫu nhiên, vị trí.
 */
export async function observeWeb(R, srv) {
  const out = {};
  const home = await newIphonePage(R, { native: false, sameOriginAi: true });
  try {
    await home.page.goto(srv.base + '/', { waitUntil: 'load', timeout: 90000 });
    await sleep(2500);
    out.home = await home.page.evaluate(() => {
      const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return !el.closest('[hidden],[aria-hidden="true"]') && cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
      const txt = (el) => (el.textContent || '').trim().replace(/\s+/g, ' ');
      return {
        title: document.title,
        iosShell: !!document.getElementById('ios-root'),
        gameRoot: !!document.querySelector('.hq-root'),
        tabs: [...document.querySelectorAll('[role=tab]')].filter(vis).map(txt),
        buttons: [...document.querySelectorAll('button,a[href]')].filter(vis).map((e) => (e.getAttribute('aria-label') || txt(e)).slice(0, 40)),
        heading: [...document.querySelectorAll('h1,h2')].filter(vis).map(txt).slice(0, 6),
      };
    });
  } finally { await home.page.close().catch(() => {}); }
  const mock = makeAiMock();
  const game = await newIphonePage(R, { native: false, sameOriginAi: true, ai: mock.handler });
  try {
    await game.page.goto(srv.base + '/game.html', { waitUntil: 'load', timeout: 90000 });
    // lời dẫn ở màn cổng (TEXT.gateLead): đọc trước khi đi qua cổng
    out.gateLead = await game.page.waitForFunction(() => { const g = document.getElementById('hq-gate'); const p = g && !g.hidden && g.querySelector('.hq-sub'); return p ? (p.textContent || '').trim() : false; }, null, { timeout: 30000 }).then((h) => h.jsonValue(), () => '');
    const w = await reachWorld(game.page);
    out.entered = w.ok;
    out.game = await game.page.evaluate(() => {
      const txt = (sel) => ((document.querySelector(sel)?.textContent) || '').trim();
      return {
        iosShell: !!document.getElementById('ios-root'),
        book: txt('#hq-book'), brand: txt('#hq-gate-title'),
        phuc: document.getElementById('hq-phuc')?.getAttribute('title') || '',
        vitals: [...document.querySelectorAll('#hq-game [title]')].map((e) => e.getAttribute('title') || '').find((t) => /Sinh tồn/.test(t)) || '',
        dock: [...document.querySelectorAll('.hq-dbtn')].map((b) => (b.textContent || '').trim()),
        stations: (window.__hq && Array.isArray(window.__hq.STATIONS)) ? window.__hq.STATIONS.map((s) => s.id) : null,
      };
    });
    out.login = await loginControls(game.page);
    await openPlaces(game.page);
    out.placeTabs = await game.page.evaluate(() => [...document.querySelectorAll('#hq-panel-body [role=tab]')].map((e) => (e.textContent || '').trim().replace(/\s+/g, ' ')));
    const thay = await openStation(game.page, 'thay');
    out.master = { open: thay.open, chat: thay.hasChat };
    // lời gọi AI của game: đường dẫn, mô hình, vai, nhân vật
    out.ai = { path: '', model: '', role: '', persona: '' };
    if (thay.open && thay.hasChat) {
      await askMaster(game.page, 'Thầy xem giúp dụng thần và cách cục của lá số này?');
      const t0 = Date.now();
      while (Date.now() - t0 < 90000 && !game.net.aiHits.some((h) => h.body && h.body.model)) await sleep(250);
      const hit = game.net.aiHits.find((h) => h.body && h.body.model);
      if (hit) { let p = ''; try { p = new URL(hit.url).pathname; } catch { p = ''; } out.ai = { path: p, model: String(hit.body.model || ''), role: head(roleMessage(hit.body.messages || [])?.content, 60), persona: String((personaMessage(hit.body.messages || []) || {}).content || '').split('\n')[0].trim().slice(0, 60) }; }
    }
  } finally { await game.page.close().catch(() => {}); }
  return out;
}
/** so hai dấu vân tay: trả danh sách khác biệt (đường dẫn · giá trị rút gọn); rỗng = trùng nhau */
export function diffFinger(a, b, prefix = '', acc = [], depth = 0) {
  if (acc.length >= 12) return acc;
  const ja = JSON.stringify(a), jb = JSON.stringify(b);
  if (ja === jb) return acc;
  if (a && b && typeof a === 'object' && typeof b === 'object' && depth < 4) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diffFinger(a[k], b[k], prefix ? `${prefix}.${k}` : k, acc, depth + 1);
    return acc;
  }
  const short = (v) => { const s = JSON.stringify(v) === undefined ? '(không có)' : JSON.stringify(v); return s.length > 90 ? s.slice(0, 90) + '…' : s; };
  acc.push(`${prefix || '(gốc)'}: trước ${short(a)} · sau ${short(b)}`);
  return acc;
}

// ---------------------------------------------------------------------------
// «CHUYỆN KHÁCH» CỦA ÁN — NPC có nhớ chuyện khách hôm qua không (nhánh MODE ios ở
// src/game/stations.js:757 STORY_MEMORY, dùng ở :765/:769). Chỉ ĐO để báo, không phải điều kiện.
// ---------------------------------------------------------------------------
/**
 * script chạy trước mọi script của trang: cố định pid người chơi và ghi sẵn kho «chuyện khách hôm qua»
 * { ten: 'Cô Tám', tag: 'CD-cuoi' } → nếu game có nhớ thì án đầu tiên mở trong ngày có câu
 * «Hôm qua Cô Tám cũng ghé quán hỏi chuyện chuyện cưới hỏi.» (stations.js:811-819).
 */
export function storyMemoInit() {
  return () => {
    try {
      const pid = 'hq-acc-memo';
      localStorage.setItem('huyenquan:pid', pid);
      const d = new Date(); d.setDate(d.getDate() - 1);
      const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      localStorage.setItem('khach:' + pid + ':' + key, JSON.stringify({ ten: 'Cô Tám', storyId: 'nghiem-thu', tag: 'CD-cuoi' }));
    } catch (e) { /* không có localStorage */ }
  };
}
/** mở án đầu tiên rồi đọc: có mục «Chuyện khách» không, có câu nhắc hôm qua không. Trả { block, recall } */
export async function storyRecallProbe(page) {
  const t0 = Date.now();
  await openStation(page, 'an0', { settleMs: 20000 }).catch(() => null);
  let text = '';
  while (Date.now() - t0 < 25000) { text = await PANEL_TEXT(page); if (/Chuyện khách/.test(text) || (text.length > 80 && !isLoadingText(text) && Date.now() - t0 > 5000)) break; await sleep(400); }
  await closePanel(page);
  return { block: /Chuyện khách/.test(text), recall: /Hôm qua Cô Tám cũng ghé quán hỏi chuyện/i.test(text), chars: text.length };
}

/** giải một án (án khách NPC) qua giao diện với đáp án tuỳ ý, tới màn kết quả. Trả true nếu tới kết quả */
export async function solveCaseByUi(page, maxClicks = 90) {
  const q = (sel) => page.locator(`#hq-panel-body ${sel}`);
  const feedbackShown = () => page.evaluate(() => { const f = document.querySelector('#hq-panel-body [data-role="feedback"]'); return !!f && !f.hidden; });
  let hints = 0;
  for (let i = 0; i < maxClicks; i++) {
    if ((await q('.hq-result').count()) > 0) return true;
    if (await feedbackShown()) { await q('[data-role="next"]').first().dispatchEvent('click'); await sleep(250); continue; }
    // bước lập trụ: «Gợi ý» tự điền đúng từng trụ
    const emptySlot = await page.evaluate(() => [...document.querySelectorAll('#hq-panel-body .hq-slotcol button')].some((b) => !b.classList.contains('filled')));
    if (emptySlot && hints < 4 && (await q('[data-role="hint"]').count()) > 0) { hints++; await q('[data-role="hint"]').first().dispatchEvent('click'); await sleep(150); continue; }
    if (emptySlot && (await q('.hq-tile:not([disabled])').count()) > 0) { await q('.hq-tile:not([disabled])').first().dispatchEvent('click'); await sleep(150); continue; }
    // bước chọn thẻ: mỗi hàng thẻ chưa có thẻ nào được chọn → chọn thẻ đầu của hàng đó
    const rows = await page.evaluate(() => [...document.querySelectorAll('#hq-panel-body .hq-chips-row')].map((row) => row.querySelectorAll('[aria-pressed="true"]').length));
    let picked = false;
    for (let r = 0; r < rows.length; r++) {
      if (rows[r] > 0) continue;
      await q('.hq-chips-row').nth(r).locator('.hq-choice').first().dispatchEvent('click'); await sleep(150); picked = true;
    }
    if (picked) continue;
    // mọi hàng đã có lựa chọn → nộp
    await q('[data-role="next"]').first().dispatchEvent('click');
    await sleep(400);
    // nộp xong vẫn chưa có nhận xét → bước cần nhiều lựa chọn trong một hàng: chọn thêm một thẻ chưa chọn
    if (!(await feedbackShown()) && (await q('.hq-choice[aria-pressed="false"]').count()) > 0) { await q('.hq-choice[aria-pressed="false"]').first().dispatchEvent('click'); await sleep(150); }
  }
  return false;
}
/** nhãn các điều khiển TÀI KHOẢN đang hiện: nút/liên kết có chữ đăng nhập / đăng xuất / tài khoản / hồ sơ của tôi / login / logout / sign in / sign out */
export async function loginControls(page) {
  const list = await listControls(page).catch(() => []);
  const hit = (s) => /đăng\s*(nhập|xuất)|tài\s*khoản|hồ\s*sơ\s*của\s*tôi|log\s*(in|out)|sign\s*(in|out)/i.test(String(s || ''));
  return list.filter((c) => hit(c.norm) || hit(c.label + ' ' + c.text)).map((c) => (c.label || c.text).slice(0, 40));
}
/** đường dẫn API của tài khoản / lưu lên máy chủ (mã gốc: src/game/account.js gọi /api/auth/*, /api/save) */
export const ACCOUNT_API = /^\/api\/(auth|account|save|user|sync|session|profile|login|logout|me)\b/i;
/** trạng thái một nút tài khoản: 'ẩn' / 'không có phần tử' (cả hai đều là không nhìn thấy) / 'HIỆN: …' */
export const hiddenState = (page, sel) => page.evaluate((sel) => { const b = document.querySelector(sel); if (!b) return 'không có phần tử'; const r = b.getBoundingClientRect(); return (b.hidden || r.width === 0 || r.height === 0 || getComputedStyle(b).display === 'none' || getComputedStyle(b).visibility === 'hidden') ? 'ẩn' : `HIỆN: «${(b.textContent || '').trim().slice(0, 50)}»`; }, sel);
/** tên gọi đọc được từ DOM không cần hiện: triện ở cổng, thương hiệu ở cổng, nhãn sổ trên HUD */
const namesOf = (page) => page.evaluate(() => ({ title: (document.getElementById('hq-gate-title')?.textContent || '').trim(), han: (document.getElementById('hq-gate-han')?.textContent || '').trim().replace(/\s+/g, ' '), book: (document.getElementById('hq-book')?.textContent || '').trim() })).catch(() => ({ title: '', han: '', book: '' }));
export const namesKept = (a, b) => !!a && !!b && a.title === b.title && a.han === b.han && a.book === b.book;
export const namesText = (n) => `cổng «${n.title}» · triện «${n.han}» · sổ «${n.book}»`;
const hallCount = (ids) => DIVINATION_IDS.filter((id) => !/^(door_|exit_)/.test(id) && ids.includes(id)).length;
/**
 * đo nhanh một bản iOS (KHÔNG vào thế giới): game có là màn đầu không, tên gọi đọc được ở DOM, có mấy trong
 * 18 gian bói/vận hạn (div) và trong 14 gian bói (halls — không kể cửa vào / cửa ra). Trả
 * { gameFirst, title, han, book, div, halls, stations }.
 */
export async function quickBehaviorOf(R, root) {
  const srv = await R.serveStatic(path.join(root, 'dist-ios'));
  const { page } = await newIphonePage(R, { native: true });
  try {
    await page.goto(srv.base + '/', { waitUntil: 'load', timeout: 90000 });
    const first = await waitForGameFirst(page, 15000);
    if (!first.ok) return { gameFirst: false, div: null, halls: null, stations: null, ...(await namesOf(page)) }; // game không là màn đầu → không cần đọc danh sách gian
    await page.waitForFunction(() => !!(window.__hq && Array.isArray(window.__hq.STATIONS)), null, { timeout: 20000 }).catch(() => {});
    const ids = (await stationsOf(page)) || [];
    return { gameFirst: true, div: DIVINATION_IDS.filter((id) => ids.includes(id)).length, halls: hallCount(ids), stations: ids.length, ...(await namesOf(page)) };
  } finally { await page.close().catch(() => {}); await srv.close().catch(() => {}); }
}

// ---------------------------------------------------------------------------
// TẬP GIAN CÓ KHUNG HỎI THẦY — lấy từ quan sát thật, không từ danh sách ghi sẵn
// (b-06, b-04, b-16, b-22)
// ---------------------------------------------------------------------------
/**
 * mở TỪNG gian trong thế giới (bỏ cửa vào / cửa ra / knock — các gian này đổi cảnh), xem gian nào mở ra là
 * khung hỏi thầy (có ô gõ câu hỏi .hq-master input[name="q"] — src/game/master-ui.js). Trả [{ id, open, chat, title }].
 * Ở bản web mã gốc 12 gian có khung hỏi; một nhánh chế độ iOS còn sót (vd hallMaster, src/game/stations.js:1025)
 * sẽ làm thiếu một phần tập này.
 */
export async function chatStations(page, ids = null, { settleMs = 6000 } = {}) {
  const list = ids || (await stationsOf(page)) || [];
  const rows = [];
  for (const id of list) {
    if (/^(door_|exit_|knock)/.test(id)) continue;
    const s = await openStation(page, id, { settleMs });
    rows.push({ id, open: s.open, chat: s.open && s.hasChat, title: s.title });
    if (s.hasChat) await closePanel(page);
  }
  await closePanel(page);
  return rows;
}
const chatIds = (rows) => rows.filter((r) => r.chat).map((r) => r.id);
/**
 * vào thế giới của một bản iOS rồi đo: game có là màn đầu không, tên gọi trên HUD, số gian bói, tập gian có
 * khung hỏi thầy (mở TỪNG gian) và lối hỏi thầy qua Sổ Mệnh (openMasterChat). Trả
 * { gameFirst, entered, reason, title, han, book, div, halls, stations, rows, chat, via }
 * (chat = id các gian mở ra là khung hỏi; via = lối khác mở ra được khung hỏi, '' nếu không).
 * Không vào được thế giới → entered=false, các số khác null (KHÔNG ĐO ĐƯỢC).
 */
export async function worldBehaviorOf(R, root, { gateMs = 60000, worldTimeout = 240000 } = {}) {
  const srv = await R.serveStatic(path.join(root, 'dist-ios'));
  const { page } = await newIphonePage(R, { native: true });
  try {
    await page.goto(srv.base + '/', { waitUntil: 'load', timeout: 90000 });
    const first = await waitForGameFirst(page, 8000);
    const world = await reachWorld(page, { gateMs, worldTimeout });
    if (!world.ok) return { gameFirst: first.ok, entered: false, reason: world.reason, div: null, halls: null, stations: null, rows: null, chat: null, via: null, ...(await namesOf(page)) };
    await setupSelfChart(page);
    const ids = (await stationsOf(page)) || [];
    const rows = await chatStations(page, ids);
    const via = await openMasterChat(page, { settleMs: 8000 }); // gồm lối Sổ Mệnh → Hồ sơ → Bản thân → «Hỏi Thầy về lá số này»
    await closePanel(page);
    return { gameFirst: first.ok, entered: true, reason: '', div: DIVINATION_IDS.filter((id) => ids.includes(id)).length, halls: hallCount(ids), stations: rows.length, rows, chat: chatIds(rows), via: via.ok ? via.path : '', ...(await namesOf(page)) };
  } finally { await page.close().catch(() => {}); await srv.close().catch(() => {}); }
}
/** bản này còn chỗ nào mở ra khung hỏi thầy không: true = còn (ở một gian, hoặc qua lối Sổ Mệnh) */
export const masterAskable = (b) => !!b && ((Array.isArray(b.chat) && b.chat.length > 0) || !!b.via);
export const worldDesc = (b) => `${b.entered ? 'vào được thế giới' : `KHÔNG vào được thế giới («${String(b.reason || '').slice(0, 60)}»)`} · ${b.chat ? `${b.chat.length} gian có khung hỏi${b.chat.length ? ` (${b.chat.join(', ')})` : ''}` : 'không mở thử gian nào'}${b.via ? ` · hỏi được qua ${b.via}` : ''} · ${b.halls === null ? 'số gian KHÔNG ĐO ĐƯỢC' : `${b.halls}/14 gian bói (${b.div}/18 kể cửa)`} · ${namesText(b)}`;
const chatDesc = (ids) => (ids.length ? `${ids.length} gian: ${ids.join(', ')}` : '0 gian');

// ---------------------------------------------------------------------------
// BIẾN THỂ NGUỒN cho b-21 / b-22: vá ở CUỐI src/game/features.js của một bản nháp (git clone ở thư mục
// tạm) rồi dựng lại — không đụng cây đang kiểm. Mỗi biến thể chỉ phá ĐÚNG MỘT hành vi, tên gọi giữ nguyên.
// ---------------------------------------------------------------------------
const DIV_HALLS = DIVINATION_IDS.filter((id) => !/^(door_|exit_)/.test(id));
/** các gian bói / vận hạn (14 gian) biến mất khỏi thế giới; tên gọi, Sổ Mệnh, thầy giữ nguyên. Trả true nếu có tệp để vá. */
export function patchDivinationOff(clone) {
  const f = path.join(clone, 'src', 'game', 'features.js');
  if (!fs.existsSync(f)) return false;
  fs.appendFileSync(f, `
// [nghiệm thu — biến thể: tắt các gian bói / vận hạn, giữ nguyên tên gọi và thầy]
;{ const OFF = ${JSON.stringify(DIV_HALLS)};
  try { if (typeof FEATURES !== 'undefined' && Array.isArray(FEATURES.stations)) FEATURES.stations.splice(0, FEATURES.stations.length, ...FEATURES.stations.filter((id) => !OFF.includes(id))); } catch (e) { /* giữ nguyên */ } }
`);
  return true;
}
/** thầy không còn khung hỏi ở MỌI gian (các gian bói, tên gọi giữ nguyên). Trả true nếu có tệp để vá. */
export function patchMasterOff(clone) {
  const f = path.join(clone, 'src', 'game', 'features.js');
  if (!fs.existsSync(f)) return false;
  fs.appendFileSync(f, `
// [nghiệm thu — biến thể: thầy không còn khung hỏi, giữ nguyên tên gọi và các gian bói]
;{ try { if (typeof FEATURES !== 'undefined') FEATURES.ai = false; } catch (e) { /* giữ nguyên */ } }
`);
  return true;
}

// ---------------------------------------------------------------------------
// TRIỆN / TÊN GỌI THEO NGÔN NGỮ + BIỂN BỤC THẦY (b-05)
// ---------------------------------------------------------------------------
export const LANGS = ['vi', 'en', 'zh'];
/**
 * địa chỉ trang có chọn sẵn ngôn ngữ hiển thị của game bằng chính lối mã nguồn dùng: tham số ?lang=
 * (src/game/i18n.js detectInitialLang: xem ?lang= trước, sau đó mới tới localStorage). KHÔNG dùng
 * localStorage đặt từ script khởi chạy: ở vỏ native cách đó không có tác dụng (đo được: trang vẫn lên tiếng Việt).
 */
export const langUrl = (base, entry, lang) => `${base}${entry}${entry.includes('?') ? '&' : '?'}lang=${lang}`;
export const langOf = (page) => page.evaluate(() => String(document.documentElement.getAttribute('data-hq-lang') || document.documentElement.lang || '')).catch(() => '');
/** triện #hq-gate-han và thương hiệu #hq-gate-title của game (src/game/markup.js:10-11) */
export const sealOf = (page) => page.evaluate(() => { const h = document.getElementById('hq-gate-han'); return { exists: !!h, han: ((h && h.textContent) || '').trim().replace(/\s+/g, ' '), title: (document.getElementById('hq-gate-title')?.textContent || '').trim() }; });
export const squeeze = (s) => String(s || '').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
/** triện ở cổng của bản web (cùng mã, phục tại srv), theo từng ngôn ngữ: { vi: {exists, han, title}, en: …, zh: … } */
export async function webSeals(R, srv, langs = LANGS) {
  const out = {};
  for (const lang of langs) {
    const { page } = await newIphonePage(R, { native: false });
    try {
      await page.goto(langUrl(srv.base, '/game.html', lang), { waitUntil: 'load', timeout: 90000 });
      await page.waitForFunction(() => ((document.getElementById('hq-gate-han')?.textContent) || '').trim().length > 0, null, { timeout: 30000 }).catch(() => {});
      out[lang] = { ...(await sealOf(page)), lang: await langOf(page) };
    } finally { await page.context().close().catch(() => {}); }
  }
  return out;
}
/**
 * cách gọi của bản iOS cũ, theo ngôn ngữ hiển thị. Bản iOS cũ đổi tên qua cờ IOS ở src/game/features.js:40-47
 * («Học Quán», «Sổ Tu Học», «Điểm Tu Học»), nhãn theo cờ divination ở src/game/main.js:1756-1758 và
 * src/game/places-ui.js:37 («Điểm Thiện Hành», «Tịnh/Tĩnh tâm», «Tĩnh tâm · tu học»), câu «tĩnh toạ» ở
 * src/game/fortune-ui.js:41, triện qua khóa i18n 'brand.seal.ios' (src/game/i18n.js:81). Sang en / zh, gói
 * dịch chỉ dịch «Học Quán» → Study Hall / 学馆, «Sổ Tu Học» → Study Ledger / 研习簿, «Điểm Tu Học» → Study
 * Points / 研习点 (src/game/i18n/en-ui.js:829-831, zh-ui.js:821-823); các nhãn khác giữ nguyên tiếng Việt.
 * Chữ thường «tĩnh tâm» (vd «dâng trầm tĩnh tâm») là của cả bản web → chỉ cấm đúng nhãn «Tĩnh tâm · tu học».
 */
const OLD_VI = ['Sổ Tu Học', 'Điểm Thiện Hành', 'Điểm Tu Học', 'tĩnh toạ', 'tĩnh tâm · tu học', 'Học Quán'];
export const OLD_WORDS = { vi: OLD_VI, en: [...OLD_VI, 'Study Ledger', 'Study Points', 'Study Hall'], zh: [...OLD_VI, '研习簿', '研习点', '学馆'] };
/**
 * chữ khắc trên biển bục thầy (src/game/render3d.js:410 masterDais(undefined, TEXT.han); biển 512×192 vẽ bởi
 * signTex, src/game/textures.js:200) — so chữ ký với bản web cùng mã: cùng chữ → cùng chữ ký.
 * Trả { sigs: [...] } hoặc { err }.
 */
export async function daisSignSigs(page) {
  const s = await sceneScan(page, { near: { x: 0, z: -11 }, nearR: 18, canvasMinArea: 90000 });
  if (s.err) return { err: s.err };
  return { sigs: (s.canvases || []).filter((c) => c.w === 512 && c.h === 192 && c.sig).map((c) => c.sig) };
}
/** chữ ký các bề mặt vẽ bằng canvas của một lần quét sceneScan, gộp theo cỡ: { '<rộng>x<cao>': [sig…] } */
export function canvasSigs(scan) {
  const out = {};
  for (const c of (scan && scan.canvases) || []) { if (!c.sig) continue; const k = `${c.w}x${c.h}`; (out[k] = out[k] || []).push(c.sig); }
  for (const k of Object.keys(out)) out[k].sort();
  return out;
}
/** so hai bộ chữ ký theo cỡ: trả danh sách cỡ KHÔNG trùng nhau (rỗng = trùng hết) và số cỡ đã so */
export function sigDiff(a, b) {
  const bad = [];
  let n = 0;
  for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) { n++; if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) bad.push(`${k} (${(a[k] || []).length} bề mặt ở bên này, ${(b[k] || []).length} ở bên kia)`); }
  return { bad, n };
}
/** thời gian còn lại trước khi đồng hồ giữ của script tắt (ms) */
export const timeLeft = (t0, limitMs = 450000) => limitMs - (Date.now() - t0);
/** thời gian chờ tối đa cho một bước con: không vượt quá thời gian còn lại trừ phần dành riêng */
export const within = (wantMs, t0, limitMs, reserveMs = 20000) => Math.max(15000, Math.min(wantMs, timeLeft(t0, limitMs) - reserveMs));