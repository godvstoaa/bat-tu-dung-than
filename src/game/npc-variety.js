// ============================================================================
//  ĐỊNH DANH & ĐA DẠNG HOÁ NPC TOÀN CẦU (thuần JS — 0 Three.js / 0 DOM).
//  - 64 bảng màu 8 họ hài hoà (60-30-10, 0 neon, 0 đen thuần).
//  - Kho > 20.000 tên thuần Việt phân giới/tuổi + khớp tuyệt đối giới tính với 8 rig 3D.
//  - Khớp phụ kiện Blender (24 món npc-gear-aaa.glb), chiều cao, bề ngang vai/thân,
//    sắc da (skinShift), độ dệt vải (weave), tốc độ bước đi & kho thoại > 160 câu.
//  - Bộ khử trùng không gian (spatial 40 m) & chữ ký thị giác toàn cục: 0 NPC giống nhau!
// ============================================================================

// [facegen] Khuôn mặt theo Bát Tự (src/game/facegen/facegen.js — THUẦN): NPC chưa có lá số → «lá số tổng hợp»
// thuần seed (KHÔNG chạy analyze) → 12 morph + sắc da + thiên hướng chiều cao / bề ngang (GAN_APPEARANCE).
import { faceFromChart, faceKey, faceWithoutBeard, syntheticChartForNpc } from './facegen/facegen.js';

export function hashStr(str) {
  let h = 2166136261 >>> 0;
  const s = String(str ?? '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export function seededRng(seed) {
  let s = (typeof seed === 'string' ? hashStr(seed) : (seed >>> 0)) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Thông số giải phẫu & giới tính chuẩn của cả 8 rig 3D (public/models/<id>.glb)
// ---------------------------------------------------------------------------
export const RIG_META = Object.freeze({
  hero_m:       Object.freeze({ gender: 'nam', ageMin: 16, ageMax: 42, height: [1.70, 1.82], build: [0.94, 1.07] }),
  npc_merchant: Object.freeze({ gender: 'nam', ageMin: 28, ageMax: 62, height: [1.66, 1.78], build: [0.97, 1.15] }),
  npc_lao:      Object.freeze({ gender: 'nam', ageMin: 56, ageMax: 85, height: [1.59, 1.72], build: [0.91, 1.08] }),
  master:       Object.freeze({ gender: 'nam', ageMin: 40, ageMax: 85, height: [1.67, 1.80], build: [0.94, 1.09] }),
  hero_f:       Object.freeze({ gender: 'nữ',  ageMin: 18, ageMax: 42, height: [1.60, 1.71], build: [0.91, 1.04] }),
  npc_nu:       Object.freeze({ gender: 'nữ',  ageMin: 12, ageMax: 28, height: [1.55, 1.66], build: [0.89, 1.00] }),
  npc_villager: Object.freeze({ gender: 'nữ',  ageMin: 28, ageMax: 58, height: [1.56, 1.67], build: [0.93, 1.08] }),
  npc_ba:       Object.freeze({ gender: 'nữ',  ageMin: 56, ageMax: 85, height: [1.49, 1.60], build: [0.92, 1.08] }),
  // [Meshy 12/2026] 14 rig mới (docs/MESHY-CREDIT-2026-12-MANIFEST.md §7): áo mũ nướng sẵn trong lưới → BAKED_OUTFIT (không gắn mũ/râu/áo choàng 3D)
  npc_thay:     Object.freeze({ gender: 'nam', ageMin: 55, ageMax: 90, height: [1.66, 1.76], build: [0.94, 1.05] }),
  npc_dan:      Object.freeze({ gender: 'nam', ageMin: 30, ageMax: 62, height: [1.62, 1.74], build: [0.95, 1.10] }),
  npc_thuong:   Object.freeze({ gender: 'nam', ageMin: 35, ageMax: 65, height: [1.64, 1.76], build: [1.00, 1.16] }),
  npc_linh:     Object.freeze({ gender: 'nam', ageMin: 19, ageMax: 42, height: [1.70, 1.82], build: [0.98, 1.10] }),
  npc_daosi:    Object.freeze({ gender: 'nam', ageMin: 30, ageMax: 60, height: [1.68, 1.80], build: [0.93, 1.04] }),
  npc_thusinh:  Object.freeze({ gender: 'nam', ageMin: 16, ageMax: 32, height: [1.68, 1.80], build: [0.91, 1.02] }),
  npc_phu:      Object.freeze({ gender: 'nam', ageMin: 18, ageMax: 48, height: [1.64, 1.76], build: [0.98, 1.12] }),
  npc_ngu:      Object.freeze({ gender: 'nam', ageMin: 45, ageMax: 78, height: [1.60, 1.72], build: [0.93, 1.06] }),
  npc_quan:     Object.freeze({ gender: 'nam', ageMin: 35, ageMax: 65, height: [1.68, 1.80], build: [0.98, 1.12] }),
  npc_phunhan:  Object.freeze({ gender: 'nữ',  ageMin: 18, ageMax: 42, height: [1.58, 1.68], build: [0.90, 1.00] }),
  npc_hautra:   Object.freeze({ gender: 'nữ',  ageMin: 15, ageMax: 30, height: [1.55, 1.65], build: [0.90, 1.00] }),
  npc_lang:     Object.freeze({ gender: 'nữ',  ageMin: 28, ageMax: 58, height: [1.55, 1.66], build: [0.92, 1.06] }),
  npc_be:       Object.freeze({ gender: 'nam', ageMin: 6,  ageMax: 12, height: [1.15, 1.35], build: [0.96, 1.04] }),
  npc_begai:    Object.freeze({ gender: 'nữ',  ageMin: 6,  ageMax: 12, height: [1.12, 1.32], build: [0.95, 1.03] }),
});
/** [Meshy 12/2026] rig có áo / mũ / búi tóc nướng sẵn trong lưới: phụ kiện 3D đầu-mặt-cổ-lưng sẽ đâm xuyên → chỉ giữ đồ cầm tay */
export const BAKED_OUTFIT = Object.freeze(new Set(['npc_thay', 'npc_dan', 'npc_thuong', 'npc_linh', 'npc_daosi', 'npc_thusinh', 'npc_phu', 'npc_ngu', 'npc_quan', 'npc_phunhan', 'npc_hautra', 'npc_lang', 'npc_be', 'npc_begai']));
export const CHILD_RIGS = Object.freeze(['npc_be', 'npc_begai']);

export const MALE_RIGS = Object.freeze(['hero_m', 'npc_merchant', 'npc_lao', 'master', 'npc_thay', 'npc_dan', 'npc_thuong', 'npc_linh', 'npc_daosi', 'npc_thusinh', 'npc_phu', 'npc_ngu', 'npc_quan']);
export const FEMALE_RIGS = Object.freeze(['hero_f', 'npc_nu', 'npc_villager', 'npc_ba', 'npc_phunhan', 'npc_hautra', 'npc_lang']);
export const ALL_RIGS = Object.freeze([...MALE_RIGS, ...FEMALE_RIGS]);

// ---------------------------------------------------------------------------
// 64 bảng màu 8 họ hài hoà (primary = áo ngoài, accent = đai/váy, upper = áo trên hero_f)
// HSV [0..1]: S <= 0.78, V in [0.22..0.88] — đúng chuẩn ART_BIBLE §5 (không neon, không đen thuần)
// ---------------------------------------------------------------------------
const PALETTE_FAMILIES = [
  {
    family: 'indigo', tone: 3,
    variants: [
      { id: 'ind_1', p: [0.60, 0.52, 0.40], a: [0.10, 0.56, 0.68], u: [0.58, 0.20, 0.78], w: 1 },
      { id: 'ind_2', p: [0.58, 0.44, 0.52], a: [0.02, 0.62, 0.52], u: [0.56, 0.16, 0.84], w: 0 },
      { id: 'ind_3', p: [0.62, 0.58, 0.34], a: [0.08, 0.46, 0.64], u: [0.12, 0.12, 0.86], w: 2 },
      { id: 'ind_4', p: [0.56, 0.38, 0.58], a: [0.05, 0.54, 0.46], u: [0.57, 0.24, 0.74], w: 0 },
      { id: 'ind_5', p: [0.61, 0.48, 0.45], a: [0.36, 0.42, 0.54], u: [0.11, 0.14, 0.82], w: 1 },
      { id: 'ind_6', p: [0.57, 0.30, 0.64], a: [0.99, 0.56, 0.48], u: [0.59, 0.18, 0.82], w: 2 },
      { id: 'ind_7', p: [0.63, 0.54, 0.36], a: [0.12, 0.64, 0.74], u: [0.54, 0.22, 0.76], w: 3 },
      { id: 'ind_8', p: [0.59, 0.40, 0.48], a: [0.07, 0.48, 0.42], u: [0.60, 0.14, 0.85], w: 0 },
    ],
  },
  {
    family: 'pine', tone: 1,
    variants: [
      { id: 'pin_1', p: [0.34, 0.46, 0.46], a: [0.08, 0.52, 0.66], u: [0.32, 0.18, 0.80], w: 0 },
      { id: 'pin_2', p: [0.28, 0.40, 0.52], a: [0.02, 0.58, 0.46], u: [0.12, 0.14, 0.85], w: 1 },
      { id: 'pin_3', p: [0.38, 0.54, 0.40], a: [0.11, 0.60, 0.72], u: [0.36, 0.22, 0.76], w: 2 },
      { id: 'pin_4', p: [0.31, 0.34, 0.58], a: [0.06, 0.48, 0.42], u: [0.30, 0.16, 0.82], w: 0 },
      { id: 'pin_5', p: [0.40, 0.48, 0.48], a: [0.98, 0.52, 0.50], u: [0.39, 0.20, 0.78], w: 1 },
      { id: 'pin_6', p: [0.26, 0.38, 0.56], a: [0.09, 0.54, 0.58], u: [0.11, 0.12, 0.84], w: 3 },
      { id: 'pin_7', p: [0.35, 0.52, 0.42], a: [0.13, 0.44, 0.70], u: [0.33, 0.24, 0.74], w: 2 },
      { id: 'pin_8', p: [0.30, 0.42, 0.44], a: [0.04, 0.50, 0.48], u: [0.28, 0.18, 0.80], w: 0 },
    ],
  },
  {
    family: 'ochre', tone: 5,
    variants: [
      { id: 'och_1', p: [0.10, 0.54, 0.62], a: [0.02, 0.58, 0.42], u: [0.11, 0.22, 0.84], w: 0 },
      { id: 'och_2', p: [0.08, 0.48, 0.56], a: [0.58, 0.44, 0.44], u: [0.12, 0.18, 0.80], w: 1 },
      { id: 'och_3', p: [0.12, 0.60, 0.68], a: [0.05, 0.52, 0.38], u: [0.09, 0.24, 0.82], w: 2 },
      { id: 'och_4', p: [0.09, 0.42, 0.64], a: [0.36, 0.46, 0.48], u: [0.10, 0.16, 0.86], w: 0 },
      { id: 'och_5', p: [0.11, 0.56, 0.54], a: [0.99, 0.60, 0.46], u: [0.12, 0.20, 0.78], w: 3 },
      { id: 'och_6', p: [0.07, 0.50, 0.50], a: [0.11, 0.50, 0.72], u: [0.08, 0.22, 0.76], w: 1 },
      { id: 'och_7', p: [0.13, 0.46, 0.66], a: [0.03, 0.48, 0.44], u: [0.11, 0.15, 0.85], w: 2 },
      { id: 'och_8', p: [0.09, 0.58, 0.58], a: [0.60, 0.40, 0.40], u: [0.10, 0.24, 0.80], w: 0 },
    ],
  },
  {
    family: 'russet', tone: 2,
    variants: [
      { id: 'rus_1', p: [0.01, 0.62, 0.54], a: [0.10, 0.54, 0.68], u: [0.02, 0.22, 0.82], w: 2 },
      { id: 'rus_2', p: [0.98, 0.58, 0.48], a: [0.12, 0.30, 0.78], u: [0.99, 0.18, 0.84], w: 1 },
      { id: 'rus_3', p: [0.03, 0.54, 0.58], a: [0.59, 0.42, 0.38], u: [0.04, 0.24, 0.78], w: 0 },
      { id: 'rus_4', p: [0.97, 0.64, 0.44], a: [0.08, 0.56, 0.64], u: [0.11, 0.14, 0.86], w: 2 },
      { id: 'rus_5', p: [0.02, 0.48, 0.52], a: [0.36, 0.44, 0.48], u: [0.01, 0.20, 0.80], w: 3 },
      { id: 'rus_6', p: [0.00, 0.60, 0.46], a: [0.11, 0.62, 0.72], u: [0.98, 0.24, 0.76], w: 1 },
      { id: 'rus_7', p: [0.04, 0.52, 0.60], a: [0.07, 0.46, 0.38], u: [0.03, 0.18, 0.83], w: 0 },
      { id: 'rus_8', p: [0.99, 0.50, 0.56], a: [0.58, 0.38, 0.44], u: [0.96, 0.20, 0.82], w: 2 },
    ],
  },
  {
    family: 'plum', tone: 4,
    variants: [
      { id: 'plm_1', p: [0.78, 0.42, 0.46], a: [0.11, 0.54, 0.72], u: [0.77, 0.20, 0.80], w: 2 },
      { id: 'plm_2', p: [0.83, 0.38, 0.52], a: [0.12, 0.26, 0.80], u: [0.82, 0.18, 0.84], w: 1 },
      { id: 'plm_3', p: [0.74, 0.46, 0.40], a: [0.03, 0.54, 0.50], u: [0.75, 0.22, 0.76], w: 0 },
      { id: 'plm_4', p: [0.86, 0.34, 0.56], a: [0.56, 0.36, 0.52], u: [0.85, 0.16, 0.82], w: 2 },
      { id: 'plm_5', p: [0.76, 0.50, 0.44], a: [0.09, 0.58, 0.68], u: [0.12, 0.12, 0.85], w: 3 },
      { id: 'plm_6', p: [0.80, 0.36, 0.48], a: [0.35, 0.42, 0.54], u: [0.79, 0.22, 0.78], w: 1 },
      { id: 'plm_7', p: [0.88, 0.40, 0.50], a: [0.10, 0.48, 0.70], u: [0.87, 0.18, 0.82], w: 2 },
      { id: 'plm_8', p: [0.72, 0.44, 0.42], a: [0.02, 0.56, 0.46], u: [0.73, 0.20, 0.76], w: 0 },
    ],
  },
  {
    family: 'ivory', tone: 6,
    variants: [
      { id: 'ivo_1', p: [0.11, 0.14, 0.80], a: [0.59, 0.48, 0.44], u: [0.11, 0.10, 0.88], w: 2 },
      { id: 'ivo_2', p: [0.56, 0.14, 0.76], a: [0.02, 0.58, 0.48], u: [0.55, 0.10, 0.86], w: 1 },
      { id: 'ivo_3', p: [0.10, 0.18, 0.74], a: [0.35, 0.46, 0.50], u: [0.10, 0.12, 0.84], w: 0 },
      { id: 'ivo_4', p: [0.14, 0.12, 0.82], a: [0.08, 0.52, 0.64], u: [0.14, 0.09, 0.88], w: 2 },
      { id: 'ivo_5', p: [0.58, 0.16, 0.72], a: [0.78, 0.40, 0.48], u: [0.57, 0.12, 0.84], w: 3 },
      { id: 'ivo_6', p: [0.09, 0.20, 0.76], a: [0.05, 0.50, 0.38], u: [0.09, 0.14, 0.85], w: 0 },
      { id: 'ivo_7', p: [0.46, 0.14, 0.78], a: [0.10, 0.56, 0.68], u: [0.46, 0.10, 0.86], w: 2 },
      { id: 'ivo_8', p: [0.12, 0.15, 0.70], a: [0.99, 0.52, 0.50], u: [0.12, 0.12, 0.82], w: 1 },
    ],
  },
  {
    family: 'teal', tone: 1,
    variants: [
      { id: 'tel_1', p: [0.49, 0.48, 0.52], a: [0.10, 0.54, 0.70], u: [0.48, 0.20, 0.80], w: 2 },
      { id: 'tel_2', p: [0.46, 0.42, 0.58], a: [0.02, 0.56, 0.48], u: [0.45, 0.16, 0.84], w: 1 },
      { id: 'tel_3', p: [0.52, 0.52, 0.44], a: [0.12, 0.32, 0.78], u: [0.51, 0.22, 0.76], w: 0 },
      { id: 'tel_4', p: [0.48, 0.36, 0.62], a: [0.06, 0.48, 0.42], u: [0.47, 0.15, 0.85], w: 2 },
      { id: 'tel_5', p: [0.54, 0.46, 0.48], a: [0.99, 0.54, 0.50], u: [0.53, 0.20, 0.78], w: 3 },
      { id: 'tel_6', p: [0.44, 0.44, 0.54], a: [0.09, 0.52, 0.64], u: [0.44, 0.18, 0.82], w: 1 },
      { id: 'tel_7', p: [0.50, 0.56, 0.42], a: [0.11, 0.58, 0.72], u: [0.49, 0.24, 0.74], w: 0 },
      { id: 'tel_8', p: [0.47, 0.38, 0.60], a: [0.78, 0.38, 0.46], u: [0.46, 0.16, 0.83], w: 2 },
    ],
  },
  {
    family: 'walnut', tone: 7,
    variants: [
      { id: 'wal_1', p: [0.06, 0.48, 0.36], a: [0.11, 0.54, 0.66], u: [0.07, 0.22, 0.72], w: 0 },
      { id: 'wal_2', p: [0.05, 0.42, 0.32], a: [0.58, 0.42, 0.48], u: [0.11, 0.14, 0.78], w: 1 },
      { id: 'wal_3', p: [0.08, 0.44, 0.40], a: [0.35, 0.44, 0.46], u: [0.08, 0.20, 0.74], w: 0 },
      { id: 'wal_4', p: [0.04, 0.50, 0.34], a: [0.02, 0.56, 0.52], u: [0.05, 0.24, 0.68], w: 3 },
      { id: 'wal_5', p: [0.07, 0.36, 0.44], a: [0.49, 0.42, 0.50], u: [0.10, 0.16, 0.76], w: 1 },
      { id: 'wal_6', p: [0.05, 0.54, 0.30], a: [0.10, 0.48, 0.70], u: [0.06, 0.20, 0.70], w: 2 },
      { id: 'wal_7', p: [0.09, 0.38, 0.42], a: [0.99, 0.52, 0.46], u: [0.12, 0.14, 0.80], w: 0 },
      { id: 'wal_8', p: [0.06, 0.46, 0.38], a: [0.60, 0.46, 0.42], u: [0.07, 0.22, 0.72], w: 1 },
    ],
  },
];

export const NPC_PALETTES = Object.freeze(
  PALETTE_FAMILIES.flatMap((f) =>
    f.variants.map((v) => Object.freeze({
      id: v.id,
      family: f.family,
      tone: f.tone,
      primary: Object.freeze(v.p),
      accent: Object.freeze(v.a),
      upper: Object.freeze(v.u),
      weave: v.w,
    })),
  ),
);

const PALETTES_BY_GUA = Object.freeze({
  li:   ['russet', 'ochre', 'ivory', 'plum', 'walnut', 'indigo', 'teal', 'pine'],
  kun:  ['ochre', 'walnut', 'pine', 'ivory', 'russet', 'teal', 'indigo', 'plum'],
  dui:  ['ivory', 'teal', 'plum', 'ochre', 'russet', 'indigo', 'pine', 'walnut'],
  qian: ['ivory', 'indigo', 'ochre', 'walnut', 'teal', 'plum', 'russet', 'pine'],
  kan:  ['indigo', 'teal', 'ivory', 'walnut', 'plum', 'pine', 'ochre', 'russet'],
  gen:  ['walnut', 'ochre', 'pine', 'indigo', 'ivory', 'russet', 'teal', 'plum'],
  zhen: ['pine', 'indigo', 'walnut', 'russet', 'teal', 'ochre', 'ivory', 'plum'],
  xun:  ['pine', 'teal', 'ivory', 'ochre', 'plum', 'walnut', 'indigo', 'russet'],
});

// ---------------------------------------------------------------------------
// Kho > 20.000 tên thuần Việt theo giới/tuổi (0 trùng lặp, 0 ngoại ngữ)
// ---------------------------------------------------------------------------
export const HO_VI = Object.freeze([
  'Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương',
  'Lý', 'Phan', 'Trịnh', 'Đinh', 'Lâm', 'Tô', 'Hà', 'Lưu', 'Mạnh', 'Tiêu', 'Đường', 'Diệp',
  'Hàn', 'Bạch', 'Từ', 'Ôn', 'Tạ', 'Thẩm', 'Tần', 'Hứa', 'Lữ', 'Vương', 'Triệu', 'Tôn',
  'Chu', 'Trương', 'Mạc', 'Kiều', 'Cao', 'Thái', 'Phùng', 'Đoàn', 'Đào', 'La', 'Thạch', 'Lục',
  'Khổng', 'Cảnh', 'Vân', 'Giang', 'Tống', 'Thôi', 'Quách', 'Viên', 'Nghiêm', 'Hạ', 'Phương', 'Thi',
  'Du', 'Âu', 'Tăng', 'Lương', 'Châu', 'Quản', 'Sử', 'Cố', 'Khâu', 'Thư', 'Sầm', 'Võ',
]);

export const DEM_NAM = Object.freeze([
  'Văn', 'Minh', 'Đức', 'Quang', 'Hữu', 'Gia', 'Bảo', 'Thiện', 'Khắc', 'Thanh', 'Công', 'Chính',
]);

export const TEN_NAM = Object.freeze([
  'Hùng', 'Tuấn', 'Dũng', 'Hải', 'Sơn', 'Long', 'Phúc', 'Khôi', 'Nam', 'Trung', 'Thành', 'Kiên',
  'Cường', 'Hoàng', 'Phong', 'Tùng', 'Bách', 'Huy', 'Đạt', 'Khoa', 'Tài', 'Lộc', 'Thịnh', 'Vượng',
  'Hiếu', 'Nghĩa', 'Nhân', 'Lễ', 'Trí', 'Tín', 'Khanh', 'Vinh', 'Toàn', 'Bình', 'Tâm', 'Khang',
  'Vũ', 'Triết', 'Lâm', 'Quân', 'Hưng', 'Sĩ', 'Mạnh', 'Tiến', 'Thắng', 'Quyết', 'Liệt', 'Cang',
  'Hổ', 'Báo', 'Hạc', 'Chấn', 'Tuân', 'Định', 'Nghiêm', 'Trọng', 'Thúc', 'Quý', 'Bá', 'Hào',
  'Phú', 'Phát', 'Thọ', 'Lượng', 'Duy', 'Tuệ', 'Đăng', 'Triều', 'Nguyên', 'Kỳ', 'Đông', 'Tân',
]);

export const DEM_NU = Object.freeze([
  'Thị', 'Ngọc', 'Thanh', 'Minh', 'Thu', 'Xuân', 'Bích', 'Phương', 'Kim', 'Tú', 'Khánh', 'Mỹ',
]);

export const TEN_NU = Object.freeze([
  'Lan', 'Mai', 'Hương', 'Thảo', 'Linh', 'Hà', 'Trang', 'Yến', 'Vy', 'Hạnh', 'Nhung', 'Quỳnh',
  'Hoa', 'Cúc', 'Sen', 'Trúc', 'Liễu', 'Huệ', 'Đào', 'Lệ', 'Loan', 'Phượng', 'Oanh', 'Nhạn',
  'Tuyết', 'Sương', 'Nguyệt', 'Thủy', 'Tiên', 'Nga', 'Diễm', 'Kiều', 'Dung', 'Thúy', 'Hiền', 'Hòa',
  'Duyên', 'Diệp', 'Nụ', 'Tâm', 'Nhã', 'Đoan', 'Thục', 'Cầm', 'Mộng', 'Huyền', 'Châu', 'Băng',
  'Trinh', 'Ánh', 'Chi', 'Tường', 'Vân', 'Giang', 'Thư', 'Anh', 'Liên', 'Đài', 'Ngân', 'Quế',
  'Phúc', 'Lộc', 'Trâm', 'Bình', 'Yên', 'Miên', 'Khuyên', 'Mơ', 'Thơm', 'Mận', 'Lành', 'Thuận',
]);

// ---------------------------------------------------------------------------
// Nhận diện & kiểm chứng giới tính theo tên + chức danh (0 sai sót rig nam/nữ)
// ---------------------------------------------------------------------------
const FORCE_MALE_RE = /(?<!\p{L})(lão|lão ông|lão nông|lão lái|cụ ông|ông|bá|chú|anh|công tử|thư sinh|tăng nhân|đạo sĩ|đạo đồng|vệ binh|lính|phu|tiểu thương|tiên sinh|tiên đồng|đồng tử|tiểu đồng|trưởng lão|đệ tử|đấu sĩ|võ sĩ|thủ thư|lang trung|chưởng quỹ|chưởng quầy|tiểu nhị|thầy|quan|trạm trưởng|thợ rèn|thợ mộc|thợ gốm|quản gia|người trông phủ|học trò|thợ phụ|thợ trẻ|kiếm tôn|lôi tôn|phán quan|chân nhân|đạo nhân|thiền sư|sứ giả|yểm sư|cầm sư|cổ sư|đan sư|dược sư|trận pháp sư|họa sư|trà sư|hiệu úy|thủ vệ|tuần kiểm|tuần vệ|giáp sĩ|đội chính|kiêu kỵ|hiển vệ|quản kho|khách thương|thợ săn)(?!\p{L})/iu;
const FORCE_FEMALE_RE = /(?<!\p{L})(bà|cụ bà|thím|cô|chị|nương|cầm nương|tiểu thư|tiểu muội|phu nhân|đại tẩu|thị nữ|ca kỹ|thiếu nữ|tiên nữ|trà nương|dược nữ|nữ kiếm tu|nữ|cô nương|giúp việc|mụ)(?!\p{L})/iu;

const FEMALE_GIVEN_SET = new Set(TEN_NU.map((x) => x.toLowerCase()));
const MALE_GIVEN_SET = new Set(TEN_NAM.map((x) => x.toLowerCase()));
const FEMALE_MIDDLE_SET = new Set(['thị', 'bích', 'kim', 'tú', 'mỹ', 'ngọc']);
const MALE_MIDDLE_SET = new Set(['văn', 'hữu', 'đức', 'công', 'khắc', 'quang', 'chính', 'bá', 'trọng', 'thúc', 'lão', 'chú']);

export function inferGenderFromText(name = '', role = '') {
  const full = `${role} ${name}`.trim();
  if (FORCE_FEMALE_RE.test(full)) return 'nữ';
  if (FORCE_MALE_RE.test(full)) return 'nam';
  const tokens = String(name || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length >= 2) {
    const last = tokens[tokens.length - 1];
    const mid = tokens.length >= 3 ? tokens[tokens.length - 2] : '';
    if (FEMALE_MIDDLE_SET.has(mid)) return 'nữ';
    if (MALE_MIDDLE_SET.has(mid)) return 'nam';
    const inF = FEMALE_GIVEN_SET.has(last);
    const inM = MALE_GIVEN_SET.has(last);
    if (inF && !inM) return 'nữ';
    if (inM && !inF) return 'nam';
  }
  return null;
}

export function validateNpcGenderRig(npc) {
  if (!npc || !npc.look || !RIG_META[npc.look]) {
    return { ok: false, reason: `rig không hợp lệ: ${npc?.look}` };
  }
  const rigGender = RIG_META[npc.look].gender;
  const inferred = npc.gender || inferGenderFromText(npc.name, npc.role);
  if (!inferred) return { ok: true, rigGender, expectedGender: rigGender };
  if (inferred !== rigGender) {
    return { ok: false, rigGender, expectedGender: inferred, reason: `lệch giới: "${npc.name}" (${npc.role}) là ${inferred} nhưng mang rig ${npc.look} (${rigGender})` };
  }
  return { ok: true, rigGender, expectedGender: inferred };
}

export function pickCompatibleRig({ gender = null, age = null, roleKey = 'traveler', seed = 0 } = {}) {
  const r = seededRng(seed);
  const pools = {
    guard:       ['hero_m', 'npc_merchant', 'npc_linh', 'npc_linh'],
    farmer:      gender === 'nữ' ? ['npc_ba', 'npc_villager', 'npc_lang'] : ['npc_lao', 'hero_m', 'npc_dan', 'npc_dan'],
    porter:      ['npc_lao', 'hero_m', 'npc_phu', 'npc_phu', 'npc_dan'],
    vendor:      gender === 'nữ' ? ['npc_villager', 'npc_ba', 'hero_f', 'npc_nu', 'npc_hautra', 'npc_lang'] : ['npc_merchant', 'npc_lao', 'hero_m', 'npc_thuong', 'npc_dan'],
    merchant:    gender === 'nữ' ? ['npc_villager', 'hero_f', 'npc_phunhan'] : ['npc_merchant', 'master', 'hero_m', 'npc_thuong', 'npc_thuong'],
    scholar:     gender === 'nữ' ? ['hero_f', 'npc_nu', 'npc_phunhan'] : ['master', 'hero_m', 'npc_merchant', 'npc_thusinh', 'npc_thusinh'],
    official:    gender === 'nữ' ? ['hero_f', 'npc_villager', 'npc_phunhan'] : ['master', 'npc_merchant', 'npc_quan', 'npc_quan'],
    daoist:      gender === 'nữ' ? ['hero_f', 'npc_nu', 'npc_ba'] : ['master', 'npc_lao', 'hero_m', 'npc_daosi', 'npc_daosi', 'npc_thay'],
    monk:        gender === 'nữ' ? ['npc_ba', 'npc_villager'] : ['npc_lao', 'master', 'npc_thay'],
    boat:        gender === 'nữ' ? ['npc_villager', 'npc_ba', 'npc_nu', 'hero_f'] : ['npc_lao', 'hero_m', 'npc_ngu', 'npc_ngu'],
    waiter:      gender === 'nữ' ? ['npc_nu', 'hero_f', 'npc_hautra', 'npc_hautra'] : ['hero_m', 'npc_dan'],
    storyteller: gender === 'nữ' ? ['hero_f', 'npc_villager'] : ['master', 'npc_lao', 'npc_thay'],
    sword:       gender === 'nữ' ? ['hero_f', 'npc_nu'] : ['hero_m'],
    immortal:    gender === 'nữ' ? ['hero_f', 'npc_nu'] : ['hero_m', 'master'],
    maid:        ['npc_nu', 'hero_f', 'npc_hautra'],
    child:       gender === 'nữ' ? ['npc_begai', 'npc_begai', 'npc_nu'] : ['npc_be', 'npc_be', 'hero_m'],
    tailor:      gender === 'nam' ? ['npc_merchant', 'hero_m'] : ['npc_villager', 'hero_f', 'npc_ba', 'npc_phunhan'],
    craftsman:   gender === 'nữ' ? ['npc_villager', 'hero_f', 'npc_lang'] : ['npc_lao', 'hero_m', 'npc_merchant', 'npc_dan', 'npc_phu'],
    steward:     gender === 'nữ' ? ['npc_ba', 'npc_villager', 'npc_phunhan'] : ['master', 'npc_merchant', 'npc_lao', 'npc_quan'],
    gardener:    gender === 'nữ' ? ['npc_ba', 'npc_villager', 'npc_lang', 'npc_lang'] : ['npc_lao', 'hero_m', 'npc_dan'],
    guest:       gender === 'nữ' ? ['hero_f', 'npc_nu', 'npc_villager', 'npc_ba', 'npc_phunhan'] : ['hero_m', 'npc_merchant', 'master', 'npc_lao', 'npc_thuong', 'npc_thusinh'],
    traveler:    gender === 'nữ' ? FEMALE_RIGS : gender === 'nam' ? MALE_RIGS : ALL_RIGS,
  };
  let cand = [...(pools[roleKey] || pools.traveler)];
  if (gender) cand = cand.filter((id) => RIG_META[id].gender === gender);
  if (Number.isFinite(age)) {
    const aged = cand.filter((id) => age >= RIG_META[id].ageMin - 6 && age <= RIG_META[id].ageMax + 6);
    if (aged.length) cand = aged;
  }
  if (!cand.length) cand = gender === 'nữ' ? [...FEMALE_RIGS] : [...MALE_RIGS];
  return cand[Math.floor(r() * cand.length)];
}

// ---------------------------------------------------------------------------
// Kho phụ kiện 24 món theo vai nghề & giới/tuổi
// ---------------------------------------------------------------------------
const ROLE_GEAR = {
  guard:       { head: ['npc_hat_guard', 'npc_hair_ribbon'], face: ['npc_beard_goatee', null], collar: [null, 'npc_shawl_collar'], back: ['npc_back_sword', null], hand: ['npc_hand_spear', null] },
  farmer:      { head: ['npc_hat_conical', null], face: ['npc_beard_long', 'npc_beard_goatee', null], collar: ['npc_cloak_straw', null], back: ['npc_back_basket', null], hand: [null] },
  porter:      { head: ['npc_hat_waiter', 'npc_hat_conical', null], face: [null], collar: ['npc_cloak_straw', null], back: ['npc_back_basket', 'npc_back_scrolls'], hand: [null] },
  vendor:      { head: ['npc_hat_merchant', 'npc_hat_conical', 'npc_hat_waiter', 'npc_hair_jadebun', null], face: ['npc_beard_goatee', null], collar: ['npc_shawl_collar', null], back: ['npc_back_basket', 'npc_back_gourd', null], hand: ['npc_hand_abacus', 'npc_hand_fan', null] },
  merchant:    { head: ['npc_hat_merchant', 'npc_hat_scholar', 'npc_hair_jadebun'], face: ['npc_beard_goatee', 'npc_beard_long', null], collar: ['npc_shawl_collar', null], back: ['npc_back_gourd', 'npc_back_umbrella', null], hand: ['npc_hand_abacus', 'npc_hand_fan', null] },
  scholar:     { head: ['npc_hat_scholar', 'npc_hair_ribbon', 'npc_hair_jadebun'], face: ['npc_beard_goatee', 'npc_beard_long', null], collar: ['npc_shawl_collar', null], back: ['npc_back_scrolls', 'npc_back_umbrella', null], hand: ['npc_hand_fan', 'npc_hand_lantern', null] },
  official:    { head: ['npc_hat_official', 'npc_hat_scholar'], face: ['npc_beard_long', 'npc_beard_goatee'], collar: ['npc_shawl_collar', null], back: ['npc_back_scrolls', null], hand: ['npc_hand_fan', 'npc_hand_abacus'] },
  daoist:      { head: ['npc_hat_daoist', 'npc_hair_ribbon', 'npc_hat_veiled'], face: ['npc_beard_long', 'npc_beard_goatee', null], collar: ['npc_shawl_collar', null], back: ['npc_back_gourd', 'npc_back_sword', 'npc_back_scrolls', null], hand: ['npc_hand_whisk', 'npc_hand_fan', 'npc_hand_lantern'] },
  monk:        { head: [null, 'npc_hat_conical'], face: ['npc_beard_long', null], collar: [null], back: ['npc_back_basket', 'npc_back_umbrella', null], hand: ['npc_hand_whisk', 'npc_hand_lantern', null] },
  boat:        { head: ['npc_hat_conical', 'npc_hat_waiter', 'npc_hair_jadebun'], face: ['npc_beard_long', 'npc_beard_goatee', null], collar: ['npc_cloak_straw', 'npc_shawl_collar', null], back: ['npc_back_basket', 'npc_back_gourd', null], hand: ['npc_hand_lantern', null] },
  waiter:      { head: ['npc_hat_waiter', 'npc_hair_jadebun'], face: [null], collar: [null, 'npc_shawl_collar'], back: [null], hand: ['npc_hand_lantern', 'npc_hand_abacus', null] },
  storyteller: { head: ['npc_hat_scholar', 'npc_hat_merchant', 'npc_hair_jadebun'], face: ['npc_beard_long', 'npc_beard_goatee'], collar: ['npc_shawl_collar', null], back: [null], hand: ['npc_hand_fan', 'npc_hand_whisk'] },
  sword:       { head: ['npc_hair_ribbon', 'npc_hat_veiled', 'npc_hair_jadebun'], face: ['npc_beard_goatee', null], collar: ['npc_shawl_collar', null], back: ['npc_back_sword'], hand: [null] },
  immortal:    { head: ['npc_hat_daoist', 'npc_hair_jadebun', 'npc_hair_ribbon'], face: ['npc_beard_long', null], collar: ['npc_shawl_collar', null], back: ['npc_back_gourd', 'npc_back_sword', 'npc_back_scrolls', null], hand: ['npc_hand_whisk', 'npc_hand_lantern', 'npc_hand_fan'] },
  maid:        { head: ['npc_hair_jadebun', 'npc_hat_veiled', 'npc_hair_ribbon'], face: [null], collar: ['npc_shawl_collar', null], back: [null], hand: ['npc_hand_fan', 'npc_hand_lantern', null] },
  child:       { head: ['npc_hair_jadebun', 'npc_hair_ribbon', 'npc_hat_conical', null], face: [null], collar: [null], back: ['npc_back_basket', null], hand: ['npc_hand_lantern', null] },
  tailor:      { head: ['npc_hair_jadebun', 'npc_hat_veiled'], face: [null], collar: ['npc_shawl_collar'], back: [null], hand: ['npc_hand_fan', null] },
  craftsman:   { head: ['npc_hat_waiter', 'npc_hat_conical', 'npc_hat_merchant', null], face: ['npc_beard_goatee', null], collar: ['npc_cloak_straw', null], back: ['npc_back_basket', 'npc_back_scrolls', null], hand: ['npc_hand_abacus', null] },
  steward:     { head: ['npc_hat_merchant', 'npc_hat_scholar', 'npc_hat_official'], face: ['npc_beard_long', 'npc_beard_goatee'], collar: ['npc_shawl_collar', null], back: [null], hand: ['npc_hand_fan', 'npc_hand_abacus'] },
  gardener:    { head: ['npc_hat_conical', 'npc_hat_waiter', null], face: ['npc_beard_long', null], collar: ['npc_cloak_straw', null], back: ['npc_back_basket', null], hand: [null] },
  guest:       { head: ['npc_hat_scholar', 'npc_hat_merchant', 'npc_hat_veiled', 'npc_hair_jadebun', 'npc_hair_ribbon', null], face: ['npc_beard_goatee', 'npc_beard_long', null], collar: ['npc_shawl_collar', null], back: [null], hand: ['npc_hand_fan', null] },
  traveler:    { head: ['npc_hat_conical', 'npc_hat_veiled', 'npc_hat_scholar', 'npc_hat_merchant', 'npc_hat_waiter', 'npc_hair_jadebun', 'npc_hair_ribbon', null], face: ['npc_beard_goatee', 'npc_beard_long', null], collar: ['npc_shawl_collar', 'npc_cloak_straw', null], back: ['npc_back_basket', 'npc_back_scrolls', 'npc_back_sword', 'npc_back_gourd', 'npc_back_umbrella', null], hand: ['npc_hand_fan', 'npc_hand_lantern', 'npc_hand_umbrella' /* fallback ignored */, null] },
};

const VALID_GEARS = new Set([
  'npc_hat_conical', 'npc_hat_veiled', 'npc_hat_scholar', 'npc_hat_merchant', 'npc_hat_waiter',
  'npc_hat_guard', 'npc_hat_daoist', 'npc_hat_official', 'npc_hair_jadebun', 'npc_hair_ribbon',
  'npc_beard_long', 'npc_beard_goatee', 'npc_shawl_collar', 'npc_cloak_straw',
  'npc_back_basket', 'npc_back_scrolls', 'npc_back_sword', 'npc_back_gourd', 'npc_back_umbrella',
  'npc_hand_fan', 'npc_hand_whisk', 'npc_hand_lantern', 'npc_hand_abacus', 'npc_hand_spear',
]);
ROLE_GEAR.traveler.hand = ['npc_hand_fan', 'npc_hand_lantern', 'npc_hand_abacus', null];

export function inferRoleKey(role = '', name = '', explicit = null) {
  if (explicit && ROLE_GEAR[explicit]) return explicit;
  const txt = `${role} ${name}`.toLowerCase();
  if (/tiên đồng|tiên nữ/.test(txt)) return 'immortal';
  if (/thủ thành|vệ binh|lính|gác cổng|bảo vệ|hiệu úy|thủ vệ|tuần kiểm|tuần vệ|giáp sĩ|đội chính|kiêu kỵ|hiển vệ/.test(txt)) return 'guard';
  if (/chủ đò/.test(txt)) return 'boat';
  if (/tiểu nhị/.test(txt)) return 'waiter';
  if (/thuyết thư|kể chuyện/.test(txt)) return 'storyteller';
  if (/quản gia|trông phủ/.test(txt)) return 'steward';
  if (/thị nữ|giúp việc|ca kỹ|trà nương/.test(txt)) return 'maid';
  if (/làm vườn/.test(txt)) return 'gardener';
  if (/nông gia|lão nông/.test(txt)) return 'farmer';
  if (/khuân vác/.test(txt)) return 'porter';
  if (/kiếm|võ sĩ|đấu sĩ/.test(txt)) return 'sword';
  if (/tăng nhân|thiền sư|sư|vân cốc/.test(txt)) return 'monk';
  if (/đạo sĩ|đan sư|dược sư|hái thuốc|đạo đồng|tán tu|chân nhân|đạo nhân|sứ giả|tàng|giữ|luyện đan/.test(txt)) return 'daoist';
  if (/quan|phán quan|trạm trưởng/.test(txt)) return 'official';
  if (/thư sinh|học đồ|thủ thư|cầm sư|trận pháp|địa lý|họa sư|tiên sinh|khổng/.test(txt)) return 'scholar';
  if (/thợ may|bà tư/.test(txt)) return 'tailor';
  if (/thợ |lò |mộc|gốm|rèn/.test(txt)) return 'craftsman';
  if (/chưởng|quản kho|tiền trang|trà sư|lang trung|chủ /.test(txt)) return 'merchant';
  if (/bán|tiểu thương|đi chợ/.test(txt)) return 'vendor';
  if (/con nhà|bé /.test(txt)) return 'child';
  if (/khách/.test(txt) && !/phương xa|xem bói/.test(txt)) return 'guest';
  return 'traveler';
}

// ---------------------------------------------------------------------------
// Kho thoại phong phú (> 160 câu thuần Việt theo cung & nghề)
// ---------------------------------------------------------------------------
export const ROLE_BARKS = Object.freeze({
  guard: [
    'Đứng gác đúng canh, trong thành giữ lệ ngay từ cửa khẩu.',
    'Khách đường xa mới tới nhớ ghé bảng chỉ đường trước quảng trường.',
    'Giờ Ngọ đổi phiên gác, người qua cổng cứ đi thong thả.',
    'Thành Bát Quái tám cửa thông nhau, đi lạc thì hỏi đội tuần tra.',
    'Gió đổi chiều từ hướng cổng thành, trời hôm nay dễ đi lại.',
    'Cẩn thận hành lý khi qua đoạn chợ đông gần đại lộ.',
  ],
  farmer: [
    'Đất ẩm sương sớm, sáng nay nhổ cỏ xong kịp nắng trưa.',
    'Hạt giống mùa này mẩy hơn năm ngoái, chỉ mong mưa thuận.',
    'Nước kênh dẫn vào ruộng trong veo, lúa lên xanh mượt.',
    'Làm nghề đồng áng nhìn trời nhìn đất là biết thời tiết.',
    'Sáng gánh bó rau ra chợ sớm, chiều về tưới luống cải.',
    'Trời hửng nắng sớm thế này phơi thóc là đẹp nhất.',
  ],
  porter: [
    'Chuyến hàng này nặng tay thật, may mà đường lát đá phẳng.',
    'Từ bến thuyền vác lên tới phố giữa cũng toát mồ hôi.',
    'Có sức khỏe là có cơm ăn, sáng làm sớm chiều nghỉ sớm.',
    'Tránh lối cho xe hàng qua với khách ơi!',
    'Mỗi ngày vài chục chuyến, thuộc từng viên gạch trên phố này.',
  ],
  vendor: [
    'Hàng mới bày ra sạp đây, khách ghé xem thử một món!',
    'Đồ thủ công làm kỹ lắm, cầm lên là thấy khác ngay.',
    'Chợ hôm nay đông từ sớm, giá vẫn giữ như mọi ngày.',
    'Khách mua làm quà hay bày trong nhà tôi chọn giúp cho.',
    'Mời khách ghé qua xem hàng, không mua đứng ngắm cũng vui.',
    'Nắng lên rồi, sạp bên kia cũng vừa mở hàng đấy.',
  ],
  merchant: [
    'Buôn có bạn, bán có phường — giữ chữ tín là trên hết.',
    'Sổ sách hôm nay cộng đủ cả thu lẫn chi, không sai một đồng.',
    'Hàng từ tám hướng tụ về thành này nên món gì cũng có.',
    'Xem người biết tính, chọn hàng đúng nhu cầu khách mới bền.',
    'Chén trà nóng tiếp khách quen, chuyện làm ăn dễ bàn hơn.',
  ],
  scholar: [
    'Đọc sách cổ phải ngẫm cả hoàn cảnh lẫn lòng người.',
    'Chữ nghĩa để răn mình, không phải để khoe với thiên hạ.',
    'Ánh nắng xiên qua mái hiên thế này ngồi viết chữ thật hợp.',
    'Mỗi cung một phong thái kiến trúc, đi bộ ngắm kỹ mới thấy hay.',
    'Nghe tiếng chuông lâu đài xa xa mà lòng tĩnh hẳn lại.',
  ],
  official: [
    'Phép nước giữ sự công bằng để dân làm ăn yên ổn.',
    'Giấy tờ nhà đất phải rõ ràng minh bạch từng ranh giới.',
    'Ai chăm chỉ giữ nghề, nha môn đều ghi nhận công bằng.',
    'Đường sá quang đãng thế này đi tuần một vòng cũng nhẹ.',
  ],
  daoist: [
    'Tâm tĩnh thì tự khắc thấy rõ đường đi trước mắt.',
    'Gió núi mây ngàn chẳng giữ lại điều gì, người tu cũng vậy.',
    'Mỗi hơi thở đều đặn là một lần giữ gốc cho thân tâm.',
    'Hương trầm thoang thoảng nhắc ta sống chậm lại một nhịp.',
    'Đạo không ở nơi xa xôi, ngay trong cách đi đứng hàng ngày.',
  ],
  monk: [
    'Quét sân lá rụng mỗi sáng, lòng cũng sạch bụi theo.',
    'Tiếng mõ sớm vang qua tám cổng thành nghe thật an yên.',
    'Thiện duyên bắt đầu từ một lời chào hiền hòa.',
    'Giữ lòng ngay thẳng thì đi đường nào cũng thảnh thơi.',
  ],
  boat: [
    'Con nước sáng nay êm lắm, chèo một mạch qua ba nhịp cầu.',
    'Khách muốn ngắm cảnh ven sông thì thuê thuyền nhẹ mà đi.',
    'Bến này nước sâu nhưng bờ đá chắc, bước lên xuống đừng vội.',
    'Mặt nước phản chiếu đèn lồng lúc chạng vạng đẹp khó quên.',
    'Gió sông mát rượi, chèo thuyền từ sáng tới giờ không thấy mệt.',
    'Thuyền ghe qua lại thủy môn nhớ giữ đúng luồng giữa nhé.',
  ],
  waiter: [
    'Khách quan ngồi bàn nào để tôi lau sạch mặt bàn ngay ạ!',
    'Bếp vừa lên món nóng hổi, thơm phức cả gian nhà.',
    'Lầu trên thoáng gió, nhìn xuống mặt phố nhộn nhịp lắm.',
    'Trà mới pha nước đầu, khách dùng tạm cho ấm bụng.',
    'Hôm nay quán đông nhưng phục vụ vẫn nhanh nhẹn lắm ạ!',
  ],
  storyteller: [
    'Mời quý vị lắng nghe tích xưa chuyện cũ giữa chốn Bát Quái Thành…',
    'Mỗi câu chuyện đều có cái lý nhân quả ẩn ở phía sau.',
    'Hồi trước kể tới đoạn qua cầu gặp cố nhân, hôm nay nối tiếp nhé!',
    'Nghe chuyện người xưa để tự soi lại bước chân mình hôm nay.',
  ],
  sword: [
    'Kiếm pháp cốt ở sự điềm tĩnh, không phải ở vẻ phô trương.',
    'Luyện thân thể vững vàng thì khí huyết mới lưu thông.',
    'Sáng nào cũng đi bộ vài vòng quanh thành cho gân cốt dẻo dai.',
    'Người học võ trọng chữ lễ trước khi nói chuyện chiêu thức.',
  ],
  immortal: [
    'Gió tầng mây cao trong trẻo, nhìn xuống nhân gian thật bình yên.',
    'Mỗi cõi trời mang một sắc khí riêng hợp với từng bản mệnh.',
    'Khách vừa lên Thiên Bàn đừng quên ngắm cầu ngọc nối chín đảo.',
    'Hạc trắng bay vòng quanh mái ngói lưu ly báo hiệu điềm lành.',
  ],
  maid: [
    'Hoa tươi mới cắm từ sớm, hương thoang thoảng khắp hành lang.',
    'Mọi gian phòng đều đã quét dọn tinh tươm đón khách quý.',
    'Chén trà ấm dâng lên xin mời khách dùng tự nhiên.',
    'Tối nay đèn hoa đăng thắp sáng quanh hồ chắc đẹp lắm.',
  ],
  gardener: [
    'Tỉa cành đúng mùa thì hoa nở đều và giữ dáng lâu hơn.',
    'Gốc cây cổ thụ này hút linh khí đất trời hàng chục năm rồi.',
    'Sân vườn gọn gàng sạch sẽ nhìn vào thấy lòng nhẹ hẳn.',
  ],
  steward: [
    'Việc trong phủ lớn nhỏ đều xếp đặt ngăn nắp theo từng giờ.',
    'Mỗi món đồ đặt đúng vị trí vừa đẹp mắt vừa hợp phong thủy.',
    'Khách tới thăm cứ thong thả dạo quanh vườn trước rồi vào sảnh.',
  ],
  traveler: [
    'Đi dạo một vòng quanh phố thấy quán nào cũng bày biện khác lạ.',
    'Hôm nay gió mát nắng đẹp, rất hợp ra đường tản bộ.',
    'Từ cổng thành nhìn vào mái ngói uốn cong trông thật trang nhã.',
    'Nghe bảo tiệm phía trước mới nhập thêm nhiều đồ gốm men ngọc.',
    'Mỗi khu một màu sắc, đi bộ cả buổi chẳng thấy chán.',
    'Người trong thành gặp nhau đều cúi chào rất lịch sự.',
    'Chợ chiều sắp lên đèn, tiếng rao nghe rộn ràng khắp ngõ.',
    'Tôi vừa ghé trà lâu nghe kể chuyện xong, đang dạo ra bờ sông.',
    'Đoạn đường lát đá này đi êm chân hẳn, hai bên lại râm bóng cây.',
    'Nếu rảnh nhớ vào miếu thắp nén nhang rồi hãy tiếp tục hành trình.',
  ],
});

const GUA_FLAVOR = Object.freeze({
  li:   'Phường Ly đèn lồng rực rỡ, khí ấm lan tỏa khắp dãy phố.',
  kun:  'Đất Khôn bằng phẳng hiền hòa, nhà nào cũng đầy ắp nông sản.',
  dui:  'Gió từ hồ Đoài thổi vào mang theo hương sen dịu mát.',
  qian: 'Phố Càn ngay ngắn bề thế, tiếng bước chân rộn ràng từ sáng sớm.',
  kan:  'Khu Khảm gần nguồn nước trong, đêm xuống ánh đèn soi bóng kênh rất thơ.',
  gen:  'Lối đá Cấn Sơn vững chãi, tháp cao đứng sừng sững cuối tầm nhìn.',
  zhen: 'Phía Chấn tiếng trống tập võ vang lên nghe thật phấn chấn.',
  xun:  'Hương thảo mộc ở Tốn phường theo gió bay thơm cả góc phố.',
});

export function pickVariedLines(roleKey, gua, seed, existing = null) {
  const r = seededRng(`bark|${seed}`);
  const pool = [...(ROLE_BARKS[roleKey] || ROLE_BARKS.traveler)];
  const extra = [...ROLE_BARKS.traveler];
  const out = Array.isArray(existing) && existing.length ? [existing[Math.floor(r() * existing.length)]] : [];
  if (gua && GUA_FLAVOR[gua] && r() < 0.24 && !out.includes(GUA_FLAVOR[gua])) out.push(GUA_FLAVOR[gua]);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  for (const line of pool) {
    if (out.length >= 3) break;
    if (!out.includes(line)) out.push(line);
  }
  for (let i = 0; i < extra.length && out.length < 3; i++) {
    const line = extra[(i + hashStr(seed)) % extra.length];
    if (!out.includes(line)) out.push(line);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Bộ cấp phát tên & chữ ký thị giác độc bản toàn cầu
// ---------------------------------------------------------------------------
export function createNameRegistry(initial = []) {
  const used = new Set(initial.map((s) => String(s || '').trim().toLowerCase()).filter(Boolean));
  return {
    used,
    has(name) { return used.has(String(name || '').trim().toLowerCase()); },
    reserve(name) {
      const k = String(name || '').trim().toLowerCase();
      if (k) used.add(k);
      return name;
    },
    alloc({ seed, gender = 'nam', prefix = '', style = 'full' } = {}) {
      const h = hashStr(String(seed));
      const dems = gender === 'nữ' ? DEM_NU : DEM_NAM;
      const tens = gender === 'nữ' ? TEN_NU : TEN_NAM;
      const nH = HO_VI.length, nD = dems.length, nT = tens.length;
      const total = nH * nD * nT;
      for (let attempt = 0; attempt < 400; attempt++) {
        const idx = (h + attempt * 7919) % total;
        const hi = idx % nH;
        const ti = Math.floor(idx / nH) % nT;
        const di = Math.floor(idx / (nH * nT)) % nD;
        const ho = HO_VI[hi], dem = dems[di], ten = tens[ti];
        let cand;
        if (style === 'two') cand = `${ho} ${ten}`;
        else if (style === 'three') cand = `${ho} ${dem} ${ten}`;
        else cand = ((h + attempt) % 3 === 0) ? `${ho} ${ten}` : `${ho} ${dem} ${ten}`;
        if (prefix) cand = `${prefix} ${cand}`;
        const key = cand.trim().toLowerCase();
        if (!used.has(key)) {
          used.add(key);
          return cand;
        }
      }
      const fallback = `${prefix ? prefix + ' ' : ''}${HO_VI[h % nH]} ${dems[(h >>> 4) % nD]} ${tens[(h >>> 8) % nT]} ${used.size + 1}`;
      used.add(fallback.toLowerCase());
      return fallback;
    },
  };
}

function chooseOpt(arr, rngFn, usedSet = null) {
  if (!arr || !arr.length) return null;
  if (usedSet) {
    const fresh = arr.filter((x) => !usedSet.has(x));
    if (fresh.length) return fresh[Math.floor(rngFn() * fresh.length)];
  }
  return arr[Math.floor(rngFn() * arr.length)];
}

export function buildGearSpec(roleKey, rigId, seed, { seated = false, holdPose = false, paletteTone = 0, usedGears = null } = {}) {
  const r = seededRng(`gear|${seed}`);
  const spec = ROLE_GEAR[roleKey] || ROLE_GEAR.traveler;
  if (BAKED_OUTFIT.has(rigId)) { // áo mũ có sẵn trong lưới: chỉ đồ cầm tay (khi đứng, không múa)
    const hp = (spec.hand || [null]).filter((h) => VALID_GEARS.has(h) || h === null);
    const hand = !seated && !holdPose ? chooseOpt(hp, r, usedGears?.hand) : null;
    return { head: null, face: null, collar: null, back: null, hand: hand || null, tone: paletteTone };
  }
  const rigG = RIG_META[rigId]?.gender || 'nam';
  const isElder = rigId === 'npc_lao' || rigId === 'npc_ba' || rigId === 'master';
  const isYoungMale = rigId === 'hero_m';
  const isFemale = rigG === 'nữ';

  // Đầu / mũ / trâm tóc — lọc mũ/tóc hợp giới & rig (tránh kẹp bừa tóc nữ lên lính nam hay mũ quan lên trẻ nhỏ)
  let headPool = (spec.head || [null]).filter((g) => {
    if (g === 'npc_hair_jadebun' && !isFemale) return false;
    if ((g === 'npc_hat_guard' || g === 'npc_hat_official' || g === 'npc_hat_scholar') && isFemale && roleKey !== 'scholar') return false;
    if (g === 'npc_hat_veiled' && roleKey === 'guard') return false;
    return true;
  });
  if (!headPool.length) headPool = [null];
  const head = chooseOpt(headPool, r, usedGears?.head);

  // Râu — CHỈ gắn cho nam trưởng thành / trung niên / lão (0% cho nữ, 0% nếu đang đeo mũ mạng sa che mặt)
  let face = null;
  if (!isFemale && head !== 'npc_hat_veiled') {
    let facePool = (spec.face || [null]).filter((f) => {
      if (isYoungMale && f === 'npc_beard_long') return false;
      if (rigId === 'npc_lao' && f === 'npc_beard_goatee') return false;
      return true;
    });
    if (isElder && facePool.includes('npc_beard_long') && r() < 0.72) face = 'npc_beard_long';
    else if (facePool.length) face = chooseOpt(facePool, r);
  }

  // Cổ/vai — bỏ khi ngồi hoặc trùng với mũ trùm rộng quá dày
  let collar = null;
  if (!seated && head !== 'npc_hat_veiled') {
    const colPool = (spec.collar || [null]).filter((c) => {
      if (c === 'npc_cloak_straw' && isFemale && roleKey === 'maid') return false;
      if (c === 'npc_shawl_collar' && roleKey === 'farmer') return false;
      return true;
    });
    collar = colPool.length ? chooseOpt(colPool, r, usedGears?.collar) : null;
  }

  // Sau lưng — bỏ hoàn toàn khi ngồi ghế để không đâm xuyên lưng ghế
  let back = null;
  if (!seated) {
    const backPool = spec.back || [null];
    back = chooseOpt(backPool, r, usedGears?.back);
  }

  // Đạo cụ cầm tay — giữ khoảng trống cho nhân vật múa kiếm hold (trừ Khổng Tiên Sinh cầm quạt)
  let hand = null;
  if (!seated && (!holdPose || roleKey === 'scholar')) {
    const handPool = (spec.hand || [null]).filter((h) => VALID_GEARS.has(h) || h === null);
    hand = chooseOpt(handPool, r, usedGears?.hand);
  }

  return { head: head || null, face: face || null, collar: collar || null, back: back || null, hand: hand || null, tone: paletteTone };
}

export function gearSignature(g) {
  if (!g) return '0|0|0|0|0';
  return `${g.head || 0}|${g.face || 0}|${g.collar || 0}|${g.back || 0}|${g.hand || 0}`;
}

// [facegen] giá trị trong [lo, hi] thiên theo lá số (GAN_APPEARANCE.height/build: b ∈ [−1, 1], 0 = không thiên) — luôn trong range.
// Kéo t về ĐẦU RANGE thiên (s = b/2): b > 0 → t + s·(1−t) ∈ [s, 1] («cao» → nửa trên) · b < 0 → t·(1+s) ∈ [0, 1+s]. Đơn điệu và VẪN
// ĐỀU trong đoạn đó → không dồn NPC đứng đúng ở biên range (bản «cộng 0,5·b rồi kẹp» để ~1/3 NPC ở đúng chiều cao / bề ngang biên).
const biased = (lo, hi, t, b = 0) => { const s = 0.5 * Math.max(-1, Math.min(1, b || 0)); return +(lo + (t + s * (s > 0 ? 1 - t : t)) * (hi - lo)).toFixed(3); };

// [facegen] rig mang được món râu này không — CÙNG luật lọc của buildGearSpec (nam trẻ hero_m: không râu dài · lão npc_lao: không râu dê)
const beardFits = (rigId, g) => (g === 'npc_beard_long' && rigId !== 'hero_m') || (g === 'npc_beard_goatee' && rigId !== 'npc_lao');
/** [facegen] gắn được râu THEO LÁ SỐ (npc_beard_long / npc_beard_goatee) cho NPC này không: nam · không mũ mạng sa · rig mang được · vai có món đó */
function chartBeardAllowed(roleKey, rigId, g, head) {
  return !!g && RIG_META[rigId]?.gender === 'nam' && !BAKED_OUTFIT.has(rigId) && head !== 'npc_hat_veiled' && beardFits(rigId, g)
    && ((ROLE_GEAR[roleKey] || ROLE_GEAR.traveler).face || []).includes(g);
}

export function visualSignature(n) {
  const pId = n.tint?.paletteId || 'custom';
  const bx = Math.round((n.build?.x ?? 1) * 20);
  // [facegen] gộp khuôn mặt vào chữ ký → bộ chống nhân bản toàn cục chặn cả «sinh đôi khuôn mặt» (NPC không có mặt: chữ ký như cũ)
  return `${n.look}|${pId}|${gearSignature(n.gear)}|${bx}${n.tint?.face?.morphs ? `|${faceKey(n.tint.face)}` : ''}`;
}

// Bộ chống nhân bản không gian + chữ ký toàn cục
export function createVarietyDirector({ cellSize = 36, initialNames = [] } = {}) {
  const names = createNameRegistry(initialNames);
  const usedVis = new Set();
  const grid = new Map(); // "gx,gz" -> [{ x, z, look, family, paletteId }]
  const cellKey = (x, z) => `${Math.floor((x || 0) / cellSize)},${Math.floor((z || 0) / cellSize)}`;

  function nearbySpecs(x, z, r = 36) {
    const gx = Math.floor((x || 0) / cellSize), gz = Math.floor((z || 0) / cellSize);
    const out = [];
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const list = grid.get(`${gx + dx},${gz + dz}`);
      if (!list) continue;
      for (const it of list) if (Math.hypot(it.x - x, it.z - z) <= r) out.push(it);
    }
    return out;
  }

  function recordSpatial(x, z, look, family, paletteId) {
    const k = cellKey(x, z);
    let list = grid.get(k);
    if (!list) grid.set(k, (list = []));
    list.push({ x: x || 0, z: z || 0, look, family, paletteId });
  }

  function enrichNpc(raw, opts = {}) {
    const seed = opts.seed || raw.id || `${raw.x}|${raw.z}|${raw.name}`;
    const r = seededRng(seed);
    const roleKey = inferRoleKey(raw.role, raw.name, opts.roleKey);
    const seated = raw.pose === 'sit';
    const holdPose = raw.pose === 'hold';
    const x = Number.isFinite(raw.x) ? raw.x : 0;
    const z = Number.isFinite(raw.z) ? raw.z : 0;
    const near = nearbySpecs(x, z, opts.radius ?? 36);
    const nearRigs = new Set(near.map((p) => p.look));
    const nearFamilies = new Set(near.map((p) => p.family));
    const nearPalettes = new Set(near.map((p) => p.paletteId));

    // 1. Giới tính hợp lệ (ưu tiên giữ tên gốc cố định nếu là NPC có tên riêng trong CITIZENS/Saga)
    let gender = raw.gender || inferGenderFromText(raw.name, raw.role);
    if (!gender) {
      if (raw.look && RIG_META[raw.look]) gender = RIG_META[raw.look].gender;
      else gender = r() < 0.5 ? 'nam' : 'nữ';
    }

    // 2. Chọn rig hợp giới tính & tránh trùng người đứng cạnh (< 36 m)
    let look = raw.look;
    if (opts.forceLook && RIG_META[raw.look]?.gender === gender) {
      look = raw.look;
    } else {
      const sameGenderCands = (gender === 'nữ' ? FEMALE_RIGS : MALE_RIGS);
      const rolePref = pickCompatibleRig({ gender, roleKey, age: raw.age, seed: `${seed}:rig` });
      if (look && RIG_META[look]?.gender === gender && !nearRigs.has(look)) {
        // giữ nguyên nếu hợp giới tính và không trùng xung quanh
      } else {
        const fresh = sameGenderCands.filter((id) => !nearRigs.has(id));
        if (fresh.length) {
          look = fresh.includes(rolePref) ? rolePref : fresh[Math.floor(r() * fresh.length)];
        } else {
          look = RIG_META[look]?.gender === gender ? look : rolePref;
        }
      }
    }
    const meta = RIG_META[look];

    // 3. Tên độc nhất (nếu yêu cầu cấp tên mới hoặc tên gốc đã bị trùng)
    let name = raw.name;
    if (opts.assignName || !name || names.has(name)) {
      const prefix = opts.namePrefix || '';
      const style = opts.nameStyle || 'full';
      name = names.alloc({ seed: `${seed}:name`, gender: meta.gender, prefix, style });
    } else {
      names.reserve(name);
    }

    // 4. Bảng màu riêng biệt (ưu tiên họ màu hợp cung, tránh trùng họ màu trong 36 m)
    const guaOrder = PALETTES_BY_GUA[raw.gua] || PALETTES_BY_GUA.li;
    let chosenPal = null;
    if (raw.tint?.paletteId) {
      chosenPal = NPC_PALETTES.find((p) => p.id === raw.tint.paletteId) || null;
    }
    if (!chosenPal) {
      const freshFamPals = NPC_PALETTES.filter((p) => !nearFamilies.has(p.family) && !nearPalettes.has(p.id));
      const guaMatch = freshFamPals.filter((p) => guaOrder.slice(0, 4).includes(p.family));
      const pool = guaMatch.length ? guaMatch : freshFamPals.length ? freshFamPals : NPC_PALETTES.filter((p) => !nearPalettes.has(p.id));
      const finalPool = pool.length ? pool : NPC_PALETTES;
      chosenPal = finalPool[Math.floor(r() * finalPool.length)];
    }

    // 5. Vóc dáng, sắc da, độ cao riêng
    // [facegen] khuôn mặt theo «lá số tổng hợp» (thuần seed): sắc da theo lá số (Kim/Thủy −, Hỏa/Thổ +) thay cho rút ngẫu nhiên;
    // chiều cao / bề ngang thiên theo GAN_APPEARANCE[can] rồi kẹp trong range RIG_META. Số lượt rút của r() GIỮ NGUYÊN như trước
    // (hem, clip đi bộ, nhịp… sau đó không đổi so với bản cũ); tên / giới tính / rig / vai không đụng.
    const face = faceFromChart(syntheticChartForNpc(seed, Number.isFinite(raw.age) ? raw.age : (meta.ageMin + meta.ageMax) / 2), meta.gender, seed);
    const hMin = meta.height[0], hMax = meta.height[1];
    const height = Number.isFinite(raw.height) ? raw.height : biased(hMin, hMax, r(), face.bias.h);
    const bMin = meta.build[0], bMax = meta.build[1];
    const bx = Number.isFinite(raw.build?.x) ? raw.build.x : biased(bMin, bMax, r(), face.bias.b);
    const bz = Number.isFinite(raw.build?.z) ? raw.build.z : +(bx * (0.96 + r() * 0.08)).toFixed(3);
    const skinRnd = (r() - 0.5) * 0.14; // -0.07 (sáng mát) .. +0.07 (rám nắng ấm) — chỉ dùng khi lá số không cho được sắc da
    const skinShift = Number.isFinite(face.skinShift) ? +face.skinShift.toFixed(3) : +skinRnd.toFixed(3);
    const hem = +((r() - 0.5) * 0.14).toFixed(3);

    const tint = raw.tint?.primary && !opts.overrideTint
      ? {
          paletteId: raw.tint.paletteId || chosenPal.id,
          family: raw.tint.family || chosenPal.family,
          primary: raw.tint.primary,
          accent: raw.tint.accent || chosenPal.accent,
          upper: raw.tint.upper || chosenPal.upper,
          skinShift: raw.tint.skinShift ?? skinShift,
          weave: raw.tint.weave ?? chosenPal.weave,
          hem: raw.tint.hem ?? hem,
        }
      : {
          paletteId: chosenPal.id,
          family: chosenPal.family,
          primary: chosenPal.primary,
          accent: chosenPal.accent,
          upper: chosenPal.upper,
          skinShift,
          weave: chosenPal.weave,
          hem,
        };
    tint.face = face; // [facegen] đi cùng tint tới characters.createCharacter (morph theo mq_* + skinShift); không phải trường «face» (hướng quay) của NPC

    // 6. Phụ kiện 3D + đảm bảo chữ ký thị giác (look + palette + gear + build + mặt) KHÔNG TRÙNG toàn cầu
    // [facegen] râu theo lá số → PHỤ KIỆN CÓ SẴN: lá «nam · Kim/Thổ vượng · tuổi ≥ 28» gắn đúng món npc_beard_long / npc_beard_goatee,
    // CHỈ khi vai + rig cho phép và người gọi không tự đặt gear (không thêm lượt rút r()).
    const chartBeard = face.beard ? `npc_beard_${face.beard}` : null; // món râu lá số «kêu» (null = lá không kêu)
    const withChartBeard = (g) => (chartBeard && !raw.gear && chartBeardAllowed(roleKey, look, chartBeard, g.head)) ? { ...g, face: chartBeard } : g;
    let gear = withChartBeard(raw.gear || buildGearSpec(roleKey, look, `${seed}:g0`, { seated, holdPose, paletteTone: chosenPal.tone }));
    let build = { x: bx, z: bz };
    let cand = { ...raw, name, look, gender: meta.gender, height, build, tint, gear };

    for (let retry = 1; retry <= 16 && usedVis.has(visualSignature(cand)); retry++) {
      const nextPal = NPC_PALETTES[(NPC_PALETTES.indexOf(chosenPal) + retry * 11) % NPC_PALETTES.length];
      gear = withChartBeard(buildGearSpec(roleKey, look, `${seed}:g${retry}`, { seated, holdPose, paletteTone: nextPal.tone }));
      build = { x: biased(bMin, bMax, (retry * 0.37) % 1, face.bias.b), z: bz };
      if (!raw.tint?.primary || opts.overrideTint) {
        tint.paletteId = nextPal.id;
        tint.family = nextPal.family;
        tint.primary = nextPal.primary;
        tint.accent = nextPal.accent;
        tint.upper = nextPal.upper;
        tint.weave = nextPal.weave;
      }
      cand = { ...cand, build, tint, gear };
    }
    if (tint.face && gear.face !== chartBeard) tint.face = faceWithoutBeard(tint.face); // [facegen] khai râu ⇔ đang mang ĐÚNG món râu theo lá số (gear tự đặt / rig không cho phép → bỏ lời râu)

    usedVis.add(visualSignature(cand));
    recordSpatial(x, z, look, tint.family, tint.paletteId);

    // 7. Nhịp hoạt ảnh, clip đi bộ, tốc độ & lời thoại đa dạng
    const walkClips = (look === 'npc_lao' || look === 'npc_ba')
      ? ['walk', 'walk2', 'walk4', 'walk5']
      : ['walk', 'walk2', 'walk3', 'walk5'];
    const walkClip = raw.walkClip || walkClips[Math.floor(r() * walkClips.length)];
    const animRate = raw.animRate ?? +(0.86 + r() * 0.28).toFixed(3);
    const walkSpeed = raw.walkSpeed ?? +(0.90 + r() * 0.32).toFixed(3);
    const greetClip = raw.greetClip || (r() < 0.45 ? 'bow' : r() < 0.8 ? 'wave' : 'agree');
    const lines = opts.keepLines && raw.lines?.length ? raw.lines : pickVariedLines(roleKey, raw.gua, `${seed}:ln`, raw.lines);

    return { ...cand, roleKey, walkClip, animRate, walkSpeed, greetClip, lines };
  }

  return { names, usedVis, enrichNpc };
}

// ---------------------------------------------------------------------------
// Gán riêng ngoại hình 3 khách Giải Án (an0, an1, an2) theo tuổi/giới/nghề
// ---------------------------------------------------------------------------
export function buildCaseClientAppearance(npc, slot = 0) {
  const gender = npc?.gender === 'nữ' ? 'nữ' : 'nam';
  const age = Number.isFinite(npc?.age) ? npc.age : 30;
  const roleKey = inferRoleKey(npc?.job || '', npc?.fullName || '', 'traveler');
  const seed = `case|${npc?.key || slot}`;
  const r = seededRng(seed);
  // Mỗi khe ưu tiên các nhóm khác nhau để an0, an1, an2 luôn khác rig và khác bảng màu
  const look = pickCompatibleRig({ gender, age, roleKey, seed: `${seed}:s${slot}` });
  const pal = NPC_PALETTES[(hashStr(seed) + slot * 21) % NPC_PALETTES.length];
  const meta = RIG_META[look];
  const face = faceFromChart(syntheticChartForNpc(seed, age), gender, seed); // [facegen] mặt theo «lá số tổng hợp» + thiên hướng vóc dáng
  const height = biased(meta.height[0], meta.height[1], r(), face.bias.h);
  const bx = biased(meta.build[0], meta.build[1], r(), face.bias.b);
  const skinRnd = (r() - 0.5) * 0.14; // giữ lượt rút như trước (hem sau đó không đổi)
  const tint = {
    paletteId: pal.id,
    family: pal.family,
    primary: pal.primary,
    accent: pal.accent,
    upper: pal.upper,
    skinShift: Number.isFinite(face.skinShift) ? +face.skinShift.toFixed(3) : +skinRnd.toFixed(3), // [facegen] sắc da theo lá số
    weave: pal.weave,
    hem: +((r() - 0.5) * 0.12).toFixed(3),
    face, // [facegen] đi cùng tint tới characters.createCharacter
  };
  const g0 = buildGearSpec(roleKey, look, `${seed}:g`, { paletteTone: pal.tone }), wantBeard = face.beard ? `npc_beard_${face.beard}` : null;
  const gear = chartBeardAllowed(roleKey, look, wantBeard, g0.head) ? { ...g0, face: wantBeard } : g0; // [facegen] râu theo lá số tổng hợp → phụ kiện có sẵn
  if (gear.face !== wantBeard) tint.face = faceWithoutBeard(face); // không gắn được → không khai râu
  return { look, height, build: { x: bx, z: bx }, tint, gear };
}

let _worldDirector = null;
export function getWorldVariety() {
  return (_worldDirector ||= createVarietyDirector({ cellSize: 36 }));
}
export function resetWorldVariety() {
  _worldDirector = null;
}
