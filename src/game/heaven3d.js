// ============================================================================
//  CỬU TRỌNG THIÊN — dựng hình (bố cục: heaven.js · NHA-DIADIEM-MANIFEST §2). Dựng lười lần đầu bước vào vùng trời.
//   · mặt đảo lát ngọc trắng (thảm cỏ tiên trong tường phủ) + ĐÁY ĐÁ treo hình nón karst gồ ghề (Jade Chamber / Trương Gia Giới)
//   · 8 cầu ngọc · lan can ngọc dọc mép đảo / cầu (trụ mỗi 3 m, chừa lối cầu) · Nam Thiên Môn · đèn đá quảng trường
//   · biển mây 2 lớp trôi (y −28 / −46) · 40 cụm mây lơ lửng quay mặt về camera · 12 khối đá nổi bập bềnh
//  Ngân sách: ≤ 25 lệnh vẽ, ≤ 120k tam giác (không tính tiên phủ — mansion3d dựng như biệt phủ).
// ============================================================================
import * as THREE from 'three';
import { tx, registerCanvasRedraw } from './i18n.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HEAVEN, heavenLayout, inHeaven, THIEN_THE, plazaLanterns } from './heaven.js';
import { rng } from './textures.js';
import { isInstalled as QH } from './quanghoc/chunks.js';
import { placeModel, instanceModel } from './assets.js';
import { craneGeometry, flapMaterial } from './fx-creatures.js';
import { tienPlan } from './tienphu/plan.js';
import { shapeWithHoles } from './tienphu/geo.js'; // hạc nâng cấp tại chỗ bằng cùng hệ vỗ cánh shader (doc §3.8/§1 — hết scale-Y ép dẹt)
import {
  createCelestialBeamMaterial,
  createHaloRingMaterial,
  createPillarMotes,
  createHeavenRealmBlender,
  createHeavenCloudSea,
  createHeavenCloudBanks,
  createDecoupledFloatRockMat,
} from './sky-aaa.js';

const JADE = new THREE.Color('#ece7da'), JADE2 = new THREE.Color('#d9d2c2'), LAWN = new THREE.Color('#86b46c'), ROCK = new THREE.Color('#8a8172'), ROCK2 = new THREE.Color('#5f584e'), MOSS = new THREE.Color('#6f9a58');

function slabTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#f2eee4'; g.fillRect(0, 0, 256, 256);
  const r = rng(91);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 228 + Math.floor(r() * 22); g.fillStyle = `rgb(${v},${v - 3},${v - 10})`; g.fillRect(x * 64 + 1, y * 64 + 1, 62, 62); }
  g.strokeStyle = 'rgba(150,140,120,0.55)'; g.lineWidth = 2; for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64, 256); g.moveTo(0, k * 64); g.lineTo(256, k * 64); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const paint = (geo, col) => { const n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
const place = (geo, x, y, z, ry = 0) => { geo.rotateY(ry); geo.translate(x, y, z); return geo; };

/** đáy đá treo: miệng trên khớp nền chữ nhật (hw × hd), thuôn nhọn xuống sâu `depth`, gồ ghề theo nhiễu */
function rockUnder(hw, hd, depth, seed) {
  const R = 28, H = 7, geo = new THREE.CylinderGeometry(1, 0.06, depth, R, H, true);
  geo.translate(0, -depth / 2 - 0.6, 0);
  const p = geo.attributes.position, r = rng(seed), bump = Array.from({ length: R * 3 }, () => r());
  const col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.min(1, Math.max(0, -(y + 0.6) / depth)); // 0 = miệng, 1 = mũi
    const th = Math.atan2(z, x), rad = Math.hypot(x, z) || 1e-6;
    // miệng: vuông theo nền (siêu elip) → dưới: tròn dần, lồi lõm theo nhiễu góc + tầng
    const sq = 1 / Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th))), shape = sq * (1 - t) + 1.12 * t;
    const k = Math.floor(((th + Math.PI) / (Math.PI * 2)) * R * 3) % (R * 3), n = t < 0.05 ? 1 : 0.82 + bump[k] * 0.32 * (0.4 + t);
    p.setXYZ(i, Math.cos(th) * rad * shape * n * hw, y - (t > 0.05 ? bump[(k + 7) % (R * 3)] * depth * 0.06 : 0), Math.sin(th) * rad * shape * n * hd);
    c.copy(ROCK).lerp(ROCK2, Math.min(1, t * 1.2 + bump[k] * 0.25)); if (t < 0.12) c.lerp(MOSS, 0.55 * (1 - t / 0.12));
    c.toArray(col, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createHeaven(scene, { citizens = null } = {}) {
  const grp = new THREE.Group(); grp.name = 'heaven'; grp.visible = false; scene.add(grp);
  let built = false, cloudSea = null, cloudBanks = null, floatRockMat = null;
  const L = heavenLayout();
  const updateRealmTint = createHeavenRealmBlender(L.plots);
  const disposables = [];
  // --- THIÊN THÊ ở Hậu Sơn (G-6.1): cổng đá + 18 bậc ngọc lơ lửng xoắn lên trời + cột sáng Fresnel + hạt linh khí
  const stair = new THREE.Group(); stair.name = 'thienthe'; stair.position.set(THIEN_THE.x, 0, THIEN_THE.z); scene.add(stair);
  {
    const steps = [];
    for (let k = 0; k < 18; k++) { const a = k * 0.42, r = 3.2 + k * 0.12, g = new THREE.CylinderGeometry(1.25, 1.05, 0.28, 10); steps.push(place(g, Math.sin(a) * r, 0.35 + k * 1.55, -2.5 - Math.cos(a) * r)); }
    const stepGeo = mergeGeometries(steps, false);
    const stepMat = new THREE.MeshStandardMaterial({ color: '#f3efe4', emissive: '#c8d8ff', emissiveIntensity: 0.35, roughness: 0.4, transparent: true, opacity: 0.92 });
    const stepMesh = new THREE.Mesh(stepGeo, stepMat);
    steps.forEach((g) => g.dispose());
    const beamGeo = new THREE.CylinderGeometry(2.2, 3.6, 62, 24, 1, true);
    const beamMat = createCelestialBeamMaterial({ color: '#ffe59c', accent: '#fff9e2', opacity: 0.56, speed: 1.55 });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 31, -2.5); beam.renderOrder = 4;
    const haloGeo = new THREE.PlaneGeometry(9.2, 9.2);
    const haloMat = createHaloRingMaterial({ color: '#ffd980', opacity: 0.56 });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2; halo.position.set(0, 0.06, -2.5); halo.renderOrder = 4;
    const motes = createPillarMotes({ count: 48, radius: 3.8, height: 48 });
    motes.points.position.set(0, 0, -2.5);
    stair.add(stepMesh, beam, halo, motes.points, plaque('Thiên Thê', 0, 6.4, 1.2));
    placeModel(stair, 'lib_paifang', { fit: { width: 8 }, at: { x: 0, y: 0, z: 1, ry: 0 } }).catch(() => {});
    stair.userData = { stepMesh, beam, halo, motes };
    disposables.push(stepGeo, stepMat, beamGeo, beamMat, haloGeo, haloMat, motes);
  }

  // --- TIÊN ĐỒNG, TIÊN NỮ (G-6.2): 8 người dạo quảng trường Quân Thiên Phủ (8 bảng màu tiên giới + phụ kiện + thoại riêng)
  const TIEN_LINES = [
    ['Khách từ hạ giới lên? Chín cõi trời này mỗi cõi một tiên phủ, phủ nào chưa chủ thì mua được.', 'Quân Thiên ở giữa là phủ của bậc chí tôn — khí tượng hùng vĩ nhất.'],
    ['Đi theo cầu ngọc là tới cổng từng phủ, đừng ngó xuống biển mây kẻo chóng mặt.', 'Mỗi nhịp cầu đều khắc phù văn giữ vững bước chân người tu hành.'],
    ['Thương Thiên phía Đông mái xanh như ngọc bích, hợp người mệnh Mộc lắm.', 'Sớm mai sương ngọc tụ quanh vườn trúc phía Đông rất thanh khiết.'],
    ['Viêm Thiên phía Nam mái đỏ rực ánh ráng chiều, khí Hỏa rất vượng.', 'Đứng trên sân Viêm Thiên nhìn xuống thấy cả biển mây hồng rực.'],
    ['Huyền Thiên phía Bắc thâm trầm yên ả, người mệnh Thủy ở đó dễ tĩnh tâm.', 'Tiếng suối ngọc chảy quanh hành lang Bắc nghe như tiếng cầm.'],
    ['Hạo Thiên phía Tây mái bạc lấp lánh dưới trăng sao, khí Kim thanh sạch.', 'Đêm xuống đèn lưu ly trước cổng Tây sáng dịu như ngọc trăng.'],
    ['Đàn hạc trắng này ngày nào cũng bay bảy vòng quanh chín đảo ngọc rồi mới đậu.', 'Khách hãy hít sâu một hơi thanh khí tầng mây cao trước khi vào sảnh.'],
    ['Muốn về hạ giới thì tới Nam Thiên Môn mà «Hạ phàm».', 'Khi nào nhớ gió mây Cửu Trọng Thiên, khách lại bước qua cổng ngọc lên đây.'],
  ];
  const TIEN_META = [
    { look: 'hero_m', role: 'Tiên đồng', height: 1.66, build: { x: 0.96, z: 0.96 }, pal: { paletteId: 'tien_azure', family: 'teal', primary: [0.52, 0.34, 0.78], accent: [0.11, 0.42, 0.85], skinShift: -0.02, weave: 2, hem: 0.04 }, gear: { head: 'npc_hair_ribbon', collar: 'npc_shawl_collar', back: 'npc_back_scrolls', hand: 'npc_hand_whisk', tone: 1 } },
    { look: 'hero_f', role: 'Tiên nữ',  height: 1.62, build: { x: 0.93, z: 0.94 }, pal: { paletteId: 'tien_lotus', family: 'plum', primary: [0.90, 0.24, 0.84], accent: [0.11, 0.50, 0.82], upper: [0.12, 0.10, 0.92], skinShift: -0.03, weave: 2, hem: 0.03 }, gear: { head: 'npc_hair_jadebun', collar: 'npc_shawl_collar', hand: 'npc_hand_fan', tone: 2 } },
    { look: 'master', role: 'Tiên đồng', height: 1.73, build: { x: 0.98, z: 0.98 }, pal: { paletteId: 'tien_gold',  family: 'ochre', primary: [0.12, 0.24, 0.86], accent: [0.54, 0.46, 0.70], skinShift: 0.01, weave: 2, hem: 0.05 }, gear: { head: 'npc_hat_daoist', collar: 'npc_shawl_collar', back: 'npc_back_gourd', hand: 'npc_hand_lantern', tone: 5 } },
    { look: 'npc_nu', role: 'Tiên nữ',  height: 1.57, build: { x: 0.91, z: 0.92 }, pal: { paletteId: 'tien_jade',  family: 'pine', primary: [0.43, 0.38, 0.74], accent: [0.12, 0.16, 0.88], skinShift: -0.04, weave: 2, hem: -0.02 }, gear: { head: 'npc_hair_ribbon', collar: 'npc_shawl_collar', hand: 'npc_hand_lantern', tone: 1 } },
    { look: 'hero_m', role: 'Tiên đồng', height: 1.70, build: { x: 0.94, z: 0.95 }, pal: { paletteId: 'tien_pearl', family: 'ivory', primary: [0.56, 0.12, 0.84], accent: [0.11, 0.56, 0.80], skinShift: 0.0, weave: 1, hem: 0.02 }, gear: { head: 'npc_hat_daoist', back: 'npc_back_sword', hand: 'npc_hand_fan', tone: 6 } },
    { look: 'hero_f', role: 'Tiên nữ',  height: 1.65, build: { x: 0.95, z: 0.94 }, pal: { paletteId: 'tien_violet', family: 'plum', primary: [0.76, 0.32, 0.76], accent: [0.12, 0.24, 0.86], upper: [0.75, 0.14, 0.88], skinShift: -0.01, weave: 2, hem: 0.04 }, gear: { head: 'npc_hat_veiled', hand: 'npc_hand_whisk', tone: 4 } },
    { look: 'hero_m', role: 'Tiên đồng', height: 1.64, build: { x: 1.00, z: 0.98 }, pal: { paletteId: 'tien_sky',   family: 'indigo', primary: [0.58, 0.42, 0.68], accent: [0.10, 0.38, 0.84], skinShift: 0.02, weave: 1, hem: -0.03 }, gear: { head: 'npc_hair_ribbon', back: 'npc_back_gourd', hand: 'npc_hand_lantern', tone: 3 } },
    { look: 'npc_nu', role: 'Tiên nữ',  height: 1.54, build: { x: 0.90, z: 0.91 }, pal: { paletteId: 'tien_dawn',  family: 'russet', primary: [0.97, 0.30, 0.82], accent: [0.12, 0.32, 0.86], skinShift: -0.02, weave: 2, hem: 0.02 }, gear: { head: 'npc_hair_jadebun', collar: 'npc_shawl_collar', hand: 'npc_hand_fan', tone: 0 } },
  ];
  const tienNpcs = () => {
    // Quảng trường trước Quân Thiên Phủ: tường phủ ở cz + 260, mép đảo cz + 340, Nam Thiên Môn cz + 332, điểm đến cz + 305 (trục x = cx).
    // Lối dạo chạy NGANG quảng trường, chừa trục giữa (cầu Thiên Thê / điểm đến) và lầu cổng phủ (cz + 260 … 272) — vòng cũ R 265 quanh
    // tường đâm xuyên lầu cổng từ khi phủ nới 520 m. Hai người đứng hầu hai bên cổng phủ, ngoài lầu cổng.
    const { cx, cz } = HEAVEN, out = [], names = ['Thanh Y Đồng Tử', 'Kim Phượng Tiên Nữ', 'Quân Ngọc Đồng Tử', 'Bích Vân Tiên Nữ', 'Hạc Minh Đồng Tử', 'Tử Vân Tiên Nữ', 'Lam Hà Đồng Tử', 'Hồng Liên Tiên Nữ'];
    const P = (pts) => pts.map(([x, z]) => ({ x: cx + x, z: cz + z }));
    const ROUTES = [
      P([[18, 288], [140, 288]]), P([[-18, 296], [-150, 296]]), P([[24, 278]]), P([[34, 318], [210, 318]]),
      P([[-60, 302], [-240, 302], [-240, 284]]), P([[-24, 278]]), P([[60, 304], [240, 304], [240, 284]]), P([[-34, 322], [-200, 322]]),
    ];
    const greetClips = ['bow', 'wave', 'agree', 'bow', 'wave', 'bow', 'agree', 'wave'];
    for (let i = 0; i < 8; i++) {
      const R = ROUTES[i], m = TIEN_META[i];
      out.push({
        id: `tien_${i}`,
        name: names[i],
        role: m.role,
        look: m.look,
        gua: 'qian',
        wx: '金',
        height: m.height,
        build: m.build,
        tint: m.pal,
        gear: m.gear,
        walkSpeed: +(0.96 + (i % 4) * 0.08).toFixed(2),
        animRate: +(0.92 + (i % 5) * 0.05).toFixed(2),
        greetClip: greetClips[i],
        lines: TIEN_LINES[i],
        x: R[0].x,
        z: R[0].z,
        path: R.length > 1 ? R : null,
        face: R.length > 1 ? undefined : 0,
        near: 60,
        outdoor: true,
      });
    }
    return out;
  };
  let tienOn = false;
  const setTien = (on) => { if (!citizens || on === tienOn) return; tienOn = on; for (const n of tienNpcs()) if (on) citizens.add(n); else citizens.remove(n.id); };
  // --- hạc trắng bay vòng (6 con, một lệnh vẽ) — vỗ cánh bằng SHADER như đàn chim fx-creatures
  // (cánh origin vai + aPh lệch pha từng con), không còn scale-Y «1.6+fl» ép dẹt (kỹ thuật doc chê).
  let cranes = null;
  function build() {
    built = true;
    cranes = new THREE.InstancedMesh(craneGeometry(), flapMaterial(new THREE.MeshBasicMaterial({ color: '#fbfaf5', side: THREE.DoubleSide, fog: true }), { freq: 4.6, amp: 0.3, key: 'fx-crane-flap' }), 6);
    const aPh = new Float32Array(6); for (let i = 0; i < 6; i++) aPh[i] = i * 1.05; // lệch pha vỗ từng con
    cranes.geometry.setAttribute('aPh', new THREE.InstancedBufferAttribute(aPh, 1));
    cranes.frustumCulled = false; grp.add(cranes);
    const tops = [], unders = [], lawns = [], floats = [];
    // --- đảo
    L.islands.forEach((s, k) => {
      // mặt đảo khoét lỗ hồ của tiên phủ trên đảo (TIEN-PHU-MANIFEST §5) — lòng hồ do tienphu/estate3d dựng
      const off = s.centre ? HEAVEN.plazaD / 2 : HEAVEN.apron / 2, P = s.i >= 0 ? tienPlan(s.i) : null;
      const holes = P ? P.water.map((w) => (w.shape === 'ellipse' ? { x: w.x, z: w.z - off, rx: w.rx + 0.1, rz: w.rz + 0.1 } : { x: w.x, z: w.z - off, hw: w.hw + 0.1, hd: w.hd + 0.1 })) : [];
      const top = shapeWithHoles([[-s.hw, -s.hd], [s.hw, -s.hd], [s.hw, s.hd], [-s.hw, s.hd]], holes, 0, 1.2);
      { const uv = top.attributes.uv, pp = top.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pp.getX(i) / 16, pp.getZ(i) / 16); }
      tops.push(place(top, s.x, 0, s.z, s.ry));
      unders.push(place(rockUnder(s.hw, s.hd, Math.max(s.hw, s.hd) * (s.centre ? 0.5 : 0.42), 400 + k * 17), s.x, 0, s.z, s.ry));
    });
    // thảm cỏ tiên trong tường phủ (mansion3d không dựng nền — ở thành là địa hình)
    // (thảm cỏ trong tường phủ: tienphu/estate3d dựng kèm lỗ hồ — không vẽ ở đây)
    // --- cầu ngọc (mặt lát) + vòm đỡ
    for (const b of L.bridges) {
      const g = new THREE.BoxGeometry(b.w, 1.0, b.len); g.translate(0, -0.5, 0);
      const uv = g.attributes.uv, pp = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pp.getX(i) / 16, pp.getZ(i) / 16);
      tops.push(place(g, b.x, 0, b.z, b.ry));
      for (const f of [0.3, 0.7]) { const a = new THREE.CylinderGeometry(0.9, 0.2, 9, 8); a.translate(0, -5.4, 0); unders.push(paint(place(a, b.a.x + (b.b.x - b.a.x) * f, 0, b.a.z + (b.b.z - b.a.z) * f), ROCK2)); }
    }
    // đá nổi nhỏ quanh đảo: 24 khối đá karst bập bềnh LỆCH PHA độc lập trên GPU (attribute aFloatPhase — 1 lệnh vẽ, 0 CPU)
    {
      const rr = rng(55);
      const tagPhase = (geo, ph, spd, amp) => {
        const n = geo.attributes.position.count, a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { a[i * 3] = ph; a[i * 3 + 1] = spd; a[i * 3 + 2] = amp; }
        geo.setAttribute('aFloatPhase', new THREE.BufferAttribute(a, 3));
        return geo;
      };
      for (let k = 0; k < 24; k++) {
        const a = rr() * Math.PI * 2, d = 400 + rr() * 800, sz = 4 + rr() * 9;
        const g = rockUnder(sz, sz * (0.7 + rr() * 0.5), sz * 1.6, 900 + k);
        const cap = paint(new THREE.CylinderGeometry(sz * 1.02, sz * 1.02, 0.6, 12), MOSS); cap.translate(0, -0.3, 0);
        const y = -8 + rr() * 26, x = HEAVEN.cx + Math.cos(a) * d, z = HEAVEN.cz + Math.sin(a) * d;
        const ph = rr() * Math.PI * 2, spd = 0.28 + rr() * 0.34, amp = 0.45 + rr() * 0.85;
        floats.push(tagPhase(place(g, x, y, z, rr() * 6), ph, spd, amp), tagPhase(place(cap, x, y, z), ph, spd, amp));
      }
    }
    const tex = slabTex();
    const topMat = new THREE.MeshStandardMaterial({ map: tex, color: JADE, roughness: 0.7 }); if (QH()) topMat.defines.QH_LAT = topMat.defines.QH_LAT_BAND = topMat.defines.QH_SSR = ''; // quanghoc/lat.js
    const topGeo = mergeGeometries(tops.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    const topMesh = new THREE.Mesh(topGeo, topMat); topMesh.receiveShadow = true; grp.add(topMesh);
    const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }); rockMat.defines.QH_ROCK = '';
    const rockGeo = mergeGeometries(unders, false);
    const rockMesh = new THREE.Mesh(rockGeo, rockMat); grp.add(rockMesh);
    floatRockMat = createDecoupledFloatRockMat();
    const floatGeo = mergeGeometries(floats, false);
    const floatMesh = new THREE.Mesh(floatGeo, floatRockMat); grp.add(floatMesh);
    [...tops, ...unders, ...lawns, ...floats].forEach((g) => g.dispose());
    disposables.push(tex, topMat, topGeo, rockMat, rockGeo, floatRockMat, floatGeo);

    // --- lan can ngọc: trụ mỗi 3 m + tay vịn, dọc mép đảo và hai bên cầu, chừa miệng cầu
    const posts = [], rails = [];
    const gapAt = (x, z) => L.bridges.some((b) => { const ux = (b.b.x - b.a.x) / b.len, uz = (b.b.z - b.a.z) / b.len, dx = x - b.a.x, dz = z - b.a.z, along = dx * ux + dz * uz, side = Math.abs(dx * uz - dz * ux); return side < b.w / 2 + 0.4 && along > -4 && along < b.len + 4; })
      || Math.hypot(x - L.gate.x, z - L.gate.z) < 4.5
      || L.islands.filter((s) => { const c = Math.cos(s.ry), n = Math.sin(s.ry), dx = x - s.x, dz = z - s.z; return Math.abs(c * dx - n * dz) < s.hw + 1 && Math.abs(n * dx + c * dz) < s.hd + 1; }).length >= 2; // mép giáp đảo khác (thềm cổng ↔ quảng trường): không lan can
    const edge = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 3)), ry = Math.atan2(bx - ax, bz - az);
      for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * (i / n), z = az + (bz - az) * (i / n); if (!gapAt(x, z)) posts.push([x, z]); }
      for (let i = 0; i < n; i++) { const x = ax + (bx - ax) * ((i + 0.5) / n), z = az + (bz - az) * ((i + 0.5) / n); if (!gapAt(x, z)) rails.push([x, z, ry, len / n]); }
    };
    const W = (s, lx, lz) => { const c = Math.cos(s.ry), sn = Math.sin(s.ry); return [s.x + c * lx + sn * lz, s.z - sn * lx + c * lz]; };
    // lan can: đúng các đoạn heaven.js › railSegments (cũng là VẬT CẢN thật — registerHeaven)
    for (const r of L.rails) { const len = Math.hypot(r.bx - r.ax, r.bz - r.az), n = Math.max(1, Math.round(len / 3)), ry = Math.atan2(r.bx - r.ax, r.bz - r.az);
      for (let i = 0; i <= n; i++) posts.push([r.ax + (r.bx - r.ax) * (i / n), r.az + (r.bz - r.az) * (i / n)]);
      for (let i = 0; i < n; i++) rails.push([r.ax + (r.bx - r.ax) * ((i + 0.5) / n), r.az + (r.bz - r.az) * ((i + 0.5) / n), ry, len / n]); }
    const railMat = new THREE.MeshStandardMaterial({ color: '#f4f0e6', roughness: 0.55 });
    const postGeo = new THREE.BoxGeometry(0.32, 1.15, 0.32); postGeo.translate(0, 0.575, 0);
    const railGeo = new THREE.BoxGeometry(0.16, 0.14, 1); railGeo.translate(0, 0.95, 0);
    const lowGeo = new THREE.BoxGeometry(0.12, 0.1, 1); lowGeo.translate(0, 0.3, 0);
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const imP = new THREE.InstancedMesh(postGeo, railMat, posts.length);
    posts.forEach(([x, z], i) => imP.setMatrixAt(i, m4.makeTranslation(x, 0, z)));
    const mkRail = (geo) => { const im = new THREE.InstancedMesh(geo, railMat, rails.length); rails.forEach(([x, z, ry, len], i) => { q4.setFromAxisAngle(up, ry); im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 0, z), q4, new THREE.Vector3(1, 1, len + 0.05))); }); return im; };
    grp.add(imP, mkRail(railGeo), mkRail(lowGeo));

    // --- biển mây volumetric 3 lớp (world-space FBM, 0 texture VRAM, đồng bộ nắng/trăng/9 cõi)
    cloudSea = createHeavenCloudSea(HEAVEN.cx, HEAVEN.cz);
    grp.add(cloudSea.group);
    disposables.push(cloudSea);

    // --- 4 biến thể cụm mây 3D bồng bềnh quanh 9 đảo & dọc 8 cầu ngọc (4 lệnh vẽ, trôi GPU)
    cloudBanks = createHeavenCloudBanks(L, HEAVEN.cx, HEAVEN.cz);
    grp.add(cloudBanks.group);
    disposables.push(cloudBanks);

    // --- Nam Thiên Môn (cổng lớn) + biển, đèn đá dọc quảng trường (va chạm đăng ký sẵn trong heaven.registerHeaven)
    placeModel(grp, 'sect_gate_grand', { fit: { width: 15 }, at: { x: L.gate.x, y: 0, z: L.gate.z - 1.5, ry: 0 } }).catch(() => {}); // cổng mốc: bậc gần là bản gốc (~130k) như cổng Sơn Môn — ngoài ngân sách cảnh (manifest §2)
    grp.add(plaque('Nam Thiên Môn', L.gate.x, 11.5, L.gate.z + 0.2));
    instanceModel(grp, 'pr_stonelantern', plazaLanterns(L.gate)).catch(() => {});
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), crEul = new THREE.Euler(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  let t = 0;
  return {
    group: grp,
    /** mỗi khung: hiện / ẩn theo vùng, dựng lười, đồng bộ sắc khí 9 cõi */
    update(px, pz, dt, camera) {
      {
        const near = Math.hypot(px - THIEN_THE.x, pz - THIEN_THE.z) < 420;
        stair.visible = near;
        if (near) {
          const u = stair.userData;
          u.stepMesh.position.y = Math.sin(t * 0.8) * 0.15;
          u.beam.rotation.y = t * 0.12;
        }
      }
      const on = inHeaven(px, pz);
      grp.visible = on; setTien(on);
      updateRealmTint(px, pz, on);
      if (!on) { t += dt; return false; }
      if (!built) build();
      t += dt;
      if (cranes) {
        for (let i = 0; i < 6; i++) {
          const a = t * 0.12 + i * 1.05, r = 140 + (i % 3) * 70, fl = Math.sin(t * 4 + i) * 0.5;
          pos.set(HEAVEN.cx + Math.cos(a) * r, 14 + (i % 2) * 9 + Math.sin(t * 0.5 + i) * 2, HEAVEN.cz + Math.sin(a) * r);
          crEul.set(0, -a, fl * 0.3); q.setFromEuler(crEul); sc.set(1.6, 1.6, 1.6);
          cranes.setMatrixAt(i, m4.compose(pos, q, sc));
        }
        cranes.instanceMatrix.needsUpdate = true;
      } // vỗ cánh trong shader (flapMaterial) — scale đều, chỉ giữ nghiêng cánh khi quay vòng
      return true;
    },
    dispose() {
      setTien(false);
      for (const d of disposables) d?.dispose?.();
      disposables.length = 0;
      scene.remove(grp);
      scene.remove(stair);
    },
  };
}

function plaque(text, x, y, z) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  registerCanvasRedraw(t, (lang) => {
    const label = tx(text, lang);
    g.fillStyle = '#7a1c14'; g.fillRect(0, 0, 512, 96); g.strokeStyle = '#e8c56a'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 84);
    g.fillStyle = '#f5d777'; g.font = 'bold 42px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 256, 50, 470);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.3), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
  m.position.set(x, y, z); return m;
}
