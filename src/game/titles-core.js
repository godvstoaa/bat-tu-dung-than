// ============================================================================
//  HỆ THỐNG DANH HIỆU ĐA NHIỆM VỤ — Máy đánh giá thuần, tiến độ & bảo mật VC-037.
//  Không phụ thuộc DOM, WebGL hay state.js; chạy trực tiếp trên trình duyệt,
//  bộ kiểm thử Node và Cloudflare Worker (protocol.js › allowedTitle).
// ============================================================================

import { FEATURES } from './features.js';
import { REALMS, PHAP } from './realm.js';
import { levelOf } from './progress.js';
import {
  DEFAULT_TITLE_ID,
  freshTitlesState,
  titlesState,
  sanitizeTitlesState,
  isTitleUnlocked,
  unlockTitle,
  equipTitle,
  equipTitleId,
  setShowOverhead,
  markTitleSeen,
  markAllTitlesSeen,
  unseenTitleCount,
  recordHomeScoreMax,
} from './titles-state.js';
import {
  TITLE_RARITY,
  TITLE_CATEGORIES,
  CATEGORY_BY_ID,
  TITLES_CATALOG,
  TITLE_BY_ID,
  LEGACY_XP_TITLES,
  EIGHT_HALL_IDS,
  ALL_CAREER_QUEST_IDS,
  cleanTitleText,
  findTitleById,
  findTitleByName,
  titleText,
  categoryText,
} from './titles-data.js';

export {
  DEFAULT_TITLE_ID,
  freshTitlesState,
  titlesState,
  sanitizeTitlesState,
  isTitleUnlocked,
  unlockTitle,
  equipTitle,
  equipTitleId,
  setShowOverhead,
  markTitleSeen,
  markAllTitlesSeen,
  unseenTitleCount,
  recordHomeScoreMax,
  cleanTitleText,
};

const LISTING_TOTAL_COUNT = 292; // khớp estate-core.js › LISTING_COUNT (0..291)
const VALID_CAREER_ID_SET = new Set(ALL_CAREER_QUEST_IDS);
const MAIN_SAGA_IDS = Object.freeze([
  'm01', 'm02', 'm03', 'm04', 'm05',
  'm06', 'm07', 'm08', 'm09', 'm10',
  'm11', 'm12', 'm13', 'm14', 'm15',
]);

const CAREER_BRIDGE_ARC_QUESTS = Object.freeze({
  't3:t3_bep_khoang': Object.freeze(['q01', 'q02', 'q03']),
  't3:t3_bon_xuong': Object.freeze(['q04', 'q05', 'q06', 'q08']),
  't3:t3_ca_dai': Object.freeze(['q07']),
  't3:t3_mua_mua': Object.freeze(['q09', 'q10', 'q11', 'q12', 'q13']),
});

// Chỉ các loại danh hiệu lưu cục bộ (career/store.js), chuỗi/nhật ký trôi theo ngày hoặc mốc tài sản/thiện đức
// đã vĩnh viễn đạt được (nâng Biệt Phủ lên Tiên Phủ, đạt đỉnh phong thủy 75+, tiêu hộ thân Âm Đức)
// mới được dùng cờ unlocked đã lưu trên mây; mọi danh hiệu khác bắt buộc liveMet === true (VC-037).
export const SAVED_UNLOCK_ALLOWED_KINDS = Object.freeze(
  new Set([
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
  ]),
);

function isPlainRecord(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function numOrZero(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function nonNegInt(v) {
  const n = numOrZero(v);
  return n > 0 ? Math.floor(n) : 0;
}

function xpOf(state) {
  if (!isPlainRecord(state)) return 0;
  if (state.xp !== undefined && state.xp !== null) {
    return Math.max(0, numOrZero(state.xp));
  }
  return Math.max(0, numOrZero(state.phucKhi));
}

function validHomeH(h) {
  return Number.isInteger(h) && h >= 0 && h < LISTING_TOTAL_COUNT;
}

function clampPct(current, target, met = false) {
  if (met) return 100;
  if (!(target > 0) || !(current > 0)) return 0;
  return Math.max(0, Math.min(99, Math.round((current / target) * 100)));
}

function buildProgressResult(met, rawCurrent, rawTarget, unit) {
  const target = Math.max(1, Math.floor(numOrZero(rawTarget) || 1));
  const current = met
    ? target
    : Math.max(0, Math.min(target, Math.floor(numOrZero(rawCurrent))));
  const pct = clampPct(current, target, met);
  const progressText = `${current}/${target} ${unit}`;
  return { met: Boolean(met), current, target, pct, progressText };
}

function toTimestamp(now) {
  if (now instanceof Date && !Number.isNaN(now.getTime())) {
    return Math.max(1, Math.floor(now.getTime()));
  }
  if (typeof now === 'number' && Number.isFinite(now) && now >= 1) {
    return Math.floor(now);
  }
  return Date.now();
}

function hasClaimedPrefix(claimedMap, prefix) {
  if (!isPlainRecord(claimedMap)) return false;
  const keys = Object.keys(claimedMap);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (k.startsWith(prefix) && claimedMap[k]) return true;
  }
  return false;
}

function resolveSagaDoneMap(state) {
  const sg = state?.saga;
  if (!isPlainRecord(sg)) return {};
  if (isPlainRecord(sg.done)) return sg.done;
  if (isPlainRecord(sg.completed)) return sg.completed;
  return {};
}

function resolveQuestApproach(doneMap, choicesMap, qId) {
  const entry = doneMap[qId];
  if (!entry) return null;
  if (typeof entry === 'string') return entry;
  if (isPlainRecord(entry) && typeof entry.approach === 'string') return entry.approach;
  if (isPlainRecord(choicesMap) && typeof choicesMap[qId] === 'string') return choicesMap[qId];
  return 'chinh_phap';
}

function resolveRealmIdx(state) {
  if (isPlainRecord(state?.realm)) {
    const idx = state.realm.idx;
    return Number.isInteger(idx) && idx >= 0 && idx < REALMS.length ? idx : 0;
  }
  const rawLv = levelOf(xpOf(state));
  let idx = 0;
  for (let i = 0; i < REALMS.length; i++) {
    if (rawLv >= REALMS[i].min) idx = i;
  }
  return idx;
}

function collectCompletedCareerQuests(state, ctx) {
  const idSet = new Set();
  const addId = (raw) => {
    if (typeof raw !== 'string') return;
    const norm = raw.trim().toLowerCase();
    if (VALID_CAREER_ID_SET.has(norm)) idSet.add(norm);
  };

  const sources = [
    isPlainRecord(ctx?.careerSummary) ? ctx.careerSummary : null,
    isPlainRecord(state?.career) ? state.career : null,
  ];

  let numericMax = 0;
  for (let s = 0; s < sources.length; s++) {
    const src = sources[s];
    if (!src) continue;
    if (Array.isArray(src.completedQuestIds)) {
      for (let i = 0; i < src.completedQuestIds.length; i++) addId(src.completedQuestIds[i]);
    }
    if (isPlainRecord(src.completed)) {
      const cKeys = Object.keys(src.completed);
      for (let i = 0; i < cKeys.length; i++) {
        if (src.completed[cKeys[i]]) addId(cKeys[i]);
      }
    }
    if (Array.isArray(src.chapters)) {
      for (let i = 0; i < src.chapters.length; i++) {
        const ch = src.chapters[i];
        if (ch?.complete && Array.isArray(ch.quests)) {
          for (let j = 0; j < ch.quests.length; j++) addId(ch.quests[j]);
        }
      }
    }
    numericMax = Math.max(
      numericMax,
      nonNegInt(src.totalCompleted),
      nonNegInt(src.doneCount),
    );
  }

  const claimed = state?.saga?.claimed;
  if (isPlainRecord(claimed)) {
    const arcKeys = Object.keys(CAREER_BRIDGE_ARC_QUESTS);
    for (let i = 0; i < arcKeys.length; i++) {
      const ak = arcKeys[i];
      if (claimed[ak]) {
        const qList = CAREER_BRIDGE_ARC_QUESTS[ak];
        for (let j = 0; j < qList.length; j++) idSet.add(qList[j]);
      }
    }
    const cKeys = Object.keys(claimed);
    for (let i = 0; i < cKeys.length; i++) {
      const k = cKeys[i];
      if (k.startsWith('t3:career:') && claimed[k]) {
        const tier = nonNegInt(k.slice('t3:career:'.length));
        if (tier > numericMax) numericMax = tier;
      }
    }
  }

  return {
    idSet,
    totalCount: Math.min(ALL_CAREER_QUEST_IDS.length, Math.max(idSet.size, numericMax)),
  };
}

/**
 * Tương đương 100% với state.js › titleFor(xp), trả về TitleDef bậc gốc theo Phúc Khí.
 */
export function legacyTitleForXp(xp = 0) {
  const safeXp = Math.max(0, numOrZero(xp));
  let chosen = LEGACY_XP_TITLES[0];
  for (let i = 0; i < LEGACY_XP_TITLES.length; i++) {
    const item = LEGACY_XP_TITLES[i];
    if (safeXp >= item.xpMin) chosen = item;
  }
  return chosen;
}

/**
 * Đánh giá thuần trạng thái đạt được và tiến độ hiển thị của một danh hiệu (không mutate state).
 */
export function checkTitleProgress(defOrId, state, ctx = {}) {
  const def = typeof defOrId === 'string' ? findTitleById(defOrId) : defOrId;
  if (!def || !isPlainRecord(def.rule)) {
    return buildProgressResult(false, 0, 1, 'mốc');
  }

  const s = isPlainRecord(state) ? state : {};
  const rule = def.rule;
  const achMap = isPlainRecord(s.achievements) ? s.achievements : {};

  switch (rule.kind) {
    case 'xp': {
      const min = Math.max(0, nonNegInt(rule.min));
      if (min <= 0) return buildProgressResult(true, 1, 1, 'mốc');
      const curXp = Math.floor(xpOf(s));
      return buildProgressResult(curXp >= min, curXp, min, 'điểm');
    }

    case 'saga_quests': {
      const ids = Array.isArray(rule.ids) ? rule.ids : [];
      const doneMap = resolveSagaDoneMap(s);
      let count = 0;
      for (let i = 0; i < ids.length; i++) {
        if (doneMap[ids[i]]) count += 1;
      }
      return buildProgressResult(ids.length > 0 && count >= ids.length, count, ids.length || 1, 'mốc');
    }

    case 'saga_inscription': {
      const threads = s.saga?.threads;
      const flags = s.saga?.flags;
      const hasInscription = typeof threads?.inscription === 'string' && threads.inscription.trim().length > 0;
      const hasMotto = typeof threads?.motto === 'string' && threads.motto.trim().length > 0;
      const met = Boolean(hasInscription || hasMotto || flags?.m15_motto_set);
      return buildProgressResult(met, met ? 1 : 0, 1, 'mốc');
    }

    case 'saga_approach': {
      const target = Math.max(1, nonNegInt(rule.min) || 5);
      const doneMap = resolveSagaDoneMap(s);
      const choicesMap = s.saga?.choices;
      let count = 0;
      for (let i = 0; i < MAIN_SAGA_IDS.length; i++) {
        const qId = MAIN_SAGA_IDS[i];
        if (!doneMap[qId]) continue;
        if (resolveQuestApproach(doneMap, choicesMap, qId) === rule.approach) {
          count += 1;
        }
      }
      return buildProgressResult(count >= target, count, target, 'mốc');
    }

    case 'saga_thread': {
      const claimed = s.saga?.claimed;
      let met = false;
      if (rule.thread === 't1') {
        met = Boolean(
          s.saga?.daily?.followupDone
          || s.saga?.threads?.followup?.done
          || hasClaimedPrefix(claimed, 't1:'),
        );
      } else if (rule.thread === 't2') {
        met = hasClaimedPrefix(claimed, 't2:');
      } else if (rule.thread === 't4_tea') {
        met = hasClaimedPrefix(claimed, 't4_tea:');
      }
      return buildProgressResult(met, met ? 1 : 0, 1, 'mốc');
    }

    case 'career_count': {
      const target = Math.max(1, nonNegInt(rule.min) || 1);
      const { totalCount } = collectCompletedCareerQuests(s, ctx);
      return buildProgressResult(totalCount >= target, totalCount, target, 'đơn');
    }

    case 'career_quests': {
      const ids = Array.isArray(rule.ids) ? rule.ids : [];
      const { idSet } = collectCompletedCareerQuests(s, ctx);
      let count = 0;
      for (let i = 0; i < ids.length; i++) {
        if (idSet.has(ids[i])) count += 1;
      }
      return buildProgressResult(ids.length > 0 && count >= ids.length, count, ids.length || 1, 'đơn');
    }

    case 'tutorial_done': {
      const tut = isPlainRecord(s.tutorial) ? s.tutorial : null;
      const stepVal = nonNegInt(tut?.step);
      const gotLen = Array.isArray(tut?.got) ? tut.got.length : 0;
      const met = Boolean(tut?.done === true || stepVal >= 8);
      return buildProgressResult(met, Math.max(stepVal, gotLen), 8, 'mốc');
    }

    case 'daily_tasks_once': {
      const got = isPlainRecord(s.daily?.got) ? s.daily.got : {};
      const dailyCases = Array.isArray(s.daily?.cases) ? s.daily.cases.length : 0;
      const met = Boolean(
        got.tasksBonus
        || nonNegInt(s.streak?.count) >= 1
        || achMap.streak3
        || achMap.streak7,
      );
      const partial = (got.lich ? 1 : 0) + (got.huong ? 1 : 0) + (dailyCases >= 1 ? 1 : 0);
      return buildProgressResult(met, met ? 3 : Math.min(2, partial), 3, 'mốc');
    }

    case 'streak': {
      const target = Math.max(1, nonNegInt(rule.min) || 3);
      // Coerce mọi toán hạng sang số hữu hạn >= 0 để không bao giờ sinh NaN khi wardrobe/life === null
      const bestStreak = Math.max(
        nonNegInt(s.streak?.count),
        nonNegInt(s.wardrobe?.checkin?.bestStreak),
        nonNegInt(s.wardrobe?.checkin?.streak),
        nonNegInt(s.life?.amduc?.streak),
      );
      const achMet = (target <= 3 && Boolean(achMap.streak3 || achMap.streak7))
        || (target <= 7 && Boolean(achMap.streak7));
      const met = bestStreak >= target || achMet;
      return buildProgressResult(met, bestStreak, target, 'ngày');
    }

    case 'courtyard_cases': {
      const target = Math.max(1, nonNegInt(rule.min) || 1);
      let npcCases = 0;
      if (Array.isArray(s.caseLog)) {
        for (let i = 0; i < s.caseLog.length; i++) {
          if (s.caseLog[i]?.kind === 'npc') npcCases += 1;
        }
      }
      const dailyCases = Array.isArray(s.daily?.cases) ? s.daily.cases.length : 0;
      const count = Math.max(npcCases, dailyCases);
      return buildProgressResult(count >= target, count, target, 'án');
    }

    case 'total_cases': {
      const target = Math.max(1, nonNegInt(rule.min) || 10);
      const count = Array.isArray(s.caseLog) ? s.caseLog.length : 0;
      return buildProgressResult(count >= target, count, target, 'án');
    }

    case 'halls_mastery': {
      const target = Math.max(1, nonNegInt(rule.minHalls) || EIGHT_HALL_IDS.length);
      const minScore = numOrZero(rule.minScore) || 0.6;
      const deskLog = isPlainRecord(s.deskLog) ? s.deskLog : {};
      let count = 0;
      for (let i = 0; i < EIGHT_HALL_IDS.length; i++) {
        const arr = deskLog[EIGHT_HALL_IDS[i]];
        if (Array.isArray(arr) && arr.some((v) => typeof v === 'number' && Number.isFinite(v) && v >= minScore)) {
          count += 1;
        }
      }
      return buildProgressResult(count >= target, count, target, 'sảnh');
    }

    case 'classical_passed': {
      const target = Math.max(1, nonNegInt(rule.min) || 3);
      const classical = isPlainRecord(s.classical) ? s.classical : {};
      const vals = Object.values(classical);
      let count = 0;
      for (let i = 0; i < vals.length; i++) {
        const v = vals[i];
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0.6 && v <= 1) {
          count += 1;
        }
      }
      const achMet = Boolean(rule.achId && achMap[rule.achId]);
      return buildProgressResult(count >= target || achMet, count, target, 'bộ');
    }

    case 'fate_once': {
      const fate = isPlainRecord(s.life?.fate) ? s.life.fate : null;
      const hasDone = typeof fate?.done === 'string' ? fate.done.trim().length > 0 : Boolean(fate?.done);
      const met = Boolean(
        hasDone
        || nonNegInt(fate?.streak) >= 1
        || fate?.everPerk
        || fate?.perk
        || hasClaimedPrefix(s.saga?.claimed, 't4_fate:'),
      );
      return buildProgressResult(met, met ? 1 : 0, 1, 'mốc');
    }

    case 'fate_streak_7': {
      const fate = isPlainRecord(s.life?.fate) ? s.life.fate : null;
      const streak = nonNegInt(fate?.streak);
      const met = Boolean(fate?.everPerk || fate?.perk || streak >= 7);
      return buildProgressResult(met, streak, 7, 'ngày');
    }

    case 'earned_dong': {
      const target = Math.max(1, nonNegInt(rule.min) || 50);
      const earned = Math.max(0, numOrZero(s.life?.earned));
      const achMet = Boolean(rule.achId && achMap[rule.achId]);
      return buildProgressResult(earned >= target || achMet, Math.floor(earned), target, 'điểm');
    }

    case 'guild_shifts': {
      const target = Math.max(1, nonNegInt(rule.min) || 3);
      const shifts = Math.max(
        nonNegInt(s.saga?.guildSnap?.shifts),
        nonNegInt(s.saga?.guild?.shifts),
        nonNegInt(ctx?.guildShifts),
      );
      return buildProgressResult(shifts >= target, shifts, target, 'ca');
    }

    case 'amduc': {
      const minScore = Math.max(1, nonNegInt(rule.minScore) || 15);
      const minStreak = Math.max(1, nonNegInt(rule.minStreak) || 8);
      const amduc = isPlainRecord(s.life?.amduc) ? s.life.amduc : null;
      const score = Math.max(0, numOrZero(amduc?.score));
      const streak = nonNegInt(amduc?.streak);
      // Cả hai bậc (#41 & #42) đều giữ quyền mở sau khi amduc.trySave() tiêu lượt hộ thân (score/streak về 0, usedSave = true)
      const savedFlag = Boolean(amduc?.saveReady || amduc?.usedSave);
      const met = score >= minScore || streak >= minStreak || savedFlag;
      if (met) {
        return buildProgressResult(true, minScore, minScore, 'điểm');
      }
      const scoreRatio = score / minScore;
      const streakRatio = streak / minStreak;
      if (streakRatio > scoreRatio) {
        return buildProgressResult(false, streak, minStreak, 'ngày');
      }
      return buildProgressResult(false, Math.floor(score), minScore, 'điểm');
    }

    case 'home_own': {
      const met = validHomeH(s.home?.own?.h) || Boolean(rule.achId && achMap[rule.achId]);
      return buildProgressResult(met, met ? 1 : 0, 1, 'mốc');
    }

    case 'home_fengshui': {
      const target = Math.max(1, nonNegInt(rule.minScore) || 75);
      const owns = validHomeH(s.home?.own?.h);
      const savedMax = sanitizeTitlesState(s.titles).homeScoreMax;
      const liveScore = typeof ctx?.homeScore === 'number' && Number.isFinite(ctx.homeScore)
        ? Math.max(0, Math.min(100, Math.round(ctx.homeScore)))
        : 0;
      const best = owns ? Math.max(savedMax, liveScore) : 0;
      return buildProgressResult(owns && best >= target, best, target, 'điểm');
    }

    case 'estate_range': {
      const h = s.home?.own?.h;
      const minH = nonNegInt(rule.minH);
      const maxH = nonNegInt(rule.maxH);
      const met = validHomeH(h) && h >= minH && h <= maxH;
      return buildProgressResult(met, met ? 1 : 0, 1, 'mốc');
    }

    case 'realm': {
      const target = Math.max(1, nonNegInt(rule.minIdx) || 1);
      const rIdx = resolveRealmIdx(s);
      const achMet = Boolean(rule.achId && achMap[rule.achId]);
      return buildProgressResult(rIdx >= target || achMet, rIdx, target, 'mốc');
    }

    case 'phap_mastery': {
      const minTier = Math.max(1, nonNegInt(rule.minTier) || 3);
      const target = Math.max(1, nonNegInt(rule.minCount) || 3);
      const phapMap = isPlainRecord(s.phap) ? s.phap : {};
      let count = 0;
      for (let i = 0; i < PHAP.length; i++) {
        const tier = phapMap[PHAP[i].id];
        if (Number.isInteger(tier) && tier >= minTier && tier <= 3) {
          count += 1;
        }
      }
      return buildProgressResult(count >= target, count, target, 'môn');
    }

    case 'incarnation': {
      const target = Math.max(1, nonNegInt(rule.min) || 1);
      const incCount = isPlainRecord(s.incarnation) ? nonNegInt(s.incarnation.n) : 0;
      const achMet = Boolean(rule.achId && achMap[rule.achId]);
      return buildProgressResult(incCount >= target || achMet, incCount, target, 'mốc');
    }

    case 'ascended': {
      const target = Math.max(1, nonNegInt(rule.min) || 1);
      const ascCount = isPlainRecord(s.ascended) ? nonNegInt(s.ascended.count) : 0;
      const achMet = Boolean(rule.achId && achMap[rule.achId]);
      return buildProgressResult(ascCount >= target || achMet, ascCount, target, 'mốc');
    }

    default:
      return buildProgressResult(false, 0, 1, 'mốc');
  }
}

function resolveDivOn(ctx) {
  if (ctx?.divinationEnabled !== undefined) return Boolean(ctx.divinationEnabled);
  if (ctx?.divination !== undefined) return Boolean(ctx.divination);
  return Boolean(FEATURES.divination);
}

/**
 * Quét toàn bộ danh mục, mở khóa các danh hiệu mới đạt điều kiện và trả mảng thông báo (idempotent).
 */
export function evaluateTitles(state, ctx = {}) {
  if (!isPlainRecord(state)) return [];

  state.titles = sanitizeTitlesState(state.titles);

  if (typeof ctx?.homeScore === 'number' && Number.isFinite(ctx.homeScore) && validHomeH(state.home?.own?.h)) {
    recordHomeScoreMax(state, ctx.homeScore);
  }

  const ts = titlesState(state);
  const divOn = resolveDivOn(ctx);
  const stamp = toTimestamp(ctx?.now);
  const newly = [];

  for (let i = 0; i < TITLES_CATALOG.length; i++) {
    const def = TITLES_CATALOG[i];
    if (ts.unlocked[def.id] >= 1) continue;
    const prog = checkTitleProgress(def, state, ctx);
    if (!prog.met) continue;
    if (unlockTitle(state, def.id, stamp)) {
      const txt = titleText(def, divOn);
      const rar = TITLE_RARITY[def.rarity] || TITLE_RARITY[1];
      newly.push({
        id: def.id,
        name: txt.name,
        desc: txt.desc,
        icon: def.icon,
        rarity: def.rarity,
        rarityName: rar.name,
        color: rar.color,
        category: def.category,
      });
    }
  }

  return newly;
}

function isDefAvailable(def, ts, xp) {
  if (def.id === DEFAULT_TITLE_ID) return true;
  if (Object.prototype.hasOwnProperty.call(ts.unlocked, def.id) && ts.unlocked[def.id] >= 1) {
    return true;
  }
  if (def.isLegacyXp && xp >= def.xpMin) return true;
  return false;
}

/**
 * Thuần đọc (không mutate state): trả danh hiệu đang hiển thị thực tế của người chơi.
 * Khi chưa cố định (equipped === null) hoặc mã cố định không khả dụng, tự động rơi về titleFor(xp).
 */
export function activeTitle(state, ctx = {}) {
  const ts = sanitizeTitlesState(state?.titles);
  const xp = xpOf(state);
  const divOn = resolveDivOn(ctx);

  let chosen = legacyTitleForXp(xp);
  let isAuto = true;

  if (ts.equipped && Object.prototype.hasOwnProperty.call(TITLE_BY_ID, ts.equipped)) {
    const pinnedDef = TITLE_BY_ID[ts.equipped];
    if (isDefAvailable(pinnedDef, ts, xp)) {
      chosen = pinnedDef;
      isAuto = false;
    }
  }

  const txt = titleText(chosen, divOn);
  const rar = TITLE_RARITY[chosen.rarity] || TITLE_RARITY[1];

  return {
    id: chosen.id,
    name: txt.name,
    wireName: txt.name,
    icon: chosen.icon,
    rarity: chosen.rarity,
    rarityName: rar.name,
    color: rar.color,
    category: chosen.category,
    isAuto,
    showOverhead: ts.showOverhead,
  };
}

/**
 * Thuần đọc (không mutate state): dựng toàn bộ mô hình hiển thị Đài Danh Hiệu & tiến độ 8 nhóm.
 */
export function listTitlesWithProgress(state, ctx = {}) {
  const ts = sanitizeTitlesState(state?.titles);
  const xp = xpOf(state);
  const divOn = resolveDivOn(ctx);

  const active = activeTitle(state, ctx);
  const catStats = new Map();
  for (let i = 0; i < TITLE_CATEGORIES.length; i++) {
    catStats.set(TITLE_CATEGORIES[i].id, { unlockedCount: 0, totalCount: 0 });
  }

  let unlockedCount = 0;
  let unseenCount = 0;
  const items = [];

  for (let i = 0; i < TITLES_CATALOG.length; i++) {
    const def = TITLES_CATALOG[i];
    const prog = checkTitleProgress(def, state, ctx);
    const unlockedStamp = Object.prototype.hasOwnProperty.call(ts.unlocked, def.id)
      ? ts.unlocked[def.id]
      : 0;
    const unlocked = isDefAvailable(def, ts, xp);
    const unlockedAt = unlockedStamp >= 1 ? unlockedStamp : (unlocked ? 1 : null);
    const seen = unlockedStamp >= 1
      ? Boolean(ts.seen[def.id])
      : true;

    if (unlocked) {
      unlockedCount += 1;
      if (!seen) unseenCount += 1;
    }

    const stat = catStats.get(def.category);
    if (stat) {
      stat.totalCount += 1;
      if (unlocked) stat.unlockedCount += 1;
    }

    const txt = titleText(def, divOn);
    const catDef = CATEGORY_BY_ID[def.category];
    const catTxt = categoryText(catDef, divOn);
    const rar = TITLE_RARITY[def.rarity] || TITLE_RARITY[1];

    let current = prog.current;
    let pct = prog.pct;
    let progressText = prog.progressText;
    if (unlocked && !prog.met) {
      const unitPart = prog.progressText.split(' ').slice(1).join(' ');
      current = prog.target;
      pct = 100;
      progressText = unitPart ? `${prog.target}/${prog.target} ${unitPart}` : `${prog.target}/${prog.target}`;
    }

    items.push({
      id: def.id,
      category: def.category,
      categoryName: catTxt.name,
      name: txt.name,
      desc: txt.desc,
      hint: txt.hint,
      icon: def.icon,
      rarity: def.rarity,
      rarityName: rar.name,
      color: rar.color,
      priority: def.priority,
      unlocked,
      unlockedAt,
      seen,
      isEquipped: active.id === def.id,
      isPinned: ts.equipped === def.id,
      current,
      target: prog.target,
      pct,
      progressText,
    });
  }

  const categories = TITLE_CATEGORIES.map((cat) => {
    const catTxt = categoryText(cat, divOn);
    const stat = catStats.get(cat.id) || { unlockedCount: 0, totalCount: 0 };
    return {
      id: cat.id,
      icon: cat.icon,
      name: catTxt.name,
      desc: catTxt.desc,
      unlockedCount: stat.unlockedCount,
      totalCount: stat.totalCount,
    };
  });

  return {
    active,
    equippedId: ts.equipped,
    showOverhead: ts.showOverhead,
    unlockedCount,
    totalCount: TITLES_CATALOG.length,
    unseenCount,
    categories,
    items,
  };
}

/**
 * Xác thực danh hiệu phía máy chủ theo chuẩn bảo mật VC-037 (dùng cho protocol.js › allowedTitle).
 */
export function serverVerifyTitle(titleName, xpOrSave = null) {
  const cleaned = cleanTitleText(titleName);
  const def = cleaned ? findTitleByName(cleaned) : null;

  // Nhánh A: Khách chưa đăng nhập hoặc kiểm thử giao thức truyền null/undefined
  // Chặn toàn bộ 49 danh hiệu ngoài 5 bậc gốc để không thể giả mạo danh hiệu hiếm khi không có tài khoản
  if (xpOrSave == null) {
    if (!def) return 'Khách Vãng Lai';
    return def.isLegacyXp ? cleaned : 'Khách Vãng Lai';
  }

  // Nhánh B: Chữ ký cũ truyền trực tiếp số xp (allowedTitle(title, 120))
  if (typeof xpOrSave === 'number') {
    const xp = Math.max(0, Number.isFinite(xpOrSave) ? xpOrSave : 0);
    const fallback = legacyTitleForXp(xp).name;
    if (!def || def.rule.kind !== 'xp') return fallback;
    return xp >= def.rule.min ? cleaned : fallback;
  }

  // Nhánh C: Tài khoản đã đăng nhập { xp, save } từ TownShard.ownedOf(uid) (hoặc truyền thẳng save)
  if (!isPlainRecord(xpOrSave)) {
    return 'Khách Vãng Lai';
  }

  const isWrapper = Object.prototype.hasOwnProperty.call(xpOrSave, 'save')
    || Object.prototype.hasOwnProperty.call(xpOrSave, 'owned');
  const save = isWrapper
    ? (isPlainRecord(xpOrSave.save) ? xpOrSave.save : null)
    : xpOrSave;

  const xp = Math.max(0, numOrZero(xpOrSave.xp ?? save?.xp ?? save?.phucKhi));
  const fallback = legacyTitleForXp(xp).name;

  if (!def) return fallback;
  if (def.rule.kind === 'xp') return xp >= def.rule.min ? cleaned : fallback;
  if (!save) return fallback;

  const liveMet = checkTitleProgress(def, save, { divinationEnabled: true }).met;
  if (liveMet) return cleaned;

  if (SAVED_UNLOCK_ALLOWED_KINDS.has(def.rule.kind)) {
    const ts = sanitizeTitlesState(save.titles);
    if (Object.prototype.hasOwnProperty.call(ts.unlocked, def.id) && ts.unlocked[def.id] >= 1) {
      return cleaned;
    }
  }

  return fallback;
}
