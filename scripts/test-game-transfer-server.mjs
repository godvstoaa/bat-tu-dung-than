// ============================================================================
//  TEST MÁY CHỦ THẬT — chuyển xu ảo an toàn (transfer.js × Economy DO qua WS).
//  Phạm vi người dùng: hoàn tất phục hồi tiền — XU ẢO trong game (không phải tiền thật).
//
//  DEPENDENCY MÁY CHỦ DEV (bắt buộc đọc):
//  · Máy chủ dev thật `npm run dev:mmo` (scripts/dev-mmo.mjs → wrangler dev + workerd, mặc định
//    cổng 8788, ECONOMY DO bật theo wrangler.jsonc). Cổng QA chạy script bằng `node` trực tiếp mà
//    không dựng máy chủ → scripts/dev-mmo-harness.mjs tự dựng máy chủ THẬT khi cổng vắng (xoá
//    state scratch dev, KHÔNG mock máy chủ); máy chủ đã chạy sẵn thì tái dùng. SKIP exit 3 chỉ
//    còn là chốt an toàn nếu probe sau-harness vẫn không thấy máy chủ (không bao giờ tự pass).
//  · API thật được test: src/game/transfer.js (applyTransfer + createTransfer chạy trên
//    máy chủ qua worker/economy.js → src/game/econ-core.js › op_transfer) và giao thức
//    net/protocol: welcome {you, u, transfer:true} · gói {t:'ec',op:'transfer',a:{u,k,dir,xu},q}
//    → ec_res {ok, dup?, receipt{v,u,k,dir,xu,outcome,purseAfter,at}, purse, q}.
//
//  Chạy:  node scripts/test-game-transfer-server.mjs [base]
//  · base mặc định http://127.0.0.1:8788 — CHỈ nhận loopback (127.0.0.1 / localhost / ::1);
//    base khác (máy chủ thật) → từ chối, exit 1. Mọi kết nối WS đóng sạch trong finally.
//  · Timeout rõ ràng: nối WS / mỗi gói hỏi–đáp 8000 ms (dải 6–10 s); watchdog toàn cục 180 s
//    thoát 1 — script không bao giờ treo vô hạn.
//
//  Mã lối ra: 0 = mọi test đạt · 1 = có test đỏ / base sai / watchdog · 3 = SKIP (không thấy máy chủ dev).
//  Ví (tài sản) LUÔN đối chiếu qua `me.purse` của máy chủ (op 'me', số sống) — KHÔNG dùng
//  purse lịch sử trong receipt/fx làm bằng chứng số dư; receipt.purseAfter chỉ dùng để kiểm
//  ngữ nghĩa dup (biên nhận cũ giữ nguyên), không phải ví.
// ============================================================================
import assert from 'node:assert/strict';
import * as T from '../src/game/transfer.js';
import { stableId } from '../src/game/auth-core.js';
import { ensureDevServer, stopServers } from './dev-mmo-harness.mjs';

const TIMEOUT = 8000;            // 6–10 s: nối WS và chờ mỗi gói đáp
const WATCHDOG_MS = 180000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// watchdog 180 s chỉ đếm thời gian TEST (bật sau khi harness dựng máy chủ xong — thời gian boot không tính)

// --- CLI: base mặc định, chỉ loopback (không bao giờ chạy vào máy chủ thật) ---
function parseBase(raw) {
  let u;
  try { u = new URL(raw); } catch (e) { return null; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  const h = u.hostname.toLowerCase();
  if (!['127.0.0.1', 'localhost', '::1', '[::1]'].includes(h)) return null;
  return u;
}
const BASE_URL = parseBase(process.argv[2] || 'http://127.0.0.1:8788');
if (!BASE_URL) { console.error('✗ base phải là http(s) trên loopback (127.0.0.1 / localhost / ::1) — từ chối chạy vào máy chủ thật.'); process.exit(1); }
const WS_BASE = `${BASE_URL.protocol === 'https:' ? 'wss' : 'ws'}://${BASE_URL.host}`;

// cổng QA không dựng máy chủ → harness tự dựng máy chủ dev THẬT (wrangler dev, không mock) khi cổng vắng
const server = await ensureDevServer({ base: BASE_URL.origin });
const watchdog = setTimeout(() => { console.error('✗ watchdog: script treo quá 180s — buộc thoát'); process.exit(1); }, WATCHDOG_MS);

// --- máy chủ dev có đang chạy không? (chỉ hỏi — chốt an toàn sau-harness, phải thấy mới chạy) ---
async function serverUp() {
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 3000);
    const r = await fetch(BASE_URL.origin + '/', { signal: ac.signal }); // bất kỳ mã HTTP nào = có máy chủ
    clearTimeout(t);
    return !!r;
  } catch (e) { return false; }
}
if (!(await serverUp())) {
  console.log(`SKIP (exit 3): không thấy máy chủ dev ở ${BASE_URL.origin}. Chạy 'npm run dev:mmo' (cổng 8788) rồi chạy lại — script không tự khởi động máy chủ.`);
  process.exit(3);
}

// --- khách WS thuần (mô phỏng đúng luồng src/game/net.js: hello → welcome → ask ec) ---
const open = []; // mọi socket đã mở — đóng sạch trong finally
function connect(room, pid, name = 'KhachTest') {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS_BASE}/ws/quan?room=${room}`);
    const c = { ws, inbox: [], closed: null, q: 0, waiting: new Map(), pid };
    const timer = setTimeout(() => { try { ws.close(); } catch (e) { /* bỏ qua */ } reject(new Error(`không mở được WS ${WS_BASE} trong ${TIMEOUT}ms`)); }, TIMEOUT);
    ws.onopen = () => { clearTimeout(timer); open.push(c); resolve(c); };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(typeof e.data === 'string' ? e.data : ''); } catch (err) { return; }
      const w = c.waiting.get(m.q); // gói có q (ec_res…) → trả đúng người hỏi; không q (welcome/join…) → vào hộp thư
      if (w) { c.waiting.delete(m.q); clearTimeout(w.timer); w.resolve(m); return; }
      c.inbox.push(m);
    };
    ws.onclose = (ev) => {
      c.closed = ev?.code ?? null;
      for (const [, w] of c.waiting) { clearTimeout(w.timer); w.resolve({ t: 'ec_res', ok: false, err: 'offline' }); } // không để waiter treo khi máy chủ ngắt
      c.waiting.clear();
    };
    ws.onerror = () => {};
  });
}
function ask(c, o, ms = TIMEOUT) {
  if (c.ws.readyState !== 1) return Promise.resolve({ t: 'ec_res', ok: false, err: 'offline' });
  const q = ++c.q;
  return new Promise((resolve) => {
    const timer = setTimeout(() => { if (c.waiting.has(q)) { c.waiting.delete(q); resolve({ t: 'ec_res', ok: false, err: 'timeout' }); } }, ms);
    c.waiting.set(q, { resolve, timer });
    c.ws.send(JSON.stringify({ ...o, q }));
  });
}
async function waitMsg(c, pred, ms = TIMEOUT) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const i = c.inbox.findIndex(pred);
    if (i >= 0) return c.inbox.splice(i, 1)[0];
    await sleep(25);
  }
  throw new Error('hết giờ chờ gói (' + ms + 'ms): ' + pred.toString());
}
/** hello đúng như net.js gửi; trả welcome. pid quyết định u ổn định (auth-core.stableId). */
async function hello(c) {
  c.ws.send(JSON.stringify({ t: 'hello', name: 'KhachTest', robe: '水', pid: c.pid }));
  const w = await waitMsg(c, (m) => m.t === 'welcome');
  c.welcome = w;
  return w;
}
const ec = (c, op, a = {}) => ask(c, { t: 'ec', op, a });
/** ví máy chủ SỐNG — bằng chứng tài sản duy nhất (me.purse), không dùng purse lịch sử */
const purseOf = async (c) => { const r = await ec(c, 'me'); assert.equal(r.ok, true, `op me lỗi: ${JSON.stringify(r).slice(0, 120)}`); assert.ok(Number.isSafeInteger(r.purse)); return r.purse; };
/** sender thật cho createTransfer: gửi envelope WS thật; chế độ «lost» = máy chủ commit xong (đã nhận ec_res) mới văng lỗi mô phỏng ack thất lạc */
function wsSender(c) {
  let mode = 'ok';
  const fn = async (p) => {
    const r = await ask(c, { t: 'ec', op: 'transfer', a: { u: p.u, k: p.k, dir: p.dir, xu: p.xu } });
    fn.raws.push(r);
    if (mode === 'lost') throw new Error('LOST_ACK_AFTER_COMMIT');
    return r;
  };
  fn.raws = [];
  fn.lost = () => { mode = 'lost'; };
  return fn;
}
/** bộ lưu tạm trong RAM đúng interface browser storage (getItem/setItem) — thay localStorage khi test */
function memStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(String(k), String(v)), removeItem: (k) => m.delete(k), _m: m };
}
const SAVE_KEY = 'hq-save-v1';
const MAKE_CONTROLLER = (state, storage, send, u) => T.createTransfer({
  getState: () => state, storage, storageKey: SAVE_KEY,
  source: () => ({ mode: 'server', capable: true, u }),
  send, lock: async (fn) => fn(), now: Date.now, // makeKey mặc định: randomUUID không gạch — đúng luật transferKey 8–64
});

// --- dữ liệu chạy: pid khách MỚI mỗi lần → u mới mỗi lần, không đụng sổ của lần trước ---
const PID = 't-' + crypto.randomUUID(); // /^[a-z0-9-]{8,40}$/i
const ROOM = 10 + Math.floor(Math.random() * 10);
const K1 = crypto.randomUUID().replace(/-/g, ''); // khóa deposit dùng chung các bước idempotency
const U_SAI = '000000000000'; // đúng hình dạng 12 hex nhưng KHÔNG phải own u
let passed = 0, failed = null, done = false;
const step = async (name, fn) => { await fn(); passed++; console.log('✓', name); };

try {
  console.log(`# devserver: ${BASE_URL.origin} (harness ${server.started ? 'vừa tự dựng — npm run dev:mmo' : 'tái dùng máy chủ đang chạy'})`);
  console.log(`# pid khách lần chạy này: ${PID} · phòng ${ROOM} · xu ảo (không phải tiền thật)`);

  const c1 = await connect(ROOM, PID);
  const w1 = await hello(c1);
  const U = w1.u;

  await step('welcome: khách nhận own u (12 hex theo pid) + cờ transfer=true', async () => {
    assert.equal(typeof w1.you, 'string', 'welcome.you (id kết nối)');
    assert.match(U, /^[0-9a-f]{12}$/, 'welcome.u là mã ổn định 12 hex');
    assert.equal(U, await stableId(PID), 'u phải khớp công thức auth-core.stableId(pid) — own identity');
    assert.equal(w1.transfer, true, 'máy chủ dev phải bật Economy (welcome.transfer)');
  });

  await step('deposit 100 lần đầu: applied, receipt khớp envelope, purseAfter=100', async () => {
    const r = await ec(c1, 'transfer', { u: U, k: K1, dir: 'deposit', xu: 100 });
    assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200));
    assert.ok(!r.dup, 'lần đầu không được là dup');
    assert.equal(r.receipt.v, 1);
    assert.deepEqual([r.receipt.u, r.receipt.k, r.receipt.dir, r.receipt.xu], [U, K1, 'deposit', 100]);
    assert.equal(r.receipt.outcome, 'applied');
    assert.equal(r.receipt.purseAfter, 100);
    assert.ok(Number.isSafeInteger(r.receipt.at));
  });

  await step('deposit 100 CÙNG khóa k: dup trả lại biên nhận cũ, ví không cộng thêm', async () => {
    const r = await ec(c1, 'transfer', { u: U, k: K1, dir: 'deposit', xu: 100 });
    assert.equal(r.ok, true);
    assert.equal(r.dup, true, 'gọi lại cùng khóa phải là dup (idempotency external_id)');
    assert.equal(r.receipt.outcome, 'applied');
    assert.equal(r.receipt.purseAfter, 100, 'biên nhận cũ giữ nguyên purseAfter');
  });

  await step('backend me.purse = 100 — đối chiếu ví máy chủ sống (me.purse), không dùng purse lịch sử', async () => {
    assert.equal(await purseOf(c1), 100);
  });

  await step('payload lệch cùng khóa (withdraw 100 theo k đã deposit) → transfer_mismatch, ví nguyên', async () => {
    const r = await ec(c1, 'transfer', { u: U, k: K1, dir: 'withdraw', xu: 100 });
    assert.equal(r.ok, false);
    assert.equal(r.err, 'transfer_mismatch');
    assert.equal(await purseOf(c1), 100, 'mismatch không được đụng ví máy chủ');
  });

  await step('a.u sai (không phải own u) → transfer_identity trước khi ghi sổ, ví nguyên', async () => {
    const r = await ec(c1, 'transfer', { u: U_SAI, k: crypto.randomUUID().replace(/-/g, ''), dir: 'deposit', xu: 100 });
    assert.equal(r.ok, false);
    assert.equal(r.err, 'transfer_identity');
    assert.equal(await purseOf(c1), 100, 'danh tính sai thì không ghi gì');
  });

  // --- mất ack ĐÚNG NGHĨA trên máy chủ thật: createTransfer (client) gửi qua WS thật (Economy DO),
  //     máy chủ commit xong (ec_res đã về) mới văng lỗi; reload state từ storage tạm rồi recover
  //     qua CÙNG DO — phải trả dup đúng 1 lần, tổng tiền máy + mây giữ nguyên. ---
  const basePurse = await purseOf(c1); // 100 xu của sáu ca đầu, không phải ví rỗng
  const storage = memStorage();
  const st1 = { v: 1, life: { xu: 1000 }, transfer: { v: 1, serial: 0, pending: null, last: null }, savedAt: null };
  storage.setItem(SAVE_KEY, JSON.stringify(st1));
  let ws3, sendB, cB, st2;

  await step('lost-ack deposit: commit xong mới mất ack → reload → recover cùng DO → dup đúng 1 lần, tổng hai ví không đổi', async () => {
    const ws2 = await connect(ROOM, PID); // «thiết bị cũ»: attempt qua socket riêng, cùng pid
    assert.equal((await hello(ws2)).u, U, 'cùng pid qua kết nối lại → cùng own u');
    const sendA = wsSender(ws2);
    sendA.lost();
    const cA = MAKE_CONTROLLER(st1, storage, sendA, U);
    const r1 = await cA.submit('deposit', 100);
    assert.equal(r1.ok, false); assert.equal(r1.err, 'transfer_waiting', 'mất ack → client KHÔNG tự đoán kết quả');
    assert.equal(st1.life.xu, 900, 'deposit đã reserve 100 trên ví máy TRƯỚC khi gửi');
    const k0 = st1.transfer.pending?.k;
    assert.match(k0, /^[A-Za-z0-9_-]{8,64}$/);
    ws3 = await connect(ROOM, PID); // «mở lại app»: socket mới, CÙNG pid
    assert.equal((await hello(ws3)).u, U, 'sau reload vẫn đúng own u');
    assert.equal(await purseOf(ws3), basePurse + 100, 'máy chủ ĐÃ cộng thêm 100 trước khi ack mất');
    ws2.ws.close();
    st2 = JSON.parse(storage.getItem(SAVE_KEY));
    assert.equal(st2.transfer.pending?.k, k0, 'pending phải nằm trên disk trước khi gửi');
    sendB = wsSender(ws3);
    cB = MAKE_CONTROLLER(st2, storage, sendB, U);
    const r2 = await cB.recover();
    assert.equal(r2.ok, true, JSON.stringify(r2).slice(0, 200));
    assert.equal(r2.recovered, true);
    assert.equal(r2.purse, basePurse + 100);
    assert.equal(sendB.raws.length, 1, 'recover gửi lại ĐÚNG 1 gói');
    assert.equal(sendB.raws[0].dup, true, 'máy chủ trả dup — KHÔNG cộng tiền lần hai');
    assert.equal(sendB.raws[0].receipt.purseAfter, basePurse + 100);
    assert.equal(st2.life.xu, 900, 'dup không đụng ví máy');
    assert.equal(st2.transfer.pending, null);
    assert.equal(st2.transfer.last?.k, k0);
    assert.equal(await purseOf(ws3), basePurse + 100, 'me.purse chỉ tăng một lần');
    assert.equal(st2.life.xu + await purseOf(ws3), 1000 + basePurse, 'tổng hai ví bảo toàn');
  });

  await step('lost-ack withdraw: commit xong mất ack → reload → recover dup đúng 1 lần, trở về số dư nền', async () => {
    sendB.lost();
    const rw1 = await cB.submit('withdraw', 100);
    assert.equal(rw1.ok, false); assert.equal(rw1.err, 'transfer_waiting');
    assert.equal(st2.life.xu, 900, 'withdraw chưa trừ ví máy khi chưa có ack');
    const kw = st2.transfer.pending?.k;
    assert.equal(await purseOf(ws3), basePurse, 'máy chủ ĐÃ trừ 100 trước khi ack mất');
    const ws4 = await connect(ROOM, PID);
    assert.equal((await hello(ws4)).u, U, 'socket thứ tư, cùng pid → cùng own u');
    const st3 = JSON.parse(storage.getItem(SAVE_KEY));
    assert.equal(st3.transfer.pending?.k, kw);
    const sendC = wsSender(ws4);
    const cC = MAKE_CONTROLLER(st3, storage, sendC, U);
    const rx = await cC.recover();
    assert.equal(rx.ok, true, JSON.stringify(rx).slice(0, 200));
    assert.equal(rx.purse, basePurse);
    assert.equal(sendC.raws.length, 1);
    assert.equal(sendC.raws[0].dup, true, 'withdraw recover phải dup — KHÔNG rút lần hai');
    assert.equal(sendC.raws[0].receipt.purseAfter, basePurse);
    assert.equal(st3.life.xu, 1000, 'withdraw applied: máy nhận lại 100 → máy khách về 1000');
    assert.equal(st3.transfer.pending, null);
    assert.equal(await purseOf(ws4), basePurse, 'me.purse trở về số dư trước hai ca mất ack');
    assert.equal(st3.life.xu + await purseOf(ws4), 1000 + basePurse, 'tổng hai ví bảo toàn sau rút');
  });

  done = true;
} catch (e) {
  failed = e;
} finally {
  for (const c of open) { try { c.ws.close(); } catch (err) { /* đã đóng */ } }
  await sleep(200); // nhịp cho đóng sạch mọi WS
  clearTimeout(watchdog);
  await stopServers(); // chỉ tắt đúng tiến trình harness này dựng (taskkill cả cây — không để workerd zombie)
  if (failed) {
    console.error('✗', failed.message);
    console.log(`\n${passed} test đạt — CÓ LỖI (exit 1)`);
    process.exit(1);
  }
  if (done) {
    console.log(`\n${passed} test đạt (exit 0)`);
    process.exit(0);
  }
}
