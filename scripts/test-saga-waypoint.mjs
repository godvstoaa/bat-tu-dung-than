// ============================================================================
//  TEST SUITE: HÀNH TRÌNH LIÊN HOÀN — ĐỊNH TUYẾN ĐA TẦNG & CÔ LẬP TIÊN PHỦ T_NEAR
//  Chạy: node scripts/test-saga-waypoint.mjs
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ROOMS, SKY_UP, SKY_ARRIVE } from '../src/game/world.js';
import { ROOM_X0, SKY_DISTRICT } from '../src/game/terrain.js';
import { enterables, doorOfRoom } from '../src/game/homes.js';
import { roomByKey, exitOf } from '../src/game/rooms.js';
import { THIEN_THE } from '../src/game/heaven.js';
import { estateByH } from '../src/game/mansions.js';
import { MAIN_QUESTS, TIEN_PHU_BY_ELEMENT } from '../src/game/saga-data.js';
import { SAGA_CLUE_PROPS, SAGA_ROOM_EXTRA_SPOTS } from '../src/game/saga-world.js';

import {
  PORTALS,
  FIXED_ROOM_PORTALS,
  SKY_CRANE_SHUTTLES,
  TIEN_PHU_COURTYARD_ANCHORS,
  isSkyVillaRoom,
  outerSkyIslandAt,
  resolveRoomExit,
  resolveRoomDoor,
  resolveTienPhuLift,
  resolveTienPhuAnchor,
  fastTravelBlockReason,
  resolveWaypoint,
  projectToMortalMap,
  computeBearing,
  clampScreenEdge,
} from '../src/game/saga-waypoint.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// 1. Kiểm chứng 10 phòng cố định (6 điện thờ phàm giới + 4 biệt thự đảo mây)
test('All 10 fixed shrines/villas: khớp tuyệt đối world.js ROOMS & interior.js VILLA_ROOMS, ra/vào không TypeError', () => {
  const fixedKeys = Object.keys(FIXED_ROOM_PORTALS);
  assert.deepEqual(fixedKeys.sort(), [
    'chinhdien', 'daumau', 'laoquan', 'thaitue', 'vanmenh', 'vanxuong',
    'villa_daisanh', 'villa_thiendan', 'villa_thuca', 'villa_tieuquan',
  ]);

  // Đối chiếu 6 điện thờ trong world.js
  for (const r of ROOMS) {
    if (!FIXED_ROOM_PORTALS[r.id] || isSkyVillaRoom(r.id)) continue;
    const fp = FIXED_ROOM_PORTALS[r.id];
    assert.equal(fp.door.x, r.door.x, `${r.id} door.x`);
    assert.equal(fp.door.z, r.door.z, `${r.id} door.z`);
    assert.equal(fp.exit.x, r.origin.x, `${r.id} exit.x`);
    assert.equal(fp.exit.z, Math.round((r.origin.z + r.d / 2 - 1.2) * 100) / 100, `${r.id} exit.z`);
  }

  // Đối chiếu 4 tĩnh thất trên mây từ SKY_DISTRICT & mã nguồn interior.js (0 phụ thuộc virtual:model-files)
  const interiorSrc = fs.readFileSync(path.join(ROOT, 'src/game/interior.js'), 'utf8');
  const expectedVillas = [
    { id: 'villa_daisanh', isl: 'thienban', dx: -139, dz: -33, ox: ROOM_X0 + 745, d: 24 },
    { id: 'villa_thuca', isl: 'thudao', dx: 10, dz: 6, ox: ROOM_X0 + 845, d: 16 },
    { id: 'villa_thiendan', isl: 'thiendan', dx: 2, dz: -26, ox: ROOM_X0 + 955, d: 16 },
    { id: 'villa_tieuquan', isl: 'thienquan', dx: -21, dz: 12, ox: ROOM_X0 + 1045, d: 10 },
  ];
  for (const v of expectedVillas) {
    assert.ok(interiorSrc.includes(`id: '${v.id}'`), `interior.js phải định nghĩa ${v.id}`);
    const isl = SKY_DISTRICT.find((s) => s.id === v.isl);
    assert.ok(isl, `SKY_DISTRICT phải có đảo ${v.isl}`);
    const fp = FIXED_ROOM_PORTALS[v.id];
    assert.equal(fp.door.x, isl.x + v.dx, `${v.id} door.x`);
    assert.equal(fp.door.z, isl.z + v.dz, `${v.id} door.z`);
    assert.equal(fp.door.y, 460, `${v.id} door.y`);
    assert.equal(fp.door.layer, 'sky');
    assert.equal(fp.exit.x, v.ox, `${v.id} exit.x`);
    assert.equal(fp.exit.z, Math.round((v.d / 2 - 1.2) * 100) / 100, `${v.id} exit.z`);
  }

  // Kiểm tra điều hướng từ bên trong / bên ngoài cho đủ cả 10 phòng cố định
  for (const key of fixedKeys) {
    const fp = FIXED_ROOM_PORTALS[key];
    const ex = resolveRoomExit(key);
    const dr = resolveRoomDoor(key);
    assert.deepEqual(ex, fp.exit);
    assert.deepEqual(dr, fp.door);

    // Đứng trong phòng đi tới mục tiêu cùng phòng -> direct
    const sameWp = resolveWaypoint(
      { roomKey: key, x: fp.exit.x, y: 0, z: 0, label: `Bàn ${key}` },
      { playerX: fp.exit.x, playerY: 0, playerZ: 1, curRoomKey: key },
    );
    assert.equal(sameWp.stepKind, 'direct', `${key}: cùng phòng phải trả direct`);

    // Đứng trong phòng đi ra ngoài sân Sơn Môn -> exit_room (không ném TypeError!)
    const outWp = resolveWaypoint(
      { x: 3, y: 0, z: 43, layer: 'mortal', label: 'Sân Sơn Môn' },
      { playerX: fp.exit.x, playerY: 0, playerZ: 0, curRoomKey: key },
    );
    assert.equal(outWp.stepKind, 'exit_room', `${key}: đi ra ngoài phải bước qua exit_room trước`);
    assert.equal(outWp.x, fp.exit.x);
    assert.equal(outWp.z, fp.exit.z);

    // Tự suy ra curRoomKey từ tọa độ hộp phòng ngay cả khi curRoomKey === null
    const inferredWp = resolveWaypoint(
      { x: 3, y: 0, z: 43, layer: 'mortal' },
      { playerX: fp.exit.x, playerY: 0, playerZ: 0, curRoomKey: null },
    );
    assert.equal(inferredWp.stepKind, 'exit_room', `${key}: phải tự nhận diện hộp phòng khi curRoomKey=null`);

    // Đứng ngoài cùng tầng nhắm vào { roomKey: key } -> dẫn tới đúng cửa ngoài enter_room
    const outsideCtx = fp.door.layer === 'sky'
      ? { playerX: 0, playerY: 460, playerZ: 205, canFly: true }
      : { playerX: 3, playerY: 0, playerZ: 43 };
    const inWp = resolveWaypoint({ roomKey: key, label: `Vào ${key}` }, outsideCtx);
    assert.equal(inWp.stepKind, 'enter_room', `${key}: từ bên ngoài dẫn tới cửa ngoài`);
    assert.equal(inWp.x, fp.door.x);
    assert.equal(inWp.z, fp.door.z);
  }
});

// 2. Phòng động shop:* và est:*
test('Dynamic shop:* & est:* rooms: định tuyến hai chiều qua doorOfRoom và exitOf chuẩn xác', () => {
  const allEnt = enterables();
  const sampleShop = allEnt.find((e) => typeof e.key === 'string' && e.key.startsWith('shop:'));
  const sampleEst = allEnt.find((e) => typeof e.key === 'string' && e.key.startsWith('est:'));
  assert.ok(sampleShop, 'Phải tìm thấy ít nhất 1 phòng động shop:*');
  assert.ok(sampleEst, 'Phải tìm thấy ít nhất 1 phòng động est:*');

  for (const ent of [sampleShop, sampleEst]) {
    const rKey = ent.key;
    const dynRoom = roomByKey(rKey);
    const doorInfo = doorOfRoom(rKey);
    assert.ok(dynRoom && doorInfo?.door, `Phòng động ${rKey} phải có mặt bằng và cửa ngoài`);
    const expectedExit = exitOf(dynRoom);

    // Ngoài phố -> vào phòng động
    const wpEnter = resolveWaypoint(
      { roomKey: rKey, label: `Vào ${rKey}` },
      { playerX: 0, playerY: 0, playerZ: 120 },
    );
    assert.equal(wpEnter.stepKind, 'enter_room', `${rKey}: ngoài phố -> enter_room`);
    assert.equal(wpEnter.x, doorInfo.door.x);
    assert.equal(wpEnter.z, doorInfo.door.z);

    // Trong phòng động -> ra phố
    const wpExit = resolveWaypoint(
      { x: 10, y: 0, z: 96, layer: 'mortal' },
      { playerX: dynRoom.origin.x, playerY: 0, playerZ: dynRoom.origin.z, curRoomKey: rKey },
    );
    assert.equal(wpExit.stepKind, 'exit_room', `${rKey}: trong phòng -> exit_room`);
    assert.equal(wpExit.x, expectedExit.x);
    assert.equal(wpExit.z, expectedExit.z);

    // Trong phòng động nhưng curRoomKey=null -> vẫn tự suy qua roomAtDyn
    const wpExitInferred = resolveWaypoint(
      { x: 10, y: 0, z: 96, layer: 'mortal' },
      { playerX: dynRoom.origin.x, playerY: 0, playerZ: dynRoom.origin.z, curRoomKey: null },
    );
    assert.equal(wpExitInferred.stepKind, 'exit_room', `${rKey}: tự suy roomAtDyn khi curRoomKey=null`);

    // Trong phòng động -> mục tiêu cùng phòng
    const wpSame = resolveWaypoint(
      { roomKey: rKey, x: dynRoom.origin.x + 1, y: 0, z: dynRoom.origin.z - 1 },
      { playerX: dynRoom.origin.x, playerY: 0, playerZ: dynRoom.origin.z, curRoomKey: rKey },
    );
    assert.equal(wpSame.stepKind, 'direct');
  }
});

// 3. Khu mỏ dân sự CMINE <-> xe goòng (4831.6, 0, 356) <-> cửa mỏ (244, 0, 144)
test('CMINE minecart exit (4831.6, 0, 356) & lối vào cửa mỏ (244, 0, 144)', () => {
  // Đứng tại Bếp công trường (4842, 0, 354) với curRoomKey=null đi ra Đoài Cung (-120, 0, 10.8)
  const outMortal = resolveWaypoint(
    { x: -120, y: 0, z: 10.8, layer: 'mortal', label: 'Sân Ca Đài' },
    { playerX: 4842, playerY: 0, playerZ: 354, curRoomKey: null },
  );
  assert.equal(outMortal.stepKind, 'exit_cmine');
  assert.equal(outMortal.x, 4831.6);
  assert.equal(outMortal.y, 0);
  assert.equal(outMortal.z, 356);

  // Đứng tại CMINE đi lên Thiên Giới vẫn phải ra xe goòng trước, cấm chỉ xuyên 4.8km hư không!
  const outHeaven = resolveWaypoint(
    { tienPhuYong: 'Mộc' },
    { playerX: 4851, playerY: 0, playerZ: 340, curRoomKey: null },
  );
  assert.equal(outHeaven.stepKind, 'exit_cmine');
  assert.equal(outHeaven.x, 4831.6);
  assert.equal(outHeaven.z, 356);

  // Đứng trong CMINE tới điểm khác cũng trong CMINE -> direct
  const insideCmine = resolveWaypoint(
    { x: 4845, y: 0, z: 350, label: 'Kệ bếp' },
    { playerX: 4842, playerY: 0, playerZ: 354 },
  );
  assert.equal(insideCmine.stepKind, 'direct');

  // Đứng ngoài thành muốn vào Bếp công trường CMINE -> qua cửa mỏ (244, 0, 144)
  const enterCmine = resolveWaypoint(
    { x: 4842, y: 0, z: 354, label: 'Bếp công trường' },
    { playerX: 3, playerY: 0, playerZ: 43 },
  );
  assert.equal(enterCmine.stepKind, 'enter_cmine');
  assert.equal(enterCmine.x, 244);
  assert.equal(enterCmine.z, 144);
});

// 4. Khóa thụ án JAIL / MINE & fastTravelBlockReason
test('JAIL/MINE sentence lock & fastTravelBlockReason chặn vượt ngục và mang vác', () => {
  // Đang ở Thiên Lao (4506, 0, 330) hoặc servingSentence=true -> khóa cứng tại Cai Ngục
  for (const target of [
    { x: 4842, y: 0, z: 354, label: 'Bếp công trường' },
    { x: 3, y: 0, z: 43, label: 'Sân Sơn Môn' },
    { tienPhuYong: 'Hỏa' },
  ]) {
    const jailWp = resolveWaypoint(target, { playerX: 4506, playerY: 0, playerZ: 330, servingSentence: true });
    assert.equal(jailWp.stepKind, 'law_lock');
    assert.equal(jailWp.x, 4506);
    assert.equal(jailWp.z, 343);
  }

  // Đang thụ án khổ sai tại mỏ đá MINE (4736, 0, 340) -> khóa cứng tại Giám Mỏ
  const mineWp = resolveWaypoint(
    { x: 3, y: 0, z: 43 },
    { playerX: 4736, playerY: 0, playerZ: 340, servingSentence: true, sentenceKind: 'mine' },
  );
  assert.equal(mineWp.stepKind, 'law_lock');
  assert.equal(mineWp.x, 4736);
  assert.equal(mineWp.z, 372.2);

  // fastTravelBlockReason bao phủ đủ 5 cờ khóa
  assert.equal(fastTravelBlockReason({}), null);
  assert.ok(fastTravelBlockReason({ servingLaw: true })?.includes('thụ án'));
  assert.ok(fastTravelBlockReason({ servingSentence: true })?.includes('thụ án'));
  assert.ok(fastTravelBlockReason({ workCarrying: true })?.includes('mang hàng'));
  assert.ok(fastTravelBlockReason({ careerCarrying: true })?.includes('mang hàng'));
  assert.ok(fastTravelBlockReason({ waterCarrying: true })?.includes('mang hàng'));
  assert.ok(fastTravelBlockReason({ aboardBoat: true })?.includes('thuyền'));
});

// 5. Chuyển tiếp từ trong inSkyVilla -> Đảo Nổi khác / Phàm Giới / Thiên Giới (chống lỗi C-B-R1)
test('inSkyVilla -> Sky/Mortal/Heaven: xét inSkyVilla trước inRoomStrip, tuyệt đối không trỏ nhầm xuống Vân Thang đất liền', () => {
  // Đứng trong villa_daisanh (x=5091 > 4306, y=0) muốn sang Thư Các Đảo Nổi (villa_thuca)
  const skyToSky = resolveWaypoint(
    { roomKey: 'villa_thuca', label: 'Thư Các Trời' },
    { playerX: 5091, playerY: 0, playerZ: 2, curRoomKey: 'villa_daisanh' },
  );
  assert.equal(skyToSky.stepKind, 'exit_room');
  assert.equal(skyToSky.layer, 'sky', 'Bước ra từ villa_daisanh phải ở tầng sky, cấm rớt về Vân Thang phàm giới');
  assert.equal(skyToSky.x, 5091);
  assert.equal(skyToSky.z, 10.8);

  // Đứng trong villa_thuca đi về Phàm Giới: Bước 1 ra cửa phòng đảo mây -> Bước 2 hạ Vân Thang (0, 460, 245)
  const step1 = resolveWaypoint(
    { x: -52, y: 0, z: -156.4, layer: 'mortal' },
    { playerX: 5191, playerY: 0, playerZ: 0, curRoomKey: 'villa_thuca' },
  );
  assert.equal(step1.stepKind, 'exit_room');
  assert.equal(step1.layer, 'sky');

  const doorThuca = FIXED_ROOM_PORTALS.villa_thuca.door;
  const step2 = resolveWaypoint(
    { x: -52, y: 0, z: -156.4, layer: 'mortal' },
    { playerX: doorThuca.x, playerY: 460, playerZ: doorThuca.z, curRoomKey: null, canFly: false },
  );
  assert.equal(step2.stepKind, 'portal_sky_down');
  assert.equal(step2.x, 0);
  assert.equal(step2.y, 460);
  assert.equal(step2.z, 245);
});

// 6. Hạc Vân Đài hai chiều cho Đảo Ngoại không cầu (Thiền Quán Đảo & Dược Viên Đảo)
test('Bridgeless Thiền Quán Đảo return crane: khách !canFly luôn có Hạc Vân Đài khứ hồi hai chiều', () => {
  assert.equal(outerSkyIslandAt(-640, 420)?.key, 'thienquan');
  assert.equal(outerSkyIslandAt(1290, 60)?.key, 'duocvien');
  assert.equal(outerSkyIslandAt(0, 205), null);

  // Từ Thiên Bàn sang Thiền Quán Đảo khi !canFly -> dẫn tới Đài Hạc Vân trung tâm (0, 460, 205)
  const toThienQuan = resolveWaypoint(
    { roomKey: 'villa_tieuquan', label: 'Tiểu Quán' },
    { playerX: 0, playerY: 460, playerZ: 220, canFly: false },
  );
  assert.equal(toThienQuan.stepKind, 'crane_to_outer');
  assert.equal(toThienQuan.requiresShuttle, true);
  assert.equal(toThienQuan.x, SKY_CRANE_SHUTTLES.hub.x);
  assert.equal(toThienQuan.z, SKY_CRANE_SHUTTLES.hub.z);

  // Đang đứng trên Thiền Quán Đảo (-640, 460, 420) muốn về Thiên Bàn, sang Dược Viên, xuống Phàm hay lên Thiên Giới
  for (const dest of [
    { x: -18, y: 460, z: 185, layer: 'sky', label: 'Mao Sơn Đạo Nhân' },
    { x: 1290, y: 460, z: 60, layer: 'sky', label: 'Dược Viên Đảo' },
    { x: 3, y: 0, z: 43, layer: 'mortal', label: 'Sơn Môn' },
    { tienPhuYong: 'Thủy' },
  ]) {
    const backWp = resolveWaypoint(dest, { playerX: -640, playerY: 460, playerZ: 420, canFly: false });
    assert.equal(backWp.stepKind, 'crane_to_hub', `Rời Thiền Quán Đảo tới ${dest.label || 'Thiên Giới'} phải ra Hạc Vân Đài Thiền Quán`);
    assert.equal(backWp.requiresShuttle, true);
    assert.equal(backWp.x, -628);
    assert.equal(backWp.y, 460);
    assert.equal(backWp.z, 412);
  }

  // Nếu người chơi đã biết bay (canFly=true) -> đi thẳng tới cửa Tiểu Quán hoặc hạ Vân Thang không cần chờ hạc
  const flyerWp = resolveWaypoint(
    { x: 3, y: 0, z: 43, layer: 'mortal' },
    { playerX: -640, playerY: 460, playerZ: 420, canFly: true },
  );
  assert.equal(flyerWp.stepKind, 'portal_sky_down');
});

// 7. Chuyển tầng Heaven <-> Mortal, Thang phép tất định & projectToMortalMap
test('Heaven <-> Mortal, THIEN_THE (78, 0, -50), resolveTienPhuLift tất định & ẩn ghim minimap khi inHeaven', () => {
  // Khớp chính xác hằng số THIEN_THE từ heaven.js và SKY_UP từ world.js
  assert.equal(PORTALS.THIEN_THE_UP.x, THIEN_THE.x);
  assert.equal(PORTALS.THIEN_THE_UP.z, THIEN_THE.z);
  assert.equal(PORTALS.THIEN_THE_UP.x, 78);
  assert.equal(PORTALS.THIEN_THE_UP.z, -50);
  assert.equal(PORTALS.VAN_THANG_UP.x, SKY_UP.x);
  assert.equal(PORTALS.VAN_THANG_UP.z, SKY_UP.z + 1);

  // Dưới thành phàm đi lên Tiên Phủ -> qua Thiên Thê (78, 0, -50)
  const upHeaven = resolveWaypoint(
    { tienPhuYong: 'Kim' },
    { playerX: 3, playerY: 0, playerZ: 43 },
  );
  assert.equal(upHeaven.stepKind, 'portal_heaven_up');
  assert.equal(upHeaven.x, 78);
  assert.equal(upHeaven.z, -50);

  // Đang ở sân Tiên Phủ (y=0) muốn lên Vọng Đài (y >= 52m) -> dẫn tới Thang phép tất định tien_lift
  const liftSpec = resolveTienPhuLift(288);
  assert.ok(liftSpec && Number.isFinite(liftSpec.x) && Number.isFinite(liftSpec.z));
  const toTower = resolveWaypoint(
    { x: TIEN_PHU_BY_ELEMENT.Kim.towerWorld.x, y: TIEN_PHU_BY_ELEMENT.Kim.deckY, z: TIEN_PHU_BY_ELEMENT.Kim.towerWorld.z, estateH: 288, layer: 'heaven' },
    { playerX: 4866, playerY: 0, playerZ: 1750, inHeaven: true },
  );
  assert.equal(toTower.stepKind, 'tien_lift');
  assert.equal(toTower.x, liftSpec.x);
  assert.equal(toTower.z, liftSpec.z);

  // Đã đứng trên Vọng Đài (y=52.4) -> direct
  const onTower = resolveWaypoint(
    { x: TIEN_PHU_BY_ELEMENT.Kim.towerWorld.x, y: 52.4, z: TIEN_PHU_BY_ELEMENT.Kim.towerWorld.z, estateH: 288, layer: 'heaven' },
    { playerX: TIEN_PHU_BY_ELEMENT.Kim.towerWorld.x - 2, playerY: 52.4, playerZ: TIEN_PHU_BY_ELEMENT.Kim.towerWorld.z, inHeaven: true },
  );
  assert.equal(onTower.stepKind, 'direct');

  // Từ Cửu Trọng Thiên hạ sơn về Am Vân Cốc (-54.5, 0, -154.5) -> qua Nam Thiên Môn (5526, 0, 2082)
  const downMortal = resolveWaypoint(
    { x: -54.5, y: 0, z: -154.5, layer: 'mortal', label: 'Am Vân Cốc' },
    { playerX: 5526, playerY: 0, playerZ: 1990, inHeaven: true },
  );
  assert.equal(downMortal.stepKind, 'portal_heaven_down');
  assert.equal(downMortal.x, 5526);
  assert.equal(downMortal.z, 2082);

  // projectToMortalMap ẩn ghim thành phàm khi người chơi đang ở trên Cửu Trọng Thiên
  assert.equal(projectToMortalMap({ x: 3, y: 0, z: 43 }, { playerX: 5526, playerZ: 1990, inHeaven: true }), null);
  const projSky = projectToMortalMap({ roomKey: 'villa_thuca' }, { playerX: 3, playerZ: 43, inHeaven: false });
  assert.equal(projSky.x, PORTALS.VAN_THANG_UP.x);
  assert.equal(projSky.z, PORTALS.VAN_THANG_UP.z);
});

// 8. Cô lập bộ nhớ Tiên Phủ ngoài rìa (> 655m cách tâm 283 — chống tràn RAM 1,5 GB trên iOS)
test('Outer Tiên Phủ anchors > 655m from center 283 (T_NEAR isolation) + toán học góc lái & kẹp rìa màn 360px', () => {
  const center283 = estateByH(283);
  assert.equal(center283.x, 5526);
  assert.equal(center283.z, 1750);

  const outerElements = ['Moc', 'Hoa', 'Kim', 'Thuy'];
  for (const elKey of outerElements) {
    const wpAnchor = TIEN_PHU_COURTYARD_ANCHORS[elKey];
    const dataAnchor = TIEN_PHU_BY_ELEMENT[elKey];
    const resolved = resolveTienPhuAnchor(wpAnchor.h);

    assert.deepEqual(wpAnchor.anchor, dataAnchor.anchor, `${elKey}: anchor giữa saga-waypoint và saga-data phải khớp 100%`);
    assert.deepEqual(resolved.anchor, wpAnchor.anchor);

    const distTo283 = Math.hypot(wpAnchor.anchor.x - center283.x, wpAnchor.anchor.z - center283.z);
    assert.ok(
      distTo283 > 655,
      `${elKey} (h=${wpAnchor.h}) anchor cách tâm 283 chỉ ${distTo283}m (bắt buộc > 655m > T_NEAR 640m!)`,
    );
    assert.equal(distTo283, 660, `${elKey}: neo sân trong lùi chuẩn 660m cách tâm Quân Thiên Phủ`);

    // Đồng thời neo phải nằm gọn trong phạm vi nạp của chính phủ hợp mệnh đó (< 260m cách tâm phủ đích)
    const ownEst = estateByH(wpAnchor.h);
    const distToOwn = Math.hypot(wpAnchor.anchor.x - ownEst.x, wpAnchor.anchor.z - ownEst.z);
    assert.ok(distToOwn < 260, `${elKey}: anchor phải nằm trong sân phủ đích (${distToOwn}m < 260m)`);
  }

  // Toán học góc lái computeBearing & kẹp viền màn hẹp clampScreenEdge (360×640)
  const bNorth = computeBearing(0, 0, 0, -100, 0);
  assert.equal(bNorth.dist, 100);
  assert.equal(bNorth.dir8, 'Bắc');
  assert.equal(bNorth.deg, 0);

  const bEast = computeBearing(0, 0, 50, 0, 0);
  assert.equal(bEast.dir8, 'Đông');
  assert.equal(bEast.deg, 90);

  const edgeBehind = clampScreenEdge(0.2, 0.4, true, 360, 640, { hasMinimap: true, hasTracker: true });
  assert.equal(edgeBehind.clamped, true);
  assert.ok(edgeBehind.sx >= 28 && edgeBehind.sx <= 332, 'Kẹp gọn trong chiều ngang màn 360px');
  assert.ok(edgeBehind.sy >= 28 && edgeBehind.sy <= 612, 'Kẹp gọn trong chiều dọc màn 640px');

  const edgeTopLeft = clampScreenEdge(-0.95, 0.95, false, 360, 640, { hasMinimap: true, hasTracker: true });
  assert.ok(edgeTopLeft.sy >= 116, 'Kim rìa màn hình phải né vùng thẻ theo dõi góc trái trên');
});

test('Phase 4 Clue & Room Alignment: m13_star_dial (-18, 460, 185), m14_wind_vane & mọi phòng SAGA_ROOM_EXTRA_SPOTS khớp FIXED_ROOM_PORTALS/ROOMS', () => {
  const m13DataDial = MAIN_QUESTS.find((q) => q.id === 'm13')?.clues?.find((c) => c.id === 'm13_star_dial');
  const m13WorldDial = SAGA_CLUE_PROPS.find((c) => c.clueId === 'm13_star_dial');
  assert.ok(m13DataDial && m13WorldDial, 'm13_star_dial phải có mặt ở cả saga-data.js và saga-world.js');
  assert.deepEqual(
    { x: m13WorldDial.x, y: m13WorldDial.y, z: m13WorldDial.z },
    { x: -18, y: 460, z: 185 },
    'm13_star_dial trong saga-world.js phải đặt chuẩn tại (-18, 460, 185)',
  );
  assert.equal(m13DataDial.x, m13WorldDial.x);
  assert.equal(m13DataDial.z, m13WorldDial.z);

  const m14DataVane = MAIN_QUESTS.find((q) => q.id === 'm14')?.clues?.find((c) => c.id === 'm14_wind_vane');
  const m14WorldVane = SAGA_CLUE_PROPS.find((c) => c.clueId === 'm14_wind_vane');
  assert.ok(m14DataVane && m14WorldVane, 'm14_wind_vane phải có mặt ở cả saga-data.js và saga-world.js');
  assert.equal(m14DataVane.x, m14WorldVane.x);
  assert.equal(m14DataVane.z, m14WorldVane.z);

  const validStaticRooms = new Set([
    ...ROOMS.map((r) => r.id),
    ...Object.keys(FIXED_ROOM_PORTALS),
  ]);
  for (const roomKey of Object.keys(SAGA_ROOM_EXTRA_SPOTS)) {
    assert.ok(validStaticRooms.has(roomKey), `Phòng tĩnh ${roomKey} trong SAGA_ROOM_EXTRA_SPOTS phải tồn tại trong ROOMS / FIXED_ROOM_PORTALS`);
  }
});

for (const t of tests) {
  try {
    await t.fn();
    passed += 1;
    console.log(`✓ ${t.name}`);
  } catch (err) {
    failed += 1;
    console.error(`✗ ${t.name}\n  ${err?.stack || err}`);
    process.exitCode = 1;
  }
}

console.log(`\ntest-saga-waypoint: ${passed}/${tests.length} đạt${failed ? ` (${failed} lỗi)` : ''}`);
