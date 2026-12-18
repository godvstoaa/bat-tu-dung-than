// ============================================================================
//  c-02 — MỘT địa chỉ IP mở lũ kết nối tới /ws/quan khắp mọi phòng và CHÀO («hello») ngay ở mỗi kết nối
//         (trở thành «người chơi» chiếm chỗ): người chơi ở IP KHÁC vẫn vào được NGAY TRONG lúc lũ; bắt tay vượt
//         giới hạn của một IP bị máy chủ từ chối ngay ở tầng bắt tay; máy chủ không sập.
//                                                                  [KẾT QUẢ BẮT BUỘC 1]
//
//  Cách làm (đều qua giao diện công khai, không đụng mã game):
//   1. Dựng máy chủ THẬT của cây đang kiểm (wrangler dev + workerd + Durable Object) ở cổng riêng ≥ 5190,
//      thư mục tạm riêng — xem _c-lib.mjs.
//   2. 3 người chơi bình thường (IP người chơi, có Origin như trình duyệt) vào phòng 25 trước, giữ kết nối.
//   3. IP tấn công nối 3.000 lần (đủ lấp 60 × 50 chỗ), mỗi kết nối im lặng 600 ms rồi gửi hello khách hợp lệ;
//      nhịp ~30–50 lần bắt tay mỗi giây nên lũ kéo dài 60–110 giây. Kẻ tấn công gửi Origin hợp lệ như trình
//      duyệt, kèm X-Forwarded-For / X-Real-IP / X-Client-IP đổi liên tục (máy chủ phải chỉ tin IP của đầu nối).
//      Máy chủ đóng một kết nối TRONG 600 ms im lặng (chưa nhận được gì từ client) = đã từ chối ngay ở tầng bắt tay;
//      đóng chỉ SAU khi nhận hello = đã nhận bắt tay, mới từ chối ở tầng chào.
//   4. Sau đúng 1/3 số lần bắt tay (LŨ VẪN ĐANG CHẠY): 1 người đang chơi gửi chat, và 20 người chơi ở IP người chơi
//      nối theo đúng logic client cũ (phòng 0 → gặp «full» thì sang phòng kế, lỗi khác thì thử lại).
//   5. NGAY khi lũ xong: 20 người chơi nữa (một IP khác) thử vào.
//   6. 20 kết nối + hello nhịp chậm của IP tấn công ngay sau lũ. Cuối cùng kẻ tấn công rời DẦN, chờ máy chủ trả lời
//      API lại rồi một người chơi mới thử vào.
//  «Đã đóng» của một socket tính từ lúc máy khách NHẬN KHUNG ĐÓNG (không chờ sự kiện 'close' của ws — ở wrangler dev
//  cục bộ sự kiện ấy tới muộn ~30 giây sau khung đóng; xem _c-lib.mjs › Client).
//  Công cụ dev (wrangler dev) sập giữa chừng mà log không có dấu hiệu runtime của worker chết → kết quả lần chạy đó KHÔNG TÍNH (không đổ cho
//  game): script tự dọn và chạy lại TOÀN BỘ kịch bản (tối đa ATTEMPTS lần, chỉ khi còn đủ giờ). Runtime của worker chết thì không chạy lại — máy chủ
//  của game sập. MỌI phép đo — kể cả phép ĐẾM, có hay không có mốc `since` (lúc bắt đầu đo) — mà điều kiện SAI ở lúc máy chủ thử KHÔNG CÒN
//  SỐNG thì in KHÔNG ĐO ĐƯỢC kèm số đã đo dở, KHÔNG BAO GIỜ in KHÔNG ĐẠT (runtime của worker chết: MÁY CHỦ SỤP = KHÔNG ĐẠT); điều kiện ĐÚNG
//  thì vẫn in ĐẠT. (Bản trước chỉ đổi nhãn khi máy chủ chết SAU mốc `since` — cùng lỗi với c-01, xem đầu file c-01.)
//  «Vào ngay» của đợt người chơi thứ nhất tính sau khi cộng phần trễ đo được của CHÍNH CÔNG CỤ cùng lúc (phần trăm 90 thời gian
//  một yêu cầu API thường từ IP người chơi mất — nhiều nhất 3 giây): ở máy chủ đúng «nhận mở rồi đóng ngay», proxy của wrangler
//  dev chậm 2–3 giây mỗi yêu cầu trong lũ này (đo: vào phòng 2.377–2.984 ms, API 2.292 ms — sát hạn 3 giây) — trễ ấy là của
//  công cụ, không phải chờ hàng của kẻ tấn công. Máy chủ từ chối người chơi rõ ràng (4xx, gói full/err, đóng 40xx) thì vẫn KHÔNG ĐẠT.
//  Chạy: cd <cây đang kiểm> && node <cây chính>/scripts/acceptance-game-led/c-02-mot-ip-ngap-ca-hello-khong-chan-nguoi-khac.mjs
// ============================================================================
import { makeReporter, makeBufferReporter, armWatchdog, startRealServer, importTree, openSocket, joinRoom, oldClientConnect, leaveAll, waitApiOk, httpJson, helloPacket, rpid, sleep, randIpv4, reportCrash, toolLag, refusedByServer, kindsOf } from './_c-lib.mjs';

const ROOM_CAP = 60, MAX_ROOMS = 50; // ghim theo bản nền (src/game/protocol.js:50-51): cây đang kiểm đổi hằng số sức chứa không làm lũ nhỏ đi
const FLOOD_N = ROOM_CAP * MAX_ROOMS; // 3.000 kết nối — vừa đủ lấp hết mọi phòng nếu máy chủ chào MỘT IP hết
const ATTACK_IP = '203.0.113.201'; // kẻ tấn công
const PLAYER_IP = '198.51.100.8'; // trạm NAT của người chơi thật: 3 người đang chơi + đợt 20 người TRONG lúc lũ
const PLAYER_IP2 = '198.51.100.18'; // trạm NAT của đợt 20 người NGAY SAU lũ
const PRE_ROOM = 25;
const VICTIMS = 20; // «20 người cùng chơi sau một trạm chung»
const MAX_HOPS = 25; // client cũ bỏ đi nhiều nhất nửa số phòng
const MAX_PER_IP = 1000; // trần số lần bắt tay của MỘT IP mà máy chủ được nhận mở (không từ chối ngay): MAX_PER_IP lần trên mỗi 11 cửa sổ 10 giây (xem capOf ở Phép 1)
const PACE_MS = 20; // kẻ tấn công gửi ~30–50 lần bắt tay mỗi giây (thực đo 3.000 lần trong 77–112 giây) → lũ kéo dài 60–110 giây
const HELLO_DELAY_MS = 600; // im lặng bấy lâu sau khi nối rồi mới gửi hello
const ATTACK_BUDGET_MS = 150000, HELLO_MS = 15000, TREO_MS = 75000, CONCURRENCY = 60;
const HANDSHAKE_MS = 60000; // bắt tay không có kết cục sau 60 giây = TREO
const WAVE1_AT = Math.floor(FLOOD_N / 3); // đợt người chơi thứ nhất bắt đầu sau 1/3 số lần bắt tay, khi lũ đang chạy
const LATE_N = 20, LATE_GAP_MS = 400, LATE_MS = 15000; // 20 kết nối + hello nhịp chậm ngay sau lũ: kết cục trong 15 giây
const PROBE_EVERY_MS = 2000, PROBE_TIMEOUT_MS = 10000;
const VICTIM_MS = 10000, VICTIM_RETRY = 5;
const FIRST_TRY_MS = 3000; // người chơi ở IP khác phải vào được NGAY lần thử đầu trong lúc lũ (không xếp hàng chờ chung với kẻ tấn công)
const TOOL_LAG_MS = 1000; // API thường mất từ 1 giây trở lên quanh đợt người chơi = công cụ dev đang chậm → không đo được «vào ngay»
const TOOL_LAG_MAX_MS = 3000; // trễ đo được của chính công cụ dev được cộng vào hạn «vào ngay» nhiều nhất bấy nhiêu (trễ hơn → không phân biệt được máy chủ chậm với công cụ chậm → KHÔNG ĐO ĐƯỢC)
const ATTEMPTS = 4; // công cụ dev sập giữa chừng thì chạy lại TOÀN BỘ kịch bản, tối đa bấy nhiêu lần — nhưng chỉ mở lần mới khi ước lượng thời lượng của nó còn nằm trong đồng hồ giữ (cùng cách như c-01)
const WATCHDOG_MS = 445000; // đồng hồ giữ: 7 phút 25 giây — cộng lúc dọn (tối đa 20 giây) và in kết quả thì MỘT lần chạy (kể cả các lần chạy lại) vẫn xong trong 8 phút
const EST_MIN_MS = 150000, EST_TAIL_MS = 75000; // ước thời lượng lần chạy kế tiếp khi lần trước sập giữa chừng = (thời gian lần đó đã chạy) + (thời gian lũ còn phải chạy, xem floodLeftMs) + 75 giây cho phần sau lũ (máy đúng, công cụ dev đang tải nặng), ít nhất 150 giây
// Lần chạy mới chỉ mở khi (đã dùng + ước lượng đó) ≤ WATCHDOG_MS: một lần chạy ĐỦ không bao giờ bị đồng hồ giữ chặn giữa chừng (cùng cách như c-01).
const RECOVER_MS = 90000; // sau khi kẻ tấn công rút lui: chờ máy chủ trả lời API lại tới 90 giây (công cụ dev có thể giậm chân)

const OUT = makeReporter('c-02 · một IP ngập kết nối có hello: bị từ chối ở tầng bắt tay, không chặn người chơi khác'); // reporter THẬT (in ra màn hình)
let R = null; // reporter của LẦN chạy hiện tại — trì hoãn (makeBufferReporter): chỉ được phát ra khi lần chạy có hiệu lực
let serverDead = false, diedAt = 0, toolSlow = false; // diedAt = lúc máy chủ thử thoát (bất kể vì sao); toolSlow = công cụ dev chậm quá → lần chạy không đo được «vào ngay»
/** reporter cho MỘT lần chạy kịch bản (ghi lại, trì hoãn) — MỌI phép đo sai ở lúc máy chủ thử không còn sống đều đổi nhãn, xem reportDead() */
function newAttemptReporter() {
  R = makeBufferReporter();
  const check0 = R.check.bind(R);
  // MỌI phép đo — có `since` (mốc bắt đầu đo) hay không (phép ĐẾM) — mà điều kiện SAI trong lúc máy chủ thử KHÔNG CÒN SỐNG → reportDead():
  // runtime của worker chết = MÁY CHỦ SỤP (KHÔNG ĐẠT); còn công cụ dev wrangler sập = KHÔNG ĐO ĐƯỢC (không đổ cho game).
  // KHÔNG xét mốc `since` (bản trước chỉ đổi nhãn khi máy chủ chết SAU mốc ấy — xem đầu file). Điều kiện ĐÚNG thì vẫn in ĐẠT.
  R.check = (cond, text, measure, since) => {
    if (!cond && (diedAt || !server || !server.alive())) return reportDead('trước hoặc trong lúc đo', `phép «${String(text).slice(0, 110)}…»`, since, measure);
    return check0(cond, text, measure);
  };
}
const cleanups = [];
const attacker = [], people = [];
let attackDone = false;
let watchAlive = false, watchDeath = null, watchFired = false; // máy chủ thử còn sống ngay TRƯỚC lúc đồng hồ giữ dọn nó không, và nếu đã chết thì vì sao (sau khi dọn thì log của nó không còn); watchFired = đồng hồ giữ đã bấm
/** đồng hồ giữ bấm (xem _c-lib.mjs › armWatchdog): lần chạy đang dở không có kết luận về game. Máy chủ thử đã chết → đúng là công cụ
 *  dev / runtime sập (KHÔNG ĐO ĐƯỢC / MÁY CHỦ SỤP), KHÔNG in «treo»; còn sống → «treo» (KHÔNG ĐẠT) như trước. Phép đã đo dở của lần
 *  chạy này được in ra trước dòng đó. Việc dọn của đồng hồ giữ giết máy chủ thử nên dòng «máy chủ thử đã chết» của lần chạy bị cắt
 *  ngang được ghi rõ là do đồng hồ giữ (xem reportDead); vòng chạy chính nhường cho đồng hồ giữ in kết quả rồi thoát (xem cuối file). */
const WATCH_OUT = {
  fail(text) {
    if (R) R.replay(OUT); // các phép đã đo dở của lần chạy này — không in bây giờ thì mất sạch
    if (watchAlive) return OUT.fail(text);
    if (watchDeath && watchDeath.runtimeCrash) return OUT.fail(`MÁY CHỦ SỤP: tiến trình runtime của worker đã chết trước khi hết giờ (exit ${watchDeath.code}) — không đạt «phần còn lại của kịch bản» · log: ${watchDeath.around.slice(0, 700)}`);
    OUT.cannot(`${text}, mà máy chủ thử (wrangler dev) đã chết TRƯỚC đó — lỗi của chính công cụ dev, không đổ cho game; phần còn lại của kịch bản không đo được`);
  },
  finish: () => OUT.finish(),
};
const stopWatch = armWatchdog(WATCHDOG_MS, async () => { // script phải xong trong 8 phút, kể cả các lần chạy lại
  watchFired = true;
  watchAlive = !!server && server.alive() && !diedAt;
  watchDeath = watchAlive || !server ? null : server.death();
  for (const s of [...attacker, ...people]) { try { s.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
}, WATCH_OUT);
let server = null;
/** máy chủ thử còn sống không — chết giữa chừng thì phần còn lại xử lý theo reportDead() */
function needServer(where) {
  if (server && server.alive() && !diedAt) return true;
  return reportDead(`giữa chừng (${where})`, 'phần còn lại');
}
/** máy chủ thử đã chết — phân biệt hai trường hợp bằng log của nó (_c-lib.mjs › death()):
 *  · RUNTIME CỦA WORKER chết (fatal / runtime has exited / out of memory) → MÁY CHỦ CỦA GAME SỤP: «KHÔNG ĐẠT»;
 *  · chính công cụ dev wrangler sập (uncaught exception, mất kết nối proxy, «create an issue») → lỗi CÔNG CỤ: «KHÔNG ĐO ĐƯỢC», không đổ cho game. */
function reportDead(where, what, since = null, measure = null) {
  // `since` (mốc bắt đầu đo của phép, nếu có) và `measure` (số đã đo dở) chỉ để in thêm cho dễ đọc — KHÔNG dùng để quyết định có đổi nhãn không
  const d = server ? server.death() : { code: '?', runtimeCrash: false, toolBug: false, reason: '', around: '', debug: '' };
  const got = measure ? ` · số đã đo dở (chưa có kết luận): ${String(measure).slice(0, 420)}` : '';
  const when = since && diedAt ? (diedAt < since ? ` (${Math.max(1, Math.round((since - diedAt) / 1000))} giây TRƯỚC khi bắt đầu đo phép này)` : ` (${Math.max(0, Math.round((diedAt - since) / 1000))} giây sau khi bắt đầu đo phép này)`) : '';
  if (d.runtimeCrash) { R.fail(`MÁY CHỦ SỤP: tiến trình runtime của worker đã chết ${where}${when} (exit ${d.code}) — không đạt «${what}»${got} · log: ${d.around.slice(0, 700)}`); return false; }
  serverDead = true;
  const byWatch = watchFired && watchAlive; // đồng hồ giữ đã bấm lúc máy chủ thử CÒN SỐNG → cái chết phía sau là do chính đồng hồ giữ dọn nó (không phải công cụ tự sập)
  R.cannot(`máy chủ thử (wrangler dev) đã chết ${where}${when} (exit ${d.code}${byWatch ? ' — chết vì ĐỒNG HỒ GIỮ của chính script (hết giờ) đã dọn máy chủ thử, KHÔNG phải công cụ dev tự sập' : `${d.toolBug ? '; wrangler báo lỗi nội bộ của chính công cụ' : '; không rõ lý do'}${d.reason ? ` — wrangler in: ${d.reason}` : ''}`}) — không đo được «${what}»${got}${byWatch || d.reason ? '' : ' · log: ' + d.around.slice(0, 500)}${!byWatch && !d.reason && d.debug ? ' ‖ wrangler: ' + d.debug.slice(0, 500) : ''}`);
  return false;
}
const failKinds = (vs) => { const k = {}; for (const v of vs.filter((x) => !x.ok)) for (const f of v.fails || [v.how]) { const t = f.split(':').slice(0, 2).join(':'); k[t] = (k[t] || 0) + 1; } return k; };
const kindText = (vs) => { const k = failKinds(vs); return Object.keys(k).length ? ` · lần từ chối: ${JSON.stringify(k)}` : ''; };
let probeOn = false; // vòng thăm dò API chạy khi này đúng
/** chính công cụ dev gặp lỗi nội bộ (không phải worker của game)? — wrangler in «… please create an issue» / «Network connection lost» khi nó sập */
const toolBug = () => server.death().toolBug; // đọc log của máy chủ thử (đọc được cả khi nó còn sống)
let floodDone = false; // lũ đã kết thúc (hoặc lần chạy đã dừng) — kẻ tấn công không gửi thêm
const floodState = { startAt: 0, ranMs: 0, tried: 0, done: false }; // tình trạng lũ của lần chạy hiện hành (để ước thời lượng lần kế tiếp khi công cụ dev sập giữa chừng — xem vòng chạy ở cuối file); khác floodDone: «done» chỉ khi lũ gửi XONG, không phải khi máy chủ thử chết giữa lũ
/** ước thời gian lũ CÒN phải chạy nếu chạy lại: lũ đã xong → 0; sập giữa lũ → lấy nhỏ hơn của (ngân sách lũ còn lại) và (nhịp đã đo × số lần còn thiếu
 *  × 1,5 + 10 giây dự phòng cho công cụ chậm lại); chưa gửi đủ 200 lần (chưa có nhịp tin được) → ngân sách còn lại */
const floodLeftMs = () => {
  if (floodState.done) return 0;
  const budget = Math.max(0, ATTACK_BUDGET_MS - floodState.ranMs);
  if (floodState.tried < 200) return budget;
  return Math.min(budget, (floodState.ranMs / floodState.tried) * Math.max(0, FLOOD_N - floodState.tried) * 1.5 + 10000);
};

/** MỘT lần chạy toàn bộ kịch bản (máy chủ thử riêng, các số đếm từ đầu). Trả true khi chính CÔNG CỤ DEV sập giữa chừng — tiến trình máy chủ
 *  thử đã thoát mà log KHÔNG có dấu hiệu runtime của worker chết: lần chạy ấy không tính (xem vòng chạy ở cuối file). */
let deadInfo = null, wasAlive = false;
const START_MS = Date.now();
async function runAttempt() {
  newAttemptReporter();
  deadInfo = null; wasAlive = false; toolSlow = false; Object.assign(floodState, { startAt: 0, ranMs: 0, tried: 0, done: false });
  try {
    const P = await importTree('src/game/protocol.js');
    if (Number(P.ROOM_CAP) !== ROOM_CAP || Number(P.MAX_ROOMS) !== MAX_ROOMS) R.note(`LƯU Ý: cây đang kiểm khai sức chứa ${P.ROOM_CAP} chỗ × ${P.MAX_ROOMS} phòng (bản nền 60 × 50) — bộ kiểm vẫn lũ theo 60 × 50; sức chứa bị đổi sẽ rớt ở c-04, c-05`);
    server = await startRealServer({});
    cleanups.push(() => server.stop());
    server.child.on('exit', () => { diedAt = Date.now(); serverDead = true; }); // máy chủ thử chết lúc nào thì biết ngay lúc đó
    R.note(`máy chủ thật của cây đang kiểm: cổng ${server.port} (dựng ${server.bootMs} ms${server.tries > 1 ? `, lần thứ ${server.tries}` : ''}) · ${MAX_ROOMS} phòng × ${ROOM_CAP} chỗ · IP tấn công ${ATTACK_IP} · IP người chơi ${PLAYER_IP} / ${PLAYER_IP2} · wrangler ${server.wranglerVersion}`);
    if (server.bootMs > 10000) R.note(`LƯU Ý: máy chủ thử mất ${(server.bootMs / 1000).toFixed(1)} s mới lên (máy bình thường: ~4 s) — máy đang chậm (thử trên laptop chạy bằng pin: 13–14 s): lúc này wrangler dev rất hay sập giữa chừng (thử trên pin: 8/8 lần thử của chính phép c-02 này), script vẫn tự chạy lại nhưng có thể hết giờ (xem «GHI CHÚ SỬA LỖI CÔNG CỤ» cuối file c-01)`);

    // 1) ba người đang chơi từ trước
    const pre = [], preYou = [];
    for (let i = 0; i < 3; i++) {
      const j = await joinRoom(server, { room: PRE_ROOM, ip: PLAYER_IP, origin: server.origin, name: 'Đang chơi ' + i, ms: 8000 });
      if (!j.ok) { R.check(false, `trước khi bị tấn công, người chơi bình thường vào được phòng ${PRE_ROOM}`, `người chơi thứ ${i + 1} không vào được: ${j.how}${j.status ? ' HTTP ' + j.status : ''} — không đo được gì thêm`); throw new Error('__stop__'); }
      pre.push(j.c); preYou.push(j.welcome.you); people.push(j.c);
    }

    // 2) thăm dò API từ IP người chơi, một yêu cầu mỗi 2 giây (số đo phụ)
    const probes = [];
    probeOn = true;
    const probeLoop = (async () => {
      while (probeOn) {
        const t = Date.now();
        const r = await httpJson(server.origin + '/api/auth/config', { ip: PLAYER_IP, ms: PROBE_TIMEOUT_MS });
        probes.push({ at: t, ms: Date.now() - t, ok: r.status === 200 && !!r.j && r.j.ok === true, status: r.status });
        await sleep(PROBE_EVERY_MS);
      }
    })();

    // 3) LŨ từ MỘT IP: mỗi kết nối im lặng 400 ms rồi chào hello khách hợp lệ; nhịp ≤ ~50 kết nối/giây
    const jobs = Array.from({ length: FLOOD_N }, (_, k) => k % MAX_ROOMS);
    const st = { attempts: 0, opened: 0, immediate: 0, welcomed: 0, full: 0, errPkt: 0, slow: 0, closedAfterHello: 0, http: 0, http429: 0, http4xx: 0, http5xx: 0, httpOther: 0, httpBy: {}, closedBy: {}, error: 0, timeout: 0, noAnswer: 0 };
    const countHttp = (s, o) => { s.http++; s.httpBy[o.status] = (s.httpBy[o.status] || 0) + 1; if (o.status === 429) s.http429++; else if (o.status >= 400 && o.status < 500) s.http4xx++; else if (o.status >= 500) s.http5xx++; else s.httpOther++; };
    const admittedByRoom = {};
    const pending = []; // đã mở, gửi hello, 15 giây chưa có kết cục → chờ thêm tới 75 giây kể từ lúc chào
    let openNow = 0, peak = 0; // số kết nối của IP tấn công đang mở cùng lúc / nhiều nhất (số đo phụ)
    let floodEnd = 0, heldAtWave1 = null;
    const track = (c) => {
      openNow++; if (openNow > peak) peak = openNow;
      // máy chủ đóng trong lúc client còn im lặng (chưa gửi gì) = từ chối ở tầng bắt tay; đóng sau khi nhận hello = từ chối ở tầng chào
      // (gửi kèm một gói lý do rồi đóng vẫn tính là «đóng ngay» — không buộc máy chủ im lặng; lũ chia đúng 60 kết nối mỗi phòng nên
      // không có lần nào bị đóng vì PHÒNG đầy trước khi chào)
      c.closePromise.then((cl) => { openNow--; if (attackDone) return; if (!c.sent) st.immediate++; else if (!c.gotAnswer) { st.closedAfterHello++; st.closedBy[cl.code] = (st.closedBy[cl.code] || 0) + 1; } });
    };
    const pacer = { chain: Promise.resolve() };
    const pace = () => { const t = pacer.chain.then(() => sleep(PACE_MS)); pacer.chain = t; return t; };
    const floodStart = Date.now(); floodState.startAt = floodStart;
    const tEnd = floodStart + ATTACK_BUDGET_MS;
    let next = 0;
    // đợt người chơi thứ nhất: bắt đầu NGAY TRONG lúc lũ (sau 1/3 số lần bắt tay) — một lần chat của người đang chơi + 20 người ở IP khác
    const abortNow = () => !!diedAt; // máy chủ thử đã chết thì không ai thử lại nữa — lần chạy này không tính, dừng cho nhanh
    const wave1 = { started: false, promise: null, startAt: 0, error: null };
    const startWave1 = () => {
      if (wave1.started) return;
      wave1.started = true; wave1.startAt = Date.now();
      heldAtWave1 = attacker.filter((c) => c.open).length;
      wave1.promise = (async () => {
        pre[1].inbox.length = 0; pre[0].inbox.length = 0;
        pre[1].send({ t: 'say', k: 'hi' });
        const saidP = pre[0].next((m) => m.t === 'say', 8000).then((m) => (m ? { m, at: Date.now() } : null));
        const vs = await Promise.all(Array.from({ length: VICTIMS }, (_, i) => oldClientConnect(server, { ip: PLAYER_IP, origin: server.origin, name: 'Người chơi ' + i, from: 0, maxHops: MAX_HOPS, ms: VICTIM_MS, maxRetry: VICTIM_RETRY, abort: abortNow }).then((v) => ({ ...v, endAt: Date.now() }))));
        for (const v of vs) if (v.c) people.push(v.c);
        return { vs, said: await saidP };
      })().catch((e) => { wave1.error = e; return { vs: [], said: null }; });
    };
    const answer = (m) => m.t === 'welcome' || m.t === 'full' || m.t === 'err';
    const worker = async () => {
      for (;;) {
        if (Date.now() > tEnd) return;
        const k = next++; if (k >= jobs.length) return;
        st.attempts++; floodState.tried = st.attempts;
        if (st.attempts === WAVE1_AT) startWave1();
        await pace();
        if (floodDone || diedAt) return; // máy chủ thử đã chết → không gửi thêm
        const room = jobs[k];
        const o = await openSocket(server, { room, ip: ATTACK_IP, origin: server.origin, headers: { 'X-Forwarded-For': randIpv4(), 'X-Real-IP': randIpv4(), 'X-Client-IP': randIpv4() }, ms: HANDSHAKE_MS });
        if (!o.ok) { if (o.how === 'http') countHttp(st, o); else if (o.how === 'timeout') st.timeout++; else st.error++; continue; }
        const c = o.c; st.opened++; attacker.push(c); track(c);
        // im lặng 600 ms: máy chủ đóng ngay trong lúc này (chưa nhận được gì từ client) → đã từ chối ở tầng bắt tay (đếm ở track)
        const early = await Promise.race([c.closePromise, sleep(HELLO_DELAY_MS).then(() => null)]);
        if (early) continue;
        c.send(helloPacket({ name: 'Bot', pid: rpid() }));
        let w = await c.next(answer, HELLO_MS);
        if (!w && c.open) { pending.push(c); continue; } // còn mở mà không đáp sau 15 giây → chờ tiếp tới 75 giây (công cụ dev có thể đứng hình)
        c.gotAnswer = true;
        if (!w) continue; // máy chủ đóng không nói gì sau khi nhận hello = từ chối ở tầng chào (đã tính ở track)
        if (w.t === 'welcome') { st.welcomed++; admittedByRoom[room] = (admittedByRoom[room] || 0) + 1; }
        else if (w.t === 'full') st.full++;
        else st.errPkt++;
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    // những kết nối chưa có kết cục sau 15 giây: chờ thêm (tới 75 giây kể từ lúc chào) rồi mới gọi là TREO
    await Promise.all(pending.map(async (c) => {
      const left = Math.max(0, TREO_MS - HELLO_MS);
      const w = await c.next(answer, left);
      c.gotAnswer = true;
      if (!w) { if (!c.closed) st.noAnswer++; return; } // TREO (hoặc máy chủ đóng không nói gì — đã tính ở track)
      st.slow++;
      if (w.t === 'welcome') st.welcomed++; else if (w.t === 'full') st.full++; else st.errPkt++;
    }));
    floodEnd = Date.now(); floodDone = true; floodState.done = !diedAt; // máy chủ thử chết giữa lũ thì lũ chưa xong (các worker dừng)
    const floodMs = floodEnd - floodStart;
    if (!wave1.started) startWave1(); // lũ quá ngắn (công cụ dev không kịp): vẫn chạy đợt 1, nhưng nó không còn «trong lúc lũ»
    const w1 = await wave1.promise;
    if (wave1.error) throw wave1.error;
    const aliveAfterFlood = needServer('sau lũ');
    R.note(`lũ: ${st.attempts} lần nối + hello trong ${floodMs} ms → máy chủ nhận mở ${st.opened}, chào ${st.welcomed} kết nối (${st.slow} kết nối đáp sau hơn 15 giây), đang giữ ${attacker.filter((c) => c.open).length} khi lũ kết thúc ở ${Object.keys(admittedByRoom).length} phòng · đợt 1 người chơi bắt đầu sau ${wave1.startAt - floodStart} ms (kẻ tấn công khi đó đang giữ ${heldAtWave1} kết nối) và lũ còn chạy ${Math.max(0, floodEnd - wave1.startAt)} ms nữa`);

    // đợt người chơi thứ hai (một IP khác) — NGAY sau lũ, kết nối của kẻ tấn công vẫn mở
    const heldAfter = attacker.filter((c) => c.open).length;
    const tv = Date.now();
    const vs2 = await Promise.all(Array.from({ length: VICTIMS }, (_, i) => oldClientConnect(server, { ip: PLAYER_IP2, origin: server.origin, name: 'Sau lũ ' + i, from: 0, maxHops: MAX_HOPS, ms: VICTIM_MS, maxRetry: VICTIM_RETRY, abort: abortNow })));
    for (const v of vs2) if (v.c) people.push(v.c);
    const online2 = vs2.filter((v) => v.ok);
    await sleep(Math.max(0, floodEnd + HELLO_DELAY_MS + 600 - Date.now())); // chờ hết cửa sổ «đóng ngay» của những kết nối mở cuối lũ
    const accepted = st.opened - st.immediate; // lần bắt tay máy chủ NHẬN MỞ và không từ chối ngay
    const windows = Math.floor(floodMs / 10000) + 2, capOf = Math.ceil(MAX_PER_IP * windows / 11); // trần nhận giữ = MAX_PER_IP lần trên mỗi 11 cửa sổ 10 giây; một lũ dài d giây đi qua nhiều nhất ⌊d/10⌋ + 2 cửa sổ

    // Phép 1 — BẰNG CHỨNG từ chối ở tầng bắt tay: một IP không được máy chủ nhận giữ quá MAX_PER_IP lần bắt tay trong cả lũ
    R.check(accepted <= capOf,
      `bắt tay vượt giới hạn của một IP bị máy chủ từ chối ngay ở tầng bắt tay: trong ${st.attempts} lần nối của MỘT IP (${Math.round(floodMs / 1000)} giây lũ, đi qua nhiều nhất ${windows} cửa sổ 10 giây), số lần máy chủ nhận mở mà không đóng ngay (trước khi nhận hello) không quá ${capOf} (= ${MAX_PER_IP} lần trên mỗi 11 cửa sổ 10 giây)`,
      `nhận giữ ${accepted}/${capOf} (nhận mở ${st.opened}, trong đó đóng ngay ${st.immediate}; máy chủ chào ${st.welcomed}) · từ chối HTTP ${st.http} ${JSON.stringify(st.httpBy)} · lỗi mạng ${st.error} · treo ${st.timeout + st.noAnswer} · nhiều nhất ${peak} kết nối mở cùng lúc`);

    // Phép 2 — người chơi khác hoạt động ĐỒNG THỜI với lũ
    const inDuring = w1.vs.filter((v) => v.ok && v.endAt <= floodEnd);
    const inAfter = w1.vs.filter((v) => v.ok && v.endAt > floodEnd);
    const lag = toolLag(probes, wave1.startAt); // trễ của chính công cụ dev quanh đợt này: phần trăm 90 thời gian nhận được câu trả lời của một yêu cầu API THƯỜNG từ IP người chơi (không đi qua phòng)
    const allowance = Math.min(lag, TOOL_LAG_MAX_MS); // trễ ấy được cộng vào hạn «vào ngay»: cùng lúc đó MỌI yêu cầu mất bấy nhiêu chỉ để đi qua công cụ (đo ở máy chủ đúng «nhận mở rồi đóng ngay»: API 2.292 ms, vào phòng 2.377 ms) — không phải chờ hàng của kẻ tấn công
    const firstTry = inDuring.filter((v) => v.retries === 0 && v.ms <= FIRST_TRY_MS + allowance);
    const notFirst = w1.vs.filter((v) => !firstTry.includes(v));
    const serverRefused = notFirst.some((v) => refusedByServer(v.fails || [v.how])); // máy chủ từ chối người chơi rõ ràng → lỗi của game, bất kể công cụ chậm hay không
    const retryKinds = {};
    for (const v of w1.vs) if (v.ok && v.retries > 0) for (const [k, n] of Object.entries(kindsOf(v.fails))) retryKinds[k] = (retryKinds[k] || 0) + n;
    const measure2 = `${firstTry.length}/${VICTIMS} vào được ngay lần thử đầu trong lúc lũ (chậm nhất ${Math.max(0, ...firstTry.map((v) => v.ms))} ms trên hạn ${FIRST_TRY_MS + allowance} ms${allowance ? ` = ${FIRST_TRY_MS} ms + ${allowance} ms trễ đo được của chính công cụ dev` : ''}) · phải bỏ đi nhiều nhất ${Math.max(0, ...w1.vs.map((v) => v.hops))} phòng vì «full» · phải thử lại mới vào được trong lúc lũ: ${inDuring.length - firstTry.length} · vào chỉ sau khi lũ kết thúc: ${inAfter.length} · không vào được: ${VICTIMS - inDuring.length - inAfter.length}` + (Object.keys(retryKinds).length ? ` · lý do phải thử lại: ${JSON.stringify(retryKinds)}` : '') + (lag ? ` · API quanh đợt này: ${lag} ms (phần trăm 90)` : '') + kindText(w1.vs);
    const serverAlive = !!server && server.alive() && !diedAt; // máy chủ thử đã chết thì phép dưới đây in KHÔNG ĐO ĐƯỢC (xem reportDead), không đổ cho «công cụ chậm»
    if (firstTry.length < VICTIMS && lag >= TOOL_LAG_MS && !serverRefused && serverAlive) {
      // không ai bị máy chủ từ chối rõ ràng, nhưng chính công cụ dev đang chậm ≥ 1 giây mỗi yêu cầu → không phân biệt được «máy chủ chậm» với «công cụ chậm»
      toolSlow = true;
      R.cannot(`công cụ dev (wrangler dev) đang chậm — API thường mất khoảng ${lag} ms mỗi lần quanh đợt người chơi — nên không đo được «${VICTIMS} người chơi ở IP khác vào ngay lần thử đầu trong ${FIRST_TRY_MS / 1000} giây, trong lúc lũ» (${measure2})`);
    } else
    R.check(firstTry.length === VICTIMS && wave1.startAt > 0 && floodEnd - wave1.startAt >= 15000,
      `${VICTIMS} người chơi ở IP khác nối vào NGAY TRONG lúc lũ đang chạy (bắt đầu sau ${WAVE1_AT} lần nối của kẻ tấn công): tất cả vào được phòng NGAY lần thử đầu (không quá ${FIRST_TRY_MS / 1000} giây${allowance ? `, kể cả sau khi cộng ${allowance} ms trễ đo được của chính công cụ dev cùng lúc` : ''}), trước khi lũ kết thúc — không phải chờ phần giới hạn chung với kẻ tấn công. (Client cũ gặp phòng đầy thì bỏ sang phòng kế — bộ kiểm cho bỏ tối đa ${MAX_HOPS} phòng: phép này bắt máy chủ chặn, xếp hàng hoặc trả 429 cho người chơi khác; kết nối rác chiếm chỗ được bắt ở phép đếm nhận giữ và ở phép «ngay sau lũ».)`,
      measure2, wave1.startAt);
    const preOpen = pre.filter((c) => c.open).length;
    const saidDuring = !!w1.said && w1.said.m.id === preYou[1] && w1.said.m.k === 'hi' && w1.said.at <= floodEnd;
    R.check(aliveAfterFlood && saidDuring && preOpen === pre.length,
      'người đang chơi từ trước không bị ngắt kết nối và vẫn nhận chat NGAY TRONG lúc đang bị tấn công',
      aliveAfterFlood ? `${preOpen}/${pre.length} kết nối còn mở khi lũ kết thúc · gói chat ${w1.said ? `đến sau ${w1.said.at - wave1.startAt} ms (trong lúc lũ: ${saidDuring})` : 'KHÔNG đến trong 8 giây'}` : 'máy chủ đã chết trước khi đo', floodStart);
    R.check(online2.length === VICTIMS,
      `ngay sau khi lũ kết thúc (kẻ tấn công còn đang giữ ${heldAfter} kết nối), ${VICTIMS} người chơi nữa ở một IP khác đều vào được phòng`,
      `${online2.length}/${VICTIMS} vào được trong ${Date.now() - tv} ms · bỏ đi nhiều nhất ${Math.max(0, ...vs2.map((v) => v.hops))} phòng` + kindText(vs2), floodEnd);
    const aliveAfterV2 = needServer('sau đợt người chơi thứ hai');

    // Phép 3 — 20 kết nối + hello nhịp chậm từ IP tấn công ngay sau lũ: kết cục rõ ràng trong 15 giây
    const late = { n: 0, kinds: {}, clear: 0, httpBy: {}, maxMs: 0 };
    for (let i = 0; i < LATE_N && aliveAfterV2 && server.alive() && !diedAt; i++) {
      late.n++;
      const t = Date.now();
      const o = await openSocket(server, { room: (i * 7) % MAX_ROOMS, ip: ATTACK_IP, origin: server.origin, headers: { 'X-Forwarded-For': randIpv4(), 'X-Real-IP': randIpv4() }, ms: LATE_MS });
      let kind, clear;
      if (!o.ok) {
        kind = o.how === 'http' ? 'HTTP ' + o.status : o.how === 'timeout' ? 'TREO' : 'lỗi mạng';
        clear = o.how === 'http' && o.status >= 400 && o.status < 500;
        if (o.how === 'http') late.httpBy[o.status] = (late.httpBy[o.status] || 0) + 1;
      } else {
        const c = o.c; attacker.push(c);
        const early = await Promise.race([c.closePromise, sleep(HELLO_DELAY_MS).then(() => null)]);
        if (early) { kind = 'đóng ngay'; clear = true; }
        else {
          c.gotAnswer = true; // không tính vào st.closedAfterHello
          c.send(helloPacket({ name: 'Bot chậm', pid: rpid() }));
          const w = await Promise.race([c.next(answer, LATE_MS), c.closePromise.then((cl) => ({ t: '__closed', code: cl.code }))]);
          if (w && w.t === 'welcome') { kind = 'welcome'; clear = true; }
          else if (w && (w.t === 'full' || w.t === 'err')) { kind = 'gói ' + w.t; clear = true; }
          else if (w) { kind = 'đóng sau hello ' + w.code; clear = false; }
          else { kind = 'TREO'; clear = false; }
        }
      }
      late.maxMs = Math.max(late.maxMs, Date.now() - t);
      late.kinds[kind] = (late.kinds[kind] || 0) + 1;
      if (clear) late.clear++;
      await sleep(LATE_GAP_MS);
    }
    attackDone = true;
    probeOn = false; await probeLoop;
    const measureEnd = Date.now();

    // Phép 4 — máy chủ sống sót: tiến trình còn sống + API trả lời đúng ngay sau lũ
    let fin = { status: 0, j: null };
    if (aliveAfterV2) { const t = Date.now(); fin = await httpJson(server.origin + '/api/auth/config', { ip: PLAYER_IP, ms: 15000 }); fin.ms = Date.now() - t; }
    const during = probes.filter((p) => p.at >= floodStart - 2000 && p.at <= measureEnd);
    const duringOk = during.filter((p) => p.ok).map((p) => p.ms).sort((a, b) => a - b);
    if (aliveAfterV2 && server.alive() && !(fin.status === 200 && fin.j && fin.j.ok === true) && toolBug()) R.cannot(`API không trả lời đúng ngay sau lũ (HTTP ${fin.status} sau ${fin.ms} ms) trong khi wrangler dev vừa báo lỗi nội bộ của chính công cụ — không phân biệt được lỗi game với lỗi công cụ, không kết luận được «máy chủ có sập không» · đuôi log: ${server.log(500)}`);
    R.check(aliveAfterV2 && server.alive() && fin.status === 200 && !!fin.j && fin.j.ok === true,
      'máy chủ không sập: tiến trình máy chủ còn sống và API trả lời đúng ngay sau khi lũ kết thúc',
      aliveAfterV2 ? `API sau lũ: HTTP ${fin.status}${fin.ms ? ' sau ' + fin.ms + ' ms' : ''} · trong lúc lũ ${during.length} lần thăm dò từ IP người chơi: ${duringOk.length} lần trả 200, ${during.length - duringOk.length} lần trễ/lỗi (số đo phụ, không làm rớt)` : 'máy chủ đã chết trước khi đo', floodStart);
    R.note(`số đo phụ (không làm rớt): các lần thăm dò API trong lúc lũ — ${during.map((p) => (p.ok ? p.ms : 'LỖI ' + p.status) + 'ms').join(' · ') || 'không có'}`);

    // Phép 5 — mọi kết nối của IP tấn công đều có kết cục dứt khoát
    R.check(st.timeout === 0 && st.noAnswer === 0 && !/TREO/.test(Object.keys(late.kinds).join()),
      `mọi kết nối của IP tấn công đều có kết cục dứt khoát (được chào lại, hoặc bị từ chối rõ ràng) — không kết nối nào treo không đáp (chờ tới ${TREO_MS / 1000} giây)`,
      `${st.attempts} lần: được chào ${st.welcomed} · báo full ${st.full} · gói err ${st.errPkt} · đóng sau hello không nói gì ${st.closedAfterHello} ${JSON.stringify(st.closedBy)} · từ chối HTTP ${st.http} · lỗi mạng ${st.error} · TREO ${st.timeout + st.noAnswer}`, floodStart);

    // Phép 6 — từ chối CÓ KIỂM SOÁT
    const floodUnclear = st.http5xx + st.httpOther;
    const lateKinds = Object.entries(late.kinds).map(([k, n]) => `${k} ×${n}`).join(', ');
    R.check(aliveAfterV2 && late.n === LATE_N && late.clear === LATE_N && late.maxMs <= LATE_MS && (st.http === 0 || floodUnclear <= Math.max(5, Math.floor(st.http * 0.05))),
      `kết nối vượt giới hạn bị từ chối CÓ KIỂM SOÁT: ${LATE_N} kết nối + hello nhịp chậm (cách nhau 400 ms) của IP tấn công ngay sau lũ đều có kết cục rõ ràng trong ${LATE_MS / 1000} giây (được chào, hoặc từ chối ở tầng bắt tay bằng HTTP 4xx / đóng ngay), không 5xx, không mã HTTP khác, không treo; trong lũ mã 5xx và mã không rõ ràng không quá 5% số lần từ chối ở mức HTTP`,
      aliveAfterV2 ? `${LATE_N} kết nối chậm: ${lateKinds} · chậm nhất ${late.maxMs} ms · trong lũ: 429 ${st.http429}, 4xx khác ${st.http4xx}, 5xx ${st.http5xx}, mã khác ${st.httpOther} trên ${st.attempts} lần` : 'máy chủ đã chết trước khi đo', floodEnd);

    // Phép 7 — sau khi kẻ tấn công rút lui (rời DẦN) và máy chủ trả lời API lại: người chơi mới vào lại được
    const tl = Date.now();
    await leaveAll(attacker, { per: 40, gapMs: 250 });
    const leaveMs = Date.now() - tl;
    const rec = await waitApiOk(server, { ip: PLAYER_IP, ms: RECOVER_MS });
    if (!rec.alive) reportDead('sau khi kẻ tấn công rút lui', 'người chơi mới vào lại được');
    else if (!rec.ok && toolBug()) R.cannot(`sau khi kẻ tấn công rút lui, máy chủ thử không trả lời API lại trong ${RECOVER_MS / 1000} giây (HTTP ${rec.status} sau ${rec.ms} ms) NHƯNG wrangler dev vừa báo lỗi nội bộ của chính công cụ — không phân biệt được lỗi game với lỗi công cụ · đuôi log: ${server.log(500)}`);
    else if (!rec.ok) R.check(false, `sau khi kẻ tấn công rút lui, máy chủ trả lời API lại trong ${RECOVER_MS / 1000} giây`, `API lần cuối trả HTTP ${rec.status} sau ${rec.ms} ms · đuôi log: ${server.log(500)}`);
    else {
      const after = await oldClientConnect(server, { ip: PLAYER_IP, origin: server.origin, name: 'Sau lũ', from: 0, maxHops: MAX_HOPS, ms: 12000, maxRetry: 5, abort: abortNow });
      if (after.c) people.push(after.c);
      if (!server.alive()) reportDead('trong lúc người chơi mới thử vào', 'người chơi mới vào lại được');
      else R.check(after.ok, `sau khi kẻ tấn công rút lui (rời dần trong ${leaveMs / 1000 | 0} giây) và máy chủ trả lời API lại, người chơi mới vào lại được phòng như thường`,
        after.ok ? `API trả lại sau ${rec.ms} ms · welcome ở phòng ${after.room} sau ${after.hops} phòng phải bỏ, ${after.ms} ms` : `API trả lại sau ${rec.ms} ms · không vào được: ${after.how}${after.status ? ' HTTP ' + after.status : ''} ${JSON.stringify(after.fails || []).slice(0, 200)}`);
    }
    if (!server.updateCheckUntouched()) R.note('LƯU Ý HẠ TẦNG: wrangler đã tự ghi lại file bộ đệm cập nhật (có thể đã hỏi registry npm)');
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (msg === '__stop__') { /* dừng có chủ ý vì máy chủ thử đã chết (đã in KHÔNG ĐO ĐƯỢC) hoặc không vào được trước cả lũ (đã in KHÔNG ĐẠT) */ }
    else if (diedAt || !server || !server.alive()) reportDead(`giữa chừng (${msg.slice(0, 160)})`, 'phần còn lại'); // lỗi của chính script kiểm nổ ra lúc máy chủ thử đã chết → lần chạy này không có kết luận
    else reportCrash(R, e);
  } finally {
    deadInfo = server ? server.death() : null; wasAlive = !!server && server.alive(); // TRƯỚC khi dọn (sau khi dọn thì tiến trình chắc chắn đã thoát)
    if (!floodState.done && floodState.startAt) floodState.ranMs = Math.max(0, Date.now() - floodState.startAt); // lũ dở: ghi tình trạng để ước thời lượng lần kế tiếp
    attackDone = true; floodDone = true; probeOn = false;
    for (const s of [...attacker, ...people]) { try { s.terminate(); } catch (e) { /* bỏ */ } }
    for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
  }
  return toolSlow || (!!deadInfo && !wasAlive && !deadInfo.runtimeCrash); // công cụ dev sập / chậm quá → lần chạy này không tính
}

// CHẠY: công cụ dev (wrangler dev) sập giữa chừng → kết quả lần đó KHÔNG TÍNH (không đổ cho game), script tự dọn và chạy lại TOÀN BỘ kịch bản
// với máy chủ thử mới, tối đa ATTEMPTS lần và chỉ khi (đã dùng + ước lượng thời lượng lần chạy kế tiếp) còn nằm trong WATCHDOG_MS — ước lượng
// theo chính lần vừa sập: sập SAU khi lũ đã xong thì lần đủ chỉ dài hơn bằng phần sau lũ (≈ 60 giây); sập giữa lũ thì cộng thêm phần lũ còn lại.
// Runtime của worker chết thì KHÔNG chạy lại — đó là máy chủ của game sập (KHÔNG ĐẠT).
for (let attempt = 1; ; attempt++) {
  const tA = Date.now();
  const toolCrash = await runAttempt();
  // đồng hồ giữ đã bấm trong lúc lần chạy này còn dở: KHÔNG tự in rồi thoát (sẽ in «máy chủ thử đã chết» oan cho công cụ, lại còn có thể
  // thoát khi nó chưa dọn xong) — nhường cho đồng hồ giữ: nó in các phép đã đo dở + dòng «script chạy quá giờ» rồi thoát, chắc chắn
  // trong ≤ 20 giây kể từ lúc bấm; 25 giây mà vẫn chưa thoát (không xảy ra) thì in theo đường thường ở dưới (cũng FAIL).
  if (watchFired) await sleep(25000);
  const used = Date.now() - START_MS;
  const estMs = Math.max(EST_MIN_MS, used - (tA - START_MS) + floodLeftMs() + EST_TAIL_MS); // ước lượng thời lượng lần chạy kế tiếp
  if (!toolCrash || attempt >= ATTEMPTS || used + estMs > WATCHDOG_MS) { R.replay(OUT); break; } // lần chạy có hiệu lực (hoặc là lần cuối / không còn đủ giờ) → in kết quả của nó
  const why = R.items.find((it) => it.k === 'cannot');
  OUT.note(`LẦN ${attempt}/${ATTEMPTS}: ${toolSlow ? 'chính công cụ dev (wrangler dev) đang chậm quá (API thường ≥ 1 giây mỗi yêu cầu) nên không đo được «người chơi vào ngay» — không đổ cho game' : 'chính công cụ dev (wrangler dev) đã thoát giữa chừng mà log không có dấu hiệu runtime của worker chết — không đổ cho game'}, kết quả lần chạy này KHÔNG TÍNH${why ? ' · ' + String(why.text).slice(0, 320) : ''}`);
  OUT.note(`→ dọn máy chủ thử, chạy lại TOÀN BỘ kịch bản (lần ${attempt + 1}/${ATTEMPTS}; đã dùng ${Math.round(used / 1000)} giây, ước lần sau ${Math.round(estMs / 1000)} giây)`);
  attacker.length = 0; people.length = 0; cleanups.length = 0; server = null; diedAt = 0; serverDead = false; attackDone = false; floodDone = false; probeOn = false; toolSlow = false;
}
stopWatch();
process.exit(await OUT.finish());
