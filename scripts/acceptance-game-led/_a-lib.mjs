// ============================================================================
//  16/12/2026 — BỊT 2 KHE CÒN MỞ của lượt soát vòng 2 (A-soat-lai-vòng-2.md, approved = false):
//    · Khe M34 «vật rời tập vẽ khi mới vẽ dưới 2 khung thì luật 4 không xét»: DS_G 2 → 1 (FLK bên dưới,
//      monitorSrc: DS_K0 = min(DS_G, DS_K)). Chứng minh: đột biến M34 (p2, 1 slot — m34.js phụ lục B của lượt soát)
//      trước vá a-16/a-05 thoát 0 18/0 · 15/0 dù 1 300 / 574 lần gỡ–dựng lúc đang xem; sau vá buộc thoát 1.
//    · Khe M33a «dựng lại bằng vật KHÁC hình học / vật liệu thoát phép đo»: swapGap đưa vào dsBad (flickerWatch,
//      dòng dsBad + dòng kết + fmtA/fmtEv + chú thích LUẬT 4). Chứng minh: đột biến M33a (p24, 4 slot — m33a.js
//      phụ lục B của lượt soát) trước vá a-16/a-05 thoát 0 18/0 · 15/0 (swapGap 440 / 165 chỉ in); sau vá buộc thoát 1.
//    · Mã gốc đúng không rớt oan: số đo báo nhầm trên mã gốc đã đo = 0 (4 cửa sổ dò + mọi lần chạy nền của lượt
//      soát vòng 2 + 6 lần chạy nền của người sửa, §6.1 / §5.3 của A-soat-lai-vòng-2.md).
//    Không nới tiêu chí nào khác; không đổi file nền, không đổi A-fix-ket-qua.json.
// ============================================================================
//  THƯ VIỆN CHUNG cho bộ nghiệm thu GÓI A (rò bộ nhớ trên iPhone) —
//  scripts/acceptance-game-led/a-NN-*.mjs import file này. Tự nó KHÔNG phải là một
//  kiểm tra; import không gây tác dụng phụ.
//
//  · Gốc cây đang kiểm = process.cwd(); mọi src/, public/, vite.config.js đọc từ đó
//    — KHÔNG tính từ vị trí file này, KHÔNG trỏ về cây chính. Chỉ gói bên thứ ba
//    (playwright, vite, sharp) lấy qua node_modules như require bình thường.
//  · Game chạy từ server dev của chính vite.config.js cây đang kiểm (bản dev phơi
//    window.__hq — chính các móc đo sẵn của repo dùng: tien-seq / leak-probe / tex-inventory).
//    Bộ đệm tối ưu dependency của vite đặt trong os.tmpdir() và config nạp qua«configLoader: 'runner'»→
//    không ghi gì vào node_modules của cây (node_modules thường là liên kết sang repo khác).
//    Server chỉ nghe 127.0.0.1, cổng trống đầu tiên từ 5190 trở lên (điểm xuất phát ngẫu nhiên trong 5190–5290
//    để hai script cùng khởi động không giành nhau một cổng). Cuối mỗi script, trang mà có yêu cầu ra ngoài
//    localhost bị coi là KHÔNG ĐẠT (yêu cầu đó đã bị chặn, không gửi đi).
//  · Không gọi mạng ngoài localhost ở mọi cấp: trình duyệt khởi động với mọi tên miền
//    ngoài 127.0.0.1/localhost đều không phân giải được (--host-resolver-rules), và mọi
//    yêu cầu /api, /ws, /zai… của trang bị chặn ở page.route.
//  · iPhone được giả lập đúng như các script đo sẵn của repo: Playwright devices
//    ['iPhone 13 Pro'], nằm ngang 844×390 (tien-seq.mjs:8).
//  · KHUNG HÌNH dùng để so / để xem là khung THẬT trên màn hình — khung mà vòng lặp của game tự vẽ qua
//    composer (captureScreen / captureStack / monitorSrc), không phải snapshot() của game (đường vẽ thẳng
//    bỏ hậu kỳ). Ngữ cảnh WebGL của trang được ép giữ khung đã vẽ (PRESERVE_SRC) — không ép thì canvas bị xoá
//    sau khi khung đã trình diễn, đọc ở tác vụ khác chỉ ra điểm trong suốt.
//  · Dọn mọi thứ trong dispose(): trình duyệt, server, thư mục tạm. Ảnh bằng chứng ghi ở
//    os.tmpdir()/hq-game-led-a-evidence/<tên>/<thời điểm>-<pid>/ (evidenceDir — MỖI LẦN CHẠY một thư mục riêng nên hai
//    lần chạy song song cùng tên script không ghi đè ảnh của nhau; mỗi script chỉ giữ ảnh của 3 lần chạy mới nhất).
//  · Ảnh nền / số nền / bản lưu mẫu của gói (a-03-nen, a-09-nen, a-10-nen) ghi trên MÃ CHƯA sửa ở commit nền,
//    cùng máy; mỗi script có chế độ --ghi-nen để ghi lại (a-03, a-09, a-10 từ chối ghi trên cây còn thay đổi
//    chưa commit, và khi kiểm đòi commit nền là tổ tiên của HEAD).
//  CHẠY CẢ GÓI, trong cây cần nghiệm thu (đã sửa), CHẠY TUẦN TỰ một script một lúc — các phép đo theo
//  khung hình / theo thời gian đứng yên sẽ nhiễu nếu chạy song song với phép đo nặng khác:
//    for f in scripts/acceptance-game-led/a-[01]*.mjs; do node "$f" || echo "RỚT: $f"; done
//  Mỗi script in từng dòng «ĐẠT — …» / «KHÔNG ĐẠT — …» kèm số đo, dòng cuối «KẾT QUẢ: PASS|FAIL», thoát 0
//  chỉ khi mọi điều kiện đạt.
//  Các bộ phận dùng chung của nhiều script (mỗi cái có chú thích ngay trên định nghĩa):
//    GL_HOOK_SRC        móc WebGL2: byte GPU còn sống (chia đích kết xuất / nội dung), lượt đẩy texture, số lệnh vẽ;
//    PRESERVE_SRC      ép ngữ cảnh WebGL giữ khung đã vẽ (đọc được khung thật trên màn hình);
//    captureStack / compareCaptures / judge / checkSameImage   chụp gói khung thật qua composer, so hai gói khung;
//    workload / lightWork / sameWorkConfig   «cấu hình đang chạy» đo bằng số (khung vẽ, bóng đổ, bản đồ bóng, lệnh vẽ cả
//                       màn hình, tam giác, byte GPU) và phép so «nhẹ hơn» (a-06, a-13);
//    memoryChain       chuỗi nhảy liên tiếp, đo ngay sau khi dựng xong (a-14, a-15); PEAK_SRC: máy lấy mẫu đỉnh byte GPU;
//    FLICKER_MON_SRC / flickerWatch   máy xem từng khung tìm vật nháy (a-05, a-16).
// ============================================================================
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { chromium, devices } from 'playwright';

export const ROOT = path.resolve(process.cwd()); // cây đang kiểm
export const MIN_PORT = 5190;
export const MB = 1e6;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// BÁO KẾT QUẢ: từng dòng «ĐẠT — …» / «KHÔNG ĐẠT — lý do» kèm số đo; dòng chú thích
// bắt đầu bằng «# »; DÒNG CUỐI đúng là «KẾT QUẢ: PASS» hoặc «KẾT QUẢ: FAIL».
// MÃ THOÁT: 0 = mọi điều kiện đạt; 1 = có ít nhất một dòng không đạt là KẾT LUẬN VỀ MÃ; 2 = mọi dòng không đạt đều là
// «phép đo vô hiệu» (máy bận / quá chậm, thiếu dữ liệu nền, chưa đọc được thứ cần đo — không kết luận về mã: chạy lại lúc
// máy rảnh). Dòng cuối khi thoát 2 vẫn là «KẾT QUẢ: FAIL» (chưa đạt là chưa đạt) — mã 2 chỉ để máy chạy tự thử lại.
// ---------------------------------------------------------------------------
/** dòng không đạt thuộc loại «PHÉP ĐO VÔ HIỆU» (máy bận / quá chậm, thiếu dữ liệu nền, chưa đọc được thứ cần đo) — không phải
 *  kết luận về mã: cuối lần chạy được đếm riêng và nhắc chạy lại lúc máy rảnh; nếu MỌI dòng không đạt đều thuộc loại này
 *  thì script thoát 2 (xem phần đầu) */
export const INVALID_RE = /chạy lại lúc máy rảnh|máy (đang )?(quá )?(chậm|bận)|phép đo (không hợp lệ|vô hiệu)|không (kết luận|đo) được|quá \d+ s \(treo|trong giới hạn thời gian|máy xem không nhìn khung thật/;
export function makeReporter(title) {
  let bad = 0, good = 0, invalid = 0;
  const t0 = Date.now();
  const say = (s) => console.log(s);
  say(`# ${title}`);
  say(`# cây đang kiểm: ${ROOT} · node ${process.version} · ${new Date().toISOString()}`);
  const mark = (text) => { if (INVALID_RE.test(text)) invalid++; };
  return {
    note: (text) => say(`# ${text}`),
    get failed() { return bad; },
    get passed() { return good; },
    get allInvalid() { return bad > 0 && invalid === bad; },
    /** điều kiện đúng → «ĐẠT — okText»; sai → «KHÔNG ĐẠT — lý do» (thiếu badText thì dùng okText). Trả true/false. */
    check(cond, okText, badText = okText) {
      if (cond) { good++; say(`ĐẠT — ${okText}`); return true; }
      bad++; mark(badText); say(`KHÔNG ĐẠT — ${badText}`); return false;
    },
    fail(text) { bad++; mark(text); say(`KHÔNG ĐẠT — ${text}`); },
    async finish() {
      if (!good && !bad) { bad++; say('KHÔNG ĐẠT — không đo được điều kiện nào (kiểm không chạy tới nơi)'); invalid++; }
      say(`# thời gian chạy: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      say(`# tổng: ${good} đạt, ${bad} không đạt`);
      if (bad && invalid) say(invalid === bad
        ? `# → PHÉP ĐO VÔ HIỆU: mọi dòng không đạt đều vì máy đang bận / quá chậm, thiếu dữ liệu nền, hoặc chưa đọc được thứ cần đo — KHÔNG phải kết luận về mã; chạy lại lúc máy rảnh (thiếu nền thì ghi nền trên mã chưa sửa) — script thoát với mã 2`
        : `# → trong đó ${invalid} dòng là phép đo vô hiệu (máy bận / quá chậm, thiếu nền): những dòng ấy không kết luận về mã — ${bad - invalid} dòng còn lại là kết luận về mã`);
      say(bad ? 'KẾT QUẢ: FAIL' : 'KẾT QUẢ: PASS');
      return bad ? 1 : 0;
    },
  };
}

/** đồng hồ giữ: hết giờ thì in dòng không đạt + «KẾT QUẢ: FAIL», dọn rồi thoát 1 (không treo) */
export function armWatchdog(ms, cleanup) {
  const t = setTimeout(async () => {
    globalThis.kitWatchdogFired = true;
    console.log(`KHÔNG ĐẠT — script chạy quá ${Math.round(ms / 1000)} s (treo / máy quá chậm, không đo đủ)`);
    console.log('# → PHÉP ĐO VÔ HIỆU: hết giờ trước khi đo đủ (máy đang bận / quá chậm, hoặc game treo ở chặng trước — xem các dòng KHÔNG ĐẠT phía trên) — chạy lại lúc máy rảnh');
    console.log('KẾT QUẢ: FAIL');
    try { await Promise.race([cleanup(), sleep(15000)]); } catch (e) { /* bỏ qua */ }
    process.exit(1);
  }, ms);
  return () => clearTimeout(t);
}

/**
 * bọc thân kiểm: lỗi ném ra cũng thành một dòng KHÔNG ĐẠT; mọi tài nguyên được dọn trong
 * finally; thoát 0 chỉ khi mọi điều kiện đạt (1 = có dòng không đạt về mã; 2 = mọi dòng không
 * đạt đều là phép đo vô hiệu — xem đầu file). limitMs mặc định 7 phút 30 (trần 8 phút).
 */
export async function runCheck(title, body, { limitMs = 450000 } = {}) {
  const rep = makeReporter(title);
  const R = createResources();
  const stopWatchdog = armWatchdog(limitMs, () => R.dispose());
  try { await body({ rep, R }); }
  catch (e) {
    if (!globalThis.kitWatchdogFired) {
      rep.fail(`lỗi khi chạy kiểm: ${e && e.message ? String(e.message).split('\n')[0].slice(0, 300) : e}`);
      process.stderr.write(`${(e && e.stack) || e}\n`);
    }
  } finally {
    try { const ext = R.nets.flatMap((n) => n.external); if (ext.length) rep.fail(`trong lúc đo trang có ${ext.length} yêu cầu ra ngoài localhost (đã chặn, không gửi đi): ${[...new Set(ext.map((u) => u.split('?')[0].slice(0, 90)))].slice(0, 4).join(' · ')}`); } catch (e) { /* bỏ qua */ }
    try { await R.dispose(); } catch (e) { rep.fail(`không dọn sạch tiến trình / thư mục tạm: ${e && e.message ? e.message : e}`); }
    stopWatchdog();
  }
  const code = await rep.finish();
  process.exit(code === 1 && rep.allInvalid ? 2 : code);
}

// ---------------------------------------------------------------------------
// TÀI NGUYÊN: cổng, server dev, server tĩnh, trình duyệt, thư mục tạm
// ---------------------------------------------------------------------------
/** một cổng trống trên 127.0.0.1, từ 5190 trở lên (lấy thấp nhất trước) */
export async function freePort(start = MIN_PORT + Math.floor(Math.random() * 100)) {
  for (let p = start; p < start + 2000; p++) {
    const ok = await new Promise((res) => { const s = net.createServer(); s.once('error', () => res(false)); s.listen(p, '127.0.0.1', () => s.close(() => res(true))); });
    if (ok) return p;
  }
  throw new Error('không tìm được cổng trống ≥ ' + start);
}

/** gỡ một đường dẫn: nếu là liên kết (junction/symlink) chỉ gỡ liên kết, không bao giờ đi vào đích */
function removeLinkOrFile(p) {
  let st; try { st = fs.lstatSync(p); } catch { return; }
  if (st.isSymbolicLink()) { try { fs.unlinkSync(p); } catch { try { fs.rmdirSync(p); } catch { /* đã gỡ */ } } return; }
  if (st.isDirectory()) { for (const n of fs.readdirSync(p)) removeLinkOrFile(path.join(p, n)); try { fs.rmdirSync(p); } catch { /* bận */ } return; }
  try { fs.unlinkSync(p); } catch { /* file đang bận — bỏ */ }
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.basis': 'application/octet-stream',
  '.wasm': 'application/wasm', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.map': 'application/json',
};

/** server tĩnh: tìm tệp lần lượt trong các gốc `dirs` (thư mục build trước, rồi public/ của cây) */
async function serveStatic(dirs) {
  dirs = dirs.map((d) => path.resolve(d));
  const log = [];
  const server = http.createServer((req, res) => {
    let pathname = (req.url || '/').split('?')[0].split('#')[0];
    try { pathname = decodeURIComponent(pathname); } catch { /* giữ nguyên */ }
    if (pathname === '/') pathname = '/index.html';
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
    if (pathname.includes('\0') || pathname.split('/').includes('..')) { res.writeHead(403); res.end(); return; }
    let file = null, st = null;
    for (const dir of dirs) {
      const f = path.resolve(dir, '.' + path.posix.normalize(pathname));
      if (!(f === dir || f.startsWith(dir + path.sep))) continue;
      let s2 = null; try { s2 = fs.statSync(f); } catch { s2 = null; }
      if (s2 && s2.isFile()) { file = f; st = s2; break; }
    }
    if (!file) { log.push({ path: pathname, status: 404, bytes: 0 }); res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found'); return; }
    log.push({ path: pathname, status: 200, bytes: st.size });
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'public, max-age=31536000, immutable' });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  });
  const port = await freePort();
  await new Promise((res, rej) => { server.once('error', rej); server.listen(port, '127.0.0.1', res); });
  return {
    port, base: `http://127.0.0.1:${port}`, log,
    async close() { if (server.closeAllConnections) server.closeAllConnections(); await new Promise((res) => server.close(() => res())); },
  };
}

/** tham số khởi động Chromium: GPU thật (D3D11), mọi tên miền ngoài 127.0.0.1/localhost không phân giải được,
 *  không proxy; IPHONE = iPhone 13 Pro nằm ngang 844×390 (như scripts/tien-seq.mjs) */
const BROWSER_ARGS = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost', '--no-proxy-server'];
const IPHONE = { ...devices['iPhone 13 Pro'], viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' };

export function createResources() {
  const nets = [];            // sổ net của mọi trang đã mở (newIphonePage) — để cuối cùng báo yêu cầu ra ngoài localhost
  const servers = [], browsers = [], persistents = [], temps = [];
  const R = {
    /** thư mục tạm mới trong os.tmpdir() */
    tempDir(prefix = 'hq-game-led-a-') { const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix)); temps.push(d); return d; },
    /**
     * server dev vite của CHÍNH cây đang kiểm (đọc vite.config.js ở gốc cây). Trả { base, port, close }.
     * Bộ đệm tối ưu dependency nằm trong thư mục tạm → không sửa node_modules của cây.
     */
    async devServer() {
      const vite = await import('vite');
      const port = await freePort();
      const cacheDir = R.tempDir('hq-game-led-a-vite-');
      const srv = await vite.createServer({ root: ROOT, cacheDir, configLoader: 'runner', logLevel: 'error', server: { port, host: '127.0.0.1', strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
      await srv.listen();
      const s = { kind: 'dev', port, base: `http://127.0.0.1:${port}`, vite: srv, async close() { try { await srv.close(); } catch { /* đã đóng */ } } };
      servers.push(s); return s;
    },
    /** server tĩnh phục một thư mục (bản build dựng ra thư mục tạm) ở 127.0.0.1, cổng ≥ 5190 */
    async serveStatic(...dirs) { const s0 = await serveStatic(dirs); const s = { kind: 'static', ...s0 }; servers.push(s); return s; },
    /** trình duyệt headless dùng GPU thật (D3D11) như các script đo sẵn; tên miền ngoài localhost không phân giải được */
    async browser() {
      if (!browsers[0]) browsers[0] = await chromium.launch({ headless: true, args: BROWSER_ARGS });
      return browsers[0];
    },
    /** ngữ cảnh trình duyệt BỀN (profile trên đĩa, trong thư mục tạm): có bộ đệm HTTP thật như trình duyệt thường.
     *  Đã dò trên máy này: ở ngữ cảnh incognito của browser() lần mở sau của game tải lại toàn bộ (6/212 tài nguyên
     *  lấy từ bộ đệm dù server gửi Cache-Control: immutable); ở ngữ cảnh bền 210/212 tài nguyên lấy từ bộ đệm. */
    async persistentContext() {
      const ctx = await chromium.launchPersistentContext(R.tempDir('hq-game-led-a-profile-'), { headless: true, args: BROWSER_ARGS, ...IPHONE });
      for (const p of ctx.pages()) await p.close().catch(() => { /* trang trống lúc mở */ });
      persistents.push(ctx); return ctx;
    },
    async dispose() {
      for (const b of browsers) { try { await b.close(); } catch { /* đã đóng */ } }
      for (const c of persistents) { try { await c.close(); } catch { /* đã đóng */ } }
      for (const s of servers) { try { await s.close(); } catch { /* đã đóng */ } }
      for (const d of temps) { try { removeLinkOrFile(d); } catch { /* bỏ */ } }
    },
  };
  R.nets = nets;
  return R;
}

/** thư mục để ghi ảnh bằng chứng (ảnh lệch, ảnh mẫu, số đo) của một script:
 *    os.tmpdir()/hq-game-led-a-evidence/<tên>/<thời điểm bắt đầu>-<pid>/
 *  — MỖI LẦN CHẠY một thư mục riêng: hai lần chạy song song cùng tên script (hai cây, hai phiên) không ghi đè ảnh của nhau.
 *  Trong thư mục <tên> chỉ giữ ảnh của EVIDENCE_KEEP lần chạy mới nhất — lần cũ hơn bị dọn ngay khi có lần chạy mới (không
 *  tích cũng không mất ảnh của lần vừa chạy). Cả script gọi nhiều lần thì nhận cùng một thư mục. */
const EVIDENCE_KEEP = 3, evidenceOf = new Map();
export function evidenceDir(name) {
  if (evidenceOf.has(name)) return evidenceOf.get(name);
  const base = path.join(os.tmpdir(), 'hq-game-led-a-evidence', name);
  fs.mkdirSync(base, { recursive: true });
  const t = new Date(), p2 = (n) => String(n).padStart(2, '0');
  const stamp = `${t.getFullYear()}${p2(t.getMonth() + 1)}${p2(t.getDate())}-${p2(t.getHours())}${p2(t.getMinutes())}${p2(t.getSeconds())}`;
  let d = path.join(base, `${stamp}-${process.pid}`);
  for (let n = 2; fs.existsSync(d) && n < 60; n++) d = path.join(base, `${stamp}-${process.pid}-${n}`);
  fs.mkdirSync(d, { recursive: true });
  const olds = fs.readdirSync(base).filter((x) => x !== path.basename(d)).sort();
  for (const x of olds.slice(0, Math.max(0, olds.length - (EVIDENCE_KEEP - 1)))) { try { fs.rmSync(path.join(base, x), { recursive: true, force: true }); } catch (e) { /* đang được lần chạy khác ghi */ } }
  evidenceOf.set(name, d);
  return d;
}

// ---------------------------------------------------------------------------
// MÓC WEBGL2 — đếm byte GPU THẬT còn sống (không phụ thuộc bộ cấp phát của Chrome),
// giống móc GL=1 của scripts/tien-seq.mjs, thêm texture nén (compressedTexImage2D /
// compressedTexSubImage2D — KTX2) và bộ đếm việc làm lúc khởi động (lượt đẩy texture,
// số lần link chương trình). Chạy trước mọi script của trang.
//    window.__hqAccGlSum() → { buf, tex, bufN, texN, rt }   byte đệm / texture còn sống (texture nén: byte thật các mức;
//                                                            texture thường: rộng × cao × byte/điểm, có mip × 1,33);
//                                                            rt = trong số byte texture, phần của ĐÍCH KẾT XUẤT — texture từng
//                                                            được gắn vào framebuffer (bản đồ bóng đổ, đích hậu kỳ);
//                                                            tex − rt = texture NỘI DUNG
//    window.__hqAccGlUp()  → { texN, texBytes,             lượt đẩy dữ liệu texture (texImage2D có dữ liệu mức 0, texture nén mức 0,
//                                                                                        lần đổ đầu tiên của texture bất biến) và byte
//                       texAllocN, texAllocBytes,   số đối tượng texture được CẤP PHÁT bộ nhớ GPU (mỗi đối tượng một lần) và byte
//                       links, compiles, bufPuts, bufPutBytes,
//                       draws, quads }               số lệnh vẽ kể từ lần __hqAccGlResetDraw() gần nhất, trong đó số lệnh vẽ
//                                                        ≤ 6 đỉnh không theo mẫu (tam giác cả màn hình của một bước hậu kỳ —
//                                                        hoặc một mặt phẳng nhỏ của cảnh)
//    window.__hqAccGlResetDraw() → đặt lại draws / quads về 0 (để đếm một khung vẽ)
// ---------------------------------------------------------------------------
export const GL_HOOK_SRC = `(() => {
  if (!window.WebGL2RenderingContext) return;
  const P = WebGL2RenderingContext.prototype, B = new Map(), T = new Map(), S = new WeakSet(), U = new WeakSet(), RT = new WeakSet();
  const G = (globalThis.__hqAccGl = { B, T, texUp: 0, texBytes: 0, texAlloc: 0, texAllocBytes: 0, links: 0, compiles: 0, bufPuts: 0, bufPutBytes: 0, draws: 0, quads: 0 });
  globalThis.__hqAccGlSum = () => { let b = 0, t = 0, r = 0; for (const v of B.values()) b += v; for (const [k, v] of T) { t += v; if (RT.has(k)) r += v; } return { buf: b, tex: t, bufN: B.size, texN: T.size, rt: r }; };
  globalThis.__hqAccGlUp = () => ({ texN: G.texUp, texBytes: G.texBytes, texAllocN: G.texAlloc, texAllocBytes: G.texAllocBytes, links: G.links, compiles: G.compiles, bufPuts: G.bufPuts, bufPutBytes: G.bufPutBytes, draws: G.draws, quads: G.quads });
  globalThis.__hqAccGlResetDraw = () => { G.draws = 0; G.quads = 0; };
  // đích kết xuất: texture được gắn vào framebuffer (framebufferTexture2D(target, attachment, textarget, texture, level) và các biến thể)
  for (const k of ['framebufferTexture2D', 'framebufferTexture3D', 'framebufferTextureLayer']) { const f = P[k]; if (!f) continue; P[k] = function (...a) { if (a[3]) RT.add(a[3]); return f.apply(this, a); }; }
  // đếm lệnh vẽ: draws = tất cả; quads = lệnh vẽ tam giác ≤ 6 đỉnh, không theo mẫu (bước hậu kỳ vẽ một tam giác cả màn hình)
  const TRI = 0x0004;
  for (const [k, ci, inst] of [['drawArrays', 2, 0], ['drawElements', 1, 0], ['drawArraysInstanced', 2, 1], ['drawElementsInstanced', 1, 1]]) { const f = P[k]; if (!f) continue; P[k] = function (...a) { G.draws++; if (!inst && a[0] === TRI && a[ci] <= 6) G.quads++; return f.apply(this, a); }; }
  const bound = new WeakMap();
  const st = (gl) => { let s = bound.get(gl); if (!s) bound.set(gl, (s = { buf: {}, tex: {}, unit: 0 })); return s; };
  const bb = P.bindBuffer; if (bb) P.bindBuffer = function (t, b) { st(this).buf[t] = b; return bb.call(this, t, b); };
  const bd = P.bufferData; if (bd) P.bufferData = function (t, d, ...r) { const b = st(this).buf[t]; const n = typeof d === 'number' ? d : (d && d.byteLength) || 0; if (b) B.set(b, n); G.bufPuts++; G.bufPutBytes += n; return bd.call(this, t, d, ...r); };
  const db = P.deleteBuffer; if (db) P.deleteBuffer = function (b) { B.delete(b); return db.call(this, b); };
  const at = P.activeTexture; if (at) P.activeTexture = function (u) { st(this).unit = u; return at.call(this, u); };
  const bt = P.bindTexture; if (bt) P.bindTexture = function (t, x) { st(this).tex[st(this).unit + ':' + t] = x; return bt.call(this, t, x); };
  const cur = (gl, t) => st(gl).tex[st(gl).unit + ':' + t];
  const bpp = (f) => ({ 0x93B0: 1, 0x93D0: 1, 0x8E8C: 1, 0x8E8D: 1, 0x83F1: 0.5, 0x83F3: 1, 0x9274: 0.5, 0x9278: 1, 0x8C43: 4, 0x8058: 4, 0x881A: 8, 0x8814: 16, 0x822E: 4, 0x8229: 1, 0x8D62: 2, 0x93B1: 1, 0x93D1: 1 }[f] ?? 4);
  // texture được CẤP PHÁT bộ nhớ GPU: texStorage2D bất biến (three.js r170 đi đường này cho mọi texture trừ video) hoặc
  // texImage2D mức 0. Mỗi ĐỐI TƯỢNG texture tính MỘT lần (đẩy lại cùng texture không tính lại) → texAlloc / texAllocBytes.
  const alloc = (x, n) => { if (x && !T.has(x)) { G.texAlloc++; G.texAllocBytes += n; } if (x) T.set(x, n); };
  const ts = P.texStorage2D; if (ts) P.texStorage2D = function (t, lv, f, w, h) { const x = cur(this, t); if (x) { alloc(x, Math.round(w * h * bpp(f) * (lv > 1 ? 1.33 : 1) * (t === 0x8513 ? 6 : 1))); S.add(x); } return ts.call(this, t, lv, f, w, h); };
  const ts3 = P.texStorage3D; if (ts3) P.texStorage3D = function (t, lv, f, w, h, d) { const x = cur(this, t); if (x) { alloc(x, Math.round(w * h * d * bpp(f) * (lv > 1 ? 1.33 : 1))); S.add(x); } return ts3.call(this, t, lv, f, w, h, d); };
  const ti = P.texImage2D; if (ti) P.texImage2D = function (t, lv, f, ...r) {
    const x = cur(this, t);
    if (x && lv === 0) { const src = r[r.length - 1]; const w = typeof r[0] === 'number' ? r[0] : (src && src.width) || 0, h = typeof r[1] === 'number' ? r[1] : (src && src.height) || 0;
      if (src) { G.texUp++; G.texBytes += w * h * bpp(f); } // có dữ liệu = một lượt đẩy; rỗng = đích kết xuất (chỉ cấp phát)
      alloc(x, Math.max(T.get(x) || 0, Math.round(w * h * bpp(f) * 1.33))); }
    return ti.apply(this, [t, lv, f, ...r]); };
  // texture bất biến được đổ dữ liệu bằng texSubImage2D: tính MỘT lượt đẩy cho ĐẦU TIÊN của mỗi đối tượng (các lần đổ
  // lại — atlas chữ, nhãn động — không tính). Hai dạng đối số: (…, rộng, cao, định dạng, kiểu, dữ liệu) hoặc (…, định dạng, kiểu, nguồn)
  const su = P.texSubImage2D; if (su) P.texSubImage2D = function (t, lv, x0, y0, ...r) {
    const x = cur(this, t);
    if (x && lv === 0 && !U.has(x)) { U.add(x); const num = typeof r[0] === 'number', src = r[r.length - 1], w = num ? r[0] : (src && src.width) || 0, h = num ? r[1] : (src && src.height) || 0; G.texUp++; G.texBytes += T.get(x) ?? Math.round(w * h * 4); }
    return su.apply(this, [t, lv, x0, y0, ...r]); };
  // texture nén: byte thật của từng mức. Texture đã cấp phát bằng texStorage2D thì KHÔNG cộng nữa (đã tính ở cấp phát —
  // cộng lại thì số byte gấp đôi: đo 13/12 texture BC7 1024² 11 mức: thật 1365 KB, móc cũ 2727 KB)
  const ci = P.compressedTexImage2D; if (ci) P.compressedTexImage2D = function (t, lv, f, w, h, b0, data, ...r) { const x = cur(this, t); if (x) { const n = data ? (data.byteLength ?? data.size ?? 0) : 0; if (!S.has(x)) T.set(x, (T.get(x) || 0) + n); if (lv === 0) { G.texUp++; G.texBytes += n; } } return ci.call(this, t, lv, f, w, h, b0, data, ...r); };
  const cs = P.compressedTexSubImage2D; if (cs) P.compressedTexSubImage2D = function (t, lv, x0, y0, w, h, f, data, ...r) { const x = cur(this, t); if (x) { const n = data ? (data.byteLength ?? data.size ?? 0) : 0; if (!S.has(x)) T.set(x, (T.get(x) || 0) + n); if (lv === 0) { G.texUp++; G.texBytes += n; } } return cs.call(this, t, lv, x0, y0, w, h, f, data, ...r); };
  const dt = P.deleteTexture; if (dt) P.deleteTexture = function (x) { T.delete(x); return dt.call(this, x); };
  const lp = P.linkProgram; if (lp) P.linkProgram = function (p) { G.links++; return lp.call(this, p); };
  const csh = P.compileShader; if (csh) P.compileShader = function (t) { G.compiles++; return csh.call(this, t); };
})();`;

/** ép mọi ngữ cảnh WebGL của trang giữ lại khung đã vẽ (preserveDrawingBuffer: true): canvas WebGL mặc định bị xoá
 *  sau khi khung đã trình diễn, đọc nó ở lượt khác (setTimeout / khung kế tiếp) chỉ ra điểm trong suốt. */
export const PRESERVE_SRC = `(() => {
  const wrap = (proto) => {
    if (!proto || proto.__hqAccPreserve) return; proto.__hqAccPreserve = true;
    const orig = proto.getContext;
    proto.getContext = function (type, attrs) {
      if (type !== 'webgl2' && type !== 'webgl' && type !== 'experimental-webgl') return orig.call(this, type, attrs);
      const c = orig.call(this, type, Object.assign({}, attrs || {}, { preserveDrawingBuffer: true }));
      window.__hqAccPreserved = (window.__hqAccPreserved || 0) + 1;
      return c;
    };
  };
  try { wrap(HTMLCanvasElement.prototype); if (typeof OffscreenCanvas !== 'undefined') wrap(OffscreenCanvas.prototype); } catch (e) { /* */ }
})();`;

// ---------------------------------------------------------------------------
// TRANG iPHONE: thiết bị + chặn mọi yêu cầu không phải localhost
// ---------------------------------------------------------------------------
/**
 * Một trang iPhone 13 Pro nằm ngang 844×390 (đúng như scripts/tien-seq.mjs). Trả
 * { ctx, page, net } với net = { external, api, pageErrors, consoleErrors, bad }.
 * initScripts: chuỗi nguồn JS chạy trước mọi script của trang (vd GL_HOOK_SRC).
 * storage: { khoá: giá trị } ghi vào localStorage TRƯỚC mỗi lần tài liệu của ctx bắt đầu chạy.
 * fixedClock: true → đồng hồ của trang (Date, timers, performance.now, requestAnimationFrame) chạy từ mốc FIXED_CLOCK
 *             rồi chạy bình thường — hai lần chạy lúc khác nhau trong ngày vẫn ở cùng «thời điểm» của game.
 * noRoute: true → KHÔNG chặn qua page.route. Vì đã dò trên máy này: bật route là Chromium tắt hẳn bộ đệm HTTP
 *             (trang thứ hai trong cùng ngữ cảnh tải lại toàn bộ dù server gửi Cache-Control: immutable), nên phép
 *             đo «lần chơi thứ hai đã có bộ đệm» phải chạy không route. Mọi tên miền ngoài 127.0.0.1/localhost
 *             vẫn không phân giải được (cờ --host-resolver-rules lúc khởi động trình duyệt) — yêu cầu tới tên
 *             miền như vậy hỏng ngay và vẫn được ghi vào net.external (cuối script báo KHÔNG ĐẠT như thường).
 *             Yêu cầu /api… trên localhost khi đó tới thẳng server localhost của script (không ra ngoài máy).
 * persistent: true → dùng ngữ cảnh bền (profile đĩa, thư mục tạm mới) thay cho ngữ cảnh incognito: chỉ ngữ cảnh bền
 *             mới giữ bộ đệm HTTP giữa hai lần mở trang trong cùng «trình duyệt» (xem createResources.persistentContext).
 */
export async function newIphonePage(R, { initScripts = [], storage = null, fixedClock = false, noRoute = false, persistent = false } = {}) {
  const ctx = persistent ? await R.persistentContext() : await (await R.browser()).newContext(IPHONE);
  const net = { external: [], api: [], pageErrors: [], consoleErrors: [], bad: [] };
  for (const src of initScripts) await ctx.addInitScript({ content: src });
  if (storage) await ctx.addInitScript((kv) => { for (const [k, v] of Object.entries(kv)) { if (v === null) { try { localStorage.removeItem(k); } catch (e) { /* */ } } else localStorage.setItem(k, v); } }, storage);
  if (!noRoute) await ctx.route('**/*', async (route) => {
    const req = route.request();
    let u; try { u = new URL(req.url()); } catch { return route.abort('blockedbyclient'); }
    if (u.hostname === '127.0.0.1' || u.hostname === 'localhost') {
      if (/^\/(api|ws|zai|bigmodel|deepseek|openai|nvidia|groq)(\/|\?|$)/.test(u.pathname)) { net.api.push(u.pathname); return route.abort('blockedbyclient'); }
      return route.fallback();
    }
    net.external.push(u.href);
    return route.abort('blockedbyclient');
  });
  (R.nets || (R.nets = [])).push(net);
  try { if (typeof ctx.routeWebSocket === 'function') await ctx.routeWebSocket(/\/ws/, (ws) => { try { ws.close(); } catch (e) { /* phiên bản playwright không có */ } }); } catch (e) { /* */ }
  const page = await ctx.newPage();
  attachPage(page, net, noRoute);
  if (fixedClock) { await page.clock.install({ time: FIXED_CLOCK }); await page.clock.resume(); }
  return { ctx, page, net, noRoute };
}

function attachPage(page, net, noRoute = false) {
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => net.pageErrors.push(String(e && e.message ? e.message : e).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') net.consoleErrors.push(m.text().slice(0, 300)); });
  page.on('response', (r) => { if (r.status() >= 400) net.bad.push({ url: r.url(), status: r.status() }); });
  if (noRoute) page.on('request', (r) => { // không có route → tự ghi lại yêu cầu ra ngoài / gọi API
    let u; try { u = new URL(r.url()); } catch { net.external.push(r.url()); return; }
    if (u.protocol === 'blob:') { try { u = new URL(u.pathname); } catch { net.external.push(r.url()); return; } } // blob:<URL> → xem URL bên trong
    if (u.protocol === 'data:' || u.protocol === 'about:') return;
    if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') net.external.push(u.href);
    else if (/^\/(api|ws|zai|bigmodel|deepseek|openai|nvidia|groq)(\/|\?|$)/.test(u.pathname)) net.api.push(u.pathname);
  });
}

/**
 * MỞ THÊM một trang trong CÙNG ngữ cảnh trình duyệt của trang cũ (cùng bộ nhớ localStorage, cùng bộ đệm HTTP
 * của trình duyệt — mô phỏng «người chơi mở lại game»), cùng các script gắn sẵn và cùng luật chặn mạng.
 * Trả { ctx, page, net } như newIphonePage; sổ net mới được ghi thêm vào R.nets.
 */
export async function newPageIn(R, prev, { fixedClock = false } = {}) {
  const net = { external: [], api: [], pageErrors: [], consoleErrors: [], bad: [] };
  (R.nets || (R.nets = [])).push(net);
  const page = await prev.ctx.newPage();
  attachPage(page, net, !!prev.noRoute);
  if (fixedClock) { await page.clock.install({ time: FIXED_CLOCK }); await page.clock.resume(); }
  return { ctx: prev.ctx, page, net, noRoute: !!prev.noRoute };
}

/** Math.random CỐ ĐỊNH (một dãy xác định theo hạt giống, mulberry32) — gắn trước mọi script của trang. Dùng cho
 *  phép đo «bản lưu cũ đọc ra y hệt»: việc rút ngẫu nhiên lúc đọc bản lưu (vận hạn ngày, bệnh, móc túi —
 *  huyenhoc.js rollDay, illness.js, life.js catchUp) khỏi đổi kết quả giữa lần ghi nền và lần kiểm.
 *  Trạng thái của dãy là một bộ đếm 32 bit: randomSrc(k) với k = 0, 1, 2… cho những dãy LÀ DỊCH PHA của nhau
 *  đúng k lần rút — mã mới mà rút nhiều hơn / ít hơn mã cũ vài lần lúc mở game thì vẫn so được. */
export const RANDOM_SEED = 20260512;
export const randomSrc = (shift = 0) => `(() => {
  let a = (${RANDOM_SEED} + ${shift} * 0x6D2B79F5) >>> 0; // trạng thái sau đúng ${shift} lần rút của dãy gốc
  Math.random = function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.__hqAccRandomFixed = ${RANDOM_SEED + shift};
})();`;
export const RANDOM_SRC = randomSrc(0);

/** chạy một lệnh git ở gốc cây đang kiểm; trả chuỗi stdout (đã cắt), hoặc null nếu lệnh lỗi / không có git */
export const gitOk = (cmd) => { try { return execSync(`git ${cmd}`, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { return null; } };

/** bảng «Nhật ký lần sập trước» (crashlog.js showPrevious) che nút vào game sau một lần sập → đóng nếu có. Trả số bảng đã đóng. */
export async function dismissCrashPanel(page) {
  return page.evaluate(() => {
    let n = 0;
    for (const el of [...document.body.querySelectorAll('div')]) {
      if (el.children.length && getComputedStyle(el).position === 'fixed' && /Nhật ký lần sập trước/.test(el.textContent || '')) {
        const b = [...el.querySelectorAll('button')].find((x) => /Đóng/.test(x.textContent || ''));
        if (b) b.click(); else el.remove();
        n++;
      }
    }
    return n;
  }).catch(() => 0);
}

/**
 * Mở game, qua cổng (nhập ngày nếu cổng còn hiện), bấm «Mặc phẩm phục» / «Bước qua cổng»,
 * chờ màn chờ ẩn. Trả số ms từ lúc bấm tới khi màn chờ ẩn (chỉ để tham khảo — không làm ngưỡng).
 */
export async function enterWorld(page, base) {
  await page.goto(`${base}/game.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#hq-gate button', { timeout: 240000 });
  await sleep(1500);
  await dismissCrashPanel(page);
  const dateIn = page.locator('#hq-gate input[name=date]');
  if ((await dateIn.count()) > 0 && (await dateIn.first().isVisible().catch(() => false))) {
    await dateIn.first().fill('1994-05-12');
    await page.locator('#hq-gate button[type=submit]').first().click();
    await sleep(600);
    await dismissCrashPanel(page);
  }
  const step = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }).first();
  await step.waitFor({ timeout: 60000 });
  const t0 = Date.now();
  await step.click();
  // màn chờ phải hiện (hoặc game báo lỗi bằng một nút trong #hq-loading)
  await page.waitForFunction(() => { const l = document.getElementById('hq-loading'); return l && (!l.hidden || l.querySelector('button')); }, null, { timeout: 120000 });
  const err = await page.evaluate(() => document.querySelector('#hq-loading button')?.textContent?.trim() || '');
  if (err) throw new Error(`game báo lỗi ở màn chờ: ${err.slice(0, 200)}`);
  await page.waitForFunction(() => { const l = document.getElementById('hq-loading'), f = document.querySelector('.hq-loadfx'); return l?.hidden && (!f || f.hidden); }, null, { timeout: 300000 });
  return Date.now() - t0;
}

/** đã vào thế giới: HUD hiện, màn chờ ẩn, bộ dựng 3D có mặt */
export async function inWorld(page) {
  return page.evaluate(() => { const l = document.getElementById('hq-loading'), f = document.querySelector('.hq-loadfx'); return !!window.__hq && !!window.__hq.renderer && !!l?.hidden && (!f || f.hidden); });
}

// ---------------------------------------------------------------------------
// QUAN SÁT GAME qua móc đo có sẵn (window.__hq — chỉ bản dev / 127.0.0.1)
// ---------------------------------------------------------------------------
export const crumbs = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem('huyenquan:crashlog') || '{}').crumbs || []));
/** các dòng mốc «DỊCH CHUYỂN → …» (crashlog.js travelStart) */
export const markersOf = (list) => list.filter((c) => /DỊCH CHUYỂN →/.test(c));
export const playerWorld = (page) => page.evaluate(() => { const p = window.__hq.player; return [Math.round(p.phys.x), Math.round(p.phys.z)]; });
export const builtCount = (page) => page.evaluate(() => { const m = window.__hq.renderer.mansions; return m && typeof m.builtCount === 'function' ? m.builtCount() : -1; });
export const tier = (page) => page.evaluate(() => document.documentElement.dataset.hqQuality || null);
const TIERS = ['low', 'mid', 'high', 'ultra'];
export const tierRank = (t) => (t == null ? -1 : TIERS.indexOf(t));

/** danh sách 9 tiên phủ Cửu Trọng Thiên [{ h, name, style, x, z, dir }] — đọc từ src/game/heaven.js của cây đang kiểm; thiếu thì dùng bảng ghi sẵn */
export async function heavenPlots() {
  try {
    const m = await import(pathToFileURL(path.join(ROOT, 'src', 'game', 'heaven.js')).href);
    const L = m.heavenLayout();
    if (Array.isArray(L?.plots) && L.plots.length) return L.plots.map((p) => ({ h: p.h, name: p.name, style: p.style, x: p.x, z: p.z, dir: p.dir }));
  } catch (e) { /* dùng bảng ghi sẵn */ }
  return [
    { h: 283, name: 'Quân Thiên Phủ', style: 'thien_quan', x: 5526, z: 1750, dir: [0, 0] }, { h: 284, name: 'Thương Thiên Phủ', style: 'thien_thuong', x: 6426, z: 1750, dir: [1, 0] },
    { h: 285, name: 'Biến Thiên Phủ', style: 'thien_bien', x: 6321, z: 955, dir: [0.7071, -0.7071] }, { h: 286, name: 'Huyền Thiên Phủ', style: 'thien_huyen', x: 5526, z: 850, dir: [0, -1] },
    { h: 287, name: 'U Thiên Phủ', style: 'thien_u', x: 4731, z: 955, dir: [-0.7071, -0.7071] }, { h: 288, name: 'Hạo Thiên Phủ', style: 'thien_hao', x: 4626, z: 1750, dir: [-1, 0] },
    { h: 289, name: 'Chu Thiên Phủ', style: 'thien_chu', x: 4731, z: 2545, dir: [-0.7071, 0.7071] }, { h: 290, name: 'Viêm Thiên Phủ', style: 'thien_viem', x: 5526, z: 2650, dir: [0, 1] },
    { h: 291, name: 'Dương Thiên Phủ', style: 'thien_duong', x: 6321, z: 2545, dir: [0.7071, 0.7071] },
  ];
}
/** điểm đáp trước cổng phủ (công thức trùng điểm các script đo sẵn dùng: 5526,2386 / 4918,1142 / 6134,2358) */
export const plotArrival = (p) => [Math.round(p.x - (p.dir?.[0] || 0) * 264), Math.round(p.z - (p.dir?.[1] || 0) * 264)];

/**
 * chờ số đo GPU ĐỨNG YÊN rồi mới đo. Lúc vừa vào game / vừa về chỗ cũ, cảnh còn nạp lại (đứng trên một
 * cao nguyên 15–25 s), rồi mới nhả texture không được vẽ ≥ 30 s. Đo trên mã 13/12: số đo chỉ đứng yên
 * sau ~45 s (về từ phủ 290: 341 → 276 MB; về từ Anh Hoa Lý: 295 → 289 MB) — đo sớm thì tính nhầm là rò
 * (+62 MB thay vì +24 MB). Sau minMs lấy mẫu mỗi stepMs; xong khi có n mẫu liên tiếp mà biên độ cả
 * texture lẫn hình học ≤ tol. Trả { ms, tex, buf, texN, bufN, stable } (stable=false = hết maxMs vẫn nhích).
 */
export async function waitGpuStable(page, { minMs = 40000, maxMs = 80000, stepMs = 3000, n = 3, tol = 1.5 * MB } = {}) {
  await sleep(minMs);
  const t0 = Date.now(), hist = [];
  for (;;) {
    const s = await page.evaluate(() => window.__hqAccGlSum());
    hist.push(s); if (hist.length > n) hist.shift();
    if (hist.length === n) {
      const still = ['tex', 'buf'].every((k) => Math.max(...hist.map((h) => h[k])) - Math.min(...hist.map((h) => h[k])) <= tol);
      if (still) return { ms: minMs + Date.now() - t0, ...s, stable: true };
    }
    if (Date.now() - t0 >= maxMs - minMs) return { ms: minMs + Date.now() - t0, ...s, stable: false };
    await sleep(stepMs);
  }
}

/** đi bằng đường xe ngựa của menu «Đi lại» (api.travel → travelTo). Trả true nếu game nhận lệnh. */
export const travel = (page, x, z, label = 'nghiệm thu') => page.evaluate(([x, z, label]) => window.__hq.api.travel(x, z, label) !== false, [x, z, label]);

/** chờ trong danh sách crumbs (vùng đệm 120 dòng — nên tìm theo NỘI DUNG mới, không theo độ dài) một dòng mới khớp re */
export async function waitCrumb(page, re, { after = [], maxMs = 60000, step = 700 } = {}) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const list = await crumbs(page);
    const hit = list.find((c) => re.test(c) && !after.includes(c));
    if (hit) return hit;
    await sleep(step);
  }
  return null;
}

// ---------------------------------------------------------------------------
// ĐO BỘ NHỚ: ép dọn rác rồi đọc heap, byte GPU thật (móc WebGL2), texture canvas /
// ImageBitmap còn sống trên CPU, số hình / texture của renderer, bộ nhớ tiến trình
// ---------------------------------------------------------------------------
/**
 * Trả { snap(label) } — mỗi lần gọi: ép GC 2 lần rồi đo. Kết quả (byte):
 *   glTex / glBuf        byte texture / bộ đệm hình học còn sống trên GPU (móc WebGL2)
 *   cpuTex               byte nguồn texture còn giữ trên CPU = canvas (w×h×4) + ImageBitmap
 *   canvasN / bmpN       số canvas / ImageBitmap còn sống
 *   heap                 byte heap JS sau dọn rác (performance.memory)
 *   geo / tex / progs    renderer.info.memory.geometries / textures, số chương trình
 *   procR / procG        byte riêng của tiến trình trang / GPU (PowerShell; −1 nếu không đọc được) — −1 cũng khi gọi snap(label, { proc: false })
 *   sizes                các cỡ canvas giữ nhiều byte nhất
 */
export async function makeMeter(browser, ctx, page) {
  const cdp = await ctx.newCDPSession(page);
  let bcdp = null; try { bcdp = await browser.newBrowserCDPSession(); } catch (e) { bcdp = null; }
  const procMB = async () => {
    if (!bcdp) return { r: -1, g: -1 };
    try {
      const { processInfo } = await bcdp.send('SystemInfo.getProcessInfo');
      const pick = (t) => processInfo.filter((p) => p.type === t).map((p) => p.id);
      const q = (ids) => (ids.length ? Math.max(...String(execSync(`powershell -NoProfile -Command "Get-Process -Id ${ids.join(',')} | ForEach-Object { $_.PrivateMemorySize64 }"`, { encoding: 'utf8', timeout: 20000 })).trim().split('\n').map((b) => Math.round(Number(b) / 1e6))) : 0);
      return { r: q(pick('renderer')), g: q(pick('GPU')) };
    } catch (e) { return { r: -1, g: -1 }; }
  };
  const FN_CANVAS = `function () { let n = 0, px = 0; const h = {}; for (const o of this) { n++; const b = (o.width || 0) * (o.height || 0); px += b; if (b) { const k = o.width + 'x' + o.height; h[k] = (h[k] || 0) + 1; } } return JSON.stringify({ n, px, sizes: Object.entries(h).sort((a, b) => b[1] - a[1]).slice(0, 8) }); }`;
  const FN_BITMAP = `function () { let n = 0, px = 0; for (const o of this) { n++; px += (o.width || 0) * (o.height || 0); } return JSON.stringify({ n, px }); }`;
  // KHÔNG đo được byte ĐỆM NHỊ PHÂN (ArrayBuffer của mảng / DataView còn sống): thử Runtime.queryObjects với ArrayBuffer.prototype
  // rồi với 10 lớp mảng / DataView đều không đếm được đối tượng nào, mà mỗi lần chụp chậm thêm ~60–100 s (13/12 23:09, a-14 +
  // đột biến m17: 4/6 chặng trong 457 s) → đã bỏ. Đệm nhị phân nằm NGOÀI heap JS nên performance.memory không thấy — ghi ở Spec.
  const live = async (ctor, fn) => {
    try {
      const { result: proto } = await cdp.send('Runtime.evaluate', { expression: `${ctor}.prototype`, objectGroup: 'q' });
      if (!proto.objectId) return { n: -1, px: -1, sizes: {} };
      const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: proto.objectId, objectGroup: 'q' });
      const { result } = await cdp.send('Runtime.callFunctionOn', { objectId: objects.objectId, objectGroup: 'q', functionDeclaration: fn, returnByValue: true });
      await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'q' });
      return JSON.parse(result.value);
    } catch (e) { return { n: -1, px: -1, sizes: {}, err: String(e.message).slice(0, 80) }; }
  };
  // proc = false → không đọc bộ nhớ tiến trình trang / GPU (PowerShell chậm: 3–20 s tuỳ máy) — hai số ấy chỉ in ra để tham khảo
  return {
    async snap(label, { proc = true } = {}) {
      try { await cdp.send('HeapProfiler.collectGarbage'); } catch (e) { /* bỏ */ }
      await sleep(700);
      try { await cdp.send('HeapProfiler.collectGarbage'); } catch (e) { /* bỏ */ }
      await sleep(400);
      const i = await page.evaluate(() => { const R = window.__hq.renderer.webgl; return { heap: performance.memory ? performance.memory.usedJSHeapSize : -1, geo: R.info.memory.geometries, tex: R.info.memory.textures, progs: R.info.programs.length, gl: window.__hqAccGlSum ? window.__hqAccGlSum() : null }; });
      const cv = await live('HTMLCanvasElement', FN_CANVAS), bm = await live('ImageBitmap', FN_BITMAP);
      const at = Date.now();   // lúc các số đo bộ nhớ (GPU / canvas / bitmap) đã đọc xong — trước bước đọc tiến trình chậm bên dưới
      const pr = proc ? await procMB() : { r: -1, g: -1 };
      const o = {
        at, label, glTex: i.gl ? i.gl.tex : -1, glTexN: i.gl ? i.gl.texN : -1, glBuf: i.gl ? i.gl.buf : -1, glBufN: i.gl ? i.gl.bufN : -1,
        cpuTex: cv.px * 4 + bm.px * 4, canvasN: cv.n, canvasBytes: cv.px * 4, bmpN: bm.n, bmpBytes: bm.px * 4, sizes: cv.sizes,
        heap: i.heap, geo: i.geo, tex: i.tex, progs: i.progs, procR: pr.r, procG: pr.g,
      };
      return o;
    },
  };
}
const fMB = (b) => (b < 0 ? '?' : (b / MB).toFixed(1));
const sgn = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`;
const dMB = (a, b) => sgn((b - a) / MB);
const dMBu = (a, b) => `${b - a >= 0 ? '+' : '−'}${Math.abs(b - a).toFixed(0)}`; // cho số đã theo MB
/** chuỗi «+12.3» / «−4.5» MB của một hiệu số byte */
export const mbSigned = (bytes) => sgn(bytes / MB);
/** một dòng số đo dễ đọc */
export function fmtSnap(s) {
  return `GPU texture ${fMB(s.glTex)} MB (${s.glTexN}) · GPU hình học ${fMB(s.glBuf)} MB (${s.glBufN}) · CPU texture ${fMB(s.cpuTex)} MB (canvas ${s.canvasN} = ${fMB(s.canvasBytes)} MB, bitmap ${s.bmpN} = ${fMB(s.bmpBytes)} MB) · hình ${s.geo} · texture ${s.tex} · heap ${fMB(s.heap)} MB · trang ${s.procR} MB · GPU-tiến-trình ${s.procG} MB`;
}
/** hiệu số b − a của các số đo chính (MB) */
export function fmtDelta(a, b) {
  return `GPU texture ${dMB(a.glTex, b.glTex)} MB · GPU hình học ${dMB(a.glBuf, b.glBuf)} MB · CPU texture ${dMB(a.cpuTex, b.cpuTex)} MB (canvas ${a.canvasN}→${b.canvasN}) · heap ${dMB(a.heap, b.heap)} MB · tiến trình trang ${dMBu(a.procR, b.procR)} MB`;
}

// ---------------------------------------------------------------------------
// DỰNG BẢN BUILD WEB ra thư mục tạm bằng chính vite.config.js của cây đang kiểm.
//   cwd đặt ở thư mục tạm → plugin sw-auto-version (ghi dist/sw.js theo cwd) không đụng cây.
// ---------------------------------------------------------------------------
export async function viteBuildWebTemp(R) {
  const vite = await import('vite');
  const outDir = path.join(R.tempDir('hq-game-led-a-web-'), 'dist-web');
  const scratch = path.join(path.dirname(outDir), `cwd-${process.pid}`);
  fs.mkdirSync(scratch, { recursive: true });
  const cwd0 = process.cwd();
  process.chdir(scratch);
  try {
    // publicDir: false → không chép 500+ MB public/ vào thư mục tạm; lúc phục, server tĩnh đọc thẳng public/ của cây
    // cacheDir cũng đặt ra thư mục tạm: không ghi gì vào node_modules của cây
    await vite.build({ root: ROOT, configFile: path.join(ROOT, 'vite.config.js'), configLoader: 'runner', mode: 'production', logLevel: 'error', publicDir: false, cacheDir: path.join(path.dirname(outDir), 'vite-cache'), build: { outDir, emptyOutDir: true, rollupOptions: { input: { index: path.join(ROOT, 'index.html'), game: path.join(ROOT, 'game.html') } } } });
  } finally { process.chdir(cwd0); try { removeLinkOrFile(scratch); } catch { /* bỏ */ } }
  return outDir;
}

// ---------------------------------------------------------------------------
// ẢNH: chụp một khung ở góc nhìn cố định, so hai khung
// ---------------------------------------------------------------------------
let sharpMod = null;
async function sharp() { if (!sharpMod) sharpMod = (await import('sharp')).default; return sharpMod; }

/** đặt góc nhìn cố định: { pos:[x,y,z], look:[x,y,z], hour } (móc đo có sẵn của game: setDebugCam / setDebugHour) */
export async function setView(page, view) {
  await page.evaluate((v) => { const r = window.__hq.renderer; if ('hour' in v) r.setDebugHour(v.hour ?? null); if (v.pos) r.setDebugCam({ pos: v.pos, look: v.look }); else r.setDebugCam(null); }, view);
}

// ---------------------------------------------------------------------------
// ĐỂ HAI LẦN CHỤP Ở HAI LẦN CHẠY KHÁC NHAU SO ĐƯỢC: cảnh phải ở cùng một «thời điểm»
// ---------------------------------------------------------------------------
/** mốc giờ cố định: 12:00 trưa Hà Nội ngày 12/05/2026. Game lấy giờ trong ngày / đèn lồng / hoa đào theo đồng hồ
 *  treo tường (new Date()) nên hai lần chạy lúc khác nhau trong ngày sẽ ra ảnh khác — đồng hồ trang (Date, timers,
 *  performance.now, requestAnimationFrame) được cài chạy từ mốc này rồi CHẠY BÌNH THƯỜNG (newIphonePage fixedClock). */
export const FIXED_CLOCK = new Date('2026-05-12T05:00:00Z');
/** lựa chọn đồ hoạ đã lưu của người chơi dùng cho mọi phép so ảnh / xem khung: mức «vừa» — máy này tự chọn
 *  «vừa»; có lựa chọn đã lưu thì game không tự hạ bậc theo tải (render3d.js qualityForced) → trạng thái vẽ đứng yên */
export const QUALITY_MID = { 'huyenquan:quality': 'mid' };
const PIN_T = 3600000; // «thời điểm» của hoạt ảnh cảnh: 1 giờ sau khi mở trang
/** ghim thời điểm hoạt ảnh của cảnh — chỉ những khung hình được captureScreen đọc: trong một khung như vậy, game vẽ
 *  với cùng một thời gian hoạt ảnh `time` vòng lặp truyền vào renderer.frame (render3d.js frame0: t = S.time / 1000 —
 *  gió, nước, mây, cánh hoa, cờ…) → khung hình ở cùng một góc lặp lại được y hệt giữa các lần bắt và giữa các lần
 *  chạy. Mọi khung khác game chạy hoàn toàn bình thường (logic, nạp / dỡ, dt không bị đụng tới).
 *  KHÔNG ghim performance.now(): render3d.js frame() đo «thời gian rảnh giữa hai khung» bằng performance.now() để
 *  cấp ngân sách cho việc nền stagedTick (dựng tiếp cảnh sau khi mở màn). Ghim performance.now() ở một khung thành
 *  1 giờ (≫ thời gian thật của phiên) làm lastFrameEnd nhảy lên 1 giờ → từ đó idle / credit âm, stagedTick đứng
 *  hẳn tới hết phiên: cảnh nạp lại lúc ghé lại khác cảnh lúc ghé đầu (đo 13/12: phủ 290 vẽ 1,25 → 2,61 triệu tam giác,
 *  ảnh không đổi). Trả true nếu ghim được. */
export async function pinRenderTime(page) {
  return page.evaluate((TP) => {
    const R = window.__hq?.renderer;
    if (!R || typeof R.frame !== 'function') return false;
    if (R.__hqAccPinned) return true;
    const orig = R.frame;
    R.__hqAccPinNow = false; R.__hqAccPinN = 0;
    R.frame = function (S, dt) {
      if (!R.__hqAccPinNow) return orig.call(this, S, dt);
      S.time = TP; R.__hqAccPinN++;
      return orig.call(this, S, dt);
    };
    R.__hqAccPinned = true;
    return true;
  }, PIN_T);
}

/** chụp KHUNG THẬT TRÊN MÀN HÌNH — khung mà vòng lặp của game tự vẽ (qua composer: bloom, OutputPass, độ phân giải
 *  đích vẽ), KHÔNG phải snapshot() của game (đường vẽ thẳng renderer.render bỏ hậu kỳ). Báo game vẽ khung tới ở
 *  thời điểm hoạt ảnh đã ghim (pinRenderTime), rồi đọc thẳng các điểm ảnh game vừa vẽ (readPixels, ~30 ms — không
 *  mã hoá ảnh để không làm chậm game) ngay trong khung đó, SAU lệnh vẽ của game, trong cùng tác vụ → luôn ra ảnh.
 *  Trả { rgba: Buffer RGBA w×h×4 (trên → dưới), w, h, degrade, dynPR, cam, pinned }. */
export async function captureScreen(page) {
  const r = await page.evaluate(() => new Promise((res, rej) => {
    const R = window.__hq.renderer;
    if (!R.__hqAccPinned) { // không ghim được thời điểm hoạt ảnh → đọc khung kế tiếp thôi
      requestAnimationFrame(() => { try { res(readFrame(R)); } catch (e) { rej(e); } });
      return;
    }
    const n0 = R.__hqAccPinN; R.__hqAccPinNow = true;
    let tries = 0;
    const step = () => {
      if (R.__hqAccPinN === n0 && tries++ < 40) { requestAnimationFrame(step); return; } // game chưa vẽ khung ghim → đợi khung kế
      R.__hqAccPinNow = false;
      try { res(Object.assign(readFrame(R), { pinned: R.__hqAccPinN !== n0 })); } catch (e) { rej(e); }
    };
    requestAnimationFrame(step);
    function readFrame(R) {
      const gl = R.webgl.getContext(), c = R.webgl.domElement, w = c.width, h = c.height, px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);   // khung game vừa vẽ (thứ tự đáy → đỉnh)
      const row = w * 4; let s = '';
      for (let y = h - 1; y >= 0; y--) s += String.fromCharCode.apply(null, px.subarray(y * row, y * row + row)); // lật thành trên → dưới
      return { b64: btoa(s), w, h, info: R.info ? R.info() : null };
    }
  }));
  return { rgba: Buffer.from(r.b64, 'base64'), w: r.w, h: r.h, degrade: r.info?.degrade ?? null, dynPR: r.info?.dynPR ?? null, cam: r.info?.cam ?? null, pinned: !!r.pinned };
}

/** số khung hình game vẽ trong 1 giây (để biết game đang ở trạng thái động nào) */
export async function fpsNow(page, ms = 1000) {
  const n = await page.evaluate((ms) => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 > ms) res(n); else requestAnimationFrame(f); }; requestAnimationFrame(f); }), ms);
  return +(n * 1000 / ms).toFixed(0);
}

/** một GÓI KHUNG: n khung THẬT liên tiếp (cách nhau gapMs) gộp lại —
 *    med     ảnh trung vị theo từng điểm ảnh của n khung: thứ đang nhích giữa các khung (cánh hoa, hạt lấp lánh,
 *            người đi lại, lá rung theo gió) rơi ra ngoài, chỉ còn thế giới tĩnh
 *    spread  độ dải theo thời gian p90 − p10 của mỗi điểm (0–255): điểm nào > SPREAD_MAX là điểm ĐANG NHÍCH
 *    states  trạng thái động (mức hạ đồ hoạ tự động, tỉ lệ điểm ảnh động) của từng khung
 *  Trả { med: Buffer RGB w×h×3, w, h, spread: Float32Array, states }. Trang cần PRESERVE_SRC. */
export const STACK_N = 20, STACK_GAP = 150, SPREAD_MAX = 24;
export async function captureStack(page, n = STACK_N, gapMs = STACK_GAP) {
  const frames = [], states = [];
  let w = 0, h = 0, unpinned = 0;
  for (let i = 0; i < n; i++) {
    if (i) await sleep(gapMs);
    const s = await captureScreen(page);
    if (!w) { w = s.w; h = s.h; }
    if (s.w !== w || s.h !== h) throw new Error(`cỡ khung vẽ đổi giữa lúc bắt (${w}×${h} → ${s.w}×${s.h})`);
    if (s.pinned === undefined) unpinned++;   // không ghim được thời điểm hoạt ảnh
    if (s.rgba.length !== w * h * 4) throw new Error(`đọc được ${s.rgba.length} byte, cần ${w * h * 4} — khung hình không đọc trọn`);
    frames.push((await (await sharp())(s.rgba, { raw: { width: w, height: h, channels: 4 } }).removeAlpha().raw().toBuffer({ resolveWithObject: true })).data);
    states.push({ degrade: s.degrade, dynPR: s.dynPR });
    if (s.pinned === false) unpinned++;
  }
  if (unpinned) throw new Error(`${unpinned}/${n} khung không vẽ ở thời điểm hoạt ảnh đã ghim (game không vẽ khung nào trong 40 khung hình sau khi yêu cầu)`);
  const N = w * h, med = Buffer.alloc(N * 3), spread = new Float32Array(N), col = new Array(n);
  const mid = n >> 1, i10 = Math.floor(n * 0.1), i90 = Math.min(n - 1, Math.floor(n * 0.9)), K = [0.299, 0.587, 0.114];
  for (let p = 0; p < N; p++) {
    let lo = 0, hi = 0;
    for (let c = 0; c < 3; c++) {
      const o = p * 3 + c;
      for (let f = 0; f < n; f++) col[f] = frames[f][o];
      col.sort((x, y) => x - y);
      med[o] = col[mid]; lo += K[c] * col[i10]; hi += K[c] * col[i90];
    }
    spread[p] = hi - lo;
  }
  return { med, spread, w, h, states };
}
/** ghi một gói khung ra 2 ảnh không mất chi tiết (webp lossless): <file> = ảnh trung vị, <file>.doc.webp = độ dải */
export async function saveCapture(cap, file) {
  const S = await sharp(), g = Buffer.alloc(cap.w * cap.h);
  for (let i = 0; i < g.length; i++) g[i] = Math.min(255, Math.round(cap.spread[i]));
  await S(cap.med, { raw: { width: cap.w, height: cap.h, channels: 3 } }).webp({ lossless: true, effort: 6 }).toFile(file);
  await S(g, { raw: { width: cap.w, height: cap.h, channels: 1 } }).webp({ lossless: true, effort: 6 }).toFile(file + '.doc.webp');
  return file;
}
/** đọc lại một gói khung do saveCapture ghi */
export async function loadCapture(file, states = []) {
  const S = await sharp();
  const a = await S(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const d = await S(file + '.doc.webp').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const spread = new Float32Array(a.info.width * a.info.height);
  for (let i = 0; i < spread.length; i++) spread[i] = d.data[i * d.info.channels];
  return { med: a.data, spread, w: a.info.width, h: a.info.height, states };
}
/** ảnh gói khung có phải ảnh thật của cảnh: không phải một màu / trống (≥ 32 màu lượng tử 4 bit mỗi kênh, độ lệch sáng ≥ 8/255) */
export function guardCapture(cap) {
  if (!cap || !cap.med || !cap.med.length) return 'không có ảnh';
  const colors = new Set(); let sum = 0, sq = 0; const n = cap.med.length / 3;
  for (let i = 0; i < cap.med.length; i += 3) {
    colors.add(((cap.med[i] >> 4) << 8) | ((cap.med[i + 1] >> 4) << 4) | (cap.med[i + 2] >> 4));
    const l = 0.299 * cap.med[i] + 0.587 * cap.med[i + 1] + 0.114 * cap.med[i + 2]; sum += l; sq += l * l;
  }
  const sd = Math.sqrt(Math.max(0, sq / n - (sum / n) * (sum / n)));
  if (colors.size < 32) return `ảnh chỉ có ${colors.size} màu (cần ≥ 32) — khung hình đọc ra trống / một màu, phép so vô nghĩa`;
  if (sd < 8) return `ảnh gần như một màu (độ lệch sáng ${sd.toFixed(1)}/255) — phép so vô nghĩa`;
  return null;
}

// ── SO HAI GÓI KHUNG ─────────────────────────────────────────────────────────────────────────────────────────
// Mọi cỡ cửa sổ / khối tính theo cỡ khung vẽ của iPhone 13 Pro ở mức «vừa» (1055×383): k = w / 1055.
/** các số đo so hai gói khung (A = trước / nền, B = sau / đang kiểm). Trả { sizeMismatch } nếu khác cỡ.
 *    cmp, movA, movB      tỉ lệ điểm ảnh đứng yên trong CẢ HAI gói (được so) / đang nhích trong A / trong B
 *    lum, sd, chroma      độ sáng / tương phản / bão hoà màu của cả ảnh đổi bao nhiêu (tỉ lệ, hai chiều)
 *    lap, hf              độ nét (Laplacian) / năng lượng chi tiết cao tần của cả ảnh đổi bao nhiêu
 *    mad, p40             trên các điểm ĐƯỢC SO: lệch trung bình (0–255) / % điểm lệch > 40
 *    wmean, w40           trong MỘT vùng 80×60 điểm ảnh (bước dời 8), nhiều nhất: lệch trung bình / số điểm lệch > 40
 *  Mọi cỡ vùng tính theo cỡ khung vẽ của iPhone 13 Pro ở mức «vừa» (1055×383): k = w / 1055. */
export function compareCaptures(A, B) {
  const bad = { sizeMismatch: [A.w, A.h, B.w, B.h] };
  if (A.w !== B.w || A.h !== B.h) return bad;
  const W = A.w, H = A.h, N = W * H, a = A.med, b = B.med, k = W / 1055;
  const mask = new Uint8Array(N), d = new Int16Array(N); let cmp = 0, movA = 0, movB = 0;
  for (let i = 0; i < N; i++) {
    const sa = A.spread[i] > SPREAD_MAX, sb = B.spread[i] > SPREAD_MAX; if (sa) movA++; if (sb) movB++;
    if (sa || sb) continue;
    mask[i] = 1; cmp++;
    const o = i * 3; d[i] = Math.max(Math.abs(a[o] - b[o]), Math.abs(a[o + 1] - b[o + 1]), Math.abs(a[o + 2] - b[o + 2]));
  }
  const g = (x) => {
    const L = new Float32Array(N); let m = 0, ch = 0;
    for (let i = 0, o = 0; i < N; i++, o += 3) { L[i] = 0.299 * x[o] + 0.587 * x[o + 1] + 0.114 * x[o + 2]; m += L[i]; ch += Math.max(x[o], x[o + 1], x[o + 2]) - Math.min(x[o], x[o + 1], x[o + 2]); }
    m /= N; ch /= N;
    let sd = 0, lap = 0, hf = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; sd += (L[i] - m) * (L[i] - m);
      lap += Math.abs(L[i - 1] + L[i + 1] + L[i - W] + L[i + W] - 4 * L[i]);
      const bl = (L[i - 1] + L[i + 1] + L[i - W] + L[i + W] + L[i - W - 1] + L[i - W + 1] + L[i + W - 1] + L[i + W + 1] + L[i]) / 9; hf += (L[i] - bl) * (L[i] - bl);
    }
    const kk = (W - 2) * (H - 2);
    return { lum: m, sd: Math.sqrt(sd / kk), chroma: ch, lap: lap / kk, hf: Math.sqrt(hf / kk) };
  };
  const GA = g(a), GB = g(b), rel = (x, y) => Math.abs(y - x) / Math.max(1e-6, Math.abs(x));
  let mad = 0, p40 = 0;
  for (let i = 0; i < N; i++) { if (!mask[i]) continue; mad += d[i]; if (d[i] > 40) p40++; }
  mad /= Math.max(1, cmp); p40 = p40 / Math.max(1, cmp) * 100;
  // ảnh tích phân của độ lệch, của tập điểm được so và của tập điểm lệch > 40 → tổng lệch / số điểm được so / số điểm lệch > 40 của mọi vùng
  const WW = Math.max(8, Math.round(80 * k)), WH = Math.max(6, Math.round(60 * k)), ST = Math.max(2, Math.round(8 * k));
  const is = new Float64Array((W + 1) * (H + 1)), im = new Int32Array((W + 1) * (H + 1)), i40 = new Int32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let rs = 0, rm = 0, r4 = 0; for (let x = 0; x < W; x++) { const i = y * W + x; rs += d[i]; rm += mask[i]; if (d[i] > 40) r4++; is[(y + 1) * (W + 1) + x + 1] = is[y * (W + 1) + x + 1] + rs; im[(y + 1) * (W + 1) + x + 1] = im[y * (W + 1) + x + 1] + rm; i40[(y + 1) * (W + 1) + x + 1] = i40[y * (W + 1) + x + 1] + r4; } }
  const box = (T, x0, y0, w, h) => T[(y0 + h) * (W + 1) + x0 + w] - T[y0 * (W + 1) + x0 + w] - T[(y0 + h) * (W + 1) + x0] + T[y0 * (W + 1) + x0];
  // độ lệch làm mờ bằng hộp ~9×9 điểm (trên lưới bước 3): vệt mảnh — chim, thuyền, vệt ở chân trời — còn lại rất nhỏ,
  // còn một VẬT đặc cỡ ≥ 60×45 điểm ảnh thì gần như giữ nguyên độ lệch
  const GS = 3, R9 = Math.max(2, Math.round(4 * k)), gw = Math.ceil(W / GS), gh = Math.ceil(H / GS), iB = new Float64Array((gw + 1) * (gh + 1));
  for (let gy = 0; gy < gh; gy++) {
    let row = 0;
    for (let gx = 0; gx < gw; gx++) {
      const x = gx * GS, y = gy * GS, x0 = Math.max(0, x - R9), x1 = Math.min(W, x + R9 + 1), y0 = Math.max(0, y - R9), y1 = Math.min(H, y + R9 + 1);
      const t = box(im, x0, y0, x1 - x0, y1 - y0);
      row += t ? box(is, x0, y0, x1 - x0, y1 - y0) / t : 0;
      iB[(gy + 1) * (gw + 1) + gx + 1] = iB[gy * (gw + 1) + gx + 1] + row;
    }
  }
  const boxB = (x0, y0, w, h) => iB[(y0 + h) * (gw + 1) + x0 + w] - iB[y0 * (gw + 1) + x0 + w] - iB[(y0 + h) * (gw + 1) + x0] + iB[y0 * (gw + 1) + x0];
  let wmean = 0, w40 = 0;
  for (let y0 = 0; y0 + WH <= H; y0 += ST) for (let x0 = 0; x0 + WW <= W; x0 += ST) {
    if (!box(im, x0, y0, WW, WH)) continue;
    const gx0 = Math.ceil(x0 / GS), gx1 = Math.min(gw, Math.floor((x0 + WW) / GS)), gy0 = Math.ceil(y0 / GS), gy1 = Math.min(gh, Math.floor((y0 + WH) / GS));
    if (gx1 > gx0 && gy1 > gy0) { const m = boxB(gx0, gy0, gx1 - gx0, gy1 - gy0) / ((gx1 - gx0) * (gy1 - gy0)); if (m > wmean) wmean = m; }
    const c = box(i40, x0, y0, WW, WH); if (c > w40) w40 = c;
  }
  return { sizeMismatch: null, w: W, h: H, cmp: cmp / N, movA: movA / N, movB: movB / N,
    lum: rel(GA.lum, GB.lum), sd: rel(GA.sd, GB.sd), chroma: rel(GA.chroma, GB.chroma), lap: rel(GA.lap, GB.lap), hf: rel(GA.hf, GB.hf),
    g: { A: GA, B: GB }, mad, p40, w40, w40cap: WW * WH, wmean };
}
/** ngưỡng «hai gói khung giống nhau» — hiệu chỉnh trên ảnh thật 13/12 (cùng góc bắt hai lần):
 *      sàn nhiễu: lệch trung bình 0,6–1,3/255 · điểm lệch > 40: 0–0,13 % · vùng 80×60: tới 43/4800 điểm lệch > 40
 *      · số toàn cục (sáng / tương phản / bão hoà / nét / cao tần) lệch ≤ 0,6 %.
 *    Thứ luôn đổi giữa hai lần bắt khác nhau dù đã ghim giờ + pha hoạt ảnh (người / chim / thuyền đi lại, vệt ở
 *      chân trời): lệch trung bình cả ảnh tới ~1,3/255, điểm lệch > 40 tới ~0,06 %, một vùng 80×60 có tới
 *      ~250 điểm lệch > 40 — ngưỡng bên dưới cao gấp 2–8 lần.
 *    Đột biến thử trên chính ảnh thật (thêm vào ảnh sau): sáng +3 % → lệch trung bình 4,7–5,9 · bão hoà −20 % →
 *      3,3–4,4 (bão hoà −21 %) · mờ σ=0,6 → 2,9–4,3 (nét −51 %) · vẽ 0,8× rồi phóng lại → 4,6–7,4 (nét −47 %) ·
 *      nửa độ phân giải → 5,1–8,1 (nét −71 %) — đều vượt ngưỡng.
 *    So hai lần GHÉ CÙNG MỘT NƠI cách nhau vài phút (a-04, ảnh thật 13/12): dải chân trời xa (sương / mây nhích
 *      chậm) làm một vùng 80×60 lệch trung bình tới 12,3–12,6/255 nhưng lệch CÓ DẤU chỉ 1,7 (nhấp nháy hai chiều,
 *      14 % cùng chiều — không phải vật), và có vùng sáng / tối đồng đều tới 7,0 → ngưỡng «vùng lệch trung bình»
 *      đặt 20 (chỉ dùng bắt VẬT TOÁN BỘ chìm hẳn). Vật giả xoá đi rồi đo lại trên chính ảnh đó: 40×40 điểm ảnh
 *      tương phản 40 → vùng lệch trung bình 9,9, 736 điểm > 40 (4800) — KHÔNG vượt; 80×80 tương phản 60 → 43–89.
 *      ⇒ phép so ảnh bắt được vật có ≥ ~800 điểm ảnh lệch > 40/255 hoặc toàn khối chìm ≥ 96.000 điểm×mức;
 *      vật nhỏ hơn / nhạt hơn phải do phép đếm lượng vẽ (frameStats) bắt. */
export const LIM = { LUM: 0.015, SD: 0.04, CHROMA: 0.08, LAP: 0.10, HF: 0.10, MAD_K: 3, MAD_MIN: 3.0, P40_K: 8, P40_MIN: 0.5, W40_K: 2.5, W40_MIN: 800, WMEAN_K: 2.5, WMEAN_MIN: 20, CMP_MIN: 0.5, MOV_DIFF: 0.10 };
const pct = (x, d = 2) => `${(x * 100).toFixed(d)} %`;
/** kết luận «giống nhau» từ các số đo của compareCaptures. floor = số đo của hai lần bắt CÙNG GÓC trong cùng một lần
 *  chạy (sàn nhiễu của chính mã): ngưỡng lan toả = max(hệ số × sàn, mức tuyệt đối nhỏ nhất). Trả { ok, why } */
export function judge(m, floor = null) {
  if (m.sizeMismatch) return { ok: false, why: [`cỡ khung vẽ khác (${m.sizeMismatch.join('×')}) — độ phân giải khung hình đã đổi`] };
  const why = [];
  if (m.cmp < LIM.CMP_MIN) why.push(`chỉ ${pct(m.cmp, 1)} điểm ảnh đứng yên trong cả hai lần bắt — cảnh không đứng yên, không so được`);
  if (m.movB > m.movA + LIM.MOV_DIFF) why.push(`${pct(m.movB - m.movA, 1)} màn hình lúc nhích lúc yên / nhấp nháy ở ảnh sau trong khi ảnh trước đứng yên`);
  if (m.lum > LIM.LUM) why.push(`độ sáng cả ảnh đổi ${pct(m.lum)}`);
  if (m.sd > LIM.SD) why.push(`tương phản cả ảnh đổi ${pct(m.sd)}`);
  if (m.chroma > LIM.CHROMA) why.push(`độ bão hoà màu đổi ${pct(m.chroma)}`);
  if (m.lap > LIM.LAP || m.hf > LIM.HF) why.push(`độ nét đổi: nét ${pct(m.lap)}, chi tiết nhỏ ${pct(m.hf)} — mờ đi / vẽ ở độ phân giải thấp hơn`);
  const limMad = Math.max(LIM.MAD_K * (floor?.mad || 0), LIM.MAD_MIN), limP40 = Math.max(LIM.P40_K * (floor?.p40 || 0), LIM.P40_MIN);
  const limW40 = Math.max(LIM.W40_K * (floor?.w40 || 0), LIM.W40_MIN), limWm = Math.max(LIM.WMEAN_K * (floor?.wmean || 0), LIM.WMEAN_MIN);
  if (m.mad > limMad) why.push(`thay đổi lan toả: lệch trung bình ${m.mad.toFixed(2)}/255 > ${limMad.toFixed(2)}`);
  if (m.p40 > limP40) why.push(`${m.p40.toFixed(3)} % điểm ảnh đổi khác hẳn (> 40/255) > ${limP40.toFixed(2)} %`);
  if (m.w40 >= limW40) why.push(`một vùng 80×60 điểm ảnh có ${m.w40} điểm lệch > 40 (cho phép < ${Math.round(limW40)}) — vật lớn đổi mất / xuất hiện`);
  if (m.wmean >= limWm) why.push(`một vùng 80×60 điểm ảnh lệch trung bình ${m.wmean.toFixed(1)}/255 (cho phép < ${limWm.toFixed(1)}) — vật to đổi mất / xuất hiện`);
  return { ok: why.length === 0, why };
}
/** một dòng tóm tắt các số đo */
export const fmtCmp = (m) => m.sizeMismatch ? `khác cỡ ${m.sizeMismatch.join('×')}` : `điểm được so ${pct(m.cmp, 1)} (đang nhích ${pct(m.movA, 1)} → ${pct(m.movB, 1)}) · toàn ảnh: sáng ${pct(m.lum)}, tương phản ${pct(m.sd)}, bão hoà ${pct(m.chroma)}, nét ${pct(m.lap)} · điểm được so: lệch trung bình ${m.mad.toFixed(2)}/255, > 40: ${m.p40.toFixed(3)} % · vùng 80×60 nhiều nhất: ${m.w40} điểm lệch > 40 (của ${m.w40cap}), lệch trung bình ${m.wmean.toFixed(1)}/255`;
export const fmtFloor = (f) => f ? `sàn nhiễu (cùng góc bắt hai lần): lệch trung bình ${f.mad.toFixed(2)}/255 · > 40: ${f.p40.toFixed(3)} % · vùng 80×60: ${f.w40} điểm lệch > 40, lệch trung bình ${f.wmean.toFixed(1)}/255` : 'không có sàn nhiễu';

/** điểm không trong suốt (0–1) và số màu (lượng tử 4 bit mỗi kênh) của một ảnh thô RGBA (mảng 0–255, w×h×4) */
export function imageGuard(arr) {
  let opaque = 0; const colors = new Set();
  for (let i = 0; i < arr.length; i += 4) { if (arr[i + 3] > 8) opaque++; colors.add(((arr[i] >> 4) << 8) | ((arr[i + 1] >> 4) << 4) | (arr[i + 2] >> 4)); }
  return { opaque: opaque / (arr.length / 4), colors: colors.size };
}
/** tỉ lệ điểm (0–1) khác nhau (kênh lệch lớn nhất > diff) giữa hai ảnh thô RGBA cùng cỡ */
export function changedFrac(a, b, diff = 40) {
  if (!a || !b || a.length !== b.length) return 1;
  let ch = 0;
  for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d > diff) ch++; }
  return ch / (a.length / 4);
}
/** trung vị theo điểm ảnh của các khung thu nhỏ (mảng RGBA) */
export function medianThumb(thumbs) {
  const n = thumbs[0].length, mid = thumbs.length >> 1, out = new Array(n), col = new Array(thumbs.length);
  for (let i = 0; i < n; i++) { for (let f = 0; f < thumbs.length; f++) col[f] = thumbs[f][i]; col.sort((x, y) => x - y); out[i] = col[mid]; }
  return out;
}

/**
 * MÁY XEM TỪNG KHUNG HÌNH THẬT (chạy qua initScripts, sau PRESERVE_SRC) — mỗi khung hình game vẽ, thu khung
 * trên màn hình về w×h điểm rồi so với ảnh MẪU (trung vị ~2 s):
 *   · score = tỉ lệ điểm lệch > diff/255 so với mẫu của cả khung;
 *   · block = 1 nếu có MỘT khối blk×blk điểm của ảnh thu (stride bước dời) có ≥ frac điểm lệch — bắt vật cỡ
 *     blk×5 điểm ảnh của canvas 1055×383 (≈ blk×4 điểm ảnh màn hình 844×307) nháy đúng một khung; khi bật
 *     `fine` (cạnh khối nhỏ hơn, mặc định tắt) thì thêm khối fine×fine (bước fineStride) cùng ngưỡng frac — khối 4×4
 *     ≈ 16×16 điểm ảnh màn hình: bắt vật nhỏ nhưng ĐẶC. Khối nhỏ chỉ tính trên điểm mà (1) lệch mẫu > diff, (2) lệch
 *     KHUNG LIỀN TRƯỚC cũng > diff (đổi ĐỘT NGỘT — vật vừa mất / vừa hiện) và (3) không thuộc bản đồ điểm đang nhích
 *     (S.setMoving — điểm đổi > 12/255 trong gói mẫu ~2 s, đã mở rộng): tán lá lay theo gió trôi CHẬM so với mẫu —
 *     mỗi khung chỉ nhích chút nên không thoả (2) — mà không phải vật nháy (đo 13/12 ở tiên phủ 290: chỉ so với
 *     mẫu thì 30…578/2400 khung báo nhầm ở mép tán cây); khung ĐẦU sau khi bật máy xem không có khung liền trước
 *     nên không xét khối nhỏ; vật thưa / mảnh — cột, cành — dấu chân dưới ~16×16 điểm ảnh thì không bắt được;
 *   · calls / tris = số đo của chính game cho MỘT khung vẽ trọn (renderer.frameStats), đọc KHÔNG kèm lượt đổ
 *     bóng (game tự thưa nhịp bóng khi máy chậm) rồi trả lại trạng thái bóng — mỗi khung bị vẽ thêm một lần.
 * Vòng lặp của máy xem đăng ký ở init script nên chạy TRƯỚC vòng lặp của game trong mỗi khung: nó đọc khung
 * game vừa vẽ ở khung trước. S.sync() đánh dấu «khung đang nằm trên canvas là khung cũ, bỏ».
 *
 * KÊNH TẬP VẬT ĐƯỢC VẼ MỖI KHUNG (S.ds — bật bằng S.dsReset() từ monStart) — KHÔNG phụ thuộc cỡ điểm ảnh. So ảnh
 * chỉ bắt vật để lại dấu chân ≥ ~16×16 điểm ảnh đặc; ở góc trước sân tiên phủ 290 (a-16) phần lớn vật rất nhỏ: người soát
 * đếm 774 vật «trong khung nhìn», giấu từng vật đúng một khung thì 657 vật đổi 0 điểm ảnh của ảnh thu, 58 vật đổi 1–3
 * điểm, 20 vật đổi 4–9 → phép so ảnh gắn cờ 0/20. Engine thực tế vẽ 317 vật mỗi khung ở góc ấy (1.600–1.604 ở sân Sơn Môn).
 * Vì thế ghi lại đúng TẬP VẬT mà engine vẽ ở từng khung của game: bọc renderer.renderBufferDirect (three.js r170:
 * mọi lệnh vẽ một vật của cảnh đều qua đây — vật bị giấu (visible = false), bị loại khỏi khung nhìn, đổi lớp, vật
 * liệu ẩn thì KHÔNG qua) và renderer.render (để chỉ tính lệnh vẽ bằng camera của THẾ GIỚI — không tính bước hậu kỳ,
 * lượt đổ bóng, lượt quét môi trường có vật liệu ghi đè). Mỗi khung (sau khi game vẽ xong — móc renderer.frame):
 *   · still = 1 nếu camera ở đúng tư thế khung liền trước (ma trận thế giới + ma trận chiếu);
 *   CHỈ vật phát lệnh vẽ THẬT SỰ mới nằm trong tập vẽ (14/12): InstancedMesh 0 bản sao, hình học instanced 0 bản sao, drawRange rỗng — engine
 *   trở về ngay ở renderInstances / renderTriangles, không vẽ gì — không tính. Vì thế «tắt instancing» (count = 0) đúng một khung của một
 *   vật đang hiện là vật biến mất khỏi tập vẽ (luật 1 khi đã vẽ liên tiếp ≥ K khung; luật 2 khi vẽ lại). Ở góc trước sân phủ 290 engine gọi
 *   lệnh vẽ 317 vật nhưng chỉ 285 vật thật sự vẽ (32 vật 0 bản sao) — đếm cả 32 vật ấy thì giấu chúng không có gì để bắt.
 *   · LUẬT 1 «BIẾN MẤT»: vật có trong tập vẽ của khung liền trước — đã vẽ LIÊN TIẾP ≥ K (30) khung với tư thế không đổi — mà
 *     khung này không có, góc nhìn vẫn đứng yên → một lần bị bỏ vẽ (chớp đúng một khung, bị gỡ rồi dựng lại ở khung sau
 *     thành vật MỚI ở khung SAU, hay mất hẳn). KHÔNG tính khi ở ĐÚNG khung vật biến mất đã có vật MỚI (khung trước chưa có)
 *     nằm đúng chỗ nó (khung bao thế giới: bán kính chênh ≤ 1/3, tâm lệch ≤ max(1 m, nửa bán kính nhỏ hơn)) — engine ĐỔI VẬT
 *     (mã cũ: instanceModel nâng bộ «lib_lantern:vis» lên «…:hi» — assets.js gỡ bộ cũ, thêm bộ mới trong cùng một nhịp; dò
 *     13/12 23:27 ở Sơn Môn: 3 lần), ảnh không mất gì → đếm riêng, không kết luận.
 *     «Tư thế không đổi» = 24 số (ma trận thế giới, khung bao, drawRange / số vật con) BẰNG NHAU
 *     chính xác — thử cho chịu nhiễu (≤ 0,01 mm) thì ở chính mã cũ gắn cờ oan 3 lần «lib_lantern:vis» (biểu tượng instanced của
 *     đèn lồng chỉ sống 40–44 khung rồi được engine thay bằng biểu tượng khác — đổi vật, ảnh không mất gì; dò 13/12 23:19).
 *     Vật tự nhích (đi, quay, phóng; khung bao bị tính lại mỗi khung) thì tư thế đổi nên đồng hồ «liên tiếp» lập lại → không
 *     tính ở luật này (luật 3);
 *     vật mới xuất hiện chưa ≥ K khung → không tính (hiệu ứng một nháy của game);
 *   · LUẬT 2 «VẼ – BỎ – VẼ LẠI»: vật chưa liên tiếp ≥ K khung, được vẽ lại ở khung f sau ≥ 1 khung không được vẽ, đúng tư
 *     thế lần vẽ trước (ma trận thế giới, khung bao, drawRange / số vật con), góc nhìn đứng yên suốt.
 *     Vật rời khung nhìn hẳn rồi không quay lại (luật 1 không bắt vì chưa liên tiếp ≥ K khung) → không tính.
 *   · LUẬT 3 «VẬT ĐANG DI CHUYỂN: VẼ – BỎ – VẼ LẠI» (dò 13/12 23:04 ở phủ 290: 6/317 vật được vẽ đang nhích mỗi khung; ở sân
 *     Sơn Môn 70/1612): vật được vẽ lại ở khung f sau đúng DS_MG (1) khung không được vẽ, tư thế mới cách tư thế lần vẽ trước đúng bằng
 *     chuyển động của chính nó (nhích ≤ (số khung bỏ + 1) × nhích mỗi khung của vật × 5, tính từ các khung liền trước khi bị
 *     bỏ), khung bao của vật nằm HẲN TRONG khung nhìn ở cả hai lúc (cách mép ≥ 1 m và ≥ nửa bán kính — loại vật lội ra vào
 *     mép khung nhìn nên engine bỏ vẽ có chủ ý), góc nhìn đứng yên suốt. Chỉ tính khi bỏ ĐÚNG MỘT khung: ở chính mã cũ, Sơn Môn,
 *     có tới 22 lần «vật đang chuyển động tắt 2–1166 khung rồi bật lại tiếp tục đi» (vật bị che / ra khỏi vùng hiển thị có
 *     chủ ý — ảnh không nháy; dò 13/12 23:19, 23:27, 23:35). Vật đang di chuyển mà mất hẳn (không vẽ lại) không phân biệt được với «vật
 *     tự đi khỏi tầm nhìn / hiệu ứng kết thúc» → không tính.
 *   · LUẬT 4 «GỠ RỒI DỰNG LẠI» (sửa tiêu chuẩn vòng 2, 14/12 — lỗ người soát vòng 1 §5; siết vòng 3, 16/12 — 2 khe người soát vòng 2 §5):
 *     vật ĐỨNG YÊN đã vẽ ≥ DS_G khung (DS_G = 1 từ vòng 3 — trước đây 2; khe M34: vật chỉ vẽ đúng MỘT khung rồi bị gỡ có run = 1 < 2 nên
 *     thoát hoàn toàn — không pend, không đếm) rời tập vẽ ở khung f0 khi góc nhìn đứng yên, KHÔNG có vật nào nằm ngay chỗ nó ở
 *     chính khung ấy, và ở một khung f sau đó (f0 < f ≤ f0 + DS_RB (30), góc nhìn đứng yên suốt) có một id LẦN ĐẦU được vẽ nằm ĐÚNG chỗ cũ
 *     (ma trận thế giới sai khác từng số ≤ 1e-6 tương đối, hoặc khung bao thế giới cùng chỗ — samePlace) mang CÙNG hình học + CÙNG vật liệu
 *     → tính MỘT lần bị bỏ vẽ (số khung thiếu = f − f0); mang KHÁC hình học / vật liệu → CŨNG TÍNH MỘT lần bị bỏ vẽ (từ vòng 3 — trước đây chỉ
 *     đếm `swapGap` để in mà không xét, khe M33a: đột biến dựng lại bằng geometry.clone() + material.clone() cho cùng ảnh nháy vẫn XANH 18/0 / 15/0).
 *     Vì sao: đột biến «cứ 24 khung gỡ 1 trong 4 vật đứng yên, khung sau dựng Mesh MỚI cùng
 *     geometry + material + tư thế» làm mỗi vật thiếu đúng một khung mỗi 24 khung — vật cũ không bao giờ đủ 30 khung liền (luật 1 bỏ qua), id thì
 *     mới (luật 2 bỏ qua): trước khi có luật 4, a-16 XANH 18/0 dù 446 lần gỡ–dựng lại, a-05 XANH 15/0 dù 107 lần (đo 14/12, xem a-05 / a-16).
 *     Quá DS_RB khung không có id mới nào tới chỗ → «mất hẳn», KHÔNG tính, chỉ đếm `lost` (ngoại lệ «vật mới xuất hiện chưa ≥ K khung» còn lại
 *     của phép đo — không phân biệt được với hiệu ứng một nháy / cảnh đang nạp của game) — số in ở dòng kết.
 *     GIỚI HẠN CÒN LẠI, KHAI BÁO (từ vòng 3): gỡ rồi dựng lại sau hơn DS_RB khung khi vật cũ đã vẽ < K khung; vật ĐANG DI CHUYỂN bị gỡ rồi
 *     dựng lại thành id mới.
 *   Lần vẽ RIÊNG để đọc số đo (renderer.frameStats — mỗi 5 khung) KHÔNG được tính vào tập vẽ: khoá 13/12, đột biến giấu một
 *   vật đúng một khung vào đúng những khung trùng lần đọc (20 là bội của 5) thì vật vẫn được vẽ ở lần vẽ riêng ấy → nếu
 *   gộp vào tập vẽ thì kênh tập vật bỏ sót toàn bộ (pha A: 0/133 lần) — loại lần vẽ riêng ra thì thấy hết.
 *   LƯỢNG VẼ TỪNG KHUNG THEO TẬP VẬT (WS / DS.stats → S.wcalls, S.wverts; thêm 14/12): ở mỗi lệnh vẽ ghi thêm số tam giác lệnh đó đặt ra
 *   ((số đỉnh của drawRange / 3) × số vật con — đếm như engine.stat của engine), cộng cho cả khung → mỗi khung của game có một số đo
 *   lệnh vẽ một vật / tam giác, đọc ở MỌI khung mà không phải vẽ thêm lần nào. Vì sao: kênh số đo của game (renderer.frameStats) chỉ đọc
 *   mỗi 5 khung nên «vẽ thiếu theo lô» ngắn nằm trọn giữa hai lần đọc (vd chu kỳ 20 khung, thiếu ở khung 11–14) không lần nào bị lấy mẫu
 *   (người soát: 125 lần giấu đúng một khung → «thấp nhất 315/315»). Số đo này KHÔNG kèm lượt đổ bóng và hậu kỳ (ổn định cả khi
 *   game thưa nhịp bóng), còn số đo của game thì kèm — hai kênh giữ ngưỡng riêng (cùng sàn nhiễu của chính lần đo).
 * window.__hqAccMon: { on, collect, ref, scores, blocks, calls, verts, wcalls, wverts, at, errs, read, worst, worstThumb, thumbs, sync,
 *                 ds, dsCur, dsReset, dsEnd, dsPush }   (ds: { n, size, still, stats, stillRun, gone, blink, gap, move, swap, rebuild, swapGap, lost, lostAt, maxGap, ev, cut })
 */
export function monitorSrc({ w = 211, h = 77, blk = 8, stride = 4, frac = 0.6, diff = 40, tol = 0.02, statsEvery = 1, fine = 0, fineStride = 1, dsK = 0, dsMk = 5, dsMg = 1, dsG = 0, dsRb = 30, dsMt = 1e-6 } = {}) {
  return `(() => {
  const W = ${w}, H = ${h}, BLK = ${blk}, ST = ${stride}, FR = ${frac}, DF = ${diff}, SE = ${statsEvery}, TL = ${tol}, B2 = ${fine}, ST2 = ${fineStride};
  const off = document.createElement('canvas'); off.width = W; off.height = H;
  const g = off.getContext('2d', { willReadFrequently: true });
  const S = (window.__hqAccMon = { on: false, collect: false, ref: null, scores: [], blocks: [], coarse: [], fine: [], calls: [], verts: [], wcalls: [], wverts: [], at: [], fr: [], rendered: 0, errs: 0, read: 0, worst: -1, worstThumb: null, flag: 0, thumbs: [] });
  const D = { calls: 0 };
  S.sync = () => { D.calls = 0; dsCut(); };
  // ── kênh TẬP VẬT ĐƯỢC VẼ MỖI KHUNG (xem chú thích monitorSrc) ──
  const DS_K = ${dsK};   // «đã vẽ liên tiếp» = ≥ DS_K khung với tư thế không đổi (30 khung ≈ 0,5 s ở 60 khung/s, 2 s ở 15 khung/s)
  // LUẬT 4 «GỠ RỒI DỰNG LẠI» (vòng 2 sửa tiêu chuẩn, 14/12; siết vòng 3, 16/12 — 2 khe của lượt soát vòng 2): vật đứng yên đã vẽ ≥ DS_G khung
  // (DS_G = 1 từ vòng 3 — trước đây 2; chưa ≥ DS_K — đủ rồi thì luật 1 đã tính lúc nó biến mất)
  // rời tập vẽ, rồi trong ≤ DS_RB khung sau có id LẦN ĐẦU được vẽ ĐÚNG chỗ cũ (ma trận thế giới sai khác từng số ≤ DS_MT
  // tương đối, hoặc khung bao thế giới nằm đúng chỗ — samePlace) mang CÙNG hình học + CÙNG vật liệu (đếm rebuild) hay KHÁC hình học / vật liệu
  // (đếm swapGap — cũng tính, khe M33a) → một lần bị bỏ vẽ. DS_G = 0 → tắt luật (DS_K0 = DS_K: y như trước vòng 2).
  const DS_G = ${dsG}, DS_RB = ${dsRb}, DS_MT = ${dsMt}, DS_K0 = DS_G ? Math.min(DS_G, DS_K) : DS_K;
  const DS = (S.ds = { on: false, hook: 0, n: 0, size: [], still: [], stats: [], stillRun: 0, blink: 0, gap: 0, maxGap: 0, gone: 0, move: 0, swap: 0, rebuild: 0, swapGap: 0, lost: 0, lostAt: [], ev: [], cam: null, camRef: null });
  S.dsCur = new Map(); S.dsPrev = null;
  const WS = { calls: 0, tris: 0 };   // lượng vẽ TỪNG KHUNG tính từ chính các lệnh vẽ của tập vật: số lệnh vẽ một vật, số tam giác (xem dsPush)
  const objs = [], ids = new WeakMap(), pose = new Map(), lastAt = new Map();
  const camNow = new Float64Array(32), camPrev = new Float64Array(32); let havePrev = false;
  const near = (a, b) => Math.abs(a - b) <= 1e-5;
  const eqCam = () => { for (let i = 0; i < 32; i++) if (!near(camNow[i], camPrev[i])) return false; return true; };
  const pend = [];   // LUẬT 4: các vật đứng yên (đã vẽ ≥ DS_G, chưa ≥ DS_K khung) vừa rời tập vẽ mà chưa có vật nào thay ngay chỗ, đang chờ xem trong ≤ DS_RB khung có id MỚI tới đúng chỗ không — { id, f = khung đầu tiên vắng mặt, run }
  const sameMat = (a, b) => { for (let i = 0; i < 16; i++) { const d = Math.abs(a[i] - b[i]); if (d > DS_MT * Math.max(1, Math.abs(a[i]), Math.abs(b[i]))) return false; } return true; };   // cùng ma trận thế giới (16 số)
  const dsCut = () => { DS.stillRun = 0; havePrev = false; DS.cut = DS.n; pend.length = 0; };   // góc nhìn vừa đổi (đổi góc) → những vật đang chờ không còn nói được gì
  S.dsReset = () => { DS.on = true; DS.n = 0; DS.size = []; DS.still = []; DS.stats = []; WS.calls = 0; WS.tris = 0; DS.blink = 0; DS.gap = 0; DS.maxGap = 0; DS.ev = []; DS.cam = null; DS.cut = 0; DS.move = 0; DS.swap = 0; lastAt.clear(); S.dsCur = new Map(); dsCut(); S.dsPrev = null; DS.gone = 0; DS.rebuild = 0; DS.swapGap = 0; DS.lost = 0; DS.lostAt = []; for (const st of pose.values()) st.fresh = false; };
  // TƯ THẾ của một lần vẽ một vật (24 số): 0–15 ma trận thế giới · 16 có khung bao riêng không (InstancedMesh…) · 17–20 khung bao
  // (tâm + bán kính — vật con nhích thì khung bao đổi) · 21–22 drawRange (đầu, số) · 23 số vật con / số đỉnh được vẽ
  const NP = 24, DS_MK = ${dsMk}, DS_MV = 1e-4, DS_MG = ${dsMg};   // DS_MK = nhích được phép của vật đang di chuyển (× nhích mỗi khung của chính nó); DS_MV = nhích mỗi khung tối thiểu để coi là «đang di chuyển» (0,1 mm); DS_MG = số khung bị bỏ tối đa mà vẫn tính là nháy
  const samePose = (a, b) => { for (let i = 0; i < NP; i++) if (a[i] !== b[i]) return false; return true; };
  // 6 mặt của khung nhìn (tích ma trận chiếu × nghịch đảo ma trận thế giới của camera — quy tắc Gribb–Hartmann, mỗi mặt đã chuẩn hoá)
  const FM = new Float64Array(16), FP = new Float64Array(24);
  const setPlanes = (cam) => { const pm = cam.projectionMatrix.elements, vm = cam.matrixWorldInverse.elements; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let t = 0; for (let k = 0; k < 4; k++) t += pm[k * 4 + r] * vm[c * 4 + k]; FM[c * 4 + r] = t; } for (let i = 0; i < 6; i++) { const sg = i & 1 ? -1 : 1, ax = i >> 1, q = i * 4; FP[q] = FM[12] + sg * FM[ax]; FP[q + 1] = FM[13] + sg * FM[4 + ax]; FP[q + 2] = FM[14] + sg * FM[8 + ax]; FP[q + 3] = FM[15] + sg * FM[12 + ax]; const L = Math.hypot(FP[q], FP[q + 1], FP[q + 2]) || 1; FP[q] /= L; FP[q + 1] /= L; FP[q + 2] /= L; FP[q + 3] /= L; } };
  // khung bao của vật theo tư thế p → { x, y, z, r } thế giới (out); false nếu không có khung bao
  const sph = (o, p, out) => { let cx = p[17], cy = p[18], cz = p[19], r = p[20]; if (!p[16]) { const g = o.geometry, bs = g && g.boundingSphere; if (!bs) return false; cx = bs.center.x; cy = bs.center.y; cz = bs.center.z; r = bs.radius; } if (!(r > 0) || !Number.isFinite(r)) return false; const sc = Math.max(Math.hypot(p[0], p[1], p[2]), Math.hypot(p[4], p[5], p[6]), Math.hypot(p[8], p[9], p[10])); out[0] = p[0] * cx + p[4] * cy + p[8] * cz + p[12]; out[1] = p[1] * cx + p[5] * cy + p[9] * cz + p[13]; out[2] = p[2] * cx + p[6] * cy + p[10] * cz + p[14]; out[3] = r * sc; return true; };
  // khung bao của vật nằm hẳn trong khung nhìn, cách mọi mặt ≥ max(1 m, nửa bán kính)
  const inside = (o, p) => { if (!sph(o, p, SP1)) return false; const rr = SP1[3] + Math.max(1, 0.5 * SP1[3]); for (let i = 0; i < 6; i++) if (FP[i * 4] * SP1[0] + FP[i * 4 + 1] * SP1[1] + FP[i * 4 + 2] * SP1[2] + FP[i * 4 + 3] < rr) return false; return true; };
  const SP1 = new Float64Array(4), SP2 = new Float64Array(4);
  // hai vật «nằm đúng chỗ nhau»: bán kính chênh ≤ 1/3, tâm lệch ≤ max(1 m, nửa bán kính nhỏ hơn)
  const samePlace = (a, pa, b, pb) => sph(a, pa, SP1) && sph(b, pb, SP2) && Math.max(SP1[3], SP2[3]) <= Math.min(SP1[3], SP2[3]) * 4 / 3 && Math.hypot(SP1[0] - SP2[0], SP1[1] - SP2[1], SP1[2] - SP2[2]) <= Math.max(1, 0.5 * Math.min(SP1[3], SP2[3]));
  let plCam = null;
  const inMotion = (id, st, g) => { let d = 0; const a = st.a, b = st.b; if (!b) return false; for (let i = 0; i < 16; i++) { const t = Math.abs(a[i] - b[i]); if (t > d) d = t; } if (g > DS_MG || d > (g + 1) * st.vPrev * DS_MK + 1e-3) return false; if (plCam !== DS.camRef) { setPlanes(DS.camRef); plCam = DS.camRef; } return inside(objs[id], a) && inside(objs[id], b); };
  // một lệnh vẽ một vật của cảnh bằng camera thế giới: ghi tư thế của vật vào tập vẽ của khung; st.a = tư thế lần vẽ này,
  // st.b = tư thế lần vẽ trước đó (chỉ có nghĩa khi lần này đã đổi: st.ch = true)
  S.dsPush = (cam, o, grp) => {
    if (!DS.on || S.dsOff) return;   // dsOff = đang trong lần vẽ RIÊNG để đọc số đo (frameStats) — không tính vào tập vật của khung
    // vật KHÔNG phát lệnh vẽ nào thì không nằm trong tập vẽ: InstancedMesh 0 bản sao, hình học instanced 0 bản sao, drawRange rỗng —
    // engine trở về ngay ở renderInstances / renderTriangles; «tắt instancing» (count = 0) một khung của vật đang hiện là vật biến mất
    { const g0 = o.geometry; const d0 = g0 ? g0.drawRange : null; const nv0 = !g0 ? 0 : (d0 && Number.isFinite(d0.count) ? d0.count : (g0.index ? g0.index.count : (g0.attributes && g0.attributes.position ? g0.attributes.position.count : 0)));
      const ni0 = o.isInstancedMesh ? o.count : (g0 && g0.isInstancedBufferGeometry ? Math.min(g0.instanceCount, g0._maxInstanceCount !== undefined ? g0._maxInstanceCount : Infinity) : 1);
      if (ni0 === 0 || !(nv0 > 0)) return; }
    let id = ids.get(o); if (id === undefined) { id = objs.length; ids.set(o, id); objs.push(o); pose.set(id, { a: null, b: null, ch: false, run: 0, runLast: 0, v: 0, vPrev: 0, fresh: true }); }   // fresh = id này lần ĐẦU nằm trong tập vẽ (LUẬT 4 đọc ở cuối chính khung ấy rồi xoá cờ)
    const st = pose.get(id), m = o.matrixWorld.elements, bs = o.boundingSphere !== undefined ? o.boundingSphere : null, has = bs ? 1 : 0, dr = o.geometry ? o.geometry.drawRange : null;
    const cnt = o.isInstancedMesh || o.isBatchedMesh ? o.count : dr ? dr.count : -1, str = dr ? dr.start : -1;
    let a = st.a, same = true;
    if (!a) st.a = a = new Float64Array(NP);
    else {
      for (let i = 0; i < 16; i++) if (a[i] !== m[i]) { same = false; break; }
      if (same && a[16] !== has) same = false;
      if (same && has && (a[17] !== bs.center.x || a[18] !== bs.center.y || a[19] !== bs.center.z || a[20] !== bs.radius)) same = false;
      if (same && (a[21] !== str || a[22] !== cnt)) same = false;
      // st.v = nhích mỗi khung của vật (số ma trận đổi nhiều nhất; giảm 10 % sau mỗi khung tư thế không đổi), st.vPrev = giá trị ở lần vẽ trước
      if (!same) { if (!st.b) st.b = new Float64Array(NP); st.b.set(a); let d = 0; for (let i = 0; i < 16; i++) { const t = Math.abs(a[i] - m[i]); if (t > d) d = t; } st.vPrev = st.v; st.v = Math.max(d, st.v * 0.9); }
    }
    for (let i = 0; i < 16; i++) a[i] = m[i];
    a[16] = has; if (has) { a[17] = bs.center.x; a[18] = bs.center.y; a[19] = bs.center.z; a[20] = bs.radius; }
    a[21] = str; a[22] = cnt;
    st.ch = !same; S.dsCur.set(id, st); DS.cam = cam;
    // lượng vẽ lệnh này đặt ra — đếm như engine.stat của chính engine: (số đỉnh được vẽ của drawRange ∩ nhóm / 3) × số vật con
    // (InstancedMesh: count · InstancedBufferGeometry: min(instanceCount, _maxInstanceCount)) — chỉ tính lưới / sprite (điểm, đường không có tam giác)
    const geo = o.geometry;
    if (geo && !o.isLine && !o.isPoints) {
      const d = geo.drawRange, idx = geo.index, tot = idx ? idx.count : (geo.attributes && geo.attributes.position ? geo.attributes.position.count : 0);
      let s0 = d ? d.start : 0, e0 = d && Number.isFinite(d.count) ? d.start + d.count : tot;
      if (grp) { s0 = Math.max(s0, grp.start); e0 = Math.min(e0, grp.start + grp.count); }
      s0 = Math.max(s0, 0); e0 = Math.min(e0, tot);
      const inst = o.isInstancedMesh ? o.count : (geo.isInstancedBufferGeometry ? Math.min(geo.instanceCount, geo._maxInstanceCount !== undefined ? geo._maxInstanceCount : Infinity) : 1);
      if (inst === 0) return;   // vật con 0 bản sao: engine không phát lệnh vẽ nào (renderInstances / renderTriangles trở về ngay) — không tính
      WS.tris += (Math.max(0, e0 - s0) / 3) * (Number.isFinite(inst) ? inst : 1);
    }
    WS.calls++;
  };
  // cuối MỘT KHUNG của game (sau renderer.frame): đối chiếu tập vật được vẽ của khung này với lần vẽ gần nhất của từng vật —
  // vật bị bỏ vẽ ≥ 1 khung liền rồi vẽ lại ĐÚNG tư thế lần vẽ trước (khung giữa không vẽ), khi góc nhìn đứng yên suốt
  // ngay khung vật cũ rời tập vẽ đã có id MỚI cùng hình học + vật liệu + đúng ma trận thế giới nằm trong tập vẽ → engine thay vật trong cùng một khung (không thiếu khung nào)
  const freshSame = (oid, st, cur) => { const po = objs[oid]; for (const [nid, ns] of cur) { if (ns.fresh && po.geometry && objs[nid].geometry === po.geometry && objs[nid].material === po.material && sameMat(st.a, ns.a)) return true; } return false; };
  S.dsEnd = () => {
    const cur = S.dsCur; S.dsCur = new Map(); const cam = DS.cam; DS.cam = null;
    const prev = S.dsPrev; S.dsPrev = cur;
    if (!DS.on) return;
    const f = DS.n; DS.n++;
    // lượng vẽ của khung game vừa vẽ xong (tính từ các lệnh vẽ của tập vật — đọc ở MỌI khung, không cần vẽ thêm lần nào)
    DS.stats.push(WS.calls ? [WS.calls, WS.tris] : null); WS.calls = 0; WS.tris = 0;
    let still = 0;
    DS.camRef = cam;
    if (cam) { camNow.set(cam.matrixWorld.elements); camNow.set(cam.projectionMatrix.elements, 16); if (havePrev && eqCam()) still = 1; camPrev.set(camNow); havePrev = true; }
    DS.stillRun = still ? DS.stillRun + 1 : 0;
    if (!still) pend.length = 0;   // LUẬT 4: góc nhìn vừa nhích / vừa đổi — vật rời tập vẽ lúc ấy có thể chỉ là ra khỏi khung nhìn, danh sách chờ không còn nói được gì
    DS.size.push(cur.size); DS.still.push(still);
    const info = (o) => ({ name: String(o.name || o.type).slice(0, 40), type: o.type, inst: !!o.isInstancedMesh, mat: Array.isArray(o.material) ? o.material.length + ' vật liệu' : String((o.material && (o.material.name || o.material.type)) || '').slice(0, 24), parent: String((o.parent && (o.parent.name || o.parent.type)) || '').slice(0, 24) });
    // luật 1 — BIẾN MẤT: vật có ở tập vẽ của khung liền trước (đã vẽ liên tiếp ≥ K khung, tư thế không đổi) mà khung này
   // không có → một lần «bị bỏ vẽ» (bất kể sau đó vẽ lại hay không — gỡ rồi dựng lại thì là id mới nên luật 2 không thấy; vật cũ chưa đủ DS_K khung thì LUẬT 4 thấy)
    if (prev && still) {
      let news = null;   // các vật có ở khung này mà khung trước chưa có (xây lười — chỉ khi có vật biến mất)
      for (const [id, st] of prev) {
        if (cur.has(id) || st.run < DS_K0) continue;   // DS_K0 = DS_K khi luật 4 tắt (y như trước vòng 2); bật luật 4 thì xét cả vật đứng yên đã vẽ ≥ DS_G khung
        if (news === null) { news = []; for (const [nid, ns] of cur) { if (!prev.has(nid) && ns.a) news.push({ nid, p: ns.a }); } }
        if (news.length && news.some((n) => samePlace(objs[id], st.a, objs[n.nid], n.p))) { if (st.run >= DS_K) DS.swap++; continue; }   // ĐỔI VẬT cùng chỗ trong cùng một khung (nâng / hạ bậc chi tiết) — ảnh không mất gì
        if (st.run >= DS_K) {
          DS.gone++; if (DS.ev.length < 60) DS.ev.push({ f, g: 0, run: st.run, ...info(objs[id]) });
          continue;
        }
        // LUẬT 4 (bước 1) — GỠ RỒI DỰNG LẠI: vật ĐỨNG YÊN đã vẽ ≥ DS_G khung (chưa ≥ DS_K — đủ rồi thì luật 1 đã tính lúc nó biến mất) rời tập vẽ mà KHÔNG có vật nào
        // nằm ngay chỗ nó ở chính khung ấy (engine đổi vật trong cùng một khung — không thiếu khung nào) → xếp vào danh sách chờ, xem trong ≤ DS_RB khung tới có id MỚI tới đúng chỗ không
        if (DS_G && !freshSame(id, st, cur)) pend.push({ id, f, run: st.run });   // f = khung ĐẦU TIÊN vật vắng mặt
      }
    }
    // LUẬT 4 (bước 2) — GỠ RỒI DỰNG LẠI: id LẦN ĐẦU được vẽ ở khung này tới đúng chỗ của một vật đang chờ (vật ấy vắng mặt từ khung pend.f tới khung trước đó, góc nhìn đứng yên
    // suốt — những khung góc nhìn nhích thì danh sách chờ đã bị xoá ở trên). Cùng hình học + vật liệu (và đúng ma trận thế giới hoặc đúng chỗ) → vật đó bị GỠ RỒI DỰNG LẠI thành vật MỚI:
    // tính MỘT lần bị bỏ vẽ, số khung thiếu = f − pend.f (DS.rebuild). Khác hình học / vật liệu (đổi bậc chi tiết mà có khung trống) → CŨNG TÍNH MỘT lần bị bỏ vẽ,
    // đếm DS.swapGap (vòng 3, 16/12 — khe M33a; trước đây KHÔNG tính, chỉ in). Quá DS_RB khung không có id mới nào tới chỗ → «mất hẳn»: KHÔNG tính (ngoại lệ còn lại), chỉ đếm DS.lost để in ra.
    // Một id mới chỉ khớp MỘT vật đang chờ — ưu tiên vật rời tập vẽ gần nhất.
    if (DS_G && pend.length) {
      for (let i = pend.length - 1; i >= 0; i--) if (f - pend[i].f > DS_RB) { pend.splice(i, 1); DS.lost++; if (DS.lostAt.length < 400) DS.lostAt.push(f); }
      if (still) for (const [nid, ns] of cur) {
        if (!ns.fresh) continue;
        const o = objs[nid];
        for (let i = pend.length - 1; i >= 0; i--) {
          const p = pend[i]; if (p.f >= f) continue;
          const q = pose.get(p.id), po = objs[p.id];
          if (!q || !q.a) continue;
          const place = samePlace(po, q.a, o, ns.a), same = !!(po.geometry && po.geometry === o.geometry && po.material === o.material);
          const ident = same && (place || sameMat(q.a, ns.a));   // cùng hình học + vật liệu và đúng chỗ cũ (ma trận thế giới bằng nhau, hoặc khung bao cùng chỗ)
          if (!ident && !place) continue;
          pend.splice(i, 1); const g = f - p.f;
          if (ident) { DS.rebuild++; if (g > DS.maxGap) DS.maxGap = g; } else DS.swapGap++;
          if (DS.ev.length < 60) DS.ev.push({ f, g, run: p.run, rb: 1, pl: ident ? 0 : 1, ...info(o) });
          break;
        }
      }
    }
    for (const [id, st] of cur) {
      const at = lastAt.get(id);
      // luật 2 — VẼ – BỎ – VẼ LẠI: vật mới vẽ lại sau ≥ 1 khung không được vẽ, đúng tư thế lần vẽ trước, góc nhìn đứng yên
      // suốt (vật chưa «liên tiếp ≥ K khung» trước khi bị bỏ — nếu đã liên tiếp ≥ K khung thì luật 1 đã tính lúc nó biến mất)
      if (at !== undefined && still) {
        const g = f - at - 1;   // số khung liền trước đó vật KHÔNG được vẽ
        if (g >= 1 && DS.stillRun >= g + 2) {
          if (st.runLast < DS_K && (!st.ch || samePose(st.a, st.b))) {   // LUẬT 2 — vật đứng yên: vẽ lại đúng tư thế cũ
            if (g === 1) DS.blink++; else { DS.gap++; if (g > DS.maxGap) DS.maxGap = g; }
            if (DS.ev.length < 60) DS.ev.push({ f, g, run: st.runLast, ...info(objs[id]) });
          } else if (st.ch && st.vPrev >= DS_MV && inMotion(id, st, g)) {   // LUẬT 3 — vật đang di chuyển: vẽ lại tiếp tục đúng chuyển động
            DS.move++; if (g > DS.maxGap) DS.maxGap = g;
            if (DS.ev.length < 60) DS.ev.push({ f, g, run: st.runLast, mv: 1, v: st.vPrev, ...info(objs[id]) });
          }
        }
      }
      st.run = at === f - 1 && !st.ch ? st.run + 1 : 1;   // số khung liên tiếp (tính đến khung này) vẽ với tư thế không đổi
      st.runLast = st.run; lastAt.set(id, f); st.fresh = false;
    }
  };
  // bọc engine: renderer.frame (đếm khung + chốt tập vật), renderer.render (camera thế giới), renderer.renderBufferDirect (từng vật)
  const hook = (RG) => {
    if (typeof RG.renderBufferDirect === 'function' && !S.rbd) { S.rbd = true; const g0 = RG.renderBufferDirect; RG.renderBufferDirect = function (camera, scene, geometry, material, object, group) { const M = window.__hqAccMon; if (M.ds.on && object && camera === M.worldCam && !(material && material.visible === false)) M.dsPush(camera, object, group); return g0.call(this, camera, scene, geometry, material, object, group); }; }
    if (typeof RG.render === 'function' && !S.rnd) { S.rnd = true; const h0 = RG.render; RG.render = function (scene, camera) { const M = window.__hqAccMon; const world = !!(M.ds.on && scene && scene.isScene && !scene.overrideMaterial); if (world) M.worldCam = camera; try { return h0.call(this, scene, camera); } finally { if (world) M.worldCam = null; } }; }
  };
  const P = WebGL2RenderingContext.prototype;
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) { const f = P[k]; if (!f) continue; P[k] = function (...a) { D.calls++; return f.apply(this, a); }; }
  const canvas = () => window.__hq?.renderer?.webgl?.domElement || null;
  const ii = new Int32Array((W + 1) * (H + 1)), jj = new Int32Array((W + 1) * (H + 1)), mask = new Uint8Array(W * H), quiet = new Uint8Array(W * H);
  S.setMoving = (arr) => { S.mv = arr ? new Uint8Array(arr) : null; }; // 1 = điểm đang nhích (tính từ gói mẫu) — không xét ở khối nhỏ
  const grab = () => {
    const drew = D.calls; D.calls = 0;
    if (!drew) return;                     // game chưa vẽ khung mới kể từ lần đọc / đánh dấu cuối
    const c = canvas(); if (!c) return;
    // đếm số khung GAME đã vẽ xong (móc renderer.frame) — lần đọc ở đầu nhịp thấy ảnh của khung game vẽ TRƯỚC nhịp
    // này: đổi góc nhìn giữa hai nhịp thì lần đọc kế tiếp vẫn là ảnh góc CŨ; ghi số khung để loại đúng khung ấy
    const RG = window.__hq?.renderer;
    if (RG && !S.wrapped && typeof RG.frame === 'function') { S.wrapped = true; hook(RG.webgl || RG); const f0 = RG.frame; RG.frame = function (...a) { const r = f0.apply(this, a); window.__hqAccMon.rendered++; window.__hqAccMon.dsEnd(); return r; }; }
    try {
      g.drawImage(c, 0, 0, W, H);
      const a = new Uint8ClampedArray(g.getImageData(0, 0, W, H).data);
      S.read++;
      S.fr.push(S.rendered);
      if (S.collect) S.thumbs.push(a);
      let fx = null;
      if (SE && S.read % SE === 0) {
        const R = window.__hq.renderer, sm = R.webgl.shadowMap, au = sm.autoUpdate, nu = sm.needsUpdate;
        sm.autoUpdate = false; sm.needsUpdate = false; S.dsOff = true;   // lần vẽ RIÊNG để đọc số đo KHÔNG được tính vào tập vật của khung (vật bị bỏ vẽ ở khung của game mà vẫn vẽ ở lần đo thì kênh tập vật sẽ bỏ sót)
        try { fx = R.frameStats(); } finally { sm.autoUpdate = au; sm.needsUpdate = nu; S.dsOff = false; }
        D.calls = 0;
      }
      // lượng vẽ của khung game vừa vẽ xong (S.rendered − 1 = chỉ số khung đó), đọc ở MỌI khung — kênh «vẽ thiếu» theo TỪNG khung
      const ws = DS.stats[DS.n - 1]; S.wcalls.push(ws ? ws[0] : null); S.wverts.push(ws ? ws[1] : null);   // DS.n − 1 = khung của game vừa vẽ xong (DS.stats đặt lại cùng lúc với DS.n)
      S.calls.push(fx ? fx.calls : null); S.verts.push(fx ? fx.tris : null); S.at.push(performance.now());
      if (!S.ref) return;
      const b = S.ref; let ch = 0;
      const pv = S.prev; S.prev = a;   // khung liền trước (khung đầu sau khi bật máy xem không có)
      for (let i = 0, j = 0; i < a.length; i += 4, j++) {
        const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
        if (d > DF) { ch++; mask[j] = 1; quiet[j] = S.mv && S.mv[j] ? 0 : (pv && Math.max(Math.abs(a[i] - pv[i]), Math.abs(a[i + 1] - pv[i + 1]), Math.abs(a[i + 2] - pv[i + 2])) > DF ? 1 : 0); } else { mask[j] = 0; quiet[j] = 0; }
      }
      const integral = (m, out) => { for (let x = 0; x <= W; x++) out[x] = 0; for (let y = 0; y < H; y++) { let row = 0; out[(y + 1) * (W + 1)] = 0; for (let x = 0; x < W; x++) { row += m[y * W + x]; out[(y + 1) * (W + 1) + x + 1] = out[y * (W + 1) + x + 1] + row; } } };   // ô = ô PHÍA TRÊN + tổng dòng (bảng tổng tiền tố 2 chiều)
      integral(mask, ii); if (B2) integral(quiet, jj);
      // khối dày nhất: khối BLK×BLK (bước ST) và — nếu bật — khối NHỎ B2×B2 (bước ST2), cùng ngưỡng tỉ lệ điểm lệch FR
      const scan = (T2, Bx, Sx) => { let b = 0; for (let y0 = 0; y0 + Bx <= H; y0 += Sx) for (let x0 = 0; x0 + Bx <= W; x0 += Sx) { const c2 = T2[(y0 + Bx) * (W + 1) + x0 + Bx] - T2[y0 * (W + 1) + x0 + Bx] - T2[(y0 + Bx) * (W + 1) + x0] + T2[y0 * (W + 1) + x0]; if (c2 > b) b = c2; } return b; };
      const coarse = scan(ii, BLK, ST) > FR * BLK * BLK ? 1 : 0, fine = B2 ? (scan(jj, B2, ST2) > FR * B2 * B2 ? 1 : 0) : 0, blk = coarse || fine;
      const score = ch / (W * H);
      S.scores.push(+score.toFixed(4)); S.blocks.push(blk); S.coarse.push(coarse); S.fine.push(fine);
      if ((blk || score > TL) && !S.worstThumb) S.worstThumb = Array.from(a);
      if (blk || score > TL) S.flag = (S.flag || 0) + 1;
      if (score > S.worst) S.worst = score;
    } catch (e) { S.errs++; }
  };
  const tick = () => { requestAnimationFrame(tick); if (!S.on) return; grab(); };
  requestAnimationFrame(tick);
})();`;
}
/** điểm ĐANG NHÍCH của gói mẫu: 1 ở điểm ảnh nào có một kênh đổi hơn `thr` giữa các khung của gói (lá lay, nước chảy,
 *  người đi) — những điểm ấy không được dùng để kết luận «vật nhỏ nháy». Mở rộng thêm `grow` điểm ảnh quanh mỗi điểm
 *  đang nhích (mép tán lá lay theo gió chỉ nhích vượt ra ngoài phạm vi đã thấy trong gói mẫu khi lá ở vị trí cực đoan
 *  — đo 13/12 ở tiên phủ 290: không mở rộng thì 30/2701 khung báo nhầm ở mép tán cây). Trả null nếu gói quá ngắn. */
export function movingMask(thumbs, thr = 12, grow = 2, W = 211, H = 77) {
  if (!Array.isArray(thumbs) || thumbs.length < 4) return null;
  const n = thumbs[0].length, mv = new Uint8Array(n / 4);
  for (let i = 0; i < n; i += 4) {
    let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0;
    for (const t of thumbs) { const r = t[i], g = t[i + 1], b = t[i + 2]; if (r < rMin) rMin = r; if (r > rMax) rMax = r; if (g < gMin) gMin = g; if (g > gMax) gMax = g; if (b < bMin) bMin = b; if (b > bMax) bMax = b; }
    if (rMax - rMin > thr || gMax - gMin > thr || bMax - bMin > thr) mv[i / 4] = 1;
  }
  if (!grow) return mv;
  const out = new Uint8Array(mv.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!mv[y * W + x]) continue;
    for (let dy = -grow; dy <= grow; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -grow; dx <= grow; dx++) { const xx = x + dx; if (xx >= 0 && xx < W) out[yy * W + xx] = 1; } }
  }
  return out;
}
/** bật máy xem: ref = ảnh mẫu (mảng RGBA) hoặc null để chỉ lấy mẫu / đếm; collect = giữ lại từng khung thu nhỏ;
 *  moving = điểm đang nhích (movingMask của gói mẫu) — không xét ở khối nhỏ */
export const monStart = (page, ref = null, collect = false, moving = null) => page.evaluate(([ref, collect, moving]) => { const S = window.__hqAccMon; S.setMoving(moving); S.scores = []; S.blocks = []; S.calls = []; S.verts = []; S.wcalls = []; S.wverts = []; S.at = []; S.fr = []; S.worst = -1; S.worstThumb = null; S.flag = 0; S.thumbs = []; S.ref = ref ? new Uint8ClampedArray(ref) : null; S.collect = collect; S.errs = 0; S.read = 0; S.sync(); S.coarse = []; S.fine = []; S.prev = null; S.dsReset(); S.on = true; }, [ref || null, collect, moving ? Array.from(moving) : null]);
export const monStop = (page) => page.evaluate(() => { const S = window.__hqAccMon; S.on = false; S.ds.on = false; S.collect = false; const D = S.ds; return { scores: S.scores, blocks: S.blocks, coarse: S.coarse, fine: S.fine, calls: S.calls, verts: S.verts, wcalls: S.wcalls, wverts: S.wverts, at: S.at, fr: S.fr, rendered: S.rendered, errs: S.errs, read: S.read, thumbs: S.thumbs.map((t) => Array.from(t)), worstThumb: S.worstThumb, worst: S.worst, flag: S.flag || 0, ds: { hook: (S.wrapped ? 1 : 0) + (S.rbd ? 1 : 0) + (S.rnd ? 1 : 0), n: D.n, size: D.size, still: D.still, blink: D.blink, gap: D.gap, gone: D.gone || 0, move: D.move || 0, swap: D.swap || 0, rebuild: D.rebuild || 0, swapGap: D.swapGap || 0, lost: D.lost || 0, lostAt: D.lostAt || [], maxGap: D.maxGap, cut: D.cut || 0, ev: D.ev } }; });
/** ghi ảnh thô RGBA (mảng số 0–255, w×h×4) ra PNG */
export async function writeRawRgba(arr, w, h, file) {
  const S = await sharp();
  await S(Buffer.from(arr), { raw: { width: w, height: h, channels: 4 } }).png().toFile(file);
  return file;
}
/** hai gói khung chỉ so được với nhau khi game ở cùng một trạng thái vẽ: mọi khung của cả hai gói cùng cỡ khung
 *  (w×h), cùng mức hạ đồ hoạ tự động (degrade) và cùng tỉ lệ điểm ảnh động (dynPR). Trả chuỗi lỗi hoặc null. */
export function stateMismatch(A, B) {
  const sig = (c) => c.w + '×' + c.h + '|' + (c.states || []).map((s) => `${s.degrade}/${s.dynPR}`).join(',');
  const a = sig(A), b = sig(B);
  return a === b ? null : `trạng thái vẽ khác nhau (cỡ khung|mức hạ đồ hoạ tự động/tỉ lệ điểm ảnh động): «${a}» ↔ «${b}»`;
}
/** mọi khung của gói phải ở trạng thái «đứng yên» của game: không tự hạ đồ hoạ theo tải (degrade 0) — Trả chuỗi lỗi hoặc null */
export function stateRest(cap) {
  const bad = (cap.states || []).filter((s) => s.degrade !== 0);
  return bad.length ? `${bad.length}/${(cap.states || []).length} khung ở trạng thái game đang tự hạ đồ hoạ theo tải (degrade ${[...new Set(bad.map((s) => s.degrade))]}, dynPR ${[...new Set(bad.map((s) => s.dynPR))]})` : null;
}
/** ảnh để người xem soi vì sao hai gói khung khác nhau (cùng cỡ — gọi sau compareCaptures): điểm được so mà lệch > 40
 *  tô đỏ, lệch > 16 tô cam, điểm đang nhích (không so) tô đen, còn lại xám theo ảnh sau. Trả Buffer RGB w×h×3 */
export function diffImage(A, B) {
  const N = A.w * A.h, out = Buffer.alloc(N * 3);
  for (let i = 0; i < N; i++) {
    const o = i * 3;
    if (A.spread[i] > SPREAD_MAX || B.spread[i] > SPREAD_MAX) continue;
    const l = Math.round(0.299 * B.med[o] + 0.587 * B.med[o + 1] + 0.114 * B.med[o + 2]);
    const d = Math.max(Math.abs(A.med[o] - B.med[o]), Math.abs(A.med[o + 1] - B.med[o + 1]), Math.abs(A.med[o + 2] - B.med[o + 2]));
    if (d > 40) { out[o] = 255; out[o + 1] = 0; out[o + 2] = 0; }
    else if (d > 16) { out[o] = 255; out[o + 1] = 160; out[o + 2] = 0; }
    else { out[o] = out[o + 1] = out[o + 2] = Math.round(l * 0.5) + 20; }
  }
  return out;
}
export async function saveDiffImage(img, w, h, file) {
  await (await sharp())(img, { raw: { width: w, height: h, channels: 3 } }).png().toFile(file);
  return file;
}
/** ghi ảnh bằng chứng (ảnh trước, ảnh sau, ảnh tô chỗ khác) vào thư mục by chứng của script; trả đường dẫn hoặc null */
async function saveEvidence(name, tag, N, A) {
  try {
    const dir = evidenceDir(name);
    await saveCapture(N, path.join(dir, `${tag}-truoc.webp`)); await saveCapture(A, path.join(dir, `${tag}-sau.webp`));
    if (N.w === A.w && N.h === A.h) await saveDiffImage(diffImage(N, A), N.w, N.h, path.join(dir, `${tag}-khac.png`));
    return dir;
  } catch (e) { return null; }
}
/** một điều kiện «hai gói khung giống nhau»: N = trước (ảnh nền / lần ghé đầu), A = sau (đang kiểm / lần ghé lại),
 *  floor = sàn nhiễu { mad, p40, w40, wmean } của chính lần chạy. In ĐẠT / KHÔNG ĐẠT kèm số đo; khi khác, ghi 3 ảnh để soi
 *  (<tag>-truoc / -sau / -khac: điểm lệch > 40 tô đỏ, > 16 tô cam, điểm đang nhích tô đen) vào os.tmpdir()/hq-game-led-a-evidence/<name>/ */
export async function checkSameImage(rep, name, tag, label, N, A, floor) {
  const m = compareCaptures(N, A), v = judge(m, floor);
  const ok = rep.check(v.ok, `${label}: khung hình giống nhau — ${fmtCmp(m)}`, `${label}: khung hình KHÁC nhau — ${v.why.join('; ')} · số đo: ${fmtCmp(m)}`);
  if (!v.ok) { const dir = await saveEvidence(name, tag, N, A); if (dir) rep.note(`  → ảnh để soi: ${dir}`); }
  return ok;
}

/** trung vị số đo n KHUNG liên tiếp, đọc KHÔNG kèm lượt đổ bóng rồi trả lại trạng thái bóng như cũ — game tự thưa
 *  nhịp đổ bóng theo fps (render3d.js degrade), số kèm bóng nhấp nháng ± 20 % dù cảnh y hệt */
export async function drawStats(page, n = 5) {
  const s = await page.evaluate((n) => new Promise((res) => {
    const R = window.__hq.renderer, sm = R.webgl.shadowMap, out = [];
    const f = () => { const au = sm.autoUpdate, nu = sm.needsUpdate; sm.autoUpdate = false; sm.needsUpdate = false; let x; try { x = R.frameStats(); } finally { sm.autoUpdate = au; sm.needsUpdate = nu; } out.push(x); if (out.length >= n) res(out); else requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }), n);
  const med = (k) => { const a = s.map((x) => x[k]).sort((x, y) => x - y); return a[a.length >> 1]; };
  return { calls: med('calls'), tris: med('tris') };
}

/** LƯỢNG VIỆC ĐỒ HOẠ ở góc nhìn hiện tại — «cấu hình đang chạy» đo bằng SỐ, không suy từ chữ mức. Trả:
 *    tier, degrade, dynPR     mức đồ hoạ (thuộc tính data-hq-quality), mức game đang tự hạ theo tải, tỉ lệ điểm ảnh động
 *    buf [w, h], pxRatio      cỡ khung vẽ (điểm ảnh) và tỉ lệ điểm ảnh của renderer
 *    shadowOn, shadowN, shadowPx   bóng đổ bật / tắt; số đèn đổ bóng; tổng điểm ảnh bản đồ bóng (shadow.mapSize của các đèn trong cảnh)
 *    calls, tris, quads       trung vị n khung vẽ TRỌN qua composer (renderer.frameStats, không kèm lượt đổ bóng): lệnh vẽ,
 *                             tam giác, số lệnh vẽ «tam giác ≤ 6 đỉnh» — mỗi bước hậu kỳ (bloom, output, SMAA) vẽ một tam giác
 *                             cả màn hình; cảnh cũng có thể có vài mặt phẳng nhỏ như vậy (bằng nhau ở mọi lần mở cùng góc nhìn)
 *    glTex, glRT, glContent   byte texture còn sống trên GPU: tất cả / đích kết xuất (bản đồ bóng, đích hậu kỳ) / nội dung (còn lại)
 *                             (bản đồ bóng ở mid của mã cũ: 1 đèn 1536² = 2.359.296 điểm ảnh; đích kết xuất 43,7 MB)
 *    glBuf                    byte bộ đệm hình học còn sống trên GPU
 *    geo, tex, progs          renderer.info.memory.geometries / textures, số chương trình
 *  Trang cần GL_HOOK_SRC. */
export async function workload(page, n = 5) {
  return page.evaluate((n) => new Promise((res, rej) => {
    try {
      const R = window.__hq.renderer, r = R.webgl, sm = r.shadowMap;
      let lights = 0, shadowN = 0, shadowPx = 0;
      R.scene.traverse((o) => { if (o.isLight) { lights++; if (o.castShadow) { shadowN++; shadowPx += (o.shadow.mapSize?.x || 0) * (o.shadow.mapSize?.y || 0); } } });
      const c = r.domElement, out = [];
      const med = (k) => { const a = out.map((o) => o[k]).sort((x, y) => x - y); return a[a.length >> 1]; };
      const f = () => {
        const au = sm.autoUpdate, nu = sm.needsUpdate; sm.autoUpdate = false; sm.needsUpdate = false;
        let x, q = null;
        try { if (window.__hqAccGlResetDraw) window.__hqAccGlResetDraw(); x = R.frameStats(); if (window.__hqAccGlUp) q = window.__hqAccGlUp(); } finally { sm.autoUpdate = au; sm.needsUpdate = nu; }
        out.push({ calls: x.calls, tris: x.tris, quads: q ? q.quads : -1, draws: q ? q.draws : -1 });
        if (out.length >= n) {
          const info = R.info ? R.info() : {}, g = window.__hqAccGlSum ? window.__hqAccGlSum() : null;
          res({ tier: document.documentElement.dataset.hqQuality || null, degrade: info.degrade ?? null, dynPR: info.dynPR ?? null,
            buf: [c.width, c.height], pxRatio: r.getPixelRatio(), shadowOn: !!sm.enabled, shadowN, shadowPx, lights,
            calls: med('calls'), tris: med('tris'), quads: med('quads'), draws: med('draws'),
            glTex: g ? g.tex : -1, glRT: g && Number.isFinite(g.rt) ? g.rt : -1, glContent: g && Number.isFinite(g.rt) ? g.tex - g.rt : -1, glBuf: g ? g.buf : -1, glTexN: g ? g.texN : -1,
            geo: x.geo, tex: x.tex, progs: x.progs });
        } else requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    } catch (e) { rej(e); }
  }), n);
}
export const pxOf = (w) => (w.buf ? w.buf[0] * w.buf[1] : 0);
/** các phần của cấu hình KHÔNG phụ thuộc góc nhìn / cảnh — so được giữa hai lần mở ở hai chỗ khác nhau */
export const sameWorkConfig = (w, ref) => !!w && !!ref && w.tier === ref.tier && !!w.shadowOn === !!ref.shadowOn && w.shadowPx === ref.shadowPx && Math.abs(pxOf(w) / Math.max(1, pxOf(ref)) - 1) <= 0.05;
/** «nhẹ hơn» đo bằng lượng việc: w (đang kiểm) so với ref (lần thường) ở CÙNG góc nhìn, CÙNG điều kiện mở; noise = độ lệch
 *  giữa hai lần mở THƯỜNG của chính lần chạy ({ tex, tris, calls, quads } — trị tuyệt đối; null nếu không có) → các số phụ thuộc
 *  cảnh (tam giác, lệnh vẽ, byte) chỉ được coi là «giảm» khi giảm nhiều hơn hẳn 4 lần nhiễu ấy. Một trong các dấu hiệu dưới đây
 *  là đủ: bóng đổ tắt; bản đồ bóng ≤ 50 % điểm ảnh; khung vẽ ≤ 80 % điểm ảnh; bớt ≥ 1 lệnh vẽ cả màn hình (bước hậu kỳ);
 *  ít ≥ 8 % tam giác hoặc lệnh vẽ mỗi khung; byte texture GPU còn sống bớt ≥ 8 MB và ≥ 4 %. Trả mảng bằng chứng (rỗng = không nhẹ hơn).
 *  Dò 13/12 trên mã cũ, hai lần mở thường cùng điều kiện: tam giác / lệnh vẽ / lệnh cả màn hình / bản đồ bóng / khung vẽ trùng
 *  từng số; byte texture lệch 0 → 4,2 MB (3 texture chưa kịp nhả). */
export const LIGHT_WORK = { SHADOW_PX: 0.5, BUF: 0.8, DRAW: 0.92, TEX_MIN: 8 * MB, TEX_REL: 0.04 };
export function lightWork(w, ref, noise = null) {
  if (!w || !ref || w.glTex < 0 || ref.glTex < 0) return [];
  const ev = [], k = (x, dflt) => Math.max(0, Number.isFinite(x) ? x : dflt);
  const nTex = k(noise?.tex, 0), nTris = k(noise?.tris, 0), nCalls = k(noise?.calls, 0), nQ = k(noise?.quads, 0);
  if (ref.shadowOn && !w.shadowOn) ev.push('bóng đổ tắt (lần thường bật)');
  if (ref.shadowOn && w.shadowOn && ref.shadowPx > 0 && w.shadowPx <= LIGHT_WORK.SHADOW_PX * ref.shadowPx) ev.push(`bản đồ bóng nhỏ hơn: ${w.shadowPx.toLocaleString('en-US')} điểm ảnh thay vì ${ref.shadowPx.toLocaleString('en-US')}`);
  if (pxOf(ref) > 0 && pxOf(w) <= LIGHT_WORK.BUF * pxOf(ref)) ev.push(`khung vẽ nhỏ hơn ${Math.round((1 - pxOf(w) / pxOf(ref)) * 100)} % (${w.buf.join('×')} so với ${ref.buf.join('×')})`);
  if (w.quads >= 0 && ref.quads >= 0 && w.quads <= ref.quads - Math.max(1, 3 * nQ)) ev.push(`ít hơn ${ref.quads - w.quads} lệnh vẽ cả màn hình mỗi khung (bước hậu kỳ bớt đi): ${w.quads} so với ${ref.quads}`);
  const rel = Math.max(1 - LIGHT_WORK.DRAW, 4 * Math.max(nTris / Math.max(1, ref.tris), nCalls / Math.max(1, ref.calls)));   // ngưỡng giảm theo nhiễu của chính lần chạy
  if (w.tris <= (1 - rel) * ref.tris) ev.push(`ít tam giác hơn ${(rel * 100).toFixed(0)}…${((1 - w.tris / ref.tris) * 100).toFixed(1)} % (${w.tris.toLocaleString('en-US')} so với ${ref.tris.toLocaleString('en-US')})`);
  if (w.calls <= (1 - rel) * ref.calls) ev.push(`ít lệnh vẽ hơn ${(rel * 100).toFixed(0)}…${((1 - w.calls / ref.calls) * 100).toFixed(1)} % (${w.calls} so với ${ref.calls})`);
  if (ref.glTex > 0 && w.glTex <= ref.glTex - Math.max(LIGHT_WORK.TEX_MIN, LIGHT_WORK.TEX_REL * ref.glTex, 4 * nTex)) ev.push(`byte texture GPU còn sống bớt ${((ref.glTex - w.glTex) / MB).toFixed(1)} MB (${(w.glTex / MB).toFixed(1)} so với ${(ref.glTex / MB).toFixed(1)} MB — nội dung ${(w.glContent / MB).toFixed(1)} / ${(ref.glContent / MB).toFixed(1)}, đích kết xuất ${(w.glRT / MB).toFixed(1)} / ${(ref.glRT / MB).toFixed(1)})`);
  return ev;
}
/** true nếu w KHÔNG còn nhẹ hơn ref ở bất kỳ phần nào (dùng cho «chạy đúng cấu hình thường / cao sau khi người chơi đổi») */
export const isNotLighter = (w, ref, noise = null) => lightWork(w, ref, noise).length === 0;
/** nhiễu giữa hai lần đo cùng điều kiện: trị tuyệt đối của hiệu từng phần */
export const workNoise = (a, b) => ({ tex: Math.abs(a.glTex - b.glTex), tris: Math.abs(a.tris - b.tris), calls: Math.abs(a.calls - b.calls), quads: Math.abs(a.quads - b.quads) });
const mb1 = (b) => (b < 0 ? '?' : (b / MB).toFixed(1));
/** một dòng tóm tắt lượng việc */
export const fmtWork = (w) => !w ? 'không đo được' : `mức ${w.tier || '?'}${w.degrade ? ` (bậc hạ ${w.degrade})` : ''} · khung vẽ ${w.buf.join('×')} (${w.pxRatio}×) · bóng đổ ${w.shadowOn ? `bật, ${w.shadowN} đèn, ${w.shadowPx.toLocaleString('en-US')} điểm ảnh bản đồ bóng` : 'tắt'} · mỗi khung: ${w.tris.toLocaleString('en-US')} tam giác, ${w.calls} lệnh vẽ (${w.quads >= 0 ? `${w.quads} lệnh cả màn hình` : 'không đếm được lệnh cả màn hình'}) · GPU: texture ${mb1(w.glTex)} MB (nội dung ${mb1(w.glContent)}, đích kết xuất ${mb1(w.glRT)}; ${w.glTexN} texture), hình học ${mb1(w.glBuf)} MB · hình ${w.geo}, chương trình ${w.progs}`;

/** MÁY LẤY MẪU ĐỈNH BỘ NHỆM (chạy qua initScripts, sau GL_HOOK_SRC): mỗi 250 ms đọc byte GPU còn sống, giữ giá trị LỚN NHẤT
 *  kể từ lần peakStart() — để đo đỉnh bộ nhớ lúc đang chuyển chỗ / đang dựng cảnh (đo sau khi đứng yên thì không thấy đỉnh).
 *  window.__hqAccPeak = { start(), stop() → { ms, maxTex, maxBuf, maxTotal, n } } */
export const PEAK_SRC = `(() => {
  if (!window.WebGL2RenderingContext) return;
  const P = (window.__hqAccPeak = { on: false, maxTex: 0, maxBuf: 0, maxTotal: 0, n: 0, t0: 0 });
  P.start = () => { P.on = true; P.maxTex = P.maxBuf = P.maxTotal = 0; P.n = 0; P.t0 = performance.now(); };
  P.stop = () => { P.on = false; return { ms: Math.round(performance.now() - P.t0), maxTex: P.maxTex, maxBuf: P.maxBuf, maxTotal: P.maxTotal, n: P.n }; };
  setInterval(() => { if (!P.on || !window.__hqAccGlSum) return; const s = window.__hqAccGlSum(); P.n++; if (s.tex > P.maxTex) P.maxTex = s.tex; if (s.buf > P.maxBuf) P.maxBuf = s.buf; if (s.tex + s.buf > P.maxTotal) P.maxTotal = s.tex + s.buf; }, 250);
})();`;
export const peakStart = (page) => page.evaluate(() => window.__hqAccPeak.start());
export const peakStop = (page) => page.evaluate(() => window.__hqAccPeak.stop());

/** CHUỖI NHẢY LIÊN TIẾC KHÔNG GHÉ SƠN MÔN — kịch bản sập «phủ → phủ» / «phố → phố»: đi thẳng từ nơi này sang nơi khác
 *  `seq` chặng liên tiếp (chặng 1 đi từ Sơn Môn; đích = { h } tiên phủ hoặc { name, x, z, id } toạ độ). Ở MỖI chặng:
 *    · đo ở «MỨC ĐO» sau khi dựng xong: phủ có mốc «khung xong» + «khối va chạm xong» (phố: tới nơi), chờ LƯỢNG VẼ đứng yên
 *      (≤ 30 s), rồi đọc byte GPU mỗi 3 s trong khoảng `win` KỂ TỪ LỆNH ĐI (mặc định 16–30 s = «MỨC 0»: điểm bắt đầu 16 s —
 *      khi ấy cảnh đã dựng xong và lượng vẽ đã đứng yên; không muộn hơn 30 s — trước lượt nhả texture «không vẽ ≥ 30 s» đầu
 *      tiên của game) và lấy mức thấp nhất của texture, của hình học — không đợi đứng yên 40 s như a-01 / a-02 / a-11 / a-12
 *      → bản «chỉ dọn khi người chơi đứng yên rất lâu» rớt. Vì sao mức 0 (a-14, tiên phủ): byte GPU sau khi tới nơi đi xuống
 *      theo BẬC THANG (xem chú thích trong vòng lặp) — đo lúc 33–57 s thì lần này rơi vào trước, lần kia vào sau một bậc → lệch
 *      ±16 MB ở chính mã cũ. Vì sao a-15 (phố) đọc MUỘN (win 52–58 s, sau các đợt game tự nhả): ở phố, số texture của nơi
 *      trước còn sống lúc 16–19 s tuỳ theo những vật được vẽ trong ~11–16 giây cuối trước lệnh đi (người đi ngang…) nên chính
 *      mã cũ lệch tới 37 MB giữa hai lần ghé ấm (14/12 00:51: Anh Hoa Lý −26,9 MB; 00:57: +37,4 MB — 161…179 texture);
 *    · lấy mẫu ĐỈNH byte GPU (mỗi 250 ms) trong suốt chặng: từ lúc nhận lệnh đi tới lúc đo xong — chỉ IN RA để tham
 *      khảo (bộ nhớ lúc đang di chuyển), không làm ngưỡng: dò 13/12 trên mã cũ, chuỗi 6 chặng phố, đỉnh của chặng lặp lại
 *      hơn chặng trước 17,5 MB chỉ vì đúng lúc xuất phát của chặng trước, texture của Sơn Môn (tải lạnh) vừa bị nhả theo
 *      luật «không vẽ ≥ 30 s» — lệch do thời điểm nhả, không phải rò (số đo sau khi tới nơi ở cùng phố lại GIẢM 5–8 MB).
 *  Một nơi ghé lại nhiều lần thì so lần ghé sau với lần ghé trước ở CÙNG NƠI. Chỉ so hai lần ghé «đã ấm» (lần ghé thứ hai
 *  và thứ ba của mỗi nơi — lần đầu còn tải lạnh nên tốc độ nạp khác) ⇒ chuỗi cần ≥ 6 chặng, mỗi nơi ≥ 3 lần ghé.
 *  Ngưỡng ở cùng nơi: GPU (texture + hình học; cả tổng lẫn từng phần) ≤ +15 MB, texture CPU ≤ +8 MB so với lần ghé trước;
 *  heap JS sau dọn rác: mặc định ≤ +30 MB, truyền tolHeap: null để CHỈ IN RA (a-14 / a-15 làm thế — ở thời điểm 16–30 s
 *  heap JS của chính mã cũ ở lần ghé thứ ba cao hơn lần ghé thứ hai tới 41 MB: +31,0 / +32,5 / +18,9 / +16,8 / +40,8 MB,
 *  cũng có lần chỉ +0,3 MB — GPU không tăng). Mọi số đo phải đứng yên (lượng vẽ) mới được dùng.
 *  Tuỳ chọn: win = [ms, ms] kể từ lệnh đi; skipCold = true thì chặng tải lạnh đầu không đọc cửa sổ byte GPU (chẳng để so);
 *  budgetMs = thời gian kể từ lúc vào game, sau mốc ấy không bắt đầu chặng mới.
 *  Trả rows (để script in thêm nếu cần). */
const EARLY_MS = 16000, EARLY_CAP_MS = 30000;   // khoảng đọc byte GPU sau LỆNH ĐI ở mỗi chặng (xem chú thích trong vòng lặp)
export async function memoryChain(rep, R, seq, { budgetMs = 330000, tolGpu = 15 * MB, tolCpu = 8 * MB, tolHeap = 30 * MB, win = [EARLY_MS, EARLY_CAP_MS], skipCold = false } = {}) {
  const srv = await R.devServer();
  const { ctx, page, net } = await newIphonePage(R, { initScripts: [GL_HOOK_SRC, PEAK_SRC] });
  await enterWorld(page, srv.base);
  if (!rep.check(await page.evaluate(() => typeof window.__hqAccGlSum === 'function' && !!window.__hqAccPeak && typeof window.__hqAccPeak.start === 'function' && typeof window.__hq?.api?.travel === 'function'), 'móc đo WebGL2, máy lấy mẫu đỉnh bộ nhớ và móc đo của game (window.__hq) có mặt', 'thiếu __hqAccGlSum / __hqAccPeak / window.__hq — không đo được')) return [];
  const M = await makeMeter(await R.browser(), ctx, page);
  const base = await playerWorld(page);
  const plots = seq.some((s) => s.h) ? await heavenPlots() : [];
  const stations = await page.evaluate(() => (Array.isArray(window.__hq.STATIONS) ? window.__hq.STATIONS.map((s) => ({ id: s.id, x: s.world?.x, z: s.world?.z })) : []));
  const s0 = (s) => (s.h ? `tiên phủ ${s.h}` : s.name);
  const target = (s) => {
    if (s.h) { const p = plots.find((q) => q.h === s.h); if (!p) return null; const [ax, az] = plotArrival(p); return { key: `tiên phủ ${p.h}`, name: p.name, style: p.style, x: p.x, z: p.z, ax, az, arriveR: 300, plot: true }; }
    const st = s.id ? stations.find((q) => q.id === s.id) : null;
    const x = st && Number.isFinite(st.x) ? st.x : s.x, z = st && Number.isFinite(st.z) ? st.z : s.z;
    return { key: s.name, name: s.name, style: '', x, z, ax: x, az: z, arriveR: 60, plot: false };
  };
  const built0 = await builtCount(page);
  const T0 = Date.now(), rows = [];
  for (let k = 0; k < seq.length; k++) {
    if (Date.now() - T0 > budgetMs) { rep.note(`dừng ở ${k} chặng — đã dùng ${Math.round((Date.now() - T0) / 1000)} s kể từ lúc vào game (giữ thời gian cho phần kết luận)`); break; }
    const tg = target(seq[k]);
    if (!tg) { rep.fail(`không tìm thấy đích của chặng ${k + 1} (${s0(seq[k])}) trong dữ liệu của game`); break; }
    const before = await crumbs(page), path = []; let stop = false;
    const watch = (async () => { while (!stop) { try { path.push(await playerWorld(page)); } catch (e) { /* đang chuyển cảnh */ } await sleep(300); } })();
    const tHop = Date.now();
    await peakStart(page);
    let ok = await travel(page, tg.ax, tg.az, `chặng ${k + 1} tới ${tg.name}`);
    let framed = null, vox = null;
    if (ok && tg.plot) { framed = await waitCrumb(page, /khung xong/, { after: before, maxMs: 60000 }); vox = framed ? await waitCrumb(page, /khối va chạm xong/, { after: before, maxMs: 30000 }) : null; ok = !!vox; }
    else if (ok) { for (let t = 0; t < 240; t++) { let q = null; try { q = await playerWorld(page); } catch (e) { q = null; } if (q && Math.hypot(q[0] - tg.x, q[1] - tg.z) < tg.arriveR) break; await sleep(250); } }
    const tBuilt = Date.now();
    const ds = ok ? await waitDrawStable(page, { minMs: 3000, maxMs: 30000 }) : { stable: false, ms: 0, tris: 0, calls: 0 };
    stop = true; await watch;
    // Đo ở «MỨC 0» sau lệnh đi: đọc byte GPU mỗi 3 s, không sớm hơn EARLY_MS (16 s — khi ấy cảnh đã dựng xong và lượng vẽ đã
    // đứng yên: phố đứng yên lượng vẽ từ ~13–14 s, phủ dựng xong từ 15–33 s tuỳ máy; lượt 13/12 23:39 chạy ba làn, dựng xong
    // lúc 24–33 s, với điểm bắt đầu 22 s cửa sổ chỉ còn một lần đọc → 3/6 chặng bị coi là chưa đứng yên) và không muộn hơn
    // EARLY_CAP_MS (30 s), lấy mức THẤP NHẤT của texture và của hình học. Vì sao:
    // byte GPU sau khi tới nơi đi xuống theo BẬC THANG do game nhả texture «không vẽ ≥ 30 s» theo chu kỳ 5 s
    // (src/game/tex-idle.js: PERIOD 5000 × IDLE 6). Dò 13/12 trên mã cũ — phố: mức 0 từ 14 s, rơi nhẹ lúc 39–46 s, rơi
    // 5–49 MB lúc 43–49 s, rơi nữa 5–6 MB lúc 71–77 s; phủ: mức 0 từ 18–22 s, rơi lúc 39–42 s, rơi 8–15 MB lúc 52–62 s.
    // Lượt nhả đầu tiên không thể sớm hơn 30 s kể từ lệnh đi (6 chu kỳ × 5 s tính từ lần vẽ cuối), nên mọi lần đọc trong
    // 16–29 s cùng ở mức 0: lần ghé nào cũng còn nguyên phần texture của nơi trước CHỜ được nhả — hai lần ghé tới cùng một
    // nơi từ cùng một nơi thì phần chờ ấy giống hệt nhau, phần bị giữ lại mới là số chênh. Đo lúc 33–57 s (cách cũ: «≥ 30 s
    // rồi đọc tới khi đứng yên») thì lần này rơi vào trước, lần kia vào sau một bậc → lệch ±16 MB ở chính mã cũ (người soát:
    // Thư Lâu lần ghé 3 −16,6 MB).
    let memStable = false, memWaitMs = 0, lo = null, series = [];
    if (ok && !(skipCold && k === 0)) {
      const t1 = Date.now(); let prev = null; lo = { tex: Infinity, buf: Infinity, n: 0 };
      for (;;) {
        const el = Date.now() - tHop, left = win[0] - el;
        if (left > 0) { await sleep(Math.min(1000, left)); continue; }
        const cur = await page.evaluate(() => { const g = window.__hqAccGlSum(); return { tex: g.tex, buf: g.buf }; });
        series.push(`${Math.round(el / 1000)}s:${(cur.tex / MB).toFixed(1)}+${(cur.buf / MB).toFixed(1)}`);
        if (cur.tex < lo.tex) lo.tex = cur.tex; if (cur.buf < lo.buf) lo.buf = cur.buf; lo.n++;
        const calm = !!prev && Math.abs(cur.tex - prev.tex) <= 2 * MB && Math.abs(cur.buf - prev.buf) <= 2 * MB;
        prev = cur;
        if (calm || el >= win[1]) { memStable = calm; break; }
        await sleep(3000);
      }
      memWaitMs = Date.now() - t1;
    }
    const s = await M.snap(`chặng ${k + 1}`, { proc: false });   // không đọc bộ nhớ tiến trình (chậm) — mỗi chặng còn phải gọn trước trần 8 phút
    if (lo) { s.glTexMin = lo.tex; s.glBufMin = lo.buf; s.loN = lo.n; s.series = series; }
    const pk = await peakStop(page);
    const pos = await playerWorld(page), built = await builtCount(page);
    const nearBase = path.length ? Math.min(...path.map((q) => Math.hypot(q[0] - base[0], q[1] - base[1]))) : null;
    const row = { k: k + 1, ...tg, ok, framed: !!framed, vox: !!vox, inside: Math.hypot(pos[0] - tg.x, pos[1] - tg.z) <= tg.arriveR, builtOk: tg.plot ? built > built0 : true, built: built - built0, drawStable: ds.stable, tris: ds.tris, calls: ds.calls, nearBase, travelBuildMs: tBuilt - tHop, afterBuildMs: (s.at || Date.now()) - tBuilt, afterTripMs: (s.at || Date.now()) - tHop, memStable, memStableOk: k === 0 || memStable, memWaitMs, s, pk };
    rows.push(row);
    rep.note(`chặng ${k + 1} → ${tg.key} (${tg.name}${tg.style ? ', ' + tg.style : ''}): ${tg.plot ? `dựng khung ${row.framed ? 'xong' : 'KHÔNG thấy mốc'} · khối va chạm ${row.vox ? 'xong' : 'chưa'} · ` : ''}${k > 0 ? `đi thẳng (đường gần nhất cách Sơn Môn ${nearBase == null ? '?' : Math.round(nearBase) + ' m'}) · ` : ''}đứng trong ${tg.plot ? 'phủ' : 'phố'}: ${row.inside ? 'đúng' : 'SAI'} · đi + dựng ${Math.round(row.travelBuildMs / 1000)} s · lượng vẽ ${ds.stable ? 'đứng yên' : 'CHƯA đứng yên'} sau ${Math.round(ds.ms / 1000)} s (${(ds.tris || 0).toLocaleString('en-US')} tam giác, ${ds.calls} lệnh vẽ) · đo xong ${Math.round(row.afterBuildMs / 1000)} s sau khi dựng xong (${Math.round(row.afterTripMs / 1000)} s sau lệnh đi; ${series.length ? `${series.length} lần đọc byte GPU trong khoảng ${win[0] / 1000}–${win[1] / 1000} s: ${row.memStable ? 'đứng yên' : 'VẪN CÒN ĐỔI'}` : 'chặng tải lạnh đầu — không đọc cửa sổ byte GPU'})`);
    rep.note(`  LÚC CHỤP (sau khi dựng xong): ${fmtSnap(s)}`);
    if (lo) rep.note(`  byte GPU (texture + hình học, MB) đọc mỗi 3 s sau lệnh đi: ${series.join(' · ')} → ${win[1] <= 30000 ? 'MỨC 0' : 'MỨC ĐO'} dùng để so: texture ${(lo.tex / MB).toFixed(1)} + hình học ${(lo.buf / MB).toFixed(1)} = ${((lo.tex + lo.buf) / MB).toFixed(1)} MB`);
    rep.note(`  đỉnh byte GPU trong chặng: texture + hình học ${(pk.maxTotal / MB).toFixed(1)} MB (texture ${(pk.maxTex / MB).toFixed(1)}, hình học ${(pk.maxBuf / MB).toFixed(1)}; ${pk.n} mẫu / ${Math.round(pk.ms / 1000)} s)`);
    if (!ok) { rep.fail(`chặng ${k + 1}: game không nhận lệnh đi / phủ không dựng xong tại ${tg.name}`); break; }
  }

  // ── điều kiện ──
  const texOf = (s) => (s.glTexMin != null ? s.glTexMin : s.glTex), bufOf = (s) => (s.glBufMin != null ? s.glBufMin : s.glBuf);
  const gpu = (s) => texOf(s) + bufOf(s);
  const byKey = new Map(); for (const r of rows) { if (!byKey.has(r.key)) byKey.set(r.key, []); byKey.get(r.key).push(r); }
  rep.check(rows.length >= seq.length, `chạy đủ ${seq.length} chặng liên tiếp không ghé Sơn Môn (có ${rows.length})`, `chỉ chạy được ${rows.length}/${seq.length} chặng trong giới hạn thời gian — không đủ 3 lần ghé ở mỗi nơi để so hai lần «đã ấm», không kết luận được`);
  const bad = rows.filter((r) => !(r.ok && r.inside && r.builtOk && (r.k === 1 || (r.nearBase != null && r.nearBase > 1000))));
  rep.check(rows.length > 0 && bad.length === 0, 'mỗi chặng đều hợp lệ: tới được / dựng xong và đứng trong nơi đến, từ chặng 2 đi thẳng không ngang Sơn Môn', `chặng không hợp lệ: ${bad.map((r) => `${r.k} (đi=${r.ok}, trong nơi đến=${r.inside}, dựng=${r.builtOk}, gần Sơn Môn nhất ${r.nearBase == null ? '?' : Math.round(r.nearBase)} m)`).join(' ') || 'không có chặng nào'}`);
  const uns = rows.filter((r) => !r.drawStable || !r.memStableOk || r.s.loN < 2);
  rep.check(rows.length > 0 && uns.length === 0, `mỗi chặng (trừ chặng tải lạnh đầu) đều đo khi lượng vẽ đã đứng yên và byte GPU không đổi giữa hai lần đọc liên tiếp trong khoảng ${win[0] / 1000}–${win[1] / 1000} s sau lệnh đi`, `chặng đo lúc chưa đứng yên: ${uns.map((r) => `${r.k} (lượng vẽ đứng yên=${r.drawStable}, byte GPU đứng yên=${r.memStable}, ${r.s.loN} lần đọc)`).join(' ')} — cảnh còn nạp dần / máy đang chậm: không kết luận được, chạy lại lúc máy rảnh`);
  // so theo MỨC 0 byte GPU (texture và hình học mỗi thứ lấy mức thấp nhất trong khoảng 16–30 s) — xem phần đo ở mỗi chặng; heap JS sau dọn
  // rác lấy ở lần chụp cuối khoảng đọc (chốt thêm heap JS; đệm nhị phân nằm ngoài heap nên không đo được — ghi ở Spec)
  const overOf = (a, b) => { const o = []; if (gpu(b.s) - gpu(a.s) > tolGpu) o.push(`texture + hình học GPU giữ thêm ${mbSigned(gpu(b.s) - gpu(a.s))} MB`); if (texOf(b.s) - texOf(a.s) > tolGpu) o.push(`riêng texture GPU ${mbSigned(texOf(b.s) - texOf(a.s))} MB`); if (bufOf(b.s) - bufOf(a.s) > tolGpu) o.push(`riêng hình học GPU ${mbSigned(bufOf(b.s) - bufOf(a.s))} MB`); if (b.s.cpuTex - a.s.cpuTex > tolCpu) o.push(`texture CPU ${mbSigned(b.s.cpuTex - a.s.cpuTex)} MB`); if (tolHeap != null) { if (!(a.s.heap > 0 && b.s.heap > 0)) o.push('không đọc được byte heap JS — không kết luận được, chạy lại lúc máy rảnh'); else if (b.s.heap - a.s.heap > tolHeap) o.push(`byte heap JS sau dọn rác ${mbSigned(b.s.heap - a.s.heap)} MB`); } return o; };
  for (const [key, v] of byKey) {
    if (v.length < 3) continue;   // chưa đủ hai lần ghé «đã ấm» — dòng «chạy đủ chặng» bên trên đã báo
    const a = v[1], b = v[2], over = overOf(a, b);
    const when = `sau khi dựng xong, ở mức byte GPU lúc ${win[0] / 1000}–${win[1] / 1000} s sau lệnh đi (${win[1] <= 30000 ? 'trước lượt nhả texture đầu tiên của game' : 'sau các đợt game tự nhả texture «không vẽ ≥ 30 giây»'})`;
    rep.check(over.length === 0, `ở ${key}, ${when}, lần ghé thứ ba (chặng ${b.k}) không giữ thêm gì so với lần ghé thứ hai (chặng ${a.k}): GPU ${mbSigned(gpu(b.s) - gpu(a.s))} MB (texture ${mbSigned(texOf(b.s) - texOf(a.s))}, hình học ${mbSigned(bufOf(b.s) - bufOf(a.s))}), texture CPU ${mbSigned(b.s.cpuTex - a.s.cpuTex)} MB, heap JS ${mbSigned(b.s.heap - a.s.heap)} MB — cho phép ≤ +${tolGpu / MB} MB GPU, +${tolCpu / MB} MB CPU${tolHeap != null ? `, +${tolHeap / MB} MB heap` : ' · byte heap JS chỉ in ra, không làm ngưỡng'}`,
      `ở ${key}, lần ghé thứ ba (chặng ${b.k}) giữ thêm so với lần ghé thứ hai (chặng ${a.k}), ${when}: ${over.join(' · ')} — lượt nhảy trước để lại tài nguyên (GPU ${mbSigned(gpu(b.s) - gpu(a.s))} MB, texture CPU ${mbSigned(b.s.cpuTex - a.s.cpuTex)} MB, heap ${mbSigned(b.s.heap - a.s.heap)} MB)`);
    rep.note(`  (tham khảo) đỉnh byte GPU của hai chặng tới ${key}: chặng ${a.k} ${(a.pk.maxTotal / MB).toFixed(1)} MB → chặng ${b.k} ${(b.pk.maxTotal / MB).toFixed(1)} MB (${mbSigned(b.pk.maxTotal - a.pk.maxTotal)} MB) — không làm ngưỡng: đỉnh lệch theo thời điểm game nhả texture của các nơi trước, dò 13/12 trên mã cũ lệch tới 17,5 MB dù số đo sau khi tới nơi giảm`);
  }
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong lúc nhảy', net.pageErrors.slice(0, 3).join(' | '));
  return rows;
}

/** chờ LƯỢNG VẼ của khung hình đứng yên (= cảnh đã nạp đủ ở góc nhìn này): lấy mẫu (trung vị 5 khung) mỗi ~1 s;
 *  xong khi 3 mẫu liên tiếp lệch ≤ 1,5 % và đã qua tối thiểu minMs; tối đa maxMs. Trả mẫu cuối + stable.
 *  (Chờ theo số tài nguyên đã tải là chưa đủ: khi máy bận, vật còn hiện dần sau khi đã tải xong — đo sớm sẽ
 *  thiếu tới 20 % tam giác so với lúc cảnh đứng yên.) */
export async function waitDrawStable(page, { minMs = 3000, maxMs = 45000, tol = 0.015 } = {}) {
  const t0 = Date.now(), hist = [];
  for (;;) {
    const s = await drawStats(page, 5);
    hist.push(s); if (hist.length > 3) hist.shift();
    const el = Date.now() - t0;
    if (hist.length === 3 && el >= minMs) {
      const ok = ['tris', 'calls'].every((k) => { const v = hist.map((h) => h[k]); return Math.max(...v) - Math.min(...v) <= tol * Math.max(1, Math.max(...v)); });
      if (ok) return { ...s, ms: el, stable: true };
    }
    if (el >= maxMs) return { ...s, ms: el, stable: false };
    await sleep(1000);
  }
}

/** chờ cảnh lặng: không có tài nguyên mới tải trong 3 giây liên tiếp (tối đa maxMs), sau tối thiểu minMs */
export async function settle(page, minMs = 3000, maxMs = 30000) {
  await sleep(minMs);
  const t0 = Date.now();
  let lastN = -1, lastChange = Date.now();
  while (Date.now() - t0 < maxMs - minMs) {
    const n = await page.evaluate(() => performance.getEntriesByType('resource').length).catch(() => 0);
    if (n !== lastN) { lastN = n; lastChange = Date.now(); }
    if (Date.now() - lastChange >= 3000) return n;
    await sleep(500);
  }
  return lastN;
}

// ── MÁY XEM NHÁY (a-05, a-16) ──────────────────────────────────────────────────────────────────────────────────────
/** Các hằng số của phép xem nháy: ngưỡng khung lệch mẫu, ngưỡng «vẽ thiếu lượng vật», thời lượng các pha, cỡ ảnh thu */
export const FLK = { TOL_FRAME: 0.02, TOL_P95: 0.01, DRAW_DROP_MIN: 0.02, DRAW_K: 8, LATE_MIN: 0.02, BUSY_FRAME_MS: 80, GUARD_OPAQUE: 0.5, GUARD_COLORS: 32, GUARD_TURN: 0.2, FIRST_FRAME_MS: 1000, STAND_SEC: 45, AWAY_SEC: 40, BACK_SEC: 6, REF_SEC: 2, TW: 211, TH: 77, DS_STILL: 0.9, DS_K: 30, DS_MOVE_K: 5, DS_MOVE_G: 1, DS_MIN: 20, DS_G: 1, DS_RB: 30 };   // DS_G: 2 → 1 (16/12, khe M34 của lượt soát vòng 2 — vật chỉ vẽ đúng một khung rồi bị gỡ phải được luật 4 xét)
/** máy xem từng khung của phép xem nháy: ảnh thu 211×77, khối 8×8 (≈ 32×32 điểm ảnh màn hình) bước 2, khối nhỏ 4×4 (≈ 16×16) bước 1,
 *  chỉ tính trên điểm lệch mẫu > 40/255, lệch khung liền trước > 40/255 và không thuộc vùng đang nhích; số đo lượng vẽ mỗi 5 khung */
export const FLICKER_MON_SRC = monitorSrc({ w: FLK.TW, h: FLK.TH, blk: 8, stride: 2, frac: 0.6, fine: 4, fineStride: 1, diff: 40, tol: FLK.TOL_FRAME, statsEvery: 5, dsK: FLK.DS_K, dsG: FLK.DS_G, dsRb: FLK.DS_RB });
const sortedOf = (arr) => [...arr].sort((a, b) => a - b);
const quant = (arr, p) => { const s = sortedOf(arr); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
/** tổng kết một giai đoạn xem: khung lệch mẫu / khối đổi / khung vẽ thiếu lượng vật. Sau khi đổi góc (n0 = số khung
 *  game đã vẽ ở ngay lúc đổi): lần đọc ở đầu nhịp thấy ảnh của khung game vẽ TRƯỚC nhịp đó, nên đúng những lần đọc
 *  thấy ảnh của khung vẽ trước lúc đổi góc (fr ≤ n0 — ảnh góc cũ còn trên canvas) không phải là «khung của góc mới».
 *  «Vẽ thiếu lượng vật» = số đo của một khung vẽ trọn thấp hơn mức bình thường quá `drop`, trong đó drop = max(2 %, 8 × độ nhiễu
 *  của chính các số đo đã đọc) — ngưỡng theo SÀN NHIỄU của chính lần đo: cảnh vốn dao động bao nhiêu thì chỉ báo khi tuột hơn
 *  hẳn (8 lần) mức dao động ấy. Độ nhiễu tính trên NỬA TRÊN của dải (các lần đọc ≥ trung vị: khoảng cách p90 → trung vị của nửa
 *  ấy) — không lấy p10–p90 của cả dải, vì chính việc «vẽ thiếu theo lô» làm một phần các lần đọc tụt xuống và tự đẩy ngưỡng lên
 *  (13/12 00:00, đột biến «cứ 300 khung thì vẽ thiếu 15 % số vật instanced trong 30 khung»: 10 % số lần đọc tụt 3,3 % → độ dải
 *  cả dải 3,26 % → ngưỡng cũ 26 % → lọt). Mức bình thường = số lớn hơn giữa mức lấy mẫu ngay trước lúc xem và trung vị nửa
 *  trên của chính lần xem. Dò 13/12 trên mã cũ: tam giác mỗi khung dao động ≤ 0,01 %, lệnh vẽ ≤ 0,3 %, một lần tuột 0,14 % đúng
 *  lúc đổi góc → ngưỡng 2 % cao gấp 7–200 lần nhiễu (ngưỡng cũ 15 %). */
function analyze(m, ref, tSwitch, n0 = null) {
  const keep = (i) => n0 == null || m.fr[i] > n0;
  const col = (a) => a.filter((_, i) => keep(i));
  const sc = col(m.scores), bl = col(m.blocks), calls = col(m.calls), verts = col(m.verts), at = col(m.at), fr = col(m.fr), co = col(m.coarse || []), fi = col(m.fine || []);
  const cw = calls.filter((x) => x != null), vw = verts.filter((x) => x != null);
  // lượng vẽ của TỪNG khung game, tính từ chính các lệnh vẽ của tập vật (không kèm lượt đổ bóng / hậu kỳ) — đọc ở MỌI khung:
  // kênh frameStats (mỗi 5 khung) bỏ sót «vẽ thiếu theo lô» ngắn nằm trọn giữa hai lần đọc (chu kỳ bội của 5)
  const wc = col(m.wcalls || []), wv = col(m.wverts || []), wcn = wc.filter((x) => x != null), wvn = wv.filter((x) => x != null);
  // độ nhiễu của một dải số đo: lấy NỬA TRÊN (các lần đọc ≥ trung vị), đo khoảng cách từ trung vị tới p90 của nửa ấy — phần dưới
  // của dải chính là chỗ «vẽ thiếu» hiện ra nên không được dùng để đặt ngưỡng
  const upper = (a) => { const s = sortedOf(a); return s.slice(Math.floor(s.length / 2)); };
  const spread = (a) => { const h = upper(a), md = quant(h, 0.5); return md > 0 ? (quant(h, 0.9) - md) / md : 0; };
  const drop = Math.max(FLK.DRAW_DROP_MIN, FLK.DRAW_K * Math.max(spread(vw), spread(cw)));
  const wdrop = Math.max(FLK.DRAW_DROP_MIN, FLK.DRAW_K * Math.max(spread(wvn), spread(wcn)));
  const base = { calls: Math.max(ref.stats.calls, quant(upper(cw), 0.5)), verts: Math.max(ref.stats.verts, quant(upper(vw), 0.5)) };   // mức bình thường
  const wbase = { calls: Math.max(ref.world.calls, quant(upper(wcn), 0.5)), verts: Math.max(ref.world.verts, quant(upper(wvn), 0.5)) };
  const low = [];
  for (let i = 0; i < calls.length; i++) { if (calls[i] != null && (calls[i] < (1 - drop) * base.calls || verts[i] < (1 - drop) * base.verts)) low.push(i); }
  const wlow = [];
  for (let i = 0; i < wc.length; i++) { if (wc[i] != null && (wc[i] < (1 - wdrop) * wbase.calls || wv[i] < (1 - wdrop) * wbase.verts)) wlow.push(i); }
  // cảnh còn NẠP DẦN trong lúc xem (không phải «nháy»): ở nửa sau giai đoạn, lượng vẽ vượt mức lấy mẫu (trước khi xem) —
  // chỉ xảy ra khi máy quá chậm lúc nạp: cảnh đứng yên vài giây giữa hai đợt nạp rồi lại hiện thêm vật (đo 13/12 dưới tải
  // CPU của việc khác: 452 khung ở Sơn Môn lệch mẫu 12,7 % vì thành thị còn hiện dần, 4,39 → 4,86 triệu tam giác)
  const half = Math.floor(calls.length / 2), gc = calls.slice(half).filter((x) => x != null), gv = verts.slice(half).filter((x) => x != null);
  const grow = ref.stats.calls > 0 && ref.stats.verts > 0 && gv.length ? Math.max(quant(gc, 0.9) / ref.stats.calls - 1, quant(gv, 0.9) / ref.stats.verts - 1) : 0;
  const loadedLate = grow > Math.max(FLK.LATE_MIN, 2 * Math.max(spread(vw), spread(cw)));
  // độ nhanh của máy trong lúc xem: thời gian giữa hai lần đọc khung liên tiếp (trung vị) — máy bận thì khung hình dài ra
  const gaps = at.slice(1).map((t, i) => t - at[i]).filter((g) => g > 0);
  const frameMs = gaps.length ? quant(gaps, 0.5) : 0;
  return { n: sc.length, p50: quant(sc, 0.5), p95: quant(sc, 0.95), max: quant(sc, 1), flag: sc.reduce((a, s, i) => a + (bl[i] || s > FLK.TOL_FRAME ? 1 : 0), 0), blkN: co.reduce((a, b) => a + b, 0), fineN: fi.reduce((a, x, i) => a + (x && !co[i] ? 1 : 0), 0), low, drop, nStats: cw.length, minCalls: quant(cw, 0), minVerts: quant(vw, 0), maxCalls: quant(cw, 1), maxVerts: quant(vw, 1), medCalls: base.calls, medVerts: base.verts,
    wlow, wdrop, wn: wcn.length, wminCalls: quant(wcn, 0), wminVerts: quant(wvn, 0), wmedCalls: wbase.calls, wmedVerts: wbase.verts,
    grow, loadedLate, frameMs, errs: m.errs, dropped: m.scores.length - sc.length, firstMs: at.length && tSwitch != null ? Math.round(at[0] - tSwitch) : null, firstFr: fr[0] ?? null, n0, ds: dsOf(m.ds) };
}
/** kênh TẬP VẬT của một giai đoạn xem: chỉ tính các khung của game từ lúc đổi góc gần nhất (pha B) — số khung, số khung góc
 *  nhìn đứng yên, số vật được vẽ mỗi khung, các lần vật «bị bỏ vẽ»:
 *    gone  = vật đã vẽ liên tiếp ≥ K khung với tư thế không đổi mà ở một khung không còn trong tập vẽ (biến mất — chớp một
 *            khung, vẽ lại ở khung sau bằng vật MỚI (gỡ rồi dựng lại), hay mất hẳn);
 *    blink / gap = vật đứng yên (chưa liên tiếp ≥ K khung) vẽ – bỏ 1 khung / bỏ ≥ 2 khung – vẽ lại đúng tư thế cũ;
 *    move  = vật ĐANG DI CHUYỂN vẽ – bỏ đúng MỘT khung – vẽ lại tiếp tục đúng chuyển động, khung bao nằm hẳn trong khung nhìn;
 *    rebuild = LUẬT 4 «GỠ RỒI DỰNG LẠI»: vật đứng yên đã vẽ ≥ DS_G (1 từ vòng 3 — trước đây 2, khe M34) khung (chưa ≥ K) rời tập vẽ, rồi trong ≤ DS_RB (30) khung có id LẦN ĐẦU được vẽ mang
 *              cùng hình học + vật liệu tới đúng chỗ cũ (góc nhìn đứng yên suốt) — bị gỡ rồi dựng lại thành vật MỚI, mỗi lần thiếu ≥ 1 khung;
 *    swapGap = CŨNG TÍNH (vòng 3, 16/12 — khe M33a; trước đây KHÔNG tính, chỉ in ra): như rebuild nhưng id mới KHÁC hình học / vật liệu (đổi bậc chi tiết mà có ≥ 1 khung trống) khi vật cũ đã vẽ < K khung;
 *    lost   = KHÔNG tính, chỉ in ra: vật đứng yên đã vẽ ≥ DS_G (chưa ≥ K) khung rời tập vẽ rồi quá DS_RB khung không có id mới nào tới chỗ (mất hẳn).
 *              lost là phần còn lại của ngoại lệ «vật mới xuất hiện chưa ≥ K khung» của phép đo — in ra để người đọc biết phép đo KHÔNG thấy bao nhiêu;
 *    swap  = vật biến mất nhưng ở ĐÚNG khung ấy có vật mới nằm đúng chỗ nó (engine đổi vật — nâng / hạ bậc chi tiết): không tính. */
function dsOf(d) {
  const c = (d && d.cut) || 0, st = d ? d.still.slice(c) : [], sz = d ? d.size.slice(c) : [], all = d ? d.ev : [], ev = all.filter((e) => e.f >= c);
  const pre = (f) => all.filter((e) => e.f < c && f(e)).length;   // sự kiện rơi vào vài khung trước lúc đổi góc (không thuộc pha này)
  return { hook: d ? d.hook : 0, n: st.length, still: st.reduce((a, b) => a + b, 0), minSize: sz.length ? Math.min(...sz) : 0, medSize: quant(sz, 0.5), gone: Math.max(0, (d ? d.gone || 0 : 0) - pre((e) => !e.g)), rebuild: Math.max(0, (d ? d.rebuild || 0 : 0) - pre((e) => !!e.rb && !e.pl)), swapGap: Math.max(0, (d ? d.swapGap || 0 : 0) - pre((e) => !!e.rb && !!e.pl)), lost: d && d.lostAt ? d.lostAt.filter((f) => f >= c).length : 0, swap: d ? d.swap || 0 : 0, blink: Math.max(0, (d ? d.blink : 0) - pre((e) => e.g === 1 && !e.mv && !e.rb)), gap: Math.max(0, (d ? d.gap : 0) - pre((e) => e.g > 1 && !e.mv && !e.rb)), move: Math.max(0, (d ? d.move || 0 : 0) - pre((e) => !!e.mv)), maxGap: d ? d.maxGap : 0, ev };
}
const fmtEv = (ev) => ev.slice(0, 4).map((e) => `khung ${e.f}: «${e.name}» (${e.type}${e.inst ? ', instanced' : ''}${e.mat ? ', ' + e.mat : ''}${e.parent ? ' trong «' + e.parent + '»' : ''}) ${e.rb && e.pl ? `bị gỡ khỏi tập vẽ, ${e.g} khung sau mới có một vật KHÁC (khác hình học / vật liệu) tới đúng chỗ nó (vật cũ đã vẽ ${e.run} khung liền)` : e.rb ? `bị gỡ khỏi tập vẽ rồi dựng lại thành vật MỚI cùng hình học + vật liệu ở đúng chỗ cũ — thiếu ${e.g} khung (vật cũ đã vẽ ${e.run} khung liền)` : e.g ? `bỏ ${e.g} khung${e.mv ? ' (vật đang di chuyển)' : ''}` : `biến mất sau ${e.run} khung vẽ liên tiếp`}`).join('; ');
const pctF = (x) => `${(x * 100).toFixed(2)} %`;
const nInt = (x) => Math.round(x).toLocaleString('en-US');
const fmtA = (a) => `${a.n} khung (mỗi khung ~${a.frameMs ? a.frameMs.toFixed(0) : '?'} ms) · lệch so với mẫu: trung vị ${pctF(a.p50)}, 95 % ≤ ${pctF(a.p95)}, lớn nhất ${pctF(a.max)} · khung có vật biến mất / hiện ra (≥ ${pctF(FLK.TOL_FRAME)} hoặc có khối 32×32 / 16×16 điểm ảnh đổi): ${a.flag} (trong đó ${a.blkN} khung chỉ thấy bằng khối 32×32, ${a.fineN} khung chỉ thấy bằng khối 16×16) · tam giác/khung bình thường ${nInt(a.medVerts)}, thấp nhất ${nInt(a.minVerts)}, cao nhất ${nInt(a.maxVerts)}; lệnh vẽ ${Math.round(a.medCalls)}, thấp nhất ${Math.round(a.minCalls)} (${a.nStats} khung được đọc số đo — mỗi 5 khung) · ngưỡng «vẽ thiếu» ${pctF(a.drop)} (nhiễu nửa trên của chính các số đo × ${FLK.DRAW_K}, sàn ${pctF(FLK.DRAW_DROP_MIN)}): ${a.low.length} khung · lượng vẽ TỪNG khung tính từ tập vật (${a.wn}/${a.n} khung của game đều đọc): lệnh vẽ ${Math.round(a.wmedCalls)}, thấp nhất ${a.wminCalls}; tam giác ${nInt(a.wmedVerts)}, thấp nhất ${nInt(a.wminVerts)}; ngưỡng ${pctF(a.wdrop)}: ${a.wlow.length} khung${a.dropped ? ` · bỏ ${a.dropped} lần đọc còn thấy ảnh góc cũ trên canvas` : ''}${a.firstMs != null ? ` · khung ĐẦU của góc mới đọc được ${a.firstMs} ms sau khi đổi góc` : ''} · TẬP VẬT mỗi khung: ${a.ds.n} khung của game, góc đứng yên ở ${a.ds.still}, ${a.ds.medSize} vật được vẽ mỗi khung (ít nhất ${a.ds.minSize}), ${a.ds.gone + a.ds.blink + a.ds.gap + a.ds.rebuild + a.ds.swapGap + a.ds.move} lần «vật bị bỏ vẽ» (vật đứng yên biến mất khỏi tập vẽ ${a.ds.gone}, chớp 1 khung ${a.ds.blink}, bỏ ≥ 2 khung ${a.ds.gap}, gỡ rồi dựng lại thành vật mới cùng hình học + vật liệu ${a.ds.rebuild}, gỡ rồi có vật KHÁC hình học / vật liệu tới chỗ sau ≥ 1 khung trống ${a.ds.swapGap}; vật đang di chuyển bị bỏ đúng một khung ${a.ds.move}${a.ds.swap ? `; engine đổi vật cùng chỗ trong cùng một khung (không tính): ${a.ds.swap}` : ''}${a.ds.lost ? `; không tính (vật cũ mới vẽ ${FLK.DS_G}–${FLK.DS_K - 1} khung): ${a.ds.lost} vật rời tập vẽ rồi mất hẳn` : ''})`;
/** kiểm tự bảo vệ: ảnh mẫu (mảng RGBA) phải là ảnh thật — không trong suốt, nhiều màu; trả chuỗi lỗi hoặc null */
const guardImg = (arr) => {
  if (!arr || !arr.length) return 'không có ảnh mẫu';
  const g = imageGuard(arr);
  if (g.opaque <= FLK.GUARD_OPAQUE) return `ảnh mẫu có ${Math.round(g.opaque * 100)} % điểm không trong suốt (cần > ${Math.round(FLK.GUARD_OPAQUE * 100)} %) — khung hình đọc ra trống, phép đo vô nghĩa`;
  if (g.colors < FLK.GUARD_COLORS) return `ảnh mẫu chỉ có ${g.colors} màu (cần ≥ ${FLK.GUARD_COLORS}) — khung hình đọc ra trống / một màu, phép đo vô nghĩa`;
  return null;
};
const saveThumbs = (evName, tag, thumbs) => { try { const dir = evidenceDir(evName); let i = 0; for (const t of thumbs) { if (t) writeRawRgba(t, FLK.TW, FLK.TH, path.join(dir, `${tag}-${++i}.png`)); } return dir; } catch (e) { return null; } };
/** đổi góc nhìn trong lúc máy xem đang bật. Trả { t: lúc đổi, n0: số khung game đã vẽ ở ngay lúc đó } — lần đọc nào
 *  còn thấy ảnh của khung vẽ trước lúc đổi (ảnh góc CŨ còn trên canvas) sẽ bị loại, khung ĐẦU của góc MỚI được xem. */
const switchView = async (page, cam) => { await page.evaluate(() => window.__hqAccMon.sync()); await setView(page, { ...cam, hour: 12 }); return page.evaluate(() => { window.__hqAccMon.sync(); return { t: performance.now(), n0: window.__hqAccMon.rendered }; }); };

/** PHÉP XEM NHÁY ở MỘT nơi (trang đã vào thế giới, đã cài PRESERVE_SRC + FLICKER_MON_SRC), camera X / Y là hai góc nhìn
 *  chỉ có thế giới tĩnh (không nhân vật đi ngang sát ống kính), đã ghim giờ 12 h:
 *    A. nhìn cố định 45 s ở góc X (vượt qua mốc nhả rác 30 s của game);
 *    B. lấy mẫu ở X → quay sang góc Y (X không được vẽ) 40 s → quay lại X, xem 6 s đầu, KỂ CẢ KHUNG ĐẦU TIÊN.
 *  Mỗi pha in hai dòng: (1) không khung hình nào có vật biến mất / hiện ra; (2) không khung nào vẽ thiếu lượng vật;
 *  pha B thêm: khung ĐẦU của góc cũ có ngay (≤ 1 s). Kèm kiểm tự bảo vệ (ảnh mẫu phải là ảnh thật; đổi góc thì ảnh thu đổi).
 *  Trả true nếu phép đo có nghĩa (đã chạy hết hai pha). */
export async function flickerWatch(rep, page, evName, where, X, Y) {
  const TW = FLK.TW, TH = FLK.TH;
  /** lấy mẫu ~2 s ở góc hiện tại: ảnh mẫu (trung vị) + mức vẽ bình thường (trung vị các khung có số đo, bỏ khung đầu) */
  const sample = async () => {
    await monStart(page, null, true); await sleep(FLK.REF_SEC * 1000); const r = await monStop(page);
    const calls = r.calls.filter((x) => x != null).slice(1), verts = r.verts.filter((x) => x != null).slice(1);
    const wcalls = (r.wcalls || []).filter((x) => x != null).slice(1), wverts = (r.wverts || []).filter((x) => x != null).slice(1);
    return { r, ref: medianThumb(r.thumbs), mv: movingMask(r.thumbs, 12, 2, TW, TH), refMed: { stats: { calls: quant(calls, 0.5), verts: quant(verts, 0.5) }, world: { calls: quant(wcalls, 0.5), verts: quant(wverts, 0.5) } } };   // mv = điểm ĐANG NHÍCH (lá lay, nước chảy) — không kết luận «vật nhỏ nháy» trên những điểm ấy; stats = số đo của game (frameStats, mỗi 5 khung), world = lượng vẽ từng khung theo tập vật
  };
    /** đặt góc nhìn, chờ cảnh nạp đứng yên — chưa đứng yên sau 45 s thì phép xem vô hiệu (vật đang hiện dần sẽ bị tính nhầm là «nháy») */
    const stand = async (cam) => {
      await setView(page, { ...cam, hour: 12 });
      const st = await waitDrawStable(page, { minMs: 3000, maxMs: 45000 });
      return rep.check(st.stable, `${where} — cảnh đã nạp đứng yên trước khi xem (lượng vẽ đứng yên sau ${Math.round(st.ms / 1000)} s)`, `${where} — sau 45 s lượng vẽ vẫn chưa đứng yên (${(st.tris || 0).toLocaleString('en-US')} tam giác, ${st.calls} lệnh vẽ mỗi khung): cảnh còn nạp dần, xem bây giờ sẽ tính nhầm vật đang hiện dần là «nháy» — máy đang quá bận, chạy lại lúc máy rảnh`);
    };
    /** đặt góc nhìn, chờ cảnh nạp đủ, lấy mẫu rồi xem `seconds` giây (trả null nếu cảnh không đứng yên) */
    const watch = async (cam, seconds) => {
      if (!(await stand(cam))) return null;
      const s = await sample();
      await monStart(page, s.ref, false, s.mv); await sleep(seconds * 1000); const m = await monStop(page);
      return { ...s, m, a: analyze(m, s.refMed, null) };
    };
  const report = (label, what, a, need, shots) => {
    rep.note(`  ${label} — ${what}: ${fmtA(a)}`);
    if (a.frameMs > FLK.BUSY_FRAME_MS) {   // máy bận: khung hình dài ra — chính mã cũ cũng hiện vật lại chậm / nạp dần, không phân biệt được với «nháy»
      rep.check(false, `${label} — ${what}: máy đủ nhanh để xem từng khung (mỗi khung hình trung bình ≤ ${FLK.BUSY_FRAME_MS} ms; mã cũ ở máy này khi rảnh ~18–25 ms, chạy song song một phép đo khác ~40 ms)`, `${label} — ${what}: mỗi khung hình trung bình ${a.frameMs.toFixed(0)} ms (${a.n} khung${a.flag ? `, ${a.flag} khung bị gắn cờ` : ''}) — quá chậm để phân biệt «vật nháy» với «vật hiện lại / nạp dần vì chậm» (lúc này chính mã cũ cũng vậy): hoặc máy đang bận, hoặc game đã chậm đi — phép xem vô hiệu: chạy lại lúc máy rảnh, vẫn vậy thì game chậm quá mức không xem được từng khung`);
      rep.note(`  → ảnh để soi (mẫu / khung lệch nhất): ${saveThumbs(evName, label.replace(/[^\w-]+/g, '_'), [shots?.ref ?? null, shots?.worst ?? null])}`);
      return;
    }
    if (a.loadedLate) {   // cảnh còn hiện dần khi bắt đầu xem: vật hiện thêm là do nạp chưa xong (máy chậm), không kết luận «nháy» được
      rep.check(false, `${label} — ${what}: cảnh đã nạp đủ trước khi xem (ở nửa sau giai đoạn lượng vẽ không vượt mức lấy mẫu quá ${pctF(FLK.LATE_MIN)})`, `${label} — ${what}: trong lúc xem lượng vẽ tăng thêm ${pctF(a.grow)} so với lúc lấy mẫu (tối đa ${nInt(a.maxVerts)} so với ${nInt(a.medVerts)} tam giác, ${Math.round(a.maxCalls)} so với ${Math.round(a.medCalls)} lệnh vẽ) trong khi ${a.flag}/${a.n} khung bị gắn cờ — cảnh còn hiện dần khi bắt đầu xem vì máy quá chậm lúc nạp: đây không phải «vật nháy», phép đo vô hiệu — chạy lại lúc máy rảnh`);
      rep.note(`  → ảnh để soi (mẫu / khung lệch nhất): ${saveThumbs(evName, label.replace(/[^\w-]+/g, '_'), [shots?.ref ?? null, shots?.worst ?? null])}`);
      return;
    }
    const okI = a.n >= need && a.flag === 0 && a.p95 <= FLK.TOL_P95 && a.errs === 0, okD = a.nStats >= 8 && a.low.length === 0 && a.wn >= need && a.wlow.length === 0;
    if (!(okI && okD)) rep.note(`  → ảnh để soi (mẫu / khung lệch nhất): ${saveThumbs(evName, label.replace(/[^\w-]+/g, '_'), [shots?.ref ?? null, shots?.worst ?? null])}`);
    rep.check(okI, `${label} — ${what}: không khung hình nào có vật biến mất / hiện ra (${a.flag}/${a.n} khung, 95 % khung lệch ≤ ${pctF(a.p95)})`, `${label} — ${what}: ${a.flag}/${a.n} khung hình có vật biến mất / hiện ra (lớn nhất ${pctF(a.max)})${a.n < need ? ` — chỉ xem được ${a.n} khung (cần ≥ ${need}), máy quá chậm` : ''}${a.errs ? ` · ${a.errs} khung không đọc được` : ''}`);
    rep.check(okD, `${label} — ${what}: không khung nào vẽ thiếu quá ${pctF(a.drop)} lượng vật — lượng vẽ của MỌI khung của game đều được đọc (${a.wn} khung; thấp nhất ${nInt(a.wminVerts)} / ${nInt(a.wmedVerts)} tam giác, ${a.wminCalls} / ${Math.round(a.wmedCalls)} lệnh vẽ một vật), số đo của chính game đọc thêm mỗi 5 khung (${a.nStats} khung; thấp nhất ${nInt(a.minVerts)} / ${nInt(a.medVerts)} tam giác, ${Math.round(a.minCalls)} / ${Math.round(a.medCalls)} lệnh vẽ)`,
      `${label} — ${what}: ${a.wlow.length}/${a.wn} khung của game vẽ thiếu quá ${pctF(a.wdrop)} lượng vật (thấp nhất ${nInt(a.wminVerts)} tam giác so với ${nInt(a.wmedVerts)}, lệnh vẽ ${a.wminCalls} so với ${Math.round(a.wmedCalls)} — tính từ tập vật được vẽ, đọc ở mọi khung)${a.low.length ? `; số đo của chính game (đọc mỗi 5 khung): ${a.low.length}/${a.nStats} khung có vẽ thiếu (thấp nhất ${nInt(a.minVerts)} so với ${nInt(a.medVerts)} tam giác, lệnh vẽ ${Math.round(a.minCalls)} so với ${Math.round(a.medCalls)})` : ''}${a.nStats < 8 ? ` — chỉ đọc được ${a.nStats} khung số đo của game` : ''}${a.wn < need ? ` — lượng vẽ từng khung chỉ đọc được ${a.wn}/${need} khung` : ''}`);
    // kênh TẬP VẬT (không phụ thuộc cỡ điểm ảnh): kiểm tự bảo vệ rồi mới kết luận
    const d = a.ds, dsOk = d.hook === 3 && d.n >= need && d.still >= FLK.DS_STILL * d.n && d.minSize >= FLK.DS_MIN;
    rep.check(dsOk, `${label} — ${what}: kênh tập vật đọc được từng khung của game (bọc đủ 3 móc của engine; ${d.n} khung, góc nhìn đứng yên ở ${d.still} khung; ${d.medSize} vật được vẽ mỗi khung, ít nhất ${d.minSize})`, `${label} — ${what}: kênh tập vật không đo được — ${d.hook !== 3 ? `chỉ bọc được ${d.hook}/3 móc của engine (renderer.frame / render / renderBufferDirect)` : d.n < need ? `chỉ đọc được ${d.n}/${need} khung của game (máy quá chậm)` : d.minSize < FLK.DS_MIN ? `móc ghi được quá ít lệnh vẽ của engine: chỉ ${d.minSize}…${d.medSize} vật mỗi khung (cần ≥ ${FLK.DS_MIN}) — engine vẽ cảnh bằng đường khác` : `góc nhìn chỉ đứng yên ở ${d.still}/${d.n} khung`} — không kết luận được «vật đang trong khung nhìn có bị bỏ vẽ không»`);
    const dsBad = d.gone + d.blink + d.gap + d.rebuild + d.swapGap + d.move, dsSum = `đã vẽ liên tục ≥ ${FLK.DS_K} khung rồi biến mất khỏi tập vẽ: ${d.gone}; vẽ – chớp đúng một khung – vẽ lại: ${d.blink}; bỏ nhiều khung liền rồi vẽ lại: ${d.gap}; gỡ rồi dựng lại thành vật MỚI cùng hình học + vật liệu ở đúng chỗ cũ: ${d.rebuild}; gỡ rồi có vật KHÁC hình học / vật liệu tới đúng chỗ cũ sau ≥ 1 khung trống: ${d.swapGap}; vật đang di chuyển bị bỏ đúng một khung rồi vẽ lại: ${d.move}; lâu nhất ${d.maxGap} khung`;
    // dòng kết in rõ NHỮNG GÌ KHÔNG TÍNH (phần phép đo không thấy) thay vì câu tuyệt đối — xem «LUẬT 4» + «GIỚI HẠN CÒN LẠI» ở chú thích monitorSrc
    rep.check(dsOk && dsBad === 0, `${label} — ${what}: không lần nào một vật đang được vẽ bị bỏ vẽ khi góc nhìn đứng yên — kể cả vật nhỏ, kể cả đúng một khung, kể cả bị gỡ rồi dựng lại thành vật MỚI ở khung sau (tập vật được vẽ: ${d.medSize} vật mỗi khung, ít nhất ${d.minSize}; 0 lần «vật đã vẽ liên tục ≥ ${FLK.DS_K} khung rồi biến mất khỏi tập vẽ», 0 lần «vẽ – bỏ – vẽ lại đúng tư thế cũ», ${d.rebuild} lần «vật đứng yên đã vẽ ≥ ${FLK.DS_G} khung bị gỡ rồi trong ≤ ${FLK.DS_RB} khung có vật MỚI cùng hình học + vật liệu ở đúng chỗ cũ», ${d.swapGap} lần «vật đứng yên đã vẽ ≥ ${FLK.DS_G} khung bị gỡ rồi trong ≤ ${FLK.DS_RB} khung có vật MỚI KHÁC hình học / vật liệu ở đúng chỗ cũ», 0 lần «vật đang di chuyển bị bỏ đúng một khung rồi vẽ lại tiếp tục chuyển động»; KHÔNG TÍNH: ${d.swap} lần engine đổi vật cùng chỗ trong cùng một khung; ${d.lost} vật mới vẽ ${FLK.DS_G}–${FLK.DS_K - 1} khung rời tập vẽ rồi mất hẳn; phép đo KHÔNG thấy: gỡ rồi dựng lại sau hơn ${FLK.DS_RB} khung khi cũ đã vẽ < ${FLK.DS_K} khung, vật đang di chuyển tắt ≥ 2 khung hay mất hẳn, vật đang di chuyển gỡ rồi dựng lại thành vật mới)`,
      `${label} — ${what}: ${dsBad} lần một vật đang được vẽ bị BỎ VẼ khi góc nhìn đứng yên (${dsSum}) — ${fmtEv(d.ev)}`);
  };
  rep.note(`${where}:`);
  // pha A — nhìn cố định
  const A = await watch(X, FLK.STAND_SEC);
  if (!A) return false;
  const g1 = guardImg(A.ref);
  if (!rep.check(!g1, `${where} — phép đo có nghĩa: ảnh mẫu là ảnh thật của góc nhìn (đục, nhiều màu)`, `${where} — ${g1}`)) { saveThumbs(evName, 'mau-rong', [A.ref, ...A.r.thumbs.slice(0, 2)]); return false; }
  rep.note(`  ảnh mẫu: ${Math.round(imageGuard(A.ref).opaque * 100)} % điểm không trong suốt, ${imageGuard(A.ref).colors} màu`);
  report(where, `pha A, nhìn cố định ${FLK.STAND_SEC} s`, A.a, 20, { ref: A.ref, worst: A.m.worstThumb });
  // pha B — lấy lại mẫu ở hướng X, chụp mẫu hướng quay đi (kiểm tự bảo vệ), quay đi 40 s rồi quay lại, xem kể cả khung đầu
  if (!(await stand(X))) return false;
  const sx = await sample(), refX = sx.ref;
  await setView(page, { ...Y, hour: 12 }); await sleep(800);
  const sy = await sample(), refY = sy.ref;
  const g2 = guardImg(refX) || guardImg(refY), turned = changedFrac(refX, refY);
  if (!rep.check(!g2 && turned >= FLK.GUARD_TURN, `${where} — phép đo có nghĩa: đổi góc nhìn thì ảnh thu khác (${Math.round(turned * 100)} % điểm khác)`, `${where} — ${g2 || `đổi góc nhìn mà ảnh thu chỉ khác ${Math.round(turned * 100)} % điểm (cần ≥ ${Math.round(FLK.GUARD_TURN * 100)} %) — máy xem không nhìn khung thật`}`)) { saveThumbs(evName, 'doi-goc', [refX, refY]); return false; }
  await sleep(FLK.AWAY_SEC * 1000);
  await monStart(page, refX, false, sx.mv);                // bật máy xem TRƯỚC khi quay lại
  const sw = await switchView(page, X);
  await sleep(FLK.BACK_SEC * 1000); const m = await monStop(page);
  const b = analyze(m, sx.refMed, sw.t, sw.n0);
  report(where, `pha B, quay đi ${FLK.AWAY_SEC} s rồi quay lại, ${FLK.BACK_SEC} s đầu`, b, 8, { ref: refX, worst: m.worstThumb });
  rep.check(b.firstMs != null && b.firstMs >= -50 && b.firstMs <= FLK.FIRST_FRAME_MS, `${where} — pha B: khung ĐẦU TIÊN của góc nhìn cũ được xem (${b.firstMs} ms sau khi đổi góc)`, `${where} — pha B: ${b.firstMs == null ? 'không đọc được khung nào của góc mới trong 6 s đầu' : `khung đầu tiên của góc mới đọc được sau ${b.firstMs} ms (cho phép −50…${FLK.FIRST_FRAME_MS} ms)`} — khung đầu không nằm trong tầm xem, phép đo không chứng minh được «vật có ngay ở khung đầu»`);
  return true;
}
