// Chuyển xu giữa hai ví: ghi ý định trước khi gửi, giữ nguyên khóa khi mất phản hồi.
// Ví máy và dấu hoàn tất được ghi cùng một blob; không suy kết quả từ timeout hay dup.
export const TRANSFER_VERSION = 1;
export const TRANSFER_LIMIT = 4096;
export const transferKey = (k) => typeof k === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(k);
export const transferAmount = (xu) => Number.isSafeInteger(xu) && xu > 0 && xu <= 1000000000000;
export const transferSerial = (t) => t == null ? 0 : (t.v === 1 && Number.isSafeInteger(t.serial) && t.serial >= 0 ? t.serial : null);
const error = (err) => ({ ok: false, err });

/** store.transaction phải commit cả receipt và purse, hoặc không ghi gì. */
export async function applyTransfer(store, u, a, { now = Date.now(), local = false, cap = 30000, legacy = false } = {}) {
  if (!u || a.u !== u) return error('transfer_identity');
  const validKey = legacy ? typeof a.k === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(a.k) : transferKey(a.k);
  if (!validKey || !['deposit', 'withdraw'].includes(a.dir) || !transferAmount(a.xu)) return error('bad');
  if (typeof store.transaction !== 'function') return error('transfer_unavailable');
  return store.transaction(async (tx) => {
    const key = `transfer:${u}:${a.k}`, old = await tx.get(key);
    if (old) {
      if (old.u !== u || old.dir !== a.dir || old.xu !== a.xu) return error('transfer_mismatch');
      return { ok: true, dup: true, receipt: old, purse: old.purseAfter };
    }
    const countKey = `transfer-count:${u}`, count = (await tx.get(countKey)) || 0;
    if (count >= TRANSFER_LIMIT) return { ok: true, receipt: { v: 1, u, k: a.k, dir: a.dir, xu: a.xu, outcome: 'rejected', error: 'transfer_limit', purseAfter: (await tx.get(`p:${u}`))?.purse || 0, at: now } };
    const p = structuredClone((await tx.get(`p:${u}`)) || {});
    const purse = p.purse || 0, day = new Date(now + 7 * 3600000).toISOString().slice(0, 10);
    const dep = p.dep?.day === day ? { ...p.dep } : { day, xu: 0 };
    // Giữ quyền khử trùng của lượt đã ghi trước khi nâng cấp sang biên nhận bền.
    const prior = legacy && (p.ops || []).find((entry) => entry.k === a.k);
    if (prior) {
      if (prior.d !== (a.dir === 'deposit' ? a.xu : -a.xu)) return error('transfer_mismatch');
      const receipt = { v: 1, u, k: a.k, dir: a.dir, xu: a.xu, outcome: 'applied', purseAfter: purse, at: prior.at || now };
      await tx.put({ [key]: receipt, [countKey]: count + 1 });
      return { ok: true, dup: true, receipt, purse };
    }
    let reason = '';
    if (!Number.isSafeInteger(purse) || purse < 0) return error('transfer_balance');
    if (a.dir === 'deposit' && !local && dep.xu + a.xu > cap) reason = 'transfer_daily_cap';
    if (a.dir === 'withdraw' && purse < a.xu) reason = 'transfer_funds';
    const next = reason ? purse : purse + (a.dir === 'deposit' ? a.xu : -a.xu);
    if (!Number.isSafeInteger(next)) reason = 'transfer_balance';
    const receipt = { v: 1, u, k: a.k, dir: a.dir, xu: a.xu, outcome: reason ? 'rejected' : 'applied', error: reason || undefined, purseAfter: reason ? purse : next, at: now };
    const writes = { [key]: receipt, [countKey]: count + 1 };
    if (!reason) {
      p.purse = next;
      if (a.dir === 'deposit') { dep.xu += a.xu; p.dep = dep; }
      p.ops = [...(p.ops || []), { k: `t:${a.k}`, d: a.dir === 'deposit' ? a.xu : -a.xu, w: a.dir === 'deposit' ? 'gửi lên' : 'rút về', at: now }].slice(-60);
      writes[`p:${u}`] = p;
    }
    await tx.put(writes);
    return { ok: true, receipt, purse: receipt.purseAfter };
  });
}

export function createTransfer({ getState, storage, storageKey, source, send, onChange = () => {}, lock = null, now = Date.now, makeKey = () => crypto.randomUUID().replace(/-/g, '') }) {
  let busy = false, lastError = '';
  const changed = () => onChange({ busy, pending: getState().transfer?.pending || null, error: lastError });
  const fail = (message) => { lastError = message; changed(); return error(message); };
  const exclusive = lock || (globalThis.navigator?.locks?.request ? (fn) => navigator.locks.request('hq-transfer', fn) : null);
  function persist(pending, last, delta = 0) {
    const s = getState(), serial = transferSerial(s.transfer);
    if (serial == null || serial === Number.MAX_SAFE_INTEGER) return false;
    let disk;
    try { disk = JSON.parse(storage.getItem(storageKey) || 'null'); } catch (e) { return false; }
    if (transferSerial(disk?.transfer) !== serial || !Number.isSafeInteger(s.life?.xu)) return false;
    const xu = s.life.xu + delta;
    if (!Number.isSafeInteger(xu) || xu < 0) return false;
    const transfer = { v: 1, serial: serial + 1, pending, last }, savedAt = now();
    try {
      storage.setItem(storageKey, JSON.stringify({ ...s, life: { ...s.life, xu }, transfer, savedAt }));
    } catch (e) { return false; }
    s.life.xu = xu; s.transfer = transfer; s.savedAt = savedAt;
    return true;
  }
  async function resolve() {
    const s = getState(), p = s.transfer?.pending;
    if (!p) return { ok: true, pending: false };
    if (!transferKey(p.k) || !transferAmount(p.xu) || !['deposit', 'withdraw'].includes(p.dir) || !['server', 'local'].includes(p.mode)) return fail('transfer_corrupt');
    const current = source();
    if (p.mode === 'server' && (!current.capable || current.mode !== 'server')) return fail('transfer_waiting');
    if (current.u !== p.u) return fail('transfer_identity');
    let result;
    try { result = await send(p); } catch (e) { return fail('transfer_waiting'); }
    if (source().u !== p.u) return fail('transfer_identity');
    const r = result?.receipt;
    if (!result?.ok || !r) return fail(result?.err || 'transfer_waiting');
    if (r.v !== 1 || r.k !== p.k || r.u !== p.u || r.dir !== p.dir || r.xu !== p.xu || !['applied', 'rejected'].includes(r.outcome) || !Number.isSafeInteger(r.purseAfter) || r.purseAfter < 0) return fail('transfer_mismatch');
    // Một tab khác đã hoàn tất thì không được áp delta vào bản RAM cũ của tab này.
    if (getState().transfer?.pending?.k !== p.k) return fail('transfer_stale');
    const delta = r.outcome === 'applied' ? (p.dir === 'withdraw' ? p.xu : 0) : (p.dir === 'deposit' ? p.xu : 0);
    if (!persist(null, r, delta)) return fail('transfer_storage');
    lastError = ''; changed();
    return { ok: r.outcome === 'applied', err: r.error, purse: r.purseAfter, receipt: r, recovered: true };
  }
  async function run(dir, xu) {
    if (busy) return error('transfer_busy');
    if (!exclusive) return fail('transfer_unavailable');
    busy = true; changed();
    try {
      return await exclusive(async () => {
        const s = getState();
        if (transferSerial(s.transfer) == null) return fail('transfer_corrupt');
        if (s.transfer?.pending) return dir ? fail('transfer_pending') : resolve();
        if (!dir) return { ok: true, pending: false };
        if (!['deposit', 'withdraw'].includes(dir) || !transferAmount(xu)) return fail('bad');
        const current = source();
        if (!current.capable || !current.u) return fail('transfer_unavailable');
        if (!Number.isSafeInteger(s.life?.xu) || (dir === 'deposit' && s.life.xu < xu)) return fail('transfer_funds');
        const p = { k: makeKey(), dir, xu, u: current.u, mode: current.mode, at: now() };
        if (!transferKey(p.k)) return fail('bad');
        if (!persist(p, s.transfer?.last || null, dir === 'deposit' ? -xu : 0)) return fail('transfer_storage');
        changed();
        return resolve();
      });
    } catch (e) { return fail('transfer_waiting'); }
    finally { busy = false; changed(); }
  }
  return { submit: (dir, xu) => run(dir, xu), recover: () => run(), get busy() { return busy; }, get pending() { return getState().transfer?.pending || null; }, get error() { return lastError; } };
}
