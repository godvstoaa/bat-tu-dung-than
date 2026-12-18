// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact-recipes.js · BẢNG CÔNG THỨC theo chất nền × cấp × mức đồ hoạ (§5, §8).
//  Dữ liệu thuần + hàm tra điền vào một bản ghi PLAN dùng lại (không cấp phát).
//  Số hạt bụi / mảnh vỡ là của mức «high»; «mid» × 0,75; «low» hoặc máy đang hạ bậc (cheap): 0 hạt, 0 mảnh,
//  0 dấu chân, 0 xung camera — chỉ decal (≤ 6) + âm thanh + rung máy nhẹ.
//  Hợp đồng atlas decal (khớp scripts/blender/gen_impact_decals.py › cells_json): 16 ô 4×4, kind + cấp.
// ============================================================================
import { CAM_T, CAM_B, CAM_HEAD, CAM_WATER, BUZZ_T, BUZZ_B, BUZZ_LIGHT, SQUASH_T, POSE_MS_T, POSE_MS_B, POSE_MS_HEAD, tierK } from './impact-core.js';

export const SURFACES = ['grass', 'dirt', 'sand', 'rock', 'stone', 'wood', 'snow', 'water'];
export const POSE_NAME = ['', 'knee', 'kneeDeep', 'brace'];   // thế đáp theo cấp T0..T3 (T0 chỉ nén)

// --- atlas decal 4×4: chỉ số ô → loại. Ô 11 / 14 / 15 chỉ bản THỦ TỤC có (Blender: móng ngựa / dấu tuyết trái / dự phòng).
export const ATLAS_COLS = 4, ATLAS_ROWS = 4;
export const CELL_KIND = ['soil_crack', 'soil_crack', 'soil_crack', 'paving_crack', 'paving_crack', 'paving_crack', 'crater', 'crater', 'crater', 'boot', 'boot', 'scratch', 'grass_ring', 'dust', 'scorch', 'spare'];
export const CELL_TIER = [1, 2, 3, 2, 3, 3, 1, 2, 3, 0, 0, 1, 0, 0, 3, 0];   // cấp nhỏ nhất dùng được ô đó
/** Ô theo loại, sắp theo mức nặng tăng dần (bản thủ tục). */
export const PROC_CELLS = { soil_crack: [0, 1, 2], paving_crack: [3, 4, 5], crater: [6, 7, 8], boot: [9, 10], scratch: [11], grass_ring: [12], dust: [13], scorch: [14] };
/** Loại không có trong atlas thì thay bằng loại gần nhất (atlas Blender không có xước / cháy riêng). */
export const KIND_FALLBACK = { scratch: 'paving_crack', scorch: 'paving_crack' };

export const DECAL_MS = [0, 15000, 25000, 40000];     // vết nứt / hố giữ T1 15 s · T2 25 s · T3 40 s, rồi mờ dần 3 s
export const DECAL_FADE_MS = 3000;
export const FOOT_MS = 30000, FOOT_MS_SNOW = 90000, FOOT_FADE_MS = 5000;
export const DEBRIS_LIFE = [1200, 2500];               // mảnh vỰ nằm 1,2–2,5 s rồi co lại biến mất

// --- màu: bụi theo nền (§5) và hệ số TÔI (nhân màu) của vệt trên từng nền — gần trắng, chỉ ngả tông
export const DUST_COLOR = { grass: 0x6f9a4f, dirt: 0xa8845c, sand: 0xd8c9a2, rock: 0x9a978f, stone: 0xb9b3a6, wood: 0x8a6a48, snow: 0xe8eef2, water: 0xdff1f4, actor: 0xcfc6b4 };
export const GROUND_TINT = {                                                        // đất / gỗ ngả ấm, tuyết ngả lạnh, đá trung tính
  grass: [0.94, 1.00, 0.88], dirt: [1.00, 0.95, 0.88], sand: [1.00, 0.97, 0.90], rock: [1.00, 1.00, 1.00],
  stone: [1.00, 1.00, 1.00], wood: [1.00, 0.94, 0.86], snow: [0.86, 0.93, 1.00],
};
// màu mảnh vỡ theo họ × nền
export const DEBRIS_COLOR = {
  chip: { rock: [0.56, 0.55, 0.52], stone: [0.68, 0.65, 0.58], default: [0.60, 0.59, 0.55] },
  clod: { dirt: [0.52, 0.40, 0.27], sand: [0.80, 0.72, 0.55], snow: [0.93, 0.96, 1.00], default: [0.52, 0.42, 0.30] },
  wood: { default: [0.55, 0.40, 0.25] },
  leaf: { default: [0.42, 0.60, 0.28] },
};

// --- công thức đáp đất (§5): số hạt bụi T0/T1/T2/T3 · mảnh vỡ T0..T3 · decal theo cấp [loại, cỡ m, ô thứ k]
const R = {
  grass: { dust: [3, 6, 10, 14], family: 'leaf', debris: [0, 2, 4, 6], dSize: [0.05, 0.10], sound: 'grass', dustUp: 0.9, dustSize: 0.26, spread: 1.0,
    decal: [null, [['grass_ring', 1.1, 0]], [['grass_ring', 1.7, 0]], [['grass_ring', 2.4, 0]]] },
  dirt: { dust: [4, 9, 16, 24], family: 'clod', debris: [0, 5, 10, 16], dSize: [0.03, 0.08], sound: 'dirt', dustUp: 1.0, dustSize: 0.30, spread: 1.0,
    decal: [null, [['crater', 0.35, 0]], [['soil_crack', 1.7, 0], ['crater', 0.75, 1]], [['soil_crack', 2.5, 2], ['crater', 1.25, 2]]] },
  sand: { dust: [5, 10, 16, 22], family: 'clod', debris: [0, 0, 4, 6], dSize: [0.02, 0.05], sound: 'sand', dustUp: 0.7, dustSize: 0.32, spread: 1.3,
    decal: [null, [['crater', 0.4, 0]], [['crater', 0.85, 1]], [['crater', 1.4, 2]]] },
  rock: { dust: [2, 5, 10, 16], family: 'chip', debris: [0, 4, 9, 14], dSize: [0.02, 0.06], sound: 'rock', dustUp: 0.8, dustSize: 0.22, spread: 0.7,
    decal: [null, null, [['paving_crack', 1.3, 0]], [['paving_crack', 2.3, 2]]] },
  stone: { dust: [2, 5, 10, 16], family: 'chip', debris: [0, 3, 7, 12], dSize: [0.02, 0.05], sound: 'stone', dustUp: 0.8, dustSize: 0.22, spread: 0.7,
    decal: [null, [['scratch', 0.6, 0]], [['paving_crack', 1.3, 0]], [['paving_crack', 2.3, 2]]] },
  wood: { dust: [1, 2, 5, 8], family: 'wood', debris: [0, 2, 4, 8], dSize: [0.03, 0.09], sound: 'wood', dustUp: 0.7, dustSize: 0.20, spread: 0.7,
    decal: [null, null, [['scratch', 0.7, 0]], [['scratch', 1.1, 1]]] },
  snow: { dust: [6, 14, 22, 32], family: 'clod', debris: [0, 0, 5, 8], dSize: [0.03, 0.07], sound: 'snow', dustUp: 1.3, dustSize: 0.34, spread: 1.4,
    decal: [null, [['crater', 0.4, 0]], [['crater', 0.85, 1]], [['crater', 1.4, 2]]] },
};
const WATER = { drops: [6, 14, 24, 40], crown: [0, 1, 1, 1], rings: [1, 2, 2, 3], sound: 'water' };

export const QK = { high: 1, mid: 0.75, low: 0 };               // hệ số số hạt / mảnh vỡ theo mức đồ hoạ
export const MAX_CRATER = { high: 16, mid: 12, low: 6 };          // trần vết nứt / hố sống đồng thời
export const MAX_FOOT = { high: 48, mid: 32, low: 0 };            // trần dấu chân
export const POOL = { particle: { high: 96, mid: 96, low: 0 }, chip: 24, clod: 20, wood: 12, leaf: 24 };

/** Bản ghi kế hoạch dùng lại: land / water / bump / head / takeoff điền vào đây, Đạo Diễn đọc rồi phát hiệu ứng. */
export function makePlan() {
  return {
    surface: 'grass', tier: -1, k: 0, spread: 1,
    dust: 0, dustColor: 0, dustUp: 1, dustSize: 0.26, drops: 0, crown: 0, rings: 0, sparks: 0,
    family: '', debris: 0, dMin: 0, dMax: 0, debrisColor: DEBRIS_COLOR.clod.default,
    nDecal: 0, decal: [
      { kind: '', size: 0, cell: 0, r: 1, g: 1, b: 1, life: 0, fade: DECAL_FADE_MS },
      { kind: '', size: 0, cell: 0, r: 1, g: 1, b: 1, life: 0, fade: DECAL_FADE_MS },
      { kind: '', size: 0, cell: 0, r: 1, g: 1, b: 1, life: 0, fade: DECAL_FADE_MS },
    ],
    buzz: '', squash: 0, squashMs: 0, pose: '', poseMs: 0, cam: null, sound: '', vol: 0.3,
  };
}
const qk = (quality, cheap) => (cheap ? 0 : QK[quality] ?? 0.75);
const T_LO = [4, 9, 14, 22], T_W = [5, 5, 8, 8];
const nOf = (base, tier, q, k) => (tier < 0 ? 0 : Math.round(base[tier] * (0.7 + 0.3 * k) * q));

/** Ô decal trong atlas: loại → [ô theo mức nặng]. Thiếu loại → thay bằng loại gần nhất; vẫn thiếu → −1 (bỏ decal đó). */
export function atlasCells(sources) {
  const out = {};
  for (const k of Object.keys(sources)) out[k] = sources[k];
  for (const [k, fb] of Object.entries(KIND_FALLBACK)) if (!out[k] || !out[k].length) out[k] = out[fb] || [];
  for (const k of Object.keys(out)) if (!out[k].length) delete out[k];
  return out;
}

/** Kế hoạch đáp đất / trượt dốc. atlas = { cells, neutral } — neutral: atlas vẽ theo độ sáng trung tính (thủ tục) → nhuộm màu nền. */
export function planLand(surface, tier, quality, cheap, v, out, atlas) {
  const r = R[surface] || R.grass, q = qk(quality, cheap);
  out.surface = surface; out.tier = tier;
  const k = out.k = tier < 0 ? 0 : tierK(v);
  out.dust = nOf(r.dust, tier, q, k); out.dustColor = DUST_COLOR[surface]; out.dustUp = r.dustUp; out.dustSize = r.dustSize; out.spread = r.spread;
  out.drops = 0; out.crown = 0; out.rings = 0; out.sparks = surface === 'rock' && tier >= 2 && !cheap ? 3 + tier * 2 : 0;
  out.family = r.family; out.debris = nOf(r.debris, tier, q, k); out.dMin = r.dSize[0]; out.dMax = r.dSize[1];
  const dc = DEBRIS_COLOR[r.family]; out.debrisColor = dc[surface] || dc.default;
  out.nDecal = 0;
  const list = tier >= 0 ? r.decal[tier] : null;
  if (list && atlas) {
    for (const [kind, size, nth] of list) {
      if (out.nDecal >= out.decal.length) break;
      const cells = atlas.cells[kind];
      if (!cells || !cells.length) continue;
      const cell = cells[Math.max(0, Math.min(cells.length - 1, nth == null ? cells.length - 1 : nth))];
      const d = out.decal[out.nDecal++];
      d.kind = kind; d.size = size * (1 + 0.15 * k); d.cell = cell; d.life = DECAL_MS[tier]; d.fade = DECAL_FADE_MS;
      const t = GROUND_TINT[surface] || GROUND_TINT.dirt, m = atlas.neutral ? 1 : 0.35;
      if (kind === 'crater' || kind === 'grass_ring' || kind === 'scratch') { d.r = 1 - m + t[0] * m; d.g = 1 - m + t[1] * m; d.b = 1 - m + t[2] * m; }
      else if (kind === 'scorch') { d.r = 1; d.g = 1; d.b = 1; }
      else { d.r = 1 - m * 0.5 + t[0] * m * 0.5; d.g = 1 - m * 0.5 + t[1] * m * 0.5; d.b = 1 - m * 0.5 + t[2] * m * 0.5; }
    }
  }
  out.sound = r.sound; out.vol = 0.5 + 0.5 * k;
  const t2 = Math.max(0, tier);
  out.cam = cheap || tier < 0 ? null : CAM_T[t2];
  out.buzz = tier < 0 ? '' : (cheap ? BUZZ_LIGHT[t2] : BUZZ_T[t2]);
  out.squash = cheap || tier < 0 ? 0 : SQUASH_T[t2][0]; out.squashMs = SQUASH_T[t2][1];
  out.pose = cheap ? '' : POSE_NAME[t2] || ''; out.poseMs = POSE_MS_T[t2] || 0;
  return out;
}

/** Kế hoạch vào nước (không bụi đất, không thump đất): giọt có trọng lực, vương miện, vòng sóng. */
export function planWater(tier, quality, cheap, out) {
  const q = qk(quality, cheap);
  out.surface = 'water'; out.tier = tier; out.k = 0.5; out.spread = 1;
  out.dust = 0; out.dustColor = DUST_COLOR.water; out.dustUp = 1; out.dustSize = 0.1;
  out.drops = tier < 0 ? 0 : Math.round(WATER.drops[tier] * q);
  out.crown = tier >= 1 && !cheap ? 1 : 0; out.rings = tier < 0 ? 1 : WATER.rings[tier]; out.sparks = 0;
  out.family = ''; out.debris = 0; out.dMin = 0; out.dMax = 0; out.debrisColor = DEBRIS_COLOR.clod.default;
  out.nDecal = 0;
  out.sound = WATER.sound; out.vol = tier < 0 ? 0.2 : 0.12 + 0.28 * tier / 3;
  out.cam = cheap || tier < 1 ? null : CAM_WATER; out.buzz = tier < 1 ? '' : 'light';
  out.squash = 0; out.squashMs = 0; out.pose = ''; out.poseMs = 0;
  return out;
}

// --- đâm: hạt bụi văng theo pháp tuyến + tiếng gõ. kind = chất của thứ bị đâm (tường / đồ / NPC / bậc đất)
const BUMP = {
  stone: { dust: [6, 12], color: 0xd8d2c4, family: 'chip', debris: [3, 7], dSize: [0.03, 0.06], sound: 'stone' },
  rock: { dust: [6, 12], color: 0xb4b1a8, family: 'chip', debris: [3, 6], dSize: [0.03, 0.06], sound: 'stone' },
  wood: { dust: [4, 9], color: 0xa8855f, family: 'wood', debris: [3, 6], dSize: [0.025, 0.055], sound: 'wood' },
  actor: { dust: [3, 5], color: 0xcfc6b4, family: '', debris: [0, 0], dSize: [0, 0], sound: 'cloth' },
  dirt: { dust: [7, 12], color: 0xa8845c, family: 'clod', debris: [3, 6], dSize: [0.025, 0.055], sound: 'dirt' },
  grass: { dust: [7, 12], color: 0x7fa858, family: 'leaf', debris: [2, 5], dSize: [0.045, 0.085], sound: 'grass' },
  sand: { dust: [8, 14], color: 0xd8c9a2, family: 'clod', debris: [3, 6], dSize: [0.025, 0.045], sound: 'sand' },
  snow: { dust: [8, 14], color: 0xe8eef2, family: 'clod', debris: [3, 6], dSize: [0.025, 0.055], sound: 'snow' },
};
export function planBump(kind, btier, quality, cheap, out) {
  const b = BUMP[kind] || BUMP.stone, q = qk(quality, cheap), t = Math.max(0, btier);
  out.surface = kind; out.tier = t; out.k = 0.5; out.spread = 1;
  out.dust = Math.round(b.dust[t] * q); out.dustColor = b.color; out.dustUp = 0.5; out.dustSize = 0.18;
  out.drops = 0; out.crown = 0; out.rings = 0; out.sparks = 0;
  out.family = b.family; out.debris = Math.round(b.debris[t] * q); out.dMin = b.dSize[0]; out.dMax = b.dSize[1];
  const dc = DEBRIS_COLOR[b.family] || DEBRIS_COLOR.chip; out.debrisColor = dc[kind] || dc.default;
  out.nDecal = 0;
  out.sound = b.sound; out.vol = 0.55 + 0.45 * t;
  out.cam = cheap || btier < 0 ? null : CAM_B[t];
  out.buzz = cheap || btier < 0 ? '' : BUZZ_B[t];
  out.squash = cheap ? 0 : 0.015 + 0.015 * t; out.squashMs = 110 + 50 * t;
  out.pose = cheap || t < 1 ? '' : 'braceWall'; out.poseMs = POSE_MS_B[1];
  return out;
}
/** Kế hoạch đụng trần: camera hất LÊN, ô đầu 0,4 s, không hiệu ứng đáp đất. */
export function planHead(cheap, out) {
  out.surface = 'stone'; out.tier = 0; out.k = 0.5; out.spread = 1;
  out.dust = 0; out.dustColor = 0xb9b3a6; out.dustUp = 0.5; out.dustSize = 0.18;
  out.drops = 0; out.crown = 0; out.rings = 0; out.sparks = 0;
  out.family = ''; out.debris = 0; out.dMin = 0; out.dMax = 0; out.debrisColor = DEBRIS_COLOR.chip.default;
  out.nDecal = 0;
  out.sound = 'head'; out.vol = 0.6;
  out.cam = cheap ? null : CAM_HEAD; out.buzz = 'light';
  out.squash = 0; out.squashMs = 0; out.pose = cheap ? '' : 'headHold'; out.poseMs = POSE_MS_HEAD;
  return out;
}
/** Kế hoạch bật nhảy: 2–3 hạt bụi tại điểm bật (theo nền; từ dưới nước bật lên → giọt). */
export function planTakeoff(surface, quality, cheap, out) {
  const q = qk(quality, cheap), water = surface === 'water';
  out.surface = surface; out.tier = 0; out.k = 0; out.spread = 0.6;
  out.dust = water ? 0 : Math.round(3 * q); out.dustColor = DUST_COLOR[surface] || DUST_COLOR.grass; out.dustUp = 0.6; out.dustSize = 0.2;
  out.drops = water ? Math.round(4 * q) : 0; out.crown = 0; out.rings = 0; out.sparks = 0;
  out.family = ''; out.debris = 0; out.dMin = 0; out.dMax = 0; out.debrisColor = DEBRIS_COLOR.clod.default;
  out.nDecal = 0; out.sound = ''; out.vol = 0;
  out.cam = null; out.buzz = ''; out.squash = cheap ? 0 : -0.02; out.squashMs = 160; out.pose = 'jump'; out.poseMs = 220;
  return out;
}
/** Nền nào để lại dấu chân khi đi: đất / cát (sâu), tuyết, cỏ (vệt sẫm nhẹ); đá / gỗ / nước: không. */
export function footSurface(kind) { return kind === 'dirt' || kind === 'sand' ? 'deep' : kind === 'snow' ? 'snow' : kind === 'grass' ? 'faint' : ''; }
export const FOOT_LIFE = { deep: FOOT_MS, snow: FOOT_MS_SNOW, faint: FOOT_MS * 0.6 };
