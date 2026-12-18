// ============================================================================
//  TEST TƯƠNG TÁC NHÀ (homes.js — thuần Node): BẤM VÀO NHÀ PHẢI TRÚNG ĐÚNG NHÀ ĐÓ.
//   · mọi cửa tương tác có OBB (17.400): bấm TRUNG TÂM + 4 GÓC (hơi chui vào, 0,9·nửa cạnh) phải trúng
//     chính entry đó — hoặc (khi hai khung OBB chồng nhau) một entry nào đó mà OBB của nó CHỨA điểm bấm;
//   · điểm ở chỗ trống (không trong bất kỳ khung nhà nào, kể cả nhà không cửa) → houseAt = null;
//   · đếm tương tác ↔ nhà nhìn thấy: 17.373 nhà hiển thị đều có cửa và đều có OBB tương tác;
//     27 est «nhà ẩn» (đã rao bán/chủ sở hữu) vẫn tương tác được — tổng 17.400 OBB khớp footprint nhà 1-1;
//   · entry KHÔNG OBB (điện đại nội / công trình Sơn Môn): vẫn tra được qua doorNear (cửa trạm không hỏng);
//   · thứ tự / ID ổn định: enterables() hai lần cùng mảng, i khớp chỉ số, doorOfRoom khớp key.
//  Chạy: node scripts/test-game-homes-interaction.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { enterables, doorNear, houseAt, doorOfRoom } from '../src/game/homes.js';
import { allHouses, renderHouses, isRemoved } from '../src/game/city4.js';

let pass = 0;
const fails = [];
const check = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.log(`  ✗ ${name}`); }
};

const contains = (obb, x, z) => {
  const c = Math.cos(obb.ry), s = Math.sin(obb.ry), px = x - obb.x, pz = z - obb.z;
  return Math.abs(px * c - pz * s) <= obb.hw && Math.abs(px * s + pz * c) <= obb.hd;
};
// quy ước three.js (obstacles.addSolidOBB): trục x cục bộ → (cos ry, −sin ry), z cục bộ → (sin ry, cos ry)
// → điểm local (lx, lz): wx = x + lx·c + lz·s, wz = z − lx·s + lz·c (khớp phép thử lx = px·c − pz·s của houseAt)
const probeOf = (obb, lx, lz) => ({ x: obb.x + lx * Math.cos(obb.ry) + lz * Math.sin(obb.ry), z: obb.z - lx * Math.sin(obb.ry) + lz * Math.cos(obb.ry) });

const E = enterables();
const WITH = E.filter((e) => e.obb);
const NOB = E.filter((e) => !e.obb);
const HOUSES = allHouses();
const VISIBLE = renderHouses();

// --- 1. ĐẾM TƯƠNG TÁC ↔ NHÀ NHÌN THẤY + ID/THỨ TỰ ỔN ĐỊNH ----------------------------------------
check('đếm tương tác ↔ nhà nhìn thấy: 17.373 nhà hiển thị đều có cửa và đều có OBB tương tác; OBB khớp footprint nhà 1-1 (không có tương tác ma)', () => {
  assert.ok(E.every((e, i) => e.i === i), 'ID i phải khớp chỉ số thứ tự');
  assert.equal(enterables(), E, 'enterables() hai lần phải cùng mảng (ổn định, không dựng lại)');
  const fkey = (o) => [o.x, o.z, o.hw, o.hd, o.ry].join(',');
  const seen = new Set();
  for (const e of WITH) {
    const k = fkey(e.obb);
    const other = seen.has(k) ? E.find((o) => o !== e && o.obb && fkey(o.obb) === k) : null;
    assert.ok(!other, `hai entry cùng một footprint nhà (${e.name} / ${other && other.name})`);
    seen.add(k);
  }
  const hk = new Map(HOUSES.map((h) => [fkey({ x: h.x, z: h.z, hw: h.w / 2, hd: h.d / 2, ry: h.ry }), h]));
  for (const k of seen) assert.ok(hk.has(k), 'tồn tại OBB tương tác không khớp nhà nào (tương tác ma)');
  const doorAlive = HOUSES.filter((h) => h.door && !isRemoved(h.id));
  assert.equal(VISIBLE.length, doorAlive.length, `nhà hiển thị ${VISIBLE.length} phải khớp số nhà có cửa còn đứng ${doorAlive.length}`);
  for (const h of VISIBLE) {
    const k = fkey({ x: h.x, z: h.z, hw: h.hw, hd: h.hd, ry: h.ry });
    assert.ok(seen.has(k), `nhà hiển thị ${h.key} không có tương tác (không nằm trong danh sách cửa)`);
  }
  // est «nhà ẩn» (đã có chủ / hết rao) vẫn giữ tương tác: WITH = nhà hiển thị + est
  const estCount = E.filter((e) => e.kind === 'est').length;
  assert.equal(WITH.length, VISIBLE.length + estCount, `số OBB tương tác ${WITH.length} phải bằng nhà hiển thị ${VISIBLE.length} + est ${estCount}`);
});

check('ID/key ổn định: doorOfRoom tra đúng entry theo key cho mọi cửa có phòng', () => {
  let n = 0;
  for (const e of E) {
    if (!e.key) continue;
    const back = doorOfRoom(e.key);
    assert.ok(back && back.i === e.i, `doorOfRoom(${e.key}) trúng nhầm entry (${back && back.i} thay vì ${e.i})`);
    n++;
  }
  assert.ok(n > 8000, `phải có danh sách phòng lớn (thấy ${n})`);
});

// --- 2. BẤM TRUNG TÂM + 4 GÓC (hơi chui vào) PHẢI TRÚNG ĐÚNG NHÀ ---------------------------------
check('bấm centre + 4 góc (0,9·nửa cạnh) vào 17.400 nhà OBB: trúng đúng nhà đó, hoặc (OBB chồng) một OBB nào đó chứa điểm bấm — không được null, không được trúng nhà KHÔNG chứa điểm', () => {
  const PROBES = [[0, 0], [0.9, 0.9], [-0.9, 0.9], [0.9, -0.9], [-0.9, -0.9]]; // hệ số × (hw, hd)
  const NAME = ['tâm', 'góc++', 'góc-+', 'góc+-', 'góc--'];
  const miss = { 'tâm': 0, 'góc++': 0, 'góc-+': 0, 'góc+-': 0, 'góc--': 0 };
  const samples = [];
  let probes = 0;
  for (const e of WITH) {
    const o = e.obb;
    for (let p = 0; p < PROBES.length; p++) {
      const pt = probeOf(o, PROBES[p][0] * o.hw, PROBES[p][1] * o.hd);
      probes++;
      const got = houseAt(pt.x, pt.z);
      const ok = got != null && (got.i === e.i || (got.obb != null && contains(got.obb, pt.x, pt.z)));
      if (!ok) {
        miss[NAME[p]]++;
        if (samples.length < 5) samples.push(`${e.kind} ${e.name} (i=${e.i}) ${NAME[p]} @(${pt.x.toFixed(1)}, ${pt.z.toFixed(1)}) → ${got == null ? 'null' : `nhà khác i=${got.i}${got.obb && !contains(got.obb, pt.x, pt.z) ? ' KHÔNG chứa điểm' : ''}`}`);
      }
    }
  }
  assert.equal(probes, WITH.length * 5, `phải bấm đủ 5 điểm × ${WITH.length} nhà`);
  assert.ok(miss['tâm'] + miss['góc++'] + miss['góc-+'] + miss['góc+-'] + miss['góc--'] === 0,
    `hụt ${miss['tâm'] + miss['góc++'] + miss['góc-+'] + miss['góc+-'] + miss['góc--']}/${probes} lần bấm (tâm=${miss['tâm']} góc++=${miss['góc++']} góc-+=${miss['góc-+']} góc+-=${miss['góc+-']} góc--=${miss['góc--']}). Ví dụ: ${samples.join(' | ')}`);
});

// --- 3. CHỖ TRỐNG → NULL -------------------------------------------------------------------------
check('điểm ở chỗ trống (không trong khung nhà nào, kể cả nhà không cửa): houseAt phải trả null', () => {
  // lưới băm mọi khung nhà (18.152, gồm nhà không cửa) để tự thẩm định «chỗ trống»
  const CELLB = 8, grid = new Map();
  const bk = (x, z) => `${Math.floor(x / CELLB)},${Math.floor(z / CELLB)}`;
  const foot = HOUSES.map((h) => ({ x: h.x, z: h.z, hw: h.w / 2, hd: h.d / 2, ry: h.ry, c: Math.cos(h.ry), s: Math.sin(h.ry) }));
  for (const o of foot) {
    const R = Math.hypot(o.hw, o.hd);
    for (let i = Math.floor((o.x - R) / CELLB); i <= Math.floor((o.x + R) / CELLB); i++)
      for (let j = Math.floor((o.z - R) / CELLB); j <= Math.floor((o.z + R) / CELLB); j++) {
        const k = `${i},${j}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o);
      }
  }
  const inAnyHouse = (x, z, pad = 0.35) => {
    const ci = Math.floor(x / CELLB), cj = Math.floor(z / CELLB);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of grid.get(`${ci + a},${cj + b}`) || []) {
      const px = x - o.x, pz = z - o.z;
      if (Math.abs(px * o.c - pz * o.s) <= o.hw + pad && Math.abs(px * o.s + pz * o.c) <= o.hd + pad) return true;
    }
    return false;
  };
  // ứng viên: trước/sau cửa của nhà sampled (allHouses có door + pháp tuyến) — giữ những điểm thẩm định là TRỐNG
  const candidates = HOUSES.filter((h) => h.door && !isRemoved(h.id));
  const empties = [];
  for (let i = 0; i < candidates.length && empties.length < 200; i += 37) {
    const h = candidates[i], n = Math.hypot(h.nx || 0, h.nz || 0) || 1, nx = (h.nx || 0) / n, nz = (h.nz || 0) / n;
    for (const d of [1.8, 3.2, -1.8, 4.5]) {
      const x = h.door.x + nx * d, z = h.door.z + nz * d;
      if (Number.isFinite(x) && Number.isFinite(z) && !inAnyHouse(x, z)) { empties.push({ x, z }); break; }
    }
  }
  assert.ok(empties.length >= 100, `phải thẩm định được đủ điểm trống (thấy ${empties.length})`);
  let bad = 0;
  for (const p of empties) if (houseAt(p.x, p.z) != null) bad++;
  assert.ok(bad === 0, `${bad}/${empties.length} điểm trống bị houseAt báo là trong nhà (dương tính giả)`);
});

// --- 4. CỬA TRẠM / ENTRY KHÔNG OBB VẪN TRA ĐƯỢC QUA DOORNEAR ------------------------------------
check('cửa trạm: entry không OBB (điện / Sơn Môn) và mọi entry khác đều tra được qua doorNear tại chính cửa mình', () => {
  let resolved = 0;
  for (const e of E) {
    const got = doorNear(e.door.x, e.door.z, 1.2);
    assert.ok(got && got.i === e.i, `doorNear tại cửa «${e.name}» (i=${e.i}) trúng nhầm ${got ? `i=${got.i}` : 'null'}`);
    if (!e.obb) resolved++;
  }
  assert.equal(NOB.length, resolved, 'mọi entry không OBB phải vẫn tra được qua doorNear');
  assert.ok(NOB.length > 0, 'cần có entry không OBB để kiểm chứng đường cửa trạm');
});

console.log(fails.length ? `\n${fails.length} test TRƯỢT:` : '');
for (const f of fails) console.log('  - ' + f);
console.log(fails.length ? `\n${pass} test đạt, ${fails.length} trượt` : `\n${pass} test đạt`);
process.exit(fails.length ? 1 : 0);
