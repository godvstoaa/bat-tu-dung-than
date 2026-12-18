// ============================================================================
//  a-10 — KHÔNG ĐỔI DỮ LIỆU LƯU: bản lưu của người chơi (khoá localStorage «huyenquan:v1») ghi bằng mã
//         CŨ vẫn được đọc ra Y HỆT như mã cũ đã đọc, và bản lưu do mã ĐANG KIỂM ghi ra có đúng cùng hình
//         dạng (không thêm nhánh, không mất nhánh, không đổi kiểu, không đổi giá trị ở nhánh nào).
//
//  Dữ liệu nền — BẢN LƯU MẪU + KẾT QUẢ ĐỌC ghi trên MÃ CHƯA SỬA (scripts/acceptance-game-led/a-10-nen/ban-luu.json):
//    · bản lưu «mới» (vừa bước qua cổng) và bản lưu «có tiến trình» (đi phố Anh Hoa Lý → tiên phủ 290 → về
//      Sơn Môn, lưu sau mỗi chặng) của một khách giả lập sinh 12/5/1994
//    · NGẪU NHIÊN ĐƯỢC GHIM: Math.random của trang được thay bằng một dãy xác định theo hạt giống (mulberry32,
//      hạt giống 20260512) ở MỌI lần mở — kể cả lúc ghi nền. Lúc mở game, mã cũ có rút ngẫu nhiên (vận hạn ngày:
//      huyenhoc.js rollDay — main.js hhDay; bù giờ vắng mặt, ngủ ngoài đường bị móc túi: life.js catchUp —
//      main.js lifeStart) → không ghim thì cùng một bản lưu đọc hai lần ra hai kết quả khác nhau.
//    · với bản lưu «để từ hôm qua» (qua ngày lúc đọc) nền ghi kết quả đọc của 6 dãy ngẫu nhiên — 6 dãy này là
//      DỊCH PHA của nhau đúng 0…5 lần rút: mã đang kiểm mà rút nhiều / ít hơn mã cũ vài lần lúc mở game vẫn
//      đối chiếu được.
//    · nhóm nhánh phụ thuộc thời gian = những nhánh mà chính mã cũ đổi khi đọc lại bản lưu và lưu lại ngay sau đó
//      (sinh lực giảm dần: life.full / wake / hp / last; vị trí cuối; ngày giờ lưu; qua ngày: reset hằng ngày…).
//      TIỀN KHÔNG BAO GIỜ được bỏ khi so: life.xu, life.bank, life.debt, life.earned, life.spent, life.med.debtBase.
//      Nhánh ngẫu nhiên cũng không bỏ: life.hh.good, life.hh.bad, life.ill (id / sev / fast) — riêng những mốc
//      thời gian trong life.ill (at / cureAt / h) là bỏ.
//    CÁC NHÁNH PHỤ THUỘC THỜI GIAN không bị bỏ hết: nền ghi cả KHOẢNG GIÁ TRỊ mã cũ cho ra ở từng nhánh (allowVal —
//      dò 13/12: đọc lại cùng điều kiện ba lần, mã cũ cho ra life.full 79,743…79,745 từ bản lưu 79,966; để từ hôm qua
//      thì life.full = 30, life.wake = 100, mọi mốc ngày = ngày đọc, life.last / lastPos.at / savedAt = giờ đọc).
//      Lúc kiểm, mỗi nhánh ấy phải còn có mặt, cùng kiểu, và giá trị nằm trong khoảng của mã cũ ± 2 % (mốc ngày =
//      ngày đọc; mốc giờ = giờ đọc ± 10 phút) — bản sửa làm hỏng life.full, life.wake, daily.date… thì rớt ở dòng riêng.
//  Khi kiểm, bản lưu mẫu được «đặt lại mốc thời gian» cho trông như vừa ghi cách đây 5 phút (hoặc từ hôm qua)
//  nên phép đọc lặp lại đúng điều kiện lúc ghi nền, bất kể khoảng cách ngày. Kết quả đọc được so sau khi trừ đi
//  đúng độ dời đó và viết chuỗi ngày đích thành một ký hiệu — nhánh mà game giữ nguyên từ bản lưu (vd
//  player.createdAt) trùng ở lần ghi nền và lần kiểm; nhánh game tự tính lại theo giờ hiện hành đã nằm trong nhóm
//  phụ thuộc thời gian.
//  ĐỒNG HỒ TRANG GHIM (cách đo bản 5 — sửa 14/12 sau khi người soát chạy bản 4 lúc 01:19 giờ trang ngày 14/12 trên
//  mã chưa sửa và thấy RỚT, thoát mã 1 — tệp bằng chứng so-do.json của lần đó ghi lệch đúng nhánh life.amduc.que.score;
//  tôi chạy lại 02:48–02:51 ngày 14/12: 24 đạt / 1 không đạt, «life.amduc.que.score: mã cũ 58 → mã đang kiểm 62»).
//  Mã cũ tính lại MỘT SỐ nhánh theo NGÀY ĐỌC: quẻ vận khí ngày của Âm Đức
//  (life.amduc.que.score / label — main.js adEnterDay gọi engine/daily.js dailyGuidance: điểm theo can chi NGÀY hỏi
//  và NĂM phân tích; đo bằng engine của mã cũ cho khách mẫu: 13/12/2026 → 58, 14/12 → 62, 16/12 → 34), vận số ngày
//  life.hh.van (huyenhoc.js vanSo: −8 điểm vào ngày chi xung chi năm sinh, −6 điểm cả năm Thái Tuế) và xác suất quẻ
//  lành / dữ của ngày (rollDay). Bản 4 ghi nền lúc 16:00 ngày 13/12 rồi so mọi lần đọc với kết quả của đúng ngày ấy
//  → sang ngày khác là ĐỎ oan. Từ bản 5: MỌI lần mở game — kể cả lúc ghi nền — chạy với đồng hồ trang (Date,
//  performance.now, timers, requestAnimationFrame) ghim về cùng một mốc 12:00 trưa 12/05/2026 giờ trang (_a-lib.mjs
//  FIXED_CLOCK, newIphonePage fixedClock) rồi CHẠY BÌNH THƯỜNG → lần kiểm luôn lặp lại đúng «ngày đọc» của lúc ghi
//  nền, bất kể ngày giờ chạy phép kiểm; những nhánh theo ngày ấy (quẻ Âm Đức, vận số ngày, quẻ lành / dữ) được so
//  CHÍNH XÁC với kết quả mã cũ đọc ra. «Ngày đọc» / «giờ đọc» của các nhánh phụ thuộc thời gian = ngày / giờ trên
//  đồng hồ trang đã ghim, đọc từ chính trang ngay sau khi vào thế giới (không dùng đồng hồ của máy chạy node).
//  Các phép kiểm trên cây đang kiểm:
//    1. đọc bản lưu mới / có tiến trình (ghi hôm nay): trạng thái trong game sau khi đọc, bỏ đúng nhóm phụ thuộc
//       thời gian, TRÙNG Y HỆT kết quả mã cũ đọc ra (so từng nhánh, kể cả tiền).
//       đọc bản lưu để từ hôm qua: kết quả phải trùng với kết quả mã cũ đọc ra — ở cùng dãy ngẫu nhiên, hoặc ở
//       một trong các dãy dịch pha; không dãy nào trùng → KHÔNG ĐẠT, liệt kê từng nhánh lệch (tiền nêu riêng).
//    2. mã đang kiểm lưu lại ngay sau khi đọc (bản lưu hôm nay, và bản lưu để từ hôm qua): mọi nhánh còn nguyên
//       giá trị ngoài đúng những nhánh mà mã cũ cũng đổi khi đọc / lưu lại (tiền so nghiêm ngặt ở bản lưu hôm nay).
//    3. mã đang kiểm chơi kịch bản đó 2 lần: bản lưu ghi ra không có nhánh nào mà cả 3 lần của mã cũ đều không có;
//       mọi nhánh mà 3 lần của mã cũ đều có thì vẫn có, cùng kiểu; v = 1.
//  Mã CHƯA sửa 13/12 (nền cách đo bản 4 ghi lúc 16:00, kiểm lúc 17:00): ghi nền 14 đạt / 0 không đạt; kiểm 23 đạt / 0 không đạt → XANH.
//  ĐỘT BIẾN với nền bản 4 (bản sao mã gốc cùng commit): «m11 — đọc bản lưu để từ hôm qua thì life.full bị hỏng (19.731 thay vì 30)» → ĐỎ
//  đúng một dòng «nhánh phụ thuộc thời gian bị hỏng — life.full = 19.731 (mã cũ: 30…30)» (21 đạt / 1 không đạt);
//  «m6 — đổi life.xu / life.earned khi đọc bản lưu» → ĐỎ 4 dòng: 3 dòng nêu «… lệch ở life.xu · TRONG ĐÓ TIỀN: life.xu»
//  (ba bản lưu) và 1 dòng hệ quả «không đọc trùng được bản lưu ghi hôm nay nên không kiểm được phép lưu lại ngay sau khi đọc»
//  (15 đạt / 4 không đạt); «m5 — nhét cờ của bản sửa vào bản lưu (state.__mem.evictIdleSec)» → ĐỎ 6 dòng: 5 dòng nêu
//  «lệch ở __mem.evictIdleSec» (ba bản lưu + hai lần chơi kịch bản) và 1 dòng hệ quả như trên (13 đạt / 6 không đạt).
//  (Số liệu của NỀN BẢN 4 — đã thay.)
//  BẢN 5 — 14/12, với nền bản 5 (mã CHƯA sửa, commit ca6db5d): ghi nền 26 đạt / 0 không đạt (265 s); kiểm trên mã cũ 28 đạt / 0 không đạt
//  (148 s, lần 03:03–03:06) → XANH. ĐỘT BIẾN với đúng bản 5 (bản sao mã gốc cùng commit): «m5 — nhét cờ state.__mem.evictIdleSec vào
//  bản lưu» → ĐỎ 6 dòng như mô tả trên (23/6); «m6 — đổi life.xu lúc mở game» → ĐỎ 4 dòng như mô tả trên, «life.xu: mã cũ 30000 →
//  mã đang kiểm 30001» (25/4); «m11 — sàn sinh lực 30 → 0» → ĐỎ đúng một dòng «life.full = 19.743 (mã cũ: 30…30)» (26/1);
//  «m24 — ghi điểm quẻ vận khí ngày của Âm Đức lệch +1 điểm khi bước sang ngày mới (main.js adEnterDay)» → ĐỎ đúng dòng
//  «bản lưu có tiến trình, để từ hôm qua: … lệch ở life.amduc.que.score» (mã cũ 46 → 47; 33/1); «m25 — đổi vận số ngày
//  life.hh.van lên +1 điểm (huyenhoc.js vanSo)» → ĐỎ đúng dòng «… lệch ở life.hh.van» (mã cũ 56 → 57; 33/1) — hai phép sau
//  chứng tỏ các nhánh theo ngày đọc được so CHÍNH XÁC với mã cũ. (Số đo và giờ chạy của vòng cuối với đúng file nộp ghi ở tài liệu Spec.)
//  Ghi nền chỉ chạy trên cây LÀ MỘT COMMIT SẠCH (từ chối cây còn thay đổi chưa commit); khi kiểm đòi commit
//  nền là tổ tiên của (hoặc chính) commit đang kiểm. Ghi lại nền khi cần (CHỈ trên mã chưa sửa):
//    node scripts/acceptance-game-led/a-10-khong-doi-du-lieu-luu.mjs --ghi-nen
//  «HÔM NAY» THEO MÚI GIỜ CỦA TRANG (sửa 14/12 00:2x): ngày đích của bản lưu gieo và «ngày đọc» trong phép kiểm lấy theo
//  Asia/Ho_Chi_Minh (múi giờ của trang giả lập), không theo múi giờ của máy chạy node — máy này ở UTC+8 nên trong khoảng
//  00:00–01:00 theo giờ máy, ngày của máy đã sang hôm sau trong khi game vẫn ở hôm trước: ba phép a-10 lúc 00:13–00:22 báo
//  lệch oan 9–10 nhánh ngày (daily.date, life.hh.day, life.taxDay…) ở các bản chỉ khác mã cũ một nhánh không liên quan.
//  Từ bản 5 đồng hồ trang được ghim nên ngày hỏi không còn phụ thuộc giờ máy; hàm ymd vẫn dùng để viết ngày / giờ của
//  mốc ghim theo múi giờ của trang.
//  Chạy: cd "<cây gói A>" && node scripts/acceptance-game-led/a-10-khong-doi-du-lieu-luu.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCheck, newIphonePage, enterWorld, inWorld, sleep, travel, waitCrumb, crumbs, playerWorld, heavenPlots, plotArrival, ROOT, gitOk, randomSrc, RANDOM_SEED, evidenceDir, FIXED_CLOCK } from './_a-lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)); // thư mục của BỘ KIỂM
const NEN_DIR = path.join(HERE, 'a-10-nen');
const NEN_JSON = path.join(NEN_DIR, 'ban-luu.json');
const RECORD = process.argv.includes('--ghi-nen');
const PHIEN_BAN = 5;          // cách đo; nền ghi bằng cách đo trước không dùng được (bản 1: chưa ghim Math.random; bản 2: kết quả đọc chưa đưa về cùng một khung thời gian → player.createdAt lệch ở mọi lần; bản 3: chưa ghi giá trị mã cũ cho ra ở các nhánh phụ thuộc thời gian; bản 4: chưa ghim đồng hồ trang → quẻ Âm Đức / vận số ngày của chính mã cũ đổi theo ngày chạy phép kiểm)
const KEY = 'huyenquan:v1';
const N_REPLAY = RECORD ? 3 : 2;    // số lần chơi kịch bản
const N_SEEDS = 6;                  // số dãy ngẫu nhiên (dịch pha của nhau) ghi kết quả đọc cho bản lưu «để từ hôm qua»
const DAY = 86400000, FRESH = 5 * 60000;
const PAGE_TZ = 'Asia/Ho_Chi_Minh';   // múi giờ của trang iPhone giả lập (IPHONE.timezoneId trong _a-lib.mjs) — «hôm nay» của game tính theo múi giờ này
/** 'YYYY-MM-DD' của một mốc thời gian theo MÚI GIỜ CỦA TRANG, không theo múi giờ của máy chạy node: máy này ở UTC+8 còn trang ở
 *  UTC+7 — lúc 00:13–00:22 ngày 14/12 (giờ máy) ba phép a-10 với đột biến báo lệch oan ở 9–10 nhánh ngày (daily.date, life.hh.day,
 *  life.taxDay…) vì bản lưu gieo mang ngày 14/12 của máy trong khi game vẫn coi «hôm nay» là 13/12. */
const ymd = (ms) => { const q = new Intl.DateTimeFormat('en-GB', { timeZone: PAGE_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms)); const g = (t) => q.find((x) => x.type === t).value; return `${g('year')}-${g('month')}-${g('day')}`; };
/** MỐC GHIM ĐỒNG HỒ TRANG (ms): 12:00 trưa 12/05/2026 giờ trang (_a-lib.mjs FIXED_CLOCK). Mọi lần mở game — kể cả lúc ghi nền —
 *  đồng hồ của trang chạy từ mốc này rồi chạy bình thường (newIphonePage fixedClock) → lần kiểm lặp lại đúng «ngày đọc» của lúc
 *  ghi nền. Không ghim thì không so được: mã cũ tính quẻ Âm Đức (dailyGuidance), vận số ngày (vanSo), quẻ lành / dữ (rollDay)
 *  theo NGÀY đọc — bản 4 ghi nền ngày 13/12, sang 14/12 chính mã cũ đã «lệch» life.amduc.que.score 58 → 62. */
const T0 = FIXED_CLOCK.getTime();
const GHIM = (() => { const d = new Intl.DateTimeFormat('en-GB', { timeZone: PAGE_TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(FIXED_CLOCK), g = (t) => d.find((x) => x.type === t).value; return `${ymd(T0)} ${g('hour')}:${g('minute')}:${g('second')} giờ trang`; })();
const sauGhim = (ms) => `${typeof ms === 'number' && Number.isFinite(ms) ? ((ms - T0) / 1000).toFixed(1) : ms} giây`;
const MONEY = ['life.xu', 'life.bank', 'life.debt', 'life.earned', 'life.spent', 'life.med.debtBase']; // tiền — không bao giờ được bỏ khi so
const RANDOM_KEYS = ['life.hh.good', 'life.hh.bad', 'life.ill'], RANDOM_PREFIX = 'life.ill.';              // nhánh mã cũ rút ngẫu nhiên lúc mở game
const ILL_TIME = /\.ill\.(at|cureAt|h)$/;                                                              // trong life.ill: mốc thời gian / giờ chơi
const isRandom = (k) => RANDOM_KEYS.includes(k) || (k.startsWith(RANDOM_PREFIX) && !ILL_TIME.test(k));
const isMoney = (k) => MONEY.includes(k);
const shiftsOf = (n) => Array.from({ length: n }, (_, i) => i);

/** mọi nhánh (đường «a.b.c») tới giá trị: object đi tiếp; mảng và giá trị là lá */
function leaves(o, prefix = '', out = new Map()) {
  if (o !== null && typeof o === 'object' && !Array.isArray(o)) { for (const k of Object.keys(o)) leaves(o[k], prefix ? `${prefix}.${k}` : k, out); return out; }
  out.set(prefix, o); return out;
}
const kindOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** nhánh khác nhau giữa hai đối tượng: một bên không có, khác kiểu, hoặc khác giá trị */
function diff(a, b) {
  const A = leaves(a), B = leaves(b), out = [];
  for (const k of new Set([...A.keys(), ...B.keys()])) { if (!A.has(k) || !B.has(k)) out.push(k); else if (kindOf(A.get(k)) !== kindOf(B.get(k)) || !same(A.get(k), B.get(k))) out.push(k); }
  return out.sort();
}
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
/** «đặt lại mốc thời gian» của bản lưu: trông như vừa ghi cách đây 5 phút (hoặc cách đây daysAgo ngày):
 *  mọi mốc ms cộng thêm cùng một độ dời (dựa theo savedAt), mọi chuỗi ngày đưa về ngày đích. */
function frameOf(save, daysAgo, now = T0) {   // now mặc định = mốc ghim: trang sẽ mở ở đúng mốc này (không dùng đồng hồ máy chạy node)
  const target = now - FRESH - daysAgo * DAY, delta = Number.isFinite(save?.savedAt) ? target - save.savedAt : 0;
  return { target, delta, dayStr: ymd(target) };   // ngày đích theo múi giờ của trang
}
function rebase(save, daysAgo, now = T0) {
  if (!save || typeof save !== 'object') return save;
  const { dayStr: dateStr, delta } = frameOf(save, daysAgo, now);
  const walk = (v) => {
    if (isDate(v)) return dateStr;
    if (typeof v === 'number' && Number.isFinite(v) && v > 1e12) return v + delta;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') { const r = {}; for (const [k, x] of Object.entries(v)) r[k] = walk(x); return r; }
    return v;
  };
  return walk(save);
}
/** kết quả đọc = trạng thái trong game sau khi mở game với bản lưu, bỏ đúng nhóm phụ thuộc thời gian `allow` của
 *  phép đọc đó. Tiền và nhánh ngẫu nhiên không bao giờ bị bỏ; trong life.ill chỉ giữ id / sev / fast.
 *  Mọi mốc ms được TRỪ đi đúng độ dời mà rebase đã cộng vào bản lưu gieo, chuỗi ngày đích viết thành «@ngày đích»:
 *  kết quả đọc ở lần ghi nền và lần kiểm (cách nhau bao nhiêu ngày giờ địa phương cũng vậy) về cùng một khung
 *  thời gian của bản lưu gốc — nhánh mà game giữ nguyên từ bản lưu (vd player.createdAt) so trùng được. */
function outcome(M, allow, delta = 0, dayStr = null) {
  const back = (v) => {
    if (isDate(v)) return v === dayStr ? '@ngày đích' : v;
    if (typeof v === 'number' && Number.isFinite(v) && v > 1e12) return v - delta;
    if (Array.isArray(v)) return v.map(back);
    return v;
  };
  const o = {};
  for (const [k, v] of leaves(M)) { if (ILL_TIME.test(k)) continue; if (allow.has(k) && !isMoney(k) && !isRandom(k)) continue; o[k] = back(v); }
  return o;
}
const short = (l, n = 14) => (l.length <= n ? l.join(', ') : `${l.slice(0, n).join(', ')} … (+${l.length - n})`);
const flat = (l, n = 8) => (l.length <= n ? l.join(', ') : `${l.slice(0, n).join(', ')} … (+${l.length - n})`);
const moneyOf = (M) => Object.fromEntries(MONEY.map((k) => [k.split('.').pop(), leaves(M).get(k) ?? null]));
const luckOf = (M) => `vận hạn ngày ${JSON.stringify([M?.life?.hh?.good ?? null, M?.life?.hh?.bad ?? null])}, bệnh ${JSON.stringify(M?.life?.ill ? { id: M.life.ill.id, sev: M.life.ill.sev } : null)}`;

await runCheck('a-10 — không đổi dữ liệu lưu (bản lưu cũ đọc ra y hệt, bản lưu mới ghi ra cùng hình dạng)', async ({ rep, R }) => {
  const tStart = Date.now();
  const head = gitOk('rev-parse --short HEAD');
  let nen = null;
  if (!RECORD) { try { nen = JSON.parse(fs.readFileSync(NEN_JSON, 'utf8')); } catch (e) { nen = null; } }
  if (RECORD) {
    const dirty = gitOk('status --porcelain');
    if (!rep.check(!!head && dirty === '', 'chế độ ghi nền: cây đang kiểm là một commit sạch (mã chưa sửa đã được commit)', `không ghi nền: ${head ? `cây còn thay đổi chưa commit (${(dirty || '').split('\n').filter(Boolean).length} dòng) — commit mã chưa sửa rồi chạy lại --ghi-nen` : 'không đọc được git ở cây đang kiểm'}`)) return;
    fs.mkdirSync(NEN_DIR, { recursive: true });
    rep.note(`CHẾ ĐỘ GHI NỀN — ghi cho commit ${head} (${gitOk('log -1 --format=%s') || ''}); chỉ chạy trên mã CHƯA sửa`);
  } else {
    const okNen = !!nen && nen.phienBan === PHIEN_BAN && nen.dongHoGhim === FIXED_CLOCK.toISOString() && !!nen.scenarios?.moi && !!nen.scenarios?.cuoi && !!nen.allow && !!nen.saveAllow && !!nen.allowVal && !!nen.outcome && !!nen.schemaAll && Array.isArray(nen.schemaAny) && Array.isArray(nen.outcome.old) && nen.outcome.old.length >= N_SEEDS && ['moi', 'clean'].every((id) => Array.isArray(nen.outcome[id]) && nen.outcome[id].length === 1);
    if (!rep.check(okNen, `có bản lưu mẫu + kết quả đọc ghi trên mã chưa sửa (${path.relative(path.dirname(HERE), NEN_JSON).replace(/\\/g, '/')}, cách đo bản ${PHIEN_BAN})`, `thiếu / hỏng / cũ cách đo bản lưu mẫu ${NEN_JSON} (cần cách đo bản ${PHIEN_BAN}) — ghi nền trên mã CHƯA sửa: node scripts/acceptance-game-led/a-10-khong-doi-du-lieu-luu.mjs --ghi-nen`)) return;
    if (nen.commit) {
      if (head == null) rep.note('LƯU Ý: không đọc được git ở cây đang kiểm — không kiểm được commit nền có phải tổ tiên của HEAD');
      else rep.check(gitOk(`merge-base --is-ancestor ${nen.commit} HEAD`) !== null, `commit nền ${nen.commit} là tổ tiên của (hoặc chính) commit đang kiểm ${head}`, `commit nền ${nen.commit} KHÔNG phải tổ tiên của commit đang kiểm ${head} — bản lưu mẫu không phải của «mã trước khi sửa» của cây này: ghi lại nền trên đúng commit nền`);
    }
  }
  const srv = await R.devServer();
  const plots = await heavenPlots();
  const P = plots.find((p) => p.h === 290), A = P ? plotArrival(P) : null;
  const readSave = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const readState = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__hq.state)));
  /** đọc đồng hồ CỦA TRANG ngay sau khi vào thế giới (= «giờ đọc» của các nhánh phụ thuộc thời gian). Trang không chạy từ mốc ghim
   *  → «phép đo không hợp lệ» (không kết luận về mã) và trả null — kết quả đọc lúc ấy không so được với nền. */
  const dongHo = async (page, label) => {
    const at = await page.evaluate(() => Date.now());
    if (rep.check(typeof at === 'number' && at >= T0 && at - T0 < 20 * 60000 && ymd(at) === ymd(T0), `${label}: đồng hồ trang chạy từ mốc ghim ${GHIM} (vào thế giới ${sauGhim(at)} sau mốc) — phép đọc lặp lại đúng ngày giờ của lúc ghi nền`, `${label}: phép đo không hợp lệ — đồng hồ trang KHÔNG chạy từ mốc ghim ${GHIM} (đọc được ${sauGhim(at)} sau mốc) → kết quả đọc không so được với nền`)) return at;
    return null;
  };
  /** mở game với một bản lưu gieo sẵn và Math.random ghim ở dãy `shift`. Trả null (và báo KHÔNG ĐẠT) nếu không vào được / không phải khách của bản lưu. */
  const seededOpen = async (label, save, shift = 0) => {
    const s = await newIphonePage(R, { initScripts: [randomSrc(shift)], storage: { [KEY]: JSON.stringify(save) }, fixedClock: true });
    try { await enterWorld(s.page, srv.base); } catch (e) { rep.fail(`${label}: KHÔNG vào được thế giới khi đã có sẵn bản lưu — ${String(e && e.message ? e.message : e).slice(0, 260)}`); await s.ctx.close(); return null; }
    const at = await dongHo(s.page, label);
    if (at == null) { await s.ctx.close(); return null; }
    const M = await readState(s.page);
    const pinned = await s.page.evaluate(() => window.__hqAccRandomFixed ?? null);
    const ok = (await inWorld(s.page)) && !!M && !!M.player && M.player.birth?.y === 1994 && M.player.birth?.m === 5 && M.player.birth?.d === 12;
    if (!rep.check(ok && pinned === RANDOM_SEED + shift, `${label}: vào thế giới với đúng khách của bản lưu (sinh 12/5/1994), Math.random đã ghim`, `${label}: thế giới không chạy hoặc trạng thái trong game không phải của khách trong bản lưu (sinh ${M?.player?.birth ? `${M.player.birth.d}/${M.player.birth.m}/${M.player.birth.y}` : '?'})${pinned === RANDOM_SEED + shift ? '' : ` · Math.random không được ghim (=${pinned})`}`)) { await s.ctx.close(); return null; }
    return { ...s, M, at };
  };
  const waitAt = async (page, x, z, r, maxT = 100) => { for (let t = 0; t < maxT; t++) { const q = await playerWorld(page); if (Math.hypot(q[0] - x, q[1] - z) <= r) return true; await sleep(500); } return false; };
  /** kịch bản cố định: lưu ở cổng → đi phố Anh Hoa Lý, lưu → tới tiên phủ 290, lưu → về Sơn Môn, lưu. Trả bản lưu cuối. */
  const play = async (page) => {
    const steps = [];
    const save = async () => { await page.evaluate(() => window.__hq.api.save()); steps.push(await readSave(page)); };
    await save();
    const base = await playerWorld(page);
    const ok1 = await travel(page, -1679, -81, 'kịch bản: đi phố Anh Hoa Lý') && await waitAt(page, -1679, -81, 60);
    await save();
    let vox = false;
    if (A) {
      const before = await crumbs(page);
      if (await travel(page, A[0], A[1], 'kịch bản: tới tiên phủ 290')) { vox = await waitCrumb(page, /khối va chạm xong/, { after: before, maxMs: 70000 }); await waitAt(page, A[0], A[1], 30, 60); }
      await save();
    }
    const ok2 = await travel(page, base[0], base[1], 'kịch bản: về Sơn Môn') && await waitAt(page, base[0], base[1], 3);
    await save();
    return { save: steps[steps.length - 1], moi: steps[0], ok: ok1 && vox && ok2 };
  };

  if (RECORD) {
    // ───────────────────────── CHẾ ĐỘ GHI NỀN (mã CHƯA sửa) ─────────────────────────
    const s0 = await newIphonePage(R, { initScripts: [randomSrc(0)], fixedClock: true });
    await enterWorld(s0.page, srv.base);
    const at0 = await dongHo(s0.page, 'ghi nền: lần chơi kịch bản 1');
    const r0 = at0 == null ? null : await play(s0.page);
    const S_moi = r0?.moi, S_final = r0?.save;
    const lsKeys = await s0.page.evaluate(() => Object.keys({ ...localStorage }).sort());
    await s0.ctx.close();
    if (!rep.check(!!S_moi && S_moi.v === 1 && !!S_final && S_final.v === 1 && !!r0?.ok, 'kịch bản ghi nền chạy đủ (đi phố, dựng tiên phủ 290, về Sơn Môn; 2 bản lưu v = 1)', `kịch bản ghi nền không chạy đủ (tới phố / dựng phủ / về = ${r0?.ok}; bản lưu mới ${S_moi ? 'v=' + S_moi.v : 'KHÔNG CÓ'}, bản lưu cuối ${S_final ? 'v=' + S_final.v : 'KHÔNG CÓ'}`)) return;
    rep.note(`bản lưu có ${leaves(S_final).size} nhánh · khoá localStorage sau lần chơi: ${lsKeys.join(', ')}`);

    // kết quả đọc của mã cũ: «mới» và «hôm nay» (mỗi loại 1 dãy ngẫu nhiên), «hôm qua» (6 dãy dịch pha + 1 lần đọc lại dãy 0 để chứng minh phép đọc xác định)
    const raw = { moi: [], clean: [], old: [] };
    const plan = [['moi', S_moi, 0, [0]], ['clean', S_final, 0, [0]], ['old', S_final, 1, [...shiftsOf(N_SEEDS), 0]]];
    for (const [id, baseSave, daysAgo, shifts] of plan) {
      const fr = frameOf(baseSave, daysAgo), save = rebase(baseSave, daysAgo);   // «vừa ghi cách đây 5 phút / từ hôm qua» tính theo mốc ghim
      for (const sh of shifts) {
        const o = await seededOpen(`ghi nền đọc lại «${id}» (dãy ${sh})`, save, sh);
        if (!o) continue;
        const d = diff(save, o.M);
        await o.page.evaluate(() => window.__hq.api.save());
        const S1 = await readSave(o.page), d2 = S1 ? diff(save, S1) : null;
        raw[id].push({ shift: sh, M: o.M, d, d2, delta: fr.delta, dayStr: fr.dayStr, S: save });
        await o.ctx.close();
      }
    }
    const allow = {}, saveAllow = {}, outcomeOf = {};
    for (const id of ['moi', 'clean', 'old']) {
      allow[id] = [...new Set(raw[id].flatMap((r) => r.d))].sort();
      saveAllow[id] = [...new Set([...raw[id].flatMap((r) => r.d2 || []), 'savedAt'])].sort();
      outcomeOf[id] = raw[id].slice(0, id === 'old' ? N_SEEDS : 1).map((r) => outcome(r.M, new Set(allow[id]), r.delta, r.dayStr));
    }
    // giá trị mã cũ cho ra ở các nhánh phụ thuộc thời gian (không tính tiền / nhánh ngẫu nhiên — hai loại này đã được so
    // nghiêm ngặt): stamp = giờ đọc; number = khoảng [min, max]; date = ngày đọc; còn lại = tập giá trị mã cũ từng ghi
    const allowVal = {};
    for (const id of ['moi', 'clean', 'old']) {
      allowVal[id] = {};
      for (const k of allow[id]) {
        if (isMoney(k) || isRandom(k) || ILL_TIME.test(k)) continue;
        const reads = raw[id].map((r) => leaves(r.M).get(k)), saves = raw[id].map((r) => leaves(r.S).get(k)), first = reads[0];
        if (first === undefined) allowVal[id][k] = { kind: 'undefined' };
        else if (typeof first === 'number') allowVal[id][k] = first > 1e12 ? { kind: 'stamp' } : { kind: 'number', min: Math.min(...reads), max: Math.max(...reads), save: saves[0] ?? null };
        else if (isDate(first)) allowVal[id][k] = { kind: 'date' };
        else allowVal[id][k] = { kind: kindOf(first), values: [...new Set(reads.map((v) => JSON.stringify(v) ?? 'undefined'))] };
      }
    }
    const enough = raw.moi.length === 1 && raw.clean.length === 1 && raw.old.length === N_SEEDS + 1;
    rep.check(enough, `đọc được đủ các bản lưu mẫu bằng mã cũ («mới» 1, «hôm nay» 1, «hôm qua» ${N_SEEDS} dãy + 1 lần đọc lại)`, `không đọc đủ: mới ${raw.moi.length}, hôm nay ${raw.clean.length}, hôm qua ${raw.old.length}/${N_SEEDS + 1}`);
    for (const id of ['moi', 'clean', 'old']) for (const r of raw[id]) rep.note(`  mã cũ đọc «${id}» (dãy ${r.shift}): khác bản lưu ở ${r.d.length} nhánh (${flat(r.d)}) · tiền ${JSON.stringify(moneyOf(r.M))} · ${luckOf(r.M)} · lưu lại ngay sau đó ${r.d2 ? `khác bản lưu ở ${r.d2.length} nhánh (${flat(r.d2)})` : 'KHÔNG CÓ BẢN LƯU'}`);
    if (raw.old.length === N_SEEDS + 1) {
      const again = outcome(raw.old[N_SEEDS].M, new Set(allow.old), raw.old[N_SEEDS].delta, raw.old[N_SEEDS].dayStr), dd = diff(outcomeOf.old[0], again);
      rep.check(dd.length === 0, 'phép đọc bản lưu «hôm qua» XÁC ĐỨNG: đọc lại cùng dãy ngẫu nhiên hai lần ra cùng kết quả', `phép đọc không xác định dù đã ghim Math.random: đọc lại cùng dãy mà khác ở ${short(dd)} — không dùng kết quả đọc làm nền được`);
    }
    // hình dạng bản lưu của 3 lần chơi kịch bản y hệt
    const replays = [S_final];
    for (let i = 1; i < N_REPLAY; i++) {
      if (Date.now() - tStart > 330000) { rep.note(`dừng ở ${replays.length} lần chơi kịch bản (hết thời gian của script)`); break; }
      const s = await newIphonePage(R, { initScripts: [randomSrc(0)], fixedClock: true });
      await enterWorld(s.page, srv.base);
      const at = await dongHo(s.page, `ghi nền: lần chơi kịch bản ${i + 1}`);
      const r = at == null ? null : await play(s.page);
      if (r?.ok && r.save && r.save.v === 1) replays.push(r.save); else rep.note(`  lần chơi kịch bản ${i + 1} không chạy đủ — bỏ`);
      await s.ctx.close();
    }
    rep.check(replays.length >= N_REPLAY, `chơi đủ ${N_REPLAY} lần kịch bản bằng mã cũ (có ${replays.length})`, `mới chơi được ${replays.length}/${N_REPLAY} lần kịch bản bằng mã cũ — nền không đủ chắc, chạy lại --ghi-nen`);
    if (replays.length < N_REPLAY || !enough || rep.failed > 0) return;
    const maps = replays.map((s) => leaves(s));
    const schemaAll = {};
    for (const [k, v] of maps[0]) if (maps.every((m) => m.has(k) && kindOf(m.get(k)) === kindOf(v))) schemaAll[k] = kindOf(v);
    const schemaAny = [...new Set(maps.flatMap((m) => [...m.keys()]))].sort();
    const volatile = schemaAny.filter((k) => !(k in schemaAll));
    fs.writeFileSync(NEN_JSON, JSON.stringify({ phienBan: PHIEN_BAN, randomSeed: RANDOM_SEED, dongHoGhim: FIXED_CLOCK.toISOString(), ghiLuc: new Date().toISOString(), ghiTren: 'mã CHƯA sửa', commit: head, ghiBoi: 'scripts/acceptance-game-led/a-10-khong-doi-du-lieu-luu.mjs --ghi-nen', key: KEY, lsKeys, scenarios: { moi: S_moi, cuoi: S_final }, allow, saveAllow, allowVal, outcome: outcomeOf, schemaAll, schemaAny, volatile, soLanChoi: replays.length }, null, 1));
    rep.note(`đã ghi bản lưu mẫu + kết quả đọc vào ${NEN_JSON} (commit ${head}): ${replays.length} lần chơi · ${Object.keys(schemaAll).length} nhánh luôn có · ${volatile.length} nhánh chỉ có ở một số lần · nhóm phụ thuộc thời gian: mới ${allow.moi.length}, hôm nay ${allow.clean.length}, hôm qua ${allow.old.length} nhánh`);
    return;
  }

  // ───────────────────────── CHẾ ĐỘ KIỂM ─────────────────────────
  const allow = Object.fromEntries(Object.entries(nen.allow).map(([k, v]) => [k, new Set(v)]));
  const saveAllow = Object.fromEntries(Object.entries(nen.saveAllow).map(([k, v]) => [k, new Set(v)]));
  rep.note(`bản lưu mẫu ghi ${nen.ghiLuc} trên ${nen.ghiTren} (commit ${nen.commit}) · nhóm phụ thuộc thời gian: mới ${allow.moi.size}, hôm nay ${allow.clean.size}, hôm qua ${allow.old.size} nhánh (tiền và nhánh ngẫu nhiên không bao giờ nằm trong nhóm được bỏ)`);
  rep.note(`đồng hồ trang được ghim về mốc ${GHIM} ở mọi lần mở game (kể cả lúc ghi nền) — «ngày đọc» của phép đọc là ngày trên mốc ghim, bất kể ngày giờ chạy phép kiểm; quẻ Âm Đức, vận số ngày, quẻ lành / dữ của ngày được so chính xác với kết quả mã cũ đọc ra`);
  const lech = {};
  /** các nhánh phụ thuộc thời gian của một lần đọc: còn có mặt, cùng kiểu, giá trị trong khoảng mã cũ cho ra ở cùng điều kiện */
  const checkAllow = (label, id, M, atMs) => {
    const spec = nen.allowVal[id]; if (!spec) return;
    const LM = leaves(M), bad = []; let n = 0;
    const todayStr = ymd(atMs);   // «hôm nay» = ngày trên đồng hồ trang (đã ghim) đúng lúc đọc — không dùng đồng hồ của máy chạy node
    const show = (v) => (typeof v === 'number' ? (Math.abs(v) > 1e12 ? 'giờ' : v.toFixed(3).replace(/\.?0+$/, '')) : JSON.stringify(v));
    for (const [k, sp] of Object.entries(spec)) {
      if (sp.kind === 'undefined') continue;   // JSON bỏ giá trị undefined — không kiểm được sự có mặt
      n++;
      if (!LM.has(k)) { bad.push(`${k}: MẤT nhánh`); continue; }
      const v = LM.get(k);
      if (sp.kind === 'stamp') { if (!(typeof v === 'number' && Math.abs(v - atMs) <= 10 * 60000)) bad.push(`${k} = ${show(v)} (mã cũ: giờ đọc)`); }
      else if (sp.kind === 'number') { const ref = (sp.min + sp.max) / 2, tol = Math.max(0.02 * Math.abs(ref), 2 * (sp.max - sp.min), 0.01); if (!(typeof v === 'number' && Number.isFinite(v) && Math.abs(v - ref) <= tol)) bad.push(`${k} = ${show(v)} (mã cũ: ${show(sp.min)}…${show(sp.max)})`); }
      else if (sp.kind === 'date') { if (!(isDate(v) && v === todayStr)) bad.push(`${k} = ${show(v)} (mã cũ: ngày đọc ${todayStr})`); }
      else if (!(sp.values || []).includes(JSON.stringify(v) ?? 'undefined')) bad.push(`${k} = ${show(v)} (mã cũ: ${(sp.values || []).join(' / ')})`);
    }
    rep.check(bad.length === 0, `${label}: ${n} nhánh phụ thuộc thời gian (sinh lực, giờ lưu, mốc ngày hằng ngày…) vẫn còn, cùng kiểu, giá trị trong khoảng mã cũ cho ra ở cùng điều kiện`, `${label}: nhánh phụ thuộc thời gian bị hỏng — ${bad.join(' · ')}`);
  };

  // 1) đọc bản lưu cũ — so kết quả đọc với kết quả mã cũ đọc ra
  const cases = [
    ['bản lưu mới (vừa bước qua cổng)', 'moi', nen.scenarios.moi, 0, [0], 'bản lưu mới'],
    ['bản lưu có tiến trình, ghi hôm nay', 'clean', nen.scenarios.cuoi, 0, [0], 'bản lưu ghi hôm nay'],
    ['bản lưu có tiến trình, để từ hôm qua', 'old', nen.scenarios.cuoi, 1, shiftsOf(N_SEEDS), 'bản lưu để từ hôm qua'],
  ];
  for (const [label, id, baseSave, daysAgo, shifts, what] of cases) {
    const fr = frameOf(baseSave, daysAgo), seeded = rebase(baseSave, daysAgo), olds = nen.outcome[id];   // gieo «vừa ghi cách đây 5 phút / từ hôm qua» tính theo mốc ghim
    let hit = null; const tried = []; let first = null;
    for (const sh of shifts) {
      const o = await seededOpen(`${label} (dãy ${sh})`, seeded, sh);
      if (!o) break;
      const oc = outcome(o.M, allow[id], fr.delta, fr.dayStr), d = diff(olds[sh] ?? {}, oc);
      const j = d.length === 0 ? sh : shifts.length > 1 ? olds.findIndex((x) => diff(x, oc).length === 0) : -1;
      if (!first) first = { d, oc };
      if (j >= 0) { tried.push(`dãy ${sh}: ${j === sh ? 'trùng' : `trùng kết quả mã cũ của dãy ${j}`}`); hit = { o, j, sh }; break; }
      tried.push(`dãy ${sh}: lệch ${d.length} nhánh`);
      await o.ctx.close();
    }
    if (!hit && !first) continue;                                             // không mở được — seededOpen đã báo
    if (hit) {
      checkAllow(`${label}`, id, hit.o.M, hit.o.at);
      rep.check(true, `${label}: mã đang kiểm đọc bản lưu ra TRÙNG kết quả mã cũ đọc ra (${hit.j === hit.sh ? 'cùng dãy ngẫu nhiên, trùng từng nhánh kể cả tiền' : `khớp kết quả mã cũ của dãy ${hit.j}`}) — tiền ${JSON.stringify(moneyOf(hit.o.M))} · ${luckOf(hit.o.M)}`, '');
      rep.note(`  ${label}: ${tried.join(' · ')}`);
    } else {
      const money = first.d.filter(isMoney);
      lech[id] = { nhánh: first.d, tien: money };
      rep.fail(`${label}: mã đang kiểm đọc bản lưu ra KHÁC mã cũ — ${tried.join(' · ')} · lệch ở ${short(first.d)}${money.length ? ` · TRONG ĐÓ TIỀN: ${money.join(', ')}` : ''}`);
      for (const k of first.d.slice(0, 12)) rep.note(`    ${k}: mã cũ ${JSON.stringify(olds[0]?.[k] ?? null)} → mã đang kiểm ${JSON.stringify(first.oc[k] ?? null)}`);
    }
    // 2) lưu lại ngay sau khi đọc (trang vừa đọc được giữ lại)
    const o = hit?.o;
    if (o) {
      await o.page.evaluate(() => window.__hq.api.save());
      const S1 = await readSave(o.page);
      const d2 = S1 ? diff(seeded, S1) : null;
      const ex2 = d2 ? d2.filter((k) => id === 'clean' ? (!saveAllow.clean.has(k) || isMoney(k)) : !(allow.old.has(k) || saveAllow.old.has(k))) : null;
      rep.check(!!S1 && S1.v === 1, `${what}: bản lưu mã đang kiểm ghi ra vẫn có v = 1 (không nâng phiên bản bản lưu)`, `${what}: bản lưu ghi ra có v = ${S1?.v ?? 'KHÔNG CÓ'} (mã cũ ghi v = 1; hydrate của mã cũ từ chối v ≠ 1)`);
      rep.check(!!S1 && ex2.length === 0, `${what}: mã đang kiểm lưu lại ngay sau khi đọc — mọi nhánh còn nguyên giá trị ngoài đúng những nhánh mã cũ cũng đổi`, `${what}: mã đang kiểm lưu lại ngay sau khi đọc làm đổi ${ex2.length} nhánh mà mã cũ không đổi — ${short(ex2)}${ex2.some(isMoney) ? ' · TRONG ĐÓ CÓ TIỀN' : ''}`);
      if (id === 'clean') { const lsNow = await o.page.evaluate(() => Object.keys({ ...localStorage }).sort()); const newKeys = lsNow.filter((k) => !(nen.lsKeys || []).includes(k)); rep.note(`  khoá localStorage mới so với mã cũ (chỉ tham khảo — bản lưu của người chơi là «${KEY}»; cờ đồ hoạ / bộ nhớ phải để khoá riêng, không nhét vào bản lưu): ${newKeys.length ? newKeys.join(', ') : 'không'}`); }
      await o.ctx.close();
    } else if (id === 'clean') rep.fail('không đọc trùng được bản lưu ghi hôm nay nên không kiểm được phép «lưu lại ngay sau khi đọc»');
  }

  // 3) mã đang kiểm chơi kịch bản: hình dạng bản lưu ghi ra
  const mine = [];
  for (let i = 0; i < N_REPLAY; i++) {
    if (i > 0 && Date.now() - tStart > 330000) { rep.note(`dừng ở ${i} lần chơi kịch bản (hết thời gian của script)`); break; }
    const s = await newIphonePage(R, { initScripts: [randomSrc(0)], fixedClock: true });
    let r = null;
    try { await enterWorld(s.page, srv.base); const at = await dongHo(s.page, `lần chơi kịch bản ${i + 1}`); if (at != null) r = await play(s.page); } catch (e) { rep.fail(`lần chơi kịch bản ${i + 1}: ${String(e && e.message ? e.message : e).slice(0, 200)}`); }
    if (r) {
      rep.check(r.ok && !!r.save, `lần chơi kịch bản ${i + 1} chạy đủ và mã đang kiểm ghi ra được bản lưu`, `lần chơi kịch bản ${i + 1} không chạy đủ (tới phố / dựng phủ / về = ${r?.ok}) hoặc không có bản lưu`);
      if (r.save) mine.push(r.save);
    }
    await s.ctx.close();
  }
  if (mine.length) {
    const any = new Set(nen.schemaAny), all = nen.schemaAll;
    for (const [i, S] of mine.entries()) {
      const L = leaves(S);
      const added = [...L.keys()].filter((k) => !any.has(k)).sort();
      const missing = Object.keys(all).filter((k) => !L.has(k)).sort();
      const retyped = Object.keys(all).filter((k) => L.has(k) && kindOf(L.get(k)) !== all[k]).sort();
      rep.note(`  lần chơi ${i + 1} của mã đang kiểm: bản lưu ${L.size} nhánh (mã cũ: ${Object.keys(all).length} nhánh luôn có, ${any.size} nhánh từng có) · v = ${S.v}`);
      rep.check(added.length === 0, `bản lưu mã đang kiểm ghi ra (lần chơi ${i + 1}) không có nhánh nào ngoài những nhánh ${nen.soLanChoi} lần chơi của mã cũ từng ghi`, `bản lưu mã đang kiểm ghi ra (lần chơi ${i + 1}) THÊM nhánh mà ${nen.soLanChoi} lần chơi của mã cũ đều không ghi — ${short(added)}`);
      rep.check(missing.length === 0 && retyped.length === 0, `bản lưu mã đang kiểm ghi ra (lần chơi ${i + 1}) vẫn có đủ mọi nhánh mà ${nen.soLanChoi} lần chơi của mã cũ đều có, cùng kiểu`, `bản lưu mã đang kiểm ghi ra (lần chơi ${i + 1}) MẤT nhánh — ${short(missing)}${retyped.length ? ` · đổi kiểu — ${short(retyped.map((k) => `${k} (${all[k]} → ${kindOf(L.get(k))})`))}` : ''}`);
    }
  } else rep.fail('mã đang kiểm không ghi ra được bản lưu nào trong kịch bản — không kiểm được hình dạng bản lưu');
  rep.note(`  nhóm nhánh chỉ có ở MỘT SỐ lần chơi của mã cũ (không làm ngưỡng, ${nen.volatile?.length ?? 'không rõ'}): ${nen.volatile?.length ? short(nen.volatile) : 'không có'}`);
  try { const ev = evidenceDir('a-10'); fs.writeFileSync(path.join(ev, 'so-do.json'), JSON.stringify({ commit: head, nen: { commit: nen.commit, ghiLuc: nen.ghiLuc, phienBan: nen.phienBan, dongHoGhim: nen.dongHoGhim }, dongHoGhim: FIXED_CLOCK.toISOString(), lech }, null, 1)); } catch (e) { /* không ghi được thì thôi */ }
}, { limitMs: 470000 });
