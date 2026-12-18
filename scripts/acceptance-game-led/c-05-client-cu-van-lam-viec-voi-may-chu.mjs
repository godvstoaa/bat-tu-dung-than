// ============================================================================
//  c-05 — CLIENT CŨ (không đổi) vẫn làm việc với máy chủ: mọi gói client cũ gửi vẫn được nhận, mọi
//         TRƯỜNG gói cũ client cũ đọc vẫn còn nguyên nghĩa; server chỉ thêm trường.
//                                                                  [KẾT QUẢ BẮT BUỘC 4 · chốt hồi quy]
//
//  «Client cũ» ở đây là đúng các gói mà src/game/net.js HIỆN GỬI và các trường nó HIỆN ĐỌC (danh sách
//  chép theo net.js: hello dòng 135; handle() dòng 169–244). Script đóng vai client cũ đó, nối WebSocket
//  thật tới máy chủ THẬT của cây đang kiểm (cổng riêng ≥ 5190, thư mục tạm riêng — _c-lib.mjs) và
//  kiểm từng gói: đủ trường cũ, đúng loại, đúng nghĩa.
//  Chạy: cd <cây đang kiểm> && node <cây chính>/scripts/acceptance-game-led/c-05-client-cu-van-lam-viec-voi-may-chu.mjs
// ============================================================================
import { makeReporter, armWatchdog, startRealServer, importTree, importBaseline, baselineAvailable, handshake, joinRoom, loginAccount, joinAccount, rpid, sleep, reportCrash } from './_c-lib.mjs';

const ROOM_CAP = 60, MAX_ROOMS = 50; // ghim theo bản nền (src/game/protocol.js:50-51): cây đang kiểm đổi hằng số sức chứa phải rớt ở đây
const PLAYER_IP = '198.51.100.30';
const CROWD_IP = (i) => `198.51.100.${120 + i}`; // mỗi người trong đám đông thử «phòng đầy» một IP riêng — phép này đo sức chứa, không đo giới hạn theo IP
const ROOM = 14, FULL_ROOM = 30; // phòng thường / phòng thử «full» (sang phòng kế = 31)

// các trường client cũ đọc ở từng gói (src/game/net.js › handle)
const OLD = {
  welcome: ['you', 'room', 'players', 'seats', 'seatLocks', 'razed', 'inc', 'u', 'transfer'],
  join: ['p'], leave: ['id'], count: ['n'], mv: ['id', 'x', 'y', 'h', 's', 'a', 'ay', 'w', 'b', 'fs'],
  emo: ['id', 'u', 'e'], say: ['id', 'u', 'k'], seat: ['i'], seats: ['taken'], seat_res: ['ok', 'slot', 'key', 'cap'], seat_locks: ['locks'], // emo.to / seat_res.full chỉ có khi cần (client cũ đọc !!m.full)
  inc: ['k', 'ago', 'id'], reported: ['id'], err: ['m'], cos: ['id', 'c'], title: ['id', 'title'], est_res: ['q', 'ok'], ec_res: ['q', 'ok'],
};
const isStr = (v) => typeof v === 'string', isNum = (v) => typeof v === 'number' && Number.isFinite(v), isArr = Array.isArray, isBool = (v) => typeof v === 'boolean';

const R = makeReporter('c-05 · client cũ vẫn làm việc với máy chủ (không đổi nghĩa trường gói cũ)');
const cleanups = [];
const people = [];
const extras = {}; // gói → trường máy chủ THÊM mà client cũ không đọc
const stopWatch = armWatchdog(4 * 60 * 1000, async () => {
  for (const s of people) { try { s.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
}, R);
let server = null;

/** gói `m` của loại `type` có đủ các trường cũ, đúng loại (theo `types`)? Trả '' nếu đủ, ngược lại liệt kê lỗi. Ghi nhớ các trường mới. */
function shape(type, m, types = {}) {
  if (!m || typeof m !== 'object') return 'không có gói';
  const lack = (OLD[type] || []).filter((k) => !(k in m)).map((k) => 'thiếu ' + k);
  const wrong = Object.entries(types).filter(([k, t]) => (k in m) && !t(m[k])).map(([k]) => `${k} sai loại`);
  const ex = Object.keys(m).filter((k) => !(OLD[type] || []).includes(k));
  if (ex.length) { extras[type] = extras[type] || new Set(); for (const k of ex) extras[type].add(k); }
  return [...lack, ...wrong].join(', ');
}
/** người chơi công khai (welcome.players[i] · join.p) đủ 16 trường cũ, đúng loại? */
function pubShape(p) {
  if (!p || typeof p !== 'object') return 'thiếu người chơi';
  return ['id', 'u', 'name', 'robe', 'acc', 'cos', 'look', 'title'].filter((k) => !isStr(p[k])).map((k) => 'p.' + k)
    .concat(['x', 'y', 'h', 's', 'a', 'w', 'b', 'fs'].filter((k) => !isNum(p[k])).map((k) => 'p.' + k), [!(p.ay === null || isNum(p.ay)) ? 'p.ay' : null]).filter(Boolean).join(', ');
}

try {
  // công thức mã công khai cũ lấy theo BẢN GỐC ở commit nền (cây không có git/commit nền thì lấy của chính cây và báo rõ)
  const A = (await importBaseline('src/game/auth-core.js')) || (await importTree('src/game/auth-core.js'));
  const P = await importTree('src/game/protocol.js');
  server = await startRealServer({});
  cleanups.push(() => server.stop());
  if (!baselineAvailable()) R.note('KHÔNG đối chiếu được bản nền: welcome.u được so với công thức stableId của chính cây đang kiểm (không phát hiện được việc đổi công thức mã công khai)');
  R.check(Number(P.ROOM_CAP) === ROOM_CAP && Number(P.MAX_ROOMS) === MAX_ROOMS,
    `hằng số sức chứa không đổi: vẫn ${ROOM_CAP} chỗ một phòng và ${MAX_ROOMS} phòng (như bản nền)`,
    `cây đang kiểm khai ${P.ROOM_CAP} chỗ × ${P.MAX_ROOMS} phòng`);
  R.note(`máy chủ thật của cây đang kiểm: cổng ${server.port} (dựng ${server.bootMs} ms)`);

  // 1) Origin ngoài danh sách vẫn bị từ chối như trước
  const bad = await handshake(`${server.wsBase}/ws/quan?room=${ROOM}`, { origin: 'https://evil.example', ms: 8000 });
  R.check(!bad.ok, 'bắt tay với Origin ngoài danh sách vẫn bị từ chối như trước (không nâng cấp thành WebSocket)', bad.ok ? 'VẪN được nâng cấp' : `${bad.how}${bad.status ? ' HTTP ' + bad.status : ''}`);

  // 2) khách: hello đúng các trường client cũ → welcome đủ trường cũ, mã u đúng công thức cũ
  const pidA = rpid(), pidB = rpid();
  const jA = await joinRoom(server, { room: ROOM, ip: PLAYER_IP, origin: server.origin, name: 'Mây', pid: pidA, x: 11.875, y: 33.875, ms: 8000 });
  if (!jA.ok) { R.fail(`khách nối phòng ${ROOM} không nhận được welcome (${jA.how}) — các phép dưới đây không đo được`); throw new Error('__stop__'); }
  const a = jA.c, wa = jA.welcome; people.push(a);
  const shW = shape('welcome', wa, { you: isStr, room: isNum, players: isArr, seats: isArr, seatLocks: isArr, razed: isArr, inc: isArr, u: isStr, transfer: isBool });
  R.check(shW === '' && wa.room === ROOM && wa.u === await A.stableId(pidA) && /^[0-9a-f]{12}$/.test(wa.u) && wa.transfer === true && wa.players.length === 0 && !('renamed' in wa),
    'khách gửi hello đúng các trường client cũ (name, robe, acc, cos, look, title, pid, x, y) → nhận welcome đủ các trường cũ (you, room, players, seats, seatLocks, razed, inc, u, transfer); u đúng công thức cũ theo pid',
    shW || `you ${wa.you} · room ${wa.room} · u ${wa.u} · transfer ${wa.transfer} · ${wa.players.length} người có sẵn`);
  R.check(wa.inc.every((e) => Array.isArray(e) && Number.isInteger(e[0]) && isNum(e[1])) && wa.seats.every((i) => Number.isInteger(i)) && wa.seatLocks.every((l) => Array.isArray(l) || (l && typeof l === 'object')),
    'welcome.inc là cặp [k, ago], welcome.seats là mảng chỉ số ghế, welcome.seatLocks là mảng khoá chỗ (hình dạng client cũ đọc)',
    `${wa.inc.length} nhang đang cháy · ghế đã ngồi ${JSON.stringify(wa.seats)} · ${wa.seatLocks.length} khoá chỗ`);

  // 3) tên không hợp lệ → máy chủ đổi tên và báo renamed (client cũ bật sự kiện «renamed»)
  const jN = await joinRoom(server, { room: ROOM, ip: PLAYER_IP, origin: server.origin, name: 'đéo ai', ms: 8000 });
  if (jN.ok) people.push(jN.c);
  R.check(jN.ok && jN.welcome.renamed === 'Khách', 'tên không hợp lệ: welcome.renamed = «Khách» như trước (client cũ đổi tên trên màn hình)', jN.ok ? `renamed «${jN.welcome.renamed}»` : 'không vào được');
  if (jN.ok) { const lv = a.next((m) => m.t === 'leave' && m.id === jN.welcome.you, 3000); jN.c.close(); await lv; }
  await sleep(200); a.inbox.length = 0;

  // 4) người thứ hai vào
  const jB = await joinRoom(server, { room: ROOM, ip: PLAYER_IP, origin: server.origin, name: 'Trúc', pid: pidB, ms: 8000 });
  if (!jB.ok) { R.fail('người thứ hai không vào được phòng — các phép dưới đây không đo được'); throw new Error('__stop__'); }
  const b = jB.c, wb = jB.welcome; people.push(b);
  const p0 = wb.players.find((p) => p.id === wa.you);
  R.check(wb.players.length === 1 && !!p0 && p0.u === wa.u && p0.name === 'Mây' && pubShape(p0) === '',
    'người thứ hai thấy người thứ nhất trong welcome.players với đủ 16 trường công khai cũ (id, u, name, robe, acc, cos, look, title, x, y, h, s, a, ay, w, b, fs)',
    `${wb.players.length} người · ${p0 ? pubShape(p0) || 'đủ trường' : 'không thấy người thứ nhất'}`);
  const join = await a.next((m) => m.t === 'join', 3000), cnt = await a.next((m) => m.t === 'count' && m.n === 2, 3000);
  R.check(!!join && join.p && join.p.id === wb.you && join.p.name === 'Trúc' && pubShape(join.p) === '' && !!cnt,
    'người thứ nhất nhận join {p} của người mới (p đủ trường cũ) và count {n: 2}', `join ${join ? (pubShape(join.p) || 'đủ trường') : 'KHÔNG có'} · count ${cnt ? cnt.n : 'KHÔNG có'}`);
  a.inbox.length = 0; b.inbox.length = 0;

  // 5) vị trí: gói mv đủ 10 trường cũ, đúng giá trị; không dội lại người gửi
  const MVV = { x: 13.5, y: 32.25, h: 1.5, s: 0, a: 90, ay: null, w: 0, b: 0, fs: 0 };
  b.send({ t: 'mv', ...MVV });
  const mv = await a.next((m) => m.t === 'mv', 3000);
  const shMv = shape('mv', mv, { id: isStr, x: isNum, y: isNum, h: isNum, s: isNum, a: isNum, w: isNum, b: isNum, fs: isNum });
  R.check(shMv === '' && mv.id === wb.you && Object.entries(MVV).every(([k, v]) => mv[k] === v),
    'gói vị trí mv đến người kia đủ 10 trường cũ (id, x, y, h, s, a, ay, w, b, fs) và đúng giá trị người gửi đã gửi', shMv || JSON.stringify(mv));
  a.inbox.length = 0; b.inbox.length = 0;
  a.send({ t: 'mv', x: 12.25, y: 33.5, h: 0, s: 1, a: 270, ay: 5, w: 0, b: 0, fs: 1 });
  const mv2 = await b.next((m) => m.t === 'mv', 3000);
  await sleep(400);
  R.check(!!mv2 && mv2.id === wa.you && mv2.s === 1 && mv2.a === 270 && mv2.ay === 5 && mv2.fs === 1 && !a.inbox.some((m) => m.t === 'mv' && m.id === wa.you),
    'gói mv mang đủ trạng thái cũ (s ngồi, a hướng, ay cao độ, fs bay) tới người kia và KHÔNG dội lại chính người gửi',
    `${JSON.stringify(mv2)} · hộp thư người gửi có ${a.inbox.filter((m) => m.t === 'mv').length} gói mv của chính mình`);
  a.inbox.length = 0; b.inbox.length = 0;

  // 6) chat soạn sẵn + cử chỉ + trang phục + danh hiệu
  b.send({ t: 'say', k: 'hi' });
  const say = await a.next((m) => m.t === 'say', 3000);
  R.check(shape('say', say, { id: isStr, u: isStr, k: isStr }) === '' && say.k === 'hi' && say.id === wb.you && say.u === wb.u && P.PHRASES[say.k] === 'Chào bạn!',
    'gói chat say {id, u, k} tới người kia đúng người gửi; k «hi» vẫn tra ra «Chào bạn!» trong bảng cụm từ cũ', JSON.stringify(say));
  b.send({ t: 'emo', e: 'bow', to: wa.you });
  const emo = await a.next((m) => m.t === 'emo', 3000);
  R.check(shape('emo', emo, { id: isStr, u: isStr, e: isStr }) === '' && emo.e === 'bow' && emo.id === wb.you && emo.to === wa.you, 'gói cử chỉ emo {id, u, e, to} tới đúng người được chào', JSON.stringify(emo));
  b.send({ t: 'cos', c: 'r:y_bach' });
  const cos = await a.next((m) => m.t === 'cos', 3000);
  R.check(shape('cos', cos, { id: isStr, c: isStr }) === '' && cos.id === wb.you && cos.c === 'r:y_bach', 'gói đổi trang phục cos {id, c} như cũ', JSON.stringify(cos));
  b.send({ t: 'title', title: 'Môn Sinh' });
  const ttl = await a.next((m) => m.t === 'title', 3000);
  R.check(shape('title', ttl, { id: isStr, title: isStr }) === '' && ttl.id === wb.you && ttl.title === 'Môn Sinh', 'gói danh hiệu title {id, title} như cũ', JSON.stringify(ttl));
  a.inbox.length = 0; b.inbox.length = 0;

  // 7) ghế trà + chỗ ngồi có khoá + lư hương
  a.send({ t: 'sit' });
  const seat = await a.next((m) => m.t === 'seat', 3000), taken = await b.next((m) => m.t === 'seats', 3000);
  R.check(shape('seat', seat, { i: isNum }) === '' && seat.i >= 0 && shape('seats', taken, { taken: isArr }) === '' && taken.taken.includes(seat.i),
    'xin ghế trà: người xin nhận seat {i ≥ 0}, người kia nhận seats {taken[]} chứa ghế đó', `${JSON.stringify(seat)} · ${JSON.stringify(taken)}`);
  a.send({ t: 'stand' });
  const free = await b.next((m) => m.t === 'seats' && !m.taken.includes(seat.i), 3000);
  R.check(!!free, 'đứng dậy: người kia nhận seats {taken[]} không còn ghế đó', JSON.stringify(free));
  a.send({ t: 'sit', key: 'tra:ban-1', cap: 2, slot: 0 });
  const sr = await a.next((m) => m.t === 'seat_res', 3000), locks = await b.next((m) => m.t === 'seat_locks', 3000);
  R.check(shape('seat_res', sr, { ok: isBool, slot: isNum, key: isStr, cap: isNum }) === '' && sr.ok === true && sr.key === 'tra:ban-1' && sr.slot === 0 && sr.cap === 2
    && shape('seat_locks', locks, { locks: isArr }) === '' && locks.locks.some((l) => (Array.isArray(l) ? l[0] === 'tra:ban-1' && l[1] === 0 && l[2] === wa.you : l.key === 'tra:ban-1' && l.slot === 0)),
    'xin chỗ ngồi có khoá: người xin nhận seat_res {key, slot, ok, cap}, người kia nhận seat_locks {locks[[key, slot, id]]}', `${JSON.stringify(sr)} · ${JSON.stringify(locks && locks.locks)}`);
  a.send({ t: 'stand' });
  const unlocked = await b.next((m) => m.t === 'seat_locks' && !m.locks.some((l) => (Array.isArray(l) ? l[0] : l.key) === 'tra:ban-1'), 3000);
  R.check(!!unlocked, 'đứng dậy khỏi chỗ có khoá: seat_locks của người kia không còn khoá đó', JSON.stringify(unlocked && unlocked.locks));
  a.send({ t: 'inc' });
  const incA = await a.next((m) => m.t === 'inc', 3000), incB = await b.next((m) => m.t === 'inc', 3000);
  R.check(shape('inc', incA, { k: isNum, ago: isNum, id: isStr }) === '' && incA.id === wa.you && shape('inc', incB, { k: isNum, ago: isNum, id: isStr }) === '' && incB.k === incA.k,
    'thắp hương: cả phòng nhận inc {k, ago, id} như cũ', `${JSON.stringify(incA)} · ${JSON.stringify(incB)}`);
  a.inbox.length = 0; b.inbox.length = 0;

  // 8) báo cáo + gói err
  b.send({ t: 'report', id: wa.you, why: 'spam' });
  const rep = await b.next((m) => m.t === 'reported', 3000);
  R.check(shape('reported', rep, { id: isStr }) === '' && rep.id === wa.you, 'báo cáo người khác: người báo nhận reported {id} như cũ', JSON.stringify(rep));
  b.send({ t: 'report', id: 'khong-ton-tai', why: 'spam' });
  const err = await b.next((m) => m.t === 'err', 3000);
  R.check(shape('err', err, { m: isStr }) === '' && err.m.length > 0, 'lệnh không làm được (báo cáo người không có): người gửi nhận err {m} như cũ', JSON.stringify(err));

  // 9) người có tài khoản: hello kèm vé → u là mã tài khoản, transfer = true, ví và sổ nhà hỏi được
  const acc = await loginAccount(server, { email: `cu.${Date.now().toString(36)}@example.test`, name: 'Người có tài khoản', ip: PLAYER_IP });
  const jU = await joinAccount(server, acc, ROOM, 'nguoi-co-tai-khoan');
  const u = jU.c; people.push(u);
  const k = 'k' + Date.now().toString(36);
  const me = await u.ec('me', {}, 6000);
  const dep = await u.ec('deposit', { xu: 500, k }, 6000);
  const dup = await u.ec('deposit', { xu: 500, k }, 6000);
  const est = await u.ask({ t: 'est_list' }, 6000);
  const dv = await u.ec('dv_list', {}, 6000); // danh sách thầy mệnh lý đang nhận khách (op cũ của client)
  R.check(jU.welcome.u === await A.stableId(A.accountPid(acc.uid)) && jU.welcome.transfer === true,
    'người có tài khoản: welcome.u vẫn là mã ổn định theo tài khoản, welcome.transfer = true (bật chuyển xu cho client cũ)', `u ${jU.welcome.u} · transfer ${jU.welcome.transfer}`);
  R.check(shape('ec_res', me, { q: isNum, ok: isBool }) === '' && me.ok === true && isNum(me.purse) && isArr(me.inv) && 'debt' in me,
    'hỏi ví: ec_res {q khớp câu hỏi, ok, purse, inv, debt…} như cũ (q nằm trong gói để client cũ ghép câu trả lời)', me ? `ok ${me.ok} · ví ${me.purse}` : 'KHÔNG có gói');
  R.check(shape('ec_res', dv, { q: isNum, ok: isBool }) === '' && dv.ok === true && isArr(dv.list) && dv.list.every((d) => isStr(d.u) && isStr(d.name) && isNum(d.fee)),
    'xem danh sách thầy mệnh lý (op dv_list): ec_res {q, ok, list[{u, name, fee, rep, rank, me}]} như cũ', dv ? `ok ${dv.ok} · ${dv.list ? dv.list.length + ' thầy' : '?'}` : 'KHÔNG có gói');
  R.check(shape('ec_res', dep, { q: isNum, ok: isBool }) === '' && dep.ok === true && dep.purse === 500 && shape('ec_res', dup, { q: isNum, ok: isBool }) === '' && dup.ok === true && dup.dup === true && dup.purse === 500,
    'gửi 5 đồng lên ví rồi gửi lại cùng khoá: lần hai là dup, ví vẫn 5 đồng (chống trùng như cũ)', `lần 1 ví ${dep && dep.purse} · lần 2 dup ${dup && dup.dup}, ví ${dup && dup.purse}`);
  R.check(shape('est_res', est, { q: isNum, ok: isBool }) === '' && est.ok === true && isArr(est.list) && est.list.every((h) => isArr(h)) && 'mine' in est,
    'sổ nhà riêng est_list → est_res {q, ok, list[[h, tên, số khen]…], mine} như cũ', est ? `ok ${est.ok} · ${est.list ? est.list.length : '?'} căn` : 'KHÔNG có gói');

  // 10) rời phòng: người còn lại nhận leave + count
  b.close();
  const lvB = await a.next((m) => m.t === 'leave' && m.id === wb.you, 3000), cnt1 = await a.next((m) => m.t === 'count', 3000);
  R.check(shape('leave', lvB, { id: isStr }) === '' && !!cnt1 && isNum(cnt1.n), 'người kia rời phòng: người còn lại nhận leave {id} rồi count {n} như cũ', `${JSON.stringify(lvB)} · ${JSON.stringify(cnt1)}`);

  // 11) phòng đầy: gói «full» + đóng 4001 → client cũ sang phòng kế và vào được
  const crowd = [];
  for (let round = 0; round < ROOM_CAP / 15; round++) {
    const js = await Promise.all(Array.from({ length: 15 }, (_, i) => joinRoom(server, { room: FULL_ROOM, ip: CROWD_IP(round * 15 + i), origin: server.origin, name: 'Đông ' + round + '-' + i, ms: 8000 })));
    for (const j of js) { if (j.ok) crowd.push(j); if (j.c) people.push(j.c); }
  }
  const lastP = crowd.length ? Math.max(...crowd.map((j) => j.welcome.players.length)) : -1;
  const ex = await joinRoom(server, { room: FULL_ROOM, ip: PLAYER_IP, origin: server.origin, name: 'Người thừa', ms: 8000 });
  if (ex.c) people.push(ex.c);
  const exClosed = ex.c ? await Promise.race([ex.c.closePromise, sleep(3000).then(() => null)]) : null;
  R.check(crowd.length === ROOM_CAP && lastP === ROOM_CAP - 1, `${ROOM_CAP} người lấp đầy phòng ${FULL_ROOM} (đúng sức chứa cũ)`, `${crowd.length}/${ROOM_CAP} vào được · người vào cuối thấy ${lastP} người`);
  R.check(!ex.ok && !!ex.got && ex.got.t === 'full' && ex.got.room === FULL_ROOM && !!exClosed && exClosed.code === 4001,
    `người thứ ${ROOM_CAP + 1} nhận gói full {room} rồi bị đóng 4001 — đúng dấu hiệu client cũ dùng để sang phòng kế`,
    ex.ok ? 'vẫn vào được' : `gói ${ex.got ? JSON.stringify(ex.got) : ex.how} · mã đóng ${exClosed ? exClosed.code : '(chưa đóng trong 3 giây)'}`);
  const next = await joinRoom(server, { room: FULL_ROOM + 1, ip: PLAYER_IP, origin: server.origin, name: 'Người thừa', ms: 8000 });
  if (next.c) people.push(next.c);
  R.check(next.ok && next.welcome.room === FULL_ROOM + 1, 'client cũ nhận «full» → nối sang phòng kế (room + 1) và vào được', next.ok ? `welcome phòng ${next.welcome.room}` : `không vào được: ${next.how}`);
  for (const j of crowd) j.c.close();
  await sleep(300);

  const exList = Object.entries(extras).map(([t, s]) => `${t}: ${[...s].join(',')}`);
  R.note(exList.length ? `trường máy chủ THÊM so với những gì client cũ đọc (client cũ bỏ qua, không lỗi): ${exList.join(' · ')}` : 'không có trường mới nào trong các gói đã đo');
} catch (e) {
  if (String(e && e.message) !== '__stop__') reportCrash(R, e);
} finally {
  for (const s of people) { try { s.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
  stopWatch();
  process.exit(await R.finish());
}
