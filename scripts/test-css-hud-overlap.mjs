// ============================================================================
//  TEST · HUD Ở MÀN HẸP (thẻ hướng dẫn tân thủ × thẻ theo dõi × thanh HUD × bố cục điện thoại) — thuần Node, đọc nguồn.
//  Việc WORK_RULES.md §1 «HUD ở màn hẹp…» (25/11). Bắt nguồn từ hai ảnh người chơi chụp:
//    (1) thẻ hướng dẫn «Tân thủ 2/8» đè lên thẻ theo dõi «Khắc Trụ Định Thân» (saga.css chỉ ẩn thẻ theo dõi khi thẻ
//        hướng dẫn MỞ RỘNG; khi nó THU GỌN thì cả hai cùng neo ở góc trên-trái);
//    (2) điện thoại dọc: HUD thành cột dọc 233px, nút «⤒» đè chip «🔥 0», thẻ hướng dẫn chui dưới HUD
//        (game.css chỉ có bố cục một hàng ngang của desktop).
//  Phần hình học thật (toạ độ trên Chromium, cửa sổ thường + điện thoại cảm ứng, ba trạng thái thẻ hướng dẫn) nằm ở
//  output/hud-overlap-2026-11-25/verify.mjs — chạy riêng khi có bản xem trước ở 127.0.0.1. Ở đây giữ cho các quy tắc /
//  đoạn mã không bị xoá nhầm và các ngưỡng không lệch nhau.
//    node scripts/test-css-hud-overlap.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const css = read('../src/game/saga.css');
const narrow = read('../src/game/hud-narrow.css');
const ui = read('../src/game/saga-ui.js');

const results = [];
const test = (name, fn) => {
  try { fn(); results.push(true); console.log(`✓ ${name}`); }
  catch (e) { results.push(false); console.log(`✗ ${name}\n  ${String(e.message).split('\n').join('\n  ')}`); }
};
/** nội dung `{…}` của quy tắc đầu tiên có selector (có thể là danh sách) chứa `sel` */
const ruleFor = (src, sel) => {
  const i = src.indexOf(sel);
  if (i < 0) return '';
  const a = src.indexOf('{', i), b = src.indexOf('}', a);
  return src.slice(a, b + 1);
};
/** như ruleFor nhưng khớp NGUYÊN selector theo sau bởi ` {` — tránh `.hq-chip` khớp nhầm `.hq-chips` */
const ruleOf = (src, sel) => ruleFor(src, `${sel} {`);
/** nội dung của khối `@media (max-width: Npx) { … }` đầu tiên (đếm ngoặc) */
const mediaBlock = (src, px) => {
  const head = `@media (max-width: ${px}px) {`;
  const i = src.indexOf(head);
  if (i < 0) return '';
  let depth = 0;
  for (let j = src.indexOf('{', i); j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}' && --depth === 0) return src.slice(i, j + 1);
  }
  return '';
};
const NARROW_PX = 539;

// ---------------------------------------------------------------- phần 1: hai thẻ đè nhau
test('thẻ theo dõi .hq-qtrack tự ẩn khi thẻ hướng dẫn .hq-tut MỞ RỘNG (quy tắc gốc giữ nguyên)', () => {
  const r = ruleFor(css, '.hq-tut:not([hidden]):not(.mini)');
  assert.ok(r, 'thiếu quy tắc ẩn thẻ theo dõi khi .hq-tut mở rộng');
  assert.match(r, /display:\s*none\s*!important/);
});

test('thẻ theo dõi .hq-qtrack CŨNG tự ẩn khi thẻ hướng dẫn .hq-tut THU GỌN (.mini) còn hiện — hai thẻ không đè nhau', () => {
  const r = ruleFor(css, '.hq-tut.mini:not([hidden])');
  assert.ok(r, 'thiếu quy tắc ẩn thẻ theo dõi khi .hq-tut.mini còn hiện');
  assert.match(r, /display:\s*none\s*!important/, 'phải ẩn hẳn (!important) như quy tắc lúc mở rộng');
  assert.ok(css.includes('.hq-root .hq-game:has(.hq-tut.mini:not([hidden])) .hq-qtrack'), 'phủ trường hợp .hq-tut nằm trong .hq-game');
  assert.ok(css.includes('.hq-root:has(.hq-tut.mini:not([hidden])) .hq-qtrack'), 'phủ cả trường hợp .hq-tut không nằm trong .hq-game');
});

// ---------------------------------------------------------------- phần 2: thẻ hướng dẫn nằm đúng dưới HUD
test('saga-ui.js đo chiều cao THẬT của HUD rồi đặt thẻ hướng dẫn đúng dưới nó (không ghim theo ngưỡng màn hình)', () => {
  assert.match(ui, /const hudEl = hostRoot\?\.querySelector\?\.\('\.hq-hud'\)/, 'phải lấy đúng thanh HUD .hq-hud của cùng một cây');
  assert.match(ui, /const h = hudEl\?\.getBoundingClientRect\?\.\(\)\.height/, 'phải đo chiều cao thật của HUD');
  assert.match(ui, /let top = Math\.round\(h\) \+ 8;/, 'thẻ nằm cách đáy HUD 8px');
  assert.match(ui, /if \(top > 118\) tut\.style\.setProperty\('top', `\$\{top\}px`\);/, 'chỉ đặt top khi thấp hơn vị trí gốc 118px');
  assert.match(ui, /else tut\.style\.removeProperty\('top'\);/, 'màn rộng phải bỏ top nội tuyến để CSS gốc giữ nguyên dáng');
  assert.match(ui, /typeof globalThis\.ResizeObserver === 'function'/, 'phải kiểm tra ResizeObserver trước khi dùng (test thuần, trình duyệt cũ)');
  assert.match(ui, /hudObs\.observe\(hudEl\);/, 'phải theo dõi HUD đổi kích thước để đặt lại thẻ');
  assert.match(ui, /if \(tut0\) hudObs\.observe\(tut0\);/, 'phải theo dõi cả thẻ hướng dẫn (đổi mở rộng / thu gọn)');
  assert.match(ui, /globalThis\.addEventListener\('resize', placeTut\)/, 'phải đặt lại khi đổi kích thước cửa sổ (vượt ngưỡng mà HUD không đổi cao)');
});

test('bộ đo HUD được DỌN khi saga-ui dispose (không rò observer / listener)', () => {
  const i = ui.indexOf('function dispose()');
  assert.ok(i >= 0, 'thiếu dispose()');
  const body = ui.slice(i, ui.indexOf('\n  }\n', i));
  assert.match(body, /hudObs\?\.disconnect\?\.\(\)/, 'dispose() phải ngắt ResizeObserver của HUD');
  assert.match(body, /globalThis\.removeEventListener\?\.\('resize', placeTut\)/, 'dispose() phải gỡ listener resize');
});

// ---------------------------------------------------------------- phần 3: bố cục điện thoại (hud-narrow.css)
test('ngưỡng màn hẹp khớp nhau: @media của hud-narrow.css = NARROW_PX của saga-ui.js = 539', () => {
  assert.match(narrow, new RegExp(`@media \\(max-width: ${NARROW_PX}px\\) \\{`), `hud-narrow.css phải có khối @media (max-width: ${NARROW_PX}px)`);
  assert.match(ui, new RegExp(`const NARROW_PX = ${NARROW_PX};`), `saga-ui.js phải dùng NARROW_PX = ${NARROW_PX}`);
  assert.match(ui, /\(globalThis\.innerWidth \|\| 0\) <= NARROW_PX\) top = Math\.round\(h\) \+ 8 \+ 112 \+ 8;/, 'thẻ thu gọn (banner toàn bề rộng) phải nằm DƯỚI la bàn: HUD + 8 + 112 + 8');
});

test('hud-narrow.css được nạp: @import đứng trước mọi quy tắc của saga.css (nạp sau game.css)', () => {
  const firstRule = css.search(/^[^\s@\/][^{]*\{/m); // dòng đầu tiên là selector (không phải chú thích / @import)
  const at = css.indexOf("@import './hud-narrow.css';");
  assert.ok(at >= 0, "saga.css phải có `@import './hud-narrow.css';` (tạm — việc khác đang giữ mount.js, xem WORK_RULES §3)");
  assert.ok(firstRule < 0 || at < firstRule, '@import phải đứng trước mọi quy tắc của saga.css');
});

test('điện thoại ≤ 539px: HUD xuống hàng — .hq-id chiếm trọn hàng đầu, nút biểu tượng rơi xuống hàng sau sát phải', () => {
  const b = mediaBlock(narrow, NARROW_PX);
  assert.ok(b, 'thiếu khối @media 539px');
  const hud = ruleOf(b, '.hq-root .hq-game .hq-hud');
  assert.match(hud, /flex-wrap:\s*wrap/, '.hq-hud phải cho xuống hàng');
  assert.match(hud, /justify-content:\s*flex-end/, 'nút biểu tượng phải nằm sát phải');
  assert.match(ruleOf(b, '.hq-root .hq-game .hq-id'), /flex:\s*1 1 100%/, '.hq-id phải chiếm trọn bề rộng (hết cảnh bị 5 nút bóp thành cột hẹp)');
  assert.match(ruleOf(b, '.hq-root .hq-game .hq-chip'), /white-space:\s*nowrap/, 'chip không được tách dòng');
});

test('điện thoại ≤ 539px: tên người chơi không bị khoá 96px nữa — một dòng, dài thì rút gọn', () => {
  const b = mediaBlock(narrow, NARROW_PX);
  const who = ruleOf(b, '.hq-root .hq-game .hq-who');
  assert.match(who, /flex-wrap:\s*nowrap/, '.hq-who phải trên một dòng');
  assert.match(who, /overflow:\s*hidden/, '.hq-who phải cắt phần tràn');
  const name = ruleOf(b, '.hq-root .hq-game .hq-who > span[data-hq-no-i18n]');
  assert.match(name, /max-width:\s*none/, 'bỏ giới hạn 96px của titles.css');
  assert.match(name, /text-overflow:\s*ellipsis/, 'tên dài thì rút gọn bằng dấu …');
  assert.match(name, /min-width:\s*0/, 'phải cho co lại');
});

test('điện thoại ≤ 539px: trạng thái trực tuyến là chấm màu trong CẢ dải (chữ đổi rộng 91–108px sẽ làm HUD nhảy cao)', () => {
  const b = mediaBlock(narrow, NARROW_PX);
  assert.match(ruleOf(b, '.hq-root .hq-game .hq-chip.hq-online'), /font-size:\s*0/, 'trong dải ≤ 539px chữ phải thu thành chấm');
  assert.match(b, /\.hq-root \.hq-game \.hq-chip\.hq-online::before\s*\{\s*content:\s*'●'/);
  const all = narrow.match(/\.hq-root \.hq-game \.hq-chip\.hq-online \{/g) || [];
  assert.equal(all.length, 1, 'quy tắc chấm chỉ xuất hiện MỘT lần — không được tách nửa dải (chấm chỉ tới 399px thì 400–459px lúc vừa lúc tràn)');
});

test('điện thoại ≤ 539px: thẻ hướng dẫn THU GỌN là dải banner toàn bề rộng (không còn khối cao chen góc trái)', () => {
  const b = mediaBlock(narrow, NARROW_PX);
  const mini = ruleOf(b, '.hq-root .hq-game .hq-tut.mini');
  assert.match(mini, /display:\s*flex/, 'tiêu đề và nút nằm cạnh nhau');
  assert.match(mini, /width:\s*auto/);
  assert.match(mini, /left:\s*10px/);
  assert.match(mini, /right:\s*10px/, 'toàn bề rộng trừ hai lề 10px');
  const title = ruleOf(b, '.hq-root .hq-game .hq-tut.mini .hq-tut-title');
  assert.match(title, /-webkit-line-clamp:\s*2/, 'tiêu đề tối đa 2 dòng');
  assert.match(ruleOf(b, '.hq-root .hq-game .hq-tut.mini .hq-actions .hq-btn'), /width:\s*auto/, 'bỏ width 100% của game.css ở ≤ 480px');
});

const bad = results.filter((r) => !r).length;
console.log(`\ntest-css-hud-overlap: ${results.length - bad}/${results.length} đạt${bad ? ` (${bad} trượt)` : ''}`);
process.exit(bad ? 1 : 0);
