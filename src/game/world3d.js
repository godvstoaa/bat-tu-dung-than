// ============================================================================
//  HUYỀN GIỚI — dựng thế giới mở trong Three.js (docs/DAI-THE-GIOI-DESIGN.md §C2–C3, §C7).
//  Địa hình chunk 128 m + LOD (64/32/8 ô) + skirt chống nứt, tô màu theo độ cao/độ dốc;
//  trời tán xạ (Sky) + môi trường PMREM cho vật liệu PBR (GLB Meshy); nước phản chiếu
//  có gợn; rừng 2 tầng (cây 3D gần, billboard xa); biển mây quanh rìa.
// ============================================================================
import * as THREE from 'three';
import { QH_ON, hamSom } from './quanghoc/index.js';
import { mocForest, hamRung, FOREST_LOD } from './quanghoc/moc.js';
import { DUONG } from './quanghoc/lat.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { span } from './perf.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import * as T from './terrain.js';
import { rng } from './textures.js';
import { createCelestialDome, createRimCloudSea } from './sky-aaa.js';
import { platformTop, blockedByBuilding, solidCount, setTrunkSolids } from './obstacles.js';
import { inCourt } from './court.js';
import { layersTexture, placeholderArray, waterNormalTexture } from './ground-tex.js';
import { gen } from './gen.js';
import { CHUNK, CHUNKS as N, groundAt, ROAD_RES } from './terrain-mesh.js';
import { roadField, makeRoadSampler, FIELD_OUT, FIELD_RANGE } from './roads.js';
import { tickWind, windifyForest, sweepCityWind, applyWindV2, windDepthMat } from './fx-foliage.js';
import { createFlora } from './flora/flora.js'; // hệ cỏ Blender — docs/designs/CO-THAT-VA-NHAN-VAT-BLENDER-2026-11-25.md
import { loadModelPrivate } from './assets.js';
import { createForest } from './forest.js';
import { tick as waterTick, waveGLSL, SHARED_UNIFORMS } from './water3d.js';

export const QUALITY = {
  // chunk 256 m (terrain-mesh.CHUNK): near 1 = 3×3 chunk quanh người chơi
  low: { near: 1, mid: 2, segNear: 48, segMid: 16, segFar: 6, treesNear: 160, bloom: false, shadow: 1024 },
  mid: { near: 1, mid: 2, segNear: 72, segMid: 24, segFar: 8, treesNear: 240, bloom: true, shadow: 1536 }, // bloom nhẹ 0.22/0.98 (chỉ trời/trăng) — máy chậm thì kill-switch tắt (render3d degrade 1)
  high: { near: 1, mid: QH_ON ? 4 : 2, segNear: 96, segMid: 32, segFar: 8, treesNear: 280, bloom: true, shadow: 2048 }, // Quang Học: vành ô 8 m rộng 1,2 km — ô 32 m ở 500 m làm đỉnh đồi thành kim tự tháp
};

const PATCH = 400, PATCH_SEG = 128; // ô sóng bám camera (m, số ô)
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Lưới chunk do Worker tính (terrain-mesh.js › chunkData) → BufferGeometry (rẻ, chỉ gói mảng)
function geomFrom(d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(d.col, 3));
  g.setAttribute('aSplat', new THREE.BufferAttribute(d.spl, 4));
  g.setIndex(new THREE.BufferAttribute(d.idx, 1));
  g.computeBoundingSphere();
  g.userData.relief = d.relief;
  for (const a of Object.values(g.attributes)) a.keepCpu = true; // ô xa được gộp lại (mergeSupers) — giữ mảng CPU (lean.js, iOS)
  return g;
}

// ============================================================================
// THỰC VẬT + ĐÁ lib_* (docs/GAME-SIEU-THUC-THIET-KE.md §1 assets, §4.1–§4.4 layout) —
//  · libParts(): tải GLB lib_, gộp hình học THEO VẬT LIỆU, chuyển gốc về đáy-tâm (quy ước §1:
//    gốc (0,0,0) = đáy vật). filter chọn mesh con theo tên (biến thể pine3d_a/b, bụi fern/weed/
//    bamboo_shoot — các biến thể nằm CHỒNG gốc trong 1 GLB nên bắt buộc tách khi rải).
//  · instanceLib(): dựng InstancedMesh từ libParts cho danh sách đặt tay (đá tảng landmarks).
//  · createForestLib(): nâng HỆ treeDensity SẴN (terrain.treeDensity → Worker treeList lưới 41 m)
//    lên model lib_tree_* — GIỮ instancing + 3 tầng near/mid/impostor theo khung FOREST_Q:
//    gần = GLB gốc (thân + thẻ lá 2 vật liệu), vừa = .vc màu nướng đỉnh (TẮT bóng §4.1), xa =
//    impostor 2 thẻ chụp từ chính cây GLB (Standard + envMap, wobble gió). Phân loài theo chỗ
//    đứng: terrain.treeKindAt (liễu ven sông/hồ, đào thung lũng, thông núi/dốc, tán rộng mặc định).
//    Thân cây dải gần ĐẶC (obstacles.setTrunkSolids — vòng động, không nhốt người chơi).
//    Thiếu file lib_* → trả null, world3d dùng lại createForest thủ tục cũ (không vỡ game).
//  · createGroundCover(): bụi lib_shrub_under (3 biến thể tách mesh con), hoa lib_flower_meadow,
//    sỏi lib_rock_pebble rải THEO CỤM quanh sông / hồ / đường trong vòng quanh người chơi
//    (lưới hash ô ~24–26 m ổn định khi đi lại). Bụi / hoa KHÔNG đặc; sỏi nửa chìm ven bờ (§1.9).
// ============================================================================

// GLB lib_ nén KHR_mesh_quantization: attribute là Int/Uint16 (normalized) trộn với Float32 giữa
// các mesh con → mergeGeometries from chối. Chuẩn hoá về Float32 (giải chuẩn hoá đúng hệ số) + index Uint32.
// Thuộc tính lượng tử hoá đi theo buffer XEN KẼ (InterleavedBufferAttribute, vd. normal Int8 bước 4, position
// Int16 bước 4): phải đọc theo bước nhảy bằng getComponent, KHÔNG đọc a.array tuần tự. Đọc tuần tự (2026-11-21)
// trộn cả byte đệm vào → vị trí + pháp tuyến mọi model lib_ bị xáo, có đỉnh pháp tuyến dài 0 → shader NaN →
// UnrealBloom nhòe NaN ra cả màn hình (đen hẳn ở mid cạnh cụm hoa). getComponent tự giải chuẩn hoá khi normalized.
function libGeoF32(geo) {
  for (const k of Object.keys(geo.attributes)) {
    const a = geo.attributes[k];
    if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) continue;
    const s = a.itemSize, out = new Float32Array(a.count * s);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < s; c++) out[i * s + c] = a.getComponent(i, c);
    if (k === 'normal') for (let i = 0; i < out.length; i += 3) { // lưới an toàn: pháp tuyến 0 / NaN → (0,1,0)
      const L = Math.hypot(out[i], out[i + 1], out[i + 2]);
      if (!(L > 1e-6)) { out[i] = 0; out[i + 1] = 1; out[i + 2] = 0; }
    }
    geo.setAttribute(k, new THREE.BufferAttribute(out, s));
  }
  if (geo.index && !(geo.index.array instanceof Uint32Array)) {
    const ix = new Uint32Array(geo.index.count);
    for (let i = 0; i < ix.length; i++) ix[i] = geo.index.array[i];
    geo.setIndex(new THREE.BufferAttribute(ix, 1));
  }
  return geo;
}

/** Gộp GLB lib_ thành danh sách { geo, mat } + khung bao; gốc geo = đáy-tâm. null = thiếu file. */
export async function libParts(id, suffix = '', filter = null) {
  const g = await loadModelPrivate(suffix ? `${id}${suffix}` : id);
  if (!g) return null;
  g.scene.updateMatrixWorld(true);
  const byMat = new Map();
  g.scene.traverse((o) => {
    if (!o.isMesh || (filter && !filter.test(o.name || ''))) return;
    const geo = libGeoF32(o.geometry.clone());
    geo.applyMatrix4(o.matrixWorld);
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(geo);
  });
  if (!byMat.size) return null;
  const list = [];
  for (const [mat, geos] of byMat) {
    const merged = geos.length > 1 ? mergeGeometries(geos, false) : null;
    if (merged) { for (const gg of geos) if (gg !== merged) gg.dispose(); list.push({ geo: merged, mat }); }
    else for (const geo of geos) list.push({ geo, mat }); // thuộc tính lệch nhau không gộp được — giữ riêng
  }
  const box = new THREE.Box3();
  for (const p of list) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); }
  const c = box.getCenter(new THREE.Vector3());
  for (const p of list) p.geo.translate(-c.x, -box.min.y, -c.z);
  const size = box.getSize(new THREE.Vector3());
  return { parts: list, refH: size.y || 1, refMax: Math.max(size.x, size.y, size.z) || 1 };
}

/** Nhân bản libParts cho danh sách đặt tay (1 InstancedMesh / vật liệu — landmarks đá tảng, sen). */
export function instanceLib(parent, parts, items, { shadow = true, ref = 'refH' } = {}) {
  if (!parts || !items.length) return null;
  const R = parts[ref] || parts.refH;
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const S = new THREE.Vector3(), P = new THREE.Vector3();
  const ims = parts.parts.map(({ geo, mat }) => {
    const im = new THREE.InstancedMesh(geo, mat, items.length);
    im.castShadow = shadow; im.receiveShadow = true;
    items.forEach((it, i) => im.setMatrixAt(i, M.compose(P.set(it.x, it.y, it.z), q.setFromAxisAngle(up, it.ry || 0), S.setScalar((it.s || 1) / R))));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    parent.add(im);
    return im;
  });
  return ims;
}

// --- rừng lib_: 6 nhóm loài/biến thể — pine3d tách biến thể a/b (mesh con chồng gốc trong GLB),
// broad3d + broad3d2 làm cặp biến thể tán rộng; mid = .vc (pine/willow/peach) hoặc .lod (broad).
const LIB_SPECIES = {
  pinea: { id: 'lib_lib_tree_pine3d', H: 13, mid: '.vc', filter: /^pine3d_a_/ },
  pineb: { id: 'lib_lib_tree_pine3d', H: 13, mid: '.vc', filter: /^pine3d_b_/ },
  broad: { id: 'lib_lib_tree_broad3d', H: 10, mid: '.lod' },
  broad2: { id: 'lib_lib_tree_broad3d2', H: 9, mid: '.lod' },
  willow: { id: 'lib_lib_tree_willow3d', H: 7.5, mid: '.vc' },
  peach: { id: 'lib_lib_tree_peach3d', H: 4.8, mid: '.vc' },
};
// khung 3 tầng như FOREST_Q (forest.js) — nMid high 480 theo ngân sách §5.1 (bảng tri rừng mid .vc)
const LIB_FOREST_Q = {
  low: { near: 60, mid: 170, nNear: 48, nMid: 200, imp: 128 },
  mid: { near: 80, mid: 220, nNear: 110, nMid: 340, imp: 192 },
  high: { near: 110, mid: 300, nNear: 170, nMid: 480, imp: 256 },
};

/** Vật liệu gió WIND-V2 đúng treeH loài + bóng đồng bộ (fx-foliage); đặt cờ để windifyForest bỏ qua. */
function windifyLibMat(mat, H) {
  if (mat.userData.windLibForest) return;
  const leaf = (mat.alphaTest || 0) > 0;
  mat.userData.windLibForest = true;
  mat.userData.windV2Forest = leaf ? 'fol' : 'bark'; // fx-foliage.windifyForest nhận diện qua cờ này
  const opts = { amp: 1, treeH: H, trunk: !leaf, normalFlip: leaf, key: `libf-${leaf ? 'fol' : 'bark'}` };
  applyWindV2(mat, opts);
  mat.userData.libDepth = windDepthMat(mat, opts);
}

/** Impostor xa: chụp chính cây lib_ (2 thẻ chéo như forest.js) → { geo, mat } có wobble gió. */
function bakeLibImpostor(renderer, parts, H, W) {
  const scene = new THREE.Scene();
  let maxR = 0, top = 0;
  for (const { geo, mat } of parts.parts) {
    const b = new THREE.MeshBasicMaterial({ map: mat.map || null, alphaTest: mat.alphaTest || 0, side: THREE.DoubleSide, fog: false });
    if (!mat.map) b.vertexColors = !!geo.attributes.color; // .vc: màu nướng vào đỉnh, không texture
    scene.add(new THREE.Mesh(geo, b));
    geo.computeBoundingBox(); const bb = geo.boundingBox;
    maxR = Math.max(maxR, Math.abs(bb.min.x), bb.max.x, Math.abs(bb.min.z), bb.max.z);
    top = Math.max(top, bb.max.y);
  }
  const half = Math.max(maxR, top / 4) * 1.04, height = top || 1;
  const Hpx = Math.max(8, Math.ceil((W * height) / (2 * half) / 4) * 4);
  const cam = new THREE.OrthographicCamera(-half, half, height, 0, 0.1, 1000);
  cam.position.set(0, 0, 500); cam.lookAt(0, 0, 0);
  const rt = new THREE.WebGLRenderTarget(W, Hpx);
  rt.texture.generateMipmaps = true; rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
  const prev = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), tm: renderer.toneMapping };
  renderer.setRenderTarget(rt); renderer.setClearColor(0x1a2412, 0); renderer.toneMapping = THREE.NoToneMapping;
  renderer.clear(); renderer.render(scene, cam);
  renderer.setRenderTarget(prev.target); renderer.setClearColor(prev.color, prev.alpha); renderer.toneMapping = prev.tm;
  scene.traverse((o) => { if (o.isMesh) o.material.dispose(); });
  const geo = new THREE.BufferGeometry(), w = half;
  const pos = [-w, 0, 0, w, 0, 0, w, height, 0, -w, height, 0, 0, 0, -w, 0, 0, w, 0, height, w, 0, height, -w];
  const uv = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(24).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  // impostor Lambert → Standard + envMapIntensity 0.6 (§4.1 — hết lệch màu gần/xa) + wobble gió
  const m = new THREE.MeshStandardMaterial({ map: rt.texture, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.95, metalness: 0, envMapIntensity: 0.6 });
  applyWindV2(m, { amp: 0.35, treeH: H, key: 'libf-imp' });
  m.userData.windV2Forest = 'imp'; m.userData.windLibForest = true;
  return { geo, mat: m };
}

// --- tầng mịn 14 m quanh người chơi (§4.1: mật độ gần 0,09 → ~0,7–1,1 cây/1000 m² vùng dày) ---
// Lưới 41 m của Worker giữ nguyên làm tầng thô (impostor xa); tầng mịn sinh tiếp trong update khi
// đổi chunk 256 m, seed = hash chunk nên CÂY ỔN ĐỊNH khi đi lại. Copy nguyên điều kiện đường của
// terrain-mesh.treeList (roadAt < 2.5 → bỏ) kẻo cây mọc giữa đường; CLEARINGS đã sẵn trong treeDensity.
const FINE = { R: 320, STEP: 14, CHUNK: 256, K: 0.32, MAX: 700 }; // K 0.32: vùng dày đo Node ~0.9–1.0 cây/1000 m² (mục tiêu §4.1: 0.7–1.1); MAX đủ chỗ acceptance tối đa ~604 cây vòng 320 m
const fHash = (a, b) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/**
 * Rừng lib_ thay createForest thủ tục — nguồn cây: lists 41 m của Worker (tầng thổ impostor xa)
 * + tầng mịn 14 m quanh người chơi (§4.1), cùng giao diện { update, occlusion, count, drainFine }.
 * Trả null nếu thiếu model (dọn sạch mesh đã thêm — caller fallback không vẽ đôi / rò mesh).
 * @param lists { pine: [{x,y,z,s,r}], leaf: [...] } (terrain-mesh.treeList)
 * @param roadAt (x, z) → khoảng cách chuẩn hoá tới đường (điều kiện bỏ cây như lưới 41 m)
 */
async function createForestLib(group, renderer, lists, quality = 'mid', roadAt = null) {
  let Q = LIB_FOREST_Q[quality] || LIB_FOREST_Q.mid;
  // phân lại loài từ toạ độ (treeKindAt — §4.1 vùng loài); biến thể a/b chia chẵn lẻ
  const buckets = new Map();
  let flip = 0;
  const put = (key, t) => { let b = buckets.get(key); if (!b) buckets.set(key, (b = [])); b.push(t); };
  const putByKind = (sp, t) => {
    if (sp === 'pine') put((flip++ & 1) ? 'pineb' : 'pinea', t);
    else if (sp === 'willow') put('willow', t);
    else if (sp === 'peach') put('peach', t);
    else put((flip++ & 1) ? 'broad2' : 'broad', t);
  };
  for (const kind of ['pine', 'leaf']) for (const t of lists[kind] || []) putByKind(T.treeKindAt(t.x, t.z), t);
  const owned = []; // mesh đã group.add — dọn khi bỏ cuộc để fallback createForest không vẽ ĐÔI cây
  const kinds = [], byKey = new Map();
  for (const [key, trees] of buckets) {
    if (!trees.length) continue;
    const S = LIB_SPECIES[key], MF = QH_ON ? await mocForest(key) : null; if (MF) Q = FOREST_LOD; // Quang Học › Mộc: cây sinh bằng code
    const near = MF?.near || (await libParts(S.id, '', S.filter)) || (await libParts(S.id, S.mid, S.filter));
    if (!near) {
      for (const m of owned) { group.remove(m); m.geometry?.dispose?.(); } // hết cây đôi + hết mesh rò trong group
      return null; // thiếu model gốc → cả hệ về rừng thủ tục cũ (không bán cắt hình)
    }
    const mid = MF?.mid || (await libParts(S.id, S.mid, S.filter)) || near;
    for (const src of [near, mid]) for (const { mat } of src.parts) windifyLibMat(mat, S.H);
    const k0 = S.H / near.refH;
    trees.forEach((t, i) => {
      const h = ((i * 2654435761) >>> 0) % 1000 / 1000, w = ((i * 40503) >>> 0) % 997 / 997, k = 0.8 + h * 0.32;
      t.tint = new THREE.Color(k * (0.92 + w * 0.14), k, k * (0.86 + (1 - w) * 0.1));
      t.k = k0 * t.s;
    });
    const mk = (parts, n, shadow) => parts.parts.map(({ geo, mat }) => {
      const im = new THREE.InstancedMesh(geo, mat, n);
      im.count = 0; im.frustumCulled = false; im.castShadow = shadow; im.receiveShadow = true;
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      if (shadow && mat.userData.libDepth) im.customDepthMaterial = mat.userData.libDepth; // bóng lá lắc khớp ngọn
      group.add(im); owned.push(im); return im;
    });
    const nearIms = mk(near, Q.nNear, true);  // gần: đổ bóng (§5.2 — bóng chỉ lấy từ tầng gần)
    const midIms = mk(mid, Q.nMid, false);    // vừa: TẮT bóng (§4.1)
    const imp = MF?.far || bakeLibImpostor(renderer, near, S.H, Q.imp);
    const far = new THREE.InstancedMesh(imp.geo, imp.mat, trees.length + FINE.MAX); // dư chỗ cho cây tầng mịn
    far.frustumCulled = false; far.count = trees.length; // (2026-11-19) chỗ dư FINE.MAX chưa ghi = ma trận đơn vị → 700 tấm cây 11×13 m chồng ở (0,0) trên bệ thầy
    far.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((trees.length + FINE.MAX) * 3).fill(1), 3);
    group.add(far); owned.push(far);
    const K = { key, S, k0, trees, fine: [], all: trees, near: nearIms, mid: midIms, far, nearList: [] };
    kinds.push(K); byKey.set(key, K);
  }
  if (!kinds.length) { for (const m of owned) { group.remove(m); m.geometry?.dispose?.(); } return null; }

  // sinh cây tầng mịn của 1 chunk 256 m (seed chunk → ổn định khi đi lại); gọi khi cần quanh player
  const fineChunks = new Map(), fineQueue = [];
  function genFineChunk(ci, cj) {
    const out = [], fr = rng(ci * 1013904223 + cj * 69069 + 12345);
    const x0 = ci * FINE.CHUNK, z0 = cj * FINE.CHUNK;
    for (let gx = 0; gx < FINE.CHUNK; gx += FINE.STEP) for (let gz = 0; gz < FINE.CHUNK; gz += FINE.STEP) {
      const px = x0 + gx + (fr() - 0.5) * FINE.STEP * 0.8, pz = z0 + gz + (fr() - 0.5) * FINE.STEP * 0.8;
      if (Math.hypot(px, pz) > T.EDGE) continue; // giữ trong bản đồ như lưới 41 m (treeList)
      const h = T.heightAt(px, pz);
      let keep = T.treeDensity(px, pz) * FINE.K; // cùng luật treeDensity — chỉ mật độ gần cao hơn
      if (h > 250) keep *= Math.max(0, (330 - h) / 80); // vành núi cao 250–330: thưa dần (§4.1)
      if (fr() > keep) continue;
      if (roadAt && roadAt(px, pz) < 2.5) continue; // bẫy §4.1: copy điều kiện đường của lưới 41 m
      out.push({ x: px, y: h - 0.3, z: pz, s: (0.75 + fr() * 0.7) * (h > 250 ? 0.6 : 1), r: fr() * 6.28, sp: h > 250 ? 'pine' : T.treeKindAt(px, pz) }); // núi cao: chỉ thông nhỏ
    }
    return out;
  }
  let fineDirty = false, lastFC = null, finePX = 0, finePZ = 0;
  function tickFine(px, pz, budgetMs = 6) {
    finePX = px; finePZ = pz;
    const ci = Math.floor(px / FINE.CHUNK), cj = Math.floor(pz / FINE.CHUNK), ck = ci + ',' + cj;
    if (ck !== lastFC) {
      lastFC = ck;
      const n = Math.ceil((FINE.R + FINE.CHUNK) / FINE.CHUNK);
      for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) {
        const k2 = i + ',' + j;
        if (!fineChunks.has(k2) && !fineQueue.includes(k2)) fineQueue.push(k2);
      }
      for (const k2 of [...fineChunks.keys()]) { // bỏ cache chunk đã xa
        const [i, j] = k2.split(',').map(Number);
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) > n + 1) fineChunks.delete(k2);
      }
    }
    const t0 = performance.now();
    while (fineQueue.length && performance.now() - t0 < budgetMs) {
      const k2 = fineQueue.shift();
      if (fineChunks.has(k2)) continue;
      const [i, j] = k2.split(',').map(Number);
      fineChunks.set(k2, genFineChunk(i, j));
      fineDirty = true; // 1 chunk / lần gọi — sinh ~10–20 ms không dồn một khung
    }
  }
  function rebuildFine(px, pz) {
    if (!fineDirty) return false;
    fineDirty = false;
    for (const K of kinds) K.fine.length = 0;
    for (const trees of fineChunks.values()) for (const t of trees) {
      if (Math.hypot(t.x - px, t.z - pz) > FINE.R) continue;
      const K = byKey.get(t.sp === 'pine' ? 'pinea' : t.sp); // thông mịn gom vào biến thể a (đủ chỗ trong FINE.MAX)
      if (!K || K.fine.length >= FINE.MAX) continue;
      const h = fHash((t.x * 16) | 0, (t.z * 16) | 0), w = fHash((t.x * -7 + 31) | 0, (t.z * 13 - 17) | 0), k = 0.8 + h * 0.32;
      t.tint = new THREE.Color(k * (0.92 + w * 0.14), k, k * (0.86 + (1 - w) * 0.1));
      t.k = K.k0 * t.s;
      K.fine.push(t);
    }
    for (const K of kinds) K.all = K.fine.length ? K.trees.concat(K.fine) : K.trees;
    return true;
  }

  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), SC = new THREE.Vector3();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const mat = (t, s = 1) => M.compose(V.set(t.x, t.y, t.z), q.setFromAxisAngle(up, t.r), SC.setScalar(t.k * s));
  let last = { x: 1e9, z: 1e9 };
  function update(px, pz) {
    tickFine(px, pz);
    if (rebuildFine(px, pz)) last = { x: 1e9, z: 1e9 }; // cây mịn mới xuất hiện → chia lại bậc ngay
    if (Math.hypot(px - last.x, pz - last.z) < 12) return;
    last = { x: px, z: pz };
    for (const K of kinds) { K.nN = 0; K.nM = 0; K.band = new Uint8Array(K.all.length); K.nearList.length = 0; }
    const cand = [];
    kinds.forEach((K, gi) => K.all.forEach((t, ti) => { const d = Math.hypot(t.x - px, t.z - pz); if (d < Q.mid) cand.push([d, gi, ti]); }));
    cand.sort((a, b) => a[0] - b[0]);
    let nN = 0, nM = 0;
    for (const [d, gi, ti] of cand) {
      const K = kinds[gi], t = K.all[ti];
      if (d < Q.near && nN < Q.nNear) {
        K.band[ti] = 1; mat(t);
        for (const im of K.near) { im.setMatrixAt(K.nN, M); im.setColorAt(K.nN, t.tint); }
        K.nearList.push({ K, t, slot: K.nN }); nN++;
      } else if (nM < Q.nMid) {
        K.band[ti] = 2; mat(t);
        for (const im of K.mid) { im.setMatrixAt(K.nM, M); im.setColorAt(K.nM, t.tint); }
        K.nM++; nM++;
      }
    }
    for (const K of kinds) {
      for (const im of K.near) { im.count = K.nN; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
      for (const im of K.mid) { im.count = K.nM; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
      K.all.forEach((t, ti) => { if (K.band[ti]) K.far.setMatrixAt(ti, hidden); else { mat(t); K.far.setMatrixAt(ti, M); } K.far.setColorAt(ti, t.tint); });
      K.far.count = K.all.length;
      K.far.instanceMatrix.needsUpdate = true; K.far.instanceColor.needsUpdate = true;
    }
    // thân cây trong bán kính 35 m (và mọi cây bậc gần, không bao giờ tràn Q.nNear làm hổng cụm dày) — bụi / hoa KHÔNG đặc
    const trunks = [];
    for (const [d, gi, ti] of cand) {
      const K = kinds[gi], t = K.all[ti];
      if (d < 35 || K.band[ti] === 1) trunks.push({ x: t.x, z: t.z, r: 0.3 * t.s });
      if (trunks.length >= 500 && d >= 35) break;
    }
    setTrunkSolids(trunks, px, pz);
  }
  // cây gần chắn giữa camera và người chơi → thu nhỏ về 0 (giữ lối nhìn như forest.js)
  const segDist = (x, z, ax, az, bx, bz) => { const vx = bx - ax, vz = bz - az; const tt = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1))); return Math.hypot(x - ax - vx * tt, z - az - vz * tt); };
  function occlusion(px, pz, cx, cz) {
    if (Q === FOREST_LOD) return; // Mộc: chỉ lá che tầm nhìn tan ra (moc.js uHero), không giấu cả cây
    for (const K of kinds) {
      let changed = false;
      K.nearList.forEach((e) => {
        const block = segDist(e.t.x, e.t.z, px, pz, cx, cz) < 4.2 * e.t.s && Math.hypot(e.t.x - px, e.t.z - pz) > 1.5;
        if (block !== !!e.t.hid) { e.t.hid = block; mat(e.t, block ? 0 : 1); for (const im of K.near) im.setMatrixAt(e.slot, M); changed = true; }
      });
      if (changed) for (const im of K.near) im.instanceMatrix.needsUpdate = true;
    }
  }
  return { update, occlusion, drainFine: (budgetMs = 200) => tickFine(finePX, finePZ, budgetMs), count: kinds.reduce((a, K) => a + K.trees.length, 0) };
}

// --- bụi / hoa / sỏi theo cụm quanh sông · hồ · đường (§4.3–4.4): vòng quanh người chơi ---
const GC_Q = {
  low: null, // low: tắt hẳn (§5.4)
  mid: { R: 110, step: 26, shrub: 200, flower: 300, pebble: 120 },
  high: { R: 132, step: 24, shrub: 360, flower: 500, pebble: 200 },
};
const gcHash = (a, b) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

async function createGroundCover(group, quality, roadAt) {
  const Q = GC_Q[quality] ?? null;
  if (!Q) return { update() {} };
  // 3 biến thể bụi = 3 mesh con của lib_lib_shrub_under (tiền lệ tách con: citydress3d.js:127);
  // hoa 1 cụm trọn bộ; sỏi 1 cụm — sỏi là loại "nửa chìm ven bờ" (đáy y = −0,05, §1.9)
  const VAR = {
    fern: { id: 'lib_lib_shrub_under', name: 'fern', cap: Q.shrub, sMin: 0.55, sMax: 1.1, ref: 'refH' },
    weed: { id: 'lib_lib_shrub_under', name: 'weed', cap: Q.shrub, sMin: 0.5, sMax: 1.0, ref: 'refH' },
    bamboo: { id: 'lib_lib_shrub_under', name: 'bamboo_shoot', cap: Q.shrub, sMin: 0.7, sMax: 1.45, ref: 'refH' },
    flower: { id: 'lib_lib_flower_meadow', name: null, cap: Q.flower, sMin: 0.26, sMax: 0.5, ref: 'refH' },
    pebble: { id: 'lib_lib_rock_pebble', name: null, cap: Q.pebble, sMin: 0.55, sMax: 1.0, ref: 'refMax', water: true },
  };
  for (const v of Object.values(VAR)) {
    const parts = await libParts(v.id, '', v.name ? new RegExp(`^${v.name}$`) : null);
    if (!parts) continue;
    v.parts = parts; v.refV = parts[v.ref];
    v.ims = parts.parts.map(({ geo, mat: mat0 }) => {
      const mat = mat0.clone(); // vật liệu RIÊNG từng phần: nhiều phần (dương xỉ / cỏ dại / trúc non) dùng chung một vật liệu trong thư viện
      mat.userData = {}; // clone chép cả cờ «đã gắn gió» nhưng KHÔNG chép shader gió → xoá cờ để gắn lại vào bản mới
      windifyLibMat(mat, Math.max(0.5, parts.refH)); // bụi gió nhẹ (amp 1 × h² tự nhỏ vì cây thấp)
      // 25/11 từng bù màu ×1,3 cho asset lớp phủ cũ (màu đỉnh 0,17–0,38 × atlas tối → vệt đen kịt).
      // 26/11 asset mới (Blender, atlas nướng + COLOR_0 ≈ 0,64–0,84 đúng ý đồ) thay thế → BỎ hệ số bù để lá / sỏi về đúng albedo.
      const im = new THREE.InstancedMesh(geo, mat, v.cap);
      im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; // bụi/hoa không đổ bóng (§5.2)
      group.add(im); return im;
    });
    v.list = [];
  }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), P = new THREE.Vector3();
  const cluster = (v, x, z, n) => {
    if (!v || !v.ims) return;
    for (let k = 0; k < n && v.list.length < v.cap; k++) {
      const a = gcHash((x * 13 + k * 71) | 0, (z * 17 - k * 29) | 0) * Math.PI * 2;
      const d = 0.5 + gcHash((z + k * 131) | 0, (x - k * 67) | 0) * 2.4;
      const mx = x + Math.cos(a) * d, mz = z + Math.sin(a) * d;
      if (Math.hypot(mx, mz) > T.EDGE || inCourt(mx, mz)) continue;
      const hh = T.heightAt(mx, mz), s = v.sMin + gcHash((mx * 7) | 0, (mz * 11) | 0) * (v.sMax - v.sMin);
      if (v.water) { // sỏi: vành độ sâu 0,05–0,4 m (§4.4) — đáy chìm 5 cm dưới mặt nước
        if (hh > T.WATER + 0.4 || hh < T.WATER - 0.7) continue;
        v.list.push({ x: mx, y: T.WATER - 0.05, z: mz, ry: a, s });
      } else {
        if (hh < T.WATER + 0.6 || blockedByBuilding(mx, mz) || platformTop(mx, mz) != null || roadAt(mx, mz) < 1.2) continue;
        v.list.push({ x: mx, y: hh - 0.03, z: mz, ry: a, s });
      }
    }
  };
  let last = { x: 1e9, z: 1e9 };
  function update(px, pz) {
    if (Math.hypot(px - last.x, pz - last.z) < 10) return;
    last = { x: px, z: pz };
    for (const v of Object.values(VAR)) if (v.list) v.list.length = 0;
    const n = Math.ceil(Q.R / Q.step), cx = Math.round(px / Q.step), cz = Math.round(pz / Q.step);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const gx = cx + i, gz = cz + j;
      const hx = gx * Q.step + (gcHash(gx, gz) - 0.5) * Q.step * 0.9;
      const hz = gz * Q.step + (gcHash(gz + 911, gx - 313) - 0.5) * Q.step * 0.9;
      if (Math.hypot(hx - px, hz - pz) > Q.R) continue;
      const h0 = T.heightAt(hx, hz), rr = gcHash(gx * 3 + 7, gz * 5 - 11), road = roadAt(hx, hz);
      // roadAt là trường chuẩn hoá 0–4 (không phải mét — cùng hệ grass.js sst(0.6, 2.8)):
      // < 1.2 mặt đường lát · 1.2–2.8 dải ba vai · > 2.8 khỏi đường
      if (road > 1.2 && road < 2.8 && h0 > T.WATER + 1 && rr < 0.35) { cluster(VAR.weed, hx, hz, 3 + ((rr * 8) | 0)); continue; } // bụi dại ba vai đường
      if (h0 <= T.WATER + 2.6 && h0 >= T.WATER - 0.5) { // bờ sông / hồ (kể cả bờ cao 2,6 m): trúc non + sỏi + hoa bờ
        if (rr < 0.55) cluster(VAR.bamboo, hx, hz, 2 + ((rr * 6) | 0));
        if (gcHash(gx - 77, gz + 33) < 0.5) cluster(VAR.pebble, hx, hz, 2 + ((rr * 4) | 0)); // member sỏi tự kẹp vành sâu 0,05–0,4 m
        else if (rr > 0.7) cluster(VAR.flower, hx, hz, 2 + ((rr * 5) | 0));
        continue;
      }
      if (h0 > T.WATER + 2 && road > 2.8 && T.slopeAt(hx, hz) < 0.55) {
        if (rr < 0.3 && T.treeDensity(hx, hz) > 0.2) cluster(VAR.fern, hx, hz, 3 + ((rr * 10) | 0)); // dương xỉ dưới tán
        else if (rr >= 0.3 && rr < 0.52 && h0 < 170) cluster(VAR.flower, hx, hz, 2 + ((rr * 6) | 0)); // hoa đồng cỏ
      }
    }
    for (const v of Object.values(VAR)) {
      if (!v.ims) continue;
      const list = v.list.slice(0, v.cap);
      for (const im of v.ims) {
        list.forEach((it, i) => im.setMatrixAt(i, M.compose(P.set(it.x, it.y, it.z), q.setFromAxisAngle(up, it.ry), S.setScalar(it.s / v.refV))));
        im.count = list.length; im.instanceMatrix.needsUpdate = true;
      }
    }
  }
  return { update };
}

export function createWorld(scene, renderer, { quality = 'mid' } = {}) {
  const Q = QUALITY[quality] || QUALITY.mid;
  const group = new THREE.Group(); scene.add(group);

  // --- vòm trời 24h liền mạch (Preetham + hoàng hôn + đêm ngân hà) + môi trường PMREM
  const sky = createCelestialDome(); scene.add(sky);
  const su = sky.material.uniforms;
  su.turbidity.value = 6; su.rayleigh.value = 1.6; su.mieCoefficient.value = 0.005; su.mieDirectionalG.value = 0.82;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(); const envSky = new Sky(); envSky.scale.setScalar(1000); envScene.add(envSky);
  let envRT = null; const lastEnvSun = new THREE.Vector3(9, 9, 9), envSun = new THREE.Vector3();
  function setSun(dir) {
    su.sunPosition.value.copy(dir);
    // giữ góc mặt trời ≥ 0,08 cho envSky Preetham để PMREM lúc hoàng hôn/đêm không bị ngả vàng rêu dưới chân trời
    envSun.set(dir.x, Math.max(0.08, dir.y), dir.z).normalize();
    if (!QH_ON && envSun.distanceTo(lastEnvSun) > 0.08) { // Quang Học tự nướng môi trường từ LUT khí quyển
      const eu = envSky.material.uniforms;
      eu.sunPosition.value.copy(envSun);
      eu.turbidity.value = Math.min(su.turbidity.value, 5.2);
      eu.rayleigh.value = su.rayleigh.value;
      eu.mieCoefficient.value = su.mieCoefficient.value;
      eu.mieDirectionalG.value = su.mieDirectionalG.value;
      envRT?.dispose(); envRT = pmrem.fromScene(envScene, 0.02); scene.environment = envRT.texture; lastEnvSun.copy(envSun);
    }
  }

  // --- địa hình
  // kết cấu mặt đất: bản tạm 4×4 (cùng kiểu → không biên dịch lại shader), Worker sinh bản thật
  const TU = {
    uAlb: { value: placeholderArray(4, [[78, 98, 46], [118, 96, 70], [130, 124, 114], [176, 166, 148]], true) },
    uNrm: { value: placeholderArray(4, [[128, 128, 255]], false) },
  };
  const groundP = gen('ground', quality === 'low' ? 256 : 512).then((d) => {
    const old = [TU.uAlb.value, TU.uNrm.value];
    TU.uAlb.value = layersTexture(d.alb, d.S, d.n, true); TU.uNrm.value = layersTexture(d.nrm, d.S, d.n, false);
    old.forEach((t) => t.dispose());
  });
  const RF = roadField(ROAD_RES);
  const roadTex = new THREE.DataTexture(RF.data, RF.res, RF.res, THREE.RedFormat, THREE.UnsignedByteType);
  roadTex.magFilter = THREE.LinearFilter; roadTex.minFilter = THREE.LinearFilter; roadTex.needsUpdate = true;
  const roadAt = makeRoadSampler(RF);
  const GRASS_R = quality === 'high' ? 34 : quality === 'mid' ? 30 : 8; // bán kính vòng cỏ (low: 8 → «cỏ xa» phủ gần hết, đền bù cỏ thật tắt)
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  terrainMat.defines = { ...terrainMat.defines, QH_OWN: '', QH_SSR: '' }; // Quang Học: đất tự có kết cấu; đá ướt thì soi bóng
  terrainMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, TU, { uRoad: { value: roadTex }, uWorld: { value: T.WORLD }, uGrassR: { value: GRASS_R } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSplat;\nvarying vec4 vSplat;\nvarying vec3 vWP;\nvarying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = aSplat;\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;\nvWN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform highp sampler2DArray uAlb; uniform highp sampler2DArray uNrm; uniform sampler2D uRoad; uniform float uWorld; uniform float uGrassR;
varying vec4 vSplat; varying vec3 vWP; varying vec3 vWN;
vec3 gTN = vec3(0.0, 0.0, 1.0);
float gRough = 1.0; float gDaLo = 0.0; // gDaLo: phần đá lộ thật của điểm này (quanghoc/surface.js đọc)
${QH_ON ? DUONG : ''}`)
      .replace('#include <map_fragment>', `
{
  vec2 wp = vWP.xz;
  vec2 uA = wp / 3.2;
  vec2 uB = vec2(wp.x * 0.7071 - wp.y * 0.7071, wp.x * 0.7071 + wp.y * 0.7071) / 13.0;
  vec2 dAx = dFdx(uA), dAy = dFdy(uA), dBx = dFdx(uB), dBy = dFdy(uB);
  float camDist = length(vWP - cameraPosition);
  float far = smoothstep(55.0, 150.0, camDist);
  vec2 uM = wp / 61.0, uM2 = wp / 19.0;
  float macro = textureGrad(uAlb, vec3(uM, 1.0), dFdx(uM), dFdy(uM)).a;
  float macro2 = textureGrad(uAlb, vec3(uM2, 1.0), dFdx(uM2), dFdy(uM2)).a;
  // Nội / Ngoại thành bát giác (CITY_OCT = 2125 m): trong thành là đường lát đá chính quy, ngoài thành giữ đường quê hữu cơ
  float oct = max(max(abs(wp.x), abs(wp.y)), (abs(wp.x) + abs(wp.y)) * 0.70710678);
  float inCity = 1.0 - smoothstep(2116.0, 2130.0, oct);
  float rawS = ${FIELD_OUT.toFixed(1)} - texture(uRoad, (wp + 0.5 * uWorld) / uWorld).r * ${FIELD_RANGE.toFixed(1)};
  float dIn = -rawS; // > 0 trong lòng đường, ∈ [-2, 0] vỉa hè ven đường trong thành
  float sEff = rawS + (macro - 0.5) * 1.8 * (1.0 - inCity);
  float wBank = 1.0 - smoothstep(${(T.WATER + 1.2).toFixed(2)}, ${(T.WATER + 3.8).toFixed(2)}, vWP.y + (macro - 0.5) * 1.2 * (1.0 - inCity * 0.8));
  float wRoad = smoothstep(mix(0.35, 0.08, inCity), mix(-0.35, -0.08, inCity), sEff) * (1.0 - wBank);
  float wVerge = smoothstep(2.4, 0.1, sEff) * (1.0 - wRoad) * (1.0 - inCity);
  float wWalk = smoothstep(2.05, 1.45, rawS) * (1.0 - wRoad) * inCity * (1.0 - wBank);
  float w[4];
  w[0] = vSplat.x * (1.0 - wRoad) * (1.0 - wVerge * 0.8) * (1.0 - wWalk) * (1.0 - wBank);
  w[1] = (vSplat.y + wVerge * 1.3 + wBank * 1.6) * (1.0 - wRoad * 0.95) * (1.0 - wWalk * 0.9);
  w[2] = vSplat.z * (1.0 - wBank * 0.7) * (1.0 - wWalk);
#ifdef QH
  w[1] *= 1.0 - 0.62 * inCity * (1.0 - wBank); // Quang Học: sân cỏ trong thành chỉ sờn nhẹ, không loang bùn
#endif
  w[3] = (wRoad + wWalk * 0.95) * 2.4;
#ifdef QH
  { // Quang Học: sườn tới ~42° phủ cỏ như đồi thật; đá chỉ lộ ở chỗ dốc hơn, nơi đã có khối đá dựng hình (quanghoc/dada.js)
    float bot = max(vSplat.z - (1.0 - smoothstep(0.58, 0.76, abs(normalize(vWN).y) + (macro - 0.5) * 0.12)), 0.0) * (1.0 - wBank * 0.7) * (1.0 - wWalk) * (1.0 - wRoad);
    w[2] -= bot; w[0] += bot * 0.74; w[1] += bot * 0.26;
  }
#endif
  // DỐC ĐỨNG & VÁCH ĐÁ HỮU CƠ: pha pháp tuyến đỉnh mượt (65%) với pháp tuyến hình học từng tam giác (35%) + nhiễu địa hình
  // macro/macro2 để xoá răng cưa tam giác 3,5 m trên sườn núi, đồng thời giữ 100% đá triplanar cho vách dựng đứng & viền chống nứt
  // (abs(gGN.y) < 0,52 → wShear = 1,0). Không tốn thêm texture lookup; mọi hằng số GLSL đều là số thực. [flora C v2]
  vec3 gGN = normalize(cross(dFdx(vWP), dFdy(vWP)));
  float gNy = mix(abs(normalize(vWN).y), abs(gGN.y), 0.35) + (macro - 0.5) * 0.14 + (macro2 - 0.5) * 0.08;
#ifdef QH
  gNy += 0.09;
#endif
  float wSlope = max(1.0 - smoothstep(0.58, 0.84, gNy), 1.0 - smoothstep(0.32, 0.52, abs(gGN.y))) * (1.0 - wRoad) * (1.0 - wWalk);
  w[2] += wSlope * (w[0] * 1.2 + w[1] * 0.6); w[0] *= 1.0 - wSlope; w[1] *= 1.0 - wSlope * 0.7;
  vec4 c[4]; vec3 n[4]; float hmax = -9.0;
  vec2 uStone = wp / 2.4, uWalk = wp / 1.5, uImp = wp / 3.2;
  vec2 dSx = dFdx(uStone), dSy = dFdy(uStone);
  vec2 dWx = dFdx(uWalk), dWy = dFdy(uWalk);
  vec2 dIx = dFdx(uImp), dIy = dFdy(uImp);
  vec4 cImp = vec4(0.0); vec3 nImp = vec3(0.0, 0.0, 1.0);
#ifdef QH
  vec2 dPx = dFdx(wp), dPy = dFdy(wp);
#endif
  for (int i = 0; i < 4; i++) {
    c[i] = vec4(0.0); n[i] = vec3(0.0, 0.0, 1.0);
    if (w[i] > 0.003 && i == 2) {
      vec3 rockN = mix(abs(normalize(vWN)), abs(gGN), 1.0 - smoothstep(0.25, 0.52, abs(gGN.y)));
      vec3 bw = pow(rockN, vec3(4.0)); bw /= max(bw.x + bw.y + bw.z, 1e-4);
      vec2 pzy = vWP.zy / 4.5, pxy = vWP.xy / 4.5, pxz = wp / 4.5;
      vec2 qzy = vec2(vWP.z * 0.8 + vWP.y * 0.6, vWP.y * 0.8 - vWP.z * 0.6) / 17.0, qxy = vec2(vWP.x * 0.8 + vWP.y * 0.6, vWP.y * 0.8 - vWP.x * 0.6) / 17.0, qxz = uB * 0.76;
      vec4 tx = mix(textureGrad(uAlb, vec3(pzy, 2.0), dFdx(pzy), dFdy(pzy)), textureGrad(uAlb, vec3(qzy, 2.0), dFdx(qzy), dFdy(qzy)), 0.4);
      vec4 ty = mix(textureGrad(uAlb, vec3(pxz, 2.0), dFdx(pxz), dFdy(pxz)), textureGrad(uAlb, vec3(qxz, 2.0), dFdx(qxz), dFdy(qxz)), 0.45);
      vec4 tz = mix(textureGrad(uAlb, vec3(pxy, 2.0), dFdx(pxy), dFdy(pxy)), textureGrad(uAlb, vec3(qxy, 2.0), dFdx(qxy), dFdy(qxy)), 0.4);
      c[i] = tx * bw.x + ty * bw.y + tz * bw.z;
      n[i] = vec3(0.0, 0.0, 1.0);
      hmax = max(hmax, c[i].a + w[i]);
    } else if (w[i] > 0.003 && i == 3 && inCity > 0.01) {
#ifdef QH
      vec4 sCity = duong(wp, dPx, dPy, dIn, wWalk > wRoad, camDist); vec3 nCity = normalize(vec3(-gDoc, 1.0)); // Quang Học: đá tính theo mét (quanghoc/lat.js)
#else
      vec4 sCity = wWalk > wRoad
        ? textureGrad(uAlb, vec3(uWalk, 3.0), dWx, dWy)
        : textureGrad(uAlb, vec3(uStone, 3.0), dSx, dSy);
      vec3 nCity = (wWalk > wRoad
        ? textureGrad(uNrm, vec3(uWalk, 3.0), dWx, dWy)
        : textureGrad(uNrm, vec3(uStone, 3.0), dSx, dSy)).xyz * 2.0 - 1.0;
      if (dIn > 6.8) {
        cImp = textureGrad(uAlb, vec3(uImp, 3.0), dIx, dIy);
        nImp = textureGrad(uNrm, vec3(uImp, 3.0), dIx, dIy).xyz * 2.0 - 1.0;
      }
#endif
      if (inCity < 0.99) {
        vec4 a = textureGrad(uAlb, vec3(uA, 3.0), dAx, dAy), b = textureGrad(uAlb, vec3(uB, 3.0), dBx, dBy);
        vec4 sOut = vec4(mix(mix(a.rgb, b.rgb, 0.35), b.rgb, far), mix(max(a.a, b.a * 0.9), b.a, far));
        vec3 nOut = textureGrad(uNrm, vec3(uA, 3.0), dAx, dAy).xyz * 2.0 - 1.0;
        c[i] = mix(sOut, sCity, inCity);
        n[i] = mix(nOut, nCity, inCity);
      } else {
        c[i] = sCity;
        n[i] = nCity;
      }
      hmax = max(hmax, c[i].a + w[i]);
    } else if (w[i] > 0.003) {
      vec4 a = textureGrad(uAlb, vec3(uA, float(i)), dAx, dAy), b = textureGrad(uAlb, vec3(uB, float(i)), dBx, dBy);
      c[i] = vec4(mix(mix(a.rgb, b.rgb, 0.35), b.rgb, far), mix(max(a.a, b.a * 0.9), b.a, far));
      n[i] = textureGrad(uNrm, vec3(uA, float(i)), dAx, dAy).xyz * 2.0 - 1.0;
      hmax = max(hmax, c[i].a + w[i]);
    }
  }
  vec3 alb = vec3(0.0), tn = vec3(0.0); float bs = 0.0;
  for (int i = 0; i < 4; i++) {
    float b = w[i] > 0.003 ? max(c[i].a + w[i] - (hmax - 0.28), 0.0) : 0.0;
    alb += c[i].rgb * b; tn += n[i] * b; bs += b;
  }
  alb /= max(bs, 1e-4); tn = normalize(tn / max(bs, 1e-4));
#ifdef QH
  gDaLo = smoothstep(0.15, 0.75, w[2] > 0.003 ? max(c[2].a + w[2] - (hmax - 0.28), 0.0) / max(bs, 1e-4) : 0.0);
  tn = normalize(tn - vec3(duongMin(dPx, dPy) * inCity * max(wRoad, wWalk), 0.0));
  alb = mix(alb, vec3(0.185, 0.165, 0.092), 0.45 * inCity * (1.0 - wRoad) * (1.0 - wWalk) * (w[1] > 0.003 ? clamp(max(c[1].a + w[1] - (hmax - 0.28), 0.0) / max(bs, 1e-4), 0.0, 1.0) : 0.0)); // đất lộ ra là cỏ úa, không phải bùn đen
#endif
  gRough = 1.0;
  // Phân cấp mặt phố trong thành (0 draw call thêm): vỉa hè gạch đá -> bó vỉa granit -> rãnh thoát nước ẩm -> lòng đường phiến đá -> dải ngự đạo trung tâm đại lộ/vành
  float cityRoad = inCity * wRoad;
  float cityWalk = inCity * wWalk;
  float stoneH = c[3].a;
  if (cityWalk > 0.005) {
    float stepAO = 1.0 - 0.22 * smoothstep(-0.18, -0.02, dIn) * (1.0 - smoothstep(-0.02, 0.04, dIn));
#ifdef QH
    alb *= mix(1.0, stepAO, cityWalk); gRough = mix(gRough, gNhD, cityWalk);
#else
    vec3 walkTint = alb * vec3(1.14, 1.08, 0.98) * (0.94 + 0.12 * macro2) * stepAO;
    alb = mix(alb, walkTint, cityWalk);
    gRough = mix(gRough, mix(0.96, 0.78, stoneH), cityWalk);
#endif
  }
  if (cityRoad > 0.005) {
    // biến thiên phong hoá nhẹ trên lòng đường dài (tránh cảm giác lặp tile khi nhìn xa)
    float weath = 0.92 + 0.14 * (macro * 0.6 + macro2 * 0.4);
    float wheelWear = smoothstep(2.0, 3.2, dIn) * (1.0 - smoothstep(4.6, 5.8, dIn));
    vec3 roadCol = alb * weath * (1.0 + 0.05 * wheelWear);
    float roadRough = mix(0.98, 0.66 - 0.06 * wheelWear, stoneH);
#ifdef QH
    roadCol = alb; roadRough = gNhD;
#endif
    // 1) Bó vỉa granit sáng đục cạnh (d ∈ [0.0, 0.55 m]) có khe mạch ngang từng khối 1,35 m
    float bCurb = smoothstep(-0.04, 0.05, dIn) * (1.0 - smoothstep(0.49, 0.57, dIn));
    if (bCurb > 0.005) {
      float cJoint = smoothstep(0.012, 0.045, min(abs(fract(wp.x / 1.35) - 0.5), abs(fract(wp.y / 1.35) - 0.5)));
      float cBevel = smoothstep(0.0, 0.09, dIn) * (1.0 - smoothstep(0.46, 0.56, dIn));
      vec3 curbCol = vec3(0.615, 0.552, 0.452) * (0.88 + 0.18 * stoneH) * mix(0.54, 1.0, cJoint) * (0.86 + 0.16 * cBevel);
#ifdef QH
      curbCol *= vec3(0.70, 0.755, 0.86); // đá xanh cùng họ với lòng đường, không phải khối vàng kem
#endif
      roadCol = mix(roadCol, curbCol, bCurb);
      roadRough = mix(roadRough, 0.64, bCurb);
    }
    // 2) Rãnh thoát nước lõm ven bó vỉa (d ∈ [0.55, 0.85 m]): bóng AO tối + bề mặt ẩm mượt
    float bGutter = smoothstep(0.50, 0.57, dIn) * (1.0 - smoothstep(0.80, 0.90, dIn));
    if (bGutter > 0.005) {
      float trough = 1.0 - smoothstep(0.56, 0.84, dIn) * 0.35;
      roadCol = mix(roadCol, roadCol * vec3(0.50, 0.52, 0.56) * trough, bGutter);
      roadRough = mix(roadRough, 0.40, bGutter);
    }
    // 3) Dải đá ngự đạo trung tâm đại lộ 32 m & vành 24 m (d > 6.5 m) — viền đôi đá sáng #d8cdb8 + phiến đại bản
    float bTrim = smoothstep(6.44, 6.55, dIn) * (1.0 - smoothstep(7.08, 7.20, dIn));
    float bTrimGroove = (smoothstep(6.36, 6.45, dIn) * (1.0 - smoothstep(6.45, 6.54, dIn))
      + smoothstep(7.10, 7.19, dIn) * (1.0 - smoothstep(7.19, 7.28, dIn)));
    float bRunner = smoothstep(7.15, 7.28, dIn);
    if (bTrim > 0.005) {
      float tJoint = smoothstep(0.01, 0.04, min(abs(fract(wp.x / 1.5) - 0.5), abs(fract(wp.y / 1.5) - 0.5)));
      vec3 trimCol = vec3(0.685, 0.612, 0.488) * (0.90 + 0.14 * stoneH) * mix(0.62, 1.0, tJoint);
#ifdef QH
      trimCol *= vec3(0.74, 0.79, 0.90);
#endif
      roadCol = mix(roadCol, trimCol, bTrim);
      roadRough = mix(roadRough, 0.60, bTrim);
    }
#ifdef QH
    roadCol = mix(roadCol, roadCol * vec3(1.22, 1.20, 1.16), smoothstep(14.7, 14.95, dIn) * (1.0 - smoothstep(15.35, 15.6, dIn))); // sống giữa đại lộ 32 m
#else
    if (bRunner > 0.005) {
      float impH = cImp.a;
      vec3 impCol = cImp.rgb * vec3(1.12, 1.11, 1.09) * (0.94 + 0.11 * (macro * 0.5 + macro2 * 0.5));
      // đường viền sống giữa trên đại lộ 32 m (d > 14.8 m)
      float bSpine = smoothstep(14.7, 14.95, dIn) * (1.0 - smoothstep(15.35, 15.6, dIn));
      impCol = mix(impCol, vec3(0.70, 0.63, 0.50) * (0.92 + 0.12 * impH), bSpine * 0.65);
      roadCol = mix(roadCol, impCol, bRunner);
      tn = normalize(mix(tn, nImp, bRunner * cityRoad));
      roadRough = mix(roadRough, mix(0.94, 0.60, impH), bRunner);
    }
#endif
    roadCol *= 1.0 - 0.34 * bTrimGroove;
    alb = mix(alb, roadCol, cityRoad);
    gRough = mix(gRough, roadRough, cityRoad);
  }
  // «cỏ xa» (§2.2): chỉ phủ trên nền CỎ thật (w[0]), tuyệt đối không đè lên đường đá / vỉa hè / nền thành không cỏ
  float gDry = clamp((vWP.y - 110.0) / 150.0, 0.0, 1.0);
  float cityNoGrass = inCity * smoothstep(155.0, 175.0, oct);
  float gFar = smoothstep(uGrassR * 0.9, uGrassR * 1.6, camDist) * smoothstep(0.35, 0.65, w[0]) * (1.0 - max(wRoad, max(wWalk, wVerge))) * (1.0 - cityNoGrass);
#ifdef QH
  alb = mix(alb, mix(vec3(0.085, 0.135, 0.040), vec3(0.106, 0.122, 0.060), gDry) * (0.80 + 0.40 * macro2), gFar);
#else
  alb = mix(alb, mix(vec3(0.085, 0.135, 0.040), vec3(0.200, 0.235, 0.080), gDry) * (0.80 + 0.40 * macro2), gFar);
#endif
  float snow = vSplat.w;
#ifdef QH
  snow *= smoothstep(430.0, 620.0, vWP.y); // đường tuyết của dãy núi xa ở 780 m trở lên: đồi 300–400 m sát thành mà đội tuyết rồi nhân màu cỏ khô thì thành viền kem
#endif
  alb = mix(alb, vec3(0.92, 0.94, 0.97) * (0.86 + 0.14 * c[2].a), snow);
  tn.xy *= mix(1.0, 0.35, snow) * (1.0 - far * 0.55);
  gTN = normalize(tn);
  // khử lớp nhuộm xanh cỏ (TINT.lush) của màu đỉnh trên mặt đường lát đá trong thành để đá giữ đúng sắc granit ấm
  float cityPave = clamp(cityRoad + cityWalk, 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96 + 0.05 * macro), cityPave);
#if defined(QH) && defined(USE_COLOR)
  diffuseColor.rgb /= mix(vec3(1.0), max(vColor.rgb, vec3(0.25)), cityPave); // màu đỉnh nhân vào SAU đoạn này (color_fragment) → chia trước, không thì đá vẫn ngả xanh cỏ
#endif
  diffuseColor.rgb *= alb;
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor *= gRough;`)
      .replace('#include <normal_fragment_maps>', `
{
  vec3 Tv = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
  vec3 Bv = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
  Tv = normalize(Tv - normal * dot(normal, Tv));
  Bv = normalize(Bv - normal * dot(normal, Bv) - Tv * dot(Tv, Bv));
  normal = normalize(Tv * gTN.x + Bv * gTN.y + normal * gTN.z);
}`);
  };
  terrainMat.customProgramCacheKey = () => 'terrain-splat-v7'; // v7: khử ánh vàng rêu trên dải ngự đạo & chặn đất tràn mép đường thành
  // Quang Học: shader mặt đất nặng nhất game (4 giây biên dịch). Ô địa hình đầu tiên về muộn 7 giây nên nó từng xong sau cùng, cả màn nạp đứng chờ.
  // Một tam giác ẩn mang vật liệu này có mặt từ đầu → render3d gửi biên dịch ngay lượt đầu, song song với đầu người.
  if (QH_ON) { const g = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['normal', 3], ['color', 3], ['aSplat', 4]]) g.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(k * 3), k)); const m = new THREE.Mesh(g, terrainMat); m.name = 'dat-mam'; m.receiveShadow = true; m.visible = false; m.userData.noCollide = true; group.add(m); }

  // Cỏ thật: mật độ suy từ cùng trọng số lớp như shader (cỏ chỉ mọc nơi lớp cỏ thắng thế)
  const GB = new Float32Array(7);
  const grassSample = (x, z) => {
    let h = T.heightAt(x, z);
    if (inCourt(x, z) || h < T.WATER + 0.6 || Math.hypot(x, z) > T.EDGE) return [h, 0, 0];
    { const oo = T.cityOctDist(x, z); if (oo < -6 && oo > -(T.CITY_OCT - 166)) return [h, 0, 0]; } // phố Ngoại Thành lát đá / đất nện: không cỏ
    const e = 1.2, sl = Math.hypot(T.heightAt(x + e, z) - T.heightAt(x - e, z), T.heightAt(x, z + e) - T.heightAt(x, z - e)) / (2 * e);
    groundAt(x, z, h, QH_ON ? Math.max(0, sl - 0.17) : sl, GB); // Quang Học: cỏ leo tới sườn ~42°, khớp với shader
    let d = Math.max(0, Math.min(1, GB[0] * 1.15 - GB[1] * 0.9 - GB[2] * 1.6 - GB[3] * 3));
    if (d > 0) d *= sst(0.6, 2.8, roadAt(x, z));
    if (d > 0 && (platformTop(x, z) != null || blockedByBuilding(x, z))) d = 0;
    const dry = Math.max(0, Math.min(1, (h - 110) / 150 + T.fbm(x / 70 + 3, z / 70 - 5, 3) * 0.35 + T.fbm(x / 9, z / 9, 2) * 0.25));
    return [h, d, dry];
  };
  const grass = createFlora(scene, { quality, sample: grassSample, version: solidCount }); // hệ cỏ Blender: lá thật vòng gần + thẻ cỏ xa + hoa (flora/flora.js)
  const chunks = new Map(); // key → { mesh, seg }
  const queue = [];
  const keyOf = (cx, cz) => cx * 100 + cz;
  function wantSeg(cx, cz, pcx, pcz) {
    const d = Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz));
    return d <= Q.near ? Q.segNear : d <= Q.mid ? Q.segMid : Q.segFar;
  }
  let pcx = -1, pcz = -1;
  function updateChunks(px, pz) {
    const cx = Math.floor((px + T.HALF) / CHUNK), cz = Math.floor((pz + T.HALF) / CHUNK);
    if (cx === pcx && cz === pcz && !queue.length) return;
    if (cx !== pcx || cz !== pcz) {
      pcx = cx; pcz = cz; queue.length = 0;
      const all = [];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const seg = wantSeg(i, j, cx, cz);
        const have = chunks.get(keyOf(i, j));
        if (!have || have.seg !== seg) all.push({ i, j, seg, d: Math.max(Math.abs(i - cx), Math.abs(j - cz)) });
      }
      all.sort((a, b) => a.d - b.d);
      queue.push(...all);
    }
  }
  // dựng chunk trong Worker (tối đa 3 việc song song); kết quả về thì thay hình học — luồng chính
  // chỉ gói mảng số (< 1 ms), không còn khung giật 15–30 ms mỗi lần qua ranh chunk
  const MORPH = new Map(); // geometry → { from, to, t }
  const MSTAT = { n: 0, skipped: 0, maxJump: 0, sumJump: 0, maxMs: 0, ms: 0, frames: 0 }; // đo (debug / kiểm)
  function startMorph(geo, oldGeo, oldSeg, seg, cx, cz) {
    const op = oldGeo.attributes.position.array, ovs = oldSeg + 1, ostep = CHUNK / oldSeg;
    const x0 = -T.HALF + cx * CHUNK, z0 = -T.HALF + cz * CHUNK;
    const oh = (i, j) => op[(Math.min(oldSeg, j) * ovs + Math.min(oldSeg, i)) * 3 + 1];
    const sample = (x, z) => { // nội suy theo đúng tam giác lưới cũ (a c b / b c d)
      const fx = Math.max(0, Math.min(oldSeg, (x - x0) / ostep)), fz = Math.max(0, Math.min(oldSeg, (z - z0) / ostep));
      const i = Math.min(oldSeg - 1, Math.floor(fx)), j = Math.min(oldSeg - 1, Math.floor(fz)), u = fx - i, v = fz - j;
      const a = oh(i, j), b = oh(i + 1, j), c = oh(i, j + 1), dd = oh(i + 1, j + 1);
      return u + v <= 1 ? a + (b - a) * u + (c - a) * v : dd + (c - dd) * (1 - u) + (b - dd) * (1 - v);
    };
    const p = geo.attributes.position, arr = p.array, n = p.count, vs = seg + 1, grid = vs * vs;
    const to = new Float32Array(n), from = new Float32Array(n);
    let maxD = 0;
    for (let k = 0; k < n; k++) {
      to[k] = arr[k * 3 + 1];
      from[k] = sample(arr[k * 3], arr[k * 3 + 2]) - (k >= grid ? 10 : 0); // viền thả (skirt) giữ −10 m
      maxD = Math.max(maxD, Math.abs(to[k] - from[k]));
    }
    if (maxD < 0.05) { MSTAT.skipped++; return; }
    MSTAT.n++; MSTAT.maxJump = Math.max(MSTAT.maxJump, maxD); MSTAT.sumJump += maxD;
    for (let k = 0; k < n; k++) arr[k * 3 + 1] = from[k];
    p.needsUpdate = true;
    MORPH.set(geo, { from, to, t: 0 });
  }
  function tickMorph(dt) {
    if (!MORPH.size) return;
    const t0 = performance.now();
    for (const [geo, m] of MORPH) {
      m.t = Math.min(1, m.t + dt / 0.6);
      const k = m.t * m.t * (3 - 2 * m.t), arr = geo.attributes.position.array;
      for (let i = 0; i < m.to.length; i++) arr[i * 3 + 1] = m.from[i] + (m.to[i] - m.from[i]) * k;
      geo.attributes.position.needsUpdate = true;
      if (m.t >= 1) { MORPH.delete(geo); geo.computeBoundingSphere(); }
    }
    const ms = performance.now() - t0; MSTAT.ms += ms; MSTAT.frames++; MSTAT.maxMs = Math.max(MSTAT.maxMs, ms);
  }
  // GỘP Ô XA: mỗi cụm 4 × 4 chunk đều ở mức xa (và hết geomorph ≥ 1,5 s) → một lưới, một lệnh vẽ (đo phố 2026-11-12:
  // ~1.000 chunk xa 72 tam giác mà mỗi chunk một lệnh vẽ = ~350 lệnh / khung). Chunk nào đổi mức → bỏ gộp cả cụm.
  // Chunk gốc vẫn giữ (ẩn) cho raycast / terrainMeshes.
  const SUP = 4, supers = new Map();
  const supOf = (i, j) => { const k = Math.floor(i / SUP) * 1000 + Math.floor(j / SUP); let s = supers.get(k); if (!s) supers.set(k, (s = { i0: Math.floor(i / SUP) * SUP, j0: Math.floor(j / SUP) * SUP, mesh: null, at: 0 })); return s; };
  const supChunks = (s) => { const l = []; for (let j = s.j0; j < s.j0 + SUP && j < N; j++) for (let i = s.i0; i < s.i0 + SUP && i < N; i++) l.push(chunks.get(keyOf(i, j))); return l; };
  function unmerge(s) { if (!s.mesh) return; group.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh = null; for (const c of supChunks(s)) if (c) c.mesh.visible = true; }
  let supAt = 0;
  function mergeSupers() {
    const now = performance.now(); if (now - supAt < 500) return; supAt = now;
    for (const s of supers.values()) {
      if (s.mesh || now - s.at < 1500) continue;
      const l = supChunks(s);
      if (l.some((c) => !c || c.seg !== Q.segFar || MORPH.has(c.mesh.geometry))) continue;
      const geo = mergeGeometries(l.map((c) => c.mesh.geometry)); if (!geo) continue;
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, terrainMat); m.receiveShadow = true; m.castShadow = false; m.name = 'terrain-far';
      group.add(m); s.mesh = m; for (const c of l) c.mesh.visible = false;
    }
  }
  let inFlight = 0;
  function place(d) {
    const geo = geomFrom(d), k = keyOf(d.cx, d.cz), old = chunks.get(k);
    { const s = supOf(d.cx, d.cz); s.at = performance.now(); unmerge(s); }
    const cast = d.seg >= Q.segMid && d.relief > 3;
    if (old) {
      // geomorph theo thời gian: đỉnh lưới mới bắt đầu ở độ cao của lưới cũ (nội suy) rồi trượt về độ cao thật trong ~0,6 s
      // — đồi núi không «nhảy» khi ô địa hình đổi độ chi tiết
      startMorph(geo, old.mesh.geometry, old.seg, d.seg, d.cx, d.cz);
      old.mesh.geometry.dispose(); old.mesh.geometry = geo; old.seg = d.seg; old.mesh.castShadow = cast;
    }
    else {
      const m = new THREE.Mesh(geo, terrainMat); m.receiveShadow = true; m.castShadow = cast; m.userData.terrain = true;
      group.add(m); chunks.set(k, { mesh: m, seg: d.seg });
    }
  }
  function buildSome(toi = 99) { // toi: chỉ dựng tới vành thứ mấy (màn nạp)
    while (queue.length && inFlight < 3 && queue[0].d <= toi) {
      const { i, j, seg } = queue.shift();
      inFlight++;
      gen('chunk', i, j, seg).then((d) => { inFlight--; place(d); }); // Worker trả theo thứ tự gửi → bản mới luôn tới sau
    }
  }
  // khởi tạo: toàn bộ ở mức xa (dựng trong Worker), rồi nâng dần quanh người chơi
  const farP = Promise.all(Array.from({ length: N * N }, (_, n) => gen('chunk', n % N, Math.floor(n / N), Q.segFar).then((d) => { if (!chunks.has(keyOf(d.cx, d.cz))) place(d); })));

  // --- nước (hồ, sông): màu theo độ sâu (nông trong, sâu thẫm), bọt mảnh ven bờ, gợn hai lớp
  // trôi khác hướng (không lộ ô lặp), phản chiếu trời qua môi trường PMREM.
  // Độ sâu đọc từ bản đồ độ cao thô của cả thế giới, nướng cuốn chiếu sau khi vào game.
  const halfTex = (data, n) => { const t = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const WU = {
    uDepth: { value: halfTex(new Uint16Array(4).fill(THREE.DataUtils.toHalfFloat(-50)), 2) }, // tạm: «sâu» khắp nơi
    uWN: { value: waterNormalTexture({ nrm: new Uint8Array(16 * 4).fill(128).map((v, i) => (i % 4 === 2 || i % 4 === 3 ? 255 : v)), S: 4 }) },
    uFlow: { value: (() => { const t = new THREE.DataTexture(new Uint8Array([128, 128]), 1, 1, THREE.RGFormat); t.needsUpdate = true; return t; })() },
    uWorld: { value: T.WORLD }, uPatchC: { value: new THREE.Vector2(1e6, 1e6) }, uPatchR: { value: PATCH / 2 },
  };
  const depthP = gen('depth', 768).then((d) => { WU.uDepth.value.dispose(); WU.uDepth.value = halfTex(d.data, d.DEP); });
  const waterP = gen('water', 256).then((d) => { WU.uWN.value.dispose(); WU.uWN.value = waterNormalTexture(d); });
  // bản đồ dòng chảy (water.js › waterAt, RG 8 bit: 128 + v × 60) — pháp tuyến trôi theo dòng, sông nhìn thấy đang chảy
  const flowP = gen('flow', 256).then((d) => { const t = new THREE.DataTexture(d.data, d.N, d.N, THREE.RGFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; WU.uFlow.value.dispose(); WU.uFlow.value = t; });
  // vật liệu nước thế giới; patch = lưới bám camera có sóng dời đỉnh (cùng công thức water.js › waveHeight × worldAmp)
  const makeWaterMat = (patch) => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.12, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0.75 });
    m.defines = { ...m.defines, QH_WATER: '', QH_SSR: '' };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, WU, SHARED_UNIFORMS);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
varying vec3 vWWP;
${patch ? `${waveGLSL()}
uniform sampler2D uDepth; uniform float uWorld; uniform vec2 uPatchC; uniform float uPatchR;
float wAmp(vec2 p) { float d = max(0.0, -texture2D(uDepth, (p + 0.5 * uWorld) / uWorld).r); return (0.15 + 0.25 * smoothstep(1.0, 10.0, d)) * smoothstep(0.0, 1.5, d); }` : ''}`)
        .replace('#include <beginnormal_vertex>', patch ? `#include <beginnormal_vertex>
{ vec2 wp0 = (modelMatrix * vec4(position, 1.0)).xz; vec2 e = abs(wp0 - uPatchC);
  float fade = 1.0 - smoothstep(uPatchR * 0.72, uPatchR, max(e.x, e.y)), A = wAmp(wp0) * fade;
  vec2 gr = wvG(wp0) * A + ripG(wp0) * fade; objectNormal = normalize(vec3(-gr.x, 1.0, -gr.y)); }` : '#include <beginnormal_vertex>')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
${patch ? `{ vec2 wp0 = (modelMatrix * vec4(position, 1.0)).xz; vec2 e = abs(wp0 - uPatchC);
  float fade = 1.0 - smoothstep(uPatchR * 0.72, uPatchR, max(e.x, e.y));
  transformed.y += wvH(wp0) * wAmp(wp0) * fade + ripH(wp0) * fade; }` : ''}
vWWP = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
uniform sampler2D uDepth; uniform sampler2D uWN; uniform sampler2D uFlow; uniform float uWorld; uniform float uT; uniform vec2 uPatchC; uniform float uPatchR;
varying vec3 vWWP;
vec3 gWN = vec3(0.0, 0.0, 1.0);`)
        .replace('#include <map_fragment>', `
{
  vec2 wp = vWWP.xz;
  ${patch ? '' : 'vec2 pe = abs(wp - uPatchC); if (max(pe.x, pe.y) < uPatchR - 0.5) discard; // phần trong ô sóng do lưới bám camera vẽ'}
  vec2 wuv = (wp + 0.5 * uWorld) / uWorld;
  float d = max(0.0, -texture2D(uDepth, wuv).r);
  // flowmap hai pha: pháp tuyến trôi theo dòng chảy, đổi pha mỗi 4 giây (không lộ chỗ giãn)
  vec2 fl = (texture2D(uFlow, wuv).rg * 255.0 - 128.0) / 60.0;
  float ph0 = fract(uT * 0.25), ph1 = fract(uT * 0.25 + 0.5), wb = abs(0.5 - ph0) * 2.0;
  vec2 base1 = wp / 9.0 + vec2(uT * 0.021, uT * 0.013), base2 = vec2(wp.x * 0.8 - wp.y * 0.6, wp.x * 0.6 + wp.y * 0.8) / 23.0 - vec2(uT * 0.009, -uT * 0.016);
  vec2 o0 = fl * ph0 * 4.0 / 9.0, o1 = fl * ph1 * 4.0 / 9.0;
  vec3 n1 = mix(texture2D(uWN, base1 - o0).xyz, texture2D(uWN, base1 - o1).xyz, wb) * 2.0 - 1.0;
  vec3 n2 = mix(texture2D(uWN, base2 - o0 * 0.4).xyz, texture2D(uWN, base2 - o1 * 0.4).xyz, wb) * 2.0 - 1.0;
  float distK = smoothstep(40.0, 260.0, length(vWWP - cameraPosition));
  float fsp = clamp(length(fl), 0.0, 1.5);
  gWN = normalize(vec3((n1.xy + n2.xy) * mix(0.26, 0.08, distK) * (1.0 + fsp * 0.35), 1.0));
  vec3 shallow = vec3(0.13, 0.19, 0.13), deep = vec3(0.010, 0.040, 0.055);
  vec3 col = mix(shallow, deep, smoothstep(0.3, 6.0, d));
  float foam = (1.0 - smoothstep(0.05, 0.55, d)) * smoothstep(0.35, 0.75, texture2D(uWN, wp / 2.7 + uT * 0.03 - fl * ph0 * 0.4).r);
  foam += fsp * 0.12 * smoothstep(0.55, 0.9, texture2D(uWN, wp / 5.0 - fl * ph0 * 0.8).g); // vệt bọt trôi giữa dòng xiết
  col = mix(col, vec3(0.62, 0.66, 0.64), clamp(foam, 0.0, 1.0) * 0.6);
  diffuseColor.rgb = col;
  diffuseColor.a = clamp(mix(0.35, 0.93, smoothstep(0.1, 3.5, d)) + foam * 0.4, 0.0, 1.0);
}`)
        .replace('#include <normal_fragment_maps>', `
{
  vec3 Tv = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), Bv = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
  normal = normalize(Tv * gWN.x + Bv * gWN.y + normal * gWN.z);
}`);
    };
    m.customProgramCacheKey = () => (patch ? 'water-v2-patch' : 'water-v2');
    return m;
  };
  const waterMat = makeWaterMat(false);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(T.WORLD * 1.1, T.WORLD * 1.1), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.y = T.WATER; water.receiveShadow = true; water.renderOrder = 2; group.add(water);
  // ô sóng bám camera: PATCH × PATCH m, 128 × 128 ô, bắt theo lưới ô (đỉnh không trượt khi đi)
  const patchGeo = new THREE.PlaneGeometry(PATCH, PATCH, PATCH_SEG, PATCH_SEG); patchGeo.rotateX(-Math.PI / 2);
  const patch = new THREE.Mesh(patchGeo, makeWaterMat(true));
  patch.position.y = T.WATER; patch.receiveShadow = true; patch.renderOrder = 2; patch.frustumCulled = false; patch.visible = false; group.add(patch);
  const PCELL = PATCH / PATCH_SEG;
  const movePatch = (px, pz) => {
    // chỉ bật khi có nước sâu trong ô (lấy mẫu thưa) — trên núi / giữa thành thì không tốn 32k tam giác
    const cx = Math.round(px / PCELL) * PCELL, cz = Math.round(pz / PCELL) * PCELL;
    if (cx === patch.position.x && cz === patch.position.z && patch.userData.ok !== undefined) return;
    let wet = false; if (px < T.ROOM_X0 - 40) for (let a = -1; a <= 1 && !wet; a += 0.25) for (let b = -1; b <= 1 && !wet; b += 0.25) if (T.heightAt(cx + a * PATCH * 0.45, cz + b * PATCH * 0.45) < T.WATER - 0.5) wet = true;
    patch.position.x = cx; patch.position.z = cz; patch.userData.ok = wet; patch.visible = wet;
    WU.uPatchC.value.set(wet ? cx : 1e6, wet ? cz : 1e6);
  };

  // --- biển mây 3D quanh rìa thế giới (4 biến thể Cumulus InstancedMesh = 4 lệnh vẽ, thay 70 plane phẳng)
  const rimClouds = createRimCloudSea(T.EDGE, T.CLOUD_SEA, { quality });
  const clouds = rimClouds.group;
  group.add(clouds);

  // --- rừng: vị trí tính trong Worker; cây dựng khi có kết quả
  let forest = null, cover = null, sweepAt = 0; // cover: bụi/hoa/sỏi lib_ theo cụm; sweepAt: nhịp quét gió cây phố (2 s)
  let treeLists = null;
  if (QH_ON) hamRung();
  const treesP = gen('trees').then(async (lists) => {
    treeLists = lists;
    try {
      forest = await createForestLib(group, renderer, lists, quality, roadAt); // lib_tree_*: tầng thô 41 m + tầng mịn 14 m (§4.1)
    } catch (e) { console.warn('[world3d] rừng lib_ lỗi — dùng rừng thủ tục:', e?.message || e); forest = null; }
    if (!forest) forest = span('init:forest', () => createForest(group, renderer, lists, quality)); // thiếu file lib_* → hệ cũ
    span('init:forest-wind', () => { try { forest && windifyForest(group); } catch (e) { console.warn('[fx-foliage] gió rừng bỏ qua:', e?.message || e); } }); // WIND-V2: tán + thân + impostor
  });
  // bụi / hoa / sỏi lib_ theo cụm quanh sông · hồ · đường (§4.3–4.4) — độc lập với rừng, lỗi thì bỏ qua
  const coverP = createGroundCover(group, quality, roadAt).then((c) => { cover = c; }, () => { cover = { update() {} }; });

  // Mặt đất dưới chân (sân quán ở y = 0, ngoài sân theo địa hình)
  const groundY = (x, z) => { const p = platformTop(x, z); if (inCourt(x, z)) return p ?? 0; return Math.max(T.heightAt(x, z), T.WATER - 1.2, p ?? -1e9); };

  return {
    sky, water, waterPatch: patch, group, clouds, groundY, setSun, grass,
    occlusion: (...a) => forest?.occlusion(...a),
    get treeCount() { return forest?.count || 0; },
    get depthTex() { return WU.uDepth.value; }, get treeLists() { return treeLists; }, // Quang Học: trường cao độ dùng lại dữ liệu sẵn có
    /** Màn nạp chờ: kết cấu, toàn bộ địa hình mức xa, rừng, bản đồ độ sâu, rồi các chunk chi tiết quanh (px, pz). */
    async prepare(px, pz, onStep = () => {}) {
      const som = QH_ON ? hamSom() : null; // mức thấp, điện thoại: gửi biên dịch ngay từ đầu, song song với thợ dựng địa hình
      onStep('Đang đắp núi sông…'); await Promise.all([groundP, farP, waterP]);
      onStep('Đang trồng rừng…'); await Promise.all([treesP, depthP, coverP]); // bản đồ dòng chảy (flowP) tới sau cũng được: chưa có thì nước lặng
      onStep('Đang dựng địa hình quanh bạn…');
      updateChunks(px, pz);
      const toi = QH_ON ? 2 : 99; // Quang Học: vành đồi 500–1.200 m dựng tiếp sau khi vào, không bắt màn nạp chờ (đo: bớt 0,6 giây)
      while ((queue.length && queue[0].d <= toi) || inFlight) { buildSome(toi); await new Promise((r) => setTimeout(r, 16)); }
      forest?.update(px, pz, 0); forest?.drainFine?.(250); forest?.update(px, pz, 0); // màn nạp: sinh đủ tầng mịn 14 m quanh điểm spawn rồi chia lại bậc ngay
      if (som) await Promise.race([Promise.all([som, hamSom()]).catch(() => {}), new Promise((r) => setTimeout(r, 9000))]);
    },
    terrainMeshes: () => [...chunks.values()].map((c) => c.mesh),
    update(px, pz, dt, t, vx = 0, vz = 0) {
      span('w:chunks', () => { updateChunks(px, pz); buildSome(); tickMorph(dt); mergeSupers(); }); if (forest) span('forest:update', () => forest.update(px, pz, t));
      if (cover) span('cover:update', () => cover.update(px, pz)); // bụi / hoa / sỏi cụm bám người chơi
      tickWind(t); // WIND-V2: một đồng hồ + hướng gió (water.wind) cho rừng / phố / cỏ / hoa — sông và lá cùng chiều
      span('grass:update', () => grass.update(px, groundY(px, pz), pz, t, vx, vz));
      if ((sweepAt += dt) > 2) { sweepAt = 0; try { sweepCityWind(scene); } catch (e) { /* cây phố dựng dần — quét lại lần sau */ } } // cây phố: gió + bóng đồng bộ
      waterTick(t); movePatch(px, pz); // đồng hồ nước chung (sóng shader = water.js) · ô sóng bám người chơi
      // biển mây rìa (rimClouds) tự trôi theo gió toàn cục trên GPU (sky-aaa.js) — 0 vòng lặp CPU
    },
    get pending() { return queue.length + inFlight; },
    morphStats: () => ({ ...MSTAT, active: MORPH.size }),
  };
}
