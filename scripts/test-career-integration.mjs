// ============================================================================
//  TEST CAREER-INTEGRATION — cầu nối career ↔ rooms/obstacles (phần main sở hữu).
//  Spec: docs/designs/CAREER-IMPLEMENTATION-CONTRACT.md — mục Scene contract
//  ("Scene register call owner string ('career-scene'), root") + Main bridge.
//  Phạm vi (test-writer, KHÔNG sửa implementation — implementation do main làm):
//    · setRoomExtraSpots: điểm nội thất ADDITIVE theo owner — bàn nghề career không
//      biến mất khi nội thất gốc dựng lại (setRoomSpots ghi đè base).
//    · clearRoomExtraSpots(key, owner): bỏ ĐÚNG owner đó, giữ base + owner khác.
//    · setRoomSolids refcount 2 phòng chồng ô: clear 1 phòng vẫn còn đặc (bên kia giữ),
//      clear cả hai → KHÔNG rò ô đặc; dựng lại cùng key (set đè) không nhân đếm tham chiếu.
//    · API phòng thật: roomSpecs/roomByKey/roomAtDyn trả phòng thật (getroom).
//  Chạy: node scripts/test-career-integration.mjs  (khuôn counter của test-game-save-health.mjs)
//  LƯU Ý: rooms.js/obstacles.js dùng Map singleton cấp module — mỗi test dùng key riêng
//  và dọn dẹp trong finally để không nhuốm lẫn nhau.
// ============================================================================
import assert from 'node:assert/strict';
import * as R from '../src/game/rooms.js';
import * as O from '../src/game/obstacles.js';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('✓', name); }
  catch (e) { failed++; console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
};

// key test riêng nominal-space 'career:t:*' — không đụng key thật ('shop:*', 'est:*', miếu)
let seq = 0;
const tkey = () => `career:t:x${++seq}`;
const ownerCareer = 'career-scene'; // đúng owner string hợp đồng Scene bắt buộc đăng ký

// ===========================================================================
//  1) ROOM SPOTS — bàn nghề career là phần BỔ SUNG theo owner
// ===========================================================================

test('roomSpots: extra spots của owner được CỘNG thêm vào base (không đè mất base)', () => {
  const k = tkey();
  const cleanup = () => { R.clearRoomSpots(k); R.clearRoomExtraSpots(k, ownerCareer); R.clearRoomExtraSpots(k, 'interior'); };
  cleanup();
  try {
    const base = [{ id: 'counter', kind: 'shop', name: 'Quầy', x: 1, z: 1, r: 1.2 }];
    R.setRoomSpots(k, base);
    assert.deepEqual(R.roomSpots(k), base, 'chưa có extra → đúng base');
    const career = [{ id: 'cq-bench-kitchen', kind: 'career', name: 'Bàn bếp', verb: 'Nghề', x: 2, z: 2, r: 1.2 }];
    R.setRoomExtraSpots(k, ownerCareer, career);
    const merged = R.roomSpots(k);
    assert.equal(merged.length, base.length + career.length, `phải gộp base + career (nhận ${merged.length})`);
    for (const b of base) assert.ok(merged.includes(b), `mất điểm base "${b.id}" sau khi career thêm vào`);
    for (const c of career) assert.ok(merged.includes(c), `mất điểm career "${c.id}"`);
  } finally { cleanup(); }
});

test('nội thất dựng lại (setRoomSpots đè base) KHÔNG xóa bàn nghề của career-scene', () => {
  const k = tkey();
  const cleanup = () => { R.clearRoomSpots(k); R.clearRoomExtraSpots(k, ownerCareer); };
  cleanup();
  try {
    R.setRoomSpots(k, [{ id: 'old-counter', x: 1, z: 1 }]);
    const career = [{ id: 'cq-bench', kind: 'career', x: 2, z: 2, r: 1.2 }];
    R.setRoomExtraSpots(k, ownerCareer, career);
    R.setRoomSpots(k, [{ id: 'new-counter-v2', x: 1.5, z: 1 }]); // rebuild nội thất
    const merged = R.roomSpots(k);
    assert.ok(merged.some((s) => s.id === 'cq-bench'), 'rebuild base phải giữ career extra');
    assert.ok(merged.some((s) => s.id === 'new-counter-v2'), 'base mới phải có mặt');
    assert.ok(!merged.some((s) => s.id === 'old-counter'), 'base cũ phải bị thay, không cộng dồn');
    assert.equal(merged.length, 2, `đúng 1 base mới + 1 career — nhận ${merged.length}`);
  } finally { cleanup(); }
});

test('clearRoomExtraSpots: bỏ ĐÚNG owner chỉ định, giữ base và owner khác', () => {
  const k = tkey();
  const cleanup = () => { R.clearRoomSpots(k); R.clearRoomExtraSpots(k, ownerCareer); R.clearRoomExtraSpots(k, 'interior'); };
  cleanup();
  try {
    const base = [{ id: 'base-1', x: 0, z: 0 }];
    R.setRoomSpots(k, base);
    const career = [{ id: 'cq-a', kind: 'career', x: 2, z: 2 }];
    const interior = [{ id: 'int-sofa', x: 3, z: 3 }];
    R.setRoomExtraSpots(k, ownerCareer, career);
    R.setRoomExtraSpots(k, 'interior', interior);
    R.clearRoomExtraSpots(k, 'interior'); // bỏ owner kia
    let merged = R.roomSpots(k);
    assert.ok(merged.some((s) => s.id === 'cq-a'), 'career phải còn sau khi bỏ interior');
    assert.ok(!merged.some((s) => s.id === 'int-sofa'), 'interior phải được bỏ');
    assert.ok(merged.some((s) => s.id === 'base-1'), 'base giữ nguyên');
    R.clearRoomExtraSpots(k, ownerCareer);
    merged = R.roomSpots(k);
    assert.deepEqual(merged, base, 'hết owner extra → roomSpots về đúng base');
    R.clearRoomExtraSpots(k, ownerCareer); // clear lại lần nữa — idempotent, không ném
    assert.deepEqual(R.roomSpots(k), base, 'clear hai lần vẫn ổn');
  } finally { cleanup(); }
});

test('clearRoomExtraSpots owner chưa từng đăng ký: không ném, base nguyên vẹn', () => {
  const k = tkey();
  const cleanup = () => R.clearRoomSpots(k);
  cleanup();
  try {
    const base = [{ id: 'b', x: 0, z: 0 }];
    R.setRoomSpots(k, base);
    R.clearRoomExtraSpots(k, 'owner-ma'); // chưa tồn tại
    assert.deepEqual(R.roomSpots(k), base, 'clear owner lạ không được đụng base');
    R.setRoomExtraSpots(k, ownerCareer, []); // list rỗng = xóa owner, không thêm gì
    assert.deepEqual(R.roomSpots(k), base, 'set extra list rỗng không được sinh điểm ảo');
  } finally { cleanup(); }
});

test('roomSpots trả mảng MỚI mỗi lần gọi — đột biến mảng trả về không corrupt trạng thái (không rò tham chiếu)', () => {
  const k = tkey();
  const cleanup = () => { R.clearRoomSpots(k); R.clearRoomExtraSpots(k, ownerCareer); };
  cleanup();
  try {
    R.setRoomSpots(k, [{ id: 'b1', x: 0, z: 0 }]);
    R.setRoomExtraSpots(k, ownerCareer, [{ id: 'cq-x', kind: 'career', x: 5, z: 5 }]);
    const first = R.roomSpots(k);
    const n1 = first.length;
    first.push({ id: 'rác', x: 99, z: 99 });
    first.length = 0;
    const second = R.roomSpots(k);
    assert.equal(second.length, n1, 'mutate mảng trả về không được ảnh hưởng lần đọc sau');
    assert.ok(second.some((s) => s.id === 'cq-x') && second.some((s) => s.id === 'b1'), 'dữ liệu nội bộ nguyên vẹn');
  } finally { cleanup(); }
});

// ===========================================================================
//  2) ROOM SOLIDS — refcount 2 phòng chồng ô, không rò ô đặc
// ===========================================================================

// vùng thử (2000,2000) xa khu xây dựng tĩnh (đã probe: solidAt=false trước khi test)
const OBB_FULL = { x: 2000, z: 2000, hw: 1.2, hd: 1.2, ry: 0 };
const OBB_A = { x: 2000, z: 2000, hw: 1.2, hd: 1.2, ry: 0 };
const OBB_B = { x: 2001, z: 2000, hw: 1.2, hd: 1.2, ry: 0 };
const P_FULL = [2000, 2000];      // trong cả FULL/A/B
const P_A = [1999.3, 2000];       // chỉ trong A (tâm ô 0.5m tại 1999.25 nằm trong A, ngoài B)
const P_B = [2001.7, 2000];       // chỉ trong B (tâm ô tại 2001.75 nằm trong B, ngoài A)
const P_OVER = [2000.5, 2000];    // chồng A∩B (tâm ô tại 2000.25 nằm trong cả A lẫn B)
const sweepNotSolid = (x0, x1, z0, z1) => {
  for (let x = x0; x <= x1; x += 0.25) for (let z = z0; z <= z1; z += 0.25) {
    assert.ok(!O.solidAt(x, z), `ô còn đặc sau khi clear cả hai tại (${x.toFixed(2)},${z.toFixed(2)}) — RÒ ô va chạm`);
  }
};

test('setRoomSolids: hai phòng cùng key ô chồng nhau — clear MỘT phòng vẫn còn đặc (bên kia giữ)', () => {
  const ka = tkey(), kb = tkey();
  const cleanup = () => { O.clearRoomSolids(ka); O.clearRoomSolids(kb); };
  cleanup();
  try {
    assert.equal(O.solidAt(...P_FULL), false, 'điểm thử phải trống trước khi đặt (điều kiện tiền đề)');
    O.setRoomSolids(ka, [OBB_FULL]);
    assert.equal(O.solidAt(...P_FULL), true, 'sau set phòng A phải đặc');
    O.setRoomSolids(kb, [OBB_FULL]); // phòng B phủ ĐÚNG các ô của A
    O.clearRoomSolids(ka);           // A dọn — B vẫn giữ
    assert.equal(O.solidAt(...P_FULL), true, 'clear một owner KHÔNG được làm mất đặc của owner còn lại (refcount)');
    O.clearRoomSolids(kb);
    sweepNotSolid(1998.7, 2001.3, 1998.7, 2001.3); // clear cả hai → không rò
  } finally { cleanup(); }
});

test('setRoomSolids: chồng MỘT PHẦN ô — clear A mất đúng ô của A, giữ ô chung + ô của B', () => {
  const ka = tkey(), kb = tkey();
  const cleanup = () => { O.clearRoomSolids(ka); O.clearRoomSolids(kb); };
  cleanup();
  try {
    O.setRoomSolids(ka, [OBB_A]);
    O.setRoomSolids(kb, [OBB_B]);
    assert.equal(O.solidAt(...P_A), true, 'ô chỉ thuộc A phải đặc');
    assert.equal(O.solidAt(...P_OVER), true, 'ô chồng phải đặc');
    assert.equal(O.solidAt(...P_B), true, 'ô chỉ thuộc B phải đặc');
    O.clearRoomSolids(ka);
    assert.equal(O.solidAt(...P_A), false, 'ô riêng của A phải trống sau clear A');
    assert.equal(O.solidAt(...P_OVER), true, 'ô chồng phải còn — B đang giữ');
    assert.equal(O.solidAt(...P_B), true, 'ô riêng của B phải còn');
    O.clearRoomSolids(kb);
    sweepNotSolid(1998.7, 2002.3, 1998.7, 2001.3); // KHÔNG rò sau khi cả hai clear
  } finally { cleanup(); }
});

test('setRoomSolids: set ĐÈ cùng key (rebuild nội thất) không nhân đếm — clear một lần là đủ', () => {
  const k = tkey();
  const cleanup = () => O.clearRoomSolids(k);
  cleanup();
  try {
    O.setRoomSolids(k, [OBB_FULL]);
    O.setRoomSolids(k, [OBB_FULL]); // dựng lại — phải thay, không cộng dồn refcount
    assert.equal(O.solidAt(...P_FULL), true, 'sau rebuild vẫn đặc');
    O.clearRoomSolids(k);
    sweepNotSolid(1998.7, 2001.3, 1998.7, 2001.3); // clear MỘT lần phải sạch hẳn (không leak đếm dư)
  } finally { cleanup(); }
});

test('clearRoomSolids key chưa từng set / set list rỗng: không ném, không sinh ô', () => {
  const k = tkey();
  O.clearRoomSolids(k); // chưa từng có — không ném
  O.setRoomSolids(k, []); // rỗng
  O.clearRoomSolids(k);
  assert.equal(O.solidAt(...P_FULL), false, 'không được sinh ô đặc nào');
});

// ===========================================================================
//  3) API phòng thật (getroom) — roomSpecs/roomByKey/roomAtDyn trả phòng THẬT
// ===========================================================================

test('roomSpecs/roomByKey: tra phòng thật theo key đúng, có origin/w/d', () => {
  const specs = R.roomSpecs();
  assert.ok(Array.isArray(specs) && specs.length > 0, 'roomSpecs phải trả danh sách phòng thật');
  const first = specs[0];
  assert.ok(first && first.key, 'phòng thật phải có key');
  const got = R.roomByKey(first.key);
  assert.ok(got, 'roomByKey phải tìm được phòng thật');
  assert.equal(got.key, first.key);
  assert.ok(got.origin && Number.isFinite(got.origin.x) && Number.isFinite(got.origin.z), 'phòng phải có origin mét thế giới');
  assert.ok(got.w > 0 && got.d > 0, `phòng phải có w/d > 0 — ${JSON.stringify({ w: got.w, d: got.d })}`);
  assert.equal(R.roomByKey('career:t:khong-ton-tai'), null, 'key lạ → null');
});

test('roomAtDyn: điểm giữa phòng thật trả ĐÚNG phòng đó (getroom theo toạ độ)', () => {
  const specs = R.roomSpecs();
  const room = specs.find((r) => r.w >= 10 && r.d >= 10) || specs[0];
  const cx = room.origin.x, cz = room.origin.z;
  const got = R.roomAtDyn(cx, cz);
  assert.ok(got, `roomAtDyn giữa phòng ${room.key} phải trả phòng`);
  assert.equal(got.key, room.key, `roomAtDyn trả sai phòng: ${got.key} ≠ ${room.key}`);
  const outside = R.roomAtDyn(cx, room.origin.z + room.d / 2 + 6);
  assert.ok(!outside || outside.key !== room.key, 'ngoài khung phòng (dư 6 m) không được trả phòng này');
});

test('roomSpots trên phòng THẬT: đọc được (rỗng hoặc có), career extra gắn lên phòng thật được', () => {
  const room = R.roomSpecs()[0];
  const k = room.key;
  const before = R.roomSpots(k);
  const baseList = before.slice();
  const minBaseD = baseList.reduce((m, s) => Math.min(m, Math.hypot(s.x - room.origin.x, s.z - room.origin.z)), Infinity);
  const career = [{ id: 'cq-bench-real', kind: 'career', name: 'Bàn nghề', x: room.origin.x, z: room.origin.z, r: 1.2 }];
  R.setRoomExtraSpots(k, ownerCareer, career);
  try {
    const merged = R.roomSpots(k);
    assert.equal(merged.length, baseList.length + 1, 'phòng thật phải nhận thêm đúng 1 điểm career');
    assert.ok(merged.some((s) => s.id === 'cq-bench-real'), 'điểm career phải hiện trong phòng thật');
    const near = R.spotNear(room.origin.x, room.origin.z);
    assert.ok(near, 'spotNear phải tìm được điểm tại chính giữa phòng');
    if (minBaseD > 0) {
      assert.equal(near && near.id, 'cq-bench-real', `spotNear điểm giữa phòng phải ra bàn career (khoảng cách 0) — nhận ${JSON.stringify(near && near.id)}`);
    }
  } finally {
    R.clearRoomExtraSpots(k, ownerCareer);
    assert.equal(R.roomSpots(k).length, baseList.length, 'dọn xong phòng thật phải về nguyên trạng');
  }
});

// --- tổng -------------------------------------------------------------------
const total = passed + failed;
console.log(failed === 0
  ? `\n✅ Đã qua ${passed}/${total} test career-integration.`
  : `\n✗ ${failed}/${total} test career-integration TRƯỢT (xem ✗ ở trên — KHÔNG vá implementation, báo main).`);
if (failed) process.exit(1);
