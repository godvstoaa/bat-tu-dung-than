// ============================================================================
//  HỆ THỐNG DANH HIỆU ĐA NHIỆM VỤ — Danh mục 8 nhóm & 54 danh hiệu chuẩn hóa.
//  Chỉ phụ thuộc mô-đun lá ./titles-state.js (0 heavy imports); dùng chung an toàn
//  cho trình duyệt, bộ kiểm thử Node và Cloudflare Worker (protocol.js).
// ============================================================================

import { DEFAULT_TITLE_ID, isSafeTitleKey } from './titles-state.js';

export const TITLES_DATA_VERSION = 1;
export const TITLE_NAME_MAX_LEN = 24;

export const EIGHT_HALL_IDS = Object.freeze([
  'trach',
  'duongtrach',
  'dieuhau',
  'thuvien',
  'hophon',
  'tuvi',
  'tuongphap',
  'cachcuc',
]);

export const ALL_CAREER_QUEST_IDS = Object.freeze([
  'q01', 'q02', 'q03', 'q04', 'q05', 'q06', 'q07',
  'q08', 'q09', 'q10', 'q11', 'q12', 'q13',
]);

export const SCARE_WORDS_RE = /đại\s*hung|đại\s*hạn|tuyệt\s*mệnh|tai\s*họa|tai\s*hoạ|\bchết\b/iu;
export const HANZI_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/u;
export const IOS_BANNED_RE = /xin\s*xăm|bói|giải\s*hạn|đổi\s*vận|thầy\s*bói|xem\s*bói|đoán\s*mệnh|cải\s*mệnh|cúng\s*sao|phúc\s*khí|sổ\s*mệnh|âm\s*đức|sơn\s*môn|huyền\s*môn|cơ\s*duyên|vượng\s*khí/iu;
export const BANNED_VI_WORDS_RE = /(?<!\p{L})(Online|Offline|Email|WASD|Esc|Click|Panel|Engine|Checkpoint|WebGL|GPU|NPC|VIP|Travertine|Bonsai|Art Deco|Gothic|Mughal|Tudor|Minaret|Chhatri)(?!\p{L})/iu;

const BAD_TITLE_WORDS = [
  'địt', 'dit me', 'đụ', 'lồn', 'cặc', 'buồi', 'đéo',
  'fuck', 'shit', 'bitch', 'dm ', 'đm ', 'vcl', 'clm', 'cc ',
];

function deepFreeze(obj) {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
      const v = obj[keys[i]];
      if (v && typeof v === 'object' && typeof v !== 'function') {
        deepFreeze(v);
      }
    }
  }
  return obj;
}

/**
 * Chuẩn hóa chuỗi danh hiệu khớp bộ lọc protocol.js › cleanTitle:
 * NFC, bỏ ký tự điều khiển / zero-width / HTML, gộp khoảng trắng, <= 24 ký tự.
 */
export function cleanTitleText(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return '';
  let s = String(raw)
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '');
  s = s.replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, TITLE_NAME_MAX_LEN);
  if (!s) return '';
  const low = ` ${s.toLowerCase()} `;
  for (let i = 0; i < BAD_TITLE_WORDS.length; i++) {
    if (low.includes(BAD_TITLE_WORDS[i])) return '';
  }
  return s;
}

// Đồng bộ 1:1 bảng màu phẩm chất của cosmetics.js › RARITY (chuẩn ART_BIBLE.md §5)
export const TITLE_RARITY = Object.freeze([
  null,
  Object.freeze({ tier: 1, key: 'pham', name: 'Phàm', color: '#b9b2a4' }),
  Object.freeze({ tier: 2, key: 'linh', name: 'Linh', color: '#6fd48a' }),
  Object.freeze({ tier: 3, key: 'huyen', name: 'Huyền', color: '#5aa8ff' }),
  Object.freeze({ tier: 4, key: 'tien', name: 'Tiên', color: '#c58bff' }),
  Object.freeze({ tier: 5, key: 'than', name: 'Thần', color: '#ffc44a' }),
]);

export const TITLE_CATEGORIES = deepFreeze([
  {
    id: 'dao_hanh',
    order: 1,
    icon: '✦',
    name: 'Đạo Hạnh',
    nameIos: 'Bậc Tu Học',
    desc: 'Cấp bậc tích lũy Phúc Khí qua năm tháng gắn bó tại quán.',
    descIos: 'Cấp bậc tích lũy Điểm Tu Học qua năm tháng gắn bó tại quán.',
  },
  {
    id: 'hanh_trinh',
    order: 2,
    icon: '📜',
    name: 'Hành Trình',
    nameIos: 'Hành Trình',
    desc: 'Năm hồi Vân Cốc Kỳ Ngộ, Tâm Ấn và các mạch chuyện đồng hành.',
    descIos: 'Năm hồi Vân Cốc Kỳ Ngộ, Tâm Ấn và các mạch chuyện đồng hành.',
  },
  {
    id: 'chan_nghe',
    order: 3,
    icon: '⚒',
    name: 'Chân Nghề',
    nameIos: 'Chân Nghề',
    desc: 'Mười ba đơn rèn tay nghề thực chứng tại các xưởng trong thành.',
    descIos: 'Mười ba đơn rèn tay nghề thực chứng tại các xưởng trong thành.',
  },
  {
    id: 'tan_thu',
    order: 4,
    icon: '🔥',
    name: 'Chuyên Cần',
    nameIos: 'Chuyên Cần',
    desc: 'Nhập môn tám bước, việc hằng ngày và chuỗi ngày bền bỉ.',
    descIos: 'Nhập môn tám bước, việc hằng ngày và chuỗi ngày bền bỉ.',
  },
  {
    id: 'giai_an',
    order: 5,
    icon: '⚖',
    name: 'Giải Án',
    nameIos: 'Luận Án',
    desc: 'Hồ sơ khách sân quán, tám sảnh chuyên sâu và các bộ Án Cổ.',
    descIos: 'Hồ sơ khách sân quán, tám sảnh cổ học và các bộ Án Cổ.',
  },
  {
    id: 'co_duyen_viec_lam',
    order: 6,
    icon: '🧭',
    name: 'Cơ Duyên & Nghề',
    nameIos: 'Thời Tiết & Nghề',
    desc: 'Việc hợp hành theo canh giờ, đôi tay tự lập và ca làm Công Hội.',
    descIos: 'Việc hợp tiết theo canh giờ, đôi tay tự lập và ca làm Công Hội.',
  },
  {
    id: 'thien_hanh_an_cu',
    order: 7,
    icon: '🏡',
    name: 'Thiện Hành & An Cư',
    nameIos: 'Thiện Hành & An Cư',
    desc: 'Thiện đức dưỡng tâm, bài trí nhà riêng, Biệt Phủ và Tiên Phủ.',
    descIos: 'Thiện đức dưỡng tâm, bài trí nhà riêng, Biệt Phủ và Tiên Phủ.',
  },
  {
    id: 'tu_luyen',
    order: 8,
    icon: '🪷',
    name: 'Tu Luyện',
    nameIos: 'Tu Luyện',
    desc: 'Đột phá cảnh giới, rèn pháp môn, luân hồi và phi thăng.',
    descIos: 'Đột phá cảnh giới, rèn pháp môn, luân hồi và phi thăng.',
  },
]);

export const CATEGORY_BY_ID = Object.freeze(
  Object.fromEntries(TITLE_CATEGORIES.map((c) => [c.id, c])),
);

const SAVED_UNLOCK_KIND_SET = new Set([
  'career_count',
  'career_quests',
  'daily_tasks_once',
  'streak',
  'courtyard_cases',
  'fate_once',
  'fate_streak_7',
  'estate_range',
  'home_fengshui',
  'amduc',
]);

const RAW_TITLES = [
  // ── Nhóm 1: dao_hanh (7 danh hiệu — giữ nguyên 5 bậc gốc state.js › TITLES + 2 mốc đại thành) ──
  {
    id: DEFAULT_TITLE_ID,
    category: 'dao_hanh',
    name: 'Khách Vãng Lai',
    nameIos: 'Khách Vãng Lai',
    rarity: 1,
    priority: 10,
    icon: '🍃',
    desc: 'Người lữ khách mới ghé bước qua thềm quán.',
    descIos: 'Người lữ khách mới ghé bước qua thềm Học Quán.',
    hint: 'Mặc định mở sẵn khi bước vào thế giới.',
    hintIos: 'Mặc định mở sẵn khi bước vào thế giới.',
    rule: { kind: 'xp', min: 0, legacy: true },
  },
  {
    id: 'dh_khach_quen',
    category: 'dao_hanh',
    name: 'Khách Quen',
    nameIos: 'Khách Quen',
    rarity: 1,
    priority: 12,
    icon: '🍵',
    desc: 'Khách quen thường ghé thưởng trà và xem lịch ngày.',
    descIos: 'Khách quen thường ghé thưởng trà và xem lịch ngày.',
    hint: 'Tích lũy đủ 30 Phúc Khí cả đời.',
    hintIos: 'Tích lũy đủ 30 Điểm Tu Học cả đời.',
    rule: { kind: 'xp', min: 30, legacy: true },
  },
  {
    id: 'dh_mon_sinh',
    category: 'dao_hanh',
    name: 'Môn Sinh',
    nameIos: 'Môn Sinh',
    rarity: 2,
    priority: 20,
    icon: '📘',
    desc: 'Người học trò bắt đầu nắm vững nền tảng cổ pháp.',
    descIos: 'Người học trò bắt đầu nắm vững nền tảng cổ học.',
    hint: 'Tích lũy đủ 100 Phúc Khí cả đời.',
    hintIos: 'Tích lũy đủ 100 Điểm Tu Học cả đời.',
    rule: { kind: 'xp', min: 100, legacy: true },
  },
  {
    id: 'dh_de_tu',
    category: 'dao_hanh',
    name: 'Đệ Tử',
    nameIos: 'Đệ Tử',
    rarity: 2,
    priority: 24,
    icon: '🏮',
    desc: 'Đệ tử thân truyền chăm chỉ rèn luyện lễ nghĩa và học thuật.',
    descIos: 'Đệ tử thân truyền chăm chỉ rèn luyện lễ nghĩa và học thuật.',
    hint: 'Tích lũy đủ 250 Phúc Khí cả đời.',
    hintIos: 'Tích lũy đủ 250 Điểm Tu Học cả đời.',
    rule: { kind: 'xp', min: 250, legacy: true },
  },
  {
    id: 'dh_tri_am',
    category: 'dao_hanh',
    name: 'Tri Âm Huyền Quán',
    nameIos: 'Tri Âm Huyền Quán',
    rarity: 3,
    priority: 34,
    icon: '✦',
    desc: 'Bậc tri âm thấu hiểu nếp tịnh dưỡng nơi hiên trà cổ quán.',
    descIos: 'Bậc tri âm thấu hiểu nếp tịnh dưỡng nơi hiên trà cổ quán.',
    hint: 'Tích lũy đủ 500 Phúc Khí cả đời.',
    hintIos: 'Tích lũy đủ 500 Điểm Tu Học cả đời.',
    rule: { kind: 'xp', min: 500, legacy: true },
  },
  {
    id: 'dh_truong_lao',
    category: 'dao_hanh',
    name: 'Trưởng Lão Sơn Môn',
    nameIos: 'Trưởng Lão Học Quán',
    rarity: 3,
    priority: 38,
    icon: '🏔',
    desc: 'Bậc trưởng lão dày công tu tập và dẫn dắt người đến sau.',
    descIos: 'Bậc trưởng lão dày công tu học và dẫn dắt người đến sau.',
    hint: 'Tích lũy đủ 1200 Phúc Khí cả đời.',
    hintIos: 'Tích lũy đủ 1200 Điểm Tu Học cả đời.',
    rule: { kind: 'xp', min: 1200 },
  },
  {
    id: 'dh_huyen_mon_dai_su',
    category: 'dao_hanh',
    name: 'Huyền Môn Đại Sư',
    nameIos: 'Cổ Học Đại Sư',
    rarity: 4,
    priority: 44,
    icon: '👑',
    desc: 'Đại sư uyên bác hội thông lý học cùng thực hành nhân sinh.',
    descIos: 'Đại sư uyên bác hội thông cổ học cùng thực hành nhân sinh.',
    hint: 'Tích lũy đủ 2500 Phúc Khí cả đời.',
    hintIos: 'Tích lũy đủ 2500 Điểm Tu Học cả đời.',
    rule: { kind: 'xp', min: 2500 },
  },

  // ── Nhóm 2: hanh_trinh (12 danh hiệu — Hồi I–V, Tâm Ấn, 3 hướng, T1/T2/T4) ──
  {
    id: 'ht_hoi_1',
    category: 'hanh_trinh',
    name: 'Khách Nhập Sơn Môn',
    nameIos: 'Khách Nhập Học Quán',
    rarity: 2,
    priority: 22,
    icon: '⛰',
    desc: 'Hoàn thành trọn vẹn ba mốc mở đầu tại Am Vân Cốc.',
    descIos: 'Hoàn thành trọn vẹn ba mốc mở đầu tại Am Vân Cốc.',
    hint: 'Khép lại Hồi một của Hành Trình Liên Hoàn.',
    hintIos: 'Khép lại Hồi một của Hành Trình Liên Hoàn.',
    rule: { kind: 'saga_quests', ids: ['m01', 'm02', 'm03'] },
  },
  {
    id: 'ht_hoi_2',
    category: 'hanh_trinh',
    name: 'Người Dạo Tám Phường',
    nameIos: 'Người Dạo Tám Phường',
    rarity: 2,
    priority: 26,
    icon: '🏮',
    desc: 'Đi khắp tám phường rèn nghề, xem hội đêm và qua sông lớn.',
    descIos: 'Đi khắp tám phường rèn nghề, xem hội đêm và qua sông lớn.',
    hint: 'Hoàn thành năm mốc Hồi hai của Hành Trình Liên Hoàn.',
    hintIos: 'Hoàn thành năm mốc Hồi hai của Hành Trình Liên Hoàn.',
    rule: { kind: 'saga_quests', ids: ['m04', 'm05', 'm06', 'm07', 'm08'] },
  },
  {
    id: 'ht_hoi_3',
    category: 'hanh_trinh',
    name: 'Chủ Mái Ấm Bến Nam',
    nameIos: 'Chủ Mái Ấm Bến Nam',
    rarity: 3,
    priority: 32,
    icon: '🌧',
    desc: 'Giữ ấm mái nhà mùa mưa, dưỡng thân khỏe và phân định công tâm.',
    descIos: 'Giữ ấm mái nhà mùa mưa, dưỡng thân khỏe và phân định công tâm.',
    hint: 'Hoàn thành ba mốc Hồi ba của Hành Trình Liên Hoàn.',
    hintIos: 'Hoàn thành ba mốc Hồi ba của Hành Trình Liên Hoàn.',
    rule: { kind: 'saga_quests', ids: ['m09', 'm10', 'm11'] },
  },
  {
    id: 'ht_hoi_4',
    category: 'hanh_trinh',
    name: 'Khách Bước Lên Mây',
    nameIos: 'Khách Bước Lên Mây',
    rarity: 3,
    priority: 36,
    icon: '☁',
    desc: 'Vững tâm qua kỳ khảo luyện rồi đặt chân lên Vân Thang.',
    descIos: 'Vững tâm qua kỳ khảo luyện rồi đặt chân lên Vân Thang.',
    hint: 'Hoàn thành hai mốc Hồi bốn của Hành Trình Liên Hoàn.',
    hintIos: 'Hoàn thành hai mốc Hồi bốn của Hành Trình Liên Hoàn.',
    rule: { kind: 'saga_quests', ids: ['m12', 'm13'] },
  },
  {
    id: 'ht_vien_man',
    category: 'hanh_trinh',
    name: 'Lữ Khách Cửu Trọng',
    nameIos: 'Lữ Khách Cửu Trọng',
    rarity: 5,
    priority: 54,
    icon: '🌅',
    desc: 'Đi trọn mười lăm mốc từ thềm núi lên chín tầng mây rồi về thưởng trà.',
    descIos: 'Đi trọn mười lăm mốc từ thềm quán lên chín tầng mây rồi về thưởng trà.',
    hint: 'Hoàn thành toàn bộ 15 mốc chính tuyến Vân Cốc Kỳ Ngộ.',
    hintIos: 'Hoàn thành toàn bộ 15 mốc chính tuyến Vân Cốc Kỳ Ngộ.',
    rule: {
      kind: 'saga_quests',
      ids: [
        'm01', 'm02', 'm03', 'm04', 'm05',
        'm06', 'm07', 'm08', 'm09', 'm10',
        'm11', 'm12', 'm13', 'm14', 'm15',
      ],
    },
  },
  {
    id: 'ht_tam_an',
    category: 'hanh_trinh',
    name: 'Chủ Nhân Tâm Ấn',
    nameIos: 'Chủ Nhân Tâm Ấn',
    rarity: 4,
    priority: 46,
    icon: '🪨',
    desc: 'Khắc câu tâm niệm riêng lên bia đá lưu dấu hành trình.',
    descIos: 'Khắc câu tâm niệm riêng lên bia đá lưu dấu hành trình.',
    hint: 'Lập Minh Văn Tâm Ấn hoặc châm ngôn hành trình.',
    hintIos: 'Lập Minh Văn Tâm Ấn hoặc châm ngôn hành trình.',
    rule: { kind: 'saga_inscription' },
  },
  {
    id: 'ht_chinh_phap',
    category: 'hanh_trinh',
    name: 'Bậc Sáng Chính Pháp',
    nameIos: 'Bậc Sáng Chính Pháp',
    rarity: 4,
    priority: 43,
    icon: '☯',
    desc: 'Kiên định lấy lý học chuẩn mực và tiết khí làm kim chỉ nam.',
    descIos: 'Kiên định lấy lý học chuẩn mực và tiết khí làm kim chỉ nam.',
    hint: 'Hoàn thành ít nhất 5 mốc hành trình theo hướng Chính Pháp.',
    hintIos: 'Hoàn thành ít nhất 5 mốc hành trình theo hướng Chính Pháp.',
    rule: { kind: 'saga_approach', approach: 'chinh_phap', min: 5 },
  },
  {
    id: 'ht_thuc_nghe',
    category: 'hanh_trinh',
    name: 'Người Giữ Thực Nghề',
    nameIos: 'Người Giữ Thực Nghề',
    rarity: 4,
    priority: 43,
    icon: '⚒',
    desc: 'Lấy công sức lao động và tay nghề chân thực để giải quyết việc khó.',
    descIos: 'Lấy công sức lao động và tay nghề chân thực để giải quyết việc khó.',
    hint: 'Hoàn thành ít nhất 5 mốc hành trình theo hướng Thực Nghề.',
    hintIos: 'Hoàn thành ít nhất 5 mốc hành trình theo hướng Thực Nghề.',
    rule: { kind: 'saga_approach', approach: 'thuc_nghe', min: 5 },
  },
  {
    id: 'ht_quyen_bien',
    category: 'hanh_trinh',
    name: 'Tri Kỷ Quyền Biến',
    nameIos: 'Tri Kỷ Quyền Biến',
    rarity: 4,
    priority: 43,
    icon: '🧭',
    desc: 'Khéo léo lắng nghe hai phía và điều hòa nhân tâm êm đẹp.',
    descIos: 'Khéo léo lắng nghe hai phía và điều hòa nhân tâm êm đẹp.',
    hint: 'Hoàn thành ít nhất 5 mốc hành trình theo hướng Quyền Biến.',
    hintIos: 'Hoàn thành ít nhất 5 mốc hành trình theo hướng Quyền Biến.',
    rule: { kind: 'saga_approach', approach: 'quyen_bien', min: 5 },
  },
  {
    id: 'ht_khach_quen_t1',
    category: 'hanh_trinh',
    name: 'Người Giữ Chữ Tín',
    nameIos: 'Người Giữ Chữ Tín',
    rarity: 3,
    priority: 31,
    icon: '🤝',
    desc: 'Được vị khách cũ quay lại báo tin lành và tặng chén trà cảm tạ.',
    descIos: 'Được vị khách cũ quay lại báo tin lành và tặng chén trà cảm tạ.',
    hint: 'Hoàn thành một lượt gặp lại khách quen trong Sổ Nhiệm Vụ.',
    hintIos: 'Hoàn thành một lượt gặp lại khách quen trong Sổ Nhiệm Vụ.',
    rule: { kind: 'saga_thread', thread: 't1' },
  },
  {
    id: 'ht_tiet_khi_t2',
    category: 'hanh_trinh',
    name: 'Bạn Cùng Tiết Khí',
    nameIos: 'Bạn Cùng Tiết Khí',
    rarity: 2,
    priority: 21,
    icon: '🌿',
    desc: 'Sống hòa nhịp cùng hai mươi bốn mùa tiết khí chuyển vần.',
    descIos: 'Sống hòa nhịp cùng hai mươi bốn mùa tiết khí chuyển vần.',
    hint: 'Nhận thưởng một kỳ Nhịp Tiết Khí trong mạch phụ hành trình.',
    hintIos: 'Nhận thưởng một kỳ Nhịp Tiết Khí trong mạch phụ hành trình.',
    rule: { kind: 'saga_thread', thread: 't2' },
  },
  {
    id: 'ht_quan_tra_t4',
    category: 'hanh_trinh',
    name: 'Tri Âm Hiên Trà',
    nameIos: 'Tri Âm Hiên Trà',
    rarity: 2,
    priority: 21,
    icon: '🫖',
    desc: 'Thong thả ngồi bên hiên trà lắng nghe chuyện nghề phố phường.',
    descIos: 'Thong thả ngồi bên hiên trà lắng nghe chuyện nghề phố phường.',
    hint: 'Hoàn thành một lượt chuyện trò quán trà trong mạch phụ.',
    hintIos: 'Hoàn thành một lượt chuyện trò quán trà trong mạch phụ.',
    rule: { kind: 'saga_thread', thread: 't4_tea' },
  },

  // ── Nhóm 3: chan_nghe (6 danh hiệu — Chân Nghề Q01–Q13) ──
  {
    id: 'cn_khoi_nghe',
    category: 'chan_nghe',
    name: 'Thợ Mới Vào Nghề',
    nameIos: 'Thợ Mới Vào Nghề',
    rarity: 1,
    priority: 15,
    icon: '🪵',
    desc: 'Tự tay hoàn tất đơn rèn nghề đầu tiên ngoài công xưởng.',
    descIos: 'Tự tay hoàn tất đơn rèn nghề đầu tiên ngoài công xưởng.',
    hint: 'Hoàn thành ít nhất 1 đơn trong Xưởng Chân Nghề.',
    hintIos: 'Hoàn thành ít nhất 1 đơn trong Xưởng Chân Nghề.',
    rule: { kind: 'career_count', min: 1 },
  },
  {
    id: 'cn_bep_duong_xa',
    category: 'chan_nghe',
    name: 'Bậc Thầy Bếp Ấm',
    nameIos: 'Bậc Thầy Bếp Ấm',
    rarity: 3,
    priority: 33,
    icon: '🍱',
    desc: 'Giữ trọn lửa ấm bếp mỏ và những hộp cơm giao xa đúng hẹn.',
    descIos: 'Giữ trọn lửa ấm bếp mỏ và những hộp cơm giao xa đúng hẹn.',
    hint: 'Hoàn thành đủ 5 đơn bếp mỏ và hộp cơm đường xa.',
    hintIos: 'Hoàn thành đủ 5 đơn bếp mỏ và hộp cơm đường xa.',
    rule: { kind: 'career_quests', ids: ['q01', 'q02', 'q03', 'q09', 'q10'] },
  },
  {
    id: 'cn_moc_thu_so',
    category: 'chan_nghe',
    name: 'Chủ Thước Mực Chuẩn',
    nameIos: 'Chủ Thước Mực Chuẩn',
    rarity: 3,
    priority: 34,
    icon: '📐',
    desc: 'Chuẩn xác từng mộng gỗ, bản chép thư họa và con dấu đối soát.',
    descIos: 'Chuẩn xác từng mộng gỗ, bản chép thư họa và con dấu đối soát.',
    hint: 'Hoàn thành đủ 3 đơn xưởng mộc, thư họa và bàn đối soát.',
    hintIos: 'Hoàn thành đủ 3 đơn xưởng mộc, thư họa và bàn đối soát.',
    rule: { kind: 'career_quests', ids: ['q04', 'q06', 'q08'] },
  },
  {
    id: 'cn_ca_dai',
    category: 'chan_nghe',
    name: 'Người Thắp Đèn Đài',
    nameIos: 'Người Thắp Đèn Đài',
    rarity: 3,
    priority: 35,
    icon: '🎭',
    desc: 'Điều phối ánh đèn cánh gà và nhịp chuyển cảnh trọn năm màn diễn.',
    descIos: 'Điều phối ánh đèn cánh gà và nhịp chuyển cảnh trọn năm màn diễn.',
    hint: 'Hoàn thành đơn sân tập Ca Đài tại phường Đoài.',
    hintIos: 'Hoàn thành đơn sân tập Ca Đài tại phường Đoài.',
    rule: { kind: 'career_quests', ids: ['q07'] },
  },
  {
    id: 'cn_mua_mua_an',
    category: 'chan_nghe',
    name: 'Người Dìu Dắt Nghề',
    nameIos: 'Người Dìu Dắt Nghề',
    rarity: 4,
    priority: 45,
    icon: '🌱',
    desc: 'Kiên nhẫn hướng dẫn người học việc trẻ vững tay qua mùa mưa.',
    descIos: 'Kiên nhẫn hướng dẫn người học việc trẻ vững tay qua mùa mưa.',
    hint: 'Hoàn thành trọn 3 đơn đồng hành cùng học việc An.',
    hintIos: 'Hoàn thành trọn 3 đơn đồng hành cùng học việc An.',
    rule: { kind: 'career_quests', ids: ['q11', 'q12', 'q13'] },
  },
  {
    id: 'cn_dai_su_nghe',
    category: 'chan_nghe',
    name: 'Đại Sư Chân Nghề',
    nameIos: 'Đại Sư Chân Nghề',
    rarity: 5,
    priority: 55,
    icon: '🏆',
    desc: 'Tinh thông mười ba công đoạn thực chứng từ bếp lửa tới ca đài.',
    descIos: 'Tinh thông mười ba công đoạn thực chứng từ bếp lửa tới ca đài.',
    hint: 'Hoàn thành toàn bộ 13 đơn trong Xưởng Chân Nghề.',
    hintIos: 'Hoàn thành toàn bộ 13 đơn trong Xưởng Chân Nghề.',
    rule: {
      kind: 'career_quests',
      ids: [
        'q01', 'q02', 'q03', 'q04', 'q05', 'q06', 'q07',
        'q08', 'q09', 'q10', 'q11', 'q12', 'q13',
      ],
    },
  },

  // ── Nhóm 4: tan_thu (5 danh hiệu — Tân thủ 8 bước, Việc ngày & Chuỗi ngày) ──
  {
    id: 'tt_nhap_thanh',
    category: 'tan_thu',
    name: 'Tân Khoa Nhập Thành',
    nameIos: 'Tân Khoa Nhập Thành',
    rarity: 1,
    priority: 14,
    icon: '🧭',
    desc: 'Nắm rõ đường đi nước bước khắp các khu phố và cửa tiệm.',
    descIos: 'Nắm rõ đường đi nước bước khắp các khu phố và cửa tiệm.',
    hint: 'Hoàn tất trọn vẹn 8 bước hướng dẫn nhập môn.',
    hintIos: 'Hoàn tất trọn vẹn 8 bước hướng dẫn nhập môn.',
    rule: { kind: 'tutorial_done' },
  },
  {
    id: 'tt_viec_ngay',
    category: 'tan_thu',
    name: 'Người Chăm Việc Quán',
    nameIos: 'Người Chăm Việc Quán',
    rarity: 1,
    priority: 13,
    icon: '📋',
    desc: 'Hoàn tất gọn gàng ba việc thường nhật đầu tiên tại sân quán.',
    descIos: 'Hoàn tất gọn gàng ba việc thường nhật đầu tiên tại Học Quán.',
    hint: 'Hoàn thành đủ 3 việc hằng ngày trong một ngày.',
    hintIos: 'Hoàn thành đủ 3 việc hằng ngày trong một ngày.',
    rule: { kind: 'daily_tasks_once' },
  },
  {
    id: 'tt_chuoi_3',
    category: 'tan_thu',
    name: 'Ba Ngày Chuyên Cần',
    nameIos: 'Ba Ngày Chuyên Cần',
    rarity: 2,
    priority: 21,
    icon: '🕯',
    desc: 'Giữ nhịp ghé quán đều đặn suốt ba ngày liên tiếp.',
    descIos: 'Giữ nhịp ghé Học Quán đều đặn suốt ba ngày liên tiếp.',
    hint: 'Đạt chuỗi 3 ngày liên tiếp làm việc ngày hoặc điểm danh.',
    hintIos: 'Đạt chuỗi 3 ngày liên tiếp làm việc ngày hoặc điểm danh.',
    rule: { kind: 'streak', min: 3 },
  },
  {
    id: 'tt_chuoi_7',
    category: 'tan_thu',
    name: 'Bảy Ngày Bền Chí',
    nameIos: 'Bảy Ngày Bền Chí',
    rarity: 3,
    priority: 31,
    icon: '🔥',
    desc: 'Một tuần trọn vẹn giữ nếp chuyên cần không ngơi nghỉ.',
    descIos: 'Một tuần trọn vẹn giữ nếp chuyên cần không ngơi nghỉ.',
    hint: 'Đạt chuỗi 7 ngày liên tiếp làm việc ngày hoặc điểm danh.',
    hintIos: 'Đạt chuỗi 7 ngày liên tiếp làm việc ngày hoặc điểm danh.',
    rule: { kind: 'streak', min: 7 },
  },
  {
    id: 'tt_chuoi_14',
    category: 'tan_thu',
    name: 'Mười Bốn Ngày Tĩnh',
    nameIos: 'Mười Bốn Ngày Tĩnh',
    rarity: 4,
    priority: 42,
    icon: '🌟',
    desc: 'Hai tuần lễ bền lòng giữ nhịp sinh hoạt điều độ và tĩnh tại.',
    descIos: 'Hai tuần lễ bền lòng giữ nhịp sinh hoạt điều độ và tĩnh tại.',
    hint: 'Đạt chuỗi 14 ngày liên tiếp chuyên cần hoặc dưỡng sinh.',
    hintIos: 'Đạt chuỗi 14 ngày liên tiếp chuyên cần hoặc dưỡng sinh.',
    rule: { kind: 'streak', min: 14 },
  },

  // ── Nhóm 5: giai_an (5 danh hiệu — Sân quán, Bát sảnh & Án Cổ 3/8) ──
  {
    id: 'ga_khach_dau',
    category: 'giai_an',
    name: 'Người Lắng Nghe Khách',
    nameIos: 'Người Lắng Nghe Khách',
    rarity: 2,
    priority: 20,
    icon: '📖',
    desc: 'Tận tâm phân tích và tháo gỡ khúc mắc cho vị khách đầu tiên.',
    descIos: 'Tận tâm phân tích và tháo gỡ khúc mắc cho vị khách đầu tiên.',
    hint: 'Hoàn thành ít nhất 1 hồ sơ khách tại sân quán.',
    hintIos: 'Hoàn thành ít nhất 1 hồ sơ khách tại sân Học Quán.',
    rule: { kind: 'courtyard_cases', min: 1 },
  },
  {
    id: 'ga_san_quan_10',
    category: 'giai_an',
    name: 'Bạn Hiền Sân Quán',
    nameIos: 'Bạn Hiền Học Quán',
    rarity: 3,
    priority: 31,
    icon: '🪶',
    desc: 'Người bạn đồng hành tin cậy của nhiều lữ khách ghé qua quán.',
    descIos: 'Người bạn đồng hành tin cậy của nhiều lữ khách ghé Học Quán.',
    hint: 'Tích lũy 10 hồ sơ đã luận giải trong nhật ký án.',
    hintIos: 'Tích lũy 10 hồ sơ đã luận giải trong nhật ký án.',
    rule: { kind: 'total_cases', min: 10 },
  },
  {
    id: 'ga_bat_sanh',
    category: 'giai_an',
    name: 'Thông Thạo Tám Sảnh',
    nameIos: 'Thông Thạo Tám Sảnh',
    rarity: 4,
    priority: 44,
    icon: '🏛',
    desc: 'Đi qua đủ tám sảnh chuyên môn và đều đạt kết quả chuẩn xác.',
    descIos: 'Đi qua đủ tám sảnh cổ học và đều đạt kết quả chuẩn xác.',
    hint: 'Đạt từ 60% trở lên tại cả 8 sảnh chuyên môn trong thành.',
    hintIos: 'Đạt từ 60% trở lên tại cả 8 sảnh cổ học trong thành.',
    rule: { kind: 'halls_mastery', minHalls: 8, minScore: 0.6 },
  },
  {
    id: 'ga_an_co_3',
    category: 'giai_an',
    name: 'Học Trò Sách Cổ',
    nameIos: 'Học Trò Sách Cổ',
    rarity: 3,
    priority: 33,
    icon: '📜',
    desc: 'Đối chiếu thành thạo các tiền lệ kinh điển trong thư tịch xưa.',
    descIos: 'Đối chiếu thành thạo các tiền lệ kinh điển trong thư tịch xưa.',
    hint: 'Vượt qua ít nhất 3 bộ Án Cổ với điểm từ 60% trở lên.',
    hintIos: 'Vượt qua ít nhất 3 bộ Án Cổ với điểm từ 60% trở lên.',
    rule: { kind: 'classical_passed', min: 3 },
  },
  {
    id: 'ga_an_co_8',
    category: 'giai_an',
    name: 'Bậc Thầy Án Cổ',
    nameIos: 'Bậc Thầy Án Cổ',
    rarity: 4,
    priority: 46,
    icon: '🎓',
    desc: 'Thấu triệt tám bộ hồ sơ cổ điển với nhãn quan sắc bén.',
    descIos: 'Thấu triệt tám bộ hồ sơ cổ điển với nhãn quan sắc bén.',
    hint: 'Vượt qua đủ 8 bộ Án Cổ với điểm mỗi bộ từ 60% trở lên.',
    hintIos: 'Vượt qua đủ 8 bộ Án Cổ với điểm mỗi bộ từ 60% trở lên.',
    rule: { kind: 'classical_passed', min: 8, achId: 'anco8' },
  },

  // ── Nhóm 6: co_duyen_viec_lam (5 danh hiệu — Hợp hành, Tự lập & Công Hội) ──
  {
    id: 'cd_co_duyen_dau',
    category: 'co_duyen_viec_lam',
    name: 'Người Gặp Cơ Duyên',
    nameIos: 'Người Thuận Canh Giờ',
    rarity: 2,
    priority: 23,
    icon: '✨',
    desc: 'Biết chọn đúng canh giờ và đại lộ tương hợp để nhận việc quý.',
    descIos: 'Biết chọn đúng canh giờ và đại lộ tương hợp để nhận việc quý.',
    hint: 'Hoàn thành ít nhất 1 việc làm hợp hành theo canh giờ.',
    hintIos: 'Hoàn thành ít nhất 1 việc làm hợp tiết theo canh giờ.',
    rule: { kind: 'fate_once' },
  },
  {
    id: 'cd_chuoi_hanh_7',
    category: 'co_duyen_viec_lam',
    name: 'Thuận Khí Bảy Ngày',
    nameIos: 'Thuận Khí Bảy Ngày',
    rarity: 4,
    priority: 45,
    icon: '🌟',
    desc: 'Bảy ngày liền giữ nhịp làm việc đúng thời khắc tương hợp.',
    descIos: 'Bảy ngày liền giữ nhịp làm việc đúng thời khắc tương hợp.',
    hint: 'Đạt chuỗi 7 ngày liên tiếp hoàn thành việc theo canh giờ.',
    hintIos: 'Đạt chuỗi 7 ngày liên tiếp hoàn thành việc theo canh giờ.',
    rule: { kind: 'fate_streak_7' },
  },
  {
    id: 'cd_tu_lap_50',
    category: 'co_duyen_viec_lam',
    name: 'Đôi Tay Tự Lập',
    nameIos: 'Đôi Tay Tự Lập',
    rarity: 2,
    priority: 22,
    icon: '🪙',
    desc: 'Tự sức lao động chân chính tạo dựng khoản tích lũy đầu đời.',
    descIos: 'Tự sức lao động chân chính tạo dựng khoản tích lũy đầu đời.',
    hint: 'Tích lũy tổng thu nhập lao động đạt từ 50 đồng trở lên.',
    hintIos: 'Tích lũy tổng thu nhập lao động đạt từ 50 đồng trở lên.',
    rule: { kind: 'earned_dong', min: 50, achId: 'tulap50' },
  },
  {
    id: 'cd_cong_hoi_3',
    category: 'co_duyen_viec_lam',
    name: 'Thợ Quen Công Hội',
    nameIos: 'Thợ Quen Công Hội',
    rarity: 2,
    priority: 24,
    icon: '🧰',
    desc: 'Gương mặt chăm chỉ quen thuộc tại bảng chiêu công các phường.',
    descIos: 'Gương mặt chăm chỉ quen thuộc tại bảng chiêu công các phường.',
    hint: 'Hoàn thành ít nhất 3 ca làm việc thuộc Công Hội.',
    hintIos: 'Hoàn thành ít nhất 3 ca làm việc thuộc Công Hội.',
    rule: { kind: 'guild_shifts', min: 3 },
  },
  {
    id: 'cd_cong_hoi_10',
    category: 'co_duyen_viec_lam',
    name: 'Trụ Cột Bách Phường',
    nameIos: 'Trụ Cột Bách Phường',
    rarity: 3,
    priority: 35,
    icon: '🏛',
    desc: 'Người thợ lành nghề góp sức giữ nhịp phồn vinh khắp phố chợ.',
    descIos: 'Người thợ lành nghề góp sức giữ nhịp phồn vinh khắp phố chợ.',
    hint: 'Hoàn thành từ 10 ca làm việc thuộc Công Hội trở lên.',
    hintIos: 'Hoàn thành từ 10 ca làm việc thuộc Công Hội trở lên.',
    rule: { kind: 'guild_shifts', min: 10 },
  },

  // ── Nhóm 7: thien_hanh_an_cu (6 danh hiệu — Thiện đức, Nhà riêng, Biệt Phủ, Tiên Phủ) ──
  {
    id: 'th_tam_lanh',
    category: 'thien_hanh_an_cu',
    name: 'Người Giữ Tâm Lành',
    nameIos: 'Người Giữ Tâm Lành',
    rarity: 3,
    priority: 32,
    icon: '🕊',
    desc: 'Sống điều độ và bền bỉ gieo việc thiện lành giữa đời thường.',
    descIos: 'Sống điều độ và bền bỉ gieo việc thiện lành giữa đời thường.',
    hint: 'Đạt 15 điểm thiện đức hoặc giữ chuỗi 8 ngày sinh hoạt điều độ.',
    hintIos: 'Đạt 15 điểm thiện đức hoặc giữ chuỗi 8 ngày sinh hoạt điều độ.',
    rule: { kind: 'amduc', minScore: 15, minStreak: 8 },
  },
  {
    id: 'th_dai_thien_duc',
    category: 'thien_hanh_an_cu',
    name: 'Bậc Dày Thiện Đức',
    nameIos: 'Bậc Dày Thiện Đức',
    rarity: 4,
    priority: 44,
    icon: '🪷',
    desc: 'Công đức sâu dày che chở thân tâm bình an trước mọi sóng gió.',
    descIos: 'Thiện đức sâu dày che chở thân tâm bình an trước mọi sóng gió.',
    hint: 'Đạt 40 điểm thiện đức hoặc chuỗi 15 ngày sinh hoạt điều độ.',
    hintIos: 'Đạt 40 điểm thiện đức hoặc chuỗi 15 ngày sinh hoạt điều độ.',
    rule: { kind: 'amduc', minScore: 40, minStreak: 15 },
  },
  {
    id: 'th_an_cu',
    category: 'thien_hanh_an_cu',
    name: 'Gia Chủ An Cư',
    nameIos: 'Gia Chủ An Cư',
    rarity: 2,
    priority: 25,
    icon: '🏡',
    desc: 'Gây dựng mái nhà riêng đầu tiên giữa lòng Bát Quái Thành.',
    descIos: 'Gây dựng mái nhà riêng đầu tiên giữa lòng Bát Quái Thành.',
    hint: 'Sở hữu căn nhà riêng đầu tiên của bạn.',
    hintIos: 'Sở hữu căn nhà riêng đầu tiên của bạn.',
    rule: { kind: 'home_own', achId: 'anca' },
  },
  {
    id: 'th_minh_duong_75',
    category: 'thien_hanh_an_cu',
    name: 'Chủ Nhà Vượng Khí',
    nameIos: 'Chủ Nhà Sáng Thoáng',
    rarity: 3,
    priority: 36,
    icon: '🏮',
    desc: 'Bài trí không gian sống hài hòa, lối đi thông thoáng và ấm cúng.',
    descIos: 'Bài trí không gian sống hài hòa, lối đi thông thoáng và ấm cúng.',
    hint: 'Sở hữu nhà riêng có điểm bài trí đạt từ 75 trên 100 trở lên.',
    hintIos: 'Sở hữu nhà riêng có điểm bài trí đạt từ 75 trên 100 trở lên.',
    rule: { kind: 'home_fengshui', minScore: 75 },
  },
  {
    id: 'th_biet_phu',
    category: 'thien_hanh_an_cu',
    name: 'Chủ Nhân Biệt Phủ',
    nameIos: 'Chủ Nhân Biệt Phủ',
    rarity: 4,
    priority: 48,
    icon: '🏯',
    desc: 'Làm chủ một trong mười sáu tòa đại biệt phủ bề thế vòng ngoài.',
    descIos: 'Làm chủ một trong mười sáu tòa đại biệt phủ bề thế vòng ngoài.',
    hint: 'Sở hữu một tòa Biệt Phủ danh gia (lô 0 đến 15).',
    hintIos: 'Sở hữu một tòa Biệt Phủ danh gia (lô 0 đến 15).',
    rule: { kind: 'estate_range', minH: 0, maxH: 15 },
  },
  {
    id: 'th_tien_phu',
    category: 'thien_hanh_an_cu',
    name: 'Tiên Chủ Cửu Trọng',
    nameIos: 'Tiên Chủ Cửu Trọng',
    rarity: 5,
    priority: 58,
    icon: '☁',
    desc: 'Tọa trấn dinh cơ uy nghi giữa biển mây Cửu Trọng Thiên.',
    descIos: 'Tọa trấn dinh cơ uy nghi giữa biển mây Cửu Trọng Thiên.',
    hint: 'Sở hữu một trong chín tòa Tiên Phủ trên Cửu Trọng Thiên.',
    hintIos: 'Sở hữu một trong chín tòa Tiên Phủ trên Cửu Trọng Thiên.',
    rule: { kind: 'estate_range', minH: 283, maxH: 291 },
  },

  // ── Nhóm 8: tu_luyen (8 danh hiệu — Cảnh giới, Pháp Môn, Luân Hồi, Phi Thăng) ──
  {
    id: 'tl_luyen_khi',
    category: 'tu_luyen',
    name: 'Đạo Hữu Luyện Khí',
    nameIos: 'Học Giả Luyện Khí',
    rarity: 2,
    priority: 24,
    icon: '💨',
    desc: 'Điều hòa hơi thở nội tức, mở cánh cửa đầu tiên của đường tu.',
    descIos: 'Điều hòa hơi thở nội tức, mở cánh cửa đầu tiên của đường rèn tâm.',
    hint: 'Đột phá lên cảnh giới Luyện Khí.',
    hintIos: 'Đột phá lên cảnh giới Luyện Khí.',
    rule: { kind: 'realm', minIdx: 1, achId: 'luyenkhi' },
  },
  {
    id: 'tl_truc_co',
    category: 'tu_luyen',
    name: 'Tu Sĩ Trúc Cơ',
    nameIos: 'Tu Sĩ Trúc Cơ',
    rarity: 3,
    priority: 33,
    icon: '🎋',
    desc: 'Đắp nền đạo cơ vững chãi như rễ trúc bám sâu vách đá.',
    descIos: 'Đắp nền đạo cơ vững chãi như rễ trúc bám sâu vách đá.',
    hint: 'Đột phá lên cảnh giới Trúc Cơ.',
    hintIos: 'Đột phá lên cảnh giới Trúc Cơ.',
    rule: { kind: 'realm', minIdx: 2, achId: 'trucco' },
  },
  {
    id: 'tl_kim_dan',
    category: 'tu_luyen',
    name: 'Chân Tử Kim Đan',
    nameIos: 'Chân Tử Kim Đan',
    rarity: 3,
    priority: 39,
    icon: '🌕',
    desc: 'Ngưng tụ tinh hoa nội lực thành viên kim đan sáng trong.',
    descIos: 'Ngưng tụ tinh hoa nội lực thành viên kim đan sáng trong.',
    hint: 'Đột phá lên cảnh giới Kim Đan.',
    hintIos: 'Đột phá lên cảnh giới Kim Đan.',
    rule: { kind: 'realm', minIdx: 3, achId: 'kimdan' },
  },
  {
    id: 'tl_nguyen_anh',
    category: 'tu_luyen',
    name: 'Tôn Giả Nguyên Anh',
    nameIos: 'Tôn Giả Nguyên Anh',
    rarity: 4,
    priority: 47,
    icon: '⚡',
    desc: 'Tâm thần thông suốt, tự tại lướt gió giữa trời mây rộng lớn.',
    descIos: 'Tâm thần thông suốt, tự tại lướt gió giữa trời mây rộng lớn.',
    hint: 'Đột phá lên cảnh giới Nguyên Anh.',
    hintIos: 'Đột phá lên cảnh giới Nguyên Anh.',
    rule: { kind: 'realm', minIdx: 4, achId: 'nguyenanh' },
  },
  {
    id: 'tl_hoa_than',
    category: 'tu_luyen',
    name: 'Đại Năng Hóa Thần',
    nameIos: 'Đại Năng Hóa Thần',
    rarity: 5,
    priority: 53,
    icon: '🌌',
    desc: 'Thần thức hòa cùng thiên địa, một niệm thấu suốt muôn phương.',
    descIos: 'Thần thức hòa cùng thiên địa, một niệm thấu suốt muôn phương.',
    hint: 'Đột phá lên cảnh giới Hóa Thần.',
    hintIos: 'Đột phá lên cảnh giới Hóa Thần.',
    rule: { kind: 'realm', minIdx: 5 },
  },
  {
    id: 'tl_phap_mon',
    category: 'tu_luyen',
    name: 'Thông Huyền Pháp Môn',
    nameIos: 'Thông Huyền Pháp Môn',
    rarity: 4,
    priority: 44,
    icon: '📿',
    desc: 'Luyện thành tầng cao nhất của ba môn tuyệt kỹ hộ thân.',
    descIos: 'Luyện thành tầng cao nhất của ba môn tuyệt kỹ hộ thân.',
    hint: 'Đạt tầng 3 tối đa ở ít nhất 3 pháp môn khác nhau.',
    hintIos: 'Đạt tầng 3 tối đa ở ít nhất 3 pháp môn khác nhau.',
    rule: { kind: 'phap_mastery', minTier: 3, minCount: 3 },
  },
  {
    id: 'tl_luan_hoi',
    category: 'tu_luyen',
    name: 'Khách Qua Luân Hồi',
    nameIos: 'Khách Qua Luân Hồi',
    rarity: 4,
    priority: 46,
    icon: '☸',
    desc: 'Đi qua một kiếp nhân sinh trọn vẹn để bước sang khởi đầu mới.',
    descIos: 'Đi qua một kiếp nhân sinh trọn vẹn để bước sang khởi đầu mới.',
    hint: 'Hoàn thành ít nhất 1 lần chuyển kiếp luân hồi.',
    hintIos: 'Hoàn thành ít nhất 1 lần chuyển kiếp luân hồi.',
    rule: { kind: 'incarnation', min: 1, achId: 'kiepdauthai' },
  },
  {
    id: 'tl_phi_thang',
    category: 'tu_luyen',
    name: 'Chân Nhân Phi Thăng',
    nameIos: 'Chân Nhân Phi Thăng',
    rarity: 5,
    priority: 60,
    icon: '🕊',
    desc: 'Viên mãn đạo quả, vượt cổng trời thành bậc Chân Nhân tiêu dao.',
    descIos: 'Viên mãn đạo quả, vượt cổng trời thành bậc Chân Nhân tiêu dao.',
    hint: 'Đạt cảnh giới Đắc Đạo và hoàn thành lễ Phi Thăng.',
    hintIos: 'Đạt cảnh giới Đắc Đạo và hoàn thành lễ Phi Thăng.',
    rule: { kind: 'ascended', min: 1, achId: 'phithang' },
  },
];

export const TITLES_CATALOG = deepFreeze(
  RAW_TITLES.map((item, idx) => {
    if (!isSafeTitleKey(item.id)) {
      throw new Error(`Invalid title key: ${item.id}`);
    }
    const isLegacyXp = Boolean(item.rule.kind === 'xp' && item.rule.legacy);
    const xpMin = item.rule.kind === 'xp' ? item.rule.min : null;
    const allowSavedUnlock = SAVED_UNLOCK_KIND_SET.has(item.rule.kind);
    return {
      order: idx + 1,
      id: item.id,
      category: item.category,
      name: item.name,
      nameIos: item.nameIos || item.name,
      desc: item.desc,
      descIos: item.descIos || item.desc,
      hint: item.hint,
      hintIos: item.hintIos || item.hint,
      icon: item.icon,
      rarity: item.rarity,
      priority: item.priority,
      isLegacyXp,
      xpMin,
      allowSavedUnlock,
      rule: item.rule,
    };
  }),
);

export const TITLE_BY_ID = Object.freeze(
  Object.fromEntries(TITLES_CATALOG.map((t) => [t.id, t])),
);

const nameIndexEntries = [];
for (let i = 0; i < TITLES_CATALOG.length; i++) {
  const t = TITLES_CATALOG[i];
  nameIndexEntries.push([t.name, t]);
  if (t.nameIos && t.nameIos !== t.name) {
    nameIndexEntries.push([t.nameIos, t]);
  }
}
export const TITLE_BY_NAME = Object.freeze(Object.fromEntries(nameIndexEntries));

export const LEGACY_XP_TITLES = Object.freeze(
  TITLES_CATALOG.filter((t) => t.isLegacyXp),
);

export function findTitleById(id) {
  if (typeof id !== 'string' || !id) return null;
  return Object.prototype.hasOwnProperty.call(TITLE_BY_ID, id) ? TITLE_BY_ID[id] : null;
}

export function findTitleByName(rawName) {
  const cleaned = cleanTitleText(rawName);
  if (!cleaned) return null;
  return Object.prototype.hasOwnProperty.call(TITLE_BY_NAME, cleaned)
    ? TITLE_BY_NAME[cleaned]
    : null;
}

export function titleText(defOrId, divinationEnabled = true) {
  const def = typeof defOrId === 'string' ? findTitleById(defOrId) : defOrId;
  if (!def || typeof def !== 'object') {
    return { name: '', desc: '', hint: '' };
  }
  const safeIos = divinationEnabled === false;
  return {
    name: String(safeIos && def.nameIos ? def.nameIos : def.name || ''),
    desc: String(safeIos && def.descIos ? def.descIos : def.desc || ''),
    hint: String(safeIos && def.hintIos ? def.hintIos : def.hint || ''),
  };
}

export function categoryText(catOrId, divinationEnabled = true) {
  const cat = typeof catOrId === 'string'
    ? (Object.prototype.hasOwnProperty.call(CATEGORY_BY_ID, catOrId) ? CATEGORY_BY_ID[catOrId] : null)
    : catOrId;
  if (!cat || typeof cat !== 'object') {
    return { name: '', desc: '' };
  }
  const safeIos = divinationEnabled === false;
  return {
    name: String(safeIos && cat.nameIos ? cat.nameIos : cat.name || ''),
    desc: String(safeIos && cat.descIos ? cat.descIos : cat.desc || ''),
  };
}

const HANZI_STRIP_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+/gu;

export function sanitizeTitleVi(raw, divinationEnabled = true) {
  let s = String(raw ?? '')
    .replace(HANZI_STRIP_RE, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/(?<!\p{L})NPC(?!\p{L})/giu, 'nhân vật')
    .replace(/(?<!\p{L})VIP(?!\p{L})/giu, 'Chân Nhân')
    .replace(/(?<!\p{L})Online(?!\p{L})/giu, 'trực tuyến')
    .replace(/(?<!\p{L})Offline(?!\p{L})/giu, 'ngoại tuyến')
    .replace(/(?<!\p{L})Panel(?!\p{L})/giu, 'bảng')
    .replace(/(?<!\p{L})Click(?!\p{L})/giu, 'bấm')
    .replace(/(?<!\p{L})Email(?!\p{L})/giu, 'thư điện tử');

  if (divinationEnabled !== false) return s;

  return s
    .replace(/Sổ\s*Mệnh/giu, 'Sổ Tu Học')
    .replace(/Phúc\s*Khí/giu, 'Điểm Tu Học')
    .replace(/(?<!\p{L})PK(?!\p{L})/gu, 'Điểm Tu Học')
    .replace(/Âm\s*Đức/giu, 'Điểm Thiện Hành')
    .replace(/Sơn\s*Môn/giu, 'Học Quán')
    .replace(/Huyền\s*Môn/giu, 'Cổ Học')
    .replace(/Cơ\s*Duyên/giu, 'Canh Giờ')
    .replace(/Vượng\s*Khí/giu, 'Sáng Thoáng')
    .replace(/xin\s*xăm/giu, 'đọc thẻ cổ văn')
    .replace(/giải\s*hạn/giu, 'tịnh tâm')
    .replace(/đổi\s*vận/giu, 'chuyển nhịp tu học')
    .replace(/thầy\s*bói/giu, 'thầy hướng dẫn')
    .replace(/xem\s*bói/giu, 'tham khảo cổ học')
    .replace(/đoán\s*mệnh/giu, 'đối chiếu tiết khí')
    .replace(/cải\s*mệnh/giu, 'rèn luyện tự thân')
    .replace(/cúng\s*sao/giu, 'dâng trầm tĩnh tâm')
    .replace(/bói/giu, 'chiêm nghiệm');
}

/**
 * Tra cứu siêu dữ liệu danh hiệu từ tên hiển thị (Web hoặc iOS).
 * Phục vụ nhãn đầu 3D/2D và protocol.js mà không kéo DOM hay vòng lặp phụ thuộc.
 */
export function titleMetaByName(name, divinationEnabled = true) {
  const def = findTitleByName(name);
  if (!def) return null;
  const rarity = Math.max(1, Math.min(5, Number(def.rarity) || 1));
  const loc = titleText(def, divinationEnabled).name;
  return {
    id: def.id,
    name: loc,
    rarity,
    icon: def.icon || '',
    color: TITLE_RARITY[rarity]?.color || '#b9b2a4',
  };
}

/**
 * Chuẩn hóa danh hiệu của người chơi khác trong phòng trực tuyến (Apple 4.3b):
 * ưu tiên ánh xạ danh mục chuẩn qua titleMetaByName, và lọc qua sanitizeTitleVi nếu là chuỗi lạ.
 */
export function displayPeerTitle(rawTitle, divinationEnabled = true) {
  if (typeof rawTitle !== 'string' && typeof rawTitle !== 'number') return '';
  const meta = titleMetaByName(rawTitle, divinationEnabled);
  if (meta) return meta.name;
  let s = String(rawTitle)
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '')
    .replace(/[<>&"'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  const low = ` ${s.toLowerCase()} `;
  for (let i = 0; i < BAD_TITLE_WORDS.length; i++) {
    if (low.includes(BAD_TITLE_WORDS[i])) return '';
  }
  return sanitizeTitleVi(s, divinationEnabled);
}
