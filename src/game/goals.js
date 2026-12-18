// Con đường của bạn: tối đa ba gợi ý cá nhân, không ghi state hay cấp thưởng.
// Không gọi realmState/phapState/adLevel/homeState hoặc import state.js/stations.js.
import { REALMS, PHAP } from './realm.js';
import { AD_LEVELS, NG_LEVELS } from './huyenhoc.js';
import { levelOf, xpFor } from './progress.js';
import { TEXT } from './features.js';

const finite = (v) => (Number.isFinite(v) ? v : 0);
const xpOf = (s) => Math.max(0, finite(s?.xp));
const ownsHome = (s) => Number.isInteger(s?.home?.own?.h);
const readPhapTier = (s, id) => {
  const tier = s?.phap?.[id];
  return Number.isInteger(tier) && tier >= 1 && tier <= 3 ? tier : 0;
};
// Cùng ngưỡng qua án với recordCase/classicalListBody. Chỉ đọc điểm đã lưu,
// không kéo engine chấm án vào evaluator thành tựu.
const classicalPassed = (s) => Object.values(s?.classical || {})
  .filter((score) => Number.isFinite(score) && score >= 0.6 && score <= 1).length;

/** Mirror realmState cho bản cũ thiếu realm; cảnh giới đã lưu luôn ưu tiên hơn XP. */
export function realmIdxMirror(s) {
  if (s?.realm != null && typeof s.realm === 'object') {
    const idx = s.realm.idx;
    return Number.isInteger(idx) && idx >= 0 && idx < REALMS.length ? idx : 0;
  }
  const raw = levelOf(xpOf(s));
  let idx = 0;
  REALMS.forEach((realm, i) => { if (raw >= realm.min) idx = i; });
  return idx;
}

// --- 12 thành tựu trung/hậu kỳ (metadata cho state.js; id cố định — khớp save cũ) ----------------------------
export const LONG_ACHIEVEMENTS = [
  { id: 'luyenkhi', name: 'Bước vào tu đạo', desc: 'Đột phá lên Luyện Khí' },
  { id: 'trucco', name: 'Trúc Cơ', desc: 'Đột phá lên Trúc Cơ' },
  { id: 'kimdan', name: 'Kim Đan', desc: 'Đột phá lên Kim Đan' },
  { id: 'nguyenanh', name: 'Nguyên Anh', desc: 'Đột phá lên Nguyên Anh' },
  { id: 'phaikhoidau', name: 'Khai môn', desc: 'Học tầng đầu một pháp môn' },
  { id: 'phaidangphong', name: 'Đăng phong', desc: 'Một pháp môn đạt tầng 3' },
  { id: 'anca', name: 'An cư', desc: 'Có nhà riêng đầu tiên' },
  { id: 'kiepdauthai', name: 'Kiếp mới', desc: 'Đầu thai kiếp đầu' },
  { id: 'bkiep', name: 'Ba kiếp người', desc: 'Đầu thai ba lần' },
  { id: 'phithang', name: 'Phi thăng', desc: 'Đắc Đạo rồi phi thăng — Chân Nhân' },
  { id: 'anco8', name: 'Thông Án Cổ', desc: 'Vượt 8 bộ Án Cổ, mỗi án ≥ 60%' },
  { id: 'tulap50', name: 'Tự lập', desc: 'Cả đời kiếm được 50 đồng' },
];

/** Predicate boolean cho evaluator; caller chịu trách nhiệm grant một lần theo s.achievements[id]. */
export function progressMilestones(s) {
  const realm = realmIdxMirror(s);
  const tiers = PHAP.map((phap) => readPhapTier(s, phap.id));
  return {
    luyenkhi: realm >= 1,
    trucco: realm >= 2,
    kimdan: realm >= 3,
    nguyenanh: realm >= 4,
    phaikhoidau: tiers.some((tier) => tier >= 1),
    phaidangphong: tiers.some((tier) => tier === 3),
    anca: ownsHome(s),
    kiepdauthai: finite(s?.incarnation?.n) >= 1,
    bkiep: finite(s?.incarnation?.n) >= 3,
    phithang: finite(s?.ascended?.count) >= 1,
    anco8: classicalPassed(s) >= 8,
    tulap50: finite(s?.life?.earned) >= 50,
  };
}

function realmGoal(s, context, realm, raw) {
  const next = REALMS[realm + 1];
  if (!next) return null;
  const need = next.need || {}, missing = [];
  const adScore = finite(s?.life?.amduc?.score);
  const ad = AD_LEVELS.reduce((current, level, i) => adScore >= level.min ? i : current, 0);
  const ng = NG_LEVELS.findIndex((level) => Math.max(0, finite(s?.life?.nghiep)) <= level.max);
  if (raw < next.min) {
    missing.push(`Cấp ${next.min} (hiện ${raw}; còn ${xpFor(next.min) - xpOf(s)} ${TEXT.point} tích lũy)`);
  }
  if (need.ad != null && ad < need.ad) {
    missing.push(`Âm Đức từ «${AD_LEVELS[need.ad].name}» (hiện «${AD_LEVELS[ad].name}»)`);
  }
  if (need.ng != null && ng > need.ng) {
    missing.push(`Nghiệp không quá «${NG_LEVELS[need.ng].name}» (hiện «${NG_LEVELS[ng].name}»)`);
  }
  if (need.reading && !context.reading) missing.push('Hoàn thành một án cho khách hôm nay');
  const meditated = Math.max(0, finite(context.meditated));
  if (need.meditate && meditated < need.meditate) {
    missing.push(`Tĩnh tọa thêm ${Math.ceil(need.meditate - meditated)} giây trên bồ đoàn (cần ${need.meditate} giây liên tục)`);
  }
  // need.kiep chỉ là metadata ở realm.js: breakthrough chưa kiểm tra một
  // nhiệm vụ thiên kiếp riêng. Không bịa điều kiện mà người chơi không thể làm.
  return {
    priority: !missing.length ? 0 : raw >= next.min ? 15 : raw >= next.min - 1 ? 25 : 55,
    goal: {
      id: next.id,
      title: `Đột phá ${next.name}`,
      hint: missing.length
        ? `Chuẩn bị bước tiếp từ ${REALMS[realm].name}. Xem các điều kiện trong Sinh tồn › Tu luyện.`
        : `Đã sẵn sàng bước tiếp từ ${REALMS[realm].name}. Mở Sinh tồn › Tu luyện khi bạn muốn đột phá.`,
      missing,
      action: { kind: 'life' },
    },
  };
}

function firstPhapGoal(s, realm) {
  if (PHAP.some((phap) => readPhapTier(s, phap.id) > 0)) return null;
  const yong = s?.player?.yong?.primary;
  // Mirror giá tầng 1 của phapCost (giảm 50% khi hợp Dụng thần), không gọi
  // accessor vì nó khởi tạo s.phap. filter/map/sort chỉ thay mảng mới.
  const unlocked = PHAP.filter((phap) => phap.realm <= realm)
    .map((phap) => ({ phap, cost: Math.round(phap.cost * (phap.wx?.includes(yong) ? 0.5 : 1)) }))
    .sort((a, b) => a.cost - b.cost);
  if (!unlocked.length) return null;
  const { phap, cost } = unlocked[0];
  const short = Math.max(0, cost - Math.max(0, finite(s?.phucKhi)));
  return {
    priority: short ? 35 : 10,
    goal: {
      id: 'phaikhoidau',
      title: 'Học pháp môn đầu tiên',
      hint: `${phap.name} đã mở ở cảnh giới của bạn${phap.wx?.includes(yong) ? ', hợp Dụng thần' : ''}. Tầng đầu cần ${cost} ${TEXT.point}; bạn có thể chọn môn khác trong Sinh tồn › Tu luyện.`,
      missing: short ? [`Còn thiếu ${short} ${TEXT.point} để học ${phap.name} tầng 1`] : [],
      action: { kind: 'life' },
    },
  };
}

/**
 * Tối đa 3 mục {id,title,hint,missing:string[],action:{kind,id?},go:null}.
 * context: {reading?:boolean, meditated?:number} — dữ kiện hôm nay do caller
 * truyền; hàm không đọc đồng hồ hoặc reset daily. go:null dành cho reader cũ.
 * Ưu tiên việc đã đủ điều kiện, đột phá gần tới, rồi tu học/pháp môn/nhà.
 * Một mục mỗi nhánh; Án Cổ 1 → 3 → 8. Không lặp tutorial hoặc gợi ý tử vong.
 * 'cases' mở Án Cổ, 'homes' mở nhà rao bán, 'life' mở Sinh tồn/Tu luyện.
 * Mục hoàn tất tự ẩn; [] hợp lệ, không đòi đầu thai/phi thăng để hết gợi ý.
 */
export function goalsFor(s, context = {}) {
  const realm = realmIdxMirror(s), raw = levelOf(xpOf(s));
  const candidates = [realmGoal(s, context || {}, realm, raw), firstPhapGoal(s, realm)].filter(Boolean);
  const passed = classicalPassed(s), target = [1, 3, 8].find((count) => count > passed);
  if (target) {
    candidates.push({
      priority: 30,
      goal: {
        id: `anco${target}`,
        title: target === 1 ? 'Vượt Án Cổ đầu tiên' : `Thông ${target} Án Cổ`,
        hint: 'Đối chiếu lời giải với sách cổ, mỗi án đạt từ 60%. Có thể học lại án chưa qua theo nhịp của bạn.',
        missing: [`Đã qua ${passed}/${target} án; còn ${target - passed} án đạt từ 60%`],
        action: { kind: 'cases' },
      },
    });
  }
  if (!ownsHome(s)) {
    candidates.push({
      priority: 40,
      goal: {
        id: 'anca',
        title: 'An cư — căn nhà đầu tiên',
        hint: 'Xem các căn nhà rao bán và giá hiện tại ở Nha Môn Địa Ốc. Chọn nơi hợp ý khi đã dành dụm đủ.',
        missing: ['Chưa có nhà riêng'],
        action: { kind: 'homes' },
      },
    });
  }
  return candidates.sort((a, b) => a.priority - b.priority).slice(0, 3)
    .map(({ goal }) => ({ ...goal, go: null }));
}
