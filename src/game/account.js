// Tài khoản và bản lưu: không thay tiến trình âm thầm khi hai máy cùng sửa.
import { cloudBody, mergeCloud } from './auth-core.js';
import { pid } from './net.js';

export function createAccount({ getState, storageKey, storage, onChange = () => {}, request = globalThis.fetch, canReplace = () => true }) {
  let me = null, config = null, ready = false, dirty = false, pushing = false, timer = 0, conflict = false, saveError = false, change = 0, changing = false;
  const native = !!globalThis.window?.Capacitor?.isNativePlatform?.();
  const DIRTY = `${storageKey}:cloud-dirty`, BEACON = `${storageKey}:beacon`, BACKUP = `${storageKey}:cloudbak`;
  const blocked = () => !canReplace() || !!getState().transfer?.pending;
  const notify = (event) => onChange(event);
  const api = async (path, opt = {}) => {
    try {
      const r = await request(path, { credentials: 'same-origin', headers: opt.body ? { 'Content-Type': 'application/json' } : {}, ...opt, body: opt.body ? JSON.stringify(opt.body) : undefined });
      const j = typeof r.json === 'function' ? await r.json() : r;
      return { status: r.status, ...j };
    } catch (e) { return { ok: false, err: 'offline' }; }
  };
  function pendingMark(on) {
    try { if (on && me) storage.setItem(DIRTY, me.uid); else storage.removeItem(DIRTY); } catch (e) { saveError = true; }
  }
  function save(value) {
    try {
      const raw = storage.getItem(storageKey), disk = raw ? JSON.parse(raw) : null;
      if ((disk?.transfer?.serial || 0) !== (getState().transfer?.serial || 0)) throw new Error('stale');
      storage.setItem(storageKey, JSON.stringify(value));
      saveError = false; return true;
    } catch (e) { saveError = true; notify({ saveError: true }); return false; }
  }
  async function init() {
    if (native) { ready = true; return null; }
    const [c, m] = await Promise.all([api('/api/auth/config'), api('/api/auth/me')]);
    config = c.ok ? c : null; me = m.ok ? m.me : null; ready = true;
    try { dirty = !!me && storage.getItem(DIRTY) === me.uid; } catch (e) { dirty = true; }
    notify(); return me;
  }
  const loggedIn = () => !!me;
  function google(link = false) {
    if (blocked()) return { ok: false, err: 'transfer_pending' };
    location.href = `/api/auth/google/start${link ? '?link=1' : ''}`;
    return { ok: true };
  }
  const sendCode = (kind, key) => api('/api/auth/otp/send', { method: 'POST', body: { kind, key } });
  async function verify(kind, key, code, link = false) {
    if (blocked()) return { ok: false, err: 'transfer_pending' };
    changing = true;
    const r = await api('/api/auth/otp/verify', { method: 'POST', body: { kind, key, code, link, name: getState().player?.name || '' } });
    if (r.ok) { me = r.me; dirty = true; pendingMark(true); notify(); }
    changing = false;
    return r;
  }
  async function logout() {
    if (blocked() || pushing) return { ok: false, err: 'transfer_pending' };
    changing = true;
    const r = await api('/api/auth/logout', { method: 'POST' });
    changing = false;
    if (!r.ok) return r;
    clearTimeout(timer); timer = 0; me = null; dirty = false; conflict = false; pendingMark(false);
    const s = getState(); s.cloud = null; save(s); notify(); return r;
  }
  const exportUrl = '/api/auth/export';
  async function remove() {
    if (blocked() || pushing) return { ok: false, err: 'transfer_pending' };
    changing = true;
    const r = await api('/api/auth/delete', { method: 'POST', body: { confirm: 'XOA' } });
    changing = false;
    if (r.ok) { me = null; notify(); } return r;
  }
  async function wsToken() { if (!me) return null; const r = await api('/api/auth/ws-token'); return r.ok ? r.tok : null; }

  async function sync() {
    if (!me) return { action: 'none' };
    if (blocked() || pushing) return { action: 'none', err: 'transfer_pending' };
    const s = getState(), uid = me.uid;
    if (!s.cloud) await api('/api/auth/claim-guest', { method: 'POST', body: { pid: pid() } });
    const r = await api('/api/save');
    if (me?.uid !== uid || blocked()) return { action: 'none', err: 'transfer_pending' };
    if (!r.ok) return { action: 'none', err: r.err };
    if (!r.body) { const result = await push(true); return result.ok ? { action: 'pushed' } : { action: 'none', err: result.err }; }
    let cloud; try { cloud = JSON.parse(r.body); } catch (e) { return { action: 'none', err: 'bad_save' }; }
    if (!cloud || cloud.v !== 1 || !Array.isArray(cloud.profiles)) return { action: 'none', err: 'bad_save' };
    const linked = s.cloud?.uid === uid;
    if (linked && s.cloud.rev === r.rev && !conflict) return { action: 'none' };
    // Nhận lại chính nội dung đã gửi (kể cả beacon mất ack): cập nhật rev, không thay state.
    if (linked && JSON.stringify(cloudBody(s)) === JSON.stringify(cloudBody(cloud))) {
      const meta = { uid, rev: r.rev, at: r.updated };
      if (!save({ ...s, cloud: meta })) return { action: 'none', err: 'write' };
      s.cloud = meta; dirty = false; conflict = false; pendingMark(false);
      try { storage.removeItem(BEACON); } catch (e) { /* marker chỉ là gợi ý */ }
      notify(); return { action: 'none' };
    }
    conflict = linked; dirty = true; pendingMark(true); clearTimeout(timer); timer = 0;
    return { action: 'choose', cloud, rev: r.rev, updated: r.updated };
  }
  function useCloud(cloud, rev) {
    if (!me || blocked() || pushing) return { ok: false, err: 'transfer_pending' };
    if (!cloud || cloud.v !== 1 || !Array.isArray(cloud.profiles) || !Number.isSafeInteger(rev) || rev < 0) return { ok: false, err: 'bad_save' };
    const s = getState();
    try {
      const raw = storage.getItem(storageKey);
      if (raw != null) {
        if ((JSON.parse(raw).transfer?.serial || 0) !== (s.transfer?.serial || 0)) return { ok: false, err: 'stale' };
        storage.setItem(BACKUP, raw);
      }
      const live = JSON.stringify(s);
      if (raw !== live) storage.setItem(BACKUP + '-live', live);
    } catch (e) { saveError = true; return { ok: false, err: 'backup' }; }
    const merged = mergeCloud(cloud, s);
    merged.cloud = { uid: me.uid, rev, at: Date.now() };
    if (!save(merged)) return { ok: false, err: 'write' };
    clearTimeout(timer); timer = 0; dirty = false; conflict = false; pendingMark(false);
    try { storage.removeItem(BEACON); } catch (e) { /* đã phân giải */ }
    return { ok: true };
  }
  async function push(force = false, selectedRev = null) {
    if (!me) return { ok: false, err: 'auth' };
    if (blocked()) return { ok: false, err: 'transfer_pending' };
    if (pushing) return { ok: false, err: 'busy' };
    if (!dirty && !force) return { ok: true };
    pushing = true;
    const s = getState(), uid = me.uid, version = change;
    const base = selectedRev ?? (s.cloud?.uid === uid ? s.cloud.rev : 0);
    const r = await api('/api/save', { method: 'PUT', body: { rev: base, state: cloudBody(s) } });
    pushing = false;
    if (me?.uid !== uid || blocked()) { dirty = true; return { ok: false, err: 'transfer_pending' }; }
    if (r.ok) {
      const meta = { uid, rev: r.rev, at: r.updated };
      if (!save({ ...s, cloud: meta })) { dirty = true; return { ok: false, err: 'write' }; }
      s.cloud = meta; dirty = version !== change; conflict = false;
      me.saveRev = r.rev; me.saveAt = r.updated; pendingMark(dirty);
      notify();
    } else {
      dirty = true; conflict = r.err === 'conflict'; pendingMark(true); notify({ conflict });
    }
    return r;
  }
  async function keepLocal(rev) {
    if (!Number.isSafeInteger(rev) || rev < 0) return { ok: false, err: 'bad_save' };
    return push(true, rev);
  }
  function touch() {
    if (!me) return;
    change++; dirty = true; pendingMark(true);
    if (!timer && !conflict) timer = setTimeout(() => { timer = 0; push(); }, 20000);
  }
  globalThis.window?.addEventListener?.('pagehide', () => {
    if (!me || !dirty || pushing || conflict || blocked()) return;
    const s = getState(), body = cloudBody(s), rev = s.cloud?.uid === me.uid ? s.cloud.rev : 0;
    try {
      storage.setItem(BEACON, JSON.stringify({ uid: me.uid, rev, at: Date.now() }));
      globalThis.navigator?.sendBeacon?.('/api/save', new Blob([JSON.stringify({ rev, state: body })], { type: 'application/json' }));
    } catch (e) { /* giữ bản máy và dirty; lần sau chọn bản nếu khác */ }
  });
  return {
    init, sync, useCloud, keepLocal, push, touch, google, sendCode, verify, logout, remove, wsToken, exportUrl,
    get me() { return me; }, get config() { return config; }, get ready() { return ready; }, loggedIn, native,
    get dirty() { return dirty; }, get conflict() { return conflict; }, get saveError() { return saveError; }, get changing() { return changing || pushing; },
    get synced() { return !!me && getState().cloud?.uid === me.uid && !dirty && !conflict && !saveError && !pushing; },
  };
}
