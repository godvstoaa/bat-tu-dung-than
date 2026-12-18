// ============================================================================
//  c-04 — Socket mở mà không chào («hello»): KHÔNG chiếm chỗ trong phòng (kể cả khi phòng không có
//         lưu lượng) và bị máy chủ đóng trong thời gian ngắn.     [KẾT QUẢ BẮT BUỘC 3]
//
//  Các phép đo, đều qua WebSocket thật tới máy chủ THẬT của cây đang kiểm (cổng riêng ≥ 5190, thư mục
//  tạm riêng — _c-lib.mjs), không đụng mã game. Kẻ mở socket rác gửi Origin hợp lệ như trình duyệt
//  (nên bản sửa chỉ thêm điều kiện «bắt buộc Origin» không qua được):
//   Phép 1 «không chiếm chỗ»: SỨC CHỨA địa chỉ IP khác nhau, mỗi IP một socket rác (không hello), mở trong
//     một phòng trống cho tới đầy sức chứa; ngay sau đó 20 người chơi bình thường ở IP khác nối THẲNG vào
//     chính phòng đó → cả 20 phải nhận welcome (không bị báo «full», không phải sang phòng khác).
//     (Mỗi socket một IP riêng → giới hạn theo IP không cản được việc lấp phòng; một bản sửa chỉ chặn
//     «số socket chưa chào mỗi IP» mà socket rác vẫn chiếm chỗ sẽ rớt.)
//   Phép 2 «bị đóng trong thời gian ngắn»: một bộ IP KHÁC mở SỨC CHỨA socket rác trong một phòng khác rồi
//     không làm gì thêm; phòng không có lưu lượng nào. Phải mở được ít nhất một socket rác (bằng 0 thì
//     báo «không đo được»). 15 giây sau khi socket cuối mở xong: không socket rác nào còn mở, và socket chậm
//     nhất cũng bị đóng trong ≤ 12 giây kể từ khi mở (hạn chào 10 giây + 2 giây nhịp quét). «Đã đóng» tính từ lúc nhận KHUNG ĐÓNG.
//   Phép 3 «chỗ được trả lại»: SỨC CHỨA người chơi — BA trạm chung, mỗi trạm 20 người cùng một IP (đúng
//     mức «20 người thật sau một trạm NAT» của yêu cầu) — nối vào phòng ấy → tất cả nhận welcome; người
//     kế tiếp nối từ MỘT IP KHÁC nhận «full» + đóng 4001 (sức chứa y như cũ).
//   Phép 0 «không đóng oan»: một người chơi gửi hello 3 giây sau khi nối vẫn nhận welcome.
//  Chạy: cd <cây đang kiểm> && node <cây chính>/scripts/acceptance-game-led/c-04-socket-khong-chao-khong-chiem-cho-bi-dong-nhanh.mjs
// ============================================================================
import { makeReporter, armWatchdog, startRealServer, importTree, openSocket, joinRoom, helloPacket, rpid, sleep, reportCrash } from './_c-lib.mjs';

const ROOM_CAP = 60, MAX_ROOMS = 50; // ghim theo bản nền (src/game/protocol.js:50-51): cây đang kiểm đổi hằng số sức chứa phải rớt ở đây
const HELLO_CLOSE_MAX_MS = 12000; // socket rác chậm nhất cũng phải bị đóng trong 12 giây kể từ khi mở (hạn 10 giây + 2 giây nhịp quét)
const PLAYER_IP = '198.51.100.9'; // trạm NAT của người chơi thật
const OTHER_IP = '198.51.100.10'; // người thứ 61 (IP khác)
const ROOM_1 = 40, ROOM_2 = 41; // hai phòng thử (trống)
const JOINERS = 20; // «20 người cùng chơi sau một trạm chung»
const CLOSE_WINDOW_MS = 15000; // sau khi socket rác cuối mở xong, chờ bấy lâu rồi đếm (đủ cho hạn chào 10 giây + 2 giây nhịp quét của bộ kiểm)
const SLOW_HELLO_MS = 3000; // người chơi chào trễ bấy lâu vẫn phải vào được
const JUNK_IP_1 = (i) => `203.0.113.${100 + i}`; // phép 1: mỗi socket rác một IP riêng
const JUNK_IP_2 = (i) => `203.0.113.${200 + i}`; // phép 2: bộ IP khác hẳn
const NAT_IPS = ['198.51.100.11', '198.51.100.12', PLAYER_IP]; // phép 3: 60 người đến từ ba trạm chung, mỗi trạm 20 người cùng IP

const R = makeReporter('c-04 · socket không chào không chiếm chỗ và bị đóng nhanh');
const cleanups = [];
const junk = [], people = [];
const stopWatch = armWatchdog(4 * 60 * 1000, async () => {
  for (const s of [...junk, ...people]) { try { s.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
}, R);
let server = null;

/** mở tối đa `n` socket rác (không hello) từ `n` địa chỉ IP khác nhau vào phòng `room`; trả danh sách socket mở được + số lần bị từ chối */
async function openJunk(room, n, ipOf) {
  const out = []; const rejected = {}; let next = 0;
  const w = async () => { for (;;) { const k = next++; if (k >= n) return; const o = await openSocket(server, { room, ip: ipOf(k), origin: server.origin, ms: 12000 }); if (o.ok) { o.c.openedAt = Date.now(); out.push(o.c); junk.push(o.c); } else { const key = o.how + (o.status ? ':' + o.status : ''); rejected[key] = (rejected[key] || 0) + 1; } } };
  await Promise.all(Array.from({ length: 20 }, w));
  return { out, rejected };
}
const rejText = (rej) => Object.keys(rej).length ? ` · ${Object.values(rej).reduce((a, b) => a + b, 0)} lần bắt tay không mở được: ${JSON.stringify(rej)}` : '';

try {
  const P = await importTree('src/game/protocol.js');
  server = await startRealServer({});
  cleanups.push(() => server.stop());
  R.check(Number(P.ROOM_CAP) === ROOM_CAP && Number(P.MAX_ROOMS) === MAX_ROOMS,
    `hằng số sức chứa không đổi: vẫn ${ROOM_CAP} chỗ một phòng và ${MAX_ROOMS} phòng (như bản nền)`,
    `cây đang kiểm khai ${P.ROOM_CAP} chỗ × ${P.MAX_ROOMS} phòng`);
  R.note(`máy chủ thật của cây đang kiểm: cổng ${server.port} (dựng ${server.bootMs} ms) · sức chứa một phòng ${ROOM_CAP} · IP người chơi ${PLAYER_IP} · socket rác mỗi cái một IP riêng (203.0.113.x)`);

  // ---------- Phép 0: người chơi chào trễ 3 giây vẫn vào được (hạn chào không được ép quá ngắn) ----------
  const slow = await openSocket(server, { room: ROOM_2, ip: PLAYER_IP, origin: server.origin, ms: 8000 });
  let slowWelcome = null, slowClosed = null;
  if (slow.ok) {
    people.push(slow.c);
    await sleep(SLOW_HELLO_MS);
    slow.c.send(helloPacket({ name: 'Chào trễ', pid: rpid() }));
    slowWelcome = await slow.c.next((m) => m.t === 'welcome' || m.t === 'full' || m.t === 'err', 5000);
    if (!slowWelcome && slow.c.closed) slowClosed = slow.c.closed;
    slow.c.terminate();
  }
  R.check(slow.ok && !!slowWelcome && slowWelcome.t === 'welcome',
    `người chơi gửi hello ${SLOW_HELLO_MS / 1000} giây sau khi nối vẫn nhận welcome (hạn chào không bị ép xuống dưới ${SLOW_HELLO_MS / 1000} giây)`,
    slow.ok ? (slowWelcome ? `gói ${slowWelcome.t}${slowWelcome.room != null ? ' phòng ' + slowWelcome.room : ''}` : `không có câu trả lời${slowClosed ? ' · máy chủ đóng ' + slowClosed.code : ''}`) : `không nối được: ${slow.how}`);

  // ---------- Phép 1: socket rác từ nhiều IP lấp đầy sức chứa — người chơi vẫn vào được ----------
  const j1 = await openJunk(ROOM_1, ROOM_CAP, JUNK_IP_1);
  if (j1.out.length === 0) R.cannot(`phép 1 không mở được socket rác nào (${JSON.stringify(j1.rejected)}) — không đo được «socket rác không chiếm chỗ»`);
  const t1 = Date.now();
  const joins = await Promise.all(Array.from({ length: JOINERS }, (_, i) => joinRoom(server, { room: ROOM_1, ip: PLAYER_IP, origin: server.origin, name: 'Người chơi ' + i, ms: 8000 })));
  const joinMs = Date.now() - t1;
  const inRoom = joins.filter((j) => j.ok && j.welcome.room === ROOM_1);
  for (const j of joins) if (j.c) { people.push(j.c); }
  const kinds1 = {};
  for (const j of joins.filter((x) => !x.ok)) { const k = j.how + (j.status ? ':' + j.status : '') + (j.closed ? ':' + j.closed.code : ''); kinds1[k] = (kinds1[k] || 0) + 1; }
  R.check(j1.out.length > 0 && inRoom.length === JOINERS,
    `phòng vừa bị ${j1.out.length} IP khác nhau mở ${j1.out.length} socket rác (không chào): ${JOINERS} người chơi ở IP khác nối thẳng vào phòng đó đều nhận welcome (không bị «full»)`,
    `${inRoom.length}/${JOINERS} vào được trong ${joinMs} ms` + (Object.keys(kinds1).length ? ` · bị từ chối: ${JSON.stringify(kinds1)}` : '') + rejText(j1.rejected));
  for (const c of people.splice(0)) { try { c.terminate(); } catch (e) { /* bỏ */ } }
  for (const c of j1.out) { try { c.terminate(); } catch (e) { /* bỏ */ } }
  await sleep(800);

  // ---------- Phép 2: phòng KHÔNG có lưu lượng — socket rác bị đóng trong thời gian ngắn ----------
  const j2 = await openJunk(ROOM_2, ROOM_CAP, JUNK_IP_2);
  const lastOpen = Date.now();
  if (j2.out.length === 0) R.cannot(`phép 2 không mở được socket rác nào (${JSON.stringify(j2.rejected)}) — không đo được «socket rác bị đóng trong 10 giây»`);
  await sleep(CLOSE_WINDOW_MS);
  const still = j2.out.filter((c) => c.open);
  const stillOpen = still.length;
  const delays = j2.out.map((c) => (c.closedAt ? c.closedAt - c.openedAt : null)).filter((x) => x != null);
  const maxDelay = delays.length ? Math.max(...delays) : Infinity; // chậm nhất bao lâu (kể từ khi mở) máy chủ mới đóng một socket rác
  const codes = {};
  for (const c of j2.out) if (c.closed) codes[c.closed.code] = (codes[c.closed.code] || 0) + 1;
  // đo thêm bằng hành vi máy chủ: socket rác còn mở mà gửi hello có được chào không
  let stillLive = 0;
  await Promise.all(still.map(async (c) => { c.send(helloPacket({ name: 'Rác sống', pid: rpid() })); const w = await c.next((m) => m.t === 'welcome', 3000); if (w && w.t === 'welcome') stillLive++; }));
  R.check(j2.out.length > 0 && stillOpen === 0 && maxDelay <= HELLO_CLOSE_MAX_MS,
    `phòng không có lưu lượng: ${j2.out.length} socket rác (mở mà không chào, mỗi cái một IP) bị máy chủ đóng hết, cái chậm nhất cũng không quá ${HELLO_CLOSE_MAX_MS / 1000} giây kể từ khi mở (đếm sau ${CLOSE_WINDOW_MS / 1000} giây)`,
    `còn mở ${stillOpen}/${j2.out.length}${stillLive ? ` · ${stillLive} cái gửi hello vẫn được chào (còn sống thật)` : ''}` + (delays.length ? ` · máy chủ đóng sau ${Math.min(...delays)}–${Math.max(...delays)} ms, mã đóng ${JSON.stringify(codes)}` : '') + rejText(j2.rejected));

  // ---------- Phép 3: chỗ được trả lại — sức chứa phòng y như cũ ----------
  const t3 = Date.now();
  const fill = await Promise.all(Array.from({ length: ROOM_CAP }, (_, i) => joinRoom(server, { room: ROOM_2, ip: NAT_IPS[i % NAT_IPS.length], origin: server.origin, name: 'Đông ' + i, ms: 10000 })));
  const fillMs = Date.now() - t3;
  const got = fill.filter((j) => j.ok).length;
  const kinds3 = {};
  for (const j of fill.filter((x) => !x.ok)) { const k = j.how + (j.status ? ':' + j.status : '') + (j.closed ? ':' + j.closed.code : ''); kinds3[k] = (kinds3[k] || 0) + 1; }
  for (const j of fill) if (j.c) people.push(j.c);
  const extra = await joinRoom(server, { room: ROOM_2, ip: OTHER_IP, origin: server.origin, name: 'Thừa', ms: 8000 });
  if (extra.c) people.push(extra.c);
  const extraClosed = await Promise.race([extra.c ? extra.c.closePromise : Promise.resolve(null), sleep(3000).then(() => null)]);
  R.check(got === ROOM_CAP,
    `sau khi socket rác bị dọn, ${ROOM_CAP} người chơi (ba trạm chung, mỗi trạm ${ROOM_CAP / NAT_IPS.length} người cùng một IP) nối vào phòng đó đều nhận welcome`,
    `${got}/${ROOM_CAP} vào được trong ${fillMs} ms` + (Object.keys(kinds3).length ? ` · bị từ chối: ${JSON.stringify(kinds3)}` : ''));
  R.check(!extra.ok && extra.got?.t === 'full' && extraClosed?.code === 4001,
    `người thứ ${ROOM_CAP + 1} (nối từ một IP khác) vẫn nhận «full» và bị đóng 4001 như trước (sức chứa phòng không đổi)`,
    extra.ok ? 'vẫn vào được — sức chứa phòng bị nới ra' : `gói ${extra.got ? extra.got.t : extra.how}${extra.status ? ' HTTP ' + extra.status : ''} · mã đóng ${extraClosed ? extraClosed.code : '(chưa đóng trong 3 giây)'}`);
} catch (e) {
  reportCrash(R, e);
} finally {
  for (const s of [...junk, ...people]) { try { s.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
  stopWatch();
  process.exit(await R.finish());
}
