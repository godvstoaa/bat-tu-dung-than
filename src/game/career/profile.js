// Read-only, local chart adapter. No full chart, pillars, or birth data escape.
import { chartSource } from '../fortune-npc.js';
import { analyze } from '../../engine/chart.js';
import { dominantGod } from '../../engine/dominant-god.js';

// Gameplay suggestions only: these IDs never grant or gate a method/unlock.
const GOD_METHODS = Object.freeze({
  '正印': ['so-tay'],
  '偏印': ['thu-mau'],
  '食神': ['hieu-nguoi-dung'],
  '傷官': ['thu-mau'],
  '正財': ['dinh-muc'],
  '偏財': ['hieu-nguoi-dung'],
  '正官': ['day-chuyen'],
  '七殺': ['du-phong'],
  '比肩': ['dong-nghe'],
  '劫財': ['doi-chieu'],
});

function safeId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 128 &&
    /^[A-Za-z0-9][A-Za-z0-9_.:@-]*$/.test(value) ? value : null;
}

function identity(state) {
  // Identity is independent of chart contents, time, and reincarnation.
  for (const value of [
    state?.player?.profileId, state?.profileId, state?.profile?.id,
    state?.player?.pid, state?.pid, state?.player?.id,
  ]) {
    const id = safeId(value);
    if (id !== null) return id;
  }
  // net.pid() creates an identity; do not call it in this read-only adapter.
  try {
    const id = safeId(globalThis.localStorage?.getItem('huyenquan:pid'));
    if (id !== null) return id;
  } catch (_) { /* denied storage: use one stable local fallback */ }
  return 'local';
}

function hourQuality(state, source) {
  const raw = source?.fictional ? state?.player?.incarnation : state?.player?.birth;
  if (raw?.hourUnknown === true) return 'unknown';
  if (!source || source.hour === undefined) return 'unprovided';
  if (source.hour === null) return 'unknown';
  return Number.isInteger(source.hour) && source.hour >= 0 && source.hour <= 23
    ? 'known' : 'unknown';
}

/**
 * Follow fortune-npc's incarnation-first source selection, then the same safe
 * engine call used by stations.chartOf, without importing its DOM/game modules.
 * Missing hours must never reach analyze(), which substitutes noon for null.
 */
export function careerProfile(state) {
  const profileId = identity(state);
  let source;
  try { source = chartSource(state); } catch (_) { source = null; }
  const hourStatus = hourQuality(state, source);
  const result = (suggestedMethods, reason) => ({ profileId, suggestedMethods, reason, hourStatus });
  if (!source) {
    return result([], 'Chưa có lá số để gợi ý. Bạn vẫn có thể thử mọi cách làm và mở phương pháp qua nhiệm vụ.');
  }
  if (hourStatus !== 'known') {
    return result([], hourStatus === 'unprovided'
      ? 'Chưa cung cấp giờ sinh; chưa dùng lá số để gợi ý phương pháp. Mọi cách làm vẫn mở để thử.'
      : 'Giờ sinh chưa rõ; chưa dùng lá số để gợi ý phương pháp. Mọi cách làm vẫn mở để thử.');
  }
  // Reject malformed inputs without echoing engine errors containing birth data.
  if (!Number.isInteger(source.year) || source.year < 1 || source.year > 9999 ||
      !Number.isInteger(source.month) || source.month < 1 || source.month > 12 ||
      !Number.isInteger(source.day) || source.day < 1 || source.day > 31 ||
      (source.minute != null && (!Number.isInteger(source.minute) || source.minute < 0 || source.minute > 59))) {
    return result([], 'Chưa lập được lá số hợp lệ; bạn vẫn có thể tự chọn mọi cách làm.');
  }
  try {
    const R = analyze(source.year, source.month, source.day, source.hour,
      source.minute, source.gender, new Date().getFullYear());
    const gods = dominantGod(R);
    const suggestedMethods = [...new Set([
      ...(GOD_METHODS[gods.dominant?.god] || []),
      ...(GOD_METHODS[gods.subDominant?.god] || []),
    ])].slice(0, 2);
    return result(suggestedMethods, suggestedMethods.length
      ? 'Gợi ý từ thập thần nổi bật của lá số đang dùng, chỉ để tham khảo. Bạn có thể thử và mở mọi phương pháp qua nhiệm vụ.'
      : 'Lá số chưa có gợi ý phương pháp rõ; bạn có thể tự chọn mọi cách làm.');
  } catch (_) {
    return result([], 'Chưa lập được lá số hợp lệ; bạn vẫn có thể tự chọn mọi cách làm.');
  }
}
