// Sổ kinh tế online/offline tách biệt. Chuyển xu dùng biên nhận và không đổi sổ sau khi gửi.
import { EconEngine } from './econ-core.js';
import { createTransfer } from './transfer.js';
import { KEY as SAVE_KEY } from './state.js';

const KEY = 'hq-econ-v1';
export class LocalStore {
  constructor(storage = globalThis.localStorage) { this.storage = storage; }
  read() {
    const raw = this.storage.getItem(KEY), data = raw ? JSON.parse(raw) : {};
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('bad local economy');
    return data;
  }
  async get(k) { return structuredClone(this.read()[k]); }
  async put(k, v) { const data = this.read(); Object.assign(data, typeof k === 'object' ? k : { [k]: v }); this.storage.setItem(KEY, JSON.stringify(data)); }
  async delete(k) { const data = this.read(); for (const name of Array.isArray(k) ? k : [k]) delete data[name]; this.storage.setItem(KEY, JSON.stringify(data)); }
  async list({ prefix = '' } = {}) { return new Map(Object.entries(this.read()).filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => a.localeCompare(b))); }
  async transaction(fn) {
    const data = this.read();
    const tx = { get: async (k) => structuredClone(data[k]), put: async (k, v) => { Object.assign(data, typeof k === 'object' ? k : { [k]: v }); } };
    const result = await fn(tx);
    this.storage.setItem(KEY, JSON.stringify(data));
    return result;
  }
}

const MONEY = ['th_buy', 'th_sell', 'mk_buy', 'vn_fund', 'vn_take', 'vn_buy', 'cv_fund', 'cv_take', 'cv_divorce', 'dv_register', 'dv_book'];
export const TRANSFER_MESSAGES = {
  transfer_waiting: 'Chưa rõ kết quả. Giao dịch được giữ lại; bấm Kiểm tra lại khi có mạng.',
  transfer_pending: 'Còn một giao dịch chưa rõ kết quả. Hãy kiểm tra lại trước khi gửi hoặc rút tiếp.',
  transfer_storage: 'Chưa ghi được giao dịch trên máy. Giữ nguyên trang và thử lại khi có chỗ lưu.',
  transfer_stale: 'Một thẻ trình duyệt khác vừa cập nhật ví. Hãy tải lại trang trước khi tiếp tục.',
  transfer_identity: 'Giao dịch thuộc danh tính trước. Hãy kết nối lại đúng tài khoản để kiểm tra.',
  transfer_mismatch: 'Biên nhận không khớp giao dịch. Tiền đang được giữ để đối soát.',
  transfer_unavailable: 'Chuyển xu an toàn chưa khả dụng trên trình duyệt hoặc máy chủ này.',
  transfer_corrupt: 'Bản ghi giao dịch không đọc được. Xuất bản lưu trước khi khôi phục.',
  transfer_limit: 'Sổ đã đạt giới hạn 4.096 lượt chuyển. Các giao dịch cũ vẫn đối soát được; chưa thể tạo lượt mới.',
  transfer_daily_cap: 'Đã vượt hạn mức gửi trong ngày. Phần xu giữ chỗ đã được trả lại.',
  transfer_funds: 'Ví không đủ xu cho giao dịch này.',
  transfer_balance: 'Số dư cần được kiểm tra trước khi chuyển tiếp.',
  transfer_busy: 'Đang kiểm tra giao dịch, vui lòng chờ.',
};

export function createEcon({ net, getState, storage = globalThis.localStorage, storageKey = SAVE_KEY, onTransfer = () => {}, lock = null, canTransact = () => true }) {
  const engine = new EconEngine(new LocalStore(storage));
  const online = () => !!net?.econ?.online?.();
  const key = () => 't' + (crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/-/g, '');
  const localIdentity = () => getState().player?.pid || getState().pid || 'local';
  const source = () => {
    if (getState().transfer?.pending?.mode === 'local') return { mode: 'local', capable: true, u: localIdentity() };
    return online() ? { mode: 'server', capable: !!net.econ.transfers?.(), u: net.econ.identity?.() } : { mode: 'local', capable: true, u: localIdentity() };
  };
  const localCall = (op, u, a) => {
    const run = () => engine.call(op, u, a, { local: true, name: getState().player?.name || '' });
    if (globalThis.navigator?.locks?.request) return navigator.locks.request('hq-economy-local', run);
    return run();
  };
  const transfers = createTransfer({ getState, storage, storageKey, source, lock, makeKey: key, onChange: onTransfer,
    send: (p) => p.mode === 'server' ? net.econ.call('transfer', { u: p.u, k: p.k, dir: p.dir, xu: p.xu }) : localCall('transfer', p.u, { u: p.u, k: p.k, dir: p.dir, xu: p.xu }),
  });
  const explain = (r) => r?.ok ? r : { ...r, msg: TRANSFER_MESSAGES[r?.err] || r?.msg || 'Chưa hoàn tất giao dịch. Hãy thử kiểm tra lại.' };
  function oldJournal() { try { return !!storage.getItem('huyenquan:tx:v1'); } catch (e) { return true; } }
  async function tx(dir, xu) {
    if (!canTransact()) return explain({ ok: false, err: 'transfer_busy' });
    if (oldJournal()) return explain({ ok: false, err: 'transfer_corrupt' });
    return explain(await transfers.submit(dir, xu));
  }
  async function retry() {
    if (!canTransact()) return explain({ ok: false, err: 'transfer_busy' });
    return explain(await transfers.recover());
  }
  async function call(op, a = {}) {
    if (op === 'deposit' || op === 'withdraw') return tx(op, a.xu);
    if (MONEY.includes(op) && !a.k) a = { ...a, k: key() };
    if (online()) return net.econ.call(op, a);
    return localCall(op, localIdentity(), a);
  }
  function txInfo() {
    if (transfers.pending) return { pend: { op: transfers.pending.dir, xu: transfers.pending.xu }, error: transfers.error, busy: transfers.busy };
    if (transfers.error || oldJournal()) return { error: transfers.error || 'transfer_corrupt', busy: transfers.busy };
    return null;
  }
  return { call, tx, retry, txInfo, online, mode: () => online() ? 'server' : 'local', get pending() { return transfers.pending; }, get busy() { return transfers.busy; } };
}
