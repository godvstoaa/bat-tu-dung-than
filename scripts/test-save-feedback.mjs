// ============================================================================
//  TEST H3 — SAVE-FAIL FEEDBACK: setItem ném lỗi ⇒ tín hiệu fail PHẢI lên UI.
//  main.js cần DOM/three.js nên không import được trong Node — phần hành vi chạy trên
//  module thuần (state.js THẬT + save-health.js THẬT, cùng hợp đồng với nhánh inline
//  của main.js); phần gắn nối chỉ kiểm bằng hook hẹp (vị trí hợp đồng, không so regex cả hàm).
//  Chạy: node scripts/test-save-feedback.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../src/game/state.js';
import { createSaveHealth } from '../src/game/save-health.js';

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('✓', name); } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } };
const mainSrc = readFileSync(new URL('../src/game/main.js', import.meta.url), 'utf8');
const accUiSrc = readFileSync(new URL('../src/game/account-ui.js', import.meta.url), 'utf8');

function memStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}

// --- hành vi trên state.js: hợp đồng boolean + dấu savedAt ----------------------------------------------------
test('hành vi: setItem ném ⇒ saveState trả false, savedAt KHÔNG được gán, giá trị cũ còn nguyên (setItem nguyên tử)', () => {
  const good = memStore();
  const s = S.createState();
  s.phucKhi = 11;
  assert.equal(S.saveState(s, good), true, 'lưu khoẻ trả true');
  const savedAtOk = s.savedAt;
  assert.ok(typeof savedAtOk === 'number', 'lưu ok gán savedAt (stamp bản máy)');
  const before = good.getItem(S.KEY);
  const failing = { getItem: good.getItem, setItem: () => { throw new Error('QuotaExceeded'); }, removeItem: good.removeItem };
  const s2 = S.loadState(good);
  s2.phucKhi = 22;
  assert.equal(S.saveState(s2, failing), false, 'setItem ném ⇒ trả false (contract boolean đã có — giữ nguyên)');
  assert.equal(s2.savedAt, savedAtOk, 'fail ⇒ không được đóng dấu savedAt mới như thể đã lưu');
  assert.equal(good.getItem(S.KEY), before, 'giá trị cũ trên đĩa chưa bị đè');
});

// --- hành vi trên save-health.js: cùng hợp đồng báo fail với nhánh save() của main.js ------------------------
test('save-health: lần đầu fail ⇒ onChange({failed:true, notify:true}); fail dồn tiếp trong cooldown KHÔNG event mới', () => {
  let t = 100000;
  const events = [];
  const h = createSaveHealth({ write: () => false, onChange: (e) => events.push(e), now: () => t, cooldown: 30000 });
  assert.equal(h.failed, false);
  assert.equal(h.save(), false, 'write() trả false ⇒ save trả false');
  assert.deepEqual(events, [{ failed: true, notify: true }], 'lần đầu fail phải báo event kèm cờ notify');
  assert.equal(h.failed, true);
  t += 1000; // vẫn trong cooldown 30s
  assert.equal(h.save(), false);
  assert.equal(events.length, 1, 'fail liên tiếp trong cooldown: trạng thái giữ, không spam event');
});

test('save-health: quá cooldown fail lại ⇒ notify lần nữa; MỘT lần ghi thành công ⇒ failed=false (chip tắt)', () => {
  let t = 200000, ok = false;
  const events = [];
  const h = createSaveHealth({ write: () => ok, onChange: (e) => events.push(e), now: () => t, cooldown: 30000 });
  h.save(); // fail đầu (event notify)
  t += 31000; h.save(); // quá cooldown ⇒ notify lần nữa
  assert.deepEqual(events, [{ failed: true, notify: true }, { failed: true, notify: true }], 'throttle theo cooldown, không nhầm với steady-state');
  ok = true; t += 1000;
  assert.equal(h.save(), true);
  assert.deepEqual(events[2], { failed: false, notify: false }, 'thành công ⇒ chuyển trạng thái failed=false, không notify');
  assert.equal(h.failed, false);
  t += 1000; h.save(); // khoẻ đều ⇒ không event
  assert.equal(events.length, 3, 'ok liên tiếp không phát event (không spam)');
});

test('save-health: write() NÉM cũng tính là fail (không crash), trả false và báo cùng một đường', () => {
  const events = [];
  const h = createSaveHealth({ write: () => { throw new Error('QuotaExceeded'); }, onChange: (e) => events.push(e), now: () => 5, cooldown: 1 });
  assert.equal(h.save(), false, 'throw ⇒ save false, không ném ra ngoài');
  assert.deepEqual(events, [{ failed: true, notify: true }], 'lỗi đến UI qua cùng một kênh onChange');
  assert.equal(h.failed, true);
});

// --- hook hẹp main.js: save() dẫn saveHealth từ S.saveState và truyền boolean lên caller ----------------------
test('main.js save(): gắn đúng hợp đồng — S.saveState nạp saveHealth, fail ⇒ saveFail + badge, save() trả boolean', () => {
  const wire = mainSrc.indexOf('createSaveHealth({ write: () => S.saveState(state, storage)');
  assert.ok(wire >= 0, 'saveHealth phải nạp bằng chính boolean của S.saveState (không gọi bỏ qua)');
  const onChange = mainSrc.indexOf('saveFail = failed; saveBadge(failed);', wire);
  assert.ok(onChange > wire, 'onChange phải phản chiếu failed vào saveFail + badge (bền tới khi MỘT save ok)');
  assert.ok(mainSrc.includes('if (notify) toast('), 'báo động throttle qua notify phải đổ ra toast');
  const saveFn = mainSrc.indexOf('const ok = saveHealth.save();', onChange);
  assert.ok(saveFn > onChange, 'save() phải NHẬN boolean của saveHealth.save()');
  assert.ok(mainSrc.includes('if (ok && !localOnly) account.touch();'), 'chỉ touch() khi ghi THẬT sự thành công');
  assert.ok(mainSrc.includes("'hq-savefail'"), 'badge bền có node riêng (hq-savefail) để chip không tự biến mất');
});

// --- hook hẹp account-ui.js: nhánh «Chưa lưu được lần cuối» theo saveFailing ----------------------------------
test('account-ui.js: trạng thái lưu có nhánh «⚠ Chưa lưu được lần cuối» khi hooks.saveFailing() true, đè nhánh «Đã lưu»', () => {
  const i = accUiSrc.indexOf('saveFailing');
  assert.ok(i >= 0, 'accountBody nhận hooks.saveFailing từ main.js');
  const line = accUiSrc.slice(accUiSrc.lastIndexOf('<p class="hq-sub">', i), accUiSrc.indexOf('</p>', i));
  assert.ok(line.includes('Chưa lưu được lần cuối'), 'nhánh fail phải hiện câu Chưa lưu được lần cuối');
  assert.ok(line.indexOf('saveFailing') < line.indexOf('acc.synced'), 'saveFailing đứng TRƯỚC acc.synced — fail luôn đè «Đã lưu»');
});

console.log(passed === 6 ? `\n✅ ${passed}/6 save-feedback` : `\n${6 - passed} test TRƯỢT (xem ✗ trên)`);
