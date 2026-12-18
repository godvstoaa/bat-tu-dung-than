// ============================================================================
//  HÀNH TRÌNH LIÊN HOÀN — giao diện thẻ theo dõi màn hình & sổ tay 4 ngăn.
//  Chỉ dựng giao diện bằng phần tử DOM thuần, tuân thủ chuẩn bàn phím WAI-ARIA,
//  khóa an toàn khủng hoảng đồng bộ và quy chuẩn từ vựng học thuật tiếng Việt.
// ============================================================================

import {
  MAIN_QUEST_IDS,
  VALID_APPROACHES,
  SAGA_PK_MAX,
  SAGA_DAILY_PK_CAP,
  SAGA_MOTTO_MAX,
  sagaState,
  cleanMotto,
  formatElementVi,
  selectSagaApproach,
  setSagaFlag,
} from './saga-state.js';
import {
  ACTS,
  QUEST_BY_ID,
  APPROACH_META,
  SAGA_PERK_META,
  CAREER_BRIDGE_ARCS,
  SAGA_NPCS,
  questText,
  tienPhuForYong,
  npcMemoryLine,
} from './saga-data.js';
import {
  buildEvalContext,
  evaluateQuest,
  evaluateAllSaga,
  submitQuestPuzzle,
  submitMotto,
  completeSagaQuest,
  claimThreadMilestone,
  setTrackedTarget,
  resolveActiveTrackerModel,
} from './saga-core.js';
import {
  resolveWaypoint,
  computeBearing,
  clampScreenEdge,
} from './saga-waypoint.js';
import { FEATURES, TEXT } from './features.js';
import { guardCrisis, crisisStrip } from './crisis-ui.js';
import { goalsBody } from './goals-ui.js';
import { listTitlesWithProgress } from './titles-core.js';
import { titlesBody } from './titles-ui.js';
import * as S from './state.js';
import * as LIFE from './life.js';
import { adState } from './amduc.js';
import { QUESTS as CAREER_QUESTS, questById as careerQuestById } from './career/content.js';
import { workbenchLocation } from './career/locations.js';
import {
  HOUR_TEXT as FATE_HOUR_TEXT,
  PERK as FATE_PERK,
  questFor as fateQuestFor,
  spotFor as fateSpotFor,
  inHours as fateInHours,
  fateState,
} from './fatequest.js';
import { GUA as BQ_GUA, guaById } from './batquai.js';

const WX_CODE_BY_VI = Object.freeze({
  'Mộc': '\u6728',
  'Hỏa': '\u706b',
  'Thổ': '\u571f',
  'Kim': '\u91d1',
  'Thủy': '\u6c34',
});

const FATE_HOUR_OPTIONS = Object.freeze([
  { wx: '\u6c34', label: 'Hợi – Tý (21 đến 1 giờ)', elemVi: 'Thủy' },
  { wx: '\u6728', label: 'Dần – Mão (3 đến 7 giờ)', elemVi: 'Mộc' },
  { wx: '\u706b', label: 'Tỵ – Ngọ (9 đến 13 giờ)', elemVi: 'Hỏa' },
  { wx: '\u91d1', label: 'Thân – Dậu (15 đến 19 giờ)', elemVi: 'Kim' },
  { wx: '\u571f', label: 'Thìn · Tuất · Sửu · Mùi', elemVi: 'Thổ' },
]);

const DIVINATION_ONLY_ACH = new Set(['first_stick', 'top_stick', 'patience', 'lantern5']);

const SLOT_LABELS_VI = Object.freeze({
  focus: 'Hướng điều hòa khí lực',
  routine: 'Nhịp sinh hoạt đầu ngày',
  reading: 'Cách đối chiếu cổ thư',
  action: 'Cách thực hành việc nghĩa',
  shift_window: 'Khung giờ nhận ca thợ',
  work_style: 'Quy tắc giữ chữ tín',
  lighting: 'Góc đặt đèn sân khấu Ca Đài',
  stage_cue: 'Tín hiệu chuyển cảnh năm màn',
  altar: 'Vị trí đặt bàn thờ',
  bed: 'Hướng kê giường nghỉ',
  mingtang: 'Bố trí khoảng Minh đường giữa nhà',
  budget_plan: 'Kế hoạch ngân sách An Cư',
  moving_slot: 'Thời điểm chuyển đồ mùa mưa',
  tea_regimen: 'Thức uống ấm lành dưỡng sinh',
  rest_rhythm: 'Nhịp ăn nghỉ hằng ngày',
  attitude: 'Thái độ trước khúc quanh cuộc sống',
  cultivation: 'Phương châm bồi đắp đạo cơ',
  wind_reading: 'Luồng gió thuận trên Thiên Bàn',
  bridge_step: 'Nhịp bước qua cầu mây',
  wing_route: 'Tuyến lượn Hạc Vân Đài',
  island_care: 'Quy tắc thu hái và bảo trì đảo ngoại',
});

const ECHO_LABELS_VI = Object.freeze({
  m01_chinh_phap: 'Khởi tâm bằng cổ lý tại Sơn Môn',
  m01_thuc_nghe: 'Khởi tâm bằng lao động tại Sơn Môn',
  m01_quyen_bien: 'Khởi tâm bằng hòa khí trà đạo',
  dmh_repelled_chinh_phap: 'Bác bỏ lời đồn Cổng Nam bằng chứng cứ',
  dmh_repelled_thuc_nghe: 'Chứng minh tự lực thắng lời đồn Cổng Nam',
  dmh_repelled_quyen_bien: 'Hòa giải đám đông và thu ấn sáp mật',
  vancoc_vow_chinh_phap: 'Vấn đạo Am Vân Cốc theo mạch cổ học',
  vancoc_vow_thuc_nghe: 'Vấn đạo Am Vân Cốc theo mạch thiện sự',
  vancoc_vow_quyen_bien: 'Vấn đạo Am Vân Cốc theo mạch tĩnh tọa',
  m04_chinh_phap: 'Lập thân thuận nhịp canh giờ Bát Quái',
  m04_thuc_nghe: 'Vào nghề đầu tay tại xưởng thành',
  m04_quyen_bien: 'Giao thương gắn kết phố chợ bản địa',
  m05_chinh_phap: 'Giữ minh bạch chứng từ Ngũ Phường',
  m05_thuc_nghe: 'Rèn vững tay nghề mộc và giao nhận',
  m05_quyen_bien: 'Dung hợp Bách Nghệ cùng chữ tín xưởng',
  m06_chinh_phap: 'Dàn ánh sáng chuẩn mực đêm Ca Đài',
  m06_thuc_nghe: 'Hộ tống Cầm Sư và dựng sân khấu Đoài Trạch',
  sponsor_cadai: 'Bảo trợ hội trà ca Đoài Duyệt Lâu',
  m07_chinh_phap: 'Khảo chứng thủy văn sông Huyền Hà',
  m07_thuc_nghe: 'Tự tay chèo thuyền cập Cùng Thông Hồ',
  river_sponsor: 'Góp sức bảo trì cầu bến Nam Môn',
  lobansu_exposed: 'Phá giải ngụy biện Dương Trạch Tây Thành',
  lobansu_repaired: 'Chỉnh sửa thực địa biệt thự Anh Hoa Lý',
  lobansu_mediated: 'Lập biên bản hoàn tiền công tâm Tây Thành',
  m09_chinh_phap: 'Quy hoạch tích lũy An Cư bền vững',
  m09_thuc_nghe: 'Đồng hành cùng An vượt mùa mưa Bến Nam',
  m09_quyen_bien: 'Giữ sạch nợ nần và tương trợ Liêu Xá',
  m10_chinh_phap: 'Điều hòa dưỡng sinh tại Lão Quân Điện',
  m10_thuc_nghe: 'Giữ thân khỏe mạnh và bữa ăn điều độ',
  herb_patron: 'Chung tay gây quỹ thuốc nghĩa tình Hải Thị',
  m11_chinh_phap: 'Phân xử công tâm ba lá đơn Càn Cung',
  m11_thuc_nghe: 'Lao tác công ích bồi đắp công đức',
  relief_fund_patron: 'Lập quỹ cứu trợ thợ mỏ nghèo Càn Cung',
  relief_fund: 'Lập quỹ cứu trợ thợ mỏ nghèo Càn Cung',
  m12_chinh_phap: 'Khảo nghiệm cổ pháp củng cố đạo cơ',
  m12_thuc_nghe: 'Tĩnh tọa khảo tâm bên hiên Tây Trà Thất',
  m12_quyen_bien: 'Vấn đáp điều tức mở ngưỡng đạo cơ',
  m13_chinh_phap: 'Qua cầu mây khảo sát Thư Đạo Đảo',
  m13_thuc_nghe: 'Luyện hơi thở tầng cao tại Thiên Đàn Đảo',
  m13_quyen_bien: 'Đàm đạo trà mây tại Đại Sảnh Thiên Bàn',
  m14_chinh_phap: 'Mở lối Hạc Vân sang Thiền Quán Đảo',
  m14_thuc_nghe: 'Thu sương linh thảo trên Dược Viên Đảo',
  m14_quyen_bien: 'Kết nối cọc tiêu Hạc Vân Đài hai chiều',
  m15_chinh_phap: 'Đăng đỉnh Vọng Đài tổng kết cổ pháp',
  m15_thuc_nghe: 'Mang chứng tích nghề về thưởng trà hạ sơn',
  m15_quyen_bien: 'Khắc Minh Văn Tâm Ấn viên mãn quy tâm',
});

const FALLBACK_WORKBENCHES = Object.freeze({
  kitchen: { x: 4842, y: 0, z: 354, roomKey: 'cmine', label: 'Bếp Mỏ Khoáng Sơn · Đại Hồ' },
  joinery: { x: -82, y: 0, z: 92, label: 'Xưởng Mộc Đan Hà' },
  delivery: { x: -155, y: 0, z: 1287, label: 'Dịch Trạm Bến Nam Môn' },
  scribe: { x: 24, y: 0, z: -120, label: 'Thư Phường Phục Dựng' },
  stage: { x: -120, y: 0, z: 10.8, label: 'Sân Ca Đài Đoài Trạch' },
  ledger: { x: -88, y: 0, z: -112, label: 'Quầy Đối Soát Nha Môn' },
});

const DIR8_ARROWS = Object.freeze({
  N: '↑',
  NE: '↗',
  E: '→',
  SE: '↘',
  S: '↓',
  SW: '↙',
  W: '←',
  NW: '↖',
  'Bắc': '↑',
  'Đông Bắc': '↗',
  'Đông': '→',
  'Đông Nam': '↘',
  'Nam': '↓',
  'Tây Nam': '↙',
  'Tây': '←',
  'Tây Bắc': '↖',
});

const JOURNAL_TABS = Object.freeze([
  { key: 'saga', id: 'hq-saga-tab-saga', label: '📜 Hành trình' },
  { key: 'career', id: 'hq-saga-tab-career', label: '⚒ Chân nghề' },
  { key: 'threads', id: 'hq-saga-tab-threads', label: '🧭 Cơ duyên' },
  { key: 'daily', id: 'hq-saga-tab-daily', label: '🌱 Con đường' },
]);

const GIVER_BY_ID = new Map((SAGA_NPCS || []).map((n) => [n.id, n]));

function isHiddenChain(node, stopAt = null) {
  for (let cur = node; cur && cur !== stopAt; cur = cur.parentNode) {
    if (cur.hidden === true || cur.hasAttribute?.('hidden')) return true;
    if (String(cur.tagName || '').toUpperCase() === 'DETAILS' && !cur.open && cur !== node) {
      let insideSummary = false;
      for (let p = node; p && p !== cur; p = p.parentNode) {
        if (String(p.tagName || '').toUpperCase() === 'SUMMARY') {
          insideSummary = true;
          break;
        }
      }
      if (!insideSummary) return true;
    }
  }
  return false;
}

export function hasActiveCrisisLock(panelRoot = null) {
  const doc = globalThis.document || null;
  const host = panelRoot || doc?.getElementById?.('hq-panel') || doc || null;
  if (!host || typeof host.querySelectorAll !== 'function') return false;
  if (host.hidden === true || host.hasAttribute?.('hidden')) return false;
  const rows = host.querySelectorAll('.hq-crisis-btns');
  for (let i = 0; i < rows.length; i++) {
    if (!isHiddenChain(rows[i], host)) return true;
  }
  return false;
}

export function isEditableTarget(el) {
  if (!el || typeof el !== 'object') return false;
  const tag = String(el.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable === true) return true;
  const ce = el.getAttribute?.('contenteditable');
  return ce === '' || ce === 'true' || ce === 'plaintext-only';
}

function setId(node, id) {
  node.id = id;
  node.setAttribute?.('id', id);
  return node;
}

function setHidden(node, hidden) {
  if (!node) return node;
  const on = Boolean(hidden);
  node.hidden = on;
  if (on) node.setAttribute?.('hidden', '');
  else node.removeAttribute?.('hidden');
  return node;
}

function setDisabled(node, disabled) {
  if (!node) return node;
  const on = Boolean(disabled);
  node.disabled = on;
  if (on) node.setAttribute?.('disabled', '');
  else node.removeAttribute?.('disabled');
  return node;
}

function setData(node, camelKey, val) {
  if (!node) return node;
  const s = String(val ?? '');
  if (node.dataset) node.dataset[camelKey] = s;
  const kebab = camelKey.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
  node.setAttribute?.(`data-${kebab}`, s);
  return node;
}

function stripHanziText(str) {
  return String(str ?? '').replace(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+/gu, '').replace(/\s{2,}/g, ' ').trim();
}

function mk(doc, tag, cls = '', text = null) {
  const n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text !== null && text !== undefined) n.textContent = String(text);
  return n;
}

function mkBtn(doc, cls, text, onClick = null) {
  const b = mk(doc, 'button', cls, text);
  b.type = 'button';
  b.setAttribute?.('type', 'button');
  if (typeof onClick === 'function') b.onclick = onClick;
  return b;
}

function mkChip(doc, variant, text) {
  return mk(doc, 'span', variant ? `hq-saga-chip ${variant}` : 'hq-saga-chip', text);
}

function normalizeTabKey(raw) {
  const s = String(raw || 'saga').trim().toLowerCase();
  if (s === 'career' || s === 'chan_nghe' || s === 'channghe' || s === 'craft') return 'career';
  if (s === 'threads' || s === 'co_duyen' || s === 'coduyen' || s === 'fate' || s === 'followup') return 'threads';
  if (s === 'daily' || s === 'con_duong' || s === 'conduong' || s === 'goals' || s === 'tasks' || s === 'achievements') return 'daily';
  return 'saga';
}

function isDivinationOn(ctx) {
  if (ctx && typeof ctx.divinationEnabled === 'boolean') {
    return Boolean(FEATURES.divination && ctx.divinationEnabled);
  }
  return Boolean(FEATURES.divination);
}

function pointLabel(divOn) {
  return divOn ? TEXT.point : 'Điểm Tu Học';
}

function bookLabel(divOn) {
  return divOn ? TEXT.book : 'Sổ Tu Học';
}

function sanitizeDisplayVi(raw, divOn) {
  const clean = stripHanziText(raw);
  if (divOn) return clean;
  return clean
    .replace(/Sổ\s*Mệnh/giu, 'Sổ Tu Học')
    .replace(/Phúc\s*Khí/giu, 'Điểm Tu Học')
    .replace(/\bPK\b/gu, 'Điểm Tu Học')
    .replace(/Âm\s*Đức/giu, 'Điểm Thiện Hành')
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

function scrubSubtreeForIos(node, divOn) {
  if (!node) return node;
  if (node.nodeType === 3) {
    if (typeof node._text === 'string') node._text = sanitizeDisplayVi(node._text, divOn);
    if (typeof node.textContent === 'string') node.textContent = sanitizeDisplayVi(node.textContent, divOn);
    return node;
  }
  const aria = node.getAttribute?.('aria-label');
  if (aria) node.setAttribute('aria-label', sanitizeDisplayVi(aria, divOn));
  const kids = node.childNodes || node.children || [];
  if (!kids.length && typeof node.textContent === 'string' && node.textContent) {
    node.textContent = sanitizeDisplayVi(node.textContent, divOn);
  } else {
    for (let i = 0; i < kids.length; i++) scrubSubtreeForIos(kids[i], divOn);
  }
  return node;
}

function humanizeEchoVi(key) {
  if (!key) return '';
  if (ECHO_LABELS_VI[key]) return ECHO_LABELS_VI[key];
  return String(key)
    .replace(/^m(\d{2})_/, 'Mốc $1 · ')
    .replace(/chinh_phap/g, 'Chính Pháp')
    .replace(/thuc_nghe/g, 'Thực Nghề')
    .replace(/quyen_bien/g, 'Quyền Biến')
    .replace(/[_:-]+/g, ' ')
    .trim();
}

function formatDistanceVi(dist) {
  if (!Number.isFinite(dist) || dist <= 6) return 'Tại chỗ';
  if (dist < 1000) return `${Math.max(1, Math.round(dist))} m`;
  return `${(dist / 1000).toFixed(1)} km`;
}

function normalizeQuestPuzzleSpec(quest, divOn) {
  const raw = quest?.puzzle;
  if (!raw || typeof raw !== 'object') return null;
  const kind = raw.type || raw.kind || (raw.spec?.poolIds || raw.poolIds ? 'evidence' : 'constraint');
  const spec = raw.spec || raw;
  const flagKey = raw.flagKey || `${quest.id}_puzzle_done`;
  const title = sanitizeDisplayVi(raw.title || 'Đối chiếu hiện trường', divOn);
  const prompt = sanitizeDisplayVi(raw.prompt || raw.help || 'Chọn phương án hợp lý để nghiệm chứng.', divOn);

  if (kind === 'evidence') {
    const pool = Array.isArray(spec.poolIds) ? spec.poolIds : [];
    const optLabels = spec.optionLabels || {};
    const options = pool.map((id) => ({
      id,
      label: sanitizeDisplayVi(optLabels[id] || id, divOn),
    }));
    return {
      kind: 'evidence',
      flagKey,
      title,
      prompt,
      options,
    };
  }

  const rawSlots = spec.slots && typeof spec.slots === 'object' ? spec.slots : {};
  const optLabels = spec.optionLabels || {};
  const slotLabels = spec.slotLabels || {};
  const slots = Object.entries(rawSlots).map(([slotId, ids]) => ({
    id: slotId,
    label: sanitizeDisplayVi(slotLabels[slotId] || SLOT_LABELS_VI[slotId] || slotId, divOn),
    options: (Array.isArray(ids) ? ids : []).map((optId) => ({
      id: optId,
      label: sanitizeDisplayVi(optLabels[optId] || optId, divOn),
    })),
  }));

  return {
    kind: 'constraint',
    flagKey,
    title,
    prompt,
    slots,
  };
}

// ============================================================================
//  KHỞI TẠO GIAO DIỆN CHÍNH createSagaUI
// ============================================================================

export function createSagaUI({
  root,
  stageEl = null,
  labelsLayer = null,
  api = null,
  getEvalCtx = null,
  getResolvedWp = null,
  onNavigate = null,
  onClaimOrAdvance = null,
} = {}) {
  const doc = root?.ownerDocument || stageEl?.ownerDocument || globalThis.document;
  if (!doc || typeof doc.createElement !== 'function') {
    throw new TypeError('createSagaUI: cần môi trường giao diện hợp lệ.');
  }

  const hostRoot = root || doc.getElementById?.('hq-game') || doc.body;
  const hostStage = stageEl || hostRoot?.querySelector?.('.hq-stage') || hostRoot;

  let paused = false;
  let disposed = false;
  let activeTab = 'saga';
  let selectedQuestId = null;
  let userCollapsed = false;
  let userExpandedOverCareer = false;
  let lastSrTupleKey = '';
  let lastResolvedWp = null;
  let lastPanelOpener = null;

  const openActMap = new Map();
  const puzzleDrafts = new Map();
  const t1PickedClues = new Set();
  let t1Diag = null;
  const fateDraft = { gua: '', wxHour: '', diag: null };
  const timers = new Set();

  // --- 0. (TẠM 25/11 — việc «HUD chồng chéo») giữ thẻ hướng dẫn tân thủ .hq-tut ĐÚNG DƯỚI thanh HUD ---------------
  // main.js gắn .hq-tut vào #hq-game và game.css ghim cứng ở 118px. Ở màn hẹp thanh HUD xếp thành nhiều hàng (cao tới
  // 233px, đổi theo từng độ rộng và theo ngôn ngữ) nên thẻ chui xuống dưới HUD. Ghim theo ngưỡng màn hình không tin được
  // (414px: HUD 201px nằm giữa hai mẫu đo) ⇒ ở đây ĐO chiều cao thật của HUD rồi đặt `top` cho thẻ; màn rộng (HUD + 8px
  // ≤ 118px) thì bỏ `top` để CSS cũ giữ nguyên dáng. Khi nào main.js gắn thẻ vào .hq-stage (WORK_RULES §3) thì bỏ khối này.
  const NARROW_PX = 539; // ngưỡng của hud-narrow.css
  const hudEl = hostRoot?.querySelector?.('.hq-hud') || null;
  const placeTut = () => {
    try {
      const tut = hostRoot?.querySelector?.('.hq-tut');
      const h = hudEl?.getBoundingClientRect?.().height;
      if (!tut || !(h > 0)) return;
      let top = Math.round(h) + 8; // chiều cao HUD đã gồm cả dải an toàn (nếu có) ⇒ không cộng env() lần hai
      // màn hẹp, thẻ đã THU GỌN: hud-narrow.css vẽ thành dải banner toàn bề rộng ⇒ phải nằm DƯỚI la bàn
      // (cao 112px, cách đỉnh vùng chơi 8px), nếu không đè lên la bàn
      if (tut.classList.contains('mini') && (globalThis.innerWidth || 0) <= NARROW_PX) top = Math.round(h) + 8 + 112 + 8;
      if (top > 118) tut.style.setProperty('top', `${top}px`);
      else tut.style.removeProperty('top');
    } catch (e) { /* môi trường không có layout (test thuần) — để CSS tự lo */ }
  };
  let hudObs = null;
  if (hudEl && typeof globalThis.ResizeObserver === 'function') {
    try { // theo dõi cả HUD (đổi kích thước) lẫn thẻ hướng dẫn (đổi mở rộng / thu gọn ⇒ đổi kích thước)
      hudObs = new globalThis.ResizeObserver(() => placeTut()); hudObs.observe(hudEl);
      const tut0 = hostRoot?.querySelector?.('.hq-tut'); if (tut0) hudObs.observe(tut0);
    } catch (e) { hudObs = null; }
  }
  if (typeof globalThis.addEventListener === 'function') globalThis.addEventListener('resize', placeTut); // vượt ngưỡng 539px mà HUD không đổi cao
  placeTut();

  // --- 1. Thẻ theo dõi .hq-qtrack gắn trong .hq-stage (aria-live="off") ------
  const qtrackEl = mk(doc, 'aside', 'hq-qtrack');
  qtrackEl.setAttribute('aria-label', 'Theo dõi nhiệm vụ hành trình');
  qtrackEl.setAttribute('aria-live', 'off');
  setHidden(qtrackEl, true);

  const qtrackHead = mk(doc, 'div', 'hq-qtrack-head');
  const qtrackToggle = mkBtn(doc, 'hq-qtrack-toggle', null);
  qtrackToggle.setAttribute('aria-expanded', 'true');
  qtrackToggle.setAttribute('aria-controls', 'hq-qtrack-body');
  qtrackToggle.setAttribute('aria-label', 'Thu gọn hoặc mở rộng thẻ theo dõi nhiệm vụ');

  const qtrackChev = mk(doc, 'span', 'hq-qtrack-chev', '↑');
  qtrackChev.setAttribute('aria-hidden', 'true');

  const qtrackMain = mk(doc, 'span', 'hq-qtrack-main');
  qtrackMain.setAttribute('aria-live', 'off');
  const qtrackTitle = mk(doc, 'strong', 'hq-qtrack-title', 'Hành trình');
  const qtrackMeta = mk(doc, 'span', 'hq-qtrack-meta', '');
  qtrackMeta.setAttribute('aria-live', 'off');
  qtrackMain.append(qtrackTitle, qtrackMeta);

  const qtrackCaret = mk(doc, 'span', 'hq-qtrack-caret', '▾');
  qtrackCaret.setAttribute('aria-hidden', 'true');
  qtrackToggle.append(qtrackChev, qtrackMain, qtrackCaret);
  qtrackHead.append(qtrackToggle);

  const qtrackBody = setId(mk(doc, 'div', 'hq-qtrack-body'), 'hq-qtrack-body');
  qtrackBody.setAttribute('aria-live', 'off');
  const qtrackStep = mk(doc, 'p', 'hq-qtrack-step', '');
  const qtrackReady = mk(doc, 'div', 'hq-qtrack-ready', '✓ Đủ điều kiện hoàn tất');
  setHidden(qtrackReady, true);

  const qtrackActions = mk(doc, 'div', 'hq-qtrack-actions');
  const qtrackNavBtn = mkBtn(doc, 'hq-qtrack-btn gold', '🧭 Dẫn đường', () => {
    navigateTracked();
  });
  qtrackNavBtn.setAttribute('aria-label', 'Dẫn đường tới mốc đang theo dõi (phím V)');
  setData(qtrackNavBtn, 'sagaAct', 'navigate');
  qtrackNavBtn.setAttribute('aria-keyshortcuts', 'v');

  const qtrackJournalBtn = mkBtn(doc, 'hq-qtrack-btn', '📜', () => {
    const sg = safeSaga();
    const kind = sg?.tracked?.kind || 'main';
    const tab = kind === 'career'
      ? 'career'
      : (kind === 'followup' || kind === 'fate')
        ? 'threads'
        : kind === 'goal'
          ? 'daily'
          : 'saga';
    openJournal(tab);
  });
  setData(qtrackJournalBtn, 'sagaAct', 'journal');
  qtrackJournalBtn.setAttribute('aria-label', 'Mở sổ tay hành trình bốn ngăn (phím J)');
  qtrackJournalBtn.setAttribute('aria-keyshortcuts', 'j');

  qtrackActions.append(qtrackNavBtn, qtrackJournalBtn);
  qtrackBody.append(qtrackStep, qtrackReady, qtrackActions);
  qtrackEl.append(qtrackHead, qtrackBody);
  hostStage?.appendChild?.(qtrackEl);

  function syncTrackerCollapseDom() {
    const careerHud = hostRoot?.querySelector?.('.hq-career-hud');
    const careerHudVisible = Boolean(careerHud && !isHiddenChain(careerHud, hostRoot));
    qtrackEl.classList.toggle('is-career-coexist', careerHudVisible);
    qtrackEl.classList.toggle('is-user-expanded', careerHudVisible && userExpandedOverCareer);
    const effCollapsed = userCollapsed || (careerHudVisible && !userExpandedOverCareer);
    qtrackEl.classList.toggle('is-collapsed', effCollapsed);
    qtrackToggle.setAttribute('aria-expanded', String(!effCollapsed));
    qtrackCaret.textContent = effCollapsed ? '▸' : '▾';
    setHidden(qtrackBody, effCollapsed);
  }

  qtrackToggle.onclick = () => {
    const careerHud = hostRoot?.querySelector?.('.hq-career-hud');
    const careerHudVisible = Boolean(careerHud && !isHiddenChain(careerHud, hostRoot));
    if (careerHudVisible) {
      userExpandedOverCareer = !userExpandedOverCareer;
      userCollapsed = !userExpandedOverCareer;
    } else {
      userCollapsed = !userCollapsed;
    }
    syncTrackerCollapseDom();
  };

  // --- 2. Vùng đọc màn hình duy nhất #hq-saga-sr (chỉ đọc khi qua mốc) ------
  let srEl = doc.getElementById?.('hq-saga-sr') || hostRoot?.querySelector?.('#hq-saga-sr') || null;
  if (!srEl) {
    srEl = setId(mk(doc, 'div', 'hq-sr-only', ''), 'hq-saga-sr');
    srEl.setAttribute('role', 'status');
    srEl.setAttribute('aria-live', 'polite');
    srEl.setAttribute('aria-atomic', 'true');
    hostRoot?.appendChild?.(srEl);
  }

  // --- 3. Kim chỉ hướng bám rìa màn hình .hq-wp-edge ------------------------
  const wpEdgeEl = mk(doc, 'div', 'hq-wp-edge');
  wpEdgeEl.setAttribute('aria-hidden', 'true');
  wpEdgeEl.setAttribute('aria-live', 'off');
  setHidden(wpEdgeEl, true);
  const wpEdgeArrow = mk(doc, 'span', 'hq-wp-edge-arrow', '➤');
  const wpEdgeText = mk(doc, 'span', 'hq-wp-edge-text', '');
  wpEdgeEl.append(wpEdgeArrow, wpEdgeText);
  const initialEdgeParent = (typeof labelsLayer === 'function' ? labelsLayer() : null) || hostStage;
  initialEdgeParent?.appendChild?.(wpEdgeEl);

  function currentCtx() {
    if (typeof getEvalCtx === 'function') {
      const ext = getEvalCtx();
      if (ext && typeof ext.deltasFor === 'function') return ext;
      if (ext) {
        return buildEvalContext({
          state: ext.state || api?.state || {},
          careerSummary: ext.careerSummary ?? ext.career?.summary ?? null,
          playerWorld: ext.playerWorld || { x: 3, y: 0, z: 43 },
          curRoomKey: ext.curRoomKey || null,
          activeStation2D: ext.activeStation2D || null,
          inHeaven: Boolean(ext.inHeaven),
          flying: Boolean(ext.flying),
          canFly: Boolean(ext.canFly),
          waterWalking: Boolean(ext.waterWalking),
          aboardBoat: ext.aboardBoat || null,
          is3D: ext.is3D !== undefined ? Boolean(ext.is3D) : true,
          divinationEnabled: ext.divinationEnabled !== undefined ? Boolean(ext.divinationEnabled && FEATURES.divination) : Boolean(FEATURES.divination),
          online: ext.online !== undefined ? Boolean(ext.online) : true,
          now: ext.now || new Date(),
          fatePid: ext.fatePid || 'local',
        });
      }
    }
    return buildEvalContext({
      state: api?.state || {},
      divinationEnabled: Boolean(FEATURES.divination),
    });
  }

  function safeSaga(ctx = null) {
    const c = ctx || currentCtx();
    const st = c?.state || api?.state;
    const today = c?.today || S.todayStr(c?.now instanceof Date ? c.now : new Date());
    if (st && typeof st === 'object') return sagaState(st, today);
    return c?.saga || sagaState({}, today);
  }

  function buildGrants(ctx) {
    if (api?.sagaGrants && typeof api.sagaGrants === 'object') return api.sagaGrants;
    const st = ctx?.state || api?.state || {};
    const now = ctx?.now instanceof Date ? ctx.now : new Date();
    const today = S.todayStr(now);
    return {
      grantPhucOnce(claimKey, pk) {
        if (typeof S.grantSagaOnce === 'function') return S.grantSagaOnce(st, claimKey, pk, now);
        const sg = sagaState(st, today);
        if (!claimKey || sg.claimed[claimKey]) return 0;
        const clamped = Math.max(0, Math.min(SAGA_PK_MAX, Math.round(Number(pk) || 0)));
        sg.claimed[claimKey] = 1;
        st.phucKhi = (Number(st.phucKhi) || 0) + clamped;
        st.xp = (Number(st.xp) || 0) + clamped;
        return clamped;
      },
      grantPhucDaily(dailyKey, pk) {
        if (typeof S.grantSagaDaily === 'function') return S.grantSagaDaily(st, dailyKey, pk, now);
        const sg = sagaState(st, today);
        const room = Math.max(0, SAGA_DAILY_PK_CAP - (sg.daily.pkGain || 0));
        const clamped = Math.max(0, Math.min(room, Math.round(Number(pk) || 0)));
        if (clamped <= 0) return 0;
        st.phucKhi = (Number(st.phucKhi) || 0) + clamped;
        st.xp = (Number(st.xp) || 0) + clamped;
        return clamped;
      },
      earnDong(dong) {
        const amt = Math.max(0, Number(dong) || 0);
        if (amt <= 0) return 0;
        const L = LIFE.lifeState(st);
        const xu = LIFE.earn(L, amt);
        return Math.round((xu / 100) * 100) / 100;
      },
      spendDong(dong) {
        const amt = Math.max(0, Number(dong) || 0);
        if (amt <= 0) return true;
        const L = LIFE.lifeState(st);
        return LIFE.pay(L, amt);
      },
      adjustAmDuc(delta) {
        const d = Number(delta) || 0;
        if (!d) return;
        const L = LIFE.lifeState(st);
        adState(L).score = Math.round(((adState(L).score || 0) + d) * 100) / 100;
      },
    };
  }

  function syncDockTasksButton(ctx) {
    const btn = hostRoot?.querySelector?.('#hq-tasks-btn') || doc.getElementById?.('hq-tasks-btn');
    if (!btn) return;
    const st = ctx?.state || api?.state;
    if (!st || !st.daily) return;
    const now = ctx?.now instanceof Date ? ctx.now : new Date();
    const done = S.tasks(st, now).filter((t) => t.done).length;
    const icon = mk(doc, 'b', '', '📋');
    icon.setAttribute('aria-hidden', 'true');
    const caption = mk(doc, 'span', '', `Việc · ${done}/3`);
    btn.replaceChildren(icon, caption);
    btn.setAttribute('aria-label', `Sổ tay hành trình, việc hôm nay ${done} trên 3`);
  }

  function focusFirstCrisisButton(panelEl) {
    const btns = panelEl?.querySelectorAll?.('.hq-crisis-btns button') || [];
    for (let i = 0; i < btns.length; i++) {
      if (!btns[i].disabled && !isHiddenChain(btns[i], panelEl)) {
        btns[i].focus?.({ preventScroll: true });
        return true;
      }
    }
    return false;
  }

  function getFocusableInCard(card) {
    if (!card || typeof card.querySelectorAll !== 'function') return [];
    const all = card.querySelectorAll('button, summary, a, input, select, textarea, [tabindex]');
    const out = [];
    for (let i = 0; i < all.length; i++) {
      const node = all[i];
      if (node.disabled || node.hasAttribute?.('disabled')) continue;
      const tag = String(node.tagName || '').toUpperCase();
      if (tag === 'A' && !node.getAttribute?.('href')) continue;
      if (tag === 'INPUT' && node.getAttribute?.('type') === 'hidden') continue;
      const ti = node.getAttribute?.('tabindex');
      if (ti === '-1' && !['BUTTON', 'SUMMARY', 'INPUT', 'SELECT', 'TEXTAREA'].includes(tag)) continue;
      if (ti === '-1' && node.getAttribute?.('role') === 'tab') continue;
      if (isHiddenChain(node, card)) continue;
      out.push(node);
    }
    return out;
  }

  function openInPanel(titleText, bodyNode) {
    const panelEl = doc.getElementById?.('hq-panel') || hostRoot?.parentNode?.querySelector?.('#hq-panel');
    const prevActive = doc.activeElement;
    if (prevActive && (!panelEl || !panelEl.contains?.(prevActive))) {
      lastPanelOpener = prevActive;
    }
    if (api?.panel?.open) {
      api.panel.open({ title: titleText, body: bodyNode });
      api.onClose?.(bodyNode, () => {
        const opener = lastPanelOpener;
        lastPanelOpener = null;
        if (opener && typeof opener.focus === 'function' && (doc.contains ? doc.contains(opener) : true)) {
          const tid = setTimeout(() => {
            timers.delete(tid);
            if (!disposed) opener.focus({ preventScroll: true });
          }, 0);
          timers.add(tid);
        }
      });
    }
  }

  const onDocKeyDownCapture = (e) => {
    if (disposed || paused) return;
    const panelEl = doc.getElementById?.('hq-panel') || hostRoot?.parentNode?.querySelector?.('#hq-panel');
    const panelOpen = Boolean(panelEl && !isHiddenChain(panelEl));

    if (panelOpen && hasActiveCrisisLock(panelEl)) {
      if (e.key === 'Escape' || e.code === 'Escape') {
        e.preventDefault?.();
        e.stopPropagation?.();
        e.stopImmediatePropagation?.();
        focusFirstCrisisButton(panelEl);
        return;
      }
    }

    if (panelOpen && e.key === 'Tab') {
      const card = panelEl.querySelector?.('.hq-panel-card') || panelEl;
      if (card.querySelector?.('.hq-saga-journal, .hq-saga-encounter')) {
        const focusables = getFocusableInCard(card);
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          const cur = doc.activeElement;
          if (e.shiftKey && (cur === first || !card.contains?.(cur))) {
            e.preventDefault?.();
            last.focus?.({ preventScroll: true });
          } else if (!e.shiftKey && cur === last) {
            e.preventDefault?.();
            first.focus?.({ preventScroll: true });
          }
        }
      }
    }
  };

  const onDocKeyDownHotkeys = (e) => {
    if (disposed || paused || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (isEditableTarget(e.target) || isEditableTarget(doc.activeElement)) return;
    const gateEl = doc.getElementById?.('hq-gate');
    if (gateEl && !isHiddenChain(gateEl)) return;
    if (doc.querySelector?.('.hq-mapfull')) return;
    const panelEl = doc.getElementById?.('hq-panel') || hostRoot?.parentNode?.querySelector?.('#hq-panel');
    const panelOpen = Boolean(panelEl && !isHiddenChain(panelEl));
    const careerOverlay = hostRoot?.querySelector?.('.hq-career-overlay');
    const careerOpen = Boolean(careerOverlay && !isHiddenChain(careerOverlay, hostRoot));

    if (e.code === 'KeyJ') {
      if (careerOpen || hasActiveCrisisLock(panelEl)) return;
      e.preventDefault?.();
      if (panelOpen && panelEl.querySelector?.('.hq-saga-journal')) {
        api?.panel?.close?.();
      } else {
        openJournal(activeTab);
      }
      return;
    }

    if (e.code === 'KeyV') {
      if (panelOpen || careerOpen) return;
      e.preventDefault?.();
      navigateTracked();
    }
  };

  const onPanelGuardCapture = (e) => {
    const panelEl = doc.getElementById?.('hq-panel') || hostRoot?.parentNode?.querySelector?.('#hq-panel');
    if (!panelEl || !hasActiveCrisisLock(panelEl)) return;
    const closeBtn = doc.getElementById?.('hq-panel-close') || panelEl.querySelector?.('#hq-panel-close');
    const hitClose = closeBtn && (e.target === closeBtn || closeBtn.contains?.(e.target));
    const hitBackdrop = e.target === panelEl;
    if (hitClose || hitBackdrop) {
      e.preventDefault?.();
      e.stopPropagation?.();
      e.stopImmediatePropagation?.();
      focusFirstCrisisButton(panelEl);
    }
  };

  doc.addEventListener?.('keydown', onDocKeyDownCapture, true);
  doc.addEventListener?.('keydown', onDocKeyDownHotkeys, false);
  doc.addEventListener?.('pointerdown', onPanelGuardCapture, true);
  doc.addEventListener?.('click', onPanelGuardCapture, true);

  function resolvePointToWaypoint(rawPoint, ctx) {
    if (!rawPoint) return null;
    const pw = ctx?.playerWorld || { x: 3, y: 0, z: 43 };
    return resolveWaypoint(rawPoint, {
      playerX: pw.x ?? 3,
      playerY: pw.y ?? 0,
      playerZ: pw.z ?? 43,
      curRoomKey: ctx?.curRoomKey || null,
      inHeaven: Boolean(ctx?.inHeaven),
      canFly: Boolean(ctx?.canFly),
      servingSentence: Boolean(ctx?.servingLaw),
    });
  }

  function navigateToRawTarget(rawTarget, ctx) {
    if (disposed || paused || !rawTarget || hasActiveCrisisLock()) return false;
    const wp = rawTarget.stepKind ? rawTarget : resolvePointToWaypoint(rawTarget, ctx);
    if (!wp) return false;
    if (typeof onNavigate === 'function') {
      return Boolean(onNavigate(wp, rawTarget));
    }
    if (ctx?.is3D === false && rawTarget.station2D && typeof api?.goTo === 'function') {
      api.goTo(rawTarget.station2D);
      return true;
    }
    if (typeof api?.rideTo === 'function' && Number.isFinite(wp.x) && Number.isFinite(wp.z)) {
      return Boolean(api.rideTo(wp.x, wp.z, wp.label || 'Dẫn đường hành trình', { targetY: wp.y ?? null }));
    }
    return false;
  }

  function resolveCurrentTrackerData(ctx, wpOverride = null) {
    const divOn = isDivinationOn(ctx);
    const sg = safeSaga(ctx);
    const model = resolveActiveTrackerModel(ctx);
    const activeQuestId = sg.activeQuestId || null;

    let wp = wpOverride !== null ? wpOverride : (typeof getResolvedWp === 'function' ? getResolvedWp() : null);
    if (!wp && model?.target) {
      wp = resolvePointToWaypoint(model.target, ctx);
    }

    let approachReady = Boolean(model?.readyToTurnIn);
    if (activeQuestId && QUEST_BY_ID[activeQuestId]) {
      const qEval = evaluateQuest(activeQuestId, ctx);
      if (qEval?.activeApproachEval) {
        approachReady = Boolean(qEval.activeApproachEval.met);
      }
    }

    const stepKind = wp?.stepKind || (activeQuestId ? 'direct' : 'complete');
    const title = sanitizeDisplayVi(model?.title || 'Hành trình liên hoàn', divOn);
    const stepLabel = sanitizeDisplayVi(
      wp && wp.stepKind && wp.stepKind !== 'direct' && wp.label
        ? wp.label
        : (model?.stepText || wp?.label || 'Mở sổ tay để xem lộ trình kế tiếp.'),
      divOn,
    );

    return {
      activeQuestId,
      stepKind,
      approachReady,
      title,
      stepLabel,
      wp,
      divOn,
      progress: model?.progress || '',
    };
  }

  function announceIfTransitioned(ctx) {
    if (disposed || !ctx) return;
    const normalizedCtx = typeof ctx.deltasFor === 'function' ? ctx : currentCtx();
    const info = resolveCurrentTrackerData(normalizedCtx, lastResolvedWp);
    const tupleKey = `${info.activeQuestId || 'complete'}|${info.stepKind || 'none'}|${info.approachReady ? '1' : '0'}`;
    if (tupleKey === lastSrTupleKey) return;
    lastSrTupleKey = tupleKey;

    let announcement = '';
    if (!info.activeQuestId) {
      announcement = 'Đã hoàn tất trọn vẹn mười lăm mốc hành trình chính. Mở sổ tay để xem các mạch cơ duyên.';
    } else if (info.approachReady) {
      announcement = `Nhiệm vụ ${info.title} đã đủ điều kiện hoàn tất. ${info.stepLabel}`;
    } else {
      announcement = `Đang theo dõi ${info.title}. ${info.stepLabel}`;
    }
    srEl.textContent = sanitizeDisplayVi(announcement, info.divOn);
  }

  function updateTracker(ctx, wp = null) {
    if (disposed) return;
    lastResolvedWp = wp;
    if (paused || !ctx) {
      setHidden(qtrackEl, true);
      return;
    }

    const normalizedCtx = typeof ctx.deltasFor === 'function' ? ctx : currentCtx();
    syncDockTasksButton(normalizedCtx);

    const tutEl = hostRoot?.querySelector?.('.hq-tut');
    const tutExpanded = Boolean(tutEl && !isHiddenChain(tutEl, hostRoot) && !tutEl.classList?.contains?.('mini'));
    const careerWorking = Boolean(
      hostRoot?.classList?.contains?.('hq-career-working')
      || hostRoot?.closest?.('.hq-career-working'),
    );

    const info = resolveCurrentTrackerData(normalizedCtx, wp);
    announceIfTransitioned(normalizedCtx);

    if (tutExpanded || careerWorking) {
      setHidden(qtrackEl, true);
      return;
    }

    setHidden(qtrackEl, false);
    syncTrackerCollapseDom();

    qtrackTitle.textContent = info.title;
    qtrackStep.textContent = info.stepLabel;
    setHidden(qtrackReady, !info.approachReady);

    const pw = normalizedCtx.playerWorld || { x: 3, y: 0, z: 43 };
    const activeWp = info.wp;
    if (activeWp && Number.isFinite(activeWp.x) && Number.isFinite(activeWp.z)) {
      const bearing = computeBearing(pw.x, pw.z, activeWp.x, activeWp.z, normalizedCtx.playerYaw || 0);
      qtrackChev.textContent = DIR8_ARROWS[bearing.dir8] || '↑';
      if (!api?.reduced && qtrackChev.style) {
        qtrackChev.style.transform = `rotate(${Math.round(bearing.deg)}deg)`;
      }
      const layerTag = activeWp.layer === 'heaven'
        ? ' · Cửu Trọng'
        : activeWp.layer === 'sky'
          ? ' · Thiên Bàn'
          : '';
      const progTag = info.progress ? ` · ${info.progress}` : '';
      qtrackMeta.textContent = `${formatDistanceVi(bearing.dist)}${layerTag}${progTag}`;
      setDisabled(qtrackNavBtn, false);
    } else {
      qtrackChev.textContent = '✦';
      if (qtrackChev.style) qtrackChev.style.transform = '';
      qtrackMeta.textContent = info.activeQuestId ? 'Xem trong sổ tay' : '15/15 viên mãn';
      setDisabled(qtrackNavBtn, !info.activeQuestId);
    }
  }

  function updateScreenWaypoint(wp, projectFn, vw, vh) {
    if (disposed || paused || !wp || typeof projectFn !== 'function' || !(vw > 0) || !(vh > 0)) {
      setHidden(wpEdgeEl, true);
      return;
    }
    const targetLayer = typeof labelsLayer === 'function' ? labelsLayer() : null;
    if (targetLayer && wpEdgeEl.parentNode !== targetLayer) {
      targetLayer.appendChild?.(wpEdgeEl);
    }
    const ctx = currentCtx();
    const pw = ctx.playerWorld || { x: 0, y: 0, z: 0 };
    const dist = Math.hypot((wp.x || 0) - (pw.x || 0), (wp.z || 0) - (pw.z || 0));
    if (dist <= 5) {
      setHidden(wpEdgeEl, true);
      return;
    }
    const proj = projectFn(wp.x, wp.y ?? 0, wp.z);
    if (!proj) {
      setHidden(wpEdgeEl, true);
      return;
    }
    const ndcX = Number(proj.x ?? proj.ndcX ?? 0);
    const ndcY = Number(proj.y ?? proj.ndcY ?? 0);
    const behind = Boolean(proj.behind ?? (Number(proj.z) > 1));
    const edge = clampScreenEdge(ndcX, ndcY, behind, vw, vh, {
      hasMinimap: true,
      hasTracker: !qtrackEl.hidden,
    });
    if (!edge.clamped) {
      setHidden(wpEdgeEl, true);
      return;
    }
    setHidden(wpEdgeEl, false);
    wpEdgeText.textContent = formatDistanceVi(dist);
    if (wpEdgeEl.style) {
      wpEdgeEl.style.transform = `translate3d(${Math.round(edge.sx)}px, ${Math.round(edge.sy)}px, 0) translate(-50%, -50%)`;
    }
    if (!api?.reduced && wpEdgeArrow.style) {
      wpEdgeArrow.style.transform = `rotate(${Math.round(edge.deg)}deg)`;
    }
  }

  function navigateTracked() {
    if (disposed || paused || hasActiveCrisisLock()) return false;
    const ctx = currentCtx();
    let wp = lastResolvedWp || (typeof getResolvedWp === 'function' ? getResolvedWp() : null);
    if (!wp) {
      const model = resolveActiveTrackerModel(ctx);
      if (model?.target) wp = resolvePointToWaypoint(model.target, ctx);
    }
    if (!wp) return false;
    return navigateToRawTarget(wp, ctx);
  }

  // --- Các khối tương tác dùng chung cho Ngăn 1 & Hộp thoại hiện trường -----

  function ensureDraft(questId) {
    if (!puzzleDrafts.has(questId)) {
      puzzleDrafts.set(questId, { picked: new Set(), slots: {}, diag: null });
    }
    return puzzleDrafts.get(questId);
  }

  function buildPuzzleWidget(quest, ctx, divOn, onUpdated) {
    const pSpec = normalizeQuestPuzzleSpec(quest, divOn);
    if (!pSpec) return null;
    const qId = quest.id;
    const st = ctx.state || api?.state || {};
    const sg = safeSaga(ctx);
    const solvedFlag = Boolean(sg.flags?.[pSpec.flagKey] || sg.done?.[qId]);
    const draft = ensureDraft(qId);

    const box = mk(doc, 'section', 'hq-saga-puzzle');
    setData(box, 'sagaPuzzle', qId);
    setData(box, 'sagaPuzzleKind', pSpec.kind);

    const headRow = mk(doc, 'div', 'hq-saga-banner-top');
    headRow.append(
      mk(doc, 'h4', 'hq-saga-h', pSpec.title),
      mkChip(
        doc,
        solvedFlag ? 'ok' : 'jade',
        solvedFlag ? '✓ Đã nghiệm chứng' : (pSpec.kind === 'evidence' ? 'Chọn chứng cứ' : 'Phối đa ô'),
      ),
    );
    box.append(headRow, mk(doc, 'p', 'hq-saga-muted', pSpec.prompt));

    if (pSpec.kind === 'evidence') {
      const choicesWrap = mk(doc, 'div', 'hq-saga-choices');
      choicesWrap.setAttribute('role', 'group');
      choicesWrap.setAttribute('aria-label', pSpec.title);

      for (let i = 0; i < pSpec.options.length; i++) {
        const opt = pSpec.options[i];
        const isPicked = draft.picked.has(opt.id);
        const btn = mkBtn(doc, 'hq-saga-choice', null, () => {
          if (draft.picked.has(opt.id)) draft.picked.delete(opt.id);
          else draft.picked.add(opt.id);
          onUpdated();
        });
        btn.dataset.sagaClue = opt.id;
        btn.setAttribute('aria-pressed', String(isPicked));
        btn.append(mk(doc, 'b', '', `${isPicked ? '☑ ' : '☐ '}${opt.label}`));
        choicesWrap.append(btn);
      }
      box.append(choicesWrap);

      const submitBtn = mkBtn(doc, 'hq-saga-btn gold', '🔍 Đối chiếu chứng cứ', () => {
        const pickedIds = Array.from(draft.picked);
        const res = submitQuestPuzzle(st, qId, { pickedIds }, ctx);
        draft.diag = {
          ok: Boolean(res?.ok),
          text: sanitizeDisplayVi(res?.reasonVi || (res?.ok ? 'Chứng cứ hợp lệ.' : 'Chưa đủ căn cứ hợp lệ.'), divOn),
        };
        if (res?.ok) {
          api?.save?.();
          onClaimOrAdvance?.();
        }
        onUpdated();
      });
      setData(submitBtn, 'sagaAct', `submit-puzzle:${qId}`);
      box.append(submitBtn);
    } else {
      for (let sIdx = 0; sIdx < pSpec.slots.length; sIdx++) {
        const slot = pSpec.slots[sIdx];
        const field = mk(doc, 'fieldset', 'hq-saga-slot');
        setData(field, 'sagaSlot', slot.id);
        field.append(mk(doc, 'legend', '', slot.label));
        const choicesWrap = mk(doc, 'div', 'hq-saga-choices');

        for (let oIdx = 0; oIdx < slot.options.length; oIdx++) {
          const opt = slot.options[oIdx];
          const isPicked = draft.slots[slot.id] === opt.id;
          const btn = mkBtn(doc, 'hq-saga-choice', null, () => {
            draft.slots[slot.id] = isPicked ? '' : opt.id;
            onUpdated();
          });
          setData(btn, 'sagaOption', `${slot.id}:${opt.id}`);
          btn.setAttribute('aria-pressed', String(isPicked));
          btn.append(mk(doc, 'b', '', `${isPicked ? '● ' : '○ '}${opt.label}`));
          choicesWrap.append(btn);
        }
        field.append(choicesWrap);
        box.append(field);
      }

      const submitBtn = mkBtn(doc, 'hq-saga-btn gold', '⚖ Nghiệm chứng phương án', () => {
        const choiceMap = { ...draft.slots };
        const res = submitQuestPuzzle(st, qId, { choiceMap }, ctx);
        draft.diag = {
          ok: Boolean(res?.ok),
          text: sanitizeDisplayVi(res?.reasonVi || (res?.ok ? 'Phương án đạt chuẩn!' : 'Phương án chưa đạt điều kiện.'), divOn),
        };
        if (res?.ok) {
          api?.save?.();
          onClaimOrAdvance?.();
        }
        onUpdated();
      });
      setData(submitBtn, 'sagaAct', `submit-puzzle:${qId}`);
      box.append(submitBtn);
    }

    if (draft.diag) {
      const diagEl = mk(doc, 'div', `hq-saga-diag ${draft.diag.ok ? 'ok' : 'bad'}`, draft.diag.text);
      diagEl.setAttribute('role', 'status');
      diagEl.setAttribute('aria-live', 'polite');
      box.append(diagEl);
    }

    return box;
  }

  function buildMottoInscriptionWidget(ctx, divOn, onUpdated) {
    const st = ctx.state || api?.state || {};
    const sg = safeSaga(ctx);
    const box = mk(doc, 'section', 'hq-saga-motto-box');
    box.dataset.sagaMotto = 'm15';

    const previewText = sg.threads?.inscription
      ? sanitizeDisplayVi(sg.threads.inscription, divOn)
      : sanitizeDisplayVi(
          `Tâm Ấn ${ctx.tienPhu?.name || 'Quân Thiên Phủ'} (hành ${ctx.yongElementVi || 'Thổ'}): đúc kết mười bốn chặng lựa chọn trên Vọng Đài, rồi xuống núi thưởng trà ấm giữa đời thường.`,
          divOn,
        );

    const headRow = mk(doc, 'div', 'hq-saga-banner-top');
    headRow.append(
      mk(doc, 'h4', 'hq-saga-h', '🖋 Minh Văn Tâm Ấn · Cửu Trọng Quy Tâm'),
      mkChip(doc, sg.threads?.motto ? 'ok' : 'gold', sg.threads?.motto ? '✓ Đã khắc tâm ấn' : `Tối đa ${SAGA_MOTTO_MAX} ký tự`),
    );
    box.append(
      headRow,
      mk(doc, 'p', 'hq-saga-muted', 'Trên Vọng Đài Tiên Phủ, Thiền Sư Vân Cốc tổng hợp các chặng đường bạn đã đi thành văn bia tâm ấn; khi hạ sơn về Am Vân Cốc, Thiền Sư Trúc Lâm mời chén trà nóng: «Núi ở trong lòng. Xuống núi mà ngồi.»'),
      mk(doc, 'blockquote', 'hq-saga-inscription', previewText),
    );

    const fieldLabel = mk(doc, 'label', 'hq-saga-p', 'Lời tâm niệm của riêng bạn (lưu trên máy, có thể cập nhật):');
    const mottoInput = mk(doc, 'input', 'hq-input hq-saga-motto-input');
    mottoInput.type = 'text';
    mottoInput.setAttribute?.('type', 'text');
    mottoInput.maxLength = SAGA_MOTTO_MAX;
    mottoInput.setAttribute?.('maxlength', String(SAGA_MOTTO_MAX));
    mottoInput.placeholder = 'Ví dụ: Tay giữ chữ tín, lòng sáng như trăng';
    mottoInput.setAttribute?.('placeholder', mottoInput.placeholder);
    mottoInput.value = sg.threads?.motto || '';

    const countSpan = mk(doc, 'span', 'hq-saga-muted', `${Array.from(mottoInput.value || '').length}/${SAGA_MOTTO_MAX} ký tự`);
    mottoInput.addEventListener?.('input', () => {
      countSpan.textContent = `${Array.from(mottoInput.value || '').length}/${SAGA_MOTTO_MAX} ký tự`;
    });

    const crisisLog = mk(doc, 'div', 'hq-saga-crisis-log');
    const statusBox = mk(doc, 'div', 'hq-saga-diag ok');
    setHidden(statusBox, true);

    const saveMottoBtn = mkBtn(doc, 'hq-saga-btn gold', '🖋 Khắc Minh Văn Tâm Ấn', null);
    setData(saveMottoBtn, 'sagaAct', 'submit-motto');

    saveMottoBtn.onclick = () => {
      const rawVal = String(mottoInput.value ?? '');
      // Cổng an toàn khủng hoảng đồng bộ qua guardCrisis trước mọi xử lý lưu trữ
      const blocked = guardCrisis(rawVal, {
        log: crisisLog,
        lock: [mottoInput, saveMottoBtn],
        personaId: 'van_coc',
        onDone: () => {
          mottoInput.focus?.({ preventScroll: true });
        },
      });
      if (blocked) {
        setHidden(statusBox, true);
        const panelEl = doc.getElementById?.('hq-panel') || box;
        focusFirstCrisisButton(panelEl);
        return;
      }

      const gentleStrip = crisisStrip(rawVal);
      const cleaned = cleanMotto(rawVal, SAGA_MOTTO_MAX);
      if (!cleaned) {
        statusBox.className = 'hq-saga-diag bad';
        statusBox.textContent = 'Hãy viết ít nhất đôi lời chân thành trước khi khắc ấn.';
        setHidden(statusBox, false);
        return;
      }

      const res = submitMotto(st, rawVal, ctx);
      if (!res?.ok) {
        statusBox.className = 'hq-saga-diag bad';
        statusBox.textContent = sanitizeDisplayVi(res?.reasonVi || 'Chưa thể khắc tâm niệm lúc này.', divOn);
        setHidden(statusBox, false);
        return;
      }

      api?.save?.();
      onClaimOrAdvance?.();
      onUpdated();
      if (gentleStrip) crisisLog.append(gentleStrip);
    };

    fieldLabel.append(mottoInput);
    box.append(fieldLabel, countSpan, saveMottoBtn, crisisLog, statusBox);
    return box;
  }

  function buildQuestDetailCard(quest, ctx, divOn, onUpdated) {
    const qId = quest.id;
    const st = ctx.state || api?.state || {};
    const sg = safeSaga(ctx);
    const today = ctx.today || S.todayStr(ctx.now);
    const pName = pointLabel(divOn);
    const qEval = evaluateQuest(qId, ctx);
    const isDone = Boolean(qEval?.done);
    const isActive = qEval?.status === 'active';
    const effRules = qEval?.rules || {};

    const wrap = mk(doc, 'div', 'hq-saga-qdetail');
    const qText = questText(quest, divOn);
    if (qText.summary) wrap.append(mk(doc, 'p', 'hq-saga-p', sanitizeDisplayVi(qText.summary, divOn)));
    if (qText.lead) wrap.append(mk(doc, 'p', 'hq-saga-muted', `Mốc dẫn: ${sanitizeDisplayVi(qText.lead, divOn)}`));

    // Hộp đột biến liên hồi & ký ức nhân vật định kỳ
    const echoLines = [];
    if (qId === 'm08' && effRules.fallacyShieldReduced) {
      echoLines.push('Nhờ lý lẽ bạn đã phân định ở Cổng Nam (M02), Công Thâu Nghiệt mất sẵn một lớp ngụy biện ngay khi mở màn.');
    }
    if (qId === 'm08' && effRules.hasForgedSealShortcut) {
      echoLines.push('Ấn Sáp Mật Định Mệnh Hội từ M02 giúp mở lối tắt bằng chứng sổ sách giả tại Tây Thành.');
    }
    if (qId === 'm08' && effRules.reducedRepairCost) {
      echoLines.push('Uy tín tay nghề từ M02 giúp giảm bớt yêu cầu công sức khi chỉnh sửa thực địa biệt thự.');
    }
    if (qId === 'm11' && effRules.apprenticeState && effRules.apprenticeState !== 'neutral') {
      echoLines.push('Học trò cũ họ Công Thâu nhớ cách bạn xử lý ở Tây Thành (M08) và chủ động ra sân Càn Cung đối chứng.');
    }
    if (qId === 'm12' && effRules.meditateTargetSecs < 60) {
      echoLines.push(`Công đức cứu trợ thợ mỏ (M11) giúp tâm cảnh nhẹ nhàng: thời gian tĩnh tọa giảm còn ${effRules.meditateTargetSecs} giây.`);
    }
    if (qId === 'm12' && effRules.preClearedHeartSeal) {
      echoLines.push('Nhờ phân xử công tâm ở Càn Cung (M11), bước mở ấn tâm cảnh của hướng Quyền Biến đã được trợ lực sẵn.');
    }

    const giverId = quest.giverNpcId || quest.npcId;
    if (giverId) {
      const giverSpec = GIVER_BY_ID.get(giverId);
      const speakerName = giverSpec ? (divOn ? giverSpec.name : (giverSpec.safeName || giverSpec.name)) : '';
      const mem = npcMemoryLine(giverId, sg, ctx.career?.summary, divOn);
      if (mem) {
        echoLines.push(speakerName ? `${speakerName}: «${sanitizeDisplayVi(mem, divOn)}»` : sanitizeDisplayVi(mem, divOn));
      }
    }
    for (let i = 0; i < echoLines.length; i++) {
      wrap.append(mk(doc, 'div', 'hq-saga-echo-box', `❝ ${echoLines[i]}`));
    }

    // Danh sách manh mối hiện trường kèm dẫn đường 1 chạm
    const clues = Array.isArray(qEval?.clues) ? qEval.clues : [];
    if (clues.length > 0) {
      const clueBox = mk(doc, 'div', 'hq-saga-clues');
      for (let i = 0; i < clues.length; i++) {
        const clue = clues[i];
        const row = mk(doc, 'div', `hq-saga-clue-row${clue.inspected ? ' done' : ''}`);
        row.dataset.sagaClueRow = clue.id;
        row.append(
          mk(doc, 'span', '', `${clue.inspected ? '✓' : '🔎'} ${sanitizeDisplayVi(clue.label, divOn)}`),
          mkChip(doc, clue.inspected ? 'ok' : null, clue.inspected ? 'Đã khảo sát' : 'Chưa khảo sát'),
        );
        if (!isDone && !clue.inspected) {
          const goClueBtn = mkBtn(doc, 'hq-saga-btn', '🧭 Dẫn tới', () => {
            api?.panel?.close?.();
            navigateToRawTarget(clue, ctx);
          });
          goClueBtn.dataset.sagaClueGuide = clue.id;
          row.append(goClueBtn);
        }
        clueBox.append(row);
      }
      wrap.append(clueBox);
    }

    // 3 hướng tiếp cận bất đối xứng
    const chosenApp = qEval?.selectedApproach || 'chinh_phap';
    const appList = qEval?.approachList || VALID_APPROACHES.map((id) => qEval?.approaches?.[id]).filter(Boolean);
    const appGroup = mk(doc, 'div', 'hq-saga-approaches');
    appGroup.setAttribute('role', 'group');
    appGroup.setAttribute('aria-label', `Ba hướng tiếp cận của ${sanitizeDisplayVi(qText.title, divOn)}`);

    for (let i = 0; i < appList.length; i++) {
      const app = appList[i];
      const selected = chosenApp === app.id;
      const appBtn = mkBtn(doc, 'hq-saga-approach', null, () => {
        if (isDone) return;
        if (selectSagaApproach(st, qId, app.id, today)) {
          api?.save?.();
          onUpdated();
        }
      });
      setData(appBtn, 'sagaApproach', `${qId}:${app.id}`);
      appBtn.setAttribute('aria-pressed', String(selected));
      setDisabled(appBtn, isDone);

      const appHead = mk(doc, 'div', 'hq-saga-app-head');
      appHead.append(
        mk(doc, 'span', 'hq-saga-app-name', `${app.icon} ${app.name}`),
        mkChip(
          doc,
          isDone && selected ? 'ok' : app.met ? 'ok' : selected ? 'gold' : null,
          isDone && selected ? '✓ Hướng đã chọn' : app.met ? '✓ Đủ điều kiện' : selected ? `Đang chọn (${app.progress})` : `Tiến độ ${app.progress}`,
        ),
      );
      appBtn.append(appHead, mk(doc, 'span', 'hq-saga-p', sanitizeDisplayVi(app.label, divOn)));

      const rewardChips = mk(doc, 'div', 'hq-saga-chips');
      rewardChips.append(mkChip(doc, 'gold', `+${app.reward.pk} ${pName}`));
      if (app.costDong > 0) {
        const net = app.reward.dong - app.costDong;
        rewardChips.append(mkChip(doc, 'warn', `Góp ${app.costDong} đồng · thưởng ${app.reward.dong} đồng (lãi +${net} đồng)`));
      } else {
        rewardChips.append(mkChip(doc, null, `+${app.reward.dong} đồng`));
      }
      if (app.reward.amDuc > 0) {
        rewardChips.append(mkChip(doc, 'ok', `+${app.reward.amDuc} ${divOn ? 'Âm Đức' : 'Điểm Thiện Hành'}`));
      }
      if (app.reward.perk) {
        const pm = SAGA_PERK_META[app.reward.perk] || { name: app.reward.perk, desc: '' };
        const qty = typeof app.reward.perkValue === 'number' && app.reward.perkValue > 1 ? ` (×${app.reward.perkValue})` : '';
        rewardChips.append(mkChip(doc, 'jade', `🎁 Đặc quyền: ${sanitizeDisplayVi(pm.name, divOn)}${qty}`));
      }
      appBtn.append(rewardChips);

      if (app.reward.perk && SAGA_PERK_META[app.reward.perk]?.desc) {
        appBtn.append(mk(doc, 'span', 'hq-saga-muted', `Hiệu lực đặc quyền: ${sanitizeDisplayVi(SAGA_PERK_META[app.reward.perk].desc, divOn)}`));
      }

      if (selected && Array.isArray(app.steps) && app.steps.length > 0) {
        const stepUl = mk(doc, 'div', 'hq-saga-steps');
        for (let sIdx = 0; sIdx < app.steps.length; sIdx++) {
          const step = app.steps[sIdx];
          const sRow = mk(doc, 'div', `hq-saga-step-row${step.met ? ' done' : ''}`);
          sRow.append(
            mk(doc, 'span', '', `${step.met ? '✓' : '◻'} ${sanitizeDisplayVi(step.label, divOn)}`),
            mkChip(doc, step.met ? 'ok' : null, sanitizeDisplayVi(step.progress, divOn)),
          );
          stepUl.append(sRow);
        }
        appBtn.append(stepUl);
      }

      appGroup.append(appBtn);
    }
    wrap.append(appGroup);

    // Khung câu đố hiện trường (constraint / evidence)
    if (!isDone && quest.puzzle) {
      const puzzleNode = buildPuzzleWidget(quest, ctx, divOn, onUpdated);
      if (puzzleNode) wrap.append(puzzleNode);
    }

    // Khung khắc Minh Văn Tâm Ấn riêng cho M15
    if (qId === 'm15') {
      wrap.append(buildMottoInscriptionWidget(ctx, divOn, onUpdated));
    }

    // Trạng thái khoảng cách tới điểm bàn giao
    if (!isDone && qEval?.nearTurnIn) {
      wrap.append(mk(doc, 'p', 'hq-saga-muted', sanitizeDisplayVi(qEval.nearTurnIn.reasonVi, divOn)));
    }

    const actionFeedback = mk(doc, 'div', 'hq-saga-diag bad');
    setHidden(actionFeedback, true);

    const actions = mk(doc, 'div', 'hq-saga-actions');
    if (!isDone) {
      const guideTarget = qEval?.nextWaypoint || quest.turnIn;
      const guideBtn = mkBtn(doc, 'hq-saga-btn gold', '🧭 Dẫn đường tới mốc', () => {
        setTrackedTarget(st, { kind: 'main', id: qId, manual: true }, today);
        api?.save?.();
        api?.panel?.close?.();
        navigateToRawTarget(guideTarget, ctx);
      });
      setData(guideBtn, 'sagaAct', `guide:${qId}`);
      actions.append(guideBtn);

      const trackBtn = mkBtn(doc, 'hq-saga-btn', '📌 Ghim lên màn hình', () => {
        setTrackedTarget(st, { kind: 'main', id: qId, manual: true }, today);
        api?.save?.();
        updateTracker(currentCtx(), typeof getResolvedWp === 'function' ? getResolvedWp() : lastResolvedWp);
        api?.toast?.(`📌 Đang theo dõi «${sanitizeDisplayVi(qText.title, divOn)}»`);
        onUpdated();
      });
      setData(trackBtn, 'sagaAct', `track:${qId}`);
      actions.append(trackBtn);

      if (isActive) {
        const chosenMeta = APPROACH_META[chosenApp] || APPROACH_META.chinh_phap;
        const completeBtn = mkBtn(doc, 'hq-saga-btn primary', `✨ Hoàn tất theo hướng ${chosenMeta.name}`, () => {
          const freshCtx = currentCtx();
          const grants = buildGrants(freshCtx);
          const res = completeSagaQuest(st, qId, chosenApp, freshCtx, grants);
          if (!res?.ok) {
            actionFeedback.className = 'hq-saga-diag bad';
            actionFeedback.textContent = sanitizeDisplayVi(
              res?.reasonVi || 'Chưa đủ điều kiện hoặc bạn chưa đứng gần điểm bàn giao.',
              divOn,
            );
            setHidden(actionFeedback, false);
            return;
          }
          if (res.nextQuestId) selectedQuestId = res.nextQuestId;
          api?.after?.(res.pkGained || 0, sanitizeDisplayVi(qText.title, divOn));
          onClaimOrAdvance?.();
          onUpdated();
        });
        setData(completeBtn, 'sagaAct', `complete:${qId}`);
        actions.append(completeBtn);
      }
    }

    wrap.append(actions, actionFeedback);
    return wrap;
  }

  // --- NGĂN 1: HÀNH TRÌNH (5 Hồi m01-m15 + Đặc quyền & Tiếng vọng) ------------

  function renderSagaTab(container, ctx, rerenderTab) {
    const divOn = isDivinationOn(ctx);
    const pName = pointLabel(divOn);
    const sg = safeSaga(ctx);

    if (!selectedQuestId) {
      selectedQuestId = sg.activeQuestId || 'm15';
    }

    const doneCount = Object.keys(sg.done || {}).length;
    const elemVi = ctx.yongElementVi || formatElementVi(ctx.state?.player?.yong?.primary);
    const tienPhu = ctx.tienPhu || tienPhuForYong(ctx.state?.player?.yong?.primary);

    const banner = mk(doc, 'section', 'hq-saga-banner');
    const bTop = mk(doc, 'div', 'hq-saga-banner-top');
    bTop.append(
      mk(doc, 'h3', 'hq-saga-h', 'Hành Trình Liên Hoàn · Năm Hồi Mười Lăm Mốc'),
      mkChip(doc, doneCount >= MAIN_QUEST_IDS.length ? 'ok' : 'gold', `${doneCount}/${MAIN_QUEST_IDS.length} mốc chính`),
    );
    const bChips = mk(doc, 'div', 'hq-saga-chips');
    bChips.append(
      mkChip(doc, 'jade', divOn ? `Khí chất hợp hành: ${elemVi}` : `Tiết khí & tu dưỡng: ${elemVi}`),
      mkChip(doc, null, `Thưởng mạch phụ hôm nay: ${sg.daily?.pkGain || 0}/${SAGA_DAILY_PK_CAP} ${pName}`),
    );
    if (tienPhu?.name) {
      bChips.append(mkChip(doc, null, `Tiên Phủ tương ứng: ${sanitizeDisplayVi(tienPhu.name, divOn)}`));
    }
    banner.append(
      bTop,
      mk(doc, 'p', 'hq-saga-p', 'Mỗi mốc có ba hướng giải bất đối xứng: Chính Pháp trọng cổ lý và nhãn quan phân tích, Thực Nghề trọng tay nghề mồ hôi, Quyền Biến trọng nhân hòa và mở đặc quyền thế giới bền vững.'),
      bChips,
    );
    container.append(banner);

    const actsList = mk(doc, 'div', 'hq-saga-acts');
    for (let aIdx = 0; aIdx < ACTS.length; aIdx++) {
      const act = ACTS[aIdx];
      const actTxt = questText(act, divOn);
      const actDone = act.questIds.filter((id) => Boolean(sg.done?.[id])).length;
      const hasActive = act.questIds.includes(sg.activeQuestId) || act.questIds.includes(selectedQuestId);

      const details = mk(doc, 'details', 'hq-saga-act');
      details.dataset.sagaActId = act.id;
      details.open = openActMap.has(act.id) ? openActMap.get(act.id) : (hasActive || aIdx === 0);
      details.addEventListener?.('toggle', () => {
        openActMap.set(act.id, Boolean(details.open));
      });

      const actTitleClean = sanitizeDisplayVi(actTxt.title, divOn);
      const summary = mk(doc, 'summary', '');
      summary.append(
        mk(doc, 'span', '', actTitleClean),
        mkChip(doc, actDone === act.questIds.length ? 'ok' : hasActive ? 'gold' : null, `${actDone}/${act.questIds.length}`),
      );
      details.append(summary);

      const actBody = mk(doc, 'div', 'hq-saga-act-body');
      if (actTxt.summary) actBody.append(mk(doc, 'p', 'hq-saga-muted', sanitizeDisplayVi(actTxt.summary, divOn)));

      for (let qIdx = 0; qIdx < act.questIds.length; qIdx++) {
        const qId = act.questIds[qIdx];
        const quest = QUEST_BY_ID[qId];
        if (!quest) continue;
        const qText = questText(quest, divOn);
        const doneRec = sg.done?.[qId] || null;
        const isActQ = sg.activeQuestId === qId;
        const isExpanded = selectedQuestId === qId;

        const qCard = mk(doc, 'div', `hq-saga-qcard${isActQ ? ' is-active' : ''}${doneRec ? ' is-done' : ''}`);
        qCard.dataset.sagaQuest = qId;

        const qHead = mkBtn(doc, 'hq-saga-qhead', null, () => {
          selectedQuestId = isExpanded ? null : qId;
          rerenderTab();
        });
        qHead.setAttribute('aria-expanded', String(isExpanded));

        const chosenDoneName = doneRec ? (APPROACH_META[doneRec.approach]?.name || doneRec.approach) : '';
        const titleRow = mk(doc, 'div', 'hq-saga-qtitle-row');
        titleRow.append(
          mk(doc, 'span', 'hq-saga-qtitle', `${qId.toUpperCase()} · ${sanitizeDisplayVi(qText.title, divOn)}`),
          mkChip(
            doc,
            doneRec ? 'ok' : isActQ ? 'gold' : null,
            doneRec ? `✓ ${chosenDoneName}` : isActQ ? '✦ Đang mở' : '🔒 Chờ mốc trước',
          ),
        );
        qHead.append(titleRow);
        qCard.append(qHead);

        if (isExpanded) {
          qCard.append(buildQuestDetailCard(quest, ctx, divOn, rerenderTab));
        }
        actBody.append(qCard);
      }

      details.append(actBody);
      actsList.append(details);
    }
    container.append(actsList);

    // Khu trưng bày Đặc quyền thế giới (saga.perks) & Tiếng vọng (saga.echoes)
    const perksSection = mk(doc, 'section', 'hq-saga-section');
    perksSection.dataset.sagaShowcase = 'perks-echoes';
    const perkKeys = Object.keys(sg.perks || {}).filter((k) => Boolean(sg.perks[k]));
    const echoes = Array.isArray(sg.echoes) ? sg.echoes : [];

    const pHead = mk(doc, 'div', 'hq-saga-banner-top');
    pHead.append(
      mk(doc, 'h4', 'hq-saga-h', '🎁 Đặc Quyền Thế Giới & Dấu Ấn Hành Trình'),
      mkChip(doc, perkKeys.length ? 'jade' : null, `${perkKeys.length} đặc quyền · ${echoes.length} tiếng vọng`),
    );
    perksSection.append(pHead);

    if (!perkKeys.length && !echoes.length) {
      perksSection.append(
        mk(doc, 'p', 'hq-saga-muted', 'Hoàn thành các mốc theo hướng Chính Pháp, Thực Nghề hoặc Quyền Biến để tích lũy đặc quyền thực tế (trà miễn phí mỗi ngày, thẻ qua đò, thẻ thảo dược, giảm nhẹ khảo tâm) và lưu dấu ấn xuyên hồi.'),
      );
    } else {
      if (perkKeys.length) {
        const pList = mk(doc, 'ul', 'hq-saga-list');
        for (let i = 0; i < perkKeys.length; i++) {
          const pkKey = perkKeys[i];
          const val = sg.perks[pkKey];
          const pm = SAGA_PERK_META[pkKey] || { name: humanizeEchoVi(pkKey), desc: 'Đặc quyền bền vững từ hành trình.' };
          const li = mk(doc, 'li', 'hq-saga-item got');
          const row = mk(doc, 'div', 'hq-saga-banner-top');
          let badgeText = 'Đang hiệu lực';
          if (pkKey === 'tea_free_dui') {
            badgeText = sg.daily?.teaFreeUsed ? 'Đã dùng chén miễn phí hôm nay' : 'Còn 1 chén miễn phí hôm nay';
          } else if (typeof val === 'number') {
            badgeText = `Còn ${val} lượt`;
          }
          row.append(mk(doc, 'b', '', `🎁 ${sanitizeDisplayVi(pm.name, divOn)}`), mkChip(doc, 'jade', badgeText));
          li.append(row, mk(doc, 'p', 'hq-saga-muted', sanitizeDisplayVi(pm.desc, divOn)));
          pList.append(li);
        }
        perksSection.append(pList);
      }
      if (echoes.length) {
        const echoChips = mk(doc, 'div', 'hq-saga-chips');
        for (let i = 0; i < echoes.length; i++) {
          echoChips.append(mkChip(doc, 'gold', `✦ ${sanitizeDisplayVi(humanizeEchoVi(echoes[i]), divOn)}`));
        }
        perksSection.append(echoChips);
      }
    }
    container.append(perksSection);
  }

  // --- NGĂN 2: CHÂN NGHỀ (Cầu nối Q01-Q13, làm nổi bật Q04-Q08, Ca Đài Q07 & An) ---

  function openCareerJournalAction(questId = null) {
    if (hasActiveCrisisLock()) return;
    api?.panel?.close?.();
    if (typeof api?.openCareer === 'function') {
      api.openCareer(questId);
      return;
    }
    if (typeof api?.career?.open === 'function') {
      api.career.open(questId);
      return;
    }
    const btn = hostRoot?.querySelector?.('#hq-career') || hostRoot?.querySelector?.('#hq-career-btn') || doc.getElementById?.('hq-career');
    btn?.click?.();
  }

  function guideToWorkbenchAction(questId, ctx) {
    if (hasActiveCrisisLock()) return;
    const cq = careerQuestById(questId) || CAREER_QUESTS.find((x) => x.id === questId);
    const family = cq?.family || 'kitchen';
    let wb = FALLBACK_WORKBENCHES[family] || FALLBACK_WORKBENCHES.kitchen;
    try {
      const realWb = cq ? workbenchLocation(cq) : null;
      if (realWb && Number.isFinite(realWb.x) && Number.isFinite(realWb.z)) {
        wb = {
          x: realWb.standing?.x ?? realWb.x,
          y: realWb.y ?? 0,
          z: realWb.standing?.z ?? realWb.z,
          roomKey: realWb.roomKey || (family === 'kitchen' ? 'cmine' : undefined),
          label: realWb.label || wb.label,
        };
      }
    } catch (_) {
      // Giữ tọa độ dự phòng an toàn
    }
    api?.panel?.close?.();
    if (typeof api?.guideCareer === 'function') {
      api.guideCareer(questId);
      return;
    }
    navigateToRawTarget(wb, ctx);
  }

  function renderCareerTab(container, ctx) {
    const divOn = isDivinationOn(ctx);
    const cs = ctx.career?.summary || null;
    const doneSet = new Set(ctx.career?.completedIds || []);

    const totalQuests = CAREER_QUESTS.length;
    const doneCount = Math.max(doneSet.size, ctx.career?.totalDone || 0);
    const earnedOutcomes = Number.isFinite(cs?.earned) ? cs.earned : (ctx.career?.outcomes?.length || 0);

    const banner = mk(doc, 'section', 'hq-saga-banner');
    const bTop = mk(doc, 'div', 'hq-saga-banner-top');
    bTop.append(
      mk(doc, 'h3', 'hq-saga-h', '⚒ Cầu Nối Chân Nghề · Mười Ba Đơn Thực Hành (Q01–Q13)'),
      mkChip(doc, doneCount >= totalQuests ? 'ok' : 'gold', `${doneCount}/${totalQuests} đơn nghề`),
    );
    const bChips = mk(doc, 'div', 'hq-saga-chips');
    bChips.append(
      mkChip(doc, 'jade', `Dấu ấn tự làm: ${earnedOutcomes}`),
      mkChip(doc, doneSet.has('q07') ? 'ok' : 'gold', doneSet.has('q07') ? '🎭 Ca Đài Q07: Đã diễn' : '🎭 Ca Đài Q07: Đêm diễn lớn'),
      mkChip(doc, doneSet.has('q13') ? 'ok' : 'jade', doneSet.has('q13') ? '🌱 Học trò An: Đã nối việc' : '🌱 Học trò An: Q11–Q13'),
    );
    banner.append(
      bTop,
      mk(doc, 'p', 'hq-saga-p', 'Toàn bộ bốn cụm nghề thực địa trong thành — bao gồm bốn xưởng chữ tín (Q04–Q06, Q08), đêm hội sân khấu Ca Đài Đoài Trạch (Q07) và chặng truyền nghề mùa mưa cho học trò An (Q11–Q13) — đều kết nối trực tiếp với sổ hành trình.'),
      bChips,
    );

    if (ctx.is3D === false) {
      banner.append(
        mk(doc, 'p', 'hq-saga-muted', 'Lưu ý: Bàn nghề thực địa hoạt động trực tiếp khi mở chế độ cảnh 3D; ở chế độ 2D hiện tại, mọi nhiệm vụ chính ở ngăn Hành trình đều có nhánh thay thế tương đương.'),
      );
    }

    const topActions = mk(doc, 'div', 'hq-saga-actions');
    const openBoardBtn = mkBtn(doc, 'hq-saga-btn gold', '📖 Mở sổ Chân Nghề đầy đủ', () => openCareerJournalAction(cs?.next?.questId || null));
    openBoardBtn.dataset.sagaCareerAct = 'open-board';
    topActions.append(openBoardBtn);
    if (cs?.next?.questId) {
      const nextGuideBtn = mkBtn(doc, 'hq-saga-btn', `🧭 Dẫn tới ${sanitizeDisplayVi(cs.next.title || cs.next.questId.toUpperCase(), divOn)}`, () => {
        guideToWorkbenchAction(cs.next.questId, ctx);
      });
      nextGuideBtn.dataset.sagaCareerAct = `guide:${cs.next.questId}`;
      topActions.append(nextGuideBtn);
    }
    banner.append(topActions);
    container.append(banner);

    // Hộp đồng hành riêng của người học việc An (Q11–Q13)
    const anSection = mk(doc, 'section', 'hq-saga-section highlight');
    anSection.dataset.sagaCareerCompanion = 'an';
    const anHead = mk(doc, 'div', 'hq-saga-banner-top');
    anHead.append(
      mk(doc, 'h4', 'hq-saga-h', '🌱 Đồng Hành Cùng Học Trò An (Q11–Q13)'),
      mkChip(doc, 'jade', `${['q11', 'q12', 'q13'].filter((id) => doneSet.has(id)).length}/3 buổi truyền nghề`),
    );
    anSection.append(anHead);
    const anLines = Array.isArray(cs?.npc?.lines) && cs.npc.lines.length
      ? cs.npc.lines
      : ['An: «Em muốn học phép kiểm nhìn thấy bằng mắt để từ bếp Đại Hồ tới buổi diễn chợ đều làm tròn phần việc được giao.»'];
    for (let i = 0; i < anLines.length; i++) {
      anSection.append(mk(doc, 'div', 'hq-saga-echo-box', sanitizeDisplayVi(anLines[i], divOn)));
    }
    if (Array.isArray(cs?.npc?.lessons) && cs.npc.lessons.length) {
      const lessonChips = mk(doc, 'div', 'hq-saga-chips');
      for (let i = 0; i < cs.npc.lessons.length; i++) {
        const lessonLabel = sanitizeDisplayVi(cs.npc.lessons[i].label, divOn);
        lessonChips.append(mkChip(doc, 'ok', `✓ Phép kiểm đã truyền: ${lessonLabel}`));
      }
      anSection.append(lessonChips);
    }
    container.append(anSection);

    // 4 Cụm nhiệm vụ nghề đầy đủ Q01–Q13 (làm nổi bật Q04–Q08, Ca Đài Q07 & An Q11–Q13)
    for (let gIdx = 0; gIdx < CAREER_BRIDGE_ARCS.length; gIdx++) {
      const group = CAREER_BRIDGE_ARCS[gIdx];
      const qIds = group.questIds || [];
      const grpDone = qIds.filter((id) => doneSet.has(id)).length;
      const isSpotlight = qIds.includes('q04') || qIds.includes('q07') || qIds.includes('q11');
      const sec = mk(doc, 'section', `hq-saga-section${isSpotlight ? ' highlight' : ''}`);
      sec.dataset.sagaCareerGroup = group.id;

      const sHead = mk(doc, 'div', 'hq-saga-banner-top');
      sHead.append(
        mk(doc, 'h4', 'hq-saga-h', sanitizeDisplayVi(group.title, divOn)),
        mkChip(doc, grpDone === qIds.length ? 'ok' : isSpotlight ? 'gold' : null, `${grpDone}/${qIds.length} hoàn thành`),
      );
      sec.append(sHead);
      if (qIds.includes('q04')) {
        sec.append(mkChip(doc, 'gold', '✦ Bốn xưởng chữ tín ngoài bếp mỏ (Q04, Q05, Q06, Q08)'));
      } else if (qIds.includes('q07')) {
        sec.append(mkChip(doc, 'gold', '🎭 Đêm hội tâm điểm sân khấu Ca Đài (Q07)'));
      }
      if (group.summary) sec.append(mk(doc, 'p', 'hq-saga-muted', sanitizeDisplayVi(group.summary, divOn)));

      const qList = mk(doc, 'ul', 'hq-saga-list');
      for (let qIdx = 0; qIdx < qIds.length; qIdx++) {
        const qId = qIds[qIdx];
        const cq = careerQuestById(qId) || { id: qId, title: qId.toUpperCase(), place: '', npc: '', summary: '' };
        const got = doneSet.has(qId);
        const isCaDai = qId === 'q07';
        const li = mk(doc, 'li', `hq-saga-item${got ? ' got' : ''}`);
        li.dataset.sagaCareerQuest = qId;

        const row = mk(doc, 'div', 'hq-saga-banner-top');
        row.append(
          mk(doc, 'b', '', `${qId.toUpperCase()} · ${sanitizeDisplayVi(cq.title, divOn)}`),
          mkChip(doc, got ? 'ok' : isCaDai ? 'gold' : null, got ? '✓ Đã hoàn thành' : isCaDai ? '🎭 Tâm điểm Ca Đài' : 'Sẵn sàng mở'),
        );
        li.append(row);
        const metaParts = [cq.npc, cq.place].filter(Boolean).join(' · ');
        if (metaParts) li.append(mk(doc, 'span', 'hq-saga-muted', sanitizeDisplayVi(metaParts, divOn)));
        if (cq.summary) li.append(mk(doc, 'p', 'hq-saga-p', sanitizeDisplayVi(cq.summary, divOn)));

        const acts = mk(doc, 'div', 'hq-saga-actions');
        const openQBtn = mkBtn(doc, 'hq-saga-btn gold', '📖 Mở đơn nghề', () => openCareerJournalAction(qId));
        openQBtn.dataset.sagaCareerOpen = qId;
        const guideQBtn = mkBtn(doc, 'hq-saga-btn', '🧭 Dẫn tới bàn nghề', () => guideToWorkbenchAction(qId, ctx));
        guideQBtn.dataset.sagaCareerGuide = qId;
        acts.append(openQBtn, guideQBtn);
        li.append(acts);
        qList.append(li);
      }
      sec.append(qList);
      container.append(sec);
    }
  }

  // --- NGĂN 3: CƠ DUYÊN (T1 Khách quay lại, T2 Tiết khí, T3 Chân nghề, T4 Quán trà & Câu đố phương vị) ---

  function renderThreadsTab(container, ctx, rerenderTab) {
    const divOn = isDivinationOn(ctx);
    const pName = pointLabel(divOn);
    const st = ctx.state || api?.state || {};
    const sg = safeSaga(ctx);
    const today = ctx.today || S.todayStr(ctx.now);
    const proj = evaluateAllSaga(ctx);
    const threads = proj.threads;
    const grants = buildGrants(ctx);

    // --- T1: Chuyện Khách Quay Lại (kiểm chứng 2 manh mối thực tế) ---
    const t1 = threads.t1;
    const t1Sec = mk(doc, 'section', 'hq-saga-section highlight');
    t1Sec.dataset.sagaThread = 'T1';
    const t1Head = mk(doc, 'div', 'hq-saga-banner-top');
    t1Head.append(
      mk(doc, 'h3', 'hq-saga-h', 'T1 · Chuyện Khách Quay Lại'),
      mkChip(
        doc,
        t1.doneToday ? 'ok' : t1.followup ? 'gold' : null,
        t1.doneToday ? '✓ Đã ghi nhận hôm nay' : t1.followup ? '✦ Có khách hẹn gặp' : 'Chờ cuộc hội ngộ mới',
      ),
    );
    t1Sec.append(t1Head, mk(doc, 'p', 'hq-saga-p', sanitizeDisplayVi(t1.summary, divOn)));

    if (!t1.followup) {
      const t1Acts = mk(doc, 'div', 'hq-saga-actions');
      t1Acts.append(mkBtn(doc, 'hq-saga-btn gold', '🧭 Tới sân tiếp khách', () => {
        api?.panel?.close?.();
        api?.goTo?.('an0');
      }));
      t1Sec.append(t1Acts);
    } else {
      const tpl = t1.template;
      const pSpec = tpl?.puzzleSpec;
      if (tpl?.harmonyNote) {
        t1Sec.append(mk(doc, 'p', 'hq-saga-muted', sanitizeDisplayVi(tpl.harmonyNote, divOn)));
      }

      if (!t1.doneToday && pSpec) {
        if (!t1.verified) {
          const clueGroup = mk(doc, 'div', 'hq-saga-choices');
          clueGroup.setAttribute('role', 'group');
          clueGroup.setAttribute('aria-label', 'Đối chiếu hai manh mối hồi âm của khách quen');
          const poolIds = pSpec.poolIds || [];
          for (let i = 0; i < poolIds.length; i++) {
            const cid = poolIds[i];
            const picked = t1PickedClues.has(cid);
            const label = sanitizeDisplayVi(pSpec.optionLabels?.[cid] || cid, divOn);
            const b = mkBtn(doc, 'hq-saga-choice', null, () => {
              if (picked) t1PickedClues.delete(cid);
              else t1PickedClues.add(cid);
              rerenderTab();
            });
            b.dataset.sagaT1Clue = cid;
            b.setAttribute('aria-pressed', String(picked));
            b.append(mk(doc, 'b', '', `${picked ? '☑ ' : '☐ '}${label}`));
            clueGroup.append(b);
          }
          t1Sec.append(clueGroup);
        }

        const t1Acts = mk(doc, 'div', 'hq-saga-actions');
        t1Acts.append(mkBtn(doc, 'hq-saga-btn', `📍 Tới ${sanitizeDisplayVi(t1.waypoint?.label || 'điểm hẹn', divOn)}`, () => {
          setTrackedTarget(st, { kind: 'followup', id: 't1', manual: true }, today);
          api?.save?.();
          api?.panel?.close?.();
          navigateToRawTarget(t1.waypoint, ctx);
        }));

        const verifyT1Btn = mkBtn(
          doc,
          'hq-saga-btn gold',
          t1.verified ? `🎁 Nhận lễ tạ (+${t1.reward.pk} ${pName}, +${t1.reward.dong} đồng)` : '✓ Xác minh 2 manh mối & nhận hồi âm',
          () => {
            if (!t1.verified) {
              const pRes = submitQuestPuzzle(st, 't1', { pickedIds: Array.from(t1PickedClues) }, ctx);
              if (!pRes.ok) {
                t1Diag = { ok: false, text: sanitizeDisplayVi(pRes.reasonVi, divOn) };
                rerenderTab();
                return;
              }
            }
            const cRes = claimThreadMilestone(st, 't1', currentCtx(), grants);
            if (!cRes.ok) {
              t1Diag = { ok: false, text: sanitizeDisplayVi(cRes.reasonVi || 'Chưa thể nhận lễ tạ lúc này.', divOn) };
              rerenderTab();
              return;
            }
            t1PickedClues.clear();
            t1Diag = { ok: true, text: `Đã ghi nhận hồi âm: +${cRes.pkGained || 0} ${pName}, +${cRes.dongGained || 0} đồng.` };
            api?.after?.(cRes.pkGained || 0, 'hồi âm khách quen');
            onClaimOrAdvance?.();
            rerenderTab();
          },
        );
        verifyT1Btn.dataset.sagaThreadAct = 'verify-t1';
        t1Acts.append(verifyT1Btn);
        t1Sec.append(t1Acts);
      }

      if (t1Diag) {
        t1Sec.append(mk(doc, 'div', `hq-saga-diag ${t1Diag.ok ? 'ok' : 'bad'}`, sanitizeDisplayVi(t1Diag.text, divOn)));
      }
    }
    container.append(t1Sec);

    // --- T2: Nhịp Tiết Khí ---
    const t2 = threads.t2;
    const t2Sec = mk(doc, 'section', 'hq-saga-section');
    t2Sec.dataset.sagaThread = 'T2';
    const t2Head = mk(doc, 'div', 'hq-saga-banner-top');
    t2Head.append(
      mk(doc, 'h3', 'hq-saga-h', `T2 · ${sanitizeDisplayVi(t2.title, divOn)} (Hành ${t2.termElementVi})`),
      mkChip(doc, t2.claimedToday ? 'ok' : t2.met ? 'gold' : null, t2.claimedToday ? '✓ Đã nhận hôm nay' : t2.met ? 'Đủ điều kiện nhận' : 'Xem Bảng Lịch / Trà Thất'),
    );
    t2Sec.append(t2Head, mk(doc, 'p', 'hq-saga-p', sanitizeDisplayVi(t2.summary, divOn)));

    const t2Acts = mk(doc, 'div', 'hq-saga-actions');
    t2Acts.append(
      mkBtn(doc, 'hq-saga-btn', '📅 Tới Bảng Lịch', () => { api?.panel?.close?.(); api?.goTo?.('lich'); }),
      mkBtn(doc, 'hq-saga-btn', '🏮 Gặp Sứ Giả Chân Nguyên', () => {
        api?.panel?.close?.();
        navigateToRawTarget(t2.waypoint, ctx);
      }),
    );
    if (!t2.claimedToday) {
      const claimT2 = mkBtn(doc, 'hq-saga-btn gold', `🌿 Nhận lộc tiết khí (+${t2.reward.pk} ${pName}, +${t2.reward.dong} đồng)`, () => {
        const res = claimThreadMilestone(st, 't2', currentCtx(), grants);
        if (!res.ok) {
          api?.toast?.(sanitizeDisplayVi(res.reasonVi || 'Hãy xem Bảng Lịch hoặc thưởng trà trước khi nhận.', divOn));
          return;
        }
        api?.after?.(res.pkGained || 0, `tiết khí ${t2.termNameVi}`);
        onClaimOrAdvance?.();
        rerenderTab();
      });
      claimT2.dataset.sagaThreadAct = 'claim-t2';
      t2Acts.append(claimT2);
    }
    t2Sec.append(t2Acts);
    container.append(t2Sec);

    // --- T3: Đồng Hành Chân Nghề ---
    const t3 = threads.t3;
    const t3Sec = mk(doc, 'section', 'hq-saga-section');
    t3Sec.dataset.sagaThread = 'T3';
    const t3Head = mk(doc, 'div', 'hq-saga-banner-top');
    t3Head.append(
      mk(doc, 'h3', 'hq-saga-h', 'T3 · Đồng Hành Chân Nghề'),
      mkChip(doc, 'jade', `Tiến độ nghề: ${t3.totalDone}/${t3.totalQuests} đơn`),
    );
    t3Sec.append(t3Head, mk(doc, 'p', 'hq-saga-p', sanitizeDisplayVi(t3.summary, divOn)));

    const t3List = mk(doc, 'ul', 'hq-saga-list');
    for (let i = 0; i < t3.arcs.length; i++) {
      const arc = t3.arcs[i];
      const li = mk(doc, 'li', `hq-saga-item${arc.claimed ? ' got' : ''}`);
      const row = mk(doc, 'div', 'hq-saga-banner-top');
      row.append(
        mk(doc, 'b', '', sanitizeDisplayVi(arc.title, divOn)),
        mkChip(doc, arc.claimed ? 'ok' : arc.claimable ? 'gold' : null, arc.claimed ? '✓ Đã nhận thưởng' : `${arc.doneCount}/${arc.totalCount} đơn`),
      );
      li.append(row, mk(doc, 'span', 'hq-saga-muted', `+${arc.reward.pk} ${pName} · +${arc.reward.dong} đồng`));
      if (arc.claimable) {
        const b = mkBtn(doc, 'hq-saga-btn gold', '🎁 Nhận thưởng cụm nghề', () => {
          const res = claimThreadMilestone(st, arc.id, currentCtx(), grants);
          if (res.ok) {
            api?.after?.(res.pkGained || 0, sanitizeDisplayVi(arc.title, divOn));
            onClaimOrAdvance?.();
            rerenderTab();
          }
        });
        b.dataset.sagaThreadAct = `claim-t3:${arc.id}`;
        li.append(b);
      }
      t3List.append(li);
    }
    const t3Acts = mk(doc, 'div', 'hq-saga-actions');
    t3Acts.append(mkBtn(doc, 'hq-saga-btn', '⚒ Sang ngăn Chân nghề', () => {
      activeTab = 'career';
      rerenderTab(true);
    }));
    t3Sec.append(t3List, t3Acts);
    container.append(t3Sec);

    // --- T4: Tâm Sự Quán Trà & Câu Đố Phương Vị × Canh Giờ (fatequest) ---
    const t4 = threads.t4;
    const t4Sec = mk(doc, 'section', 'hq-saga-section highlight');
    t4Sec.dataset.sagaThread = 'T4';
    const L = LIFE.lifeState(st);
    const fState = fateState(L);
    const elemVi = ctx.yongElementVi || formatElementVi(st?.player?.yong?.primary);
    const wxCode = WX_CODE_BY_VI[elemVi] || '\u571f';
    const fq = fateQuestFor(today, wxCode, ctx.fatePid || 'local');
    const fqDoneToday = fState.done === today;
    const fqSolvedToday = sg.flags?.fq_solved === today || fqDoneToday;

    const t4Head = mk(doc, 'div', 'hq-saga-banner-top');
    t4Head.append(
      mk(doc, 'h3', 'hq-saga-h', divOn ? 'T4 · Tâm Sự Quán Trà & Cơ Duyên Phương Vị' : 'T4 · Tâm Sự Quán Trà & Thực Hành Phương Vị – Canh Giờ'),
      mkChip(doc, fqDoneToday ? 'ok' : fqSolvedToday ? 'gold' : 'jade', fqDoneToday ? '✓ Đã hoàn thành hôm nay' : `Chuỗi ${fState.streak || 0}/7 ngày`),
    );
    t4Sec.append(t4Head);

    // Chuyện trò quán trà trong ngày
    if (t4.teaLead) {
      const leadBox = mk(doc, 'div', 'hq-saga-echo-box');
      leadBox.textContent = `🍵 ${sanitizeDisplayVi(t4.teaLead.title, divOn)}: ${sanitizeDisplayVi(t4.teaLead.detail, divOn)}`;
      t4Sec.append(leadBox);
      if (t4.teaLead.claimable) {
        t4Sec.append(mkBtn(doc, 'hq-saga-btn', `🍵 Nhận lộc trà đàm (+${t4.teaLead.reward.pk} ${pName})`, () => {
          const res = claimThreadMilestone(st, 't4_tea', currentCtx(), grants);
          if (res.ok) {
            api?.after?.(res.pkGained || 0, 'trà đàm trong ngày');
            onClaimOrAdvance?.();
            rerenderTab();
          }
        }));
      }
    }

    // Bộ giải câu đố 2 ô cho fatequest (Phương vị Bát Quái × Canh giờ)
    if (fq) {
      const targetGua = guaById(fq.gua);
      const targetHourText = sanitizeDisplayVi(FATE_HOUR_TEXT[fq.wx] || '', divOn);
      const fqNameClean = sanitizeDisplayVi(fq.name, divOn);
      const fqTaskClean = sanitizeDisplayVi(fq.task, divOn);
      const perkInfo = FATE_PERK[fq.wx];

      t4Sec.append(
        mk(
          doc,
          'div',
          'hq-saga-echo-box',
          `❝ Đầu mối phương vị: Việc «${fqNameClean}» gắn với hành ${formatElementVi(fq.wx)} — hãy chọn đúng cung đại lộ Bát Quái và khung canh giờ tương ứng để mở dẫn đường!`,
        ),
      );

      if (!fqSolvedToday) {
        const guaField = mk(doc, 'fieldset', 'hq-saga-slot');
        guaField.append(mk(doc, 'legend', '', 'Ô 1 · Chọn cung đại lộ Bát Quái tương ứng'));
        const guaChoices = mk(doc, 'div', 'hq-saga-choices');
        for (let i = 0; i < BQ_GUA.length; i++) {
          const g = BQ_GUA[i];
          const picked = fateDraft.gua === g.id;
          const b = mkBtn(doc, 'hq-saga-choice', null, () => {
            fateDraft.gua = picked ? '' : g.id;
            rerenderTab();
          });
          b.dataset.sagaFateGua = g.id;
          b.setAttribute('aria-pressed', String(picked));
          b.append(
            mk(doc, 'b', '', `${picked ? '● ' : '○ '}${g.sym} Cung ${sanitizeDisplayVi(g.name, divOn)} · ${sanitizeDisplayVi(g.district, divOn)}`),
            mk(doc, 'span', 'hq-saga-muted', `Hành ${formatElementVi(g.wx)} · ${sanitizeDisplayVi(g.theme, divOn)}`),
          );
          guaChoices.append(b);
        }
        guaField.append(guaChoices);

        const hourField = mk(doc, 'fieldset', 'hq-saga-slot');
        hourField.append(mk(doc, 'legend', '', 'Ô 2 · Chọn khung canh giờ thuận hành'));
        const hourChoices = mk(doc, 'div', 'hq-saga-choices');
        for (let i = 0; i < FATE_HOUR_OPTIONS.length; i++) {
          const ho = FATE_HOUR_OPTIONS[i];
          const picked = fateDraft.wxHour === ho.wx;
          const b = mkBtn(doc, 'hq-saga-choice', null, () => {
            fateDraft.wxHour = picked ? '' : ho.wx;
            rerenderTab();
          });
          b.dataset.sagaFateHour = ho.elemVi;
          b.setAttribute('aria-pressed', String(picked));
          b.append(mk(doc, 'b', '', `${picked ? '● ' : '○ '}${ho.label} (Hành ${ho.elemVi})`));
          hourChoices.append(b);
        }
        hourField.append(hourChoices);

        const solveBtn = mkBtn(doc, 'hq-saga-btn gold', '🧭 Giải câu đố phương vị & canh giờ', () => {
          if (!fateDraft.gua || !fateDraft.wxHour) {
            fateDraft.diag = { ok: false, text: 'Hãy chọn đủ một cung Bát Quái và một khung canh giờ trước khi đối chiếu.' };
            rerenderTab();
            return;
          }
          if (fateDraft.wxHour !== fq.wx) {
            fateDraft.diag = {
              ok: false,
              text: `Chưa khớp canh giờ: hành ${formatElementVi(fq.wx)} ứng với khung «${targetHourText}». Hãy chọn lại Ô 2.`,
            };
            rerenderTab();
            return;
          }
          if (fateDraft.gua !== fq.gua) {
            const pickedGua = guaById(fateDraft.gua);
            fateDraft.diag = {
              ok: false,
              text: pickedGua && pickedGua.wx === fq.wx
                ? `Cung ${pickedGua.name} cùng hành ${formatElementVi(fq.wx)}, nhưng việc «${fqNameClean}» hôm nay diễn ra ở đại lộ cung ${targetGua?.name || fq.gua}. Hãy chọn cung ${targetGua?.name || fq.gua}!`
                : `Việc «${fqNameClean}» thuộc hành ${formatElementVi(fq.wx)}, diễn ra trên đại lộ cung ${targetGua?.name || fq.gua}.`,
            };
            rerenderTab();
            return;
          }
          setSagaFlag(st, 'fq_solved', today, today);
          fateDraft.diag = {
            ok: true,
            text: `Chính xác! Đã định vị «${fqNameClean}» tại đại lộ cung ${targetGua?.name || fq.gua} vào khung ${targetHourText}.`,
          };
          api?.save?.();
          rerenderTab();
        });
        solveBtn.dataset.sagaThreadAct = 'solve-fate-riddle';
        t4Sec.append(guaField, hourField, solveBtn);
      } else {
        const spot = fateSpotFor(fq, today);
        const activeNow = fateInHours(fq.wx, ctx.hour ?? new Date().getHours());
        t4Sec.append(
          mk(
            doc,
            'p',
            'hq-saga-p',
            `Điểm hẹn hôm nay: «${fqNameClean}» (${fqTaskClean}) tại đại lộ cung ${targetGua?.name || fq.gua} · Khung giờ: ${targetHourText}. ${activeNow ? 'Hiện ĐANG trong canh giờ mở điểm!' : 'Hãy ghé đúng khung canh giờ trên để gặp điểm việc.'}`,
          ),
        );
        if (perkInfo?.text) {
          t4Sec.append(mk(doc, 'p', 'hq-saga-muted', `Đặc quyền khi nối đủ chuỗi 7 ngày (${formatElementVi(fq.wx)}): ${sanitizeDisplayVi(perkInfo.text, divOn)}.`));
        }
        const t4Acts = mk(doc, 'div', 'hq-saga-actions');
        const navFateBtn = mkBtn(doc, 'hq-saga-btn gold', `📍 Dẫn đường tới cung ${targetGua?.name || ''}`, () => {
          setTrackedTarget(st, { kind: 'fate', id: fq.id, manual: true }, today);
          api?.save?.();
          api?.panel?.close?.();
          navigateToRawTarget({ x: spot.x, y: 0, z: spot.z, label: `${fqNameClean} · Cung ${targetGua?.name || ''}`, layer: 'mortal', station2D: 'compass' }, ctx);
        });
        navFateBtn.dataset.sagaThreadAct = 'guide-fate';
        t4Acts.append(navFateBtn);
        if (t4.fateRiddle?.claimable) {
          t4Acts.append(mkBtn(doc, 'hq-saga-btn', `🎁 Nhận thưởng thực địa (+${t4.fateRiddle.reward.pk} ${pName})`, () => {
            const res = claimThreadMilestone(st, 't4_fate', currentCtx(), grants);
            if (res.ok) {
              api?.after?.(res.pkGained || 0, fqNameClean);
              onClaimOrAdvance?.();
              rerenderTab();
            }
          }));
        }
        t4Sec.append(t4Acts);
      }

      if (fateDraft.diag) {
        t4Sec.append(mk(doc, 'div', `hq-saga-diag ${fateDraft.diag.ok ? 'ok' : 'bad'}`, sanitizeDisplayVi(fateDraft.diag.text, divOn)));
      }
    }

    // Tiếng vọng đa kiếp cùng Sứ Giả Cầm Đèn Chân Nguyên
    const legacy = t4.legacyEchoes;
    if (legacy && (legacy.incarnationCount >= 1 || legacy.ascendedCount >= 1)) {
      for (let i = 0; i < legacy.milestones.length; i++) {
        const ms = legacy.milestones[i];
        if (!ms.met) continue;
        t4Sec.append(mk(doc, 'div', 'hq-saga-echo-box', `🏮 ${sanitizeDisplayVi(ms.title, divOn)}: ${sanitizeDisplayVi(ms.echoText, divOn)}`));
        if (ms.claimable) {
          t4Sec.append(mkBtn(doc, 'hq-saga-btn gold', `🏮 Nhận dấu ấn ${sanitizeDisplayVi(ms.title, divOn)}`, () => {
            const res = claimThreadMilestone(st, ms.id, currentCtx(), grants);
            if (res.ok) {
              api?.after?.(res.pkGained || 0, sanitizeDisplayVi(ms.title, divOn));
              onClaimOrAdvance?.();
              rerenderTab();
            }
          }));
        }
      }
    }
    container.append(t4Sec);
  }

  // --- NGĂN 4: CON ĐƯỜNG (Việc hôm nay + chuỗi ngày, Con đường goals, Thành tựu) ---

  function renderDailyTab(container, ctx) {
    const divOn = isDivinationOn(ctx);
    const pName = pointLabel(divOn);
    const st = ctx.state || api?.state || {};
    const now = ctx.now instanceof Date ? ctx.now : new Date();

    // 1. Việc hôm nay & chuỗi ngày
    const dailyList = st.daily ? S.tasks(st, now) : [];
    const doneCount = dailyList.filter((x) => x.done).length;
    const streak = st.streak ? S.currentStreak(st, now) : 0;

    const tasksSec = mk(doc, 'section', 'hq-saga-section highlight');
    tasksSec.dataset.sagaDailySection = 'tasks';
    const tHead = mk(doc, 'div', 'hq-saga-banner-top');
    tHead.append(
      mk(doc, 'h3', 'hq-saga-h', '📋 Việc Hôm Nay & Chuỗi Ngày'),
      mkChip(doc, doneCount === dailyList.length && dailyList.length > 0 ? 'ok' : 'gold', `${doneCount}/${dailyList.length || 3} hoàn tất · 🔥 Chuỗi ${streak} ngày`),
    );
    tasksSec.append(
      tHead,
      mk(doc, 'p', 'hq-saga-muted', `Hoàn thành đủ 3 việc trong ngày nhận thêm +${S.REWARD.tasks} ${pName} và nối dài chuỗi ngày chuyên cần.`),
    );

    const ulTasks = mk(doc, 'ul', 'hq-saga-list');
    const stationMap = { lich: 'lich', huong: 'huong', case: 'an0' };
    for (let i = 0; i < dailyList.length; i++) {
      const item = dailyList[i];
      const li = mk(doc, 'li', `hq-saga-item${item.done ? ' got' : ''}`);
      const row = mk(doc, 'div', 'hq-saga-banner-top');
      row.append(
        mk(doc, 'b', '', `${item.done ? '✅' : '◻'} ${sanitizeDisplayVi(item.text, divOn)}`),
        mkChip(doc, item.done ? 'ok' : null, item.done ? 'Đã xong' : 'Chưa làm'),
      );
      li.append(row);
      if (!item.done && stationMap[item.id] && typeof api?.goTo === 'function') {
        const goBtn = mkBtn(doc, 'hq-saga-btn', '🧭 Dẫn tới gian thực hiện', () => {
          api?.panel?.close?.();
          api.goTo(stationMap[item.id]);
        });
        goBtn.dataset.sagaDailyGo = item.id;
        li.append(goBtn);
      }
      ulTasks.append(li);
    }
    tasksSec.append(ulTasks);
    container.append(tasksSec);

    // 2. Con đường của bạn (nhúng nguyên bản goalsBody từ goals-ui.js)
    const goalsSec = mk(doc, 'section', 'hq-saga-section');
    goalsSec.dataset.sagaDailySection = 'goals';
    goalsSec.append(mk(doc, 'h3', 'hq-saga-h', '🌱 Con Đường Của Bạn'));
    if (api && api.state) {
      const gNode = scrubSubtreeForIos(goalsBody(api), divOn);
      goalsSec.append(gNode);
    } else {
      goalsSec.append(mk(doc, 'p', 'hq-saga-muted', 'Gợi ý tu dưỡng hiển thị ngay khi nạp hồ sơ người chơi.'));
    }
    container.append(goalsSec);

    // 3. Tiến độ Thành tựu
    const achList = (S.ACHIEVEMENTS || []).filter((a) => divOn || !DIVINATION_ONLY_ACH.has(a.id));
    const gotMap = st.achievements || {};
    const gotCount = achList.filter((a) => Boolean(gotMap[a.id])).length;

    const achSec = mk(doc, 'section', 'hq-saga-section');
    achSec.dataset.sagaDailySection = 'achievements';
    const aHead = mk(doc, 'div', 'hq-saga-banner-top');
    aHead.append(
      mk(doc, 'h3', 'hq-saga-h', '🏮 Thành Tựu Tu Học'),
      mkChip(doc, gotCount === achList.length && achList.length > 0 ? 'ok' : 'jade', `${gotCount}/${achList.length} đã mở`),
    );
    achSec.append(aHead);

    const achUl = mk(doc, 'ul', 'hq-saga-list');
    for (let i = 0; i < achList.length; i++) {
      const a = achList[i];
      const unlocked = Boolean(gotMap[a.id]);
      const li = mk(doc, 'li', `hq-saga-item${unlocked ? ' got' : ''}`);
      li.dataset.sagaAchievement = a.id;
      const row = mk(doc, 'div', 'hq-saga-banner-top');
      row.append(
        mk(doc, 'b', '', `${unlocked ? '🏮' : '◌'} ${sanitizeDisplayVi(a.name, divOn)}`),
        mkChip(doc, unlocked ? 'ok' : null, unlocked ? 'Đã đạt' : 'Đang tiến tới'),
      );
      li.append(row, mk(doc, 'span', 'hq-saga-muted', sanitizeDisplayVi(a.desc, divOn)));
      achUl.append(li);
    }
    achSec.append(achUl);
    container.append(achSec);
  }

  // --- Dựng thân Sổ Tay 4 Ngăn chuẩn WAI-ARIA (tablist / tab / tabpanel) -----

  function journalBody(initialTab = 'saga') {
    const rawInit = String(initialTab || 'saga').trim().toLowerCase();
    let titlesDrawerOpen = rawInit === 'titles' || rawInit === 'danh_hieu' || rawInit === 'danhhieu';
    activeTab = titlesDrawerOpen ? normalizeTabKey(activeTab) : normalizeTabKey(initialTab);
    const rootWrap = mk(doc, 'div', 'hq-saga-journal');
    rootWrap.dataset.sagaActiveTab = activeTab;

    const titlesBanner = mk(doc, 'section', 'hq-saga-titles-strip');
    setData(titlesBanner, 'sagaTitlesBanner', '1');

    const tablist = mk(doc, 'div', 'hq-saga-tabs');
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', 'Bốn ngăn sổ tay hành trình');

    const tabpanel = setId(mk(doc, 'section', 'hq-saga-tabpanel'), 'hq-saga-tabpanel');
    tabpanel.setAttribute('role', 'tabpanel');
    tabpanel.tabIndex = 0;
    tabpanel.setAttribute('tabindex', '0');

    const titlesDrawer = setId(mk(doc, 'section', 'hq-saga-titles-drawer'), 'hq-saga-titles-drawer');
    setHidden(titlesDrawer, true);

    const tabButtons = [];

    function syncTitlesBanner(ctx = null) {
      const c = ctx || currentCtx();
      const divOn = isDivinationOn(c);
      const st = c?.state || api?.state || {};
      const tView = listTitlesWithProgress(st, {
        careerSummary: c?.career?.summary ?? null,
        homeScore: api?.getHomeScore?.(),
        divinationEnabled: divOn,
      });
      const act = tView.active || {};
      const actIcon = act.icon || '🎖';
      const actName = sanitizeDisplayVi(act.name || 'Khách Vãng Lai', divOn);

      titlesBanner.replaceChildren();
      const info = mk(doc, 'div', 'hq-saga-titles-info');
      const headLine = mk(
        doc,
        'strong',
        'hq-saga-titles-head',
        `🎖 Danh hiệu đang đeo & Bộ sưu tập (${tView.unlockedCount}/${tView.totalCount})`,
      );
      const chipRow = mk(doc, 'div', 'hq-saga-chips');
      chipRow.append(mkChip(doc, 'gold', `${actIcon} ${actName}`));
      if (tView.unseenCount > 0) {
        chipRow.append(mkChip(doc, 'warn', `Mới +${tView.unseenCount}`));
      }
      info.append(headLine, chipRow);

      const toggleBtn = mkBtn(
        doc,
        titlesDrawerOpen ? 'hq-saga-btn hq-saga-titles-btn' : 'hq-saga-btn gold hq-saga-titles-btn',
        titlesDrawerOpen ? '← Quay lại Sổ Tay' : '🎖 Mở Các Danh Hiệu',
        () => {
          if (hasActiveCrisisLock()) return;
          titlesDrawerOpen = !titlesDrawerOpen;
          syncTitlesDrawerMode();
        },
      );
      setData(toggleBtn, 'sagaTitlesToggle', '1');
      toggleBtn.setAttribute('aria-expanded', String(titlesDrawerOpen));
      toggleBtn.setAttribute('aria-controls', 'hq-saga-titles-drawer');

      titlesBanner.append(info, toggleBtn);
    }

    function syncTitlesDrawerMode() {
      setData(rootWrap, 'sagaTitlesOpen', titlesDrawerOpen ? '1' : '0');
      const ctx = currentCtx();
      const divOn = isDivinationOn(ctx);
      if (titlesDrawerOpen) {
        setHidden(tablist, true);
        setHidden(tabpanel, true);
        setHidden(titlesDrawer, false);
        titlesDrawer.replaceChildren(
          titlesBody(api || { state: ctx?.state || {} }, {
            embedded: true,
            doc,
            divinationEnabled: divOn,
            getCareerSummary: () => currentCtx()?.career?.summary ?? null,
            getHomeScore: () => api?.getHomeScore?.(),
            onStateChanged: () => syncTitlesBanner(currentCtx()),
          }),
        );
        syncTitlesBanner(currentCtx());
      } else {
        titlesDrawer.replaceChildren();
        setHidden(titlesDrawer, true);
        setHidden(tablist, false);
        setHidden(tabpanel, false);
        syncTabBarAndPanel(false);
      }
    }

    function syncTabBarAndPanel(focusActiveTab = false) {
      rootWrap.dataset.sagaActiveTab = activeTab;
      for (let i = 0; i < JOURNAL_TABS.length; i++) {
        const spec = JOURNAL_TABS[i];
        const btn = tabButtons[i];
        const isSel = spec.key === activeTab;
        btn.setAttribute('aria-selected', String(isSel));
        btn.tabIndex = isSel ? 0 : -1;
        btn.setAttribute('tabindex', isSel ? '0' : '-1');
        if (isSel) {
          tabpanel.setAttribute('aria-labelledby', spec.id);
          if (focusActiveTab) btn.focus?.({ preventScroll: true });
        }
      }
      tabpanel.replaceChildren();
      const ctx = currentCtx();
      syncTitlesBanner(ctx);
      const rerender = (syncBar = false) => {
        if (syncBar) syncTabBarAndPanel(false);
        else {
          tabpanel.replaceChildren();
          const nextCtx = currentCtx();
          syncTitlesBanner(nextCtx);
          if (activeTab === 'saga') renderSagaTab(tabpanel, nextCtx, rerender);
          else if (activeTab === 'career') renderCareerTab(tabpanel, nextCtx);
          else if (activeTab === 'threads') renderThreadsTab(tabpanel, nextCtx, rerender);
          else renderDailyTab(tabpanel, nextCtx);
        }
      };
      if (activeTab === 'saga') renderSagaTab(tabpanel, ctx, rerender);
      else if (activeTab === 'career') renderCareerTab(tabpanel, ctx);
      else if (activeTab === 'threads') renderThreadsTab(tabpanel, ctx, rerender);
      else renderDailyTab(tabpanel, ctx);
    }

    for (let i = 0; i < JOURNAL_TABS.length; i++) {
      const spec = JOURNAL_TABS[i];
      const btn = setId(mkBtn(doc, 'hq-saga-tab', spec.label, () => {
        if (hasActiveCrisisLock()) return;
        activeTab = spec.key;
        syncTabBarAndPanel(false);
      }), spec.id);
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-controls', 'hq-saga-tabpanel');
      setData(btn, 'sagaTab', spec.key);
      tabButtons.push(btn);
      tablist.append(btn);
    }

    tablist.addEventListener?.('keydown', (e) => {
      if (hasActiveCrisisLock()) return;
      const curIdx = JOURNAL_TABS.findIndex((t) => t.key === activeTab);
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (curIdx + 1) % JOURNAL_TABS.length;
      else if (e.key === 'ArrowLeft') nextIdx = (curIdx + JOURNAL_TABS.length - 1) % JOURNAL_TABS.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = JOURNAL_TABS.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault?.();
        activeTab = JOURNAL_TABS[nextIdx].key;
        syncTabBarAndPanel(true);
      }
    });

    rootWrap.append(titlesBanner, tablist, tabpanel, titlesDrawer);
    if (titlesDrawerOpen) syncTitlesDrawerMode();
    else syncTabBarAndPanel(false);
    return rootWrap;
  }

  function openJournal(initialTab = 'saga') {
    if (disposed || paused || hasActiveCrisisLock()) return;
    const ctx = currentCtx();
    const divOn = isDivinationOn(ctx);
    const body = journalBody(initialTab);
    openInPanel(`📜 Sổ Tay Hành Trình · ${bookLabel(divOn)}`, body);
  }

  function openEncounterModal(questId, mode = 'puzzle') {
    if (disposed || paused || hasActiveCrisisLock()) return;
    const ctx = currentCtx();
    const divOn = isDivinationOn(ctx);
    const qId = MAIN_QUEST_IDS.includes(questId) ? questId : (safeSaga(ctx).activeQuestId || 'm01');
    const quest = QUEST_BY_ID[qId] || QUEST_BY_ID.m01;
    const qText = questText(quest, divOn);
    selectedQuestId = qId;

    const wrap = mk(doc, 'div', 'hq-saga-encounter');
    wrap.dataset.sagaEncounter = qId;
    wrap.dataset.sagaMode = mode;

    const rerenderModal = () => {
      wrap.replaceChildren();
      const freshCtx = currentCtx();
      const freshDiv = isDivinationOn(freshCtx);
      if (mode === 'motto' || (qId === 'm15' && mode !== 'puzzle')) {
        wrap.append(buildMottoInscriptionWidget(freshCtx, freshDiv, rerenderModal));
      }
      if (mode === 'puzzle' && quest.puzzle) {
        const pNode = buildPuzzleWidget(quest, freshCtx, freshDiv, rerenderModal);
        if (pNode) wrap.append(pNode);
      }
      wrap.append(buildQuestDetailCard(quest, freshCtx, freshDiv, rerenderModal));
      const foot = mk(doc, 'div', 'hq-saga-actions');
      foot.append(mkBtn(doc, 'hq-saga-btn', '📜 Mở sổ tay bốn ngăn', () => openJournal('saga')));
      wrap.append(foot);
    };

    rerenderModal();
    openInPanel(`${qId.toUpperCase()} · ${sanitizeDisplayVi(qText.title, divOn)}`, wrap);
  }

  function clearAllTimers() {
    for (const tid of timers) clearTimeout(tid);
    timers.clear();
  }

  function pause() {
    if (paused) return;
    paused = true;
    clearAllTimers();
    setHidden(qtrackEl, true);
    setHidden(wpEdgeEl, true);
    hostRoot?.querySelector?.('.hq-dock.hq-fan')?.classList?.remove?.('open');
  }

  function resume() {
    if (disposed) return;
    paused = false;
    const ctx = typeof getEvalCtx === 'function' ? getEvalCtx() : null;
    if (ctx) {
      updateTracker(ctx, typeof getResolvedWp === 'function' ? getResolvedWp() : lastResolvedWp);
    }
  }

  function dispose() {
    if (disposed) return;
    pause();
    disposed = true;
    try { hudObs?.disconnect?.(); } catch (e) { /* không có observer */ } // dọn bộ đo HUD của khối tạm ở trên
    try { globalThis.removeEventListener?.('resize', placeTut); } catch (e) { /* không có listener */ }
    doc.removeEventListener?.('keydown', onDocKeyDownCapture, true);
    doc.removeEventListener?.('keydown', onDocKeyDownHotkeys, false);
    doc.removeEventListener?.('pointerdown', onPanelGuardCapture, true);
    doc.removeEventListener?.('click', onPanelGuardCapture, true);
    qtrackEl.remove?.();
    wpEdgeEl.remove?.();
    srEl?.remove?.();
    openActMap.clear();
    puzzleDrafts.clear();
    t1PickedClues.clear();
  }

  return {
    openJournal,
    journalBody,
    openEncounterModal,
    updateTracker,
    updateScreenWaypoint,
    announceIfTransitioned,
    navigateTracked,
    pause,
    resume,
    dispose,
  };
}
