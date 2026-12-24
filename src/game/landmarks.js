// ============================================================================
//  HUYỀN GIỚI — kiến trúc ĐẠI QUY MÔ theo vùng (docs/DAI-THE-GIOI-DESIGN.md §C1, §F).
//  Quần thể = nền đá bậc cấp khổng lồ + công trình «trùm» siêu chi tiết (Meshy 4K) + điện phụ,
//  tháp, cổng. Công trình trùm chưa có → dùng mô hình thường phóng to (fallback), không lỗi.
//  Mỗi vùng chỉ nạp khi người chơi tới gần (≤ 1500 m — LOAD_R dòng ~444) — tiết kiệm bộ nhớ iPhone.
// ============================================================================
import { pailou } from './archcity/gates.js';
import * as THREE from 'three';
import { tx, registerCanvasRedraw } from './i18n.js';
import * as T from './terrain.js';
import { IOS } from './lean.js';
import { hotCrumb } from './crashlog.js';
import { placeModel, instanceModel, instanceModelLod, loadModel, hasLod, warmObject, tickLazyLods, modelAvailable, viewInstances } from './assets.js';
import { rng } from './npc.js';
import { stoneTex } from './textures.js';
import { stoneMaterial } from './ground-tex.js';
import { addPlatform, markTerraceEdges, addSolidOBB, addSolid3, addTall, carveSolidCircle, addSolidCircle } from './obstacles.js';
import { libParts, instanceLib } from './world3d.js';
import * as BQ from './batquai.js';
import { octWall, cityGates, buildDistrict } from './batquai3d.js';
import { outerWall, outerGates, cityHouses } from './cityblocks3d.js';
import { cityDress } from './citydress3d.js';
import { STAGED, afterReveal } from './loading/staged.js'; // vùng thành: phần xa dựng tiếp sau khi mở màn (đợt 2 tốc độ vào game)
import { record } from './perf.js';
import { estateSigns } from './cityident3d.js';
import * as CB from './cityblocks.js';
import * as LAYOUT from './citylayout.js';
import { HALLS, PLACES } from './world.js';
import { COURT } from './court.js';
import { addLight, glowAll } from './lights.js';
import { addFootprint } from './collide.js';
import { bigLod } from './quanghoc/lodlon.js';
import { mergeStatic } from './models.js';
import * as AK from './archkit.js';
import { riverBridges, bridgePlatforms, bridgeSolids3, deckTop, isWideBridge } from './bridges.js';
import { riverBridgeBody, bridgeLanternPiers } from './river3d.js';
import { streetHouses } from './streets.js';
export { roadPath } from './roads.js';

const H = (x, z) => T.heightAt(x, z);
const R = (g) => T.REGIONS.find((r) => r.id === g);
const RA = (g) => { const r = R(g); return [r.x, r.z]; };
const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// mô hình đầu tiên có sẵn trong danh sách (công trình trùm → mô hình thường)
// (công trình trùm: dò bằng bản .lod nhẹ, bản chi tiết do placeModel chọn theo chất lượng máy)
// chỉ tra danh sách file — trước đây tải nguyên bản .lod để «thử», rồi placeModel lại tải bản .far (tải đôi)
async function firstAvailable(ids) { for (const id of ids) if (await modelAvailable(id)) return id; return null; }
async function place(g, ids, opts) {
  const id = await firstAvailable([].concat(ids));
  const r = id ? await placeModel(g, id, opts) : null; if (r) bigLod(r.obj, id, Object.values(opts.fit || {})[0] || 0); // công trình ≥ 60 m: bậc chi tiết riêng (Quang Học)
  if (r && opts.solid !== false) addFootprint(r.obj, { keep: opts.keep || null });
  return r;
}
// cổng: chặn theo hình khối nhưng chừa lối giữa rộng 2·hw (dọc hướng ry)
const corridor = (x, z, ry, hw) => (px, pz) => Math.abs(Math.cos(ry) * (px - x) - Math.sin(ry) * (pz - z)) > hw;
// cây / nhà nhân bản: cắt lát theo mặt đất tại từng bản sao
const solidTrees = (grp) => grp && addFootprint(grp, { hi: 1.3, ground: H, fill: false });

// --- nền đá bậc cấp (procedural): khối đá lát + 3 tầng thu nhỏ + bậc thang chính diện
const stoneMats = new Map();
function stoneMat(rep) {
  const k = Math.round(rep);
  if (!stoneMats.has(k)) stoneMats.set(k, stoneMaterial({ seed: 51, rows: 6, repeat: [k, k], base: '#8d867b' }));
  return stoneMats.get(k);
}
const trimMat = new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 0.7, roughness: 0.35 });
/**
 * Nền bậc cấp tại (x, z), hướng ry. Đáy chôn xuống điểm thấp nhất của địa hình dưới nền
 * (bám sườn núi), mặt trên ở `top`. Trả độ cao mặt trên.
 */
function terrace(g, { x, z, ry = 0, w, d, levels = 3, rise = 3, stepD = 1.6 }) {
  const hs = [];
  for (let i = -1; i <= 1; i += 0.25) for (let j = -1; j <= 1; j += 0.25) {
    const px = x + Math.cos(ry) * i * w / 2 + Math.sin(ry) * j * d / 2, pz = z - Math.sin(ry) * i * w / 2 + Math.cos(ry) * j * d / 2;
    hs.push(H(px, pz));
  }
  hs.sort((p, q) => p - q);
  const lo = hs[0];
  // đặt nền theo mức 65% (không theo đỉnh cao nhất) — trên sườn núi, phần đất cao hơn sẽ «nuốt» chân nền
  const base = hs[Math.floor(hs.length * 0.65)];
  const top = base + levels * rise;
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry;
  // chân đá tự nhiên (vách núi gồ ghề) từ dưới đất lên mặt nền — thay khối hộp phẳng
  if (base - lo > 2) {
    const hgt = base - lo + 6;
    const geo = new THREE.CylinderGeometry(0.72, 0.95, 1, 11, 7);
    const r = rng(Math.round(x * 7 + z * 13));
    const pos = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      if (Math.abs(v.y) < 0.499) { const n = 0.82 + r() * 0.3; v.x *= n; v.z *= n; v.y += (r() - 0.5) * 0.08; }
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, rockMat);
    rock.scale.set(w * 0.62, hgt, d * 0.62);
    rock.position.y = base - hgt / 2 + 0.5;
    rock.castShadow = true; rock.receiveShadow = true; grp.add(rock);
  }
  const stairW = w * 0.22, stairHalfW = stairW / 2;
  const kTop = 1 - (levels - 1) * 0.12, dTop = d * kTop;
  for (let L = 0; L < levels; L++) {
    const k = 1 - L * 0.12;
    const wL = w * k, dL = d * k;
    const y0 = L === 0 ? Math.min(lo, base) - 3 : base + L * rise;
    const y1 = base + (L + 1) * rise;
    // tầng dưới cùng chỉ cao vừa phải (phần dưới đã có chân đá)
    const yb = L === 0 ? Math.max(y0, base - 8) : y0;
    const m = new THREE.Mesh(new THREE.BoxGeometry(wL, y1 - yb, dL), stoneMat(wL / 10));
    m.position.y = (yb + y1) / 2; m.castShadow = true; m.receiveShadow = true; grp.add(m);
    // gờ vàng: viền nhô quanh mép, nằm dưới mặt nền (không phủ cả mặt)
    const trim = new THREE.Mesh(new THREE.BoxGeometry(wL + 0.6, 0.5, dL + 0.6), trimMat);
    trim.position.y = y1 - 0.45; grp.add(trim);
    // nền đi được + viền vách riêng cho TỪNG tầng đúng theo kích thước thu nhỏ wL × dL — không đi trên không ở mép tầng 2–3
    addPlatform(x, z, wL, dL, ry, y1);
    markTerraceEdges(x, z, ry, wL, dL, { stairW: stairHalfW + 0.35 });
  }
  // chiếu nghỉ nối mặt tầng trên cùng (dTop/2) ra đỉnh cầu thang chính diện (d/2) để đi thẳng không bị tụt xuống tầng dưới
  if (levels > 1) {
    const deckLen = (d - dTop) / 2;
    const cz = (dTop / 2 + d / 2) / 2;
    const deckH = Math.max(1.0, top - base);
    const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(stairW, deckH, deckLen + 0.2), stoneMat(4));
    deckMesh.position.set(0, top - deckH / 2, cz); deckMesh.castShadow = true; deckMesh.receiveShadow = true; grp.add(deckMesh);
    const wp = local(x, z, ry, 0, cz);
    addPlatform(wp.x, wp.z, stairW + 0.2, deckLen + 0.5, ry, top);
    for (const sx of [-1, 1]) {
      const cwX = sx * (stairHalfW + 0.55);
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.8, deckH + 0.9, deckLen + 0.2), stoneMat(3));
      cheek.position.set(cwX, top + 0.9 - (deckH + 0.9) / 2, cz); cheek.castShadow = true; cheek.receiveShadow = true; grp.add(cheek);
      const cp = local(x, z, ry, cwX, cz);
      addSolidOBB(cp.x, cp.z, 0.4, deckLen / 2 + 0.15, ry);
      addTall(cp.x, cp.z, 0.4, deckLen / 2 + 0.15, ry, top + 0.9);
    }
  }
  // bậc thang chính diện (phía +Z cục bộ) — dừng khi chạm đất; kèm bậc nền chồng khớp (cao 0,30 m < STEP_UP 0,65) + thành bậc hai bên
  const steps = Math.ceil((top - lo + 4) / 0.9);
  let visSteps = 0;
  for (let s = 0; s < steps; s++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(stairW, 0.9, stepD), stoneMat(3));
    st.position.set(0, top - 0.45 - s * 0.9, d / 2 + stepD / 2 + s * stepD); st.castShadow = true; st.receiveShadow = true;
    const wp = local(x, z, ry, 0, st.position.z);
    if (st.position.y + 0.45 < H(wp.x, wp.z) - 0.5) break;
    grp.add(st);
    visSteps++;
  }
  if (visSteps > 0) {
    const SUB = 3, subRise = 0.9 / SUB, subD = stepD / SUB; // 0,30 m / bậc con ≤ 0,4 m < STEP_UP 0,65
    let maxZ = d / 2 + visSteps * stepD;
    for (let s = 0; s < visSteps; s++) for (let q = 0; q < SUB; q++) {
      const subTop = top - (s * SUB + q) * subRise;
      const subZ = d / 2 + (s + (q + 0.5) / SUB) * stepD;
      const wp = local(x, z, ry, 0, subZ);
      if (subTop >= H(wp.x, wp.z) - 0.35) addPlatform(wp.x, wp.z, stairW + 0.1, subD + 0.14, ry, subTop);
    }
    // nối bậc cuối xuống chạm đất tự nhiên nếu đất dốc đột ngột ngay chân thang
    for (let extra = 0; extra < 6; extra++) {
      const subTop = top - (visSteps * SUB + extra) * subRise;
      const subZ = d / 2 + (visSteps + (extra + 0.5) / SUB) * stepD;
      const wp = local(x, z, ry, 0, subZ);
      if (subTop < H(wp.x, wp.z) + 0.1) break;
      addPlatform(wp.x, wp.z, stairW + 0.1, subD + 0.14, ry, subTop);
      maxZ = Math.max(maxZ, subZ + subD / 2);
    }
    // thành bậc (cheek walls / balustrades) hai bên cầu thang
    const runLen = maxZ - d / 2;
    const nSeg = Math.max(1, Math.ceil(runLen / Math.max(stepD * 2, 2.4))), segLen = runLen / nSeg;
    for (let i = 0; i < nSeg; i++) {
      const z0 = d / 2 + i * segLen, zm = z0 + segLen / 2;
      const segTop = top - ((z0 - d / 2) / stepD) * 0.9;
      const segH = Math.max(1.2, segTop - lo + 1.5);
      for (const sx of [-1, 1]) {
        const cwX = sx * (stairHalfW + 0.55);
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.8, Math.min(segH, 6), segLen + 0.08), stoneMat(3));
        cheek.position.set(cwX, segTop + 0.9 - Math.min(segH, 6) / 2, zm); cheek.castShadow = true; cheek.receiveShadow = true; grp.add(cheek);
        const cp = local(x, z, ry, cwX, zm);
        addSolidOBB(cp.x, cp.z, 0.4, segLen / 2 + 0.08, ry);
        addTall(cp.x, cp.z, 0.4, segLen / 2 + 0.08, ry, segTop + 0.9);
      }
    }
  }
  g.add(grp);
  return top;
}
const rockMat = new THREE.MeshStandardMaterial({ map: stoneTex({ seed: 77, tiles: 2, repeat: [3, 6], base: '#6f665a' }), roughness: 0.95, flatShading: true }); rockMat.defines.QH_ROCK = ''; // thớ đá, khe nứt: quanghoc/surface.js

// Xoay toạ độ cục bộ (dx, dz) quanh tâm theo ry
const local = (cx, cz, ry, dx, dz) => ({ x: cx + Math.cos(ry) * dx + Math.sin(ry) * dz, z: cz - Math.sin(ry) * dx + Math.cos(ry) * dz });

// Quần thể cung điện: nền + chính điện + 2 điện phụ + 2 tháp + nghi môn phía trước
async function palaceComplex(g, { x, z, ry, scale = 1, w = 150 * scale, d = 120 * scale, main = ['palace_grand', 'hall_main'], tower = ['tower_nine', 'library_tower'], gate = true, stepD = 1.6 }) {
  const W = w, D = d;
  const top = terrace(g, { x, z, ry, w: W, d: D, levels: 3, rise: 3.2 * scale, stepD });
  const c = local(x, z, ry, 0, -D * 0.12);
  await place(g, main, { fit: { width: 92 * scale }, at: { x: c.x, y: top, z: c.z, ry } });
  for (const sx of [-1, 1]) {
    const s = local(x, z, ry, sx * W * 0.36, D * 0.12);
    await place(g, 'hall_main', { fit: { width: 34 * scale }, at: { x: s.x, y: top, z: s.z, ry: ry - sx * Math.PI / 2 } });
    const t = local(x, z, ry, sx * W * 0.42, -D * 0.38);
    await place(g, tower, { fit: { height: 62 * scale }, at: { x: t.x, y: top, z: t.z, ry } });
  }
  if (gate) {
    const gt = local(x, z, ry, 0, D * 0.62 + 18 * scale);
    await place(g, ['sect_gate_grand', 'gate_sect'], { fit: { width: 46 * scale }, at: { x: gt.x, y: H(gt.x, gt.z), z: gt.z, ry }, keep: corridor(gt.x, gt.z, ry, 5.5 * scale) });
  }
  return top;
}

// Va chạm theo cao độ 3D (addSolid3) cho Quận Đảo Bay «Thiên Bàn» (y = 460 m):
// CHỈ chặn dải [SKY_Y − 0,5, SKY_Y + h], tuyệt đối không đụng thành phố mặt đất (y = 0).
const skySolid = (x, z, hw, hd, ry, h) => addSolid3(x, z, hw, hd, ry, T.SKY_Y - 0.5, T.SKY_Y + h);
function skyHollowBox(x, z, hw, hd, ry, h, wallT = 2.0) {
  const ht = wallT / 2;
  for (const [lx, lz, bw, bd] of [[0, -hd + ht, hw, ht], [0, hd - ht, hw, ht], [-hw + ht, 0, ht, hd], [hw - ht, 0, ht, hd]]) {
    const p = local(x, z, ry, lx, lz);
    skySolid(p.x, p.z, bw, bd, ry, h);
  }
}
function skyBalustradeRing(cx, cz, r, ry0, mouthsDeg, segs = 48) {
  const dA = (Math.PI * 2) / segs, chord = 2 * r * Math.sin(dA / 2);
  const nearBridge = (x, z) => T.SKY_BRIDGES.some((b) => {
    const vx = b.b.x - b.a.x, vz = b.b.z - b.a.z, L = Math.hypot(vx, vz) || 1;
    const t = ((x - b.a.x) * vx + (z - b.a.z) * vz) / (L * L);
    return t >= -0.05 && t <= 1.05 && Math.hypot(x - b.a.x - vx * t, z - b.a.z - vz * t) < 5.5;
  });
  for (let i = 0; i < segs; i++) {
    const aLoc = (i + 0.5) * dA, aDeg = (aLoc * 180) / Math.PI;
    if (mouthsDeg.some((m) => Math.abs(((aDeg - m + 540) % 360) - 180) < 9.5)) continue;
    const th = aLoc + ry0, px = cx + Math.sin(th) * r, pz = cz + Math.cos(th) * r;
    if (nearBridge(px, pz)) continue;
    skySolid(px, pz, chord / 2 + 0.1, 0.35, th, 1.4);
  }
}
function skyBridgeRails(b) {
  const vx = b.b.x - b.a.x, vz = b.b.z - b.a.z, L = Math.hypot(vx, vz);
  if (L <= 4) return;
  const ry = Math.atan2(-b.uz, b.ux); // local +X dọc cầu (ux, uz), local +Z ngang cầu (−uz, ux)
  const off = T.SKY_BRIDGE_W / 2 - 0.15, span = L - 4, seg = 16, n = Math.max(1, Math.ceil(span / seg)), ds = span / n;
  for (let i = 0; i < n; i++) {
    const d = 2 + (i + 0.5) * ds, mx = b.a.x + b.ux * d, mz = b.a.z + b.uz * d;
    for (const sd of [-1, 1]) skySolid(mx - b.uz * sd * off, mz + b.ux * sd * off, ds / 2 + 0.05, 0.2, ry, 1.35);
  }
}

// --- Huyền Thành = BÁT QUÁI THÀNH (batquai.js / batquai3d.js): tường bát giác + 8 cổng Bát Môn,
// Trung Cung là Sơn Môn, 8 khu theo Hậu Thiên Bát Quái. Vành tường tròn + dãy phố cũ đã thay.
const SPOTS = [
  { at: [0, 0], place: async (g) => {
    octWall(g);
    await cityGates(g);
    await streetRow(g); // dãy nhà phố AAA — instancing + LOD + footprint đặc theo bbox mới (khoét cửa 1,6 m)
    // Hậu Sơn: quần thể điện tựa núi sau Sơn Môn (cổng là Hậu Môn của Sơn Môn), bậc ngắn — d=66 tại z=-113 để mép Bắc (-146) chừa sân 5 m trước Hưu Môn (-151)
    await palaceComplex(g, { x: 0, z: -113, ry: 0, scale: 0.6, d: 66, main: ['cliff_palace', 'palace_grand'], gate: false, stepD: 0.9 });
    await instanceModel(g, 'rock_island', [[150, 170, -120], [-170, 230, 60], [80, 270, 200], [-90, 210, -210]].map(([x, y, z], i) => ({ x, y, z, ry: i * 1.3, s: 60 + i * 14 })), { fitKey: 'max' });
  } },
  { at: RA('tubinh'), place: async (g) => {
    const p = R('tubinh'); const ry = faceTo(p.x, p.z, 0, 0);
    const top = terrace(g, { x: p.x, z: p.z, ry, w: 190, d: 160, levels: 3, rise: 5 });
    await place(g, ['cliff_palace', 'palace_grand', 'hall_main'], { fit: { width: 170 }, at: { x: p.x, y: top, z: p.z, ry } });
    for (const sx of [-1, 1]) { const t = local(p.x, p.z, ry, sx * 88, 40); await place(g, ['tower_nine', 'library_tower'], { fit: { height: 80 }, at: { x: t.x, y: top, z: t.z, ry } }); }
    solidTrees(await instanceModel(g, 'tree_pine', pinesNear(p.x, p.z, 300, 40, 11)));
    await scatterBoulders(g, p, 22, 311); // tảng granit sườn núi (§4.4)
  } },
  { at: RA('manh'), place: async (g) => { const p = R('manh'); await palaceComplex(g, { x: p.x, z: p.z, ry: faceTo(p.x, p.z, 0, 0), scale: 0.75 }); await place(g, 'cauldron', { fit: { height: 22 }, at: { x: p.x + 70, y: H(p.x + 70, p.z + 60), z: p.z + 60, ry: 0 } }); solidTrees(await instanceModel(g, 'tree_pine', pinesNear(p.x, p.z, 320, 30, 12))); await scatterBoulders(g, p, 12, 313, 150, 420); } },
  { at: RA('trichthien'), place: async (g) => {
    const p = R('trichthien'); const ry = faceTo(p.x, p.z, 0, 0);
    const top = terrace(g, { x: p.x, z: p.z, ry, w: 120, d: 120, levels: 3, rise: 4 });
    await place(g, 'observatory', { fit: { width: 90 }, at: { x: p.x, y: top, z: p.z, ry } });
    const t = local(p.x, p.z, ry, 0, -70); await place(g, ['tower_nine', 'library_tower'], { fit: { height: 110 }, at: { x: t.x, y: H(t.x, t.z), z: t.z, ry } });
    solidTrees(await instanceModel(g, 'tree_pine', pinesNear(p.x, p.z, 260, 30, 13)));
    await scatterBoulders(g, p, 18, 317);
  } },
  { at: RA('cungthong'), place: async (g) => {
    const p = R('cungthong');
    // chừa bờ Tây Bắc [-1, -1] cho Bến Cùng Thông Hồ (boats.js:132); đặt đình trà thứ 3 ở bãi cỏ bờ Đông Nam [0.26, 0.97]
    for (const [dx, dz] of [[0.26, 0.97], [-1, 0.2], [0.2, -1]]) { const s = shore(p.x, p.z, dx, dz); await place(g, 'tea_pavilion', { fit: { width: 34 }, at: { x: s.x, y: H(s.x, s.z), z: s.z, ry: faceTo(s.x, s.z, p.x, p.z) } }); }
    await lotusShoals(g, p, 170, 77); // sen + bèo lib_lotus3d mặt hồ (§1.7) — không đặc
    // (thuyền đứng yên trên hồ → thuyền NPC thật: boats3d.js)
  } },
  { at: RA('thulau'), place: async (g) => {
    const p = R('thulau'); const ry = faceTo(p.x, p.z, 0, 0);
    const top = terrace(g, { x: p.x, z: p.z, ry, w: 110, d: 110, levels: 3, rise: 3.5 });
    await place(g, ['tower_nine', 'library_tower'], { fit: { height: 112 }, at: { x: p.x, y: top, z: p.z, ry } });
    for (const sx of [-1, 1]) { const s = local(p.x, p.z, ry, sx * 42, 30); await place(g, 'library_tower', { fit: { height: 48 }, at: { x: s.x, y: top, z: s.z, ry } }); }
  } },
  { at: RA('phongthuy'), place: async (g) => { const p = R('phongthuy'); await palaceComplex(g, { x: p.x, z: p.z - 40, ry: faceTo(p.x, p.z, 0, 0), scale: 0.6 }); await place(g, 'luopan_stand', { fit: { height: 18 }, at: { x: p.x, y: H(p.x, p.z + 50), z: p.z + 50, ry: faceTo(p.x, p.z + 50, 0, 0) } }); } },
  { at: RA('lichduong'), place: async (g) => { const p = R('lichduong'); await palaceComplex(g, { x: p.x, z: p.z - 40, ry: faceTo(p.x, p.z, 0, 0), scale: 0.6 }); } },
  { at: [T.SKY_ISLAND.x, T.SKY_ISLAND.z], noMerge: true, place: async (g) => {
    // QUẬN ĐẢO BAY «THIÊN BÀN» — đảo CHỦ (docs/GAME-TROI-THIET-KE.md §1.1): nền đi được đã đăng ký sẵn
    // (terrain.registerSkyDistrict — bát giác + cầu). Mọi công trình trên trời dùng solid:false (không addFootprint 2D)
    // và đăng ký va chạm 3D theo cao độ skySolid/addSolid3 trong dải [SKY_Y − 0,5, SKY_Y + h] nên KHÔNG chặn mặt đất y = 0.
    // dao_vua Ø264 gốc (đo GLB: rộng 264, đáy −63,5, sân local y0) — s×2 = Ø520 hero đặt riêng bằng placeLod.
    // đảo chủ: bản lib_dao_vua_chu có thêm 2 miệng lan can thẳng cầu chéo B1 (Quan Tinh) / B2 (Thư Đảo) — gen_dao_vua.py --mouths 27.47,150.75
    await place(g, ['lib_dao_vua_chu', 'lib_dao_vua'], { solid: false, fit: { width: 520 }, at: { x: 0, y: T.SKY_Y - 63.52 * (520 / 264), z: 0, ry: 0 } });
    skyBalustradeRing(0, 0, 47.8 * (520 / 264), 0, [0, 118.5, 180, 241.5], 64); // lan can sân trung tâm đảo chủ (4 miệng cầu mở)
    await place(g, ['sky_palace', 'rock_island'], { solid: false, fit: { width: 240 }, at: { x: 0, y: T.SKY_Y, z: 0, ry: 0 } }); // giữ nguyên làm tâm đảo (đáy 460)
    skyHollowBox(20, -13, 66, 94, 0, 40, 2.5); skySolid(0, 0, 12, 12, 0, 40); // chân đá + thân cung sky_palace (nhẹ s3, kín bốn mặt + lõi)
    await place(g, ['lib_nam_mon', 'sect_gate_grand', 'gate_sect'], { solid: false, fit: { width: 26 }, at: { x: 0, y: T.SKY_Y, z: 225, ry: 0 } }); // Nam Môn quận mép nam
    for (const sx of [-1, 1]) skySolid(sx * 8.3, 225, 4.7, 4.0, 0, 12.1); // hai trụ lớn Nam Môn, chừa vòm giữa rộng 7,2 m (|x| < 3,6)
    { const ryD = faceTo(-170, -40, 0, 0);
      await place(g, ['lib_dien_dai', 'hall_main'], { solid: false, fit: { width: 40 }, at: { x: -170, y: T.SKY_Y, z: -40, ry: ryD } });
      skyHollowBox(-170, -40, 19.5, 11.8, ryD, 16.8, 2.0); skySolid(-170, -40, 8, 5, ryD, 16.8); }
    // §4(5) (vá 2026-11-14): tiểu quán/nhà đảo dưới đây kẹp theo CAO 8,2 m (⇒ 17,6×13,1×8,2)
    for (const [qx, qz] of [[155, -135], [170, 75]]) {
      const ryQ = faceTo(qx, qz, 0, 0);
      await place(g, ['lib_tieu_quan', 'lib_mtn_house', 'tea_pavilion'], { solid: false, fit: { height: 8.2 }, at: { x: qx, y: T.SKY_Y, z: qz, ry: ryQ } });
      skySolid(qx, qz, 8.4, 5.8, ryQ, 8.2);
    }
    { const ryN = faceTo(-150, -25, -170, -40);
      await place(g, ['lib_noi_that', 'scholar_desk'], { solid: false, fit: { width: 22 }, at: { x: -150, y: T.SKY_Y, z: -25, ry: ryN } }); // bộ đạo cụ trước Đại Sảnh
      skySolid(-150, -25, 10.5, 1.1, ryN, 2.8); }
    // 8 đĩa đảo còn lại: MỘT nhóm nhân bản (Ø 264/183 — rộng hơn mảng bát giác R 130/90 nên không đi trên không ngoài đĩa)
    const discRy = (s, i) => { for (const b of T.SKY_BRIDGES) for (const e of [b.a, b.b]) if (Math.hypot(e.x - s.x, e.z - s.z) < s.r) return Math.atan2(e.x - s.x, e.z - s.z); return (i * 2.4) % (Math.PI * 2); };
    const discs = T.SKY_DISTRICT.slice(1).map((s, i) => ({ x: s.x, y: T.SKY_Y - 63.52 * ((s.r > 100 ? 264 : 183) / 264), z: s.z, ry: discRy(s, i), s: s.r > 100 ? 264 : 183 }));
    for (const d of discs) skyBalustradeRing(d.x, d.z, 47.8 * (d.s / 264), d.ry, [0, 180], 40); // lan can sân 8 đảo ngoài (2 miệng ±Z mở theo cầu)
    const discId = await firstAvailable(['lib_dao_vua']);
    if (discId) await instanceModel(g, discId, discs, { fitKey: 'width' });
    else await instanceModel(g, 'rock_island', discs.map((d) => ({ ...d, y: T.SKY_Y - 30, s: d.s * 1.1 })), { fitKey: 'max' }); // pack chưa xong: đảo đá sẵn có thay tạm (đáy chìm dưới nền, đỉnh nhô qua mặt sân)
    // 4 cầu vân: mỗi cấu kiện lib_cau_van 40 m + lan can 3D hai bên cầu (chừa 2 m hai đầu vào cầu)
    const segs = [];
    for (const b of T.SKY_BRIDGES) { skyBridgeRails(b); for (const q of b.segs) segs.push({ x: q.x, y: T.SKY_Y - 3.22, z: q.z, ry: Math.atan2(-b.uz, b.ux), s: 46.45 }); }
    if (await firstAvailable(['lib_cau_van'])) await instanceModel(g, 'lib_cau_van', segs, { fitKey: 'width' });
    else { // pack chưa có cầu vân: ván mây giản lược thay hình (nền đi được đã có từ terrain — chỉ thiếu visual)
      const van = new THREE.MeshStandardMaterial({ color: '#a98c60', roughness: 0.82 });
      const geo = new THREE.BoxGeometry(40, 0.24, 5);
      for (const s of segs) { const m = new THREE.Mesh(geo, van); m.position.set(s.x, T.SKY_Y - 0.12, s.z); m.rotation.y = s.ry; m.castShadow = m.receiveShadow = true; g.add(m); } // tâm −0,12 ⇒ mặt ván trên = 460 Flush nền
    }
    // (đèn neo sáng đầu cầu + đèn mỗi đảo ngoài: render3d.js đã đặt — không lặp lại ở đây)
    const board = nameBoard(T.SKY_DISTRICT[0].name, 0); board.position.set(0, T.SKY_Y, 250); g.add(board); // biển tên đảo chủ trước Nam Môn
    skySolid(0, 250, 0.35, 0.35, 0, 2.6);
  } },
];

// Địa danh 3 đảo chính (world.js › PLACES — mảng mở rộng tại đây vì world.js ngoài phạm vi file được phép):
// đi kèm biển tên 3D đặt trong SPOT đảo; world.y = 460 cho nơi đọc nhãn theo cao độ (GAME-TROI §5.4 :1011).
for (const s of [T.SKY_DISTRICT[0], T.SKY_DISTRICT[1], T.SKY_DISTRICT[2]]) PLACES.push({ id: s.id, name: s.name, world: { x: s.x, z: s.z, y: s.y } });

// SPOT villa cho 8 đảo ngoài (nền + đĩa đảo đã ở SPOT đảo chủ / terrain) — mọi thứ y 460, va chạm 3D theo cao độ skySolid
for (const s of T.SKY_DISTRICT.slice(1)) {
  SPOTS.push({ at: [s.x, s.z], noMerge: true, place: async (g) => {
    const toC = faceTo(s.x, s.z, 0, 0); // quay về đảo chủ
    const at = (x, z, ry) => ({ x, y: T.SKY_Y, z, ry });
    if (s.id === 'quanthinh') { // lầu các quan tinh
      await place(g, ['lib_lau_cac', 'tower_nine', 'library_tower'], { solid: false, fit: { width: 17 }, at: at(s.x, s.z, toC) });
      skySolid(s.x, s.z, 8.3, 8.3, toC, 27);
    } else if (s.id === 'thudao') { // thư các s×0.8 (cửa villa_thuca cách 11,6 m — thông thoáng)
      await place(g, ['lib_lau_cac', 'library_tower'], { solid: false, fit: { width: 13.6 }, at: at(s.x, s.z, toC) });
      skySolid(s.x, s.z, 6.6, 6.6, toC, 21.6);
    } else if (s.id === 'laungoc') { // 2 lầu song sinh
      await place(g, ['lib_lau_cac', 'tower_nine'], { solid: false, fit: { width: 17 }, at: at(s.x - 22, s.z - 2, Math.PI / 2) });
      await place(g, ['lib_lau_cac', 'tower_nine'], { solid: false, fit: { width: 17 }, at: at(s.x + 22, s.z + 2, -Math.PI / 2) });
      skySolid(s.x - 22, s.z - 2, 8.3, 8.3, Math.PI / 2, 27);
      skySolid(s.x + 22, s.z + 2, 8.3, 8.3, -Math.PI / 2, 27);
    } else if (s.id === 'thiendan') { // đài tế tròn (bậc chính diện Bắc — cửa villa_thiendan ở 26 m, ngoài hd 21,8)
      await place(g, ['lib_thien_dan', 'hall_main'], { solid: false, fit: { width: 44 }, at: at(s.x, s.z, toC) });
      skyHollowBox(s.x, s.z, 21.5, 21.8, toC, 12.1, 2.0); skySolid(s.x, s.z, 10, 10, toC, 12.1);
    } else if (s.id === 'thienquan') { // 3 thảo lư (cửa villa_tieuquan cách k=2 7,8 m > hd 5,8)
      for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 - Math.PI / 2, px = s.x + Math.cos(a) * 32, pz = s.z + Math.sin(a) * 32, ryQ = faceTo(px, pz, s.x, s.z);
        await place(g, ['lib_tieu_quan', 'lib_mtn_house'], { solid: false, fit: { height: 8.2 }, at: at(px, pz, ryQ) });
        skySolid(px, pz, 8.4, 5.8, ryQ, 8.2); }
    } else if (s.id === 'ansi') { // hermit: 1 thảo lư + núi đá trang trí cao
      await place(g, ['lib_tieu_quan', 'lib_mtn_house'], { solid: false, fit: { height: 8.2 }, at: at(s.x, s.z - 30, toC) });
      skySolid(s.x, s.z - 30, 8.4, 5.8, toC, 8.2);
      const rocks = [{ x: s.x - 34, y: T.SKY_Y - 8, z: s.z + 20, ry: 0.6, s: 46 }, { x: s.x + 30, y: T.SKY_Y - 12, z: s.z + 28, ry: 2.9, s: 58 }];
      await instanceModel(g, 'rock_island', rocks, { fitKey: 'max' });
      for (const rk of rocks) skySolid(rk.x, rk.z, rk.s * 0.34, rk.s * 0.32, rk.ry, rk.s * 0.8);
    } else if (s.id === 'duocvien') { // vườn dược + tiểu quán
      await place(g, ['lib_tieu_quan', 'lib_mtn_house'], { solid: false, fit: { height: 8.2 }, at: at(s.x - 28, s.z, Math.PI / 2) });
      skySolid(s.x - 28, s.z, 8.4, 5.8, Math.PI / 2, 8.2);
    } else if (s.id === 'vancanh') { // đình tròn nhỏ (model gần đúng: đình trà thư viện)
      await place(g, ['tea_pavilion'], { solid: false, fit: { width: 18 }, at: at(s.x, s.z, toC) });
      skySolid(s.x, s.z, 8.0, 7.6, toC, 10.9);
    }
    // (đèn giữa đảo ngoài: render3d.js đã đặt theo §5.10 — không lặp)
    // biển tên 2 đảo cầu vân (quanthinh, thudao) ngay miệng cầu, mặt quay về người tới — đảo chủ đặt ở SPOT trên
    if (s.id === 'quanthinh' || s.id === 'thudao') {
      const d = Math.hypot(s.x, s.z), ux = -s.x / d, uz = -s.z / d;
      const bx = s.x + ux * (s.r * 0.82), bz = s.z + uz * (s.r * 0.82), bry = Math.atan2(ux, uz);
      const board = nameBoard(s.name, bry); board.position.set(bx, T.SKY_Y, bz); g.add(board);
      skySolid(bx, bz, 0.35, 0.35, bry, 2.6);
    }
  } });
}

function shore(cx, cz, dx, dz) {
  const n = Math.hypot(dx, dz);
  for (let d = 0; d < 400; d += 2) { const x = cx + (dx / n) * d, z = cz + (dz / n) * d; if (H(x, z) > T.WATER + 0.8) return { x, z }; }
  return { x: cx, z: cz };
}
function pinesNear(cx, cz, rad, n, seed) {
  const r = rng(seed); const out = [];
  for (let i = 0; i < n * 6 && out.length < n; i++) {
    const a = r() * Math.PI * 2, d = rad * (0.45 + 0.55 * Math.sqrt(r()));
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, y = H(x, z);
    if (y < T.WATER + 2 || T.slopeAt(x, z) > 0.8) continue;
    out.push({ x, y: y - 0.4, z, ry: r() * 6.28, s: 16 + r() * 12 });
  }
  return out;
}

// TẢNG ĐÁ granit lib_rock_boulder (docs/GAME-SIEU-THUC-THIET-KE.md §4.4): sườn núi tông môn
// (dốc 0,4–0,95, h > 120) — 2 biến thể rock_boulder_a/b nằm CHỒNG gốc trong 1 GLB nên tách mesh
// con rải riêng (libParts filter). Mỗi tảng đặc vòng tròn (addSolidCircle) — đi vòng được.
async function scatterBoulders(g, p, n, seed, rMin = 130, rMax = 480) {
  const r = rng(seed);
  const va = [], vb = [];
  for (let i = 0; i < n * 10 && va.length + vb.length < n; i++) {
    const a = r() * Math.PI * 2, d = rMin + (rMax - rMin) * Math.sqrt(r());
    const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, h = H(x, z), sl = T.slopeAt(x, z);
    if (h < 120 || h < T.WATER + 2 || sl < 0.4 || sl > 0.95) continue;
    (r() < 0.5 ? va : vb).push({ x, y: h - 0.3, z, ry: r() * 6.28, s: 1.4 + r() * 1.8 }); // Ø 1,4–3,2 m
  }
  let k = 0;
  for (const [name, list] of [['rock_boulder_a', va], ['rock_boulder_b', vb]]) {
    if (!list.length) continue;
    const parts = await libParts('lib_lib_rock_boulder', '', new RegExp(`^${name}$`));
    if (!parts) continue;
    instanceLib(g, parts, list, { ref: 'refMax' }); // s = Ø tảng (1,4–3,2 m)
    for (const it of list) addSolidCircle(it.x, it.z, it.s * 0.3); // thân đá đặc
    k += list.length;
  }
  return k;
}

// SEN + BÈO lib_lotus3d trên mặt hồ Cùng Thông (§1.7, §4.4): gốc asset y = 0 là MẶT NƯỚC nên đặt
// y = WATER; rải dày về vành (nơi thuyền / khách ghé bờ), tránh tâm sâu. KHÔNG đặc — thuyền / người
// lội xuyên qua đám bèo (chỉ visual; cá / gợn nước vẫn do lotus.js / water3d.js lo).
async function lotusShoals(g, lk, n, seed) {
  const r = rng(seed);
  const items = [];
  for (let i = 0; i < n * 14 && items.length < n; i++) {
    const a = r() * Math.PI * 2;
    // 70 % vành NGOÀI sát bến (khách / thuyền ghé bờ nhìn thấy ngay), 30 % thưa lòng hồ
    const d = (r() < 0.7 ? 0.78 + 0.19 * r() : Math.sqrt(r()) * 0.6) * (lk.r - 12);
    const x = lk.x + Math.cos(a) * d, z = lk.z + Math.sin(a) * d;
    if (H(x, z) > T.WATER - 0.4) continue; // trong lòng hồ (đáy hồ < mực nước)
    items.push({ x, y: T.WATER + 0.08, z, ry: r() * 6.28, s: 0.9 + r() * 0.8 });
  }
  if (!items.length) return 0;
  const parts = await libParts('lib_lib_lotus3d', '', null);
  if (!parts) return 0;
  instanceLib(g, parts, items, { shadow: false }); // nhận bóng (§5.2), không đổ
  return items.length;
}

// --- DÃY NHÀ PHỐ AAA (docs/GAME-AAA-MODEL-THANH-PHO.md §1 proportionTable + §2.1–2.3) ---
// Dữ liệu dãy phố (biến thể + vị trí + doorX) sống ở src/game/streets.js — nguồn DUY NHẤT,
// vì _neo_tmp/check-streethouses.mjs phải suy cùng streetHouses() mới kiểm đúng biến thể runtime
// (bài học 2026-11-14: check hardcode lệch 10/11 vị trí, «OK: 11 nhà» chứng nhận nhầm bố cục).
// Nhà AAA RỘNG HƠN nhà phố cũ nên footprint CẬP NHẬT theo bbox MỚI: mỗi biến thể một nhóm
// instanceModelLod (gần = bản gốc, xa = .lod — GIỮ instancing/LOD), khung đặc OBB cùng công thức
// nhà phố generator + khoét lối cửa 1,6 m (GDD BLD-thanh-23).
/** dựng dãy nhà AAA: mỗi biến thể một nhóm nhân bản LOD; va chạm = OBB đặc theo khung bbox MỚI
 *  (cùng công thức nhà phố generator — cityblocks3d.js:354: hw−0,04/hd−0,25) + khoét lối cửa 1,6 m
 *  (carveSolidCircle) tại TÂM CỬA THẬT của từng biến thể (spec[4], streets.js): nhóm A cửa giữa
 *  x=0 đúng như cũ; nhóm B hai cửa ±1,72 khoét tâm 0 vẫn đè mép (chấp nhận); nhóm C cửa đơn gian
 *  trái x=−1,8 — khoét tại 0 để lại 0,3 m tường đặc cạnh cửa thật (người chơi chui QUA TƯỜNG
 *  cạnh cửa). Không cắt-lat addFootprint trên nhóm instanced: im.count đang chuyển gần/xạ
 *  lúc màn nạp khiến máy cắt bỏ nhà (đo 2026-11-14: 7/11 nhà mất ô đặc; re-add sau nạp mới đủ). */
async function streetRow(g) {
  const hs = streetHouses();
  const groups = new Map();
  for (const h of hs) {
    if (!groups.has(h.spec[0])) groups.set(h.spec[0], { spec: h.spec, items: [] });
    groups.get(h.spec[0]).items.push({ x: h.x, y: H(h.x, h.z), z: h.z, ry: h.ry, s: h.spec[1] });
  }
  for (const [, { spec, items }] of groups) {
    const row = await instanceModelLod(g, spec[0], items, { fitKey: 'width', near: 45, nearSuffix: CB.HOUSE_SPECS[spec[0]]?.near }); // a1/a2: gần dùng .lod (13k) thay bản gốc 80k
    if (!row) continue; // thiếu file → bỏ nhóm (game vẫn chạy model khác)
    for (const it of items) {
      addSolidOBB(it.x, it.z, spec[1] / 2 - 0.04, spec[2] / 2 - 0.25, it.ry); // thân nhà đặc theo khung mới
      addTall(it.x, it.z, spec[1] / 2, spec[2] / 2, it.ry, it.y + spec[3]);   // đỉnh mái (leo trèo)
      const dx = Math.sin(it.ry), dz = Math.cos(it.ry);                        // hướng mặt tiền (+Z local) → world
      const ox = Math.cos(it.ry), oz = -Math.sin(it.ry);                       // trục X local → world (obstacles.js:38)
      const doorX = spec[4] || 0;                                              // tâm cửa chính của biến thể (streets.js)
      carveSolidCircle(it.x + dx * (spec[2] / 2 - 0.7) + ox * doorX, it.z + dz * (spec[2] / 2 - 0.7) + oz * doorX, 0.8);
    }
    LOD_UPDATERS.push(row.update);
  }
}

// Sơn môn lớn trên đường vào 4 tông môn
for (const id of ['tubinh', 'manh', 'trichthien', 'cungthong']) {
  const p = R(id); const n = Math.hypot(p.x, p.z);
  const x = p.x - (p.x / n) * p.r * 1.05, z = p.z - (p.z / n) * p.r * 1.05;
  SPOTS.push({ at: [x, z], place: async (g) => { await place(g, ['sect_gate_grand', 'gate_sect'], { fit: { width: 30 }, at: { x, y: H(x, z), z, ry: faceTo(x, z, 0, 0) }, keep: corridor(x, z, faceTo(x, z, 0, 0), 8) }); } }); // §4(5): fallback cổng 70 → 30 (bản chính là gate_sect 14 ở sect.js)
}
// Nam Môn Đại Kiều: cầu đá nhiều nhịp qua sông Huyền Hà thẳng Nam cửa Cảnh Môn (bridges.riverBridges) — mặt cầu đi
// được theo dốc, nhịp giữa 40 m, tĩnh không ~30 m; đình nghỉ giữa cầu, cột đèn đá, hai lầu cầu ở hai đầu
for (const b of riverBridges()) SPOTS.push({ at: [b.x, b.z], place: async (g) => {
  const k = AK.kit();
  const along = (t) => ({ x: b.x + b.ax * t, z: b.z + b.az * t });
  g.add(riverBridgeBody(b, { stone: k.pave, coping: k.stone }, (t) => { const p = along(t); return H(p.x, p.z); }));
  for (const p of bridgePlatforms(b)) addPlatform(p.x, p.z, p.w, p.d, p.ry, p.top, p.top - b.thick);
  for (const o of bridgeSolids3(b)) addSolid3(o.x, o.z, o.hw, o.hd, o.ry, o.y0, o.y1);
  const ry = Math.atan2(b.ax, b.az);
  { // cụm sỏi bờ lib_rock_pebble (§4.4 «chân cầu: mỗi đầu cầu 4 cụm») — nửa chìm, không đặc
    const pr = rng(91 + Math.round(b.x)), items = [];
    for (const sg of [-1, 1]) for (let k = 0; k < 4; k++) {
      const c = along(sg * (b.L - 3 + pr() * 8));
      const x = c.x + (pr() - 0.5) * 15, z = c.z + (pr() - 0.5) * 15, h0 = H(x, z);
      if (h0 > T.WATER + 1.2 || h0 < T.WATER - 0.5) continue;
      items.push({ x, y: (h0 < T.WATER ? T.WATER : h0) - 0.05, z, ry: pr() * 6.28, s: 0.7 + pr() * 0.6 });
    }
    if (items.length) { const parts = await libParts('lib_lib_rock_pebble', '', null); if (parts) instanceLib(g, parts, items, { ref: 'refMax', shadow: false }); }
  }
  if (isWideBridge(b)) {
    { const c = along(0), y = deckTop(b, 0); const { base, shell } = AK.hall({ w: 9, d: 10, h: 4.2, plinth: 0.25, open: true, storeys: 1, roof: 'green' }); for (const o of [base, shell]) { o.position.set(c.x, y, c.z); o.rotation.y = ry; g.add(o); } }
    for (const sg of [-1, 1]) { const t = sg * (b.L - 6), c = along(t), y = deckTop(b, t); const { base, shell } = AK.gateHouse({ w: b.W + 2, d: 6, h: 5, plinth: 0.2, roof: 'grey', main: true }); for (const o of [base, shell]) { o.position.set(c.x, y, c.z); o.rotation.y = ry; g.add(o); } }
  }
  // Cột đèn đá chạm khắc + lồng đèn lụa phát sáng (addGlow) tại đúng mọi vị trí addLight dọc lan can cầu — 0 đèn trôi lơ lửng
  const lanternSpots = [];
  const lanOff = b.W / 2 - 0.22;
  const rySpan = Math.atan2(-b.az, b.ax);
  for (let t = -b.L + 14; t < b.L - 12; t += 18) for (const sn of [-1, 1]) {
    if (isWideBridge(b) && Math.abs(t) < 8) continue;
    const c = along(t), x = c.x - sn * lanOff * b.az, z = c.z + sn * lanOff * b.ax, y = deckTop(b, t);
    lanternSpots.push({ x, y, z, ry: rySpan });
    addLight(x, y + 2.15, z, { color: '#ffb35c', power: 0.9 });
  }
  const lanGrp = bridgeLanternPiers(b, lanternSpots);
  if (lanGrp) g.add(lanGrp);
} });

// Bàn sảnh nghề (world.js › HALLS): án thư quay về phía thành, đình gỗ che phía sau, bonsai bên cạnh,
// trạm xe kiệu + ngựa (đi nhanh) — model thư viện CC0 (assets-meshy/library, đóng gói lib_*)
for (const h of HALLS) {
  const { x, z } = h.world;
  const ry = faceTo(x, z, 0, 0);
  const at = (dx, dz) => { const p = local(x, z, ry, dx, dz); return { x: p.x, y: H(p.x, p.z), z: p.z, ry }; };
  SPOTS.push({ at: [x, z], place: async (g) => {
    addFootprint((await placeModel(g, 'scholar_desk', { fit: { width: 3.2 }, at: at(0, -1.5) }))?.obj);
    await place(g, 'lib_wood_pavilion', { fit: { width: 7 }, at: at(0, -3.4) });
    await place(g, 'lib_bonsai', { fit: { height: 2.4 }, at: at(3.6, -1.2) });
    if (h.id === 'thuvien') for (const sx of [-1, 1]) await place(g, 'lib_bookshelf', { fit: { height: 3.2 }, at: at(sx * 4.5, -3.5) });
    if (h.region !== 'thanh') {
      await place(g, 'lib_cart', { fit: { width: 4.2 }, at: { ...at(-9, 6), ry: ry + Math.PI / 2 } });
      await place(g, 'lib_horse', { fit: { height: 2.2 }, at: { ...at(-9, 10.5), ry: ry + Math.PI / 2 } });
    }
    await lanternPosts(g, [at(-2.6, 2.6), at(2.6, 2.6)]);
  } });
}

// Cột đèn lồng: cột gỗ thủ công + đèn lồng thư viện (bản lod nhẹ, nhân bản tức thời)
const postMat = new THREE.MeshStandardMaterial({ color: '#4a2c20', roughness: 0.8 });
const postGeo = new THREE.CylinderGeometry(0.09, 0.12, 3.4, 8); postGeo.translate(0, 1.7, 0);
const armGeo = new THREE.BoxGeometry(0.9, 0.08, 0.08); armGeo.translate(0.4, 3.3, 0);
async function lanternPosts(g, pts) {
  for (const p of pts) { const a = new THREE.Mesh(postGeo, postMat); a.position.set(p.x, p.y, p.z); a.castShadow = true; g.add(a); const b = new THREE.Mesh(armGeo, postMat); b.position.copy(a.position); b.rotation.y = p.ry || 0; g.add(b); addFootprint(a, { hi: 1.6 }); }
  const items = pts.map((p) => ({ x: p.x + Math.cos(p.ry || 0) * 0.75, y: p.y + 2.25, z: p.z - Math.sin(p.ry || 0) * 0.75, ry: p.ry || 0, s: 0.95 }));
  const lan = await instanceModel(g, 'lib_lantern', items);
  if (lan) glowAll(lan, { base: 0.5, night: 2.4, color: '#ff8a3c' });
  // mỗi đèn lồng là một nguồn sáng (render3d gán đèn điểm cho các đèn gần người chơi)
  for (const it of items) addLight(it.x, it.y + 0.4, it.z, { color: '#ffa04a', power: 1 });
}

// Phố chợ + cảnh quan bằng model thư viện (đặt thêm, không thay hệ cũ — thiếu file thì bỏ qua)
SPOTS.push({ at: [0, 60], place: async (g) => {
  // quầy chợ hai bên đại lộ Nam, chừa giữa đường đi — tiệm AAA đúng tỉ lệ (§2.4: 4,2×3,6 m, quầy cao 1,1;
  // tiệm gỗ cũ cao 6,8–7,5 m to quá nên chỉ làm dự phòng khi thiếu file mới)
  // §4 audit 2026-11-14 (finding thấp): kẹp theo CAO 3,2 thay vì width 4,2 — fallback lib_stall_timber
  // đo GLB h/w = 1,361 nên fit width 4,2 cho đỉnh ~5,7 m vượt luật tiệm 3,2; bản chính lib_lib_shop_stall
  // h/w = 0,763 nên fit height 3,2 vẫn ra 4,19×3,2 ≈ đúng luật 4,2×3,6×3,2 (mép hiên 3,0 giữ nguyên).
  for (let z = 80; z <= 132; z += 22) for (const sx of [-1, 1]) await place(g, ['lib_lib_shop_stall', 'lib_stall_timber'], { fit: { height: 3.2 }, at: { x: sx * 10.5, y: H(sx * 10.5, z), z: z + (sx > 0 ? 11 : 0), ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2 } });
  // cột đèn dọc đại lộ, cách 12 m
  const posts = [];
  for (let z = 74; z <= 134; z += 12) for (const sx of [-1, 1]) posts.push({ x: sx * 6.5, y: H(sx * 6.5, z), z, ry: sx > 0 ? Math.PI : 0 });
  await lanternPosts(g, posts);
  // cổng chào giữa đại lộ + trạm xe ngoài cửa thành
  // cổng chào: bài lâu 4 trụ 3 gian 3 lâu dựng thủ tục (docs/CONG-TRINH-LAM-LAI-MANIFEST.md §3.1) thay lib_paifang Meshy 26 × 11 m, 7 px/m
  { const { group, info } = pailou({ mid: 5.6, side: 3.4, colH: 7.4, title: 'CHỢ CHU TƯỚC' }); group.position.set(0, H(0, 104), 104); g.add(group);
    addFootprint(group, { keep: (x) => Math.abs(x) > info.gap / 2 - 0.3, fill: false }); }
  await place(g, 'lib_cart', { fit: { width: 4.2 }, at: { x: 10, y: H(10, 180), z: 180, ry: Math.PI / 2 } });
  await place(g, 'lib_horse', { fit: { height: 2.2 }, at: { x: 10, y: H(10, 184.5), z: 184.5, ry: Math.PI / 2 } });
} });
// Ngoại Thành (cityblocks.js / cityblocks3d.js): tường bát giác 420 m + 8 cổng lớn, ~1.800 nhà phố 3 tầng chi tiết,
// đèn lồng 8 đại lộ, cây sân trong; mỗi cung một công trình mốc + lô chủ đề (vùng nạp riêng)
// v4 (thành ×10 — citylayout.js / city4.js): tường bát giác trung đoạn 2.125 m cao 34 m + 8 cổng lớn (+ thủy môn chỗ sông
// xuyên tường), ~22.900 nhà phố dựng theo ô, mặt tiền đúng loại tiệm; công trình trọng điểm ở tâm 8 khu Ngoại Thành
// (đợt 2 TỐC ĐỘ VÀO GAME — 26/11) TRƯỚC KHI MỞ MÀN chỉ dựng CITY_NEAR nhà phố gần chỗ xuất hiện nhất (+ DRESS_NEAR ô đồ phố
// quanh đó, + biển nhà); tường Ngoại Thành, 8 cổng lớn, nhà xa, đồ phố còn lại dựng TIẾP sau khi mở màn, mỗi khung một khối
// nhường luồng (src/game/loading/staged.js). Không bỏ vật nào, không đổi bậc nhà — chỉ đổi THỜI ĐIỂM dựng phần xa.
// Tắt bằng ?loadstage=off (cả vùng dựng trước màn như bản 25/11). Va chạm nhà xa: đủ trước khi người chơi chạm tới —
// cityblocks3d.cityHouses tự dựng nối ngay khi người chơi tới gần vùng chưa dựng, render3d.prefetchAt chốt trước khi dịch chuyển.
const CITY_NEAR = 480, DRESS_NEAR = 3;
// r: vùng thành rộng tới tường (2.125 m) nên tầm nạp tính từ MÉP thành. Trước tính từ tâm: vào game ở phủ cách tâm hơn 1.500 m là phố trống trơn, không nhà không tường.
SPOTS.push({ at: [0, 0], r: LAYOUT.CITY.A, xa: IOS ? 150 : 1200, noMerge: true, place: async (g, ctx = {}) => {
  const [px, pz] = ctx.spawn || [3, 42];
  const stage = STAGED.on && !!ctx.spawn;
  if (!stage) { await outerWall(g, LAYOUT.CITY.A, 34); await outerGates(g, LAYOUT.CITY.A, 34); }
  let tL = performance.now(); // đo từng phần (__perf.top(): load:hs-near · load:hs-rest · load:wall · load:dress)
  const hs = await cityHouses(g, { spawn: ctx.spawn || null, near: stage ? CITY_NEAR : Infinity });
  record('load:hs-near', performance.now() - tL);
  LOD_UPDATERS.push(hs.update); VIEW_UPDATERS.push(hs.view);
  await hs.settle(px, pz);
  if (hs.rest) {
    afterReveal('vùng thành còn lại: nhà + đồ phố', async () => {
      const t0 = performance.now(); await hs.rest(); record('load:hs-rest', performance.now() - t0); // nhà còn lại (gần → xa) + đồ phố ven đại lộ / vành
    });
    afterReveal('vùng thành còn lại: tường + 8 cổng', async () => {
      // tường + cổng tách thành job độc lập: dựng vào nhóm tạm, hâm nóng rồi gắn vào vùng — cô lập lỗi & không khựng khung hình
      const t0 = performance.now(); const t = new THREE.Group(); await outerWall(t, LAYOUT.CITY.A, 34); await outerGates(t, LAYOUT.CITY.A, 34);
      await warmObject(t); for (const c of [...t.children]) g.add(c);
      record('load:wall', performance.now() - t0);
    });
  }
  tL = performance.now();
  const dress = cityDress(g); LOD_UPDATERS.push(dress.update); dress.settle(px, pz, stage ? DRESS_NEAR : 12); // v5: đồ phố, sân trong, phường (THANH-MANIFEST) — ô còn lại cityDress.update dựng tiếp theo nhịp sẵn có
  record('load:dress', performance.now() - tL);
  estateSigns(g); // biển BÁN / tên chủ trước 27 nhà phố rao bán (biệt phủ: biển trên cổng phủ)
} });
// công trình trọng điểm: sảnh nghề 8 khu, cảng Nam Môn, 4 đền Phố Thầy Bói (model sảnh lớn trên nền đá)
for (const l of LAYOUT.landmarks()) {
  if (!l.w || l.kind === 'sonmon') continue;
  SPOTS.push({ at: [l.x, l.z], place: async (gg) => {
    const ry = l.door ? Math.atan2(l.door.x - l.x, l.door.z - l.z) : (l.ry || 0);
    const top = terrace(gg, { x: l.x, z: l.z, ry, w: l.w, d: l.d, levels: 2, rise: 0.9, stepD: 1.2 });
    const model = l.kind === 'temple' ? ['hall_main', 'bq_array_hall'] : l.kind === 'port' ? ['bq_inn', 'hall_main'] : ['bq_library_pagoda', 'hall_main'];
    // bq_library_pagoda có d/w = 1,225: ép theo depth nằm gọn trên tầng trên cùng (dTop ≈ 29,9 m), chừa lối bậc thang chính diện
    const fit = l.kind === 'hall' ? { depth: Math.min(l.d * 0.64, l.w * 0.68) } : { width: l.w * 0.8 };
    await place(gg, model, { fit, at: { x: l.x, y: top, z: l.z, ry } });
    if (l.door) await lanternPosts(gg, [-1, 1].map((s) => { const p = local(l.door.x, l.door.z, ry, s * 4, 1.5); return { x: p.x, y: H(p.x, p.z), z: p.z, ry }; }));
  } });
}
// trạm xe ngựa nội thành (citylayout.stations): xe + ngựa + cột đèn — đi nhanh giữa các khu (G3)
for (const st of LAYOUT.stations()) SPOTS.push({ at: [st.x, st.z], place: async (gg) => {
  const at = (dx, dz) => { const p = local(st.x, st.z, st.ry || 0, dx, dz); return { x: p.x, y: H(p.x, p.z), z: p.z, ry: (st.ry || 0) + Math.PI / 2 }; };
  await place(gg, 'lib_cart', { fit: { width: 4.2 }, at: at(-3, 0) });
  await place(gg, 'lib_horse', { fit: { height: 2.2 }, at: at(-3, 4.5) });
  await lanternPosts(gg, [at(2.5, -2), at(2.5, 2)]);
} });
for (const gg of BQ.GUA) {
  const c = gg.id === 'kan' ? { x: 0, z: -74 } : BQ.toWorld(gg, 118, 0);
  SPOTS.push({ at: [c.x, c.z], place: async (g) => {
    await buildDistrict(g, gg, { lanternPosts, solidTrees });
    if (g.userData.lod) LOD_UPDATERS.push(g.userData.lod);
  } });
}
// Trích Thiên: tháp năm tầng bên đài quan tinh · chân Tử Bình: nhà trên núi cạnh đường đá
SPOTS.push({ at: RA('trichthien'), place: async (g) => {
  const p = R('trichthien'); const ry = faceTo(p.x, p.z, 0, 0); const t = local(p.x, p.z, ry, 75, 20);
  await place(g, 'lib_pagoda5', { fit: { height: 52 }, at: { x: t.x, y: H(t.x, t.z), z: t.z, ry } });
} });

// ---------------------------------------------------------------------------
// Địa danh mới (world.js › PLACES — toạ độ là nguồn duy nhất, trùng chỗ mô hình).
//  · Lão Tùng gác cổng Sơn Môn: cổng tại (0, z1+1.2) (sect.js › gate_sect, trùng
//    render3d › GATE_SM — bark tutorial kích trong bán kính 16 m) → ông đứng bên
//    phải lối vào, lệch trục 6 m, lùi 4,8 m (ngoài hành lang cổng |x| ≤ 3,4 và
//    tường son z ≤ z1+1,4; cách hàng đèn z=74 > 1,5 m), người thật cao ~1,9 m,
//    solid chỉ thân nhỏ để khách lại gần đọc bark.
//  · Am Vân Cốc: nhà núi sau Hậu Sơn, cạnh quần thể cliff_palace (0,-116) —
//    mép nhà cách nền điện ~5 m, không đè nền bậc (x ≤ -45,5 · z ≤ -152,5);
//    bàn thoại Khổng Tiên Sinh (scholar_desk) 5 m trước mặt am + chiếu cói
//    ngồi đàm đạo (không solid, đi đè được) + biển tên địa danh.
// ---------------------------------------------------------------------------
const boardMat = new THREE.MeshStandardMaterial({ color: '#4a2c20', roughness: 0.8 });
function nameBoard(text, ry = 0) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const t2 = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
  registerCanvasRedraw(tex, (lang) => {
    const label = tx(text, lang);
    t2.fillStyle = '#33210f'; t2.fillRect(0, 0, 512, 160);
    t2.strokeStyle = '#d9a441'; t2.lineWidth = 10; t2.strokeRect(8, 8, 496, 144);
    t2.fillStyle = '#f3df9a'; t2.textAlign = 'center'; t2.textBaseline = 'middle';
    t2.font = `bold ${Math.min(72, Math.floor(3800 / Math.max(1, label.length)))}px serif`;
    t2.fillText(label, 256, 84, 470);
  });
  const grp = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.1, 8), boardMat); post.position.y = 1.05; post.castShadow = true;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 })); card.position.set(0, 2.15, 0.08); card.castShadow = true;
  grp.add(post, card); grp.rotation.y = ry;
  return grp;
}
// Lão Tùng tại cổng Sơn Môn
const laotung = PLACES.find((q) => q.id === 'laotung');
SPOTS.push({ at: [laotung.world.x, laotung.world.z], place: async (g) => {
  const gz = COURT.z1 + 1.2, { x, z } = laotung.world;
  const ry = faceTo(x, z, 0, gz + 12); // quay mặt ra đường, nhìn dọc lối vào phía Nam
  await place(g, 'lib_ong_lao', { fit: { width: 1.2 }, at: { x, y: H(x, z), z, ry } });
  const bx = x + 1.5, bz = z - 2.0; // biển tên sau vai, sát tường Nam, tránh lối vòm phải và nhà phố Nội Thành
  const board = nameBoard(laotung.name, ry); board.position.set(bx, H(bx, bz), bz); g.add(board);
  addFootprint(board, { hi: 1.6 });
} });
// Am Vân Cốc + bàn thoại Khổng Tiên Sinh
const amvancoc = PLACES.find((q) => q.id === 'amvancoc');
SPOTS.push({ at: [amvancoc.world.x, amvancoc.world.z], place: async (g) => {
  const { x, z } = amvancoc.world;
  const ry = faceTo(x, z, 0, -76); // quay nhà về phía bậc điện Hậu Sơn (lối tiếp khách)
  await place(g, 'lib_mtn_house', { fit: { height: 8.0 }, at: { x, y: H(x, z), z, ry } }); // §4(5): kẹp theo CAO 8,0 (10,1×10,1×8,0) thay vì width 21 bùng cao ~16,6
  const fx = x + Math.sin(ry) * 10.5, fz = z + Math.cos(ry) * 10.5; // §4(5): 11,5 → 10,5 giữ mép nhà +5 m sau khi am co lại
  await place(g, 'scholar_desk', { fit: { width: 3.2 }, at: { x: fx, y: H(fx, fz), z: fz, ry } });
  // chiếu cói ngay cạnh bàn: mặt phẳng màu rơm sát đất (+0,02 chống z-fighting), không solid
  const mx = fx + Math.sin(ry) * 2.2, mz = fz + Math.cos(ry) * 2.2;
  const co = new THREE.PlaneGeometry(2.2, 3.2); co.rotateX(-Math.PI / 2);
  const chieu = new THREE.Mesh(co, new THREE.MeshStandardMaterial({ color: '#c9a86a', roughness: 0.95 }));
  chieu.position.set(mx, H(mx, mz) + 0.02, mz); chieu.rotation.y = ry; chieu.receiveShadow = true; g.add(chieu);
  const px = fx + Math.cos(ry) * 3.1, pz = fz - Math.sin(ry) * 2.8 + 1.85; // biển tên bên phải bàn, dời dọc pháp tuyến thoát hẳn tường gạch Bắc
  const board = nameBoard(amvancoc.name, ry); board.position.set(px, H(px, pz), pz); g.add(board);
  addFootprint(board, { hi: 1.6 });
} });

// Đường đá: roads.js — vẽ thẳng vào địa hình (world3d.js), không còn dải mesh nổi.

const LOD_UPDATERS = [];
const VIEW_UPDATERS = []; // gọi MỖI KHUNG với hướng camera (cắt nhà ngoài khung nhìn — cityblocks3d.cityHouses.view)
// tầm nạp vùng khi đang chơi (vùng xa chỉ có bản .lod nhẹ, chi tiết nạp lười — assets.tickLazyLods)
// iOS: 1.000 m (docs/IOS-DICH-CHUYEN-MANIFEST.md §8) — vùng chưa bao giờ dỡ, dịch chuyển tới đâu là nạp dồn mọi vùng trong tầm
const LOAD_R = IOS ? 1000 : 1500; // thế giới v3 (×1,6): vùng tông môn cách tâm ~1.000–1.300 m

export function createLandmarks(scene) {
  const root = new THREE.Group(); root.name = 'landmarks'; scene.add(root);
  const done = new Set();
  let last = 0; const born = performance.now();
  // khởi động nạp các vùng trong tầm; trả lời hứa của những vùng vừa khởi động
  // DỊCH CHUYỂN NẠP LẦN LƯỢT (docs/IOS-DICH-CHUYEN-MANIFEST.md §9): trước đây một cú nhảy 640 m khởi động dựng 14 vùng cùng lúc
  // (+96 lượt biên dịch shader trong 1 giây). Đang chơi: tối đa 2 vùng dựng cùng lúc, gần trước; màn nạp vẫn dựng hết một lượt.
  let busy = 0;
  const start = (px, pz, R, limit = Infinity) => {
    const ps = [];
    const cand = SPOTS.map((s, i) => [s, i, Math.max(0, Math.hypot(px - s.at[0], pz - s.at[1]) - (s.r || 0))]).filter(([s, i, d]) => !done.has(i) && d <= Math.min(R, s.xa || R)).sort((a, b) => a[2] - b[2]);
    for (const [s, i] of cand) {
      if (busy >= limit) break;
      busy++;
      done.add(i); hotCrumb(`nạp vùng ${s.name || i} (cách ${Math.round(Math.hypot(px - s.at[0], pz - s.at[1]))} m)`);
      // dựng xong + hâm nóng (biên dịch shader, đẩy texture) rồi MỚI đưa vào cảnh → vùng mới hiện ra
      // không làm khựng khung hình (root ở gốc toạ độ nên ma trận thế giới không đổi khi gắn sau)
      const g = new THREE.Group();
      // gộp khối tĩnh dựng bằng mã theo vật liệu (luống ruộng, ao, bia, đĩa quẻ…): nhìn ngang qua thành từng là ~3.200 lệnh vẽ lẻ
      // (docs/DOHOA-MANIFEST.md §3.2). Bỏ qua: con của LOD, vật có va chạm (raze.js ẩn qua tham chiếu), vùng thành chính (biển nhà đổi chủ)
      ps.push(s.place(g, { spawn: [px, pz] }).then(() => { if (s.noMerge) return; mergeStatic(g, { keepFootprints: true, dedupe: true });
        // nhóm có va chạm (hàng rào, giá binh khí, cột cờ…): gộp BÊN TRONG từng nhóm — lưới gộp vẫn là con của nhóm nên raze.js ẩn nhóm vẫn đúng
        const fps = []; g.traverse((o) => { if (o !== g && o.userData.footprint && !o.isMesh && !o.isLOD) fps.push(o); });
        for (const o of fps) mergeStatic(o, { keepFootprints: true, dedupe: true }); }).then(() => warmObject(g)).then(() => root.add(g)).catch((e) => { console.warn('[landmarks]', e); root.add(g); }).finally(() => { busy--; }));
    }
    return ps;
  };
  return {
    root,
    /** Màn nạp: dựng trước các vùng gần (≤ R m) — vùng xa tiếp tục nạp nền khi đã vào game. */
    prepare(px, pz, R = 320) { return Promise.all(start(px, pz, R)); },
    view(cx, cz, fx, fz, halfH, cy, fy, halfV) { for (const v of VIEW_UPDATERS) v(cx, cz, fx, fz, halfH, cy); viewInstances(cx, cz, fx, fz, halfH, cy, fy, halfV); },
    update(px, pz, now = performance.now(), py = 0) {
      if (now - last < (now - born < 20000 ? 400 : 1500)) return; last = now; // 20 giây đầu: nạp bậc chi tiết dồn dập
      for (const u of LOD_UPDATERS) u(px, pz);
      tickLazyLods(px, pz, py);
      start(px, pz, LOAD_R, 2);
    },
  };
}
