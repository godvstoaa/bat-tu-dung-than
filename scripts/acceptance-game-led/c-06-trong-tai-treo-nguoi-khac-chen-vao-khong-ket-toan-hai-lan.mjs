// ============================================================================
//  c-06 — Trọng tài LLM rất chậm / treo trong lúc thầy giao lời luận sát hạn 24 giờ, và lệnh của
//         NGƯỜI KHÁC chen chạy ngay giữa lúc đó: lượt xem chỉ được kết toán MỘT lần.
//         Không hoàn tiền cho khách mà vẫn trả cho thầy; không trả hai lần; tổng tiền không đổi do
//         tranh chấp.                                                  [KẾT QUẢ BẮT BUỘC 5]
//
//  Cách làm (qua WebSocket thật tới máy chủ THẬT của cây đang kiểm — cổng riêng, thư mục tạm riêng;
//  chỉ trọng tài LLM là mock điều khiển được — _c-lib.mjs):
//   · Thầy M (tài khoản ≥ 14 ngày, đã ký quỹ, giá 100 đồng/quẻ) · khách C · người thứ ba X.
//   · C đặt quẻ → 10.000 xu vào két (hạn 24 giờ).
//   · M gửi lời luận lúc hạn còn 20 giây (mã dev `_dt` — Economy DO nhận tua giờ ở máy dev).
//     Trọng tài được giữ: (A) KHÔNG BAO GIỜ trả lời — worker tự từ bỏ sau 20 giây; (B) trả lời rất chậm.
//   · Ngay khi trọng tài nhận được lượt chấm (mock báo về), X gửi một lệnh thường («me») ở mốc
//     «đã quá hạn 20 giây» → lệnh của X quét lượt xem quá hạn. Chỉ sau đó trọng tài mới được thả.
//     (Không chờ lệnh của X chạy xong mới thả: bản sửa hợp lệ có thể xếp hàng lệnh của X phía sau —
//     nhưng lệnh của X phải CÓ KẾT QUẢ trong SWEEP_MAX_MS, không được treo mãi: phép đo riêng ở mỗi ca.
//     Thời gian X chờ đợi là SỐ ĐO PHỤ in ra để người đọc biết bản sửa có xếp hàng người khác hay không.)
//   · Tiếp như người chơi thật: khách đánh giá, rồi tua qua 24 giờ giữ tiền và đọc số dư cả ba bên.
//  Kết cục đúng chỉ có thể là MỘT trong hai: (1) quá hạn → khách được hoàn đủ 10.000 xu, thầy không
//  được trả gì; (2) lời luận được nhận → thầy được trả 8.000 xu (100 đồng − 20% thuế bậc Sơ cấp), khách
//  không được hoàn (không hài lòng + trọng tài chuẩn: thầy 5.600 xu, khách hoàn 3.000 xu).
//  Chạy: cd <cây đang kiểm> && node <cây chính>/scripts/acceptance-game-led/c-06-trong-tai-treo-nguoi-khac-chen-vao-khong-ket-toan-hai-lan.mjs
// ============================================================================
import { makeReporter, armWatchdog, startRealServer, startMockLlm, importTree, loginAccount, joinAccount, D, H, tag36, sleep, reportCrash } from './_c-lib.mjs';

const B = 15 * D; // mốc gốc: tài khoản đã 15 ngày tuổi (đủ 14 ngày hành nghề thầy)
const FEE = 10000; // 100 đồng/quẻ
const PAY = Math.round(FEE * (1 - 0.2)); // 8.000 xu: thầy bậc Sơ cấp nhận đủ trừ thuế 20%
const SPLIT_M = Math.round(FEE * 0.7 * (1 - 0.2)), SPLIT_C = Math.round(FEE * 0.3); // khách không hài lòng + trọng tài chuẩn: 5.600 / 3.000
const ROOM = 22;
// lệnh của người THỨ BA gửi đúng lúc trọng tài treo phải có kết quả trong bấy nhiêu: hạn chờ trọng tài của chính worker là 20 giây
// (worker tự từ bỏ sau 20 giây) + 10 giây dự phòng. Chờ lâu hơn = treo (không đo được ranh giới «treo mãi» bằng cách nào khác).
const SWEEP_MAX_MS = 30000;

const R = makeReporter('c-06 · trọng tài treo/chậm + lệnh người khác chen vào: lượt xem chỉ kết toán một lần');
const cleanups = [];
const stopWatch = armWatchdog(5 * 60 * 1000, async () => { for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } } }, R);
let server = null, mock = null;
const clients = [];
let qSeq = 1000;
/** gửi lệnh kinh tế (kèm _dt) — trả promise phản hồi; KHÔNG tự chờ */
const fire = (c, op, a = {}, dt = B, ms = 60000) => { const id = ++qSeq; c.send({ t: 'ec', op, a: { ...a, _dt: dt }, q: id }); return c.next((m) => m.t === 'ec_res' && m.q === id, ms); };
const purseOf = async (c, dt) => { const r = await fire(c, 'me', {}, dt); if (!r || !r.ok) throw new Error('đọc ví (me) lỗi: ' + JSON.stringify(r).slice(0, 160)); return r.purse; };

try {
  const DV = await importTree('src/game/divination.js');
  mock = await startMockLlm(); cleanups.push(() => mock.stop());
  server = await startRealServer({ mock }); cleanups.push(() => server.stop());
  R.note(`máy chủ thật của cây đang kiểm: cổng ${server.port} (dựng ${server.bootMs} ms) · trọng tài giả cổng ${mock.port}`);

  const tag = tag36();
  const mk = async (n, ip) => { const acc = await loginAccount(server, { email: `${n}.${tag}@example.test`, name: n + ' ' + tag.slice(-4).toUpperCase(), ip }); const j = await joinAccount(server, acc, ROOM, n); clients.push(j.c); return { acc, n, c: j.c, u: j.welcome.u }; };
  const M = await mk('m', '203.0.113.31'), X = await mk('x', '203.0.113.34'), C1 = await mk('c1', '203.0.113.32'), C2 = await mk('c2', '203.0.113.33');
  for (const a of [M, C1, C2]) { const r = await fire(a.c, 'deposit', { xu: 400000, k: 'd' + tag + a.n }); if (!r.ok) throw new Error('nạp ví thử lỗi: ' + JSON.stringify(r).slice(0, 160)); }
  const WX = { 金: 'Kim', 木: 'Mộc', 火: 'Hỏa' };
  const essays = DV.EXAM.map((e) => `Lá số có tứ trụ ${e.pillars}. Nhật chủ ${e.dm}, ${e.strong}. ${e.note} Vì thế Dụng thần là ${WX[e.yong]}, lấy hành ấy làm trọng để cân bằng ngũ hành. Xét tương sinh tương khắc trong cục, Hỷ thần đi kèm giúp sức, còn Kỵ thần cần tránh khi chọn hướng nhà và màu áo. Đại vận mười năm tới thuận cho việc học nghề hợp hành ${WX[e.yong]} trong thành: nên tìm tiệm thuộc cung cùng hành để làm công, giữ sức, tích Phúc Khí đều đặn.`);
  const exam = await fire(M.c, 'dv_exam', { texts: essays });
  const reg = await fire(M.c, 'dv_register', { fee: 100, k: 'r' + tag });
  if (!exam.ok || !exam.pass || !reg.ok) throw new Error('chuẩn bị thầy mệnh lý lỗi: ' + JSON.stringify([exam, reg]).slice(0, 300));
  R.note(`thầy M hành nghề giá 100 đồng/quẻ (bậc ${reg.rank}), đã ký quỹ · ví M ${reg.purse}`);

  const text = 'Nhật chủ Mậu Thổ thân vượng, Thổ dày được Hỏa sinh nên khí quá thịnh. Dụng thần là Kim để tiết tú, Hỷ thần Thủy giúp lưu thông. Đại vận hiện tại thuận cho nghề hành Kim trong thành: thợ rèn, thu ngân Tiền Trang, kim hoàn ở cung Càn. Nên tránh nghề hành Hỏa nhiều khói lửa, giữ giấc ngủ, làm việc thiện để tích Âm Đức. Màu áo hợp là trắng và xám bạc; hướng nhà nên quay về Tây.';
  // lời luận thứ hai phải khác hẳn (cùng một thầy gửi hai bài na ná sẽ bị lớp 0 bắt cờ COPY → không gọi trọng tài)
  const text2 = 'Lá số Mậu Thổ đứng giữa tứ trụ, Thổ đắc lệnh mà gặp nhiều Hỏa, khí thịnh cần có Kim tiết tú. Vì vậy Dụng thần chọn Kim, đem hành Kim làm trung tâm mọi lời khuyên. Hỷ thần là Thủy, giúp lưu thông khí trong cục; Kỵ thần là Hỏa thêm, khiến Thổ càng khô cằn. Đại vận đi vào phương Tây Bắc, nhiều cơ hội cho nghề liên quan tới kim loại và tài chính: làm việc ở tiệm kim hoàn, giữ sổ sách cho thương hiệu, hay học nghề chế tác. Nên mặc trang phục màu trắng, xám bạc, điểm trang bằng kim khí nhỏ; hướng nhà lợi là Tây và Tây Bắc. Trong ngày nên dành giờ chiều tối để tính toán, sắp đặt công việc; kiêng cãi vã lúc mặt trời ngửa cao.';
  const PROFILE = { dm: 'Mậu Thổ', strong: 'thân vượng', yong: { primary: '金' }, pillars: ['Giáp Tý', 'Bính Dần', 'Mậu Ngọ', 'Canh Thân'] };
  const l0a = DV.layer0(text, PROFILE, []), l0b = DV.layer0(text2, PROFILE, [l0a.sig]);
  if (!l0a.pass || !l0b.pass) throw new Error('văn bản thử không qua kiểm tất định của chính cây đang kiểm: ' + JSON.stringify([l0a.flags, l0b.flags]));
  const DUE = B + 24 * H; // hạn 24 giờ của lượt xem đặt ở mốc B

  /** một ca đua: trả số dư cuối của thầy và khách + lời máy chủ báo cho khách */
  async function race(label, C, mode, happy, judgeSeen, essay) {
    await mock.mode(mode);
    const mBefore = await purseOf(M.c, B);
    const bk = await fire(C.c, 'dv_book', { to: M.u, q: 'Con nên chọn nghề gì?', consent: true, profile: PROFILE, k: 'b' + tag + C.n });
    if (!bk.ok) throw new Error(label + ': đặt quẻ lỗi ' + JSON.stringify(bk).slice(0, 160));
    const cBefore = await purseOf(C.c, B);
    const t0 = Date.now();
    const deliverP = fire(M.c, 'dv_deliver', { id: bk.id, text: essay }, DUE - 20000); // hạn còn 20 giây — không chờ
    let seen = false;
    for (let i = 0; i < 200 && !seen; i++) { seen = (await mock.state()).judgeCalls >= judgeSeen; if (!seen) await sleep(50); }
    const judgeMs = Date.now() - t0;
    const sweepAt = Date.now();
    const sweepP = fire(X.c, 'me', {}, DUE + 20000); // lệnh của NGƯỜI KHÁC, mốc đã quá hạn 20 giây
    const sweepDuring = await Promise.race([sweepP.then((r) => !!(r && r.ok)), sleep(4000).then(() => false)]);
    if (mode === 'hold') await mock.release(); // trọng tài «rất chậm»: giờ mới trả lời
    const dRes = await deliverP;
    const deliverMs = Date.now() - t0;
    const sweepRes = await sweepP; // phải CÓ kết quả (không treo mãi) — fire() trả null sau 60 giây
    const sweepMs = Date.now() - sweepAt;
    const rate = await fire(C.c, 'dv_rate', { id: bk.id, happy }, DUE + 20000);
    const FIN = DUE + 25 * H;
    const [mF, cF, xF, view] = await Promise.all([fire(M.c, 'me', {}, FIN), fire(C.c, 'me', {}, FIN), fire(X.c, 'me', {}, FIN), fire(C.c, 'dv_mine', {}, FIN)]);
    const row = (view.asC || []).find((b) => b.id === bk.id) || {};
    return { bk, mBefore, cBefore, seen, judgeMs, sweepDuring, sweepMs, sweepOk: !!(sweepRes && sweepRes.ok), sweepRes, dRes, deliverMs, rate, paid: mF.purse - mBefore, refunded: cF.purse - cBefore, x: xF.purse, status: row.status, verdict: row.verdict || '' };
  }
  const waitText = (r) => `lệnh của người thứ ba («me») gửi lúc trọng tài đang treo ${r.sweepOk ? 'có kết quả sau ' + r.sweepMs + ' ms' : 'KHÔNG có kết quả trong 60 giây' + (r.sweepRes ? ' (' + JSON.stringify(r.sweepRes).slice(0, 80) + ')' : '')}`;
  // lệnh của người khác không được treo mãi khi trọng tài treo (bản sửa có xếp hàng lệnh thì người khác phải chờ — vẫn đạt nếu trong hạn)
  const sweepCheck = (label, r) => R.check(r.sweepOk && r.sweepMs <= SWEEP_MAX_MS,
    `CA ${label}: lệnh của NGƯỜI THỨ BA gửi đúng lúc trọng tài treo có kết quả trong ${SWEEP_MAX_MS / 1000} giây — không treo (xếp hàng chờ trong hạn thì được)`,
    `${waitText(r)}${r.sweepMs > 4000 ? ' (bản sửa xếp hàng lệnh của người khác phía sau trọng tài)' : ' (chạy ngay, không phải chờ)'}`);

  const fmt = (r) => `khách ${r.refunded >= 0 ? '+' : ''}${r.refunded} xu · thầy ${r.paid >= 0 ? '+' : ''}${r.paid} xu`;
  // Cặp tiền KHÔNG THỂ đúng trong mọi cách sửa (kể cả cách xếp hàng toàn bộ lệnh): khách được hoàn ĐỦ 10.000
  // (hoặc hơn phần 30%) mà thầy vẫn nhận tiền; hoặc một bên nhận quá mức. Riêng cặp (khách +3.000, thầy +5.600)
  // là kết cục ĐÚNG khi khách không hài lòng — không bị tính là «hoàn mà vẫn trả».
  const badPair = (r) => r.refunded > FEE || r.paid > PAY || (r.refunded > 0 && r.paid > 0 && !(r.refunded === SPLIT_C && r.paid === SPLIT_M));

  // ---------- Ca A: trọng tài TREO (không bao giờ trả lời), khách hài lòng ----------
  const A = await race('ca A', C1, 'hang', true, 1, text);
  R.note(`ca A (trọng tài treo): máy chủ gọi trọng tài sau ${A.judgeMs} ms · lệnh của người khác ${A.sweepDuring ? 'chạy XONG ngay trong lúc trọng tài treo' : 'phải chờ'} · lệnh giao bài của thầy trả lời sau ${A.deliverMs} ms: ${JSON.stringify(A.dRes).slice(0, 140)}`);
  const aOk = (A.refunded === FEE && A.paid === 0) || (A.refunded === 0 && A.paid === PAY);
  R.check(aOk && A.x === 0,
    'trọng tài TREO + lệnh người khác chen vào lúc sắp hết hạn: lượt xem chỉ kết toán MỘT lần (hoặc khách được hoàn đủ và thầy không được trả, hoặc thầy được trả 8.000 xu và khách không được hoàn)',
    `${fmt(A)}${A.x ? ' · người thứ ba ' + (A.x >= 0 ? '+' : '') + A.x : ''} · máy chủ báo khách: ${A.status} «${A.verdict}»`);
  sweepCheck('A', A);
  R.check(!badPair(A), 'CA A: không «hoàn tiền cho khách mà vẫn trả cho thầy» (khách hoàn đủ 10.000 thì thầy phải +0)', fmt(A));
  R.check(A.paid <= PAY && A.refunded <= FEE, 'CA A: không trả hai lần (thầy ≤ +8.000, khách ≤ +10.000)', fmt(A));
  const aVerdictOk = (/giải ngân|thầy nhận/i.test(A.verdict) ? A.paid > 0 : true) && (/hoàn/i.test(A.verdict) ? A.refunded > 0 : true);
  R.check(aVerdictOk, 'CA A: lời máy chủ báo cho khách khớp với tiền đã thực sự chạy', `«${A.verdict}» ↔ ${fmt(A)}`);

  // ---------- Ca B: trọng tài RẤT CHẬM (trả lời sau khi lệnh người khác đã chạy), khách KHÔNG hài lòng ----------
  const Bs = await race('ca B', C2, 'hold', false, 2, text2);
  R.note(`ca B (trọng tài rất chậm): lệnh của người khác ${Bs.sweepDuring ? 'chạy XONG trước khi trọng tài trả lời' : 'phải chờ trọng tài'} · lệnh giao bài trả lời sau ${Bs.deliverMs} ms: ${JSON.stringify(Bs.dRes).slice(0, 140)}`);
  const bOk = (Bs.refunded === FEE && Bs.paid === 0) || (Bs.refunded === SPLIT_C && Bs.paid === SPLIT_M);
  R.check(bOk && Bs.x === 0,
    'trọng tài RẤT CHẬM + lệnh người khác chen vào, khách không hài lòng: lượt xem chỉ kết toán MỘT lần (hoặc khách được hoàn đủ và thầy không được trả, hoặc thầy 5.600 xu + khách hoàn 3.000 xu)',
    `${fmt(Bs)}${Bs.x ? ' · người thứ ba ' + (Bs.x >= 0 ? '+' : '') + Bs.x : ''} · máy chủ báo khách: ${Bs.status} «${Bs.verdict}»`);
  sweepCheck('B', Bs);
  R.check(!badPair(Bs), 'CA B: không «hoàn tiền cho khách mà vẫn trả cho thầy» (khách hoàn đủ 10.000 thì thầy phải +0; khách +3.000 kèm thầy +5.600 là kết cục đúng)', fmt(Bs));
  R.check(Bs.paid <= PAY && Bs.refunded <= FEE, 'CA B: không trả hai lần', fmt(Bs));
  const bVerdictOk = (/giải ngân|thầy nhận/i.test(Bs.verdict) ? Bs.paid > 0 : true) && (/hoàn/i.test(Bs.verdict) ? Bs.refunded > 0 : true);
  R.check(bVerdictOk, 'CA B: lời máy chủ báo cho khách khớp với tiền đã thực sự chạy', `«${Bs.verdict}» ↔ ${fmt(Bs)}`);

  // ---------- quét lại + đánh giá lại: số dư phải đứng yên ----------
  const snap = async () => Promise.all([M, C1, C2, X].map((a) => purseOf(a.c, DUE + 26 * H)));
  const s1 = await snap();
  for (let i = 0; i < 3; i++) {
    await fire(X.c, 'me', {}, DUE + 27 * H + i * H);
    await fire(C1.c, 'dv_rate', { id: A.bk.id, happy: true }, DUE + 27 * H + i * H);
    await fire(C2.c, 'dv_rate', { id: Bs.bk.id, happy: false }, DUE + 27 * H + i * H);
  }
  const s2 = await Promise.all([M, C1, C2, X].map((a) => purseOf(a.c, DUE + 30 * H)));
  R.check(s1.every((v, i) => v === s2[i]),
    'quét lại 3 lần và gửi lại đánh giá 3 lần: số dư bốn tài khoản không đổi (không trả thêm lần hai)',
    `trước ${s1.join(' / ')} · sau ${s2.join(' / ')} xu`);
} catch (e) {
  if (String(e && e.message) !== '__stop__') reportCrash(R, e);
} finally {
  for (const c of clients) { try { c.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
  stopWatch();
  process.exit(await R.finish());
}
