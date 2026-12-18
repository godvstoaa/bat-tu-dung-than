// ============================================================================
//  RUỘNG CHĂN TRÂU (docs/MESHY-CREDIT-2026-12-MANIFEST.md §7.6) — thành v4 không dựng ruộng nào
//  (cityblocks3d › wardFeatures không được gọi), nên đàn trâu Nam Môn có thửa ruộng riêng của module thú.
//  Không primitive: mặt ruộng = lưới phủ theo địa hình (bùn nước sẫm theo độ sâu, bóng phản chiếu trời),
//  bờ = gờ đất cong theo địa hình, mạ = bụi lá cong tự dựng (4 lá × 3 đoạn), nhân bản theo hàng có lệch
//  vị trí / góc / cỡ / màu từng bụi (RNG hạt cố định — không xếp lưới đều).
// ============================================================================
import * as THREE from 'three';

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// bụi mạ: 4 lá cong, mỗi lá dải 3 đoạn, rộng 1,4 cm, cao ~0,36 m, nghiêng ra ngoài
function tuftGeometry() {
  const pos = [], idx = [], col = [];
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2 + 0.4, ox = Math.cos(a), oz = Math.sin(a), h = 0.3 + 0.08 * ((b * 7) % 3), lean = 0.1 + 0.05 * (b % 2);
    const base = pos.length / 3;
    for (let s = 0; s <= 3; s++) {
      const t = s / 3, y = h * t, out = lean * t * t, w = 0.014 * (1 - 0.8 * t);
      const cx = ox * out, cz = oz * out, px = -oz * w, pz = ox * w;
      pos.push(cx - px, y, cz - pz, cx + px, y, cz + pz);
      const g = 0.55 + 0.45 * t; col.push(g * 0.75, g, g * 0.6, g * 0.75, g, g * 0.6); // gốc sẫm (bóng tự che) → ngọn sáng
    }
    for (let s = 0; s < 3; s++) { const i = base + s * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

function mudTexture(seed) {
  const r = rng(seed), c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#4a3f2c'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { const v = 50 + r() * 40; x.fillStyle = `rgba(${v + 18},${v + 10},${v - 6},${0.18 + r() * 0.2})`; x.beginPath(); x.ellipse(r() * 256, r() * 256, 1 + r() * 6, 1 + r() * 3, r() * 3, 0, 7); x.fill(); }
  for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(150,170,175,${0.05 + r() * 0.08})`; x.lineWidth = 1; x.beginPath(); const y = r() * 256; x.moveTo(0, y); x.bezierCurveTo(80, y + r() * 6 - 3, 170, y + r() * 6 - 3, 256, y); x.stroke(); } // vệt nước
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Dựng thửa ruộng tâm (cx, cz), góc yaw, cỡ W×D m. groundY(x,z) = cao độ mặt nền. Trả { group, stats, dispose } */
export function makePaddy(scene, cx, cz, yaw, groundY, { W = 12, D = 9, seed = 1234 } = {}) {
  const r = rng(seed), grp = new THREE.Group(); grp.name = 'fauna-paddy';
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const toW = (u, v) => ({ x: cx + u * cs + v * sn, z: cz - u * sn + v * cs });
  // mặt ruộng: lưới 24×18 phủ theo địa hình, mặt nước cao 7 cm trên nền (trên lớp phủ đất vườn của thành ~5 cm — ảnh paddy.jpg 18/12), bờ cao 16 cm; màu đỉnh sẫm dần vào giữa (nước sâu hơn), sáng ở mép (bùn cạn)
  const NU = 24, NV = 18, pos = [], uv = [], col = [], idx = [];
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const u = (i / NU - 0.5) * W, v = (j / NV - 0.5) * D, w = toW(u, v);
    const edge = Math.min(1, Math.min(W / 2 - Math.abs(u), D / 2 - Math.abs(v)) / 1.6), depth = edge; // 0 mép → 1 giữa
    pos.push(w.x, groundY(w.x, w.z) + 0.07, w.z); uv.push(u / 3, v / 3);
    const k = 1 - 0.32 * depth; col.push(k, k * 1.01, k * 1.05); // nước sâu: tối + ngả lạnh
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  sg.setIndex(idx); sg.computeVertexNormals();
  const mudMap = mudTexture(seed);
  const surf = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: mudMap, vertexColors: true, roughness: 0.22, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
  surf.receiveShadow = true; grp.add(surf);
  // bờ ruộng: gờ đất 0,45 m × 0,16 m chạy quanh mép, mặt cắt cong (5 điểm), theo địa hình từng 0,5 m
  const bundMat = new THREE.MeshStandardMaterial({ color: '#6b5a3c', roughness: 0.95 });
  const prof = [[-0.24, -0.02], [-0.12, 0.12], [0, 0.16], [0.12, 0.12], [0.24, -0.02]];
  const edges = [[[-W / 2, -D / 2], [W / 2, -D / 2]], [[W / 2, -D / 2], [W / 2, D / 2]], [[W / 2, D / 2], [-W / 2, D / 2]], [[-W / 2, D / 2], [-W / 2, -D / 2]]];
  const bp = [], bi = [];
  for (const [[u0, v0], [u1, v1]] of edges) {
    const L = Math.hypot(u1 - u0, v1 - v0), n = Math.ceil(L / 0.5), nu = -(v1 - v0) / L, nv = (u1 - u0) / L, base0 = bp.length / 3;
    for (let s = 0; s <= n; s++) {
      const t = s / n, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t, wob = (r() - 0.5) * 0.04;
      for (const [o, h] of prof) { const w = toW(u + nu * o, v + nv * o); bp.push(w.x, groundY(w.x, w.z) + h + wob, w.z); }
    }
    for (let s = 0; s < n; s++) for (let p = 0; p < 4; p++) { const a = base0 + s * 5 + p, b = a + 5; bi.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setIndex(bi); bg.computeVertexNormals();
  const bund = new THREE.Mesh(bg, bundMat); bund.castShadow = true; bund.receiveShadow = true; grp.add(bund);
  // mạ: hàng cách 0,42 m, cây cách 0,34 m, lệch ±6 cm, xoay, cỡ 0,75–1,2, màu 3 sắc lục (≥ 3 biến thể), chừa 0,6 m sát bờ
  const tg = tuftGeometry(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  const spots = [];
  for (let v = -D / 2 + 0.6; v <= D / 2 - 0.6; v += 0.42) for (let u = -W / 2 + 0.6; u <= W / 2 - 0.6; u += 0.34) if (r() > 0.06) spots.push([u + (r() - 0.5) * 0.12, v + (r() - 0.5) * 0.12]);
  const im = new THREE.InstancedMesh(tg, mat, spots.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), c3 = new THREE.Color();
  const greens = ['#7fa83e', '#96b84a', '#6d9a3a'];
  spots.forEach(([u, v], i) => {
    const w = toW(u, v), s = 0.75 + r() * 0.45;
    p.set(w.x, groundY(w.x, w.z) + 0.05, w.z); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI * 2); sc.set(s, s * (0.9 + r() * 0.25), s);
    im.setMatrixAt(i, m4.compose(p, q, sc)); im.setColorAt(i, c3.set(greens[Math.floor(r() * 3)]).offsetHSL(0, 0, (r() - 0.5) * 0.06));
  });
  im.castShadow = false; im.receiveShadow = true; grp.add(im);
  scene.add(grp);
  const stats = { tufts: spots.length, tris: idx.length / 3 + bi.length / 3 + spots.length * (tg.index.count / 3) };
  return { group: grp, stats, dispose() { scene.remove(grp); for (const o of [sg, bg, tg]) o.dispose(); for (const m of [surf.material, bundMat, mat]) m.dispose(); mudMap.dispose(); } };
}
