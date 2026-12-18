// ============================================================================
//  TEST «Đạo Diễn Va Chạm» (src/game/impact/*) — thuần Node, chạy pipeline THẬT (cùng cảnh, cùng mã) không cần WebGL:
//   1. phân cấp T0–T3 theo đúng ngưỡng · 2. công thức 8 nền × 4 cấp × 3 mức đồ hoạ · 3. QUAN SÁT VIÊN trên moveFree THẬT
//   (nhảy / nhảy đôi / mái 10 m / 18 m / lượn / sàn thấp / sông / tường / đứng yên / dốc 22° / dịch chuyển) ·
//   4. TẤT ĐỊNH (chạy 2 lần giống hệt từng byte; nguồn không Math.random) · 5. pool không tràn · 6. không cấp phát
//   (quét nguồn update() + profiler lấy mẫu heap của V8) · 7. dispose đúng một lần mỗi geometry / material / texture ·
//   8. decal bám ĐÚNG lưới địa hình đang vẽ · 9. đường GLB / atlas Blender · 10. móc còn khớp cây nguồn · 11. ?impact=off.
//    node scripts/test-game-impact.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { Session } from 'node:inspector';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import * as MO from '../src/game/motion.js';
import { addSolidOBB, addTall, addPlatform } from '../src/game/obstacles.js';
import { riverBridges, bridgePlatforms } from '../src/game/bridges.js';
import { riverPoints } from '../src/game/waterways.js';
import * as T from '../src/game/terrain.js';
import { chunkData } from '../src/game/terrain-mesh.js';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const U = (f) => pathToFileURL(ROOT + f).href;
for (const b of riverBridges()) for (const q of bridgePlatforms(b)) addPlatform(q.x, q.z, q.w, q.d, q.ry, q.top, q.top - b.thick);   // như test-game-motion
const C = await import(U('src/game/impact/impact-core.js'));
const R = await import(U('src/game/impact/impact-recipes.js'));
const SF = await import(U('src/game/impact/impact-surface.js'));
const ST = await import(U('src/game/impact/impact-standin.js'));
const DM = await import(U('src/game/impact/impact-debris-mesh.js'));
const FXD = await import(U('src/game/impact/impact-fx-decal.js'));
const FXB = await import(U('src/game/impact/impact-fx-debris.js'));
const AS = await import(U('src/game/impact/impact-assets.js'));
const I = await import(U('src/game/impact/impact.js'));
const { EV_NAMES } = C;

let pass = 0; const fails = [];
const check = (name, fn) => {
  const done = (note) => { pass++; console.log(`  ✓ ${name}${note ? ` — ${note}` : ''}`); };
  const fail = (e) => { fails.push(`${name} → ${e.message}`); console.log(`  ✗ ${name} → ${e.message}`); };
  try { const r = fn(); if (r && r.then) return r.then(done, fail); done(r === undefined ? '' : r); } catch (e) { fail(e); }
  return null;
};
const dt = 1 / 60, BASE = 5.6, BX = 250, FLAT = { x: BX - 20, z: 0 };
addSolidOBB(BX, 0, 3, 3, 0); addTall(BX, 0, 3, 3, 0, 10);                       // khối nhà thử 6 × 6 m, mái 10 m (như test-game-motion)

// ---------------------------------------------------------------- dựng Đạo Diễn + mô phỏng y main.js freeStep
function make(quality = 'high') {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.3, 9000); camera.position.set(0, 3, 8); camera.updateMatrixWorld();
  const d = I.createImpact(scene, { quality, camera, scheduler: null, ripple: (x, y, z, s, life) => ripples.push([x, y, z, s, life]) });
  const ripples = []; d.ripples = ripples;
  d.flush();
  return { d, scene, camera, ripples };
}
function sim(d, at = FLAT) {
  const S = { log: [], t: 0, ctx: { px: at.x, py: 0, pz: at.z, heading: 0, walking: false, sitting: false, night: 0, wade: false, cheap: false } };
  S.step = (P, inp, sprint = false) => {
    const preAir = !!P.air, preVy = P.vy || 0;
    const input = { dx: inp.dx || 0, dz: inp.dz || 0, mag: inp.mag == null ? 1 : inp.mag, sprint, jump: !!inp.jump, hold: !!inp.hold, canClimb: false };
    const before = { land: d.count.land, slide: d.count.slide, waterIn: d.count.waterIn, head: d.count.head, bump: d.count.bump, takeoff: d.count.takeoff };
    MO.moveFree(P, input, dt, BASE);
    if (preAir && !P.air && preVy < -4) {                                            // = FXJ.land(...) ở main.js
      d.feedLand(P.x, P.y3, P.z, preVy, false);
    }
    const ev = d.observe(P, { dx: input.dx, dz: input.dz, mag: input.mag, preAir, preVy }, dt);
    const nm = ev && ev.kind ? EV_NAMES[ev.kind] : '';
    if (nm && before[nm] != null && d.count[nm] > before[nm]) S.log.push({ kind: ev.kind, name: nm, v: ev.v, s: ev.s, x: P.x, z: P.z, t: S.t });
    else if (nm === 'fallStart') S.log.push({ kind: ev.kind, name: nm, v: ev.v, s: ev.s, x: P.x, z: P.z, t: S.t });
    else for (const k in before) if (d.count[k] > before[k]) S.log.push({ kind: 1, name: k, v: k === 'waterIn' ? -preVy : -preVy + 10 * dt, s: 0, x: P.x, z: P.z, t: S.t });
    return ev;
  };
  S.run = (P, inp, secs, sprint = false) => {
    for (let i = 0; i < Math.round(secs * 60); i++) {
      S.step(P, inp, sprint); inp = { dx: inp.dx, dz: inp.dz, jump: false, hold: inp.hold, mag: inp.mag };
      S.t += dt; Object.assign(S.ctx, { px: P.x, py: P.y3, pz: P.z }); d.update(dt, S.t, S.ctx);
    }
    return S.log;
  };
  S.tick = (secs) => { for (let i = 0; i < Math.round(secs * 60); i++) { S.t += dt; d.update(dt, S.t, S.ctx); } };
  S.prime = (P) => S.run(P, idle, 0.12);                                            // bước đầu sau khi tạo là bước «đặt mốc» (không sự kiện)
  S.runUntil = (P, inp, name, maxSecs) => {                                         // chạy tới khi gặp sự kiện `name`
    const n0 = S.log.length;
    for (let i = 0; i < Math.round(maxSecs * 60); i++) {
      S.step(P, inp); inp = { dx: inp.dx, dz: inp.dz, hold: inp.hold, mag: inp.mag };
      S.t += dt; Object.assign(S.ctx, { px: P.x, py: P.y3, pz: P.z }); d.update(dt, S.t, S.ctx);
      if (S.log.length > n0 && S.log[S.log.length - 1].name === name) break;      // chỉ dừng khi CÓ sự kiện MỚI tên đó
    }
    return S.log;
  };
  return S;
}
const idle = { dx: 0, dz: 0 };
const GRASS = { x: 2180, z: 0 };                                                     // đồng bằng sát tường thành đông (cỏ, nền 0,44 m) — điểm thử của phiên chính
const fresh = (x, z) => { const p = { x, z }; MO.moveFree(p, { ...idle }, dt, BASE); return p; };
const ofKind = (log, k) => log.filter((e) => e.name === k);

// ================================================================ 1. phân cấp
check('phân cấp: 3,99 → không · 4 → T0 · 6,97 → T0 · 10,93 → T1 · 13,83 → T1 · 14 → T2 · 21,9 → T2 · 22 → T3 · 130 → T3 (trần 30)', () => {
  const got = [3.99, 4, 6.97, 10.93, 13.83, 14, 21.9, 22, 130].map((v) => C.tierOf(v));
  assert.deepEqual(got, [-1, 0, 0, 1, 1, 2, 2, 3, 3]);
  assert.equal(C.tierOf(C.V_CAP + 100), 3);
  return got.join(' ');
});
check('cú đâm: < 3 không · đi bộ 5,6 = B0 · chạy nhanh 10,64 = B1', () => { assert.equal(C.bumpTier(2), -1); assert.equal(C.bumpTier(5.6), 0); assert.equal(C.bumpTier(10.64), 1); });
check('rung máy theo cấp: T0 KHÔNG rung · T1 light · T2 medium · T3 heavy (mọi cú nhảy hôm nay đều medium)', () => {
  const p = R.makePlan();
  assert.deepEqual([0, 1, 2, 3].map((t) => R.planLand('dirt', t, 'high', false, 6, p).buzz), ['', 'light', 'medium', 'heavy']);
  assert.deepEqual([0, 1].map((t) => R.planBump('stone', t, 'high', false, p).buzz), ['', 'light']);
});

// ================================================================ 2. công thức nền × cấp × mức đồ hoạ
check('8 nền × 4 cấp × 3 mức đồ hoạ đều có công thức; số hạt ≤ pool; nhảy thường 0,5–1,2 m KHÔNG nứt đất', () => {
  const p = R.makePlan(), atlas = { cells: R.atlasCells(R.PROC_CELLS), neutral: true };
  let n = 0;
  for (const s of R.SURFACES) for (let t = 0; t < 4; t++) for (const q of ['low', 'mid', 'high']) {
    if (s === 'water') { R.planWater(t, q, false, p); assert.ok(p.drops >= 0 && p.drops <= R.POOL.particle.high, `${s} T${t} ${q}`); continue; }
    R.planLand(s, t, q, false, 6 + 7 * t, p);
    assert.ok(Number.isFinite(p.dust) && p.dust >= 0 && p.dust <= 96, `${s} T${t} ${q} dust ${p.dust}`);
    assert.ok(p.debris >= 0 && p.debris <= 32, `${s} T${t} ${q} debris ${p.debris}`);
    if (q === 'low') { assert.equal(p.dust, 0); assert.equal(p.debris, 0); assert.ok(p.nDecal <= 2); assert.ok(p.cam, 'mức low một mình vẫn có xung camera — chỉ máy hạ bậc (cheap) mới tắt'); }
    R.planLand(s, t, q, true, 6 + 7 * t, p); assert.equal(p.cam, null, `${s} T${t} ${q} cheap: không xung camera`); assert.equal(p.dust, 0); assert.equal(p.pose, '');
    if (t === 0) assert.equal(p.nDecal, 0, `${s}: T0 không decal`);
    n++;
  }
  for (const v of [5, 5.6, 6.8, 8]) for (const s of R.SURFACES) { R.planLand(s, C.tierOf(v), 'high', false, v, p, atlas); assert.equal(p.nDecal, 0, `${s} v=${v}`); }
  R.planLand('dirt', 2, 'high', false, 18, p, atlas); assert.ok(p.nDecal >= 1 && p.debris >= 9, 'T2 đất: hố + ≥ 9 mảnh');
  R.planLand('dirt', 3, 'high', false, 27, p, atlas); assert.ok(p.nDecal >= 2 && p.debris >= 14, 'T3 đất: nứt + hố + ≥ 14 mảnh');
  return `${n} tổ hợp`;
});
check('đá: T2 kẻ tóc · T3 nhánh (KHÔNG thêm lớp cháy — một cú rơi không cháy, và hai lớp nhân nhau làm decal đen kịt, ảnh 26/11); đá lát: T1 xước; gỗ: xước từ T2; nước: không bụi, không decal', () => {
  const p = R.makePlan(), atlas = { cells: R.atlasCells(R.PROC_CELLS), neutral: true };
  R.planLand('rock', 2, 'high', false, 18, p, atlas); assert.equal(p.nDecal, 1);
  R.planLand('rock', 3, 'high', false, 27, p, atlas); assert.deepEqual(p.decal.map((x) => x.kind).slice(0, p.nDecal), ['paving_crack']);
  R.planLand('stone', 1, 'high', false, 10, p, atlas); assert.equal(p.decal[0].kind, 'scratch');
  R.planLand('wood', 1, 'high', false, 10, p, atlas); assert.equal(p.nDecal, 0);
  R.planLand('wood', 2, 'high', false, 16, p, atlas); assert.equal(p.decal[0].kind, 'scratch');
  R.planWater(3, 'high', false, p); assert.equal(p.dust, 0); assert.equal(p.nDecal, 0); assert.ok(p.drops >= 14);
});
check('mức low: 0 mảnh vỡ · 0 hạt · 0 dấu chân · decal ≤ 6 · vẫn có âm thanh + rung máy', () => {
  const { d } = make('low');
  try {
    assert.equal(d.fx.parts.mesh, null); assert.equal(d.fx.decals.capacity, 6); assert.equal(d.fx.decals.nImpact, 6);
    d.land(FLAT.x, 0, FLAT.z, 26, 'dirt'); d.land(FLAT.x + 3, 0, FLAT.z, 30, 'stone'); d.land(FLAT.x + 6, 0, FLAT.z, 30, 'snow');
    d.update(dt, 0.1, { px: FLAT.x, py: 0, pz: 0 });
    const s = d.stats();
    assert.equal(s.debris, 0); assert.equal(s.particles, 0); assert.ok(s.decalsImpact <= 6 && s.decalsImpact > 0);
    assert.equal(d.footstep(FLAT.x, 0, FLAT.z, 0, true), undefined); d.update(dt, 0.2, { px: FLAT.x, py: 0, pz: 0 }); assert.equal(d.stats().decalsFoot, 0);
    return `decal ${s.decalsImpact} ≤ 6`;
  } finally { d.dispose(); }
});

// ================================================================ 3. quan sát viên trên moveFree THẬT
check('đứng yên không input 3 s → 0 sự kiện; bước xuống bậc nhỏ / lượn từ 30 m → không cú đáp', () => {
  const { d } = make(); try {
    const S = sim(d), p = fresh(FLAT.x, FLAT.z);
    S.run(p, idle, 3); assert.equal(S.log.length, 0, JSON.stringify(S.log));
    assert.equal(d.count.land + d.count.slide + d.count.bump + d.count.head + d.count.waterIn + d.count.takeoff, 0);
    const g = { x: FLAT.x, z: 6, y3: 30, vy: 0, stamina: 100, air: true };
    const lg = S.run(g, { dx: 1, dz: 0, hold: true }, 4.5);
    assert.equal(ofKind(lg, 'land').length + ofKind(lg, 'fallStart').length, 0, 'lượn chạm đất dưới 4 m/s: im lặng');
    assert.equal(d.count.land, 0);
  } finally { d.dispose(); }
});
check('nhảy thường (trên cỏ) → 1 takeoff + 1 land ≈ 6,97 m/s (T0): 3–6 hạt bụi màu cỏ, không decal, không mảnh, không rung máy; nhảy đôi ≈ 10,9 (T1)', () => {
  const { d } = make(); try {
    const S = sim(d, GRASS), p = fresh(GRASS.x, GRASS.z);
    S.prime(p); assert.equal(SF.impactSurfaceAt(GRASS.x, GRASS.z, p.y3, SF.makeSurface()).kind, 'grass', 'điểm thử là cỏ');
    let log = S.runUntil(p, { dx: 0, dz: 0, jump: true }, 'land', 3);
    assert.equal(ofKind(log, 'takeoff').length, 1); assert.equal(ofKind(log, 'fallStart').length, 0);
    const l = ofKind(log, 'land'); assert.equal(l.length, 1, JSON.stringify(log));
    assert.ok(Math.abs(l[0].v - 6.97) < 0.25, `v = ${l[0].v.toFixed(2)}`);
    assert.equal(d.fx.decals.aliveImpact, 0); assert.equal(d.fx.debris.alive, 0);
    assert.ok(d.plan.dust >= 3 && d.plan.dust <= 6, `bụi ${d.plan.dust}`); assert.equal(d.plan.dustColor, 0x6f9a4f, 'màu cỏ'); assert.equal(d.plan.buzz, '', 'T0 không rung máy');
    S.run(p, { dx: 0, dz: 0, jump: true }, 0.35);
    S.run(p, { dx: 0, dz: 0, jump: true }, 0.05);
    log = S.runUntil(p, idle, 'land', 3);
    assert.equal(d.count.land, 2, JSON.stringify(S.log));
    const l2 = ofKind(log, 'land'); const last = l2[l2.length - 1];
    assert.ok(last.v > 10.2 && last.v < 11.4, `v = ${last.v.toFixed(2)}`);
    assert.equal(d.plan.tier, 1); assert.equal(d.plan.buzz, 'light'); assert.ok(d.fx.decals.aliveImpact === 1, 'T1 cỏ: vòng cỏ dập');
    return `thường ${l[0].v.toFixed(2)} (T0, ${3} hạt) · đôi ${last.v.toFixed(2)} m/s (T1)`;
  } finally { d.dispose(); }
});
check('bước khỏi mái 10 m → fallStart + đáp ≈ 20 m/s (T2, có vết decal); tháo kiếm ở 18 m → ≈ 26,5 (T3)', () => {
  const { d } = make(); try {
    const S = sim(d, { x: BX, z: 0 }), p = { x: BX, z: 0, y3: 10, vy: 0, stamina: 100 };
    S.prime(p); assert.equal(p.air, false, 'đứng trên mái');
    const log = S.runUntil(p, { dx: -1, dz: 0 }, 'land', 3);
    assert.equal(ofKind(log, 'fallStart').length, 1); assert.equal(ofKind(log, 'takeoff').length, 0);
    const l = ofKind(log, 'land'); assert.equal(l.length, 1, JSON.stringify(log));
    assert.ok(l[0].v > 18.5 && l[0].v < 21, `v = ${l[0].v.toFixed(2)}`);
    assert.ok(d.fx.decals.aliveImpact >= 1, 'có decal');
    const q = { x: FLAT.x, z: 8, y3: 18, vy: 0, stamina: 100, air: true };             // tháo kiếm giữa trời ở 18 m
    S.runUntil(q, idle, 'land', 3);
    assert.equal(d.count.land, 2); const l2 = ofKind(S.log, 'land')[1];
    assert.ok(l2.v > 25 && l2.v < 28, `v = ${l2.v.toFixed(2)}`);
    return `mái ${l[0].v.toFixed(2)} · 18 m ${l2.v.toFixed(2)} m/s`;
  } finally { d.dispose(); }
});
check('nhảy dưới sàn thấp 2,5 m → head (trần): không cú đáp lớn; «hạ từ bay» giữa không trung bị nuốt (P2)', () => {
  addPlatform(FLAT.x, 20, 4, 4, 0, 3.2, 2.5);                                       // tấm sàn đáy 2,5 m = trần nhà
  const { d } = make(); try {
    const S = sim(d, { x: FLAT.x, z: 20 }), p = { x: FLAT.x, z: 20, y3: 0 };           // dưới tấm sàn (cho y3 sẵn để không đứng lên nó)
    S.prime(p); assert.equal(p.y3, 0, 'đứng dưới sàn');
    const log = S.run(p, { dx: 0, dz: 0, jump: true }, 1.4);
    assert.equal(ofKind(log, 'head').length, 1, JSON.stringify(log));
    assert.equal(d.count.head, 1);
    const lands = ofKind(log, 'land'); assert.equal(lands.length, 0, JSON.stringify(log));
    p.y3 = 40; p.air = true; p.vy = -12;                                             // đang giữa trời mà nhận cú «hạ từ bay»
    const n0 = d.count.land; assert.equal(d.feedLand(p.x, p.y3, p.z, -9, true), true);
    assert.equal(d.count.land, n0, 'P2: không nổ hiệu ứng giữa không trung');
    p.air = false; p.y3 = 0; d.feedLand(p.x, p.y3, p.z, -9, true); assert.equal(d.count.land, n0 + 1, 'đứng đất thật thì nhận');
    return `head ×1 · land ${lands.length}`;
  } finally { d.dispose(); }
});
check('rơi 12 m xuống sông → waterIn và KHÔNG land: giọt + vương miện + vòng sóng, không bụi đất, không thump đất (P3)', () => {
  const rp = riverPoints().find((q) => q.x > -3300 && q.x < -2600 && T.cityOctDist(q.x, q.z) > 150);
  assert.ok(rp, 'có điểm sông');
  const { d, ripples } = make(); try {
    const S = sim(d, { x: rp.x, z: rp.z }), p = { x: rp.x, z: rp.z, y3: T.WATER + 12, vy: 0, stamina: 100, air: true };
    S.t = -1; S.prime(p); p.y3 = T.WATER + 12; p.vy = 0; p.air = true;               // đặt mốc cho quan sát viên rồi mới rơi
    const log = S.runUntil(p, idle, 'waterIn', 3);
    assert.equal(ofKind(log, 'land').length, 0, JSON.stringify(log)); assert.equal(d.count.land, 0);
    assert.equal(ofKind(log, 'waterIn').length, 1, JSON.stringify(log));
    assert.ok(p.swim, 'đang bơi');
    S.tick(0.05);
    assert.equal(d.fx.decals.aliveImpact, 0, 'nước không decal');
    assert.ok(d.fx.parts.alive >= 14, `giọt ${d.fx.parts.alive}`);
    assert.ok(ripples.length >= 1, 'vòng sóng thật');
    return `giọt ${d.fx.parts.alive} · vòng sóng ${ripples.length}`;
  } finally { d.dispose(); }
});
check('đi vào tường khi đứng yên không input → 0; chạy vào tường → bump ≤ 0,15 s sau khi chạm, nhắc lại ≤ 1 lần / 0,9 s', () => {
  const { d } = make(); try {
    const S = sim(d, { x: BX - 9, z: 0 }), p = fresh(BX - 9, 0);
    S.prime(p);
    const S0 = sim(d, { x: BX - 3.4, z: 0 }), q = fresh(BX - 3.4, 0);                // đứng áp tường, KHÔNG input → 0 sự kiện
    S0.prime(q); S0.run(q, idle, 1.5); assert.equal(S0.log.length + d.count.bump, 0, 'đứng yên không input → 0');
    let log = S.runUntil(p, { dx: 1, dz: 0 }, 'bump', 3);                            // đi bộ vào tường
    const bumps = ofKind(log, 'bump');
    assert.equal(bumps.length, 1, `một cú đâm khi đẩy liên tục (có ${bumps.length}): ${JSON.stringify(log)}`);
    assert.ok(bumps[0].s > 4.5 && bumps[0].s < 6.5, `tốc đo ${bumps[0].s.toFixed(2)} = B0`);
    assert.ok(Math.abs(bumps[0].x - (BX - 3 - 0.35)) < 0.5, `điểm chạm cách mặt tường: ${bumps[0].x.toFixed(2)}`);
    const tb = bumps[0].t; assert.ok(tb > 1.0 && tb < 1.3, `chạm tường lúc 1,02 s, đâm lúc ${tb.toFixed(2)} s`);
    S.run(p, idle, 0.2);                                                               // buông 0,2 s rồi đẩy lại
    let n = d.count.bump; S.run(p, { dx: 1, dz: 0 }, 0.4); assert.equal(d.count.bump, n, 'chưa đủ 0,9 s không nhắc lại');
    S.runUntil(p, { dx: 1, dz: 0 }, 'bump', 2); assert.equal(d.count.bump, n + 1, 'quá 0,9 s thì nhắc đúng một lần');
    const b2 = ofKind(S.log, 'bump')[1]; assert.ok(b2.t - tb >= 0.9, `nhắc lại sau ${(b2.t - tb).toFixed(2)} s`);
    n = d.count.bump; S.run(p, idle, 1.5); assert.equal(d.count.bump, n, 'buông hẳn không đâm nữa');
    return `B0 ${bumps[0].s.toFixed(2)} m/s · nhắc sau ${(b2.t - tb).toFixed(2)} s`;
  } finally { d.dispose(); }
});
check('chạy nhanh vào tường → B1 (10,64 m/s); nhảy đâm vào tường → bump khi đang trên không', () => {
  const { d } = make(); try {
    const S = sim(d), p = fresh(BX - 30, 0);
    const log = S.run(p, { dx: 1, dz: 0 }, 4, true);
    const b = ofKind(log, 'bump'); assert.equal(b.length, 1, JSON.stringify(log));
    assert.ok(b[0].s > 9 && b[0].s < 11.5, `tốc đo ${b[0].s.toFixed(2)}`);
    const n0 = d.count.bump, q = fresh(BX - 6, 0);
    const l2 = S.run(q, { dx: 1, dz: 0, jump: true }, 0.8, true);
    assert.equal(d.count.bump, n0 + 1, 'nhảy đâm tường có bump'); assert.ok(ofKind(l2, 'takeoff').length === 1);
    return `B1 ${b[0].s.toFixed(2)} m/s`;
  } finally { d.dispose(); }
});
check('chạy nhanh xuống dốc 22°: 1 sự kiện TRƯỢT (không 9 cú đáp đất trong 3 s)', () => {
  const cand = [];
  for (let x = -3000; x <= 3000 && cand.length < 400; x += 24) for (let z = -3000; z <= 3000; z += 24) {
    if (Math.hypot(x, z) > 3700) continue;
    const hx = (T.heightAt(x + 0.75, z) - T.heightAt(x - 0.75, z)) / 1.5, hz = (T.heightAt(x, z + 0.75) - T.heightAt(x, z - 0.75)) / 1.5, sl = Math.hypot(hx, hz);
    if (sl > 0.34 && sl < 0.46) cand.push([x, z, -hx / sl, -hz / sl, sl]);
  }
  assert.ok(cand.length, 'có điểm dốc ~22°');
  for (const [x, z, dx, dz] of cand.slice(0, 400)) {
    const sx = x - dx * 6, sz = z - dz * 6, y = T.heightAt(sx, sz);
    if (MO.waterHere(sx, sz, y) || MO.surfaceAt(sx, sz, y + 0.3).solid) continue;
    const { d } = make();
    try {
      const S = sim(d), p = { x: sx, z: sz, y3: y, vy: 0, stamina: 100 };
      const x0 = p.x, z0 = p.z, log = S.run(p, { dx, dz }, 3, true);
      if (Math.hypot(p.x - x0, p.z - z0) < 8) continue;                           // bị chặn giữa đường → thử điểm khác
      const sl = ofKind(log, 'slide'), ld = ofKind(log, 'land').filter((e) => e.name === 'land');
      if (sl.length + ld.length === 0) continue;
      assert.ok(sl.length >= 1, `không có sự kiện trượt (land ${ld.length}): ${JSON.stringify(log)}`);
      assert.ok(ld.length <= 1, `cú đáp đất đơn lẻ ${ld.length}: ${JSON.stringify(ld.map((e) => +e.v.toFixed(1)))}`);   // nhiều nhất 1 cú chạm đầu (đứng lâu trên đất)
      assert.ok(sl.length + ld.length <= 2, `tổng ${sl.length + ld.length} sự kiện`);
      return `dốc tại (${x.toFixed(0)}, ${z.toFixed(0)}): trượt ×${sl.length} + chạm đầu ×${ld.length} (thay 9 cú đáp), đi được ${Math.hypot(p.x - x0, p.z - z0).toFixed(1)} m`;
    } finally { d.dispose(); }
  }
  assert.fail('không mô phỏng được đường chạy xuống dốc 22°');
});
check('dịch chuyển 50 m giữa chừng → 0 sự kiện (không cú đáp «ma» ở điểm đến)', () => {
  const { d } = make(); try {
    const S = sim(d), p = fresh(FLAT.x, FLAT.z);
    S.run(p, { dx: 0, dz: 0, jump: true }, 0.3);
    p.x += 50; p.y3 = 0; p.air = true;                                               // bay giữa chừng bị dịch chuyển: cờ air còn treo
    const n0 = Object.values(d.count).reduce((a, b) => a + b, 0);
    assert.equal(d.feedLand(p.x, p.y3, p.z, -12, false), true);
    S.run(p, idle, 0.5);
    assert.equal(Object.values(d.count).reduce((a, b) => a + b, 0), n0, JSON.stringify(d.count));
  } finally { d.dispose(); }
});

// ================================================================ 4. tất định
check('TẤT ĐỊNH: cùng kịch bản chạy 2 lần → ma trận decal / mảnh / hạt, ô atlas, màu giống HỆT từng byte', () => {
  const snap = () => {
    const { d, scene } = make(); const S = sim(d), p = fresh(FLAT.x, FLAT.z);
    const out = [];
    for (let i = 0; i < 40; i++) {
      d.land(FLAT.x + i * 0.7, 0, FLAT.z + (i % 5) * 0.3, 9 + i * 0.5, R.SURFACES[i % 7]);
      if (i % 3 === 0) d.bump(BX - 3.4, 0, (i % 7) * 0.5, -1, 0, 10.6, i % 2 ? 'stone' : 'wood');
      if (i % 5 === 0) d.splash(FLAT.x + 2, 0, 4, 18);
      d.takeoff(FLAT.x + 1, 0, 2); d.footstep(FLAT.x + 3, 0, 1, 0.6, i % 2 === 0);
      for (let f = 0; f < 9; f++) { S.t += dt; Object.assign(S.ctx, { px: FLAT.x, py: 0, pz: 0, walking: true, heading: 0.6 }); d.update(dt, S.t, S.ctx); }
    }
    const F = d.fx, grab = [];
    for (const m of scene.children) {
      if (m.instanceMatrix) grab.push(Buffer.from(new Uint8Array(m.instanceMatrix.array.buffer)));
      const g = m.geometry; for (const k of Object.keys(g.attributes)) if (g.attributes[k].isInstancedBufferAttribute || k === 'aVar' || k === 'aCell') grab.push(Buffer.from(new Uint8Array(g.attributes[k].array.buffer)));
      if (m.instanceColor) grab.push(Buffer.from(new Uint8Array(m.instanceColor.array.buffer)));
    }
    out.push({ grab, stats: JSON.stringify(d.stats()), parts: [F.parts.alive, F.debris.alive, F.decals.alive] });
    d.dispose();
    return out[0];
  };
  const a = snap(), b = snap();
  assert.equal(a.grab.length, b.grab.length); assert.ok(a.grab.length >= 12, `đã chụp ${a.grab.length} buffer`);
  for (let i = 0; i < a.grab.length; i++) assert.ok(a.grab[i].equals(b.grab[i]), `buffer ${i} khác nhau`);
  const strip = (s) => s.replace(/,"player":[^}]*\}/, '}');
  assert.equal(strip(a.stats), strip(b.stats), 'stats');
  return `${a.grab.length} buffer giống hệt · ${a.parts.join(' / ')} đang sống`;
});
check('nguồn impact-* không có Math.random; cùng vị trí luôn cùng vết nứt (hash theo ô 1/8 m)', () => {
  const files = ['impact.js', 'impact-core.js', 'impact-recipes.js', 'impact-surface.js', 'impact-standin.js', 'impact-debris-mesh.js', 'impact-fx.js', 'impact-fx-decal.js', 'impact-fx-debris.js', 'impact-fx-particle.js', 'impact-audio.js', 'impact-poses.js', 'impact-assets.js'];
  for (const f of files) assert.ok(!/Math\.random/.test(readFileSync(join(ROOT, 'src/game/impact', f), 'utf8').replace(/^\s*\/\/.*$/gm, '')), `${f}: có Math.random ngoài chú thích`);
  const h = (x, z) => C.hash2i(Math.floor(x * 8), Math.floor(z * 8), 7);
  assert.equal(h(2180.11, 3.2), h(2180.11, 3.2)); assert.notEqual(h(2180.11, 3.2), h(2180.11 + 0.2, 3.2));
  const a = ST.paintDecalAtlas(64), b = ST.paintDecalAtlas(64);
  assert.ok(Buffer.from(a.data).equals(Buffer.from(b.data)), 'atlas vẽ 2 lần giống hệt');
  return `${files.length} file · atlas ${a.w}² ${a.data.length} byte`;
});

// ================================================================ 5 + 6. pool không tràn, không cấp phát
function allObjects(scene) {
  const set = new Set();
  for (const m of scene.children) { set.add(m); set.add(m.geometry); set.add(m.material); if (m.customDepthMaterial) set.add(m.customDepthMaterial); for (const k in m.geometry.attributes) set.add(m.geometry.attributes[k]); if (m.material.map) set.add(m.material.map); }
  return set;
}
function hammer(d, S, n) {
  for (let i = 0; i < n; i++) {
    d.land(FLAT.x + (i % 17) * 1.3, 0, FLAT.z + (i % 5) * 0.9, 12 + (i % 19), R.SURFACES[i % 7]);
    if (i % 2) d.bump(BX - 3.4, 0, (i % 9) * 0.4, -1, 0, 10.6, i % 2 ? 'stone' : 'dirt');
    if (i % 3 === 0) d.splash(FLAT.x + 2, 0, 4, 8 + (i % 20));
    for (let f = 0; f < 6; f++) { S.t += dt; Object.assign(S.ctx, { px: FLAT.x, py: 0, pz: 0, walking: true, heading: 0.3 }); d.update(dt, S.t, S.ctx); }
  }
}
check('pool: 1000 cú liên tiếp → không vượt trần (≤ 64 decal · ≤ 80 mảnh · ≤ 96 hạt), không thêm / bớt đối tượng GPU', () => {
  const { d, scene } = make(); try {
    const S = sim(d);
    hammer(d, S, 100); S.tick(12);
    const before = allObjects(scene), cap = { decal: d.fx.decals.capacity, debris: Object.values(d.fx.debris.fam).reduce((a, f) => a + f.n, 0) };
    let peak = { d: 0, m: 0, p: 0 };
    for (let k = 0; k < 900; k++) {
      hammer(d, S, 1);
      const s = d.stats();
      assert.ok(s.decals <= cap.decal, `decal ${s.decals} > ${cap.decal}`); assert.ok(s.debris <= cap.debris, `mảnh ${s.debris} > ${cap.debris}`); assert.ok(s.particles <= 96, `hạt ${s.particles}`);
      peak = { d: Math.max(peak.d, s.decals), m: Math.max(peak.m, s.debris), p: Math.max(peak.p, s.particles) };
    }
    const after = allObjects(scene);
    assert.equal(after.size, before.size); for (const o of after) assert.ok(before.has(o), 'đối tượng mới xuất hiện sau 1000 cú');
    assert.ok(d.fx.decals.alive <= 16 && d.fx.decals.aliveFoot <= 48, `decal sống ${d.fx.decals.aliveImpact}+${d.fx.decals.aliveFoot}`);
    S.tick(45); assert.equal(d.stats().decals, 0, 'hết hiệu ứng: đất sạch lại'); assert.equal(d.stats().debris, 0); assert.equal(d.stats().particles, 0);
    assert.equal(d.fx.decals.mesh.visible, false);
    return `đỉnh ${peak.d} decal · ${peak.m} mảnh · ${peak.p} hạt · ${before.size} đối tượng GPU không đổi`;
  } finally { d.dispose(); }
});
check('decal hết hạn được tái chế: T1 sống 15 s rồi mờ 3 s, T3 40 s; đủ trần 16 thì cái cũ nhất nhường chỗ', () => {
  const { d } = make(); try {
    const S = sim(d), dec = d.fx.decals;
    for (let i = 0; i < 3; i++) d.land(FLAT.x + i * 2, 0, FLAT.z, 10, 'dirt');
    S.tick(0.1); assert.equal(dec.aliveImpact, 3, 'T1 đất: mỗi cú 1 hố');
    for (let i = 0; i < 6; i++) d.land(FLAT.x + 50 + i * 2, 0, FLAT.z, 28, 'dirt');     // T3 đất: nứt + hố = 2 decal mỗi cú
    d.land(FLAT.x + 70, 0, FLAT.z, 18, 'dirt'); S.tick(0.1);
    assert.equal(dec.aliveImpact, 16, 'đúng trần 16 — cái cũ nhất đã nhường chỗ');
    const fading = () => { const fade = dec.mesh.geometry.attributes.aFade.array; let n = 0; for (let i = 0; i < dec.nImpact; i++) if (fade[i] > 0.01 && fade[i] < 0.999) n++; return n; };
    S.tick(16); const f1 = fading(); assert.ok(f1 >= 2, `đang mờ dần: ${f1}`); assert.equal(dec.aliveImpact, 16, 'mờ chứ chưa trả khe');
    S.tick(6); assert.equal(dec.aliveImpact, 14, '2 hố T1 (15 s + 3 s) đã trả khe; 2 T2 + 12 T3 còn');
    S.tick(25); assert.equal(dec.aliveImpact, 0, 'T2 (25 s) và T3 (40 s) + 3 s đều hết'); assert.equal(dec.mesh.visible, false);
    return `trần 16 · mờ dần ${f1} · trả khe đúng hạn 15 / 25 / 40 s`;
  } finally { d.dispose(); }
});
check('decal / mảnh / hạt xa người chơi > 60–80 m được trả khe', () => {
  const { d } = make(); try {
    const S = sim(d); d.land(FLAT.x, 0, FLAT.z, 26, 'dirt'); d.takeoff(FLAT.x, 0, FLAT.z, 'dirt'); d.footstep(FLAT.x, 0, FLAT.z, 0, true);
    S.tick(0.1); assert.ok(d.stats().decals >= 2 && d.stats().debris > 0);
    Object.assign(S.ctx, { px: FLAT.x + 500, pz: 0 }); S.tick(0.7);
    assert.equal(d.stats().decals, 0); assert.equal(d.stats().debris, 0);
  } finally { d.dispose(); }
});
const NO_ALLOC = /new THREE\.|\.map\(|\.filter\(|\.reduce\(|\.slice\(|\.concat\(|\.find\(|\.some\(|\.sort\(|\.join\(|forEach\(|\.\.\.|=\s*\[\s*[^\]]|\):\s*\(\{|=>\s*\(\{/;
function bodyOf(src, startTok) {
  const i = src.indexOf(startTok); if (i < 0) return '';
  const b = src.indexOf('{', i); let depth = 0;
  for (let j = b; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}' && --depth === 0) return src.slice(b, j); }
  return src.slice(b);
}
check('nguồn: update() / camFx() / observe() không cấp phát (không new THREE, map / filter / spread / literal trong vòng)', () => {
  let n = 0;
  for (const f of ['impact-fx.js', 'impact-fx-decal.js', 'impact-fx-debris.js', 'impact-fx-particle.js', 'impact.js', 'impact-core.js']) {
    const src = readFileSync(join(ROOT, 'src/game/impact', f), 'utf8');
    for (const tok of ['update(dt', 'camFx(', 'step(p, inp, dt, pre)', 'observe(Pm, inp, dt)', 'feedLand(x, y, z, vy, heavy)']) {
      if (!src.includes(tok)) continue;
      const body = bodyOf(src, tok), hit = NO_ALLOC.exec(body);
      assert.ok(!hit, `${f} › ${tok}: «${hit && hit[0]}»`);
      n++;
    }
  }
  return `${n} hàm`;
});
{
  const { d } = make(); const S = sim(d);
  hammer(d, S, 60); S.tick(50);                                                   // ấm pool
  const session = new Session(); session.connect();
  const post = (m, p) => new Promise((res, rej) => session.post(m, p, (e, r) => (e ? rej(e) : res(r))));
  await post('HeapProfiler.startSampling', { samplingInterval: 512 });
  hammer(d, S, 500);                                                              // 500 cú × 6 khung
  // gom byte cấp phát có khung stack thuộc src/game/impact/* (nodeId → node; cha qua .parent, cây flat khi profile chỉ có head)
  const collect = (profile) => {
    const nodes = profile.nodes ? new Map(profile.nodes.map((nd) => [nd.id, nd])) : new Map();
    if (!profile.nodes) { (function walk(nd) { nodes.set(nd.id, nd); for (const c of nd.children || []) walk(c); })(profile.head); }
    let bytes = 0; const frames = {};
    for (const s of profile.samples) {
      let nd = nodes.get(s.nodeId), hit = null;
      for (let g = 0; nd && g < 200; g++) { if (/\/src\/game\/impact\//.test(nd.callFrame.url)) { hit = nd.callFrame.functionName || '(anonymous)'; break; } nd = nd.parent != null ? nodes.get(nd.parent) : null; }
      if (hit) { bytes += s.size; frames[hit] = (frames[hit] || 0) + s.size; }
    }
    return { bytes, frames };
  };
  const { profile } = await post('HeapProfiler.stopSampling'), A1 = collect(profile), bytes = A1.bytes, frames = A1.frames;
  // riêng mỗi khung update() khi có mảnh / hạt đang sống: 4000 khung
  await post('HeapProfiler.startSampling', { samplingInterval: 256 });
  Object.assign(S.ctx, { px: FLAT.x, py: 0, pz: FLAT.z, walking: true, heading: 0.3 });
  for (let i = 0; i < 4000; i++) { if (i % 20 === 0) d.land(FLAT.x + (i % 9), 0, FLAT.z, 20, 'dirt'); S.t += dt; d.update(dt, S.t, S.ctx); }
  const bytes2 = collect((await post('HeapProfiler.stopSampling')).profile).bytes;
  session.disconnect(); d.dispose();
  check(`không cấp phát (profiler heap V8): 500 cú + 3000 khung sau khi ấm pool chỉ cấp ${(bytes / 1024).toFixed(1)} KB; 4000 khung update ${ (bytes2 / 1024).toFixed(1)} KB`, () => {
    assert.ok(bytes / 500 < 4096, `mỗi cú cấp ${(bytes / 500).toFixed(0)} byte`);
    assert.ok(bytes2 / 4000 < 512, `mỗi khung cấp ${(bytes2 / 4000).toFixed(0)} byte`);
    const top = Object.entries(frames).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${(v / 1024).toFixed(1)} KB`).join(' · ');
    return `${(bytes / 500).toFixed(0)} byte/cú · ${(bytes2 / 4000).toFixed(0)} byte/khung · nhiều nhất: ${top}`;
  });
}

// ================================================================ 7. dispose
check('dispose(): scene sạch, mỗi geometry / material / texture / attribute được dispose ĐÚNG MỘT lần; lệnh vẽ thêm ≤ 4', () => {
  const { d, scene } = make(); try {
    const S = sim(d);
    d.land(FLAT.x, 0, FLAT.z, 26, 'dirt'); d.land(FLAT.x + 2, 0, FLAT.z, 26, 'rock'); d.land(FLAT.x + 4, 0, FLAT.z, 26, 'grass'); d.land(FLAT.x + 6, 0, FLAT.z, 26, 'wood'); d.splash(FLAT.x + 8, 0, 2, 20);
    S.tick(0.05);
    const peakCalls = d.stats().calls, peakTris = d.stats().tris;
    assert.ok(peakCalls <= 6 && d.stats().calls >= 3, `calls ${peakCalls}`);
    const objs = allObjects(scene), count = new Map();
    for (const o of objs) if (o && o.addEventListener) { const h = () => count.set(o, (count.get(o) || 0) + 1); o.addEventListener('dispose', h); }
    d.dispose();
    let missing = 0; for (const o of objs) if (o && o.isBufferGeometry || (o && o.isMaterial) || (o && o.isTexture)) { if (count.get(o) !== 1) missing++; }
    assert.equal(missing, 0, `${missing} đối tượng chưa dispose đúng một lần`);
    assert.equal(scene.children.length, 0);
    assert.equal(I.getImpact(), null);
    return `${objs.size} đối tượng · đỉnh ${peakCalls} lệnh vẽ thêm · ${peakTris} tam giác`;
  } finally { d.dispose(); }
});
check('ngân sách: MỖI cú T3 ≤ 2.000 tam giác + ≤ 4 lệnh vẽ; 4 họ cùng lúc ≤ 6 lệnh; hết hiệu ứng → decal là lệnh vẽ duy nhất', () => {
  const out = [];
  for (const s of ['dirt', 'rock', 'grass', 'wood', 'snow', 'stone']) {
    const m = make();                                                                // cảnh mới cho mỗi nền: đo đúng MỘT cú
    try {
      m.d.land(FLAT.x, 0, FLAT.z, 30, s); sim(m.d).tick(0.02);
      const s1 = m.d.stats(); assert.ok(s1.calls <= 4 && s1.tris <= 2000, `${s}: ${s1.calls} lệnh · ${s1.tris} tam giác`);
      out.push(`${s} ${s1.tris}`);
    } finally { m.d.dispose(); }
  }
  const { d } = make(); try {
    d.land(FLAT.x, 0, FLAT.z, 30, 'dirt'); d.land(FLAT.x + 3, 0, FLAT.z, 30, 'rock'); d.land(FLAT.x + 6, 0, FLAT.z, 30, 'grass'); d.land(FLAT.x + 9, 0, FLAT.z, 30, 'wood');
    sim(d).tick(0.02); const s = d.stats();
    assert.ok(s.calls <= 6, `calls ${s.calls}`);
    sim(d).tick(6); const e = d.stats(); assert.equal(e.debris, 0); assert.equal(e.particles, 0); assert.equal(e.calls, 1, 'chỉ còn decal'); assert.equal(e.tris, 128 * e.decals);
    for (const f of Object.values(d.fx.debris.fam)) assert.equal(f.mesh.visible, false);
    return `mỗi cú T3: ${out.join(' · ')} tam giác · 4 họ cùng lúc ${s.calls} lệnh / ${s.tris} tam giác`;
  } finally { d.dispose(); }
});

// ================================================================ 8. decal bám đúng lưới địa hình
check('meshHeightAt trùng chunkData THẬT tại mọi điểm mẫu (3 mức đồ hoạ, 12.000 điểm, bao gồm sân Sơn Môn)', () => {
  let worst = 0, n = 0;
  const sample = (seg, x, z) => {
    const cx = Math.floor((x + T.HALF) / 256), cz = Math.floor((z + T.HALF) / 256), d = chunkData(cx, cz, seg), step = 256 / seg, vs = seg + 1;
    const gx = (x + T.HALF - cx * 256) / step, gz = (z + T.HALF - cz * 256) / step, i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
    const h = (a, b) => d.pos[(b * vs + a) * 3 + 1], h00 = h(i, j), h10 = h(i + 1, j), h01 = h(i, j + 1), h11 = h(i + 1, j + 1);
    const ref = fx + fz <= 1 ? h00 + (h10 - h00) * fx + (h01 - h00) * fz : (h11 - h10 - h01) + (2 * h10 + h01 - h11) * fx + (2 * h01 + h10 - h11) * fz;
    worst = Math.max(worst, Math.abs(ref - SF.meshHeightAt(x, z, seg))); n++;
  };
  for (const seg of [48, 72, 96]) {
    let s = 7;
    for (let k = 0; k < 1300; k++) { s = (s * 1103515245 + 12345) & 0x7fffffff; const x = ((s % 4000) - 2000) + ((s >> 8) % 1000) / 1000; s = (s * 1103515245 + 12345) & 0x7fffffff; const z = ((s % 4000) - 2000) + ((s >> 8) % 1000) / 1000; sample(seg, x, z); }
    for (let k = 0; k < 700; k++) { sample(seg, 20 + k * 0.7, 50 + k * 0.31); sample(seg, 2170 + k * 0.11, k * 0.17); }
  }
  assert.ok(worst < 1e-3, `lệch lớn nhất ${worst}`);                              // sai số dấu phẩy động của heightAt tại toạ độ nút (≈ 0,02 mm)
  const w3 = readFileSync(join(ROOT, 'src/game/world3d.js'), 'utf8'), q = (name) => Number(new RegExp(name + ": \\{[^}]*segNear: (\\d+)").exec(w3)[1]);
  assert.equal(SF.SEG_NEAR.low, q('low')); assert.equal(SF.SEG_NEAR.mid, q('mid')); assert.equal(SF.SEG_NEAR.high, q('high'));
  return `${n} điểm · lệch lớn nhất ${worst.toExponential(2)} m`;
});
check('shader decal: vá đủ các đoạn (ô atlas theo bản thể, bám lưới theo đỉnh + gl_FragDepth); atlas có lề trong suốt, 15 ô có hình', () => {
  const sh = { vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader, uniforms: {} };
  FXD.patchDecalShader(sh, {});
  for (const tok of ['attribute vec4 aCell', 'impHeight(', 'uv * aCell.zw + aCell.xy', 'modelViewMatrix * impW', 'vec4 worldPosition = vec4( vDW, 1.0 )']) assert.ok(sh.vertexShader.includes(tok), `vertex thiếu ${tok}`);
  assert.ok(!sh.vertexShader.includes('#include <project_vertex>'));
  for (const tok of ['gl_FragDepth', 'impHeight( vDW.xz', 'diffuseColor.a *= vDFade']) assert.ok(sh.fragmentShader.includes(tok), `fragment thiếu ${tok}`);
  const a = ST.paintDecalAtlas(64);
  let empty = 0, edge = 0;
  for (let c = 0; c < 16; c++) {
    let sum = 0;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const al = a.data[((y + (c >> 2) * 64) * a.w + x + (c % 4) * 64) * 4 + 3]; sum += al; if ((x < 2 || y < 2 || x > 61 || y > 61) && al > 0) edge++; }
    if (sum < 20000) empty++;
  }
  assert.equal(empty, 1, `ô trống: ${empty} (chỉ ô dự phòng)`); assert.equal(edge, 0, `${edge} điểm ảnh dính mép ô`);
  return '15 / 16 ô có hình · lề trong suốt sạch';
});

// ================================================================ 9. mảnh vỡ + đường GLB / atlas Blender
check('mảnh vỡ thủ tục: 4 họ × 3 biến thể LƯỚI khác nhau, không NaN, khối kín hướng ra ngoài, không phải khối hộp', () => {
  const V = DM.buildProcVariants(); let tris = 0;
  for (const f of ['chip', 'clod', 'wood', 'leaf']) {
    assert.equal(V[f].length, 3, f);
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(!Buffer.from(V[f][i].pos.buffer).equals(Buffer.from(V[f][j].pos.buffer)) && V[f][i].tris !== V[f][j].tris || V[f][i].ext[1] !== V[f][j].ext[1], `${f}: biến thể ${i} và ${j} giống nhau`);
    for (const v of V[f]) {
      tris += v.tris;
      for (const arr of [v.pos, v.nrm, v.col]) for (const x of arr) assert.ok(Number.isFinite(x));
      assert.ok(Math.abs(Math.max(...v.ext) - 0.5) < 1e-5, 'trục dài nhất = 1 m');
      if (f === 'chip' || f === 'clod') { const n = v.pos.length / 3; for (let k = 0; k < n; k += 3) { const c = [(v.pos[k * 3] + v.pos[k * 3 + 3] + v.pos[k * 3 + 6]) / 3, (v.pos[k * 3 + 1] + v.pos[k * 3 + 4] + v.pos[k * 3 + 7]) / 3, (v.pos[k * 3 + 2] + v.pos[k * 3 + 5] + v.pos[k * 3 + 8]) / 3]; assert.ok(c[0] * v.nrm[k * 3] + c[1] * v.nrm[k * 3 + 1] + c[2] * v.nrm[k * 3 + 2] > -1e-6, `${f}: tam giác hướng vào trong`); } }
      if (f === 'chip') { const e = v.ext.slice().sort((a, b) => a - b); assert.ok(e[0] / e[2] < 0.7, `mảnh đá dẹt (${v.ext.map((x) => x.toFixed(2)).join('×')}), không phải lập phương`); }
    }
  }
  const g = FXB.familyGeometry(V.chip, 24).g;
  assert.equal(g.attributes.position.count, g.attributes.aPosC.count); assert.equal(g.attributes.aVar.isInstancedBufferAttribute, true);
  const sh = { vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: '', uniforms: {} }; FXB.patchDebrisShader(sh);
  for (const tok of ['aVar < 0.5 ? position', 'aVar < 1.5 ? aNrmB : aNrmC', 'vColor = aVar < 0.5 ? color']) assert.ok(sh.vertexShader.includes(tok), tok);
  return `${tris} tam giác / 12 biến thể · chip ${V.chip.map((v) => v.tris).join('/')} · clod ${V.clod[0].tris}`;
});
check('mảnh vỡ không xuyên đất: sau khi nằm, điểm thấp nhất của từng bản thể ≥ mặt đất − 30 % bề dày; nằm ≤ 2,9 s rồi biến mất', () => {
  const { d } = make(); try {
    const S = sim(d); d.land(FLAT.x, 0, FLAT.z, 30, 'dirt'); d.land(FLAT.x + 4, 0, FLAT.z, 30, 'rock'); d.land(FLAT.x + 8, 0, FLAT.z, 30, 'wood');
    const F = d.fx.debris; let minGap = Infinity, n = 0;
    for (let f = 0; f < 120; f++) S.tick(1 / 60);
    for (const fam of Object.values(F.fam)) for (let i = 0; i < fam.n; i++) {
      if (fam.st[i] !== 3) continue;
      n++;
      const v = fam.vs[fam.geo.attributes.aVar.array[i]].pos, M = fam.mesh.instanceMatrix.array, m = i * 16, i3 = i * 3;
      const ground = SF.restHeightAt(fam.p[i3], fam.p[i3 + 2], fam.p[i3 + 1] + fam.half[i], 96);
      for (let k = 0; k < v.length; k += 3) minGap = Math.min(minGap, M[m + 13] + M[m + 1] * v[k] + M[m + 5] * v[k + 1] + M[m + 9] * v[k + 2] - ground);   // Y thế giới của đỉnh
    }
    assert.ok(n >= 10, `có ${n} mảnh đang nằm`);
    assert.ok(minGap > -0.02, `điểm thấp nhất cách mặt đất ${minGap.toFixed(3)} m`);
    S.tick(3.4); assert.equal(F.alive, 0, 'mảnh vỡ phải biến mất (bay ≤ 1,5 s + nằm 1,2–2,5 s + co 0,35 s)');
    return `${n} mảnh nằm · thấp nhất cách đất ${(minGap * 100).toFixed(1)} cm`;
  } finally { d.dispose(); }
});
check('đường GLB Blender: trích 3 biến thể / họ theo tên node impact_*_N, đổi lưới họ mà mảnh đang sống không mất', () => {
  const mk = (i, w) => { const g = new THREE.BoxGeometry(0.02 + i * 0.004, 0.008, 0.012 + w); g.translate(i * 0.01, 0, 0); const c = new Float32Array(g.attributes.position.count * 3).fill(0.5 + i * 0.1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g); m.name = ''; return m; };
  const gltf = { scene: new THREE.Group() };
  for (const [fam, tag] of [['chip', 'chip_stone'], ['clod', 'clod_earth'], ['wood', 'splinter_wood']]) for (let i = 0; i < 3; i++) { const node = new THREE.Group(); node.name = `impact_${tag}_${i}`; node.add(mk(i, 0)); node.position.set(i, 2, 0); gltf.scene.add(node); }
  const vs = AS.variantsFromGltf(gltf);
  for (const f of ['chip', 'clod', 'wood']) { assert.ok(vs[f] && vs[f].length === 3, f); for (const v of vs[f]) { assert.ok(Math.abs(v.ext[0] - 0.5) < 1e-6); assert.equal(v.tris, 12); assert.ok(v.col[0] > 0.4); } }
  assert.equal(vs.leaf, null, 'GLB không có họ lá → giữ bản thủ tục');
  const { d } = make(); try {
    d.land(FLAT.x, 0, FLAT.z, 26, 'rock'); sim(d).tick(0.05);
    const fam = d.fx.debris.fam.chip, alive = fam.alive; assert.ok(alive > 0);
    const g0 = fam.geo;
    assert.equal(d.fx.setVariants('chip', vs.chip), true);
    assert.equal(fam.geo.attributes.position.count, 36); assert.notEqual(fam.geo, g0); assert.equal(fam.alive, alive, 'mảnh đang sống giữ nguyên'); assert.equal(fam.tris, 12);
    assert.equal(d.fx.setVariants('nope', vs.chip), false);
  } finally { d.dispose(); }
  return 'chip / clod / wood đủ 3 biến thể · màu COLOR_0 giữ';
});
check('đường atlas Blender: cells_json → bảng ô; loại thiếu (xước / cháy) thay bằng nứt đá lát; dấu tuyết dùng ô snow_boot', () => {
  const { d } = make(); try {
    const tex = new THREE.Texture(), doc = { image: 'impact-decals-atlas.webp', cells: [
      { index: 0, kind: 'soil_crack' }, { index: 1, kind: 'soil_crack' }, { index: 2, kind: 'soil_crack' }, { index: 3, kind: 'paving_crack' }, { index: 4, kind: 'paving_crack' }, { index: 5, kind: 'paving_crack' },
      { index: 6, kind: 'crater' }, { index: 7, kind: 'crater' }, { index: 8, kind: 'crater' }, { index: 9, kind: 'boot' }, { index: 10, kind: 'boot' }, { index: 14, kind: 'snow_boot' }, { index: 12, kind: 'grass_ring' }] };
    assert.equal(d.fx.setAtlas(tex, doc), true);
    const cells = d.fx.decals.cells;
    assert.deepEqual(cells.scratch, [3, 4, 5]); assert.deepEqual(cells.scorch, [3, 4, 5]); assert.deepEqual(cells.snow_boot, [14]);
    assert.equal(d.fx.atlas.neutral, false);
    const p = R.makePlan(); R.planLand('wood', 3, 'high', false, 26, p, d.fx.atlas); assert.equal(p.decal[0].cell, 4, 'xước → ô nứt đá lát mức giữa');
    d.land(FLAT.x, 0, FLAT.z, 26, 'stone'); assert.ok(d.fx.decals.aliveImpact >= 1);
    assert.equal(d.fx.setAtlas(null, doc), false);
    return 'ô atlas Blender dùng được ngay';
  } finally { d.dispose(); }
});
await check('thiếu asset Blender → upgradeAssets nuốt im lặng, engine giữ bản thủ tục', async () => {
  const { d } = make(); try {
    const r = await d.upgradeAssets();
    assert.deepEqual(Object.keys(r).sort(), ['atlas', 'debris']); assert.ok(['none', 'error'].includes(r.debris) && ['none', 'error'].includes(r.atlas), JSON.stringify(r));
    assert.equal(d.fx.debris.fam.chip.vs[0].tris > 20, true, 'vẫn là lưới thủ tục');
    return JSON.stringify(r);
  } finally { d.dispose(); }
});
// ---------------------------------------------------------------- đường nạp asset Blender (GLB nhúng atlas) — impact-assets.js
await check('thiếu file GLB → tryUpgradeAssets không làm gì (loader trả null / ném lỗi / gltf rỗng): 1 lần hỏi, giữ bản thủ tục, không lỗi', async () => {
  const { d } = make(); try {
    let asks = 0;
    const r = await AS.tryUpgradeAssets(d.fx, { load: async () => { asks++; return null; } });
    assert.equal(asks, 1); assert.deepEqual(r, { debris: 'none', atlas: 'none' });
    assert.deepEqual(await AS.tryUpgradeAssets(d.fx, { load: async () => { throw new Error('mạng lỗi'); } }), { debris: 'none', atlas: 'none' });
    assert.deepEqual(await AS.tryUpgradeAssets(d.fx, { load: async () => ({ scene: null }) }), { debris: 'none', atlas: 'none' });
    assert.deepEqual(await AS.tryUpgradeAssets(d.fx, { load: async () => ({ scene: new THREE.Group(), asset: {} }) }), { debris: 'none', atlas: 'none' }, 'GLB không có node impact_* → không đổi');
    const m = d.fx.decals.mesh.material;
    assert.equal(m.blending, THREE.MultiplyBlending); assert.equal(m.toneMapped, false); assert.equal(m.fog, false);
    assert.ok(d.fx.debris.fam.chip.vs[0].tris > 20, 'vẫn là lưới thủ tục');
    d.land(FLAT.x, 0, FLAT.z, 26, 'dirt'); assert.ok(d.stats().decals >= 2, 'decal thủ tục vẫn đặt được');
    return '0 lỗi · 0 yêu cầu atlas riêng';
  } finally { d.dispose(); }
});
await check('có GLB (giả lập: thuộc tính LƯỢNG TỬ HOÁ + node impact_atlas + asset.extras) → đổi đủ 4 họ mảnh vỡ + atlas; vẫn 1 InstancedMesh decal NHÂN MÀU; dỡ đúng 1 lần', async () => {
  const { d, scene } = make(); let done = false; try {
    const doc = { atlas: { mode: 'mul', size: 1024, cell: 256, kinds: R.CELL_KIND } };
    const gltf = { scene: new THREE.Group(), asset: { extras: { impact: doc } } };
    for (const [tag] of [['chip_stone'], ['clod_earth'], ['splinter_wood'], ['leaf']]) for (let i = 0; i < 3; i++) {
      const g = new THREE.TetrahedronGeometry(0.5 + i * 0.05), n = g.attributes.position.count, S = 1000;   // 4 tam giác, không chỉ mục
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.BufferAttribute(Int16Array.from(g.attributes.position.array, (x) => Math.round(x * S)), 3));              // số nguyên + biến đổi nút 1/S
      q.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(g.attributes.normal.array, (x) => Math.max(-127, Math.min(127, Math.round(x * 127)))), 3, true));
      q.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from({ length: n * 3 }, (_, k) => 150 + (k % 50)), 3, true));
      const node = new THREE.Mesh(q); node.scale.setScalar(1 / S); node.name = `impact_${tag}_${i}`; gltf.scene.add(node);
      g.dispose();
    }
    const tex = new THREE.Texture(); tex.image = { width: 1024, height: 1024 };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ map: tex })); quad.name = 'impact_atlas'; gltf.scene.add(quad);
    const nObj = scene.children.length, procMap = d.fx.decals.mesh.material.map, procGeo = {};
    for (const f of Object.keys(d.fx.debris.fam)) procGeo[f] = d.fx.debris.fam[f].geo;
    assert.deepEqual(await AS.tryUpgradeAssets(d.fx, { load: async () => gltf }), { debris: 'glb', atlas: 'glb' });
    for (const f of ['chip', 'clod', 'wood', 'leaf']) {
      const fam = d.fx.debris.fam[f];
      assert.notEqual(fam.geo, procGeo[f], `${f}: đổi lưới`); assert.equal(fam.tris, 4); assert.equal(fam.vs.length, 3);
      for (const v of fam.vs) { assert.ok(Math.abs(Math.max(...v.ext) - 0.5) < 2e-3, `${f}: trục dài nhất = 1 m (lượng tử hoá + scale nút)`); assert.ok(v.col[0] > 0.5 && v.col[0] <= 1, `${f}: màu Uint8 chuẩn hoá`); for (const x of v.pos) assert.ok(Number.isFinite(x)); }
    }
    assert.equal(scene.children.length, nObj, 'không thêm đối tượng vào scene → 0 lệnh vẽ mới');
    const m = d.fx.decals.mesh.material;
    assert.notEqual(m.map, procMap, 'texture decal đã đổi'); assert.equal(m.map, tex);
    assert.equal(m.blending, THREE.MultiplyBlending); assert.equal(m.toneMapped, false); assert.equal(m.fog, false, 'vẫn chế độ NHÂN MÀU của engine');
    assert.equal(tex.wrapS, THREE.ClampToEdgeWrapping); assert.equal(tex.wrapT, THREE.ClampToEdgeWrapping); assert.equal(tex.colorSpace, THREE.SRGBColorSpace); assert.equal(tex.flipY, false);
    assert.deepEqual(d.fx.decals.cells, R.PROC_CELLS, 'thứ tự ô giữ nguyên hợp đồng thủ tục');
    d.land(FLAT.x, 0, FLAT.z, 30, 'dirt'); d.land(FLAT.x + 3, 0, FLAT.z, 30, 'stone'); sim(d).tick(0.05);
    const s = d.stats(); assert.ok(s.decals >= 3 && s.debris >= 20 && s.calls <= 5 && s.tris <= 2000, JSON.stringify({ decals: s.decals, debris: s.debris, calls: s.calls, tris: s.tris }));
    let nTex = 0, nProc = 0; tex.addEventListener('dispose', () => nTex++); procMap.addEventListener('dispose', () => nProc++);
    d.dispose(); done = true;
    assert.equal(nTex, 1, 'texture GLB được dỡ đúng 1 lần'); assert.equal(nProc, 1, 'texture thủ tục được dỡ đúng 1 lần');
    return `${s.debris} mảnh · ${s.decals} decal · ${s.calls} lệnh vẽ · ${s.tris} tam giác · texture dỡ 1 + 1 lần`;
  } finally { if (!done) d.dispose(); }
});
check('hợp đồng atlas: takeAtlas chỉ nhận GLB có asset.extras.impact đúng chế độ mul + 16 ô đúng thứ tự CELL_KIND; texture thiếu ảnh → null', () => {
  const good = { scene: new THREE.Group(), asset: { extras: { impact: { atlas: { mode: 'mul', size: 1024, kinds: R.CELL_KIND.slice() } } } } };
  const t = new THREE.Texture(); t.image = { width: 1024, height: 1024 };
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ map: t })); q.name = 'impact_atlas'; good.scene.add(q);
  assert.ok(AS.takeAtlas(good), 'GLB đúng hợp đồng');
  const bad = (g) => { const c = { scene: g.scene, asset: { extras: { impact: { atlas: { mode: 'mul', size: 1024, kinds: R.CELL_KIND.slice(), ...g.over } } } } }; return AS.takeAtlas(c); };
  assert.equal(bad({ mode: 'alb' }), null); assert.equal(bad({ size: 2048 }), null); assert.equal(bad({ size: 1000 }), null);
  assert.equal(bad({ kinds: R.CELL_KIND.slice().reverse() }), null, 'sai thứ tự ô'); assert.equal(bad({ kinds: R.CELL_KIND.slice(1) }), null);
  assert.equal(AS.takeAtlas({ scene: new THREE.Group(), asset: {} }), null, 'không có extras');
  const noImg = { scene: new THREE.Group(), asset: good.asset }; const q2 = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ map: new THREE.Texture() })); q2.name = 'impact_atlas'; noImg.scene.add(q2);
  assert.equal(AS.takeAtlas(noImg), null, 'texture không còn ảnh (iOS lean đã nhả) → không đổi (tránh decal đen)');
  return 'mul · 1024 · 16 ô đúng thứ tự';
});
await check('GLB THẬT public/models/impact-debris.glb: 12 mảnh ≤ 60 tam giác có đáy chạm đất + màu×AO, atlas nhúng ≤ 1024², nâng cấp được pool; thiếu file → bỏ qua', async () => {
  const file = join(ROOT, 'public/models/impact-debris.glb');
  if (!existsSync(file)) return 'KHÔNG có GLB trong public/models — engine chạy bản thủ tục (phần kiểm file bỏ qua)';
  const { NodeIO } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  const { MeshoptDecoder } = await import('meshoptimizer');
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const root = (await io.read(file)).getRoot();
  // dựng lại đúng thứ GLTFLoader của three tạo: mảng số nguyên + cờ chuẩn hoá + biến đổi nút
  const group = new THREE.Group(), names = [];
  for (const nd of root.listNodes()) {
    const mesh = nd.getMesh(); if (!mesh) continue;
    const g = new THREE.BufferGeometry();
    for (const prim of mesh.listPrimitives()) {
      for (const [k, name] of [['POSITION', 'position'], ['NORMAL', 'normal'], ['COLOR_0', 'color'], ['TEXCOORD_0', 'uv']]) {
        const a = prim.getAttribute(k); if (a) g.setAttribute(name, new THREE.BufferAttribute(a.getArray(), a.getElementSize(), a.getNormalized()));
      }
      if (prim.getIndices()) g.setIndex(new THREE.BufferAttribute(prim.getIndices().getArray(), 1));
    }
    const o = new THREE.Mesh(g); o.name = nd.getName(); names.push(o.name);
    o.position.fromArray(nd.getTranslation()); o.quaternion.fromArray(nd.getRotation()); o.scale.fromArray(nd.getScale());
    const ex = nd.getExtras(); if (ex && typeof ex === 'object') Object.assign(o.userData, ex);        // GLTFLoader: extras node → userData
    group.add(o);
  }
  const tx = root.listTextures()[0], img = tx.getImage(), meta = await sharp(img).metadata();
  const tex = new THREE.Texture(); tex.image = { width: meta.width, height: meta.height };
  group.traverse((o) => { if (o.name === 'impact_atlas') o.material = new THREE.MeshStandardMaterial({ map: tex }); });
  const gltf = { scene: group, asset: { extras: root.getExtras() } };
  assert.equal(names.filter((n) => /^impact_(chip_stone|clod_earth|splinter_wood|leaf)_\d$/.test(n)).length, 12, names.join(','));
  const vs = AS.variantsFromGltf(gltf), out = [];
  for (const f of ['chip', 'clod', 'wood', 'leaf']) {
    assert.ok(vs[f], `${f}: đủ 3 biến thể`);
    for (const v of vs[f]) {
      assert.ok(v.tris <= 60 && v.tris >= 12, `${f}: ${v.tris} tam giác`); assert.ok(Math.abs(Math.max(...v.ext) - 0.5) < 1e-4, `${f}: trục dài nhất = 1 m`);
      for (const arr of [v.pos, v.nrm, v.col]) for (const x of arr) assert.ok(Number.isFinite(x));
      let mn = Infinity, mx = -Infinity, sum = 0; for (let i = 0; i < v.col.length; i += 3) { mn = Math.min(mn, v.col[i], v.col[i + 1], v.col[i + 2]); mx = Math.max(mx, v.col[i]); sum += v.col[i]; }
      assert.ok(mn >= 0.2 && mx <= 1 && sum / (v.col.length / 3) > 0.45 && sum / (v.col.length / 3) < 0.95, `${f}: màu × AO trong [0,2 · 1], trung bình ${(sum / (v.col.length / 3)).toFixed(2)}`);
      const thin = v.ext[1] / Math.max(...v.ext) < 0.2;          // mảnh mỏng cong (đá bong / đất cong / bào) tựa trên cạnh cong
      if (f !== 'leaf' && !thin) {                              // vật chạm đất: mặt đáy phẳng — nhiều đỉnh cùng cao độ thấp nhất
        const ys = Array.from({ length: v.pos.length / 3 }, (_, i) => v.pos[i * 3 + 1]), lo = Math.min(...ys);
        assert.ok(ys.filter((y) => y - lo < 0.03 * v.ext[1]).length >= 3, `${f}: chỉ ${ys.filter((y) => y - lo < 0.03 * v.ext[1]).length} đỉnh ở mặt đáy`);
      }
      if ((f === 'chip' || f === 'clod') && !thin) {          // khối KÍN: mỗi cạnh đúng 2 tam giác ngược chiều, thể tích có dấu > 0 (pháp tuyến hướng RA)
        const key = new Map(), id = (i) => { const k = `${v.pos[i * 3].toFixed(5)},${v.pos[i * 3 + 1].toFixed(5)},${v.pos[i * 3 + 2].toFixed(5)}`; if (!key.has(k)) key.set(k, key.size); return key.get(k); };
        const edge = new Map(); let vol = 0; const P = (o) => [v.pos[o], v.pos[o + 1], v.pos[o + 2]];
        for (let t = 0; t < v.pos.length / 9; t++) {
          const k = t * 9, a = id(t * 3), b = id(t * 3 + 1), c = id(t * 3 + 2), A = P(k), B = P(k + 3), Cc = P(k + 6);
          vol += (A[0] * (B[1] * Cc[2] - B[2] * Cc[1]) - A[1] * (B[0] * Cc[2] - B[2] * Cc[0]) + A[2] * (B[0] * Cc[1] - B[1] * Cc[0])) / 6;
          for (const [u, w] of [[a, b], [b, c], [c, a]]) { const ek = u < w ? `${u}<${w}` : `${w}<${u}`; edge.set(ek, (edge.get(ek) || 0) + (u < w ? 1 : -1)); }
        }
        assert.ok([...edge.values()].every((x) => x === 0), `${f}: có cạnh không kín / trùng chiều (${[...edge.values()].filter((x) => x !== 0).length} cạnh)`);
        assert.ok(vol > 1e-9, `${f}: thể tích có dấu ${vol.toExponential(2)} ≤ 0 → pháp tuyến hướng vào trong`);
      }
    }
    out.push(`${f} ${vs[f].map((v) => v.tris).join('/')}`);
  }
  assert.ok(meta.width === meta.height && meta.width <= 1024 && meta.hasAlpha, `atlas ${meta.width}×${meta.height}`);
  assert.ok(tx.getMimeType() === 'image/webp', tx.getMimeType());
  const { d } = make(); try {
    assert.deepEqual(await AS.tryUpgradeAssets(d.fx, { load: async () => gltf }), { debris: 'glb', atlas: 'glb' }, 'nâng cấp pool bằng GLB thật');
    const per = [];
    for (const s of ['dirt', 'stone', 'grass', 'wood', 'snow']) {                        // từng cú T3 trên nền riêng: đúng ngân sách của engine
      d.land(FLAT.x + s.length * 20, 0, FLAT.z, 30, s); sim(d).tick(0.05); const st = d.stats();
      assert.ok(st.debris > 0 && st.calls <= 4 && st.tris <= 2000, `${s}: ${JSON.stringify({ debris: st.debris, calls: st.calls, tris: st.tris })}`);
      per.push(`${s} ${st.debris} mảnh/${st.tris}`); sim(d).tick(50);
    }
    for (const s of ['dirt', 'stone', 'grass', 'wood']) d.land(FLAT.x + 50 + s.length * 3, 0, FLAT.z, 30, s);
    sim(d).tick(0.05); const st = d.stats();
    assert.ok(st.calls <= 6, `4 họ cùng lúc: ${st.calls} lệnh vẽ`);
    const files = readdirSync(join(ROOT, 'public/models')).filter((f) => f.startsWith('impact-') && !f.endsWith('.k2.glb'));
    const total = files.reduce((a, f) => a + statSync(join(ROOT, 'public/models', f)).size, 0);
    assert.ok(total <= 500 * 1024, `tổng ${total} byte > 500 KB`);
    return `${out.join(' · ')} · atlas ${meta.width}² ${tx.getMimeType()} ${(img.length / 1024).toFixed(0)} KB · ${files.join('+')} ${(total / 1024).toFixed(0)} KB · cú T3 (mảnh/tam giác): ${per.join(' · ')} · 4 họ cùng lúc ${st.debris} mảnh · ${st.calls} lệnh · ${st.tris} tam giác`;
  } finally { d.dispose(); }
});

// ================================================================ 10. camera / nén / móc / tắt
check('camera: lò xo tắt dần — cùng xung, tích phân 30 khung/s và 60 khung/s ra CÙNG quỹ đạo; đỉnh dịch chuyển ≈ 0,12 m; máy hạ bậc không rung', () => {
  const { d, camera } = make(); try {
    const yBase = camera.position.y;
    const path = (step, every) => {                                     // xung 0,12 m xuống; lấy mẫu ĐỘ DỜI TUYỆT ĐỐI tại các thời điểm
      d.fx.kick(0, -1, 0, 0.12, 0, -2.5, 260); const out = []; let peak = 0;
      for (let i = 1; i <= 81; i++) { camera.position.y = yBase; d.fx.camFx(camera, step); const dy = camera.position.y - yBase; peak = Math.min(peak, dy); if (i % every === 0) out.push(dy); }   // camera theo chân người chơi đặt lại mỗi khung, lò xo cộng độ dời hiện thời
      camera.position.y = yBase; d.fx.setCamera(false); d.fx.setCamera(true);
      return { out, peak };
    };
    const a = path(1 / 30, 2), b = path(1 / 60, 4), peak = a.peak;      // i/30 s và 2i/60 s: cùng thời điểm lấy mẫu
    let worst = 0; for (let i = 0; i < Math.min(a.out.length, b.out.length); i++) worst = Math.max(worst, Math.abs(a.out[i] - b.out[i]));
    assert.ok(worst < 1e-9, `lệch ${worst}`); assert.ok(-peak > 0.1 && -peak < 0.14, `đỉnh ${(-peak).toFixed(3)} m`);
    d.fx.kick(1, 0, 0, 0.06, 0, 0.8, 140); d.fx.camFx(camera, dt); assert.ok(Math.abs(camera.fov - 45) > 1e-4, 'đâm B1: FOV giãn'); assert.ok(camera.position.x > 1e-3, 'đâm: lệch NGƯỢC pháp tuyến');
    d.fx.setCamera(false); const px = camera.position.x; d.fx.kick(0, -1, 0, 0.18, 0, 0, 0); d.fx.camFx(camera, dt); assert.equal(camera.position.x, px);
    d.fx.squash(0.09, 450); let low = 1; for (let i = 0; i < 30; i++) { d.update(dt, i * dt, { px: 0, py: 0, pz: 0, cheap: false }); low = Math.min(low, d.squashNow()); }
    assert.ok(low < 0.92 && low > 0.9, `nén tối thiểu ${low.toFixed(3)}`);
    for (let i = 0; i < 40; i++) d.update(dt, 1 + i * dt, { px: 0, py: 0, pz: 0, cheap: false }); assert.equal(d.squashNow(), 1, 'hết nén');
    return `đỉnh ${(-peak).toFixed(3)} m · lệch 30/60 khung ${worst.toExponential(1)} · nén ${low.toFixed(3)}`;
  } finally { d.dispose(); }
});
check('máy hạ bậc (cheap / reduced-motion): không hạt, không mảnh, không xung camera, không thế người — vẫn decal ≤ 6', () => {
  const { d, camera } = make(); try {
    const S = sim(d); Object.assign(S.ctx, { px: FLAT.x, py: 0, pz: FLAT.z, cheap: true, walking: true }); d.update(dt, 0, S.ctx);   // Đạo Diễn nhận cờ cheap từ update() như trong game
    d.land(FLAT.x, 0, FLAT.z, 26, 'dirt'); d.bump(BX - 3.4, 0, 0, -1, 0, 10.6, 'stone'); d.splash(FLAT.x + 3, 0, 2, 20);
    for (let i = 0; i < 120; i++) { S.t += dt; d.update(dt, S.t, S.ctx); }
    const s = d.stats();
    assert.equal(s.debris, 0); assert.equal(s.particlesPeak, 0, 'không hạt'); assert.equal(s.decalsFoot, 0, 'không dấu chân');
    assert.ok(s.decalsImpact > 0 && s.decalsImpact <= 6); assert.equal(d.pose(0), null); assert.equal(d.squashNow(), 1);
    const y = camera.position.y; for (let i = 0; i < 20; i++) d.camFx(camera, dt); assert.equal(camera.position.y, y, 'camera không bị xê dịch');
    return `decal ${s.decalsImpact}`;
  } finally { d.dispose(); }
});
await check('thế người: đủ 8 thế đúng dạng hero.pose đọc; chuỗi nội suy về nghỉ; thế rơi bật / tắt theo vy', async () => {
  const P = await import(U('src/game/impact/impact-poses.js'));
  assert.equal(Object.keys(P.POSES).length, 8);
  const B = P.createPoseBlender(); B.play('brace', P.POSE_MS.brace);
  let saw = new Set(), out = B.pose(0); assert.equal(out, B.out);
  for (let i = 0; i < 100; i++) { B.update(1 / 60); const o = B.pose(i / 60); if (o) { assert.equal(o.bones.length, 10); for (const [b, c, v] of o.bones) { assert.ok(P.POSE_BONES.some(([x, y]) => x === b && y === c)); assert.equal(v.length, 3); } } saw.add(o ? 'pose' : 'rest'); }
  assert.ok(saw.has('pose') && saw.has('rest'), 'chạy xong trả null cho animation nền');
  assert.equal(B.pose(5), null);
  B.setFall(true); B.update(0.2); const f = B.pose(1); assert.ok(f && f.bones[6][2][1] > 0.05, 'thế rơi: tay hất lên'); B.setFall(false); assert.equal(B.pose(2), null);
  const { d } = make(); try { d.land(FLAT.x, 0, FLAT.z, 24, 'dirt'); assert.ok(d.pose(1.5), 'T3 có thế chống tay'); } finally { d.dispose(); }
  return '8 thế × 10 xương';
});
check('hooks --check: 13 móc đều còn khớp cây nguồn (còn dòng gốc hoặc đã áp), không móc nào trôi', () => {
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts/impact-hooks.mjs'), '--check'], { encoding: 'utf8' });
  const lines = (r.stdout || '').split('\n').filter((l) => /^[FMRA]\d /.test(l));
  assert.equal(lines.length, 13, r.stdout); assert.ok(!/KHÔNG THẤY|LẶP/.test(r.stdout), r.stdout);
  return r.status === 0 ? 'đã áp đủ' : 'chưa áp (còn dòng gốc) — phiên chính chạy --apply';
});
check('?impact=off: createImpact → null, mọi hàm móc không làm gì, file thế giới không bị đụng', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hq-impact-off-'));
  try {
    const f = join(dir, 'off.mjs');
    writeFileSync(f, `globalThis.location = { search: '?impact=off', hostname: 'example.org' };\nconst I = await import(${JSON.stringify(U('src/game/impact/impact.js'))});\nconst T = await import(${JSON.stringify(U('node_modules/three/build/three.module.js'))});\nconst s = new T.Scene(), c = new T.PerspectiveCamera();\nconst out = { enabled: I.impactEnabled(), created: I.createImpact(s, { quality: 'high', camera: c }), land: I.impactLand(1, 0, 1, -7, false), cam: I.impactCamFx(c, 0.016), squash: I.impactSquash(), pose: I.impactPose(), lan: I.impactLantern(0, 0), children: s.children.length };\nI.impactUpdate(0.016, 0, {}); I.impactObserve({ x: 0, z: 0, y3: 0 }, { dx: 1, dz: 0, mag: 1 }, 0.016); I.impactDispose();\nprocess.stdout.write(JSON.stringify(out));`);
    const r = spawnSync(process.execPath, [f], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const o = JSON.parse(r.stdout);
    assert.deepEqual(o, { enabled: false, created: null, land: false, cam: false, squash: 1, pose: null, lan: false, children: 0 });
    return 'tắt sạch: 0 đối tượng trong scene';
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

console.log(fails.length ? `\n${fails.length} test TRƯỢT:` : '');
for (const f of fails) console.log('  - ' + f);
console.log(fails.length ? `\n${pass} test đạt, ${fails.length} trượt` : `\n${pass} test đạt`);
process.exit(fails.length ? 1 : 0);
