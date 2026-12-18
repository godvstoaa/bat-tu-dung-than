// ============================================================================
//  NỘI THẤT CỬA HÀNG 3D AAA (ĐỢT 2) — 8 KIỂU MẶT BẰNG × 16 NGHỀ × 62 LƯỚI BLENDER PBR + VFX SỐNG
//  - Nạp LƯỜI song song 2 gói Blender Cycles PBR (`shop-interior-aaa.glb` 30 lưới + `shop-props-aaa.glb` 32 lưới)
//    → 0 byte vào world boot, cache 1 lần, giữ nguyên 2 bộ atlas 1024² riêng biệt không đè UV.
//  - Xóa sạch tường trống & sàn chết: vách gỗ ốp ô gió (`sp_wall_panel_bay`), xà trần chạm (`sp_ceiling_truss`),
//    bảng treo đặc sản trên quầy (`sp_hanging_sign_rack`), cổng Nguyệt Môn (`sp_moon_arch`),
//    16 tổ hợp trưng bày nghề hoành tráng cao 2,3 m, bục kép Trấn Điếm, bình phong 3 cánh & đỉnh đồng cháy than.
//  - Hệ thống VFX trong nhà 1 draw-call (`updateShopVfx`): tàn lửa lò rèn/đỉnh đồng, khói trầm uốn lượn,
//    hơi trà/thuốc bốc nhẹ, bụi nắng lấp lánh và đèn lồng đung đưa nhẹ theo thời gian thực.
//  - Va chạm 1:1 đồng bộ (`ctx.solid`) — không chặn cửa, không đè bảng Chiêu công, giữ nguyên Region 11 (139/139).
// ============================================================================
import * as THREE from 'three';
import { loadModel } from './assets.js';
import { addGlow } from './lights.js';
import { tx, registerCanvasRedraw } from './i18n.js';
import { SHOP_TYPES, shopCatalogFor } from './items.js';
import { guaById } from './batquai.js';
import { populateShopCast } from './shop-cast.js';

const PACK_IDS = Object.freeze(['shop-interior-aaa', 'shop-props-aaa']);
const Q = Math.PI / 2;

// Kích thước chuẩn [width(X), height(Y), depth(Z)] đo trực tiếp từ Blender cho CẢ 62 LƯỚI
export const SHOP_ASSET_DIMS = Object.freeze({
  // --- Gói 1: shop-interior-aaa.glb (30 lưới) ---
  sh_counter_carved:       [2.54, 1.08, 0.92],
  sh_counter_lacquer:      [2.54, 1.09, 0.92],
  sh_counter_stone:        [2.54, 1.04, 0.92],
  sh_shelf_duobaoge:       [2.32, 2.42, 0.53],
  sh_shelf_apothecary:     [2.32, 2.34, 0.58],
  sh_display_pedestal:     [0.94, 0.77, 0.94],
  sh_forge_hearth:         [1.94, 2.59, 1.18],
  sh_anvil_quench:         [1.17, 0.95, 0.57],
  sh_potter_wheel:         [1.28, 1.16, 0.90],
  sh_carpenter_bench:      [2.05, 1.01, 0.90],
  sh_herb_mortar:          [1.44, 1.11, 0.77],
  sh_tea_roaster:          [1.59, 1.05, 0.90],
  sh_silk_loom:            [2.06, 2.10, 0.70],
  sh_lantern_rack:         [2.20, 2.29, 0.62],
  sh_calligraphy_table:    [2.02, 1.28, 1.06],
  sh_incense_shrine:       [1.82, 1.82, 0.74],
  sh_bank_vault:           [1.76, 1.24, 0.75],
  sh_saddle_rack:          [1.38, 1.63, 0.68],
  sh_goods_tea_caddies:    [0.66, 0.40, 0.38],
  sh_goods_herb_jars:      [0.64, 0.34, 0.40],
  sh_goods_incense_bundle: [0.62, 0.44, 0.40],
  sh_goods_wine_rack:      [1.62, 1.56, 0.56],
  sh_goods_pottery_set:    [0.76, 0.63, 0.45],
  sh_goods_scroll_barrel:  [0.48, 0.93, 0.48],
  sh_goods_jade_tray:      [0.66, 0.32, 0.42],
  sh_goods_weapon_stand:   [1.27, 1.08, 0.44],
  sh_goods_silk_bolts:     [0.76, 0.31, 0.51],
  sh_goods_flower_tier:    [1.32, 1.51, 0.62],
  sh_lantern_pendant:      [0.56, 0.86, 0.48],
  sh_banner_stand:         [0.68, 2.24, 0.44],
  // --- Gói 2: shop-props-aaa.glb (32 lưới — kiến trúc, gian nghề 2,3 m & 10 sản phẩm riêng) ---
  sp_moon_arch:            [5.58, 3.55, 0.42],
  sp_wall_panel_bay:       [2.66, 2.75, 0.20],
  sp_ceiling_truss:        [3.80, 0.82, 0.34],
  sp_floor_brazier:        [0.73, 0.89, 0.70],
  sp_wood_screen_tall:     [2.10, 2.05, 0.28],
  sp_hanging_sign_rack:    [2.76, 1.28, 0.16],
  sp_loren_armory_wall:    [2.50, 2.36, 0.58],
  sp_loren_grindstone:     [1.29, 1.25, 0.86],
  sp_duoc_drying_rack:     [2.32, 2.30, 0.64],
  sp_gom_kiln_shelf:       [2.40, 2.34, 0.64],
  sp_gom_dragon_urn:       [0.83, 1.30, 0.77],
  sp_moc_tool_cabinet:     [2.34, 2.26, 0.62],
  sp_tratrang_tea_wall:    [2.44, 2.36, 0.64],
  sp_thuhoa_scroll_rack:   [2.39, 2.34, 0.60],
  sp_den_chandelier:       [1.12, 1.68, 1.11],
  sp_hoavien_rockery:      [1.44, 1.39, 0.98],
  sp_phongthuy_altar:      [1.44, 1.66, 1.44],
  sp_huong_drying_frame:   [2.26, 2.26, 0.83],
  sp_tientrang_grille:     [2.62, 2.24, 0.52],
  sp_dichtram_cargo:       [2.05, 1.77, 0.77],
  sp_namon_archive:        [2.42, 2.34, 0.77],
  sp_may_mannequin:        [1.76, 1.96, 0.60],
  sp_item_abacus_scale:    [0.74, 0.44, 0.44],
  sp_item_bronze_bell:     [0.68, 0.84, 0.38],
  sp_item_jade_seal:       [0.62, 0.36, 0.44],
  sp_item_tea_box:         [0.75, 0.42, 0.49],
  sp_item_elixir_gourd:    [0.70, 0.58, 0.42],
  sp_item_ceramic_set:     [0.76, 0.58, 0.48],
  sp_item_silk_cushion:    [0.74, 0.44, 0.50],
  sp_item_wine_jar_set:    [0.82, 0.62, 0.54],
  sp_item_travel_kit:      [0.80, 0.52, 0.48],
  sp_item_wood_carving:    [0.74, 0.50, 0.46],
});

// ---------------------------------------------------------------------------
// Cache 2 gói GLB toàn cục (chỉ nạp 1 lần khi bước vào cửa hàng đầu tiên)
// Giữ riêng atlas/glow của từng gói để không lẫn UV giữa 2 texture 1024²!
// ---------------------------------------------------------------------------
let _packPromise = null;
const _PARTS = new Map();       // name -> { mesh, box, size, center, packId }
const _PACK_MATS = new Map();   // packId -> { atlas, glow }
const _TINT_MATS = new Map();   // `${packId}|${tint}` -> Material
const _GLOW_MATS = new Map();   // `${packId}|${glow}` -> Material

const isGlowMat = (m) => !!m && (m.name === 'ShopAAA_Glow' || m.name === 'ShopProps_Glow');

export function ensureShopPack() {
  if (_packPromise) return _packPromise;
  _packPromise = Promise.all(PACK_IDS.map((packId) => loadModel(packId).then((g) => {
    if (!g?.scene) return null;
    g.scene.updateMatrixWorld(true);
    let packAtlas = null;
    let packGlow = null;
    g.scene.traverse((o) => {
      if (!o.isMesh || !o.name) return;
      if (o.geometry) {
        o.geometry.userData.hqShared = true;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      }
      for (const m of [].concat(o.material || [])) {
        if (!m) continue;
        m.userData.hqShared = true;
        if (isGlowMat(m)) {
          packGlow = m;
          m.emissiveIntensity = Math.max(1.25, m.emissiveIntensity || 1.25);
          addGlow(m, { base: 1.15, night: 0.55, color: '#ffcb74' });
        } else if (!packAtlas) {
          packAtlas = m;
        }
      }
      const box = o.geometry.boundingBox.clone();
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      _PARTS.set(o.name, { mesh: o, box, size, center, packId });
    });
    _PACK_MATS.set(packId, { atlas: packAtlas, glow: packGlow });
    return packId;
  }).catch(() => null))).then(() => _PARTS);
  return _packPromise;
}

function getAtlasMat(packId, tintHex) {
  const base = _PACK_MATS.get(packId)?.atlas;
  if (!base) return null;
  if (!tintHex || tintHex === '#ffffff') return base;
  const key = `${packId}|${String(tintHex).toLowerCase()}`;
  if (_TINT_MATS.has(key)) return _TINT_MATS.get(key);
  if (_TINT_MATS.size >= 48) return base;
  const m = base.clone();
  // Trộn nhẹ 28% sắc đặc trưng của phường để giữ nguyên vân gỗ/gốm/đồng/lụa bake từ Cycles
  m.color = new THREE.Color('#ffffff').lerp(new THREE.Color(tintHex), 0.28);
  m.userData = { ...base.userData, hqShared: true };
  _TINT_MATS.set(key, m);
  return m;
}

function getGlowMat(packId, hex) {
  const base = _PACK_MATS.get(packId)?.glow;
  if (!base) return null;
  if (!hex) return base;
  const key = `${packId}|${String(hex).toLowerCase()}`;
  if (_GLOW_MATS.has(key)) return _GLOW_MATS.get(key);
  if (_GLOW_MATS.size >= 20) return base;
  const m = base.clone();
  m.color = new THREE.Color(hex).lerp(new THREE.Color('#fff1d2'), 0.45);
  m.emissive = new THREE.Color(hex);
  m.emissiveIntensity = 1.2;
  m.userData = { ...base.userData, hqShared: true };
  addGlow(m, { base: 1.1, night: 0.45, color: hex });
  _GLOW_MATS.set(key, m);
  return m;
}

function instantiatePart(name, { tint = null, glowHex = null, fitWidth = null, fitHeight = null, scale = 1, scaleX = null, scaleY = null, scaleZ = null } = {}) {
  const rec = _PARTS.get(name);
  if (!rec) return null;
  const { mesh, box, size, center, packId } = rec;
  let k = scale;
  if (fitWidth && size.x > 1e-4) k = fitWidth / size.x;
  else if (fitHeight && size.y > 1e-4) k = fitHeight / size.y;
  const kx = scaleX ?? k, ky = scaleY ?? k, kz = scaleZ ?? k;
  const atlas = getAtlasMat(packId, tint);
  const glow = getGlowMat(packId, glowHex);
  const mapM = (mm) => {
    if (!mm) return atlas || mm;
    if (isGlowMat(mm)) return glow || mm;
    return atlas || mm;
  };
  const mat = Array.isArray(mesh.material) ? mesh.material.map(mapM) : mapM(mesh.material);
  const out = new THREE.Mesh(mesh.geometry, mat);
  out.name = `inst_${name}`;
  out.scale.set(kx, ky, kz);
  out.position.set(-center.x * kx, -box.min.y * ky, -center.z * kz);
  out.castShadow = true;
  out.receiveShadow = true;
  return out;
}

/**
 * Đặt một vật thể từ bộ 62 lưới Blender (`shop-interior-aaa` / `shop-props-aaa`) vào phòng.
 * Va chạm `ctx.solid` được đăng ký ĐỒNG BỘ ngay lập tức theo kích thước chuẩn `SHOP_ASSET_DIMS`.
 */
export function placeShopAsset(ctx, name, {
  x = 0, y = 0, z = 0, ry = 0,
  scale = 1, scaleX = null, scaleY = null, scaleZ = null,
  fitWidth = null, fitHeight = null,
  tint = null, glowHex = null,
  parent = null, solid = false, solidShrink = 0.08,
} = {}) {
  const dims = SHOP_ASSET_DIMS[name] || [1, 1, 1];
  let k = scale;
  if (fitWidth && dims[0] > 0) k = fitWidth / dims[0];
  else if (fitHeight && dims[1] > 0) k = fitHeight / dims[1];
  const kx = scaleX ?? k, ky = scaleY ?? k, kz = scaleZ ?? k;
  const w = dims[0] * kx, h = dims[1] * ky, d = dims[2] * kz;
  if (solid && !parent) {
    ctx.solid(x, z, Math.max(0.18, w / 2 - solidShrink), Math.max(0.18, d / 2 - solidShrink), ry);
  }
  const anchor = new THREE.Group();
  anchor.name = `sa:${name}`;
  anchor.position.set(x, y, z);
  anchor.rotation.y = ry;
  (parent || ctx.g).add(anchor);

  const attach = () => {
    if (ctx.disposed) return;
    const m = instantiatePart(name, { tint, glowHex, fitWidth, fitHeight, scale, scaleX, scaleY, scaleZ });
    if (m) anchor.add(m);
  };
  if (_PARTS.has(name)) attach();
  else ensureShopPack().then(attach);
  return { anchor, w, h, d };
}

/** Đèn lồng lục giác điêu khắc treo trần (đung đưa nhẹ trong updateShopVfx!) */
export function placeShopPendant(ctx, x, y, z, power = 1, hex = '#e2a531') {
  const rodH = Math.max(0.2, ctx.H - y - 0.72);
  const rodMat = new THREE.MeshStandardMaterial({ color: '#2b1b12', roughness: 0.72 });
  ctx.own.push(rodMat);
  ctx.cyl(0.018, 0.018, rodH, rodMat, x, y + 0.72 + rodH / 2, z, false, 6);
  const res = placeShopAsset(ctx, 'sh_lantern_pendant', { x, y: y - 0.14, z, scale: 1.0, glowHex: hex });
  if (!ctx.swayAnchors) ctx.swayAnchors = [];
  ctx.swayAnchors.push({ anchor: res.anchor, phase: x * 0.7 + z * 0.5 });
  ctx.light(x, y + 0.15, z, power, hex);
}

// ---------------------------------------------------------------------------
// Hệ thống VFX trong nhà (1 draw-call THREE.Points + đung đưa đèn lồng, 0 GC mỗi khung)
// ---------------------------------------------------------------------------
let _VFX_TEX = null;
function getVfxParticleTex() {
  if (_VFX_TEX) return _VFX_TEX;
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 64;
  const g = cv.getContext('2d');
  if (g) {
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,244,218,0.72)');
    gr.addColorStop(0.75, 'rgba(255,220,170,0.18)');
    gr.addColorStop(1, 'rgba(255,220,170,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  _VFX_TEX = tex;
  return tex;
}

const VFX_COLORS = Object.freeze({
  embers: [1.0, 0.48, 0.12],
  smoke:  [0.86, 0.88, 0.94],
  steam:  [0.96, 0.95, 0.90],
  motes:  [1.0, 0.88, 0.58],
});

function createShopVfx(ctx, emitters, rnd) {
  if (!emitters.length) return null;
  const particles = [];
  for (const em of emitters) {
    const count = em.count || (em.kind === 'motes' ? 12 : 8);
    const col = VFX_COLORS[em.kind] || VFX_COLORS.motes;
    for (let i = 0; i < count; i++) {
      particles.push({
        em,
        phase: rnd(),
        age: rnd(),
        speed: em.kind === 'embers' ? 0.55 + rnd() * 0.45
             : em.kind === 'motes' ? 0.12 + rnd() * 0.14
             : 0.28 + rnd() * 0.22,
        spread: em.spread ?? (em.kind === 'motes' ? 3.2 : 0.28),
        rise: em.rise ?? (em.kind === 'embers' ? 1.55 : em.kind === 'motes' ? 0.7 : 1.15),
        angle: rnd() * Math.PI * 2,
        baseCol: col,
      });
    }
  }
  const n = particles.length;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const p = particles[i];
    pos[i * 3] = p.em.x;
    pos[i * 3 + 1] = p.em.y;
    pos[i * 3 + 2] = p.em.z;
    col[i * 3] = p.baseCol[0];
    col[i * 3 + 1] = p.baseCol[1];
    col[i * 3 + 2] = p.baseCol[2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.26,
    map: getVfxParticleTex(),
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'shop_vfx_points';
  points.frustumCulled = false;
  ctx.g.add(points);
  ctx.own.push(geo, mat);
  const vfx = { points, pos, col, particles, time: 0 };
  ctx.vfx = vfx;
  updateShopVfx(ctx, 0.016);
  return vfx;
}

/** Cập nhật hiệu ứng hạt sống động & đèn lồng đung đưa cho duy nhất phòng người chơi đang đứng */
export function updateShopVfx(ctx, dt = 0.016) {
  if (!ctx || ctx.disposed) return;
  const d = Math.min(0.08, Math.max(0.001, dt || 0.016));
  const vfx = ctx.vfx;
  if (vfx) {
    vfx.time += d;
    const { pos, col, particles, points } = vfx;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.age = (p.age + d * p.speed) % 1;
      const t = p.age;
      const em = p.em;
      const swirl = p.angle + vfx.time * (em.kind === 'embers' ? 2.4 : 0.9) + t * 3.1;
      const r = p.spread * (em.kind === 'motes' ? 1.0 : (0.25 + t * 0.95));
      if (em.kind === 'motes') {
        pos[i * 3]     = em.x + Math.cos(swirl * 0.5) * r;
        pos[i * 3 + 1] = em.y + Math.sin(vfx.time * 0.55 + p.phase * 6.28) * p.rise;
        pos[i * 3 + 2] = em.z + Math.sin(swirl * 0.45) * r;
      } else {
        pos[i * 3]     = em.x + Math.cos(swirl) * r;
        pos[i * 3 + 1] = em.y + t * p.rise;
        pos[i * 3 + 2] = em.z + Math.sin(swirl) * r;
      }
      const fade = em.kind === 'motes'
        ? (0.45 + 0.45 * Math.sin(vfx.time * 1.4 + p.phase * 6.28))
        : Math.sin(t * Math.PI);
      col[i * 3]     = p.baseCol[0] * fade;
      col[i * 3 + 1] = p.baseCol[1] * fade;
      col[i * 3 + 2] = p.baseCol[2] * fade;
    }
    points.geometry.attributes.position.needsUpdate = true;
    points.geometry.attributes.color.needsUpdate = true;
  }
  if (ctx.swayAnchors?.length) {
    const t = vfx ? vfx.time : performance.now() * 0.001;
    for (const s of ctx.swayAnchors) {
      s.anchor.rotation.z = Math.sin(t * 1.15 + s.phase) * 0.025;
      s.anchor.rotation.x = Math.cos(t * 0.85 + s.phase) * 0.015;
    }
  }
}

// ---------------------------------------------------------------------------
// Thảm dệt hoa văn cổ điển CanvasTexture (không còn hình chữ nhật một màu!)
// ---------------------------------------------------------------------------
const RUG_CACHE = new Map();
function wovenRugMat(motif, bgHex, borderHex, accentHex) {
  const key = `${motif}|${bgHex}|${borderHex}|${accentHex}`;
  if (RUG_CACHE.has(key)) return RUG_CACHE.get(key);
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const g = cv.getContext('2d');
  if (g) {
    g.fillStyle = bgHex;
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 0; y < 512; y += 6) g.fillRect(0, y, 512, 2);
    g.fillStyle = 'rgba(0,0,0,0.05)';
    for (let x = 0; x < 512; x += 8) g.fillRect(x, 0, 2, 512);
    g.strokeStyle = borderHex;
    g.lineWidth = 18;
    g.strokeRect(20, 20, 472, 472);
    g.strokeStyle = accentHex;
    g.lineWidth = 5;
    g.strokeRect(40, 40, 432, 432);
    g.strokeRect(54, 54, 404, 404);
    for (const [cx, cy] of [[68, 68], [444, 68], [68, 444], [444, 444]]) {
      g.strokeStyle = accentHex; g.lineWidth = 4;
      g.strokeRect(cx - 14, cy - 14, 28, 28);
      g.fillStyle = borderHex; g.fillRect(cx - 6, cy - 6, 12, 12);
    }
    const cx = 256, cy = 256;
    g.strokeStyle = accentHex; g.fillStyle = borderHex;
    if (motif === 'lotus') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.save(); g.translate(cx + Math.cos(a) * 64, cy + Math.sin(a) * 64); g.rotate(a);
        g.beginPath(); g.ellipse(0, 0, 40, 18, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore();
      }
      g.beginPath(); g.arc(cx, cy, 42, 0, Math.PI * 2); g.fillStyle = bgHex; g.fill(); g.lineWidth = 5; g.stroke();
    } else if (motif === 'bagua') {
      g.lineWidth = 6;
      g.beginPath();
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * 124, cy + Math.sin(a) * 124);
      }
      g.stroke();
      g.beginPath(); g.arc(cx, cy, 68, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(cx, cy, 32, 0, Math.PI * 2); g.fillStyle = borderHex; g.fill(); g.stroke();
    } else if (motif === 'lattice') {
      g.lineWidth = 3;
      for (let k = -3; k <= 3; k++) {
        g.beginPath(); g.moveTo(80, cy + k * 48); g.lineTo(432, cy + k * 48); g.stroke();
        g.beginPath(); g.moveTo(cx + k * 48, 80); g.lineTo(cx + k * 48, 432); g.stroke();
      }
      g.fillStyle = bgHex; g.fillRect(cx - 72, cy - 72, 144, 144);
      g.strokeStyle = accentHex; g.lineWidth = 6; g.strokeRect(cx - 72, cy - 72, 144, 144);
    } else if (motif === 'diamond') {
      for (const r of [140, 96, 52]) {
        g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.closePath();
        g.lineWidth = 5; g.stroke();
      }
    } else {
      g.lineWidth = 5;
      g.beginPath(); g.arc(cx, cy, 112, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(cx, cy, 84, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.beginPath(); g.arc(cx + Math.cos(a) * 98, cy + Math.sin(a) * 98, 22, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.94 });
  if (RUG_CACHE.size < 40) RUG_CACHE.set(key, mat);
  return mat;
}

// Câu đối cửa hàng tiếng Việt đúng từng nghề
const TRADE_COUPLETS = Object.freeze({
  moc:       [['Mộc nghệ tinh hoa', 'Gia phong bền vững'], ['Gỗ quý trăm năm', 'Mộng kín ngàn đời']],
  gom:       [['Lửa lò chín đêm', 'Men ngọc ngàn xuân'], ['Đất hóa trân châu', 'Gốm lưu thanh nhã']],
  den:       [['Hoa đăng rạng rỡ', 'Phúc lộc đầy nhà'], ['Ánh đèn ấm áp', 'Đêm hội sum vầy']],
  thuhoa:    [['Bút mực lưu phương', 'Sơn thủy hữu tình'], ['Thư hương truyền thế', 'Đức trạch trường tồn']],
  hoavien:   [['Tùng bách trường thanh', 'Hoa lan tỏa ngát'], ['Bốn mùa hoa nở', 'Tám hướng xuân về']],
  phongthuy: [['Tọa sơn hướng thủy', 'Tụ khí sinh tài'], ['Bát quái định phương', 'Ngũ hành hòa hợp']],
  huong:     [['Một nén trầm thơm', 'Tâm thanh ý tĩnh'], ['Hương tỏa tam giới', 'Phúc đến muôn nhà']],
  tratrang:  [['Xuân trà thanh khiết', 'Hậu vị ngọt sâu'], ['Nước suối pha trà', 'Hương lan đượm khách']],
  duoc:      [['Bách thảo hồi xuân', 'Tâm y cứu thế'], ['Dược liệu tinh thuần', 'Bình an trường thọ']],
  loren:     [['Bách luyện thành cương', 'Lửa hồng không tắt'], ['Đúc đồng rèn thép', 'Trấn trạch an gia']],
  tuu:       [['Rượu thơm đãi bạn', 'Tình đậm ngàn thu'], ['Hạ thổ mười năm', 'Khai vò nức phố']],
  tralau:    [['Thưởng trà nghe tích', 'Gác lại trần ai'], ['Ấm trà thơm ngát', 'Câu chuyện tri âm']],
  dichtram:  [['Tuấn mã băng đường', 'Thượng lộ bình an'], ['Tám cổng thông thương', 'Tin lành chóng tới']],
  namon:     [['An cư lạc nghiệp', 'Địa lợi nhân hòa'], ['Minh bạch sổ sách', 'Vững chãi cơ đồ']],
  tientrang: [['Tín nghĩa làm đầu', 'Tài lộc thông suốt'], ['Cân bạc phân minh', 'Giữ của an tâm']],
  may:       [['Tơ lụa mềm mây', 'Kim chỉ tinh hoa'], ['Gấm vóc xuân tươi', 'Áo đẹp đón lộc']],
});

const COUPLET_TEX_CACHE = new Map();
function tradeCoupletTex(text) {
  if (COUPLET_TEX_CACHE.has(text)) return COUPLET_TEX_CACHE.get(text);
  const cv = document.createElement('canvas');
  cv.width = 96; cv.height = 480;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const c = cv.getContext('2d');
  if (c) {
    registerCanvasRedraw(tex, (lang) => {
      const label = tx(text, lang);
      c.fillStyle = '#8b1e16';
      c.fillRect(0, 0, 96, 480);
      c.strokeStyle = '#dca93f';
      c.lineWidth = 6;
      c.strokeRect(6, 6, 84, 468);
      c.fillStyle = '#f5d97a';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const parts = lang === 'zh' ? [...label.replace(/\s+/g, '')] : label.split(' ');
      const sz = lang === 'zh'
        ? Math.min(34, Math.floor(420 / Math.max(1, parts.length) * 0.72))
        : Math.min(22, Math.floor(420 / Math.max(1, parts.length) * 0.68));
      c.font = `bold ${sz}px serif`;
      parts.forEach((wd, k) => c.fillText(wd, 48, (460 / (parts.length + 1)) * (k + 1) + 10, 76));
    });
  }
  if (COUPLET_TEX_CACHE.size < 80) COUPLET_TEX_CACHE.set(text, tex);
  return tex;
}

// ---------------------------------------------------------------------------
// Cấu hình đồ đạc, gian trưng bày 2,3 m, trạm nghề 3D & vật phẩm kể chuyện cho CẢ 16 NGHỀ
// ---------------------------------------------------------------------------
export const TRADE_INTERIOR_CONFIG = Object.freeze({
  moc: {
    counters: ['sh_counter_carved', 'sh_counter_lacquer'],
    shelf: 'sp_moc_tool_cabinet',
    backShelf2: 'sh_shelf_duobaoge',
    station1: { mesh: 'sh_carpenter_bench', name: 'Bàn bào & đục mộng gỗ' },
    station2: { mesh: 'sp_moc_tool_cabinet', name: 'Tủ dụng cụ & ván gỗ quý' },
    gallery: 'sp_moc_tool_cabinet',
    accentProp: 'sp_wood_screen_tall',
    cornerProp: 'sp_gom_dragon_urn',
    goods: 'sp_item_wood_carving',
    rugs: [['#6d2c20', '#96472c', '#dfba67'], ['#394e3f', '#526f55', '#d9bf78']],
    motif: 'lattice',
    lampHex: '#e2a531',
    vfxKind: 'motes',
  },
  gom: {
    counters: ['sh_counter_stone', 'sh_counter_carved'],
    shelf: 'sp_gom_kiln_shelf',
    backShelf2: 'sh_shelf_duobaoge',
    station1: { mesh: 'sh_potter_wheel', name: 'Bàn xoay chuốt gốm' },
    station2: { mesh: 'sp_gom_kiln_shelf', name: 'Kệ 14 món gốm ra lò' },
    gallery: 'sp_gom_kiln_shelf',
    accentProp: 'sp_gom_dragon_urn',
    cornerProp: 'sp_wood_screen_tall',
    goods: 'sp_item_ceramic_set',
    rugs: [['#354d5e', '#4f6d82', '#d7c598'], ['#6b4b32', '#8f6948', '#e0c688']],
    motif: 'cloud',
    lampHex: '#e8b35a',
    vfxKind: 'motes',
  },
  den: {
    counters: ['sh_counter_lacquer', 'sh_counter_carved'],
    shelf: 'sh_lantern_rack',
    backShelf2: 'sh_shelf_duobaoge',
    station1: { mesh: 'sh_lantern_rack', name: 'Giá phất lụa & treo cung đăng' },
    station2: { mesh: 'sh_silk_loom', name: 'Khung chọn lụa xuyên sáng' },
    gallery: 'sp_den_chandelier',
    accentProp: 'sp_den_chandelier',
    cornerProp: 'sp_floor_brazier',
    goods: 'sh_lantern_pendant',
    rugs: [['#7f241c', '#a93b2a', '#f0c667'], ['#6b3622', '#954f2f', '#ebb95b']],
    motif: 'lotus',
    lampHex: '#e05832',
    vfxKind: 'embers',
  },
  thuhoa: {
    counters: ['sh_counter_carved', 'sh_counter_lacquer'],
    shelf: 'sp_thuhoa_scroll_rack',
    backShelf2: 'sh_shelf_duobaoge',
    station1: { mesh: 'sh_calligraphy_table', name: 'Bàn bồi tranh & mài mực' },
    station2: { mesh: 'sp_thuhoa_scroll_rack', name: 'Giá treo tranh cuộn & cổ thư' },
    gallery: 'sp_thuhoa_scroll_rack',
    accentProp: 'sp_wood_screen_tall',
    cornerProp: 'sp_gom_dragon_urn',
    goods: 'sh_goods_scroll_barrel',
    rugs: [['#3f4b54', '#5c6c78', '#d6c396'], ['#5b4636', '#7a614b', '#ddc898']],
    motif: 'scroll',
    lampHex: '#e5be6a',
    vfxKind: 'motes',
  },
  hoavien: {
    counters: ['sh_counter_stone', 'sh_counter_carved'],
    shelf: 'sh_goods_flower_tier',
    backShelf2: 'sh_shelf_duobaoge',
    station1: { mesh: 'sh_goods_flower_tier', name: 'Giàn uốn tùng & địa lan' },
    station2: { mesh: 'sh_potter_wheel', name: 'Bàn trộn đất & ghép chậu' },
    gallery: 'sp_hoavien_rockery',
    accentProp: 'sp_hoavien_rockery',
    cornerProp: 'sp_gom_dragon_urn',
    goods: 'sh_goods_flower_tier',
    rugs: [['#33503b', '#4d7356', '#d8ca8c'], ['#4c5938', '#68794d', '#dfd094']],
    motif: 'lotus',
    lampHex: '#e6c26e',
    vfxKind: 'steam',
  },
  phongthuy: {
    counters: ['sh_counter_lacquer', 'sh_counter_carved'],
    shelf: 'sh_shelf_duobaoge',
    backShelf2: 'sp_thuhoa_scroll_rack',
    station1: { mesh: 'sp_phongthuy_altar', name: 'Hồn Thiên Nghi & đàn Bát Quái' },
    station2: { mesh: 'sh_incense_shrine', name: 'Án kiểm định pháp khí & trầm' },
    gallery: 'sp_phongthuy_altar',
    accentProp: 'sp_wood_screen_tall',
    cornerProp: 'sp_floor_brazier',
    goods: 'sh_goods_jade_tray',
    rugs: [['#4d2b3f', '#6f425b', '#e0be68'], ['#2f3f52', '#475e78', '#dfc171']],
    motif: 'bagua',
    lampHex: '#e3b453',
    vfxKind: 'smoke',
  },
  huong: {
    counters: ['sh_counter_lacquer', 'sh_counter_carved'],
    shelf: 'sp_huong_drying_frame',
    backShelf2: 'sh_shelf_apothecary',
    station1: { mesh: 'sh_incense_shrine', name: 'Hương án xông trầm & se hương' },
    station2: { mesh: 'sp_huong_drying_frame', name: 'Giàn phơi bó hương & trầm tốc' },
    gallery: 'sp_huong_drying_frame',
    accentProp: 'sp_floor_brazier',
    cornerProp: 'sp_wood_screen_tall',
    goods: 'sh_goods_incense_bundle',
    rugs: [['#6d251d', '#93392b', '#e3bd64'], ['#563422', '#784b34', '#d9b468']],
    motif: 'cloud',
    lampHex: '#dd7b36',
    vfxKind: 'smoke',
  },
  tratrang: {
    counters: ['sh_counter_carved', 'sh_counter_lacquer'],
    shelf: 'sp_tratrang_tea_wall',
    backShelf2: 'sh_shelf_duobaoge',
    station1: { mesh: 'sh_tea_roaster', name: 'Lò sao trà chảo gang' },
    station2: { mesh: 'sp_tratrang_tea_wall', name: 'Tủ 12 hũ danh trà & bánh Phổ Nhĩ' },
    gallery: 'sp_tratrang_tea_wall',
    accentProp: 'sp_wood_screen_tall',
    cornerProp: 'sp_gom_dragon_urn',
    goods: 'sp_item_tea_box',
    rugs: [['#385240', '#507259', '#dec683'], ['#5c4e31', '#7d6c47', '#e2cc8c']],
    motif: 'lotus',
    lampHex: '#e0b355',
    vfxKind: 'steam',
  },
  duoc: {
    counters: ['sh_counter_carved', 'sh_counter_stone'],
    shelf: 'sh_shelf_apothecary',
    backShelf2: 'sp_duoc_drying_rack',
    station1: { mesh: 'sh_herb_mortar', name: 'Bàn thuyền tán & bào chế dược' },
    station2: { mesh: 'sp_duoc_drying_rack', name: 'Giàn phơi thảo mộc & siêu sắc thuốc' },
    gallery: 'sp_duoc_drying_rack',
    accentProp: 'sp_wood_screen_tall',
    cornerProp: 'sp_gom_dragon_urn',
    goods: 'sp_item_elixir_gourd',
    rugs: [['#495239', '#65704f', '#d7c384'], ['#5e4332', '#7d5b44', '#dcc289']],
    motif: 'lattice',
    lampHex: '#dfb25c',
    vfxKind: 'steam',
  },
  loren: {
    counters: ['sh_counter_stone', 'sh_counter_carved'],
    shelf: 'sp_loren_armory_wall',
    backShelf2: 'sh_goods_weapon_stand',
    station1: { mesh: 'sh_forge_hearth', name: 'Lò than hồng nung thép' },
    station2: { mesh: 'sp_loren_armory_wall', name: 'Tường binh khí khiên đồng & kích dài' },
    gallery: 'sp_loren_armory_wall',
    accentProp: 'sp_loren_grindstone',
    cornerProp: 'sh_anvil_quench',
    goods: 'sp_item_bronze_bell',
    rugs: [['#4d382e', '#6d4f40', '#d49e4b'], ['#3d3d42', '#5b5b63', '#c89b52']],
    motif: 'diamond',
    lampHex: '#e67832',
    vfxKind: 'embers',
  },
  tuu: {
    counters: ['sh_counter_lacquer', 'sh_counter_carved'],
    shelf: 'sh_goods_wine_rack',
    backShelf2: 'sh_goods_wine_rack',
    station1: { mesh: 'sh_goods_wine_rack', name: 'Kệ ủ vò rượu hạ thổ' },
    station2: { mesh: 'sh_tea_roaster', name: 'Bếp hâm rượu nóng' },
    gallery: 'sh_goods_wine_rack',
    accentProp: 'sp_floor_brazier',
    cornerProp: 'sp_gom_dragon_urn',
    goods: 'sp_item_wine_jar_set',
    rugs: [['#76261d', '#9c3a2b', '#e6be62'], ['#5d3122', '#824632', '#dfb664']],
    motif: 'cloud',
    lampHex: '#dc5d2c',
    vfxKind: 'embers',
  },
  tralau: {
    counters: ['sh_counter_carved', 'sh_counter_lacquer'],
    shelf: 'sp_tratrang_tea_wall',
    backShelf2: 'sh_shelf_duobaoge',
    station1: { mesh: 'sh_tea_roaster', name: 'Bếp phong lô pha trà bản lâu' },
    station2: { mesh: 'sh_calligraphy_table', name: 'Án soạn tích thuyết thư' },
    gallery: 'sp_tratrang_tea_wall',
    accentProp: 'sp_hoavien_rockery',
    cornerProp: 'sp_gom_dragon_urn',
    goods: 'sp_item_tea_box',
    rugs: [['#375248', '#4f7264', '#dec787'], ['#5a4932', '#7c6647', '#e0c78b']],
    motif: 'lotus',
    lampHex: '#e2b658',
    vfxKind: 'steam',
  },
  dichtram: {
    counters: ['sh_counter_stone', 'sh_counter_carved'],
    shelf: 'sp_dichtram_cargo',
    backShelf2: 'sh_shelf_duobaoge',
    station1: { mesh: 'sh_saddle_rack', name: 'Giá yên cương & đèn bão kỵ mã' },
    station2: { mesh: 'sp_dichtram_cargo', name: 'Kho rương ký gửi & biển chỉ đường' },
    gallery: 'sp_dichtram_cargo',
    accentProp: 'sh_bank_vault',
    cornerProp: 'sp_floor_brazier',
    goods: 'sp_item_travel_kit',
    rugs: [['#58422e', '#7a5c41', '#dcb868'], ['#3d4a57', '#58697a', '#d4bb7c']],
    motif: 'diamond',
    lampHex: '#e09b44',
    vfxKind: 'embers',
  },
  namon: {
    counters: ['sh_counter_lacquer', 'sh_counter_stone'],
    shelf: 'sp_namon_archive',
    backShelf2: 'sh_shelf_apothecary',
    station1: { mesh: 'sh_calligraphy_table', name: 'Án thư địa bạ & dấu chu sa' },
    station2: { mesh: 'sp_namon_archive', name: 'Tủ hồ sơ khế ước 20 ngăn' },
    gallery: 'sp_namon_archive',
    accentProp: 'sp_wood_screen_tall',
    cornerProp: 'sp_gom_dragon_urn',
    goods: 'sp_item_jade_seal',
    rugs: [['#72241c', '#963529', '#e6c064'], ['#46382b', '#66523f', '#dab96e']],
    motif: 'bagua',
    lampHex: '#e4b34e',
    vfxKind: 'motes',
  },
  tientrang: {
    counters: ['sh_counter_lacquer', 'sh_counter_stone'],
    shelf: 'sp_tientrang_grille',
    backShelf2: 'sh_shelf_duobaoge',
    station1: { mesh: 'sp_tientrang_grille', name: 'Song đồng giao dịch & cân bạc nén' },
    station2: { mesh: 'sh_bank_vault', name: 'Rương ngân khố đai sắt khóa đồng' },
    gallery: 'sp_tientrang_grille',
    accentProp: 'sp_wood_screen_tall',
    cornerProp: 'sp_floor_brazier',
    goods: 'sp_item_abacus_scale',
    rugs: [['#634622', '#8a6232', '#ecc86c'], ['#6c291f', '#923d2d', '#e8c468']],
    motif: 'diamond',
    lampHex: '#e8bd54',
    vfxKind: 'embers',
  },
  may: {
    counters: ['sh_counter_carved', 'sh_counter_lacquer'],
    shelf: 'sh_shelf_duobaoge',
    backShelf2: 'sp_may_mannequin',
    station1: { mesh: 'sp_may_mannequin', name: 'Giá ma-nơ-canh áo gấm thêu tay' },
    station2: { mesh: 'sh_calligraphy_table', name: 'Bàn cắt rập & thêu chỉ tơ vàng' },
    gallery: 'sp_may_mannequin',
    accentProp: 'sp_wood_screen_tall',
    cornerProp: 'sp_gom_dragon_urn',
    goods: 'sp_item_silk_cushion',
    rugs: [['#682b3b', '#8d3e52', '#e4c274'], ['#39535c', '#507480', '#e0c784']],
    motif: 'lotus',
    lampHex: '#e4a85a',
    vfxKind: 'motes',
  },
});

// 8 kiểu mặt bằng kiến trúc khác nhau rõ rệt — bảo đảm 2 tiệm cùng loại kế bên mang hồn riêng!
export const SHOP_ARCHETYPES = Object.freeze([
  'classic_axis',
  'L_gallery',
  'courtyard_island',
  'workshop_front',
  'salon_parlor',
  'double_bay',
  'arch_sanctuary',
  'corner_bazaar',
]);

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}
function seeded(key) {
  let a = hashStr(key) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length) % arr.length];

/** Kiểm tra 1 vị trí sàn cục bộ (lx, lz) có đụng vật cản / cửa / khu chức năng không */
function isSpotClear(ctx, r, lx, lz, radius = 0.85, { hiring = false, type = 'moc', dine = false } = {}) {
  const { hw, hd } = ctx;
  if (Math.abs(lx) > hw - 0.85 || lz < -hd + 1.1 || lz > hd - 1.3) return false;
  // Giữ lối cửa chính rộng thoáng tuyệt đối
  if (Math.abs(lx) < 2.35 && lz > hd - 3.1) return false;
  // Giữ bảng Chiêu công vách trái & xe goòng Lò Rèn vách phải
  if (hiring && lx < -hw + 3.2 && lz > hd - 4.8) return false;
  if (type === 'loren' && lx > hw - 4.9 && lz > hd - 4.9) return false;
  if ((type === 'tuu' || type === 'dichtram' || type === 'namon') && lx > hw - 2.6 && lz > hd - 4.7) return false;
  // Bảo toàn gian ngăn vách trái Tửu Lâu & lò trà Trà Lâu cho Region 11
  if (type === 'tuu' && lx < -hw + 3.0 && lz > -5.5) return false;
  if (type === 'tralau' && lx < -2.6 && lz < -hd + 3.6) return false;
  // Bảo toàn 2 tượng sư tử & bảng nhà rao bán của Nha Môn
  if (type === 'namon' && lx < -hw + 2.6 && lz > -2.5 && lz < 3.2) return false;
  if (type === 'namon' && lz > hd - 3.3 && Math.abs(lx) > 2.2) return false;
  // Bảo toàn la bàn Phong Thủy & khung lụa Tiệm May
  if (type === 'phongthuy' && lx < -hw + 3.4 && lz > 0.6 && lz < hd - 2.0) return false;
  if (type === 'may' && lx < -hw + 2.4 && lz > -hd + 3.0 && lz < -hd + 9.2) return false;
  if (dine && Math.abs(lx) < 2.2 && lz > -1.0) return false;

  const wx = r.origin.x + lx, wz = r.origin.z + lz;
  for (const so of ctx.solids) {
    const dx = wx - so.x, dz = wz - so.z;
    const ry = so.ry || 0;
    const c = ry ? Math.cos(-ry) : 1;
    const sn = ry ? Math.sin(-ry) : 0;
    const rx = dx * c - dz * sn;
    const rz = dx * sn + dz * c;
    if (Math.abs(rx) < so.hw + radius && Math.abs(rz) < so.hd + radius) return false;
  }
  return true;
}

/**
 * Dựng toàn bộ kiến trúc, gian trưng bày 62 lưới Blender PBR & VFX sống động cho một cửa hàng.
 * Trả về metadata `{ archetype, catalog, cz, counterX, guaInfo }` để caller nối thêm dịch vụ / job / bàn ăn.
 */
export function buildShopAAA(ctx, r, helpers) {
  const { shell, buildItem, furn, tableSet, flowerStand, frontArt, sideArt, roomDir, isWorkArea, hiring } = helpers;
  const s = r.shop;
  const type = r.type;
  const T = SHOP_TYPES[type] || SHOP_TYPES.moc;
  const cfg = TRADE_INTERIOR_CONFIG[type] || TRADE_INTERIOR_CONFIG.moc;
  const { W, D, H, hw, hd } = ctx;
  const rnd = seeded(`aaa|${r.key}|${s.k}`);
  const catalog = shopCatalogFor(s);
  const guaInfo = guaById(s.g) || guaById('li');
  const dine = type === 'tuu' || type === 'tralau';
  const vfxEmitters = [];

  // 1. Chọn 1 trong 8 kiểu mặt bằng theo shop.k (dùng kết hợp hash để không trùng dãy)
  const archIdx = dine
    ? (s.k % 2 === 0 ? 0 : 4)
    : (hashStr(`arch2|${s.k}|${type}`) % SHOP_ARCHETYPES.length);
  const archetype = SHOP_ARCHETYPES[archIdx];
  ctx.shopArchetype = archetype;
  ctx.shopCatalog = catalog;

  // 2. Vỏ phòng: sắc tường biến thiên mềm theo phường & tiệm, sàn hài hòa, câu đối nghề riêng
  const wc = new THREE.Color(T.wall);
  wc.offsetHSL((rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.14, (rnd() - 0.5) * 0.22);
  const floorOpt = rnd() < 0.58 ? T.floor : pick(rnd, ['wood', 'dark', 'stone']);
  const colStyle = pick(rnd, ['wood', 'lacquer', 'dark']);
  shell(ctx, {
    wall: `#${wc.getHexString()}`,
    floor: floorOpt,
    plaque: s.name.toUpperCase(),
    columnStyle: colStyle,
    skipDefaultCouplets: true,
  });

  // Câu đối tiếng Việt đúng từng nghề hai bên cửa ra vào
  const cpPool = TRADE_COUPLETS[type] || TRADE_COUPLETS.moc;
  const cpPair = cpPool[(s.k + Math.floor(rnd() * cpPool.length)) % cpPool.length];
  for (let k = 0; k < 2; k++) {
    const sx = k === 0 ? -1 : 1;
    const mat = new THREE.MeshStandardMaterial({ map: tradeCoupletTex(cpPair[k]), roughness: 0.72 });
    ctx.own.push(mat);
    ctx.plane(0.46, 2.55, mat, sx * 1.92, 1.95, hd - 0.28, Math.PI);
  }

  // 2b. KIẾN TRÚC NỘI THẤT THẬT: Vách ốp gỗ chạm + ô gió (`sp_wall_panel_bay`) & Xà trần chạm (`sp_ceiling_truss`)
  //     → Xóa sạch hoàn toàn mảng tường trống đơn sắc và khoảng trần cao trống trải!
  const counterTint = catalog.terroir.accent;
  const panelHeight = Math.min(2.75, H - 1.35);
  const panelScaleY = panelHeight / 2.75;
  const skipLeftPanel = (z) => {
    if (hiring && z > hd - 4.7) return true;
    if (type === 'dichtram' && z >= -3.1 && z <= 1.9) return true;
    if (type === 'namon' && z >= -2.6 && z <= 3.3) return true;
    if (type === 'tuu' && z >= -5.2) return true;
    if (type === 'may' && z >= -hd + 2.8 && z <= -hd + 9.4) return true;
    return false;
  };
  const skipRightPanel = (z) => {
    if ((type === 'tuu' || type === 'dichtram' || type === 'namon') && z > hd - 4.7) return true;
    if (type === 'loren' && z > hd - 4.7) return true;
    return false;
  };
  for (let z = -hd + 2.55; z <= hd - 2.35; z += 3.05) {
    if (!skipLeftPanel(z)) {
      placeShopAsset(ctx, 'sp_wall_panel_bay', {
        x: -hw + 0.30, y: 0, z, ry: Q,
        scaleX: 1.0, scaleY: panelScaleY, scaleZ: 1.0,
        tint: counterTint, solid: false,
      });
    }
    if (!skipRightPanel(z)) {
      placeShopAsset(ctx, 'sp_wall_panel_bay', {
        x: hw - 0.30, y: 0, z, ry: -Q,
        scaleX: 1.0, scaleY: panelScaleY, scaleZ: 1.0,
        tint: counterTint, solid: false,
      });
    }
  }
  // Ốp vách hậu hai bên biển hiệu
  if (W >= 12.2) {
    const bx = Math.min(hw - 1.7, 4.1);
    for (const sx of [-1, 1]) {
      placeShopAsset(ctx, 'sp_wall_panel_bay', {
        x: sx * bx, y: 0, z: -hd + 0.30, ry: 0,
        scaleX: 0.95, scaleY: panelScaleY, scaleZ: 1.0,
        tint: counterTint, solid: false,
      });
    }
  }
  // 1–2 vì kèo xà gỗ sơn son chạm đấu củng ở nửa hậu trần nhà (không cắt ngang góc máy camera từ cửa!)
  const trussScaleX = Math.max(1.2, (W - 0.65) / 3.80);
  const trussZs = D >= 13.5 ? [-hd + 1.45, -hd * 0.28] : [-hd + 1.45];
  for (const tz of trussZs) {
    placeShopAsset(ctx, 'sp_ceiling_truss', {
      x: 0, y: H - 0.86, z: tz, ry: 0,
      scaleX: trussScaleX, scaleY: 1.0, scaleZ: 1.0,
      tint: counterTint, solid: false,
    });
  }

  // 3. Thảm dệt hoa văn cổ điển (sát sàn y = 0.012 — rộng & cân xứng theo từng kiểu mặt bằng)
  const rugPal = cfg.rugs[s.k % cfg.rugs.length];
  const rugMat = wovenRugMat(cfg.motif, rugPal[0], rugPal[1], rugPal[2]);
  if (!isWorkArea) {
    const rw = dine ? Math.min(3.4, W * 0.25)
             : (archetype === 'courtyard_island' || archetype === 'arch_sanctuary') ? Math.min(5.2, W * 0.46)
             : Math.min(4.4, W * 0.40);
    const rd = dine ? Math.min(D * 0.58, 7.8) : Math.min(D * 0.48, 5.6);
    const rx = archetype === 'L_gallery' ? 0.75 : archetype === 'salon_parlor' ? -0.55 : archetype === 'corner_bazaar' ? 0.4 : 0;
    const rz = dine ? 0.5 : (archetype === 'courtyard_island' ? -0.25 : 0.45);
    const rug = ctx.plane(rw, rd, rugMat, rx, 0.012, rz);
    rug.rotation.x = -Math.PI / 2;
  }

  // 4. Quầy giao dịch 3D Blender thật & Bảng treo đặc sản phía trên quầy
  const counterMesh = cfg.counters[s.k % cfg.counters.length];
  let counterX = 0;
  let cz = -hd + 2.55;
  if (!dine && !isWorkArea) {
    if (archetype === 'L_gallery') { counterX = -Math.min(hw - 2.6, 2.5); cz = -hd + 2.75; }
    else if (archetype === 'courtyard_island' || archetype === 'corner_bazaar') { counterX = Math.min(hw - 2.6, 2.4); cz = -hd + 2.65; }
  }
  const counterScaleX = Math.min(1.55, Math.max(1.0, (W - 4.4) / 4.2));
  placeShopAsset(ctx, counterMesh, { x: counterX, y: 0, z: cz, scaleX: counterScaleX, scaleY: 1.0, scaleZ: 1.0, tint: counterTint, solid: true });
  // Bảng treo đặc sản 4 thẻ sơn son ngay phía trên quầy (với các tiệm không dùng thuỷ bài của Tửu/Trà Lâu)
  if (!dine) {
    placeShopAsset(ctx, 'sp_hanging_sign_rack', {
      x: counterX, y: Math.max(2.65, H - 1.52), z: cz + 0.05, ry: 0,
      scaleX: Math.min(1.25, Math.max(0.88, counterScaleX * 0.9)), scaleY: 1.0, scaleZ: 1.0,
      tint: counterTint, solid: false,
    });
  }

  // Kệ/tủ đặc trưng nghề sát vách sau quầy (kết hợp tủ 2,3 m mới + tủ cổ Đa Bảo / Bách Tử!)
  const backZ = -hd + 0.66;
  if (W >= 12.2) {
    const span = Math.min(hw - 2.05, 3.65);
    const leftBack = cfg.shelf;
    const rightBack = cfg.backShelf2 || cfg.shelf;
    placeShopAsset(ctx, leftBack, { x: -span, y: 0, z: backZ, scale: 0.98, tint: counterTint, solid: true });
    placeShopAsset(ctx, rightBack, { x: span, y: 0, z: backZ, scale: 0.98, tint: counterTint, solid: true });
    const wallArt = ['tranh_son_thuy', 'tranh_mai', 'hoanh_phi', 'chu_phuc'];
    buildItem(ctx, { i: wallArt[s.k % wallArt.length], x: 0, z: 0, r: 0 });
  } else {
    placeShopAsset(ctx, cfg.shelf, { x: counterX, y: 0, z: backZ, scale: 0.95, tint: counterTint, solid: true });
  }

  // 4b. CỔNG NGUYỆT MÔN (`sp_moon_arch`) dành riêng cho kiểu mặt bằng `arch_sanctuary` (tạo điểm nhấn hiếm, không lặp dày!)
  const hasMoonArch = !dine && !isWorkArea && W >= 12.6 && D >= 11.0 && archetype === 'arch_sanctuary';
  const archZ = hasMoonArch ? Math.min(0.65, cz + 2.65) : null;
  if (hasMoonArch) {
    const archScaleX = Math.min(1.14, Math.max(0.92, (W - 3.6) / 5.58));
    const archScaleY = Math.min(0.84, (H - 1.45) / 3.55);
    placeShopAsset(ctx, 'sp_moon_arch', {
      x: 0, y: 0, z: archZ, ry: 0,
      scaleX: archScaleX, scaleY: archScaleY, scaleZ: 1.0,
      tint: counterTint, solid: false,
    });
    // CHỈ đặt va chạm ở 2 trụ cánh hai bên — giữ giữa cổng tròn rộng ≥ 2,7 m hoàn toàn thông suốt!
    const wingOffset = 2.08 * archScaleX;
    ctx.solid(-wingOffset, archZ, 0.62 * archScaleX, 0.24);
    ctx.solid(wingOffset, archZ, 0.62 * archScaleX, 0.24);
  }

  // Hàng bày trực tiếp trên mặt quầy (3 món RIÊNG BIỆT bằng 10 lưới sp_item_* / sh_goods_* mới!)
  const counterY = (SHOP_ASSET_DIMS[counterMesh]?.[1] || 1.06) - 0.02;
  const counterItems = catalog.all.filter((it) => it.kind === 'use').slice(0, 3);
  const counterShowcase = counterItems.length >= 2 ? counterItems : catalog.specialties.slice(0, 3);
  const cSpacing = Math.min(0.98, (2.35 * counterScaleX) / Math.max(2, counterShowcase.length));
  counterShowcase.forEach((it, idx) => {
    const ox = counterX + (idx - (counterShowcase.length - 1) / 2) * cSpacing;
    const meshName = it.displayMesh || it.shopMesh || cfg.goods;
    placeShopAsset(ctx, meshName, {
      x: ox, y: counterY, z: cz + 0.04,
      ry: (idx - 1) * 0.22,
      fitWidth: Math.min(0.62, cSpacing * 0.78),
      tint: it.tintHex || null,
    });
    ctx.spot({
      id: `w:${it.id}`,
      kind: 'ware',
      item: it.id,
      name: it.name,
      verb: `Xem ${it.name}`,
      x: ox,
      z: cz + 1.05,
      r: 0.85,
    });
  });

  // Điểm tương tác Chủ Tiệm
  ctx.spot({
    id: 'owner',
    kind: 'owner',
    name: s.owner,
    verb: `Gặp ${s.owner.split(' ')[0].toLowerCase()} · xem ${catalog.all.length} sản vật`,
    x: counterX,
    z: cz + 1.15,
    r: 1.2,
  });

  // 5. BỤC KÉP TÔN VINH «TRẤN ĐIẾM CHI BẢO» (đặt nổi bật trong tầm mắt vừa bước vào cửa!)
  const sig0 = catalog.signatures[0];
  const sig1 = catalog.signatures[1];
  let pedX = 0, pedZ = -0.35;
  if (isWorkArea) {
    pedX = hw - 1.65; pedZ = -hd + 3.4;
  } else if (dine) {
    // Đặt cạnh phải quầy — tránh 100% dãy bình phong gian ngăn vách trái của Tửu Lâu
    pedX = Math.min(2.7, hw - 2.2); pedZ = -hd + 3.55;
  } else if (hasMoonArch) {
    // Ngay sau hoặc trước cổng Nguyệt Môn lệch nhẹ tạo khung chiều sâu tuyệt đẹp
    pedX = Math.min(2.3, hw - 2.4); pedZ = Math.min(hd - 3.6, archZ + 1.45);
  } else if (archetype === 'classic_axis') {
    pedX = Math.min(2.4, hw - 2.3); pedZ = -0.35;
  } else if (archetype === 'L_gallery') {
    pedX = Math.min(2.1, hw - 2.4); pedZ = 0.25;
  } else if (archetype === 'courtyard_island') {
    pedX = 0; pedZ = -0.35;
  } else if (archetype === 'workshop_front') {
    pedX = -Math.min(2.4, hw - 2.4); pedZ = -0.45;
  } else if (archetype === 'salon_parlor') {
    pedX = Math.min(2.4, hw - 2.4); pedZ = -0.65;
  } else if (archetype === 'corner_bazaar') {
    pedX = -Math.min(2.1, hw - 2.5); pedZ = 0.35;
  } else { // double_bay
    pedX = -Math.min(2.2, hw - 2.4); pedZ = -0.45;
  }

  const placePedestal = (item, px, pz, labelPrefix = '⭐') => {
    if (!item) return;
    placeShopAsset(ctx, 'sh_display_pedestal', { x: px, y: 0, z: pz, scale: 1.0, solid: true });
    const pedTop = SHOP_ASSET_DIMS.sh_display_pedestal[1];
    if (item.model && !item.displayMesh) {
      ctx.model(item.model, { width: Math.min(0.74, item.foot?.[0] || 0.65) }, px, pz, (s.k % 4) * 0.4, pedTop);
    } else {
      const sigMesh = item.displayMesh || item.shopMesh || cfg.goods;
      placeShopAsset(ctx, sigMesh, {
        x: px, y: pedTop, z: pz, ry: 0.25,
        fitWidth: Math.min(0.76, SHOP_ASSET_DIMS[sigMesh]?.[0] || 0.70),
        tint: item.tintHex || null,
      });
    }
    ctx.spot({
      id: `w:${item.id}`,
      kind: 'ware',
      item: item.id,
      name: `${labelPrefix} ${item.name}`,
      verb: `Chiêm ngưỡng Trấn Điếm · ${item.name}`,
      x: px,
      z: Math.min(hd - 1.8, pz + 1.05),
      r: 1.05,
    });
  };

  if (sig0) placePedestal(sig0, pedX, pedZ, '⭐');

  // Bục Trấn Điếm thứ 2 cho phòng rộng (lấp khoảng sàn cân xứng hai bên!)
  if (sig1 && !dine && !isWorkArea && W >= 11.4) {
    const p2x = pedX === 0 ? Math.min(2.6, hw - 2.4) : -pedX;
    const p2z = hasMoonArch ? Math.min(hd - 3.6, archZ + 1.45) : (pedZ + 0.55);
    if (isSpotClear(ctx, r, p2x, p2z, 1.05, { hiring, type, dine })) {
      placePedestal(sig1, p2x, p2z, '✦');
    }
  }

  // Với Tiệm May: giữ nguyên 3 khung lụa liền mạch dọc vách trái (Region 11!)
  if (type === 'may' && !isWorkArea) {
    for (const lz of [-hd + 4.2, -hd + 6.2, -hd + 8.2]) {
      if (lz < hd - 1.4) {
        placeShopAsset(ctx, 'sh_silk_loom', { x: -hw + 1.1, y: 0, z: lz, ry: Q, scale: 0.98, tint: counterTint, solid: true, solidShrink: 0.02 });
      }
    }
    ctx.solid(-hw + 1.1, -hd + 6.15, 0.25, 2.85);
  }

  // 6. TRẠM CHẾ TÁC & GIAN TRƯNG BÀY 2,3 m CHUYÊN BIỆT CHO NGHỆ NHÂN (1–2 trạm + phát VFX riêng!)
  const stationSlots = [];
  const putStation = (stCfg, x, z, ry, standDx, standDz, standFace) => {
    const cx = Math.max(-hw + 1.35, Math.min(hw - 1.35, x));
    const cz2 = Math.max(-hd + 1.65, Math.min(hd - (hiring ? 4.8 : 3.2), z));
    placeShopAsset(ctx, stCfg.mesh, { x: cx, y: 0, z: cz2, ry, scale: 0.98, tint: counterTint, solid: true });
    // Đèn điểm + nguồn hạt VFX tương ứng từng trạm nghề
    if (stCfg.mesh === 'sh_forge_hearth') {
      ctx.light(cx + Math.sin(ry) * 0.4, 1.35, cz2 + Math.cos(ry) * 0.4, 1.45, '#ff7728');
      vfxEmitters.push({ kind: 'embers', x: cx + Math.sin(ry) * 0.25, y: 1.15, z: cz2 + Math.cos(ry) * 0.25, count: 14, spread: 0.34, rise: 1.65 });
    } else if (stCfg.mesh === 'sh_tea_roaster' || stCfg.mesh === 'sp_duoc_drying_rack') {
      ctx.light(cx, 1.45, cz2, 0.72, '#ffaa44');
      vfxEmitters.push({ kind: 'steam', x: cx, y: 1.05, z: cz2, count: 10, spread: 0.26, rise: 1.25 });
    } else if (stCfg.mesh === 'sh_incense_shrine' || stCfg.mesh === 'sp_phongthuy_altar') {
      ctx.light(cx, 1.55, cz2, 0.78, '#ffcc66');
      vfxEmitters.push({ kind: 'smoke', x: cx, y: 1.25, z: cz2, count: 10, spread: 0.22, rise: 1.45 });
    } else if (stCfg.mesh === 'sh_lantern_rack' || stCfg.mesh === 'sp_den_chandelier') {
      ctx.light(cx, 1.55, cz2, 1.05, '#ffb454');
    }
    const nx = Math.max(-hw + 0.95, Math.min(hw - 0.95, cx + standDx));
    const nz = Math.max(-hd + 1.4, Math.min(hd - 2.1, cz2 + standDz));
    stationSlots.push({
      x: nx,
      z: nz,
      face: standFace,
      spotX: cx + standDx * 1.35,
      spotZ: cz2 + standDz * 1.35,
      stationName: stCfg.name,
    });
  };

  if (isWorkArea) {
    putStation(cfg.station1, -hw + 1.45, -hd + 3.8, Q, 1.15, 0.25, Q);
  } else if (dine) {
    putStation(cfg.station1, -hw + 1.4, -hd + 1.55, 0, 0.95, 1.2, 0.35);
    if (W >= 13) putStation(cfg.station2, hw - 1.5, -hd + 3.6, -Q, -1.1, 0.2, -Q);
  } else if (type === 'may') {
    // Tiệm May: vách trái dành trọn cho 3 khung lụa → đặt ma-nơ-canh & bàn cắt bên vách phải
    putStation(cfg.station1, hw - 1.5, -hd + 3.8, -Q, -1.15, 0.1, -Q);
    if (W >= 11.5) putStation(cfg.station2, hw - 1.5, 0.7, -Q, -1.15, 0.1, -Q);
  } else if (type === 'namon' || type === 'dichtram') {
    // Nha Môn & Dịch Trạm: vách trái treo bảng địa ốc / bản đồ thành → ưu tiên vách phải + góc hậu
    putStation(cfg.station1, hw - 1.55, -hd + 3.6, -Q, -1.15, 0.1, -Q);
    if (W >= 11.5) putStation(cfg.station2, hw - 1.55, 0.35, -Q, -1.15, 0.1, -Q);
  } else if (archetype === 'L_gallery') {
    putStation(cfg.station1, hw - 1.65, -hd + 2.5, 0, 0, 1.15, 0);
    if (W >= 11.5) putStation(cfg.station2, -hw + 1.45, 0.5, Q, 1.1, 0, Q);
  } else if (archetype === 'workshop_front') {
    putStation(cfg.station1, hw - 1.55, 0.35, -Q, -1.15, 0.1, -Q);
    if (W >= 11.5) putStation(cfg.station2, hw - 1.55, -hd + 3.4, -Q, -1.15, 0.1, -Q);
  } else if (archetype === 'courtyard_island' || archetype === 'arch_sanctuary') {
    putStation(cfg.station1, -hw + 1.55, -0.75, Q, 1.15, 0.1, Q);
    if (W >= 11.5) putStation(cfg.station2, hw - 1.55, -0.75, -Q, -1.15, 0.1, -Q);
  } else if (archetype === 'corner_bazaar') {
    putStation(cfg.station1, hw - 1.55, -0.4, -Q, -1.15, 0.1, -Q);
    if (W >= 11.5) putStation(cfg.station2, -hw + 1.55, -hd + 3.7, Q, 1.15, 0.1, Q);
  } else if (archetype === 'double_bay') {
    putStation(cfg.station1, -hw + 1.55, -1.1, Q, 1.15, 0.1, Q);
    if (W >= 11.5) putStation(cfg.station2, hw - 1.55, -1.1, -Q, -1.15, 0.1, -Q);
  } else {
    putStation(cfg.station1, -hw + 1.55, -0.8, Q, 1.15, 0.1, Q);
    if (W >= 11.5) putStation(cfg.station2, hw - 1.55, -1.2, -Q, -1.15, 0.1, -Q);
  }

  // 6b. VẬT PHẨM KỂ CHUYỆN KHÔNG GIAN (đỉnh đồng cháy than / bình phong 3 cánh / hòn non bộ / bình rồng men ngọc / đèn chùm cung đình)
  //     → Lấp đầy các khoảng trống thị giác còn lại trong phòng mà vẫn 100% an toàn lối đi!
  const placeAmbientProp = (meshName, candidates, ryBase = 0) => {
    if (!meshName) return false;
    const dims = SHOP_ASSET_DIMS[meshName] || [1, 1, 1];
    const rad = Math.max(dims[0], dims[2]) * 0.55 + 0.35;
    for (const c of candidates) {
      if (isSpotClear(ctx, r, c.x, c.z, rad, { hiring, type, dine })) {
        placeShopAsset(ctx, meshName, { x: c.x, y: 0, z: c.z, ry: c.ry ?? ryBase, scale: 0.96, tint: counterTint, solid: true });
        if (meshName === 'sp_floor_brazier') {
          ctx.light(c.x, 1.15, c.z, 0.9, '#ff8533');
          vfxEmitters.push({ kind: 'embers', x: c.x, y: 0.92, z: c.z, count: 10, spread: 0.22, rise: 1.2 });
        } else if (meshName === 'sp_den_chandelier') {
          ctx.light(c.x, 1.45, c.z, 1.15, '#ffba52');
        } else if (meshName === 'sp_hoavien_rockery') {
          vfxEmitters.push({ kind: 'steam', x: c.x, y: 0.75, z: c.z, count: 8, spread: 0.35, rise: 0.85 });
        }
        return true;
      }
    }
    return false;
  };

  if (!isWorkArea) {
    // 1) Đặt tổ hợp phụ điểm nhấn (chú ý: sp_wood_screen_tall CHỈ đặt nửa sau phòng z <= -0.8 để không bị góc camera nhìn nghiêng mép dưới!)
    const isTallScreen = cfg.accentProp === 'sp_wood_screen_tall';
    const accentCands = dine
      ? [
          { x: hw - 1.45, z: -hd + 2.3, ry: -0.35 },
          { x: hw - 1.45, z: hd - 1.6, ry: -0.45 },
        ]
      : isTallScreen
      ? [
          { x: -hw + 2.35, z: -hd + 2.75, ry: 0.35 },
          { x: hw - 2.35, z: -hd + 2.75, ry: -0.35 },
          { x: -Math.min(4.6, hw - 2.2), z: -1.45, ry: 0.42 },
          { x: Math.min(4.6, hw - 2.2), z: -1.45, ry: -0.42 },
        ]
      : [
          { x: -hw + 2.35, z: -hd + 3.0, ry: 0.45 },
          { x: hw - 2.35, z: -hd + 3.0, ry: -0.45 },
          { x: -Math.min(4.4, hw - 2.3), z: 0.4, ry: 0.45 },
          { x: Math.min(4.4, hw - 2.3), z: 0.4, ry: -0.45 },
        ];
    placeAmbientProp(cfg.accentProp, accentCands);

    // 2) Đặt vật phẩm góc thứ 2 (đỉnh đồng cháy than hồng / đại bình rồng men ngọc / đe rèn)
    const cornerIsScreen = cfg.cornerProp === 'sp_wood_screen_tall';
    const cornerCands = cornerIsScreen
      ? [
          { x: hw - 2.35, z: -hd + 2.8, ry: -0.35 },
          { x: -hw + 2.35, z: -hd + 2.8, ry: 0.35 },
        ]
      : [
          { x: hw - 1.75, z: 1.55, ry: -0.4 },
          { x: -hw + 1.75, z: 1.55, ry: 0.4 },
          { x: counterX > 0 ? -hw + 2.1 : hw - 2.1, z: -hd + 2.4, ry: 0 },
          { x: hw - 1.55, z: hd - 2.35, ry: -0.3 },
        ];
    placeAmbientProp(cfg.cornerProp, cornerCands);

    // 3) Đại điếm siêu rộng (W >= 17 m như Mộc Nghệ Phường 20×16 m): dựng thêm cụm đảo trưng bày giữa sảnh
    //    để vùng x = ±4.5..5.6 m luôn đầy đặn hiện vật ngay trong góc nhìn từ cửa!
    if (!dine && W >= 17.0) {
      placeAmbientProp(cfg.gallery, [
        { x: -4.8, z: -1.8, ry: Q * 0.65 },
        { x: 4.8, z: -1.8, ry: -Q * 0.65 },
      ]);
      placeAmbientProp('sp_floor_brazier', [
        { x: 4.2, z: 1.6, ry: 0 },
        { x: -4.2, z: 1.6, ry: 0 },
      ]);
      placeAmbientProp('sp_gom_dragon_urn', [
        { x: -4.4, z: 1.8, ry: 0.3 },
        { x: 4.4, z: 1.8, ry: -0.3 },
      ]);
      placeAmbientProp('sh_goods_flower_tier', [
        { x: 5.2, z: -0.2, ry: -Q },
        { x: -5.2, z: -0.2, ry: Q },
      ]);
    }
  }

  // 7. BÀY HÀNG ĐẶC SẢN DỌC VÁCH (dùng sản vật THẬT từ catalog 10 món với 10 lưới sp_item_* đa dạng!)
  const placedSpotIds = new Set(ctx.spots.map((sp) => sp.id));
  const shelfWares = catalog.all.filter((it) => !placedSpotIds.has(`w:${it.id}`)).slice(0, isWorkArea ? 3 : dine ? 2 : 6);
  const zMaxWall = hd - (hiring ? 4.8 : 3.1);
  const wallSlots = [];
  const addWallSlot = (side, z) => {
    if (z < -hd + 3.5 || z > zMaxWall) return;
    if (side === 'L' && (type === 'may' || type === 'namon' || type === 'dichtram' || type === 'tuu')) return;
    if (side === 'R' && type === 'loren' && z > hd - 4.8) return;
    const sx = side === 'L' ? -1 : 1;
    const wx = sx * (hw - 0.95);
    const blocked = stationSlots.some((st) => Math.hypot(wx - st.x, z - st.z) < 2.2)
      || ctx.solids.some((so) => Math.hypot((r.origin.x + wx) - so.x, (r.origin.z + z) - so.z) < Math.max(so.hw, so.hd) + 0.92);
    if (!blocked) wallSlots.push({ side, sx, z });
  };
  for (let z = -hd + 3.8; z <= zMaxWall; z += 2.2) {
    if ((s.k & 1) === 0) { addWallSlot('R', z); addWallSlot('L', z); }
    else { addWallSlot('L', z); addWallSlot('R', z); }
  }

  shelfWares.forEach((it, idx) => {
    const slot = wallSlots[idx];
    if (!slot) return;
    const { sx, z } = slot;
    if (it.place === 'wall') {
      buildItem(ctx, { i: it.id, x: 0, z, r: sx < 0 ? 3 : 1 });
      ctx.spot({ id: `w:${it.id}`, kind: 'ware', item: it.id, name: it.name, verb: `Xem ${it.name}`, x: sx * (hw - 1.45), z });
      return;
    }
    const [fw, fd] = it.foot || [0.7, 0.5];
    const x = sx * (hw - 0.68 - fd / 2);
    const small = fw < 0.95 && (it.h || 0.8) < 1.25;
    if (small) {
      placeShopAsset(ctx, 'sh_display_pedestal', { x, y: 0, z, scale: 0.74, solid: true });
      const topY = SHOP_ASSET_DIMS.sh_display_pedestal[1] * 0.74;
      const meshName = it.displayMesh || it.shopMesh || cfg.goods;
      if (it.model && !it.displayMesh) ctx.model(it.model, { width: Math.min(0.64, fw) }, x, z, sx < 0 ? Q : -Q, topY);
      else placeShopAsset(ctx, meshName, { x, y: topY, z, ry: sx < 0 ? Q : -Q, fitWidth: Math.min(0.64, fw), tint: it.tintHex });
    } else {
      ctx.solid(x, z, fd / 2, fw / 2);
      buildItem(ctx, { i: it.id, x, z, r: sx < 0 ? 1 : 3 }, { y: 0 });
    }
    ctx.spot({
      id: `w:${it.id}`,
      kind: 'ware',
      item: it.id,
      name: it.name,
      verb: `Xem ${it.name}`,
      x: x - sx * (fd / 2 + 0.9),
      z,
      r: 0.95,
    });
  });

  // 8. ĐỒ TRANG TRÍ KIẾN TRÚC & BÀN TIẾP KHÁCH SALON (ZERO khối thô!)
  const browseSlots = [];
  if (!dine && !isWorkArea) {
    const F = furn(ctx);
    // Cờ hiệu đứng góc cửa phải
    if (isSpotClear(ctx, r, hw - 1.15, hd - 1.25, 0.45, { hiring, type, dine })) {
      placeShopAsset(ctx, 'sh_banner_stand', { x: hw - 1.15, y: 0, z: hd - 1.25, ry: -0.45, scale: 0.95, tint: counterTint, solid: true });
    }
    // Góc cửa trái: kệ hoa cảnh 3D Blender thật (nếu không bị bảng Chiêu công)
    if (!hiring && isSpotClear(ctx, r, -hw + 1.25, hd - 1.35, 0.55, { hiring, type, dine })) {
      placeShopAsset(ctx, 'sh_goods_flower_tier', { x: -hw + 1.25, y: 0, z: hd - 1.35, ry: 0.45, scale: 0.92, solid: true });
    }
    // Bàn tiếp khách mời trà cho salon_parlor, corner_bazaar hoặc phòng rộng còn thoáng
    if (archetype === 'salon_parlor' || archetype === 'corner_bazaar' || (W >= 11.8 && archetype !== 'courtyard_island')) {
      const side = pedX >= 0 ? -1 : 1;
      const tx2 = side * Math.min(2.75, hw - 2.65);
      const tz2 = Math.min(2.15, hd - (hiring ? 5.4 : 3.7));
      if (isSpotClear(ctx, r, tx2, tz2, 1.35, { hiring, type, dine })) {
        const ts = tableSet(ctx, F, rnd, tx2, tz2, { seats: 2, rot: 0, top: 'tea' });
        vfxEmitters.push({ kind: 'steam', x: tx2, y: (ts?.th || 0.78) + 0.15, z: tz2, count: 6, spread: 0.16, rise: 0.75 });
        if (ts?.seats?.[0]) {
          browseSlots.push({
            x: ts.seats[0].x - Math.sin(ts.seats[0].ry) * 0.06,
            z: ts.seats[0].z - Math.cos(ts.seats[0].ry) * 0.06,
            face: ts.seats[0].ry,
            seatId: ts.seats[0].seatId,
          });
        }
      }
    }
    // Góc sau cùng cạnh tủ: giá hoa 4 mùa / bonsai thật
    if (W >= 13.0) {
      const kinds = s.k % 2 === 0 ? ['vase', 'bonsai'] : ['bonsai', 'vase'];
      [-1, 1].forEach((sx, k) => {
        const fx = sx * (hw - 1.05), fz = -hd + 0.72;
        const ok = !ctx.solids.some((so) => Math.hypot((r.origin.x + fx) - so.x, (r.origin.z + fz) - so.z) < Math.max(so.hw, so.hd) + 0.7);
        if (ok) flowerStand(ctx, F, rnd, fx, fz, 0, kinds[k]);
      });
    }
    frontArt(ctx, rnd);
    // Treo tranh thủy mặc / thư pháp trang trí thêm trên phần trên vách bên (tránh bản đồ/bảng địa ốc)
    if (type !== 'dichtram' && type !== 'namon') {
      sideArt(ctx, rnd, [-2.0, 2.0]);
    }
    F.flush();
  }

  // Vị trí đứng xem hàng tự nhiên hai cánh trưng bày (giữ lối đi chính giữa cửa x ≈ 0 luôn rộng thoáng!)
  const candBrowse = [
    { x: pedX >= 0 ? Math.min(hw - 1.6, pedX + 1.15) : Math.max(-hw + 1.6, pedX - 1.15), z: Math.min(hd - 2.8, pedZ + 0.35), face: pedX >= 0 ? -Q : Q },
    { x: counterX >= 0 ? -Math.min(2.8, hw - 2.1) : Math.min(2.8, hw - 2.1), z: Math.min(hd - 3.1, cz + 2.4), face: counterX >= 0 ? 0.5 : -0.5 },
    { x: Math.min(3.0, hw - 2.0), z: Math.min(hd - 3.2, 1.35), face: -Q * 0.7 },
  ];
  for (const cb of candBrowse) {
    if (Math.abs(cb.x) > hw - 1.15 || cb.z > hd - 2.3) continue;
    const hit = ctx.solids.some((so) => Math.hypot((r.origin.x + cb.x) - so.x, (r.origin.z + cb.z) - so.z) < Math.max(so.hw, so.hd) + 0.48);
    if (!hit) browseSlots.push(cb);
  }

  // 9. ĐÈN LỒNG TREO LỤC GIÁC 3D THẬT (đung đưa nhẹ trong updateShopVfx!)
  const nl = dine ? 4 : (W >= 13 ? 3 : 2);
  for (let k = 0; k < nl; k++) {
    const lx = -W * 0.34 + (W * 0.68) * (nl === 1 ? 0.5 : k / (nl - 1));
    const lz = (k % 2 === 0 ? -0.8 : 1.15) + (rnd() - 0.5) * 0.55;
    placeShopPendant(ctx, lx, H - 1.35 - (k % 2) * 0.15, lz, 1.05, k % 2 ? '#f0ba58' : cfg.lampHex);
  }

  // 9b. KHỞI TẠO HỆ THỐNG VFX TRONG NHÀ (luôn thêm bụi nắng vàng nhẹ + các luồng lửa/khói/hơi nước đã gom!)
  vfxEmitters.push({ kind: 'motes', x: 0, y: 2.1, z: 0.2, count: 14, spread: Math.min(3.8, hw - 1.5), rise: 0.95 });
  createShopVfx(ctx, vfxEmitters, rnd);

  // 10. ĐỘI NGŨ NPC ĐỘC BẢN (Chủ Tiệm sau quầy 1,08 m + 1–2 Nghệ Nhân có tiểu sử & điểm hỏi riêng + Khách đi dạo)
  populateShopCast(ctx, roomDir(ctx), {
    shop: s,
    roomKey: r.key,
    catalog,
    ownerPos: { x: counterX, z: cz - 0.88, face: 0, look: T.look },
    stationSlots,
    browseSlots: isWorkArea ? [] : browseSlots,
  });

  return { archetype, catalog, cz, counterX, guaInfo };
}
