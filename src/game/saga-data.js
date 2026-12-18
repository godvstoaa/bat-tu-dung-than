// ============================================================================
//  HÀNH TRÌNH LIÊN HOÀN — Danh mục dữ liệu thuần Hạng S+ (M01..M15 & T1..T4).
//  Chỉ phụ thuộc mô-đun lá ./saga-state.js; chạy trực tiếp trên Node thuần.
// ============================================================================

import {
  SAGA_PK_MAX,
  SAGA_DONG_MAX,
  SAGA_DAILY_PK_CAP,
  MAIN_QUEST_IDS,
  VALID_APPROACHES,
  formatElementVi,
} from './saga-state.js';

export {
  SAGA_PK_MAX,
  SAGA_DONG_MAX,
  SAGA_DAILY_PK_CAP,
  MAIN_QUEST_IDS,
  VALID_APPROACHES,
};

export const SAGA_VERSION = 1;
export const SCARE_WORDS_RE = /đại\s*hung|đại\s*hạn|tuyệt\s*mệnh|tai\s*họa|tai\s*hoạ|\bchết\b/iu;
export const HANZI_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/u;
export const IOS_BANNED_RE = /xin\s*xăm|bói|giải\s*hạn|đổi\s*vận|thầy\s*bói|xem\s*bói|phúc\s*khí|sổ\s*mệnh|đoán\s*mệnh|cải\s*mệnh|cúng\s*sao/iu;
export const BANNED_VI_WORDS_RE = /(?<!\p{L})(Online|Offline|Email|WASD|Esc|Click|Panel|Engine|Checkpoint|WebGL|GPU|NPC|VIP|Travertine|Bonsai|Art Deco|Gothic|Mughal|Tudor|Minaret|Chhatri)(?!\p{L})/iu;

function deepFreeze(obj) {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const k of Object.keys(obj)) {
      const v = obj[k];
      if (v && typeof v === 'object' && typeof v !== 'function') deepFreeze(v);
    }
  }
  return obj;
}

const pk = (n) => Math.max(0, Math.min(SAGA_PK_MAX, Math.round(n)));
const dong = (n) => Math.max(0, Math.min(SAGA_DONG_MAX, Math.round(n)));

export const APPROACH_META = deepFreeze({
  chinh_phap: {
    id: 'chinh_phap',
    icon: '☯',
    name: 'Chính Pháp',
    desc: 'Thấu lý cổ học, lịch pháp tiết khí và quy luật phong thủy, nhận thưởng điểm tu dưỡng cao nhất (+25%) kèm nhãn quan phân tích.',
  },
  thuc_nghe: {
    id: 'thuc_nghe',
    icon: '⚒',
    name: 'Thực Nghề',
    desc: 'Lấy tay nghề, mồ hôi lao động và nếp sống điều độ làm gốc, nhận thưởng tiền đồng cao nhất (+35%) kèm công đức thực tiễn.',
  },
  quyen_bien: {
    id: 'quyen_bien',
    icon: '🧭',
    name: 'Quyền Biến',
    desc: 'Giao hảo nhân tâm, điều phối nguồn lực để mở khóa đặc quyền thế giới bền vững (trà miễn phí, vé thuyền, thuốc dự phòng, giảm nhẹ khảo tâm).',
  },
});

export const TIEN_PHU_BY_ELEMENT = deepFreeze({
  Moc: {
    h: 284,
    elementVi: 'Mộc',
    name: 'Thương Thiên Phủ',
    towerName: 'Thiên Thủ Các',
    deckY: 53.0,
    center: { x: 6426, z: 1750 },
    gate: { x: 6161.5, z: 1750 },
    anchor: { x: 6186, y: 0, z: 1750 },
    towerWorld: { x: 6576, z: 1630 },
  },
  Hoa: {
    h: 290,
    elementVi: 'Hỏa',
    name: 'Viêm Thiên Phủ',
    towerName: 'Điện Các Phương Nam',
    deckY: 52.85,
    center: { x: 5526, z: 2650 },
    gate: { x: 5526, z: 2385.5 },
    anchor: { x: 5526, y: 0, z: 2410 },
    towerWorld: { x: 5676, z: 2650 },
  },
  Tho: {
    h: 283,
    elementVi: 'Thổ',
    name: 'Quân Thiên Phủ',
    towerName: 'Thiên Tượng Lâu',
    deckY: 54.5,
    center: { x: 5526, z: 1750 },
    gate: { x: 5526, z: 2014.5 },
    anchor: { x: 5526, y: 0, z: 1990 },
    towerWorld: { x: 5526, z: 1760 },
  },
  Kim: {
    h: 288,
    elementVi: 'Kim',
    name: 'Hạo Thiên Phủ',
    towerName: 'Thánh Điện Tháp',
    deckY: 52.4,
    center: { x: 4626, z: 1750 },
    gate: { x: 4890.5, z: 1750 },
    anchor: { x: 4866, y: 0, z: 1750 },
    towerWorld: { x: 4696, z: 1590 },
  },
  Thuy: {
    h: 286,
    elementVi: 'Thủy',
    name: 'Huyền Thiên Phủ',
    towerName: 'Tháp Lâu Đài Bắc',
    deckY: 52.5,
    center: { x: 5526, z: 850 },
    gate: { x: 5526, z: 1114.5 },
    anchor: { x: 5526, y: 0, z: 1090 },
    towerWorld: { x: 5526, z: 815 },
  },
});

export const SAGA_PERK_META = deepFreeze({
  vancoc_case_hint: {
    id: 'vancoc_case_hint',
    name: 'Nhãn Quan Vân Cốc',
    desc: 'Hiển thị gợi ý trọng tâm tiết khí khi phân tích hồ sơ khách ở sân quán.',
  },
  dmh_wax_seal: {
    id: 'dmh_wax_seal',
    name: 'Ấn Sáp Mật Định Mệnh Hội',
    desc: 'Mở ngay bằng chứng sổ sách giả khi đối chất Công Thâu Nghiệt ở Hồi II.',
  },
  tea_free_dui: {
    id: 'tea_free_dui',
    name: 'Thẻ Khách Quý Đoài Trà',
    desc: 'Mỗi ngày được mời miễn phí 1 tuần trà thảo mộc tại Đoài Duyệt Trà Lâu.',
  },
  oarsman_stride: {
    id: 'oarsman_stride',
    name: 'Nhịp Chèo Thuận Thủy',
    desc: 'Giảm tiêu hao sức lực khi đi đò và khảo sát bến sông Huyền Hà.',
  },
  freeBoatTokens: {
    id: 'freeBoatTokens',
    name: 'Thẻ Qua Đò Miễn Phí',
    desc: 'Số lượt thuê thuyền miễn phí tại các bến đò Nam Môn và Huyền Hà.',
  },
  cure_voucher: {
    id: 'cure_voucher',
    name: 'Thẻ Thuốc Nghĩa Tình',
    desc: 'Đổi miễn phí 1 thang thảo dược hồi phục khi cơ thể nhiễm bệnh.',
  },
  relief_fund: {
    id: 'relief_fund',
    name: 'Công Đức Cứu Trợ Thợ Mỏ',
    desc: 'Tâm cảnh thanh thản giúp giảm một nửa thời gian tĩnh tọa khảo tâm ở Hồi IV.',
  },
  guild_shift_bonus: {
    id: 'guild_shift_bonus',
    name: 'Thẻ Thợ Quen Công Hội',
    desc: 'Tăng 10% tiền công mỗi tác vụ ca làm Công hội và việc gánh nước sau ca đầu tiên.',
  },
});

export const ACTS = deepFreeze([
  {
    id: 'act1',
    order: 1,
    title: 'Hồi I · Nhập Môn Sơn Môn',
    safeTitle: 'Hồi I · Nhập Môn Học Quán',
    summary: 'Định thân qua tứ trụ, phân biệt chính lý với lời đồn Cổng Nam và lập tâm ấn tại Am Vân Cốc.',
    safeSummary: 'Định thân qua lịch tiết khí, phân biệt chính lý với lời đồn Cổng Nam và lập tâm ấn tại Am Vân Cốc.',
    lead: 'Từ bậc thềm Sơn Môn bước lên Hậu Sơn, học cách đọc hoàn cảnh trước khi chọn con đường lập thân.',
    safeLead: 'Từ bậc thềm Học Quán bước lên Hậu Sơn, học cách đọc hoàn cảnh trước khi chọn con đường lập thân.',
    questIds: ['m01', 'm02', 'm03'],
  },
  {
    id: 'act2',
    order: 2,
    title: 'Hồi II · Bát Quái Nhân Gian',
    safeTitle: 'Hồi II · Bát Quái Nhân Gian',
    summary: 'Trải nghiệm tám phường Huyền Thành: rèn tay nghề, hộ tống đêm hội Ca Đài, vượt sông Huyền Hà và phá giải ngụy thuật Dương Trạch.',
    safeSummary: 'Trải nghiệm tám phường Huyền Thành: rèn tay nghề, hộ tống đêm hội Ca Đài, vượt sông Huyền Hà và chỉnh trang bố cục Dương Trạch.',
    lead: 'Học lý phải đi đôi với việc thật giữa phố chợ, bến đò và xưởng thợ.',
    safeLead: 'Học lý phải đi đôi với việc thật giữa phố chợ, bến đò và xưởng thợ.',
    questIds: ['m04', 'm05', 'm06', 'm07', 'm08'],
  },
  {
    id: 'act3',
    order: 3,
    title: 'Hồi III · Lập Nghiệp & Dưỡng Thân',
    safeTitle: 'Hồi III · Lập Nghiệp & Dưỡng Thân',
    summary: 'Gây dựng mái ấm mùa mưa Bến Nam, điều hòa ngũ tạng nơi Y Quán và cân phân công quá tại sân Càn Cung.',
    safeSummary: 'Gây dựng mái ấm mùa mưa Bến Nam, điều hòa nếp sống dưỡng sinh và thẩm định công tâm tại sân Càn Cung.',
    lead: 'Giữ thân khỏe, giữ nhà yên và giữ lòng ngay thẳng trước mọi biến động.',
    safeLead: 'Giữ thân khỏe, giữ nhà yên và giữ lòng ngay thẳng trước mọi biến động.',
    questIds: ['m09', 'm10', 'm11'],
  },
  {
    id: 'act4',
    order: 4,
    title: 'Hồi IV · Khảo Tâm & Bước Lên Mây',
    safeTitle: 'Hồi IV · Khảo Cổ Pháp & Bước Lên Mây',
    summary: 'Đi qua chín cổng chuyển giao đời người, tĩnh tọa đột phá đạo cơ rồi bước lên Vân Thang tới Thiên Bàn.',
    safeSummary: 'Ôn luyện cổ pháp tại hai điện tu học, tĩnh tọa đột phá đạo cơ rồi bước lên Vân Thang tới Thiên Bàn.',
    lead: 'Tâm cảnh vững vàng thì gió tầng cao chẳng làm chao đảo bước chân.',
    safeLead: 'Tâm cảnh vững vàng thì gió tầng cao chẳng làm chao đảo bước chân.',
    questIds: ['m12', 'm13'],
  },
  {
    id: 'act5',
    order: 5,
    title: 'Hồi V · Thiên Bàn & Cửu Trọng Thiên',
    safeTitle: 'Hồi V · Thiên Bàn & Cửu Trọng Thiên',
    summary: 'Vượt biển mây tứ đảo bằng Hạc Vân Đài, đăng đỉnh Tiên Phủ khắc Minh Văn Tâm Ấn rồi hạ sơn thưởng trà viên mãn.',
    safeSummary: 'Vượt biển mây tứ đảo bằng Hạc Vân Đài, đăng đỉnh Tiên Phủ khắc Minh Văn Tâm Ấn rồi hạ sơn thưởng trà viên mãn.',
    lead: 'Lên chín tầng mây nhìn thấu muôn dặm, lại về chốn nhân gian giữ một chén trà ấm.',
    safeLead: 'Lên chín tầng mây nhìn thấu muôn dặm, lại về chốn nhân gian giữ một chén trà ấm.',
    questIds: ['m14', 'm15'],
  },
]);

function evalSandboxVillaFallback(picks) {
  let s = 50;
  if (picks.altar === 'tua_vach_sau') s += 8;
  else if (picks.altar === 'doi_thang_cua' || picks.altar === 'quay_lung_cua') s -= 6;

  if (picks.bed === 'ke_sat_tuong_dong' || picks.bed === 'ke_sat_tuong_tay') s += 3;
  else if (picks.bed === 'doi_thang_cua') s -= 8;

  if (picks.mingtang === 'binh_phong_be_ca_bac') s += 24;
  else if (picks.mingtang === 'an_thu_cay_dong_den_nam') s += 19;
  else if (picks.mingtang === 'chan_giua_minh_duong') s -= 8;
  return s;
}

const RAW_MAIN_QUESTS = [
  {
    id: 'm01',
    actId: 'act1',
    order: 1,
    giverNpcId: 'van_coc',
    title: 'Khắc Trụ Định Thân',
    safeTitle: 'Khắc Trụ Định Thân',
    summary: 'Khảo sát Bàn Thầy và Bảng Lịch ở Sân Sơn Môn, tổng hợp nhịp sinh hoạt hợp hành rồi lên Am Vân Cốc bái kiến Thiền Sư Vân Cốc.',
    safeSummary: 'Khảo sát Bàn Thầy và Bảng Lịch ở Sân Học Quán, tổng hợp nhịp sinh hoạt hợp tiết khí rồi lên Am Vân Cốc bái kiến Thiền Sư Vân Cốc.',
    lead: 'Mỗi người bước qua cổng núi đều bắt đầu từ việc hiểu rõ khí chất và nhịp sinh hoạt của chính mình.',
    safeLead: 'Mỗi người bước qua cổng núi đều bắt đầu từ việc hiểu rõ khí chất và nhịp sinh hoạt của chính mình.',
    turnIn: { id: 'm01_turnin', label: 'Am Vân Cốc · Thiền Sư Vân Cốc', x: -52, y: 0, z: -156.4, r: 8, layer: 'mortal', station2D: 'lich' },
    clues: [
      { id: 'm01_chart', questId: 'm01', label: 'Khảo sát Bàn Thầy dựng khung tứ trụ', safeLabel: 'Khảo sát Bàn Thầy đọc khung lịch học', x: 0, y: 4, z: -8.1, r: 4, layer: 'mortal', station2D: 'thay' },
      { id: 'm01_almanac', questId: 'm01', label: 'Đọc Bảng Lịch Tiết Khí ngoài sân', safeLabel: 'Đọc Bảng Lịch Tiết Khí ngoài sân', x: 37.44, y: 0, z: 40, r: 4, layer: 'mortal', station2D: 'lich' },
    ],
    puzzle: {
      type: 'constraint',
      flagKey: 'm01_puzzle_done',
      title: 'Tổng Hợp Khí Chất & Nhịp Sinh Hoạt',
      prompt: 'Chọn hướng điều hòa khí lực và nếp sinh hoạt tương hỗ lúc nhập môn.',
      spec: {
        slots: {
          focus: ['thuan_dung', 'bo_hy', 'ep_qua_muc'],
          routine: ['tra_tinh', 'lao_tac_dieu_do', 'bo_bua_voi_vang'],
        },
        optionLabels: {
          thuan_dung: 'Thuận theo hành chủ đạo và tiết khí hiện tại',
          bo_hy: 'Bồi đắp hành tương sinh trợ lực nhẹ nhàng',
          ep_qua_muc: 'Cưỡng ép thức trắng đêm bất chấp thể trạng',
          tra_tinh: 'Thưởng trà tĩnh tâm và đọc kỹ lịch ngày',
          lao_tac_dieu_do: 'Vận động vừa sức kết hợp giữ bữa điều độ',
          bo_bua_voi_vang: 'Nhịn ăn vội vã mong có kết quả tức thì',
        },
        rules: [
          {
            id: 'r_m01_no_overforce',
            check: (picks) => picks.focus !== 'ep_qua_muc',
            reasonVi: 'Cưỡng ép thức khuya ngược nhịp sinh học làm hao tổn tinh thần, trái nguyên tắc nhập môn.',
          },
          {
            id: 'r_m01_no_skip_meal',
            check: (picks) => picks.routine !== 'bo_bua_voi_vang',
            reasonVi: 'Nhịn ăn vội vã khiến khí lực suy giảm, chưa vững gốc thân thể đã vội bàn chuyện xa.',
          },
        ],
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Luận tiết khí và xoay La Bàn Đài',
        safeLabel: 'Đối chiếu tiết khí và xoay La Bàn Đài',
        costDong: 0,
        reward: { pk: pk(20), dong: dong(15), amDuc: 0, perk: 'vancoc_case_hint', echo: 'm01_chinh_phap' },
        steps: [
          { id: 'm01_cp_clues', label: 'Khảo sát Bàn Thầy và Bảng Lịch', cond: { if3D: { op: 'all', items: [{ op: 'inspected', id: 'm01_chart' }, { op: 'inspected', id: 'm01_almanac' }] }, else: { op: 'lichToday' } } },
          { id: 'm01_cp_puzzle', label: 'Giải bài tổng hợp khí chất và nếp sinh hoạt', cond: { op: 'flag', key: 'm01_puzzle_done' } },
          { id: 'm01_cp_compass', label: 'Xoay định hướng tại La Bàn Đài', cond: { op: 'compassViewed' } },
        ],
      },
      thuc_nghe: {
        label: 'Dâng trầm hương và lao tác điều độ',
        safeLabel: 'Đốt trầm hương và lao tác điều độ',
        costDong: 0,
        reward: { pk: pk(12), dong: dong(35), amDuc: 0, perk: null, echo: 'm01_thuc_nghe' },
        steps: [
          { id: 'm01_tn_incense', label: 'Thắp một nén trầm hương định tâm', cond: { op: 'incenseToday' } },
          { id: 'm01_tn_almanac', label: 'Xem Bảng Lịch ngoài sân', cond: { if3D: { op: 'inspected', id: 'm01_almanac' }, else: { op: 'lichToday' } } },
          { id: 'm01_tn_work', label: 'Gánh 1 chuyến nước tại Giếng Đông hoặc dùng 1 bữa cơm nóng', cond: { op: 'any', items: [{ op: 'delta', questId: 'm01', field: 'waterCarries', min: 1 }, { op: 'delta', questId: 'm01', field: 'earnedDong', min: 10 }, { op: 'mealsTodayGte', min: 1 }] } },
        ],
      },
      quyen_bien: {
        label: 'Thưởng trà làm quen và ghé Tàng Y Các',
        safeLabel: 'Thưởng trà làm quen và ghé Tàng Y Các',
        costDong: 0,
        reward: { pk: pk(15), dong: dong(20), amDuc: 0, perk: null, flagGrant: 'm01_tea_voucher', echo: 'm01_quyen_bien' },
        steps: [
          { id: 'm01_qb_tea', label: 'Ngồi thưởng trà thêm ít nhất 1 phút tại Trà Thất', cond: { op: 'delta', questId: 'm01', field: 'teaMin', min: 1 } },
          { id: 'm01_qb_tangy', label: 'Ghé thăm Tàng Y Các hoặc khảo sát Bàn Thầy', cond: { if3D: { op: 'any', items: [{ op: 'visited', id: 'tangy' }, { op: 'inspected', id: 'm01_chart' }] }, else: { op: 'visited', id: 'tangy' } } },
        ],
      },
    },
  },
  {
    id: 'm02',
    actId: 'act1',
    order: 2,
    giverNpcId: 'dinh_menh_hoi',
    title: 'Lời Đồn Cổng Nam',
    safeTitle: 'Lời Đồn Cổng Nam',
    summary: 'Thu thập truyền đơn ngoài Cổng Nam, bóc tách nguyên nhân thực tế khỏi lời phao tin trục lợi của Định Mệnh Hội.',
    safeSummary: 'Thu thập truyền đơn ngoài Cổng Nam, bóc tách nguyên nhân thực tế khỏi lời phao tin trục lợi ngoài phố.',
    lead: 'Đám đông ngoài Cổng Nam đang xôn xao vì những tờ giấy rao bán sáp niêm giá cao.',
    safeLead: 'Đám đông ngoài Cổng Nam đang xôn xao vì những tờ giấy rao bán sáp niêm giá cao.',
    turnIn: { id: 'm02_turnin', label: 'Sân Ngoài Cổng Nam', x: 10, y: 0, z: 96, r: 8, layer: 'mortal', station2D: 'an0' },
    clues: [
      { id: 'm02_leaf_1', questId: 'm02', label: 'Tờ ghi chép tiết khí giao mùa ở trụ cổng Đông', x: 14, y: 0, z: 92, r: 4, layer: 'mortal', station2D: 'lich' },
      { id: 'm02_leaf_2', questId: 'm02', label: 'Sổ tay chuẩn bị hàng hóa của người đi buôn sớm', x: 6, y: 0, z: 94, r: 4, layer: 'mortal', station2D: 'an0' },
      { id: 'm02_leaf_3', questId: 'm02', label: 'Tờ rao bán lễ sáp năm lượng bạc', x: 10, y: 0, z: 99, r: 4, layer: 'mortal', station2D: 'an0' },
    ],
    puzzle: {
      type: 'evidence',
      flagKey: 'm02_puzzle_done',
      title: 'Thẩm Định Truyền Đơn Cổng Nam',
      prompt: 'Chọn đúng các chứng cứ thực tế giải thích sự việc và loại bỏ các lời rao trục lợi.',
      spec: {
        poolIds: ['m02_leaf_1', 'm02_leaf_2', 'm02_leaf_3', 'm02_rumor_panic'],
        required: ['m02_leaf_1', 'm02_leaf_2'],
        reject: ['m02_leaf_3', 'm02_rumor_panic'],
        optionLabels: {
          m02_leaf_1: 'Ghi chép tiết khí giao mùa: sương lạnh làm người gánh hàng sớm dễ mỏi sức',
          m02_leaf_2: 'Sổ tay người học nghề: chằng buộc kỹ và lùi giờ khởi hành giúp chuyến đi an toàn',
          m02_leaf_3: 'Tờ rao bán phù sáp năm lượng bạc kèm lời dọa số phận bất biến',
          m02_rumor_panic: 'Lời truyền miệng thiếu căn cứ rằng ai bước qua cổng hướng Nam đều gặp xui rủi',
        },
        reasonsById: {
          m02_leaf_3: 'Tờ rao bán lễ vật giá cao dùng nỗi sợ để thu tiền, không phải nguyên nhân thực tế.',
          m02_rumor_panic: 'Lời đồn truyền miệng gom chung mọi người mà bỏ qua thời tiết và sự chuẩn bị riêng.',
        },
        missingHintVi: 'Cần chọn đủ hai chứng cứ thực tế về tiết khí giao mùa và sự chuẩn bị của người đi đường.',
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Vạch rõ mâu thuẫn bằng chứng cứ và hồ sơ thực tế',
        safeLabel: 'Vạch rõ mâu thuẫn bằng chứng cứ và lịch tiết khí',
        costDong: 0,
        reward: { pk: pk(25), dong: dong(25), amDuc: 0, perk: null, echo: 'dmh_repelled_chinh_phap' },
        steps: [
          { id: 'm02_cp_clues', label: 'Khảo sát các tờ truyền đơn quanh Cổng Nam', cond: { if3D: { op: 'all', items: [{ op: 'inspected', id: 'm02_leaf_1' }, { op: 'inspected', id: 'm02_leaf_2' }] }, else: { op: 'lichToday' } } },
          { id: 'm02_cp_ev', label: 'Hoàn thành thẩm định chứng cứ truyền đơn', cond: { op: 'flag', key: 'm02_puzzle_done' } },
          { id: 'm02_cp_case', label: 'Giải 1 hồ sơ khách hoặc đối chiếu Bảng Lịch cùng La Bàn', cond: { ifDivination: { op: 'any', items: [{ op: 'delta', questId: 'm02', field: 'casesTotal', min: 1 }, { op: 'all', items: [{ op: 'lichToday' }, { op: 'compassViewed' }] }] }, else: { op: 'all', items: [{ op: 'lichToday' }, { op: 'compassViewed' }] } } },
        ],
      },
      thuc_nghe: {
        label: 'Lao động chân chính chứng minh sức người làm chủ cuộc sống',
        safeLabel: 'Lao động chân chính chứng minh sức người làm chủ cuộc sống',
        costDong: 0,
        reward: { pk: pk(15), dong: dong(50), amDuc: 0, perk: null, echo: 'dmh_repelled_thuc_nghe' },
        steps: [
          { id: 'm02_tn_clue', label: 'Đọc ghi chép tiết khí tại Cổng Nam', cond: { if3D: { op: 'inspected', id: 'm02_leaf_1' }, else: { op: 'lichToday' } } },
          { id: 'm02_tn_earn', label: 'Tự tay kiếm thêm ít nhất 15 đồng từ công việc lương thiện', cond: { op: 'delta', questId: 'm02', field: 'earnedDong', min: 15 } },
          { id: 'm02_tn_vitals', label: 'Giữ độ No và Tỉnh từ 50 trở lên', cond: { op: 'vitalsAtLeast', full: 50, wake: 50 } },
        ],
      },
      quyen_bien: {
        label: 'Mời trà trấn an bà con, thu giữ ấn sáp mật làm bằng chứng',
        safeLabel: 'Mời trà trấn an bà con, thu giữ ấn sáp mật làm bằng chứng',
        costDong: 0,
        reward: { pk: pk(18), dong: dong(25), amDuc: 0, perk: 'dmh_wax_seal', echo: 'dmh_repelled_quyen_bien' },
        steps: [
          { id: 'm02_qb_clue', label: 'Thu thập tờ rao ấn sáp ngoài Cổng Nam', cond: { if3D: { op: 'inspected', id: 'm02_leaf_3' }, else: { op: 'flag', key: 'm02_puzzle_done' } } },
          { id: 'm02_qb_ev', label: 'Phân định rõ chứng cứ thật giả cho đám đông', cond: { op: 'flag', key: 'm02_puzzle_done' } },
          { id: 'm02_qb_tea', label: 'Thưởng trà hoặc mời nước ấm giải tỏa căng thẳng', cond: { op: 'any', items: [{ op: 'delta', questId: 'm02', field: 'teaMin', min: 1 }, { op: 'delta', questId: 'm02', field: 'spentDong', min: 2 }] } },
        ],
      },
    },
  },
  {
    id: 'm03',
    actId: 'act1',
    order: 3,
    giverNpcId: 'van_coc',
    title: 'Vấn Đạo Am Vân Cốc',
    safeTitle: 'Vấn Đạo Am Vân Cốc',
    summary: 'Đối thoại giữa Thiền Sư Vân Cốc và Khổng Tiên Sinh trên Hậu Sơn, suy ngẫm công án cổ học và chọn tâm thế hành đạo.',
    safeSummary: 'Đối thoại giữa Thiền Sư Vân Cốc và Khổng Tiên Sinh trên Hậu Sơn, suy ngẫm công án cổ học và chọn tâm thế hành đạo.',
    lead: 'Khổng Tiên Sinh đọc sách rất chuẩn, nhưng Vân Cốc hỏi: nếu tự mình đổi nếp sống thì kết cục có đổi chăng?',
    safeLead: 'Khổng Tiên Sinh đọc sách rất chuẩn, nhưng Vân Cốc hỏi: nếu tự mình đổi nếp sống thì kết cục có đổi chăng?',
    turnIn: { id: 'm03_turnin', label: 'Am Vân Cốc · Thiền Sư Vân Cốc', x: -52, y: 0, z: -156.4, r: 8, layer: 'mortal', station2D: 'tra' },
    clues: [
      { id: 'm03_stele', questId: 'm03', label: 'Bia đá khắc lời dạy Liễu Phàm trước Am Vân Cốc', x: -52, y: 0, z: -156.4, r: 5, layer: 'mortal', station2D: 'tra' },
      { id: 'm03_scroll', questId: 'm03', label: 'Án thư thẻ tre của Khổng Tiên Sinh', x: -49.8, y: 0, z: -150.1, r: 5, layer: 'mortal', station2D: 'lich' },
    ],
    puzzle: {
      type: 'constraint',
      flagKey: 'm03_puzzle_done',
      title: 'Đối Chiếu Công Án & Tâm Thế Lập Thân',
      prompt: 'Chọn cách kiểm chứng lời luận giải cổ thư và cách thực hành việc nghĩa ngoài đời.',
      spec: {
        slots: {
          reading: ['doi_chieu_hai_nguon', 'xet_hoan_canh_thuc', 'chap_nhan_phan_ghep'],
          action: ['viec_thien_am_tham', 'ren_nghe_giu_tin', 'mua_danh_khoe_phuoc'],
        },
        optionLabels: {
          doi_chieu_hai_nguon: 'Đặt nguyên bản cổ pháp cạnh bảng phân tích để tìm chỗ lệch',
          xet_hoan_canh_thuc: 'Gắn từng nhận định với bối cảnh và nỗ lực thật của đương sự',
          chap_nhan_phan_ghep: 'Tin ngay lời phán ghép từ hồ sơ người khác không cần kiểm lại',
          viec_thien_am_tham: 'Làm việc nghĩa âm thầm vừa sức, không kể công',
          ren_nghe_giu_tin: 'Lấy chữ tín và tay nghề bền bỉ giúp người quanh mình',
          mua_danh_khoe_phuoc: 'Phô trương lễ lớn chỉ để đổi lấy tiếng khen trước mặt',
        },
        rules: [
          {
            id: 'r_m03_gr5',
            check: (picks) => picks.reading !== 'chap_nhan_phan_ghep',
            reasonVi: 'Chấp nhận lời phán ghép thiếu đối chiếu nguyên bản sẽ rơi vào ngụy biện tiền đề sai.',
          },
          {
            id: 'r_m03_sincere',
            check: (picks) => picks.action !== 'mua_danh_khoe_phuoc',
            reasonVi: 'Việc lành làm để phô trương mua tiếng khen thì đánh mất cái gốc chân thành nơi Am Vân Cốc.',
          },
        ],
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Nghiền ngẫm Án Cổ và đối chiếu hai góc nhìn trên bàn đá',
        safeLabel: 'Nghiền ngẫm Án Cổ và đối chiếu hai góc nhìn trên bàn đá',
        costDong: 0,
        reward: { pk: pk(30), dong: dong(35), amDuc: 0, perk: null, echo: 'vancoc_vow_chinh_phap' },
        steps: [
          { id: 'm03_cp_stele', label: 'Đọc bia đá trước Am Vân Cốc', cond: { if3D: { op: 'inspected', id: 'm03_stele' }, else: { op: 'visited', id: 'tra' } } },
          { id: 'm03_cp_study', label: 'Vượt 1 bộ Án Cổ hoặc giải bài đối chiếu công án', cond: { op: 'any', items: [{ op: 'delta', questId: 'm03', field: 'classicalCount', min: 1 }, { op: 'flag', key: 'm03_puzzle_done' }] } },
        ],
      },
      thuc_nghe: {
        label: 'Lao động kiếm 20 đồng và góp gạo nghĩa tình ẩn danh',
        safeLabel: 'Lao động kiếm 20 đồng và góp gạo nghĩa tình ẩn danh',
        costDong: 0,
        reward: { pk: pk(18), dong: dong(60), amDuc: 0.5, perk: null, echo: 'vancoc_vow_thuc_nghe' },
        steps: [
          { id: 'm03_tn_scroll', label: 'Xem án thư của Khổng Tiên Sinh', cond: { if3D: { op: 'inspected', id: 'm03_scroll' }, else: { op: 'lichToday' } } },
          { id: 'm03_tn_earn', label: 'Tự tay kiếm thêm ít nhất 20 đồng', cond: { op: 'delta', questId: 'm03', field: 'earnedDong', min: 20 } },
          { id: 'm03_tn_merit', label: 'Thực hiện 1 việc thiện ẩn danh hoặc góp Hòm Gạo Nghĩa Tình', cond: { op: 'any', items: [{ op: 'delta', questId: 'm03', field: 'meritScore', min: 0.5 }, { op: 'flag', key: 'm03_charity_box' }] } },
        ],
      },
      quyen_bien: {
        label: 'Tĩnh tọa 30 giây tại hiên trà và dung hợp hai triết lý',
        safeLabel: 'Tĩnh tọa 30 giây tại hiên trà và dung hợp hai triết lý',
        costDong: 0,
        reward: { pk: pk(22), dong: dong(40), amDuc: 0, perk: null, echo: 'vancoc_vow_quyen_bien' },
        steps: [
          { id: 'm03_qb_stele', label: 'Khảo sát bia đá Am Vân Cốc', cond: { if3D: { op: 'inspected', id: 'm03_stele' }, else: { op: 'visited', id: 'tra' } } },
          { id: 'm03_qb_sit', label: 'Tĩnh tọa tích lũy thêm 30 giây trên bồ đoàn hoặc ghế trà', cond: { op: 'delta', questId: 'm03', field: 'sitTotalSecs', min: 30 } },
          { id: 'm03_qb_puzzle', label: 'Hoàn thành đối chiếu công án dung hợp', cond: { op: 'flag', key: 'm03_puzzle_done' } },
        ],
      },
    },
  },
  {
    id: 'm04',
    actId: 'act2',
    order: 4,
    giverNpcId: 'khong_tiensinh',
    title: 'Thuận Khí Lập Thân',
    safeTitle: 'Thuận Khí Lập Thân',
    summary: 'Xuống các đại lộ Bát Quái Thành khảo sát nhịp nghề theo canh giờ và nhận công việc đầu tay cùng người học việc An.',
    safeSummary: 'Xuống các đại lộ Bát Quái Thành khảo sát nhịp nghề theo canh giờ và nhận công việc đầu tay cùng người học việc An.',
    lead: 'Ra khỏi cổng quán là tám đại lộ rộn ràng tiếng búa, tiếng chèo và khói bếp sớm.',
    safeLead: 'Ra khỏi cổng quán là tám đại lộ rộn ràng tiếng búa, tiếng chèo và khói bếp sớm.',
    turnIn: { id: 'm04_turnin', label: 'Hậu Sơn · Khổng Tiên Sinh', x: -49.8, y: 0, z: -150.1, r: 8, layer: 'mortal', station2D: 'compass' },
    clues: [
      { id: 'm04_ward_board', questId: 'm04', label: 'Bảng niêm yết mùa vụ và ca thợ ở đầu phường', x: -68, y: 0, z: 68, r: 5, layer: 'mortal', station2D: 'compass' },
      { id: 'm04_ward_rumor', questId: 'm04', label: 'Quầy hàng phố chợ hỏi thăm nhu cầu dân bản địa', x: 0, y: 0, z: 128, r: 5, layer: 'mortal', station2D: 'lich' },
    ],
    puzzle: {
      type: 'constraint',
      flagKey: 'm04_puzzle_done',
      title: 'Chọn Nhịp Ca Thợ & Quy Tắc Vào Việc',
      prompt: 'Ghép khung giờ nhận việc với phương pháp chuẩn bị phù hợp để giữ trọn chữ tín.',
      spec: {
        slots: {
          shift_window: ['sang_som', 'chieu_on_dinh', 'khuya_kiet_suc'],
          work_style: ['dung_dinh_muc', 'kiem_mau_truoc', 'lam_au_lay_nhanh'],
        },
        optionLabels: {
          sang_som: 'Khung giờ sáng sớm tinh thần minh mẫn',
          chieu_on_dinh: 'Khung giờ chiều mát nhịp sức ổn định',
          khuya_kiet_suc: 'Nhận dồn ca lúc nửa đêm khi sức lực cạn kiệt',
          dung_dinh_muc: 'Cân chia đúng định mức trên phiếu trước khi làm',
          kiem_mau_truoc: 'Thử mẫu mẻ đầu và đối chiếu dấu hiệu thực tế',
          lam_au_lay_nhanh: 'Bỏ qua khâu kiểm nhãn để giao hàng lấy số lượng',
        },
        rules: [
          {
            id: 'r_m04_rest',
            check: (picks) => picks.shift_window !== 'khuya_kiet_suc',
            reasonVi: 'Nhận ca dồn lúc đêm khuya khi tinh thần cạn kiệt dễ gây sai sót và hại sức khỏe.',
          },
          {
            id: 'r_m04_honest',
            check: (picks) => picks.work_style !== 'lam_au_lay_nhanh',
            reasonVi: 'Làm ẩu bỏ qua bước kiểm nhãn sẽ đánh mất chữ tín ngay buổi đầu lập nghiệp.',
          },
        ],
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Khảo sát canh giờ hợp hành và hoàn tất bài toán định hướng nghề',
        safeLabel: 'Khảo sát canh giờ tiết khí và hoàn tất bài toán định hướng nghề',
        costDong: 0,
        reward: { pk: pk(25), dong: dong(40), amDuc: 0, perk: null, echo: 'm04_chinh_phap' },
        steps: [
          { id: 'm04_cp_board', label: 'Đọc bảng mùa vụ và ca thợ đầu phường', cond: { if3D: { op: 'inspected', id: 'm04_ward_board' }, else: { op: 'compassViewed' } } },
          { id: 'm04_cp_puzzle', label: 'Hoàn thành bài ghép khung giờ và quy tắc vào việc', cond: { op: 'flag', key: 'm04_puzzle_done' } },
          { id: 'm04_cp_align', label: 'Hoàn thành việc hợp canh giờ, giải 1 bàn sảnh nghề hoặc đọc Bảng Lịch', cond: { ifDivination: { op: 'any', items: [{ op: 'fateDoneToday' }, { op: 'delta', questId: 'm04', field: 'deskCount', min: 1 }, { op: 'lichToday' }] }, else: { op: 'all', items: [{ op: 'lichToday' }, { op: 'compassViewed' }] } } },
        ],
      },
      thuc_nghe: {
        label: 'Bắt tay hoàn thành ca Công hội hoặc đơn Chân Nghề đầu tiên',
        safeLabel: 'Bắt tay hoàn thành ca Công hội hoặc đơn Chân Nghề đầu tiên',
        costDong: 0,
        reward: { pk: pk(16), dong: dong(70), amDuc: 0, perk: 'guild_shift_bonus', echo: 'm04_thuc_nghe' },
        steps: [
          { id: 'm04_tn_board', label: 'Khảo sát bảng ca thợ đầu phường', cond: { if3D: { op: 'inspected', id: 'm04_ward_board' }, else: { op: 'flag', key: 'm04_puzzle_done' } } },
          { id: 'm04_tn_shift', label: 'Hoàn tất 1 ca Công hội, 1 đơn Chân Nghề hoặc kiếm thêm 25 đồng', cond: { op: 'any', items: [{ op: 'guildShiftsGte', min: 1 }, { op: 'careerTotalGte', min: 1 }, { op: 'delta', questId: 'm04', field: 'earnedDong', min: 25 }] } },
        ],
      },
      quyen_bien: {
        label: 'Hỏi thăm dân phố chợ và sắm vật dụng sinh hoạt thiết yếu',
        safeLabel: 'Hỏi thăm dân phố chợ và sắm vật dụng sinh hoạt thiết yếu',
        costDong: 0,
        reward: { pk: pk(20), dong: dong(45), amDuc: 0, perk: null, echo: 'm04_quyen_bien' },
        steps: [
          { id: 'm04_qb_rumor', label: 'Hỏi thăm nhu cầu dân bản địa tại phố chợ', cond: { if3D: { op: 'inspected', id: 'm04_ward_rumor' }, else: { op: 'flag', key: 'm04_puzzle_done' } } },
          { id: 'm04_qb_shop', label: 'Chi tiêu ít nhất 15 đồng mua vật dụng hoặc có 1 món đồ trong túi nhà', cond: { op: 'any', items: [{ op: 'delta', questId: 'm04', field: 'spentDong', min: 15 }, { op: 'homeInvGte', min: 1 }] } },
        ],
      },
    },
  },
  {
    id: 'm05',
    actId: 'act2',
    order: 5,
    giverNpcId: 'khong_tiensinh',
    title: 'Bàn Tay Giữ Chữ Tín',
    safeTitle: 'Bàn Tay Giữ Chữ Tín',
    summary: 'Kết nối bốn xưởng Chân Nghề từ Xưởng Mộc Đan Hà, Dịch Trạm Bến Nam tới Thư Phường và Quầy Đối Soát Nha Môn.',
    safeSummary: 'Kết nối bốn xưởng Chân Nghề từ Xưởng Mộc Đan Hà, Dịch Trạm Bến Nam tới Thư Phường và Quầy Đối Soát Nha Môn.',
    lead: 'Chữ tín không nằm trên lời hứa suông mà nằm ở từng mộng ghế khít, từng kiện gốm nguyên và từng dấu mực minh bạch.',
    safeLead: 'Chữ tín không nằm trên lời hứa suông mà nằm ở từng mộng ghế khít, từng kiện gốm nguyên và từng dấu mực minh bạch.',
    turnIn: { id: 'm05_turnin', label: 'Dịch Trạm Bến Nam', x: -158.1, y: 0, z: 1298.2, r: 8, layer: 'mortal', station2D: 'lich' },
    clues: [
      { id: 'm05_craft_log', questId: 'm05', label: 'Sổ đối soát giao nhận tại Dịch Trạm Bến Nam', x: -158.1, y: 0, z: 1298.2, r: 5, layer: 'mortal', station2D: 'lich' },
      { id: 'm05_joint_gauge', questId: 'm05', label: 'Thước đo khe mộng gỗ và phiếu bọc lót kiện hàng', x: -154, y: 0, z: 1295, r: 5, layer: 'mortal', station2D: 'lich' },
    ],
    puzzle: {
      type: 'evidence',
      flagKey: 'm05_puzzle_done',
      title: 'Đối Soát Hồ Sơ Hư Hỏng & Chứng Từ Xưởng',
      prompt: 'Chọn đúng căn cứ kỹ thuật giải quyết sự cố tại xưởng và bác bỏ lời đổ lỗi mơ hồ.',
      spec: {
        poolIds: ['m05_craft_log', 'm05_joint_gauge', 'm05_weather_blame'],
        required: ['m05_craft_log', 'm05_joint_gauge'],
        reject: ['m05_weather_blame'],
        optionLabels: {
          m05_craft_log: 'Phiếu đối soát kiện 17 chỉ ra hai màu mực là do chép lại giấy ướt sau mưa đêm, tồn kho nhận đúng một lần',
          m05_joint_gauge: 'Thước khe mộng gỗ xác nhận chân ghế sau thấp hơn vạch chuẩn cần chêm chốt tháo lắp được',
          m05_weather_blame: 'Quy kết hàng hỏng và lệch sổ là vì xuất hành nhầm giờ mà bỏ qua việc kiểm thước mộng và sổ kho',
        },
        reasonsById: {
          m05_weather_blame: 'Đổ lỗi mơ hồ cho giờ giấc không sửa được mộng ghế lỏng cũng không làm rõ chứng từ kho.',
        },
        missingHintVi: 'Cần chọn đủ biên bản đối soát phiếu kho và kết quả đo thước mộng gỗ tại xưởng.',
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Hoàn thành đối chiếu dị bản (Q06) hoặc chứng từ hai dấu mực (Q08)',
        safeLabel: 'Hoàn thành đối chiếu dị bản (Q06) hoặc chứng từ hai dấu mực (Q08)',
        costDong: 0,
        reward: { pk: pk(30), dong: dong(50), amDuc: 0, perk: null, echo: 'm05_chinh_phap' },
        steps: [
          { id: 'm05_cp_log', label: 'Khảo sát sổ giao nhận tại Dịch Trạm Bến Nam', cond: { if3D: { op: 'inspected', id: 'm05_craft_log' }, else: { op: 'lichToday' } } },
          { id: 'm05_cp_doc', label: 'Hoàn tất đơn Q06/Q08 hoặc vượt thẩm định chứng từ xưởng', cond: { if3D: { op: 'any', items: [{ op: 'careerDoneAny', ids: ['q06', 'q08'] }, { op: 'all', items: [{ op: 'flag', key: 'm05_puzzle_done' }, { op: 'any', items: [{ op: 'delta', questId: 'm05', field: 'deskCount', min: 1 }, { op: 'lichToday' }] }] }] }, else: { op: 'all', items: [{ op: 'flag', key: 'm05_puzzle_done' }, { op: 'lichToday' }] } } },
        ],
      },
      thuc_nghe: {
        label: 'Rèn tay nghề qua các đơn Bếp Mỏ, Mộc Đan Hà và Giao Nhận (Q01..Q05)',
        safeLabel: 'Rèn tay nghề qua các đơn Bếp Mỏ, Mộc Đan Hà và Giao Nhận (Q01..Q05)',
        costDong: 0,
        reward: { pk: pk(18), dong: dong(85), amDuc: 0, perk: null, echo: 'm05_thuc_nghe' },
        steps: [
          { id: 'm05_tn_log', label: 'Khảo sát sổ giao nhận tại Dịch Trạm', cond: { if3D: { op: 'inspected', id: 'm05_craft_log' }, else: { op: 'lichToday' } } },
          { id: 'm05_tn_craft', label: 'Hoàn thành từ 2 đơn trong Q01..Q05 (hoặc kiếm 35 đồng kèm đối soát xưởng)', cond: { if3D: { op: 'any', items: [{ op: 'careerDoneCountIn', ids: ['q01', 'q02', 'q03', 'q04', 'q05'], min: 2 }, { op: 'all', items: [{ op: 'delta', questId: 'm05', field: 'earnedDong', min: 35 }, { op: 'flag', key: 'm05_puzzle_done' }] }] }, else: { op: 'all', items: [{ op: 'delta', questId: 'm05', field: 'earnedDong', min: 35 }, { op: 'flag', key: 'm05_puzzle_done' }] } } },
        ],
      },
      quyen_bien: {
        label: 'Phối hợp tay nghề Bách Nghệ và nghiệm thu mộng gỗ tháo lắp',
        safeLabel: 'Phối hợp tay nghề Bách Nghệ và nghiệm thu mộng gỗ tháo lắp',
        costDong: 0,
        reward: { pk: pk(22), dong: dong(60), amDuc: 0, perk: null, echo: 'm05_quyen_bien' },
        steps: [
          { id: 'm05_qb_gauge', label: 'Kiểm tra thước mộng gỗ tại trạm', cond: { if3D: { op: 'inspected', id: 'm05_joint_gauge' }, else: { op: 'flag', key: 'm05_puzzle_done' } } },
          { id: 'm05_qb_career', label: 'Hoàn thành ít nhất 1 đơn Chân Nghề hoặc đối soát chứng từ', cond: { op: 'any', items: [{ op: 'careerTotalGte', min: 1 }, { op: 'flag', key: 'm05_puzzle_done' }] } },
          { id: 'm05_qb_skill', label: 'Mở pháp môn Bách Nghệ tầng 1 hoặc kiếm thêm 25 đồng', cond: { op: 'any', items: [{ op: 'phapTierGte', id: 'bachnghe', min: 1 }, { op: 'delta', questId: 'm05', field: 'earnedDong', min: 25 }] } },
        ],
      },
    },
  },
  {
    id: 'm06',
    actId: 'act2',
    order: 6,
    giverNpcId: 'khong_tiensinh',
    title: 'Đêm Hội Ca Đài Đoài Trạch',
    safeTitle: 'Đêm Hội Ca Đài Đoài Trạch',
    summary: 'Hộ tống Cầm Sư Bạch Vân từ cửa Đoài Duyệt Trà Lâu ra Sân Ca Đài, chỉnh ánh đèn cánh gà và tổ chức đêm diễn Q07.',
    safeSummary: 'Hộ tống Cầm Sư Bạch Vân từ cửa Đoài Duyệt Trà Lâu ra Sân Ca Đài, chỉnh ánh đèn cánh gà và tổ chức đêm diễn Q07.',
    lead: 'Khán giả hàng ghế cuối Ca Đài cần thấy rõ cử chỉ tay người diễn mà không bị đèn rọi chói mắt.',
    safeLead: 'Khán giả hàng ghế cuối Ca Đài cần thấy rõ cử chỉ tay người diễn mà không bị đèn rọi chói mắt.',
    turnIn: { id: 'm06_turnin', label: 'Sân Ca Đài Đoài Trạch', x: -120, y: 0, z: 10.8, r: 8, layer: 'mortal', station2D: 'tra' },
    escort: {
      id: 'm06_escort_cam_su',
      npcName: 'Cầm Sư Bạch Vân',
      from: { x: -124, y: 0, z: 20.5 },
      to: { x: -120, y: 0, z: 10.8 },
      clueOnArrive: 'm06_escort_done',
    },
    clues: [
      { id: 'm06_stage_check', questId: 'm06', label: 'Kiểm góc đèn cánh gà và tầm nhìn hàng ghế cuối Ca Đài', x: -120, y: 0, z: 10.8, r: 5, layer: 'mortal', station2D: 'tra' },
      { id: 'm06_escort_done', questId: 'm06', label: 'Đón và hộ tống Cầm Sư từ cửa Đoài Duyệt Trà Lâu tới sân khấu', x: -124, y: 0, z: 20.5, r: 5, layer: 'mortal', station2D: 'tra' },
    ],
    puzzle: {
      type: 'constraint',
      flagKey: 'm06_puzzle_done',
      title: 'Bố Trí Ánh Đèn & Tín Hiệu Chuyển Cảnh Ca Đài',
      prompt: 'Chọn góc đặt đèn và cách ra hiệu chuyển vai sao cho hàng ghế cuối nhìn rõ mà không chói.',
      spec: {
        slots: {
          lighting: ['den_lech_canh', 'den_hau_diu', 'den_roi_thang_khan_gia'],
          stage_cue: ['dau_tay_ro', 'the_so_thu_tu', 'doi_ao_giua_san'],
        },
        optionLabels: {
          den_lech_canh: 'Đặt đèn lệch bên cánh gà soi rõ mặt và tay diễn viên',
          den_hau_diu: 'Kết hợp đèn viền dịu giữ chiều sâu năm cảnh diễn',
          den_roi_thang_khan_gia: 'Rọi thẳng chùm đèn gắt về phía hàng ghế khán giả',
          dau_tay_ro: 'Dùng tín hiệu bàn tay lớn đã tập sẵn với người phụ diễn',
          the_so_thu_tu: 'Xếp năm thẻ đánh số kèm lối đổi vai bên cánh gà',
          doi_ao_giua_san: 'Đổi phục trang ngay giữa vùng sáng trung tâm sân khấu',
        },
        rules: [
          {
            id: 'r_m06_glare',
            check: (picks) => picks.lighting !== 'den_roi_thang_khan_gia',
            reasonVi: 'Đèn rọi thẳng về phía người xem gây lóa mắt, làm hàng ghế cuối không đọc được động tác.',
          },
          {
            id: 'r_m06_wing',
            check: (picks) => picks.stage_cue !== 'doi_ao_giua_san',
            reasonVi: 'Đổi áo ngay giữa sân khấu làm đứt mạch vở diễn và che khuất bạn diễn.',
          },
        ],
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Dàn dựng chuẩn ánh sáng và tín hiệu sân khấu Ca Đài (Q07)',
        safeLabel: 'Dàn dựng chuẩn ánh sáng và tín hiệu sân khấu Ca Đài (Q07)',
        costDong: 0,
        reward: { pk: pk(35), dong: dong(65), amDuc: 0, perk: null, echo: 'm06_chinh_phap' },
        steps: [
          { id: 'm06_cp_stage', label: 'Khảo sát tầm nhìn và góc đèn tại Sân Ca Đài', cond: { if3D: { op: 'inspected', id: 'm06_stage_check' }, else: { op: 'visited', id: 'tra' } } },
          { id: 'm06_cp_q07', label: 'Đạt chuẩn sân khấu Q07 hoặc hoàn tất sơ đồ ánh sáng Ca Đài', cond: { if3D: { op: 'any', items: [{ op: 'careerOutcomeAny', keys: ['side-lit-stage', 'hand-cue-stage'] }, { op: 'careerDoneAny', ids: ['q07'] }, { op: 'flag', key: 'm06_puzzle_done' }] }, else: { op: 'flag', key: 'm06_puzzle_done' } } },
        ],
      },
      thuc_nghe: {
        label: 'Hộ tống Cầm Sư và phụ việc đêm diễn kiếm 35 đồng',
        safeLabel: 'Hộ tống Cầm Sư và phụ việc đêm diễn kiếm 35 đồng',
        costDong: 0,
        reward: { pk: pk(22), dong: dong(110), amDuc: 0, perk: null, echo: 'm06_thuc_nghe' },
        steps: [
          { id: 'm06_tn_escort', label: 'Hộ tống Cầm Sư Bạch Vân tới sân hoặc kiểm sân khấu', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm06_escort_done' }, { op: 'inspected', id: 'm06_stage_check' }] }, else: { op: 'visited', id: 'tra' } } },
          { id: 'm06_tn_work', label: 'Hoàn thành đơn Q07 hoặc kiếm thêm 35 đồng từ ca làm', cond: { op: 'any', items: [{ op: 'careerDoneAny', ids: ['q07'] }, { op: 'delta', questId: 'm06', field: 'earnedDong', min: 35 }] } },
        ],
      },
      quyen_bien: {
        label: 'Tài trợ 60 đồng mở hội trà ca, nhận Thẻ Khách Quý Đoài Trà',
        safeLabel: 'Tài trợ 60 đồng mở hội trà ca, nhận Thẻ Khách Quý Đoài Trà',
        costDong: 60,
        reward: { pk: pk(25), dong: dong(90), amDuc: 0, perk: 'tea_free_dui', echo: 'sponsor_cadai' },
        steps: [
          { id: 'm06_qb_stage', label: 'Kiểm tra sân khấu Đoài Trạch trước giờ mở màn', cond: { if3D: { op: 'inspected', id: 'm06_stage_check' }, else: { op: 'flag', key: 'm06_puzzle_done' } } },
          { id: 'm06_qb_tea', label: 'Thưởng trà giao lưu thêm ít nhất 1 phút', cond: { op: 'delta', questId: 'm06', field: 'teaMin', min: 1 } },
        ],
      },
    },
  },
  {
    id: 'm07',
    actId: 'act2',
    order: 7,
    giverNpcId: 'khong_tiensinh',
    title: 'Thủy Kinh Huyền Hà',
    safeTitle: 'Thủy Kinh Huyền Hà',
    summary: 'Khảo sát hai cột mốc mực nước từ Bến Nam Môn tới Bến Cùng Thông Hồ và thẩm định luồng thuyền an toàn qua gầm cầu vòm.',
    safeSummary: 'Khảo sát hai cột mốc mực nước từ Bến Nam Môn tới Bến Cùng Thông Hồ và thẩm định luồng thuyền an toàn qua gầm cầu vòm.',
    lead: 'Dòng Huyền Hà uốn quanh thành lớn; người biết đọc thước nước thì sóng gió hóa đường bằng.',
    safeLead: 'Dòng Huyền Hà uốn quanh thành lớn; người biết đọc thước nước thì sóng gió hóa đường bằng.',
    turnIn: { id: 'm07_turnin', label: 'Bến Cùng Thông Hồ', x: 991.4, y: 0, z: 609.5, r: 8, layer: 'mortal', station2D: 'compass' },
    clues: [
      { id: 'm07_water_mark_1', questId: 'm07', label: 'Cột mốc mực nước đá xanh tại Bến Thuyền Nam Môn', x: -168, y: 0, z: 1297, r: 5, layer: 'mortal', station2D: 'compass' },
      { id: 'm07_water_mark_2', questId: 'm07', label: 'Bia thủy văn ven bờ Cùng Thông Hồ', x: 991.4, y: 0, z: 609.5, r: 5, layer: 'mortal', station2D: 'compass' },
    ],
    puzzle: {
      type: 'evidence',
      flagKey: 'm07_puzzle_done',
      title: 'Thẩm Định Thủy Văn Sông Huyền Hà',
      prompt: 'Chọn đủ hai mốc thủy văn xác thực cho luồng thuyền qua cầu chín mét và loại bỏ cách đi liều.',
      spec: {
        poolIds: ['m07_water_mark_1', 'm07_water_mark_2', 'm07_blind_rush'],
        required: ['m07_water_mark_1', 'm07_water_mark_2'],
        reject: ['m07_blind_rush'],
        optionLabels: {
          m07_water_mark_1: 'Cột mốc đá Nam Môn ghi rõ mực nước dưới vạch đỏ, thuyền mui thấp qua gầm cầu chín mét an toàn',
          m07_water_mark_2: 'Bia thủy văn Cùng Thông Hồ chỉ luồng êm sát bờ trong giúp tránh dòng nước xoáy giữa sông',
          m07_blind_rush: 'Chèo cắt ngang xoáy nước giữa hai trụ cầu lúc sương mù mà không cần nhìn thước nước',
        },
        reasonsById: {
          m07_blind_rush: 'Lao thuyền cắt ngang xoáy nước khi chưa đọc vạch thước cầu vòm rất dễ va mạn vào trụ đá.',
        },
        missingHintVi: 'Cần đối chiếu đủ cột mốc đá Bến Nam Môn và bia thủy văn bờ Cùng Thông Hồ.',
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Tra cứu sách cổ tại Thư Viện / Điều Hậu và đo đủ hai mốc thủy văn',
        safeLabel: 'Tra cứu sách cổ tại Thư Viện và đo đủ hai mốc thủy văn',
        costDong: 0,
        reward: { pk: pk(30), dong: dong(65), amDuc: 0, perk: null, echo: 'm07_chinh_phap' },
        steps: [
          { id: 'm07_cp_marks', label: 'Khảo sát hai cột mốc mực nước Nam Môn và Cùng Thông Hồ', cond: { if3D: { op: 'all', items: [{ op: 'inspected', id: 'm07_water_mark_1' }, { op: 'inspected', id: 'm07_water_mark_2' }] }, else: { op: 'compassViewed' } } },
          { id: 'm07_cp_ev', label: 'Ghé Thư Viện / Sảnh Điều Hậu hoặc hoàn tất thẩm định thủy văn', cond: { op: 'any', items: [{ op: 'visited', id: 'thuvien' }, { op: 'visited', id: 'dieuhau' }, { op: 'flag', key: 'm07_puzzle_done' }] } },
        ],
      },
      thuc_nghe: {
        label: 'Tự chèo thuyền cập Bến Cùng Thông Hồ, mở Nhịp Chèo Thuận Thủy',
        safeLabel: 'Tự chèo thuyền cập Bến Cùng Thông Hồ, mở Nhịp Chèo Thuận Thủy',
        costDong: 0,
        reward: { pk: pk(20), dong: dong(105), amDuc: 0, perk: 'oarsman_stride', echo: 'm07_thuc_nghe' },
        steps: [
          { id: 'm07_tn_mark', label: 'Xem cột mốc mực nước trước khi rời bến', cond: { if3D: { op: 'inspected', id: 'm07_water_mark_1' }, else: { op: 'flag', key: 'm07_puzzle_done' } } },
          { id: 'm07_tn_boat', label: 'Đi thuyền / đạp nước trên sông (hoặc gánh 2 chuyến nước kèm giải bài thủy văn)', cond: { if3D: { op: 'any', items: [{ op: 'aboardOrWaterWalk', questId: 'm07' }, { op: 'all', items: [{ op: 'delta', questId: 'm07', field: 'waterCarries', min: 2 }, { op: 'flag', key: 'm07_puzzle_done' }] }] }, else: { op: 'all', items: [{ op: 'delta', questId: 'm07', field: 'waterCarries', min: 2 }, { op: 'flag', key: 'm07_puzzle_done' }] } } },
        ],
      },
      quyen_bien: {
        label: 'Góp 50 đồng bảo trì bến thuyền, nhận 3 Thẻ Qua Đò Miễn Phí',
        safeLabel: 'Góp 50 đồng bảo trì bến thuyền, nhận 3 Thẻ Qua Đò Miễn Phí',
        costDong: 50,
        reward: { pk: pk(24), dong: dong(85), amDuc: 0, perk: 'freeBoatTokens', perkValue: 3, echo: 'river_sponsor' },
        steps: [
          { id: 'm07_qb_mark', label: 'Khảo sát trụ cầu và cột mốc nước Bến Nam Môn', cond: { if3D: { op: 'inspected', id: 'm07_water_mark_1' }, else: { op: 'compassViewed' } } },
          { id: 'm07_qb_ev', label: 'Xác nhận phương án luồng thuyền an toàn cho bến đò', cond: { op: 'flag', key: 'm07_puzzle_done' } },
        ],
      },
    },
  },
  {
    id: 'm08',
    actId: 'act2',
    order: 8,
    giverNpcId: 'lo_ban_su',
    title: 'Phá Trận Yểm Sư Lỗ Ban',
    safeTitle: 'Chỉnh Trang Sa Bàn Dương Trạch Tây Thành',
    summary: 'Đối chất Công Thâu Nghiệt tại khu biệt thự Anh Hoa Lý, chỉnh lại sa bàn Dương Trạch đạt chuẩn thông thoáng từ 75 điểm trở lên.',
    safeSummary: 'Đối chất Công Thâu Nghiệt tại khu biệt thự Anh Hoa Lý, chỉnh lại sa bàn Dương Trạch đạt chuẩn thông thoáng từ 75 điểm trở lên.',
    lead: 'Ngôi nhà ngột ngạt chẳng phải vì lời dọa mơ hồ, mà vì bàn thờ mất điểm tựa, giường chắn thẳng lối gió và Minh đường bị che kín.',
    safeLead: 'Ngôi nhà ngột ngạt chẳng phải vì lời dọa mơ hồ, mà vì bàn thờ mất điểm tựa, giường chắn thẳng lối gió và Minh đường bị che kín.',
    turnIn: { id: 'm08_turnin', label: 'Biệt Thự Anh Hoa Lý · Công Thâu Nghiệt', x: -1676, y: 0, z: -52, r: 8, layer: 'mortal', station2D: 'compass' },
    clues: [
      { id: 'm08_beam', questId: 'm08', label: 'Khảo sát xà ngang và vách hậu sảnh biệt thự mẫu', x: -1676, y: 0, z: -52, r: 5, layer: 'mortal', station2D: 'duongtrach' },
      { id: 'm08_well', questId: 'm08', label: 'Đo khoảng cách giếng nước và góc bếp sân sau', x: -1672, y: 0, z: -56, r: 5, layer: 'mortal', station2D: 'compass' },
      { id: 'm08_door', questId: 'm08', label: 'Kiểm luồng gió cửa chính và khoảng Minh đường giữa nhà', x: -1680, y: 0, z: -48, r: 5, layer: 'mortal', station2D: 'compass' },
    ],
    puzzle: {
      type: 'constraint',
      flagKey: 'm08_puzzle_done',
      title: 'Sa Bàn Dương Trạch Biệt Thự Anh Hoa Lý',
      prompt: 'Sắp đặt bàn thờ, giường nghỉ và nội thất Minh đường để căn nhà đạt từ 75 điểm phong thủy trở lên.',
      spec: {
        slots: {
          altar: ['tua_vach_sau', 'doi_thang_cua', 'quay_lung_cua'],
          bed: ['ke_sat_tuong_dong', 'ke_sat_tuong_tay', 'doi_thang_cua'],
          mingtang: ['binh_phong_be_ca_bac', 'an_thu_cay_dong_den_nam', 'chan_giua_minh_duong'],
        },
        optionLabels: {
          tua_vach_sau: 'Bàn thờ tựa vững vách hậu, hướng nhìn thông ra cửa chính',
          doi_thang_cua: 'Đặt chênh vênh đối thẳng cửa không có vách tựa',
          quay_lung_cua: 'Đặt bàn thờ quay ngược lưng ra phía cửa chính',
          ke_sat_tuong_dong: 'Giường nghỉ kê sát vách Đông khuất luồng gió lùa',
          ke_sat_tuong_tay: 'Giường nghỉ kê sát vách Tây yên tĩnh có điểm tựa',
          binh_phong_be_ca_bac: 'Đặt bình phong chắn gió cửa, bể nước hướng Bắc, giữ trống tâm nhà',
          an_thu_cay_dong_den_nam: 'Đặt án thư tựa tường, trúc xanh hướng Đông, đèn ấm hướng Nam, tâm nhà thoáng',
          chan_giua_minh_duong: 'Chất tủ lớn giữa tâm phòng làm bít kín Minh đường',
        },
        rules: [
          {
            id: 'r_m08_altar',
            check: (picks) => picks.altar === 'tua_vach_sau',
            reasonVi: 'Bàn thờ không tựa vách sau hoặc quay lưng ra cửa làm mất thế tọa sơn hướng thủy.',
          },
          {
            id: 'r_m08_bed',
            check: (picks) => picks.bed !== 'doi_thang_cua',
            reasonVi: 'Giường ngủ đặt đối thẳng cửa chính khiến gió lùa trực xung, gây khó ngủ.',
          },
          {
            id: 'r_m08_score75',
            check: (picks, ctx) => {
              const sc = typeof ctx?.scoreVillaPlan === 'function'
                ? ctx.scoreVillaPlan(picks)
                : evalSandboxVillaFallback(picks);
              return sc >= 75;
            },
            reasonVi: 'Tâm phòng bị chắn kín khiến tổng điểm Dương Trạch dưới 75, khí lưu thông chưa đạt chuẩn.',
          },
        ],
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Chứng minh bằng sa bàn Dương Trạch chuẩn xác (nhận lợi thế nếu đã vạch lỗi ở M02)',
        safeLabel: 'Chứng minh bằng sa bàn Dương Trạch chuẩn xác (nhận lợi thế nếu đã vạch lỗi ở M02)',
        costDong: 0,
        reward: { pk: pk(35), dong: dong(75), amDuc: 0, perk: null, echo: 'lobansu_exposed' },
        steps: [
          {
            id: 'm08_cp_clues',
            label: 'Khảo sát hiện trường biệt thự (giảm 1 điểm kiểm nếu đã vạch ngụy biện ở M02)',
            cond: {
              if3D: {
                op: 'ruleBranch',
                questId: 'm08',
                ruleKey: 'fallacyShieldReduced',
                ifTrue: { op: 'all', items: [{ op: 'inspected', id: 'm08_beam' }, { op: 'inspected', id: 'm08_well' }] },
                else: { op: 'all', items: [{ op: 'inspected', id: 'm08_beam' }, { op: 'inspected', id: 'm08_well' }, { op: 'inspected', id: 'm08_door' }] },
              },
              else: { op: 'any', items: [{ op: 'visited', id: 'duongtrach' }, { op: 'compassViewed' }] },
            },
          },
          { id: 'm08_cp_sandbox', label: 'Hoàn thành sa bàn Dương Trạch đạt từ 75 điểm trở lên', cond: { op: 'any', items: [{ op: 'flag', key: 'm08_villa_sandbox' }, { op: 'flag', key: 'm08_puzzle_done' }] } },
        ],
      },
      thuc_nghe: {
        label: 'Trực tiếp chỉnh sửa bố cục nhà cửa cho gia chủ (nhẹ công thợ hơn nếu chọn Thực Nghề ở M02)',
        safeLabel: 'Trực tiếp chỉnh sửa bố cục nhà cửa cho gia chủ (nhẹ công thợ hơn nếu chọn Thực Nghề ở M02)',
        costDong: 0,
        reward: { pk: pk(22), dong: dong(125), amDuc: 0, perk: null, echo: 'lobansu_repaired' },
        steps: [
          { id: 'm08_tn_sandbox', label: 'Chỉnh trang thành công sa bàn Dương Trạch', cond: { op: 'any', items: [{ op: 'flag', key: 'm08_villa_sandbox' }, { op: 'flag', key: 'm08_puzzle_done' }] } },
          {
            id: 'm08_tn_work',
            label: 'Khảo sát xà nhà và hoàn tất công thợ phụ trợ',
            cond: {
              op: 'ruleBranch',
              questId: 'm08',
              ruleKey: 'reducedRepairCost',
              ifTrue: { op: 'any', items: [{ op: 'hasHome' }, { op: 'delta', questId: 'm08', field: 'earnedDong', min: 10 }, { op: 'inspected', id: 'm08_beam' }, { op: 'compassViewed' }] },
              else: { op: 'all', items: [{ if3D: { op: 'inspected', id: 'm08_beam' }, else: { op: 'compassViewed' } }, { op: 'any', items: [{ op: 'hasHome' }, { op: 'delta', questId: 'm08', field: 'earnedDong', min: 20 }] }] },
            },
          },
        ],
      },
      quyen_bien: {
        label: 'Dùng Ấn Sáp Mật (từ M02) mở lối tắt vạch sổ giả hoặc lập biên bản hoàn tiền',
        safeLabel: 'Dùng Ấn Sáp Mật (từ M02) mở lối tắt vạch sổ giả hoặc lập biên bản hoàn tiền',
        costDong: 0,
        reward: { pk: pk(26), dong: dong(95), amDuc: 0, perk: null, echo: 'lobansu_mediated' },
        steps: [
          {
            id: 'm08_qb_expose',
            label: 'Xuất trình Ấn Sáp Mật tại biệt thự hoặc thu đủ 3 chứng cứ kèm sa bàn',
            cond: {
              op: 'ruleBranch',
              questId: 'm08',
              ruleKey: 'hasForgedSealShortcut',
              ifTrue: { if3D: { op: 'inspected', id: 'm08_beam' }, else: { op: 'compassViewed' } },
              else: {
                op: 'all',
                items: [
                  { if3D: { op: 'all', items: [{ op: 'inspected', id: 'm08_beam' }, { op: 'inspected', id: 'm08_well' }, { op: 'inspected', id: 'm08_door' }] }, else: { op: 'compassViewed' } },
                  { op: 'any', items: [{ op: 'flag', key: 'm08_villa_sandbox' }, { op: 'flag', key: 'm08_puzzle_done' }] },
                ],
              },
            },
          },
        ],
      },
    },
  },
  {
    id: 'm09',
    actId: 'act3',
    order: 9,
    giverNpcId: 'khong_tiensinh',
    title: 'Mùa Mưa Bến Nam & Mái Ấm Đầu Đời',
    safeTitle: 'Mùa Mưa Bến Nam & Mái Ấm Đầu Đời',
    summary: 'Khảo sát Địa Khế Cục, tích lũy tiết kiệm An Cư tại Tiền Trang (150 đồng = 15.000 xu) hoặc cùng học việc An gánh vác chuyến cơm mùa mưa.',
    safeSummary: 'Khảo sát Địa Khế Cục, tích lũy tiết kiệm An Cư tại Tiền Trang (150 đồng = 15.000 xu) hoặc cùng học việc An gánh vác chuyến cơm mùa mưa.',
    lead: 'Mưa đầu mùa trút xuống Bến Nam; có chốn đi về khô ráo mới yên lòng giúp người đường xa.',
    safeLead: 'Mưa đầu mùa trút xuống Bến Nam; có chốn đi về khô ráo mới yên lòng giúp người đường xa.',
    turnIn: { id: 'm09_turnin', label: 'Dịch Trạm Bến Nam', x: -158.1, y: 0, z: 1298.2, r: 8, layer: 'mortal', station2D: 'lich' },
    clues: [
      { id: 'm09_land_deed', questId: 'm09', label: 'Bảng quy hoạch lô đất và sổ tiết kiệm An Cư tại Địa Khế Cục', x: -158.1, y: 0, z: 1298.2, r: 5, layer: 'mortal', station2D: 'lich' },
      { id: 'm09_dorm_ledger', questId: 'm09', label: 'Sổ đăng ký chỗ nghỉ khô ráo tại Liêu Xá Sơn Môn', x: 42, y: 0, z: 74, r: 5, layer: 'mortal', station2D: 'lich' },
    ],
    puzzle: {
      type: 'constraint',
      flagKey: 'm09_puzzle_done',
      title: 'Kế Hoạch Ngân Sách An Cư & Chuyển Đồ Mùa Mưa',
      prompt: 'Chọn phương án thu chi tích lũy và thời điểm chuyển đồ an toàn giữa mùa mưa.',
      spec: {
        slots: {
          budget_plan: ['tiet_kiem_tien_trang', 'mua_nha_vua_suc', 'vay_no_qua_tay'],
          moving_slot: ['gio_tanh_rao_sang', 'gio_chieu_thuan_tien', 'giua_mua_ngap_ben'],
        },
        optionLabels: {
          tiet_kiem_tien_trang: 'Gửi tích lũy từng phần vào Tiền Trang, giữ lưng vốn dự phòng',
          mua_nha_vua_suc: 'Chọn nếp nhà vừa túi tiền, không để phát sinh nợ lãi ngày',
          vay_no_qua_tay: 'Vay nóng vượt sức trả để phô trương dinh cơ bề thế',
          gio_tanh_rao_sang: 'Đợi buổi sáng tạnh ráo, bọc kỹ đồ gỗ và giấy tờ trước khi dọn',
          gio_chieu_thuan_tien: 'Chia gọn hai chuyến chiều quang mây theo đường lát đá cao',
          giua_mua_ngap_ben: 'Chở thẳng đồ mộc trần không che bạt lúc mưa lớn ngập bến',
        },
        rules: [
          {
            id: 'r_m09_budget',
            check: (picks) => picks.budget_plan !== 'vay_no_qua_tay',
            reasonVi: 'Vay nợ vượt sức trả khiến lãi chồng lãi mỗi ngày, đánh mất sự an ổn lâu dài.',
          },
          {
            id: 'r_m09_rain',
            check: (picks) => picks.moving_slot !== 'giua_mua_ngap_ben',
            reasonVi: 'Chuyển đồ gỗ và sổ sách lúc mưa ngập không che chắn sẽ làm cong vênh và ẩm mốc hết vật dụng.',
          },
        ],
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Sở hữu nhà riêng hoặc gửi tiết kiệm An Cư từ 150 đồng tại Tiền Trang',
        safeLabel: 'Sở hữu nhà riêng hoặc gửi tiết kiệm An Cư từ 150 đồng tại Tiền Trang',
        costDong: 0,
        reward: { pk: pk(35), dong: dong(85), amDuc: 0, perk: null, echo: 'm09_chinh_phap' },
        steps: [
          {
            id: 'm09_cp_home_or_bank',
            label: 'Có nhà riêng HOẶC gửi Tiền Trang tối thiểu 150 đồng kèm lập kế hoạch An Cư',
            cond: {
              op: 'any',
              items: [
                { op: 'hasHome' },
                {
                  op: 'all',
                  items: [
                    { op: 'bankDong', min: 150 },
                    { if3D: { op: 'inspected', id: 'm09_land_deed' }, else: { op: 'lichToday' } },
                    { op: 'flag', key: 'm09_puzzle_done' },
                  ],
                },
              ],
            },
          },
        ],
      },
      thuc_nghe: {
        label: 'Đồng hành cùng học việc An vượt đơn mùa mưa (Q09..Q13) hoặc lao động no ấm',
        safeLabel: 'Đồng hành cùng học việc An vượt đơn mùa mưa (Q09..Q13) hoặc lao động no ấm',
        costDong: 0,
        reward: { pk: pk(22), dong: dong(135), amDuc: 0, perk: null, echo: 'm09_thuc_nghe' },
        steps: [
          { id: 'm09_tn_deed', label: 'Xem bảng thông báo tuyến đường mùa mưa tại Bến Nam', cond: { if3D: { op: 'inspected', id: 'm09_land_deed' }, else: { op: 'lichToday' } } },
          { id: 'm09_tn_rain_work', label: 'Hoàn tất 1 đơn mùa mưa Q09..Q13 (hoặc kiếm thêm 45 đồng và giữ No từ 70)', cond: { op: 'any', items: [{ op: 'careerDoneAny', ids: ['q09', 'q10', 'q11', 'q12', 'q13'] }, { op: 'all', items: [{ op: 'delta', questId: 'm09', field: 'earnedDong', min: 45 }, { op: 'vitalsAtLeast', full: 70, wake: 50 }] }] } },
        ],
      },
      quyen_bien: {
        label: 'Giữ sạch nợ nần, khảo sát Liêu Xá và lập phương án tương trợ hàng phố',
        safeLabel: 'Giữ sạch nợ nần, khảo sát Liêu Xá và lập phương án tương trợ hàng phố',
        costDong: 0,
        reward: { pk: pk(26), dong: dong(100), amDuc: 0, perk: null, echo: 'm09_quyen_bien' },
        steps: [
          { id: 'm09_qb_debt', label: 'Không mang nợ viện phí hay nợ quá hạn (0 đồng nợ)', cond: { op: 'debtZero' } },
          { id: 'm09_qb_dorm', label: 'Khảo sát sổ lưu trú Liêu Xá hoặc Bảng Lịch', cond: { if3D: { op: 'inspected', id: 'm09_dorm_ledger' }, else: { op: 'lichToday' } } },
          { id: 'm09_qb_plan', label: 'Hoàn tất phương án ngân sách và chuyển đồ mùa mưa', cond: { op: 'flag', key: 'm09_puzzle_done' } },
        ],
      },
    },
  },
  {
    id: 'm10',
    actId: 'act3',
    order: 10,
    giverNpcId: 'van_coc',
    title: 'Dưỡng Sinh Ngũ Tạng & Nghĩa Tình Y Quán',
    safeTitle: 'Dưỡng Sinh Điều Độ & Nghĩa Tình Y Quán',
    summary: 'Vấn đạo Đan Đỉnh Chân Nhân tại Lão Quân Điện và khảo sát Hải Thị Dược Phố để lập nhịp trà ấm, ăn nghỉ điều độ.',
    safeSummary: 'Vấn đạo Đan Đỉnh Chân Nhân tại Lão Quân Điện và khảo sát Hải Thị Dược Phố để lập nhịp trà ấm, ăn nghỉ điều độ.',
    lead: 'Đan Đỉnh Chân Nhân cười bảo: cháo gừng nóng và giấc ngủ đúng giờ quý hơn mọi lời đồn đan dược xa xôi.',
    safeLead: 'Đan Đỉnh Chân Nhân cười bảo: cháo gừng nóng và giấc ngủ đúng giờ quý hơn mọi lời đồn đan dược xa xôi.',
    turnIn: { id: 'm10_turnin', label: 'Hải Thị Dược Phố', x: 77.07, y: 0, z: 123.74, r: 8, layer: 'mortal', station2D: 'm_laoquan', altStations2D: ['tra'] },
    clues: [
      { id: 'm10_herb_rack', questId: 'm10', label: 'Tủ thảo mộc phơi sương tại Hải Thị Dược Phố', x: 77.07, y: 0, z: 123.74, r: 5, layer: 'mortal', station2D: 'm_laoquan' },
    ],
    puzzle: {
      type: 'constraint',
      flagKey: 'm10_puzzle_done',
      title: 'Phối Hợp Trà Ấm & Nhịp Nghỉ Dưỡng Sinh',
      prompt: 'Chọn thức uống ấm lành và nếp sinh hoạt hằng ngày giúp giữ gìn khí huyết cân bằng.',
      spec: {
        slots: {
          tea_regimen: ['tra_am_duong_ty', 'nuoc_gung_giu_am', 'ruou_manh_thuc_dem'],
          rest_rhythm: ['ngu_som_truoc_gio_ty', 'an_chin_uong_soi', 'nhin_doi_lam_co'],
        },
        optionLabels: {
          tra_am_duong_ty: 'Uống trà thảo mộc ấm vừa độ sau bữa cơm chiều',
          nuoc_gung_giu_am: 'Dùng cháo nóng và nước gừng ấm khi trời trở gió lạnh',
          ruou_manh_thuc_dem: 'Uống rượu mạnh liên miên kèm thức trắng qua nửa đêm',
          ngu_som_truoc_gio_ty: 'Nghỉ ngơi trước giờ Tý để tinh thần hồi phục tự nhiên',
          an_chin_uong_soi: 'Ăn đủ bữa nóng sốt và giữ chỗ nghỉ khô thoáng',
          nhin_doi_lam_co: 'Nhịn đói dầm mưa làm cố mặc kệ cơ thể suy nhược',
        },
        rules: [
          {
            id: 'r_m10_drink',
            check: (picks) => picks.tea_regimen !== 'ruou_manh_thuc_dem',
            reasonVi: 'Uống rượu mạnh kèm thức trắng đêm làm hao tổn tinh thần, trái lời dặn tại Lão Quân Điện.',
          },
          {
            id: 'r_m10_rest',
            check: (picks) => picks.rest_rhythm !== 'nhin_doi_lam_co',
            reasonVi: 'Nhịn đói dầm sương làm việc quá sức dễ sinh suy nhược, không giữ được nền tảng dưỡng sinh.',
          },
        ],
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Bái kiến Đan Đỉnh Chân Nhân tại Lão Quân Điện và giải bài dưỡng sinh',
        safeLabel: 'Bái kiến Đan Đỉnh Chân Nhân tại Lão Quân Điện và giải bài dưỡng sinh',
        costDong: 0,
        reward: { pk: pk(32), dong: dong(80), amDuc: 0, perk: null, echo: 'm10_chinh_phap' },
        steps: [
          { id: 'm10_cp_laoquan', label: 'Tương tác trạm Đan Đỉnh Chân Nhân trong Lão Quân Điện', cond: { op: 'visited', id: 'm_laoquan' } },
          { id: 'm10_cp_herb', label: 'Khảo sát tủ thảo mộc Hải Thị Dược Phố', cond: { if3D: { op: 'inspected', id: 'm10_herb_rack' }, else: { op: 'visited', id: 'm_laoquan' } } },
          { id: 'm10_cp_puzzle', label: 'Hoàn tất bài phối hợp trà ấm và nhịp nghỉ dưỡng sinh', cond: { op: 'flag', key: 'm10_puzzle_done' } },
        ],
      },
      thuc_nghe: {
        label: 'Khảo sát dược phố, giữ thân khỏe không bệnh, không nợ và ăn no đủ bữa',
        safeLabel: 'Khảo sát dược phố, giữ thân khỏe không bệnh, không nợ và ăn no đủ bữa',
        costDong: 0,
        reward: { pk: pk(20), dong: dong(125), amDuc: 0, perk: null, echo: 'm10_thuc_nghe' },
        steps: [
          { id: 'm10_tn_herb', label: 'Khảo sát tủ thảo mộc tại Hải Thị Dược Phố', cond: { if3D: { op: 'inspected', id: 'm10_herb_rack' }, else: { op: 'visited', id: 'm_laoquan' } } },
          { id: 'm10_tn_health', label: 'Cơ thể khỏe mạnh không ốm và không nợ tiền thuốc', cond: { op: 'all', items: [{ op: 'healthy' }, { op: 'debtZero' }] } },
          { id: 'm10_tn_meals', label: 'Ăn đủ 2 bữa trong ngày (hoặc đã ăn 1 bữa và bụng No từ 85 trở lên)', cond: { op: 'wellFed' } },
        ],
      },
      quyen_bien: {
        label: 'Góp 40 đồng vào quỹ thuốc nghĩa tình, nhận Thẻ Thuốc Nghĩa Tình',
        safeLabel: 'Góp 40 đồng vào quỹ thuốc nghĩa tình, nhận Thẻ Thuốc Nghĩa Tình',
        costDong: 40,
        reward: { pk: pk(25), dong: dong(90), amDuc: 0, perk: 'cure_voucher', perkValue: 1, echo: 'herb_patron' },
        steps: [
          { id: 'm10_qb_herb', label: 'Khảo sát Hải Thị Dược Phố hoặc Lão Quân Điện', cond: { if3D: { op: 'inspected', id: 'm10_herb_rack' }, else: { op: 'visited', id: 'm_laoquan' } } },
          { id: 'm10_qb_debt', label: 'Giữ sổ sách cá nhân không nợ nần', cond: { op: 'debtZero' } },
        ],
      },
    },
  },
  {
    id: 'm11',
    actId: 'act3',
    order: 11,
    giverNpcId: 'phan_quan',
    title: 'Cân Công Quá Ở Càn Cung',
    safeTitle: 'Cân Công Quá Ở Càn Cung',
    summary: 'Hội kiến Phán Quan Khảo Công và học trò cũ họ Công Thâu tại sân Càn Cung để thẩm định 3 lá đơn dân sinh công tâm.',
    safeSummary: 'Hội kiến Phán Quan Khảo Công và học trò cũ họ Công Thâu tại sân Càn Cung để thẩm định 3 lá đơn dân sinh công tâm.',
    lead: 'Sổ Công Quá không do ai viết thay; người giữ lòng trong sạch được ghi nhận ngay và cùng phân xử việc đời minh bạch.',
    safeLead: 'Sổ Công Quá không do ai viết thay; người giữ lòng trong sạch được ghi nhận ngay và cùng phân xử việc đời minh bạch.',
    turnIn: { id: 'm11_turnin', label: 'Sân Càn Cung · Phán Quan Khảo Công', x: -88, y: 0, z: -112, r: 8, layer: 'mortal', station2D: 'huong' },
    clues: [
      { id: 'm11_petition_1', questId: 'm11', label: 'Sổ chấm công thực tế của đội thợ đá Càn Cung', x: -88, y: 0, z: -112, r: 5, layer: 'mortal', station2D: 'huong' },
      { id: 'm11_petition_2', questId: 'm11', label: 'Biên bản đo mốc ranh giới có chữ ký hai hộ liền kề', x: -85, y: 0, z: -109, r: 5, layer: 'mortal', station2D: 'huong' },
      { id: 'm11_petition_3', questId: 'm11', label: 'Tờ đơn nặc danh suy diễn cảm tính không chứng cứ', x: -91, y: 0, z: -114, r: 5, layer: 'mortal', station2D: 'huong' },
    ],
    puzzle: {
      type: 'evidence',
      flagKey: 'm11_puzzle_done',
      title: 'Thẩm Định Ba Lá Đơn Tranh Chấp Dân Sinh',
      prompt: 'Giữ lại các chứng từ xác thực có đối chiếu hai bên và bác bỏ lời tố cáo cảm tính vô căn cứ.',
      spec: {
        poolIds: ['m11_petition_1', 'm11_petition_2', 'm11_petition_3', 'm11_gossip_scroll'],
        required: ['m11_petition_1', 'm11_petition_2'],
        reject: ['m11_petition_3', 'm11_gossip_scroll'],
        optionLabels: {
          m11_petition_1: 'Sổ chấm công thợ đá ghi rõ đủ ngày công thực tế cần thanh toán sòng phẳng',
          m11_petition_2: 'Biên bản mốc ranh giới đất có chữ ký xác nhận của cả hai hộ láng giềng',
          m11_petition_3: 'Đơn nặc danh quy kết hàng xóm mang điềm xui rủi không có bất kỳ chứng từ nào',
          m11_gossip_scroll: 'Lời đồn đòi phạt vạ người trễ hẹn do cầu ngập mưa mà không xét nguyên nhân thực tế',
        },
        reasonsById: {
          m11_petition_3: 'Đơn nặc danh suy diễn cảm tính thiếu chứng cứ thực tế, sổ khảo công không chấp nhận.',
          m11_gossip_scroll: 'Phân xử công minh phải xét hoàn cảnh mưa ngập khách quan, không hùa theo lời trách cứ vô cớ.',
        },
        missingHintVi: 'Cần chọn đủ sổ chấm công thợ đá và biên bản mốc ranh giới có chữ ký hai bên.',
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Giữ mức Nghiệp Trong Sạch và phân xử công tâm 3 lá đơn dân sinh',
        safeLabel: 'Giữ mức Nghiệp Trong Sạch và phân xử công tâm 3 lá đơn dân sinh',
        costDong: 0,
        reward: { pk: pk(35), dong: dong(90), amDuc: 0, perk: null, echo: 'm11_chinh_phap' },
        steps: [
          { id: 'm11_cp_clean', label: 'Giữ tâm hạnh Trong Sạch (mức Nghiệp bằng 0; nếu lỡ vướng lỗi thì sám hối trước)', cond: { op: 'ngLevelMax', max: 0 } },
          {
            id: 'm11_cp_petitions',
            label: 'Khảo sát hồ sơ tại sân Càn Cung (học trò Lỗ Ban hỗ trợ giảm bớt khâu nếu M08 chọn Chính Pháp)',
            cond: {
              if3D: {
                op: 'any',
                items: [
                  { op: 'inspected', id: 'm11_petitions' },
                  {
                    op: 'ruleBranch',
                    questId: 'm11',
                    ruleKey: 'apprenticeIsAlly',
                    ifTrue: { op: 'inspected', id: 'm11_petition_1' },
                    else: { op: 'all', items: [{ op: 'inspected', id: 'm11_petition_1' }, { op: 'inspected', id: 'm11_petition_2' }] },
                  },
                ],
              },
              else: { op: 'visited', id: 'huong' },
            },
          },
          { id: 'm11_cp_ev', label: 'Hoàn tất thẩm định ba lá đơn dân sinh', cond: { op: 'flag', key: 'm11_puzzle_done' } },
        ],
      },
      thuc_nghe: {
        label: 'Đào khoáng hoặc gánh nước ngoại tuyến kèm 1 việc thiện bồi đắp công đức',
        safeLabel: 'Đào khoáng hoặc gánh nước ngoại tuyến kèm 1 việc thiện bồi đắp công đức',
        costDong: 0,
        reward: { pk: pk(22), dong: dong(145), amDuc: 0.5, perk: null, echo: 'm11_thuc_nghe' },
        steps: [
          { id: 'm11_tn_spot', label: 'Xem sổ chấm công thợ đá tại sân Càn Cung', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm11_petition_1' }, { op: 'inspected', id: 'm11_petitions' }] }, else: { op: 'visited', id: 'huong' } } },
          {
            id: 'm11_tn_labor',
            label: 'Đào 1 lượt khoáng thạch HOẶC gánh nước tại Giếng Đông (giảm còn 1 chuyến nếu M08 chọn Thực Nghề)',
            cond: {
              op: 'any',
              items: [
                { op: 'delta', questId: 'm11', field: 'mineCount', min: 1 },
                {
                  op: 'ruleBranch',
                  questId: 'm11',
                  ruleKey: 'apprenticeIsReformed',
                  ifTrue: { op: 'delta', questId: 'm11', field: 'waterCarries', min: 1 },
                  else: { op: 'delta', questId: 'm11', field: 'waterCarries', min: 2 },
                },
              ],
            },
          },
          { id: 'm11_tn_merit', label: 'Làm 1 việc thiện ẩn danh hoặc góp Hòm Gạo Nghĩa Tình', cond: { op: 'any', items: [{ op: 'delta', questId: 'm11', field: 'meritScore', min: 0.5 }, { op: 'flag', key: 'm03_charity_box' }, { op: 'flag', key: 'm11_charity_deed' }] } },
        ],
      },
      quyen_bien: {
        label: 'Góp quỹ cứu trợ thợ mỏ nghèo (giảm nửa thời gian tĩnh tọa M12!)',
        safeLabel: 'Góp quỹ cứu trợ thợ mỏ nghèo (giảm nửa thời gian tĩnh tọa M12!)',
        costDong: 80,
        discountedCostDong: 50,
        reward: { pk: pk(28), dong: dong(115), amDuc: 1.0, perk: 'relief_fund', echo: 'relief_fund_patron' },
        steps: [
          { id: 'm11_qb_law', label: 'Không đang thụ án và giữ điểm Nghiệp không quá 5', cond: { op: 'all', items: [{ op: 'notServingLaw' }, { op: 'nghiepMax', max: 5 }] } },
          { id: 'm11_qb_spot', label: 'Xác nhận sổ cứu trợ tại sân Càn Cung', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm11_petition_1' }, { op: 'inspected', id: 'm11_petitions' }] }, else: { op: 'visited', id: 'huong' } } },
        ],
      },
    },
  },
  {
    id: 'm12',
    actId: 'act4',
    order: 12,
    giverNpcId: 'huyen_hu',
    title: 'Chín Cổng Đại Vận & Đột Phá Đạo Cơ',
    safeTitle: 'Khảo Cổ Pháp & Đột Phá Đạo Cơ',
    summary: 'Đối chiếu bước chuyển đời người tại các điện thờ cùng Huyền Hư Chân Nhân ở hiên Tây Trà Thất để đột phá đạo cơ.',
    safeSummary: 'Ôn luyện cổ pháp tại Văn Xương Điện và Lão Quân Điện, tĩnh tọa cùng Huyền Hư Chân Nhân ở hiên Tây Trà Thất để đột phá đạo cơ.',
    lead: 'Tâm cảnh sáng trong như mặt hồ thu thì đi qua khúc quanh nào cũng giữ được nhịp bước vững chãi.',
    safeLead: 'Tâm cảnh sáng trong như mặt hồ thu thì đi qua khúc quanh nào cũng giữ được nhịp bước vững chãi.',
    turnIn: { id: 'm12_turnin', label: 'Hiên Tây Trà Thất · Huyền Hư Chân Nhân', x: -46, y: 0, z: 20, r: 8, layer: 'mortal', station2D: 'tra', altStations2D: ['m_vanxuong', 'm_laoquan'] },
    clues: [
      { id: 'm12_gate_scroll', questId: 'm12', label: 'Bồ đoàn và thẻ trúc điều tức cạnh Huyền Hư Chân Nhân', x: -47.4, y: 0, z: 20, r: 4, layer: 'mortal', station2D: 'tra' },
    ],
    puzzle: {
      type: 'constraint',
      flagKey: 'm12_puzzle_done',
      title: 'Tổng Hợp Bước Chuyển Giai Đoạn & Căn Cơ Đạo Học',
      prompt: 'Chọn thái độ ứng xử trước khúc quanh cuộc sống và phương châm bồi đắp căn cơ bền vững.',
      spec: {
        slots: {
          attitude: ['thuan_thoi_ren_duc', 'tinh_toa_quan_tam', 'cuong_cau_dot_chay'],
          cultivation: ['phap_mon_hop_hanh', 'boi_dap_can_co', 'ham_nhanh_bo_goc'],
        },
        optionLabels: {
          thuan_thoi_ren_duc: 'Thuận theo thời tiết, lấy việc rèn đức và tay nghề làm điểm tựa',
          tinh_toa_quan_tam: 'Tĩnh tọa điều hòa hơi thở, nhìn rõ ưu khuyết của bản thân',
          cuong_cau_dot_chay: 'Nóng vội cưỡng cầu đốt cháy giai đoạn bất chấp nền tảng',
          phap_mon_hop_hanh: 'Luyện pháp môn tương hỗ với khí chất để tiết kiệm sức lực',
          boi_dap_can_co: 'Tích lũy từng bước từ sinh hoạt điều độ và đọc sách mỗi ngày',
          ham_nhanh_bo_goc: 'Ham hư danh bề nổi mà bỏ bê việc rèn luyện căn bản',
        },
        rules: [
          {
            id: 'r_m12_calm',
            check: (picks) => picks.attitude !== 'cuong_cau_dot_chay',
            reasonVi: 'Gặp khúc quanh đời người mà nóng vội đốt cháy giai đoạn sẽ làm rối loạn tâm cảnh.',
          },
          {
            id: 'r_m12_root',
            check: (picks) => picks.cultivation !== 'ham_nhanh_bo_goc',
            reasonVi: 'Tu dưỡng bỏ qua căn cơ điều độ thì nền tảng lỏng lẻo, khó bước vững qua ngưỡng đột phá.',
          },
        ],
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Khảo nghiệm cổ học tại các điện và hoàn tất bài tổng hợp đạo cơ',
        safeLabel: 'Khảo nghiệm cổ pháp tại Văn Xương / Lão Quân Điện và hoàn tất bài tổng hợp đạo cơ',
        costDong: 0,
        reward: { pk: pk(35), dong: dong(100), amDuc: 0, perk: null, echo: 'm12_chinh_phap' },
        steps: [
          {
            id: 'm12_cp_shrines',
            label: 'Tham vấn điện thờ và đối chiếu sổ sách cổ học',
            cond: {
              ifDivination: { op: 'all', items: [{ op: 'visited', id: 'vanbia' }, { op: 'thaiTueLit' }] },
              else: {
                op: 'all',
                items: [
                  { op: 'any', items: [{ op: 'visited', id: 'm_vanxuong' }, { op: 'visited', id: 'm_laoquan' }, { op: 'inspected', id: 'm12_vanxuong' }, { op: 'inspected', id: 'm12_laoquan' }] },
                  { op: 'any', items: [{ op: 'classicalPassedGte', min: 1 }, { op: 'lichToday' }] },
                ],
              },
            },
          },
          { id: 'm12_cp_puzzle', label: 'Giải bài tổng hợp bước chuyển giai đoạn và căn cơ', cond: { op: 'flag', key: 'm12_puzzle_done' } },
        ],
      },
      thuc_nghe: {
        label: 'Tĩnh tọa khảo tâm trên bồ đoàn (30 giây nếu có Công Đức Cứu Trợ, mặc định 60 giây)',
        safeLabel: 'Tĩnh tọa khảo tâm trên bồ đoàn (30 giây nếu có Công Đức Cứu Trợ, mặc định 60 giây)',
        costDong: 0,
        reward: { pk: pk(24), dong: dong(150), amDuc: 0, perk: null, echo: 'm12_thuc_nghe' },
        steps: [
          { id: 'm12_tn_meditate', label: 'Tĩnh tọa đủ thời lượng khảo tâm trên bồ đoàn hoặc ghế trà', cond: { op: 'meditateTarget', questId: 'm12' } },
          { id: 'm12_tn_base', label: 'Đạt cấp 4, học 1 pháp môn hoặc khảo sát thẻ trúc điều tức', cond: { op: 'any', items: [{ op: 'phapCountGte', min: 1 }, { op: 'rawLevelGte', min: 4 }, { op: 'inspected', id: 'm12_gate_scroll' }, { op: 'flag', key: 'm12_puzzle_done' }] } },
        ],
      },
      quyen_bien: {
        label: 'Vấn đáp điều tức cùng Huyền Hư Chân Nhân (miễn 1 ấn nếu M11 chọn Chính Pháp)',
        safeLabel: 'Vấn đáp điều tức cùng Huyền Hư Chân Nhân (miễn 1 ấn nếu M11 chọn Chính Pháp)',
        costDong: 0,
        reward: { pk: pk(30), dong: dong(120), amDuc: 0, perk: null, echo: 'm12_quyen_bien' },
        steps: [
          {
            id: 'm12_qb_seal',
            label: 'Đạt cấp hiệu lực 4 hoặc khảo sát thẻ điều tức (được mở sẵn nếu M11 chọn Chính Pháp)',
            cond: {
              op: 'ruleBranch',
              questId: 'm12',
              ruleKey: 'preClearedHeartSeal',
              ifTrue: { op: 'flag', key: 'm12_puzzle_done' },
              else: { op: 'all', items: [{ op: 'any', items: [{ op: 'effLevelGte', min: 4 }, { op: 'inspected', id: 'm12_gate_scroll' }, { op: 'visited', id: 'tra' }] }, { op: 'delta', questId: 'm12', field: 'sitTotalSecs', min: 15 }] },
            },
          },
          { id: 'm12_qb_puzzle', label: 'Hoàn tất vấn đáp chuyển giao đạo cơ', cond: { op: 'flag', key: 'm12_puzzle_done' } },
        ],
      },
    },
  },
  {
    id: 'm13',
    actId: 'act4',
    order: 13,
    giverNpcId: 'maoshan_daonhan',
    title: 'Bước Lên Vân Thang',
    safeTitle: 'Bước Lên Vân Thang',
    summary: 'Từ Vân Thang Sơn Môn đặt chân lên Thiên Bàn ở độ cao 460 mét, gặp Mao Sơn Đạo Nhân và khảo sát các đảo nối cầu mây.',
    safeSummary: 'Từ Vân Thang Học Quán đặt chân lên Thiên Bàn ở độ cao 460 mét, gặp Mao Sơn Đạo Nhân và khảo sát các đảo nối cầu mây.',
    lead: 'Trên tầng mây trắng bốn bề lộng gió, mỗi cây cầu nối đảo đều ứng với phương vị sao trời.',
    safeLead: 'Trên tầng mây trắng bốn bề lộng gió, mỗi cây cầu nối đảo đều ứng với phương vị sao trời.',
    turnIn: { id: 'm13_turnin', label: 'Nam Môn Thiên Bàn · Mao Sơn Đạo Nhân', x: -18, y: 460, z: 185, r: 8, floorTol: 10, layer: 'sky', station2D: 'compass' },
    clues: [
      { id: 'm13_star_dial', questId: 'm13', label: 'Đài quan sao trung tâm Nam Môn Thiên Bàn', x: -18, y: 460, z: 185, r: 6, layer: 'sky', station2D: 'compass' },
      { id: 'm13_thuca_scroll', questId: 'm13', label: 'Thư các mây trước cửa Thư Đạo Đảo', x: -490, y: 460, z: -274, r: 6, layer: 'sky', station2D: 'compass' },
      { id: 'm13_thiendan_incense', questId: 'm13', label: 'Đài tế gió trước cửa Thiên Đàn Đảo', x: -38, y: 460, z: 614, r: 6, layer: 'sky', station2D: 'compass' },
      { id: 'm13_daisanh_tea', questId: 'm13', label: 'Bàn trà mây trước cửa Đại Sảnh Thiên Bàn', x: -139, y: 460, z: -33, r: 6, layer: 'sky', station2D: 'tra' },
    ],
    puzzle: {
      type: 'constraint',
      flagKey: 'm13_puzzle_done',
      title: 'Đồ Hình Gió Tầng Cao & Nhịp Cầu Mây',
      prompt: 'Chọn luồng gió thuận và quy tắc di chuyển qua cầu mây giữa các đảo Thiên Bàn.',
      spec: {
        slots: {
          wind_reading: ['gio_dong_nam_on_hoa', 'gio_tay_bac_quang_may', 'nguoc_loc_giua_vuc'],
          bridge_step: ['theo_nhip_cau_may', 'canh_sao_dinh_huong', 'nhay_au_ngoai_lan_can'],
        },
        optionLabels: {
          gio_dong_nam_on_hoa: 'Đợi luồng gió Đông Nam ôn hòa thổi dọc thân cầu',
          gio_tay_bac_quang_may: 'Chọn lúc gió Tây Bắc quét tan sương mù rõ tầm mắt',
          nguoc_loc_giua_vuc: 'Bước thẳng vào tâm luồng gió xoáy khi sương dày đặc',
          theo_nhip_cau_may: 'Đi đều bước giữa lòng cầu mây có lan can đá hộ vệ',
          canh_sao_dinh_huong: 'Đối chiếu bàn sao Thiên Bàn trước khi rẽ sang đảo nhánh',
          nhay_au_ngoai_lan_can: 'Nhảy tắt ra ngoài mép đá cheo leo không có lan can',
        },
        rules: [
          {
            id: 'r_m13_wind',
            check: (picks) => picks.wind_reading !== 'nguoc_loc_giua_vuc',
            reasonVi: 'Đi thẳng vào luồng gió xoáy mù sương giữa vực mây làm mất phương hướng di chuyển.',
          },
          {
            id: 'r_m13_bridge',
            check: (picks) => picks.bridge_step !== 'nhay_au_ngoai_lan_can',
            reasonVi: 'Ở độ cao bốn trăm sáu mươi mét cần bám đúng nhịp cầu và đài sao, không bước liều ra rìa đá.',
          },
        ],
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Khảo sát Đài Quan Sao, qua cầu tới Thư Đạo Đảo và giải đồ hình mây',
        safeLabel: 'Khảo sát Đài Quan Sao, qua cầu tới Thư Đạo Đảo và giải đồ hình mây',
        costDong: 0,
        reward: { pk: pk(35), dong: dong(110), amDuc: 0, perk: null, echo: 'm13_chinh_phap' },
        steps: [
          { id: 'm13_cp_thuca', label: 'Khảo sát Đài Quan Sao và cửa Thư Đạo Đảo (-490, 460, -274)', cond: { if3D: { op: 'all', items: [{ op: 'inspected', id: 'm13_star_dial' }, { op: 'any', items: [{ op: 'inspected', id: 'm13_thuca_scroll' }, { op: 'visited', id: 'door_villa_thuca' }] }] }, else: { op: 'compassViewed' } } },
          { id: 'm13_cp_puzzle', label: 'Giải đồ hình gió tầng cao và nhịp cầu mây', cond: { op: 'flag', key: 'm13_puzzle_done' } },
        ],
      },
      thuc_nghe: {
        label: 'Qua cầu Nam tới Thiên Đàn Đảo (-38, 460, 614) và tĩnh tọa rèn hơi thở',
        safeLabel: 'Qua cầu Nam tới Thiên Đàn Đảo (-38, 460, 614) và tĩnh tọa rèn hơi thở',
        costDong: 0,
        reward: { pk: pk(24), dong: dong(160), amDuc: 0, perk: null, echo: 'm13_thuc_nghe' },
        steps: [
          { id: 'm13_tn_thiendan', label: 'Tới khảo sát cửa Thiên Đàn Đảo', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm13_thiendan_incense' }, { op: 'inspected', id: 'm13_thiendan_bell' }, { op: 'visited', id: 'door_villa_thiendan' }] }, else: { op: 'compassViewed' } } },
          { id: 'm13_tn_sit', label: 'Tĩnh tọa tích lũy thêm 30 giây điều hòa hơi thở tầng cao', cond: { op: 'delta', questId: 'm13', field: 'sitTotalSecs', min: 30 } },
          { id: 'm13_tn_puzzle', label: 'Hoàn tất đồ hình gió mây', cond: { op: 'flag', key: 'm13_puzzle_done' } },
        ],
      },
      quyen_bien: {
        label: 'Ghé Đại Sảnh Thiên Bàn (-139, 460, -33) thưởng trà đàm đạo cùng Mao Sơn Đạo Nhân',
        safeLabel: 'Ghé Đại Sảnh Thiên Bàn (-139, 460, -33) thưởng trà đàm đạo cùng Mao Sơn Đạo Nhân',
        costDong: 0,
        reward: { pk: pk(28), dong: dong(130), amDuc: 0, perk: null, echo: 'm13_quyen_bien' },
        steps: [
          { id: 'm13_qb_daisanh', label: 'Khảo sát khu Đại Sảnh Thiên Bàn', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm13_daisanh_tea' }, { op: 'inspected', id: 'm13_cloud_tea' }, { op: 'visited', id: 'door_villa_daisanh' }] }, else: { op: 'visited', id: 'tra' } } },
          { id: 'm13_qb_tea', label: 'Thưởng trà thêm ít nhất 1 phút', cond: { op: 'delta', questId: 'm13', field: 'teaMin', min: 1 } },
          { id: 'm13_qb_puzzle', label: 'Giải đồ hình gió mây cùng Mao Sơn Đạo Nhân', cond: { op: 'flag', key: 'm13_puzzle_done' } },
        ],
      },
    },
  },
  {
    id: 'm14',
    actId: 'act5',
    order: 14,
    giverNpcId: 'maoshan_daonhan',
    title: 'Vượt Biển Mây Tứ Đảo',
    safeTitle: 'Vượt Biển Mây Tứ Đảo',
    summary: 'Sử dụng Hạc Vân Đài hai chiều (mở cho cả người dưới Cấp 8) hoặc phi hành sang Thiền Quán Đảo và Dược Viên Đảo rồi trở về Thiên Bàn.',
    safeSummary: 'Sử dụng Hạc Vân Đài hai chiều (mở cho cả người dưới Cấp 8) hoặc phi hành sang Thiền Quán Đảo và Dược Viên Đảo rồi trở về Thiên Bàn.',
    lead: 'Các đảo ngoại nằm tách biệt giữa biển mây; Hạc Vân Đài luôn có chuyến khứ hồi để không ai bị kẹt lại ngoài khơi mây.',
    safeLead: 'Các đảo ngoại nằm tách biệt giữa biển mây; Hạc Vân Đài luôn có chuyến khứ hồi để không ai bị kẹt lại ngoài khơi mây.',
    turnIn: { id: 'm14_turnin', label: 'Nam Môn Thiên Bàn · Mao Sơn Đạo Nhân', x: -18, y: 460, z: 185, r: 8, floorTol: 10, layer: 'sky', station2D: 'compass' },
    clues: [
      { id: 'm14_tieuquan_scroll', questId: 'm14', label: 'Thẻ gỗ tĩnh quán trước cửa Tiểu Quán trên Thiền Quán Đảo', x: -661, y: 460, z: 432, r: 6, layer: 'sky', station2D: 'compass' },
      { id: 'm14_dew_herb', questId: 'm14', label: 'Giỏ linh thảo ngậm sương trên Dược Viên Đảo', x: 1290, y: 460, z: 60, r: 6, layer: 'sky', station2D: 'compass' },
      { id: 'm14_wind_vane', questId: 'm14', label: 'Cọc tiêu gió kết nối hai trạm Hạc Vân Đài', x: 0, y: 460, z: 205, r: 6, layer: 'sky', station2D: 'lich' },
    ],
    puzzle: {
      type: 'constraint',
      flagKey: 'm14_puzzle_done',
      title: 'Điều Phối Tuyến Hạc Vân Đài & Thu Hái Đảo Ngoại',
      prompt: 'Chọn đường lượn qua biển mây và quy tắc bảo tồn thảo mộc, dây neo trên các đảo ngoại.',
      spec: {
        slots: {
          wing_route: ['tuyen_thuan_chieu_gio', 'tuyen_neo_tram_trung_chuyen', 'cat_thang_tam_bao_may'],
          island_care: ['giu_suong_linh_thao', 'kiem_day_neo_dai_hac', 'be_canh_hai_voi'],
        },
        optionLabels: {
          tuyen_thuan_chieu_gio: 'Lượn vòng theo triền gió êm giữa Thiên Bàn và đảo ngoại',
          tuyen_neo_tram_trung_chuyen: 'Neo giữ nhịp nghỉ hai chiều tại cọc tiêu Hạc Vân Đài',
          cat_thang_tam_bao_may: 'Lao thẳng vào vùng mây mù dày đặc che khuất bãi đáp',
          giu_suong_linh_thao: 'Hái nhẹ lá già còn đọng sương, chừa nguyên gốc non cho mùa sau',
          kiem_day_neo_dai_hac: 'Kiểm kỹ chốt bệ đá và cỏ linh hạc cho chuyến quay về',
          be_canh_hai_voi: 'Bẻ cả cành lớn vội vã làm bật gốc cây trên đảo đá',
        },
        rules: [
          {
            id: 'r_m14_route',
            check: (picks) => picks.wing_route !== 'cat_thang_tam_bao_may',
            reasonVi: 'Bay cắt thẳng vùng mây mù dày đặc làm mất tầm nhìn bãi đáp Hạc Vân Đài.',
          },
          {
            id: 'r_m14_herb',
            check: (picks) => picks.island_care !== 'be_canh_hai_voi',
            reasonVi: 'Bẻ cành vội vã làm rụng sương sớm và hư hại gốc thảo mộc quý trên đảo cao.',
          },
        ],
      },
    },
    approaches: {
      chinh_phap: {
        label: 'Qua Hạc Vân Đài sang Thiền Quán Đảo (-661, 460, 432) và giải bài Phong Vân',
        safeLabel: 'Qua Hạc Vân Đài sang Thiền Quán Đảo (-661, 460, 432) và giải bài Phong Vân',
        costDong: 0,
        reward: { pk: pk(35), dong: dong(125), amDuc: 0, perk: null, echo: 'm14_chinh_phap' },
        steps: [
          { id: 'm14_cp_island', label: 'Sang Thiền Quán Đảo khảo sát Tiểu Quán rồi quay về Thiên Bàn', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm14_tieuquan_scroll' }, { op: 'inspected', id: 'm14_wind_chart' }, { op: 'visited', id: 'door_villa_tieuquan' }] }, else: { op: 'compassViewed' } } },
          { id: 'm14_cp_puzzle', label: 'Hoàn tất bài điều phối Phong Vân tứ đảo', cond: { op: 'flag', key: 'm14_puzzle_done' } },
        ],
      },
      thuc_nghe: {
        label: 'Sang Dược Viên Đảo (1290, 460, 60) thu sương linh thảo và quay về Thiên Bàn',
        safeLabel: 'Sang Dược Viên Đảo (1290, 460, 60) thu sương linh thảo và quay về Thiên Bàn',
        costDong: 0,
        reward: { pk: pk(25), dong: dong(175), amDuc: 0, perk: null, echo: 'm14_thuc_nghe' },
        steps: [
          { id: 'm14_tn_herb', label: 'Thu sương linh thảo tại Dược Viên Đảo (2D: kiếm thêm 40 đồng)', cond: { if3D: { op: 'inspected', id: 'm14_dew_herb' }, else: { op: 'delta', questId: 'm14', field: 'earnedDong', min: 40 } } },
          { id: 'm14_tn_puzzle', label: 'Xác nhận quy tắc thu hái bền vững', cond: { op: 'flag', key: 'm14_puzzle_done' } },
        ],
      },
      quyen_bien: {
        label: 'Kết nối cọc tiêu hai trạm Hạc Vân Đài lập tuyến cứu hộ trên mây',
        safeLabel: 'Kết nối cọc tiêu hai trạm Hạc Vân Đài lập tuyến cứu hộ trên mây',
        costDong: 0,
        reward: { pk: pk(30), dong: dong(145), amDuc: 0, perk: null, echo: 'm14_quyen_bien' },
        steps: [
          { id: 'm14_qb_vane', label: 'Kiểm định cọc tiêu gió tại Đài Hạc Vân Thiên Bàn', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm14_wind_vane' }, { op: 'inspected', id: 'm14_wind_chart' }, { op: 'flag', key: 'crane:thienquan' }, { op: 'flag', key: 'crane:duocvien' }] }, else: { op: 'lichToday' } } },
          { id: 'm14_qb_puzzle', label: 'Hoàn tất sơ đồ điều phối Hạc Vân Đài hai chiều', cond: { op: 'flag', key: 'm14_puzzle_done' } },
        ],
      },
    },
  },
  {
    id: 'm15',
    actId: 'act5',
    order: 15,
    giverNpcId: 'van_coc',
    title: 'Đăng Đỉnh Cửu Trọng — Vạn Pháp Quy Tâm',
    safeTitle: 'Đăng Đỉnh Cửu Trọng — Vạn Pháp Quy Tâm',
    summary: 'Qua Thiên Thê lên Vọng Đài Tiên Phủ hợp hành nhận Minh Văn Tâm Ấn cùng Vân Cốc và Huyền Hư, rồi hạ sơn về Am Vân Cốc uống trà với Thiền Sư Trúc Lâm.',
    safeSummary: 'Qua Thiên Thê lên Vọng Đài Tiên Phủ nhận Minh Văn Tâm Ấn cùng Vân Cốc và Huyền Hư, rồi hạ sơn về Am Vân Cốc uống trà với Thiền Sư Trúc Lâm.',
    lead: 'Núi ở trong lòng. Lên chín tầng mây nhìn thấu hành trình đã qua, rồi thong thả xuống núi uống một chén trà ấm.',
    safeLead: 'Núi ở trong lòng. Lên chín tầng mây nhìn thấu hành trình đã qua, rồi thong thả xuống núi uống một chén trà ấm.',
    turnIn: { id: 'm15_turnin', label: 'Am Vân Cốc · Thiền Sư Trúc Lâm', x: -54.5, y: 0, z: -154.5, r: 8, layer: 'mortal', station2D: 'tra', altStations2D: ['door_chinhdien'] },
    clues: [
      { id: 'm15_summit_seal', questId: 'm15', label: 'Đài khắc Minh Văn Tâm Ấn trên Vọng Đài Tiên Phủ hợp hành', x: 5526, y: 54.5, z: 1760, r: 10, layer: 'heaven', dynamicTienPhu: true, station2D: 'door_chinhdien' },
      { id: 'm15_earthly_tea', questId: 'm15', label: 'Bàn trà đá bình dị cạnh Thiền Sư Trúc Lâm nơi Am Vân Cốc', x: -54.5, y: 0, z: -154.5, r: 6, layer: 'mortal', station2D: 'tra' },
    ],
    approaches: {
      chinh_phap: {
        label: 'Đăng đỉnh Vọng Đài Tiên Phủ tổng kết cổ pháp, rồi hạ sơn thưởng trà',
        safeLabel: 'Đăng đỉnh Vọng Đài Tiên Phủ tổng kết cổ pháp, rồi hạ sơn thưởng trà',
        costDong: 0,
        reward: { pk: pk(35), dong: dong(140), amDuc: 0, perk: null, echo: 'm15_chinh_phap' },
        steps: [
          { id: 'm15_cp_summit', label: 'Lên Vọng Đài Tiên Phủ hợp hành nhận ấn tổng kết (2D: Chính Điện Tam Thanh)', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm15_summit_seal' }, { op: 'inspected', id: 'm15_summit' }, { op: 'flag', key: 'at2d:m15_summit' }] }, else: { op: 'any', items: [{ op: 'visited', id: 'door_chinhdien' }, { op: 'flag', key: 'm15_2d_summit' }, { op: 'flag', key: 'at2d:m15_summit' }, { op: 'mottoSubmitted' }] } } },
          { id: 'm15_cp_tea', label: 'Hạ phàm về Am Vân Cốc thưởng trà cùng Thiền Sư Trúc Lâm', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm15_earthly_tea' }, { op: 'delta', questId: 'm15', field: 'teaMin', min: 1 }] }, else: { op: 'delta', questId: 'm15', field: 'teaMin', min: 1 } } },
        ],
      },
      thuc_nghe: {
        label: 'Mang chứng tích nghề và công đức lên Vọng Đài, rồi về núi đàm đạo đời thường',
        safeLabel: 'Mang chứng tích nghề và công đức lên Vọng Đài, rồi về núi đàm đạo đời thường',
        costDong: 0,
        reward: { pk: pk(28), dong: dong(180), amDuc: 0, perk: null, echo: 'm15_thuc_nghe' },
        steps: [
          { id: 'm15_tn_summit', label: 'Lên Vọng Đài Tiên Phủ chứng nghiệm chặng đường nghề', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm15_summit_seal' }, { op: 'inspected', id: 'm15_summit' }, { op: 'flag', key: 'at2d:m15_summit' }] }, else: { op: 'any', items: [{ op: 'visited', id: 'door_chinhdien' }, { op: 'flag', key: 'm15_2d_summit' }, { op: 'flag', key: 'at2d:m15_summit' }, { op: 'mottoSubmitted' }] } } },
          { id: 'm15_tn_earth', label: 'Về Am Vân Cốc uống trà và giữ nhịp làm việc đời thường', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm15_earthly_tea' }, { op: 'delta', questId: 'm15', field: 'earnedDong', min: 15 }] }, else: { op: 'any', items: [{ op: 'delta', questId: 'm15', field: 'earnedDong', min: 15 }, { op: 'delta', questId: 'm15', field: 'teaMin', min: 1 }] } } },
        ],
      },
      quyen_bien: {
        label: 'Tự tay khắc lời tâm niệm vào Minh Văn Tâm Ấn và dùng chén trà viên mãn',
        safeLabel: 'Tự tay khắc lời tâm niệm vào Minh Văn Tâm Ấn và dùng chén trà viên mãn',
        costDong: 0,
        reward: { pk: pk(32), dong: dong(160), amDuc: 0, perk: null, echo: 'm15_quyen_bien' },
        steps: [
          { id: 'm15_qb_summit', label: 'Hội ngộ trên Vọng Đài Tiên Phủ', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm15_summit_seal' }, { op: 'inspected', id: 'm15_summit' }, { op: 'flag', key: 'at2d:m15_summit' }, { op: 'mottoSubmitted' }] }, else: { op: 'any', items: [{ op: 'visited', id: 'door_chinhdien' }, { op: 'flag', key: 'at2d:m15_summit' }, { op: 'mottoSubmitted' }] } } },
          { id: 'm15_qb_motto', label: 'Khắc lời tâm niệm cá nhân vào Minh Văn Tâm Ấn', cond: { op: 'mottoSubmitted' } },
          { id: 'm15_qb_tea', label: 'Thưởng trà hạ sơn tại Am Vân Cốc cùng Thiền Sư Trúc Lâm', cond: { if3D: { op: 'any', items: [{ op: 'inspected', id: 'm15_earthly_tea' }, { op: 'delta', questId: 'm15', field: 'teaMin', min: 1 }] }, else: { op: 'delta', questId: 'm15', field: 'teaMin', min: 1 } } },
        ],
      },
    },
  },
];

function enrichQuestRecord(q) {
  const pz = q.puzzle
    ? {
        ...q.puzzle.spec,
        ...q.puzzle,
        kind: q.puzzle.type,
        help: q.puzzle.prompt,
        ...(q.puzzle.spec?.optionLabels ? { labelsById: q.puzzle.spec.optionLabels } : {}),
        spec: q.puzzle.spec,
      }
    : null;
  return {
    ...q,
    npcId: q.giverNpcId,
    ...(pz ? { puzzle: pz } : {}),
  };
}

export const MAIN_QUESTS = deepFreeze(RAW_MAIN_QUESTS.map(enrichQuestRecord));

export const QUEST_BY_ID = deepFreeze(
  Object.fromEntries(MAIN_QUESTS.map((q) => [q.id, q])),
);

export const RECURRING_NPC_ARCS = deepFreeze({
  van_coc: {
    id: 'van_coc',
    title: 'Mạch Tâm Ấn Hậu Sơn',
    questIds: ['m01', 'm03', 'm12', 'm15'],
    npcIds: ['van_coc', 'huyen_hu', 'truclam_thiensu'],
    summary: 'Thiền Sư Vân Cốc dõi theo từng lựa chọn lập thân từ buổi đầu nhập môn tới lúc khắc Minh Văn Tâm Ấn và hạ sơn thưởng trà.',
  },
  khong_tiensinh: {
    id: 'khong_tiensinh',
    title: 'Mạch Chân Nghề & Chữ Tín Nhân Gian',
    questIds: ['m04', 'm05', 'm06', 'm09', 'm13'],
    npcIds: ['khong_tiensinh', 'an'],
    summary: 'Khổng Tiên Sinh cùng người học việc An ghi nhận tay nghề thực tiễn của bạn qua tám phường và mùa mưa Bến Nam.',
  },
  lo_ban_su: {
    id: 'lo_ban_su',
    title: 'Mạch Phản Biện Định Mệnh Hội & Lỗ Ban',
    questIds: ['m02', 'm08', 'm11'],
    npcIds: ['dinh_menh_hoi', 'lo_ban_su', 'hoc_tro_loban', 'phan_quan'],
    summary: 'Cách bạn xử lý truyền đơn ở Cổng Nam quyết định thế trận sa bàn Anh Hoa Lý và lời chứng của người học trò cũ tại sân Càn Cung.',
  },
});

export const CAREER_BRIDGE_ARCS = deepFreeze([
  {
    id: 't3_bep_khoang',
    title: 'Cụm I · Khói Bếp Khoáng Sơn',
    summary: 'Chia định mức chuẩn, tách khu hai bàn khách và tìm đúng khe thông gió bị che ở Bếp Mỏ Đại Hồ (Q01, Q02, Q03).',
    questIds: ['q01', 'q02', 'q03'],
    mentorNpcId: 'khong_tiensinh',
    reward: { pk: pk(15), dong: dong(45) },
    waypoint: { x: 4842, y: 0, z: 354, roomKey: 'cmine', label: 'Bếp Mỏ Khoáng Sơn', layer: 'mortal', station2D: 'lich' },
  },
  {
    id: 't3_bon_xuong',
    title: 'Cụm II · Chữ Tín Bốn Xưởng',
    summary: 'Đóng ghế sửa được tại Xưởng Mộc Đan Hà, giao ba kiện Bến Nam, chép giữ dị bản và đối soát phiếu hai dấu mực (Q04, Q05, Q06, Q08).',
    questIds: ['q04', 'q05', 'q06', 'q08'],
    mentorNpcId: 'khong_tiensinh',
    reward: { pk: pk(25), dong: dong(80) },
    waypoint: { x: -158.1, y: 0, z: 1298.2, label: 'Dịch Trạm Bến Nam & Các Xưởng Nghề', layer: 'mortal', station2D: 'lich' },
  },
  {
    id: 't3_ca_dai',
    title: 'Cụm III · Ánh Đèn Ca Đài Đoài Trạch',
    summary: 'Chỉnh đèn cánh gà không gây chói và tập dấu tay chuyển cảnh để khán giả hàng cuối thấy rõ trọn năm màn diễn (Q07).',
    questIds: ['q07'],
    mentorNpcId: 'dui_cam',
    reward: { pk: pk(18), dong: dong(55) },
    waypoint: { x: -120, y: 0, z: 10.8, label: 'Sân Ca Đài Đoài Trạch', layer: 'mortal', station2D: 'tra' },
  },
  {
    id: 't3_mua_mua',
    title: 'Cụm IV · Hộp Cơm Đường Xa & Người Nối Việc',
    summary: 'Đóng hộp giữ ấm hoặc hộp thoáng, giao cơm hai trạm và dìu dắt học việc An trưởng thành qua mùa mưa (Q09, Q10, Q11, Q12, Q13).',
    questIds: ['q09', 'q10', 'q11', 'q12', 'q13'],
    mentorNpcId: 'khong_tiensinh',
    reward: { pk: pk(30), dong: dong(110) },
    waypoint: { x: -158.1, y: 0, z: 1298.2, label: 'Dịch Trạm Mùa Mưa Cùng An', layer: 'mortal', station2D: 'lich' },
  },
]);

export const CLIENT_FOLLOWUP_TEMPLATES = deepFreeze({
  DH: {
    prefix: 'DH',
    title: 'Khách Cũ Báo Tin Khí Hậu Nơi Ở',
    safeTitle: 'Khách Cũ Báo Tin Khí Hậu Nơi Ở',
    summary: 'Vị khách từng hỏi về hàn noãn quay lại hiên trà kể chuyện sau khi mở thoáng cửa sổ và phơi chăn nắng sớm.',
    lead: 'Đối chiếu hai ghi nhận thực tế của khách quen sau một mùa điều chỉnh sinh hoạt.',
    targetKey: 'tra',
    waypoint: { x: -40, y: 0, z: 24, label: 'Trà Thất Sơn Môn', layer: 'mortal', station2D: 'tra' },
    clues: ['t1_dh_1', 't1_dh_2'],
    clueLabels: {
      t1_dh_1: 'Lời kể của khách: mở thêm ô thoáng đón nắng sớm giúp phòng hết ẩm lạnh',
      t1_dh_2: 'Sổ ghi chép trà thất: nhịp ngủ của người nhà đã sâu giấc hơn sau hai tuần',
    },
    puzzleSpec: {
      poolIds: ['t1_dh_1', 't1_dh_2', 't1_dh_false'],
      required: ['t1_dh_1', 't1_dh_2'],
      reject: ['t1_dh_false'],
      optionLabels: {
        t1_dh_1: 'Mở ô thoáng đón nắng và giữ chăn màn khô ráo theo mùa',
        t1_dh_2: 'Người nhà ngủ sâu giấc hơn nhờ điều chỉnh nhiệt độ phòng thực tế',
        t1_dh_false: 'Đóng kín mọi cửa sổ quanh năm mặc kệ tường ẩm mốc',
      },
      reasonsById: {
        t1_dh_false: 'Đóng kín cửa giữa mùa ẩm chỉ làm hơi nước tích tụ nặng hơn, trái với lời khuyên điều hậu.',
      },
      missingHintVi: 'Cần đối chiếu đủ lời kể mở thoáng phòng và ghi nhận giấc ngủ cải thiện của khách.',
    },
  },
  DT: {
    prefix: 'DT',
    title: 'Khách Cũ Kể Chuyện Kê Lại Giường Án',
    safeTitle: 'Khách Cũ Kể Chuyện Kê Lại Giường Án',
    summary: 'Vị khách sảnh Dương Trạch ghé La Bàn Đài báo tin sau khi dời giường khỏi luồng gió cửa và mở rộng Minh đường.',
    lead: 'Kiểm chứng hai thay đổi không gian nhà ở mà khách đã thực hiện.',
    targetKey: 'compass',
    waypoint: { x: 40, y: 0, z: 24.56, label: 'La Bàn Đài', layer: 'mortal', station2D: 'compass' },
    clues: ['t1_dt_1', 't1_dt_2'],
    clueLabels: {
      t1_dt_1: 'Sơ đồ nhà khách: giường đã kê sát tường vững, tránh luồng gió lùa thẳng từ cửa',
      t1_dt_2: 'Phản hồi gia đình: khoảng giữa phòng thông thoáng giúp đi lại an toàn ban đêm',
    },
    puzzleSpec: {
      poolIds: ['t1_dt_1', 't1_dt_2', 't1_dt_false'],
      required: ['t1_dt_1', 't1_dt_2'],
      reject: ['t1_dt_false'],
      optionLabels: {
        t1_dt_1: 'Giường nghỉ đã kê sát vách tường kín gió thay vì đối thẳng cửa ra vào',
        t1_dt_2: 'Khoảng giữa phòng để trống thông thoáng, ánh sáng ban ngày vào đều',
        t1_dt_false: 'Chất thêm rương gỗ chắn ngay lối đi chính giữa nhà',
      },
      reasonsById: {
        t1_dt_false: 'Chắn kín lối đi giữa nhà làm bí Minh đường và gây vấp ngã, không phải cách chỉnh Dương Trạch.',
      },
      missingHintVi: 'Hãy xác nhận đủ sơ đồ kê lại giường và phản hồi Minh đường thông thoáng.',
    },
  },
  CC: {
    prefix: 'CC',
    title: 'Khách Cũ Chia Sẻ Bước Ngoặt Nghề Nghiệp',
    safeTitle: 'Khách Cũ Chia Sẻ Bước Ngoặt Nghề Nghiệp',
    summary: 'Người khách từng hỏi hướng đi công việc quay lại Bảng Lịch kể về thành quả làm chậm mà chắc.',
    lead: 'Đối chiếu lựa chọn nghề nghiệp thực tế của khách với nhận định ban đầu.',
    targetKey: 'lich',
    waypoint: { x: 37.44, y: 0, z: 40, label: 'Bảng Lịch Sơn Môn', layer: 'mortal', station2D: 'lich' },
    clues: ['t1_cc_1', 't1_cc_2'],
    clueLabels: {
      t1_cc_1: 'Thư cảm ơn của khách: kiên trì rèn một tay nghề chuyên sâu thay vì nhảy việc vội',
      t1_cc_2: 'Ghi nhận của xưởng: khách đã qua kỳ thử việc nhờ giữ đúng tiến độ từng khâu',
    },
    puzzleSpec: {
      poolIds: ['t1_cc_1', 't1_cc_2', 't1_cc_false'],
      required: ['t1_cc_1', 't1_cc_2'],
      reject: ['t1_cc_false'],
      optionLabels: {
        t1_cc_1: 'Tập trung rèn vững một tay nghề cốt lõi đúng sở trường',
        t1_cc_2: 'Hoàn thành kỳ thử việc nhờ làm chậm mà chắc từng công đoạn',
        t1_cc_false: 'Bỏ dở công việc ngay tuần đầu vì nghe lời đồn làm giàu cấp tốc',
      },
      reasonsById: {
        t1_cc_false: 'Chạy theo lời đồn cấp tốc bỏ dở tay nghề đi ngược lại nguyên tắc lập nghiệp bền vững.',
      },
      missingHintVi: 'Cần xác nhận cả thư cảm ơn rèn nghề và ghi nhận vượt qua kỳ thử việc của khách.',
    },
  },
  HH: {
    prefix: 'HH',
    title: 'Đôi Trẻ Ghé Quán Trà Kể Chuyện Hòa Thuận',
    safeTitle: 'Đôi Trẻ Ghé Quán Trà Kể Chuyện Hòa Thuận',
    summary: 'Hai người khách sảnh Hợp Hôn quay lại Trà Thất chia sẻ cách lắng nghe và nhường nhịn nhau trong nếp nhà mới.',
    lead: 'Ghi nhận hai thói quen ứng xử giúp đôi bên giữ hòa khí lâu bền.',
    targetKey: 'tra',
    waypoint: { x: -40, y: 0, z: 24, label: 'Trà Thất Sơn Môn', layer: 'mortal', station2D: 'tra' },
    clues: ['t1_hh_1', 't1_hh_2'],
    clueLabels: {
      t1_hh_1: 'Lời chia sẻ: hai người thống nhất đợi nguội cơn giận mới cùng ngồi nói chuyện',
      t1_hh_2: 'Thiệp báo tin vui: hai bên gia đình cùng chia sẻ việc nhà rõ ràng, ấm cúng',
    },
    puzzleSpec: {
      poolIds: ['t1_hh_1', 't1_hh_2', 't1_hh_false'],
      required: ['t1_hh_1', 't1_hh_2'],
      reject: ['t1_hh_false'],
      optionLabels: {
        t1_hh_1: 'Biết lắng nghe và đợi tâm bình tĩnh mới trao đổi chuyện bất đồng',
        t1_hh_2: 'Phân chia công việc gia đình rõ ràng, tôn trọng nhịp sinh hoạt của nhau',
        t1_hh_false: 'Đổ mọi va chạm nhỏ trong nhà cho tuổi tác mà không chịu trò chuyện',
      },
      reasonsById: {
        t1_hh_false: 'Đổ lỗi cho tuổi tác thay vì đối thoại thẳng thắn chỉ làm khoảng cách thêm xa.',
      },
      missingHintVi: 'Hãy chọn đủ hai minh chứng về cách lắng nghe và sẻ chia việc nhà của đôi trẻ.',
    },
  },
  TR: {
    prefix: 'TR',
    title: 'Khách Trạch Nhật Báo Tin Việc Lớn Thuận Xuôi',
    safeTitle: 'Khách Chọn Ngày Báo Tin Việc Lớn Thuận Xuôi',
    summary: 'Vị khách chọn ngày khởi sự ghé Bảng Lịch báo tin buổi khai trương và chuyển dọn diễn ra suôn sẻ, tạnh ráo.',
    lead: 'Kiểm chứng hai khâu chuẩn bị giúp buổi khởi sự thuận lợi.',
    targetKey: 'lich',
    waypoint: { x: 37.44, y: 0, z: 40, label: 'Bảng Lịch Sơn Môn', layer: 'mortal', station2D: 'lich' },
    clues: ['t1_tr_1', 't1_tr_2'],
    clueLabels: {
      t1_tr_1: 'Sổ lịch tiết khí: ngày khởi sự nắng ráo, thuận tiện vận chuyển vật tư',
      t1_tr_2: 'Biên nhận hàng phố: đã thông báo trước cho láng giềng nên ai nấy đều vui vẻ phụ giúp',
    },
    puzzleSpec: {
      poolIds: ['t1_tr_1', 't1_tr_2', 't1_tr_false'],
      required: ['t1_tr_1', 't1_tr_2'],
      reject: ['t1_tr_false'],
      optionLabels: {
        t1_tr_1: 'Chọn đúng ngày tạnh ráo thuận tiết khí và chuẩn bị sẵn phương tiện',
        t1_tr_2: 'Báo trước và giữ lễ nghĩa với hàng phố xung quanh khi dọn đồ',
        t1_tr_false: 'Chỉ nhìn ngày trên giấy mà không chuẩn bị nhân lực và bạt che mưa',
      },
      reasonsById: {
        t1_tr_false: 'Chọn ngày đẹp mà bỏ bê khâu chuẩn bị thực tế thì việc lớn vẫn lúng túng như thường.',
      },
      missingHintVi: 'Cần đối chiếu đủ yếu tố thời tiết thuận lợi và sự chuẩn bị chu đáo với hàng phố.',
    },
  },
  CD: {
    prefix: 'CD',
    title: 'Khách Sân Quán Quay Lại Tặng Chén Trà Cảm Tạ',
    safeTitle: 'Khách Học Quán Quay Lại Tặng Chén Trà Cảm Tạ',
    summary: 'Người khách từng xếp hàng ở sân quán quay lại kể kết quả sau một quý kiên trì thực hiện kế hoạch.',
    lead: 'Đối chiếu hai bước chuyển biến thực tế của vị khách quen.',
    targetKey: 'tra',
    waypoint: { x: -40, y: 0, z: 24, label: 'Trà Thất Sơn Môn', layer: 'mortal', station2D: 'tra' },
    clues: ['t1_cd_1', 't1_cd_2'],
    clueLabels: {
      t1_cd_1: 'Ghi chép của khách: chia mục tiêu lớn thành từng việc nhỏ làm được mỗi tuần',
      t1_cd_2: 'Lời nhắn tại bàn trà: tâm thế vững vàng hơn khi hiểu xu hướng chỉ là lời nhắc chuẩn bị',
    },
    puzzleSpec: {
      poolIds: ['t1_cd_1', 't1_cd_2', 't1_cd_false'],
      required: ['t1_cd_1', 't1_cd_2'],
      reject: ['t1_cd_false'],
      optionLabels: {
        t1_cd_1: 'Chia việc lớn thành từng bước nhỏ đều đặn hằng tuần',
        t1_cd_2: 'Giữ tâm thế chủ động, xem dự báo là lời nhắc để chuẩn bị kỹ hơn',
        t1_cd_false: 'Khoanh tay ngồi chờ vận may tự rơi xuống mà không làm gì',
      },
      reasonsById: {
        t1_cd_false: 'Ngồi chờ thụ động không bao giờ biến dự định trên giấy thành kết quả ngoài đời.',
      },
      missingHintVi: 'Hãy chọn đủ hai ghi nhận về kế hoạch từng tuần và tâm thế chủ động của khách quen.',
    },
  },
});

export const SOLAR_TERMS_VI = deepFreeze([
  { idx: 0, nameVi: 'Tiểu Hàn', elementVi: 'Thủy', hintVi: 'Giữ ấm gan bàn chân, thưởng trà nóng và làm việc vừa sức.' },
  { idx: 1, nameVi: 'Đại Hàn', elementVi: 'Thổ', hintVi: 'Dọn dẹp nhà cửa gọn gàng, kiểm lại củi lửa và sổ sách cuối năm.' },
  { idx: 2, nameVi: 'Lập Xuân', elementVi: 'Mộc', hintVi: 'Gieo một thói quen tốt đầu năm, mở cửa đón gió sớm phương Đông.' },
  { idx: 3, nameVi: 'Vũ Thủy', elementVi: 'Mộc', hintVi: 'Mưa xuân ẩm dịu, chú ý bọc kỹ giấy tờ và hạt giống trong kho.' },
  { idx: 4, nameVi: 'Kinh Trập', elementVi: 'Mộc', hintVi: 'Vạn vật vươn mình, thích hợp bắt tay vào ca nghề đầu ngày.' },
  { idx: 5, nameVi: 'Xuân Phân', elementVi: 'Mộc', hintVi: 'Ngày đêm cân bằng, giữ nhịp làm việc và nghỉ ngơi điều độ.' },
  { idx: 6, nameVi: 'Thanh Minh', elementVi: 'Thổ', hintVi: 'Trời trong sáng, quét dọn bậc thềm và tưởng nhớ công ơn người trước.' },
  { idx: 7, nameVi: 'Cốc Vũ', elementVi: 'Thổ', hintVi: 'Mưa nuôi mầm lúa, thuận lợi ươm cây thảo mộc và giúp việc hàng phố.' },
  { idx: 8, nameVi: 'Lập Hạ', elementVi: 'Hỏa', hintVi: 'Nắng ấm đầu mùa, uống thêm nước mát và tránh nóng nảy lúc đông người.' },
  { idx: 9, nameVi: 'Tiểu Mãn', elementVi: 'Hỏa', hintVi: 'Lúa bắt đầu chắc hạt, làm việc gì cũng giữ chừng mực vừa đủ.' },
  { idx: 10, nameVi: 'Mang Chủng', elementVi: 'Hỏa', hintVi: 'Mùa gặt hái bận rộn, phân chia ca kíp rõ ràng để không quá tải.' },
  { idx: 11, nameVi: 'Hạ Chí', elementVi: 'Hỏa', hintVi: 'Ngày dài nhất năm, dành một khoảng tĩnh tọa buổi trưa giữ tâm thanh lương.' },
  { idx: 12, nameVi: 'Tiểu Thử', elementVi: 'Hỏa', hintVi: 'Oi bức tăng dần, ưu tiên bóng mát hiên trà và các chuyến đò chiều.' },
  { idx: 13, nameVi: 'Đại Thử', elementVi: 'Thổ', hintVi: 'Nắng gắt xen mưa rào, kiểm tra mái che và cống thoát nước quanh nhà.' },
  { idx: 14, nameVi: 'Lập Thu', elementVi: 'Kim', hintVi: 'Gió heo may chớm về, thu xếp công việc tồn đọng cho ngăn nắp.' },
  { idx: 15, nameVi: 'Xử Thử', elementVi: 'Kim', hintVi: 'Nắng hạ dịu dần, thuận lợi đi thuyền khảo sát thủy văn sông hồ.' },
  { idx: 16, nameVi: 'Bạch Lộ', elementVi: 'Kim', hintVi: 'Sương trắng đọng lá sớm mai, khoác thêm áo ấm khi ra bến sớm.' },
  { idx: 17, nameVi: 'Thu Phân', elementVi: 'Kim', hintVi: 'Thu khí trong trẻo, đọc một trang sách cổ và đối chiếu lại mục tiêu.' },
  { idx: 18, nameVi: 'Hàn Lộ', elementVi: 'Kim', hintVi: 'Sương thu se lạnh, dùng chén trà ấm dưỡng tỳ vị sau giờ lao tác.' },
  { idx: 19, nameVi: 'Sương Giáng', elementVi: 'Thổ', hintVi: 'Sương xuống đầu đông, gia cố mộng gỗ và tích trữ lương thực khô.' },
  { idx: 20, nameVi: 'Lập Đông', elementVi: 'Thủy', hintVi: 'Đông về tĩnh lặng, bồi đắp sức khỏe và chia sẻ cơm nóng cùng thợ xa.' },
  { idx: 21, nameVi: 'Tiểu Tuyết', elementVi: 'Thủy', hintVi: 'Gió bấc thổi nhẹ, ngủ sớm trước giờ Tý để giữ trọn tinh thần.' },
  { idx: 22, nameVi: 'Đại Tuyết', elementVi: 'Thủy', hintVi: 'Trời lạnh sâu, giữ lửa bếp ấm và hỏi thăm người già neo đơn.' },
  { idx: 23, nameVi: 'Đông Chí', elementVi: 'Thủy', hintVi: 'Một tia khí ấm nhen lại từ đêm dài, tĩnh tâm hướng về khởi đầu mới.' },
]);

export const TEA_HOUSE_LEADS = deepFreeze([
  { id: 'lead_dui_tea', elementVi: 'Kim', title: 'Tiếng Đàn Hiên Đoài Trà Lâu', detail: 'Khách quen bên Đoài Duyệt Trà Lâu nhắc hôm nay sương tan sớm, ghé thưởng trà dễ gặp bạn đồng đạo bàn chuyện nghề.', waypoint: { x: -124, y: 0, z: 20.5, label: 'Đoài Duyệt Trà Lâu', layer: 'mortal', station2D: 'tra' } },
  { id: 'lead_xun_herb', elementVi: 'Mộc', title: 'Hương Thảo Mộc Phố Tốn', detail: 'Chủ tiệm Hải Thị Dược Phố vừa phơi mẻ lá thơm mới hái, ghé qua xem cách phân loại thảo dược theo mùa.', waypoint: { x: 77.07, y: 0, z: 123.74, label: 'Hải Thị Dược Phố', layer: 'mortal', station2D: 'm_laoquan' } },
  { id: 'lead_nam_dock', elementVi: 'Thủy', title: 'Nhịp Chèo Bến Nam Môn', detail: 'Người lái đò Bến Nam Môn bảo mặt sông hôm nay phẳng lặng, rất hợp dạo một chuyến thuyền sang Cùng Thông Hồ.', waypoint: { x: -168, y: 0, z: 1297, label: 'Bến Thuyền Nam Môn', layer: 'mortal', station2D: 'compass' } },
  { id: 'lead_li_market', elementVi: 'Hỏa', title: 'Phiên Chợ Sớm Quảng Trường Ly', detail: 'Đầu đại lộ phía Nam đang nhộn nhịp hàng quán nóng hổi, ghé dùng bữa giúp hồi phục nhanh khí lực.', waypoint: { x: 0, y: 0, z: 128, label: 'Phố Chợ Nam Thành', layer: 'mortal', station2D: 'lich' } },
  { id: 'lead_gen_pagoda', elementVi: 'Thổ', title: 'Ánh Đèn Sân Bảo Tháp Cấn Cung', detail: 'Ngoài sân Trấn Sơn Bảo Tháp có Sứ Giả Cầm Đèn ngồi kể chuyện tiết khí và dấu tích những chặng đời đã qua.', waypoint: { x: 90, y: 0, z: -52, label: 'Sân Trấn Sơn Bảo Tháp', layer: 'mortal', station2D: 'lich' } },
]);

export const SAGA_NPCS = deepFreeze([
  { id: 'van_coc', personaId: 'van_coc', name: 'Thiền Sư Vân Cốc', safeName: 'Thiền Sư Vân Cốc', aiEnabled: 'co', x: -52, y: 0, z: -156.4, r: 0.55, layer: 'mortal', hermitIndex: 0, activeQuests: ['m01', 'm03', 'm12', 'm15'], spawnRadius: 85, despawnRadius: 105 },
  { id: 'khong_tiensinh', personaId: 'khong_tiensinh', name: 'Khổng Tiên Sinh', safeName: 'Khổng Tiên Sinh', aiEnabled: 'co', x: -49.8, y: 0, z: -150.1, r: 0.55, layer: 'mortal', hermitIndex: 1, activeQuests: ['m03', 'm04', 'm05', 'm09', 'm13'], spawnRadius: 85, despawnRadius: 105 },
  { id: 'dinh_menh_hoi', personaId: 'dinh_menh_hoi', name: 'Người Rao Định Mệnh Hội', safeName: 'Người Rao Tin Đồn Cổng Nam', aiEnabled: 'khong', x: 10, y: 0, z: 96, r: 0.55, layer: 'mortal', activeQuests: ['m02'], spawnRadius: 80, despawnRadius: 100 },
  { id: 'lo_ban_su', personaId: 'lo_ban_su', name: 'Công Thâu Nghiệt', safeName: 'Công Thâu Nghiệt', aiEnabled: 'khong', x: -1676, y: 0, z: -52, r: 0.55, layer: 'mortal', activeQuests: ['m08'], spawnRadius: 80, despawnRadius: 100 },
  { id: 'phan_quan', personaId: 'phan_quan', name: 'Phán Quan Khảo Công', safeName: 'Phán Quan Khảo Công', aiEnabled: 'co', x: -88, y: 0, z: -112, r: 0.55, layer: 'mortal', companion: { id: 'hoc_tro_loban', name: 'Học Trò Cũ Họ Công Thâu', x: -86.2, y: 0, z: -110.5, r: 0.55 }, activeQuests: ['m11'], spawnRadius: 75, despawnRadius: 95 },
  { id: 'huyen_hu', personaId: 'huyen_hu', name: 'Huyền Hư Chân Nhân', safeName: 'Huyền Hư Chân Nhân', aiEnabled: 'co', x: -46, y: 0, z: 20, r: 0.55, layer: 'mortal', meditatePad: { id: 'saga:meditate', x: -47.4, y: 0, z: 20, r: 2.4 }, activeQuests: ['m03', 'm12', 'm15'], spawnRadius: 75, despawnRadius: 95 },
  { id: 'maoshan_daonhan', personaId: 'maoshan_daonhan', name: 'Mao Sơn Đạo Nhân', safeName: 'Mao Sơn Đạo Nhân', aiEnabled: 'co', x: -18, y: 460, z: 185, r: 0.55, floorY: 460, floorTol: 8, layer: 'sky', activeQuests: ['m13', 'm14'], spawnRadius: 85, despawnRadius: 105 },
  { id: 'diatang_su', personaId: 'diatang_su', name: 'Sứ Giả Cầm Đèn Chân Nguyên', safeName: 'Sứ Giả Cầm Đèn Chân Nguyên', aiEnabled: 'co', x: 90, y: 0, z: -52, r: 0.55, layer: 'mortal', activeQuests: ['m11'], activeThreads: ['t2', 't4'], spawnRadius: 75, despawnRadius: 95 },
  { id: 'truclam_thiensu', personaId: 'truclam_thiensu', name: 'Thiền Sư Trúc Lâm', safeName: 'Thiền Sư Trúc Lâm', aiEnabled: 'kichban', x: -54.5, y: 0, z: -154.5, r: 0.55, layer: 'mortal', activeQuests: ['m15'], spawnRadius: 75, despawnRadius: 95 },
]);

export const SAGA_LANDMARKS = deepFreeze([
  { id: 'am_van_coc', name: 'Am Vân Cốc', x: -52, y: 0, z: -156.4, layer: 'mortal', station2D: 'tra' },
  { id: 'cong_nam_ngoai', name: 'Sân Ngoài Cổng Nam', x: 10, y: 0, z: 96, layer: 'mortal', station2D: 'an0' },
  { id: 'bo_doan_huyen_hu', spotId: 'saga:meditate', name: 'Bồ Đoàn Hiên Tây Trà Thất', x: -47.4, y: 0, z: 20, layer: 'mortal', station2D: 'tra' },
  { id: 'hom_gao_nghia_tinh', spotId: 'saga:charity_box', name: 'Hòm Gạo Nghĩa Tình Sơn Môn', x: 18, y: 0, z: 68, layer: 'mortal', station2D: 'huong' },
  { id: 'doai_duyet_tra_lau', name: 'Đoài Duyệt Trà Lâu', x: -124, y: 0, z: 20.5, buildingCenter: { x: -124, z: 27 }, layer: 'mortal', station2D: 'tra' },
  { id: 'san_ca_dai', name: 'Sân Ca Đài Đoài Trạch', x: -120, y: 0, z: 10.8, escortFrom: { x: -124, y: 0, z: 20.5 }, layer: 'mortal', station2D: 'tra' },
  { id: 'ben_nam_mon', name: 'Bến Thuyền Nam Môn', x: -168, y: 0, z: 1297, layer: 'mortal', station2D: 'compass' },
  { id: 'ben_cung_thong_ho', name: 'Bến Cùng Thông Hồ', x: 991.4, y: 0, z: 609.5, layer: 'mortal', station2D: 'compass' },
  { id: 'biet_thu_anh_hoa', spotId: 'saga:villa_audit', name: 'Sa Bàn Biệt Thự Anh Hoa Lý', x: -1676, y: 0, z: -52, layer: 'mortal', station2D: 'duongtrach' },
  { id: 'dich_tram_ben_nam', name: 'Dịch Trạm Bến Nam', x: -158.1, y: 0, z: 1298.2, layer: 'mortal', station2D: 'lich' },
  { id: 'hai_thi_duoc_pho', name: 'Hải Thị Dược Phố', x: 77.07, y: 0, z: 123.74, layer: 'mortal', station2D: 'm_laoquan' },
  { id: 'san_can_cung', name: 'Sân Khảo Công Càn Cung', x: -88, y: 0, z: -112, layer: 'mortal', station2D: 'huong' },
  { id: 'tran_son_bao_thap_san', name: 'Sân Trấn Sơn Bảo Tháp', x: 90, y: 0, z: -52, layer: 'mortal', station2D: 'lich' },
  { id: 'van_thang', name: 'Vân Thang', x: -72, y: 0, z: -17, layer: 'mortal', station2D: 'compass' },
  { id: 'hac_van_dai_hub', spotId: 'saga:crane_hub', name: 'Đài Hạc Vân Thiên Bàn', x: 0, y: 460, z: 205, layer: 'sky', station2D: 'compass' },
  { id: 'hac_van_dai_thienquan', spotId: 'saga:crane_thienquan', name: 'Hạc Vân Đài Thiền Quán', x: -628, y: 460, z: 412, layer: 'sky', station2D: 'compass' },
  { id: 'hac_van_dai_duocvien', spotId: 'saga:crane_duocvien', name: 'Hạc Vân Đài Dược Viên', x: 1282, y: 460, z: 64, layer: 'sky', station2D: 'compass' },
  { id: 'thien_the', name: 'Thiên Thê Đăng Vân', x: 78, y: 0, z: -50, layer: 'mortal', station2D: 'door_chinhdien' },
]);

export const SAGA_BARKS = deepFreeze({
  van_coc: [
    'Con ngồi đi. Trà còn nóng.',
    'Hạt nhỏ chăm đều cũng thành cây vững.',
    'Một việc lành nhỏ hôm nay quý hơn trăm lời hứa ngày mai.',
  ],
  khong_tiensinh: [
    'Sách ghi xu hướng, còn bước đi là ở đôi chân ngươi.',
    'Chữ tín giữ ở mộng gỗ và khay cơm, không giữ ở đầu môi.',
    'Làm xong thử kiểm lại một lượt xem còn sót điều gì không?',
  ],
  dinh_menh_hoi: [
    'Ấn sáp niêm phong, ai qua cổng ghé xem!',
    'Sao ngươi lại mang thước đo và lịch tiết khí ra đối chiếu?',
  ],
  lo_ban_su: [
    'Bạn trẻ, ngồi đi. Tôi chỉ đo kết cấu nhà theo sách riêng của tôi.',
    'Cột có chân vững thì tôi không tranh cãi thêm.',
  ],
  phan_quan: [
    'Bổn quan không viết sổ thay ai. Ngươi làm việc gì, sổ ghi việc ấy.',
    'Xét đơn phải nhìn chứng từ hai phía, không nghe lời đồn suông.',
  ],
  huyen_hu: [
    'Hơi thở đều thì gió ngoài hiên tự lắng.',
    'Bồ đoàn còn trống một chỗ, đạo hữu cứ thong thả ngồi.',
  ],
  maoshan_daonhan: [
    'Mấy hôm nay ngủ được mấy tiếng rồi? Lên mây nhớ mặc ấm.',
    'Hạc Vân Đài buộc kỹ dây neo rồi, đi về hai chiều đều êm.',
  ],
  diatang_su: [
    'Đèn này đủ sáng cho hai người. Đi chậm cũng là đi.',
    'Tiết khí đổi mùa rồi, nhớ giữ ấm lúc qua cầu.',
  ],
  truclam_thiensu: [
    'Núi ở trong lòng. Xuống núi mà ngồi.',
    'Trà ấm. Uống chậm thôi.',
    'Rửa chén. Rửa cho sạch.',
  ],
});

const ELEMENT_KEY_BY_VI = Object.freeze({
  'Mộc': 'Moc',
  'Hỏa': 'Hoa',
  'Thổ': 'Tho',
  'Kim': 'Kim',
  'Thủy': 'Thuy',
});

export function questText(item, isDivinationEnabled = true) {
  const src = typeof item === 'string' ? QUEST_BY_ID[item] : item;
  if (!src || typeof src !== 'object') {
    return { title: '', summary: '', lead: '' };
  }
  const safe = isDivinationEnabled === false;
  return {
    title: String((safe && src.safeTitle) ? src.safeTitle : (src.title || '')),
    summary: String((safe && src.safeSummary) ? src.safeSummary : (src.summary || '')),
    lead: String((safe && src.safeLead) ? src.safeLead : (src.lead || '')),
  };
}

export function tienPhuForYong(wx) {
  if (typeof wx === 'string' && Object.prototype.hasOwnProperty.call(TIEN_PHU_BY_ELEMENT, wx)) {
    return TIEN_PHU_BY_ELEMENT[wx];
  }
  const vi = formatElementVi(wx);
  const key = ELEMENT_KEY_BY_VI[vi] || 'Tho';
  return TIEN_PHU_BY_ELEMENT[key];
}

export function followupForStoryTag(tag, yongWx) {
  const raw = typeof tag === 'string' ? tag.trim() : '';
  const prefix = raw.split('-')[0]?.toUpperCase() || 'CD';
  const base = CLIENT_FOLLOWUP_TEMPLATES[prefix] || CLIENT_FOLLOWUP_TEMPLATES.CD;
  const elementVi = formatElementVi(yongWx);
  return {
    ...base,
    tag: raw || 'CD-chung',
    elementVi,
    harmonyNote: `Gợi ý điều hòa theo hành ${elementVi}: giữ nhịp kiểm chứng hai chiều trước khi kết luận.`,
  };
}

export function npcMemoryLine(npcId, saga = null, careerSummary = null, isDivinationEnabled = true) {
  const choices = saga?.choices || {};
  const perks = saga?.perks || {};
  const done = saga?.done || {};
  const completedCareer = Array.isArray(careerSummary?.completedQuestIds)
    ? careerSummary.completedQuestIds.length
    : careerSummary?.completed && typeof careerSummary.completed === 'object'
      ? Object.keys(careerSummary.completed).length
      : Number(careerSummary?.earned) || 0;

  if (npcId === 'truclam_thiensu') {
    return done.m15
      ? 'Trà nguội vừa uống. Việc hôm nay là gì?'
      : 'Núi ở trong lòng. Xuống núi mà ngồi.';
  }

  if (npcId === 'van_coc') {
    if (done.m15 && saga?.threads?.motto) {
      return `Con đã khắc câu «${saga.threads.motto}» lên đá tâm ấn. Giờ cứ sống giản dị như chén trà trước mặt.`;
    }
    if (choices.m03 === 'thuc_nghe') {
      return 'Lão tăng nhớ con chọn gánh nước và góp gạo âm thầm từ dạo đầu lên núi. Tay làm thật thì lòng tự sáng.';
    }
    if (choices.m03 === 'quyen_bien') {
      return 'Con biết ngồi lắng nghe cả hai phía trên bàn đá hôm trước. Giữ được sự điềm tĩnh ấy rất đáng quý.';
    }
    if (choices.m01 === 'chinh_phap') {
      return isDivinationEnabled === false
        ? 'Con đọc kỹ lịch tiết khí từ buổi đầu qua cổng Học Quán. Nhớ đem điều đã học ra giúp người.'
        : 'Con đọc kỹ khung tiết khí từ buổi đầu qua Sơn Môn. Nhớ rằng hiểu quy luật là để tự rèn mình.';
    }
    return 'Con ngồi đi. Trà còn nóng, cứ thong thả kể chuyện đường xa.';
  }

  if (npcId === 'khong_tiensinh' || npcId === 'an') {
    if (completedCareer >= 6 && choices.m06 === 'quyen_bien') {
      return 'Cả An lẫn gánh hát Ca Đài đều nhắc tấm lòng hào hiệp của ngươi ở Đoài Trạch. Tay nghề đã vững lại biết trọng người.';
    }
    if (completedCareer >= 3) {
      return `Ta thấy ngươi đã tự tay hoàn thành ${completedCareer} việc ở xưởng cùng bé An. Chữ tín viết bằng mồ hôi không bao giờ phai.`;
    }
    if (choices.m04 === 'thuc_nghe') {
      return 'Từ buổi đầu xuống phường ngươi đã chọn xắn tay vào làm thật. Vậy hôm nay định rèn thêm khâu nào?';
    }
    return 'Sách ghi nguyên tắc trên giấy, còn ra xưởng phải nhìn tận mắt từng chiếc nhãn. Ngươi đã kiểm kỹ chưa?';
  }

  if (npcId === 'lo_ban_su' || npcId === 'hoc_tro_loban' || npcId === 'phan_quan') {
    if (npcId === 'hoc_tro_loban') {
      if (choices.m08 === 'chinh_phap') {
        return 'Nhờ bạn chỉ rõ sa bàn thông thoáng hôm ở Anh Hoa Lý, tôi đã rời bỏ lối làm ăn mập mờ và ra đây làm chứng công tâm.';
      }
      if (choices.m08 === 'thuc_nghe') {
        return 'Thấy bạn tự tay sửa lại từng góc nhà cho gia chủ, tôi hiểu nghề mộc chân chính phải lấy sự an ổn của người ở làm đầu.';
      }
      if (choices.m08 === 'quyen_bien') {
        return 'Biên bản hoàn tiền hôm trước đã gửi về Càn Cung đầy đủ, tôi xin góp sức khắc phục phần việc còn lại.';
      }
      return 'Tôi từng phụ việc ở xưởng Tây Thành, nay tới sân Càn Cung trình bày lại sự việc cho minh bạch.';
    }
    if (npcId === 'lo_ban_su') {
      if (perks.dmh_wax_seal) {
        return 'Con dấu sáp trong tay bạn trẻ... Hóa ra người ở Cổng Nam đã trao sổ cho bạn. Tôi xin thu dọn và hoàn trả chi phí.';
      }
      if (choices.m02 === 'chinh_phap') {
        return 'Bạn trẻ là người đã bóc tách tờ truyền đơn ở Cổng Nam ư? Vậy mời xem thử kết cấu căn biệt thự này.';
      }
      return 'Bạn trẻ, ngồi đi. Cứ lấy thước và la bàn của bạn ra đối chiếu với bản vẽ của tôi.';
    }
    if (choices.m11 === 'quyen_bien' || perks.relief_fund) {
      return 'Quỹ cứu trợ thợ mỏ của người đã giúp nhiều gia đình qua cơn túng ngặt. Bổn quan ghi nhận tấm lòng công minh ấy.';
    }
    return 'Bổn quan chỉ đọc đúng những gì chính tay mỗi người đã làm. Cứ bình tâm đối chiếu chứng từ.';
  }

  if (npcId === 'huyen_hu') {
    if (perks.relief_fund) {
      return 'Tâm đạo hữu vốn nhẹ nhàng nhờ việc nghĩa cứu người ở Càn Cung; buổi tĩnh tọa hôm nay chỉ cần nửa tuần hương là đủ thấu suốt.';
    }
    return 'Gió qua rèm trúc không lưu dấu. Đạo hữu cứ ngồi điều hòa hơi thở trên bồ đoàn hiên Tây.';
  }

  if (npcId === 'maoshan_daonhan') {
    return done.m14
      ? 'Tuyến Hạc Vân Đài qua bốn đảo mây đã thông suốt hai chiều. Khi nào mỏi chân cứ ghé uống chén trà ấm.'
      : 'Mấy hôm nay ngủ có đủ giấc không? Trước khi qua cầu mây hay lên Hạc Vân Đài nhớ nhìn kỹ cọc tiêu gió.';
  }

  if (npcId === 'diatang_su') {
    return (saga?.flags?.rebornEchoSeen || 0) > 0
      ? 'Qua bao chặng hành trình, ngọn đèn nhỏ trên tay vẫn hướng về phía trước. Bạn cứ bước tiếp thong thả.'
      : 'Đèn này đủ sáng cho hai người. Mỗi mùa tiết khí đổi thay đều mở ra một cơ hội làm mới chính mình.';
  }

  return 'Đường dài đi từng bước vững, chén trà ấm luôn sẵn đợi người chân thành.';
}
