// ============================================================================
//  NGOẠI THÀNH BÁT QUÁI — dựng 3D theo cityblocks.js.
//   · Tường bát giác trung đoạn 420 + tháp góc + mã diện + 8 cổng lớn.
//   · ~1.800 nhà phố nhân bản theo 3 tầng chi tiết, chia lại theo ô 96 m quanh người chơi:
//       nhà < 22 m → model gốc (~80k tam giác, texture 1024, đổ bóng) — vài nhà sát người chơi
//       nhà < 55 m → model .lod1 (~10k tam giác, texture 512, đổ bóng — scripts/meshy-lod2.mjs)
//       ô < 140 m  → model .lod2 (~3k tam giác, texture 256, không đổ bóng)
//       xa hơn    → khối thủ tục (tường + mái 4 dốc, màu theo model) gộp 1 mesh mỗi ô
//     Va chạm nhà = hộp xoay (obstacles.addSolidOBB), không cắt lát model.
//   · Công trình mốc + lô chủ đề mỗi cung, đèn lồng dọc 8 đại lộ, cây sân trong.
// ============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as T from './terrain.js';
import * as BQ from './batquai.js';
import * as CB from './cityblocks.js';
import { loadModel, instanceModel, warmObject, getModelQuality, makeShadowOnly } from './assets.js';
import { addSolidOBB, addSolidCircle, addSolidSegment, addPlatform, addTall } from './obstacles.js';
import { addLight, glowAll } from './lights.js';
import { place, pond, field, yard, arena, nameBoard, mats } from './batquai3d.js';
import { footprints, addFootprint } from './collide.js'; // outerGates: footprint lầu cổng thủ tục
import * as CN from './canals.js';
import * as AK from './archkit.js';
import { innerHouses } from './innerfill.js';
import { procHouse, isProcHouse, procFar, VARIANTS } from './archcity/houses.js';
import { nhaXa } from './quanghoc/nhaxa.js';
import { TAM } from './quanghoc/tam.js';
import { outerGateTower, watchHouse, cornerLou, instancedLod } from './archcity/citywall.js';
import { archMats, boxUV, SPAN } from './archcity/mats.js';
import { waterGateBody } from './archcity/watergate.js';
import { weathered, spoutGeometry, SPOUT_STEP } from './archcity/weather.js';
import { waterGates as bridgeWaterGates, waterGateFrame, waterGateBays, localOf as bridgeLocalOf } from './bridges.js';
import { WATER_LEVEL, isWater, LAKE, QUAY_W } from './waterways.js';
import { stoneMaterial } from './ground-tex.js';
import { renderHouses, allHouses, roads4, inPhuPlot } from './city4.js';
import { yieldSlice, stagedFlush } from './loading/staged.js'; // nhường luồng khi dựng tiếp sau khi mở màn (tốc độ vào game — đợt 2)
import * as LAYOUT from './citylayout.js';

const H = (x, z) => T.heightAt(x, z);
const CLOSE = 0, NEAR = 36, MID = 68, FAR_VC = 220, FAR_MAX = 1200; // FAR_VC: tới đây là .vc2 (~2,5k, màu đỉnh) thay khối hộp — // v4: bậc theo TỪNG NHÀ — < 36 m BẢN GỐC có bóng (.lod1 nhìn gần vỡ mảnh) · < 68 m .lod1 · < 1,2 km khối xa nhân bản (2 lệnh vẽ) · xa hơn ẩn (sương). Bậc sát .mid tắt (nát)
const range = (a, b, s) => { const o = []; for (let x = a; x <= b; x += s) o.push(x); return o; };
const axisRy = (g) => Math.atan2(-g.dir[1], g.dir[0]); // x cục bộ dọc trục u của cung

// ---------------------------------------------------------------------------
// Tường Ngoại Thành + cổng
// ---------------------------------------------------------------------------
// A: trung đoạn (tường Ngoại Thành v4 = CITY.A 2.125), WH: cao tường
// TƯỜNG NGOẠI THÀNH (TUONG-THANH-MANIFEST, 2026-11-12 — tham chiếu tường thành Tây An nhà Minh): thành dốc (chân rộng hơn đỉnh),
// chân kè đá sáng, thân gạch xanh xám (vân theo mét), diềm ngói dưới tường chắn, tường chắn ngoài + răng cưa (nhịp 3,1 m),
// nữ tường phía trong, MÃ DIỆN nhô ra ~170 m một cái có lầu canh, tháp góc hai tầng lầu, cờ đuôi nheo màu hành của cung.
// Gộp theo vật liệu (≈ 10 lệnh vẽ cả vòng 14 km); răng cưa + cờ nhân bản.
let WALL_MATS = null;
function brickTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  let s = 917; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  g.fillStyle = '#5d5953'; g.fillRect(0, 0, 256, 256); // vữa
  const rowH = 8, bw = 32; // ô 256 px = 4 m → gạch 0,5 × 0,125 m
  for (let y = 0; y < 256; y += rowH) for (let x = -((y / rowH) % 2) * bw / 2; x < 256; x += bw) {
    const v = 0.82 + r() * 0.3, k = r() < 0.06 ? 0.8 : 1; // gạch xanh xám, thỉnh thoảng viên sẫm
    g.fillStyle = `rgb(${Math.round(139 * v * k)},${Math.round(134 * v * k)},${Math.round(124 * v * k)})`;
    g.fillRect(x + 1, y + 1, bw - 2, rowH - 2);
  }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(40,45,35,${0.04 + r() * 0.06})`; g.fillRect(r() * 256, 0, 2 + r() * 6, 256); } // vệt mưa / rêu
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.25, 0.25); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function wallMats() {
  if (WALL_MATS) return WALL_MATS;
  const M = mats();
  WALL_MATS = {
    brick: new THREE.MeshStandardMaterial({ map: brickTex(), roughness: 0.92 }),
    plinth: stoneMaterial({ seed: 71, rows: 4, repeat: [0.25, 0.25], base: '#aaa397', grout: '#6e685e', roughness: 0.9 }),
    cap: M.cap, red: M.red, roof: M.roof, gold: M.gold,
  };
  return WALL_MATS;
}
/** lăng trụ: đa giác mặt cắt [[u, y], …] (u ra ngoài) đùn dài len theo dọc tường; UV theo mét */
function prism(shape, len) {
  const sh = new THREE.Shape(shape.map(([u, y]) => new THREE.Vector2(u, y)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, steps: 1 });
  geo.translate(0, 0, -len / 2);
  return geo;
}
/** khung cục bộ (x = pháp tuyến ra ngoài của cung, y = lên, z = dọc tường) đặt tại (x, y, z) */
function frameOf(g, x, y, z) {
  const n = new THREE.Vector3(g.dir[0], 0, g.dir[1]).normalize(), up = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3().crossVectors(n, up);
  return new THREE.Matrix4().makeBasis(n, up, t).setPosition(x, y, z);
}
/** hộp có UV theo mét (vân gạch không bị kéo giãn) */
const boxM = (w, h, d) => { const b = new THREE.BoxGeometry(w, h, d); const uv = b.attributes.uv, n = b.attributes.normal; for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const [su, sv] = ax > 0.5 ? [d, h] : ay > 0.5 ? [w, d] : [w, h]; uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); } return b; };

// async (đợt 2 tốc độ vào game, 26/11): dựng sau khi mở màn theo khối nhường luồng (yieldSlice) — mỗi cạnh tường, mỗi tháp góc,
// mỗi phần gộp một khối. Trước khi mở màn yieldSlice đi tiếp ngay nên kết quả y hệt bản dựng một lượt.
export async function outerWall(grp, A = CB.OUTER_A, WH = 17) {
  const W = wallMats(), L = A * BQ.TAN8, h = CB.OUTER_GATE_W / 2 - 1;
  const TOP = WH - 1.5;                                  // mặt đi trên đỉnh (y tương đối chân tường)
  const IN0 = -4.2, IN1 = -3.5, OUT0 = 9, OUT1 = 3.5;    // mặt trong gần đứng · mặt ngoài dốc ~9°
  const outAt = (y) => OUT0 - ((y + 3) / (TOP + 3)) * (OUT0 - OUT1);
  const G = { brick: [], plinth: [], cap: [], red: [], roof: [], gold: [] };
  const merlons = [], flags = [], watch = [], corners = [];
  const put = (list, geo, m) => { geo.applyMatrix4(m); list.push(geo); };
  // răng cưa dọc một cạnh: khung m, mặt u, chân y, từ z0 tới z1 (theo trục z của khung)
  const crenel = (m, u, y, z0, z1) => { const n = Math.max(1, Math.round((z1 - z0) / 3.1)); for (let i = 0; i < n; i++) merlons.push(new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(u, y + 0.65, z0 + (i + 0.5) * (z1 - z0) / n))); };
  // THỦY MÔN (docs/THUY-MON-MANIFEST.md): sông xuyên tường → các khúc 24 m phủ mặt nước (+ 12 m bờ mỗi bên) không dựng thân
  // treo nữa; thân thủy môn (archcity/watergate.js) dựng liền khối trên đúng khoảng các khúc đó (tường chắn / răng cưa giữ)
  const WGS = A > 1500 && !globalThis.__noWaterGate ? bridgeWaterGates().map((w) => ({ w, f: waterGateFrame(w) })) : [];
  const wgOf = (g) => { const p0 = BQ.toWorld(g, A, 0), p1 = BQ.toWorld(g, A, 1), ex = p1.x - p0.x, ez = p1.z - p0.z, nn = Math.hypot(ex, ez); return WGS.map((q) => ({ ...q, v: ((q.w.x - p0.x) * ex + (q.w.z - p0.z) * ez) / nn, u: Math.abs(((q.w.x - p0.x) * g.dir[0] + (q.w.z - p0.z) * g.dir[1]) / Math.hypot(...g.dir)) })).filter((q) => q.u < 40 && Math.abs(q.v) < L + 5); };
  const wgBuilt = [];
  const whTpl = watchHouse(), clTpl = cornerLou();
  for (const g of BQ.GUA) {
    const col = new THREE.Color(g.color || '#c8452e');
    const gw = wgOf(g);
    for (const [v0, v1] of [[-L, -h], [h, L]]) {
      await yieldSlice();
      const len = v1 - v0, A0 = BQ.toWorld(g, A, v0), B0 = BQ.toWorld(g, A, v1), segRy = Math.atan2(-(B0.z - A0.z), B0.x - A0.x);
      // --- thân: khúc 24 m bám địa hình; khúc qua sông (thủy môn) gom vào wgSpan rồi tách va chạm quanh khoảng mở vòm nước
      const n = Math.max(1, Math.ceil(len / 24)), wgSpan = new Map(); // thủy môn → [v đầu, v cuối] các khúc bỏ thân
      for (let i = 0; i < n; i++) {
        const vc = v0 + (i + 0.5) * len / n, l = len / n + 0.3, c = BQ.toWorld(g, A, vc), wet = H(c.x, c.z) < -1.5, y = wet ? 0 : H(c.x, c.z), m = frameOf(g, c.x, y, c.z);
        const yb = wet ? 1 : -3;
        const q = gw.find((q) => Math.abs(vc - q.v) < q.f.wAlong / 2 + 12 + len / n / 2);
        if (q) { const r = wgSpan.get(q) || [Infinity, -Infinity]; wgSpan.set(q, [Math.min(r[0], vc - len / n / 2), Math.max(r[1], vc + len / n / 2)]); }
        else put(G.brick, prism([[IN0, yb], [outAt(yb), yb], [OUT1, TOP], [IN1, TOP]], l), m);
        if (!wet && !q) put(G.plinth, prism([[IN0 - 0.2, -3], [OUT0 + 0.4, -3], [outAt(3) + 0.4, 3], [IN0 - 0.2, 3]], l), m);
        put(G.cap, prism([[OUT1 - 0.2, TOP - 0.7], [OUT1 + 0.6, TOP - 0.7], [OUT1 + 0.6, TOP - 0.1], [OUT1 - 0.2, TOP]], l), m); // diềm
        put(G.brick, prism([[OUT1 - 0.8, TOP], [OUT1, TOP], [OUT1, TOP + 1.4], [OUT1 - 0.8, TOP + 1.4]], l), m);              // tường chắn ngoài
        put(G.brick, prism([[IN1, TOP], [IN1 + 0.6, TOP], [IN1 + 0.6, TOP + 1.1], [IN1, TOP + 1.1]], l), m);                  // nữ tường trong
        put(G.cap, prism([[IN1 - 0.1, TOP + 1.1], [IN1 + 0.7, TOP + 1.1], [IN1 + 0.7, TOP + 1.3], [IN1 - 0.1, TOP + 1.3]], l), m);
        crenel(m, OUT1 - 0.4, TOP + 1.4, -l / 2, l / 2);
      }
      // --- va chạm phần tường khô (tách quanh mọi thủy môn để lòng vòm nước thông, không chắn tường vô hình)
      const drySpans = [];
      let cur = v0;
      for (const [, [va, vb]] of [...wgSpan.entries()].sort((a, b) => a[1][0] - b[1][0])) {
        if (va > cur + 0.1) drySpans.push([cur, va]);
        cur = Math.max(cur, vb);
      }
      if (cur < v1 - 0.1) drySpans.push([cur, v1]);
      for (const [sa, sb] of drySpans) {
        const slen = sb - sa, a = BQ.toWorld(g, A + 2.4, sa), b = BQ.toWorld(g, A + 2.4, sb);
        addSolidSegment(a.x, a.z, b.x, b.z, 6.8);
        const c = BQ.toWorld(g, A, (sa + sb) / 2), y0 = H(c.x, c.z);
        addTall(c.x, c.z, slen / 2, 3.9, segRy, y0 + TOP);
        for (let k = 0; k < 4; k++) {
          const u0 = 3.9 + k * 1.33, cc = BQ.toWorld(g, A + u0 + 0.66, (sa + sb) / 2), yy = Math.min(TOP, ((OUT0 - u0) / (OUT0 - OUT1)) * (TOP + 3) - 3);
          addTall(cc.x, cc.z, slen / 2, 0.67, segRy, y0 + Math.max(1, yy));
        }
      }
      for (const [q, [va, vb]] of wgSpan) { // thân thủy môn liền khối trên khoảng khúc đã bỏ, tâm sông lệch zOff theo trục dọc khung
        const vm = (va + vb) / 2, c = BQ.toWorld(g, A, vm), m = frameOf(g, c.x, 0, c.z), ez = new THREE.Vector3().setFromMatrixColumn(m, 2), e1 = BQ.toWorld(g, A, vm + 1), sgn = Math.sign((e1.x - c.x) * ez.x + (e1.z - c.z) * ez.z) || 1;
        const body = waterGateBody({ span: vb - va + 0.3, zOff: sgn * (q.v - vm), wAlong: q.f.wAlong, TOP, IN0, OUT1, water: WATER_LEVEL });
        body.applyMatrix4(m); body.name = `thuymon:${q.w.id}`; grp.add(body); wgBuilt.push(q.w.id);
        // va chạm thủy môn: hai khối đầu cầu + toàn bộ trụ giữa + mũi rẽ nước đặc, lòng n vòm nước thông; đỉnh tường có platform đi qua
        const bays = waterGateBays(q.f.wAlong), uMid = (IN0 + OUT1) / 2, hu = (OUT1 - IN0) / 2, aRy = axisRy(g);
        const archVs = bays.centers.map((dz) => q.v + sgn * dz).sort((x, y) => x - y);
        for (let i = 0; i <= bays.n; i++) {
          const za = i === 0 ? va : archVs[i - 1] + bays.s / 2;
          const zb = i === bays.n ? vb : archVs[i] - bays.s / 2;
          if (zb - za <= 0.05) continue;
          const pc = BQ.toWorld(g, A + uMid, (za + zb) / 2);
          addSolidOBB(pc.x, pc.z, hu, (zb - za) / 2, aRy);
          addTall(pc.x, pc.z, hu, (zb - za) / 2, aRy, TOP);
        }
        const pierVs = [archVs[0] - bays.s / 2 - bays.p / 2, ...archVs.slice(0, -1).map((v, i) => (v + archVs[i + 1]) / 2), archVs[bays.n - 1] + bays.s / 2 + bays.p / 2];
        for (const pv of pierVs) {
          for (const [du, rr] of [[OUT1 + 1.2, 0.95], [OUT1 + 2.3, 0.5], [IN0 - 1.2, 0.95], [IN0 - 2.3, 0.5]]) {
            const np = BQ.toWorld(g, A + du, pv);
            addSolidCircle(np.x, np.z, rr);
            addTall(np.x, np.z, rr, rr, aRy, WATER_LEVEL + 4.3);
          }
        }
        const wc = BQ.toWorld(g, A + uMid, vm);
        addPlatform(wc.x, wc.z, OUT1 - IN0, vb - va, aRy, TOP, WATER_LEVEL + bays.crown);
      }
      // --- cờ đuôi nheo mỗi 30 m (màu hành của cung)
      for (let v = v0 + 15; v < v1 - 5; v += 30) { const c = BQ.toWorld(g, A + OUT1 - 0.4, v), y = Math.max(0, H(c.x, c.z)); flags.push({ x: c.x, y: y + TOP + 2.7, z: c.z, ry: segRy, col }); }
      // --- mã diện ~170 m một cái (chừa 60 m cạnh cổng, 40 m cạnh góc) + lầu canh
      const span = Math.abs(len) - 100, nb = Math.max(1, Math.round(span / 170));
      for (let k = 0; k < nb; k++) {
        const vb = (v0 < 0 ? v0 + 40 : v0 + 60) + (k + 0.5) * span / nb;
        // không đặt mã diện / lầu canh chồng khoảng thủy môn (tránh bịt vòm nước)
        if ([...wgSpan.values()].some(([va, vb2]) => vb + 12.4 + 4 > va && vb - 12.4 - 4 < vb2)) continue;
        const c = BQ.toWorld(g, A, vb), y = Math.max(0, H(c.x, c.z)), m = frameOf(g, c.x, y, c.z);
        put(G.brick, prism([[OUT1 - 0.5, -3], [19, -3], [16.5, TOP], [OUT1 - 0.5, TOP]], 24), m);
        put(G.plinth, prism([[OUT1, -3], [19.4, -3], [18.9, 3], [OUT1, 3]], 24.8), m);
        put(G.cap, prism([[16.3, TOP - 0.7], [17.1, TOP - 0.7], [17.1, TOP - 0.1], [16.3, TOP]], 24.6), m);
        put(G.brick, prism([[15.7, TOP], [16.5, TOP], [16.5, TOP + 1.4], [15.7, TOP + 1.4]], 24), m);
        crenel(m, 16.1, TOP + 1.4, -12, 12);
        for (const s of [-1, 1]) {
          const b = boxM(16.5 - OUT1, 1.4, 0.8); b.translate((16.5 + OUT1) / 2, TOP + 0.7, s * 11.6); put(G.brick, b, m);
          const mm = new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(0, 0, s * 11.6).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2)));
          crenel(mm, 0, TOP + 1.4, OUT1 + 1, 15.5); // khung xoay: trục z mới chạy theo u
        }
        // lầu canh: nền đá, thân son, hiên, mái chóp ngói, chóp vàng
        { const base = boxM(9, 0.6, 12); base.translate(10, TOP + 0.3, 0); put(G.plinth, base, m);
          watch.push(new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(10, TOP + 0.6, 0))); } // lầu canh thủ tục (archcity/citywall.watchHouse) — trước: hộp son + nón 4 cạnh
        { const cc = BQ.toWorld(g, A + 11, vb); addSolidOBB(cc.x, cc.z, 8.2, 12.2, axisRy(g)); addTall(cc.x, cc.z, 8.2, 12.2, axisRy(g), y + TOP);
          const ch = BQ.toWorld(g, A + 10, vb); addTall(ch.x, ch.z, 3.86, 5.36, axisRy(g), y + TOP + 6.6); }
      }
    }
  }
  // --- tháp góc: đế bát giác dốc + hai tầng lầu son, hai mái
  for (const p of BQ.octVertices(A)) {
    await yieldSlice();
    const y = Math.max(0, H(p.x, p.z));
    const add = (list, geo, yy) => { geo.rotateY(Math.PI / 8); geo.translate(p.x, y + yy, p.z); list.push(geo); };
    add(G.brick, new THREE.CylinderGeometry(15, 18, TOP + 3, 8), (TOP - 3) / 2);
    add(G.plinth, new THREE.CylinderGeometry(18.4, 18.8, 6, 8), 0);
    add(G.cap, new THREE.CylinderGeometry(15.8, 15.6, 0.7, 8), TOP - 0.35);
    add(G.brick, new THREE.CylinderGeometry(15.4, 15.4, 1.4, 8, 1, true), TOP + 0.7);
    add(G.plinth, new THREE.CylinderGeometry(11, 11.5, 0.8, 8), TOP + 0.4);
    const louRy = Math.atan2(p.x, p.z);
    corners.push({ x: p.x, y: y + TOP + 0.8, z: p.z, ry: louRy }); // giác lâu 2 tầng thủ tục — trước: trụ son + 2 nón + quả cầu
    for (let k = 0; k < 8; k++) {
      const a = (k + 0.5) * Math.PI / 4 + Math.PI / 8, x = p.x + Math.cos(a) * 15.1, z = p.z + Math.sin(a) * 15.1, t = a + Math.PI / 2;
      for (const s of [-1, 1]) merlons.push(new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(t) * s * 2.6, y + TOP + 2.05, z + Math.sin(t) * s * 2.6), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a), new THREE.Vector3(1, 1, 1)));
    }
    addSolidCircle(p.x, p.z, 18.8);
    addTall(p.x, p.z, 15.2, 15.2, Math.PI / 8, y + TOP);
    addTall(p.x, p.z, clTpl.info.PW / 2, clTpl.info.PD / 2, louRy, y + TOP + 0.8 + clTpl.info.top);
  }
  // --- gộp theo vật liệu — (2026-11-19) vật liệu lặp theo mét (gạch xanh / đá / vữa đỏ / ngói, archcity/mats.js), UV chiếu hộp theo mét thế giới
  const AM = archMats(), WM = { brick: AM.brick, plinth: AM.stone, cap: AM.brickDark, red: AM.plasterRed, roof: AM.tileGray, gold: W.gold };
  // (2026-11-20) phong hoá mặt tường (archcity/weather.js, docs/VET-BAN-TUONG-MANIFEST.md): bản sao riêng của tường — nhà khác không đổi
  const WX = !globalThis.__noWallWeather;
  if (WX) for (const k of ['brick', 'plinth', 'cap']) WM[k] = weathered(WM[k], { top: TOP });
  if (WX) grp.traverse((o) => { if (o.isMesh && o.name === 'wg-brick') o.material = WM.brick; }); // thân thủy môn cùng phong hoá
  // (đợt 2) đổi sang không chỉ số TỪNG PHẦN rồi mới gộp (trước đây đổi hết một lượt ngay trong lời gọi gộp) — sau khi mở màn
  // mỗi khối ≈ 3 ms rồi nhường; mergeGeometries chỉ còn chép mảng. Kết quả y hệt: mọi mảnh có chỉ số đều được thay bản không chỉ số.
  { // (đợt 2) đổi sang không chỉ số TỪNG PHẦN rồi mới gộp — sau khi mở màn mỗi khối theo ngân sách rồi nhường; mergeGeometries chỉ còn chép mảng
    for (const list of Object.values(G)) for (let j = 0; j < list.length; j++) {
      await yieldSlice();
      const q = list[j]; if (!q.index) continue; const g2 = q.toNonIndexed(); q.dispose(); list[j] = g2;
    } }
  for (const [k, list] of Object.entries(G)) {
    if (!list.length) continue;
    let geo = mergeGeometries(list, false); list.forEach((q) => q.dispose());
    if (WM[k].userData.tiled) geo = boxUV(geo, { span: SPAN[WM[k].userData.tiled], roof: k === 'roof' });
    const o = new THREE.Mesh(geo, WM[k]); o.castShadow = k !== 'gold'; o.receiveShadow = true; o.name = `wall-${k}`; grp.add(o);
  }
  grp.add(instancedLod(whTpl.group, watch, { near: 260, hide: 1600, name: 'wall-watch' }));
  grp.add(instancedLod(clTpl.group, corners.map((c) => new THREE.Matrix4().makeRotationY(c.ry).setPosition(c.x, c.y, c.z)), { near: 320, hide: 2600, name: 'wall-cornerlou' }));
  // răng cưa (nhân bản): 2,0 × 1,3 × 0,8 m
  { const geo = boxUV(boxM(0.8, 1.3, 2.0), { span: SPAN.brick }); const im = new THREE.InstancedMesh(geo, AM.brickDark, merlons.length); merlons.forEach((mm, i) => im.setMatrixAt(i, mm)); im.castShadow = true; im.receiveShadow = true; im.name = 'wall-merlons'; grp.add(im); }
  // máng thoát nước mặt trong mỗi SPOUT_STEP m (tường Tây An: 40–60 m) — đặt đúng chỗ shader vẽ vệt sẫm (s ≡ 0 mod bước)
  if (WX && A > 1500) {
    const spouts = [];
    for (const g of BQ.GUA) {
      const d = Math.hypot(...g.dir), nx = -g.dir[0] / d, nz = -g.dir[1] / d, tx = -nz, tz = nx; // pháp tuyến mặt trong, tiếp tuyến như shader
      const P = (v) => BQ.toWorld(g, A + IN1, v), p0 = P(0), p1 = P(1), k = (p1.x - p0.x) * tx + (p1.z - p0.z) * tz, s0 = p0.x * tx + p0.z * tz;
      for (let j = Math.ceil(Math.min(s0 - k * L, s0 + k * L) / SPOUT_STEP); j * SPOUT_STEP <= Math.max(s0 - k * L, s0 + k * L); j++) {
        const v = (j * SPOUT_STEP - s0) / k; if (Math.abs(v) < h + 20 || Math.abs(v) > L - 30) continue;
        const c = P(v), y = Math.max(0, H(c.x, c.z)); if (H(c.x, c.z) < -1.5) continue; // không đặt trên thủy môn / mặt nước
        spouts.push(new THREE.Matrix4().makeRotationY(Math.atan2(-nz, nx)).setPosition(c.x, y + TOP - 0.6, c.z));
      }
    }
    const im = new THREE.InstancedMesh(boxUV(spoutGeometry(), { span: SPAN.stone }), AM.stone, spouts.length); spouts.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = im.receiveShadow = true; im.name = 'wall-spouts'; grp.add(im);
  }
  // cờ: cán + lá đuôi nheo (màu theo hành của cung)
  if (flags.length) {
    const pole = new THREE.CylinderGeometry(0.07, 0.09, 5.4, 5), flag = new THREE.BufferGeometry();
    flag.setAttribute('position', new THREE.Float32BufferAttribute([0, 2.4, 0, 0, 0.9, 0, 0, 1.65, 2.6, 0, 1.65, 2.6, 0, 0.9, 0, 0, 2.4, 0], 3)); flag.computeVertexNormals();
    const imP = new THREE.InstancedMesh(pole, W.cap, flags.length), imF = new THREE.InstancedMesh(flag, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), flags.length);
    const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    flags.forEach((f, i) => { q.setFromAxisAngle(up, f.ry + Math.PI / 2); imP.setMatrixAt(i, mm.compose(new THREE.Vector3(f.x, f.y, f.z), q, one)); imF.setMatrixAt(i, mm.compose(new THREE.Vector3(f.x, f.y + 0.3, f.z), q, one)); imF.setColorAt(i, f.col); });
    imP.name = 'wall-flagpoles'; imF.name = 'wall-flags'; grp.add(imP, imF);
  }
}
const corridor = (x, z, ry, hw) => (px, pz) => Math.abs(Math.cos(ry) * (px - x) - Math.sin(ry) * (pz - z)) > hw;
const corridors = (x, z, ry, arches, pad = 0.25) => (px, pz) => {
  const lx = Math.cos(ry) * (px - x) - Math.sin(ry) * (pz - z);
  return !arches.some((a) => Math.abs(lx - a.cx) < a.w / 2 - pad);
};
let OGT = null;
export async function outerGates(grp, A = CB.OUTER_A, WH = 17) {
  for (const g of BQ.GUA) {
    await yieldSlice(); // mỗi cổng một khối (dựng sau khi mở màn)
    const p = BQ.toWorld(g, A, 0), ry = BQ.faceAxis(g, true);
    if (CN.inCanal(p.x, p.z)) { waterGate(grp, g, A, WH); continue; } // kênh xuyên tường: thủy môn
    // (2026-11-19) lầu cổng thủ tục (archcity/citywall.outerGateTower) thay city_gate Meshy (trắng loang, thấp hơn tường 34 m):
    //   đài gạch cao tới mặt tường, 3 vòm (giữa 14 m + hai vòm bên 9 m đều thông), lầu 9 gian 2 tầng đấu củng; tâm đài ở giữa bề dày tường (u + 2,4)
    if (A > 500) {
      OGT ||= outerGateTower({ W: CB.OUTER_GATE_W * 1.45, D: 18, H: WH - 0.5 });
      const c = BQ.toWorld(g, A + 2.4, 0), y = H(c.x, c.z), o = OGT.group.clone(); o.position.set(c.x, y, c.z); o.rotation.y = ry; o.name = 'outergate'; grp.add(o);
      const cs = Math.cos(ry), sn = Math.sin(ry), hd = OGT.info.D / 2;
      for (const [x0, x1] of OGT.info.piers) {
        const hw = (x1 - x0) / 2; if (hw <= 0.05) continue;
        const mx = (x0 + x1) / 2, wx = c.x + mx * cs, wz = c.z - mx * sn;
        addSolidOBB(wx, wz, hw, hd, ry);
        addTall(wx, wz, hw, hd, ry, y + OGT.info.H);
      }
      addFootprint(o, { keep: corridors(c.x, c.z, ry, OGT.info.arches, 0.25) });
      continue;
    }
    const r = await place(grp, ['city_gate', 'gate_sect'], { fit: { width: CB.OUTER_GATE_W * (A > 500 ? 1.45 : 1.25) }, at: { x: p.x, y: H(p.x, p.z), z: p.z, ry }, keep: corridor(p.x, p.z, ry, 6) });
    // §4(5) (vá 2026-11-14): cổng thành Ngoại (A > 500 ⇒ fit 56×1,45 = RỘNG 81 m) bùng CAO tới
    // ~62,7 m vì model cao/rộng ≈ 0,77 — kẹp scale.y × 0,61 về đỉnh ~38 m (quy chiếu Thiên An Môn
    // 34,7), giữ scale.x/z; neo đáy về mặt đất (placeModel căn đáy theo bbox TRƯỚC khi co) và hạ
    // đỉnh leo trèo của bản ghi footprint theo đỉnh mới. keep corridor(...,6) là toạ độ thế giới
    // theo mét — lối qua vòm rộng 12 m vẫn thông, không cần co hệ số.
    if (r?.obj && A > 500) {
      r.obj.scale.y *= 0.61;
      r.obj.updateMatrixWorld(true);
      const ground = H(p.x, p.z), b = new THREE.Box3().setFromObject(r.obj);
      r.obj.position.y += ground - b.min.y;
      r.obj.updateMatrixWorld(true);
      const rec = footprints().find((q) => q.obj === r.obj);
      if (rec) for (const t of rec.own.tops) t.top = Math.min(t.top, b.max.y); // addTall đã ghi đỉnh ~62,7 khi chưa co
    }
  }
}

// THỦY MÔN (2026-11-10): cổng nước ở chỗ kênh xuyên tường Trung Thành (Khảm, Tốn) và Ngoại Thành (Tốn) — vòm nước
// giữa rộng 22 m, cao 7 m trên mặt nước (thuyền hoa, đò, thuyền hàng qua; thuyền buồm cột cao không qua), hai cổng
// đường bộ hai bên (v ±11,8…±19, cao 6 m), trụ đá lấp kín phần còn lại của khe tường (|v| < 27), lầu cổng trên đỉnh.
export const WATER_GATE = { arch: 22, clear: 7, road: [11.8, 19], roadH: 6, depth: 12 };
function waterGate(grp, g, A, WH) {
  const M = mats(), ry = axisRy(g), WG = WATER_GATE, gap = CB.OUTER_GATE_W / 2 - 1, wl = CN.CANAL_WATER;
  const geos = [], caps = [];
  const box = (u0, u1, v0, v1, y0, y1, list = geos) => {
    const c = BQ.toWorld(g, (u0 + u1) / 2 + A, (v0 + v1) / 2), b = new THREE.BoxGeometry(u1 - u0, y1 - y0, v1 - v0);
    b.rotateY(ry); b.translate(c.x, (y0 + y1) / 2, c.z); list.push(b);
  };
  const D = WG.depth / 2, top = WH - 1.5;
  for (const s of [-1, 1]) {
    const v = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    // trụ ngoài (đặc) + trụ giữa nước / đường (mỏng, đứng trên bờ kè)
    box(-D, D, ...v(WG.road[1], gap + 1), CN.CANAL_BED, top);
    box(-D, D, ...v(WG.arch / 2, WG.road[0]), CN.CANAL_BED, top);
    // xà trên cổng đường bộ
    box(-D, D, ...v(WG.road[0], WG.road[1]), WG.roadH, top);
    const po = BQ.toWorld(g, A, s * ((WG.road[1] + gap + 1) / 2)); addSolidOBB(po.x, po.z, D + 0.3, ((gap + 1) - WG.road[1]) / 2 + 0.3, ry);
    const pi = BQ.toWorld(g, A, s * ((WG.arch / 2 + WG.road[0]) / 2)); addSolidOBB(pi.x, pi.z, D + 0.3, (WG.road[0] - WG.arch / 2) / 2 + 0.2, ry);
  }
  // xà vòm nước (đáy xà = mặt nước + tĩnh không) + vòm cuốn trang trí
  box(-D, D, -WG.arch / 2, WG.arch / 2, wl + WG.clear, top);
  box(-D - 0.6, D + 0.6, -gap - 1.4, gap + 1.4, top, top + 1.4, caps);
  const mesh = (list, mat) => { const geo = mergeGeometries(list, false); list.forEach((q) => q.dispose()); const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; grp.add(o); return o; };
  mesh(geos, M.wall); mesh(caps, M.cap);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(WG.arch / 2, 0.7, 6, 24, Math.PI), M.cap);
  for (const du of [-D - 0.35, D + 0.35]) { const a = arch.clone(); const c = BQ.toWorld(g, A + du, 0); a.position.set(c.x, wl + WG.clear - WG.arch / 2 + 0.8, c.z); a.rotation.y = ry + Math.PI / 2; a.scale.y = 0.62; grp.add(a); }
  // lầu cổng trên đỉnh
  const { base, shell } = AK.gateHouse({ w: WG.depth - 2, d: gap * 2 - 6, h: 5, plinth: 0.4, roof: 'grey', main: true });
  for (const o of [base, shell]) { const c = BQ.toWorld(g, A, 0); o.position.set(c.x, top + 1.4, c.z); o.rotation.y = ry; grp.add(o); }
}

// ---------------------------------------------------------------------------
// Nhà phố: 3 tầng chi tiết theo ô
// ---------------------------------------------------------------------------
// bản .lod2 (texture 256) giữ hệ số kim loại của bản gốc nhưng mất chi tiết bản đồ → nhà trông như bạc;
// dùng vật liệu riêng không kim loại, nhám
const MATTE = new Map();
const matte = (m) => { if (m.vertexColors) return m; if (!MATTE.has(m)) { const c = m.clone(); c.metalness = 0; c.metalnessMap = null; c.roughness = 0.9; c.roughnessMap = null; MATTE.set(m, c); } return MATTE.get(m); };
// bậc gần / sát: giữ bản đồ nhám nhưng bỏ kim loại → cùng họ sắc với bậc vừa (hết «đổi màu» khi qua ngưỡng 40 m)
const DIEL = new Map();
const diel = (m) => { if (m.vertexColors) return m; if (!DIEL.has(m)) { const c = m.clone(); c.metalness = 0; c.metalnessMap = null; c.roughness = Math.max(0.75, c.roughness); DIEL.set(m, c); } return DIEL.get(m); };
// Tỷ lệ nhà thật (2026-11-10): mô hình giữ tỷ lệ gốc theo mặt tiền (nhà 2 tầng ≈ 7–8 m, 1 tầng 4–6 m bên cạnh người 1,72 m);
// bỏ «×1,3 phố tu tiên» + kéo cao ngẫu nhiên (từng làm nhà 11–16 m, cửa cao ~3 m). Nhà liền vách: mẫu lấp đủ bề ngang lô
// (chồng mép mái 1,5%) — mẫu đổi ở lớp hình không còn bị thu hẹp để hở hai bên; chiều sâu ép vừa lô khi mẫu sâu hơn.
// §4(1) AAA 2026-11-14: trần an toàn cho nhánh không-ht (nhà innerfill không có ht → houseScale
// nhánh HCAP): bản 2 tầng AAA kẹp 8,6 (luật 8,0 ± 0,6), bản gác lửng C kẹp 6,8; bản 1 tầng tự thấp.
const HCAP = { bq_drum_tower: 16, bq_tower_house: 11, bq_granary: 10, bq_yamen: 12, lib_lib_house_a2: 8.6, lib_lib_house_b2: 8.6, lib_house_c2: 6.8 };
export const houseScale = (h, size) => {
  // nhà thủ tục (archcity/houses.js): CAO GIỮ NGUYÊN theo người (±4 %), chỉ co ngang theo lô và sâu kẹp 0,8–1,35
  if (isProcHouse(h.id)) {
    const kx = ((h.lotF || h.f) * 1.015) / (size.x || 1), kz = h.d ? Math.min(1.35, Math.max(0.8, h.d / (size.z || 1))) : 1;
    const ky = 0.97 + (((Math.abs(Math.sin(h.x * 12.9898 + h.z * 78.233)) * 43758.5453) % 1) * 0.07);
    return { kx, ky, kz };
  }
  const kx = ((h.lotF || h.f) * 1.015) / (size.x || 1);
  const kz = h.d ? (h.ht ? Math.min(kx * 1.5, h.d / (size.z || 1)) : Math.min(kx, h.d / (size.z || 1))) : kx; // v5: nhà ống — kéo sâu tới 1,5× cho kín lô
  // v5 (THANH-MANIFEST §3.5): chiều cao mái đích theo cấp đường (city4 đã chọn model gần đích; kéo dọc ≤ 0,85–1,25 lần)
  if (h.ht) return { kx, ky: Math.min(kx * 1.25, Math.max(kx * 0.85, h.ht / (size.y || 1))), kz };
  const vary = 1 + Math.min(0.12, Math.max(-0.04, ((h.ys || 1) - 1) * 0.2)); // nhịp cao thấp nhẹ (≤ 12%)
  const ky = Math.min(kx * vary, (HCAP[h.id] || 10.5) / (size.y || 1));
  return { kx, ky, kz };
};
export const houseHeight = (h, sp) => {
  if (isProcHouse(h.id)) return procHouse(h.id).H;
  const nat = (h.lotF || h.f) * 1.015 * sp.hd;
  if (h.ht) return Math.min(nat * 1.25, Math.max(nat * 0.85, h.ht));
  return Math.min(nat * (1 + Math.min(0.12, Math.max(-0.04, ((h.ys || 1) - 1) * 0.2))), HCAP[h.id] || 10.5);
};
// chỉ đổ bóng: không ghi màu / độ sâu ở lượt vẽ chính (lượt bóng dùng vật liệu độ sâu riêng của three)
// `fill` (đợt 2 tốc độ vào game): danh sách slot cần ghi ma trận ngay lúc dựng (mặc định: cả danh sách). Bộ đệm đủ chỗ
// cho cả `houses`; nhà dựng thêm sau khi mở màn được ghi bằng fill([...]) — ghi lại chỉ là sao chép mảng.
export function instancedSet(gltf, houses, { shadow, flat = false, fill = null }) {
  const root = gltf.scene; root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const meshes = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const f = flat ? matte : diel;
    const im = new THREE.InstancedMesh(o.geometry, Array.isArray(o.material) ? o.material.map(f) : f(o.material), houses.length);
    im.castShadow = shadow; im.receiveShadow = true; im.count = 0; im.frustumCulled = false; im.visible = false;
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(houses.length * 3).fill(1), 3); // tông màu theo cung (citylook.js)
    meshes.push({ im, local: o.matrixWorld.clone() });
  });
  const cols = new Float32Array(houses.length * 3).fill(1);
  houses.forEach((h, i) => { if (h.tint) cols.set(h.tint, i * 3); });
  // ma trận dựng sẵn cho từng nhà × từng mesh con (ghi lại chỉ là sao chép mảng)
  const M = new THREE.Matrix4(), B = new THREE.Matrix4(), S = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const mats4 = meshes.map(() => new Float32Array(houses.length * 16));
  const fillAll = (js) => {
    for (const i of js) {
      const h = houses[i];
      const { kx, ky, kz } = houseScale(h, size), k = kz;
      B.makeTranslation(-center.x, -box.min.y, -center.z).premultiply(S.makeScale(kx, ky, kz));
      q.setFromAxisAngle(up, h.ry);
      // mẫu nông hơn khung nhà (mặt tiền tiệm, nhà đặc trưng): đẩy ra sát mặt phố, cửa nằm đúng chỗ cửa cũ
      const sh = h.d ? Math.max(0, (h.d - size.z * k) / 2) : 0;
      meshes.forEach((m, j) => { M.compose(P.set(h.x + Math.sin(h.ry) * sh, h.y, h.z + Math.cos(h.ry) * sh), q, one).multiply(B).multiply(m.local); M.toArray(mats4[j], i * 16); });
    }
  };
  fillAll(fill || houses.map((_, i) => i));
  return {
    meshes,
    fill: fillAll,
    write(idxList) {
      meshes.forEach((m, j) => {
        const dst = m.im.instanceMatrix.array, src = mats4[j];
        const cd = m.im.instanceColor.array;
        idxList.forEach((hi, n) => { dst.set(src.subarray(hi * 16, hi * 16 + 16), n * 16); cd.set(cols.subarray(hi * 3, hi * 3 + 3), n * 3); });
        m.im.count = idxList.length; m.im.visible = idxList.length > 0; // bộ rỗng không tốn lệnh vẽ (26 mẫu × 3 tầng)
        if (idxList.length) { m.im.instanceMatrix.needsUpdate = true; m.im.instanceColor.needsUpdate = true; }
      });
    },
  };
}
// mái chái (hip roof) kiểu Á Đông: mép mái hắt nhẹ, bờ nóc dài ~55% mặt tiền — không phải chóp nón
function hipRoof(W, D, Hh, y0) {
  const w = W / 2, d = D / 2, r = W * 0.28, lift = Hh * 0.12, y1 = y0 + Hh;
  // 4 góc mép mái (hắt lên một chút) + 2 đầu bờ nóc
  const A = [-w, y0 + lift, -d], B = [w, y0 + lift, -d], C = [w, y0 + lift, d], Dd = [-w, y0 + lift, d];
  const E = [-r, y1, 0], F = [r, y1, 0];
  const mid = (p, q) => [(p[0] + q[0]) / 2, y0, (p[2] + q[2]) / 2]; // giữa mép võng xuống (đường cong mái)
  const ab = mid(A, B), cd = mid(C, Dd);
  const tris = [A, ab, E, ab, F, E, ab, B, F, C, cd, F, cd, E, F, cd, Dd, E, B, C, F, Dd, A, E];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return g;
}
// khối xa: tường + mái 4 dốc, màu theo model (lệch sáng tối nhẹ), gộp theo ô
function farGeometry(list) {
  const geos = [], col = new THREE.Color(), tmp = new THREE.Color();
  for (const h of list) {
    const sp = CB.HOUSE_SPECS[h.id], Ht = houseHeight(h, sp), wh = Ht * 0.55, rh = Ht * 0.45, F = (h.lotF || h.f);
    const tint = 0.9 + ((h.x * 7.31 + h.z * 3.17) % 1 + 1) % 1 * 0.2;
    const wall = new THREE.BoxGeometry(F * 1.0, wh, h.d * 0.94); wall.translate(0, wh / 2, 0);
    const roof = hipRoof(F * 1.06, h.d * 1.18, rh, wh);
    for (const [geo, c] of [[wall, sp.wall], [roof, sp.roof]]) {
      const g2 = geo.index ? geo.toNonIndexed() : geo; geo !== g2 && geo.dispose();
      col.set(c).multiplyScalar(tint); if (h.tint) col.multiply(tmp.setRGB(h.tint[0], h.tint[1], h.tint[2])); tmp.copy(col);
      const n = g2.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = tmp.r; arr[i * 3 + 1] = tmp.g; arr[i * 3 + 2] = tmp.b; }
      g2.setAttribute('color', new THREE.BufferAttribute(arr, 3)); g2.deleteAttribute('uv');
      g2.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(h.x, h.y, h.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h.ry), new THREE.Vector3(1, 1, 1)));
      geos.push(g2);
    }
  }
  const out = mergeGeometries(geos, false); geos.forEach((g) => g.dispose());
  return out;
}
const farMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
const farMatI = new THREE.MeshStandardMaterial({ roughness: 0.92, flatShading: true });
/** khối xa nhân bản: khối đơn vị (rộng 1, cao 1, sâu 1) co giãn (F, Ht, d) — cùng tỉ lệ farGeometry (tường 0,55 · mái 0,45)
 *  `fill(a, b)` (đợt 2 tốc độ vào game): ghi ma trận / màu của nhà a…b−1 — lúc vào game chỉ ghi phần gần chỗ xuất hiện,
 *  phần xa ghi tiếp sau khi mở màn. Nhà chưa ghi (tierOf = 3) không được write() gôm → không vẽ ở gốc toạ độ. */
function farInstances(houses) {
  const n = houses.length;
  const wallG = new THREE.BoxGeometry(1, 0.55, 0.94); wallG.translate(0, 0.275, 0);
  const roofG = hipRoof(1.06, 1.18, 0.45, 0.55);
  const mk = (g) => { const im = new THREE.InstancedMesh(g, farMatI, n); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; return im; };
  const wall = mk(wallG), roof = mk(roofG);
  const M = new Float32Array(n * 16), CW = new Float32Array(n * 3), CR = new Float32Array(n * 3);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), col = new THREE.Color(), tmp = new THREE.Color();
  const fill = (from, to = from + 1) => {
    for (let i = from; i < to; i++) {
      const h = houses[i];
      const sp = CB.HOUSE_SPECS[h.id] || CB.HOUSE_SPECS.bq_house_tiled, Ht = houseHeight(h, sp), F = (h.lotF || h.f);
      const tint = 0.9 + ((h.x * 7.31 + h.z * 3.17) % 1 + 1) % 1 * 0.2;
      m4.compose(P.set(h.x, h.y, h.z), q.setFromAxisAngle(up, h.ry), S.set(F, Ht, h.d)).toArray(M, i * 16);
      for (const [c, arr] of [[sp.wall, CW], [sp.roof, CR]]) { col.set(c).multiplyScalar(tint); if (h.tint) col.multiply(tmp.setRGB(h.tint[0], h.tint[1], h.tint[2])); arr.set([col.r, col.g, col.b], i * 3); }
    }
  };
  return {
    wall, roof, fill,
    write(tierOf) {
      let k = 0;
      const wm = wall.instanceMatrix.array, rm = roof.instanceMatrix.array, wc = wall.instanceColor.array, rc = roof.instanceColor.array;
      for (let i = 0; i < n; i++) if (tierOf[i] === 2) { wm.set(M.subarray(i * 16, i * 16 + 16), k * 16); rm.set(M.subarray(i * 16, i * 16 + 16), k * 16); wc.set(CW.subarray(i * 3, i * 3 + 3), k * 3); rc.set(CR.subarray(i * 3, i * 3 + 3), k * 3); k++; }
      for (const im of [wall, roof]) { im.count = k; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    },
  };
}

// ---------------------------------------------------------------------------
// ĐỒ PHỐ VEN ĐƯỜNG AAA v4 (citylayout.js / city4.roads4): rải xe hàng / thùng hàng / cột phướng
// (lib_lib_prop_cart / crate / pole) + biển ngang & đèn lồng treo (lib_lib_signage_kit) dọc các
// ĐẠI LỘ 32 m & ĐƯỜNG VÀNH 24 m của thành v4 ở mép vỉa hè ngoài (offset = r.w/2 − 1,4 m), lệch pha
// khỏi cây/đèn/sạp citydress3d, tránh giao lộ, mặt nước/kè, quảng trường, cầu, cổng, ga, phủ và cửa nhà.
// ---------------------------------------------------------------------------
const fnv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export async function streetDressing(grp) {
  const segDist = (x, z, a, b) => {
    const vx = b.x - a.x, vz = b.z - a.z, ll = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / ll));
    return Math.hypot(x - a.x - vx * t, z - a.z - vz * t);
  };
  // cửa nhà (thế giới) vào lưới thô 2 m — prop tuyệt đối không chặn cửa ra vào
  const doors = new Map();
  for (const h of allHouses()) {
    if (!h.door) continue;
    const k = Math.floor(h.door.x / 2) * 100000 + Math.floor(h.door.z / 2);
    (doors.get(k) || doors.set(k, []).get(k)).push(h.door);
  }
  const nearDoor = (x, z) => {
    const gi = Math.floor(x / 2), gj = Math.floor(z / 2);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      for (const d of doors.get((gi + a) * 100000 + gj + b) || []) if (Math.hypot(d.x - x, d.z - z) < 2.6) return true;
    }
    return false;
  };

  // chỉ mục đường khô v4 theo ô 128 m để kiểm tránh giao lộ nhanh O(1)
  const dryRoads = roads4().filter((r) => !r.bridge);
  const RCELL = 128, roadGrid = new Map();
  const rKey = (i, j) => i * 4096 + j;
  for (const r of dryRoads) {
    const pad = r.w / 2 + 8;
    const i0 = Math.floor((Math.min(r.a.x, r.b.x) - pad) / RCELL), i1 = Math.floor((Math.max(r.a.x, r.b.x) + pad) / RCELL);
    const j0 = Math.floor((Math.min(r.a.z, r.b.z) - pad) / RCELL), j1 = Math.floor((Math.max(r.a.z, r.b.z) + pad) / RCELL);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = rKey(i, j);
      let l = roadGrid.get(k); if (!l) roadGrid.set(k, (l = []));
      l.push(r);
    }
  }
  const nearCross = (x, z, self) => {
    const list = roadGrid.get(rKey(Math.floor(x / RCELL), Math.floor(z / RCELL)));
    if (!list) return false;
    for (const o of list) {
      if (o === self) continue;
      if (segDist(x, z, o.a, o.b) < o.w / 2 + 4.5) return true;
    }
    return false;
  };

  // quảng trường v4 (hộp bao + kiểm điểm trong đa giác lồi)
  const plazaPolys = [];
  for (const p of LAYOUT.plazas()) for (const poly of p.polys) {
    const xs = poly.map((q) => q.x), zs = poly.map((q) => q.z);
    plazaPolys.push({ poly, x0: Math.min(...xs) - 4, x1: Math.max(...xs) + 4, z0: Math.min(...zs) - 4, z1: Math.max(...zs) + 4 });
  }
  const inPlaza = (x, z) => {
    for (const P of plazaPolys) {
      if (x < P.x0 || x > P.x1 || z < P.z0 || z > P.z1) continue;
      let sgn = 0, inside = true;
      for (let i = 0; i < P.poly.length; i++) {
        const a = P.poly[i], b = P.poly[(i + 1) % P.poly.length];
        if (segDist(x, z, a, b) < 3.5) return true;
        const cr = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
        if (Math.abs(cr) < 1e-9) continue;
        if (sgn && Math.sign(cr) !== sgn) { inside = false; break; }
        sgn = Math.sign(cr);
      }
      if (inside) return true;
    }
    return false;
  };

  const v4Gates = LAYOUT.gates();
  const v4Stations = LAYOUT.stations();
  const v4Bridges = LAYOUT.bridges();
  const v4Doors = LAYOUT.landmarks().filter((m) => m.door).map((m) => m.door);
  const by = { cart: [], crate: [], pole: [], sign: [] };

  for (const r of dryRoads) {
    await yieldSlice(); // mỗi tuyến một khối (đồ phố dựng tiếp sau khi mở màn)
    if (r.kind !== 'avenue' && r.kind !== 'ring') continue;
    const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z, len = Math.hypot(dx, dz);
    if (len < 36) continue;
    const tx = dx / len, tz = dz / len, nx = -tz, nz = tx;
    const ry = Math.atan2(dx, dz);
    const avenue = r.kind === 'avenue';
    const off = r.w / 2 - 1.4; // mép vỉa hè ngoài đúng chuẩn đường v4
    // pha đặt lệch hẳn cây (7 mod 14), đèn (4 mod 28), sạp (0 mod 14) của citydress3d
    const step = avenue ? 42 : 64;
    const start = avenue ? 24.5 : (fnv(r.id) & 1 ? 60 : 28);
    for (let d = start; d <= len - 20; d += step) {
      const hs = fnv(`v4pp|${r.id}|${Math.round(d)}`);
      if (hs % 100 < 48) continue;
      const cx = r.a.x + tx * d, cz = r.a.z + tz * d;
      const side = (hs >> 7) & 1 ? 1 : -1;
      const x = cx + nx * side * off, z = cz + nz * side * off;
      const oct = T.cityOctDist(x, z);
      if (oct > -24 || oct < -(T.CITY_OCT - 204)) continue; // trong tường Ngoại Thành & ngoài Sơn Môn
      if (isWater(x, z, QUAY_W + 2) || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 22) continue;
      if (inPhuPlot(x, z)) continue;
      const y = H(x, z);
      if (Math.abs(y) > 0.25) continue;
      if (nearCross(x, z, r) || inPlaza(x, z) || nearDoor(x, z)) continue;
      if (v4Gates.some((p) => Math.hypot(p.x - x, p.z - z) < 28)) continue;
      if (v4Stations.some((p) => Math.hypot(p.x - x, p.z - z) < 14)) continue;
      if (v4Doors.some((p) => Math.hypot(p.x - x, p.z - z) < 14)) continue;
      if (v4Bridges.some((br) => { const l = bridgeLocalOf(br, x, z); return Math.abs(l.t) < br.L + 16 && Math.abs(l.n) < br.W / 2 + 8; })) continue;
      const rj = ry + (((hs >> 9) % 3) - 1) * 0.25;
      const k = fnv(`v4kk|${r.id}|${Math.round(d)}`) % 100;
      if (k < 30) by.crate.push({ x, y, z, ry: rj, s: (hs >> 11) % 10 < 3 ? 0.62 : 0.85 });
      else if (k < 58) by.cart.push({ x, y, z, ry: rj, s: 1.9 });
      else if (k < 78) by.pole.push({ x, y, z, ry, s: 2.0 });
      else by.sign.push({ x, y: y + 2.1, z, ry, s: 1.1 });
    }
  }
  await Promise.all([
    instanceModel(grp, 'lib_lib_prop_crate', by.crate, { fitKey: 'width' }),
    instanceModel(grp, 'lib_lib_prop_cart', by.cart, { fitKey: 'width' }),
    instanceModel(grp, 'lib_lib_prop_pole', by.pole, { fitKey: 'width' }),
    instanceModel(grp, 'lib_lib_signage_kit', by.sign, { fitKey: 'width' }),
  ]);
  for (const p of by.cart) { addSolidOBB(p.x, p.z, p.s / 2, p.s * 0.26, p.ry); addTall(p.x, p.z, p.s / 2, p.s * 0.26, p.ry, p.y + 1.4); }
  for (const p of by.crate) { addSolidOBB(p.x, p.z, p.s / 2, p.s / 2, p.ry); addTall(p.x, p.z, p.s / 2, p.s / 2, p.ry, p.y + p.s); }
  for (const p of by.pole) { addSolidCircle(p.x, p.z, 0.22); addTall(p.x, p.z, 0.22, 0.22, 0, p.y + 4.0); }
  return { cart: by.cart.length, crate: by.crate.length, pole: by.pole.length, sign: by.sign.length };
}

/** Nhà phố cả thành. `spawn` + `near` (đợt 2 tốc độ vào game, 26/11): `near` nhà GẦN chỗ xuất hiện nhất dựng TRƯỚC khi mở màn
 *  (khối xa, va chạm, bộ nhân bản mẫu); số còn lại gần → xa dựng TIẾP sau khi mở màn theo khối nhường luồng (rest() — loading/staged.js).
 *  Thứ tự `houses` giữ nguyên nên dựng xong hết thì bộ đệm / thứ tự vẽ y hệt bản dựng cả thành một lượt. Thiếu `spawn` hoặc
 *  `near` ≥ số nhà → như cũ (cả thành trước màn; rest() = null). */
export async function cityHouses(grp, { spawn = null, near = Infinity } = {}) {
  // v4 (thành ×10): ~22.900 nhà từ citylayout qua city4.renderHouses (mặt tiền đúng loại tiệm, nhà theo cung) + nhà chen Sơn Môn
  const houses = [...renderHouses(), ...innerHouses().map((h) => ({ ...h, lotF: h.f }))].map((h) => ({ ...h, y: H(h.x, h.z) }));
  const n = houses.length;
  const staged = !!spawn && near > 0 && near < n;
  // thứ tự dựng gần → xa: sắp theo thùng 32 m (đếm, O(n) — nhanh hơn sort 17 nghìn phần tử lúc vào game); ổn định theo chỉ số cũ
  const order = new Uint32Array(n), dist = new Float32Array(n);
  if (staged) {
    const B = 32; let nb = 0;
    for (let i = 0; i < n; i++) { dist[i] = Math.hypot(houses[i].x - spawn[0], houses[i].z - spawn[1]); nb = Math.max(nb, (dist[i] / B) | 0); }
    const c = new Int32Array(nb + 2);
    for (let i = 0; i < n; i++) c[((dist[i] / B) | 0) + 1]++;
    for (let b = 1; b < c.length; b++) c[b] += c[b - 1];
    for (let i = 0; i < n; i++) order[c[(dist[i] / B) | 0]++] = i;
  } else for (let i = 0; i < n; i++) order[i] = i;
  const built = new Uint8Array(n); // nhà đã dựng đủ (khối xa + va chạm + ma trận mẫu) — nhà chưa dựng ở bậc 3 (ẩn)
  let grown = 0;                   // số phần tử đầu của `order` đã dựng
  // ô không gian
  // v4: khối xa NHÂN BẢN THEO TỪNG NHÀ (tường + mái 4 dốc, khối đơn vị co giãn theo nhà, màu theo mẫu) — 2 lệnh vẽ cho cả
  // thành, và mỗi nhà đổi bậc theo khoảng cách CỦA NÓ (trước: gộp theo ô → cả ô 96 m lên .lod1 khi người chơi tới gần mép ô)
  const hop = new Map(), hopOf = (id) => { let b = hop.get(id); if (!b) { const p = procHouse(id); p.mid.scene.updateMatrixWorld(true); const x = new THREE.Box3().setFromObject(p.mid.scene); hop.set(id, (b = { size: x.getSize(new THREE.Vector3()), c: x.getCenter(new THREE.Vector3()) })); } return b; };
  const YW = [0, 3.85, 6.75, 9.55]; // đỉnh tường theo số tầng (archcity/houses.js: nền 0,45 + 3,4 + 2,9 + 2,8)
  const far = nhaXa(houses, (h) => { // Quang Học: đúng thông số mẫu nhà gần, thay cả bậc 68–220 m
    if (!isProcHouse(h.id)) { const sp = CB.HOUSE_SPECS[h.id] || CB.HOUSE_SPECS.bq_house_tiled, H1 = houseHeight(h, sp), fl = H1 < 5.6 ? 1 : H1 < 8.8 ? 2 : 3; return { W: h.lotF || h.f, H: H1, D: h.d || 8, wallK: 0.6, dz: 0, v: { floors: fl, bays: 3, kind: 'res', wall: 'plasterWhite', roof: 'gable' } }; }
    const v = VARIANTS[h.id], p = procHouse(h.id), { size, c } = hopOf(h.id), { kx, ky, kz } = houseScale(h, size), sh = h.d ? Math.max(0, (h.d - size.z * kz) / 2) : 0;
    return { W: p.W * kx, H: size.y * ky, D: p.D * kz, wallK: (YW[v.floors || 1] + 0.1) / size.y, dz: sh - c.z * kz, v };
  }) || farInstances(houses); far.wall.name = 'house:box:wall'; far.roof.name = 'house:box:roof'; grp.add(far.wall, far.roof);
  // mỗi model 3 bộ nhân bản: vừa (.lod2, ~3k, texture 256 — NẠP SẴN, nhẹ), gần (.lod1, ~10k) và sát (.mid, ~20k)
  // NẠP LƯỜI: chỉ khi có nhà của mẫu đó lọt vào tầm (2026-11-10: trước đây nạp sẵn cả 3 bậc × 26 mẫu ≈ 32 MB
  // trên màn nạp). Chưa nạp xong thì nhà gần tạm dùng bậc thấp hơn đã có.
  const models = [];
  // v4: bậc vừa dùng .lod1 (sạch) — .lod2 giản lược quá tay, hình nhà nát vụn (kiểm 2026-11-11: dựng nhân bản riêng .lod2 vs .lod1)
  const loadMid = async (id) => (isProcHouse(id) && procHouse(id).mid) || (CB.HOUSE_SPECS[id]?.mid && (await loadModel(`${id}.${CB.HOUSE_SPECS[id].mid}`))) || (await loadModel(`${id}.vc`)) || (await loadModel(`${id}.lod1`)) || (await loadModel(`${id}.far`)) || (await loadModel(`${id}.lod`)); // bậc vừa: .vc (màu nướng vào đỉnh, không vỡ mảnh — scripts/meshy-vclod.mjs)
  const base2Of = (id) => (isProcHouse(id) ? procFar(id) : loadModel(`${id}.vc2`)); // bậc xa (~2,5k tam giác, ~70 KB/mẫu) — thay khối hộp tới FAR_VC
  // va chạm nhà phố khớp đúng độ dịch mặt tiền sh = max(0, (h.d − size.z·kz)/2) và bề sâu thân nhà dựng thật (instancedSet)
  const sizeById = new Map();
  const byId = new Map(), loading = new Map(), procDone = new Set(), slotOf = new Array(n); // slotOf[chỉ số nhà] = { M, j }: chỗ trong bộ nhân bản của mẫu mình
  // mẫu nạp lỗi lúc dựng (mạng chập chờn) — thử lại định kỳ trong update (tự lành; trước đây mất hẳn cả phiên)
  const missing = new Set();
  const addModel = (id, g, g2, parent = grp) => {
    const mine = houses.map((h, i) => (h.id === id ? i : -1)).filter((i) => i >= 0);
    const list = mine.map((i) => houses[i]);
    const M = { id, mine, list, local: new Map(mine.map((hi, j) => [hi, j])), close: null, near: null, nearSh: null, gMid: g, mid: null, far2: null, want: new Set(), busy: new Set() };
    for (let k = 0; k < mine.length; k++) slotOf[mine[k]] = { M, j: k };
    const js = []; for (let k = 0; k < mine.length; k++) if (built[mine[k]]) js.push(k); // nhà của mẫu này dựng trước khi mẫu về
    M.mid = instancedSet(g, list, { shadow: false, flat: true, fill: js });
    for (const m of M.mid.meshes) { m.im.name = `house:${id}:mid`; parent.add(m.im); } // tên: đo / gỡ lỗi
    M.far2 = g2 ? instancedSet(g2, list, { shadow: false, flat: true, fill: js }) : null;
    if (M.far2) for (const m of M.far2.meshes) { m.im.name = `house:${id}:far2`; parent.add(m.im); }
    models.push(M); byId.set(id, M);
  };
  // nạp mẫu (bậc vừa + bậc xa) đúng một lần. Sau khi mở màn: bộ nhân bản dựng vào nhóm tạm, hâm nóng rồi mới gắn vào cảnh (vùng mới
  // hiện ra không làm khựng khung hình). Mọi lời gọi cùng một mẫu cùng chờ một lời hứa.
  const ensureModel = async (id, post = false) => {
    if (byId.has(id) || missing.has(id)) return;
    if (loading.has(id)) return loading.get(id);
    const p = (async () => {
      const [g, g2] = await Promise.all([loadMid(id), base2Of(id)]);
      if (!g) { missing.add(id); return; }
      g.scene.updateMatrixWorld(true);
      sizeById.set(id, new THREE.Box3().setFromObject(g.scene).getSize(new THREE.Vector3()));
      if (!post) addModel(id, g, g2);
      else { const t = new THREE.Group(); addModel(id, g, g2, t); await warmObject(t); for (const c of [...t.children]) grp.add(c); }
    })();
    loading.set(id, p);
    await p; loading.delete(id);
  };
  let post = false; // true = đang dựng phần SAU khi mở màn
  // mỗi lần chia lại bậc là một lượt ghi lại bộ đệm của mọi nhà đã dựng (máy tính ~4 ms · máy chậm ~18 ms) → máy cảm ứng thưa hơn
  const SHOW_MS = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 900 : 350;
  let dirty = false, lastPx = 0, lastPz = 0, lastShow = 0;
  // dựng nhà order[from…to): khối xa + va chạm + đỉnh leo trèo + ma trận mẫu. Sau khi mở màn mỗi nhà gọi yieldSlice — hết ngân sách
  // khối thì chờ tới khung sau. Một nhà là một đơn vị nguyên (đánh dấu `built` sau khi va chạm đã ghi) nên không có nhà «dở».
  const buildRange = async (from, to) => {
    const need = new Set();
    for (let k = from; k < to; k++) need.add(houses[order[k]].id);
    // nhà thủ tục AAA: dựng mẫu trước, MỖI mẫu một khối riêng (buildHouse nặng — không nằm giữa vòng lặp dưới). Phải đứng TRƯỚC ensureModel:
    // ensureModel gọi procHouse của mọi mẫu trong cùng một việc nên tới 24/12 điểm nhường ở đây vô hiệu (đo: một cú 0,3–0,9 s ngay sau khi mở màn).
    for (const id of need) if (!procDone.has(id) && isProcHouse(id)) { procDone.add(id); await yieldSlice(); procHouse(id); }
    await Promise.all([...need].map((id) => ensureModel(id, post)));
    const js = new Map(); // mẫu → slot nhà vừa dựng trong bộ nhân bản của mẫu đó
    for (let k = from; k < to; k++) {
      await yieldSlice(); // hết ngân sách khối → chờ tới khung sau (trước khi mở màn: đi tiếp ngay)
      const i = order[k], h = houses[i];
      far.fill(i);
      const size = sizeById.get(h.id);
      let cx = h.x, cz = h.z, hw = h.hw - 0.04, hd = h.hd - 0.25, thd = hd;
      if (size) {
        const { kx, kz } = houseScale(h, size);
        const actualW = size.x * kx, actualDepth = size.z * kz;
        const sh = h.d ? Math.max(0, (h.d - actualDepth) / 2) : 0;
        cx = h.x + Math.sin(h.ry) * sh;
        cz = h.z + Math.cos(h.ry) * sh;
        hw = Math.max(0.5, actualW / 2 - 0.04);
        const proc = isProcHouse(h.id);
        const bodyD = proc ? (procHouse(h.id).D + 0.5) * kz : actualDepth;
        hd = Math.max(0.5, bodyD / 2 - (proc ? 0.05 : 0.25));
        thd = Math.max(hd, actualDepth / 2 - 0.1);
      }
      addSolidOBB(cx, cz, hw, hd, h.ry);
      const sp = CB.HOUSE_SPECS[h.id];
      if (sp) { const hh = houseHeight(h, sp); addTall(cx, cz, hw, thd, h.ry, h.y + hh * 0.62, h.y + hh); } // tham số cuối: cao độ nóc (bóng xa)
      built[i] = 1;
      const s = slotOf[i]; if (s) { let l = js.get(s.M); if (!l) js.set(s.M, (l = [])); l.push(s.j); }
    }
    for (const [M, l] of js) { M.mid.fill(l); if (M.far2) M.far2.fill(l); }
    grown = to; dirty = true;
    // sau khi mở màn: nhà mới hiện theo nhịp (~0,35 s một lần hoặc khi xong) — mỗi lần chia lại bậc là một lượt ghi lại bộ đệm
    if (post && (grown >= n || performance.now() - lastShow > SHOW_MS)) { lastShow = performance.now(); update(lastPx, lastPz); }
  };
  /** SAU KHI MỞ MÀN: nhà còn lại (gần → xa) rồi đồ phố ven đại lộ / vành — chỉ có khi dựng theo giai đoạn. */
  async function rest() {
    post = true;
    await buildRange(grown, n);
    await streetDressing(grp); // đồ phố AAA ven đường vành (§2.6–2.7) — nhẹ (~300 prop bản .lod ~0,5k tam giác)
  }
  const pend = new Set();
  // nạp bậc chi tiết cho một mẫu (near = .lod1, close = .mid), dựng bộ nhân bản, hâm nóng rồi mới gắn vào cảnh
  const want = (m, tier) => {
    if (m[tier] || m.busy.has(tier)) return;
    m.busy.add(tier);
    const p = (async () => {
      /* 2026-11-12: nhà gần dùng bản .bk (Blender: 12k tam giác, màu + pháp tuyến + AO nướng từ bản gốc ~80k — scripts/blender-bake.mjs,
         docs/DOHOA-MANIFEST.md §3.1). Thiếu .bk thì bản gốc (.lod1 / .mid cũ vỡ mảnh, không dùng ở gần) */
      const nearSuf = CB.HOUSE_SPECS[m.id]?.near; // mẫu khai bậc gần riêng (HOUSE_SPECS.near — nhà AAA dựng thủ tục: .lod sạch)
      const g = (isProcHouse(m.id) && procHouse(m.id).near) || (nearSuf && (await loadModel(`${m.id}.${nearSuf}`))) || (await loadModel(`${m.id}.bk`)) || (await loadModel(m.id)) || (await loadModel(`${m.id}.vc`)) || (await loadModel(`${m.id}.lod1`));
      if (!g) return;
      // bóng nhà gần: đổ bằng bản .vc (~9k) VÔ HÌNH thay bản gốc 80k — bóng ở độ phân giải bản đồ bóng không khác,
      // mà lượt bóng bớt ~70k tam giác / nhà (đo 2026-11-12: 9 nhà gần = ~720k tam giác chỉ để vẽ bóng)
      const proxy = tier === 'near' && m.gMid && m.gMid !== g;
      const set = instancedSet(g, m.list, { shadow: !proxy });
      if (proxy) { m.nearSh = instancedSet(m.gMid, m.list, { shadow: true, flat: true }); for (const x of m.nearSh.meshes) { makeShadowOnly(x.im); grp.add(x.im); } }
      for (const x of set.meshes) x.im.name = `house:${m.id}:${tier}`; if (m.nearSh) for (const x of m.nearSh.meshes) x.im.name = `house:${m.id}:shadow`;
      const tmp = new THREE.Group(); for (const x of set.meshes) tmp.add(x.im);
      await warmObject(tmp);
      for (const x of set.meshes) grp.add(x.im);
      m[tier] = set; dirty = true; update(lastPx, lastPz);
    })().catch((e) => console.warn('[city]', m.id, tier, e)).finally(() => { m.busy.delete(tier); pend.delete(p); });
    pend.add(p);
  };
  let lastX = Infinity, lastZ = Infinity, lastAlt = 0, lastTier = null;
  // CẮT THEO HƯỚNG NHÌN (docs/DOHOA-MANIFEST.md §3.2): nhà ngoài hình nón nhìn (nửa góc ngang + 18° dư) và xa hơn 45 m không
  // ghi vào bộ nhân bản — đo sân Sơn Môn: 1,74 triệu tam giác nhân bản nằm SAU LƯNG / hai bên camera vẫn được vẽ.
  // Trong 45 m luôn giữ (bóng đổ, nhà sát người). view() gọi mỗi khung từ render3d; chỉ tính lại khi camera xoay > 8° / đi > 6 m.
  const V = { on: false, cx: 0, cz: 0, fx: 0, fz: 1, cosLim: -1, ax: 0, az: 1, inside: -1 };
  // nhà chứa camera (đứng sát tường, camera xoay về phía nhà → camera lọt mái hiên — G-8.3): ẩn riêng căn đó; nới 3 m (mái hiên nhô 1–2,5 m)
  const HB = 32, hgrid = new Map();
  houses.forEach((h, i) => { const k = Math.floor(h.x / HB) * 100000 + Math.floor(h.z / HB); let b = hgrid.get(k); if (!b) hgrid.set(k, (b = [])); b.push(i); });
  const houseAt = (x, y, z) => {
    const gi = Math.floor(x / HB), gj = Math.floor(z / HB);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of hgrid.get((gi + a) * 100000 + gj + b) || []) {
      const h = houses[i], dx = x - h.x, dz = z - h.z, c = Math.cos(h.ry), s = Math.sin(h.ry), lx = c * dx - s * dz, lz = s * dx + c * dz;
      if (Math.abs(lx) < h.hw + 3 && Math.abs(lz) < h.hd + 3 && y < h.y + (CB.HOUSE_SPECS[h.id] ? houseHeight(h, CB.HOUSE_SPECS[h.id]) : 12) + 1.5) return i;
    }
    return -1;
  };
  const view = (cx, cz, fx, fz, halfH, cy = 0) => {
    const ins = houseAt(cx, cy, cz); if (ins !== V.inside) { V.inside = ins; dirty = true; update(lastPx, lastPz); }
    const l = Math.hypot(fx, fz); if (l < 1e-3) { if (V.on) { V.on = false; dirty = true; update(lastPx, lastPz); } return; } // nhìn thẳng xuống: không cắt
    if (TAM.on && Math.hypot(TAM.x - lastPx, TAM.z - lastPz, TAM.alt - lastAlt) > 14) update(TAM.x, TAM.z); // Quang Học: bậc nhà theo kịp người chơi (vòng cũ 1,5 s một lần → ngự kiếm 40 m/s lệch 60 m)
    fx /= l; fz /= l;
    V.cx = cx; V.cz = cz; V.fx = fx; V.fz = fz; V.cosLim = Math.cos(Math.min(Math.PI * 0.95, halfH + 0.314));
    if (!V.on || fx * V.ax + fz * V.az < 0.99) { V.on = true; V.ax = fx; V.az = fz; dirty = true; update(lastPx, lastPz); } // 0,99 ≈ 8°
  };
  const inView = (h, i) => {
    if (i === V.inside) return false;
    if (!V.on) return true;
    const dx = h.x - V.cx, dz = h.z - V.cz, d = Math.hypot(dx, dz);
    return d < 45 || (dx * V.ax + dz * V.az) / d > V.cosLim;
  };
  let lastHeal = performance.now(), healing = false;
  const update = (px, pz) => {
    lastPx = px; lastPz = pz;
    // dựng theo giai đoạn mà người chơi đã RỜI chỗ xuất hiện (≥ 150 m) và tới gần vùng nhà CHƯA dựng (còn trong hàng sau khi mở
    // màn — bay / đi nhanh, không qua dịch chuyển): dựng nốt NGAY — va chạm của nhà phải đủ trước khi người chơi chạm tới.
    // (Phải kèm điều kiện «đã rời chỗ xuất hiện»: ngay lúc mở màn bán kính đã dựng mới ~320 m, thiếu điều kiện đó là chốt ngay
    // → toàn bộ nhà xa dựng một khối trước khi màn chờ kịp mờ — đo 26/11: điện thoại +13 s, máy tính +2,6 s.)
    if (staged && grown < n) { const dS = Math.hypot(px - spawn[0], pz - spawn[1]); if (dS > 150 && dS > dist[order[grown - 1]] - 400) stagedFlush(); }
    // tự lành mỗi 5 s: bậc gần thiếu → want() nạp lại; mẫu bậc vừa đã nạp lỗi → nạp lại và dựng bộ nhân bản
    const now = performance.now();
    if (now - lastHeal > 5000) {
      lastHeal = now;
      // bậc gần đang cần mà chưa có (lần nạp trước lỗi): gọi nạp lại — xong thì want() tự đặt dirty và vẽ lại (không ghi lại cả thành mỗi 5 s)
      if (lastTier) for (const m of models) if (!m.near && !m.busy.has('near') && m.mine.some((hi) => lastTier[hi] === 0)) want(m, 'near');
      if (missing.size && !healing) {
        healing = true;
        Promise.all([...missing].map(async (id) => { const g = await loadMid(id); if (!g) return; const g2 = await loadModel(`${id}.vc2`); const t = new THREE.Group(); addModel(id, g, g2, t); await warmObject(t); for (const c of [...t.children]) grp.add(c); missing.delete(id); }))
          .catch((e) => console.warn('[city] tự lành', e)).finally(() => { healing = false; dirty = true; });
      }
    }
    if (!dirty && Math.hypot(px - lastX, pz - lastZ, TAM.alt - lastAlt) < 6) return;
    lastX = px; lastZ = pz; lastAlt = TAM.alt;
    let changed = dirty; dirty = false;
    // bậc từng nhà: 0 gần (.lod1, bóng) · 1 vừa (.lod1) · 2 khối xa · 3 ẩn (ngoài FAR_MAX — sương che · hoặc nhà chưa dựng)
    const low = getModelQuality() === 'low', nr = low ? 24 : NEAR, md = low ? 45 : MID, vd = low ? 140 : FAR_VC, fm = low ? (far.toan ? 2400 : 800) : far.toan ? 1e9 : FAR_MAX; // máy yếu: vòng bản gốc hẹp hơn (24 m) nhưng VẪN có — trước đây 0 m nên đứng sát nhà vẫn thấy bản rút gọn vỡ mảnh
    const tierNow = new Int8Array(houses.length);
    for (let i = 0; i < houses.length; i++) { if (!built[i]) { tierNow[i] = 3; continue; } const d = Math.hypot(houses[i].x - px, houses[i].z - pz, TAM.alt); tierNow[i] = !inView(houses[i], i) ? 3 : d < nr ? 0 : d < md ? 1 : d < vd ? (far.toan && isProcHouse(houses[i].id) ? 2 : 4) : d < fm ? 2 : 3; }
    if (!lastTier || tierNow.some((t, i) => t !== lastTier[i])) changed = true;
    lastTier = tierNow;
    if (!changed) return;
    const tierOf = lastTier;
    far.write(tierOf);
    for (const m of models) {
      const c = [], n = [], v = [], f2 = [];
      for (const hi of m.mine) { const t = tierOf[hi], j = m.local.get(hi); if (t === -1) c.push(j); else if (t === 0) n.push(j); else if (t === 1) v.push(j); else if (t === 4) f2.push(j); }
      if (c.length) { want(m, 'close'); want(m, 'near'); } else if (n.length) want(m, 'near');
      // bậc chưa có → dồn sang bậc thấp hơn đã có (cùng một bộ nhân bản thì gộp danh sách)
      const out = new Map([[m.mid, []]]); if (m.near) out.set(m.near, []); if (m.close) out.set(m.close, []);
      out.get(m.close || m.near || m.mid).push(...c); out.get(m.near || m.mid).push(...n); out.get(m.mid).push(...v);
      if (m.nearSh) m.nearSh.write(m.near ? n : []);
      if (m.far2) m.far2.write(f2); else out.get(m.mid).push(...f2); // không có .vc2 → bậc vừa
      for (const [set, l] of out) set.write(l);
    }
  };
  // TRƯỚC KHI MỞ MÀN: `near` nhà gần chỗ xuất hiện (cả thành khi không dựng theo giai đoạn), hâm nóng shader rồi chia bậc.
  // Phần sau khi mở màn (rest): nhà còn lại gần → xa + đồ phố ven đường vành.
  await buildRange(0, staged ? Math.min(near, n) : n);
  await warmObject(grp);
  update(0, 0);
  if (!staged) await streetDressing(grp); // đồ phố AAA ven đường vành (§2.6–2.7) — nhẹ (~300 prop bản .lod ~0,5k tam giác)
  // màn nạp chờ bậc chi tiết của các nhà ngay quanh chỗ xuất phát (tối đa 6 giây), còn lại nạp sau
  const settle = (px, pz) => { update(px, pz); return Promise.race([Promise.all([...pend]), new Promise((r) => setTimeout(r, 6000))]); };
  return { update, settle, view, count: houses.length, rest: staged ? rest : null };
}


// ---------------------------------------------------------------------------
// Tường rào nối mặt phố (vôi trắng, mũ ngói) + nền lát đá trong lô phố
// ---------------------------------------------------------------------------
export function blockWalls(grp) {
  const C = CB.generateCity(), n = C.walls.length;
  const body = new THREE.BoxGeometry(1, CB.WALL_H, CB.WALL_T); body.translate(0, CB.WALL_H / 2, 0);
  const cap = new THREE.BoxGeometry(1, 0.28, CB.WALL_T + 0.36); cap.translate(0, CB.WALL_H + 0.1, 0);
  const mB = new THREE.MeshStandardMaterial({ color: '#e6e0d2', roughness: 0.92 }), mC = new THREE.MeshStandardMaterial({ color: '#39404a', roughness: 0.7 });
  const iB = new THREE.InstancedMesh(body, mB, n), iC = new THREE.InstancedMesh(cap, mC, n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  C.walls.forEach((w, i) => {
    m4.compose(P.set(w.x, H(w.x, w.z), w.z), q.setFromAxisAngle(up, w.ry), S.set(w.len, 1, 1));
    iB.setMatrixAt(i, m4); iC.setMatrixAt(i, m4);
    addSolidOBB(w.x, w.z, w.len / 2, CB.WALL_T / 2 + 0.1, w.ry);
  });
  for (const o of [iB, iC]) { o.castShadow = true; o.receiveShadow = true; o.computeBoundingSphere(); grp.add(o); }
}
export function pavedBlocks(grp) {
  const C = CB.generateCity(), pos = [], uv = [], idx = [];
  for (const b of C.blocks) {
    const g = BQ.guaById(b.g.id || b.g);
    const cs = [[b.u0, b.v0], [b.u1, b.v0], [b.u1, b.v1], [b.u0, b.v1]].map(([u, v]) => BQ.toWorld(g, u, v));
    const k = pos.length / 3;
    for (const c of cs) { pos.push(c.x, H(c.x, c.z) + 0.035, c.z); uv.push(c.x / 6, c.z / 6); }
    // thứ tự đỉnh theo chiều để mặt hướng lên (+y)
    const cross = (cs[1].x - cs[0].x) * (cs[2].z - cs[0].z) - (cs[1].z - cs[0].z) * (cs[2].x - cs[0].x);
    if (cross < 0) idx.push(k, k + 1, k + 2, k, k + 2, k + 3); else idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mat = stoneMaterial({ seed: 23, rows: 9, repeat: [1, 1], base: '#958d80', roughness: 0.93 });
  mat.polygonOffset = true; mat.polygonOffsetFactor = -1;
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; grp.add(m);
}

// ---------------------------------------------------------------------------
// Đèn lồng dọc 8 đại lộ, cây sân trong
// ---------------------------------------------------------------------------
export async function avenueLanterns(grp) {
  const pts = [];
  for (const g of BQ.GUA) for (const u of [...range(CB.RINGS[0].a + 6, 396, 24), ...range(450, 640, 24)]) for (const sv of [-1, 1]) {
    // đại lộ có kênh giữa: cột đèn trên bờ kè (v ±11,9) soi xuống nước; đại lộ thường: mép đường
    const w = BQ.toWorld(g, u, sv * (CN.AVE_CANAL.gua.includes(g.id) ? CN.AVE_CANAL.v1 + 0.9 : CB.GRAND_W / 2 + 0.4));
    pts.push({ x: w.x, y: H(w.x, w.z), z: w.z, ry: Math.atan2(sv * g.dir[0], sv * g.dir[1]) });
  }
  const M = mats();
  const post = new THREE.CylinderGeometry(0.1, 0.13, 3.6, 6); post.translate(0, 1.8, 0);
  const arm = new THREE.BoxGeometry(0.9, 0.08, 0.08); arm.translate(0.4, 3.45, 0);
  const geo = mergeGeometries([post, arm], false);
  const im = new THREE.InstancedMesh(geo, M.wood, pts.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  pts.forEach((p, i) => { im.setMatrixAt(i, m4.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(up, p.ry), one)); addSolidCircle(p.x, p.z, 0.3); });
  im.castShadow = true; grp.add(im);
  // đèn lồng thủ tục (160 chiếc — model thư viện 12k tam giác/chiếc là quá nặng ở số lượng này)
  const items = pts.map((p) => ({ x: p.x + Math.cos(p.ry) * 0.75, y: p.y + 2.75, z: p.z - Math.sin(p.ry) * 0.75 }));
  const lgeo = new THREE.SphereGeometry(0.32, 10, 6); lgeo.scale(1, 1.25, 1);
  const lan = new THREE.InstancedMesh(lgeo, new THREE.MeshStandardMaterial({ color: '#c8341f', emissive: '#ff6a2a', emissiveIntensity: 0.6, roughness: 0.6 }), items.length);
  items.forEach((it, i) => lan.setMatrixAt(i, m4.makeTranslation(it.x, it.y, it.z)));
  grp.add(lan); glowAll(lan, { base: 0.5, night: 2.4, color: '#ff8a3c' });
  for (const it of items) addLight(it.x, it.y + 0.4, it.z, { color: '#ffa04a', power: 1 });
}
export async function courtyardTrees(grp) {
  const C = CB.generateCity(), by = {};
  for (const t of C.trees) (by[t.kind] ||= []).push(t);
  for (const [kind, list] of Object.entries(by)) {
    const s = { lib_willow: 10, tree_pine: 12 }[kind] || 8;
    // bản .lod (~12k tam giác) — bản gốc cây thư viện 70k tam giác/cây quá nặng khi rải khắp thành
    await instanceModel(grp, kind.startsWith('lib_') ? `${kind}.lod` : kind, list.map((t, i) => ({ x: t.x, y: H(t.x, t.z), z: t.z, ry: i * 1.7, s })));
    for (const t of list) addSolidCircle(t.x, t.z, 0.6);
  }
}

// ---------------------------------------------------------------------------
// Công trình mốc + lô chủ đề của cung g
// ---------------------------------------------------------------------------
function plaza(grp, g, r, color = '#9a9183') {
  const lg = new THREE.Group(), w = BQ.toWorld(g, r.u, r.v);
  lg.position.set(w.x, H(w.x, w.z) + 0.03, w.z); lg.rotation.y = axisRy(g);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), new THREE.MeshStandardMaterial({ color, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; lg.add(m); grp.add(lg);
}
function sign(grp, g, u, v, text, ry) {
  const w = BQ.toWorld(g, u, v), b = nameBoard(text, ry);
  b.position.set(w.x, H(w.x, w.z), w.z); grp.add(b); addSolidCircle(w.x, w.z, 0.3);
}
export async function wardFeatures(grp, g) {
  const C = CB.generateCity();
  const lm = C.landmarks.find((l) => l.g === g.id), th = C.themes.find((t) => t.g === g.id);
  if (lm) {
    plaza(grp, g, lm);
    const w = BQ.toWorld(g, lm.u, lm.v), ry = BQ.faceAvenue(g, lm.v);
    await place(grp, lm.model, { fit: { width: lm.W }, at: { x: w.x, y: H(w.x, w.z), z: w.z, ry } });
    sign(grp, g, lm.u - lm.w / 2 + 3, lm.v - Math.sign(lm.v) * (lm.d / 2 - 1.5), lm.name, BQ.faceAvenue(g, lm.v));
  }
  if (!th) return;
  const R = { u: th.u, v: th.v, w: th.w - 2, d: th.d - 2 };
  const half = (k) => ({ u: R.u + (k ? 1 : -1) * R.w / 4, v: R.v, w: R.w / 2 - 3, d: R.d - 2 });
  switch (th.kind) {
    case 'market': {
      plaza(grp, g, R, '#a39a88');
      const items = [];
      for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) {
        const u = R.u - R.w / 2 + 6 + a * ((R.w - 12) / 4), v = R.v - R.d / 2 + 6 + b * ((R.d - 12) / 2);
        const w = BQ.toWorld(g, u, v); items.push({ x: w.x, y: H(w.x, w.z), z: w.z, ry: axisRy(g) + (b % 2 ? Math.PI : 0), s: 4.2 });
        addSolidOBB(w.x, w.z, 2.1, 1.8, axisRy(g));
      }
      // §4(3) AAA (2026-11-14): quầy chợ 4,2×3,6×3,2 đúng tỉ lệ người (quầy 1,1) — thay gian chòi 6,8 m «quầy cao hơn nhà»
      await instanceModel(grp, 'lib_lib_shop_stall', items, { fitKey: 'width' });
      break;
    }
    case 'fields': field(grp, g, half(0)); field(grp, g, half(1)); break;
    case 'herbs': {
      field(grp, g, { ...half(0), herb: true }); field(grp, g, { ...half(1), herb: true });
      break;
    }
    case 'lake': case 'pond': {
      pond(grp, g, { u: R.u, v: R.v, w: R.w - 2, d: R.d - 2 });
      const w = BQ.toWorld(g, R.u, R.v);
      await place(grp, th.kind === 'lake' ? ['bq_music_pav', 'lib_garden_pav'] : ['lib_garden_pav'], { fit: { width: 13 }, at: { x: w.x, y: H(w.x, w.z), z: w.z, ry: BQ.faceAvenue(g, R.v) } });
      break;
    }
    case 'yard': await yard(grp, g, { u: R.u, v: R.v, w: R.w - 2, d: R.d - 2 }); break;
    case 'arena': plaza(grp, g, R); arena(grp, g, { u: R.u, v: R.v, r: Math.min(R.w, R.d) / 2 - 3 }); break;
    case 'rocks': {
      plaza(grp, g, R, '#8c8577');
      const items = [];
      for (let k = 0; k < 6; k++) { const u = R.u + (k % 3 - 1) * R.w * 0.3, v = R.v + (k < 3 ? -1 : 1) * R.d * 0.22; const w = BQ.toWorld(g, u, v); items.push({ x: w.x, y: H(w.x, w.z) - 0.6, z: w.z, ry: k * 1.3, s: 5 + (k % 3) * 1.5 }); addSolidCircle(w.x, w.z, 2.2 + (k % 3) * 0.6); }
      await instanceModel(grp, 'rock_island', items, { fitKey: 'max' });
      break;
    }
    default: break;
  }
  sign(grp, g, R.u - R.w / 2 + 2, R.v - Math.sign(R.v) * (R.d / 2 - 0.8), th.name, BQ.faceAvenue(g, R.v));
}
