// ============================================================================
//  c-08 — Tình huống BÌNH THƯỜNG (không chạy đồng thời): thù lao và chỉ phí đúng như trước khi sửa;
//         lệnh chuyển tiền giữ nguyên tính chống trùng.      [KẾT QUẢ BẮT BUỘC 5 (cuối) · KẾT QUẢ BẮT BUỘC 6 · chốt hồi quy]
//
//  Qua WebSocket thật tới máy chủ THẬT của cây đang kiểm (cổng riêng ≥ 5190, thư mục tạm riêng; chỉ
//  trọng tài LLM là mock — _c-lib.mjs). Mọi con số mong đợi lấy từ LUẬT CHƠI HIỆN CÓ và các test hiện
//  có của repo (scripts/test-econ-accounts.mjs:55, :84-96; scripts/test-game-transfer-server.mjs;
//  src/game/market.js: phí ký gửi 3% + phí kho 1 đồng/chồng/ngày; src/game/divination.js §14.4: thuế
//  20% bậc Sơ cấp, ma trận 4 ô, quá hạn hoàn khách −5 uy tín):
//   · Chuyển tiền: gửi lại cùng khoá → dup, trả đúng biên nhận cũ, ví không đổi; cùng khoá mà đổi
//     chiều/số tiền → transfer_mismatch; danh tính sai → transfer_identity.
//   · Chợ ký gửi: người mua trả đủ giá; người bán nhận giá − 3% − 1 đồng phí kho ngày đầu.
//   · Thầy mệnh lý 100 đồng/quẻ: khách hài lòng + trọng tài chuẩn → sau 24 giờ giữ tiền thầy nhận 8.000 xu;
//     trọng tài TREO (không trả lời) ở tình huống thường → thầy vẫn nhận 8.000 xu như trước;
//     khách không hài lòng + trọng tài chuẩn → thầy 5.600 xu, khách được hoàn 3.000 xu;
//     thầy quá hạn 24 giờ không luận → khách được hoàn đủ 10.000 xu, thầy mất 5 uy tín.
//  Chạy: cd <cây đang kiểm> && node <cây chính>/scripts/acceptance-game-led/c-08-binh-thuong-thu-lao-chi-phi-nhu-cu-chuyen-tien-chong-trung.mjs
// ============================================================================
import { makeReporter, armWatchdog, startRealServer, startMockLlm, importTree, loginAccount, joinAccount, D, H, tag36, sleep, reportCrash } from './_c-lib.mjs';

const ROOM = 24;
const FEE = 10000, PAY = 8000, SPLIT_M = 5600, SPLIT_C = 3000;

const R = makeReporter('c-08 · tình huống bình thường: thù lao, chỉ phí như cũ; chuyển tiền chống trùng');
const cleanups = [];
const clients = [];
const stopWatch = armWatchdog(4 * 60 * 1000, async () => {
  for (const c of clients) { try { c.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
}, R);
let server = null, mock = null;
let qSeq = 1000;
const fire = (c, op, a = {}, dt = 0, ms = 60000) => { const id = ++qSeq; c.send({ t: 'ec', op, a: { ...a, _dt: dt }, q: id }); return c.next((m) => m.t === 'ec_res' && m.q === id, ms); };
const purseOf = async (c, dt = 0) => { const r = await fire(c, 'me', {}, dt); if (!r || !r.ok) throw new Error('đọc ví (me) lỗi: ' + JSON.stringify(r).slice(0, 160)); return r.purse; };

try {
  const DV = await importTree('src/game/divination.js');
  mock = await startMockLlm(); cleanups.push(() => mock.stop());
  server = await startRealServer({ mock }); cleanups.push(() => server.stop());
  R.note(`máy chủ thật của cây đang kiểm: cổng ${server.port} (dựng ${server.bootMs} ms) · trọng tài giả cổng ${mock.port}`);
  const tag = tag36();
  const mk = async (n, ipn) => { const acc = await loginAccount(server, { email: `${n}.${tag}@example.test`, name: n + ' ' + tag.slice(-4).toUpperCase(), ip: `203.0.113.${ipn}` }); const j = await joinAccount(server, acc, ROOM, n); clients.push(j.c); return { n, acc, c: j.c, u: j.welcome.u }; };
  const fund = async (a, xu = 400000) => { const r = await fire(a.c, 'deposit', { xu, k: 'd' + tag + a.n }); if (!r.ok) throw new Error('nạp ví thử lỗi: ' + JSON.stringify(r).slice(0, 160)); };

  // ================= Chuyển tiền: chống trùng như hiện có =================
  const T = await mk('t', 61);
  const k1 = 'dep' + tag, k2 = 'wd' + tag;
  const t1 = await fire(T.c, 'transfer', { u: T.u, k: k1, dir: 'deposit', xu: 100000 });
  const t2 = await fire(T.c, 'transfer', { u: T.u, k: k1, dir: 'deposit', xu: 100000 });
  const rec = (r) => r && r.receipt && JSON.stringify([r.receipt.v, r.receipt.u, r.receipt.k, r.receipt.dir, r.receipt.xu, r.receipt.outcome, r.receipt.purseAfter, r.receipt.at]);
  R.check(t1.ok === true && !t1.dup && t1.purse === 100000 && rec(t1) === JSON.stringify([1, T.u, k1, 'deposit', 100000, 'applied', 100000, t1.receipt.at]),
    'chuyển tiền lần đầu (op transfer, gửi 1.000 đồng): áp dụng, biên nhận {v:1, u, k, dir, xu, outcome:"applied", purseAfter:100.000, at}', JSON.stringify(t1).slice(0, 170));
  R.check(t2.ok === true && t2.dup === true && rec(t2) === rec(t1) && (await purseOf(T.c)) === 100000,
    'gửi lại CÙNG khoá: trả dup cùng ĐÚNG biên nhận cũ, ví không cộng thêm', `dup ${t2.dup} · biên nhận ${rec(t2) === rec(t1) ? 'trùng khít' : 'KHÁC'} · ví ${await purseOf(T.c)}`);
  const t3 = await fire(T.c, 'transfer', { u: T.u, k: k1, dir: 'withdraw', xu: 100000 });
  const t4 = await fire(T.c, 'transfer', { u: T.u, k: k1, dir: 'deposit', xu: 200000 });
  const t5 = await fire(T.c, 'transfer', { u: '000000000000', k: 'ide' + tag, dir: 'deposit', xu: 100 });
  const pT = await purseOf(T.c);
  R.check(t3.ok === false && t3.err === 'transfer_mismatch' && t4.ok === false && t4.err === 'transfer_mismatch' && pT === 100000,
    'cùng khoá nhưng đổi chiều rút / đổi số tiền: transfer_mismatch, ví nguyên', `đổi chiều → ${t3.err} · đổi số tiền → ${t4.err} · ví ${pT}`);
  R.check(t5.ok === false && t5.err === 'transfer_identity' && (await purseOf(T.c)) === 100000,
    'gói chuyển tiền khai danh tính người khác (a.u sai): transfer_identity, không ghi sổ', `${t5.err} · ví ${await purseOf(T.c)}`);
  const w1 = await fire(T.c, 'transfer', { u: T.u, k: k2, dir: 'withdraw', xu: 40000 });
  const w2 = await fire(T.c, 'transfer', { u: T.u, k: k2, dir: 'withdraw', xu: 40000 });
  R.check(w1.ok === true && w1.receipt.outcome === 'applied' && w1.receipt.purseAfter === 60000 && w2.ok === true && w2.dup === true && rec(w2) === rec(w1) && (await purseOf(T.c)) === 60000,
    'rút 400 đồng rồi gửi lại cùng khoá: lần hai là dup cùng biên nhận, ví đúng 60.000 xu', `lần 1 purseAfter ${w1.receipt && w1.receipt.purseAfter} · lần 2 dup ${w2.dup} · ví ${await purseOf(T.c)}`);
  const l1 = await fire(T.c, 'deposit', { xu: 500, k: 'leg' + tag });
  const l2 = await fire(T.c, 'deposit', { xu: 500, k: 'leg' + tag });
  R.check(l1.ok === true && l1.dup === false && l1.purse === 60500 && l1.fx && l1.fx.op === 'deposit' && l1.fx.xu === 500 && l1.fx.k === 'leg' + tag && l1.fx.purse === 60500 && l2.ok === true && l2.dup === true && l2.purse === 60500 && (await purseOf(T.c)) === 60500,
    'lệnh deposit kiểu client cũ: lần đầu áp (purse, fx{op, xu, k, purse}), gửi lại cùng khoá → dup, ví vẫn 60.500 xu', `lần 1 dup ${l1.dup} · lần 2 dup ${l2.dup} · ví ${await purseOf(T.c)}`);

  // ================= Chợ ký gửi: chỉ phí như cũ =================
  const A = await mk('a', 62), B = await mk('b', 63);
  await fund(A); await fund(B);
  const board = await fire(A.c, 'th_board');
  const thPrice = (board.sell || []).find((x) => x.id === 'gao').price;
  const tb = await fire(A.c, 'th_buy', { id: 'gao', n: 10, k: 'tg' + tag });
  const post = await fire(A.c, 'mk_post', { i: 0, n: 5, price: 400 });
  const bBefore = await purseOf(B.c), aBefore = await purseOf(A.c);
  const buy = await fire(B.c, 'mk_buy', { id: post.id, n: 5, k: 'mb' + tag });
  const bMe = await fire(B.c, 'me'), aAfter = await purseOf(A.c), bAfter = bMe.purse;
  const board2 = await fire(A.c, 'mk_board');
  R.check(tb.ok && post.ok && buy.ok === true && buy.hold === false && bAfter === bBefore - 2000 && aAfter === aBefore + (2000 - 60 - 100),
    'chợ ký gửi: bán 5 gạo giá 4 đồng → người mua trả đủ 2.000 xu, người bán nhận 2.000 − 60 (phí 3%) − 100 (phí kho 1 đồng) = 1.840 xu',
    `người mua ${bBefore} → ${bAfter} · người bán ${aBefore} → ${aAfter} (đúng ra ${aBefore + 1840}) · gạo mua giá ${thPrice} xu/cây`);
  R.check((bMe.inv || []).some((st) => st.id === 'gao' && st.n === 5) && !(board2.list || []).some((l) => l.id === post.id),
    'hàng về túi người mua (5 gạo), tin ký gửi biến mất khỏi bảng chợ', `túi người mua: ${JSON.stringify((bMe.inv || []).map((s) => s.id + '×' + s.n))} · tin cũ ${board2.list.some((l) => l.id === post.id) ? 'VẪN còn' : 'đã hết'}`);

  // ================= Thầy mệnh lý: thù lao như cũ =================
  const B3 = 15 * D, B4 = 18 * D, B5 = 21 * D, B6 = 24 * D; // mỗi tình huống ở một mốc thời gian riêng để không dính lượt quét của nhau
  const WX = { 金: 'Kim', 木: 'Mộc', 火: 'Hỏa' };
  const essays = DV.EXAM.map((e) => `Lá số có tứ trụ ${e.pillars}. Nhật chủ ${e.dm}, ${e.strong}. ${e.note} Vì thế Dụng thần là ${WX[e.yong]}, lấy hành ấy làm trọng để cân bằng ngũ hành. Xét tương sinh tương khắc trong cục, Hỷ thần đi kèm giúp sức, còn Kỵ thần cần tránh khi chọn hướng nhà và màu áo. Đại vận mười năm tới thuận cho việc học nghề hợp hành ${WX[e.yong]} trong thành: nên tìm tiệm thuộc cung cùng hành để làm công, giữ sức, tích Phúc Khí đều đặn.`);
  const ESSAYS = [
    'Nhật chủ Mậu Thổ thân vượng, Thổ dày được Hỏa sinh nên khí quá thịnh. Dụng thần là Kim để tiết tú, Hỷ thần Thủy giúp lưu thông. Đại vận hiện tại thuận cho nghề hành Kim trong thành: thợ rèn, thu ngân Tiền Trang, kim hoàn ở cung Càn. Nên tránh nghề hành Hỏa nhiều khói lửa, giữ giấc ngủ, làm việc thiện để tích Âm Đức. Màu áo hợp là trắng và xám bạc; hướng nhà nên quay về Tây.',
    'Lá số Mậu Thổ đứng giữa tứ trụ, Thổ đắc lệnh mà gặp nhiều Hỏa, khí thịnh cần có Kim tiết tú. Vì vậy Dụng thần chọn Kim, đem hành Kim làm trung tâm mọi lời khuyên. Hỷ thần là Thủy, giúp lưu thông khí trong cục; Kỵ thần là Hỏa thêm, khiến Thổ càng khô cằn. Đại vận đi vào phương Tây Bắc, nhiều cơ hội cho nghề liên quan tới kim loại và tài chính: làm việc ở tiệm kim hoàn, giữ sổ sách cho thương hiệu, hay học nghề chế tác. Nên mặc trang phục màu trắng, xám bạc, điểm trang bằng kim khí nhỏ; hướng nhà lợi là Tây và Tây Bắc. Trong ngày nên dành giờ chiều tối để tính toán, sắp đặt công việc; kiêng cãi vã lúc mặt trời ngửa cao.',
    'Mậu Thổ làm chủ nhật, sinh giữa mùa Hạ khi Hỏa vượng, thân mạnh mà thiếu lối thoát khí, nên lựa Dụng thần thuộc Kim để hóa bớt sự ôn nhiệt của Thổ. Quẻ này hợp với nghề quản lý tiền bạc, kiểm kê kho tàng, chế tác đồ đồng; đường sự nghiệp nên đi về phía Tây. Màu may mắn là trắng và bạc, nên kiêng màu đỏ rực. Hỷ thần Thủy làm mát cục số, Kỵ thần Hỏa làm tăng sự bức bách. Đại vận tới là khoảng thời gian tích lũy, nên học thêm một thủ nghệ thuộc hành Kim, giữ lời hứa, tránh nổi nóng.',
  ];
  const PROFILE = { dm: 'Mậu Thổ', strong: 'thân vượng', yong: { primary: '金' }, pillars: ['Giáp Tý', 'Bính Dần', 'Mậu Ngọ', 'Canh Thân'] };
  const M = await mk('m', 64);
  await fund(M);
  const exam = await fire(M.c, 'dv_exam', { texts: essays }, B3);
  const reg = await fire(M.c, 'dv_register', { fee: 100, k: 'reg' + tag }, B3);
  if (!exam.ok || !exam.pass || !reg.ok) throw new Error('chuẩn bị thầy lỗi (sát hạch/ký quỹ): ' + JSON.stringify([exam, reg]).slice(0, 200));
  // mỗi lời luận phải tự qua lớp 0 VÀ không bị bắt COPY so với các lời luận trước của cùng thầy (như máy chủ chấm)
  const sigs = [];
  for (const t of ESSAYS) { const l = DV.layer0(t, PROFILE, sigs); if (!l.pass) throw new Error('văn bản thử không qua kiểm tất định của chính cây đang kiểm: ' + JSON.stringify(l.flags)); sigs.push(l.sig); }

  /** một lượt xem trọn vẹn; trả chênh lệch ví thầy/khách + lời báo cho khách */
  async function reading(n, ipn, base, essay, { judge = 'pass', deliver = true, happy = true } = {}) {
    const C = await mk(n, ipn); await fund(C);
    await mock.mode(judge);
    const bk = await fire(C.c, 'dv_book', { to: M.u, q: 'Con nên chọn nghề gì?', consent: true, profile: PROFILE, k: 'bk' + tag + n }, base);
    if (!bk.ok) throw new Error('đặt quẻ lỗi: ' + JSON.stringify(bk).slice(0, 160));
    const m0 = await purseOf(M.c, base), c0 = await purseOf(C.c, base);
    let d = null;
    if (deliver) {
      d = await fire(M.c, 'dv_deliver', { id: bk.id, text: essay }, base + H);
      if (!(d && d.ok && d.l0 && d.l0.pass)) throw new Error('giao lời luận lỗi: ' + JSON.stringify(d).slice(0, 160));
    }
    const rate = await fire(C.c, 'dv_rate', { id: bk.id, happy }, base + 2 * H);
    const midM = await purseOf(M.c, base + 3 * H), mid = await fire(C.c, 'dv_mine', {}, base + 3 * H);
    const midRow = (mid.asC || []).find((b) => b.id === bk.id) || {};
    const endM = await purseOf(M.c, base + 25 * H), endC = await purseOf(C.c, base + 25 * H);
    const view = await fire(C.c, 'dv_mine', {}, base + 25 * H);
    const row = (view.asC || []).find((b) => b.id === bk.id) || {};
    return { C, bk, d, rate, m0, c0, paidEarly: midM - m0, midStatus: midRow.status, paid: endM - m0, refunded: endC - c0, status: row.status, verdict: row.verdict || '' };
  }

  // F3 · khách hài lòng + trọng tài chuẩn
  const f3 = await reading('c3', 65, B3, ESSAYS[0], { judge: 'pass', happy: true });
  R.check(f3.d.ok && f3.d.l0.pass && f3.d.l1 && f3.d.l1.decision === 'APPROVE_PAYOUT' && f3.rate.ok && f3.midStatus === 'done' && f3.paidEarly === 0,
    'thầy giao bài (qua kiểm tất định, trọng tài chuẩn APPROVE), khách hài lòng: trong 24 giờ giữ tiền lượt xem còn «done», thầy chưa nhận xu nào',
    `l0 ${f3.d.l0.score}/10 · trọng tài ${f3.d.l1.decision} · sau 3 giờ: ${f3.midStatus}, thầy ±${f3.paidEarly}`);
  R.check(f3.paid === PAY && f3.refunded === 0 && f3.status === 'settled' && /giải ngân/i.test(f3.verdict),
    'đủ 24 giờ giữ tiền: thầy nhận đúng 8.000 xu (100 đồng − 20% thuế bậc Sơ cấp), khách không được hoàn — như test hiện có',
    `thầy +${f3.paid} · khách +${f3.refunded} · khách thấy «${f3.status} · ${f3.verdict}»`);

  // F4 · trọng tài TREO (không trả lời tới lúc máy chủ từ bỏ) — tình huống thường, không có ai chen vào
  const st0 = await mock.state();
  const t4a = Date.now();
  const f4 = await reading('c4', 66, B4, ESSAYS[1], { judge: 'hang', happy: true });
  const st1 = await mock.state();
  R.check(st1.judgeCalls === st0.judgeCalls + 1 && f4.d.ok && f4.d.l1 === null && f4.paid === PAY && f4.refunded === 0,
    'trọng tài TREO (máy chủ chờ tới hạn 20 giây rồi bỏ) ở tình huống thường: thầy vẫn nhận đúng 8.000 xu sau 24 giờ, khách không được hoàn — như trước',
    `giao bài trả lời sau ${Math.round((Date.now() - t4a) / 1000)} s (toàn bộ tình huống) · l1 ${JSON.stringify(f4.d.l1)} · thầy +${f4.paid} · khách +${f4.refunded}`);

  // F5 · khách KHÔNG hài lòng + trọng tài chuẩn
  const f5 = await reading('c5', 67, B5, ESSAYS[2], { judge: 'pass', happy: false });
  R.check(f5.d.l1 && f5.d.l1.decision === 'APPROVE_PAYOUT' && f5.paid === SPLIT_M && f5.refunded === SPLIT_C,
    'không hài lòng nhưng trọng tài chuẩn (logic ≥ 7): thầy nhận 70% trừ thuế = 5.600 xu, khách được hoàn 30% = 3.000 xu — như cũ',
    `thầy +${f5.paid} · khách +${f5.refunded} · khách thấy «${f5.verdict}»`);

  // F6 · thầy quá hạn 24 giờ không luận
  const mine0 = await fire(M.c, 'dv_mine', {}, B6);
  const rep0 = mine0.prof ? mine0.prof.rep : null;
  const f6 = await reading('c6', 68, B6, '', { deliver: false });
  R.check(f6.paid === 0 && f6.refunded === FEE && /hoàn/i.test(f6.verdict),
    'thầy quá hạn 24 giờ không luận: khách được hoàn đủ 10.000 xu, thầy không nhận xu nào',
    `thầy +${f6.paid} · khách +${f6.refunded} · khách thấy «${f6.verdict}»`);
  const mine1 = await fire(M.c, 'dv_mine', {}, B6 + 25 * H);
  R.check(rep0 != null && mine1.prof && mine1.prof.rep === rep0 - 5, 'thầy quá hạn bị trừ 5 uy tín — như cũ', `uy tín ${rep0} → ${mine1.prof && mine1.prof.rep}`);
  void B; void sleep;
} catch (e) {
  if (String(e && e.message) !== '__stop__') reportCrash(R, e);
} finally {
  for (const c of clients) { try { c.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
  stopWatch();
  process.exit(await R.finish());
}
