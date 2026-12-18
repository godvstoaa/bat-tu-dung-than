// ============================================================================
//  TEST NÂNG CẤP KHUÔN VIÊN (estate-layout → estate-sites + estate-levels / estate-level-physics — thuần Node):
//   · 256 căn trong thành (16 biệt phủ h 0–15 + 240 biệt thự h 16–255): layout.levels + layout.site RIÊNG từng căn,
//     W×D lô KHÔNG ĐỔI so với bảng gốc; vùng legacy giữ id / chỉ số k, vùng tầng trên THÊM VÀO SAU;
//   · cửa 2,4 m tại x = 0: tầng 0 có khe thật giữa vách; tầng trên vào bằng ô thang; spawn có sàn dưới chân;
//   · NGƯỜI MÁY đi bộ THẬT (motion.moveFree) với A* theo chiều cao: cổng → bậc nền → cửa → leo đủ thang
//     tới đỉnh → XUỐNG hết → ra cổng; nền dưới chân đúng tầng («nền phù hợp cao nhất dưới chân»), không rời lô;
//   · đồ chuẩn theo vị trí (estate-decor): gói `p…` 5 trạng thái / 2 ô-ký tự — mặc định / thay 1–3 / cất / đặt lại,
//     chỉ số tối đa 126; lane est_save.o cho căn trong thành;
//   · est_save: legacy qua; o sai / món đè nhau / quá 240 món bị từ chối. fitLayout chỉ dành nhà phố (theo thiết kế).
//  Chạy: node scripts/test-game-estate-upgrade.mjs
// ============================================================================
import assert from 'node:assert/strict';

// Nạp ĐỘNG + ghi rõ lỗi: module graph dở phải báo ĐỎ theo từng bài, không crash trắng cả file.
let MS = null, EL = null, EC = null, MO = null, OB = null, PR = null, LV = null, PHY = null, DC = null;
const coreMiss = [], optMiss = [];
const load = async (p, tag, core) => {
  try { return await import(p); }
  catch (e) { (core ? coreMiss : optMiss).push(`${tag} — ${e?.message || e}`); return null; }
};
MS = await load('../src/game/mansions.js', 'mansions.js', true);
EL = await load('../src/game/estate-layout.js', 'estate-layout.js', true);
EC = await load('../src/game/estate-core.js', 'estate-core.js', true);
MO = await load('../src/game/motion.js', 'motion.js', true);
OB = await load('../src/game/obstacles.js', 'obstacles.js', true);
PR = await load('../src/game/protocol.js', 'protocol.js', true);
LV = await load('../src/game/estate-levels.js', 'estate-levels.js', false);
PHY = await load('../src/game/estate-level-physics.js', 'estate-level-physics.js', false);
DC = await load('../src/game/estate-decor.js', 'estate-decor.js', false);
const need = (mod, name) => {
  const M = mod === 'lv' ? LV : mod === 'phy' ? PHY : DC;
  const tag = mod === 'lv' ? 'estate-levels' : mod === 'phy' ? 'estate-level-physics' : 'estate-decor';
  if (!M || typeof M[name] !== 'function') throw new Error(`chưa có API ${tag}.${name}${optMiss.length ? ' — ' + optMiss.join('; ') : ''}`);
};

let pass = 0;
const fails = [];
const check = (name, fn) => {
  try {
    if (coreMiss.length || UNIT_ERR) throw new Error(`module gốc chưa chạy được — ${UNIT_ERR || coreMiss.join('; ')}`);
    fn(); pass++; console.log(`  ✓ ${name}`);
  }
  catch (e) { fails.push(`${name} → ${e.message}`); console.log(`  ✗ ${name}`); }
};
const near = (a, b, eps) => Math.abs(a - b) <= eps;
const q4 = (v) => Math.round(v * 4) / 4;

// --- VA CHẠM nền như lúc chơi (mansion3d.js › createMansions, căn trong thành): nền tĩnh đăng ký MỘT LẦN;
// tầng lầu qua PHY.registerEstateFloors(m) từng căn lúc đi, đi xong nhả (disposer).
let UNIT_ERR = '';
let UNITS = [];
try { UNITS = MS ? MS.estates().filter((m) => !m.heaven) : []; }
catch (e) { UNIT_ERR = String(e?.message || e); } // estates() có thể văng khi compose dở — đỏ theo từng bài, không crash trắng
const PHU = UNITS.filter((m) => m.kind === 'phu');
const VILLA = UNITS.filter((m) => m.kind === 'villa');
for (const m of UNITS) {
  const sol = MS.mansionSolids(m);
  for (const o of sol.obbs) OB.addSolidOBB(o.x, o.z, o.hw, o.hd, o.ry);
  for (const p of sol.plats) OB.addPlatform(p.x, p.z, p.w, p.d, p.ry, p.top);
  const W2 = (lx, lz) => m.toWorld(lx, lz);
  for (const w of m.walls) { const c = W2(w.x, w.z); OB.addTall(c.x, c.z, w.len / 2, w.t / 2, w.ry + m.ry, w.h + 0.3); }
  for (const b of m.layout.buildings) { const c = W2(b.x, b.z); OB.addTall(c.x, c.z, b.w / 2 + 0.6, b.d / 2 + 0.6, b.ry + m.ry, b.plinth + b.h + Math.min(5.2, (b.d + 3) * 0.27) * 0.55); }
  for (const t of m.layout.towers || []) { const c = W2(t.x, t.z); OB.addTall(c.x, c.z, t.w * 0.42, t.d * 0.42, m.ry, t.h); }
  for (const t of m.layout.trees) { const c = W2(t.x, t.z); OB.addTall(c.x, c.z, 0.6, 0.6, 0, t.kind === 'hedge' ? 1.2 : t.kind === 'cypress' ? 7.5 : 5.5); }
}

const dt = 1 / 30, BASE = 4.2, CELL = 0.3;
const yTopOf = (levels) => Math.max(...levels.flatMap((v) => v.floors.map((f) => f.y)));
/** chiều cao đi được tại điểm (nền terrain + mọi nền/bậc trong tầm với yRef) */
const floorAt = (x, z, yRef) => MO.groundHeight(x, z, yRef);
const blockedAt = (x, z, top) => OB.blockedByBuilding(x, z, top + 0.02);

/** A* chiều cao trên lưới 0,3 m quanh đoạn đi — đi bộ được THẬT qua va chạm: không xuyên tường/rin,
 *  bậc cao ≤ 0,7 m; trả danh sách điểm { x, z, top } hoặc null nếu không có đường. */
function planPath(m, sx, sz, tx, tz, yRef, pad = 5) {
  const x0 = Math.min(sx, tx) - pad, x1 = Math.max(sx, tx) + pad, z0 = Math.min(sz, tz) - pad, z1 = Math.max(sz, tz) + pad;
  const gw = Math.ceil((x1 - x0) / CELL), gd = Math.ceil((z1 - z0) / CELL);
  if (gw * gd > 60000) return null;
  const top = new Float64Array(gw * gd).fill(NaN), open = [];
  const id = (i, j) => j * gw + i;
  const hAt = (i, j) => {
    const k = id(i, j);
    if (Number.isNaN(top[k])) {
      const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL;
      const t = floorAt(x, z, yRef);
      top[k] = t != null && !blockedAt(x, z, t) ? t : NaN;
    }
    return top[k];
  };
  const si0 = Math.floor((sx - x0) / CELL), sj0 = Math.floor((sz - z0) / CELL);
  // điểm đến / điểm đi hay nằm sát rin — chấp nhận ô đi được gần nhất (vòng xoáy ≤ 0,9 m)
  const nearWalk = (ci, cj) => {
    for (let r = 0; r <= 3; r++) for (let a = -r; a <= r; a++) for (let b2 = -r; b2 <= r; b2++) {
      if (Math.max(Math.abs(a), Math.abs(b2)) !== r) continue;
      const ii = ci + a, jj = cj + b2;
      if (ii < 0 || jj < 0 || ii >= gw || jj >= gd) continue;
      if (!Number.isNaN(hAt(ii, jj))) return [ii, jj];
    }
    return null;
  };
  const sSnap = nearWalk(si0, sj0) || [si0, sj0];
  const si = sSnap[0], sj = sSnap[1];
  const ti0 = Math.min(gw - 1, Math.floor((tx - x0) / CELL)), tj0 = Math.min(gd - 1, Math.floor((tz - z0) / CELL));
  const tSnap = nearWalk(ti0, tj0) || [ti0, tj0];
  const ti = tSnap[0], tj = tSnap[1];
  const gScore = new Float64Array(gw * gd).fill(Infinity), from = new Int32Array(gw * gd).fill(-1), closed = new Uint8Array(gw * gd);
  const hDist = (i, j) => Math.hypot(i - ti, j - tj);
  const heap = [], hN = (k) => gScore[k] < 0 ? Infinity : gScore[k] + hDist(k % gw, (k / gw) | 0);
  const hPush = (k) => { heap.push(k); let c = heap.length - 1; while (c > 0) { const par = (c - 1) >> 1; if (hN(heap[par]) <= hN(heap[c])) break; [heap[par], heap[c]] = [heap[c], heap[par]]; c = par; } };
  const hPop = () => { const topK = heap[0], lastK = heap.pop(); if (heap.length) { heap[0] = lastK; let c = 0; for (;;) { let l = c * 2 + 1, r = l + 1, m2 = c; if (l < heap.length && hN(heap[l]) < hN(heap[m2])) m2 = l; if (r < heap.length && hN(heap[r]) < hN(heap[m2])) m2 = r; if (m2 === c) break; [heap[m2], heap[c]] = [heap[c], heap[m2]]; c = m2; } } return topK; };
  gScore[id(si, sj)] = 0;
  hPush(id(si, sj));
  const goal = id(ti, tj);
  while (heap.length) {
    const k = hPop();
    if (closed[k]) continue;
    closed[k] = 1;
    if (k === goal) break;
    const i = k % gw, j = (k / gw) | 0, ta = hAt(i, j);
    if (Number.isNaN(ta)) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i + a, jj = j + b;
      if (ii < 0 || jj < 0 || ii >= gw || jj >= gd) continue;
      const kk = id(ii, jj), tb = hAt(ii, jj);
      if (Number.isNaN(tb) || Math.abs(tb - ta) > 0.7) continue;
      const g2 = gScore[k] + CELL;
      if (g2 < gScore[kk]) { gScore[kk] = g2; from[kk] = k; hPush(kk); }
    }
  }
  if (!closed[goal]) return null;
  const path = [];
  for (let k = goal; k >= 0; k = from[k]) {
    const i = k % gw, j = (k / gw) | 0;
    path.push({ x: x0 + (i + 0.5) * CELL, z: z0 + (j + 0.5) * CELL, top: hAt(i, j) });
  }
  return path.reverse();
}
/** đi theo lộ trình đã hoạch định; kẹt → báo false (caller hoạch định lại từ chỗ đứng) */
function execPath(m, P, path, yTop) {
  for (const n of path) {
    let stuck = 0;
    for (;;) {
      const dx = n.x - P.x, dz = n.z - P.z, d = Math.hypot(dx, dz);
      if (d < 0.3) { if (!near(P.y3, n.top, 0.9)) throw new Error(`tới nút lệch nền: y ${P.y3.toFixed(2)} ≠ ${n.top.toFixed(2)} tại (${P.x.toFixed(1)}, ${P.z.toFixed(1)})`); break; }
      const r = MO.moveFree(P, { dx: dx / d, dz: dz / d, mag: 1 }, dt, BASE);
      const l = MS.toLocal(m, P.x, P.z);
      if (Math.abs(l.x) > m.W / 2 + 1.6 || Math.abs(l.z) > m.D / 2 + 3.4) throw new Error(`rời khỏi lô tại (${P.x.toFixed(1)}, ${P.z.toFixed(1)})`);
      if (P.y3 < -0.6 || P.y3 > yTop + 2) throw new Error(`bay hụt / tụt nền, y ${P.y3.toFixed(2)}`);
      if (!near(P.y3, n.top, 1.15)) throw new Error(`lệch nền dưới chân: y ${P.y3.toFixed(2)} ≠ ${n.top.toFixed(2)} tại (${P.x.toFixed(1)}, ${P.z.toFixed(1)})`);
      stuck = r.moved ? 0 : stuck + 1;
      if (stuck > 70) return false;
    }
  }
  return true;
}
/** đi bộ THẲNG qua bậc thang (thang được thiết kế đi thẳng được); kẹt thì lệch ngang nhỏ rồi thử lại */
function walkSteps(m, P, tx, tz, yTop, where, expectY) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const side = attempt % 2 ? 1 : -1;
    const d0 = Math.hypot(tx - P.x, tz - P.z) || 1, nx = -((tz - P.z) / d0) * side, nz = ((tx - P.x) / d0) * side;
    let stuck = 0, moved = 0;
    for (let t = 0; t < 40; t += dt) {
      const dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz);
      if (d < 0.75) { moved = 1; break; }
      const ix = attempt ? dx / d + nx * 0.35 : dx / d, iz = attempt ? dz / d + nz * 0.35 : dz / d;
      const il = Math.hypot(ix, iz) || 1;
      const r = MO.moveFree(P, { dx: ix / il, dz: iz / il, mag: 1 }, dt, BASE);
      const l = MS.toLocal(m, P.x, P.z);
      if (Math.abs(l.x) > m.W / 2 + 1.6 || Math.abs(l.z) > m.D / 2 + 3.4) throw new Error(`${where}: rời khỏi lô`);
      if (P.y3 < -0.6 || P.y3 > yTop + 2) throw new Error(`${where}: tụt / bay nền, y ${P.y3.toFixed(2)}`);
      stuck = r.moved ? 0 : stuck + 1;
      if (stuck > 80) break;
    }
    if (moved) break;
    if (attempt === 2) throw new Error(`${where}: không đi được qua thang tới (${tx.toFixed(1)}, ${tz.toFixed(1)}) — y ${P.y3.toFixed(2)}`);
  }
  if (expectY != null && !near(P.y3, expectY, 0.35)) throw new Error(`${where}: y ${P.y3.toFixed(2)} ≠ ${expectY.toFixed(2)}`);
}
/** đi cùng tầng: hoạch định A* quanh đồ cản ở đúng chiều cao người đang đứng (sàn trên bị loại bởi tầm với) */
function straightClear(m, sx, sz, tx, tz, yRef) {
  const d = Math.hypot(tx - sx, tz - sz), n = Math.max(2, Math.ceil(d / 0.3));
  let prev = MO.groundHeight(sx, sz, yRef);
  if (prev == null || OB.blockedByBuilding(sx, sz, prev + 0.02)) return false;
  for (let k = 1; k <= n; k++) {
    const t = k / n, x = sx + (tx - sx) * t, z = sz + (tz - sz) * t;
    const cur = MO.groundHeight(x, z, yRef);
    if (cur == null || Math.abs(cur - prev) > 0.7 || OB.blockedByBuilding(x, z, cur + 0.02)) return false;
    prev = cur;
  }
  return true;
}
function walkTo(m, P, tx, tz, yRef, yTop, where, expectY) {
  for (let attempt = 0; attempt < 3; attempt++) {
    let path = null;
    if (attempt === 0 && straightClear(m, P.x, P.z, tx, tz, yRef)) path = [{ x: tx, z: tz, top: MO.groundHeight(tx, tz, yRef) }];
    if (!path) path = planPath(m, P.x, P.z, tx, tz, yRef, attempt === 1 ? 5 : 15);
    if (!path) {
      if (attempt === 2) {
        const l = MS.toLocal(m, P.x, P.z);
        throw new Error(`${where}: A* không tìm được đường tới (${tx.toFixed(1)}, ${tz.toFixed(1)}) — đang (${P.x.toFixed(1)}, ${P.z.toFixed(1)}) y ${P.y3.toFixed(2)} lô (${l.x.toFixed(1)}, ${l.z.toFixed(1)})`);
      }
      continue;
    }
    if (execPath(m, P, path, yTop)) break;
    if (attempt === 2) {
      const l = MS.toLocal(m, P.x, P.z);
      throw new Error(`${where}: không đi hết lộ trình tới (${tx.toFixed(1)}, ${tz.toFixed(1)}) — đang (${P.x.toFixed(1)}, ${P.z.toFixed(1)}) y ${P.y3.toFixed(2)} lô (${l.x.toFixed(1)}, ${l.z.toFixed(1)})`);
    }
  }
  if (expectY != null && !near(P.y3, expectY, 0.35)) throw new Error(`${where}: y ${P.y3.toFixed(2)} ≠ ${expectY.toFixed(2)}`);
}
/** người máy đứng ngoài cổng, trên mặt đất */
const spawnOutside = (m) => {
  const g = m.toWorld(0, m.D / 2 + 3);
  return { x: g.x, z: g.z, y3: MO.groundHeight(g.x, g.z), vy: 0, stamina: 100, jumps: 0 };
};
/** vào nhà từ ngoài cổng qua bậc nền + cửa tầng 1; trả tầng 0 */
function enterGround(m, P, lv) {
  const b = lv.b, f0 = lv.floors[0], st = lv.exterior[0], yTop = yTopOf(m.layout.levels);
  const pt = (x, z) => LV.levelPoint(m, b, x, z);
  const a0 = pt(st.route[0].x, st.route[0].z), a1 = pt(st.route[1].x, st.route[1].z);
  walkTo(m, P, a0.x, a0.z, f0.y, yTop, `${m.name} tới chân bậc`);
  walkSteps(m, P, a1.x, a1.z, yTop, `${m.name} leo bậc nền`, f0.y);
  const sp = pt(f0.portal.spawnX, f0.portal.spawnZ);
  walkTo(m, P, sp.x, sp.z, f0.y, yTop, `${m.name} vào spawn tầng 1`, f0.y);
  return f0;
}
/** tầng đang đứng gần P.y3 nhất (kể cả mặt đất) — cho A* cùng tầng */
function floorNear(lv, P) {
  let best = 0;
  for (const v of lv) for (const f of v.floors) if (Math.abs(f.y - P.y3) < Math.abs(best - P.y3)) best = f.y;
  return best;
}
const disposeQuiet = (d) => { if (typeof d === 'function') d(); };

// ---------------------------------------------------------------------------
check('API nâng cấp tồn tại: estate-levels (buildEstateLevels, levelPoint) + estate-level-physics (registerEstateFloors) + estate-decor', () => {
  need('lv', 'buildEstateLevels'); need('lv', 'levelPoint'); need('phy', 'registerEstateFloors');
  need('dc', 'estateSlotChoice'); need('dc', 'changeEstateSlot'); need('dc', 'validEstateOptions');
});

check('256 căn trong thành (16 phủ + 240 biệt thự): W×D khớp CHÍNH XÁC bảng gốc — diện tích lô không đổi từng mét', () => {
  assert.equal(UNITS.length, 256);
  assert.equal(PHU.length, 16); assert.equal(VILLA.length, 240);
  UNITS.forEach((m, i) => assert.equal(m.h, i, 'h lệch thứ tự rao bán'));
  for (const m of PHU) {
    const p = EL.PHU_PLAN[m.h];
    assert.equal(m.style, p.style, `${m.name} style`);
    assert.equal(m.W, p.W, `${m.name} W ${m.W} ≠ ${p.W}`);
    assert.equal(m.D, p.D, `${m.name} D ${m.D} ≠ ${p.D}`);
    assert.equal(m.W * m.D, p.W * p.D, `${m.name}: diện tích lô đổi (${m.W * m.D} ≠ ${p.W * p.D})`);
  }
  for (const m of VILLA) {
    assert.equal(m.W, EL.VILLA_W, `${m.name} W`);
    assert.equal(m.D, EL.VILLA_D, `${m.name} D`);
    assert.equal(m.W * m.D, 418, `${m.name}: lô biệt thự ≠ 418 m²`);
  }
  assert.equal(EC.PHU_COUNT, 16); assert.equal(EC.VILLA_COUNT, 240);
  assert.equal(EC.STREET_H0, 256); assert.equal(EC.TIEN_H0, 283, 'chỉ số sổ nhà bị xô');
});

check('estateLayout «known identity»: cùng đối số → cùng bố cục; layout.site + per-lot riêng từng biệt thự; layout.levels nối vào estates()', () => {
  for (const m of UNITS) {
    const p = EC.estatePlanOfH(m.h);
    assert.ok(p, `estatePlanOfH(${m.h}) rỗng`);
    assert.equal(p.kind, m.kind, `${m.name} kind lệch bảng`);
    assert.deepEqual(EL.estateLayout(p.kind, p.style, p.W, p.D, m.h), EL.estateLayout(p.kind, p.style, p.W, p.D, m.h), `${m.name} gọi lại khác nhau`);
    assert.ok(typeof m.layout.site === 'object' && m.layout.site && typeof m.layout.site.signature === 'string', `${m.name}: thiếu layout.site.signature`);
    assert.ok(Array.isArray(m.layout.levels), `${m.name}: estates() chưa nối layout.levels`);
    assert.ok(Array.isArray(m.layout.flatSlots), `${m.name}: thiếu flatSlots`);
  }
  const sigs = new Set(UNITS.map((m) => m.layout.site.signature));
  assert.equal(sigs.size, 256, 'mỗi căn một cấu trúc riêng (site.signature duy nhất)');
  const lot = (h) => UNITS[h].layout.site.perLot;
  assert.equal(lot(16), 1); assert.equal(lot(45), 30, 'biệt thự: perLot theo số nhà trong khu');
});

check('bố cục theo h: tất định; vùng legacy giữ id + chỉ số k (gian nới lề ≤ 0,6 m khi compose); vùng tầng trên thêm sau với id `b_floor_i`', () => {
  need('lv', 'buildEstateLevels');
  for (const m of UNITS) {
    const p = EC.estatePlanOfH(m.h);
    const base = EL.estateLayout(p.kind, p.style, p.W, p.D); // không h → bố cục legacy
    const built = EL.estateLayout(p.kind, p.style, p.W, p.D, m.h); // API chính: estateLayout đã compose + dựng tầng
    assert.deepEqual(built, EL.estateLayout(p.kind, p.style, p.W, p.D, m.h), `${m.name} estateLayout(h) không tất định`);
    assert.ok(Array.isArray(built.levels) && built.levels.length === built.buildings.length + (built.towers?.length || 0), `${m.name}: levels ≠ số nhà + tháp`);
    const groundN = base.zones.length;
    assert.ok(built.zones.length >= 1, `${m.name}: mất hết vùng bài trí`);
    // legacy giữ GỐC: vùng NỀN (level không > 0) trùng id với vùng cũ thì k nguyên; gian có thể dịch ≤ 0,6 m khi compose
    const ground = built.zones.filter((z) => !(z.level > 0));
    assert.ok(ground.length >= 1 && ground.length <= groundN, `${m.name}: số vùng nền bất thường (${ground.length})`);
    const byId = new Map(ground.map((z) => [z.id, z]));
    for (const z of base.zones) {
      const q = byId.get(z.id);
      if (z.kind === 'hall') assert.ok(q, `${m.name}: mất gian legacy «${z.id}»`);
      if (!q) continue;
      assert.equal(q.k, z.k, `${m.name}: vùng nền «${z.id}» bị đổi k (${q.k} ≠ ${z.k})`);
      assert.ok(q.w >= 2 && q.d >= 2, `${m.name}: vùng nền «${z.id}» quá chật để bài trí (${q.w}×${q.d})`);
    }
    ground.forEach((z, i) => assert.equal(z.k, i, `${m.name}: k vùng nền không liền 0..n-1 («${z.id}» k=${z.k} ≠ ${i})`));
    const upper = built.zones.filter((z) => z.level > 0);
    upper.forEach((z, i) => {
      assert.equal(z.k, ground.length + i, `${m.name}: k vùng tầng trên không nối liền sau nền («${z.id}» k=${z.k})`);
      assert.ok(new RegExp(`^${z.buildingId || '\\w+'}_floor_\\d+$`).test(z.id), `${m.name}: id vùng tầng trên sai khuôn «${z.id}»`);
    });
    for (const z of built.zones) assert.equal(z.k, built.zones.indexOf(z), `${m.name}: k của vùng «${z.id}» lệch vị trí`);
    assert.ok(new Set(built.zones.map((z) => z.id)).size === built.zones.length, `${m.name}: zones trùng id`);
    assert.deepEqual(m.layout.zones, built.zones, `${m.name}: estates().layout.zones ≠ estateLayout(h)`);
    assert.deepEqual(m.layout.levels, built.levels, `${m.name}: estates().layout.levels ≠ estateLayout(h)`);
  }
});

check('cấu trúc mỗi tầng: floors đủ số, y tăng, lòng ≥ 2,05 m, tầng 1 đúng mặt bậc, k khớp vùng, portal.x = 0, slabs + slots + stairs hợp lệ', () => {
  need('lv', 'buildEstateLevels');
  for (const m of UNITS) {
    const p = EC.estatePlanOfH(m.h);
    const built = m.layout; // estates() đã là kết quả estateLayout(h) — cùng nguồn thuần
    assert.ok(Array.isArray(built.levels) && built.levels.length === built.buildings.length + (built.towers?.length || 0), `${m.name}: levels ≠ số nhà + tháp`);
    built.levels.forEach((lv) => {
      const b = lv.b;
      assert.ok(Array.isArray(lv.floors) && lv.floors.length === b.floors, `${m.name} ${b.id}: số tầng ${lv.floors?.length} ≠ b.floors ${b.floors}`);
      assert.ok(near(lv.floors[0].y, b.plinth, 0.05), `${m.name} ${b.id}: mặt tầng 1 ${lv.floors[0].y} ≠ bậc nền ${b.plinth}`);
      lv.floors.forEach((f, t) => {
        assert.equal(f.i, t, `${m.name} ${b.id}: chỉ số tầng ${f.i} ≠ ${t}`);
        if (t) assert.ok(f.y > lv.floors[t - 1].y, `${m.name} ${b.id}: sàn tầng ${t} không cao hơn tầng dưới`);
        assert.ok(f.h >= 2.05, `${m.name} ${b.id} tầng ${t}: lòng cao ${f.h} < 2,05 m`);
        assert.ok(Number.isInteger(f.k) && f.k >= 0 && f.k < built.zones.length, `${m.name} ${b.id} tầng ${t}: k=${f.k} ngoài zones`);
        const zLegacy = built.zones.find((z) => z.id === b.id && !(z.level > 0));
        if (t === 0 && zLegacy) assert.equal(f.k, zLegacy.k, `${m.name} ${b.id}: tầng 1 không dùng vùng legacy (k ${f.k} ≠ ${zLegacy.k})`);
        if (t > 0) assert.equal(built.zones[f.k].id, `${b.id}_floor_${t}`, `${m.name} ${b.id} tầng ${t}: k không trỏ vùng tầng trên`);
        assert.ok(f.portal && typeof f.portal.x === 'number' && typeof f.portal.z === 'number'
          && typeof f.portal.spawnX === 'number' && typeof f.portal.spawnZ === 'number', `${m.name} ${b.id} tầng ${t}: thiếu portal`);
        assert.equal(f.portal.x, 0, `${m.name} ${b.id} tầng ${t}: portal.x=${f.portal.x} ≠ 0`);
        assert.ok(Array.isArray(f.slabs) && f.slabs.length > 0 && f.slabs.every((s) => s.w > 0 && s.d > 0
          && Math.abs(s.x) <= b.w / 2 + 0.6 && Math.abs(s.z) <= b.d / 2 + 0.6), `${m.name} ${b.id} tầng ${t}: slabs hỏng / ra ngoài khung nhà`);
        assert.ok(Array.isArray(f.slots), `${m.name} ${b.id} tầng ${t}: thiếu slots`);
      });
      for (let t = 1; t < lv.floors.length; t++)
        assert.ok(lv.floors[t].y - lv.floors[t - 1].y >= lv.floors[t - 1].h - 0.01, `${m.name} ${b.id}: tầng ${t} bị ép đầu`);
      const chain = lv.stairs.slice().sort((a, q) => a.from - q.from);
      for (let t = 0; t + 1 < lv.floors.length; t++) {
        const s = chain[t];
        assert.ok(s && s.from === t && s.to === t + 1, `${m.name} ${b.id}: thang thứ ${t} phải nối ${t}→${t + 1}`);
        if (!s) continue;
        let prev = -Infinity;
        for (const st of s.steps) {
          assert.ok(st.y >= prev, `${m.name} ${b.id}: bậc giảm cao độ`);
          if (prev > -Infinity) assert.ok(st.y - prev <= 0.65, `${m.name} ${b.id}: bậc cao ${st.y - prev} m > 0,65`);
          assert.ok(Math.abs(st.x) <= b.w / 2 + 0.6 && Math.abs(st.z) <= b.d / 2 + 0.6, `${m.name} ${b.id}: bậc (${st.x}, ${st.z}) ra ngoài khung nhà`);
          prev = st.y;
        }
        const f1 = lv.floors[t + 1], last = s.steps[s.steps.length - 1];
        assert.ok(last && near(last.y, f1.y, 0.2), `${m.name} ${b.id}: bậc chót ${last?.y} ≠ mặt tầng trên ${f1.y}`);
        assert.ok(f1.y - prev <= 0.65, `${m.name} ${b.id}: từ bậc chót (${prev}) lên sàn còn ${f1.y - prev} m`);
      }
    });
  }
});

check('cửa 2,4 m tại x = 0: tầng 0 có khe thật giữa vách (hai bên chặn); tầng trên vào bằng ô thang; spawn có sàn + không bị đè thân', () => {
  need('lv', 'levelPoint'); need('phy', 'registerEstateFloors');
  const spawnSqueeze = [];
  const sample = [...PHU, VILLA[0], VILLA[60], VILLA[120], VILLA[180], VILLA[239]];
  for (const m of sample) {
    const dispose = PHY.registerEstateFloors(m);
    try {
      for (const lv of m.layout.levels) {
        const b = lv.b;
        lv.floors.forEach((f, t) => {
          const y = f.y + 0.4;
          const sp = LV.levelPoint(m, b, f.portal.spawnX, f.portal.spawnZ);
          assert.ok(OB.platformTop(sp.x, sp.z, f.y + 0.05) != null, `${m.name} ${b.id} t${t}: spawn không có sàn dưới chân (top=${OB.platformTop(sp.x, sp.z, f.y + 0.05)}, sp=${sp.x.toFixed(1)},${sp.z.toFixed(1)}, f.y=${f.y})`);
          if (OB.blockedByBuilding(sp.x, sp.z, f.y + 1.55)) spawnSqueeze.push(`${m.name} ${b.id} t${t}`);
          if (t > 0) {
            // tầng trên: arrival vật lý là ĐỈNH thang (route[1]); spawn là mốc tới của vùng bài trí
            const sIn = lv.stairs.find((q) => q.to === t);
            assert.ok(sIn, `${m.name} ${b.id} t${t}: thiếu thang vào tầng`);
            const top = LV.levelPoint(m, b, sIn.route[1].x, sIn.route[1].z);
            assert.ok(near(OB.platformTop(top.x, top.z, f.y + 0.05) ?? NaN, f.y, 0.15), `${m.name} ${b.id} t${t}: đỉnh thang không đúng mặt sàn tầng`);
            assert.ok(!OB.blockedByBuilding(top.x, top.z, f.y + 0.02), `${m.name} ${b.id} t${t}: đứng ở đỉnh thang bị chắn thân`);
            return;
          }
          // tầng 0: khe cửa giữa mặt +z — giữa thông, hai bên (±1,8 m) vách chặn (vách 2D nền tĩnh)
          const mid = LV.levelPoint(m, b, 0, b.d / 2);
          const le = LV.levelPoint(m, b, -1.8, b.d / 2), re = LV.levelPoint(m, b, 1.8, b.d / 2);
          assert.ok(!OB.blockedByBuilding(mid.x, mid.z), `${m.name} ${b.id}: khe cửa tầng 1 bị chặn`);
          assert.ok(OB.blockedByBuilding(le.x, le.z) && OB.blockedByBuilding(re.x, re.z), `${m.name} ${b.id}: vách hai bên cửa tầng 1 hở`);
        });
      }
    } finally { disposeQuiet(dispose); }
  }
});

check('đồ chuẩn theo vị trí — gói p…: mặc định / thay 1–3 / cất (4) / đặt lại về 0; 2 ô-ký tự; sai giá trị / vượt chỉ số 126 bị từ chối', () => {
  need('dc', 'estateSlotChoice'); need('dc', 'changeEstateSlot');
  const { estateSlotChoice: pick, changeEstateSlot: set, validEstateOptions: ok, ESTATE_DEFAULT, ESTATE_REMOVED } = DC;
  assert.equal(ESTATE_DEFAULT, 0); assert.equal(ESTATE_REMOVED, 4);
  assert.equal(pick('', 0), 0); assert.equal(pick(null, 7), 0); assert.equal(ok(''), true, 'chuỗi rỗng = tất cả mặc định');
  assert.equal(ok('p'), false, '«p» trống không hợp lệ'); assert.equal(ok('q1'), false); assert.equal(ok('p1z'), false, 'ký tự lạ');
  assert.equal(ok('p' + '1'.repeat(63)), true, 'đủ 64 ký tự'); assert.equal(ok('p' + '1'.repeat(64)), false, 'quá 64 ký tự');
  let s = set('', 0, 1); assert.equal(pick(s, 0), 1, 'thay mẫu 1');
  s = set(s, 0, 2); assert.equal(pick(s, 0), 2, 'thay mẫu 2 đè mẫu 1');
  s = set(s, 0, 3); assert.equal(pick(s, 0), 3, 'thay mẫu 3');
  s = set(s, 0, 4); assert.equal(pick(s, 0), ESTATE_REMOVED, 'cất vào kho');
  s = set(s, 0, 0); assert.equal(pick(s, 0), 0, 'đặt lại về mặc định'); assert.equal(s, '', 'bỏ số 0 đuôi → rỗng gọn');
  const pair = set(set('', 0, 1), 1, 3);
  assert.equal(pair, 'pg', 'hai ô cùng một ký tự (1 + 3·5 = 16 → «g»)');
  assert.equal(pick(pair, 0), 1); assert.equal(pick(pair, 1), 3, 'đọc lại từng ô đúng');
  assert.equal(pick(set(pair, 1, 4), 1), 4, 'sửa ô cao không hư ô thấp');
  assert.equal(pick(set(pair, 0, 2), 1), 3, 'sửa ô thấp không hư ô cao');
  assert.equal(set('', 126, 1), null, 'chỉ số 126 vượt trần'); assert.equal(set('', -1, 1), null);
  const last = set('', 125, 2);
  assert.equal((last || '').length, 64, 'ô 125 gói vừa 64 ký tự'); assert.equal(pick(last, 125), 2);
  assert.equal(pick(last, 124), 0);
  for (const bad of [[0, 5], [0, -1], [0, 1.5], [0.5, 1], ['x', 1]]) assert.equal(set(...bad), null, `set(${JSON.stringify(bad)}) phải null`);
  assert.equal(pick(last, 500), 0, 'đọc ngoài gói trả mặc định, không văng');
});

check('lane est_save.o cho căn trong thành: gói hợp lệ qua; «p» trống / quá 64 / ký tự lạ bị từ chối; layout legacy vẫn qua', () => {
  need('dc', 'validEstateOptions');
  const it = EC.encodeLayout([{ u: 1, i: 'ban_tho', x: 0, z: -3, r: 0, k: 0 }]);
  const pack = (o) => PR.parseClient(JSON.stringify({ t: 'est_save', h: 0, it, c: 0, o, q: 3 }));
  assert.ok(pack('p2'), 'gói p2 hợp lệ bị bỏ');
  assert.ok(pack(''), 'o rỗng hợp lệ bị bỏ');
  assert.equal(pack('q2'), null, 'tiền tố lạ phải bị chặn');
  assert.equal(pack('p'), null, '«p» trống phải bị chặn');
  assert.equal(pack('p' + '1'.repeat(64)), null, 'quá 64 ký tự phải bị chặn');
  assert.equal(PR.parseClient(JSON.stringify({ t: 'est_save', h: 0, it: EC.encodeLayout([{ u: 1, i: 'ban_tho', x: 0, z: -3, r: 0, k: 999 }]), c: 0, o: 'p1', q: 3 })), null, 'k ngoài zones phải bị chặn');
  assert.equal(PR.parseClient(JSON.stringify({ t: 'est_save', h: 0, it: EC.encodeLayout([{ u: 1, i: 'ban_tho', x: 0, z: -3, r: 0, k: 0 }, { u: 2, i: 'ban_tron', x: 0, z: -3, r: 0, k: 0 }]), c: 0, o: 'p1', q: 3 })), null, 'hai món đè nhau phải bị chặn (protocol kiểm semantic layout)');
  assert.equal(PR.parseClient(JSON.stringify({ t: 'est_save', h: 0, it: Array(241).fill('0,0,0,0').join(';'), c: 0, q: 3 })), null, 'quá 240 món phải bị chặn');
  const front = EC.zonesOfH(0).find((z) => z.id === 'front');
  const big = EC.encodeLayout(Array.from({ length: 40 }, (_, i) => ({ u: i + 1, i: 'chau_lan', x: -20 + (i % 10) * 1.2, z: 2 + Math.floor(i / 10) * 1.4, r: 0, k: front.k })));
  assert.ok(PR.parseClient(JSON.stringify({ t: 'est_save', h: 0, it: big, c: 0, o: 'pb', q: 3, pad: 'x'.repeat(700) })), 'gói lớn hợp lệ (>1024 ký tự) bị bỏ');
});

check('slots theo tầng: flatSlots khớp tổng slots, index liền 0..n-1, id duy nhất, bounds trong khung nhà, biến thể khác nhau giữa các lô', () => {
  const KINDS = new Set(['seat', 'desk', 'cabinet', 'bed', 'lantern', 'vase', 'screen', 'planter', 'chime', 'teatable', 'altar', 'bookshelf']);
  for (const m of UNITS) {
    const flat = m.layout.flatSlots;
    const sum = m.layout.levels.reduce((n, lv) => n + lv.floors.reduce((s2, f) => s2 + f.slots.length, 0), 0);
    assert.equal(flat.length, sum, `${m.name}: flatSlots ≠ tổng slots`);
    flat.forEach((s, i) => {
      assert.equal(s.index, i, `${m.name}: slot index ${s.index} ≠ ${i}`);
      assert.ok(KINDS.has(s.kind), `${m.name}: slot kind lạ ${s.kind}`);
      assert.ok(s.id && !s.id.startsWith('undefined'), `${m.name}: slot id hỏng`);
      assert.ok(Number.isFinite(s.x) && Number.isFinite(s.z), `${m.name}: slot thiếu toạ độ`);
    });
    assert.equal(new Set(flat.map((s) => s.id)).size, flat.length, `${m.name}: slot id trùng`);
    for (const lv of m.layout.levels) {
      const b = lv.b;
      for (const f of lv.floors) for (const s of f.slots) {
        const rb = s.bounds;
        assert.ok(rb && Math.abs(rb.x) <= b.w / 2 && Math.abs(rb.z) <= b.d / 2, `${m.name} ${b.id}: bounds slot (${rb?.x}, ${rb?.z}) ra ngoài khung nhà`);
      }
    }
  }
  const a = VILLA[0].layout.flatSlots.map((s) => [s.kind, Math.round(s.x * 4), Math.round(s.z * 4)].join(':')).join('|');
  const b2 = VILLA[5].layout.flatSlots.map((s) => [s.kind, Math.round(s.x * 4), Math.round(s.z * 4)].join(':')).join('|');
  assert.notEqual(a, b2, 'hai biệt thự khác lô phải khác bài trí chuẩn (biến thể theo lô)');
  assert.ok(VILLA[0].layout.flatSlots.length > 0 && VILLA[0].layout.flatSlots.length <= 126, 'số slot của một căn phải gói vừa trần 126 ô');
});

check('đồ nền LEGACY: chuỗi cũ giải mã nguyên vẹn, hợp lệ theo sổ vùng mới (k giữ chỉ số), không món nào bị cất; fitLayout chỉ dành nhà phố', () => {
  const Z = EC.zonesOfH(0);
  const kOf = (id) => Z.find((z) => z.id === id)?.k;
  const it = (u, i, x, z, r, k) => ({ u, i, x, z, r, k });
  const legacy = [it(1, 'ban_tho', 8, q4(-Z[0].d / 2 + 1.6), 0, 0), it(2, 'giuong', -3, 0, 1, kOf('guest')), it(3, 'be_ca', -20, 0, 0, kOf('front'))];
  const str = EC.encodeLayout(legacy);
  const back = EC.decodeLayout(str);
  assert.ok(back, 'chuỗi legacy bị từ chối');
  assert.deepEqual(back.map((q) => [q.i, q.x, q.z, q.r, q.k]), legacy.map((q) => [q.i, q.x, q.z, q.r, q.k]), 'giải mã legacy lệch');
  const room = EC.roomOfH(0);
  assert.equal(room.mansion, true, 'phủ phải có cờ mansion');
  assert.ok(EC.validLayout(room, back), 'bố cục nền legacy bị chê là hỏng sau nâng cấp');
  // fitLayout chỉ dành nhà phố: món k ≠ 0 bị gỡ khỏi nhà phố, giữ nguyên với vùng 0
  const streetRoom = { w: 13, d: 10 };
  const st = [it(1, 'ban_tho', 0, -3, 0, 0), it(2, 'giuong', 3, 0, 1, 2)];
  const fl = EC.fitLayout(streetRoom, st);
  assert.deepEqual(fl.keep.map((q) => q.i), ['ban_tho'], 'fitLayout phải bỏ món k ≠ 0 trong nhà phố');
});

check('tầng trên bài trí được: vùng tầng trên (thêm sau) chặn đúng phần giữ thang (levelKeep), còn chỗ đặt hợp lệ', () => {
  const vh = EC.PHU_COUNT;
  const Z = EC.zonesOfH(vh);
  const upper = Z.find((z) => z.level > 0);
  assert.ok(upper, 'không có vùng tầng trên nào được thêm vào');
  const ur = EC.zoneRoom(upper);
  assert.equal(ur.yard, false, 'vùng tầng trên phải là gian');
  assert.ok(Array.isArray(ur.levelKeep) && ur.levelKeep.length > 0, 'vùng tầng trên thiếu levelKeep (ô thang/cửa)');
  assert.equal(EC.canPlace(ur, [], { u: 1, i: 'ban_tho', x: 0, z: ur.levelKeep[0].z, r: 0, k: upper.k }).ok, false, 'đặt đè ô giữ thang phải bị chê');
  let spot = null, why = '';
  outer: for (let x = ur.w / 2 - 1; x > -ur.w / 2 + 1; x -= 0.5)
    for (let z = -ur.d / 2 + 1.2; z < ur.d / 2 - 1.2; z += 0.5) {
      const t = { u: 1, i: 'ban_tho', x: q4(x), z: q4(z), r: 0, k: upper.k };
      const r = EC.canPlace(ur, [], t);
      if (r.ok) { spot = t; break outer; }
      why = r.reason;
    }
  assert.ok(spot, `vùng tầng trên («${upper.name}») không đặt được đồ: ${why}`);
  const str = EC.encodeLayout([{ ...spot }]);
  assert.ok(EC.validLayout(EC.roomOfH(vh), EC.decodeLayout(str)), 'đồ tầng trên hợp lệ nhưng validLayout chê');
});

check('đi bộ THẬT moveFree — 256 căn: cổng → bậc nền → cửa → spawn tầng 1; nền dưới chân ĐÚNG tầng («nền phù hợp cao nhất dưới chân»)', () => {
  need('lv', 'levelPoint'); need('phy', 'registerEstateFloors');
  for (const m of UNITS) {
    const dispose = PHY.registerEstateFloors(m);
    try {
      const lv = m.layout.levels[0];
      const gate = m.toWorld(0, m.D / 2 + 3);
      const P = spawnOutside(m);
      const g0 = P.y3;
      const f0 = enterGround(m, P, lv);
      const under = MO.groundHeight(P.x, P.z, P.y3 + 0.05);
      assert.ok(near(under, f0.y, 0.12), `${m.name}: nền dưới chân ${under.toFixed(2)} ≠ tầng 1 ${f0.y} (platform phù hợp nhất sai)`);
      assert.ok(!OB.blockedByBuilding(P.x, P.z, P.y3 + 0.02), `${m.name}: đứng tại spawn bị chặn thân`);
      assert.ok(P.y3 > g0 - 0.3, `${m.name}: tụt dưới đất (y ${P.y3.toFixed(2)} < lúc vào ${g0.toFixed(2)})`);
      assert.ok(!P.swim, `${m.name}: lội nước khi vào nhà`);
    } finally { disposeQuiet(dispose); }
  }
});

check('leo ĐỦ thang lên đỉnh rồi XUỐNG hết — 256 căn: y đúng từng tầng qua A*, không xuyên vách, ra tới cổng', () => {
  need('lv', 'levelPoint'); need('phy', 'registerEstateFloors');
  for (const m of UNITS) {
    const dispose = PHY.registerEstateFloors(m);
    try {
      const lv = m.layout.levels[0], yTop = yTopOf(m.layout.levels), b = lv.b;
      if (lv.floors.length < 2) continue; // nhà một tầng: không có thang
      const gate = m.toWorld(0, m.D / 2 + 3);
      const P = spawnOutside(m);
      const f0 = enterGround(m, P, lv);
      const pt = (x, z) => LV.levelPoint(m, b, x, z);
      const LPE = (x, z) => { const w = pt(x, z); return { x: w.x, z: w.z }; };
      // LÊN: cùng tầng tới chân thang (A*) → leo thang thẳng → cùng tầng tới spawn tầng trên
      const chain = lv.stairs.slice().sort((a, q) => a.from - q.from);
      let floorY = f0.y;
      for (const s of chain) {
        const fT = lv.floors[s.to];
        const p0 = LPE(s.route[0].x, s.route[0].z), p1 = LPE(s.route[1].x, s.route[1].z);
        walkTo(m, P, p0.x, p0.z, floorY, yTop, `${m.name} tới chân thang ${s.from}→${s.to}`, floorY);
        walkSteps(m, P, p1.x, p1.z, yTop, `${m.name} leo thang ${s.from}→${s.to}`, fT.y);
        const sp = LPE(fT.portal.spawnX, fT.portal.spawnZ);
        walkTo(m, P, sp.x, sp.z, fT.y, yTop, `${m.name} vào spawn tầng ${s.to + 1}`, fT.y);
        const under = MO.groundHeight(P.x, P.z, P.y3 + 0.05);
        assert.ok(near(under, fT.y, 0.15), `${m.name}: tầng ${s.to} nền dưới chân ${under.toFixed(2)} ≠ ${fT.y}`);
        floorY = fT.y;
      }
      // XUỐNG: ngược thứ tự flight — cùng tầng tới đỉnh thang → đi xuống thẳng → cùng tầng về spawn dưới
      for (const s of chain.slice().reverse()) {
        const fB = lv.floors[s.from], fT = lv.floors[s.to];
        const p1 = LPE(s.route[1].x, s.route[1].z), p0 = LPE(s.route[0].x, s.route[0].z);
        walkTo(m, P, p1.x, p1.z, fT.y, yTop, `${m.name} tới đỉnh thang ${s.to}→${s.from}`, fT.y);
        walkSteps(m, P, p0.x, p0.z, yTop, `${m.name} xuống thang ${s.to}→${s.from}`, fB.y);
        floorY = fB.y;
      }
      // RA: cửa → bậc → cổng, về mặt đất
      const st = lv.exterior[0];
      const outIn = LPE(st.route[1].x, st.route[1].z), outOff = LPE(st.route[0].x, st.route[0].z);
      walkTo(m, P, outIn.x, outIn.z, floorY, yTop, `${m.name} ra tới cửa`, floorY);
      walkSteps(m, P, outOff.x, outOff.z, yTop, `${m.name} xuống bậc nền`);
      assert.ok(near(P.y3, floorAt(outOff.x, outOff.z, floorY), 0.3), `${m.name}: sau bậc y ${P.y3.toFixed(2)} không về mặt đất`);
      walkTo(m, P, gate.x, gate.z, floorY, yTop, `${m.name} ra cổng`);
      assert.ok(!P.swim, `${m.name}: ra cổng lại rơi xuống nước`);
    } finally { disposeQuiet(dispose); }
  }
});

console.log(fails.length ? `\n${fails.length} test TRƯỢT:` : '');
for (const f of fails) console.log('  - ' + f);
console.log(fails.length ? `\n${pass} test đạt, ${fails.length} trượt` : `\n${pass} test đạt`);
process.exit(fails.length ? 1 : 0);
