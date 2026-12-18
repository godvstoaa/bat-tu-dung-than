// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact-assets.js · ĐỔI SANG ASSET BLENDER KHI CÓ FILE (chỉ chạy ở trình duyệt).
//  Engine chạy ĐẦY ĐỦ bằng bản thủ tục; khi public/models/impact-debris.glb xuất hiện thì tự đổi. Thiếu file / lỗi →
//  im lặng (không lỗi console): sự có mặt của file = danh sách file lúc build của assets.js → không bao giờ gửi 404.
//  MỘT GLB mang tất cả (dựng + nướng: scripts/blender/gen_impact_assets.py · gen_impact_fields.py · đóng gói:
//  scripts/impact-pack.mjs):
//   · 12 node impact_<họ>_<0..2> — chip_stone (dăm đá · mảnh đá bong · sỏi) · clod_earth (cục tròn · cục góc ·
//     mảnh đất cong) · splinter_wood (mảnh vót · khúc gãy · mảnh bào) · leaf (lá cỏ · lá thoi · chùm lá):
//     POSITION + NORMAL + COLOR_0 (màu × AO quét tia thật), KHÔNG chỉ mục, ≤ 60 tam giác / mảnh, gốc = tâm khối bao,
//     trục Y = lên. Sau quantize các thuộc tính là số nguyên (chuẩn hoá hoặc kèm biến đổi nút) → đọc qua getX().
//   · node impact_atlas giữ texture atlas decal 4×4 ô (WebP; iPhone: impact-debris.k2.glb = KTX2 → ASTC).
//   · extras của node impact_atlas = { impact: { atlas: { mode: 'mul', size, kinds: CELL_KIND … } } } (GLTFLoader đưa vào
//     userData) — hợp đồng với impact-recipes.js.
//  Atlas Blender GIỮ thứ tự ô của bản thủ tục (PROC_CELLS) và độ phủ (ATLAS_FILL) nên chỉ cần ĐỔI texture của pool
//  decal — cùng vật liệu, cùng shader, chế độ NHÂN MÀU (kết quả = màu nền × mix(1, hệ số, độ phủ)) → khớp mọi nền
//  đất / cỏ / đá / tuyết, chịu được chu kỳ ngày–đêm, 0 lệnh vẽ mới, 0 chương trình shader mới.
// ============================================================================
import * as THREE from 'three';
import { DEBRIS_FAMILIES } from './impact-fx-debris.js';
import { CELL_KIND } from './impact-recipes.js';

export const IMPACT_FILES = { debris: 'impact-debris', atlasNode: 'impact_atlas' };
const FAMILY_OF = { chip_stone: 'chip', clod_earth: 'clod', splinter_wood: 'wood', leaf: 'leaf', pebble: 'chip' };

/** Chuẩn hoá một lưới GLB thành biến thể của engine: tâm = tâm khối bao, trục dài nhất = 1 m, màu đỉnh giữ nguyên. */
export function normalizeVariant(pos, nrm, col) {
  const n = pos.length / 3;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, k = 1 / Math.max(x1 - x0, y1 - y0, z1 - z0, 1e-6);
  for (let i = 0; i < n; i++) { pos[i * 3] = (pos[i * 3] - cx) * k; pos[i * 3 + 1] = (pos[i * 3 + 1] - cy) * k; pos[i * 3 + 2] = (pos[i * 3 + 2] - cz) * k; }
  return { pos, nrm, col, ext: [(x1 - x0) * k / 2, (y1 - y0) * k / 2, (z1 - z0) * k / 2], tris: n / 3 };
}

/**
 * Lưới đã giải lượng tử hoá + đưa về thế giới: { position, normal, color } — ba mảng Float32Array KHÔNG chỉ mục
 * (mỗi tam giác 3 đỉnh). Thuộc tính số nguyên chuẩn hoá (Uint8 / Int8 / Int16 ⁿ) đọc qua getX(); không chuẩn hoá thì
 * biến đổi nút (scale / translation của khối lượng tử hoá) do applyMatrix4 áp. Thiếu position → null.
 */
export function dequantize(o) {
  const src = o.geometry, pa = src.attributes.position;
  if (!pa) return null;
  const idx = src.index, n = idx ? idx.count : pa.count, pick = (i) => (idx ? idx.getX(i) : i);
  const na = src.attributes.normal, ca = src.attributes.color;
  const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), color = new Float32Array(n * 3).fill(1);
  for (let i = 0; i < n; i++) {
    const s = pick(i);
    position[i * 3] = pa.getX(s); position[i * 3 + 1] = pa.getY(s); position[i * 3 + 2] = pa.getZ(s);
    if (na) { normal[i * 3] = na.getX(s); normal[i * 3 + 1] = na.getY(s); normal[i * 3 + 2] = na.getZ(s); }
    if (ca) { color[i * 3] = ca.getX(s); color[i * 3 + 1] = ca.getY(s); color[i * 3 + 2] = ca.getZ(s); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  if (!na) g.computeVertexNormals();
  g.applyMatrix4(o.matrixWorld);
  return { position: g.attributes.position.array, normal: g.attributes.normal.array, color };
}

/** Lấy 3 biến thể mỗi họ từ gltf (đã nạp bằng assets.js). Thiếu họ / thiếu biến thể → họ đó = null (engine giữ bản thủ tục). */
export function variantsFromGltf(gltf) {
  const out = {}; for (const f of DEBRIS_FAMILIES) out[f] = [null, null, null];
  if (!gltf || !gltf.scene) return out;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const name = o.name || (o.parent && o.parent.name) || '';
    const m = /^impact_([a-z_]+?)_(\d)$/.exec(name);
    if (!m) return;
    const fam = FAMILY_OF[m[1]];
    if (!fam || out[fam][+m[2]]) return;
    const q = dequantize(o);
    if (!q || !(q.position.length > 0)) return;
    out[fam][+m[2]] = normalizeVariant(new Float32Array(q.position), new Float32Array(q.normal), q.color);
  });
  for (const f of DEBRIS_FAMILIES) { if (out[f].some((v) => !v)) out[f] = null; }
  return out;
}

/** Hợp đồng atlas trong GLB còn nguyên vẹn: chế độ nhân màu, 16 ô đúng thứ tự CELL_KIND của engine, cỡ lũy thừa hai ≤ 1024. */
export function atlasDocOk(doc) {
  const a = doc && doc.atlas;
  if (!a || a.mode !== 'mul' || !Array.isArray(a.kinds) || a.kinds.length !== CELL_KIND.length) return false;
  if (!(a.size > 0) || a.size > 1024 || (a.size & (a.size - 1))) return false;
  for (let i = 0; i < CELL_KIND.length; i++) if (a.kinds[i] !== CELL_KIND[i]) return false;
  return true;
}

/** Lấy { texture, doc } của atlas decal từ gltf; null nếu GLB không mang atlas hoặc hợp đồng không khớp engine. */
export function takeAtlas(gltf) {
  if (!gltf || !gltf.scene) return null;
  let texture = null, doc = null;
  gltf.scene.traverse((o) => {
    if (texture || !o.isMesh || !o.material) return;
    const hit = o.name === IMPACT_FILES.atlasNode || (o.parent && o.parent.name === IMPACT_FILES.atlasNode);
    if (!hit) return;
    for (const m of [].concat(o.material)) if (m && m.isMaterial && m.map && m.map.isTexture) texture = m.map;
    const ud = o.userData && o.userData.impact, pd = o.parent && o.parent.userData && o.parent.userData.impact;   // extras node → userData
    doc = ud || pd || doc;
  });
  if (!doc) doc = (gltf.asset && gltf.asset.extras && gltf.asset.extras.impact) || null;                       // dự phòng: extras gốc
  if (!texture || !texture.image || !atlasDocOk(doc)) return null;
  return { texture, doc };
}

/**
 * Đổi texture của pool decal sang atlas Blender (giữ nguyên vật liệu / shader / thứ tự ô / độ phủ). Trả false nếu pool
 * chưa có texture (chưa tạo). Texture glTF không lật khi nạp (flipY = false) — atlas được vẽ đúng chiều đó.
 */
export function applyAtlas(fx, texture) {
  const decals = fx && fx.decals, mat = decals && decals.mesh && decals.mesh.material;
  if (!mat || !mat.map || !texture || !texture.isTexture) return false;
  texture.wrapS = THREE.ClampToEdgeWrapping; texture.wrapT = THREE.ClampToEdgeWrapping;      // atlas 4×4 ô: lặp mép sẽ dính ô kế bên
  texture.colorSpace = THREE.SRGBColorSpace;                                                // hệ số nhân mã hoá sRGB (như atlas thủ tục)
  texture.flipY = false;
  texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = !texture.isCompressedTexture; texture.anisotropy = 4;
  texture.needsUpdate = true;
  mat.map = texture; mat.needsUpdate = true;                                                // cùng khoá chương trình (map có trước, có sau) → không biên dịch lại
  return true;
}

/**
 * Thử đổi sang asset Blender. Trả { debris: 'none' | 'glb' | 'error', atlas: 'none' | 'glb' | 'error' }. Mọi lỗi nuốt im lặng.
 * load: hàm nạp GLB theo id (mặc định assets.js › loadModelPrivate — trả null khi file không có trong danh sách lúc build).
 */
export async function tryUpgradeAssets(fx, { load = null } = {}) {
  const res = { debris: 'none', atlas: 'none' };
  let loader = load;
  try { if (!loader) { const A = await import('../assets.js'); loader = A && typeof A.loadModelPrivate === 'function' ? A.loadModelPrivate : null; } } catch (e) { return res; }
  if (typeof loader !== 'function') return res;
  let g = null;
  try { g = await loader(IMPACT_FILES.debris); } catch (e) { g = null; }
  if (!g || !g.scene) return res;                                                           // thiếu file → giữ nguyên bản thủ tục, không báo gì
  try {
    const vs = variantsFromGltf(g);
    let n = 0;
    for (const k of DEBRIS_FAMILIES) if (vs[k] && fx.setVariants(k, vs[k])) n++;
    if (n) res.debris = 'glb';
  } catch (e) { res.debris = 'error'; }
  try {
    const a = takeAtlas(g);
    if (!a) return res;
    res.atlas = applyAtlas(fx, a.texture) ? 'glb' : 'error';
  } catch (e) { res.atlas = 'error'; }
  return res;
}
