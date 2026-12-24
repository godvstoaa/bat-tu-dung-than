// ============================================================================
//  QUANG HỌC › THÀNH XA — cây và sân lát của các ô phố CHƯA dựng (nhìn từ trên kiếm)
//  citydress3d.js chỉ dựng đồ phố trong 300 m quanh người chơi; ngoài đó trước đây nhà đứng trơ trên cỏ. Nay mỗi ô xa có đúng những cây
//  mà bản gần sẽ trồng (cùng hạt giống → trùng chỗ, trùng loài, nên bay tới gần cây không nhảy chỗ) và một mảng sân lát phẳng.
//  Cây đi qua bộ gom Mộc (ảnh xa, 2 tam giác một cây); sân của cả thành là MỘT lệnh vẽ, ô nào đã dựng gần thì rút khỏi chỉ mục.
// ============================================================================
import * as THREE from 'three';
import { giao } from './tam.js';

export const thanhXaStats = { o: 0, cay: 0, san: 0, an: 0, ghep: 0 };

/** sanOf(id) → [[đa giác lồi [{x, z}], [r, g, b] tuyến tính]]; cayOf(id) → [{ sp, x, z, ht }]; plant(nhóm, cây) → { assign(px, pz) }
 *  Sân ghép ngay lúc tạo (rẻ, có mặt từ khung đầu); cây dựng rải qua giao() — vài mili giây một khung, gần trước xa sau. */
export function thanhXa(parent, ids, { sanOf, cayOf, plant }) {
  const root = new THREE.Group(); root.name = 'thanh-xa'; root.userData.noCollide = true; parent.add(root);
  const cells = new Map(ids.map((id) => [id, { g: null, idx: [], on: true, t: null }])), pos = [], col = []; let q = null, P0 = [0, 0];
  for (const [id, c] of cells) for (const [P, k] of sanOf(id)) {
    const b = pos.length / 3; let a = 0; for (const p of P) { pos.push(p.x, 0.02, p.z); col.push(...k); } P.forEach((p, i) => { const n = P[(i + 1) % P.length]; a += p.x * n.z - n.x * p.z; });
    for (let i = 1; i + 1 < P.length; i++) c.idx.push(b, ...(a > 0 ? [b + i + 1, b + i] : [b + i, b + i + 1])); thanhXaStats.san++;
  }
  const g = new THREE.BufferGeometry(), nr = new Float32Array(pos.length); for (let i = 1; i < nr.length; i += 3) nr[i] = 1;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array([...cells.values()].reduce((s, c) => s + c.idx.length, 0)), 1).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 }); m.name = 'qh-san-xa'; m.defines.QH_VE = '';
  const mesh = new THREE.Mesh(g, m); mesh.name = 'thanh-xa:san'; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.noCollide = true; root.add(mesh);
  const ghep = () => { const ix = g.index; let n = 0; for (const c of cells.values()) if (c.on) { ix.array.set(c.idx, n); n += c.idx.length; } g.setDrawRange(0, n); mesh.visible = n > 0; ix.clearUpdateRanges(); ix.addUpdateRange(0, n); ix.needsUpdate = true; thanhXaStats.ghep++; };
  ghep();
  return {
    root, stats: thanhXaStats,
    /** shown(id): bản gần của ô đang hiện → bản xa ẩn */
    update(px, pz, shown) {
      P0 = [px, pz];
      if (!q) {
        const ctr = (id) => { const [i, j] = id.split('_').map(Number); return Math.hypot(-4096 + (i + 0.5) * 256 - px, -4096 + (j + 0.5) * 256 - pz); }; q = ids.map((id) => [ctr(id), id]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
        giao(() => { const id = q.shift(), c = cells.get(id); if (c) { const L = cayOf(id), G = new THREE.Group(); G.visible = c.on; G.name = `xa:${id}`; root.add(G); c.g = G; if (L.length) { c.t = plant(G, L); if (c.on) c.t.assign(...P0); } thanhXaStats.o++; thanhXaStats.cay += L.length; } return !q.length; });
      }
      let doi = false; thanhXaStats.an = 0;
      for (const [id, c] of cells) { const on = !shown(id); if (!on) thanhXaStats.an++; if (on !== c.on) { c.on = on; if (c.g) c.g.visible = on; if (on) c.t?.assign(px, pz); doi = true; } }
      if (doi) ghep();
    },
  };
}
