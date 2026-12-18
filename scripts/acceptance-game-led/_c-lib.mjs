// ============================================================================
//  THƯ VIỆN CHUNG cho bộ kiểm định gói C (lỗi mạng + tranh chấp sổ kinh tế) —
//  scripts/acceptance-game-led/c-*.mjs import file này. KHÔNG phải là một kiểm tra.
//
//  SỬA 16/12/2026 (chủ run, sau khi bộ tiêu chuẩn C đã được chấp nhận): thêm baselineHas() — các test MỚI của gói
//  (test-ws-gate, test-ws-gate-server, test-quan-admit, test-econ-ledger) được đăng ký vào script npm theo yêu cầu
//  kiểm toán nên KHÔNG có ở commit nền ca6db5d; baselineStatus() vẫn trả 'changed' với file không có ở nền (diff
//  khác rỗng) → c-09/c-10 đòi «bản gốc» ở ca6db5d và báo oan «không lấy được bản gốc» / «test bị nới để che lỗi».
//  baselineHas() phân biệt rõ: file không có ở nền = test MỚI (c-09/c-10 không đòi bản gốc, không báo nới — chỉ
//  chạy trên mã đã sửa). Phép «test bị nới» với test CÓ sẵn ở nền giữ nguyên, không yếu hơn.
//  BỔ SUNG 16/12/2026: thêm crashEvidence() — dấu hiệu «công cụ sập» (ProxyWorker) trong MỘT ĐOẠN LOG wrangler
//  bất kỳ, CÙNG BỘ DẤU HIỆU với startRealServer › api.death() › toolBug — dùng cho máy chủ mà TEST TỰ DỰNG
//  (c-09 chạy lại phép đỏ theo quy tắc c-01 «wrangler dev sập thì lần đó không tính»): log của máy chủ đó đọc
//  trực tiếp được, không đi qua api.death().
//
//  · Gốc cây đang kiểm = process.cwd(): mọi src/, worker/, scripts/, wrangler.jsonc, node_modules
//    đọc từ đó — KHÔNG tính từ vị trí file này, KHÔNG trỏ về cây chính.
//  · Máy chủ THẬT: dựng đúng cách scripts/dev-mmo.mjs (đọc wrangler.jsonc của cây đang kiểm →
//    cấu hình tạm → `wrangler dev`: workerd + Durable Object thật), nhưng ở CỔNG RIÊNG ≥ 5190 và
//    THƯ MỤC TẠM RIÊNG (mkdtemp) — không đụng cổng 8788/8899 hay thư mục tạm chung của người khác.
//    KHÔNG mock máy chủ; chỉ trọng tài LLM là giả (mock trong tiến trình kiểm, cổng riêng).
//  · Chỉ gọi localhost. Mỗi lần chạy ghi sẵn bộ đệm «đã kiểm tra cập nhật» của wrangler (ghi phiên bản
//    wrangler đang cài + mốc hiện tại vào <thư mục tạm>/update-check/wrangler-latest.json, đúng nơi
//    gói update-check@1.5.4 trong wrangler đọc) để wrangler KHÔNG hỏi registry npm; log của wrangler
//    ghi vào thư mục tạm riêng (WRANGLER_LOG_PATH), không ghi ~/.wrangler/logs. Mọi tiến trình con
//    (wrangler, test) còn chạy với NODE_USE_ENV_PROXY=1 + HTTP_PROXY/HTTPS_PROXY trỏ một cổng trống không ai
//    nghe và NO_PROXY=127.0.0.1,localhost (noOutsideEnv) → lời gọi ra ngoài localhost gãy ngay, localhost đi thẳng.
//  · Máy chủ không lên thì thử lại một lần ở cổng khác; wrangler báo lỗi build thì dừng ngay. Khi dọn, KHÔNG BAO GIỜ giết
//    theo PID mù (Windows dùng lại PID): chỉ giết tiến trình CHẮC CHẮN là của script này — xem killTree() › killVerified().
//  · Bắt tay bị từ chối (HTTP thường) được đọc hết rồi khép đầu tiếng (FIN), không hủy đột ngột (RST); kẻ tấn công
//    rời game bằng leaveAll() (khung đóng, từng đợt nhỏ) — hàng nghìn RST giập vào proxy của wrangler dev làm chính
//    công cụ này sập, và cái cần đo là máy chủ của game chứ không phải độ bền của công cụ dev.
//  · Nhiều «IP»: wrangler dev chuyển nguyên header CF-Connecting-IP của client cho worker (ở bản
//    thật đầu mạng Cloudflare tự đặt header này, client không tự khai được) → mỗi client đính một
//    địa chỉ riêng để mô phỏng người chơi / kẻ tấn công ở IP khác nhau.
//  · Báo kết quả: từng dòng «ĐẠT — …» / «KHÔNG ĐẠT — …» kèm số đo; lỗi hạ tầng (máy chủ không dựng
//    được, treo, mất kết nối) in «KHÔNG ĐO ĐƯỢC — …»; dòng «# tổng: …»; DÒNG CUỐI đúng một trong hai:
//    «KẾT QUẢ: PASS» (thoát 0) hoặc «KẾT QUẢ: FAIL» (thoát 1; thoát 2 khi không đo được điều kiện nào).
// ============================================================================
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire, register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

export const ROOT = process.cwd(); // cây đang kiểm
const LIB_DIR = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const WebSocketLib = require('ws'); // gói bên thứ ba có sẵn trong node_modules của repo

// Khi máy chủ thử bị tắt, socket client còn sót có thể nhận lỗi «reset» rơi ra ngoài mọi await. Lỗi đó
// chỉ được bỏ qua KHI ĐANG DỌN (cleaning = true) — và vì dòng kết quả luôn in SAU khi dọn xong, dòng
// «cảnh báo» này không bao giờ in sau dòng «KẾT QUẢ». Mọi lỗi khác để Node xử lý bình thường (thoát 1).
let cleaning = false;
const liveServers = new Set(); // máy chủ thử đang chạy — để dọn cả khi script gặp lỗi ngoài dự kiến
process.on('uncaughtException', (err) => {
  if (cleaning && err && ['ECONNRESET', 'EPIPE', 'ERR_STREAM_PREMATURE_CLOSE', 'ECONNREFUSED'].includes(err.code)) {
    console.log(`# cảnh báo (không tính vào kết quả): một socket bị ngắt trong lúc dọn — ${err.code}`);
    return;
  }
  // lỗi ngoài dự kiến: dọn máy chủ thử trước (không để lại wrangler/workerd mồ côi) rồi thoát 1
  console.error(`# LỖI NGOÀI DỰ KIẾN CỦA SCRIPT KIỂM: ${String((err && err.stack) || err).split(String.fromCharCode(10)).slice(0, 6).join(' | ').slice(0, 900)}`);
  console.log('KẾT QUẢ: FAIL');
  Promise.all([...liveServers].map((sv) => sv.stop().catch(() => {}))).then(() => process.exit(1));
});

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const D = 86400000, H = 3600000;
export const MIN_PORT = 5190;

/** lỗi HẠ TẦNG (không phải lỗi của game): máy chủ thử không dựng được, wrangler sập, công cụ thiếu… */
export class InfraError extends Error {
  constructor(message) { super(message); this.name = 'InfraError'; this.infra = true; }
}
export const isInfra = (e) => !!(e && (e.infra === true || e.name === 'InfraError'));

/** nhập mô-đun thuần của CÂY ĐANG KIỂM (đường dẫn tính từ process.cwd()) */
export const importTree = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);

/** Cổng «xấu» theo chuẩn Fetch (bad port): Node fetch() từ chối ngay dù có máy chủ đang nghe. Quét cả vùng
 *  5190–8189 trên máy này (Node v24.13.0) đúng 9 cổng: 6000, 6566, 6665–6669, 6679, 6697 — cổng 6666 từng làm
 *  test-econ-accounts.mjs (thăm dò mock bằng fetch) báo «mock không sẵn sàng» oan. Không chọn các cổng này. */
const FETCH_BAD_PORTS = new Set([6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697]);

/** một cổng trống trên 127.0.0.1, từ 5190 trở lên, mà fetch() của Node dùng được */
const takenPorts = new Set();
export async function freePort() {
  for (let i = 0; i < 600; i++) {
    const cand = MIN_PORT + Math.floor(Math.random() * 3000);
    if (takenPorts.has(cand) || FETCH_BAD_PORTS.has(cand)) continue;
    const ok = await new Promise((res) => { const s = net.createServer(); s.once('error', () => res(false)); s.listen(cand, '127.0.0.1', () => s.close(() => res(true))); });
    if (ok) { takenPorts.add(cand); return cand; }
  }
  throw new InfraError('không tìm được cổng trống ≥ ' + MIN_PORT);
}

export function portOpen(port) {
  return new Promise((res) => {
    const s = net.connect({ port, host: '127.0.0.1' }, () => { s.destroy(); res(true); });
    s.on('error', () => res(false)); s.setTimeout(800, () => { s.destroy(); res(false); });
  });
}
export async function waitPortFreed(port, ms = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (!(await portOpen(port))) return true; await sleep(300); }
  return false;
}

/** Chặn mọi kết nối RÀ NGOÀI localhost của tiến trình con (wrangler, test): ép Node dùng một PROXY CHẾT (cổng trống,
 *  không ai nghe) cho mọi host trừ 127.0.0.1/localhost → lời gọi ra ngoài gãy ngay (ECONNREFUSED) thay vì đi ra mạng.
 *  (Node ≥ 24 đọc NODE_USE_ENV_PROXY lúc khởi động.) Đo trên máy này: fetch tới registry.npmjs.org trong tiến trình con
 *  có bộ này → ECONNREFUSED sau 24 ms; fetch tới 127.0.0.1 vẫn qua NO_PROXY bình thường. */
let deadProxy = null;
export async function noOutsideEnv() {
  if (!deadProxy) deadProxy = `http://127.0.0.1:${await freePort()}`;
  return { NODE_USE_ENV_PROXY: '1', HTTP_PROXY: deadProxy, HTTPS_PROXY: deadProxy, NO_PROXY: '127.0.0.1,localhost' };
}

/** một lần chụp danh sách tiến trình trên Windows → chuỗi các dòng «pid␁cha␁thời điểm sinh␁dòng lệnh» */
function procSnapshot() {
  if (process.platform !== 'win32') return Promise.resolve('');
  const ps = "Get-CimInstance Win32_Process | ForEach-Object { '{0}' -f ((@($_.ProcessId, $_.ParentProcessId, $_.CreationDate.ToUniversalTime().ToString('o'), $_.CommandLine) | ForEach-Object { [string]$_ }) -join [char]1) }";
  return new Promise((res) => {
    const p = spawn('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    let o = ''; p.stdout.on('data', (d) => { o += d; }); p.on('exit', () => res(o)); p.on('error', () => res(''));
    setTimeout(() => { try { p.kill(); } catch (e) { /* bỏ */ } res(o); }, 20000);
  });
}
/** pid → { pid, ppid, created (ms), born (chuỗi thời điểm sinh NGUYÊN VĂN để đối chiếu lại lúc giết), cmd } */
const parseSnap = (o) => String(o || '').split(/\r?\n/).map((l) => {
  const [pid, ppid, born, cmd] = l.split('\x01'); const c = Date.parse(born);
  return { pid: Number(pid), ppid: Number(ppid), created: Number.isNaN(c) ? 0 : c, born: born || '', cmd: cmd || '' };
}).filter((p) => p.pid > 0);

/** Giết đúng DANH SÁCH tiến trình đã đối chiếu, bằng MỘT lời gọi PowerShell vừa đọc lại THỜI ĐIỂM SINH của từng PID
 *  vừa giết ngay khi còn khớp → PID mà Windows đã dùng lại cho tiến trình của NGƯỜI KHÁC (sinh lúc khác) thì bỏ qua.
 *  Kịch bản truyền qua -EncodedCommand nên không phụ thuộc cách shell trích dẫn. Trả số tiến trình đã giết, hoặc null
 *  khi không đối chiếu được (PowerShell không chạy) — khi đó KHÔNG giết ai. */
async function killVerified(list) {
  const ids = list.filter((p) => p.pid > 0 && p.born).map((p) => p.pid + '|' + p.born);
  if (!ids.length) return 0;
  if (process.platform !== 'win32') { for (const p of list) killPid(p.pid); return list.length; }
  const ps = [
    '$want = @{}; $order = @{}; $i = 0',
    `foreach ($e in '${ids.join(';')}'.Split([char]59)) { $a = $e.Split([char]124); $want[$a[0]] = $a[1]; $order[$a[0]] = $i; $i++ }`,
    "$f = ($want.Keys | ForEach-Object { 'ProcessId=' + $_ }) -join ' OR '",
    '$got = @(Get-CimInstance Win32_Process -Filter $f -ErrorAction SilentlyContinue)',
    'if ($got.Count -ne $want.Count) { $got = @(Get-CimInstance Win32_Process -Filter $f -ErrorAction SilentlyContinue) }',
    '$n = 0',
    "foreach ($p in ($got | Sort-Object { $order[[string]$p.ProcessId] })) { if ($p.CreationDate.ToUniversalTime().ToString('o') -ne $want[[string]$p.ProcessId]) { continue }; try { Invoke-CimMethod -InputObject $p -MethodName Terminate -ErrorAction Stop | Out-Null; $n++ } catch {} }",
    'Write-Output $n',
  ].join(';\n'); // MỘT truy vấn cho cả danh sách; giết theo đúng thứ tự đã cho (gốc trước); một tiến trình thoát giữa chừng làm truy vấn thiếu → đọc lại một lần
  return new Promise((res) => {
    const r = spawn('powershell', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    let o = ''; r.stdout.on('data', (d) => { o += d; });
    const t = setTimeout(() => { try { r.kill('SIGKILL'); } catch (e) { /* đã chết */ } res(null); }, 30000);
    r.on('exit', (c) => { clearTimeout(t); res(c === 0 && /^\s*\d+\s*$/.test(o) ? Number(o.trim()) : null); });
    r.on('error', () => { clearTimeout(t); res(null); });
  });
}
function killPid(pid) {
  if (!pid) return;
  try { process.kill(pid, 'SIGKILL'); } catch (e) { /* đã chết hoặc không có quyền */ }
}
/** dấu hiệu dòng lệnh của cây máy chủ thử (wrangler → cli → workerd) */
const WRANGLERISH = /wrangler|workerd|miniflare/i;
/** «dấu» nhận tiến trình mình sinh theo dòng lệnh: token dài nhất trong args không chứa khoảng trắng / dấu nháy
 *  (node ghi token ấy nguyên văn vào dòng lệnh). Không có token nào → chỉ còn thời điểm sinh để đối chiếu. */
const markOf = (args) => {
  let best = '';
  for (const a of args) { const t = String(a); if (t.length > best.length && !/[\s"']/.test(t)) best = t; }
  return best ? new RegExp(best.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) : null;
};

/** Giết cả cây tiến trình (vd. dev → wrangler → workerd) của một tiến trình con NÀY đã sinh. KHÔNG giết theo PID mù:
 *   · gốc = đúng tiến trình con ấy: PID khớp, sinh SAU lúc mình sinh nó, dòng lệnh chứa «dấu» (mark — kẻ gọi truyền vào;
 *     không truyền thì lấy từ args);
 *   · con = cấp dưới theo CHA trong ảnh chụp, phải sinh SAU gốc (Windows dùng lại PID);
 *   · từng PID được đọc lại thời điểm sinh rồi giết ngay trong CÙNG một lời gọi (killVerified) — gốc trước, rồi tới con;
 *     không khớp thì không giết;
 *   · gốc đã chết / PID ấy giờ là của tiến trình khác → không có gì chắc là của mình ở đây → không giết gì cả;
 *   · chỉ khi PowerShell không chạy (không chụp được gì) mới rơi về taskkill /T — và cũng chỉ khi Node vẫn còn thấy
 *     tiến trình con ấy sống. */
export async function killTree(child, mark) {
  if (!child || child.pid == null) return;
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform !== 'win32') { try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { try { child.kill('SIGKILL'); } catch (e2) { /* đã chết */ } } return; }
  const snap = parseSnap(await procSnapshot());
  if (!snap.length) { // không chụp được danh sách → cách dự phòng cuối cùng
    if (child.exitCode !== null || child.signalCode !== null) return;
    await new Promise((res) => { const k = spawn('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore' }); k.on('exit', () => res()); k.on('error', () => res()); setTimeout(res, 15000); });
    return;
  }
  const born = child._hqBorn || 0;
  const root = snap.find((p) => p.pid === child.pid);
  if (!root || root.created < born - 3000 || (mark && !mark.test(root.cmd))) return;
  const kids = [];
  const walk = (pid) => { for (const p of snap) if (p.ppid === pid && p.created >= root.created) { kids.push(p); walk(p.pid); } };
  walk(root.pid);
  await killVerified([root, ...kids]); // theo thứ tự: gốc → cli → workerd
}
/** pid đang NGHE ở một cổng (netstat) — chỉ dùng cho cổng riêng của script này */
export async function pidsOnPort(port) {
  const out = await new Promise((res) => {
    const r = spawn('netstat', ['-ano'], { stdio: ['ignore', 'pipe', 'ignore'] });
    let b = ''; r.stdout.on('data', (d) => { b += d; }); r.on('exit', () => res(b)); r.on('error', () => res('')); setTimeout(() => { try { r.kill(); } catch (e) { /* bỏ */ } res(b); }, 8000);
  });
  const pids = new Set();
  for (const line of out.split(/\r?\n/)) {
    const m = /^\s*TCP\s+\S+:(\d+)\s+\S+\s+LISTENING\s+(\d+)\s*$/i.exec(line);
    if (m && Number(m[1]) === port) pids.add(Number(m[2]));
  }
  return [...pids];
}

/** xoá một thư mục TẠM CỦA BỘ KIỂM (file sqlite của workerd vừa tắt còn bị khoá thoáng qua → thử lại tới ~15 giây) */
function rmrf(dir) {
  const t0 = Date.now();
  for (;;) {
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); return true; } catch (e) { /* thử lại */ }
    if (Date.now() - t0 > 15000) return false;
    const until = Date.now() + 500; while (Date.now() < until) { /* chờ */ }
  }
}
const tail = (p, n = 1500) => { try { return fs.readFileSync(p, 'utf8').slice(-n); } catch (e) { return '(không đọc được log)'; } };

/** chạy một lệnh rồi chờ kết thúc: { code, out, err } */
function run(cmd, args, opts = {}) {
  return new Promise((res) => {
    const born = Date.now();
    const r = spawn(cmd, args, { cwd: opts.cwd, env: opts.env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    r._hqBorn = born;
    let out = '', err = '';
    r.stdout.on('data', (d) => { out += d; }); r.stderr.on('data', (d) => { err += d; });
    let done = false;
    const fin = (v) => { if (!done) { done = true; res(v); } };
    const t = setTimeout(() => { killTree(r, markOf(args)).then(() => fin({ code: -1, out, err, timeout: true })); }, opts.timeoutMs || 120000);
    r.on('exit', (c) => { clearTimeout(t); fin({ code: c == null ? -1 : c, out, err }); });
    r.on('error', (e) => { clearTimeout(t); fin({ code: -1, out, err: err + e.message }); });
  });
}

// ---------------------------------------------------------------------------
// BÁO KẾT QUẢ
//   «ĐẠT — …» / «KHÔNG ĐẠT — …»        phép đo của game/máy chủ
//   «KHÔNG ĐO ĐƯỢC — …»                lỗi hạ tầng, không kết luận được về game
//   «# …»                              ghi chú, số đo phụ, tổng
//   DÒNG CUỐI: «KẾT QUẢ: PASS» | «KẾT QUẢ: FAIL»  (không kèm gì khác)
// ---------------------------------------------------------------------------
export function makeReporter(title) {
  let bad = 0, good = 0, none = 0;
  const say = (s) => console.log(s);
  say(`# ${title}`);
  say(`# cây đang kiểm: ${ROOT} · node ${process.version} · ${new Date().toISOString()}`);
  const rep = {
    note: (text) => say(`# ${text}`),
    get failed() { return bad; },
    get passed() { return good; },
    get unmeasured() { return none; },
    /** điều kiện đúng → «ĐẠT — điều kiện (số đo)»; sai → «KHÔNG ĐẠT — điều kiện (số đo)» */
    check(cond, text, measure) {
      if (cond) { good++; say(`ĐẠT — ${text}${measure ? ` (${measure})` : ''}`); return true; }
      bad++; say(`KHÔNG ĐẠT — ${text}${measure ? ` (${measure})` : ''}`); return false;
    },
    ok: (text) => { good++; say(`ĐẠT — ${text}`); },
    fail: (text) => { bad++; say(`KHÔNG ĐẠT — ${text}`); },
    /** lỗi hạ tầng: không đo được — không đổ cho game, nhưng cũng không tính là đạt */
    cannot: (text) => { none++; say(`KHÔNG ĐO ĐƯỢC — ${text}`); },
    /** in dòng tổng + DÒNG CUỐI; trả mã thoát: 0 = đạt hết; 1 = có điều kiện không đạt / không đo được; 2 = không đo được điều kiện nào */
    async finish() {
      say(`# tổng: ${good} đạt · ${bad} không đạt · ${none} không đo được`);
      if (good + bad === 0) { say('KẾT QUẢ: FAIL'); return 2; }
      say(bad + none > 0 ? 'KẾT QUẢ: FAIL' : 'KẾT QUẢ: PASS');
      return bad + none > 0 ? 1 : 0;
    },
  };
  return rep;
}

/** báo cáo TRÌ HOÃN: ghi lại các dòng kết quả của MỘT lần chạy kịch bản; cuối lần chạy mới quyết định phát lại sang reporter thật (replay)
 *  hay bỏ hết — dùng khi lần chạy bị hủy vì lỗi hạ tầng (công cụ dev sập) và script tự chạy lại từ đầu. */
export function makeBufferReporter() {
  const items = [];
  const buf = {
    items,
    check(cond, text, measure) { items.push({ k: 'check', cond, text, measure }); return cond; },
    ok(text) { items.push({ k: 'ok', text }); },
    fail(text) { items.push({ k: 'fail', text }); },
    cannot(text) { items.push({ k: 'cannot', text }); },
    note(text) { items.push({ k: 'note', text }); },
    replay(R) { for (const it of items) { if (it.k === 'check') R.check(it.cond, it.text, it.measure); else R[it.k](it.text); } },
  };
  return buf;
}

/** trong khối catch của script: lỗi hạ tầng → «KHÔNG ĐO ĐƯỢC»; lỗi khác → «KHÔNG ĐẠT» (kịch bản không chạy được) */
export function reportCrash(R, e) {
  const msg = String((e && e.message) || e).slice(0, 700);
  if (isInfra(e)) R.cannot('lỗi hạ tầng: ' + msg);
  else R.fail('script gặp lỗi ngoài dự kiến (không kết luận được về game): ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ').slice(0, 700));
}

/** đồng hồ giữ: hết giờ thì DỌN trước, in «KHÔNG ĐẠT — treo» + dòng tổng + DÒNG CUỐI rồi thoát (script không treo vô hạn) */
export function armWatchdog(ms, cleanup, R = null) {
  const t = setTimeout(async () => {
    cleaning = true;
    try { await Promise.race([Promise.resolve(cleanup ? cleanup() : null), sleep(20000)]); } catch (e) { /* bỏ */ }
    if (R) { R.fail(`script chạy quá ${Math.round(ms / 1000)} s (treo) — không đo xong`); process.exit(await R.finish()); }
    console.log('KẾT QUẢ: FAIL'); process.exit(1);
  }, ms);
  return () => clearTimeout(t);
}

// ---------------------------------------------------------------------------
// LLM GIẢ điều khiển được — cổng riêng ≥ 5190. Chỉ trọng tài thầy mệnh lý gọi tới.
//   mode: 'pass' (trả ngay APPROVE_PAYOUT) · 'delay' (chờ ms rồi trả APPROVE) ·
//         'hold' (giữ tới khi /ctl/release) · 'hang' (không bao giờ trả — worker tự hủy ở 20 s)
// ---------------------------------------------------------------------------
export async function startMockLlm() {
  const port = await freePort();
  const st = { mode: 'pass', ms: 0, judgeCalls: 0, otherCalls: 0, pending: 0, released: 0, lastJudgeAt: 0 };
  const log = []; // mỗi lượt gọi mô hình: { at, auth, model, chars, hasBirth, user } — /log trả 10 dòng cuối như scripts/mock-llm.mjs:6
  let waiting = [];
  // cùng JSON mẫu như scripts/mock-llm.mjs:14 (đúng schema src/game/divination.js › parseJudge)
  const APPROVE = '{"logic":8,"relevance":7,"feasible_in_game":true,"spam":false,"manipulation":false,"real_world_advice":false,"decision":"APPROVE_PAYOUT","reason":"Lập luận Dụng thần khớp hồ sơ."}';
  const readBody = (req) => new Promise((res) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => res(b)); req.on('error', () => res(b)); });
  const server = http.createServer(async (req, res) => {
    const url = req.url || '/';
    if (url === '/log') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(log.slice(-10))); }
    if (url === '/ctl/state') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(st)); }
    if (url === '/ctl/release') { st.released++; const w = waiting; waiting = []; for (const f of w) f(); return res.end('ok'); }
    if (url === '/ctl/mode') {
      const b = await readBody(req); let j = {}; try { j = JSON.parse(b); } catch (e) { /* bỏ */ }
      if (['pass', 'delay', 'hold', 'hang'].includes(j.mode)) st.mode = j.mode;
      st.ms = Math.max(0, Number(j.ms) || 0); return res.end('ok');
    }
    if (!url.startsWith('/v1/')) { res.statusCode = 404; return res.end('not found'); }
    const body = await readBody(req);
    let j = {}; try { j = JSON.parse(body); } catch (e) { /* bỏ */ }
    const msgs = Array.isArray(j.messages) ? j.messages : [];
    const all = msgs.map((m) => (m && typeof m.content === 'string' ? m.content : '')).join('\n');
    log.push({ at: Date.now(), auth: req.headers.authorization ? 'có khoá' : 'không', model: j.model, chars: all.length, hasBirth: /19\d\d-\d\d-\d\d|ngày sinh:/i.test(all), user: String((msgs.slice(-1)[0] || {}).content || '').slice(0, 120) }); // cùng hình dạng với scripts/mock-llm.mjs:12
    const reply = (content) => { if (res.writableEnded) return; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ id: 'mock', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }], usage: { prompt_tokens: Math.round(all.length / 4), completion_tokens: 40 } })); };
    if (!/trọng tài chấm lời luận/.test(all)) { st.otherCalls++; return reply('Chào khách quý, mời vào xem hàng — hôm nay trà mới về.'); }
    st.judgeCalls++; st.pending++; st.lastJudgeAt = Date.now();
    let done = false;
    req.on('close', () => { if (!done) { done = true; st.pending--; } }); // worker hủy fetch (hết 20 s)
    const finish = () => { if (done) return; done = true; st.pending--; reply(APPROVE); };
    if (st.mode === 'pass') return finish();
    if (st.mode === 'delay') { setTimeout(finish, st.ms || 1000); return; }
    if (st.mode === 'hold') { waiting.push(finish); setTimeout(finish, 90000); return; } // van an toàn 90 s
    return; // 'hang'
  });
  await new Promise((res, rej) => { server.once('error', rej); server.listen(port, '127.0.0.1', res); });
  const ctl = (p, method = 'GET', body) => new Promise((res, rej) => {
    const r = http.request({ host: '127.0.0.1', port, path: p, method, timeout: 5000, headers: body ? { 'Content-Type': 'application/json' } : {} }, (x) => { let b = ''; x.on('data', (c) => { b += c; }); x.on('end', () => { try { res(b ? JSON.parse(b) : null); } catch (e) { res(null); } }); });
    r.on('timeout', () => { r.destroy(new Error('hết giờ gọi mock ' + p)); }); r.on('error', rej); if (body) r.write(JSON.stringify(body)); r.end();
  });
  return {
    port, endpoint: `http://127.0.0.1:${port}/v1`,
    state: () => ctl('/ctl/state'),
    mode: (mode, ms = 0) => ctl('/ctl/mode', 'POST', { mode, ms }),
    release: () => ctl('/ctl/release', 'POST', {}),
    stop: () => new Promise((res) => { if (server.closeAllConnections) server.closeAllConnections(); server.close(() => res()); }),
  };
}

// ---------------------------------------------------------------------------
// MÁY CHỦ THẬT của cây đang kiểm (wrangler dev + workerd + Durable Object) — cổng riêng, thư mục tạm riêng
// ---------------------------------------------------------------------------
export async function startRealServer({ mock, bootMs = 150000 } = {}) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-acc-c-'));
  const fail0 = (msg) => { rmrf(tmpRoot); throw new InfraError(msg); };
  const envTmp = path.join(tmpRoot, 'tmp'); fs.mkdirSync(envTmp);
  const DEV_DIR = path.join(envTmp, 'huyenquan-mmo-dev'); fs.mkdirSync(DEV_DIR);

  // wrangler của CÂY ĐANG KIỂM (cây không có thì dùng wrangler của cây chứa bộ kiểm — cùng bản cài chung)
  const localWrangler = path.join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
  let wranglerBin = localWrangler, wranglerOf = 'node_modules của cây đang kiểm';
  if (!fs.existsSync(localWrangler)) {
    // wrangler 4.x chỉ export «./package.json» (resolve «wrangler/bin/wrangler.js» ném ERR_PACKAGE_PATH_NOT_EXPORTED)
    // → lấy theo package.json rồi ghép đường dẫn bin
    try {
      wranglerBin = path.join(path.dirname(require.resolve('wrangler/package.json')), 'bin', 'wrangler.js');
      if (!fs.existsSync(wranglerBin)) throw new Error('không có ' + wranglerBin);
      wranglerOf = 'node_modules của cây chứa bộ kiểm (cây đang kiểm không có wrangler)';
    } catch (e) { return fail0('không tìm được wrangler: cây đang kiểm không có node_modules/wrangler/bin/wrangler.js; cây chứa bộ kiểm cũng không có (' + String((e && e.message) || e).slice(0, 120) + ')'); }
  }
  let wranglerVersion = '0.0.0';
  try { wranglerVersion = String(JSON.parse(fs.readFileSync(path.join(path.dirname(wranglerBin), '..', 'package.json'), 'utf8')).version || '0.0.0'); } catch (e) { /* không đọc được */ }

  // Môi trường của wrangler: TEMP/TMP riêng + log riêng + tắt gửi số liệu + KHÔNG thể gọi mạng ngoài localhost;
  // KHÔNG hỏi registry npm (xem dưới). WRANGLER_LOG=debug: chỉ ở mức này wrangler mới in lý do thật khi chính nó sập
  // («uncaught exception … stack = Error: Network connection lost.» của ProxyWorker — xem death()); máy đang chạy
  // script có thể ghi đè bằng biến HQ_ACC_WRANGLER_LOG.
  const env = { ...process.env, ...(await noOutsideEnv()), TEMP: envTmp, TMP: envTmp, WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: path.join(envTmp, 'wrangler-logs'), WRANGLER_LOG: process.env.HQ_ACC_WRANGLER_LOG || 'debug' };
  // wrangler (gói update-check@1.5.4 trong wrangler-dist/cli.js) lưu kết quả «kiểm tra bản mới» ở
  // <os.tmpdir()>/update-check/wrangler-latest.json và chỉ hỏi registry.npmjs.org khi lastUpdate + 1 ngày đã qua.
  // TEMP của wrangler trỏ vào thư mục tạm mới mỗi lần chạy → ghi sẵn file đó để wrangler dùng bản đã có.
  const ucFile = path.join(envTmp, 'update-check', 'wrangler-latest.json');
  const ucText = JSON.stringify({ latest: wranglerVersion, lastUpdate: Date.now() });
  try { fs.mkdirSync(path.dirname(ucFile), { recursive: true }); fs.writeFileSync(ucFile, ucText); }
  catch (e) { return fail0('không ghi được bộ đệm cập nhật của wrangler: ' + e.message); }

  // 1) cấu hình: đọc wrangler.jsonc của CÂY ĐANG KIỂM, biến đổi đúng như scripts/dev-mmo.mjs:18-35
  let cfg;
  try { cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, '')); }
  catch (e) { return fail0('wrangler.jsonc của cây đang kiểm không đọc được theo cách của scripts/dev-mmo.mjs: ' + e.message); }
  let base = ROOT;
  if (/[^\x00-\x7f]/.test(ROOT)) { // workerd sập với đường dẫn có dấu → junction ASCII (dev-mmo.mjs:23-29)
    base = path.join(envTmp, 'huyenquan-repo');
    if (!fs.existsSync(path.join(base, 'package.json'))) { try { fs.symlinkSync(ROOT, base, 'junction'); } catch (e) { /* đã có */ } }
  }
  const fwd = (p) => p.split(path.sep).join('/');
  cfg.main = fwd(path.join(base, cfg.main || 'worker/index.js'));
  cfg.vars = { ...(cfg.vars || {}), AUTH_DEV: '1' }; // máy dev: mã OTP trả thẳng, Economy DO nhận _dt tua giờ
  if (cfg.assets) {
    const distDir = path.join(base, cfg.assets.directory || './dist');
    if (fs.existsSync(distDir)) cfg.assets.directory = fwd(distDir);
    else { const empty = path.join(tmpRoot, 'dist-rong'); fs.mkdirSync(empty); cfg.assets.directory = fwd(empty); } // cây không có dist/ → thư mục rỗng
  }
  fs.writeFileSync(path.join(DEV_DIR, 'wrangler.jsonc'), JSON.stringify(cfg, null, 2));

  // 2) nạp KV cục bộ ai:config trỏ tới LLM giả TRƯỚC khi dựng máy chủ (như dev-mmo-harness.mjs › seedAiConfigKv)
  if (mock) {
    const value = JSON.stringify({ freePool: [{ name: 'mock', endpoint: mock.endpoint, model: 'glm-5.3-flash', apiKey: 'test' }] });
    const r = await run(process.execPath, [wranglerBin, 'kv', 'key', 'put', 'ai:config', value, '--binding', 'ADMIN_KV', '--local'], { cwd: DEV_DIR, env, timeoutMs: 120000 });
    if (r.code !== 0) return fail0(`nạp KV ai:config (--local) lỗi (exit ${r.code}): ${(r.err || r.out).slice(-400)}`);
  }

  // 3) wrangler dev — như dev-mmo.mjs:40 (+ inspector cổng 0 để không tranh 9229 với phiên khác).
  // Lên không thành công thì thử lại MỘT lần ở cổng khác (1/21 lần chạy trên máy này máy chủ không lên, không rõ lý do).
  // Máy chủ không lên vì wrangler báo lỗi dựng (build worker thất bại) thì dừng ngay — không chờ hết giờ.
  const bootErrors = () => {
    let text = '';
    try { text = stripAnsi(fs.readFileSync(logPath, 'utf8')); } catch (e) { return ''; }
    // dòng «Unable to fetch the Request.cf object …» là do bộ kiểm chặn wrangler đi hỏi Cloudflare — không tính
    const lines = text.split(/\r?\n/).filter((l) => /Build failed|✘ \[ERROR\]|\[ERROR\]/.test(l) && !/Request\.cf|cf object/i.test(l));
    return lines.length ? lines.slice(0, 6).map((l) => l.trim().slice(0, 220)).join(' ‖ ') : '';
  };
  const portMark = () => new RegExp('dev --port ' + port + '(?!\\d)'); // «dấu» của cây máy chủ thử này: cổng riêng không ai trùng
  const t0 = Date.now();
  let child = null, port = 0, logPath = '', logFd = null, origin = '', up = false, lastErr = '', why = '', tries = 0, fatal = false;
  while (!up) {
    tries++;
    port = await freePort();
    logPath = path.join(tmpRoot, tries === 1 ? 'dev-server.log' : `dev-server-lan-${tries}.log`);
    logFd = fs.openSync(logPath, 'a');
    const childBorn = Date.now();
    child = spawn(process.execPath, [wranglerBin, 'dev', '--port', String(port), '--ip', '127.0.0.1', '--inspector-port', '0'], { cwd: DEV_DIR, env, stdio: ['ignore', logFd, logFd], windowsHide: true });
    child._hqBorn = childBorn;
    origin = `http://127.0.0.1:${port}`;
    const limit = tries === 1 ? Math.min(45000, bootMs) : bootMs; // lần đầu chỉ chờ 45 s rồi đổi cổng thử lại
    const tA = Date.now();
    lastErr = ''; why = ''; fatal = false;
    while (!up) {
      if (child.exitCode !== null || child.signalCode !== null) { const be = bootErrors(); why = `máy chủ dev thoát sớm (exit ${child.exitCode ?? child.signalCode})${be ? ' — ' + be : ''}`; fatal = true; break; }
      const be = bootErrors();
      if (be) { why = 'wrangler báo lỗi khi dựng máy chủ (build worker thất bại?): ' + be; fatal = true; break; }
      try {
        const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 2500);
        const r = await fetch(origin + '/api/auth/config', { signal: ac.signal }); clearTimeout(t);
        if (r.status === 200) { const j = await r.json().catch(() => null); if (j && j.ok === true) up = true; }
      } catch (e) { lastErr = String((e && e.message) || e); }
      if (up) break;
      if (Date.now() - tA > limit) { why = `máy chủ dev không sẵn sàng sau ${limit} ms (${lastErr || 'không nối được, không có thông điệp lỗi'})`; break; }
      await sleep(400);
    }
    if (up || fatal || tries >= 2) break;
    await killTree(child, portMark()); try { fs.closeSync(logFd); } catch (e) { /* đã đóng */ } logFd = null;
    await sleep(1500);
  }
  if (!up) {
    if (child && child.exitCode === null && child.signalCode === null) await killTree(child, portMark());
    if (logFd != null) { try { fs.closeSync(logFd); } catch (e) { /* đã đóng */ } }
    const msg = `${why} (đã thử ${tries} lần) — đuôi log: ${tail(logPath)}`;
    rmrf(tmpRoot); throw new InfraError(msg);
  }
  // PID + THỜI ĐIỂM SINH của cây máy chủ thử chụp được ngay sau khi máy chủ lên (launcher → cli → workerd).
  // Lúc dọn, một PID chỉ được coi là của mình khi thời điểm sinh vẫn đúng như đã ghi (Windows dùng lại PID).
  const mine = new Map();
  {
    const bootSnap = parseSnap(await procSnapshot());
    const rootInfo = bootSnap.find((p) => p.pid === child.pid && p.created >= t0);
    if (rootInfo) {
      const tree = [rootInfo];
      for (let i = 0; i < tree.length; i++) for (const p of bootSnap) if (p.ppid === tree[i].pid && p.created >= rootInfo.created) tree.push(p);
      for (const p of tree) mine.set(p.pid, p.created);
    }
  }
  const api = {
    port, origin, wsBase: `ws://127.0.0.1:${port}`, tmpRoot, bootMs: Date.now() - t0, child, wranglerVersion, wranglerOf, ucFile, ucText, tries,
    /** tiến trình máy chủ dev còn sống không */
    alive: () => child.exitCode === null && child.signalCode === null,
    /** wrangler có tự đi hỏi registry npm không (file bộ đệm cập nhật phải còn nguyên) */
    updateCheckUntouched: () => { try { return fs.readFileSync(ucFile, 'utf8') === ucText; } catch (e) { return false; } },
    log: (n = 3000) => tail(logPath, n),
    /** vì sao máy chủ thử đã chết (chỉ có nghĩa khi nó đã chết; đọc được cả khi còn sống): { code, runtimeCrash, toolBug, reason, workerErrs, around, debug }.
     *  runtimeCrash = log có dấu hiệu TIẾN TRÌNH RUNTIME của worker chết (fatal / runtime has exited / out of memory) → MÁY CHỦ CỦA GAME SỤP;
     *  toolBug = chính wrangler dev gặp lỗi nội bộ (uncaught exception, mất kết nối proxy, «create an issue») → lỗi CÔNG CỤ;
     *  reason = các lỗi ProxyWorker wrangler đã in («Network connection lost.» ×n) — rỗng khi wrangler không in. */
    death() {
      // lý do thật chỉ có ở mức log debug: wrangler in từng lỗi ProxyWorker trước khối «X [ERROR]» rỗng
      // («uncaught exception; source = Uncaught (in promise); stack = Error: Network connection lost.») — đọc cả file
      // (không chỉ đuôi file) vì sau lỗi là một khối «Error contextual data» rất dài
      let full = '';
      try { full = stripAnsi(fs.readFileSync(logPath, 'utf8')); } catch (e) { /* chưa đọc được */ }
      const reasons = {};
      for (const m of full.matchAll(/stack = (Error: [^\r\n]{1,120})/g)) { const k = m[1].trim(); reasons[k] = (reasons[k] || 0) + 1; }
      const reason = Object.entries(reasons).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m, n]) => `«${m}» ×${n}`).join('; ');
      const proxyWorkerBug = /Error inside ProxyWorker/.test(full);
      const text = stripAnsi(tail(logPath, 120000));
      const runtimeCrash = /Fatal uncaught|runtime process has exited|out of memory|SIGSEGV|SIGABRT|\]: fatal:/i.test(text);
      const toolBug = /create an issue|Uncaught exception|PERSISTENT EXTERNAL ERROR|Network connection lost|ProxyController\w*\.emit/i.test(text) || proxyWorkerBug || !!reason;
      const lines = text.split(/\r?\n/);
      const i = lines.findIndex((l) => /\[ERROR\]|✘|Fatal/i.test(l));
      let debug = '';
      try { // vài dòng cuối của log gỡ lỗi riêng của wrangler (nơi nó ghi lý do thật)
        const dir = path.join(envTmp, 'wrangler-logs');
        const fl = fs.readdirSync(dir).map((n) => ({ n, t: fs.statSync(path.join(dir, n)).mtimeMs })).sort((a, b) => b.t - a.t);
        if (fl.length) debug = stripAnsi(tail(path.join(dir, fl[0].n), 3000)).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^[{}]|^"?(method|id|result|params)/.test(l)).slice(-5).join(' | ');
      } catch (e) { /* không có log gỡ lỗi */ }
      const workerErrs = lines.filter((l) => /Uncaught|\b500\b|exception|Error:/.test(l)).slice(-4).map((l) => l.trim().slice(0, 160)); // lỗi trong lúc worker xử lý request (nếu có)
      return { code: child.exitCode ?? child.signalCode, runtimeCrash, toolBug, reason, workerErrs, around: (i < 0 ? lines.slice(-3).join(' | ') : lines.slice(Math.max(0, i - 10), i + 4).join(' | ')).slice(0, 1800), debug: debug.slice(0, 600) };
    },
    /** thông tin (pid, thời điểm sinh, dòng lệnh) của một tiến trình CHẮC CHẮN thuộc máy chủ thử này, hoặc null.
     *  snapArg = ảnh chụp tiến trình đã có sẵn (không có thì tự chụp). Chỉ nhận khi:
     *    (a) PID nằm trong cây đã chụp lúc máy chủ lên và thời điểm sinh KHÔNG đổi; hoặc
     *    (b) tiến trình mọc SAU khi máy chủ lên (wrangler dựng lại workerd), là wrangler/workerd, CHA nằm trong cây ấy và sinh sau cha. */
    ownedInfo(pid, snapArg) {
      const info = (snapArg || parseSnap('')).find((p) => p.pid === pid);
      if (!info || info.created < t0) return null;
      const known = mine.get(pid);
      if (known !== undefined) return info.created === known ? info : null;
      const parent = mine.get(info.ppid);
      return parent !== undefined && info.created >= parent && WRANGLERISH.test(info.cmd) ? info : null;
    },
    async owned(pid) { return !!api.ownedInfo(pid, parseSnap(await procSnapshot())); },
    async stop() {
      if (api._stopped) return; api._stopped = true; cleaning = true; liveServers.delete(api);
      await killTree(child, portMark());
      await sleep(500);
      // còn sót gì không (vd. wrangler đã chết từ trước để lại workerd mồ côi): PID trong cây lúc lên + PID còn NGHE ở cổng riêng
      const snap = parseSnap(await procSnapshot());
      const left = [];
      for (const pid of new Set([...mine.keys(), ...(await pidsOnPort(port))])) {
        if (pid === 0) continue;
        const info = api.ownedInfo(pid, snap);
        if (info) left.push(info);
      }
      if (left.length) await killVerified(left); // chỉ giết khi PID + thời điểm sinh vẫn khớp
      await waitPortFreed(port);
      try { fs.closeSync(logFd); } catch (e) { /* đã đóng */ }
      await sleep(300); // nhịp cho Windows nhả file sqlite
      api.tempRemoved = rmrf(tmpRoot);
    },
  };
  liveServers.add(api);
  return api;
}

// ---------------------------------------------------------------------------
// CLIENT WEBSOCKET
// ---------------------------------------------------------------------------
/** bắt tay WS mức thấp: { ok:true, ws } | { ok:false, how:'http', status, body, retryAfter } | { how:'error'|'timeout'|'closed', message } */
export function handshake(url, { headers = {}, origin = null, ms = 10000 } = {}) {
  return new Promise((resolve) => {
    let ws, settled = false;
    const done = (r) => { if (settled) return; settled = true; resolve(r); };
    try { ws = new WebSocketLib(url, { headers: { ...(origin ? { Origin: origin } : {}), ...headers }, handshakeTimeout: ms }); }
    catch (e) { return done({ ok: false, how: 'error', message: String((e && e.message) || e) }); }
    ws.on('open', () => done({ ok: true, ws }));
    // máy chủ trả HTTP thường (không nâng cấp): đọc hết phần thân rồi KHÉP ĐẦU TIÊNG (FIN) — không hủy đột ngột (RST):
    // hàng nghìn RST giập vào proxy của wrangler dev làm chính công cụ này sập («Network connection lost»), không phải lỗi game
    ws.on('unexpected-response', (req, res) => {
      let b = '', finDone = false;
      const t0 = Date.now();
      res.on('data', (c) => { b += c; });
      const fin = () => {
        if (finDone) return; finDone = true;
        done({ ok: false, how: 'http', status: res.statusCode, body: b.slice(0, 200), retryAfter: res.headers['retry-after'] || null, ms: Date.now() - t0 });
        const sock = req.socket;
        const shut = () => { try { ws.terminate(); } catch (e) { /* bỏ */ } };
        if (!sock || sock.destroyed) return shut();
        sock.on('error', () => { /* máy chủ khép đột ngột sau khi đã trả lời — kết cục đã ghi nhận */ });
        sock.setTimeout(2000, () => { try { sock.destroy(); } catch (e) { /* bỏ */ } shut(); }); // máy chủ không khép trong 2 giây → mới hủy
        sock.once('close', shut);
        try { sock.end(); } catch (e) { shut(); }
      };
      res.on('end', fin); res.on('error', fin); res.on('aborted', fin);
      setTimeout(fin, 1500);
    });
    ws.on('error', (e) => { if (!settled) done({ ok: false, how: /timed? ?out/i.test(String(e && e.message)) ? 'timeout' : 'error', message: String((e && e.message) || e) }); });
    ws.on('close', () => { if (!settled) done({ ok: false, how: 'closed', message: 'đóng trước khi mở xong' }); });
  });
}

/**
 * Máy khách có hộp thư. «Đã đóng» (open = false, closed, closePromise) tính từ lúc NHẬN KHUNG ĐÓNG của máy chủ
 * (readyState CLOSING — sự kiện 'conclude' của bộ nhận của ws), KHÔNG chờ sự kiện 'close' của ws: ở wrangler dev
 * cục bộ, sau khi máy chủ đóng socket rảnh, khung đóng tới ngay nhưng TCP không khép sớm nên 'close' của ws chỉ
 * phát sau ~30 giây (ws đợi closeTimeout) — đợi 'close' sẽ đo «còn mở» oan.
 * closed = { code, reason, via: 'frame'|'tcp', at }; closePromise resolve ngay lúc đó.
 */
export class Client {
  constructor(ws, tag = '') {
    this.ws = ws; this.tag = tag; this.inbox = []; this.closed = null; this.q = 0; this.waiters = new Map(); this.open = true; this.frames = 0; this.openedAt = Date.now();
    this.closePromise = new Promise((r) => { this._resolveClose = r; });
    ws.on('message', (d) => {
      let m; try { m = JSON.parse(String(d)); } catch (e) { return; }
      this.frames++;
      const w = this.waiters.get(m.q);
      if (w) { this.waiters.delete(m.q); clearTimeout(w.t); w.res(m); return; }
      this.inbox.push(m);
      if (this._onMessage) for (const fn of [...this._onMessage]) fn(); // mỗi watcher tự gỡ khi khớp / hết giờ
    });
    // khung đóng nhận được từ máy chủ (hoặc phía kia): ws chuyển readyState → CLOSING ngay trong lúc này
    const receiver = ws._receiver;
    if (receiver && typeof receiver.on === 'function') receiver.on('conclude', (code, reason) => this._closing(Number(code), String(reason || ''), 'frame'));
    ws.on('close', (code, reason) => this._closing(Number(code), String(reason || ''), 'tcp'));
    ws.on('error', () => { /* lỗi luôn kèm đóng */ });
  }
  _closing(code, reason, via) {
    if (!this.open) return;
    this.open = false; this.closed = { code, reason, via, at: Date.now() }; this.closedAt = this.closed.at; this.closedVia = via;
    // máy chủ đóng trước (khung đóng): thư viện ws đã gửi khung đóng đáp lại, nhưng ở wrangler dev cục bộ proxy của công cụ
    // này không khép TCP sớm → phía khách tự khép đầu của mình (FIN) sau một nhịp để không đè hàng trăm socket nửa mở lên proxy
    if (via === 'frame') {
      const sock = this.ws._socket;
      if (sock && !sock.destroyed) setTimeout(() => { try { if (!sock.destroyed && this.ws.readyState !== 3) { sock.on('error', () => { /* phía kia khép đột ngột sau khung đóng — đã tính là đóng */ }); sock.end(); } } catch (e) { /* bỏ */ } }, 300);
    }
    for (const [, w] of this.waiters) { clearTimeout(w.t); w.res({ t: 'ec_res', ok: false, err: 'offline' }); }
    this.waiters.clear(); this._resolveClose(this.closed);
    if (this._onMessage) for (const fn of [...this._onMessage]) fn();
  }
  _watch(fn) { (this._onMessage = this._onMessage || []).push(fn); }
  _unwatch(fn) { if (this._onMessage) this._onMessage = this._onMessage.filter((x) => x !== fn); }
  send(o) { try { this.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); this.sent = true; return true; } catch (e) { return false; } }
  /** rời game đàng hoàng: gửi khung đóng rồi để hai bên khép kết nối (FIN) — không hủy đột ngột (RST) */
  leave() { if (this.open && this.ws.readyState === 1) { try { this.ws.close(1000); return true; } catch (e) { return false; } } return false; }
  /** chờ gói đầu khớp pred (các gói khác giữ nguyên trong hộp thư); null = hết giờ hoặc đã đóng mà không có */
  next(pred, ms = 5000) {
    const i = this.inbox.findIndex(pred);
    if (i >= 0) return Promise.resolve(this.inbox.splice(i, 1)[0]);
    return new Promise((res) => {
      const fin = (v) => { clearTimeout(t); this._unwatch(fn); res(v); };
      const fn = () => { const k = this.inbox.findIndex(pred); if (k >= 0) fin(this.inbox.splice(k, 1)[0]); else if (!this.open) fin(null); };
      const t = setTimeout(() => fin(null), ms);
      this._watch(fn);
      if (!this.open) fn();
    });
  }
  /** hỏi–đáp theo mã q (ec / job / est): { ok:false, err:'timeout'|'offline' } nếu không có câu trả lời */
  ask(o, ms = 8000) {
    if (!this.open) return Promise.resolve({ t: 'ec_res', ok: false, err: 'offline' });
    const q = ++this.q;
    return new Promise((res) => {
      const t = setTimeout(() => { if (this.waiters.has(q)) { this.waiters.delete(q); res({ t: 'ec_res', ok: false, err: 'timeout' }); } }, ms);
      this.waiters.set(q, { res, t });
      this.send({ ...o, q });
    });
  }
  ec(op, a = {}, ms = 8000) { return this.ask({ t: 'ec', op, a }, ms); }
  close() { try { this.ws.close(1000); } catch (e) { /* đã đóng */ } }
  terminate() { try { this.ws.terminate(); } catch (e) { /* đã đóng */ } }
}

/** mở socket tới /ws/quan?room=N (CHƯA gửi hello). ip = giá trị CF-Connecting-IP đính vào lúc bắt tay. */
export async function openSocket(server, { room = 0, ip = null, origin = null, headers = {}, ms = 10000, tag = '' } = {}) {
  const r = await handshake(`${server.wsBase}/ws/quan?room=${room}`, { headers: { ...(ip ? { 'CF-Connecting-IP': ip } : {}), ...headers }, origin, ms });
  if (!r.ok) return r;
  const c = new Client(r.ws, tag); c.room = room; c.ip = ip;
  return { ok: true, c };
}

/** một địa chỉ IPv4 ngẫu nhiên (dùng để đính kèm X-Forwarded-For / X-Real-IP giả — máy chủ phải KHÔNG tin) */
export const randIpv4 = () => `${10 + Math.floor(Math.random() * 180)}.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}.${1 + Math.floor(Math.random() * 254)}`;

export const rpid = () => 't-' + crypto.randomUUID().slice(0, 20); // /^[a-z0-9-]{8,40}$/i

/** gói hello đúng các trường client cũ gửi (src/game/net.js › connect › sock.onopen) */
export function helloPacket({ name, robe = '水', acc = '', cos = '', look = 'hero_m', title = '', pid, tok, x, y }) {
  const m = { t: 'hello', name, robe, acc, cos, look, title, pid, x, y };
  if (tok) m.tok = tok;
  return m;
}

/**
 * Kết nối + chào như client cũ. Trả:
 *   { ok:true, c, welcome }                                   — vào được phòng
 *   { ok:false, how:'http', status, message }                 — bắt tay bị từ chối ở mức HTTP
 *   { ok:false, how:'full'|'err'|'closed'|'timeout', c, got }  — socket mở nhưng không nhận welcome
 */
export async function joinRoom(server, { room = 0, ip = null, origin = null, name = 'Khách', tok, ms = 6000, pid = rpid(), x, y, tag, headers = {} } = {}) {
  const o = await openSocket(server, { room, ip, origin, tag, headers });
  if (!o.ok) return { ok: false, how: o.how, status: o.status, message: o.message };
  const c = o.c;
  c.send(helloPacket({ name, pid, tok, x, y }));
  const w = await c.next((m) => m.t === 'welcome' || m.t === 'full' || m.t === 'err', ms);
  if (w && w.t === 'welcome') return { ok: true, c, welcome: w };
  const closed = await Promise.race([c.closePromise, sleep(1500).then(() => null)]);
  return { ok: false, c, got: w, closed, how: w ? w.t : (c.closed ? 'closed' : 'timeout') };
}

// ---------------------------------------------------------------------------
// TÀI KHOẢN THỬ — OTP dev (AUTH_DEV=1 của máy dev trả mã thẳng trong phản hồi; không gọi dịch vụ thật)
// ---------------------------------------------------------------------------
export async function httpJson(url, { method = 'GET', body, headers = {}, ip = null, ms = 15000 } = {}) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(ip ? { 'CF-Connecting-IP': ip } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined, signal: ac.signal });
    let j = null; try { j = await r.json(); } catch (e) { /* không phải JSON */ }
    return { status: r.status, j, headers: r.headers };
  } catch (e) { return { status: 0, j: null, headers: null, err: String((e && e.message) || e) }; } finally { clearTimeout(t); }
}
/** đăng nhập không mật khẩu (email + mã dev) → { cookie, uid, name, email, ip } */
export async function loginAccount(server, { email, name, ip = null }) {
  const s = await httpJson(`${server.origin}/api/auth/otp/send`, { method: 'POST', body: { kind: 'email', key: email }, ip });
  if (!s.j || !s.j.ok) throw new Error('gửi mã OTP lỗi: ' + JSON.stringify(s.j).slice(0, 200));
  const v = await httpJson(`${server.origin}/api/auth/otp/verify`, { method: 'POST', body: { kind: 'email', key: email, code: s.j.dev, name }, ip });
  if (!v.j || !v.j.ok) throw new Error('xác minh OTP lỗi: ' + JSON.stringify(v.j).slice(0, 200));
  const cookie = (v.headers.get('set-cookie') || '').split(';')[0];
  return { cookie, uid: v.j.me.uid, name, email, ip };
}
/** vé WS một lần (dùng một lần, hạn 60 s) — xin ngay trước khi nối */
export async function wsToken(server, acc) {
  const t = await httpJson(`${server.origin}/api/auth/ws-token`, { headers: { Cookie: acc.cookie }, ip: acc.ip });
  if (!t.j || !t.j.ok) throw new Error('xin vé WS lỗi: ' + JSON.stringify(t.t || t.j).slice(0, 200));
  return t.j.tok;
}
/** tài khoản đã đăng nhập + một socket trong phòng; trả { acc, c, welcome } */
export async function joinAccount(server, acc, room, tag) {
  const tok = await wsToken(server, acc);
  const r = await joinRoom(server, { room, ip: acc.ip, name: acc.name, tok, tag });
  if (!r.ok) throw new Error(`kết nối phòng ${room} với tài khoản ${acc.name} lỗi: ${r.how} ${JSON.stringify(r.got || r).slice(0, 200)}`);
  return { acc, c: r.c, welcome: r.welcome };
}
export const tag36 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** độ trễ của CÔNG CỤ DEV quanh một thời điểm: phần trăm 90 thời gian trả lời của các lần thăm dò API (yêu cầu thường, không đi qua giới hạn
 *  của máy chủ) trong cửa sổ [at − before, at + after]; 0 nếu chưa có đủ 3 lần. Máy chủ thử chạy sau wrangler dev: khi chính công cụ chậm
 *  (CPU bão hoà, mở/đóng hàng nghìn WebSocket) thì mọi kết nối mới đều chậm — không phải lỗi của game. */
export function toolLag(probes, at, { before = 3000, after = 20000 } = {}) {
  const ms = probes.filter((p) => p.at >= at - before && p.at <= at + after && p.ok).map((p) => p.ms).sort((a, b) => a - b);
  return ms.length >= 3 ? ms[Math.floor(0.9 * (ms.length - 1))] : 0;
}
/** lần thử thất bại của người chơi do MÁY CHỦ từ chối rõ ràng (HTTP, gói full/err, đóng bằng mã 40xx) — khác với lỗi mạng / treo / đóng 1006 */
export const refusedByServer = (fails) => (fails || []).some((f) => /^(http|full|err)(:|$)/.test(f) || /:40\d\d$/.test(f));
export const kindsOf = (fails) => { const k = {}; for (const f of fails || []) { const t = String(f).split(':').slice(0, 2).join(':'); k[t] = (k[t] || 0) + 1; } return k; };

/** một nhóm người rời game ĐÀNG HOÀNG, từ từ (mỗi đợt `per` kết nối, cách nhau `gapMs`): đóng hàng nghìn socket cùng lúc
 *  bằng RST làm proxy của wrangler dev sập — cái cần đo là máy chủ của game sau khi kẻ tấn công rút lui, không phải
 *  độ bền của công cụ dev */
export async function leaveAll(list, { per = 40, gapMs = 250 } = {}) {
  for (let i = 0; i < list.length; i += per) {
    for (const c of list.slice(i, i + per)) { try { c.leave(); } catch (e) { /* bỏ */ } }
    if (i + per < list.length) await sleep(gapMs);
  }
}

/** chờ máy chủ thử trả lời API bình thường (200 + ok:true) — sau bão bắt tay hoặc đóng hàng loạt socket, công cụ dev có thể
 *  giậm chân vài chục giây. Trả { ok, ms, status, alive }: alive = false nếu tiến trình máy chủ thử đã chết. */
export async function waitApiOk(server, { ip = null, ms = 90000, every = 1000 } = {}) {
  const t0 = Date.now(); let last = { status: 0 };
  for (;;) {
    if (!server.alive()) return { ok: false, ms: Date.now() - t0, status: last.status, alive: false };
    last = await httpJson(server.origin + '/api/auth/config', { ip, ms: 10000 });
    if (last.status === 200 && last.j && last.j.ok === true) return { ok: true, ms: Date.now() - t0, status: 200, alive: server.alive() };
    if (Date.now() - t0 > ms) return { ok: false, ms: Date.now() - t0, status: last.status, alive: server.alive() };
    await sleep(every);
  }
}

/**
 * Kết nối theo đúng logic CLIENT CŨ (src/game/net.js): bắt đầu ở phòng `from`; máy chủ báo «full» /
 * đóng 4001 → sang phòng kế (net.js › onclose); lỗi khác → thử lại CÙNG phòng sau 1,5 s · 3 s · 6 s …
 * (net.js › scheduleRetry). Trả { ok, c, welcome, room, hops, ms, fails } — ok=false nếu hết phòng/lượt thử.
 */
export async function oldClientConnect(server, { ip = null, origin = null, name = 'Khách', from = 0, maxHops = 25, maxRetry = 3, ms = 6000, tok, abort = null } = {}) {
  // abort = hàm trả true khi phải dừng ngay (vd. máy chủ thử đã chết) — không thử lại nữa, trả về kết quả hiện có
  const t0 = Date.now(); let retry = 0, room = from, hops = 0, last = null; const fails = [];
  while (hops < maxHops && retry <= maxRetry && !(abort && abort())) {
    const j = await joinRoom(server, { room, ip, origin, name, ms, tok });
    if (j.ok) return { ok: true, c: j.c, welcome: j.welcome, room, hops, ms: Date.now() - t0, retries: retry, fails };
    if (j.c) j.c.leave(); // rời đàng hoàng (khung đóng, không RST) — socket nào còn treo sẽ được dọn cuối script
    last = j; fails.push(j.how + (j.status ? ':' + j.status : '') + (j.closed ? ':' + j.closed.code : ''));
    if (j.how === 'full' || (j.closed && j.closed.code === 4001)) { room++; hops++; continue; }
    retry++; await sleep(Math.min(30000, 1500 * 2 ** (retry - 1)));
  }  return { ok: false, how: last ? last.how : 'none', status: last ? last.status : undefined, hops, retries: retry, ms: Date.now() - t0, fails };
}

// ---------------------------------------------------------------------------
// TEST HIỆN CÓ của cây đang kiểm + BẢN NỀN (commit chụp cây chính trước khi sửa)
// ---------------------------------------------------------------------------
export const BASELINE_COMMIT = 'ca6db5d'; // «chụp cây chính 2026-12-12 — bản nền cho ios-game-led»

function git(args) {
  try { return spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, timeout: 20000 }); }
  catch (e) { return { status: -1, stdout: '', stderr: String(e && e.message) }; }
}
let _gitOk;
/** cây đang kiểm có phải làm việc git và còn commit nền không */
export function baselineAvailable() {
  if (_gitOk === undefined) { const r = git(['rev-parse', '--verify', '--quiet', BASELINE_COMMIT + '^{commit}']); _gitOk = r.status === 0; }
  return _gitOk;
}
/** file ở cây đang kiểm còn đúng như ở commit nền không: 'same' | 'changed' | 'unknown' (không có git/commit nền) */
export function baselineStatus(rel) {
  if (!baselineAvailable()) return 'unknown';
  const r = git(['diff', '--quiet', BASELINE_COMMIT, '--', rel]);
  if (r.status === 0) return 'same';
  if (r.status === 1) return 'changed';
  return 'unknown';
}
/** nội dung file tại commit nền (đổi CRLF → LF), null nếu không có */
export function baselineSource(rel) {
  if (!baselineAvailable()) return null;
  const r = git(['show', `${BASELINE_COMMIT}:${rel}`]);
  return r.status === 0 ? String(r.stdout).replace(/\r\n/g, '\n') : null;
}
/** file có TỒN TẠI ở commit nền không (git cat-file -e) — false khi cây không có git/commit nền. File KHÔNG có ở
 *  nền là test MỚI của gói: baselineStatus() vẫn trả 'changed' cho nó (diff nền khác rỗng) nên c-09/c-10 phải hỏi
 *  baselineHas() TRƯỚC khi đòi «bản gốc» — nếu false thì chỉ chạy test trên mã đã sửa, không so bản gốc. */
export function baselineHas(rel) {
  if (!baselineAvailable()) return false;
  return git(['cat-file', '-e', `${BASELINE_COMMIT}:${rel}`]).status === 0;
}
const _blTmp = [];
/** nhập một mô-đun của cây đang kiểm theo BẢN GỐC ở commit nền (hook `load` của Node — _c-baseline-hook.mjs): để so công thức
 *  cũ (mã công khai, hằng số…) với bản nền, không phụ thuộc vào việc cây đã sửa công thức đó. Các import tương đối trong
 *  file gốc vẫn trỏ vào cây đang kiểm. null nếu cây không có git/commit nền. */
export async function importBaseline(rel) {
  const src = baselineSource(rel);
  if (src == null) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-acc-c-bl-')); _blTmp.push(dir);
  const file = path.join(dir, path.basename(rel));
  fs.writeFileSync(file, src);
  const mapFile = path.join(dir, 'map.json');
  fs.writeFileSync(mapFile, JSON.stringify({ [pathToFileURL(path.join(ROOT, rel)).href]: file }));
  process.env.HQ_BASELINE_MAP = mapFile; // luồng hook đọc biến này lúc nạp lần đầu → phải đặt TRƯỚC khi đăng ký
  register(pathToFileURL(path.join(LIB_DIR, '_c-baseline-hook.mjs')).href);
  return import(pathToFileURL(path.join(ROOT, rel)).href);
}
process.on('exit', () => { for (const d of _blTmp) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* bỏ */ } } });

/** các file test mà MỘT NỘI DUNG package.json chạy trong các script npm «test…»: Map file → { loader, scripts } */
export function testIndexOf(pkgText) {
  const idx = new Map();
  let p = null;
  try { p = JSON.parse(pkgText); } catch (e) { /* không đọc được */ }
  for (const [k, v] of Object.entries((p && p.scripts) || {})) {
    if (!/^test($|:)/.test(k)) continue;
    for (const m of String(v).matchAll(/node\s+(?:--import\s+(\S+)\s+)?(scripts\/[\w./-]+\.mjs)/g)) {
      const f = m[2];
      if (!idx.has(f)) idx.set(f, { loader: m[1] || null, scripts: [] });
      idx.get(f).scripts.push(k);
    }
  }
  return idx;
}
/** chỉ mục test của package.json CÂY ĐANG KIỂM */
export function npmTestIndex() {
  let t = '';
  try { t = fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'); } catch (e) { /* không có */ }
  return testIndexOf(t);
}
/** chỉ mục test của BẢN GỐC package.json (commit nền); null nếu cây đang kiểm không có git/commit nền */
export function baselineTestIndex() {
  const src = baselineSource('package.json');
  return src == null ? null : testIndexOf(src);
}
/** mô-đun phần mạng + tiền của máy chủ: test nào nạp chúng là test của phần này */
export const NET_MONEY_RE = /worker\/index\.js|worker\/quan-room\.js|worker\/economy|worker\/accounts\.js|worker\/auth\.js|worker\/llm\.js|src\/game\/econ-core\.js|src\/game\/transfer\.js|src\/game\/net\.js|src\/game\/protocol\.js|src\/game\/inventory\.js|src\/game\/market\.js|src\/game\/divination\.js/;
export const ALWAYS_OFFLINE = ['scripts/test-game-transfer.mjs', 'scripts/test-money-recovery.mjs', 'scripts/test-game-recovery-account.mjs', 'scripts/test-save-conflict.mjs', 'scripts/test-game-auth.mjs'];
const SERVER_FALLBACK = ['scripts/test-quan-auth.mjs', 'scripts/test-game-transfer-server.mjs', 'scripts/test-quan-mmo.mjs', 'scripts/test-econ-accounts.mjs'];

/** test hiện có CẦN MÁY CHỦ: hợp của (mọi file test của script npm test:game:server ở package.json CÂY ĐANG KIỂM) và
 *  (các file đó ở BẢN GỐC package.json) — test bị gỡ khỏi script vẫn nằm trong phạm vi để bộ kiểm bắt được. Không có
 *  gì thì dùng danh sách mặc định. */
export function serverTestFiles(idx = npmTestIndex(), base = baselineTestIndex()) {
  const of = (m) => [...m].filter(([, v]) => v.scripts.includes('test:game:server')).map(([f]) => f);
  const files = new Set(of(idx));
  if (base) for (const f of of(base)) files.add(f);
  return files.size ? [...files].sort() : SERVER_FALLBACK.filter((f) => idx.has(f) || fs.existsSync(path.join(ROOT, f)));
}
/** test hiện có CHẠY NGOẠI TUYẾN của phần mạng + tiền: mọi test của test:hardening và test:mmo, mọi test nạp mô-đun
 *  mạng/tiền, cùng các test tiền/tài khoản/bản lưu cố định — trừ test cần máy chủ; cộng thêm các test loại đó có ở
 *  BẢN GỐC package.json mà package.json hiện thời không còn chạy. */
export function offlineTestFiles(idx = npmTestIndex(), serverFiles = serverTestFiles(idx), base = baselineTestIndex()) {
  const out = [];
  for (const [f, v] of [...idx].sort()) {
    if (serverFiles.includes(f)) continue;
    const hard = v.scripts.includes('test:hardening') || v.scripts.includes('test:mmo');
    let refs = false;
    try { refs = NET_MONEY_RE.test(fs.readFileSync(path.join(ROOT, f), 'utf8')); } catch (e) { refs = false; }
    if (hard || refs || ALWAYS_OFFLINE.includes(f)) out.push(f);
  }
  for (const f of ALWAYS_OFFLINE) if (!out.includes(f) && fs.existsSync(path.join(ROOT, f)) && !serverFiles.includes(f)) out.push(f); // có file nhưng package.json không chạy
  if (base) for (const [f, v] of base) {
    if (out.includes(f) || serverFiles.includes(f)) continue;
    const src = baselineSource(f);
    if (src == null) continue; // không có ở commit nền
    if (v.scripts.includes('test:hardening') || v.scripts.includes('test:mmo') || ALWAYS_OFFLINE.includes(f) || NET_MONEY_RE.test(src)) out.push(f);
  }
  return out.sort();
}

/**
 * Chạy một file test của CÂY ĐANG KIỂM như thể gõ `node [--import loader] <file> <args…>` với cwd = cây.
 * original = true: nội dung file được THAY bằng BẢN GỐC ở commit nền (hook `load` của Node — _c-baseline-*.mjs),
 * còn đường dẫn, import tương đối, helper, node_modules vẫn của cây đang kiểm → test gốc chạy trên mã đã sửa.
 * Trả { code, ms, out, timeout }.
 */
export function runTest(rel, { args = [], env = {}, timeoutMs = 240000, loader = null, original = false, tmpDir = null } = {}) {
  const fileAbs = path.join(ROOT, rel);
  let nodeArgs;
  let env2 = env;
  if (original) {
    const src = baselineSource(rel);
    if (src == null) return Promise.resolve({ code: -2, ms: 0, out: 'không lấy được bản gốc của ' + rel, timeout: false });
    const srcFile = path.join(tmpDir || os.tmpdir(), 'hq-acc-c-goc-' + path.basename(rel));
    const mapFile = path.join(tmpDir || os.tmpdir(), 'hq-acc-c-goc-map.json');
    try {
      fs.writeFileSync(srcFile, src);
      fs.writeFileSync(mapFile, JSON.stringify({ [pathToFileURL(fileAbs).href]: srcFile }));
    } catch (e) { return Promise.resolve({ code: -2, ms: 0, out: 'không ghi được bản gốc tạm: ' + e.message, timeout: false }); }
    nodeArgs = ['--import', pathToFileURL(path.join(LIB_DIR, '_c-baseline-register.mjs')).href, ...(loader ? ['--import', loader] : []), path.join(LIB_DIR, '_c-baseline-run.mjs'), pathToFileURL(fileAbs).href, ...args]; // điểm vào là ĐƯỜNG DẪN (node không nhận URL làm script chính); đích cần nạp là URL; mọi cờ --import phải đứng trước script
    env2 = { ...env, HQ_BASELINE_MAP: mapFile };
  } else {
    nodeArgs = [...(loader ? ['--import', loader] : []), fileAbs, ...args];
  }
  return noOutsideEnv().then((guard) => new Promise((res) => {
    const t0 = Date.now();
    const born = Date.now();
    const r = spawn(process.execPath, nodeArgs, { cwd: ROOT, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', ...guard, ...env2 }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let out = '', done = false;
    r.stdout.on('data', (d) => { out += d; }); r.stderr.on('data', (d) => { out += d; });
    const fin = (v) => { if (!done) { done = true; clearTimeout(t); res(v); } };
    r._hqBorn = born;
    const t = setTimeout(() => { killTree(r, markOf(nodeArgs)).then(() => fin({ code: -9, ms: Date.now() - t0, out, timeout: true })); }, timeoutMs);
    r.on('exit', (c) => fin({ code: c == null ? -1 : c, ms: Date.now() - t0, out, timeout: false }));
    r.on('error', (e) => fin({ code: -1, ms: Date.now() - t0, out: out + e.message, timeout: false }));
  }));
}

/** chạy `node <file tuyệt đối> <args…>` với cwd = cây đang kiểm (tiến trình con không gọi được mạng ngoài localhost); trả { code, ms, out, timeout } */
export function runNode(file, args = [], { env = {}, timeoutMs = 200000 } = {}) {
  return noOutsideEnv().then((guard) => new Promise((res) => {
    const t0 = Date.now();
    const born = Date.now();
    const r = spawn(process.execPath, [file, ...args], { cwd: ROOT, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', ...guard, ...env }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let out = '', done = false;
    r.stdout.on('data', (d) => { out += d; }); r.stderr.on('data', (d) => { out += d; });
    const fin = (v) => { if (!done) { done = true; clearTimeout(t); res(v); } };
    r._hqBorn = born;
    const t = setTimeout(() => { killTree(r, markOf([file, ...args])).then(() => fin({ code: -9, ms: Date.now() - t0, out, timeout: true })); }, timeoutMs);
    r.on('exit', (c) => fin({ code: c == null ? -1 : c, ms: Date.now() - t0, out, timeout: false }));
    r.on('error', (e) => fin({ code: -1, ms: Date.now() - t0, out: out + e.message, timeout: false }));
  }));
}

export const stripAnsi = (s) => String(s || '').replace(/\x1b\[[0-9;]*m/g, '');
/** (BỔ SUNG 16/12/2026) dấu hiệu SỤP CÔNG CỤ trong một đoạn log wrangler dev — CÙNG BỘ DẤU HIỆU với
 *  startRealServer › api.death() › toolBug (ProxyWorker sập / Network connection lost / «create an issue» …).
 *  Trả { toolBug, hit }: hit = trích đoạn bằng chứng ngắn để in vào báo cáo. */
export function crashEvidence(text) {
  const full = stripAnsi(text);
  const reason = {};
  for (const m of full.matchAll(/stack = (Error: [^\r\n]{1,120})/g)) { const k = m[1].trim(); reason[k] = (reason[k] || 0) + 1; }
  const reasonTxt = Object.entries(reason).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([m, n]) => `«${m}» ×${n}`).join('; ');
  const m = full.match(/.{0,90}(?:Network connection lost|Error inside ProxyWorker|create an issue|Uncaught exception|PERSISTENT EXTERNAL ERROR|ProxyController\w*\.emit).{0,90}/is);
  const hit = m ? m[0].split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join(' ⏎ ').slice(0, 200) : reasonTxt.slice(0, 200);
  return { toolBug: !!(m || reasonTxt), hit };
}
/** dòng cuối có chữ của output (bỏ ANSI) + ≤ n dòng cuối để in khi lỗi */
export function summarizeOut(out, n = 12) {
  const lines = stripAnsi(out).split(/\r?\n/).map((s) => s.trimEnd()).filter((s) => s.trim());
  return { last: lines.filter(Boolean).slice(-1)[0] || '', tail: lines.slice(-n).join('\n') };
}
