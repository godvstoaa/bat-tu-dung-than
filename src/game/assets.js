// ============================================================================
//  Nạp mô hình GLB (tạo bằng Meshy, nén bằng scripts/meshy-pack.mjs) — public/models/<id>.glb
//  - loadModel(id): tải 1 lần, cache; lỗi / thiếu file → null (game dùng mô hình procedural).
//  - placeModel(...): nhân bản, co giãn theo kích thước đích, đặt đáy đúng độ cao.
//  - instanceModel(...): mô hình lặp nhiều chỗ (nhà, cây) → InstancedMesh theo từng mesh con.
// ============================================================================
import * as THREE from 'three';
import { span } from './perf.js';
import { hotCrumb } from './crashlog.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import modelFiles from 'virtual:model-files';

const loader = new GLTFLoader();
// (không dùng MeshoptDecoder.useWorkers: worker của nó dựng từ Function.toString → bản build đã nén
// tên hàm thì vỡ «workerProcess is not defined», giải nén treo vô hạn)
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const MODEL_FILES = new Set(modelFiles); // file GLB có thật (vite.config › modelFiles)
// TEXTURE NÉN GPU (docs/IOS-DICH-CHUYEN-MANIFEST.md §19): iPhone nạp <id>.k2.glb (texture KTX2/UASTC, scripts/ktx2-pack.mjs) khi có —
// KTX2Loader đổi sang ASTC 4×4 trên GPU Apple = ¼ bộ nhớ RGBA8, CÙNG độ phân giải iPhone đang hiện. Máy khác giữ tệp gốc.
// Một worker giải mã (mỗi worker giữ riêng một bản wasm basis). Thiếu .k2 → tệp gốc như cũ.
let ktx2 = null;
export function enableKtx2(renderer) {
  if (ktx2) return;
  try { ktx2 = new KTX2Loader().setTranscoderPath(new URL('basis/', document.baseURI).href).setWorkerLimit(1).detectSupport(renderer); loader.setKTX2Loader(ktx2); } catch (e) { ktx2 = null; }
}
/** gắn bộ nạp KTX2 cho GLTFLoader riêng (tienphu/bigtrees) — gọi ngay trước parse một tệp lấy từ modelUrl */
export const useKtx2 = (l) => { if (ktx2) l.setKTX2Loader(ktx2); return ktx2; };

// Công trình «trùm» (Meshy 4K): 3 bản — <id>.hd.glb (texture 2048, máy mạnh), <id>.glb (1024), <id>.lod.glb (giản lược, xa)
export const HD_IDS = new Set(['palace_grand', 'tower_nine', 'sect_gate_grand', 'cliff_palace', 'city_gate', 'sky_palace']);
// model thư viện cộng đồng (CC0, scripts/meshy-pack-library.mjs) cũng có đủ 3 bản hd / thường / lod
// id đã kèm bậc (vd «lib_lantern.lod») thì không thăm dò bậc nữa (trước đây sinh yêu cầu «lib_lantern.lod.mid» thừa)
export const hasLod = (id) => !id.includes('.') && (HD_IDS.has(id) || id.startsWith('lib_') || id.startsWith('bq_'));
let modelQuality = 'mid';
export const getModelQuality = () => modelQuality;
export function setModelQuality(q) {
  modelQuality = q;
  // bản .hd 300k / texture 2048 chỉ khi tự bật: localStorage «huyenquan:models» = 'ultra'
  try { if (localStorage.getItem('huyenquan:models') === 'ultra') modelQuality = 'ultra'; } catch (e) { /* ignore */ }
}

// «Hâm nóng» trước khi đưa vào cảnh: biên dịch shader song song + đẩy texture lên GPU dần từng
// khung (render3d.js gán) → mô hình nạp giữa lúc chơi không làm khựng khung hình.
let warmHook = null;
export function setWarmup(fn) { warmHook = fn; }
async function warm(obj) { if (warmHook) { try { await warmHook(obj); } catch (e) { /* vẫn hiển thị */ } } }
export const warmObject = warm;

/** Có model này không (tra danh sách file lúc build, không tải) — công trình có bậc thì đủ khi có .far / .lod / bản gốc */
export async function modelAvailable(id) {
  if (MODEL_FILES.size) return MODEL_FILES.has(id) || (hasLod(id) && (MODEL_FILES.has(`${id}.vc`) || MODEL_FILES.has(`${id}.far`) || MODEL_FILES.has(`${id}.lod`)));
  return !!(await loadModel(hasLod(id) ? `${id}.lod` : id));
}
export function modelUrl(id) { return new URL(`models/${ktx2 && MODEL_FILES.has(id + '.k2') ? id + '.k2' : id}.glb`, document.baseURI).href; }

/** Bản RIÊNG (không chung bộ đệm loadModel): hình học / vật liệu không bị nơi khác sửa — nhà phố nhân bản (cityblocks3d)
 *  từng hiện hình nát vì dùng chung lưới với mô hình đặt trong Sơn Môn. Tệp vẫn lấy từ bộ đệm HTTP của trình duyệt. */
const priv = new Map();
export function loadModelPrivate(id) {
  if (MODEL_FILES.size && !MODEL_FILES.has(id)) return Promise.resolve(null);
  if (!priv.has(id)) priv.set(id, fetch(modelUrl(id)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then((buf) => new Promise((res, rej) => loader.parse(buf, '', res, rej))).then(capTextures).catch(() => null));
  return priv.get(id);
}
// tải GLB có thử lại (2026-11-16): trước đây MỘT lần tải lỗi (mạng chập chờn, server dev khởi động nguội) bị nhớ «null» cả phiên →
// mọi nhà / công trình dùng mẫu đó mất hẳn (nghi phạm «phố khối trắng» 1/7 lần chạy). Giờ: lỗi mạng / HTTP 5xx thử lại 2 lần
// (1,5 s, 4 s); vẫn lỗi thì chỉ nhớ «chưa có» 30 s rồi cho tải lại. HTTP 404 (file thật sự không có) vẫn nhớ luôn.
const FAILED_AT = new Map();
const DONE = new Map(); // id → gltf đã nạp xong (trimModelCache)
// GIỚI HẠN CẠNH TEXTURE (docs/IOS-DICH-CHUYEN-MANIFEST.md §2.6): iOS / mức thấp — texture màu ≤ TEX_CAP.color, pháp tuyến / nhám /
// kim loại / AO ≤ TEX_CAP.aux. Thu nhỏ NGAY khi nạp GLB (vẽ sang canvas, nhả ảnh gốc) nên giảm cả bản trên GPU lẫn ảnh giải mã trên CPU.
// Đo 2026-11-21 lúc vào game (mid): 70 texture 1024² + 10 texture 2048² của GLB = ~610 / 784 MB texture trong cảnh.
// iOS (docs/IOS-DICH-CHUYEN-MANIFEST.md §11): bộ nhớ GPU TÍNH CHUNG vào trần ~1,5 GB của tab Safari → mô hình 512 / 256, nhân vật (có xương) 1024 / 512
const TEX_CAP = { color: 0, aux: 0, charColor: 0, charAux: 0 };
export function setTextureCap(color, aux, charColor = color, charAux = aux) { Object.assign(TEX_CAP, { color, aux, charColor, charAux }); }
const AUX_SLOTS = new Set(['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap', 'displacementMap']);
function shrink(t, cap) {
  if (t.isCompressedTexture) return; // KTX2 (.k2): đã đúng cỡ lúc đóng gói
  const im = t.image, w = im?.width || 0, h = im?.height || 0;
  if (!cap || !w || Math.max(w, h) <= cap || im?.data) return;
  const k = cap / Math.max(w, h), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  im.close?.(); // ImageBitmap gốc: nhả ngay
  t.image = c; t.needsUpdate = true;
}
// BẢN SAO CPU THỪA (docs/IOS-DICH-CHUYEN-MANIFEST.md §8, đo heap snapshot 2026-11-22):
//  · gltf.parser giữ nguyên thân tệp GLB thô + bộ đệm bufferView sau khi nạp xong (~50 MB lúc vào game) → bỏ, luôn luôn;
//  · chế độ GỌN (iOS): ảnh texture GLB đã đẩy lên GPU thì nhả bản giải mã trên CPU (three gọi texture.onUpdate ngay sau khi
//    tải lên). Không chỗ nào đọc lại ảnh texture GLB; lỡ phải tải lên lại thì three chỉ báo «no image data» (texture đen), không lỗi.
let LEAN = false;
export function setLeanMemory(on) { LEAN = !!on; }
function freeCpu(t) { const im = t.image; if (!im || t.isCompressedTexture) return; // KTX2: giữ dữ liệu nén (¼ ảnh cũ) — nạp lại sau dispose vẫn đúng
  t.userData.w = im.width; t.userData.h = im.height; // cỡ đã lên GPU (đo bộ nhớ)
  try { im.close?.(); } catch (e) { /* */ } t.image = null; t.userData.cpuFreed = true; }
function leanGltf(g) {
  if (!g) return g;
  g.parser = null;
  if (LEAN) g.scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.onUpdate) t.onUpdate = freeCpu; }
  });
  return g;
}
function capTextures(g) {
  leanGltf(g);
  if (!TEX_CAP.color && !TEX_CAP.aux) return g;
  const cap = new Map(); // texture → cạnh tối đa (dùng chung nhiều ô: lấy cỡ lớn nhất cần)
  let ch = false; g.scene.traverse((o) => { if (o.isSkinnedMesh) ch = true; });
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) for (const k in m) { const t = m[k]; if (t && t.isTexture) cap.set(t, Math.max(cap.get(t) || 0, AUX_SLOTS.has(k) ? (ch ? TEX_CAP.charAux : TEX_CAP.aux) : (ch ? TEX_CAP.charColor : TEX_CAP.color))); }
  });
  for (const [t, c] of cap) { try { shrink(t, c); } catch (e) { /* giữ nguyên ảnh gốc */ } }
  return g;
}
const fetchGlb = async (id) => {
  let last;
  for (const wait of [0, 1500, 4000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try {
      const r = await fetch(modelUrl(id));
      if (r.status === 404) { const e = new Error('404'); e.final = true; throw e; }
      if (!r.ok) throw new Error(r.status);
      return await r.arrayBuffer();
    } catch (e) { last = e; if (e.final) break; }
  }
  throw last;
};
export function loadModel(id) {
  if (!cache.has(id) && MODEL_FILES.size && !MODEL_FILES.has(id)) cache.set(id, Promise.resolve(null)); // không có file → khỏi gửi yêu cầu
  if (cache.has(id) && FAILED_AT.has(id) && performance.now() - FAILED_AT.get(id) > 30000) { cache.delete(id); FAILED_AT.delete(id); } // lỗi tạm: cho tải lại
  if (!cache.has(id)) {
    cache.set(id, fetchGlb(id)
      .then((buf) => new Promise((res, rej) => span('glb:' + id, () => loader.parse(buf, '', res, rej)))).then(capTextures).then((g) => {
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        // vật liệu Meshy PBR: giữ nguyên, chỉ bật bóng + mipmap anisotropy
        for (const m of [].concat(o.material)) if (m.map) m.map.anisotropy = 4;
      });
      DONE.set(id, g);
      return g;
    }).catch((e) => { console.warn('[assets] không nạp được', id, e?.message || e); if (!e?.final) FAILED_AT.set(id, performance.now()); return null; }));
  }
  return cache.get(id);
}

// Kích thước khung bao của mô hình gốc (đã tính sẵn để co giãn).
function sizeOf(obj) {
  const box = new THREE.Box3().setFromObject(obj);
  return { box, size: box.getSize(new THREE.Vector3()) };
}

/**
 * Đặt một bản sao mô hình.
 * @param fit { height | width | depth | max } — kích thước đích (m) theo một trục
 * @param at  { x, y, z, ry } — y là độ cao mặt đất (đáy mô hình đặt tại đây)
 */
export async function placeModel(parent, id, { fit = { max: 4 }, at = { x: 0, y: 0, z: 0, ry: 0 }, skinned = false, hd = true } = {}) {
  if (hasLod(id) && !skinned) return placeLod(parent, id, { fit, at, hd });
  const g = await loadModel(id);
  if (!g) return null;
  const obj = skinned ? cloneSkinned(g.scene) : g.scene.clone(true);
  const { size } = sizeOf(obj);
  const [k, v] = Object.entries(fit)[0];
  const ref = k === 'height' ? size.y : k === 'width' ? size.x : k === 'depth' ? size.z : Math.max(size.x, size.y, size.z);
  obj.scale.setScalar(v / (ref || 1));
  obj.rotation.y = at.ry || 0;
  obj.position.set(0, 0, 0);
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj);
  obj.position.set(at.x - (b.min.x + b.max.x) / 2, at.y - b.min.y, at.z - (b.min.z + b.max.z) / 2);
  await warm(obj);
  parent.add(obj);
  return { obj, animations: g.animations };
}

// Công trình trùm / prop thư viện: THREE.LOD NẠP LƯỜI theo khoảng cách (2026-11-10, sửa tải 38 s / 11,7 triệu tam giác):
//   · lúc đặt chỉ nạp bản xa <id>.lod.glb (~12k, texture 512) → vào game nhanh, ít MB;
//   · tới gần trong farD × 1,3 mới nạp bản giữa <id>.mid.glb (~20k, texture 1024; thiếu thì .lod1);
//   · thật gần (nearD × 1,5) và máy không yếu mới nạp bản thường <id>.glb (~80k) — dùng tới nearD;
//   · bản .hd (300k, texture 2048) CHỈ khi người chơi tự chọn chất lượng «ultra».
// Biến đổi tính theo khung bao của bản đầu tiên nạp được rồi áp chung cho mọi bậc (cùng khung bao gốc).
const LAZY = [];
// bản gốc khi camera trong khoảng này. Công trình ≥ 6 m: 2,2 × cỡ, tối thiểu 25 m — trước đây = cỡ (cổng phường 8 m → phải
// đứng trong 8 m; tháp 26 m đứng sát chân camera vẫn ngoài 26 m) nên đứng gần vẫn thấy bản .vc màu loang (ảnh 2026-11-12)
const nearDist = (v) => (v >= 6 ? Math.min(90, Math.max(v * 2, 30)) : Math.max(v * 1.5, 8)); // ≥ 6 m: 2 × cỡ, 30–90 m (2026-11-12 G-8.1: 3 × cỡ / 150 m → sân Sơn Môn nạp quá nhiều bản gốc)
const farDist = (v) => Math.max(v * 3.5, 40);   // bản giữa 20k tới đây, xa hơn là .lod 12k
const vc2Dist = (v) => Math.max(v * 6, 110);    // từ đây trở ra: bản .vc2 (~2,5k)
const cullDist = (v) => (v >= 40 ? Infinity : Math.max(v * 22, 320)); // vật nhỏ ở rất xa: ẩn hẳn (sương đã che gần hết)
const SHADOW_ONLY = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // chỉ đổ bóng
// Lưới CHỈ-BÓNG ở layer riêng: chỉ camera bóng của mặt trời bật layer này (render3d) → lượt vẽ chính bỏ qua hẳn.
// Trước đây vật liệu colorWrite/depthWrite false vẫn bị vẽ ở lượt chính (đo 2026-11-16: Thiên Thê +0,8 triệu tam giác vô hình).
export const SHADOW_LAYER = 1;
export function makeShadowOnly(m) { m.material = SHADOW_ONLY; m.castShadow = true; m.receiveShadow = false; m.layers.set(SHADOW_LAYER); }
async function placeLod(parent, id, { fit, at, hd = true }) {
  // bậc xa: .vc (~9k, màu nướng vào đỉnh — scripts/meshy-vclod.mjs; không đường nối UV nên không vỡ mảnh) — thiếu thì
  // .far / .lod cũ (giản lược gộp qua đường nối UV: nhìn gần vỡ mảnh, texture kéo sọc — ảnh người chơi 2026-11-11)
  const first = (await loadModel(`${id}.vc`)) ? `${id}.vc` : (await loadModel(`${id}.far`)) ? `${id}.far` : (await loadModel(`${id}.lod`)) ? `${id}.lod` : null;
  const vc = first === `${id}.vc`;
  const g0 = first ? await loadModel(first) : await loadModel(id);
  if (!g0) return null;
  const obj0 = g0.scene.clone(true);
  const { size } = sizeOf(obj0);
  const [k, v] = Object.entries(fit)[0];
  const ref = k === 'height' ? size.y : k === 'width' ? size.x : k === 'depth' ? size.z : Math.max(size.x, size.y, size.z);
  const lod = new THREE.LOD(); lod.name = id; // tên model: đo / gỡ lỗi (bảng tam giác theo model)
  const L = { id, lod, v, x: at.x, y: at.y || 0, z: at.z, has: new Set(), busy: false, hd };
  // .vc dùng cho cả bậc giữa lẫn xa (bỏ .mid 20k — cũng vỡ mảnh khi nhìn gần): ngoài nearD là .vc, trong nearD là bản gốc
  if (first) { obj0.traverse((o) => { if (o.isMesh) o.castShadow = false; }); lod.addLevel(obj0, vc ? nearDist(v) : farDist(v), 0.08); L.has.add('far'); if (vc) L.has.add('mid'); L.farObj = obj0; }
  // bóng bậc gần: bản .vc vô hình đi CHUNG nhóm với bản gốc (chỉ có khi bậc gần đang hiện) — bóng như nhau, lượt bóng bớt
  // ~70k tam giác / công trình gần (cùng cách nhà phố — cityblocks3d). Bậc xa vẫn không đổ bóng như trước.
  if (vc) L.shadowSrc = obj0;
  // bậc rất xa .vc2 (~2,5k, cùng hệ toạ độ với .vc — cùng scripts/meshy-vclod.mjs): ngoài max(6 × cỡ, 110 m). Trước đây .vc 9k hiện tới
  // 320 m / vô hạn → sân Sơn Môn vẽ 4,3 triệu tam giác, phần lớn là công trình xa (docs/DOHOA-MANIFEST.md §3.2)
  if (vc && (await loadModel(`${id}.vc2`))) {
    const o2 = (await loadModel(`${id}.vc2`)).scene.clone(true); o2.traverse((o) => { if (o.isMesh) o.castShadow = false; }); o2.userData.vc2 = true; // collide.js bỏ qua (va chạm vẫn theo .vc)
    lod.addLevel(o2, Math.max(vc2Dist(v), nearDist(v) + 10), 0.08);
  }
  if (Number.isFinite(cullDist(v))) lod.addLevel(new THREE.Object3D(), cullDist(v));
  // không có bản rút gọn: obj0 chính là bản gốc → bậc 0. (Lỗi 2026-11-11 → 11-12: nhánh này từng gắn vào «cullDist vô hạn»
  // → mọi công trình rộng ≥ 40 m bị thêm CHÍNH bản xa lần hai ở bậc 0: LOD bật rồi tắt cùng một vật → đứng trong ~150 m là
  // công trình biến mất (cổng thành chỉ còn hai đầu tường) và bản gốc chi tiết không bao giờ được nạp.)
  if (!first) { lod.addLevel(obj0, 0); L.has.add('near'); L.has.add('mid'); }
  lod.scale.setScalar(v / (ref || 1));
  lod.rotation.y = at.ry || 0;
  lod.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj0);
  lod.position.set(at.x - (b.min.x + b.max.x) / 2, at.y - b.min.y, at.z - (b.min.z + b.max.z) / 2);
  await warm(lod);
  parent.add(lod);
  LAZY.push(L);
  return { obj: lod, animations: [] };
}
async function addLazyLevel(L, tier) {
  L.busy = true;
  try {
    let g = null;
    if (tier === 'mid') g = (await loadModel(`${L.id}.mid`)) || (await loadModel(`${L.id}.lod1`));
    // bậc gần: .bk (Blender 12k, nướng từ bản gốc — scripts/blender-bake.mjs; cùng hệ toạ độ, lệch khung bao < 0,4 %) trước bản gốc
    else g = (modelQuality === 'ultra' && L.hd && (await loadModel(`${L.id}.hd`))) || (await loadModel(`${L.id}.bk`)) || (await loadModel(L.id));
    L.has.add(tier);
    if (!g) return;
    const o = g.scene.clone(true);
    await warm(o);
    // bậc mới đặt ở khoảng: near → 0 ; mid → nearD (hoặc 0 nếu chưa có near)
    if (tier === 'near') {
      const mid = L.lod.levels.find((l) => l.object.userData.tier === 'mid');
      if (mid) mid.distance = nearDist(L.v);
      o.userData.tier = 'near';
      let lv = o;
      if (L.shadowSrc) {
        o.traverse((m) => { if (m.isMesh) m.castShadow = false; });
        const sh = L.shadowSrc.clone(true); sh.traverse((m) => { if (m.isMesh) makeShadowOnly(m); });
        lv = new THREE.Group(); lv.add(o, sh); lv.userData.tier = 'near';
      }
      L.lod.addLevel(lv, 0, 0.08);
    } else {
      o.userData.tier = 'mid';
      L.lod.addLevel(o, L.has.has('near') ? nearDist(L.v) : 0, 0.08); // trễ 8%: đứng / xoay camera sát ngưỡng không nhấp nháy bậc
    }
    // bậc xa không đổ bóng; bậc gần / giữa đổ bóng
    L.lod.updateMatrixWorld(true);
  } finally { L.busy = false; }
}
// NHẢ BẬC (docs/IOS-DICH-CHUYEN-MANIFEST.md §2.3): trước đây bậc gần (.bk / bản gốc, texture 1024) và bậc giữa nạp rồi ở lại
// trong LOD mãi — đi qua vùng nào là texture vùng đó nằm trên GPU tới hết phiên (iOS: vượt trần → trang bị giết khi dịch chuyển).
// Giờ: ra xa quá ngưỡng (trễ rộng: nạp ở 1,5 × nearD, nhả ở 4 × nearD và ≥ 160 m) thì gỡ bậc khỏi LOD; mô hình không còn ai dùng
// thì trimModelCache giải phóng. LOD đã rời cảnh (vùng bị dỡ) quá 60 s thì bỏ khỏi danh sách LAZY.
function dropLazyLevel(L, tier) {
  const i = L.lod.levels.findIndex((l) => l.object.userData.tier === tier);
  if (i < 0) { if (tier === 'near') L.has.delete('near'); return; }
  const [lv] = L.lod.levels.splice(i, 1); L.lod.remove(lv.object);
  L.has.delete(tier);
  if (tier === 'near') { const mid = L.lod.levels.find((l) => l.object.userData.tier === 'mid'); if (mid) mid.distance = 0; }
  L.lod.levels.sort((a, b) => a.distance - b.distance);
  for (const l of L.lod.levels) l.object.visible = false; if (L.lod.levels[0]) L.lod.levels[0].object.visible = true; // LOD.update chọn lại khung sau
}
const attached = (o) => { while (o.parent) o = o.parent; return o.isScene; };
// khoảng cách 3D có cửa sổ dọc ±60 m: đảo trời (y ≈ 460 m) khi đứng mặt đất (py ≈ 0) cách ~400 m nên KHÔNG nạp
// sky_palace.glb (2,7 MB / 4,2 MB .k2) trước màn chờ; nhưng khi lên đảo trời (py ≈ 460 m), dy = 0 → nạp chi tiết bình thường.
export function lodDist3D(L, px, pz, py = 0) {
  const ady = Math.abs((L.y || 0) - py);
  return Math.hypot(L.x - px, L.z - pz, ady > 60 ? ady - 60 : 0);
}
let lazyScan = 0;
function releaseLazy(px, pz, py = 0) {
  const now = performance.now();
  if (now - lazyScan < 1000) return; lazyScan = now;
  for (let i = LAZY.length - 1; i >= 0; i--) {
    const L = LAZY[i]; if (L.busy) continue;
    if (!attached(L.lod)) {
      L.gone = L.gone || now;
      if (now - L.gone > 60000) { dropLazyLevel(L, 'near'); dropLazyLevel(L, 'mid'); LAZY.splice(i, 1); }
      continue;
    }
    L.gone = 0;
    const d = lodDist3D(L, px, pz, py);
    if (L.has.has('near') && d > Math.max(nearDist(L.v) * 4, 160) && L.lod.levels.some((l) => l.object.userData.tier === 'near')) dropLazyLevel(L, 'near');
    if (L.has.has('mid') && d > Math.max(farDist(L.v) * 3, 400) && L.lod.levels.some((l) => l.object.userData.tier === 'mid')) dropLazyLevel(L, 'mid');
  }
}
/**
 * Dọn bộ đệm mô hình: GLB đã nạp mà không còn lưới nào trong cảnh dùng hình học hay texture của nó → dispose (giải phóng GPU)
 * và bỏ khỏi bộ đệm (lần sau cần thì nạp lại từ bộ đệm HTTP). Gọi sau khi dịch chuyển xong và định kỳ (render3d).
 * Bản sao ngoài cảnh còn giữ tham chiếu (nếu có) vẫn dùng được: three tự đẩy lại lên GPU khi vẽ.
 */
export function trimModelCache(scene) {
  const geos = new Set(), texs = new Set();
  scene.traverse((o) => {
    if (o.geometry) geos.add(o.geometry);
    for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture) texs.add(t); }
  });
  let n = 0;
  for (const [id, g] of DONE) {
    let used = false; const own = [];
    g.scene.traverse((o) => {
      if (used || !o.isMesh) return;
      if (o.isSkinnedMesh) { used = true; return; } // nhân vật: bản sao rời cảnh rồi quay lại (ảnh CPU có thể đã nhả) — giữ
      if (geos.has(o.geometry)) { used = true; return; }
      for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture) { if (texs.has(t)) { used = true; return; } own.push(t); } }
      own.push(o.geometry);
    });
    if (used) continue;
    for (const r of own) r.dispose(); // texture / hình học dùng chung giữa vài mục: dispose hai lần vô hại
    DONE.delete(id); cache.delete(id); n++;
  }
  hotCrumb(`dọn mô hình: ${n} GLB`);
  return n;
}
/** Gọi định kỳ (landmarks.update) với vị trí người chơi: nạp / nhả bậc chi tiết theo khoảng cách 3D. */
let lazyBusy = 0;
export function tickLazyLods(px, pz, py = 0) {
  tickInstances(px, pz);
  releaseLazy(px, pz, py);
  for (const L of LAZY) {
    if (L.busy || lazyBusy > 2) continue;
    const d = lodDist3D(L, px, pz, py);
    let tier = null;
    if (!L.has.has('mid') && d < farDist(L.v) * 1.3) tier = 'mid';
    else if (!L.has.has('near') && L.has.has('mid') && d < nearDist(L.v) * (modelQuality === 'low' ? 1.1 : 1.5)) tier = 'near'; // máy yếu cũng nạp bản gốc khi đứng sát (bản rút gọn nhìn gần vỡ mảnh)
    if (!tier) continue;
    lazyBusy++;
    addLazyLevel(L, tier).finally(() => { lazyBusy--; });
  }
}
/**
 * Màn nạp: chờ công trình quanh chỗ xuất phát lên bản giữa (.mid) — trước đây mở màn bằng bản xa 6k (thô, texture nhoè)
 * rồi mới nhảy bậc trước mắt người chơi. Nạp dồn (không giới hạn 2 việc / lượt) tới khi xong hoặc hết giờ.
 */
export async function settleLods(px, pz, R = 90, ms = 5000, py = 0) {
  const t0 = performance.now();
  const pending = () => LAZY.some((L) => !L.has.has('mid') && lodDist3D(L, px, pz, py) < Math.min(R, farDist(L.v) * 1.3))
    || INST.some((E) => E.upgrade && !E.upgrade.done && E.items.some((it) => Math.hypot(it.x - px, it.z - pz) < Math.min(R, E.upgrade.near)));
  while (pending() && performance.now() - t0 < ms) {
    tickInstances(px, pz);
    for (const L of LAZY) if (!L.busy && !L.has.has('mid') && lodDist3D(L, px, pz, py) < Math.min(R, farDist(L.v) * 1.3)) { lazyBusy++; addLazyLevel(L, 'mid').finally(() => { lazyBusy--; }); }
    await new Promise((r) => setTimeout(r, 120));
  }
}
export const lazyLodStats = () => ({ n: LAZY.length, mid: LAZY.filter((l) => l.has.has('mid')).length, near: LAZY.filter((l) => l.has.has('near')).length });

/**
 * Nhân bản tức thời: mỗi mesh con của GLB → 1 InstancedMesh (đủ cho nhà, cây lặp hàng chục lần).
 * items: [{ x, y, z, ry, s }] — s = kích thước đích theo `fitKey`.
 */
export async function instanceModel(parent, id, items, { fitKey = 'height', cut = null } = {}) { // cut: tầm vẽ (m) — vật nhỏ (hoa cỏ) cắt sớm
  // model thư viện (80k+) nhân bản → bản xa nhẹ (.far / .lod) lúc dựng. Ít bản (≤ 4: đình, tháp, vài cây cảnh)
  // thì khi người chơi tới gần mới nạp thêm bản giữa .mid (20k) và thay vào (2026-11-10: trước đây nạp .mid ngay
  // trên màn nạp — ~5 MB cho các công trình chưa chắc đã nhìn thấy gần).
  const tiers = [`${id}.vc`, `${id}.far`, `${id}.lod`, `${id}.mid`, id];
  let g = null; if (hasLod(id)) { for (const t of tiers) if ((g = await loadModel(t))) break; } else g = await loadModel(id);
  if (!g || !items.length) return null;
  const group = new THREE.Group();
  let sets = buildInstanced(g, items, fitKey, group, `${id}:vis`);
  // bóng bằng bản nhẹ vô hình (.vc2 / .vc) khi mẫu nặng: cây sân Sơn Môn 9,7k × 16 cây vẽ lại trong lượt bóng = ~157k
  // tam giác (đo 2026-11-12). Hình nhìn thấy giữ nguyên; bóng ở độ phân giải bản đồ bóng không khác.
  const triOf = (gg) => { let t = 0; gg.scene.traverse((o) => { if (o.isMesh) t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return t; };
  let proxied = false, shadowSets = null;
  if (triOf(g) > 4000) {
    const lite = (MODEL_FILES.size ? (MODEL_FILES.has(`${id}.vc2`) ? await loadModel(`${id}.vc2`) : null) : null) || (MODEL_FILES.has(`${id}.vc`) && !g.scene.name?.includes('.vc') ? await loadModel(`${id}.vc`) : null);
    if (lite && lite !== g && triOf(lite) < triOf(g) * 0.5) {
      for (const { im } of sets) im.castShadow = false; proxied = true;
      shadowSets = buildInstanced(lite, items, fitKey, group, `${id}:shadow`);
      for (const { im } of shadowSets) makeShadowOnly(im);
    }
  }
  // bóng của bộ nhẹ (đồ phố, quầy, biển, đèn…): bản hiện thôi đổ bóng, bộ CHỈ-BÓNG riêng (cùng hình học) chỉ giữ bản sao trong 80 m —
  // camera bóng phủ ±45 m quanh người chơi nhưng khung bao InstancedMesh phủ cả thành nên three không loại được bản sao ngoài vùng bóng
  // (đo 2026-11-16: lượt bóng vẽ mọi bản sao trong 260 m). Chỉ khi ≥ 6 bản sao (ít bản: không đáng thêm lệnh vẽ).
  if (!proxied && items.length >= 6) {
    for (const { im } of sets) im.castShadow = false;
    shadowSets = buildInstanced(g, items, fitKey, group, `${id}:shadow`);
    for (const { im } of shadowSets) makeShadowOnly(im);
  }
  // bậc xa theo TỪNG bản sao: ngoài max(6 × cỡ, 70 m) dùng .vc2 (~2,5k) thay .vc 9k (docs/DOHOA-MANIFEST.md G-8.1 —
  // cổng phường 26 m từng vẽ đủ 9k tới 624 m). Chỉ khi bậc nhìn thấy nặng gấp đôi .vc2 trở lên.
  let far = null;
  if (items.length > 1 && MODEL_FILES.has(`${id}.vc2`)) {
    const g2 = await loadModel(`${id}.vc2`);
    if (g2 && g2 !== g && triOf(g2) * 2 < triOf(g)) { far = buildInstanced(g2, items, fitKey, group, `${id}:far`); for (const { im } of far) { im.castShadow = false; im.count = 0; im.visible = false; } }
  }
  await warm(group);
  parent.add(group);
  // nhân bản rải rộng (hàng cây, cổng phường, đèn…): chỉ vẽ các bản trong tầm — bản sao ngoài tầm vẫn tốn
  // cả lượt vẽ lẫn lượt bóng vì khung bao của InstancedMesh phủ hết. Va chạm đã cắt lát lúc dựng (không phụ thuộc).
  const sMax = Math.max(...items.map((it) => it.s));
  const E = { items, sets, lo: sets, hi: null, far, shadow: shadowSets, group, cut: cut ?? Math.max(sMax * 24, 260), farD: Math.max(sMax * 6, 70), lx: Infinity, lz: Infinity, cull: items.length > 3 || !!far || !!shadowSets };
  if (hasLod(id) && items.length <= 4) {
    const near = Math.max(Math.max(...items.map((it) => it.s)) * 4, 70);
    E.upgrade = { near, busy: false, done: false, run: async () => {
      const gm = (await loadModel(`${id}.bk`)) || (await loadModel(id)) || (await loadModel(`${id}.mid`)); if (!gm) return; // tới gần: .bk (Blender 12k) / bản gốc (bản .mid nhìn gần vỡ mảnh) — đèn lồng 80k × 2 = 160k ở sân Sơn Môn
      const tmp = new THREE.Group(); const ns = buildInstanced(gm, items, fitKey, tmp, `${id}:hi`); if (proxied || shadowSets) for (const { im } of ns) im.castShadow = false;
      await warm(tmp);
      for (const { im } of E.sets) group.remove(im);
      for (const { im } of ns) group.add(im);
      sets = E.sets = E.hi = ns; E.lx = Infinity;
    } };
  }
  if (E.cull || E.upgrade) INST.push(E);
  return group;
}
// EXT_mesh_gpu_instancing trong GLB (Blender gộp bản sao liên kết — cầu vân 24 cấu kiện): gộp mọi bản nguồn vào MỘT hình học
// (đã áp ma trận nguồn) → 1 lệnh vẽ / bộ nhân bản thay vì N (bản vá 2026-11-14 dựng N InstancedMesh: cầu vân 24 lệnh vẽ / bộ).
// Trả [{ geo, mat }] cho mọi mesh con, ma trận cục bộ = đơn vị.
const FLAT = new WeakMap(); // mỗi mesh nguồn gộp một lần (bộ hiện / bóng / xa / nâng dùng chung hình học)
function flattenSources(o) {
  if (!(o.isInstancedMesh && o.instanceMatrix && o.count > 1)) return null;
  if (FLAT.has(o)) return FLAT.get(o);
  const parts = [], m = new THREE.Matrix4();
  for (let j = 0; j < o.count; j++) { o.getMatrixAt(j, m); const g = o.geometry.clone(); g.applyMatrix4(m.clone().premultiply(o.matrixWorld)); parts.push(g); }
  const merged = mergeGeometries(parts, false); parts.forEach((g) => g.dispose());
  if (merged) merged.computeBoundingSphere();
  FLAT.set(o, merged);
  return merged;
}
function buildInstanced(g, items, fitKey, group, name = '') {
  const root = g.scene;
  root.updateMatrixWorld(true);
  const { box, size } = sizeOf(root);
  const ref = fitKey === 'height' ? size.y : fitKey === 'width' ? size.x : Math.max(size.x, size.y, size.z);
  const center = box.getCenter(new THREE.Vector3());
  const M = new THREE.Matrix4(), base = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const sets = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    // EXT_mesh_gpu_instancing (exporter Blender gộp linked-duplicate): từng instance nguồn là
    // một bản sao THẬT của mẫu — trước đây chỉ dùng o.matrixWorld nên bỏ rơi cả o.instanceMatrix
    // (lỗi cầu vân 2026-11-14: GLB chứa 24 bản chỉ vẽ được 1/24 nội dung). Lấy đủ ma trận nguồn.
    const flat = flattenSources(o);
    const srcs = [flat ? new THREE.Matrix4() : (o.isInstancedMesh && o.instanceMatrix ? (() => { const m1 = new THREE.Matrix4(); o.getMatrixAt(0, m1); return m1.premultiply(o.matrixWorld); })() : o.matrixWorld.clone())];
    for (const sw of srcs) {
      const im = new THREE.InstancedMesh(flat || o.geometry, o.material, items.length); im.name = name;
      im.castShadow = true; im.receiveShadow = true;
      const all = new Float32Array(items.length * 16);
      items.forEach((it, i) => {
        const k = it.s / (ref || 1);
        // dời gốc mô hình về (tâm x/z, đáy y), co giãn, xoay, đặt vào thế giới
        base.makeTranslation(-center.x, -box.min.y, -center.z).premultiply(new THREE.Matrix4().makeScale(k, k, k));
        q.setFromAxisAngle(up, it.ry || 0);
        M.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(1, 1, 1)).multiply(base).multiply(sw);
        im.setMatrixAt(i, M); M.toArray(all, i * 16);
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      group.add(im);
      sets.push({ im, all });
    }
  });
  return sets;
}
const INST = [];
/** bỏ theo dõi mọi bộ nhân bản nằm trong root (công trình dựng lại / dỡ đi — tiên phủ đổi tuỳ biến): không còn tick bộ đã bỏ */
export function dropInstances(root) {
  const mine = new Set(); root.traverse((o) => mine.add(o));
  for (let i = INST.length - 1; i >= 0; i--) if (mine.has(INST[i].group)) INST.splice(i, 1);
}
// cắt theo hướng nhìn (như cityblocks3d.cityHouses.view — docs/DOHOA-MANIFEST.md §3.2): bản sao ngoài hình nón nhìn
// (nửa góc ngang + 18°) và xa hơn max(45 m, 3 × cỡ) không vẽ; bóng giữ vòng 80 m. viewInstances gọi mỗi khung (landmarks.view).
const IV = { on: false, cx: 0, cy: 0, cz: 0, ax: 0, ay: 0, az: 1, half: Math.PI, px: 0, pz: 0 };
// hình nón nhìn 3D (2026-11-15; bán kính góc vật = atan(0,6 × cỡ / d) — nửa đường chéo khung bao, 2026-11-16: dùng cả cỡ thì đảo 264 m dư ~23° nên đảo trên đầu vẫn bị vẽ): xét cả độ cao — quận đảo bay y 460 ngay trên sân Sơn Môn từng bị vẽ dù camera nhìn ngang / xuống
// (đo: cầu vân + đá đảo ~0,25 triệu tam giác). halfV = nửa góc nhìn dọc; nửa góc chéo khung + 18° dư + bán kính góc của vật.
export function viewInstances(cx, cz, fx, fz, halfH, cy = 0, fy = 0, halfV = 0.4) {
  const l = Math.hypot(fx, fy, fz); IV.cx = cx; IV.cz = cz;
  if (l < 1e-3) { if (IV.on) { IV.on = false; for (const E of INST) E.lx = Infinity; tickInstances(IV.px, IV.pz); } return; }
  fx /= l; fy /= l; fz /= l; IV.half = Math.atan(Math.hypot(Math.tan(halfH), Math.tan(halfV))) + 0.314;
  if (!IV.on || fx * IV.ax + fy * IV.ay + fz * IV.az < 0.99 || Math.abs(cy - IV.cy) > 15) { IV.on = true; IV.ax = fx; IV.ay = fy; IV.az = fz; IV.cy = cy; for (const E of INST) E.lx = Infinity; tickInstances(IV.px, IV.pz); for (const f of LOD_ROWS) f(); }
}
const LOD_ROWS = []; // instanceModelLod: tính lại khi hướng nhìn đổi
const seen = (it) => {
  if (!IV.on) return true;
  const s = it.s || 0, dx = it.x - IV.cx, dy = (it.y || 0) + s * 0.5 - IV.cy, dz = it.z - IV.cz, d = Math.hypot(dx, dy, dz);
  if (Math.hypot(dx, dz) < Math.max(45, s * 3) && Math.abs(dy) < 60) return true; // sát người chơi (cùng tầng): luôn vẽ
  return (dx * IV.ax + dy * IV.ay + dz * IV.az) / d > Math.cos(Math.min(Math.PI * 0.95, IV.half + Math.atan(s * 0.6 / d)));
};
function tickInstances(px, pz) {
  IV.px = px; IV.pz = pz;
  for (const E of INST) {
    const U = E.upgrade;
    if (U && !U.busy && !U.done && E.items.some((it) => Math.hypot(it.x - px, it.z - pz) < U.near)) { U.busy = true; U.run().catch(() => {}).finally(() => { U.busy = false; U.done = true; }); }
    // bản gốc chỉ khi còn ở gần; đi xa (> 1,5 × tầm nâng) trả về bản nhẹ — trước đây nâng rồi giữ mãi: 2 đèn lồng 80k
    // tam giác vẫn vẽ (cả bóng) khi người chơi ở cách 640 m (đo 2026-11-12: 160k tam giác / khung)
    if (U && U.done && E.hi) {
      const want = E.items.some((it) => Math.hypot(it.x - px, it.z - pz) < U.near * 1.5) ? E.hi : E.lo;
      if (E.sets !== want) { for (const { im } of E.sets) E.group.remove(im); for (const { im } of want) E.group.add(im); E.sets = want; E.lx = Infinity; }
    }
    if (!E.cull || Math.hypot(px - E.lx, pz - E.lz) < 20) continue;
    E.lx = px; E.lz = pz;
    const keep = [], far = [], sh = [];
    // bóng: camera bóng phủ ±45 m quanh người chơi → bản sao ngoài 50 m không đổ bóng (trước đây cả thế giới vào lượt bóng; 80 m → 50 m 2026-11-16)
    E.items.forEach((it, i) => { const d = Math.hypot(it.x - px, it.z - pz); if (d < E.cut && seen(it)) (E.far && d > E.farD ? far : keep).push(i); if (d < 50) sh.push(i); });
    const fill = (sets, list) => { for (const { im, all } of sets) {
      const dst = im.instanceMatrix.array;
      list.forEach((i, n) => dst.set(all.subarray(i * 16, i * 16 + 16), n * 16));
      im.count = list.length; im.visible = list.length > 0; im.instanceMatrix.needsUpdate = true;
    } };
    fill(E.sets, keep); if (E.far) fill(E.far, far); if (E.shadow) fill(E.shadow, sh);
  }
}

/**
 * Nhân bản tức thời có 2 mức chi tiết: gần dùng <id>.glb, xa dùng <id>.lod.glb.
 * Trả { group, update(px, pz) } — gọi update định kỳ (landmarks.update) để chia lại gần/xa.
 */
export async function instanceModelLod(parent, id, items, { fitKey = 'height', near = 45, nearSuffix = null } = {}) {
  // nearSuffix: bậc gần riêng (cityblocks.HOUSE_SPECS.near — nhà AAA a1/a2 .lod 13k giống bản gốc 80k; 2026-11-16)
  const nearLoad = async () => (nearSuffix && (await loadModel(`${id}.${nearSuffix}`))) || loadModel(id);
  const [gM, gF] = await Promise.all([nearLoad(), (await loadModel(`${id}.vc`)) || loadModel(`${id}.lod`)]); // gần: bản gốc (hoặc nearSuffix) · xa: .vc (không vỡ mảnh)
  const gN = gM || (hasLod(id) ? await loadModel(`${id}.mid`) : null);
  if (!gN || !items.length) return null;
  const build = (g) => {
    const root = g.scene; root.updateMatrixWorld(true);
    const { box, size } = sizeOf(root);
    const ref = fitKey === 'height' ? size.y : fitKey === 'width' ? size.x : Math.max(size.x, size.y, size.z);
    const center = box.getCenter(new THREE.Vector3());
    const meshes = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      // cùng lỗi buildInstanced: không bỏ rơi instanceMatrix của EXT_mesh_gpu_instancing
      const flat = flattenSources(o);
      const srcs = [flat ? new THREE.Matrix4() : (o.isInstancedMesh && o.instanceMatrix ? (() => { const m1 = new THREE.Matrix4(); o.getMatrixAt(0, m1); return m1.premultiply(o.matrixWorld); })() : o.matrixWorld.clone())];
      for (const local of srcs) {
        const im = new THREE.InstancedMesh(flat || o.geometry, o.material, items.length);
        im.castShadow = true; im.receiveShadow = true; im.count = 0; im.frustumCulled = false;
        meshes.push({ im, local });
      }
    });
    return { meshes, ref, center, minY: box.min.y };
  };
  // bậc rất xa .vc2 (2026-11-16): ngoài max(3 × near, 120 m) — dãy nhà vườn 8 khu / 11 nhà AAA đặt tay từng vẽ bản 9–13k ở mọi khoảng cách
  const gV = MODEL_FILES.has(`${id}.vc2`) ? await loadModel(`${id}.vc2`) : null;
  const N = build(gN), F = gF ? build(gF) : null, V = gV && gF ? build(gV) : null;
  const group = new THREE.Group();
  for (const m of N.meshes) group.add(m.im);
  if (F) for (const m of F.meshes) group.add(m.im);
  if (V) for (const m of V.meshes) { m.im.castShadow = false; group.add(m.im); }
  await warm(group);
  parent.add(group);
  const M = new THREE.Matrix4(), base = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();
  const write = (set, list) => {
    for (const { im, local } of set.meshes) {
      list.forEach((it, i) => {
        const k = it.s / (set.ref || 1);
        base.makeTranslation(-set.center.x, -set.minY, -set.center.z).premultiply(new THREE.Matrix4().makeScale(k, k, k));
        q.setFromAxisAngle(up, it.ry || 0);
        M.compose(P.set(it.x, it.y, it.z), q, one).multiply(base).multiply(local);
        im.setMatrixAt(i, M);
      });
      im.count = list.length; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    }
  };
  // null (không phải ''): lần đầu danh sách «gần» rỗng có khoá '' — so với '' sẽ bỏ qua lần ghi đầu,
  // mọi bản sao ở lại count 0 → cắt lát va chạm thấy 0 nhà (cả dãy phố đi xuyên được)
  let lastKey = null, lastPx = Infinity, lastPz = Infinity;
  const vfar = Math.max(near * 3, 120);
  // bậc từng bản sao: gần (< near) · vừa · rất xa (.vc2) · ẩn khi ngoài hình nón nhìn (seen — như viewInstances; trong near luôn vẽ)
  const update = (px, pz) => {
    lastPx = px; lastPz = pz;
    const nearL = [], farL = [], vL = [];
    items.forEach((it) => { const d = Math.hypot(it.x - px, it.z - pz); if (d < near || !F) nearL.push(it); else if (!Number.isFinite(px) || seen(it)) (V && d > vfar ? vL : farL).push(it); });
    const key = [nearL, farL, vL].map((l) => l.map((it) => items.indexOf(it)).join(',')).join('|');
    if (key === lastKey) return;
    lastKey = key;
    write(N, nearL); if (F) write(F, farL); if (V) write(V, vL);
  };
  LOD_ROWS.push(() => { if (Number.isFinite(lastPx)) update(lastPx, lastPz); }); // xoay camera: tính lại ngay (viewInstances)
  update(Infinity, Infinity);
  return { group, update };
}
