// ============================================================================
//  KHUNG TRÒ CHUYỆN VỚI NPC (P6) — gõ tự do (≤ 300 ký tự), NPC trả lời bằng LLM qua /api/npc/chat.
//  Thẻ hành động do máy chủ đã duyệt (báo giá trong khung 80–110%, mời làm công, cho chịu, gợi ý việc mệnh của chính bạn).
//  Khách chưa đăng nhập / hết lượt / AI tắt / mất mạng → câu mẫu theo vai (G2), nghiệp vụ vẫn qua nút bấm như cũ.
//  Không gửi ngày giờ sinh: chỉ tên nhân vật, nghề, cấp, bậc giàu, hành Dụng / Hỷ / Kỵ.
//  Lịch sử hỏi–đáp giữ trong kho chat-store (khoá npcKey(npc.id), ≤ 30 dòng theo LIMITS.npcMsgs) —
//  HÀNG ĐỢI FIFO TOÀN TRANG: tối đa 1 request đang bay + câu xếp hàng; ô nhập và nút «Nói» không bao giờ
//  disabled vì chờ (N1/N2); «Không chờ nữa» huỷ lượt đang chờ, «Bỏ câu này» gỡ câu đang xếp hàng.
//  Thẻ hành động chỉ sống trong RAM phiên trang (không xuống đĩa), mua được một lần (N3).
// ============================================================================
import * as NC from './npc-chat-core.js';
import { guardCrisis, crisisStrip } from './crisis-ui.js';
import * as LIFE from './life.js';
import { buyDeal, ITEM } from './items.js';
import { getLang } from './i18n.js';
import { openFor, npcKey, ownerOf, uidOf } from './chat-store.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };

// ---- hàng đợi FIFO toàn trang (N1/N2): 1 lượt đang bay + 1 câu xếp hàng; câu kế bị nhắc rồi từ chối ----
// (theo test N1: khi 1 câu đang chờ trả lời + 1 câu xếp hàng thì câu mới nhận «Đang có hai câu chờ trả lời…»)
const QUEUE = { running: null, list: [], cooldownUntil: 0, cooldownTimer: null };
const HOLD_MS = 65000; // sau «Không chờ nữa», câu kế trong hàng chỉ gửi sau 65 s (3 khoá máy chủ × 20 s + 5 s) — §8(11)
const BUSY_NOTE = 'Đang có hai câu chờ trả lời — hỏi tiếp khi có câu đã về.';
const WAIT_NOTE = 'Đang chờ máy chủ rảnh — vài chục giây nữa hỏi tiếp.';
const STOP_NOTE = 'Đã bỏ chờ — chưa nhận được câu trả lời của câu này.';
const ERR_NOTE = 'Mất kết nối.';
const CUT_NOTE = 'Chưa nhận được câu trả lời — đã đứt khi tải lại trang.';
const NET_NOTE = 'Mất kết nối — chủ tiệm trả lời theo câu mẫu.';
const TOAST_DONE = ' vừa trả lời xong câu hỏi của bạn.';

// Thẻ hành động chỉ trong RAM phiên trang (N3): «<khoá phiên>::<câu hỏi>» → { acts, bought } — không bao giờ xuống đĩa.
const actsRam = new Map();
const pairKey = (key, q) => `${key}::${q}`;

const curOwner = (api) => { try { return ownerOf(!!api.loggedIn?.(), uidOf(api, globalThis.localStorage)); } catch (_) { return null; } };

/** nạp việc kế tiếp trong hàng; câu sau «Không chờ nữa» chờ đủ 65 s mới đi (hẹn ≥ 60 s để test đỗ hẹn giờ dài) */
function scheduleCooldown() {
  if (QUEUE.cooldownTimer) return;
  const ms = Math.max(50, QUEUE.cooldownUntil - Date.now());
  QUEUE.cooldownTimer = setTimeout(() => { QUEUE.cooldownTimer = null; pump(); }, ms);
}
function pump() {
  if (QUEUE.running || !QUEUE.list.length) return;
  if (QUEUE.cooldownUntil > Date.now()) { scheduleCooldown(); return; }
  QUEUE.cooldownUntil = 0;
  const job = QUEUE.list.shift();
  QUEUE.running = job;
  try { job.repaint?.(); } catch (_) { /* view đã đóng */ }
  Promise.resolve(startJob(job)).catch(() => {}).finally(() => {
    if (QUEUE.running === job) QUEUE.running = null;
    pump();
  });
}
/** «Bỏ câu này» — gỡ câu đang xếp hàng khỏi khung + hàng đợi, KHÔNG chờ 65 s (N2) */
function dropQueued(job) {
  const i = QUEUE.list.indexOf(job);
  if (i >= 0) QUEUE.list.splice(i, 1);
  try { job.repaint?.(); } catch (_) { /* view đã đóng */ }
  pump();
}
/** «Không chờ nữa» — huỷ lượt đang gửi (kho ghi stopped + partial giữ), câu kế trong hàng chờ 65 s (N2) */
function stopWait(job) {
  if (job.stopped) return;
  job.stopped = true;
  try { job.handle?.stop('user'); } catch (_) { /* lượt đã xong */ }
  QUEUE.cooldownUntil = Math.max(QUEUE.cooldownUntil, Date.now() + HOLD_MS);
  try { job.repaint?.(); } catch (_) { /* view đã đóng */ }
  pump();
}

async function startJob(job) {
  let h = null;
  try { h = openFor(job.api).begin(job.key, { q: job.q, lang: job.lang }); } catch (_) { h = null; }
  if (!h) {
    // khoá đang có lượt chạy / đã đủ hạn lượt nền toàn trang — trả về hàng đợi, chờ dài rồi thử lại
    QUEUE.list.unshift(job);
    QUEUE.cooldownUntil = Math.max(QUEUE.cooldownUntil, Date.now() + HOLD_MS);
    try { job.repaint?.(); } catch (_) { /* view đã đóng */ }
    return;
  }
  job.handle = h;
  job.owner0 = curOwner(job.api);
  try { job.repaint?.(); } catch (_) { /* view đã đóng */ }
  let r = null, netErr = false;
  try {
    const res = await fetch('/api/npc/chat', {
      method: 'POST', credentials: 'same-origin', signal: h.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ npc: { id: job.npc.id, name: job.npc.name, role: job.npc.role, persona: job.npc.persona, shop: job.npc.shop, hiring: job.npc.hiring }, text: job.q, ctx: job.ctx }),
    });
    r = res.ok ? await res.json() : null;
  } catch (_) { netErr = true; }
  finishJob(job, h, r, netErr);
}

function finishJob(job, h, r, netErr) {
  if (job.stopped) return; // «Không chờ nữa» — kho đã ghi stopped + partial giữ, không đụng nữa
  if (h.signal.aborted) return; // bị huỷ nơi khác (đổi chủ / khủng hoảng) — bỏ yên, không vẽ lỗi, không toast
  const now = curOwner(job.api);
  if (job.owner0 !== null && now !== null && now !== job.owner0) return; // câu về sau khi đổi chủ bị bỏ (N1)
  if (netErr || !r) {
    markErr(job, h); // dòng st:'err' + «Mất kết nối», còn trên đĩa (N4)
    try { job.setNote?.(NET_NOTE); } catch (_) { /* view đã đóng */ }
    try { job.repaint?.(); } catch (_) { /* view đã đóng */ }
    return;
  }
  if (!r.ok) {
    // máy chủ từ chối → câu mẫu theo vai như câu mẫu offline (hành vi cũ), lưu như câu trọn
    const fb = NC.fallback(job.npc, NC.route(job.q).intent, Date.now() / 1000, job.lang);
    try { h.finish({ src: 'local', t: fb, why: r.fallback || 'offline' }); } catch (_) { /* kho bận */ }
    try { job.setNote?.(NET_NOTE); } catch (_) { /* view đã đóng */ }
    try { job.repaint?.(); } catch (_) { /* view đã đóng */ }
    return;
  }
  if (Array.isArray(r.actions) && r.actions.length) actsRam.set(pairKey(job.key, job.q), { acts: r.actions.slice(0, 3), bought: {} });
  try { h.finish({ src: 'ai', t: r.text, why: r.fallback || undefined }); } catch (_) { /* kho bận */ }
  try { job.api.toast?.(`${job.npc.name}${TOAST_DONE}`); } catch (_) { /* hud bận */ }
  try {
    job.setNote?.(r.fallback === 'login' ? 'Đăng nhập tài khoản để trò chuyện tự do (khách nhận câu mẫu).' : r.fallback === 'quota' ? 'Hôm nay đã hết lượt trò chuyện tự do — mai quay lại.' : r.fallback === 'ai_off' ? 'Trò chuyện tự do đang tạm tắt — chủ tiệm trả lời theo câu mẫu. Không phải lỗi của bạn.' : r.fallback === 'llm_failed' ? 'Máy chủ trò chuyện đang bận — chủ tiệm trả lời theo câu mẫu, lát thử lại.' : r.left ? `Còn ${r.left.chat} câu thường · ${r.left.biz} câu nghiệp vụ hôm nay.` : '');
  } catch (_) { /* view đã đóng */ }
  try { const strip = crisisStrip(job.q); if (strip) job.addStrip?.(strip); } catch (_) { /* view đã đóng */ } // mức B: dải hỗ trợ nhỏ
  try { job.repaint?.(); } catch (_) { /* view đã đóng */ }
}

/** lỗi mạng ⇒ dòng mang st:'err' trong kho, còn trên đĩa (N4): chat-store › handle.fail() —
 *  dòng 'err' trong ram thắng hàng 'live' trên đĩa khi gộp. */
function markErr(job, h) {
  try { h.fail({ why: 'offline' }); } catch (_) { /* lượt đã xong */ }
}

/** npc: { id, name, role, persona?, shop?: { items: [{ id, name, price (đồng) }] }, hiring?: { job } } */
export function chatBody(api, npc, opt = {}) {
  const st = openFor(api);
  const key = npcKey(npc.id);
  const root = el(`<div class="hq-chat"><div class="hq-chat-log" aria-live="polite"></div><p class="hq-note hq-chat-clockrow"><span data-role="clock" aria-hidden="true" hidden></span></p><form class="hq-chat-in"><input class="hq-input" maxlength="${NC.MAX_IN}" placeholder="Nói với ${esc(npc.name)}…" autocomplete="off"><button class="hq-btn hq-primary" type="submit">Nói</button></form><p class="hq-note hq-chat-q"></p><p class="hq-note">Lá số ở đây chỉ là yếu tố trò chơi, không phải lời khuyên đời thực.</p></div>`);
  const box = root.querySelector('.hq-chat-log'), form = root.querySelector('form'), inp = form.querySelector('input'), sendBtn = form.querySelector('button'), qn = root.querySelector('.hq-chat-q'), clock = root.querySelector('[data-role=clock]');

  const meRow = (t) => el(`<div class="hq-chat-row me"><b>Bạn</b><span>${esc(t)}</span></div>`);
  const card = (a, ram) => {
    if (a.tool === 'quote_price') {
      const c = el(`<div class="hq-chat-act">🏷 ${esc(a.name)}: <s>${a.list} đồng</s> → <b>${a.price} đồng</b> <button class="hq-btn" type="button">Mua giá này</button></div>`);
      const btn = c.querySelector('button');
      if (ram?.bought && (ram.bought[a.item] || ram.bought['*'])) btn.disabled = true; // mua được MỘT lần (N3)
      btn.onclick = () => {
        if (btn.disabled) return;
        if (!ITEM[a.item]) { api.toast('Món này không có trong hàng tiệm.'); return; }
        const r = buyDeal(api.state, { id: a.item, xu: a.price * 100 });
        api.toast(r.ok ? `🛍 Mua ${a.name} giá ${a.price} đồng.` : r.reason);
        if (r.ok) { api.save?.(); btn.disabled = true; if (ram) ram.bought[a.item] = true; }
      };
      return c;
    }
    if (a.tool === 'offer_job') { const c = el(`<div class="hq-chat-act">📋 Mời làm công: ${esc(a.job)} <button class="hq-btn" type="button">Xem bảng Chiêu công</button></div>`); c.querySelector('button').onclick = () => opt.onJob?.(); return c; }
    if (a.tool === 'extend_credit') { const c = el(`<div class="hq-chat-act">📒 Chủ tiệm cho ghi sổ chịu tới ${a.amount} đồng</div>`); opt.onCredit?.(a.amount); return c; }
    if (a.tool === 'give_hint') return el('<div class="hq-chat-act">✨ Lời ấy như ám chỉ việc mệnh hôm nay của bạn — để ý giờ và chỗ.</div>');
    return el('<span></span>');
  };
  /** dòng đáp của NPC: nhãn tên KHÔNG miễn dịch, chữ thoại (span) miễn dịch tự dịch; st lỗi/dứt thành ghi chú */
  const npcRow = (r, i, rows) => {
    const d = el(`<div class="hq-chat-row npc"><b>${esc(npc.name)}</b><span data-hq-no-i18n>${esc(r.t || '')}</span></div>`);
    if (r.st === 'err' || (r.st === 'ok' && r.why === 'offline' && !r.t)) d.append(el(`<em class="hq-chat-sub">${ERR_NOTE}</em>`));
    else if (r.st === 'stopped') d.append(el(`<em class="hq-chat-sub">${STOP_NOTE}</em>`));
    else if (r.st === 'cut') d.append(el(`<em class="hq-chat-sub">${CUT_NOTE}</em>`));
    else if (r.st === 'live') {
      d.append(el(`<em class="hq-chat-sub">${esc(npc.name)} đang trả lời…</em>`));
      const run = QUEUE.running && QUEUE.running.key === key ? QUEUE.running : null;
      if (run) { const b = el('<button class="hq-btn" type="button">Không chờ nữa</button>'); b.onclick = () => stopWait(run); d.append(b); }
    }
    const q = i > 0 && rows[i - 1]?.r === 'q' ? rows[i - 1].t : '';
    const ram = q && r.st !== 'live' ? actsRam.get(pairKey(key, q)) : null;
    if (ram) for (const a of ram.acts || []) d.append(card(a, ram)); // thẻ chỉ RAM — vẽ lại khi đóng–mở cùng phiên trang
    return d;
  };
  const pendingRow = (j) => {
    const d = el(`<div class="hq-chat-row me hq-chat-pending"><b>Bạn</b><span>${esc(j.q)}</span><em class="hq-chat-sub">${WAIT_NOTE}</em></div>`);
    const b = el('<button class="hq-btn" type="button">Bỏ câu này</button>');
    b.onclick = () => dropQueued(j);
    d.append(b);
    return d;
  };

  // ---- đồng hồ chờ: aria-hidden, NGOÀI .hq-chat-log (vùng aria-live), chỉ hiện khi có lượt của view này ----
  let clockTimer = null, clockFrom = 0;
  const syncClock = () => {
    const active = (QUEUE.running && QUEUE.running.root === root) || QUEUE.list.some((j) => j.root === root);
    if (!active) { clock.hidden = true; if (clockTimer) { clearInterval(clockTimer); clockTimer = null; } return; }
    if (!clockTimer) {
      clockFrom = Date.now();
      clockTimer = setInterval(() => { // interval tự kiểm isConnected — view đóng là dọn (mục (e))
        if (!clock.isConnected || !root.isConnected) { if (clockTimer) { clearInterval(clockTimer); clockTimer = null; } return; }
        clock.textContent = `⏱ ${Math.max(1, Math.round((Date.now() - clockFrom) / 1000))} s`;
      }, 1000);
    }
    clock.hidden = false;
    clock.textContent = `⏱ ${Math.max(1, Math.round((Date.now() - clockFrom) / 1000))} s`;
  };

  /** vẽ lại từ kho: cặp hỏi–đáp (≤ LIMITS.npcMsgs 30 dòng do kho cắt) + lời chào khi trống + câu đang xếp hàng.
   *  Không tự kiểm isConnected ở đây — lần vẽ ĐẦU chạy khi root chưa vào cây (panel.open gọi sau chatBody);
   *  lượt vẽ từ subscribe tự kiểm isConnected (mục (e)). */
  const paint = () => {
    let rows = [];
    try { rows = st.msgs(key) || []; } catch (_) { rows = []; }
    let hasLive = false;
    try { hasLive = !!st.live(key); } catch (_) { hasLive = false; }
    const kids = [];
    if (!rows.length && !hasLive) kids.push(npcRow({ r: 'a', t: NC.fallback(npc, 'greet', Date.now() / 1000, getLang()) }, -1, [])); // lời chào chỉ vẽ, không lưu kho
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      kids.push(r.r === 'q' ? meRow(r.t) : npcRow(r, i, rows));
    }
    for (const j of QUEUE.list) if (j.root === root) kids.push(pendingRow(j));
    const crisis = box.querySelectorAll('.hq-crisis'); // khối khủng hoảng vẽ bởi guardCrisis phải sống qua lần vẽ lại
    box.replaceChildren(...kids);
    for (const c of crisis) box.append(c);
    box.scrollTop = box.scrollHeight;
    syncClock();
    return true;
  };

  form.onsubmit = (e) => {
    e.preventDefault();
    // cổng khủng hoảng — trước khi lọc và trước khi gửi lên máy chủ (VC-035): không gọi mạng
    if (guardCrisis(inp.value, { log: box, lock: [inp, sendBtn], personaId: npc.persona })) { inp.value = ''; paint(); return; }
    const c = NC.cleanInput(inp.value);
    if (!c.ok) { if (c.err === 'rude') api.toast('Lời lẽ chưa phải phép.'); return; }
    // FIFO toàn trang: 1 đang bay + 1 xếp hàng — câu kế bị nhắc và KHÔNG gửi (N1); ô nhập + «Nói» không bao giờ khóa
    if ((QUEUE.running ? 1 : 0) + QUEUE.list.length >= 2) {
      qn.textContent = BUSY_NOTE;
      api.toast?.(BUSY_NOTE);
      return;
    }
    inp.value = '';
    const s = api.state, y = s.player?.yong, L = api.life();
    const job = {
      key, npc, api, root, q: c.text, lang: getLang(), handle: null, stopped: false, owner0: null,
      ctx: { lang: getLang(), name: s.player?.name || '', place: opt.place || '', hour: new Date().getHours(), ganzhi: api.dayGZ?.() || '', job: opt.job?.() || '', level: api.level?.() || 1, wealth: LIFE.tierOf(LIFE.wealthDong(L)), yong: y ? { primary: y.primary, accent: y.accent || y.secondary || '', ji: y.ji || '' } : null, quest: api.questHint?.() || null, rep: opt.rep?.() ?? 50 },
      repaint: paint,
      setNote: (t) => { qn.textContent = t; },
      addStrip: (n) => { box.append(n); },
    };
    QUEUE.list.push(job);
    paint();
    pump();
    inp.focus({ preventScroll: true });
  };

  paint();
  // paint hướng subscribe (không MutationObserver — T31): mọi callback tự kiểm root.isConnected, false ⇒ huỷ đăng ký + dọn giờ
  const un = st.subscribe(() => {
    if (!root.isConnected) {
      un();
      if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
      return;
    }
    paint();
  });
  api.onClose?.(root, () => {
    un();
    if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
  });
  return root;
}
