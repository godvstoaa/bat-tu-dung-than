// ============================================================================
//  TEST DI CHUYỂN TỰ DO (motion.js — thuần Node): nhảy / nhảy hai lần, lượn rơi chậm, chạy nhanh tốn thể lực,
//  leo bám công trình (chỉ VIP) rồi đứng trên mái, bước ra mép rơi xuống, bơi / lội / dòng chảy / gầm cầu (water.js).
// ============================================================================
import assert from 'node:assert/strict';
import * as MO from '../src/game/motion.js';
import { addSolidOBB, addTall, addSolidSegment, addSolid3, addBlock, blockedStatic, blockedByBuilding } from '../src/game/obstacles.js';
import { blockedAt, worldToTile } from '../src/game/world.js';
import { MOAT, CANAL_WATER } from '../src/game/canals.js';
import * as T from '../src/game/terrain.js';
import * as MV from '../src/game/movement.js';
import { riverPoints } from '../src/game/waterways.js';
import { riverBridges, deckTop, bridgePlatforms } from '../src/game/bridges.js';
import { addPlatform } from '../src/game/obstacles.js';
// nền mặt cầu lớn (landmarks.js đăng ký lúc dựng — test tự đăng ký)
for (const b of riverBridges()) for (const q of bridgePlatforms(b)) addPlatform(q.x, q.z, q.w, q.d, q.ry, q.top, q.top - b.thick);

let pass = 0;
const fails = [];
const check = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.log(`  ✗ ${name}`); }
};
const dt = 1 / 60, BASE = 5.6;
const run = (p, input, sec) => { let r; for (let t = 0; t < sec; t += dt) { r = MO.moveFree(p, input, dt, BASE); input.jump = false; } return r; };
const idle = { dx: 0, dz: 0 };
// khối nhà thử ở vùng phẳng (Ngoại Thành cung Chấn): 6 × 6 m, mái cao 10 m
const BX = 250, BZ = 0;
addSolidOBB(BX, BZ, 3, 3, 0); addTall(BX, BZ, 3, 3, 0, 10);

check('nhảy: bật lên rồi rơi về đất; nhảy hai lần (khinh công) cao hơn', () => {
  const p = { x: BX - 20, z: 0 }; run(p, idle, 0.2);
  assert.equal(p.y3, 0);
  let peak = 0; MO.moveFree(p, { ...idle, jump: true }, dt, BASE); for (let i = 0; i < 90; i++) { MO.moveFree(p, idle, dt, BASE); peak = Math.max(peak, p.y3); }
  assert.ok(peak > 1 && peak < 2, `đỉnh nhảy ${peak.toFixed(2)}`); assert.equal(p.y3, 0); assert.equal(p.air, false);
  let peak2 = 0; MO.moveFree(p, { ...idle, jump: true }, dt, BASE); for (let i = 0; i < 20; i++) MO.moveFree(p, idle, dt, BASE);
  MO.moveFree(p, { ...idle, jump: true }, dt, BASE); for (let i = 0; i < 120; i++) { MO.moveFree(p, idle, dt, BASE); peak2 = Math.max(peak2, p.y3); }
  assert.ok(peak2 > peak + 0.8, `nhảy hai lần ${peak2.toFixed(2)} > ${peak.toFixed(2)}`);
});
check('lượn: giữ Space khi rơi — rơi chậm (≤ 2,2 m/s) và lướt nhanh hơn', () => {
  const p = { x: BX - 20, z: 10, y3: 30, vy: 0, stamina: 100 };
  for (let i = 0; i < 60; i++) MO.moveFree(p, { dx: 1, dz: 0, hold: true }, dt, BASE);
  assert.ok(p.vy >= -MO.GLIDE_FALL - 1e-6 && p.gliding, `vy ${p.vy}`);
  const q = { x: BX - 20, z: 14, y3: 30, vy: 0, stamina: 100 };
  for (let i = 0; i < 60; i++) MO.moveFree(q, { dx: 1, dz: 0 }, dt, BASE);
  assert.ok(p.y3 > q.y3 + 5, 'lượn phải rơi chậm hơn'); assert.ok(p.x - (BX - 20) > q.x - (BX - 20), 'lượn lướt xa hơn');
});
check('chạy nhanh (Shift): nhanh gấp ~1,9, tốn thể lực; đứng nghỉ hồi lại', () => {
  const a = { x: BX - 60, z: 20 }, b = { x: BX - 60, z: 24 };
  run(a, { dx: 1, dz: 0 }, 1); run(b, { dx: 1, dz: 0, sprint: true }, 1);
  assert.ok((b.x - (BX - 60)) / (a.x - (BX - 60)) > 1.7);
  assert.ok(b.stamina < 95); const s0 = b.stamina; run(b, idle, 1); assert.ok(b.stamina > s0);
});
check('hồi quy 25/11: người chơi vào game với y3 đặt sẵn, chưa có stamina → thể lực phải là số, chạy nhanh / nhảy đôi vẫn chạy', () => {
  const a = { x: BX - 60, z: 28, y3: 0, vy: 0 }, b = { x: BX - 60, z: 32, y3: 0, vy: 0 }; // y3 có sẵn như main.js đặt, KHÔNG có stamina
  run(a, { dx: 1, dz: 0 }, 1); run(b, { dx: 1, dz: 0, sprint: true }, 1);
  assert.ok(Number.isFinite(b.stamina) && Number.isFinite(a.stamina), `stamina ${a.stamina} / ${b.stamina}`);
  assert.ok((b.x - (BX - 60)) / (a.x - (BX - 60)) > 1.7, 'chạy nhanh phải nhanh hơn đi thường');
  const j = { x: BX - 60, z: 36, y3: 0, vy: 0 }; run(j, idle, 0.3);
  let peak = 0; MO.moveFree(j, { ...idle, jump: true }, dt, BASE); for (let i = 0; i < 90; i++) { MO.moveFree(j, idle, dt, BASE); peak = Math.max(peak, j.y3); }
  let peak2 = 0; MO.moveFree(j, { ...idle, jump: true }, dt, BASE); for (let i = 0; i < 20; i++) MO.moveFree(j, idle, dt, BASE);
  MO.moveFree(j, { ...idle, jump: true }, dt, BASE); for (let i = 0; i < 120; i++) { MO.moveFree(j, idle, dt, BASE); peak2 = Math.max(peak2, j.y3); }
  assert.ok(peak2 > peak + 0.8, `nhảy đôi ${peak2.toFixed(2)} > ${peak.toFixed(2)}`);
  // stamina hỏng giữa chừng (NaN do dữ liệu cũ) cũng phải tự lành, còn stamina hợp lệ thì KHÔNG bị đặt lại
  const k = { x: BX - 60, z: 40, y3: 0, vy: 0, stamina: NaN }; run(k, idle, 0.2); assert.ok(Number.isFinite(k.stamina));
  const m = { x: BX - 60, z: 44, y3: 0, vy: 0, stamina: 37 }; MO.moveFree(m, idle, dt, BASE); assert.ok(m.stamina >= 37 && m.stamina < 38.5, `giữ thể lực cũ: ${m.stamina}`);
});
check('leo trèo: không VIP bị chặn (nhắc mở khoá); VIP đu bám leo lên tới mái 10 m rồi đứng trên mái', () => {
  const n = { x: BX - 3.8, z: BZ };
  const r = run(n, { dx: 1, dz: 0 }, 1);
  assert.equal(r.blockedMsg, 'climb'); assert.ok(n.x < BX - 3.2 && n.y3 < 0.1, 'không VIP không được leo');
  const v = { x: BX - 3.8, z: BZ };
  run(v, { dx: 1, dz: 0, canClimb: true }, 3.4);
  assert.ok(Math.abs(v.y3 - 10) < 0.2 && !v.air, `đứng trên mái: y=${v.y3.toFixed(2)}`); assert.ok(v.x > BX - 3, 'đã bước lên mái');
  // đi trên mái, bước ra mép bên kia: rơi xuống đất
  run(v, { dx: 1, dz: 0, canClimb: true }, 3);
  assert.ok(v.x > BX + 3 && Math.abs(v.y3) < 0.05, `rơi về đất: x=${v.x.toFixed(1)} y=${v.y3.toFixed(2)}`);
});
check('v4 bơi: từ kè sông trong thành bước xuống thì nổi nhấp nhô quanh «mặt nước − 1 m», bơi chậm', () => {
  const Q = riverPoints().find((q) => T.cityOctDist(q.x, q.z) < -300); // đoạn sông giữa thành, kè đứng
  const nx = -Q.tz, nz = Q.tx, s0 = Q.w + 3;
  const p = { x: Q.x + nx * s0, z: Q.z + nz * s0 }; run(p, idle, 0.3);
  assert.ok(Math.abs(p.y3 - 0) < 0.6, `đứng bờ kè y=${p.y3}`);
  run(p, { dx: -nx, dz: -nz }, 2.5); // bước ra mép kè, rơi xuống sông
  let lo = 9, hi = -9; for (let i = 0; i < 240; i++) { MO.moveFree(p, idle, dt, BASE); if (i > 120) { lo = Math.min(lo, p.y3); hi = Math.max(hi, p.y3); } }
  assert.ok(p.swim, 'phải đang bơi');
  assert.ok(lo > T.WATER - MO.FLOAT - 0.6 && hi < T.WATER - MO.FLOAT + 0.6, `nổi ${lo.toFixed(2)}…${hi.toFixed(2)}`);
  const x0 = p.x, z0 = p.z; run(p, { dx: -nx, dz: -nz }, 2); const v = Math.hypot(p.x - x0, p.z - z0) / 2;
  assert.ok(v > 0.3 && v < 3, `bơi ${v.toFixed(2)} m/s`);
});
// điểm giữa sông Huyền Hà (đoạn thẳng phía Nam thành) và hướng xuôi dòng
const RP = riverPoints().find((q) => q.x > -3300 && q.x < -2600 && T.cityOctDist(q.x, q.z) > 150); // v4: đoạn sông ngoài thành (bờ tự nhiên có bãi nông)
check('sông: bơi thường ngược dòng giữa lạch gần như đứng yên (≤ 0,25 m/s), xuôi dòng nhanh hơn hẳn; gắng sức thì tiến được', () => {
  const up = { x: RP.x, z: RP.z, y3: T.WATER - 1, stamina: 100 }, dn = { x: RP.x, z: RP.z, y3: T.WATER - 1, stamina: 100 };
  run(up, idle, 0.5); run(dn, idle, 0.5);
  const a0 = [up.x, up.z], b0 = [dn.x, dn.z];
  run(up, { dx: -RP.tx, dz: -RP.tz }, 6); run(dn, { dx: RP.tx, dz: RP.tz }, 6);
  const prog = (p, o, sg) => ((p.x - o[0]) * RP.tx + (p.z - o[1]) * RP.tz) * sg / 6;
  const vu = prog(up, a0, -1), vd = prog(dn, b0, 1);
  assert.ok(up.swim && dn.swim, 'đang bơi giữa sông');
  assert.ok(vu < 0.25, `ngược dòng ${vu.toFixed(2)} m/s`); assert.ok(vd > 2, `xuôi dòng ${vd.toFixed(2)} m/s`);
  const sp = { x: RP.x, z: RP.z, y3: T.WATER - 1, stamina: 100 }; run(sp, idle, 0.5); const s0 = [sp.x, sp.z];
  run(sp, { dx: -RP.tx, dz: -RP.tz, sprint: true }, 4);
  assert.ok(prog(sp, s0, -1) * 6 / 4 > 0.6, 'gắng sức tiến được ngược dòng');
});
check('kiệt sức: không chìm, chỉ nổi và trôi theo dòng', () => {
  const p = { x: RP.x, z: RP.z, y3: T.WATER - 1, stamina: 0 }; run(p, idle, 0.5); const o = [p.x, p.z];
  run(p, { dx: -RP.tx, dz: -RP.tz }, 5);
  const d = (p.x - o[0]) * RP.tx + (p.z - o[1]) * RP.tz;
  assert.ok(p.swim && p.y3 > T.WATER - 1.5, 'vẫn nổi'); assert.ok(d > 3, `trôi xuôi ${d.toFixed(1)} m`);
});
check('lội: nước 0,5–1,3 m đi chậm còn ~0,6, không chạy nhanh được', () => {
  // tìm điểm ven sông sâu ~0,9 m
  let q = null;
  for (let o = RP.w - 1; o > 0 && !q; o -= 0.25) { const x = RP.x - RP.tz * o, z = RP.z + RP.tx * o, d = T.WATER - T.heightAt(x, z); if (d > 0.8 && d < 1.0) q = { x, z }; }
  assert.ok(q, 'có bãi nông');
  const p = { x: q.x, z: q.z }; run(p, idle, 0.5);
  assert.ok(p.wade && !p.swim, `đang lội (wade=${p.wade} swim=${p.swim})`);
  const w0 = [p.x, p.z]; MO.moveFree(p, { dx: RP.tx, dz: RP.tz, sprint: true }, 0.2, BASE);
  const v = Math.hypot(p.x - w0[0], p.z - w0[1]) / 0.2;
  assert.ok(Math.abs(v - BASE * MO.WADE.speed) < 0.3, `lội ${v.toFixed(2)} m/s`);
});
check('cầu: đi trên mặt Nam Môn Đại Kiều; bơi dưới gầm cầu không bị nhấc lên mặt cầu', () => {
  const b = riverBridges()[0];
  const top = { x: b.x, z: b.z }; run(top, idle, 0.4);
  assert.ok(Math.abs(top.y3 - deckTop(b, 0)) < 0.1, `trên cầu y=${top.y3.toFixed(1)} (mặt ${deckTop(b, 0).toFixed(1)})`);
  const sw = { x: b.x + 3, z: b.z + 5, y3: T.WATER - 1, stamina: 100 }; run(sw, idle, 1);
  assert.ok(sw.swim && sw.y3 < T.WATER + 0.5, `dưới gầm: swim=${sw.swim} y=${sw.y3.toFixed(1)}`);
});

// --- ĐẠP NƯỚC (P14 — movement.js) ---------------------------------------------------------------------------------
check('đạp nước: mặt sóng thành mặt đi được (không bơi), thân pháp tốn 2 thể lực / giây, hết thì rơi xuống bơi; đồ Ngọc không tốn sức', () => {
  const tp = MV.waterWalkOf({ level: 10, yong: { primary: '水' } }), item = MV.waterWalkOf({ owned: ['hai_ho_than'] });
  assert.equal(tp.id, 'thuy_thuong_phieu'); assert.equal(item.stamina, 0);
  assert.equal(MV.waterWalkOf({ level: 9, yong: { primary: '水' } }), null); assert.equal(MV.waterWalkOf({ level: 12, yong: { accent: '水' } }).id, 'thuy_thuong_phieu');
  assert.equal(MV.waterWalkOf({ level: 15, everPerk: true }).id, 'lang_ba'); assert.equal(MV.waterWalkOf({ level: 15 }), null);
  const p = { x: RP.x, z: RP.z, y3: T.WATER - 1, stamina: 100 };
  const go = (q, ww, secs) => { for (let i = 0; i < secs * 30; i++) MO.moveFree(q, { dx: 0, dz: 0, ww }, 1 / 30, 4); };
  go(p, tp, 1);
  const lv = MO.waterLevelAt(p.x, p.z, p.y3 - 0.1);
  assert.ok(!p.swim && p.waterWalk, 'đứng trên mặt nước'); assert.ok(Math.abs(p.y3 - (lv + 0.02)) < 0.15, `cao ${p.y3.toFixed(2)} vs mặt ${lv.toFixed(2)}`);
  const s1 = p.stamina; go(p, tp, 2); assert.ok(Math.abs((s1 - p.stamina) - 4) < 0.5, `tốn ${(s1 - p.stamina).toFixed(2)} / 2 giây`);
  go(p, tp, 60); assert.ok(p.swim && !p.waterWalk && p.wwLost, 'hết thể lực thì rơi xuống bơi');
  const q = { x: RP.x, z: RP.z, y3: T.WATER - 1, stamina: 50 }; go(q, item, 20); assert.ok(q.waterWalk && q.stamina >= 50, 'Hài Hộ Thân không tốn sức');
});

// --- CHỐNG XUYÊN TƯỜNG KHI BƯỚC DÀI / DT GAI (bảng «Không xuyên tường» — GAME-WORLD-AAA-2026-11-22 §1) -------------
// tường mỏng 0,5 m dọc z tại x=250 (z 18…42) và mặt cầu mỏng 0,45 m tại (260,−40) — vùng phẳng đã dò (h=0, không vật cản)
addSolidSegment(250, 18, 250, 42, 0.25);
addPlatform(260, -40, 12, 12, 0, 6, 5.55);

check('bước dài (khung 0,7 s chạy nhanh ~7,4 m): không phóng qua tường mỏng 0,5 m hay cả khối nhà sâu 6 m trong MỘT khung', () => {
  const p = { x: 246, z: 30 };
  MO.moveFree(p, { dx: 1, dz: 0, sprint: true }, 0.7, BASE);
  assert.ok(p.x < 249.5, `đã phóng xuyên tường mỏng trong 1 khung: x=${p.x.toFixed(2)}`);
  assert.ok(!blockedStatic(p.x, p.z), `kết thúc khung phải đứng chỗ không vướng: (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
  const q = { x: BX - 3.6, z: BZ };
  MO.moveFree(q, { dx: 1, dz: 0, sprint: true }, 0.7, BASE);
  assert.ok(q.x < BX + 3, `đã phóng xuyên khối nhà sâu 6 m trong 1 khung: x=${q.x.toFixed(2)}`);
  assert.ok(!blockedStatic(q.x, q.z), 'kết thúc khung phải đứng chỗ không vướng');
  // chứng minh vật cản thật sự đặc: bước nhỏ bình thường bị chặn trước tường, không qua được
  const s = { x: 246, z: 30 };
  for (let i = 0; i < 60; i++) MO.moveFree(s, { dx: 1, dz: 0 }, dt, BASE);
  assert.ok(s.x < 249.6, `bước nhỏ vẫn phải bị tường chặn: x=${s.x.toFixed(2)}`);
});
check('đi chéo đâm mặt tường: trượt dọc theo tường (thành phần song song vẫn tiến), thân không vào trong nhà', () => {
  const p = { x: BX - 3.8, z: BZ - 2 };
  let inside = false;
  for (let i = 0; i < 60; i++) {
    MO.moveFree(p, { dx: Math.SQRT1_2, dz: Math.SQRT1_2 }, dt, BASE);
    if (blockedStatic(p.x, p.z)) inside = true;
  }
  assert.ok(!inside, 'thân không được vào trong khối nhà khi trượt chéo');
  assert.ok(p.x < BX - 3.1, `không xuyên mặt tường: x=${p.x.toFixed(2)}`);
  assert.ok(p.z > BZ - 1, `trượt dọc tường phải tiến được: z=${p.z.toFixed(2)}`);
});
check('dt gai khi rơi từ cao: đáp đúng mặt đất / mặt cầu mỏng 0,45 m, không hụt xuyên sàn (kể cả khung 1 s)', () => {
  const g = { x: 250, z: -30 };
  for (const big of [1, 1, 0.5]) MO.moveFree(g, idle, big, BASE);
  assert.equal(g.air, false);
  assert.ok(Math.abs(g.y3 - T.heightAt(250, -30)) < 1e-6, `đáp đúng đất: y3=${g.y3}`);
  const d = { x: 260, z: -40, y3: 30, vy: 0 };
  for (const big of [1, 1, 0.5, 1]) MO.moveFree(d, idle, big, BASE);
  assert.ok(d.y3 >= 6 - 1e-6, `hụt xuyên mặt cầu mỏng: y3=${d.y3.toFixed(2)}`);
  assert.ok(Math.abs(d.y3 - 6) < 0.02 && !d.air, `đáp trên mặt cầu: y3=${d.y3.toFixed(2)} air=${d.air}`);
});
check('tách tầng Đảo Bay (y = 460) vs mặt đất (y = 0): nhà/khối 2D dưới đất không chặn đảo bay; nhà 3D trên đảo vẫn chặn dù dưới đất có addTall', () => {
  addSolidOBB(-139, -33, 4, 4, 0); addTall(-139, -33, 4, 4, 0, 12);
  addBlock(0, 205, 3);
  addSolidOBB(-170, -40, 5, 5, 0); addTall(-170, -40, 5, 5, 0, 12);
  addSolid3(-170, -40, 8, 5, 0, T.SKY_Y - 0.5, T.SKY_Y + 16.8);
  const tDoor = worldToTile(-139, -33), tArr = worldToTile(0, 205), tHall = worldToTile(-170, -40);
  // Cửa villa_daisanh & SKY_ARRIVE ở y = 460 hoàn toàn thông; mặt đất y = 0 vẫn chặn
  assert.equal(blockedByBuilding(-139, -33, T.SKY_Y), false);
  assert.equal(blockedAt(tDoor.x, tDoor.y, { ...tDoor, y3: T.SKY_Y }), false);
  assert.equal(MO.surfaceAt(-139, -33, T.SKY_Y).solid, false);
  assert.equal(blockedByBuilding(0, 205, T.SKY_Y), false);
  assert.equal(blockedAt(tArr.x, tArr.y, { ...tArr, y3: T.SKY_Y }), false);
  assert.equal(MO.surfaceAt(0, 205, T.SKY_Y).solid, false);
  assert.equal(blockedByBuilding(-139, -33, 0), true);
  assert.equal(blockedAt(tDoor.x, tDoor.y, { ...tDoor, y3: 0 }), true);
  assert.equal(blockedByBuilding(0, 205, 0), true);
  // Công trình 3D trên đảo bay phải chặn kể cả khi bên dưới có nhà mặt đất addTall = 12
  assert.equal(blockedByBuilding(-170, -40, T.SKY_Y), true);
  assert.equal(blockedAt(tHall.x, tHall.y, { ...tHall, y3: T.SKY_Y }), true);
  const sHall = MO.surfaceAt(-170, -40, T.SKY_Y);
  assert.ok(sHall.solid && !sHall.onTop, 'addSolid3 trên đảo bay không được bị tall mặt đất biến thành onTop');
  const p = { x: -160, z: -40, y3: T.SKY_Y, vy: 0, stamina: 100 };
  run(p, { dx: -1, dz: 0 }, 1);
  assert.ok(p.x >= -162.1, `người chơi không được đi xuyên công trình đảo bay: x=${p.x.toFixed(2)}`);
});

console.log(fails.length ? `\n${fails.length} test TRƯỢT:` : '');
for (const f of fails) console.log('  - ' + f);
console.log(fails.length ? `\n${pass} test đạt, ${fails.length} trượt` : `\n${pass} test đạt`);
process.exit(fails.length ? 1 : 0);
