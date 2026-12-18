// ============================================================================
//  TEST ĐIỀU HƯỚNG NPC THUẦN (src/game/npc-navigation.js — TDD: test viết TRƯỚC, đỏ rõ ràng khi chưa có mô-đun).
//  Hợp đồng (bên hiện thực xác nhận 22/11):
//   · planNpcPath(from, to, { blocked(x,z,y), ground(x,z), maxDistance = 40, maxNodes = 4096 })
//       → [{x,z}…] KHÔNG gồm điểm đi, có ĐÚNG đích cuối, [] nếu không có đường ≤ maxDistance;
//   · advanceNpc(n, target, dt, t, { blocked, ground, canReplan }) → { moved, arrived, blocked }
//       — đổi n.x/n.z tại chỗ, tốc độ n.speed ?? 1.05, QUÉT TỪNG BƯỚC CON (không xuyên vật cản dù dt gai),
//       tối đa 1 lần hoạch định lại / 5 giây mô phỏng; canReplan: boolean hoặc vị từ;
//   · settleNpc(n, { blocked, ground, radius = 4 }) → true khi điểm hiện tại/điểm đẩy tới không vướng.
//  Kịch bản bắt buộc (bảng «Người chơi và NPC không kẹt» — GAME-WORLD-AAA-2026-11-22 §1):
//   tường mỏng + khe cửa · khối concave/U · không cắt góc · không tới được có chặn (bounded) ·
//   giới hạn cao độ (vách đứng chặn, dốc thoai thoải đi được) · vật cản trễ (cửa đóng giữa đường) ·
//   dt gai không xuyên tường · settle đẩy khỏi tường đúng bán kính.
//  Chạy: node scripts/test-game-npc-navigation.mjs
// ============================================================================
import assert from 'node:assert/strict';

let pass = 0;
const fails = [];
const check = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.log(`  ✗ ${name}`); }
};

// --- nạp mô-đun: thiếu phải ĐỎ RÕ RÀF, không được giả xanh ---------------------------------------
let NAV = null;
const NAV_PATHS = ['../src/game/npc-navigation.js', '../src/game/npc-nav.js', '../src/game/npcnav.js'];
for (const p of NAV_PATHS) { try { NAV = await import(p); break; } catch { /* thử đường kế */ } }
const MODULE_MISSING = `MODULE CHƯA TỒN TẠI: src/game/npc-navigation.js (planNpcPath / advanceNpc / settleNpc) — test ĐỎ có chủ đích theo TDD, chờ hiện thực hoá`;
const need = (fnName) => {
  if (!NAV) throw new Error(MODULE_MISSING);
  if (typeof NAV[fnName] !== 'function') throw new Error(`thiếu hàm xuất ${fnName}() trong mô-đun điều hướng NPC`);
  return NAV[fnName];
};

// --- thế giới thử: vật cản chữ nhật trục (dãn nhẹ 0,02 m để điểm chạm mép không tính là lọt) -------
const M = 0.02;
const world = (rects, ground = null) => ({
  blocked: (x, z) => rects.some((r) => x > r.x0 - M && x < r.x1 + M && z > r.z0 - M && z < r.z1 + M),
  ground: ground || (() => 0),
});
const sampleSeg = (a, b, blocked, step = 0.1) => {
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / step));
  for (let i = 0; i <= n; i++) {
    const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n;
    assert.ok(!blocked(x, z), `đoạn (${a.x.toFixed(1)},${a.z.toFixed(1)})→(${b.x.toFixed(1)},${b.z.toFixed(1)}) vướng tại (${x.toFixed(2)}, ${z.toFixed(2)})`);
  }
};
const sweepPath = (pts, blocked, groundCheck = null, from = null) => {
  assert.ok(Array.isArray(pts) && pts.length > 0, 'phải có mảng điểm đường đi');
  for (const p of pts) { assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), 'điểm đường đi phải là số'); assert.ok(!blocked(p.x, p.z), `điểm đường đi (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) đứng trong vật cản`); }
  let len = 0, prev = from;
  for (let i = 0; i < pts.length; i++) {
    if (prev) { len += Math.hypot(pts[i].x - prev.x, pts[i].z - prev.z); sampleSeg(prev, pts[i], blocked); }
    prev = pts[i];
  }
  if (groundCheck && from) groundCheck(from, pts[0]);
  if (groundCheck) for (let i = 1; i < pts.length; i++) groundCheck(pts[i - 1], pts[i]);
  return len;
};
const timed = (fn, what = 'hoạch định đường') => {
  const t0 = process.hrtime.bigint();
  const r = fn();
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  assert.ok(ms < 2000, `${what} quá chậm (không bị chặn by maxNodes): ${ms.toFixed(0)} ms`);
  return r;
};

// ============================================================================
check('gói API: đủ planNpcPath / advanceNpc / settleNpc', () => {
  need('planNpcPath'); need('advanceNpc'); need('settleNpc');
});

// --- 1. TƯỜNG MỎNG + KHE CỬA ---------------------------------------------------------------------
const WALL = [{ x0: 10, z0: -5, x1: 10.4, z1: 28 }, { x0: 10, z0: 33, x1: 10.4, z1: 65 }]; // khe cửa z 28…33
check('tường mỏng 0,4 m + khe cửa 5 m: lối chính diện đi thẳng qua cửa; lệch trục thì hoạch định qua cửa; không gồm điểm đi, đích cuối đúng, mọi đoạn (từ điểm đi) không vướng', () => {
  const plan = need('planNpcPath'), w = world(WALL);
  // chính diện cửa (5,30)→(20,30): đường thẳng xuyên cửa an toàn → trả đúng một đỉnh = đích
  const aligned = { x: 5, z: 30 }, toA = { x: 20, z: 30 };
  const ptsA = timed(() => plan(aligned, toA, w));
  sampleSeg(aligned, toA, w.blocked); // chứng minh lối thẳng thật sự an toàn (qua khe cửa)
  assert.deepEqual(ptsA, [{ x: toA.x, z: toA.z }], 'lối thẳng an toàn phải trả đúng đích');
  // lệch trục (5,22)→(20,34): đường thẳng đâm tường → phải hoạch định vòng qua khe cửa
  const from = { x: 5, z: 22 }, to = { x: 20, z: 34 };
  assert.ok(w.blocked(from.x + (to.x - from.x) * 0.35, from.z + (to.z - from.z) * 0.35), 'bố cục thử: đường thẳng lệch trục phải đâm tường');
  const pts = timed(() => plan(from, to, w));
  assert.ok(pts[0] && Math.hypot(pts[0].x - from.x, pts[0].z - from.z) > 1e-6, 'đường đi không được gồm điểm đi');
  const last = pts[pts.length - 1];
  assert.equal(last.x, to.x); assert.equal(last.z, to.z); // đích cuối ĐÚNG đích
  const len = sweepPath(pts, w.blocked, null, from); // lấy mẫu CẢ đoạn từ điểm đi tới đỉnh đầu
  assert.ok(len <= 40 + 0.01, `tổng dài đường ${len.toFixed(1)} m vượt trần 40 m`);
  // phải qua đúng khe cửa: có mẫu điểm cắt mặt tường x∈[10,10.4] nằm trong dải cửa z∈[28,33]
  let through = false;
  const all = [from, ...pts];
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1], b = all[i], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1);
    for (let k = 0; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n; if (x >= 9.9 && x <= 10.5 && z > 28 && z < 33) through = true; }
  }
  assert.ok(through, 'đường đi phải đâm qua đúng khe cửa, không đi vòng vô lý');
});

// --- 2. KHỐI CONCAVE / U (cỡ nhỏ: mọi lộ trình hợp lệ ≤ trần cứng 40 m) ---------------------------
const U = [{ x0: 10, z0: 4, x1: 20, z1: 6 }, { x0: 10, z0: 6, x1: 12, z1: 20 }, { x0: 18, z0: 6, x1: 20, z1: 20 }]; // lòng U x 12…18, miệng +z
check('khối U (concave): vào được lòng U qua cổng duy nhất (miệng +z) và ra được ngoài qua đúng miệng, không xuyên vách U', () => {
  const plan = need('planNpcPath'), w = world(U);
  const ptsIn = timed(() => plan({ x: 15, z: 26 }, { x: 15, z: 10 }, w)); // thẳng theo khe miệng → an toàn
  sweepPath(ptsIn, w.blocked, null, { x: 15, z: 26 });
  const from = { x: 15, z: 10 }, to = { x: 2, z: 10 }; // từ lòng U ra ngoài: bắt buộc luồn qua miệng
  const ptsOut = timed(() => plan(from, to, w));
  const lenOut = sweepPath(ptsOut, w.blocked, null, from);
  assert.equal(ptsOut[ptsOut.length - 1].x, 2); assert.equal(ptsOut[ptsOut.length - 1].z, 10);
  assert.ok(lenOut <= 40 + 0.01, `lộ trình ra ngoài ${lenOut.toFixed(1)} m vượt trần 40`);
  // phải ra bằng miệng: có mẫu điểm ở phía trên miệng (z > 20) trong hành lang x∈(12,18)
  let viaMouth = false;
  const all = [from, ...ptsOut];
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1], b = all[i], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1);
    for (let k = 0; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n; if (z > 20 && x > 12 && x < 18) viaMouth = true; }
  }
  assert.ok(viaMouth, 'phải luồn ra qua miệng U, không xuyên vách');
});

// --- 3. KHÔNG CẮT GÓC ----------------------------------------------------------------------------
const CORNER = [{ x0: 10, z0: 20, x1: 30, z1: 24 }];
check('không cắt góc: đường vòng qua đầu tường (dài hơn đường thẳng), không mẫu điểm nào chạm vật cản kể cả sát góc', () => {
  const plan = need('planNpcPath'), w = world(CORNER);
  const from = { x: 5, z: 10 }, to = { x: 25, z: 30 };
  const pts = timed(() => plan(from, to, w));
  const len = sweepPath(pts, w.blocked, null, from); // vướng tại mẫu nào = cắt góc tại đó (tính cả đoạn đầu)
  const straight = Math.hypot(to.x - from.x, to.z - from.z);
  assert.ok(len > straight + 0.5, `đường ${len.toFixed(1)} m ≈ đường thẳng ${straight.toFixed(1)} m — nghi cắt góc xuyên tường`);
});

// --- 4. KHÔNG TỚI ĐƯỢC CÓ CHẶN (BOUNDED) + TRẦN maxDistance (cứng ≤ 40 m) ------------------------
const SEALED = [...U, { x0: 12, z0: 20, x1: 18, z1: 22 }]; // bịt miệng U → hộp kín
check('không tới được có chặn: hộp kín trả [] nhanh (trần maxNodes); đích xa hơn trần cứng 40 m → [] kể cả khi nới maxDistance; siết maxDistance thì đường hợp lệ cũng bị chặn', () => {
  const plan = need('planNpcPath');
  const sealed = world(SEALED);
  const no = timed(() => plan({ x: 15, z: 26 }, { x: 15, z: 10 }, sealed), 'bỏ cuộc hộp kín');
  assert.deepEqual(no, [], 'đích trong hộp kín phải trả []');
  const open = world([]);
  const far = timed(() => plan({ x: 0, z: 0 }, { x: 60, z: 0 }, open), 'bỏ cuộc đích xa');
  assert.deepEqual(far, [], 'đích cách 60 m vượt trần cứng 40 m phải trả []');
  const far80 = timed(() => plan({ x: 0, z: 0 }, { x: 60, z: 0 }, { ...open, maxDistance: 80 }), 'bỏ cuộc đích xa (maxDistance 80)');
  assert.deepEqual(far80, [], 'maxDistance chỉ được siết, không được nới quá trần cứng 40 m (hợp đồng «[] nếu không có đường ≤40 m»)');
  const ok35 = timed(() => plan({ x: 0, z: 0 }, { x: 35, z: 0 }, open));
  assert.ok(ok35.length > 0, 'đích 35 m (trong trần mặc định) phải có đường');
  assert.equal(ok35[ok35.length - 1].x, 35); assert.equal(ok35[ok35.length - 1].z, 0);
  const tight = timed(() => plan({ x: 0, z: 0 }, { x: 35, z: 0 }, { ...open, maxDistance: 20 }));
  assert.deepEqual(tight, [], 'siết maxDistance 20 phải chặn đích 35 m');
});

// --- 5. GIỚI HẠN CAO ĐỘ ---------------------------------------------------------------------------
check('giới hạn cao độ: vách đứng 6 m chặn đường (trả []); bãi dốc thoai thoải 0,5 thì đi được, cao độ tăng dần đều không nhảy vạch', () => {
  const plan = need('planNpcPath');
  const cliff = world([], (x) => (x >= 30 ? 6 : 0));
  const no = timed(() => plan({ x: 10, z: 0 }, { x: 45, z: 0 }, cliff), 'bỏ cuộc vách đứng');
  assert.deepEqual(no, [], 'vách đứng 6 m (không lối vòng) phải coi là không tới được');
  const ramp = world([], (x) => (x < 30 ? 0 : x < 42 ? (x - 30) * 0.5 : 6));
  const rfrom = { x: 10, z: 0 };
  const pts = timed(() => plan(rfrom, { x: 45, z: 0 }, ramp));
  const w = { blocked: () => false };
  sweepPath(pts, w.blocked, (a, b) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2));
    let pg = ramp.ground(a.x, a.z);
    for (let k = 1; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n, g = ramp.ground(x, z); assert.ok(Math.abs(g - pg) <= 1.0, `cao độ nhảy vạch ${Math.abs(g - pg).toFixed(2)} m tại x=${x.toFixed(2)}`); pg = g; }
  });
});

// --- 6. VẬT CẢN TRỄ (cửa đóng giữa đường) + HOẠCH ĐỊNH LẠI --------------------------------------
const ROOM = [{ x0: 12, z0: -5, x1: 12.4, z1: 10 }, { x0: 12, z0: 15, x1: 12.4, z1: 27 }, { x0: 12, z0: 32, x1: 12.4, z1: 45 }]; // cửa A z 10…15, cửa B z 27…32
const DOOR_A = { x0: 12, z0: 10, x1: 12.4, z1: 15 };
check('vật cản trễ: cửa A đóng giữa đường → canReplan tự chuyển cửa B rồi tới đích, không lúc nào đứng trong tường (≤1 replan/5 s vẫn kịp)', () => {
  const advance = need('advanceNpc');
  let doorOpen = true;
  const rects = doorOpen ? ROOM : [...ROOM, DOOR_A];
  const w = { blocked: (x, z) => rects.some((r) => x > r.x0 - M && x < r.x1 + M && z > r.z0 - M && z < r.z1 + M), ground: () => 0 };
  const n = { x: 2, z: 12 }, target = { x: 24, z: 12 };
  const dt = 1 / 30;
  let t = 0, r = null, arrived = false;
  for (let i = 0; i < 9000 && !arrived; i++) {
    if (t >= 3 && doorOpen) { doorOpen = false; rects.push(DOOR_A); } // cửa đóng giữa đường
    r = advance(n, target, dt, t, { ...w, canReplan: true });
    assert.ok(r && typeof r === 'object', 'advanceNpc phải trả kết quả');
    assert.ok(!w.blocked(n.x, n.z), `NPC đứng trong vật cản tại (${n.x.toFixed(2)}, ${n.z.toFixed(2)}) lúc t=${t.toFixed(1)}`);
    if (r.arrived) arrived = true;
    t += dt;
  }
  assert.ok('moved' in r && 'arrived' in r && 'blocked' in r, 'kết quả advance phải có moved/arrived/blocked');
  assert.ok(arrived, `không tới đích sau khi cửa đóng (${t.toFixed(0)} s mô phỏng, vị trí ${n.x.toFixed(1)},${n.z.toFixed(1)})`);
  assert.ok(Math.hypot(n.x - target.x, n.z - target.z) < 1, `arrived phải đứng sát đích: (${n.x.toFixed(2)}, ${n.z.toFixed(2)})`);
});
check('ngõ cụt không canReplan: cửa đóng → báo blocked, KHÔNG tới đích, không bao giờ xuyên tường', () => {
  const advance = need('advanceNpc');
  const WALLX = [{ x0: 60, z0: -5, x1: 60.4, z1: 18 }, { x0: 60, z0: 22, x1: 60.4, z1: 40 }, { x0: 60, z0: 18, x1: 60.4, z1: 22 }]; // cửa bị ĐÓNG sẵn
  const w = world(WALLX);
  const n = { x: 50, z: 20 }, target = { x: 70, z: 20 };
  const dt = 1 / 30;
  let t = 0, everBlocked = false, arrived = false;
  for (let i = 0; i < 3000; i++) {
    const r = advance(n, target, dt, t, { ...w, canReplan: false });
    if (r.blocked) everBlocked = true;
    if (r.arrived) arrived = true;
    assert.ok(!w.blocked(n.x, n.z), `NPC xuyên/xê động vào tường tại (${n.x.toFixed(2)}, ${n.z.toFixed(2)})`);
    t += dt;
  }
  assert.ok(everBlocked, 'đứng trước cửa đóng phải có bước bị chặn (blocked = true ít nhất một lần)');
  assert.ok(!arrived, 'không được báo tới đích khi đích nằm sau tường kín');
  assert.ok(n.x < 60, `phải kẹt phía trong mặt tường x=60: x=${n.x.toFixed(2)}`);
});

// --- 7. DT GAI (quét từng bước con) ---------------------------------------------------------------
const ZIGZAG = [{ x0: 20, z0: -20, x1: 20.4, z1: 0.5 }, { x0: 20, z0: 3.5, x1: 20.4, z1: 20 }, { x0: 26, z0: 2, x1: 26.4, z1: 20 }];
check('dt gai (pha khung 1 s xen 5 ms) trong hành lang gấp khúc: quét từng bước con, không xuyên tường, tới đích; dt=0 đứng yên', () => {
  const advance = need('advanceNpc');
  const w = world(ZIGZAG);
  const n = { x: 10, z: 2 }, target = { x: 30, z: 2 };
  const SPIKES = [1, 0.005, 0.5, 0.002, 1, 0.25];
  let t = 0, arrived = false;
  for (let i = 0; i < 6000 && !arrived; i++) {
    const dtv = SPIKES[i % SPIKES.length];
    const r = advance(n, target, dtv, t, { ...w, canReplan: true });
    assert.ok(!w.blocked(n.x, n.z), `dt gai ${dtv} s làm xuyên tường: (${n.x.toFixed(2)}, ${n.z.toFixed(2)}) lúc t=${t.toFixed(2)}`);
    if (r.arrived) arrived = true;
    t += dtv;
  }
  assert.ok(arrived, `không tới đích sau chuỗi dt gai (t=${t.toFixed(0)} s, vị trí ${n.x.toFixed(1)},${n.z.toFixed(1)})`);
  const n0 = { x: 10, z: 2 };
  const r0 = advance(n0, target, 0, 0, { ...w, canReplan: false });
  assert.ok(Math.hypot(n0.x - 10, n0.z - 2) < 1e-9, 'dt = 0 phải đứng yên');
  assert.ok(!r0.moved, 'dt = 0 không được báo moved');
});

// --- 8. SETTLE ------------------------------------------------------------------------------------
check('settle: đẩy NPC ra khỏi tường (đúng bán kính 4), đứng chỗ trống giữ nguyên, chôn sâu quá bán kính → false', () => {
  const settle = need('settleNpc');
  const w = world([{ x0: 10, z0: 0, x1: 10.4, z1: 30 }]);
  const n = { x: 10.2, z: 5 }; // thân chồng tường
  const x0 = n.x, z0 = n.z;
  const ok = settle(n, w);
  assert.equal(ok, true, 'đẩy khỏi tường phải thành công');
  assert.ok(!w.blocked(n.x, n.z), `sau settle vẫn vướng tại (${n.x.toFixed(2)}, ${n.z.toFixed(2)})`);
  assert.ok(Math.hypot(n.x - x0, n.z - z0) <= 4.05, `settle phải giữ trong bán kính 4: dịch ${(Math.hypot(n.x - x0, n.z - z0)).toFixed(2)} m`);
  const free = { x: 20, z: 20 };
  assert.equal(settle(free, w), true, 'đang đứng chỗ trống → true');
  assert.ok(Math.hypot(free.x - 20, free.z - 20) < 0.01, 'chỗ trống không được xê dịch');
  const buried = world([{ x0: 100, z0: 100, x1: 140, z1: 140 }]);
  const deep = { x: 120, z: 120 }; // mép tự do gần nhất ≥ 20 m > bán kính 4
  assert.equal(settle(deep, buried), false, 'chôn sâu quá bán kính phải trả false');
});

// =================================================================================================
console.log(fails.length ? `\n${fails.length} test TRƯỢT:` : '');
for (const f of fails) console.log('  - ' + f);
if (!NAV) console.log(`\n→ ĐỎ: ${MODULE_MISSING}\n  (đây là trạng thái TDD đúng — test viết trước, không tự vá code sản phẩm)`);
console.log(fails.length ? `\n${pass} test đạt, ${fails.length} trượt` : `\n${pass} test đạt`);
process.exit(fails.length ? 1 : 0);
