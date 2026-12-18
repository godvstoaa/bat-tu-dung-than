// ============================================================================
//  DỰNG TIẾP SAU KHI MỞ MÀN (tốc độ vào game — đợt 2, 26/11;
//  docs/designs/MAN-CHO-VA-TOC-DO-VAO-GAME-2026-11-25.md mục «Đợt 2»).
//  Trước đây mọi phần xa của cảnh (tường Ngoại Thành, ~17.000 nhà phố, đồ phố ven vành…) phải dựng XONG rồi
//  mới mở màn — desktop chờ thêm ~4 s, điện thoại mô phỏng ~25 s. Giờ phần GẦN chỗ xuất hiện dựng trước màn;
//  phần xa xếp vào đây và dựng tiếp sau khi mở màn, mỗi khung chỉ một khối ≤ ngân sách.
//  · yieldSlice(): hàm dựng gọi ở giữa vòng lặp — khối còn ngân sách thì đi tiếp, hết thì chờ tới khung sau.
//    TRƯỚC khi mở màn đi tiếp luôn → cùng một đoạn mã, chạy liền như cũ.
//  · afterReveal(name, run): xếp việc; chỉ bắt đầu sau stagedReveal(). Tắt (loadstage=off) thì chạy liền.
//  · stagedTick(ms): gọi mỗi khung (render3d.frame). · stagedFlush(): chạy hết việc ngay, không chờ khung
//    (trước khi dịch chuyển / khi người chơi tiến gần vùng chưa dựng — va chạm phải đủ trước khi chạm tới).
//  · Công tắc (tham số URL): mặc định BẬT trên máy tính (đã đo: p95 khung 10 s sau màn không tệ hơn nền), TẮT trên máy cảm ứng —
//    trên điện thoại mô phỏng 10 s sau màn chưa đo được là không tệ hơn nền (rất ồn: p50 233 → 300 / 500 → 583 ms) vì việc
//    «dựng tiếp» có những phần không cắt nhỏ được (nạp + giải mã GLB nhà, hâm nóng, cổng thành) nên vẫn thành những cú
//    100–500 ms đúng lúc vừa vào game. `?loadstage=on` bật thử trên điện thoại (chờ −13…−23 %), `?loadstage=off` tắt,
//    `?loadstage=early` = bật + máy tính cũng mở màn sớm (KHÔNG đạt — chỉ để đo A/B).
//  Không phụ thuộc DOM / THREE: test Node chạy thẳng (scripts/test-game-load-stage.mjs).
// ============================================================================
const Q_ = typeof location !== 'undefined' ? location.search : '';
const early = /\bloadstage=early\b/.test(Q_); // máy tính CŨNG mở màn sớm như điện thoại — đo 26/11: cú chặn 29 s, mặc định tắt
const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const on = early || /\bloadstage=on\b/.test(Q_) || (!touch && !/\bloadstage=off\b/.test(Q_));
const jobs = [];          // việc chờ: { name, run }
const errors = [];        // nhật ký lỗi các việc dựng sau màn (không còn nuốt lỗi âm thầm)
let cur = null;           // { name, p } việc đang chạy
let revealed = false;     // đã mở màn → việc trong hàng mới được bắt đầu
let deadline = Infinity;  // hết hạn của khối hiện tại (performance.now())
const waiters = [];       // resolve của những hàm dựng đang chờ khối kế
let flushing = false;     // stagedFlush(): không chờ khung nữa tới hết việc

export const STAGED = { get on() { return on; }, get early() { return early; } };

function recordError(name, e) {
  errors.push({ name, message: String(e?.message || e) });
  console.warn('[staged] việc dựng sau màn lỗi:', name, e);
}

/** Điểm nhường ở giữa vòng lặp của hàm dựng: `await yieldSlice()`. */
export function yieldSlice() {
  if (performance.now() < deadline) return Promise.resolve();
  return new Promise((r) => waiters.push(r));
}
/** Mở màn: từ đây việc trong hàng mới được bắt đầu (gọi một lần ở main.js lúc màn chờ mờ đi). */
export function stagedReveal() { revealed = true; }
/** Xếp việc dựng tiếp sau khi mở màn; trả lời hứa xong khi việc chạy xong (KHÔNG bao giờ từ chối — việc lỗi chỉ bỏ phần đó,
 *  báo qua console.warn và ghi vào stagedErrors(), hàng vẫn chạy tiếp). Tắt (loadstage=off) → chạy liền. */
export function afterReveal(name, run) {
  if (!on) return Promise.resolve().then(run).catch((e) => recordError(name, e));
  return new Promise((res) => { jobs.push({ name, run: () => Promise.resolve().then(run).catch((e) => recordError(name, e)).then(res, res) }); });
}
function startNext(budgetMs) {
  if (cur || !jobs.length) return;
  const job = jobs.shift();
  deadline = flushing ? Infinity : performance.now() + budgetMs;
  cur = { name: job.name };
  let p;
  try { p = job.run(); } catch (e) { p = Promise.resolve(); recordError(job.name, e); }
  cur.p = Promise.resolve(p).then(() => { cur = null; if (!jobs.length) flushing = false; });
}
/** Mỗi khung: mở khối mới ≤ budgetMs (bắt đầu việc kế tiếp nếu đang rảnh). Trước khi mở màn không làm gì. */
export function stagedTick(budgetMs = 8) {
  if (!revealed && !flushing) return;
  startNext(budgetMs);
  if (!cur) return;
  if (waiters.length) { deadline = flushing ? Infinity : performance.now() + budgetMs; for (const r of waiters.splice(0)) r(); }
  // ghi lúc khối vừa rồi KHÉP lại (sau khi phần đồng bộ của việc chạy xong và dừng ở điểm nhường kế) — bên gọi lấy đó đo thời gian rảnh thật
  sliceOpen = performance.now();
  Promise.resolve().then(() => { sliceMs = performance.now() - sliceOpen; sliceOpen = 0; lastEnd = performance.now(); });
}
let sliceOpen = 0, sliceMs = 0, lastEnd = 0; // sliceOpen > 0 = một khối vừa được mở và chưa khép; sliceMs = độ dài khối vừa rồi
export const stagedLastEnd = () => lastEnd;  // performance.now() lúc khối gần nhất khép lại (0 = chưa có)
export const stagedSliceMs = () => sliceMs;  // để đo / gỡ lỗi: khối vừa rồi dài bao nhiêu ms
/** Chạy hết việc đang chờ NGAY (không chờ khung): gọi trước khi dịch chuyển tới nơi xa. Trả lời hứa xong khi hàng rỗng. */
export function stagedFlush() {
  flushing = true; deadline = Infinity;
  for (const r of waiters.splice(0)) r();
  if (!cur && !jobs.length) { flushing = false; return Promise.resolve(); }
  startNext(0);
  return cur.p.then(() => (jobs.length || cur ? stagedFlush() : undefined));
}
export const stagedPending = () => jobs.length + (cur ? 1 : 0);
export const stagedCurrent = () => cur?.name || null;
export const stagedRevealed = () => revealed;
export const stagedErrors = () => errors.slice();
// tay cầm đo (scripts/loading-frames.mjs · loading-shot.mjs): hàng còn mấy việc, việc đang chạy là gì, danh sách lỗi (phải rỗng)
if (typeof window !== 'undefined') window.__staged = { pending: stagedPending, current: stagedCurrent, revealed: stagedRevealed, errors: stagedErrors, flush: () => { stagedFlush(); } };
