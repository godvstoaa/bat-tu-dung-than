// ============================================================================
//  b-16 — Phần BẬT LẠI PHẦN BÓI nằm trong MỘT COMMIT RIÊNG trên nhánh, gỡ riêng được:
//         gỡ đúng commit đó ra thì người chơi vẫn mở vào game như cũ (game là màn
//         đầu VÀ vào được thế giới), còn phần bói tắt hẳn như trước.
//  · Làm việc trên một BẢN NHÁP (git clone của repo cây, ở thư mục tạm — không đụng
//    repo gốc hay cây làm việc). Mỗi trạng thái được dựng thành bản iOS rồi đo từ
//    ngoài bằng iPhone giả lập chạy trong vỏ Capacitor iOS — mỗi lần đo đều THỰC SỰ
//    đo đủ bốn thứ (không có gì được mặc định):
//      · game có là màn đầu không;
//      · người chơi có vào được thế giới 3D không;
//      · có mấy trong 18 gian bói/vận hạn;
//      · thầy còn khung hỏi không: mở TỪNG gian của thế giới xem gian nào mở ra là
//        khung hỏi có ô gõ câu hỏi, cộng lối Sổ Mệnh → Hồ sơ → Bản thân → «Hỏi Thầy
//        về lá số này».
//      (a) HEAD của nhánh: game là màn đầu, vào được thế giới, đủ 18/18 gian, có từ
//          một gian trở lên mở ra là khung hỏi thầy;
//      (b) với từng commit sau commit gốc (commit đụng src/game/features.js thử trước,
//          rồi commit đụng module bói / vận hạn, cùng hạng thì mới nhất trước; tối đa
//          8 commit, trong ngân sách 6 phút): `git revert` commit đó trong bản nháp
//          (chỉ tính lần gỡ SẠCH — xung đột thì commit đó không gỡ riêng được) → dựng
//          → đo. Phải tìm được ÍT NHẤT MỘT commit mà sau khi gỡ: game vẫn là màn đầu,
//          VÀO ĐƯỢC thế giới, 0/18 gian, và KHÔNG gian nào còn khung hỏi thầy (đo
//          từng gian), lối Sổ Mệnh cũng không hỏi được.
//    Commit gỡ ra mà mất luôn «game là màn đầu», hoặc mất luôn khả năng vào thế
//    giới (cổng game vẫn hiện nhưng không đi tiếp được), hoặc còn sót gian / khung
//    hỏi thầy, đều là không gỡ riêng được → rớt. Kết quả đo của từng commit đã thử
//    đều được in ra.
//  · Mã nguồn của gói phải đã vào commit hết (không còn thay đổi chưa commit trong
//    src/, scripts/, index.html, game.html, vite.config.js, package.json,
//    capacitor.config.json) — trừ src/ios/corpus-stats.json mà npm run build:ios tự ghi lại.
//  · ĐỎ trên mã gốc: chưa có commit nào sau commit gốc.
//  · TỪ CHỐI chạy khi cây đang kiểm là CÂY CHÍNH (refuseOnMainTree): mọi bản dựng / bản nháp / lệnh của repo đều ở thư mục tạm — không bao giờ ghi vào cây chính.
//  Chạy: cd "<cây gói B>" && node scripts/acceptance-game-led/b-16-boi-mot-commit-rieng.mjs
// ============================================================================
import { runCheck, refuseOnMainTree, git, gitBaseCommit, commitsAfterBase, sourceCommits, cloneRepo, gitIn, revertInClone, buildIosOf, quickBehaviorOf, worldBehaviorOf, masterAskable, worldDesc, DIVINATION_IDS, within, ROOT } from './_b-lib.mjs';

const BUILD_PATHS = ['src', 'scripts', 'index.html', 'game.html', 'vite.config.js', 'package.json', 'capacitor.config.json'];
const MAX_TRY = 8;

await runCheck('b-16 — phần bật lại phần bói nằm trong một commit riêng, gỡ riêng được', async ({ rep, R }) => {
  if (refuseOnMainTree(rep, 'tạo bản nháp (git clone) của cây ở thư mục tạm, gỡ commit và dựng lại bản iOS trong đó')) return; // cây đang kiểm là CÂY CHÍNH → không dựng gì, không ghi gì
  const T0 = Date.now();
  const base = gitBaseCommit();
  if (!rep.check(!!base, 'xác định được commit gốc của cây gói', base ? `commit ${base.slice(0, 10)}` : 'không tìm thấy commit gốc «… bản nền cho ios-game-led» — đặt HQ_GAME_LED_BASE_COMMIT=<sha>')) return;
  const commits = commitsAfterBase(base);
  if (!rep.check(commits.length > 0, 'trên nhánh có commit sau commit gốc', commits.length ? `${commits.length} commit sau ${base.slice(0, 10)}` : 'chưa có commit nào sau commit gốc — phần bật lại bói chưa vào thành commit riêng nào (thay đổi mới còn nằm ngoài nhánh)')) return;

  const dirty = git(ROOT, ['status', '--porcelain', '--', ...BUILD_PATHS]).split('\n').map((s) => s.trim()).filter(Boolean).filter((l) => !/src\/ios\/corpus-stats\.json/.test(l));
  rep.check(dirty.length === 0, 'mã nguồn của gói đã vào commit hết (không còn thay đổi chưa commit)', dirty.length ? `còn ${dirty.length} thay đổi chưa commit: ${dirty.slice(0, 5).map((l) => l.slice(0, 90)).join('; ')}` : `src/, scripts/, index.html, game.html, vite.config.js, package.json sạch với HEAD`);

  let clone;
  try { clone = cloneRepo(R); } catch (e) { return rep.fail(`không tạo được bản nháp của repo: ${e.message}`); }
  const head = gitIn(clone, ['rev-parse', 'HEAD']).out.trim();
  await buildIosOf(R, clone);
  const b = await worldBehaviorOf(R, clone);
  rep.check(b.gameFirst === true && b.entered === true && b.div === DIVINATION_IDS.length && masterAskable(b), 'bản iOS dựng từ HEAD của nhánh có đủ: game là màn đầu, vào được thế giới, đủ 18 gian bói/vận hạn, thầy có khung hỏi', worldDesc(b));
  if (!(b.gameFirst && b.entered && b.div === DIVINATION_IDS.length && masterAskable(b))) return;

  const cands = sourceCommits(commits);
  rep.note(`thứ tự thử gỡ (commit đụng src/game/features.js trước, rồi commit đụng module bói / vận hạn, cùng hạng thì mới nhất trước): ${cands.map((i) => `${i.c.slice(0, 8)} «${i.subject.slice(0, 44)}» (${i.files.length} tệp)`).join(' → ')}`);
  const tried = [];
  let found = null, foundDesc = '';
  for (const cand of cands.slice(0, MAX_TRY)) {
    // mỗi lần thử cần: dựng (~60 s) + đo nhanh (~20 s) + nếu còn thời gian thì đo đủ (~90 s)
    if (within(170000, T0, 450000, 30000) < 60000) { tried.push(`${cand.c.slice(0, 8)}: không chạy kịp trong giờ`); continue; }
    if (!revertInClone(clone, head, cand.c)) { tried.push(`${cand.c.slice(0, 8)} «${cand.subject.slice(0, 36)}»: KHÔNG gỡ sạch được (xung đột khi revert) — commit này không gỡ riêng được`); continue; }
    await buildIosOf(R, clone);
    const q = await quickBehaviorOf(R, clone); // chưa vào thế giới: game có là màn đầu, còn mấy gian bói
    if (!(q.gameFirst && q.halls === 0)) { tried.push(`${cand.c.slice(0, 8)} «${cand.subject.slice(0, 36)}» → ${q.gameFirst ? 'game là màn đầu' : 'game KHÔNG còn là màn đầu'} · ${q.halls === null ? 'không đọc được danh sách gian' : `còn ${q.halls}/14 gian bói`}${q.gameFirst && q.halls === 0 ? ' — hết giờ, không đo trong thế giới' : ''}`); continue; }
    if (within(110000, T0, 450000, 15000) < 45000) { tried.push(`${cand.c.slice(0, 8)} «${cand.subject.slice(0, 36)}» → 0/14 gian bói nhưng hết giờ, không đo trong thế giới được`); continue; }
    const r = await worldBehaviorOf(R, clone);
    tried.push(`${cand.c.slice(0, 8)} «${cand.subject.slice(0, 36)}» → ${worldDesc(r)}`);
    if (r.entered === true && r.gameFirst === true && r.halls === 0 && !masterAskable(r)) { found = cand; foundDesc = worldDesc(r); break; }
  }
  rep.check(!!found, 'có MỘT commit mà gỡ riêng nó ra thì: game vẫn là màn đầu, người chơi vẫn vào được thế giới, phần bói tắt hẳn như trước (0/18 gian, không gian nào còn khung hỏi thầy, lối Sổ Mệnh cũng không hỏi được)', found ? `commit ${found.c.slice(0, 8)} «${found.subject.slice(0, 70)}» (${found.files.length} tệp) → gỡ xong đo được: ${foundDesc}` : `thử ${tried.length} commit, không commit nào gỡ riêng ra cho đúng trạng thái đó — phần bật lại bói phải gom về MỘT commit, tách khỏi commit đổi vỏ app và khỏi mọi commit chỉ chạy được khi phần bói đang bật: ${tried.join(' ‖ ')}`);
});
