// ============================================================================
//  ĐỒ PHỐ HUYỀN THÀNH v6 AAA (docs/THANH-MANIFEST.md §3.3, §3.7–3.10) — phố phường PBR bảo tàng:
//    · bộ street-aaa.glb (Blender 5.2.4 PBR: ghế dài 3 mẫu, đôn 3 mẫu, đèn cột/đèn đá 3 mẫu,
//      chậu/trụ đá 3 mẫu, giếng rỗng có nước 3 mẫu) nhân bản InstancedMesh + phát sáng Street_GlowSilk
//    · đăng ký toàn bộ ghế dài, đôn phố, đôn quán trà, ghế đình phường vào seating.js (dọn sạch clearScope khi R_DROP)
//    · nền lô, quảng trường, sân phường lát đá/gạch lặp theo mét (≥ 256 px/m) + bó vỉa đá vát cạnh
//    · sạp chợ & mái hiên đa cấu kiện (chân đá, cột gỗ, mái vải dập sóng có riềm, quầy gỗ, ≥ 3 cụm hàng, đèn treo phát sáng)
//    · biển hiệu tiệm gắn tay đỡ gỗ + móc treo vào mặt tiền · dây đèn lồng võng catenary + trụ đỡ góc trống
//    · cổng phường bài lâu thủ tục (archcity/gates.js) · đình phường mở đi vào ngồi được (archcity/landmarks.js)
//  Mọi thứ dựng theo Ô 256 m quanh người chơi (citylayout.cell), ô ngoài R_DROP = 720 m dỡ sạch bộ nhớ & ghế.
// ============================================================================
import { streetTrees } from './archcity/trees.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as L from './citylayout.js';
import { renderHouses, inPhuPlot, walkers4 } from './city4.js';
import { heightAt } from './terrain.js';
import { isWater, octMax } from './waterways.js';
import { addPlatform, addSolidCircle, addSolidOBB, addTall } from './obstacles.js';
import { addGlow, addLight } from './lights.js';
import { placeModel, getModelQuality, loadModel, warmObject } from './assets.js';
import { registerBench, registerSingleSeat, clearScope } from './seating.js';
import { archMats, boxUV, SPAN, tiled, triplanar } from './archcity/mats.js';
import { pailou } from './archcity/gates.js';
import { landmarkGroup } from './archcity/landmarks.js';
import { seasonOf } from './season.js';
import { hotCount } from './crashlog.js';
import { isInstalled as qhOn } from './quanghoc/chunks.js';
import { TAM } from './quanghoc/tam.js';
import { thanhXa } from './quanghoc/thanhxa.js';
import {
  dressHash as hash, dressRand as rnd01, insideDressQuad as insideQuad,
  KIOSK, marketDressSlots, nearDressCross as nearCross, perimeterSlots,
  plazaMarketAvoid, roadDressSlots, stallWidth,
} from './street-quarter-plan.js';
import { buildStreetQuarterCell, registerStreetQuarters } from './street-quarter3d.js';

// DỠ Ô XA (docs/IOS-DICH-CHUYEN-MANIFEST.md): ô cách người chơi > R_DROP gỡ khỏi cảnh + clearScope('cell:' + id) +
// giải phóng hình RIÊNG của ô (lưới sân/bó vỉa cellOwned, bộ đệm InstancedMesh) — không bao giờ dispose kit dùng chung.
// Va chạm + nền + đèn của ô chỉ đăng ký LẦN ĐẦU (SIDE): dựng lại khi quay về không nhân đôi.
// Riêng ghế ngồi (seating.js) đăng ký mỗi lần dựng ô vì drop() đã dọn sạch bằng clearScope('cell:' + id).
let SIDE = true;
const solidC = (...a) => (SIDE ? addSolidCircle(...a) : undefined);
const solidO = (...a) => (SIDE ? addSolidOBB(...a) : undefined);
const tallAt = (...a) => (SIDE ? addTall(...a) : undefined);
const platAt = (...a) => (SIDE ? addPlatform(...a) : undefined);
const lightAt = (...a) => (SIDE ? addLight(...a) : null);
const R_DROP = 720;
const R_BUILD = 300, R_SHOW = 320;
// Phân tầng tầm vẽ theo khoảng cách Euclidean tới tâm ô (hysteresis chống nháy):
// · near (ghế, đôn, chậu, sạp, quầy, biển hiệu, dây đèn): <= 220 m (215 / 230 m)
// · mid  (đèn phố street_lamp_0..2, giếng street_well_0..2, đình phường): <= 360 m (350 / 370 m)
// · far  (nền đá quảng trường, tường, cổng bài lâu, cây, tháp mốc): toàn dải ô (< R_SHOW)
const R_NEAR = 220, R_NEAR_IN = 215, R_NEAR_OUT = 230;
const R_MID = 360, R_MID_IN = 350, R_MID_OUT = 370;
const H = (x, z) => heightAt(x, z);

// màu biển hiệu theo nghề (§3.9)
const TRADE = {
  moc: '#8a5a2e', gom: '#b86a3a', den: '#c8341f', thuhoa: '#2e4a6a', hoavien: '#c25a8a',
  phongthuy: '#3a6a4a', huong: '#7a2a2a', tratrang: '#4a7a3a', duoc: '#2a6a5a', loren: '#3a3a3a',
  tuu: '#a8231e', tralau: '#7a4a1e', dichtram: '#6a4a8a', namon: '#1e1e3a',
};
const PAVE = { noi: '#ece6da', trung: '#e4ddd0', ngoai: '#dad4c5' };
const CANOPY_COLS = ['#c49642', '#9e3528', '#395a78', '#5e7648', '#ddd2bc', '#7b3e58'];
const GOODS_TINTS = ['#ffffff', '#f5ecdc', '#eadbc6', '#e6eee0', '#f4e2d8'];

// --- street-aaa.glb loader (Blender 5.2.4 PBR pack: 15 named props, 2 shared materials) ---------------------
const STREET_PROP_RE = /^street_(bench|stool|lamp|planter|well)_[012]$/;
let streetKit = null;
let streetKitPromise = null;

function ensureStreetKit() {
  if (streetKit) return Promise.resolve(streetKit);
  if (typeof document === 'undefined') return Promise.resolve(null);
  if (!streetKitPromise) {
    streetKitPromise = loadModel('street-aaa').then((gltf) => {
      if (!gltf?.scene) { streetKitPromise = null; return null; }
      const kit = new Map();
      let sentinelGeo = null;
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((node) => {
        if (!STREET_PROP_RE.test(node.name || '')) return;
        const prims = [];
        const collect = (o) => {
          if (!o.isMesh || !o.geometry) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (!m) continue;
            if (m.name === 'Street_GlowSilk') {
              addGlow(m, { base: 0.45, night: 2.6, color: '#ffae52' });
            }
            if (!sentinelGeo) sentinelGeo = o.geometry;
            prims.push({ geo: o.geometry, mat: m });
          }
        };
        if (node.isMesh) collect(node);
        else node.traverse(collect);
        if (prims.length) kit.set(node.name, prims);
      });
      if (!kit.size) { streetKitPromise = null; return null; }
      // Nếu trimModelCache(scene) từng giải phóng GLB khi người chơi rời thành vào nội thất → tự đặt lại để nạp lại sạch
      if (sentinelGeo) {
        const onDispose = () => {
          sentinelGeo.removeEventListener('dispose', onDispose);
          if (streetKit === kit) streetKit = null;
          streetKitPromise = null;
        };
        sentinelGeo.addEventListener('dispose', onDispose);
      }
      streetKit = kit;
      return kit;
    }).catch(() => { streetKitPromise = null; return null; });
  }
  return streetKitPromise;
}

function streetPropTier(name, tierOrNear) {
  if (tierOrNear === 'near' || tierOrNear === 'mid' || tierOrNear === 'far') return tierOrNear;
  if (tierOrNear === true) return 'near';
  if (name.startsWith('street_lamp_') || name.startsWith('street_well_')) return 'mid';
  return 'far';
}

/** Dựng các InstancedMesh theo từng primitive của street-aaa.glb cho 1 ô (1 draw call / biến thể primitive / tầng) */
function buildStreetPropMeshes(kit, list) {
  const by = new Map();
  for (const item of list) {
    const prims = kit.get(item.name);
    if (!prims) continue;
    const tier = streetPropTier(item.name, item.tier ?? item.near);
    for (let pi = 0; pi < prims.length; pi++) {
      const { geo, mat } = prims[pi];
      const key = `${geo.uuid}|${mat.uuid}|${tier}`;
      let b = by.get(key);
      if (!b) by.set(key, (b = { name: item.name, geo, mat, tier, list: [] }));
      b.list.push(item);
    }
  }
  const buckets = { far: [], mid: [], near: [] };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  for (const b of by.values()) {
    const im = new THREE.InstancedMesh(b.geo, b.mat, b.list.length);
    im.name = `street:${b.name}`;
    for (let i = 0; i < b.list.length; i++) {
      const it = b.list[i];
      const s = it.s || 1;
      im.setMatrixAt(i, m4.compose(P.set(it.x, it.y, it.z), q.setFromAxisAngle(up, it.ry || 0), S.set(s, s, s)));
    }
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = false;
    im.receiveShadow = true;
    im.frustumCulled = true;
    im.computeBoundingSphere();
    buckets[b.tier].push(im);
  }
  return buckets;
}

// --- trợ giúp hình học & khuôn đồ phố PBR -------------------------------------------------------------------
function prepGeo(geo, { span = 1, roof = false, color = null } = {}) {
  const g = boxUV(geo, { roof, span });
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (color != null) {
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }
  return g;
}
function mergeClean(parts) {
  const out = mergeGeometries(parts, false);
  for (const g of parts) g.dispose();
  if (out) out.computeBoundingSphere();
  return out;
}

const G = (() => {
  const box = (w, h, d, x, y, z, { rx = 0, ry = 0, rz = 0, span = 1, roof = false, color = null } = {}) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    return prepGeo(g, { span, roof, color });
  };
  const cyl = (rt, rb, h, seg, x, y, z, { rx = 0, ry = 0, rz = 0, span = 1, color = null } = {}) => {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    return prepGeo(g, { span, color });
  };

  const plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2);

  // Tường rào khe giữa nhóm nhà (3 phần PBR: chân đá + thân tường trát vữa + mũ ngói âm dương dốc 2 mái)
  const wallPlinth = box(1, 0.34, 0.48, 0, 0.17, 0, { span: SPAN.stone });
  const wallBody = box(1, 1.98, 0.38, 0, 1.32, 0, { span: SPAN.plaster });
  const wallCap = mergeClean([
    box(1.02, 0.08, 0.50, 0, 2.38, 0.19, { rx: 0.34, span: SPAN.tile, roof: true }),
    box(1.02, 0.08, 0.50, 0, 2.38, -0.19, { rx: -0.34, span: SPAN.tile, roof: true }),
    box(1.04, 0.11, 0.14, 0, 2.50, 0, { span: SPAN.tile, roof: true }),
  ]);

  // Kho nhỏ vườn sau nhà (PBR vữa + mái ngói xám có bờ nóc)
  const shedBody = mergeClean([
    box(1.04, 0.14, 1.04, 0, 0.07, 0, { span: SPAN.plaster }),
    box(0.98, 0.88, 0.98, 0, 0.56, 0, { span: SPAN.plaster }),
  ]);
  const shedRoof = mergeClean([
    box(1.18, 0.08, 0.72, 0, 1.18, 0.28, { rx: 0.38, span: SPAN.tile, roof: true }),
    box(1.18, 0.08, 0.72, 0, 1.18, -0.28, { rx: -0.38, span: SPAN.tile, roof: true }),
    box(1.20, 0.10, 0.12, 0, 1.32, 0, { span: SPAN.tile, roof: true }),
  ]);

  // Sạp chợ & mái hiên đa cấu kiện PBR (không kéo giãn cột / hàng)
  const stallPostStone = mergeClean([
    box(0.26, 0.14, 0.26, 0, 0.07, 0, { span: SPAN.stone }),
    box(0.20, 0.08, 0.20, 0, 0.18, 0, { span: SPAN.stone }),
  ]);
  const stallPostWood = mergeClean([
    box(0.11, 2.28, 0.11, 0, 1.34, 0, { span: SPAN.plank, color: '#784c2c' }),
    box(0.15, 0.06, 0.15, 0, 0.24, 0, { span: SPAN.plank, color: '#56341d' }),
    box(0.15, 0.08, 0.15, 0, 2.34, 0, { span: SPAN.plank, color: '#56341d' }),
    box(0.32, 0.12, 0.08, 0, 2.20, 0, { span: SPAN.plank, color: '#9c6c42' }),
    box(0.08, 0.12, 0.32, 0, 2.20, 0, { span: SPAN.plank, color: '#9c6c42' }),
  ]);
  const stallWallCorbel = mergeClean([
    box(0.12, 0.44, 0.08, 0, 2.52, 0.04, { span: SPAN.plank, color: '#5c381f' }),
    box(0.10, 0.10, 0.30, 0, 2.66, 0.17, { span: SPAN.plank, color: '#7d5030' }),
    box(0.08, 0.24, 0.08, 0, 2.48, 0.15, { rx: 0.72, span: SPAN.plank, color: '#94653d' }),
  ]);
  // Mái vải dập sóng có riềm vỏ sò rủ xuống mép trước + 2 vạt hông (unit X: -0.5..0.5, Z: 0..1)
  const canopyCloth = (() => {
    const parts = [];
    const nRibs = 6;
    for (let i = 0; i < nRibs; i++) {
      const u = (i + 0.5) / nRibs - 0.5;
      const wStrip = 1 / nRibs + 0.008;
      // Nếp gấp vải nhẹ chạy xuôi dốc (từ y = 2.74 tại z = 0 xuống y = 2.30 tại z = 1.0)
      parts.push(box(wStrip, 0.045, 1.06, u, 2.52 + (i % 2 ? 0.015 : -0.01), 0.5, { rx: 0.41, span: 1 }));
      // Riềm vải rủ có răng vỏ sò dọc mép hiên trước
      const valH = 0.22 + (i % 2 ? 0.035 : -0.02);
      parts.push(box(wStrip * 0.92, valH, 0.025, u, 2.30 - valH / 2, 1.01, { span: 1 }));
    }
    // Hai vạt vải che hông trái/phải
    for (const sx of [-0.5, 0.5]) {
      parts.push(box(0.025, 0.22, 1.02, sx, 2.44, 0.5, { rx: 0.41, span: 1 }));
    }
    return mergeClean(parts);
  })();
  // Hệ xà + rui gỗ đỡ mái hiên (unit X: -0.5..0.5, Z: 0..1)
  const canopyBeam = mergeClean([
    box(1.04, 0.09, 0.09, 0, 2.28, 0.95, { span: SPAN.plank, color: '#6b4326' }),
    box(1.04, 0.10, 0.10, 0, 2.69, 0.06, { span: SPAN.plank, color: '#5c381f' }),
    box(0.055, 0.07, 1.02, -0.44, 2.48, 0.50, { rx: 0.41, span: SPAN.plank, color: '#7d5030' }),
    box(0.055, 0.07, 1.02, 0, 2.48, 0.50, { rx: 0.41, span: SPAN.plank, color: '#7d5030' }),
    box(0.055, 0.07, 1.02, 0.44, 2.48, 0.50, { rx: 0.41, span: SPAN.plank, color: '#7d5030' }),
  ]);
  // Quầy gỗ khung đóng ván có mặt bàn bo viền (unit X: -0.5..0.5, depth 0.62 m quanh z = 0)
  const counterFrame = mergeClean([
    box(0.98, 0.14, 0.60, 0, 0.07, 0, { span: SPAN.plank, color: '#52321c' }),
    box(0.94, 0.68, 0.54, 0, 0.48, 0, { span: SPAN.plank, color: '#784c2c' }),
    box(0.98, 0.07, 0.06, 0, 0.78, 0.28, { span: SPAN.plank, color: '#9c6d42' }),
    box(0.98, 0.07, 0.06, 0, 0.18, 0.28, { span: SPAN.plank, color: '#9c6d42' }),
    box(1.04, 0.08, 0.68, 0, 0.86, 0.02, { span: SPAN.plank, color: '#b2824e' }),
  ]);

  // 3 cụm hàng hoá chế tác đa khối (đặt không kéo giãn trên mặt bàn quầy y = 0.90 m)
  // Cụm 0: Chum gốm men ngọc / sành nâu nhiều cỡ + khay trà sơn mài
  const goods0 = mergeClean([
    box(0.76, 0.035, 0.44, 0, 0.018, 0, { span: 0.5, color: '#6b3822' }),
    cyl(0.105, 0.13, 0.28, 8, -0.22, 0.17, -0.02, { span: 0.5, color: '#5b8f7a' }),
    cyl(0.07, 0.095, 0.055, 8, -0.22, 0.33, -0.02, { span: 0.5, color: '#d8b56c' }),
    cyl(0.09, 0.11, 0.36, 8, 0.03, 0.21, -0.05, { span: 0.5, color: '#a85538' }),
    cyl(0.06, 0.08, 0.05, 8, 0.03, 0.41, -0.05, { span: 0.5, color: '#e6d6b5' }),
    cyl(0.085, 0.10, 0.21, 8, 0.24, 0.14, 0.04, { span: 0.5, color: '#456882' }),
    cyl(0.06, 0.075, 0.045, 8, 0.24, 0.26, 0.04, { span: 0.5, color: '#cfa662' }),
  ]);
  // Cụm 1: Thúng mây đan miệng loe đựng thảo dược / nông sản + gáo gỗ
  const goods1 = mergeClean([
    cyl(0.19, 0.13, 0.16, 9, -0.20, 0.08, 0.01, { span: 0.5, color: '#c49b5c' }),
    cyl(0.16, 0.175, 0.07, 9, -0.20, 0.18, 0.01, { span: 0.5, color: '#6e8c48' }),
    cyl(0.18, 0.12, 0.14, 9, 0.19, 0.07, -0.01, { span: 0.5, color: '#b88e50' }),
    cyl(0.15, 0.165, 0.08, 9, 0.19, 0.17, -0.01, { span: 0.5, color: '#c46238' }),
    box(0.14, 0.09, 0.12, 0.0, 0.045, 0.14, { ry: 0.22, span: 0.5, color: '#8f5e36' }),
  ]);
  // Cụm 2: Giá gỗ xếp cuộn lụa nhiều sắc + hộp sơn mài buộc dây
  const goods2 = mergeClean([
    box(0.74, 0.05, 0.36, 0, 0.025, 0, { span: 0.5, color: '#6d4426' }),
    cyl(0.07, 0.07, 0.38, 8, -0.18, 0.11, -0.05, { rz: Math.PI / 2, span: 0.5, color: '#b83e30' }),
    cyl(0.068, 0.068, 0.38, 8, -0.18, 0.11, 0.09, { rz: Math.PI / 2, span: 0.5, color: '#3b6488' }),
    cyl(0.066, 0.066, 0.38, 8, -0.18, 0.22, 0.02, { rz: Math.PI / 2, span: 0.5, color: '#d4a64a' }),
    box(0.28, 0.14, 0.24, 0.21, 0.12, 0.0, { span: 0.5, color: '#9c2d22' }),
    box(0.22, 0.11, 0.19, 0.21, 0.245, -0.01, { ry: 0.12, span: 0.5, color: '#dec79e' }),
  ]);

  // Đèn lồng cung đình khung lục giác + lõi lụa phát sáng (dùng chung cho sạp chợ, mái hiên và dây đèn phố nhánh)
  const hangLanternFrame = mergeClean([
    cyl(0.013, 0.013, 0.20, 5, 0, 0.32, 0, { span: 0.4 }),
    cyl(0.09, 0.19, 0.065, 6, 0, 0.22, 0, { span: 0.4 }),
    cyl(0.15, 0.11, 0.055, 6, 0, -0.22, 0, { span: 0.4 }),
    cyl(0.018, 0.036, 0.18, 5, 0, -0.33, 0, { span: 0.4 }),
    ...Array.from({ length: 6 }, (_, k) => {
      const a = (k * Math.PI) / 3;
      return box(0.022, 0.42, 0.022, Math.cos(a) * 0.165, 0, Math.sin(a) * 0.165, { ry: -a, span: 0.4 });
    }),
  ]);
  const hangLanternGlow = cyl(0.155, 0.145, 0.39, 6, 0, 0, 0, { span: 0.5 });

  // Biển hiệu tiệm treo tường: bản đế + tay đỡ gỗ vươn + thanh chéo + vòng đồng + khung gỗ (gắn sát mặt tiền, không bay lơ lửng)
  const signBracket = mergeClean([
    box(0.16, 0.92, 0.08, 0, 0.52, 0.04, { span: SPAN.plank, color: '#5a361e' }),        // bản đế gắn tường
    box(0.09, 0.09, 1.00, 0, 0.88, 0.52, { span: SPAN.plank, color: '#6e4426' }),        // tay đỡ ngang
    box(0.07, 0.07, 0.68, 0, 0.56, 0.34, { rx: -0.78, span: SPAN.plank, color: '#7d502e' }), // thanh chéo đỡ lực
    cyl(0.055, 0.055, 0.12, 6, 0, 0.88, 1.04, { rx: Math.PI / 2, span: 0.4, color: '#cfa35a' }), // đầu núm đồng
    // Hai móc treo đồng nối tay đỡ xuống khung biển
    cyl(0.018, 0.018, 0.18, 6, 0, 0.76, 0.34, { span: 0.4, color: '#d4aa60' }),
    cyl(0.018, 0.018, 0.18, 6, 0, 0.76, 0.84, { span: 0.4, color: '#d4aa60' }),
    // Khung gỗ chạm bao quanh tấm biển dọc
    box(0.10, 0.08, 0.74, 0, 0.66, 0.59, { span: SPAN.plank, color: '#58341d' }),
    box(0.10, 0.08, 0.74, 0, -0.74, 0.59, { span: SPAN.plank, color: '#58341d' }),
    box(0.09, 1.40, 0.065, 0, -0.04, 0.25, { span: SPAN.plank, color: '#6b4226' }),
    box(0.09, 1.40, 0.065, 0, -0.04, 0.93, { span: SPAN.plank, color: '#6b4226' }),
  ]);
  // Giữ UV gốc [0..1] của BoxGeometry để khung viền vàng & ấn triện trên signTex khớp kín hai mặt biển!
  const signBoard = new THREE.BoxGeometry(0.055, 1.32, 0.62);
  signBoard.translate(0, -0.04, 0.59);

  // Dây đèn lồng võng catenary (mặt cắt ống nằm phẳng trong mặt YZ nên khi co giãn theo bề rộng phố sx = wd không bị bẹt)
  const catenaryRope = (() => {
    const segs = 16, sides = 6, rad = 0.022;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs - 0.5;
      const yc = -0.44 * (1 - 4 * u * u);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        pos.push(u, yc + Math.cos(a) * rad, Math.sin(a) * rad);
        uv.push((i / segs) * 8, j / sides);
      }
    }
    const stride = sides + 1;
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < sides; j++) {
        const a = i * stride + j, b = (i + 1) * stride + j, c = b + 1, d = a + 1;
        idx.push(a, b, d, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  })();

  // Trụ gỗ chống đầu dây đèn khi đầu dây rơi vào bãi trống / sân góc (chân đá + cột cao 5,65 m + đầu chốt)
  const ropePostStone = mergeClean([
    box(0.36, 0.18, 0.36, 0, 0.09, 0, { span: SPAN.stone }),
    box(0.28, 0.14, 0.28, 0, 0.25, 0, { span: SPAN.stone }),
  ]);
  const ropePostWood = mergeClean([
    cyl(0.075, 0.105, 5.45, 7, 0, 3.0, 0, { span: SPAN.plank, color: '#6b3822' }),
    box(0.24, 0.08, 0.24, 0, 5.42, 0, { span: SPAN.plank, color: '#4d2b18' }),
    cyl(0.06, 0.11, 0.18, 6, 0, 5.76, 0, { span: SPAN.plank, color: '#cfa35a' }),
  ]);

  return {
    plane, wallPlinth, wallBody, wallCap, shedBody, shedRoof,
    stallPostStone, stallPostWood, stallWallCorbel, canopyCloth, canopyBeam, counterFrame,
    goods0, goods1, goods2, hangLanternFrame, hangLanternGlow,
    signBracket, signBoard, catenaryRope, ropePostStone, ropePostWood,
  };
})();

// --- vật liệu PBR dùng chung (khởi tạo lười để an toàn khi import trong Node) --------------------------------
let MATS_CACHE = null;
function makeCanvasTex(w, h, draw, { repeat = true } = {}) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

function getMats() {
  if (MATS_CACHE) return MATS_CACHE;
  const arch = archMats();

  // Texture vải dệt thô liền mạch cho mái hiên sạp chợ (thớ sợi dọc/ngang tinh tế, không vệt lặp gắt)
  const clothTex = makeCanvasTex(256, 256, (q, w, h) => {
    q.fillStyle = '#ece6da'; q.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { q.fillStyle = y % 8 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.05)'; q.fillRect(0, y, w, 2); }
    for (let x = 0; x < w; x += 4) { q.fillStyle = x % 8 ? 'rgba(0,0,0,0.038)' : 'rgba(255,255,255,0.04)'; q.fillRect(x, 0, 2, h); }
    for (let x = 0; x < w; x += 32) { q.fillStyle = 'rgba(40,24,12,0.06)'; q.fillRect(x, 0, 2, h); }
  });

  // Texture biển hiệu gỗ sơn mài viền kim tuyến dọc
  const signTex = makeCanvasTex(128, 256, (q, w, h) => {
    q.fillStyle = '#e6dfd2'; q.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 6) { q.fillStyle = x % 12 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)'; q.fillRect(x, 0, 3, h); }
    q.strokeStyle = '#f2d382'; q.lineWidth = 8; q.strokeRect(8, 10, w - 16, h - 20);
    q.strokeStyle = 'rgba(45,22,12,0.35)'; q.lineWidth = 3; q.strokeRect(16, 18, w - 32, h - 36);
    // Họa tiết ấn triện thư pháp gợi ý ở giữa bảng
    q.fillStyle = 'rgba(250,224,152,0.75)';
    for (let k = 0; k < 4; k++) q.fillRect(w * 0.34, 42 + k * 44, w * 0.32, 24);
  }, { repeat: false });

  // Texture đất luống rau vườn sau nhà
  const gardenTex = makeCanvasTex(256, 256, (q, w, h) => {
    q.fillStyle = '#b9b49f'; q.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      q.fillStyle = 'rgba(40,32,20,0.18)'; q.fillRect(0, y, w, 6);
      q.fillStyle = 'rgba(255,250,235,0.09)'; q.fillRect(0, y + 6, w, 4);
    }
    for (let k = 0; k < 240; k++) {
      const px = ((k * 73) % w), py = ((k * 137) % h);
      q.fillStyle = k % 2 ? 'rgba(30,40,18,0.14)' : 'rgba(195,180,140,0.12)';
      q.fillRect(px, py, 5, 3);
    }
  });

  // Vật liệu lát đá / gạch theo mét thế giới (không bao giờ kéo giãn!)
  const pave = triplanar('stone', '#f4f0e6', { rough: 0.93, span: SPAN.stone });
  const plazaStone = tiled('stone', '#ffffff', { rough: 0.92, bump: 0.95 });
  plazaStone.vertexColors = true;
  const courtGround = tiled('brick', '#ffffff', { rough: 0.96, bump: 0.78 });
  courtGround.vertexColors = true;
  if (qhOn()) { Object.assign(plazaStone.defines, { QH_LAT: '', QH_LAT_PHO: '0.300, 0.296, 0.284' }); Object.assign(courtGround.defines, { QH_LAT: '', QH_LAT_GACH: '', QH_LAT_PHO: '0.232, 0.236, 0.236' }); Object.assign(pave.defines, { QH_LAT: '', QH_LAT_PHO: '0.286, 0.284, 0.276' });
    const obc = courtGround.onBeforeCompile; courtGround.onBeforeCompile = (sh, r) => { obc(sh, r); sh.vertexShader = 'attribute vec4 aMep; varying highp vec4 vMep;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMep = aMep;'); sh.fragmentShader = 'varying highp vec4 vMep;\n' + sh.fragmentShader; }; courtGround.customProgramCacheKey = () => 'archTiled-mep'; } // đá phiến, gạch đan chiếu tính theo mét (quanghoc/lat.js)
  const curbMarble = tiled('marble', '#e8e2d4', { rough: 0.80, bump: 0.65 });

  const wallPlinth = triplanar('stone', '#c4c2b8', { rough: 0.94, span: SPAN.stone });
  const wallPlaster = triplanar('plaster', '#e6e0d2', { rough: 0.92, span: SPAN.plaster });
  const wallTile = triplanar('tile', '#555d66', { rough: 0.80, span: SPAN.tile, side: THREE.DoubleSide });
  const shedPlaster = triplanar('plaster', '#dfd8c8', { rough: 0.93, span: SPAN.plaster });

  const stallTimber = tiled('plank', '#ffffff', { rough: 0.88, bump: 0.85 });
  stallTimber.vertexColors = true;
  const counterTimber = triplanar('plank', '#9e7044', { rough: 0.86, span: SPAN.plank });
  const beamTimber = triplanar('plank', '#663e22', { rough: 0.88, span: SPAN.plank });
  const goodsMat = tiled('lacquer', '#ffffff', { rough: 0.62, bump: 0.55 });
  goodsMat.vertexColors = true;
  const canopyCloth = new THREE.MeshStandardMaterial({
    map: clothTex, color: '#ffffff', roughness: 0.84, side: THREE.DoubleSide,
  });
  const signBoard = new THREE.MeshStandardMaterial({
    map: signTex, color: '#ffffff', roughness: 0.55,
  });
  const gardenBed = new THREE.MeshStandardMaterial({ defines: { STANDARD: '', QH_LUONG: '' },
    map: gardenTex, color: '#ffffff', roughness: 0.96,
  });
  const lacquerTrim = tiled('lacquer', '#92261e', { rough: 0.52, bump: 0.6 });
  const ropeWood = tiled('plank', '#4e3826', { rough: 0.92 });
  const glowSilk = new THREE.MeshStandardMaterial({
    color: '#ffe5aa', emissive: '#ff9d42', emissiveIntensity: 0.55, roughness: 0.55,
  });
  addGlow(glowSilk, { base: 0.45, night: 2.5, color: '#ff9d42' });

  MATS_CACHE = {
    pave, plazaStone, courtGround, curbMarble, gardenBed,
    stone: arch.stone, wallPlinth, wallPlaster, wallTile, shedPlaster,
    stallTimber, counterTimber, beamTimber, canopyCloth, goodsMat,
    signBoard, lacquerTrim, ropeWood, glowSilk,
  };
  return MATS_CACHE;
}

// Mẫu cổng bài lâu phường dựng thủ tục (thay lib_paifang 7 px/m) — cache 2 màu ngói, clone theo phường
const PAILOU_CACHE = new Map();
function wardPailou(tile = 'Green') {
  if (!PAILOU_CACHE.has(tile)) {
    PAILOU_CACHE.set(tile, pailou({ mid: 4.8, side: 1.8, colH: 5.2, tile, d: 0.44 }));
  }
  return PAILOU_CACHE.get(tile);
}

// GIÓ (shader, không tốn CPU — vật liệu cây windMat): một uniform thời gian chung
const WIND = { value: 0 };
function tickWind() { WIND.value = performance.now() / 1000; }

/** gom thể hiện theo khuôn rồi tạo InstancedMesh (một lệnh vẽ / khuôn / ô) */
function batch() {
  const by = new Map(), trees = [];
  const add = (geo, mat, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, color = null, forceNear = null) => {
    const k = `${geo.uuid}|${mat.uuid}|${forceNear === null ? 'a' : (forceNear ? '1' : '0')}`;
    let b = by.get(k);
    if (!b) by.set(k, (b = { geo, mat, forceNear, list: [] }));
    b.list.push([x, y, z, ry, sx, sy, sz, color]);
  };
  const build = (grp, near, { shadow = false } = {}) => {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), c = new THREE.Color();
    const SMALL = new Set([
      BAMBOO.culm, BAMBOO.leaf,
      G.stallPostStone, G.stallPostWood, G.stallWallCorbel, G.canopyCloth, G.canopyBeam, G.counterFrame,
      G.goods0, G.goods1, G.goods2, G.hangLanternFrame, G.hangLanternGlow,
      G.signBracket, G.signBoard, G.shedBody, G.shedRoof, G.catenaryRope, G.ropePostStone, G.ropePostWood,
    ]);
    for (const { geo, mat, forceNear, list } of by.values()) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      const hasCol = list.some((e) => e[7] != null);
      list.forEach(([x, y, z, ry, sx, sy, sz, color], i) => {
        im.setMatrixAt(i, m4.compose(P.set(x, y, z), q.setFromAxisAngle(up, ry), S.set(sx, sy, sz)));
        if (hasCol) im.setColorAt(i, c.set(color || '#ffffff'));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      if (geo === BAMBOO.culm || geo === BAMBOO.leaf) im.onBeforeRender = tickWind;
      im.castShadow = shadow && geo === BAMBOO.culm;
      im.receiveShadow = true;
      im.frustumCulled = true;
      im.computeBoundingSphere();
      const toNear = forceNear === null ? SMALL.has(geo) : !!forceNear;
      (toNear ? near : grp).add(im);
    }
  };
  return { add, build, trees };
}

// nhà dựng theo ô (city4.renderHouses có model, chiều cao, khung lô)
let BYCELL = null;
const housesOfCell = (id) => {
  if (!BYCELL) {
    BYCELL = new Map();
    for (const h of renderHouses()) {
      const c = String(h.key).split(':')[0];
      let l = BYCELL.get(c); if (!l) BYCELL.set(c, (l = []));
      l.push(h);
    }
  }
  return BYCELL.get(id) || [];
};

// Danh sách đoạn đường bộ của dân phố (walkers4) lập chỉ mục 1 lần để tránh đặt ghế / chậu chắn lối NPC
let WALKER_SEGS = null;
function walkerSegs() {
  if (!WALKER_SEGS) {
    WALKER_SEGS = [];
    for (const w of walkers4()) {
      for (let i = 1; i < w.path.length; i++) {
        const a = w.path[i - 1], b = w.path[i];
        WALKER_SEGS.push({
          ax: a.x, az: a.z, bx: b.x, bz: b.z,
          x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x),
          z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z),
        });
      }
    }
  }
  return WALKER_SEGS;
}

function segDist2D(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2));
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}

// ============================================================================
// CÂY v5.3 (giữ nguyên hợp đồng export TREE_SP, treeGeo, seasonOf, applySeason, treeSet)
// ============================================================================
export const TREE_SP = {
  hoe: { id: 'lib_lib_tree_broad3d', re: null, h: [7, 10], w: 1.15, thin: 1, lift: 0 },
  du: { id: 'lib_lib_tree_broad3d', re: null, h: [8, 11], w: 1.1, thin: 1, lift: 0 },
  dao: { id: 'lib_lib_tree_peach3d', re: null, h: [4, 5.5], w: 1.05, thin: 1, lift: 0 },
  anhdao: { id: 'lib_lib_tree_peach3d', re: null, h: [4.5, 6], w: 1.05, thin: 1, lift: 0 },
  phong: { id: 'lib_lib_tree_broad3d', re: null, h: [5, 7], w: 1.05, thin: 1, lift: 0 },
  lieu: { id: 'lib_lib_tree_willow3d', re: null, h: [6, 8.5], w: 1, thin: 1, lift: 0 },
  tung: { id: 'lib_bonsai', re: null, h: [6, 9], w: 1.05, thin: 0.6, lift: 0.34 },
};
if (qhOn()) TREE_SP.tre = { id: null, re: null, h: [6, 9.5], w: 0.55, thin: 1, lift: 0 }; // bụi tre của Mộc
const TREE_TIERS = [['hi', 'vch', 16], ['near', 'vc', 45], ['far', 'vc2', 150]];
const TREE_LOW = 0.65;
const GARDEN_SP = [['dao', 0.2], ['anhdao', 0.16], ['phong', 0.14], ['tung', 0.14], ['tre', 0.14], ['hoe', 0.12], ['lieu', 0.1]];
function speciesOf(seed, table = GARDEN_SP) { const r = rnd01(seed + 'sp'); let a = 0; for (const [k, p] of table) { a += p; if (r <= a) return k; } return table[0][0]; }
const RECOLOR = { green: [0.25, 0.42, 0.22, 0.46], deep: [0.31, 0.38, 0.16, 0.36], autumn: [0.045, 0.72, 0.36, 0.58] };
const TGEO = new Map();
export function treeGeo(sp, tier) {
  const T = TREE_SP[sp], k = `${T.id}|${T.re}|${tier}`;
  if (TGEO.has(k)) return TGEO.get(k);
  const pr = loadModel(`${T.id}.${tier}`).then((g) => {
    if (!g) return null;
    const parts = []; g.scene.updateMatrixWorld(true);
    const f32 = (a, n) => { const o = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) { o[i * n] = a.getX(i); o[i * n + 1] = a.getY(i); if (n > 2) o[i * n + 2] = a.getZ(i); } return new THREE.BufferAttribute(o, n); };
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      const src = o.geometry, out = new THREE.BufferGeometry();
      out.setAttribute('position', f32(src.attributes.position, 3));
      out.setAttribute('color', src.attributes.color ? f32(src.attributes.color, 3) : new THREE.BufferAttribute(new Float32Array(src.attributes.position.count * 3).fill(0.5), 3));
      if (src.index) out.setIndex(new THREE.BufferAttribute(Uint32Array.from(src.index.array), 1));
      out.applyMatrix4(o.matrixWorld); parts.push(out);
    });
    if (!parts.length) return null;
    const geo = parts.length > 1 ? mergeGeometries(parts) : parts[0];
    geo.computeBoundingBox();
    const b = geo.boundingBox, ht = b.max.y - b.min.y || 1, P = geo.attributes.position;
    let sx = 0, sz = 0, n = 0; for (let i = 0; i < P.count; i++) if (P.getY(i) < b.min.y + ht * 0.06) { sx += P.getX(i); sz += P.getZ(i); n++; }
    geo.translate(-(n ? sx / n : (b.min.x + b.max.x) / 2), -b.min.y, -(n ? sz / n : (b.min.z + b.max.z) / 2)); geo.scale(1 / ht, 1 / ht, 1 / ht);
    if (T.thin < 1 || T.lift) {
      const C = geo.attributes.color, NS = 24, cx = new Float32Array(NS), cz = new Float32Array(NS), cn = new Float32Array(NS), col = new THREE.Color(), hsl = {};
      for (let i = 0; i < P.count; i++) { col.setRGB(C.getX(i), C.getY(i), C.getZ(i)); col.getHSL(hsl, THREE.SRGBColorSpace); if (hsl.l > 0.45) continue; const s = Math.min(NS - 1, Math.floor(P.getY(i) * NS)); cx[s] += P.getX(i); cz[s] += P.getZ(i); cn[s]++; }
      let px = 0, pz = 0; for (let s = 0; s < NS; s++) { if (cn[s]) { px = cx[s] / cn[s]; pz = cz[s] / cn[s]; } cx[s] = px; cz[s] = pz; }
      const lift = T.lift || 0.3, thin = T.thin ?? 1;
      for (let i = 0; i < P.count; i++) {
        const y = P.getY(i), s = Math.min(NS - 1, Math.floor(y * NS)), t = Math.min(1, Math.max(0, (y - 0.22) / 0.33)), k = thin + (1 - thin) * t * t * (3 - 2 * t);
        const ny = y < 0.3 ? y * (lift / 0.3) : lift + (y - 0.3) * ((1 - lift) / 0.7);
        P.setXYZ(i, cx[s] + (P.getX(i) - cx[s]) * k, ny, cz[s] + (P.getZ(i) - cz[s]) * k);
      }
    }
    const LEAF = new Uint8Array(P.count); { const C = geo.attributes.color, col = new THREE.Color(), hsl = {}; for (let i = 0; i < P.count; i++) { col.setRGB(C.getX(i), C.getY(i), C.getZ(i)); col.getHSL(hsl, THREE.SRGBColorSpace); LEAF[i] = hsl.l > 0.45 || (hsl.s > 0.25 && hsl.h > 0.12 && hsl.h < 0.45 && hsl.l > 0.2) ? 1 : 0; } }
    if (T.re) {
      const t = RECOLOR[T.re], c = geo.attributes.color, col = new THREE.Color(), hsl = {};
      for (let i = 0; i < c.count; i++) { col.setRGB(c.getX(i), c.getY(i), c.getZ(i)); col.getHSL(hsl, THREE.SRGBColorSpace); if (hsl.l > 0.45) { const q = Math.min(1, (hsl.l - 0.45) / 0.5); col.setHSL(t[0] + (q - 0.5) * 0.04, t[1], t[2] + (t[3] - t[2]) * q, THREE.SRGBColorSpace); c.setXYZ(i, col.r, col.g, col.b); } }
    }
    geo.computeVertexNormals();
    geo.setAttribute('leafm', new THREE.BufferAttribute(Float32Array.from(LEAF), 1));
    {
      const N = geo.attributes.normal, leaf = LEAF;
      let ax = 0, ay = 0, az = 0, an = 0;
      for (let i = 0; i < P.count; i++) { if (P.getY(i) < 0.3) leaf[i] = 0; if (leaf[i]) { ax += P.getX(i); ay += P.getY(i); az += P.getZ(i); an++; } }
      if (an) { ax /= an; ay /= an; az /= an; }
      const v = new THREE.Vector3(), w = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) {
        if (!leaf[i]) continue;
        v.set(P.getX(i) - ax, (P.getY(i) - ay) * 1.3 + 0.08, P.getZ(i) - az).normalize();
        w.set(N.getX(i), N.getY(i), N.getZ(i)); if (w.dot(v) < 0) w.negate();
        v.multiplyScalar(0.78).addScaledVector(w, 0.22).normalize(); N.setXYZ(i, v.x, v.y, v.z);
      }
    }
    {
      const C = geo.attributes.color, pts = [], cols = [], K = 40;
      for (let pass = 0; pass < 3 && pts.length / 3 < K; pass++) {
        const minD = [0.13, 0.09, 0.06][pass];
        for (let i = (pass * 7919) % 97; i < P.count && pts.length / 3 < K; i += 97) {
          if (!LEAF[i]) continue;
          const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
          let ok = true; for (let j = 0; j < pts.length; j += 3) if (Math.hypot(pts[j] - x, pts[j + 1] - y, pts[j + 2] - z) < minD) { ok = false; break; }
          if (ok) { pts.push(x, y, z); cols.push(C.getX(i), C.getY(i), C.getZ(i)); }
        }
      }
      const m = [0, 1, 2].map((a) => { let v = 0; for (let j = a; j < cols.length; j += 3) v += cols[j]; return v / (cols.length / 3 || 1); });
      for (let j = 0; j < cols.length; j++) cols[j] = (cols[j] * 0.4 + m[j % 3] * 0.6) * 1.25;
      geo.userData.cards = { pos: Float32Array.from(pts), col: Float32Array.from(cols) };
    }
    geo.computeBoundingSphere();
    return geo;
  }).catch(() => null);
  TGEO.set(k, pr); return pr;
}

export { seasonOf };
const SEASON_LOOK = {
  dao: { xuan: [null, 0, 0], ha: ['#5e8a3a', 0.85, 0], thu: ['#9a9a40', 0.55, 0.1], dong: [null, 0, 0] },
  anhdao: { xuan: [null, 0, 0], ha: ['#5a8a40', 0.85, 0], thu: ['#c8783a', 0.6, 0.1], dong: [null, 0, 0] },
  phong: { xuan: ['#7aa04a', 0.75, 0], ha: ['#4e7a34', 0.85, 0], thu: [null, 0, 0], dong: ['#5e2a1c', 0.7, 0.4] },
  hoe: { xuan: ['#8ab04e', 0.45, 0], ha: [null, 0, 0], thu: ['#b0a040', 0.5, 0.05], dong: ['#9a9050', 0.35, 0.15] },
  du: { xuan: ['#6a9a48', 0.4, 0], ha: [null, 0, 0], thu: ['#c8a032', 0.6, 0.08], dong: ['#8a8048', 0.4, 0.2] },
  lieu: { xuan: ['#a8c060', 0.5, 0], ha: [null, 0, 0], thu: ['#b8a040', 0.5, 0.1], dong: ['#a09a58', 0.45, 0.25] },
  tung: { xuan: [null, 0, 0], ha: [null, 0, 0], thu: [null, 0, 0], dong: [null, 0, 0] },
};
const SEASON_U = new Map();
let SEASON_NOW = null;
function seasonU(sp) {
  if (!SEASON_U.has(sp)) SEASON_U.set(sp, { uSeasonTint: { value: new THREE.Color(1, 1, 1) }, uSeasonMix: { value: 0 }, uSparse: { value: 0 } });
  return SEASON_U.get(sp);
}
export function applySeason(now = Date.now()) {
  const se = seasonOf(now); if (se === SEASON_NOW) return se; SEASON_NOW = se;
  for (const sp of Object.keys(SEASON_LOOK)) { const [hex, mix, sparse] = SEASON_LOOK[sp][se], u = seasonU(sp); if (hex) u.uSeasonTint.value.set(hex); u.uSeasonMix.value = hex ? mix : 0; u.uSparse.value = sparse; }
  return se;
}
function windMat(amp, extra = {}, flat = false, sp = null) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide, ...extra });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = WIND;
    if (sp) {
      Object.assign(sh.uniforms, seasonU(sp));
      sh.vertexShader = (flat ? '' : 'attribute float leafm;\n') + 'varying float vLeaf;\nvarying vec3 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vLeaf = ${flat ? '1.0' : 'leafm'};
        #ifdef USE_INSTANCING
          vWP = (modelMatrix * instanceMatrix * vec4(${flat ? 'vec3(0.0)' : 'transformed'}, 1.0)).xyz;
        #else
          vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`);
      sh.fragmentShader = 'uniform vec3 uSeasonTint;\nuniform float uSeasonMix;\nuniform float uSparse;\nvarying float vLeaf;\nvarying vec3 vWP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if (vLeaf > 0.5) {
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(diffuseColor.rgb, uSeasonTint * (0.45 + lum * 1.6), uSeasonMix);
          if (uSparse > 0.0 && fract(sin(dot(floor(vWP * 2.5), vec3(12.9898, 78.233, 37.719))) * 43758.5453) < uSparse) discard;
        }`);
    }
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 wp = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
      #else
        vec2 wp = vec2(0.0);
      #endif
      float ph = dot(wp, vec2(0.131, 0.173));
      float wk = ${flat ? '1.0' : 'smoothstep(0.35, 1.0, position.y)'} * ${amp.toFixed(3)};
      transformed.x += (sin(uWind * 1.3 + ph) * 0.016 + sin(uWind * 3.9 + ph * 1.7 + position.y * 6.0) * 0.006) * wk;
      transformed.z += (cos(uWind * 1.05 + ph * 0.8) * 0.012 + sin(uWind * 4.4 + ph + position.x * 7.0) * 0.005) * wk;`);
    sh.fragmentShader = sh.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;');
  };
  m.customProgramCacheKey = () => `tree-wind-${amp}-${extra.map ? 'map' : 'vc'}-${flat}-${sp || ''}`;
  return m;
}
const TREE_MAT = { base: windMat(1) };
const SP_MAT = new Map();
const spMat = (sp) => { if (!SP_MAT.has(sp)) SP_MAT.set(sp, { body: windMat(sp === 'lieu' ? 1.6 : 1, {}, false, sp), card: windMat(4, { map: CARD.tex, alphaTest: 0.45 }, true, sp) }); return SP_MAT.get(sp); };
applySeason();

const CARD = (() => {
  const tex = makeCanvasTex(128, 128, (q) => {
    const rr = (k) => { const v = Math.sin(k * 78.233 + 1.7) * 43758.5453; return v - Math.floor(v); };
    for (let k = 0; k < 34; k++) {
      const a = rr(k) * Math.PI * 2, len = 16 + rr(k + 11) * 14, rad = 34 * Math.sqrt(rr(k + 5)), x0 = 64 + Math.cos(a) * rad, y0 = 64 + Math.sin(a) * rad * 0.85;
      const v = 170 + Math.floor(rr(k + 3) * 85); q.fillStyle = `rgb(${v},${v},${v})`;
      q.save(); q.translate(x0, y0); q.rotate(a + (rr(k + 9) - 0.5)); q.beginPath(); q.ellipse(0, 0, len / 2, len / 4.2, 0, 0, Math.PI * 2); q.fill();
      q.strokeStyle = 'rgba(0,0,0,0.18)'; q.lineWidth = 1; q.beginPath(); q.moveTo(-len / 2, 0); q.lineTo(len / 2, 0); q.stroke(); q.restore();
    }
  }, { repeat: false });
  const quads = []; for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(k === 2 ? Math.PI / 2 : 0); g.rotateY(k * Math.PI / 2.4); quads.push(g); }
  const geo = mergeGeometries(quads); const P = geo.attributes.position, N = geo.attributes.normal;
  for (let i = 0; i < N.count; i++) { const x = P.getX(i), y = P.getY(i) + 0.35, z = P.getZ(i), l = Math.hypot(x, y, z) || 1; N.setXYZ(i, x / l, y / l, z / l); }
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.count * 3).fill(1), 3));
  return { geo, tex };
})();
const CARD_SP = new Set(['hoe', 'du', 'dao', 'anhdao', 'phong']);

function tree(B, x, z, seed, big = 1, kind = null, guard = null) {
  const sp = kind || speciesOf(seed), y = H(x, z), r = rnd01(seed), r2 = rnd01(seed + 'b');
  if (sp === 'tre' && !qhOn()) { bamboo(B, x, y, z, seed, big); solidC(x, z, 0.8 * big); guard?.mark(x, z, 1.4 * big); return; }
  const T = TREE_SP[sp], grow = big > 1 ? 1 + (big - 1) * 0.45 : big;
  const ht = (T.h[0] + (T.h[1] - T.h[0]) * r) * grow * (0.92 + 0.16 * r2), wd = ht * T.w * (0.9 + 0.2 * rnd01(seed + 'w'));
  B.trees.push({ sp, x, y: y - 0.05, z, ry: r * 6.283, ht, wd, tone: 0.92 + 0.16 * rnd01(seed + 't') });
  solidC(x, z, 0.35 * Math.max(1, grow));
  guard?.mark(x, z, 1.35 * Math.max(1, grow));
}

const BAMBOO = (() => {
  const culm = new THREE.CylinderGeometry(0.045, 0.06, 1, 5, 24, true); culm.translate(0, 0.5, 0);
  const P = culm.attributes.position, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), node = Math.round(y * 24) % 2 === 0; col.set(node ? [0.36, 0.42, 0.2] : [0.46 + 0.1 * y, 0.58 + 0.05 * y, 0.24], i * 3); }
  culm.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const tex = makeCanvasTex(128, 128, (q) => {
    const rr = (k) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v); };
    for (let k = 0; k < 28; k++) {
      const a = -Math.PI / 2 + (rr(k) - 0.5) * 2.8, len = 30 + rr(k + 7) * 28, x0 = 64 + (rr(k + 3) - 0.5) * 44, y0 = 48 + (rr(k + 5) - 0.5) * 64;
      q.save(); q.translate(x0, y0); q.rotate(a); q.fillStyle = ['#5f8a34', '#4e7a2c', '#6e9a3e', '#7aa648', '#476e2a'][k % 5];
      q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(len * 0.45, -5, len, 0); q.quadraticCurveTo(len * 0.45, 5, 0, 0); q.fill(); q.restore();
    }
  }, { repeat: false });
  const quads = []; for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(1, 1); g.rotateY(k * Math.PI / 3); quads.push(g); }
  const leaf = mergeGeometries(quads);
  const pos = leaf.attributes.position, nrm = leaf.attributes.normal;
  for (let i = 0; i < nrm.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), l = Math.hypot(x, y + 0.4, z) || 1; nrm.setXYZ(i, x / l, (y + 0.4) / l, z / l); }
  leaf.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3));
  return { culm, leaf, mat: windMat(1.3, { map: tex, alphaTest: 0.5 }) };
})();
function bamboo(B, x, y, z, seed, big) {
  const n = 7 + (hash(seed) % 6), r0 = rnd01(seed) * 6;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39 + r0, d = 0.2 + 0.6 * rnd01(seed + i), h = (6 + 4 * rnd01(seed + 'h' + i)) * big, sx = x + Math.cos(a) * d, sz = z + Math.sin(a) * d;
    B.add(BAMBOO.culm, TREE_MAT.base, sx, y, sz, a, 1, h, 1, ['#ffffff', '#e8f0d8', '#d8e4c0'][i % 3]);
    const nl = 3 + (hash(seed + 'l' + i) % 3);
    for (let k = 0; k < nl; k++) { const t = 0.55 + 0.42 * (k / nl), la = a + k * 2.1, o = 0.25 + 0.2 * (k % 2); B.add(BAMBOO.leaf, BAMBOO.mat, sx + Math.cos(la) * o, y + h * t, sz + Math.sin(la) * o, la, 1.5, 1.3, 1.5, ['#ffffff', '#e2ecd0', '#f2f6e2'][k % 3]); }
  }
}

const TM = new THREE.Matrix4(), CM = new THREE.Matrix4(), CP = new THREE.Vector3(), CQ = new THREE.Quaternion(), CE = new THREE.Euler(), CS = new THREE.Vector3();
function treeSet(list, near, shadow) {
  const bySp = new Map();
  for (const t of list) { let l = bySp.get(t.sp); if (!l) bySp.set(t.sp, (l = [])); l.push(t); }
  const sets = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), c = new THREE.Color();
  const E = { px: 0, pz: 0, lx: Infinity, lz: Infinity, at: 0, k: 1 };
  for (const [sp, l] of bySp) {
    const mats = new Float32Array(l.length * 16), cols = new Float32Array(l.length * 3);
    l.forEach((t, i) => { m4.compose(P.set(t.x, t.y, t.z), q.setFromAxisAngle(up, t.ry), S.set(t.wd, t.ht, t.wd)).toArray(mats, i * 16); c.setRGB(t.tone, t.tone, t.tone).toArray(cols, i * 3); });
    const S0 = { l, mats, cols, ims: null, card: null, cards: null, tones: l.map((t) => t.tone) };
    sets.push(S0);
    Promise.all(TREE_TIERS.map(([, suf]) => treeGeo(sp, suf))).then((geos) => {
      const mat = spMat(sp).body, ims = [];
      TREE_TIERS.forEach(([tier], j) => {
        const geo = geos[j] || geos[1] || geos[2]; if (!geo) return ims.push(null);
        const im = new THREE.InstancedMesh(geo, mat, l.length); im.count = 0; im.frustumCulled = false; im.visible = false;
        im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(l.length * 3), 3);
        im.castShadow = shadow && tier !== 'far'; im.receiveShadow = true; im.onBeforeRender = tickWind; im.name = `tree:${sp}:${tier}`;
        near.add(im); ims.push(im);
      });
      const cd = geos[0]?.userData.cards;
      if (CARD_SP.has(sp) && cd && cd.pos.length) {
        const n = Math.min(l.length, 40) * (cd.pos.length / 3);
        const im = new THREE.InstancedMesh(CARD.geo, spMat(sp).card, n); im.count = 0; im.frustumCulled = false; im.visible = false;
        im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.receiveShadow = true; im.onBeforeRender = tickWind; im.name = `tree:${sp}:card`;
        near.add(im); S0.card = im; S0.cards = cd;
      }
      S0.ims = ims; E.lx = Infinity; E.assign(E.px, E.pz, E.k);
    });
  }
  E.assign = (px, pz, k = 1) => {
    E.px = px; E.pz = pz; E.k = k; applySeason();
    const now = performance.now();
    if (Math.hypot(px - E.lx, pz - E.lz) < 6 || now - E.at < 330) return;
    E.lx = px; E.lz = pz; E.at = now;
    const R = TREE_TIERS.map(([, , r]) => r * k);
    for (const S0 of sets) {
      if (!S0.ims) continue;
      const n = TREE_TIERS.map(() => 0);
      S0.l.forEach((t, i) => {
        const d = Math.hypot(t.x - px, t.z - pz); let j = 0; while (j < R.length && d >= R[j]) j++;
        const im = S0.ims[j]; if (!im) return;
        im.instanceMatrix.array.set(S0.mats.subarray(i * 16, i * 16 + 16), n[j] * 16); im.instanceColor.array.set(S0.cols.subarray(i * 3, i * 3 + 3), n[j] * 3); n[j]++;
      });
      S0.ims.forEach((im, j) => { if (!im) return; im.count = n[j]; im.visible = n[j] > 0; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; });
      if (S0.card) {
        const im = S0.card, cd = S0.cards, K = cd.pos.length / 3, cap = im.instanceMatrix.count; let c = 0;
        S0.l.forEach((t, i) => {
          if (c + K > cap || Math.hypot(t.x - px, t.z - pz) >= R[1]) return;
          TM.fromArray(S0.mats, i * 16);
          for (let k = 0; k < K; k++) {
            CP.set(cd.pos[k * 3], cd.pos[k * 3 + 1], cd.pos[k * 3 + 2]).applyMatrix4(TM);
            const h = (i * 31 + k * 17) % 97 / 97, sc = t.ht * (0.13 + 0.06 * h);
            CQ.setFromEuler(CE.set((h - 0.5) * 0.6, h * 6.283 + k, (0.5 - h) * 0.4));
            CM.compose(CP, CQ, CS.set(sc, sc, sc)).toArray(im.instanceMatrix.array, c * 16);
            const tone = S0.tones[i] * (0.85 + 0.3 * h); im.instanceColor.array.set([cd.col[k * 3] * tone, cd.col[k * 3 + 1] * tone, cd.col[k * 3 + 2] * tone], c * 3); c++;
          }
        });
        im.count = c; im.visible = c > 0; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
      }
    }
  };
  return E;
}

// --- Bộ kiểm tra chống chắn cửa, quầy tương tác, lối dân phố, công trình & chồng đồ nội ô -------------------
function makePlaceGuard(C, houses, kiosks) {
  const circles = [];
  const obbs = [];
  const segs = [];

  const mark = (x, z, r) => circles.push({ x, z, r });
  const markObb = (x, z, hw, hd, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    obbs.push({ x, z, hw, hd, c, s, R: Math.hypot(hw, hd) });
  };
  const markSeg = (ax, az, bx, bz, r) => segs.push({ ax, az, bx, bz, r });

  // Nhà phố + khoảng trống trước cửa mọi nhà
  for (const h of houses) {
    const nx = Math.sin(h.ry), nz = Math.cos(h.ry);
    markObb(h.x, h.z, h.f * 0.5 + 0.25, h.d * 0.5 + 0.25, h.ry);
    mark(h.x + nx * (h.hd + 1.15), h.z + nz * (h.hd + 1.15), 2.75);
  }
  // Quầy tương tác + hốc đứng + hành lang tiếp cận (giữ chính xác OBB thân quầy để đôn 2 bên vẫn đặt gọn)
  for (const k of kiosks || []) {
    const c = Math.cos(k.ry), s = Math.sin(k.ry);
    markObb(k.x, k.z, KIOSK.hw + 0.08, KIOSK.hd + 0.08, k.ry);
    markObb(k.stand.x, k.stand.z, 0.72, 0.60, k.ry);
    markSeg(k.stand.x, k.stand.z, k.end.x, k.end.z, 0.78);
    // Mặt trước hốc dịch vụ gần quầy
    mark(k.x + s * 1.15, k.z + c * 1.15, 0.72);
  }
  // Lộ trình đi bộ của dân phố đi qua ô này
  const pad = 16;
  for (const sg of walkerSegs()) {
    if (sg.x1 < C.x0 - pad || sg.x0 > C.x1 + pad || sg.z1 < C.z0 - pad || sg.z0 > C.z1 + pad) continue;
    markSeg(sg.ax, sg.az, sg.bx, sg.bz, 1.1);
  }
  // Ga xe ngựa, điểm hồi sinh, công trình mốc, cầu
  for (const st of L.stations()) {
    if (st.x < C.x0 - 20 || st.x > C.x1 + 20 || st.z < C.z0 - 20 || st.z > C.z1 + 20) continue;
    mark(st.x, st.z, 13.0);
  }
  for (const sp of L.spawnPoints()) {
    if (sp.x < C.x0 - 10 || sp.x > C.x1 + 10 || sp.z < C.z0 - 10 || sp.z > C.z1 + 10) continue;
    mark(sp.x, sp.z, 4.5);
  }
  for (const m of L.landmarks()) {
    if (!m.w) continue;
    if (m.x < C.x0 - 50 || m.x > C.x1 + 50 || m.z < C.z0 - 50 || m.z > C.z1 + 50) continue;
    const ry = m.door ? Math.atan2(m.door.x - m.x, m.door.z - m.z) : (m.ry || 0);
    markObb(m.x, m.z, m.w / 2 + 2.8, m.d / 2 + 2.8, ry);
    if (m.door) mark(m.door.x, m.door.z, 13.0);
  }
  for (const b of C.bridges) {
    markObb(b.x, b.z, b.L + 16, b.W / 2 + 5.5, Math.atan2(-b.az, b.ax));
  }

  function ok(x, z, r = 0.6, { ignoreRoad = null, checkCross = false } = {}) {
    if (inPhuPlot(x, z) || octMax(x, z) > L.CITY.A - 18 || octMax(x, z) < L.CITY.SONMON_A + 8) return false;
    if (isWater(x, z, 3.0)) return false;
    if (checkCross && nearCross(C, x, z, ignoreRoad)) return false;
    for (let i = 0; i < circles.length; i++) {
      const q = circles[i], rr = q.r + r;
      const dx = x - q.x, dz = z - q.z;
      if (dx * dx + dz * dz < rr * rr) return false;
    }
    for (let i = 0; i < obbs.length; i++) {
      const o = obbs[i], dx = x - o.x, dz = z - o.z;
      if (Math.abs(dx) > o.R + r || Math.abs(dz) > o.R + r) continue;
      const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
      const ax = Math.max(0, Math.abs(lx) - o.hw), az = Math.max(0, Math.abs(lz) - o.hd);
      if (ax * ax + az * az < r * r) return false;
    }
    for (let i = 0; i < segs.length; i++) {
      const sg = segs[i];
      if (segDist2D(x, z, sg.ax, sg.az, sg.bx, sg.bz) < sg.r + r) return false;
    }
    return true;
  }

  return { ok, mark, markObb, markSeg };
}

/** Xây dải bó vỉa đá vát cạnh (mặt cắt hình thang) dọc mép đa giác kín — gom vào 1 BufferGeometry theo ô */
function addCurbLoop(buf, poly, yLift = 0.03) {
  const n = poly.length;
  if (n < 3) return;
  let cx = 0, cz = 0;
  for (const p of poly) { cx += p.x; cz += p.z; }
  cx /= n; cz /= n;
  const wBot = 0.54, wTop = 0.36, hCurb = 0.11;
  const pushQuad = (a, b, c, d, u0, u1, v0, v1) => {
    const base = buf.pos.length / 3;
    buf.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    buf.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len < 0.5) continue;
    let nx = -dz / len, nz = dx / len;
    // Hướng pháp tuyến vào trong đa giác
    if ((cx - a.x) * nx + (cz - a.z) * nz < 0) { nx = -nx; nz = -nz; }
    const ya = H(a.x, a.z) + yLift, yb = H(b.x, b.z) + yLift;
    const u1 = len / SPAN.marble;
    const oBotA = [a.x - nx * (wBot * 0.5), ya, a.z - nz * (wBot * 0.5)];
    const oBotB = [b.x - nx * (wBot * 0.5), yb, b.z - nz * (wBot * 0.5)];
    const oTopA = [a.x - nx * (wTop * 0.5), ya + hCurb, a.z - nz * (wTop * 0.5)];
    const oTopB = [b.x - nx * (wTop * 0.5), yb + hCurb, b.z - nz * (wTop * 0.5)];
    const iTopA = [a.x + nx * (wTop * 0.5), ya + hCurb, a.z + nz * (wTop * 0.5)];
    const iTopB = [b.x + nx * (wTop * 0.5), yb + hCurb, b.z + nz * (wTop * 0.5)];
    const iBotA = [a.x + nx * (wBot * 0.5), ya, a.z + nz * (wBot * 0.5)];
    const iBotB = [b.x + nx * (wBot * 0.5), yb, b.z + nz * (wBot * 0.5)];
    // Mặt vát ngoài, mặt trên phẳng, mặt vát trong (hướng mặt lên / ra ngoài)
    pushQuad(oBotA, oBotB, oTopB, oTopA, 0, u1, 0, 0.16);
    pushQuad(oTopA, oTopB, iTopB, iTopA, 0, u1, 0.16, 0.42);
    pushQuad(iTopA, iTopB, iBotB, iBotA, 0, u1, 0.42, 0.58);
  }
}

/** Ghi 1 đa giác lát phẳng 4 đỉnh có UV theo mét thế giới */
function pushWorldQuad(buf, P, yLift, toneHex, span, seedTag = '') {
  const b0 = buf.pos.length / 3, cc = new THREE.Color();
  for (const q of P) {
    buf.pos.push(q.x, H(q.x, q.z) + yLift, q.z);
    buf.uv.push(q.x / span, q.z / span);
    cc.set(toneHex).multiplyScalar(0.95 + 0.08 * rnd01(`${seedTag}|${q.x}|${q.z}`));
    buf.col.push(cc.r, cc.g, cc.b);
    if (buf.mep) for (let k = 0; k < 4; k++) { const a = P[k], b = P[(k + 1) % 4], ex = b.x - a.x, ez = b.z - a.z; buf.mep.push(Math.abs((q.x - a.x) * ez - (q.z - a.z) * ex) / (Math.hypot(ex, ez) || 1)); } // khoảng cách tới bốn cạnh (viền gạch, mép lấn cỏ — quanghoc/lat.js)
  }
  const cr = (P[1].x - P[0].x) * (P[2].z - P[0].z) - (P[1].z - P[0].z) * (P[2].x - P[0].x);
  if (cr < 0) buf.idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
  else buf.idx.push(b0, b0 + 2, b0 + 1, b0, b0 + 3, b0 + 2);
}

/** Đình mở quảng trường phường: nền + bậc thang đi lên được, chỉ cột + lan can biên + má bậc đặc (không bít ruột đình!) */
function stampOpenWardPavilion(cx, cy, cz, ry, info) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const toW = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
  platAt(cx, cz, info.PW, info.PD, ry, cy + info.ph);
  const ci = Math.floor(info.bays.length / 2), sw = info.bays[ci], scx = (info.xs[ci] + info.xs[ci + 1]) / 2;
  const n = Math.max(2, Math.round(info.ph / 0.16)), rise = info.ph / n, run = 0.34, zE = info.PD / 2;
  for (let i = 0; i < n; i++) {
    const [wx, wz] = toW(scx, zE + run * (n - i - 0.5));
    platAt(wx, wz, sw, run + 0.08, ry, cy + rise * (i + 1));
  }
  for (const sx of [-1, 1]) {
    const [wx, wz] = toW(scx + sx * (sw / 2 + 0.25), zE + (n * run) / 2);
    solidO(wx, wz, 0.28, (n * run) / 2, ry);
    tallAt(wx, wz, 0.28, (n * run) / 2, ry, cy + info.ph * 0.75);
  }
  const colR = Math.max(0.36, info.colD * 0.65), zF = info.D / 2, zB = -info.D / 2;
  const putCol = (lx, lz) => {
    const [wx, wz] = toW(lx, lz);
    solidC(wx, wz, colR);
    tallAt(wx, wz, colR, colR, ry, cy + info.top);
  };
  for (const lx of info.xs) for (const lz of [zF, zB]) putCol(lx, lz);
  const stepZ = Math.max(3.6, info.D / Math.max(2, Math.round(info.D / 5.5)));
  for (const lx of [info.xs[0], info.xs[info.xs.length - 1]]) {
    for (let lz = zB + 4.5; lz < zF - 2; lz += stepZ) {
      if (Math.abs(lz - zF) >= 1.5 && Math.abs(lz - zB) >= 1.5) putCol(lx, lz);
    }
  }
  const railTop = cy + info.ph + 1.0;
  const putRail = (lx, lz, hw, hd) => {
    if (hw <= 0.05 || hd <= 0.05) return;
    const [wx, wz] = toW(lx, lz);
    solidO(wx, wz, hw, hd, ry);
    tallAt(wx, wz, hw, hd, ry, railTop);
  };
  putRail(0, zB, info.W / 2, 0.26);
  putRail(info.xs[0], 0, 0.26, info.D / 2);
  putRail(info.xs[info.xs.length - 1], 0, 0.26, info.D / 2);
  const leftW = -sw / 2 - info.xs[0], rightW = info.xs[info.xs.length - 1] - sw / 2;
  if (leftW > 0.2) putRail((info.xs[0] - sw / 2) / 2, zF, leftW / 2, 0.26);
  if (rightW > 0.2) putRail((sw / 2 + info.xs[info.xs.length - 1]) / 2, zF, rightW / 2, 0.26);
}

/** Đăng ký các băng ghế美人靠 quanh lòng đình phường mở (không chặn lối vào giữa, mỗi băng 3 chỗ) */
function registerWardPavilionBenches(cellId, cx, cy, cz, ry, info, nextIdx) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const toW = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
  const floorY = cy + info.ph;
  const zB = -info.D / 2;
  const xL = info.xs[0], xR = info.xs[info.xs.length - 1];
  const bays = [
    // Gian hậu giữa + 2 gian hậu bên (hướng nhìn +Z vào lòng đình)
    [0, zB + 0.30, ry, Math.min(2.8, info.bays[1] - 1.0)],
    [(info.xs[0] + info.xs[1]) * 0.5, zB + 0.30, ry, Math.min(2.2, info.bays[0] - 0.9)],
    [(info.xs[2] + info.xs[3]) * 0.5, zB + 0.30, ry, Math.min(2.2, info.bays[2] - 0.9)],
    // Hai gian hông trái / phải (giữa cột góc sau và cột giữa hông)
    [xL + 0.30, zB + 2.2, ry + Math.PI / 2, 2.2],
    [xR - 0.30, zB + 2.2, ry - Math.PI / 2, 2.2],
  ];
  for (const [lx, lz, facing, width] of bays) {
    if (width < 1.35) continue;
    const [bx, bz] = toW(lx, lz);
    const idx = nextIdx();
    registerBench({
      id: `cell:${cellId}:p${idx}`,
      label: 'Ghế đình',
      pose: 'bench',
      capacity: 3,
      width,
      seatY: 0.46,
      cx: bx,
      cy: floorY,
      cz: bz,
      facing,
      standOffset: 0.78,
      scope: `cell:${cellId}`,
      mmoKey: `cp_${cellId}_${idx}`,
    });
  }
}

/** vườn sau nhà: luống rau đất có texture, cây ăn quả, kho gỗ-ngói PBR — chừa bán kính `keep` quanh tâm */
function garden(B, M, P, ct, cx, cz, low, keep, guard) {
  const xs = P.map((p) => p.x), zs = P.map((p) => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const ry = Math.atan2(P[1].x - P[0].x, P[1].z - P[0].z), step = low ? 15 : 11;
  let k = 0;
  for (let gx = x0 + step / 2; gx < x1; gx += step) for (let gz = z0 + step / 2; gz < z1; gz += step) {
    const sd = `${ct.block}|${k++}`, jx = gx + (rnd01(sd + 'x') - 0.5) * step * 0.6, jz = gz + (rnd01(sd + 'z') - 0.5) * step * 0.6;
    if (!insideQuad(P, jx, jz) || Math.hypot(jx - cx, jz - cz) < keep) continue;
    const r = rnd01(sd);
    if (r < 0.42) {
      if (!guard || guard.ok(jx, jz, 0.9)) tree(B, jx, jz, sd, ct.villa ? 1.15 : 0.95, null, guard);
    } else if (r < 0.78) {
      B.add(G.plane, M.gardenBed, jx, H(jx, jz) + 0.045, jz, ry, 3.5 + 3 * rnd01(sd + 'w'), 1, 6 + 4 * rnd01(sd + 'd'),
        ['#627d3b', '#526d33', '#7c6c42', '#6c7c42', '#897a56'][hash(sd) % 5], true);
    } else if (r < 0.88 && !low) {
      const w = 2.4 + 1.2 * rnd01(sd + 's'), sy = H(jx, jz);
      if (guard && !guard.ok(jx, jz, w * 0.55)) continue;
      B.add(G.shedBody, M.shedPlaster, jx, sy, jz, ry, w, 2.2, w * 0.8);
      B.add(G.shedRoof, M.wallTile, jx, sy, jz, ry, w, 2.2, w * 0.8);
      solidO(jx, jz, w / 2, w * 0.4, ry);
      tallAt(jx, jz, w / 2, w * 0.4, ry, sy + 3.1);
      guard?.markObb(jx, jz, w / 2 + 0.4, w * 0.4 + 0.4, ry);
    }
  }
}

/** sạp chợ đa cấu kiện PBR (chân đá + cột gỗ không kéo giãn + mái vải có riềm + quầy gỗ + ≥ 3 cụm hàng + đèn treo phát sáng) */
function placeCraftedStall(B, M, x, z, ry, sd, { width, depth = 2.0, attached = false, guard = null }) {
  const y = H(x, z), c = Math.cos(ry), s = Math.sin(ry);
  const toW = (lx, lz) => [x + c * lx + s * lz, z - s * lx + c * lz];
  const cloth = CANOPY_COLS[hash(sd) % CANOPY_COLS.length];

  // Mái vải dập sóng có riềm + khung xà rui gỗ
  B.add(G.canopyCloth, M.canopyCloth, x, y, z, ry, width, 1, depth, cloth);
  B.add(G.canopyBeam, M.beamTimber, x, y, z, ry, width, 1, depth);

  // Cột gỗ trên chân tảng đá (không kéo giãn theo chiều rộng sạp!)
  const pxOff = width * 0.5 - 0.14;
  for (const sx of [-pxOff, pxOff]) {
    const [fx, fz] = toW(sx, depth - 0.12);
    B.add(G.stallPostStone, M.stone, fx, y, fz, ry, 1, 1, 1);
    B.add(G.stallPostWood, M.stallTimber, fx, y, fz, ry, 1, 1, 1);
    if (attached) {
      const [bx, bz] = toW(sx, 0.02);
      B.add(G.stallWallCorbel, M.stallTimber, bx, y, bz, ry, 1, 1, 1);
    } else {
      const [bx, bz] = toW(sx, 0.14);
      B.add(G.stallPostStone, M.stone, bx, y, bz, ry, 1, 1, 1);
      B.add(G.stallPostWood, M.stallTimber, bx, y, bz, ry, 1, 1, 1);
    }
  }

  // Quầy gỗ khung đóng ván đặt sâu đúng vị trí quầy
  const counterZ = attached ? depth * 0.58 : depth * 0.52;
  const [kx, kz] = toW(0, counterZ);
  B.add(G.counterFrame, M.counterTimber, kx, y, kz, ry, Math.max(1.2, width - 0.34), 1, 1);

  // 2–3 cụm hàng đa vật thể (chum gốm / thúng mây / cuộn lụa) đặt không kéo giãn trên mặt quầy y + 0.90 m
  const nGoods = Math.max(2, Math.min(3, Math.floor((width - 0.5) / 0.92)));
  const goodsGeos = [G.goods0, G.goods1, G.goods2];
  for (let i = 0; i < nGoods; i++) {
    const lx = nGoods === 1 ? 0 : ((i + 0.5) / nGoods - 0.5) * (width - 0.72);
    const [gx, gz] = toW(lx, counterZ + 0.02);
    const gGeo = goodsGeos[(hash(`${sd}:g${i}`) + i) % 3];
    const tint = GOODS_TINTS[hash(`${sd}:t${i}`) % GOODS_TINTS.length];
    const yawOff = (rnd01(`${sd}:r${i}`) - 0.5) * 0.16;
    B.add(gGeo, M.goodsMat, gx, y + 0.90, gz, ry + yawOff, 1, 1, 1, tint);
  }

  // Đèn lồng cung đình nhỏ phát sáng treo dưới mép hiên trước
  const lanSide = (hash(`${sd}:ln`) & 1) ? 1 : -1;
  const [lx, lz] = toW(lanSide * (width * 0.5 - 0.36), depth - 0.18);
  B.add(G.hangLanternFrame, M.lacquerTrim, lx, y + 1.98, lz, ry, 0.78, 0.78, 0.78);
  B.add(G.hangLanternGlow, M.glowSilk, lx, y + 1.98, lz, ry, 0.78, 0.78, 0.78);
  if (qhOn()) lightAt(lx, y + 1.9, lz, { color: '#ffa04a', power: attached ? 0.45 : 0.75 }); // Quang Học: đèn quầy hắt xuống nền chợ (bản cũ chỉ có 6–16 đèn điểm nên không đăng ký)

  if (attached) {
    const scx = x + s * 0.95, scz = z + c * 0.95;
    solidO(scx, scz, width * 0.45, 0.5, ry);
    tallAt(scx, scz, width * 0.45, 0.5, ry, y + 2.6);
    guard?.markObb(scx, scz, width * 0.48 + 0.25, 0.65, ry);
  } else {
    const cx = x + s * (depth * 0.5), cz = z + c * (depth * 0.5);
    solidO(cx, cz, width / 2, depth * 0.5, ry);
    tallAt(cx, cz, width / 2, depth * 0.5, ry, y + 2.7);
    guard?.markObb(cx, cz, width / 2 + 0.35, depth * 0.5 + 0.35, ry);
  }
}

function stall(B, M, x, z, ry, sd, guard = null) {
  placeCraftedStall(B, M, x, z, ry, sd, { width: stallWidth(sd), depth: 2.0, attached: false, guard });
}
function market(B, M, P, seed, avoid, low, guard) {
  marketDressSlots(P, seed, avoid, low, (x, z, ry, sd) => stall(B, M, x, z, ry, sd, guard));
}
function ring(B, P, cx, cz, step, seed, big = 1, kind = null, guard = null) {
  perimeterSlots(P, cx, cz, step, 3, 0.5, (x, z, i, k) => {
    if (!guard || guard.ok(x, z, 0.8)) tree(B, x, z, `${seed}|${i}|${k}`, big, kind, guard);
  });
}

/** Kiểm tra 1 điểm đầu dây đèn có tựa vào mặt tiền nhà phố nào trong ô không */
function supportedByHouse(x, z, houses) {
  for (let i = 0; i < houses.length; i++) {
    const h = houses[i];
    const dx = x - h.x, dz = z - h.z;
    const R = Math.hypot(h.f * 0.5, h.d * 0.5) + 1.25;
    if (Math.abs(dx) > R || Math.abs(dz) > R) continue;
    const c = Math.cos(h.ry), s = Math.sin(h.ry);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) <= h.f * 0.5 + 0.9 && Math.abs(lz) <= h.d * 0.5 + 1.15) return true;
  }
  return false;
}

/** dựng đồ phố của một ô 256 m */
function buildCell(id, low, kiosks) {
  const C = L.cell(id); if (!C) return null;
  const M = getMats();
  const grp = new THREE.Group(); grp.name = `dress:${id}`;
  const mid = new THREE.Group(); mid.name = 'mid'; grp.add(mid); grp.userData.mid = mid;
  const near = new THREE.Group(); near.name = 'near'; grp.add(near); grp.userData.near = near;
  const B = batch(), models = [], streetProps = [];
  const houses = housesOfCell(id);
  const DIST = new Map(C.houses.map((q) => [q.id, q.district]));
  const guard = makePlaceGuard(C, houses, kiosks);

  // Bộ đếm chỉ số ghế theo ô (b = ghế dài phố, s = đôn phố, p = ghế đình phường)
  let benchIdx = 0, stoolIdx = 0, pavBenchIdx = 0;
  const addStreetProp = (name, x, y, z, ry = 0, tierOrNear = 'near', s = 1) => {
    const tier = streetPropTier(name, tierOrNear);
    streetProps.push({ name, x, y, z, ry, s, tier, near: tier === 'near' });
  };
  const placeBench = (cx, cz, facing, variant, { nearOnly = true } = {}) => {
    const y = H(cx, cz);
    const v = ((variant % 3) + 3) % 3;
    const idx = benchIdx++;
    const label = v === 1 ? 'Ghế đá' : 'Ghế gỗ';
    addStreetProp(`street_bench_${v}`, cx, y, cz, facing, nearOnly ? 'near' : 'mid', 1);
    solidO(cx, cz, 1.0, 0.28, facing);
    tallAt(cx, cz, 1.0, 0.28, facing, y + (v === 1 ? 0.46 : 0.94));
    registerBench({
      id: `cell:${id}:b${idx}`,
      label,
      pose: 'bench',
      capacity: 3,
      width: 2.0,
      seatY: 0.45,
      cx,
      cy: y,
      cz,
      facing,
      standOffset: 0.9,
      scope: `cell:${id}`,
      mmoKey: `cb_${id}_${idx}`,
    });
    guard.markObb(cx, cz, 1.25, 0.55, facing);
  };
  const placeStool = (x, z, facing, variant) => {
    const y = H(x, z);
    const v = ((variant % 3) + 3) % 3;
    const idx = stoolIdx++;
    const label = v === 0 ? 'Đôn gỗ' : (v === 1 ? 'Đôn đá' : 'Đôn gốm');
    addStreetProp(`street_stool_${v}`, x, y, z, facing, 'near', 1);
    solidC(x, z, 0.24);
    tallAt(x, z, 0.24, 0.24, facing, y + 0.46);
    registerSingleSeat({
      id: `cell:${id}:s${idx}`,
      label,
      pose: 'chair',
      seatY: 0.45,
      x,
      y,
      z,
      facing,
      standOffset: 0.78,
      scope: `cell:${id}`,
      mmoKey: `cs_${id}_${idx}`,
    });
    guard.mark(x, z, 0.58);
  };
  const placePlanter = (x, z, facing, variant) => {
    const y = H(x, z);
    const v = ((variant % 3) + 3) % 3;
    addStreetProp(`street_planter_${v}`, x, y, z, facing, 'near', 1);
    const r = v === 0 ? 0.60 : (v === 1 ? 0.48 : 0.22);
    const h = v === 0 ? 0.65 : (v === 1 ? 0.70 : 0.95);
    solidC(x, z, r);
    tallAt(x, z, r, r, facing, y + h);
    guard.mark(x, z, r + 0.35);
  };
  const placeWell = (x, z, ry, variant) => {
    const y = H(x, z);
    const v = ((variant % 3) + 3) % 3;
    addStreetProp(`street_well_${v}`, x, y, z, ry, 'mid', 1);
    solidC(x, z, 1.0);
    tallAt(x, z, 1.0, 1.0, ry, y + (v === 0 ? 2.6 : (v === 1 ? 2.1 : 2.4)));
    guard.mark(x, z, 1.55);
  };
  const placeStoneLamp = (x, z, ry, { scale = 0.85, lit = false } = {}) => {
    const y = H(x, z);
    addStreetProp('street_lamp_1', x, y, z, ry, 'mid', scale);
    const r = 0.46 * scale;
    solidC(x, z, r);
    tallAt(x, z, r, r, ry, y + 3.6 * scale);
    if (lit) lightAt(x, y + 2.65 * scale, z, { color: '#ffae56', power: 0.95 });
    guard.mark(x, z, r + 0.45);
  };

  // Bộ đệm lưới bề mặt lát đá / gạch theo mét thế giới + bó vỉa đá vát cạnh (1 draw call / loại / ô)
  const plazaBuf = { pos: [], uv: [], col: [], idx: [] };
  const courtBuf = { pos: [], uv: [], col: [], idx: [], mep: qhOn() ? [] : null };
  const curbBuf = { pos: [], uv: [], idx: [] };

  // 1) nền lô lát đá lặp theo mét (triplanar 426 px/m) · biển hiệu tay đỡ gỗ · mái hiên + sạp đa cấu kiện
  for (const h of houses) {
    const nx = Math.sin(h.ry), nz = Math.cos(h.ry), tx = Math.cos(h.ry), tz = -Math.sin(h.ry);
    const ext = (h.setback || 0) + 1.6, y = H(h.x, h.z) + 0.03;
    const dist = String(DIST.get(h.key) || 'noi').split('-')[0];
    const pv = PAVE[dist] || PAVE.ngoai, tone = 0.93 + 0.10 * rnd01(`${h.key}|pv`);
    B.add(G.plane, M.pave, h.x + nx * ext / 2, y, h.z + nz * ext / 2, h.ry, h.f + 0.3, 1, h.d + ext,
      new THREE.Color(pv).multiplyScalar(tone).getStyle(), false);
    if (h.use === 'shop' || h.use === 'fortune') {
      const col = TRADE[h.type] || (h.use === 'fortune' ? '#5a2a7a' : '#7a2a20');
      const side = (hash(h.key) & 1) ? 1 : -1;
      // Tay đỡ biển hiệu neo trực tiếp sát mặt tiền nhà (h.hd - 0.04) vươn ra phố — không bao giờ bay lơ lửng
      const fx = h.x + nx * (h.hd - 0.04) + tx * side * (h.f * 0.5 - 0.62);
      const fz = h.z + nz * (h.hd - 0.04) + tz * side * (h.f * 0.5 - 0.62);
      B.add(G.signBracket, M.stallTimber, fx, y + 3.15, fz, h.ry, 1, 1, 1);
      B.add(G.signBoard, M.signBoard, fx, y + 3.15, fz, h.ry, 1, 1, 1, col);
      if (!low && hash(`${h.key}|aw`) % 4 === 0 && h.f >= 5.5) {
        const ax = h.x + nx * h.hd, az = h.z + nz * h.hd, w = Math.min(h.f - 1, 4.2);
        placeCraftedStall(B, M, ax, az, h.ry, h.key, { width: w, depth: 1.5, attached: true, guard });
      }
    }
  }

  // 2) tường rào mũ ngói PBR ở khe giữa các nhóm nhà (§3.3)
  for (const g of C.gaps) {
    if (inPhuPlot(g.x, g.z)) continue;
    const ry = Math.atan2(g.nx, g.nz), y = H(g.x, g.z), gw = g.w + 0.5;
    B.add(G.wallPlinth, M.wallPlinth, g.x, y, g.z, ry, gw, 1, 1, null, false);
    B.add(G.wallBody, M.wallPlaster, g.x, y, g.z, ry, gw, 1, 1, null, false);
    B.add(G.wallCap, M.wallTile, g.x, y, g.z, ry, gw, 1, 1, null, false);
    solidO(g.x, g.z, g.w / 2 + 0.2, 0.3, ry);
    tallAt(g.x, g.z, g.w / 2 + 0.2, 0.3, ry, y + 2.55);
    guard.markObb(g.x, g.z, g.w / 2 + 0.45, 0.65, ry);
    if (!low && hash(`${g.x},${g.z}`) % 3 === 0) {
      tree(B, g.x - g.nx * 2.2, g.z - g.nz * 2.2, `gap${g.x},${g.z}`, 0.8,
        speciesOf(`gap${g.x},${g.z}`, [['tre', 0.55], ['dao', 0.25], ['anhdao', 0.2]]), guard);
    }
  }

  // 3) sân góc: cây + đèn đá thạch đăng lung (street_lamp_1 phát sáng đêm)
  for (const s of C.gardens) {
    if (inPhuPlot(s.x, s.z)) continue;
    tree(B, s.x, s.z, `gd${s.x},${s.z}`, 1,
      speciesOf(`gd${s.x},${s.z}`, [['anhdao', 0.3], ['phong', 0.25], ['tung', 0.25], ['dao', 0.2]]), guard);
    const lx = s.x + s.nx * 3, lz = s.z + s.nz * 3;
    const lry = Math.atan2(s.nx, s.nz);
    placeStoneLamp(lx, lz, lry, { scale: 0.82, lit: (hash(`gl${lx},${lz}`) % 2 === 0), isNear: true });
  }

  // 4) sân trong (gạch lát theo mét + giếng rỗng + đèn đá + ghế vườn) · quảng trường phường (đình mở, bài lâu thủ tục, đá lát + bó vỉa)
  for (const ct of C.courts) {
    if (ct.poly.some((p) => inPhuPlot(p.x, p.z))) continue;
    const P = ct.poly;
    pushWorldQuad(courtBuf, P, 0.025, ct.villa ? '#8ea672' : '#aba88e', SPAN.brick, ct.block);
    const cx = P.reduce((a, p) => a + p.x, 0) / 4, cz = P.reduce((a, p) => a + p.z, 0) / 4;
    if (ct.square) {
      const ward = L.wards().find((w) => w.id === ct.ward);
      const face = ct.passes[0] ? Math.atan2(ct.passes[0].nx, ct.passes[0].nz) : 0;
      const cy = H(cx, cz), c1 = Math.cos(face), s1 = Math.sin(face);
      const toW = (lx, lz) => [cx + lx * c1 + lz * s1, cz - lx * s1 + lz * c1];

      // Đình phường mở thủ tục (archcity/landmarks.js: đi bậc thang vào lòng đình, ngồi 5 băng ghế美人靠 quanh đình!)
      const pavId = (hash(ct.ward) & 1) ? 'bq_herb_pav' : 'bq_music_pav';
      const pavTpl = landmarkGroup(pavId);
      if (pavTpl?.userData?.info) {
        const pav = pavTpl.clone();
        pav.position.set(cx, cy, cz);
        pav.rotation.y = face;
        mid.add(pav);
        const info = pavTpl.userData.info;
        stampOpenWardPavilion(cx, cy, cz, face, info);
        registerWardPavilionBenches(id, cx, cy, cz, face, info, () => pavBenchIdx++);
        guard.markObb(cx, cz, info.PW * 0.5 + 1.2, info.PD * 0.5 + 2.4, face);
      } else {
        models.push(['dinh', pavId, { width: 14 }, cx, cz, face]);
        solidO(cx, cz, 6.5, 6.5, face);
        tallAt(cx, cz, 6.5, 6.5, face, cy + 14.5);
        guard.markObb(cx, cz, 7.5, 7.5, face);
      }

      // Sân lát đá 30 × 30 m theo mét thế giới + bó vỉa đá vát cạnh + hàng hoè quanh sân
      const SQ = 15;
      const sq = [[-SQ, -SQ], [SQ, -SQ], [SQ, SQ], [-SQ, SQ]].map(([a, b]) => ({ x: cx + a * c1 + b * s1, z: cz - a * s1 + b * c1 }));
      pushWorldQuad(plazaBuf, sq, 0.048, '#d4cdc0', SPAN.stone, `sq:${ct.block}`);
      addCurbLoop(curbBuf, sq, 0.048);

      // Giữ trống toàn bộ hành lang cổng bài lâu phường TRƯỚC khi gieo cây / vườn / giếng để không cây nào mọc giữa vòm cổng
      for (const ps of ct.passes) {
        const gx = ps.x - ps.nx * (L.CITY.COURT_INSET + 1), gz = ps.z - ps.nz * (L.CITY.COURT_INSET + 1);
        const pry = Math.atan2(ps.nx, ps.nz);
        guard.markObb(gx, gz, 4.8, 2.2, pry);
      }

      ring(B, sq, cx, cz, 9, `sq${ct.block}`, 1, 'hoe', guard);
      garden(B, M, P, ct, cx, cz, low, 22, guard);
      {
        const bx = cx + 14 * Math.cos(face + 1.2), bz = cz + 14 * Math.sin(face + 1.2);
        if (guard.ok(bx, bz, 1.0)) tree(B, bx, bz, `banyan${ct.ward}`, 1.8, 'du', guard);
      }
      {
        const fx = Math.sin(face), fz = Math.cos(face);
        for (const sv of [-1, 1]) {
          const tx = cx + fx * 8 + fz * 7 * sv, tz = cz + fz * 8 - fx * 7 * sv;
          if (guard.ok(tx, tz, 0.9)) tree(B, tx, tz, `tung${ct.block}${sv}`, 1, 'tung', guard);
        }
      }

      // Đôi đèn đá lớn + đôi chậu hoa đứng trước thềm đình
      for (const sv of [-1, 1]) {
        const [lx, lz] = toW(sv * 4.4, 8.6);
        if (guard.ok(lx, lz, 0.6)) placeStoneLamp(lx, lz, face, { scale: 0.96, lit: true, isNear: false });
        const [px, pz] = toW(sv * 3.8, 6.6);
        if (guard.ok(px, pz, 0.7)) placePlanter(px, pz, face, (hash(ct.ward) + (sv > 0 ? 1 : 0)) % 2);
      }

      // Giếng nước rỗng AAA của phường (street_well_0..2)
      const wx = cx + 12 * Math.cos(face - 1.9), wz = cz + 12 * Math.sin(face - 1.9);
      if (guard.ok(wx, wz, 1.2)) placeWell(wx, wz, face, hash(ct.block) % 3);

      // Cổng bài lâu phường thủ tục (archcity/gates.js — thay hoàn toàn lib_paifang 7 px/m!) + 4 trụ đặc chừa vòm giữa 3,84 m
      for (const ps of ct.passes) {
        const gx = ps.x - ps.nx * (L.CITY.COURT_INSET + 1), gz = ps.z - ps.nz * (L.CITY.COURT_INSET + 1);
        const pry = Math.atan2(ps.nx, ps.nz), gy = H(gx, gz);
        const { group: pTpl, info: pInfo } = wardPailou((hash(ct.ward) & 1) ? 'Green' : 'Gray');
        const pg = pTpl.clone();
        pg.position.set(gx, gy, gz);
        pg.rotation.y = pry;
        grp.add(pg);
        const pc = Math.cos(pry), psn = Math.sin(pry);
        for (const sx of [-4.2, -2.4, 2.4, 4.2]) {
          const px = gx + sx * pc, pz = gz - sx * psn;
          solidO(px, pz, 0.48, 0.95, pry);
          tallAt(px, pz, 0.48, 0.95, pry, gy + pInfo.H);
        }
        guard.markObb(gx, gz, 4.8, 2.2, pry);
        // Đôi trụ đá hoa sen (street_planter_2) đón ngõ vào bài lâu
        if (!low) {
          for (const sv of [-1, 1]) {
            const bx = gx + sv * 2.55 * pc + psn * 1.95, bz = gz - sv * 2.55 * psn + pc * 1.95;
            if (guard.ok(bx, bz, 0.35)) placePlanter(bx, bz, pry, 2);
          }
        }
      }

      // Sạp chợ quanh sân đình (lùi 11,4 m để không cấn góc đình mở)
      if (!low) {
        for (let k = 0; k < 4; k++) {
          const a = face + Math.PI * (0.55 + k * 0.3);
          const sx = cx + 11.4 * Math.cos(a), sz = cz + 11.4 * Math.sin(a);
          if (guard.ok(sx, sz, 1.8)) stall(B, M, sx, sz, a + Math.PI / 2, `ws${ct.block}${k}`, guard);
        }
      }

      // Ghế dài (street_bench_0..2), chậu góc sân (street_planter_0..1) & đôn trà (street_stool_0..2) quanh sân đình 30 × 30 m
      const benchSpecs = [
        [0, 12.6, face + Math.PI],
        [-12.6, 4.0, face + Math.PI / 2],
        [12.6, 4.0, face - Math.PI / 2],
        [-12.6, -5.0, face + Math.PI / 2],
        [12.6, -5.0, face - Math.PI / 2],
        [0, -12.6, face],
      ];
      benchSpecs.forEach(([lx, lz, bf], bi) => {
        const [bx, bz] = toW(lx, lz);
        if (guard.ok(bx, bz, 1.25)) placeBench(bx, bz, bf, (hash(ct.ward) + bi) % 3);
      });
      for (const [lx, lz] of [[-13.4, -13.4], [13.4, -13.4], [13.4, 13.4], [-13.4, 13.4]]) {
        const [px, pz] = toW(lx, lz);
        if (guard.ok(px, pz, 0.75)) placePlanter(px, pz, face, hash(`${ct.ward}:${lx}:${lz}`) % 2);
      }
      if (!low) {
        for (let k = 0; k < 3; k++) {
          const ang = face - 1.9 + (k - 1) * 0.45;
          const sx = wx + Math.cos(ang + Math.PI) * 2.2, sz = wz + Math.sin(ang + Math.PI) * 2.2;
          if (guard.ok(sx, sz, 0.45)) placeStool(sx, sz, Math.atan2(wx - sx, wz - sz), (hash(ct.block) + k) % 3);
        }
      }
      grp.userData.ward = ward?.name;
    } else {
      garden(B, M, P, ct, cx, cz, low, 4.5, guard);
      if (hash(ct.block) % 3 === 0) {
        placeWell(cx, cz, rnd01(ct.block) * Math.PI * 2, hash(ct.block) % 3);
      } else {
        placeStoneLamp(cx, cz, rnd01(ct.block) * Math.PI * 2, { scale: 0.85, lit: (hash(ct.block) % 2 === 0), isNear: true });
      }
      // Ghế đá hoặc đôi đôn gốm + chậu sứ trong sân trong
      if (!low) {
        const a0 = rnd01(ct.block + 'st') * Math.PI * 2;
        if (hash(ct.block + 'b') % 2 === 0) {
          const bx = cx + Math.cos(a0) * 2.9, bz = cz + Math.sin(a0) * 2.9;
          if (insideQuad(P, bx, bz) && guard.ok(bx, bz, 1.2)) {
            placeBench(bx, bz, Math.atan2(cx - bx, cz - bz), 1); // ghế đá vườn cổ điển
          }
        } else {
          for (const da of [-0.45, 0.45]) {
            const sx = cx + Math.cos(a0 + da) * 2.5, sz = cz + Math.sin(a0 + da) * 2.5;
            if (insideQuad(P, sx, sz) && guard.ok(sx, sz, 0.45)) {
              placeStool(sx, sz, Math.atan2(cx - sx, cz - sz), (hash(ct.block) + (da > 0 ? 1 : 2)) % 3);
            }
          }
        }
        if (hash(ct.block + 'p') % 3 === 0) {
          const px = cx - Math.cos(a0) * 2.6, pz = cz - Math.sin(a0) * 2.6;
          if (insideQuad(P, px, pz) && guard.ok(px, pz, 0.65)) placePlanter(px, pz, a0, 1);
        }
      }
    }
  }

  // 5) đại lộ & vành: hàng cây · đèn cột Blender PBR (street_lamp_0 & street_lamp_2 phát sáng đêm) · sạp chợ · ghế dài · chậu · trụ đá góc ngã tư
  roadDressSlots(C,
    low ? null : (x, z, seed, species) => tree(B, x, z, seed, 1, species, guard),
    (x, z, ry, lit) => {
      const y = H(x, z);
      // roadDressSlots truyền ry = inward - PI/2 cho tay đèn +X cũ → cộng PI/2 để mặt +Z (tay vươn street_lamp_0 / mặt chính street_lamp_2) hướng thẳng vào lòng đường!
      const inwardRy = ry + Math.PI / 2;
      const lampName = (hash(`${Math.round(x / 32)}|${Math.round(z / 32)}`) % 3 === 0) ? 'street_lamp_2' : 'street_lamp_0';
      addStreetProp(lampName, x, y, z, inwardRy, 'mid', 1);
      solidC(x, z, 0.34);
      tallAt(x, z, 0.34, 0.34, inwardRy, y + 3.6);
      guard.mark(x, z, 0.95);
      if (lit) {
        const lx = lampName === 'street_lamp_0' ? x + Math.sin(inwardRy) * 0.55 : x;
        const lz = lampName === 'street_lamp_0' ? z + Math.cos(inwardRy) * 0.55 : z;
        lightAt(lx, y + 2.65, lz, { color: '#ffa44e', power: 1.1 });
      }
    },
    low ? null : (x, z, ry, sd) => stall(B, M, x, z, ry, sd, guard));

  // 5a) Nội thất vỉa hè đại lộ & đường vành: ghế dài (đăng ký seating.js), chậu cây cạnh ghế & trụ đá hoa sen ở đầu ngã tư
  for (const r of C.roads) {
    if (r.bridge || (r.kind !== 'avenue' && r.kind !== 'ring')) continue;
    const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z, len = Math.hypot(dx, dz);
    if (len < 24) continue;
    const tx = dx / len, tz = dz / len, nx = -tz, nz = tx;
    const avenue = r.kind === 'avenue';
    const step = avenue ? 14 : 32;
    const off = r.w / 2 - 1.2;
    for (let s = step / 2; s + step / 2 < len; s += step) {
      const k = Math.round(s / step);
      const px = r.a.x + tx * (s + step * 0.5), pz = r.a.z + tz * (s + step * 0.5);
      if (px < C.x0 || px >= C.x1 || pz < C.z0 || pz >= C.z1) continue;
      for (const sv of [-1, 1]) {
        // Trên đại lộ: dành đúng pha thứ 3 chưa có sạp (1/2) hay quầy tương tác (2/0) cho ghế nghỉ vỉa hè!
        if (avenue && k % 3 !== (sv > 0 ? 0 : 1)) continue;
        if (!avenue && k % 2 !== (sv > 0 ? 0 : 1)) continue;
        const bx = px + nx * off * sv, bz = pz + nz * off * sv;
        const facing = Math.atan2(-nx * sv, -nz * sv);
        if (!guard.ok(bx, bz, 1.15, { ignoreRoad: r, checkCross: true })) continue;
        const v = hash(`rb:${r.id}:${k}:${sv}`) % 3;
        placeBench(bx, bz, facing, v);
        // Điểm xuyết chậu đá / chậu gốm men ngọc cạnh một số ghế nghỉ đại lộ
        if (!low && (hash(`rp:${r.id}:${k}:${sv}`) % 3 === 0)) {
          const pSide = (k & 1) ? 1 : -1;
          const plx = bx + tx * pSide * 1.85, plz = bz + tz * pSide * 1.85;
          if (guard.ok(plx, plz, 0.7, { ignoreRoad: r, checkCross: true })) {
            placePlanter(plx, plz, facing, hash(`rpv:${r.id}:${k}`) % 2);
          }
        }
      }
    }
    // Trụ đá hoa sen (street_planter_2) định khung mép vỉa hè hai đầu giao lộ
    if (!low) {
      const endOffsets = [r.w * 0.5 + 4.5, len - (r.w * 0.5 + 4.5)];
      for (const es of endOffsets) {
        if (es <= 4 || es >= len - 4) continue;
        const ex = r.a.x + tx * es, ez = r.a.z + tz * es;
        if (ex < C.x0 || ex >= C.x1 || ez < C.z0 || ez >= C.z1) continue;
        for (const sv of [-1, 1]) {
          const bx = ex + nx * (r.w / 2 - 1.15) * sv, bz = ez + nz * (r.w / 2 - 1.15) * sv;
          if (guard.ok(bx, bz, 0.45, { ignoreRoad: r, checkCross: true })) {
            placePlanter(bx, bz, Math.atan2(-nx * sv, -nz * sv), 2);
          }
        }
      }
    }
  }

  // 5b) dây đèn lồng võng catenary giăng ngang phố nhánh Nội / Trung Thành + đèn cung đình lục giác + trụ chống đầu dây ở bãi trống
  if (!low) for (const r of C.roads) {
    if (r.bridge || (r.kind !== 'street' && r.kind !== 'lane')) continue;
    const Lr = Math.hypot(r.b.x - r.a.x, r.b.z - r.a.z); if (Lr < 30) continue;
    const tx = (r.b.x - r.a.x) / Lr, tz = (r.b.z - r.a.z) / Lr;
    // Xoay cục bộ +X về hướng ngang đường (-tz, +tx): cos(ry) = -tz, -sin(ry) = +tx → ry = atan2(-tx, -tz)
    const ropeRy = Math.atan2(-tx, -tz);
    for (let s = 14; s < Lr - 10; s += 22) {
      const x = r.a.x + tx * s, z = r.a.z + tz * s;
      if (x < C.x0 || x >= C.x1 || z < C.z0 || z >= C.z1 || nearCross(C, x, z, r) || inPhuPlot(x, z)) continue;
      const ring0 = L.districtOf(x, z).ring; if (ring0 !== 'noi' && ring0 !== 'trung') continue;
      const y = H(x, z) + 5.4, wd = r.w + 0.6;
      // Kiểm tra 2 đầu dây: đầu nào rơi vào bãi trống không tựa nhà → dựng trụ gỗ đế đá cao 5,65 m chống dây (không bao giờ lơ lửng!)
      let valid = true;
      const needPosts = [];
      for (const e of [-1, 1]) {
        const ex = x - tz * (e * wd * 0.5), ez = z + tx * (e * wd * 0.5);
        if (!supportedByHouse(ex, ez, houses)) {
          if (isWater(ex, ez, 2.0) || inPhuPlot(ex, ez) || !guard.ok(ex, ez, 0.3)) { valid = false; break; }
          needPosts.push([ex, ez]);
        }
      }
      if (!valid) continue;
      for (const [ex, ez] of needPosts) {
        const ey = H(ex, ez);
        B.add(G.ropePostStone, M.stone, ex, ey, ez, ropeRy, 1, 1, 1);
        B.add(G.ropePostWood, M.stallTimber, ex, ey, ez, ropeRy, 1, 1, 1);
        solidC(ex, ez, 0.24);
        tallAt(ex, ez, 0.24, 0.24, ropeRy, ey + 5.75);
        guard.mark(ex, ez, 0.55);
      }
      B.add(G.catenaryRope, M.ropeWood, x, y, z, ropeRy, wd, 1, 1);
      for (let q = -2; q <= 2; q++) {
        const u = q / 6, o = u * wd;
        const sag = 0.44 * (1 - 4 * u * u);
        const lx = x - tz * o, lz = z + tx * o;
        const ly = y - sag - 0.40;
        B.add(G.hangLanternFrame, M.lacquerTrim, lx, ly, lz, ropeRy, 1, 1, 1);
        B.add(G.hangLanternGlow, M.glowSilk, lx, ly, lz, ropeRy, 1, 1, 1);
      }
      if (Math.round(s / 22) % 2 === 0) lightAt(x, y - 0.9, z, { color: '#ffa248', power: 0.85 });
    }
  }

  // 6a) 17 quảng trường (chợ, sảnh, trung tâm): lát đá theo mét thế giới + bó vỉa đá vát cạnh + cây + sạp + ghế + đèn đá + chậu + trụ + đôn
  for (const p of L.plazas()) for (const P of p.polys) {
    const cx = P.reduce((a, q) => a + q.x, 0) / P.length, cz = P.reduce((a, q) => a + q.z, 0) / P.length;
    if (!(cx >= C.x0 && cx < C.x1 && cz >= C.z0 && cz < C.z1)) continue;
    pushWorldQuad(plazaBuf, P, 0.032, qhOn() ? '#c2bbab' : '#d8d2c4', SPAN.stone, `pl:${p.id}:${Math.round(cx)}`);
    addCurbLoop(curbBuf, P, 0.032);
    if (!low) ring(B, P, cx, cz, 13, `pl${p.id}${cx}`, 1, hash(p.id) & 1 ? 'lieu' : 'hoe', guard);
    const avoid = plazaMarketAvoid(p, cx, cz);
    grp.userData.market = true; market(B, M, P, `mk${p.id}${Math.round(cx)}`, avoid, low, guard);

    // Đèn đá lớn & chậu hoa ở các góc quảng trường
    for (let i = 0; i < P.length; i++) {
      const q = P[i], dx = cx - q.x, dz = cz - q.z, dl = Math.hypot(dx, dz) || 1;
      const inx = dx / dl, inz = dz / dl;
      const lx = q.x + inx * 5.6, lz = q.z + inz * 5.6;
      if (insideQuad(P, lx, lz) && !avoid.some((a) => Math.hypot(lx - a.x, lz - a.z) < a.r * 0.65) && guard.ok(lx, lz, 0.7)) {
        placeStoneLamp(lx, lz, Math.atan2(inx, inz), { scale: 1.0, lit: (i % 2 === 0), isNear: false });
      }
      const px = q.x + inx * 3.6, pz = q.z + inz * 3.6;
      if (insideQuad(P, px, pz) && guard.ok(px, pz, 0.75)) {
        placePlanter(px, pz, Math.atan2(inx, inz), (hash(p.id) + i) % 2);
      }
    }
    // Ghế dài (đăng ký seating.js), trụ đá hoa sen & đôn trà dọc chu vi quảng trường
    perimeterSlots(P, cx, cz, 18, 4.6, 0.5, (bx, bz, edge, slot, facing) => {
      if (avoid.some((a) => Math.hypot(bx - a.x, bz - a.z) < a.r * 0.75)) return;
      if (!guard.ok(bx, bz, 1.3)) return;
      placeBench(bx, bz, facing, (hash(p.id) + edge + slot) % 3);
      if (!low && (slot % 2 === 0)) {
        const tx = Math.cos(facing), tz = -Math.sin(facing);
        const sx = bx + tx * 1.75, sz = bz + tz * 1.75;
        if (insideQuad(P, sx, sz) && guard.ok(sx, sz, 0.45)) placeStool(sx, sz, facing, (hash(p.id) + slot) % 3);
      }
    });
    if (!low) {
      perimeterSlots(P, cx, cz, 14, 1.4, 0.25, (bx, bz, edge, slot, facing) => {
        if ((edge + slot) % 2 !== 0) return;
        if (guard.ok(bx, bz, 0.4)) placePlanter(bx, bz, facing, 2);
      });
    }
  }

  // Xuất lưới lát mặt phẳng PBR có UV theo mét + lưới bó vỉa đá (đều đánh dấu cellOwned để R_DROP giải phóng sạch)
  const emitCellMesh = (buf, mat, name) => {
    if (!buf.pos.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
    if (buf.col) geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
    if (buf.mep) geo.setAttribute('aMep', new THREE.Float32BufferAttribute(buf.mep, 4));
    geo.setIndex(buf.idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.receiveShadow = true;
    m.userData.cellOwned = true;
    grp.add(m);
  };
  emitCellMesh(courtBuf, M.courtGround, `court:${id}`);
  emitCellMesh(plazaBuf, M.plazaStone, `plaza:${id}`);
  emitCellMesh(curbBuf, M.curbMarble, `curb:${id}`);

  // 6) quảng trường chợ Trung Thành: tháp mốc (§3.10) · đầu cầu: sạp đa cấu kiện hai bên (kiểu Biện Kinh)
  for (const p of L.plazas()) {
    if (!p.id.startsWith('plaza-trung') || !(p.centre.x >= C.x0 && p.centre.x < C.x1 && p.centre.z >= C.z0 && p.centre.z < C.z1)) continue;
    const P0 = p.polys[0], c0 = { x: P0.reduce((a, q) => a + q.x, 0) / 4, z: P0.reduce((a, q) => a + q.z, 0) / 4 };
    const pagId = hash(p.id) & 1 ? 'bq_pagoda' : 'lib_pagoda_red', y0 = H(c0.x, c0.z);
    models.push(['thap', pagId, { height: 30 }, c0.x, c0.z, 0]);
    const [thw, thd] = pagId === 'bq_pagoda' ? [14.5, 17.5] : [14.0, 12.5];
    solidO(c0.x, c0.z, thw, thd, 0);
    tallAt(c0.x, c0.z, thw, thd, 0, y0 + 30);
  }
  for (const b of C.bridges) for (const end of [-1, 1]) {
    const t = end * (b.L + 6), x0 = b.x + b.ax * t, z0 = b.z + b.az * t;
    if (!(x0 >= C.x0 && x0 < C.x1 && z0 >= C.z0 && z0 < C.z1)) continue;
    for (const sv of [-1, 1]) for (let k = 0; k < (b.kind === 'road' ? 3 : 2); k++) {
      const along = end * k * 6, off = sv * (b.W / 2 + 3.5), x = x0 + b.ax * along - b.az * off, z = z0 + b.az * along + b.ax * off;
      stall(B, M, x, z, Math.atan2(-b.az * sv, b.ax * sv), `br${b.id}${end}${sv}${k}`, guard);
    }
  }

  // Quầy phố tương tác PBR (street-quarter3d.js) + 2 đôn street_stool cho quầy trà/dược/hoa viên (cùng lô InstancedMesh với ô!)
  buildStreetQuarterCell(near, kiosks, SIDE, {
    cellId: id,
    addStreetProp,
    solidC,
    tallAt,
    lightAt,
    canPlace: (x, z, r) => guard.ok(x, z, r),
    markPlaced: (x, z, r) => guard.mark(x, z, r),
  });

  B.build(grp, near, { shadow: !low });

  // Nhân bản trực tiếp street-aaa.glb nếu đã nạp xong; nếu đang nạp → lưu danh sách để gắn ngay khi GLB sẵn sàng
  if (streetProps.length) {
    if (streetKit) {
      const { far: fList, mid: mList, near: nList } = buildStreetPropMeshes(streetKit, streetProps);
      for (const m of fList) grp.add(m);
      for (const m of mList) mid.add(m);
      for (const m of nList) near.add(m);
    } else {
      grp.userData.streetProps = streetProps;
    }
  }

  // cây phố: model lib_tp_* (archcity/trees.streetTrees — giữ ở lớp far, tự đổi LOD/impostor theo khoảng cách từng cây)
  if (B.trees.length) grp.userData.trees = streetTrees(grp, B.trees);
  // model thư viện còn lại (tháp mốc quảng trường chợ)
  for (const [, midId, fit, x, z, ry] of models) placeModel(grp, midId, { fit, at: { x, y: H(x, z), z, ry } }).catch(() => null);
  return grp;
}

/** Quang Học: cây và sân lát của ô CHƯA dựng, sinh bằng đúng hạt giống của buildCell (bỏ qua bộ giữ chỗ nên dư vài cây, không lệch cây nào) */
const farCourts = (C) => C.courts.filter((ct) => !(ct.poly.some((p) => inPhuPlot(p.x, p.z) || isWater(p.x, p.z)) || isWater((ct.poly[0].x + ct.poly[2].x) / 2, (ct.poly[0].z + ct.poly[2].z) / 2)));
const farPlazas = (C) => L.plazas().flatMap((p) => p.polys.map((P) => ({ p, P, cx: P.reduce((a, q) => a + q.x, 0) / P.length, cz: P.reduce((a, q) => a + q.z, 0) / P.length }))).filter(({ cx, cz }) => cx >= C.x0 && cx < C.x1 && cz >= C.z0 && cz < C.z1);
function farFloors(id) {
  const C = L.cell(id), lin = (hex, k) => new THREE.Color(hex).toArray().map((v) => v * k); if (!C) return [];
  return [...farCourts(C).map((ct) => [ct.poly, lin(ct.villa ? '#8ea672' : '#aba88e', 0.40)]), ...farPlazas(C).map(({ P }) => [P, lin('#d8d2c4', 0.40)])]; // 0,40: trung bình ảnh gạch / đá lát của bản gần
}
function farTrees(id) {
  const C = L.cell(id), trees = []; if (!C) return trees;
  const put = (x, z, seed, big = 1, kind = null) => { const sp = kind || speciesOf(seed), T = TREE_SP[sp]; if (!T || isWater(x, z)) return; trees.push({ sp, x, z, ht: (T.h[0] + (T.h[1] - T.h[0]) * rnd01(seed)) * (big > 1 ? 1 + (big - 1) * 0.45 : big) * (0.92 + 0.16 * rnd01(seed + 'b')) }); };
  for (const g of C.gaps) if (hash(`${g.x},${g.z}`) % 3 === 0 && !inPhuPlot(g.x, g.z)) put(g.x - g.nx * 2.2, g.z - g.nz * 2.2, `gap${g.x},${g.z}`, 0.8, speciesOf(`gap${g.x},${g.z}`, [['tre', 0.55], ['dao', 0.25], ['anhdao', 0.2]]));
  for (const s of C.gardens) if (!inPhuPlot(s.x, s.z)) put(s.x, s.z, `gd${s.x},${s.z}`, 1, speciesOf(`gd${s.x},${s.z}`, [['anhdao', 0.3], ['phong', 0.25], ['tung', 0.25], ['dao', 0.2]]));
  for (const ct of farCourts(C)) {
    const P = ct.poly, xs = P.map((p) => p.x), zs = P.map((p) => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), cx = xs.reduce((a, b) => a + b, 0) / 4, cz = zs.reduce((a, b) => a + b, 0) / 4; let k = 0;
    for (let gx = x0 + 5.5; gx < x1; gx += 11) for (let gz = z0 + 5.5; gz < z1; gz += 11) { const sd = `${ct.block}|${k++}`, jx = gx + (rnd01(sd + 'x') - 0.5) * 6.6, jz = gz + (rnd01(sd + 'z') - 0.5) * 6.6; if (insideQuad(P, jx, jz) && Math.hypot(jx - cx, jz - cz) >= (ct.square ? 22 : 4.5) && rnd01(sd) < 0.42) put(jx, jz, sd, ct.villa ? 1.15 : 0.95); }
    if (ct.square) { const f = ct.passes[0] ? Math.atan2(ct.passes[0].nx, ct.passes[0].nz) : 0, c1 = Math.cos(f), s1 = Math.sin(f), sq = [[-15, -15], [15, -15], [15, 15], [-15, 15]].map(([a, b]) => ({ x: cx + a * c1 + b * s1, z: cz - a * s1 + b * c1 })); perimeterSlots(sq, cx, cz, 9, 3, 0.5, (x, z, i, n) => put(x, z, `sq${ct.block}|${i}|${n}`, 1, 'hoe')); }
  }
  for (const { p, P, cx, cz } of farPlazas(C)) perimeterSlots(P, cx, cz, 13, 3, 0.5, (x, z, i, n) => put(x, z, `pl${p.id}${cx}|${i}|${n}`, 1, hash(p.id) & 1 ? 'lieu' : 'hoe'));
  roadDressSlots(C, (x, z, seed, species) => put(x, z, seed, 1, species), () => {}, () => {});
  return trees;
}

/**
 * Lớp đồ phố: { update(px, pz), root, settle(px, pz, n) } — dựng dần các ô trong R_BUILD,
 * ẩn 2 tầng near (<=220m, 215/230) & mid (<=360m, 350/370), giữ far trong R_SHOW, dỡ sạch ngoài R_DROP.
 */
export function cityDress(parent) {
  const quarters = registerStreetQuarters();
  const root = new THREE.Group(); root.name = 'citydress'; parent.add(root);
  const built = new Map(); let lx = Infinity, lz = Infinity, vx = Infinity, vz = Infinity, queue = [];
  const low = () => getModelQuality() === 'low';
  const xa = qhOn() && !low() ? thanhXa(root, L.cityCells(), { sanOf: farFloors, cayOf: farTrees, plant: streetTrees }) : null;

  let kitHooked = false;
  const flushPendingStreet = (kit) => {
    if (!kit) return;
    for (const [id, g] of built) {
      const pending = g?.userData?.streetProps;
      if (!pending?.length) continue;
      g.userData.streetProps = null;
      const { far: fList, mid: mList, near: nList } = buildStreetPropMeshes(kit, pending);
      if (!fList.length && !mList.length && !nList.length) continue;
      const holder = new THREE.Group();
      for (const m of fList) holder.add(m);
      for (const m of mList) holder.add(m);
      for (const m of nList) holder.add(m);
      const attach = () => {
        if (built.get(id) !== g) {
          for (const m of fList) m.dispose();
          for (const m of mList) m.dispose();
          for (const m of nList) m.dispose();
          return;
        }
        for (const m of fList) g.add(m);
        const midGrp = g.userData.mid || g;
        for (const m of mList) midGrp.add(m);
        const nearGrp = g.userData.near || g;
        for (const m of nList) nearGrp.add(m);
      };
      warmObject(holder).then(attach, attach);
    }
  };
  const kickStreetKit = () => {
    if (streetKit) { flushPendingStreet(streetKit); return; }
    if (kitHooked) return;
    kitHooked = true;
    ensureStreetKit().then((kit) => {
      kitHooked = false;
      if (kit) flushPendingStreet(kit);
    });
  };
  kickStreetKit();

  // Phân tầng tầm nhìn 2 cấp theo khoảng cách Euclidean tới tâm ô (có hysteresis chống giật hình):
  // · far (nền đá, tường, cổng bài lâu, cây, tháp mốc): toàn dải ô (dEdge < R_SHOW)
  // · mid (đèn cột/đèn đá street_lamp_0..2, giếng street_well_0..2, đình phường): tâm ô <= 360 m (350 / 370 m)
  // · near (ghế, đôn, chậu, sạp, quầy, biển hiệu, dây đèn): tâm ô <= 220 m (215 / 230 m)
  const vis = (id, g, px, pz) => {
    if (!g) return;
    const [i, j] = id.split('_').map(Number), cx = -4096 + (i + 0.5) * 256, cz = -4096 + (j + 0.5) * 256;
    const dEdge = Math.max(Math.abs(cx - px), Math.abs(cz - pz)) - 128;
    const dCenter = g.userData.market ? Math.hypot(cx - px, cz - pz) / TAM.k : Math.hypot(cx - px, cz - pz, TAM.alt * 1.3); // ngự kiếm: sạp chợ hiện xa hơn, ghế chậu dưới phố thì thôi vẽ khi đã bay cao
    g.visible = dEdge < R_SHOW;
    if (g.userData.mid) {
      const wasMid = g.userData.midVis;
      const showMid = wasMid === undefined ? dCenter <= R_MID : (wasMid ? dCenter <= R_MID_OUT : dCenter <= R_MID_IN);
      g.userData.midVis = showMid;
      g.userData.mid.visible = showMid;
    }
    if (g.userData.near) {
      const wasNear = g.userData.nearVis;
      const showNear = wasNear === undefined ? dCenter <= R_NEAR : (wasNear ? dCenter <= R_NEAR_OUT : dCenter <= R_NEAR_IN);
      g.userData.nearVis = showNear;
      g.userData.near.visible = showNear;
    }
  };
  const sided = new Set(); // ô đã đăng ký va chạm / nền / đèn
  const make = (id, px, pz, warm = false) => {
    hotCount('ô đồ phố');
    SIDE = !sided.has(id); let g;
    try { g = buildCell(id, low(), quarters.get(id)); } finally { SIDE = true; }
    sided.add(id); built.set(id, g); if (!g) return;
    vis(id, g, px, pz);
    if (g.userData.streetProps?.length) kickStreetKit();
    if (!warm) { root.add(g); return; }
    const show = () => { if (built.get(id) === g) root.add(g); };
    warmObject(g).then(show, show);
  };
  // dỡ ô: xóa sạch ghế seating.js theo scope ô, gỡ khỏi cảnh, giải phóng lưới riêng cellOwned + bộ đệm InstancedMesh
  const drop = (id, g) => {
    built.delete(id);
    clearScope(`cell:${id}`);
    if (!g) return;
    g.userData.streetProps = null;
    root.remove(g);
    g.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      else if (o.isMesh && o.userData.cellOwned) o.geometry.dispose();
    });
  };
  function update(px, pz) {
    if (Math.hypot(px - lx, pz - lz) > 24) {
      lx = px; lz = pz; vx = px; vz = pz;
      for (const [id, g] of [...built]) {
        const [i, j] = id.split('_').map(Number);
        const d = Math.max(Math.abs(-4096 + (i + 0.5) * 256 - px), Math.abs(-4096 + (j + 0.5) * 256 - pz)) - 128;
        if (d > R_DROP) drop(id, g);
      }
      queue = L.cellsInRange(px, pz, R_BUILD).filter((id) => !built.has(id))
        .sort((a, b) => {
          const c = (cid) => { const [i, j] = cid.split('_').map(Number); return Math.hypot(-4096 + (i + 0.5) * 256 - px, -4096 + (j + 0.5) * 256 - pz); };
          return c(a) - c(b);
        });
      for (const [id, g] of built) vis(id, g, px, pz);
    } else if (Math.hypot(px - vx, pz - vz) > 8) {
      vx = px; vz = pz;
      for (const [id, g] of built) vis(id, g, px, pz);
    }
    xa?.update(px, pz, (id) => built.get(id)?.visible && built.get(id).parent);
    for (const g of built.values()) if (g?.userData.trees && g.visible) g.userData.trees.assign(px, pz, low() ? TREE_LOW : 1);
    const t0 = performance.now();
    while (queue.length && performance.now() - t0 < 18) make(queue.shift(), px, pz, true);
  }
  return {
    update,
    root,
    settle: (px, pz, n = 12) => {
      lx = Infinity; vx = Infinity;
      update(px, pz);
      for (let k = 0; k < n && queue.length; k++) make(queue.shift(), px, pz);
    },
  };
}
export const _test = { buildCell, treeSet };
