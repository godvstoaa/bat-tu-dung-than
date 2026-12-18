// ============================================================================
//  HÀNH TRÌNH LIÊN HOÀN — Thế giới 3D/2D, nhân vật cốt truyện, Hạc Vân Đài,
//  bồ đoàn tĩnh tọa, sa bàn Dương Trạch, đạo cụ manh mối & hộ tống Đoài Cung.
//  Hoạt động đồng nhất ở cả chế độ 2D (THREE = null) và 3D, bảo toàn bộ nhớ
//  trên thiết bị di động (<= 1.5 GB) và dọn sạch 100% tài nguyên khi thu hồi.
// ============================================================================

import {
  MAIN_QUEST_IDS,
  sagaState,
  formatElementVi,
  markSagaInspected,
  setSagaFlag,
  addMeditateSeconds,
} from './saga-state.js';
import {
  setOpenSpots,
  clearOpenSpots,
  setRoomExtraSpots,
  clearRoomExtraSpots,
} from './rooms.js';
import { blockedByBuilding } from './obstacles.js';
import { settleNpc, advanceNpc } from './npc-navigation.js';
import { PERSONAS } from './persona-data.js';
import { pickBark } from './bark-pool.js';
import { scoreHome } from './homefs.js';
import { crisisActive } from '../engine/crisis.js';
import { registerSingleSeat, clearScope } from './seating.js';

const SAGA_SPOT_OWNER = 'saga';
const IS_NODE_ENV = Boolean(globalThis.process?.versions?.node);
const PERSONA_BY_ID = new Map(PERSONAS.map((p) => [p.id, p]));

const WX_CODE_KEY = Object.freeze({
  '\u6728': 'Moc',
  '\u706b': 'Hoa',
  '\u571f': 'Tho',
  '\u91d1': 'Kim',
  '\u6c34': 'Thuy',
  moc: 'Moc',
  hoa: 'Hoa',
  tho: 'Tho',
  kim: 'Kim',
  thuy: 'Thuy',
  'Mộc': 'Moc',
  'Hỏa': 'Hoa',
  'Thổ': 'Tho',
  'Kim': 'Kim',
  'Thủy': 'Thuy',
});

export const TIEN_PHU_SUMMITS = Object.freeze({
  Moc: Object.freeze({
    h: 284, elementVi: 'Mộc', name: 'Thương Thiên Phủ', towerName: 'Thiên Thủ Các', deckY: 53.0,
    anchor: Object.freeze({ x: 6186, y: 0, z: 1750 }),
    towerWorld: Object.freeze({ x: 6576, z: 1630 }),
  }),
  Hoa: Object.freeze({
    h: 290, elementVi: 'Hỏa', name: 'Viêm Thiên Phủ', towerName: 'Điện Các Phương Nam', deckY: 52.85,
    anchor: Object.freeze({ x: 5526, y: 0, z: 2410 }),
    towerWorld: Object.freeze({ x: 5676, z: 2650 }),
  }),
  Tho: Object.freeze({
    h: 283, elementVi: 'Thổ', name: 'Quân Thiên Phủ', towerName: 'Thiên Tượng Lâu', deckY: 54.5,
    anchor: Object.freeze({ x: 5526, y: 0, z: 1990 }),
    towerWorld: Object.freeze({ x: 5526, z: 1760 }),
  }),
  Kim: Object.freeze({
    h: 288, elementVi: 'Kim', name: 'Hạo Thiên Phủ', towerName: 'Thánh Điện Tháp', deckY: 52.4,
    anchor: Object.freeze({ x: 4866, y: 0, z: 1750 }),
    towerWorld: Object.freeze({ x: 4696, z: 1590 }),
  }),
  Thuy: Object.freeze({
    h: 286, elementVi: 'Thủy', name: 'Huyền Thiên Phủ', towerName: 'Tháp Lâu Đài Bắc', deckY: 52.5,
    anchor: Object.freeze({ x: 5526, y: 0, z: 1090 }),
    towerWorld: Object.freeze({ x: 5526, z: 815 }),
  }),
});

function summitForYong(wx) {
  const key = (typeof wx === 'string' && (WX_CODE_KEY[wx.trim()] || WX_CODE_KEY[wx.trim().toLowerCase()])) || 'Tho';
  return TIEN_PHU_SUMMITS[key] || TIEN_PHU_SUMMITS.Tho;
}

function questIndexOf(qId) {
  const idx = MAIN_QUEST_IDS.indexOf(qId);
  return idx >= 0 ? idx : 15;
}

function resolveAiMode(personaId, fallback) {
  const p = PERSONA_BY_ID.get(personaId);
  return p ? p.aiEnabled : fallback;
}

function localTodayStr(now = null) {
  const d = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const VALID_CHARACTER_IDS = new Set([
  'master',
  'npc_villager',
  'npc_merchant',
  'npc_lao',
  'npc_ba',
  'npc_nu',
  'hero_m',
  'hero_f',
]);

// Danh sách nhân vật cốt truyện đã kiểm chứng tọa độ thoáng (không chồng vật cản)
export const SAGA_WORLD_NPCS = Object.freeze([
  Object.freeze({
    id: 'van_coc',
    personaId: 'van_coc',
    name: 'Vân Cốc Thiền Sư',
    verb: 'Trò chuyện cùng Vân Cốc Thiền Sư',
    aiEnabled: resolveAiMode('van_coc', 'co'),
    hermitIndex: 0,
    reusesHermit: true,
    look: 'master',
    height: 1.72,
    build: Object.freeze({ x: 0.98, z: 0.98 }),
    tint: Object.freeze({ primary: [0.078, 0.81, 0.85], accent: [0.07, 0.62, 0.42] }),
    gear: Object.freeze({ face: 'npc_beard_long', hand: 'npc_hand_whisk', tone: 5 }),
    x: -51.8,
    y: null,
    z: -154.5,
    ry: 0.57,
    layer: 'mortal',
    spawnR: 80,
    despawnR: 100,
    greetClip: 'bow',
    questIds: Object.freeze(['m01', 'm03', 'm12', 'm15']),
    alwaysSpot: true,
    safeBarks: Object.freeze([
      'Con ngồi đi. Trà còn nóng.',
      'Hạt nhỏ thì phải chăm nhiều hơn.',
      'Về đi. Mai làm một việc nhỏ, đừng kể với ai.',
    ]),
  }),
  Object.freeze({
    id: 'khong_tiensinh',
    personaId: 'khong_tiensinh',
    name: 'Khổng Tiên Sinh',
    verb: 'Vấn đáp cùng Khổng Tiên Sinh',
    aiEnabled: resolveAiMode('khong_tiensinh', 'co'),
    hermitIndex: 1,
    reusesHermit: true,
    look: 'hero_m',
    height: 1.76,
    build: Object.freeze({ x: 0.99, z: 0.99 }),
    tint: Object.freeze({ primary: [0.54, 0.17, 0.75], accent: [0.12, 0.08, 0.91] }),
    gear: Object.freeze({ head: 'npc_hat_scholar', face: 'npc_beard_goatee', collar: 'npc_shawl_collar', back: 'npc_back_scrolls', hand: 'npc_hand_fan', tone: 3 }),
    x: -49.8,
    y: null,
    z: -150.1,
    ry: -3.0,
    layer: 'mortal',
    spawnR: 80,
    despawnR: 100,
    greetClip: 'agree',
    questIds: Object.freeze(['m03', 'm04', 'm09', 'm13']),
    alwaysSpot: true,
    safeBarks: Object.freeze([
      'Ngồi. Ba câu.',
      'Ngày lành cho việc. Không có ngày lành cho người lười.',
      'Sách không nói dối. Người đọc sách mới nói dối.',
    ]),
  }),
  Object.freeze({
    id: 'dinh_menh_hoi',
    personaId: 'dinh_menh_hoi',
    name: 'Người Rao Định Mệnh Hội',
    verb: 'Đối chất lời đồn trước Cổng Nam',
    aiEnabled: 'khong',
    reusesHermit: false,
    look: 'npc_merchant',
    height: 1.72,
    build: Object.freeze({ x: 1.04, z: 1.02 }),
    tint: Object.freeze({ primary: [0.08, 0.45, 0.52], accent: [0.02, 0.65, 0.48] }),
    gear: Object.freeze({ head: 'npc_hat_merchant', back: 'npc_back_gourd', hand: 'npc_hand_lantern', tone: 2 }),
    x: 10,
    y: 0,
    z: 96,
    ry: Math.PI,
    layer: 'mortal',
    spawnR: 80,
    despawnR: 100,
    greetClip: 'shrug',
    questIds: Object.freeze(['m02']),
    alwaysSpot: false,
    safeBarks: Object.freeze([
      'Xem miễn phí, nghe thử vài lời ở cổng thành!',
      'Người qua đường dừng chân nghe một chút!',
    ]),
  }),
  Object.freeze({
    id: 'lo_ban_su',
    personaId: 'lo_ban_su',
    name: 'Yểm Sư Lỗ Ban',
    verb: 'Đối chất kết cấu Dương Trạch cùng Lỗ Ban',
    aiEnabled: 'khong',
    reusesHermit: false,
    look: 'npc_merchant',
    height: 1.74,
    build: Object.freeze({ x: 1.07, z: 1.05 }),
    tint: Object.freeze({ primary: [0.1, 0.22, 0.42], accent: [0.08, 0.42, 0.58] }),
    gear: Object.freeze({ head: 'npc_hat_waiter', face: 'npc_beard_goatee', collar: 'npc_cloak_straw', back: 'npc_back_basket', tone: 7 }),
    x: -1676,
    y: 0,
    z: -52,
    ry: 0.4,
    layer: 'mortal',
    spawnR: 80,
    despawnR: 100,
    idleGesture: 'rub',
    altGesture: 'scratch',
    greetClip: 'rub',
    questIds: Object.freeze(['m08']),
    alwaysSpot: false,
    safeBarks: Object.freeze([
      'Một cây cột đứng vững trăm năm nhờ chân tảng ngay ngắn.',
      'Tôi không giận người đi. Tôi chỉ đếm từng nêm gỗ.',
    ]),
  }),
  Object.freeze({
    id: 'hoc_tro_loban_west',
    personaId: 'hoc_tro_loban',
    name: 'Thợ Phụ Hoàn Lương',
    verb: 'Hỏi chuyện người thợ phụ cũ của Lỗ Ban',
    aiEnabled: 'khong',
    reusesHermit: false,
    look: 'hero_m',
    height: 1.69,
    build: Object.freeze({ x: 0.96, z: 0.97 }),
    tint: Object.freeze({ primary: [0.27, 0.35, 0.56], accent: [0.08, 0.5, 0.4] }),
    gear: Object.freeze({ head: 'npc_hat_waiter', back: 'npc_back_basket', hand: 'npc_hand_abacus', tone: 7 }),
    x: -1673.8,
    y: 0,
    z: -50.6,
    ry: -0.5,
    layer: 'mortal',
    spawnR: 75,
    despawnR: 95,
    greetClip: 'bow',
    questIds: Object.freeze(['m08']),
    alwaysSpot: false,
    safeBarks: Object.freeze([
      'Mộng gỗ kê lệch một phân là gió lùa cả gian nhà.',
      'Tôi ghi lại sổ đo thật, không làm theo lối dọa người nữa.',
    ]),
  }),
  Object.freeze({
    id: 'phan_quan',
    personaId: 'phan_quan',
    name: 'Phán Quan Khảo Công',
    verb: 'Trình sổ công quá cùng Phán Quan',
    aiEnabled: resolveAiMode('phan_quan', 'co'),
    reusesHermit: false,
    look: 'master',
    height: 1.76,
    build: Object.freeze({ x: 1.03, z: 1.02 }),
    tint: Object.freeze({ primary: [0.6, 0.45, 0.38], accent: [0.11, 0.15, 0.78] }),
    gear: Object.freeze({ head: 'npc_hat_official', face: 'npc_beard_long', collar: 'npc_shawl_collar', back: 'npc_back_scrolls', tone: 3 }),
    x: -88,
    y: 0,
    z: -112,
    ry: 0.35,
    layer: 'mortal',
    spawnR: 75,
    despawnR: 95,
    greetClip: 'listen',
    questIds: Object.freeze(['m11']),
    alwaysSpot: true,
    safeBarks: Object.freeze([
      'Mỗi người chỉ đọc sổ việc làm của chính mình.',
      'Sổ này ghi việc thật giữa đời thường.',
    ]),
  }),
  Object.freeze({
    id: 'hoc_tro_loban',
    personaId: 'hoc_tro_loban',
    name: 'Thợ Trẻ Làm Chứng',
    verb: 'Nghe lời chứng của người học trò hoàn lương',
    aiEnabled: 'khong',
    reusesHermit: false,
    look: 'hero_m',
    height: 1.70,
    build: Object.freeze({ x: 0.95, z: 0.96 }),
    tint: Object.freeze({ primary: [0.32, 0.38, 0.54], accent: [0.10, 0.52, 0.64] }),
    gear: Object.freeze({ head: 'npc_hair_ribbon', back: 'npc_back_scrolls', hand: 'npc_hand_abacus', tone: 1 }),
    x: -86.2,
    y: 0,
    z: -110.5,
    ry: -0.45,
    layer: 'mortal',
    spawnR: 75,
    despawnR: 95,
    greetClip: 'agree',
    questIds: Object.freeze(['m11']),
    alwaysSpot: false,
    safeBarks: Object.freeze([
      'Nhờ lần ở Anh Hoa Lý, tôi đem sổ thợ ra làm chứng công tâm.',
      'Có tay nghề ngay thẳng thì đi đâu lòng cũng nhẹ.',
    ]),
  }),
  Object.freeze({
    id: 'huyen_hu',
    personaId: 'huyen_hu',
    name: 'Huyền Hư Chân Nhân',
    verb: 'Học điều tức tĩnh tâm cùng Huyền Hư Chân Nhân',
    aiEnabled: resolveAiMode('huyen_hu', 'co'),
    reusesHermit: false,
    look: 'master',
    height: 1.74,
    build: Object.freeze({ x: 0.96, z: 0.97 }),
    tint: Object.freeze({ primary: [0.55, 0.25, 0.68], accent: [0.11, 0.12, 0.88] }),
    gear: Object.freeze({ head: 'npc_hat_daoist', face: 'npc_beard_long', collar: 'npc_shawl_collar', back: 'npc_back_gourd', hand: 'npc_hand_whisk', tone: 4 }),
    x: -46,
    y: 0,
    z: 20,
    ry: 0.85,
    layer: 'mortal',
    spawnR: 75,
    despawnR: 95,
    greetClip: 'bow',
    questIds: Object.freeze(['m03', 'm12', 'm13']),
    alwaysSpot: true,
    safeBarks: Object.freeze([
      'Vai thả xuống. Thở tự nhiên.',
      'Mây không vội mà vẫn qua núi.',
      'Ngồi lưng thẳng, đếm hơi thở từ một tới mười.',
    ]),
  }),
  Object.freeze({
    id: 'maoshan_daonhan',
    personaId: 'maoshan_daonhan',
    name: 'Mao Sơn Đạo Nhân',
    verb: 'Gặp Mao Sơn Đạo Nhân trên Thiên Bàn',
    aiEnabled: resolveAiMode('maoshan_daonhan', 'co'),
    reusesHermit: false,
    look: 'master',
    height: 1.74,
    build: Object.freeze({ x: 1.01, z: 1.00 }),
    tint: Object.freeze({ primary: [0.34, 0.42, 0.58], accent: [0.1, 0.55, 0.72] }),
    gear: Object.freeze({ head: 'npc_hat_daoist', face: 'npc_beard_goatee', back: 'npc_back_sword', hand: 'npc_hand_fan', tone: 1 }),
    x: -18,
    y: 460,
    z: 185,
    ry: 0.25,
    floorY: 460,
    floorTol: 8,
    layer: 'sky',
    spawnR: 85,
    despawnR: 105,
    greetClip: 'wave',
    questIds: Object.freeze(['m13', 'm14']),
    alwaysSpot: true,
    safeBarks: Object.freeze([
      'Gió tầng mây mát lắm. Mấy hôm nay ngủ đủ giấc chứ?',
      'Hạc Vân Đài sẵn sàng đưa khách qua lại các đảo xa.',
    ]),
  }),
  Object.freeze({
    id: 'diatang_su',
    personaId: 'diatang_su',
    name: 'Địa Tạng Sứ Giả',
    verb: 'Đàm đạo nhịp tiết khí cùng Địa Tạng Sứ Giả',
    aiEnabled: resolveAiMode('diatang_su', 'co'),
    reusesHermit: false,
    look: 'master',
    height: 1.73,
    build: Object.freeze({ x: 1.00, z: 1.01 }),
    tint: Object.freeze({ primary: [0.09, 0.62, 0.72], accent: [0.03, 0.65, 0.54] }),
    gear: Object.freeze({ head: 'npc_hat_conical', face: 'npc_beard_long', collar: 'npc_cloak_straw', hand: 'npc_hand_lantern', tone: 5 }),
    x: 90,
    y: 0,
    z: -52,
    ry: -0.75,
    layer: 'mortal',
    spawnR: 75,
    despawnR: 95,
    greetClip: 'bow',
    questIds: Object.freeze(['m11', 'm12', 'm15']),
    alwaysSpot: true,
    safeBarks: Object.freeze([
      'Đi chậm cũng là đi.',
      'Đèn này đủ sáng cho hai người.',
      'Đứng lại thở một lúc cho ấm lòng.',
    ]),
  }),
  Object.freeze({
    id: 'truclam_thiensu',
    personaId: 'truclam_thiensu',
    name: 'Thiền Sư Trúc Lâm',
    verb: 'Thưởng chén trà hạ sơn cùng Thiền Sư Trúc Lâm',
    aiEnabled: 'kichban',
    scriptedOnly: true,
    reusesHermit: false,
    look: 'master',
    height: 1.71,
    build: Object.freeze({ x: 0.94, z: 0.95 }),
    tint: Object.freeze({ primary: [0.09, 0.45, 0.56], accent: [0.1, 0.25, 0.78] }),
    gear: Object.freeze({ face: 'npc_beard_long', collar: 'npc_shawl_collar', back: 'npc_back_umbrella', hand: 'npc_hand_whisk', tone: 5 }),
    x: -54.5,
    y: null,
    z: -154.5,
    ry: 0.62,
    layer: 'mortal',
    spawnR: 75,
    despawnR: 95,
    greetClip: 'bow',
    questIds: Object.freeze(['m15']),
    alwaysSpot: false,
    safeBarks: Object.freeze([
      'Suối chảy. Lá tự rơi.',
      'Ngồi một chút đi.',
      'Núi ở trong lòng. Xuống núi mà ngồi.',
    ]),
  }),
]);

// Đài trung chuyển hai chiều Hạc Vân Đài (targetY = 460, tuyệt đối không bật cờ bay tự do)
export const SAGA_CRANE_PADS = Object.freeze([
  Object.freeze({
    id: 'crane_hub',
    islandId: 'thienban',
    name: 'Đài Hạc Vân Thiên Bàn',
    verb: 'Cưỡi Hạc Vân sang các đảo mây',
    x: 0,
    y: 460,
    z: 205,
    floorY: 460,
    floorTol: 10,
    r: 2.6,
    defaultDestId: 'crane_thienquan',
  }),
  Object.freeze({
    id: 'crane_thienquan',
    islandId: 'thienquan',
    name: 'Hạc Vân Đài Thiền Quán',
    verb: 'Cưỡi Hạc Vân về Thiên Bàn Đảo',
    x: -628,
    y: 460,
    z: 412,
    floorY: 460,
    floorTol: 10,
    r: 2.6,
    defaultDestId: 'crane_hub',
  }),
  Object.freeze({
    id: 'crane_thuca',
    islandId: 'thuca',
    name: 'Hạc Vân Đài Thư Các',
    verb: 'Cưỡi Hạc Vân qua lại Thiên Bàn',
    x: -482,
    y: 460,
    z: -268,
    floorY: 460,
    floorTol: 10,
    r: 2.6,
    defaultDestId: 'crane_hub',
  }),
  Object.freeze({
    id: 'crane_thiendan',
    islandId: 'thiendan',
    name: 'Hạc Vân Đài Thiên Đàn',
    verb: 'Cưỡi Hạc Vân qua lại Thiên Bàn',
    x: -32,
    y: 460,
    z: 606,
    floorY: 460,
    floorTol: 10,
    r: 2.6,
    defaultDestId: 'crane_hub',
  }),
  Object.freeze({
    id: 'crane_duocvien',
    islandId: 'duocvien',
    name: 'Hạc Vân Đài Dược Viên',
    verb: 'Cưỡi Hạc Vân về Thiên Bàn Đảo',
    x: 1282,
    y: 460,
    z: 64,
    floorY: 460,
    floorTol: 10,
    r: 2.6,
    defaultDestId: 'crane_hub',
  }),
  Object.freeze({
    id: 'crane_ansi',
    islandId: 'ansi',
    name: 'Hạc Vân Đài Ẩn Sĩ',
    verb: 'Cưỡi Hạc Vân về Thiên Bàn Đảo',
    x: 632,
    y: 460,
    z: 414,
    floorY: 460,
    floorTol: 10,
    r: 2.6,
    defaultDestId: 'crane_hub',
  }),
  Object.freeze({
    id: 'crane_vancanh',
    islandId: 'vancanh',
    name: 'Hạc Vân Đài Vân Cảnh',
    verb: 'Cưỡi Hạc Vân về Thiên Bàn Đảo',
    x: -1282,
    y: 460,
    z: 64,
    floorY: 460,
    floorTol: 10,
    r: 2.6,
    defaultDestId: 'crane_hub',
  }),
]);

const CRANE_BY_ID = new Map(SAGA_CRANE_PADS.map((p) => [p.id, p]));

export const SAGA_MEDITATE_SPOTS = Object.freeze([
  Object.freeze({
    id: 'saga:meditate',
    name: 'Bồ Đoàn Hiên Tây Trà Thất',
    verb: 'Ngồi tĩnh tọa điều tức tại chỗ',
    x: -47.4,
    y: 0,
    z: 20,
    floorY: 0,
    floorTol: 3.2,
    r: 2.2,
    propKind: 'seat',
    propVariant: 0,
  }),
  Object.freeze({
    id: 'saga:meditate_vancoc',
    name: 'Bồ Đoàn Am Vân Cốc',
    verb: 'Tĩnh tọa nghe tiếng suối rừng tùng',
    x: -53.2,
    y: null,
    z: -154.2,
    r: 2.2,
    propKind: 'seat',
    propVariant: 1,
  }),
]);

export const SAGA_VILLA_MIN_SCORE = 75;

export const SAGA_VILLA_SANDBOX_PRESETS = Object.freeze({
  chuan_minh_duong: Object.freeze({
    id: 'chuan_minh_duong',
    label: 'Bàn thờ tựa Bắc hướng Nam, giường sát tường Tây, bình phong chắn cửa, Minh đường thoáng',
    items: Object.freeze([
      { i: 'ban_tho', x: 0, z: -4.4, r: 0 },
      { i: 'giuong', x: -3.5, z: -1.5, r: 1 },
      { i: 'an_thu', x: 3.5, z: -3.0, r: 0 },
      { i: 'binh_phong', x: 0, z: 2.8, r: 0 },
      { i: 'be_ca', x: 3.4, z: -0.2, r: 0 },
      { i: 'chau_truc', x: 3.6, z: 1.4, r: 0 },
      { i: 'den_long_vang', x: 1.8, z: 4.1, r: 0 },
    ]),
  }),
  dong_tu_trach: Object.freeze({
    id: 'dong_tu_trach',
    label: 'Bàn thờ tọa hậu, giường tựa Đông, án thư sáng, cây xanh Đông Nam và bể nước phương Bắc',
    items: Object.freeze([
      { i: 'ban_tho', x: 0, z: -4.4, r: 0 },
      { i: 'giuong', x: 3.5, z: -1.4, r: 3 },
      { i: 'an_thu', x: -3.5, z: -3.0, r: 0 },
      { i: 'binh_phong', x: 0, z: 2.9, r: 0 },
      { i: 'be_ca', x: -1.6, z: -3.8, r: 0 },
      { i: 'chau_truc', x: 3.4, z: 2.8, r: 0 },
      { i: 'den_long_do', x: -1.8, z: 4.1, r: 0 },
    ]),
  }),
  xung_cua_bi_khi: Object.freeze({
    id: 'xung_cua_bi_khi',
    label: 'Bàn thờ quay lưng ra cửa, giường chắn giữa Minh đường, chậu nước đặt thẳng hướng Nam',
    items: Object.freeze([
      { i: 'ban_tho', x: 0, z: -1.5, r: 2 },
      { i: 'giuong', x: 0, z: 0.2, r: 0 },
      { i: 'be_ca', x: 0, z: 3.8, r: 0 },
    ]),
  }),
});

export function evaluateVillaSandbox(presetOrItems = 'chuan_minh_duong', yong = null) {
  const preset = typeof presetOrItems === 'string'
    ? (SAGA_VILLA_SANDBOX_PRESETS[presetOrItems] || SAGA_VILLA_SANDBOX_PRESETS.chuan_minh_duong)
    : null;
  const items = Array.isArray(presetOrItems) ? presetOrItems : [...preset.items];
  const wardWx = yong?.primary || '\u6728';
  const res = scoreHome({
    room: { w: 10, d: 10 },
    items,
    yong,
    wardWx,
    fry: 0,
  });
  const ok = res.score >= SAGA_VILLA_MIN_SCORE;
  return {
    ok,
    score: res.score,
    notes: Array.isArray(res.notes) ? res.notes : [],
    presetId: preset ? preset.id : 'custom',
    reasonVi: ok
      ? `Bố cục Dương Trạch hài hòa (${res.score}/100 điểm): Minh đường thông thoáng, tọa hướng vững chãi.`
      : `Bố cục mới đạt ${res.score}/100 điểm (cần từ ${SAGA_VILLA_MIN_SCORE}): ${res.notes?.find((n) => n.v < 0)?.text || 'hãy giữ thoáng Minh đường và tựa lưng vách vững'}.`,
  };
}

export const SAGA_VILLA_SANDBOX_SPOTS = Object.freeze([
  Object.freeze({
    id: 'saga:villa_audit',
    name: 'Sa Bàn Dương Trạch Anh Hoa Lý',
    verb: 'Thẩm định bố cục nhà mẫu Dương Trạch',
    x: -1674.2,
    y: 0,
    z: -54.2,
    floorY: 0,
    floorTol: 3.2,
    r: 2.3,
    questId: 'm08',
    propKind: 'desk',
    propVariant: 0,
  }),
  Object.freeze({
    id: 'saga:villa_audit_hall',
    name: 'Sa Bàn Kiến Trúc Dương Trạch',
    verb: 'Thực hành bố trí Dương Trạch ngoại tuyến',
    x: -1316.2,
    y: 0,
    z: -14.8,
    floorY: 0,
    floorTol: 3.2,
    r: 2.3,
    questId: 'm08',
    propKind: 'desk',
    propVariant: 1,
  }),
]);

export const SAGA_CHARITY_SPOT = Object.freeze({
  id: 'saga:charity_box',
  name: 'Hòm Gạo Nghĩa Tình Sơn Môn',
  verb: 'Góp phần cơm cháo giúp người lỡ bước',
  x: 14.5,
  y: 0,
  z: 72.5,
  floorY: 0,
  floorTol: 3.2,
  r: 2.2,
  questId: 'm03',
  propKind: 'cabinet',
  propVariant: 0,
});

export const SAGA_ESCORT_M06 = Object.freeze({
  id: 'm06',
  spotId: 'saga:m06_escort',
  clueOnArrive: 'm06_escort_done',
  name: 'Điểm Hẹn Đoài Duyệt Trà Lâu',
  verb: 'Đồng hành từ Đoài Trà Lâu sang Sân Ca Đài',
  start: Object.freeze({ x: -124, y: 0, z: 20.5 }),
  goal: Object.freeze({ x: -120, y: 0, z: 10.8 }),
  walkClip: 'walk5',
  arriveClip: 'agree',
  look: 'hero_f',
  height: 1.66,
  propKind: 'lantern',
  propVariant: 2,
});

export const SAGA_CLUE_PROPS = Object.freeze([
  Object.freeze({ id: 'clue:m01_chart', clueId: 'm01_chart', questId: 'm01', name: 'Bản Khắc Tứ Trụ', verb: 'Đọc bản khắc nhập môn bên Bàn Thầy', x: 2.2, y: 4, z: -7.2, floorY: 4, floorTol: 3.2, r: 2.1, propKind: 'desk', propVariant: 0 }),
  Object.freeze({ id: 'clue:m01_almanac', clueId: 'm01_almanac', questId: 'm01', name: 'Thẻ Tiết Khí Sơn Môn', verb: 'Đối chiếu lịch tiết khí trong ngày', x: 35.8, y: 0, z: 38.6, floorY: 0, floorTol: 3.0, r: 2.1, propKind: 'bookshelf', propVariant: 0 }),
  Object.freeze({ id: 'clue:m02_leaf_1', clueId: 'm02_leaf_1', questId: 'm02', name: 'Tờ Truyền Đơn Cổng Đông', verb: 'Đọc kỹ tờ truyền đơn rao ngoài cổng', x: 6.5, y: 0, z: 93.5, floorY: 0, floorTol: 3.0, r: 2.0, propKind: 'screen', propVariant: 0 }),
  Object.freeze({ id: 'clue:m02_leaf_2', clueId: 'm02_leaf_2', questId: 'm02', name: 'Bảng Ghi Lời Đồn Chợ Sớm', verb: 'Kiểm chứng lời đồn chuyển mùa', x: 13.5, y: 0, z: 94.2, floorY: 0, floorTol: 3.0, r: 2.0, propKind: 'desk', propVariant: 1 }),
  Object.freeze({ id: 'clue:m02_leaf_3', clueId: 'm02_leaf_3', questId: 'm02', name: 'Sổ Đối Chiếu Người Thật', verb: 'Xem ghi chép nỗ lực làm ăn của dân phố', x: 10.2, y: 0, z: 99.4, floorY: 0, floorTol: 3.0, r: 2.0, propKind: 'teatable', propVariant: 0 }),
  Object.freeze({ id: 'clue:m03_stele', clueId: 'm03_stele', questId: 'm03', name: 'Bia Đá Am Vân Cốc', verb: 'Đọc khắc chữ Liễu Phàm bên vách đá', x: -52.8, y: null, z: -154.2, r: 2.3, propKind: 'planter', propVariant: 0 }),
  Object.freeze({ id: 'clue:m03_scroll', clueId: 'm03_scroll', questId: 'm03', name: 'Án Thư Thẻ Tre', verb: 'Xem cuộn thẻ công án lịch sử', x: -48.6, y: null, z: -151.4, r: 2.1, propKind: 'desk', propVariant: 0 }),
  Object.freeze({ id: 'clue:m04_ward_board', clueId: 'm04_ward_board', questId: 'm04', name: 'Bảng Thời Tiết Phường Phố', verb: 'Khảo sát nhịp sinh hoạt theo tiết khí', x: -38.0, y: 0, z: 124.0, floorY: 0, floorTol: 3.0, r: 2.2, propKind: 'screen', propVariant: 1 }),
  Object.freeze({ id: 'clue:m04_ward_rumor', clueId: 'm04_ward_rumor', questId: 'm04', name: 'Bàn Trà Đầu Phố', verb: 'Lắng nghe chuyện làm ăn của dân bản địa', x: -41.5, y: 0, z: 126.5, floorY: 0, floorTol: 3.0, r: 2.2, propKind: 'teatable', propVariant: 1 }),
  Object.freeze({ id: 'clue:m05_craft_log', clueId: 'm05_craft_log', questId: 'm05', name: 'Sổ Giao Nhận Xưởng Nghề', verb: 'Kiểm tra nhật ký độ ẩm và mộng gỗ', x: -155.8, y: 0, z: 1296.4, floorY: 0, floorTol: 3.2, r: 2.2, propKind: 'desk', propVariant: 2 }),
  Object.freeze({ id: 'clue:m05_joint_gauge', clueId: 'm05_joint_gauge', questId: 'm05', name: 'Thước Đo Mộng Xà Nam Cảng', verb: 'Đo độ khít mộng gỗ và độ khô thớ ván', x: -154, y: 0, z: 1295, floorY: 0, floorTol: 3.2, r: 2.2, propKind: 'cabinet', propVariant: 0 }),
  Object.freeze({ id: 'clue:m06_stage_check', clueId: 'm06_stage_check', questId: 'm06', name: 'Đèn Sân Khấu Ca Đài', verb: 'Kiểm tra âm hưởng và góc chiếu sáng Ca Đài', x: -120, y: 0, z: 10.8, floorY: 0, floorTol: 3.0, r: 2.3, propKind: 'lantern', propVariant: 0 }),
  Object.freeze({ id: 'clue:m07_water_mark_1', clueId: 'm07_water_mark_1', questId: 'm07', name: 'Cột Mực Nước Bến Nam Môn', verb: 'Đo dòng chảy và tĩnh không gầm cầu', x: -165.5, y: 0, z: 1294.5, floorY: 0, floorTol: 3.5, r: 2.3, propKind: 'vase', propVariant: 0 }),
  Object.freeze({ id: 'clue:m07_water_mark_2', clueId: 'm07_water_mark_2', questId: 'm07', name: 'Mốc Thủy Văn Cùng Thông Hồ', verb: 'Ghi nhận mực nước hồ Cùng Thông', x: 989.2, y: 0, z: 607.8, floorY: 0, floorTol: 3.5, r: 2.3, propKind: 'vase', propVariant: 1 }),
  Object.freeze({ id: 'clue:m08_beam', clueId: 'm08_beam', questId: 'm08', name: 'Kèo Gỗ Tiền Đường', verb: 'Khảo sát mộng xà và hướng nắng thực tế', x: -1678.2, y: 0, z: -50.2, floorY: 0, floorTol: 3.2, r: 2.1, propKind: 'screen', propVariant: 2 }),
  Object.freeze({ id: 'clue:m08_well', clueId: 'm08_well', questId: 'm08', name: 'Mạch Giếng Sân Tây', verb: 'Kiểm tra khoảng cách giếng nước và bếp', x: -1673.5, y: 0, z: -54.8, floorY: 0, floorTol: 3.2, r: 2.1, propKind: 'vase', propVariant: 2 }),
  Object.freeze({ id: 'clue:m08_door', clueId: 'm08_door', questId: 'm08', name: 'Ngưỡng Cửa Đón Gió', verb: 'Đo luồng gió qua cửa chính khuôn viên', x: -1676.0, y: 0, z: -48.5, floorY: 0, floorTol: 3.2, r: 2.1, propKind: 'lantern', propVariant: 1 }),
  Object.freeze({ id: 'clue:m09_land_deed', clueId: 'm09_land_deed', questId: 'm09', name: 'Sổ Quy Hoạch An Cư', verb: 'Xem bản đồ phân khu và dự toán tiết kiệm', x: -156.2, y: 0, z: 1299.6, floorY: 0, floorTol: 3.2, r: 2.2, propKind: 'cabinet', propVariant: 1 }),
  Object.freeze({ id: 'clue:m09_dorm_ledger', clueId: 'm09_dorm_ledger', questId: 'm09', name: 'Bảng Nội Quy Chỗ Trọ', verb: 'Đối chiếu sổ nội quy lưu trú và lịch nghỉ', x: 42, y: 0, z: 74, floorY: 0, floorTol: 3.2, r: 2.2, propKind: 'bookshelf', propVariant: 1 }),
  Object.freeze({ id: 'clue:m10_herb_rack', clueId: 'm10_herb_rack', questId: 'm10', name: 'Tủ Thảo Mộc Dưỡng Sinh', verb: 'Khảo sát dược thảo theo mùa tại Hải Thị', x: 77.07, y: 0, z: 123.74, floorY: 0, floorTol: 3.2, r: 2.3, propKind: 'cabinet', propVariant: 2 }),
  Object.freeze({ id: 'clue:m11_petition_1', clueId: 'm11_petition_1', questId: 'm11', name: 'Án Hồ Sơ Mộng Gỗ', verb: 'Đọc lời chứng công thợ mộc từ Anh Hoa Lý', x: -88, y: 0, z: -112, floorY: 0, floorTol: 3.2, r: 2.2, propKind: 'desk', propVariant: 0 }),
  Object.freeze({ id: 'clue:m11_petition_2', clueId: 'm11_petition_2', questId: 'm11', name: 'Biên Bản Cột Nước Bến Đông', verb: 'Đối chiếu số liệu thủy văn tại Bến Đông', x: -85, y: 0, z: -109, floorY: 0, floorTol: 3.2, r: 2.2, propKind: 'bookshelf', propVariant: 2 }),
  Object.freeze({ id: 'clue:m11_petition_3', clueId: 'm11_petition_3', questId: 'm11', name: 'Đơn Trình Bày Kho Lương', verb: 'Xem xét tờ khai hao hụt của người giữ kho', x: -91, y: 0, z: -114, floorY: 0, floorTol: 3.2, r: 2.2, propKind: 'cabinet', propVariant: 0 }),
  Object.freeze({ id: 'clue:m12_gate_scroll', clueId: 'm12_gate_scroll', questId: 'm12', name: 'Cuộn Khẩu Quyết Chín Nhịp Thở', verb: 'Đọc bài điều tức tĩnh tâm bên hiên Tây Trà Thất', x: -48.6, y: 0, z: 21.2, floorY: 0, floorTol: 3.2, r: 2.2, propKind: 'desk', propVariant: 1 }),
  Object.freeze({ id: 'clue:m13_star_dial', clueId: 'm13_star_dial', questId: 'm13', name: 'Đài Ngắm Sao Thiên Bàn', verb: 'Đối chiếu hướng gió tầng mây và tứ tượng', x: -18, y: 460, z: 185, floorY: 460, floorTol: 8, r: 2.6, propKind: 'altar', propVariant: 0 }),
  Object.freeze({ id: 'clue:m13_thuca_scroll', clueId: 'm13_thuca_scroll', questId: 'm13', name: 'Giá Sách Thư Đảo', verb: 'Đọc bản ghi khí tượng Đông Nam trên Thư Đảo', x: -490, y: 460, z: -274, floorY: 460, floorTol: 8, r: 2.4, propKind: 'bookshelf', propVariant: 0 }),
  Object.freeze({ id: 'clue:m13_thiendan_incense', clueId: 'm13_thiendan_incense', questId: 'm13', name: 'Đỉnh Trầm Thiên Đàn', verb: 'Quan sát vệt khói trầm thuận gió phương Nam', x: -38, y: 460, z: 614, floorY: 460, floorTol: 8, r: 2.4, propKind: 'altar', propVariant: 1 }),
  Object.freeze({ id: 'clue:m13_daisanh_tea', clueId: 'm13_daisanh_tea', questId: 'm13', name: 'Bàn Trà Đại Sảnh Mây', verb: 'Kiểm tra chén trà ấm giữ nhiệt giữa sương mây', x: -139, y: 460, z: -33, floorY: 460, floorTol: 8, r: 2.4, propKind: 'teatable', propVariant: 0 }),
  Object.freeze({ id: 'clue:m14_tieuquan_scroll', clueId: 'm14_tieuquan_scroll', questId: 'm14', name: 'Đồ Hình Phong Vân Tiểu Quán', verb: 'Khảo sát bản ghi gió lặng trên Thiền Quán Đảo', x: -661, y: 460, z: 432, floorY: 460, floorTol: 8, r: 2.4, propKind: 'screen', propVariant: 0 }),
  Object.freeze({ id: 'clue:m14_dew_herb', clueId: 'm14_dew_herb', questId: 'm14', name: 'Khóm Linh Thảo Đọng Sương', verb: 'Thu thập giọt sương mai trên Dược Viên Đảo', x: 1286.0, y: 460, z: 61.5, floorY: 460, floorTol: 8, r: 2.4, propKind: 'planter', propVariant: 1 }),
  Object.freeze({ id: 'clue:m14_wind_vane', clueId: 'm14_wind_vane', questId: 'm14', name: 'Cột Đo Gió Đài Hạc Vân', verb: 'Xem cánh đo gió mây tại sân trung tâm Thiên Bàn', x: 0, y: 460, z: 205, floorY: 460, floorTol: 8, r: 2.6, propKind: 'lantern', propVariant: 1 }),
  Object.freeze({ id: 'clue:m15_earthly_tea', clueId: 'm15_earthly_tea', questId: 'm15', name: 'Bàn Trà Đá Am Vân Cốc', verb: 'Thưởng chén trà hạ sơn bình dị nơi Am Vân Cốc', x: -54.5, y: null, z: -154.5, r: 2.3, propKind: 'teatable', propVariant: 2 }),
]);

export const SAGA_DYNAMIC_CLUE_IDS = Object.freeze(['m06_escort_done', 'm15_summit_seal']);

const T1_TARGET_OFFSETS = Object.freeze({
  tra: Object.freeze([
    Object.freeze({ x: -45.2, y: 0, z: 22.4, propKind: 'teatable', propVariant: 0 }),
    Object.freeze({ x: -45.2, y: 0, z: 25.2, propKind: 'desk', propVariant: 1 }),
  ]),
  compass: Object.freeze([
    Object.freeze({ x: 36.5, y: 0, z: 23.2, propKind: 'desk', propVariant: 0 }),
    Object.freeze({ x: 36.5, y: 0, z: 26.0, propKind: 'screen', propVariant: 1 }),
  ]),
  lich: Object.freeze([
    Object.freeze({ x: 34.5, y: 0, z: 38.6, propKind: 'bookshelf', propVariant: 0 }),
    Object.freeze({ x: 34.5, y: 0, z: 41.2, propKind: 'desk', propVariant: 2 }),
  ]),
});

export const SAGA_ROOM_EXTRA_SPOTS = Object.freeze({
  laoquan: Object.freeze([
    Object.freeze({ id: 'saga_laoquan_dandinh', kind: 'saga_clue', clueId: 'm10_dan_dinh', questId: 'm10', name: 'Bàn Dưỡng Sinh Đan Đỉnh', verb: 'Đối chiếu thực căn và trà thảo mộc', x: 4885.5, z: 1.8, r: 2.2, propKind: 'cabinet', propVariant: 0 }),
  ]),
  vanxuong: Object.freeze([
    Object.freeze({ id: 'saga_vanxuong_tetuu', kind: 'saga_clue', clueId: 'm12_vanxuong', questId: 'm12', name: 'Án Lập Chí Văn Xương', verb: 'Đọc bài rèn chí qua từng chặng đời', x: 4685.5, z: 1.8, r: 2.2, propKind: 'desk', propVariant: 1 }),
  ]),
  chinhdien: Object.freeze([
    Object.freeze({ id: 'saga_chinhdien_tam_an', kind: 'saga_npc', personaId: 'van_coc', aiEnabled: 'co', questId: 'm15', name: 'Bàn Khắc Minh Văn Tâm Ấn', verb: 'Tổng kết hành trình và khắc lời tâm niệm', x: 4591, z: -2.0, r: 2.5, propKind: 'altar', propVariant: 0 }),
  ]),
  villa_daisanh: Object.freeze([
    Object.freeze({ id: 'saga_villa_daisanh_tea', kind: 'saga_clue', clueId: 'm13_daisanh_tea', questId: 'm13', name: 'Bàn Trà Mây Đại Sảnh', verb: 'Thưởng trà mây và xem đồ hình gió', x: 5091, z: 2.0, r: 2.3, propKind: 'teatable', propVariant: 0 }),
  ]),
  villa_thuca: Object.freeze([
    Object.freeze({ id: 'saga_villa_thuca_scroll', kind: 'saga_clue', clueId: 'm13_thuca_scroll', questId: 'm13', name: 'Giá Cổ Thư Đảo Mây', verb: 'Đọc bản ghi khí tượng bốn đảo', x: 5191, z: 1.5, r: 2.3, propKind: 'bookshelf', propVariant: 1 }),
  ]),
  villa_thiendan: Object.freeze([
    Object.freeze({ id: 'saga_villa_thiendan_altar', kind: 'saga_clue', clueId: 'm13_thiendan_incense', questId: 'm13', name: 'Đỉnh Trầm Thiền Điện Mây', verb: 'Quan sát khói trầm thuận gió phương Nam', x: 5301, z: 1.5, r: 2.3, propKind: 'altar', propVariant: 1 }),
  ]),
  villa_tieuquan: Object.freeze([
    Object.freeze({ id: 'saga_villa_tieuquan_wind', kind: 'saga_clue', clueId: 'm14_tieuquan_scroll', questId: 'm14', name: 'Đồ Hình Phong Vân Tiểu Quán', verb: 'Giải đồ hình gió mây Thiền Quán Đảo', x: 5391, z: 1.0, r: 2.3, propKind: 'screen', propVariant: 1 }),
  ]),
});

/**
 * Giải phóng toàn bộ tài nguyên xương và bộ trộn hoạt cảnh của một nhân vật 3D.
 * Duyệt mọi lưới có xương để hủy xương riêng trước khi gỡ khỏi cảnh.
 */
export function releaseRig(rig, scene = null) {
  if (!rig) return;
  const root = rig.obj || rig.group || (typeof rig.traverse === 'function' ? rig : null);
  const skeletons = new Set();
  const collectNode = (node) => {
    if (!node || typeof node.traverse !== 'function') return;
    node.traverse((child) => {
      if ((child?.isSkinnedMesh || child?.skeleton) && child.skeleton) {
        skeletons.add(child.skeleton);
      }
      if (Array.isArray(child?.levels)) {
        for (let i = 0; i < child.levels.length; i++) {
          const lvObj = child.levels[i]?.object;
          if (lvObj && lvObj !== child) {
            lvObj.traverse?.((sub) => {
              if ((sub?.isSkinnedMesh || sub?.skeleton) && sub.skeleton) {
                skeletons.add(sub.skeleton);
              }
            });
          }
        }
      }
    });
  };
  collectNode(root);
  if (Array.isArray(rig.skeletons)) {
    for (let i = 0; i < rig.skeletons.length; i++) {
      if (rig.skeletons[i]) skeletons.add(rig.skeletons[i]);
    }
  }
  for (const sk of skeletons) {
    try { sk.dispose?.(); } catch (_) { /* ignore */ }
  }
  try { rig.dispose?.(); } catch (_) { /* ignore */ }
  if (root) {
    try { root.removeFromParent?.(); } catch (_) { /* ignore */ }
    if (scene && typeof scene.remove === 'function') {
      try { scene.remove(root); } catch (_) { /* ignore */ }
    }
  }
}

function adaptCharacterRig(rawRig, spec = {}) {
  if (!rawRig) return null;
  if (rawRig._sagaAdapted) return rawRig;
  const root = rawRig.obj || rawRig.group || rawRig;
  const resolveWalkName = () => {
    const preferred = spec?.walkClip || 'walk';
    if (typeof rawRig.has === 'function' && !rawRig.has(preferred) && rawRig.has('walk')) {
      return 'walk';
    }
    return preferred;
  };
  const adapted = {
    _sagaAdapted: true,
    raw: rawRig,
    obj: root,
    get skeletons() {
      return rawRig.skeletons;
    },
    setBase(clip = 'idle') {
      if (typeof rawRig.setBase === 'function') {
        const next = typeof rawRig.has === 'function' && !rawRig.has(clip) && rawRig.has('idle') ? 'idle' : clip;
        rawRig.setBase(next);
      } else if (typeof rawRig.setMoving === 'function') {
        rawRig.setMoving(clip !== 'idle' && clip !== 'sit', clip === 'run');
      }
    },
    play(clip, fade = 0.2) {
      if (!clip) return false;
      if (typeof rawRig.play === 'function') {
        if (typeof rawRig.has === 'function' && !rawRig.has(clip)) {
          if (rawRig.has('bow')) return rawRig.play('bow', fade);
          return false;
        }
        return rawRig.play(clip, fade);
      }
      if (typeof rawRig.trigger === 'function') {
        return rawRig.trigger(clip);
      }
      return false;
    },
    setMoving(moving, sprinting = false) {
      if (typeof rawRig.setMoving === 'function') {
        rawRig.setMoving(moving, sprinting);
      }
      if (typeof rawRig.setBase === 'function') {
        rawRig.setBase(moving ? (sprinting ? 'run' : resolveWalkName()) : 'idle');
      }
    },
    trigger(clip, fade = 0.2) {
      if (typeof rawRig.play === 'function') {
        return adapted.play(clip, fade);
      }
      if (typeof rawRig.trigger === 'function') {
        return rawRig.trigger(clip);
      }
      return false;
    },
    update(dt, timeSec) {
      rawRig.update?.(dt, timeSec);
    },
    dispose() {
      rawRig.dispose?.();
    },
  };
  return adapted;
}


const HANZI_STRIP_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g;
const SCARE_BARK_RE = /đại hung|đại hạn|tuyệt mệnh|tai họa|tai hoạ|chết chóc/i;
const IOS_SENSITIVE_BARK_RE = /xin xăm|\bbói\b|giải hạn|đổi vận|thầy bói|xem bói|phúc khí|sổ mệnh|đoán mệnh|cải mệnh|cúng sao/i;

function sanitizeBarkLine(line, divinationEnabled = true) {
  if (typeof line !== 'string') return '';
  const cleaned = line.replace(HANZI_STRIP_RE, '').replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned.length > 90) return '';
  if (SCARE_BARK_RE.test(cleaned)) return '';
  if (!divinationEnabled && IOS_SENSITIVE_BARK_RE.test(cleaned)) return '';
  return cleaned;
}

let browserModulesPromise = null;
function getBrowserModules() {
  if (IS_NODE_ENV) return Promise.resolve(null);
  if (!browserModulesPromise) {
    browserModulesPromise = Promise.all([
      import('./characters.js'),
      import('./assets.js'),
      import('./textures.js'),
    ]).then(([charsMod, assetsMod, texMod]) => ({
      createCharacter: charsMod.createCharacter,
      loadModel: assetsMod.loadModel,
      warmObject: assetsMod.warmObject,
      blobTex: texMod.blobTex,
    })).catch(() => null);
  }
  return browserModulesPromise;
}

function makeRadialShadowTexture(THREE) {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  const half = (size - 1) * 0.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const d = Math.min(1, Math.hypot(dx, dy));
      const alpha = Math.round(Math.pow(1 - d, 2.2) * 190);
      const idx = (y * size + x) * 4;
      data[idx] = 18;
      data[idx + 1] = 15;
      data[idx + 2] = 22;
      data[idx + 3] = alpha;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSilkGradientTexture(THREE) {
  const h = 32;
  const data = new Uint8Array(h * 4);
  for (let i = 0; i < h; i++) {
    const t = i / (h - 1);
    // Chuyển êm từ vàng ấm (#f4d88c) dưới chân lên ngọc thanh (#57b59e) và tan dần ở đỉnh
    const r = Math.round(244 * (1 - t) + 87 * t);
    const g = Math.round(216 * (1 - t) + 181 * t);
    const b = Math.round(140 * (1 - t) + 158 * t);
    const fadeBottom = Math.min(1, t * 5.0);
    const fadeTop = Math.pow(1 - t, 1.65);
    const a = Math.round(215 * fadeBottom * fadeTop);
    const idx = i * 4;
    data[idx] = r;
    data[idx + 1] = g;
    data[idx + 2] = b;
    data[idx + 3] = a;
  }
  const tex = new THREE.DataTexture(data, 1, h, THREE.RGBAFormat);
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildQuadBufferGeometry(THREE, radius = 1.1, yOffset = 0.02) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array([
    -radius, yOffset, -radius,
    radius, yOffset, -radius,
    radius, yOffset, radius,
    -radius, yOffset, radius,
  ]);
  const uvs = new Float32Array([
    0, 0,
    1, 0,
    1, 1,
    0, 1,
  ]);
  const indices = new Uint16Array([0, 2, 1, 0, 3, 2]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

function buildSilkRibbonBufferGeometry(THREE, segs = 16, rBottom = 0.58, rTop = 0.44, height = 2.75) {
  const geo = new THREE.BufferGeometry();
  const vCount = (segs + 1) * 2;
  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const indices = new Uint16Array(segs * 6);
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = u * Math.PI * 2;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const bIdx = i * 2;
    const tIdx = bIdx + 1;
    positions[bIdx * 3] = c * rBottom;
    positions[bIdx * 3 + 1] = 0.06;
    positions[bIdx * 3 + 2] = s * rBottom;
    uvs[bIdx * 2] = u;
    uvs[bIdx * 2 + 1] = 0;

    positions[tIdx * 3] = c * rTop;
    positions[tIdx * 3 + 1] = 0.06 + height;
    positions[tIdx * 3 + 2] = s * rTop;
    uvs[tIdx * 2] = u;
    uvs[tIdx * 2 + 1] = 1;
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    const o = i * 6;
    indices[o] = a;
    indices[o + 1] = c;
    indices[o + 2] = b;
    indices[o + 3] = b;
    indices[o + 4] = c;
    indices[o + 5] = d;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

function buildFallbackSkinnedRig(THREE, spec) {
  const group = new THREE.Group();
  group.name = `saga_rig_${spec.id || 'actor'}`;
  const geo = new THREE.BufferGeometry();
  const h = Number(spec.height) || 1.72;
  const positions = new Float32Array([
    -0.22, 0, 0,
    0.22, 0, 0,
    0, h * 0.55, 0.12,
    0, h, 0,
  ]);
  const skinIndices = new Uint16Array([
    0, 0, 0, 0,
    0, 0, 0, 0,
    0, 1, 0, 0,
    1, 0, 0, 0,
  ]);
  const skinWeights = new Float32Array([
    1, 0, 0, 0,
    1, 0, 0, 0,
    0.5, 0.5, 0, 0,
    1, 0, 0, 0,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 1, 3, 2, 2, 3, 0]), 1));

  const mat = new THREE.MeshBasicMaterial({ color: 0xd6a84a });
  const rootBone = new THREE.Bone();
  const chestBone = new THREE.Bone();
  chestBone.position.y = h * 0.55;
  rootBone.add(chestBone);
  const skeleton = new THREE.Skeleton([rootBone, chestBone]);

  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.add(rootBone);
  mesh.bind(skeleton);
  group.add(mesh);

  let lastClip = 'idle';
  let moving = false;
  return {
    obj: group,
    skeletons: [skeleton],
    get lastClip() { return lastClip; },
    get moving() { return moving; },
    setMoving(m) {
      moving = Boolean(m);
      if (moving) lastClip = spec.walkClip || 'walk';
    },
    trigger(name) {
      if (name) lastClip = name;
      return true;
    },
    update(dt, t = 0) {
      chestBone.rotation.x = Math.sin(t * 1.8) * 0.03;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

function countRigSkeletons(rig) {
  if (!rig) return 0;
  const root = rig.obj || rig.group || (typeof rig.traverse === 'function' ? rig : null);
  const skeletons = new Set();
  if (root && typeof root.traverse === 'function') {
    root.traverse((child) => {
      if ((child?.isSkinnedMesh || child?.skeleton) && child.skeleton) {
        skeletons.add(child.skeleton);
      }
    });
  }
  if (Array.isArray(rig.skeletons)) {
    for (let i = 0; i < rig.skeletons.length; i++) {
      if (rig.skeletons[i]) skeletons.add(rig.skeletons[i]);
    }
  }
  return skeletons.size;
}

const PROP_NODE_NAMES = Object.freeze({
  portal: { glb: 'estate-fixtures', prefix: 'estate_portal_', maxSpan: 2.2 },
  seat: { glb: 'estate-furnishings', prefix: 'estate_seat_', maxSpan: 1.1 },
  desk: { glb: 'estate-furnishings', prefix: 'estate_desk_', maxSpan: 1.8 },
  bookshelf: { glb: 'estate-furnishings', prefix: 'estate_bookshelf_', maxSpan: 1.8 },
  screen: { glb: 'estate-furnishings', prefix: 'estate_screen_', maxSpan: 2.0 },
  teatable: { glb: 'estate-furnishings', prefix: 'estate_teatable_', maxSpan: 1.5 },
  planter: { glb: 'estate-furnishings', prefix: 'estate_planter_', maxSpan: 1.3 },
  lantern: { glb: 'estate-furnishings', prefix: 'estate_lantern_', maxSpan: 1.2 },
  vase: { glb: 'estate-furnishings', prefix: 'estate_vase_', maxSpan: 1.1 },
  cabinet: { glb: 'estate-furnishings', prefix: 'estate_cabinet_', maxSpan: 1.6 },
  altar: { glb: 'estate-furnishings', prefix: 'estate_altar_', maxSpan: 2.0 },
});

function pickVariantClone(THREE, gltfRoot, prefix, variant = 0, maxSpan = null) {
  if (!gltfRoot || typeof gltfRoot.traverse !== 'function') return null;
  const matches = [];
  gltfRoot.traverse((node) => {
    if (node?.name && node.name.startsWith(prefix)) matches.push(node);
  });
  const chosen = matches.length > 0
    ? matches[Math.abs(variant | 0) % matches.length]
    : gltfRoot;
  const clone = chosen.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.traverse((c) => {
    if (c?.isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  if (THREE?.Box3 && THREE?.Vector3) {
    clone.updateMatrixWorld?.(true);
    const box = new THREE.Box3().setFromObject(clone);
    if (!box.isEmpty()) {
      if (Number.isFinite(maxSpan) && maxSpan > 0) {
        const size = box.getSize(new THREE.Vector3());
        const horiz = Math.max(size.x, size.z);
        if (horiz > maxSpan) {
          clone.scale.multiplyScalar(maxSpan / horiz);
          clone.updateMatrixWorld?.(true);
          box.setFromObject(clone);
        }
      }
      clone.position.set(
        -(box.min.x + box.max.x) * 0.5,
        -box.min.y,
        -(box.min.z + box.max.z) * 0.5,
      );
      clone.updateMatrixWorld?.(true);
    }
  }
  return clone;
}

export function createSagaWorld({
  THREE = null,
  scene = null,
  renderer = null,
  layer = null,
  groundY = () => 0,
  getState,
  getEvalCtx,
  onInteractSpot,
  onMeditateTick = null,
  onShuttleTravel = null,
  reduced = false,
  createCharacter: injectedCreateCharacter = null,
  loadModel: injectedLoadModel = null,
  blobTex: injectedBlobTex = null,
} = {}) {
  const is3D = Boolean(THREE && scene);
  let disposed = false;
  let paused = false;
  let currentSpotCount = 0;
  let lastCtx = null;
  let lastPlayerWorld = { x: 3, y: 0, z: 43 };

  const registeredRoomKeys = new Set();
  const spawnedRigs = new Map();
  const pendingRigIds = new Set();
  const spawnedProps = new Map();
  const pendingPropIds = new Set();
  const activeTimers = new Set();
  const domNodes = new Map();
  const barkCooldowns = new Map();

  const ownedBeaconGeos = new Set();
  const ownedBeaconMats = new Set();
  const ownedTextures = new Set();

  let sharedShadowTex = injectedBlobTex || null;
  let beaconGroup = null;
  let shadowMesh = null;
  let silkMesh = null;
  let silkMatRef = null;
  let shadowMatRef = null;

  let escortState = null;
  let meditateSession = null;
  let activeNpcTargets = [];
  let activePropTargets = [];

  function resolveGroundY(x, z, fallbackY = 0) {
    if (fallbackY !== null && fallbackY !== undefined) return Number(fallbackY) || 0;
    try {
      const gy = groundY ? groundY(x, z) : 0;
      return Number.isFinite(gy) ? gy : 0;
    } catch (_) {
      return 0;
    }
  }

  function isMotionReduced() {
    if (reduced) return true;
    try {
      if (typeof window !== 'undefined' && window.matchMedia) {
        return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      }
    } catch (_) { /* ignore */ }
    return false;
  }

  function clearAllTimers() {
    for (const tid of activeTimers) {
      clearTimeout(tid);
    }
    activeTimers.clear();
  }

  function hideAllBarks() {
    for (const entry of domNodes.values()) {
      if (entry?.bubbleEl) {
        entry.bubbleEl.hidden = true;
        entry.bubbleEl.textContent = '';
      }
      if (entry?.rootEl?.style) {
        entry.rootEl.style.display = 'none';
      }
      entry.hideAt = 0;
    }
  }

  function removeAllDomNodes() {
    for (const entry of domNodes.values()) {
      try { entry?.rootEl?.remove?.(); } catch (_) { /* ignore */ }
    }
    domNodes.clear();
  }

  // Khởi tạo cột mốc dẫn đường chuẩn vật liệu (đế đá khắc mây + bóng mềm + dải lụa sáng đứng)
  if (is3D) {
    if (!sharedShadowTex) {
      sharedShadowTex = makeRadialShadowTexture(THREE);
      ownedTextures.add(sharedShadowTex);
    }
    const silkTex = makeSilkGradientTexture(THREE);
    ownedTextures.add(silkTex);

    const shadowGeo = buildQuadBufferGeometry(THREE, 1.15, 0.02);
    const silkGeo = buildSilkRibbonBufferGeometry(THREE, 16, 0.58, 0.44, 2.75);
    ownedBeaconGeos.add(shadowGeo);
    ownedBeaconGeos.add(silkGeo);

    shadowMatRef = new THREE.MeshBasicMaterial({
      map: sharedShadowTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    silkMatRef = new THREE.MeshBasicMaterial({
      map: silkTex,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    ownedBeaconMats.add(shadowMatRef);
    ownedBeaconMats.add(silkMatRef);

    beaconGroup = new THREE.Group();
    beaconGroup.name = 'saga_waypoint_beacon';
    beaconGroup.visible = false;

    shadowMesh = new THREE.Mesh(shadowGeo, shadowMatRef);
    silkMesh = new THREE.Mesh(silkGeo, silkMatRef);
    beaconGroup.add(shadowMesh);
    beaconGroup.add(silkMesh);
    scene.add(beaconGroup);

    const loadFixtureFn = injectedLoadModel
      ? (name) => Promise.resolve(injectedLoadModel(name))
      : (!IS_NODE_ENV
          ? (name) => getBrowserModules().then((m) => (m?.loadModel ? m.loadModel(name) : null))
          : null);

    if (loadFixtureFn) {
      loadFixtureFn('estate-fixtures').then(async (gltf) => {
        if (disposed || !beaconGroup || !gltf) return;
        const root = gltf.scene || gltf;
        const stoneBase = pickVariantClone(THREE, root, 'estate_portal_', 0, 1.85);
        if (!stoneBase) return;
        stoneBase.name = 'saga_beacon_pbr_base';
        let hasPbrMesh = false;
        stoneBase.traverse?.((c) => {
          if (c?.isMesh) {
            const mats = Array.isArray(c.material) ? c.material : [c.material];
            if (mats.some((m) => m?.isMeshStandardMaterial || m?.isMeshPhysicalMaterial)) {
              hasPbrMesh = true;
            }
          }
        });
        beaconGroup.userData.hasNonPrimitivePbrBaseOnBeacon = hasPbrMesh || stoneBase.children?.length > 0;
        beaconGroup.add(stoneBase);
        if (!IS_NODE_ENV) {
          const mods = await getBrowserModules();
          if (!disposed && mods?.warmObject) {
            try { await mods.warmObject(beaconGroup); } catch (_) { /* ignore */ }
          }
        }
      }).catch(() => {});
    }
  }

  function actorPositions() {
    if (disposed || paused) return [];
    const out = [];
    for (const entry of spawnedRigs.values()) {
      if (entry && Number.isFinite(entry.x) && Number.isFinite(entry.z)) {
        out.push({ x: entry.x, y: entry.y ?? 0, z: entry.z, r: 0.55 });
      }
    }
    if (escortState && Number.isFinite(escortState.x) && Number.isFinite(escortState.z)) {
      out.push({ x: escortState.x, y: escortState.y ?? 0, z: escortState.z, r: 0.55 });
    }
    return out;
  }

  const unregisterExtraActorsFn = renderer?.registerExtraActors
    ? renderer.registerExtraActors(() => actorPositions())
    : null;

  function resolveActiveSagaContext(ctxArg) {
    const ctx = ctxArg || lastCtx || (typeof getEvalCtx === 'function' ? getEvalCtx() : null) || {};
    const state = ctx.state || (typeof getState === 'function' ? getState() : null) || {};
    const today = typeof ctx.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ctx.today)
      ? ctx.today
      : localTodayStr(ctx.now);
    const sg = ctx.saga || sagaState(state, ctx.today ? today : null);
    const activeQuestId = sg?.activeQuestId || 'm01';
    const qIdx = questIndexOf(activeQuestId);
    const divinationEnabled = ctx.divinationEnabled !== false;
    const yong = ctx.yong || state?.player?.yong || state?.chart?.yong || null;
    const incarnationCount = Number(state?.incarnation?.n ?? ctx?.incarnationCount ?? 0);
    return { ctx, state, sg, today, activeQuestId, qIdx, divinationEnabled, yong, incarnationCount };
  }

  function shouldActivateNpc(spec, info) {
    const { sg, activeQuestId, qIdx, incarnationCount } = info;
    const isDone = (qid) => Boolean(sg?.done?.[qid] || sg?.completed?.[qid]);
    if (spec.id === 'truclam_thiensu') {
      return activeQuestId === 'm15' || isDone('m15');
    }
    if (spec.id === 'dinh_menh_hoi') {
      return activeQuestId === 'm02' || (!isDone('m02') && qIdx <= 1);
    }
    if (spec.id === 'lo_ban_su' || spec.id === 'hoc_tro_loban_west') {
      return activeQuestId === 'm08' || qIdx === 7;
    }
    if (spec.id === 'hoc_tro_loban') {
      return activeQuestId === 'm11' || Boolean(isDone('m08') && !isDone('m11'));
    }
    if (spec.id === 'diatang_su') {
      return incarnationCount >= 1 || qIdx >= 10 || spec.alwaysSpot;
    }
    if (spec.alwaysSpot) return true;
    return spec.questIds.includes(activeQuestId);
  }

  function syncSpots(ctxArg) {
    if (disposed) return;
    if (ctxArg) lastCtx = ctxArg;
    const info = resolveActiveSagaContext(ctxArg);
    const { sg, activeQuestId, qIdx, yong } = info;

    const openList = [];
    const nextNpcTargets = [];
    const nextPropTargets = [];

    for (let i = 0; i < SAGA_WORLD_NPCS.length; i++) {
      const spec = SAGA_WORLD_NPCS[i];
      if (!shouldActivateNpc(spec, info)) continue;
      const wy = resolveGroundY(spec.x, spec.z, spec.y);
      const spot = {
        id: `saga_npc:${spec.id}`,
        kind: 'saga_npc',
        npcId: spec.id,
        personaId: spec.personaId,
        aiEnabled: spec.id === 'truclam_thiensu' ? 'kichban' : spec.aiEnabled,
        scriptedOnly: Boolean(spec.scriptedOnly || spec.id === 'truclam_thiensu'),
        name: spec.name,
        verb: spec.verb,
        x: spec.x,
        y: wy,
        z: spec.z,
        r: 2.6,
        questId: spec.questIds.includes(activeQuestId) ? activeQuestId : (spec.questIds[0] || null),
      };
      if (spec.floorY !== undefined) {
        spot.floorY = spec.floorY;
        spot.floorTol = spec.floorTol ?? 8;
      }
      openList.push(spot);
      nextNpcTargets.push({ ...spec, resolvedY: wy });
    }

    // M15: Bản thể hội ngộ trên Vọng Đài Tiên Phủ hợp mệnh (thu hồi ngay khi rời phủ)
    if (activeQuestId === 'm15') {
      const summit = summitForYong(yong?.primary);
      const vx = summit.towerWorld.x + 1.4;
      const vz = summit.towerWorld.z + 1.2;
      const hx = summit.towerWorld.x - 1.4;
      const hz = summit.towerWorld.z + 1.2;
      openList.push({
        id: 'saga_npc:van_coc_summit',
        kind: 'saga_npc',
        npcId: 'van_coc_summit',
        personaId: 'van_coc',
        aiEnabled: 'co',
        name: 'Vân Cốc Thiền Sư (Vọng Đài)',
        verb: `Tổng kết hành trình tại ${summit.towerName}`,
        x: vx,
        y: summit.deckY,
        z: vz,
        floorY: summit.deckY,
        floorTol: 6,
        r: 2.8,
        questId: 'm15',
      });
      openList.push({
        id: 'saga_npc:huyen_hu_summit',
        kind: 'saga_npc',
        npcId: 'huyen_hu_summit',
        personaId: 'huyen_hu',
        aiEnabled: 'co',
        name: 'Huyền Hư Chân Nhân (Vọng Đài)',
        verb: `Đàm đạo Vạn Pháp Quy Tâm tại ${summit.name}`,
        x: hx,
        y: summit.deckY,
        z: hz,
        floorY: summit.deckY,
        floorTol: 6,
        r: 2.8,
        questId: 'm15',
      });
      nextNpcTargets.push({
        id: 'van_coc_summit',
        personaId: 'van_coc',
        name: 'Vân Cốc Thiền Sư',
        aiEnabled: 'co',
        reusesHermit: false,
        look: 'master',
        height: 1.72,
        tint: { primary: [0.078, 0.81, 0.85] },
        x: vx,
        resolvedY: summit.deckY,
        z: vz,
        ry: -0.4,
        layer: 'heaven',
        spawnR: 80,
        despawnR: 100,
        greetClip: 'bow',
        safeBarks: ['Đứng trên cao chỉ để nhớ đường xuống núi uống chén trà ấm.'],
      });
      nextNpcTargets.push({
        id: 'huyen_hu_summit',
        personaId: 'huyen_hu',
        name: 'Huyền Hư Chân Nhân',
        aiEnabled: 'co',
        reusesHermit: false,
        look: 'master',
        height: 1.74,
        tint: { primary: [0.55, 0.25, 0.68], accent: [0.11, 0.12, 0.88] },
        x: hx,
        resolvedY: summit.deckY,
        z: hz,
        ry: 0.4,
        layer: 'heaven',
        spawnR: 80,
        despawnR: 100,
        greetClip: 'agree',
        safeBarks: ['Gió chín tầng mây trong trẻo, lòng người càng nên giản dị.'],
      });
      const sxSeal = summit.towerWorld.x;
      const szSeal = summit.towerWorld.z - 1.2;
      openList.push({
        id: 'clue:m15_summit_seal',
        kind: 'saga_clue',
        clueId: 'm15_summit_seal',
        questId: 'm15',
        name: `Bệ Đá Tâm Ấn · ${summit.towerName}`,
        verb: `Khảo sát bệ đá khắc tâm ấn tại ${summit.towerName}`,
        x: sxSeal,
        y: summit.deckY,
        z: szSeal,
        floorY: summit.deckY,
        floorTol: 6,
        r: 2.8,
      });
      nextPropTargets.push({
        id: 'prop:clue:m15_summit_seal',
        x: sxSeal,
        y: summit.deckY,
        z: szSeal,
        propKind: 'altar',
        propVariant: 1,
        spawnR: 85,
        despawnR: 105,
      });
    }

    // Đài trung chuyển hai chiều Hạc Vân Đài (y = 460, mở cho mọi cấp ở M13+ hoặc khi đang trên mây)
    if (qIdx >= 12 || Boolean(sg?.done?.m13 || sg?.completed?.m13) || (lastPlayerWorld?.y || 0) > 350) {
      const altOuterDest = activeQuestId === 'm14' && (sg?.inspected?.m14_tieuquan_scroll || sg?.inspected?.m14_wind_chart)
        ? 'crane_duocvien'
        : 'crane_thienquan';
      for (let i = 0; i < SAGA_CRANE_PADS.length; i++) {
        const pad = SAGA_CRANE_PADS[i];
        const destId = pad.id === 'crane_hub' ? altOuterDest : pad.defaultDestId;
        openList.push({
          id: `saga:${pad.id}`,
          kind: 'saga_crane',
          padId: pad.id,
          islandId: pad.islandId,
          destId,
          targetY: 460,
          name: pad.name,
          verb: pad.verb,
          x: pad.x,
          y: 460,
          z: pad.z,
          floorY: 460,
          floorTol: 10,
          r: pad.r,
        });
        nextPropTargets.push({
          id: `prop:${pad.id}`,
          x: pad.x,
          y: 460,
          z: pad.z,
          propKind: 'portal',
          propVariant: i % 3,
          spawnR: 85,
          despawnR: 105,
        });
      }
    }

    // Bồ đoàn tĩnh tọa cục bộ (không tháo ghế khi người chơi đang ngồi thiền!)
    const keepMeditateSeats = Boolean(meditateSession?.active);
    if (!keepMeditateSeats) {
      clearScope(SAGA_SPOT_OWNER);
    }
    for (let i = 0; i < SAGA_MEDITATE_SPOTS.length; i++) {
      const m = SAGA_MEDITATE_SPOTS[i];
      const my = resolveGroundY(m.x, m.z, m.y);
      const sp = {
        id: m.id,
        kind: 'saga_meditate',
        name: m.name,
        verb: m.verb,
        x: m.x,
        y: my,
        z: m.z,
        r: m.r,
      };
      if (m.floorY !== undefined) {
        sp.floorY = m.floorY;
        sp.floorTol = m.floorTol ?? 3.2;
      }
      openList.push(sp);
      if (!keepMeditateSeats) {
        const facing = m.id === 'saga:meditate_vancoc'
          ? Math.atan2(-51.8 - m.x, -154.5 - m.z)
          : Math.PI / 2;
        registerSingleSeat({
          id: m.id,
          label: 'Bồ đoàn tĩnh tọa',
          pose: 'cushion',
          scope: SAGA_SPOT_OWNER,
          x: m.x,
          y: my,
          z: m.z,
          facing,
          seatY: 0.16,
          standOffset: -0.80,
        });
      }
      nextPropTargets.push({
        id: `prop:${m.id}`,
        x: m.x,
        y: my,
        z: m.z,
        propKind: m.propKind,
        propVariant: m.propVariant,
        spawnR: 75,
        despawnR: 95,
      });
    }

    // Sa bàn Dương Trạch ngoại tuyến (M08+ ở 3D, và luôn sẵn sàng ở cả chế độ 2D)
    if (activeQuestId === 'm08' || qIdx >= 7 || !is3D) {
      for (let i = 0; i < SAGA_VILLA_SANDBOX_SPOTS.length; i++) {
        const vs = SAGA_VILLA_SANDBOX_SPOTS[i];
        openList.push({
          id: vs.id,
          kind: 'saga_villa_audit',
          questId: vs.questId,
          name: vs.name,
          verb: vs.verb,
          x: vs.x,
          y: vs.y,
          z: vs.z,
          floorY: vs.floorY,
          floorTol: vs.floorTol,
          r: vs.r,
        });
        nextPropTargets.push({
          id: `prop:${vs.id}`,
          x: vs.x,
          y: vs.y,
          z: vs.z,
          propKind: vs.propKind,
          propVariant: vs.propVariant,
          spawnR: 75,
          despawnR: 95,
        });
      }
    }

    // Hòm gạo nghĩa tình Sơn Môn (M03 / M11 & việc nghĩa hằng ngày)
    openList.push({
      id: SAGA_CHARITY_SPOT.id,
      kind: 'saga_charity',
      questId: SAGA_CHARITY_SPOT.questId,
      name: SAGA_CHARITY_SPOT.name,
      verb: SAGA_CHARITY_SPOT.verb,
      x: SAGA_CHARITY_SPOT.x,
      y: SAGA_CHARITY_SPOT.y,
      z: SAGA_CHARITY_SPOT.z,
      floorY: SAGA_CHARITY_SPOT.floorY,
      floorTol: SAGA_CHARITY_SPOT.floorTol,
      r: SAGA_CHARITY_SPOT.r,
    });
    nextPropTargets.push({
      id: `prop:${SAGA_CHARITY_SPOT.id}`,
      x: SAGA_CHARITY_SPOT.x,
      y: SAGA_CHARITY_SPOT.y,
      z: SAGA_CHARITY_SPOT.z,
      propKind: SAGA_CHARITY_SPOT.propKind,
      propVariant: SAGA_CHARITY_SPOT.propVariant,
      spawnR: 75,
      despawnR: 95,
    });

    // Hộ tống Cầm Sư Bạch Vân dọc đại lộ Đoài Cung (M06)
    if (activeQuestId === 'm06' && !sg?.flags?.['escort:m06']) {
      openList.push({
        id: SAGA_ESCORT_M06.spotId,
        kind: 'saga_escort',
        escortId: 'm06',
        questId: 'm06',
        name: SAGA_ESCORT_M06.name,
        verb: SAGA_ESCORT_M06.verb,
        x: SAGA_ESCORT_M06.start.x,
        y: 0,
        z: SAGA_ESCORT_M06.start.z,
        floorY: 0,
        floorTol: 3.2,
        r: 2.5,
      });
      nextPropTargets.push({
        id: `prop:${SAGA_ESCORT_M06.spotId}`,
        x: SAGA_ESCORT_M06.start.x,
        y: 0,
        z: SAGA_ESCORT_M06.start.z,
        propKind: SAGA_ESCORT_M06.propKind || 'lantern',
        propVariant: SAGA_ESCORT_M06.propVariant || 2,
        spawnR: 75,
        despawnR: 95,
      });
    }

    // Đạo cụ manh mối hiện trường của nhiệm vụ đang mở
    for (let i = 0; i < SAGA_CLUE_PROPS.length; i++) {
      const cp = SAGA_CLUE_PROPS[i];
      const cpIdx = questIndexOf(cp.questId);
      if (cp.questId !== activeQuestId && (cpIdx > qIdx || sg?.inspected?.[cp.clueId])) continue;
      const cy = resolveGroundY(cp.x, cp.z, cp.y);
      const sp = {
        id: cp.id,
        kind: 'saga_clue',
        clueId: cp.clueId,
        questId: cp.questId,
        name: cp.name,
        verb: cp.verb,
        x: cp.x,
        y: cy,
        z: cp.z,
        r: cp.r,
      };
      if (cp.floorY !== undefined) {
        sp.floorY = cp.floorY;
        sp.floorTol = cp.floorTol ?? 3.2;
      }
      openList.push(sp);
      nextPropTargets.push({
        id: `prop:${cp.id}`,
        x: cp.x,
        y: cy,
        z: cp.z,
        propKind: cp.propKind,
        propVariant: cp.propVariant,
        spawnR: 75,
        despawnR: 95,
      });
    }

    // Manh mối động hậu truyện khách quen T1 quanh trạm hẹn fu.targetKey
    const fu = sg?.threads?.followup;
    if (fu && !fu.done && Array.isArray(fu.clues) && fu.clues.length > 0) {
      const offsets = T1_TARGET_OFFSETS[fu.targetKey] || T1_TARGET_OFFSETS.tra;
      for (let i = 0; i < fu.clues.length; i++) {
        const cid = fu.clues[i];
        if (!cid || sg?.inspected?.[cid]) continue;
        const off = offsets[i % offsets.length];
        const fy = resolveGroundY(off.x, off.z, off.y ?? 0);
        openList.push({
          id: `clue:${cid}`,
          kind: 'saga_clue',
          clueId: cid,
          questId: 't1',
          name: `Chứng Cứ Hậu Truyện · ${fu.npcLabel || 'Khách Quen'} (${i + 1})`,
          verb: `Đối chiếu ghi nhận thực tế #${i + 1} của ${fu.npcLabel || 'khách quen'}`,
          x: off.x,
          y: fy,
          z: off.z,
          floorY: 0,
          floorTol: 3.2,
          r: 2.3,
        });
        nextPropTargets.push({
          id: `prop:clue:${cid}`,
          x: off.x,
          y: fy,
          z: off.z,
          propKind: off.propKind || 'desk',
          propVariant: off.propVariant || 0,
          spawnR: 75,
          despawnR: 95,
        });
      }
    }

    let roomSpotTotal = 0;
    for (const [roomKey, list] of Object.entries(SAGA_ROOM_EXTRA_SPOTS)) {
      setRoomExtraSpots(roomKey, SAGA_SPOT_OWNER, list);
      registeredRoomKeys.add(roomKey);
      for (let i = 0; i < list.length; i++) {
        const rs = list[i];
        openList.push({
          ...rs,
          y: 0,
          floorY: 0,
          floorTol: 4,
        });
        nextPropTargets.push({
          id: `prop:${rs.id}`,
          x: rs.x,
          y: 0,
          z: rs.z,
          propKind: rs.propKind || 'desk',
          propVariant: rs.propVariant || 0,
          spawnR: 75,
          despawnR: 95,
        });
      }
      roomSpotTotal += list.length;
    }

    setOpenSpots(SAGA_SPOT_OWNER, openList);

    activeNpcTargets = nextNpcTargets;
    activePropTargets = nextPropTargets;
    currentSpotCount = openList.length + roomSpotTotal;

    // Thu hồi ngay các nhân vật tạm không còn nằm trong tập nhiệm vụ hiện hành
    const keepIds = new Set(nextNpcTargets.map((n) => n.id));
    for (const [npcId, entry] of spawnedRigs.entries()) {
      if (!keepIds.has(npcId)) {
        releaseRig(entry.rig, scene);
        spawnedRigs.delete(npcId);
      }
    }
  }


  function getActiveEscort() {
    if (!escortState) return null;
    return {
      id: escortState.id,
      x: escortState.x,
      y: escortState.y,
      z: escortState.z,
      goalX: escortState.goalX,
      goalZ: escortState.goalZ,
      status: escortState.status,
      clip: escortState.clip,
      progress: escortState.progress,
    };
  }

  function mountCharacterRig(spec, onMounted) {
    if (!is3D || disposed || paused) return;
    const charId = VALID_CHARACTER_IDS.has(spec.look) ? spec.look : 'master';
    const charOpts = {
      id: spec.id,
      look: charId,
      height: spec.height || 1.72,
      tint: spec.tint || null,
      build: spec.build || null,
      gear: spec.gear || null,
      walkClip: spec.walkClip || 'walk',
      rate: spec.animRate || undefined,
    };
    const publicCharOpts = {
      height: charOpts.height,
      tint: charOpts.tint,
      ...(charOpts.build ? { build: charOpts.build } : {}),
      ...(charOpts.gear ? { gear: charOpts.gear } : {}),
      ...(spec.walkClip ? { walkClip: charOpts.walkClip } : {}),
      ...(charOpts.rate ? { rate: charOpts.rate } : {}),
    };
    const deliverRig = (rawRig) => {
      if (disposed || paused) {
        if (rawRig) releaseRig(rawRig, scene);
        return;
      }
      const adapted = adaptCharacterRig(rawRig || buildFallbackSkinnedRig(THREE, spec), spec);
      adapted.setBase?.('idle');
      onMounted(adapted);
    };

    const creator = injectedCreateCharacter
      || (IS_NODE_ENV ? (T, opts) => buildFallbackSkinnedRig(T, opts) : null);
    if (creator) {
      let maybeRig;
      try {
        maybeRig = creator.length >= 2 && creator !== getBrowserModules
          ? creator(THREE, charOpts)
          : creator(charId, publicCharOpts);
      } catch (_) {
        try {
          maybeRig = creator(charId, publicCharOpts);
        } catch (_2) {
          maybeRig = buildFallbackSkinnedRig(THREE, spec);
        }
      }
      if (maybeRig && typeof maybeRig.then === 'function') {
        maybeRig.then((rig) => deliverRig(rig)).catch(() => deliverRig(null));
      } else {
        deliverRig(maybeRig);
      }
      return;
    }

    getBrowserModules().then((mods) => {
      if (disposed || paused) return;
      if (!mods?.createCharacter) {
        deliverRig(null);
        return;
      }
      return mods.createCharacter(charId, publicCharOpts).then((rig) => deliverRig(rig)).catch(() => deliverRig(null));
    }).catch(() => {});
  }

  function startEscort(escortId = 'm06', startPos = null) {
    if (disposed || escortId !== 'm06') return false;
    cancelEscort();
    const rawX = Number.isFinite(startPos?.x) ? startPos.x : SAGA_ESCORT_M06.start.x;
    const rawZ = Number.isFinite(startPos?.z) ? startPos.z : SAGA_ESCORT_M06.start.z;
    const spawnNode = { x: rawX, z: rawZ, speed: 1.9 };
    settleNpc(spawnNode, {
      radius: 2.0,
      blocked: (x, z) => blockedByBuilding(x, z, 0.35),
      ground: (x, z) => resolveGroundY(x, z, null),
    });
    const sx = spawnNode.x;
    const sz = spawnNode.z;
    const sy = resolveGroundY(sx, sz, 0);
    const gx = SAGA_ESCORT_M06.goal.x;
    const gz = SAGA_ESCORT_M06.goal.z;

    escortState = {
      id: 'm06',
      x: sx,
      y: sy,
      z: sz,
      speed: 1.9,
      ry: Math.atan2(gx - sx, gz - sz),
      goalX: gx,
      goalZ: gz,
      totalDist: Math.max(0.01, Math.hypot(gx - sx, gz - sz)),
      status: 'walking',
      clip: SAGA_ESCORT_M06.walkClip,
      progress: 0,
      rig: null,
    };

    if (is3D && !paused) {
      mountCharacterRig(
        {
          id: 'escort_m06',
          look: SAGA_ESCORT_M06.look,
          height: SAGA_ESCORT_M06.height,
          walkClip: SAGA_ESCORT_M06.walkClip,
        },
        (rig) => {
          if (!escortState || escortState.id !== 'm06') {
            releaseRig(rig, scene);
            return;
          }
          const root = rig.obj || rig.group || rig;
          if (root?.position) {
            root.position.set(escortState.x, escortState.y, escortState.z);
            root.rotation.y = escortState.ry;
            scene.add(root);
          }
          rig.setMoving?.(escortState.status === 'walking', false);
          rig.trigger?.(escortState.clip);
          escortState.rig = rig;
        },
      );
    }
    return true;
  }

  function cancelEscort() {
    if (!escortState) return;
    if (escortState.rig) {
      releaseRig(escortState.rig, scene);
      escortState.rig = null;
    }
    escortState = null;
  }

  function handleStation(rawSt) {
    const st = rawSt && rawSt.kind === 'spot' && rawSt.data ? rawSt.data : rawSt;
    if (disposed || !st || typeof st.kind !== 'string' || !st.kind.startsWith('saga_')) {
      return false;
    }
    const info = resolveActiveSagaContext(null);
    const { state, yong } = info;

    if (st.kind === 'saga_npc') {
      const spec = SAGA_WORLD_NPCS.find((n) => n.id === st.npcId || n.personaId === st.personaId);
      const clip = spec?.greetClip || 'bow';
      if (spec?.reusesHermit && Number.isInteger(spec.hermitIndex)) {
        renderer?.playHermitClip?.(spec.hermitIndex, clip);
      } else {
        const entry = spawnedRigs.get(st.npcId || st.personaId);
        entry?.rig?.trigger?.(clip);
      }
      const isScripted = st.personaId === 'truclam_thiensu' || st.aiEnabled === 'kichban' || st.aiEnabled === 'khong';
      onInteractSpot?.({
        type: 'npc',
        spot: st,
        npcId: st.npcId || st.personaId,
        personaId: st.personaId,
        aiEnabled: st.personaId === 'truclam_thiensu' ? 'kichban' : (st.aiEnabled || 'khong'),
        allowLlm: !isScripted && st.aiEnabled === 'co',
        scriptedOnly: Boolean(st.personaId === 'truclam_thiensu' || st.scriptedOnly),
        questId: st.questId || info.activeQuestId,
      });
      return true;
    }

    if (st.kind === 'saga_crane') {
      const destPad = CRANE_BY_ID.get(st.destId || st.defaultDestId) || SAGA_CRANE_PADS[0];
      const dest = {
        x: destPad.x,
        y: 460,
        targetY: 460,
        z: destPad.z,
        label: destPad.name,
        padId: destPad.id,
        islandId: destPad.islandId,
      };
      if (state && typeof state === 'object') {
        setSagaFlag(state, `crane:${destPad.islandId}`, true, info.today);
      }
      if (typeof onShuttleTravel === 'function') {
        onShuttleTravel(dest);
      } else {
        renderer?.placeAt?.(dest.x, dest.z, { targetY: 460 });
      }
      onInteractSpot?.({ type: 'crane', spot: st, dest });
      return true;
    }

    if (st.kind === 'saga_meditate') {
      meditateSession = {
        active: true,
        spotId: st.id,
        x: st.x,
        y: st.y ?? 0,
        z: st.z,
        sessionSecs: 0,
        fracSecs: 0,
      };
      onInteractSpot?.({ type: 'meditate', spot: st, active: true });
      return true;
    }

    if (st.kind === 'saga_villa_audit') {
      const evalResult = evaluateVillaSandbox('chuan_minh_duong', yong);
      onInteractSpot?.({
        type: 'villa_audit',
        spot: st,
        questId: st.questId || 'm08',
        presets: Object.values(SAGA_VILLA_SANDBOX_PRESETS),
        presetMap: SAGA_VILLA_SANDBOX_PRESETS,
        minScore: SAGA_VILLA_MIN_SCORE,
        defaultEvaluation: evalResult,
        evaluate: (presetOrItems) => evaluateVillaSandbox(presetOrItems, yong),
      });
      return true;
    }

    if (st.kind === 'saga_charity') {
      onInteractSpot?.({
        type: 'charity',
        spot: st,
        questId: st.questId || 'm03',
        costDong: 15,
        meritDelta: 0.5,
      });
      return true;
    }

    if (st.kind === 'saga_escort') {
      startEscort(st.escortId || 'm06');
      onInteractSpot?.({
        type: 'escort',
        spot: st,
        escortId: 'm06',
        activeEscort: getActiveEscort(),
      });
      return true;
    }

    if (st.kind === 'saga_clue') {
      if (state && typeof state === 'object' && st.clueId) {
        markSagaInspected(state, st.clueId, Date.now(), info.today);
      }
      onInteractSpot?.({
        type: 'clue',
        spot: st,
        clueId: st.clueId,
        questId: st.questId || info.activeQuestId,
      });
      return true;
    }

    return false;
  }

  function extrasForMaster(masterId, ctxArg, api) {
    if (disposed || !masterId) return [];
    const info = resolveActiveSagaContext(ctxArg);
    const { state, activeQuestId, divinationEnabled } = info;
    const out = [];

    if (masterId === 'duocvuong') {
      out.push({
        label: 'Vấn đạo dưỡng sinh ngũ tạng cùng Đan Đỉnh Đạo Sĩ',
        onClick: () => {
          if (state && typeof state === 'object') {
            markSagaInspected(state, 'm10_dan_dinh', Date.now(), info.today);
            if (activeQuestId === 'm12') markSagaInspected(state, 'm12_laoquan', Date.now(), info.today);
          }
          onInteractSpot?.({
            type: 'master_extra',
            masterId: 'duocvuong',
            personaId: 'dan_dinh',
            questId: activeQuestId === 'm12' ? 'm12' : 'm10',
            api,
          });
        },
      });
    } else if (masterId === 'vanxuong') {
      out.push({
        label: 'Đọc khảo luận lập chí qua từng chặng đời',
        onClick: () => {
          if (state && typeof state === 'object') {
            markSagaInspected(state, 'm12_vanxuong', Date.now(), info.today);
          }
          onInteractSpot?.({
            type: 'master_extra',
            masterId: 'vanxuong',
            personaId: 'te_tuu',
            questId: 'm12',
            api,
          });
        },
      });
    } else if (masterId === 'tubinh') {
      out.push({
        label: divinationEnabled
          ? 'Đối chiếu Bản Khắc Tứ Trụ nhập môn'
          : 'Đối chiếu Bản Khắc Tiết Khí nhập môn',
        onClick: () => {
          if (state && typeof state === 'object') {
            markSagaInspected(state, 'm01_chart', Date.now(), info.today);
          }
          onInteractSpot?.({
            type: 'master_extra',
            masterId: 'tubinh',
            questId: 'm01',
            api,
          });
        },
      });
    } else if (masterId === 'tamthanh' && activeQuestId === 'm15') {
      out.push({
        label: 'Tổng kết hành trình và khắc Minh Văn Tâm Ấn',
        onClick: () => {
          if (state && typeof state === 'object') {
            setSagaFlag(state, 'at2d:m15_summit', true, info.today);
          }
          onInteractSpot?.({
            type: 'master_extra',
            masterId: 'tamthanh',
            personaId: 'van_coc',
            questId: 'm15',
            api,
          });
        },
      });
    }

    return out;
  }

  function worldHintForNpc(npc, ctxArg) {
    if (disposed || crisisActive()) return null;
    const info = resolveActiveSagaContext(ctxArg);
    const { activeQuestId, divinationEnabled, yong } = info;
    const elemLabel = formatElementVi(yong?.primary || npc?.wx || 'Thổ');

    const HINTS_BY_QUEST = {
      m01: `Sân Sơn Môn có thẻ tiết khí hành ${elemLabel}, ghé đọc rồi lên Am Vân Cốc thưởng trà.`,
      m02: 'Ngoài Cổng Nam có người rao chuyện lạ, cứ lấy việc làm thực tế ra đối chiếu.',
      m03: 'Hậu sơn rừng tùng yên tĩnh lắm, hai vị cao niên đang đàm đạo bên bàn đá.',
      m04: `Mùa này khí ${elemLabel} đang thuận, ghé bảng thời tiết đầu phố xem nhịp làm ăn.`,
      m05: 'Mộng gỗ bền nhờ tay thợ giữ chữ tín, sổ giao nhận ở bến ghi rõ từng chuyến.',
      m06: 'Đêm nay Sân Ca Đài Đoài Trạch lên đèn, Cầm Sư đang chờ người đi cùng từ trà lâu.',
      m07: 'Nước sông Huyền Hà lên theo mùa, nhớ nhìn cột mốc dưới chân cầu trước khi chèo.',
      m08: 'Nhà thoáng nhờ nắng sớm và gió lành, đừng nghe lời hù dọa vô căn cứ ở khu Tây.',
      m09: 'Gửi dành dụm từng đồng ở Tiền Trang, mùa mưa đến có mái nhà ấm là quý nhất.',
      m10: 'Cơ thể khỏe nhờ ăn ngủ điều độ, ghé Hải Thị xem thảo mộc dưỡng sinh theo mùa.',
      m11: 'Sân Càn Cung đang xét ba lá đơn dân sinh, cứ lấy chứng cứ công tâm mà phân định.',
      m12: divinationEnabled
        ? 'Hiên Tây Trà Thất có bồ đoàn tĩnh tọa, ngồi yên đếm hơi thở là lòng sáng ra.'
        : 'Văn Xương Các và hiên Tây Trà Thất rất hợp để tĩnh tâm ôn lại chặng đường đã qua.',
      m13: 'Từ Vân Thang bước lên tầng mây, gió bốn phương hội về đài ngắm sao Thiên Bàn.',
      m14: 'Đài Hạc Vân đưa khách qua lại các đảo mây xa mà không cần tự bay một mình.',
      m15: 'Đi hết chín tầng mây rồi cũng nhớ quay về Am Vân Cốc uống chén trà nóng.',
    };

    const raw = HINTS_BY_QUEST[activeQuestId] || HINTS_BY_QUEST.m01;
    return sanitizeBarkLine(raw, divinationEnabled) || null;
  }


  function disposePropEntry(entry) {
    if (!entry) return;
    if (entry.shadowGeo) {
      try { entry.shadowGeo.dispose?.(); } catch (_) { /* ignore */ }
    }
    if (entry.shadowMat) {
      try { entry.shadowMat.dispose?.(); } catch (_) { /* ignore */ }
    }
    if (entry.group) {
      try { entry.group.removeFromParent?.(); } catch (_) { /* ignore */ }
      if (scene && typeof scene.remove === 'function') {
        try { scene.remove(entry.group); } catch (_) { /* ignore */ }
      }
    }
  }

  function clearAllProps() {
    for (const entry of spawnedProps.values()) {
      disposePropEntry(entry);
    }
    spawnedProps.clear();
    pendingPropIds.clear();
  }

  function clearAllRigs() {
    for (const entry of spawnedRigs.values()) {
      releaseRig(entry.rig, scene);
    }
    spawnedRigs.clear();
    pendingRigIds.clear();
  }

  function ensureBarkElement(npcId, name) {
    if (!layer || typeof layer.appendChild !== 'function') return null;
    let entry = domNodes.get(npcId);
    if (entry) return entry;
    const doc = layer.ownerDocument || globalThis.document;
    if (!doc || typeof doc.createElement !== 'function') return null;
    const rootEl = doc.createElement('div');
    rootEl.className = 'hq-saga-npc-tag';
    rootEl.dataset.npcId = npcId;
    if (rootEl.style) rootEl.style.display = 'none';
    const labelEl = doc.createElement('span');
    labelEl.className = 'hq-saga-npc-name';
    labelEl.textContent = name;
    const bubbleEl = doc.createElement('div');
    bubbleEl.className = 'hq-saga-bark';
    bubbleEl.hidden = true;
    rootEl.appendChild(labelEl);
    rootEl.appendChild(bubbleEl);
    layer.appendChild(rootEl);
    entry = { rootEl, labelEl, bubbleEl, hideAt: 0 };
    domNodes.set(npcId, entry);
    return entry;
  }

  function maybeEmitNpcBark(spec, timeSec, divinationEnabled) {
    if (crisisActive()) {
      hideAllBarks();
      return null;
    }
    const nextAllowed = barkCooldowns.get(spec.id) || 0;
    if (timeSec < nextAllowed) return null;

    let chosen = '';
    if (spec.id !== 'truclam_thiensu' && spec.aiEnabled !== 'khong') {
      try {
        const fromPool = pickBark(spec.personaId, Math.floor(timeSec));
        chosen = sanitizeBarkLine(fromPool, divinationEnabled);
      } catch (_) {
        chosen = '';
      }
    }
    if (!chosen && Array.isArray(spec.safeBarks) && spec.safeBarks.length > 0) {
      const idx = Math.abs(Math.floor(timeSec * 0.5)) % spec.safeBarks.length;
      chosen = sanitizeBarkLine(spec.safeBarks[idx], divinationEnabled);
    }
    if (!chosen) return null;

    barkCooldowns.set(spec.id, timeSec + 14);
    const domEntry = ensureBarkElement(spec.id, spec.name);
    if (domEntry?.bubbleEl) {
      domEntry.bubbleEl.textContent = chosen;
      domEntry.bubbleEl.hidden = false;
      domEntry.hideAt = timeSec + 5.5;
    }
    return chosen;
  }

  const tagProjVec = THREE?.Vector3 ? new THREE.Vector3() : null;

  function projectNpcTag(domEntry, x, y, z, distXZ) {
    if (!domEntry?.rootEl?.style) return;
    const cam = renderer?.camera;
    const rw = layer?.clientWidth || renderer?.webgl?.domElement?.clientWidth || 0;
    const rh = layer?.clientHeight || renderer?.webgl?.domElement?.clientHeight || 0;
    if (!cam || !tagProjVec || rw <= 0 || rh <= 0 || distXZ > 32) {
      domEntry.rootEl.style.display = 'none';
      return;
    }
    tagProjVec.set(x, y, z).project(cam);
    const vis = tagProjVec.z < 1 && Math.abs(tagProjVec.x) < 1.12 && Math.abs(tagProjVec.y) < 1.12;
    if (!vis) {
      domEntry.rootEl.style.display = 'none';
      return;
    }
    const px = (tagProjVec.x * 0.5 + 0.5) * rw;
    const py = (-tagProjVec.y * 0.5 + 0.5) * rh;
    domEntry.rootEl.style.display = 'flex';
    domEntry.rootEl.style.transform = `translate(-50%, -100%) translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
  }

  function updateNpcRigs(dt, timeSec, pw, divinationEnabled) {
    if (!is3D || paused || disposed) return;

    for (let i = 0; i < activeNpcTargets.length; i++) {
      const spec = activeNpcTargets[i];
      const wy = Number.isFinite(spec.resolvedY) ? spec.resolvedY : resolveGroundY(spec.x, spec.z, spec.y);
      const distXZ = Math.hypot(pw.x - spec.x, pw.z - spec.z);

      // Mao Sơn Đạo Nhân trên Thiên Bàn: giải phóng ngay khi người chơi hạ giới y < 350
      const wrongLayer = (spec.layer === 'sky' && pw.y < 350)
        || (spec.layer === 'heaven' && pw.x < 4000);

      if (spec.reusesHermit) {
        // render3d.js đã gắn và chiếu .hq-label + .hq-bubble cho hermits (Vân Cốc, Khổng Tiên Sinh)
        continue;
      }

      const spawnR = Math.max(80, Number(spec.spawnR) || 80);
      const despawnR = Math.max(100, Number(spec.despawnR) || 100);
      const existing = spawnedRigs.get(spec.id);

      if (existing) {
        if (wrongLayer || distXZ > despawnR) {
          releaseRig(existing.rig, scene);
          spawnedRigs.delete(spec.id);
          const domEntry = domNodes.get(spec.id);
          if (domEntry?.bubbleEl) domEntry.bubbleEl.hidden = true;
          if (domEntry?.rootEl?.style) domEntry.rootEl.style.display = 'none';
          continue;
        }
        existing.y = wy;
        const root = existing.rig?.obj || existing.rig?.group || existing.rig;
        if (root?.position) {
          root.position.set(spec.x, wy, spec.z);
          if (distXZ < 12) {
            root.rotation.y = Math.atan2(pw.x - spec.x, pw.z - spec.z);
          }
        }
        if (spec.idleGesture && timeSec >= (existing.nextGestureAt || 0)) {
          const gClip = existing.altToggle && spec.altGesture ? spec.altGesture : spec.idleGesture;
          existing.altToggle = !existing.altToggle;
          existing.rig?.trigger?.(gClip);
          existing.nextGestureAt = timeSec + 8.5;
        }
        existing.rig?.update?.(dt, timeSec);
        if (distXZ <= 9.5) {
          maybeEmitNpcBark(spec, timeSec, divinationEnabled);
        }
        if (distXZ <= 32) {
          const domEntry = ensureBarkElement(spec.id, spec.name);
          projectNpcTag(domEntry, spec.x, wy + (Number(spec.height) || 1.72) + 0.55, spec.z, distXZ);
        } else {
          const domEntry = domNodes.get(spec.id);
          if (domEntry?.rootEl?.style) domEntry.rootEl.style.display = 'none';
        }
      } else if (!wrongLayer && distXZ < spawnR && !pendingRigIds.has(spec.id)) {
        pendingRigIds.add(spec.id);
        mountCharacterRig(spec, (rig) => {
          pendingRigIds.delete(spec.id);
          const curDist = Math.hypot(lastPlayerWorld.x - spec.x, lastPlayerWorld.z - spec.z);
          const curWrongLayer = (spec.layer === 'sky' && lastPlayerWorld.y < 350)
            || (spec.layer === 'heaven' && lastPlayerWorld.x < 4000);
          if (disposed || paused || curWrongLayer || curDist > despawnR) {
            releaseRig(rig, scene);
            return;
          }
          const root = rig.obj || rig.group || rig;
          if (root?.position) {
            root.position.set(spec.x, wy, spec.z);
            root.rotation.y = spec.ry || 0;
            scene.add(root);
          }
          if (spec.idleGesture) rig.trigger?.(spec.idleGesture);
          spawnedRigs.set(spec.id, {
            id: spec.id,
            personaId: spec.personaId,
            x: spec.x,
            y: wy,
            z: spec.z,
            rig,
            nextGestureAt: timeSec + 6,
            altToggle: false,
          });
        });
      }
    }
  }

  function updateProps(pw) {
    if (!is3D || paused || disposed) return;
    const loadFn = injectedLoadModel
      ? (name) => Promise.resolve(injectedLoadModel(name))
      : (!IS_NODE_ENV
          ? (name) => getBrowserModules().then((m) => (m?.loadModel ? m.loadModel(name) : null))
          : null);
    if (!loadFn) return;

    const activeIds = new Set();
    for (let i = 0; i < activePropTargets.length; i++) {
      const pt = activePropTargets[i];
      activeIds.add(pt.id);
      const dist = Math.hypot(pw.x - pt.x, pw.z - pt.z);
      const sameAlt = Math.abs((pw.y || 0) - (pt.y || 0)) < 120;
      const existing = spawnedProps.get(pt.id);

      if (existing) {
        if (!sameAlt || dist > (pt.despawnR || 95)) {
          disposePropEntry(existing);
          spawnedProps.delete(pt.id);
        }
      } else if (sameAlt && dist < (pt.spawnR || 75) && !pendingPropIds.has(pt.id)) {
        const meta = PROP_NODE_NAMES[pt.propKind] || PROP_NODE_NAMES.desk;
        pendingPropIds.add(pt.id);
        loadFn(meta.glb).then((gltf) => {
          pendingPropIds.delete(pt.id);
          if (disposed || paused || !gltf) return;
          const curDist = Math.hypot(lastPlayerWorld.x - pt.x, lastPlayerWorld.z - pt.z);
          if (curDist > (pt.despawnR || 95)) return;
          const root = gltf.scene || gltf;
          const meshClone = pickVariantClone(THREE, root, meta.prefix, pt.propVariant || 0, meta.maxSpan || null);
          if (!meshClone) return;
          const group = new THREE.Group();
          group.position.set(pt.x, pt.y || 0, pt.z);
          const shadowGeo = buildQuadBufferGeometry(THREE, 0.75, 0.015);
          const shadowMat = new THREE.MeshBasicMaterial({
            map: sharedShadowTex,
            transparent: true,
            opacity: 0.34,
            depthWrite: false,
          });
          group.add(new THREE.Mesh(shadowGeo, shadowMat));
          group.add(meshClone);
          scene.add(group);
          spawnedProps.set(pt.id, { group, shadowGeo, shadowMat });
        }).catch(() => {
          pendingPropIds.delete(pt.id);
        });
      }
    }

    for (const [id, entry] of spawnedProps.entries()) {
      if (!activeIds.has(id)) {
        disposePropEntry(entry);
        spawnedProps.delete(id);
      }
    }
  }

  function update(dt = 0.016, timeSec = 0, playerWorld = { x: 3, y: 0, z: 43 }, resolvedWp = null) {
    if (disposed || paused) return;
    const safeDt = Math.max(0, Math.min(0.25, Number(dt) || 0));
    const pw = {
      x: Number(playerWorld?.x) || 0,
      y: Number(playerWorld?.y) || 0,
      z: Number(playerWorld?.z) || 0,
    };
    lastPlayerWorld = pw;

    if (currentSpotCount === 0 && activeNpcTargets.length === 0) {
      syncSpots(null);
    }

    const info = resolveActiveSagaContext(null);

    if (crisisActive()) {
      hideAllBarks();
    } else {
      for (const entry of domNodes.values()) {
        if (entry?.bubbleEl && !entry.bubbleEl.hidden && entry.hideAt > 0 && timeSec >= entry.hideAt) {
          entry.bubbleEl.hidden = true;
        }
      }
    }

    // Cập nhật bồ đoàn tĩnh tọa cục bộ (cộng dồn phần lẻ trong RAM, chỉ ghi giây nguyên <= 1Hz)
    if (meditateSession?.active) {
      const dMed = Math.hypot(pw.x - meditateSession.x, pw.z - meditateSession.z);
      if (dMed > 3.8) {
        const finalSessionSecs = Math.floor(meditateSession.sessionSecs || 0);
        meditateSession.active = false;
        meditateSession.fracSecs = 0;
        onInteractSpot?.({ type: 'meditate', active: false, sessionSecs: finalSessionSecs });
      } else if (safeDt > 0) {
        meditateSession.sessionSecs += safeDt;
        meditateSession.fracSecs = (meditateSession.fracSecs || 0) + safeDt;
        if (meditateSession.fracSecs >= 1) {
          const wholeSecs = Math.floor(meditateSession.fracSecs);
          meditateSession.fracSecs -= wholeSecs;
          const totalSessionSecs = Math.floor(meditateSession.sessionSecs);
          if (info.state && typeof info.state === 'object') {
            addMeditateSeconds(info.state, wholeSecs, totalSessionSecs, info.today);
          }
          onMeditateTick?.(wholeSecs, totalSessionSecs);
        }
      }
    }

    // Cập nhật hộ tống M06 dọc đại lộ Đoài Cung
    if (escortState && escortState.status === 'walking') {
      const distPlayer = Math.hypot(pw.x - escortState.x, pw.z - escortState.z);
      if (distPlayer <= 16 && safeDt > 0) {
        const toGoalX = escortState.goalX - escortState.x;
        const toGoalZ = escortState.goalZ - escortState.z;
        const rem = Math.hypot(toGoalX, toGoalZ);
        if (rem <= 0.75) {
          escortState.x = escortState.goalX;
          escortState.z = escortState.goalZ;
          escortState.y = resolveGroundY(escortState.x, escortState.z, 0);
          escortState.status = 'arrived';
          escortState.clip = SAGA_ESCORT_M06.arriveClip;
          escortState.progress = 1;
          if (escortState.rig) {
            escortState.rig.setMoving?.(false, false);
            escortState.rig.trigger?.(SAGA_ESCORT_M06.arriveClip);
          }
          if (info.state && typeof info.state === 'object') {
            setSagaFlag(info.state, 'escort:m06', true, info.today);
            markSagaInspected(info.state, 'm06_escort_done', Date.now(), info.today);
          }
          onInteractSpot?.({
            type: 'escort_arrived',
            escortId: 'm06',
            x: escortState.x,
            y: escortState.y,
            z: escortState.z,
            clip: SAGA_ESCORT_M06.arriveClip,
          });
        } else {
          const prevX = escortState.x;
          const prevZ = escortState.z;
          const navRes = advanceNpc(
            escortState,
            { x: escortState.goalX, z: escortState.goalZ },
            safeDt,
            timeSec,
            {
              blocked: (x, z) => blockedByBuilding(x, z, 0.35),
              ground: (x, z) => resolveGroundY(x, z, null),
            },
          );
          escortState.y = resolveGroundY(escortState.x, escortState.z, 0);
          if (Math.hypot(escortState.x - prevX, escortState.z - prevZ) > 1e-4) {
            escortState.ry = Math.atan2(escortState.x - prevX, escortState.z - prevZ);
          }
          const newRem = Math.hypot(escortState.goalX - escortState.x, escortState.goalZ - escortState.z);
          escortState.progress = Math.max(0, Math.min(1, 1 - newRem / escortState.totalDist));
          if (navRes.arrived || newRem <= 0.75) {
            escortState.x = escortState.goalX;
            escortState.z = escortState.goalZ;
            escortState.status = 'arrived';
            escortState.clip = SAGA_ESCORT_M06.arriveClip;
            escortState.progress = 1;
            if (escortState.rig) {
              escortState.rig.setMoving?.(false, false);
              escortState.rig.trigger?.(SAGA_ESCORT_M06.arriveClip);
            }
            if (info.state && typeof info.state === 'object') {
              setSagaFlag(info.state, 'escort:m06', true, info.today);
              markSagaInspected(info.state, 'm06_escort_done', Date.now(), info.today);
            }
            onInteractSpot?.({
              type: 'escort_arrived',
              escortId: 'm06',
              x: escortState.x,
              y: escortState.y,
              z: escortState.z,
              clip: SAGA_ESCORT_M06.arriveClip,
            });
          } else if (escortState.rig) {
            escortState.rig.setMoving?.(true, false);
          }
        }
      }
      if (escortState?.rig) {
        const root = escortState.rig.obj || escortState.rig.group || escortState.rig;
        if (root?.position) {
          root.position.set(escortState.x, escortState.y, escortState.z);
          root.rotation.y = escortState.ry;
        }
        escortState.rig.update?.(safeDt, timeSec);
      }
    }

    // Cập nhật cột mốc dẫn đường 3D chuẩn vật liệu
    if (is3D && beaconGroup) {
      const careerWorking = Boolean(
        typeof document !== 'undefined' && document.querySelector?.('.hq-root.hq-career-working'),
      );
      if (!resolvedWp || careerWorking || !Number.isFinite(resolvedWp.x) || !Number.isFinite(resolvedWp.z)) {
        beaconGroup.visible = false;
      } else {
        const distWp = Math.hypot(pw.x - resolvedWp.x, pw.z - resolvedWp.z);
        const fade = distWp < 5 ? Math.max(0, (distWp - 1.2) / 3.8) : 1;
        beaconGroup.visible = fade > 0.02;
        if (beaconGroup.visible) {
          let bx = resolvedWp.x;
          let bz = resolvedWp.z;
          const isHighOrRoom = resolvedWp.y >= 10 || resolvedWp.x > 4000;
          if (!isHighOrRoom && blockedByBuilding(bx, bz, 0.55)) {
            const node = { x: bx, z: bz };
            settleNpc(node, {
              radius: 4.5,
              blocked: (x, z) => blockedByBuilding(x, z, 0.55),
              ground: (x, z) => resolveGroundY(x, z, null),
            });
            bx = node.x;
            bz = node.z;
          }
          const by = isHighOrRoom
            ? (Number(resolvedWp.y) || 0)
            : resolveGroundY(bx, bz, null);
          beaconGroup.position.set(bx, by, bz);
          if (silkMatRef) silkMatRef.opacity = 0.85 * fade;
          if (shadowMatRef) shadowMatRef.opacity = 0.42 * fade;
          if (silkMesh && !isMotionReduced()) {
            silkMesh.rotation.y = timeSec * 0.65;
          }
        }
      }
    }

    updateNpcRigs(safeDt, timeSec, pw, info.divinationEnabled);
    updateProps(pw);
  }

  function countActiveSkeletons() {
    let total = 0;
    for (const entry of spawnedRigs.values()) {
      total += countRigSkeletons(entry.rig);
    }
    if (escortState?.rig) {
      total += countRigSkeletons(escortState.rig);
    }
    return total;
  }

  function pause() {
    if (disposed) return;
    paused = true;
    meditateSession = null;
    clearAllTimers();
    hideAllBarks();
    clearAllRigs();
    clearAllProps();
    clearScope(SAGA_SPOT_OWNER);
    if (escortState?.rig) {
      releaseRig(escortState.rig, scene);
      escortState.rig = null;
    }
    if (beaconGroup) {
      beaconGroup.visible = false;
    }
    renderer?.trimCache?.();
  }

  function resume(ctxArg) {
    if (disposed) return;
    paused = false;
    syncSpots(ctxArg || null);
  }

  function stats() {
    return {
      spots: currentSpotCount,
      spawnedNpcs: spawnedRigs.size + (escortState?.rig ? 1 : 0),
      skeletons: countActiveSkeletons(),
      beaconGeos: ownedBeaconGeos.size,
      beaconMats: ownedBeaconMats.size,
      timers: activeTimers.size,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    paused = true;
    meditateSession = null;

    clearAllTimers();
    cancelEscort();
    clearAllRigs();
    clearAllProps();
    removeAllDomNodes();
    barkCooldowns.clear();

    clearOpenSpots(SAGA_SPOT_OWNER);
    clearScope(SAGA_SPOT_OWNER);
    for (const roomKey of registeredRoomKeys) {
      clearRoomExtraSpots(roomKey, SAGA_SPOT_OWNER);
    }
    registeredRoomKeys.clear();
    activeNpcTargets = [];
    activePropTargets = [];
    currentSpotCount = 0;

    try {
      if (typeof unregisterExtraActorsFn === 'function') unregisterExtraActorsFn();
      renderer?.unregisterExtraActors?.(SAGA_SPOT_OWNER);
    } catch (_) { /* ignore */ }

    if (beaconGroup) {
      try { beaconGroup.removeFromParent?.(); } catch (_) { /* ignore */ }
      if (scene && typeof scene.remove === 'function') {
        try { scene.remove(beaconGroup); } catch (_) { /* ignore */ }
      }
      beaconGroup = null;
    }
    shadowMesh = null;
    silkMesh = null;
    shadowMatRef = null;
    silkMatRef = null;

    for (const geo of ownedBeaconGeos) {
      try { geo.dispose?.(); } catch (_) { /* ignore */ }
    }
    ownedBeaconGeos.clear();

    for (const mat of ownedBeaconMats) {
      try { mat.dispose?.(); } catch (_) { /* ignore */ }
    }
    ownedBeaconMats.clear();

    for (const tex of ownedTextures) {
      try { tex.dispose?.(); } catch (_) { /* ignore */ }
    }
    ownedTextures.clear();
  }

  function stopMeditate() {
    if (!meditateSession?.active) return false;
    const finalSessionSecs = Math.floor(meditateSession.sessionSecs || 0);
    meditateSession.active = false;
    meditateSession.fracSecs = 0;
    onInteractSpot?.({ type: 'meditate', active: false, sessionSecs: finalSessionSecs });
    return true;
  }

  return {
    syncSpots,
    update,
    handleStation,
    extrasForMaster,
    worldHintForNpc,
    actorPositions,
    startEscort,
    cancelEscort,
    stopMeditate,
    get activeEscort() {
      return getActiveEscort();
    },
    get beaconGroup() {
      return beaconGroup;
    },
    pause,
    resume,
    stats,
    dispose,
  };
}
