// ============================================================================
//  TEST H2 — CLOUD CONFLICT (account.js — nguồn chính hiện hành):
//  · useCloud: backup CHUỖI GỐC sang khóa dẫn xuất từ storageKey («storageKey:cloudbak», MỘT khóa)
//    TRƯỚC khi thay thế; backup-fail / merged-write-fail / lệch serial chuyển xu / input hỏng ⇒ hủy, không đè.
//  · Chooser luôn an toàn: máy khác nội dung mây ⇒ trả 'choose' cho người chơi quyết, KHÔNG tự thay state;
//    cùng nội dung (beacon đã hạ cánh) ⇒ chỉ nhận rev, không đụng nội dung; transfer đang pending ⇒ mọi
//    thao tác phá bỏ (useCloud/sync/push/logout) bị chặn 'transfer_pending'.
//  · keepLocal: đẩy đúng rev được chọn (không claim rev mây trước khi push xong); push fail ⇒ metadata mây nguyên.
//  · pagehide dirty: marker «storageKey:beacon» {uid, rev, at} ghi setItem đồng bộ TRƯỚC sendBeacon;
//    marker chỉ là gợi ý — không có sha/hash, lần sync sau tự phân giải theo nội dung.
//  Chạy: node scripts/test-save-conflict.mjs — account.js THẬT, fetch/window/navigator/localStorage stub.
//  (Kết thúc bằng process.exit để huỷ timer 20s của account.touch() — khuôn test-game-*.mjs vẫn giữ
//   process.exitCode cho mã thoát.)
// ============================================================================
import assert from 'node:assert/strict';
import { createAccount } from '../src/game/account.js';
import { cloudBody } from '../src/game/auth-core.js';

let passed = 0, failed = 0;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const NOW = 1_800_000_000_000;
const KEY = 'huyenquan:v1';

function memStore() {
  const m = new Map();
  const s = {
    failOn: null, // kích hoạ SAU khi setup ghi xong state ban đầu (xem setup())
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { if (s.failOn && s.failOn(k)) throw new Error('QuotaExceeded'); m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    _m: m,
  };
  return s;
}
function makeFetch(routes) {
  return async (path, opt = {}) => {
    const method = (opt.method || 'GET').toUpperCase();
    const h = (routes[method] || {})[path];
    if (h === 'throw') throw new Error('offline');
    const payload = typeof h === 'function' ? h(opt) : (h || { ok: false, err: 'no_route' });
    return { status: 200, ok: payload.ok !== false, json: async () => payload };
  };
}
/** dựng 1 tài khoản + storage + fetch stub; mỗi test một thế giới riêng (window riêng để pagehide không lệch) */
async function setup({ put = { ok: true, rev: 6, updated: 2 }, saveGet = null, stThrowOn = null, putBody = null } = {}) {
  const storage = memStore();
  const state = { v: 1, player: { name: 'Gió' }, profiles: [], sticks: [], phucKhi: 100, cloud: { uid: 'u1', rev: 4, at: 123 } };
  storage.setItem(KEY, JSON.stringify(state));
  if (stThrowOn) storage.failOn = stThrowOn; // ném chỉ áp dụng TỪ SAU state ban đầu
  const beacons = [];
  const listeners = [];
  const win = { addEventListener: (_t, fn) => listeners.push(fn) };
  Object.defineProperty(globalThis, 'window', { value: win, configurable: true });
  Object.defineProperty(globalThis, 'navigator', {
    value: { sendBeacon: (u, b) => { beacons.push({ u, b, markerAtSend: storage.getItem(`${KEY}:beacon`) }); return true; } },
    configurable: true,
  });
  Object.defineProperty(globalThis, 'location', { value: { href: '', reload() {} }, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  const cloud = { v: 1, player: { name: 'Gió' }, profiles: [], sticks: [], phucKhi: 999 };
  const cloudStr = JSON.stringify(cloudBody(cloud));
  const seenPut = [];
  Object.defineProperty(globalThis, 'fetch', {
    value: makeFetch({
      GET: { '/api/auth/config': { ok: true }, '/api/auth/me': { ok: true, me: { uid: 'u1', name: 'T' } }, '/api/save': saveGet || { ok: true, rev: 5, updated: 1, body: cloudStr } },
      PUT: {
        '/api/save': (opt) => {
          seenPut.push(opt.body ? JSON.parse(opt.body) : null);
          if (putBody === 'throw' || put === 'throw') throw new Error('offline');
          const payload = putBody || put;
          return typeof payload === 'function' ? payload(opt) : payload;
        },
      },
    }),
    configurable: true,
  });
  const account = createAccount({ getState: () => state, storageKey: KEY, storage, onChange() {} });
  await account.init();
  return { account, storage, state, beacons, seenPut, firePagehide: () => listeners.forEach((fn) => fn({})), cloud, cloudStr };
}

// --- useCloud: backup khóa dẫn xuất từ storageKey trước MỌI thay thế -------------------------------------------
test('useCloud: backup chuỗi GỐC sang «storageKey:cloudbak» TRƯỚC khi thay thế; ví máy giữ theo máy', async () => {
  const w = await setup();
  w.state.life = { xu: 777, full: 1 }; // ví máy life.xu không theo mây (cloudBody bỏ, mergeCloud giữ của máy)
  w.state.transfer = { v: 1, serial: 0, pending: null, last: null };
  const before = w.storage.getItem(KEY);
  const r = await w.account.useCloud(w.cloud, 5);
  assert.equal(r.ok, true, 'điều kiện tiên quyết: useCloud thành công');
  const bak = w.storage.getItem(`${KEY}:cloudbak`);
  assert.ok(bak != null, 'phải có bản backup trên khóa dẫn xuất storageKey:cloudbak');
  assert.equal(bak, before, 'backup là CHUỖI GỐC y hệt (không parse/serialize lại)');
  const merged = JSON.parse(w.storage.getItem(KEY));
  assert.equal(merged.phucKhi, 999, 'nội dung mây được nhận');
  assert.equal(merged.life?.xu, 777, 'ví máy life.xu phải giữ theo máy, không nhận lại số dư mây cũ');
  assert.deepEqual(w.state.cloud, { uid: 'u1', rev: 4, at: 123 }, 'RAM không bị đụng — caller reload sau khi ok');
});

test('backup-fail chặn thay thế: useCloud trả {ok:false, err:"backup"}, bản máy NGUYÊN GIÁ TRỊ cũ', async () => {
  const w = await setup({ stThrowOn: (k) => k.includes(':cloudbak') });
  const before = w.storage.getItem(KEY);
  const r = await w.account.useCloud(w.cloud, 5);
  assert.deepEqual(r, { ok: false, err: 'backup' }, 'backup fail ⇒ hủy thay thế, trả err backup');
  assert.equal(w.storage.getItem(KEY), before, 'không được đè bản máy khi chưa backup được');
});

test('merged-write-fail: useCloud trả {ok:false, err:"write"} — caller chỉ reload khi ok', async () => {
  const w = await setup({ stThrowOn: (k) => k === KEY }); // setItem bản chính ném (quota đầy)
  const before = w.storage.getItem(KEY);
  const r = await w.account.useCloud(w.cloud, 5);
  let reloaded = 0; if (r && r.ok) reloaded++; // emulate main.js: chỉ reload khi ok (HYDRATE-CLOUD §2.2 bước 3)
  assert.equal(reloaded, 0, 'không reload khi bản merged chưa ghi xong');
  assert.deepEqual(r, { ok: false, err: 'write' }, 'phải bộc lộ lỗi ghi');
  assert.equal(w.storage.getItem(KEY), before, 'setItem nguyên tử: fail ⇒ giá trị cũ chưa bị đè');
});

test('lệch serial chuyển xu: đĩa đang giữ bản chuyển xu mới hơn ⇒ useCloud trả "stale", không đè không backup', async () => {
  const w = await setup();
  w.state.transfer = { v: 1, serial: 0, pending: null, last: null };
  const disk = { ...JSON.parse(w.storage.getItem(KEY)), transfer: { v: 1, serial: 2, pending: null, last: null } };
  w.storage.setItem(KEY, JSON.stringify(disk)); // tab khác vừa chốt serial 2 trên đĩa
  const r = await w.account.useCloud(w.cloud, 5);
  assert.deepEqual(r, { ok: false, err: 'stale' }, 'tab cũ không được thay thế trên bản chuyển xu mới hơn');
  assert.equal(w.storage.getItem(KEY), JSON.stringify(disk), 'đĩa nguyên từng byte');
  assert.equal(w.storage.getItem(`${KEY}:cloudbak`), null, 'chưa backup — thao tác dừng trước khi đụng đĩa');
});

test('input hỏng: cloud thiếu profiles hoặc rev không nguyên ⇒ "bad_save", đĩa nguyên', async () => {
  const w = await setup();
  const before = w.storage.getItem(KEY);
  assert.deepEqual(await w.account.useCloud({ v: 1, player: { name: 'x' } }, 5), { ok: false, err: 'bad_save' });
  assert.deepEqual(await w.account.useCloud(w.cloud, '5'), { ok: false, err: 'bad_save' }, 'rev phải là số nguyên ≥ 0');
  assert.deepEqual(await w.account.useCloud(w.cloud, -1), { ok: false, err: 'bad_save' });
  assert.equal(w.storage.getItem(KEY), before);
});

// --- chooser luôn an toàn: pending chuyển xu chặn mọi thao tác phá bỏ ------------------------------------------
test('transfer đang pending: useCloud/sync/push/logout đều bị chặn "transfer_pending", đĩa nguyên', async () => {
  const w = await setup();
  const before = w.storage.getItem(KEY);
  w.state.transfer = { v: 1, serial: 1, pending: { k: 'pendkk001', dir: 'deposit', xu: 100, u: 'u1', mode: 'server', at: 1 }, last: null };
  assert.deepEqual(await w.account.useCloud(w.cloud, 5), { ok: false, err: 'transfer_pending' });
  assert.deepEqual(await w.account.sync(), { action: 'none', err: 'transfer_pending' });
  assert.deepEqual(await w.account.push(true), { ok: false, err: 'transfer_pending' });
  assert.deepEqual(await w.account.logout(), { ok: false, err: 'transfer_pending' });
  assert.equal(w.storage.getItem(KEY), before, 'không ghi gì khi giao dịch xu chưa rõ kết quả');
});

// --- sync: máy khác nội dung mây ⇒ chooser, không tự thay ------------------------------------------------------
test('sync khi máy có tiến độ khác mây: trả choose cho người chơi — KHÔNG tự useCloud rồi reload', async () => {
  const w = await setup();
  const before = w.storage.getItem(KEY);
  w.account.touch(); // máy có thay đổi chưa đẩy
  const r = await w.account.sync();
  assert.equal(r.action, 'choose', 'nội dung khác nhau ⇒ người chơi quyết (2 bản đều phục hồi được)');
  assert.equal(r.rev, 5, 'kèm rev mây để keepLocal giữ nguyên hàng đợi');
  assert.equal(w.storage.getItem(KEY), before, 'không tự thay bản máy khi chưa cho phép');
  assert.equal(w.account.conflict, true, 'đánh dấu conflict tới khi phân giải');
});

// --- sync: cùng nội dung (beacon đã hạ cánh) ⇒ chỉ nhận rev ---------------------------------------------------
test('sync khi mây CHÍNH LÀ nội dung máy này (beacon hạ cánh): action none, nhận rev, gỡ marker, không đụng nội dung', async () => {
  const pushed = JSON.stringify(cloudBody({ v: 1, player: { name: 'Gió' }, profiles: [], sticks: [], phucKhi: 100 }));
  const w = await setup({ saveGet: { ok: true, rev: 5, updated: 2, body: pushed } });
  const before = JSON.parse(w.storage.getItem(KEY));
  w.storage.setItem(`${KEY}:beacon`, JSON.stringify({ uid: 'u1', rev: 4, at: NOW }));
  w.account.touch();
  const r = await w.account.sync();
  assert.equal(r.action, 'none', 'mây mới nhất chính là của máy này — nhận rev, không replace, không reload');
  assert.equal(w.state.cloud.rev, 5);
  assert.deepEqual(JSON.parse(w.storage.getItem(KEY)), { ...before, cloud: { uid: 'u1', rev: 5, at: 2 } }, 'chỉ meta cloud đổi');
  assert.equal(w.state.phucKhi, 100, 'nội dung state không đổi');
  assert.equal(w.storage.getItem(`${KEY}:beacon`), null, 'marker beacon gỡ sau khi phân giải');
  assert.equal(w.storage.getItem(`${KEY}:cloud-dirty`), null, 'cờ dirty gỡ — đã hòa');
  assert.equal(w.account.dirty, false);
});

// --- 2.3 keepLocal: rev chọn trước, push xong mới claim ---------------------------------------------------------
test('keepLocal(rev): đẩy đúng rev được chọn lên PUT — không claim rev mây trước khi push xong; ok mới nhận rev về', async () => {
  const w = await setup({ put: { ok: true, rev: 9, updated: 7 } });
  const r = await w.account.keepLocal(5);
  assert.equal(r.ok, true, 'điều kiện tiên quyết: push thành công');
  assert.deepEqual(w.seenPut[0].rev, 5, 'body PUT mang rev CŨ được chọn (5), không phải rev mây hay rev trả về');
  assert.deepEqual(w.state.cloud, { uid: 'u1', rev: 9, at: 7 }, 'chỉ SAU push ok mới claim metadata mới');
  assert.equal(w.account.dirty, false);
});

test('keepLocal push-fail (offline): s.cloud giữ NGUYÊN rev cũ — không claim rev trước khi push xong', async () => {
  const w = await setup({ put: 'throw' }); // PUT /api/save mất mạng
  const r = await w.account.keepLocal(5);
  assert.equal(r.ok, false, 'push fail phải thấy rõ');
  assert.deepEqual(w.state.cloud, { uid: 'u1', rev: 4, at: 123 }, 'KHÔNG sửa metadata cloud khi push chưa thành công');
  assert.equal(w.account.synced, false, 'chưa lên mây ⇒ không được hiện «đã lưu»');
});

// --- 2.5 beacon: marker gợi ý ghi đồng bộ trước sendBeacon ------------------------------------------------------
test('pagehide dirty: marker «storageKey:beacon» {uid, rev, at} nằm trên đĩa TRƯỚC khi sendBeacon rời trang', async () => {
  const w = await setup();
  w.account.touch();
  w.firePagehide();
  assert.ok(w.beacons.length === 1, 'beacon đã rời trang (điều kiện tiên quyết)');
  assert.equal(w.beacons[0].u, '/api/save');
  const raw = w.storage.getItem(`${KEY}:beacon`);
  assert.ok(raw != null, 'marker phải ghi bằng setItem đồng bộ TRƯỚC sendBeacon');
  assert.equal(w.beacons[0].markerAtSend, raw, 'marker có TRƯỚC lúc gọi sendBeacon (soi ngay tại lúc gửi)');
  const marker = JSON.parse(raw);
  assert.deepEqual(marker, { uid: 'u1', rev: 4, at: marker.at }, 'marker là gợi ý {uid, rev, at} — không có sha/hash');
  assert.equal(marker.rev, 4, 'rev hiện tại của máy');
});

test('pagehide khi sạch hoặc có pending: KHÔNG beacon, không marker rác', async () => {
  const w = await setup();
  w.firePagehide(); // không dirty
  assert.equal(w.beacons.length, 0);
  assert.equal(w.storage.getItem(`${KEY}:beacon`), null);
  w.account.touch();
  w.state.transfer = { v: 1, serial: 1, pending: { k: 'pendkk002', dir: 'withdraw', xu: 10, u: 'u1', mode: 'server', at: 1 }, last: null };
  w.firePagehide(); // dirty nhưng blocked bởi pending chuyển xu
  assert.equal(w.beacons.length, 0, 'đang có giao dịch xu chưa rõ kết quả ⇒ không đẩy đè từ trang sắp đóng');
});

test('sync lần sau, marker còn mà nội dung mây KHÁC máy: action choose — không khẳng định mất dữ liệu, không tự thay', async () => {
  const w = await setup(); // body mây khác nội dung máy (phucKhi 999 vs 100)
  w.storage.setItem(`${KEY}:beacon`, JSON.stringify({ uid: 'u1', rev: 4, at: NOW }));
  const before = w.storage.getItem(KEY);
  const r = await w.account.sync();
  assert.equal(r.action, 'choose', 'beacon chưa tới / 409 / bị đè — không biết ⇒ người chơi chọn, không tự kết luận');
  assert.equal(w.storage.getItem(KEY), before, 'state máy nguyên — marker chỉ là gợi ý, không ai tự xóa dữ liệu ai');
});

// --- 2.3b push 409 conflict: không được «đã lưu» giả -----------------------------------------------------------
test('push 409 conflict: dirty + conflict giữ, synced=false — KHÔNG hiện «☁ đã lưu» khi bản máy chưa lên mây', async () => {
  const w = await setup({ put: { ok: false, err: 'conflict' } });
  const r = await w.account.push(true);
  assert.equal(r.err, 'conflict');
  assert.equal(w.account.synced, false, 'dirty/conflict còn ⇒ HUD không được báo đã lưu');
  assert.equal(w.account.conflict, true);
  assert.equal(w.account.dirty, true);
});

for (const t of tests) {
  try { await t.fn(); passed++; console.log('✓', t.name); }
  catch (e) { failed++; console.error('✗', t.name, '\n ', e.message); process.exitCode = 1; }
}
console.log(failed ? `\n${failed}/${tests.length} test TRƯỢT (xem ✗ trên)` : `\n✅ ${passed}/${tests.length} save-conflict`);
process.exit(process.exitCode || 0);
