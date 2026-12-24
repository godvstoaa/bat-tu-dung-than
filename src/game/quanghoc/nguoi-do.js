// ============================================================================
//  QUANG HỌC › NGƯỜI › ĐỒ: mũ, trâm, râu của NPC (npc-gear3d.js) trên đầu dựng bằng mã.
//  npc-gear3d.js đo đầu CŨ rồi đặt món theo số đo đó. Trên đầu mới nó đo nhầm vào lưới đầu mới, đo hỏng, rơi về số ước lượng:
//  mũ lơ lửng 5–8 cm, nón trùm kín mắt, râu khối đâm ra giữa má (soi ảnh 24/12). Ở đây:
//    · mũ, nón     mỗi món một dòng số đo lấy từ chính lưới của nó; chỗ ngồi theo đường viền tóc thật ở đúng mặt phẳng vành.
//                  Tóc dưới mũ ép sát sọ, bỏ búi (nguoi-toc.js › mu)
//    · trâm, dải buộc   bỏ búi khối liền, cài lên búi SỢI của chính người đó
//    · râu         giấu râu khối, mọc râu sợi từ da (nguoi-toc.js › RAU); người vốn có râu thì giữ râu của họ
//  Đơn vị vào mm trong khung đầu (gốc giữa hai mắt, +y lên, +z trước); ra mét.
// ============================================================================
import * as THREE from 'three';

/** Người vốn đã có râu sợi trong kiểu tóc */
export const RAU_SAN = new Set(['master', 'npc_lao', 'npc_thay', 'npc_dan', 'npc_thuong', 'npc_daosi', 'npc_ngu', 'npc_quan']);
/** vanh: cao độ mép dưới trong hệ của món (mm) · r: lòng trong ở mép [ngang, dọc] (mm) · y: mép trước cao hơn mắt mấy mm · nga: ngả ra sau (độ) · deu: phóng đều ba trục.
 *  bui: món cài búi — tam: tâm búi khối trong hệ của món (mm), r: bán kính búi khối. Số đo: output/glb-gear.mjs trên npc-gear-aaa.glb */
export const DOI = {
  npc_hat_merchant: { vanh: -20, r: [110, 119], y: 52, nga: 6 },
  npc_hat_waiter: { vanh: -34, r: [106, 119], y: 50, nga: 7 },
  npc_hat_guard: { vanh: -18, r: [115, 132], y: 42, nga: 3 },
  npc_hat_scholar: { vanh: -15, r: [92, 104], y: 57, nga: 5 },
  npc_hat_official: { vanh: -12, r: [100, 112], y: 55, nga: 4 },
  npc_hat_veiled: { vanh: -12, r: [103, 103], y: 58, nga: 5, deu: 1, dai: 46 },
  npc_hat_conical: { vanh: -2, r: [99, 99], y: 70, nga: 15, deu: 1 },
  npc_hat_daoist: { vanh: -10, r: [80, 80], y: 96, nga: 10, deu: 1 },
  npc_hair_jadebun: { bui: 1, tam: [0, 36, -15], r: 54 },
  npc_hair_ribbon: { bui: 1, tam: [0, 26, -20], r: 52 },
};
const { min, max, sin, cos, tan, PI, hypot } = Math, V = THREE.Vector3, kep = (x, a, b) => min(b, max(a, x));

/** Món NPC đang đeo (gắn muộn hơn thân). null: không có gì liên quan tới đầu */
export function docDo(obj) {
  const g = obj.children.find((c) => c.name === 'hq-npc-gear'); if (!g?.children.length) return null; const o = { n: g.children.length, rau: '', ten: '', doi: null, mRau: null, mMu: null, goc: null, cat: null };
  for (const m of g.children) if (m.name.startsWith('gear_npc_beard_')) { o.mRau = m; o.rau = m.name.endsWith('long') ? 'dai' : 'de'; } else { const t = m.name.slice(5); if (DOI[t]) { o.ten = t; o.doi = DOI[t]; o.mMu = m; } } return o;
}

/** Lưới trâm, dải buộc đã bỏ búi khối: búi là khối liền có cả ba chiều quá 5 cm; dùng chung thuộc tính với lưới gốc, chỉ khác bảng chỉ số */
const daCat = new WeakMap();
export function boBui(geo) {
  let G = daCat.get(geo); if (G) return G; const P = geo.attributes.position, I = geo.index.array, n = P.count, cha = Int32Array.from({ length: n }, (_, i) => i), tim = (i) => { while (cha[i] !== i) i = cha[i] = cha[cha[i]]; return i; }, k = new Map();
  for (let i = 0; i < n; i++) { const q = `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`; if (k.has(q)) cha[tim(i)] = tim(k.get(q)); else k.set(q, i); } for (let i = 0; i < I.length; i += 3) { cha[tim(I[i])] = tim(I[i + 1]); cha[tim(I[i + 1])] = tim(I[i + 2]); }
  const hop = new Map(); for (let i = 0; i < n; i++) { const r = tim(i); let h = hop.get(r); if (!h) hop.set(r, (h = [9, 9, 9, -9, -9, -9])); [P.getX(i), P.getY(i), P.getZ(i)].forEach((v, e) => { if (v < h[e]) h[e] = v; if (v > h[e + 3]) h[e + 3] = v; }); }
  const ix = []; for (let i = 0; i < I.length; i += 3) { const h = hop.get(tim(I[i])); if (min(h[3] - h[0], h[4] - h[1], h[5] - h[2]) < 0.05) ix.push(I[i], I[i + 1], I[i + 2]); }
  G = new THREE.BufferGeometry(); for (const [t, a] of Object.entries(geo.attributes)) G.setAttribute(t, a); G.setIndex(ix); G.boundingSphere = geo.boundingSphere?.clone() || null; G.userData.hqShared = true; daCat.set(geo, G); return G;
}

/** Chỗ ngồi của một món trong khung đầu (mét): { goc, co, len, truoc }. so: số đo thợ dựng đầu trả về (nguoi-tho.js › soDo) */
export function choNgoi(doi, so) {
  if (doi.bui) { const B = so.bui; if (!B) return null; const s = B.R / doi.r, len = new V(...B.ax).normalize(), truoc = new V(0, 0, 1).addScaledVector(len, -len.z).normalize(); return { co: new V(s, s, s), len, truoc, goc: new V(...B.c).addScaledVector(len, -doi.tam[1] * s).addScaledVector(truoc, -doi.tam[2] * s).multiplyScalar(0.001) }; }
  const E = so.vien; if (!E) return null; const a = doi.nga * PI / 180, len = new V(0, cos(a), -sin(a)), truoc = new V(0, sin(a), cos(a)), dz = (E.zt - E.zs) / 2, zc = (E.zt + E.zs) / 2; let sx = kep((E.x + 3) / doi.r[0], 0.7, 1.15), sz = kep((dz / cos(a) + 3) / doi.r[1], 0.7, 1.15); if (doi.deu) sx = sz = max(sx, sz); const sy = (sx + sz) / 2;
  return { co: new V(sx, sy, sz), len, truoc, goc: new V(0, matVanh(doi, zc), zc).addScaledVector(len, -doi.vanh * sy).multiplyScalar(0.001) };
}
/** Mặt phẳng vành: cao độ (mm) ở độ sâu z; mép trước (trán, z ≈ 12) ở doi.y */
export const matVanh = (doi, z) => doi.y + (z - 12) * tan(doi.nga * PI / 180);
export const xaTruc = (x, z, zc) => hypot(x, z - zc);
