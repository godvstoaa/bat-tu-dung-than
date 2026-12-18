// ============================================================================
//  TEST SAVE-HEALTH — theo dõi ghi bản lưu: cờ failed, cooldown thông báo, onChange chuyển trạng thái.
//  Thuần Node, không DOM, không storage thật — module thuần: src/game/save-health.js.
//  Chạy: node scripts/test-game-save-health.mjs
//  Hợp đồng theo implementation HIỆN TẠI:
//  · write() phải trả ĐÚNG true ⇒ thành công; ném exception hoặc trả giá trị khác ⇒ thất bại.
//  · onChange bắn khi TRẠNG THÁI failed ĐỔI (false↔true) hoặc khi vẫn lỗi và vừa qua cooldown;
//    notify trong payload = "vừa qua cooldown ở lần lỗi này" (throttle), không phải "có chuyển trạng thái".
// ============================================================================
import assert from 'node:assert/strict';
import { createSaveHealth } from '../src/game/save-health.js';

let passed = 0;
const fails = [];
const test = (name, fn) => {
  try { fn(); passed++; console.log('✓', name); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
};

const ok = () => true, bad = () => false, boom = () => { throw new Error('disk full'); };
function clock(t0 = 0) { let t = t0; return { now: () => t, set: (v) => { t = v; } }; }
function events() { const ev = []; return { ev, onChange: (x) => ev.push({ ...x }) }; }

// 1) Trạng thái ban đầu: chưa lưu → failed = false, chưa đụng write
test('Khởi tạo: chưa lưu lần nào → failed = false, write chưa được gọi', () => {
  let calls = 0;
  const sh = createSaveHealth({ write: () => { calls++; return true; }, now: () => 0, cooldown: 1000 });
  assert.equal(sh.failed, false);
  assert.equal(calls, 0, 'tạo xong chưa được phép gọi write');
});

// 2) Lưu thành công liên tiếp: trả true, failed giữ false, onChange im (không chuyển trạng thái)
test('write() trả true: save() true, failed false, liên tục thành công không bắn onChange', () => {
  const { ev, onChange } = events();
  let calls = 0;
  const sh = createSaveHealth({ write: () => { calls++; return true; }, onChange, now: () => 0, cooldown: 1000 });
  assert.equal(sh.save(), true);
  assert.equal(sh.save(), true);
  assert.equal(sh.save(), true);
  assert.equal(calls, 3, 'mỗi save() gọi write() đúng một lần');
  assert.equal(sh.failed, false);
  assert.equal(ev.length, 0, `toàn thành công không được bắn onChange, đang ${JSON.stringify(ev)}`);
});

// 3) Thất bại: write trả false / ném exception / trả undefined → save() false + failed = true
test('write() trả false, ném, hay trả undefined → save() false và failed = true', () => {
  const { ev, onChange } = events();
  const sh = createSaveHealth({ write: bad, onChange, now: () => 0, cooldown: 1000 });
  assert.equal(sh.save(), false);
  assert.equal(sh.failed, true);
  assert.deepEqual(ev, [{ failed: true, notify: true }], 'lỗi đầu tiên phải bắn { failed: true, notify: true }');
  const shThrow = createSaveHealth({ write: boom, onChange: () => {}, now: () => 0, cooldown: 1000 });
  assert.equal(shThrow.save(), false, 'write ném exception → save vẫn trả false, không ném ra ngoài');
  assert.equal(shThrow.failed, true);
  const shVoid = createSaveHealth({ write: () => undefined, onChange: () => {}, now: () => 0, cooldown: 1000 });
  assert.equal(shVoid.save(), false, 'write không trả đúng true ⇒ tính là thất bại');
  assert.equal(shVoid.failed, true);
});

// 4) save thành công XÓA cờ failed + bắn onChange chuyển trạng thái true→false
test('Sau lỗi, một lần ghi thành công xóa failed và bắn onChange({ failed: false, notify: false })', () => {
  const { ev, onChange } = events();
  let good = false;
  const sh = createSaveHealth({ write: () => good, onChange, now: () => 0, cooldown: 1000 });
  sh.save(); // lỗi → { failed: true, notify: true }
  assert.equal(sh.failed, true);
  good = true;
  assert.equal(sh.save(), true);
  assert.equal(sh.failed, false, 'ghi thành công phải xóa cờ failed');
  assert.deepEqual(ev, [{ failed: true, notify: true }, { failed: false, notify: false }]);
  sh.save(); // vẫn thành công
  assert.equal(ev.length, 2, 'thành công liên tiếp không bắn thêm');
});

// 5) Cooldown mặc định 30000: lần lỗi đầu báo, lỗi lặp trong cooldown im, vừa đủ 30000 báo lại
test('Cooldown mặc định 30000: lỗi đầu notify, lỗi lặp trong 30s im, đúng biên 30000 notify lại', () => {
  const { ev, onChange } = events();
  const c = clock(0);
  const sh = createSaveHealth({ write: bad, onChange, now: c.now }); // dùng cooldown mặc định
  c.set(0); sh.save();
  assert.deepEqual(ev, [{ failed: true, notify: true }], 'lỗi đầu tiên (lastNotice = -Infinity) phải báo ngay');
  c.set(29999); sh.save();
  assert.equal(ev.length, 1, 'lỗi lặp trong cooldown không được báo lại');
  c.set(30000); sh.save();
  assert.equal(ev.length, 2, 'đúng biên now - lastNotice = cooldown (>=) phải thông báo lại');
  assert.deepEqual(ev[1], { failed: true, notify: true });
});

// 6) Timeline đầy đủ: onChange bắn theo CHUYỂN TRẠNG THÁI, notify riêng theo throttle cooldown
test('Chuyển trạng thái luôn bắn onChange; notify chỉ true khi lỗi lặp vừa qua cooldown', () => {
  const { ev, onChange } = events();
  const c = clock(0);
  let good = false;
  const sh = createSaveHealth({ write: () => good, onChange, now: c.now, cooldown: 1000 });
  c.set(0); sh.save();                    // lỗi đầu → báo
  c.set(500); sh.save();                  // vẫn lỗi, trong cooldown → im
  c.set(1000); sh.save();                 // vẫn lỗi, đủ cooldown → báo lại
  c.set(1001); good = true; sh.save();    // hồi phục → chuyển trạng thái
  c.set(1002); sh.save();                 // vẫn ok → im
  c.set(1003); good = false; sh.save();   // lỗi lại (chuyển trạng thái, chưa đủ cooldown) → bắn nhưng notify=false
  c.set(2004); sh.save();                 // vẫn lỗi, đã qua cooldown từ lần notify trước → báo lại
  assert.deepEqual(ev, [
    { failed: true, notify: true },   // t=0 lỗi đầu
    { failed: true, notify: true },   // t=1000 hết cooldown
    { failed: false, notify: false }, // t=1001 hồi phục
    { failed: true, notify: false },  // t=1003 tái lỗi — chuyển trạng thái vẫn báo dù cooldown chưa đủ
    { failed: true, notify: true },   // t=2004 lỗi lặp đủ cooldown
  ], `chuỗi sự kiện không khớp: ${JSON.stringify(ev)}`);
});

// 7) Không truyền onChange: mặc định no-op, save lỗi không làm sập
test('Không truyền onChange: mặc định no-op — save lỗi không ném', () => {
  const sh = createSaveHealth({ write: bad, now: () => 0, cooldown: 10 });
  assert.equal(sh.save(), false);
  assert.equal(sh.failed, true);
});

console.log(fails.length ? `\n${fails.length}/${passed + fails.length} test TRƯỢT:` : `\nĐã qua ${passed}/${passed + fails.length} test.`);
if (fails.length) process.exit(1);
