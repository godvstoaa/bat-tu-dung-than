// ============================================================================
//  HÀNH TRÌNH LIÊN HOÀN — Máy đánh giá thuần, giải câu đố Hạng S+ & điều phối tiến trình.
//  Thuần ESM, chạy trực tiếp trong Node (0 phụ thuộc giao diện hay dựng hình 3D).
// ============================================================================

import { Solar } from 'lunar-javascript';
import { DONG } from './coins.js';
import { lampState, todayStr, deskMastery } from './state.js';
import { suiYear } from './thaitue.js';
import { adLevel, ngLevel } from './huyenhoc.js';
import { REALMS, PHAP } from './realm.js';
import { levelOf } from './progress.js';
import { realmIdxMirror } from './goals.js';
import { scoreHome } from './homefs.js';
import { makeStory } from './story-gen.js';
import { questFor, spotFor, inHours } from './fatequest.js';
import { guaById } from './batquai.js';
import {
  crisisCheck,
  crisisReply,
  setCrisisFlag,
  CRISIS_B_STRIP,
} from '../engine/crisis.js';

import {
  SAGA_PK_MAX,
  SAGA_DONG_MAX,
  SAGA_DAILY_PK_CAP,
  SAGA_MOTTO_MAX,
  SAGA_INSCRIPTION_MAX,
  SAGA_MAX_CLAIMED,
  MAIN_QUEST_IDS,
  VALID_APPROACHES,
  VALID_TRACK_KINDS,
  STEP_BASE_KEYS,
  isIsoDateStr,
  isSafeSagaKey,
  cleanMotto,
  formatElementVi,
  normalizeStepSnapshot,
  freshSagaState,
  sanitizeSaga,
  sagaState,
  claimSagaKey,
  sanitizeFollowup,
  ensureStepBase,
  setSagaFlag,
  markSagaInspected,
  setSagaPerk,
  consumeSagaPerk,
  selectSagaApproach,
  recordQuestCompletion,
  latchSitSeconds,
  addMeditateSeconds,
} from './saga-state.js';

import {
  ACTS,
  MAIN_QUESTS,
  QUEST_BY_ID,
  APPROACH_META,
  SAGA_PERK_META,
  CAREER_BRIDGE_ARCS,
  CLIENT_FOLLOWUP_TEMPLATES,
  SOLAR_TERMS_VI,
  TEA_HOUSE_LEADS,
  questText,
  tienPhuForYong,
  followupForStoryTag,
} from './saga-data.js';

export {
  freshSagaState,
  sanitizeSaga,
  sagaState,
  cleanMotto,
  formatElementVi,
  ensureStepBase,
  setSagaFlag,
  markSagaInspected,
  setSagaPerk,
  consumeSagaPerk,
  selectSagaApproach,
  recordQuestCompletion,
  latchSitSeconds,
  addMeditateSeconds,
};

const CLIENT_HALL_IDS = new Set([
  'dieuhau',
  'duongtrach',
  'cachcuc',
  'hophon',
  'trach',
  'tuvi',
  'tuongphap',
]);

const HANZI_WX_BY_VI = Object.freeze({
  'Mộc': '\u6728',
  'Hỏa': '\u706b',
  'Thổ': '\u571f',
  'Kim': '\u91d1',
  'Thủy': '\u6c34',
});

const KEY_BY_VI = Object.freeze({
  'Mộc': 'Moc',
  'Hỏa': 'Hoa',
  'Thổ': 'Tho',
  'Kim': 'Kim',
  'Thủy': 'Thuy',
});

const HOUR_RANGE_VI = Object.freeze({
  'Thủy': 'giờ Hợi – Tý (21 đến 1 giờ)',
  'Hỏa': 'giờ Tỵ – Ngọ (9 đến 13 giờ)',
  'Mộc': 'giờ Dần – Mão (3 đến 7 giờ)',
  'Kim': 'giờ Thân – Dậu (15 đến 19 giờ)',
  'Thổ': 'giờ Thìn · Tuất · Sửu · Mùi',
});

const SOLAR_TERM_INDEX_BY_CODE = Object.freeze({
  '\u5c0f\u5bd2': 0, '\u5927\u5bd2': 1, '\u7acb\u6625': 2, '\u96e8\u6c34': 3,
  '\u60ca\u86f0': 4, '\u9a5a\u87c4': 4, '\u6625\u5206': 5, '\u6e05\u660e': 6,
  '\u8c37\u96e8': 7, '\u7a40\u96e8': 7, '\u7acb\u590f': 8, '\u5c0f\u6ee1': 9,
  '\u5c0f\u6eff': 9, '\u8292\u79cd': 10, '\u8292\u7a2e': 10, '\u590f\u81f3': 11,
  '\u5c0f\u6691': 12, '\u5927\u6691': 13, '\u7acb\u79cb': 14, '\u5904\u6691': 15,
  '\u8655\u6691': 15, '\u767d\u9732': 16, '\u79cb\u5206': 17, '\u5bd2\u9732': 18,
  '\u971c\u964d': 19, '\u7acb\u51ac': 20, '\u5c0f\u96ea': 21, '\u5927\u96ea': 22,
  '\u51ac\u81f3': 23,
});

function sortKeysAsc(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function rebuildSortedMap(obj) {
  const out = {};
  for (const k of Object.keys(obj || {}).sort(sortKeysAsc)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = obj[k];
  }
  return out;
}

function toDateObj(now) {
  if (now instanceof Date && !Number.isNaN(now.getTime())) return now;
  if (typeof now === 'number' && Number.isFinite(now)) return new Date(now);
  if (typeof now === 'string' && now.trim()) {
    const parsed = new Date(now.length === 10 ? `${now}T12:00:00` : now);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function hash32(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function extractCareerInfo(careerSummary, state) {
  const src = careerSummary && typeof careerSummary === 'object'
    ? careerSummary
    : state?.career && typeof state.career === 'object'
      ? state.career
      : null;

  const idSet = new Set();
  if (Array.isArray(src?.completedQuestIds)) {
    for (const id of src.completedQuestIds) if (typeof id === 'string') idSet.add(id);
  }
  if (src?.completed && typeof src.completed === 'object' && !Array.isArray(src.completed)) {
    for (const id of Object.keys(src.completed)) idSet.add(id);
  }
  if (Array.isArray(src?.chapters)) {
    for (const ch of src.chapters) {
      if (ch?.complete && Array.isArray(ch.quests)) {
        for (const qId of ch.quests) idSet.add(qId);
      }
    }
  }

  const outcomeSet = new Set();
  const rawOutcomes = Array.isArray(src?.outcomes)
    ? src.outcomes
    : Array.isArray(src?.world?.outcomes)
      ? src.world.outcomes
      : [];
  for (const item of rawOutcomes) {
    if (typeof item === 'string') outcomeSet.add(item);
    else if (item && typeof item.key === 'string') outcomeSet.add(item.key);
  }

  const completedIds = Array.from(idSet).sort(sortKeysAsc);
  return {
    completedIds,
    outcomes: Array.from(outcomeSet).sort(sortKeysAsc),
    totalDone: Math.max(completedIds.length, Math.floor(Number(src?.doneCount) || 0)),
    summary: careerSummary || null,
  };
}

export function scoreVillaSandboxPlan(picks = {}) {
  const items = [];
  if (picks.altar === 'tua_vach_sau') items.push({ i: 'ban_tho', x: 0, z: -3.5, r: 0 });
  else if (picks.altar === 'doi_thang_cua') items.push({ i: 'ban_tho', x: 0, z: -1.5, r: 0 });
  else if (picks.altar === 'quay_lung_cua') items.push({ i: 'ban_tho', x: 0, z: -2.0, r: 2 });

  if (picks.bed === 'ke_sat_tuong_dong') items.push({ i: 'giuong', x: 2.8, z: -1.5, r: 1 });
  else if (picks.bed === 'ke_sat_tuong_tay') items.push({ i: 'giuong', x: -2.8, z: -1.5, r: 3 });
  else if (picks.bed === 'doi_thang_cua') items.push({ i: 'giuong', x: 0, z: 0, r: 0 });

  if (picks.mingtang === 'binh_phong_be_ca_bac') {
    items.push(
      { i: 'binh_phong', x: 0, z: 2.5, r: 0 },
      { i: 'an_thu', x: -2.8, z: 1.5, r: 0 },
      { i: 'be_ca', x: 0, z: -2.4, r: 0 },
      { i: 'chau_truc', x: 3.2, z: 0, r: 0 },
      { i: 'den_long_vang', x: 0.2, z: 3.3, r: 0 },
    );
  } else if (picks.mingtang === 'an_thu_cay_dong_den_nam') {
    items.push(
      { i: 'an_thu', x: -2.8, z: 1.5, r: 0 },
      { i: 'be_ca', x: 2.8, z: 0.2, r: 0 },
      { i: 'chau_truc', x: 2.4, z: 2.4, r: 0 },
      { i: 'den_long_vang', x: 0, z: 3.3, r: 0 },
    );
  } else if (picks.mingtang === 'chan_giua_minh_duong') {
    items.push(
      { i: 'tu_hoa', x: 0, z: 0, r: 0 },
      { i: 'be_ca', x: 0, z: 2.8, r: 0 },
    );
  }

  return scoreHome({ room: { w: 8, d: 8 }, items, yong: null, wardWx: null, fry: 0 }).score;
}

export function captureStepSnapshot(state, careerSummary = null) {
  const s = state && typeof state === 'object' ? state : {};
  const career = extractCareerInfo(careerSummary, s);
  const caseLogLen = Array.isArray(s.caseLog) ? s.caseLog.length : 0;
  const dailyCasesLen = Array.isArray(s.daily?.cases) ? s.daily.cases.length : 0;
  const dailyDesksLen = Array.isArray(s.daily?.desks) ? s.daily.desks.length : 0;
  const deskLogTotal = s.deskLog && typeof s.deskLog === 'object'
    ? Object.values(s.deskLog).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0)
    : 0;
  const classicalCount = s.classical && typeof s.classical === 'object'
    ? Object.values(s.classical).filter((v) => typeof v === 'number' && v >= 0.6).length
    : 0;
  const charityExtra = (Number(s.saga?.flags?.charityCount) || 0) * 0.5;
  const amducRaw = Math.max(0, Number(s.life?.amduc?.score) || 0);

  return normalizeStepSnapshot({
    boatTrips: Number(s.life?.boatTrips ?? s.flags?.boatTrips ?? s.saga?.flags?.boatTrips ?? 0) || 0,
    casesTotal: Math.max(caseLogLen, dailyCasesLen + dailyDesksLen),
    classicalCount,
    craftCount: career.totalDone + Math.max(0, Number(s.life?.craftCount ?? s.home?.craftedCount ?? 0) || 0),
    deskCount: Math.max(deskLogTotal, dailyDesksLen),
    earnedDong: Math.max(0, Number(s.life?.earned) || 0),
    meritScore: amducRaw + charityExtra,
    mineCount: Number(s.life?.mineCount ?? s.life?.mined ?? s.law?.sentence?.mined ?? s.saga?.flags?.mineCount ?? 0) || 0,
    sitTotalSecs: Number(s.saga?.sitProgress?.totalSecs) || 0,
    spentDong: Math.max(0, Number(s.life?.spent) || 0),
    teaMin: Number(s.tea?.totalMin) || 0,
    waterCarries: Number(s.life?.waterCarries ?? s.life?.carries ?? s.saga?.flags?.waterCarries ?? 0) || 0,
  });
}

export function activateQuestIfNeeded(state, careerSummary = null, today = undefined) {
  const safeToday = isIsoDateStr(today) ? today : todayStr(new Date());
  const sg = sagaState(state, safeToday);
  const activeId = sg.activeQuestId;
  if (!activeId) return null;
  if (!sg.stepBase[activeId]) {
    ensureStepBase(state, activeId, captureStepSnapshot(state, careerSummary), safeToday);
  }
  return activeId;
}

function readSagaNonMutating(state, today) {
  const raw = state?.saga;
  if (!raw || typeof raw !== 'object') return freshSagaState(today);
  const clean = sanitizeSaga(raw, today) || freshSagaState(today);
  if (clean.daily.date !== today) {
    return {
      ...clean,
      daily: { date: today, followupDone: false, pkGain: 0, teaFreeUsed: false },
    };
  }
  return clean;
}

function isServingSentenceNonMutating(state, nowMs) {
  const sen = state?.law?.sentence;
  if (!sen || typeof sen !== 'object') return false;
  if (sen.kind === 'jail') return nowMs < (Number(sen.until) || 0);
  if (sen.kind === 'mine') return (Number(sen.mined) || 0) < (Number(sen.quota) || 0);
  if (sen.kind === 'perma') return true;
  return false;
}

function resolveSolarTermVi(nowDate) {
  try {
    const solar = Solar.fromYmd(nowDate.getFullYear(), nowDate.getMonth() + 1, nowDate.getDate());
    const jq = solar.getLunar().getPrevJieQi(true);
    const name = jq?.getName?.() || '';
    const idx = SOLAR_TERM_INDEX_BY_CODE[name];
    if (Number.isInteger(idx) && SOLAR_TERMS_VI[idx]) return SOLAR_TERMS_VI[idx];
  } catch (_) {
    // Fallback theo tháng dương lịch nếu thiếu lịch tiết khí
  }
  const fallbackIdx = ((nowDate.getMonth() * 2) + (nowDate.getDate() >= 19 ? 1 : 0)) % 24;
  return SOLAR_TERMS_VI[fallbackIdx];
}

export function buildEvalContext({
  state = {},
  careerSummary = null,
  playerWorld = { x: 3, y: 0, z: 43 },
  curRoomKey = null,
  activeStation2D = null,
  inHeaven = false,
  flying = false,
  canFly = false,
  waterWalking = false,
  aboardBoat = null,
  is3D = true,
  divinationEnabled = true,
  online = true,
  now = new Date(),
  fatePid = 'local',
} = {}) {
  const s = state && typeof state === 'object' ? state : {};
  const nowDate = toDateObj(now);
  const today = todayStr(nowDate);
  const sg = readSagaNonMutating(s, today);
  const career = extractCareerInfo(careerSummary, s);
  const currentSnap = captureStepSnapshot(s, careerSummary);

  const rawLevel = levelOf(Math.max(0, Number(s.xp) || 0));
  const realmIdx = realmIdxMirror(s);
  const effLv = Math.min(rawLevel, REALMS[realmIdx]?.max ?? rawLevel);

  const phapTiers = {};
  let phapCount = 0;
  for (const p of PHAP) {
    const t = Number.isInteger(s.phap?.[p.id]) ? Math.max(0, Math.min(3, s.phap[p.id])) : 0;
    phapTiers[p.id] = t;
    if (t >= 1) phapCount += 1;
  }

  const yongRaw = s.incarnation?.chart?.yong?.primary
    || s.player?.yong?.primary
    || s.player?.wx
    || null;
  const yongElementVi = formatElementVi(yongRaw);
  const yongKey = KEY_BY_VI[yongElementVi] || 'Tho';
  const tienPhu = tienPhuForYong(yongRaw);

  const walletXu = Math.max(0, Math.floor(Number(s.life?.xu) || 0));
  const walletDong = Math.floor(walletXu / DONG);
  const bankDong = Math.floor(Math.max(0, Number(s.life?.bank) || 0) / DONG);
  const debtDong = Math.max(0, Number(s.life?.debt) || 0);
  const full = Number.isFinite(Number(s.life?.full)) ? Number(s.life.full) : 80;
  const wake = Number.isFinite(Number(s.life?.wake)) ? Number(s.life.wake) : 80;
  const hp = Number.isFinite(Number(s.life?.hp)) ? Number(s.life.hp) : 90;
  const isSick = Boolean(s.life?.ill && !(s.life.ill.cureAt && s.life.ill.cureAt <= nowDate.getTime()));

  const dateString = nowDate.toDateString();
  const mealsToday = s.life?.meals?.day === dateString
    ? Math.max(0, Math.floor(Number(s.life.meals.n) || 0))
    : 0;
  const wellFed = mealsToday >= 2 || (mealsToday >= 1 && full >= 85);

  let caseScoreMax = 0;
  if (Array.isArray(s.caseLog)) {
    for (const entry of s.caseLog) {
      const rawTotal = Number(entry?.total) || 0;
      const norm = rawTotal > 1 ? rawTotal / 100 : rawTotal;
      if (norm > caseScoreMax) caseScoreMax = norm;
    }
  }
  caseScoreMax = Math.max(0, Math.min(1, caseScoreMax));

  const dailyCasesCount = Array.isArray(s.daily?.cases) ? s.daily.cases.length : 0;
  const dailyDesksCount = Array.isArray(s.daily?.desks) ? s.daily.desks.length : 0;

  const sy = suiYear(nowDate);
  const thaiTueLit = Boolean(
    lampState(s, sy.year, nowDate).lit
    || (s.thaitue?.year && typeof s.thaitue.year === 'object' && s.thaitue.year.year === sy.year),
  );

  const adCopy = {
    amduc: s.life?.amduc && typeof s.life.amduc === 'object'
      ? { ...s.life.amduc, log: Array.isArray(s.life.amduc.log) ? s.life.amduc.log : [] }
      : { score: 0, streak: 0, paused: null, saveReady: false, day: null, que: null, log: [] },
  };
  const adLv = adLevel(adCopy);
  const nghiep = Math.max(0, Number(s.life?.nghiep) || 0);
  const ngLv = ngLevel({ nghiep });
  const servingLaw = isServingSentenceNonMutating(s, nowDate.getTime());

  const hasHome = Number.isInteger(s.home?.own?.h);
  const homeInvCount = s.home?.inv && typeof s.home.inv === 'object'
    ? Object.values(s.home.inv).reduce((sum, n) => sum + Math.max(0, Math.floor(Number(n) || 0)), 0)
    : 0;

  const stationsVisited = Array.isArray(s.stationsVisited) ? s.stationsVisited : [];
  const incenseLitToday = Boolean(
    s.daily?.got?.huong
    || (Array.isArray(s.incenseDays) && s.incenseDays.includes(today)),
  );
  const lichViewedToday = Boolean(
    s.daily?.got?.lich
    || stationsVisited.includes('lich')
    || activeStation2D === 'lich',
  );
  const compassViewed = Boolean(
    s.flags?.sawCompass
    || s.daily?.got?.compass
    || stationsVisited.includes('compass')
    || activeStation2D === 'compass',
  );

  const px = Number(playerWorld?.x) || 0;
  const py = Number(playerWorld?.y) || 0;
  const pz = Number(playerWorld?.z) || 0;

  function deltasFor(questId) {
    // Nếu nhiệm vụ chưa kích hoạt mốc gốc (stepBase), không tính lùi thành tích cũ!
    const base = sg.stepBase[questId] ? sg.stepBase[questId] : currentSnap;
    const out = {};
    for (const k of STEP_BASE_KEYS) {
      const diff = (Number(currentSnap[k]) || 0) - (Number(base[k]) || 0);
      out[k] = diff > 0 ? Math.round(diff * 100) / 100 : 0;
    }
    return out;
  }

  const activeQ = sg.activeQuestId || 'm01';
  const activeDeltas = deltasFor(activeQ);
  const solarTerm = resolveSolarTermVi(nowDate);

  return {
    state: s,
    saga: sg,
    now: nowDate,
    today,
    dateString,
    hour: nowDate.getHours(),
    is3D: Boolean(is3D),
    divinationEnabled: Boolean(divinationEnabled),
    online: Boolean(online),
    inHeaven: Boolean(inHeaven),
    flying: Boolean(flying),
    canFly: Boolean(canFly || effLv >= 8),
    waterWalking: Boolean(waterWalking),
    aboardBoat: aboardBoat || null,
    curRoomKey: curRoomKey || null,
    activeStation2D: activeStation2D || null,
    playerWorld: { x: px, y: py, z: pz },
    playerX: px,
    playerY: py,
    playerZ: pz,
    fatePid: String(fatePid || 'local'),
    yongRaw,
    yongElementVi,
    yongKey,
    tienPhu,
    walletXu,
    walletDong,
    bankDong,
    debtDong,
    full,
    wake,
    hp,
    isSick,
    mealsToday,
    wellFed,
    caseScoreMax,
    dailyCasesCount,
    dailyDesksCount,
    thaiTueLit,
    suiYearInfo: sy,
    rawLevel,
    effLevel: effLv,
    realmIdx,
    phapCount,
    phapTiers,
    adLv,
    ngLv,
    nghiep,
    servingLaw,
    hasHome,
    homeInvCount,
    stationsVisited,
    incenseLitToday,
    lichViewedToday,
    compassViewed,
    fateDoneToday: Boolean(s.life?.fate?.done === today),
    incarnationCount: Math.max(0, Math.floor(Number(s.incarnation?.n) || 0)),
    ascendedCount: Math.max(0, Math.floor(Number(s.ascended?.count) || 0)),
    livesCount: Array.isArray(s.life?.lives) ? s.life.lives.length : 0,
    solarTerm,
    career,
    currentSnap,
    sitSecsDelta: activeDeltas.sitTotalSecs,
    deltasFor,
    scoreVillaPlan: scoreVillaSandboxPlan,
  };
}

export function nearPoint(ctx, turnIn, defaultRadius = 8) {
  const safeCtx = ctx && typeof ctx === 'object' ? ctx : buildEvalContext({});
  if (!turnIn || typeof turnIn !== 'object') {
    return { ok: true, dist: 0, mode2D: !safeCtx.is3D, reasonVi: 'Điểm bàn giao hợp lệ.' };
  }

  const resolved = turnIn.dynamicTienPhu && safeCtx.tienPhu
    ? {
        ...turnIn,
        x: safeCtx.tienPhu.towerWorld.x,
        y: safeCtx.tienPhu.deckY,
        z: safeCtx.tienPhu.towerWorld.z,
        label: `${safeCtx.tienPhu.name} · ${safeCtx.tienPhu.towerName}`,
      }
    : turnIn;

  const label = resolved.label || 'điểm trả nhiệm vụ';

  if (safeCtx.is3D === false) {
    const ok2D = Boolean(
      (resolved.station2D && safeCtx.activeStation2D === resolved.station2D)
      || (Array.isArray(resolved.altStations2D) && resolved.altStations2D.includes(safeCtx.activeStation2D))
      || (resolved.roomKey && safeCtx.curRoomKey === resolved.roomKey)
      || (resolved.id && safeCtx.saga?.flags?.[`at2d:${resolved.id}`]),
    );
    return {
      ok: ok2D,
      dist: ok2D ? 0 : Math.round(Math.hypot(safeCtx.playerX - (resolved.x || 0), safeCtx.playerZ - (resolved.z || 0))),
      mode2D: true,
      reasonVi: ok2D
        ? `Đã mở đúng điểm bàn giao (${label}) ở chế độ 2D.`
        : `Ở chế độ 2D, hãy mở trạm tương ứng của ${label} trước khi hoàn tất.`,
    };
  }

  const px = safeCtx.playerX;
  const py = safeCtx.playerY;
  const pz = safeCtx.playerZ;
  const tx = Number(resolved.x) || 0;
  const ty = Number(resolved.y) || 0;
  const tz = Number(resolved.z) || 0;
  const dist = Math.round(Math.hypot(px - tx, pz - tz) * 100) / 100;

  if (resolved.roomKey && safeCtx.curRoomKey !== resolved.roomKey) {
    return {
      ok: false,
      dist,
      mode2D: false,
      reasonVi: `Cần bước vào bên trong ${label} để hoàn tất nhiệm vụ.`,
    };
  }

  const targetLayer = resolved.layer || 'mortal';
  if (targetLayer === 'heaven' && !safeCtx.inHeaven) {
    return {
      ok: false,
      dist: 9999,
      mode2D: false,
      reasonVi: `Cần lên Cửu Trọng Thiên tới ${label} để hoàn tất.`,
    };
  }
  if (targetLayer !== 'heaven' && safeCtx.inHeaven) {
    return {
      ok: false,
      dist: 9999,
      mode2D: false,
      reasonVi: `Cần hạ phàm khỏi Cửu Trọng Thiên về ${label} để trả nhiệm vụ.`,
    };
  }

  const floorTol = Number.isFinite(resolved.floorTol) ? resolved.floorTol : 8;
  if (!resolved.roomKey && Math.abs(py - ty) > floorTol) {
    return {
      ok: false,
      dist,
      mode2D: false,
      reasonVi: `Chưa đứng cùng tầng độ cao với ${label} (lệch ${Math.round(Math.abs(py - ty))} mét).`,
    };
  }

  const radius = Number.isFinite(resolved.r) ? resolved.r : defaultRadius;
  if (dist > radius) {
    return {
      ok: false,
      dist,
      mode2D: false,
      reasonVi: `Còn cách ${label} khoảng ${Math.ceil(dist)} mét (cần đứng trong phạm vi ${radius} mét).`,
    };
  }

  return {
    ok: true,
    dist,
    mode2D: false,
    reasonVi: `Đã đứng gần ${label}.`,
  };
}

export function evalEvidence(pickedIds, spec = {}, inspectedMap = undefined) {
  const pool = Array.isArray(spec.poolIds) ? spec.poolIds : [];
  const required = Array.isArray(spec.required) ? spec.required : [];
  const reject = Array.isArray(spec.reject) ? spec.reject : [];
  const reasonsById = spec.reasonsById && typeof spec.reasonsById === 'object' ? spec.reasonsById : {};
  const poolSet = new Set(pool.length ? pool : [...required, ...reject]);

  const seen = new Set();
  const picked = [];
  if (Array.isArray(pickedIds)) {
    for (const raw of pickedIds) {
      if (typeof raw === 'string' && !seen.has(raw)) {
        seen.add(raw);
        picked.push(raw);
      }
    }
  }

  const unknown = picked.filter((id) => !poolSet.has(id));
  const rejected = [
    ...reject.filter((id) => seen.has(id)),
    ...unknown,
  ];
  const missing = required.filter((id) => !seen.has(id));

  const uninspected = [];
  if (inspectedMap && typeof inspectedMap === 'object' && !Array.isArray(inspectedMap)) {
    for (const id of picked) {
      if (poolSet.has(id) && !inspectedMap[id]) {
        uninspected.push(id);
      }
    }
  }

  const ok = missing.length === 0 && rejected.length === 0 && uninspected.length === 0;
  let reasonVi = 'Đã đối chiếu chính xác toàn bộ chứng cứ xác thực.';
  if (!ok) {
    if (rejected.length > 0) {
      const firstBad = rejected[0];
      reasonVi = reasonsById[firstBad]
        || 'Có nhận định suy diễn thiếu căn cứ thực tế trong danh sách bạn chọn; hãy gạt bỏ trước khi chốt.';
    } else if (uninspected.length > 0) {
      reasonVi = 'Cần trực tiếp khảo sát vật chứng tại hiện trường trước khi đưa vào kết luận.';
    } else {
      reasonVi = spec.missingHintVi
        || 'Chưa chọn đủ các chứng cứ thực tế bắt buộc để khép lại hồ sơ.';
    }
  }

  return {
    ok,
    missing,
    rejected,
    uninspected,
    reasonVi,
  };
}

function enumerateSlotCombos(slots) {
  const keys = Object.keys(slots || {});
  if (!keys.length) return [];
  let acc = [{}];
  for (const key of keys) {
    const opts = Array.isArray(slots[key]) ? slots[key] : [];
    const next = [];
    for (const partial of acc) {
      for (const opt of opts) {
        next.push({ ...partial, [key]: opt });
      }
    }
    acc = next;
  }
  return acc;
}

export function evalConstraint(choiceMap, spec = {}, ctx = undefined) {
  const safeCtx = ctx && typeof ctx === 'object' && typeof ctx.scoreVillaPlan === 'function'
    ? ctx
    : buildEvalContext(ctx?.state ? { state: ctx.state } : {});

  const slots = spec?.slots && typeof spec.slots === 'object' ? spec.slots : {};
  const rules = Array.isArray(spec?.rules) ? spec.rules : [];
  const slotKeys = Object.keys(slots);

  const allCombos = enumerateSlotCombos(slots);
  let validComboCount = 0;
  for (const combo of allCombos) {
    const passAll = rules.every((r) => Boolean(r.check(combo, safeCtx)));
    if (passAll) validComboCount += 1;
  }

  if (!choiceMap || typeof choiceMap !== 'object' || Array.isArray(choiceMap)) {
    return {
      ok: false,
      validComboCount,
      violatedRuleId: 'invalid_payload',
      reasonVi: 'Chưa chọn phương án cho từng hạng mục cần phối hợp.',
    };
  }

  for (const k of slotKeys) {
    const allowed = Array.isArray(slots[k]) ? slots[k] : [];
    if (!allowed.includes(choiceMap[k])) {
      return {
        ok: false,
        validComboCount,
        violatedRuleId: `missing_slot:${k}`,
        reasonVi: 'Hãy chọn đầy đủ một phương án hợp lệ cho mỗi mục trước khi xác nhận.',
      };
    }
  }

  for (const rule of rules) {
    if (!rule.check(choiceMap, safeCtx)) {
      return {
        ok: false,
        validComboCount,
        violatedRuleId: rule.id || 'rule_violation',
        reasonVi: String(rule.reasonVi || 'Phương án phối hợp này chưa đạt độ cân bằng cần thiết.'),
      };
    }
  }

  return {
    ok: true,
    validComboCount,
    violatedRuleId: null,
    reasonVi: 'Phương án cân bằng chuẩn xác, các yếu tố bổ trợ hài hòa.',
  };
}

export function submitQuestPuzzle(state, questId, payload = {}, ctx = undefined) {
  const enforceInspected = Boolean(ctx && typeof ctx === 'object' && ctx.is3D === true);
  const safeCtx = ctx && typeof ctx === 'object' ? ctx : buildEvalContext({ state });
  const sg = sagaState(state, safeCtx.today);
  const inspectedArg = enforceInspected ? sg.inspected : null;

  if (questId === 't1' || questId === 'followup') {
    const fu = sg.threads.followup;
    if (!fu) {
      return { ok: false, reasonVi: 'Hiện chưa có khách quen quay lại cần đối chiếu chứng cứ.' };
    }
    const tpl = followupForStoryTag(fu.tag, safeCtx.yongRaw);
    const res = evalEvidence(payload?.pickedIds || [], tpl.puzzleSpec, inspectedArg);
    if (!res.ok) return { ok: false, reasonVi: res.reasonVi };
    const flagKey = `t1_verified:${fu.date}`;
    setSagaFlag(state, flagKey, true, safeCtx.today);
    for (const c of fu.clues) markSagaInspected(state, c, safeCtx.now.getTime(), safeCtx.today);
    return { ok: true, reasonVi: res.reasonVi, flagKey };
  }

  const quest = QUEST_BY_ID[questId];
  if (!quest || !quest.puzzle) {
    return { ok: false, reasonVi: 'Nhiệm vụ này không yêu cầu giải bài đối chiếu riêng.' };
  }

  const { type, flagKey, spec } = quest.puzzle;
  if (type === 'evidence') {
    const res = evalEvidence(payload?.pickedIds || [], spec, inspectedArg);
    if (!res.ok) return { ok: false, reasonVi: res.reasonVi };
    setSagaFlag(state, flagKey, true, safeCtx.today);
    return { ok: true, reasonVi: res.reasonVi, flagKey };
  }

  if (type === 'constraint') {
    const res = evalConstraint(payload?.choiceMap || {}, spec, safeCtx);
    if (!res.ok) return { ok: false, reasonVi: res.reasonVi };
    setSagaFlag(state, flagKey, true, safeCtx.today);
    if (questId === 'm08') setSagaFlag(state, 'm08_villa_sandbox', true, safeCtx.today);
    return { ok: true, reasonVi: res.reasonVi, flagKey };
  }

  return { ok: false, reasonVi: 'Loại bài kiểm chứng không xác định.' };
}

export function effectiveQuestRules(questId, ctx) {
  const safeCtx = ctx && typeof ctx === 'object' ? ctx : buildEvalContext({});
  const choices = safeCtx.saga?.choices || {};
  const perks = safeCtx.saga?.perks || {};

  const fallacyShieldReduced = questId === 'm08' && choices.m02 === 'chinh_phap';
  const hasForgedSealShortcut = questId === 'm08' && Boolean(perks.dmh_wax_seal);
  const reducedRepairCost = questId === 'm08' && choices.m02 === 'thuc_nghe';

  let apprenticeState = 'neutral';
  if (questId === 'm11' || choices.m08) {
    if (choices.m08 === 'chinh_phap') apprenticeState = 'ally';
    else if (choices.m08 === 'thuc_nghe') apprenticeState = 'reformed';
    else if (choices.m08 === 'quyen_bien') apprenticeState = 'recorded';
  }

  const meditateTargetSecs = perks.relief_fund ? 30 : 60;
  const preClearedHeartSeal = questId === 'm12' && choices.m11 === 'chinh_phap';

  return {
    fallacyShieldReduced,
    hasForgedSealShortcut,
    reducedRepairCost,
    apprenticeState,
    apprenticeIsAlly: apprenticeState === 'ally',
    apprenticeIsReformed: apprenticeState === 'reformed',
    apprenticeIsRecorded: apprenticeState === 'recorded',
    meditateTargetSecs,
    preClearedHeartSeal,
  };
}

function ratioResult(cur, min, unit = '') {
  const target = Math.max(0.01, Number(min) || 1);
  const val = Math.max(0, Number(cur) || 0);
  const met = val >= target;
  const pct = met ? 100 : Math.max(0, Math.min(99, Math.floor((val / target) * 100)));
  const fmtVal = Number.isInteger(target) ? Math.floor(val) : Math.round(val * 10) / 10;
  const suffix = unit ? ` ${unit}` : '';
  return { met, progress: `${Math.min(fmtVal, target)}/${target}${suffix}`, pct };
}

function boolResult(met, labelTrue = '1/1', labelFalse = '0/1') {
  return { met: Boolean(met), progress: met ? labelTrue : labelFalse, pct: met ? 100 : 0 };
}

export function evalCondition(cond, ctx) {
  const safeCtx = ctx && typeof ctx === 'object' ? ctx : buildEvalContext({});
  if (!cond || typeof cond !== 'object') return boolResult(true);

  if (Object.prototype.hasOwnProperty.call(cond, 'if3D')) {
    return evalCondition(safeCtx.is3D ? cond.if3D : cond.else, safeCtx);
  }
  if (Object.prototype.hasOwnProperty.call(cond, 'ifDivination')) {
    return evalCondition(safeCtx.divinationEnabled ? cond.ifDivination : cond.else, safeCtx);
  }

  switch (cond.op) {
    case 'all': {
      const items = Array.isArray(cond.items) ? cond.items : [];
      if (!items.length) return boolResult(true);
      const subs = items.map((it) => evalCondition(it, safeCtx));
      const doneCount = subs.filter((x) => x.met).length;
      const met = doneCount === items.length;
      const pct = met ? 100 : Math.round(subs.reduce((s, x) => s + x.pct, 0) / items.length);
      return { met, progress: `${doneCount}/${items.length}`, pct };
    }
    case 'any': {
      const items = Array.isArray(cond.items) ? cond.items : [];
      if (!items.length) return boolResult(true);
      const subs = items.map((it) => evalCondition(it, safeCtx));
      const hit = subs.find((x) => x.met);
      if (hit) return { met: true, progress: '1/1', pct: 100 };
      let best = subs[0];
      for (const sub of subs) if (sub.pct > best.pct) best = sub;
      return { met: false, progress: best.progress, pct: best.pct };
    }
    case 'ruleBranch': {
      const rules = effectiveQuestRules(cond.questId || safeCtx.saga?.activeQuestId || 'm01', safeCtx);
      const branch = rules[cond.ruleKey] ? cond.ifTrue : cond.else;
      return evalCondition(branch, safeCtx);
    }
    case 'inspected':
      return boolResult(Boolean(safeCtx.saga?.inspected?.[cond.id]));
    case 'flag':
      return boolResult(Boolean(safeCtx.saga?.flags?.[cond.key]));
    case 'perk':
      return boolResult(Boolean(safeCtx.saga?.perks?.[cond.key]));
    case 'delta': {
      const qId = cond.questId || safeCtx.saga?.activeQuestId || 'm01';
      const deltas = safeCtx.deltasFor ? safeCtx.deltasFor(qId) : {};
      return ratioResult(deltas[cond.field] || 0, cond.min ?? 1);
    }
    case 'meditateTarget': {
      const qId = cond.questId || 'm12';
      const rules = effectiveQuestRules(qId, safeCtx);
      const deltas = safeCtx.deltasFor ? safeCtx.deltasFor(qId) : {};
      return ratioResult(deltas.sitTotalSecs || 0, rules.meditateTargetSecs, 'giây');
    }
    case 'visited':
      return boolResult(
        safeCtx.stationsVisited.includes(cond.id)
        || safeCtx.activeStation2D === cond.id
        || Boolean(safeCtx.saga?.flags?.[`visited:${cond.id}`]),
      );
    case 'incenseToday':
      return boolResult(safeCtx.incenseLitToday);
    case 'lichToday':
      return boolResult(safeCtx.lichViewedToday);
    case 'compassViewed':
      return boolResult(safeCtx.compassViewed);
    case 'thaiTueLit':
      return boolResult(safeCtx.thaiTueLit);
    case 'fateDoneToday':
      return boolResult(safeCtx.fateDoneToday);
    case 'wellFed':
      return boolResult(safeCtx.wellFed, 'Đủ bữa', `${safeCtx.mealsToday}/2 bữa`);
    case 'mealsTodayGte': {
      if (safeCtx.full >= 85 && safeCtx.mealsToday >= 1) return boolResult(true);
      return ratioResult(safeCtx.mealsToday, cond.min ?? 1, 'bữa');
    }
    case 'vitalsAtLeast': {
      const needFull = cond.full ?? 50;
      const needWake = cond.wake ?? 50;
      const met = safeCtx.full >= needFull && safeCtx.wake >= needWake;
      const pct = Math.min(100, Math.round(
        (Math.min(1, safeCtx.full / needFull) + Math.min(1, safeCtx.wake / needWake)) * 50,
      ));
      return { met, progress: `No ${Math.floor(safeCtx.full)}/${needFull} · Tỉnh ${Math.floor(safeCtx.wake)}/${needWake}`, pct: met ? 100 : Math.min(99, pct) };
    }
    case 'healthy':
      return boolResult(!safeCtx.isSick);
    case 'debtZero':
      return boolResult(safeCtx.debtDong <= 0, '0 nợ', `Nợ ${safeCtx.debtDong} đồng`);
    case 'bankDong':
      return ratioResult(safeCtx.bankDong, cond.min ?? 150, 'đồng');
    case 'hasHome':
      return boolResult(safeCtx.hasHome);
    case 'homeInvGte':
      return ratioResult(safeCtx.homeInvCount, cond.min ?? 1);
    case 'ngLevelMax':
      return boolResult(safeCtx.ngLv <= (cond.max ?? 0));
    case 'notServingLaw':
      return boolResult(!safeCtx.servingLaw);
    case 'nghiepMax':
      return boolResult(safeCtx.nghiep <= (cond.max ?? 5));
    case 'effLevelGte':
      return ratioResult(safeCtx.effLevel, cond.min ?? 4, 'cấp');
    case 'rawLevelGte':
      return ratioResult(safeCtx.rawLevel, cond.min ?? 4, 'cấp');
    case 'realmIdxGte':
      return ratioResult(safeCtx.realmIdx, cond.min ?? 1);
    case 'phapCountGte':
      return ratioResult(safeCtx.phapCount, cond.min ?? 1);
    case 'phapTierGte':
      return ratioResult(safeCtx.phapTiers?.[cond.id] || 0, cond.min ?? 1);
    case 'guildShiftsGte':
      return ratioResult(safeCtx.saga?.guildSnap?.shifts || 0, cond.min ?? 1, 'ca');
    case 'classicalPassedGte':
      return ratioResult(safeCtx.currentSnap?.classicalCount || 0, cond.min ?? 1, 'án');
    case 'deskMasteryGte':
      return ratioResult(deskMastery(safeCtx.state || {}, cond.id), cond.min ?? 50, '%');
    case 'careerDoneAny': {
      const ids = Array.isArray(cond.ids) ? cond.ids : [];
      return boolResult(ids.some((id) => safeCtx.career.completedIds.includes(id)));
    }
    case 'careerDoneCountIn': {
      const ids = Array.isArray(cond.ids) ? cond.ids : [];
      const count = ids.filter((id) => safeCtx.career.completedIds.includes(id)).length;
      return ratioResult(count, cond.min ?? 1, 'đơn');
    }
    case 'careerTotalGte':
      return ratioResult(safeCtx.career.totalDone, cond.min ?? 1, 'đơn');
    case 'careerOutcomeAny': {
      const keys = Array.isArray(cond.keys) ? cond.keys : [];
      return boolResult(keys.some((k) => safeCtx.career.outcomes.includes(k)));
    }
    case 'aboardOrWaterWalk': {
      const qId = cond.questId || 'm07';
      const boatDelta = safeCtx.deltasFor ? (safeCtx.deltasFor(qId).boatTrips || 0) : 0;
      return boolResult(Boolean(safeCtx.aboardBoat || safeCtx.waterWalking || boatDelta >= 1));
    }
    case 'mottoSubmitted':
      return boolResult(Boolean(safeCtx.saga?.threads?.motto || safeCtx.saga?.flags?.m15_motto_set));
    default:
      return boolResult(false);
  }
}

function resolveDynamicClue(clue, ctx) {
  if (clue?.dynamicTienPhu && ctx.tienPhu) {
    return {
      ...clue,
      x: ctx.tienPhu.towerWorld.x,
      y: ctx.tienPhu.deckY,
      z: ctx.tienPhu.towerWorld.z,
      label: `${clue.label} (${ctx.tienPhu.name})`,
    };
  }
  return clue;
}

export function evaluateQuest(questId, ctx) {
  const safeCtx = ctx && typeof ctx === 'object' ? ctx : buildEvalContext({});
  const quest = QUEST_BY_ID[questId];
  if (!quest) return null;

  const txt = questText(quest, safeCtx.divinationEnabled);
  const doneRec = safeCtx.saga?.done?.[questId] || null;
  const status = doneRec
    ? 'done'
    : safeCtx.saga?.activeQuestId === questId
      ? 'active'
      : 'locked';
  const selectedApproach = doneRec?.approach
    || safeCtx.saga?.approaches?.[questId]
    || 'chinh_phap';
  const rules = effectiveQuestRules(questId, safeCtx);
  const nearTurnIn = nearPoint(safeCtx, quest.turnIn, 8);

  const clues = (quest.clues || []).map((c) => {
    const rc = resolveDynamicClue(c, safeCtx);
    return {
      ...rc,
      label: safeCtx.divinationEnabled === false && rc.safeLabel ? rc.safeLabel : rc.label,
      inspected: Boolean(safeCtx.saga?.inspected?.[rc.id]),
    };
  });

  const approaches = {};
  const approachList = [];
  for (const apId of VALID_APPROACHES) {
    const apSpec = quest.approaches[apId];
    const meta = APPROACH_META[apId];
    const stepEvals = (apSpec.steps || []).map((st) => {
      const r = evalCondition(st.cond, safeCtx);
      return {
        id: st.id,
        label: st.label,
        met: r.met,
        progress: r.progress,
        pct: r.pct,
      };
    });
    const doneSteps = stepEvals.filter((s) => s.met).length;
    const totalSteps = stepEvals.length || 1;
    const met = stepEvals.every((s) => s.met);
    const pct = met
      ? 100
      : Math.round(stepEvals.reduce((sum, s) => sum + s.pct, 0) / totalSteps);

    const costDong = questId === 'm11' && apId === 'quyen_bien' && rules.apprenticeIsRecorded
      ? (apSpec.discountedCostDong ?? apSpec.costDong ?? 0)
      : (apSpec.costDong || 0);

    const apEval = {
      id: apId,
      icon: meta.icon,
      name: meta.name,
      desc: meta.desc,
      label: safeCtx.divinationEnabled === false && apSpec.safeLabel ? apSpec.safeLabel : apSpec.label,
      costDong,
      reward: {
        pk: Math.min(SAGA_PK_MAX, apSpec.reward?.pk || 0),
        dong: Math.min(SAGA_DONG_MAX, apSpec.reward?.dong || 0),
        amDuc: apSpec.reward?.amDuc || 0,
        perk: apSpec.reward?.perk || null,
        perkValue: apSpec.reward?.perkValue ?? true,
        flagGrant: apSpec.reward?.flagGrant || null,
        echo: apSpec.reward?.echo || `${questId}_${apId}`,
      },
      steps: stepEvals,
      met,
      progress: `${doneSteps}/${stepEvals.length}`,
      pct,
      canComplete: status === 'active' && met && nearTurnIn.ok && (costDong <= 0 || safeCtx.walletDong >= costDong),
    };
    approaches[apId] = apEval;
    approachList.push(apEval);
  }

  const activeApproachEval = approaches[selectedApproach] || approaches.chinh_phap;
  const firstUninspectedClue = safeCtx.is3D ? clues.find((c) => !c.inspected) : null;
  const nextWaypoint = activeApproachEval.met || !firstUninspectedClue
    ? quest.turnIn
    : firstUninspectedClue;

  return {
    id: questId,
    actId: quest.actId,
    order: quest.order,
    giverNpcId: quest.giverNpcId,
    npcId: quest.npcId || quest.giverNpcId,
    title: txt.title,
    summary: txt.summary,
    lead: txt.lead,
    status,
    done: Boolean(doneRec),
    completedApproach: doneRec?.approach || null,
    selectedApproach,
    approachReady: Boolean(activeApproachEval?.met),
    rules,
    turnIn: quest.turnIn,
    nearTurnIn,
    clues,
    puzzle: quest.puzzle
      ? {
          ...quest.puzzle,
          solved: Boolean(safeCtx.saga?.flags?.[quest.puzzle.flagKey]),
        }
      : null,
    approaches,
    approachList,
    activeApproachEval,
    nextWaypoint,
  };
}

function evaluateThreads(safeCtx) {
  const sg = safeCtx.saga;
  const fu = sg.threads?.followup || null;
  const fuTpl = fu ? followupForStoryTag(fu.tag, safeCtx.yongRaw) : CLIENT_FOLLOWUP_TEMPLATES.CD;
  const fuClues = fu
    ? fu.clues.map((cid) => ({
        id: cid,
        label: fuTpl.clueLabels?.[cid] || `Manh mối kiểm chứng ${cid}`,
        inspected: Boolean(sg.inspected?.[cid]),
      }))
    : [];
  const fuAllCluesInspected = fu ? fu.clues.length >= 2 && fu.clues.every((cid) => Boolean(sg.inspected?.[cid])) : false;
  const fuVerified = Boolean(
    fu && (
      fuAllCluesInspected
      || sg.flags?.[`t1_verified:${fu.date}`]
      || (!safeCtx.is3D && safeCtx.activeStation2D === fu.targetKey)
    ),
  );
  const t1DoneToday = Boolean(sg.daily?.followupDone || fu?.done);
  const t1 = {
    id: 't1',
    title: 'Chuyện Khách Quay Lại',
    summary: fu && !fu.done
      ? `${fu.npcLabel || 'Khách quen'} quay lại ${fuTpl.waypoint.label} báo tin sau một mùa áp dụng lời khuyên.`
      : 'Giải hồ sơ khách ở sân quán (an0..an2) hoặc 7 sảnh nghề phục vụ khách đạt từ 60% để mở mạch gặp lại kiểm chứng 2 manh mối.',
    active: Boolean(fu && !fu.done && !sg.daily?.followupDone),
    doneToday: t1DoneToday,
    followup: fu,
    template: fuTpl,
    clues: fuClues,
    verified: fuVerified,
    claimable: Boolean(fu && !fu.done && !sg.daily?.followupDone && fuVerified),
    reward: { pk: 8, dong: 35 },
    waypoint: fuTpl.waypoint,
  };

  const st = safeCtx.solarTerm || SOLAR_TERMS_VI[0];
  const t2DailyClaimKey = `t2:${safeCtx.today}`;
  const t2ClaimedToday = Boolean(sg.claimed?.[t2DailyClaimKey]);
  const t2Met = Boolean(
    safeCtx.lichViewedToday
    || safeCtx.incenseLitToday
    || safeCtx.mealsToday >= 1
    || (safeCtx.currentSnap?.teaMin || 0) >= 1
    || sg.inspected?.t2_pagoda_lantern,
  );
  const t2 = {
    id: 't2',
    title: `Nhịp Tiết Khí · ${st.nameVi}`,
    summary: `Tiết ${st.nameVi} thuộc hành ${st.elementVi} (khí chất của bạn: ${safeCtx.yongElementVi}). ${st.hintVi}`,
    termNameVi: st.nameVi,
    termElementVi: st.elementVi,
    hintVi: st.hintVi,
    met: t2Met,
    claimedToday: t2ClaimedToday,
    claimable: t2Met && !t2ClaimedToday && (sg.daily?.pkGain || 0) < SAGA_DAILY_PK_CAP,
    reward: { pk: 6, dong: 30 },
    waypoint: { x: 90, y: 0, z: -52, label: 'Sân Trấn Sơn Bảo Tháp · Chân Nguyên', layer: 'mortal', station2D: 'lich' },
  };

  const t3Arcs = CAREER_BRIDGE_ARCS.map((arc) => {
    const doneIds = arc.questIds.filter((qId) => safeCtx.career.completedIds.includes(qId));
    const complete = doneIds.length === arc.questIds.length;
    const claimKey = `t3:${arc.id}`;
    const claimed = Boolean(sg.claimed?.[claimKey]);
    return {
      ...arc,
      doneCount: doneIds.length,
      totalCount: arc.questIds.length,
      complete,
      claimed,
      claimable: complete && !claimed,
    };
  });
  const t3 = {
    id: 't3',
    title: 'Đồng Hành Chân Nghề',
    summary: 'Kết nối trọn vẹn 13 đơn Chân Nghề (Q01..Q13), bao gồm cả Xưởng Mộc Q04, Dịch Trạm Q05, Thư Phường Q06, Ca Đài Q07 và Đối Soát Q08.',
    totalDone: safeCtx.career.totalDone,
    totalQuests: 13,
    arcs: t3Arcs,
    claimableCount: t3Arcs.filter((a) => a.claimable).length,
  };

  const leadIdx = hash32(`${safeCtx.today}|${safeCtx.yongKey}`) % TEA_HOUSE_LEADS.length;
  const teaLead = TEA_HOUSE_LEADS[leadIdx];
  const hanziWx = HANZI_WX_BY_VI[safeCtx.yongElementVi] || '\u571f';
  const fq = questFor(safeCtx.today, hanziWx, safeCtx.fatePid);
  const fqSpot = fq ? spotFor(fq, safeCtx.today) : { x: 0, z: 128 };
  const fqGua = fq ? guaById(fq.gua) : null;
  const hourTextVi = HOUR_RANGE_VI[safeCtx.yongElementVi] || HOUR_RANGE_VI['Thổ'];
  const inActiveWindow = inHours(hanziWx, safeCtx.hour);
  const riddleText = fq && fqGua
    ? safeCtx.divinationEnabled
      ? `Câu đố phương vị hành ${safeCtx.yongElementVi}: vào ${hourTextVi}, dọc đại lộ cung ${fqGua.name} (${fqGua.district}) xuất hiện công việc «${fq.name}».`
      : `Thực hành phương vị hành ${safeCtx.yongElementVi}: vào ${hourTextVi}, dọc đại lộ cung ${fqGua.name} (${fqGua.district}) mở hoạt động thực địa «${fq.name}».`
    : `Theo nhịp ${hourTextVi}, dạo quanh đại lộ hợp hành ${safeCtx.yongElementVi} để tìm điểm việc thực địa.`;

  const legacyMilestones = [
    {
      id: 't4_legacy_1',
      title: 'Tiếng Vọng Kiếp Đầu',
      needLives: 1,
      met: safeCtx.incarnationCount >= 1,
      claimed: Boolean(sg.claimed?.['t4:legacy_1']),
      claimable: safeCtx.incarnationCount >= 1 && !sg.claimed?.['t4:legacy_1'],
      reward: { pk: 20, dong: 60 },
      echoText: 'Sứ Giả Cầm Đèn mỉm cười ghi nhận bạn đã đi trọn một vòng nhân sinh mà vẫn giữ lòng hướng thiện.',
    },
    {
      id: 't4_legacy_3',
      title: 'Ba Đời Giữ Đèn Sáng',
      needLives: 3,
      met: safeCtx.incarnationCount >= 3,
      claimed: Boolean(sg.claimed?.['t4:legacy_3']),
      claimable: safeCtx.incarnationCount >= 3 && !sg.claimed?.['t4:legacy_3'],
      reward: { pk: 30, dong: 100 },
      echoText: 'Qua ba chặng luân chuyển giữa muôn nẻo đời, ánh đèn nơi sân Bảo Tháp vẫn rạng rỡ như buổi ban đầu.',
    },
    {
      id: 't4_ascended',
      title: 'Dấu Chân Phi Thăng Hạ Sơn',
      needAscended: 1,
      met: safeCtx.ascendedCount >= 1,
      claimed: Boolean(sg.claimed?.['t4:ascended']),
      claimable: safeCtx.ascendedCount >= 1 && !sg.claimed?.['t4:ascended'],
      reward: { pk: 35, dong: 140 },
      echoText: 'Bậc Chân Nhân từng bước lên đỉnh cao nay trở lại quán trà nhân gian bình dị.',
    },
  ];

  const t4TeaClaimKey = `t4_tea:${safeCtx.today}`;
  const t4FateClaimKey = `t4_fate:${safeCtx.today}`;
  const t4TeaMet = Boolean(safeCtx.stationsVisited.includes('tra') || (safeCtx.currentSnap?.teaMin || 0) >= 1);
  const t4 = {
    id: 't4',
    title: 'Tâm Sự Quán Trà & Tiếng Vọng Đường Đời',
    summary: 'Lắng nghe chuyện trò bên ấm trà nóng, giải câu đố phương vị canh giờ và ôn lại tiếng vọng qua các chặng hành trình.',
    teaLead: {
      ...teaLead,
      met: t4TeaMet,
      claimedToday: Boolean(sg.claimed?.[t4TeaClaimKey]),
      claimable: t4TeaMet && !sg.claimed?.[t4TeaClaimKey] && (sg.daily?.pkGain || 0) < SAGA_DAILY_PK_CAP,
      reward: { pk: 4, dong: 20 },
    },
    fateRiddle: {
      questId: fq?.id || 'thau',
      questName: fq?.name || 'Công việc đại lộ hợp hành',
      taskText: fq?.task || 'Khảo sát thực địa trên đại lộ',
      guaId: fq?.gua || 'kun',
      guaName: fqGua?.name || 'Khôn',
      elementVi: safeCtx.yongElementVi,
      hourWindowVi: hourTextVi,
      inHourNow: inActiveWindow,
      doneToday: safeCtx.fateDoneToday,
      claimedToday: Boolean(sg.claimed?.[t4FateClaimKey]),
      claimable: safeCtx.fateDoneToday && !sg.claimed?.[t4FateClaimKey] && (sg.daily?.pkGain || 0) < SAGA_DAILY_PK_CAP,
      riddleVi: riddleText,
      reward: { pk: 6, dong: 25 },
      waypoint: { x: Math.round(fqSpot.x * 100) / 100, y: 0, z: Math.round(fqSpot.z * 100) / 100, label: `Đại lộ cung ${fqGua?.name || 'Khôn'} · ${fq?.name || 'Thực địa'}`, layer: 'mortal', station2D: 'compass' },
    },
    legacyEchoes: {
      incarnationCount: safeCtx.incarnationCount,
      ascendedCount: safeCtx.ascendedCount,
      livesCount: safeCtx.livesCount,
      npcId: 'diatang_su',
      waypoint: { x: 90, y: 0, z: -52, label: 'Sân Trấn Sơn Bảo Tháp · Chân Nguyên', layer: 'mortal', station2D: 'lich' },
      milestones: legacyMilestones,
    },
  };

  return { t1, t2, t3, t4 };
}

export function evaluateAllSaga(ctx) {
  const safeCtx = ctx && typeof ctx === 'object' ? ctx : buildEvalContext({});
  const quests = MAIN_QUEST_IDS.map((qId) => evaluateQuest(qId, safeCtx));
  const questsById = Object.fromEntries(quests.map((q) => [q.id, q]));
  const completedCount = quests.filter((q) => q.done).length;
  const activeQuestId = safeCtx.saga?.activeQuestId || null;

  const acts = ACTS.map((act) => {
    const actText = questText(act, safeCtx.divinationEnabled);
    const actQuests = act.questIds.map((id) => questsById[id]);
    const doneCount = actQuests.filter((q) => q.done).length;
    return {
      id: act.id,
      order: act.order,
      title: actText.title,
      summary: actText.summary,
      lead: actText.lead,
      questIds: act.questIds,
      doneCount,
      totalCount: actQuests.length,
      complete: doneCount === actQuests.length,
      quests: actQuests,
    };
  });

  const perks = Object.keys(safeCtx.saga?.perks || {})
    .filter((k) => Boolean(safeCtx.saga.perks[k]))
    .map((k) => ({
      id: k,
      name: SAGA_PERK_META[k]?.name || k,
      desc: SAGA_PERK_META[k]?.desc || '',
      value: safeCtx.saga.perks[k],
    }));

  const threads = evaluateThreads(safeCtx);
  const tracker = resolveActiveTrackerModel(safeCtx);

  return {
    activeQuestId,
    activeQuest: activeQuestId ? questsById[activeQuestId] : null,
    completedCount,
    totalCount: MAIN_QUEST_IDS.length,
    allMainDone: completedCount === MAIN_QUEST_IDS.length,
    acts,
    quests,
    questsById,
    perks,
    echoes: [...(safeCtx.saga?.echoes || [])],
    inscription: safeCtx.saga?.threads?.inscription || '',
    motto: safeCtx.saga?.threads?.motto || '',
    threads,
    tracker,
  };
}

export function syncGuildSnapshot(state, snap = {}, today = undefined) {
  const safeToday = isIsoDateStr(today) ? today : todayStr(new Date());
  const sg = sagaState(state, safeToday);
  const prev = sg.guildSnap || { maxRank: 0, rep: 50, shifts: 0, topSkill: 0 };

  let skillMax = Number(snap?.topSkill) || 0;
  if (snap?.skill && typeof snap.skill === 'object') {
    for (const v of Object.values(snap.skill)) {
      const n = Math.floor(Number(v) || 0);
      if (n > skillMax) skillMax = n;
    }
  } else if (typeof snap?.skill === 'number' && Number.isFinite(snap.skill)) {
    skillMax = Math.max(skillMax, Math.floor(snap.skill));
  }

  const rankIn = Number.isFinite(Number(snap?.maxRank))
    ? Math.floor(Number(snap.maxRank))
    : Number.isFinite(Number(snap?.rank))
      ? Math.floor(Number(snap.rank))
      : 0;

  sg.guildSnap = {
    maxRank: Math.max(0, Math.min(10, Math.max(prev.maxRank || 0, rankIn))),
    rep: Number.isFinite(Number(snap?.rep))
      ? Math.max(0, Math.min(1000, Math.floor(Number(snap.rep))))
      : prev.rep,
    shifts: Number.isFinite(Number(snap?.shifts))
      ? Math.max(prev.shifts || 0, Math.max(0, Math.floor(Number(snap.shifts))))
      : prev.shifts,
    topSkill: Math.max(prev.topSkill || 0, Math.max(0, Math.min(1_000_000, skillMax))),
  };
  return sg.guildSnap;
}

export function onClientCaseSolved(state, event = {}, today = '2026-01-01') {
  if (!state || typeof state !== 'object' || !event || typeof event !== 'object') return null;

  const hallRaw = typeof event.hallId === 'string' ? event.hallId.trim() : '';
  const slotRaw = event.slot != null ? String(event.slot).trim() : '';

  // Sảnh Thư Viện đọc sách không có khách — loại trừ cứng theo BLKR-06!
  if (hallRaw === 'thuvien' || slotRaw === 'thuvien') return null;

  const rawScore = Number(event.total);
  if (!Number.isFinite(rawScore)) return null;
  const normScore = rawScore > 1 ? rawScore / 100 : rawScore;
  if (normScore < 0.6) return null;

  const safeToday = isIsoDateStr(today) ? today : todayStr(new Date());
  const sg = sagaState(state, safeToday);
  if (sg.daily.followupDone) return null;
  if (sg.threads.followup && sg.threads.followup.date === safeToday && !sg.threads.followup.done) {
    return sg.threads.followup;
  }

  let hallId = 'courtyard';
  let slotKey = 'an0';
  let storySlot = 'an0';

  if (hallRaw && hallRaw !== 'courtyard') {
    if (!CLIENT_HALL_IDS.has(hallRaw)) return null;
    hallId = hallRaw;
    slotKey = hallRaw;
    storySlot = hallRaw === 'hophon' ? 'hophon-A' : hallRaw;
  } else {
    if (typeof event.slot === 'number' && Number.isInteger(event.slot) && event.slot >= 0 && event.slot <= 2) {
      slotKey = `an${event.slot}`;
    } else if (slotRaw === 'an0' || slotRaw === 'an1' || slotRaw === 'an2') {
      slotKey = slotRaw;
    } else if (CLIENT_HALL_IDS.has(slotRaw)) {
      hallId = slotRaw;
      slotKey = slotRaw;
      storySlot = slotRaw === 'hophon' ? 'hophon-A' : slotRaw;
    }
    if (hallId === 'courtyard') storySlot = slotKey;
  }

  const pid = typeof event.pid === 'string' && event.pid ? event.pid : 'local';
  const year = Number.isInteger(event.year) ? event.year : Number(safeToday.slice(0, 4)) || 2026;
  const seed = `${safeToday}:${hallId}:${slotKey}:${pid}`;

  // Chỉ trích xuất danh xưng / nghề hiển thị, tuyệt đối không sao chép bất kỳ khóa ngày sinh nào!
  const safeNpcForStory = event.npc && typeof event.npc === 'object'
    ? {
        call: cleanMotto(event.npc.call || event.npc.fullName || 'Khách quen', 36),
        job: cleanMotto(event.npc.job || 'người phố chợ', 32),
        topic: typeof event.npc.topic === 'string' ? event.npc.topic : undefined,
        question: typeof event.npc.question === 'string' ? event.npc.question : undefined,
      }
    : undefined;

  const story = makeStory(seed, event.R ?? null, storySlot, pid, safeNpcForStory, year);
  const tag = Array.isArray(story?.tags) && story.tags[0] ? story.tags[0] : 'CD-chung';
  const yongRaw = state.incarnation?.chart?.yong?.primary || state.player?.yong?.primary || null;
  const tpl = followupForStoryTag(tag, yongRaw);
  const npcLabel = cleanMotto(
    event.npc?.call || event.npc?.fullName || 'Khách quen ghé lại',
    40,
  );

  const created = sanitizeFollowup(
    {
      clues: tpl.clues,
      date: safeToday,
      done: false,
      hallId,
      kind: event.kind === 'desk' ? 'sanh' : 'followup',
      npcLabel,
      slot: slotKey,
      tag,
      targetKey: tpl.targetKey,
    },
    safeToday,
  );

  sg.threads.followup = created;
  return created;
}

export function buildMinhVanTamAn(saga, ctx, mottoOverride = '') {
  const safeCtx = ctx && typeof ctx === 'object' ? ctx : buildEvalContext({});
  const choices = saga?.choices || {};
  let cp = 0;
  let tn = 0;
  let qb = 0;
  for (const qId of MAIN_QUEST_IDS) {
    if (choices[qId] === 'chinh_phap') cp += 1;
    else if (choices[qId] === 'thuc_nghe') tn += 1;
    else if (choices[qId] === 'quyen_bien') qb += 1;
  }

  let pathPhrase = 'dung hòa học lý, tay nghề và nhân tâm';
  if (cp >= tn && cp >= qb && cp > 0) {
    pathPhrase = 'lấy cổ học soi đường, phân minh từng nguyên lý';
  } else if (tn >= cp && tn >= qb && tn > 0) {
    pathPhrase = 'lấy mồ hôi tay nghề và nếp sống điều độ dựng chữ tín';
  } else if (qb > 0) {
    pathPhrase = 'lấy lòng nhân hậu kết nối muôn người, hóa giải khúc mắc';
  }

  const mottoClean = cleanMotto(mottoOverride || saga?.threads?.motto || '', SAGA_MOTTO_MAX);
  const tail = mottoClean
    ? `Tâm niệm khắc ghi: «${mottoClean}».`
    : 'Xuống núi giữ chén trà ấm giữa đời thường.';

  const rawText = `Tâm Ấn ${safeCtx.tienPhu.name} (hành ${safeCtx.yongElementVi}): người lữ khách ${pathPhrase}. ${tail}`;
  return cleanMotto(rawText, SAGA_INSCRIPTION_MAX);
}

export function submitMotto(state, rawText, ctx) {
  const safeCtx = ctx && typeof ctx === 'object' ? ctx : buildEvalContext({ state });
  const sg = sagaState(state, safeCtx.today);

  const textStr = String(rawText ?? '');
  const level = crisisCheck(textStr);

  if (level === 'A' || level === 'C') {
    setCrisisFlag(level, safeCtx.now.getTime());
    const reply = crisisReply(level, 'van_coc');
    return {
      ok: false,
      crisisLevel: level,
      motto: '',
      inscription: sg.threads.inscription || '',
      reasonVi: `${reply.line} ${reply.block}`,
    };
  }

  const motto = cleanMotto(textStr, SAGA_MOTTO_MAX);
  if (!motto) {
    return {
      ok: false,
      crisisLevel: null,
      motto: '',
      inscription: sg.threads.inscription || '',
      reasonVi: 'Hãy viết ít nhất đôi lời chân thật để khắc vào Minh Văn Tâm Ấn.',
    };
  }

  const inscription = buildMinhVanTamAn(sg, safeCtx, motto);
  sg.threads.motto = motto;
  sg.threads.inscription = inscription;
  setSagaFlag(state, 'm15_motto_set', true, safeCtx.today);

  if (level === 'B') {
    return {
      ok: true,
      crisisLevel: 'B',
      motto,
      inscription,
      reasonVi: CRISIS_B_STRIP,
    };
  }

  return {
    ok: true,
    crisisLevel: null,
    motto,
    inscription,
    reasonVi: 'Đã khắc tâm niệm vào Minh Văn Tâm Ấn.',
  };
}

const DATED_CLAIMED_KEY_RE = /\d{4}-\d{2}-\d{2}$/;

function compareDatedClaimedKeysAsc(a, b) {
  const ma = a.match(DATED_CLAIMED_KEY_RE);
  const mb = b.match(DATED_CLAIMED_KEY_RE);
  const da = ma ? ma[0] : '';
  const db = mb ? mb[0] : '';
  if (da !== db) return da < db ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

function addClaimedKey(sg, claimKey) {
  if (!isSafeSagaKey(claimKey, 40)) return false;
  const exists = Object.prototype.hasOwnProperty.call(sg.claimed, claimKey);
  if (!exists && Object.keys(sg.claimed).length >= SAGA_MAX_CLAIMED) {
    const datedKeys = Object.keys(sg.claimed).filter((k) => DATED_CLAIMED_KEY_RE.test(k));
    if (datedKeys.length > 0) {
      datedKeys.sort(compareDatedClaimedKeysAsc);
      const excess = Object.keys(sg.claimed).length - SAGA_MAX_CLAIMED + 1;
      for (let i = 0; i < Math.min(excess, datedKeys.length); i++) {
        delete sg.claimed[datedKeys[i]];
      }
    }
  }
  sg.claimed[claimKey] = 1;
  sg.claimed = rebuildSortedMap(sg.claimed);
  return true;
}

export function completeSagaQuest(state, questId, approachId, ctx, grants = {}) {
  const baseCtx = ctx && typeof ctx === 'object' ? ctx : buildEvalContext({ state });
  const sg = sagaState(state, baseCtx.today);

  if (sg.done[questId]) {
    return {
      ok: false,
      reason: 'already_done',
      reasonVi: 'Nhiệm vụ này đã được hoàn thành trước đó.',
    };
  }

  if (!QUEST_BY_ID[questId] || !VALID_APPROACHES.includes(approachId) || sg.activeQuestId !== questId) {
    return {
      ok: false,
      reason: 'not_active',
      reasonVi: 'Nhiệm vụ này chưa mở hoặc hướng tiếp cận không hợp lệ.',
    };
  }

  const liveCtx = buildEvalContext({
    state,
    careerSummary: baseCtx.career?.summary ?? null,
    playerWorld: baseCtx.playerWorld,
    curRoomKey: baseCtx.curRoomKey,
    activeStation2D: baseCtx.activeStation2D,
    inHeaven: baseCtx.inHeaven,
    flying: baseCtx.flying,
    canFly: baseCtx.canFly,
    waterWalking: baseCtx.waterWalking,
    aboardBoat: baseCtx.aboardBoat,
    is3D: baseCtx.is3D,
    divinationEnabled: baseCtx.divinationEnabled,
    online: baseCtx.online,
    now: baseCtx.now,
    fatePid: baseCtx.fatePid,
  });

  const qEval = evaluateQuest(questId, liveCtx);
  const apEval = qEval?.approaches?.[approachId];
  if (!apEval || !apEval.met) {
    const missingStep = apEval?.steps?.find((s) => !s.met);
    return {
      ok: false,
      reason: 'conditions_unmet',
      reasonVi: missingStep
        ? `Chưa hoàn tất bước: ${missingStep.label}.`
        : 'Chưa đáp ứng đủ các điều kiện của hướng tiếp cận đã chọn.',
    };
  }

  if (!qEval.nearTurnIn.ok) {
    return {
      ok: false,
      reason: 'too_far_from_turnin',
      reasonVi: qEval.nearTurnIn.reasonVi,
    };
  }

  const costDong = apEval.costDong || 0;
  if (costDong > 0) {
    if (typeof grants?.spendDong === 'function') {
      const paid = grants.spendDong(costDong);
      if (!paid) {
        return {
          ok: false,
          reason: 'insufficient_dong',
          reasonVi: `Cần ${costDong} đồng để thực hiện phương án này.`,
        };
      }
    } else {
      const curXu = Math.max(0, Math.floor(Number(state?.life?.xu) || 0));
      if (curXu < costDong * DONG) {
        return {
          ok: false,
          reason: 'insufficient_dong',
          reasonVi: `Cần ${costDong} đồng để thực hiện phương án này.`,
        };
      }
      state.life.xu = curXu - costDong * DONG;
      state.life.spent = (Number(state.life.spent) || 0) + costDong;
    }
  }

  const claimKey = `quest:${questId}`;
  let pkGained = 0;
  let dongEarned = 0;

  if (!sg.claimed[claimKey]) {
    const pkCap = Math.max(0, Math.min(SAGA_PK_MAX, Math.round(apEval.reward.pk || 0)));
    const dongCap = Math.max(0, Math.min(SAGA_DONG_MAX, Math.round(apEval.reward.dong || 0)));

    if (typeof grants?.grantPhucOnce === 'function') {
      pkGained = Math.max(0, Math.min(SAGA_PK_MAX, Number(grants.grantPhucOnce(claimKey, pkCap)) || 0));
    } else {
      pkGained = pkCap;
      if (typeof state.phucKhi === 'number') state.phucKhi += pkGained;
      state.xp = (Number(state.xp) || 0) + pkGained;
    }

    if (typeof grants?.earnDong === 'function') {
      dongEarned = Math.max(0, Math.min(SAGA_DONG_MAX, Number(grants.earnDong(dongCap)) || 0));
    } else {
      dongEarned = dongCap;
      if (state.life && typeof state.life === 'object') {
        state.life.xu = Math.max(0, Math.floor(Number(state.life.xu) || 0)) + dongEarned * DONG;
        state.life.earned = (Number(state.life.earned) || 0) + dongEarned;
      }
    }

    if (apEval.reward.amDuc > 0) {
      if (typeof grants?.adjustAmDuc === 'function') {
        grants.adjustAmDuc(apEval.reward.amDuc);
      } else if (state.life && typeof state.life === 'object') {
        if (!state.life.amduc || typeof state.life.amduc !== 'object') {
          state.life.amduc = { score: 0, streak: 0, paused: null, saveReady: false, day: null, que: null, log: [] };
        }
        state.life.amduc.score = Math.round(((Number(state.life.amduc.score) || 0) + apEval.reward.amDuc) * 100) / 100;
      }
    }

    addClaimedKey(sg, claimKey);
  }

  let perkGranted = null;
  if (apEval.reward.perk) {
    setSagaPerk(state, apEval.reward.perk, apEval.reward.perkValue ?? true, liveCtx.today);
    perkGranted = apEval.reward.perk;
  }
  if (apEval.reward.flagGrant) {
    setSagaFlag(state, apEval.reward.flagGrant, true, liveCtx.today);
  }

  const echo = apEval.reward.echo;
  const { nextQuestId } = recordQuestCompletion(
    state,
    questId,
    approachId,
    echo,
    liveCtx.now.getTime(),
    liveCtx.today,
  );

  if (questId === 'm15' && !sg.threads.inscription) {
    const postCtx = buildEvalContext({
      ...baseCtx,
      state,
      careerSummary: baseCtx.careerSummary ?? baseCtx.career?.summary ?? null,
    });
    sg.threads.inscription = buildMinhVanTamAn(sg, postCtx, sg.threads.motto);
  }

  if (nextQuestId) {
    ensureStepBase(state, nextQuestId, captureStepSnapshot(state, liveCtx.career?.summary), liveCtx.today);
  }

  return {
    ok: true,
    questId,
    approachId,
    pkGained,
    dongNet: dongEarned - costDong,
    perkGranted,
    echo,
    nextQuestId,
  };
}

function awardDailySagaPhuc(state, sg, dailyKey, rawPk, grants) {
  const room = Math.max(0, SAGA_DAILY_PK_CAP - (sg.daily.pkGain || 0));
  const capped = Math.max(0, Math.min(SAGA_PK_MAX, room, Math.round(rawPk || 0)));
  if (capped <= 0) return 0;
  let gained = capped;
  if (typeof grants?.grantPhucDaily === 'function') {
    gained = Math.max(0, Math.min(room, Number(grants.grantPhucDaily(dailyKey, capped)) || 0));
  } else {
    if (typeof state.phucKhi === 'number') state.phucKhi += gained;
    state.xp = (Number(state.xp) || 0) + gained;
  }
  sg.daily.pkGain = Math.min(SAGA_DAILY_PK_CAP, (sg.daily.pkGain || 0) + gained);
  return gained;
}

function awardOnceSagaPhuc(state, sg, claimKey, rawPk, grants) {
  if (sg.claimed[claimKey]) return 0;
  const capped = Math.max(0, Math.min(SAGA_PK_MAX, Math.round(rawPk || 0)));
  let gained = capped;
  if (typeof grants?.grantPhucOnce === 'function') {
    gained = Math.max(0, Math.min(SAGA_PK_MAX, Number(grants.grantPhucOnce(claimKey, capped)) || 0));
  } else {
    if (typeof state.phucKhi === 'number') state.phucKhi += gained;
    state.xp = (Number(state.xp) || 0) + gained;
  }
  addClaimedKey(sg, claimKey);
  return gained;
}

function awardSagaDong(state, rawDong, grants) {
  const capped = Math.max(0, Math.min(SAGA_DONG_MAX, Math.round(rawDong || 0)));
  if (capped <= 0) return 0;
  if (typeof grants?.earnDong === 'function') {
    return Math.max(0, Math.min(SAGA_DONG_MAX, Number(grants.earnDong(capped)) || 0));
  }
  if (state.life && typeof state.life === 'object') {
    state.life.xu = Math.max(0, Math.floor(Number(state.life.xu) || 0)) + capped * DONG;
    state.life.earned = (Number(state.life.earned) || 0) + capped;
  }
  return capped;
}

export function claimThreadMilestone(state, threadKey, ctx, grants = {}) {
  const baseCtx = ctx && typeof ctx === 'object' ? ctx : buildEvalContext({ state });
  const sg = sagaState(state, baseCtx.today);
  const liveCtx = buildEvalContext({
    ...baseCtx,
    state,
    careerSummary: baseCtx.careerSummary ?? baseCtx.career?.summary ?? null,
  });
  const threads = evaluateThreads(liveCtx);
  const key = String(threadKey || '').trim();

  if (key === 't1' || key === 'followup' || key === 't1:followup' || key === 't1_followup') {
    if (!threads.t1.followup || threads.t1.doneToday) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: 'Hôm nay chưa có hoặc đã hoàn tất lượt gặp lại khách quen.' };
    }
    if (key !== 't1_followup' && !threads.t1.verified) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: 'Cần đối chiếu đủ 2 manh mối xác thực của khách quen trước khi nhận lễ tạ.' };
    }
    sg.threads.followup = { ...sg.threads.followup, done: true };
    sg.daily.followupDone = true;
    const pkGained = awardDailySagaPhuc(state, sg, `t1:${liveCtx.today}`, threads.t1.reward.pk, grants);
    const dongGained = awardSagaDong(state, threads.t1.reward.dong, grants);
    return { ok: true, pkGained, dongGained };
  }

  if (key === 't2' || key.startsWith('t2:')) {
    const claimKey = key.startsWith('t2:') && isSafeSagaKey(key, 40) ? key : `t2:${liveCtx.today}`;
    if (sg.claimed[claimKey]) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: 'Đã nhận thưởng Nhịp Tiết Khí kỳ này.' };
    }
    if (!threads.t2.met) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: 'Hãy xem Bảng Lịch, dâng trầm hương hoặc thưởng trà thuận tiết khí trước khi nhận.' };
    }
    addClaimedKey(sg, claimKey);
    const pkGained = awardDailySagaPhuc(state, sg, claimKey, threads.t2.reward.pk, grants);
    const dongGained = awardSagaDong(state, threads.t2.reward.dong, grants);
    return { ok: true, pkGained, dongGained };
  }

  if (key.startsWith('t3:career:')) {
    const tier = Math.floor(Number(key.slice('t3:career:'.length)) || 0);
    if (tier <= 0 || !isSafeSagaKey(key, 40)) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: 'Mốc Chân Nghề không hợp lệ.' };
    }
    if (sg.claimed[key]) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: 'Mốc Đồng Hành Chân Nghề này đã nhận thưởng.' };
    }
    if (liveCtx.career.totalDone < tier) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: `Cần hoàn thành ít nhất ${tier} đơn Chân Nghề trước.` };
    }
    const pkGained = awardOnceSagaPhuc(state, sg, key, Math.min(SAGA_PK_MAX, 8 + tier * 2), grants);
    const dongGained = awardSagaDong(state, 15 + tier * 5, grants);
    return { ok: true, pkGained, dongGained };
  }

  const arcMatch = threads.t3.arcs.find((a) => key === a.id || key === `t3:${a.id}`);
  if (arcMatch) {
    const claimKey = `t3:${arcMatch.id}`;
    if (sg.claimed[claimKey]) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: 'Mốc Đồng Hành Chân Nghề này đã nhận thưởng.' };
    }
    if (!arcMatch.complete) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: `Cần hoàn thành đủ các đơn ${arcMatch.questIds.join(', ').toUpperCase()} trước.` };
    }
    const pkGained = awardOnceSagaPhuc(state, sg, claimKey, arcMatch.reward.pk, grants);
    const dongGained = awardSagaDong(state, arcMatch.reward.dong, grants);
    return { ok: true, pkGained, dongGained };
  }

  if (key === 't4' || key === 't4:tea' || key === 't4_tea') {
    const claimKey = `t4_tea:${liveCtx.today}`;
    if (sg.claimed[claimKey] || !threads.t4.teaLead.met) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: 'Hãy ghé Trà Thất lắng nghe chuyện trò trong ngày trước khi nhận.' };
    }
    addClaimedKey(sg, claimKey);
    const pkGained = awardDailySagaPhuc(state, sg, claimKey, threads.t4.teaLead.reward.pk, grants);
    const dongGained = awardSagaDong(state, threads.t4.teaLead.reward.dong, grants);
    return { ok: true, pkGained, dongGained };
  }

  if (key === 't4:fate' || key === 't4_fate' || key === 'fate') {
    const claimKey = `t4_fate:${liveCtx.today}`;
    if (sg.claimed[claimKey] || !liveCtx.fateDoneToday) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: 'Cần hoàn thành công việc thực địa đúng canh giờ và đại lộ trước.' };
    }
    addClaimedKey(sg, claimKey);
    const pkGained = awardDailySagaPhuc(state, sg, claimKey, threads.t4.fateRiddle.reward.pk, grants);
    const dongGained = awardSagaDong(state, threads.t4.fateRiddle.reward.dong, grants);
    return { ok: true, pkGained, dongGained };
  }

  const legNormalized = key.replace('t4:', 't4_');
  const legMilestone = threads.t4.legacyEchoes.milestones.find((m) => m.id === legNormalized);
  if (legMilestone) {
    const claimKey = legMilestone.id.replace('t4_', 't4:');
    if (sg.claimed[claimKey]) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: 'Dấu ấn hành trình này đã được ghi nhận.' };
    }
    if (!legMilestone.met) {
      return { ok: false, pkGained: 0, dongGained: 0, reasonVi: 'Chưa đạt cột mốc trải nghiệm tương ứng.' };
    }
    setSagaFlag(state, 'rebornEchoSeen', 1, liveCtx.today);
    const pkGained = awardOnceSagaPhuc(state, sg, claimKey, legMilestone.reward.pk, grants);
    const dongGained = awardSagaDong(state, legMilestone.reward.dong, grants);
    return { ok: true, pkGained, dongGained };
  }

  return { ok: false, pkGained: 0, dongGained: 0, reasonVi: 'Không tìm thấy mốc mạch phụ cần nhận thưởng.' };
}

export function setTrackedTarget(state, target, today = undefined) {
  const safeToday = isIsoDateStr(today) ? today : todayStr(new Date());
  const sg = sagaState(state, safeToday);
  const fallbackId = sg.activeQuestId || 'm15';

  if (!target || typeof target !== 'object') {
    sg.tracked = { id: fallbackId, kind: 'main', manual: false };
    return sg.tracked;
  }

  const kind = VALID_TRACK_KINDS.includes(target.kind) ? target.kind : 'main';
  const id = isSafeSagaKey(target.id, 40) ? target.id : fallbackId;
  const manual = target.manual !== undefined ? Boolean(target.manual) : true;

  sg.tracked = {
    id: kind === 'main' && !QUEST_BY_ID[id] ? fallbackId : id,
    kind,
    manual,
  };
  return sg.tracked;
}

export function resolveActiveTrackerModel(ctx) {
  const safeCtx = ctx && typeof ctx === 'object' ? ctx : buildEvalContext({});
  const sg = safeCtx.saga;
  const tracked = sg.tracked || { id: sg.activeQuestId || 'm15', kind: 'main', manual: false };
  const threads = evaluateThreads(safeCtx);

  if (tracked.kind === 'followup' && threads.t1.active) {
    const uninspected = threads.t1.clues.find((c) => !c.inspected);
    return {
      kind: 'followup',
      id: 't1',
      title: threads.t1.title,
      stepText: uninspected ? uninspected.label : `Gặp lại ${threads.t1.followup?.npcLabel || 'khách quen'}`,
      progress: `${threads.t1.clues.filter((c) => c.inspected).length}/${threads.t1.clues.length}`,
      pct: threads.t1.verified ? 100 : 50,
      readyToTurnIn: threads.t1.claimable,
      manual: tracked.manual,
      target: threads.t1.waypoint,
    };
  }

  if (tracked.kind === 'fate') {
    const fr = threads.t4.fateRiddle;
    return {
      kind: 'fate',
      id: fr.questId,
      title: fr.questName,
      stepText: fr.riddleVi,
      progress: fr.doneToday ? '1/1' : '0/1',
      pct: fr.doneToday ? 100 : 0,
      readyToTurnIn: fr.claimable,
      manual: tracked.manual,
      target: fr.waypoint,
    };
  }

  if (tracked.kind === 'career') {
    const activeArc = threads.t3.arcs.find((a) => a.id === tracked.id)
      || threads.t3.arcs.find((a) => !a.complete)
      || threads.t3.arcs[0];
    if (activeArc) {
      return {
        kind: 'career',
        id: activeArc.id,
        title: activeArc.title,
        stepText: activeArc.summary,
        progress: `${activeArc.doneCount}/${activeArc.totalCount}`,
        pct: Math.round((activeArc.doneCount / Math.max(1, activeArc.totalCount)) * 100),
        readyToTurnIn: activeArc.claimable,
        manual: tracked.manual,
        target: activeArc.waypoint,
      };
    }
  }

  const mainId = tracked.kind === 'main' && QUEST_BY_ID[tracked.id] && tracked.manual
    ? tracked.id
    : sg.activeQuestId;

  if (mainId && QUEST_BY_ID[mainId]) {
    const qEval = evaluateQuest(mainId, safeCtx);
    const ap = qEval.activeApproachEval;
    const nextStep = ap.steps.find((s) => !s.met);
    return {
      kind: 'main',
      id: mainId,
      activeQuestId: sg.activeQuestId,
      title: qEval.title,
      approachId: ap.id,
      approachName: ap.name,
      approachReady: ap.met,
      stepText: nextStep
        ? nextStep.label
        : qEval.nearTurnIn.ok
          ? `Sẵn sàng hoàn tất tại ${qEval.turnIn.label}`
          : `Tới ${qEval.turnIn.label} để bàn giao`,
      progress: ap.progress,
      pct: ap.pct,
      readyToTurnIn: ap.canComplete,
      manual: tracked.manual,
      target: qEval.nextWaypoint,
    };
  }

  if (threads.t1.active) {
    return {
      kind: 'followup',
      id: 't1',
      title: threads.t1.title,
      stepText: threads.t1.summary,
      progress: threads.t1.verified ? '2/2' : '0/2',
      pct: threads.t1.verified ? 100 : 0,
      readyToTurnIn: threads.t1.claimable,
      manual: false,
      target: threads.t1.waypoint,
    };
  }

  return {
    kind: 'main',
    id: 'm15',
    title: threads.t2.title,
    stepText: threads.t2.hintVi,
    progress: threads.t2.met ? '1/1' : '0/1',
    pct: threads.t2.met ? 100 : 0,
    readyToTurnIn: threads.t2.claimable,
    manual: false,
    target: threads.t2.waypoint,
  };
}
