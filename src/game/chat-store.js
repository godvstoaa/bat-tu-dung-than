// ============================================================================
//  CHAT-STORE — kho lịch sử hội thoại + sổ lượt trả lời chạy nền (game Huyền Quán).
//  Hợp đồng: output/ai-chat-2026-11-25/DESIGN.md §1 · test: scripts/test-game-chat-history.mjs (T0–T16).
//  · MỘT khoá localStorage mỗi chủ: `hq-chat:v1:<owner>` (g = khách · u:<uid> = tài khoản · p = chưa rõ uid, chỉ ram).
//  · Đóng bảng KHÔNG làm mất lượt: lượt nằm ở đây (handle giữ signal + chữ đã nhận), view chỉ đăng ký vẽ.
//  · KHÔNG CẮT DÒNG: vượt ngân sách bỏ trọn CẶP cũ nhất khỏi BẢN LƯU; ram và lịch sử gửi mô hình luôn đủ.
//  · THUẦN: không nạp module nào (test đọc nguồn kiểm) — mọi storage/timer lấy qua globalThis.
//  Chính sách không cắt câu trả lời (max_tokens, bail thời gian, model, thinking) không thuộc file này.
// ============================================================================
const G = globalThis;

export const PREFIX = 'hq-chat:v1';
export const PROBE_KEY = 'hq-chat:v1:probe';
const DIRTY_KEY = 'huyenquan:v1:cloud-dirty'; // account.js ghi me.uid vào đây ngay khi đăng nhập
const TAB_KEY = 'hq-chat:v1:tab';             // sessionStorage: mã thẻ (sống qua lần tải lại trang)
const UID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const ST_ALL = ['live', 'ok', 'cut', 'stopped', 'err'];

export const LIMITS = Object.freeze({
  masterMsgs: 40, npcMsgs: 30, sessions: 16,
  budgets: [131072, 32768, 4096], probes: [196608, 65536, 16384],
  idleDays: 14, writeGapMs: 1500, heartbeatMs: 5000, staleLiveMs: 30000,
  historyMaxAgeMs: 86400000, liveMax: 3, freshXp: 10,
});

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const uidOk = (u) => typeof u === 'string' && UID_RE.test(u);
const ownerKey = (owner) => `${PREFIX}:${owner}`;
const defaultNow = () => G.performance.timeOrigin + G.performance.now();
const maxRowsOf = (key) => (String(key).startsWith('n:') ? LIMITS.npcMsgs : LIMITS.masterMsgs);
const isNpc = (key) => String(key).startsWith('n:');
/** bản ghi dòng xuống đĩa: đúng các trường sanitize giữ lại — neo, gợi ý câu tiếp, lang, acts chỉ ở ram, không tốn ngân sách ghi */
const DISK_FIELDS = ['id', 'r', 't', 'at', 'st', 'tu', 'src', 'why', 'cr', 'hb', 'tab'];
const toDiskRow = (row) => { const o = {}; for (const f of DISK_FIELDS) if (row[f] !== undefined) o[f] = row[f]; return o; };
const safeStore = () => { try { return G.localStorage || null; } catch (e) { return null; } };

/** uid của người chơi: api.uid() → dấu «còn chưa đẩy mây» → state.cloud.uid; uid lạ ⇒ null.
 *  Dấu đọc TRƯỚC state.cloud.uid: account.js ghi me.uid vào dấu NGAY khi đăng nhập (account.js:47), còn state.cloud.uid chỉ đổi
 *  sau khi đẩy/kéo xong (account.js:108/:128) — B đăng nhập trên máy vừa dùng của A thì chưa đồng bộ xong cloud.uid vẫn là của A. */
export function uidOf(api, storage) {
  let st = storage;
  if (!st) { try { st = api?.storage || safeStore(); } catch (e) { st = null; } }
  try { const u = api?.uid?.(); if (uidOk(u)) return u; } catch (e) { /* bỏ qua */ }
  try { const d = st?.getItem?.(DIRTY_KEY); if (uidOk(typeof d === 'string' ? d.trim() : d)) return d.trim(); } catch (e) { /* đọc lỗi ⇒ nguồn kế */ }
  if (uidOk(api?.state?.cloud?.uid)) return api.state.cloud.uid;
  return null;
}
/** chủ của kho: khách ⇒ 'g' · đã đăng nhập + uid hợp lệ ⇒ `u:<uid>` · đã đăng nhập nhưng chưa rõ uid ⇒ 'p' (chỉ ram) */
export function ownerOf(loggedIn, uid) {
  if (!loggedIn) return 'g';
  return uidOk(uid) ? `u:${uid}` : 'p';
}
/** khoá lá số từ R.chart.input — cùng lá số luôn ra cùng khoá (thiếu giờ ⇒ 'x') */
export function chartKeyOf(R) {
  const i = R?.chart?.input || {};
  const n = (v) => (Number.isFinite(v) ? String(v) : v == null ? 'x' : String(v).replace(/[^0-9A-Za-z_-]/g, '').slice(0, 12) || 'x');
  const g = i.gender === 'nữ' ? 'nu' : (typeof i.gender === 'string' && /^[A-Za-z]{1,8}$/.test(i.gender) ? i.gender : 'nam');
  return `${n(i.year)}-${n(i.month)}-${n(i.day)}-${n(i.hour)}-${n(i.minute)}-${g}`;
}
export const masterKey = (id, R) => `m:${id}:${chartKeyOf(R)}`;
export const npcKey = (npcId) => `n:${npcId}`;

/** nhóm cặp hỏi–đáp theo lượt (theo thứ tự dòng): dùng để cắt trọn cặp, không bao giờ cụt một dòng.
 *  Dòng có mã lượt (`tu`) luôn về đúng nhóm của lượt mình, kể cả khi thứ tự dòng bị xáo (bản ghi cũ / hỏng). */
function pairGroups(rows) {
  const groups = [];
  const byTu = new Map();
  for (const r of rows) {
    const own = r.tu ? byTu.get(r.tu) : null;
    if (own) { own.rows.push(r); continue; }
    const g = { at: r.at, rows: [r] };
    groups.push(g);
    if (r.tu) byTu.set(r.tu, g);
  }
  return groups;
}
/** thứ tự dòng: theo `at`. Bằng `at` (trình duyệt thật: hai dòng của một lượt sinh trong cùng một tích tắc đồng hồ) ⇒ cùng lượt thì
 *  câu hỏi TRƯỚC câu trả lời (mã dòng `…a` < `…q` nên nếu cứ sắp theo mã thì câu trả lời đứng trước câu hỏi ⇒ vẽ rỗng, mất lịch sử);
 *  khác lượt ⇒ theo mã dòng */
const byAt = (x, y) => (x.at - y.at)
  || (x.tu && x.tu === y.tu ? (x.r === 'q' ? -1 : 1) : 0)
  || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

/** làm sạch bản ghi đọc từ đĩa: nhận bất kỳ rác nào, KHÔNG ném; phần hỏng bị bỏ.
 *  opts = { now, tabId } — dòng «live» của chính thẻ mà không còn lượt ⇒ 'cut'; nhịp tim cũ hơn 30 s ⇒ 'cut'. */
export function sanitize(disk, opts = {}) {
  const clean = { v: 1, owner: '', s: {} };
  if (!isObj(disk) || disk.v !== 1 || !isObj(disk.s)) return clean;
  clean.owner = typeof disk.owner === 'string' ? disk.owner : '';
  let now = null;
  try { now = typeof opts.now === 'function' ? opts.now() : null; } catch (e) { now = null; }
  const mine = opts.tabId;
  for (const [key, sess] of Object.entries(disk.s)) {
    if (typeof key !== 'string' || !isObj(sess) || !Array.isArray(sess.m)) continue;
    const rows = [];
    for (const raw of sess.m) {
      if (!isObj(raw) || (raw.r !== 'q' && raw.r !== 'a')) continue;
      if (typeof raw.t !== 'string' || !Number.isFinite(raw.at)) continue;
      const st = ST_ALL.includes(raw.st) ? raw.st : null;
      if (!st) continue;
      const row = { id: typeof raw.id === 'string' ? raw.id.slice(0, 64) : `${raw.at}`, r: raw.r, t: raw.t, at: raw.at, st };
      if (typeof raw.tu === 'string') row.tu = raw.tu.slice(0, 64);
      if (raw.src === 'ai' || raw.src === 'local') row.src = raw.src;
      if (typeof raw.why === 'string') row.why = raw.why.slice(0, 32);
      if (raw.cr === 'A' || raw.cr === 'B' || raw.cr === 'C') row.cr = raw.cr;
      if (st === 'live') {
        const fresh = Number.isFinite(raw.hb) && Number.isFinite(now) && (now - raw.hb) < LIMITS.staleLiveMs && !(mine !== undefined && mine !== '' && raw.tab === mine);
        if (fresh) { row.hb = raw.hb; if (typeof raw.tab === 'string') row.tab = raw.tab; } else row.st = 'cut';
      }
      rows.push(row);
    }
    rows.sort(byAt);
    clean.s[key] = { t: Number.isFinite(sess.t) ? sess.t : 0, m: rows };
  }
  return clean;
}

/** hợp nhất hai bản ghi cùng chủ: phiên có ở cả hai được gộp dòng theo `id` */
export function merge(a, b, ...more) {
  const out = sanitize(a);
  for (const other of [b, ...more]) {
    const o = sanitize(other);
    for (const [key, sess] of Object.entries(o.s)) {
      const cur = out.s[key];
      out.s[key] = cur ? mergeSession(cur, sess, null) : sess;
    }
  }
  return out;
}
/** gộp phiên: dòng trong ram đã KẾT THÚC luôn thắng (đĩa có thể chỉ là ảnh «cut» của chính thẻ này lúc nạp lại);
 *  ram vẫn đang chạy thì đĩa đã kết thúc thắng, hai bên cùng đang chạy thì nhịp tim mới hơn thắng;
 *  `heldTurn` = lượt do chính thẻ này đang giữ ⇒ dòng của thẻ này luôn thắng (đang stream không bị đổi thành «cut»). */
function mergeSession(ramSess, diskSess, heldTurn) {
  const map = new Map();
  for (const r of diskSess.m) map.set(r.id, r);
  for (const r of ramSess.m) {
    const d = map.get(r.id);
    if (!d) { map.set(r.id, r); continue; }
    if (heldTurn && r.tu === heldTurn) { map.set(r.id, r); continue; }
    if (r.st !== 'live') { map.set(r.id, r); continue; }
    map.set(r.id, d.st !== 'live' ? d : ((r.hb || 0) >= (d.hb || 0) ? r : d));
  }
  return { t: Math.max(ramSess.t || 0, diskSess.t || 0), m: [...map.values()].sort(byAt) };
}

/** tạo kho. opts = { storage, tabId, now, isSaveFailing } — storage và đồng hồ tiêm được để test */
export function createChatStore(opts = {}) {
  const getStorage = () => (opts.storage !== undefined && opts.storage !== null ? opts.storage : safeStore());
  // mã THẺ nằm trong sessionStorage: sống qua lần tải lại trang của chính thẻ (⇒ dòng «live» của thẻ này thành «cut»),
  // khác giữa các thẻ (thẻ khác đang chạy thì nhịp tim còn tươi ⇒ vẫn «live»). Test tiêm thẳng qua opts.tabId.
  // đọc LÚC DÙNG (không phải lúc nạp module): sau khi tải lại trang, sessionStorage đã sẵn sàng từ đầu
  const tabId = () => {
    if (opts.tabId !== undefined) return opts.tabId;
    try {
      const ss = G.sessionStorage;
      let id = ss?.getItem?.(TAB_KEY);
      if (typeof id !== 'string' || !id) { id = G.crypto?.randomUUID?.() || String(G.Math.random()).slice(2); ss?.setItem?.(TAB_KEY, id); }
      return id || '';
    } catch (e) { return ''; }
  };
  const now = typeof opts.now === 'function' ? opts.now : defaultNow;
  const clock = () => { try { const v = now(); return Number.isFinite(v) ? v : 0; } catch (e) { return 0; } };
  // nguồn cờ «bản lưu game đang lỗi»: opts (test) hoặc setSaveCheck (openFor lấy từ api của game)
  let saveCheck = typeof opts.isSaveFailing === 'function' ? opts.isSaveFailing : null;
  const failing = () => { try { return typeof saveCheck === 'function' ? !!saveCheck() : false; } catch (e) { return false; } };

  let owner = null, xp = null, noteVal = null;
  let ram = new Map();          // khoá phiên → { t, m: [row] } — của chủ hiện tại, đủ (không cắt theo ngân sách)
  const live = new Map();       // khoá phiên → handle đang chạy
  const volatile = new Set();   // phiên chỉ-ram (án) — không xuống đĩa
  const removed = new Set();    // lượt bị khủng hoảng xoá — không «sống lại» từ bản đã xuống đĩa
  const crisis = new Map();     // khoá phiên → câu mức A/C vừa xảy ra (CHỈ ram): mở lại bảng ⇒ khối hỗ trợ hiện lại
  const subs = new Set();
  let budgetIdx = -1, degraded = false, yielded = false;
  let writeTimer = null, hbTimer = null, lastWrite = -Infinity, lastAt = 0, seq = 0;

  /** dấu thời gian đơn điệu. Hai dòng của một lượt sinh trong CÙNG một tích tắc đồng hồ nên vẫn phải khác `at`: bước tăng phải lớn hơn
   *  độ phân giải của số thực ở cỡ mili-giây tường (10¹² ⇒ sai số đơn vị ≈ 0,00024 — bước cũ 1e-4 bị làm tròn thành 0 ⇒ hai dòng
   *  cùng `at`). Đã gặp trên trình duyệt thật 25/11: tải lại trang xong mọi câu trả lời vẽ rỗng, history() rỗng. */
  const mono = () => {
    const t = clock(), prev = lastAt;
    lastAt = t > prev ? t : prev + 1e-3;
    if (!(lastAt > prev)) lastAt = prev + 1; // đồng hồ quá lớn tới mức 1e-3 vẫn bị làm tròn ⇒ nhảy hẳn 1 ms
    return lastAt;
  };
  const notify = () => { for (const fn of [...subs]) { try { fn(); } catch (e) { /* view lỗi không được làm hỏng kho */ } } };
  const clearWriteTimer = () => { if (writeTimer == null) return; try { G.clearTimeout(writeTimer); } catch (e) { /* bỏ qua */ } writeTimer = null; };
  const stopHeartbeat = () => { if (hbTimer == null) return; try { G.clearInterval(hbTimer); } catch (e) { /* bỏ qua */ } hbTimer = null; };

  // ---- đọc / ghi đĩa -----------------------------------------------------------------------
  const readDisk = () => {
    const storage = getStorage();
    try {
      const raw = storage?.getItem(ownerKey(owner));
      return raw ? sanitize(JSON.parse(raw), { now, tabId: tabId() }) : { v: 1, owner, s: {} };
    } catch (e) { return { v: 1, owner, s: {} }; }
  };
  /** đo chỗ trống THẬT bằng một khoá tạm (tối đa 3 lần ghi, luôn xoá): vừa 192K → 131.072 · 64K → 32.768 · 16K → 4.096 */
  const probeBudget = () => {
    const storage = getStorage();
    budgetIdx = -1; degraded = false;
    try { storage?.removeItem(PROBE_KEY); } catch (e) { /* bỏ qua */ }
    for (let i = 0; i < LIMITS.probes.length; i++) {
      try { storage.setItem(PROBE_KEY, 'x'.repeat(LIMITS.probes[i])); storage.removeItem(PROBE_KEY); budgetIdx = i; break; }
      catch (e) { /* thử nấc nhỏ hơn */ }
    }
    try { storage?.removeItem(PROBE_KEY); } catch (e) { /* bỏ qua */ }
    if (budgetIdx < 0) degraded = true;
  };
  const dropDisk = () => { try { getStorage()?.removeItem(ownerKey(owner)); } catch (e) { /* bỏ qua */ } };
  /** gói bản ghi vừa ngân sách: bỏ trọn CẶP cũ nhất; cặp đơn lớn hơn ngân sách ⇒ cả phiên không xuống đĩa */
  const serialize = () => {
    const budget = LIMITS.budgets[budgetIdx] || 0;
    const disk = readDisk();
    const s = {};
    for (const [k, d] of Object.entries(disk.s)) if (!ram.has(k)) s[k] = d; // phiên chỉ có trên đĩa (thẻ khác tạo)
    for (const [k, r] of ram) {
      if (volatile.has(k) || !r || !Array.isArray(r.m) || !r.m.length) continue;
      const d = disk.s[k];
      const merged = d ? mergeSession(r, d, live.get(k)?.id || null) : { t: r.t || 0, m: [...r.m] };
      // lượt bị khủng hoảng xoá không sống lại; nhiều thẻ ghi xen kẽ ⇒ bản ghi vẫn giữ trần dòng
      merged.m = trimRows(k, merged.m.filter((row) => !removed.has(row.tu)).map(toDiskRow));
      if (merged.m.length) s[k] = merged;
    }
    // ≤ 16 phiên trên đĩa: lâu không chạm nhất bị bỏ; phiên đang giữ lượt không bao giờ bị bỏ
    let keys = Object.keys(s);
    if (keys.length > LIMITS.sessions) {
      const keep = new Set(keys.filter((k) => live.has(k)));
      for (const k of keys.filter((k) => !keep.has(k)).sort((a, b) => (s[b].t || 0) - (s[a].t || 0))) { if (keep.size >= LIMITS.sessions) break; keep.add(k); }
      keys = [...keep];
    }
    const rec = { v: 1, owner, s: Object.fromEntries(keys.map((k) => [k, s[k]])) };
    for (;;) {
      const json = JSON.stringify(rec);
      if (json.length <= budget) return json;
      let victim = null; // cặp cũ nhất trong mọi phiên đang xuống đĩa
      for (const k of Object.keys(rec.s)) {
        const g = pairGroups(rec.s[k].m)[0];
        if (g && (!victim || g.at < victim.g.at)) victim = { k, g };
      }
      if (!victim) return json;
      const ids = new Set(victim.g.rows.map((r) => r.id));
      rec.s[victim.k].m = rec.s[victim.k].m.filter((r) => !ids.has(r.id));
      if (!rec.s[victim.k].m.length) delete rec.s[victim.k];
    }
  };
  const doWrite = () => {
    writeTimer = null;
    const storage = getStorage();
    if (yielded || degraded || budgetIdx < 0 || !storage || owner == null || owner === 'p') return;
    try {
      if (failing()) { dropDisk(); return; } // bản lưu game đang lỗi → nhả chỗ, chỉ giữ ram; lượt vẫn chạy
      for (let i = 0; i < LIMITS.budgets.length; i++) {
        const json = serialize();
        try { storage.setItem(ownerKey(owner), json); lastWrite = clock(); return; }
        catch (e) { // hết chỗ / lỗi ghi một lần ⇒ hạ một nấc ngân sách rồi thử lại
          if (budgetIdx >= LIMITS.budgets.length - 1) { degraded = true; return; }
          budgetIdx += 1;
        }
      }
    } catch (e) { degraded = true; }
  };
  /** ghi có nhịp: nhiều nhất một lần mỗi writeGapMs trong lúc stream; force ⇒ ghi ngay (không bao giờ ném) */
  const scheduleWrite = (force = false) => {
    if (force) { clearWriteTimer(); doWrite(); return; }
    if (writeTimer != null) return;
    const since = lastWrite === -Infinity ? Infinity : clock() - lastWrite;
    const wait = Math.max(0, LIMITS.writeGapMs - since);
    if (wait <= 0) { doWrite(); return; }
    try { writeTimer = G.setTimeout(doWrite, wait); } catch (e) { writeTimer = null; }
  };
  const ensureHeartbeat = () => {
    if (hbTimer != null) return;
    try {
      hbTimer = G.setInterval(() => {
        if (!live.size) { stopHeartbeat(); return; }
        for (const h of live.values()) if (!h.done) h._row.hb = clock();
        scheduleWrite();
      }, LIMITS.heartbeatMs);
    } catch (e) { hbTimer = null; }
  };
  try { G.window?.addEventListener?.('pagehide', () => { if (writeTimer != null) { clearWriteTimer(); doWrite(); } }); } catch (e) { /* không có window */ }

  const loadFromDisk = () => {
    const d = readDisk();
    const oldest = clock() - LIMITS.idleDays * 86400000; // phiên ≥ 14 ngày không chạm bị bỏ lúc nạp
    ram = new Map(Object.entries(d.s).filter(([, s]) => (s.t || 0) >= oldest).map(([k, s]) => [k, { t: s.t || 0, m: trimRows(k, s.m.map((r) => ({ ...r })) ) }]));
  };
  const touch = (key) => { const s = ram.get(key); if (s) s.t = clock(); };
  /** giữ ≤ trần dòng của một phiên, cắt trọn CẶP cũ nhất (thầy 40 · NPC 30) */
  const trimRows = (key, rows) => {
    const max = maxRowsOf(key);
    if (rows.length <= max) return rows;
    const groups = pairGroups(rows);
    const drop = new Set();
    while (rows.length - drop.size > max && groups.length) for (const r of groups.shift().rows) drop.add(r.id);
    return rows.filter((r) => !drop.has(r.id));
  };
  const trim = (key) => {
    const s = ram.get(key);
    if (s) s.m = trimRows(key, s.m);
  };

  /** nhận MỘT lượt cho phiên. Trả handle | null (đang có lượt, hoặc đã đủ liveMax lượt LUẬN toàn trang).
   *  handle: { id, question, owner, signal, text(s?), stop('user'|'crisis'), finish(res), setLevel('A'|'B'|'C') } */
  function begin(key, { q, lang } = {}) {
    // liveMax chỉ tính lượt luận (thầy / án): NPC có hàng đợi riêng (một request bay toàn trang) — ba lượt thầy đang chạy không được chặn NPC
    if (live.has(key) || (!isNpc(key) && [...live.keys()].filter((k) => !isNpc(k)).length >= LIMITS.liveMax)) return null;
    let sess = ram.get(key);
    if (!sess) { sess = { t: 0, m: [] }; ram.set(key, sess); }
    const tu = `${mono().toString(36)}-${(++seq).toString(36)}`;
    const qRow = { id: `${tu}q`, r: 'q', t: String(q ?? ''), at: lastAt, st: 'ok', tu };
    const aRow = { id: `${tu}a`, r: 'a', t: '', at: mono(), st: 'live', hb: clock(), tab: tabId(), tu };
    if (lang) { qRow.lang = String(lang).slice(0, 8); aRow.lang = qRow.lang; }
    sess.m.push(qRow, aRow);
    sess.t = clock(); trim(key);
    let ac = null;
    try { ac = new G.AbortController(); } catch (e) { ac = null; }
    const signal = ac ? ac.signal : { aborted: false };
    let done = false;
    const h = {
      id: tu, question: String(q ?? ''), lang, signal, _row: aRow, done: false,
      get owner() { return owner; },
      text(s) {
        if (s === undefined) return aRow.t;
        if (done) return;
        aRow.t = String(s); aRow.hb = clock(); touch(key); notify(); scheduleWrite();
      },
      setLevel(level) { if (level === 'A' || level === 'B' || level === 'C') { qRow.cr = level; aRow.cr = level; } },
      stop(reason = 'user') {
        if (done) return;
        done = true; h.done = true;
        try { ac?.abort(); } catch (e) { /* bỏ qua */ }
        live.delete(key);
        if (reason === 'crisis') { // khủng hoảng: XOÁ cặp đang chạy khỏi ram lẫn đĩa
          removed.add(tu);
          if (ram.get(key) === sess) sess.m = sess.m.filter((r) => r.tu !== tu);
        } else if (reason !== 'owner' && ram.get(key) === sess) {
          aRow.st = 'stopped'; delete aRow.hb; delete aRow.tab;
        }
        if (reason !== 'owner' && ram.get(key) === sess) { sess.t = clock(); notify(); scheduleWrite(true); }
        if (!live.size) stopHeartbeat();
      },
      fail(res = {}) {
        if (done) return;
        done = true; h.done = true;
        try { ac?.abort(); } catch (e) { /* bỏ qua */ }
        live.delete(key);
        if (ram.get(key) === sess) { // lỗi mạng: dòng thành «err» — vẫn hiện trong khung, không gửi mô hình
          aRow.st = 'err'; delete aRow.hb; delete aRow.tab;
          if (typeof res?.t === 'string' && res.t) aRow.t = res.t;
          if (typeof res?.why === 'string' && res.why) aRow.why = res.why.slice(0, 32);
          sess.t = clock(); notify(); scheduleWrite(true);
        }
        if (!live.size) stopHeartbeat();
      },
      /** gắn điểm Neo / gợi ý câu tiếp vào lượt (chỉ ram, không xuống đĩa) — gọi được cả sau khi lượt đã xong */
      setMeta(fields = {}) {
        if (ram.get(key) !== sess) return;
        if (fields?.neo != null) aRow.neo = fields.neo;
        if (fields?.sugg != null) aRow.sugg = fields.sugg;
        notify();
      },
      finish(res = {}) {
        if (done) return true; // idempotent: lần hai không đổi gì
        done = true; h.done = true;
        live.delete(key);
        if (ram.get(key) === sess) {
          if (typeof res?.t === 'string' && res.t) aRow.t = res.t;
          aRow.st = 'ok'; delete aRow.hb; delete aRow.tab;
          if (res?.src === 'ai' || res?.src === 'local') aRow.src = res.src;
          if (typeof res?.why === 'string' && res.why) aRow.why = res.why.slice(0, 32);
          if (typeof res?.neo != null) aRow.neo = res.neo; // chỉ ram: mở lại bảng vẫn vẽ được
          if (res?.sugg != null) aRow.sugg = res.sugg;
          crisis.delete(key); // một lượt mới đã trọn vẹn ⇒ khối khủng hoảng cũ hết hiệu lực
          sess.t = clock(); trim(key); notify(); scheduleWrite();
        }
        if (!live.size) stopHeartbeat();
        return true;
      },
    };
    live.set(key, h);
    notify(); scheduleWrite(); ensureHeartbeat();
    return h;
  }

  const api = {
    /** mở kho cho một chủ. Đổi chủ: huỷ mọi lượt đang chạy, chủ mới thấy 0 dòng — NGOẠI LỆ khách → tài khoản:
     *  cùng handle, lịch sử khách đi theo tài khoản. xp của bản lưu tụt về mức «game mới lập» ⇒ xoá lịch sử + note 'reset'. */
    open(nextOwner, nextXp = 0) {
      const x = Number.isFinite(nextXp) ? nextXp : 0;
      if (nextOwner !== owner) {
        if (owner === 'g' && typeof nextOwner === 'string' && nextOwner.startsWith('u:')) {
          dropDisk(); // kho khách trên đĩa được dọn — lịch sử khách đi theo tài khoản, chữ tiếp theo ghi dưới khoá uid
          owner = nextOwner; xp = x;
          scheduleWrite(true);
        } else {
          for (const h of [...live.values()]) h.stop('owner');
          stopHeartbeat(); clearWriteTimer();
          owner = nextOwner; xp = x; noteVal = null;
          ram = new Map(); volatile.clear(); removed.clear(); crisis.clear();
          loadFromDisk();
          probeBudget();
          yielded = false;
        }
        notify();
        return;
      }
      noteVal = null;
      if (xp !== null && x < xp && x <= LIMITS.freshXp) {
        for (const h of [...live.values()]) h.stop('reset');
        ram = new Map(); noteVal = 'reset'; crisis.clear();
        scheduleWrite(true);
      }
      xp = x;
    },
    begin,
    /** ghi nhận một câu mức A/C vừa xảy ra ở phiên (CHỈ ram): mở lại bảng ⇒ khung thầy vẽ lại khối hỗ trợ + khoá ô nhập,
     *  tới khi người chơi hỏi được trọn vẹn một câu mới. Đổi chủ / reset ⇒ xoá. */
    raiseCrisis(key, q) { crisis.set(key, { q: String(q ?? ''), at: clock() }); },
    crisisOpen: (key) => crisis.get(key) || null,
    /** bản sao các dòng của phiên (ram luôn đủ, không cắt theo ngân sách) */
    msgs: (key) => (ram.get(key)?.m || []).map((r) => ({ ...r })),
    live: (key) => live.get(key) || null,
    get liveCount() { return live.size; },
    /** lịch sử gửi mô hình: chỉ cặp trọn trong 24 h; cặp dừng / đứt / lỗi không gửi */
    history(key) {
      const out = [];
      const s = ram.get(key);
      if (!s) return out;
      for (const g of pairGroups(s.m)) {
        const q = g.rows.find((r) => r.r === 'q'), a = g.rows.find((r) => r.r === 'a');
        if (!q || !a || q.st !== 'ok' || a.st !== 'ok') continue;
        if (clock() - a.at >= LIMITS.historyMaxAgeMs) continue;
        out.push({ role: 'user', content: q.t }, { role: 'assistant', content: a.t });
      }
      return out;
    },
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    /** nối cờ «bản lưu game đang lỗi» của game vào thể hiện đơn (openFor lấy từ api.saveFailing của main.js) — coi như opts.isSaveFailing */
    setSaveCheck(fn) { saveCheck = typeof fn === 'function' ? fn : null; },
    persistNow() { scheduleWrite(true); return !degraded; },
    budget: () => (budgetIdx >= 0 ? LIMITS.budgets[budgetIdx] : 0),
    get degraded() { return degraded; },
    get note() { return noteVal; },
    markVolatile(key) { volatile.add(key); },
    resetIfIdle(key) {
      if (live.has(key)) return false; // đang giữ lượt ⇒ từ chối
      if (!ram.has(key)) return true;
      ram.delete(key); volatile.delete(key);
      notify(); scheduleWrite(true);
      return true;
    },
    yield() { yielded = true; dropDisk(); },
    /** đọc lại đĩa + hợp nhất tại chỗ; dòng của lượt CHÍNH thẻ này đang giữ không bị đổi */
    refresh() {
      const disk = readDisk();
      for (const [k, d] of Object.entries(disk.s)) {
        if (volatile.has(k)) continue;
        const r = ram.get(k);
        if (r) { const mg = mergeSession(r, d, live.get(k)?.id || null); r.m = trimRows(k, mg.m); r.t = mg.t; }
        else ram.set(k, { t: d.t || 0, m: trimRows(k, d.m) });
      }
    },
  };
  return api;
}

/** thể hiện ĐƠN của tiện ích — mọi khung hội thoại dùng chung một kho */
export const chatStore = createChatStore();

/** mở kho theo trạng thái đăng nhập hiện tại (main.js: api.loggedIn / api.uid / api.saveFailing / state) rồi trả thể hiện đơn */
export function openFor(api) {
  let loggedIn = false;
  try { loggedIn = !!api?.loggedIn?.(); } catch (e) { loggedIn = false; }
  // cờ «bản lưu game đang lỗi»: integrator nối main.js api.saveFailing (WORK_RULES §3). api không có ⇒ không có cờ; kho vẫn tự hạ nấc khi hết chỗ.
  const sf = api?.saveFailing || api?.isSaveFailing;
  chatStore.setSaveCheck(typeof sf === 'function' ? () => sf.call(api) : null);
  chatStore.open(ownerOf(loggedIn, uidOf(api)), Number(api?.state?.xp) | 0);
  return chatStore;
}
