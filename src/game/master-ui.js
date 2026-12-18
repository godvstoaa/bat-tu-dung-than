// ============================================================================
//  THẦY LUẬN (AI) — dùng nguyên bộ AI của app (../engine/ai.js: askAI stream + tool tra cứu,
//  tóm tắt lá số đã tính, «não» suy luận) + tự chấm Neo (../engine/neo-checker.js).
//  Trong game: thầy trả lời câu khách NPC hỏi, người chơi hỏi tiếp được.
//  Chỉ bản web (FEATURES.ai) — iOS tắt như app chính. Tải lười: ai.js rất nặng.
//
//  25/11/2026 — lượt trả lời chạy NỀN qua kho chat-store.js: đóng bảng KHÔNG làm mất câu đang trả lời,
//  lịch sử còn sau khi tải lại trang, có nút «Dừng»; khối khủng hoảng nằm ở vùng riêng nên không bị vẽ đè.
//  Hợp đồng: output/ai-chat-2026-11-25/DESIGN.md §2 · test: scripts/test-game-chat-history.mjs (V1–V10, T23, T24, T31).
//  Chính sách không cắt câu trả lời (không max_tokens, không bail thời gian, thinking bật) nằm ở askAI — giữ nguyên.
// ============================================================================
import { esc } from './stations.js';
import { buzz } from './haptics.js';
import { guardCrisis, crisisStrip } from './crisis-ui.js';
import { softenRatings } from './map-rating.js';
import { gameAiConfig } from './ai-model.js';
import { getLang, cleanVi } from './i18n.js';
import * as CS from './chat-store.js';
import { playerChart } from './fortune-ui.js';

const G = globalThis;

function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; }

// markdown tối giản (đậm, nghiêng, gạch đầu dòng, đoạn) — giữ an toàn: escape trước rồi mới thay
function md(text, trimEnds = true) {
  const src = String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '');
  const t = esc(trimEnds ? src.trim() : src); // đoạn đang nói dở giữ nguyên đầu/cuối: partial cắt giữa chừng có thể kết thúc bằng dấu cách
  return t
    .replace(/^#{1,4}\s*(.+)$/gm, '<b>$1</b>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>')
    .replace(/^\s*[-•]\s+(.+)$/gm, '<li>$1</li>')
    .replace(/(<li>[\s\S]*?<\/li>)(?!\s*<li>)/g, '<ul>$1</ul>')
    .split(/\n{2,}/).map((p) => (/^<(ul|b)/.test(p) ? p : `<p>${p.replace(/\n/g, '<br>')}</p>`)).join('');
}
const clean = (s) => String(s || '').replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim();

// ---- nạp engine AI (nặng) — một lời hứa dùng chung, nạp trước khi người chơi kịp hỏi ------------------
let libPromise = null;
/** askAI + checkNeo. Hai lần gọi chỉ nạp một lần; lần nạp hỏng thì lần sau tạo lời hứa MỚI và nạp lại. */
export function loadEngine() {
  if (!libPromise) {
    const p = Promise.all([import('../engine/ai.js'), import('../engine/neo-checker.js')]).then(([ai, neo]) => ({ ...ai, checkNeo: neo.checkNeo }));
    p.catch(() => { if (libPromise === p) libPromise = null; }); // không để lộ lời hứa bị bỏ rơi (crashlog.js «LỖI TÁC VỤ»)
    libPromise = p;
  }
  return libPromise;
}
export function preloadEngine() { return loadEngine(); }
/** await một lời hứa tuỳ chọn: lỗi ⇒ null, không ném */
export function optionalImport(promise) { return Promise.resolve(promise).then((v) => v, () => null); }

/** các bảng thầy đang mở { key, root } — để biết lượt chạy nền xong lúc nào thì được báo */
const views = new Set();
const viewsOpen = (key) => [...views].some((v) => v.key === key && v.root.isConnected);
/** nhãn trạng thái ai.js đang gửi cho từng lượt (view mở lại giữa stream vẫn vẽ đúng nhãn) */
const turnStatus = new Map();

/**
 * Khung hỏi–đáp với thầy. Lượt trả lời nằm ở chat-store (không phải trong closure này): view chỉ đăng ký vẽ.
 * @param api   game api (toast, masterSay?)
 * @param R     kết quả analyze() của người được luận
 * @param first câu hỏi mở đầu (khách hỏi) — tự gửi ngay; phiên «án» chỉ giữ trong ram
 */
export function masterChatBody(api, { R, who = 'Bạn', first = '', starters = [], persona = null, personaForce = false, masterName = 'Thầy', greet = '', frame = null, gate = null, placeholder = '', masterId = null, alive = null } = {}) {
  if (!R) return el('<p class="hq-note">Chưa có lá số để luận — khắc bát tự rồi quay lại nhé.</p>');
  const store = CS.openFor(api);
  const chartKey = CS.chartKeyOf(R);
  const key = first ? `m:an:${who}:${chartKey}` : CS.masterKey(masterId || '-', R); // án: tách theo người được luận
  if (first) store.markVolatile(key);
  const ownerNow = () => CS.ownerOf(!!api.loggedIn?.(), CS.uidOf(api));
  const startOwner = ownerNow();
  // còn cùng chủ + cùng lá số thì mới được báo lên HUD; mặc định tự so, test có thể tiêm
  const aliveOk = typeof alive === 'function' ? () => { try { return !!alive(); } catch (e) { return false; } }
    : () => { try { return ownerNow() === startOwner && CS.chartKeyOf(playerChart(api.state) || null) === chartKey; } catch (e) { return false; } };

  const root = el(`<div class="hq-master">
    <div class="hq-master-log" data-role="log"><div class="hq-master-msgs" data-role="msgs"></div><div data-role="crisis"></div></div>
    <p class="hq-master-clock" data-role="clock" aria-hidden="true" hidden></p>
    <div class="hq-chips-row" data-role="sugg"></div>
    <form class="hq-master-ask" data-role="form">
      <input class="hq-input" name="q" maxlength="300" placeholder="${esc(placeholder || `Hỏi thầy thêm về lá số của ${who}…`)}" autocomplete="off">
      <button class="hq-btn hq-primary" type="submit" data-role="send">Hỏi</button>
    </form>
    <p class="hq-note" data-role="note" hidden></p>
    <p class="hq-note">Thầy luận trên lá số tính sẵn — để tham khảo, không thay quyết định của bạn.</p>
  </div>`);
  const msgs = root.querySelector('[data-role=msgs]');
  const crisisHost = root.querySelector('[data-role=crisis]'); // khối khủng hoảng nằm riêng: vẽ lại hội thoại không xoá nó
  const sugg = root.querySelector('[data-role=sugg]');
  const form = root.querySelector('[data-role=form]');
  const input = form.querySelector('input');
  const btn = form.querySelector('button');
  const clock = root.querySelector('[data-role=clock]');
  const noteEl = root.querySelector('[data-role=note]');

  const view = { key, root };
  views.add(view);
  let sig = '', tornDown = false, flashMsg = '', rafText = '', rafPaint = 0, liveTe = null, clockTimer = null, preTimer = null, preloaded = false, crisisShown = null;
  const crisisCheckLevel = (text) => { try { return crisisStrip(text) !== null; } catch (e) { return false; } };

  const fmt = (s) => { const lg = getLang(); return lg === 'vi' ? cleanVi(softenRatings(s)) : softenRatings(s); }; // lớp hiển thị: không đọc nguyên nhãn «Đại hung» (§40.2)
  const flash = (text) => { flashMsg = text || ''; noteEl.textContent = flashMsg; noteEl.hidden = !flashMsg; };
  const srcNote = (a) => (a.why === 'ai_off' ? 'Luận trực tuyến đang tạm tắt — thầy luận bằng sách cục bộ' : a.why === 'offline' ? 'Mất kết nối mạng — thầy luận bằng sách cục bộ' : 'Luận cục bộ (chưa kết nối máy chủ luận giải)');

  function answerBubble(q, a, liveH) {
    const isLive = !!a && a.st === 'live';
    const b = el(`<div class="hq-msg a${isLive ? ' streaming' : ''}"><span>${esc(masterName)}</span><div class="hq-msg-body"></div></div>`);
    const body = b.querySelector('.hq-msg-body');
    if (isLive) {
      const se = el('<p class="hq-sub" data-role="status"></p>'); // nhãn trạng thái NGUYÊN VĂN của ai.js, không miễn dịch tự dịch
      se.textContent = turnStatus.get(a.tu)?.text || ''; // map giữ «hộ» nhãn { text } của lượt — lấy chữ, không lấy cả hộp
      se.hidden = !!(a.t && a.t.trim()); // đã có chữ thì giấu nhãn chờ («đang xét…» nằm trên chữ đang viết gây hiểu nhầm — bản cũ thay nhãn bằng chữ ngay khi có chữ đầu)
      body.append(se);
    }
    const te = el('<div data-role="text" data-hq-no-i18n></div>');
    te.innerHTML = md(fmt(a ? a.t : ''), !!a && a.st === 'ok'); // chỉ câu đã nói XONG mới cắt đầu/cuối
    if (isLive) liveTe = te; // chữ đang stream vẽ vào CHÍNH bong bóng của lượt này — không phải bong bóng đáp đầu tiên (câu cũ nhất)
    body.append(te);
    if (a && !isLive) {
      if (a.st === 'stopped') body.append(el(`<p class="hq-note">${esc('Đã dừng — phần thầy đã nói được giữ lại.')}</p>`));
      else if (a.st === 'cut') {
        body.append(el(`<p class="hq-note">${esc('Câu trước bị đứt khi tải lại trang — hỏi lại nếu muốn.')}</p>`));
        const rb = el(`<button type="button" class="hq-btn" data-role="reask">${esc('Hỏi lại câu này')}</button>`);
        rb.onclick = () => { input.value = q.t; }; // chỉ điền lại ô nhập — hỏi lại là quyết định của người chơi (tính hạn mức như câu mới)
        body.append(rb);
      } else if (a.st === 'err') body.append(el(`<p class="hq-note">${esc('Mất kết nối')}</p>`));
      if (a.src === 'local' && a.st === 'ok') body.append(el(`<div class="hq-neo">${esc(srcNote(a))}</div>`));
      if (a.neo && a.neo.score != null) body.append(el(`<div class="hq-neo ${a.neo.hasRedFlag ? 'bad' : ''}">${a.neo.hasRedFlag ? '⚠' : '🎯'} Neo ${Number(a.neo.score)}% · ${Number(a.neo.totalChecked) || 0} ${esc('mốc dữ liệu')}${a.neo.conflicts?.length ? ` · ${a.neo.conflicts.length} ${esc('mâu thuẫn')}` : ` · ${esc('khớp lá số')}`}</div>`));
    }
    { const st = a?.cr === 'B' || crisisCheckLevel(q.t) ? crisisStrip(q.t) : null; if (st) body.append(st); } // mức B: dải hỗ trợ nhỏ
    return b;
  }

  function rebuild(rows, liveH) {
    if (rafPaint) { cancelAnimationFrame(rafPaint); rafPaint = 0; }
    liveTe = null; // answerBubble của lượt đang chạy gán lại bên dưới
    // ghép câu đáp theo MÃ LƯỢT (không theo vị trí dòng): bản ghi xáo thứ tự vẫn vẽ đúng câu trả lời dưới câu hỏi của nó
    const answerOf = new Map();
    for (const r of rows) if (r.r === 'a' && r.tu && !answerOf.has(r.tu)) answerOf.set(r.tu, r);
    const out = [];
    const by = key.startsWith('m:an:') ? who : 'Bạn';
    if (greet && !rows.length && !liveH) out.push(el(`<div class="hq-msg a"><span>${esc(masterName)}</span><div class="hq-msg-body"><p>${esc(greet)}</p></div></div>`)); // lời chào chỉ khi phiên rỗng
    for (let i = 0; i < rows.length; i++) {
      const q = rows[i];
      if (q.r !== 'q') continue;
      const next = rows[i + 1];
      const a = (q.tu && answerOf.get(q.tu)) || (!q.tu && next && next.r === 'a' && !next.tu ? next : null); // dòng không có mã lượt (bản ghi cũ) ⇒ ghép theo vị trí
      out.push(el(`<div class="hq-msg q" data-hq-no-i18n><span>${esc(by)}</span><p>${esc(q.t)}</p></div>`));
      out.push(answerBubble(q, a, liveH));
    }
    msgs.replaceChildren(...out);
    // mở lại bảng sau một câu mức A/C: khối hỗ trợ + khoá ô nhập hiện LẠI (người chơi phải bấm nút trong khối) — mỗi bảng một lần
    const cr = store.crisisOpen ? store.crisisOpen(key) : null;
    if (cr && cr.at !== crisisShown && !crisisHost.querySelector('.hq-crisis')) {
      crisisShown = cr.at;
      guardCrisis(cr.q, { log: crisisHost, lock: [input, btn], personaId: persona });
    }
    const lastA = rows[rows.length - 1] || null;
    const chips = !rows.length && !liveH ? starters : (lastA && lastA.st === 'ok' && Array.isArray(lastA.sugg) ? lastA.sugg : []);
    sugg.innerHTML = chips.slice(0, 3).map((x) => `<button type="button" class="hq-choice">${esc(x)}</button>`).join('');
  }
  const stopClock = () => { if (clockTimer != null) { clearInterval(clockTimer); clockTimer = null; } clock.hidden = true; };
  const tickClock = () => {
    if (!root.isConnected) { stopClock(); return; }
    const h = store.live(key);
    if (!h) { stopClock(); return; }
    const rows = store.msgs(key), a = rows[rows.length - 1];
    clock.textContent = `⏱ ${Math.max(0, Math.round((Date.now() - (a?.at || Date.now())) / 1000))} s`;
    clock.hidden = false;
  };
  function setSend(h) {
    if (h) { if (btn.type !== 'button') { btn.type = 'button'; btn.textContent = 'Dừng'; } }
    else if (btn.type !== 'submit') { btn.type = 'submit'; btn.textContent = 'Hỏi'; }
  }
  function paint(fromStore) {
    if (!root.isConnected && fromStore === true) { teardown(); return; } // kho báo khi bảng đã rời cây ⇒ view đã đóng: ngừng vẽ, lượt vẫn chạy nền
    // (lần vẽ đầu gọi trực tiếp, fromStore !== true: lúc đó root chưa được gắn vào trang vẫn phải vẽ)
    const rows = store.msgs(key);
    const h = store.live(key);
    const last = rows[rows.length - 1] || null;
    const next = `${rows.length}|${last ? `${last.id}:${last.st}:${last.neo ? 1 : 0}:${Array.isArray(last.sugg) ? last.sugg.length : -1}` : ''}`;
    if (next !== sig) { sig = next; rebuild(rows, h); }
    else if (h) { // đang stream: mỗi khung hình chỉ vẽ một lần (token dồn cuối khung)
      rafText = h.text() || '';
      if (!rafPaint) rafPaint = requestAnimationFrame(() => { // vào bong bóng CỦA LƯỢT đang chạy
        rafPaint = 0;
        if (!liveTe) return;
        liveTe.innerHTML = md(fmt(rafText), false);
        if (rafText.trim()) { const se = liveTe.parentNode?.querySelector?.('[data-role=status]'); if (se) se.hidden = true; } // thầy đã bắt đầu viết ⇒ không hiện nhãn chờ nữa
      });
    }
    setSend(h);
    if (h && clockTimer == null) { tickClock(); clockTimer = setInterval(tickClock, 1000); }
    else if (!h) stopClock();
    if (store.note === 'reset') flash('Đã xoá lịch sử trò chuyện cũ vì bản lưu game được tạo lại.');
    else if (flashMsg !== noteEl.textContent) noteEl.textContent = flashMsg;
  }
  function teardown() {
    if (tornDown) return;
    tornDown = true;
    unsub(); stopClock();
    if (preTimer != null) { clearTimeout(preTimer); preTimer = null; }
    if (rafPaint) { cancelAnimationFrame(rafPaint); rafPaint = 0; }
    views.delete(view);
  }

  // ---- một lượt hỏi–đáp: chạy nền, không phụ thuộc bảng có còn mở hay không --------------------------------
  async function drive(h, q) {
    if (aliveOk()) api.masterSay?.('…');
    const status = { text: '' };
    turnStatus.set(h.id, status);
    try {
      const L = await loadEngine();
      if (h.signal.aborted) { turnStatus.delete(h.id); return; } // bấm Dừng đúng lúc engine vừa nạp xong: dọn nhãn, không rò lượt
      const lg = getLang();
      const langHint = lg === 'en'
        ? '\n[Language rule: Reply ONLY in natural English. Do not use Vietnamese or Chinese characters.]'
        : lg === 'zh'
          ? '\n[语言要求：请仅使用自然流畅的简体中文回答，不要夹杂越南语或英文。]'
          : '\n[Ngôn ngữ: Trả lời hoàn toàn bằng tiếng Việt thuần, không chèn chữ Hán hay tiếng Anh.]';
      const baseQ = frame ? frame(q) : q;
      // AI trong game chỉ dùng GAME_AI_MODEL (glm-5.3-flash) qua proxy /zai — không theo mô hình người dùng chọn cho app
      const { source, text: rawText, meta } = await L.askAI(`${baseQ}${langHint}`, R, gameAiConfig(L.getConfig()), {
        history: store.history(key), signal: h.signal, persona, personaForce,
        onStatus: (s) => { status.text = String(s || ''); const se = msgs.querySelector('[data-role=status]'); if (se) { se.textContent = status.text; se.hidden = !!(h.text() || '').trim(); } }, // đã có chữ ⇒ nhãn chờ không hiện lại
        onToken: (_d, full) => h.text(full), // chữ đã nhận vào kho ngay — đóng bảng / tải lại trang không mất phần đã nói
      });
      const text = fmt(rawText);
      h.finish({ src: source, t: clean(text), why: meta?.why });
      buzz('light');
      if (aliveOk()) api.masterSay?.(clean(text).split(/[.!?\n]/)[0].slice(0, 60));
      if (aliveOk() && !viewsOpen(key)) api.toast?.(`${masterName} vừa luận xong câu hỏi của bạn.`);
      // gợi ý câu hỏi tiếp của app — vẽ chữ cuối + chip TRƯỚC, badge Neo SAU (buildChartBrief nặng, không chặn luồng chính)
      try { const f = L.suggestFollowups(q, R, text, store.history(key)) || []; h.setMeta({ sugg: f.slice(0, 3) }); } catch (e) { /* bỏ qua */ }
      setTimeout(() => {
        try {
          if (source !== 'ai') return;
          const n = L.checkNeo(String(text).slice(0, 8000), L.buildChartBrief(R)); // tự chấm Neo: câu trả lời có khớp dữ liệu lá số không
          if (n && n.score != null) h.setMeta({ neo: { score: n.score, totalChecked: n.totalChecked, conflicts: n.conflicts || [], hasRedFlag: !!n.hasRedFlag } });
        } catch (e) { /* bỏ qua */ } finally { turnStatus.delete(h.id); }
      }, 0);
    } catch (e) {
      turnStatus.delete(h.id);
      if (e?.name === 'AbortError') return; // người chơi bấm Dừng / khối khủng hoảng đã tự xử lý dòng
      h.fail({ why: 'error' });
    }
  }

  function submit(q) {
    if (!q) return;
    // cổng khủng hoảng — lệnh ĐẦU của lượt, trước mọi cổng khác (VC-035; §11.6 «huỷ ngay, không chờ»)
    if (guardCrisis(q, { log: crisisHost, lock: [input, btn], personaId: persona })) {
      sugg.innerHTML = '';
      store.raiseCrisis(key, q); // ghi nhớ trong ram: mở lại bảng ⇒ khối hỗ trợ hiện lại
      crisisShown = store.crisisOpen(key)?.at ?? null;
      store.live(key)?.stop('crisis'); // câu mức A/C lúc thầy đang trả lời: huỷ và XOÁ cặp đang chạy
      return;
    }
    if (store.live(key)) { flash('Thầy vẫn đang trả lời câu trước — bấm Dừng để hỏi câu khác.'); return; }
    const g = gate ? gate() : { ok: true };
    if (!g.ok) { flash(g.msg || 'Hôm nay hỏi vậy đủ rồi.'); return; }
    const h = store.begin(key, { q, lang: getLang() });
    if (!h) { flash('Đang có ba lượt luận dở — bấm Dừng ở một bảng thầy rồi hỏi tiếp.'); return; }
    flash('');
    try { root.closest('.hq-panel-body')?.scrollTo({ top: 1e6, behavior: 'smooth' }); } catch (e) { /* bỏ qua */ }
    drive(h, q);
  }
  form.onsubmit = (e) => { e.preventDefault(); const q = input.value.trim(); input.value = ''; submit(q); };
  btn.onclick = () => { store.live(key)?.stop('user'); }; // nút «Dừng» (type=button khi có lượt chạy)
  sugg.addEventListener('click', (e) => { const b = e.target.closest('.hq-choice'); if (b) submit(b.textContent); });

  // ---- nạp engine TRƯỚC khi người chơi hỏi: chạm ô nhập, hoặc bảng mở ≥1,5 s --------------------------------
  const arm = () => { if (preloaded) return; preloaded = true; loadEngine(); };
  for (const ev of ['focus', 'keydown', 'pointerdown']) input.addEventListener(ev, arm);
  if (!G.navigator?.connection?.saveData) preTimer = setTimeout(() => { preTimer = null; if (root.isConnected) arm(); }, 1500);

  // MỌI lệnh đổi kho chạy TRƯỚC khi đăng ký vẽ: kho báo tới lúc root chưa được gắn bị coi là «bảng đã đóng» (xem paint)
  if (first && !store.live(key) && store.msgs(key).length) store.resetIfIdle(key); // mở lại lúc lượt cũ đã dứt: phiên án chỉ-ram được xoá rồi hỏi lại đúng một lần
  const unsub = store.subscribe(() => paint(true));
  paint();
  if (greet && !first && !store.live(key) && !store.msgs(key).length) requestAnimationFrame(() => { if (root.isConnected && !store.live(key)) input.focus({ preventScroll: true }); });
  if (first && !store.live(key)) requestAnimationFrame(() => { if (!store.live(key) && !tornDown && root.isConnected) submit(first); });
  return root;
}
