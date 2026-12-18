// Local-only career checkpoints. Never write through the game/cloud/economy save.
import { newCareerState, validateCareerState } from './core.js';

const PREFIX = 'huyenquan:career-local:v1:';
const MAX_PROFILE_ID = 128;
const MAX_BLOB = 256 * 1024;
const copy = (value) => value === null ? null : JSON.parse(JSON.stringify(value));

// Reject rather than truncate/substitute identities: lossy cleanup merges partitions.
function safeId(value) {
  return typeof value === 'string' && value.length > 0 &&
    value.length <= MAX_PROFILE_ID && /^[A-Za-z0-9][A-Za-z0-9_.:@-]*$/.test(value)
    ? value : null;
}

function checked(raw) {
  try {
    const result = validateCareerState(raw);
    if (!result?.ok) {
      return { ok: false, reason: ['future_version', 'content_version'].includes(result?.err) ? result.err : 'corrupt' };
    }
    const state = result.state;
    if (!state || !Number.isSafeInteger(state.revision) || state.revision < 0) {
      return { ok: false, reason: 'corrupt' };
    }
    return { ok: true, state: copy(state) };
  } catch (_) {
    return { ok: false, reason: 'corrupt' };
  }
}

function decoded(text) {
  if (typeof text !== 'string' || text.length > MAX_BLOB) return { ok: false, reason: 'corrupt' };
  try { return checked(JSON.parse(text)); } catch (_) { return { ok: false, reason: 'corrupt' }; }
}

/**
 * A synchronous checkpoint store for one opaque, stable identity.
 *
 * Corrupt/incompatible bytes stay at their original key (read-only quarantine).
 * load/retry never create a checkpoint or replay a reducer. A failed candidate
 * stays available for export; retry only checks whether storage can be read.
 * The caller retains its pending action and must explicitly commit it again.
 */
export function createCareerStore({ storage, profileId, onChange = () => {} } = {}) {
  const id = safeId(profileId);
  const key = id === null ? null : PREFIX + encodeURIComponent(id);
  let current = null;
  let loaded = false;
  let disposed = false;
  let busy = false;
  let baseline; // undefined = not loaded; null = genuinely absent.
  let source = null; // Exact quarantined source; never stringify a parsed substitute.
  let pending = null;
  let health = { blocked: id === null, reason: id === null ? 'profile_id' : null, failed: false };

  const snapshot = () => copy(current);
  function notify() {
    // Observers cannot undo a durable write, cause commit to lie, or mutate us.
    try { if (typeof onChange === 'function') onChange(snapshot(), { ...health }); } catch (_) { /* observer only */ }
  }
  function fail(reason, blocked = true, failed = health.failed) {
    health = { blocked, reason, failed };
  }
  function readDisk() {
    if (!storage || typeof storage.getItem !== 'function') throw new Error('storage unavailable');
    const text = storage.getItem(key);
    // Web Storage uses null, not undefined/empty text, for a missing key.
    if (text === null) return { ok: true, text, state: null };
    const result = decoded(text);
    return { ...result, text };
  }
  function quarantine(disk) {
    if (typeof disk.text === 'string' && source === null) source = disk.text;
    fail(disk.reason);
  }
  function load() {
    if (disposed || busy || id === null) return snapshot();
    busy = true;
    try {
      const disk = readDisk();
      if (!disk.ok) {
        quarantine(disk);
        return snapshot();
      }
      // Recovery must not swap out a checkpoint beneath an uncommitted UI action.
      // It must not turn a disappeared save into a new run, either.
      if (loaded && (pending !== null || health.blocked) && disk.text !== baseline) {
        fail('stale_revision');
        return snapshot();
      }
      if (loaded && disk.text === null && baseline !== null) {
        fail('stale_revision');
        return snapshot();
      }
      if (disk.text === null) {
        // Only true absence initializes a fresh state. This performs no write.
        const fresh = checked(newCareerState());
        if (!fresh.ok) { fail('corrupt'); return snapshot(); }
        if (!loaded) current = fresh.state;
      } else {
        current = disk.state;
      }
      baseline = disk.text;
      loaded = true;
      // A readable disk is not evidence that the pending checkpoint was saved.
      health = { blocked: false, reason: pending === null ? null : 'save_failed', failed: pending !== null };
      return snapshot();
    } catch (_) {
      fail('storage_unavailable');
      return snapshot();
    } finally {
      busy = false;
      notify();
    }
  }
  function read() {
    if (!loaded && !disposed && !health.blocked) return load();
    return snapshot();
  }
  function commit(next) {
    if (disposed || busy || id === null) return false;
    if (!loaded && !health.blocked) load();
    if (!loaded || health.blocked) return false;
    busy = true;
    try {
      // Validate before and after serialization: toJSON/undefined/NaN must not
      // produce bytes different from the validated checkpoint.
      const candidate = checked(next);
      if (!candidate.ok) { fail(candidate.reason, false, true); return false; }
      if (current.revision === Number.MAX_SAFE_INTEGER || candidate.state.revision !== current.revision + 1) {
        fail('stale_revision', false, true);
        return false;
      }
      const text = JSON.stringify(candidate.state);
      if (typeof text !== 'string' || text.length > MAX_BLOB) {
        fail('save_failed', false, true);
        return false;
      }
      const roundtrip = decoded(text);
      if (!roundtrip.ok) { fail(roundtrip.reason, false, true); return false; }
      pending = { state: roundtrip.state, text };
      const disk = readDisk();
      if (!disk.ok) {
        quarantine(disk);
        health.failed = true;
        return false;
      }
      const matchesRevision = disk.text === null
        ? baseline === null
        : baseline !== null && disk.state.revision === current.revision;
      // Comparing the original bytes also catches same-revision external edits.
      if (!matchesRevision || disk.text !== baseline) {
        fail('stale_revision', true, true);
        return false;
      }
      if (typeof storage.setItem !== 'function') throw new Error('storage unavailable');
      // Exactly one blob write. No split flags, backup writes, removes, or mint.
      storage.setItem(key, text);
      current = roundtrip.state;
      baseline = text;
      pending = null;
      health = { blocked: false, reason: null, failed: false };
      return true;
    } catch (_) {
      fail('save_failed', false, true);
      return false;
    } finally {
      busy = false;
      notify();
    }
  }
  function exportText() {
    if (!loaded && source === null && !disposed && id !== null) load();
    // Recovery exports the malformed source verbatim, even after a later retry.
    if (source !== null) return source;
    if (pending !== null) return pending.text;
    if (baseline !== undefined && baseline !== null) return baseline;
    return current === null ? '' : JSON.stringify(current);
  }
  function retry() {
    if (disposed || busy || id === null) return false;
    load();
    return loaded && !health.blocked;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    health = { ...health, blocked: true, reason: 'disposed' };
    // Keep snapshots/source exportable; do not write or clear a pending action.
  }

  return {
    load, read, commit, exportText, retry, dispose,
    get status() { return { ...health }; },
    get key() { return key; },
  };
}
