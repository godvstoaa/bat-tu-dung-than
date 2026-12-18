// ============================================================================
//  TEST toàn diện Hệ thống chỗ ngồi & khoá chiếm chỗ MMO (seating.js + protocol.js
//  + worker/quan-room.js + net.js). Chạy: node scripts/test-game-seating.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as S from '../src/game/seating.js';
import * as P from '../src/game/protocol.js';
import { createNet } from '../src/game/net.js';

// Hook mock 'cloudflare:workers' để test trực tiếp TownShard trong Node thuần
register(new URL('./_quan-room-harden-hook.mjs', import.meta.url).href, import.meta.url);
const { TownShard } = await import('../worker/quan-room.js');

let passed = 0;
let chain = Promise.resolve();
const test = (name, fn) => {
  chain = chain.then(async () => {
    S.resetAll();
    await fn();
    passed++;
    console.log('✓', name);
  }).catch((e) => {
    console.error('✗', name, '\n ', e.stack || e.message);
    process.exitCode = 1;
  });
};

const J = (o) => JSON.stringify(o);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// 1. Ghế đơn (capacity = 1)
// ---------------------------------------------------------------------------
test('1. Ghế đơn (capacity = 1): người 1 ngồi được, người 2 bị từ chối cứng (taken), nhả chỗ rồi người 2 ngồi được', () => {
  const g = S.registerSingleSeat({ id: 'chair_1', label: 'Ghế gỗ', x: 5, y: 0, z: 10, facing: Math.PI / 2, seatY: 0.46 });
  assert.equal(g.slots.length, 1);
  assert.equal(S.poseSitMode(g.pose), 2);
  // Kiểm standX/standZ đúng hướng facing (+X khi facing = PI/2)
  assert.ok(Math.abs(g.slots[0].standX - (5 + 0.85)) < 1e-6);
  assert.ok(Math.abs(g.slots[0].standZ - 10) < 1e-6);

  const r1 = S.occupy('chair_1', 'player');
  assert.equal(r1.ok, true);
  assert.equal(r1.slotIdx, 0);
  assert.equal(r1.occupied, 1);
  assert.equal(r1.capacity, 1);

  // Người thứ 2 (hoặc NPC) bị từ chối cứng — KHÔNG bao giờ ngồi chồng
  const r2 = S.occupy('chair_1', 'npc:guest_1');
  assert.equal(r2.ok, false);
  assert.equal(r2.reason, 'taken');
  assert.equal(r2.occupied, 1);
  assert.equal(r2.capacity, 1);
  assert.equal(S.getOccupantSeat('npc:guest_1'), null);

  // Prompt gần ghế báo đã có người ngồi
  const nearFull = S.findNearestSeat(5.4, 0, 10);
  assert.ok(nearFull);
  assert.equal(nearFull.isFull, true);
  assert.equal(nearFull.freeCount, 0);
  assert.equal(nearFull.occupiedCount, 1);
  assert.equal(nearFull.bestSlotIdx, -1);
  assert.match(S.formatSeatPrompt(nearFull), /Chỗ này đã có người ngồi/);

  // Người 1 đứng dậy → nhả chỗ → người 2 ngồi được ngay
  const freed = S.release('player');
  assert.deepEqual(freed, { groupId: 'chair_1', slotIdx: 0 });
  assert.equal(S.getOccupantSeat('player'), null);

  const r3 = S.occupy('chair_1', 'npc:guest_1');
  assert.equal(r3.ok, true);
  assert.equal(r3.slotIdx, 0);
  assert.equal(S.getOccupantSeat('npc:guest_1').group.id, 'chair_1');
});

test('1b. Một nhân vật chuyển sang ghế khác tự động nhả ghế cũ (không bao giờ giữ 2 ghế)', () => {
  S.registerSingleSeat({ id: 'c_a', x: 0, z: 0 });
  S.registerSingleSeat({ id: 'c_b', x: 3, z: 0 });
  assert.equal(S.occupy('c_a', 'p1').ok, true);
  assert.equal(S.occupy('c_b', 'p1').ok, true);
  assert.equal(S.getGroupStatus('c_a').occupied, 0);
  assert.equal(S.getGroupStatus('c_b').occupied, 1);
  assert.equal(S.getOccupantSeat('p1').group.id, 'c_b');
});

// ---------------------------------------------------------------------------
// 2. Ghế dài nhiều chỗ (capacity = 3, width = 2.0)
// ---------------------------------------------------------------------------
test('2. Ghế dài (capacity = 3, width = 2.0): 3 người nhận 3 slot cách nhau >= 0.65m, người 4 bị từ chối (full), người giữa đứng dậy → người 4 vào đúng chỗ giữa', () => {
  const facing = Math.PI / 4; // xoay 45 độ để kiểm toán học trục local X vuông góc facing
  const g = S.registerBench({ id: 'bench_stone_1', label: 'Ghế đá', cx: 20, cy: 0, cz: -10, facing, width: 2.0, capacity: 3, seatY: 0.45, standOffset: 0.9 });
  assert.equal(g.slots.length, 3, 'ghế rộng 2.0 m chứa đúng 3 người không chồng');

  // Mọi cặp slot cách nhau >= 0.65 m và đứng dậy nằm đúng hướng facing
  for (let i = 0; i < g.slots.length; i++) {
    const s = g.slots[i];
    const standDist = Math.hypot(s.standX - s.x, s.standZ - s.z);
    assert.ok(Math.abs(standDist - 0.9) < 1e-6, 'standOffset phải khớp 0.9 m');
    for (let j = i + 1; j < g.slots.length; j++) {
      const d = Math.hypot(g.slots[i].x - g.slots[j].x, g.slots[i].z - g.slots[j].z);
      assert.ok(d >= S.MIN_SLOT_SPACING - 1e-9, `slot ${i}-${j} cách ${d.toFixed(3)} m < 0.65 m`);
    }
  }

  // Người 1 đứng gần slot 2 → nhận slot 2; Người 2 đứng gần slot 0 → nhận slot 0; Người 3 nhận slot giữa 1
  const a1 = S.occupy('bench_stone_1', 'p1', { nearX: g.slots[2].x, nearZ: g.slots[2].z });
  const a2 = S.occupy('bench_stone_1', 'p2', { nearX: g.slots[0].x, nearZ: g.slots[0].z });
  const a3 = S.occupy('bench_stone_1', 'p3', { nearX: g.slots[1].x, nearZ: g.slots[1].z });
  assert.equal(a1.ok, true); assert.equal(a1.slotIdx, 2);
  assert.equal(a2.ok, true); assert.equal(a2.slotIdx, 0);
  assert.equal(a3.ok, true); assert.equal(a3.slotIdx, 1);

  // Kiểm tra 3 chỗ đôi một khác nhau và không trùng toạ độ
  assert.equal(new Set([a1.slotIdx, a2.slotIdx, a3.slotIdx]).size, 3);

  // Người thứ 4 bị từ chối cứng với reason: 'full'
  const a4 = S.occupy('bench_stone_1', 'p4', { nearX: 20, nearZ: -10 });
  assert.equal(a4.ok, false);
  assert.equal(a4.reason, 'full');
  assert.equal(a4.occupied, 3);
  assert.equal(a4.capacity, 3);

  const nearFull = S.findNearestSeat(20, 0, -10);
  assert.equal(nearFull.isFull, true);
  assert.equal(nearFull.freeCount, 0);
  assert.match(S.formatSeatPrompt(nearFull), /Đã hết chỗ ngồi \(3\/3\)/);

  // Người ngồi giữa (p3, slot 1) đứng dậy → còn 1/3 chỗ → người thứ 4 vào đúng slot 1!
  assert.deepEqual(S.release('p3'), { groupId: 'bench_stone_1', slotIdx: 1 });
  const nearOneFree = S.findNearestSeat(20, 0, -10);
  assert.equal(nearOneFree.isFull, false);
  assert.equal(nearOneFree.freeCount, 1);
  assert.equal(nearOneFree.bestSlotIdx, 1);
  assert.match(S.formatSeatPrompt(nearOneFree), /còn 1\/3 chỗ/);

  const a4Retry = S.occupy('bench_stone_1', 'p4');
  assert.equal(a4Retry.ok, true);
  assert.equal(a4Retry.slotIdx, 1);
  assert.equal(S.getGroupStatus('bench_stone_1').isFull, true);
});

// ---------------------------------------------------------------------------
// 3. Kẹp an toàn ghế dài hẹp + chỗ ngồi vòng cung (makeArcSlots)
// ---------------------------------------------------------------------------
test('3. Kẹp an toàn ghế hẹp (1.4 m đòi 6 chỗ → tự kẹp còn 2) & makeArcSlots đảm bảo >= 0.65 m', () => {
  const narrow = S.makeBenchSlots({ cx: 0, cz: 0, facing: 0, width: 1.4, capacity: 6 });
  assert.equal(narrow.length, 2, 'ghế 1.4 m phải tự kẹp về 2 chỗ an toàn');
  const dist2 = Math.hypot(narrow[1].x - narrow[0].x, narrow[1].z - narrow[0].z);
  assert.ok(dist2 >= S.MIN_SLOT_SPACING, `khoảng cách 2 chỗ = ${dist2} m >= 0.65 m`);

  const tiny = S.makeBenchSlots({ cx: 4, cz: 7, facing: 0, width: 1.0, capacity: 5 });
  assert.equal(tiny.length, 1, 'ghế 1.0 m kẹp về 1 chỗ ở tâm');
  assert.equal(tiny[0].x, 4);
  assert.equal(tiny[0].z, 7);

  // Vòng 6 bồ đoàn Thiền Điện (r = 3.0 m)
  const arc6 = S.makeArcSlots({ cx: 0, cz: 0, radius: 3.0, count: 6, startAngle: 0, endAngle: Math.PI * 2, faceCenter: true, seatY: 0.14 });
  assert.equal(arc6.length, 6);
  for (let i = 0; i < arc6.length; i++) {
    // Hướng nhìn vào tâm (0, 0): vector forward = (sin(f), cos(f)) ngược hướng vị trí (x, z)
    const dot = Math.sin(arc6[i].facing) * (-arc6[i].x) + Math.cos(arc6[i].facing) * (-arc6[i].z);
    assert.ok(dot > 2.99, 'bồ đoàn faceCenter phải quay mặt vào tâm');
    for (let j = i + 1; j < arc6.length; j++) {
      assert.ok(Math.hypot(arc6[i].x - arc6[j].x, arc6[i].z - arc6[j].z) >= S.MIN_SLOT_SPACING);
    }
  }

  // Vòng hẹp r = 0.6 m đòi 8 chỗ → tự kẹp để không cặp nào < 0.65 m
  const tightArc = S.makeArcSlots({ cx: 0, cz: 0, radius: 0.6, count: 8, startAngle: 0, endAngle: Math.PI * 2 });
  assert.ok(tightArc.length < 8 && tightArc.length >= 1);
  for (let i = 0; i < tightArc.length; i++) {
    for (let j = i + 1; j < tightArc.length; j++) {
      assert.ok(Math.hypot(tightArc[i].x - tightArc[j].x, tightArc[i].z - tightArc[j].z) >= S.MIN_SLOT_SPACING - 1e-9);
    }
  }
});

// ---------------------------------------------------------------------------
// 4. Guard chống chồng theo không gian giữa 2 SeatGroup đặt quá gần nhau
// ---------------------------------------------------------------------------
test('4. Guard chống chồng theo không gian (< 0.45 m cùng tầng bị chặn; khác tầng >= 1.0 m hoặc >= 0.45 m được phép)', () => {
  S.registerSingleSeat({ id: 'grp_a', x: 10, y: 0, z: 10 });
  S.registerSingleSeat({ id: 'grp_overlap', x: 10.2, y: 0.3, z: 10.1 });   // distXZ ≈ 0.224 < 0.45, dy = 0.3 < 1.0
  S.registerSingleSeat({ id: 'grp_upstairs', x: 10.1, y: 4.0, z: 10.1 });  // tầng trên (dy = 4.0 >= 1.0) → cho phép
  S.registerSingleSeat({ id: 'grp_clear', x: 9.45, y: 0, z: 10 });         // cách grp_a 0.55 m (>= 0.45) & cách grp_overlap 0.76 m → cho phép

  assert.equal(S.occupy('grp_a', 'p1').ok, true);

  // Cùng tầng, chồng < 0.45 m → BỊ CHẶN CỨNG
  const blocked = S.occupy('grp_overlap', 'p2');
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'overlap');

  // findNearestSeat sát grp_overlap cũng thấy không còn chỗ trống khả dụng
  const hitOverlap = S.findNearestSeat(10.25, 0.3, 10.15);
  assert.equal(hitOverlap.group.id, 'grp_overlap');
  assert.equal(hitOverlap.isFull, true);
  assert.equal(hitOverlap.freeCount, 0);

  // Khác tầng (lầu 2) và ghế cách >= 0.45 m vẫn ngồi bình thường
  assert.equal(S.occupy('grp_upstairs', 'p2').ok, true);
  assert.equal(S.occupy('grp_clear', 'p3').ok, true);

  // p1 đứng khỏi grp_a → p4 ngồi được grp_overlap
  S.release('p1');
  assert.equal(S.occupy('grp_overlap', 'p4').ok, true);
});

// ---------------------------------------------------------------------------
// 5. NPC chiếm chỗ chặn người chơi ở ghế đó nhưng cho ngồi ghế trống cạnh cùng bàn
// ---------------------------------------------------------------------------
test('5. Tửu lâu: NPC ngồi ghế Bắc chặn người chơi ngồi chồng, người chơi vẫn ngồi được ghế Nam trống cạnh cùng bàn; releaseByPrefix chỉ giải phóng NPC', () => {
  const scope = 'room:tuu_0';
  S.registerSingleSeat({ id: 'tuu0_t1_n', label: 'Ghế bàn rượu', scope, x: 100, z: 10, facing: 0 });
  S.registerSingleSeat({ id: 'tuu0_t1_s', label: 'Ghế bàn rượu', scope, x: 100, z: 12, facing: Math.PI });
  S.registerSingleSeat({ id: 'tuu0_t1_e', label: 'Ghế bàn rượu', scope, x: 101, z: 11, facing: -Math.PI / 2 });

  assert.equal(S.occupy('tuu0_t1_n', 'npc:room:tuu_0:k1').ok, true);
  assert.equal(S.occupy('tuu0_t1_e', 'npc:room:tuu_0:k2').ok, true);

  // Người chơi thử ngồi vào ghế NPC đang ngồi → từ chối cứng
  const deny = S.occupy('tuu0_t1_n', 'player');
  assert.equal(deny.ok, false);
  assert.equal(deny.reason, 'taken');

  // Người chơi ngồi sang ghế Nam còn trống cùng bàn → thành công
  const ok = S.occupy('tuu0_t1_s', 'player');
  assert.equal(ok.ok, true);
  assert.equal(ok.slotIdx, 0);

  // Dọn NPC phòng → giải phóng 2 ghế NPC, KHÔNG động ghế của người chơi
  const freedNpc = S.releaseByPrefix('npc:room:tuu_0:');
  assert.equal(freedNpc, 2);
  assert.equal(S.getGroupStatus('tuu0_t1_n').occupied, 0);
  assert.equal(S.getGroupStatus('tuu0_t1_e').occupied, 0);
  assert.equal(S.getOccupantSeat('player').group.id, 'tuu0_t1_s');
});

// ---------------------------------------------------------------------------
// 6. Dọn sạch theo scope (clearScope) không đụng 'world' và không rò bộ nhớ
// ---------------------------------------------------------------------------
test('6. clearScope("cell:1_2") xoá sạch ghế + giải phóng occupant của ô đó, giữ nguyên ghế "world" và ô khác', () => {
  S.registerSingleSeat({ id: 'world_tea_0', scope: 'world', x: -40, z: 24, pose: 'tea' });
  S.registerBench({ id: 'cell_1_2_b0', scope: 'cell:1_2', cx: 80, cz: 80, width: 2.0, capacity: 3 });
  S.registerSingleSeat({ id: 'cell_1_2_c0', scope: 'cell:1_2', x: 85, z: 80 });
  S.registerBench({ id: 'cell_1_3_b0', scope: 'cell:1_3', cx: 140, cz: 80, width: 2.0, capacity: 3 });

  assert.equal(S.occupy('world_tea_0', 'p_world').ok, true);
  assert.equal(S.occupy('cell_1_2_b0', 'npc:cell_1_2:a').ok, true);
  assert.equal(S.occupy('cell_1_3_b0', 'npc:cell_1_3:b').ok, true);

  const removed = S.clearScope('cell:1_2');
  assert.equal(removed, 2);
  assert.equal(S.getSeatGroup('cell_1_2_b0'), null);
  assert.equal(S.getSeatGroup('cell_1_2_c0'), null);
  assert.equal(S.listSeatGroups('cell:1_2').length, 0);
  assert.equal(S.getOccupantSeat('npc:cell_1_2:a'), null, 'occupant trong scope bị xoá phải được giải phóng');

  // 'world' và 'cell:1_3' nguyên vẹn 100%
  assert.ok(S.getSeatGroup('world_tea_0'));
  assert.ok(S.getSeatGroup('cell_1_3_b0'));
  assert.equal(S.getOccupantSeat('p_world').group.id, 'world_tea_0');
  assert.equal(S.getOccupantSeat('npc:cell_1_3:b').group.id, 'cell_1_3_b0');
});

// ---------------------------------------------------------------------------
// 7. Đồng bộ khoá MMO từ xa (syncRemoteLocks) + late-streaming cell
// ---------------------------------------------------------------------------
test('7. syncRemoteLocks chặn người chơi cục bộ ngồi đè người từ xa, bỏ qua localPid, hỗ trợ cell tải muộn và nhả khi rời', () => {
  S.setLocalPlayerId('me_sock');
  S.registerBench({ id: 'bench_mmo', scope: 'world', cx: 0, cz: 0, width: 2.0, capacity: 3 });
  S.registerSingleSeat({ id: 'chair_mmo', scope: 'world', x: 10, z: 0 });

  // Khoá dạng object + dạng mảng gọn từ máy chủ, kèm khoá của ô chưa tải ('cell:9_9:b0')
  S.syncRemoteLocks([
    { key: 'bench_mmo', slot: 1, pid: 'remote_u1' },
    ['bench_mmo', 0, 'me_sock'],          // chính mình → PHẢI bỏ qua
    ['chair_mmo', 0, 'remote_u2'],
    ['cell:9_9:b0', 0, 'remote_u3'],      // cell chưa đăng ký
  ]);

  // chair_mmo bị người từ xa chiếm → cục bộ bị từ chối cứng
  const failChair = S.occupy('chair_mmo', 'player');
  assert.equal(failChair.ok, false);
  assert.equal(failChair.reason, 'taken');

  // bench_mmo: slot 1 bị remote_u1 giữ, slot 0 của chính mình KHÔNG bị đánh dấu remote
  const st = S.getGroupStatus('bench_mmo');
  assert.equal(st.occupants[0], null);
  assert.equal(st.occupants[1], 'remote:remote_u1');
  assert.equal(st.occupants[2], null);

  // Xin preferredSlot = 1 (đang bị remote giữ) → không ngồi chồng lên slot 1, chuyển sang slot trống (0)
  const sitBench = S.occupy('bench_mmo', 'player', { preferredSlot: 1 });
  assert.equal(sitBench.ok, true);
  assert.notEqual(sitBench.slotIdx, 1);

  // Cell tải muộn: vừa đăng ký xong đã tự áp khoá từ xa của remote_u3!
  S.registerSingleSeat({ id: 'cell:9_9:b0', scope: 'cell:9_9', x: 300, z: 300 });
  assert.equal(S.occupy('cell:9_9:b0', 'player2').ok, false);

  // Người chơi từ xa rời phòng → syncRemoteLocks([]) giải phóng toàn bộ khoá remote
  S.syncRemoteLocks([]);
  assert.equal(S.occupy('chair_mmo', 'player2').ok, true);
  assert.equal(S.occupy('cell:9_9:b0', 'player3').ok, true);
});

// ---------------------------------------------------------------------------
// 8a. Giao thức protocol.js: giữ hợp đồng mv/sit cũ + mở rộng sit(key,cap,slot) + mv.s=2
// ---------------------------------------------------------------------------
test('8a. protocol.js: giữ nguyên mv (s:true→1, s:2→2) & sit cũ; kiểm mở rộng sit {key,cap,slot} và chặn key rác', () => {
  // Hợp đồng cũ 100% nguyên vẹn
  assert.deepEqual(
    P.parseClient(J({ t: 'mv', x: 3.14159, y: 2, h: 1.23456, s: true })),
    { t: 'mv', x: 3.14, y: 2, h: 1.23, s: 1, a: 0, ay: null, w: 0, b: 0, fs: 0 }
  );
  assert.equal(P.parseClient(J({ t: 'mv', x: 1, y: 1, s: false })).s, 0);
  assert.equal(P.parseClient(J({ t: 'mv', x: 1, y: 1, s: 0 })).s, 0);
  assert.equal(P.parseClient(J({ t: 'mv', x: 1, y: 1, s: 1 })).s, 1);
  assert.equal(P.parseClient(J({ t: 'mv', x: 1, y: 1, s: 2 })).s, 2);
  assert.equal(P.parseClient(J({ t: 'mv', x: 1, y: 1, s: 99 })).s, 0);

  // sit cũ (Trà Thất)
  assert.deepEqual(P.parseClient(J({ t: 'sit' })), { t: 'sit' });

  // sit mở rộng
  assert.deepEqual(
    P.parseClient(J({ t: 'sit', key: 'cell:1_2:bench-0.a', cap: 3, slot: 1 })),
    { t: 'sit', key: 'cell:1_2:bench-0.a', cap: 3, slot: 1 }
  );
  assert.deepEqual(
    P.parseClient(J({ t: 'sit', key: 'b1', cap: 100, slot: 99 })),
    { t: 'sit', key: 'b1', cap: P.SEAT_CAP_MAX, slot: P.SEAT_CAP_MAX - 1 }
  );
  assert.deepEqual(
    P.parseClient(J({ t: 'sit', key: 'b1', cap: -5, slot: -9 })),
    { t: 'sit', key: 'b1', cap: 1, slot: -1 }
  );
  assert.deepEqual(
    P.parseClient(J({ t: 'sit', key: 'b1' })),
    { t: 'sit', key: 'b1', cap: 1, slot: -1 }
  );

  // key không hợp lệ bị bỏ
  assert.equal(P.parseClient(J({ t: 'sit', key: '' })), null);
  assert.equal(P.parseClient(J({ t: 'sit', key: 'x'.repeat(P.SEAT_KEY_MAX + 1) })), null);
  assert.equal(P.parseClient(J({ t: 'sit', key: 'bad key!' })), null);
  assert.equal(P.parseClient(J({ t: 'sit', key: '<script>' })), null);
  assert.equal(P.parseClient(J({ t: 'sit', key: 12345 })), null);
});

// ---------------------------------------------------------------------------
// 8b. Máy chủ worker/quan-room.js (TownShard): khoá nhiều client, full reject,
//     đứng dậy, ngắt kết nối, welcome.seatLocks, tương thích Trà Thất cũ
// ---------------------------------------------------------------------------
function makeCtx() {
  const store = new Map();
  return {
    sockets: [],
    storage: {
      async get(k) { return store.get(k); },
      async put(k, v) { store.set(k, v); },
      async delete(k) { store.delete(k); },
      async list({ prefix } = {}) { return new Map([...store].filter(([k]) => !prefix || String(k).startsWith(prefix))); },
    },
    getWebSockets() { return this.sockets; },
    acceptWebSocket(w) { this.sockets.push(w); },
  };
}
function seedWs(ctx, id) {
  const ws = {
    outbox: [],
    att: { id, room: 0, ready: false, seat: -1, seatKey: '', seatSlot: -1, helloAt: Date.now() },
    send(s) { this.outbox.push(JSON.parse(s)); },
    close() {},
    serializeAttachment(o) { this.att = o; },
    deserializeAttachment() { return this.att; },
  };
  ctx.sockets.push(ws);
  return ws;
}

test('8b. TownShard (worker/quan-room.js): khoá multi-client, từ chối khi đầy, welcome.seatLocks, stand và disconnect nhả khoá', async () => {
  const ctx = makeCtx();
  const shard = new TownShard(ctx, {});
  const a = seedWs(ctx, 'pa'), b = seedWs(ctx, 'pb'), c = seedWs(ctx, 'pc');

  await shard.webSocketMessage(a, J({ t: 'hello', name: 'Mây', robe: '水', pid: 'pid-aaa-1111' }));
  await shard.webSocketMessage(b, J({ t: 'hello', name: 'Trúc', robe: '木', pid: 'pid-bbb-2222' }));
  a.outbox.length = 0; b.outbox.length = 0;

  // 1) Legacy Trà Thất hoạt động y hệt trước
  await shard.webSocketMessage(a, J({ t: 'sit' }));
  assert.deepEqual(a.outbox.find((m) => m.t === 'seat'), { t: 'seat', i: 0 });
  assert.deepEqual(b.outbox.find((m) => m.t === 'seats'), { t: 'seats', taken: [0] });
  a.outbox.length = 0; b.outbox.length = 0;

  // 2) A ngồi ghế đá toàn thế giới (cap = 2, preferred slot = 1) → tự nhả Trà Thất + khoá slot 1
  await shard.webSocketMessage(a, J({ t: 'sit', key: 'bench_gate', cap: 2, slot: 1 }));
  assert.deepEqual(a.outbox.find((m) => m.t === 'seat_res'), { t: 'seat_res', key: 'bench_gate', slot: 1, ok: true, cap: 2 });
  assert.deepEqual(b.outbox.find((m) => m.t === 'seats'), { t: 'seats', taken: [] }, 'chuyển sang ghế thế giới phải nhả bồ đoàn cũ');
  assert.deepEqual(b.outbox.find((m) => m.t === 'seat_locks'), { t: 'seat_locks', locks: [['bench_gate', 1, 'pa']] });
  a.outbox.length = 0; b.outbox.length = 0;

  // 3) B xin cùng slot 1 (đã có A) trên ghế 2 chỗ → máy chủ cấp slot 0 còn trống (KHÔNG chồng)
  await shard.webSocketMessage(b, J({ t: 'sit', key: 'bench_gate', cap: 2, slot: 1 }));
  assert.deepEqual(b.outbox.find((m) => m.t === 'seat_res'), { t: 'seat_res', key: 'bench_gate', slot: 0, ok: true, cap: 2 });
  const locks2 = a.outbox.find((m) => m.t === 'seat_locks')?.locks || [];
  assert.equal(locks2.length, 2);
  assert.ok(locks2.some(([k, sl, pid]) => k === 'bench_gate' && sl === 1 && pid === 'pa'));
  assert.ok(locks2.some(([k, sl, pid]) => k === 'bench_gate' && sl === 0 && pid === 'pb'));
  a.outbox.length = 0; b.outbox.length = 0;

  // 4) C mới vào phòng → welcome.seatLocks có ngay cả 2 khoá đang hoạt động
  await shard.webSocketMessage(c, J({ t: 'hello', name: 'Sen', robe: '火', pid: 'pid-ccc-3333' }));
  const wc = c.outbox.find((m) => m.t === 'welcome');
  assert.equal(wc.seatLocks.length, 2);
  c.outbox.length = 0;

  // 5) C xin ngồi bench_gate (đã đầy 2/2) → TỪ CHỐI CỨNG { ok: false, full: true, slot: -1 }
  await shard.webSocketMessage(c, J({ t: 'sit', key: 'bench_gate', cap: 2, slot: 0 }));
  assert.deepEqual(c.outbox.find((m) => m.t === 'seat_res'), { t: 'seat_res', key: 'bench_gate', slot: -1, ok: false, full: true, cap: 2 });
  assert.equal(c.att.seatKey, '', 'xin thất bại không được gán seatKey');
  c.outbox.length = 0; a.outbox.length = 0; b.outbox.length = 0;

  // 6) A đứng dậy (stand) → phát seat_locks còn mỗi B → C xin lại được đúng slot 1
  await shard.webSocketMessage(a, J({ t: 'stand' }));
  assert.deepEqual(c.outbox.find((m) => m.t === 'seat_locks'), { t: 'seat_locks', locks: [['bench_gate', 0, 'pb']] });
  c.outbox.length = 0;
  await shard.webSocketMessage(c, J({ t: 'sit', key: 'bench_gate', cap: 2 }));
  assert.deepEqual(c.outbox.find((m) => m.t === 'seat_res'), { t: 'seat_res', key: 'bench_gate', slot: 1, ok: true, cap: 2 });
  a.outbox.length = 0; c.outbox.length = 0;

  // 7) B ngắt kết nối đột ngột → left() tự nhả khoá của B, chỉ còn C
  await shard.webSocketClose(b);
  assert.deepEqual(c.outbox.find((m) => m.t === 'seat_locks'), { t: 'seat_locks', locks: [['bench_gate', 1, 'pc']] });
});

// ---------------------------------------------------------------------------
// 8c. Client net.js + tích hợp trực tiếp với seating.js
// ---------------------------------------------------------------------------
class FakeWS {
  constructor(url) { FakeWS.last = this; this.url = url; this.readyState = 0; this.sent = []; }
  send(d) { this.sent.push(d); }
  close(code, reason) { this.readyState = 3; try { this.onclose?.({ code, reason }); } catch (e) { /* ignore */ } }
}
globalThis.WebSocket = FakeWS;
globalThis.location = { search: '', protocol: 'https:', host: 'test.local' };
globalThis.window = {};

test('8c. net.js: requestWorldSeat (offline/online/full/timeout), onSeatLocks nối seating.js, tick gửi s = 0|1|2', async () => {
  // Ngoại tuyến: offline-first trả slot cục bộ hợp lệ
  const offNet = createNet({ profile: () => ({ name: 'Tâm', robe: '土', title: '' }) });
  assert.deepEqual(await offNet.requestWorldSeat('bench_1', 3, 2), { ok: true, slot: 2, full: false });
  assert.deepEqual(await offNet.requestWorldSeat('bench_1', 3), { ok: true, slot: 0, full: false });

  // Trực tuyến nối trực tiếp vào seating.js qua onSeatLocks
  S.registerSingleSeat({ id: 'tavern_chair_0', x: 5, z: 5 });
  const net = createNet({
    profile: () => ({ name: 'Tâm', robe: '土', title: '' }),
    onSeatLocks: (locks, myId) => {
      S.setLocalPlayerId(myId);
      S.syncRemoteLocks(locks, myId);
    },
  });
  net.start();
  const sock = FakeWS.last;
  sock.readyState = 1;
  sock.onopen();
  // welcome mang sẵn khoá từ xa
  sock.onmessage({ data: J({ t: 'welcome', you: 'me_1', room: 0, seats: [], seatLocks: [['tavern_chair_0', 0, 'other_9']], players: [] }) });

  // seating.js đã tự động khoá tavern_chair_0 do other_9 ngồi → cục bộ không ngồi chồng được!
  assert.equal(S.occupy('tavern_chair_0', 'player').ok, false);

  // Người chơi từ xa nhả chỗ qua seat_locks → cục bộ ngồi được
  sock.onmessage({ data: J({ t: 'seat_locks', locks: [] }) });
  assert.equal(S.occupy('tavern_chair_0', 'player').ok, true);

  // requestWorldSeat online gửi đúng gói sit {key, cap, slot} và nhận seat_res
  sock.sent = [];
  const pOk = net.requestWorldSeat('tavern_chair_0', 1, 0);
  const sentSit = JSON.parse(sock.sent[0]);
  assert.deepEqual(sentSit, { t: 'sit', key: 'tavern_chair_0', cap: 1, slot: 0 });
  sock.onmessage({ data: J({ t: 'seat_res', key: 'tavern_chair_0', slot: 0, ok: true, cap: 1 }) });
  const resOk = await pOk;
  assert.equal(resOk.ok, true);
  assert.equal(resOk.slot, 0);

  // requestWorldSeat bị từ chối khi đầy
  const pFull = net.requestWorldSeat('bench_full', 3, 1);
  sock.onmessage({ data: J({ t: 'seat_res', key: 'bench_full', slot: -1, ok: false, full: true, cap: 3 }) });
  const resFull = await pFull;
  assert.equal(resFull.ok, false);
  assert.equal(resFull.full, true);
  assert.equal(resFull.slot, -1);

  // tick gửi đủ s = 2 (ghế đơn/ghế dài), s = 1 (bồ đoàn/boolean true), s = 0 (đứng)
  await sleep(140);
  sock.sent = [];
  net.tick(0.02, { x: 5, y: 5, h: 0, sitting: 2, alt: 0 });
  assert.equal(sock.sent.map((d) => JSON.parse(d)).find((m) => m.t === 'mv')?.s, 2);
  await sleep(140);
  sock.sent = [];
  net.tick(0.02, { x: 5, y: 5, h: 0, sitting: true, alt: 0 });
  assert.equal(sock.sent.map((d) => JSON.parse(d)).find((m) => m.t === 'mv')?.s, 1);
  await sleep(140);
  sock.sent = [];
  net.tick(0.02, { x: 5, y: 5, h: 0, sitting: false, alt: 0 });
  assert.equal(sock.sent.map((d) => JSON.parse(d)).find((m) => m.t === 'mv')?.s, 0);

  // Timeout ~1.5 s khi máy chủ không trả lời
  const t0 = Date.now();
  const resTimeout = await net.requestWorldSeat('bench_hang', 2, 0);
  assert.equal(resTimeout.ok, false);
  assert.equal(resTimeout.slot, -1);
  assert.ok(Date.now() - t0 >= 1400, 'timeout phải chờ đủ ~1.5 s');

  net.stop();
});

await chain;
console.log(`\n${passed} test đạt${process.exitCode ? ' — CÓ LỖI' : ''}`);
