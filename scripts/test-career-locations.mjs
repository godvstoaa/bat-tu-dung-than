// ============================================================================
//  TEST CAREER-LOCATIONS — toạ độ 6 bàn nghề + trạm giao hàng, an toàn trước khi world3D dựng.
//  Spec: docs/designs/CAREER-IMPLEMENTATION-CONTRACT.md (Scene/Main bridge: "Controller determines
//        location", "expose targets/location+footprint plan to main") + bảng thực thi Q05/Q07 anchors.
//  Phạm vi (test-writer, KHÔNG sửa implementation — locations.js do main sở hữu):
//    · đủ 10 toạ độ (6 bàn nghề + 3 trạm delivery + stage-rear), số học finite, alias đúng.
//    · footprint các sân mở (delivery ×3, stage) quét lưới đúng spec: KHÔNG điểm nào nằm trong
//      lô nhà city4 (đã xoay ry, đệm 1.4 m, dùng h.w/h.d theo trục LOCAL), không blockedByBuilding,
//      nền sát phẳng (|h − base| ≤ 0.4), đứng chân không bị chặn.
//    · REGRESSION "checkpoint trong nhà": blockedByBuilding trước builder KHÔNG thấy nhà lazy
//      (chứng minh bằng nhà thật quanh điểm nghề) — therefore lưới check polygon là ranh giới duy
//      nhất; mọi điểm nghề phải qua lưới đó. Không clearRect xoá sạch nhà có sẵn (solidCount không đổi).
//    · đường đi cơ sở qua world.findPath (toạ độ ô, trước world3D): dock→3 trạm, Ca Đài→stage/rear.
//    · kitchen nằm vùng rìa thế giới (heightAt −70, không platform) → chỉ dựng khi jobplaces3d:
//      ghi nhận như marker thiết kế, KHÔNG assert đi bộ được trước 3D.
//  Chạy: node scripts/test-career-locations.mjs  (khuôn counter của test-game-save-health.mjs)
// ============================================================================
import assert from 'node:assert/strict';

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log('✓', name); }
  catch (e) { failed++; console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
};

import { careerLocations, locationFor, workbenchLocation } from '../src/game/career/locations.js';
import { allHouses, isRemoved } from '../src/game/city4.js';
import { roomByKey, roomAtDyn, roomWorkArea } from '../src/game/rooms.js';
import { dockById } from '../src/game/boats.js';
import { heightAt, WATER } from '../src/game/terrain.js';
import { blockedByBuilding, blockedStatic, platformTop, solidCount } from '../src/game/obstacles.js';
import { DISTRICTS, guaById, toWorld } from '../src/game/batquai.js';
import { toTile } from '../src/game/court.js';
import * as CONTENT from '../src/game/career/content.js';
import * as WORLD from '../src/game/world.js';

// Chụp TRƯỚC khi careerLocations() chạy lần đầu — bằng chứng "không blanket clearRect"
const SOLID_BEFORE = solidCount();

const clone = (x) => JSON.parse(JSON.stringify(x));
const finite = (n) => typeof n === 'number' && Number.isFinite(n);
/** đúng predicate lô nhà của spec (locations.js): xoay ry, đệm 1.4 m, h.w/h.d theo trục LOCAL */
function insidePlot(px, pz, houses) {
  return houses.some((h) => {
    const c = Math.cos(h.ry), s = Math.sin(h.ry), dx = px - h.x, dz = pz - h.z;
    return Math.abs(c * dx - s * dz) < h.w / 2 + 1.4 && Math.abs(s * dx + c * dz) < h.d / 2 + 1.4;
  });
}
/** nhà city4 chưa bị dỡ trong bán kính 125 m quanh điểm (same filter như spec) */
const housesNear = (x, z) => allHouses().filter((h) => !isRemoved(h.id) && Math.hypot(h.x - x, h.z - z) < 125);
/** lưới footprint đúng spec: dx −size/2…size/2 bước 1.5, dz −3.3…4.8 bước 1.5 */
function footprintGrid(loc, size) {
  const pts = [];
  for (let dx = -size / 2; dx <= size / 2; dx += 1.5) for (let dz = -3.3; dz <= 4.8; dz += 1.5) {
    pts.push({ x: loc.x + dx, z: loc.z + dz });
  }
  return pts;
}

// ===========================================================================
//  1) Cấu trúc toạ độ — đủ 10 điểm, số finite, alias, cache
// ===========================================================================

test('careerLocations: đủ 10 khóa (6 bàn nghề + 3 trạm delivery + stage-rear)', () => {
  const L = careerLocations();
  assert.deepEqual([...Object.keys(L)].sort(),
    ['delivery', 'delivery-checkpoint', 'delivery-end', 'delivery-start', 'joinery', 'kitchen', 'ledger', 'scribe', 'stage', 'stage-rear'].sort(),
    `khóa sai — ${JSON.stringify(Object.keys(L))}`);
  for (const [k, loc] of Object.entries(L)) {
    for (const f of ['x', 'y', 'z', 'ry']) assert.ok(finite(loc[f]), `${k}.${f} phải số finite — ${JSON.stringify(loc[f])}`);
    assert.ok(finite(loc.standing?.x) && finite(loc.standing?.z), `${k}.standing phải {x,z} finite`);
    assert.ok(typeof loc.label === 'string' && loc.label.length > 0, `${k}.label non-empty`);
  }
});

test('alias: delivery === delivery-start (cùng object); stage-rear giữ toạ độ stage, standing riêng', () => {
  const L = careerLocations();
  assert.equal(L['delivery-start'], L.delivery, 'delivery-start phải là alias của delivery');
  assert.notEqual(L['stage-rear'], L.stage, 'stage-rear là điểm riêng');
  assert.equal(L['stage-rear'].x, L.stage.x, 'stage-rear cùng tâm sân stage');
  assert.equal(L['stage-rear'].standing.x, L.stage.x);
  assert.equal(L['stage-rear'].standing.z, L.stage.z + 7.2, 'standing stage-rear = stage.z + 7.2 (hàng ghế cuối theo bảng thực thi)');
});

test('careerLocations: cached — gọi lần hai trả cùng object, không dựng lại', () => {
  const a = careerLocations();
  assert.equal(careerLocations(), a, 'lần hai phải trả đúng instance đã cache');
});

// ===========================================================================
//  2) Sáu bàn nghề khớp 8 quest — workbenchLocation/locationFor
// ===========================================================================

test('6 bàn nghề phủ 6 family: workbenchLocation(quest) trả đúng family, quest lạ rơi về kitchen', () => {
  const L = careerLocations();
  const seen = new Set();
  for (const q of CONTENT.QUESTS) {
    const loc = workbenchLocation(q);
    assert.equal(loc, L[q.family], `${q.id} family ${q.family} phải trỏ đúng toạ độ`);
    seen.add(q.family);
  }
  assert.deepEqual([...seen].sort(), ['delivery', 'joinery', 'kitchen', 'ledger', 'scribe', 'stage'],
    `6 family phải đủ — ${JSON.stringify([...seen])}`);
  assert.equal(workbenchLocation({ family: 'khong-co' }), L.kitchen, 'family lạ fallback kitchen');
});

test('locationFor theo step.location: Q05 trạm checkpoint/end, Q07 stage-rear; không có thì theo family', () => {
  const L = careerLocations();
  for (const q of CONTENT.QUESTS) for (const r of q.routes) for (const s of r.steps) {
    if (!s.location) continue;
    const loc = locationFor(q, s);
    assert.equal(loc, L[s.location], `bước ${s.id} location "${s.location}" phải resolve đúng`);
  }
  const anyStep = CONTENT.QUESTS[0].routes[0].steps[0];
  assert.equal(locationFor(CONTENT.QUESTS[0], anyStep), L[CONTENT.QUESTS[0].family], 'bước không khai location → theo family');
  assert.equal(locationFor(null, null), L.kitchen, 'fallback cuối cùng là kitchen');
});

// ===========================================================================
//  3) Delivery: ba trạm cách nhau ≥ 18 m
// ===========================================================================

test('delivery: 3 trạm (start/checkpoint/end) cách nhau tối thiểu 18 m', () => {
  const L = careerLocations();
  const pts = [L['delivery-start'], L['delivery-checkpoint'], L['delivery-end']];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const d = Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z);
    assert.ok(d >= 18, `${pts[i].label} ↔ ${pts[j].label} chỉ cách ${d.toFixed(1)} m — spec yêu cầu ≥ 18`);
  }
});

// ===========================================================================
//  4) Footprint các sân mở — finite, không nằm trong nhà, không bị chặn, nền phẳng
// ===========================================================================

const OPEN_SITES = [
  ['delivery-start', 9], ['delivery-checkpoint', 9], ['delivery-end', 9], ['stage', 10],
];

for (const [key, size] of OPEN_SITES) {
  test(`footprint ${key} (size ${size}): lưới spec không đụng lô nhà xoay ry + đệm 1.4, không blocked, nền ±0.4`, () => {
    const L = careerLocations();
    const loc = L[key];
    const houses = housesNear(loc.x, loc.z);
    for (const p of footprintGrid(loc, size)) {
      assert.ok(finite(p.x) && finite(p.z), 'sample phải finite');
      assert.equal(insidePlot(p.x, p.z, houses), false,
        `điểm footprint (${p.x.toFixed(1)},${p.z.toFixed(1)}) của ${key} nằm trong lô nhà city4 (đệm 1.4) — chỗ đặt bàn nghề đè nhà`);
      assert.equal(blockedByBuilding(p.x, p.z), false,
        `điểm footprint (${p.x.toFixed(1)},${p.z.toFixed(1)}) của ${key} bị blockedByBuilding chặn`);
      const h = platformTop(p.x, p.z) ?? heightAt(p.x, p.z);
      assert.ok(h >= 0, `điểm footprint (${p.x.toFixed(1)},${p.z.toFixed(1)}) của ${key}: nền ${h} < 0 (nước/vực)`);
      assert.ok(Math.abs(h - (loc.y - 0.025)) <= 0.4,
        `điểm footprint (${p.x.toFixed(1)},${p.z.toFixed(1)}) của ${key}: chênh nền ${Math.abs(h - (loc.y - 0.025)).toFixed(2)} > 0.4 — bàn nghề nghiêng/nước`);
    }
    // standing cũng phải thoáng
    assert.equal(blockedByBuilding(loc.standing.x, loc.standing.z), false, `${key}.standing bị chặn — người chơi không đứng chân được`);
    assert.equal(insidePlot(loc.standing.x, loc.standing.z, houses), false, `${key}.standing nằm trong lô nhà`);
  });
}

test('kitchen (bếp mỏ, đặt tay theo CMINE): footprint thoáng nhà + blocked; standing cạnh tâm ≤ 5 m', () => {
  const L = careerLocations();
  const loc = L.kitchen;
  const houses = housesNear(loc.x, loc.z);
  for (const p of footprintGrid(loc, 9)) {
    assert.equal(insidePlot(p.x, p.z, houses), false, `kitchen footprint (${p.x.toFixed(1)},${p.z.toFixed(1)}) đè lô nhà`);
    assert.equal(blockedByBuilding(p.x, p.z), false, `kitchen footprint (${p.x.toFixed(1)},${p.z.toFixed(1)}) bị chặn`);
  }
  const d = Math.hypot(loc.standing.x - loc.x, loc.standing.z - loc.z);
  assert.ok(d <= 5, `kitchen.standing cách tâm ${d.toFixed(1)} m — phải trong tầm bàn nghề`);
});

// ===========================================================================
//  5) REGRESSION "checkpoint trong nhà lazy" — lưới polygon là ranh giới duy nhất trước builder
// ===========================================================================

test('chứng minh: nhà quanh điểm nghề bị blockedStatic MÙ trước builder — polygon check là ranh giới duy nhất', () => {
  const L = careerLocations();
  const pts = [L['delivery-start'], L['delivery-checkpoint'], L['delivery-end'], L.stage];
  let houses = [];
  for (const p of pts) for (const h of housesNear(p.x, p.z)) {
    if (!houses.some((x) => x.id === h.id)) houses.push(h);
  }
  assert.ok(houses.length >= 1, 'tiền đề: phải có ít nhất một nhà city4 trong 125 m quanh điểm nghề để test có ý nghĩa');
  // positive control: predicate BẮT được tâm nhà (không phải check suông)
  for (const h of houses) {
    assert.equal(insidePlot(h.x, h.z, [h]), true, `predicate phải nhận tâm nhà ${h.id}`);
  }
  // bug cũ: blockedStatic trước builder không thấy nhà lazy — phải còn ít nhất 1 nhà như vậy
  const blind = houses.filter((h) => !blockedStatic(h.x, h.z));
  assert.ok(blind.length >= 1,
    `${houses.length} nhà quanh điểm nghề đều đã solid trước builder? Nếu đúng vậy hãy cập nhật test này — dữ liệu đã đổi`);
  // điểm career KHÔNG được nằm trong nhà nào (regression checkpoint-inside-house)
  for (const p of pts) {
    assert.equal(insidePlot(p.x, p.z, houses), false, `${p.label} nằm trong lô nhà — đúng bug checkpoint cũ`);
    assert.equal(blockedByBuilding(p.x, p.z), false, `${p.label} bị blockedByBuilding`);
  }
});

test('predicate xoay đúng ry: nhà xoay ±90° phải bị chặn theo trục LOCAL (h.w/h.d), không theo trục thế giới', () => {
  const L = careerLocations();
  const pts = [L['delivery-start'], L['delivery-checkpoint'], L['delivery-end'], L.stage];
  const rotated = [];
  for (const p of pts) for (const h of housesNear(p.x, p.z)) {
    if (Math.abs(Math.sin(h.ry)) > 0.5 && !rotated.some((x) => x.id === h.id)) rotated.push(h);
  }
  assert.ok(rotated.length >= 1, 'tiền đề: cần ít nhất một nhà XOAY gần điểm nghề (nhà thẳng không thử được ry)');
  const h = rotated[0];
  const c = Math.cos(h.ry), s = Math.sin(h.ry);
  const at = (lx, lz) => ({ x: h.x + c * lx - s * lz, z: h.z + s * lx + c * lz });
  const others = allHouses().filter((x) => !isRemoved(x.id) && x.id !== h.id);
  for (const [lx, lz, expect] of [[h.w / 2 + 0.5, 0, true], [h.w / 2 + 2.0, 0, false], [0, h.d / 2 + 0.5, true], [0, h.d / 2 + 2.0, false]]) {
    const p = at(lx, lz);
    if (insidePlot(p.x, p.z, others)) continue; // điểm thử bị nhà khác phủ — bỏ qua cho sạch
    assert.equal(insidePlot(p.x, p.z, [h]), expect,
      `nhà ${h.id} (ry=${h.ry.toFixed(2)}): offset local (${lx.toFixed(1)},${lz.toFixed(1)}) phải ${expect ? 'TRONG' : 'NGOÀI'} lô đệm 1.4`);
  }
});

// ===========================================================================
//  6) KHÔNG blanket clearRect — địa hình tĩnh không bị xoá khi giải toạ độ nghề
// ===========================================================================

test('careerLocations không đụng địa hình tĩnh: solidCount bất biến trước/sau (không clearRect nhà có sẵn)', () => {
  const L = careerLocations(); // chắc đã dựng (hoặc dựng lần đầu tại đây)
  assert.equal(solidCount(), SOLID_BEFORE, `solidCount đổi ${SOLID_BEFORE} → ${solidCount()} — có tác vụ xoá ô tĩnh khi giải toạ độ nghề`);
  careerLocations(); // gọi lại
  assert.equal(solidCount(), SOLID_BEFORE, 'gọi lại vẫn không được đụng ô tĩnh');
  assert.ok(L.kitchen && L.stage, 'toạ độ vẫn dùng được');
});

// ===========================================================================
//  7) Đường đi cơ sở (baseline, trước world3D) qua world.findPath — toạ độ ô (U = 1.6)
// ===========================================================================

const TILE_U = 1.6;
const toWorldOf = (t) => ({ x: (t.x - 10) * TILE_U, z: (t.y - 7) * TILE_U });

test('findPath baseline: dock → 3 trạm delivery đều tới được, đích không bị chặn', () => {
  const L = careerLocations();
  const dock = dockById('river_nammon');
  assert.ok(dock && finite(dock.x), 'tiền đề: bến Nam Môn phải có toạ độ');
  for (const key of ['delivery-start', 'delivery-checkpoint', 'delivery-end']) {
    const goal = L[key];
    const path = WORLD.findPath(toTile(dock.x, dock.z), toTile(goal.standing.x, goal.standing.z));
    assert.ok(Array.isArray(path) && path.length >= 1, `findPath dock→${key} rỗng — không tới được trước world3D`);
    const last = toWorldOf(path[path.length - 1]);
    const d = Math.hypot(last.x - goal.standing.x, last.z - goal.standing.z);
    assert.ok(d <= 1.0, `đích findPath ${key} lệch ${d.toFixed(2)} m khỏi standing`);
    for (const t of path) {
      const w = toWorldOf(t);
      assert.equal(blockedByBuilding(w.x, w.z), false, `đường tới ${key} vướng vật cản tại (${w.x.toFixed(1)},${w.z.toFixed(1)})`);
    }
  }
});

test('findPath baseline: Ca Đài → stage và stage → stage-rear tới được', () => {
  const L = careerLocations();
  const stageSpec = DISTRICTS.dui.buildings.find((b) => b.name === 'Ca Đài');
  assert.ok(stageSpec, 'tiền đề: DISTRICTS.dui phải có công trình Ca Đài');
  const stagePoint = toWorld(guaById('dui'), stageSpec.u, stageSpec.v);
  const pairs = [['stagePoint', stagePoint, L.stage], ['stage', L.stage, L['stage-rear']]];
  for (const [name, from, to] of pairs) {
    const path = WORLD.findPath(toTile(from.standing?.x ?? from.x, from.standing?.z ?? from.z), toTile(to.standing.x, to.standing.z));
    assert.ok(Array.isArray(path) && path.length >= 1, `findPath ${name}→${to.label} rỗng`);
    const last = toWorldOf(path[path.length - 1]);
    const d = Math.hypot(last.x - to.standing.x, last.z - to.standing.z);
    assert.ok(d <= 1.0, `đích ${name}→${to.label} lệch ${d.toFixed(2)} m`);
  }
});

test('marker thiết kế kitchen: vùng mỏ là void trước world3D (heightAt < nước, không platform) — route 3D-only', () => {
  const L = careerLocations();
  const loc = L.kitchen;
  const h = heightAt(loc.standing.x, loc.standing.z);
  const plat = platformTop(loc.standing.x, loc.standing.z);
  assert.ok(h < WATER - 1.2 && plat === null,
    `kitchen standing: heightAt ${h}, platform ${String(plat)} — nếu mỏ có nền baseline rồi thì BỎ marker này và thêm findPath cho kitchen`);
});

// ===========================================================================
//  8) Bàn nghề trong phòng (joinery/scribe/ledger) — dữ liệu phòng có sẵn ở baseline
// ===========================================================================

for (const key of ['joinery', 'scribe', 'ledger']) {
  test(`phòng ${key}: room tồn tại, standing trong phòng, workArea owner 'career' đã đăng ký`, () => {
    const L = careerLocations();
    const loc = L[key];
    assert.ok(loc.roomKey, `${key} phải có roomKey`);
    const room = roomByKey(loc.roomKey);
    assert.ok(room, `room ${loc.roomKey} phải tồn tại ở baseline`);
    const dx = Math.abs(loc.standing.x - room.origin.x), dz = Math.abs(loc.standing.z - room.origin.z);
    assert.ok(dx <= room.w / 2 - 0.3, `${key}.standing lệch trục x ${dx.toFixed(1)} — ngoài phòng (w ${room.w})`);
    assert.ok(dz <= room.d / 2 - 0.3, `${key}.standing lệch trục z ${dz.toFixed(1)} — ngoài phòng (d ${room.d})`);
    assert.equal(roomAtDyn(loc.standing.x, loc.standing.z)?.key, loc.roomKey, `standing ${key} phải nằm trong đúng phòng`);
    const area = roomWorkArea(loc.roomKey);
    assert.ok(area && area.owner === 'career', `workArea ${loc.roomKey} phải đăng ký owner 'career' — ${JSON.stringify(area)}`);
    assert.equal(loc.x, room.origin.x, `${key} tâm phải là tâm phòng`);
  });
}

// --- tổng -------------------------------------------------------------------
const total = passed + failed;
console.log(failed === 0
  ? `\n✅ Đã qua ${passed}/${total} test career-locations.`
  : `\n✗ ${failed}/${total} test career-locations TRƯỢT (xem ✗ ở trên — báo main, KHÔNG vá implementation).`);
if (failed) process.exit(1);
