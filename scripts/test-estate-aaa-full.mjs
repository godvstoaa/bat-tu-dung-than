// ============================================================================
//  TEST TOÀN DIỆN — Biệt Phủ & Biệt Thự Trong Thành (AAA Upgrade 2026-11-23)
//  Kiểm tra:
//   1. Mở rộng diện tích 16/16 Biệt Phủ (chỉ tăng, không giảm; không chồng đường/thành/biệt thự)
//   2. 256/256 công trình (16 Biệt Phủ + 240 Biệt Thự) KHÔNG trùng bố cục & kiến trúc
//   3. 16/16 chuẩn Phong Thủy Cách Cục (Tọa Sơn, Minh Đường Tụ Thủy, Tả Thanh Long, Hữu Bạch Hổ, tiểu cảnh)
//   4. MỌI Tháp (16/16, 5–7 tầng), Chính Đường (3–5 tầng), Sương Điện (2–3 tầng) & Biệt Thự (2–3 tầng):
//      leo cầu thang bộ thật bằng moveFree LÊN & XUỐNG tới tầng cao nhất + cổng dịch chuyển mọi tầng
//   5. Phân tầng tương tác theo cao độ (nearestStation lọc đúng floorY ± floorTol)
//   6. Đủ 12 loại nội thất tương tác & thay thế (compatiblePropKinds ≥ 3, p... ≤ 64 ký tự)
//   7. Cửu Trọng Thiên (9 Tiên Phủ h=283..291) nguyên vẹn
//   8. Đồng bộ máy chủ đổi chủng loại nội thất (`slotKinds` / `est_save.k`): mã hóa, giao thức & Estate DO
// ============================================================================
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { estates, estateByH } from '../src/game/mansions.js';
import { PHU_PLAN } from '../src/game/estate-layout.js';
import { levelPoint, estateLevelAt, SLOT_TYPES } from '../src/game/estate-levels.js';
import { registerEstateFloors } from '../src/game/estate-level-physics.js';
import {
  ESTATE_PROP_KINDS, ESTATE_PROP_ACTIONS, compatiblePropKinds,
  resolveSlotKind, changeEstateSlot, estateSlotChoice, validEstateOptions,
  ESTATE_KIND_MAX_LEN, encodeEstateKinds, decodeEstateKinds, validEstateKinds,
} from '../src/game/estate-decor.js';
import { encodeLayout, STREET_H0, TIEN_H0 } from '../src/game/estate-core.js';
import { parseClient, EST_SAVE_MAX } from '../src/game/protocol.js';
import { moveFree } from '../src/game/motion.js';
import { setOpenSpots, clearOpenSpots } from '../src/game/rooms.js';
import { nearestStation, worldToTile } from '../src/game/world.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}\n    ${err.stack || err.message}`);
    process.exitCode = 1;
  }
}
async function testAsync(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}\n    ${err.stack || err.message}`);
    process.exitCode = 1;
  }
}

const ALL = estates();
const PHUS = ALL.filter((m) => m.kind === 'phu' && !m.heaven);
const VILLAS = ALL.filter((m) => m.kind === 'villa' && !m.heaven);
const HEAVENS = ALL.filter((m) => m.heaven);

console.log('=== TEST BIỆT PHỦ & BIỆT THỰ AAA ===');

// 1. Expansion & Non-Shrink + Zero Overlap
test('1. 16/16 Biệt Phủ mở rộng diện tích (9,984–16,128 m²), không giảm, 0 chồng lấn', () => {
  assert.equal(PHUS.length, 16);
  assert.equal(VILLAS.length, 240);
  const LEGACY_AREAS = {
    cungdinh: 9600, moorish: 7744, hue: 8100, tuscan: 7392,
    nhatban: 7392, kinh: 7056, palladian: 8800, chateau: 8100,
    giangnam: 7392, toigian: 7056, hanok: 7056, tudor: 7392,
    thai: 7392, nhietdoi: 7744, mughal: 7744, bali: 7056,
  };
  for (const m of PHUS) {
    const area = m.W * m.D;
    assert.ok(area >= 9984 && area <= 16128, `${m.name}: diện tích ${area} ngoài [9984..16128]`);
    const oldArea = LEGACY_AREAS[m.style];
    assert.ok(area > oldArea, `${m.name} (${m.style}): ${area} phải > cũ ${oldArea}`);
    assert.ok(m.W <= 156 && m.D <= 118, `${m.name}: ${m.W}×${m.D} vượt ô Ngoại Thành 157.3×120`);
  }
  // Check pairwise oriented-bounding-box (OBB SAT) separation between all 256 estates in world space
  function obbOverlap(a, b) {
    const corners = (m) => {
      const c = Math.cos(m.ry), s = Math.sin(m.ry), hw = m.W / 2 - 0.3, hd = m.D / 2 - 0.3;
      return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, z]) => [m.x + c * x + s * z, m.z - s * x + c * z]);
    };
    const ca = corners(a), cb = corners(b);
    const axes = [
      [Math.cos(a.ry), -Math.sin(a.ry)], [Math.sin(a.ry), Math.cos(a.ry)],
      [Math.cos(b.ry), -Math.sin(b.ry)], [Math.sin(b.ry), Math.cos(b.ry)],
    ];
    for (const [ax, az] of axes) {
      const pa = ca.map(([x, z]) => x * ax + z * az);
      const pb = cb.map(([x, z]) => x * ax + z * az);
      if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
    }
    return true;
  }
  const CITY = [...PHUS, ...VILLAS];
  for (let i = 0; i < CITY.length; i++) {
    const a = CITY[i];
    for (let j = i + 1; j < CITY.length; j++) {
      const b = CITY[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) > (a.W + a.D + b.W + b.D) / 2) continue;
      assert.ok(!obbOverlap(a, b), `Chồng lấn OBB giữa ${a.name}(h=${a.h}) và ${b.name}(h=${b.h})`);
    }
  }
});

// 2. 256/256 100% Unique Layouts & Architecture
test('2. 256/256 công trình (16 Biệt Phủ + 240 Biệt Thự) độc bản 100% (không trùng kiến trúc/bố cục)', () => {
  const sigs = new Set();
  const phuStyles = new Set();
  for (const m of PHUS) phuStyles.add(m.style);
  assert.equal(phuStyles.size, 16, '16 Biệt Phủ phải có 16 phong cách kiến trúc riêng biệt');
  for (const m of [...PHUS, ...VILLAS]) {
    const sig = m.layout.site?.signature;
    assert.ok(sig && sig.length >= 6, `Thiếu signature tại h=${m.h}`);
    assert.ok(!sigs.has(sig), `Trùng signature tại h=${m.h}: ${sig}`);
    sigs.add(sig);
  }
  assert.equal(sigs.size, 256);
});

// 3. Strict 16/16 Feng Shui Cách Cục & Grounded Tiểu Cảnh
test('3. 16/16 Biệt Phủ chuẩn Phong Thủy Cách Cục (Tọa Sơn, Minh Đường Tụ Thủy, Thanh Long +x, Bạch Hổ -x)', () => {
  for (const m of PHUS) {
    const L = m.layout;
    const main = L.buildings[0];
    assert.ok(L.site?.cachCuc && L.site.cachCuc.length > 12, `${m.name}: thiếu mô tả cách cục phong thủy`);
    assert.ok(L.mound && L.mound.z < main.z - main.d / 2, `${m.name}: Tọa Sơn phải ở sau Chính Đường (-z)`);
    assert.ok(L.water && L.water.length >= 1, `${m.name}: phải có Minh Đường Tụ Thủy`);
    const hasFrontWater = L.water.some((w) => w.z > main.z + main.d / 2 - 2);
    assert.ok(hasFrontWater, `${m.name}: bắt buộc có mặt nước Minh Đường phía trước Chính Đường (+z)`);
    assert.ok(L.towers && L.towers.length >= 1, `${m.name}: phải có tháp/lầu`);
    for (const tw of L.towers) {
      assert.ok(tw.x > 0, `${m.name}: Tháp ${tw.name} phải ở Tả Thanh Long (+x), đang x=${tw.x}`);
    }
    const guest = L.buildings.find((b) => b.id === 'guest' || b.x > 0 && !b.main);
    if (guest) assert.ok(guest.x > 0, `${m.name}: Nhà khách phải ở Tả Thanh Long (+x)`);
    for (const pv of L.pavs || []) {
      assert.ok(pv.x <= 0.5, `${m.name}: Đình ${pv.name} phải ở Hữu Bạch Hổ (-x), đang x=${pv.x}`);
    }
    assert.ok((L.accents?.urns?.length || 0) >= 2, `${m.name}: thiếu chậu/lư đá tiểu cảnh`);
    assert.ok((L.accents?.lanterns?.length || 0) >= 4, `${m.name}: thiếu đèn sân vườn tương tác`);
    // Every accent must stay strictly inside lot walls
    for (const u of L.accents.urns) {
      assert.ok(Math.abs(u.x) < m.W / 2 - 1 && Math.abs(u.z) < m.D / 2 - 1, `${m.name}: chậu ngoài tường`);
    }
    for (const lt of L.accents.lanterns) {
      assert.ok(Math.abs(lt.x) < m.W / 2 - 1 && Math.abs(lt.z) < m.D / 2 - 1, `${m.name}: đèn ngoài tường`);
    }
  }
});

// Helper: real physics walk from current p toward (tx, tz)
function walkPhys(p, tx, tz, maxSteps = 260) {
  for (let s = 0; s < maxSteps; s++) {
    const dx = tx - p.x, dz = tz - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.28) return true;
    moveFree(p, { dx: dx / dist, dz: dz / dist, mag: 1 }, 0.05, 5.6);
  }
  return Math.hypot(tx - p.x, tz - p.z) < 0.55;
}

// 4. Playable Multi-Floor Towers (16/16), Main Halls & Wings: Walkable Stairs + Portals on Every Floor
test('4. 16/16 Tháp (5–7 tầng) + Chính Đường + Sương Điện leo thang bộ thật & có cổng dịch chuyển mọi tầng', () => {
  for (const m of PHUS) {
    const levels = m.layout.levels;
    assert.ok(levels && levels.length >= 3, `${m.name}: thiếu dữ liệu đa tầng`);
    const towerLv = levels.find((lv) => lv.tower);
    assert.ok(towerLv, `${m.name}: thiếu cấp tầng cho Tháp`);
    assert.ok(towerLv.floors.length >= 5 && towerLv.floors.length <= 7, `${m.name}: tháp ${towerLv.floors.length} tầng (cần 5–7)`);

    // Check EVERY building & tower portal is inside slab
    for (const lv of levels) {
      assert.ok(lv.floors.length >= 2, `${m.name}/${lv.id}: phải ≥ 2 tầng`);
      for (const f of lv.floors) {
        assert.ok(f.portal, `${m.name}/${lv.id} tầng ${f.i}: thiếu cổng dịch chuyển`);
        assert.ok(Math.abs(f.portal.x) <= lv.b.w / 2 - 0.5 && Math.abs(f.portal.z) <= lv.b.d / 2 - 0.5, `${m.name}/${lv.id} tầng ${f.i}: cổng ngoài sàn`);
        assert.ok(Math.abs(f.portal.spawnX) <= lv.b.w / 2 - 0.45 && Math.abs(f.portal.spawnZ) <= lv.b.d / 2 - 0.45, `${m.name}/${lv.id} tầng ${f.i}: spawn ngoài sàn`);
        const minSlots = lv.tower ? 2 : 3;
        assert.ok(f.slots.length >= minSlots, `${m.name}/${lv.id} tầng ${f.i}: chỉ có ${f.slots.length} đồ nội thất`);
      }
    }

    // Real moveFree physics climb ALL flights of Main Hall, Wings & Tower UP & DOWN!
    const dispose = registerEstateFloors(m);
    try {
      for (const lv of levels) {
        const b = lv.b;
        const entryZ = lv.tower ? b.d / 2 - 0.9 : b.d / 2 - 0.55;
        const start = levelPoint(m, lv, 0, entryZ);
        // Verify we can enter from outside doorway via exterior steps (if plinth > 0.45) into ground floor
        const ext = lv.exterior?.find((e) => e.sign === 1);
        const startOut = ext?.route?.[0]
          ? levelPoint(m, lv, ext.route[0].x, ext.route[0].z)
          : levelPoint(m, lv, 0, b.d / 2 + 2.2);
        const pIn = { x: startOut.x, z: startOut.z, y3: 0.05, vy: 0, air: false };
        if (ext?.route) {
          for (const wp of ext.route) {
            const q = levelPoint(m, lv, wp.x, wp.z);
            walkPhys(pIn, q.x, q.z, 260);
          }
        }
        assert.ok(walkPhys(pIn, start.x, start.z, 260), `${m.name}/${lv.id}: không thể bước từ sân vào cửa +z`);
        assert.ok(Math.abs(pIn.y3 - lv.floors[0].y) < 0.35, `${m.name}/${lv.id}: bước vào cửa không lên đúng nền tầng 1 (y=${pIn.y3.toFixed(2)} vs ${lv.floors[0].y})`);

        // Climb UP every flight via stairs using real moveFree physics (2D BFS routes around stairwell holes & portal jambs)
        const p = pIn;
        const bfsWalk = (fromLocal, toLocalPt, fl) => {
          const step = 0.75, hw = b.w / 2 - 0.52, hd = b.d / 2 - 0.52;
          const cols = Math.max(3, Math.floor((hw * 2) / step) + 1);
          const rows = Math.max(3, Math.floor((hd * 2) / step) + 1);
          const toCell = (pt) => [
            Math.max(0, Math.min(cols - 1, Math.round((pt.x + hw) / step))),
            Math.max(0, Math.min(rows - 1, Math.round((pt.z + hd) / step))),
          ];
          const cellPt = (c, r) => ({ x: -hw + c * step, z: -hd + r * step });
          const outgoing = lv.stairs[fl?.i];
          const blockedBoxes = [
            ...(fl?.hole ? [{ x: fl.hole.x, z: fl.hole.z, w: fl.hole.w + 0.8, d: fl.hole.d + 0.8 }] : []),
            ...(outgoing?.hole ? [{ x: outgoing.hole.x, z: outgoing.hole.z, w: outgoing.hole.w + 0.8, d: outgoing.hole.d + 0.8 }] : []),
            ...(fl?.portal ? [{ x: fl.portal.x, z: fl.portal.z, w: 2.4, d: 1.1 }] : []),
          ];
          const [sc, sr] = toCell(fromLocal), [gc, gr] = toCell(toLocalPt);
          const isFree = (c, r) => {
            if ((c === sc && r === sr) || (c === gc && r === gr)) return true;
            const pt = cellPt(c, r);
            return !blockedBoxes.some((bx) => Math.abs(pt.x - bx.x) < bx.w / 2 && Math.abs(pt.z - bx.z) < bx.d / 2);
          };
          const q = [[sc, sr]], seen = new Set([`${sc},${sr}`]), prev = new Map();
          let hit = false;
          while (q.length) {
            const [c, r] = q.shift();
            if (c === gc && r === gr) { hit = true; break; }
            for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nc = c + dc, nr = r + dr, k = `${nc},${nr}`;
              if (nc < 0 || nc >= cols || nr < 0 || nr >= rows || seen.has(k) || !isFree(nc, nr)) continue;
              seen.add(k); prev.set(k, [c, r]); q.push([nc, nr]);
            }
          }
          const path = [];
          if (hit) {
            let cur = [gc, gr];
            while (cur && !(cur[0] === sc && cur[1] === sr)) {
              path.unshift(cellPt(cur[0], cur[1]));
              cur = prev.get(`${cur[0]},${cur[1]}`);
            }
          }
          path.push(toLocalPt);
          for (const wp of path) {
            const wq = levelPoint(m, lv, wp.x, wp.z);
            walkPhys(p, wq.x, wq.z, 180);
          }
        };
        for (let fi = 0; fi < lv.stairs.length; fi++) {
          const st = lv.stairs[fi];
          if (!lv.tower) {
            const fromPt = fi === 0 ? { x: 0, z: entryZ } : lv.stairs[fi - 1].route[lv.stairs[fi - 1].route.length - 1];
            bfsWalk(fromPt, st.route[0], lv.floors[fi]);
          }
          for (const wp of st.route) {
            const q = levelPoint(m, lv, wp.x, wp.z);
            walkPhys(p, q.x, q.z, 260);
          }
          const targetY = lv.floors[fi + 1].y;
          assert.ok(Math.abs(p.y3 - targetY) < 0.35, `${m.name}/${lv.id}: leo thang ${fi}→${fi + 1} thất bại (y=${p.y3.toFixed(2)} vs ${targetY.toFixed(2)})`);
        }
        // Verify estateLevelAt detects top floor
        const topF = lv.floors[lv.floors.length - 1];
        const hitTop = estateLevelAt(m.layout, b.x, b.z, p.y3);
        assert.equal(hitTop?.building.id, lv.id);
        assert.equal(hitTop?.floor.i, topF.i);

        // Climb DOWN every flight back to ground
        for (let fi = lv.stairs.length - 1; fi >= 0; fi--) {
          const st = lv.stairs[fi];
          if (fi < lv.stairs.length - 1 && !lv.tower) {
            const prev = lv.stairs[fi + 1];
            bfsWalk(prev.route[0], st.route[st.route.length - 1], lv.floors[fi + 1]);
          }
          for (const wp of [...st.route].reverse()) {
            const q = levelPoint(m, lv, wp.x, wp.z);
            walkPhys(p, q.x, q.z, 260);
          }
          const targetY = lv.floors[fi].y;
          assert.ok(Math.abs(p.y3 - targetY) < 0.35, `${m.name}/${lv.id}: xuống thang ${fi + 1}→${fi} thất bại (y=${p.y3.toFixed(2)} vs ${targetY.toFixed(2)})`);
        }
      }
    } finally {
      dispose();
    }
  }
});

// 5. Height-Aware nearestStation Isolation Across Stacked Floors
test('5. Phân tầng tương tác theo cao độ: đứng tại tầng nào chỉ bắt đúng Cổng dịch chuyển tầng đó', () => {
  const m = estateByH(0); // Chu Tước Phủ (5 tầng Chính Đường, 7 tầng Tháp)
  const lv = m.layout.levels[0];
  const spots = lv.floors.map((f) => {
    const p = levelPoint(m, lv, f.portal.x, f.portal.z);
    return {
      id: `lift:${lv.id}:${f.i}`, kind: 'est_lift', name: `Cổng ${f.name}`,
      verb: `Cổng tầng ${f.i + 1}`, x: p.x, z: p.z, r: 2.1,
      h: m.h, buildingId: lv.id, floorI: f.i, floorY: f.y, floorTol: 1.55,
    };
  });
  setOpenSpots('test:estate_floors', spots);
  try {
    for (const f of lv.floors) {
      const p = levelPoint(m, lv, f.portal.x, f.portal.z);
      const t = worldToTile(p.x, p.z);
      const hit = nearestStation(t, 1.5, f.y + 0.05);
      assert.ok(hit, `Không bắt được cổng tại tầng ${f.i + 1}`);
      assert.equal(hit.data.floorI, f.i, `Đứng tầng ${f.i} (y=${f.y}) nhưng bắt nhầm tầng ${hit.data.floorI}`);
    }
  } finally {
    clearOpenSpots('test:estate_floors');
  }
});

// 6. All 12 Furniture Kinds Interactive & Replaceable + Legacy Protocol Safe
test('6. Đủ 12 loại nội thất tương tác & thay thế được, mã hóa est_save.o hợp lệ ≤ 64 ký tự', () => {
  assert.equal(ESTATE_PROP_KINDS.length, 12);
  const seenKinds = new Set();
  for (const m of PHUS) {
    assert.ok(m.layout.flatSlots.length <= 126, `${m.name}: vượt quá 126 ô đồ`);
    for (const sl of m.layout.flatSlots) {
      seenKinds.add(sl.kind);
      assert.ok(ESTATE_PROP_ACTIONS[sl.kind], `Thiếu action meta cho ${sl.kind}`);
      assert.ok(SLOT_TYPES[sl.kind], `Thiếu SLOT_TYPES cho ${sl.kind}`);
      const choices = compatiblePropKinds(sl);
      assert.ok(choices.length >= 3, `Ô ${sl.id} (${sl.kind}) có ít hơn 3 lựa chọn thay thế`);
      const swapped = choices.find((k) => k !== sl.kind);
      assert.equal(resolveSlotKind(sl, { [sl.index]: swapped }), swapped);
    }
  }
  assert.equal(seenKinds.size, 12, `Thiếu loại đồ: chỉ thấy ${[...seenKinds].join(', ')}`);
  // Round-trip p... encoding across 88 slots
  let opts = '';
  for (let i = 0; i < 88; i++) {
    opts = changeEstateSlot(opts, i, (i % 4) + 1);
    assert.ok(validEstateOptions(opts), `opts không hợp lệ tại i=${i}`);
  }
  assert.ok(opts.length <= 64, `opts dài ${opts.length} > 64`);
  for (let i = 0; i < 88; i++) {
    assert.equal(estateSlotChoice(opts, i), (i % 4) + 1);
  }
});

// 7. 9 Heaven Estates Untouched
test('7. 9 Tiên Phủ (Cửu Trọng Thiên h=283..291) giữ nguyên toàn vẹn', () => {
  assert.equal(HEAVENS.length, 9);
  for (const m of HEAVENS) {
    assert.ok(m.h >= 283 && m.h <= 291);
    assert.ok(m.tp && m.tp.tower, `Tiên phủ ${m.name} phải giữ nguyên hệ tp`);
  }
});

// 8. End-to-End Server Persistence for slotKinds (estate-decor + protocol + worker/estate + worker/quan-room)
await testAsync('8. Lưu trữ máy chủ đổi chủng loại nội thất (`slotKinds` / `est_save.k`): mã hóa, giao thức & Estate DO', async () => {
  // 8a. encodeEstateKinds / decodeEstateKinds / validEstateKinds
  assert.equal(ESTATE_KIND_MAX_LEN, 512);
  assert.equal(validEstateKinds(''), true);
  assert.equal(encodeEstateKinds(null), '');
  assert.equal(encodeEstateKinds(undefined), '');
  assert.equal(encodeEstateKinds({}), '');
  assert.equal(encodeEstateKinds([]), '');

  const all12 = {
    11: 'bookshelf', 0: 'seat', 10: 'altar', 1: 'desk',
    9: 'teatable', 2: 'cabinet', 8: 'chime', 3: 'bed',
    7: 'planter', 4: 'lantern', 6: 'screen', 5: 'vase',
  };
  const enc12 = encodeEstateKinds(all12);
  assert.equal(enc12, 'k0a,1b,2c,3d,4e,5f,6g,7h,8i,9j,10k,11l');
  assert.equal(validEstateKinds(enc12), true);
  assert.deepEqual(decodeEstateKinds(enc12), {
    0: 'seat', 1: 'desk', 2: 'cabinet', 3: 'bed',
    4: 'lantern', 5: 'vase', 6: 'screen', 7: 'planter',
    8: 'chime', 9: 'teatable', 10: 'altar', 11: 'bookshelf',
  });

  // Ignores invalid indices, non-canonical keys, and unknown/prototype kinds
  const noisy = {
    '-1': 'seat', 126: 'desk', '1.5': 'bed', abc: 'vase', '01': 'bed',
    4: 'unknown_kind', 5: 'toString', 6: 123, 125: 'bookshelf', 2: 'altar',
  };
  assert.equal(encodeEstateKinds(noisy), 'k2k,125l');
  assert.deepEqual(decodeEstateKinds('k2k,125l'), { 2: 'altar', 125: 'bookshelf' });

  // Capping to <= 512 chars when every single slot 0..125 is overridden
  const full126 = Object.fromEntries(Array.from({ length: 126 }, (_, i) => [i, ESTATE_PROP_KINDS[i % 12]]));
  const capped = encodeEstateKinds(full126);
  assert.ok(capped.length > 0 && capped.length <= ESTATE_KIND_MAX_LEN, `capped length ${capped.length} > 512`);
  assert.equal(validEstateKinds(capped), true);
  assert.equal(decodeEstateKinds(capped)[0], 'seat');

  // Strict rejection of invalid kind strings
  const over512 = 'k' + Array.from({ length: 126 }, (_, i) => `${i}a`).join(',');
  assert.ok(over512.length > ESTATE_KIND_MAX_LEN);
  for (const bad of [
    null, undefined, 123, {}, 'k', 'p0a', 'x0a', 'k0m', 'k0z', 'k0A',
    'k0a,0b', 'k5d,1b,5e', 'k126a', 'k999a', 'k-1a', 'k01a', 'k00a',
    'k0a,', 'k,0a', 'k0a,,1b', over512,
  ]) {
    assert.equal(validEstateKinds(bad), false, `validEstateKinds(${JSON.stringify(bad)}) phải false`);
    assert.deepEqual(decodeEstateKinds(bad), {}, `decodeEstateKinds(${JSON.stringify(bad)}) phải {}`);
  }

  // Legacy validEstateOptions strictly unchanged (<= 64 chars)
  assert.equal(validEstateOptions('p' + '1'.repeat(63)), true);
  assert.equal(validEstateOptions('p' + '1'.repeat(64)), false);

  // 8b. protocol.parseClient est_save validation
  assert.ok(EST_SAVE_MAX >= 13200);
  const cityIt = encodeLayout([{ u: 1, i: 'ban_tho', x: 0, z: -3, r: 0, k: 0 }]);
  for (const h of [0, 16, STREET_H0 - 1]) {
    const parsed = parseClient(JSON.stringify({ t: 'est_save', h, it: cityIt, c: 1, o: 'p2', k: 'k0b,12l', q: 7 }));
    assert.ok(parsed, `est_save hợp lệ cho căn trong thành h=${h} phải qua`);
    assert.equal(parsed.o, 'p2');
    assert.equal(parsed.k, 'k0b,12l');
    assert.equal(parsed.q, 7);
  }
  // Legacy est_save without k still accepted
  const legacyMsg = parseClient(JSON.stringify({ t: 'est_save', h: 0, it: cityIt, c: 0, o: 'p1', q: 8 }));
  assert.ok(legacyMsg, 'est_save legacy thiếu k phải qua');
  assert.equal(legacyMsg.k, '');
  // Empty k allowed on city, street, and heaven estates
  assert.ok(parseClient(JSON.stringify({ t: 'est_save', h: 0, it: cityIt, c: 0, o: '', k: '', q: 9 })));
  assert.ok(parseClient(JSON.stringify({ t: 'est_save', h: STREET_H0, it: '', c: 0, o: '', k: '', q: 10 })));
  assert.ok(parseClient(JSON.stringify({ t: 'est_save', h: TIEN_H0, it: '', c: 0, o: '', k: '', q: 11 })));
  // Invalid k rejected on city estate
  for (const badK of ['k', 'k0z', 'k0a,0b', 'k126a', over512, 123, {}]) {
    assert.equal(parseClient(JSON.stringify({ t: 'est_save', h: 0, it: cityIt, c: 0, o: 'p1', k: badK, q: 12 })), null, `k sai (${JSON.stringify(badK)}) phải bị từ chối`);
  }
  // Non-empty k rejected on street & heaven estates (h >= 256)
  assert.equal(parseClient(JSON.stringify({ t: 'est_save', h: STREET_H0, it: '', c: 0, o: '', k: 'k0b', q: 13 })), null, 'nhà phố không được nhận est_save.k');
  assert.equal(parseClient(JSON.stringify({ t: 'est_save', h: TIEN_H0, it: '', c: 0, o: '', k: 'k0b', q: 14 })), null, 'tiên phủ không được nhận est_save.k');

  // 8c. Simulated Estate Durable Object + TownShard.estate round-trip
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === 'cloudflare:workers') return { url: 'stub:cloudflare-workers', shortCircuit: true };
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (url === 'stub:cloudflare-workers') {
        return { format: 'module', source: 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true };
      }
      return nextLoad(url, context);
    },
  });
  const { Estate } = await import('../worker/estate.js');
  const { TownShard } = await import('../worker/quan-room.js');

  const storeMap = new Map();
  const storage = {
    async get(key) { return storeMap.get(key); },
    async put(key, val) {
      if (key && typeof key === 'object') { for (const [kk, vv] of Object.entries(key)) storeMap.set(kk, vv); return; }
      storeMap.set(key, val);
    },
    async delete(key) { if (Array.isArray(key)) { for (const x of key) storeMap.delete(x); return; } storeMap.delete(key); },
    async list({ prefix = '' } = {}) {
      return new Map([...storeMap.entries()].filter(([kk]) => kk.startsWith(prefix)));
    },
  };
  const estateDO = new Estate({ storage }, {});
  assert.deepEqual(await estateDO.claim(0, 'owner_u', 'Chủ Phủ'), { ok: true });
  assert.deepEqual(await estateDO.save(0, 'other_u', cityIt, 1, 'p2', 'k0b'), { ok: false, err: 'notowner' });
  assert.deepEqual(await estateDO.save(0, 'owner_u', cityIt, 2, 'p3', 'k0b,5d,12l'), { ok: true, likes: 0 });
  const got = await estateDO.get(0);
  assert.deepEqual(got, { ok: true, it: cityIt, c: 2, o: 'p3', k: 'k0b,5d,12l', name: 'Chủ Phủ', likes: 0 });
  assert.deepEqual(decodeEstateKinds(got.k), { 0: 'desk', 5: 'bed', 12: 'bookshelf' });

  // Legacy DO storage row missing `k` defaults cleanly to ''
  storeMap.set('h:1', { u: 'legacy_u', name: 'Cũ', it: '', c: 0, o: 'p1', likes: 3, at: Date.now() });
  const gotLegacy = await estateDO.get(1);
  assert.equal(gotLegacy.ok, true);
  assert.equal(gotLegacy.o, 'p1');
  assert.equal(gotLegacy.k, '');

  // Clearing k back to '' persists cleanly; oversize k defensively sliced to 512
  await estateDO.save(0, 'owner_u', cityIt, 2, 'p3', '');
  assert.equal((await estateDO.get(0)).k, '');
  await estateDO.save(0, 'owner_u', cityIt, 2, 'p3', 'k' + '1'.repeat(600));
  assert.equal((await estateDO.get(0)).k.length, 512);

  // TownShard.estate forwards m.k into Estate DO save and returns k on est_get
  const sent = [];
  const fakeWs = { send(txt) { sent.push(JSON.parse(txt)); } };
  const shard = new TownShard({ getWebSockets: () => [] }, {
    ESTATE: { idFromName: () => 'estate', get: () => estateDO },
  });
  const saveMsg = parseClient(JSON.stringify({ t: 'est_save', h: 0, it: cityIt, c: 1, o: 'p4', k: 'k2k,7h', q: 21 }));
  await shard.estate(fakeWs, { u: 'owner_u', name: 'Chủ Phủ' }, saveMsg);
  await shard.estate(fakeWs, { u: 'visitor_u', name: 'Khách' }, { t: 'est_get', h: 0, q: 22 });
  const resSave = sent.find((m) => m.q === 21);
  const resGet = sent.find((m) => m.q === 22);
  assert.equal(resSave?.ok, true);
  assert.equal(resGet?.ok, true);
  assert.equal(resGet?.o, 'p4');
  assert.equal(resGet?.k, 'k2k,7h');
  assert.deepEqual(decodeEstateKinds(resGet.k), { 2: 'altar', 7: 'planter' });
});

console.log(`\nKết quả: ${passed}/8 bài kiểm thử toàn diện đã vượt qua!`);
