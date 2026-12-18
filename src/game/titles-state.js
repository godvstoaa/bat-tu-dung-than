// ============================================================================
//  HỆ THỐNG DANH HIỆU ĐA NHIỆM VỤ — khung trạng thái thuần và bộ khử nhiễu.
//  Mô-đun lá độc lập (0 câu lệnh import): dùng chung an toàn cho state.js,
//  gói máy chủ Cloudflare Worker, trình duyệt và bộ kiểm thử Node.
//  Bất biến bảo toàn:
//   - Không chứa bất kỳ khóa ngày giờ sinh nào (hasBirth === false tuyệt đối)
//   - Khóa cấp 1 và khóa con trong unlocked/seen luôn sắp xếp từ điển tăng dần
//     để bảo đảm JSON.stringify(cloudBody) đồng nhất 100% giữa các thiết bị
//   - Không bao giờ ném lỗi trước dữ liệu thiếu hoặc hỏng khi hydrate()
// ============================================================================

export const TITLES_STATE_VERSION = 1;
export const DEFAULT_TITLE_ID = 'dh_khach_vang_lai';

export const TITLES_MAX_UNLOCKED = 128;
export const TITLES_MAX_SEEN = 128;
export const TITLES_KEY_MAX = 40;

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

const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_BIRTH_KEYS);
const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_TITLE_KEY_RE = /^[a-z0-9][a-z0-9_-]*$/i;
const STAMP_MAX = 9_000_000_000_000;
const HOME_SCORE_MAX = 100;

const SANITIZED_RECORDS = new WeakSet();

function isPlainRecord(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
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

function clampStamp(v) {
  if (v === true) return 1;
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  const n = Math.floor(v);
  if (n < 1) return 0;
  return n > STAMP_MAX ? STAMP_MAX : n;
}

function clampHomeScore(v) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return 0;
  const n = Math.round(v);
  if (n < 0) return 0;
  return n > HOME_SCORE_MAX ? HOME_SCORE_MAX : n;
}

export function isSafeTitleKey(key, maxLen = TITLES_KEY_MAX) {
  if (typeof key !== 'string') return false;
  const cap = typeof maxLen === 'number' && Number.isFinite(maxLen) && maxLen >= 1
    ? Math.floor(maxLen)
    : TITLES_KEY_MAX;
  if (key.length < 1 || key.length > cap) return false;
  if (PROTO_KEYS.has(key)) return false;
  if (!SAFE_TITLE_KEY_RE.test(key)) return false;
  const lower = key.toLowerCase();
  if (FORBIDDEN_KEY_SET.has(lower)) return false;
  const parts = lower.split(/[_-]+/);
  for (let i = 0; i < parts.length; i++) {
    if (FORBIDDEN_KEY_SET.has(parts[i])) return false;
  }
  return true;
}

function markSanitized(rec) {
  SANITIZED_RECORDS.add(rec);
  return rec;
}

export function freshTitlesState() {
  return markSanitized({
    equipped: null,
    homeScoreMax: 0,
    seen: { [DEFAULT_TITLE_ID]: true },
    showOverhead: true,
    unlocked: { [DEFAULT_TITLE_ID]: 1 },
    v: TITLES_STATE_VERSION,
  });
}

export function sanitizeTitlesState(raw) {
  if (!isPlainRecord(raw)) return freshTitlesState();

  const rawUnlocked = isPlainRecord(raw.unlocked) ? raw.unlocked : {};
  const candidateKeys = [];
  const rawKeys = Object.keys(rawUnlocked);
  for (let i = 0; i < rawKeys.length; i++) {
    const k = rawKeys[i];
    if (k === DEFAULT_TITLE_ID) continue;
    if (!isSafeTitleKey(k, TITLES_KEY_MAX)) continue;
    if (clampStamp(rawUnlocked[k]) >= 1) candidateKeys.push(k);
  }
  candidateKeys.sort(sortKeysAsc);

  const keptKeys = candidateKeys.slice(0, Math.max(0, TITLES_MAX_UNLOCKED - 1));
  const defaultStamp = clampStamp(rawUnlocked[DEFAULT_TITLE_ID]) || 1;
  const allUnlockedKeys = [DEFAULT_TITLE_ID, ...keptKeys].sort(sortKeysAsc);

  const unlocked = {};
  for (let i = 0; i < allUnlockedKeys.length; i++) {
    const k = allUnlockedKeys[i];
    unlocked[k] = k === DEFAULT_TITLE_ID ? defaultStamp : clampStamp(rawUnlocked[k]);
  }

  const rawSeen = isPlainRecord(raw.seen) ? raw.seen : null;
  const seenKeys = [];
  if (rawSeen) {
    const sKeys = Object.keys(rawSeen);
    for (let i = 0; i < sKeys.length; i++) {
      const k = sKeys[i];
      if (k === DEFAULT_TITLE_ID) continue;
      if (!Object.prototype.hasOwnProperty.call(unlocked, k)) continue;
      if (rawSeen[k] === true || rawSeen[k] === 1) seenKeys.push(k);
    }
  }
  seenKeys.sort(sortKeysAsc);
  const allSeenKeys = [DEFAULT_TITLE_ID, ...seenKeys.slice(0, Math.max(0, TITLES_MAX_SEEN - 1))].sort(sortKeysAsc);
  const seen = {};
  for (let i = 0; i < allSeenKeys.length; i++) {
    seen[allSeenKeys[i]] = true;
  }

  const equipped = isSafeTitleKey(raw.equipped, TITLES_KEY_MAX)
    && Object.prototype.hasOwnProperty.call(unlocked, raw.equipped)
    ? raw.equipped
    : null;

  const showOverhead = raw.showOverhead === undefined ? true : Boolean(raw.showOverhead);
  const homeScoreMax = clampHomeScore(raw.homeScoreMax);

  return markSanitized({
    equipped,
    homeScoreMax,
    seen,
    showOverhead,
    unlocked,
    v: TITLES_STATE_VERSION,
  });
}

export function titlesState(state) {
  if (!isPlainRecord(state)) return freshTitlesState();
  if (SANITIZED_RECORDS.has(state)) return state;
  if (!SANITIZED_RECORDS.has(state.titles)) {
    state.titles = sanitizeTitlesState(state.titles);
  }
  return state.titles;
}

export function cloneTitlesState(raw) {
  const src = SANITIZED_RECORDS.has(raw) ? raw : isPlainRecord(raw?.titles) ? raw.titles : raw;
  return sanitizeTitlesState(src);
}

export function isTitleUnlocked(state, titleId) {
  if (!isSafeTitleKey(titleId, TITLES_KEY_MAX)) return false;
  if (titleId === DEFAULT_TITLE_ID) return true;
  const ts = titlesState(state);
  return Object.prototype.hasOwnProperty.call(ts.unlocked, titleId) && ts.unlocked[titleId] >= 1;
}

export function unlockTitle(state, titleId, at = 1) {
  if (!isSafeTitleKey(titleId, TITLES_KEY_MAX)) return false;
  const ts = titlesState(state);
  if (Object.prototype.hasOwnProperty.call(ts.unlocked, titleId) && ts.unlocked[titleId] >= 1) {
    return false;
  }
  const existingKeys = Object.keys(ts.unlocked);
  if (existingKeys.length >= TITLES_MAX_UNLOCKED) return false;
  const safeAt = clampStamp(at) || 1;
  ts.unlocked[titleId] = safeAt;
  ts.unlocked = rebuildSortedMap(ts.unlocked);
  return true;
}

export function equipTitle(state, titleId = null) {
  const ts = titlesState(state);
  if (titleId === null || titleId === '') {
    ts.equipped = null;
    return true;
  }
  if (!isSafeTitleKey(titleId, TITLES_KEY_MAX)) return false;
  if (!Object.prototype.hasOwnProperty.call(ts.unlocked, titleId)) return false;
  ts.equipped = titleId;
  if (!Object.prototype.hasOwnProperty.call(ts.seen, titleId) && Object.keys(ts.seen).length < TITLES_MAX_SEEN) {
    ts.seen[titleId] = true;
    ts.seen = rebuildSortedMap(ts.seen);
  }
  return true;
}

export const equipTitleId = equipTitle;

export function setShowOverhead(state, show) {
  const ts = titlesState(state);
  ts.showOverhead = Boolean(show);
  return ts.showOverhead;
}

export function markTitleSeen(state, titleId) {
  if (!isSafeTitleKey(titleId, TITLES_KEY_MAX)) return false;
  const ts = titlesState(state);
  if (!Object.prototype.hasOwnProperty.call(ts.unlocked, titleId)) return false;
  if (Object.prototype.hasOwnProperty.call(ts.seen, titleId)) return true;
  if (Object.keys(ts.seen).length >= TITLES_MAX_SEEN) return false;
  ts.seen[titleId] = true;
  ts.seen = rebuildSortedMap(ts.seen);
  return true;
}

export function markAllTitlesSeen(state) {
  const ts = titlesState(state);
  const unlockedKeys = Object.keys(ts.unlocked);
  let added = 0;
  for (let i = 0; i < unlockedKeys.length; i++) {
    const k = unlockedKeys[i];
    if (Object.prototype.hasOwnProperty.call(ts.seen, k)) continue;
    if (Object.keys(ts.seen).length >= TITLES_MAX_SEEN) break;
    ts.seen[k] = true;
    added += 1;
  }
  if (added > 0) ts.seen = rebuildSortedMap(ts.seen);
  return added;
}

export function unseenTitleCount(state) {
  const ts = titlesState(state);
  const unlockedKeys = Object.keys(ts.unlocked);
  let count = 0;
  for (let i = 0; i < unlockedKeys.length; i++) {
    const k = unlockedKeys[i];
    if (!Object.prototype.hasOwnProperty.call(ts.seen, k)) count += 1;
  }
  return count;
}

export function recordHomeScoreMax(state, score) {
  const ts = titlesState(state);
  const clamped = clampHomeScore(score);
  if (clamped > ts.homeScoreMax) {
    ts.homeScoreMax = clamped;
  }
  return ts.homeScoreMax;
}
