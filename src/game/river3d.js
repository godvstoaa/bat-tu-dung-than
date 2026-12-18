// ============================================================================
//  THỦY ĐẠO & CẦU SÔNG 3D (river3d.js · bridges.js · waterways.js):
//  · Sông Huyền Hà + Nam Khê chảy xuyên phía Nam Bát Quái Thành giữa bờ kè đá đứng
//    (vật liệu lặp PBR theo mét archcity/mats.js + dải đá ướt ngấn nước + mũ kè vát cạnh + bậc bến).
//  · Lối dạo ven sông 10 m: trụ buộc thuyền đá chạm khắc + ghế đá ven sông đăng ký seating.js
//    (capacity = 3, pose = 'bench', seatY = 0.45, scope = 'river', quay mặt ra sông).
//  · Cầu đá nhiều nhịp (riverBridgeBody) & lan can đá chạm khắc (bridgeRails): bệ chân vát cạnh,
//    trụ lan can búp sen mỗi 3,5 m, ô vách lõm, tay vịn liên tục, vỉa hè nâng cầu 30 m,
//    4 trụ đá đầu cầu bộ 6 m (không treo lơ lửng) và cột đèn đá lồng lụa (bridgeLanternPiers).
// ============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { archMats, tiled, boxUV, SPAN } from './archcity/mats.js';
import { CANAL_BED } from './canals.js';
import { deckTop, isWideBridge, footbridgePierOffsets, localOf } from './bridges.js';
import { addPlatform, addSolid3, addSolidCircle } from './obstacles.js';
import { docks as boatDocks } from './boats.js';
import { addGlow } from './lights.js';
import { registerBench, clearScope } from './seating.js';
import { leanGeometry } from './lean.js';
import * as T from './terrain.js';
import * as LAYOUT from './citylayout.js';
import { isWater } from './waterways.js';
import { inPhuPlot } from './city4.js';

let RM = null;
/** Bảng vật liệu PBR dùng chung cho cầu & kè sông (tái dùng 7 texture 1024² WebP của archcity/mats.js → 0 VRAM mới). */
function riverMats() {
  if (RM) return RM;
  const AM = archMats();
  const lanternGlow = new THREE.MeshStandardMaterial({
    color: '#fff1cc',
    emissive: '#ffaa44',
    emissiveIntensity: 0.65,
    roughness: 0.45,
  });
  addGlow(lanternGlow, { base: 0.55, night: 2.6, color: '#ff9d3b' });
  RM = {
    bridgeBody: tiled('stone', '#aba498', { rough: 0.92, bump: 1.15 }),
    bridgeDeck: tiled('stone', '#c1b9aa', { rough: 0.84, bump: 1.0 }),
    balustrade: tiled('marble', '#dfd8c8', { rough: 0.78, bump: 0.75 }),
    trimStone: tiled('stone', '#8a847a', { rough: 0.92, bump: 1.25 }),
    quayDry: tiled('stone', '#a69f93', { rough: 0.92, bump: 1.2 }),
    quayWet: tiled('stone', '#5e6459', { rough: 0.50, bump: 1.3 }),
    quayCap: tiled('marble', '#d2cab9', { rough: 0.80, bump: 0.8 }),
    benchStone: tiled('marble', '#d6cebe', { rough: 0.76, bump: 0.75 }),
    bollardStone: tiled('stone', '#9a9387', { rough: 0.88, bump: 1.1 }),
    roofTile: AM.tileGray,
    lacquer: AM.col,
    lanternGlow,
  };
  return RM;
}

/** Gộp danh sách BufferGeometry + chiếu UV hộp theo mét (boxUV) + nhả bản CPU cho iOS (leanGeometry). */
function mergeUV(geos, span, roof = false) {
  if (!geos.length) return null;
  const clean = geos.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g;
    if (ni !== g) g.dispose();
    for (const k of Object.keys(ni.attributes)) if (k !== 'position' && k !== 'normal') ni.deleteAttribute(k);
    if (!ni.attributes.normal) ni.computeVertexNormals();
    return ni;
  });
  const merged = mergeGeometries(clean, false);
  for (const g of clean) g.dispose();
  if (!merged) return null;
  return leanGeometry(boxUV(merged, { span, roof }));
}

/** Gộp danh sách BufferGeometry giữ nguyên/không cần UV chiếu hộp (vd. lồng đèn phát sáng). */
function mergePlain(geos) {
  if (!geos.length) return null;
  const clean = geos.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g;
    if (ni !== g) g.dispose();
    for (const k of Object.keys(ni.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') ni.deleteAttribute(k);
    if (!ni.attributes.normal) ni.computeVertexNormals();
    if (!ni.attributes.uv) ni.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ni.attributes.position.count * 2), 2));
    return ni;
  });
  const merged = mergeGeometries(clean, false);
  for (const g of clean) g.dispose();
  return merged ? leanGeometry(merged) : null;
}

const mkBox = (w, h, d, x = 0, y = 0, z = 0, rz = 0, ry = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
};
const mkCyl = (rt, rb, h, seg, x = 0, y = 0, z = 0, ry = 0) => {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
};
const mkCone = (r, h, seg, x = 0, y = 0, z = 0, ry = 0) => {
  const g = new THREE.ConeGeometry(r, h, seg);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
};

/** cầu gác (b.open): bản mặt cầu dày b.thick theo profile, đỡ trên hàng cột đá (b.cols: toạ độ t) — gầm thông thuyền */
function openBridge(b, mats, bed) {
  const M = riverMats();
  const g = new THREE.Group(), n = 64, sh = new THREE.Shape();
  sh.moveTo(-b.L, deckTop(b, -b.L));
  for (let i = 1; i <= n; i++) { const t = -b.L + (2 * b.L * i) / n; sh.lineTo(t, deckTop(b, t)); }
  for (let i = n; i >= 0; i--) { const t = -b.L + (2 * b.L * i) / n; sh.lineTo(t, Math.max(bed, deckTop(b, t) - b.thick - (deckTop(b, t) < b.H - 0.5 ? 0.6 : 0))); }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: b.W, bevelEnabled: false, curveSegments: 4 });
  geo.translate(0, 0, -b.W / 2);
  const deck = new THREE.Mesh(leanGeometry(boxUV(geo, { span: SPAN.stone })), M.bridgeBody);
  deck.castShadow = deck.receiveShadow = true;
  g.add(deck);
  const cols = [];
  for (const t of b.cols || []) for (const sz of [-1, 1]) {
    const top = deckTop(b, t) - b.thick, h = top - bed;
    cols.push(mkCyl(0.55, 0.7, h, 10, t, bed + h / 2, sz * (b.W / 2 - 0.7)));
  }
  const colGeo = mergeUV(cols, SPAN.stone);
  if (colGeo) {
    const cm = new THREE.Mesh(colGeo, M.trimStone);
    cm.castShadow = cm.receiveShadow = true;
    g.add(cm);
  }
  g.add(bridgeRails(b, mats, n));
  g.position.set(b.x, 0, b.z); g.rotation.y = Math.atan2(-b.az, b.ax);
  return g;
}

/** thân cầu đá: mặt cắt dọc (theo profile mặt cầu) đùn theo bề rộng, khoét vòm cuốn bán nguyệt cho thuyền qua */
export function bridgeBody(b, mats, bed = CANAL_BED) {
  if (b.open) return openBridge(b, mats, bed);
  const M = riverMats();
  const g = new THREE.Group();
  const n = 48, sh = new THREE.Shape();
  sh.moveTo(-b.L, bed);
  for (let i = 0; i <= n; i++) { const t = -b.L + (2 * b.L * i) / n; sh.lineTo(t, deckTop(b, t)); }
  sh.lineTo(b.L, bed); sh.lineTo(-b.L, bed);
  if (b.arch) {
    const c = b.archT || 0, R = b.arch, Rw = b.archW || R, hole = new THREE.Path();
    hole.moveTo(c - Rw, bed + 0.05); hole.lineTo(c - Rw, b.water);
    for (let i = 0; i <= 28; i++) { const a = Math.PI - (Math.PI * i) / 28; hole.lineTo(c + Math.cos(a) * Rw, b.water + Math.sin(a) * R); }
    hole.lineTo(c + Rw, bed + 0.05); hole.lineTo(c - Rw, bed + 0.05);
    sh.holes.push(hole);
  }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: b.W, bevelEnabled: false, curveSegments: 6 });
  geo.translate(0, 0, -b.W / 2);
  const body = new THREE.Mesh(leanGeometry(boxUV(geo, { span: SPAN.stone })), M.bridgeBody);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  g.add(bridgeRails(b, mats, n));
  g.position.set(b.x, 0, b.z);
  g.rotation.y = Math.atan2(-b.az, b.ax); // x cục bộ = hướng băng qua nước
  return g;
}

/**
 * Lan can đá chạm khắc cổ điển hai bên theo đúng đường cong mặt cầu (toạ độ cục bộ của cầu):
 *  · bệ chân đá granit vát cạnh liên tục bám mặt cầu (1 mesh gộp);
 *  · trụ vọng trụ (Wangzhu) mỗi ~3,5 m có cổ trụ + búp sen chạm khắc;
 *  · ô vách đá lõm (Lanban) có gờ khuôn + phù điêu trung tâm + tay vịn vát cạnh liên tục (1 mesh gộp).
 */
export function bridgeRails(b, mats, n = 48) {
  const M = riverMats();
  const grp = new THREE.Group();
  const plinthGeos = [];
  const marbleGeos = [];
  const tStart = -b.L + 0.4, tEnd = b.L - 0.4;
  const spanTotal = Math.max(2, tEnd - tStart);
  const nBays = Math.max(4, Math.round(spanTotal / 3.5));
  const bayDt = spanTotal / nBays;
  const nPlinth = Math.max(n, nBays);
  const zOff = b.W / 2 - 0.18;

  for (const sz of [-1, 1]) {
    const zR = sz * zOff;
    // 1) Bệ chân lan can granit vát cấp chạy dọc toàn cầu
    for (let i = 0; i < nPlinth; i++) {
      const t0 = tStart + (spanTotal * i) / nPlinth;
      const t1 = tStart + (spanTotal * (i + 1)) / nPlinth;
      const y0 = deckTop(b, t0), y1 = deckTop(b, t1);
      const segL = Math.hypot(t1 - t0, y1 - y0) + 0.04;
      const ang = Math.atan2(y1 - y0, t1 - t0);
      const tm = (t0 + t1) / 2, ym = (y0 + y1) / 2;
      plinthGeos.push(mkBox(segL, 0.22, 0.36, tm, ym + 0.11, zR, ang));
      plinthGeos.push(mkBox(segL, 0.06, 0.28, tm, ym + 0.24, zR, ang));
    }
    // 2) Hàng trụ vọng trụ (Wangzhu) mỗi ~3,5 m + búp sen đỉnh trụ
    for (let k = 0; k <= nBays; k++) {
      const tk = tStart + k * bayDt;
      const yk = deckTop(b, tk);
      marbleGeos.push(
        mkBox(0.26, 0.94, 0.26, tk, yk + 0.72, zR),
        mkBox(0.34, 0.08, 0.34, tk, yk + 1.21, zR),
        mkCyl(0.11, 0.135, 0.07, 8, tk, yk + 1.285, zR, Math.PI / 8),
        mkCyl(0.065, 0.115, 0.14, 8, tk, yk + 1.385, zR, Math.PI / 8),
        mkCone(0.065, 0.10, 8, tk, yk + 1.50, zR, Math.PI / 8),
      );
      if (k === nBays) continue;
      // 3) Ô vách đá lõm + khung dưới/trên + phù điêu tâm ô + tay vịn vát cạnh
      const t1 = tStart + (k + 1) * bayDt;
      const y1 = deckTop(b, t1);
      const ang = Math.atan2(y1 - yk, t1 - tk);
      const tm = (tk + t1) / 2, ym = (yk + y1) / 2;
      const bayL = Math.max(0.4, Math.hypot(t1 - tk, y1 - yk) - 0.22);
      const bossW = Math.min(0.46, bayL * 0.28);
      marbleGeos.push(
        mkBox(bayL, 0.09, 0.19, tm, ym + 0.31, zR, ang),           // thanh chân vách
        mkBox(bayL, 0.44, 0.11, tm, ym + 0.58, zR, ang),           // bản đá lõm giữa
        mkBox(bossW, 0.28, 0.17, tm, ym + 0.58, zR, ang),          // phù điêu nổi giữa ô
        mkBox(bayL, 0.08, 0.19, tm, ym + 0.84, zR, ang),           // thanh cổ vách
        mkBox(bayL + 0.08, 0.11, 0.28, tm, ym + 0.95, zR, ang),    // tay vịn vát trên cùng
      );
    }
  }

  const pGeo = mergeUV(plinthGeos, SPAN.stone);
  if (pGeo) {
    const pm = new THREE.Mesh(pGeo, M.trimStone);
    pm.castShadow = pm.receiveShadow = true;
    grp.add(pm);
  }
  const mGeo = mergeUV(marbleGeos, SPAN.marble);
  if (mGeo) {
    const mm = new THREE.Mesh(mGeo, M.balustrade);
    mm.castShadow = mm.receiveShadow = true;
    grp.add(mm);
  }
  void mats;
  return grp;
}

/**
 * Cầu lớn nhiều nhịp (bridges.riverBridges): tường cầu đá từ mặt cầu xuống đáy sông theo mặt đất, khoét vòm cao
 * giữa các trụ (chân vòm đứng tới đáy → nước thông, thuyền qua), trụ mũi rẽ nước, vỉa hè nâng (cầu 30 m),
 * 4 trụ đá góc đầu cầu (cầu bộ 6 m — không overhanging) và lan can đá chạm khắc PBR.
 * ground(t) = cao độ đất dưới cầu tại toạ độ t.
 */
export function riverBridgeBody(b, mats, ground) {
  const M = riverMats();
  const g = new THREE.Group(), sh = new THREE.Shape(), n = 120;
  const under = (t) => deckTop(b, t) - b.thick;
  sh.moveTo(-b.L, deckTop(b, -b.L));
  for (let i = 1; i <= n; i++) { const t = -b.L + (2 * b.L * i) / n; sh.lineTo(t, deckTop(b, t)); }
  // đáy: từ đầu Nam về đầu Bắc — bám đất, khoét vòm giữa các «gối» (mố hai đầu + trụ)
  const sup = [{ a: b.L, c: b.L }, ...b.piers.map((p) => ({ a: p.t + p.hd, c: p.t - p.hd })).sort((x, y) => y.a - x.a), { a: -b.L, c: -b.L }];
  const gnd = (t) => Math.min(ground(t), under(t) - 0.5);
  sh.lineTo(b.L, gnd(b.L));
  for (let i = 0; i + 1 < sup.length; i++) {
    const right = sup[i].c, left = sup[i + 1].a; // khoảng hở từ right (lớn) về left (nhỏ)
    sh.lineTo(right, gnd(right));
    const r = (right - left) / 2, mid = (right + left) / 2;
    let low = Infinity; for (let k = 0; k <= 10; k++) low = Math.min(low, under(left + ((right - left) * k) / 10));
    const spring = low - 0.9 - r;
    if (r > 3 && spring > Math.max(gnd(right), gnd(left)) + 1) {
      sh.lineTo(right, spring);
      for (let k = 1; k <= 20; k++) { const a = (Math.PI * k) / 20; sh.lineTo(mid + Math.cos(a) * r, spring + Math.sin(a) * r); }
      sh.lineTo(left, gnd(left));
    } else {
      for (let k = 1; k <= 12; k++) { const t = right - ((right - left) * k) / 12; sh.lineTo(t, gnd(t)); }
    }
    if (i + 1 < sup.length - 1) sh.lineTo(sup[i + 1].c, gnd(sup[i + 1].c)); // chân trụ
  }
  sh.lineTo(-b.L, deckTop(b, -b.L));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: b.W, bevelEnabled: false, curveSegments: 4 });
  geo.translate(0, 0, -b.W / 2);
  const body = new THREE.Mesh(leanGeometry(boxUV(geo, { span: SPAN.stone })), M.bridgeBody);
  body.castShadow = body.receiveShadow = true;
  g.add(body);

  // Đế trụ hình thoi rẽ nước (mũi nhọn hai phía dòng chảy) + mũ chóp vát + gờ diềm hông cầu
  const trimGeos = [];
  const deckGeos = [];
  const pierMarbleGeos = [];
  const pierGlowGeos = [];
  for (const p of b.piers) {
    const y0 = ground(p.t) - 0.5, y1 = b.water + 1.4;
    const h = Math.max(1, y1 - y0);
    const zScale = (b.W / 2 + 2.6) / (p.hd * 1.5);
    const cut = new THREE.CylinderGeometry(p.hd * 1.45, p.hd * 1.72, h, 4);
    cut.rotateY(Math.PI / 4);
    cut.scale(1, 1, zScale);
    cut.translate(p.t, (y0 + y1) / 2, 0);
    trimGeos.push(cut);
    const cap = new THREE.ConeGeometry(p.hd * 1.55, 0.85, 4);
    cap.rotateY(Math.PI / 4);
    cap.scale(1, 1, zScale);
    cap.translate(p.t, y1 + 0.42, 0);
    trimGeos.push(cap);
  }

  // Gờ diềm đá dọc hai hông mặt cầu + vỉa hè đi bộ nâng cao cho cầu đại lộ 30 m
  const wide = isWideBridge(b);
  const nDeck = 64;
  for (const sz of [-1, 1]) {
    const zCornice = sz * (b.W / 2 + 0.06);
    for (let i = 0; i < nDeck; i++) {
      const t0 = -b.L + (2 * b.L * i) / nDeck;
      const t1 = -b.L + (2 * b.L * (i + 1)) / nDeck;
      const y0 = deckTop(b, t0), y1 = deckTop(b, t1);
      const segL = Math.hypot(t1 - t0, y1 - y0) + 0.04;
      const ang = Math.atan2(y1 - y0, t1 - t0);
      const tm = (t0 + t1) / 2, ym = (y0 + y1) / 2;
      // diềm đá mép ngoài bản cầu
      trimGeos.push(mkBox(segL, 0.34, 0.24, tm, ym - 0.16, zCornice, ang));
      if (wide) {
        // vỉa hè đi bộ nâng +0,14 m hai bên cầu 30 m + bó vỉa granit tách làn xe
        const walkW = 2.30, walkZ = sz * (b.W / 2 - 0.35 - walkW / 2);
        const curbZ = sz * (b.W / 2 - 2.78);
        deckGeos.push(mkBox(segL, 0.14, walkW, tm, ym + 0.07, walkZ, ang));
        trimGeos.push(mkBox(segL, 0.17, 0.28, tm, ym + 0.085, curbZ, ang));
      }
    }
  }

  // Cầu bộ 6 m (b.W < 18): 4 trụ đá góc đầu cầu chạm khắc + búp sen (0,55×0,55 m, nằm 100 % trên mặt cầu 6 m)
  if (!wide) {
    for (const p of footbridgePierOffsets(b)) {
      const y = deckTop(b, p.t);
      trimGeos.push(
        mkBox(0.55, 0.26, 0.55, p.t, y + 0.13, p.n),
        mkBox(0.52, 0.08, 0.52, p.t, y + 2.02, p.n),
      );
      pierMarbleGeos.push(
        mkBox(0.44, 1.34, 0.44, p.t, y + 0.93, p.n),
        mkBox(0.55, 0.12, 0.55, p.t, y + 1.66, p.n),
        // 4 thanh góc lồng đèn nhỏ trên đầu trụ
        mkBox(0.06, 0.26, 0.06, p.t - 0.15, y + 1.85, p.n - 0.15),
        mkBox(0.06, 0.26, 0.06, p.t + 0.15, y + 1.85, p.n - 0.15),
        mkBox(0.06, 0.26, 0.06, p.t - 0.15, y + 1.85, p.n + 0.15),
        mkBox(0.06, 0.26, 0.06, p.t + 0.15, y + 1.85, p.n + 0.15),
        // đài sen + búp sen đỉnh trụ
        mkCyl(0.14, 0.18, 0.10, 8, p.t, y + 2.11, p.n, Math.PI / 8),
        mkCyl(0.08, 0.15, 0.16, 8, p.t, y + 2.24, p.n, Math.PI / 8),
        mkCone(0.08, 0.12, 8, p.t, y + 2.38, p.n, Math.PI / 8),
      );
      pierGlowGeos.push(mkBox(0.24, 0.24, 0.24, p.t, y + 1.85, p.n));
    }
  }

  const trimGeo = mergeUV(trimGeos, SPAN.stone);
  if (trimGeo) {
    const m = new THREE.Mesh(trimGeo, M.trimStone);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  const deckGeo = mergeUV(deckGeos, SPAN.stone);
  if (deckGeo) {
    const m = new THREE.Mesh(deckGeo, M.bridgeDeck);
    m.receiveShadow = true;
    g.add(m);
  }
  const pmGeo = mergeUV(pierMarbleGeos, SPAN.marble);
  if (pmGeo) {
    const m = new THREE.Mesh(pmGeo, M.balustrade);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  const pgGeo = mergePlain(pierGlowGeos);
  if (pgGeo) {
    const m = new THREE.Mesh(pgGeo, M.lanternGlow);
    g.add(m);
  }

  g.add(bridgeRails(b, mats, n));
  g.position.set(b.x, 0, b.z);
  g.rotation.y = Math.atan2(-b.az, b.ax);
  return g;
}

// --- Khuôn hình dùng chung cho cột đèn đá cầu (tối đa 4 InstancedMesh / cầu) ---
let LANTERN_TPL = null;
function lanternTemplate() {
  if (LANTERN_TPL) return LANTERN_TPL;
  const stone = [
    mkBox(0.46, 0.26, 0.46, 0, 0.13, 0),
    mkBox(0.36, 0.12, 0.36, 0, 0.32, 0),
    mkCyl(0.13, 0.17, 1.32, 8, 0, 1.04, 0, Math.PI / 8),
    mkBox(0.46, 0.11, 0.46, 0, 1.80, 0),
    // 4 thanh khung lồng đèn
    mkBox(0.05, 0.46, 0.05, -0.14, 2.09, -0.14),
    mkBox(0.05, 0.46, 0.05, 0.14, 2.09, -0.14),
    mkBox(0.05, 0.46, 0.05, -0.14, 2.09, 0.14),
    mkBox(0.05, 0.46, 0.05, 0.14, 2.09, 0.14),
    mkBox(0.46, 0.08, 0.46, 0, 2.36, 0),
    // đỉnh sen
    mkCyl(0.05, 0.09, 0.11, 8, 0, 2.74, 0, Math.PI / 8),
    mkCone(0.05, 0.10, 8, 0, 2.84, 0, Math.PI / 8),
  ];
  const lacquer = [
    mkBox(0.34, 0.07, 0.34, 0, 1.71, 0),
    mkBox(0.38, 0.05, 0.38, 0, 2.31, 0),
  ];
  const roof = [
    mkBox(0.66, 0.06, 0.66, 0, 2.43, 0),
    mkCone(0.46, 0.28, 4, 0, 2.58, 0, Math.PI / 4),
  ];
  const glow = [mkBox(0.24, 0.42, 0.24, 0, 2.09, 0)];
  LANTERN_TPL = {
    stone: mergeUV(stone, SPAN.marble),
    lacquer: mergeUV(lacquer, SPAN.lacquer),
    roof: mergeUV(roof, SPAN.tile, true),
    glow: mergePlain(glow),
  };
  return LANTERN_TPL;
}

/**
 * Dãy cột đèn đá chạm khắc + lồng đèn lụa phát sáng (addGlow) đặt dọc lan can cầu tại mọi vị trí addLight.
 * Trả Group chứa 4 InstancedMesh nhẹ (0 đèn điểm động mới).
 */
export function bridgeLanternPiers(b, spots) {
  if (!spots || !spots.length) return null;
  const M = riverMats(), TPL = lanternTemplate();
  const grp = new THREE.Group();
  grp.name = `bridge-lanterns:${b.id || 'river'}`;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const P = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const addInst = (geo, mat, cast) => {
    if (!geo) return;
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach((sp, i) => {
      q.setFromAxisAngle(up, sp.ry || 0);
      im.setMatrixAt(i, m4.compose(P.set(sp.x, sp.y, sp.z), q, one));
    });
    im.castShadow = cast;
    im.receiveShadow = true;
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    grp.add(im);
  };
  addInst(TPL.stone, M.balustrade, true);
  addInst(TPL.lacquer, M.lacquer, false);
  addInst(TPL.roof, M.roofTile, true);
  addInst(TPL.glow, M.lanternGlow, false);
  return grp;
}

// --- Khuôn trụ buộc thuyền đá & ghế đá ven sông (1 InstancedMesh mỗi loại cho toàn thành) ---
let QUAY_PROPS = null;
function quayPropTemplates() {
  if (QUAY_PROPS) return QUAY_PROPS;
  // Trụ buộc thuyền đá granit (đáy y = 0, cao 0,74 m): chân vuông vát + thân bát giác + rãnh neo dây + mũ nấm
  const bollard = mergeUV([
    mkBox(0.46, 0.14, 0.46, 0, 0.07, 0),
    mkCyl(0.14, 0.18, 0.40, 8, 0, 0.34, 0, Math.PI / 8),
    mkCyl(0.115, 0.115, 0.06, 8, 0, 0.57, 0, Math.PI / 8),
    mkCyl(0.15, 0.19, 0.10, 8, 0, 0.65, 0, Math.PI / 8),
    mkCone(0.15, 0.06, 8, 0, 0.73, 0, Math.PI / 8),
  ], SPAN.stone);

  // Ghế đá ven sông chạm vân mây (rộng 2,2 m dọc X cục bộ, sâu 0,56 m dọc Z, mặt ngồi ĐÚNG y = 0,45 m)
  const benchParts = [
    // bản mặt ghế granit vát cấp (mặt trên y = 0,45 m)
    mkBox(2.20, 0.07, 0.56, 0, 0.415, 0),
    mkBox(2.12, 0.04, 0.50, 0, 0.36, 0),
    // thanh giằng nối giữa hai chân
    mkBox(1.36, 0.09, 0.12, 0, 0.16, 0),
  ];
  for (const sx of [-0.76, 0.76]) {
    benchParts.push(
      mkBox(0.24, 0.08, 0.52, sx, 0.04, 0),          // đế chân bè chạm đất y = 0
      mkBox(0.16, 0.26, 0.40, sx, 0.21, 0),          // thân chân đá thắt eo
      mkBox(0.10, 0.12, 0.46, sx - 0.11, 0.29, 0),   // tai mây trái
      mkBox(0.10, 0.12, 0.46, sx + 0.11, 0.29, 0),   // tai mây phải
    );
  }
  const bench = mergeUV(benchParts, SPAN.marble);
  QUAY_PROPS = { bollard, bench };
  return QUAY_PROPS;
}

function segDistXZ(x, z, a, b) {
  const vx = b.x - a.x, vz = b.z - a.z, ll = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / ll));
  return Math.hypot(x - a.x - vx * t, z - a.z - vz * t);
}

export const QUAY_WALL_CLEAR = -8; // cách tim tường thành (dày 13,6 m, mép trong −4,4 m) để kè & bậc bến nằm gọn trong thành
export function isQuaySegmentInCity(A, B, mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2) {
  return T.cityOctDist(mx, mz) <= QUAY_WALL_CLEAR
    && T.cityOctDist(A.x, A.z) <= QUAY_WALL_CLEAR
    && T.cityOctDist(B.x, B.z) <= QUAY_WALL_CLEAR;
}

export function createRiver(scene) {
  // v4 (thành ×10): sông Huyền Hà + Nam Khê chảy xuyên phía Nam thành giữa BỜ KÈ ĐÁ ĐỨNG
  // (mặt phố y 0 → mặt nước −6); dựng tường kè PBR phân tầng ướt/khô + mũ kè + bậc bến + trụ neo + ghế đá ngồi được.
  clearScope('river');
  const M = riverMats();
  const grp = new THREE.Group(); grp.name = 'river'; scene.add(grp);
  const TOP = 0.35, BED = -7.5, WET_TOP = -4.8; // dải ngấn nước: −7,5 → −4,8 (cao +1,2 m trên mực nước −6)
  const dockList = boatDocks();
  const quaySegs = [];
  const gaps = dockList.map((d) => ({ x: d.x, z: d.z, r: 4.5 })); // cửa bến thuyền: chừa trống vách kè để cập / lên bờ
  const wetGeos = [], dryGeos = [], capGeos = [];
  const lake = LAYOUT.water().lake;

  for (const ch of LAYOUT.water().channels) {
    const P = ch.pts;
    for (const side of [-1, 1]) {
      let lastStep = -1e9;
      for (let i = 0; i + 6 < P.length; i += 6) {
        const a = P[i], b = P[i + 6];
        const off = (p) => ({ x: p.x - p.tz * side * (p.w + 0.4), z: p.z + p.tx * side * (p.w + 0.4) });
        const A = off(a), B = off(b), mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
        if (!isQuaySegmentInCity(A, B, mx, mz)) continue; // chỉ trong thành (cả hai đầu A/B + tâm cách tường thành ≥ 8 m)
        if (Math.hypot(mx - lake.x, mz - lake.z) < lake.r + 20) continue;
        const len = Math.hypot(B.x - A.x, B.z - A.z) + 0.6, ry = Math.atan2(-(B.z - A.z), B.x - A.x);
        // 1) Chân kè ẩm rêu dưới / sát mực nước (−7,5 → −4,8) + thân kè đá khối khô (−4,8 → +0,35) + mũ kè vát cạnh
        wetGeos.push(mkBox(len, WET_TOP - BED, 1.08, mx, (WET_TOP + BED) / 2, mz, 0, ry));
        dryGeos.push(mkBox(len, TOP - WET_TOP, 1.0, mx, (TOP + WET_TOP) / 2, mz, 0, ry));
        capGeos.push(mkBox(len, 0.25, 1.46, mx, TOP + 0.125, mz, 0, ry));
        quaySegs.push({ A, B, len: Math.hypot(B.x - A.x, B.z - A.z), ry });
        // bậc bến xuống nước (người bơi lên bờ / chủ đò): 9 bậc 0,7 m — nền đi được (kèm bậc trung gian 0,35 m < STEP_UP)
        if (a.s - lastStep > 150) {
          lastStep = a.s;
          gaps.push({ x: A.x, z: A.z, r: 2.8 }); // cửa bậc bến rộng 4 m: chừa vách kè
          const nx = a.tz * side, nz = -a.tx * side; // hướng ra giữa dòng
          for (let j = 0; j < 9; j++) {
            const y = TOP - 0.7 * (j + 1), px = A.x + nx * (0.6 + j * 0.55), pz = A.z + nz * (0.6 + j * 0.55);
            const bucket = y <= WET_TOP ? wetGeos : dryGeos;
            bucket.push(mkBox(4, y - BED, 0.55, px, (y + BED) / 2, pz, 0, ry));
            addPlatform(px, pz, 4, 0.58, ry, y);
            // nửa bậc trung gian (cao +0,35 m) để người bước ra khỏi nước leo thẳng lên mặt kè y=0 không vướng STEP_UP 0,65
            const ym = y + 0.35, mx2 = A.x + nx * (0.325 + j * 0.55), mz2 = A.z + nz * (0.325 + j * 0.55);
            addPlatform(mx2, mz2, 4, 0.34, ry, Math.min(0, ym));
          }
        }
      }
    }
  }

  // Gộp toàn bộ tường kè thành 3 mesh PBR duy nhất (ướt / khô / mũ kè) với UV hộp theo mét (hết kéo giãn 36 m)
  for (const [list, mat, span, name] of [
    [wetGeos, M.quayWet, SPAN.stone, 'quay-wet'],
    [dryGeos, M.quayDry, SPAN.stone, 'quay-dry'],
    [capGeos, M.quayCap, SPAN.marble, 'quay-cap'],
  ]) {
    const geo = mergeUV(list, span);
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.castShadow = name === 'quay-cap';
    grp.add(mesh);
  }

  // va chạm mặt đứng tường kè theo cao độ (addSolid3 y ∈ [BED−1, 0,25]):
  // người đi trên bờ kè (y ≥ 0, chân + 0,3 = 0,30 > 0,25) không hề bị cản; người bơi dưới nước (y ~ −7) không chui ngang xuyên đá kè;
  // chừa toàn bộ cửa bậc bến (r 2,8 m) và 4 bến thuyền (r 4,5 m).
  for (const { A, B, len, ry } of quaySegs) {
    if (len < 0.5) continue;
    const ux = (B.x - A.x) / len, uz = (B.z - A.z) / len;
    const cuts = [];
    for (const gp of gaps) {
      const dx = gp.x - A.x, dz = gp.z - A.z, proj = dx * ux + dz * uz;
      if (proj < -gp.r || proj > len + gp.r) continue;
      const perp = Math.abs(dx * uz - dz * ux);
      if (perp > gp.r + 1.2) continue;
      const span = Math.sqrt(Math.max(0, (gp.r + 0.8) ** 2 - Math.max(0, perp - 0.5) ** 2));
      cuts.push([Math.max(0, proj - span), Math.min(len, proj + span)]);
    }
    cuts.sort((p, q) => p[0] - q[0]);
    let cur = 0;
    const emit = (s0, s1) => {
      if (s1 - s0 < 0.4) return;
      const sm = (s0 + s1) / 2;
      addSolid3(A.x + ux * sm, A.z + uz * sm, (s1 - s0) / 2 + 0.15, 0.52, ry, BED - 1, 0.25);
    };
    for (const [c0, c1] of cuts) { if (c0 > cur) emit(cur, c0); cur = Math.max(cur, c1); }
    if (cur < len) emit(cur, len);
  }

  // --- Đạo cụ lối dạo bờ kè 10 m (Huyền Hà & Nam Khê): trụ buộc thuyền đá + ghế đá ven sông ngồi được ---
  const allBridges = LAYOUT.bridges();
  const dryRoads = LAYOUT.roads().filter((r) => !r.bridge && Math.max(r.a.z, r.b.z) > 400);
  const clearOfEnv = (x, z, gapPad, bridgePad, waterPad) => {
    if (T.cityOctDist(x, z) > -18) return false;
    if (Math.hypot(x - lake.x, z - lake.z) < lake.r + 22) return false;
    if (isWater(x, z, waterPad) || Math.abs(T.heightAt(x, z)) > 0.25) return false;
    if (inPhuPlot(x, z)) return false;
    for (const gp of gaps) if (Math.hypot(gp.x - x, gp.z - z) < gp.r + gapPad) return false;
    for (const br of allBridges) {
      const l = localOf(br, x, z);
      if (Math.abs(l.t) < br.L + bridgePad && Math.abs(l.n) < br.W / 2 + 7) return false;
    }
    for (const rd of dryRoads) if (segDistXZ(x, z, rd.a, rd.b) < rd.w / 2 + 2.2) return false;
    return true;
  };

  const bollards = [];
  const benches = [];
  let benchIdx = 0;
  for (const ch of LAYOUT.water().channels) {
    const P = ch.pts;
    for (const side of [-1, 1]) {
      let lastBollard = -1e9;
      let lastBench = -1e9;
      for (let i = 2; i + 2 < P.length; i += 2) {
        const p = P[i];
        const outX = -p.tz * side, outZ = p.tx * side;      // từ tim sông lên bờ kè
        const faceX = -outX, faceZ = -outZ;                 // quay mặt ra dòng sông
        const facing = Math.atan2(faceX, faceZ);

        // 1) Trụ buộc thuyền đá sát mép mũ kè (cách mép nước 1,15 m, nhịp ~24 m)
        if (p.s - lastBollard >= 24) {
          const bx = p.x + outX * (p.w + 1.15), bz = p.z + outZ * (p.w + 1.15);
          if (clearOfEnv(bx, bz, 3.0, 6.0, 0.5) && !bollards.some((q) => Math.hypot(q.x - bx, q.z - bz) < 8)) {
            lastBollard = p.s;
            bollards.push({ x: bx, y: T.heightAt(bx, bz), z: bz, ry: facing });
            addSolidCircle(bx, bz, 0.26);
          }
        }

        // 2) Ghế đá ven sông trên lối dạo 10 m (cách mép nước 4,2 m, nhịp ~42 m, quay mặt ra sông, ngồi được 3 người)
        if (p.s - lastBench >= 42) {
          const bx = p.x + outX * (p.w + 4.2), bz = p.z + outZ * (p.w + 4.2);
          const standX = bx + faceX * 0.85, standZ = bz + faceZ * 0.85;
          if (
            clearOfEnv(bx, bz, 5.5, 10.0, 2.5)
            && !isWater(standX, standZ, 1.4)
            && !benches.some((q) => Math.hypot(q.x - bx, q.z - bz) < 14)
          ) {
            lastBench = p.s;
            const by = T.heightAt(bx, bz);
            benches.push({ x: bx, y: by, z: bz, ry: facing });
            registerBench({
              id: `river:bench_${benchIdx++}`,
              label: 'Ghế đá ven sông',
              pose: 'bench',
              scope: 'river',
              cx: bx,
              cy: by,
              cz: bz,
              facing,
              width: 2.2,
              capacity: 3,
              seatY: 0.45,
              standOffset: 0.85,
            });
            addSolid3(bx, bz, 1.08, 0.26, facing, by, by + 0.48);
          }
        }
      }
    }
  }

  const TPL = quayPropTemplates();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const P3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  if (bollards.length && TPL.bollard) {
    const im = new THREE.InstancedMesh(TPL.bollard, M.bollardStone, bollards.length);
    bollards.forEach((b, i) => {
      q.setFromAxisAngle(up, b.ry);
      im.setMatrixAt(i, m4.compose(P3.set(b.x, b.y, b.z), q, one));
    });
    im.castShadow = im.receiveShadow = true;
    im.name = 'quay-bollards';
    im.computeBoundingSphere();
    grp.add(im);
  }
  if (benches.length && TPL.bench) {
    const im = new THREE.InstancedMesh(TPL.bench, M.benchStone, benches.length);
    benches.forEach((b, i) => {
      q.setFromAxisAngle(up, b.ry);
      im.setMatrixAt(i, m4.compose(P3.set(b.x, b.y, b.z), q, one));
    });
    im.castShadow = im.receiveShadow = true;
    im.name = 'quay-benches';
    im.computeBoundingSphere();
    grp.add(im);
  }

  return { group: grp, update() {} };
}
