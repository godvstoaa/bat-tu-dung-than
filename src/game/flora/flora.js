// ============================================================================
//  FLORA · HỆ CỎ THẬT QUANH NGƯỜI CHƠI — createFlora() thay createGrassFX (fx-foliage.js:306).
//  CÙNG chữ ký, CÙNG giá trị trả (điểm móc 2 dòng ở world3d.js — scripts/flora-hooks.mjs):
//    createFlora(scene, { quality, sample, version })
//    → { mesh, flowers, get empty(), update(px, py, pz, t, vx, vz), setDensity(k), dispose(), stats() }
//  Thiết kế: docs/designs/CO-THAT-VA-NHAN-VAT-BLENDER-2026-11-25.md §5.
//    · miền xuyến bám người chơi; trường mật độ nướng tăng dần trên CPU (3–5 ms mỗi khung) từ bộ mẫu vùng;
//    · MỌI đặt / cull / tắt dần nằm trong vertex shader — không ghi instanceMatrix, update() không cấp phát;
//    · tối đa 8 lệnh vẽ (lawn ×3 · meadow ×2 + cỏ cao ×1 · thẻ ×1 · hoa ×1), 3 chương trình, 3 vật liệu;
//    · tâm miền C = trung điểm người chơi – camera (camera bắt ở onBeforeRender khung trước, vạc tối đa 12 m);
//    · gió dùng chung WIND của fx-foliage (một đồng hồ / một hướng với cây và nước).
//  Asset: GLB Blender (public/models/flora-*.glb) qua assets.loadModel; chưa có → hình + texture dựng sẵn
//  cùng tên node / thuộc tính (flora-standin.js). GLB xuất hiện giữa phiên → tự thay, không đổi mã.
//  Gỡ lỗi: window.__flora = { stats, setEnabled, rings, setLocalOwner, setTint } · ?noflora=1 → stub.
// ============================================================================
import * as THREE from 'three';
import { WIND } from '../fx-foliage.js';
import { seasonOf } from '../season.js';
import { lawnColourOf } from '../tienphu/lawn-turf.js'; // lá + thẻ đổi sắc về màu thảm tiên phủ đang đứng
import { loadModel } from '../assets.js';
import { mansionAt, mansionSolids, toLocal, waterParts } from '../mansions.js';
import { blockedStatic, platformTop } from '../obstacles.js';
import { tienCollision } from '../tienphu/plan.js';
import { CARD_ATLAS, CONTRACT_TRIS, FLOWER_ATLAS, FLOWER_RATE, SEASON_INDEX, SPECIES, TURF_MEAN_LINEAR, createFieldBaker, floraStub, layoutInstances, resolveRings } from './flora-core.js';
import { BLADE_VERTEX, CARD_SIZE, CARD_UV, CARD_VERTEX, FLORA_COMMON, FLOWER_SIZE, FLOWER_UV, FLOWER_VERTEX, FRAG_ALPHA_BOOST, FRAG_CARD_COMMON, FRAG_COLOR, FRAG_FLOWER_COLOR, FRAG_FLOWER_COMMON, FRAG_NORMAL, FRAG_VARY, HIDE, PATCH } from './flora-shaders.js';
import { standinNodes, standinTextures } from './flora-standin.js';
import { createZoneSampler } from './flora-zones.js';
import { thaoOn } from '../quanghoc/thao.js';

export const FLORA_VERSION = 'flora-1';
const GLB_IDS = ['flora-grass', 'flora-cards', 'flora-flowers'];
/** [node, loài, vòng, ẩn (gần, xa), biến thể] — 6 lệnh vẽ lá: 3 biến thể cỏ sân · 2 biến thể cỏ đồng · 1 khe cỏ cao */
const BLADES = [
  ['flora_lawn_0', SPECIES.LAWN, 'lawn', HIDE.lawn, 0], ['flora_lawn_1', SPECIES.LAWN, 'lawn', HIDE.lawn, 1], ['flora_lawn_2', SPECIES.LAWN, 'lawn', HIDE.lawn, 2],
  ['flora_meadow_0', SPECIES.MEADOW, 'meadow', HIDE.meadow, 0], ['flora_meadow_1', SPECIES.MEADOW, 'meadow', HIDE.meadow, 1],
  ['flora_tall_0', SPECIES.TALL, 'meadow', HIDE.tall, 2],
];
const CARD_NODES = ['flora_card_lawn', 'flora_card_meadow', 'flora_card_tall'], FLOWER_NODE = 'flora_card_flower';
const WANTED = new Set([...BLADES.map((b) => b[0]), ...CARD_NODES, FLOWER_NODE]);
const LAWN_LEVELS = 1; // 1 = mật độ cỏ sân cố định · 3 = reserve 3 tầng khe, bật thêm tầng khi camera thấp (applyCounts)
const CAM_CLAMP = 12; // vạc camera – người chơi tối đa 12 m
const CAM_MID = 0.32; // tâm miền C = người chơi + 32 % vector tới camera (lệch về người chơi: chỗ nhiều lá nhất là quanh chân)
const SEEDS = { lawn: 11, meadow: 23, cards: 37, flowers: 51 };
const SHARED = ['position', 'normal', 'uv', 'color']; // thuộc tính hình học gốc

const query = () => (typeof location !== 'undefined' && location.search) || '';
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Chuỗi mip THEO ĐỘ PHỦ cho atlas thẻ / hoa (alpha-test): GPU nộp mip với trọng số đều nên RGB của nét mỏng
 * trôi về màu dưới nền trong suốt (trình duyệt giải mã WebP khác máy đóng gói) → bù alpha làm thẻ xa hoá trắng.
 * Đọc pixel đã giải mã, mỗi cấp lấy màu trung bình có trọng số alpha → DataTexture riêng của hệ (nhả khi dispose).
 */
function coverageMips(tex) {
  const img = tex?.image;
  if (!tex?.isTexture || !img || !(img.width > 0) || tex.isCompressedTexture || Array.isArray(img)) return tex;
  try {
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    if (!ctx) return tex;
    ctx.drawImage(img, 0, 0);
    let w = cv.width, h = cv.height, data = new Uint8Array(ctx.getImageData(0, 0, w, h).data.buffer);
    const level0 = data, mips = [];
    while (w > 1 || h > 1) {
      const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), out = new Uint8Array(nw * nh * 4);
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
        let r = 0, g = 0, b = 0, a = 0;
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
          const sx = Math.min(w - 1, x * 2 + dx), sy = Math.min(h - 1, y * 2 + dy), i = (sy * w + sx) * 4, al = data[i + 3];
          r += data[i] * al; g += data[i + 1] * al; b += data[i + 2] * al; a += al;
        }
        const o = (y * nw + x) * 4;
        out[o + 3] = Math.round(a / 4);
        if (a > 0) { out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a); }
      }
      mips.push({ data: out, width: nw, height: nh }); data = out; w = nw; h = nh;
    }
    const t = new THREE.DataTexture(level0, cv.width, cv.height, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.mipmaps = mips; t.name = `${tex.name || 'atlas'}:mip-do-phu`;
    t.colorSpace = tex.colorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.anisotropy = tex.anisotropy;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  } catch (e) { return tex; }
}
/** áp mip theo độ phủ cho atlas của một vật liệu; texture mới do hệ tạo, texture dựng sẵn cũ được nhả */
function useCoverageMips(mat, owned) {
  const t = coverageMips(mat.map);
  if (t === mat.map) return;
  const old = mat.map;
  mat.map = t; owned.add(t);
  if (owned.has(old)) { owned.delete(old); old.dispose(); }
}

/** thuộc tính hình học theo hợp đồng asset: position · normal · uv · color(vec4); thiếu thì dựng (owned), COLOR_0 thiếu thì suy ra */
function attrsOf(src, kind, owned) {
  if (!src.getAttribute('normal')) src.computeVertexNormals();
  const pos = src.getAttribute('position'), n = pos.count;
  src.computeBoundingBox();
  const bb = src.boundingBox, h = Math.max(1e-4, bb.max.y - bb.min.y);
  let uv = src.getAttribute('uv');
  if (!uv) { const a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = 0.5; a[i * 2 + 1] = (pos.getY(i) - bb.min.y) / h; } uv = new THREE.BufferAttribute(a, 2); owned.add(uv); }
  let col = src.getAttribute('color');
  if (!col || col.itemSize !== 4) {
    const a = new Float32Array(n * 4), nr = src.getAttribute('normal');
    for (let i = 0; i < n; i++) {
      if (col && col.itemSize === 3) { a[i * 4] = col.getX(i); a[i * 4 + 1] = col.getY(i); a[i * 4 + 2] = col.getZ(i); }
      else if (kind !== 'blade') { a[i * 4] = nr.getY(i) > 0.8 ? 1 : 0; a[i * 4 + 1] = (pos.getY(i) - bb.min.y) / h; } // thẻ: nằm / đứng + tỉ lệ cao
      a[i * 4 + 3] = 1;
    }
    col = new THREE.BufferAttribute(a, 4); owned.add(col);
  }
  return { position: pos, normal: src.getAttribute('normal'), uv, color: col, index: src.getIndex(), h, y0: Math.max(0, bb.min.y) };
}
const fillVec4 = (attr, v) => { const a = attr.array; for (let i = 0; i < a.length; i += 4) { a[i] = v[0]; a[i + 1] = v[1]; a[i + 2] = v[2]; a[i + 3] = v[3]; } attr.needsUpdate = true; };

/**
 * Cỏ + hoa quanh người chơi (thay createGrassFX ở điểm gọi world3d.js).
 * @param scene cảnh ba chiều — mesh / flowers (THREE.Group) được thêm vào đây
 * @param o.quality 'low'|'mid'|'high' — low: vòng lá nhỏ quanh chân + thẻ + ít hoa (rất nhẹ), không cỏ đồng
 * @param o.sample (x, z) → [độ cao, mật độ 0..1, độ khô 0..1] của thế giới mở — hệ tự nhận thêm thảm cỏ biệt phủ / tiên phủ
 * @param o.version đổi giá trị khi chướng ngại thay đổi → nướng lại trường
 * @param o.tint [r, g, b] hệ số màu lá (khớp nền) — tuỳ chọn
 */
export function createFlora(scene, { quality = 'mid', sample, version = () => 0, tint = null } = {}) {
  if (/[?&]noflora=1/.test(query())) { // A/B: hệ tắt hẳn — cùng giá trị trả với stub
    const s = floraStub('noflora=1');
    if (typeof window !== 'undefined') window.__flora = { stub: true, stats: s.stats, setEnabled() {}, rings: null };
    return s;
  }
  if (!scene) return floraStub('no-scene');
  if (thaoOn()) return floraStub('quang-hoc'); // Quang Học › Thảo lo toàn bộ cỏ (?qh=off trả lại hệ này)
  const q = ['low', 'mid', 'high'].includes(quality) ? quality : 'mid';
  let R = resolveRings(q, CONTRACT_TRIS); // ngân sách vòng: trần tam giác theo bậc, cận trên hợp đồng asset
  const { res, size } = R.field;

  // --- hình + texture: dựng sẵn trước; GLB về thì thay
  const nodes = standinNodes(), textures = standinTextures();
  const owned = new Set(Object.values(textures)); // texture / thuộc tính do hệ tạo (nhả khi dispose / đổi sang GLB)
  for (const g of Object.values(nodes)) { for (const k of SHARED) owned.add(g.getAttribute(k)); if (g.index) owned.add(g.index); }
  const shared = new Set(); // thuộc tính GLB dùng chung qua assets.js — KHÔNG nhả
  let realNodes = [];

  // --- trường mật độ + bộ mẫu vùng (thế giới mở + biệt phủ / biệt thự + tiên phủ)
  const zones = createZoneSampler({
    sample: sample || (() => [0, 0, 0]),
    deps: {
      mansionAt, toLocal, mansionSolids, waterParts, tienCollision, skyY: 0, // tiên phủ vẽ ở hệ cục bộ (nhóm heaven y = 0), xem flora-zones.js › sampleZone
      platformTop: (x, z, y) => platformTop(x, z, y), // có y: nền trời / bục nhiều tầng
      blocked: (x, z, y) => blockedStatic(x, z, y), // không tính vòng chặn NPC — trường phải tất định
      lawnColour: lawnColourOf, // màu thảm tiên phủ đang đứng → đổi sắc lá + thẻ (lawn-turf.js)
    },
  });
  const baker = createFieldBaker({ res, size, sampleAt: zones.sample });
  const field = new THREE.DataTexture(baker.buf, res, res, THREE.RGBAFormat, THREE.FloatType); // shader đọc thẳng buffer của baker — không chép
  field.minFilter = field.magFilter = THREE.NearestFilter; field.generateMipmaps = false; field.needsUpdate = true;

  const U = {
    uField: { value: field }, uFieldOrigin: { value: new THREE.Vector2(1e6, 1e6) }, uFieldSize: { value: size }, uRes: { value: res },
    uCenter: { value: new THREE.Vector3() }, uPlayer: { value: new THREE.Vector3(1e6, 0, 1e6) }, uPlayerVel: { value: new THREE.Vector3() },
    uReady: { value: 0 }, uFlowerP: { value: 0.05 }, uSeason: { value: 1 },
    uT: WIND.uT, uDir: WIND.uDir, uGust: WIND.uGust, // gió dùng chung WIND-V2
    uTurf: { value: new THREE.Vector3(1, 1, 1) }, uTurfRef: { value: new THREE.Vector3(...TURF_MEAN_LINEAR) },
    uLawn: { value: new THREE.Vector3(...TURF_MEAN_LINEAR) }, uLawnK: { value: 0 }, // màu thảm tiên phủ đang đứng · độ mạnh (0 = thế giới mở, không đổi gì)
  };
  /** uniform atlas: kích thước texture thật × bố cục ô cơ sở (co theo tỉ lệ ảnh) */
  const atlasU = (base, w = base.w, h = base.h) => {
    const kx = w / base.w, ky = h / base.h; // co từng trục: bố cục ô kéo theo cỡ ảnh thật (thẻ 1024² · hoa 1152×640 hoặc 1024²)
    return { uAtlas: { value: new THREE.Vector4(w, h, base.cols, base.topY * ky) }, uCellSide: { value: new THREE.Vector2(base.side[0] * kx, base.side[1] * ky) }, uCellTop: { value: new THREE.Vector2(base.top[0] * kx, base.top[1] * ky) } };
  };
  const setAtlas = (target, base, tex) => { const w = tex?.image?.width, h = tex?.image?.height; if (w > 0 && h > 0) Object.assign(target, atlasU(base, w, h)); };
  const UC = { ...atlasU(CARD_ATLAS), uCardSize: { value: CARD_SIZE.map((s) => new THREE.Vector2(s[0], s[1])) } };
  const UF = { ...atlasU(FLOWER_ATLAS), uFlowerSize: { value: FLOWER_SIZE } };
  // màu lá khớp nền: ?floratint=r,g,b (hệ số nhân — A/B với nền cũ) · mặc định trung tính (tile cỏ thiết kế §4.4).
  // (Màu thảm tiên phủ là cơ chế RIÊNG: uLawn / uLawnK — xem update + flora-shaders.js › FRAG_LAWN)
  const qt = /[?&]floratint=([^&]+)/.exec(query());
  { const c = tint || (qt ? qt[1].split(',').map(Number) : null); if (c && c.length === 3 && c.every(Number.isFinite)) U.uTurf.value.set(c[0], c[1], c[2]); }

  // --- vật liệu: một cho mỗi chương trình, khoá chương trình cố định
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.blade, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  const cardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.card, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.92, metalness: 0 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.flower, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, metalness: 0 });
  const patchMat = (mat, { extra = null, uv = '', body, fCommon, fAlpha = '', fColor = FRAG_COLOR }, key) => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, extra || {});
      const v = sh.vertexShader.replace('#include <common>', `#include <common>\n${FLORA_COMMON}`).replace('#include <beginnormal_vertex>', body).replace('#include <begin_vertex>', 'vec3 transformed = gPos;');
      sh.vertexShader = uv ? v.replace('#include <uv_vertex>', `${uv}\n#include <uv_vertex>\n#ifdef USE_MAP\n\tvMapUv = g_uv;\n#endif`) : v;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\n${fCommon}`)
        .replace('#include <map_fragment>', `#include <map_fragment>\n${fAlpha}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${fColor}`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${FRAG_NORMAL}`);
    };
    mat.customProgramCacheKey = () => key;
  };
  patchMat(bladeMat, { body: BLADE_VERTEX, fCommon: FRAG_VARY, extra: { uLawnMix: { value: PATCH.lawnMixBlade }, uLawnFlat: { value: 0 } } }, 'flora-blade-v1');
  patchMat(cardMat, { extra: { ...UC, uLawnMix: { value: 1 }, uLawnFlat: { value: PATCH.lawnFlatCard } }, uv: CARD_UV, body: CARD_VERTEX, fCommon: FRAG_CARD_COMMON, fAlpha: FRAG_ALPHA_BOOST }, 'flora-card-v1'); // thẻ cỏ dại đổi sắc toàn bộ về màu thảm + kéo độ sáng về mức thảm
  useCoverageMips(cardMat, owned); useCoverageMips(flowerMat, owned); // atlas thẻ / hoa dựng sẵn: mip theo độ phủ
  patchMat(flowerMat, { extra: UF, uv: FLOWER_UV, body: FLOWER_VERTEX, fCommon: FRAG_FLOWER_COMMON, fAlpha: FRAG_ALPHA_BOOST, fColor: FRAG_FLOWER_COLOR }, 'flora-flower-v1');

  // --- nhóm ra cảnh: mesh (cỏ + thẻ) renderOrder 1 · flowers renderOrder 1.2 — như hệ cũ
  const group = new THREE.Group(); group.name = 'flora'; group.matrixAutoUpdate = false;
  const fgroup = new THREE.Group(); fgroup.name = 'flora:flowers'; fgroup.matrixAutoUpdate = false;
  const cam = new THREE.Vector3();
  let camAt = -1, tick = 0;
  const onBeforeRender = (_renderer, _scene, camera) => { // camera chính (bóng / bản đồ là camera trực giao)
    if (!camera?.isPerspectiveCamera) return;
    cam.copy(camera.position); camAt = tick;
  };

  // --- lưới: MỘT bộ đệm aInst mỗi loài, chia cho các lưới biến thể (lực chọn 3: mỗi biến thể 1/3 khe, không đè nhau)
  const parts = [];
  const addPart = (node, kind, mat, inst, spec, ringv, ring, cap, parent, order) => {
    const a = attrsOf(nodes[node], kind, owned), g = new THREE.InstancedBufferGeometry();
    for (const k of SHARED) g.setAttribute(k, a[k]);
    if (a.index) g.setIndex(a.index);
    g.setAttribute('aInst', inst);
    const n = a.position.count, s = new Float32Array(n * 4), r = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { s.set(spec, i * 4); r.set(ringv, i * 4); }
    g.setAttribute('aSpec', new THREE.BufferAttribute(s, 4)); g.setAttribute('aRing', new THREE.BufferAttribute(r, 4));
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = `flora:${node}`; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = kind !== 'flower';
    mesh.renderOrder = order; mesh.matrixAutoUpdate = false; mesh.onBeforeRender = onBeforeRender;
    parent.add(mesh);
    const p = { mesh, node, kind, ring, cap, base: 0, spec: [...spec], ringv: [...ringv], h: a.h, y0: a.y0 };
    parts.push(p);
    return p;
  };
  const ibs = {};
  for (const [node, species, key, hide, v] of BLADES) {
    const ring = R[key];
    if (!ring) continue; // bậc không có vòng này (low: không cỏ đồng)
    ibs[key] ||= new THREE.InstancedInterleavedBuffer(layoutInstances(ring.n, ring.area, SEEDS[key], { levels: key === 'lawn' ? LAWN_LEVELS : 1 }), 12); // bước 3 khe
    const src = nodes[node]; src.computeBoundingBox();
    const bb = src.boundingBox;
    addPart(node, 'blade', bladeMat, new THREE.InterleavedBufferAttribute(ibs[key], 4, v * 4), [species, v, bb.max.y - bb.min.y, Math.max(0, bb.min.y)], [ring.r, ring.area, hide[0], hide[1]], key, ring.per, group, 1);
  }
  if (R.cards) addPart(CARD_NODES[0], 'card', cardMat, new THREE.InstancedBufferAttribute(layoutInstances(R.cards.n, R.cards.area, SEEDS.cards), 4), [SPECIES.CARD_LAWN, 0, 1, 0.75], [R.cards.r, R.cards.area, 0, 0], 'cards', R.cards.n, group, 1);
  if (R.flowers) addPart(FLOWER_NODE, 'flower', flowerMat, new THREE.InstancedBufferAttribute(layoutInstances(R.flowers.n, R.flowers.area, SEEDS.flowers), 4), [SPECIES.FLOWER, 0, 1, 0.7], [R.flowers.r, R.flowers.area, HIDE.flower[0], HIDE.flower[1]], 'flowers', R.flowers.n, fgroup, 1.2);

  // --- số khe vẽ: setDensity + (tuỳ chọn) mật độ cỏ sân theo cao độ camera
  let densityK = 1, camK = 0;
  const refreshCounts = () => { for (const p of parts) { const r = R[p.ring]; p.base = r ? Math.min(p.kind === 'blade' ? r.per : r.n, p.cap) : 0; } };
  const applyCounts = () => {
    const lv = 1 + (LAWN_LEVELS - 1) * camK;
    for (const p of parts) p.mesh.geometry.instanceCount = Math.round((p.ring === 'lawn' ? (p.base / LAWN_LEVELS) * lv : p.base) * densityK);
  };

  // --- trạng thái
  let enabled = true, extVisible = true, empty = true, disposed = false, dirty = false, bakedOnce = false;
  let lastT = null, vx = 0, vz = 0, seasonAt = -1e9, lastVerCheck = 0, cX = 0, cZ = 0;
  const lawnAim = new THREE.Vector3(...TURF_MEAN_LINEAR); let lawnAt = -1e9, lawnOn = false; // màu thảm tiên phủ đang đứng (mục tiêu) — xem update
  const perf = { ms: 0, msMax: 0 };
  const syncVisible = () => { const vis = enabled && extVisible && !empty; if (group.visible !== vis) group.visible = vis; if (fgroup.visible !== vis) fgroup.visible = vis; };

  function update(px, py, pz, t, ivx = 0, ivz = 0, opt) {
    const t0 = performance.now();
    extVisible = !opt || opt.visible !== false;
    if (t !== lastT && Number.isFinite(px) && Number.isFinite(pz)) {
      tick++;
      const dt = lastT == null ? 0.016 : Math.min(0.25, Math.max(1e-3, t - lastT)); lastT = t;
      // vector vận tốc người chơi: lò xo hồi về 0 khi dừng (giữ công thức cũ)
      const tgx = Math.max(-8, Math.min(8, ivx)), tgz = Math.max(-8, Math.min(8, ivz)), k = 1 - Math.exp(-dt * 6);
      vx += (tgx - vx) * k; vz += (tgz - vz) * k;
      if (Math.abs(tgx) < 0.05 && Math.abs(tgz) < 0.05) { const d = Math.exp(-dt * 2.2); vx *= d; vz *= d; }
      U.uPlayerVel.value.set(vx, 0, vz);
      // tâm miền C = người chơi + CAM_MID × vector tới camera (camera của khung trước; không biết → lấy đúng chân người chơi)
      const known = camAt >= tick - 2;
      let ox = 0, oz = 0;
      if (known) { ox = cam.x - px; oz = cam.z - pz; const L = Math.hypot(ox, oz); if (L > CAM_CLAMP) { ox *= CAM_CLAMP / L; oz *= CAM_CLAMP / L; } }
      cX = px + ox * CAM_MID; cZ = pz + oz * CAM_MID;
      U.uCenter.value.set(cX, py, cZ); U.uPlayer.value.set(px, py, pz);
      if (LAWN_LEVELS > 1) { const ck = known ? sstep(2.4, 0.7, cam.y - py) : 0; if (Math.abs(ck - camK) > 0.02) { camK = ck; applyCounts(); } }
      if (t - seasonAt > 60) { seasonAt = t; const s = seasonOf(); U.uFlowerP.value = FLOWER_RATE[s] ?? 0.05; U.uSeason.value = SEASON_INDEX[s] ?? 1; }
      // lá + thẻ đổi sắc về màu thảm tiên phủ đang đứng, giữ độ sáng tương đối (flora-shaders.js › FRAG_LAWN; trước đây cỏ dại xanh đậmnh đậm
      // lấm tấm trên thảm phủ): hỏi mỗi 0,5 s (vào / ra phủ), chuyển mượt ~0,3 s. Thế giới mở: uLawnK = 0 → shader không đổi gì.
      if (t - lawnAt > 0.5) { lawnAt = t; const c = zones.lawnColour(px, pz); lawnOn = !!c; if (c) lawnAim.set(c[0], c[1], c[2]); else lawnAim.set(...TURF_MEAN_LINEAR); }
      if (U.uLawnK.value !== (lawnOn ? 1 : 0) || U.uLawn.value.distanceToSquared(lawnAim) > 1e-7) {
        const lk = Math.min(1, dt * 9); U.uLawnK.value += ((lawnOn ? 1 : 0) - U.uLawnK.value) * lk; U.uLawn.value.lerp(lawnAim, lk);
        if (Math.abs(U.uLawnK.value - (lawnOn ? 1 : 0)) < 2e-3 && U.uLawn.value.distanceToSquared(lawnAim) < 1e-6) { U.uLawnK.value = lawnOn ? 1 : 0; U.uLawn.value.copy(lawnAim); }
      }
      // nướng trường quanh C — lưới khoá toạ độ thế giới: đi lại chỉ nướng dải khối mới vào miền, thứ tự TỪ TÂM RA
      // NGOÀI (lá quanh chân có trước, thẻ xa có sau). Chưa có lá quanh chân thì ngân sách cao (nhảy xa: có sau ~2
      // khung), trong lúc đó trường cũ vẫn giữ; xong rồi mới về ngân sách thấp (cuốn chiếu — không giật khung).
      const now = performance.now(), b = baker.baked, need = needRadius();
      let stale = false;
      if (now - lastVerCheck > 1000) { lastVerCheck = now; stale = version() !== b.ver; }
      if (!baker.busy && (!bakedOnce || stale || dirty || baker.mustMove(cX, cZ))) { baker.start(cX, cZ, version()); dirty = false; }
      const ready = baker.radius >= need;
      baker.step(ready ? R.bakeMs[1] : Math.max(R.bakeMs[0], 12));
      if (baker.dirty) field.needsUpdate = true;
      if (baker.radius >= need && (!ready || baker.dirty)) {
        U.uFieldOrigin.value.set(b.ox, b.oz); U.uReady.value = 1; // gốc = GÓC TÂY BẮC của trường (b.ox) — không phải tâm x (b.cx)
        bakedOnce = true; empty = baker.covWithin(need) < 0.003; // quanh chân gần như không cỏ (phố lát đá) → không vẽ
        syncVisible();
      }
    }
    syncVisible();
    const ms = performance.now() - t0; perf.ms += (ms - perf.ms) * 0.02; if (ms > perf.msMax) perf.msMax = ms;
  }

  /**
   * GLB thật về: thay hình học / texture / cỡ theo tên node, tính lại ngân sách theo tam giác thật.
   * Node Blender mang extras «flora»: lá { species, variant, height (m) } · thẻ { species, cells, upright: [rộng, cao], flat }.
   * ⚠ Pipeline nén của asset (quantize chia toạ độ cho lũy thừa 2 nhưng giữ node đơn vị) làm toạ độ trong file
   * lệch tỉ lệ 2^k theo từng mesh — nên engine lấy tỉ lệ thật từ extras: lá về đúng cao độ khai báo, thẻ về đơn vị.
   */
  function useGltf(gs) {
    if (disposed) return;
    const found = new Map();
    for (const g of gs) if (g?.scene) g.scene.traverse((o) => { if (o.isMesh && o.geometry?.getAttribute('position') && WANTED.has(o.name) && !found.has(o.name)) found.set(o.name, o); });
    if (!found.size) return;
    const triOf = (o) => (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    const infoOf = (o) => { const m = [].concat(o.material || [])[0]; return m ? { map: m.map?.isTexture ? m.map : null, alphaTest: m.alphaTest || 0 } : null; };
    const boxOf = (o) => { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; return { w: Math.max(b.max.x - b.min.x, b.max.z - b.min.z), h: b.max.y - b.min.y }; };
    const meta = (o) => o?.userData?.flora || null;
    /** co position (bản float do hệ tạo, không đụng hình GLB dùng chung) */
    const scaled = (a, sx, sy, sz) => {
      const n = a.position.count, out = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { out[i * 3] = a.position.getX(i) * sx; out[i * 3 + 1] = a.position.getY(i) * sy; out[i * 3 + 2] = a.position.getZ(i) * sz; }
      const position = new THREE.BufferAttribute(out, 3); owned.add(position);
      return { ...a, position, h: a.h * sy, y0: a.y0 * sy };
    };
    const CARD_ORDER = ['flora_card_meadow', 'flora_card_lawn', 'flora_card_tall']; // một lưới cho 3 loài: lấy bản tỉ lệ gần vuông (0,42 × 0,48)
    const cardNode = CARD_ORDER.map((nm) => found.get(nm)).find(Boolean) || null, flowerNode = found.get(FLOWER_NODE) || null;
    // 1) hình học từng lưới
    for (const p of parts) {
      const o = p.kind === 'blade' ? found.get(p.node) : p.kind === 'card' ? cardNode : flowerNode;
      if (!o) continue;
      let a = attrsOf(o.geometry, p.kind === 'blade' ? 'blade' : 'card', owned);
      const m = meta(o);
      if (p.kind === 'blade' && m?.height > 0 && a.h > 0 && Math.abs(a.h / m.height - 1) > 0.02) { const k = m.height / a.h; a = scaled(a, k, k, k); }
      if (p.kind === 'card' && Array.isArray(m?.upright) && m.upright[0] > 0 && m.upright[1] > 0) a = scaled(a, 1 / m.upright[0], 1 / m.upright[1], 1 / m.upright[0]);
      if (p.kind === 'flower' && a.h > 0) { p.flowerSize = m?.height > 0 ? m.height : a.h; a = scaled(a, 1 / a.h, 1 / a.h, 1 / a.h); } // hình về cao 1, shader nhân uFlowerSize
      const g = p.mesh.geometry;
      g.dispose(); // nhả bộ đệm GPU của hình dựng sẵn (lưới tự đăng ký lại ở lượt vẽ sau)
      for (const k of SHARED) { if (owned.has(a[k])) owned.delete(a[k]); else shared.add(a[k]); g.setAttribute(k, a[k]); }
      if (a.index) { g.setIndex(a.index); if (!owned.has(a.index)) shared.add(a.index); } else g.setIndex(null);
      p.h = a.h; p.y0 = a.y0;
      if (p.kind === 'blade') { p.spec[2] = a.h; p.spec[3] = a.y0; }
      // đồng bộ độ dài aSpec / aRing với số đỉnh thật của GLB (lưới Blender có số đỉnh khác standin → tránh tràn bộ đệm WebGL làm biến mất cỏ cao / bụi)
      const nV = a.position.count;
      let aSpec = g.getAttribute('aSpec'), aRing = g.getAttribute('aRing');
      if (!aSpec || aSpec.count !== nV) { aSpec = new THREE.BufferAttribute(new Float32Array(nV * 4), 4); g.setAttribute('aSpec', aSpec); }
      if (!aRing || aRing.count !== nV) { aRing = new THREE.BufferAttribute(new Float32Array(nV * 4), 4); g.setAttribute('aRing', aRing); }
      fillVec4(aSpec, p.spec); fillVec4(aRing, p.ringv);
    }
    // 2) texture / alphaTest / cỡ / atlas
    const setMap = (mat, info) => { if (!info?.map || info.map === mat.map) return; const old = mat.map; mat.map = info.map; if (owned.has(old)) { owned.delete(old); old.dispose(); } };
    const blades = BLADES.map(([nm]) => found.get(nm)).filter(Boolean);
    if (blades.length) {
      const infos = blades.map(infoOf);
      setMap(bladeMat, infos.find((i) => i && i.map) || infos.find(Boolean));
      const at = Math.max(0, ...infos.map((i) => (i ? i.alphaTest : 0)));
      if ((bladeMat.alphaTest > 0) !== (at > 0)) { bladeMat.alphaTest = at || 0.45; bladeMat.needsUpdate = true; } // vật liệu Blender MASK → giữ cut-out
    }
    if (cardNode) {
      setMap(cardMat, infoOf(cardNode)); useCoverageMips(cardMat, owned); setAtlas(UC, CARD_ATLAS, cardMat.map);
      for (let i = 0; i < 3; i++) { // cỡ thẻ từng loài = kích thước thẻ đứng khai báo trong extras (thiếu → cỡ mặc định)
        const mw = meta(found.get(CARD_NODES[i]))?.upright;
        if (Array.isArray(mw) && mw[0] > 0 && mw[1] > 0) UC.uCardSize.value[i].set(Math.min(mw[0], 4), Math.min(Math.max(mw[1], 0.02), 4));
      }
    }
    if (flowerNode) { setMap(flowerMat, infoOf(flowerNode)); useCoverageMips(flowerMat, owned); setAtlas(UF, FLOWER_ATLAS, flowerMat.map); }
    { const fh = parts.find((pp) => pp.kind === 'flower')?.flowerSize; if (fh > 0) UF.uFlowerSize.value = Math.min(Math.max(fh, 0.05), 2); } // cao cụm hoa thật (met)
    // 3) ngân sách lại theo tam giác thật (loài chưa có GLB giữ cận hợp đồng)
    const mx = (re, d) => { let v = 0; for (const [nm, o] of found) if (re.test(nm)) v = Math.max(v, triOf(o)); return v || d; };
    R = resolveRings(q, { lawn: mx(/^flora_lawn_/, CONTRACT_TRIS.lawn[1]), meadow: mx(/^flora_meadow_/, CONTRACT_TRIS.meadow[1]), tall: mx(/^flora_tall_/, CONTRACT_TRIS.tall[1]), card: cardNode ? triOf(cardNode) : CONTRACT_TRIS.card, flower: flowerNode ? triOf(flowerNode) : CONTRACT_TRIS.flower });
    realNodes = [...found.keys()];
    refreshCounts(); applyCounts();
  }

  /** bán kính (m) quanh tâm trường phải nướng xong thì hệ mới vẽ: đủ vòng lá (hoặc thẻ hiện dần ở bậc low) + 1,5 m dự phòng */
  const needRadius = () => Math.max(8, R.meadow ? R.meadow.r : 0) + 1.5;

  function stats() {
    let calls = 0, tris = 0, instances = 0;
    const vis = enabled && extVisible && !empty;
    for (const p of parts) {
      const g = p.mesh.geometry, n = Math.min(g.instanceCount, g._maxInstanceCount ?? Infinity);
      if (!vis || !(n > 0)) continue;
      calls++; instances += n; tris += (n * (g.index ? g.index.count : g.attributes.position.count)) / 3;
    }
    const b = baker.baked, need = needRadius();
    return {
      version: FLORA_VERSION, quality: q, calls, tris: Math.round(tris), instances, budgetTris: R.tris,
      programs: new Set(parts.map((p) => p.mesh.material)).size, rings: R,
      field: { res, size, bakes: baker.stat.bakes, shifts: baker.stat.shifts, msLast: +baker.stat.msLast.toFixed(2), cov: +b.cov.toFixed(4), covNear: +baker.covWithin(need).toFixed(4),
        origin: [b.ox, b.oz], centre: [b.cx, b.cz], centreNow: [+cX.toFixed(1), +cZ.toFixed(1)], busy: baker.busy, radius: Number.isFinite(baker.radius) ? +baker.radius.toFixed(1) : null, need },
      perf: { updateMsEma: +perf.ms.toFixed(3), updateMsMax: +perf.msMax.toFixed(2) }, zones: zones.stats(),
      assets: { real: realNodes, standin: parts.map((p) => p.node).filter((n) => !realNodes.includes(n)) },
      enabled, empty, visible: group.visible,
    };
  }

  function dispose() {
    disposed = true;
    scene.remove(group, fgroup);
    for (const p of parts) {
      const g = p.mesh.geometry;
      for (const k of SHARED) if (shared.has(g.getAttribute(k))) g.deleteAttribute(k); // thuộc tính GLB dùng chung: không nhả
      if (g.index && shared.has(g.index)) g.setIndex(null);
      g.dispose();
    }
    bladeMat.dispose(); cardMat.dispose(); flowerMat.dispose(); field.dispose();
    for (const t of owned) t.dispose?.();
    for (const g of Object.values(nodes)) g.dispose();
    if (typeof window !== 'undefined' && window.__flora === api) delete window.__flora;
  }

  const api = {
    mesh: group, flowers: fgroup,
    get empty() { return empty; },
    update,
    setDensity(kk) { densityK = Math.max(0, Math.min(1, +kk || 0)); applyCounts(); },
    dispose, stats,
    setEnabled(b) { enabled = !!b; syncVisible(); },
    setLocalOwner(key) { zones.setLocalOwner(key); dirty = true; }, // trình dựng cỏ cục bộ của tiên phủ nhận quyền
    setTint(r, g, b) { U.uTurf.value.set(r, g, b); },
    get rings() { return R; },
    get enabled() { return enabled; },
    __dbg: { U, UC, UF, parts, mats: { blade: bladeMat, card: cardMat, flower: flowerMat }, baker, zones }, // gỡ lỗi (tools của agent engine) — không phải hợp đồng
  };
  refreshCounts(); applyCounts();
  scene.add(group, fgroup);
  syncVisible();
  if (typeof window !== 'undefined') window.__flora = api;
  Promise.all(GLB_IDS.map((id) => loadModel(id))).then(useGltf, () => {}); // thiếu file → null → giữ hình dựng sẵn
  return api;
}
