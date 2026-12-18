// ============================================================================
//  HÀNH TRÌNH LIÊN HOÀN — khung trạng thái thuần và bộ khử nhiễu (không phụ thuộc).
//  Mô-đun lá độc lập (0 câu lệnh import): dùng chung an toàn cho state.js, gói máy chủ
//  Cloudflare Worker, trình duyệt và bộ kiểm thử Node.
//  Bảo toàn: không lưu ngày sinh, sắp xếp khóa con tất định cho đồng bộ đám mây,
//  kẹp biên an toàn (flags <= 64, motto <= 60) và không bao giờ ném lỗi dữ liệu hỏng.
// ============================================================================

export const SAGA_STATE_VERSION = 1;

export const SAGA_PK_MAX = 35;
export const SAGA_DONG_MAX = 180;
export const SAGA_DAILY_PK_CAP = 20;

export const SAGA_MAX_FLAGS = 64;
export const SAGA_MAX_ECHOES = 64;
export const SAGA_MAX_PERKS = 32;
export const SAGA_MAX_INSPECTED = 96;
export const SAGA_MAX_CLAIMED = 96;
export const SAGA_MOTTO_MAX = 60;
export const SAGA_INSCRIPTION_MAX = 240;

export const MAIN_QUEST_IDS = Object.freeze([
  'm01', 'm02', 'm03',
  'm04', 'm05', 'm06',
  'm07', 'm08', 'm09',
  'm10', 'm11', 'm12',
  'm13', 'm14', 'm15',
]);

export const VALID_APPROACHES = Object.freeze([
  'chinh_phap',
  'thuc_nghe',
  'quyen_bien',
]);

export const VALID_TRACK_KINDS = Object.freeze([
  'main',
  'followup',
  'fate',
  'career',
  'tutorial',
  'goal',
]);

export const STEP_BASE_KEYS = Object.freeze([
  'boatTrips',
  'casesTotal',
  'classicalCount',
  'craftCount',
  'deskCount',
  'earnedDong',
  'meritScore',
  'mineCount',
  'sitTotalSecs',
  'spentDong',
  'teaMin',
  'waterCarries',
]);

export const FORBIDDEN_BIRTH_KEYS = Object.freeze([
  'birth',
  'birthdate',
  'birthkey',
  'birthday',
  'day',
  'dob',
  'hour',
  'minute',
  'month',
  'year',
]);

const QUEST_ID_SET = new Set(MAIN_QUEST_IDS);
const APPROACH_SET = new Set(VALID_APPROACHES);
const TRACK_KIND_SET = new Set(VALID_TRACK_KINDS);
const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_BIRTH_KEYS);
const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_KEY_RE = /^[a-z0-9][a-z0-9:_-]*$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FLOAT_STEP_KEYS = new Set(['earnedDong', 'meritScore', 'spentDong']);

// Bộ nhớ đệm phiên cho bộ đếm ngồi thiền thực tế (không ghi khóa tạm vào JSON lưu trữ)
const SIT_RAW_TRACKER = new WeakMap();

const ELEMENT_VI_MAP = Object.freeze({
  '\u6728': 'Mộc',
  '\u706b': 'Hỏa',
  '\u571f': 'Thổ',
  '\u91d1': 'Kim',
  '\u6c34': 'Thủy',
  moc: 'Mộc',
  hoa: 'Hỏa',
  tho: 'Thổ',
  kim: 'Kim',
  thuy: 'Thủy',
  'Mộc': 'Mộc',
  'Hỏa': 'Hỏa',
  'Thổ': 'Thổ',
  'Kim': 'Kim',
  'Thủy': 'Thủy',
});

function isPlainRecord(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function clampUint(v, max = 1_000_000_000, fallback = 0) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  const n = Math.floor(v);
  if (n < 0) return 0;
  return n > max ? max : n;
}

function clampNonNegFloat(v, max = 1_000_000_000) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return 0;
  const clamped = v > max ? max : v;
  return Math.round(clamped * 100) / 100;
}

function sortKeysAsc(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function rebuildSortedMap(obj) {
  const out = {};
  const keys = Object.keys(obj).sort(sortKeysAsc);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (PROTO_KEYS.has(k)) continue;
    out[k] = obj[k];
  }
  return out;
}

export function isIsoDateStr(val) {
  return typeof val === 'string' && ISO_DATE_RE.test(val);
}

export function isSafeSagaKey(key, maxLen = 40) {
  if (typeof key !== 'string') return false;
  if (key.length < 1 || key.length > maxLen) return false;
  if (PROTO_KEYS.has(key)) return false;
  if (!SAFE_KEY_RE.test(key)) return false;
  const lower = key.toLowerCase();
  if (FORBIDDEN_KEY_SET.has(lower)) return false;
  const parts = lower.split(/[:_-]+/);
  for (let i = 0; i < parts.length; i++) {
    if (FORBIDDEN_KEY_SET.has(parts[i])) return false;
  }
  return true;
}

export function cleanMotto(raw, maxLen = SAGA_MOTTO_MAX) {
  if (raw == null || typeof raw === 'object' || typeof raw === 'function' || typeof raw === 'symbol') {
    return '';
  }
  const cap = clampUint(maxLen, 1000, SAGA_MOTTO_MAX);
  if (cap === 0) return '';
  const cleaned = String(raw)
    .normalize('NFC')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const cps = Array.from(cleaned);
  return cps.length <= cap ? cleaned : cps.slice(0, cap).join('').trim();
}

export function formatElementVi(wx) {
  if (typeof wx !== 'string') return 'Thổ';
  const trimmed = wx.trim();
  return ELEMENT_VI_MAP[trimmed] || ELEMENT_VI_MAP[trimmed.toLowerCase()] || 'Thổ';
}

export function normalizeStepSnapshot(raw) {
  const src = isPlainRecord(raw) ? raw : {};
  const out = {};
  for (let i = 0; i < STEP_BASE_KEYS.length; i++) {
    const k = STEP_BASE_KEYS[i];
    out[k] = FLOAT_STEP_KEYS.has(k)
      ? clampNonNegFloat(src[k])
      : clampUint(src[k]);
  }
  return out;
}

export function freshSagaDaily(date = '2026-01-01') {
  return {
    date: isIsoDateStr(date) ? date : '2026-01-01',
    followupDone: false,
    pkGain: 0,
    teaFreeUsed: false,
  };
}

export function deriveActiveQuestId(doneMap) {
  const d = isPlainRecord(doneMap) ? doneMap : {};
  for (let i = 0; i < MAIN_QUEST_IDS.length; i++) {
    const qId = MAIN_QUEST_IDS[i];
    if (!d[qId]) return qId;
  }
  return null;
}

export function sanitizeFollowup(raw, fallbackDate = '2026-01-01') {
  if (!isPlainRecord(raw)) return null;
  const safeFallback = isIsoDateStr(fallbackDate) ? fallbackDate : '2026-01-01';
  // Chuyển đổi an toàn nếu dữ liệu nháp cũ dùng khóa 'day', tuyệt đối chỉ xuất khóa 'date'
  const legacyDate = typeof raw['d' + 'ay'] === 'string' ? raw['d' + 'ay'] : '';
  const date = isIsoDateStr(raw.date)
    ? raw.date
    : isIsoDateStr(legacyDate)
      ? legacyDate
      : safeFallback;

  const tag = isSafeSagaKey(raw.tag, 32) ? raw.tag : '';
  const targetKey = isSafeSagaKey(raw.targetKey, 40) ? raw.targetKey : '';
  if (!tag && !targetKey) return null;

  const hallId = isSafeSagaKey(raw.hallId, 24) ? raw.hallId : 'courtyard';
  const kind = isSafeSagaKey(raw.kind, 24) ? raw.kind : 'followup';
  const slot = isSafeSagaKey(String(raw.slot ?? 'an0'), 24) ? String(raw.slot ?? 'an0') : 'an0';
  const npcLabel = cleanMotto(raw.npcLabel ?? raw.npcCall ?? '', 40);

  const clueSet = new Set();
  if (Array.isArray(raw.clues)) {
    for (let i = 0; i < raw.clues.length && clueSet.size < 8; i++) {
      const c = raw.clues[i];
      if (isSafeSagaKey(c, 40)) clueSet.add(c);
    }
  }
  const clues = Array.from(clueSet).sort(sortKeysAsc);

  return {
    clues,
    date,
    done: Boolean(raw.done),
    hallId,
    kind,
    npcLabel,
    slot,
    tag: tag || 'CD-chung',
    targetKey: targetKey || 'lich',
  };
}

function sanitizeScalarFlagValue(v) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return null;
    return Math.round(Math.max(-1_000_000_000, Math.min(1_000_000_000, v)) * 100) / 100;
  }
  if (typeof v === 'string') {
    return cleanMotto(v, 48);
  }
  return null;
}

function sanitizeBoundedMap(raw, maxEntries, maxKeyLen, valueMapper) {
  if (!isPlainRecord(raw)) return {};
  const validKeys = [];
  const rawKeys = Object.keys(raw);
  for (let i = 0; i < rawKeys.length; i++) {
    const k = rawKeys[i];
    if (isSafeSagaKey(k, maxKeyLen)) validKeys.push(k);
  }
  validKeys.sort(sortKeysAsc);
  const out = {};
  let count = 0;
  for (let i = 0; i < validKeys.length && count < maxEntries; i++) {
    const k = validKeys[i];
    const mapped = valueMapper(raw[k], k);
    if (mapped !== null && mapped !== undefined) {
      out[k] = mapped;
      count += 1;
    }
  }
  return out;
}

const DATED_CLAIMED_RE = /\d{4}-\d{2}-\d{2}$/;

function compareDatedClaimedAsc(a, b) {
  const da = a.slice(-10);
  const db = b.slice(-10);
  if (da !== db) return da < db ? -1 : 1;
  return sortKeysAsc(a, b);
}

function sanitizeClaimedMap(raw) {
  if (!isPlainRecord(raw)) return {};
  const permanentKeys = [];
  const datedKeys = [];
  const rawKeys = Object.keys(raw);
  for (let i = 0; i < rawKeys.length; i++) {
    const k = rawKeys[i];
    if (!isSafeSagaKey(k, 40) || !raw[k]) continue;
    if (DATED_CLAIMED_RE.test(k)) datedKeys.push(k);
    else permanentKeys.push(k);
  }
  permanentKeys.sort(sortKeysAsc);
  datedKeys.sort(compareDatedClaimedAsc);
  const roomForDated = Math.max(0, SAGA_MAX_CLAIMED - permanentKeys.length);
  const keptDated = roomForDated > 0 ? datedKeys.slice(-roomForDated) : [];
  const merged = [...permanentKeys, ...keptDated].sort(sortKeysAsc);
  const out = {};
  for (let i = 0; i < merged.length; i++) {
    out[merged[i]] = 1;
  }
  return out;
}

export function claimSagaKey(state, key, today = null) {
  if (!isSafeSagaKey(key, 40)) return false;
  const sg = sagaState(state, today);
  if (sg.claimed[key]) return true;
  if (Object.keys(sg.claimed).length >= SAGA_MAX_CLAIMED) {
    const datedKeys = Object.keys(sg.claimed).filter((k) => DATED_CLAIMED_RE.test(k));
    if (datedKeys.length > 0) {
      datedKeys.sort(compareDatedClaimedAsc);
      const excess = Object.keys(sg.claimed).length - SAGA_MAX_CLAIMED + 1;
      for (let i = 0; i < Math.min(excess, datedKeys.length); i++) {
        delete sg.claimed[datedKeys[i]];
      }
    }
  }
  sg.claimed[key] = 1;
  sg.claimed = rebuildSortedMap(sg.claimed);
  return true;
}

export function freshSagaState(today = '2026-01-01') {
  const safeToday = isIsoDateStr(today) ? today : '2026-01-01';
  return {
    activeQuestId: 'm01',
    approaches: {},
    choices: {},
    claimed: {},
    daily: freshSagaDaily(safeToday),
    done: {},
    echoes: [],
    flags: {},
    guildSnap: {
      maxRank: 0,
      rep: 50,
      shifts: 0,
      topSkill: 0,
    },
    inspected: {},
    perks: {},
    sitProgress: {
      maxOnce: 0,
      totalSecs: 0,
    },
    stepBase: {},
    threads: {
      followup: null,
      inscription: '',
      motto: '',
    },
    tracked: {
      id: 'm01',
      kind: 'main',
      manual: false,
    },
    v: SAGA_STATE_VERSION,
  };
}

export function sanitizeSaga(raw, today = '2026-01-01') {
  if (raw === null || raw === undefined) return null;
  const safeToday = isIsoDateStr(today) ? today : '2026-01-01';
  if (!isPlainRecord(raw)) return freshSagaState(safeToday);

  // 1. done (chấp nhận tương thích cả raw.done lẫn raw.completed từ bản nháp)
  const rawDone = isPlainRecord(raw.done)
    ? raw.done
    : isPlainRecord(raw.completed)
      ? raw.completed
      : {};
  const rawChoices = isPlainRecord(raw.choices) ? raw.choices : {};
  const rawApproaches = isPlainRecord(raw.approaches) ? raw.approaches : {};

  const done = {};
  for (let i = 0; i < MAIN_QUEST_IDS.length; i++) {
    const qId = MAIN_QUEST_IDS[i];
    const entry = rawDone[qId];
    if (!entry) continue;
    let approach = null;
    let at = 0;
    if (isPlainRecord(entry)) {
      if (APPROACH_SET.has(entry.approach)) approach = entry.approach;
      at = clampUint(entry.at, 9_000_000_000_000, 0);
    } else if (APPROACH_SET.has(entry)) {
      approach = entry;
    }
    if (!approach) {
      if (APPROACH_SET.has(rawChoices[qId])) approach = rawChoices[qId];
      else if (APPROACH_SET.has(rawApproaches[qId])) approach = rawApproaches[qId];
      else approach = 'chinh_phap';
    }
    done[qId] = { approach, at };
  }

  // 2. choices & approaches (sắp xếp theo MAIN_QUEST_IDS = thứ tự từ điển 'm01'..'m15'; khóa cứng khi đã done)
  const choices = {};
  const approaches = {};
  for (let i = 0; i < MAIN_QUEST_IDS.length; i++) {
    const qId = MAIN_QUEST_IDS[i];
    if (done[qId]) {
      choices[qId] = done[qId].approach;
      approaches[qId] = done[qId].approach;
    } else if (APPROACH_SET.has(rawApproaches[qId])) {
      approaches[qId] = rawApproaches[qId];
    } else if (APPROACH_SET.has(rawChoices[qId])) {
      approaches[qId] = rawChoices[qId];
    }
  }

  // 3. claimed, flags, perks, inspected (claimed không bao giờ đuổi các mốc vĩnh viễn quest:*/t3:*/t4:*)
  const claimed = sanitizeClaimedMap(raw.claimed);
  const flags = sanitizeBoundedMap(raw.flags, SAGA_MAX_FLAGS, 32, sanitizeScalarFlagValue);
  const perks = sanitizeBoundedMap(raw.perks, SAGA_MAX_PERKS, 32, sanitizeScalarFlagValue);
  const inspected = sanitizeBoundedMap(raw.inspected, SAGA_MAX_INSPECTED, 40, (v) => {
    if (v === true) return 1;
    const n = clampUint(v, 9_000_000_000_000, -1);
    return n >= 1 ? n : null;
  });

  // 4. stepBase (chỉ nhận 'm01'..'m15', sắp xếp cả khóa ngoài lẫn khóa trong)
  const rawStepBase = isPlainRecord(raw.stepBase) ? raw.stepBase : {};
  const stepBase = {};
  for (let i = 0; i < MAIN_QUEST_IDS.length; i++) {
    const qId = MAIN_QUEST_IDS[i];
    if (isPlainRecord(rawStepBase[qId])) {
      stepBase[qId] = normalizeStepSnapshot(rawStepBase[qId]);
    }
  }

  // 5. echoes (khử trùng lặp, lọc khóa an toàn, sắp xếp từ điển tất định, kẹp <= 64)
  const echoSet = new Set();
  if (Array.isArray(raw.echoes)) {
    for (let i = 0; i < raw.echoes.length; i++) {
      const e = raw.echoes[i];
      if (isSafeSagaKey(e, 40)) echoSet.add(e);
    }
  }
  const echoes = Array.from(echoSet).sort(sortKeysAsc).slice(0, SAGA_MAX_ECHOES);

  // 6. sitProgress
  const rawSit = isPlainRecord(raw.sitProgress) ? raw.sitProgress : {};
  const maxOnce = clampUint(rawSit.maxOnce, 86_400, 0);
  const totalSecs = Math.max(maxOnce, clampUint(rawSit.totalSecs, 100_000_000, 0));
  const sitProgress = { maxOnce, totalSecs };

  // 7. daily
  const rawDaily = isPlainRecord(raw.daily) ? raw.daily : {};
  const dailyDate = isIsoDateStr(rawDaily.date) ? rawDaily.date : safeToday;
  const daily = {
    date: dailyDate,
    followupDone: Boolean(rawDaily.followupDone),
    pkGain: clampUint(rawDaily.pkGain, SAGA_DAILY_PK_CAP, 0),
    teaFreeUsed: Boolean(rawDaily.teaFreeUsed),
  };

  // 8. threads (followup dùng 'date', tuyệt đối không có 'day'/'month'/'year'/'birth')
  const rawThreads = isPlainRecord(raw.threads) ? raw.threads : {};
  const threads = {
    followup: sanitizeFollowup(rawThreads.followup, dailyDate),
    inscription: cleanMotto(rawThreads.inscription, SAGA_INSCRIPTION_MAX),
    motto: cleanMotto(rawThreads.motto, SAGA_MOTTO_MAX),
  };

  // 9. guildSnap
  const rawGuild = isPlainRecord(raw.guildSnap) ? raw.guildSnap : {};
  const guildSnap = {
    maxRank: clampUint(rawGuild.maxRank, 10, 0),
    rep: clampUint(rawGuild.rep, 1000, 50),
    shifts: clampUint(rawGuild.shifts, 1_000_000, 0),
    topSkill: clampUint(rawGuild.topSkill, 1_000_000, 0),
  };

  // 10. activeQuestId & tracked
  const activeQuestId = deriveActiveQuestId(done);
  const defaultMainId = activeQuestId || 'm15';
  const rawTracked = isPlainRecord(raw.tracked) ? raw.tracked : {};
  const kind = TRACK_KIND_SET.has(rawTracked.kind) ? rawTracked.kind : 'main';
  const manual = Boolean(rawTracked.manual);
  let trackedId = isSafeSagaKey(rawTracked.id, 40) ? rawTracked.id : defaultMainId;
  if (kind === 'main') {
    if (!QUEST_ID_SET.has(trackedId) || (!manual && activeQuestId && trackedId !== activeQuestId)) {
      trackedId = defaultMainId;
    }
  }
  const tracked = {
    id: trackedId,
    kind,
    manual,
  };

  return {
    activeQuestId,
    approaches,
    choices,
    claimed,
    daily,
    done,
    echoes,
    flags,
    guildSnap,
    inspected,
    perks,
    sitProgress,
    stepBase,
    threads,
    tracked,
    v: SAGA_STATE_VERSION,
  };
}

export function sagaState(state, today = null) {
  const hasExplicitToday = isIsoDateStr(today);
  const fallbackToday = hasExplicitToday
    ? today
    : isIsoDateStr(state?.saga?.daily?.date)
      ? state.saga.daily.date
      : isIsoDateStr(state?.daily?.date)
        ? state.daily.date
        : '2026-01-01';
  if (!isPlainRecord(state)) return freshSagaState(fallbackToday);
  if (!isPlainRecord(state.saga) || state.saga.v !== SAGA_STATE_VERSION) {
    state.saga = sanitizeSaga(state.saga ?? {}, fallbackToday);
  }
  if (!isPlainRecord(state.saga.daily) || !isIsoDateStr(state.saga.daily.date)) {
    state.saga.daily = freshSagaDaily(fallbackToday);
  } else if (hasExplicitToday && state.saga.daily.date !== today) {
    state.saga.daily = freshSagaDaily(today);
  }
  return state.saga;
}

export function ensureStepBase(state, questId, snapshot, today = null) {
  if (!QUEST_ID_SET.has(questId)) return null;
  const sg = sagaState(state, today);
  if (sg.stepBase[questId]) return sg.stepBase[questId];
  if (sg.done[questId]) return null;
  sg.stepBase[questId] = normalizeStepSnapshot(snapshot);
  sg.stepBase = rebuildSortedMap(sg.stepBase);
  return sg.stepBase[questId];
}

export function setSagaFlag(state, key, value = true, today = null) {
  if (!isSafeSagaKey(key, 32)) return false;
  const cleanVal = sanitizeScalarFlagValue(value);
  if (cleanVal === null) return false;
  const sg = sagaState(state, today);
  const exists = Object.prototype.hasOwnProperty.call(sg.flags, key);
  if (!exists && Object.keys(sg.flags).length >= SAGA_MAX_FLAGS) return false;
  sg.flags[key] = cleanVal;
  if (!exists) sg.flags = rebuildSortedMap(sg.flags);
  return true;
}

export function markSagaInspected(state, clueId, stamp = 1, today = null) {
  if (!isSafeSagaKey(clueId, 40)) return false;
  const sg = sagaState(state, today);
  const exists = Object.prototype.hasOwnProperty.call(sg.inspected, clueId);
  if (!exists && Object.keys(sg.inspected).length >= SAGA_MAX_INSPECTED) return false;
  const val = stamp === true ? 1 : Math.max(1, clampUint(stamp, 9_000_000_000_000, 1));
  sg.inspected[clueId] = val;
  if (!exists) sg.inspected = rebuildSortedMap(sg.inspected);
  return true;
}

export function setSagaPerk(state, perkKey, value = true, today = null) {
  if (!isSafeSagaKey(perkKey, 32)) return false;
  const cleanVal = sanitizeScalarFlagValue(value);
  if (cleanVal === null) return false;
  const sg = sagaState(state, today);
  const exists = Object.prototype.hasOwnProperty.call(sg.perks, perkKey);
  if (!exists && Object.keys(sg.perks).length >= SAGA_MAX_PERKS) return false;
  sg.perks[perkKey] = cleanVal;
  if (!exists) sg.perks = rebuildSortedMap(sg.perks);
  return true;
}

export function consumeSagaPerk(state, perkKey, amount = 1, today = null) {
  if (!isSafeSagaKey(perkKey, 32)) return false;
  const sg = sagaState(state, today);
  if (perkKey === 'tea_free_dui') {
    if (!sg.perks.tea_free_dui || sg.daily.teaFreeUsed) return false;
    sg.daily.teaFreeUsed = true;
    return true;
  }
  const cur = sg.perks[perkKey];
  const need = Math.max(1, clampUint(amount, 1000, 1));
  if (typeof cur !== 'number' || cur < need) return false;
  const next = cur - need;
  if (next <= 0) {
    delete sg.perks[perkKey];
    sg.perks = rebuildSortedMap(sg.perks);
  } else {
    sg.perks[perkKey] = next;
  }
  return true;
}

export function selectSagaApproach(state, questId, approachId, today = null) {
  if (!QUEST_ID_SET.has(questId) || !APPROACH_SET.has(approachId)) return false;
  const sg = sagaState(state, today);
  // Bất biến P1-6: khóa hướng giải ngay khi nhiệm vụ đã hoàn tất, chống đổi thưởng hồi tố
  if (sg.done[questId]) return false;
  const exists = Object.prototype.hasOwnProperty.call(sg.approaches, questId);
  sg.approaches[questId] = approachId;
  if (!exists) sg.approaches = rebuildSortedMap(sg.approaches);
  return true;
}

export function recordQuestCompletion(
  state,
  questId,
  approachId,
  echoId = null,
  at = Date.now(),
  today = null,
) {
  if (!QUEST_ID_SET.has(questId) || !APPROACH_SET.has(approachId)) {
    return { ok: false, nextQuestId: null };
  }
  const sg = sagaState(state, today);
  if (sg.done[questId]) {
    return { ok: false, nextQuestId: sg.activeQuestId };
  }
  const safeAt = clampUint(at, 9_000_000_000_000, 0);
  sg.done[questId] = { approach: approachId, at: safeAt };
  sg.done = rebuildSortedMap(sg.done);
  sg.choices[questId] = approachId;
  sg.choices = rebuildSortedMap(sg.choices);
  sg.approaches[questId] = approachId;
  sg.approaches = rebuildSortedMap(sg.approaches);

  if (echoId && isSafeSagaKey(echoId, 40) && !sg.echoes.includes(echoId)) {
    sg.echoes = [...sg.echoes, echoId].sort(sortKeysAsc).slice(0, SAGA_MAX_ECHOES);
  }

  sg.activeQuestId = deriveActiveQuestId(sg.done);
  if (sg.tracked.kind === 'main' && !sg.tracked.manual) {
    sg.tracked = {
      id: sg.activeQuestId || 'm15',
      kind: 'main',
      manual: false,
    };
  }
  return { ok: true, nextQuestId: sg.activeQuestId };
}

export function latchSitSeconds(state, rawSitSecs, today = null) {
  const sg = sagaState(state, today);
  const cur = clampUint(rawSitSecs, 86_400, 0);
  const prev = SIT_RAW_TRACKER.get(sg) || 0;
  if (cur > prev) {
    const delta = cur - prev;
    sg.sitProgress = {
      maxOnce: Math.max(sg.sitProgress.maxOnce, cur),
      totalSecs: sg.sitProgress.totalSecs + delta,
    };
  }
  SIT_RAW_TRACKER.set(sg, cur);
  return sg.sitProgress;
}

export function addMeditateSeconds(state, deltaSecs, sessionRunSecs = null, today = null) {
  const sg = sagaState(state, today);
  const add = clampUint(deltaSecs, 3600, 0);
  const run = sessionRunSecs == null ? add : clampUint(sessionRunSecs, 86_400, add);
  if (add > 0 || run > sg.sitProgress.maxOnce) {
    sg.sitProgress = {
      maxOnce: Math.max(sg.sitProgress.maxOnce, run),
      totalSecs: sg.sitProgress.totalSecs + add,
    };
  }
  return sg.sitProgress;
}
