// ============================================================================
//  TEST KHÔI PHỤC TÀI KHOẢN (H2 — xung đột bản mây: backup trước thay, không tự thay âm thầm,
//  keepLocal không claim rev khi push hỏng, touch trong lúc push không bị mất; H3 — phản hồi lưu fail).
//  Thuần Node: mock HTTP qua `request` tiêm vào createAccount (fallback: gán globalThis.fetch cùng mock).
//  Chạy: node scripts/test-game-recovery-account.mjs
//  Nguồn: src/game/account.js · docs/designs/HYDRATE-CLOUD-DESIGN.md §2. Khóa backup: `${storageKey}:cloudbak`
//  (source có thể đặt thẳng hoặc xoay `:0`/`:1` — test quét tiền tố `${KEY}:cloudbak`, không khóa cứng số bản xoay).
//  createAccount giữ nguyên đối số cũ ({ getState, storageKey, storage, onChange }) + tùy chọn `request`.
//  KHÔNG bắt thứ không yêu cầu: không test auto-retry, không test dọn quota/xóa data, không khóa cứng chuỗi err.
// ============================================================================
import assert from 'node:assert/strict';
import { KEY, createState } from '../src/game/state.js';
import { createAccount } from '../src/game/account.js';
import { cloudBody } from '../src/game/auth-core.js';

const NOW = new Date('2026-11-17T10:00:00');
let passed = 0;
const fails = [];
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('✓', name); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
};

// app chạy trong trình duyệt — Node cần stub window trước khi tạo account (account.js đọc window.Capacitor)
globalThis.window = { addEventListener() {} };

function memStore() {
  const m = new Map();
  const st = {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { if (st.fail && st.fail(k)) throw new Error('QuotaExceeded'); m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    keys: () => [...m.keys()],
    _m: m,
  };
  return st;
}

// Mock HTTP: đối tượng vừa fetch-shape (có .json() cho api() hiện tại) vừa dàn body ra ngoài
// (nếu `request` được dùng thay cả lớp api thì kết quả vẫn có đủ status/ok/rev/body/me…).
const res = (body) => ({ status: 200, ...body, json: async () => body });
function makeTransport() {
  const calls = [];
  const routes = new Map(); // 'METHOD path' → body | async (opt) => body
  const send = async (path, opt = {}) => {
    const method = opt.method || 'GET';
    calls.push({ method, path, body: opt.body });
    const h = routes.get(`${method} ${path}`);
    if (!h) return res({ ok: false, err: `no_route:${method} ${path}` });
    const body = typeof h === 'function' ? await h(opt) : h;
    return res(body);
  };
  send.calls = calls;
  send.route = (k, v) => routes.set(k, v);
  return send;
}

function baseState() {
  const s = createState(NOW);
  s.player = { name: 'Gió', birth: { y: 1995, m: 5, d: 5 } };
  s.profiles = [{ id: 'p1', label: 'Bản thân', year: 1995, month: 5, day: 5 }];
  s.phucKhi = 123; s.xp = 777; s.lifeXpStart = 777;
  s.cloud = { uid: 'u1', rev: 4, at: 123 }; // máy này đã gắn tài khoản u1, mây rev 4
  return s;
}
const AUTH = [['GET /api/auth/config', { ok: true }], ['GET /api/auth/me', { ok: true, me: { uid: 'u1', name: 'Thử' } }]];
async function makeAccount({ state = baseState(), routes = [], failOn = null, withRequest = true } = {}) {
  const storage = memStore();
  const orig = JSON.stringify(state);
  storage.setItem(KEY, orig);
  storage.fail = failOn; // lỗi ghi chỉ áp dụng SAU khi đã nạp bản gốc (mô phỏng quota đầy khi chơi)
  const t = makeTransport();
  for (const [k, v] of [...AUTH, ...routes]) t.route(k, v);
  globalThis.fetch = t; // wiring-agnostic: behavior test phải đúng dù request đi qua đường tiêm hay fetch toàn cục
  const opt = { getState: () => state, storageKey: KEY, storage, onChange() {} };
  if (withRequest) opt.request = t;
  const acc = createAccount(opt);
  await acc.init();
  return { acc, storage, t, orig, state };
}
const cloudSaveOf = (state, phucKhi) => ({ ...cloudBody(state), phucKhi });
const hasBak = (storage) => storage.keys().find((k) => k.startsWith(`${KEY}:cloudbak`));

// 1) Đối số cũ + `request` tiêm được: mọi call HTTP phải qua request, không rơi xuống fetch toàn cục
{
  const sentinel = [];
  globalThis.fetch = async (...a) => { sentinel.push(a); return res({ ok: false, err: 'global_fetch_used' }); };
  const t = makeTransport();
  for (const [k, v] of AUTH) t.route(k, v);
  await test('createAccount: giữ nguyên đối số cũ, `request` tiêm được — HTTP đi qua request, không qua fetch toàn cục', async () => {
    const acc = createAccount({ getState: () => createState(NOW), storageKey: KEY, storage: memStore(), onChange() {}, request: t });
    const me = await acc.init();
    assert.equal(acc.me?.uid, 'u1', `init qua request tiêm phải đăng nhập được (me=${JSON.stringify(acc.me)})`);
    assert.equal(sentinel.length, 0, `request tiêm phải thay fetch toàn cục — fetch toàn cục vẫn bị gọi ${sentinel.length} lần`);
    assert.ok(t.calls.length >= 2, `config+me phải đi qua request, đang ${t.calls.length} call`);
    assert.ok(me?.uid === 'u1');
  });
}

// 2) useCloud trả { ok } + BACKUP TRƯỚC KHI THAY: chuỗi gốc còn nguyên ở `${KEY}:cloudbak…`, đọc lại vẫn còn
await test('useCloud: trả {ok:true}, ghi bản mây, backup chuỗi gốc vào KEY:cloudbak trước khi thay — đọc lại vẫn còn', async () => {
  const { acc, storage, orig, state } = await makeAccount();
  const r = await acc.useCloud(cloudSaveOf(state, 999), 7);
  assert.ok(r && r.ok === true, `useCloud phải trả { ok: true }, đang trả: ${JSON.stringify(r)}`);
  const nowRaw = storage.getItem(KEY);
  assert.notEqual(nowRaw, orig, 'useCloud phải ghi bản mây xuống KEY');
  const p = JSON.parse(nowRaw);
  assert.equal(p.phucKhi, 999, 'nội dung mây phải được ghi (phucKhi 999)');
  assert.equal(p.cloud?.uid, 'u1'); assert.equal(p.cloud?.rev, 7); assert.equal(typeof p.cloud?.at, 'number');
  const bak = hasBak(storage);
  assert.ok(bak, `phải có backup tại khóa ${KEY}:cloudbak… trước khi thay — keys: ${storage.keys().join(',')}`);
  assert.equal(storage.getItem(bak), orig, 'backup phải là chuỗi gốc y hệt (không parse/serialize lại)');
  assert.equal(storage.getItem(bak), orig, 'backup phải đọc được về sau (không bị xoá/tài nguyên bị tiêu)');
});

// 3) Backup fail ⇒ HỦY thay thế: KEY nguyên, không ghi đè
await test('useCloud khi ghi backup hỏng: trả {ok:false}, bản máy giữ nguyên giá trị cũ', async () => {
  const { acc, storage, orig, state } = await makeAccount({ failOn: (k) => k.startsWith(`${KEY}:cloudbak`) });
  const r = await acc.useCloud(cloudSaveOf(state, 999), 7);
  assert.ok(r, `useCloud phải trả kết quả, đang: ${JSON.stringify(r)}`);
  assert.equal(r.ok, false, `backup fail phải chặn thay thế (ok:false), đang: ${JSON.stringify(r)}`);
  assert.equal(storage.getItem(KEY), orig, 'bản máy phải còn nguyên khi backup hỏng');
});

// 4) Ghi bản gộp fail ⇒ máy + backup đều còn
await test('useCloud khi ghi bản gộp hỏng: trả {ok:false}, KEY giữ nguyên VÀ backup vẫn còn', async () => {
  const { acc, storage, orig, state } = await makeAccount({ failOn: (k) => k === KEY });
  const r = await acc.useCloud(cloudSaveOf(state, 999), 7);
  assert.ok(r, `useCloud phải trả kết quả, đang: ${JSON.stringify(r)}`);
  assert.equal(r.ok, false, `ghi bản gộp fail phải báo ok:false (không nuốt lỗi), đang: ${JSON.stringify(r)}`);
  assert.equal(storage.getItem(KEY), orig, 'KEY phải giữ nguyên khi ghi fail (setItem nguyên tử không đè)');
  const bak = hasBak(storage);
  assert.ok(bak && storage.getItem(bak) === orig, 'backup chuỗi gốc vẫn phải còn');
});

// 5) sync: đã gắn tài khoản + mây mới hơn + máy đang có thay đổi chưa đẩy ⇒ 'choose', KHÔNG tự thay âm thầm
await test('sync linked + mây rev 9 > máy rev 4 + dirty: trả action "choose", KEY không bị tự thay', async () => {
  const { acc, storage, t, orig, state } = await makeAccount();
  t.route('GET /api/save', { ok: true, rev: 9, body: JSON.stringify(cloudSaveOf(state, 999)), updated: 4242 });
  acc.touch(); // máy có tiến độ chưa xác định đã lên mây chưa
  const r = await acc.sync();
  assert.ok(r, `sync phải trả kết quả, đang: ${JSON.stringify(r)}`);
  assert.equal(r.action, 'choose', `mây mới hơn khi máy đang dirty phải mở chooser (choose), KHÔNG tự thay — đang: ${JSON.stringify(r)}`);
  assert.equal(r.rev, 9, 'chooser phải mang rev mây');
  assert.ok(r.cloud, 'chooser phải mang bản mây');
  assert.equal(storage.getItem(KEY), orig, 'chưa chọn thì không được đụng bản máy (không tự useCloud)');
});

// 6) keepLocal push hỏng (HTTP): KHÔNG claim rev; thử lại gặp conflict vẫn chưa đồng bộ
await test('keepLocal khi HTTP hỏng: s.cloud.rev giữ 4 (không claim 9), synced=false, dirty=true; retry 409 vẫn chưa đồng bộ', async () => {
  const { acc, storage, t, orig, state } = await makeAccount({ routes: [['PUT /api/save', { ok: false, err: 'offline' }]] });
  const r = await acc.keepLocal(9);
  assert.ok(r, `keepLocal phải trả kết quả push, đang: ${JSON.stringify(r)}`);
  assert.equal(state.cloud?.rev, 4, `push hỏng không được claim rev trong bộ nhớ — đang ${JSON.stringify(state.cloud)}`);
  assert.equal(JSON.parse(storage.getItem(KEY)).cloud?.rev, 4, 'storage cũng không được ghi rev ảo');
  assert.equal(acc.synced, false, `chưa đẩy được thì chưa đồng bộ — synced=${acc.synced}`);
  assert.equal(acc.dirty, true, `sau push hỏng phải còn dirty để thử lại — dirty=${JSON.stringify(acc.dirty)}`);
  // thử lại lần 2: máy chủ trả 409 conflict (máy khác đã ghi)
  t.route('PUT /api/save', { ok: false, err: 'conflict' });
  const r2 = await acc.push(true);
  assert.equal(r2?.ok, false);
  assert.equal(state.cloud?.rev, 4, 'conflict cũng không được claim rev');
  assert.equal(acc.synced, false, `409 vẫn CHƯA đồng bộ — synced=${acc.synced} (HUD không được hiện «đã lưu»)`);
  assert.equal(acc.dirty, true, `409 phải giữ dirty (bản máy chưa lên mây) — dirty=${JSON.stringify(acc.dirty)}`);
  assert.ok(acc.conflict, `phải lộ trạng thái conflict để UI mở chooser — conflict=${JSON.stringify(acc.conflict)}`);
  assert.equal(storage.getItem(KEY), orig, 'máy chủ thắng rev — máy không tự ghi đè');
});

// 7) touch() trong lúc push đang bay: dirty phải sống sót tới lượt push KẾ
await test('touch trong lúc push (kết quả ok): dirty còn true sau push đó, push kế phải gom nó', async () => {
  let resolvePut;
  const { acc, t } = await makeAccount({ routes: [['PUT /api/save', () => new Promise((res) => { resolvePut = res; })]] });
  const p = acc.push(true); // đang bay
  assert.equal(t.calls.filter((c) => c.method === 'PUT').length, 1, 'PUT đang treo');
  acc.touch(); // đổi dữ liệu trong lúc bay
  resolvePut({ ok: true, rev: 5, updated: 99 });
  const r = await p;
  assert.equal(r.ok, true);
  assert.equal(acc.dirty, true, `touch trong lúc push phải còn dirty (dữ liệu mới chưa lên mây) — dirty=${JSON.stringify(acc.dirty)}`);
  assert.equal(acc.synced, false, 'chưa đẩy được thay đổi mới thì chưa sync');
  t.route('PUT /api/save', { ok: true, rev: 6, updated: 100 });
  await acc.push(true);
  assert.equal(acc.synced, true, 'push kế gom xong thay đổi mới ⇒ sync');
  assert.equal(acc.dirty, false);
});

// 8) touch() trong lúc push + 409: KHÔNG được nuốt dirty (hud «đã lưu» giả)
await test('touch trong lúc push + kết quả 409: dirty vẫn true, synced false, lộ conflict; push sau thành công thì sạch', async () => {
  let resolvePut;
  const { acc, t, state } = await makeAccount({ routes: [['PUT /api/save', () => new Promise((res) => { resolvePut = res; })]] });
  const p = acc.push(true);
  acc.touch();
  resolvePut({ ok: false, err: 'conflict' });
  const r = await p;
  assert.equal(r?.ok, false);
  assert.equal(acc.dirty, true, `touch trong lúc push + 409 phải còn dirty — dirty=${JSON.stringify(acc.dirty)}`);
  assert.equal(acc.synced, false, `409 + có touch chưa đẩy ⇒ KHÔNG được coi đã lưu — synced=${acc.synced}`);
  assert.ok(acc.conflict, `phải lộ conflict — conflict=${JSON.stringify(acc.conflict)}`);
  assert.equal(state.cloud?.rev, 4, 'conflict không đổi rev');
  t.route('PUT /api/save', { ok: true, rev: 6, updated: 100 });
  await acc.push(true);
  assert.equal(acc.synced, true);
});

console.log(fails.length ? `\n${fails.length}/${passed + fails.length} test TRƯỢT:` : `\nĐã qua ${passed}/${passed + fails.length} test.`);
process.exit(fails.length ? 1 : 0); // touch() đặt setTimeout 20s — thoát rõ ràng, không chờ timer
