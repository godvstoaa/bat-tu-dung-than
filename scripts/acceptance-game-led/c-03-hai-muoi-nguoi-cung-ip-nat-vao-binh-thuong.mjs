// ============================================================================
//  c-03 — Hai mươi người chơi thật cùng MỘT địa chỉ IP (NAT di động: cả trạm chung một IP công
//         cộng), mỗi người một kết nối bình thường → tất cả vào được cùng một phòng ngay lần nối đầu,
//         chat/vị trí đi tới đủ, và nối lại được sau khi đứt kết nối.   [KẾT QUẢ BẮT BUỘC 2]
//
//  Cách làm (WebSocket thật tới máy chủ THẬT của cây đang kiểm — cổng riêng ≥ 5190, thư mục tạm riêng):
//   · Đợt 1: 20 người ở cùng IP nối ĐỒNG THỜI vào phòng 12, gửi hello ngay khi mở xong (như client cũ);
//     mỗi người phải nhận welcome ngay lần đầu (không bị từ chối, không phải thử lại).
//   · Mỗi người gửi một cụm từ chat; 19 người còn lại phải nhận đủ 19 gói «say» đúng người gửi.
//     Một người đi bước → 19 người còn lại nhận gói vị trí của người đó. Một người đăng nhập hỏi ví («me»).
//   · Đợt 2 (nối lại): cả 20 đóng rồi nối lại đồng thời theo đúng logic client cũ (gặp «full» sang
//     phòng kế; lỗi khác thử lại sau 1,5/3/6 s) → cả 20 phải trở lại online trong 45 giây.
//  Chạy: cd <cây đang kiểm> && node <cây chính>/scripts/acceptance-game-led/c-03-hai-muoi-nguoi-cung-ip-nat-vao-binh-thuong.mjs
// ============================================================================
import { makeReporter, armWatchdog, startRealServer, importTree, joinRoom, oldClientConnect, loginAccount, joinAccount, rpid, sleep, reportCrash } from './_c-lib.mjs';

const NAT_IP = '198.51.100.20'; // một trạm NAT
const ROOM = 12;
const N = 20;
const RECONNECT_MS = 45000;

const R = makeReporter('c-03 · 20 người chơi cùng một IP (NAT) vào bình thường');
const cleanups = [];
const people = [];
const stopWatch = armWatchdog(4 * 60 * 1000, async () => {
  for (const s of people) { try { s.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
}, R);
let server = null;

try {
  const P = await importTree('src/game/protocol.js');
  const PHRASES = Object.keys(P.PHRASES || { hi: 1 });
  server = await startRealServer({});
  cleanups.push(() => server.stop());
  R.note(`máy chủ thật của cây đang kiểm: cổng ${server.port} (dựng ${server.bootMs} ms) · IP trạm chung ${NAT_IP} · phòng ${ROOM}`);

  // ---------- Đợt 1: 20 người cùng IP nối đồng thời ----------
  const t1 = Date.now();
  const w1 = await Promise.all(Array.from({ length: N }, (_, i) => joinRoom(server, { room: ROOM, ip: NAT_IP, origin: server.origin, name: 'NAT ' + i, pid: rpid(), ms: 8000 })));
  const wave1Ms = Date.now() - t1;
  const ok1 = w1.filter((j) => j.ok);
  for (const j of w1) if (j.c) people.push(j.c);
  const kinds = {};
  for (const j of w1.filter((x) => !x.ok)) { const k = j.how + (j.status ? ':' + j.status : ''); kinds[k] = (kinds[k] || 0) + 1; }
  R.check(ok1.length === N && ok1.every((j) => j.welcome.room === ROOM),
    `${N} người ở cùng một IP nối đồng thời: tất cả nhận welcome ngay lần nối đầu, đúng phòng ${ROOM}`,
    `${ok1.length}/${N} vào được trong ${wave1Ms} ms` + (Object.keys(kinds).length ? ` · bị từ chối: ${JSON.stringify(kinds)}` : ''));
  if (ok1.length !== N) throw new Error('__stop__');
  const you = ok1.map((j) => j.welcome.you), uni = ok1.map((j) => j.welcome.u), cs = ok1.map((j) => j.c);

  // số người trong phòng theo gói «count» mỗi người nhận được
  await sleep(500);
  const counts = cs.map((c) => Math.max(0, ...c.inbox.filter((m) => m.t === 'count').map((m) => m.n)));
  R.check(counts.every((n) => n === N), `mọi người trong phòng đều thấy đúng ${N} người (gói count cuối cùng)`, `count: ${[...new Set(counts)].join(', ')}`);
  for (const c of cs) c.inbox.length = 0;

  // ---------- chat + vị trí + ví ----------
  const says = PHRASES.map((k) => k);
  for (let i = 0; i < N; i++) cs[i].send({ t: 'say', k: says[i % says.length] });
  let sayOk = 0, sayBad = [];
  await Promise.all(cs.map(async (c, i) => {
    const mine = new Set();
    const tEnd = Date.now() + 5000;
    while (mine.size < N - 1 && Date.now() < tEnd) {
      const k = c.inbox.findIndex((m) => m.t === 'say');
      if (k < 0) { await sleep(40); continue; }
      const m = c.inbox.splice(k, 1)[0];
      const s = you.indexOf(m.id);
      if (s === i) continue; // máy chủ phát lại gói chat cho cả người gửi (client cũ hiểu là self) — không tính
      if (s >= 0 && m.u === uni[s] && m.k === says[s % says.length] && P.PHRASES[m.k]) mine.add(m.id); else sayBad.push(JSON.stringify(m).slice(0, 80));
    }
    if (mine.size === N - 1) sayOk++; else sayBad.push(`người ${i} chỉ nhận ${mine.size}/${N - 1}`);
  }));
  R.check(sayOk === N, `mỗi người nhận đủ ${N - 1} gói chat «say» của ${N - 1} người kia, đúng người gửi (id, u) và đúng cụm từ (k)`, `${sayOk}/${N} người nhận đủ` + (sayBad.length ? ` · sai/thiếu: ${sayBad.slice(0, 3).join(' ; ')}` : ''));
  for (const c of cs) c.inbox.length = 0;
  cs[0].send({ t: 'mv', x: 13.5, y: 32.25, h: 0, s: 0, a: 180, ay: null, w: 0, b: 0, fs: 0 });
  const mvs = await Promise.all(cs.slice(1).map((c) => c.next((m) => m.t === 'mv', 4000)));
  const mvOk = mvs.filter((m) => m && m.id === you[0] && m.x === 13.5 && m.y === 32.25 && m.h === 0 && m.s === 0 && m.a === 180 && m.ay === null && m.w === 0 && m.b === 0 && m.fs === 0).length;
  R.check(mvOk === N - 1 && !cs[0].inbox.some((m) => m.t === 'mv'), `một người đi bước: ${N - 1} người kia nhận gói vị trí «mv» đủ trường, người gửi không nhận lại của mình`, `${mvOk}/${N - 1} nhận đúng`);
  const acc = await loginAccount(server, { email: `nat.${Date.now().toString(36)}@example.test`, name: 'NAT có tài khoản', ip: NAT_IP });
  let ja; // kết nối thứ N + 1 của cùng trạm NAT (người có tài khoản) cũng phải vào được — máy chủ từ chối là lỗi của game, không phải lỗi script
  try { ja = await joinAccount(server, acc, ROOM, 'nat-acc'); }
  catch (e) { R.fail(`người thứ ${N + 1} ở cùng trạm NAT (người có tài khoản) không vào được phòng ${ROOM}: ${String(e && e.message).replace(/^Error: /, '').slice(0, 260)}`); throw new Error('__stop__'); }
  people.push(ja.c);
  const me = await ja.c.ec('me', {}, 6000);
  const list = (await ja.c.ask({ t: 'est_list' }, 6000));
  R.check(me.ok && Number.isSafeInteger(me.purse) && Array.isArray(me.inv) && list.ok && Array.isArray(list.list) && ('mine' in list),
    'người có tài khoản ở cùng trạm NAT vẫn hỏi được ví (ec me) và sổ nhà riêng (est_list)',
    `me: ${me.ok ? 'ok, ví ' + me.purse + ' xu' : JSON.stringify(me).slice(0, 80)} · est_list: ${list.ok ? 'ok, ' + list.list.length + ' căn' : JSON.stringify(list).slice(0, 80)}`);

  // ---------- Đợt 2: cả 20 đứt rồi nối lại đồng thời ----------
  for (const j of ok1) j.c.close();
  await sleep(1000);
  const t2 = Date.now();
  const w2 = await Promise.all(Array.from({ length: N }, (_, i) => oldClientConnect(server, { ip: NAT_IP, origin: server.origin, name: 'NAT ' + i, from: ROOM, maxHops: 5, maxRetry: 4, ms: 8000 })));
  const backMs = Date.now() - t2;
  const ok2 = w2.filter((j) => j.ok);
  for (const j of w2) if (j.c) people.push(j.c);
  const slowest = Math.max(0, ...ok2.map((j) => j.ms));
  const kinds2 = {};
  for (const j of w2.filter((x) => !x.ok)) for (const f of j.fails || [j.how]) kinds2[f] = (kinds2[f] || 0) + 1;
  R.check(ok2.length === N && slowest <= RECONNECT_MS,
    `${N} người cùng IP đứt kết nối rồi nối lại đồng thời: cả ${N} trở lại online trong ${RECONNECT_MS / 1000} giây (theo cách client cũ tự nối lại)`,
    `${ok2.length}/${N} online · chậm nhất ${slowest} ms` + (Object.keys(kinds2).length ? ` · lần bị từ chối tạm: ${JSON.stringify(kinds2)}` : ''));
} catch (e) {
  if (String(e && e.message) !== '__stop__') reportCrash(R, e);
} finally {
  for (const s of people) { try { s.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
  stopWatch();
  process.exit(await R.finish());
}
