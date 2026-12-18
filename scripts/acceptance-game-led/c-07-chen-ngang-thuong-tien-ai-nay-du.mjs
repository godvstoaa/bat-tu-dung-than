// ============================================================================
//  c-07 — Chạy đồng thời NGẮN NGỌN (không qua trọng tài): tiền ai nấy đủ — người bán không mất tiền
//         bán, không ai được trả hai lần, tổng tiền không đổi.   [KẾT QUẢ BẮT BUỘC 5 · chốt hồi quy]
//
//  Nhóm kịch bản đua này KHÔNG tái hiện được lỗi trên mã chưa sửa (đã đo: 0 lệch / 720 vòng) — vì mỗi
//  lệnh kinh tế của Durable Object chỉ chờ storage nên chạy nguyên tử. Script giữ làm CHỐT HỒI QUY:
//  bản sửa sổ kinh tế (khoá / transaction / xếp hàng) không được làm tiền hao hụt ở các tình huống này.
//
//  Qua WebSocket thật tới máy chủ THẬT của cây đang kiểm (cổng riêng ≥ 5190, thư mục tạm riêng — _c-lib.mjs):
//   S1. Người bán đang có một lệnh chạy (xem ví / bán cho Thương hội / mua của Thương hội) thì người mua
//       gửi lệnh mua tin ký gửi của người bán — hai lệnh bắn gần như cùng lúc (lệch 0…±2 ms), 60 vòng.
//       Sau mỗi vòng: ví người bán = trước + hiệu ứng lệnh của chính họ + tiền bán trừ phí; ví người mua = trước − giá.
//   S2. Hai người mua cùng lúc mua nốt ĐÚNG 1 đơn vị còn lại của một tin (20 vòng): đúng một người nhận hàng,
//       người bán chỉ nhận tiền một lần, người thua không mất xu.
//   S3. 10 lệnh chuyển tiền khác khoá của một tài khoản bay đồng thời: ví cộng đúng tổng, 10 biên nhận.
//   S4. Cùng MỘT khoá chuyển tiền gửi 10 lần đồng thời: chỉ áp một lần (9 lần dup), ví cộng đúng một lần.
//   S5. Hai người cùng lúc kích hoạt quét khi thầy có 2 lượt xem đến hạn giải ngân: thầy nhận đúng 2 × 8.000 xu.
//  Chạy: cd <cây đang kiểm> && node <cây chính>/scripts/acceptance-game-led/c-07-chen-ngang-thuong-tien-ai-nay-du.mjs
// ============================================================================
import { makeReporter, armWatchdog, startRealServer, startMockLlm, importTree, loginAccount, joinAccount, D, H, tag36, sleep, reportCrash } from './_c-lib.mjs';

const ROOM = 23;
const PRICE = 400, NET = 288; // 5… 1 gạo ký gửi 4 đồng: trừ phí ký gửi 3% (12) + phí kho 1 đồng (100) → người bán nhận 288 xu (như test-econ-accounts.mjs:55)
const ROUNDS_S1 = 60, ROUNDS_S2 = 20, GAP = 85; // ≤ 12 gói/s mỗi socket (máy chủ đóng socket gửi > 20 gói/s)

const R = makeReporter('c-07 · chạy đồng thời thường: tiền ai nấy đủ (chốt hồi quy)');
const cleanups = [];
const clients = [];
const stopWatch = armWatchdog(5 * 60 * 1000, async () => {
  for (const c of clients) { try { c.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
}, R);
let server = null, mock = null;
let qSeq = 1000;
const lastSent = new Map();
/** gửi lệnh kinh tế không sớm hơn `at` và cách gói trước trên cùng socket ≥ GAP ms; trả promise phản hồi */
const sendAt = (c, op, a, at, dt = 0, ms = 15000) => new Promise(async (res) => {
  const wait = Math.max((at || 0) - Date.now(), (lastSent.get(c) || 0) + GAP - Date.now());
  if (wait > 0) await sleep(wait);
  lastSent.set(c, Date.now());
  const id = ++qSeq;
  c.send({ t: 'ec', op, a: { ...(a || {}), _dt: dt }, q: id });
  res(await c.next((m) => m.t === 'ec_res' && m.q === id, ms));
});
const ec = (c, op, a = {}, dt = 0) => sendAt(c, op, a, 0, dt);
const purse = async (c) => { const r = await ec(c, 'me'); if (!r || !r.ok) throw new Error('đọc ví lỗi: ' + JSON.stringify(r).slice(0, 160)); return r.purse; };

try {
  const DV = await importTree('src/game/divination.js');
  mock = await startMockLlm(); cleanups.push(() => mock.stop());
  server = await startRealServer({ mock }); cleanups.push(() => server.stop());
  R.note(`máy chủ thật của cây đang kiểm: cổng ${server.port} (dựng ${server.bootMs} ms) · trọng tài giả cổng ${mock.port}`);
  const tag = tag36();
  const mk = async (n, ipn) => { const acc = await loginAccount(server, { email: `${n}.${tag}@example.test`, name: n + ' ' + tag.slice(-4).toUpperCase(), ip: `203.0.113.${ipn}` }); const j = await joinAccount(server, acc, ROOM, n); clients.push(j.c); return { n, acc, c: j.c, u: j.welcome.u }; };
  const fund = async (a, xu = 400000) => { const r = await ec(a.c, 'deposit', { xu, k: 'd' + tag + a.n }); if (!r.ok) throw new Error('nạp ví thử lỗi: ' + JSON.stringify(r).slice(0, 160)); };

  // ================= S1: người bán có lệnh đang chạy ∥ người mua mua =================
  const S = await mk('s', 41), B1 = await mk('b1', 42), B2 = await mk('b2', 43), T = await mk('t', 44);
  await fund(S); await fund(B1); await fund(B2); await fund(T);
  const rice = await ec(S.c, 'th_buy', { id: 'gao', n: 200, k: 'g' + tag });
  if (!rice.ok) throw new Error('mua gạo thử lỗi: ' + JSON.stringify(rice).slice(0, 160));
  const ops = ['me', 'th_sell', 'th_buy'];
  let bad1 = 0, invalid1 = 0; const bad1Detail = [];
  for (let i = 0; i < ROUNDS_S1; i++) {
    const op = ops[i % ops.length];
    const post = await ec(S.c, 'mk_post', { i: 0, n: 1, price: PRICE });
    if (!post.ok) { invalid1++; bad1Detail.push(`vòng ${i}: ký gửi lỗi ${JSON.stringify(post).slice(0, 80)}`); continue; }
    const before = await purse(S.c), bBefore = await purse(B1.c);
    const off = [0, 1, -1, 2, -2][i % 5];
    const so = op === 'th_sell' ? { i: 0, n: 1, k: 's' + tag + i } : op === 'th_buy' ? { id: 'gao', n: 1, k: 't' + tag + i } : {};
    const at = Date.now() + 30;
    const [sRes, bRes] = await Promise.all([sendAt(S.c, op, so, at + Math.max(0, off)), sendAt(B1.c, 'mk_buy', { id: post.id, n: 1, k: 'b' + tag + i }, at + Math.max(0, -off))]);
    const after = await purse(S.c), bAfter = await purse(B1.c);
    if (!sRes || !sRes.ok || !bRes || !bRes.ok || bRes.hold) { invalid1++; bad1Detail.push(`vòng ${i}: lệnh lỗi ${JSON.stringify([sRes, bRes]).slice(0, 140)}`); continue; }
    const sOwn = op === 'th_sell' ? sRes.got : op === 'th_buy' ? -sRes.paid : 0;
    if (after !== before + sOwn + NET || bAfter !== bBefore - PRICE) { bad1++; if (bad1Detail.length < 5) bad1Detail.push(`vòng ${i} (${op}, lệch ${off} ms): người bán ${before}→${after} (đúng ra ${before + sOwn + NET}), người mua ${bBefore}→${bAfter}`); }
  }
  R.check(bad1 === 0 && invalid1 === 0,
    `S1 · ${ROUNDS_S1} vòng «lệnh của người bán ∥ lệnh mua của người mua» (xem ví / bán Thương hội / mua Thương hội): người bán đủ cả tiền lệnh của mình lẫn ${NET} xu tiền bán trừ phí, người mua trừ đúng ${PRICE} xu`,
    `${ROUNDS_S1 - bad1 - invalid1} vòng khớp từng xu · ${bad1} vòng lệch · ${invalid1} vòng không đo được` + (bad1Detail.length ? ` · ${bad1Detail.slice(0, 3).join(' ; ')}` : ''));

  // ================= S2: hai người mua cùng lúc mua nốt 1 đơn vị =================
  let bad2 = 0, both = 0, none = 0; const bad2Detail = [];
  for (let i = 0; i < ROUNDS_S2; i++) {
    const post = await ec(S.c, 'mk_post', { i: 0, n: 1, price: PRICE });
    if (!post.ok) { bad2++; bad2Detail.push(`vòng ${i}: ký gửi lỗi`); continue; }
    const s0 = await purse(S.c), x0 = await purse(B1.c), y0 = await purse(B2.c);
    const at = Date.now() + 30, off = [0, 1, -1][i % 3];
    const [r1, r2] = await Promise.all([sendAt(B1.c, 'mk_buy', { id: post.id, n: 1, k: 'x' + tag + i }, at + Math.max(0, off)), sendAt(B2.c, 'mk_buy', { id: post.id, n: 1, k: 'y' + tag + i }, at + Math.max(0, -off))]);
    const s1 = await purse(S.c), x1 = await purse(B1.c), y1 = await purse(B2.c);
    const nOk = [r1, r2].filter((r) => r && r.ok).length;
    if (nOk === 2) both++; if (nOk === 0) none++;
    const paid = (r1 && r1.ok ? PRICE : 0) + (r2 && r2.ok ? PRICE : 0);
    const winner = r1 && r1.ok ? B1 : r2 && r2.ok ? B2 : null;
    const gotItem = winner ? (await ec(winner.c, 'me')).inv.some((st) => st.id === 'gao') : true;
    if (nOk !== 1 || s1 !== s0 + NET * nOk || x1 !== x0 - (r1 && r1.ok ? PRICE : 0) || y1 !== y0 - (r2 && r2.ok ? PRICE : 0) || !gotItem) {
      bad2++; if (bad2Detail.length < 5) bad2Detail.push(`vòng ${i}: ${nOk} người mua thành công, người bán ${s0}→${s1}, người mua ${x0}→${x1} / ${y0}→${y1}`);
    }
    void paid;
  }
  R.check(bad2 === 0 && both === 0 && none === 0,
    `S2 · ${ROUNDS_S2} vòng «hai người mua cùng lúc mua nốt đúng 1 đơn vị»: mỗi vòng đúng MỘT người nhận hàng, người bán nhận đúng ${NET} xu MỘT lần, người thua không mất xu`,
    `${ROUNDS_S2 - bad2} vòng khớp · ${both} vòng cả hai mua được · ${none} vòng không ai mua được` + (bad2Detail.length ? ` · ${bad2Detail.slice(0, 3).join(' ; ')}` : ''));

  // ================= S3: 10 lệnh chuyển tiền khác khoá bay đồng thời =================
  const t0 = await purse(T.c);
  const keys = Array.from({ length: 10 }, (_, i) => 'p' + tag + i);
  const txs = await Promise.all(keys.map((k) => sendAt(T.c, 'transfer', { u: T.u, k, dir: 'deposit', xu: 1000 }, 0)));
  await sleep(1100); // để ráo cửa sổ 1 giây của bộ đếm 20 gói/s mỗi socket
  const t1 = await purse(T.c);
  const applied = txs.filter((r) => r && r.ok && r.receipt && r.receipt.outcome === 'applied' && !r.dup).length;
  const receiptsDistinct = new Set(txs.filter((r) => r && r.receipt).map((r) => `${r.receipt.k}:${r.receipt.purseAfter}`)).size;
  R.check(applied === 10 && t1 === t0 + 10000 && receiptsDistinct === 10,
    'S3 · 10 lệnh chuyển tiền KHÁC khoá của một tài khoản bay đồng thời: 10 biên nhận «applied» riêng, ví cộng đúng 10 × 1.000 xu',
    `${applied}/10 áp dụng · ví ${t0} → ${t1} · ${receiptsDistinct} biên nhận phân biệt`);

  // ================= S4: cùng một khoá gửi 10 lần đồng thời =================
  const t2 = await purse(T.c);
  const kk = 'z' + tag;
  const dups = await Promise.all(Array.from({ length: 10 }, () => sendAt(T.c, 'transfer', { u: T.u, k: kk, dir: 'deposit', xu: 2500 }, 0)));
  await sleep(1100);
  const t3 = await purse(T.c);
  const nApplied = dups.filter((r) => r && r.ok && !r.dup).length, nDup = dups.filter((r) => r && r.ok && r.dup).length;
  const sameReceipt = new Set(dups.filter((r) => r && r.receipt).map((r) => JSON.stringify([r.receipt.v, r.receipt.u, r.receipt.k, r.receipt.dir, r.receipt.xu, r.receipt.outcome, r.receipt.purseAfter, r.receipt.at]))).size;
  R.check(nApplied === 1 && nDup === 9 && t3 === t2 + 2500 && sameReceipt === 1,
    'S4 · cùng MỘT khoá chuyển tiền gửi 10 lần đồng thời: áp dụng đúng MỘT lần (9 lần dup trả lại đúng biên nhận đó), ví cộng đúng 2.500 xu',
    `${nApplied} áp dụng · ${nDup} dup · ${sameReceipt} biên nhận phân biệt · ví ${t2} → ${t3}`);

  // ================= S5: hai người cùng lúc kích hoạt quét khi thầy có 2 lượt xem đến hạn =================
  const B5 = 15 * D;
  const WX = { 金: 'Kim', 木: 'Mộc', 火: 'Hỏa' };
  const essays = DV.EXAM.map((e) => `Lá số có tứ trụ ${e.pillars}. Nhật chủ ${e.dm}, ${e.strong}. ${e.note} Vì thế Dụng thần là ${WX[e.yong]}, lấy hành ấy làm trọng để cân bằng ngũ hành. Xét tương sinh tương khắc trong cục, Hỷ thần đi kèm giúp sức, còn Kỵ thần cần tránh khi chọn hướng nhà và màu áo. Đại vận mười năm tới thuận cho việc học nghề hợp hành ${WX[e.yong]} trong thành: nên tìm tiệm thuộc cung cùng hành để làm công, giữ sức, tích Phúc Khí đều đặn.`);
  const text = 'Nhật chủ Mậu Thổ thân vượng, Thổ dày được Hỏa sinh nên khí quá thịnh. Dụng thần là Kim để tiết tú, Hỷ thần Thủy giúp lưu thông. Đại vận hiện tại thuận cho nghề hành Kim trong thành: thợ rèn, thu ngân Tiền Trang, kim hoàn ở cung Càn. Nên tránh nghề hành Hỏa nhiều khói lửa, giữ giấc ngủ, làm việc thiện để tích Âm Đức. Màu áo hợp là trắng và xám bạc; hướng nhà nên quay về Tây.';
  const text2 = 'Lá số Mậu Thổ đứng giữa tứ trụ, Thổ đắc lệnh mà gặp nhiều Hỏa, khí thịnh cần có Kim tiết tú. Vì vậy Dụng thần chọn Kim, đem hành Kim làm trung tâm mọi lời khuyên. Hỷ thần là Thủy, giúp lưu thông khí trong cục; Kỵ thần là Hỏa thêm, khiến Thổ càng khô cằn. Đại vận đi vào phương Tây Bắc, nhiều cơ hội cho nghề liên quan tới kim loại và tài chính: làm việc ở tiệm kim hoàn, giữ sổ sách cho thương hiệu, hay học nghề chế tác. Nên mặc trang phục màu trắng, xám bạc, điểm trang bằng kim khí nhỏ; hướng nhà lợi là Tây và Tây Bắc. Trong ngày nên dành giờ chiều tối để tính toán, sắp đặt công việc; kiêng cãi vã lúc mặt trời ngửa cao.'; // lời luận thứ hai phải khác hẳn (cùng thầy gửi hai bài na ná bị lớp 0 bắt cờ COPY)
  const PROFILE = { dm: 'Mậu Thổ', strong: 'thân vượng', yong: { primary: '金' }, pillars: ['Giáp Tý', 'Bính Dần', 'Mậu Ngọ', 'Canh Thân'] };
  const M = await mk('m', 45), C1 = await mk('c1', 46), C2 = await mk('c2', 47), X = await mk('x', 48), Y = await mk('y', 49);
  for (const a of [M, C1, C2]) await fund(a);
  await mock.mode('pass');
  const exam = await ec(M.c, 'dv_exam', { texts: essays }, B5);
  const reg = await ec(M.c, 'dv_register', { fee: 100, k: 'r' + tag }, B5);
  if (!exam.ok || !exam.pass || !reg.ok) throw new Error('chuẩn bị thầy lỗi (sát hạch/ký quỹ): ' + JSON.stringify([exam, reg]).slice(0, 200));
  const k1 = await ec(C1.c, 'dv_book', { to: M.u, q: 'Nghề gì hợp?', consent: true, profile: PROFILE, k: 'b1' + tag }, B5);
  const k2 = await ec(C2.c, 'dv_book', { to: M.u, q: 'Hướng nhà?', consent: true, profile: PROFILE, k: 'b2' + tag }, B5);
  if (!k1.ok || !k2.ok) throw new Error('đặt quẻ lỗi: ' + JSON.stringify([k1, k2]).slice(0, 200));
  const d1 = await ec(M.c, 'dv_deliver', { id: k1.id, text }, B5), d2 = await ec(M.c, 'dv_deliver', { id: k2.id, text: text2 }, B5);
  if (!(d1.l0 && d1.l0.pass) || !(d2.l0 && d2.l0.pass)) throw new Error('giao lời luận không qua kiểm tất định (hai bài na ná bị bắt COPY?): ' + JSON.stringify([d1, d2]).slice(0, 240));
  const m0 = await purse(M.c), c0 = await purse(C1.c), c2b = await purse(C2.c);
  for (let round = 0; round < 4; round++) {
    const at = Date.now() + 30;
    await Promise.all([sendAt(X.c, 'me', {}, at, B5 + 25 * H), sendAt(Y.c, 'me', {}, at, B5 + 25 * H)]);
  }
  const m1 = await purse(M.c), c1a = await purse(C1.c), c2a = await purse(C2.c);
  R.check(m1 === m0 + 16000 && c1a === c0 && c2a === c2b,
    'S5 · hai người cùng lúc kích hoạt quét, thầy có 2 lượt xem đã được đánh giá và đủ 24 giờ: thầy nhận đúng 2 × 8.000 xu (không đôi, không thiếu), hai khách không bị trừ/thêm gì',
    `thầy ${m0} → ${m1} (đúng ra +16.000) · khách ${c0} → ${c1a} và ${c2b} → ${c2a}`);
} catch (e) {
  if (String(e && e.message) !== '__stop__') reportCrash(R, e);
} finally {
  for (const c of clients) { try { c.terminate(); } catch (e) { /* bỏ */ } }
  for (const t of cleanups.reverse()) { try { await t(); } catch (e) { /* bỏ */ } }
  stopWatch();
  process.exit(await R.finish());
}
